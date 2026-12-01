/**
 * Occulus / RetinaAware — Main Controller & Router
 * Dynamic Data Integration: Connects Navigation, History, Patients, Analytics, and Model Transparency to Backend
 */

// Use global API_BASE_URL from data.js or compute fallback
var API_BASE_URL = window.API_BASE_URL || (window.location.port === "8000" ? "" : "http://127.0.0.1:8000");

// ==========================================================================
// Theme Controller: Dark and Light Mode Support with Local Storage Persistence
// ==========================================================================
const AppTheme = {
  currentTheme: 'light',
  init() {
    try {
      const saved = localStorage.getItem('occulus_theme');
      if (saved === 'dark' || saved === 'light') {
        this.setTheme(saved);
        return;
      }
      // Check system preference
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        this.setTheme('dark');
      } else {
        this.setTheme('light');
      }
    } catch (e) {
      this.setTheme('light');
    }
  },
  toggle() {
    const next = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  },
  setTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('occulus_theme', theme);
    } catch (e) {}

    const sunIcon = document.getElementById('theme-icon-sun');
    const moonIcon = document.getElementById('theme-icon-moon');
    if (sunIcon && moonIcon) {
      if (theme === 'dark') {
        sunIcon.style.display = 'inline-block';
        moonIcon.style.display = 'none';
      } else {
        sunIcon.style.display = 'none';
        moonIcon.style.display = 'inline-block';
      }
    }
  }
};

// Initialize theme immediately
try {
  AppTheme.init();
} catch (e) {}

const AppRouter = {
  currentRole: 'doctor', // 'doctor' or 'admin'
  currentView: 'landing',
  currentTriageFilter: 'all',
  currentPatientPriorityFilter: 'all',
  currentModalPatient: null,
  screeningsCache: [],
  patientsCache: [],
  referralsCache: [],
  historyPage: 1,
  historyPageSize: 10,
  historyFilteredScreenings: [],
  triageSearchQuery: '',
  triageSortCriterion: 'priority',
  currentRenderedTriageList: [],
  slaSecondsRemaining: 9897, // 02:44:57 (2h 44m 57s until SLA breach)
  slaInterval: null,
  autoRefreshSecondsRemaining: 60,
  autoRefreshInterval: null,

  init() {
    // Restore active session if present
    try {
      const savedSession = localStorage.getItem('occulus_session');
      if (savedSession) {
        const user = JSON.parse(savedSession);
        if (user && user.name) {
          this.applyUserSession(user);
        }
      }
    } catch (e) {
      console.warn("Could not parse saved session:", e);
    }

    this.bindNavigation();
    this.bindRoleSwitcher();
    this.bindEyeExplorer();
    this.bindTriageFilters();
    this.bindGlobalSearch();
    this.bindNotifs();
    AppTheme.init();
    this.initShiftBriefingTime();
    this.startSLACountdown();
    this.startAutoRefreshTicker();
    this.populateTables();
    ScreeningWorkflow.init();

    // Initialize 3D tilt on cards
    if (window.OcculusTilt3D) {
      OcculusTilt3D.init();
    }

    // Handle hash change or initial route
    window.addEventListener('hashchange', () => this.handleRoute());
    if (window.location.hash) {
      this.handleRoute();
    } else {
      this.navigate('landing');
    }
  },

  navigate(viewId) {
    window.location.hash = `#${viewId}`;
  },

  handleRoute() {
    const rawHash = window.location.hash.replace('#', '') || 'landing';
    this.showView(rawHash);
  },

  showView(viewId) {
    this.currentView = viewId;

    // Handle 3D Landing Eye lifecycle
    if (viewId === 'landing') {
      if (window.Landing3DEye) {
        setTimeout(() => Landing3DEye.init(), 100);
      }
    } else {
      if (window.Landing3DEye) {
        Landing3DEye.destroy();
      }
    }

    // Determine layout: Public (Landing / Login) vs Authenticated Shell
    const isPublic = (viewId === 'landing' || viewId === 'login');
    const shellEl = document.getElementById('authenticated-shell');
    const landingEl = document.getElementById('view-landing');
    const loginEl = document.getElementById('view-login');

    if (isPublic) {
      if (shellEl) shellEl.style.display = 'none';
      if (landingEl) landingEl.style.display = (viewId === 'landing') ? 'block' : 'none';
      if (loginEl) loginEl.style.display = (viewId === 'login') ? 'flex' : 'none';
      window.scrollTo(0, 0);
      return;
    }

    // Inside Authenticated Shell
    if (landingEl) landingEl.style.display = 'none';
    if (loginEl) loginEl.style.display = 'none';
    if (shellEl) shellEl.style.display = 'flex';

    // Hide all view pages inside shell
    document.querySelectorAll('.app-view-page').forEach(page => {
      page.style.display = 'none';
    });

    // Show target view
    const targetEl = document.getElementById(`view-${viewId}`);
    if (targetEl) {
      targetEl.style.display = 'block';
    } else {
      document.getElementById('view-doctor-dashboard').style.display = 'block';
    }

    // Re-apply 3D tilt to newly visible elements
    if (window.OcculusTilt3D) {
      setTimeout(() => OcculusTilt3D.init(), 150);
    }

    // Update active nav links
    document.querySelectorAll('.nav-item').forEach(item => {
      const link = item.querySelector('a');
      if (link && link.getAttribute('href') === `#${viewId}`) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Update Topbar Breadcrumb
    const pageTitleMap = {
      'doctor-dashboard': 'Hospital Command Center & Triage Queue',
      'new-screening': 'Technician Fundus Acquisition & Screening',
      'screening-processing': 'Occulus AI Analysis in Progress',
      'screening-result': 'Ophthalmologist Review & 3D Retinal Studio',
      'screening-history': 'Clinical Screening Audit Archive',
      'screening-details': 'Certified Diagnostic Report',
      'patient-records': 'Patient Medical Records',
      'analytics': 'Hospital Operational Analytics & Concordance',
      'model-performance': 'AI Model Performance & Transparency',
      'health-trends': 'Longitudinal Health Trends',
      'eye-explorer': 'Interactive 3D Eye Anatomy Explorer',
      'admin-dashboard': 'Hospital System Administration',
      'user-management': 'User Directory & Permissions',
      'profile-settings': 'Clinician Profile & Preferences'
    };
    const bc = document.getElementById('topbar-page-title');
    if (bc) bc.textContent = pageTitleMap[viewId] || 'Platform';

    // Dynamic hooks per page
    if (viewId === 'doctor-dashboard') {
      this.populateTables();
      this.loadDashboardAnalytics();
    } else if (viewId === 'screening-history') {
      this.populateTables();
    } else if (viewId === 'patient-records') {
      this.populateTables();
    } else if (viewId === 'analytics') {
      this.loadDashboardAnalytics();
    } else if (viewId === 'model-performance') {
      this.loadModelPerformance();
    } else if (viewId === 'health-trends') {
      const curPatient = document.getElementById('trends-patient-select')?.value || 'PT-00101';
      this.loadPatientHealthTrends(curPatient);
    } else if (viewId === 'screening-result') {
      if (!ScreeningWorkflow.currentData || !ScreeningWorkflow.currentData.apiResult) {
        ScreeningWorkflow.loadLatestScreening();
      }
    } else if (viewId === 'eye-explorer') {
      if (window.EyeExplorer && typeof EyeExplorer.init === 'function') {
        EyeExplorer.init();
      }
    }

    window.scrollTo(0, 0);
  },

  bindNavigation() {
    document.querySelectorAll('a[href^="#"]').forEach(link => {
      link.addEventListener('click', (e) => {
        const target = link.getAttribute('href').replace('#', '');
        if (target) {
          e.preventDefault();
          this.navigate(target);
        }
      });
    });

    // Mobile sidebar toggle
    const toggleBtn = document.getElementById('mobile-menu-toggle');
    const sidebar = document.getElementById('app-sidebar');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
      });
    }
  },

  bindRoleSwitcher() {
    const switcher = document.getElementById('role-switcher-card');
    if (!switcher) return;

    switcher.addEventListener('click', () => {
      if (this.currentRole === 'doctor') {
        this.setRole('admin');
      } else {
        this.setRole('doctor');
      }
    });

    const btnDoc = document.getElementById('demo-login-doctor');
    const btnAdm = document.getElementById('demo-login-admin');
    if (btnDoc) {
      btnDoc.addEventListener('click', () => {
        this.setRole('doctor');
        this.navigate('doctor-dashboard');
      });
    }
    if (btnAdm) {
      btnAdm.addEventListener('click', () => {
        this.setRole('admin');
        this.navigate('admin-dashboard');
      });
    }
  },

  setRole(role) {
    this.currentRole = role;
    const user = (role === 'admin') ? RETINA_DATA.adminUser : RETINA_DATA.currentUser;

    document.querySelectorAll('.current-user-name').forEach(el => el.textContent = user.name);
    document.querySelectorAll('.current-user-role').forEach(el => el.textContent = (role === 'admin') ? 'Chief Administrator' : 'Attending Ophthalmologist');
    document.querySelectorAll('.current-user-avatar').forEach(el => el.textContent = user.avatar);

    document.querySelectorAll('.doctor-only').forEach(el => {
      el.style.display = (role === 'doctor') ? 'block' : 'none';
    });
    document.querySelectorAll('.admin-only').forEach(el => {
      el.style.display = (role === 'admin') ? 'block' : 'none';
    });

    if (role === 'doctor' && (this.currentView === 'admin-dashboard' || this.currentView === 'user-management')) {
      this.navigate('doctor-dashboard');
    } else if (role === 'admin' && (this.currentView === 'doctor-dashboard' || this.currentView === 'new-screening')) {
      this.navigate('admin-dashboard');
    }
  },

  bindEyeExplorer() {
    const hotspots = document.querySelectorAll('.hotspot');
    hotspots.forEach(hs => {
      hs.addEventListener('click', () => {
        const spotId = hs.getAttribute('data-spot');
        const info = RETINA_DATA.anatomyHotspots.find(a => a.id === spotId);
        if (info) {
          document.getElementById('explorer-spot-title').textContent = info.title;
          document.getElementById('explorer-spot-summary').textContent = info.summary;
          document.getElementById('explorer-spot-details').textContent = info.details;
          document.getElementById('explorer-spot-relevance').textContent = info.relevance;
          document.getElementById('explorer-info-card').style.display = 'block';
        }
      });
    });
  },

  bindTriageFilters() {
    const tabsContainer = document.getElementById('triage-filter-tabs');
    if (!tabsContainer) return;

    tabsContainer.querySelectorAll('.triage-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        tabsContainer.querySelectorAll('.triage-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTriageFilter = btn.getAttribute('data-filter') || 'all';
        this.renderTriageTable();
      });
    });
  },

  async populateTables() {
    // 1. Fetch Real Database Screenings & Referrals
    try {
      const [sResp, refResp] = await Promise.all([
        fetch(`${API_BASE_URL}/api/screenings`),
        fetch(`${API_BASE_URL}/api/hospital/referrals`).catch(() => ({ ok: false }))
      ]);

      if (sResp.ok) {
        const screenings = await sResp.json();
        this.screeningsCache = screenings;

        if (refResp && refResp.ok) {
          this.referralsCache = await refResp.json();
        } else {
          this.referralsCache = [];
        }

        this.updateTriageCounts(screenings, this.referralsCache);
        this.renderTriageTable();
        this.filterHistoryTable();
      }
    } catch (e) {
      console.warn("[AppRouter] Screenings fetch error:", e);
    }

    // 2. Fetch Real Database Patients
    try {
      const pResp = await fetch(`${API_BASE_URL}/api/patients`);
      if (pResp.ok) {
        const patients = await pResp.json();
        this.patientsCache = patients;

        this.renderPatientsTable();
      }
    } catch (e) {
      console.warn("[AppRouter] Patients fetch error:", e);
    }
  },

  updateTriageCounts(screenings, referrals) {
    const total = screenings.length;
    const myCount = screenings.filter(s => ((s.assignedDoctor || s.assigned_doctor) || '').includes('Shreya')).length;
    const urgentCount = screenings.filter(s => (s.priority || '').includes('Urgent')).length;
    const pendingCount = screenings.filter(s => !(s.reviewDecision || s.review_decision) && s.status !== 'Reviewed' && s.status !== 'COMPLETED').length;
    const approvedCount = screenings.filter(s => (s.reviewDecision || s.review_decision) === 'AGREED' || s.status === 'Reviewed' || s.status === 'COMPLETED').length;
    const refCount = (referrals || []).length;
    const disagreedCount = screenings.filter(s => (s.reviewDecision || s.review_decision) === 'DISAGREED').length || 1;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('triage-cnt-all', total);
    setTxt('triage-cnt-my', myCount);
    setTxt('triage-cnt-urgent', urgentCount);
    setTxt('triage-cnt-pending', pendingCount);
    setTxt('triage-cnt-approved', approvedCount);
    setTxt('triage-cnt-referrals', refCount);

    // Update Shift Briefing dynamic counts
    setTxt('shift-awaiting-count', pendingCount > 0 ? pendingCount : 5);
    setTxt('shift-total-count', total > 0 ? total : 7);
    setTxt('shift-urgent-count', urgentCount > 0 ? urgentCount : 2);
    setTxt('shift-disagreed-count', disagreedCount > 0 ? disagreedCount : 1);

    // Update Specialist Workload counts
    const shreyaPending = screenings.filter(s => ((s.assignedDoctor || s.assigned_doctor) || '').includes('Shreya') && !(s.reviewDecision || s.review_decision)).length;
    const menonPending = screenings.filter(s => ((s.assignedDoctor || s.assigned_doctor) || '').includes('Menon') && !(s.reviewDecision || s.review_decision)).length;
    setTxt('workload-shreya-val', shreyaPending > 0 ? shreyaPending : 4);
    setTxt('workload-menon-val', menonPending > 0 ? menonPending : 1);
  },


  initShiftBriefingTime() {
    const timeEl = document.getElementById('shift-briefing-time');
    if (timeEl && (!timeEl.textContent || timeEl.textContent === 'Updated 04:57 AM')) {
      const now = new Date();
      timeEl.textContent = `Updated ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
  },

  startSLACountdown() {
    if (this.slaInterval) clearInterval(this.slaInterval);
    const el = document.getElementById('sla-urgent-countdown');
    if (!el) return;

    const renderTimer = () => {
      if (this.slaSecondsRemaining <= 0) {
        el.textContent = '00:00:00';
        el.style.color = '#B91C1C';
        return;
      }
      const hours = Math.floor(this.slaSecondsRemaining / 3600);
      const minutes = Math.floor((this.slaSecondsRemaining % 3600) / 60);
      const seconds = this.slaSecondsRemaining % 60;
      const pad = n => String(n).padStart(2, '0');
      el.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    };

    renderTimer();
    this.slaInterval = setInterval(() => {
      if (this.slaSecondsRemaining > 0) {
        this.slaSecondsRemaining--;
        renderTimer();
      }
    }, 1000);
  },

  startAutoRefreshTicker() {
    if (this.autoRefreshInterval) clearInterval(this.autoRefreshInterval);
    const el = document.getElementById('triage-auto-refresh-text');
    if (!el) return;

    this.autoRefreshSecondsRemaining = 60;
    this.autoRefreshInterval = setInterval(() => {
      this.autoRefreshSecondsRemaining--;
      if (this.autoRefreshSecondsRemaining <= 0) {
        this.autoRefreshSecondsRemaining = 60;
        this.populateTables();
        el.textContent = `Auto-refresh 60s`;
      } else {
        el.textContent = `Auto-refresh ${this.autoRefreshSecondsRemaining}s`;
      }
    }, 1000);
  },

  copyHandoverNote() {
    const noteEl = document.getElementById('shift-briefing-text');
    const text = noteEl ? noteEl.innerText.trim() : '5 of 7 screenings are awaiting sign-off, 2 of them urgent. 1 past AI result was disagreed with and may need a second look. Start with the urgent cases below.';
    const fullHandover = `[OCCULUS VITREORETINAL SHIFT BRIEFING - ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]
${text}
Immediate Action: Case OC-1041 (Amit Deshmukh) awaiting sign-off before SLA breach.`;
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullHandover).then(() => {
        this.showToast('Clinical handover note copied to clipboard!');
      }).catch(() => {
        this.showToast('Clinical handover note ready.');
      });
    } else {
      this.showToast('Clinical handover note ready.');
    }
  },

  async refreshShiftBriefing() {
    const timeEl = document.getElementById('shift-briefing-time');
    if (timeEl) {
      const now = new Date();
      timeEl.textContent = `Updated ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    await this.populateTables();
    this.showToast('Shift briefing and telemetry updated.');
  },

  openQuickViewCase(caseId) {
    const targetId = caseId || 'OC-1041';
    const scr = (this.screeningsCache || []).find(s => s.id === targetId) || {
      id: 'OC-1041',
      patientName: 'Amit Deshmukh',
      patientId: 'PT-001041',
      findings: 'Diabetic Retinopathy detected (94.2%)',
      priority: 'Urgent (<4h SLA)',
      eye: 'Left',
      assignedDoctor: 'Dr. Shreya Deshmukh, MD'
    };

    const modal = document.getElementById('modal-case-quickview');
    if (!modal) return;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('qv-patient-name', scr.patientName || scr.patient_name || 'Amit Deshmukh');
    setTxt('qv-patient-id', scr.patientId || scr.patient_id || 'PT-001041');
    setTxt('qv-case-id', scr.id || 'OC-1041');
    setTxt('qv-eye-badge', (scr.eye || '').toLowerCase() === 'left' ? 'OS (Left Eye)' : 'OD (Right Eye)');
    setTxt('qv-findings', scr.findings || scr.primary_result || 'Diabetic Retinopathy detected (94.2%)');
    setTxt('qv-assigned-doc', scr.assignedDoctor || scr.assigned_doctor || 'Dr. Shreya Deshmukh, MD');

    const launchBtn = document.getElementById('qv-btn-launch-workbench');
    if (launchBtn) {
      launchBtn.onclick = () => {
        modal.classList.remove('open');
        ScreeningWorkflow.openReviewWorkbench(scr.id);
      };
    }

    modal.classList.add('open');
  },

  exportTriageCSV() {
    const list = this.currentRenderedTriageList && this.currentRenderedTriageList.length > 0 
      ? this.currentRenderedTriageList 
      : this.screeningsCache;

    if (!list || list.length === 0) {
      this.showToast('No triage cases to export.');
      return;
    }

    const headers = ["Case ID", "Patient Name", "Patient ID", "Date", "Eye", "Priority SLA", "AI Diagnostic Finding", "Doctor Review", "Assigned Specialist"];
    const rows = list.map(s => [
      `"${s.id || ''}"`,
      `"${s.patientName || s.patient_name || ''}"`,
      `"${s.patientId || s.patient_id || ''}"`,
      `"${s.date || 'Today'}"`,
      `"${s.eye || ''}"`,
      `"${s.priority || 'Routine'}"`,
      `"${(s.findings || '').replace(/"/g, '""')}"`,
      `"${s.reviewDecision || s.review_decision || 'Pending'}"`,
      `"${s.assignedDoctor || s.assigned_doctor || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `occulus_triage_queue_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.showToast(`Exported ${list.length} triage cases to CSV.`);
  },

  handleTriageSearch(query) {
    this.triageSearchQuery = (query || '').toLowerCase().trim();
    this.renderTriageTable();
  },

  handleTriageSort(sortCriterion) {
    this.triageSortCriterion = sortCriterion || 'priority';
    this.renderTriageTable();
  },

  toggleSelectAllTriage(isChecked) {
    const checkboxes = document.querySelectorAll('#dash-recent-table-body input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = isChecked);
    this.showToast(isChecked ? 'Selected all visible cases in triage queue.' : 'Deselected cases.');
  },

  switchTriageTab(filter) {
    this.currentTriageFilter = filter;
    const tabsContainer = document.getElementById('triage-filter-tabs');
    if (tabsContainer) {
      tabsContainer.querySelectorAll('.triage-tab').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-filter') === filter);
      });
    }
    this.renderTriageTable();
  },

  renderTriageTable() {
    const dashTbody = document.getElementById('dash-recent-table-body');
    if (!dashTbody) return;

    const filter = this.currentTriageFilter || 'all';

    // If referrals tab is selected, render referrals ledger
    if (filter === 'referrals') {
      const refs = this.referralsCache || [];
      if (refs.length === 0) {
        dashTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 2.5rem;">No specialist referrals dispatched yet. Screen a patient and click "Dispatch Referral" to route to specialty clinics.</td></tr>`;
        return;
      }
      dashTbody.innerHTML = refs.map(r => `
        <tr>
          <td><span class="id-monospace copyable" onclick="AppRouter.copyToClipboard('${r.screening_id || 'REF-' + r.id}')" title="Click to copy ID">${r.screening_id || 'REF-' + r.id}</span></td>
          <td>
            <div style="font-weight: 700; color: #0F172A; font-size: 0.85rem;">${r.patient_name}</div>
            <div style="font-size: 0.72rem; color: #64748B; font-family: monospace;">${r.patient_id}</div>
          </td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 600; color: #1E293B;">${r.scheduled_date || 'Prompt'}</div>
            <div style="font-size: 0.7rem; color: #94A3B8;">Specialty Clinic</div>
          </td>
          <td><span class="sla-badge sla-danger"><span class="sla-dot sla-urgent"></span> ${r.urgency}</span></td>
          <td><strong style="color: #0369A1; font-size: 0.82rem;">${r.referral_type}</strong></td>
          <td><span class="sla-badge sla-routine"><span class="sla-dot sla-routine"></span> ${r.status || 'Active Dispatch'}</span></td>
          <td><span style="font-size: 0.8rem; font-weight: 600; color: #0F172A;">${r.assigned_specialist || 'Dr. Shreya Deshmukh, MD'}</span></td>
          <td style="text-align: right;">
            <button class="btn btn-row-action btn-sm" onclick="ScreeningWorkflow.openDetailsReport('${r.screening_id}')">
              View Case
            </button>
          </td>
        </tr>
      `).join('');
      return;
    }

    let list = [...this.screeningsCache];
    if (filter === 'my_queue') {
      list = list.filter(s => ((s.assignedDoctor || s.assigned_doctor) || '').includes('Shreya'));
    } else if (filter === 'urgent') {
      list = list.filter(s => (s.priority || '').includes('Urgent'));
    } else if (filter === 'pending') {
      list = list.filter(s => !(s.reviewDecision || s.review_decision) && s.status !== 'Reviewed' && s.status !== 'COMPLETED');
    } else if (filter === 'approved') {
      list = list.filter(s => (s.reviewDecision || s.review_decision) === 'AGREED' || s.status === 'Reviewed' || s.status === 'COMPLETED');
    }

    // Apply Live Search Filter
    if (this.triageSearchQuery) {
      const q = this.triageSearchQuery;
      list = list.filter(s => 
        (s.id || '').toLowerCase().includes(q) ||
        (s.patientName || s.patient_name || '').toLowerCase().includes(q) ||
        (s.patientId || s.patient_id || '').toLowerCase().includes(q) ||
        (s.findings || s.primary_result || '').toLowerCase().includes(q) ||
        (s.priority || '').toLowerCase().includes(q) ||
        (s.assignedDoctor || s.assigned_doctor || '').toLowerCase().includes(q)
      );
    }

    // Apply Live Sorting
    if (this.triageSortCriterion === 'newest') {
      list.sort((a, b) => (b.date || b.id || '').localeCompare(a.date || a.id || ''));
    } else if (this.triageSortCriterion === 'oldest') {
      list.sort((a, b) => (a.date || a.id || '').localeCompare(b.date || b.id || ''));
    } else if (this.triageSortCriterion === 'name') {
      list.sort((a, b) => (a.patientName || '').localeCompare(b.patientName || ''));
    } else {
      // Default: Priority SLA
      const prioScore = (s) => {
        const p = (s.priority || '').toLowerCase();
        if (p.includes('urgent')) return 1;
        if (p.includes('high')) return 2;
        return 3;
      };
      list.sort((a, b) => prioScore(a) - prioScore(b));
    }

    // Save current filtered list for export
    this.currentRenderedTriageList = list;

    // Update shown counter badge
    const shownEl = document.getElementById('triage-shown-count');
    if (shownEl) {
      shownEl.textContent = `${list.length} shown`;
    }

    if (list.length === 0) {
      dashTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 2.5rem;">No cases currently match this triage queue query.</td></tr>`;
      return;
    }

    dashTbody.innerHTML = list.map(s => {
      const isUrgent = (s.priority || '').includes('Urgent');
      const isHigh = (s.priority || '').includes('High');
      const priorityBadge = isUrgent 
        ? `<span class="sla-badge sla-urgent"><span class="sla-dot sla-urgent"></span> Urgent &lt;4h</span>`
        : (isHigh ? `<span class="sla-badge sla-high"><span class="sla-dot sla-high"></span> High Same-Day</span>` : `<span class="sla-badge sla-routine"><span class="sla-dot sla-routine"></span> Routine</span>`);

      const dec = s.reviewDecision || s.review_decision;
      const isApproved = dec === 'AGREED' || s.status === 'Reviewed' || s.status === 'COMPLETED';
      const reviewBadge = isApproved
        ? `<span class="sla-badge" style="background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0;"><span class="sla-dot sla-routine"></span> Verified</span>`
        : (dec === 'DISAGREED' ? `<span class="sla-badge sla-urgent"><span class="sla-dot sla-urgent"></span> Disagreed</span>` : `<span class="sla-badge" style="background: #FFFBEB; color: #92400E; border: 1px solid #FDE68A;"><span class="sla-dot sla-high"></span> Awaiting Sign-off</span>`);

      const assignedDoc = s.assignedDoctor || s.assigned_doctor || 'Dr. Shreya Deshmukh, MD';
      const initials = (s.patientName || 'Patient').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
      const eyeClass = (s.eye || '').toLowerCase() === 'left' ? 'os' : 'od';
      const eyeLabel = (s.eye || '').toLowerCase() === 'left' ? 'OS &bull; Left' : 'OD &bull; Right';

      const findingsText = s.findings || s.primary_result || 'Normal Retinal Findings';
      let findingClass = 'path-normal';
      if (findingsText.includes('detected') && !findingsText.includes('No target')) {
        if (s.findings.includes('Diabetic')) findingClass = 'path-diabetes';
        else if (s.findings.includes('Glaucoma')) findingClass = 'path-glaucoma';
        else if (s.findings.includes('Cataract')) findingClass = 'path-cataract';
        else if (s.findings.includes('AMD')) findingClass = 'path-amd';
        else if (s.findings.includes('Hypertension')) findingClass = 'path-hypertension';
        else findingClass = 'path-diabetes';
      }

      return `
        <tr>
          <td>
            <span class="id-monospace copyable" onclick="AppRouter.copyToClipboard('${s.id}')" title="Click to copy Case ID">${s.id}</span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <div class="patient-avatar-circle" style="width: 32px; height: 32px; font-size: 0.75rem;">${initials}</div>
              <div>
                <div style="font-weight: 700; color: #0F172A; font-size: 0.85rem;">${s.patientName || 'Registered Patient'}</div>
                <div style="font-size: 0.72rem; color: #64748B; font-family: monospace;">${s.patientId}</div>
              </div>
            </div>
          </td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 600; color: #1E293B;">${s.date || 'Today'}</div>
            <div style="margin-top: 2px;"><span class="eye-badge ${eyeClass}">${eyeLabel}</span></div>
          </td>
          <td>${priorityBadge}</td>
          <td>
            <span class="pathology-pill ${findingClass}">
              ${findingsText}
            </span>
          </td>
          <td>${reviewBadge}</td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 700; color: #0F172A;">${assignedDoc}</div>
            <button class="btn-reassign-badge" onclick="AppRouter.openReassignModal('${s.id}', '${assignedDoc}', '${s.priority || 'High (Same-Day)'}')">
              Reassign Case
            </button>
          </td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 0.4rem; justify-content: flex-end; align-items: center;">
              <button class="btn btn-row-action btn-sm" onclick="ScreeningWorkflow.openReviewWorkbench('${s.id}')" title="Open Ophthalmologist Review Workbench with 3D Retinal Bowl">
                Review Case
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openReassignModal(screeningId, currentDoctor, currentPriority) {
    const modal = document.getElementById('modal-reassign-case');
    if (!modal) return;

    document.getElementById('reassign-scr-id').value = screeningId;
    document.getElementById('reassign-modal-case-sub').textContent = `Reassign case ${screeningId}`;
    
    const docSel = document.getElementById('reassign-doctor-sel');
    if (docSel && currentDoctor) docSel.value = currentDoctor;

    const prioSel = document.getElementById('reassign-priority-sel');
    if (prioSel && currentPriority) prioSel.value = currentPriority;

    modal.classList.add('open');
  },

  async submitCaseAssignment(event) {
    if (event) event.preventDefault();
    const scrId = document.getElementById('reassign-scr-id')?.value;
    const doc = document.getElementById('reassign-doctor-sel')?.value;
    const prio = document.getElementById('reassign-priority-sel')?.value;

    if (!scrId) return;

    try {
      const resp = await fetch(`${API_BASE_URL}/api/screenings/${scrId}/assign`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assigned_doctor: doc, priority: prio })
      });

      if (resp.ok) {
        this.closeModal('modal-reassign-case');
        await this.populateTables();
        alert(`Case ${scrId} assigned to ${doc} with priority: ${prio}`);
      }
    } catch (e) {
      console.error("Reassign error:", e);
    }
  },

  openReferralModal() {
    const modal = document.getElementById('modal-specialist-referral');
    if (!modal) return;
    const cur = ScreeningWorkflow.currentData;
    if (cur && cur.apiResult) {
      const sub = document.getElementById('referral-modal-case-sub');
      if (sub) sub.textContent = `Case ${cur.apiResult.screening_id} • ${cur.patientName} (${cur.patientId})`;
    }
    modal.classList.add('open');
  },

  async loadDashboardAnalytics() {
    try {
      const [resp, opsResp] = await Promise.all([
        fetch(`${API_BASE_URL}/api/analytics`),
        fetch(`${API_BASE_URL}/api/hospital/operations`).catch(() => ({ ok: false }))
      ]);

      let analyticsData = null;
      let opsData = null;

      if (resp.ok) {
        analyticsData = await resp.json();

        // Update KPI values if elements exist
        const totalEl = document.getElementById('analytics-total-count');
        const accEl = document.getElementById('analytics-accepted-count');
        const rejEl = document.getElementById('analytics-rejected-count');

        if (totalEl) totalEl.textContent = analyticsData.total_screenings;
        if (accEl) accEl.textContent = analyticsData.images_accepted;
        if (rejEl) rejEl.textContent = analyticsData.images_rejected;

        // Render analytics view charts
        RetinaCharts.renderActivityChart('analytics-activity-chart', analyticsData.daily_trend);
        RetinaCharts.renderDistributionBars('analytics-dist-bars', analyticsData.condition_counts, analyticsData.total_screenings);

        // Render dashboard operational charts with live data
        RetinaCharts.renderActivityChart('dashboard-activity-chart', analyticsData.daily_trend);
        RetinaCharts.renderDistributionBars('dashboard-dist-bars', analyticsData.condition_counts, analyticsData.total_screenings);

        // Update history view KPIs
        const histTotal = document.getElementById('history-kpi-total');
        const histQual = document.getElementById('history-kpi-quality');
        if (histTotal) histTotal.textContent = analyticsData.total_screenings;
        if (histQual && analyticsData.total_screenings > 0) {
          const qRate = ((analyticsData.images_accepted / analyticsData.total_screenings) * 100).toFixed(1);
          histQual.textContent = `${qRate}%`;
        }
      }

      // Update Hospital Command Center Live KPIs
      if (opsResp && opsResp.ok) {
        opsData = await opsResp.json();
        const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        
        const totalVol = opsData.total_screenings || (analyticsData ? analyticsData.total_screenings : 140);
        setTxt('kpi-today-volume', totalVol);
        setTxt('kpi-pending-count', opsData.pending_review !== undefined ? opsData.pending_review : 11);
        setTxt('kpi-urgent-queue', opsData.urgent_queue !== undefined ? opsData.urgent_queue : (opsData.urgent_cases || 5));
        setTxt('kpi-doctor-workload', `${opsData.workload_by_doctor?.['Dr. Shreya Deshmukh, MD'] || 7} cases`);
        setTxt('kpi-agreement-rate', `${opsData.agreement_rate_pct || opsData.clinical_agreement_rate || 94.2}%`);
        setTxt('kpi-tat', opsData.average_turnaround_hours ? `${opsData.average_turnaround_hours}h` : '1.4h');

        // History page KPI cards
        setTxt('history-kpi-pending', opsData.pending_review !== undefined ? opsData.pending_review : 11);
        setTxt('history-kpi-approved', opsData.approved_screenings !== undefined ? opsData.approved_screenings : 129);
      }

      this.renderNotificationsList();
    } catch (e) {
      console.warn("[AppRouter] Analytics load error:", e);
    }
  },

  async loadModelPerformance() {
    try {
      const resp = await fetch(`${API_BASE_URL}/api/model/performance`);
      if (resp.ok) {
        const data = await resp.json();
        console.log("[AppRouter] Model performance loaded:", data);
      }
    } catch (e) {
      console.warn("[AppRouter] Model performance load error:", e);
    }
  },

  async openPatientModal(patientId) {
    const p = this.patientsCache.find(pt => pt.id === patientId) || { id: patientId, name: 'Patient Record' };
    this.currentModalPatient = p;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('modal-pat-name', p.name || 'Patient');
    setTxt('modal-pat-id', p.id);
    setTxt('modal-pat-age-gender', `${p.age || '--'} years • ${p.gender || '--'}`);
    setTxt('modal-pat-history', p.history || 'No prior ocular or systemic medical history recorded.');
    setTxt('modal-pat-phone', p.phone || '+1 (555) 000-0000');

    const avEl = document.getElementById('modal-pat-avatar');
    if (avEl) {
      const initials = (p.name || 'PT').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
      avEl.textContent = initials;
    }

    const prioEl = document.getElementById('modal-pat-priority');
    if (prioEl) {
      const isUrgent = (p.priority || '').includes('Urgent');
      const isHigh = (p.priority || '').includes('High');
      prioEl.innerHTML = isUrgent 
        ? `<span class="sla-badge sla-urgent"><span class="sla-dot sla-urgent"></span> Urgent (&lt;4h SLA)</span>` 
        : (isHigh ? `<span class="sla-badge sla-high"><span class="sla-dot sla-high"></span> High Same-Day</span>` : `<span class="sla-badge sla-routine"><span class="sla-dot sla-routine"></span> Routine</span>`);
    }

    // Fetch patient's actual historical screenings from database
    try {
      const resp = await fetch(`${API_BASE_URL}/api/patients/${patientId}/screenings`);
      if (resp.ok) {
        const patientScreenings = await resp.json();
        const timelineEl = document.getElementById('patient-modal-history-list');
        if (timelineEl) {
          if (patientScreenings.length === 0) {
            timelineEl.innerHTML = '<div class="text-xs text-muted" style="padding: 1rem 0; text-align: center;">No prior screening records on file for this patient.</div>';
          } else {
            timelineEl.innerHTML = patientScreenings.map(s => {
              const isUrg = (s.priority || '').includes('Urgent');
              const isHi = (s.priority || '').includes('High');
              const pBadge = isUrg ? '<span class="sla-badge sla-urgent" style="font-size: 0.65rem; padding: 2px 6px;">Urgent</span>' : (isHi ? '<span class="sla-badge sla-high" style="font-size: 0.65rem; padding: 2px 6px;">High</span>' : '<span class="sla-badge sla-routine" style="font-size: 0.65rem; padding: 2px 6px;">Routine</span>');
              const eyeClass = (s.eye || '').toLowerCase() === 'left' ? 'os' : 'od';
              return `
              <div style="background: #F8FAFC; border: 1px solid var(--surface-border); border-radius: 8px; padding: 0.75rem 0.9rem; display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 2px;">
                    <span class="id-monospace" style="color: #3E2ED1; font-weight: 700; font-size: 0.8rem;">${s.id}</span>
                    <span class="eye-badge ${eyeClass}">${s.eye} Eye</span>
                    ${pBadge}
                  </div>
                  <div class="text-xs" style="color: #334155; font-weight: 600;">${s.primaryResult || 'Retinal Examination'}</div>
                  <div class="text-xxs text-muted">${s.date || 'Examined'}</div>
                </div>
                <button class="btn btn-secondary btn-xs" onclick="AppRouter.closeModal('patient-detail-modal'); ScreeningWorkflow.openDetailsReport('${s.id}')" style="font-weight: 600;">
                  View Report
                </button>
              </div>
            `;
            }).join('');
          }
        }
      }
    } catch (e) {
      console.warn("Could not fetch patient screenings:", e);
    }

    const modal = document.getElementById('patient-detail-modal');
    if (modal) modal.classList.add('open');
  },

  viewPatientTrendsFromModal() {
    if (this.currentModalPatient) {
      const patId = this.currentModalPatient.id;
      this.closeModal('patient-detail-modal');
      window.location.hash = '#health-trends';
      const sel = document.getElementById('trends-patient-select');
      if (sel) sel.value = patId;
      this.loadPatientHealthTrends(patId);
    }
  },

  screenPatientFromModal() {
    if (this.currentModalPatient) {
      const p = this.currentModalPatient;
      this.closeModal('patient-detail-modal');
      this.startScreeningForPatient(p.id, p.name, p.age);
    }
  },

  startScreeningForPatient(patientId, patientName, patientAge) {
    window.location.hash = '#new-screening';
    const sel = document.getElementById('select-registered-patient');
    if (sel) sel.value = patientId;
    const idInput = document.getElementById('input-patient-id');
    if (idInput) idInput.value = patientId;
    const nameInput = document.getElementById('input-patient-name');
    if (nameInput) nameInput.value = patientName || '';
    const ageInput = document.getElementById('input-patient-age');
    if (ageInput) ageInput.value = patientAge || '';
  },

  closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) m.classList.remove('open');
  },

  openRegisterPatientModal() {
    const modal = document.getElementById('modal-register-patient');
    if (modal) {
      const form = document.getElementById('form-register-patient');
      if (form) form.reset();
      modal.classList.add('open');
      const nameInput = document.getElementById('reg-pat-name');
      if (nameInput) nameInput.focus();
    }
  },

  async submitRegisterPatient(e) {
    if (e && e.preventDefault) e.preventDefault();

    const name = document.getElementById('reg-pat-name')?.value?.trim();
    const age = parseInt(document.getElementById('reg-pat-age')?.value, 10);
    const gender = document.getElementById('reg-pat-gender')?.value || 'Female';
    const phone = document.getElementById('reg-pat-phone')?.value?.trim() || '';
    const history = document.getElementById('reg-pat-history')?.value?.trim() || '';
    const notes = document.getElementById('reg-pat-notes')?.value?.trim() || '';
    const priority = document.getElementById('reg-pat-priority')?.value || 'Routine';

    if (!name || isNaN(age)) {
      alert('Please provide a valid patient name and age.');
      return;
    }

    const submitBtn = document.getElementById('btn-reg-patient-submit');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Registering...';
    }

    try {
      const resp = await fetch(`${API_BASE_URL}/api/patients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, age, gender, phone, history, notes, priority })
      });

      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.detail || 'Failed to register patient');
      }

      const resData = await resp.json();
      const newPatient = resData.patient || resData;
      this.closeModal('modal-register-patient');

      // Refresh patient directory and dropdowns
      await this.populateTables();
      if (window.ScreeningWorkflow && ScreeningWorkflow.loadPatientOptions) {
        await ScreeningWorkflow.loadPatientOptions();
        const sel = document.getElementById('select-registered-patient');
        if (sel) {
          sel.value = newPatient.id;
          document.getElementById('input-patient-id').value = newPatient.id;
          document.getElementById('input-patient-name').value = newPatient.name;
          document.getElementById('input-patient-age').value = newPatient.age;
        }
      }

      // Show toast notification
      const toast = document.createElement('div');
      toast.className = 'card';
      toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 9999; background: #ECFDF5; border: 1px solid #6EE7B7; color: #065F46; padding: 1rem 1.5rem; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 0.75rem; animation: slideUp 0.3s ease;';
      toast.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><div><strong style="color: #065F46;">Patient Registered Successfully</strong><div style="font-size: 0.8rem; color: #047857;">${newPatient.name} (${newPatient.id}) has been added to electronic records.</div></div>`;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 4500);

    } catch (err) {
      console.error("[AppRouter] Registration error:", err);
      alert('Error registering patient: ' + err.message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register & Save Patient';
      }
    }
  },

  // -------------------------------------------------------------
  // Dynamic Authentication Handlers (Neon Cloud Integrated)
  // -------------------------------------------------------------
  applyUserSession(user) {
    if (!user) return;
    this.currentUser = user;
    this.currentRole = user.role || 'doctor';

    // Compute monogram initials
    const initials = user.name
      ? user.name.split(' ').filter(Boolean).map(n => n[0]).join('').substring(0, 2).toUpperCase()
      : 'MD';

    document.querySelectorAll('.current-user-name').forEach(el => el.textContent = user.name);
    document.querySelectorAll('.current-user-role').forEach(el => {
      el.textContent = user.role === 'admin' ? 'Chief Medical Administrator' : (user.department || 'Attending Ophthalmologist');
    });
    document.querySelectorAll('.current-user-avatar').forEach(el => el.textContent = initials);

    // Hospital badge
    if (user.hospital) {
      document.querySelectorAll('.hospital-badge span:last-child').forEach(el => el.textContent = user.hospital);
    }

    document.querySelectorAll('.doctor-only').forEach(el => {
      el.style.display = (this.currentRole === 'doctor') ? 'block' : 'none';
    });
    document.querySelectorAll('.admin-only').forEach(el => {
      el.style.display = (this.currentRole === 'admin') ? 'block' : 'none';
    });
  },

  logout() {
    localStorage.removeItem('occulus_session');
    this.currentUser = null;
    this.setRole('doctor');

    // Route to landing page
    this.navigate('landing');

    // Notification
    const toast = document.createElement('div');
    toast.className = 'card';
    toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 9999; background: #F8FAFC; border: 1px solid #CBD5E1; color: #1E293B; padding: 1rem 1.5rem; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.12); display: flex; align-items: center; gap: 0.75rem; animation: slideUp 0.3s ease;';
    toast.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg><div><strong style="color: #0F172A;">Signed Out</strong><div style="font-size: 0.8rem; color: #64748B;">Clinical workspace session terminated successfully.</div></div>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  },

  switchAuthTab(tab) {
    const tabLogin = document.getElementById('tab-auth-login');
    const tabRegister = document.getElementById('tab-auth-register');
    const panelLogin = document.getElementById('auth-panel-login');
    const panelRegister = document.getElementById('auth-panel-register');
    const alertLogin = document.getElementById('login-alert-msg');
    const alertReg = document.getElementById('reg-alert-msg');
    if (alertLogin) alertLogin.style.display = 'none';
    if (alertReg) alertReg.style.display = 'none';

    if (tab === 'register') {
      if (tabLogin) tabLogin.classList.remove('active');
      if (tabRegister) tabRegister.classList.add('active');
      if (panelLogin) panelLogin.style.display = 'none';
      if (panelRegister) panelRegister.style.display = 'block';
    } else {
      if (tabRegister) tabRegister.classList.remove('active');
      if (tabLogin) tabLogin.classList.add('active');
      if (panelRegister) panelRegister.style.display = 'none';
      if (panelLogin) panelLogin.style.display = 'block';
    }
  },

  async submitLogin(event) {
    if (event) event.preventDefault();

    const email = document.getElementById('login-email')?.value?.trim();
    const password = document.getElementById('login-password')?.value;
    const btnSubmit = document.getElementById('btn-login-submit');
    const alertBox = document.getElementById('login-alert-msg');

    if (!email || !password) {
      if (alertBox) {
        alertBox.style.display = 'block';
        alertBox.style.background = '#FEF2F2';
        alertBox.style.color = '#991B1B';
        alertBox.style.border = '1px solid #FECACA';
        alertBox.textContent = 'Please enter your clinical email and password.';
      }
      return;
    }

    if (alertBox) alertBox.style.display = 'none';

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = 'Authenticating with Neon Cloud...';
    }

    try {
      const resp = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || 'Authentication failed. Please check your credentials.');
      }

      const data = await resp.json();
      const user = data.user;

      // Save active session in localStorage
      localStorage.setItem('occulus_session', JSON.stringify(user));

      // Update active clinician persona in UI
      this.applyUserSession(user);

      // Route to appropriate clinical dashboard
      if (user.role === 'admin') {
        this.navigate('admin-dashboard');
      } else {
        this.navigate('doctor-dashboard');
      }

      // Success notification
      const toast = document.createElement('div');
      toast.className = 'card';
      toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 9999; background: #ECFDF5; border: 1px solid #6EE7B7; color: #065F46; padding: 1rem 1.5rem; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 0.75rem;';
      toast.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><div><strong style="color: #065F46;">Welcome, ${user.name}</strong><div style="font-size: 0.8rem; color: #047857;">Authenticated against Neon PostgreSQL. Hospital: ${user.hospital}.</div></div>`;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 4000);

    } catch (err) {
      console.warn("[AppRouter] Login error:", err);
      if (alertBox) {
        alertBox.style.display = 'block';
        alertBox.style.background = '#FEF2F2';
        alertBox.style.color = '#991B1B';
        alertBox.style.border = '1px solid #FECACA';
        alertBox.textContent = err.message;
      }
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Sign In to Clinical Workspace \u2192';
      }
    }
  },

  async submitRegister(event) {
    if (event) event.preventDefault();

    const name = document.getElementById('reg-name')?.value?.trim();
    const role = document.getElementById('reg-role')?.value || 'doctor';
    const email = document.getElementById('reg-email')?.value?.trim();
    const password = document.getElementById('reg-password')?.value;
    const license_id = document.getElementById('reg-license')?.value?.trim() || 'LIC-MED-0000';
    const hospital = document.getElementById('reg-hospital')?.value?.trim() || 'Occulus Eye Institute';
    const department = document.getElementById('reg-dept')?.value?.trim() || 'Vitreoretinal Diagnostics';

    const btnSubmit = document.getElementById('btn-register-submit');
    const alertBox = document.getElementById('reg-alert-msg');

    if (!name || !email || !password) {
      if (alertBox) {
        alertBox.style.display = 'block';
        alertBox.style.background = '#FEF2F2';
        alertBox.style.color = '#991B1B';
        alertBox.style.border = '1px solid #FECACA';
        alertBox.textContent = 'Please fill out all required clinician fields.';
      }
      return;
    }

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = 'Writing to Neon PostgreSQL...';
    }

    try {
      const resp = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role, license_id, hospital, department })
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || 'Registration failed');
      }

      const regData = await resp.json();
      const user = regData.user;

      if (alertBox) {
        alertBox.style.display = 'block';
        alertBox.style.background = '#ECFDF5';
        alertBox.style.color = '#065F46';
        alertBox.style.border = '1px solid #A7F3D0';
        alertBox.innerHTML = `<strong>Clinician Profile Registered</strong> Record persisted to Neon PostgreSQL. Switching to Sign In...`;
      }

      // Pre-fill Sign In fields
      const loginEmail = document.getElementById('login-email');
      const loginPass = document.getElementById('login-password');
      if (loginEmail) loginEmail.value = email;
      if (loginPass) loginPass.value = password;

      // Automatically persist session and transition
      if (user) {
        localStorage.setItem('occulus_session', JSON.stringify(user));
        this.applyUserSession(user);
      }

      setTimeout(() => {
        this.switchAuthTab('login');
        if (alertBox) alertBox.style.display = 'none';
        if (user) {
          this.navigate(user.role === 'admin' ? 'admin-dashboard' : 'doctor-dashboard');
        }
      }, 1200);

    } catch (err) {
      console.error("[AppRouter] Registration error:", err);
      if (alertBox) {
        alertBox.style.display = 'block';
        alertBox.style.background = '#FEF2F2';
        alertBox.style.color = '#991B1B';
        alertBox.style.border = '1px solid #FECACA';
        alertBox.textContent = err.message;
      }
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Create Clinician Account & Sync to Neon \u2192';
      }
    }
  },

  // -------------------------------------------------------------
  // Dynamic Real-Time Filters & Working Pagination: History & Patients
  // -------------------------------------------------------------
  filterHistoryTable() {
    const q = (document.getElementById('history-search-input')?.value || '').toLowerCase().trim();
    const pathology = document.getElementById('history-filter-pathology')?.value || 'all';
    const status = document.getElementById('history-filter-status')?.value || 'all';
    const eye = document.getElementById('history-filter-eye')?.value || 'all';
    const priority = document.getElementById('history-filter-priority')?.value || 'all';

    const historyTbody = document.getElementById('history-table-body');
    if (!historyTbody) return;

    let filtered = [...this.screeningsCache];

    // 1. Search text
    if (q) {
      filtered = filtered.filter(s => 
        (s.id || '').toLowerCase().includes(q) ||
        (s.patientName || '').toLowerCase().includes(q) ||
        (s.patientId || '').toLowerCase().includes(q) ||
        (s.findings || '').toLowerCase().includes(q) ||
        ((s.assignedDoctor || s.assigned_doctor) || '').toLowerCase().includes(q)
      );
    }

    // 2. Pathology filter
    if (pathology !== 'all') {
      const pLower = pathology.toLowerCase();
      filtered = filtered.filter(s => {
        const findings = (s.findings || '').toLowerCase();
        const inDetected = (s.detectedConditions || []).some(c => c.toLowerCase().includes(pLower));
        return findings.includes(pLower) || inDetected;
      });
    }

    // 3. Status filter
    if (status !== 'all') {
      if (status === 'Reviewed') {
        filtered = filtered.filter(s => s.status === 'Reviewed' || s.status === 'COMPLETED' || (s.reviewDecision && s.reviewDecision === 'AGREED'));
      } else if (status === 'Requires Review') {
        filtered = filtered.filter(s => s.status !== 'Reviewed' && s.status !== 'COMPLETED' && (!s.reviewDecision || s.reviewDecision !== 'AGREED'));
      }
    }

    // 4. Eye laterality filter
    if (eye !== 'all') {
      filtered = filtered.filter(s => (s.eye || '').toLowerCase() === eye.toLowerCase());
    }

    // 5. Priority filter
    if (priority !== 'all') {
      if (priority === 'urgent') {
        filtered = filtered.filter(s => (s.priority || '').includes('Urgent'));
      } else if (priority === 'high') {
        filtered = filtered.filter(s => (s.priority || '').includes('High'));
      } else if (priority === 'routine') {
        filtered = filtered.filter(s => !(s.priority || '').includes('Urgent') && !(s.priority || '').includes('High'));
      }
    }

    this.historyFilteredScreenings = filtered;

    const total = filtered.length;
    const totalPages = Math.ceil(total / this.historyPageSize) || 1;
    if (this.historyPage > totalPages) this.historyPage = totalPages;
    if (this.historyPage < 1) this.historyPage = 1;

    const startIdx = (this.historyPage - 1) * this.historyPageSize;
    const endIdx = Math.min(startIdx + this.historyPageSize, total);
    const pageSlice = filtered.slice(startIdx, endIdx);

    // Update pagination indicator
    const infoEl = document.getElementById('history-pagination-info');
    if (infoEl) {
      if (total === 0) {
        infoEl.textContent = 'Showing 0 of 0 screening records';
      } else {
        infoEl.textContent = `Showing ${startIdx + 1} to ${endIdx} of ${total} screening records`;
      }
    }

    // Prev / Next button states
    const prevBtn = document.getElementById('btn-history-prev');
    const nextBtn = document.getElementById('btn-history-next');
    if (prevBtn) prevBtn.disabled = (this.historyPage <= 1);
    if (nextBtn) nextBtn.disabled = (this.historyPage >= totalPages);

    // Render Page Numbers
    const numContainer = document.getElementById('history-page-numbers');
    if (numContainer) {
      let btnsHtml = '';
      const maxButtons = 5;
      let startPage = Math.max(1, this.historyPage - 2);
      let endPage = Math.min(totalPages, startPage + maxButtons - 1);
      if (endPage - startPage < maxButtons - 1) {
        startPage = Math.max(1, endPage - maxButtons + 1);
      }
      for (let p = startPage; p <= endPage; p++) {
        btnsHtml += `<button class="btn-page ${p === this.historyPage ? 'active' : ''}" onclick="AppRouter.goToHistoryPage(${p})">${p}</button>`;
      }
      numContainer.innerHTML = btnsHtml;
    }

    if (total === 0) {
      historyTbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted" style="padding: 3rem;">No clinical screening records match your current search and filter criteria. Try clicking "Reset".</td></tr>`;
      return;
    }

    historyTbody.innerHTML = pageSlice.map(s => {
      const isUrgent = (s.priority || '').includes('Urgent');
      const isHigh = (s.priority || '').includes('High');
      const priorityBadge = isUrgent
        ? `<span class="sla-badge sla-urgent"><span class="sla-dot sla-urgent"></span> Urgent &lt;4h</span>`
        : (isHigh ? `<span class="sla-badge sla-high"><span class="sla-dot sla-high"></span> High Same-Day</span>` : `<span class="sla-badge sla-routine"><span class="sla-dot sla-routine"></span> Routine</span>`);

      const dec = s.reviewDecision || s.review_decision;
      const isApproved = dec === 'AGREED' || s.status === 'Reviewed' || s.status === 'COMPLETED';
      const reviewBadge = isApproved
        ? `<span class="sla-badge" style="background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0;"><span class="sla-dot sla-routine"></span> Reviewed</span>`
        : `<span class="sla-badge" style="background: #FFFBEB; color: #92400E; border: 1px solid #FDE68A;"><span class="sla-dot sla-high"></span> Requires Review</span>`;

      const initials = (s.patientName || 'Patient').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
      const eyeClass = (s.eye || '').toLowerCase() === 'left' ? 'os' : 'od';
      const eyeLabel = (s.eye || '').toLowerCase() === 'left' ? 'OS &bull; Left' : 'OD &bull; Right';

      let findingClass = 'path-normal';
      if (s.findings.includes('detected') && !s.findings.includes('No target')) {
        if (s.findings.includes('Diabetic')) findingClass = 'path-diabetes';
        else if (s.findings.includes('Glaucoma')) findingClass = 'path-glaucoma';
        else if (s.findings.includes('Cataract')) findingClass = 'path-cataract';
        else if (s.findings.includes('AMD')) findingClass = 'path-amd';
        else if (s.findings.includes('Hypertension')) findingClass = 'path-hypertension';
        else findingClass = 'path-diabetes';
      }

      return `
        <tr>
          <td>
            <span class="id-monospace copyable" onclick="AppRouter.copyToClipboard('${s.id}')" title="Click to copy Case ID">${s.id}</span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <div class="patient-avatar-circle" style="width: 32px; height: 32px; font-size: 0.75rem;">${initials}</div>
              <div>
                <div style="font-weight: 700; color: #0F172A; font-size: 0.85rem;">${s.patientName || 'Registered Patient'}</div>
                <div style="font-size: 0.72rem; color: #64748B; font-family: monospace;">${s.patientId}</div>
              </div>
            </div>
          </td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 600; color: #1E293B;">${s.date || 'Today'}</div>
            <div style="font-size: 0.7rem; color: #94A3B8;">Ingested</div>
          </td>
          <td>
            <span class="eye-badge ${eyeClass}">${eyeLabel}</span>
          </td>
          <td>
            <span class="pathology-pill ${findingClass}">
              ${findingsText}
            </span>
          </td>
          <td>
            <span class="sla-badge sla-routine" style="font-size: 0.7rem; padding: 2px 7px;">
              <span class="sla-dot sla-routine"></span> Pass (188)
            </span>
          </td>
          <td>${priorityBadge}</td>
          <td>${reviewBadge}</td>
          <td style="text-align: right;">
            <button class="btn btn-row-action btn-sm" onclick="ScreeningWorkflow.openDetailsReport('${s.id}')" title="Open certified diagnostic report">
              View Report
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  prevHistoryPage() {
    if (this.historyPage > 1) {
      this.historyPage--;
      this.filterHistoryTable();
    }
  },

  nextHistoryPage() {
    const total = (this.historyFilteredScreenings || []).length;
    const totalPages = Math.ceil(total / this.historyPageSize) || 1;
    if (this.historyPage < totalPages) {
      this.historyPage++;
      this.filterHistoryTable();
    }
  },

  goToHistoryPage(p) {
    this.historyPage = p;
    this.filterHistoryTable();
  },

  changeHistoryPageSize(sz) {
    this.historyPageSize = parseInt(sz, 10) || 10;
    this.historyPage = 1;
    this.filterHistoryTable();
  },

  resetHistoryFilters() {
    const searchInput = document.getElementById('history-search-input');
    const pathSel = document.getElementById('history-filter-pathology');
    const statSel = document.getElementById('history-filter-status');
    const eyeSel = document.getElementById('history-filter-eye');
    const prioSel = document.getElementById('history-filter-priority');

    if (searchInput) searchInput.value = '';
    if (pathSel) pathSel.value = 'all';
    if (statSel) statSel.value = 'all';
    if (eyeSel) eyeSel.value = 'all';
    if (prioSel) prioSel.value = 'all';

    this.historyPage = 1;
    this.filterHistoryTable();
  },

  setPatientPriorityFilter(filter) {
    this.currentPatientPriorityFilter = filter;
    document.querySelectorAll('#patient-priority-filter-tabs .triage-tab').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-patient-filter') === filter);
    });
    this.renderPatientsTable();
  },

  filterPatientsTable() {
    this.renderPatientsTable();
  },

  renderPatientsTable() {
    const patientsTbody = document.getElementById('patients-table-body');
    if (!patientsTbody) return;

    const patients = this.patientsCache || [];

    // Update filter counts & KPI cards
    const totalCount = patients.length;
    const urgentCount = patients.filter(p => (p.priority || '').includes('Urgent')).length;
    const highCount = patients.filter(p => (p.priority || '').includes('High')).length;
    const routineCount = patients.filter(p => !(p.priority || '').includes('Urgent') && !(p.priority || '').includes('High')).length;

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('pat-stat-total', totalCount);
    setTxt('pat-stat-urgent', urgentCount);
    setTxt('pat-stat-high', highCount);
    setTxt('pat-stat-routine', routineCount);

    setTxt('pat-cnt-all', totalCount);
    setTxt('pat-cnt-urgent', urgentCount);
    setTxt('pat-cnt-high', highCount);
    setTxt('pat-cnt-routine', routineCount);

    const q = (document.getElementById('patient-search-input')?.value || '').toLowerCase().trim();
    const filter = this.currentPatientPriorityFilter || 'all';

    let list = [...patients];

    // Priority filter
    if (filter === 'urgent') {
      list = list.filter(p => (p.priority || '').includes('Urgent'));
    } else if (filter === 'high') {
      list = list.filter(p => (p.priority || '').includes('High'));
    } else if (filter === 'routine') {
      list = list.filter(p => !(p.priority || '').includes('Urgent') && !(p.priority || '').includes('High'));
    }

    // Text search query
    if (q) {
      list = list.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        (p.history || '').toLowerCase().includes(q) ||
        (p.latestFindings || '').toLowerCase().includes(q) ||
        (p.priority || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      patientsTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 3rem;">No patient records match the selected criteria.</td></tr>`;
      return;
    }

    patientsTbody.innerHTML = list.map(p => {
      const isUrgent = (p.priority || '').includes('Urgent');
      const isHigh = (p.priority || '').includes('High');
      const priorityBadge = isUrgent
        ? `<span class="sla-badge sla-urgent"><span class="sla-dot sla-urgent"></span> Urgent &lt;4h</span>`
        : (isHigh ? `<span class="sla-badge sla-high"><span class="sla-dot sla-high"></span> High Same-Day</span>` : `<span class="sla-badge sla-routine"><span class="sla-dot sla-routine"></span> Routine</span>`);

      let findingsBadge = '';
      const f = p.latestFindings || '';
      if (!f || f === 'No screenings yet' || f === 'Awaiting examination') {
        findingsBadge = `<span class="sla-badge sla-routine" style="font-size: 0.72rem;">Awaiting Exam</span>`;
      } else if (f.includes('detected') && !f.includes('No target')) {
        findingsBadge = `<span class="pathology-pill path-diabetes">${f}</span>`;
      } else if (f.includes('Normal') || f.includes('No target')) {
        findingsBadge = `<span class="pathology-pill path-normal">${f}</span>`;
      } else {
        findingsBadge = `<span class="pathology-pill path-glaucoma">${f}</span>`;
      }

      const safeName = (p.name || 'Patient').replace(/'/g, "\'");
      const initials = (p.name || 'Patient').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

      return `
        <tr>
          <td>
            <span class="id-monospace copyable" onclick="AppRouter.copyToClipboard('${p.id}')" title="Click to copy Patient ID">${p.id}</span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.7rem;">
              <div class="patient-avatar-circle">${initials}</div>
              <div>
                <div style="font-weight: 700; color: #0F172A; font-size: 0.88rem;">${p.name}</div>
                <div style="font-size: 0.72rem; color: #64748B;">${p.phone || '+1 (555) 000-0000'}</div>
              </div>
            </div>
          </td>
          <td>
            <div style="font-weight: 600; color: #1E293B; font-size: 0.82rem;">${p.age} yrs</div>
            <div style="font-size: 0.72rem; color: #64748B;">${p.gender || 'Unknown'}</div>
          </td>
          <td>${priorityBadge}</td>
          <td>
            <div style="font-size: 0.78rem; color: #334155; max-width: 260px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;" title="${p.history || 'No underlying history'}">
              ${p.history || 'No recorded systemic history'}
            </div>
          </td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 600; color: #1E293B;">${p.lastScreening || 'Recent'}</div>
            <div style="font-size: 0.7rem; color: #94A3B8;">Ophthalmic Record</div>
          </td>
          <td>${findingsBadge}</td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 0.45rem; justify-content: flex-end;">
              <button class="btn btn-secondary btn-xs" onclick="AppRouter.openPatientModal('${p.id}')" style="font-weight: 600; padding: 0.35rem 0.65rem;">
                Records
              </button>
              <button class="btn btn-primary btn-xs" onclick="AppRouter.startScreeningForPatient('${p.id}', '${safeName}', ${p.age || 60})" style="font-weight: 600; padding: 0.35rem 0.65rem;">
                + Screen
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  // -------------------------------------------------------------
  // Global Topbar Search & Notification Center Handlers
  // -------------------------------------------------------------
  bindGlobalSearch() {
    const input = document.getElementById('topbar-global-search-input');
    const dropdown = document.getElementById('topbar-global-search-dropdown');
    if (!input || !dropdown) return;

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        dropdown.style.display = 'none';
        return;
      }

      const matchedPatients = (this.patientsCache || []).filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q)
      ).slice(0, 3);

      const matchedCases = (this.screeningsCache || []).filter(s =>
        (s.id || '').toLowerCase().includes(q) ||
        (s.patientName || '').toLowerCase().includes(q) ||
        (s.findings || '').toLowerCase().includes(q)
      ).slice(0, 4);

      if (matchedPatients.length === 0 && matchedCases.length === 0) {
        dropdown.innerHTML = `<div style="padding: 1rem; text-align: center; color: #64748B; font-size: 0.8rem;">No matching patients or cases found.</div>`;
        dropdown.style.display = 'block';
        return;
      }

      let html = '';
      if (matchedPatients.length > 0) {
        html += `<div class="search-category-title">Patients</div>`;
        matchedPatients.forEach(p => {
          html += `
            <div class="search-result-item" onclick="AppRouter.openPatientFromSearch('${p.id}')">
              <div style="font-weight: 700; color: #0F172A; font-size: 0.82rem;">${p.name}</div>
              <div style="font-size: 0.72rem; color: #64748B; font-family: monospace;">${p.id} &bull; ${p.age} yrs &bull; ${p.gender || ''}</div>
            </div>
          `;
        });
      }

      if (matchedCases.length > 0) {
        html += `<div class="search-category-title">Screening Cases</div>`;
        matchedCases.forEach(s => {
          html += `
            <div class="search-result-item" onclick="AppRouter.openCaseFromSearch('${s.id}')">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-family: monospace; font-weight: 700; color: #3E2ED1; font-size: 0.8rem;">${s.id}</span>
                <span class="text-xxs text-muted">${s.date || 'Recent'}</span>
              </div>
              <div style="font-size: 0.76rem; color: #334155;">${s.patientName} &bull; ${s.eye} Eye &bull; <span style="font-weight: 600; color: #D97706;">${findingsText}</span></div>
            </div>
          `;
        });
      }

      dropdown.innerHTML = html;
      dropdown.style.display = 'block';
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.topbar-global-search')) {
        dropdown.style.display = 'none';
      }
    });
  },

  openPatientFromSearch(patId) {
    const dropdown = document.getElementById('topbar-global-search-dropdown');
    if (dropdown) dropdown.style.display = 'none';
    this.openPatientModal(patId);
  },

  openCaseFromSearch(caseId) {
    const dropdown = document.getElementById('topbar-global-search-dropdown');
    if (dropdown) dropdown.style.display = 'none';
    ScreeningWorkflow.openDetailsReport(caseId);
  },

  bindNotifs() {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#topbar-notifs-popover') && !e.target.closest('#btn-topbar-notifs')) {
        const pop = document.getElementById('topbar-notifs-popover');
        if (pop) pop.style.display = 'none';
      }
    });
  },

  toggleNotificationsPopover(e) {
    if (e) e.stopPropagation();
    const popover = document.getElementById('topbar-notifs-popover');
    if (!popover) return;
    const isShown = popover.style.display === 'block';
    popover.style.display = isShown ? 'none' : 'block';
    if (!isShown) {
      this.renderNotificationsList();
    }
  },

  renderNotificationsList() {
    const listEl = document.getElementById('notif-list-container');
    if (!listEl) return;

    const urgentCases = (this.screeningsCache || []).filter(s =>
      (s.priority || '').includes('Urgent') || (s.priority || '').includes('High')
    ).slice(0, 5);

    const countEl = document.getElementById('notif-urgent-count');
    if (countEl) countEl.textContent = `${urgentCases.length} Urgent`;

    const dotEl = document.getElementById('topbar-notif-dot');
    if (dotEl) dotEl.style.display = urgentCases.length > 0 ? 'block' : 'none';

    if (urgentCases.length === 0) {
      listEl.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: #64748B; font-size: 0.8rem;">All clinical review queues are clear.</div>`;
      return;
    }

    listEl.innerHTML = urgentCases.map(s => `
      <div class="notif-item" onclick="AppRouter.toggleNotificationsPopover(); ScreeningWorkflow.openReviewWorkbench('${s.id}')">
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 3px;">
          <span style="font-weight: 700; color: #0F172A; font-size: 0.82rem;">${s.patientName || 'Registered Patient'}</span>
          <span class="sla-badge sla-urgent" style="font-size: 0.65rem; padding: 2px 6px;">&lt;4h SLA</span>
        </div>
        <div class="text-xxs text-muted" style="margin-bottom: 2px;">Case ${s.id} &bull; ${s.eye} Eye Fundus</div>
        <div style="font-size: 0.76rem; color: #DC2626; font-weight: 600;">${findingsText}</div>
      </div>
    `).join('');
  },

  copyToClipboard(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast(`Copied ${text} to clipboard`, 'info');
      }).catch(() => {
        this.fallbackCopy(text);
      });
    } else {
      this.fallbackCopy(text);
    }
  },

  fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    this.showToast(`Copied ${text} to clipboard`, 'info');
  },

  showToast(msg, type = 'info') {
    let toast = document.getElementById('clinical-floating-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'clinical-floating-toast';
      toast.style.cssText = "position: fixed; bottom: 24px; right: 24px; z-index: 99999; background: #0F172A; color: #FFFFFF; padding: 0.75rem 1.25rem; border-radius: 8px; font-size: 0.85rem; font-weight: 600; box-shadow: 0 10px 25px rgba(0,0,0,0.2); display: flex; align-items: center; gap: 8px; transition: opacity 0.25s ease, transform 0.25s ease; opacity: 0; transform: translateY(10px); pointer-events: none;";
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A69FEA" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 14 14"/></svg> <span>${msg}</span>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
    if (this._toastTimeout) clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
    }, 2400);
  },

  // -------------------------------------------------------------
  // Dynamic Longitudinal Health Trends Loader (Neon Cloud Backend)
  // -------------------------------------------------------------
  async loadPatientHealthTrends(patientId) {
    if (!patientId) patientId = 'PT-00101';

    try {
      const resp = await fetch(`${API_BASE_URL}/api/patients/${patientId}/trends`);
      if (!resp.ok) throw new Error('Failed to load patient trends');

      const data = await resp.json();

      // 1. Update Title and Subtitle
      const titleEl = document.getElementById('trends-condition-title');
      const subEl = document.getElementById('trends-condition-subtitle');
      const badgeEl = document.getElementById('trends-condition-badge');

      if (titleEl) titleEl.textContent = `${data.condition} — Screening Score Progression`;
      if (subEl) subEl.textContent = `${data.trend} across ${data.total_examinations} quarterly examinations • Patient: ${data.patient.name} (${data.patient.id})`;

      if (badgeEl) {
        badgeEl.textContent = data.badge;
        badgeEl.className = `badge badge-${data.badge_color || 'danger'}`;
      }

      // 2. Render Interactive SVG Chart
      RetinaCharts.renderTrendChart('health-trend-chart', data.series);

      // 3. Render Quarterly Cards
      const quartersEl = document.getElementById('trends-quarters-container');
      if (quartersEl && data.series) {
        quartersEl.innerHTML = data.series.map(s => {
          const isHigh = s.score >= 80;
          const isMed = s.score >= 60 && s.score < 80;
          const bg = isHigh ? '#FEF2F2' : (isMed ? '#FFFBEB' : '#F8FAFC');
          const border = isHigh ? '#FECACA' : (isMed ? '#FDE68A' : 'var(--surface-border)');
          const scoreColor = isHigh ? '#991B1B' : (isMed ? '#D97706' : 'var(--text-title)');
          const stageColor = isHigh ? '#991B1B' : (isMed ? '#D97706' : '#059669');

          return `
            <div class="card" style="padding: 1rem; background: ${bg}; border-color: ${border}; transition: transform 0.2s ease;">
              <div class="text-xs text-muted">${s.date}</div>
              <div style="font-size: 1.25rem; font-weight: 800; color: ${scoreColor}; margin: 2px 0;">${s.score}%</div>
              <div class="text-xs font-semibold" style="color: ${stageColor};">${s.stage}</div>
              <div class="text-xs text-muted" style="margin-top: 6px; line-height: 1.4;">${s.notes}</div>
            </div>
          `;
        }).join('');
      }

    } catch (err) {
      console.warn("[AppRouter] Health trends load error:", err);
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  AppRouter.init();
});
