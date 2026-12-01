"""
Occulus / RetinaAware — Grad-CAM Explainability Engine
Generates Class Activation Maps for ConvNeXt-Tiny to explain model predictions visually.
Highlights regions contributing to class logits without claiming clinical proof of lesion boundary.
"""

import os
import torch
import numpy as np
import cv2
from PIL import Image

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
CLASS_NAMES = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]


class ConvNeXtGradCAM:
    """
    Grad-CAM implementation tailored for ConvNeXt-Tiny architecture.
    """
    def __init__(self, model, target_layer=None):
        self.model = model
        self.model.eval()
        
        # Default to the final block of features (features[7])
        if target_layer is None:
            self.target_layer = model.features[7] if hasattr(model, 'features') else model.backbone.features[7]
        else:
            self.target_layer = target_layer

        self.gradients = None
        self.activations = None
        self.hook_handles = []
        self._register_hooks()

    def _register_hooks(self):
        def forward_hook(module, input, output):
            self.activations = output.detach()

        def backward_hook(module, grad_in, grad_out):
            self.gradients = grad_out[0].detach()

        self.hook_handles.append(self.target_layer.register_forward_hook(forward_hook))
        self.hook_handles.append(self.target_layer.register_full_backward_hook(backward_hook))

    def generate_cam(self, input_tensor, target_class_idx):
        """
        Generates 2D heatmap for input_tensor and specified class index.
        Args:
            input_tensor: (1, 3, H, W) normalized tensor
            target_class_idx: int (0 to 5)
        Returns:
            cam: 2D numpy array normalized in [0, 1]
        """
        self.model.zero_grad()
        logits = self.model(input_tensor)
        target_score = logits[0, target_class_idx]
        target_score.backward(retain_graph=True)

        # Gradients: (1, C, H, W), Activations: (1, C, H, W)
        grads = self.gradients[0] # (C, H, W)
        acts = self.activations[0] # (C, H, W)

        # Global average pool of gradients -> importance weights per channel
        weights = torch.mean(grads, dim=(1, 2)) # (C,)

        # Weighted combination of forward activation maps
        cam = torch.zeros(acts.shape[1:], dtype=torch.float32, device=acts.device)
        for i, w in enumerate(weights):
            cam += w * acts[i]

        # ReLU: retain features that positively correlate with target logit
        cam = torch.clamp(cam, min=0.0).cpu().numpy()

        # Resize to input dimensions (224x224)
        h, w = input_tensor.shape[2], input_tensor.shape[3]
        if np.max(cam) > np.min(cam):
            cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam) + 1e-8)
        else:
            cam = np.zeros_like(cam)

        cam_resized = cv2.resize(cam, (w, h), interpolation=cv2.INTER_LINEAR)
        return cam_resized

    def generate_visualizations(self, original_rgb_np, input_tensor, target_class_idx, alpha=0.45):
        """
        Generates original, heatmap, and overlay images.
        Args:
            original_rgb_np: (H, W, 3) uint8 image [0, 255]
            input_tensor: (1, 3, H, W) normalized tensor
            target_class_idx: int
        Returns:
            heatmap_rgb: (H, W, 3) uint8
            overlay_rgb: (H, W, 3) uint8
        """
        cam = self.generate_cam(input_tensor, target_class_idx)
        heatmap_uint8 = np.uint8(255 * cam)
        heatmap_color = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
        heatmap_rgb = cv2.cvtColor(heatmap_color, cv2.COLOR_BGR2RGB)

        # Resize original if needed
        h, w = cam.shape
        if original_rgb_np.shape[:2] != (h, w):
            original_rgb_np = cv2.resize(original_rgb_np, (w, h))

        overlay = np.uint8(alpha * heatmap_rgb + (1.0 - alpha) * original_rgb_np)
        return heatmap_rgb, overlay, cam

    def cleanup(self):
        for handle in self.hook_handles:
            handle.remove()
