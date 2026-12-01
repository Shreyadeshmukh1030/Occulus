"""
Occulus / RetinaAware — V2 Retinal Field Preprocessing & Visualization Suite
Implements Step 7:
1. Retinal field boundary detection and black-background removal
2. Optic disc, macula, and vessel structure preservation
3. Aspect-ratio preserving square cropping
4. Representative Before/After/Augmented visualization panels in evaluation/v2/preprocessing_samples/
"""

import os
import glob
import numpy as np
from PIL import Image
import cv2
import matplotlib.pyplot as plt
import torchvision.transforms as transforms

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

def crop_retinal_field(img: Image.Image, tolerance: int = 15, padding_ratio: float = 0.02) -> Image.Image:
    """
    Detects the circular retinal field in a fundus photograph, removes excessive
    black borders, and returns an aspect-ratio-preserving square crop that protects
    the optic disc, macula, and peripheral retinal vasculature.
    """
    np_img = np.array(img)
    if np_img.ndim != 3 or np_img.shape[2] != 3:
        return img
    
    # Compute luminance mask
    gray = cv2.cvtColor(np_img, cv2.COLOR_RGB2GRAY)
    mask = gray > tolerance
    
    # If mask is too small or covers nearly entire image, return original
    h, w = gray.shape
    total_pixels = h * w
    retina_pixels = np.count_nonzero(mask)
    if retina_pixels < 0.20 * total_pixels:
        return img
    
    # Find bounding box of retinal pixels
    coords = np.argwhere(mask)
    y_min, x_min = coords.min(axis=0)
    y_max, x_max = coords.max(axis=0)
    
    crop_w = x_max - x_min
    crop_h = y_max - y_min
    
    # Ensure crop contains meaningful retinal area
    if crop_w < 0.3 * w or crop_h < 0.3 * h:
        return img
        
    # Add subtle safety padding (to avoid clipping peripheral arcade or disc)
    pad_x = int(crop_w * padding_ratio)
    pad_y = int(crop_h * padding_ratio)
    
    x1 = max(0, x_min - pad_x)
    y1 = max(0, y_min - pad_y)
    x2 = min(w, x_max + pad_x)
    y2 = min(h, y_max + pad_y)
    
    # Make bounding box square around retinal center
    box_w = x2 - x1
    box_h = y2 - y1
    max_side = max(box_w, box_h)
    
    center_x = (x1 + x2) // 2
    center_y = (y1 + y2) // 2
    
    sq_x1 = max(0, center_x - max_side // 2)
    sq_y1 = max(0, center_y - max_side // 2)
    sq_x2 = min(w, sq_x1 + max_side)
    sq_y2 = min(h, sq_y1 + max_side)
    
    # Adjust in case edges clamped
    if sq_x2 - sq_x1 < max_side and sq_x1 > 0:
        sq_x1 = max(0, sq_x2 - max_side)
    if sq_y2 - sq_y1 < max_side and sq_y1 > 0:
        sq_y1 = max(0, sq_y2 - max_side)
        
    cropped = img.crop((sq_x1, sq_y1, sq_x2, sq_y2))
    return cropped

def get_v2_transforms(split="train", image_size=224, aug_type="retinal_safe"):
    """
    Returns the V2 transform pipeline with integrated retinal field cropping.
    """
    base_ops = [
        transforms.Lambda(lambda img: crop_retinal_field(img)),
        transforms.Resize((image_size, image_size), interpolation=transforms.InterpolationMode.BILINEAR),
    ]
    
    if split == "train":
        if aug_type == "retinal_safe":
            aug_ops = [
                transforms.RandomHorizontalFlip(p=0.5),
                transforms.RandomRotation(degrees=(-10, 10)),
                transforms.RandomAffine(degrees=0, translate=(0.04, 0.04), scale=(0.96, 1.04)),
                transforms.ColorJitter(brightness=0.12, contrast=0.12, saturation=0.08),
                transforms.ToTensor(),
                transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
            ]
        else:
            aug_ops = [
                transforms.RandomHorizontalFlip(p=0.5),
                transforms.RandomRotation(degrees=(-10, 10)),
                transforms.ToTensor(),
                transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
            ]
        return transforms.Compose(base_ops + aug_ops)
    else:
        val_ops = [
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
        ]
        return transforms.Compose(base_ops + val_ops)

def generate_preprocessing_visualizations(output_dir="evaluation/v2/preprocessing_samples"):
    """
    Selects representative fundus images from each category and saves
    comparative 4-panel figures: Original -> Cropped -> Resized (224) -> Augmented.
    """
    os.makedirs(output_dir, exist_ok=True)
    sample_categories = ["cataract", "diabetes", "glaucoma", "hypertension", "ageDegeneration", "normal"]
    
    demo_aug = transforms.Compose([
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomRotation(degrees=(-10, 10)),
        transforms.RandomAffine(degrees=0, translate=(0.04, 0.04), scale=(0.96, 1.04)),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.10)
    ])
    
    print("\n" + "=" * 80)
    print("GENERATING V2 PREPROCESSING VISUALIZATION PANELS")
    print("=" * 80)
    
    for cat in sample_categories:
        files = glob.glob(f"datasets/{cat}/*.png") + glob.glob(f"datasets/{cat}/*.jpg")
        if not files:
            continue
        sample_path = files[0]
        orig_img = Image.open(sample_path).convert("RGB")
        
        # 1. Cropped
        cropped_img = crop_retinal_field(orig_img)
        
        # 2. Resized
        resized_img = cropped_img.resize((224, 224), Image.Resampling.BILINEAR)
        
        # 3. Augmented
        augmented_img = demo_aug(resized_img)
        
        # Build 4-column figure
        fig, axes = plt.subplots(1, 4, figsize=(14, 3.8))
        
        axes[0].imshow(orig_img)
        axes[0].set_title(f"1. Original Image\n{orig_img.size[0]}x{orig_img.size[1]} ({cat})", fontsize=10)
        axes[0].axis("off")
        
        axes[1].imshow(cropped_img)
        axes[1].set_title(f"2. Retinal Field Crop\n{cropped_img.size[0]}x{cropped_img.size[1]} (Field Preserved)", fontsize=10)
        axes[1].axis("off")
        
        axes[2].imshow(resized_img)
        axes[2].set_title("3. Standardized Resize\n224x224 (Square Grid)", fontsize=10)
        axes[2].axis("off")
        
        axes[3].imshow(augmented_img)
        axes[3].set_title("4. Retinal-Safe Aug\nFlip + Rot(±10°) + Jitter", fontsize=10)
        axes[3].axis("off")
        
        plt.suptitle(f"OCCULUS V2 Preprocessing Pipeline — Category: {cat.upper()}", fontsize=12, fontweight="bold", y=0.98)
        plt.tight_layout()
        save_path = os.path.join(output_dir, f"prep_{cat}.png")
        plt.savefig(save_path, dpi=160)
        plt.close()
        print(f"  --> Saved preprocessing panel: {save_path}")
        
    print(f"\n[Preprocessing] All visual verification panels saved in: {output_dir}")

if __name__ == "__main__":
    generate_preprocessing_visualizations()
