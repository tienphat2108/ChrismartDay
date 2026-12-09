import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { BuiltSceneHandles } from '../core/AssetSlots';
import { clamp01, easeInOutCubic, lerp } from '../core/easing';
import { isEditableElement } from '../core/inputGuard';
import type { SceneManager } from '../core/SceneManager';
import type { CoreContext, FeaturePlugin, LightingTheme } from '../core/types';
import { VI_LOCALE } from '../locales/vi';

const CINEMA_LENS_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.33 },
    uWarmth: { value: 0.055 },
    uContrast: { value: 1.06 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uWarmth;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 centered = (vUv - 0.5) * 2.0;
      float r2 = dot(centered, centered);
      float vig = clamp(1.0 - r2 * uVignette, 0.50, 1.0);

      // Gentle filmic S-curve contrast while keeping shadows clean and highlights soft
      vec3 c = max(tex.rgb, 0.0);
      c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);

      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 warmTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.32, 1.0 - uWarmth * 0.52);
      vec3 graded = mix(c, c * warmTint, smoothstep(0.22, 0.88, luma));

      // Soft highlight shoulder so lamps never clip harsh white
      graded = graded / (1.0 + max(graded - 0.92, 0.0) * 0.35);

      gl_FragColor = vec4(graded * vig, tex.a);
    }
  `,
};

/**
 * M8 — Ánh sáng Điện ảnh, Chế độ Sáng/Tối (Ban ngày / Ban đêm, Phím `L`),
 * Selective Soft Bloom, Cinema Lens Pass, Hearth & Fairy Light Flicker.
 */
export class M8CinematicPostPlugin implements FeaturePlugin {
  readonly id = 'M8_CinematicPost';

  private ctx!: CoreContext;
  private enabled = true;
  private readonly sceneManager: SceneManager;
  private readonly handles: BuiltSceneHandles;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private lensPass: ShaderPass | null = null;
  private cadActive = false;

  // Smooth Day/Night lighting theme interpolation (0 = night, 1 = day)
  private theme: LightingTheme = 'night';
  private dayBlend = 0;

  private readonly nightHemiSky = new THREE.Color('#ffd9a8');
  private readonly dayHemiSky = new THREE.Color('#e8f2fc');
  private readonly nightHemiGround = new THREE.Color('#100b08');
  private readonly dayHemiGround = new THREE.Color('#483b2f');
  private readonly nightCeilingColor = new THREE.Color('#ffbe78');
  private readonly dayCeilingColor = new THREE.Color('#fff0d6');

  private offResize: (() => void) | null = null;
  private offCad: (() => void) | null = null;

  constructor(sceneManager: SceneManager, handles: BuiltSceneHandles) {
    this.sceneManager = sceneManager;
    this.handles = handles;
  }

  init(ctx: CoreContext): void {
    this.ctx = ctx;
    this.theme = ctx.options.initialLighting;
    this.dayBlend = this.theme === 'day' ? 1 : 0;

    const { width, height, pixelRatio } = this.sceneManager.getSize();
    const composer = new EffectComposer(ctx.renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);

    composer.addPass(new RenderPass(ctx.scene, ctx.camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.27,
      0.42,
      0.98,
    );
    composer.addPass(bloomPass);

    const lensPass = new ShaderPass(CINEMA_LENS_SHADER);
    composer.addPass(lensPass);

    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloomPass;
    this.lensPass = lensPass;

    this.offResize = this.sceneManager.onResize((size) => {
      this.composer?.setPixelRatio(size.pixelRatio);
      this.composer?.setSize(size.width, size.height);
      this.bloomPass?.setSize(size.width, size.height);
    });

    this.offCad = ctx.bus.on('cad:change', ({ enabled }) => {
      this.cadActive = enabled;
      this.applyLightingBlend(this.dayBlend);
    });

    window.addEventListener('keydown', this.onKeyDown);
    this.applyLightingBlend(this.dayBlend);
    this.attachRenderHook();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled || e.repeat || isEditableElement(e.target)) return;
    if (e.code === 'KeyL') {
      this.toggleTheme(true);
    }
  };

  getTheme(): LightingTheme {
    return this.theme;
  }

  toggleTheme(notify = true): void {
    this.setTheme(this.theme === 'night' ? 'day' : 'night', notify);
  }

  setTheme(theme: LightingTheme, notify = true): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.ctx.bus.emit('lighting:change', { theme });
    if (notify) {
      this.ctx.bus.emit('toast', {
        message: theme === 'day' ? VI_LOCALE.toasts.dayModeOn : VI_LOCALE.toasts.nightModeOn,
        accent: theme === 'day' ? 'gold' : 'info',
      });
    }
  }

  private applyLightingBlend(rawBlend: number): void {
    const b = easeInOutCubic(clamp01(rawBlend));
    const sm = this.sceneManager;

    sm.hemiLight.intensity = lerp(0.22, 0.96, b);
    sm.hemiLight.color.lerpColors(this.nightHemiSky, this.dayHemiSky, b);
    sm.hemiLight.groundColor.lerpColors(this.nightHemiGround, this.dayHemiGround, b);

    sm.ceilingKeyLight.intensity = lerp(5.6, 10.2, b);
    sm.ceilingKeyLight.color.lerpColors(this.nightCeilingColor, this.dayCeilingColor, b);

    sm.daylightSunLight.intensity = lerp(0.0, 1.85, b);
    sm.earthBounceLight.intensity = lerp(0.68, 1.15, b);

    if (!this.cadActive) {
      sm.scene.environmentIntensity = lerp(0.24, 0.62, b);
      sm.renderer.toneMappingExposure = lerp(0.86, 1.04, b);
      if (this.bloomPass) {
        this.bloomPass.strength = lerp(0.27, 0.16, b);
        this.bloomPass.radius = lerp(0.42, 0.36, b);
        this.bloomPass.threshold = lerp(0.98, 1.06, b);
      }
      if (this.lensPass) {
        this.lensPass.uniforms.uVignette.value = lerp(0.33, 0.15, b);
        this.lensPass.uniforms.uWarmth.value = lerp(0.055, 0.018, b);
        this.lensPass.uniforms.uContrast.value = lerp(1.06, 1.02, b);
      }
    } else {
      if (this.bloomPass) {
        this.bloomPass.strength = 0.16;
        this.bloomPass.threshold = 0.68;
      }
      if (this.lensPass) {
        this.lensPass.uniforms.uVignette.value = 0.12;
        this.lensPass.uniforms.uWarmth.value = 0.0;
        this.lensPass.uniforms.uContrast.value = 1.0;
      }
    }
  }

  private attachRenderHook(): void {
    if (!this.composer) return;
    this.ctx.setCustomRender(() => {
      this.composer?.render();
    });
  }

  update(dt: number, elapsed: number): void {
    const reduced = this.ctx.isReducedMotion();
    const motionScale = reduced ? 0.15 : 1.0;

    // Smooth Day/Night transition (~650ms)
    const targetDay = this.theme === 'day' ? 1 : 0;
    if (this.dayBlend !== targetDay) {
      const step = dt / 0.65;
      this.dayBlend =
        this.dayBlend < targetDay
          ? Math.min(targetDay, this.dayBlend + step)
          : Math.max(targetDay, this.dayBlend - step);
      this.applyLightingBlend(this.dayBlend);
    }

    // Celestial rotation
    this.handles.earthSpinGroup.rotation.y += dt * 0.03 * motionScale;
    this.handles.earthCloudsMesh.rotation.y += dt * 0.016 * motionScale;
    this.handles.moonSpinGroup.rotation.y += dt * 0.018 * motionScale;
    this.handles.starfieldPoints.rotation.y += dt * 0.0022 * motionScale;

    // Cabin dust motes & volumetric god-ray shimmer
    this.handles.cabinDustMaterial.uniforms.uTime.value = elapsed;
    this.handles.cabinDustMaterial.uniforms.uMotionScale.value = motionScale;
    for (const mat of this.handles.lightShaftMaterials) {
      mat.uniforms.uTime.value = elapsed * motionScale;
    }

    // Dynamic living tree fairy-light & crackling fireplace hearth flicker
    if (!this.cadActive) {
      const treeFlicker = reduced
        ? 0
        : Math.sin(elapsed * 3.1) * 0.24 + Math.sin(elapsed * 7.3) * 0.11;
      this.sceneManager.treeGlowLight.intensity = 3.8 + treeFlicker;

      const fireFlicker = reduced
        ? 0
        : Math.sin(elapsed * 9.5) * 0.52 +
          Math.sin(elapsed * 16.2) * 0.24 +
          Math.cos(elapsed * 5.4) * 0.18;
      this.sceneManager.hearthLight.intensity = 4.6 + fireFlicker;

      for (const bulb of this.handles.treeLightBulbs) {
        const mat = bulb.material as THREE.MeshStandardMaterial;
        if (mat && 'emissiveIntensity' in mat) {
          const phase = (bulb.userData.phase as number | undefined) ?? 0;
          const pulse = reduced
            ? 0
            : Math.sin(elapsed * 2.4 + phase) * 0.42 + Math.sin(elapsed * 5.0 + phase * 1.7) * 0.16;
          mat.emissiveIntensity = bulb.userData.isStarTopper ? 2.65 + pulse * 0.5 : 1.95 + pulse;
        }
      }
    }

    // Exterior thrusters & ion sparks
    for (const mat of this.handles.thrusterMaterials) {
      mat.uniforms.uTime.value = elapsed * (reduced ? 0.35 : 1.0);
      mat.uniforms.uThrottle.value = reduced ? 0.85 : 0.94 + Math.sin(elapsed * 8.5) * 0.06;
    }
    this.handles.ionSparkMaterial.uniforms.uTime.value = elapsed * (reduced ? 0.3 : 1.0);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.attachRenderHook();
    } else {
      this.ctx.setCustomRender(null);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.offResize?.();
    this.offResize = null;
    this.offCad?.();
    this.offCad = null;
    this.ctx.setCustomRender(null);
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.lensPass = null;
  }
}
