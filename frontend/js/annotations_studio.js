/**
 * OCCULUS — Retinal Annotation Studio
 * Specialist markup suite allowing ophthalmologists to place pins,
 * label clinical lesions, write notes, and maintain an audit history.
 */

const AnnotationStudio = {
  activeScreeningId: null,
  activeLesionType: 'Microaneurysm',
  isAnnotating: false,
  annotations: [],
  containerEl: null,
  imageEl: null,

  lesionTypes: {
    'Microaneurysm': { color: '#EF4444', label: 'Microaneurysm (Focal Leakage)' },
    'Hard Exudate': { color: '#F59E0B', label: 'Hard Exudate (Lipid Deposit)' },
    'Hemorrhage': { color: '#DC2626', label: 'Hemorrhage (Flame/Dot/Blot)' },
    'Drusen': { color: '#D97706', label: 'Drusen (Sub-RPE Deposit)' },
    'Optic Cup Notch': { color: '#10B981', label: 'Optic Cup Notch / CDR Thinning' },
    'Cotton Wool Spot': { color: '#38BDF8', label: 'Cotton Wool Spot (Nerve Infarct)' }
  },

  init(containerId, imageId, screeningId) {
    this.containerEl = document.getElementById(containerId);
    this.imageEl = document.getElementById(imageId);
    this.activeScreeningId = screeningId;

    if (!this.containerEl || !this.imageEl) return;

    this.bindEvents();
    this.loadAnnotations();
  },

  setScreeningId(screeningId) {
    this.activeScreeningId = screeningId;
    this.loadAnnotations();
  },

  setLesionType(type) {
    if (this.lesionTypes[type]) {
      this.activeLesionType = type;
    }
  },

  toggleAnnotating(active) {
    this.isAnnotating = active;
    if (this.containerEl) {
      if (active) {
        this.containerEl.classList.add('annotation-mode-active');
      } else {
        this.containerEl.classList.remove('annotation-mode-active');
      }
    }
  },

  bindEvents() {
    if (!this.containerEl) return;

    this.containerEl.onclick = async (e) => {
      if (!this.isAnnotating) return;

      const rect = this.containerEl.getBoundingClientRect();
      const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
      const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;

      // Don't click outside image
      if (xPct < 0 || xPct > 100 || yPct < 0 || yPct > 100) return;

      const note = prompt(`Add clinical remark for ${this.activeLesionType} at (${xPct}%, ${yPct}%):`, "Subtle focal lesion identified on clinical review.");
      if (note === null) return; // cancelled

      await this.saveAnnotation({
        lesion_type: this.activeLesionType,
        lesion_label: this.lesionTypes[this.activeLesionType].label,
        x_pct: xPct,
        y_pct: yPct,
        notes: note || "",
        author: "Dr. Shreya Deshmukh, MD"
      });
    };
  },

  async loadAnnotations() {
    if (!this.activeScreeningId) return;
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${this.activeScreeningId}/annotations`);
      if (resp.ok) {
        this.annotations = await resp.json();
        this.renderPins();
        this.renderLedger();
      }
    } catch (e) {
      console.warn("Could not load annotations:", e);
    }
  },

  async saveAnnotation(payload) {
    if (!this.activeScreeningId) return;
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${this.activeScreeningId}/annotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        await this.loadAnnotations();
      }
    } catch (e) {
      console.error("Failed to save annotation:", e);
    }
  },

  async deleteAnnotation(annId) {
    if (!confirm("Remove this specialist annotation?")) return;
    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/annotations/${annId}`, {
        method: 'DELETE'
      });
      if (resp.ok) {
        await this.loadAnnotations();
      }
    } catch (e) {
      console.error("Failed to delete annotation:", e);
    }
  },

  renderPins() {
    if (!this.containerEl) return;

    // Remove existing pins
    this.containerEl.querySelectorAll('.retina-annotation-pin').forEach(el => el.remove());

    this.annotations.forEach(ann => {
      const typeInfo = this.lesionTypes[ann.lesion_type] || { color: '#00E5D3', label: ann.lesion_type };
      const pin = document.createElement('div');
      pin.className = 'retina-annotation-pin';
      pin.style.left = `${ann.x_pct}%`;
      pin.style.top = `${ann.y_pct}%`;
      pin.style.setProperty('--pin-color', typeInfo.color);

      pin.innerHTML = `
        <div class="pin-marker" style="background: ${typeInfo.color};">
          <div class="pin-pulse" style="border-color: ${typeInfo.color};"></div>
        </div>
        <div class="pin-tooltip">
          <div style="font-weight: 700; color: #F8FAFC;">${ann.lesion_type}</div>
          <div style="font-size: 0.72rem; color: #94A3B8;">${ann.notes || 'No notes added'}</div>
          <div style="font-size: 0.68rem; color: #6154D9; margin-top: 2px;">By ${ann.author}</div>
          <button class="pin-del-btn" onclick="event.stopPropagation(); AnnotationStudio.deleteAnnotation(${ann.id})">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline; vertical-align:middle; margin-right:2px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            Remove
          </button>
        </div>
      `;

      this.containerEl.appendChild(pin);
    });
  },

  renderLedger() {
    const ledgerEl = document.getElementById('annotations-ledger-tbody');
    const badgeEl = document.getElementById('annotations-count-badge');
    if (badgeEl) badgeEl.textContent = `${this.annotations.length} Markings`;
    if (!ledgerEl) return;

    if (this.annotations.length === 0) {
      ledgerEl.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 1rem;">No specialist annotations added yet. Enable markup mode to place pins.</td></tr>`;
      return;
    }

    ledgerEl.innerHTML = this.annotations.map(a => {
      const typeInfo = this.lesionTypes[a.lesion_type] || { color: '#6154D9', label: a.lesion_type };
      return `
        <tr>
          <td>
            <span class="badge" style="background: ${typeInfo.color}20; color: ${typeInfo.color}; border: 1px solid ${typeInfo.color}40;">
              ● ${a.lesion_type}
            </span>
          </td>
          <td><code style="font-size: 0.75rem;">${a.x_pct}%, ${a.y_pct}%</code></td>
          <td style="font-size: 0.8rem; color: var(--text-body);">${a.notes || '—'}</td>
          <td style="font-size: 0.75rem; color: var(--text-muted);">${a.author}</td>
          <td>
            <button class="btn btn-xs btn-ghost text-danger" onclick="AnnotationStudio.deleteAnnotation(${a.id})" title="Delete annotation" style="display:inline-flex; align-items:center; justify-content:center; padding: 2px 6px;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }
};

window.AnnotationStudio = AnnotationStudio;
