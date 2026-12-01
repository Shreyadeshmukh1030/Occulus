"""
Occulus / RetinaAware — ConvNeXt-Tiny Multi-Label Model Architecture
Provides ImageNet pretrained ConvNeXt-Tiny with custom 6-output linear classification head.
"""

import torch
import torch.nn as nn
import torchvision.models as models


class ConvNeXtTinyMultiLabel(nn.Module):
    """
    ConvNeXt-Tiny configured for 6-class multi-label retinal screening.
    Output: 6 unnormalized logits (independent sigmoid activations).
    """
    def __init__(self, num_classes=6, pretrained=True, dropout=0.2):
        super(ConvNeXtTinyMultiLabel, self).__init__()
        weights = models.ConvNeXt_Tiny_Weights.DEFAULT if pretrained else None
        self.backbone = models.convnext_tiny(weights=weights)
        
        in_features = self.backbone.classifier[2].in_features  # 768
        
        # Replace the 1000-class ImageNet head with our custom multi-label head
        self.backbone.classifier = nn.Sequential(
            self.backbone.classifier[0],  # LayerNorm2d
            self.backbone.classifier[1],  # Flatten
            nn.Dropout(p=dropout),
            nn.Linear(in_features, num_classes)
        )
        self.num_classes = num_classes

    def forward(self, x):
        return self.backbone(x)

    def freeze_backbone(self):
        """
        Stage 1: Freeze all feature extraction layers, train only classification head.
        """
        for param in self.backbone.features.parameters():
            param.requires_grad = False
        for param in self.backbone.classifier.parameters():
            param.requires_grad = True

    def unfreeze_backbone(self):
        """
        Stage 2: Unfreeze backbone for end-to-end fine-tuning with differential learning rates.
        """
        for param in self.backbone.features.parameters():
            param.requires_grad = True
        for param in self.backbone.classifier.parameters():
            param.requires_grad = True

    def get_gradcam_target_layer(self):
        """
        Returns the final convolutional block in features for Grad-CAM attribution.
        """
        return self.backbone.features[7]


def build_model(config):
    """
    Factory function to instantiate ConvNeXt-Tiny from configuration dict.
    """
    num_classes = config.get("model", {}).get("num_classes", 6)
    pretrained = config.get("model", {}).get("pretrained", True)
    dropout = config.get("model", {}).get("dropout", 0.2)
    
    model = ConvNeXtTinyMultiLabel(
        num_classes=num_classes,
        pretrained=pretrained,
        dropout=dropout
    )
    return model
