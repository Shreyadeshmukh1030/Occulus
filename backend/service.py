"""
Occulus / RetinaAware — Central Clinical Inference Service
Singleton model loader, quality gating, ConvNeXt-Tiny multi-label inference, Grad-CAM, and database integration.
"""

import os
import io
import json
import base64
import numpy as np
from datetime import datetime
from PIL import Image
import torch
import cv2

from src.models.convnext import build_model
from src.dataset.dataset import get_transforms
from src.explainability.gradcam import ConvNeXtGradCAM
from src.utils.metrics import CLASS_NAMES
from backend.database import save_screening, init_db

# Code mapping
CODE_MAP = {
    "Normal": "N",
    "Diabetes": "D",
    "Glaucoma": "G",
    "Cataract": "C",
    "AMD": "A",
    "Hypertension": "H"
}

class RetinaInferenceService:
    _instance = None

    def __init__(self):
        init_db()
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        print(f"[RetinaInferenceService] Initializing on device: {self.device}")

        # 1. Load Config
        self.project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        config_path = os.path.join(self.project_root, "configs", "config.yaml")
        import yaml
        with open(config_path, "r", encoding="utf-8") as f:
            self.config = yaml.safe_load(f)

        # 2. Load Thresholds
        thresh_path = os.path.join(self.project_root, "checkpoints", "thresholds.json")
        with open(thresh_path, "r", encoding="utf-8") as f:
            self.thresholds = json.load(f)

        # 3. Load Class Names
        classes_path = os.path.join("checkpoints", "class_names.json")
        if os.path.exists(classes_path):
            with open(classes_path, "r", encoding="utf-8") as f:
                self.class_names = json.load(f)
        else:
            self.class_names = CLASS_NAMES
        if self.class_names != CLASS_NAMES:
            raise ValueError(f"Checkpoint classes {self.class_names!r} do not match model classes {CLASS_NAMES!r}")
        if any(not isinstance(v, (int, float)) or not 0 <= float(v) <= 1 for v in self.thresholds.values()):
            raise ValueError("Every configured classification threshold must be between 0 and 1")

        # 4. Load Model
        ckpt_path = os.path.join(self.project_root, "checkpoints", "best_model.pth")
        ckpt = torch.load(ckpt_path, map_location=self.device, weights_only=False)
        state_dict = ckpt["model_state_dict"]
        
        if any(k.startswith("classifier.2.1.") for k in state_dict.keys()):
            from scripts.v2_train_suite import build_v2_model
            self.model = build_v2_model("ConvNeXt-Tiny", num_classes=6, pretrained=False)
            self.model.load_state_dict(state_dict)
        elif any(k.startswith("features.") for k in state_dict.keys()):
            model_config = {**self.config, "model": {**self.config.get("model", {}), "pretrained": False}}
            self.model = build_model(model_config)
            self.model.backbone.load_state_dict(state_dict)
        else:
            model_config = {**self.config, "model": {**self.config.get("model", {}), "pretrained": False}}
            self.model = build_model(model_config)
            self.model.load_state_dict(state_dict)
        self.model.to(self.device)
        self.model.eval()

        img_size = ckpt.get("config", {}).get("image_size", self.config.get("data", {}).get("image_size", 224))
        self.transform = get_transforms("test", img_size)
        self.gradcam = ConvNeXtGradCAM(self.model)

        os.makedirs(os.path.join(self.project_root, "outputs", "screenings"), exist_ok=True)
        print("[RetinaInferenceService] Model and Grad-CAM successfully locked and loaded.")

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def assess_quality(self, pil_img: Image.Image) -> dict:
        """
        Quality gating layer: computes objective visual parameters and flags unanalyzable images.
        """
        np_img = np.array(pil_img)
        issues = []

        if np_img.ndim != 3 or np_img.shape[2] != 3:
            issues.append("Invalid color space (non-RGB)")

        gray = np.mean(np_img, axis=2).astype(np.float32)
        mean_intensity = float(np.mean(np_img))
        std_contrast = float(np.std(gray))
        sharpness = float(cv2.Laplacian(gray, cv2.CV_32F).var())

        # Check issues
        if mean_intensity < 25.0:
            issues.append("Extreme underexposure / darkness")
        elif mean_intensity > 230.0:
            issues.append("Extreme overexposure / saturation")

        if sharpness < 45.0:
            issues.append("Severe optical blur / insufficient detail")

        if std_contrast < 15.0:
            issues.append("Extremely low visual contrast")

        suitable = len(issues) == 0
        deductions = len(issues) * 35.0
        score = max(5.0, min(99.0, 96.0 - deductions + (min(sharpness, 200.0) / 50.0)))

        return {
            "score": round(score, 1),
            "label": "ACCEPTABLE" if suitable else "INSUFFICIENT",
            "suitable_for_screening": suitable,
            "issues": issues,
            "statistics": {
                "brightness": round(mean_intensity, 1),
                "sharpness": round(sharpness, 1),
                "contrast": round(std_contrast, 1),
                "noise": round(float(np.std(np_img[:20, :20])), 2),
                "saturation": round(float(np.mean(np.max(np_img, axis=2) - np.min(np_img, axis=2))), 1)
            }
        }

    def analyze_screening(
        self,
        image_bytes: bytes,
        patient_id: str = "PT-00101",
        eye: str = "Left",
        notes: str = "",
        patient_name: str = "Eleanor Vance",
        age: int = 62
    ) -> dict:
        """
        Full end-to-end execution: Decodes image, evaluates quality, runs ConvNeXt-Tiny,
        applies saved thresholds, creates Grad-CAM, persists to database, and returns schema.
        """
        screening_id = f"SCR-{datetime.now().strftime('%Y%m%d')}-{np.random.randint(1000, 9999)}"

        # 1. Decode Image
        try:
            pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            return {
                "screening_id": screening_id,
                "status": "ERROR",
                "message": f"Corrupt image file: {str(e)}",
                "patient": {"id": patient_id, "name": patient_name, "age": age},
                "eye": eye
            }

        # Save raw image to output folder
        raw_img_rel = os.path.join(self.project_root, "outputs", "screenings", f"{screening_id}_orig.png")
        pil_img.save(raw_img_rel, format="PNG")

        # 2. Quality Assessment (Informational visual parameters)
        quality = self.assess_quality(pil_img)
        if not quality["suitable_for_screening"]:
            return {
                "screening_id": screening_id,
                "status": "QUALITY_INSUFFICIENT",
                "patient": {"id": patient_id, "name": patient_name, "age": age},
                "eye": eye,
                "quality": quality,
                "message": "Image quality is insufficient for analysis. Please capture a clearer, well-lit retinal image.",
                "disclaimer": "AI-assisted screening result for research. Requires ophthalmologist review. Not a clinical diagnosis."
            }

        # 3. Model Inference (ImageNet Normalized, 224x224 RGB)
        tensor_in = self.transform(pil_img).unsqueeze(0).to(self.device)
        with torch.no_grad():
            logits = self.model(tensor_in)
            probs = torch.sigmoid(logits).cpu().numpy()[0]

        # 4. Clinical Decision & Mutually Exclusive Normal Post-Processing
        raw_detections = {}
        detected_diseases = []
        for i, c in enumerate(self.class_names):
            prob = float(probs[i])
            thresh = float(self.thresholds.get(c, 0.5))
            raw_det = prob >= thresh
            raw_detections[c] = raw_det
            if raw_det and c != "Normal":
                detected_diseases.append(c)

        if len(detected_diseases) > 0:
            status = "COMPLETED"
            screening_status = "DISEASE_SUSPECTED" if len(detected_diseases) == 1 else "MULTIPLE_FINDINGS"
            normal_detected = False
            primary_result = f"{' and '.join(detected_diseases)} detected"
            requires_review = True
            top_class = max(detected_diseases, key=lambda d: probs[self.class_names.index(d)] - self.thresholds.get(d, 0.5))
        else:
            status = "COMPLETED"
            if raw_detections.get("Normal", False):
                screening_status = "CLEAR"
                normal_detected = True
                norm_prob_pct = round(probs[self.class_names.index("Normal")] * 100)
                primary_result = f"Screening result: No target conditions detected (Normal-class: {norm_prob_pct}%)"
                requires_review = False
                top_class = "Normal"
            else:
                screening_status = "INCONCLUSIVE"
                normal_detected = False
                primary_result = "No target conditions detected above calibrated threshold."
                requires_review = False
                top_class = "Normal"

        predictions_list = []
        for i, c in enumerate(self.class_names):
            prob = float(probs[i])
            thresh = float(self.thresholds.get(c, 0.5))
            final_det = normal_detected if c == "Normal" else (c in detected_diseases)

            predictions_list.append({
                "class_name": c,
                "code": CODE_MAP.get(c, c[0]),
                "probability": round(prob, 4),
                "threshold": round(thresh, 3),
                "detected": bool(final_det),
                "raw_exceeds_threshold": bool(raw_detections[c])
            })

        # 5. Dynamic Grad-CAM Generation
        top_idx = self.class_names.index(top_class)
        heatmap_rgb, overlay_rgb, _ = self.gradcam.generate_visualizations(
            np.array(pil_img), tensor_in, target_class_idx=top_idx, alpha=0.45
        )

        heatmap_rel = os.path.join(self.project_root, "outputs", "screenings", f"{screening_id}_heatmap.png")
        overlay_rel = os.path.join(self.project_root, "outputs", "screenings", f"{screening_id}_overlay.png")

        Image.fromarray(heatmap_rgb).save(heatmap_rel, format="PNG")
        Image.fromarray(overlay_rgb).save(overlay_rel, format="PNG")

        raw_img_web = os.path.relpath(raw_img_rel, self.project_root).replace("\\", "/")
        heatmap_web = os.path.relpath(heatmap_rel, self.project_root).replace("\\", "/")
        overlay_web = os.path.relpath(overlay_rel, self.project_root).replace("\\", "/")

        explanation_data = {
            "disease": top_class,
            "original_path": raw_img_web,
            "heatmap_path": heatmap_web,
            "overlay_path": overlay_web,
            "target_class": top_class,
            "gradcam_original": self._img_to_b64(pil_img),
            "gradcam_heatmap": self._arr_to_b64(heatmap_rgb),
            "gradcam_overlay": self._arr_to_b64(overlay_rgb),
            "interpretation": f"The highlighted regions indicate anatomical areas that contributed to the model's prediction of {top_class}."
        }

        # Determine clinical triage SLA priority
        if any(d in ("Glaucoma", "AMD") for d in detected_diseases):
            priority = "Urgent (<4h SLA)"
        elif any(d in ("Diabetes", "Cataract", "Hypertension") for d in detected_diseases):
            priority = "High (Same-Day)"
        else:
            priority = "Routine"

        # 6. Database Storage
        save_screening(
            screening_id=screening_id,
            patient_id=patient_id,
            patient_name=patient_name,
            age=age,
            eye=eye,
            image_path=raw_img_web,
            status=status,
            primary_result=primary_result,
            notes=notes or f"Automated ConvNeXt-Tiny multi-label inference. Calibrated thresholds applied.",
            quality_data=quality,
            predictions_data=predictions_list,
            explanation_data=explanation_data,
            priority=priority
        )

        return {
            "screening_id": screening_id,
            "id": screening_id,
            "status": status,
            "priority": priority,
            "screening_status": screening_status,
            "patient": {"id": patient_id, "name": patient_name, "age": age},
            "eye": eye,
            "image": {
                "original_url": raw_img_web,
                "processed_url": raw_img_web
            },
            "quality": quality,
            "predictions": predictions_list,
            "summary": {
                "detected_conditions": detected_diseases,
                "primary_result": primary_result,
                "requires_ophthalmologist_review": requires_review
            },
            "explanation": explanation_data,
            "model": {"name": "ConvNeXt-Tiny", "version": "1.0"},
            "created_at": datetime.now().isoformat(),
            "disclaimer": "AI-assisted screening result for research. Requires ophthalmologist review. Not a clinical diagnosis."
        }

    def explain_target_condition(self, image_bytes: bytes, target_class: str) -> dict:
        """
        Dynamically generates Grad-CAM for any specified class on the uploaded image.
        """
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        tensor_in = self.transform(pil_img).unsqueeze(0).to(self.device)

        idx = self.class_names.index(target_class) if target_class in self.class_names else 0
        heatmap_rgb, overlay_rgb, _ = self.gradcam.generate_visualizations(
            np.array(pil_img), tensor_in, target_class_idx=idx, alpha=0.45
        )

        return {
            "target_class": target_class,
            "gradcam_heatmap": self._arr_to_b64(heatmap_rgb),
            "gradcam_overlay": self._arr_to_b64(overlay_rgb),
            "interpretation": f"The highlighted regions indicate areas that contributed to the model's prediction for {target_class}."
        }

    def _img_to_b64(self, img: Image.Image) -> str:
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("utf-8")

    def _arr_to_b64(self, arr: np.ndarray) -> str:
        return self._img_to_b64(Image.fromarray(arr))
