import * as THREE from 'three';

const FIRE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Dancing flame tongues billowing upward
    float sway = sin(uTime * 6.5 + uv.y * 9.0 + pos.x * 7.0) * 0.032 * uv.y * uIntensity;
    pos.x += sway;
    pos.z += cos(uTime * 5.2 + uv.y * 8.0) * 0.02 * uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FIRE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float centeredX = abs(uv.x - 0.5) * 2.0;

    // Rising turbulent flames
    float n = fbm(vec2(uv.x * 4.5, uv.y * 3.8 - uTime * 3.4));
    float shape = (1.0 - uv.y) * (1.0 - pow(centeredX, 1.65)) + (n - 0.42) * 0.65;
    float mask = smoothstep(0.18, 0.68, shape) * smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.72, uv.y);
    if (mask < 0.01) discard;

    vec3 deepRed = vec3(0.85, 0.18, 0.04);
    vec3 warmAmber = vec3(1.0, 0.58, 0.14);
    vec3 hotCore = vec3(1.0, 0.94, 0.72);

    vec3 col = mix(deepRed, warmAmber, smoothstep(0.2, 0.65, shape));
    col = mix(col, hotCore, smoothstep(0.62, 0.98, shape * (1.15 - uv.y * 0.5)));

    gl_FragColor = vec4(col * (1.2 + uIntensity * 0.52), mask * 0.92);
  }
`;

export function createFireplaceFireMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: FIRE_VERTEX_SHADER,
    fragmentShader: FIRE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

const EMBER_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aX;
  attribute float aSeed;

  uniform float uTime;
  uniform float uBoost;
  uniform float uPixelRatio;

  varying float vLife;

  void main() {
    float life = fract(aPhase + uTime * (0.45 + uBoost * 0.4));
    vec3 pos = vec3(
      aX + sin(uTime * 3.0 + aSeed * 15.0) * 0.06,
      life * (0.58 + uBoost * 0.22),
      cos(uTime * 2.5 + aSeed * 12.0) * 0.05
    );
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    vLife = life;
    gl_PointSize = clamp((7.0 + uBoost * 6.0) * (1.0 - life) * uPixelRatio * (2.6 / max(-mvPos.z, 0.4)), 1.5, 22.0);
  }
`;

const EMBER_FRAGMENT = /* glsl */ `
  varying float vLife;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(smoothstep(0.5, 0.04, d), 1.8);
    vec3 col = mix(vec3(1.0, 0.85, 0.42), vec3(1.0, 0.34, 0.08), vLife);
    gl_FragColor = vec4(col * 1.35, glow * (1.0 - vLife) * 0.85);
  }
`;

export function createFireplaceEmbers(count = 36): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const xs = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    phases[i] = Math.random();
    xs[i] = (Math.random() - 0.5) * 0.58;
    seeds[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aX', new THREE.BufferAttribute(xs, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: EMBER_VERTEX,
    fragmentShader: EMBER_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.name = 'FireplaceEmberSparks';
  points.userData.ignoreCad = true;
  points.raycast = () => {};
  return { points, material };
}
