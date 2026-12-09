import * as THREE from 'three';

const STEAM_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  attribute float aRadius;

  uniform float uTime;
  uniform float uBoost;
  uniform float uPixelRatio;

  varying float vLife;
  varying float vPhase;

  void main() {
    float speed = 0.28 + uBoost * 0.25;
    float life = fract(aPhase + uTime * speed);
    float y = life * (0.42 + uBoost * 0.14);
    float curl = life * 5.2 + aPhase * 12.0;

    vec3 pos = vec3(
      cos(curl) * aRadius * (0.35 + life * 1.15),
      y,
      sin(curl) * aRadius * (0.35 + life * 1.15)
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float expand = 0.6 + life * 1.65;
    gl_PointSize = clamp(aSize * expand * uPixelRatio * (2.6 / max(-mvPos.z, 0.35)), 3.0, 56.0);
    vLife = life;
    vPhase = aPhase;
  }
`;

const STEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uBoost;
  varying float vLife;
  varying float vPhase;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float soft = pow(smoothstep(0.5, 0.02, d), 2.1);
    float fadeIn = smoothstep(0.0, 0.22, vLife);
    float fadeOut = 1.0 - smoothstep(0.55, 1.0, vLife);
    float alpha = soft * fadeIn * fadeOut * (0.24 + uBoost * 0.18);
    if (alpha < 0.004) discard;

    vec3 steamColor = vec3(0.96, 0.91, 0.84);
    gl_FragColor = vec4(steamColor, alpha);
  }
`;

export function createCoffeeSteamParticles(count = 28): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
} {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const radii = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = 0;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = 0;
    phases[i] = i / count;
    sizes[i] = 18 + Math.random() * 14;
    radii[i] = 0.014 + Math.random() * 0.028;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: STEAM_VERTEX_SHADER,
    fragmentShader: STEAM_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'CoffeeSteamParticles';
  points.raycast = () => {};
  return { points, material, geometry };
}
