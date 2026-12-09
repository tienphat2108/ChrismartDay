import * as THREE from 'three';

const CABIN_DUST_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotionScale;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = uTime * uMotionScale;
    vec3 pos = position;
    // Lazy 3D Brownian-like cabin convection drift for deep stereoscopic parallax
    pos.x += sin(t * 0.42 + aSeed * 25.1) * 0.14;
    pos.y += cos(t * 0.31 + aSeed * 19.7) * 0.12 + sin(t * 0.18 + aSeed * 9.3) * 0.06;
    pos.z += sin(t * 0.37 + aSeed * 31.4) * 0.14;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + aSeed * 2.2) + aSeed * 41.0);
    gl_PointSize = clamp(aSize * twinkle * uPixelRatio * (3.2 / max(-mvPos.z, 0.5)), 1.5, 22.0);
    vColor = aColor;
    // Fade out gently if too close to camera lens
    float nearFade = smoothstep(0.35, 1.2, -mvPos.z);
    vAlpha = twinkle * nearFade * 0.42;
  }
`;

const CABIN_DUST_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(smoothstep(0.5, 0.04, d), 2.1);
    float alpha = glow * vAlpha;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(vColor * 1.05, alpha);
  }
`;

export function createCabinDustMotes(count = 230): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const palette = [
    new THREE.Color('#ffe8bc'),
    new THREE.Color('#f4c776'),
    new THREE.Color('#fff5e0'),
    new THREE.Color('#9ed0ff'), // subtle cool Earthlight-lit dust near viewport
  ];

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 5.6;
    const y = 0.28 + Math.random() * 2.55;
    const z = -2.9 + Math.random() * 5.4;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Motes closer to viewport pick up cool-azure Earthlight tint
    const c = z < -1.8 && Math.random() < 0.45 ? palette[3] : palette[i % 3];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    sizes[i] = 3.5 + Math.random() * 7.5;
    seeds[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: CABIN_DUST_VERTEX,
    fragmentShader: CABIN_DUST_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMotionScale: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.name = 'CabinAmbientDustMotes';
  points.userData.ignoreCad = true;
  return { points, material };
}

const ION_SPARK_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aSpread;
  attribute float aAngle;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vLife;

  void main() {
    float life = fract(aPhase + uTime * 1.65);
    float trailZ = life * 8.5;
    float radial = (0.14 + life * 0.95) * aSpread;
    vec3 pos = position + vec3(
      cos(aAngle + life * 2.2) * radial,
      sin(aAngle + life * 2.2) * radial,
      trailZ
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    vLife = life;

    float fade = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.55, 1.0, life));
    gl_PointSize = clamp((10.0 + aSpread * 8.0) * fade * uPixelRatio * (5.5 / max(-mvPos.z, 1.0)), 1.5, 28.0);
  }
`;

const ION_SPARK_FRAGMENT = /* glsl */ `
  varying float vLife;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = pow(smoothstep(0.5, 0.05, d), 1.8);
    vec3 col = mix(vec3(1.0, 0.85, 0.52), vec3(0.35, 0.72, 1.0), smoothstep(0.15, 0.85, vLife));
    float alpha = core * (1.0 - vLife) * 0.85;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * 1.8, alpha);
  }
`;

export function createSpaceIonSparks(count = 165): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const nozzles: [number, number, number][] = [
    [0, 0.48, 4.9],
    [-0.68, -0.42, 4.9],
    [0.68, -0.42, 4.9],
  ];
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const spreads = new Float32Array(count);
  const angles = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const n = nozzles[i % nozzles.length];
    positions[i * 3] = n[0];
    positions[i * 3 + 1] = n[1];
    positions[i * 3 + 2] = n[2];
    phases[i] = Math.random();
    spreads[i] = 0.25 + Math.random() * 0.85;
    angles[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSpread', new THREE.BufferAttribute(spreads, 1));
  geo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: ION_SPARK_VERTEX,
    fragmentShader: ION_SPARK_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.name = 'ThrusterIonSparks';
  points.userData.ignoreCad = true;
  return { points, material };
}
