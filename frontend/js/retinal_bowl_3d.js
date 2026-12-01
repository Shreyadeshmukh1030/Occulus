/**
 * OCCULUS — 3D Retinal Bowl & Fundus Hemisphere Viewer
 * Projects 2D fundus photographs onto an anatomically concave 3D retinal bowl,
 * allowing ophthalmologists to examine retinal curvature, vascular paths, and depth.
 */

const RetinalBowl3D = {
  container: null,
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  bowlMesh: null,
  textureLoader: null,
  currentImageSrc: null,
  isMounted: false,
  animId: null,

  init(containerId = 'retinal-bowl-3d-container') {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.container.innerHTML = '';
    const width = this.container.clientWidth || 500;
    const height = this.container.clientHeight || 450;

    // 1. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 4.2);

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    // 3. OrbitControls
    if (window.THREE.OrbitControls) {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.minDistance = 2.0;
      this.controls.maxDistance = 8.0;
    }

    // 4. Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.8);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(2, 4, 5);
    this.scene.add(dirLight);

    // 5. Texture Loader
    this.textureLoader = new THREE.TextureLoader();

    // 6. Render Loop
    const animate = () => {
      this.animId = requestAnimationFrame(animate);
      if (this.controls) this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    animate();

    this.isMounted = true;
  },

  /**
   * Loads a fundus image onto the 3D retinal hemisphere
   */
  loadFundus(imageSrc) {
    if (!this.isMounted) {
      this.init();
    }
    this.currentImageSrc = imageSrc;

    this.textureLoader.load(imageSrc, (texture) => {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;

      if (this.bowlMesh) {
        this.scene.remove(this.bowlMesh);
      }

      // Concave Retinal Hemisphere Geometry
      // Formed as an inverted hemisphere looking into the posterior fundus
      const bowlGeo = new THREE.SphereGeometry(2.0, 64, 48, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
      const bowlMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.6,
        metalness: 0.05,
        side: THREE.BackSide // Render inside of bowl
      });

      this.bowlMesh = new THREE.Mesh(bowlGeo, bowlMat);
      // Orient concave bowl towards camera
      this.bowlMesh.rotation.x = -Math.PI / 2;
      this.scene.add(this.bowlMesh);

      // Reset camera to look directly into the bowl
      this.camera.position.set(0, 0, 3.8);
      if (this.controls) this.controls.target.set(0, 0, 0);
    });
  },

  reset() {
    if (this.camera && this.controls) {
      this.camera.position.set(0, 0, 3.8);
      this.controls.target.set(0, 0, 0);
    }
  }
};

window.RetinalBowl3D = RetinalBowl3D;
