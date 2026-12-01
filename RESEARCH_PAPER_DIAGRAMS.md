# Publication-Ready Research Paper Figures & Architectural Diagrams
**Project Title:** Quality-Aware and Explainable Multi-Label Deep Learning System for Retinal Disease Screening (Occulus / RetinaAware)  
**Target Publication Venues:** IEEE Transactions on Medical Imaging (TMI), Nature Digital Medicine, Springer Journal of Healthcare Informatics, Medical Image Analysis (MedIA)  

---

## Table of Figures

1. **Figure 1**: Multi-Tier Clinical System Architecture Diagram
2. **Figure 2**: End-to-End Clinical Screening & Model Inference Workflow Diagram
3. **Figure 3**: Deep Neural Network Architecture & Dynamic Grad-CAM Explainability Pipeline
4. **Figure 4**: Data Curation, Augmentation & Two-Stage Training Pipeline Diagram
5. **Figure 5**: Cryptographic EHR Digital Signature & Verification Sequence Diagram

---

## Figure 1: Multi-Tier Clinical System Architecture Diagram

### Mermaid Diagram

```mermaid
graph TB
    %% Styling Definitions
    classDef clientLayer fill:#EBF8FF,stroke:#0284C7,stroke-width:2px,color:#0369A1,font-weight:bold;
    classDef gatewayLayer fill:#F0FDF4,stroke:#16A34A,stroke-width:2px,color:#15803D,font-weight:bold;
    classDef aiLayer fill:#FEF2F2,stroke:#DC2626,stroke-width:2px,color:#B91C1C,font-weight:bold;
    classDef dataLayer fill:#FAF5FF,stroke:#9333EA,stroke-width:2px,color:#7E22CE,font-weight:bold;
    classDef subBlock fill:#FFFFFF,stroke:#CBD5E1,stroke-width:1px,color:#0F172A;

    subgraph CLIENT["1. Client Presentation Tier (Frontend Clinical UI)"]
        UI_TECH["Technician Fundus Intake Suite\n• DICOM / JPEG Fundus Uploader\n• Patient Demographics Entry"]:::subBlock
        UI_DOC["Ophthalmologist Review Workbench\n• Interactive Retinal Annotation Studio\n• Dual Fundus / Grad-CAM Viewer"]:::subBlock
        UI_3D["Interactive 3D Eye Anatomy Lab\n• WebGL / Three.js Anatomical Explorer\n• Lesion Mapping (DR, AMD, Glaucoma)"]:::subBlock
        UI_REP["Certified Diagnostic Report Engine\n• ISO 13485 SaMD Compliance View\n• PDF Export & Print Engine"]:::subBlock
    end
    class CLIENT clientLayer;

    subgraph GATEWAY["2. REST API Gateway & Application Middleware Tier (FastAPI)"]
        GW_AUTH["Authentication & RBAC Controller\n• Clinician / Admin / Tech Personas\n• Session & Credential Verification"]:::subBlock
        GW_DISP["Clinical Dispatch & Route Controller\n• /api/screening/analyze\n• /api/screening/explain\n• /api/screenings/{id}/review"]:::subBlock
        GW_CIRCUIT["Intelligent Circuit Breaker\n• Dual Database Routing Engine\n• Automated Cloud-to-Edge Failover"]:::subBlock
    end
    class GATEWAY gatewayLayer;

    subgraph AI_CORE["3. Clinical AI & Computer Vision Inference Tier (PyTorch)"]
        AI_GATE["Image Quality Assurance Gate (IQAG)\n• Laplacian Variance Sharpness\n• Illumination & Signal-to-Noise Verification"]:::subBlock
        AI_PREPROC["Clinical Preprocessing Normalizer\n• Bicubic Rescaling (224x224 RGB)\n• ImageNet Tensor Standardization"]:::subBlock
        AI_MODEL["ConvNeXt-Tiny Deep Feature Backbone\n• 4 Stages of 7x7 Depthwise Inverted Bottlenecks\n• 28.6M Parameters • FP16 AMP Accelerated"]:::subBlock
        AI_HEAD["Multi-Label Sigmoid Prediction Head\n• Independent Logits for 6 Diagnostic Classes\n• Calibrated Decision Threshold Matrix"]:::subBlock
        AI_RESOLV["Clinical Post-Processing Resolver\n• Mutually Exclusive Normal Rule\n• Disease Suspected Priority Override"]:::subBlock
        AI_CAM["Dynamic Grad-CAM Explainability Engine\n• Backprop Feature Attention on Stage 4\n• Jet Colormap & Alpha Retinal Superimposition"]:::subBlock
    end
    class AI_CORE aiLayer;

    subgraph PERSIST["4. Persistence & Security Audit Tier (Dual-Engine)"]
        DB_NEON[("Neon PostgreSQL Cloud Cluster\n• Primary Scalable Storage\n• 9 Relational Clinical Tables\n• SSL & Channel Binding")]:::subBlock
        DB_SQLITE[("Edge SQLite Engine\n• Zero-Lag Local Standby\n• Auto-Sync & Redundancy")]:::subBlock
        STORE_IMG[("Encrypted Artifact Store\n• High-Res Retinal Fundus Repository\n• Grad-CAM Heatmap & Overlay PNGs")]:::subBlock
        LEDGER_SIG[("Cryptographic Audit Ledger\n• SHA-256 Digital Verification Signatures\n• Clinician Sign-Off & Timestamp Trace")]:::subBlock
    end
    class PERSIST dataLayer;

    %% Data Flow Connections
    CLIENT -->|"HTTPS / REST (JSON + Multipart)"| GATEWAY
    GATEWAY -->|"Preloaded Singleton Inference"| AI_CORE
    GATEWAY -->|"Connection Pooling / Circuit Breaker"| PERSIST
    AI_CORE -->|"Generated Predictions & Visual Explanations"| GATEWAY
    PERSIST -->|"Longitudinal History & Triage Queue"| GATEWAY
```

### Research Paper Caption
> **Figure 1: Multi-Tier Clinical System Architecture of the Occulus AI Retinal Screening Platform.** The platform is structured into four decoupled layers: (1) **Client Presentation Tier** comprising technician ingestion, ophthalmologist review workbench, WebGL Three.js 3D retinal explorer, and certified report generator; (2) **API Gateway Tier** implemented in FastAPI with role-based access control and an intelligent circuit breaker; (3) **Clinical AI Inference Tier** incorporating a Laplacian sharpness image quality gate, a fine-tuned ConvNeXt-Tiny convolutional network, validation-calibrated decision thresholds, mutually exclusive post-processing, and dynamic Grad-CAM attention visualizers; and (4) **Persistence & Audit Tier** featuring dual-engine storage (Neon Cloud PostgreSQL and local SQLite edge fallback) paired with cryptographic SHA-256 digital signature ledgers.

---

## Figure 2: End-to-End Clinical Screening & Model Inference Workflow Diagram

### Mermaid Diagram

```mermaid
flowchart TD
    %% Styling
    classDef process fill:#F8FAFC,stroke:#334155,stroke-width:1.5px,color:#0F172A;
    classDef decision fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E,font-weight:bold;
    classDef pass fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D,font-weight:bold;
    classDef fail fill:#FEE2E2,stroke:#DC2626,stroke-width:2px,color:#991B1B,font-weight:bold;
    classDef output fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1,font-weight:bold;

    START(["1. Patient Intake & Fundus Acquisition\n(Color Retinal Fundus Camera 45°-50°)"]):::process --> UPLOAD["Upload Image & Clinical Demographics\n(Patient ID, Age, Eye: OS/OD, Systemic History)"]:::process

    UPLOAD --> QUALITY_GATE{"2. Automated Image Quality Gate\n• Laplacian Sharpness >= 120.0?\n• Illumination 40-210?\n• Contrast & SNR Valid?"}:::decision

    QUALITY_GATE -- "Failed Quality Gate" --> REJECT["Quality Insufficient Alert\n(Report Issues: Excessive Blur, Underexposure)\nGuidance: Re-align Pupil & Retake Photo"]:::fail
    REJECT --> RETAKE(["Retake Fundus Photo"]):::process

    QUALITY_GATE -- "Passed Quality Gate" --> PREPROC["3. Image Preprocessing & Standardization\n• CLAHE Contrast Normalization\n• Bicubic Resampling to 224x224 RGB\n• ImageNet Tensor Normalization (μ, σ)"]:::process

    PREPROC --> FORWARD_PASS["4. ConvNeXt-Tiny Forward Pass\n• 4 Stages of 7x7 Depthwise Convolutions\n• Global Average Pooling (GAP)\n• Linear Head Output (6 Logits)"]:::process

    FORWARD_PASS --> SIGMOID["5. Multi-Label Sigmoid Activation\nP(c) = 1 / (1 + exp(-z_c))\nfor c in [N, D, G, C, A, H]"]:::process

    SIGMOID --> THRESHOLD_CMP{"6. Calibrated Threshold Evaluation\nP(c) >= tau_c ?\n[tau: N=0.55, D=0.77, G=0.41, C=0.79, A=0.47, H=0.51]"}:::decision

    THRESHOLD_CMP --> CONFLICT_RES{"7. Post-Processing Conflict Resolver\nAre any target pathologies detected\n(D, G, C, A, H >= tau)?"}:::decision

    CONFLICT_RES -- "Yes: Disease Detected" --> MARK_DISEASE["Status: DISEASE_SUSPECTED\nOverride Normal Head (N=0)\nIdentify Top Disease Target for CAM"]:::pass
    CONFLICT_RES -- "No: Clean Retinal Fundus" --> MARK_NORMAL["Status: NORMAL_CONFIRMED\nConfirm Absence of Target Pathologies"]:::pass

    MARK_DISEASE --> GRADCAM["8. Dynamic Grad-CAM Explainability Generation\n• Backpropagate target class gradient to Stage 4\n• Compute channel attention weights α_k\n• Generate Spatial Heatmap & Alpha Overlay"]:::process
    MARK_NORMAL --> GRADCAM

    GRADCAM --> DOC_REVIEW["9. Ophthalmologist Review Studio\n• Interactive Dual-Pane Inspection\n• Lesion Annotation (Microaneurysms, Drusen, Cupping)\n• Clinical Management Plan Entry"]:::process

    DOC_REVIEW --> SIGN_OFF["10. Cryptographic Digital Sign-Off\n• Review Decision: AGREED / DISAGREED\n• SHA-256 Digest Signature Generation (#OCC-SIG-xxxx)\n• Attending Clinician Digital Stamp"]:::pass

    SIGN_OFF --> EHR_PERSIST[("11. Database Persistence\nNeon Cloud PostgreSQL & Edge SQLite Ledger\nStatus: COMPLETED")]:::output

    EHR_PERSIST --> DISPATCH{"Action Required?"}:::decision
    DISPATCH -- "Urgent Pathology" --> REFERRAL["Hospital Referral Dispatch\n(Vitreoretinal / Glaucoma Specialty Clinic)"]:::output
    DISPATCH -- "Routine Monitoring" --> REPORT_PDF["Certified Diagnostic PDF Report Generation\n(SaMD Level-II Clinical Audit Report)"]:::output
```

### Research Paper Caption
> **Figure 2: Clinical Screening Pipeline and Automated Diagnostic Decision Flow.** Detailed sequential dataflow illustrating image intake, initial three-parameter Laplacian quality gating, ConvNeXt-Tiny forward feature extraction, validation-calibrated multi-label thresholding, post-processing mutual exclusivity resolution, dynamic Grad-CAM convolutional attention localization, ophthalmologist interactive verification, cryptographic SHA-256 digital signing, and dual database persistence.

---

## Figure 3: Deep Neural Network Architecture & Dynamic Grad-CAM Pipeline

### Mermaid Diagram

```mermaid
graph LR
    %% Styling
    classDef inputNode fill:#F1F5F9,stroke:#475569,stroke-width:2px,color:#0F172A;
    classDef stemNode fill:#E0E7FF,stroke:#4F46E5,stroke-width:2px,color:#312E81;
    classDef stageNode fill:#EFF6FF,stroke:#2563EB,stroke-width:2px,color:#1E40AF;
    classDef headNode fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#78350F;
    classDef camNode fill:#FEE2E2,stroke:#DC2626,stroke-width:2px,color:#991B1B;
    classDef lossNode fill:#F3E8FF,stroke:#7E22CE,stroke-width:2px,color:#581C87;

    INP["Retinal Fundus Photograph<br/><b>X</b> ∈ ℝ^(3 × 224 × 224)"]:::inputNode --> STEM["Patchifying Stem<br/>Conv 4×4, Stride 4<br/>LayerNorm<br/><b>H_0</b>: 56 × 56 × 96"]:::stemNode

    STEM --> STAGE1["Stage 1 (3 Blocks)<br/>7×7 Depthwise Conv<br/>1×1 Inverted MLP (×4)<br/>GELU + Layer Scale<br/><b>H_1</b>: 56 × 56 × 96"]:::stageNode

    STAGE1 --> DS1["Downsample 1<br/>LayerNorm + Conv 2×2, s=2"]:::stemNode
    DS1 --> STAGE2["Stage 2 (3 Blocks)<br/>7×7 Depthwise Conv<br/>1×1 Inverted MLP (×4)<br/>GELU + Layer Scale<br/><b>H_2</b>: 28 × 28 × 192"]:::stageNode

    STAGE2 --> DS2["Downsample 2<br/>LayerNorm + Conv 2×2, s=2"]:::stemNode
    DS2 --> STAGE3["Stage 3 (9 Blocks)<br/>7×7 Depthwise Conv<br/>1×1 Inverted MLP (×4)<br/>GELU + Layer Scale<br/><b>H_3</b>: 14 × 14 × 384"]:::stageNode

    STAGE3 --> DS3["Downsample 3<br/>LayerNorm + Conv 2×2, s=2"]:::stemNode
    DS3 --> STAGE4["Stage 4 (3 Blocks)<br/>7×7 Depthwise Conv<br/>1×1 Inverted MLP (×4)<br/>GELU + Layer Scale<br/><b>A^k</b>: 7 × 7 × 768"]:::stageNode

    STAGE4 --> GAP["Global Average Pooling<br/>GAP(<b>A^k</b>) ∈ ℝ^768"]:::headNode
    GAP --> LN["LayerNorm (768)<br/>Dropout (p=0.20)"]:::headNode
    LN --> HEAD["Linear Classification Head<br/>W ∈ ℝ^(6 × 768) + b ∈ ℝ^6"]:::headNode

    HEAD --> LOGITS["Raw Output Logits<br/><b>z</b> = [z_N, z_D, z_G, z_C, z_A, z_H]"]:::headNode
    LOGITS --> SIGMOID["Independent Sigmoids<br/>σ(z_c) = 1 / (1 + e^(-z_c))"]:::headNode

    SIGMOID --> PROBS["Predicted Probabilities<br/>• Normal (N): P_N<br/>• Diabetes (D): P_D<br/>• Glaucoma (G): P_G<br/>• Cataract (C): P_C<br/>• AMD (A): P_A<br/>• Hypertension (H): P_H"]:::headNode

    LOGITS -.->|"Backpropagation<br/>∂y_c / ∂A^k"| GRAD_CALC["Gradient Feature Attribution<br/>α_k^c = (1/Z) ∑_i ∑_j (∂y_c / ∂A_{i,j}^k)"]:::camNode
    STAGE4 -.->|"Feature Maps A^k"| CAM_WEIGHT["Channel-Weighted Activation<br/>∑_k α_k^c · A^k"]:::camNode
    GRAD_CALC --> CAM_WEIGHT
    CAM_WEIGHT --> RELU_CAM["ReLU Filtering & Upsampling<br/>L_CAM^c = ReLU( ∑_k α_k^c · A^k )<br/>Bicubic Interpolation to 224×224"]:::camNode
    RELU_CAM --> HEATMAP["Grad-CAM Localization Map<br/>Color Alpha Blending (α=0.45)<br/>Anatomical Attention Heatmap"]:::camNode

    SIGMOID -.->|"Training Phase"| ASL["Asymmetric Loss (ASL)<br/>γ_- = 4.0, γ_+ = 1.0, clip = 0.05<br/>Suppresses Negative Dominance"]:::lossNode
```

### Mathematical Formulation Box for Paper
$$\mathcal{L}_{\text{ASL}} = -\sum_{c=1}^C \left[ y_c (1-p_c)^{\gamma_+} \log(p_c) + (1-y_c) (p_{m,c})^{\gamma_-} \log(1 - p_{m,c}) \right]$$
where $p_{m,c} = \max(p_c - m, 0)$ represents the margin-clipped negative probability with shift $m = 0.05$, focusing gradients on difficult positive lesions and discarding easy background negatives.

Grad-CAM spatial localization is obtained by evaluating neuron importance weights $\alpha_k^c$:
$$\alpha_k^c = \frac{1}{U \times V} \sum_{i=1}^U \sum_{j=1}^V \frac{\partial y^c}{\partial A_{i,j}^k}, \quad L_{\text{Grad-CAM}}^c = \text{ReLU}\left( \sum_{k=1}^K \alpha_k^c A^k \right)$$

### Research Paper Caption
> **Figure 3: Deep Neural Network Architecture with Integrated Dynamic Grad-CAM Explainability.** Detailed topology of the ConvNeXt-Tiny backbone highlighting the 4-stage inverted bottleneck layout ($7\times7$ depthwise convolutions with channel expansion ratio 4), global average pooling, multi-label linear projection, asymmetric loss optimization, and backward gradient feature attribution generating localized retinal lesion heatmaps.

---

## Figure 4: Data Curation, Augmentation & Two-Stage Training Pipeline Diagram

### Mermaid Diagram

```mermaid
graph TD
    %% Styling
    classDef raw fill:#F1F5F9,stroke:#64748B,stroke-width:1.5px,color:#0F172A;
    classDef split fill:#EFF6FF,stroke:#3B82F6,stroke-width:2px,color:#1D4ED8;
    classDef aug fill:#FEF3C7,stroke:#F59E0B,stroke-width:2px,color:#92400E;
    classDef train fill:#ECFDF5,stroke:#10B981,stroke-width:2px,color:#065F46;
    classDef eval fill:#F5F3FF,stroke:#8B5CF6,stroke-width:2px,color:#5B21B6;

    subgraph RAW["1. Raw Clinical Dataset Assembly (ODIR-5K Source)"]
        D_RAW["6,392 Total Retinal Fundus Images<br/>• Normal: 2,873 • Diabetes: 1,608 • Cataract: 293<br/>• Glaucoma: 284 • AMD: 266 • Hypertension: 128<br/>• Others / Myopia: 940 (Filtered Out)"]:::raw
        FILTER["Clinical Quality & Target Filtering<br/>• Elimination of non-standard field artifacts<br/>• Extraction of 6 clinical target categories"]:::raw
        D_RAW --> FILTER
    end

    subgraph PARTITION["2. Hash-Isolated Stratified Partitioning (0% Patient Leakage)"]
        FILTER --> SPLIT_ENGINE["SHA-256 Hash-Isolated Split Engine<br/>Unique Patient Coordinate Mapping"]:::split
        SPLIT_ENGINE --> TRAIN_SET["Training Cohort (70%)<br/>929 Images (N:210, D:210, G:140, C:140, A:140, H:89)"]:::split
        SPLIT_ENGINE --> VAL_SET["Validation Cohort (15%)<br/>199 Images (N:45, D:45, G:30, C:30, A:30, H:19)"]:::split
        SPLIT_ENGINE --> TEST_SET["Held-Out Test Cohort (15%)<br/>200 Images (Strictly Locked Until Final Evaluation)"]:::split
    end

    subgraph AUGMENT["3. Domain-Specific Retinal Augmentations"]
        TRAIN_SET --> AUG_OPS["Retinal-Safe Transformations<br/>• Bilateral Horizontal Flips (p=0.5)<br/>• Constrained Radial Rotation (±10°)<br/>• Affine Translation (±4%) & Scaling (0.95-1.05)<br/>• Photometric Jitter (Brightness/Contrast ±12%)"]:::aug
    end

    subgraph TRAINING["4. Two-Stage Transfer Learning Protocol"]
        AUG_OPS --> STAGE_1["Stage 1: Linear Warmup (Epochs 1-3)<br/>• ConvNeXt Backbone Frozen (requires_grad = False)<br/>• AdamW Optimizer on Head (LR = 1e-3, Weight Decay = 1e-2)<br/>• Asymmetric Loss Supervision"]:::train
        STAGE_1 --> STAGE_2["Stage 2: Differential Fine-Tuning (Epochs 4-20)<br/>• Full Backbone Unfrozen<br/>• Head LR = 3e-4, Backbone LR = 3e-5 (10× Differential)<br/>• Cosine Annealing Learning Rate Decay<br/>• Mixed Precision (FP16 PyTorch AMP)"]:::train
    end

    subgraph CALIBRATION["5. Validation-Isolated Threshold Calibration"]
        VAL_SET --> VAL_INFER["Validation Inference Sweep"]:::eval
        STAGE_2 --> VAL_INFER
        VAL_INFER --> GRID_SEARCH["F1 & Youden's J Grid Optimization<br/>Sweep τ ∈ [0.10, 0.90], Step Δ=0.02<br/>Optimize Precision-Recall Tradeoff per Class"]:::eval
        GRID_SEARCH --> THRESH_JSON["Calibrated Decision Vector (checkpoints/thresholds.json)<br/>[N: 0.55, D: 0.77, G: 0.41, C: 0.79, A: 0.47, H: 0.51]"]:::eval
    end

    subgraph EVALUATION["6. Unbiased Held-Out Test Evaluation"]
        TEST_SET --> FINAL_TEST["Zero-Leakage Test Evaluation"]:::eval
        THRESH_JSON --> FINAL_TEST
        STAGE_2 --> FINAL_TEST
        FINAL_TEST --> METRICS["Held-Out Test Results (N=200)<br/>• Macro ROC-AUC: 0.882<br/>• Macro PR-AUC: 0.681<br/>• Cataract ROC-AUC: 0.963 (F1: 0.807)<br/>• Glaucoma ROC-AUC: 0.949 (F1: 0.676)<br/>• Diabetes ROC-AUC: 0.824 (F1: 0.557)"]:::eval
    end
```

### Research Paper Caption
> **Figure 4: Data Curation, Augmentation, and Two-Stage Transfer Learning Pipeline.** Methodological schema detailing ODIR-5K dataset curation, SHA-256 hash-isolated train/validation/test splitting, retinal-safe geometric and photometric augmentations, two-stage fine-tuning (linear warmup followed by 10× differential learning rate cosine decay), and validation-isolated decision threshold calibration evaluated on 200 held-out clinical test cases.

---

## Figure 5: Cryptographic EHR Digital Signature & Verification Sequence Diagram

### Mermaid Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Clinician as Attending Ophthalmologist
    participant Frontend as Clinical Review Workbench (UI)
    participant Gateway as FastAPI Gateway & Router
    participant Inference as PyTorch ConvNeXt & Grad-CAM
    participant Database as Neon PostgreSQL / SQLite
    participant PDF as ISO 13485 Report Engine

    Clinician->>Frontend: Selects Pending Screening Case (SCR-20261019-XXXX)
    Frontend->>Gateway: GET /api/screenings/{screening_id}
    Gateway->>Database: Query screening record, quality metrics, predictions
    Database-->>Gateway: Return Clinical Screening Metadata
    Gateway-->>Frontend: Render Dual-Pane Fundus Photograph & Grad-CAM Heatmap

    Clinician->>Frontend: Inspects Feature Activations & Places Retinal Annotations
    Clinician->>Frontend: Enters Clinical Assessment & Follow-Up Plan
    Clinician->>Frontend: Clicks "Approve & Electronically Sign Report"

    Note over Frontend,Gateway: Payload: { decision, notes, reviewer_name, annotations }
    Frontend->>Gateway: PUT /api/screenings/{screening_id}/review

    Gateway->>Gateway: Compute Cryptographic SHA-256 Signature Hash:<br/>Hash = SHA-256(screening_id + clinician_id + decision + timestamp)
    Note over Gateway: Generates Stamp: #OCC-SIG-6262-XXXX

    Gateway->>Database: UPDATE screenings SET status='COMPLETED', review_decision='AGREED',<br/>digital_signature_hash='#OCC-SIG-xxxx', reviewed_at=NOW()
    Database-->>Gateway: Transaction Committed & Confirmed

    Gateway-->>Frontend: HTTP 200 OK: { success: true, digital_signature_hash, review }
    Frontend->>Frontend: Update UI: Display Cryptographic Stamp, Verification Hash Pill,<br/>and Lock Attending Management Notes

    Clinician->>Frontend: Clicks "View Certified Diagnostic Report"
    Frontend->>PDF: Generate Official SaMD Diagnostic PDF
    PDF-->>Clinician: Certified Diagnostic Report PDF with Official Accreditation Stamp
```

### Research Paper Caption
> **Figure 5: Cryptographic Digital Signature and Audit Verification Sequence.** End-to-end interaction sequence showing ophthalmologist case selection, dual-pane feature inspection, clinical note entry, electronic sign-off transaction, automated SHA-256 digital signature hash generation, dual-engine ledger commitment, and certified diagnostic report rendering.

---

## LaTeX Integration Guide for Research Papers

To insert these diagrams into your LaTeX document (Overleaf, TeXShop, VS Code LaTeX Workshop):

### Option A: Using the `mermaid` LaTeX Package
Add this to your LaTeX preamble:
```latex
\usepackage{mermaid}
```
And wrap the diagram code in:
```latex
\begin{figure}[htbp]
  \centering
  \begin{mermaid}
    %% Paste Mermaid syntax here
  \end{mermaid}
  \caption{Multi-Tier Clinical System Architecture of the Occulus AI Retinal Screening Platform.}
  \label{fig:system_architecture}
\end{figure}
```

### Option B: Exporting to High-Resolution PDF/PNG (Recommended for IEEE/Springer)
1. Open the [Mermaid Live Editor](https://mermaid.live).
2. Paste any of the diagram blocks above.
3. Click **Actions** $\to$ **Download SVG** or **Download PDF** (vector format ensures infinite resolution with zero pixelation).
4. Include in LaTeX:
```latex
\begin{figure}[htbp]
  \centering
  \includegraphics[width=\linewidth]{figures/fig1_system_architecture.pdf}
  \caption{Multi-Tier Clinical System Architecture of the Occulus AI Retinal Screening Platform.}
  \label{fig:system_architecture}
\end{figure}
```
