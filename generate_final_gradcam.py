import os
import json
import torch
import numpy as np
import pandas as pd
from PIL import Image
import cv2
import matplotlib.pyplot as plt

from src.models.convnext import ConvNeXtTinyMultiLabel
from src.explainability.gradcam import ConvNeXtGradCAM
from src.dataset.dataset import get_transforms
from src.utils.metrics import CLASS_NAMES

CLASS_CODES = ["N", "D", "G", "C", "A", "H"]

def main():
    print("=" * 80)
    print("OCCULUS / RETINAAWARE — GENERATING FINAL GRAD-CAM VISUALIZATIONS")
    print("=" * 80)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    checkpoint_path = "experiments/experiment_6/model_exp6.pth"
    thresholds_path = "experiments/experiment_6/thresholds_exp6.json"
    test_csv = "data/metadata/test.csv"
    out_dir = "explainability/gradcam"
    os.makedirs(out_dir, exist_ok=True)

    with open(thresholds_path, "r", encoding="utf-8") as f:
        thresholds = json.load(f)

    # Load Model
    model = ConvNeXtTinyMultiLabel(num_classes=6, pretrained=False)
    ckpt = torch.load(checkpoint_path, map_location=device)
    state_dict = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()

    gradcam = ConvNeXtGradCAM(model)
    transform = get_transforms("test", 224)

    test_df = pd.read_csv(test_csv)
    
    # Run test inference to get exact probabilities
    records = []
    with torch.no_grad():
        for idx, row in test_df.iterrows():
            img_path = row["image_path"]
            if not os.path.isabs(img_path):
                img_path = os.path.abspath(img_path)
            if not os.path.exists(img_path):
                continue
            pil_img = Image.open(img_path).convert("RGB")
            t_in = transform(pil_img).unsqueeze(0).to(device)
            logits = model(t_in)
            probs = torch.sigmoid(logits).cpu().numpy()[0]
            
            rec = {
                "image_id": row["image_id"],
                "image_path": img_path,
                "eye": row.get("eye", "unknown")
            }
            for i, c in enumerate(CLASS_NAMES):
                rec[f"true_{c}"] = int(row[CLASS_CODES[i]])
                rec[f"prob_{c}"] = float(probs[i])
                rec[f"pred_{c}"] = int(probs[i] >= thresholds[c])
            records.append(rec)
            
    df_eval = pd.DataFrame(records)
    
    # For each class, pick a True Positive (or exemplary positive) and render Grad-CAM
    generated_list = []
    
    for c_idx, c_name in enumerate(CLASS_NAMES):
        t_col = f"true_{c_name}"
        p_col = f"pred_{c_name}"
        prob_col = f"prob_{c_name}"
        thresh = thresholds[c_name]
        
        # Pick best True Positive (high confidence)
        tp_candidates = df_eval[(df_eval[t_col] == 1) & (df_eval[p_col] == 1)].sort_values(by=prob_col, ascending=False)
        if len(tp_candidates) == 0:
            # Fallback to true positive if threshold was conservative
            tp_candidates = df_eval[df_eval[t_col] == 1].sort_values(by=prob_col, ascending=False)
            
        sample = tp_candidates.iloc[0]
        img_path = sample["image_path"]
        pil_img = Image.open(img_path).convert("RGB")
        orig_np = np.array(pil_img)
        t_in = transform(pil_img).unsqueeze(0).to(device)
        
        heatmap_rgb, overlay_rgb, cam_raw = gradcam.generate_visualizations(
            orig_np, t_in, target_class_idx=c_idx, alpha=0.50
        )
        
        prob = sample[prob_col]
        pred_label = "Detected" if sample[p_col] == 1 else "Not Detected"
        
        # Save individual images
        orig_resized = cv2.resize(orig_np, (224, 224))
        orig_path = os.path.join(out_dir, f"{c_name.lower()}_orig.png")
        heat_path = os.path.join(out_dir, f"{c_name.lower()}_heatmap.png")
        over_path = os.path.join(out_dir, f"{c_name.lower()}_overlay.png")
        
        Image.fromarray(orig_resized).save(orig_path)
        Image.fromarray(heatmap_rgb).save(heat_path)
        Image.fromarray(overlay_rgb).save(over_path)
        
        # Create a side-by-side publication figure
        fig, axes = plt.subplots(1, 3, figsize=(11, 4))
        axes[0].imshow(orig_resized)
        axes[0].set_title(f"Original Fundus ({sample['image_id']})", fontsize=10)
        axes[0].axis("off")
        
        axes[1].imshow(heatmap_rgb)
        axes[1].set_title(f"Grad-CAM Heatmap (ConvNeXt Stage 4)", fontsize=10)
        axes[1].axis("off")
        
        axes[2].imshow(overlay_rgb)
        axes[2].set_title(f"Overlay: {c_name} ({pred_label})\nProb: {prob:.3f} | Thresh: {thresh:.2f}", fontsize=10, fontweight="bold")
        axes[2].axis("off")
        
        plt.suptitle(f"RetinaAware Explainability: {c_name} Detection", fontsize=12, fontweight="bold", y=0.98)
        plt.tight_layout()
        trio_path = os.path.join(out_dir, f"{c_name.lower()}_gradcam_panel.png")
        plt.savefig(trio_path, dpi=180)
        plt.close()
        
        generated_list.append({
            "class": c_name,
            "image_id": sample["image_id"],
            "prob": prob,
            "threshold": thresh,
            "prediction": pred_label,
            "panel": trio_path
        })
        print(f"Generated Grad-CAM for {c_name}: Prob={prob:.3f}, Thresh={thresh:.2f}, Saved -> {trio_path}")
        
    gradcam.cleanup()
    
    with open(os.path.join(out_dir, "gradcam_summary.json"), "w", encoding="utf-8") as f:
        json.dump(generated_list, f, indent=2)
        
    print(f"\n[Grad-CAM] All 6 class panels successfully generated in {out_dir}")

if __name__ == "__main__":
    main()
