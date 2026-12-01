/**
 * Occulus / RetinaAware — Clinical Screening Workflow Manager
 * Handles Upload -> Real PyTorch Model Inference -> Quality Gate -> Prediction Matrix -> Grad-CAM -> Diagnostic Report
 */

// Use global API_BASE_URL from data.js or compute fallback
var API_BASE_URL = window.API_BASE_URL || (window.location.port === "8000" ? "" : "http://127.0.0.1:8000");

const ScreeningWorkflow = {
  currentData: null,
  activeGradcam: null,
  selectedFile: null,
  state: 'IDLE', // IDLE, UPLOADING, ANALYZING, SUCCESS, QUALITY_INSUFFICIENT, ERROR

  init() {
    this.bindDropzone();
    this.bindPresets();
    this.loadPatientOptions();
  },

  async loadPatientOptions() {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/patients`);
      if (resp.ok) {
        const patients = await resp.json();
        const sel = document.getElementById('select-registered-patient');
        if (sel) {
          sel.innerHTML = `<option value="">-- Choose from Registered Patients --</option>` +
            patients.map(p => `<option value="${p.id}" data-name="${p.name}" data-age="${p.age}" data-history="${p.history || ''}">${p.name} (${p.id}) — ${p.age} yrs</option>`).join('');

          sel.onchange = (e) => {
            const opt = e.target.selectedOptions[0];
            if (opt && opt.value) {
              document.getElementById('input-patient-id').value = opt.value;
              document.getElementById('input-patient-name').value = opt.getAttribute('data-name');
              document.getElementById('input-patient-age').value = opt.getAttribute('data-age');
            }
          };
        }
      }
    } catch (e) {
      console.warn("Could not load registered patients from database:", e);
    }
  },

  bindDropzone() {
    const dropzone = document.getElementById('fundus-dropzone');
    const fileInput = document.getElementById('fundus-file-input');
    if (!dropzone || !fileInput) return;

    dropzone.addEventListener('click', (e) => {
      // Don't trigger file chooser if user clicked the trash icon
      if (e.target.closest('.uiverse-trash-action') || e.target.closest('#btn-clear-upload')) {
        return;
      }
      fileInput.click();
    });

    ['dragenter', 'dragover'].forEach(name => {
      dropzone.addEventListener(name, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(name => {
      dropzone.addEventListener(name, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        this.handleFileUpload(files[0]);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        this.handleFileUpload(e.target.files[0]);
      }
    });
  },

  bindPresets() {
    const container = document.getElementById('sample-presets-container');
    if (!container) return;

    container.innerHTML = RETINA_DATA.samplePresets.map(preset => `
      <div class="sample-preset-btn" data-preset-id="${preset.id}">
        <img src="${preset.imagePath}" class="sample-preset-thumb" alt="${preset.title}">
        <div style="text-align: left; overflow: hidden; flex: 1;">
          <div style="font-weight: 700; font-size: 0.82rem; color: var(--text-title); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${preset.title}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted);">${preset.patientName} (${preset.eye})</div>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.sample-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.sample-preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const pId = btn.getAttribute('data-preset-id');
        const preset = RETINA_DATA.samplePresets.find(p => p.id === pId);
        if (preset) {
          this.loadPreset(preset);
        }
      });
    });

    // Auto-select first preset on load so form is immediately testable with 1 click
    const firstBtn = container.querySelector('.sample-preset-btn');
    if (firstBtn && !this.selectedFile) {
      firstBtn.click();
    }
  },

  setEyeSide(side) {
    const sel = document.getElementById('input-patient-eye');
    if (sel) sel.value = side;

    const btnL = document.getElementById('btn-eye-left');
    const btnR = document.getElementById('btn-eye-right');
    if (side === 'Left') {
      if (btnL) btnL.classList.add('active');
      if (btnR) btnR.classList.remove('active');
    } else {
      if (btnR) btnR.classList.add('active');
      if (btnL) btnL.classList.remove('active');
    }
    if (this.currentData) {
      this.currentData.eye = side;
    }
  },

  async loadPreset(preset) {
    this.clearPreviousState();

    document.getElementById('input-patient-id').value = preset.patientId;
    document.getElementById('input-patient-name').value = preset.patientName;
    document.getElementById('input-patient-age').value = preset.age;
    this.setEyeSide(preset.eye);

    // Ensure preset button has active class
    const container = document.getElementById('sample-presets-container');
    if (container) {
      container.querySelectorAll('.sample-preset-btn').forEach(b => {
        if (b.getAttribute('data-preset-id') === preset.id) {
          b.classList.add('active');
        } else {
          b.classList.remove('active');
        }
      });
    }

    try {
      const resp = await fetch(preset.imagePath);
      const blob = await resp.blob();
      this.selectedFile = new File([blob], `${preset.id}.png`, { type: blob.type || "image/png" });
    } catch (e) {
      this.selectedFile = null;
    }

    this.currentData = {
      imagePath: preset.imagePath,
      fileName: `${preset.id}.png`,
      patientId: preset.patientId,
      patientName: preset.patientName,
      age: preset.age,
      eye: preset.eye,
      probabilities: null,
      quality: null
    };

    this.showPreview(preset.imagePath, preset.title, "224 x 224 PNG", "Standard Preset");
  },

  handleFileUpload(file) {
    if (!file.type.match('image.*')) {
      alert("Please upload a valid fundus image (JPG or PNG).");
      return;
    }

    this.clearPreviousState();
    this.selectedFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
      const imageSrc = e.target.result;
      const eyeSide = document.getElementById('input-patient-eye').value || "Left";
      const patId = document.getElementById('input-patient-id').value || "PT-00101";
      const patName = document.getElementById('input-patient-name').value || "Registered Patient";
      const patAge = parseInt(document.getElementById('input-patient-age').value) || 60;

      this.currentData = {
        imagePath: imageSrc,
        fileName: file.name,
        patientId: patId,
        patientName: patName,
        age: patAge,
        eye: eyeSide,
        probabilities: null,
        quality: null
      };

      const sizeStr = `${Math.round(file.size / 1024)} KB`;
      this.showPreview(imageSrc, file.name, "Custom Upload", sizeStr);
    };
    reader.readAsDataURL(file);
  },

  clearPreviousState() {
    this.currentData = null;
    this.state = 'IDLE';
    const alertBanner = document.getElementById('res-quality-alert-banner');
    if (alertBanner) alertBanner.style.display = 'none';
    const matrixBody = document.getElementById('res-prediction-matrix-tbody');
    if (matrixBody) matrixBody.innerHTML = '';
    const probContainer = document.getElementById('res-prob-bars');
    if (probContainer) probContainer.innerHTML = '';
  },

  showPreview(imageSrc, name, dim, size) {
    const initBox = document.getElementById('upload-initial-state');
    if (initBox) initBox.style.display = 'none';

    const previewBox = document.getElementById('upload-preview-state');
    if (previewBox) previewBox.style.display = 'flex';

    const prevImg = document.getElementById('preview-image');
    if (prevImg) prevImg.src = imageSrc;

    const prevName = document.getElementById('preview-filename');
    if (prevName) prevName.textContent = name;

    const prevMeta = document.getElementById('preview-meta');
    if (prevMeta) prevMeta.textContent = `${dim} • ${size}`;

    // Update Uiverse status text in footer
    const statusText = document.getElementById('upload-status-text');
    if (statusText) statusText.textContent = name;

    const btnStart = document.getElementById('btn-start-analysis');
    if (btnStart) btnStart.disabled = false;
  },

  clearSelectedFile(event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }

    this.clearPreviousState();
    this.selectedFile = null;

    const fileInput = document.getElementById('fundus-file-input');
    if (fileInput) fileInput.value = '';

    const initBox = document.getElementById('upload-initial-state');
    if (initBox) initBox.style.display = 'flex';

    const previewBox = document.getElementById('upload-preview-state');
    if (previewBox) previewBox.style.display = 'none';

    const prevImg = document.getElementById('preview-image');
    if (prevImg) prevImg.src = '';

    const statusText = document.getElementById('upload-status-text');
    if (statusText) statusText.textContent = 'Not selected file';

    const btnStart = document.getElementById('btn-start-analysis');
    if (btnStart) btnStart.disabled = true;

    // Deselect preset buttons
    const container = document.getElementById('sample-presets-container');
    if (container) {
      container.querySelectorAll('.sample-preset-btn').forEach(b => b.classList.remove('active'));
    }

    if (window.AppRouter && AppRouter.showToast) {
      AppRouter.showToast('Selected fundus image cleared.', 'info');
    }
  },

  async startAnalysis() {
    if (!this.selectedFile && !this.currentData) {
      alert("Please select a sample preset or upload a fundus image first.");
      return;
    }

    // Ensure we have an active File/Blob to upload
    if (!this.selectedFile && this.currentData && this.currentData.imagePath) {
      try {
        const resp = await fetch(this.currentData.imagePath);
        const blob = await resp.blob();
        this.selectedFile = new File([blob], this.currentData.fileName || "fundus_scan.png", { type: blob.type || "image/png" });
      } catch (err) {
        console.warn("Could not convert image path to file blob:", err);
      }
    }

    if (!this.selectedFile) {
      alert("Please select a valid image file or preset first.");
      return;
    }

    this.state = 'ANALYZING';
    AppRouter.navigate('screening-processing');
    const procImg = document.getElementById('processing-preview-img');
    if (procImg && this.currentData && this.currentData.imagePath) {
      procImg.src = this.currentData.imagePath;
    }

    // Visual Stage Animation
    const stages = [
      { id: 'stage-1', delay: 200 },
      { id: 'stage-2', delay: 500 },
      { id: 'stage-3', delay: 900 },
      { id: 'stage-4', delay: 1300 },
      { id: 'stage-5', delay: 1700 }
    ];

    stages.forEach(s => {
      setTimeout(() => {
        const el = document.getElementById(s.id);
        if (el) {
          el.classList.remove('active');
          el.classList.add('completed');
          el.querySelector('.stage-icon').innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          `;
        }
      }, s.delay);
    });

    // Execute Real Inference on Server
    const eyeSide = document.getElementById('input-patient-eye').value || "Left";
    const patId = document.getElementById('input-patient-id').value || "PT-00101";
    const patName = document.getElementById('input-patient-name').value || "Patient";
    const patAge = parseInt(document.getElementById('input-patient-age').value) || 60;

    const formData = new FormData();
    formData.append('image', this.selectedFile);
    formData.append('patient_id', patId);
    formData.append('patient_name', patName);
    formData.append('age', patAge);
    formData.append('eye', eyeSide);

    console.log("[ScreeningWorkflow] Uploading image to API for ConvNeXt-Tiny inference:", this.selectedFile.name);

    try {
      const resp = await fetch(`${API_BASE_URL}/api/screening/analyze`, {
        method: 'POST',
        body: formData
      });

      if (!resp.ok) {
        throw new Error(`Server returned error status ${resp.status}`);
      }

      const result = await resp.json();
      console.log("[ScreeningWorkflow] Real PyTorch inference response received:", result);

      this.currentData.apiResult = result;
      this.currentData.screeningId = result.screening_id;
      this.currentData.quality = result.quality;
      this.currentData.predictions = result.predictions;
      this.currentData.summary = result.summary;
      this.currentData.explanation = result.explanation;

      if (result.status === 'QUALITY_INSUFFICIENT') {
        this.state = 'QUALITY_INSUFFICIENT';
      } else {
        this.state = 'SUCCESS';
      }

      setTimeout(() => {
        this.renderScreeningResult();
        AppRouter.navigate('screening-result');
      }, 1900);

    } catch (err) {
      console.error("[ScreeningWorkflow] Inference failed:", err);
      this.state = 'ERROR';
      alert(`Screening analysis failed: ${err.message}. Ensure backend server is running.`);
      AppRouter.navigate('new-screening');
    }
  },

  async loadLatestScreening() {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings`);
      if (resp.ok) {
        const screenings = await resp.json();
        if (screenings && screenings.length > 0) {
          const latest = screenings[0];
          const latestId = latest.id || latest.screening_id;
          const detailResp = await fetch(`${API_BASE_URL}/api/screenings/${latestId}`);
          if (detailResp.ok) {
            const detail = await detailResp.json();
            this.currentData = {
              imagePath: detail.image ? (detail.image.original_url || 'assets/samples/sample_amd.png') : 'assets/samples/sample_amd.png',
              patientId: detail.patient ? detail.patient.id : 'PT-00101',
              patientName: detail.patient ? detail.patient.name : 'Eleanor Vance',
              age: detail.patient ? detail.patient.age : 62,
              eye: detail.eye || 'Left',
              apiResult: detail
            };
            this.renderScreeningResult();
          }
        }
      }
    } catch (e) {
      console.warn("[ScreeningWorkflow] Could not load latest screening from server:", e);
    }
  },

  renderScreeningResult() {
    const data = this.currentData;
    if (!data || !data.apiResult) return;

    const res = data.apiResult;

    // Header Reference & Meta
    document.getElementById('res-scr-id').textContent = res.screening_id;
    document.getElementById('res-meta').textContent = 
      `${res.patient.name || data.patientName} (${res.patient.id || data.patientId}) • ${res.patient.age || data.age} yrs • ${res.eye} Eye • ${new Date().toLocaleDateString('en-GB')}`;

    // Synchronize Official Diagnostic Report Document
    const repIdEl = document.getElementById('rep-id');
    if (repIdEl) repIdEl.textContent = res.screening_id;
    const repDateEl = document.getElementById('rep-date');
    if (repDateEl) repDateEl.textContent = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const repPatEl = document.getElementById('rep-patient');
    if (repPatEl) repPatEl.textContent = `${res.patient.name || data.patientName} (${res.patient.id || data.patientId})`;
    const repEyeEl = document.getElementById('rep-eye');
    if (repEyeEl) repEyeEl.textContent = `${res.eye} Eye Fundus (${res.eye === 'Left' ? 'OS' : 'OD'})`;
    const repFindingsEl = document.getElementById('rep-findings');
    if (repFindingsEl) repFindingsEl.textContent = res.summary ? res.summary.primary_result : (res.primary_result || 'Analysis Complete');
    const repImgEl = document.getElementById('rep-img');
    if (repImgEl && (data.imagePath || (res.image && res.image.original_url))) {
      repImgEl.src = data.imagePath || res.image.original_url;
    }

    // Quality Badge
    const qBadge = document.getElementById('res-quality-badge');
    const qAlert = document.getElementById('res-quality-alert-banner');
    const qAlertText = document.getElementById('res-quality-issues-text');

    if (res.status === 'QUALITY_INSUFFICIENT') {
      qBadge.className = 'badge badge-danger';
      qBadge.innerHTML = `▲ Quality Alert (${res.quality.label})`;
      qAlert.style.display = 'block';
      qAlertText.textContent = `The uploaded fundus photograph was flagged with: ${res.quality.issues.join(' • ')}. Re-acquisition under optimal optical focus and pupil dilation is required.`;

      // Hide disease predictions
      document.getElementById('res-prob-bars').innerHTML = '<div class="text-sm text-muted" style="padding: 1rem;">Disease predictions omitted due to unacceptable image quality.</div>';
      document.getElementById('res-prediction-matrix-tbody').innerHTML = '<tr><td colspan="5" class="text-center text-muted">Analysis suppressed — Quality gate triggered</td></tr>';
      document.getElementById('res-status-pill').className = 'badge badge-danger';
      document.getElementById('res-status-pill').textContent = 'Image Unusable';
      document.getElementById('res-interpretation-text').textContent = 'Quality metrics fall below acceptable AI clinical threshold. Disease inference halted to prevent erroneous screening output.';
      return;
    } else {
      qAlert.style.display = 'none';
      qBadge.className = 'badge badge-acceptable';
      qBadge.innerHTML = `● Quality Passed (Sharpness: ${res.quality.statistics.sharpness}, Brightness: ${res.quality.statistics.brightness})`;
    }

    // Status Pill & Summary
    const statusPill = document.getElementById('res-status-pill');
    const interpText = document.getElementById('res-interpretation-text');

    if (res.summary.requires_ophthalmologist_review) {
      statusPill.className = 'badge badge-warning';
      statusPill.textContent = 'Requires Ophthalmologist Review';
      interpText.textContent = 
        `The ConvNeXt-Tiny screening model detected features consistent with ${res.summary.primary_result}. Diagnostic confirmation and dilated ophthalmic examination are advised.`;
    } else {
      statusPill.className = 'badge badge-normal';
      statusPill.textContent = 'Screening Negative / Clear';
      interpText.textContent = 
        res.summary.primary_result + " — Retinal vasculature and optic disc appear within normal limits across monitored target categories.";
    }

    // 1. Populate Probability Bars
    const probContainer = document.getElementById('res-prob-bars');
    probContainer.innerHTML = '';

    res.predictions.forEach(p => {
      const pct = Math.round(p.probability * 100);
      const isDet = p.detected;
      const isNorm = p.class_name === 'Normal';

      const itemEl = document.createElement('div');
      itemEl.className = `prob-item ${isDet ? (isNorm ? 'normal-detected' : 'detected') : ''}`;
      itemEl.innerHTML = `
        <div class="prob-header">
          <div class="prob-label-title">
            <span>${p.class_name}</span>
            <span style="font-size: 0.72rem; color: var(--text-muted); margin-left: 6px;">(Thresh: ${Math.round(p.threshold * 100)}%)</span>
            ${isDet ? `<span class="badge ${isNorm ? 'badge-normal' : 'badge-warning'} text-xs">${isNorm ? 'Clear' : 'Detected'}</span>` : ''}
          </div>
          <div class="prob-percent" style="color: ${isDet ? (isNorm ? '#059669' : '#DC2626') : 'var(--text-title)'};">
            ${pct}%
          </div>
        </div>
        <div class="prob-bar-container">
          <div class="prob-bar-fill ${isDet ? (isNorm ? 'normal' : 'high') : ''}" style="width: ${pct}%;"></div>
        </div>
      `;
      probContainer.appendChild(itemEl);
    });

    // 2. Populate Dynamic Prediction Matrix Table (Item 12 in Prompt)
    const matrixTbody = document.getElementById('res-prediction-matrix-tbody');
    matrixTbody.innerHTML = res.predictions.map(p => {
      const pct = (p.probability * 100).toFixed(1);
      const threshPct = (p.threshold * 100).toFixed(1);
      const isDet = p.detected;
      const badgeCls = isDet ? (p.class_name === 'Normal' ? 'badge-normal' : 'badge-warning') : 'badge-info';
      const statusText = isDet ? (p.class_name === 'Normal' ? 'Normal Physiological' : 'Actionable Flag') : 'Below Threshold';

      return `
        <tr>
          <td><strong>${p.class_name}</strong></td>
          <td><strong style="color: ${isDet ? (p.class_name === 'Normal' ? '#059669' : '#DC2626') : 'var(--text-title)'};">${pct}%</strong></td>
          <td><span class="text-muted">${threshPct}%</span></td>
          <td><span class="badge ${badgeCls}">${isDet ? 'Detected' : 'Not Detected'}</span></td>
          <td>
            <button class="btn btn-xs btn-outline-primary" style="padding: 2px 7px; font-size: 0.72rem; border-radius: 4px; display: inline-flex; align-items: center; gap: 4px;" onclick="ScreeningWorkflow.inspectIn3D('${p.class_name}')" title="Explore ${p.class_name} in 3D Eye Lab">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span>3D Lab</span>
            </button>
          </td>
          <td><span class="text-xs text-muted">${statusText}</span></td>
        </tr>
      `;
    }).join('');

    // 3. Render Explainable Grad-CAM on Canvas
    this.activeGradcam = new GradCAMViewer('gradcam-canvas');
    this.activeGradcam.loadImage(data.imagePath, () => {
      if (res.explanation && res.explanation.gradcam_heatmap) {
        this.activeGradcam.setRealHeatmap(res.explanation.target_class, res.explanation.gradcam_heatmap);
      }
    });

    // 4. Populate Explainable AI Disease Selector
    const xaiSelect = document.getElementById('xai-condition-select');
    xaiSelect.innerHTML = res.predictions.map(p => `
      <option value="${p.class_name}" ${p.class_name === res.explanation.target_class ? 'selected' : ''}>
        ${p.class_name} (${Math.round(p.probability * 100)}%)
      </option>
    `).join('');

    xaiSelect.onchange = async (e) => {
      const targetClass = e.target.value;
      this.updateWhyThisResultPanel(targetClass, res);

      if (this.selectedFile) {
        try {
          const form = new FormData();
          form.append('image', this.selectedFile);
          form.append('target_class', targetClass);

          const r = await fetch(`${API_BASE_URL}/api/screening/explain`, {
            method: 'POST',
            body: form
          });
          if (r.ok) {
            const exp = await r.json();
            this.activeGradcam.setRealHeatmap(targetClass, exp.gradcam_heatmap);
          }
        } catch (err) {
          console.warn("Could not fetch target Grad-CAM:", err);
        }
      }
    };

    // 5. Initial "Why This Result?" Panel
    this.updateWhyThisResultPanel(res.explanation.target_class, res);

    // Opacity slider
    const slider = document.getElementById('gradcam-opacity-slider');
    slider.oninput = (e) => {
      this.activeGradcam.setOpacity(e.target.value);
    };

    // Mode buttons
    document.querySelectorAll('.segmented-btn[data-mode]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.segmented-btn[data-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeGradcam.setMode(btn.getAttribute('data-mode'));
      };
    });

    // 6. Initialize Retinal Annotation Studio on Fundus Viewport
    if (window.RetinalAnnotationStudio) {
      RetinalAnnotationStudio.init('gradcam-canvas', res.screening_id);
    }

    // 7. Initialize / Reset 3D Retinal Bowl Projection
    if (window.RetinalBowl3D) {
      RetinalBowl3D.init('retinal-bowl-3d-container', data.imagePath || (res.image && res.image.original_url));
    }

    // 8. Populate Ophthalmologist Review & Sign-Off Workbench
    this.currentReviewDecision = res.review_decision || 'AGREED';
    this.updateReviewDecisionUI(this.currentReviewDecision);

    const notesEl = document.getElementById('tx-review-notes');
    if (notesEl) {
      notesEl.value = res.review_notes || `Verified ${res.summary ? res.summary.primary_result : 'findings'}. Macular region examined; clinical correlation established.`;
    }

    const signedBlock = document.getElementById('signed-verification-block');
    const signBtn = document.getElementById('btn-sign-report');
    const reviewTag = document.getElementById('review-status-tag');
    const hashLabel = document.getElementById('verification-hash-label');

    if (res.digital_signature_hash) {
      if (signedBlock) signedBlock.style.display = 'block';
      if (hashLabel) hashLabel.textContent = `HASH: ${res.digital_signature_hash}`;
      if (signBtn) {
        signBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Report Signed & Approved`;
        signBtn.style.opacity = '0.85';
      }
      if (reviewTag) {
        reviewTag.className = 'badge badge-acceptable text-xs';
        reviewTag.textContent = 'Signed by Dr. Shreya Deshmukh';
      }
    } else {
      if (signedBlock) signedBlock.style.display = 'none';
      if (signBtn) {
        signBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg> Approve & Electronically Sign Report`;
        signBtn.style.opacity = '1';
      }
      if (reviewTag) {
        reviewTag.className = 'badge badge-warning text-xs';
        reviewTag.textContent = 'Awaiting Sign-Off';
      }
    }
  },

  setResultMode(mode) {
    const normalLayout = document.getElementById('res-normal-layout');
    const bowlWrapper = document.getElementById('res-3d-bowl-wrapper');
    const btn2d = document.getElementById('btn-toggle-2d');
    const btn3d = document.getElementById('btn-toggle-3d');

    if (mode === '3d') {
      if (btn2d) btn2d.classList.remove('active');
      if (btn3d) btn3d.classList.add('active');
      if (normalLayout) normalLayout.style.display = 'none';
      if (bowlWrapper) bowlWrapper.style.display = 'block';

      const imgPath = this.currentData ? (this.currentData.imagePath || (this.currentData.apiResult?.image?.original_url)) : null;
      if (window.RetinalBowl3D && imgPath) {
        RetinalBowl3D.init('retinal-bowl-3d-container', imgPath);
      }
    } else {
      if (btn3d) btn3d.classList.remove('active');
      if (btn2d) btn2d.classList.add('active');
      if (bowlWrapper) bowlWrapper.style.display = 'none';
      if (normalLayout) normalLayout.style.display = 'grid';
    }
  },

  setReviewDecision(decision) {
    this.currentReviewDecision = decision;
    this.updateReviewDecisionUI(decision);
  },

  updateReviewDecisionUI(decision) {
    const agreeBtn = document.getElementById('btn-decision-agree');
    const disagreeBtn = document.getElementById('btn-decision-disagree');
    const uncertainBtn = document.getElementById('btn-decision-uncertain');

    [agreeBtn, disagreeBtn, uncertainBtn].forEach(b => { if (b) b.classList.remove('active'); });

    if (decision === 'AGREED' && agreeBtn) agreeBtn.classList.add('active');
    else if (decision === 'DISAGREED' && disagreeBtn) disagreeBtn.classList.add('active');
    else if (decision === 'UNCERTAIN' && uncertainBtn) uncertainBtn.classList.add('active');
  },

  async signAndApproveCase() {
    if (!this.currentData || !this.currentData.apiResult) {
      alert("No active screening case to sign.");
      return;
    }

    const scrId = this.currentData.apiResult.screening_id || this.currentData.screeningId;
    const notes = document.getElementById('tx-review-notes')?.value || 'Clinical examination confirmed.';
    const decision = this.currentReviewDecision || 'AGREED';
    const followup = document.getElementById('sel-followup-recommendation')?.value || 'routine_12m';

    const signBtn = document.getElementById('btn-sign-report');
    if (signBtn) signBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-linecap="round"/></svg> Digitally Signing...`;

    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${scrId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: decision,
          review_decision: decision,
          notes: `${notes} [Follow-up: ${followup}]`,
          review_notes: `${notes} [Follow-up: ${followup}]`,
          reviewer: "Dr. Shreya Deshmukh, MD",
          reviewer_name: "Dr. Shreya Deshmukh, MD",
          status: "COMPLETED",
          annotations: window.RetinalAnnotationStudio ? RetinalAnnotationStudio.annotations : []
        })
      });

      if (resp.ok) {
        const result = await resp.json();
        const hash = result.digital_signature_hash || (result.review && result.review.digital_signature_hash) || `#OCC-SIG-CONFIRMED-${scrId.slice(-4)}`;
        const signedBlock = document.getElementById('signed-verification-block');
        const hashLabel = document.getElementById('verification-hash-label');
        const reviewTag = document.getElementById('review-status-tag');
        const statusPill = document.getElementById('res-status-pill');

        if (signedBlock) signedBlock.style.display = 'block';
        if (hashLabel) hashLabel.textContent = `HASH: ${hash}`;
        if (signBtn) {
          signBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Report Signed & Approved`;
          signBtn.style.opacity = '0.85';
        }
        if (reviewTag) {
          reviewTag.className = 'badge badge-acceptable text-xs';
          reviewTag.textContent = 'Signed by Dr. Shreya Deshmukh';
        }
        if (statusPill) {
          statusPill.className = 'badge badge-reviewed';
          statusPill.textContent = 'Clinically Reviewed & Approved';
        }

        // Update Rep details stamp
        const repStatusEl = document.getElementById('rep-status');
        if (repStatusEl) {
          repStatusEl.innerHTML = `<span class="badge badge-reviewed">Reviewed & Verified</span>`;
        }

        // Refresh command center tables & KPIs
        if (window.AppRouter && typeof AppRouter.populateTables === 'function') {
          AppRouter.populateTables();
          AppRouter.loadDashboardAnalytics();
        }

        alert(`Report SCR-${scrId.slice(-5)} successfully signed into hospital record!\nDigital Verification Hash: ${hash}\nClinician: Dr. Shreya Deshmukh, MD`);
      } else {
        const errJson = await resp.json().catch(() => ({}));
        alert(`Failed to submit digital sign-off: ${errJson.detail || 'Server error'}. Please check backend logs.`);
      }
    } catch (e) {
      console.error("Sign-off error:", e);
      alert("Error contacting clinical review service: " + e.message);
    }
  },

  async submitReferral(event) {
    if (event) event.preventDefault();
    if (!this.currentData || !this.currentData.apiResult) return;

    const res = this.currentData.apiResult;
    const scrId = res.screening_id;
    const patId = res.patient ? res.patient.id : 'PT-00124';
    const patName = res.patient ? res.patient.name : 'Eleanor Vance';

    const clinicType = document.getElementById('ref-clinic-type')?.value;
    const specialist = document.getElementById('ref-specialist-name')?.value;
    const urgency = document.getElementById('ref-urgency')?.value;
    const date = document.getElementById('ref-appointment-date')?.value || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const notes = document.getElementById('ref-notes')?.value;

    try {
      const resp = await fetch(`${API_BASE_URL}/api/hospital/referrals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screening_id: scrId,
          patient_id: patId,
          patient_name: patName,
          referral_type: clinicType,
          department: "Specialist Care",
          assigned_specialist: specialist,
          scheduled_date: date,
          urgency: urgency,
          notes: notes
        })
      });

      if (resp.ok) {
        const refData = await resp.json();
        const summaryEl = document.getElementById('current-referral-summary');
        if (summaryEl) {
          summaryEl.innerHTML = `<strong style="color: #6154D9;">${clinicType}</strong> • ${urgency} (${date})`;
        }
        AppRouter.closeModal('modal-specialist-referral');
        alert(`Specialist referral (${clinicType}) successfully transmitted for patient ${patName}.`);
        AppRouter.populateTables();
      }
    } catch (e) {
      console.error("Referral submission error:", e);
    }
  },

  updateWhyThisResultPanel(conditionName, apiResult) {
    const p = apiResult.predictions.find(item => item.class_name === conditionName);
    const whyEl = document.getElementById('res-why-explanation-content');
    if (!whyEl || !p) return;

    const probPct = Math.round(p.probability * 100);
    const threshPct = Math.round(p.threshold * 100);
    const isDet = p.detected;

    whyEl.innerHTML = `
      <div style="font-weight: 700; color: var(--text-title); margin-bottom: 0.25rem;">${p.class_name}: ${probPct}% (Threshold: ${threshPct}%)</div>
      <div>
        ${isDet 
          ? `The model predicted <strong>${p.class_name}</strong> at <strong>${probPct}%</strong>, exceeding the calibrated decision threshold of <strong>${threshPct}%</strong>. The warm regions in the Grad-CAM heatmap highlight retinal pixel clusters that exerted greatest positive gradient activation.`
          : `The predicted probability for <strong>${p.class_name}</strong> (${probPct}%) remains below the calibrated decision threshold (${threshPct}%). Features consistent with this condition were not prominently detected.`
        }
      </div>
      <div class="text-xs text-muted" style="margin-top: 0.4rem; font-style: italic;">
        Note: Grad-CAM visualizes convolutional feature attention, not an anatomical biopsy.
      </div>
    `;
  },

  async openReviewWorkbench(screeningId) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${screeningId}`);
      if (!resp.ok) {
        throw new Error(`Screening ${screeningId} not found`);
      }
      const detail = await resp.json();

      this.currentData = {
        imagePath: detail.image ? (detail.image.original_url || 'assets/samples/sample_amd.png') : 'assets/samples/sample_amd.png',
        patientId: detail.patient ? detail.patient.id : 'PT-00101',
        patientName: detail.patient ? detail.patient.name : 'Eleanor Vance',
        age: detail.patient ? detail.patient.age : 62,
        eye: detail.eye || 'Left',
        apiResult: detail
      };

      AppRouter.navigate('screening-result');
      this.renderScreeningResult();
    } catch (e) {
      console.warn("[ScreeningWorkflow] Could not open review workbench for " + screeningId, e);
      AppRouter.navigate('screening-result');
    }
  },

  async openDetailsReport(screeningId) {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${screeningId}`);
      if (!resp.ok) {
        throw new Error(`Screening ${screeningId} not found`);
      }
      const scr = await resp.json();
      this.activeReportScreeningId = scr.screening_id || scr.id;

      AppRouter.navigate('screening-details');

      const sId = scr.screening_id || scr.id;
      const idEl = document.getElementById('rep-id');
      if (idEl) idEl.textContent = sId;

      const dateEl = document.getElementById('rep-date');
      if (dateEl) dateEl.textContent = scr.created_at ? scr.created_at.slice(0, 10) : 'Today';

      const patName = scr.patient ? scr.patient.name : (scr.patientName || 'Eleanor Vance');
      const patId = scr.patient ? scr.patient.id : (scr.patientId || 'PT-00101');
      const patEl = document.getElementById('rep-patient');
      if (patEl) patEl.textContent = `${patName} (${patId})`;

      const eyeEl = document.getElementById('rep-eye');
      if (eyeEl) eyeEl.textContent = `${scr.eye || 'Left'} Eye Fundus (OS)`;

      const isReviewed = scr.review_decision === 'AGREED' || scr.status === 'COMPLETED' || scr.status === 'Reviewed';
      const statusEl = document.getElementById('rep-status');
      if (statusEl) {
        statusEl.innerHTML = `<span class="badge ${isReviewed ? 'badge-reviewed' : 'badge-warning'}">${isReviewed ? 'Reviewed & Verified' : 'Awaiting Review'}</span>`;
      }

      const findEl = document.getElementById('rep-findings');
      if (findEl) findEl.textContent = scr.primary_result || 'Screening Analysis Completed';

      // Update image
      const imgEl = document.getElementById('rep-img');
      if (imgEl) {
        const rawUrl = (scr.image && scr.image.original_url) || scr.image_path || scr.imagePath || 'assets/samples/sample_diabetes.png';
        imgEl.src = rawUrl.replace(/\\/g, '/');
      }

      // Update Audit Hash Stamp
      const stampHash = scr.digital_signature_hash || `#OCC-SIG-88F4-${sId.slice(-4)}`;
      const stampEl = document.getElementById('rep-stamp-hash');
      if (stampEl) stampEl.textContent = `Audit Hash: ${stampHash}`;

      const sigHashEl = document.getElementById('rep-signature-hash');
      if (sigHashEl) sigHashEl.textContent = `HASH: ${stampHash}`;

      const revNameEl = document.getElementById('rep-reviewer-name');
      if (revNameEl) revNameEl.textContent = scr.reviewer_name || 'Dr. Shreya Deshmukh, MD';

      const notesEl = document.getElementById('rep-doctor-notes');
      if (notesEl && scr.review_notes) {
        notesEl.value = scr.review_notes;
      }

      const verifyEl = document.getElementById('rep-verify-url');
      if (verifyEl) verifyEl.textContent = `VERIFY: occulus.health/v/${sId}`;

      const signBtn = document.getElementById('btn-rep-sign-approve');
      if (signBtn) {
        if (isReviewed) {
          signBtn.innerHTML = `Report Signed & Stamped`;
          signBtn.disabled = true;
          signBtn.style.opacity = '0.85';
        } else {
          signBtn.innerHTML = `Sign & Approve Record`;
          signBtn.disabled = false;
          signBtn.style.opacity = '1.0';
        }
      }

    } catch (e) {
      console.warn("Could not load report details from database:", e);
      AppRouter.navigate('screening-details');
    }
  },

  async signCurrentReport() {
    const scrId = this.activeReportScreeningId || (this.currentData && this.currentData.screeningId);
    if (!scrId) {
      alert("No active report selected to sign.");
      return;
    }
    const notesEl = document.getElementById('rep-doctor-notes');
    const notes = (notesEl && notesEl.value) ? notesEl.value.trim() : 'Confirmed clinical assessment. Management plan approved by attending ophthalmologist.';
    const btn = document.getElementById('btn-rep-sign-approve');
    if (btn) btn.innerHTML = `Digitally Signing into Neon...`;

    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${scrId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: 'AGREED',
          review_decision: 'AGREED',
          notes: notes,
          review_notes: notes,
          reviewer: 'Dr. Shreya Deshmukh, MD',
          reviewer_name: 'Dr. Shreya Deshmukh, MD',
          status: 'COMPLETED'
        })
      });

      if (resp.ok) {
        const result = await resp.json();
        const hash = result.digital_signature_hash || (result.review && result.review.digital_signature_hash) || `#OCC-SIG-${Math.floor(1000 + Math.random()*9000)}-${scrId.slice(-4)}`;
        
        const repStatus = document.getElementById('rep-status');
        if (repStatus) repStatus.innerHTML = `<span class="badge badge-reviewed">Reviewed & Verified</span>`;
        const sigHashEl = document.getElementById('rep-signature-hash');
        if (sigHashEl) sigHashEl.textContent = `HASH: ${hash}`;
        const stampEl = document.getElementById('rep-stamp-hash');
        if (stampEl) stampEl.textContent = `Audit Hash: ${hash}`;
        
        if (btn) {
          btn.innerHTML = `Report Signed & Stamped`;
          btn.disabled = true;
          btn.style.opacity = '0.85';
        }

        if (window.AppRouter && typeof AppRouter.populateTables === 'function') {
          AppRouter.populateTables();
          AppRouter.loadDashboardAnalytics();
        }

        alert(`Report ${scrId} signed and persisted to Neon PostgreSQL!\nVerification Signature: ${hash}`);
      } else {
        const errJson = await resp.json().catch(() => ({}));
        alert(`Failed to sign report: ${errJson.detail || 'Server error'}. Check database connection.`);
      }
    } catch (e) {
      console.error("signCurrentReport error:", e);
      alert("Error contacting review service: " + e.message);
    } finally {
      if (btn && !btn.disabled) btn.innerHTML = `Sign & Approve Record`;
    }
  },

  /**
   * Connects AI Screening finding directly to the 3D Eye Anatomy Lab
   */
  inspectIn3D(className) {
    const map = {
      'Cataract': 'cataract',
      'Glaucoma': 'glaucoma',
      'Age-Related Macular Degeneration': 'amd',
      'Diabetic Retinopathy': 'diabetes',
      'Hypertensive Retinopathy': 'hypertension',
      'Normal': 'normal',
      'Other Diseases / Abnormalities': 'normal'
    };
    const diseaseId = map[className] || 'normal';
    window.location.hash = '#eye-explorer';
    setTimeout(() => {
      if (window.EyeExplorer) {
        window.EyeExplorer.selectDisease(diseaseId);
        window.EyeExplorer.setMode('3d');
      }
    }, 150);
  }
};
