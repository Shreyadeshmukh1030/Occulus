"""
Occulus / RetinaAware — Standalone Production Inference Package
API-independent clinical inference engine with quality check, multi-label disease prediction, and Grad-CAM.
"""

import os
import json
import yaml
import numpy as np
import torch
from PIL import Image

from src.models.convnext import build_model
from src.dataset.dataset import get_transforms, IMAGENET_MEAN, IMAGENET_STD
from src.explainability.gradcam import ConvNeXtGradCAM
from src.utils.metrics import CLASS_NAMES


class OcculusPredictor:
    """
    Production-ready inference interface for Occulus AI screening.
    """
    def __init__(self, model, config, thresholds, device=None):
        self.model = model
        self.config = config
        self.thresholds = thresholds
        self.device = device or torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)
        self.model.eval()
        self.transform = get_transforms("test", config["data"].get("image_size", 224))
        self.class_names = CLASS_NAMES
        self.gradcam = ConvNeXtGradCAM(self.model)

    @classmethod
    def load(cls, checkpoint_dir="checkpoints", config_path="configs/config.yaml", project_root="."):
        with open(os.path.join(project_root, config_path), "r", encoding="utf-8") as f:
            config = yaml.safe_load(f)

        thresh_path = os.path.join(project_root, checkpoint_dir, "thresholds.json")
        with open(thresh_path, "r", encoding="utf-8") as f:
            thresholds = json.load(f)

        ckpt_path = os.path.join(project_root, checkpoint_dir, "best_model.pth")
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        model = build_model(config)
        ckpt = torch.load(ckpt_path, map_location=device)
        model.load_state_dict(ckpt["model_state_dict"])

        return cls(model, config, thresholds, device)

    def assess_quality(self, pil_image):
        """
        Quality-aware gating: checks basic image characteristics before screening inference.
        Returns:
            quality_dict: {score, is_suitable, issues, message}
        """
        issues = []
        np_img = np.array(pil_image)

        # 1. Dimension check
        if np_img.ndim != 3 or np_img.shape[2] != 3:
            issues.append("Non-RGB image channel structure")

        # 2. Illumination checks
        mean_intensity = np.mean(np_img)
        if mean_intensity < 25.0:
            issues.append("Severe underexposure / darkness")
        elif mean_intensity > 230.0:
            issues.append("Severe overexposure / saturation")

        # 3. Blur / variance check
        gray = np.mean(np_img, axis=2).astype(np.float32)
        laplacian_var = float(np.var(gray))
        if laplacian_var < 50.0:
            issues.append("Insufficient sharpness / severe blur")

        is_suitable = len(issues) == 0
        score = max(0.0, min(100.0, 100.0 - (len(issues) * 35.0)))

        return {
            "quality_score": round(score, 1),
            "suitable_for_screening": is_suitable,
            "status": "Suitable for this system's AI analysis" if is_suitable else "Quality insufficient for screening",
            "issues": issues,
            "mean_intensity": round(float(mean_intensity), 1),
            "variance": round(laplacian_var, 1)
        }

    def predict(self, image_input):
        """
        Performs multi-label disease prediction.
        Args:
            image_input: PIL.Image or filepath string
        Returns:
            result_dict: quality, probabilities, binary decisions, thresholds
        """
        if isinstance(image_input, str):
            image = Image.open(image_input).convert("RGB")
        else:
            image = image_input.convert("RGB")

        # 1. Quality Assessment
        quality = self.assess_quality(image)

        # 2. Forward Pass
        tensor_in = self.transform(image).unsqueeze(0).to(self.device)
        with torch.no_grad():
            logits = self.model(tensor_in)
            probs = torch.sigmoid(logits).cpu().numpy()[0]

        # 3. Decision thresholding & borderline tagging
        predictions = {}
        detected_conditions = []
        for i, c in enumerate(CLASS_NAMES):
            prob = float(probs[i])
            thresh = float(self.thresholds.get(c, 0.5))
            pred_bool = prob >= thresh
            is_borderline = abs(prob - thresh) <= 0.05

            predictions[c] = {
                "probability": round(prob, 4),
                "threshold": round(thresh, 3),
                "detected": bool(pred_bool),
                "borderline": bool(is_borderline),
                "status": "Detected" if pred_bool else "Not Detected"
            }
            if pred_bool:
                detected_conditions.append(c)

        return {
            "model_version": "Occulus-ConvNeXt-Tiny-v1.0",
            "quality": quality,
            "predictions": predictions,
            "detected_conditions": detected_conditions,
            "is_normal": ("Normal" in detected_conditions) and (len(detected_conditions) == 1),
            "multilabel_count": len([c for c in detected_conditions if c != "Normal"]),
            "disclaimer": "AI-assisted screening result for research. Requires ophthalmologist review. Not a clinical diagnosis."
        }

    def explain(self, image_input, target_class="Diabetes"):
        """
        Generates Grad-CAM heatmap and overlay for specified condition.
        """
        if isinstance(image_input, str):
            image = Image.open(image_input).convert("RGB")
        else:
            image = image_input.convert("RGB")

        orig_np = np.array(image)
        tensor_in = self.transform(image).unsqueeze(0).to(self.device)

        if target_class in CLASS_NAMES:
            c_idx = CLASS_NAMES.index(target_class)
        else:
            c_idx = 0

        heatmap_rgb, overlay_rgb, cam_raw = self.gradcam.generate_visualizations(
            orig_np, tensor_in, target_class_idx=c_idx, alpha=0.45
        )

        return {
            "target_class": target_class,
            "heatmap": heatmap_rgb,
            "overlay": overlay_rgb,
            "attribution_map": cam_raw
        }


# API-Ready Clean Interface Alias
RetinaModel = OcculusPredictor
