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
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

function buildAsphaltWet(): TextureSet {
  const base = createCanvas(512, 512);
  const rough = createCanvas(512, 512);
  const bump = createCanvas(512, 512);
  const rand = makeRng(1337);

  if (base) {
    const [, ctx] = base;
    ctx.fillStyle = '#23313c';
    ctx.fillRect(0, 0, 512, 512);

    // Rich Prussian-slate concrete slab patchwork
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const shade = 34 + ((x * 7 + y * 13) % 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 14}, ${shade + 24})`;
        ctx.fillRect(x + 2, y + 2, 124, 124);
      }
    }

    // Heavy tactile mineral grit & grime speckle
    for (let i = 0; i < 8200; i++) {
      const gx = rand() * 512;
      const gy = rand() * 512;
      ctx.fillStyle = rand() > 0.52 ? 'rgba(175,212,232,0.065)' : 'rgba(4,8,12,0.22)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Broad organic damp concrete washes (no circular polka-dot puddles)
    const pRand = makeRng(4242);
    for (let i = 0; i < 20; i++) {
      const px = pRand() * 512;
      const py = pRand() * 512;
      const rx = 56 + pRand() * 116;
      const ry = 26 + pRand() * 70;
      const angle = pRand() * Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, 'rgba(8, 16, 24, 0.36)');
      grad.addColorStop(0.62, 'rgba(12, 22, 32, 0.16)');
      grad.addColorStop(1, 'rgba(12, 22, 32, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp concrete expansion joints
    ctx.strokeStyle = 'rgba(4, 8, 12, 0.78)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Deeper noir asphalt cracks
    ctx.strokeStyle = 'rgba(3, 6, 10, 0.72)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 14; c++) {
      let cx = rand() * 512;
      let cy = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 7; s++) {
        cx += (rand() - 0.5) * 52;
        cy += (rand() - 0.5) * 52;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }

  if (rough) {
    const [, rctx] = rough;
    // Gritty damp asphalt base roughness ~0.72..0.84
    rctx.fillStyle = 'rgb(196,196,196)';
    rctx.fillRect(0, 0, 512, 512);

    const pRand = makeRng(4242);
    // Broad stretched wet sheen bands (0.26..0.58 roughness = RGB 66..148) so lamps & neon gleam
    for (let i = 0; i < 22; i++) {
      const px = pRand() * 512;
      const py = pRand() * 512;
      const rx = 64 + pRand() * 128;
      const ry = 30 + pRand() * 78;
      const angle = pRand() * Math.PI;
      const inner = Math.round(72 + pRand() * 54);
      rctx.save();
      rctx.translate(px, py);
      rctx.rotate(angle);
      rctx.scale(1, ry / rx);
      const grad = rctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      grad.addColorStop(0, `rgba(${inner},${inner},${inner},0.72)`);
      grad.addColorStop(0.58, `rgba(${inner + 28},${inner + 28},${inner + 28},0.34)`);
      grad.addColorStop(1, 'rgba(196,196,196,0)');
      rctx.fillStyle = grad;
      rctx.beginPath();
      rctx.arc(0, 0, rx, 0, Math.PI * 2);
      rctx.fill();
      rctx.restore();
    }

    // Subtle mineral micro-roughness grain
    const gRand = makeRng(9091);
    for (let i = 0; i < 2800; i++) {
      const gx = gRand() * 512;
      const gy = gRand() * 512;
      const v = gRand() > 0.5 ? 236 : 168;
      rctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      rctx.fillRect(gx, gy, 3, 3);
    }
  }

  if (bump) {
    const [, bctx] = bump;
    bctx.fillStyle = 'rgb(140,140,140)';
    bctx.fillRect(0, 0, 512, 512);
    bctx.strokeStyle = 'rgb(40,40,40)';
    bctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      bctx.beginPath();
      bctx.moveTo(i, 0);
      bctx.lineTo(i, 512);
      bctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, i);
      bctx.lineTo(512, i);
      bctx.stroke();
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    roughnessMap: rough ? toTexture(rough[0], false) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xb6c8d4,
    defaultRoughness: 1.0,
    defaultMetalness: 0.16,
    defaultBumpScale: 0.025,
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
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(8101);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    ctx.fillStyle = '#53626d';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgb(145,145,145)';
    bctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 4200; i++) {
      const gx = rand() * 256;
      const gy = rand() * 256;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(200,222,235,0.075)' : 'rgba(6,10,14,0.22)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Heavier weathered formwork seam lines & damp edge staining
    ctx.strokeStyle = 'rgba(8,14,20,0.62)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(1, 1, 126, 126);
    ctx.strokeRect(129, 1, 126, 126);
    ctx.strokeRect(1, 129, 126, 126);
    ctx.strokeRect(129, 129, 126, 126);
    bctx.strokeStyle = 'rgb(60,60,60)';
    bctx.lineWidth = 2;
    bctx.strokeRect(1, 1, 254, 254);

    ctx.fillStyle = 'rgba(16,22,28,0.55)';
    for (const tx of [24, 104, 152, 232]) {
      for (const ty of [24, 104, 152, 232]) {
        ctx.beginPath();
        ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0x8ea0ad,
    defaultRoughness: 0.78,
    defaultMetalness: 0.08,
    defaultBumpScale: 0.03,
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
  const base = createCanvas(256, 256);
  const bump = createCanvas(256, 256);
  const rand = makeRng(5521);

  if (base && bump) {
    const [, ctx] = base;
    const [, bctx] = bump;
    const size = 64;
    for (let y = 0; y < 256; y += size) {
      for (let x = 0; x < 256; x += size) {
        const alt = ((x / size) + (y / size)) % 2 === 0;
        const s = alt ? 52 : 66;
        ctx.fillStyle = `rgb(${s},${s + 10},${s + 16})`;
        ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
        bctx.fillStyle = 'rgb(190,190,190)';
        bctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      }
    }
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = 'rgba(8,12,16,0.1)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  }

  return {
    map: base ? toTexture(base[0], true) : null,
    bumpMap: bump ? toTexture(bump[0], false) : null,
    defaultColor: 0xaab8c4,
    defaultRoughness: 0.52,
    defaultMetalness: 0.22,
    defaultBumpScale: 0.02,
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
};

export function createMaterialRegistry(): MaterialRegistry {
  const sets = new Map<MaterialKey, TextureSet>();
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
    tex: THREE.CanvasTexture | null | undefined,
    rx: number,
    ry: number,
  ): THREE.CanvasTexture | null => {
    if (!tex) return null;
    if (rx === 1 && ry === 1) return tex;
    const clone = tex.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(rx, ry);
    clone.needsUpdate = true;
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
      const map = withRepeat(set.map, rx, ry);
      const bumpMap = withRepeat(set.bumpMap, rx, ry);
      const roughnessMap = withRepeat(set.roughnessMap, rx, ry);
      const alphaMap = withRepeat(set.alphaMap, rx, ry);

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
      sets.clear();
    },
  };
}
