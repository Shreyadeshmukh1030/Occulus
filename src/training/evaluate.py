"""
Occulus / RetinaAware — Final Test Set Evaluation & Diagnostic Metrics
Evaluates locked model and thresholds exactly ONCE on the patient-level held-out test split.
Generates:
- test_metrics.json
- test_predictions.csv
- Per-class binary confusion matrices
- Multi-label ROC and PR curves
- Uncertainty / Borderline analysis
"""

import os
import json
import yaml
import numpy as np
import pandas as pd
import torch
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import (
    confusion_matrix,
    roc_curve,
    auc,
    precision_recall_curve,
    average_precision_score
)

from src.dataset.dataset import build_dataloaders
from src.models.convnext import build_model
from src.models.asl import get_loss_function
from src.utils.metrics import compute_multilabel_metrics, CLASS_NAMES


def run_evaluation(config_path="configs/config.yaml",
                   checkpoint_path="checkpoints/best_model.pth",
                   thresholds_path="checkpoints/thresholds.json",
                   project_root="."):
    with open(os.path.join(project_root, config_path), "r", encoding="utf-8") as f:
        config = yaml.safe_load(f)

    with open(os.path.join(project_root, thresholds_path), "r", encoding="utf-8") as f:
        thresholds = json.load(f)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("\n" + "=" * 75)
    print("OCCULUS — INDEPENDENT TEST SET EVALUATION (LOCKED MODEL & THRESHOLDS)")
    print("=" * 75)
    print(f"Device:           {device}")
    print(f"Checkpoint:       {checkpoint_path}")
    print(f"Thresholds:       {thresholds}")
    print("=" * 75)

    # 1. Load Data
    _, _, test_loader = build_dataloaders(config, project_root=project_root)
    print(f"\nHeld-Out Test Split: {len(test_loader.dataset)} patients/images across {len(test_loader)} batches")

    # 2. Load Model
    model = build_model(config)
    ckpt = torch.load(os.path.join(project_root, checkpoint_path), map_location=device)
    model.load_state_dict(ckpt["model_state_dict"])
    model.to(device)
    model.eval()

    criterion = get_loss_function(config["loss"]["type"])

    # 3. Inference on Test Set
    all_targets = []
    all_probs = []
    all_img_ids = []
    all_patient_ids = []
    all_paths = []
    total_loss = 0.0
    total_samples = 0

    with torch.no_grad():
        for batch in test_loader:
            images = batch["image"].to(device, non_blocking=True)
            targets = batch["labels"].to(device, non_blocking=True)

            logits = model(images)
            loss = criterion(logits, targets)
            probs = torch.sigmoid(logits)

            total_loss += loss.item() * images.size(0)
            total_samples += images.size(0)

            all_targets.append(targets.detach().cpu().numpy())
            all_probs.append(probs.detach().cpu().numpy())
            all_img_ids.extend(batch["image_id"])
            all_patient_ids.extend(batch["patient_id"])
            all_paths.extend(batch["image_path"])

    y_true = np.vstack(all_targets)
    y_probs = np.vstack(all_probs)
    test_loss = total_loss / max(total_samples, 1)

    # 4. Compute Test Metrics using Locked Thresholds
    test_metrics = compute_multilabel_metrics(y_true, y_probs, thresholds=thresholds)
    test_metrics["test_loss"] = float(test_loss)
    test_metrics["checkpoint_epoch"] = int(ckpt.get("epoch", 0))

    # Print Metrics Summary Table
    print("\n" + "-" * 75)
    print(f"{'Disease Category':<15} | {'Threshold':<9} | {'Precision':<9} | {'Recall':<8} | {'F1-Score':<8} | {'ROC-AUC':<8} | {'Support'}")
    print("-" * 75)
    for c in CLASS_NAMES:
        m = test_metrics["per_class"][c]
        roc_str = f"{m['roc_auc']:.4f}" if m['roc_auc'] is not None else "N/A"
        print(f"{c:<15} | {m['threshold']:<9.2f} | {m['precision']:<9.4f} | {m['recall']:<8.4f} | {m['f1']:<8.4f} | {roc_str:<8} | {m['support']}")
    print("-" * 75)
    print(f"{'Macro Average':<15} | {'—':<9} | {test_metrics['macro']['precision']:<9.4f} | {test_metrics['macro']['recall']:<8.4f} | {test_metrics['macro']['f1']:<8.4f} | {test_metrics['macro']['roc_auc'] or 0:.4f} | {len(y_true)}")
    print(f"{'Micro Average':<15} | {'—':<9} | {test_metrics['micro']['precision']:<9.4f} | {test_metrics['micro']['recall']:<8.4f} | {test_metrics['micro']['f1']:<8.4f} | {test_metrics['micro']['roc_auc'] or 0:.4f} | {len(y_true)}")
    print("-" * 75)

    # 5. Save test_metrics.json
    metrics_out = os.path.join(project_root, "outputs", "metrics", "test_metrics.json")
    with open(metrics_out, "w", encoding="utf-8") as f:
        json.dump(test_metrics, f, indent=2)
    print(f"\n[Test Metrics] Saved detailed test metrics to {metrics_out}")

    # 6. Save Predictions CSV with Uncertainty / Borderline Flags
    thresh_vec = np.array([thresholds.get(c, 0.5) for c in CLASS_NAMES])
    y_pred = (y_probs >= thresh_vec).astype(int)

    # Borderline check: within 0.05 of threshold
    is_borderline = np.abs(y_probs - thresh_vec) <= 0.05

    pred_records = []
    for i in range(len(all_img_ids)):
        rec = {
            "image_id": all_img_ids[i],
            "patient_id": all_patient_ids[i],
            "image_path": all_paths[i],
        }
        for j, c in enumerate(CLASS_NAMES):
            rec[f"prob_{c}"] = float(y_probs[i, j])
            rec[f"pred_{c}"] = int(y_pred[i, j])
            rec[f"true_{c}"] = int(y_true[i, j])
            rec[f"borderline_{c}"] = bool(is_borderline[i, j])
        pred_records.append(rec)

    df_preds = pd.DataFrame(pred_records)
    preds_out = os.path.join(project_root, "outputs", "reports", "test_predictions.csv")
    df_preds.to_csv(preds_out, index=False)
    print(f"[Predictions] Saved per-sample test predictions to {preds_out}")

    # 7. Generate Per-Class Binary Confusion Matrices
    cm_dir = os.path.join(project_root, "outputs", "confusion_matrices")
    os.makedirs(cm_dir, exist_ok=True)

    for j, c in enumerate(CLASS_NAMES):
        cm = confusion_matrix(y_true[:, j], y_pred[:, j])
        plt.figure(figsize=(4.5, 4))
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", cbar=False,
                    xticklabels=["Predicted Neg", "Predicted Pos"],
                    yticklabels=["Actual Neg", "Actual Pos"])
        plt.title(f"Confusion Matrix: {c}\n(Threshold = {thresholds.get(c, 0.5):.2f})", fontsize=11, fontweight="bold")
        plt.tight_layout()
        plt.savefig(os.path.join(cm_dir, f"cm_{c.lower()}.png"), dpi=200)
        plt.close()
    print(f"[Confusion Matrices] Generated 6 binary confusion matrices in {cm_dir}")

    # 8. Generate Multi-Label ROC & PR Curves
    curves_dir = os.path.join(project_root, "outputs", "curves")
    os.makedirs(curves_dir, exist_ok=True)

    # ROC Curves
    plt.figure(figsize=(8, 6))
    colors = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899"]
    for j, c in enumerate(CLASS_NAMES):
        if len(np.unique(y_true[:, j])) > 1:
            fpr, tpr, _ = roc_curve(y_true[:, j], y_probs[:, j])
            roc_score = auc(fpr, tpr)
            plt.plot(fpr, tpr, label=f"{c} (AUC = {roc_score:.3f})", color=colors[j], linewidth=2)
    plt.plot([0, 1], [0, 1], "k--", alpha=0.5, label="Chance")
    plt.title("Occulus: Multi-Label Receiver Operating Characteristic (ROC)", fontsize=12, fontweight="bold")
    plt.xlabel("False Positive Rate")
    plt.ylabel("True Positive Rate")
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.legend(loc="lower right")
    plt.tight_layout()
    plt.savefig(os.path.join(curves_dir, "test_roc_curves.png"), dpi=200)
    plt.close()

    # PR Curves
    plt.figure(figsize=(8, 6))
    for j, c in enumerate(CLASS_NAMES):
        if np.sum(y_true[:, j]) > 0:
            prec, rec, _ = precision_recall_curve(y_true[:, j], y_probs[:, j])
            pr_auc = average_precision_score(y_true[:, j], y_probs[:, j])
            plt.plot(rec, prec, label=f"{c} (PR-AUC = {pr_auc:.3f})", color=colors[j], linewidth=2)
    plt.title("Occulus: Multi-Label Precision-Recall (PR) Curves", fontsize=12, fontweight="bold")
    plt.xlabel("Recall")
    plt.ylabel("Precision")
    plt.grid(True, linestyle="--", alpha=0.5)
    plt.legend(loc="lower left")
    plt.tight_layout()
    plt.savefig(os.path.join(curves_dir, "test_pr_curves.png"), dpi=200)
    plt.close()

    print(f"[Curves] Generated ROC and PR diagnostic curves in {curves_dir}")
    return test_metrics
