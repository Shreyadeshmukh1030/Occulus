# Occulus Project Guide

**Project:** Occulus (also named RetinaAware in parts of the source)  
**Purpose:** A research prototype for AI-assisted screening of retinal fundus photographs, with a browser interface, multi-label classifier, image-quality checks, Grad-CAM visualizations, screening records, and clinician workflow features.  
**Audience:** Developers, ML researchers, project reviewers, and maintainers.  
**Last reviewed:** 26 October 2026

> **Clinical scope:** This repository describes a research and demonstration system. Its own API responses say that results require ophthalmologist review and are not a clinical diagnosis. Nothing in this guide establishes clinical validation, regulatory clearance, or suitability for patient care.

## 1. Project at a glance

Occulus combines two related but distinct bodies of work:

1. **A browser-based screening application.** `frontend/` contains a static JavaScript/CSS application. `server.py` serves its API, loads the inference service, stores screening data, and exposes static assets.
2. **An ML research pipeline.** `src/` contains the original training, evaluation, preprocessing, inference, and explainability code. `scripts/`, `data/v2/`, `experiments/`, `evaluation/`, and `reports/` contain later full-data experiments and their artifacts.

The model predicts six independent labels, in this fixed order:

| Code | Label |
| --- | --- |
| N | Normal |
| D | Diabetes |
| G | Glaucoma |
| C | Cataract |
| A | AMD (age-related macular degeneration) |
| H | Hypertension |

The original curated dataset has 1,328 samples. The later V2 dataset manifests contain 5,452 usable images, divided into 3,817 training, 818 validation, and 817 test samples. V2 artifacts report zero patient-ID and exact-image-hash overlap across splits. The manifests assign a unique pseudo-patient ID to each image, so this is image-isolated splitting rather than evidence of real patient-level pairing in the source export.

## 2. What the application does

The main user flow is to upload a retinal image, associate it with a patient and eye, review objective image-quality checks, view class probabilities and threshold decisions, inspect a Grad-CAM overlay, and save a screening record. Other application features include patient history and trends, analytics, annotations, clinician review/sign-off, doctor assignment, referrals, and registration/login.

### Screening pipeline

1. The API accepts an image upload (up to 12 MiB on the main analysis routes) and optional patient, age, eye, and notes fields.
2. The service decodes the image as RGB and writes the original image under `outputs/screenings/`.
3. A heuristic quality gate checks brightness, contrast, and Laplacian sharpness. Insufficient images return a quality status instead of a prediction.
4. The image is resized and normalized with ImageNet channel statistics; the model emits six logits, converted independently with sigmoid.
5. Per-class thresholds are applied. The API screening service suppresses the Normal detection in the final presentation whenever one or more disease labels are detected, while retaining the raw threshold result in each prediction.
6. Grad-CAM is computed for the selected top condition and saved as heatmap and overlay images.
7. The screening response and its data are persisted to the configured database.

Quality checks and Grad-CAM improve the inspection workflow but do not establish that an image is medically interpretable or that a highlighted region is causal evidence.

## 3. Architecture and repository map

| Path | Role |
| --- | --- |
| `server.py` | FastAPI application, route definitions, upload validation, CORS, startup model loading, static file mounts. |
| `backend/service.py` | Singleton model service, checkpoint/config/threshold loading, quality scoring, prediction, Grad-CAM, and persistence orchestration. |
| `backend/database.py` | SQLite and optional Neon PostgreSQL data access for users, patients, screenings, analytics, annotations, reviews, assignments, and referrals. |
| `backend/security.py` | Password hashing and verification using Python `hashlib.scrypt`. |
| `backend/schemas.py` | Pydantic response contracts. |
| `frontend/index.html` | Main single-page application shell and views. |
| `frontend/js/` | View interactions, screening client, charts, Grad-CAM viewer, retinal 3D/explorer views, and annotation studio. |
| `frontend/css/` | Main styles, components, application views, and eye-explorer styling. |
| `frontend/assets/` | Branding, sample images, disease cards, and illustrations. |
| `src/models/` | ConvNeXt-Tiny classifier and Asymmetric Loss. |
| `src/dataset/` | Dataset transforms, CSV-backed dataset, and dataloader construction. |
| `src/preprocessing/` | Original inspection, label building, quality checks, subset curation, splitting, and augmentation pipeline. |
| `src/training/` | Training loop, validation/evaluation, metrics and threshold calibration. |
| `src/inference/` | Reusable prediction wrapper. Note: this wrapper predates some V2 checkpoint support in the API service. |
| `src/explainability/` | Grad-CAM implementation and example generation. |
| `scripts/v2_*.py` | V2 inventory/split builder, preprocessing, experiment suite, disease-aware training, and error analysis. |
| `configs/` | Training and serving model configuration, label mapping, and threshold files. |
| `checkpoints/` | Active serving checkpoint plus run metadata and thresholds. |
| `data/metadata/` | Original curated 1,328-sample train/validation/test CSVs. |
| `data/v2/` | Full-data manifests, split CSVs, label distributions, duplicate/leakage reports, and V2 metadata. |
| `datasets/` | Source retinal image folders (6,392 files in the inspected workspace). |
| `experiments/` | Historical V1/V2 checkpoints, per-experiment configurations, metrics, thresholds, and histories. |
| `evaluation/` | Final V1 evaluation products and V2 error-analysis artifacts. |
| `reports/` | Dataset inspection, model-improvement, quality, preprocessing, and threshold reports. |
| `outputs/` | Generated screening image artifacts and reports. |
| `tests/`, `test_*.py`, `smoke_test.py` | Automated checks and diagnostic scripts. |

## 4. ML design

### Model and targets

The baseline model is a pretrained TorchVision ConvNeXt-Tiny. Its ImageNet classifier is replaced by a LayerNorm/Flatten/Dropout/Linear head with six outputs. It returns logits during training; inference applies independent sigmoid functions. No softmax is used, since labels are represented as independent binary targets. The final ConvNeXt feature block (`features[7]`) is used as the Grad-CAM target.

The normal target is built as the absence of all modeled target diseases in the V2 label manifest. This still represents the dataset's operational label definition, not a comprehensive clinical definition of ocular health. The source folders include mutually exclusive categories; V2 reconstructs labels from folder categories and the recorded co-occurrence file shows no label overlap. Therefore, despite the multi-label output formulation, the available labels appear effectively single-positive per image.

### Preprocessing and augmentation

The documented baseline serving/training configuration uses 224 × 224 RGB input and ImageNet normalization (mean `[0.485, 0.456, 0.406]`, standard deviation `[0.229, 0.224, 0.225]`). The original training augmentation includes horizontal flips, small rotations, and mild color jitter. The retinal-safe variant also applies small translation and scale changes. Validation and test transformations are deterministic.

V2 has a dedicated retinal-field crop and transform pipeline. V2 experiments include 320-pixel input and a disease-aware CLAHE/weighted-sampling configuration. These experiment settings should not be assumed to match the active serving preprocessing; the serving service derives the size from checkpoint metadata when available and otherwise uses `configs/config.yaml`.

### Loss, training, and calibration

The original configuration selects Asymmetric Loss (ASL), with `gamma_neg=4`, `gamma_pos=1`, `clip=0.05`, and `eps=1e-8`. The code also supports BCE-with-logits. Training uses a two-stage fine-tuning setup: a frozen-backbone classifier-head warm-up, followed by full fine-tuning with separate head/backbone learning rates, AdamW, cosine scheduling, early stopping, and optional mixed precision. Thresholds are selected independently for each label from validation predictions; the V1 routine searches 0.10–0.90 in steps of 0.02 to maximize F1.

### Data lineage

The source folder inventory records 6,392 images across eight categories. V2 manifests include 5,452 images for the six target classes and exclude non-target categories Myopia and Others, along with any invalid/excluded records. V2 split counts and label positives are reported in `data/v2/label_distribution.json`:

| Split | Images | Normal | Diabetes | Glaucoma | Cataract | AMD | Hypertension |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Train | 3,817 | 2,011 | 1,126 | 199 | 205 | 186 | 90 |
| Validation | 818 | 431 | 241 | 43 | 44 | 40 | 19 |
| Test | 817 | 431 | 241 | 42 | 44 | 40 | 19 |
| Total | 5,452 | 2,873 | 1,608 | 284 | 293 | 266 | 128 |

Those per-class counts sum to the split size in this dataset because the current exported labels are mutually exclusive. Rare-class support remains small, especially for hypertension, and test/validation metrics consequently have substantial sampling uncertainty.

## 5. Training and experiment workflows

### Original curated pipeline

`run_pipeline.py` runs training, held-out test evaluation, and Grad-CAM generation in sequence. The training configuration points at `data/metadata/{train,val,test}.csv`; the preprocessing orchestrator is `src/preprocessing/pipeline.py`. The curated V1 workflow sampled 1,328 images from the larger folder collection and split them 70/15/15.

### V2 full-data pipeline

The V2 dataset builder is `scripts/v2_dataset_builder.py`; its checked-in outputs are under `data/v2/`. The V2 experiment suite is `scripts/v2_train_suite.py`, and the disease-aware variant is `scripts/v2_disease_aware_train.py`. `experiments/v2_results.csv` is the experiment summary; each experiment directory contains its checkpoint and supporting config/metrics/threshold files. V2 error reports are generated by `scripts/v2_error_analysis.py` and summarized in `docs/V2_ERROR_ANALYSIS.md` and `evaluation/v2/`.

Historical V2 validation macro F1 values in the experiment table are: E01 0.6565, E02 0.6714, E03 0.6457, E04 0.5653, E05 0.6359. E02 (ConvNeXt-Tiny, ASL, 320-pixel input) has the highest listed validation macro F1. These are experiment validation results, not a single independent final-test result and not proof of clinical performance.

### Reproducibility notes

- The project seed is generally 42.
- Dataset manifests contain absolute paths originating from a different Windows project location (`C:/Users/HP/Desktop/VisionCare/...`). Check those paths before running data scripts on another machine.
- The repository does not include a root `requirements.txt`, `pyproject.toml`, or package lockfile. The Python sources import PyTorch, TorchVision, NumPy, pandas, Pillow, scikit-learn, PyYAML, OpenCV, FastAPI, Uvicorn, and Pydantic; optional Neon database operation additionally depends on its PostgreSQL driver. Recreate and pin an environment deliberately before training or deployment.
- Training and evaluation can take significant time and may require CUDA for practical runtime. The active checkpoint is approximately 111 MB; V2 and V1 experiment checkpoints are also checked in.

## 6. Running the application

Run commands from the repository root in an environment with the dependencies installed.

### Full application (API serves frontend and API)

```powershell
python server.py
```

The default API bind address is `127.0.0.1:8000`. The server preloads the model at startup. Open `http://127.0.0.1:8000/` for the frontend and `http://127.0.0.1:8000/docs` for FastAPI's interactive API documentation.

### Frontend-only static server

```powershell
python run_frontend.py
```

This serves `frontend/` on port 5500. It does not start the API; screening and data-backed views require the API server as well. `OCCULUS_ALLOWED_ORIGINS` controls allowed browser origins, and `OCCULUS_HOST` / `OCCULUS_PORT` control the API bind host and port.

### Train, evaluate, and generate explanation examples

```powershell
python run_pipeline.py
```

This command is not just a server launch: it trains a model, evaluates on the configured test split, and generates Grad-CAM examples. It writes checkpoints and reports. Review the config paths and current split before running it.

## 7. HTTP API overview

The application currently defines these route families. Request/response details are available from `/docs` when the server is running.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/status` | Service/device/class/threshold status. |
| POST | `/api/screening/analyze` | Main multipart screening; patient metadata are form fields. |
| POST | `/api/screening/explain` | Generate a Grad-CAM explanation for a requested class. |
| POST | `/api/screen` | Legacy screening alias/response adapter. |
| GET | `/api/screenings` | List recent screening records. |
| GET | `/api/screenings/{screening_id}` | Read one screening record. |
| GET / POST | `/api/patients` | List or register patients. |
| GET | `/api/patients/{patient_id}/screenings` | List a patient's screenings. |
| GET | `/api/patients/{patient_id}/trends` | Patient-level trend summary. |
| POST | `/api/auth/register`, `/api/auth/login` | Clinician registration and password verification. |
| GET | `/api/analytics` | Screening analytics. |
| POST / GET / DELETE | `/api/screenings/{screening_id}/annotations`, `/api/screenings/annotations/{annotation_id}` | Create, list, and delete annotations. |
| PUT | `/api/screenings/{screening_id}/review` | Record clinician review/sign-off. |
| PUT | `/api/screenings/{screening_id}/assign` | Assign doctor and priority. |
| POST / GET | `/api/hospital/referrals` | Create and list referrals. |
| GET | `/api/hospital/operations` | Hospital workflow summary. |
| GET | `/api/model/performance` | Return model performance information. |

The server also mounts generated files under `/outputs`. Upload validation checks the declared image content type and file size; the central service performs actual image decoding.

## 8. Persistence and configuration

By default the application uses `data/occulus_clinical.db` (SQLite). If `NEON_URL` is configured, database connection logic can use Neon PostgreSQL. `backend/database.py` owns schema initialization and data-access behavior. Passwords are stored as scrypt hashes, not plaintext. The API currently does not implement an authentication-token/session gate around the screening and patient routes; treat the local app as a development/demo system and do not expose it publicly without a security review.

Important configuration files:

- `configs/config.yaml`: baseline model, data, loss, training, and threshold-search settings.
- `configs/best_model.yaml`: alternate serving/model metadata; inspect whether it matches the selected checkpoint before use.
- `configs/class_names.json`: class order and code mapping.
- `configs/thresholds.json`: a threshold set from a particular run; not necessarily the active serving threshold file.
- `checkpoints/run_metadata.json`: training metadata, split counts, checkpoint-reported metrics, and another threshold set.
- `checkpoints/thresholds.json`: threshold values loaded by the main API service.

## 9. Evaluation results and interpretation

The repository contains multiple evaluation vintages, so reported scores must be identified by source and split:

| Artifact/source | Scope | Reported result |
| --- | --- | --- |
| `checkpoints/run_metadata.json` | Checkpoint metadata; records a 1,328-sample split (929/199/200) and a held-out test result | Macro F1 0.5976; macro ROC-AUC 0.8822; macro PR-AUC 0.6808; micro F1 0.5846. |
| `docs/V2_ERROR_ANALYSIS.md` | V2 full-data validation analysis, 818-image validation split | Macro F1 0.6565; macro ROC-AUC 0.8873; macro PR-AUC 0.6684. |
| `experiments/v2_results.csv` | V2 experiment validation results | E02 has the highest listed macro F1 at 0.6714; E05 is 0.6359. |
| `experiments/v2/V2_E05_FULLDATA_DISEASE_AWARE/metrics.json` | E05 validation result | Macro F1 0.6359; macro ROC-AUC 0.8925. |
| `reports/model_improvement_report.md` and `MODEL_AUDIT.md` | Historical V1 audit/reporting | Include V1 test metrics and integration claims from their own checkpoint/split context. |

These numbers should not be combined or presented as if they describe one checkpoint on one test set. In the inspected workspace, the API loads `checkpoints/best_model.pth` and `checkpoints/thresholds.json`; `checkpoints/run_metadata.json` describes a 1,328-sample run, while V2 checkpoints live under `experiments/v2/`. A V2 experiment table or report therefore does not by itself establish that the API is serving that V2 checkpoint. In addition, the checked-in threshold JSONs differ across `configs/`, `checkpoints/`, and experiment folders. Before quoting an operating point, establish which checkpoint and threshold file were used together.

V2 analysis shows uneven class behavior: cataract and normal have stronger validation F1, while glaucoma, AMD, and especially hypertension are weaker or have limited positive support. Class thresholds can alter precision/recall tradeoffs but do not solve limited sample diversity. External, independent cohorts, appropriate patient-level identifiers, and prospective validation would be needed for stronger generalization claims.

## 10. Existing checks and useful diagnostics

The repository includes `smoke_test.py`, `run_integration_tests.py`, `test_disease_uploads.py`, `test_postprocessing.py`, `test_predictions_verify.py`, `verify_preprocessing.py`, and `tests/test_playwright_e2e.py`, plus dataset auditing and threshold-study scripts. Their presence does not mean they have been run against the current workspace state. Run only the checks relevant to the change and record the command, environment, and result.

Useful generated evidence includes:

- `data/v2/leakage_report.json`, `data/v2/duplicate_report.csv`, and `data/v2/label_distribution.json` for dataset construction audits.
- `experiments/v2_results.csv` and per-experiment `metrics.json` for validation comparisons.
- `evaluation/v2/` and `docs/V2_ERROR_ANALYSIS.md` for V2 error analysis.
- `outputs/screenings/` for original, heatmap, and overlay files produced by the application.

## 11. Limitations and maintenance cautions

1. **Research-only model:** Do not interpret probabilities as disease prevalence or medical advice. The system is not a substitute for examination by a qualified clinician.
2. **Dataset scope:** ODIR-5K-derived folder exports and pseudo-patient IDs limit what can be claimed about patient-level generalization. The labels in the current exports are mutually exclusive despite a multi-label model head.
3. **Class imbalance:** The V2 training split includes only 90 hypertension positives and validation/test each include 19. Metrics for rare classes are unstable.
4. **Artifact drift:** Several config and threshold files exist. Keep checkpoint, transform size, class order, and calibrated thresholds versioned as one deployable unit.
5. **Path portability:** V2 inventory CSVs include absolute paths tied to a former machine/project directory. Rebuild or relocate paths before moving the workspace.
6. **Data and privacy:** `data/occulus_clinical.db`, `outputs/screenings/`, and image folders can contain patient or sensitive information. Protect them and avoid committing real-world identifiable data.
7. **Demo defaults:** The inference service contains default patient values for omitted fields. A production workflow should require explicit, validated patient context and define retention/access policies.
8. **Environment reproducibility:** No dependency lockfile is present. Record Python, PyTorch/TorchVision, CUDA, and package versions for reproducible runs.
9. **Local service security:** CORS is configured, but the application lacks a complete authorization/session layer for clinical records. Do not treat CORS as access control.

## 12. Suggested reading order

1. `server.py` and `backend/service.py` to understand the running product.
2. `frontend/index.html` and `frontend/js/app.js` / `screening.js` for the browser flow.
3. `configs/config.yaml`, `src/models/convnext.py`, `src/models/asl.py`, and `src/training/train.py` for the original ML formulation.
4. `scripts/v2_dataset_builder.py`, `data/v2/label_distribution.json`, and `data/v2/leakage_report.json` for the full-data dataset.
5. `experiments/v2_results.csv`, `docs/V2_ERROR_ANALYSIS.md`, and `reports/model_improvement_report.md` for results and caveats.
6. `backend/database.py` for persistence and the database schema/operations.

---

This guide summarizes the checked-in workspace as inspected on 26 October 2026. When implementation and report claims disagree, prefer the actual executable code and checkpoint-linked artifacts, then update this guide after verifying the deployed checkpoint/configuration pair.
