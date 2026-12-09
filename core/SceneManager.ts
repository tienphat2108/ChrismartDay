import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface SceneResizePayload {
  width: number;
  height: number;
  pixelRatio: number;
}

export class SceneManager {
  readonly container: HTMLElement;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly interiorGroup: THREE.Group;
  readonly exteriorGroup: THREE.Group;
  readonly celestialGroup: THREE.Group;
  hemiLight!: THREE.HemisphereLight;
  ceilingKeyLight!: THREE.PointLight;
  treeGlowLight!: THREE.PointLight;
  deskLight!: THREE.PointLight;
  earthBounceLight!: THREE.DirectionalLight;
  bedLight!: THREE.PointLight;
  hearthLight!: THREE.PointLight;
  daylightSunLight!: THREE.DirectionalLight;

  private envRT: THREE.WebGLRenderTarget | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeListeners = new Set<(size: SceneResizePayload) => void>();
  private disposableExtras: Array<{ dispose: () => void }> = [];
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050406');

    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.08, 220);
    this.camera.position.set(0.45, 1.58, 2.38);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.className = 'artemis-canvas';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.outline = 'none';
    container.appendChild(canvas);

    // Warm metallic PBR environment reflection for brushed bronze & obsidian tiled floor
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.24;
    envScene.dispose();
    pmrem.dispose();

    // Cleanly separated interior / exterior / celestial scene hierarchy
    this.interiorGroup = new THREE.Group();
    this.interiorGroup.name = 'ArtemisInteriorGroup';
    this.scene.add(this.interiorGroup);

    this.exteriorGroup = new THREE.Group();
    this.exteriorGroup.name = 'ArtemisExteriorGroup';
    this.exteriorGroup.visible = false;
    this.scene.add(this.exteriorGroup);

    this.celestialGroup = new THREE.Group();
    this.celestialGroup.name = 'ArtemisCelestialGroup';
    this.scene.add(this.celestialGroup);

    this.setupLighting();
    this.setupResizeObserver();
  }

  registerDisposable(resource: { dispose: () => void }): void {
    this.disposableExtras.push(resource);
  }

  private setupLighting(): void {
    // Soft cabin hemisphere bounce (ramps smoothly between cozy Night & balanced Day)
    const hemi = new THREE.HemisphereLight('#ffd9a8', '#100b08', 0.22);
    this.interiorGroup.add(hemi);
    this.hemiLight = hemi;

    // Warm main cabin pendant key light — gentle downward pool without washing out corners
    const ceilingKey = new THREE.PointLight('#ffbe78', 5.6, 9.2, 1.75);
    ceilingKey.position.set(0.15, 2.72, 0.05);
    ceilingKey.castShadow = true;
    ceilingKey.shadow.mapSize.set(1024, 1024);
    ceilingKey.shadow.bias = -0.0005;
    ceilingKey.shadow.radius = 3.5;
    this.interiorGroup.add(ceilingKey);
    this.ceilingKeyLight = ceilingKey;

    // Warm localized tree glow fill (dynamically flickers gently in M8)
    const treeGlow = new THREE.PointLight('#ffa84c', 3.8, 4.8, 1.9);
    treeGlow.position.set(-1.95, 1.3, -1.35);
    this.interiorGroup.add(treeGlow);
    this.treeGlowLight = treeGlow;

    // Cozy amber desk lamp fill (focused tight around the desk)
    const deskLight = new THREE.PointLight('#ffc684', 2.6, 3.8, 1.95);
    deskLight.position.set(-1.9, 1.35, 1.15);
    this.interiorGroup.add(deskLight);
    this.deskLight = deskLight;

    // Cool-azure Earthlight rim spilling subtly through the panoramic viewport
    const earthBounce = new THREE.DirectionalLight('#4DA6FF', 0.68);
    earthBounce.position.set(0, 1.8, -8);
    earthBounce.target.position.set(0, 1.0, 2);
    this.interiorGroup.add(earthBounce);
    this.interiorGroup.add(earthBounce.target);
    this.earthBounceLight = earthBounce;

    // Warm bedside globe lamp sconce
    const bedLight = new THREE.PointLight('#ffba72', 2.3, 3.8, 1.95);
    bedLight.position.set(2.55, 1.15, 0.72);
    this.interiorGroup.add(bedLight);
    this.bedLight = bedLight;

    // Crackling fireplace warm orange hearth glow (right-front wall)
    const hearthLight = new THREE.PointLight('#ff7a2e', 4.6, 5.0, 1.85);
    hearthLight.position.set(2.36, 0.58, 1.82);
    this.interiorGroup.add(hearthLight);
    this.hearthLight = hearthLight;

    // Daylight orbital sun beam pouring into cabin when Day mode is enabled
    const daylightSun = new THREE.DirectionalLight('#fff0d6', 0.0);
    daylightSun.position.set(-2.5, 4.2, -7.5);
    daylightSun.target.position.set(0.4, 0.4, 1.5);
    this.interiorGroup.add(daylightSun);
    this.interiorGroup.add(daylightSun.target);
    this.daylightSunLight = daylightSun;

    // Exterior space sunlight + cool Earthshine rim
    const spaceSun = new THREE.DirectionalLight('#fff1d8', 2.7);
    spaceSun.position.set(18, 12, 14);
    this.exteriorGroup.add(spaceSun);

    const spaceRim = new THREE.DirectionalLight('#4DA6FF', 1.05);
    spaceRim.position.set(-12, -4, -18);
    this.exteriorGroup.add(spaceRim);

    const spaceAmb = new THREE.AmbientLight('#201a17', 0.35);
    this.exteriorGroup.add(spaceAmb);

    // Celestial illumination for Earth & Moon
    const celestialSun = new THREE.DirectionalLight('#fff6e8', 2.45);
    celestialSun.position.set(20, 10, 12);
    this.celestialGroup.add(celestialSun);

    const celestialFill = new THREE.AmbientLight('#182338', 0.28);
    this.celestialGroup.add(celestialFill);
  }

  private setupResizeObserver(): void {
    const handleResize = (): void => {
      if (this.disposed) return;
      const width = Math.max(this.container.clientWidth, 1);
      const height = Math.max(this.container.clientHeight, 1);
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(width, height, false);
      for (const listener of this.resizeListeners) {
        listener({ width, height, pixelRatio });
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(handleResize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', handleResize);
    this.cleanupWindowResize = () => window.removeEventListener('resize', handleResize);
  }

  private cleanupWindowResize: (() => void) | null = null;

  onResize(fn: (size: SceneResizePayload) => void): () => void {
    this.resizeListeners.add(fn);
    return () => this.resizeListeners.delete(fn);
  }

  getSize(): SceneResizePayload {
    return {
      width: Math.max(this.container.clientWidth, 1),
      height: Math.max(this.container.clientHeight, 1),
      pixelRatio: this.renderer.getPixelRatio(),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.cleanupWindowResize?.();
    this.cleanupWindowResize = null;
    this.resizeListeners.clear();

    for (const extra of this.disposableExtras) {
      extra.dispose();
    }
    this.disposableExtras = [];

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();

    const disposeMaterial = (mat: THREE.Material): void => {
      if (disposedMats.has(mat)) return;
      disposedMats.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const value of Object.values(record)) {
        if (value && typeof value === 'object' && 'isTexture' in value && (value as THREE.Texture).isTexture) {
          const tex = value as THREE.Texture;
          if (!disposedTexs.has(tex)) {
            disposedTexs.add(tex);
            tex.dispose();
          }
        }
      }
      mat.dispose();
    };

    this.scene.traverse((obj) => {
      const renderable = obj as THREE.Mesh | THREE.Points | THREE.LineSegments;
      if (renderable.geometry && !disposedGeos.has(renderable.geometry)) {
        disposedGeos.add(renderable.geometry);
        renderable.geometry.dispose();
      }
      if (renderable.material) {
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach(disposeMaterial);
        } else {
          disposeMaterial(renderable.material);
        }
      }
    });

    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }

    this.scene.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
