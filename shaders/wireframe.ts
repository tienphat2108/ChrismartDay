import * as THREE from 'three';

export const CAD_GOLD_HEX = '#E8D5A3';
export const CAD_OCCLUDER_HEX = '#080705';

/**
 * Hidden-Line Removal occluder material: masks rear wireframe edges cleanly
 * using polygonOffset so front-facing CAD lines render razor-sharp with zero Z-fighting.
 */
export function createCadOccluderMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(CAD_OCCLUDER_HEX),
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

export function createCadLineMaterial(opacity = 0.92): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color(CAD_GOLD_HEX),
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
  });
}

export function createCadVertexDotMaterial(): THREE.PointsMaterial {
  return new THREE.PointsMaterial({
    color: new THREE.Color(CAD_GOLD_HEX),
    size: 0.022,
    transparent: true,
    opacity: 0.42,
    sizeAttenuation: true,
    depthWrite: false,
  });
}

/**
 * Extracts faint sparse blueprint vertex dots from an EdgesGeometry.
 */
export function createSparseEdgeDotsGeometry(
  edgesGeo: THREE.EdgesGeometry,
  maxDots = 90,
): THREE.BufferGeometry {
  const pos = edgesGeo.getAttribute('position');
  const stride = Math.max(1, Math.floor(pos.count / maxDots));
  const pts: number[] = [];
  for (let i = 0; i < pos.count; i += stride) {
    pts.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

/**
 * Dimmed globe material for planetary spheres (`userData.engineeringStyle = 'graticule'`)
 * so Earth & Moon retain subtle silhouette behind the crisp CAD latitude/longitude grid.
 */
export function createDimmedPlanetCadMaterial(
  sourceMap: THREE.Texture | null,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color('#202833'),
    map: sourceMap,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

/**
 * Generates crisp latitude/longitude meridian graticule lines for celestial spheres
 * (Earth & Moon) in Technical CAD mode.
 */
export function createPlanetGraticule(
  radius: number,
  latLines = 11,
  lonLines = 24,
  segments = 64,
): THREE.LineSegments {
  const pts: number[] = [];
  const r = radius * 1.004;

  for (let i = 1; i <= latLines; i++) {
    const phi = (i / (latLines + 1)) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let s = 0; s < segments; s++) {
      const t0 = (s / segments) * Math.PI * 2;
      const t1 = ((s + 1) / segments) * Math.PI * 2;
      pts.push(
        r * sinPhi * Math.cos(t0),
        r * cosPhi,
        r * sinPhi * Math.sin(t0),
        r * sinPhi * Math.cos(t1),
        r * cosPhi,
        r * sinPhi * Math.sin(t1),
      );
    }
  }

  for (let j = 0; j < lonLines; j++) {
    const theta = (j / lonLines) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let s = 0; s < segments / 2; s++) {
      const p0 = (s / (segments / 2)) * Math.PI;
      const p1 = ((s + 1) / (segments / 2)) * Math.PI;
      pts.push(
        r * Math.sin(p0) * cosT,
        r * Math.cos(p0),
        r * Math.sin(p0) * sinT,
        r * Math.sin(p1) * cosT,
        r * Math.cos(p1),
        r * Math.sin(p1) * sinT,
      );
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const material = createCadLineMaterial(0.68);
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'CadPlanetGraticule';
  lines.visible = false;
  return lines;
}
