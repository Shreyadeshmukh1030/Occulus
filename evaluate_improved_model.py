import os
import json
import torch
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from PIL import Image
from torchvision import transforms
from sklearn.metrics import (
    precision_recall_fscore_support,
    roc_auc_score,
    average_precision_score,
    confusion_matrix,
    roc_curve,
    precision_recall_curve
)

from src.models.convnext import ConvNeXtTinyMultiLabel
from src.utils.metrics import CLASS_NAMES

CLASS_CODES = ["N", "D", "G", "C", "A", "H"]
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

def run_final_test_evaluation(
    checkpoint_path,
    thresholds_path,
    test_csv="data/metadata/test.csv",
    image_size=224,
    output_dir="evaluation"
):
    print("=" * 80)
    print("OCCULUS / RETINAAWARE — FINAL HELD-OUT TEST EVALUATION (ONE-TIME LOCKED)")
    print("=" * 80)
    
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device:          {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'})")
    print(f"Model Checkpoint: {checkpoint_path}")
    print(f"Thresholds File:  {thresholds_path}")
    print(f"Test Split CSV:   {test_csv}")
    print(f"Resolution:       {image_size}x{image_size}")
    print("=" * 80)
    
    os.makedirs(output_dir, exist_ok=True)
    os.makedirs(os.path.join(output_dir, "confusion_matrices"), exist_ok=True)
    os.makedirs(os.path.join(output_dir, "roc_curves"), exist_ok=True)
    os.makedirs(os.path.join(output_dir, "pr_curves"), exist_ok=True)
    
    # 1. Load Thresholds
    with open(thresholds_path, "r", encoding="utf-8") as f:
        thresholds_dict = json.load(f)
    print(f"Loaded Validation Thresholds: {thresholds_dict}")
    
    # 2. Load Model
    model = ConvNeXtTinyMultiLabel(num_classes=6, pretrained=False)
    checkpoint = torch.load(checkpoint_path, map_location=device)
    state_dict = checkpoint["model_state_dict"] if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint else checkpoint
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()
    
    # 3. Test Transforms
    test_transform = transforms.Compose([
        transforms.Resize((image_size, image_size)),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])
    
    # 4. Load Test Dataset
    test_df = pd.read_csv(test_csv)
    targets = test_df[CLASS_CODES].values.astype(np.int32)
    n_samples = len(test_df)
    
    print(f"Running inference on {n_samples} independent test images...")
    
    all_probs = []
    with torch.no_grad():
        for idx, row in test_df.iterrows():
            img_path = row["image_path"]
            img = Image.open(img_path).convert("RGB")
            t_img = test_transform(img).unsqueeze(0).to(device)
            logits = model(t_img)
            probs = torch.sigmoid(logits).cpu().numpy()[0]
            all_probs.append(probs)
            
    test_probs = np.array(all_probs)
    
    # 5. Evaluate Multi-Label Metrics
    per_class_results = {}
    preds_binary = np.zeros_like(test_probs, dtype=np.int32)
    
    for i, c_name in enumerate(CLASS_NAMES):
        y_true = targets[:, i]
        y_prob = test_probs[:, i]
        thresh = float(thresholds_dict.get(c_name, 0.50))
        y_pred = (y_prob >= thresh).astype(np.int32)
        preds_binary[:, i] = y_pred
        
        # Confusion matrix
        tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
        
        # Metrics
        p, r, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="binary", zero_division=0)
        roc = roc_auc_score(y_true, y_prob) if len(np.unique(y_true)) > 1 else 0.5
        pr = average_precision_score(y_true, y_prob) if len(np.unique(y_true)) > 1 else 0.0
        specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0
        
        per_class_results[c_name] = {
            "threshold": thresh,
            "precision": float(p),
            "recall": float(r),
            "f1": float(f1),
            "roc_auc": float(roc),
            "pr_auc": float(pr),
            "specificity": float(specificity),
            "support": int(y_true.sum()),
            "tp": int(tp),
            "fp": int(fp),
            "fn": int(fn),
            "tn": int(tn)
        }
        
        # Plot and save individual confusion matrix
        fig, ax = plt.subplots(figsize=(4, 3.5))
        cm_data = np.array([[tn, fp], [fn, tp]])
        cax = ax.matshow(cm_data, cmap="Blues", alpha=0.85)
        for r_idx in range(2):
            for c_idx in range(2):
                val = cm_data[r_idx, c_idx]
                ax.text(c_idx, r_idx, f"{val}", va='center', ha='center', fontsize=12, fontweight='bold')
        fig.colorbar(cax)
        ax.set_xticks([0, 1])
        ax.set_yticks([0, 1])
        ax.set_xticklabels(['Pred Neg', 'Pred Pos'])
        ax.set_yticklabels(['True Neg', 'True Pos'])
        ax.set_title(f"CM: {c_name} (Thresh: {thresh:.2f})", fontsize=11, pad=12)
        plt.tight_layout()
        plt.savefig(os.path.join(output_dir, "confusion_matrices", f"cm_{c_name.lower()}.png"), dpi=150)
        plt.close()
        
    # Aggregate Metrics
    macro_p = float(np.mean([per_class_results[c]["precision"] for c in CLASS_NAMES]))
    macro_r = float(np.mean([per_class_results[c]["recall"] for c in CLASS_NAMES]))
    macro_f1 = float(np.mean([per_class_results[c]["f1"] for c in CLASS_NAMES]))
    macro_roc = float(np.mean([per_class_results[c]["roc_auc"] for c in CLASS_NAMES]))
    macro_pr = float(np.mean([per_class_results[c]["pr_auc"] for c in CLASS_NAMES]))
    
    # Micro Metrics
    flat_true = targets.ravel()
    flat_pred = preds_binary.ravel()
    flat_prob = test_probs.ravel()
    
    micro_p, micro_r, micro_f1, _ = precision_recall_fscore_support(flat_true, flat_pred, average="binary", zero_division=0)
    micro_roc = float(roc_auc_score(flat_true, flat_prob))
    micro_pr = float(average_precision_score(flat_true, flat_prob))
    
    final_metrics = {
        "per_class": per_class_results,
        "macro": {
            "precision": macro_p,
            "recall": macro_r,
            "f1": macro_f1,
            "roc_auc": macro_roc,
            "pr_auc": macro_pr
        },
        "micro": {
            "precision": float(micro_p),
            "recall": float(micro_r),
            "f1": float(micro_f1),
            "roc_auc": micro_roc,
            "pr_auc": micro_pr
        },
        "checkpoint": os.path.basename(checkpoint_path),
        "test_samples": n_samples
    }
    
    # 6. Save JSON and CSV reports
    metrics_path = os.path.join(output_dir, "final_metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(final_metrics, f, indent=2)
        
    report_rows = []
    for c in CLASS_NAMES:
        row = {"Class": c}
        row.update(per_class_results[c])
        report_rows.append(row)
    report_df = pd.DataFrame(report_rows)
    report_df.to_csv(os.path.join(output_dir, "classification_report.csv"), index=False)
    
    # 7. Multi-Class ROC & PR Curves Plot
    plt.figure(figsize=(8, 6))
    for i, c in enumerate(CLASS_NAMES):
        fpr, tpr, _ = roc_curve(targets[:, i], test_probs[:, i])
        plt.plot(fpr, tpr, label=f"{c} (AUC = {per_class_results[c]['roc_auc']*100:.1f}%)", linewidth=2)
    plt.plot([0, 1], [0, 1], 'k--', alpha=0.5)
    plt.xlabel("False Positive Rate (1 - Specificity)")
    plt.ylabel("True Positive Rate (Sensitivity / Recall)")
    plt.title(f"Independent Test ROC Curves — Macro ROC-AUC: {macro_roc*100:.2f}%", fontsize=12)
    plt.legend(loc="lower right")
    plt.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "roc_curves", "test_roc_curves.png"), dpi=180)
    plt.close()
    
    plt.figure(figsize=(8, 6))
    for i, c in enumerate(CLASS_NAMES):
        precision_c, recall_c, _ = precision_recall_curve(targets[:, i], test_probs[:, i])
        plt.plot(recall_c, precision_c, label=f"{c} (PR-AUC = {per_class_results[c]['pr_auc']*100:.1f}%)", linewidth=2)
    plt.xlabel("Recall")
    plt.ylabel("Precision")
    plt.title(f"Independent Test Precision-Recall Curves — Macro PR-AUC: {macro_pr*100:.2f}%", fontsize=12)
    plt.legend(loc="lower left")
    plt.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "pr_curves", "test_pr_curves.png"), dpi=180)
    plt.close()
    
    # Print Console Summary
    print("\n" + "=" * 90)
    print("FINAL TEST-SET EVALUATION RESULTS (INDEPENDENT LOCKED EVALUATION)")
    print("=" * 90)
    print(f"{'Disease':<16} | {'Thresh':<6} | {'Precision':<10} | {'Recall':<10} | {'F1-Score':<10} | {'ROC-AUC':<10} | {'Support'}")
    print("-" * 90)
    for c in CLASS_NAMES:
        res = per_class_results[c]
        print(f"{c:<16} | {res['threshold']:<6.2f} | {res['precision']*100:<9.1f}% | {res['recall']*100:<9.1f}% | {res['f1']*100:<9.1f}% | {res['roc_auc']*100:<9.1f}% | {res['support']}")
    print("-" * 90)
    print(f"{'Macro Average':<16} | {'-':<6} | {macro_p*100:<9.1f}% | {macro_r*100:<9.1f}% | {macro_f1*100:<9.1f}% | {macro_roc*100:<9.1f}% | {n_samples}")
    print(f"{'Micro Average':<16} | {'-':<6} | {micro_p*100:<9.1f}% | {micro_r*100:<9.1f}% | {micro_f1*100:<9.1f}% | {micro_roc*100:<9.1f}% | {n_samples}")
    print("=" * 90)
    
    return final_metrics

if __name__ == "__main__":
    import sys
    ckpt = sys.argv[1] if len(sys.argv) > 1 else "checkpoints/best_model.pth"
    thresh = sys.argv[2] if len(sys.argv) > 2 else "checkpoints/thresholds.json"
    res = int(sys.argv[3]) if len(sys.argv) > 3 else 224
    run_final_test_evaluation(ckpt, thresh, image_size=res)
