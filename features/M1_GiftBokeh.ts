import * as THREE from 'three';
import { clamp01, easeOutBack, easeOutCubic, easeOutExpo, lerp } from '../core/easing';
import type { CoreContext, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';
import { createBokehBurstPoints, createHeartSpriteBurst } from '../shaders/bokehParticle';
import { createSurfaceCoalescePoints } from '../shaders/surfaceCoalesce';

interface MaterialOpacityBackup {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
}

/**
 * M1 — Gift Unboxing: Bokeh Particle Burst & Surface Coalescence (~1150ms)
 * Phase 1 (0–400ms, ease-out-expo): 660 soft radial bokeh particles + rising glowing hearts
 * Phase 2 (250–850ms, ease-out-cubic): 2000 surface-sampled colored points converge onto target keepsake
 * Phase 3 (700–1150ms, ease-out-back): cross-fade & scale real mesh (0.85 -> 1.0)
 */
export class M1GiftBokehPlugin implements FeaturePlugin {
  readonly id = 'M1_GiftBokeh';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly giftSlot: THREE.Group;
  private readonly revealSlot: THREE.Group;

  private bokeh!: ReturnType<typeof createBokehBurstPoints>;
  private hearts!: ReturnType<typeof createHeartSpriteBurst>;
  private coalesce!: ReturnType<typeof createSurfaceCoalescePoints>;
  private fxGroup = new THREE.Group();

  private state: 'closed' | 'opening' | 'opened' = 'closed';
  private animTime = 0;

  private revealMaterials = new Map<THREE.Material, MaterialOpacityBackup>();
  private unregisters: (() => void)[] = [];

  constructor(giftSlot: THREE.Group, revealSlot: THREE.Group) {
    this.giftSlot = giftSlot;
    this.revealSlot = revealSlot;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;

    this.fxGroup.name = 'M1_GiftBokehFX';
    this.fxGroup.position.copy(this.giftSlot.position);
    this.ctx.interiorGroup.add(this.fxGroup);

    const reduced = ctx.isReducedMotion();
    this.bokeh = createBokehBurstPoints({
      count: reduced ? 320 : 660,
      palette: ['#d93b49', '#f2c86c', '#ffebbf', '#e68c53', '#52b886', '#fff6e3'],
      spreadRadius: 1.38,
    });
    this.bokeh.points.userData.ignoreCad = true;
    this.fxGroup.add(this.bokeh.points);

    this.hearts = createHeartSpriteBurst(reduced ? 12 : 26, 0.72);
    this.hearts.points.userData.ignoreCad = true;
    this.fxGroup.add(this.hearts.points);

    this.coalesce = createSurfaceCoalescePoints(this.revealSlot, reduced ? 900 : 2000);
    this.coalesce.points.userData.ignoreCad = true;
    this.fxGroup.add(this.coalesce.points);

    this.cacheRevealMaterials();

    this.unregisters.push(
      ctx.registerInteractive(this.giftSlot, {
        id: 'gift-box',
        getHoverText: () => VI_LOCALE.hover.openGift,
        isActive: () => this.enabled && this.state === 'closed',
        onClick: () => this.triggerOpen(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.revealSlot, {
        id: 'gift-keepsake',
        getHoverText: () => VI_LOCALE.hover.rewrapGift,
        isActive: () => this.enabled && this.state === 'opened',
        onClick: () => this.resetGift(true),
      }),
    );

    this.unregisters.push(
      ctx.bus.on('assets:slotUpdated', ({ key }) => {
        if (key === 'giftRevealItem') {
          this.rebuildCoalesceSampler();
        }
      }),
    );
  }

  private cacheRevealMaterials(): void {
    this.revealMaterials.clear();
    this.revealSlot.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!this.revealMaterials.has(mat)) {
          this.revealMaterials.set(mat, {
            transparent: mat.transparent,
            opacity: mat.opacity,
            depthWrite: mat.depthWrite,
          });
        }
      }
    });
  }

  private rebuildCoalesceSampler(): void {
    this.fxGroup.remove(this.coalesce.points);
    this.coalesce.geometry.dispose();
    this.coalesce.material.dispose();

    this.coalesce = createSurfaceCoalescePoints(
      this.revealSlot,
      this.ctx.isReducedMotion() ? 900 : 2000,
    );
    this.coalesce.points.userData.ignoreCad = true;
    this.fxGroup.add(this.coalesce.points);
    this.cacheRevealMaterials();
  }

  private applyRevealOpacity(factor: number): void {
    const f = clamp01(factor);
    for (const [mat, orig] of this.revealMaterials.entries()) {
      mat.transparent = f < 0.999 ? true : orig.transparent;
      mat.opacity = orig.opacity * f;
      mat.depthWrite = f > 0.85 ? orig.depthWrite : false;
      mat.needsUpdate = true;
    }
  }

  triggerOpen(notify = true): void {
    if (!this.enabled || this.state !== 'closed') return;
    this.state = 'opening';
    this.animTime = 0;

    this.fxGroup.position.copy(this.giftSlot.position);
    this.revealSlot.position.copy(this.giftSlot.position);

    this.giftSlot.visible = false;
    this.revealSlot.visible = false;
    this.revealSlot.scale.setScalar(0.85);
    this.applyRevealOpacity(0);

    this.bokeh.points.visible = true;
    this.bokeh.material.uniforms.uProgress.value = 0;
    this.bokeh.material.uniforms.uAlpha.value = 1;

    this.hearts.points.visible = true;
    this.hearts.material.uniforms.uProgress.value = 0;
    this.hearts.material.uniforms.uAlpha.value = 1;

    this.coalesce.points.visible = true;
    this.coalesce.material.uniforms.uProgress.value = 0;
    this.coalesce.material.uniforms.uAlpha.value = 0;

    this.ctx.bus.emit('gift:state', { opened: true });
    if (notify) {
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.giftOpened,
        accent: 'gold',
      });
    }
  }

  resetGift(notify = false): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.animTime = 0;
    this.giftSlot.visible = true;
    this.revealSlot.visible = false;
    this.bokeh.points.visible = false;
    this.hearts.points.visible = false;
    this.coalesce.points.visible = false;
    this.ctx.bus.emit('gift:state', { opened: false });
    if (notify) {
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.giftRewrapped,
        accent: 'info',
      });
    }
  }

  update(dt: number, elapsed: number): void {
    if (!this.enabled) return;

    this.bokeh.material.uniforms.uTime.value = elapsed;
    this.hearts.material.uniforms.uTime.value = elapsed;
    this.coalesce.material.uniforms.uTime.value = elapsed;

    if (this.state === 'opened' && !this.ctx.isReducedMotion()) {
      this.revealSlot.rotation.y += dt * 0.45;
    }

    if (this.state !== 'opening') return;

    const speed = this.ctx.isReducedMotion() ? 1.6 : 1.0;
    this.animTime += dt * speed;
    const tMs = this.animTime * 1000;

    // Phase 1 (0–400ms, ease-out-expo)
    const p1Eased = easeOutExpo(clamp01(tMs / 400));
    this.bokeh.material.uniforms.uProgress.value =
      lerp(0, 0.72, p1Eased) + clamp01((tMs - 400) / 550) * 0.28;
    this.bokeh.material.uniforms.uAlpha.value = 1 - clamp01((tMs - 420) / 480);

    const heartP = clamp01(tMs / 1050);
    this.hearts.material.uniforms.uProgress.value = easeOutCubic(heartP);
    this.hearts.material.uniforms.uAlpha.value = 1 - clamp01((tMs - 650) / 420);

    // Phase 2 (250–850ms, ease-out-cubic)
    const p2Eased = easeOutCubic(clamp01((tMs - 250) / 600));
    const coalesceIn = clamp01((tMs - 220) / 140);
    const coalesceOut = 1 - clamp01((tMs - 760) / 360);
    this.coalesce.material.uniforms.uProgress.value = p2Eased;
    this.coalesce.material.uniforms.uAlpha.value = coalesceIn * coalesceOut;

    // Phase 3 (700–1150ms, ease-out-back)
    if (tMs >= 700) {
      this.revealSlot.visible = true;
      const p3Raw = clamp01((tMs - 700) / 450);
      this.revealSlot.scale.setScalar(lerp(0.85, 1.0, easeOutBack(p3Raw, 1.55)));
      this.applyRevealOpacity(easeOutCubic(p3Raw));
    }

    if (tMs >= 1150) {
      this.state = 'opened';
      this.revealSlot.visible = true;
      this.revealSlot.scale.setScalar(1);
      this.applyRevealOpacity(1);
      this.bokeh.points.visible = false;
      this.hearts.points.visible = false;
      this.coalesce.points.visible = false;
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    for (const off of this.unregisters) off();
    this.unregisters = [];
    this.ctx.interiorGroup.remove(this.fxGroup);
    this.bokeh.geometry.dispose();
    this.bokeh.material.dispose();
    this.hearts.geometry.dispose();
    this.hearts.material.dispose();
    this.coalesce.geometry.dispose();
    this.coalesce.material.dispose();
    this.revealMaterials.clear();
  }
}
