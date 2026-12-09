import * as THREE from 'three';

const COALESCE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStartPosition;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;

  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAlpha;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Per-particle staggered convergence for silky liquid-gold feel
    float delay = aSeed * 0.22;
    float localP = clamp((uProgress - delay) / max(1.0 - delay, 0.001), 0.0, 1.0);
    // ease-out-cubic on GPU as well as outer envelope
    float eased = 1.0 - pow(1.0 - localP, 3.0);

    // Subtle helical curl as particles stream inward
    float swirlAngle = (1.0 - eased) * (2.6 + aSeed * 2.2);
    vec3 relStart = aStartPosition - position;
    float c = cos(swirlAngle);
    float s = sin(swirlAngle);
    vec3 rotated = vec3(
      relStart.x * c - relStart.z * s,
      relStart.y,
      relStart.x * s + relStart.z * c
    );

    vec3 currentPos = position + rotated * (1.0 - eased);
    vec4 mvPos = modelViewMatrix * vec4(currentPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float sparkle = 0.82 + 0.25 * sin(uTime * 11.0 + aSeed * 43.0);
    float shrinkAtEnd = mix(1.25, 0.72, eased);
    gl_PointSize = clamp(aSize * sparkle * shrinkAtEnd * uPixelRatio * (3.4 / max(-mvPos.z, 0.45)), 1.5, 42.0);

    vColor = mix(vec3(1.0, 0.87, 0.56), aColor, smoothstep(0.25, 0.9, eased));
    vAlpha = uAlpha * smoothstep(0.0, 0.12, localP);
  }
`;

const COALESCE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(smoothstep(0.5, 0.04, d), 1.6);
    float alpha = glow * vAlpha;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(vColor * 1.4, alpha);
  }
`;

interface SampledTriangle {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  area: number;
  color: THREE.Color;
}

/**
 * Area-weighted surface sampler across an entire Object3D hierarchy.
 * Produces ~2,000 exact surface points + colors matching the target object's volume.
 */
export function createSurfaceCoalescePoints(
  targetRoot: THREE.Object3D,
  sampleCount = 2000,
): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
} {
  targetRoot.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(targetRoot.matrixWorld).invert();

  const triangles: SampledTriangle[] = [];
  let totalArea = 0;

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const localMat = new THREE.Matrix4();

  targetRoot.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const baseColor = new THREE.Color('#f4cf7a');
    if (mat && 'color' in mat && (mat as THREE.MeshStandardMaterial).color) {
      baseColor.copy((mat as THREE.MeshStandardMaterial).color);
    }

    localMat.multiplyMatrices(invRoot, mesh.matrixWorld);
    const index = mesh.geometry.getIndex();

    const pushTri = (i0: number, i1: number, i2: number): void => {
      vA.fromBufferAttribute(pos, i0).applyMatrix4(localMat);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(localMat);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(localMat);
      ab.subVectors(vB, vA);
      ac.subVectors(vC, vA);
      const area = cross.crossVectors(ab, ac).length() * 0.5;
      if (area > 1e-6) {
        totalArea += area;
        triangles.push({
          a: vA.clone(),
          b: vB.clone(),
          c: vC.clone(),
          area,
          color: baseColor.clone(),
        });
      }
    };

    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        pushTri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        pushTri(i, i + 1, i + 2);
      }
    }
  });

  // Build cumulative area distribution
  const cdf = new Float32Array(triangles.length);
  let acc = 0;
  for (let i = 0; i < triangles.length; i++) {
    acc += triangles[i].area / Math.max(totalArea, 1e-6);
    cdf[i] = acc;
  }

  const targetPositions = new Float32Array(sampleCount * 3);
  const startPositions = new Float32Array(sampleCount * 3);
  const colors = new Float32Array(sampleCount * 3);
  const sizes = new Float32Array(sampleCount);
  const seeds = new Float32Array(sampleCount);

  const p = new THREE.Vector3();

  for (let i = 0; i < sampleCount; i++) {
    if (triangles.length > 0) {
      const r = Math.random();
      let lo = 0;
      let hi = triangles.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const tri = triangles[lo];
      let r1 = Math.random();
      let r2 = Math.random();
      if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
      }
      const r0 = 1 - r1 - r2;
      p.set(
        tri.a.x * r0 + tri.b.x * r1 + tri.c.x * r2,
        tri.a.y * r0 + tri.b.y * r1 + tri.c.y * r2,
        tri.a.z * r0 + tri.b.z * r1 + tri.c.z * r2,
      );
      colors[i * 3] = tri.color.r;
      colors[i * 3 + 1] = tri.color.g;
      colors[i * 3 + 2] = tri.color.b;
    } else {
      p.set((Math.random() - 0.5) * 0.3, Math.random() * 0.4, (Math.random() - 0.5) * 0.3);
      colors[i * 3] = 0.96;
      colors[i * 3 + 1] = 0.82;
      colors[i * 3 + 2] = 0.5;
    }

    targetPositions[i * 3] = p.x;
    targetPositions[i * 3 + 1] = p.y;
    targetPositions[i * 3 + 2] = p.z;

    // Scatter start positions in an outer luminous halo around the keepsake
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 0.85 + Math.random() * 0.95;
    startPositions[i * 3] = p.x + Math.sin(phi) * Math.cos(theta) * radius;
    startPositions[i * 3 + 1] = p.y + Math.cos(phi) * radius * 0.85 + 0.35;
    startPositions[i * 3 + 2] = p.z + Math.sin(phi) * Math.sin(theta) * radius;

    sizes[i] = 6.5 + Math.random() * 9.5;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(targetPositions, 3));
  geometry.setAttribute('aStartPosition', new THREE.BufferAttribute(startPositions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: COALESCE_VERTEX_SHADER,
    fragmentShader: COALESCE_FRAGMENT_SHADER,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: 0 },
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
