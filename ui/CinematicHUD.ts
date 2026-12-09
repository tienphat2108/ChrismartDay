import { isEditableElement } from '../core/inputGuard';
import type { AspectMode, CameraMode, CoreContext, LightingTheme } from '../core/types';
import { VI_LOCALE } from '../locales/vi';
import './hud.css';

export interface HudActions {
  onSelectCabin: () => void;
  onToggleZeroG: () => void;
  onSelectSpace: () => void;
  onToggleCad: () => void;
  onToggleLighting: () => void;
  onToggleAudio: () => void;
  onNextSong: () => void;
  onResetAll: () => void;
  onStartDemo916: () => void;
  onStartDemo169: () => void;
  onFreeRoam: () => void;
  onAspectChange: (mode: AspectMode) => void;
}

const SVG_STAR_4PT = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" stroke="#E8D1A8" stroke-width="1.35" fill="rgba(232,209,168,0.22)"/></svg>`;
const SVG_PLAY = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 3.2L12.5 8L4.5 12.8V3.2Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const SVG_SUN = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="2.8" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.8V3.2M8 12.8V14.2M1.8 8H3.2M12.8 8H14.2M3.6 3.6L4.6 4.6M11.4 11.4L12.4 12.4M12.4 3.6L11.4 4.6M4.6 11.4L3.6 12.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>`;
const SVG_MOON = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4A5.4 5.4 0 1 0 12.6 9.8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const SVG_CABIN = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 7.5L8 3L13.5 7.5V13H2.5V7.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const SVG_ZEROG = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="2.6" stroke="currentColor" stroke-width="1.3"/><ellipse cx="8" cy="8" rx="6.2" ry="2.6" transform="rotate(-24 8 8)" stroke="currentColor" stroke-width="1.2"/></svg>`;
const SVG_SPACE = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.2C10.5 4.2 11.4 7.3 11.4 10.6L8 12.4L4.6 10.6C4.6 7.3 5.5 4.2 8 2.2Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/><circle cx="8" cy="7.2" r="1.1" fill="currentColor"/></svg>`;
const SVG_WIRE = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2L13.2 5V11L8 14L2.8 11V5L8 2Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/><path d="M8 2V14M2.8 5L13.2 11M13.2 5L2.8 11" stroke="currentColor" stroke-width="0.95" opacity="0.65"/></svg>`;
const SVG_AUDIO = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 6.2H5.6L9.2 3.4V12.6L5.6 9.8H3V6.2Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/><path d="M11.3 5.8C12.3 6.9 12.3 9.1 11.3 10.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>`;
const SVG_NEXT = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 3.6L9.8 8L3.5 12.4V3.6Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/><path d="M12 3.8V12.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>`;
const SVG_RESET = `<svg class="artemis-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8A4.8 4.8 0 1 1 4.6 11.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M3.2 4.6V8H6.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export class CinematicHUD {
  private readonly ctx: CoreContext;
  private readonly actions: HudActions;

  private aspectLayer: HTMLDivElement;
  private aspectFrame: HTMLDivElement;
  private viewfinderEl: HTMLDivElement;
  private reticleEl: HTMLDivElement;
  private hudEl: HTMLDivElement;

  private hoverPillEl: HTMLDivElement;
  private hoverTextEl: HTMLSpanElement;

  private statusModeEl: HTMLSpanElement;
  private statusDetailEl: HTMLSpanElement;

  private btnDemo916: HTMLButtonElement;
  private btnDemo169: HTMLButtonElement;
  private btnAspectToggle: HTMLButtonElement;
  private btnLighting: HTMLButtonElement;
  private btnFreeRoam: HTMLButtonElement;

  private btnDockCabin: HTMLButtonElement;
  private btnDockZeroG: HTMLButtonElement;
  private btnDockSpace: HTMLButtonElement;
  private btnDockWire: HTMLButtonElement;
  private btnDockAudio: HTMLButtonElement;
  private btnDockNextSong: HTMLButtonElement;
  private btnDockReset: HTMLButtonElement;

  private cardModalEl: HTMLDivElement;
  private cardTitleEl: HTMLHeadingElement;
  private cardBodyEl: HTMLParagraphElement;
  private cardSigEl: HTMLParagraphElement;

  private currentMode: CameraMode = 'interior';
  private zeroG = false;
  private cad = false;
  private lightingTheme: LightingTheme = 'night';
  private audioPlaying = false;
  private audioMuted = false;
  private tourActive = false;
  private tourPreset: '9:16' | '16:9' | null = null;
  private aspect: AspectMode = 'full';
  private pointerLocked = false;
  private cardOpen = false;
  private gazeTargeted = false;

  private activeToast: string | null = null;
  private toastTimer: number | null = null;
  private unsubs: (() => void)[] = [];

  constructor(ctx: CoreContext, actions: HudActions) {
    this.ctx = ctx;
    this.actions = actions;
    this.aspect = ctx.options.initialAspect;
    this.lightingTheme = ctx.options.initialLighting;

    this.aspectLayer = document.createElement('div');
    this.aspectLayer.className = 'artemis-aspect-layer';
    this.aspectFrame = document.createElement('div');
    this.aspectFrame.className = 'artemis-aspect-frame';
    this.aspectLayer.appendChild(this.aspectFrame);
    ctx.container.appendChild(this.aspectLayer);

    this.viewfinderEl = document.createElement('div');
    this.viewfinderEl.className = 'artemis-viewfinder';
    this.viewfinderEl.innerHTML = `
      <span class="artemis-bracket artemis-bracket-tl"></span>
      <span class="artemis-bracket artemis-bracket-tr"></span>
      <span class="artemis-bracket artemis-bracket-bl"></span>
      <span class="artemis-bracket artemis-bracket-br"></span>
    `;
    ctx.container.appendChild(this.viewfinderEl);

    this.reticleEl = document.createElement('div');
    this.reticleEl.className = 'artemis-reticle';
    this.reticleEl.innerHTML = `
      <span class="artemis-reticle-ring"></span>
      <span class="artemis-reticle-dot"></span>
    `;
    ctx.container.appendChild(this.reticleEl);

    this.hudEl = document.createElement('div');
    this.hudEl.className = 'artemis-hud';

    const topBar = document.createElement('div');
    topBar.className = 'artemis-top-bar';

    const emblem = document.createElement('div');
    emblem.className = 'artemis-emblem';
    emblem.innerHTML = `
      <div class="artemis-medallion">${SVG_STAR_4PT}</div>
      <div class="artemis-emblem-text">
        <p class="artemis-eyebrow">${VI_LOCALE.emblem.eyebrow}</p>
        <h1 class="artemis-title">${VI_LOCALE.emblem.title}</h1>
      </div>
    `;

    const topControls = document.createElement('div');
    topControls.className = 'artemis-top-controls';

    this.btnDemo916 = this.makePill(
      `${SVG_PLAY}<span>${VI_LOCALE.topControls.demo916}</span>`,
      () => this.actions.onStartDemo916(),
    );
    this.btnDemo169 = this.makePill(
      `${SVG_PLAY}<span>${VI_LOCALE.topControls.demo169}</span>`,
      () => this.actions.onStartDemo169(),
    );
    this.btnAspectToggle = this.makePill(
      `<span>${VI_LOCALE.topControls.aspect169}</span>`,
      () => this.cycleAspect(),
    );
    this.btnLighting = this.makePill('', () => this.actions.onToggleLighting());
    this.btnFreeRoam = this.makePill(
      `<span>${VI_LOCALE.topControls.freeRoam}</span><span class="artemis-keycap">${VI_LOCALE.topControls.freeRoamKey}</span>`,
      () => this.actions.onFreeRoam(),
    );

    topControls.append(
      this.btnDemo916,
      this.btnDemo169,
      this.btnAspectToggle,
      this.btnLighting,
      this.btnFreeRoam,
    );
    topBar.append(emblem, topControls);

    const bottomCluster = document.createElement('div');
    bottomCluster.className = 'artemis-bottom-cluster';

    this.hoverPillEl = document.createElement('div');
    this.hoverPillEl.className = 'artemis-hover-pill';
    const hoverDot = document.createElement('span');
    hoverDot.className = 'artemis-hover-dot';
    this.hoverTextEl = document.createElement('span');
    this.hoverPillEl.append(hoverDot, this.hoverTextEl);

    const dock = document.createElement('div');
    dock.className = 'artemis-dock';

    const ribbon = document.createElement('div');
    ribbon.className = 'artemis-status-ribbon';
    const statusDot = document.createElement('span');
    statusDot.className = 'artemis-status-dot';
    this.statusModeEl = document.createElement('span');
    this.statusModeEl.className = 'artemis-status-mode';
    const divider = document.createElement('span');
    divider.className = 'artemis-status-divider';
    divider.textContent = '|';
    this.statusDetailEl = document.createElement('span');
    this.statusDetailEl.className = 'artemis-status-detail';
    ribbon.append(statusDot, this.statusModeEl, divider, this.statusDetailEl);

    const dockRow = document.createElement('div');
    dockRow.className = 'artemis-dock-row';

    this.btnDockCabin = this.makeDockBtn(
      `${SVG_CABIN}<span>${VI_LOCALE.dock.cabin}</span>`,
      () => this.actions.onSelectCabin(),
    );
    this.btnDockZeroG = this.makeDockBtn(
      `${SVG_ZEROG}<span>${VI_LOCALE.dock.zeroG}</span>`,
      () => this.actions.onToggleZeroG(),
    );
    this.btnDockSpace = this.makeDockBtn(
      `${SVG_SPACE}<span>${VI_LOCALE.dock.deepSpace}</span>`,
      () => this.actions.onSelectSpace(),
    );
    this.btnDockWire = this.makeDockBtn(
      `${SVG_WIRE}<span>${VI_LOCALE.dock.wireframe}</span><span class="artemis-keycap">${VI_LOCALE.dock.wireframeKey}</span>`,
      () => this.actions.onToggleCad(),
    );
    this.btnDockAudio = this.makeDockBtn(
      `${SVG_AUDIO}<span>${VI_LOCALE.dock.audio}</span>`,
      () => this.actions.onToggleAudio(),
    );
    this.btnDockNextSong = this.makeDockBtn(
      `${SVG_NEXT}<span>${VI_LOCALE.dock.nextSong}</span>`,
      () => this.actions.onNextSong(),
    );

    const sep = document.createElement('span');
    sep.className = 'artemis-dock-sep';

    this.btnDockReset = this.makeDockBtn(
      `${SVG_RESET}<span>${VI_LOCALE.dock.reset}</span>`,
      () => this.actions.onResetAll(),
    );
    this.btnDockReset.classList.add('artemis-dock-reset');

    dockRow.append(
      this.btnDockCabin,
      this.btnDockZeroG,
      this.btnDockSpace,
      this.btnDockWire,
      this.btnDockAudio,
      this.btnDockNextSong,
      sep,
      this.btnDockReset,
    );

    dock.append(ribbon, dockRow);
    bottomCluster.append(this.hoverPillEl, dock);

    this.hudEl.append(topBar, bottomCluster);
    ctx.container.appendChild(this.hudEl);

    this.cardModalEl = document.createElement('div');
    this.cardModalEl.className = 'artemis-card-modal';
    const sheet = document.createElement('div');
    sheet.className = 'artemis-card-sheet';
    this.cardTitleEl = document.createElement('h2');
    this.cardTitleEl.className = 'artemis-card-title';
    this.cardBodyEl = document.createElement('p');
    this.cardBodyEl.className = 'artemis-card-body';
    this.cardSigEl = document.createElement('p');
    this.cardSigEl.className = 'artemis-card-sig';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'artemis-card-close';
    closeBtn.textContent = VI_LOCALE.hiddenCard.closeButton;
    closeBtn.addEventListener('click', () => this.hideCardModal());
    sheet.append(this.cardTitleEl, this.cardBodyEl, this.cardSigEl, closeBtn);
    this.cardModalEl.appendChild(sheet);
    this.cardModalEl.addEventListener('click', (e) => {
      if (e.target === this.cardModalEl) this.hideCardModal();
    });
    ctx.container.appendChild(this.cardModalEl);

    this.bindBus();
    window.addEventListener('keydown', this.onKeyDown);
    this.applyAspect(this.aspect, false);
    this.refreshUI();
  }

  private makePill(html: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'artemis-pill';
    btn.innerHTML = html;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private makeDockBtn(html: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'artemis-dock-btn';
    btn.innerHTML = html;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private cycleAspect(): void {
    const next: AspectMode =
      this.aspect === 'full' ? '16:9' : this.aspect === '16:9' ? '9:16' : 'full';
    this.applyAspect(next, true);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isEditableElement(e.target)) return;
    if (e.code === 'Escape' && this.cardModalEl.classList.contains('artemis-open')) {
      this.hideCardModal();
    }
  };

  private bindBus(): void {
    const { bus } = this.ctx;

    this.unsubs.push(
      bus.on('hover:change', (text) => {
        this.gazeTargeted = Boolean(text);
        if (text) {
          this.hoverTextEl.textContent = text;
          this.hoverPillEl.classList.add('artemis-visible');
        } else {
          this.hoverPillEl.classList.remove('artemis-visible');
        }
        this.refreshReticle();
      }),
    );

    this.unsubs.push(
      bus.on('toast', ({ message }) => {
        this.showRibbonToast(message);
      }),
    );

    this.unsubs.push(
      bus.on('zerog:change', ({ enabled }) => {
        this.zeroG = enabled;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('space:change', ({ mode }) => {
        this.currentMode = mode;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('cad:change', ({ enabled }) => {
        this.cad = enabled;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('lighting:change', ({ theme }) => {
        this.lightingTheme = theme;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('audio:state', ({ playing, muted }) => {
        this.audioPlaying = playing;
        this.audioMuted = muted;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('tour:change', ({ active, preset }) => {
        this.tourActive = active;
        this.tourPreset = active ? (preset ?? '16:9') : null;
        this.refreshUI();
      }),
    );

    this.unsubs.push(
      bus.on('aspect:change', ({ aspect }) => {
        this.applyAspect(aspect, false);
      }),
    );

    this.unsubs.push(
      bus.on('pointerlock:change', ({ locked }) => {
        this.pointerLocked = locked;
        this.refreshReticle();
        this.refreshRibbon();
      }),
    );

    this.unsubs.push(
      bus.on('card:inspect', ({ visible, title, body, signature }) => {
        if (visible) {
          this.cardOpen = true;
          this.cardTitleEl.textContent = title;
          this.cardBodyEl.textContent = body;
          this.cardSigEl.textContent = signature;
          this.cardModalEl.classList.add('artemis-open');
          this.refreshReticle();
        } else {
          this.hideCardModal();
        }
      }),
    );
  }

  private hideCardModal(): void {
    this.cardOpen = false;
    this.cardModalEl.classList.remove('artemis-open');
    this.refreshReticle();
  }

  private refreshReticle(): void {
    const visible = this.currentMode === 'interior' && !this.tourActive && !this.cardOpen;
    this.reticleEl.classList.toggle('artemis-reticle-visible', visible);
    this.reticleEl.classList.toggle('artemis-reticle-active', visible && this.gazeTargeted);
    this.reticleEl.classList.toggle('artemis-reticle-locked', visible && this.pointerLocked);
  }

  private showRibbonToast(message: string): void {
    this.activeToast = message;
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.refreshRibbon();
    this.toastTimer = window.setTimeout(() => {
      this.activeToast = null;
      this.toastTimer = null;
      this.refreshRibbon();
    }, 3200);
  }

  applyAspect(mode: AspectMode, notify = true): void {
    this.aspect = mode;
    this.aspectFrame.classList.remove('artemis-aspect-16-9', 'artemis-aspect-9-16');
    if (mode === '16:9') {
      this.aspectFrame.classList.add('artemis-aspect-16-9');
    } else if (mode === '9:16') {
      this.aspectFrame.classList.add('artemis-aspect-9-16');
    }

    const label =
      mode === '16:9'
        ? VI_LOCALE.topControls.aspect169
        : mode === '9:16'
          ? VI_LOCALE.topControls.aspect916
          : VI_LOCALE.topControls.aspectFull;
    this.btnAspectToggle.textContent = label;
    this.btnAspectToggle.classList.toggle('artemis-active', mode !== 'full');

    if (notify) {
      this.actions.onAspectChange(mode);
    }
  }

  private refreshRibbon(): void {
    const activeCopy = this.tourActive
      ? VI_LOCALE.statusModes.director
      : this.cad
        ? VI_LOCALE.statusModes.engineering
        : this.currentMode === 'exterior'
          ? VI_LOCALE.statusModes.deepSpace
          : this.zeroG
            ? VI_LOCALE.statusModes.zeroG
            : VI_LOCALE.statusModes.cabin;

    this.statusModeEl.textContent = activeCopy.mode;
    if (this.activeToast) {
      this.statusDetailEl.textContent = this.activeToast;
      this.statusDetailEl.classList.add('artemis-toast-active');
    } else {
      const hint =
        this.currentMode === 'interior' && !this.tourActive && !this.cad && this.pointerLocked
          ? VI_LOCALE.statusModes.cabinLockedHint
          : activeCopy.hint;
      this.statusDetailEl.textContent = hint;
      this.statusDetailEl.classList.remove('artemis-toast-active');
    }
  }

  private refreshUI(): void {
    this.btnDemo916.classList.toggle('artemis-active', this.tourActive && this.tourPreset === '9:16');
    this.btnDemo169.classList.toggle('artemis-active', this.tourActive && this.tourPreset === '16:9');
    this.btnFreeRoam.classList.toggle('artemis-active', !this.tourActive);

    const isDay = this.lightingTheme === 'day';
    this.btnLighting.innerHTML = `${isDay ? SVG_SUN : SVG_MOON}<span>${
      isDay ? VI_LOCALE.topControls.dayMode : VI_LOCALE.topControls.nightMode
    }</span><span class="artemis-keycap">${VI_LOCALE.topControls.lightingKey}</span>`;
    this.btnLighting.classList.toggle('artemis-active', isDay);

    this.btnDockCabin.classList.toggle(
      'artemis-active',
      this.currentMode === 'interior' && !this.zeroG && !this.cad,
    );
    this.btnDockZeroG.classList.toggle('artemis-active', this.zeroG);
    this.btnDockSpace.classList.toggle('artemis-active', this.currentMode === 'exterior');
    this.btnDockWire.classList.toggle('artemis-active', this.cad);
    this.btnDockAudio.classList.toggle('artemis-active', this.audioPlaying && !this.audioMuted);

    this.refreshReticle();
    this.refreshRibbon();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    for (const unsub of this.unsubs) unsub();
    this.unsubs = [];
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }

    this.aspectLayer.remove();
    this.viewfinderEl.remove();
    this.reticleEl.remove();
    this.hudEl.remove();
    this.cardModalEl.remove();
  }
}
