"""
Occulus / RetinaAware — Complete Master ML Pipeline Runner
Executes:
1. Training (Stage 1 Head Warmup + Stage 2 Full Fine-tuning with ASL)
2. Validation Threshold Optimization (Strictly on Val split)
3. Independent Held-Out Test Evaluation (Strictly once on Test split)
4. Grad-CAM Explainability Visualizations
"""

import os
import sys
import time

from src.training.train import run_training
from src.training.evaluate import run_evaluation
from src.explainability.generate_examples import run_gradcam_generation


def main():
    start_time = time.time()
    print("=" * 80)
    print("OCCULUS: LAUNCHING END-TO-END REPRODUCIBLE CLINICAL ML PIPELINE")
    print("=" * 80)

    # Step 1: Run Training & Threshold Optimization
    best_model_path, thresholds_file, history = run_training(
        config_path="configs/config.yaml",
        project_root="."
    )

    # Step 2: Final Independent Test Evaluation
    test_metrics = run_evaluation(
        config_path="configs/config.yaml",
        checkpoint_path="checkpoints/best_model.pth",
        thresholds_path="checkpoints/thresholds.json",
        project_root="."
    )

    # Step 3: Grad-CAM Explainability Generation
    gradcam_examples = run_gradcam_generation(
        config_path="configs/config.yaml",
        checkpoint_path="checkpoints/best_model.pth",
        thresholds_path="checkpoints/thresholds.json",
        predictions_csv="outputs/reports/test_predictions.csv",
        project_root="."
    )

    total_time = time.time() - start_time
    print("\n" + "=" * 80)
    print("OCCULUS CLINICAL ML PIPELINE EXECUTION COMPLETED SUCCESSFULLY!")
    print(f"Total Execution Time: {total_time / 60:.2f} minutes")
    print("=" * 80)


if __name__ == "__main__":
    main()
