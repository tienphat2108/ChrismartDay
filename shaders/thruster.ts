import * as THREE from 'three';

const THRUSTER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // High-frequency exhaust flutter along the tail (uv.y = 0 at nozzle, 1 at plume tip)
    float flutter = sin(uTime * 34.0 - uv.y * 16.0 + pos.x * 8.0) * 0.045 * uv.y * uThrottle;
    pos.x += flutter;
    pos.z += cos(uTime * 29.0 - uv.y * 14.0 + pos.z * 8.0) * 0.045 * uv.y * uThrottle;
    pos.y *= (0.75 + 0.35 * uThrottle);

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const THRUSTER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uOuterColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  // Compact value noise for volumetric plasma streaks
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    // vUv.y = 0 at engine bell nozzle, 1 at trailing tail
    float axial = 1.0 - vUv.y;
    float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.25);

    vec2 flowUv = vec2(vUv.x * 6.0, vUv.y * 5.0 - uTime * 7.5);
    float n1 = noise(flowUv);
    float n2 = noise(flowUv * 2.1 + vec2(3.7, -uTime * 5.2));
    float plasma = n1 * 0.65 + n2 * 0.35;

    // Mach shock diamonds near nozzle
    float diamonds = 0.72 + 0.28 * pow(max(sin(vUv.y * 24.0 - uTime * 12.0), 0.0), 2.0);

    vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.15, 0.65, axial));
    col = mix(col, uCoreColor, smoothstep(0.58, 0.98, axial * (0.75 + 0.35 * plasma)));

    float fadeTail = smoothstep(0.0, 0.55, axial);
    float fadeNozzle = smoothstep(0.0, 0.06, vUv.y);
    float alpha = fadeTail * fadeNozzle * fresnel * (0.65 + 0.45 * plasma) * uThrottle;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * diamonds * 2.15, alpha);
  }
`;

export function createThrusterPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: THRUSTER_VERTEX_SHADER,
    fragmentShader: THRUSTER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#fff7df') },
      uMidColor: { value: new THREE.Color('#ff9d42') },
      uOuterColor: { value: new THREE.Color('#56a8ff') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
