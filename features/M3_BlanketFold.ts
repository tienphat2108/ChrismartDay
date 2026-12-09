import type * as THREE from 'three';
import { clamp01, easeInOutCubic } from '../core/easing';
import type { CoreContext, FeaturePlugin } from '../core/types';
import { VI_LOCALE } from '../locales/vi';

/**
 * M3 — Lật góc chăn lộ thiệp ẩn (~750ms, ease-in-out-cubic)
 */
export class M3BlanketFoldPlugin implements FeaturePlugin {
  readonly id = 'M3_BlanketFold';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly blanketSlot: THREE.Group;
  private readonly blanketMaterial: THREE.ShaderMaterial;
  private readonly hiddenCardSlot: THREE.Group;

  private folded = false;
  private rawProgress = 0;
  private readonly duration = 0.75; // 750ms
  private unregisters: (() => void)[] = [];

  constructor(
    blanketSlot: THREE.Group,
    blanketMaterial: THREE.ShaderMaterial,
    hiddenCardSlot: THREE.Group,
  ) {
    this.blanketSlot = blanketSlot;
    this.blanketMaterial = blanketMaterial;
    this.hiddenCardSlot = hiddenCardSlot;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;

    this.unregisters.push(
      ctx.registerInteractive(this.blanketSlot, {
        id: 'wool-blanket',
        getHoverText: () =>
          this.folded ? VI_LOCALE.hover.unfoldBlanket : VI_LOCALE.hover.foldBlanket,
        isActive: () => this.enabled,
        onClick: () => this.toggleFold(true),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.hiddenCardSlot, {
        id: 'hidden-card',
        getHoverText: () => VI_LOCALE.hover.readCard,
        isActive: () => this.enabled && this.rawProgress > 0.55,
        onClick: () => {
          this.ctx.bus.emit('card:inspect', {
            visible: true,
            title: VI_LOCALE.hiddenCard.heading,
            body: VI_LOCALE.hiddenCard.modalBody,
            signature: VI_LOCALE.hiddenCard.signature,
          });
        },
      }),
    );
  }

  setFolded(folded: boolean, notify = false): void {
    if (!this.enabled || this.folded === folded) return;
    this.folded = folded;
    this.ctx.bus.emit('blanket:state', { folded: this.folded });
    if (notify) {
      this.ctx.bus.emit('toast', {
        message: this.folded ? VI_LOCALE.toasts.blanketFolded : VI_LOCALE.toasts.blanketUnfolded,
        accent: this.folded ? 'warm' : 'info',
      });
    }
  }

  toggleFold(notify = true): void {
    this.setFolded(!this.folded, notify);
  }

  isFolded(): boolean {
    return this.folded;
  }

  update(dt: number, elapsed: number): void {
    if (!this.enabled) return;

    this.blanketMaterial.uniforms.uTime.value = this.ctx.isReducedMotion() ? 0 : elapsed;

    const target = this.folded ? 1 : 0;
    if (this.rawProgress !== target) {
      const speed = this.ctx.isReducedMotion() ? 1.5 : 1.0;
      const step = (dt * speed) / this.duration;
      if (this.rawProgress < target) {
        this.rawProgress = Math.min(target, this.rawProgress + step);
      } else {
        this.rawProgress = Math.max(target, this.rawProgress - step);
      }
      this.blanketMaterial.uniforms.uFoldProgress.value = easeInOutCubic(
        clamp01(this.rawProgress),
      );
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
  }
}
