"""
Occulus / RetinaAware — PyTorch Dataset & DataLoader
Loads curated ODIR-5K fundus images with multi-label targets [N, D, G, C, A, H].
"""

import os
import torch
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from PIL import Image
import pandas as pd


IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
TARGET_COLUMNS = ["N", "D", "G", "C", "A", "H"]


def get_transforms(split="train", image_size=224, aug_type="baseline"):
    """
    Returns train augmentation or deterministic validation/test preprocessing.
    """
    if split == "train":
        if aug_type == "retinal_safe":
            return transforms.Compose([
                transforms.Resize((image_size, image_size)),
                transforms.RandomHorizontalFlip(p=0.5),
                transforms.RandomRotation(degrees=(-10, 10)),
                transforms.RandomAffine(degrees=0, translate=(0.04, 0.04), scale=(0.95, 1.05)),
                transforms.ColorJitter(brightness=0.12, contrast=0.12, saturation=0.08),
                transforms.ToTensor(),
                transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
            ])
        else:
            return transforms.Compose([
                transforms.Resize((image_size, image_size)),
                transforms.RandomHorizontalFlip(p=0.5),
                transforms.RandomRotation(degrees=(-10, 10)),
                transforms.ColorJitter(brightness=0.1, contrast=0.1, saturation=0.08),
                transforms.ToTensor(),
                transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
            ])
    else:
        return transforms.Compose([
            transforms.Resize((image_size, image_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ])


class ODIRMultiLabelDataset(Dataset):
    """
    PyTorch Dataset for multi-label retinal fundus screening.
    """
    def __init__(self, csv_path, transform=None, project_root="."):
        self.df = pd.read_csv(csv_path)
        self.transform = transform
        self.project_root = project_root
        
        # Verify columns exist
        for col in ["image_path"] + TARGET_COLUMNS:
            if col not in self.df.columns:
                raise ValueError(f"Missing required column '{col}' in {csv_path}")

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        img_path = row["image_path"]
        
        # Resolve path
        if not os.path.isabs(img_path):
            img_path = os.path.join(self.project_root, img_path)
            
        if not os.path.isfile(img_path):
            # Fallback path if absolute path shifted
            basename = os.path.basename(img_path)
            parent = os.path.basename(os.path.dirname(img_path))
            candidate = os.path.join(self.project_root, "datasets", parent, basename)
            if os.path.isfile(candidate):
                img_path = candidate
            else:
                raise FileNotFoundError(f"Image not found at {img_path} (or {candidate})")

        # Load RGB image
        image = Image.open(img_path).convert("RGB")

        if self.transform is not None:
            image = self.transform(image)

        # 6-dimensional multi-label ground truth vector
        labels = torch.tensor(row[TARGET_COLUMNS].values.astype("float32"), dtype=torch.float32)

        return {
            "image": image,
            "labels": labels,
            "image_id": row.get("image_id", os.path.basename(img_path)),
            "patient_id": row.get("patient_id", "UNKNOWN"),
            "image_path": img_path
        }


def build_dataloaders(config, project_root=".", use_balanced_sampler=False, aug_type="baseline"):
    """
    Constructs train, validation, and test PyTorch DataLoaders.
    Supports multi-label balanced sampling and retinal-safe augmentation.
    """
    train_csv = os.path.join(project_root, config["data"]["train_csv"])
    val_csv = os.path.join(project_root, config["data"]["val_csv"])
    test_csv = os.path.join(project_root, config["data"]["test_csv"])
    
    image_size = config["data"].get("image_size", 224)
    batch_size = config["training"].get("batch_size", 16)
    num_workers = config["data"].get("num_workers", 0)

    train_ds = ODIRMultiLabelDataset(
        csv_path=train_csv,
        transform=get_transforms("train", image_size, aug_type=aug_type),
        project_root=project_root
    )
    val_ds = ODIRMultiLabelDataset(
        csv_path=val_csv,
        transform=get_transforms("val", image_size),
        project_root=project_root
    )
    test_ds = ODIRMultiLabelDataset(
        csv_path=test_csv,
        transform=get_transforms("test", image_size),
        project_root=project_root
    )

    sampler = None
    shuffle = True

    if use_balanced_sampler:
        # Multi-label class-weighted balanced sampler
        import numpy as np
        labels_mat = train_ds.df[TARGET_COLUMNS].values.astype(np.float32)
        pos_counts = labels_mat.sum(axis=0)  # Count of positives per class
        class_weights = len(train_ds) / (pos_counts + 1e-5)
        # Sample weight = sum of weights for active positive classes
        sample_weights = np.dot(labels_mat, class_weights)
        sample_weights = torch.as_tensor(sample_weights, dtype=torch.double)
        sampler = torch.utils.data.WeightedRandomSampler(sample_weights, num_samples=len(sample_weights), replacement=True)
        shuffle = False
        print(f"[DataLoader] Multi-label balanced WeightedRandomSampler activated (Classes: {pos_counts}).")

    train_loader = DataLoader(
        train_ds,
        batch_size=batch_size,
        shuffle=shuffle,
        sampler=sampler,
        num_workers=num_workers,
        pin_memory=True,
        drop_last=False
    )
    val_loader = DataLoader(
        val_ds,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=True,
        drop_last=False
    )
    test_loader = DataLoader(
        test_ds,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=True,
        drop_last=False
    )

    return train_loader, val_loader, test_loader
