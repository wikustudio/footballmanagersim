/**
 * Pure Procedural Texture System for 3D Training Pitch, Club HQ & Boardroom
 *
 * Supplies cohesive, softened architectural & pixel-friendly textures shared
 * across `campusWebGLBuilder.ts` and `boardroomWebGLBuilder.ts` with zero
 * external asset fetches and pure `Uint8Array` RGBA rasterizers that Node unit
 * tests verify directly without a DOM.
 *
 * Palette harmonizes with `pixelPlayerSprite.ts` and `crowdTextures.ts`:
 * - Softened warm off-whites instead of harsh #FFFFFF / #F8FAFC
 * - Muted charcoal/navy instead of pure #000000 / #0F172A
 * - Rich brushed brass/gold & muted pewter silver
 * - Natural subtle wood grain, travertine stone, woven netting, carpet & fabric
 */

import * as THREE from 'three';
import { applyColorStableSrgbMipmaps } from './srgbCanvasMipmaps';

export const CAMPUS_SOFT_PALETTE = {
  offWhite: '#EAE6DD',
  chalkLine: 'rgba(236, 232, 222, 0.88)',
  chalkSoft: 'rgba(236, 232, 222, 0.48)',
  charcoal: '#2B3442',
  slateDark: '#3A4656',
  slateMid: '#647284',
  slateLight: '#BAC3CE',
  gkGold: '#DFB848',
  bibLime: '#B7D369',
  bibCyan: '#6FA9C6',
  bibOrange: '#D88D58',
  coneOrange: '#CF743F',
  brass: '#D4AC4B',
  goldTrophy: '#D9B451',
  silverTrophy: '#D4DAE0',
  skinTones: ['#E8C9A2', '#DCB489', '#C58E5E', '#A36B40', '#754B2F'] as const,
} as const;

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function parseHexRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = (hex || '').trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return fallback;
}

function setRGBA(
  buf: Uint8Array,
  w: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255
): void {
  const i = (y * w + x) * 4;
  buf[i] = clampByte(r);
  buf[i + 1] = clampByte(g);
  buf[i + 2] = clampByte(b);
  buf[i + 3] = clampByte(a);
}

/**
 * Translucent woven mesh net texture for training goal nets & ball-stop fences
 * (replaces harsh `wireframe: true` geometry edges).
 */
export function rasterizeWovenNetRGBA(
  size = 64,
  style: 'goal' | 'fence' = 'goal'
): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const cell = style === 'goal' ? 8 : 10;
  const cord = style === 'goal' ? [234, 230, 221] : [68, 80, 96];
  const baseAlpha = style === 'goal' ? 205 : 165;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let hit = false;
      let knot = false;

      if (style === 'goal') {
        // Woven square-grid football goal netting
        const mx = x % cell;
        const my = y % cell;
        hit = mx === 0 || my === 0;
        knot = mx === 0 && my === 0;
      } else {
        // Chain-link diagonal diamond mesh for ball-stop perimeter fencing
        const d1 = (x + y) % cell;
        const d2 = (x - y + size * 8) % cell;
        hit = d1 === 0 || d2 === 0;
        knot = d1 === 0 && d2 === 0;
      }

      if (hit) {
        const shade = knot ? 1.06 : 0.92 + hash2D(x, y, 7) * 0.14;
        setRGBA(
          buf,
          size,
          x,
          y,
          cord[0] * shade,
          cord[1] * shade,
          cord[2] * shade,
          knot ? Math.min(245, baseAlpha + 32) : baseAlpha
        );
      } else if (style === 'goal' && ((x % cell === 1) || (y % cell === 1))) {
        // Subtle soft anti-aliased edge around cords
        setRGBA(buf, size, x, y, cord[0], cord[1], cord[2], 42);
      }
    }
  }
  return buf;
}

/**
 * Travertine / limestone paver grid for Commercial Club HQ plaza.
 */
export function rasterizeLimestonePlazaRGBA(size = 128): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const cols = 4;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rIdx = Math.floor(y / cellH);
      const stagger = rIdx % 2 === 0 ? 0 : cellW * 0.5;
      const sx = (x + stagger) % size;
      const cIdx = Math.floor(sx / cellW);
      const lx = sx % cellW;
      const ly = y % cellH;

      const isMortar = lx < 1.5 || ly < 1.5;
      const isBevelTop = !isMortar && (lx < 3 || ly < 3);
      const isBevelBot = !isMortar && (lx > cellW - 2.2 || ly > cellH - 2.2);

      const tileSeed = hash2D(cIdx, rIdx, 13);
      const grain = (hash2D(x, y, 29) - 0.5) * 9;
      const vein = Math.sin((x + y * 0.45) * 0.14 + tileSeed * 6.2) * 3.5;

      let r = 212 + (tileSeed - 0.5) * 18 + grain + vein;
      let g = 205 + (tileSeed - 0.5) * 16 + grain + vein * 0.9;
      let b = 192 + (tileSeed - 0.5) * 14 + grain + vein * 0.7;

      if (isMortar) {
        r = 148 + grain * 0.5;
        g = 142 + grain * 0.5;
        b = 132 + grain * 0.5;
      } else if (isBevelTop) {
        r += 9;
        g += 8;
        b += 6;
      } else if (isBevelBot) {
        r -= 10;
        g -= 10;
        b -= 9;
      }
      setRGBA(buf, size, x, y, r, g, b, 255);
    }
  }
  return buf;
}

/**
 * Photovoltaic monocrystalline solar panel grid with silver busbars.
 */
export function rasterizeSolarPanelRGBA(size = 128): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const cols = 4;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const lx = x % cellW;
      const ly = y % cellH;
      const isBorder = x < 3 || y < 3 || x >= size - 3 || y >= size - 3;
      const isGrid = lx < 2 || ly < 2;
      const isBusbar = Math.abs(lx - cellW * 0.33) < 0.8 || Math.abs(lx - cellW * 0.67) < 0.8;
      const cellSeed = hash2D(Math.floor(x / cellW), Math.floor(y / cellH), 41);

      if (isBorder) {
        setRGBA(buf, size, x, y, 198, 206, 216, 255);
      } else if (isGrid) {
        setRGBA(buf, size, x, y, 178, 190, 204, 255);
      } else if (isBusbar) {
        setRGBA(buf, size, x, y, 128, 152, 180, 255);
      } else {
        const sheen = (1 - y / size) * 18 + (cellSeed - 0.5) * 12;
        setRGBA(buf, size, x, y, 26 + sheen * 0.6, 52 + sheen * 0.9, 98 + sheen * 1.15, 255);
      }
    }
  }
  return buf;
}

/**
 * Seamless tileable caustic / ripple shimmer map for the HQ reflecting pool.
 */
export function rasterizeWaterRippleRGBA(size = 128): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      const w1 = Math.sin(u * 3 + Math.sin(v * 2) * 0.9);
      const w2 = Math.cos(v * 4 - Math.cos(u * 2) * 0.7);
      const w3 = Math.sin((u + v) * 2.0 + 1.2);
      const ripple = (w1 * 0.4 + w2 * 0.38 + w3 * 0.22) * 0.5 + 0.5;
      const glint = ripple > 0.78 ? (ripple - 0.78) * 190 : 0;

      const r = 46 + ripple * 48 + glint * 0.95;
      const g = 132 + ripple * 54 + glint * 0.9;
      const b = 178 + ripple * 44 + glint * 0.6;
      setRGBA(buf, size, x, y, r, g, b, 255);
    }
  }
  return buf;
}

/**
 * Woven club-striped flag texture for HQ flagpoles.
 */
export function rasterizeClubFlagRGBA(
  width = 64,
  height = 32,
  primaryHex: string,
  secondaryHex: string
): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  const p = parseHexRgb(primaryHex, [46, 91, 148]);
  const s = parseHexRgb(secondaryHex, [234, 230, 221]);

  for (let y = 0; y < height; y++) {
    const band = Math.floor((y / height) * 3);
    const base = band === 1 ? s : p;
    for (let x = 0; x < width; x++) {
      const hoistSleeve = x < 4;
      const knit = (hash2D(x, y, 5) - 0.5) * 8 + (((x + y) & 1) === 0 ? 3 : -3);
      if (hoistSleeve) {
        setRGBA(buf, width, x, y, 226 + knit * 0.5, 222 + knit * 0.5, 214 + knit * 0.5, 255);
        continue;
      }
      // Subtle club gold pin-stripes bordering middle band
      const isPin = y === 10 || y === 21;
      const r = isPin ? base[0] * 0.4 + 214 * 0.6 : base[0] + knit;
      const g = isPin ? base[1] * 0.4 + 174 * 0.6 : base[1] + knit;
      const b = isPin ? base[2] * 0.4 + 78 * 0.6 : base[2] + knit;
      // Subtle edge trim stitch
      const edgeAO = y === 0 || y === height - 1 || x === width - 1 ? 0.88 : 1.0;
      setRGBA(buf, width, x, y, r * edgeAO, g * edgeAO, b * edgeAO, 255);
    }
  }
  return buf;
}

export type WoodGrainVariant = 'simple' | 'modern' | 'executive' | 'table_walnut';

/**
 * Procedural wood grain & parquet floor/table texture rasterizer:
 * - 'simple': light pine floorboards with subtle knots & plank joints
 * - 'modern': pale Scandinavian ash staggered planks
 * - 'executive': true 45-degree angled herringbone oak parquet!
 * - 'table_walnut': rich continuous walnut veneer grain
 */
export function rasterizeWoodGrainRGBA(
  size = 128,
  variant: WoodGrainVariant = 'executive'
): Uint8Array {
  const buf = new Uint8Array(size * size * 4);

  if (variant === 'table_walnut') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wave = Math.sin(y * 0.34 + Math.sin(x * 0.045) * 3.1);
        const fine = Math.sin(y * 1.45 + x * 0.03) * 0.35;
        const n = (hash2D(x, y, 71) - 0.5) * 7;
        const t = (wave + fine) * 0.5 + 0.5;
        setRGBA(
          buf,
          size,
          x,
          y,
          92 + t * 28 + n,
          61 + t * 20 + n * 0.8,
          38 + t * 13 + n * 0.6,
          255
        );
      }
    }
    return buf;
  }

  if (variant === 'executive') {
    // True 45° herringbone oak parquet
    const brickLen = Math.max(16, Math.floor(size / 4));
    const brickW = Math.max(8, Math.floor(brickLen / 2));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Rotate into 45-degree tile coordinates
        const rx = x + y;
        const ry = y - x + size * 2;
        const cellX = Math.floor(rx / brickW);
        const cellY = Math.floor(ry / brickW);
        const orient = (cellX + cellY) & 1; // alternates horizontal / vertical block

        const lx = orient === 0 ? rx % brickLen : rx % brickW;
        const ly = orient === 0 ? ry % brickW : ry % brickLen;
        const tileKeyX = orient === 0 ? Math.floor(rx / brickLen) : cellX;
        const tileKeyY = orient === 0 ? cellY : Math.floor(ry / brickLen);

        const isSeam =
          lx < 1 || ly < 1 ||
          (orient === 0 ? lx === brickLen - 1 || ly === brickW - 1 : lx === brickW - 1 || ly === brickLen - 1);

        const seed = hash2D(tileKeyX, tileKeyY, 23 + orient * 7);
        const grainCoord = orient === 0 ? ly : lx;
        const crossCoord = orient === 0 ? lx : ly;
        const grain = Math.sin(grainCoord * 0.9 + Math.sin(crossCoord * 0.14 + seed * 8) * 1.4) * 9;
        const micro = (hash2D(x, y, 5) - 0.5) * 6;

        let r = 166 + (seed - 0.5) * 28 + grain + micro;
        let g = 122 + (seed - 0.5) * 22 + grain * 0.78 + micro * 0.8;
        let b = 82 + (seed - 0.5) * 16 + grain * 0.55 + micro * 0.6;
        if (isSeam) {
          r *= 0.68;
          g *= 0.65;
          b *= 0.62;
        }
        setRGBA(buf, size, x, y, r, g, b, 255);
      }
    }
    return buf;
  }

  // Plank floors ('simple' pine / 'modern' pale ash)
  const plankH = variant === 'simple' ? 16 : 16;
  const plankW = variant === 'simple' ? 64 : 42;
  const baseRGB: [number, number, number] =
    variant === 'simple' ? [202, 174, 140] : [206, 200, 189];

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / plankH);
    const ly = y % plankH;
    const offset = Math.floor(hash2D(row, 1, 19) * plankW);
    for (let x = 0; x < size; x++) {
      const sx = (x + offset) % size;
      const col = Math.floor(sx / plankW);
      const lx = sx % plankW;
      const isSeam = ly === 0 || lx === 0;
      const seed = hash2D(col, row, variant === 'simple' ? 3 : 17);
      const grain =
        Math.sin(ly * 0.95 + Math.sin(sx * 0.08 + seed * 9) * 1.6) *
        (variant === 'simple' ? 9 : 5.5);
      const micro = (hash2D(x, y, 47) - 0.5) * 5;
      const toneShift = (seed - 0.5) * (variant === 'simple' ? 22 : 14);
      const seamMult = isSeam ? 0.78 : ly === 1 ? 1.04 : 1.0;

      setRGBA(
        buf,
        size,
        x,
        y,
        (baseRGB[0] + toneShift + grain + micro) * seamMult,
        (baseRGB[1] + toneShift * 0.9 + grain * 0.85 + micro) * seamMult,
        (baseRGB[2] + toneShift * 0.78 + grain * 0.65 + micro) * seamMult,
        255
      );
    }
  }
  return buf;
}

/**
 * Woven carpet / rug texture with subtle border framing and fabric grain.
 */
export function rasterizeWovenRugRGBA(
  size = 128,
  variant: 'modern' | 'executive',
  primaryHex: string
): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const p = parseHexRgb(primaryHex, [56, 86, 130]);
  const base: [number, number, number] =
    variant === 'modern' ? [74, 86, 102] : [48, 56, 70];
  const gold: [number, number, number] = [208, 172, 82];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      const d = Math.min(dx, dy);
      const weave = (((x + y) & 1) === 0 ? 4 : -4) + (hash2D(x, y, 31) - 0.5) * 9;

      let rgb = base;
      if (variant === 'executive') {
        if (d < 5) rgb = p;
        else if (d >= 7 && d <= 8) rgb = gold;
        else if (d >= 11 && d <= 14) rgb = [p[0] * 0.75 + 24, p[1] * 0.75 + 24, p[2] * 0.75 + 24];
      } else {
        if (d < 3) rgb = [p[0] * 0.65 + base[0] * 0.35, p[1] * 0.65 + base[1] * 0.35, p[2] * 0.65 + base[2] * 0.35];
        else if (d === 6) rgb = [base[0] + 18, base[1] + 18, base[2] + 18];
      }

      // Subtle central woven diamond medallion in executive suite
      if (variant === 'executive') {
        const cx = Math.abs(x - size / 2);
        const cy = Math.abs(y - size / 2);
        const manhattan = cx + cy * 1.45;
        if (manhattan > 24 && manhattan < 28) {
          rgb = [rgb[0] * 0.8 + gold[0] * 0.2, rgb[1] * 0.8 + gold[1] * 0.2, rgb[2] * 0.8 + gold[2] * 0.2];
        }
      }

      setRGBA(buf, size, x, y, rgb[0] + weave, rgb[1] + weave, rgb[2] + weave, 255);
    }
  }
  return buf;
}

/**
 * Matte stitched leather / woven upholstery texture for boardroom chairs.
 */
export function rasterizeUpholsteryRGBA(size = 64, baseHex = '#384455'): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const base = parseHexRgb(baseHex, [56, 68, 85]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = (hash2D(x, y, 61) - 0.5) * 10;
      const quilt = Math.sin((x / size) * Math.PI * 4) * Math.sin((y / size) * Math.PI * 4) * 4;
      const isStitch = (x === 4 || x === size - 5 || y === 4 || y === size - 5) && ((x + y) % 4 < 2);
      const lift = isStitch ? 24 : grain + quilt;
      setRGBA(buf, size, x, y, base[0] + lift, base[1] + lift, base[2] + lift, 255);
    }
  }
  return buf;
}

/**
 * Equirectangular head map (64×32) for seated 3D boardroom directors:
 * - Natural hair crown & back hairline
 * - Sideburns & subtle temple framing
 * - Soft dark-slate eyes & brow hints facing +Z (center u = 0.5)
 * - Soft warm cheek tint & jaw/chin AO
 */
export function rasterizeDirectorHeadRGBA(
  width = 64,
  height = 32,
  hairHex: string,
  skinHex: string
): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  const hair = parseHexRgb(hairHex, [62, 46, 36]);
  const skin = parseHexRgb(skinHex, [224, 184, 146]);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height; // 0 top .. 1 bottom
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      // Three.js SphereGeometry UV has u=0.25 facing +Z, u=0.75 facing -Z (depending on rot)
      // Wrap face symmetry around u=0.25 (+Z front) using angular distance
      const faceDistRaw = Math.abs(u - 0.25);
      const faceDist = Math.min(faceDistRaw, 1 - faceDistRaw); // 0 front center .. 0.5 back
      const isBack = faceDist > 0.22;
      const n = (hash2D(x, y, 89) - 0.5) * 6;

      let isHair = v < 0.26;
      if (isBack && v < 0.68) isHair = true;
      if (!isBack && v < 0.34 + (faceDist / 0.22) * 0.1) isHair = true; // natural curved hairline & sideburns
      if (v > 0.72) isHair = false;

      if (isHair) {
        const crownHighlight = v < 0.22 ? 1.1 : 0.94;
        const strand = ((x + y * 2) % 3 === 0 ? 4 : -3) + n * 0.6;
        setRGBA(
          buf,
          width,
          x,
          y,
          hair[0] * crownHighlight + strand,
          hair[1] * crownHighlight + strand,
          hair[2] * crownHighlight + strand,
          255
        );
        continue;
      }

      let r = skin[0] + n * 0.5;
      let g = skin[1] + n * 0.5;
      let b = skin[2] + n * 0.5;

      // Soft chin/neck AO
      if (v > 0.76) {
        const ao = 1 - Math.min(1, (v - 0.76) / 0.24) * 0.2;
        r *= ao;
        g *= ao;
        b *= ao;
      }

      // Soft pixel eyes & subtle eyebrows facing +Z
      if (faceDist > 0.032 && faceDist < 0.072 && v >= 0.48 && v <= 0.56) {
        r = 46;
        g = 52;
        b = 64;
      } else if (faceDist > 0.025 && faceDist < 0.08 && v >= 0.42 && v <= 0.455) {
        r = hair[0] * 0.9;
        g = hair[1] * 0.9;
        b = hair[2] * 0.9;
      } else if (faceDist > 0.06 && faceDist < 0.115 && v >= 0.57 && v <= 0.63) {
        // Subtle warm cheek blush
        r += 10;
        g -= 4;
        b -= 5;
      } else if (faceDist < 0.042 && v >= 0.65 && v <= 0.69) {
        // Subtle relaxed mouth line
        r *= 0.82;
        g *= 0.76;
        b *= 0.76;
      }

      setRGBA(buf, width, x, y, r, g, b, 255);
    }
  }
  return buf;
}

// ---------------------------------------------------------------------------
// Thin Three.js CanvasTexture factories (safe when document exists)
// ---------------------------------------------------------------------------

function makeCanvasFromRGBA(rgba: Uint8Array, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    img.data.set(rgba);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

export function createWovenNetTexture(
  style: 'goal' | 'fence',
  repeatX = 4,
  repeatY = 2
): THREE.CanvasTexture {
  const size = 64;
  const canvas = makeCanvasFromRGBA(rasterizeWovenNetRGBA(size, style), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createLimestonePlazaTexture(repeatX = 5, repeatY = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvasFromRGBA(rasterizeLimestonePlazaRGBA(size), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createSolarPanelTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvasFromRGBA(rasterizeSolarPanelRGBA(size), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createWaterRippleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvasFromRGBA(rasterizeWaterRippleRGBA(size), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.4);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createClubFlagTexture(
  primaryHex: string,
  secondaryHex: string
): THREE.CanvasTexture {
  const w = 64;
  const h = 32;
  const canvas = makeCanvasFromRGBA(rasterizeClubFlagRGBA(w, h, primaryHex, secondaryHex), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodGrainTexture(
  variant: WoodGrainVariant,
  repeatX = 2.2,
  repeatY = 2.2
): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvasFromRGBA(rasterizeWoodGrainRGBA(size, variant), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createWovenRugTexture(
  variant: 'modern' | 'executive',
  primaryHex: string
): THREE.CanvasTexture {
  const size = 128;
  const canvas = makeCanvasFromRGBA(rasterizeWovenRugRGBA(size, variant, primaryHex), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createUpholsteryTexture(baseHex: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = makeCanvasFromRGBA(rasterizeUpholsteryRGBA(size, baseHex), size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 2;
  return tex;
}

export function createDirectorHeadTexture(
  hairHex: string,
  skinHex: string
): THREE.CanvasTexture {
  const w = 64;
  const h = 32;
  const canvas = makeCanvasFromRGBA(rasterizeDirectorHeadRGBA(w, h, hairHex, skinHex), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}
