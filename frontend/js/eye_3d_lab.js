/**
 * OCCULUS — 3D Eye Anatomy Lab & Optical Axis Engine
 * Signature 3D WebGL anatomical suite built with Three.js
 * Features:
 *   - Stationary 3D Eye Globe with PBR Materials & Anatomical Layers (User OrbitControls)
 *   - Real-time Sagittal Cross-Section Mode (Local Clipping Plane + Anatomical Cut Caps)
 *   - Anatomical Layer Dissection (Outer Coat, Optical Path, Uvea, Neurosensory)
 *   - Optical Ray-Tracing Beam from Cornea -> Pupil -> Lens -> Macula
 *   - Interactive Structure Raycasting & Clinical Inspector HUD
 *   - Disease-Linked Visual Manifestations (Cataract Lens Clouding, Glaucoma Cupping, AMD Macular Focus)
 *   - Smooth Fly-to-Retina Transition into 2D Fundus Map
 */

const Eye3DLab = {
  container: null,
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  animId: null,
  isMounted: false,
  isCrossSection: true,
  activeLayer: 'all', // 'all', 'outer', 'optical', 'uvea', 'retina'
  activeDisease: 'normal',
  selectedStructure: 'lens',
  cataractSeverity: 0.85,
  showLabels: true,
  clipPlane: null,

  // Meshes & Groups
  eyeGroup: null,
  crossSectionGroup: null,
  scleraMesh: null,
  corneaMesh: null,
  irisMesh: null,
  pupilMesh: null,
  lensMesh: null,
  lensCutCap: null,
  lensNucleusCap: null,
  vitreousMesh: null,
  retinaMesh: null,
  choroidMesh: null,
  opticNerveMesh: null,
  ciliaryMesh: null,
  opticalRayMesh: null,
  interactiveMeshes: [],

  // Anatomical Knowledge Database
  anatomyData: {
    cornea: {
      id: 'cornea',
      name: 'Cornea',
      latin: 'Cornea',
      category: 'Anterior Optical Media',
      power: '43 Diopters (~70% of total optical power)',
      layers: 'Epithelium, Bowman layer, Stroma (90%), Descemet membrane, Endothelium',
      clinicalRole: 'Transparent, avascular anterior optical window with uniform collagen fibril spacing (~31 nm) maintaining transparency. Refracts incoming light rays toward the crystalline lens.',
      diseaseAssociation: 'Keratoconus, Corneal Edema, Fuch\'s Dystrophy, Refractive Astigmatism',
      focusPos: { x: 3.2, y: 0.3, z: 4.2 }
    },
    lens: {
      id: 'lens',
      name: 'Crystalline Lens',
      latin: 'Lens Crystallina',
      category: 'Dynamic Optical Accommodator',
      power: '15 to 20 Diopters (Dynamic accommodation)',
      layers: 'Elastic Capsule, Subcapsular Epithelium, Cortex, Dense Embryonic/Adult Nucleus',
      clinicalRole: 'Biconvex transparent structure suspended by zonular fibers. Contracts and relaxes via the ciliary muscle to dynamically adjust focal distance onto the fovea centralis.',
      diseaseAssociation: 'Nuclear / Cortical / Posterior Subcapsular Cataract, Presbyopia, Lens Subluxation',
      focusPos: { x: 3.6, y: 0.3, z: 2.8 }
    },
    iris: {
      id: 'iris',
      name: 'Iris & Pupil Aperture',
      latin: 'Iris et Pupilla',
      category: 'Uveal Aperture Diaphragm',
      power: 'Aperture range: 2mm (photopic constriction) to 8mm (scotopic mydriasis)',
      layers: 'Anterior Border Layer, Stroma with melanocytes, Sphincter Pupillae, Dilator Pupillae',
      clinicalRole: 'Contractile circular diaphragm that regulates illumination reaching the neurosensory retina and maximizes optical depth of field.',
      diseaseAssociation: 'Angle-Closure Glaucoma (Pupillary Block), Anterior Uveitis / Iritis, Horner Syndrome',
      focusPos: { x: 3.2, y: 0.3, z: 3.4 }
    },
    vitreous: {
      id: 'vitreous',
      name: 'Vitreous Body',
      latin: 'Corpus Vitreum',
      category: 'Posterior Cavity Gel',
      power: 'Index of refraction: 1.336 (matches aqueous humor)',
      layers: 'Cortical Gel, Cloquet\'s Canal, Hyaloid Membrane',
      clinicalRole: 'Transparent viscoelastic gel (~4.0 mL, 99% water + type II collagen + hyaluronan) providing hydrostatic eye globe stabilization and retinal adhesion.',
      diseaseAssociation: 'Posterior Vitreous Detachment (PVD), Vitreous Hemorrhage (in PDR), Floaters',
      focusPos: { x: 4.2, y: 0.5, z: 1.8 }
    },
    retina: {
      id: 'retina',
      name: 'Neurosensory Retina',
      latin: 'Retina Neurosensoria',
      category: 'Sensory Phototransduction Unit',
      power: '~120 Million Rods + 6 Million Cones',
      layers: '10 Layers: RPE, Photoreceptors, ELM, ONL, OPL, INL, IPL, GCL, NFL, ILM',
      clinicalRole: 'Converts electromagnetic photons into neural electrochemical impulses transmitted via bipolar, horizontal, amacrine, and retinal ganglion cells.',
      diseaseAssociation: 'Diabetic Retinopathy (Microaneurysms, Exudates), Hypertensive Retinopathy, Retinal Detachment',
      focusPos: { x: 4.2, y: 0.4, z: -0.6 }
    },
    macula: {
      id: 'macula',
      name: 'Macula Lutea & Fovea Centralis',
      latin: 'Macula Lutea et Fovea',
      category: 'High-Acuity Central Vision Zone',
      power: 'Peak cone density: ~200,000 cones/mm² in foveola',
      layers: 'Avascular Zone (FAZ) with exclusive long & middle wavelength cones',
      clinicalRole: 'Responsible for photopic central vision, high-contrast spatial resolution, reading visual acuity (20/20), and fine color discrimination.',
      diseaseAssociation: 'Age-Related Macular Degeneration (AMD: Dry Drusen / Wet CNV), Diabetic Macular Edema (DME), Macular Hole',
      focusPos: { x: 3.6, y: 0.1, z: -1.2 }
    },
    'optic-nerve': {
      id: 'optic-nerve',
      name: 'Optic Nerve Head (Optic Disc)',
      latin: 'Discus Nervi Optici',
      category: 'Neural Signal Conduit to Brain',
      power: 'Transmits ~1.2 Million Retinal Ganglion Cell Axons',
      layers: 'Prelaminar, Laminar (Lamina Cribrosa), Postlaminar Myelinated Nerve',
      clinicalRole: 'The physiological blind spot where ganglion cell axons coalesce, pierce the sclera via the lamina cribrosa, and travel to the lateral geniculate nucleus (LGN).',
      diseaseAssociation: 'Glaucoma (Neuroretinal rim thinning, deep cup excavation), Papilledema, Ischemic Optic Neuropathy',
      focusPos: { x: 3.8, y: 0.2, z: -2.4 }
    },
    sclera: {
      id: 'sclera',
      name: 'Sclera & Episclera',
      latin: 'Sclera',
      category: 'Outer Fibrous Protective Shell',
      power: 'Withstands normal Intraocular Pressure (10 - 21 mmHg)',
      layers: 'Episclera, Scleral Stroma, Lamina Fusca',
      clinicalRole: 'Dense, opaque, irregular fibrous collagen layer providing structural integrity, mechanical protection, and insertion points for extraocular muscles.',
      diseaseAssociation: 'Scleritis, Pathologic High Myopia (Posterior Staphyloma), Scleral Buckling',
      focusPos: { x: 4.8, y: 0.8, z: 3.2 }
    }
  },

  /**
   * Mounts the 3D Eye Lab into a container
   */
  mount(containerEl, diseaseId = 'normal') {
    if (!containerEl || !window.THREE) {
      console.warn('[Eye3DLab] Three.js not found or container missing.');
      return;
    }

    this.container = containerEl;
    this.activeDisease = diseaseId.toLowerCase();
    this.isMounted = true;

    this._buildUI();
    this._initThreeScene();
    this._bindControls();
    this.applyDisease(this.activeDisease);
  },

  /**
   * Unmounts and frees WebGL resources
   */
  unmount() {
    this.isMounted = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
    if (this.controls) {
      this.controls.dispose();
    }
    this.interactiveMeshes = [];
  },

  /**
   * Builds the HTML wrapper & floating controls
   */
  _buildUI() {
    this.container.innerHTML = `
      <div class="eye3d-wrapper">
        <!-- 3D Canvas Viewport -->
        <div id="eye3d-canvas-container" class="eye3d-canvas-container"></div>

        <!-- Floating 3D Toolbar -->
        <div class="eye3d-toolbar">
          <div class="eye3d-toolbar-group">
            <button class="eye3d-btn ${!this.isCrossSection ? 'active' : ''}" id="eye3d-btn-whole" title="Whole Eye Globe">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span>Whole Eye</span>
            </button>
            <button class="eye3d-btn ${this.isCrossSection ? 'active' : ''}" id="eye3d-btn-cross" title="Sagittal Cutaway Cross-Section">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>
              <span>Cross-Section</span>
            </button>
          </div>

          <div class="eye3d-toolbar-divider"></div>

          <!-- Layer Dissection Dropdown -->
          <div class="eye3d-layer-selector">
            <span class="eye3d-tool-label">Layer:</span>
            <select id="eye3d-layer-select" class="eye3d-select">
              <option value="all">All Layers</option>
              <option value="optical">Optical Path (Cornea + Lens + Vitreous)</option>
              <option value="outer">Outer Coat (Cornea + Sclera)</option>
              <option value="uvea">Uvea (Iris + Ciliary Body)</option>
              <option value="retina">Neurosensory (Retina + Optic Nerve)</option>
            </select>
          </div>

          <div class="eye3d-toolbar-divider"></div>

          <!-- Quick Structure Focus -->
          <div class="eye3d-focus-selector">
            <span class="eye3d-tool-label">Target:</span>
            <select id="eye3d-focus-select" class="eye3d-select">
              <option value="cornea">Cornea</option>
              <option value="lens" selected>Crystalline Lens</option>
              <option value="iris">Iris & Pupil</option>
              <option value="retina">Retina</option>
              <option value="macula">Macula / Fovea</option>
              <option value="optic-nerve">Optic Nerve</option>
              <option value="sclera">Sclera</option>
            </select>
          </div>

          <div class="eye3d-toolbar-divider"></div>

          <!-- Reset Camera -->
          <button class="eye3d-btn" id="eye3d-btn-reset" title="Reset Camera View">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><polyline points="3 3 3 8 8 8"/></svg>
            <span>Reset</span>
          </button>

          <!-- Fly Into Retina CTA -->
          <button class="eye3d-btn eye3d-btn-cta" id="eye3d-btn-fly" title="Fly camera through pupil onto the retinal surface">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>
            <span>Fly into Retina</span>
          </button>
        </div>

        <!-- Dynamic Disease Manifestation Slider (Shown for Cataract / Lens) -->
        <div class="eye3d-disease-slider-card" id="eye3d-cataract-controls" style="${this.activeDisease === 'cataract' ? 'display: block;' : 'display: none;'}">
          <div class="flex items-center justify-between" style="margin-bottom: 0.35rem;">
            <span style="font-weight: 700; font-size: 0.78rem; color: #FCD34D;">Cataract Lens Clouding Simulator</span>
            <span id="eye3d-cataract-val" style="font-size: 0.75rem; color: #E8F0FC; font-weight: 800;">85% Nuclear Opacity</span>
          </div>
          <input type="range" id="eye3d-cataract-slider" min="10" max="100" value="85" style="width: 100%; accent-color: #F59E0B;">
          <div class="text-xs text-muted" style="margin-top: 0.25rem;">
            Notice how optical ray convergence onto the macula dims and scatters as lens opacification increases.
          </div>
        </div>

        <!-- Floating Anatomical Inspector Panel -->
        <div class="eye3d-inspector-card" id="eye3d-inspector-card">
          <div class="eye3d-inspector-header">
            <div>
              <div class="eye3d-inspector-tag" id="eye3d-insp-category">Anterior Optical Media</div>
              <h3 class="eye3d-inspector-title" id="eye3d-insp-name">Crystalline Lens</h3>
              <div class="eye3d-inspector-latin" id="eye3d-insp-latin">Lens Crystallina</div>
            </div>
            <button class="eye3d-insp-close" id="eye3d-insp-close" title="Minimize Panel" aria-label="Close panel">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="eye3d-inspector-body">
            <div class="eye3d-metric-box">
              <div class="eye3d-metric-label">Refractive / Optical Power</div>
              <div class="eye3d-metric-val" id="eye3d-insp-power">15 - 20 Diopters (Accommodation)</div>
            </div>

            <div class="eye3d-metric-box">
              <div class="eye3d-metric-label">Histological Strata & Subcomponents</div>
              <div class="eye3d-metric-desc" id="eye3d-insp-layers">Elastic Capsule, Subcapsular Epithelium, Cortex, Adult Nucleus</div>
            </div>

            <div class="eye3d-section-title">Clinical Function</div>
            <p class="eye3d-text" id="eye3d-insp-role">
              Biconvex transparent structure that dynamically shifts focal length to converge light onto the fovea centralis.
            </p>

            <div class="eye3d-section-title" style="color: #00E5D3;">Associated Pathologies</div>
            <p class="eye3d-text" id="eye3d-insp-disease" style="color: #E2E8F0;">
              Nuclear / Cortical Cataract, Presbyopia, Lens Subluxation
            </p>
          </div>
        </div>

        <!-- 3D Hint overlay -->
        <div class="eye3d-drag-hint">
          <span>Left Click + Drag to Rotate &middot; Scroll to Zoom &middot; Right Click to Pan</span>
        </div>
      </div>
    `;
  },

  /**
   * Initializes the Three.js WebGL Scene
   */
  _initThreeScene() {
    const canvasWrap = document.getElementById('eye3d-canvas-container');
    if (!canvasWrap) return;

    const width = canvasWrap.clientWidth || 900;
    const height = canvasWrap.clientHeight || 580;

    // 1. Scene & Local Clipping Plane for Sagittal Cross-Section
    this.scene = new THREE.Scene();
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);

    // 2. Camera: Positioned looking directly into sagittal cut opening by default
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    if (this.isCrossSection) {
      this.camera.position.set(4.8, 0.4, 3.8);
    } else {
      this.camera.position.set(0, 0.3, 7.2);
    }

    // 3. WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.localClippingEnabled = true;
    canvasWrap.appendChild(this.renderer.domElement);

    // 4. OrbitControls with centered target
    if (window.THREE.OrbitControls) {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.minDistance = 2.8;
      this.controls.maxDistance = 14.0;
      this.controls.maxPolarAngle = Math.PI * 0.95;
      this.controls.autoRotate = false;
      this.controls.target.set(0, 0, 0);
    }

    // 5. Lighting Setup with Interior Cut Illumination
    const ambientLight = new THREE.AmbientLight(0x405070, 1.4);
    this.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight1.position.set(5, 8, 7);
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x00B4FF, 1.5);
    dirLight2.position.set(-6, -3, -6);
    this.scene.add(dirLight2);

    const frontLight = new THREE.DirectionalLight(0x00E5D3, 1.0);
    frontLight.position.set(0, 0, 8);
    this.scene.add(frontLight);

    // Direct lighting into the sagittal cross-section opening (+X face)
    const cutDirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    cutDirLight.position.set(8, 2, 2);
    this.scene.add(cutDirLight);

    const cutPointLight = new THREE.PointLight(0xF8FAFC, 1.4, 15);
    cutPointLight.position.set(2.2, 0.4, 0.5);
    this.scene.add(cutPointLight);

    // 6. Build Anatomical Eye Globe Meshes & Cross-Section Cut Caps
    this._buildEyeMeshes();

    // 7. Raycaster for Hover & Click Selection
    this._initRaycaster();

    // 8. Start Render Loop (Stationary, user-orbit controlled)
    const animate = () => {
      if (!this.isMounted) return;
      this.animId = requestAnimationFrame(animate);

      if (this.controls) this.controls.update();

      // Eye remains stationary so cross section does not spin or tear
      this.renderer.render(this.scene, this.camera);
    };
    animate();

    // Resize handler
    window.addEventListener('resize', this._onResize.bind(this));
  },

  /**
   * Procedural Generation of Accurate Human Eye Anatomy in Three.js
   */
  _buildEyeMeshes() {
    this.eyeGroup = new THREE.Group();
    this.interactiveMeshes = [];

    const clippingPlanes = this.isCrossSection ? [this.clipPlane] : [];

    // -------------------------------------------------------------
    // A. SCLERA (Outer White Tough Fibrous Coat with Limbus Aperture)
    // -------------------------------------------------------------
    const scleraGeo = new THREE.SphereGeometry(2.0, 64, 48, 0, Math.PI * 2, 0.65, Math.PI - 0.65);
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xF8FAFC,
      roughness: 0.35,
      metalness: 0.04,
      clippingPlanes: clippingPlanes,
      clipShadows: true,
      side: THREE.DoubleSide
    });
    this.scleraMesh = new THREE.Mesh(scleraGeo, scleraMat);
    this.scleraMesh.rotation.x = Math.PI / 2;
    this.scleraMesh.name = 'sclera';
    this.scleraMesh.userData = { id: 'sclera', name: 'Sclera', layer: 'outer' };
    this.eyeGroup.add(this.scleraMesh);
    this.interactiveMeshes.push(this.scleraMesh);

    // -------------------------------------------------------------
    // B. CORNEA (Anterior Transparent Refractive Window)
    // -------------------------------------------------------------
    const corneaGeo = new THREE.SphereGeometry(1.35, 48, 32, 0, Math.PI * 2, 0, 0.75);
    const corneaMat = new THREE.MeshStandardMaterial({
      color: 0xA5F3FC,
      transparent: true,
      opacity: 0.38,
      roughness: 0.05,
      metalness: 0.15,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.corneaMesh = new THREE.Mesh(corneaGeo, corneaMat);
    this.corneaMesh.rotation.x = Math.PI / 2;
    this.corneaMesh.position.set(0, 0, 1.15);
    this.corneaMesh.name = 'cornea';
    this.corneaMesh.userData = { id: 'cornea', name: 'Cornea', layer: 'optical' };
    this.eyeGroup.add(this.corneaMesh);
    this.interactiveMeshes.push(this.corneaMesh);

    // -------------------------------------------------------------
    // C. IRIS & PUPIL (Muscular Pigmented Diaphragm)
    // -------------------------------------------------------------
    const irisGeo = new THREE.RingGeometry(0.44, 1.22, 64);
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x0284C7, // Clinical sapphire/cerulean iris
      roughness: 0.5,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.irisMesh = new THREE.Mesh(irisGeo, irisMat);
    this.irisMesh.position.set(0, 0, 1.5);
    this.irisMesh.name = 'iris';
    this.irisMesh.userData = { id: 'iris', name: 'Iris', layer: 'uvea' };
    this.eyeGroup.add(this.irisMesh);
    this.interactiveMeshes.push(this.irisMesh);

    // Dark Limbal Ring Junction between cornea and sclera
    const limbusGeo = new THREE.TorusGeometry(1.22, 0.045, 16, 64);
    const limbusMat = new THREE.MeshStandardMaterial({
      color: 0x0F172A,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    const limbusMesh = new THREE.Mesh(limbusGeo, limbusMat);
    limbusMesh.position.set(0, 0, 1.5);
    this.eyeGroup.add(limbusMesh);

    // -------------------------------------------------------------
    // D. CRYSTALLINE LENS (Biconvex Dynamic Optical Element)
    // -------------------------------------------------------------
    const lensGeo = new THREE.SphereGeometry(0.72, 36, 32);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xE0F2FE,
      transparent: true,
      opacity: 0.38,
      roughness: 0.1,
      metalness: 0.05,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.lensMesh = new THREE.Mesh(lensGeo, lensMat);
    this.lensMesh.scale.set(1.0, 1.0, 0.42); // Biconvex squash
    this.lensMesh.position.set(0, 0, 1.22);
    this.lensMesh.name = 'lens';
    this.lensMesh.userData = { id: 'lens', name: 'Crystalline Lens', layer: 'optical' };
    this.eyeGroup.add(this.lensMesh);
    this.interactiveMeshes.push(this.lensMesh);

    // -------------------------------------------------------------
    // E. CILIARY BODY & ZONULES (Lens Suspension)
    // -------------------------------------------------------------
    const ciliaryGeo = new THREE.TorusGeometry(1.1, 0.1, 16, 64);
    const ciliaryMat = new THREE.MeshStandardMaterial({
      color: 0x7F1D1D,
      roughness: 0.7,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.ciliaryMesh = new THREE.Mesh(ciliaryGeo, ciliaryMat);
    this.ciliaryMesh.position.set(0, 0, 1.22);
    this.ciliaryMesh.userData = { id: 'iris', name: 'Ciliary Body', layer: 'uvea' };
    this.eyeGroup.add(this.ciliaryMesh);

    // -------------------------------------------------------------
    // F. VITREOUS BODY (Posterior Gel Cavity)
    // -------------------------------------------------------------
    const vitGeo = new THREE.SphereGeometry(1.90, 32, 32);
    const vitMat = new THREE.MeshStandardMaterial({
      color: 0x38BDF8,
      transparent: true,
      opacity: 0.06,
      roughness: 0.05,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.vitreousMesh = new THREE.Mesh(vitGeo, vitMat);
    this.vitreousMesh.name = 'vitreous';
    this.vitreousMesh.userData = { id: 'vitreous', name: 'Vitreous Body', layer: 'optical' };
    this.eyeGroup.add(this.vitreousMesh);

    // -------------------------------------------------------------
    // G. CHOROID (Middle Vascular Layer - DoubleSide for visible interior)
    // -------------------------------------------------------------
    const choroidGeo = new THREE.SphereGeometry(1.95, 48, 48);
    const choroidMat = new THREE.MeshStandardMaterial({
      color: 0x451A03,
      roughness: 0.8,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.choroidMesh = new THREE.Mesh(choroidGeo, choroidMat);
    this.choroidMesh.rotation.x = Math.PI / 2;
    this.choroidMesh.userData = { id: 'sclera', name: 'Choroid', layer: 'uvea' };
    this.eyeGroup.add(this.choroidMesh);

    // -------------------------------------------------------------
    // H. RETINA (Inner Neurosensory Fundus Lining - DoubleSide for visible bowl)
    // -------------------------------------------------------------
    const retinaGeo = new THREE.SphereGeometry(1.92, 64, 48, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72);
    const retinaMat = new THREE.MeshStandardMaterial({
      color: 0xB91C1C, // Rich fundus warm red
      roughness: 0.55,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.retinaMesh = new THREE.Mesh(retinaGeo, retinaMat);
    this.retinaMesh.rotation.x = Math.PI / 2;
    this.retinaMesh.name = 'retina';
    this.retinaMesh.userData = { id: 'retina', name: 'Retina', layer: 'retina' };
    this.eyeGroup.add(this.retinaMesh);
    this.interactiveMeshes.push(this.retinaMesh);

    // Optic Disc Marker inside the eye
    const discGeo = new THREE.CircleGeometry(0.2, 32);
    const discMat = new THREE.MeshBasicMaterial({ color: 0xFDE047, side: THREE.DoubleSide });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.position.set(-0.52, 0.08, -1.90);
    discMesh.rotation.y = Math.PI;
    discMesh.name = 'optic-nerve';
    discMesh.userData = { id: 'optic-nerve', name: 'Optic Disc', layer: 'retina' };
    this.eyeGroup.add(discMesh);
    this.interactiveMeshes.push(discMesh);

    // Macula / Fovea Marker inside the eye
    const maculaGeo = new THREE.CircleGeometry(0.24, 32);
    const maculaMat = new THREE.MeshBasicMaterial({ color: 0x78281F, side: THREE.DoubleSide });
    const maculaMesh = new THREE.Mesh(maculaGeo, maculaMat);
    maculaMesh.position.set(0.44, -0.08, -1.91);
    maculaMesh.rotation.y = Math.PI;
    maculaMesh.name = 'macula';
    maculaMesh.userData = { id: 'macula', name: 'Macula', layer: 'retina' };
    this.eyeGroup.add(maculaMesh);
    this.interactiveMeshes.push(maculaMesh);

    // -------------------------------------------------------------
    // I. OPTIC NERVE CORD (Posterior Sheath Exit)
    // -------------------------------------------------------------
    const nerveGeo = new THREE.CylinderGeometry(0.34, 0.38, 1.8, 32);
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xCBD5E1,
      roughness: 0.6,
      clippingPlanes: clippingPlanes,
      side: THREE.DoubleSide
    });
    this.opticNerveMesh = new THREE.Mesh(nerveGeo, nerveMat);
    this.opticNerveMesh.position.set(-0.52, 0.08, -2.7);
    this.opticNerveMesh.rotation.x = Math.PI * 0.5;
    this.opticNerveMesh.name = 'optic-nerve';
    this.opticNerveMesh.userData = { id: 'optic-nerve', name: 'Optic Nerve', layer: 'retina' };
    this.eyeGroup.add(this.opticNerveMesh);
    this.interactiveMeshes.push(this.opticNerveMesh);

    // -------------------------------------------------------------
    // J. OPTICAL RAY BEAM (Ray-Tracing Path to Fovea)
    // -------------------------------------------------------------
    const rayGeo = new THREE.ConeGeometry(0.44, 3.0, 32, 1, true);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x00E5D3,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.opticalRayMesh = new THREE.Mesh(rayGeo, rayMat);
    this.opticalRayMesh.position.set(0.15, -0.04, -0.35);
    this.opticalRayMesh.rotation.x = -Math.PI * 0.5;
    this.opticalRayMesh.name = 'optical-ray';
    this.eyeGroup.add(this.opticalRayMesh);

    // -------------------------------------------------------------
    // K. ANATOMICAL SAGITTAL CROSS-SECTION CUT CAPS
    // Realistic multi-layered thickness rims in the cut plane (x = 0)
    // -------------------------------------------------------------
    this._buildCrossSectionCaps();

    this.scene.add(this.eyeGroup);
  },

  /**
   * Constructs anatomical cross-section cut caps in the sagittal cut plane (x = 0).
   * Shows true wall thickness for Sclera, Choroid, Retina, Cornea, Iris leaves,
   * Crystalline Lens slice with nucleus, and Optic Nerve sheath with central retinal vessels.
   */
  _buildCrossSectionCaps() {
    this.crossSectionGroup = new THREE.Group();
    this.crossSectionGroup.name = 'crossSectionCaps';

    // Helper to create and position a cap mesh from a 2D Shape in (z, y) coordinates
    const makeCapMesh = (shape, material, name, id = null) => {
      const geo = new THREE.ShapeGeometry(shape, 32);
      const mesh = new THREE.Mesh(geo, material);
      // Rotate so local X (z-coord) maps to world Z, and normal faces +X
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(-0.002, 0, 0); // Positioned slightly on preserved side of cut plane (x <= 0)
      mesh.name = name;
      mesh.userData = { isCrossSectionCap: true };
      if (id) {
        mesh.userData.id = id;
        mesh.userData.name = name;
        this.interactiveMeshes.push(mesh);
      }
      return mesh;
    };

    // 1. Sclera Cut Rim (Thick white fibrous collagen coat)
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xF8FAFC,
      roughness: 0.35,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    // Superior sclera wall arc (between limbus at angle 0.65 and optic nerve opening at angle 2.92)
    const scleraUpper = new THREE.Shape();
    scleraUpper.absarc(0, 0, 2.02, 0.65, 2.92, false);
    scleraUpper.lineTo(1.92 * Math.cos(2.92), 1.92 * Math.sin(2.92));
    scleraUpper.absarc(0, 0, 1.92, 2.92, 0.65, true);
    scleraUpper.closePath();
    this.crossSectionGroup.add(makeCapMesh(scleraUpper, scleraMat, 'Sclera Cut Cap', 'sclera'));

    // Inferior sclera wall arc (between limbus at angle -0.65 and optic nerve opening at angle -2.92)
    const scleraLower = new THREE.Shape();
    scleraLower.absarc(0, 0, 2.02, -0.65, -2.92, true);
    scleraLower.lineTo(1.92 * Math.cos(-2.92), 1.92 * Math.sin(-2.92));
    scleraLower.absarc(0, 0, 1.92, -2.92, -0.65, false);
    scleraLower.closePath();
    this.crossSectionGroup.add(makeCapMesh(scleraLower, scleraMat, 'Sclera Cut Cap', 'sclera'));

    // 2. Choroid Cut Rim (Dark vascular melanin uveal layer)
    const choroidMat = new THREE.MeshStandardMaterial({
      color: 0x381E11,
      roughness: 0.75,
      side: THREE.DoubleSide
    });

    const choroidUpper = new THREE.Shape();
    choroidUpper.absarc(0, 0, 1.92, 0.68, 2.90, false);
    choroidUpper.lineTo(1.86 * Math.cos(2.90), 1.86 * Math.sin(2.90));
    choroidUpper.absarc(0, 0, 1.86, 2.90, 0.68, true);
    choroidUpper.closePath();
    this.crossSectionGroup.add(makeCapMesh(choroidUpper, choroidMat, 'Choroid Cut Cap', 'sclera'));

    const choroidLower = new THREE.Shape();
    choroidLower.absarc(0, 0, 1.92, -0.68, -2.90, true);
    choroidLower.lineTo(1.86 * Math.cos(-2.90), 1.86 * Math.sin(-2.90));
    choroidLower.absarc(0, 0, 1.86, -2.90, -0.68, false);
    choroidLower.closePath();
    this.crossSectionGroup.add(makeCapMesh(choroidLower, choroidMat, 'Choroid Cut Cap', 'sclera'));

    // 3. Retina Cut Rim (Sensory neuroretinal layer lining)
    const retinaMat = new THREE.MeshStandardMaterial({
      color: 0xDC2626,
      roughness: 0.5,
      emissive: 0x300505,
      side: THREE.DoubleSide
    });

    const retinaUpper = new THREE.Shape();
    retinaUpper.absarc(0, 0, 1.86, 1.15, 2.85, false);
    retinaUpper.lineTo(1.80 * Math.cos(2.85), 1.80 * Math.sin(2.85));
    retinaUpper.absarc(0, 0, 1.80, 2.85, 1.15, true);
    retinaUpper.closePath();
    this.crossSectionGroup.add(makeCapMesh(retinaUpper, retinaMat, 'Retina Cut Cap', 'retina'));

    const retinaLower = new THREE.Shape();
    retinaLower.absarc(0, 0, 1.86, -1.15, -2.85, true);
    retinaLower.lineTo(1.80 * Math.cos(-2.85), 1.80 * Math.sin(-2.85));
    retinaLower.absarc(0, 0, 1.80, -2.85, -1.15, false);
    retinaLower.closePath();
    this.crossSectionGroup.add(makeCapMesh(retinaLower, retinaMat, 'Retina Cut Cap', 'retina'));

    // 4. Cornea Cut Profile Rim (Anterior clear refractive dome)
    const corneaMat = new THREE.MeshStandardMaterial({
      color: 0xBAE6FD,
      transparent: true,
      opacity: 0.65,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.DoubleSide
    });

    const corneaShape = new THREE.Shape();
    corneaShape.moveTo(1.58, 1.21);
    corneaShape.quadraticCurveTo(2.15, 0.90, 2.48, 0.0);
    corneaShape.quadraticCurveTo(2.15, -0.90, 1.58, -1.21);
    corneaShape.lineTo(1.56, -1.13);
    corneaShape.quadraticCurveTo(2.07, -0.82, 2.39, 0.0);
    corneaShape.quadraticCurveTo(2.07, 0.82, 1.56, 1.13);
    corneaShape.closePath();
    this.crossSectionGroup.add(makeCapMesh(corneaShape, corneaMat, 'Cornea Cut Cap', 'cornea'));

    // 5. Iris Profile Leaves (Diaphragm leaves)
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x0284C7,
      roughness: 0.5,
      side: THREE.DoubleSide
    });

    const irisUpper = new THREE.Shape();
    irisUpper.moveTo(1.47, 1.22);
    irisUpper.lineTo(1.53, 1.22);
    irisUpper.lineTo(1.53, 0.44);
    irisUpper.lineTo(1.47, 0.44);
    irisUpper.closePath();
    this.crossSectionGroup.add(makeCapMesh(irisUpper, irisMat, 'Iris Cut Cap', 'iris'));

    const irisLower = new THREE.Shape();
    irisLower.moveTo(1.47, -0.44);
    irisLower.lineTo(1.53, -0.44);
    irisLower.lineTo(1.53, -1.22);
    irisLower.lineTo(1.47, -1.22);
    irisLower.closePath();
    this.crossSectionGroup.add(makeCapMesh(irisLower, irisMat, 'Iris Cut Cap', 'iris'));

    // 6. Crystalline Lens Biconvex Cut Cap & Nucleus
    const lensShape = new THREE.Shape();
    lensShape.ellipse(1.22, 0, 0.30, 0.72, 0, Math.PI * 2, false);
    const lensCutMat = new THREE.MeshStandardMaterial({
      color: 0xBAE6FD,
      transparent: true,
      opacity: 0.65,
      roughness: 0.15,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    this.lensCutCap = makeCapMesh(lensShape, lensCutMat, 'Lens Cut Cap', 'lens');
    this.crossSectionGroup.add(this.lensCutCap);

    const nucleusShape = new THREE.Shape();
    nucleusShape.ellipse(1.22, 0, 0.17, 0.42, 0, Math.PI * 2, false);
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: 0x7DD3FC,
      transparent: true,
      opacity: 0.8,
      roughness: 0.2,
      side: THREE.DoubleSide
    });
    this.lensNucleusCap = makeCapMesh(nucleusShape, nucleusMat, 'Lens Nucleus Cap', 'lens');
    this.crossSectionGroup.add(this.lensNucleusCap);

    // 7. Optic Nerve Sheath Cut Cap & Central Retinal Vessels
    const nerveShape = new THREE.Shape();
    nerveShape.ellipse(-2.70, 0.08, 0.36, 0.36, 0, Math.PI * 2, false);
    const nerveCutMat = new THREE.MeshStandardMaterial({
      color: 0xCBD5E1,
      roughness: 0.6,
      side: THREE.DoubleSide
    });
    this.crossSectionGroup.add(makeCapMesh(nerveShape, nerveCutMat, 'Optic Nerve Cut Cap', 'optic-nerve'));

    // Central Retinal Artery (Bright red dot)
    const craShape = new THREE.Shape();
    craShape.ellipse(-2.68, 0.14, 0.055, 0.055, 0, Math.PI * 2, false);
    const craMat = new THREE.MeshBasicMaterial({ color: 0xEF4444, side: THREE.DoubleSide });
    this.crossSectionGroup.add(makeCapMesh(craShape, craMat, 'Central Retinal Artery'));

    // Central Retinal Vein (Deep blue dot)
    const crvShape = new THREE.Shape();
    crvShape.ellipse(-2.72, 0.02, 0.055, 0.055, 0, Math.PI * 2, false);
    const crvMat = new THREE.MeshBasicMaterial({ color: 0x2563EB, side: THREE.DoubleSide });
    this.crossSectionGroup.add(makeCapMesh(crvShape, crvMat, 'Central Retinal Vein'));

    // Set initial visibility according to isCrossSection
    this.crossSectionGroup.visible = this.isCrossSection;
    this.eyeGroup.add(this.crossSectionGroup);
  },

  /**
   * Initializes raycasting for hover highlights & click inspector
   */
  _initRaycaster() {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let hoveredMesh = null;

    const getMousePos = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((e.clientY - rect.top) / rect.height) * 2 + 1
      };
    };

    this.renderer.domElement.addEventListener('mousemove', (e) => {
      const pos = getMousePos(e);
      mouse.x = pos.x;
      mouse.y = pos.y;

      raycaster.setFromCamera(mouse, this.camera);
      const intersects = raycaster.intersectObjects(this.interactiveMeshes);

      if (intersects.length > 0) {
        const hit = intersects[0].object;
        if (hoveredMesh !== hit) {
          if (hoveredMesh && hoveredMesh.material && hoveredMesh.material.emissive) {
            hoveredMesh.material.emissive.setHex(0x000000);
          }
          hoveredMesh = hit;
          if (hoveredMesh.material && hoveredMesh.material.emissive) {
            hoveredMesh.material.emissive.setHex(0x003366);
          }
          this.renderer.domElement.style.cursor = 'pointer';
        }
      } else {
        if (hoveredMesh && hoveredMesh.material && hoveredMesh.material.emissive) {
          hoveredMesh.material.emissive.setHex(0x000000);
        }
        hoveredMesh = null;
        this.renderer.domElement.style.cursor = 'default';
      }
    });

    this.renderer.domElement.addEventListener('click', (e) => {
      const pos = getMousePos(e);
      mouse.x = pos.x;
      mouse.y = pos.y;

      raycaster.setFromCamera(mouse, this.camera);
      const intersects = raycaster.intersectObjects(this.interactiveMeshes);

      if (intersects.length > 0) {
        const hit = intersects[0].object;
        const structId = hit.userData.id || hit.name;
        if (structId && this.anatomyData[structId]) {
          this.selectStructure(structId);
        }
      }
    });
  },

  /**
   * Binds UI toolbar button events
   */
  _bindControls() {
    // 1. Whole Eye vs Cross Section
    const btnWhole = document.getElementById('eye3d-btn-whole');
    const btnCross = document.getElementById('eye3d-btn-cross');
    if (btnWhole && btnCross) {
      btnWhole.addEventListener('click', () => {
        this.setCrossSection(false);
        btnWhole.classList.add('active');
        btnCross.classList.remove('active');
      });
      btnCross.addEventListener('click', () => {
        this.setCrossSection(true);
        btnCross.classList.add('active');
        btnWhole.classList.remove('active');
      });
    }

    // 2. Layer Dissection
    const layerSelect = document.getElementById('eye3d-layer-select');
    if (layerSelect) {
      layerSelect.addEventListener('change', (e) => {
        this.isolateLayer(e.target.value);
      });
    }

    // 3. Focus Target
    const focusSelect = document.getElementById('eye3d-focus-select');
    if (focusSelect) {
      focusSelect.addEventListener('change', (e) => {
        this.selectStructure(e.target.value);
      });
    }

    // 4. Reset Camera
    const btnReset = document.getElementById('eye3d-btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => this.resetCamera());
    }

    // 5. Cataract Slider
    const catSlider = document.getElementById('eye3d-cataract-slider');
    const catVal = document.getElementById('eye3d-cataract-val');
    if (catSlider && catVal) {
      catSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.cataractSeverity = val / 100;
        catVal.textContent = `${val}% Nuclear Opacity`;
        this._updateCataractMaterial();
      });
    }

    // 6. Fly into Retina
    const btnFly = document.getElementById('eye3d-btn-fly');
    if (btnFly) {
      btnFly.addEventListener('click', () => this.flyIntoRetina());
    }

    // 7. Inspector Close
    const inspClose = document.getElementById('eye3d-insp-close');
    const inspCard = document.getElementById('eye3d-inspector-card');
    if (inspClose && inspCard) {
      inspClose.addEventListener('click', () => {
        inspCard.style.display = 'none';
      });
    }
  },

  /**
   * Toggles Sagittal Cross-Section Cutaway View & Caps
   */
  setCrossSection(enabled) {
    this.isCrossSection = enabled;
    const planes = enabled ? [this.clipPlane] : [];

    this.eyeGroup.traverse((obj) => {
      if (obj.isMesh && obj.material && !obj.userData?.isCrossSectionCap) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => { m.clippingPlanes = planes; m.needsUpdate = true; });
        } else {
          obj.material.clippingPlanes = planes;
          obj.material.needsUpdate = true;
        }
      }
    });

    if (this.crossSectionGroup) {
      this.crossSectionGroup.visible = enabled;
    }

    // When cross-section is active, position camera to look right into the cut opening
    if (enabled && this.controls) {
      this.animateCameraTo({ x: 4.8, y: 0.4, z: 3.8 }, { x: 0, y: 0, z: 0 }, 900);
    } else if (!enabled && this.controls) {
      this.animateCameraTo({ x: 0, y: 0.3, z: 7.2 }, { x: 0, y: 0, z: 0 }, 800);
    }
  },

  /**
   * Layer Isolation (All, Optical Path, Outer Coat, Uvea, Neurosensory)
   */
  isolateLayer(layerName) {
    this.activeLayer = layerName;
    this.eyeGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData && obj.userData.layer) {
        if (layerName === 'all' || obj.userData.layer === layerName) {
          obj.visible = true;
        } else {
          obj.visible = false;
        }
      }
    });
  },

  /**
   * Selects an anatomical structure & updates HUD
   */
  selectStructure(structId, animateCamera = true) {
    const data = this.anatomyData[structId];
    if (!data) return;

    this.selectedStructure = structId;

    // Update Dropdown
    const focusSelect = document.getElementById('eye3d-focus-select');
    if (focusSelect) focusSelect.value = structId;

    // Update HUD
    const inspCard = document.getElementById('eye3d-inspector-card');
    if (inspCard) {
      inspCard.style.display = 'block';
      document.getElementById('eye3d-insp-category').textContent = data.category;
      document.getElementById('eye3d-insp-name').textContent = data.name;
      document.getElementById('eye3d-insp-latin').textContent = data.latin;
      document.getElementById('eye3d-insp-power').textContent = data.power;
      document.getElementById('eye3d-insp-layers').textContent = data.layers;
      document.getElementById('eye3d-insp-role').textContent = data.clinicalRole;
      document.getElementById('eye3d-insp-disease').textContent = data.diseaseAssociation;
    }

    // Camera animation only if requested
    if (animateCamera && data.focusPos) {
      this.animateCameraTo(data.focusPos, { x: 0, y: 0, z: 0 }, 900);
    }
  },

  /**
   * Applies disease-linked 3D manifestations
   */
  applyDisease(diseaseId, animateCamera = false) {
    this.activeDisease = diseaseId.toLowerCase();

    const catCard = document.getElementById('eye3d-cataract-controls');

    if (this.activeDisease === 'cataract') {
      if (catCard) catCard.style.display = 'block';
      this.selectStructure('lens', animateCamera);
      this._updateCataractMaterial();
    } else {
      if (catCard) catCard.style.display = 'none';
      // Reset lens to pristine clear
      if (this.lensMesh) {
        this.lensMesh.material.color.setHex(0xE0F2FE);
        this.lensMesh.material.opacity = 0.35;
        this.lensMesh.material.roughness = 0.1;
        this.lensMesh.material.emissive.setHex(0x000000);
      }
      if (this.lensCutCap && this.lensCutCap.material) {
        this.lensCutCap.material.color.setHex(0xBAE6FD);
        this.lensCutCap.material.opacity = 0.65;
      }
      if (this.lensNucleusCap && this.lensNucleusCap.material) {
        this.lensNucleusCap.material.color.setHex(0x7DD3FC);
        this.lensNucleusCap.material.opacity = 0.8;
      }
      if (this.opticalRayMesh) {
        this.opticalRayMesh.material.opacity = 0.22;
        this.opticalRayMesh.material.color.setHex(0x00E5D3);
      }

      if (this.activeDisease === 'glaucoma') {
        this.selectStructure('optic-nerve', animateCamera);
      } else if (this.activeDisease === 'amd') {
        this.selectStructure('macula', animateCamera);
      } else if (this.activeDisease === 'diabetes' || this.activeDisease === 'hypertension') {
        this.selectStructure('retina', animateCamera);
      } else {
        this.selectStructure('cornea', animateCamera);
      }
    }
  },

  /**
   * Updates Cataract Lens Clouding dynamically
   */
  _updateCataractMaterial() {
    if (!this.lensMesh) return;
    const sev = this.cataractSeverity;

    // Turns lens amber/milky and opaque
    this.lensMesh.material.color.setHex(0xD97706);
    this.lensMesh.material.opacity = 0.3 + sev * 0.65;
    this.lensMesh.material.roughness = 0.2 + sev * 0.6;
    this.lensMesh.material.emissive.setHex(0x78350F);
    this.lensMesh.material.emissiveIntensity = sev * 0.4;

    // Update cross-section lens cut cap if present
    if (this.lensCutCap && this.lensCutCap.material) {
      this.lensCutCap.material.color.setHex(0xD97706);
      this.lensCutCap.material.opacity = 0.4 + sev * 0.55;
    }
    if (this.lensNucleusCap && this.lensNucleusCap.material) {
      this.lensNucleusCap.material.color.setHex(0xB45309);
      this.lensNucleusCap.material.opacity = 0.6 + sev * 0.38;
    }

    // Optical beam dims & scatters
    if (this.opticalRayMesh) {
      this.opticalRayMesh.material.opacity = Math.max(0.04, 0.25 * (1 - sev * 0.8));
      this.opticalRayMesh.material.color.setHex(0xF59E0B);
    }
  },

  /**
   * Resets Camera to default orbit
   */
  resetCamera() {
    if (this.isCrossSection) {
      this.animateCameraTo({ x: 4.8, y: 0.4, z: 3.8 }, { x: 0, y: 0, z: 0 }, 800);
    } else {
      this.animateCameraTo({ x: 0, y: 0.3, z: 7.2 }, { x: 0, y: 0, z: 0 }, 800);
    }
  },

  /**
   * Cinematic Fly-to-Retina Transition
   * Camera dives smoothly through the cornea and pupil into the vitreous onto the fundus,
   * then triggers EyeExplorer.setMode('disease') to switch to 2D Retinal Hotspots.
   */
  flyIntoRetina() {
    const startPos = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z };
    const endPos = { x: 0, y: 0, z: -1.2 };
    const duration = 1400;
    const startTime = performance.now();

    const flyAnim = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease in-out cubic
      const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      this.camera.position.x = startPos.x + (endPos.x - startPos.x) * ease;
      this.camera.position.y = startPos.y + (endPos.y - startPos.y) * ease;
      this.camera.position.z = startPos.z + (endPos.z - startPos.z) * ease;

      if (progress < 1) {
        requestAnimationFrame(flyAnim);
      } else {
        // Transition to 2D Fundus Disease Mode
        if (window.EyeExplorer) {
          window.EyeExplorer.setMode('disease');
        }
      }
    };
    requestAnimationFrame(flyAnim);
  },

  /**
   * Smooth Camera Tween Helper
   */
  animateCameraTo(targetPos, lookAtPos, duration = 800) {
    const startPos = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z };
    const startTime = performance.now();

    const tween = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress < 0.5 ? 2 * progress * progress : -1 + (4 - 2 * progress) * progress;

      this.camera.position.x = startPos.x + (targetPos.x - startPos.x) * ease;
      this.camera.position.y = startPos.y + (targetPos.y - startPos.y) * ease;
      this.camera.position.z = startPos.z + (targetPos.z - startPos.z) * ease;

      if (this.controls && lookAtPos) {
        this.controls.target.set(lookAtPos.x, lookAtPos.y, lookAtPos.z);
      }

      if (progress < 1) {
        requestAnimationFrame(tween);
      }
    };
    requestAnimationFrame(tween);
  },

  _onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const canvasWrap = document.getElementById('eye3d-canvas-container');
    if (!canvasWrap) return;
    const width = canvasWrap.clientWidth;
    const height = canvasWrap.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
};

window.Eye3DLab = Eye3DLab;
