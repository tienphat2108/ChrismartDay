import * as THREE from 'three';

const TELEMETRY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TELEMETRY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec3 bg = vec3(0.05, 0.045, 0.04);

    // Fine blueprint grid
    float gx = smoothstep(0.95, 1.0, abs(sin(uv.x * 31.4159)));
    float gy = smoothstep(0.95, 1.0, abs(sin(uv.y * 18.8495)));
    vec3 col = bg + vec3(0.18, 0.14, 0.09) * (gx + gy) * 0.25;

    // Animated telemetry sine waveforms
    float wave1 = 0.62 + 0.14 * sin(uv.x * 16.0 - uTime * 2.4) * cos(uv.x * 4.0 + uTime * 0.7);
    float d1 = abs(uv.y - wave1);
    float line1 = smoothstep(0.018, 0.002, d1);

    float wave2 = 0.34 + 0.09 * sin(uv.x * 24.0 + uTime * 3.1);
    float d2 = abs(uv.y - wave2);
    float line2 = smoothstep(0.015, 0.002, d2);

    // Subtle lunar orbital radar circle on right third
    vec2 rc = vec2((uv.x - 0.80) * 1.6, uv.y - 0.5);
    float rDist = length(rc);
    float ring = smoothstep(0.014, 0.002, abs(rDist - 0.24)) + smoothstep(0.01, 0.002, abs(rDist - 0.12));
    float sweep = smoothstep(0.08, 0.0, abs(atan(rc.y, rc.x) - mod(uTime * 1.4, 6.28318) + 3.14159)) * step(rDist, 0.24);

    // Scanline pulse
    float scan = 0.92 + 0.08 * sin(uv.y * 120.0 - uTime * 6.0);

    vec3 amber = vec3(0.95, 0.80, 0.52);
    vec3 azure = vec3(0.35, 0.68, 1.0);

    col += amber * line1 * (1.2 + uPulse * 0.8);
    col += azure * line2 * 0.95;
    col += amber * (ring * 0.7 + sweep * 0.55);

    // Hairline bezel border
    float edge = step(uv.x, 0.025) + step(0.975, uv.x) + step(uv.y, 0.04) + step(0.96, uv.y);
    col += amber * clamp(edge, 0.0, 1.0) * 0.45;

    gl_FragColor = vec4(col * scan * (1.0 + uPulse * 0.45), 1.0);
  }
`;

export function createTelemetryScreenMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: TELEMETRY_VERTEX,
    fragmentShader: TELEMETRY_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
    },
  });
}

const MUSIC_NOTE_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aSeed;

  uniform float uTime;
  uniform float uActive;
  uniform float uPixelRatio;

  varying float vAlpha;

  void main() {
    float life = fract(aPhase + uTime * 0.32);
    float swirl = life * 3.8 + aSeed * 6.28;
    vec3 pos = vec3(
      cos(swirl) * (0.04 + life * 0.14),
      life * 0.52,
      sin(swirl) * (0.04 + life * 0.14)
    );
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float fade = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.68, 1.0, life));
    vAlpha = fade * uActive * 0.9;
    gl_PointSize = clamp(24.0 * uPixelRatio * (2.6 / max(-mvPos.z, 0.4)), 4.0, 44.0);
  }
`;

const MUSIC_NOTE_FRAGMENT = /* glsl */ `
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = (gl_PointCoord - vec2(0.5)) * 2.0;
    p.y = -p.y;
    // Simple crisp eighth-note silhouette
    float head = smoothstep(0.32, 0.22, length((p - vec2(-0.18, -0.35)) * vec2(0.85, 1.15)));
    float stem = step(abs(p.x - 0.06), 0.07) * step(-0.35, p.y) * step(p.y, 0.55);
    float flag = step(0.06, p.x) * step(p.x, 0.44) * smoothstep(0.14, 0.04, abs(p.y - (0.52 - (p.x - 0.06) * 0.65)));
    float mask = clamp(head + stem + flag, 0.0, 1.0);
    if (mask < 0.05) discard;
    vec3 gold = vec3(0.97, 0.85, 0.58);
    gl_FragColor = vec4(gold * 1.45, mask * vAlpha);
  }
`;

export function createMusicNoteSprites(count = 10): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
} {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    phases[i] = i / count;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: MUSIC_NOTE_VERTEX,
    fragmentShader: MUSIC_NOTE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'VinylMusicNotes';
  points.userData.ignoreCad = true;
  points.raycast = () => {};
  return { points, material, geometry };
}
