import * as THREE from 'three';
import type { MaterialKey } from '../types/compound';

export const ALL_MATERIAL_KEYS: readonly MaterialKey[] = [
  'asphaltWet',
  'corrugatedSteel',
  'chainLink',
  'weatheredBrick',
  'peelingPlaster',
  'agedStone',
  'wornWoodPlank',
  'cobbleAlley',
  'pouredConcrete',
  'metalGrating',
  'rollingShutter',
  'hazardTrim',
  'tileInterior',
  'snowPacked',
  'snowDrift',
  'frostedConcrete',
] as const;

export interface SurfaceMaterialOptions {
  color?: string | number;
  repeatX?: number;
  repeatY?: number;
  roughness?: number;
  metalness?: number;
  bumpScale?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

export interface MaterialRegistry {
  createSurfaceMaterial(
    key: MaterialKey,
    options?: SurfaceMaterialOptions,
  ): THREE.MeshStandardMaterial;
  getContactShadowTexture(): THREE.CanvasTexture | null;
  dispose(): void;
}

interface TextureSet {
  map: THREE.CanvasTexture | null;
  bumpMap?: THREE.CanvasTexture | null;
  roughnessMap?: THREE.CanvasTexture | null;
  alphaMap?: THREE.CanvasTexture | null;
  defaultColor: number;
  defaultRoughness: number;
  defaultMetalness: number;
  defaultBumpScale?: number;
  transparent?: boolean;
  side?: THREE.Side;
}

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Generates a seamlessly tileable [0, 1] periodic value-noise grid using bilinear smoothstep.
 */
function createPeriodicNoiseGrid(period: number, seed: number): Float32Array {
  const grid = new Float32Array(period * period);
  const rand = makeRng(seed);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rand();
  }
  return grid;
}

function samplePeriodic(
  grid: Float32Array,
  period: number,
  u: number,
  v: number,
): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x) % period;
  const y0 = Math.floor(y) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = grid[y0 * period + x0];
  const n10 = grid[y0 * period + x1];
  const n01 = grid[y1 * period + x0];
  const n11 = grid[y1 * period + x1];
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function buildAsphaltWet(): TextureSet {
  const size = 1024;
  const base = createCanvas(size, size);
  const rough = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const rand = makeRng(1337);

  if (base && rough && bump) {
    const [, ctx] = base;
    const [, rctx] = rough;
    const [, bctx] = bump;

    // Seamless periodic multi-octave noise (broad damp washes, mid wear, fine asphalt aggregate)
    const gMacro = createPeriodicNoiseGrid(4, 1001);
    const gMed = createPeriodicNoiseGrid(12, 2003);
    const gFine = createPeriodicNoiseGrid(48, 3007);
    const gMicro = createPeriodicNoiseGrid(128, 4019);

    const bImg = ctx.createImageData(size, size);
    const rImg = rctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const rd = rImg.data;
    const md = mImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const macro = samplePeriodic(gMacro, 4, u, v);
        const med = samplePeriodic(gMed, 12, u, v);
        const fine = samplePeriodic(gFine, 48, u, v);
        const micro = samplePeriodic(gMicro, 128, u, v);

        // Organic asphalt fBm height
        const fbm = macro * 0.42 + med * 0.30 + fine * 0.18 + micro * 0.10;
        // Soft damp sheen field (continuous, zero circular spots or blocky dots)
        const wet = Math.max(0, Math.min(1, (macro * 0.65 + med * 0.35 - 0.36) * 2.1));

        // Base color: rich cool Prussian-slate asphalt gently darkened in damp zones
        const grain = (fine - 0.5) * 14 + (micro - 0.5) * 16;
        const baseL = 44 + fbm * 22 - wet * 16 + grain;
        const r = Math.max(12, Math.min(140, Math.round(baseL * 0.88)));
        const g = Math.max(18, Math.min(155, Math.round(baseL * 1.02)));
        const b = Math.max(24, Math.min(170, Math.round(baseL * 1.15)));

        // Roughness: smooth continuous transition 0.34 (wet sheen) .. 0.86 (matte damp asphalt)
        const roughVal = Math.max(
          84,
          Math.min(226, Math.round((0.84 - wet * 0.44) * 255 + (micro - 0.5) * 24)),
        );

        // Subtle aggregate bump
        const bumpVal = Math.max(
          20,
          Math.min(235, Math.round(128 + (fine - 0.5) * 60 + (micro - 0.5) * 58)),
        );

        const idx = (y * size + x) * 4;
        bd[idx] = r;
        bd[idx + 1] = g;
        bd[idx + 2] = b;
        bd[idx + 3] = 255;

        rd[idx] = roughVal;
        rd[idx + 1] = roughVal;
        rd[idx + 2] = roughVal;
        rd[idx + 3] = 255;

        md[idx] = bumpVal;
        md[idx + 1] = bumpVal;
        md[idx + 2] = bumpVal;
        md[idx + 3] = 255;
      }
    }

    ctx.putImageData(bImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);

    // Subtle soft expansion seams (no stark grid cuts)
    const drawSeams = (target: CanvasRenderingContext2D, style: string, lw: number) => {
      target.strokeStyle = style;
      target.lineWidth = lw;
      for (let i = 0; i <= size; i += size / 2) {
        target.beginPath();
        target.moveTo(i, 0);
        target.lineTo(i, size);
        target.stroke();
        target.beginPath();
        target.moveTo(0, i);
        target.lineTo(size, i);
        target.stroke();
      }
    };
    drawSeams(ctx, 'rgba(6, 10, 14, 0.34)', 3);
    drawSeams(bctx, 'rgb(72, 72, 72)', 3.5);

    // Delicate organic hairline cracks (subtle, low contrast)
    ctx.strokeStyle = 'rgba(5, 9, 13, 0.42)';
    ctx.lineWidth = 1.6;
    bctx.strokeStyle = 'rgb(64, 64, 64)';
    bctx.lineWidth = 2.0;
    for (let c = 0; c < 10; c++) {
      let cx = 80 + rand() * (size - 160);
      let cy = 80 + rand() * (size - 160);
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 9; s++) {
        cx += (rand() - 0.5) * 44;
        cy += (rand() - 0.5) * 44;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    roughnessMap: rough ? toTexture(rough[0], false) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xc2d0da,
    defaultRoughness: 1.0,
    defaultMetalness: 0.14,
    defaultBumpScale: 0.032,
  };
}

function buildCorrugatedSteel(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 64);
  const rand = makeRng(2112);

  if (base) {
    const [, ctx] = base;
    ctx.fillStyle = '#c8d0d6';
    ctx.fillRect(0, 0, 256, 256);

    // Ribbed vertical shading with deeper noir groove contrast
    for (let x = 0; x < 256; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 2 * 16);
      const shade = Math.round(142 + wave * 96);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, 0, 1, 256);
    }

    // Heavier grime band near lower edge & top weather lip
    const botGrad = ctx.createLinearGradient(0, 150, 0, 256);
    botGrad.addColorStop(0, 'rgba(30,22,18,0)');
    botGrad.addColorStop(1, 'rgba(26,14,10,0.56)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 150, 256, 106);

    // Richer vertical rust/rain streaks
    for (let i = 0; i < 36; i++) {
      const sx = rand() * 256;
      const sh = 42 + rand() * 160;
      const sy = rand() * (256 - sh);
      ctx.fillStyle = rand() > 0.42 ? 'rgba(108,48,22,0.28)' : 'rgba(14,18,24,0.28)';
      ctx.fillRect(sx, sy, 2 + rand() * 4, sh);
    }

    // Panel seam
    ctx.strokeStyle = 'rgba(12,16,20,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
  }

  if (bump) {
    const [, bctx] = bump;
    for (let x = 0; x < 256; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 2 * 16);
      const val = Math.round(58 + wave * 185);
      bctx.fillStyle = `rgb(${val},${val},${val})`;
      bctx.fillRect(x, 0, 1, 64);
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x3f515e,
    defaultRoughness: 0.66,
    defaultMetalness: 0.34,
    defaultBumpScale: 0.055,
  };
}

function buildChainLink(): TextureSet {
  const alpha = createCanvas(64, 64);
  if (alpha) {
    const [, ctx] = alpha;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let i = -64; i <= 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 64, 0);
      ctx.lineTo(i, 64);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 5);
    ctx.fillRect(0, 56, 64, 8);
  }

  return {
    map: null,
    alphaMap: alpha ? toTexture(alpha[0], false) : null,
    defaultColor: 0x5c7486,
    defaultRoughness: 0.55,
    defaultMetalness: 0.45,
    transparent: true,
    side: THREE.DoubleSide,
  };
}

function buildWeatheredBrick(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(3141);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#252629';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(45,45,45)';
    bctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const bh = 256 / rows;
    const bw = 256 / cols;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 1 ? bw * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + offset + 2;
        const by = r * bh + 2;
        const tone = rand();
        const red = Math.round(92 + tone * 34);
        const green = Math.round(52 + tone * 20);
        const blue = Math.round(44 + tone * 16);
        ctx.fillStyle = `rgb(${red},${green},${blue})`;
        ctx.fillRect(bx, by, bw - 4, bh - 4);

        const bv = Math.round(170 + rand() * 55);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(bx, by, bw - 4, bh - 4);
      }
    }

    // Damp soot stain at bottom
    const stain = ctx.createLinearGradient(0, 175, 0, 256);
    stain.addColorStop(0, 'rgba(10,12,14,0)');
    stain.addColorStop(1, 'rgba(10,12,14,0.48)');
    ctx.fillStyle = stain;
    ctx.fillRect(0, 175, 256, 81);
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xc2b8b2,
    defaultRoughness: 0.88,
    defaultMetalness: 0.04,
    defaultBumpScale: 0.06,
  };
}

function buildPeelingPlaster(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(4119);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(195,195,195)';
    bctx.fillRect(0, 0, 256, 256);

    // Subtle weathered mottled washes
    for (let i = 0; i < 36; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      const rad = 18 + rand() * 42;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(62,56,48,0.16)' : 'rgba(182,174,158,0.12)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Exposed brick/concrete peel patches
    for (let i = 0; i < 5; i++) {
      const px = 20 + rand() * 180;
      const py = 20 + rand() * 180;
      const pw = 24 + rand() * 44;
      const ph = 18 + rand() * 34;
      ctx.fillStyle = '#5c4138';
      ctx.fillRect(px, py, pw, ph);
      bctx.fillStyle = 'rgb(95,95,95)';
      bctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(220,210,192,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xbab4a8,
    defaultRoughness: 0.9,
    defaultMetalness: 0.02,
    defaultBumpScale: 0.045,
  };
}

function buildAgedStone(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(5209);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#1b2124';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(40,40,40)';
    bctx.fillRect(0, 0, 256, 256);

    const rows = 6;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -8;
      while (x < 256) {
        const w = 38 + Math.round(rand() * 36);
        const shade = 68 + Math.round(rand() * 34);
        const moss = rand() > 0.72 ? 12 : 0;
        ctx.fillStyle = `rgb(${shade},${shade + 6 + moss},${shade + 8})`;
        ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        const bv = Math.round(150 + rand() * 70);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        x += w;
      }
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xaab4b8,
    defaultRoughness: 0.9,
    defaultMetalness: 0.04,
    defaultBumpScale: 0.07,
  };
}

function buildWornWoodPlank(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(6077);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#1c150f';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(50,50,50)';
    bctx.fillRect(0, 0, 256, 256);

    const planks = 6;
    const ph = 256 / planks;
    for (let p = 0; p < planks; p++) {
      const y = p * ph;
      const baseR = 92 + Math.round(rand() * 28);
      const baseG = 68 + Math.round(rand() * 20);
      const baseB = 46 + Math.round(rand() * 14);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fillRect(0, y + 2, 256, ph - 4);
      bctx.fillStyle = 'rgb(185,185,185)';
      bctx.fillRect(0, y + 2, 256, ph - 4);

      // Richer weathered grain streaks
      for (let g = 0; g < 26; g++) {
        const gy = y + 3 + rand() * (ph - 6);
        ctx.fillStyle = rand() > 0.48 ? 'rgba(24,14,8,0.32)' : 'rgba(195,152,102,0.16)';
        ctx.fillRect(0, gy, 256, 1.5);
      }
      // Subtle knot
      if (rand() > 0.45) {
        ctx.fillStyle = 'rgba(26,18,12,0.5)';
        ctx.beginPath();
        ctx.ellipse(24 + rand() * 208, y + ph * 0.5, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xc2b09c,
    defaultRoughness: 0.84,
    defaultMetalness: 0.03,
    defaultBumpScale: 0.04,
  };
}

function buildCobbleAlley(): TextureSet {
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rough = createCanvas(256, 256);
  const rand = makeRng(7331);

  if (base && bump && rough) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const [, rctx] = rough;
    ctx.fillStyle = '#182026';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(30,30,30)';
    bctx.fillRect(0, 0, 256, 256);
    // Wet mortar seams
    rctx.fillStyle = 'rgb(92,92,92)';
    rctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 === 0 ? 0 : -14;
      while (x < 256) {
        const w = 26 + Math.round(rand() * 14);
        const s = 56 + Math.round(rand() * 26);
        ctx.fillStyle = `rgb(${s},${s + 8},${s + 14})`;
        ctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        const bv = Math.round(170 + rand() * 50);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        const rv = Math.round(145 + rand() * 65);
        rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rctx.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        x += w;
      }
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    roughnessMap: rough ? toTexture(rough[0], false) : null,
    defaultColor: 0xaabbc6,
    defaultRoughness: 0.95,
    defaultMetalness: 0.12,
    defaultBumpScale: 0.06,
  };
}

function buildPouredConcrete(): TextureSet {
  const size = 512;
  const base = createCanvas(size, size);
  const bump = createCanvas(size, size);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const gMacro = createPeriodicNoiseGrid(4, 8101);
    const gMed = createPeriodicNoiseGrid(16, 8117);
    const gFine = createPeriodicNoiseGrid(64, 8147);

    const bImg = ctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const md = mImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n =
          samplePeriodic(gMacro, 4, u, v) * 0.45 +
          samplePeriodic(gMed, 16, u, v) * 0.32 +
          samplePeriodic(gFine, 64, u, v) * 0.23;
        const s = Math.max(46, Math.min(138, Math.round(68 + n * 42)));
        const idx = (y * size + x) * 4;
        bd[idx] = Math.round(s * 0.9);
        bd[idx + 1] = Math.round(s * 1.0);
        bd[idx + 2] = Math.round(s * 1.09);
        bd[idx + 3] = 255;
        const mv = Math.round(100 + n * 90);
        md[idx] = mv;
        md[idx + 1] = mv;
        md[idx + 2] = mv;
        md[idx + 3] = 255;
      }
    }
    ctx.putImageData(bImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);

    // Subtle formwork control joints
    ctx.strokeStyle = 'rgba(10,16,22,0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size / 2 - 2, size / 2 - 2);
    ctx.strokeRect(size / 2 + 1, 1, size / 2 - 2, size / 2 - 2);
    ctx.strokeRect(1, size / 2 + 1, size / 2 - 2, size / 2 - 2);
    ctx.strokeRect(size / 2 + 1, size / 2 + 1, size / 2 - 2, size / 2 - 2);
    bctx.strokeStyle = 'rgb(75,75,75)';
    bctx.lineWidth = 2;
    bctx.strokeRect(1, 1, size - 2, size - 2);
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x9cb0bd,
    defaultRoughness: 0.78,
    defaultMetalness: 0.08,
    defaultBumpScale: 0.028,
  };
}

function buildMetalGrating(): TextureSet {
  const base = createCanvas(128, 128);
  const bump = createCanvas(128, 128);
  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#1b242c';
    ctx.fillRect(0, 0, 128, 128);
    bctx.fillStyle = 'rgb(30,30,30)';
    bctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#607484';
    ctx.lineWidth = 3;
    bctx.strokeStyle = 'rgb(215,215,215)';
    bctx.lineWidth = 3;
    for (let i = 0; i <= 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(i, 0);
      bctx.lineTo(i, 128);
      bctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, i);
      bctx.lineTo(128, i);
      bctx.stroke();
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x8ca0b0,
    defaultRoughness: 0.44,
    defaultMetalness: 0.65,
    defaultBumpScale: 0.06,
  };
}

function buildRollingShutter(): TextureSet {
  const base = createCanvas(128, 128);
  const bump = createCanvas(128, 128);
  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    for (let y = 0; y < 128; y++) {
      const wave = 0.5 + 0.5 * Math.sin((y / 128) * Math.PI * 2 * 14);
      const v = Math.round(92 + wave * 96);
      ctx.fillStyle = `rgb(${v},${v + 12},${v + 20})`;
      ctx.fillRect(0, y, 128, 1);
      const bv = Math.round(60 + wave * 180);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 128, 1);
    }
    const grime = ctx.createLinearGradient(0, 86, 0, 128);
    grime.addColorStop(0, 'rgba(34,20,14,0)');
    grime.addColorStop(1, 'rgba(34,20,14,0.5)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 86, 128, 42);
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x738896,
    defaultRoughness: 0.58,
    defaultMetalness: 0.48,
    defaultBumpScale: 0.06,
  };
}

function buildHazardTrim(): TextureSet {
  const base = createCanvas(128, 128);
  const rand = makeRng(9911);
  if (base) {
    const [, ctx] = base;
    ctx.fillStyle = '#181c20';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#d4902a';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - 48, 128);
      ctx.lineTo(i - 64, 128);
      ctx.closePath();
      ctx.fill();
    }
    // Chipped weathering dots
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(18,22,26,0.45)';
      ctx.fillRect(rand() * 128, rand() * 128, 2 + rand() * 4, 2 + rand() * 3);
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    defaultColor: 0xffffff,
    defaultRoughness: 0.78,
    defaultMetalness: 0.12,
  };
}

function buildTileInterior(): TextureSet {
  const size = 512;
  const base = createCanvas(size, size);
  const bump = createCanvas(size, size);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const gNoise = createPeriodicNoiseGrid(32, 5521);
    const tile = 128;

    ctx.fillStyle = '#182026';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = 'rgb(60,60,60)';
    bctx.fillRect(0, 0, size, size);

    const bImg = ctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const md = mImg.data;

    for (let y = 0; y < size; y++) {
      const ly = y % tile;
      const ty = Math.floor(y / tile);
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const lx = x % tile;
        const tx = Math.floor(x / tile);
        const u = x / size;
        const isGrout = lx < 3 || lx >= tile - 3 || ly < 3 || ly >= tile - 3;
        const idx = (y * size + x) * 4;
        if (isGrout) {
          bd[idx] = 22;
          bd[idx + 1] = 28;
          bd[idx + 2] = 34;
          bd[idx + 3] = 255;
          md[idx] = 60;
          md[idx + 1] = 60;
          md[idx + 2] = 60;
          md[idx + 3] = 255;
        } else {
          const alt = (tx + ty) % 2 === 0;
          const n = samplePeriodic(gNoise, 32, u, v);
          const s = (alt ? 54 : 66) + (n - 0.5) * 16;
          bd[idx] = Math.round(s * 0.92);
          bd[idx + 1] = Math.round(s * 1.04);
          bd[idx + 2] = Math.round(s * 1.12);
          bd[idx + 3] = 255;
          md[idx] = Math.round(180 + (n - 0.5) * 28);
          md[idx + 1] = Math.round(180 + (n - 0.5) * 28);
          md[idx + 2] = Math.round(180 + (n - 0.5) * 28);
          md[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(bImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xb0c0cc,
    defaultRoughness: 0.54,
    defaultMetalness: 0.2,
    defaultBumpScale: 0.022,
  };
}

function buildContactShadow(): THREE.CanvasTexture | null {
  const c = createCanvas(128, 128);
  if (!c) return null;
  const [canvas, ctx] = c;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(3, 6, 10, 0.78)');
  grad.addColorStop(0.62, 'rgba(3, 6, 10, 0.38)');
  grad.addColorStop(1, 'rgba(3, 6, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function buildSnowPacked(): TextureSet {
  const size = 256;
  const base = createCanvas(size, size);
  const bump = createCanvas(size, size);
  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const gA = createPeriodicNoiseGrid(16, 4111);
    const gB = createPeriodicNoiseGrid(32, 7717);
    const bImg = ctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const md = mImg.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = samplePeriodic(gA, 16, u, v) * 0.65 + samplePeriodic(gB, 32, u, v) * 0.35;
        const wind = Math.sin((u * 3 + v * 1.4) * Math.PI * 2) * 0.04;
        const s = 178 + (n - 0.5 + wind) * 44;
        const idx = (y * size + x) * 4;
        bd[idx] = Math.round(Math.min(238, Math.max(128, s * 0.92)));
        bd[idx + 1] = Math.round(Math.min(244, Math.max(138, s * 0.97)));
        bd[idx + 2] = Math.round(Math.min(252, Math.max(154, s * 1.06)));
        bd[idx + 3] = 255;
        const bv = Math.round(Math.min(255, Math.max(0, 140 + (n - 0.5) * 90)));
        md[idx] = bv;
        md[idx + 1] = bv;
        md[idx + 2] = bv;
        md[idx + 3] = 255;
      }
    }
    ctx.putImageData(bImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);
  }
  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xdce8f4,
    defaultRoughness: 0.88,
    defaultMetalness: 0.04,
    defaultBumpScale: 0.032,
  };
}

function buildSnowDrift(): TextureSet {
  const size = 256;
  const base = createCanvas(size, size);
  const bump = createCanvas(size, size);
  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const gA = createPeriodicNoiseGrid(12, 9103);
    const bImg = ctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const md = mImg.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = samplePeriodic(gA, 12, u, v);
        const ridge = Math.sin((u * 2.0 + n * 0.6) * Math.PI * 2) * 0.5 + 0.5;
        const s = 198 + (ridge - 0.5) * 32 + (n - 0.5) * 18;
        const idx = (y * size + x) * 4;
        bd[idx] = Math.round(Math.min(246, Math.max(150, s * 0.94)));
        bd[idx + 1] = Math.round(Math.min(250, Math.max(162, s * 0.98)));
        bd[idx + 2] = Math.round(Math.min(255, Math.max(178, s * 1.04)));
        bd[idx + 3] = 255;
        const bv = Math.round(Math.min(255, Math.max(0, 128 + (ridge - 0.5) * 120)));
        md[idx] = bv;
        md[idx + 1] = bv;
        md[idx + 2] = bv;
        md[idx + 3] = 255;
      }
    }
    ctx.putImageData(bImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);
  }
  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xeaf2fa,
    defaultRoughness: 0.92,
    defaultMetalness: 0.02,
    defaultBumpScale: 0.04,
  };
}

function buildFrostedConcrete(): TextureSet {
  const size = 256;
  const base = createCanvas(size, size);
  const bump = createCanvas(size, size);
  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const gA = createPeriodicNoiseGrid(16, 2243);
    const gB = createPeriodicNoiseGrid(32, 6199);
    const bImg = ctx.createImageData(size, size);
    const mImg = bctx.createImageData(size, size);
    const bd = bImg.data;
    const md = mImg.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = samplePeriodic(gA, 16, u, v) * 0.6 + samplePeriodic(gB, 32, u, v) * 0.4;
        const frost = n > 0.64 ? 38 : 0;
        const s = 92 + (n - 0.5) * 34 + frost;
        const seam = x % 64 < 2 || y % 64 < 2 ? -24 : 0;
        const idx = (y * size + x) * 4;
        bd[idx] = Math.round(Math.min(230, Math.max(30, (s + seam) * 0.88)));
        bd[idx + 1] = Math.round(Math.min(236, Math.max(36, (s + seam) * 0.96)));
        bd[idx + 2] = Math.round(Math.min(248, Math.max(46, (s + seam) * 1.08)));
        bd[idx + 3] = 255;
        const bv = Math.round(Math.min(255, Math.max(0, 128 + (n - 0.5) * 110 + seam)));
        md[idx] = bv;
        md[idx + 1] = bv;
        md[idx + 2] = bv;
        md[idx + 3] = 255;
      }
    }
    ctx.putImageData(bImg, 0, 0);
    bctx.putImageData(mImg, 0, 0);
  }
  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x8ea2b6,
    defaultRoughness: 0.78,
    defaultMetalness: 0.12,
    defaultBumpScale: 0.036,
  };
}

const BUILDERS: Record<MaterialKey, () => TextureSet> = {
  asphaltWet: buildAsphaltWet,
  corrugatedSteel: buildCorrugatedSteel,
  chainLink: buildChainLink,
  weatheredBrick: buildWeatheredBrick,
  peelingPlaster: buildPeelingPlaster,
  agedStone: buildAgedStone,
  wornWoodPlank: buildWornWoodPlank,
  cobbleAlley: buildCobbleAlley,
  pouredConcrete: buildPouredConcrete,
  metalGrating: buildMetalGrating,
  rollingShutter: buildRollingShutter,
  hazardTrim: buildHazardTrim,
  tileInterior: buildTileInterior,
  snowPacked: buildSnowPacked,
  snowDrift: buildSnowDrift,
  frostedConcrete: buildFrostedConcrete,
};

export function createMaterialRegistry(): MaterialRegistry {
  const sets = new Map<MaterialKey, TextureSet>();
  const repeatCache = new Map<string, THREE.CanvasTexture>();
  const ownedTextures: THREE.CanvasTexture[] = [];
  const contactShadow = buildContactShadow();
  if (contactShadow) ownedTextures.push(contactShadow);

  const getSet = (key: MaterialKey): TextureSet => {
    let set = sets.get(key);
    if (!set) {
      set = BUILDERS[key]();
      sets.set(key, set);
      if (set.map) ownedTextures.push(set.map);
      if (set.bumpMap) ownedTextures.push(set.bumpMap);
      if (set.roughnessMap) ownedTextures.push(set.roughnessMap);
      if (set.alphaMap) ownedTextures.push(set.alphaMap);
    }
    return set;
  };

  const withRepeat = (
    key: MaterialKey,
    slot: 'map' | 'bumpMap' | 'roughnessMap' | 'alphaMap',
    tex: THREE.CanvasTexture | null | undefined,
    rx: number,
    ry: number,
  ): THREE.CanvasTexture | null => {
    if (!tex) return null;
    if (rx === 1 && ry === 1) return tex;
    const cacheKey = `${key}:${slot}:${rx}x${ry}`;
    const cached = repeatCache.get(cacheKey);
    if (cached) return cached;
    const clone = tex.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(rx, ry);
    clone.needsUpdate = true;
    repeatCache.set(cacheKey, clone);
    ownedTextures.push(clone);
    return clone;
  };

  return {
    createSurfaceMaterial(
      key: MaterialKey,
      options: SurfaceMaterialOptions = {},
    ): THREE.MeshStandardMaterial {
      const set = getSet(key);
      const rx = options.repeatX ?? 1;
      const ry = options.repeatY ?? 1;
      const map = withRepeat(key, 'map', set.map, rx, ry);
      const bumpMap = withRepeat(key, 'bumpMap', set.bumpMap, rx, ry);
      const roughnessMap = withRepeat(key, 'roughnessMap', set.roughnessMap, rx, ry);
      const alphaMap = withRepeat(key, 'alphaMap', set.alphaMap, rx, ry);

      return new THREE.MeshStandardMaterial({
        color: options.color ?? set.defaultColor,
        ...(map ? { map } : {}),
        ...(bumpMap
          ? { bumpMap, bumpScale: options.bumpScale ?? set.defaultBumpScale ?? 0.04 }
          : {}),
        ...(roughnessMap ? { roughnessMap } : {}),
        ...(alphaMap ? { alphaMap } : {}),
        roughness: options.roughness ?? set.defaultRoughness,
        metalness: options.metalness ?? set.defaultMetalness,
        transparent: options.transparent ?? set.transparent ?? false,
        opacity: options.opacity ?? 1,
        side: options.side ?? set.side ?? THREE.FrontSide,
      });
    },

    getContactShadowTexture(): THREE.CanvasTexture | null {
      return contactShadow;
    },

    dispose(): void {
      for (const tex of ownedTextures) {
        tex.dispose();
      }
      ownedTextures.length = 0;
      repeatCache.clear();
      sets.clear();
    },
  };
}
