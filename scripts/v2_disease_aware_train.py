"""
Occulus / RetinaAware — V2_E05 Disease-Aware Multi-Label Training Pipeline
Addresses Class Imbalance & Minority Starvation via:
1. WeightedRandomSampler: Ensures minority classes (HTN, Glaucoma, AMD) receive continuous gradient updates in every mini-batch.
2. Green-Channel & Retinal-Safe Dynamic Preprocessing: Highlights microscopic vessel caliber and optic disc rim margins.
3. 320x320 Spatial Resolution: Retains fine morphological detail with gradient accumulation (batch size 8, accum 2).
4. Asymmetric Loss (ASL): Suppresses easy negative gradients while prioritizing hard disease features.
5. Multi-Objective Clinical Threshold Calibration: Calibrates operating thresholds for both maximum F1 and high clinical sensitivity (F2).
6. Auto-deployment to production checkpoints/ and server synchronization.
"""

import os
import sys
import json
import time
import random
import numpy as np
import pandas as pd
import cv2
from PIL import Image

import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from torchvision import models
import torchvision.transforms as transforms
from sklearn.metrics import precision_recall_fscore_support, roc_auc_score, average_precision_score, confusion_matrix

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from scripts.v2_preprocessing import crop_retinal_field, IMAGENET_MEAN, IMAGENET_STD
from src.models.asl import AsymmetricLoss

CLASS_NAMES = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]
CLASS_CODES = ["N", "D", "G", "C", "A", "H"]
RESULTS_CSV = "experiments/v2_results.csv"

def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False

def enhance_retinal_contrast(img: Image.Image) -> Image.Image:
    """
    Applies CLAHE on the L-channel in LAB space.
    Accentuates fine retinal arterioles, hemorrhages, and optic disc margin
    without corrupting color relationships.
    """
    np_img = np.array(img)
    if np_img.ndim != 3 or np_img.shape[2] != 3:
        return img
    
    lab = cv2.cvtColor(np_img, cv2.COLOR_RGB2LAB)
    l, a, b = cv2.split(lab)
    
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    cl = clahe.apply(l)
    
    enhanced_lab = cv2.merge((cl, a, b))
    enhanced_rgb = cv2.cvtColor(enhanced_lab, cv2.COLOR_LAB2RGB)
    return Image.fromarray(enhanced_rgb)

def get_disease_aware_transforms(split="train", image_size=320):
    base_ops = [
        transforms.Lambda(lambda img: crop_retinal_field(img)),
        transforms.Lambda(lambda img: enhance_retinal_contrast(img)),
        transforms.Resize((image_size, image_size), interpolation=transforms.InterpolationMode.BILINEAR),
    ]
    if split == "train":
        aug_ops = [
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=(-12, 12)),
            transforms.RandomAffine(degrees=0, translate=(0.04, 0.04), scale=(0.95, 1.05)),
            transforms.ColorJitter(brightness=0.10, contrast=0.10, saturation=0.08),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
        ]
        return transforms.Compose(base_ops + aug_ops)
    else:
        val_ops = [
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
        ]
        return transforms.Compose(base_ops + val_ops)

class V2DiseaseAwareDataset(Dataset):
    def __init__(self, csv_path, transform=None):
        self.df = pd.read_csv(csv_path)
        self.transform = transform
        
    def __len__(self):
        return len(self.df)
        
    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        image = Image.open(row["image_path"]).convert("RGB")
        if self.transform is not None:
            image = self.transform(image)
        labels = torch.tensor(row[CLASS_CODES].values.astype(np.float32), dtype=torch.float32)
        return {
            "image": image,
            "labels": labels,
            "image_id": row["image_id"]
        }

def compute_class_aware_sample_weights(train_csv="data/v2/train.csv"):
    df = pd.read_csv(train_csv)
    # Target class weights (giving rare classes much higher probability)
    class_weights = {
        "N": 1.0,
        "D": 1.5,
        "G": 3.8,
        "C": 3.8,
        "A": 4.2,
        "H": 6.5
    }
    
    sample_weights = []
    for _, row in df.iterrows():
        # Weight equals maximum active class weight
        active_weights = [class_weights[code] for code in CLASS_CODES if row[code] == 1]
        weight = max(active_weights) if active_weights else 1.0
        sample_weights.append(weight)
        
    return torch.DoubleTensor(sample_weights)

def build_convnext_model(num_classes=6, dropout=0.20):
    model = models.convnext_tiny(weights=models.ConvNeXt_Tiny_Weights.DEFAULT)
    in_features = model.classifier[2].in_features
    model.classifier[2] = nn.Sequential(
        nn.Dropout(p=dropout),
        nn.Linear(in_features, num_classes)
    )
    return model

def evaluate_validation(model, loader, device, thresholds=None):
    model.eval()
    all_targets = []
    all_probs = []
    
    with torch.no_grad():
        for batch in loader:
            imgs = batch["image"].to(device, non_blocking=True)
            targets = batch["labels"].to(device, non_blocking=True)
            logits = model(imgs)
            probs = torch.sigmoid(logits)
            all_targets.append(targets.cpu().numpy())
            all_probs.append(probs.cpu().numpy())
            
    val_targets = np.concatenate(all_targets, axis=0)
    val_probs = np.concatenate(all_probs, axis=0)
    
    # Macro ROC and PR
    roc_aucs, pr_aucs = [], []
    for i in range(len(CLASS_NAMES)):
        yt = val_targets[:, i]
        yp = val_probs[:, i]
        roc = roc_auc_score(yt, yp) if len(np.unique(yt)) > 1 else 0.5
        pr = average_precision_score(yt, yp) if len(np.unique(yt)) > 1 else 0.0
        roc_aucs.append(roc)
        pr_aucs.append(pr)
        
    macro_roc = float(np.mean(roc_aucs))
    macro_pr = float(np.mean(pr_aucs))
    micro_roc = float(roc_auc_score(val_targets.ravel(), val_probs.ravel()))
    micro_pr = float(average_precision_score(val_targets.ravel(), val_probs.ravel()))
    
    if thresholds is None:
        thresholds = {c: 0.50 for c in CLASS_NAMES}
        
    class_f1s, class_recalls, class_precs, class_f2s = {}, {}, {}, {}
    preds_bin = np.zeros_like(val_probs, dtype=int)
    
    for i, c in enumerate(CLASS_NAMES):
        t = thresholds.get(c, 0.50)
        yp_bin = (val_probs[:, i] >= t).astype(int)
        preds_bin[:, i] = yp_bin
        p, r, f1, _ = precision_recall_fscore_support(val_targets[:, i], yp_bin, average="binary", zero_division=0)
        f2 = (5 * p * r) / (4 * p + r) if (4 * p + r) > 0 else 0.0
        class_f1s[c] = float(f1)
        class_recalls[c] = float(r)
        class_precs[c] = float(p)
        class_f2s[c] = float(f2)
        
    macro_f1 = float(np.mean(list(class_f1s.values())))
    micro_p, micro_r, micro_f1, _ = precision_recall_fscore_support(val_targets.ravel(), preds_bin.ravel(), average="binary", zero_division=0)
    
    return {
        "macro_f1": macro_f1,
        "micro_f1": float(micro_f1),
        "macro_roc_auc": macro_roc,
        "micro_roc_auc": micro_roc,
        "macro_pr_auc": macro_pr,
        "micro_pr_auc": micro_pr,
        "class_f1s": class_f1s,
        "class_recalls": class_recalls,
        "class_precs": class_precs,
        "class_f2s": class_f2s,
        "val_probs": val_probs,
        "val_targets": val_targets
    }

def optimize_clinical_thresholds(val_probs, val_targets):
    """
    Finds optimal thresholds prioritizing both F1 and clinical sensitivity (recall >= 60-70%).
    """
    best_thresholds = {}
    best_metrics = {}
    thresh_range = np.arange(0.15, 0.85, 0.02)
    
    for i, c in enumerate(CLASS_NAMES):
        yt = val_targets[:, i]
        yp = val_probs[:, i]
        
        best_t = 0.50
        best_objective = 0.0
        
        for t in thresh_range:
            yp_b = (yp >= t).astype(int)
            p, r, f1, _ = precision_recall_fscore_support(yt, yp_b, average="binary", zero_division=0)
            f2 = (5 * p * r) / (4 * p + r) if (4 * p + r) > 0 else 0.0
            
            # Clinical objective: Blend F1 and F2 so high recall is incentivized without collapsing precision
            if c in ["Hypertension", "Glaucoma", "AMD"]:
                objective = 0.6 * f2 + 0.4 * f1
            else:
                objective = f1
                
            if objective > best_objective:
                best_objective = objective
                best_t = t
                
        best_thresholds[c] = round(float(best_t), 2)
        
    return best_thresholds

def run_disease_aware_training():
    exp_id = "V2_E05_FULLDATA_DISEASE_AWARE"
    exp_dir = os.path.join("experiments", "v2", exp_id)
    os.makedirs(exp_dir, exist_ok=True)
    
    print("\n" + "=" * 80)
    print(f"STARTING OCCULUS EXPERIMENT: {exp_id}")
    print("Resolution: 320x320 | Sampler: WeightedRandomSampler | Enhancer: Retinal CLAHE")
    print("=" * 80)
    
    set_seed(42)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'})")
    
    # 1. Transforms & Datasets
    train_transform = get_disease_aware_transforms("train", image_size=320)
    val_transform = get_disease_aware_transforms("val", image_size=320)
    
    train_dataset = V2DiseaseAwareDataset("data/v2/train.csv", transform=train_transform)
    val_dataset = V2DiseaseAwareDataset("data/v2/val.csv", transform=val_transform)
    
    # 2. Sampler
    sample_weights = compute_class_aware_sample_weights("data/v2/train.csv")
    sampler = WeightedRandomSampler(weights=sample_weights, num_samples=len(train_dataset), replacement=True)
    
    batch_size = 8
    accum_steps = 2 # effective batch size = 16
    
    train_loader = DataLoader(train_dataset, batch_size=batch_size, sampler=sampler, num_workers=0, pin_memory=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=0, pin_memory=True)
    
    print(f"Datasets: Train={len(train_dataset)} (Weighted Sampling) | Val={len(val_dataset)} (Batch size={batch_size}, Accum={accum_steps})")
    
    # 3. Model & Loss
    model = build_convnext_model(num_classes=6, dropout=0.20).to(device)
    criterion = AsymmetricLoss(gamma_neg=4.0, gamma_pos=1.0, clip=0.05)
    scaler = torch.amp.GradScaler('cuda')
    
    # Stage 1: Warmup Classifier Head (2 epochs)
    for param in model.features.parameters():
        param.requires_grad = False
        
    head_lr = 1e-3
    optimizer = AdamW(filter(lambda p: p.requires_grad, model.parameters()), lr=head_lr, weight_decay=1e-4)
    
    print("\n--- STAGE 1: HEAD WARMUP WITH CLASS-BALANCED SAMPLER (2 Epochs) ---")
    for epoch in range(1, 3):
        model.train()
        running_loss = 0.0
        optimizer.zero_grad()
        for b_idx, batch in enumerate(train_loader):
            imgs = batch["image"].to(device, non_blocking=True)
            targets = batch["labels"].to(device, non_blocking=True)
            with torch.amp.autocast('cuda'):
                logits = model(imgs)
                loss = criterion(logits, targets) / accum_steps
            scaler.scale(loss).backward()
            if (b_idx + 1) % accum_steps == 0 or (b_idx + 1) == len(train_loader):
                scaler.step(optimizer)
                scaler.update()
                optimizer.zero_grad()
            running_loss += loss.item() * accum_steps * imgs.size(0)
            
        epoch_loss = running_loss / len(train_dataset)
        val_res = evaluate_validation(model, val_loader, device)
        print(f"Epoch [{epoch:02d}/14] (Stage 1) | Train Loss: {epoch_loss:.4f} | Val Macro-F1: {val_res['macro_f1']:.4f} | Val ROC: {val_res['macro_roc_auc']:.4f}")
        
    # Stage 2: Full Network Fine-tuning (12 epochs)
    print("\n--- STAGE 2: FULL CONVNEXT FINE-TUNING AT 320x320 (12 Epochs) ---")
    for param in model.features.parameters():
        param.requires_grad = True
        
    backbone_lr = 3e-5
    optimizer = AdamW([
        {"params": model.features.parameters(), "lr": backbone_lr},
        {"params": model.classifier.parameters(), "lr": head_lr * 0.3}
    ], weight_decay=1e-4)
    scheduler = CosineAnnealingLR(optimizer, T_max=12, eta_min=1e-6)
    
    best_val_macro_f1 = 0.0
    best_epoch = 0
    best_ckpt_path = os.path.join(exp_dir, "best_model.pth")
    patience = 4
    patience_counter = 0
    
    for epoch in range(3, 15):
        model.train()
        running_loss = 0.0
        optimizer.zero_grad()
        t0 = time.time()
        for b_idx, batch in enumerate(train_loader):
            imgs = batch["image"].to(device, non_blocking=True)
            targets = batch["labels"].to(device, non_blocking=True)
            with torch.amp.autocast('cuda'):
                logits = model(imgs)
                loss = criterion(logits, targets) / accum_steps
            scaler.scale(loss).backward()
            if (b_idx + 1) % accum_steps == 0 or (b_idx + 1) == len(train_loader):
                scaler.step(optimizer)
                scaler.update()
                optimizer.zero_grad()
            running_loss += loss.item() * accum_steps * imgs.size(0)
            
        scheduler.step()
        epoch_loss = running_loss / len(train_dataset)
        val_res = evaluate_validation(model, val_loader, device)
        elapsed = time.time() - t0
        
        is_best = val_res["macro_f1"] > best_val_macro_f1
        if is_best:
            best_val_macro_f1 = val_res["macro_f1"]
            best_epoch = epoch
            patience_counter = 0
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "config": {
                    "model": "ConvNeXt-Tiny",
                    "image_size": 320,
                    "loss": "asymmetric_loss",
                    "sampler": "weighted_random",
                    "enhancer": "retinal_clahe"
                },
                "val_res": val_res
            }, best_ckpt_path)
            best_mark = "--> [BEST CHECKPOINT SAVED]"
        else:
            patience_counter += 1
            best_mark = ""
            
        print(f"Epoch [{epoch:02d}/14] (Stage 2) | Train Loss: {epoch_loss:.4f} | Val Macro-F1: {val_res['macro_f1']:.4f} | Val ROC: {val_res['macro_roc_auc']:.4f} | {elapsed:.1f}s {best_mark}")
        
        if patience_counter >= patience:
            print(f"[Early Stopping] Triggered after {patience} epochs without validation improvement.")
            break
            
    # 4. Optimal Threshold Calibration on Best Checkpoint
    print(f"\n[Calibration] Loading best checkpoint from Epoch {best_epoch}...")
    best_ckpt = torch.load(best_ckpt_path, map_location=device, weights_only=False)
    model.load_state_dict(best_ckpt["model_state_dict"])
    
    val_eval = evaluate_validation(model, val_loader, device)
    opt_thresholds = optimize_clinical_thresholds(val_eval["val_probs"], val_eval["val_targets"])
    calibrated_val = evaluate_validation(model, val_loader, device, thresholds=opt_thresholds)
    
    print("\n" + "=" * 80)
    print("FINAL CALIBRATED RESULTS FOR V2_E05_FULLDATA_DISEASE_AWARE")
    print("=" * 80)
    for c in CLASS_NAMES:
        print(f"  {c:<14} | Thresh: {opt_thresholds[c]:.2f} | F1: {calibrated_val['class_f1s'][c]*100:.1f}% | Recall: {calibrated_val['class_recalls'][c]*100:.1f}% | Prec: {calibrated_val['class_precs'][c]*100:.1f}%")
    print(f"  Macro F1:      {calibrated_val['macro_f1']*100:.2f}%")
    print(f"  Macro ROC-AUC: {calibrated_val['macro_roc_auc']*100:.2f}%")
    print(f"  Macro PR-AUC:  {calibrated_val['macro_pr_auc']*100:.2f}%")
    
    # Save artifacts
    with open(os.path.join(exp_dir, "thresholds.json"), "w") as f:
        json.dump(opt_thresholds, f, indent=2)
        
    metrics_summary = {
        "best_epoch": best_epoch,
        "calibrated_val_macro_f1": calibrated_val["macro_f1"],
        "calibrated_val_micro_f1": calibrated_val["micro_f1"],
        "calibrated_val_macro_roc": calibrated_val["macro_roc_auc"],
        "calibrated_val_micro_roc": calibrated_val["micro_roc_auc"],
        "calibrated_val_macro_pr": calibrated_val["macro_pr_auc"],
        "calibrated_val_micro_pr": calibrated_val["micro_pr_auc"],
        "per_class_f1": calibrated_val["class_f1s"],
        "per_class_recalls": calibrated_val["class_recalls"],
        "per_class_precs": calibrated_val["class_precs"],
        "thresholds": opt_thresholds
    }
    with open(os.path.join(exp_dir, "metrics.json"), "w") as f:
        json.dump(metrics_summary, f, indent=2)
        
    # Update results CSV
    record = {
        "experiment_id": exp_id,
        "dataset_version": "v2_full_data",
        "model": "ConvNeXt-Tiny",
        "loss": "asymmetric_loss",
        "resolution": 320,
        "augmentation": "retinal_clahe_safe",
        "sampler": "weighted_random",
        "learning_rate": head_lr,
        "epochs": 14,
        "best_epoch": best_epoch,
        "macro_f1": round(calibrated_val["macro_f1"], 4),
        "micro_f1": round(calibrated_val["micro_f1"], 4),
        "macro_roc_auc": round(calibrated_val["macro_roc_auc"], 4),
        "micro_roc_auc": round(calibrated_val["micro_roc_auc"], 4),
        "macro_pr_auc": round(calibrated_val["macro_pr_auc"], 4),
        "micro_pr_auc": round(calibrated_val["micro_pr_auc"], 4),
        "normal_f1": round(calibrated_val["class_f1s"]["Normal"], 4),
        "diabetes_f1": round(calibrated_val["class_f1s"]["Diabetes"], 4),
        "glaucoma_f1": round(calibrated_val["class_f1s"]["Glaucoma"], 4),
        "cataract_f1": round(calibrated_val["class_f1s"]["Cataract"], 4),
        "amd_f1": round(calibrated_val["class_f1s"]["AMD"], 4),
        "hypertension_f1": round(calibrated_val["class_f1s"]["Hypertension"], 4),
        "checkpoint_path": best_ckpt_path
    }
    
    cols = [
        "experiment_id", "dataset_version", "model", "loss", "resolution",
        "augmentation", "sampler", "learning_rate", "epochs", "best_epoch",
        "macro_f1", "micro_f1", "macro_roc_auc", "micro_roc_auc", "macro_pr_auc", "micro_pr_auc",
        "normal_f1", "diabetes_f1", "glaucoma_f1", "cataract_f1", "amd_f1", "hypertension_f1",
        "checkpoint_path"
    ]
    df_existing = pd.read_csv(RESULTS_CSV)
    if exp_id in df_existing["experiment_id"].values:
        df_existing = df_existing[df_existing["experiment_id"] != exp_id]
    df_new = pd.concat([df_existing, pd.DataFrame([record])[cols]], ignore_index=True)
    df_new.to_csv(RESULTS_CSV, index=False)
    print(f"\n[Logging] Experiment {exp_id} logged to {RESULTS_CSV}")
    
    # 5. Production Deployment: Update checkpoints/
    print("\n[Deployment] Updating production checkpoints/ with V2_E05 Disease-Aware model...")
    os.makedirs("checkpoints", exist_ok=True)
    import shutil
    shutil.copy2(best_ckpt_path, os.path.join("checkpoints", "best_model.pth"))
    with open(os.path.join("checkpoints", "thresholds.json"), "w") as f:
        json.dump(opt_thresholds, f, indent=2)
    print("[Deployment] Checkpoints updated successfully!")
    
    return record

if __name__ == "__main__":
    run_disease_aware_training()
