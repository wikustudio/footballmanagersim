/**
 * Pure Procedural Crowd & Stadium Seat Texture System
 *
 * Upgrades GPU-instanced crowd torsos, heads, scarves, and molded stadium seats
 * from flat untextured primitives to cohesive, softened pixel-knit micro-textures
 * with zero extra draw calls and zero geometry bloat:
 *
 * - Torso 2×2 atlas (64×64): distinct Front (+Z), Back (-Z), Side (±X), and Top (+Y)
 *   jersey/jacket shading with collar V, rounded shoulder highlights, sleeve creases,
 *   knit fabric dither, and waist hem AO.
 * - Head equirectangular map (64×32): natural hair crown, back hairline, subtle
 *   sideburns, soft eye/brow shadow hints facing +Z, and chin AO. Multiplying by
 *   per-instance skin tone produces organic hair tones per spectator in 1 draw call.
 * - Scarf woven knit map (128×32): diagonal wool stitch grain, double-bar & pin
 *   supporter stripes, central crest diamond band, stitched selvedge borders, and
 *   segmented fringed tassel ends.
 * - Stadium seat molded map (64×64): subtle matte injection-molded plastic grain,
 *   ergonomic backrest ribs, center drain groove, and crease AO.
 *
 * All rasterizers return pure `Uint8Array` RGBA buffers so Node unit tests verify
 * pixel structure, symmetry, neutrality, and softening invariants without a DOM.
 */

import * as THREE from 'three';
import { applyColorStableSrgbMipmaps } from './srgbCanvasMipmaps';

export const CROWD_TORSO_TEX_SIZE = 64;
export const CROWD_HEAD_TEX_WIDTH = 64;
export const CROWD_HEAD_TEX_HEIGHT = 32;
export const CROWD_SCARF_TEX_WIDTH = 128;
export const CROWD_SCARF_TEX_HEIGHT = 32;
export const CROWD_SEAT_TEX_SIZE = 64;

/**
 * Softened matte crowd neutral garment palette harmonized with the blended
 * pixel-art players, staff, and warm concrete stadium architecture.
 */
export const SOFTENED_CROWD_NEUTRAL_HEX = [
  '#383F4B', // muted charcoal jacket
  '#526071', // weathered slate coat
  '#36455D', // faded denim navy
  '#CFCBC2', // warm stone/cream
  '#6E7278', // warm mid grey
  '#525B50', // muted olive parka
  '#272D36', // soft matte off-black
  '#DDDAD2', // warm off-white
] as const;

export const SOFTENED_CROWD_WHITE_HEX = '#E5E1D7';
export const SOFTENED_CROWD_BLACK_HEX = '#242B35';
export const SOFTENED_CROWD_CHARCOAL_HEX = '#343C48';
export const SOFTENED_CROWD_GOLD_HEX = '#DFB848';

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/** Deterministic micro-hash in [0, 1) for crisp woven/matte pixel dither */
function pixelNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function setPixel(
  buf: Uint8Array,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255
): void {
  const idx = (y * width + x) * 4;
  buf[idx] = clampByte(r);
  buf[idx + 1] = clampByte(g);
  buf[idx + 2] = clampByte(b);
  buf[idx + 3] = clampByte(a);
}

/** Warm-neutral near-white tone so per-instance kit colors stay true and matte */
function setWarmGray(
  buf: Uint8Array,
  width: number,
  x: number,
  y: number,
  luma: number
): void {
  setPixel(buf, width, x, y, luma + 1, luma, luma - 2, 255);
}

/**
 * Rasterizes a 2×2 jersey/jacket texture atlas (64×64 default).
 * Quadrant layout in Canvas 2D top-down coords (matches BoxGeometry UV remap):
 * - Top-Left     (0..half-1, 0..half-1):        Front (+Z face, facing pitch)
 * - Top-Right    (half..size-1, 0..half-1):     Back (-Z face)
 * - Bottom-Left  (0..half-1, half..size-1):     Sides (±X sleeve faces)
 * - Bottom-Right (half..size-1, half..size-1):  Top (+Y shoulders/neck) & Bottom (-Y)
 *
 * All tones remain in bright neutral grayscale (150–248) so `instanceColor`
 * multiplies cleanly into vibrant, faithful club/away/neutral garments.
 */
export function rasterizeCrowdTorsoRGBA(size = CROWD_TORSO_TEX_SIZE): Uint8Array {
  const buf = new Uint8Array(size * size * 4);
  const half = Math.floor(size / 2);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rightQuad = x >= half;
      const bottomQuad = y >= half;
      const lx = rightQuad ? x - half : x;
      const ly = bottomQuad ? y - half : y;
      const u = (lx + 0.5) / half; // 0..1 left-to-right within tile
      const v = (ly + 0.5) / half; // 0..1 top-to-bottom within tile
      const cx = Math.abs(u - 0.5) * 2; // 0 center .. 1 outer edge
      const knit = (pixelNoise(lx, ly, 1) - 0.5) * 7 + (((lx + ly) & 1) === 0 ? 2 : -2);

      let luma = 236;

      if (!bottomQuad && !rightQuad) {
        // FRONT (+Z): collar V-neck, rounded shoulder highlights, arm-sleeve crease, waist hem
        luma = 236 - cx * 18 - v * 14;
        // Subtle knit chest highlight across upper torso
        if (v > 0.18 && v < 0.54 && cx < 0.62) {
          luma += (1 - cx / 0.62) * 10;
        }
        // Soft sleeve-to-torso vertical seam shadows (reads as arms beside torso)
        const sleeveDist = Math.abs(cx - 0.66);
        if (sleeveDist < 0.08 && v > 0.24 && v < 0.88) {
          luma -= (1 - sleeveDist / 0.08) * 38;
        } else if (cx > 0.66 && v > 0.22 && v < 0.84) {
          // Outer sleeve subtle roundness
          luma -= (cx - 0.66) * 26;
        }
        // Upper shoulder highlight cap
        if (v < 0.16 && cx > 0.26 && cx < 0.86) {
          luma += (1 - v / 0.16) * 8;
        }
        // Crewneck collar shadow & soft inner neckline
        const neckDist = Math.hypot(cx * 0.9, (v - 0.06) * 1.45);
        if (neckDist < 0.22) {
          luma = 166 + (neckDist / 0.22) * 14;
        } else if (neckDist < 0.34) {
          luma = 196 + ((neckDist - 0.22) / 0.12) * 24;
        }
        // Soft jersey horizontal mid-band hint (subtle vintage stripe feel)
        if (v > 0.36 && v < 0.44 && cx < 0.62) {
          luma += 4;
        }
        // Sleeve cuffs near bottom edges
        if (cx > 0.68 && v > 0.78 && v < 0.88) {
          luma -= 16;
        }
        // Lower waist hem AO grounds torso cleanly into seat/terrace
        if (v > 0.86) {
          luma -= 34 * ((v - 0.86) / 0.14 + 0.35);
        }
      } else if (!bottomQuad && rightQuad) {
        // BACK (-Z): higher back collar rim, gentle shoulder blade tone, sleeve seams
        luma = 224 - cx * 16 - v * 12;
        const sleeveDist = Math.abs(cx - 0.68);
        if (sleeveDist < 0.08 && v > 0.26 && v < 0.88) {
          luma -= (1 - sleeveDist / 0.08) * 32;
        }
        // High back collar seam
        if (v < 0.12 && cx < 0.44) {
          luma -= 34 * (1 - v / 0.12);
        }
        // Subtle vertical center back crease
        if (cx < 0.10 && v > 0.18 && v < 0.82) {
          luma -= (1 - cx / 0.10) * 10;
        }
        // Back waist hem AO
        if (v > 0.85) {
          luma -= 36 * ((v - 0.85) / 0.15 + 0.35);
        }
      } else if (bottomQuad && !rightQuad) {
        // SIDES (±X): rounded sleeve cap & subtle jacket contour
        luma = 216 - Math.abs(u - 0.5) * 44 - v * 18;
        if (v < 0.18 && cx < 0.65) {
          luma += 12 * (1 - v / 0.18);
        }
        // Vertical arm seam down center of side face
        if (cx < 0.12 && v > 0.22 && v < 0.86) {
          luma -= (1 - cx / 0.12) * 18;
        }
        if (v > 0.82) {
          luma -= 28 * ((v - 0.82) / 0.18 + 0.35);
        }
      } else {
        // TOP (+Y shoulders & neck hole) / BOTTOM (-Y)
        const cy = Math.abs(v - 0.5) * 2;
        const neckOval = Math.hypot(cx * 0.95, cy * 1.15);
        luma = 228 - cy * 16 - cx * 12;
        // Rounded shoulder crown highlights on left & right sides
        if (cx > 0.36 && cx < 0.88 && cy < 0.72) {
          luma += (1 - cy / 0.72) * 14;
        }
        // Center neck/collar opening (soft recessed tone for aerial camera readability)
        if (neckOval < 0.32) {
          luma = 160 + (neckOval / 0.32) * 18;
        } else if (neckOval < 0.44) {
          luma = 190 + ((neckOval - 0.32) / 0.12) * 22;
        }
      }

      const finalLuma = Math.max(150, Math.min(248, luma + knit));
      setWarmGray(buf, size, x, y, finalLuma);
    }
  }

  return buf;
}

/**
 * Remaps the 6 faces of a `THREE.BoxGeometry` to the 2×2 torso atlas quadrants
 * with a small gutter inset so linear/mipmap filtering never bleeds across faces.
 * Three.js BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (4 vertices each).
 */
export function applyCrowdTorsoAtlasUVs(
  geometry: THREE.BufferGeometry,
  size = CROWD_TORSO_TEX_SIZE
): THREE.BufferGeometry {
  const uvAttr = geometry.attributes.uv;
  if (!uvAttr || uvAttr.count < 24) return geometry;

  const pad = 1.5 / size;
  const quadBounds: ReadonlyArray<readonly [number, number, number, number]> = [
    // Three.js UV origin is bottom-left (flipY = true on CanvasTexture):
    // +X side  -> bottom-left  (u: 0..0.5, v: 0..0.5)
    [pad, 0.5 - pad, pad, 0.5 - pad],
    // -X side  -> bottom-left  (u: 0..0.5, v: 0..0.5)
    [pad, 0.5 - pad, pad, 0.5 - pad],
    // +Y top   -> bottom-right (u: 0.5..1, v: 0..0.5)
    [0.5 + pad, 1 - pad, pad, 0.5 - pad],
    // -Y bot   -> bottom-right (u: 0.5..1, v: 0..0.5)
    [0.5 + pad, 1 - pad, pad, 0.5 - pad],
    // +Z front -> top-left     (u: 0..0.5, v: 0.5..1)
    [pad, 0.5 - pad, 0.5 + pad, 1 - pad],
    // -Z back  -> top-right    (u: 0.5..1, v: 0.5..1)
    [0.5 + pad, 1 - pad, 0.5 + pad, 1 - pad],
  ];

  for (let face = 0; face < 6; face++) {
    const [uMin, uMax, vMin, vMax] = quadBounds[face];
    const base = face * 4;
    for (let k = 0; k < 4; k++) {
      const idx = base + k;
      const oldU = uvAttr.getX(idx);
      const oldV = uvAttr.getY(idx);
      uvAttr.setXY(
        idx,
        uMin + oldU * (uMax - uMin),
        vMin + oldV * (vMax - vMin)
      );
    }
  }
  uvAttr.needsUpdate = true;
  return geometry;
}

/**
 * Rasterizes an equirectangular crowd head map (64×32 default).
 * Matches Three.js `SphereGeometry` UVs:
 * - `u = 0.25` faces `+Z` (front facing the pitch)
 * - `u = 0.75` faces `-Z` (back of head)
 * - `y = 0` in Canvas 2D is the north pole (crown of hair)
 * - `y = height - 1` is the south pole (chin / neck shadow)
 *
 * Multiplying by per-instance `SKIN_HEX` turns the darker warm-neutral hair crown
 * into natural chestnut/brown/espresso hair matching every spectator's skin tone.
 */
export function rasterizeCrowdHeadRGBA(
  width = CROWD_HEAD_TEX_WIDTH,
  height = CROWD_HEAD_TEX_HEIGHT
): Uint8Array {
  const buf = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const vTop = (y + 0.5) / height; // 0 = crown, 0.5 = equator, 1 = chin
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      // Angular distance from front (+Z at u = 0.25), wrapped in [0, 0.5]
      let dFront = Math.abs(u - 0.25);
      if (dFront > 0.5) dFront = 1 - dFront;
      const frontFactor = Math.max(0, 1 - dFront / 0.25); // 1 directly front, 0 at sides/back
      const grain = (pixelNoise(x, y, 2) - 0.5) * 8;

      // Hairline drops lower in the back and rises gently across the forehead
      const hairlineV =
        dFront < 0.16
          ? 0.34 - (0.16 - dFront) * 0.25 // curved fringe across forehead
          : dFront < 0.28
          ? 0.34 + (dFront - 0.16) * 1.45 // sideburns / temples
          : 0.52 + Math.min(0.14, (dFront - 0.28) * 0.85); // nape hairline at back

      let luma: number;
      if (vTop < hairlineV) {
        // Hair crown: warm neutral dark-grey with subtle layered strand highlight
        const crownHighlight = vTop < 0.22 ? (1 - vTop / 0.22) * 20 : 0;
        const strandWave = Math.sin(u * Math.PI * 18 + vTop * 8) * 7;
        luma = 96 + crownHighlight + strandWave + grain * 0.9;
        // Very subtle soft edge transition right along hairline so there's zero harsh stairstep
        if (vTop > hairlineV - 0.045) {
          const blend = (vTop - (hairlineV - 0.045)) / 0.045;
          luma = luma * (1 - blend) + 216 * blend;
        }
      } else {
        // Face & neck skin (near-white so instanceColor skin tones stay faithful)
        luma = 234 + frontFactor * 12 + grain * 0.45;
        // Soft forehead brow shadow just below hairline
        if (vTop < hairlineV + 0.06 && dFront < 0.18) {
          luma -= 16 * (1 - (vTop - hairlineV) / 0.06);
        }
        // Subtle softened eye/brow pixel hints on front face (zero uncanny dots)
        const eyeLeft = Math.hypot((u - 0.205) / 0.022, (vTop - 0.475) / 0.055);
        const eyeRight = Math.hypot((u - 0.295) / 0.022, (vTop - 0.475) / 0.055);
        if (eyeLeft < 1.0 || eyeRight < 1.0) {
          const d = Math.min(eyeLeft, eyeRight);
          luma = Math.min(luma, 148 + d * 68);
        }
        // Warm rosy cheek micro-lift slightly below eyes
        const cheekL = Math.hypot((u - 0.19) / 0.032, (vTop - 0.56) / 0.05);
        const cheekR = Math.hypot((u - 0.31) / 0.032, (vTop - 0.56) / 0.05);
        if (cheekL < 1.0 || cheekR < 1.0) {
          luma = Math.min(246, luma + 6);
        }
        // Subtle side ear recess at ±90° (u ≈ 0.0 / 0.5 / 1.0)
        const earDist = Math.min(Math.abs(u - 0.0), Math.abs(u - 0.5), Math.abs(u - 1.0));
        if (earDist < 0.03 && vTop > 0.46 && vTop < 0.62) {
          luma -= 18;
        }
        // Chin / neck ambient occlusion at bottom pole
        if (vTop > 0.72) {
          luma -= ((vTop - 0.72) / 0.28) * 38;
        }
      }

      const finalLuma = Math.max(82, Math.min(248, luma));
      setWarmGray(buf, width, x, y, finalLuma);
    }
  }

  return buf;
}

/**
 * Rasterizes a woven knit football scarf texture (128×32 default).
 * Bright neutral base tinted per-instance by home/away/WC/testimonial club colors,
 * with crisp double-bar stripes, central diamond crest panel, diagonal knit weave,
 * stitched selvedge borders, and segmented fringed tassel ends.
 */
export function rasterizeCrowdScarfRGBA(
  width = CROWD_SCARF_TEX_WIDTH,
  height = CROWD_SCARF_TEX_HEIGHT
): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  const fringePx = Math.max(4, Math.round(width * 0.0625)); // 8px at 128w
  const cx = width * 0.5;
  const cy = height * 0.5;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const isTopBotHem = y <= 2 || y >= height - 3;
    const isEdgePin = y === 4 || y === height - 5;

    for (let x = 0; x < width; x++) {
      // Diagonal knit stitch micro-weave
      const stitch = ((x + y * 2) % 4 === 0 ? 5 : -4) + (pixelNoise(x, y, 3) - 0.5) * 6;

      // Segmented tasseled fringe cords on left & right ends
      if (x < fringePx || x >= width - fringePx) {
        const endDist = x < fringePx ? fringePx - x : x - (width - fringePx) + 1;
        const strand = y % 4;
        const isGap = strand === 0 || (endDist > fringePx * 0.65 && strand === 3);
        const luma = isGap ? 142 : 226 - endDist * 4 + (pixelNoise(x, y, 9) - 0.5) * 10;
        setWarmGray(buf, width, x, y, Math.max(128, Math.min(244, luma)));
        continue;
      }

      // Inner scarf body coordinates excluding fringe
      const bodyX = x - fringePx;
      const bodyW = width - fringePx * 2;
      const u = (bodyX + 0.5) / bodyW;

      let luma = 240;

      // Classic supporter wide bar stripes + flanking pinstripes
      const stripeBand = Math.abs(u - 0.5);
      if (stripeBand < 0.085) {
        // Central woven crest panel with subtle diamond motif
        luma = 188;
        const dDiamond = Math.abs((x - cx) / 7.5) + Math.abs((y - cy) / 7.5);
        if (dDiamond < 0.92 && dDiamond > 0.56) {
          luma = 242;
        } else if (dDiamond <= 0.56) {
          luma = 216;
        }
      } else if (
        (stripeBand > 0.14 && stripeBand < 0.23) ||
        (stripeBand > 0.30 && stripeBand < 0.39)
      ) {
        // Wide contrasting bar stripes
        luma = 176;
      } else if (
        (stripeBand >= 0.115 && stripeBand <= 0.128) ||
        (stripeBand >= 0.255 && stripeBand <= 0.27) ||
        (stripeBand >= 0.42 && stripeBand <= 0.435)
      ) {
        // Fine knit pinstripes flanking each bar
        luma = 196;
      }

      // Stitched top/bottom selvedge border
      if (isTopBotHem) {
        luma = x % 2 === 0 ? 198 : 216;
      } else if (isEdgePin && Math.abs(u - 0.5) >= 0.085) {
        luma = Math.min(luma, 192);
      }

      // Gentle cylindrical shading across scarf height for tactile knit fullness
      const arch = 1 - Math.pow((v - 0.5) * 1.8, 2) * 0.10;
      const finalLuma = Math.max(162, Math.min(248, (luma + stitch) * arch));
      setWarmGray(buf, width, x, y, finalLuma);
    }
  }

  return buf;
}

/**
 * Rasterizes a subtle matte molded-plastic stadium seat surface (64×64 default).
 * Stays in bright neutral grayscale (196–250) so classic, confetti, pixelated,
 * and away seat color palettes stay vibrant while gaining tactile close-up relief.
 */
export function rasterizeStadiumSeatRGBA(size = CROWD_SEAT_TEX_SIZE): Uint8Array {
  const buf = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const speckle = (pixelNoise(x, y, 4) - 0.5) * 9;
      let luma = 236 + speckle;

      // Subtle vertical ergonomic backrest ribs
      const ribPhase = Math.sin(u * Math.PI * 6);
      luma += ribPhase * 4.5;

      // Gentle perimeter rim shading so adjacent molded chairs read distinctly
      const edgeU = Math.min(u, 1 - u);
      const edgeV = Math.min(v, 1 - v);
      const edgeMin = Math.min(edgeU, edgeV);
      if (edgeMin < 0.09) {
        luma -= (1 - edgeMin / 0.09) * 26;
      }

      // Soft central drain-channel dimple
      if (Math.abs(u - 0.5) < 0.05 && v > 0.42 && v < 0.58) {
        luma -= 16;
      }

      // Very soft diagonal sheen across upper seat pan
      luma += (1 - v) * 6;

      const finalLuma = Math.max(194, Math.min(250, luma));
      setWarmGray(buf, size, x, y, finalLuma);
    }
  }

  return buf;
}

function rgbaToCanvas(rgba: Uint8Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(width, height);
    imgData.data.set(rgba);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

export interface CrowdTextureSet {
  torsoTex: THREE.CanvasTexture;
  headTex: THREE.CanvasTexture;
  scarfTex: THREE.CanvasTexture;
  seatTex: THREE.CanvasTexture;
}

/**
 * Builds all 4 procedural crowd/seat `CanvasTexture` assets configured with
 * color-stable sRGB mipmaps and anisotropic filtering so zooming in or out
 * never darkens or shifts stand colors.
 */
export function createCrowdTextureSet(maxAnisotropy = 4): CrowdTextureSet {
  const aniso = Math.max(1, Math.min(4, maxAnisotropy));

  const torsoCanvas = rgbaToCanvas(
    rasterizeCrowdTorsoRGBA(CROWD_TORSO_TEX_SIZE),
    CROWD_TORSO_TEX_SIZE,
    CROWD_TORSO_TEX_SIZE
  );
  const torsoTex = new THREE.CanvasTexture(torsoCanvas);
  applyColorStableSrgbMipmaps(torsoTex, torsoCanvas);
  torsoTex.wrapS = THREE.ClampToEdgeWrapping;
  torsoTex.wrapT = THREE.ClampToEdgeWrapping;
  torsoTex.anisotropy = aniso;

  const headCanvas = rgbaToCanvas(
    rasterizeCrowdHeadRGBA(CROWD_HEAD_TEX_WIDTH, CROWD_HEAD_TEX_HEIGHT),
    CROWD_HEAD_TEX_WIDTH,
    CROWD_HEAD_TEX_HEIGHT
  );
  const headTex = new THREE.CanvasTexture(headCanvas);
  applyColorStableSrgbMipmaps(headTex, headCanvas);
  headTex.wrapS = THREE.RepeatWrapping;
  headTex.wrapT = THREE.ClampToEdgeWrapping;
  headTex.anisotropy = aniso;

  const scarfCanvas = rgbaToCanvas(
    rasterizeCrowdScarfRGBA(CROWD_SCARF_TEX_WIDTH, CROWD_SCARF_TEX_HEIGHT),
    CROWD_SCARF_TEX_WIDTH,
    CROWD_SCARF_TEX_HEIGHT
  );
  const scarfTex = new THREE.CanvasTexture(scarfCanvas);
  applyColorStableSrgbMipmaps(scarfTex, scarfCanvas);
  scarfTex.wrapS = THREE.ClampToEdgeWrapping;
  scarfTex.wrapT = THREE.ClampToEdgeWrapping;
  scarfTex.anisotropy = aniso;

  const seatCanvas = rgbaToCanvas(
    rasterizeStadiumSeatRGBA(CROWD_SEAT_TEX_SIZE),
    CROWD_SEAT_TEX_SIZE,
    CROWD_SEAT_TEX_SIZE
  );
  const seatTex = new THREE.CanvasTexture(seatCanvas);
  applyColorStableSrgbMipmaps(seatTex, seatCanvas);
  seatTex.wrapS = THREE.RepeatWrapping;
  seatTex.wrapT = THREE.RepeatWrapping;
  seatTex.repeat.set(3.0, 3.0);
  seatTex.anisotropy = aniso;

  return { torsoTex, headTex, scarfTex, seatTex };
}
