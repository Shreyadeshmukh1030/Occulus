/**
 * OCCULUS — Landing Page 3D Interactive Floating Eye
 * Interactive Three.js 3D Eye with dynamic optical scan reticle,
 * anatomical depth parallax, and floating holographic callout badges.
 */

const Landing3DEye = {
  container: null,
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  eyeGroup: null,
  reticleRing: null,
  isMounted: false,
  animId: null,

  init() {
    this.container = document.getElementById('landing-3d-eye-container');
    if (!this.container) return;

    if (this.isMounted) {
      this.destroy();
    }

    // Clean any residual canvas elements
    while (this.container.firstChild) {
      this.container.removeChild(this.container.firstChild);
    }

    const width = (this.container.clientWidth > 50) ? this.container.clientWidth : 540;
    const height = (this.container.clientHeight > 50) ? this.container.clientHeight : 450;

    // 1. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.set(0, 0.2, 5.6);

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // 3. OrbitControls
    if (window.THREE && window.THREE.OrbitControls) {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.enableZoom = false; // keep framing
      this.controls.minPolarAngle = Math.PI * 0.2;
      this.controls.maxPolarAngle = Math.PI * 0.8;
    }

    // 4. Lighting - Vivid holographic illumination
    const ambient = new THREE.AmbientLight(0x6080A0, 2.0);
    this.scene.add(ambient);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 2.8);
    dirLight1.position.set(5, 6, 5);
    this.scene.add(dirLight1);

    const cyanRim = new THREE.DirectionalLight(0x00E5D3, 2.5);
    cyanRim.position.set(-5, -2, 4);
    this.scene.add(cyanRim);

    const blueFill = new THREE.DirectionalLight(0x38BDF8, 2.0);
    blueFill.position.set(0, -4, 4);
    this.scene.add(blueFill);

    const backGlow = new THREE.DirectionalLight(0x8B5CF6, 1.5);
    backGlow.position.set(0, 4, -4);
    this.scene.add(backGlow);

    // 5. Build Eye Globe & Reticle
    this._buildGlobe();

    // 6. Parallax on mouse move
    this._bindParallax();

    // 7. Render Loop
    const animate = () => {
      this.animId = requestAnimationFrame(animate);

      if (this.controls) this.controls.update();

      // Continuous subtle ambient rotation
      if (this.eyeGroup) {
        this.eyeGroup.rotation.y += 0.0035;
      }
      if (this.reticleRing) {
        this.reticleRing.rotation.z -= 0.007;
      }

      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    animate();

    this._resizeHandler = () => this._onResize();
    window.addEventListener('resize', this._resizeHandler);
    this.isMounted = true;
  },

  destroy() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
    if (this.renderer) {
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.eyeGroup = null;
    this.reticleRing = null;
    this.isMounted = false;
  },

  _buildGlobe() {
    this.eyeGroup = new THREE.Group();

    // Sclera with open limbus
    const scleraGeo = new THREE.SphereGeometry(1.6, 64, 48, 0, Math.PI * 2, 0.68, Math.PI - 0.68);
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xF8FAFC,
      roughness: 0.25,
      metalness: 0.1,
      side: THREE.DoubleSide
    });
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.rotation.x = Math.PI / 2;
    this.eyeGroup.add(sclera);

    // Cornea Dome
    const corneaGeo = new THREE.SphereGeometry(1.08, 48, 32, 0, Math.PI * 2, 0, 0.75);
    const corneaMat = new THREE.MeshStandardMaterial({
      color: 0xBAE6FD,
      transparent: true,
      opacity: 0.45,
      roughness: 0.04,
      metalness: 0.2,
      side: THREE.DoubleSide
    });
    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    cornea.rotation.x = Math.PI / 2;
    cornea.position.set(0, 0, 0.95);
    this.eyeGroup.add(cornea);

    // Cerulean Iris Ring
    const irisGeo = new THREE.RingGeometry(0.35, 0.98, 64);
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x0284C7,
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 1.2);
    this.eyeGroup.add(iris);

    // Deep Black Pupil
    const pupilGeo = new THREE.CircleGeometry(0.35, 32);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x020617, side: THREE.DoubleSide });
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 1.21);
    this.eyeGroup.add(pupil);

    // Dark Limbal Border Ring
    const limbusGeo = new THREE.TorusGeometry(0.98, 0.035, 16, 64);
    const limbusMat = new THREE.MeshStandardMaterial({ color: 0x0F172A });
    const limbus = new THREE.Mesh(limbusGeo, limbusMat);
    limbus.position.set(0, 0, 1.2);
    this.eyeGroup.add(limbus);

    // Holographic Optical Scan Ring Orbiting Front of Eye
    const reticleGeo = new THREE.RingGeometry(1.8, 1.83, 64);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0x00E5D3,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide
    });
    this.reticleRing = new THREE.Mesh(reticleGeo, reticleMat);
    this.reticleRing.position.set(0, 0, 0.3);
    this.eyeGroup.add(this.reticleRing);

    // Dotted Outer Reticle
    const dotRingGeo = new THREE.RingGeometry(2.05, 2.07, 32);
    const dotRingMat = new THREE.MeshBasicMaterial({
      color: 0x38BDF8,
      transparent: true,
      opacity: 0.45,
      wireframe: true,
      side: THREE.DoubleSide
    });
    const dotRing = new THREE.Mesh(dotRingGeo, dotRingMat);
    dotRing.position.set(0, 0, 0.2);
    this.eyeGroup.add(dotRing);

    // Optic Nerve Cylinder at back
    const nerveGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.4, 32);
    const nerveMat = new THREE.MeshStandardMaterial({ color: 0xCBD5E1, roughness: 0.6 });
    const nerve = new THREE.Mesh(nerveGeo, nerveMat);
    nerve.position.set(-0.35, 0.05, -2.1);
    nerve.rotation.x = Math.PI / 2;
    this.eyeGroup.add(nerve);

    this.scene.add(this.eyeGroup);
  },

  _bindParallax() {
    window.addEventListener('mousemove', (e) => {
      if (!this.eyeGroup) return;
      const xPct = (e.clientX / window.innerWidth) - 0.5;
      const yPct = (e.clientY / window.innerHeight) - 0.5;
      this.eyeGroup.rotation.x = yPct * 0.35;
      this.eyeGroup.position.x = xPct * 0.4;
      this.eyeGroup.position.y = -yPct * 0.3;
    });
  },

  _onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
};

window.Landing3DEye = Landing3DEye;
