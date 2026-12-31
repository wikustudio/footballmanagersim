/**
 * Ultimate Soccer Manager 98 (USM98) Shared 3D Design System
 *
 * Pure architectural palette tokens and deterministic procedural HTML5 2D Canvas
 * texture generators shared across all 4 WebGL scenes:
 *   1. 3D Stadium (roofs, concourse plaza, turf ground, lighting ramp)
 *   2. Squad Training Pitch (clubhouse pavilion, standing-seam roof, tarmac apron, turf)
 *   3. Commercial Club HQ (boulevard tarmac, brick/limestone podium, awnings, corrugated roofs)
 *   4. Board Room (warm wood wainscoting, brick clubhouse office walls, executive tones)
 *
 * Strictly visual-only: zero changes to crowd positions, ultras, away allocations,
 * center alignment, simulation logic, or static mesh batching compatibility.
 */

export const USM98_PALETTE = {
  // Warm ivory-silver standing-seam corrugated stadium/pavilion roofs (USM98 North Star)
  roofSilverLight: '#ECEBE4',
  roofSilverMid: '#DCDAD0',
  roofSilverShadow: '#C2BFB5',
  roofFascia: '#AEAAA0',
  roofRidge: '#8E8A80',
  roofRib: '#D7D4C9',
  roofSoffit: '#34363A',

  // Weathered warm charcoal-taupe tarmac / concourse plaza & roads
  tarmacBase: '#66645C',
  tarmacLight: '#7A786F',
  tarmacDark: '#4F4E49',
  tarmacLine: '#E4DFD2',
  curbStone: '#A9A599',
  limestonePlaza: '#A3A096',
  concreteWall: '#9A978E',

  // Classic brick, stucco & pitched roofs
  brickRed: '#8F5141',
  brickDark: '#6E3C30',
  brickMortar: '#B3AA9A',
  stuccoCream: '#DCD4C3',
  stuccoWarm: '#C6BBA6',
  terracottaRoof: '#94523D',
  slateRoof: '#484D54',

  // Striped café / shop / pavilion awnings (weathered heritage pigments)
  awningRed: '#983B32',
  awningGreen: '#3C6447',
  awningBlue: '#3F5B78',
  awningCream: '#EAE3D4',

  // Muted olive-forest English turf & meadow lawn (replaces bright cartoon lime)
  turfLawn: '#5B6D4E',
  turfMeadow: '#4E6143',
  turfDark: '#3E5035',

  // Boardroom warm executive interiors
  woodOak: '#875D3B',
  woodWalnut: '#593A23',
  woodMahogany: '#462A1B',
  plasterWarm: '#E2DBD0',
  plasterOffice: '#D8CFC0',
  slateTrim: '#3A4049',
  brassTrim: '#C59A45',

  // Warm sunlit overcast daylight rig (USM98 warm-vs-charcoal diorama weight)
  dayAmbient: '#FFFDF6',
  daySun: '#FFEAD0',
  dayHemiSky: '#DDD6C8',
  dayHemiGround: '#544E44',
  dayRim: '#C8CED6',
} as const;

export type Usm98LightingMode = 'day' | 'dusk' | 'night';

export interface Usm98RoofLightTint {
  color: string;
  emissive: string;
  emissiveIntensity: number;
}

/**
 * Computes standing-seam metal roof tint for Day / Dusk / Night so roofs remain
 * crisp bright silver-white in sunlight (matching the USM98 North Star) while
 * warming naturally at dusk and cooling cleanly under night floodlights.
 */
export function resolveUsm98RoofDeckTint(mode: Usm98LightingMode): Usm98RoofLightTint {
  if (mode === 'dusk') {
    return { color: '#EEDBCB', emissive: '#382214', emissiveIntensity: 0.08 };
  }
  if (mode === 'night') {
    return { color: '#B5C4D4', emissive: '#16202C', emissiveIntensity: 0.14 };
  }
  return { color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 0.08 };
}

/** Smooth 8-step architectural gradient ramp replacing harsh 2-step cel-shading */
export function getUsm98ArchitecturalRampBytes(): Uint8Array {
  return new Uint8Array([
    136, 136, 136, 255,
    158, 158, 158, 255,
    178, 178, 178, 255,
    196, 196, 196, 255,
    212, 212, 212, 255,
    228, 228, 228, 255,
    242, 242, 242, 255,
    255, 255, 255, 255,
  ]);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function parseHexRgb(hex: string): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

/**
 * Weathers raw digital RGB hex colors into authentic 1998 sun-baked architectural
 * pigments (desaturated + softly warmed toward stone/cream) while preserving club identity.
 */
export function weatherUsm98Pigment(
  hex: string,
  desat = 0.36,
  warmShift = 0.08
): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return USM98_PALETTE.concreteWall;
  const [r, g, b] = rgb;
  const clampedDesat = Math.max(0, Math.min(0.85, desat));
  const clampedWarm = Math.max(0, Math.min(0.45, warmShift));

  // Perceived luminance anchor mixed with slight warm stone bias (#C8C2B4)
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const stoneR = luma * 0.72 + 178 * 0.28;
  const stoneG = luma * 0.72 + 170 * 0.28;
  const stoneB = luma * 0.72 + 154 * 0.28;

  const dr = r + (stoneR - r) * clampedDesat;
  const dg = g + (stoneG - g) * clampedDesat;
  const db = b + (stoneB - b) * clampedDesat;

  // Gentle vintage sunlight warmth (lifts red/green slightly, cools pure electric blue)
  const wr = dr + (214 - dr) * clampedWarm;
  const wg = dg + (200 - dg) * (clampedWarm * 0.7);
  const wb = db + (168 - db) * (clampedWarm * 0.45);

  return rgbToHex(wr, wg, wb);
}

/**
 * Helper to adjust a hex color by signed RGB delta, clamped to [0, 255].
 */
function shiftHex(hex: string, delta: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(rgb[0] + delta, rgb[1] + delta, rgb[2] + delta);
}

/**
 * Weathered warm tarmac / concourse paving canvas (neutral light-mid tone so
 * multiplying with regional biome `plazaMat.color` stays crisp and accurate).
 */
export function createUsm98TarmacCanvas(seed = 1): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm neutral weathered tarmac/stone base (tints cleanly with plazaMat.color)
  ctx.fillStyle = '#D5D1C8';
  ctx.fillRect(0, 0, size, size);

  // Subtle asphalt wear patches & foot-traffic patina (iconic USM98 tarmac realism)
  for (let p = 0; p < 18; p++) {
    const cx = seededRand(seed * 13 + p * 4.1) * size;
    const cy = seededRand(seed * 13 + p * 6.7) * size;
    const r = 20 + seededRand(seed * 13 + p * 8.3) * 38;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const dark = p % 2 === 0;
    grad.addColorStop(0, dark ? 'rgba(54,52,46,0.12)' : 'rgba(244,239,228,0.11)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle expansion slab joints
  ctx.strokeStyle = 'rgba(58,55,49,0.22)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Slight slab-to-slab tonal variation
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const d = (seededRand(seed * 17 + gx * 5 + gy * 11) - 0.5) * 20;
      ctx.fillStyle = d >= 0
        ? `rgba(252,248,238,${(d / 180).toFixed(3)})`
        : `rgba(48,46,40,${(Math.abs(d) / 165).toFixed(3)})`;
      ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
    }
  }

  // Fine aggregate asphalt grit
  for (let i = 0; i < 1250; i++) {
    const px = seededRand(seed + i * 2.13) * size;
    const py = seededRand(seed + i * 5.71) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,242,0.13)' : 'rgba(42,40,35,0.16)';
    ctx.fillRect(px, py, 2, 2);
  }

  return canvas;
}

/**
 * Neutral sunlit natural grass / meadow texture (designed to multiply cleanly
 * with biome `groundMat.color` or `#7D916B` meadow tint without turning dark).
 */
export function createUsm98TurfCanvas(seed = 2): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#E6E9E0';
  ctx.fillRect(0, 0, size, size);

  // Soft organic dappled meadow patches (zero hard stripes -> zero moiré tiling at distance!)
  for (let p = 0; p < 28; p++) {
    const cx = seededRand(seed * 7 + p * 3.17) * size;
    const cy = seededRand(seed * 7 + p * 5.43) * size;
    const r = 18 + seededRand(seed * 7 + p * 9.11) * 34;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const light = p % 2 === 0;
    grad.addColorStop(0, light ? 'rgba(255,253,242,0.11)' : 'rgba(54,68,46,0.09)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine natural turf micro-grain
  for (let i = 0; i < 1200; i++) {
    const px = seededRand(seed * 3 + i * 1.91) * size;
    const py = seededRand(seed * 3 + i * 4.37) * size;
    const w = 2 + (i % 3);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(248,252,238,0.13)' : 'rgba(46,62,38,0.09)';
    ctx.fillRect(px, py, w, 2);
  }

  return canvas;
}

/**
 * Classic USM98 running-bond brick wall canvas with lime mortar courses.
 */
export function createUsm98BrickCanvas(
  baseHex: string = USM98_PALETTE.brickRed,
  seed = 3
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm lime mortar bed
  ctx.fillStyle = USM98_PALETTE.brickMortar;
  ctx.fillRect(0, 0, w, h);

  const rows = 16;
  const cols = 8;
  const bh = h / rows;
  const bw = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const delta = Math.round((seededRand(seed * 31 + r * 17 + c * 7) - 0.5) * 28);
      ctx.fillStyle = shiftHex(baseHex, delta);
      ctx.fillRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
      // Subtle top sunlit edge
      ctx.fillStyle = 'rgba(255,248,236,0.12)';
      ctx.fillRect(bx + 1.5, by + 1.5, bw - 3, 2);
    }
  }

  return canvas;
}

/**
 * Classic USM98 striped café / kiosk / megastore awning canvas.
 */
export function createUsm98AwningCanvas(
  stripeHex: string = USM98_PALETTE.awningRed,
  creamHex: string = USM98_PALETTE.awningCream
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const stripes = 8;
  const sw = w / stripes;
  for (let s = 0; s < stripes; s++) {
    ctx.fillStyle = s % 2 === 0 ? stripeHex : creamHex;
    ctx.fillRect(s * sw, 0, sw, h);
  }
  // Subtle lower valance shadow
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.14)');
  shade.addColorStop(0.75, 'rgba(0,0,0,0.0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

/**
 * Classic terracotta or slate pitched roof tile courses for pavilions & annexes.
 */
export function createUsm98ShingleRoofCanvas(
  baseHex: string = USM98_PALETTE.terracottaRoof,
  seed = 5
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = shiftHex(baseHex, -22);
  ctx.fillRect(0, 0, w, h);

  const rows = 8;
  const cols = 16;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const delta = Math.round((seededRand(seed * 19 + r * 13 + c * 5) - 0.5) * 20);
      ctx.fillStyle = shiftHex(baseHex, delta);
      ctx.fillRect(c * cw + off + 0.5, r * rh + 1, cw - 1, rh - 2.5);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, (r + 1) * rh - 2, w, 2);
  }
  return canvas;
}

/**
 * Warm executive wood-panel wainscoting texture for the 3D Board Room.
 */
export function createUsm98WoodPanelCanvas(
  baseHex: string = USM98_PALETTE.woodOak,
  seed = 7
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Classic raised wainscoting coffer panels
  const panels = 4;
  const pw = w / panels;
  for (let p = 0; p < panels; p++) {
    const px = p * pw;
    const tone = Math.round((seededRand(seed * 11 + p) - 0.5) * 12);
    ctx.fillStyle = shiftHex(baseHex, tone);
    ctx.fillRect(px + 2, 2, pw - 4, h - 4);
    ctx.strokeStyle = 'rgba(30,18,10,0.34)';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 9, 14, pw - 18, h - 28);
    ctx.strokeStyle = 'rgba(255,235,205,0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 12, 17, pw - 24, h - 34);
  }

  // Subtle horizontal grain lines
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,240,210,0.04)';
    ctx.fillRect(0, y, w, 1);
  }

  // Upper dado rail trim cap
  ctx.fillStyle = shiftHex(baseHex, 20);
  ctx.fillRect(0, 0, w, 6);
  ctx.fillStyle = 'rgba(20,10,5,0.35)';
  ctx.fillRect(0, 6, w, 3);

  return canvas;
}
