"""
Occulus / RetinaAware — Validation-Set Threshold Optimization
Optimizes class-specific decision thresholds solely on the validation dataset to maximize F1 score.
Guarantees NO test data leakage.
"""

import json
import numpy as np
from sklearn.metrics import f1_score

CLASS_NAMES = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]


def optimize_thresholds(val_targets, val_probs, search_step=0.02, min_thresh=0.10, max_thresh=0.90):
    """
    Finds the optimal probability threshold for each class that maximizes the F1 score on validation data.
    
    Args:
        val_targets: np.ndarray of shape (N, 6) binary ground truths
        val_probs: np.ndarray of shape (N, 6) model sigmoid output probabilities
    Returns:
        optimal_thresholds: dict {class_name: float}
        optimal_f1s: dict {class_name: float}
    """
    val_targets = np.asarray(val_targets, dtype=np.int32)
    val_probs = np.asarray(val_probs, dtype=np.float32)

    candidate_thresholds = np.arange(min_thresh, max_thresh + 1e-5, search_step)
    optimal_thresholds = {}
    optimal_f1s = {}

    for i, c_name in enumerate(CLASS_NAMES):
        y_true = val_targets[:, i]
        y_prob = val_probs[:, i]

        best_t = 0.5
        best_f1 = -1.0

        for t in candidate_thresholds:
            y_pred = (y_prob >= t).astype(np.int32)
            score = f1_score(y_true, y_pred, zero_division=0)
            if score > best_f1:
                best_f1 = score
                best_t = float(t)

        # Fallback to default if no positive predicted or 0 F1 across all search
        if best_f1 <= 0.0:
            best_t = 0.5
            best_f1 = f1_score(y_true, (y_prob >= 0.5).astype(np.int32), zero_division=0)

        optimal_thresholds[c_name] = round(best_t, 3)
        optimal_f1s[c_name] = round(float(best_f1), 4)

    return optimal_thresholds, optimal_f1s


def save_thresholds(thresholds_dict, filepath="checkpoints/thresholds.json"):
    """
    Saves optimized thresholds to JSON file.
    """
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(thresholds_dict, f, indent=2)
    print(f"[Thresholds] Saved class-specific decision thresholds to {filepath}")
