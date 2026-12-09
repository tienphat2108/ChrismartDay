import * as THREE from 'three';
import { damp } from './easing';
import { isEditableElement } from './inputGuard';
import type { CameraMode } from './types';

export interface CameraPose {
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  fov: number;
}

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private mode: CameraMode = 'interior';
  private scripted = false;
  private enabled = true;

  // Interior FPS-style free-roam state
  private yaw = 0.14;
  private pitch = -0.07;
  private targetYaw = 0.14;
  private targetPitch = -0.07;
  private standHeight = 1.58;
  private crouchHeight = 1.04;
  private currentHeight = 1.58;
  private crouching = false;

  // Exterior orbital flight state
  private orbitTarget = new THREE.Vector3(0, 1.15, -1.6);
  private orbitYaw = 0.78;
  private orbitPitch = 0.24;
  private orbitDistance = 12.2;
  private targetOrbitYaw = 0.78;
  private targetOrbitPitch = 0.24;
  private targetOrbitDistance = 12.2;

  // Input states
  private keys = new Set<string>();
  private dragging = false;
  private dragMoved = false;
  private pointerLocked = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;

  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpMove = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  private onModeChange?: (mode: CameraMode) => void;
  private onPointerLockChangeCb?: (locked: boolean) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    onModeChange?: (mode: CameraMode) => void,
    onPointerLockChange?: (locked: boolean) => void,
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.onModeChange = onModeChange;
    this.onPointerLockChangeCb = onPointerLockChange;

    this.applyInteriorOrientation();
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onDocumentPointerLockChange);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onDocumentPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.domElement;
    if (locked === this.pointerLocked) return;
    this.pointerLocked = locked;
    this.dragging = false;
    this.dragMoved = false;
    this.onPointerLockChangeCb?.(locked);
  };

  requestPointerLock(): void {
    if (this.mode !== 'interior' || this.scripted || !this.enabled || this.pointerLocked) return;
    if (typeof this.domElement.requestPointerLock !== 'function') return;
    try {
      const maybePromise = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignore if browser blocks pointer lock request
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  isDragging(): boolean {
    return this.dragging && this.dragMoved;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isEditableElement(e.target)) return;
    const code = e.code;
    this.keys.add(code);
    if (code === 'KeyC' && !e.repeat && this.mode === 'interior' && !this.scripted) {
      this.crouching = !this.crouching;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.dragging = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    this.dragMoved = false;
    if (this.pointerLocked) {
      this.dragging = false;
      return;
    }
    this.dragging = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.scripted || !this.enabled) return;

    if (this.pointerLocked && this.mode === 'interior') {
      const dx = THREE.MathUtils.clamp(e.movementX || 0, -160, 160);
      const dy = THREE.MathUtils.clamp(e.movementY || 0, -160, 160);
      this.targetYaw -= dx * 0.0022;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * 0.002,
        -Math.PI * 0.42,
        Math.PI * 0.42,
      );
      return;
    }

    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (
      !this.dragMoved &&
      Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 6
    ) {
      this.dragMoved = true;
    }

    if (this.mode === 'interior') {
      this.targetYaw -= dx * 0.0034;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * 0.003,
        -Math.PI * 0.42,
        Math.PI * 0.42,
      );
    } else {
      this.targetOrbitYaw -= dx * 0.0052;
      this.targetOrbitPitch = THREE.MathUtils.clamp(
        this.targetOrbitPitch + dy * 0.0044,
        -Math.PI * 0.38,
        Math.PI * 0.42,
      );
    }
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.scripted || !this.enabled) return;
    if (this.mode === 'exterior') {
      e.preventDefault();
      this.targetOrbitDistance = THREE.MathUtils.clamp(
        this.targetOrbitDistance + e.deltaY * 0.012,
        5.5,
        28,
      );
    }
  };

  didDrag(): boolean {
    return this.dragMoved;
  }

  setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'exterior') {
      this.exitPointerLock();
      this.syncOrbitFromCamera();
    } else {
      this.syncInteriorFromCamera();
    }
    this.onModeChange?.(mode);
  }

  getMode(): CameraMode {
    return this.mode;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.exitPointerLock();
    }
  }

  beginScriptedControl(): void {
    this.scripted = true;
    this.dragging = false;
    this.exitPointerLock();
  }

  endScriptedControl(): void {
    this.scripted = false;
    if (this.mode === 'interior') {
      this.syncInteriorFromCamera();
    } else {
      this.syncOrbitFromCamera();
    }
  }

  isScripted(): boolean {
    return this.scripted;
  }

  capturePose(): CameraPose {
    this.tmpEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    return {
      position: this.camera.position.clone(),
      yaw: this.tmpEuler.y,
      pitch: this.tmpEuler.x,
      fov: this.camera.fov,
    };
  }

  restoreInteriorPose(pose: CameraPose): void {
    this.camera.position.copy(pose.position);
    this.yaw = this.targetYaw = pose.yaw;
    this.pitch = this.targetPitch = pose.pitch;
    this.currentHeight = pose.position.y;
    this.crouching = pose.position.y < 1.25;
    this.camera.fov = pose.fov;
    this.camera.updateProjectionMatrix();
    this.applyInteriorOrientation();
  }

  setOrbitTarget(target: THREE.Vector3): void {
    this.orbitTarget.copy(target);
  }

  syncOrbitFromCamera(): void {
    const offset = this.camera.position.clone().sub(this.orbitTarget);
    const dist = Math.max(offset.length(), 4);
    this.orbitDistance = this.targetOrbitDistance = THREE.MathUtils.clamp(dist, 5.5, 28);
    this.orbitPitch = this.targetOrbitPitch = THREE.MathUtils.clamp(
      Math.asin(THREE.MathUtils.clamp(offset.y / dist, -0.95, 0.95)),
      -Math.PI * 0.38,
      Math.PI * 0.42,
    );
    this.orbitYaw = this.targetOrbitYaw = Math.atan2(offset.x, offset.z);
  }

  syncInteriorFromCamera(): void {
    this.tmpEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = this.targetYaw = this.tmpEuler.y;
    this.pitch = this.targetPitch = THREE.MathUtils.clamp(
      this.tmpEuler.x,
      -Math.PI * 0.42,
      Math.PI * 0.42,
    );
    this.currentHeight = THREE.MathUtils.clamp(this.camera.position.y, 0.9, 2.2);
  }

  private applyInteriorOrientation(): void {
    this.tmpEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this.tmpEuler);
  }

  update(dt: number, reducedMotion: boolean): void {
    if (this.scripted || !this.enabled) return;

    const smooth = this.pointerLocked
      ? reducedMotion
        ? 28
        : 22
      : reducedMotion
        ? 24
        : 13;

    if (this.mode === 'interior') {
      this.yaw = damp(this.yaw, this.targetYaw, smooth, dt);
      this.pitch = damp(this.pitch, this.targetPitch, smooth, dt);
      this.applyInteriorOrientation();

      const targetH = this.crouching ? this.crouchHeight : this.standHeight;
      this.currentHeight = damp(this.currentHeight, targetH, 9, dt);

      const speed =
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3.1 : 1.75) *
        (this.crouching ? 0.65 : 1);

      this.tmpForward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
      this.tmpRight.crossVectors(this.tmpForward, this.tmpUp).normalize();
      this.tmpMove.set(0, 0, 0);

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.tmpMove.add(this.tmpForward);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.tmpMove.sub(this.tmpForward);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.tmpMove.add(this.tmpRight);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.tmpMove.sub(this.tmpRight);

      if (this.tmpMove.lengthSq() > 0) {
        this.tmpMove.normalize().multiplyScalar(speed * dt);
        this.camera.position.add(this.tmpMove);
      }

      // Soft collision bounds inside the cozy wooden space cabin
      this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -2.55, 2.55);
      this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -2.55, 2.72);
      this.camera.position.y = this.currentHeight;
    } else {
      // Exterior Orbital Space Flight: Drag orbit + WASD pan/dolly + Q/Z vertical
      this.orbitYaw = damp(this.orbitYaw, this.targetOrbitYaw, smooth, dt);
      this.orbitPitch = damp(this.orbitPitch, this.targetOrbitPitch, smooth, dt);
      this.orbitDistance = damp(this.orbitDistance, this.targetOrbitDistance, 8, dt);

      const moveSpeed = 6.2 * dt;
      this.tmpForward.set(-Math.sin(this.orbitYaw), 0, -Math.cos(this.orbitYaw)).normalize();
      this.tmpRight.crossVectors(this.tmpForward, this.tmpUp).normalize();

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        this.targetOrbitDistance = THREE.MathUtils.clamp(
          this.targetOrbitDistance - moveSpeed * 1.15,
          5.5,
          28,
        );
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        this.targetOrbitDistance = THREE.MathUtils.clamp(
          this.targetOrbitDistance + moveSpeed * 1.15,
          5.5,
          28,
        );
      }
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        this.orbitTarget.addScaledVector(this.tmpRight, -moveSpeed * 0.75);
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        this.orbitTarget.addScaledVector(this.tmpRight, moveSpeed * 0.75);
      }
      if (this.keys.has('KeyQ')) {
        this.orbitTarget.y = THREE.MathUtils.clamp(this.orbitTarget.y + moveSpeed * 0.8, -4, 8);
      }
      if (this.keys.has('KeyZ')) {
        this.orbitTarget.y = THREE.MathUtils.clamp(this.orbitTarget.y - moveSpeed * 0.8, -4, 8);
      }

      this.orbitTarget.x = THREE.MathUtils.clamp(this.orbitTarget.x, -12, 12);
      this.orbitTarget.z = THREE.MathUtils.clamp(this.orbitTarget.z, -14, 10);

      const cosP = Math.cos(this.orbitPitch);
      const x = this.orbitTarget.x + Math.sin(this.orbitYaw) * cosP * this.orbitDistance;
      const y = this.orbitTarget.y + Math.sin(this.orbitPitch) * this.orbitDistance;
      const z = this.orbitTarget.z + Math.cos(this.orbitYaw) * cosP * this.orbitDistance;

      this.camera.position.set(x, y, z);
      this.camera.lookAt(this.orbitTarget);
    }
  }

  dispose(): void {
    this.exitPointerLock();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onDocumentPointerLockChange);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
    this.keys.clear();
  }
}
