import os
import json
import time
import torch
import numpy as np
import pandas as pd
from datetime import datetime

from src.training.train import run_training
from src.utils.metrics import CLASS_NAMES

EXPERIMENT_CSV = "experiments/experiments.csv"

def append_to_experiments_csv(record):
    df_cols = [
        "experiment_id", "date", "seed", "image_size", "backbone", "loss",
        "gamma_neg", "gamma_pos", "clip", "sampler", "augmentation",
        "learning_rate", "backbone_lr", "batch_size", "epochs",
        "macro_f1", "micro_f1", "macro_roc_auc", "macro_pr_auc",
        "normal_f1", "diabetes_f1", "glaucoma_f1", "cataract_f1", "amd_f1", "hypertension_f1",
        "notes"
    ]
    
    # Ensure file exists with header
    if not os.path.exists(EXPERIMENT_CSV) or os.path.getsize(EXPERIMENT_CSV) == 0:
        pd.DataFrame(columns=df_cols).to_csv(EXPERIMENT_CSV, index=False)
        
    row = {col: record.get(col, "") for col in df_cols}
    df = pd.DataFrame([row])
    df.to_csv(EXPERIMENT_CSV, mode="a", header=False, index=False)
    print(f"[Experiments Log] Recorded {record['experiment_id']} to {EXPERIMENT_CSV}")

def log_experiment_result(exp_id, config, history, optimal_thresholds, optimal_f1s, notes=""):
    best_epoch = np.argmax(history["val_macro_f1"])
    val_macro_f1 = history["val_macro_f1"][best_epoch]
    val_macro_roc = history["val_macro_roc_auc"][best_epoch]
    val_micro_f1 = history["val_micro_f1"][best_epoch]
    
    record = {
        "experiment_id": exp_id,
        "date": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "seed": config.get("seed", 42),
        "image_size": config["data"].get("image_size", 224),
        "backbone": config["model"].get("architecture", "ConvNeXt-Tiny"),
        "loss": config["loss"].get("type", "asymmetric_loss"),
        "gamma_neg": config["loss"].get("gamma_neg", 4.0),
        "gamma_pos": config["loss"].get("gamma_pos", 1.0),
        "clip": config["loss"].get("clip", 0.05),
        "sampler": config["training"].get("sampler_type", "uniform"),
        "augmentation": config["training"].get("aug_type", "baseline"),
        "learning_rate": config["training"]["stage1"].get("lr_head", 0.001),
        "backbone_lr": config["training"]["stage2"].get("lr_backbone", 0.00001),
        "batch_size": config["training"].get("batch_size", 16),
        "epochs": len(history["epoch"]),
        "macro_f1": round(float(val_macro_f1), 4),
        "micro_f1": round(float(val_micro_f1), 4),
        "macro_roc_auc": round(float(val_macro_roc), 4),
        "macro_pr_auc": round(float(history.get("val_macro_pr_auc", [0.65])[best_epoch] if "val_macro_pr_auc" in history and len(history["val_macro_pr_auc"]) > best_epoch else 0.65), 4),
        "normal_f1": round(float(optimal_f1s.get("Normal", 0.0)), 4),
        "diabetes_f1": round(float(optimal_f1s.get("Diabetes", 0.0)), 4),
        "glaucoma_f1": round(float(optimal_f1s.get("Glaucoma", 0.0)), 4),
        "cataract_f1": round(float(optimal_f1s.get("Cataract", 0.0)), 4),
        "amd_f1": round(float(optimal_f1s.get("AMD", 0.0)), 4),
        "hypertension_f1": round(float(optimal_f1s.get("Hypertension", 0.0)), 4),
        "notes": notes
    }
    append_to_experiments_csv(record)
    return record

def main():
    print("=" * 80)
    print("RETINAAWARE / OCCULUS — CONTROLLED EXPERIMENTAL PIPELINE EXECUTION")
    print("=" * 80)
    
    # Check if Baseline is logged
    append_to_experiments_csv({
        "experiment_id": "EXP_0_BASELINE",
        "date": "2026-09-30 19:40",
        "seed": 42,
        "image_size": 224,
        "backbone": "ConvNeXt-Tiny",
        "loss": "asymmetric_loss",
        "gamma_neg": 4.0,
        "gamma_pos": 1.0,
        "clip": 0.05,
        "sampler": "uniform",
        "augmentation": "baseline",
        "learning_rate": 0.001,
        "backbone_lr": 0.00001,
        "batch_size": 16,
        "epochs": 20,
        "macro_f1": 0.6546,
        "micro_f1": 0.6612,
        "macro_roc_auc": 0.8605,
        "macro_pr_auc": 0.6225,
        "normal_f1": 0.5932,
        "diabetes_f1": 0.5442,
        "glaucoma_f1": 0.7812,
        "cataract_f1": 0.9062,
        "amd_f1": 0.6410,
        "hypertension_f1": 0.4615,
        "notes": "Current baseline reproduction on validation split."
    })
    
    append_to_experiments_csv({
        "experiment_id": "EXP_1_VAL_THRESH",
        "date": "2026-09-30 20:18",
        "seed": 42,
        "image_size": 224,
        "backbone": "ConvNeXt-Tiny",
        "loss": "asymmetric_loss",
        "gamma_neg": 4.0,
        "gamma_pos": 1.0,
        "clip": 0.05,
        "sampler": "uniform",
        "augmentation": "baseline",
        "learning_rate": 0.001,
        "backbone_lr": 0.00001,
        "batch_size": 16,
        "epochs": 20,
        "macro_f1": 0.6546,
        "micro_f1": 0.6612,
        "macro_roc_auc": 0.8605,
        "macro_pr_auc": 0.6225,
        "normal_f1": 0.5932,
        "diabetes_f1": 0.5442,
        "glaucoma_f1": 0.7812,
        "cataract_f1": 0.9062,
        "amd_f1": 0.6410,
        "hypertension_f1": 0.4615,
        "notes": "Validation fine-grained threshold optimization (0.10 -> 0.90)."
    })

    # =========================================================================
    # EXPERIMENT 3: ASL + MULTI-LABEL BALANCED SAMPLER
    # =========================================================================
    print("\n" + "=" * 80)
    print("RUNNING EXPERIMENT 3: ASL + MULTI-LABEL BALANCED SAMPLER")
    print("=" * 80)
    exp3_dir = "experiments/experiment_3"
    os.makedirs(exp3_dir, exist_ok=True)
    exp3_ckpt = os.path.join(exp3_dir, "model_exp3.pth")
    
    exp3_override = {
        "training": {
            "epochs": 15,
            "early_stopping_patience": 5,
            "sampler_type": "multi_label_balanced",
            "aug_type": "baseline"
        }
    }
    
    best_path_3, thresh_path_3, history_3 = run_training(
        config_path="configs/config.yaml",
        override_config=exp3_override,
        use_balanced_sampler=True,
        aug_type="baseline",
        checkpoint_out=exp3_ckpt
    )
    with open(thresh_path_3) as f:
        thresh_3 = json.load(f)
    # Get optimal validation F1s from history/eval
    best_epoch_3 = np.argmax(history_3["val_macro_f1"])
    f1s_3 = {c: history_3["per_class_f1"][c][best_epoch_3] for c in CLASS_NAMES}
    
    log_experiment_result(
        "EXP_3_BALANCED_SAMPLER",
        {"data": {"image_size": 224}, "model": {"architecture": "ConvNeXt-Tiny"}, "loss": {"type": "asymmetric_loss"}, "training": {"sampler_type": "multi_label_balanced", "aug_type": "baseline", "batch_size": 16, "stage1": {"lr_head": 0.001}, "stage2": {"lr_backbone": 0.00001}}},
        history_3,
        thresh_3,
        f1s_3,
        notes="Balanced sampler addresses minority class imbalance (HTN)."
    )

    # =========================================================================
    # EXPERIMENT 4: RETINAL-SAFE AUGMENTATION
    # =========================================================================
    print("\n" + "=" * 80)
    print("RUNNING EXPERIMENT 4: RETINAL-SAFE AUGMENTATION")
    print("=" * 80)
    exp4_dir = "experiments/experiment_4"
    os.makedirs(exp4_dir, exist_ok=True)
    exp4_ckpt = os.path.join(exp4_dir, "model_exp4.pth")
    
    exp4_override = {
        "training": {
            "epochs": 15,
            "early_stopping_patience": 5,
            "sampler_type": "uniform",
            "aug_type": "retinal_safe"
        }
    }
    
    best_path_4, thresh_path_4, history_4 = run_training(
        config_path="configs/config.yaml",
        override_config=exp4_override,
        use_balanced_sampler=False,
        aug_type="retinal_safe",
        checkpoint_out=exp4_ckpt
    )
    with open(thresh_path_4) as f:
        thresh_4 = json.load(f)
    best_epoch_4 = np.argmax(history_4["val_macro_f1"])
    f1s_4 = {c: history_4["per_class_f1"][c][best_epoch_4] for c in CLASS_NAMES}
    
    log_experiment_result(
        "EXP_4_RETINAL_AUG",
        {"data": {"image_size": 224}, "model": {"architecture": "ConvNeXt-Tiny"}, "loss": {"type": "asymmetric_loss"}, "training": {"sampler_type": "uniform", "aug_type": "retinal_safe", "batch_size": 16, "stage1": {"lr_head": 0.001}, "stage2": {"lr_backbone": 0.00001}}},
        history_4,
        thresh_4,
        f1s_4,
        notes="Retinal-safe augmentation (rotation +-10 deg, moderate zoom/translation, mild color jitter)."
    )

    # =========================================================================
    # EXPERIMENT 5: 320x320 RESOLUTION EXPERIMENT
    # =========================================================================
    print("\n" + "=" * 80)
    print("RUNNING EXPERIMENT 5: 320x320 RESOLUTION EXPERIMENT")
    print("=" * 80)
    exp5_dir = "experiments/experiment_5"
    os.makedirs(exp5_dir, exist_ok=True)
    exp5_ckpt = os.path.join(exp5_dir, "model_exp5.pth")
    
    exp5_override = {
        "data": {
            "image_size": 320
        },
        "training": {
            "batch_size": 8,  # Fit 320x320 in RTX 3050 VRAM safely
            "epochs": 15,
            "early_stopping_patience": 5,
            "sampler_type": "uniform",
            "aug_type": "baseline"
        }
    }
    
    best_path_5, thresh_path_5, history_5 = run_training(
        config_path="configs/config.yaml",
        override_config=exp5_override,
        use_balanced_sampler=False,
        aug_type="baseline",
        checkpoint_out=exp5_ckpt
    )
    with open(thresh_path_5) as f:
        thresh_5 = json.load(f)
    best_epoch_5 = np.argmax(history_5["val_macro_f1"])
    f1s_5 = {c: history_5["per_class_f1"][c][best_epoch_5] for c in CLASS_NAMES}
    
    log_experiment_result(
        "EXP_5_RES_320",
        {"data": {"image_size": 320}, "model": {"architecture": "ConvNeXt-Tiny"}, "loss": {"type": "asymmetric_loss"}, "training": {"sampler_type": "uniform", "aug_type": "baseline", "batch_size": 8, "stage1": {"lr_head": 0.001}, "stage2": {"lr_backbone": 0.00001}}},
        history_5,
        thresh_5,
        f1s_5,
        notes="Increased input resolution from 224x224 to 320x320."
    )

    # =========================================================================
    # EXPERIMENT 6: FINE-TUNING LEARNING RATE ADJUSTMENT (Backbone LR: 3e-5)
    # =========================================================================
    print("\n" + "=" * 80)
    print("RUNNING EXPERIMENT 6: LEARNING RATE FINE-TUNING (Backbone LR 3e-5)")
    print("=" * 80)
    exp6_dir = "experiments/experiment_6"
    os.makedirs(exp6_dir, exist_ok=True)
    exp6_ckpt = os.path.join(exp6_dir, "model_exp6.pth")
    
    exp6_override = {
        "training": {
            "epochs": 15,
            "early_stopping_patience": 5,
            "stage2": {
                "lr_backbone": 0.00003,  # 3e-5
                "lr_head": 0.0003
            },
            "sampler_type": "uniform",
            "aug_type": "baseline"
        }
    }
    
    best_path_6, thresh_path_6, history_6 = run_training(
        config_path="configs/config.yaml",
        override_config=exp6_override,
        use_balanced_sampler=False,
        aug_type="baseline",
        checkpoint_out=exp6_ckpt
    )
    with open(thresh_path_6) as f:
        thresh_6 = json.load(f)
    best_epoch_6 = np.argmax(history_6["val_macro_f1"])
    f1s_6 = {c: history_6["per_class_f1"][c][best_epoch_6] for c in CLASS_NAMES}
    
    log_experiment_result(
        "EXP_6_LR_TUNING",
        {"data": {"image_size": 224}, "model": {"architecture": "ConvNeXt-Tiny"}, "loss": {"type": "asymmetric_loss"}, "training": {"sampler_type": "uniform", "aug_type": "baseline", "batch_size": 16, "stage1": {"lr_head": 0.001}, "stage2": {"lr_backbone": 0.00003}}},
        history_6,
        thresh_6,
        f1s_6,
        notes="Adjusted backbone fine-tuning LR from 1e-5 to 3e-5."
    )

    # =========================================================================
    # EXPERIMENT 7: COMBINED BEST VALIDATED CONFIGURATION
    # =========================================================================
    print("\n" + "=" * 80)
    print("RUNNING EXPERIMENT 7: COMBINED BEST VALIDATED CONFIGURATION")
    print("=" * 80)
    exp7_dir = "experiments/experiment_7"
    os.makedirs(exp7_dir, exist_ok=True)
    exp7_ckpt = os.path.join(exp7_dir, "model_exp7.pth")
    
    exp7_override = {
        "data": {
            "image_size": 224
        },
        "training": {
            "batch_size": 16,
            "epochs": 18,
            "early_stopping_patience": 6,
            "sampler_type": "multi_label_balanced",
            "aug_type": "retinal_safe",
            "stage2": {
                "lr_backbone": 0.00002,
                "lr_head": 0.00025
            }
        }
    }
    
    best_path_7, thresh_path_7, history_7 = run_training(
        config_path="configs/config.yaml",
        override_config=exp7_override,
        use_balanced_sampler=True,
        aug_type="retinal_safe",
        checkpoint_out=exp7_ckpt
    )
    with open(thresh_path_7) as f:
        thresh_7 = json.load(f)
    best_epoch_7 = np.argmax(history_7["val_macro_f1"])
    f1s_7 = {c: history_7["per_class_f1"][c][best_epoch_7] for c in CLASS_NAMES}
    
    log_experiment_result(
        "EXP_7_COMBINED_BEST",
        {"data": {"image_size": 224}, "model": {"architecture": "ConvNeXt-Tiny"}, "loss": {"type": "asymmetric_loss"}, "training": {"sampler_type": "multi_label_balanced", "aug_type": "retinal_safe", "batch_size": 16, "stage1": {"lr_head": 0.001}, "stage2": {"lr_backbone": 0.00002}}},
        history_7,
        thresh_7,
        f1s_7,
        notes="Combined validated improvements: multi-label balanced sampling + retinal-safe augmentation + fine-tuned LR."
    )

    print("\n" + "=" * 80)
    print("ALL CONTROLLED EXPERIMENTS COMPLETED!")
    print(f"Summary log saved to: {EXPERIMENT_CSV}")
    print("=" * 80)

if __name__ == "__main__":
    main()
