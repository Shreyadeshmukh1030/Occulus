"""
Occulus / RetinaAware — Clinical Multi-Label Evaluation Metrics
Calculates Precision, Recall, F1, ROC-AUC, and PR-AUC per class and macro/micro averages.
Safe division and handling for classes with low sample frequencies.
"""

import numpy as np
from sklearn.metrics import (
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    average_precision_score,
    multilabel_confusion_matrix,
    classification_report
)

CLASS_NAMES = ["Normal", "Diabetes", "Glaucoma", "Cataract", "AMD", "Hypertension"]


def compute_multilabel_metrics(y_true, y_probs, thresholds=None):
    """
    Args:
        y_true: np.ndarray of shape (N, 6), binary 0 or 1
        y_probs: np.ndarray of shape (N, 6), continuous probabilities in [0, 1]
        thresholds: dict or list of thresholds per class (default 0.5 for all)
    Returns:
        dict containing comprehensive per-class and aggregated macro/micro metrics.
    """
    y_true = np.asarray(y_true, dtype=np.int32)
    y_probs = np.asarray(y_probs, dtype=np.float32)
    n_samples, n_classes = y_true.shape
    
    if thresholds is None:
        thresh_vec = np.full(n_classes, 0.5)
    elif isinstance(thresholds, dict):
        thresh_vec = np.array([thresholds.get(c, 0.5) for c in CLASS_NAMES])
    else:
        thresh_vec = np.asarray(thresholds)

    # Binary decisions based on thresholds
    y_pred = (y_probs >= thresh_vec).astype(np.int32)

    metrics = {
        "per_class": {},
        "macro": {},
        "micro": {}
    }

    per_class_f1 = []
    per_class_prec = []
    per_class_rec = []
    per_class_roc = []
    per_class_pr = []

    for i, c_name in enumerate(CLASS_NAMES):
        t_col = y_true[:, i]
        p_col = y_probs[:, i]
        pred_col = y_pred[:, i]
        
        prec = precision_score(t_col, pred_col, zero_division=0)
        rec = recall_score(t_col, pred_col, zero_division=0)
        f1 = f1_score(t_col, pred_col, zero_division=0)

        # ROC-AUC calculation (requires at least 1 positive and 1 negative)
        if len(np.unique(t_col)) > 1:
            try:
                roc = roc_auc_score(t_col, p_col)
            except Exception:
                roc = 0.5
        else:
            roc = float("nan")

        # PR-AUC calculation
        if np.sum(t_col) > 0:
            try:
                pr_auc = average_precision_score(t_col, p_col)
            except Exception:
                pr_auc = float("nan")
        else:
            pr_auc = float("nan")

        metrics["per_class"][c_name] = {
            "threshold": float(thresh_vec[i]),
            "precision": float(prec),
            "recall": float(rec),
            "f1": float(f1),
            "roc_auc": float(roc) if not np.isnan(roc) else None,
            "pr_auc": float(pr_auc) if not np.isnan(pr_auc) else None,
            "support": int(np.sum(t_col))
        }

        per_class_f1.append(f1)
        per_class_prec.append(prec)
        per_class_rec.append(rec)
        if not np.isnan(roc):
            per_class_roc.append(roc)
        if not np.isnan(pr_auc):
            per_class_pr.append(pr_auc)

    # Aggregated Macro Metrics
    metrics["macro"] = {
        "precision": float(np.mean(per_class_prec)),
        "recall": float(np.mean(per_class_rec)),
        "f1": float(np.mean(per_class_f1)),
        "roc_auc": float(np.mean(per_class_roc)) if per_class_roc else None,
        "pr_auc": float(np.mean(per_class_pr)) if per_class_pr else None
    }

    # Micro Metrics (flattened)
    micro_prec = precision_score(y_true, y_pred, average="micro", zero_division=0)
    micro_rec = recall_score(y_true, y_pred, average="micro", zero_division=0)
    micro_f1 = f1_score(y_true, y_pred, average="micro", zero_division=0)
    
    try:
        micro_roc = roc_auc_score(y_true, y_probs, average="micro")
    except Exception:
        micro_roc = None
    try:
        micro_pr = average_precision_score(y_true, y_probs, average="micro")
    except Exception:
        micro_pr = None

    metrics["micro"] = {
        "precision": float(micro_prec),
        "recall": float(micro_rec),
        "f1": float(micro_f1),
        "roc_auc": float(micro_roc) if micro_roc is not None else None,
        "pr_auc": float(micro_pr) if micro_pr is not None else None
    }

    return metrics
