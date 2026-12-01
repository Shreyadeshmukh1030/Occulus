import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, ArrowStyle

os.makedirs('docs/figures', exist_ok=True)

# Set high-DPI and professional publication styling
plt.rcParams['font.family'] = 'sans-serif'
plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']
plt.rcParams['mathtext.fontset'] = 'dejavusans'

fig = plt.figure(figsize=(22, 11), dpi=300)
ax = fig.add_subplot(111)
ax.set_xlim(0, 22)
ax.set_ylim(0, 11)
ax.axis('off')

# Background
fig.patch.set_facecolor('#FFFFFF')
ax.set_facecolor('#FFFFFF')

# Palette
C_PRIMARY = '#3E2ED1'      # Royal purple-blue
C_ACCENT = '#6154D9'       # Sky accent
C_NAVY = '#110D3B'         # Deep navy text/headers
C_BORDER = '#CBD5E1'       # Subtle border
C_LIGHT_BG = '#F8FAFC'     # Stage box bg
C_CARD_BG = '#FFFFFF'      # Sub-card bg
C_GREEN = '#059669'        # Normal / Success
C_AMBER = '#D97706'        # Warning / Quality
C_RED = '#DC2626'          # Urgent / Pathology
C_PURPLE = '#7C3AED'       # Model / Feature
C_TEXT = '#1E293B'         # Primary body text
C_MUTED = '#64748B'        # Muted text

# Title & Metadata Header
ax.text(11, 10.5, "OCCULUS: Intelligent Retinal Disease Screening & Explainable AI Architecture",
        ha='center', va='center', fontsize=18, fontweight='bold', color=C_NAVY)
ax.text(11, 10.15, "End-to-End Deep Learning Methodology: Preprocessing, Multi-Label ConvNeXt-Tiny, Asymmetric Loss, Grad-CAM & Clinical Decision Support",
        ha='center', va='center', fontsize=11, fontstyle='italic', color=C_MUTED)

def draw_stage_box(ax, x, y, w, h, stage_num, title, subtitle, color):
    # Main stage outer container
    outer = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.08,rounding_size=0.25",
                           ec=color, fc='#FAFBFC', lw=2, alpha=0.95, zorder=1)
    ax.add_patch(outer)
    
    # Stage header bar
    header_box = FancyBboxPatch((x, y + h - 0.7), w, 0.7, boxstyle="round,pad=0.04,rounding_size=0.15",
                                ec=color, fc=color, lw=1, zorder=2)
    ax.add_patch(header_box)
    
    # Stage title text
    ax.text(x + w/2, y + h - 0.28, f"STAGE {stage_num}: {title.upper()}",
            ha='center', va='center', fontsize=10.5, fontweight='bold', color='#FFFFFF', zorder=3)
    ax.text(x + w/2, y + h - 0.52, subtitle,
            ha='center', va='center', fontsize=8, fontstyle='italic', color='#E2E8F0', zorder=3)

def draw_card(ax, x, y, w, h, title, items, border_color='#E2E8F0', bg_color='#FFFFFF', badge=None, badge_col=C_PRIMARY):
    card = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.05,rounding_size=0.15",
                          ec=border_color, fc=bg_color, lw=1.2, zorder=3)
    ax.add_patch(card)
    
    # Card Header
    ax.text(x + 0.15, y + h - 0.25, title, fontsize=9, fontweight='bold', color=C_NAVY, va='center', zorder=4)
    if badge:
        bb = FancyBboxPatch((x + w - 1.25, y + h - 0.38), 1.1, 0.26, boxstyle="round,pad=0.02,rounding_size=0.08",
                            ec=badge_col, fc=badge_col, lw=0.5, zorder=4)
        ax.add_patch(bb)
        ax.text(x + w - 0.7, y + h - 0.25, badge, fontsize=6.8, fontweight='bold', color='#FFFFFF', ha='center', va='center', zorder=5)
        
    # Card items
    curr_y = y + h - 0.55
    for item in items:
        ax.text(x + 0.15, curr_y, item, fontsize=7.6, color=C_TEXT, va='center', zorder=4)
        curr_y -= 0.28

def draw_connector(ax, x1, y1, x2, y2, label=None):
    arrow = patches.FancyArrowPatch((x1, y1), (x2, y2),
                                    arrowstyle='-|>',
                                    mutation_scale=15,
                                    lw=2, color=C_PRIMARY, zorder=10)
    ax.add_patch(arrow)
    if label:
        mid_x = (x1 + x2) / 2
        mid_y = (y1 + y2) / 2 + 0.15
        ax.text(mid_x, mid_y, label, ha='center', va='bottom', fontsize=7.5, fontweight='bold', color=C_ACCENT, zorder=11,
                bbox=dict(boxstyle="round,pad=0.15", fc='#FFFFFF', ec=C_ACCENT, lw=0.8))

# =========================================================================
# 5 HORIZONTAL STAGES
# =========================================================================
sw = 3.9   # Stage width
sh = 8.8   # Stage height
sy = 0.6   # Base Y position
spacing = 0.45

# ----------------- STAGE 1: INGESTION & PREPROCESSING -----------------
s1_x = 0.5
draw_stage_box(ax, s1_x, sy, sw, sh, 1, "Data Acquisition & QC", "Image Ingestion & Standardization", C_PRIMARY)

# Card 1.1: Image Acquisition
draw_card(ax, s1_x + 0.2, sy + 6.3, sw - 0.4, 1.6, "1.1 Fundus Input (CFP)", [
    r"$\bullet$ Color Fundus Photography (CFP)",
    r"$\bullet$ Source: ODIR-5K & Multi-Center Manifests",
    r"$\bullet$ 5,452 images (3,817 train / 818 val / 817 test)",
    r"$\bullet$ Dual eye acquisitions: OD (Right) & OS (Left)"
], border_color='#C9C4F2', badge="5,452 Images", badge_col=C_PRIMARY)

# Card 1.2: Heuristic QC Filter
draw_card(ax, s1_x + 0.2, sy + 3.8, sw - 0.4, 2.2, "1.2 Automated Quality Control", [
    r"$\bullet$ Heuristic Screening Quality Check",
    r"$\bullet$ Exposure & Illumination Uniformity",
    r"$\bullet$ Sharpness metric: $\mathrm{Var}(\nabla^2 I) \geq \theta_{blur}$",
    r"$\bullet$ Color balance & resolution validation",
    r"$\bullet$ Flags ungradable images $\rightarrow$ Rescan alert"
], border_color='#FDE68A', bg_color='#FFFDF7', badge="QC Gate", badge_col=C_AMBER)

# Card 1.3: Retinal Preprocessing
draw_card(ax, s1_x + 0.2, sy + 0.4, sw - 0.4, 3.1, "1.3 Retinal Standardization", [
    r"$\bullet$ Automatic FOV circular field cropping",
    r"$\bullet$ Black boundary & artifact removal",
    r"$\bullet$ CLAHE (Contrast-Limited Adaptive Hist.)",
    r"$\bullet$ Color constancy & Ben Graham filter",
    r"$\bullet$ Normalization: $\mu = [0.485, 0.456, 0.406]$",
    r"$\bullet$ Standard deviation: $\sigma = [0.229, 0.224, 0.225]$",
    r"$\bullet$ Resized resolution: $224 \times 224$ or $320 \times 320$"
], border_color='#C9C4F2', badge="224 / 320 px", badge_col=C_PRIMARY)

# Connector Stage 1 -> Stage 2
draw_connector(ax, s1_x + sw, sy + sh/2, s1_x + sw + spacing, sy + sh/2, "Standardized\nTensors")

# ----------------- STAGE 2: CONVNEXT-TINY BACKBONE -----------------
s2_x = s1_x + sw + spacing
draw_stage_box(ax, s2_x, sy, sw, sh, 2, "Feature Backbone", "Hierarchical Vision Representations", C_ACCENT)

# Card 2.1: ConvNeXt Architecture
draw_card(ax, s2_x + 0.2, sy + 5.1, sw - 0.4, 2.8, "2.1 ConvNeXt-Tiny Backbone", [
    r"$\bullet$ Pretrained ImageNet-1K Initialization",
    r"$\bullet$ Patchify Stem: $4 \times 4$ stride 4 convolution",
    r"$\bullet$ 4 Stages: $[3, 3, 9, 3]$ block config",
    r"$\bullet$ Channel dimensions: $[96, 192, 384, 768]$",
    r"$\bullet$ $7 \times 7$ Depthwise Separable Convolutions",
    r"$\bullet$ Inverted Bottleneck (expansion factor 4)",
    r"$\bullet$ GELU activations & LayerNorm stabilization"
], border_color='#C9C4F2', badge="28.6M Params", badge_col=C_ACCENT)

# Card 2.2: Dual-Stage Transfer Learning
draw_card(ax, s2_x + 0.2, sy + 2.5, sw - 0.4, 2.3, "2.2 Transfer Learning Strategy", [
    r"$\bullet$ Two-Stage Transfer Optimization:",
    r"  - Stage 1: Frozen backbone, train heads ($lr=1e-3$)",
    r"  - Stage 2: End-to-end unfreeze fine-tuning ($lr=1e-4$)",
    r"$\bullet$ Optimizer: AdamW (weight decay $\lambda = 1e-2$)",
    r"$\bullet$ Cosine Annealing learning rate schedule",
    r"$\bullet$ Early stopping with validation macro F1"
], border_color='#A69FEA', badge="Cosine Decay", badge_col=C_PURPLE)

# Card 2.3: Retinal-Safe Augmentations
draw_card(ax, s2_x + 0.2, sy + 0.4, sw - 0.4, 1.8, "2.3 Data Augmentations", [
    r"$\bullet$ Horizontal flips ($p=0.5$)",
    r"$\bullet$ Affine rotations: $\theta \in [-10^\circ, +10^\circ]$",
    r"$\bullet$ Subtle brightness, contrast & saturation jitter",
    r"$\bullet$ Weighted Random Sampling (E05 balance)"
], border_color='#CBD5E1', badge="Retinal-Safe", badge_col=C_MUTED)

# Connector Stage 2 -> Stage 3
draw_connector(ax, s2_x + sw, sy + sh/2, s2_x + sw + spacing, sy + sh/2, "768-D Deep\nEmbeddings")

# ----------------- STAGE 3: MULTI-LABEL HEAD & ASL LOSS -----------------
s3_x = s2_x + sw + spacing
draw_stage_box(ax, s3_x, sy, sw, sh, 3, "Multi-Head & Loss", "Independent Multi-Label Formulation", C_PURPLE)

# Card 3.1: Classification Head
draw_card(ax, s3_x + 0.2, sy + 5.7, sw - 0.4, 2.2, "3.1 Multi-Head Architecture", [
    r"$\bullet$ Global Average Pooling (GAP) $\rightarrow$ 768-D",
    r"$\bullet$ LayerNorm + Dropout ($p = 0.20$)",
    r"$\bullet$ Linear Projection: $\mathbf{z} = \mathbf{W}\mathbf{h} + \mathbf{b} \in \mathbb{R}^6$",
    r"$\bullet$ Independent Sigmoids: $\hat{y}_k = \sigma(z_k) \in (0, 1)$",
    r"$\bullet$ Avoids softmax class competition"
], border_color='#C9C4F2', badge="6 Logits", badge_col=C_PURPLE)

# Card 3.2: Six Target Conditions
draw_card(ax, s3_x + 0.2, sy + 3.0, sw - 0.4, 2.4, "3.2 Target Ocular Conditions", [
    r"$\bullet$ [N] Normal / Healthy Retinal Fundus",
    r"$\bullet$ [D] Diabetic Retinopathy (DR)",
    r"$\bullet$ [G] Glaucoma / Optic Neuropathy",
    r"$\bullet$ [C] Cataract (Lens Opacity)",
    r"$\bullet$ [A] Age-Related Macular Degeneration (AMD)",
    r"$\bullet$ [H] Hypertensive Retinopathy"
], border_color='#A7F3D0', bg_color='#F0FDF4', badge="6 Diseases", badge_col=C_GREEN)

# Card 3.3: Asymmetric Loss (ASL)
draw_card(ax, s3_x + 0.2, sy + 0.4, sw - 0.4, 2.3, "3.3 Asymmetric Loss (ASL)", [
    r"$\bullet$ Handles extreme positive/negative imbalance:",
    r"  $L = -y L_+ - (1-y) L_-$",
    r"$\bullet$ Asymmetric focusing factors:",
    r"  $\gamma^+ = 1$ (hard positives), $\gamma^- = 4$ (easy negatives)",
    r"$\bullet$ Probability shift margin $m = 0.05$ for hard negatives",
    r"$\bullet$ Prevents easy negatives from dominating gradient"
], border_color='#FED7AA', bg_color='#FFFBF5', badge="ASL Objective", badge_col=C_AMBER)

# Connector Stage 3 -> Stage 4
draw_connector(ax, s3_x + sw, sy + sh/2, s3_x + sw + spacing, sy + sh/2, "Sigmoid\nProbabilities")

# ----------------- STAGE 4: CALIBRATION & GRAD-CAM XAI -----------------
s4_x = s3_x + sw + spacing
draw_stage_box(ax, s4_x, sy, sw, sh, 4, "Calibration & XAI", "Confidence Tuning & Explainability", C_AMBER)

# Card 4.1: Threshold Calibration
draw_card(ax, s4_x + 0.2, sy + 5.7, sw - 0.4, 2.2, "4.1 Validation Threshold Calibration", [
    r"$\bullet$ Class-specific operating thresholds $\tau_k \in [0.10, 0.90]$",
    r"$\bullet$ Grid sweep $\Delta\tau = 0.02$ maximizing validation $F_1$",
    r"$\bullet$ Calibrated thresholds stored in thresholds.json",
    r"$\bullet$ Compensates for extreme class prior disparities",
    r"$\bullet$ Detection rule: $\hat{Y}_k = \mathbb{I}(\hat{y}_k \geq \tau_k)$"
], border_color='#FDE68A', badge=r"$\tau_k$ Tuned", badge_col=C_AMBER)

# Card 4.2: Clinical Conflict Logic
draw_card(ax, s4_x + 0.2, sy + 3.7, sw - 0.4, 1.7, "4.2 Clinical Conflict Resolution", [
    r"$\bullet$ Mutual verification rule between N and pathology:",
    r"$\bullet$ If $\exists k \in \{D, G, C, A, H\}$ with $\hat{y}_k \geq \tau_k$:",
    r"    $\rightarrow$ Suppress Normal detection in final report",
    r"$\bullet$ Prevents contradictory clinical diagnostic reports"
], border_color='#FECACA', bg_color='#FEF2F2', badge="Safety Logic", badge_col=C_RED)

# Card 4.3: Grad-CAM Explainable AI
draw_card(ax, s4_x + 0.2, sy + 0.4, sw - 0.4, 3.0, "4.3 Grad-CAM Saliency Maps", [
    r"$\bullet$ Gradient-weighted Class Activation Mapping",
    r"$\bullet$ Target Layer: Stage 4 conv $\mathrm{features}[7]$",
    r"$\bullet$ Importance weights: $\alpha_k^c = \frac{1}{Z}\sum_i\sum_j \frac{\partial y^c}{\partial A_{i,j}^k}$",
    r"$\bullet$ Heatmap: $L^c_{\mathrm{GradCAM}} = \mathrm{ReLU}\left(\sum_k \alpha_k^c A^k\right)$",
    r"$\bullet$ Jet colormap blended on original fundus",
    r"$\bullet$ Visual verification of lesions (exudates, optic cup)"
], border_color='#C9C4F2', badge="XAI Heatmap", badge_col=C_PRIMARY)

# Connector Stage 4 -> Stage 5
draw_connector(ax, s4_x + sw, sy + sh/2, s4_x + sw + spacing, sy + sh/2, "Verified Report\n+ Heatmap")

# ----------------- STAGE 5: CLINICAL SAMD DECISION SUPPORT -----------------
s5_x = s4_x + sw + spacing
draw_stage_box(ax, s5_x, sy, sw, sh, 5, "Clinical SaMD Platform", "Orchestration & Decision Support", C_GREEN)

# Card 5.1: Triage Engine
draw_card(ax, s5_x + 0.2, sy + 6.0, sw - 0.4, 1.9, "5.1 Multi-Doctor Triage Queue", [
    r"$\bullet$ SaMD Level-II Clinical Workstation",
    r"$\bullet$ Urgent Priority SLA: $< 4\mathrm{h}$ turnaround target",
    r"$\bullet$ High Priority: Same-day specialist sign-off",
    r"$\bullet$ Routine: $24\text{--}48\mathrm{h}$ archival tracking",
    r"$\bullet$ Doctor workload balancing & auto-reassignment"
], border_color='#A7F3D0', bg_color='#F0FDF4', badge="Level-II SaMD", badge_col=C_GREEN)

# Card 5.2: 3D Studio & Workbench
draw_card(ax, s5_x + 0.2, sy + 3.4, sw - 0.4, 2.3, "5.2 Ophthalmologist Workbench", [
    r"$\bullet$ Interactive 3D Retinal Bowl projection",
    r"$\bullet$ Macular & Optic Disc landmark localization",
    r"$\bullet$ Side-by-side Grad-CAM lesion inspection",
    r"$\bullet$ Digital caliper & biomarker annotation tools",
    r"$\bullet$ Clinician agreement / disagreement audit log"
], border_color='#C9C4F2', badge="3D Bowl", badge_col=C_PRIMARY)

# Card 5.3: Reporting & Referrals
draw_card(ax, s5_x + 0.2, sy + 0.4, sw - 0.4, 2.7, "5.3 Certified Reports & Referrals", [
    r"$\bullet$ Crypotographic digital signature audit trail",
    r"$\bullet$ SHA-256 verification of doctor approval",
    r"$\bullet$ Specialist Referral Engine dispatch:",
    r"  - Vitreoretinal, Glaucoma, Cornea clinics",
    r"$\bullet$ Longitudinal quarterly progression tracking",
    r"$\bullet$ Export: DICOM/JSON/CSV clinical records"
], border_color='#CBD5E1', badge="EHR Certified", badge_col=C_NAVY)

# Bottom Legend / Caption Bar
legend_box = FancyBboxPatch((0.5, 0.05), 21.0, 0.4, boxstyle="round,pad=0.03,rounding_size=0.1",
                            ec='#E2E8F0', fc='#F1F5F9', lw=1, zorder=1)
ax.add_patch(legend_box)
ax.text(11, 0.25,
        r"$\bf{Figure\ 1:}$ Complete end-to-end OCCULUS pipeline. (1) Image acquisition, heuristic quality filter, circular cropping & CLAHE. (2) ConvNeXt-Tiny hierarchical backbone with two-stage transfer learning. (3) 6-head multi-label output with Asymmetric Loss (ASL). (4) F1-calibrated thresholds $\tau_k$, clinical conflict resolution, and Grad-CAM saliency extraction. (5) Clinical SaMD triage, 3D retinal bowl visualization, digital signatures, and specialty referral routing.",
        ha='center', va='center', fontsize=7.8, color=C_NAVY, zorder=2)

plt.tight_layout()

# Save PNG and SVG
png_path = 'docs/figures/methodology_diagram.png'
svg_path = 'docs/figures/methodology_diagram.svg'
plt.savefig(png_path, dpi=300, bbox_inches='tight', facecolor='#FFFFFF')
plt.savefig(svg_path, format='svg', bbox_inches='tight', facecolor='#FFFFFF')
plt.close()

print(f"Successfully generated {png_path} and {svg_path}")
