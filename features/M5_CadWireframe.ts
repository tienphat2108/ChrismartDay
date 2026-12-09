import * as THREE from 'three';
import { isEditableElement } from '../core/inputGuard';
import type { CoreContext, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';
import {
  CAD_OCCLUDER_HEX,
  createCadLineMaterial,
  createCadOccluderMaterial,
  createCadVertexDotMaterial,
  createDimmedPlanetCadMaterial,
  createSparseEdgeDotsGeometry,
} from '../shaders/wireframe';

interface CachedCadOverlay {
  lines: THREE.LineSegments;
  dots: THREE.Points;
}

/**
 * M5 — Chế độ Khung dây Kỹ thuật CAD (Hotkey `E`, < 16ms)
 * - Hidden-Line Removal: saves original materials in WeakMap, assigns `#080705` polygonOffset occluder.
 * - Lazily caches `EdgesGeometry(geo, 20)` in `#E8D5A3` (opacity 0.92) + faint sparse vertex dots.
 * - Planetary spheres (`userData.engineeringStyle = 'graticule'`) display dimmed globe + fine lat/lon graticule.
 * - Zero new geometry/texture allocations on repeated toggles.
 */
export class M5CadWireframePlugin implements FeaturePlugin {
  readonly id = 'M5_CadWireframe';

  private ctx!: CoreContext;
  private enabled = true;
  private cadActive = false;
  private cacheBuilt = false;

  private readonly planetGraticules: THREE.LineSegments[];
  private readonly occluderMat = createCadOccluderMaterial();
  private readonly edgeLineMat = createCadLineMaterial(0.92);
  private readonly vertexDotMat = createCadVertexDotMaterial();

  private readonly originalMaterials = new WeakMap<
    THREE.Mesh,
    THREE.Material | THREE.Material[]
  >();
  private readonly cachedOverlays = new WeakMap<THREE.Mesh, CachedCadOverlay>();
  private readonly planetDimmedMats = new WeakMap<THREE.Mesh, THREE.MeshBasicMaterial>();
  private createdDimmedMats: THREE.MeshBasicMaterial[] = [];

  private trackedMeshes: THREE.Mesh[] = [];
  private cadObjects: THREE.Object3D[] = [];
  private hiddenDuringCad: { obj: THREE.Object3D; prevVisible: boolean }[] = [];

  private savedBackground: THREE.Color | THREE.Texture | null = null;
  private savedEnvIntensity = 0.44;
  private offSlotUpdate: (() => void) | null = null;

  constructor(planetGraticules: THREE.LineSegments[]) {
    this.planetGraticules = planetGraticules;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;
    // Pre-build cache once during init so very first `E` keypress also stays < 16ms
    this.ensureCacheBuilt();

    window.addEventListener('keydown', this.onKeyDown);
    this.offSlotUpdate = ctx.bus.on('assets:slotUpdated', ({ root }) => {
      this.buildCacheForRoot(root);
      if (this.cadActive) {
        this.applyCadToRoot(root);
      }
    });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'KeyE') {
      this.toggleCad(true);
    }
  };

  private ensureCacheBuilt(): void {
    if (this.cacheBuilt) return;
    this.cacheBuilt = true;
    this.buildCacheForRoot(this.ctx.interiorGroup);
    this.buildCacheForRoot(this.ctx.exteriorGroup);
    this.buildCacheForRoot(this.ctx.celestialGroup);
  }

  private buildCacheForRoot(root: THREE.Object3D): void {
    const newMeshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (mesh.userData.ignoreCad || mesh.userData.isCadOverlay) return;
      if (!this.trackedMeshes.includes(mesh)) {
        newMeshes.push(mesh);
      }
    });

    for (const mesh of newMeshes) {
      this.trackedMeshes.push(mesh);

      if (mesh.userData.engineeringStyle === 'graticule') {
        const stdMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const srcMap =
          stdMat && 'map' in stdMat ? ((stdMat as THREE.MeshStandardMaterial).map ?? null) : null;
        const dimmed = createDimmedPlanetCadMaterial(srcMap);
        this.planetDimmedMats.set(mesh, dimmed);
        this.createdDimmedMats.push(dimmed);
        continue;
      }

      if (!this.cachedOverlays.has(mesh)) {
        const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 20);
        const lines = new THREE.LineSegments(edgesGeo, this.edgeLineMat);
        lines.name = `${mesh.name || 'Mesh'}_CadEdges`;
        lines.visible = false;
        lines.userData.isCadOverlay = true;
        lines.raycast = () => {};
        mesh.add(lines);

        const dotsGeo = createSparseEdgeDotsGeometry(edgesGeo, 72);
        const dots = new THREE.Points(dotsGeo, this.vertexDotMat);
        dots.name = `${mesh.name || 'Mesh'}_CadDots`;
        dots.visible = false;
        dots.userData.isCadOverlay = true;
        dots.raycast = () => {};
        mesh.add(dots);

        this.cachedOverlays.set(mesh, { lines, dots });
        this.cadObjects.push(lines, dots);
      }
    }
  }

  private applyCadToRoot(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.ignoreCad || mesh.userData.isCadOverlay) return;
      if (!this.originalMaterials.has(mesh)) {
        this.originalMaterials.set(mesh, mesh.material);
      }
      if (mesh.userData.engineeringStyle === 'graticule') {
        const dimmed = this.planetDimmedMats.get(mesh);
        if (dimmed) mesh.material = dimmed;
      } else {
        mesh.material = this.occluderMat;
        const ov = this.cachedOverlays.get(mesh);
        if (ov) {
          ov.lines.visible = true;
          ov.dots.visible = true;
        }
      }
    });
  }

  isCadActive(): boolean {
    return this.cadActive;
  }

  toggleCad(notify = true): void {
    this.setCad(!this.cadActive, notify);
  }

  setCad(enable: boolean, notify = true): void {
    if (!this.enabled || this.cadActive === enable) return;
    this.ensureCacheBuilt();
    this.cadActive = enable;

    if (enable) {
      this.savedBackground = this.ctx.scene.background as THREE.Color | THREE.Texture | null;
      this.savedEnvIntensity = this.ctx.scene.environmentIntensity;
      this.ctx.scene.background = new THREE.Color(CAD_OCCLUDER_HEX);
      this.ctx.scene.environmentIntensity = 0;

      this.hiddenDuringCad = [];
      this.ctx.scene.traverse((obj) => {
        if (obj.userData?.ignoreCad) {
          this.hiddenDuringCad.push({ obj, prevVisible: obj.visible });
          obj.visible = false;
        }
      });

      for (const mesh of this.trackedMeshes) {
        if (!mesh.parent) continue;
        this.originalMaterials.set(mesh, mesh.material);
        if (mesh.userData.engineeringStyle === 'graticule') {
          const dimmed = this.planetDimmedMats.get(mesh);
          mesh.material = dimmed ?? this.occluderMat;
        } else {
          mesh.material = this.occluderMat;
          const ov = this.cachedOverlays.get(mesh);
          if (ov) {
            ov.lines.visible = true;
            ov.dots.visible = true;
          }
        }
      }

      for (const grat of this.planetGraticules) {
        grat.visible = true;
      }

      this.ctx.bus.emit('cad:change', { enabled: true });
      if (notify) {
        this.ctx.bus.emit('toast', {
          message: VI_LOCALE.toasts.cadOn,
          accent: 'gold',
        });
      }
    } else {
      this.ctx.scene.background = this.savedBackground;
      this.ctx.scene.environmentIntensity = this.savedEnvIntensity;

      for (const mesh of this.trackedMeshes) {
        const orig = this.originalMaterials.get(mesh);
        if (orig) mesh.material = orig;
        const ov = this.cachedOverlays.get(mesh);
        if (ov) {
          ov.lines.visible = false;
          ov.dots.visible = false;
        }
      }

      for (const grat of this.planetGraticules) {
        grat.visible = false;
      }

      for (const item of this.hiddenDuringCad) {
        item.obj.visible = item.prevVisible;
      }
      this.hiddenDuringCad = [];

      this.ctx.bus.emit('cad:change', { enabled: false });
      if (notify) {
        this.ctx.bus.emit('toast', {
          message: VI_LOCALE.toasts.cadOff,
          accent: 'info',
        });
      }
    }
  }

  update(): void {
    // Purely event-driven, zero per-frame allocations
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.cadActive) {
      this.setCad(false, false);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.offSlotUpdate?.();
    this.offSlotUpdate = null;

    if (this.cadActive) {
      this.setCad(false, false);
    }

    for (const obj of this.cadObjects) {
      obj.parent?.remove(obj);
      const renderable = obj as THREE.LineSegments | THREE.Points;
      renderable.geometry.dispose();
    }
    this.cadObjects = [];
    for (const mat of this.createdDimmedMats) {
      mat.dispose();
    }
    this.createdDimmedMats = [];
    this.trackedMeshes = [];
    this.occluderMat.dispose();
    this.edgeLineMat.dispose();
    this.vertexDotMat.dispose();
  }
}
