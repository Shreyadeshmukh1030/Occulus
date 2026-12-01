"""
Occulus / RetinaAware — V2 Full-Data Multi-Label Training & Experimentation Suite
Executes Phases 8 through 19:
- Supports ConvNeXt-Tiny and EfficientNet-B3 backbones
- Supports ASL and BCEWithLogitsLoss
- Supports 224x224 and 320x320 resolutions
- Automatic mixed precision (AMP) on RTX GPU
- Two-stage differential learning rate fine-tuning
- Validation-only threshold optimization
- Automatic experiment logging to experiments/v2_results.csv
"""

import os
import sys

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)
import json
import time
import random
import numpy as np
import pandas as pd
from datetime import datetime

import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from torch.cuda.amp import autocast, GradScaler
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from torchvision import models
from PIL import Image
from sklearn.metrics import precision_recall_fscore_support, roc_auc_score, average_precision_score

from scripts.v2_preprocessing import get_v2_transforms, crop_retinal_field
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

class V2RetinaDataset(Dataset):
    def __init__(self, csv_path, transform=None):
        self.df = pd.read_csv(csv_path)
        self.transform = transform
        
    def __len__(self):
        return len(self.df)
        
    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        img_path = row["image_path"]
        
        # Open image
        image = Image.open(img_path).convert("RGB")
        if self.transform is not None:
            image = self.transform(image)
            
        labels = torch.tensor(row[CLASS_CODES].values.astype(np.float32), dtype=torch.float32)
        return {
            "image": image,
            "labels": labels,
            "image_id": row["image_id"]
        }

def build_v2_model(arch="ConvNeXt-Tiny", num_classes=6, dropout=0.20, pretrained=True):
    if arch == "ConvNeXt-Tiny":
        weights = models.ConvNeXt_Tiny_Weights.DEFAULT if pretrained else None
        model = models.convnext_tiny(weights=weights)
        in_features = model.classifier[2].in_features
        model.classifier[2] = nn.Sequential(
            nn.Dropout(p=dropout),
            nn.Linear(in_features, num_classes)
        )
    elif arch == "EfficientNet-B3":
        weights = models.EfficientNet_B3_Weights.DEFAULT if pretrained else None
        model = models.efficientnet_b3(weights=weights)
        in_features = model.classifier[1].in_features
        model.classifier[1] = nn.Sequential(
            nn.Dropout(p=dropout),
            nn.Linear(in_features, num_classes)
        )
    else:
        raise ValueError(f"Unsupported architecture: {arch}")
    return model

def get_loss(loss_type="asymmetric_loss", gamma_neg=4.0, gamma_pos=1.0, clip=0.05, pos_weights=None, device="cuda"):
    if loss_type == "asymmetric_loss":
        return AsymmetricLoss(gamma_neg=gamma_neg, gamma_pos=gamma_pos, clip=clip)
    elif loss_type == "bce_weighted":
        pw = torch.tensor(pos_weights, dtype=torch.float32).to(device) if pos_weights else None
        return nn.BCEWithLogitsLoss(pos_weight=pw)
    else:
        return nn.BCEWithLogitsLoss()

def optimize_val_thresholds(val_probs, val_targets):
    best_thresholds = {}
    best_f1s = {}
    
    threshold_range = np.arange(0.10, 0.91, 0.02)
    
    for i, c_name in enumerate(CLASS_NAMES):
        y_true = val_targets[:, i]
        y_prob = val_probs[:, i]
        
        best_t = 0.50
        best_f1 = 0.0
        
        for t in threshold_range:
            y_pred = (y_prob >= t).astype(int)
            _, _, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="binary", zero_division=0)
            if f1 > best_f1:
                best_f1 = f1
                best_t = t
                
        # Default safety fallback
        if best_f1 == 0:
            best_t = 0.50
            
        best_thresholds[c_name] = round(float(best_t), 2)
        best_f1s[c_name] = round(float(best_f1), 4)
        
    return best_thresholds, best_f1s

def evaluate_on_val(model, loader, device, thresholds=None):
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
    
    # Calculate Macro ROC-AUC and PR-AUC
    roc_aucs = []
    pr_aucs = []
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
    
    # Default threshold 0.50 if not specified
    if thresholds is None:
        thresholds = {c: 0.50 for c in CLASS_NAMES}
        
    preds_bin = np.zeros_like(val_probs, dtype=int)
    class_f1s = {}
    class_recalls = {}
    class_precs = {}
    
    for i, c in enumerate(CLASS_NAMES):
        t = thresholds.get(c, 0.50)
        yp_bin = (val_probs[:, i] >= t).astype(int)
        preds_bin[:, i] = yp_bin
        p, r, f1, _ = precision_recall_fscore_support(val_targets[:, i], yp_bin, average="binary", zero_division=0)
        class_f1s[c] = float(f1)
        class_recalls[c] = float(r)
        class_precs[c] = float(p)
        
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
        "val_probs": val_probs,
        "val_targets": val_targets
    }

def run_experiment(exp_id, config):
    print("\n" + "=" * 80)
    print(f"STARTING V2 EXPERIMENT: {exp_id}")
    print(f"Model: {config['model']} | Size: {config['image_size']} | Loss: {config['loss']}")
    print("=" * 80)
    
    set_seed(config.get("seed", 42))
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'})")
    
    exp_dir = os.path.join("experiments", "v2", exp_id)
    os.makedirs(exp_dir, exist_ok=True)
    
    # 1. Transforms & Dataloaders
    img_size = config.get("image_size", 224)
    aug_type = config.get("aug_type", "retinal_safe")
    
    train_transform = get_v2_transforms("train", image_size=img_size, aug_type=aug_type)
    val_transform = get_v2_transforms("val", image_size=img_size)
    
    train_dataset = V2RetinaDataset("data/v2/train.csv", transform=train_transform)
    val_dataset = V2RetinaDataset("data/v2/val.csv", transform=val_transform)
    
    batch_size = config.get("batch_size", 16)
    num_workers = config.get("num_workers", 0)
    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=num_workers, pin_memory=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=num_workers, pin_memory=True)
    
    print(f"Loaded Datasets: Train={len(train_dataset)} ({len(train_loader)} batches) | Val={len(val_dataset)} ({len(val_loader)} batches)")
    
    # 2. Build Model
    model = build_v2_model(arch=config["model"], num_classes=6, dropout=config.get("dropout", 0.20))
    model.to(device)
    
    # 3. Criterion
    criterion = get_loss(
        loss_type=config.get("loss", "asymmetric_loss"),
        gamma_neg=config.get("gamma_neg", 4.0),
        gamma_pos=config.get("gamma_pos", 1.0),
        clip=config.get("clip", 0.05),
        pos_weights=config.get("pos_weights", None),
        device=device
    )
    
    # 4. Two-Stage Training Setup
    epochs_stage1 = config.get("epochs_stage1", 2)
    epochs_stage2 = config.get("epochs_stage2", 10)
    total_epochs = epochs_stage1 + epochs_stage2
    
    # Stage 1: Freeze Backbone
    if config["model"] == "ConvNeXt-Tiny":
        for param in model.features.parameters():
            param.requires_grad = False
    elif config["model"] == "EfficientNet-B3":
        for param in model.features.parameters():
            param.requires_grad = False
            
    head_lr = config.get("lr_head", 1e-3)
    optimizer = AdamW(filter(lambda p: p.requires_grad, model.parameters()), lr=head_lr, weight_decay=1e-4)
    scaler = GradScaler()
    
    best_val_macro_f1 = 0.0
    best_epoch = 0
    best_ckpt_path = os.path.join(exp_dir, "best_model.pth")
    history = {"epoch": [], "train_loss": [], "val_macro_f1": [], "val_macro_roc": []}
    
    accum_steps = config.get("accum_steps", 1)
    
    print(f"\n--- STAGE 1: CLASSIFICATION HEAD WARMUP ({epochs_stage1} Epochs) ---")
    for epoch in range(1, epochs_stage1 + 1):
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
        val_res = evaluate_on_val(model, val_loader, device)
        print(f"Epoch [{epoch:02d}/{total_epochs:02d}] (Stage 1) | Train Loss: {epoch_loss:.4f} | Val Macro-F1: {val_res['macro_f1']:.4f} | Val ROC: {val_res['macro_roc_auc']:.4f}")
        
    # Stage 2: Unfreeze Backbone
    print(f"\n--- STAGE 2: FULL NETWORK FINE-TUNING ({epochs_stage2} Epochs) ---")
    if config["model"] == "ConvNeXt-Tiny":
        for param in model.features.parameters():
            param.requires_grad = True
        backbone_params = model.features.parameters()
        head_params = model.classifier.parameters()
    elif config["model"] == "EfficientNet-B3":
        for param in model.features.parameters():
            param.requires_grad = True
        backbone_params = model.features.parameters()
        head_params = model.classifier.parameters()
        
    backbone_lr = config.get("lr_backbone", 3e-5)
    optimizer = AdamW([
        {"params": backbone_params, "lr": backbone_lr},
        {"params": head_params, "lr": head_lr * 0.3}
    ], weight_decay=1e-4)
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs_stage2, eta_min=1e-6)
    
    patience = config.get("early_stopping_patience", 4)
    patience_counter = 0
    
    for epoch in range(epochs_stage1 + 1, total_epochs + 1):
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
        val_res = evaluate_on_val(model, val_loader, device)
        elapsed = time.time() - t0
        
        history["epoch"].append(epoch)
        history["train_loss"].append(round(epoch_loss, 4))
        history["val_macro_f1"].append(round(val_res["macro_f1"], 4))
        history["val_macro_roc"].append(round(val_res["macro_roc_auc"], 4))
        
        is_best = val_res["macro_f1"] > best_val_macro_f1
        if is_best:
            best_val_macro_f1 = val_res["macro_f1"]
            best_epoch = epoch
            patience_counter = 0
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "config": config,
                "val_res": val_res
            }, best_ckpt_path)
            best_mark = "--> [BEST CHECKPOINT SAVED]"
        else:
            patience_counter += 1
            best_mark = ""
            
        print(f"Epoch [{epoch:02d}/{total_epochs:02d}] (Stage 2) | Train Loss: {epoch_loss:.4f} | Val Macro-F1: {val_res['macro_f1']:.4f} | Val ROC: {val_res['macro_roc_auc']:.4f} | {elapsed:.1f}s {best_mark}")
        
        if patience_counter >= patience:
            print(f"[Early Stopping] Triggered after {patience} epochs without validation improvement.")
            break
            
    # 5. Optimal Threshold Calibration on Best Checkpoint
    print(f"\n[Threshold Calibration] Loading best checkpoint from Epoch {best_epoch}...")
    best_ckpt = torch.load(best_ckpt_path, map_location=device, weights_only=False)
    model.load_state_dict(best_ckpt["model_state_dict"])
    
    val_eval = evaluate_on_val(model, val_loader, device)
    opt_thresholds, opt_f1s = optimize_val_thresholds(val_eval["val_probs"], val_eval["val_targets"])
    
    # Re-evaluate with calibrated thresholds
    calibrated_val = evaluate_on_val(model, val_loader, device, thresholds=opt_thresholds)
    
    print("\n--- Calibrated Validation Results ---")
    for c in CLASS_NAMES:
        print(f"  {c:<14} | Thresh: {opt_thresholds[c]:.2f} | F1: {calibrated_val['class_f1s'][c]*100:.1f}% | Recall: {calibrated_val['class_recalls'][c]*100:.1f}% | Prec: {calibrated_val['class_precs'][c]*100:.1f}%")
    print(f"  Macro F1:      {calibrated_val['macro_f1']*100:.2f}%")
    print(f"  Macro ROC-AUC: {calibrated_val['macro_roc_auc']*100:.2f}%")
    print(f"  Macro PR-AUC:  {calibrated_val['macro_pr_auc']*100:.2f}%")
    
    # Save artifacts in experiment directory
    with open(os.path.join(exp_dir, "thresholds.json"), "w") as f:
        json.dump(opt_thresholds, f, indent=2)
    with open(os.path.join(exp_dir, "config.json"), "w") as f:
        json.dump(config, f, indent=2)
    with open(os.path.join(exp_dir, "training_history.json"), "w") as f:
        json.dump(history, f, indent=2)
        
    metrics_summary = {
        "best_epoch": best_epoch,
        "calibrated_val_macro_f1": calibrated_val["macro_f1"],
        "calibrated_val_micro_f1": calibrated_val["micro_f1"],
        "calibrated_val_macro_roc": calibrated_val["macro_roc_auc"],
        "calibrated_val_micro_roc": calibrated_val["micro_roc_auc"],
        "calibrated_val_macro_pr": calibrated_val["macro_pr_auc"],
        "calibrated_val_micro_pr": calibrated_val["micro_pr_auc"],
        "per_class_f1": calibrated_val["class_f1s"],
        "thresholds": opt_thresholds
    }
    with open(os.path.join(exp_dir, "metrics.json"), "w") as f:
        json.dump(metrics_summary, f, indent=2)
        
    # Append to experiments/v2_results.csv
    record = {
        "experiment_id": exp_id,
        "dataset_version": "v2_full_data",
        "model": config["model"],
        "loss": config["loss"],
        "resolution": img_size,
        "augmentation": aug_type,
        "sampler": "uniform",
        "learning_rate": head_lr,
        "epochs": total_epochs,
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
    if not os.path.exists(RESULTS_CSV):
        pd.DataFrame(columns=cols).to_csv(RESULTS_CSV, index=False)
    df_existing = pd.read_csv(RESULTS_CSV)
    if exp_id in df_existing["experiment_id"].values:
        df_existing = df_existing[df_existing["experiment_id"] != exp_id]
    df_new = pd.concat([df_existing, pd.DataFrame([record])[cols]], ignore_index=True)
    df_new.to_csv(RESULTS_CSV, index=False)
    print(f"\n[Logging] Experiment {exp_id} logged to {RESULTS_CSV}")
    
    return record

def calibrate_checkpoint(exp_id):
    exp_dir = os.path.join("experiments", "v2", exp_id)
    best_ckpt_path = os.path.join(exp_dir, "best_model.pth")
    if not os.path.exists(best_ckpt_path):
        print(f"Error: {best_ckpt_path} not found.")
        return None
        
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"\n[Calibration] Loading checkpoint for {exp_id} on {device}...")
    best_ckpt = torch.load(best_ckpt_path, map_location=device, weights_only=False)
    config = best_ckpt["config"]
    best_epoch = best_ckpt["epoch"]
    
    img_size = config.get("image_size", 224)
    val_transform = get_v2_transforms("val", image_size=img_size)
    val_dataset = V2RetinaDataset("data/v2/val.csv", transform=val_transform)
    val_loader = DataLoader(val_dataset, batch_size=config.get("batch_size", 16), shuffle=False, num_workers=0, pin_memory=True)
    
    model = build_v2_model(arch=config["model"], num_classes=6, dropout=config.get("dropout", 0.20))
    model.load_state_dict(best_ckpt["model_state_dict"])
    model.to(device)
    
    val_eval = evaluate_on_val(model, val_loader, device)
    opt_thresholds, opt_f1s = optimize_val_thresholds(val_eval["val_probs"], val_eval["val_targets"])
    calibrated_val = evaluate_on_val(model, val_loader, device, thresholds=opt_thresholds)
    
    print("\n--- Calibrated Validation Results ---")
    for c in CLASS_NAMES:
        print(f"  {c:<14} | Thresh: {opt_thresholds[c]:.2f} | F1: {calibrated_val['class_f1s'][c]*100:.1f}% | Recall: {calibrated_val['class_recalls'][c]*100:.1f}% | Prec: {calibrated_val['class_precs'][c]*100:.1f}%")
    print(f"  Macro F1:      {calibrated_val['macro_f1']*100:.2f}%")
    print(f"  Macro ROC-AUC: {calibrated_val['macro_roc_auc']*100:.2f}%")
    print(f"  Macro PR-AUC:  {calibrated_val['macro_pr_auc']*100:.2f}%")
    
    with open(os.path.join(exp_dir, "thresholds.json"), "w") as f:
        json.dump(opt_thresholds, f, indent=2)
    with open(os.path.join(exp_dir, "config.json"), "w") as f:
        json.dump(config, f, indent=2)
        
    metrics_summary = {
        "best_epoch": best_epoch,
        "calibrated_val_macro_f1": calibrated_val["macro_f1"],
        "calibrated_val_micro_f1": calibrated_val["micro_f1"],
        "calibrated_val_macro_roc": calibrated_val["macro_roc_auc"],
        "calibrated_val_micro_roc": calibrated_val["micro_roc_auc"],
        "calibrated_val_macro_pr": calibrated_val["macro_pr_auc"],
        "calibrated_val_micro_pr": calibrated_val["micro_pr_auc"],
        "per_class_f1": calibrated_val["class_f1s"],
        "thresholds": opt_thresholds
    }
    with open(os.path.join(exp_dir, "metrics.json"), "w") as f:
        json.dump(metrics_summary, f, indent=2)
        
    record = {
        "experiment_id": exp_id,
        "dataset_version": "v2_full_data",
        "model": config["model"],
        "loss": config["loss"],
        "resolution": img_size,
        "augmentation": config.get("aug_type", "retinal_safe"),
        "sampler": "uniform",
        "learning_rate": config.get("lr_head", 1e-3),
        "epochs": config.get("epochs_stage1", 2) + config.get("epochs_stage2", 10),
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
    if not os.path.exists(RESULTS_CSV):
        pd.DataFrame(columns=cols).to_csv(RESULTS_CSV, index=False)
    df_existing = pd.read_csv(RESULTS_CSV)
    if exp_id in df_existing["experiment_id"].values:
        df_existing = df_existing[df_existing["experiment_id"] != exp_id]
    df_new = pd.concat([df_existing, pd.DataFrame([record])[cols]], ignore_index=True)
    df_new.to_csv(RESULTS_CSV, index=False)
    print(f"\n[Logging] Experiment {exp_id} logged to {RESULTS_CSV}")
    return record

EXPERIMENT_SUITE = {
    "V2_E01_FULLDATA_CONVNEXT_ASL_224": {
        "model": "ConvNeXt-Tiny",
        "image_size": 224,
        "loss": "asymmetric_loss",
        "gamma_neg": 4.0,
        "gamma_pos": 1.0,
        "clip": 0.05,
        "aug_type": "retinal_safe",
        "batch_size": 16,
        "epochs_stage1": 2,
        "epochs_stage2": 10,
        "lr_head": 1e-3,
        "lr_backbone": 3e-5,
        "dropout": 0.20,
        "early_stopping_patience": 4
    },
    "V2_E02_FULLDATA_CONVNEXT_ASL_320": {
        "model": "ConvNeXt-Tiny",
        "image_size": 320,
        "loss": "asymmetric_loss",
        "gamma_neg": 4.0,
        "gamma_pos": 1.0,
        "clip": 0.05,
        "aug_type": "retinal_safe",
        "batch_size": 8,
        "accum_steps": 2,
        "epochs_stage1": 2,
        "epochs_stage2": 10,
        "lr_head": 1e-3,
        "lr_backbone": 3e-5,
        "dropout": 0.20,
        "early_stopping_patience": 4
    },
    "V2_E03_FULLDATA_CONVNEXT_BCE_224": {
        "model": "ConvNeXt-Tiny",
        "image_size": 224,
        "loss": "bce_weighted",
        "pos_weights": [1.0, 2.5, 8.0, 8.0, 8.5, 15.0],
        "aug_type": "retinal_safe",
        "batch_size": 16,
        "epochs_stage1": 2,
        "epochs_stage2": 10,
        "lr_head": 1e-3,
        "lr_backbone": 3e-5,
        "dropout": 0.20,
        "early_stopping_patience": 4
    },
    "V2_E04_FULLDATA_EFFICIENTNET_B3_224": {
        "model": "EfficientNet-B3",
        "image_size": 224,
        "loss": "asymmetric_loss",
        "gamma_neg": 4.0,
        "gamma_pos": 1.0,
        "clip": 0.05,
        "aug_type": "retinal_safe",
        "batch_size": 16,
        "epochs_stage1": 2,
        "epochs_stage2": 10,
        "lr_head": 1e-3,
        "lr_backbone": 3e-5,
        "dropout": 0.20,
        "early_stopping_patience": 4
    }
}

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Occulus V2 Training & Evaluation Suite")
    parser.add_argument("--exp", type=str, default="V2_E01_FULLDATA_CONVNEXT_ASL_224", help="Experiment ID to run")
    parser.add_argument("--calibrate_only", action="store_true", help="Calibrate existing checkpoint without retraining")
    parser.add_argument("--all", action="store_true", help="Run all remaining experiments in the ladder")
    args = parser.parse_args()

    if args.calibrate_only:
        calibrate_checkpoint(args.exp)
    elif args.all:
        for eid, cfg in EXPERIMENT_SUITE.items():
            ckpt = os.path.join("experiments", "v2", eid, "best_model.pth")
            if os.path.exists(ckpt):
                print(f"\n[Suite] {eid} checkpoint already exists. Calibrating...")
                calibrate_checkpoint(eid)
            else:
                run_experiment(eid, cfg)
    else:
        if args.exp in EXPERIMENT_SUITE:
            run_experiment(args.exp, EXPERIMENT_SUITE[args.exp])
        else:
            print(f"Unknown experiment: {args.exp}. Available: {list(EXPERIMENT_SUITE.keys())}")
