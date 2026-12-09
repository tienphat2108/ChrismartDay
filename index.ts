import type * as THREE from 'three';
import { AssetSlots } from './core/AssetSlots';
import { CameraController } from './core/CameraController';
import { EventBus } from './core/EventBus';
import { Loop } from './core/Loop';
import { SceneManager } from './core/SceneManager';
import type {
  ArtemisHandle,
  ArtemisMemoryStats,
  ArtemisOptions,
  AspectMode,
  AssetSlotKey,
  CoreContext,
  FeaturePlugin,
  InteractiveConfig,
  InteractiveEntry,
  LightingTheme,
} from './core/types';
import { M1GiftBokehPlugin } from './features/M1_GiftBokeh';
import { M2ZeroGravityPlugin } from './features/M2_ZeroGravity';
import { M3BlanketFoldPlugin } from './features/M3_BlanketFold';
import { M4CabinToSpacePlugin } from './features/M4_CabinToSpace';
import { M5CadWireframePlugin } from './features/M5_CadWireframe';
import { M6MicroInteractionsPlugin } from './features/M6_MicroInteractions';
import { M7DirectorTourPlugin } from './features/M7_DirectorTour';
import { M8CinematicPostPlugin } from './features/M8_CinematicPost';
import { VI_LOCALE } from './locales/vi';
import { CinematicHUD } from './ui/CinematicHUD';

export type {
  ArtemisHandle,
  ArtemisMemoryStats,
  ArtemisOptions,
  AspectMode,
  AssetSlotKey,
  LightingTheme,
};
export { VI_LOCALE };

export function mountArtemisExperience(
  container: HTMLElement,
  rawOptions: ArtemisOptions = {},
): ArtemisHandle {
  const options: CoreContext['options'] = {
    assets: rawOptions.assets ?? {},
    autoTour: rawOptions.autoTour ?? false,
    initialAspect: rawOptions.initialAspect ?? 'full',
    initialLighting: rawOptions.initialLighting ?? 'night',
    respectReducedMotion: rawOptions.respectReducedMotion ?? true,
    enableAudio: rawOptions.enableAudio ?? true,
  };

  const rootEl = document.createElement('div');
  rootEl.className = 'artemis-root';
  container.appendChild(rootEl);

  const bus = new EventBus();
  const sceneManager = new SceneManager(rootEl);
  const cameraController = new CameraController(
    sceneManager.camera,
    sceneManager.renderer.domElement,
    (mode) => bus.emit('camera:mode', { mode }),
    (locked) => bus.emit('pointerlock:change', { locked }),
  );

  const assetSlots = new AssetSlots((key, root) => {
    bus.emit('assets:slotUpdated', { key, root });
  });
  const built = assetSlots.buildProceduralWorld(sceneManager);

  const interactiveEntries: InteractiveEntry[] = [];
  const registerInteractive = (
    object: THREE.Object3D,
    config: InteractiveConfig,
  ): (() => void) => {
    const entry: InteractiveEntry = { object, config };
    interactiveEntries.push(entry);
    return () => {
      const idx = interactiveEntries.indexOf(entry);
      if (idx !== -1) interactiveEntries.splice(idx, 1);
    };
  };

  let customRender: ((dt: number, elapsed: number) => void) | null = null;
  let disposed = false;

  const loop = new Loop(
    (dt, elapsed) => {
      if (disposed) return;
      cameraController.update(dt, loop.isReducedMotion());
      for (const plugin of plugins) {
        if (plugin.isEnabled()) {
          plugin.update(dt, elapsed);
        }
      }
      if (customRender) {
        customRender(dt, elapsed);
      } else {
        sceneManager.renderer.render(sceneManager.scene, sceneManager.camera);
      }
    },
    options.respectReducedMotion,
    (reduced) => bus.emit('reducedMotion:change', { reduced }),
  );

  const ctx: CoreContext = {
    container: rootEl,
    options,
    bus,
    scene: sceneManager.scene,
    camera: sceneManager.camera,
    renderer: sceneManager.renderer,
    interiorGroup: sceneManager.interiorGroup,
    exteriorGroup: sceneManager.exteriorGroup,
    celestialGroup: sceneManager.celestialGroup,
    isReducedMotion: () => loop.isReducedMotion(),
    registerInteractive,
    getInteractiveEntries: () => interactiveEntries,
    setCustomRender: (fn) => {
      customRender = fn;
    },
  };

  const m1Gift = new M1GiftBokehPlugin(
    assetSlots.getSlot('giftBox')!,
    assetSlots.getSlot('giftRevealItem')!,
  );
  const m2ZeroG = new M2ZeroGravityPlugin();
  const m3Blanket = new M3BlanketFoldPlugin(
    assetSlots.getSlot('bedBlanket')!,
    built.blanketMaterial,
    assetSlots.getSlot('hiddenCard')!,
  );
  const m4Space = new M4CabinToSpacePlugin(cameraController);
  const m5Cad = new M5CadWireframePlugin(built.planetGraticules);
  const m6Micro = new M6MicroInteractionsPlugin(cameraController, {
    deskDrawer: assetSlots.getSlot('deskDrawer')!,
    secretGift: assetSlots.getSlot('secretGift')!,
    extraGifts: assetSlots.getSlot('extraGifts')!,
    christmasBell: assetSlots.getSlot('christmasBell')!,
    christmasBellPivot: built.christmasBellPivot,
    fireplace: assetSlots.getSlot('fireplace')!,
    stockings: assetSlots.getSlot('stockings')!,
    stockingPivots: built.stockingPivots,
    fireplaceFireMaterial: built.fireplaceFireMaterial,
    fireplaceEmberMaterial: built.fireplaceEmberMaterial,
    piano: assetSlots.getSlot('piano')!,
    pianoWhiteKeys: built.pianoWhiteKeys,
    pianoNoteMaterial: built.pianoNoteMaterial,
    vinylPlayer: assetSlots.getSlot('vinylPlayer')!,
    vinylPlatter: built.vinylPlatter,
    vinylTonearm: built.vinylTonearm,
    musicNoteMaterial: built.musicNoteMaterial,
    coffeeCup: assetSlots.getSlot('coffeeCup')!,
    steamMaterial: built.steamMaterial,
    astronautPlush: assetSlots.getSlot('astronautPlush')!,
    telemetryScreen: assetSlots.getSlot('telemetryScreen')!,
    telemetryMaterial: built.telemetryMaterial,
  });
  const m7Tour = new M7DirectorTourPlugin({
    cameraController,
    m1Gift,
    m2ZeroG,
    m3Blanket,
    m4Space,
    m5Cad,
  });
  const m8Post = new M8CinematicPostPlugin(sceneManager, built);

  const plugins: FeaturePlugin[] = [
    m1Gift,
    m2ZeroG,
    m3Blanket,
    m4Space,
    m5Cad,
    m6Micro,
    m7Tour,
    m8Post,
  ];

  for (const plugin of plugins) {
    plugin.init(ctx);
  }

  const offCardInspect = bus.on('card:inspect', ({ visible }) => {
    if (visible) {
      cameraController.exitPointerLock();
    }
  });

  const resetExperience = (): void => {
    if (m7Tour.isTourActive()) m7Tour.stopTour(false);
    m5Cad.setCad(false, false);
    m2ZeroG.setZeroG(false, false);
    m3Blanket.setFolded(false, false);
    m1Gift.resetGift(false);
    m6Micro.resetProps();
    m8Post.setTheme('night', false);
    if (m4Space.getMode() !== 'interior') {
      m4Space.setImmediateSpaceVisibility('interior');
    }
    sceneManager.camera.position.set(0.45, 1.58, 2.38);
    sceneManager.camera.fov = 50;
    sceneManager.camera.updateProjectionMatrix();
    cameraController.restoreInteriorPose({
      position: sceneManager.camera.position.clone(),
      yaw: 0.14,
      pitch: -0.07,
      fov: 50,
    });
    hud.applyAspect('full', false);
    bus.emit('toast', { message: VI_LOCALE.toasts.sceneReset, accent: 'info' });
  };

  const hud = new CinematicHUD(ctx, {
    onSelectCabin: () => {
      if (m7Tour.isTourActive()) m7Tour.stopTour(false);
      if (m4Space.getMode() === 'exterior') {
        m4Space.goToMode('interior');
      } else {
        m2ZeroG.setZeroG(false, false);
        m5Cad.setCad(false, false);
      }
    },
    onToggleZeroG: () => {
      if (m7Tour.isTourActive()) m7Tour.stopTour(false);
      if (m4Space.getMode() === 'exterior') m4Space.goToMode('interior');
      m2ZeroG.toggle();
    },
    onSelectSpace: () => {
      if (m7Tour.isTourActive()) m7Tour.stopTour(false);
      m4Space.toggleSpaceView();
    },
    onToggleCad: () => m5Cad.toggleCad(true),
    onToggleLighting: () => m8Post.toggleTheme(true),
    onToggleAudio: () => m6Micro.toggleAudioFromDock(),
    onNextSong: () => m6Micro.nextChristmasSong(),
    onResetAll: resetExperience,
    onStartDemo916: () => m7Tour.startTour('9:16'),
    onStartDemo169: () => m7Tour.startTour('16:9'),
    onFreeRoam: () => {
      if (m7Tour.isTourActive()) {
        m7Tour.stopTour(true);
      } else {
        bus.emit('toast', {
          message: VI_LOCALE.toasts.freeRoamReady,
          accent: 'info',
        });
      }
    },
    onAspectChange: (aspect) => {
      bus.emit('aspect:change', { aspect });
      const label =
        aspect === '16:9'
          ? VI_LOCALE.topControls.aspect169
          : aspect === '9:16'
            ? VI_LOCALE.topControls.aspect916
            : VI_LOCALE.topControls.aspectFull;
      bus.emit('toast', {
        message: VI_LOCALE.toasts.aspectSwitched(label),
        accent: 'info',
      });
    },
  });

  for (const [key, url] of Object.entries(options.assets) as [AssetSlotKey, string | undefined][]) {
    if (url) {
      void assetSlots.loadSlotModel(key, url).catch((err) => {
        console.warn(`[Artemis] Không thể nạp model tuỳ chọn cho slot "${key}":`, err);
      });
    }
  }

  loop.start();

  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      offCardInspect();
      loop.dispose();
      hud.dispose();
      for (const plugin of plugins) {
        plugin.dispose();
      }
      cameraController.dispose();
      sceneManager.dispose();
      bus.clear();
      interactiveEntries.length = 0;
      rootEl.remove();
    },
    setZeroGravity: (enabled: boolean) => m2ZeroG.setZeroG(enabled, true),
    toggleSpaceView: () => m4Space.toggleSpaceView(),
    setCadWireframe: (enabled: boolean) => m5Cad.setCad(enabled, true),
    setLightingTheme: (theme: LightingTheme) => m8Post.setTheme(theme, true),
    setAspectMode: (mode: AspectMode) => hud.applyAspect(mode, true),
    startDirectorTour: (preset = '16:9') => m7Tour.startTour(preset),
    stopDirectorTour: () => m7Tour.stopTour(true),
    nextChristmasSong: () => m6Micro.nextChristmasSong(),
    resetExperience,
    loadAssetSlot: (key: AssetSlotKey, url: string) => assetSlots.loadSlotModel(key, url),
    getMemoryStats: () => ({
      geometries: sceneManager.renderer.info.memory.geometries,
      textures: sceneManager.renderer.info.memory.textures,
    }),
  };
}

export const mountExperience = mountArtemisExperience;
