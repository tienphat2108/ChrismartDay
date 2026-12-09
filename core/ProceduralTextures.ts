import * as THREE from 'three';
import { VI_LOCALE } from '../locales/vi';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic 2D hash & smooth value noise for organic continents, clouds, wood, and craters
function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, octaves = 5): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

/**
 * Mirror-Dark Obsidian Tiled Floor (#0D0E10) with albedo, roughness, and beveled bump map.
 */
export function createObsidianTileTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [albedoCanvas, ctx] = makeCanvas(512, 512);
  const [roughCanvas, rctx] = makeCanvas(512, 512);
  const [bumpCanvas, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#0B0C0E';
  ctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#2d2d2d';
  rctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#d8d8d8';
  bctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const step = 512 / tiles;

  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const x = col * step;
      const y = row * step;
      const shift = ((row * 13 + col * 29) % 7) - 3;
      ctx.fillStyle = `rgb(${12 + shift},${13 + shift},${15 + shift})`;
      ctx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Subtle stone mineral veining
      for (let v = 0; v < 4; v++) {
        ctx.strokeStyle = 'rgba(232, 209, 168, 0.035)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const sy = y + 18 + v * 26;
        ctx.moveTo(x + 6, sy);
        ctx.bezierCurveTo(x + step * 0.35, sy - 8, x + step * 0.65, sy + 10, x + step - 6, sy - 2);
        ctx.stroke();
      }

      const rv = 36 + ((row * 17 + col * 11) % 20);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Raised bevel tile face on bump map
      bctx.fillStyle = '#efefef';
      bctx.fillRect(x + 5, y + 5, step - 10, step - 10);

      // Champagne hairline micro-inlay on tile rim
      ctx.strokeStyle = 'rgba(232, 209, 168, 0.075)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
    }
  }

  // Deep matte grout joints
  ctx.strokeStyle = '#040405';
  ctx.lineWidth = 4;
  rctx.strokeStyle = '#d6d6d6';
  rctx.lineWidth = 4;
  bctx.strokeStyle = '#181818';
  bctx.lineWidth = 5;
  for (let i = 0; i <= tiles; i++) {
    const pos = i * step;
    for (const c of [ctx, rctx, bctx]) {
      c.beginPath();
      c.moveTo(pos, 0);
      c.lineTo(pos, 512);
      c.moveTo(0, pos);
      c.lineTo(512, pos);
      c.stroke();
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.5, 3.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.copy(map.repeat);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.copy(map.repeat);

  return { map, roughnessMap, bumpMap };
}

/**
 * Warm Walnut & Brushed Bronze Modular Wall Panels (#5C3820 -> #8F5A34)
 * with rich wood grain, recessed bevels, corner rivets, and tactile bump relief.
 */
export function createModularWalnutWallTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [albedoCanvas, ctx] = makeCanvas(512, 512);
  const [roughCanvas, rctx] = makeCanvas(512, 512);
  const [bumpCanvas, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#5C3820';
  ctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#8e8e8e';
  rctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 2;
  const rows = 3;
  const pw = 512 / cols;
  const ph = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * pw;
      const y = r * ph;

      const pGrad = ctx.createLinearGradient(x, y, x + pw, y + ph);
      pGrad.addColorStop(0, '#5E381F');
      pGrad.addColorStop(0.5, '#825130');
      pGrad.addColorStop(1, '#54321B');
      ctx.fillStyle = pGrad;
      ctx.fillRect(x + 5, y + 5, pw - 10, ph - 10);

      bctx.fillStyle = '#e0e0e0';
      bctx.fillRect(x + 7, y + 7, pw - 14, ph - 14);

      // Rich flowing walnut wood grain + subtle grain bump
      for (let g = 0; g < 28; g++) {
        const gy = y + 8 + (g / 28) * (ph - 16);
        const dark = g % 2 === 0;
        ctx.strokeStyle = dark ? 'rgba(26, 13, 6, 0.24)' : 'rgba(226, 174, 118, 0.11)';
        ctx.lineWidth = dark ? 1.4 : 1;
        bctx.strokeStyle = dark ? 'rgba(130, 130, 130, 0.35)' : 'rgba(255, 255, 255, 0.2)';
        bctx.lineWidth = 1;

        for (const target of [ctx, bctx]) {
          target.beginPath();
          target.moveTo(x + 7, gy);
          target.bezierCurveTo(
            x + pw * 0.33,
            gy + Math.sin(g * 0.7 + r) * 3.5,
            x + pw * 0.68,
            gy - Math.cos(g * 0.6 + c) * 3.5,
            x + pw - 7,
            gy,
          );
          target.stroke();
        }
      }

      // Recessed architectural bevel seam
      ctx.strokeStyle = 'rgba(14, 7, 4, 0.9)';
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 2, y + 2, pw - 4, ph - 4);

      bctx.strokeStyle = '#1a1a1a';
      bctx.lineWidth = 6;
      bctx.strokeRect(x + 2, y + 2, pw - 4, ph - 4);

      ctx.strokeStyle = 'rgba(232, 198, 146, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 7, y + 7, pw - 14, ph - 14);

      // Brushed bronze corner fasteners
      const offsets = [
        [x + 15, y + 15],
        [x + pw - 15, y + 15],
        [x + 15, y + ph - 15],
        [x + pw - 15, y + ph - 15],
      ];
      for (const [fx, fy] of offsets) {
        ctx.fillStyle = '#cf9e57';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        rctx.fillStyle = '#303030';
        rctx.beginPath();
        rctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        rctx.fill();
        bctx.fillStyle = '#ffffff';
        bctx.beginPath();
        bctx.arc(fx, fy, 3, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.copy(map.repeat);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.copy(map.repeat);

  return { map, roughnessMap, bumpMap };
}

/**
 * High-Resolution Fractal FBM Earth Texture Set:
 * - Organic fractal coastlines, abyssal ocean depth gradients, verdant forests,
 *   warm desert basins, polar ice caps, golden city lights, topographic bumpMap, and swirling FBM clouds!
 */
export function createEarthTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudsMap: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 256;
  const [albedoCanvas, ctx] = makeCanvas(W, H);
  const [bumpCanvas, bctx] = makeCanvas(W, H);
  const [roughCanvas, rctx] = makeCanvas(W, H);
  const [cloudCanvas, cctx] = makeCanvas(W, H);

  const albedoImg = ctx.createImageData(W, H);
  const bumpImg = bctx.createImageData(W, H);
  const roughImg = rctx.createImageData(W, H);
  const cloudImg = cctx.createImageData(W, H);

  for (let py = 0; py < H; py++) {
    const v = py / (H - 1);
    const lat = (v - 0.5) * Math.PI; // -PI/2 .. +PI/2
    const absLat = Math.abs(lat) / (Math.PI * 0.5); // 0 equator .. 1 pole
    const cosLat = Math.max(Math.cos(lat), 0.15);

    for (let px = 0; px < W; px++) {
      const u = px / W;
      const lon = u * Math.PI * 2;
      // Seamless cylindrical wrap via 3D-like trig projection into 2D FBM space
      const sx = Math.cos(lon) * cosLat * 2.15 + 4.3;
      const sy = Math.sin(lon) * cosLat * 2.15 + Math.sin(lat) * 2.4 + 7.1;

      const elev = fbm2D(sx, sy, 5);
      const detail = fbm2D(sx * 3.1 + 11.2, sy * 3.1 - 5.4, 3);
      const moisture = fbm2D(sx * 1.4 - 3.2, sy * 1.4 + 9.6, 4);

      const idx = (py * W + px) * 4;

      // Polar ice caps with fractal ragged edges
      const iceThreshold = 0.82 - (elev - 0.5) * 0.16;
      const seaLevel = 0.515;

      let r = 0;
      let g = 0;
      let b = 0;
      let bumpVal = 128;
      let roughVal = 90;

      if (absLat > iceThreshold) {
        // Polar snow & ice sheet
        const iceShade = 220 + Math.floor(detail * 32);
        r = iceShade;
        g = Math.min(255, iceShade + 6);
        b = Math.min(255, iceShade + 14);
        bumpVal = 165 + Math.floor(detail * 30);
        roughVal = 155;
      } else if (elev < seaLevel) {
        // Ocean bathymetry: deep sapphire -> turquoise coastal shelf
        const depth = Math.min(1, (seaLevel - elev) / 0.24);
        const shelf = Math.pow(1 - depth, 3.2);
        r = Math.floor(7 + shelf * 28);
        g = Math.floor(32 + shelf * 76);
        b = Math.floor(82 + shelf * 92);
        bumpVal = 115;
        roughVal = 52; // Smooth reflective ocean!
      } else {
        // Landmass biomes: lush emerald coastal forest -> golden savanna/desert -> alpine rock -> snow peaks
        const h = Math.min(1, (elev - seaLevel) / 0.32);
        if (h > 0.72) {
          // Alpine mountains & snowcaps
          const snow = Math.min(1, (h - 0.72) / 0.2);
          r = Math.floor(115 + snow * 125);
          g = Math.floor(110 + snow * 130);
          b = Math.floor(102 + snow * 138);
          bumpVal = 200 + Math.floor(snow * 55);
          roughVal = 215;
        } else if (moisture < 0.43 && absLat < 0.48) {
          // Warm arid desert / copper plateaus
          r = Math.floor(156 + detail * 42);
          g = Math.floor(126 + detail * 32);
          b = Math.floor(82 + detail * 22);
          bumpVal = 148 + Math.floor(h * 50 + detail * 20);
          roughVal = 220;
        } else {
          // Rich emerald & pine landmasses
          r = Math.floor(32 + h * 48 + detail * 22);
          g = Math.floor(76 + (1 - h) * 34 + detail * 26);
          b = Math.floor(42 + h * 18 + detail * 14);
          bumpVal = 142 + Math.floor(h * 68 + detail * 22);
          roughVal = 198;

          // Subtle twinkling coastal golden city light clusters
          if (h < 0.22 && detail > 0.67 && hash2(px, py) > 0.82) {
            r = Math.min(255, r + 150);
            g = Math.min(255, g + 120);
            b = Math.min(255, b + 55);
          }
        }
      }

      albedoImg.data[idx] = r;
      albedoImg.data[idx + 1] = g;
      albedoImg.data[idx + 2] = b;
      albedoImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = roughVal;
      roughImg.data[idx + 1] = roughVal;
      roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;

      // Swirling FBM cyclone & trade-wind cloud bands
      const swirl = Math.sin(lat * 5.0 + detail * 4.0) * 0.45;
      const cNoise = fbm2D(sx * 1.9 + swirl + 19.3, sy * 2.4 - 8.1, 4);
      const cloudAlpha = Math.max(0, Math.min(1, (cNoise - 0.51) * 3.1));
      cloudImg.data[idx] = 244;
      cloudImg.data[idx + 1] = 249;
      cloudImg.data[idx + 2] = 255;
      cloudImg.data[idx + 3] = Math.floor(cloudAlpha * 215);
    }
  }

  ctx.putImageData(albedoImg, 0, 0);
  bctx.putImageData(bumpImg, 0, 0);
  rctx.putImageData(roughImg, 0, 0);
  cctx.putImageData(cloudImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const cloudsMap = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.colorSpace = THREE.SRGBColorSpace;

  return { map, bumpMap, roughnessMap, cloudsMap };
}

export function createMoonTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 256);
  const [bumpCanvas, bctx] = makeCanvas(512, 256);

  ctx.fillStyle = '#aba69e';
  ctx.fillRect(0, 0, 512, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 512, 256);

  // Dark basaltic lunar maria
  for (let i = 0; i < 14; i++) {
    const x = (i * 97 + 40) % 512;
    const y = 32 + ((i * 53) % 192);
    const r = 22 + (i % 4) * 18;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(66, 63, 60, 0.52)');
    g.addColorStop(1, 'rgba(66, 63, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted impact craters on both albedo & bump maps
  for (let i = 0; i < 58; i++) {
    const x = (i * 131 + 17) % 512;
    const y = 18 + ((i * 71) % 220);
    const r = 3.5 + (i % 6) * 3.4;

    ctx.fillStyle = 'rgba(58, 55, 52, 0.42)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 227, 216, 0.48)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    bctx.fillStyle = '#3a3a3a';
    bctx.beginPath();
    bctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bctx.fill();
    bctx.strokeStyle = '#ececec';
    bctx.lineWidth = 2;
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { map, bumpMap };
}

/**
 * Woven Festive Cabin Rug Texture (crimson & champagne-gold radial jacquard pattern)
 */
export function createWovenRugTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bumpCanvas, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#5e1a21';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Radial woven fiber bands
  for (let r = 248; r > 12; r -= 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(130, 38, 46, 0.45)' : 'rgba(42, 10, 14, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = r % 8 === 0 ? '#a8a8a8' : '#646464';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.arc(256, 256, r, 0, Math.PI * 2);
    bctx.stroke();
  }

  // Ornamental champagne-gold rings & compass star motif
  for (const [rad, lw, col] of [
    [224, 10, '#d8b46e'],
    [204, 3, '#f0d8a0'],
    [164, 5, '#264436'],
    [120, 3, '#d8b46e'],
  ] as [number, number, string][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(256, 256, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 12-point radial compass star in center
  ctx.strokeStyle = 'rgba(240, 216, 160, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 28, 256 + Math.sin(a) * 28);
    ctx.lineTo(256 + Math.cos(a) * 116, 256 + Math.sin(a) * 116);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { map, bumpMap };
}

/**
 * 100% Vietnamese Parchment Greeting Card tucked underneath the folded blanket corner.
 */
export function createGreetingCardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(640, 420);

  const bg = ctx.createLinearGradient(0, 0, 640, 420);
  bg.addColorStop(0, '#f8f0e0');
  bg.addColorStop(1, '#e9d8b9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 420);

  ctx.strokeStyle = '#b98939';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, 600, 380);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, 576, 356);

  ctx.fillStyle = '#b98939';
  ctx.beginPath();
  ctx.moveTo(320, 56);
  ctx.lineTo(328, 82);
  ctx.lineTo(354, 90);
  ctx.lineTo(328, 98);
  ctx.lineTo(320, 124);
  ctx.lineTo(312, 98);
  ctx.lineTo(286, 90);
  ctx.lineTo(312, 82);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#682026';
  ctx.textAlign = 'center';
  ctx.font = '600 40px "Be Vietnam Pro", Georgia, serif';
  ctx.fillText(VI_LOCALE.hiddenCard.heading, 320, 194);

  ctx.fillStyle = '#473424';
  ctx.font = 'italic 26px "Be Vietnam Pro", Georgia, serif';
  ctx.fillText(VI_LOCALE.hiddenCard.body, 320, 258);

  ctx.strokeStyle = 'rgba(185, 137, 57, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(210, 294);
  ctx.lineTo(430, 294);
  ctx.stroke();

  ctx.fillStyle = '#7b5a2f';
  ctx.font = '500 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText(VI_LOCALE.hiddenCard.signature, 320, 342);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createVinylTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#111012';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 92; r < 246; r += 3) {
    ctx.strokeStyle = r % 9 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#8b242c';
  ctx.beginPath();
  ctx.arc(256, 256, 86, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e8c474';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8e6bd';
  ctx.textAlign = 'center';
  ctx.font = '600 16px "Be Vietnam Pro", sans-serif';
  ctx.fillText('ARTEMIS', 256, 224);
  ctx.font = '12px "JetBrains Mono", monospace';
  ctx.fillText('ĐÊM GIÁNG SINH', 256, 296);

  ctx.fillStyle = '#181614';
  ctx.beginPath();
  ctx.arc(256, 256, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPolaroidTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 300);
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(0, 0, 256, 300);

  const g = ctx.createLinearGradient(20, 20, 236, 224);
  g.addColorStop(0, '#071022');
  g.addColorStop(1, '#1c3b6b');
  ctx.fillStyle = g;
  ctx.fillRect(18, 18, 220, 206);

  ctx.fillStyle = '#4DA6FF';
  ctx.beginPath();
  ctx.arc(130, 128, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c684a';
  ctx.beginPath();
  ctx.arc(118, 120, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffe9b8';
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(28 + ((i * 47) % 198), 28 + ((i * 29) % 70), 2, 2);
  }

  ctx.fillStyle = '#5c4632';
  ctx.textAlign = 'center';
  ctx.font = '500 15px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Artemis IV · 24/12', 128, 266);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDigitalClockTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 112);
  ctx.fillStyle = '#0e0b09';
  ctx.fillRect(0, 0, 256, 112);

  ctx.strokeStyle = 'rgba(232, 209, 168, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 244, 100);

  ctx.fillStyle = '#f2c97d';
  ctx.textAlign = 'center';
  ctx.font = '600 44px "JetBrains Mono", monospace';
  ctx.fillText('23:59', 128, 66);

  ctx.fillStyle = '#b4986c';
  ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
  ctx.fillText('ĐÊM GIÁNG SINH · QUỸ ĐẠO', 128, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dark Stone & Brick Chimney Hearth Texture with tactile mortar bump map
 */
export function createHearthStoneTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bumpCanvas, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#1b1715';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#222222';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rh = 512 / rows;
  const cols = 4;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const shade = 44 + ((r * 19 + c * 31 + 100) % 24);
      const warm = 6 + ((r * 7 + c * 11 + 50) % 10);
      ctx.fillStyle = `rgb(${shade + warm},${shade + 1},${shade - 4})`;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      bctx.fillStyle = `rgb(${180 + (shade % 45)},${180 + (shade % 45)},${180 + (shade % 45)})`;
      bctx.fillRect(x + 4, y + 4, cw - 8, rh - 8);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.copy(map.repeat);
  return { map, bumpMap };
}

/**
 * Festive Christmas Piano Sheet Music CanvasTexture
 */
export function createSheetMusicTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 340);
  ctx.fillStyle = '#f6eedc';
  ctx.fillRect(0, 0, 512, 340);

  // Center fold spine
  const spine = ctx.createLinearGradient(244, 0, 268, 0);
  spine.addColorStop(0, 'rgba(60,40,20,0)');
  spine.addColorStop(0.5, 'rgba(60,40,20,0.28)');
  spine.addColorStop(1, 'rgba(60,40,20,0)');
  ctx.fillStyle = spine;
  ctx.fillRect(244, 0, 24, 340);

  ctx.fillStyle = '#5c2024';
  ctx.textAlign = 'center';
  ctx.font = '600 18px "Be Vietnam Pro", Georgia, serif';
  ctx.fillText('Đêm Thánh Vô Cùng', 128, 42);
  ctx.fillText('Tiếng Chuông Ngân', 384, 42);

  // Draw musical staves & notes on both pages
  for (const pageX of [24, 280]) {
    for (let s = 0; s < 4; s++) {
      const sy = 76 + s * 62;
      ctx.strokeStyle = 'rgba(55, 42, 30, 0.55)';
      ctx.lineWidth = 1;
      for (let l = 0; l < 5; l++) {
        ctx.beginPath();
        ctx.moveTo(pageX, sy + l * 7);
        ctx.lineTo(pageX + 208, sy + l * 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#2d2219';
      for (let n = 0; n < 7; n++) {
        const nx = pageX + 18 + n * 28;
        const ny = sy + ((n * 3 + s * 2) % 5) * 7;
        ctx.beginPath();
        ctx.ellipse(nx, ny, 4.5, 3.2, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(nx + 3.5, ny - 18, 1.4, 18);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Red & Ivory Diagonal Candy Cane Stripe Texture
 */
export function createCandyCaneTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#f6efe4';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#c4212e';
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 15, 0);
    ctx.lineTo(i + 15 + 128, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

