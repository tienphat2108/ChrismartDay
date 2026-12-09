import type * as THREE from 'three';

export type AssetSlotKey =
  | 'cabinShell'
  | 'earthPlanet'
  | 'moonPlanet'
  | 'christmasTree'
  | 'giftBox'
  | 'giftRevealItem'
  | 'extraGifts'
  | 'secretGift'
  | 'christmasBell'
  | 'fireplace'
  | 'stockings'
  | 'piano'
  | 'bedFrame'
  | 'bedBlanket'
  | 'hiddenCard'
  | 'deskGroup'
  | 'deskDrawer'
  | 'vinylPlayer'
  | 'coffeeCup'
  | 'astronautPlush'
  | 'telemetryScreen'
  | 'spaceshipExterior'
  | 'thrusterPlume';

export type CameraMode = 'interior' | 'exterior';
export type AspectMode = 'full' | '16:9' | '9:16';
export type LightingTheme = 'night' | 'day';

export interface ArtemisOptions {
  /** Optional GLB/GLTF URLs to override default procedural PBR models per slot */
  assets?: Partial<Record<AssetSlotKey, string>>;
  /** Start with Director Tour active (default: false) */
  autoTour?: boolean;
  /** Initial aspect preview mask (default: 'full') */
  initialAspect?: AspectMode;
  /** Initial lighting theme: 'night' (default) or 'day' */
  initialLighting?: LightingTheme;
  /** Respect prefers-reduced-motion automatically (default: true) */
  respectReducedMotion?: boolean;
  /** Enable synthesized Web Audio Christmas songs & bell chimes (default: true) */
  enableAudio?: boolean;
}

export interface InteractiveConfig {
  id: string;
  /** Returns localized Vietnamese contextual hover prompt */
  getHoverText: () => string;
  cursor?: string;
  onClick?: () => void;
  onHoverChange?: (hovered: boolean) => void;
  isActive?: () => boolean;
}

export interface InteractiveEntry {
  object: THREE.Object3D;
  config: InteractiveConfig;
}

export interface DirectorKeyframe {
  name: string;
  duration: number;
  spaceMode: CameraMode;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov?: number;
  onEnter?: () => void;
}

export interface EventMap {
  'hover:change': string | null;
  'toast': { message: string; accent?: 'gold' | 'info' | 'warm' };
  'zerog:change': { enabled: boolean };
  'space:change': { mode: CameraMode; transitioning: boolean };
  'cad:change': { enabled: boolean };
  'lighting:change': { theme: LightingTheme };
  'tour:change': { active: boolean; caption?: string; preset?: '9:16' | '16:9' };
  'aspect:change': { aspect: AspectMode };
  'gift:state': { opened: boolean };
  'blanket:state': { folded: boolean };
  'audio:state': { playing: boolean; muted: boolean; trackTitle: string; voice: 'vinyl' | 'piano' };
  'reducedMotion:change': { reduced: boolean };
  'assets:slotUpdated': { key: AssetSlotKey; root: THREE.Group };
  'camera:mode': { mode: CameraMode };
  'pointerlock:change': { locked: boolean };
  'card:inspect': { visible: boolean; title: string; body: string; signature: string };
}

export interface CoreContext {
  container: HTMLElement;
  options: Required<Omit<ArtemisOptions, 'assets'>> & {
    assets: Partial<Record<AssetSlotKey, string>>;
  };
  bus: {
    on<K extends keyof EventMap>(event: K, fn: (payload: EventMap[K]) => void): () => void;
    off<K extends keyof EventMap>(event: K, fn: (payload: EventMap[K]) => void): void;
    emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void;
  };
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  interiorGroup: THREE.Group;
  exteriorGroup: THREE.Group;
  celestialGroup: THREE.Group;
  isReducedMotion: () => boolean;
  registerInteractive: (obj: THREE.Object3D, config: InteractiveConfig) => () => void;
  getInteractiveEntries: () => InteractiveEntry[];
  setCustomRender: (fn: ((dt: number, elapsed: number) => void) | null) => void;
}

export interface FeaturePlugin {
  readonly id: string;
  init(ctx: CoreContext): void;
  update(dt: number, elapsed: number): void;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  dispose(): void;
}

export interface ArtemisMemoryStats {
  geometries: number;
  textures: number;
}

export interface ArtemisHandle {
  dispose: () => void;
  setZeroGravity: (enabled: boolean) => void;
  toggleSpaceView: () => void;
  setCadWireframe: (enabled: boolean) => void;
  setLightingTheme: (theme: LightingTheme) => void;
  setAspectMode: (mode: AspectMode) => void;
  startDirectorTour: (preset?: '9:16' | '16:9') => void;
  stopDirectorTour: () => void;
  nextChristmasSong: () => void;
  resetExperience: () => void;
  loadAssetSlot: (key: AssetSlotKey, url: string) => Promise<void>;
  getMemoryStats: () => ArtemisMemoryStats;
}
