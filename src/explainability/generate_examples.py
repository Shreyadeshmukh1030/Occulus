"""
Occulus / RetinaAware — Grad-CAM Explainability Batch Generator
Extracts representative test samples (true positives, true negatives, borderline)
and renders original, heatmap, and overlay images.
"""

import os
import json
import yaml
import numpy as np
import pandas as pd
import torch
from PIL import Image
import cv2

from src.models.convnext import build_model
from src.explainability.gradcam import ConvNeXtGradCAM
from src.dataset.dataset import get_transforms
from src.utils.metrics import CLASS_NAMES


def run_gradcam_generation(config_path="configs/config.yaml",
                           checkpoint_path="checkpoints/best_model.pth",
                           thresholds_path="checkpoints/thresholds.json",
                           predictions_csv="outputs/reports/test_predictions.csv",
                           project_root=".",
                           num_per_class=2):
    with open(os.path.join(project_root, config_path), "r", encoding="utf-8") as f:
        config = yaml.safe_load(f)

    with open(os.path.join(project_root, thresholds_path), "r", encoding="utf-8") as f:
        thresholds = json.load(f)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("\n" + "=" * 75)
    print("OCCULUS — GENERATING GRAD-CAM EXPLAINABILITY VISUALIZATIONS")
    print("=" * 75)

    model = build_model(config)
    ckpt = torch.load(os.path.join(project_root, checkpoint_path), map_location=device)
    model.load_state_dict(ckpt["model_state_dict"])
    model.to(device)
    model.eval()

    gradcam = ConvNeXtGradCAM(model)
    transform = get_transforms("test", config["data"].get("image_size", 224))

    out_dir = os.path.join(project_root, "outputs", "gradcam")
    os.makedirs(out_dir, exist_ok=True)

    df_preds = pd.read_csv(os.path.join(project_root, predictions_csv))

    examples_meta = []

    # For each class, pick True Positive, True Negative, and Borderline
    for c_idx, c_name in enumerate(CLASS_NAMES):
        t_col = f"true_{c_name}"
        p_col = f"pred_{c_name}"
        prob_col = f"prob_{c_name}"
        b_col = f"borderline_{c_name}"

        # True Positives
        tp_subset = df_preds[(df_preds[t_col] == 1) & (df_preds[p_col] == 1)]
        # True Negatives
        tn_subset = df_preds[(df_preds[t_col] == 0) & (df_preds[p_col] == 0)]
        # Borderlines
        borderline_subset = df_preds[df_preds[b_col] == True]

        selected = []
        if len(tp_subset) > 0:
            selected.append((tp_subset.iloc[0], "true_positive"))
        if len(tn_subset) > 0:
            selected.append((tn_subset.iloc[0], "true_negative"))
        if len(borderline_subset) > 0:
            selected.append((borderline_subset.iloc[0], "borderline"))

        for row, category in selected:
            img_path = row["image_path"]
            if not os.path.isabs(img_path):
                img_path = os.path.join(project_root, img_path)

            if not os.path.isfile(img_path):
                continue

            pil_img = Image.open(img_path).convert("RGB")
            orig_np = np.array(pil_img)
            tensor_in = transform(pil_img).unsqueeze(0).to(device)

            heatmap_rgb, overlay_rgb, cam_raw = gradcam.generate_visualizations(
                orig_np, tensor_in, target_class_idx=c_idx, alpha=0.45
            )

            img_id = row["image_id"]
            prefix = f"{c_name.lower()}_{category}_{img_id}"

            orig_save_path = os.path.join(out_dir, f"{prefix}_orig.png")
            heat_save_path = os.path.join(out_dir, f"{prefix}_heatmap.png")
            over_save_path = os.path.join(out_dir, f"{prefix}_overlay.png")

            Image.fromarray(cv2.resize(orig_np, (224, 224))).save(orig_save_path)
            Image.fromarray(heatmap_rgb).save(heat_save_path)
            Image.fromarray(overlay_rgb).save(over_save_path)

            examples_meta.append({
                "disease": c_name,
                "category": category,
                "image_id": img_id,
                "probability": float(row[prob_col]),
                "threshold": thresholds[c_name],
                "prediction": int(row[p_col]),
                "ground_truth": int(row[t_col]),
                "original_image": orig_save_path,
                "heatmap_image": heat_save_path,
                "overlay_image": over_save_path
            })

    gradcam.cleanup()

    meta_path = os.path.join(out_dir, "gradcam_index.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(examples_meta, f, indent=2)

    print(f"[Grad-CAM] Successfully generated {len(examples_meta)} explainability visualization sets in {out_dir}")
    return examples_meta
