# OCCULUS
## Explainable AI-Assisted Retinal Disease Screening System

### Project Report

## Abstract

Retinal fundus photographs contain visual signs associated with several eye and systemic conditions. This project, Occulus, implements a research prototype that combines a browser-based screening interface with a deep-learning image classifier and a backend for recording and reviewing screening sessions. The classifier uses a pretrained ConvNeXt-Tiny backbone and six independent output heads to estimate the presence of Normal, Diabetes, Glaucoma, Cataract, age-related macular degeneration (AMD), and Hypertension labels. Image quality checks are applied before inference, class-specific decision thresholds are used to convert probabilities into detections, and Grad-CAM visualizations are generated to show image regions that influenced a selected model output.

The repository contains an original curated dataset workflow and a later full-data V2 workflow. The V2 manifests contain 5,452 images split into 3,817 training, 818 validation, and 817 test images. The available class folders are effectively mutually exclusive, even though the network is formulated as a multi-label classifier. The V2 experiment results report validation macro F1 scores from 0.5653 to 0.6714 across five experiments; the highest listed value is 0.6714 for the 320-pixel ConvNeXt-Tiny experiment. Separately, checkpoint metadata for the original curated run records held-out test macro F1 of 0.5976 and macro ROC-AUC of 0.8822. These figures refer to different data versions and evaluation contexts and must not be treated as a direct comparison.

Occulus demonstrates an end-to-end machine-learning application, including dataset preparation, model training, inference, explainability, persistence, and clinician-oriented workflow screens. Performance remains uneven across classes, especially for rare hypertension and glaucoma examples. The system is therefore presented as an educational and research prototype; its outputs require review by a qualified eye-care professional and are not a diagnosis.

**Keywords:** retinal fundus image, deep learning, ConvNeXt-Tiny, multi-label classification, Asymmetric Loss, Grad-CAM, screening support

---

## Table of Contents

1. Introduction  
2. Problem Statement  
3. Aim and Objectives  
4. Scope and Limitations  
5. Background and Related Concepts  
6. System Requirements  
7. System Design and Architecture  
8. Dataset and Data Preparation  
9. Model and Training Methodology  
10. Application Implementation  
11. Experimental Results  
12. Discussion  
13. Conclusion  
14. Future Work  
15. References and Project Artifacts  
Appendix A: Running the Project  
Appendix B: API Summary

---

## 1. Introduction

The retina can be photographed using fundus imaging equipment, and the resulting images may contain visible patterns associated with ocular disease. Reviewing these images requires domain expertise. Computer-vision systems can assist by providing repeatable image analysis and highlighting regions for further review, but their outputs must be interpreted within the limitations of their training data and evaluation.

Occulus is a software prototype for AI-assisted retinal image screening. It connects a web interface to a Python backend and a convolutional neural network. A user can submit an image, associate it with patient and eye information, inspect model outputs, and review a Grad-CAM overlay. The application also includes records, patient views, analytics, annotations, review sign-off, doctor assignment, and referral-oriented screens.

The repository contains more than the user-facing application. It also contains preprocessing code, two dataset workflows, training scripts, multiple model checkpoints, experiment logs, threshold configurations, evaluation reports, and generated visualizations. This report describes these parts as they exist in the workspace and distinguishes the recorded experiment results by dataset version and split.

## 2. Problem Statement

Retinal screening software needs to handle image input, identify image-quality concerns, estimate relevant condition labels, make its decisions inspectable, and preserve results for later review. A prototype that only runs a model prediction does not provide a complete workflow for examining, recording, and discussing that prediction.

The project addresses the engineering problem of building an end-to-end retinal screening prototype that combines image classification, quality assessment, visual explanations, and clinical-workflow-style data management. It also investigates how dataset size, input resolution, loss choice, and class-aware sampling affect validation performance.

The project does **not** establish that automated predictions are sufficiently accurate or safe for diagnosis or treatment decisions. Model output is a research signal that requires qualified clinical interpretation.

## 3. Aim and Objectives

### 3.1 Aim

To develop a research prototype for retinal fundus image screening that combines deep-learning predictions, image-quality checks, visual explanations, and a browser-based review workflow.

### 3.2 Objectives

1. Prepare retinal image metadata and create reproducible training, validation, and test splits.
2. Train a convolutional neural network to estimate six target labels: Normal, Diabetes, Glaucoma, Cataract, AMD, and Hypertension.
3. Use validation data to select class-specific operating thresholds.
4. Add an image-quality assessment step to flag images with basic exposure, contrast, or sharpness concerns.
5. Generate Grad-CAM heatmaps for selected model outputs.
6. Provide a web interface and API for submitting images and reviewing results.
7. Store screening and workflow information in SQLite, with optional Neon PostgreSQL connection support.
8. Compare a set of model and training configurations using recorded validation results.

## 4. Scope and Limitations

### 4.1 Scope

The implemented system covers the following functions:

- Image upload and decoding as RGB.
- Heuristic screening-image quality checks.
- Six-label model inference and threshold-based decisions.
- Grad-CAM heatmap and overlay generation.
- Patient and screening record storage.
- Screening history, analytics, annotation, review, assignment, and referral endpoints.
- Dataset inventory and label-manifest generation.
- Model training, validation threshold calibration, evaluation, and experiment tracking.

### 4.2 Limitations

- The application and model are research software, not a medical device or diagnostic service.
- The folder-derived labels in the present dataset are mutually exclusive. The output head is multi-label, but the available examples do not establish performance on richly co-occurring disease labels.
- Pseudo-patient identifiers are assigned per image. They prevent identical image records from being split across sets according to the generated manifest, but do not prove that both eyes or repeated visits from the same real patient are grouped together.
- Rare classes have small sample counts. The V2 training set contains 90 Hypertension examples, while validation and test sets each contain 19.
- The repository has multiple checkpoints and threshold files. Results are meaningful only when linked to the model, preprocessing, split, and thresholds used to compute them.
- The application does not include a complete authorization/session system protecting all patient and screening routes.
- This report does not include new experiments, prospective clinical validation, or external-cohort evaluation.

## 5. Background and Related Concepts

### 5.1 Retinal fundus classification

A fundus photograph captures visible retinal structures, including the optic disc, macula, and retinal vessels. Image classification models learn statistical visual patterns from labeled examples. Dataset composition, image acquisition quality, annotation quality, and population diversity can all affect how well learned patterns generalize.

### 5.2 Convolutional neural networks and ConvNeXt

Convolutional neural networks learn spatial feature representations through stacked convolutional blocks. Occulus uses ConvNeXt-Tiny initialized with pretrained ImageNet weights, then replaces the original classification head with a six-output head. This provides a transfer-learning starting point and adapts the network to the project's retinal labels.

### 5.3 Multi-label prediction

The model emits one logit for each target label. A sigmoid is applied to each output independently, producing six probabilities. This differs from softmax classification, where class probabilities compete and sum to one. In the Occulus data export, however, labels are currently mutually exclusive per image, so the dataset does not fully exercise co-occurring multi-label cases.

### 5.4 Asymmetric Loss

The baseline training configuration uses Asymmetric Loss (ASL), with a stronger focusing factor on negative examples than positive examples (`gamma_neg=4`, `gamma_pos=1`) and probability clipping of `0.05`. The intent is to reduce the influence of easy negatives in an imbalanced multi-label task. The code also includes a BCE-with-logits option used in one recorded experiment.

### 5.5 Grad-CAM

Gradient-weighted Class Activation Mapping (Grad-CAM) uses gradients from a selected output to weight feature maps from a convolutional layer. The resulting heatmap is overlaid on the input image to help inspect which regions contributed to that output. A heatmap is an attribution visualization; it does not prove that a region is a lesion or that the prediction is clinically correct.

## 6. System Requirements

### 6.1 Software

The codebase uses Python and includes imports for PyTorch, TorchVision, NumPy, pandas, Pillow, scikit-learn, PyYAML, OpenCV, FastAPI, Uvicorn, and Pydantic. Neon PostgreSQL support requires the relevant PostgreSQL driver. The repository does not contain a root dependency lockfile or requirements manifest, so exact package versions should be established and recorded before reproducing the environment.

### 6.2 Hardware

Inference can run on CPU or CUDA depending on PyTorch availability. The training metadata records a prior run on an NVIDIA GeForce RTX 3050 Laptop GPU with PyTorch 2.7.1+cu118. This is historical run metadata, not a guarantee that the current machine has the same environment. Training and image processing are more practical with a compatible GPU.

### 6.3 Configuration

Primary settings are stored in `configs/config.yaml`. The API loads the model checkpoint from `checkpoints/best_model.pth` and thresholds from `checkpoints/thresholds.json`. Alternative configuration and threshold files exist, so a report or deployment record should specify the exact artifact paths used.

## 7. System Design and Architecture

### 7.1 High-level components

| Component | Technology | Responsibility |
| --- | --- | --- |
| Browser client | HTML, CSS, JavaScript | Screening views, patient workflow, charts, image explanations, and interactive eye visualizations. |
| API server | FastAPI | Upload handling, model status, screening, patient and record routes, analytics, and workflow actions. |
| Inference service | PyTorch, TorchVision, OpenCV, Pillow | Model loading, quality assessment, image preprocessing, prediction, and Grad-CAM. |
| Persistence layer | SQLite; optional Neon PostgreSQL | Users, patients, screenings, annotations, reviews, assignments, referrals, and analytics. |
| ML pipeline | PyTorch and supporting Python libraries | Dataset loading, model training, calibration, evaluation, and artifact generation. |

### 7.2 Screening sequence

```text
Browser image upload
        |
        v
FastAPI request validation (type/size/basic payload checks)
        |
        v
RGB decode and image-quality assessment
        |                         |
        | insufficient            | acceptable
        v                         v
Quality warning response     Resize/normalize -> ConvNeXt -> sigmoid probabilities
                                      |
                                      v
                             Per-class thresholds
                                      |
                                      v
                         Final screening status/result
                                      |
                                      +--> Grad-CAM image artifacts
                                      +--> Screening record persistence
                                      +--> JSON response to browser
```

### 7.3 Application modules

- `server.py` defines the API and serves the frontend and generated output files.
- `backend/service.py` loads the checkpoint and thresholds once through a singleton service. It evaluates quality, performs inference, applies the user-facing Normal/disease conflict rule, generates explanations, and calls persistence functions.
- `backend/database.py` implements database initialization and data operations.
- `backend/security.py` stores passwords using salted scrypt hashes and verifies them using constant-time comparison.
- `frontend/` contains the browser interface, application views, styling, charts, screening client, Grad-CAM viewer, and interactive visualizations.
- `src/` contains the original dataset, model, training, evaluation, inference, and explainability packages.
- `scripts/` contains later V2 data and experiment programs.

## 8. Dataset and Data Preparation

### 8.1 Source inventory

The project audit reports 6,392 images in the local source folder collection. The reported folder counts are Normal 2,873, Diabetes 1,608, Glaucoma 284, Cataract 293, AMD 266, Hypertension 128, Others 708, and Myopia 232. The six target classes account for 5,452 images; Myopia and Others are excluded from the target set.

### 8.2 V1 curated data

The original workflow curated 1,328 images and wrote train, validation, and test CSVs under `data/metadata/`. The recorded split sizes are 929, 199, and 200, respectively. The V1 audit describes the samples as originating from category folders and having exactly one active target label each.

### 8.3 V2 full-data split

The V2 manifests under `data/v2/` contain 5,452 images:

| Split | Total images | Normal | Diabetes | Glaucoma | Cataract | AMD | Hypertension |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Training | 3,817 | 2,011 | 1,126 | 199 | 205 | 186 | 90 |
| Validation | 818 | 431 | 241 | 43 | 44 | 40 | 19 |
| Test | 817 | 431 | 241 | 42 | 44 | 40 | 19 |
| **Total** | **5,452** | **2,873** | **1,608** | **284** | **293** | **266** | **128** |

The generated `data/v2/leakage_report.json` records zero overlap for its pseudo-patient identifiers and exact image hashes between the three splits. It also reports one unique pseudo-patient identifier per image. Therefore, the report supports split separation under the generated identifiers and hashes, but not real-world patient-level separation where the source does not supply reliable patient identity.

### 8.4 Label construction

The target order is `[N, D, G, C, A, H]`. The normal target is constructed as the absence of the modeled disease labels. Non-target categories are excluded from the six-output task. The checked-in V2 co-occurrence report shows zero off-diagonal co-occurrences, consistent with a single-positive class-folder export.

### 8.5 Preprocessing and augmentation

The baseline pipeline resizes images to 224 × 224 RGB and applies ImageNet normalization:

- Mean: `[0.485, 0.456, 0.406]`
- Standard deviation: `[0.229, 0.224, 0.225]`

Training augmentation includes horizontal flips, rotations of approximately ±10 degrees, and mild brightness/contrast/saturation changes. The retinal-safe variant adds small translations and scale changes. The V2 pipeline includes retinal-field cropping; V2 experiments use both 224- and 320-pixel inputs, and E05 adds contrast enhancement and weighted random sampling.

## 9. Model and Training Methodology

### 9.1 Network architecture

- Backbone: TorchVision ConvNeXt-Tiny, initialized with ImageNet-pretrained weights.
- Input: RGB image, generally 224 × 224 for baseline or 320 × 320 for selected V2 experiments.
- Classification head: feature normalization and flattening, dropout (`p=0.20`), and a linear layer with six outputs.
- Output: six raw logits, converted to independent sigmoid probabilities for inference.
- Explainability layer: final convolutional stage, `features[7]`.

### 9.2 Training procedure

The original training loop uses two stages. In Stage 1, the backbone feature extractor is frozen and only the classifier head is trained. In Stage 2, the backbone is unfrozen and the model is fine-tuned with differential learning rates. The recorded configuration uses AdamW, weight decay, a cosine learning-rate schedule, early stopping, and optional mixed precision.

The principal baseline uses ASL. The experiment suite also explores BCE loss, input resolution, backbone architecture, and sampling/augmentation changes. Validation metrics guide checkpoint selection; thresholds are calibrated from validation predictions. The test split is intended for final independent evaluation and should not be used to tune thresholds or select among experiments.

### 9.3 Threshold calibration

The baseline threshold utility sweeps candidate thresholds from 0.10 to 0.90 with step size 0.02 and chooses the threshold maximizing class F1 on the validation split. The application loads a class-specific threshold dictionary. Different JSON files in the repository contain different thresholds; the exact file must be reported alongside any prediction result.

### 9.4 Inference behavior

The API service compares each sigmoid probability with its class threshold. In the final user-facing result, if at least one disease class is detected, the service suppresses the Normal class as a final detection. The response retains each label's raw threshold status separately. It then produces Grad-CAM for the top detected condition, saves generated images, and persists the result.

## 10. Application Implementation

### 10.1 Frontend

The frontend is a static single-page interface implemented with HTML, CSS, and JavaScript. It includes screening-oriented views, patient and analytics workflows, result visualizations, Grad-CAM display, and interactive retinal/eye-explorer components. Static files are in `frontend/`; `frontend/index.html` is the application shell.

### 10.2 Backend and API

The FastAPI server preloads the inference singleton at startup. The main screening route accepts multipart image and patient fields, rejects oversized uploads, and calls the central inference service. Additional routes support explanation generation, records, patient details, analytics, annotations, review sign-off, assignments, referrals, and model performance reporting. Interactive API documentation is available at `/docs` when the server is running.

### 10.3 Database

The default database path is `data/occulus_clinical.db`. The database layer can select an optional Neon PostgreSQL connection when `NEON_URL` is provided. The schema and operations are implemented in `backend/database.py`.

### 10.4 Security and privacy considerations

Passwords are hashed with scrypt. However, authentication endpoints do not amount to a complete authorization system for all application routes. The application should be treated as a local research/demo system. Real patient information, if used, must be protected with appropriate access controls, retention rules, and deployment security. Generated originals and heatmaps are saved in `outputs/screenings/` and should be treated as potentially sensitive data.

## 11. Experimental Results

### 11.1 Original curated checkpoint metadata

`checkpoints/run_metadata.json` records the following held-out test metrics for a 200-image test set from the curated workflow:

| Metric | Value |
| --- | ---: |
| Macro F1 | 0.5976 |
| Macro ROC-AUC | 0.8822 |
| Macro PR-AUC | 0.6808 |
| Micro F1 | 0.5846 |
| Micro ROC-AUC | 0.8884 |

The same metadata records a best validation macro F1 of 0.5775 and thresholds for the six classes. These numbers are tied to the checkpoint metadata and the 1,328-sample split context.

### 11.2 V2 experiment comparison

`experiments/v2_results.csv` reports the following V2 validation results:

| Experiment | Model / configuration | Validation macro F1 | Macro ROC-AUC | Hypertension F1 |
| --- | --- | ---: | ---: | ---: |
| V2 E01 | ConvNeXt-Tiny, ASL, 224, retinal-safe | 0.6565 | 0.8873 | 0.3500 |
| V2 E02 | ConvNeXt-Tiny, ASL, 320, retinal-safe | **0.6714** | **0.8969** | 0.4118 |
| V2 E03 | ConvNeXt-Tiny, weighted BCE, 224 | 0.6457 | 0.8926 | 0.3158 |
| V2 E04 | EfficientNet-B3, ASL, 224 | 0.5653 | 0.8504 | 0.1875 |
| V2 E05 | ConvNeXt-Tiny, ASL, 320, CLAHE/weighted sampling | 0.6359 | 0.8925 | 0.3830 |

E02 has the highest macro F1 and macro ROC-AUC among these listed validation runs. E05 tests a more targeted sampling and contrast-enhancement setup but does not exceed E02's overall validation macro F1. These are validation comparisons; they are not held-out test results.

### 11.3 V2 error analysis

`docs/V2_ERROR_ANALYSIS.md` reports the E01 full-data validation analysis, with macro F1 0.6565, macro ROC-AUC 0.8873, and macro PR-AUC 0.6684. The reported per-class F1 values are:

| Label | Validation F1 | Validation support |
| --- | ---: | ---: |
| Normal | 0.8156 | 431 |
| Diabetes | 0.6735 | 241 |
| Glaucoma | 0.5753 | 43 |
| Cataract | 0.9136 | 44 |
| AMD | 0.6111 | 40 |
| Hypertension | 0.3500 | 19 |

The analysis indicates uneven class behavior. Cataract and Normal have stronger reported F1 values, while Hypertension is weakest and has the smallest validation support. Threshold selection changes the precision/recall balance, but small positive support means minority-class results are uncertain.

### 11.4 Interpretation of results

The project artifacts document technical feasibility: a model can be trained, integrated into a web service, calibrated using validation data, and paired with visual explanations and records. However, scores across V1 and V2 cannot be interpreted as a clean improvement comparison because dataset size, label construction, split composition, and potentially checkpoint/configuration differ. A fair comparison requires an explicitly fixed split and protocol.

The report deliberately distinguishes the V1 held-out test metrics from V2 validation results. The V2 experiment table does not establish final V2 test performance. No external cohort or prospective clinical study is represented in the evidence reviewed for this report.

## 12. Discussion

Occulus brings together data engineering, computer vision, model evaluation, explainability, web development, and persistence. Its main engineering contribution is an integrated prototype rather than a validated clinical algorithm. The application flow demonstrates how a model output can be presented with quality context, probabilities, threshold decisions, and a visual attribution map.

The experiment artifacts suggest that higher input resolution can improve validation discrimination for the tested ConvNeXt setup. In the listed experiments, E02 at 320 pixels achieved the strongest macro F1 and ROC-AUC. This observation is limited to the reported training runs and validation set; it is not evidence that 320 pixels will improve performance on an external dataset.

The major modeling challenge is class imbalance and limited support for rare categories. In V2, Hypertension has 90 training examples and only 19 examples in each of the validation and test splits. This constrains both learning and the reliability of evaluation. The labels are effectively single-class in the supplied export, which also limits conclusions about simultaneous diseases.

Another important implementation issue is artifact alignment. The API loads a checkpoint from `checkpoints/` and a threshold file from that same directory, while V2 experiments are stored under `experiments/v2/`. Since several threshold files differ, a reproducible deployment record must identify the checkpoint, preprocessing configuration, class order, and threshold file together. Reported experiment metrics should never be attributed to the active API model without verifying this linkage.

Finally, explainability should be interpreted cautiously. Grad-CAM can aid visual inspection, but it is not a localization ground truth or clinical explanation. The image-quality score is also a heuristic rather than a validated image gradability standard.

## 13. Conclusion

Occulus is an end-to-end research prototype for AI-assisted retinal fundus screening. It combines a ConvNeXt-Tiny six-output classifier with image-quality checks, validation-calibrated thresholds, Grad-CAM visualizations, a browser interface, FastAPI endpoints, and persistence for screening and clinician workflow records.

The repository contains an original curated workflow and a later V2 full-data workflow. The recorded V1 checkpoint metadata reports held-out test macro F1 of 0.5976 and macro ROC-AUC of 0.8822 on its 200-image test split. V2 experiment results report validation macro F1 values between 0.5653 and 0.6714, with the best listed result from V2 E02. These figures belong to different evaluation contexts and should be reported separately.

The work demonstrates the feasibility of integrating image classification and review tools, while also exposing limitations in class balance, label diversity, patient identity, artifact management, and clinical validation. Occulus should be used for research and demonstration only. Its predictions are not a substitute for professional examination.

## 14. Future Work

1. Obtain appropriately governed datasets with reliable patient identifiers and verified multi-label annotations.
2. Evaluate on an external cohort and, where appropriate, conduct prospective clinical validation.
3. Increase minority-class support, particularly for Hypertension and Glaucoma, without contaminating validation or test splits.
4. Establish a fixed experiment protocol and publish checkpoint-linked test metrics with confidence intervals.
5. Version each deployable model bundle with its weights, class order, preprocessing pipeline, thresholds, and dataset/evaluation provenance.
6. Study sensitivity-oriented operating points with clinician input and independent validation.
7. Evaluate image-quality checks against a validated gradability protocol.
8. Assess calibration, subgroup performance, robustness to cameras and acquisition settings, and failure cases.
9. Add authenticated sessions, role-based authorization, secure transport, audit controls, and data-retention safeguards before any real clinical deployment.
10. Add a pinned dependency/environment specification and portable dataset path handling to support reproducibility.

## 15. References and Project Artifacts

### 15.1 Method references

1. Ridnik, T., Ben-Baruch, E., Noy, A., and Zelnik-Manor, L. “Asymmetric Loss For Multi-Label Classification.” *Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)*, 2021.
2. Selvaraju, R. R. et al. “Grad-CAM: Visual Explanations from Deep Networks via Gradient-Based Localization.” *Proceedings of the IEEE International Conference on Computer Vision (ICCV)*, 2017.
3. Liu, Z. et al. “A ConvNet for the 2020s.” *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 2022.

### 15.2 Evidence files in this project

- `MODEL_AUDIT.md` — original pipeline/model audit and limitations.
- `docs/V2_IMPLEMENTATION_AUDIT.md` — V2 dataset and implementation audit.
- `docs/V2_ERROR_ANALYSIS.md` — V2 validation metrics and error analysis.
- `reports/model_improvement_report.md` — experiment and V1 evaluation report.
- `experiments/v2_results.csv` — V2 experiment comparison table.
- `checkpoints/run_metadata.json` — active checkpoint run metadata and recorded metrics.
- `data/v2/label_distribution.json` and `data/v2/leakage_report.json` — V2 split and leakage summaries.

---

## Appendix A: Running the Project

Run commands from the repository root in an environment where project dependencies have been installed.

### Start the full application

```powershell
python server.py
```

By default, the API binds to `127.0.0.1:8000`. The application is served at `http://127.0.0.1:8000/`, and API documentation is at `http://127.0.0.1:8000/docs`. The server loads the checkpoint and initializes the database during startup.

### Start only the static frontend

```powershell
python run_frontend.py
```

This serves the static frontend on port 5500. API-backed features still require `server.py` to be running. Environment variables `OCCULUS_HOST`, `OCCULUS_PORT`, and `OCCULUS_ALLOWED_ORIGINS` configure the backend bind and browser origins.

### Run the original ML pipeline

```powershell
python run_pipeline.py
```

This command trains, evaluates the configured test split, and generates Grad-CAM examples. It is computationally expensive and writes model/report artifacts. Confirm the active config, split, output paths, and checkpoint before running.

## Appendix B: API Summary

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/status` | Model/service status, device, labels, thresholds. |
| POST | `/api/screening/analyze` | Main image screening endpoint. |
| POST | `/api/screening/explain` | Grad-CAM for a chosen class. |
| POST | `/api/screen` | Legacy screening endpoint. |
| GET | `/api/screenings` | List screening records. |
| GET | `/api/screenings/{screening_id}` | Retrieve a screening. |
| GET / POST | `/api/patients` | List or register patients. |
| GET | `/api/patients/{patient_id}/screenings` | Patient screening history. |
| GET | `/api/patients/{patient_id}/trends` | Patient trend summary. |
| POST | `/api/auth/register`, `/api/auth/login` | Clinician account operations. |
| GET | `/api/analytics` | Aggregate screening analytics. |
| POST / GET | `/api/screenings/{screening_id}/annotations` | Add or list annotations. |
| DELETE | `/api/screenings/annotations/{annotation_id}` | Delete an annotation. |
| PUT | `/api/screenings/{screening_id}/review` | Record review/sign-off. |
| PUT | `/api/screenings/{screening_id}/assign` | Assign a doctor and priority. |
| POST / GET | `/api/hospital/referrals` | Create or list referrals. |
| GET | `/api/hospital/operations` | Hospital workflow overview. |
| GET | `/api/model/performance` | Model performance summary. |
