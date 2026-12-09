import * as THREE from 'three';

const CLOTH_FOLD_VERTEX_SHADER = /* glsl */ `
  uniform float uFoldProgress;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vFoldMask;

  // Compute folded position along diagonal corner crease (front-left corner: uv ~ (0, 0))
  vec3 evalBlanketPos(vec3 basePos, vec2 uv) {
    // Base gentle drape over mattress edges
    float edgeDropX = smoothstep(0.38, 0.5, abs(uv.x - 0.5)) * 0.11;
    float edgeDropZ = smoothstep(0.41, 0.5, abs(uv.y - 0.5)) * 0.08;
    vec3 p = basePos;
    p.y -= (edgeDropX + edgeDropZ);

    // Subtle quilted puff across blanket body
    p.y += sin(uv.x * 18.84) * sin(uv.y * 25.13) * 0.006;

    float f = clamp(uFoldProgress, 0.0, 1.0);
    if (f <= 0.0001) return p;

    // Diagonal crease in UV space: vertices where (uv.x + uv.y) < foldLimit fold back
    float foldLimit = mix(0.02, 0.94, f);
    float dist = foldLimit - (uv.x + uv.y);

    if (dist > 0.0) {
      // Smooth hinge near crease so fabric bends softly instead of razor-sharp crease
      float bend = smoothstep(0.0, 0.14, dist);
      float effectiveDist = dist * bend;

      // Mirror point across diagonal crease (u + v = foldLimit) strictly inward on the blanket
      // After PlaneGeometry.rotateX(-PI/2): +u is +X, +v is -Z
      float reflectShiftX = effectiveDist * 1.48;
      float reflectShiftZ = effectiveDist * 1.64;

      // Smooth arc lift while flipping over
      float foldAngle = f * 3.14159265;
      float liftSin = sin(clamp(foldAngle, 0.0, 3.14159265));
      float heightArc = (0.045 + effectiveDist * 0.16) * (0.42 + 0.58 * liftSin);

      // Fabric ripple waves along the folded flap
      float ripple = sin(dist * 18.0 - uTime * 2.1) * 0.008 * effectiveDist * f;

      p.x += reflectShiftX * (0.5 - 0.5 * cos(foldAngle));
      p.z -= reflectShiftZ * (0.5 - 0.5 * cos(foldAngle));
      p.y += heightArc + effectiveDist * 0.045 * f + ripple;
      // Remove edge drop on folded corner so it lies cleanly atop the blanket
      p.y += (edgeDropX + edgeDropZ) * smoothstep(0.0, 0.2, dist) * f;
    }

    return p;
  }

  void main() {
    vUv = uv;
    vec3 p = evalBlanketPos(position, uv);

    // Finite-difference normal so lighting responds dynamically to the folding crease!
    float eps = 0.015;
    vec3 px = evalBlanketPos(position + vec3(eps * 1.52, 0.0, 0.0), clamp(uv + vec2(eps, 0.0), 0.0, 1.0));
    vec3 pz = evalBlanketPos(position + vec3(0.0, 0.0, -eps * 1.68), clamp(uv + vec2(0.0, eps), 0.0, 1.0));
    vec3 computedNormal = normalize(cross(px - p, pz - p));

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * computedNormal);

    float foldLimit = mix(0.02, 0.94, clamp(uFoldProgress, 0.0, 1.0));
    vFoldMask = smoothstep(0.0, 0.08, foldLimit - (uv.x + uv.y)) * clamp(uFoldProgress, 0.0, 1.0);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CLOTH_FOLD_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uStripeColor;
  uniform vec3 uGoldThread;
  uniform vec3 uUndersideColor;
  uniform vec3 uKeyLightPos;
  uniform vec3 uBedLightPos;
  uniform float uFoldProgress;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vFoldMask;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    // Procedural warm knitted wool plaid pattern on top side
    float weave = 0.92 + 0.08 * sin(vUv.x * 190.0) * sin(vUv.y * 230.0);
    float borderStripeX = smoothstep(0.012, 0.0, abs(vUv.x - 0.12)) + smoothstep(0.012, 0.0, abs(vUv.x - 0.88));
    float borderStripeY = smoothstep(0.012, 0.0, abs(vUv.y - 0.14)) + smoothstep(0.012, 0.0, abs(vUv.y - 0.86));
    float goldLine = smoothstep(0.005, 0.0, abs(vUv.y - 0.18)) + smoothstep(0.005, 0.0, abs(vUv.y - 0.82));

    vec3 topAlbedo = uTopColor * weave;
    topAlbedo = mix(topAlbedo, uStripeColor, clamp((borderStripeX + borderStripeY) * 0.72, 0.0, 0.85));
    topAlbedo = mix(topAlbedo, uGoldThread, clamp(goldLine * 0.85, 0.0, 0.9));

    // Plush cream sherpa fleece on underside
    float fleece = 0.94 + 0.06 * sin(vUv.x * 140.0 + vUv.y * 95.0);
    vec3 undersideAlbedo = uUndersideColor * fleece;

    // Show plush underside when viewing back-facing folded flap
    vec3 albedo = gl_FrontFacing ? topAlbedo : undersideAlbedo;

    // Subtle soft ambient occlusion right along the crease line
    float creaseShadow = 1.0 - 0.26 * vFoldMask * (1.0 - vFoldMask) * 4.0;

    // Warm cabin lighting (ceiling key + bedside sconce + cool Earthlight rim)
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 L1 = uKeyLightPos - vWorldPos;
    float d1 = length(L1);
    L1 /= max(d1, 0.001);
    float diff1 = max(dot(N, L1) * 0.65 + 0.35, 0.0) / (1.0 + 0.12 * d1 * d1);

    vec3 L2 = uBedLightPos - vWorldPos;
    float d2 = length(L2);
    L2 /= max(d2, 0.001);
    float diff2 = max(dot(N, L2) * 0.7 + 0.3, 0.0) / (1.0 + 0.18 * d2 * d2);

    // Wool sheen (velvet rim)
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    vec3 color = albedo * (vec3(0.11, 0.08, 0.07) + vec3(1.05, 0.82, 0.58) * diff1 * 0.82 + vec3(0.95, 0.74, 0.50) * diff2 * 0.70);
    color += albedo * fresnel * vec3(0.35, 0.28, 0.22);
    color *= creaseShadow;

    // Subtle golden glow shimmer at the corner inviting interaction when closed
    float cornerHint = smoothstep(0.42, 0.02, vUv.x + vUv.y) * (1.0 - uFoldProgress);
    color += vec3(0.12, 0.08, 0.03) * cornerHint;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createClothFoldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: CLOTH_FOLD_VERTEX_SHADER,
    fragmentShader: CLOTH_FOLD_FRAGMENT_SHADER,
    uniforms: {
      uFoldProgress: { value: 0 },
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#7b222a') },
      uStripeColor: { value: new THREE.Color('#273a32') },
      uGoldThread: { value: new THREE.Color('#dfb96b') },
      uUndersideColor: { value: new THREE.Color('#efe4cf') },
      uKeyLightPos: { value: new THREE.Vector3(0.15, 2.72, 0.05) },
      uBedLightPos: { value: new THREE.Vector3(2.35, 1.48, -0.55) },
    },
    side: THREE.DoubleSide,
  });
}
