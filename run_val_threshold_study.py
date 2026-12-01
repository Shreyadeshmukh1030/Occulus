import os
import json
import torch
import numpy as np
import pandas as pd
from PIL import Image
from torchvision import transforms
from sklearn.metrics import precision_recall_fscore_support, roc_auc_score, average_precision_score

from src.models.convnext import ConvNeXtTinyMultiLabel

CLASS_NAMES = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]
CLASS_CODES = ["N", "D", "G", "C", "A", "H"]

def evaluate_validation_model(checkpoint_path="checkpoints/best_model.pth", val_csv="data/metadata/val.csv"):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"[Study] Evaluating on device: {device}")
    
    # 1. Load Model
    model = ConvNeXtTinyMultiLabel(num_classes=6, pretrained=False)
    checkpoint = torch.load(checkpoint_path, map_location=device)
    state_dict = checkpoint["model_state_dict"] if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint else checkpoint
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()
    
    # 2. Validation Transforms (Identical to validation inference)
    val_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])
    
    # 3. Load Validation Dataset
    df = pd.read_csv(val_csv)
    targets = df[CLASS_CODES].values.astype(np.int32)
    
    all_probs = []
    print(f"[Study] Running inference on {len(df)} validation images...")
    
    with torch.no_grad():
        for idx, row in df.iterrows():
            img_path = row["image_path"]
            img = Image.open(img_path).convert("RGB")
            t_img = val_transform(img).unsqueeze(0).to(device)
            logits = model(t_img)
            probs = torch.sigmoid(logits).cpu().numpy()[0]
            all_probs.append(probs)
            
    val_probs = np.array(all_probs)
    
    # 4. Generate Fine-Grained Threshold Curve (0.10 -> 0.90) for each class
    thresholds = np.arange(0.10, 0.92, 0.02)
    
    curve_data = []
    recommended_thresholds = {}
    
    print("\n" + "=" * 80)
    print("VALIDATION THRESHOLD SWEEP (PRECISION, RECALL, F1 vs THRESHOLD)")
    print("=" * 80)
    
    for i, c_name in enumerate(CLASS_NAMES):
        y_true = targets[:, i]
        y_prob = val_probs[:, i]
        
        # Calculate ROC-AUC & PR-AUC on Val
        roc = roc_auc_score(y_true, y_prob) if len(np.unique(y_true)) > 1 else 0.5
        pr = average_precision_score(y_true, y_prob) if len(np.unique(y_true)) > 1 else 0.0
        
        best_f1 = 0.0
        best_t_f1 = 0.50
        
        screening_t = 0.50
        screening_f1 = 0.0
        
        print(f"\n--- Class: {c_name} (Val Positive Support: {int(y_true.sum())}/199 | ROC-AUC: {roc*100:.2f}%) ---")
        print(f"{'Threshold':<10} | {'Precision':<10} | {'Recall':<10} | {'F1-Score':<10}")
        print("-" * 46)
        
        for t in thresholds:
            y_pred = (y_prob >= t).astype(int)
            p, r, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="binary", zero_division=0)
            
            curve_data.append({
                "class": c_name,
                "threshold": round(float(t), 2),
                "precision": round(float(p), 4),
                "recall": round(float(r), 4),
                "f1": round(float(f1), 4)
            })
            
            if float(t) in [0.20, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80]:
                print(f"{t:<10.2f} | {p*100:<9.1f}% | {r*100:<9.1f}% | {f1*100:<9.1f}%")
                
            if f1 > best_f1:
                best_f1 = f1
                best_t_f1 = float(t)
                
        # For screening: if hypertension/glaucoma recall is low, pick threshold with high recall (>=70-80%) while maintaining sensible precision
        if c_name == "Hypertension":
            # Target recall >= 65-75% on validation
            candidates = [c for c in curve_data if c["class"] == "Hypertension" and c["recall"] >= 0.65 and c["precision"] >= 0.40]
            if candidates:
                best_screening = max(candidates, key=lambda x: x["f1"])
                screening_t = best_screening["threshold"]
            else:
                screening_t = best_t_f1
        elif c_name == "Glaucoma":
            candidates = [c for c in curve_data if c["class"] == "Glaucoma" and c["recall"] >= 0.80]
            if candidates:
                best_screening = max(candidates, key=lambda x: x["f1"])
                screening_t = best_screening["threshold"]
            else:
                screening_t = best_t_f1
        else:
            screening_t = best_t_f1
            
        recommended_thresholds[c_name] = {
            "max_f1_threshold": round(best_t_f1, 2),
            "max_f1": round(best_f1, 4),
            "screening_threshold": round(screening_t, 2)
        }
        
    # Save curves to CSV
    pd.DataFrame(curve_data).to_csv("reports/validation_threshold_curves.csv", index=False)
    with open("reports/validation_threshold_recommendations.json", "w") as fp:
        json.dump(recommended_thresholds, fp, indent=2)
        
    print("\n" + "=" * 80)
    print("RECOMMENDED VALIDATION-OPTIMIZED THRESHOLDS")
    print("=" * 80)
    for c, info in recommended_thresholds.items():
        print(f"{c:<16}: Screening Threshold = {info['screening_threshold']} (Val F1 = {info['max_f1']*100:.1f}%)")
        
    # Calculate Macro F1 with recommended thresholds on Val
    val_preds = np.zeros_like(val_probs)
    for i, c_name in enumerate(CLASS_NAMES):
        t = recommended_thresholds[c_name]["screening_threshold"]
        val_preds[:, i] = (val_probs[:, i] >= t).astype(int)
        
    _, _, f1_per_class, _ = precision_recall_fscore_support(targets, val_preds, average=None, zero_division=0)
    val_macro_f1 = np.mean(f1_per_class)
    val_macro_roc = np.mean([roc_auc_score(targets[:, i], val_probs[:, i]) for i in range(6)])
    val_macro_pr = np.mean([average_precision_score(targets[:, i], val_probs[:, i]) for i in range(6)])
    
    print("\n" + "=" * 80)
    print(f"VALIDATION PERFORMANCE WITH OPTIMIZED THRESHOLDS:")
    print(f"  Val Macro ROC-AUC: {val_macro_roc*100:.2f}%")
    print(f"  Val Macro PR-AUC:  {val_macro_pr*100:.2f}%")
    print(f"  Val Macro F1:      {val_macro_f1*100:.2f}%")
    print("=" * 80)
    
    return val_macro_f1, val_macro_roc, val_macro_pr, f1_per_class, recommended_thresholds

if __name__ == "__main__":
    evaluate_validation_model()
