import * as THREE from 'three';
import type { CameraController } from '../core/CameraController';
import { ChristmasAudioEngine } from '../core/ChristmasAudio';
import { clamp01, damp, easeInOutCubic, easeOutBack, easeOutCubic, lerp } from '../core/easing';
import { isEditableElement } from '../core/inputGuard';
import type { CoreContext, FeaturePlugin, InteractiveEntry } from '../core/types';
import { VI_LOCALE } from '../locales/vi';
import { createBokehBurstPoints, createHeartSpriteBurst } from '../shaders/bokehParticle';

export interface MicroPropsRefs {
  deskDrawer: THREE.Group;
  secretGift: THREE.Group;
  extraGifts: THREE.Group;
  christmasBell: THREE.Group;
  christmasBellPivot: THREE.Group;
  fireplace: THREE.Group;
  stockings: THREE.Group;
  stockingPivots: THREE.Group[];
  fireplaceFireMaterial: THREE.ShaderMaterial;
  fireplaceEmberMaterial: THREE.ShaderMaterial;
  piano: THREE.Group;
  pianoWhiteKeys: THREE.Mesh[];
  pianoNoteMaterial: THREE.ShaderMaterial;
  vinylPlayer: THREE.Group;
  vinylPlatter: THREE.Group;
  vinylTonearm: THREE.Group;
  musicNoteMaterial: THREE.ShaderMaterial;
  coffeeCup: THREE.Group;
  steamMaterial: THREE.ShaderMaterial;
  astronautPlush: THREE.Group;
  telemetryScreen: THREE.Group;
  telemetryMaterial: THREE.ShaderMaterial;
}

/**
 * M6 — Interactive Props Registry & Micro-FX
 * - Fixed flush Desk Drawer (450ms ease-out-cubic, +0.38m smooth slide) + Secret Gift
 * - 5-Song Christmas Jukebox powering BOTH Vinyl Turntable (33 RPM) & Upright Piano (animated 3D keys!)
 * - Stone Fireplace & Chimney (stoking flames + embers) + 4 Hanging Knitted Stockings (swing physics)
 * - Extra Gift Pile (festive bokeh sparkles + Vietnamese Christmas wishes)
 * - Christmas Bell, Astronaut Plush (bounceHearts), Steaming Cocoa, Telemetry Screen
 */
export class M6MicroInteractionsPlugin implements FeaturePlugin {
  readonly id = 'M6_MicroInteractions';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly cameraController: CameraController;
  private readonly props: MicroPropsRefs;

  private readonly raycaster = new THREE.Raycaster();
  private readonly centerNDC = new THREE.Vector2(0, 0);
  private readonly pointerNDC = new THREE.Vector2(-99, -99);
  private readonly interactMaxDistance = 4.2;
  private pointerInside = false;
  private wasScriptedOnDown = false;
  private hoveredEntry: InteractiveEntry | null = null;
  private lastHoverText: string | null = null;

  // Fixed flush drawer slide state
  private drawerOpen = false;
  private drawerRaw = 0;
  private readonly drawerRestZ: number;

  // Secret gift & extra gift sparkle FX
  private secretGiftOpened = false;
  private secretGiftBurstTime = -1;
  private secretBokeh!: ReturnType<typeof createBokehBurstPoints>;
  private extraGiftBurstTime = -1;
  private extraGiftBokeh!: ReturnType<typeof createBokehBurstPoints>;
  private wishIndex = 0;

  // 5-Song Christmas Jukebox (Vinyl + Piano)
  private audioEngine!: ChristmasAudioEngine;
  private tonearmRaw = 0;
  private pianoKeyEnergy: number[] = [];

  // Bell & Stockings swing physics + Fireplace boost
  private bellSwingTime = -1;
  private stockingSwingTime = -1;
  private fireBoost = 0;

  // Plush bounce + steam + telemetry
  private plushBounceTime = -1;
  private readonly plushBounceDuration = 0.55;
  private plushHearts!: ReturnType<typeof createHeartSpriteBurst>;
  private steamBoost = 0;
  private telemetryPulse = 0;
  private unregisters: (() => void)[] = [];

  constructor(cameraController: CameraController, props: MicroPropsRefs) {
    this.cameraController = cameraController;
    this.props = props;
    this.drawerRestZ = props.deskDrawer.position.z;
    this.pianoKeyEnergy = new Array(props.pianoWhiteKeys.length).fill(0);
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;

    this.audioEngine = new ChristmasAudioEngine(!ctx.options.enableAudio, (midi, voice) => {
      if (voice === 'piano' && this.pianoKeyEnergy.length > 0) {
        const keyIdx = Math.abs(midi - 60) % this.pianoKeyEnergy.length;
        this.pianoKeyEnergy[keyIdx] = 1.0;
      }
    });

    this.plushHearts = createHeartSpriteBurst(10, 0.38);
    this.plushHearts.points.position.set(0, 0.34, 0);
    this.plushHearts.points.userData.ignoreCad = true;
    this.plushHearts.points.userData.ignoreRaycast = true;
    this.plushHearts.points.raycast = () => {};
    this.props.astronautPlush.add(this.plushHearts.points);

    this.secretBokeh = createBokehBurstPoints({
      count: 140,
      palette: ['#f2c97d', '#ffdf9e', '#d94c5a', '#fff5dc'],
      spreadRadius: 0.45,
    });
    this.secretBokeh.points.position.copy(this.props.secretGift.position);
    this.secretBokeh.points.userData.ignoreCad = true;
    this.secretBokeh.points.userData.ignoreRaycast = true;
    this.secretBokeh.points.raycast = () => {};
    this.props.deskDrawer.add(this.secretBokeh.points);

    this.extraGiftBokeh = createBokehBurstPoints({
      count: 220,
      palette: ['#f2c97d', '#54c28d', '#e04554', '#ffe9b8', '#68b4ff'],
      spreadRadius: 1.05,
    });
    this.extraGiftBokeh.points.position.set(-1.85, 0.28, -1.15);
    this.extraGiftBokeh.points.userData.ignoreCad = true;
    this.extraGiftBokeh.points.userData.ignoreRaycast = true;
    this.extraGiftBokeh.points.raycast = () => {};
    this.ctx.interiorGroup.add(this.extraGiftBokeh.points);

    // Register interactive props with 100% Vietnamese hover pills
    this.unregisters.push(
      ctx.registerInteractive(this.props.secretGift, {
        id: 'secret-gift',
        getHoverText: () => VI_LOCALE.hover.openSecretGift,
        isActive: () =>
          this.enabled &&
          this.ctx.interiorGroup.visible &&
          this.drawerRaw > 0.65 &&
          !this.secretGiftOpened,
        onClick: () => this.openSecretGift(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.deskDrawer, {
        id: 'desk-drawer',
        getHoverText: () =>
          this.drawerOpen ? VI_LOCALE.hover.closeDrawer : VI_LOCALE.hover.openDrawer,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.toggleDrawer(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.extraGifts, {
        id: 'extra-gifts',
        getHoverText: () => VI_LOCALE.hover.extraGifts,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.triggerExtraGiftsWish(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.stockings, {
        id: 'christmas-stockings',
        getHoverText: () => VI_LOCALE.hover.swingStockings,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.swingStockings(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.fireplace, {
        id: 'christmas-fireplace',
        getHoverText: () => VI_LOCALE.hover.stokeFire,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.stokeFireplace(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.piano, {
        id: 'christmas-piano',
        getHoverText: () =>
          this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'piano'
            ? VI_LOCALE.hover.pausePiano
            : VI_LOCALE.hover.playPiano,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.togglePiano(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.christmasBell, {
        id: 'christmas-bell',
        getHoverText: () => VI_LOCALE.hover.ringBell,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.ringChristmasBell(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.vinylPlayer, {
        id: 'vinyl-player',
        getHoverText: () =>
          this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'vinyl'
            ? VI_LOCALE.hover.pauseVinyl
            : VI_LOCALE.hover.playVinyl,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.toggleVinyl(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.astronautPlush, {
        id: 'astronaut-plush',
        getHoverText: () => VI_LOCALE.hover.interact,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => this.triggerPlushBounce(),
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.coffeeCup, {
        id: 'coffee-cup',
        getHoverText: () => VI_LOCALE.hover.interact,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => {
          this.steamBoost = 1.0;
          this.ctx.bus.emit('toast', {
            message: VI_LOCALE.toasts.cocoaStirred,
            accent: 'warm',
          });
        },
      }),
    );

    this.unregisters.push(
      ctx.registerInteractive(this.props.telemetryScreen, {
        id: 'telemetry-screen',
        getHoverText: () => VI_LOCALE.hover.interact,
        isActive: () => this.enabled && this.ctx.interiorGroup.visible,
        onClick: () => {
          this.telemetryPulse = 1.0;
          this.ctx.bus.emit('toast', {
            message: VI_LOCALE.toasts.telemetryPulse,
            accent: 'gold',
          });
        },
      }),
    );

    const canvas = ctx.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
  }

  private emitAudioState(): void {
    this.ctx.bus.emit('audio:state', {
      playing: this.audioEngine.isPlaying(),
      muted: this.audioEngine.isMuted(),
      trackTitle: this.audioEngine.getCurrentTrack().titleVi,
      voice: this.audioEngine.getVoice(),
    });
  }

  toggleAudioFromDock(): void {
    if (!this.audioEngine.isPlaying()) {
      const track = this.audioEngine.start('vinyl');
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.vinylPlaying(track.titleVi),
        accent: 'gold',
      });
    } else if (this.audioEngine.isMuted()) {
      this.audioEngine.setMuted(false);
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.audioUnmuted(this.audioEngine.getCurrentTrack().titleVi),
        accent: 'gold',
      });
    } else {
      this.audioEngine.pause();
      this.ctx.bus.emit('toast', { message: VI_LOCALE.toasts.audioMuted, accent: 'info' });
    }
    this.emitAudioState();
  }

  nextChristmasSong(): void {
    const track = this.audioEngine.nextTrack();
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.nextSong(track.titleVi),
      accent: 'gold',
    });
    this.emitAudioState();
  }

  resetProps(): void {
    this.drawerOpen = false;
    this.secretGiftOpened = false;
    this.props.secretGift.visible = true;
    this.secretBokeh.points.visible = false;
    this.extraGiftBokeh.points.visible = false;
    if (this.audioEngine.isPlaying()) {
      this.audioEngine.pause();
      this.emitAudioState();
    }
  }

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'Space' && this.cameraController.getMode() === 'interior' && !this.cameraController.isScripted()) {
      const hit = this.pickInteractive();
      if (hit) {
        e.preventDefault();
        hit.config.onClick?.();
        this.setHovered(this.pickInteractive());
      }
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled || e.button !== 0) return;
    this.wasScriptedOnDown = this.cameraController.isScripted();
    if (this.wasScriptedOnDown) return;

    // In Pointer Lock FPS mode, left-click triggers gaze target immediately on press
    if (this.cameraController.isPointerLocked() && this.cameraController.getMode() === 'interior') {
      const hit = this.pickInteractive();
      if (hit) {
        hit.config.onClick?.();
        this.setHovered(this.pickInteractive());
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.pointerInside = true;
    this.updatePointerNDC(e);
  };

  private onPointerLeave = (): void => {
    this.pointerInside = false;
    if (this.cameraController.getMode() === 'exterior') {
      this.setHovered(null);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.enabled || e.button !== 0) return;
    if (this.wasScriptedOnDown) {
      this.wasScriptedOnDown = false;
      return;
    }
    if (this.cameraController.isScripted()) return;
    // Pointer-locked clicks were already handled responsively in onPointerDown
    if (this.cameraController.isPointerLocked()) return;
    if (this.cameraController.didDrag()) return;

    this.updatePointerNDC(e);
    const hit = this.pickInteractive();
    if (hit) {
      hit.config.onClick?.();
      this.setHovered(this.pickInteractive());
    } else if (
      this.cameraController.getMode() === 'interior' &&
      e.pointerType === 'mouse'
    ) {
      // Clicking open space inside cabin enters FPS Pointer Lock for natural mouse look
      this.cameraController.requestPointerLock();
    }
  };

  private pickInteractive(): InteractiveEntry | null {
    const entries = this.ctx.getInteractiveEntries().filter((entry) => {
      if (!this.isVisibleInHierarchy(entry.object)) return false;
      if (entry.config.isActive && !entry.config.isActive()) return false;
      return true;
    });
    if (entries.length === 0) return null;

    const isInterior = this.cameraController.getMode() === 'interior';
    if (isInterior) {
      // Always cast strictly from center camera gaze direction (0, 0), never offset mouse angle!
      this.raycaster.setFromCamera(this.centerNDC, this.ctx.camera);
      this.raycaster.far = this.interactMaxDistance;

      // Intersect full interiorGroup so walls/desk/furniture properly occlude objects behind them
      const hits = this.raycaster.intersectObjects(this.ctx.interiorGroup.children, true);
      if (hits.length === 0) return null;

      for (const hit of hits) {
        const obj = hit.object;
        if (!(obj as THREE.Mesh).isMesh) continue;
        if (obj.userData.ignoreRaycast || obj.userData.isCadOverlay) continue;
        if (!this.isVisibleInHierarchy(obj)) continue;

        // Skip blanket triangles that have visually folded away in the GPU vertex shader
        if (obj.name === 'FoldableBlanketMesh' && hit.uv) {
          const mat = (obj as THREE.Mesh).material as THREE.ShaderMaterial;
          const foldProgress = (mat?.uniforms?.uFoldProgress?.value as number | undefined) ?? 0;
          if (foldProgress > 0.05) {
            const foldLimit = lerp(0.02, 0.94, clamp01(foldProgress));
            if (hit.uv.x + hit.uv.y < foldLimit) {
              continue;
            }
          }
        }

        // Walk up from exact hit mesh so nested children (secretGift inside deskDrawer, stockings inside fireplace) win!
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          const matched = entries.find((e) => e.object === cur);
          if (matched) return matched;
          cur = cur.parent;
        }

        // Hit a solid non-interactive occluder (wall, desk frame, bed frame, etc.) — stop line of sight
        return null;
      }
      return null;
    }

    // Exterior orbital mode: cursor raycasting
    this.raycaster.setFromCamera(this.pointerNDC, this.ctx.camera);
    this.raycaster.far = Infinity;
    const roots = entries.map((e) => e.object);
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length === 0) return null;

    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        const matched = entries.find((e) => e.object === cur);
        if (matched) return matched;
        cur = cur.parent;
      }
    }
    return null;
  }

  private isVisibleInHierarchy(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private setHovered(entry: InteractiveEntry | null): void {
    if (entry === this.hoveredEntry) {
      this.refreshHoverText();
      return;
    }
    this.hoveredEntry?.config.onHoverChange?.(false);
    this.hoveredEntry = entry;
    this.hoveredEntry?.config.onHoverChange?.(true);
    this.refreshHoverText();
  }

  private refreshHoverText(): void {
    const text = this.hoveredEntry ? this.hoveredEntry.config.getHoverText() : null;
    if (text !== this.lastHoverText) {
      this.lastHoverText = text;
      this.ctx.renderer.domElement.style.cursor = text
        ? (this.hoveredEntry?.config.cursor ?? 'pointer')
        : 'grab';
      this.ctx.bus.emit('hover:change', text);
    }
  }

  private toggleDrawer(): void {
    this.drawerOpen = !this.drawerOpen;
    this.ctx.bus.emit('toast', {
      message: this.drawerOpen ? VI_LOCALE.toasts.drawerOpened : VI_LOCALE.toasts.drawerClosed,
      accent: 'info',
    });
  }

  private openSecretGift(): void {
    if (this.secretGiftOpened) return;
    this.secretGiftOpened = true;
    this.props.secretGift.visible = false;
    this.secretGiftBurstTime = 0;
    this.secretBokeh.points.visible = true;
    this.secretBokeh.material.uniforms.uProgress.value = 0;
    this.secretBokeh.material.uniforms.uAlpha.value = 1;
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.secretGiftOpened,
      accent: 'gold',
    });
  }

  private triggerExtraGiftsWish(): void {
    this.extraGiftBurstTime = 0;
    this.extraGiftBokeh.points.visible = true;
    this.extraGiftBokeh.material.uniforms.uProgress.value = 0;
    this.extraGiftBokeh.material.uniforms.uAlpha.value = 1;
    const wish = VI_LOCALE.giftWishes[this.wishIndex % VI_LOCALE.giftWishes.length];
    this.wishIndex++;
    this.ctx.bus.emit('toast', { message: wish, accent: 'gold' });
  }

  private stokeFireplace(): void {
    this.fireBoost = 1.0;
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.fireStoked,
      accent: 'warm',
    });
  }

  private swingStockings(): void {
    this.stockingSwingTime = 0;
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.stockingsSwung,
      accent: 'warm',
    });
  }

  private togglePiano(): void {
    if (this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'piano') {
      this.audioEngine.pause();
      this.ctx.bus.emit('toast', { message: VI_LOCALE.toasts.pianoPaused, accent: 'info' });
    } else {
      const track = this.audioEngine.start('piano');
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.pianoPlaying(track.titleVi),
        accent: 'gold',
      });
    }
    this.emitAudioState();
  }

  private toggleVinyl(): void {
    if (this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'vinyl') {
      this.audioEngine.pause();
      this.ctx.bus.emit('toast', { message: VI_LOCALE.toasts.vinylPaused, accent: 'info' });
    } else {
      const track = this.audioEngine.start('vinyl');
      this.ctx.bus.emit('toast', {
        message: VI_LOCALE.toasts.vinylPlaying(track.titleVi),
        accent: 'gold',
      });
    }
    this.emitAudioState();
  }

  private ringChristmasBell(): void {
    this.bellSwingTime = 0;
    this.audioEngine.playBellChime();
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.bellRung,
      accent: 'gold',
    });
  }

  private triggerPlushBounce(): void {
    this.plushBounceTime = 0;
    this.plushHearts.points.visible = true;
    this.plushHearts.material.uniforms.uProgress.value = 0;
    this.plushHearts.material.uniforms.uAlpha.value = 1;
    this.ctx.bus.emit('toast', {
      message: VI_LOCALE.toasts.plushHello,
      accent: 'warm',
    });
  }

  update(dt: number, elapsed: number): void {
    if (!this.enabled) return;
    const reduced = this.ctx.isReducedMotion();

    // 1. Gaze raycast in interior mode (always centered on camera look direction, paused during drag),
    //    pointer raycast in exterior mode.
    const isInterior = this.cameraController.getMode() === 'interior';
    if (!this.cameraController.isScripted() && !this.cameraController.isDragging()) {
      if (isInterior || this.pointerInside) {
        this.setHovered(this.pickInteractive());
      } else if (this.hoveredEntry) {
        this.setHovered(null);
      }
    } else if (this.hoveredEntry) {
      this.setHovered(null);
    }

    // 2. Fixed flush Desk Drawer slide (450ms ease-out-cubic, +0.38m straight out!)
    const drawerTarget = this.drawerOpen ? 1 : 0;
    if (this.drawerRaw !== drawerTarget) {
      const step = dt / 0.45;
      this.drawerRaw =
        this.drawerRaw < drawerTarget
          ? Math.min(drawerTarget, this.drawerRaw + step)
          : Math.max(drawerTarget, this.drawerRaw - step);
      this.props.deskDrawer.position.z =
        this.drawerRestZ + easeOutCubic(clamp01(this.drawerRaw)) * 0.38;
    }

    // Secret gift & extra gift sparkle bursts
    this.secretBokeh.material.uniforms.uTime.value = elapsed;
    if (this.secretGiftBurstTime >= 0) {
      this.secretGiftBurstTime += dt;
      const p = clamp01(this.secretGiftBurstTime / 0.85);
      this.secretBokeh.material.uniforms.uProgress.value = easeOutCubic(p);
      this.secretBokeh.material.uniforms.uAlpha.value = 1 - clamp01((p - 0.5) / 0.5);
      if (p >= 1) {
        this.secretGiftBurstTime = -1;
        this.secretBokeh.points.visible = false;
      }
    }

    this.extraGiftBokeh.material.uniforms.uTime.value = elapsed;
    if (this.extraGiftBurstTime >= 0) {
      this.extraGiftBurstTime += dt;
      const p = clamp01(this.extraGiftBurstTime / 0.95);
      this.extraGiftBokeh.material.uniforms.uProgress.value = easeOutCubic(p);
      this.extraGiftBokeh.material.uniforms.uAlpha.value = 1 - clamp01((p - 0.52) / 0.48);
      if (p >= 1) {
        this.extraGiftBurstTime = -1;
        this.extraGiftBokeh.points.visible = false;
      }
    }

    // 3. Vinyl turntable (33 RPM + 500ms tonearm) & Upright Piano (animated 3D keys!)
    const vinylActive = this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'vinyl';
    const pianoActive = this.audioEngine.isPlaying() && this.audioEngine.getVoice() === 'piano';

    const armTarget = vinylActive ? 1 : 0;
    if (this.tonearmRaw !== armTarget) {
      const step = dt / 0.5;
      this.tonearmRaw =
        this.tonearmRaw < armTarget
          ? Math.min(armTarget, this.tonearmRaw + step)
          : Math.max(armTarget, this.tonearmRaw - step);
      this.props.vinylTonearm.rotation.y = easeInOutCubic(clamp01(this.tonearmRaw)) * 0.44;
    }
    if (vinylActive) {
      this.props.vinylPlatter.rotation.y -= dt * (reduced ? 1.1 : 3.49);
    }

    this.props.musicNoteMaterial.uniforms.uTime.value = elapsed;
    this.props.musicNoteMaterial.uniforms.uActive.value = damp(
      this.props.musicNoteMaterial.uniforms.uActive.value as number,
      vinylActive ? 1 : 0,
      5,
      dt,
    );

    this.props.pianoNoteMaterial.uniforms.uTime.value = elapsed;
    this.props.pianoNoteMaterial.uniforms.uActive.value = damp(
      this.props.pianoNoteMaterial.uniforms.uActive.value as number,
      pianoActive ? 1 : 0,
      5,
      dt,
    );

    // Depress & smoothly rebound individual 3D piano white keys in sync with notes!
    for (let i = 0; i < this.props.pianoWhiteKeys.length; i++) {
      const e = damp(this.pianoKeyEnergy[i], 0, 12, dt);
      this.pianoKeyEnergy[i] = e;
      const key = this.props.pianoWhiteKeys[i];
      const restY = (key.userData.restY as number) ?? 0.768;
      key.position.y = restY - e * 0.014;
      key.rotation.x = e * 0.06;
    }

    // 4. Fireplace flames, embers & hanging stockings gentle sway
    this.fireBoost = damp(this.fireBoost, 0, 1.4, dt);
    this.props.fireplaceFireMaterial.uniforms.uTime.value = reduced ? elapsed * 0.35 : elapsed;
    this.props.fireplaceFireMaterial.uniforms.uIntensity.value = 1.0 + this.fireBoost * 0.85;
    this.props.fireplaceEmberMaterial.uniforms.uTime.value = reduced ? elapsed * 0.35 : elapsed;
    this.props.fireplaceEmberMaterial.uniforms.uBoost.value = this.fireBoost;

    if (this.stockingSwingTime >= 0) {
      this.stockingSwingTime += dt;
      const decay = Math.exp(-this.stockingSwingTime * 1.6);
      this.props.stockingPivots.forEach((pivot, idx) => {
        pivot.rotation.z =
          Math.sin(this.stockingSwingTime * (5.8 + idx * 0.45) + idx * 0.8) * 0.32 * decay;
      });
      if (this.stockingSwingTime > 3.0) {
        this.stockingSwingTime = -1;
      }
    } else if (!reduced) {
      // Subtle warm hearth-convection idle sway on the 4 stockings
      this.props.stockingPivots.forEach((pivot, idx) => {
        pivot.rotation.z = Math.sin(elapsed * 1.15 + idx * 1.3) * 0.028;
      });
    }

    // 5. Christmas Bell swing
    if (this.bellSwingTime >= 0) {
      this.bellSwingTime += dt;
      const decay = Math.exp(-this.bellSwingTime * 2.2);
      this.props.christmasBellPivot.rotation.z =
        Math.sin(this.bellSwingTime * 11.5) * 0.42 * decay;
      if (this.bellSwingTime > 2.4) {
        this.bellSwingTime = -1;
        this.props.christmasBellPivot.rotation.z = 0;
      }
    }

    // 6. Plush bounce (scaleY 1 -> 0.85 -> 1.12 -> 1 over 550ms) + 10 hearts
    this.plushHearts.material.uniforms.uTime.value = elapsed;
    if (this.plushBounceTime >= 0) {
      this.plushBounceTime += dt;
      const p = clamp01(this.plushBounceTime / this.plushBounceDuration);
      let scaleY = 1;
      if (p < 0.25) {
        scaleY = lerp(1.0, 0.85, easeOutCubic(p / 0.25));
      } else if (p < 0.65) {
        scaleY = lerp(0.85, 1.12, easeOutBack((p - 0.25) / 0.4, 1.4));
      } else {
        scaleY = lerp(1.12, 1.0, easeOutBack((p - 0.65) / 0.35, 1.2));
      }
      const squashXZ = 1 / Math.sqrt(Math.max(scaleY, 0.65));
      this.props.astronautPlush.scale.set(squashXZ, scaleY, squashXZ);

      const heartP = clamp01(this.plushBounceTime / 1.05);
      this.plushHearts.material.uniforms.uProgress.value = easeOutCubic(heartP);
      this.plushHearts.material.uniforms.uAlpha.value = 1 - clamp01((heartP - 0.65) / 0.35);

      if (this.plushBounceTime >= 1.08) {
        this.plushBounceTime = -1;
        this.props.astronautPlush.scale.set(1, 1, 1);
        this.plushHearts.points.visible = false;
      } else if (p >= 1) {
        this.props.astronautPlush.scale.set(1, 1, 1);
      }
    }

    // 7. Coffee steam + Telemetry screen
    this.props.steamMaterial.uniforms.uTime.value = reduced ? elapsed * 0.3 : elapsed;
    this.steamBoost = damp(this.steamBoost, 0, 2.2, dt);
    this.props.steamMaterial.uniforms.uBoost.value = this.steamBoost;

    this.props.telemetryMaterial.uniforms.uTime.value = reduced ? elapsed * 0.35 : elapsed;
    this.telemetryPulse = damp(this.telemetryPulse, 0, 3.0, dt);
    this.props.telemetryMaterial.uniforms.uPulse.value = this.telemetryPulse;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.setHovered(null);
      this.audioEngine.pause();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    const canvas = this.ctx.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);

    for (const off of this.unregisters) off();
    this.unregisters = [];

    this.audioEngine.dispose();

    this.props.astronautPlush.remove(this.plushHearts.points);
    this.plushHearts.geometry.dispose();
    this.plushHearts.material.dispose();

    this.props.deskDrawer.remove(this.secretBokeh.points);
    this.secretBokeh.geometry.dispose();
    this.secretBokeh.material.dispose();

    this.ctx.interiorGroup.remove(this.extraGiftBokeh.points);
    this.extraGiftBokeh.geometry.dispose();
    this.extraGiftBokeh.material.dispose();
  }
}
