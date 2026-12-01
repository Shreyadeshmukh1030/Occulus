# Occulus — V2 Implementation Audit & Architecture Plan (Phase 0)
**Project Title:** “Quality-Aware and Explainable Multi-Label Deep Learning System for Retinal Disease Screening”  
**System Version:** OCCULUS V2 Full-Data Pipeline  
**Date:** October 7, 2026  
**Auditor:** Lead Medical Computer Vision Systems Engineer  

---

## 1. Current Architecture (V1 Baseline)

- **Backbone Network:** ConvNeXt-Tiny (`torchvision.models.convnext_tiny(weights="DEFAULT")`).
- **Input Dimension:** $224 \times 224 \times 3$ RGB.
- **Head Architecture:** LayerNorm(768) $\to$ Flatten $\to$ Dropout($p=0.20$) $\to$ Linear($768 \to 6$).
- **Output Activation:** 6 independent Sigmoids $\sigma(z_i) \in [0, 1]$.
- **Target Output Order:** `[Normal, Diabetes, Glaucoma, Cataract, AMD, Hypertension]`.
- **Explainability:** Grad-CAM attached to Stage 4 features (`features[7]`).

---

## 2. Current Dataset & Split Logic (V1)

- **Source Pool:** ODIR-5K pre-exported into 8 category folders (`datasets/`).
- **Total Curated Dataset Size:** 1,328 images.
- **V1 Split Partition:**
  - Train: 929 images (70%)
  - Validation: 199 images (15%)
  - Test: 200 images (15%) — **STRICTLY LOCKED**
- **V1 Partition Mechanism:** Split on unique pseudo-patient IDs (`PAT_{image_id}`), ensuring zero hash intersection across splits.
- **V1 Class Distribution (Curated):**
  - Normal: 300 (Train: 210, Val: 45, Test: 45)
  - Diabetes: 300 (Train: 210, Val: 45, Test: 45)
  - Glaucoma: 200 (Train: 140, Val: 30, Test: 30)
  - Cataract: 200 (Train: 140, Val: 30, Test: 30)
  - AMD: 200 (Train: 140, Val: 30, Test: 30)
  - Hypertension: 128 (Train: 89, Val: 19, Test: 20)

---

## 3. Current Label Pipeline (V1)

- **Label Construction:**
  - $N=1 \iff D=0 \land G=0 \land C=0 \land A=0 \land H=0$.
  - M-only (Myopia) and O-only (Others) excluded from target classes.
- **Single-Label Constraint in V1:**
  - Because images were sampled from individual category folders without multi-label cross-referencing, all 1,328 images in V1 ended up having exactly 1 positive class.
  - This inadvertently turned a multi-label screening model into a single-label competitive formulation.

---

## 4. Current Preprocessing & Augmentation (V1)

- **Preprocessing:** Resize to $224 \times 224$, ToTensor, ImageNet normalization (`mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`).
- **Augmentation (`retinal_safe`):** Horizontal flip ($p=0.5$), rotation ($\pm 10^\circ$), affine translation ($\pm 4\%$), scale ($0.95 \to 1.05$), mild color jitter (brightness 0.12, contrast 0.12, saturation 0.08).
- **Validation/Test/Serving:** Deterministic resize and normalization only.

---

## 5. Current Loss Function (V1)

- **Verified Implementation:** Asymmetric Loss (ASL) in [`src/models/asl.py`](file:///c:/Users/HP/Desktop/VisionCare/src/models/asl.py).
- **Parameters:** $\gamma_{\text{neg}}=4.0, \gamma_{\text{pos}}=1.0, \text{clip}=0.05, \text{eps}=1\times 10^{-8}$.
- **Mechanism:** Asymmetric focusing down-weights easy negative background gradients while preserving rare positive disease signals.

---

## 6. Current Threshold Calibration (V1)

- **Calibration Protocol:** Validation-only grid sweep ($0.10 \to 0.90$, step 0.02) optimizing for class F1-score.
- **Validated Operating Thresholds:**
  - Normal: 0.54
  - Diabetes: 0.62
  - Glaucoma: 0.60
  - Cataract: 0.64
  - AMD: 0.72
  - Hypertension: 0.64

---

## 7. Current Evaluation & Locked Test Results (V1)

On the independent 200-image locked test set:
- **Macro F1:** 61.35%
- **Macro ROC-AUC:** 88.47%
- **Macro PR-AUC:** 69.30%
- **Micro F1:** 59.83%
- **Cataract:** Precision 95.65% | Recall 73.33% | F1 83.02% | ROC-AUC 95.65%
- **Glaucoma:** Precision 62.50% | Recall 83.33% | F1 71.43% | ROC-AUC 95.35%
- **AMD:** Precision 68.97% | Recall 66.67% | F1 67.80% | ROC-AUC 92.18%
- **Diabetes:** Precision 48.44% | Recall 68.89% | F1 56.88% | ROC-AUC 81.36%
- **Hypertension:** Precision 60.00% | Recall 30.00% | F1 40.00% | ROC-AUC 87.11%
- **Normal:** Precision 35.29% | Recall 80.00% | F1 48.98% | ROC-AUC 79.18%

---

## 8. Root Weaknesses of V1

1. **Extreme Data Restriction:** 5,064 out of 6,392 available images were discarded to force class balance.
2. **Hypertension Scarcity:** Only 89 training examples of Hypertension in V1, leading to 30% test recall.
3. **Diabetes Scarcity:** Only 210 training examples of Diabetes used despite 1,608 images existing in `datasets/diabetes/`.
4. **Normal Ground-Truth Conflict:** Normal was learned as an independent disease class rather than an absence of disease, causing 66 false positives when diseased eyes activated healthy background features.

---

## 9. V2 Architectural & Implementation Roadmap

| Step | Scope | Target File(s) | Status |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Comprehensive Audit & Verification | `docs/V2_IMPLEMENTATION_AUDIT.md` | Completed |
| **Phase 1** | Full Dataset Inventory (6,392 images) | `data/v2/raw_inventory.csv` | In Progress |
| **Phase 2 & 3** | Multi-Label Reconstruction & M/O Filtering | `data/v2/label_manifest.csv` | Planned |
| **Phase 4** | Strict Normal Definition ($N=1 \iff \sum D_i = 0$) | `data/v2/label_distribution.json` | Planned |
| **Phase 5** | Duplicate & Perceptual Hash Leakage Audit | `data/v2/leakage_report.json` | Planned |
| **Phase 6** | Patient-Level 70/15/15 Stratified V2 Split | `data/v2/train.csv`, `val.csv`, `test.csv` | Planned |
| **Phase 7** | Full-Data Statistics & Verification Stop | Console & Audit Summary | Planned |
