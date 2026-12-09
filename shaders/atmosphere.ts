import * as THREE from 'three';

const EARTH_ATMOS_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EARTH_ATMOS_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunDir;

  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    // Custom Fresnel cool-azure atmosphere rim (#4DA6FF)
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.1);
    float sunWrap = smoothstep(-0.45, 0.7, dot(N, normalize(uSunDir)));
    float intensity = fresnel * (0.45 + 0.85 * sunWrap);
    gl_FragColor = vec4(uColor * (1.25 + fresnel * 0.6), intensity * 0.92);
  }
`;

export function createEarthAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: EARTH_ATMOS_VERTEX,
    fragmentShader: EARTH_ATMOS_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color('#4DA6FF') },
      uSunDir: { value: new THREE.Vector3(20, 10, 12).normalize() },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

const NEBULA_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT = /* glsl */ `
  uniform vec3 uSpaceColor;
  uniform vec3 uDustColor;
  uniform vec3 uWarmGlow;

  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    // Velvety obsidian space (#050406) layered with subtle warm sepia/copper cosmic dust (#2A190F)
    float band = exp(-abs(vDir.y * 2.4 + vDir.x * 0.65) * 2.2);
    float n1 = noise(vDir * 4.5);
    float n2 = noise(vDir * 9.2 + vec3(2.4, -1.3, 1.7));
    float dust = clamp(band * (n1 * 0.65 + n2 * 0.35), 0.0, 1.0);

    vec3 col = mix(uSpaceColor, uDustColor, dust * 0.9);
    col += uWarmGlow * pow(dust, 2.4) * 0.32;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createCosmicNebulaDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(145, 32, 24);
  const mat = new THREE.ShaderMaterial({
    vertexShader: NEBULA_VERTEX,
    fragmentShader: NEBULA_FRAGMENT,
    uniforms: {
      uSpaceColor: { value: new THREE.Color('#050406') },
      uDustColor: { value: new THREE.Color('#2A190F') },
      uWarmGlow: { value: new THREE.Color('#704324') },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CosmicNebulaDome';
  mesh.userData.ignoreCad = true;
  return mesh;
}
