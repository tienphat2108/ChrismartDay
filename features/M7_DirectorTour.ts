import * as THREE from 'three';
import type { CameraController } from '../core/CameraController';
import { clamp01, easeInOutCubic, lerp } from '../core/easing';
import { isEditableElement } from '../core/inputGuard';
import type { CoreContext, DirectorKeyframe, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';
import type { M1GiftBokehPlugin } from './M1_GiftBokeh';
import type { M2ZeroGravityPlugin } from './M2_ZeroGravity';
import type { M3BlanketFoldPlugin } from './M3_BlanketFold';
import type { M4CabinToSpacePlugin } from './M4_CabinToSpace';
import type { M5CadWireframePlugin } from './M5_CadWireframe';

export interface DirectorTourDeps {
  cameraController: CameraController;
  m1Gift: M1GiftBokehPlugin;
  m2ZeroG: M2ZeroGravityPlugin;
  m3Blanket: M3BlanketFoldPlugin;
  m4Space: M4CabinToSpacePlugin;
  m5Cad: M5CadWireframePlugin;
}

/**
 * M7 — Director Camera Tour (`9:16` & `16:9` Presets) & Reduced Motion
 * Showcases: Cabin -> Gift Unbox -> Zero-G -> Desk -> Bed Card -> Deep Space -> Engineering Wireframe.
 * Pressing `Esc`, `F`, or interacting directly with the canvas immediately cancels tour and returns control.
 */
export class M7DirectorTourPlugin implements FeaturePlugin {
  readonly id = 'M7_DirectorTour';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly deps: DirectorTourDeps;

  private active = false;
  private activePreset: '9:16' | '16:9' = '16:9';
  private segmentIndex = 0;
  private segmentTime = 0;

  private segStartPos = new THREE.Vector3();
  private segStartLook = new THREE.Vector3();
  private segStartFov = 50;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();

  private keyframes: DirectorKeyframe[] = [];

  constructor(deps: DirectorTourDeps) {
    this.deps = deps;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;

    this.keyframes = [
      {
        name: VI_LOCALE.directorCaptions.cabin,
        duration: 3.6,
        spaceMode: 'interior',
        position: new THREE.Vector3(0.52, 1.6, 2.42),
        lookAt: new THREE.Vector3(-0.15, 1.38, -3.2),
        fov: 50,
        onEnter: () => {
          this.deps.m5Cad.setCad(false, false);
          this.deps.m2ZeroG.setZeroG(false, false);
        },
      },
      {
        name: VI_LOCALE.directorCaptions.gift,
        duration: 3.8,
        spaceMode: 'interior',
        position: new THREE.Vector3(-0.28, 1.35, 0.52),
        lookAt: new THREE.Vector3(-1.42, 0.72, -1.05),
        fov: 46,
        onEnter: () => {
          this.deps.m1Gift.triggerOpen(true);
        },
      },
      {
        name: VI_LOCALE.directorCaptions.fireplace,
        duration: 3.6,
        spaceMode: 'interior',
        position: new THREE.Vector3(0.45, 1.36, 1.62),
        lookAt: new THREE.Vector3(2.8, 1.02, 1.82),
        fov: 48,
      },
      {
        name: VI_LOCALE.directorCaptions.piano,
        duration: 3.6,
        spaceMode: 'interior',
        position: new THREE.Vector3(0.25, 1.38, 0.65),
        lookAt: new THREE.Vector3(0.18, 0.92, 2.86),
        fov: 48,
      },
      {
        name: VI_LOCALE.directorCaptions.zeroG,
        duration: 3.6,
        spaceMode: 'interior',
        position: new THREE.Vector3(0.25, 1.48, 1.65),
        lookAt: new THREE.Vector3(-1.1, 1.05, -0.7),
        fov: 50,
        onEnter: () => {
          this.deps.m2ZeroG.setZeroG(true, true);
        },
      },
      {
        name: VI_LOCALE.directorCaptions.bed,
        duration: 3.8,
        spaceMode: 'interior',
        position: new THREE.Vector3(0.45, 1.44, 0.65),
        lookAt: new THREE.Vector3(1.82, 0.65, -0.45),
        fov: 46,
        onEnter: () => {
          this.deps.m2ZeroG.setZeroG(false, false);
          this.deps.m3Blanket.setFolded(true, true);
        },
      },
      {
        name: VI_LOCALE.directorCaptions.space,
        duration: 4.4,
        spaceMode: 'exterior',
        position: new THREE.Vector3(8.6, 3.6, 6.8),
        lookAt: new THREE.Vector3(0, 1.0, -1.6),
        fov: 50,
      },
      {
        name: VI_LOCALE.directorCaptions.cad,
        duration: 3.8,
        spaceMode: 'exterior',
        position: new THREE.Vector3(-7.4, 2.4, 8.6),
        lookAt: new THREE.Vector3(0, 0.95, 0.6),
        fov: 48,
        onEnter: () => {
          this.deps.m5Cad.setCad(true, true);
        },
      },
    ];

    window.addEventListener('keydown', this.onKeyDown);
    ctx.renderer.domElement.addEventListener('pointerdown', this.onCanvasInteract);

    if (ctx.options.autoTour && !ctx.isReducedMotion()) {
      this.startTour('16:9');
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'Escape' && this.active) {
      this.stopTour(true);
    } else if (e.code === 'KeyF') {
      if (this.active) {
        this.stopTour(true);
      } else {
        this.ctx.bus.emit('toast', {
          message: VI_LOCALE.toasts.freeRoamReady,
          accent: 'info',
        });
      }
    }
  };

  private onCanvasInteract = (): void => {
    if (this.active) {
      this.stopTour(true);
    }
  };

  isTourActive(): boolean {
    return this.active;
  }

  startTour(preset: '9:16' | '16:9' = '16:9'): void {
    if (!this.enabled || this.deps.m4Space.isTransitioning()) return;
    this.active = true;
    this.activePreset = preset;
    this.segmentIndex = 0;
    this.segmentTime = 0;

    this.ctx.bus.emit('aspect:change', { aspect: preset });
    this.deps.cameraController.beginScriptedControl();
    this.enterSegment(this.keyframes[0]);

    this.ctx.bus.emit('tour:change', {
      active: true,
      caption: this.keyframes[0].name,
      preset,
    });
    this.ctx.bus.emit('toast', {
      message:
        preset === '9:16' ? VI_LOCALE.toasts.tourStarted916 : VI_LOCALE.toasts.tourStarted169,
      accent: 'gold',
    });
  }

  stopTour(notify = true): void {
    if (!this.active) return;
    this.active = false;
    this.deps.cameraController.endScriptedControl();
    this.ctx.bus.emit('tour:change', { active: false });
    if (notify) {
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.tourStopped,
        accent: 'info',
      });
    }
  }

  private enterSegment(kf: DirectorKeyframe): void {
    if (this.deps.m4Space.getMode() !== kf.spaceMode) {
      this.deps.m4Space.setImmediateSpaceVisibility(kf.spaceMode);
      if (kf.spaceMode === 'exterior') {
        this.ctx.camera.position.set(1.2, 1.8, -7.2);
        this.ctx.camera.lookAt(0, 1.0, -1.6);
      } else {
        this.ctx.camera.position.set(0.45, 1.58, 2.38);
        this.ctx.camera.lookAt(0, 1.38, -3.2);
      }
    }

    this.segStartPos.copy(this.ctx.camera.position);
    this.tmpForward.set(0, 0, -4).applyQuaternion(this.ctx.camera.quaternion);
    this.segStartLook.copy(this.ctx.camera.position).add(this.tmpForward);
    this.segStartFov = this.ctx.camera.fov;

    kf.onEnter?.();
  }

  update(dt: number): void {
    if (!this.enabled || !this.active) return;

    const kf = this.keyframes[this.segmentIndex];
    const speedMult = this.ctx.isReducedMotion() ? 1.4 : 1.0;
    this.segmentTime += dt * speedMult;

    const p = clamp01(this.segmentTime / kf.duration);
    const eased = easeInOutCubic(p);

    this.tmpPos.lerpVectors(this.segStartPos, kf.position, eased);
    this.tmpLook.lerpVectors(this.segStartLook, kf.lookAt, eased);

    this.ctx.camera.position.copy(this.tmpPos);
    this.ctx.camera.lookAt(this.tmpLook);

    const targetFov = kf.fov ?? 50;
    this.ctx.camera.fov = this.ctx.isReducedMotion()
      ? 50
      : lerp(this.segStartFov, targetFov, eased);
    this.ctx.camera.updateProjectionMatrix();

    if (p >= 1) {
      this.segmentIndex = (this.segmentIndex + 1) % this.keyframes.length;
      this.segmentTime = 0;
      const nextKf = this.keyframes[this.segmentIndex];
      this.enterSegment(nextKf);
      this.ctx.bus.emit('tour:change', {
        active: true,
        caption: nextKf.name,
        preset: this.activePreset,
      });
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.active) {
      this.stopTour(false);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.ctx.renderer.domElement.removeEventListener('pointerdown', this.onCanvasInteract);
    this.active = false;
  }
}
