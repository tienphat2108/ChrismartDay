import * as THREE from 'three';

export interface BokehBurstOptions {
  count?: number;
  palette?: THREE.ColorRepresentation[];
  origin?: THREE.Vector3;
  spreadRadius?: number;
}

const BOKEH_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aVelocity;
  attribute vec3 aColor;

  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAlpha;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    // Swirl outward with gentle upward buoyancy
    float angle = aSeed * 6.28318 + p * 1.45;
    vec3 swirl = vec3(
      cos(angle) * 0.14 * p,
      p * p * 0.35,
      sin(angle) * 0.14 * p
    );

    vec3 displaced = position + aVelocity * p + swirl;
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float shimmer = 0.85 + 0.25 * sin(uTime * 7.5 + aSeed * 31.4);
    float sizeEnvelope = sin(min(p * 1.35, 1.0) * 3.14159);
    float ptSize = aSize * shimmer * (0.45 + 0.85 * sizeEnvelope) * uPixelRatio;
    gl_PointSize = clamp(ptSize * (3.8 / max(-mvPosition.z, 0.5)), 2.0, 92.0);

    vColor = aColor;
    vAlpha = uAlpha * (1.0 - smoothstep(0.55, 1.0, p)) * smoothstep(0.0, 0.08, p);
    vSeed = aSeed;
  }
`;

const BOKEH_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft glowing bokeh disc with delicate luminous rim
    float core = smoothstep(0.5, 0.06, d);
    float rim = smoothstep(0.49, 0.36, d) * smoothstep(0.24, 0.39, d) * 0.42;
    float intensity = pow(core, 1.55) + rim;

    vec3 hotTint = mix(vColor, vec3(1.0, 0.96, 0.88), core * 0.42);
    float alpha = intensity * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(hotTint * 1.45, alpha);
  }
`;

export function createBokehBurstPoints(options: BokehBurstOptions = {}): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
} {
  const count = options.count ?? 660;
  const palette = (
    options.palette ?? ['#d9424f', '#f4c76b', '#ffe8b8', '#e88d58', '#60b889', '#fff4df']
  ).map((c) => new THREE.Color(c));
  const spread = options.spreadRadius ?? 1.45;

  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Start tightly packed inside gift volume
    positions[i * 3] = (Math.random() - 0.5) * 0.32;
    positions[i * 3 + 1] = Math.random() * 0.32;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.32;

    // Spherical burst biased upward
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = (0.35 + Math.pow(Math.random(), 0.7) * 0.95) * spread;
    velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
    velocities[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed * 1.05 + 0.25;
    velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    sizes[i] = 10 + Math.random() * 26;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: BOKEH_VERTEX_SHADER,
    fragmentShader: BOKEH_FRAGMENT_SHADER,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.raycast = () => {};
  if (options.origin) {
    points.position.copy(options.origin);
  }
  points.visible = false;
  return { points, material, geometry };
}

const HEART_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aVelocity;

  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAlpha;

  varying float vAlpha;
  varying float vSeed;

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float sway = sin(uTime * 4.5 + aSeed * 18.0) * 0.08 * p;
    vec3 pos = position + aVelocity * p + vec3(sway, p * 0.55, sway * 0.5);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float pop = smoothstep(0.0, 0.14, p) * (1.0 - smoothstep(0.72, 1.0, p));
    gl_PointSize = clamp(aSize * pop * uPixelRatio * (3.2 / max(-mvPos.z, 0.45)), 2.0, 64.0);
    vAlpha = pop * uAlpha;
    vSeed = aSeed;
  }
`;

const HEART_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;

  void main() {
    // Heart SDF in normalized point coords (flip y so heart points downward)
    vec2 p = (gl_PointCoord - vec2(0.5)) * 2.5;
    p.y = -p.y + 0.18;
    p.x = abs(p.x);
    float a = p.x * p.x + p.y * p.y - 0.62;
    float heart = a * a * a - p.x * p.x * p.y * p.y * p.y;
    float mask = smoothstep(0.04, -0.06, heart);
    if (mask < 0.01) discard;

    vec3 pink = vec3(1.0, 0.45, 0.58);
    vec3 gold = vec3(1.0, 0.85, 0.56);
    vec3 col = mix(pink, gold, 0.25 + 0.35 * fract(vSeed * 7.3));
    gl_FragColor = vec4(col * 1.45, mask * vAlpha);
  }
`;

export function createHeartSpriteBurst(count = 26, spread = 0.65): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
} {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 0.18;
    positions[i * 3 + 1] = Math.random() * 0.12;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.18;

    const ang = Math.random() * Math.PI * 2;
    const rad = (0.18 + Math.random() * 0.6) * spread;
    velocities[i * 3] = Math.cos(ang) * rad;
    velocities[i * 3 + 1] = 0.55 + Math.random() * 0.85;
    velocities[i * 3 + 2] = Math.sin(ang) * rad;

    sizes[i] = 18 + Math.random() * 18;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: HEART_VERTEX_SHADER,
    fragmentShader: HEART_FRAGMENT_SHADER,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return { points, material, geometry };
}
