"""
Occulus / RetinaAware — Complete Reproducible Model Training Pipeline
Features:
- ImageNet Pretrained ConvNeXt-Tiny
- Multi-label 6-class independent sigmoid output (No Softmax)
- Asymmetric Loss (ASL) for class imbalance
- Two-stage differential learning rate fine-tuning
- Mixed precision training (AMP) on RTX GPU
- Validation-set threshold optimization (Zero test leakage)
- Automatic checkpointing and training curve generation
"""

import os
import sys
import time
import json
import random
import yaml
import numpy as np
import torch
import torch.nn as nn
from torch.cuda.amp import autocast, GradScaler
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
import matplotlib.pyplot as plt

# Local module imports
import warnings
warnings.filterwarnings("ignore")

from src.dataset.dataset import build_dataloaders
from src.models.convnext import build_model
from src.models.asl import get_loss_function
from src.utils.metrics import compute_multilabel_metrics, CLASS_NAMES
from src.training.thresholds import optimize_thresholds, save_thresholds


def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False


def train_one_epoch(model, loader, criterion, optimizer, scaler, device, use_amp=True):
    model.train()
    running_loss = 0.0
    total_samples = 0

    for batch in loader:
        images = batch["image"].to(device, non_blocking=True)
        targets = batch["labels"].to(device, non_blocking=True)

        optimizer.zero_grad()

        if use_amp and device.type == "cuda":
            with autocast():
                logits = model(images)
                loss = criterion(logits, targets)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
        else:
            logits = model(images)
            loss = criterion(logits, targets)
            loss.backward()
            optimizer.step()

        running_loss += loss.item() * images.size(0)
        total_samples += images.size(0)

    return running_loss / max(total_samples, 1)


@torch.no_grad()
def evaluate_loader(model, loader, criterion, device, thresholds=None):
    model.eval()
    running_loss = 0.0
    total_samples = 0
    all_targets = []
    all_probs = []

    with torch.no_grad():
        for batch in loader:
            images = batch["image"].to(device, non_blocking=True)
            targets = batch["labels"].to(device, non_blocking=True)

            logits = model(images)
            loss = criterion(logits, targets)
            probs = torch.sigmoid(logits)

            running_loss += loss.item() * images.size(0)
            total_samples += images.size(0)

            all_targets.append(targets.detach().cpu().numpy())
            all_probs.append(probs.detach().cpu().numpy())

    all_targets = np.vstack(all_targets)
    all_probs = np.vstack(all_probs)
    epoch_loss = running_loss / max(total_samples, 1)

    metrics = compute_multilabel_metrics(all_targets, all_probs, thresholds=thresholds)
    metrics["loss"] = epoch_loss
    return metrics, all_targets, all_probs


def run_training(config_path="configs/config.yaml", project_root=".", override_config=None, use_balanced_sampler=False, aug_type="baseline", checkpoint_out=None):
    with open(os.path.join(project_root, config_path), "r", encoding="utf-8") as f:
        config = yaml.safe_load(f)

    if override_config:
        for k, v in override_config.items():
            if isinstance(v, dict) and k in config and isinstance(config[k], dict):
                config[k].update(v)
            else:
                config[k] = v

    seed = config.get("seed", 42)
    set_seed(seed)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("=" * 75)
    print("OCCULUS (RETINAAWARE) — MULTI-LABEL CLINICAL TRAINING PIPELINE")
    print("=" * 75)
    print(f"Device:           {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'})")
    print(f"PyTorch Version:  {torch.__version__}")
    print(f"Random Seed:      {seed}")
    print(f"Architecture:     ConvNeXt-Tiny (ImageNet Pretrained)")
    print(f"Loss Function:    {config['loss']['type']} (gamma_neg={config['loss']['gamma_neg']}, clip={config['loss']['clip']})")
    print(f"Sampler:          {'Multi-label Balanced' if use_balanced_sampler else 'Standard Uniform'}")
    print(f"Augmentation:     {aug_type}")
    print(f"Resolution:       {config['data'].get('image_size', 224)}x{config['data'].get('image_size', 224)}")
    print(f"Target Classes:   {', '.join(CLASS_NAMES)}")
    print("=" * 75)

    # 1. Build DataLoaders
    print("\n[Step 1/5] Initializing Patient-Level DataLoaders...")
    train_loader, val_loader, test_loader = build_dataloaders(
        config, project_root=project_root,
        use_balanced_sampler=use_balanced_sampler,
        aug_type=aug_type
    )
    print(f"  --> Train Samples:      {len(train_loader.dataset)} ({len(train_loader)} batches)")
    print(f"  --> Validation Samples: {len(val_loader.dataset)} ({len(val_loader)} batches)")
    print(f"  --> Test Samples:       {len(test_loader.dataset)} ({len(test_loader)} batches)")

    # 2. Build Model
    print("\n[Step 2/5] Initializing ConvNeXt-Tiny Backbone & Classification Head...")
    model = build_model(config)
    model.to(device)

    # 3. Setup Loss & Mixed Precision Scaler
    criterion = get_loss_function(
        loss_type=config["loss"]["type"],
        gamma_neg=config["loss"].get("gamma_neg", 4.0),
        gamma_pos=config["loss"].get("gamma_pos", 1.0),
        clip=config["loss"].get("clip", 0.05)
    )
    use_amp = config["training"].get("mixed_precision", True) and (device.type == "cuda")
    scaler = GradScaler(enabled=use_amp)

    # Training Hyperparameters
    epochs = config["training"].get("epochs", 20)
    stage1_epochs = config["training"].get("stage1_epochs", 3)
    patience = config["training"].get("early_stopping_patience", 6)

    stage1_lr_head = config["training"]["stage1"].get("lr_head", 0.001)
    stage2_lr_backbone = config["training"]["stage2"].get("lr_backbone", 0.00001)
    stage2_lr_head = config["training"]["stage2"].get("lr_head", 0.0002)
    weight_decay = config["training"].get("weight_decay", 1e-4)

    history = {
        "epoch": [],
        "stage": [],
        "train_loss": [],
        "val_loss": [],
        "val_macro_f1": [],
        "val_macro_roc_auc": [],
        "val_micro_f1": [],
        "per_class_f1": {c: [] for c in CLASS_NAMES},
        "learning_rate": []
    }

    best_val_macro_f1 = -1.0
    best_epoch = 0
    patience_counter = 0
    best_model_path = checkpoint_out or os.path.join(project_root, "checkpoints", "best_model.pth")
    os.makedirs(os.path.dirname(best_model_path), exist_ok=True)

    print("\n[Step 3/5] Starting Two-Stage Fine-Tuning Execution...\n")

    # =========================================================================
    # STAGE 1: Train Head with Frozen Backbone
    # =========================================================================
    print(f"--- STAGE 1: WARMUP CLASSIFICATION HEAD (Epochs 1 to {stage1_epochs}) ---")
    print(f"Backbone frozen. Head LR: {stage1_lr_head}\n")
    model.freeze_backbone()

    optimizer = AdamW(
        filter(lambda p: p.requires_grad, model.parameters()),
        lr=stage1_lr_head,
        weight_decay=weight_decay
    )

    for epoch in range(1, stage1_epochs + 1):
        t0 = time.time()
        train_loss = train_one_epoch(model, train_loader, criterion, optimizer, scaler, device, use_amp)
        val_metrics, val_targets, val_probs = evaluate_loader(model, val_loader, criterion, device)
        elapsed = time.time() - t0

        val_loss = val_metrics["loss"]
        macro_f1 = val_metrics["macro"]["f1"]
        macro_roc = val_metrics["macro"]["roc_auc"] or 0.0

        # Log history
        history["epoch"].append(epoch)
        history["stage"].append(1)
        history["train_loss"].append(train_loss)
        history["val_loss"].append(val_loss)
        history["val_macro_f1"].append(macro_f1)
        history["val_macro_roc_auc"].append(macro_roc)
        history["val_micro_f1"].append(val_metrics["micro"]["f1"])
        history["learning_rate"].append(stage1_lr_head)
        for c in CLASS_NAMES:
            history["per_class_f1"][c].append(val_metrics["per_class"][c]["f1"])

        print(f"Epoch [{epoch:02d}/{epochs:02d}] (Stage 1) | "
              f"Train Loss: {train_loss:.4f} | "
              f"Val Loss: {val_loss:.4f} | "
              f"Val Macro-F1: {macro_f1:.4f} | "
              f"Val Macro-ROC: {macro_roc:.4f} | "
              f"Time: {elapsed:.1f}s")

        if macro_f1 > best_val_macro_f1:
            best_val_macro_f1 = macro_f1
            best_epoch = epoch
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "val_metrics": val_metrics,
                "config": config,
                "best_val_macro_f1": best_val_macro_f1
            }, best_model_path)
            print(f"  --> Saved new best checkpoint (Macro-F1: {macro_f1:.4f})")

    # =========================================================================
    # STAGE 2: Differential Learning Rates (Unfrozen Backbone)
    # =========================================================================
    print(f"\n--- STAGE 2: FULL CONVNEXT FINE-TUNING (Epochs {stage1_epochs + 1} to {epochs}) ---")
    print(f"Backbone unfrozen. Backbone LR: {stage2_lr_backbone}, Head LR: {stage2_lr_head}\n")
    model.unfreeze_backbone()

    optimizer = AdamW([
        {"params": model.backbone.features.parameters(), "lr": stage2_lr_backbone},
        {"params": model.backbone.classifier.parameters(), "lr": stage2_lr_head}
    ], weight_decay=weight_decay)

    scheduler = CosineAnnealingLR(optimizer, T_max=(epochs - stage1_epochs), eta_min=1e-6)

    for epoch in range(stage1_epochs + 1, epochs + 1):
        t0 = time.time()
        train_loss = train_one_epoch(model, train_loader, criterion, optimizer, scaler, device, use_amp)
        val_metrics, val_targets, val_probs = evaluate_loader(model, val_loader, criterion, device)
        scheduler.step()
        elapsed = time.time() - t0

        val_loss = val_metrics["loss"]
        macro_f1 = val_metrics["macro"]["f1"]
        macro_roc = val_metrics["macro"]["roc_auc"] or 0.0
        current_lr = optimizer.param_groups[1]["lr"]

        history["epoch"].append(epoch)
        history["stage"].append(2)
        history["train_loss"].append(train_loss)
        history["val_loss"].append(val_loss)
        history["val_macro_f1"].append(macro_f1)
        history["val_macro_roc_auc"].append(macro_roc)
        history["val_micro_f1"].append(val_metrics["micro"]["f1"])
        history["learning_rate"].append(current_lr)
        for c in CLASS_NAMES:
            history["per_class_f1"][c].append(val_metrics["per_class"][c]["f1"])

        print(f"Epoch [{epoch:02d}/{epochs:02d}] (Stage 2) | "
              f"Train Loss: {train_loss:.4f} | "
              f"Val Loss: {val_loss:.4f} | "
              f"Val Macro-F1: {macro_f1:.4f} | "
              f"Val Macro-ROC: {macro_roc:.4f} | "
              f"Time: {elapsed:.1f}s")

        if macro_f1 > best_val_macro_f1:
            best_val_macro_f1 = macro_f1
            best_epoch = epoch
            patience_counter = 0
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "val_metrics": val_metrics,
                "config": config,
                "best_val_macro_f1": best_val_macro_f1
            }, best_model_path)
            print(f"  --> Saved new best checkpoint (Macro-F1: {macro_f1:.4f})")
        else:
            patience_counter += 1
            if patience_counter >= patience:
                print(f"\n[Early Stopping] No improvement in validation Macro-F1 for {patience} epochs. Stopping early at epoch {epoch}.")
                break

    print(f"\n[Training Complete] Best Validation Macro-F1: {best_val_macro_f1:.4f} at Epoch {best_epoch}")

    # Save training history
    history_path = os.path.join(project_root, "outputs", "metrics", "training_history.json")
    with open(history_path, "w", encoding="utf-8") as f:
        json.dump(history, f, indent=2)
    print(f"[History] Saved training history log to {history_path}")

    # Generate training curves
    generate_training_curves(history, project_root)

    # 4. Threshold Optimization strictly on Validation Data
    print("\n[Step 4/5] Optimizing Class-Specific Decision Thresholds on Validation Set...")
    # Load best model weights
    checkpoint = torch.load(best_model_path, map_location=device)
    model.load_state_dict(checkpoint["model_state_dict"])
    _, val_targets, val_probs = evaluate_loader(model, val_loader, criterion, device)

    search_step = config["optimization"].get("search_step", 0.02)
    min_thresh = config["optimization"].get("min_threshold", 0.10)
    max_thresh = config["optimization"].get("max_threshold", 0.90)

    optimal_thresholds, optimal_f1s = optimize_thresholds(
        val_targets,
        val_probs,
        search_step=search_step,
        min_thresh=min_thresh,
        max_thresh=max_thresh
    )

    thresholds_file = os.path.join(project_root, "checkpoints", "thresholds.json")
    save_thresholds(optimal_thresholds, thresholds_file)

    print("\n--- Optimized Validation Decision Thresholds (F1-Maximizing) ---")
    for c in CLASS_NAMES:
        print(f"  {c:15s} | Threshold: {optimal_thresholds[c]:.2f} | Val F1: {optimal_f1s[c]:.4f}")

    print("\n[Step 5/5] Ready for Final Test Evaluation & Grad-CAM Verification.")
    return best_model_path, thresholds_file, history


def generate_training_curves(history, project_root="."):
    """
    Renders loss, macro-F1, and per-class F1 curves.
    """
    curves_dir = os.path.join(project_root, "outputs", "curves")
    os.makedirs(curves_dir, exist_ok=True)
    epochs = history["epoch"]

    # 1. Loss Curve
    plt.figure(figsize=(8, 5))
    plt.plot(epochs, history["train_loss"], label="Train Loss (ASL)", color="#0284C7", linewidth=2)
    plt.plot(epochs, history["val_loss"], label="Validation Loss", color="#E11D48", linewidth=2)
    plt.title("Occulus: Train vs Validation Loss Curve (Asymmetric Loss)", fontsize=12, fontweight="bold")
    plt.xlabel("Epoch")
    plt.ylabel("Loss")
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(curves_dir, "train_val_loss.png"), dpi=200)
    plt.close()

    # 2. Macro F1 Curve
    plt.figure(figsize=(8, 5))
    plt.plot(epochs, history["val_macro_f1"], label="Validation Macro-F1", color="#059669", linewidth=2.5)
    plt.plot(epochs, history["val_micro_f1"], label="Validation Micro-F1", color="#2563EB", linewidth=1.5, linestyle="--")
    plt.title("Occulus: Multi-Label Macro & Micro F1 Progression", fontsize=12, fontweight="bold")
    plt.xlabel("Epoch")
    plt.ylabel("F1 Score")
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(curves_dir, "macro_f1.png"), dpi=200)
    plt.close()

    # 3. Per-Class F1 Curve
    plt.figure(figsize=(9, 5))
    colors = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899"]
    for i, c in enumerate(CLASS_NAMES):
        plt.plot(epochs, history["per_class_f1"][c], label=c, color=colors[i], linewidth=1.8)
    plt.title("Occulus: Per-Class F1 Trajectory During Training", fontsize=12, fontweight="bold")
    plt.xlabel("Epoch")
    plt.ylabel("F1 Score")
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.legend(loc="lower right")
    plt.tight_layout()
    plt.savefig(os.path.join(curves_dir, "per_class_f1.png"), dpi=200)
    plt.close()

    print(f"[Curves] Generated training diagnostic plots in {curves_dir}")


if __name__ == "__main__":
    run_training()
