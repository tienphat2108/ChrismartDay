import * as THREE from 'three';
import type { CameraController, CameraPose } from '../core/CameraController';
import { clamp01, easeInOutQuint, easeOutCubic, lerp } from '../core/easing';
import { isEditableElement } from '../core/inputGuard';
import type { CameraMode, CoreContext, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';

/**
 * M4 — Chuyển cảnh Xuyên khoang ra Không gian (~2200ms)
 * Phase 1 (0–800ms, ease-in-out-quint): lao qua ô cửa sổ Trái Đất (+6° FOV pulse), đổi visibility tại vách ngăn.
 * Phase 2 (800–2200ms, ease-out-cubic): lượn vòng 180° lộ ngoại thất tàu + động cơ plasma + Trái Đất/Mặt Trăng.
 */
export class M4CabinToSpacePlugin implements FeaturePlugin {
  readonly id = 'M4_CabinToSpace';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly cameraController: CameraController;

  private mode: CameraMode = 'interior';
  private transitioning = false;
  private direction: 'toSpace' | 'toCabin' = 'toSpace';
  private animTime = 0;

  private savedInteriorPose: CameraPose | null = null;
  private startPos = new THREE.Vector3();
  private startQuat = new THREE.Quaternion();
  private baseFov = 50;

  private readonly windowThresholdPos = new THREE.Vector3(0, 1.55, -3.45);
  private readonly outsideExitPos = new THREE.Vector3(0, 1.55, -7.2);
  private readonly shipCenter = new THREE.Vector3(0, 1.05, -1.6);

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpEarthTarget = new THREE.Vector3(0, 1.45, -16);
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(cameraController: CameraController) {
    this.cameraController = cameraController;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;
    this.baseFov = ctx.camera.fov;
    window.addEventListener('keydown', this.onKeyDown);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'KeyV') {
      this.toggleSpaceView();
    }
  };

  getMode(): CameraMode {
    return this.mode;
  }

  isTransitioning(): boolean {
    return this.transitioning;
  }

  setImmediateSpaceVisibility(mode: CameraMode): void {
    this.transitioning = false;
    this.mode = mode;
    this.ctx.interiorGroup.visible = mode === 'interior';
    this.ctx.exteriorGroup.visible = mode === 'exterior';
    this.cameraController.setMode(mode);
    this.ctx.bus.emit('space:change', { mode, transitioning: false });
  }

  goToMode(targetMode: CameraMode): void {
    if (this.mode === targetMode && !this.transitioning) return;
    if (this.transitioning) return;
    this.toggleSpaceView();
  }

  toggleSpaceView(): void {
    if (!this.enabled || this.transitioning) return;

    this.transitioning = true;
    this.animTime = 0;

    if (this.mode === 'interior') {
      this.direction = 'toSpace';
      this.savedInteriorPose = this.cameraController.capturePose();
      this.baseFov = this.savedInteriorPose.fov;
      this.startPos.copy(this.ctx.camera.position);
      this.startQuat.copy(this.ctx.camera.quaternion);
      this.cameraController.beginScriptedControl();
      this.ctx.bus.emit('space:change', { mode: 'exterior', transitioning: true });
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.spaceEntering,
        accent: 'gold',
      });
    } else {
      this.direction = 'toCabin';
      this.startPos.copy(this.ctx.camera.position);
      this.startQuat.copy(this.ctx.camera.quaternion);
      this.cameraController.beginScriptedControl();
      this.ctx.bus.emit('space:change', { mode: 'interior', transitioning: true });
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.cabinReturning,
        accent: 'info',
      });
    }
  }

  update(dt: number): void {
    if (!this.enabled || !this.transitioning) return;

    const speed = this.ctx.isReducedMotion() ? 1.65 : 1.0;
    this.animTime += dt * speed;
    const tMs = this.animTime * 1000;

    if (this.direction === 'toSpace') {
      this.updateToSpace(tMs);
    } else {
      this.updateToCabin(tMs);
    }
  }

  private updateToSpace(tMs: number): void {
    const cam = this.ctx.camera;
    const reduced = this.ctx.isReducedMotion();

    if (tMs <= 800) {
      const p1 = clamp01(tMs / 800);
      const eased = easeInOutQuint(p1);

      this.tmpPos.lerpVectors(this.startPos, this.outsideExitPos, eased);
      cam.position.copy(this.tmpPos);

      this.tmpMat.lookAt(cam.position, this.tmpEarthTarget, this.tmpUp);
      this.tmpQuat.setFromRotationMatrix(this.tmpMat);
      cam.quaternion.slerpQuaternions(this.startQuat, this.tmpQuat, Math.min(eased * 1.35, 1));

      const fovBoost = reduced ? 0 : Math.sin(p1 * Math.PI) * 6.0;
      cam.fov = this.baseFov + fovBoost;
      cam.updateProjectionMatrix();

      const crossedGlass = cam.position.z <= this.windowThresholdPos.z;
      this.ctx.interiorGroup.visible = !crossedGlass;
      this.ctx.exteriorGroup.visible = crossedGlass;
      return;
    }

    this.ctx.interiorGroup.visible = false;
    this.ctx.exteriorGroup.visible = true;

    const p2 = clamp01((tMs - 800) / 1400);
    const eased = easeOutCubic(p2);

    const startAngle = Math.PI;
    const endAngle = 0.56;
    const angle = lerp(startAngle, endAngle, eased);
    const radius = lerp(5.6, 12.2, eased);
    const height = lerp(1.55, 3.55, eased);

    cam.position.set(
      this.shipCenter.x + Math.sin(angle) * radius,
      height,
      this.shipCenter.z + Math.cos(angle) * radius,
    );

    this.tmpLook.lerpVectors(this.tmpEarthTarget, this.shipCenter, clamp01(eased * 1.45));
    cam.lookAt(this.tmpLook);

    cam.fov = this.baseFov;
    cam.updateProjectionMatrix();

    if (tMs >= 2200) {
      this.transitioning = false;
      this.mode = 'exterior';
      this.cameraController.setOrbitTarget(this.shipCenter);
      this.cameraController.setMode('exterior');
      this.cameraController.endScriptedControl();
      this.ctx.bus.emit('space:change', { mode: 'exterior', transitioning: false });
    }
  }

  private updateToCabin(tMs: number): void {
    const cam = this.ctx.camera;
    const reduced = this.ctx.isReducedMotion();
    const targetPose: CameraPose = this.savedInteriorPose ?? {
      position: new THREE.Vector3(0.45, 1.58, 2.38),
      yaw: 0.14,
      pitch: -0.07,
      fov: this.baseFov,
    };

    if (tMs <= 1200) {
      const p1 = clamp01(tMs / 1200);
      const eased = easeOutCubic(p1);
      cam.position.lerpVectors(this.startPos, this.outsideExitPos, eased);

      this.tmpMat.lookAt(cam.position, this.shipCenter, this.tmpUp);
      this.tmpQuat.setFromRotationMatrix(this.tmpMat);
      cam.quaternion.slerpQuaternions(this.startQuat, this.tmpQuat, eased);

      this.ctx.interiorGroup.visible = false;
      this.ctx.exteriorGroup.visible = true;
      return;
    }

    const p2 = clamp01((tMs - 1200) / 800);
    const eased = easeInOutQuint(p2);

    cam.position.lerpVectors(this.outsideExitPos, targetPose.position, eased);

    this.tmpEuler.set(targetPose.pitch, targetPose.yaw, 0, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    cam.quaternion.slerp(this.tmpQuat, Math.min(eased * 1.25, 1));

    const fovBoost = reduced ? 0 : Math.sin(p2 * Math.PI) * 5.0;
    cam.fov = this.baseFov + fovBoost;
    cam.updateProjectionMatrix();

    const insideGlass = cam.position.z > this.windowThresholdPos.z;
    this.ctx.interiorGroup.visible = insideGlass;
    this.ctx.exteriorGroup.visible = !insideGlass;

    if (tMs >= 2000) {
      this.transitioning = false;
      this.mode = 'interior';
      this.ctx.interiorGroup.visible = true;
      this.ctx.exteriorGroup.visible = false;
      this.cameraController.setMode('interior');
      this.cameraController.restoreInteriorPose(targetPose);
      this.cameraController.endScriptedControl();
      this.ctx.bus.emit('space:change', { mode: 'interior', transitioning: false });
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
