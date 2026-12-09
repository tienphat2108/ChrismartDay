import * as THREE from 'three';

const LIGHT_SHAFT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const LIGHT_SHAFT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    // Soft axial fade from source (vUv.y = 1) down to floor (vUv.y = 0)
    float axial = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    // Soft Fresnel edge falloff so beam never shows hard geometric cone edges
    float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.75);
    float shimmer = 0.92 + 0.08 * sin(uTime * 1.2 + vUv.x * 6.2831);
    float alpha = axial * edgeSoft * uOpacity * shimmer;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createLightShaftMaterial(
  color: THREE.ColorRepresentation,
  opacity = 0.075,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: LIGHT_SHAFT_VERTEX,
    fragmentShader: LIGHT_SHAFT_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
