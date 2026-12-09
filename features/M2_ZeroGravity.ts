import * as THREE from 'three';
import { clamp01, easeInOutCubic, easeOutCubic } from '../core/easing';
import { isEditableElement } from '../core/inputGuard';
import type { CoreContext, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';

interface FloatRecord {
  restPosition: THREE.Vector3;
  restQuaternion: THREE.Quaternion;
  liftHeight: number;
  tiltQuat: THREE.Quaternion;
  omega: number;
  phase: number;
  bobAmp: number;
  rotAmp: number;
  transitionStartPos: THREE.Vector3;
  transitionStartQuat: THREE.Quaternion;
}

/**
 * M2 — Chế độ Không Trọng Lực (Zero-G)
 * Opt-in only (`userData.floatable = true`); snapshots exact restPosition/restQuaternion in WeakMap.
 * Enable: lifts 0.35–0.85m over 900ms (ease-out-cubic) + ±4°–10° tilt -> continuous sin(t * ω + φ) drift.
 * Disable: settles back to 100% exact rest pose over 750ms (ease-in-out-cubic).
 */
export class M2ZeroGravityPlugin implements FeaturePlugin {
  readonly id = 'M2_ZeroGravity';

  private ctx!: CoreContext;
  private enabled = true;
  private active = false;

  private readonly restMap = new WeakMap<THREE.Object3D, FloatRecord>();
  private floatables: THREE.Object3D[] = [];

  private phase: 'idle' | 'lifting' | 'floating' | 'landing' = 'idle';
  private transitionTime = 0;
  private floatClock = 0;

  private readonly liftDuration = 0.9; // 900ms
  private readonly landDuration = 0.75; // 750ms

  private readonly tmpTargetPos = new THREE.Vector3();
  private readonly tmpTargetQuat = new THREE.Quaternion();
  private readonly tmpDriftEuler = new THREE.Euler();
  private readonly tmpDriftQuat = new THREE.Quaternion();

  private offSlotUpdate: (() => void) | null = null;

  init(ctx: CoreContext): void {
    this.ctx = ctx;
    this.collectFloatables();

    window.addEventListener('keydown', this.onKeyDown);
    this.offSlotUpdate = ctx.bus.on('assets:slotUpdated', () => {
      this.collectFloatables();
    });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'KeyG') {
      this.toggle();
    }
  };

  private collectFloatables(): void {
    const found: THREE.Object3D[] = [];
    this.ctx.interiorGroup.traverse((obj) => {
      if (obj.userData && obj.userData.floatable === true) {
        found.push(obj);
        if (!this.restMap.has(obj)) {
          const idx =
            typeof obj.userData.floatSeed === 'number' ? obj.userData.floatSeed : found.length + 10;
          const seed = Math.sin(idx * 12.9898) * 43758.5453;
          const frac = seed - Math.floor(seed);
          const frac2 = (idx * 0.6180339) % 1;
          const frac3 = (idx * 0.381966) % 1;

          const liftHeight = 0.35 + frac * 0.5; // 0.35m – 0.85m
          const tiltDegX = (frac2 * 2 - 1) * 10;
          const tiltDegZ = (frac3 * 2 - 1) * 10;
          const signX = tiltDegX >= 0 ? 1 : -1;
          const signZ = tiltDegZ >= 0 ? 1 : -1;
          const rx = THREE.MathUtils.degToRad(signX * (4 + Math.abs(tiltDegX) * 0.6));
          const rz = THREE.MathUtils.degToRad(signZ * (4 + Math.abs(tiltDegZ) * 0.6));
          const ry = THREE.MathUtils.degToRad((frac - 0.5) * 16);

          const tiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));

          this.restMap.set(obj, {
            restPosition: obj.position.clone(),
            restQuaternion: obj.quaternion.clone(),
            liftHeight,
            tiltQuat,
            omega: 0.85 + frac2 * 0.7,
            phase: frac3 * Math.PI * 2,
            bobAmp: 0.045 + frac * 0.045,
            rotAmp: THREE.MathUtils.degToRad(2.2 + frac2 * 2.5),
            transitionStartPos: obj.position.clone(),
            transitionStartQuat: obj.quaternion.clone(),
          });
        }
      }
    });
    this.floatables = found;
  }

  isZeroGActive(): boolean {
    return this.active;
  }

  toggle(): void {
    this.setZeroG(!this.active, true);
  }

  setZeroG(enable: boolean, notify = true): void {
    if (!this.enabled || this.active === enable) return;
    this.active = enable;
    this.transitionTime = 0;

    for (const obj of this.floatables) {
      const rec = this.restMap.get(obj);
      if (!rec) continue;
      rec.transitionStartPos.copy(obj.position);
      rec.transitionStartQuat.copy(obj.quaternion);
    }

    if (enable) {
      this.floatClock = 0;
      this.phase = 'lifting';
      this.ctx.bus.emit('zerog:change', { enabled: true });
      if (notify) {
        this.ctx.bus.emit('toast', {
          message: VI_LOCALE.toasts.zeroGOn,
          accent: 'gold',
        });
      }
    } else {
      this.phase = 'landing';
      this.ctx.bus.emit('zerog:change', { enabled: false });
      if (notify) {
        this.ctx.bus.emit('toast', {
          message: VI_LOCALE.toasts.zeroGOff,
          accent: 'info',
        });
      }
    }
  }

  update(dt: number): void {
    if (!this.enabled || this.phase === 'idle') return;
    const reduced = this.ctx.isReducedMotion();
    const speed = reduced ? 1.5 : 1.0;

    if (this.phase === 'lifting') {
      this.transitionTime += dt * speed;
      const p = clamp01(this.transitionTime / this.liftDuration);
      const eased = easeOutCubic(p);

      for (const obj of this.floatables) {
        const rec = this.restMap.get(obj);
        if (!rec) continue;
        this.tmpTargetPos.copy(rec.restPosition);
        this.tmpTargetPos.y += rec.liftHeight;
        obj.position.lerpVectors(rec.transitionStartPos, this.tmpTargetPos, eased);

        this.tmpTargetQuat.copy(rec.restQuaternion).multiply(rec.tiltQuat);
        obj.quaternion.slerpQuaternions(rec.transitionStartQuat, this.tmpTargetQuat, eased);
      }

      if (p >= 1) this.phase = 'floating';
      return;
    }

    if (this.phase === 'floating') {
      this.floatClock += dt * (reduced ? 0.25 : 1);
      for (const obj of this.floatables) {
        const rec = this.restMap.get(obj);
        if (!rec) continue;

        const wave = Math.sin(this.floatClock * rec.omega + rec.phase);
        const waveCos = Math.cos(this.floatClock * rec.omega * 0.72 + rec.phase);

        obj.position.set(
          rec.restPosition.x + waveCos * 0.025,
          rec.restPosition.y + rec.liftHeight + wave * rec.bobAmp,
          rec.restPosition.z + Math.sin(this.floatClock * 0.6 + rec.phase) * 0.02,
        );

        this.tmpDriftEuler.set(
          wave * rec.rotAmp,
          waveCos * rec.rotAmp * 1.4,
          waveCos * rec.rotAmp * 0.8,
        );
        this.tmpDriftQuat.setFromEuler(this.tmpDriftEuler);
        obj.quaternion
          .copy(rec.restQuaternion)
          .multiply(rec.tiltQuat)
          .multiply(this.tmpDriftQuat);
      }
      return;
    }

    if (this.phase === 'landing') {
      this.transitionTime += dt * speed;
      const p = clamp01(this.transitionTime / this.landDuration);
      const eased = easeInOutCubic(p);

      for (const obj of this.floatables) {
        const rec = this.restMap.get(obj);
        if (!rec) continue;
        obj.position.lerpVectors(rec.transitionStartPos, rec.restPosition, eased);
        obj.quaternion.slerpQuaternions(rec.transitionStartQuat, rec.restQuaternion, eased);
      }

      if (p >= 1) {
        for (const obj of this.floatables) {
          const rec = this.restMap.get(obj);
          if (!rec) continue;
          obj.position.copy(rec.restPosition);
          obj.quaternion.copy(rec.restQuaternion);
        }
        this.phase = 'idle';
      }
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.active) {
      this.setZeroG(false, false);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.offSlotUpdate?.();
    this.offSlotUpdate = null;
    this.floatables = [];
  }
}
