/**
 * Architectural Standing-Seam Stadium Roof System
 *
 * Pure geometry specs + procedural HTML5 2D Canvas textures producing realistic,
 * North-Star-inspired football stadium roofs:
 * - Ribbed standing-seam sheet metal bays with subtle per-bay tonal variegation
 * - Pitched cantilevered profile (elevated rear ridge sloping down to front lip)
 * - Raised transverse portal ribs / girders dividing each stand into crisp bays
 * - Thick cantilevered front fascia + dark shadowed underside soffit + outer parapet
 * - Sightline-safe South stand slim profile so the broadcast camera always sees the pitch
 */

export type StadiumRoofFamily = 'box_truss' | 'rounded_bowl' | 'oval_track' | 'small_oval';

export type StadiumRoofSurface = 'white_membrane' | 'aluminium' | 'glass';

export interface StadiumRoofSurfaceSpec {
  surface: StadiumRoofSurface;
  color: string;
  emissive: string;
  emissiveIntensity: number;
  roughness: number;
  metalness: number;
  bumpScale: number;
  transparent: boolean;
  opacity: number;
  soffitColor: string;
  ribColor: string;
  fasciaColor: string;
  ridgeColor: string;
}

export interface StadiumRoofSurfaceInput {
  customRoof?: string;
  roofMaterial?: 'auto' | StadiumRoofSurface;
  clubId?: number;
  clubName?: string;
  roofLandmark?: string;
  isRoundedBowl?: boolean;
  isOvalTrackBowl?: boolean;
  tier?: number;
}

export interface StadiumRoofSpecInput {
  family: StadiumRoofFamily;
  standDepth: number;
  spanLen: number;
  isSouth?: boolean;
  isAmateurGround?: boolean;
}

export interface StadiumRoofSpec {
  /** Depth of roof canopy overhanging the stand (world units) */
  canopyDepth: number;
  /** Structural edge fascia thickness (world units) */
  edgeThickness: number;
  /** Extra height of outer rear ridge above pitch-facing inner lip (creates realistic slope) */
  pitchRise: number;
  /** Number of transverse raised structural bay ribs along span */
  bayCount: number;
  /** Raised height of each structural bay rib seated on the roof deck */
  ribHeight: number;
  /** Width of each transverse bay rib */
  ribWidth: number;
  /** Depth of recessed dark shadow soffit fascia overhanging seats */
  soffitDepth: number;
  /** Height of raised outer rear parapet/spine wall sealing roof to exterior facade */
  ridgeBeamHeight: number;
  /** Texture repeat counts aligned to architectural bays */
  texRepeatU: number;
  texRepeatV: number;
}

function hashRoofString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Deterministically assigns visually distinct roof surfaces (white membrane, brushed
 * aluminium, or translucent architectural glass) based on explicit roof style, landmark,
 * or club identity so venues never all look identical.
 */
export function resolveStadiumRoofSurface(input: StadiumRoofSurfaceInput): StadiumRoofSurface {
  if (
    input.roofMaterial === 'white_membrane' ||
    input.roofMaterial === 'aluminium' ||
    input.roofMaterial === 'glass'
  ) {
    return input.roofMaterial;
  }

  const landmark = input.roofLandmark || '';
  if (
    landmark === 'olympiastadion_cantilever' ||
    landmark === 'london_stadium_halo' ||
    landmark === 'twin_needle_pylons'
  ) {
    return 'glass';
  }

  const nameSeed = input.clubName ? hashRoofString(input.clubName) : 0;
  const seed = Math.abs((input.clubId || 1) * 31 + nameSeed + (input.tier || 1) * 17);
  const custom = input.customRoof || 'auto';

  if (custom === 'cable_tension' || custom === 'arch_crown') {
    return 'glass';
  }
  if (custom === 'floating_ring') {
    return seed % 2 === 0 ? 'glass' : 'white_membrane';
  }
  if (custom === 'truss_canopy') {
    return seed % 2 === 0 ? 'aluminium' : 'white_membrane';
  }

  const bucket = seed % 3;
  if (bucket === 0) return 'white_membrane';
  if (bucket === 1) return 'aluminium';
  return 'glass';
}

export function resolveStadiumRoofSurfaceSpec(surface: StadiumRoofSurface): StadiumRoofSurfaceSpec {
  if (surface === 'glass') {
    return {
      surface: 'glass',
      color: '#DDF2FF',
      emissive: '#38BDF8',
      emissiveIntensity: 0.05,
      roughness: 0.16,
      metalness: 0.22,
      bumpScale: 0.07,
      transparent: true,
      opacity: 0.58,
      soffitColor: '#3B5168',
      ribColor: '#334155',
      fasciaColor: '#475569',
      ridgeColor: '#3B4859',
    };
  }
  if (surface === 'aluminium') {
    return {
      surface: 'aluminium',
      color: '#D6DDE6',
      emissive: '#64748B',
      emissiveIntensity: 0.05,
      roughness: 0.34,
      metalness: 0.62,
      bumpScale: 0.22,
      transparent: false,
      opacity: 1,
      soffitColor: '#2D3748',
      ribColor: '#526071',
      fasciaColor: '#6E7B8B',
      ridgeColor: '#5C6978',
    };
  }
  // white_membrane (bright matte architectural PTFE / painted white canopy)
  return {
    surface: 'white_membrane',
    color: '#FFFFFF',
    emissive: '#F8F7F2',
    emissiveIntensity: 0.12,
    roughness: 0.78,
    metalness: 0.02,
    bumpScale: 0.07,
    transparent: false,
    opacity: 1,
    soffitColor: '#475569',
    ribColor: '#94A3B8',
    fasciaColor: '#D8D6CE',
    ridgeColor: '#E5E3DC',
  };
}

export function resolveStadiumRoofSurfaceTint(
  surface: StadiumRoofSurface,
  mode: 'day' | 'dusk' | 'night'
): { color: string; emissive: string; emissiveIntensity: number } {
  const base = resolveStadiumRoofSurfaceSpec(surface);
  if (surface === 'glass') {
    if (mode === 'dusk') return { color: '#F2D7CE', emissive: '#60A5FA', emissiveIntensity: 0.12 };
    if (mode === 'night') return { color: '#9CC8EB', emissive: '#38BDF8', emissiveIntensity: 0.22 };
    return { color: base.color, emissive: base.emissive, emissiveIntensity: base.emissiveIntensity };
  }
  if (surface === 'aluminium') {
    if (mode === 'dusk') return { color: '#D8C9BE', emissive: '#4A382C', emissiveIntensity: 0.07 };
    if (mode === 'night') return { color: '#91A3B8', emissive: '#1E293B', emissiveIntensity: 0.12 };
    return { color: base.color, emissive: base.emissive, emissiveIntensity: base.emissiveIntensity };
  }
  if (mode === 'dusk') return { color: '#F7E7D8', emissive: '#3B281B', emissiveIntensity: 0.08 };
  if (mode === 'night') return { color: '#C5D2DF', emissive: '#1B2735', emissiveIntensity: 0.15 };
  return { color: base.color, emissive: base.emissive, emissiveIntensity: base.emissiveIntensity };
}

/**
 * Computes consistent, tier- and sightline-safe architectural roof dimensions.
 */
export function computeStandingSeamRoofSpec(input: StadiumRoofSpecInput): StadiumRoofSpec {
  const depth = Math.max(1.2, input.standDepth || 5.5);
  const span = Math.max(4, input.spanLen || 16);

  let depthFrac = 0.98;
  let minDepth = 2.9;
  let maxDepth = 22.0;
  let pitchRise = 0.62;
  let edgeThickness = 0.38;
  let ridgeBeamHeight = 0.32;

  if (input.family === 'box_truss') {
    depthFrac = input.isAmateurGround ? 0.9 : 0.98;
    minDepth = input.isAmateurGround ? 2.5 : 3.5;
    maxDepth = 22.0;
    pitchRise = 0.72;
    edgeThickness = 0.42;
    ridgeBeamHeight = 0.34;
  } else if (input.family === 'rounded_bowl') {
    depthFrac = 0.98;
    minDepth = 3.3;
    maxDepth = 22.0;
    pitchRise = 0.62;
    edgeThickness = 0.38;
    ridgeBeamHeight = 0.3;
  } else if (input.family === 'oval_track') {
    depthFrac = 0.98;
    minDepth = 3.2;
    maxDepth = 22.0;
    pitchRise = 0.58;
    edgeThickness = 0.36;
    ridgeBeamHeight = 0.28;
  } else {
    // small_oval
    depthFrac = 0.94;
    minDepth = 2.5;
    maxDepth = 8.5;
    pitchRise = 0.46;
    edgeThickness = 0.32;
    ridgeBeamHeight = 0.24;
  }

  const canopyDepth = Math.max(minDepth, Math.min(maxDepth, depth * depthFrac));
  const baySpacing = input.family === 'box_truss' ? 2.45 : 2.85;
  const bayCount = Math.max(6, Math.min(22, Math.round(span / baySpacing)));

  return {
    canopyDepth,
    edgeThickness,
    pitchRise,
    bayCount,
    ribHeight: 0.16,
    ribWidth: 0.16,
    soffitDepth: 0.4,
    ridgeBeamHeight,
    texRepeatU: Math.max(1, Math.round(bayCount / 4)),
    texRepeatV: 1,
  };
}

/** Deterministic PRNG for repeatable architectural bay toning */
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Generates paired procedural 2D canvases tailored to the resolved roof surface:
 * - white_membrane: bright matte PTFE tensioned fabric panels with clean light seams
 * - aluminium: brushed cool silver-slate standing-seam corrugated sheet metal
 * - glass: sky-tinted translucent glazing panes with crisp dark steel mullion framing
 * Returns null in headless Node environments without document.createElement.
 */
export function createStandingSeamRoofCanvases(
  seed = 1,
  surface: StadiumRoofSurface = 'aluminium'
): {
  albedo: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  soffit: HTMLCanvasElement;
} | null {
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 256;

  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const ctx = albedo.getContext('2d');
  if (!ctx) return null;

  const bump = document.createElement('canvas');
  bump.width = w;
  bump.height = h;
  const bCtx = bump.getContext('2d');
  if (!bCtx) return null;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const soffit = document.createElement('canvas');
  soffit.width = 256;
  soffit.height = 128;
  const sCtx = soffit.getContext('2d');
  if (!sCtx) return null;

  const bayCols = 4;
  const bayW = w / bayCols;

  if (surface === 'glass') {
    // Translucent architectural sky-tinted glazing with dark-steel mullions
    const glassGrad = ctx.createLinearGradient(0, 0, w * 0.4, h);
    glassGrad.addColorStop(0, '#9AD0F5');
    glassGrad.addColorStop(0.45, '#C8EAFF');
    glassGrad.addColorStop(0.75, '#89C2EC');
    glassGrad.addColorStop(1, '#6FAFD9');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle diagonal skylight sheen bands across glazed panes
    for (let s = -1; s < 5; s++) {
      const sx = s * 140 + (seededUnit(seed + s) - 0.5) * 20;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 48, 0);
      ctx.lineTo(sx - 24, h);
      ctx.lineTo(sx - 72, h);
      ctx.closePath();
      ctx.fill();
    }

    // Sub-pane mullions & transoms
    const cols = 8;
    const rows = 4;
    for (let c = 0; c < cols; c++) {
      const x = c * (w / cols);
      const isMajor = c % 2 === 0;
      ctx.fillStyle = isMajor ? 'rgba(30,41,59,0.88)' : 'rgba(51,65,85,0.68)';
      ctx.fillRect(x, 0, isMajor ? 5 : 2.5, h);
      ctx.fillStyle = 'rgba(224,242,254,0.42)';
      ctx.fillRect(x + (isMajor ? 5 : 2.5), 0, 1.5, h);

      bCtx.fillStyle = '#D6D6D6';
      bCtx.fillRect(x, 0, isMajor ? 5 : 2.5, h);
    }
    for (let r = 0; r <= rows; r++) {
      const y = Math.min(h - 3, Math.round(r * (h / rows)));
      ctx.fillStyle = 'rgba(30,41,59,0.78)';
      ctx.fillRect(0, y, w, 3.5);
      bCtx.fillStyle = '#D0D0D0';
      bCtx.fillRect(0, y, w, 3.5);
    }

    // Crisp glazed soffit grid
    sCtx.fillStyle = '#607E99';
    sCtx.fillRect(0, 0, 256, 128);
    for (let b = 0; b < 4; b++) {
      sCtx.fillStyle = '#1E293B';
      sCtx.fillRect(b * 64, 0, 5, 128);
      for (let p = 1; p < 4; p++) {
        sCtx.fillRect(b * 64, p * 32, 64, 3);
      }
    }
    return { albedo, bump, soffit };
  }

  if (surface === 'white_membrane') {
    // Crisp bright matte PTFE architectural white canopy with clean stitched panels
    const whiteGrad = ctx.createLinearGradient(0, 0, 0, h);
    whiteGrad.addColorStop(0, '#FCFBF8');
    whiteGrad.addColorStop(0.55, '#F4F3EE');
    whiteGrad.addColorStop(1, '#E6E4DD');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    for (let b = 0; b < bayCols; b++) {
      const bx = b * bayW;
      const toneDelta = (seededUnit(seed * 11 + b) - 0.5) * 10;
      ctx.fillStyle =
        toneDelta >= 0
          ? `rgba(255,255,255,${(toneDelta / 90).toFixed(3)})`
          : `rgba(148,163,184,${(Math.abs(toneDelta) / 140).toFixed(3)})`;
      ctx.fillRect(bx, 0, bayW, h);

      // Gentle tensioned pillow highlight down bay center
      const pillowGrad = ctx.createLinearGradient(bx, 0, bx + bayW, 0);
      pillowGrad.addColorStop(0, 'rgba(148,163,184,0.18)');
      pillowGrad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      pillowGrad.addColorStop(1, 'rgba(148,163,184,0.18)');
      ctx.fillStyle = pillowGrad;
      ctx.fillRect(bx, 0, bayW, h);

      // Clean thin welded panel seam (light grey — distinctly NOT dark corrugated steel)
      ctx.fillStyle = 'rgba(148,163,184,0.46)';
      ctx.fillRect(bx, 0, 2.5, h);
      bCtx.fillStyle = '#A8A8A8';
      bCtx.fillRect(bx, 0, 3, h);
    }

    // Subtle transverse tension cables
    for (const frac of [0.33, 0.67]) {
      const py = Math.round(h * frac);
      ctx.fillStyle = 'rgba(148,163,184,0.28)';
      ctx.fillRect(0, py, w, 1.5);
      bCtx.fillStyle = '#999999';
      bCtx.fillRect(0, py, w, 2);
    }

    ctx.fillStyle = 'rgba(203,213,225,0.35)';
    ctx.fillRect(0, h - 7, w, 7);

    // Bright pale-grey underside soffit reflecting pitch light
    sCtx.fillStyle = '#64748B';
    sCtx.fillRect(0, 0, 256, 128);
    for (let b = 0; b < 4; b++) {
      const bx = b * 64;
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(bx, 0, 4, 128);
      sCtx.fillStyle = '#94A3B8';
      sCtx.fillRect(bx + 4, 0, 2, 128);
    }
    return { albedo, bump, soffit };
  }

  // Default: 'aluminium' — cool brushed metallic standing-seam corrugated sheet metal
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#CBD5E1');
  baseGrad.addColorStop(0.45, '#B2BECB');
  baseGrad.addColorStop(0.84, '#94A3B8');
  baseGrad.addColorStop(1, '#7D8B9D');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  for (let b = 0; b < bayCols; b++) {
    const bx = b * bayW;
    const toneDelta = (seededUnit(seed * 13 + b) - 0.5) * 28;
    ctx.fillStyle =
      toneDelta >= 0
        ? `rgba(241,245,249,${(toneDelta / 100).toFixed(3)})`
        : `rgba(30,41,59,${(Math.abs(toneDelta) / 115).toFixed(3)})`;
    ctx.fillRect(bx, 0, bayW, h);

    // High-contrast corrugated aluminium flutes
    const subRibs = 12;
    const ribStep = bayW / subRibs;
    for (let r = 0; r < subRibs; r++) {
      const rx = bx + r * ribStep;
      ctx.fillStyle = 'rgba(248,250,252,0.34)';
      ctx.fillRect(rx, 0, 2, h);
      ctx.fillStyle = 'rgba(30,41,59,0.28)';
      ctx.fillRect(rx + 2, 0, 2, h);

      bCtx.fillStyle = '#C8C8C8';
      bCtx.fillRect(rx, 0, 2, h);
      bCtx.fillStyle = '#4A4A4A';
      bCtx.fillRect(rx + 2, 0, 2, h);
    }

    // Bold dark standing-seam portal rib joint dividing bays
    ctx.fillStyle = 'rgba(30,41,59,0.68)';
    ctx.fillRect(bx, 0, 4.5, h);
    ctx.fillStyle = 'rgba(241,245,249,0.65)';
    ctx.fillRect(bx + 4.5, 0, 2, h);

    bCtx.fillStyle = '#F5F5F5';
    bCtx.fillRect(bx + 1.5, 0, 4.5, h);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(bx, 0, 1.5, h);
  }

  // Horizontal transverse purlin overlap seams
  for (const frac of [0.24, 0.5, 0.76]) {
    const py = Math.round(h * frac);
    ctx.fillStyle = 'rgba(30,41,59,0.44)';
    ctx.fillRect(0, py, w, 3);
    ctx.fillStyle = 'rgba(241,245,249,0.48)';
    ctx.fillRect(0, py + 3, w, 1.5);

    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, py, w, 3);
    bCtx.fillStyle = '#D4D4D4';
    bCtx.fillRect(0, py + 3, w, 1.5);
  }

  // Crisp metallic ridge highlight & darker front gutter line
  ctx.fillStyle = 'rgba(241,245,249,0.58)';
  ctx.fillRect(0, 0, w, 6);
  ctx.fillStyle = 'rgba(30,41,59,0.52)';
  ctx.fillRect(0, h - 10, w, 10);

  // Fine directional brushed-aluminium streaks
  for (let i = 0; i < 620; i++) {
    const gx = seededUnit(seed + i * 3.1) * w;
    const gy = seededUnit(seed + i * 7.3) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(248,250,252,0.12)' : 'rgba(30,41,59,0.09)';
    ctx.fillRect(gx, gy, 1, 7);
  }

  // Dark slate underside soffit
  sCtx.fillStyle = '#2D3748';
  sCtx.fillRect(0, 0, 256, 128);
  for (let b = 0; b < 4; b++) {
    const bx = b * 64;
    sCtx.fillStyle = '#141B24';
    sCtx.fillRect(bx, 0, 6, 128);
    sCtx.fillStyle = '#4A5568';
    sCtx.fillRect(bx + 6, 0, 3, 128);
    for (let p = 1; p < 4; p++) {
      sCtx.fillStyle = 'rgba(15,23,42,0.6)';
      sCtx.fillRect(bx, p * 32, 64, 3);
    }
  }

  return { albedo, bump, soffit };
}

export type ScoreboardPlacementFamily = 'box_truss' | 'rounded_bowl' | 'oval_track' | 'small_oval';

export interface ScoreboardPlacementInput {
  boardType: 'auto' | 'classic_corner' | 'dual_jumbotron' | 'center_halo' | 'retro_clock' | 'ribbon_wall';
  family: ScoreboardPlacementFamily;
  hasRoof: boolean;
  standHeight: number;
  standDepth: number;
  standInnerZ: number;
  straightHalfX: number;
  ovalInnerRx?: number;
  ovalInnerRz?: number;
  isAmateurGround?: boolean;
  isGeordieAsym?: boolean;
  hasArchCrown?: boolean;
  spanLen: number;
}

export type ScoreboardMountMode = 'open_air_ridge' | 'under_roof_fascia' | 'center_suspended';

export interface ScoreboardPlacementSpec {
  /** Mounting strategy: atop outer ridge on open-air stands, hung under inner roof lip when roofed, or suspended midfield. */
  mountMode: ScoreboardMountMode;
  /** Top elevation of the North rear roof ridge (or open-air crown wall top). */
  northRidgeTopY: number;
  /** Positive magnitude of the North rear outer edge Z coordinate (placed at -northRidgeOuterZ). */
  northRidgeOuterZ: number;
  /** Underside elevation of the North roof inner pitch-facing fascia lip (when roofed). */
  northInnerLipY: number;
  /** Positive magnitude of the North roof inner pitch-facing lip Z coordinate (placed at -northInnerLipZ). */
  northInnerLipZ: number;
  /** Center Y position for frame-mounted scoreboards (and roof-hung retro_clock), or base Y for open-air retro_clock. */
  y: number;
  /** Center Z position for North scoreboards (negative Z), or 0 for center_halo. */
  z: number;
  /** Horizontal X offset (or half-spacing for dual_jumbotron). */
  xOffset: number;
  /** Screen height (or gantry total height for roof-hung retro_clock; 0 for open-air retro_clock). */
  screenH: number;
  /** Screen width (or gantry width for roof-hung retro_clock; 0 for open-air retro_clock). */
  screenW: number;
  /** Downward support leg length on open-air stands (0 when hung from roof). */
  legLen: number;
  /** Upward steel drop-hanger length bolted into the inner roof fascia beam (0 on open-air stands). */
  hangerLen: number;
  /** Gentle downward screen pitch (radians) for roof-hung boards so every spectator has an optimal sightline. */
  tiltDownRad: number;
  /** Whether retro_clock should render deep masonry piers descending below its plinth (only on open-air stands). */
  showDeepSubPiers: boolean;
  /** Safe yaw angle clamp (radians) keeping angled corner boards cleanly aligned with their stand edge. */
  maxYawRad: number;
  /** Anchor Y coordinate on roof ridge for center_halo suspension cables. */
  cableAnchorY: number;
}

/**
 * Computes realistic, sightline-authentic placement for every scoreboard style across all
 * stadium roof families (box truss, rounded bowl, oval track, small oval) and open-air stands.
 *
 * - Open-air stands (`hasRoof === false`): mount cleanly atop the North stand crown ridge.
 * - Roofed stands (`hasRoof === true`): NEVER mount above the outer roof where spectators inside
 *   could not see the board; suspend directly underneath the North roof's pitch-facing inner lip
 *   so every spectator inside the bowl has an unobstructed view.
 */
export function computeScoreboardPlacement(
  input: ScoreboardPlacementInput
): ScoreboardPlacementSpec {
  const roofSpec = computeStandingSeamRoofSpec({
    family: input.family,
    standDepth: input.standDepth,
    spanLen: input.spanLen,
    isSouth: false,
    isAmateurGround: input.isAmateurGround,
  });

  // Matches the exact North stand outer roof edge, inner pitch-facing lip, and top ridge elevation in stadiumWebGLBuilder.ts
  const asymOffset = input.hasRoof && input.isGeordieAsym ? 2.1 : 0;
  let northRidgeOuterZ: number;
  let northRidgeTopY: number;
  let northInnerLipZ: number;
  let northInnerLipY: number;
  let ovalLipRx = 0;

  if (input.family === 'box_truss') {
    northRidgeOuterZ = input.standInnerZ + input.standDepth + 0.72;
    northRidgeTopY = input.hasRoof
      ? input.standHeight + 1.45 + asymOffset + 0.62 + roofSpec.pitchRise + roofSpec.ridgeBeamHeight * 0.45
      : input.standHeight + 0.12;
    // buildOpenTrussStandRoof places group at northRoofY - 0.2 (= standHeight + 1.45) with bottom chord at local y = 0
    northInnerLipZ = Math.max(input.standInnerZ + 0.12, northRidgeOuterZ - roofSpec.canopyDepth + 0.12);
    northInnerLipY = input.standHeight + 1.45 + asymOffset - 0.05;
  } else if (input.family === 'rounded_bowl') {
    northRidgeOuterZ = input.standInnerZ + input.standDepth + 0.95;
    northRidgeTopY = input.hasRoof
      ? input.standHeight + 1.65 + asymOffset + roofSpec.pitchRise + 0.38
      : input.standHeight + 0.12;
    // buildRimCanopy places group at northRoofY (= standHeight + 1.65) with inner fascia trim bottom at -edgeThickness*0.45 - 0.14
    northInnerLipZ = Math.max(input.standInnerZ + 0.12, northRidgeOuterZ - roofSpec.canopyDepth + 0.1);
    northInnerLipY = input.standHeight + 1.65 + asymOffset - roofSpec.edgeThickness * 0.45 - 0.12;
  } else if (input.family === 'oval_track') {
    const outD = input.standDepth + 1.15;
    const inD = Math.max(0.35, outD - roofSpec.canopyDepth);
    northRidgeOuterZ = (input.ovalInnerRz ?? input.standInnerZ) + outD;
    northRidgeTopY = input.hasRoof
      ? input.standHeight + 1.66 + asymOffset + 0.18
      : input.standHeight + 0.14;
    northInnerLipZ = (input.ovalInnerRz ?? input.standInnerZ) + inD + 0.12;
    northInnerLipY = input.standHeight + 1.65 + asymOffset - roofSpec.edgeThickness * 0.48;
    ovalLipRx = (input.ovalInnerRx ?? Math.max(18, input.straightHalfX)) + inD + 0.12;
  } else {
    // small_oval
    const outD = input.standDepth + 1.17;
    const inD = Math.max(0.32, outD - roofSpec.canopyDepth);
    northRidgeOuterZ = (input.ovalInnerRz ?? input.standInnerZ) + input.standDepth + 0.45;
    northRidgeTopY = input.hasRoof
      ? input.standHeight + 1.46 + asymOffset + 0.16
      : input.standHeight + 0.12;
    northInnerLipZ = (input.ovalInnerRz ?? input.standInnerZ) + inD + 0.12;
    northInnerLipY = input.standHeight + 1.42 + asymOffset - roofSpec.edgeThickness * 0.48;
    ovalLipRx = (input.ovalInnerRx ?? Math.max(14, input.straightHalfX)) + inD + 0.12;
  }

  // Keep roof-hung boards tucked cleanly beneath the elliptical lip on oval bowls at any X offset
  const evalUnderRoofZ = (xOff: number, extraInset = 0): number => {
    if (ovalLipRx > 0 && xOff > 0) {
      const ratio = Math.min(0.68, xOff / ovalLipRx);
      const curvedLipZ = northInnerLipZ * Math.sqrt(Math.max(0.35, 1 - ratio * ratio));
      return -(curvedLipZ + extraInset);
    }
    return -(northInnerLipZ + extraInset);
  };

  const openAirBaseZ = -(northRidgeOuterZ - 0.35);

  if (input.boardType === 'center_halo') {
    const screenH = 2.65;
    const screenW = 5.0;
    // Hang the midfield cube suspended inside the upper bowl clearance:
    // bottom clears >= 6.1m above pitch (y=0) while staying grounded below the roof-rim anchor masts
    const targetSuspendedY = Math.max(7.65, northRidgeTopY - 0.65);
    const cubeY = input.hasArchCrown ? targetSuspendedY + 0.35 : targetSuspendedY;
    return {
      mountMode: 'center_suspended',
      northRidgeTopY,
      northRidgeOuterZ,
      northInnerLipY,
      northInnerLipZ,
      y: cubeY,
      z: 0,
      xOffset: 0,
      screenH,
      screenW,
      legLen: 0,
      hangerLen: 0,
      tiltDownRad: 0,
      showDeepSubPiers: false,
      maxYawRad: 0,
      // Roof-rim anchor deck reference; suspension masts rise from roof deck above cube top
      cableAnchorY: Math.max(northRidgeTopY + 1.85, cubeY + screenH * 0.5 + 1.65),
    };
  }

  if (input.boardType === 'dual_jumbotron') {
    if (input.hasRoof) {
      const screenW = input.isAmateurGround ? 3.8 : 4.6;
      const screenH = input.isAmateurGround ? 1.45 : 1.9;
      const frameHalfH = (screenH + 0.36) * 0.5;
      const hangerLen = input.isAmateurGround ? 0.2 : 0.24;
      const maxOvalX = ovalLipRx > 0 ? ovalLipRx * 0.44 : Infinity;
      const xOffset = Math.min(
        maxOvalX,
        input.isAmateurGround
          ? Math.max(4.0, Math.min(input.straightHalfX * 0.58, 5.4))
          : Math.min(input.straightHalfX * 0.62, 8.8)
      );
      return {
        mountMode: 'under_roof_fascia',
        northRidgeTopY,
        northRidgeOuterZ,
        northInnerLipY,
        northInnerLipZ,
        y: northInnerLipY - hangerLen - frameHalfH,
        z: evalUnderRoofZ(xOffset, ovalLipRx > 0 ? 0.18 : 0.02),
        xOffset,
        screenH,
        screenW,
        legLen: 0,
        hangerLen,
        tiltDownRad: 0.12,
        showDeepSubPiers: false,
        maxYawRad: 0.18,
        cableAnchorY: northRidgeTopY + 0.25,
      };
    }

    const screenW = input.isAmateurGround ? 4.4 : 5.4;
    const screenH = input.isAmateurGround ? 2.15 : 2.65;
    const frameHalfH = (screenH + 0.36) * 0.5;
    const legLen = 1.05;
    const xOffset = input.isAmateurGround
      ? Math.max(4.6, Math.min(input.straightHalfX * 0.65, 6.2))
      : Math.min(input.straightHalfX * 0.72, 10.6);
    return {
      mountMode: 'open_air_ridge',
      northRidgeTopY,
      northRidgeOuterZ,
      northInnerLipY,
      northInnerLipZ,
      y: northRidgeTopY + legLen + frameHalfH,
      z: openAirBaseZ,
      xOffset,
      screenH,
      screenW,
      legLen,
      hangerLen: 0,
      tiltDownRad: 0,
      showDeepSubPiers: false,
      maxYawRad: 0.36,
      cableAnchorY: northRidgeTopY + 0.25,
    };
  }

  if (input.boardType === 'ribbon_wall') {
    if (input.hasRoof) {
      const screenW = input.isAmateurGround
        ? Math.min(8.4, Math.max(6.2, input.straightHalfX * 0.88))
        : Math.min(11.4, Math.max(7.6, input.straightHalfX * 1.02));
      const screenH = input.isAmateurGround ? 1.35 : 1.7;
      const frameHalfH = (screenH + 0.36) * 0.5;
      const hangerLen = 0.2;
      return {
        mountMode: 'under_roof_fascia',
        northRidgeTopY,
        northRidgeOuterZ,
        northInnerLipY,
        northInnerLipZ,
        y: northInnerLipY - hangerLen - frameHalfH,
        z: evalUnderRoofZ(0, ovalLipRx > 0 ? 0.24 : 0.02),
        xOffset: 0,
        screenH,
        screenW,
        legLen: 0,
        hangerLen,
        tiltDownRad: 0.1,
        showDeepSubPiers: false,
        maxYawRad: 0,
        cableAnchorY: northRidgeTopY + 0.25,
      };
    }

    const screenW = Math.min(13.2, Math.max(8.8, input.straightHalfX * 1.15));
    const screenH = 2.85;
    const frameHalfH = (screenH + 0.36) * 0.5;
    const legLen = 0.95;
    return {
      mountMode: 'open_air_ridge',
      northRidgeTopY,
      northRidgeOuterZ,
      northInnerLipY,
      northInnerLipZ,
      y: northRidgeTopY + legLen + frameHalfH,
      z: -(northRidgeOuterZ - 0.32),
      xOffset: 0,
      screenH,
      screenW,
      legLen,
      hangerLen: 0,
      tiltDownRad: 0,
      showDeepSubPiers: false,
      maxYawRad: 0,
      cableAnchorY: northRidgeTopY + 0.25,
    };
  }

  if (input.boardType === 'retro_clock') {
    if (input.hasRoof) {
      // Compact Heritage Clock-End Gantry suspended cleanly beneath the North roof inner fascia lip
      const gantryH = input.isAmateurGround ? 1.52 : 2.04;
      const gantryW = input.isAmateurGround ? 4.6 : 6.1;
      const hangerLen = 0.22;
      return {
        mountMode: 'under_roof_fascia',
        northRidgeTopY,
        northRidgeOuterZ,
        northInnerLipY,
        northInnerLipZ,
        y: northInnerLipY - hangerLen - gantryH * 0.5,
        z: evalUnderRoofZ(0, ovalLipRx > 0 ? 0.24 : 0.04),
        xOffset: 0,
        screenH: gantryH,
        screenW: gantryW,
        legLen: 0,
        hangerLen,
        tiltDownRad: 0.08,
        showDeepSubPiers: false,
        maxYawRad: 0,
        cableAnchorY: northRidgeTopY + 0.25,
      };
    }

    return {
      mountMode: 'open_air_ridge',
      northRidgeTopY,
      northRidgeOuterZ,
      northInnerLipY,
      northInnerLipZ,
      y: input.standHeight + 0.06,
      z: -(northRidgeOuterZ - 0.45),
      xOffset: 0,
      screenH: 0,
      screenW: 0,
      legLen: 0,
      hangerLen: 0,
      tiltDownRad: 0,
      showDeepSubPiers: true,
      maxYawRad: 0,
      cableAnchorY: northRidgeTopY + 0.25,
    };
  }

  // Default / 'auto' / 'classic_corner'
  if (input.hasRoof) {
    const screenW = input.isAmateurGround ? 3.8 : 4.6;
    const screenH = input.isAmateurGround ? 1.45 : 1.9;
    const frameHalfH = (screenH + 0.36) * 0.5;
    const hangerLen = input.isAmateurGround ? 0.2 : 0.24;
    const maxOvalX = ovalLipRx > 0 ? ovalLipRx * 0.44 : Infinity;
    const xOffset = Math.min(
      maxOvalX,
      input.isAmateurGround ? 4.0 : Math.min(input.straightHalfX * 0.58, 8.2)
    );
    return {
      mountMode: 'under_roof_fascia',
      northRidgeTopY,
      northRidgeOuterZ,
      northInnerLipY,
      northInnerLipZ,
      y: northInnerLipY - hangerLen - frameHalfH,
      z: evalUnderRoofZ(xOffset, ovalLipRx > 0 ? 0.18 : 0.02),
      xOffset,
      screenH,
      screenW,
      legLen: 0,
      hangerLen,
      tiltDownRad: 0.12,
      showDeepSubPiers: false,
      maxYawRad: 0.18,
      cableAnchorY: northRidgeTopY + 0.25,
    };
  }

  const screenW = input.isAmateurGround ? 4.4 : 5.2;
  const screenH = input.isAmateurGround ? 2.15 : 2.5;
  const frameHalfH = (screenH + 0.36) * 0.5;
  const legLen = 1.05;
  const xOffset = input.isAmateurGround ? 4.6 : Math.min(input.straightHalfX * 0.68, 9.6);
  return {
    mountMode: 'open_air_ridge',
    northRidgeTopY,
    northRidgeOuterZ,
    northInnerLipY,
    northInnerLipZ,
    y: northRidgeTopY + legLen + frameHalfH,
    z: openAirBaseZ,
    xOffset,
    screenH,
    screenW,
    legLen,
    hangerLen: 0,
    tiltDownRad: 0,
    showDeepSubPiers: false,
    maxYawRad: 0.38,
    cableAnchorY: northRidgeTopY + 0.25,
  };
}

/**
 * Only the iconic Olympiastadion Berlin on Auto roof retains the historic open
 * Marathon Gate cutout on the East/+X end. Generic "Olympic Bowl" remodels and
 * any explicit user-chosen roof style always wrap a complete unbroken 360° ring.
 */
export function shouldCutOlympiaMarathonGate(params: {
  roofLandmark?: string;
  userExplicitRoof: boolean;
  iconicStadiumId?: string;
}): boolean {
  return (
    params.roofLandmark === 'olympiastadion_cantilever' &&
    !params.userExplicitRoof &&
    params.iconicStadiumId === 'olympiastadion_berlin'
  );
}
export const GLASS_ROOF_RENDER_ORDER = 22;

export interface StadiumRoofRenderConfig {
  /** Explicit Three.js renderOrder so translucent glass always composites OVER interior people sprites (renderOrder <= 10). */
  renderOrder: number;
  /** Skip redundant underside soffit plane on translucent glass roofs to prevent double-layered interior shading artifacts. */
  skipSoffit: boolean;
  /** Enable polygon offset on roof decks/soffits to eliminate coplanar z-fighting flickering during camera orbit. */
  polygonOffset: boolean;
  polygonOffsetFactor: number;
  polygonOffsetUnits: number;
}

export function resolveStadiumRoofRenderConfig(
  surface: StadiumRoofSurface
): StadiumRoofRenderConfig {
  if (surface === 'glass') {
    return {
      renderOrder: GLASS_ROOF_RENDER_ORDER,
      skipSoffit: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    };
  }
  return {
    renderOrder: 0,
    skipSoffit: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  };
}

export interface EmptyBowlVenueState {
  showMower: boolean;
  showCrewSprites: boolean;
  showMatchdayBroadcast: boolean;
  showUprightGoals: boolean;
  showFoldedGoals: boolean;
  scoreboardPoweredOff: boolean;
}

/**
 * Pure contract for the non-matchday Venue tab empty-bowl state:
 * Only the lawn mower is active on the pitch; no people/crew/broadcast staff are present,
 * goals are folded down, and the stadium scoreboard is powered off.
 */
export function resolveEmptyBowlVenueState(emptyBowl: boolean): EmptyBowlVenueState {
  if (emptyBowl) {
    return {
      showMower: true,
      showCrewSprites: false,
      showMatchdayBroadcast: false,
      showUprightGoals: false,
      showFoldedGoals: true,
      scoreboardPoweredOff: true,
    };
  }
  return {
    showMower: false,
    showCrewSprites: true,
    showMatchdayBroadcast: true,
    showUprightGoals: true,
    showFoldedGoals: false,
    scoreboardPoweredOff: false,
  };
}
