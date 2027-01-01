/**
 * Pure deterministic 3D seat-bowl & GPU-instanced crowd kinematics engine
 * for Football Manager Sim's real-time WebGL2 Three.js stadium.
 *
 * Pre-allocates flat TypedArrays once per stadium geometry so 2,000+ animated fans,
 * seats, heads, and raised club scarves render in just 4 GPU InstancedMesh draw calls
 * with zero per-frame allocations and zero scene teardown when attendance or opponents change.
 */

import { SeatOccupancyProfile, StadiumArchitectureProfile } from './liveSimVisualEngine';
import type { RareStadiumEventType } from '../types';
import {
  type AwayCurvaCulture,
  type AwayCurvaProfile,
  type AwayCurvaProfileInput,
  type AwayCurvaSizeTier,
  type AwaySectionGeometryScale,
  type ClubCurvaCategory,
  type ClubCurvaScaleContext,
  type ClubCurvaScaleProfile,
  computeAwayCurvaProfile,
  computeAwaySectionGeometryScale,
  computeUltrasAllocationScaleMultiplier,
  getStadiumFanAllocationPolicy,
  isNorthAmericaDispersedCrowdCountry,
  resolveAwayCurvaCulture,
  resolveClubCurvaScaleProfile,
} from './clubCurvaScale';

export {
  type AwayCurvaCulture,
  type AwayCurvaProfile,
  type AwayCurvaProfileInput,
  type AwayCurvaSizeTier,
  type AwaySectionGeometryScale,
  type ClubCurvaCategory,
  type ClubCurvaScaleContext,
  type ClubCurvaScaleProfile,
  computeAwayCurvaProfile,
  computeAwaySectionGeometryScale,
  computeUltrasAllocationScaleMultiplier,
  isNorthAmericaDispersedCrowdCountry,
  resolveAwayCurvaCulture,
  resolveClubCurvaScaleProfile,
};

/**
 * Calibrated 3D scale constants guaranteeing seated spectators in the stands
 * are strictly smaller than standing 11v11 football athletes on the pitch
 * across every dimension (height, torso width/height, and head radius).
 */
export const PLAYER_3D_METRICS = {
  totalHeight: 1.24,
  legWidth: 0.115,
  legHeight: 0.30,
  legDepth: 0.125,
  shortsWidth: 0.35,
  shortsHeight: 0.22,
  shortsDepth: 0.24,
  torsoWidth: 0.42,
  torsoHeight: 0.44,
  torsoDepth: 0.26,
  armWidth: 0.11,
  armHeight: 0.36,
  armDepth: 0.11,
  headRadius: 0.168,
  shadowRadius: 0.38,
} as const;

export const FAN_3D_METRICS = {
  seatWidth: 0.44,
  seatHeight: 0.24,
  seatDepth: 0.42,
  torsoWidth: 0.23,
  torsoHeight: 0.30,
  torsoDepth: 0.16,
  headRadius: 0.10,
  scarfWidth: 0.42,
  scarfHeight: 0.11,
  scarfDepth: 0.04,
  seatOffsetY: 0.03,
  torsoOffsetY: 0.16,
  headOffsetY: 0.38,
  scarfOffsetY: 0.50,
  seatedHeight: 0.48, // headOffsetY + headRadius
} as const;

export const PLAYER_TUNNEL_CLEARANCE = {
  halfWidthX: 1.75,
  maxRowIndex: 2,
} as const;

export const enum CrowdSection {
  HomeCurva = 0,
  AwayEnd = 1,
  NorthMain = 2,
  SouthMain = 3,
  CornerHome = 4,
  CornerAway = 5,
}

export type ArenaMediaLevel = 'local' | 'tier3' | 'tier2' | 'tier1';

/**
 * Resolves 3D broadcast & press media presence from the club's league tier.
 * Tier 3 unlocks elevated camera stand platforms, compact press box, pitchside rigs & photographers.
 * Tier 2 upgrades to national TV press box, full camera stands, more crews & OB satellite truck.
 * Tier 1 adds overhead 4-cable Spidercam, dual goal-end camera cranes, studio desk & full OB compound.
 */
export function resolveArenaMediaLevel(clubTier?: number): ArenaMediaLevel {
  const t = Number(clubTier ?? 4);
  if (t <= 1) return 'tier1';
  if (t === 2) return 'tier2';
  if (t === 3) return 'tier3';
  return 'local';
}

export const OVAL_RADIAL_AISLE_COUNT = 16;

/**
 * Single-source-of-truth radial staircase angles for elliptical/oval stadium bowls.
 * Seats leave a crisp wedge gap centered on each angle and 3D concrete stairs render directly inside it.
 */
export function getOvalRadialAisleAngles(dims: Pick<StadiumDimensions3D, 'isSmallOvalVenue' | 'hasHomeEndStand'>): number[] {
  const smallArcStart = dims.hasHomeEndStand ? 0.78 * Math.PI : 1.22 * Math.PI;
  const smallArcEnd = 1.78 * Math.PI;
  const angles: number[] = [];
  for (let i = 0; i < OVAL_RADIAL_AISLE_COUNT; i++) {
    const theta = ((i + 0.5) / OVAL_RADIAL_AISLE_COUNT) * Math.PI * 2;
    if (dims.isSmallOvalVenue) {
      if (theta < smallArcStart + 0.06 || theta > smallArcEnd - 0.06) continue;
    }
    angles.push(theta);
  }
  return angles;
}

export interface StadiumDimensions3D {
  pitchHalfX: number;
  pitchHalfZ: number;
  gapX: number;
  gapZ: number;
  standInnerX: number;
  standInnerZ: number;
  standDepth: number;
  standHeight: number;
  awayHeight: number;
  southHeight: number;
  straightHalfX: number;
  straightHalfZ: number;
  cornerInnerR: number;
  isRoundedBowl: boolean;
  hasRunningTrack: boolean;
  isOvalTrackBowl: boolean;
  isSmallOvalVenue: boolean;
  ovalInnerRx: number;
  ovalInnerRz: number;
  hasTopStand: boolean;
  hasBottomStand: boolean;
  hasHomeEndStand: boolean;
  hasAwayEndStand: boolean;
  hasCorners: boolean;
  hasUpperRing: boolean;
  hasThirdTier: boolean;
  hasRoofCanopy: boolean;
  isAmateurGround: boolean;
  isSemiProGround: boolean;
  isMegaArena: boolean;
  isColossus: boolean;
  isBomboneraLayout: boolean;
}

export interface StadiumStandingExtraBuffers {
  count: number;
  scarfCount: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  rotY: Float32Array;
  bowlAngle: Float32Array;
  phase: Float32Array;
  freq: Float32Array;
  fillThreshold: Float32Array;
  seatBlock: Uint8Array;
  rowFrac: Float32Array;
  colorBucket: Uint8Array;
  skinIndex: Uint8Array;
  /** Maps local standing scarf instance index -> standingExtra index */
  scarfSeatIndex: Int32Array;
  /** Maps standingExtra index -> local standing scarf instance index (-1 if none) */
  seatToScarf: Int32Array;
}

export interface StadiumAwayStandingExtraBuffers extends StadiumStandingExtraBuffers {
  /** Normalized lateral distance (0 = center of away sector, 1 = outer flank) for dynamic per-opponent organic dome scaling */
  localLat: Float32Array;
  /** 1 for staggered intermediate half-row core fans, 0 for same-row interstitial standing fans */
  isMidRow: Uint8Array;
}

export interface HomeStandingTerraceFootprint {
  /** Whether the venue has a buildable Home End stand */
  enabled: boolean;
  /** True for elliptical/oval track bowls, false for rectangular/continental stands */
  isOval: boolean;
  /** True when the standing terrace covers the entire width of the Home End stand (no flanking seated wings) */
  isFullWidth: boolean;
  /** True when the standing terrace runs full height from front fence to top wall (always true on single-tier stands) */
  isFullHeight: boolean;
  /** Maximum rowFrac (0..1) covered by the standing terrace (1.0 full height, 0.475 lower-tier only on multi-tier bowls) */
  maxRowFrac: number;
  /** Rectangular stands: exact symmetric Z half-span (`|z| <= halfSpanZ`) snapped cleanly between seat columns */
  halfSpanZ: number;
  /** Rectangular stands: centered gap coordinate (`(zIn + zOut) / 2`) for the sleek all-seater boundary rail so neither inner nor outer chairs are clipped */
  seatedHalfSpanZ: number;
  /** Rectangular stands: total standing terrace width (`halfSpanZ * 2`) */
  standingSpan: number;
  /** Rectangular stands: true when wide enough for twin amber stair gangways & 3 barrier bays */
  hasMultiBay: boolean;
  /** Rectangular stands: exact gangway center offset from Z = 0 (`±gangwayZ`) */
  gangwayZ: number;
  /** Oval bowls: exact angular half-span from West (Math.PI) covered by the standing terrace */
  halfArcRad: number;
  /** Oval bowls: number of curved segments used for crush barriers & radial gangway spacing */
  ovalSegs: number;
}

export interface AwaySectionFootprint {
  /** Whether the venue has a buildable stand hosting the Away Section */
  enabled: boolean;
  /** Which stand hosts the Away Section ('east_end' behind opposing goal on multi-stand bowls, 'north' only on tiny 1-stand grounds, 'oval' on track bowls) */
  stand: 'north' | 'east_end' | 'oval';
  /** True for elliptical/oval track bowls, false for rectangular/continental stands */
  isOval: boolean;
  /** True when the Away Section spans full stand height; false when confined to lower or upper tier on multi-tier bowls */
  isFullHeight: boolean;
  /** Minimum rowFrac (0..1) covered by the Away Section (0.50 when tucked in the upper tier behind the opposing goal, 0.0 otherwise) */
  minRowFrac: number;
  /** Maximum rowFrac (0..1) covered by the Away Section (1.0 full height / upper tier, 0.475 lower-tier only) */
  maxRowFrac: number;
  /** Rectangular North-fallback stands: cf threshold matching AwayEnd seats */
  sidelineStartCf: number;
  /** Rectangular North-fallback stands: exact X coordinate of segregation divider snapped cleanly between seat columns */
  dividerX: number;
  /** Rectangular North-fallback stands: total width of Away Section deck (`halfSpan - dividerX`) */
  awaySpanX: number;
  /** Rectangular North-fallback stands: center X of Away Section deck */
  awayCenterX: number;
  /** Rectangular East Goal Stand: cf upper bound (`cf <= endEndCf` in North-East corner behind opposing goal) */
  endEndCf: number;
  /** Rectangular East Goal Stand: exact Z coordinate of segregation divider snapped cleanly between seat columns */
  dividerZ: number;
  /** Rectangular East Goal Stand: total Z width of Away Section deck */
  awaySpanZ: number;
  /** Rectangular East Goal Stand: center Z of Away Section deck */
  awayCenterZ: number;
  /** Oval bowls: lower cosine boundary of Away sector */
  ovalAwayCosMin: number;
  /** Oval bowls: upper cosine boundary of Away sector (strictly shared with seat builder) */
  ovalAwayCosMax: number;
  /** Oval bowls: sinT ceiling for Away sector */
  ovalSinLimit: number;
  /** Oval bowls: angle of the left segregation divider */
  dividerTheta: number;
  /** Oval bowls: arc start angle of the Away terrace */
  awayArcStart: number;
  /** Oval bowls: arc end angle of the Away terrace */
  awayArcEnd: number;
}

export interface StadiumSeatLayoutBuffers {
  count: number;
  scarfCount: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  rotY: Float32Array;
  /** Non-overlapping per-seat horizontal width scale (0.24..1.0) guaranteeing crisp air gaps and zero adjacent-seat z-fighting */
  seatScaleX: Float32Array;
  bowlAngle: Float32Array;
  phase: Float32Array;
  freq: Float32Array;
  fillThreshold: Float32Array;
  section: Uint8Array;
  /** 1 if this seat physically sits inside the Home End safe-standing concrete terrace footprint (0 otherwise) */
  inHomeStandingTerrace: Uint8Array;
  isWing: Uint8Array;
  seatBlock: Uint8Array;
  rowFrac: Float32Array;
  /** Normalized lateral distance (0..1) from the AwayEnd sector center for dynamic away curva shaping */
  awayLocalLat: Float32Array;
  colorBucket: Uint8Array;
  skinIndex: Uint8Array;
  /** Maps scarf instance index -> seat index */
  scarfSeatIndex: Int32Array;
  /** Maps seat index -> scarf instance index (-1 if none) */
  seatToScarf: Int32Array;
  /** Single source of truth for the Home End safe-standing concrete terrace footprint shared with 3D geometry */
  homeStandingFootprint: HomeStandingTerraceFootprint;
  /** Single source of truth for the Away Sector boundary & standing terrace footprint shared with 3D geometry */
  awaySectionFootprint: AwaySectionFootprint;
  /** Extra shoulder-to-shoulder standing supporters active in HomeCurva when ultrasStandingSection is ON */
  standingExtra: StadiumStandingExtraBuffers;
  /** Extra shoulder-to-shoulder standing supporters active in AwayEnd when visiting club/country brings an organized Away Curva */
  awayStandingExtra: StadiumAwayStandingExtraBuffers;
  /** Club pyramid tier used to build this layout (1 = top flight, 3+ = lower-league center-line seating distribution) */
  clubTier?: number;
  /** True for USA/CAN bowls where fans disperse organically rather than midfield+curva first. */
  isDispersedNorthAmerica?: boolean;
}

/**
 * Computes a clean per-seat horizontal width scale (`0.24..1.0`) from the row's
 * center-to-center column pitch so adjacent molded stadium chairs always maintain
 * a crisp separation gap and NEVER overlap coplanar faces (eliminating z-fighting).
 */
export function computeSeatWidthScale(colPitch: number): number {
  if (!Number.isFinite(colPitch) || colPitch <= 0) return 1;
  return Math.min(1.0, Math.max(0.24, (colPitch * 0.86) / FAN_3D_METRICS.seatWidth));
}

/** Shared sideline column count between seat layout and Away Section divider snapping. */
export function computeSidelineCols(dims: StadiumDimensions3D): number {
  return dims.isAmateurGround
    ? Math.max(24, Math.round(dims.standDepth * 7.8))
    : Math.max(40, Math.min(68, Math.round(36 + dims.standDepth * 1.85)));
}

/** Shared sideline stair aisle predicate dividing sidelines into 5 architectural blocks. */
export function isSidelineStandAisle(c: number, totalCols: number): boolean {
  if (totalCols < 28) return false;
  const a1 = Math.floor(totalCols * 0.2);
  const a2 = Math.floor(totalCols * 0.4);
  const a3 = Math.floor(totalCols * 0.6);
  const a4 = Math.floor(totalCols * 0.8);
  return c === a1 || c === a2 || c === a3 || c === a4;
}

/** Symmetric end-stand column count shared between seat layout and standing terrace boundary snapping. */
export function computeHomeEndCols(dims: StadiumDimensions3D): number {
  return dims.isSemiProGround
    ? Math.max(22, Math.round(18 + dims.standDepth * 1.35))
    : Math.max(26, Math.min(44, Math.round(23 + dims.standDepth * 1.15)));
}

/** Mirror-symmetric end-stand stair aisle predicate so left/right wing blocks are perfectly balanced. */
export function isEndStandAisle(c: number, totalCols: number): boolean {
  if (totalCols < 20) return false;
  if (totalCols >= 24) {
    const a1 = Math.floor(totalCols * 0.33);
    return c === a1 || c === totalCols - 1 - a1;
  }
  return c === Math.floor(totalCols * 0.5);
}

/**
 * Computes the exact architectural footprint of the Away Sector (both segregation divider
 * and permanent safe-standing concrete terrace in standing-culture nations) so 3D geometry,
 * hidden bucket seats, and away standing fans share ONE exact boundary with zero overlap.
 */
export function computeAwaySectionFootprint(
  dims: StadiumDimensions3D,
  awayGeom: AwaySectionGeometryScale
): AwaySectionFootprint {
  const canHost = dims.isOvalTrackBowl ? dims.hasTopStand : dims.hasAwayEndStand || dims.hasTopStand;
  if (!canHost) {
    return {
      enabled: false,
      stand: 'north',
      isOval: dims.isOvalTrackBowl,
      isFullHeight: false,
      minRowFrac: 0,
      maxRowFrac: 0,
      sidelineStartCf: awayGeom.sidelineStartCf,
      dividerX: 0,
      awaySpanX: 0,
      awayCenterX: 0,
      endEndCf: 0,
      dividerZ: 0,
      awaySpanZ: 0,
      awayCenterZ: 0,
      ovalAwayCosMin: 0,
      ovalAwayCosMax: 0,
      ovalSinLimit: awayGeom.ovalSinLimit,
      dividerTheta: 0,
      awayArcStart: 0,
      awayArcEnd: 0,
    };
  }

  const ovalAwayCosMin = Math.max(0.20, 0.57 - awayGeom.ovalHalfCos);
  const ovalAwayCosMax = Math.min(0.90, 0.57 + awayGeom.ovalHalfCos);
  const dividerTheta = Math.PI * 2 - Math.acos(ovalAwayCosMin);
  const awayArcStart = dividerTheta + 0.012;
  const awayArcEndByCos = Math.PI * 2 - Math.acos(ovalAwayCosMax);
  const awayArcEndBySin =
    Math.PI * 2 + Math.asin(Math.max(-0.99, Math.min(-0.05, awayGeom.ovalSinLimit)));
  const awayArcEnd = Math.min(awayArcEndByCos, awayArcEndBySin) - 0.012;

  if (dims.isOvalTrackBowl) {
    const isFullHeight = !dims.hasUpperRing || !awayGeom.isLowerTierOnly;
    const maxRowFrac = isFullHeight ? 1.0 : 0.475;
    return {
      enabled: true,
      stand: 'oval',
      isOval: true,
      isFullHeight,
      minRowFrac: 0,
      maxRowFrac,
      sidelineStartCf: awayGeom.sidelineStartCf,
      dividerX: 0,
      awaySpanX: 0,
      awayCenterX: 0,
      endEndCf: 0,
      dividerZ: 0,
      awaySpanZ: 0,
      awayCenterZ: 0,
      ovalAwayCosMin,
      ovalAwayCosMax,
      ovalSinLimit: awayGeom.ovalSinLimit,
      dividerTheta,
      awayArcStart,
      awayArcEnd,
    };
  }

  // Primary authentic placement: corner section behind the opposing East Goal Stand (+X, z < 0).
  // On large multi-tier stadiums (e.g. Munich / Allianz Arena, mega arenas, 3-tier bowls),
  // away fans sit EXCLUSIVELY in the upper tier (zero away fans in lower bowl).
  if (dims.hasAwayEndStand) {
    const isUpperTierOnly =
      dims.hasUpperRing && (dims.isMegaArena || dims.hasThirdTier || awayGeom.norm <= 0.72);
    const minRowFrac = isUpperTierOnly ? (dims.hasThirdTier ? 0.75 : 0.50) : 0.0;
    const maxRowFrac = 1.0;
    const isFullHeight = !isUpperTierOnly;
    // Map allocation smoothly to a crisp corner block behind the opposing goal (compact 9%..15.4% for ARG/MLS, 24%..52% for 5%..15%)
    const endEndCf = awayGeom.endEndCf;
    const halfSpanZ = dims.straightHalfZ - 0.4;
    const colsEnd = computeHomeEndCols(dims);
    let lastAwayZ = -halfSpanZ;
    let firstHomeZ = halfSpanZ;
    let foundHome = false;
    for (let c = 0; c < colsEnd; c++) {
      if (isEndStandAisle(c, colsEnd)) continue;
      const cf = c / Math.max(1, colsEnd - 1);
      const z = -halfSpanZ + cf * halfSpanZ * 2;
      if (cf <= endEndCf) {
        lastAwayZ = z;
      } else if (!foundHome) {
        firstHomeZ = z;
        foundHome = true;
      }
    }
    const rawDividerZ = -halfSpanZ + endEndCf * halfSpanZ * 2;
    const dividerZ = foundHome
      ? Math.min(firstHomeZ - 0.22, (lastAwayZ + firstHomeZ) * 0.5)
      : rawDividerZ;
    const leftEdgeZ = -(halfSpanZ + 0.22);
    const awaySpanZ = Math.max(0, dividerZ - 0.06 - leftEdgeZ);
    const awayCenterZ = leftEdgeZ + awaySpanZ * 0.5;

    return {
      enabled: true,
      stand: 'east_end',
      isOval: false,
      isFullHeight,
      minRowFrac,
      maxRowFrac,
      sidelineStartCf: awayGeom.sidelineStartCf,
      dividerX: 0,
      awaySpanX: 0,
      awayCenterX: 0,
      endEndCf,
      dividerZ,
      awaySpanZ,
      awayCenterZ,
      ovalAwayCosMin,
      ovalAwayCosMax,
      ovalSinLimit: awayGeom.ovalSinLimit,
      dividerTheta,
      awayArcStart,
      awayArcEnd,
    };
  }

  // Fallback for tiny 1-stand amateur grounds without an East Goal Stand
  const isFullHeight = !dims.hasUpperRing || !awayGeom.isLowerTierOnly;
  const maxRowFrac = isFullHeight ? 1.0 : 0.475;
  const halfSpan = dims.isAmateurGround ? dims.pitchHalfX * 0.72 : dims.straightHalfX - 0.4;
  const colsSideline = computeSidelineCols(dims);
  let lastHomeX = -halfSpan;
  let firstAwayX = halfSpan;
  let foundAway = false;
  for (let c = 0; c < colsSideline; c++) {
    if (isSidelineStandAisle(c, colsSideline)) continue;
    const cf = c / Math.max(1, colsSideline - 1);
    const x = -halfSpan + cf * halfSpan * 2;
    if (cf > awayGeom.sidelineStartCf) {
      if (!foundAway) {
        firstAwayX = x;
        foundAway = true;
      }
    } else {
      lastHomeX = x;
    }
  }
  const rawDividerX = -halfSpan + awayGeom.sidelineStartCf * halfSpan * 2;
  const dividerX = foundAway
    ? Math.max(lastHomeX + 0.24, (lastHomeX + firstAwayX) * 0.5)
    : rawDividerX;
  const rightEdgeX = halfSpan + 0.22;
  const awaySpanX = Math.max(0, rightEdgeX - (dividerX + 0.06));
  const awayCenterX = dividerX + 0.06 + awaySpanX * 0.5;

  return {
    enabled: true,
    stand: 'north',
    isOval: false,
    isFullHeight,
    minRowFrac: 0,
    maxRowFrac,
    sidelineStartCf: awayGeom.sidelineStartCf,
    dividerX,
    awaySpanX,
    awayCenterX,
    endEndCf: 0,
    dividerZ: 0,
    awaySpanZ: 0,
    awayCenterZ: 0,
    ovalAwayCosMin,
    ovalAwayCosMax,
    ovalSinLimit: awayGeom.ovalSinLimit,
    dividerTheta,
    awayArcStart,
    awayArcEnd,
  };
}

/**
 * Computes the exact architectural footprint of the Home End safe-standing concrete terrace
 * so the 3D stepped concrete deck, side divider walls, hidden bucket seats, and extra standing
 * supporters share ONE exact boundary with zero seat/terrace overlap or divider clipping.
 */
export function computeHomeStandingTerraceFootprint(
  dims: StadiumDimensions3D,
  ultrasTierProfile: Pick<UltrasSectionTierProfile, 'spanFrac' | 'depthFrac'>
): HomeStandingTerraceFootprint {
  const safeSpan = Math.max(0.14, Math.min(1, ultrasTierProfile.spanFrac));
  const safeDepth = Math.max(0.2, Math.min(1, ultrasTierProfile.depthFrac));

  if (!dims.hasHomeEndStand) {
    return {
      enabled: false,
      isOval: dims.isOvalTrackBowl,
      isFullWidth: false,
      isFullHeight: false,
      maxRowFrac: 0,
      halfSpanZ: 0,
      seatedHalfSpanZ: 0,
      standingSpan: 0,
      hasMultiBay: false,
      gangwayZ: 0,
      halfArcRad: 0,
      ovalSegs: 0,
    };
  }

  // Single-tier stands ALWAYS run full height (front fence to back wall) so red bucket seats never
  // float awkwardly behind a half-height concrete terrace on the same slope.
  // Multi-tier bowls cleanly stop at the lower-tier fascia (rf = 0.475) for compact curves and
  // expand to full height (rf = 1.0) once depthFrac >= 0.82.
  const isFullHeight = !dims.hasUpperRing || safeDepth >= 0.82;
  const maxRowFrac = isFullHeight ? 1.0 : 0.475;
  const isFullWidth = safeSpan >= 0.88;

  if (dims.isOvalTrackBowl) {
    const ovalMaxArcHalf = dims.isSmallOvalVenue ? 0.58 : 0.86;
    const ovalFullWestArc = dims.isSmallOvalVenue ? 0.62 : 0.9;
    const halfArcRad = isFullWidth
      ? ovalFullWestArc + 0.005
      : Math.max(0.22, ovalMaxArcHalf * safeSpan);
    const ovalSegs = Math.max(4, Math.round(12 * safeSpan));
    return {
      enabled: true,
      isOval: true,
      isFullWidth,
      isFullHeight,
      maxRowFrac,
      halfSpanZ: 0,
      seatedHalfSpanZ: 0,
      standingSpan: 0,
      hasMultiBay: ovalSegs >= 8,
      gangwayZ: 0,
      halfArcRad,
      ovalSegs,
    };
  }

  const standLen = dims.isSemiProGround ? dims.straightHalfZ * 1.7 : dims.straightHalfZ * 2;
  const seatHalfSpan = dims.isSemiProGround ? dims.straightHalfZ * 0.82 : dims.straightHalfZ - 0.4;
  const colsEnd = computeHomeEndCols(dims);
  const maxTerraceHalfZ = Math.max(
    3.6,
    Math.min(standLen * 0.5 - 0.08, Math.max(seatHalfSpan + 0.35, dims.straightHalfZ * 0.92))
  );

  let halfSpanZ = maxTerraceHalfZ;
  let seatedHalfSpanZ = maxTerraceHalfZ;
  if (!isFullWidth) {
    // Collect sorted positive seat column Z coordinates (mirror-symmetric across Z = 0)
    const posZ: number[] = [];
    for (let c = 0; c < colsEnd; c++) {
      if (isEndStandAisle(c, colsEnd)) continue;
      const cf = c / Math.max(1, colsEnd - 1);
      const zVal = -seatHalfSpan + cf * seatHalfSpan * 2;
      if (zVal >= -1e-4) {
        posZ.push(Math.abs(zVal));
      }
    }
    posZ.sort((a, b) => a - b);

    const targetHalfZ = Math.max(
      1.35,
      Math.min(seatHalfSpan - 0.55, maxTerraceHalfZ * safeSpan)
    );

    let bestDivZ = targetHalfZ;
    let bestSeatedDivZ = targetHalfZ;
    let bestScore = Infinity;
    for (let i = 0; i < posZ.length - 1; i++) {
      const zIn = posZ[i];
      const zOut = posZ[i + 1];
      const gap = zOut - zIn;
      if (gap < 0.285 || zIn < 0.85) continue;
      // Place standing kerb divider cleanly between zIn (hidden inside concrete terrace) and zOut (first visible outside bucket seat).
      const divZ =
        gap * 0.5 >= 0.32
          ? (zIn + zOut) * 0.5
          : Math.max(zIn + 0.004, zOut - Math.min(0.31, gap - 0.004));
      if (divZ <= zIn + 0.002 || divZ >= zOut - 0.28) continue;
      // Gently favor snapping flush into an existing stair aisle when closely aligned
      const isAisleGap = gap >= 0.55;
      const score = Math.abs(divZ - targetHalfZ) - (isAisleGap ? 0.22 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestDivZ = divZ;
        // For all-seater mode (where both zIn and zOut remain visible), always center the sleek rail cleanly in the gap!
        bestSeatedDivZ = (zIn + zOut) * 0.5;
      }
    }
    halfSpanZ = bestDivZ;
    seatedHalfSpanZ = bestSeatedDivZ;
  }

  const standingSpan = halfSpanZ * 2;
  const hasMultiBay = safeSpan >= 0.58 && standingSpan >= 6.4;
  const gangwayZ = isFullWidth
    ? Math.max(7.6, dims.straightHalfZ * 1.84) * 0.17
    : standingSpan * 0.17;

  return {
    enabled: true,
    isOval: false,
    isFullWidth,
    isFullHeight,
    maxRowFrac,
    halfSpanZ,
    seatedHalfSpanZ,
    standingSpan,
    hasMultiBay,
    gangwayZ,
    halfArcRad: 0,
    ovalSegs: 0,
  };
}

export function hashDeterministic(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export interface OrganicCurvaEnvelopeSample {
  /** True when the curva spans virtually the entire home end stand (Tier 1 full-wall mode) */
  isFullStand: boolean;
  /** True when a base seat at this coordinate belongs to HomeCurva */
  isCurvaSeat: boolean;
  /** True when a same-row standing-terrace interstitial supporter may spawn here */
  allowStandingBase: boolean;
  /** True when a super-dense half-row intermediate standing supporter may spawn here */
  allowStandingMidRow: boolean;
  /** Normalized radial distance from the front-center capo core (0 = core, ~1 = outer skirt, >1 = halo) */
  radialNorm: number;
  /** Row position normalized to this curva's own depth (0 = front fence, 1 = nominal top of curva) */
  localRowFrac: number;
  /** Lateral position normalized to this curva's width at the current row (0 = center, 1 = flank) */
  localLateralNorm: number;
  /** Tapered scarf probability blending smoothly from dense core (0.66) into surrounding stands (0.30) */
  scarfProb: number;
  /** Soft fill-threshold reduction (0..0.24) for adjacent CornerHome seats flanking a compact curva */
  haloBoost: number;
}

/**
 * Evaluates a realistic, organic dome-shaped HomeCurva envelope rather than a rigid
 * rectangular box.
 *
 * - Real standing curvas are widest along the lower front rows behind the goal & capo
 *   podium and taper smoothly inward as rows climb up the terrace, with organic edge
 *   variation and a feathered transition from double-packed core -> single-row standing
 *   skirt -> casual seated spillover in adjacent lower-stand seats.
 * - Full-stand Tier 1 curvas (`spanFrac >= 0.96 && depthFrac >= 0.96`) fill the entire
 *   stand cleanly without artificial cropping.
 */
export function evaluateOrganicCurvaEnvelope(
  lateralDist: number,
  rowFrac: number,
  spanFrac: number,
  depthFrac: number,
  edgeNoise: number
): OrganicCurvaEnvelopeSample {
  const safeLat = Math.max(0, Math.min(1, lateralDist));
  const safeRow = Math.max(0, Math.min(1, rowFrac));
  const safeSpan = Math.max(0.14, Math.min(1, spanFrac));
  const safeDepth = Math.max(0.20, Math.min(1, depthFrac));
  const safeNoise = Math.max(0, Math.min(1, edgeNoise));

  const isFullStand = safeSpan >= 0.96 && safeDepth >= 0.96;
  if (isFullStand) {
    const radialNorm = Math.hypot(safeLat * 0.72, safeRow * 0.92);
    return {
      isFullStand: true,
      isCurvaSeat: true,
      allowStandingBase: true,
      allowStandingMidRow: true,
      radialNorm,
      localRowFrac: safeRow,
      localLateralNorm: safeLat,
      scarfProb: 0.66,
      haloBoost: 0,
    };
  }

  // Row normalized to this curva's own local depth
  const v = safeRow / safeDepth;
  // Front-wider inverted-bell / fan-shaped dome taper: ~62% wider along row 0 behind the goal fence,
  // tapering gracefully inward toward the upper rows so the curva forms an organic terrace crowd
  // rather than a rectangular column or flat-topped stamp.
  const rowTaper = 1.62 - 0.90 * Math.min(1.25, Math.pow(v, 0.84));
  const effectiveWidthAtRow = Math.min(1.0, safeSpan * rowTaper);
  const u = safeLat / Math.max(0.12, effectiveWidthAtRow);

  // Deterministic organic cluster wobble breaks up straight horizontal/vertical cut lines
  const wobble = (safeNoise - 0.5) * 0.34;
  const radialNorm = Math.max(0, Math.hypot(u * 0.94, v * 0.98) + wobble);

  // Three smoothly nested zones:
  // 1) Inner core (radialNorm <= 0.76): double-packed shoulder-to-shoulder capo heart
  // 2) Feathered mid-ring (<= 1.24): single-row standing pockets trailing organically into flanks
  // 3) Outer halo (1.00..2.30): natural lower-terrace spillover in adjacent CornerHome seats
  const isCurvaSeat = radialNorm <= 1.00;
  const allowStandingBase = radialNorm <= 1.24;
  const allowStandingMidRow = radialNorm <= 0.76;

  const coreBlend = Math.max(0, Math.min(1, (1.06 - radialNorm) / 0.56));
  const scarfProb = isCurvaSeat
    ? Number((0.18 + 0.34 * coreBlend).toFixed(3))
    : Number((0.12 + 0.14 * Math.max(0, 1 - (radialNorm - 0.96) / 0.85)).toFixed(3));

  const haloBoost =
    !isCurvaSeat && radialNorm <= 2.30
      ? Math.max(0, (1 - (radialNorm - 0.98) / 1.32) * (1 - safeRow * 0.58) * 0.36)
      : 0;

  return {
    isFullStand: false,
    isCurvaSeat,
    allowStandingBase,
    allowStandingMidRow,
    radialNorm,
    localRowFrac: v,
    localLateralNorm: Math.min(1.4, u),
    scarfProb,
    haloBoost,
  };
}

/**
 * Converts our architectural profile into clean, balanced 3D world-space dimensions
 * centered on the pitch at (0, 0, 0).
 */
export function computeStadiumDimensions3D(
  arch: StadiumArchitectureProfile,
  isBomboneraLayout: boolean
): StadiumDimensions3D {
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;

  const hasRunningTrack = arch.hasRunningTrack;
  const isSmallScale = arch.isAmateurGround || arch.isSemiProGround;
  const isOvalStyle =
    (arch.style === 'olympic_track' || arch.style === 'continental_bowl') &&
    !isBomboneraLayout;
  // Below 7,000 seats, oval venues stay open-arc with the green grass hill;
  // at 7,000+ seats, oval venues wrap continuously 360° all the way around.
  const isSmallOvalVenue = arch.clampedCapacity < 7000 && isOvalStyle;
  const isFullSmallOval = isSmallScale && !isSmallOvalVenue && isOvalStyle;
  const isOvalTrackBowl =
    (hasRunningTrack && !isBomboneraLayout) || isSmallOvalVenue || isFullSmallOval;

  // Compact small-scale oval radii vs full-scale 400m Olympic oval radii
  const ovalInnerRx = isSmallOvalVenue
    ? hasRunningTrack
      ? arch.isAmateurGround
        ? 23.6
        : 24.8
      : arch.isAmateurGround
      ? 20.6
      : 21.0
    : hasRunningTrack
    ? 26.2
    : 21.8;
  const ovalInnerRz = isSmallOvalVenue
    ? hasRunningTrack
      ? arch.isAmateurGround
        ? 13.6
        : 14.4
      : arch.isAmateurGround
      ? 13.4
      : 13.6
    : hasRunningTrack
    ? 15.2
    : 13.9;

  const gapX = isOvalTrackBowl ? ovalInnerRx - pitchHalfX : hasRunningTrack ? 4.4 : arch.isAmateurGround ? 2.4 : 2.1;
  const gapZ = isOvalTrackBowl ? ovalInnerRz - pitchHalfZ : hasRunningTrack ? 3.4 : arch.isAmateurGround ? 2.1 : 1.8;

  const standInnerX = pitchHalfX + gapX;
  const standInnerZ = pitchHalfZ + gapZ;

  // Scale depth & tier height smoothly and monotonically across the entire 1,000 -> 150,000 range
  // without premature capping so 15k, 45k, 75k, 95k, 120k, and 150k stadiums visibly grow at every step.
  const normDepth = Math.max(0, (arch.standDepth - 14) / 154);
  const normHeight = Math.max(0, (arch.tierHeight - 8) / 116);
  const capT = Math.max(0, Math.min(1, arch.scaleT));

  // Gentle, realistic sweeping stadium bowl rake (~28-30°) scaling monotonically from 1k -> 150k
  // so stands feel wide, open, and architectural rather than steep vertical walls.
  const standDepth = arch.isAmateurGround
    ? 3.1 + capT * 3.0
    : arch.isSemiProGround
    ? 4.8 + Math.max(0, capT - 0.32) * 7.6
    : 5.2 + normDepth * 11.2 + capT * 1.6;

  const standHeight = arch.isAmateurGround
    ? 1.55 + capT * 1.45
    : arch.isSemiProGround
    ? 2.45 + Math.max(0, capT - 0.32) * 4.2
    : 2.95 + normHeight * 6.2 + capT * 0.85;

  const awayHeight = standHeight * (arch.isMegaArena ? 0.97 : 0.92);
  const southHeight = isBomboneraLayout ? standHeight * 0.92 : standHeight * 0.78;

  const isRoundedBowl = arch.isRoundedBowl || isOvalTrackBowl;
  const cornerInnerR = isRoundedBowl ? 4.4 : 0;
  const straightHalfX = isRoundedBowl ? Math.max(8.8, standInnerX - cornerInnerR) : standInnerX;
  const straightHalfZ = isRoundedBowl ? Math.max(4.6, standInnerZ - cornerInnerR) : standInnerZ;
  const isColossus = arch.capacityTier === 'colossus';

  return {
    pitchHalfX,
    pitchHalfZ,
    gapX,
    gapZ,
    standInnerX,
    standInnerZ,
    standDepth,
    standHeight,
    awayHeight,
    southHeight,
    straightHalfX,
    straightHalfZ,
    cornerInnerR,
    isRoundedBowl,
    hasRunningTrack,
    isOvalTrackBowl,
    isSmallOvalVenue,
    ovalInnerRx,
    ovalInnerRz,
    hasTopStand: arch.hasTopStand,
    hasBottomStand: arch.hasBottomStand,
    hasHomeEndStand: arch.hasHomeEndStand,
    hasAwayEndStand: arch.hasAwayEndStand,
    hasCorners: arch.hasCorners,
    hasUpperRing: arch.hasUpperRing,
    hasThirdTier: isColossus,
    hasRoofCanopy: arch.hasRoofCanopy,
    isAmateurGround: arch.isAmateurGround,
    isSemiProGround: arch.isSemiProGround,
    isMegaArena: arch.isMegaArena,
    isColossus,
    isBomboneraLayout,
  };
}

/**
 * Generates pre-allocated TypedArray seat coordinates, inward-facing orientations,
 * fill thresholds, and rally-towel/scarf slots across all stands and curved/mitered corners.
 *
 * When `clubTier` is supplied (1 = top flight, 11 = grassroots amateur), the active
 * HomeCurva ultra section starts as a compact lower-central block behind the goal in
 * lower tiers and expands smoothly outward & upward as the club climbs the pyramid.
 * Defaults to Tier 1 (full-stand Curva) when omitted for backward compatibility.
 */
export function buildStadiumSeatLayout(
  dims: StadiumDimensions3D,
  clubTier?: number,
  worldCupActive?: boolean,
  stadiumPolicy?: string,
  clubContext?: ClubCurvaScaleContext | null,
  awaySectionAllocationPct?: number
): StadiumSeatLayoutBuffers {
  const effectiveClubTier = clubTier === undefined ? 1 : clubTier;
  const isLowerLeagueCrowd =
    !worldCupActive && (effectiveClubTier >= 3 || dims.isAmateurGround || dims.isSemiProGround);
  const isDispersedNorthAmerica =
    !worldCupActive && isNorthAmericaDispersedCrowdCountry(clubContext?.country);
  const ultrasTierProfile = computeUltrasSectionTierScale(
    effectiveClubTier,
    worldCupActive,
    stadiumPolicy,
    clubContext
  );
  const homeStandingFootprint = computeHomeStandingTerraceFootprint(dims, ultrasTierProfile);
  const effectiveAwayPct = worldCupActive
    ? 10
    : awaySectionAllocationPct !== undefined
    ? awaySectionAllocationPct
    : clubContext?.country && !getStadiumFanAllocationPolicy(clubContext.country).awaySectionAllowed
    ? getStadiumFanAllocationPolicy(clubContext.country).awayDefaultPct
    : undefined;
  const awayGeom = computeAwaySectionGeometryScale(effectiveAwayPct);
  const awaySectionFootprint = computeAwaySectionFootprint(dims, awayGeom);
  const ovalAwayCosMin = awaySectionFootprint.ovalAwayCosMin;
  const ovalAwayCosMax = awaySectionFootprint.ovalAwayCosMax;
  const ovalAwayHalfCos = Math.max(0.08, (ovalAwayCosMax - ovalAwayCosMin) * 0.5);
  const ovalAwayCenterCos = (ovalAwayCosMin + ovalAwayCosMax) * 0.5;

  interface TempSeat {
    x: number;
    y: number;
    z: number;
    rotY: number;
    seatScaleX: number;
    fillThreshold: number;
    section: CrowdSection;
    inHomeStandingTerrace: number;
    isWing: number;
    seatBlock: number;
    rowFrac: number;
    awayLocalLat: number;
    colorBucket: number;
    skinIndex: number;
    hasScarf: boolean;
  }

  interface TempAwayStandingSeat extends TempSeat {
    isMidRow: number;
  }

  const seats: TempSeat[] = [];
  const standingExtras: TempSeat[] = [];
  const awayStandingExtras: TempAwayStandingSeat[] = [];
  let seed = 1;

  const pushSeat = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    rowFrac: number,
    edgeDistFrac: number,
    section: CrowdSection,
    isWing: boolean,
    scarfProb: number,
    seatBlock = 0,
    curvaRadialNorm?: number,
    haloBoost = 0,
    awayLocalLat = 0,
    inHomeStandingTerrace = false,
    seatScaleX = 1.0
  ) => {
    const r1 = hashDeterministic(seed * 13.7 + x * 0.71 + z * 0.53);
    const r2 = hashDeterministic(seed * 29.3 - x * 0.43 + z * 0.89);
    const r3 = hashDeterministic(seed * 47.1 + x * 0.31 + z * 0.37);
    const rScatter = hashDeterministic(seed * 61.7 + x * 1.13 - z * 0.89);
    // Smooth spatial pocket wave so supporters naturally cluster in loose pairs/small groups
    // while leaving authentic empty dark seat buckets breathing between them at partial attendance.
    const pocketWave =
      0.5 +
      0.5 *
        Math.sin(x * 0.46 + z * 0.34 + seatBlock * 1.3) *
        Math.cos(x * 0.27 - z * 0.51);
    seed++;

    let naturalOrder: number;
    if (isDispersedNorthAmerica) {
      // US & Canada: supporters disperse evenly across the entire stadium bowl
      // rather than clustering tightly on midfield center lines and behind the goal first.
      const dispersedBase = rowFrac * 0.22 + r1 * 0.56 + pocketWave * 0.18 + edgeDistFrac * 0.04;
      naturalOrder = rScatter < 0.26 ? dispersedBase * 0.48 + r1 * 0.22 : dispersedBase;
    } else if (section === CrowdSection.HomeCurva) {
      // Home Curva (Ultras / hardcore fans behind the goal) fills FIRST & stays cohesive,
      // while compact curves feather softly near their outer skirt (curvaRadialNorm > 0.68).
      const skirtPenalty =
        typeof curvaRadialNorm === 'number'
          ? Math.max(0, curvaRadialNorm - 0.68) * 0.44
          : 0;
      const baseCurva = isLowerLeagueCrowd
        ? rowFrac * 0.18 + edgeDistFrac * 0.14 + skirtPenalty + r1 * 0.28 + pocketWave * 0.08
        : rowFrac * 0.20 + edgeDistFrac * 0.12 + skirtPenalty + r1 * 0.30 + pocketWave * 0.10;
      const isUpperUltra = rScatter < (isLowerLeagueCrowd ? 0.24 : 0.20) && skirtPenalty < 0.08;
      naturalOrder = isUpperUltra ? baseCurva * 0.40 + r1 * 0.14 : baseCurva;
    } else if (section === CrowdSection.AwayEnd) {
      // Away supporters stay grouped cohesively in the Away End (normalize rowFrac inside upper-tier-only allocations)
      const minRf = awaySectionFootprint.minRowFrac || 0;
      const spanRf = Math.max(0.05, (awaySectionFootprint.maxRowFrac || 1) - minRf);
      const localAwayRf = Math.max(0, Math.min(1, (rowFrac - minRf) / spanRf));
      const baseAway = localAwayRf * 0.28 + edgeDistFrac * 0.14 + r1 * 0.34 + pocketWave * 0.10;
      naturalOrder = rScatter < 0.18 ? baseAway * 0.46 + r1 * 0.15 : baseAway;
    } else if (
      section === CrowdSection.NorthMain || section === CrowdSection.SouthMain
    ) {
      // Worldwide (all tiers except US/CA): density always grows first on BOTH midfield center lines
      // and scatters organically outward toward the wings as attendance climbs.
      const centerBias = Math.pow(Math.min(1, Math.max(0, edgeDistFrac)), 1.08);
      const baseSide =
        rowFrac * 0.20 + centerBias * 0.44 + r1 * 0.26 + pocketWave * 0.10 - haloBoost;
      const isMidRegular = rScatter < 0.14 && edgeDistFrac < 0.60;
      const isWingScatter = rScatter >= 0.86 && edgeDistFrac >= 0.60;
      naturalOrder = isMidRegular
        ? baseSide * 0.50 + r1 * 0.12
        : isWingScatter
        ? r1 * 0.24 + rowFrac * 0.10
        : baseSide;
    } else {
      // Corners fill after midfield center lines, Home Curva, and Away End
      const baseCorner =
        0.16 + rowFrac * 0.30 + edgeDistFrac * 0.16 + r1 * 0.28 + pocketWave * 0.10 - haloBoost;
      const isScatteredRegular = rScatter < 0.18;
      naturalOrder = isScatteredRegular
        ? baseCorner * 0.46 + r1 * 0.16
        : baseCorner;
    }

    naturalOrder = Math.min(0.992, Math.max(0.006, naturalOrder));

    const colorBucket = r2 < 0.56 ? 0 : r2 < 0.84 ? 1 : r2 < 0.94 ? 2 : 3;
    const skinIndex = Math.floor(r3 * 5) % 5;

    seats.push({
      x,
      y,
      z,
      rotY,
      seatScaleX,
      fillThreshold: naturalOrder,
      section,
      inHomeStandingTerrace: inHomeStandingTerrace ? 1 : 0,
      isWing: isWing ? 1 : 0,
      seatBlock: seatBlock & 1,
      rowFrac,
      awayLocalLat,
      colorBucket,
      skinIndex,
      hasScarf: r1 < scarfProb,
    });
  };

  let standingSeed = 10007;
  const pushStandingExtra = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    rowFrac: number,
    edgeDistFrac: number,
    scarfProb: number,
    seatBlock = 0,
    localRowFrac?: number,
    radialNorm?: number,
    isFullStand = true
  ) => {
    const r1 = hashDeterministic(standingSeed * 17.3 + x * 0.83 + z * 0.67);
    const r2 = hashDeterministic(standingSeed * 31.7 - x * 0.59 + z * 0.91);
    const r3 = hashDeterministic(standingSeed * 53.1 + x * 0.41 + z * 0.37);
    const pocketWave =
      0.5 +
      0.5 *
        Math.sin(x * 0.52 + z * 0.38 + seatBlock * 1.1) *
        Math.cos(x * 0.31 - z * 0.47);
    standingSeed++;

    // Attendance-faithful front-center-to-back-corner packing:
    // - Full-stand curves (Tier 1) keep the classic front-center-to-back progression.
    // - Compact/small-town curves normalize row/edge progression to their own local dome
    //   radius so the outer skirt feathers softly into scattered standing pockets at mid
    //   attendance instead of packing 100% solid up to a rectangular wall.
    const effRow = isFullStand ? rowFrac : Math.min(1.18, localRowFrac ?? rowFrac);
    const edgeFeather = isFullStand
      ? edgeDistFrac * 0.22
      : Math.max(0, (radialNorm ?? 0.5) - 0.30) * 0.72 + Math.min(1, edgeDistFrac) * 0.10;
    const baseCurva =
      effRow * (isFullStand ? 0.44 : 0.34) +
      edgeFeather +
      r1 * (isFullStand ? 0.24 : 0.28) +
      pocketWave * (isFullStand ? 0.10 : 0.14);
    const naturalOrder = Math.min(0.988, Math.max(0.006, baseCurva));

    const colorBucket = r2 < 0.54 ? 0 : r2 < 0.82 ? 1 : r2 < 0.93 ? 2 : 3;
    const skinIndex = Math.floor(r3 * 5) % 5;

    standingExtras.push({
      x,
      y,
      z,
      rotY,
      seatScaleX: 1,
      fillThreshold: naturalOrder,
      section: CrowdSection.HomeCurva,
      inHomeStandingTerrace: 1,
      isWing: 0,
      seatBlock: seatBlock & 1,
      rowFrac,
      awayLocalLat: 0,
      colorBucket,
      skinIndex,
      hasScarf: r1 < scarfProb,
    });
  };

  let awayStandingSeed = 20011;
  const pushAwayStandingExtra = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    rowFrac: number,
    localLat: number,
    scarfProb: number,
    seatBlock = 0,
    isMidRow = false
  ) => {
    const r1 = hashDeterministic(awayStandingSeed * 19.1 + x * 0.77 + z * 0.61);
    const r2 = hashDeterministic(awayStandingSeed * 37.3 - x * 0.53 + z * 0.87);
    const r3 = hashDeterministic(awayStandingSeed * 59.9 + x * 0.43 + z * 0.31);
    const pocketWave =
      0.5 +
      0.5 *
        Math.sin(x * 0.49 + z * 0.41 + seatBlock * 1.2) *
        Math.cos(x * 0.33 - z * 0.52);
    awayStandingSeed++;

    // Front-center-to-outer-skirt fill progression so small/medium/big away curvas pack tightly at the front rail first
    const baseAway =
      rowFrac * 0.42 +
      Math.min(1, localLat) * 0.24 +
      r1 * 0.24 +
      pocketWave * 0.10;
    const naturalOrder = Math.min(0.985, Math.max(0.008, baseAway));

    const colorBucket = r2 < 0.56 ? 0 : r2 < 0.84 ? 1 : r2 < 0.94 ? 2 : 3;
    const skinIndex = Math.floor(r3 * 5) % 5;

    awayStandingExtras.push({
      x,
      y,
      z,
      rotY,
      seatScaleX: 1,
      fillThreshold: naturalOrder,
      section: CrowdSection.AwayEnd,
      inHomeStandingTerrace: 0,
      isWing: 0,
      seatBlock: seatBlock & 1,
      rowFrac,
      awayLocalLat: Math.max(0, Math.min(1, localLat)),
      colorBucket,
      skinIndex,
      hasScarf: r1 < scarfProb,
      isMidRow: isMidRow ? 1 : 0,
    });
  };

  // Tightly terraced row & column density so molded stadium chairs fill each row cleanly
  // with zero awkward gaps between rows while scaling monotonically from 1k to 150k.
  const rowsSideline = dims.isAmateurGround
    ? Math.max(4, Math.round(dims.standDepth * 1.35))
    : Math.max(8, Math.min(22, Math.round(dims.standDepth * 1.48)));

  const rowsEnd = dims.isAmateurGround
    ? 2
    : Math.max(8, Math.min(22, Math.round(dims.standDepth * 1.48)));

  const colsSideline = computeSidelineCols(dims);

  const colsEnd = computeHomeEndCols(dims);

  // Crisp stair aisles dividing sidelines into neat architectural section blocks (like modern arenas)
  const isSidelineAisle = isSidelineStandAisle;
  const sidelineBlockIndex = (c: number, totalCols: number): number => {
    if (totalCols < 28) return 0;
    const cf = c / Math.max(1, totalCols - 1);
    return Math.min(4, Math.floor(cf * 5));
  };
  const isEndAisle = isEndStandAisle;
  const endBlockIndex = (c: number, totalCols: number): number => {
    if (totalCols < 20) return 0;
    const cf = c / Math.max(1, totalCols - 1);
    return totalCols >= 24 ? Math.min(2, Math.floor(cf * 3)) : cf < 0.5 ? 0 : 1;
  };

  // Helper to create an upper-tier (and 3rd-tier colossus) concourse step when enabled
  const tierOffsetY = (rf: number, maxH: number) => {
    const base = 0.56 + rf * (maxH - 0.65);
    if (!dims.hasUpperRing) return base;
    let extra = rf >= 0.48 ? 0.34 : 0;
    if (dims.hasThirdTier && rf >= 0.74) extra += 0.32;
    return base + extra;
  };
  const tierOffsetDepth = (rf: number) => {
    const d = 0.48 + rf * (dims.standDepth - 0.85);
    if (!dims.hasUpperRing) return d;
    let extra = rf >= 0.48 ? 0.24 : 0;
    if (dims.hasThirdTier && rf >= 0.74) extra += 0.22;
    return d + extra;
  };

  // =========================================================================
  // TRUE CONTINUOUS ELLIPTICAL OVAL BOWL (FULL 360° OLYMPIC & SMALL-SCALE OVAL)
  // =========================================================================
  if (dims.isOvalTrackBowl) {
    const ovalRows = dims.isSmallOvalVenue
      ? dims.isAmateurGround
        ? Math.max(4, Math.min(6, rowsSideline))
        : Math.max(6, Math.min(9, rowsSideline))
      : rowsSideline;
    // Small-scale oval venues only seat fans along the active curved stand arcs
    // (North main curve at <5k; North main curve + West Home Curva bend at 5k-9.9k)
    const smallArcStart = dims.hasHomeEndStand ? 0.78 * Math.PI : 1.22 * Math.PI;
    const smallArcEnd = 1.78 * Math.PI;
    const isAngleInSmallOvalStand = (theta: number): boolean => {
      if (!dims.isSmallOvalVenue) return true;
      const tNorm = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return tNorm >= smallArcStart + 0.015 && tNorm <= smallArcEnd - 0.015;
    };

    for (let r = 0; r < ovalRows; r++) {
      const rf = r / Math.max(1, ovalRows - 1);
      const d = tierOffsetDepth(rf);
      const rx = dims.ovalInnerRx + d;
      const rz = dims.ovalInnerRz + d;
      // Ramanujan ellipse circumference for uniform physical seat spacing around the entire oval
      const perim =
        Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz)));
      const seatSteps = Math.max(96, Math.round(perim / (dims.isSmallOvalVenue ? 0.68 : 0.62)));
      const ovalSeatScaleX = computeSeatWidthScale(perim / seatSteps);
      const ovalAisleStepRad = (Math.PI * 2) / OVAL_RADIAL_AISLE_COUNT;
      const ovalAisleHalfRad = Math.min(0.042, 0.56 / Math.max(12, Math.min(rx, rz)));

      for (let s = 0; s < seatSteps; s++) {
        const theta = ((s + 0.5) / seatSteps) * Math.PI * 2;
        if (!isAngleInSmallOvalStand(theta)) continue;
        // Leave crisp radial stair aisles locked to the exact 16 staircase angles across every row
        const aislePhase = ((theta / ovalAisleStepRad) - 0.5 + OVAL_RADIAL_AISLE_COUNT) % 1;
        const distFromAisle = Math.min(aislePhase, 1 - aislePhase) * ovalAisleStepRad;
        if (distFromAisle < ovalAisleHalfRad) continue;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const cx = cosT * rx;
        const cz = sinT * rz;
        // Leave clean central North Main player entrance tunnel vomitory opening on lowest rows
        if (
          sinT < -0.5 &&
          r <= PLAYER_TUNNEL_CLEARANCE.maxRowIndex &&
          Math.abs(cx) < PLAYER_TUNNEL_CLEARANCE.halfWidthX
        ) {
          continue;
        }
        // Blend foreground South curve height smoothly for panoramic broadcast visibility
        const southBlend = Math.max(0, sinT);
        const maxH = dims.isSmallOvalVenue
          ? dims.standHeight
          : dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
        const y = tierOffsetY(rf, maxH) + 0.02;
        const rotY = Math.atan2(-cx, -cz);
        const blockIdx = Math.floor(theta / ovalAisleStepRad);

        let sec = CrowdSection.NorthMain;
        let scarfProb = 0.30;
        let curvaRadial: number | undefined = undefined;
        let haloBoost = 0;
        let awayLocalLat = 0;
        let inTerrace = false;
        const ovalFullWestArc = dims.isSmallOvalVenue ? 0.62 : 0.9;
        if (cosT < -0.62 && (!dims.isSmallOvalVenue || dims.hasHomeEndStand)) {
          // West curve behind the home goal: bucket seat removal strictly follows the
          // concrete standing terrace footprint (`homeStandingFootprint`), while organic
          // dome crowd clustering (`evaluateOrganicCurvaEnvelope`) governs supporter density inside.
          const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
          inTerrace =
            homeStandingFootprint.enabled &&
            angFromWest <= homeStandingFootprint.halfArcRad + 1e-4 &&
            rf <= homeStandingFootprint.maxRowFrac + 1e-4;
          const lateralNorm = Math.min(1, angFromWest / Math.max(0.25, ovalFullWestArc));
          const edgeNoise = hashDeterministic(r * 23.7 + s * 11.3 + cx * 0.31 + cz * 0.47);
          const env = evaluateOrganicCurvaEnvelope(
            lateralNorm,
            rf,
            ultrasTierProfile.spanFrac,
            ultrasTierProfile.depthFrac,
            edgeNoise
          );
          if (inTerrace && env.isCurvaSeat) {
            sec = CrowdSection.HomeCurva;
            scarfProb = env.scarfProb;
            curvaRadial = env.isFullStand ? undefined : env.radialNorm;
          } else {
            sec = CrowdSection.CornerHome;
            scarfProb = env.scarfProb;
            haloBoost = env.haloBoost;
          }
        } else if (
          sinT < awayGeom.ovalSinLimit &&
          cosT > ovalAwayCosMin &&
          cosT < ovalAwayCosMax &&
          rf <= awaySectionFootprint.maxRowFrac + 1e-4
        ) {
          // Dedicated Away Sector on the far-right North sideline (scales 5%-15% by club away allocation)
          sec = CrowdSection.AwayEnd;
          scarfProb = 0.54;
          awayLocalLat = Math.min(1, Math.abs(cosT - ovalAwayCenterCos) / ovalAwayHalfCos);
        } else if (sinT >= 0 && !dims.isSmallOvalVenue) {
          sec = CrowdSection.SouthMain;
          scarfProb = 0.28;
        }
        const isWing =
          (isLowerLeagueCrowd
            ? Math.abs(cosT) > 0.34 &&
              sec !== CrowdSection.AwayEnd &&
              sec !== CrowdSection.HomeCurva
            : Math.abs(cosT) > 0.35 &&
              Math.abs(cosT) <= 0.62 &&
              sec !== CrowdSection.AwayEnd) ||
          (cosT < -0.62 && sec === CrowdSection.CornerHome);
        const ovalEdgeDist =
          sec === CrowdSection.AwayEnd
            ? awayLocalLat * 0.85
            : isLowerLeagueCrowd &&
              (sec === CrowdSection.NorthMain || sec === CrowdSection.SouthMain)
            ? Math.min(1, Math.abs(cosT) / 0.88)
            : Math.abs(cosT) * 0.28;
        pushSeat(
          cx,
          y,
          cz,
          rotY,
          rf,
          ovalEdgeDist,
          sec,
          isWing,
          scarfProb,
          blockIdx,
          curvaRadial,
          haloBoost,
          awayLocalLat,
          inTerrace,
          ovalSeatScaleX
        );
      }

      // Pack dense standing-terrace supporters strictly INSIDE the oval standing terrace footprint
      // while preserving the organic front-center dome distribution inside the terrace!
      if (homeStandingFootprint.enabled && (!dims.isSmallOvalVenue || dims.hasHomeEndStand)) {
        const ovalFullWestArc = dims.isSmallOvalVenue ? 0.62 : 0.9;
        const maxTerraceAng = homeStandingFootprint.isFullWidth
          ? ovalFullWestArc
          : Math.max(0.16, homeStandingFootprint.halfArcRad - 0.025);
        const maxSearchAng = Math.min(
          maxTerraceAng,
          ovalFullWestArc * Math.min(1, ultrasTierProfile.spanFrac * 1.95 + 0.06)
        );
        const maxTerraceRf = homeStandingFootprint.isFullHeight
          ? 1.0
          : Math.max(0.18, homeStandingFootprint.maxRowFrac - 0.015);
        const maxSearchDepth = Math.min(
          maxTerraceRf,
          Math.min(1.0, ultrasTierProfile.depthFrac * 1.32 + 0.05)
        );
        const ovalSegs = homeStandingFootprint.ovalSegs;
        const effArcStart = Math.PI - homeStandingFootprint.halfArcRad;
        const effArcEnd = Math.PI + homeStandingFootprint.halfArcRad;
        const isOvalStandingGangway = (theta: number): boolean => {
          if (ovalSegs < 8) return false;
          const g1 = effArcStart + ((Math.floor(ovalSegs * 0.27) + 0.5) / ovalSegs) * (effArcEnd - effArcStart);
          const g2 = effArcStart + ((Math.floor(ovalSegs * 0.72) + 0.5) / ovalSegs) * (effArcEnd - effArcStart);
          return Math.abs(theta - g1) < 0.032 || Math.abs(theta - g2) < 0.032;
        };

        if (rf <= maxSearchDepth) {
          // Same-row interstitial fans halfway between every base oval seat along the West curve
          for (let s = 0; s < seatSteps; s++) {
            const theta = ((s + 1.0) / seatSteps) * Math.PI * 2;
            if (!isAngleInSmallOvalStand(theta)) continue;
            const cosT = Math.cos(theta);
            if (cosT >= -0.62) continue;
            const sinT = Math.sin(theta);
            const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
            if (angFromWest > maxSearchAng) continue;
            if (isOvalStandingGangway(theta)) continue;
            const lateralNorm = Math.min(1, angFromWest / Math.max(0.25, ovalFullWestArc));
            const edgeNoise = hashDeterministic(r * 37.9 + s * 17.3 + theta * 5.1);
            const env = evaluateOrganicCurvaEnvelope(
              lateralNorm,
              rf,
              ultrasTierProfile.spanFrac,
              ultrasTierProfile.depthFrac,
              edgeNoise
            );
            if (!env.allowStandingBase) continue;
            const jRad = (hashDeterministic(r * 73.1 + s * 19.7) - 0.5) * 0.05;
            const jAng = (hashDeterministic(r * 41.3 + s * 29.1) - 0.5) * 0.004;
            const tJ = Math.max(Math.PI - maxTerraceAng, Math.min(Math.PI + maxTerraceAng, theta + jAng));
            const cx = Math.cos(tJ) * (rx + jRad);
            const cz = Math.sin(tJ) * (rz + jRad);
            const southBlend = Math.max(0, Math.sin(tJ));
            const maxH = dims.isSmallOvalVenue
              ? dims.standHeight
              : dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
            const y = tierOffsetY(rf, maxH) + 0.02;
            const rotY = Math.atan2(-cx, -cz);
            const blockIdx = Math.floor(theta / ovalAisleStepRad);
            pushStandingExtra(
              cx,
              y,
              cz,
              rotY,
              rf,
              Math.min(1, env.localLateralNorm) * 0.7,
              env.scarfProb * 0.85,
              blockIdx,
              env.localRowFrac,
              env.radialNorm,
              env.isFullStand
            );
          }
        }

        if (r < ovalRows - 1) {
          const rfMid = (r + 0.5) / Math.max(1, ovalRows - 1);
          if (rfMid <= maxSearchDepth) {
            const dMid = tierOffsetDepth(rfMid);
            const rxMid = dims.ovalInnerRx + dMid;
            const rzMid = dims.ovalInnerRz + dMid;
            const perimMid =
              Math.PI * (3 * (rxMid + rzMid) - Math.sqrt((3 * rxMid + rzMid) * (rxMid + 3 * rzMid)));
            const denseSteps = Math.max(192, Math.round(perimMid / 0.30));
            const startTheta = Math.PI - maxSearchAng;
            const endTheta = Math.PI + maxSearchAng;
            const sMin = Math.floor((startTheta / (Math.PI * 2)) * denseSteps);
            const sMax = Math.ceil((endTheta / (Math.PI * 2)) * denseSteps);
            for (let s = sMin; s <= sMax; s++) {
              const theta = ((s + 0.25) / denseSteps) * Math.PI * 2;
              if (!isAngleInSmallOvalStand(theta)) continue;
              const cosT = Math.cos(theta);
              if (cosT >= -0.62) continue;
              const sinT = Math.sin(theta);
              const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
              if (angFromWest > maxSearchAng) continue;
              if (isOvalStandingGangway(theta)) continue;
              const lateralNorm = Math.min(1, angFromWest / Math.max(0.25, ovalFullWestArc));
              const edgeNoise = hashDeterministic(r * 47.1 + s * 13.7 + theta * 6.3);
              const env = evaluateOrganicCurvaEnvelope(
                lateralNorm,
                rfMid,
                ultrasTierProfile.spanFrac,
                ultrasTierProfile.depthFrac,
                edgeNoise
              );
              if (!env.allowStandingMidRow) continue;
              const jRad = (hashDeterministic(r * 97.3 + s * 23.9) - 0.5) * 0.05;
              const jAng = (hashDeterministic(r * 59.7 + s * 37.3) - 0.5) * 0.004;
              const tJ = Math.max(Math.PI - maxTerraceAng, Math.min(Math.PI + maxTerraceAng, theta + jAng));
              const cx = Math.cos(tJ) * (rxMid + jRad);
              const cz = Math.sin(tJ) * (rzMid + jRad);
              const southBlend = Math.max(0, Math.sin(tJ));
              const maxH = dims.isSmallOvalVenue
                ? dims.standHeight
                : dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
              const y = tierOffsetY(rfMid, maxH) + 0.02;
              const rotY = Math.atan2(-cx, -cz);
              pushStandingExtra(
                cx,
                y,
                cz,
                rotY,
                rfMid,
                Math.min(1, env.localLateralNorm) * 0.7,
                env.scarfProb * 0.82,
                s & 1,
                env.localRowFrac,
                env.radialNorm,
                env.isFullStand
              );
            }
          }
        }
      }

      // Pack dense standing-terrace supporters inside the oval Away Sector (dynamically gated per opponent!)
      if (rf <= awaySectionFootprint.maxRowFrac + 1e-4) {
        for (let s = 0; s < seatSteps; s++) {
          const theta = ((s + 1.0) / seatSteps) * Math.PI * 2;
          if (!isAngleInSmallOvalStand(theta)) continue;
          const awayAislePhase = ((theta / ovalAisleStepRad) - 0.5 + OVAL_RADIAL_AISLE_COUNT) % 1;
          const awayDistFromAisle = Math.min(awayAislePhase, 1 - awayAislePhase) * ovalAisleStepRad;
          if (awayDistFromAisle < ovalAisleHalfRad) continue;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          if (!(sinT < awayGeom.ovalSinLimit && cosT > ovalAwayCosMin && cosT < ovalAwayCosMax)) continue;
          const localLat = Math.min(1, Math.abs(cosT - ovalAwayCenterCos) / ovalAwayHalfCos);
          const jRad = (hashDeterministic(r * 67.3 + s * 23.1) - 0.5) * 0.045;
          const jAng = (hashDeterministic(r * 43.9 + s * 17.7) - 0.5) * 0.003;
          const tJ = theta + jAng;
          const cx = Math.cos(tJ) * (rx + jRad);
          const cz = Math.sin(tJ) * (rz + jRad);
          const y = tierOffsetY(rf, dims.standHeight) + 0.02;
          const rotY = Math.atan2(-cx, -cz);
          pushAwayStandingExtra(cx, y, cz, rotY, rf, localLat, 0.54, Math.floor(theta / ovalAisleStepRad), false);
        }
      }
      if (r < ovalRows - 1) {
        const rfMid = (r + 0.5) / Math.max(1, ovalRows - 1);
        if (rfMid <= awaySectionFootprint.maxRowFrac + 1e-4) {
          const dMid = tierOffsetDepth(rfMid);
          const rxMid = dims.ovalInnerRx + dMid;
          const rzMid = dims.ovalInnerRz + dMid;
          const perimMid =
            Math.PI * (3 * (rxMid + rzMid) - Math.sqrt((3 * rxMid + rzMid) * (rxMid + 3 * rzMid)));
          const denseSteps = Math.max(160, Math.round(perimMid / 0.34));
          const startTheta = Math.PI * 2 - Math.acos(ovalAwayCosMin) - 0.04;
          const endTheta = Math.PI * 2 - Math.acos(ovalAwayCosMax) + 0.04;
          const sMin = Math.floor((startTheta / (Math.PI * 2)) * denseSteps);
          const sMax = Math.ceil((endTheta / (Math.PI * 2)) * denseSteps);
          for (let s = sMin; s <= sMax; s++) {
            const theta = ((s + 0.25) / denseSteps) * Math.PI * 2;
            if (!isAngleInSmallOvalStand(theta)) continue;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            if (!(sinT < awayGeom.ovalSinLimit && cosT > ovalAwayCosMin + 0.01 && cosT < ovalAwayCosMax - 0.01)) continue;
            const localLat = Math.min(1, Math.abs(cosT - ovalAwayCenterCos) / Math.max(0.08, ovalAwayHalfCos - 0.01));
            const jRad = (hashDeterministic(r * 83.7 + s * 31.3) - 0.5) * 0.045;
            const cx = Math.cos(theta) * (rxMid + jRad);
            const cz = Math.sin(theta) * (rzMid + jRad);
            const y = tierOffsetY(rfMid, dims.standHeight) + 0.02;
            const rotY = Math.atan2(-cx, -cz);
            pushAwayStandingExtra(cx, y, cz, rotY, rfMid, localLat, 0.52, s & 1, true);
          }
        }
      }
    }
  } else {
  // 1. NORTH MAIN SIDELINE STAND (-Z, facing +Z -> rotY = 0)
  if (dims.hasTopStand) {
    const halfSpan = dims.isAmateurGround ? dims.pitchHalfX * 0.72 : dims.straightHalfX - 0.4;
    const northSeatScaleX = computeSeatWidthScale((halfSpan * 2) / Math.max(1, colsSideline - 1));
    for (let r = 0; r < rowsSideline; r++) {
      const rf = r / Math.max(1, rowsSideline - 1);
      const y = tierOffsetY(rf, dims.standHeight);
      const z = -(dims.standInnerZ + tierOffsetDepth(rf));
      for (let c = 0; c < colsSideline; c++) {
        if (isSidelineAisle(c, colsSideline)) continue;
        const cf = c / Math.max(1, colsSideline - 1);
        const x = -halfSpan + cf * halfSpan * 2;
        // Leave clean central Player Entrance Tunnel vomitory opening on lowest rows
        if (
          r <= PLAYER_TUNNEL_CLEARANCE.maxRowIndex &&
          Math.abs(x) < PLAYER_TUNNEL_CLEARANCE.halfWidthX
        ) {
          continue;
        }
        const edgeDist = Math.abs(cf - 0.5) * 2;
        const blk = sidelineBlockIndex(c, colsSideline);
        // Keep North Main Stand 100% home fans when the stadium has an East Goal Stand;
        // only fall back to far-right North sideline block on tiny 1-stand amateur grounds.
        const useNorthAwayFallback = awaySectionFootprint.enabled && awaySectionFootprint.stand === 'north';
        const awayStartCf = awayGeom.sidelineStartCf;
        const awayHalfCf = Math.max(0.05, (1.0 - awayStartCf) * 0.5);
        const awayCenterCf = awayStartCf + awayHalfCf;
        const isAwaySidelineBlock =
          useNorthAwayFallback &&
          cf > awayStartCf &&
          rf >= awaySectionFootprint.minRowFrac - 1e-4 &&
          rf <= awaySectionFootprint.maxRowFrac + 1e-4;
        const awayLocalLat = isAwaySidelineBlock
          ? Math.min(1, Math.abs(cf - awayCenterCf) / awayHalfCf)
          : 0;
        pushSeat(
          x,
          y,
          z,
          0,
          rf,
          isAwaySidelineBlock ? awayLocalLat * 0.85 : edgeDist,
          isAwaySidelineBlock ? CrowdSection.AwayEnd : CrowdSection.NorthMain,
          !isAwaySidelineBlock && edgeDist > 0.58,
          isAwaySidelineBlock ? 0.54 : 0.30,
          blk,
          undefined,
          0,
          awayLocalLat,
          false,
          northSeatScaleX
        );
      }

      if (awaySectionFootprint.enabled && awaySectionFootprint.stand === 'north') {
        // Dense shoulder-to-shoulder Away Curva standing supporters inside far-right North sideline block (fallback grounds only)
        const awayMinX = Math.min(halfSpan * 0.94, awaySectionFootprint.dividerX + 0.24);
        const awayMaxX = halfSpan * 0.985;
        const awayMidX = (awayMinX + awayMaxX) * 0.5;
        const awayHalfW = Math.max(0.5, (awayMaxX - awayMinX) * 0.5);
        const awayPitchX = dims.isAmateurGround ? 0.36 : 0.30;
        const awaySteps = Math.max(3, Math.floor((awayMaxX - awayMinX) / awayPitchX));
        if (rf <= awaySectionFootprint.maxRowFrac + 1e-4 && awayMaxX > awayMinX + 0.2) {
          for (let s = 0; s <= awaySteps; s++) {
            const sf = s / Math.max(1, awaySteps);
            const ax = awayMinX + sf * (awayMaxX - awayMinX);
            const localLat = Math.min(1, Math.abs(ax - awayMidX) / awayHalfW);
            const jX = (hashDeterministic(r * 71.3 + s * 19.1) - 0.5) * 0.045;
            const jZ = (hashDeterministic(r * 41.9 + s * 29.3) - 0.5) * 0.05;
            pushAwayStandingExtra(ax + jX, y, z + jZ, 0, rf, localLat, 0.54, 4, false);
          }
        }
        if (r < rowsSideline - 1 && awayMaxX > awayMinX + 0.2) {
          const rfMid = (r + 0.5) / Math.max(1, rowsSideline - 1);
          if (rfMid <= awaySectionFootprint.maxRowFrac + 1e-4) {
            const yMid = tierOffsetY(rfMid, dims.standHeight);
            const zMid = -(dims.standInnerZ + tierOffsetDepth(rfMid));
            const stagger = awayPitchX * 0.48;
            for (let s = 0; s < awaySteps; s++) {
              const ax = awayMinX + stagger + s * awayPitchX;
              if (ax > awayMaxX) break;
              const localLat = Math.min(1, Math.abs(ax - awayMidX) / awayHalfW);
              const jX = (hashDeterministic(r * 97.1 + s * 23.7) - 0.5) * 0.045;
              const jZ = (hashDeterministic(r * 53.3 + s * 37.9) - 0.5) * 0.045;
              pushAwayStandingExtra(ax + jX, yMid, zMid + jZ, 0, rfMid, localLat, 0.52, 4, true);
            }
          }
        }
      }
    }
  }

  // 2. SOUTH FOREGROUND SIDELINE STAND (+Z, facing -Z -> rotY = Math.PI)
  if (dims.hasBottomStand && !dims.isBomboneraLayout) {
    const halfSpan = dims.straightHalfX - 0.4;
    const southSeatScaleX = computeSeatWidthScale((halfSpan * 2) / Math.max(1, colsSideline - 1));
    for (let r = 0; r < rowsSideline; r++) {
      const rf = r / Math.max(1, rowsSideline - 1);
      const y = tierOffsetY(rf, dims.southHeight);
      const z = dims.standInnerZ + tierOffsetDepth(rf);
      for (let c = 0; c < colsSideline; c++) {
        if (isSidelineAisle(c, colsSideline)) continue;
        const cf = c / Math.max(1, colsSideline - 1);
        const x = -halfSpan + cf * halfSpan * 2;
        const edgeDist = Math.abs(cf - 0.5) * 2;
        const blk = sidelineBlockIndex(c, colsSideline) + 1;
        pushSeat(
          x,
          y,
          z,
          Math.PI,
          rf,
          edgeDist,
          CrowdSection.SouthMain,
          edgeDist > 0.58,
          0.28,
          blk,
          undefined,
          0,
          0,
          false,
          southSeatScaleX
        );
      }
    }
  }

  // 3. HOME CURVA END (-X, facing +X -> rotY = Math.PI / 2) — Ultra section starts compact behind
  // the goal in lower tiers and expands outward/upward into a full-stand wall as the club climbs!
  // Standing concrete terrace boundary (`homeStandingFootprint`) cleanly separates raw-concrete
  // standing blocks from flanking red bucket-seat wings with zero overlap or divider clipping.
  if (dims.hasHomeEndStand) {
    const halfSpan = dims.isSemiProGround ? dims.straightHalfZ * 0.82 : dims.straightHalfZ - 0.4;
    const homeEndSeatScaleX = computeSeatWidthScale((halfSpan * 2) / Math.max(1, colsEnd - 1));
    const hasMultiBayStanding = homeStandingFootprint.hasMultiBay;
    const gangwayZ = homeStandingFootprint.gangwayZ;
    const isStandingGangway = (zVal: number): boolean =>
      hasMultiBayStanding &&
      (Math.abs(zVal - -gangwayZ) < 0.34 || Math.abs(zVal - gangwayZ) < 0.34);
    // Keep extra standing-terrace supporters strictly inside the concrete standing block
    // (clear of the side divider walls), while letting `evaluateOrganicCurvaEnvelope` sculpt
    // the natural front-center dome crowd density inside that block!
    const maxExtraHalfZ = homeStandingFootprint.isFullWidth
      ? halfSpan
      : Math.max(0.4, homeStandingFootprint.halfSpanZ - 0.24);
    const searchHalfZ = Math.min(
      maxExtraHalfZ,
      halfSpan * Math.min(1, ultrasTierProfile.spanFrac * 1.95 + 0.06)
    );
    const maxExtraDepth = homeStandingFootprint.isFullHeight
      ? 1.0
      : Math.max(0.18, homeStandingFootprint.maxRowFrac - 0.015);
    const searchDepthMax = Math.min(
      maxExtraDepth,
      Math.min(1.0, ultrasTierProfile.depthFrac * 1.32 + 0.05)
    );
    const standingPitchZ = 0.26;

    for (let r = 0; r < rowsEnd; r++) {
      const rf = r / Math.max(1, rowsEnd - 1);
      const y = tierOffsetY(rf, dims.standHeight);
      const x = -(dims.standInnerX + tierOffsetDepth(rf));
      const baseUltraZ: number[] = [];

      for (let c = 0; c < colsEnd; c++) {
        if (isEndAisle(c, colsEnd)) continue;
        const cf = c / Math.max(1, colsEnd - 1);
        const z = -halfSpan + cf * halfSpan * 2;
        const edgeDist = Math.abs(cf - 0.5) * 2;
        const blk = endBlockIndex(c, colsEnd);
        const inTerrace =
          homeStandingFootprint.enabled &&
          Math.abs(z) <= homeStandingFootprint.halfSpanZ + 1e-4 &&
          rf <= homeStandingFootprint.maxRowFrac + 1e-4;
        const edgeNoise = hashDeterministic(r * 23.7 + c * 11.3 + z * 0.51);
        const env = evaluateOrganicCurvaEnvelope(
          edgeDist,
          rf,
          ultrasTierProfile.spanFrac,
          ultrasTierProfile.depthFrac,
          edgeNoise
        );
        if (inTerrace && env.isCurvaSeat) {
          pushSeat(
            x,
            y,
            z,
            Math.PI / 2,
            rf,
            Math.min(1, env.localLateralNorm) * 0.7,
            CrowdSection.HomeCurva,
            false,
            env.scarfProb,
            blk,
            env.isFullStand ? undefined : env.radialNorm,
            0,
            0,
            true,
            homeEndSeatScaleX
          );
          baseUltraZ.push(z);
        } else {
          pushSeat(
            x,
            y,
            z,
            Math.PI / 2,
            rf,
            edgeDist * 0.8,
            CrowdSection.CornerHome,
            true,
            env.scarfProb,
            blk,
            undefined,
            env.haloBoost,
            0,
            inTerrace,
            homeEndSeatScaleX
          );
          if (inTerrace) {
            baseUltraZ.push(z);
          }
        }
      }

      // Pack dense standing-terrace supporters on this row strictly inside the standing block
      // with organic dome tapering (wider along lower rows, smoothly feathering into pockets)
      if (rf <= searchDepthMax && searchHalfZ > 0.25) {
        const denseCount = Math.max(4, Math.floor((searchHalfZ * 2) / standingPitchZ));
        for (let dIdx = 0; dIdx <= denseCount; dIdx++) {
          const df = dIdx / Math.max(1, denseCount);
          const zCand = -searchHalfZ + df * searchHalfZ * 2;
          if (isStandingGangway(zCand)) continue;
          const lateralNorm = Math.min(1, Math.abs(zCand) / Math.max(0.5, halfSpan));
          const edgeNoise = hashDeterministic(r * 37.9 + dIdx * 13.1 + zCand * 0.43);
          const env = evaluateOrganicCurvaEnvelope(
            lateralNorm,
            rf,
            ultrasTierProfile.spanFrac,
            ultrasTierProfile.depthFrac,
            edgeNoise
          );
          if (!env.allowStandingBase) continue;
          let overlapsBase = false;
          for (let b = 0; b < baseUltraZ.length; b++) {
            if (Math.abs(zCand - baseUltraZ[b]) < 0.165) {
              overlapsBase = true;
              break;
            }
          }
          if (overlapsBase) continue;
          const jZ = (hashDeterministic(r * 79.3 + dIdx * 17.1) - 0.5) * 0.045;
          const jX = (hashDeterministic(r * 43.7 + dIdx * 31.9) - 0.5) * 0.055;
          const clampedZ = Math.max(-maxExtraHalfZ, Math.min(maxExtraHalfZ, zCand + jZ));
          const finalZ = isStandingGangway(clampedZ) ? zCand : clampedZ;
          const blk = hasMultiBayStanding ? (finalZ < -gangwayZ ? 0 : finalZ > gangwayZ ? 2 : 1) : 0;
          pushStandingExtra(
            x + jX,
            y,
            finalZ,
            Math.PI / 2,
            rf,
            Math.min(1, env.localLateralNorm) * 0.7,
            env.scarfProb * 0.85,
            blk,
            env.localRowFrac,
            env.radialNorm,
            env.isFullStand
          );
        }
      }

      // Staggered intermediate half-row standing supporters concentrated in the energetic inner core
      // so density ramps smoothly: double-packed core -> single-row standing skirt -> seated fringe
      if (r < rowsEnd - 1) {
        const rfMid = (r + 0.5) / Math.max(1, rowsEnd - 1);
        if (rfMid <= searchDepthMax && searchHalfZ > 0.25) {
          const yMid = tierOffsetY(rfMid, dims.standHeight);
          const xMid = -(dims.standInnerX + tierOffsetDepth(rfMid));
          const denseCount = Math.max(4, Math.floor((searchHalfZ * 2) / standingPitchZ));
          const staggerOffset = standingPitchZ * 0.48;
          for (let dIdx = 0; dIdx < denseCount; dIdx++) {
            const zBase = -searchHalfZ + staggerOffset + dIdx * standingPitchZ;
            if (zBase > searchHalfZ) break;
            if (isStandingGangway(zBase)) continue;
            const lateralNorm = Math.min(1, Math.abs(zBase) / Math.max(0.5, halfSpan));
            const edgeNoise = hashDeterministic(r * 51.3 + dIdx * 19.7 + zBase * 0.47);
            const env = evaluateOrganicCurvaEnvelope(
              lateralNorm,
              rfMid,
              ultrasTierProfile.spanFrac,
              ultrasTierProfile.depthFrac,
              edgeNoise
            );
            if (!env.allowStandingMidRow) continue;
            const jZ = (hashDeterministic(r * 101.7 + dIdx * 23.3) - 0.5) * 0.052;
            const jX = (hashDeterministic(r * 61.3 + dIdx * 41.1) - 0.5) * 0.05;
            const clampedZ = Math.max(-maxExtraHalfZ, Math.min(maxExtraHalfZ, zBase + jZ));
            const finalZ = isStandingGangway(clampedZ) ? zBase : clampedZ;
            const blk = hasMultiBayStanding ? (finalZ < -gangwayZ ? 0 : finalZ > gangwayZ ? 2 : 1) : 0;
            pushStandingExtra(
              xMid + jX,
              yMid,
              finalZ,
              Math.PI / 2,
              rfMid,
              Math.min(1, env.localLateralNorm) * 0.7,
              env.scarfProb * 0.82,
              blk,
              env.localRowFrac,
              env.radialNorm,
              env.isFullStand
            );
          }
        }
      }
    }
  } else if (dims.isAmateurGround) {
    // Amateur ground grass-bank rail spectators along the home goal end & opposite touchline
    for (let c = 0; c < 18; c++) {
      const cf = c / 17;
      const z = -dims.pitchHalfZ * 0.8 + cf * dims.pitchHalfZ * 1.6;
      const edgeDist = Math.abs(cf - 0.5) * 2;
      const isUltraRail = edgeDist <= Math.max(0.32, ultrasTierProfile.spanFrac);
      pushSeat(
        -(dims.standInnerX + 0.8),
        0.35,
        z,
        Math.PI / 2,
        0.15,
        Math.abs(cf - 0.5),
        isUltraRail ? CrowdSection.HomeCurva : CrowdSection.CornerHome,
        !isUltraRail,
        isUltraRail ? 0.48 : 0.24,
        0
      );
      if (isUltraRail && c < 17) {
        const zMid = -dims.pitchHalfZ * 0.8 + ((c + 0.5) / 17) * dims.pitchHalfZ * 1.6;
        pushStandingExtra(-(dims.standInnerX + 0.82), 0.35, zMid, Math.PI / 2, 0.16, Math.abs(cf - 0.5), 0.46, 0);
        pushStandingExtra(-(dims.standInnerX + 1.18), 0.42, z, Math.PI / 2, 0.32, Math.abs(cf - 0.5), 0.44, 0);
      }
    }
    for (let c = 0; c < 20; c++) {
      const cf = c / 19;
      const x = -dims.pitchHalfX * 0.78 + cf * dims.pitchHalfX * 1.56;
      pushSeat(x, 0.35, dims.standInnerZ + 0.9, Math.PI, 0.25, Math.abs(cf - 0.5), CrowdSection.SouthMain, false, 0.26, 1);
    }
  }

  // 4. EAST GOAL STAND (+X, facing -X -> rotY = -Math.PI / 2) — Hosts the Away corner pocket
  // (upper tier on multi-tier bowls when allocation <= 12%, corner block behind goal on single-tier grounds)
  if (dims.hasAwayEndStand) {
    const halfSpan = dims.straightHalfZ - 0.4;
    const eastEndSeatScaleX = computeSeatWidthScale((halfSpan * 2) / Math.max(1, colsEnd - 1));
    const useEastAway = awaySectionFootprint.enabled && awaySectionFootprint.stand === 'east_end';
    const awayEndCf = awaySectionFootprint.endEndCf;
    const awayHalfCf = Math.max(0.05, awayEndCf * 0.5);
    const awayCenterCf = awayHalfCf;
    const awayMinZ = -halfSpan * 0.985;
    const awayMaxZ = Math.max(awayMinZ + 0.4, awaySectionFootprint.dividerZ - 0.24);
    const awayMidZ = (awayMinZ + awayMaxZ) * 0.5;
    const awayHalfW = Math.max(0.5, (awayMaxZ - awayMinZ) * 0.5);
    const awayPitchZ = dims.isAmateurGround ? 0.36 : 0.30;
    const awaySteps = Math.max(3, Math.floor((awayMaxZ - awayMinZ) / awayPitchZ));

    for (let r = 0; r < rowsEnd; r++) {
      const rf = r / Math.max(1, rowsEnd - 1);
      const y = tierOffsetY(rf, dims.awayHeight);
      const x = dims.standInnerX + tierOffsetDepth(rf);
      for (let c = 0; c < colsEnd; c++) {
        if (isEndAisle(c, colsEnd)) continue;
        const cf = c / Math.max(1, colsEnd - 1);
        const z = -halfSpan + cf * halfSpan * 2;
        const edgeDist = Math.abs(cf - 0.5) * 2;
        const blk = endBlockIndex(c, colsEnd);
        const isAwayBlock =
          useEastAway &&
          cf <= awayEndCf &&
          rf >= awaySectionFootprint.minRowFrac - 1e-4 &&
          rf <= awaySectionFootprint.maxRowFrac + 1e-4;
        const awayLocalLat = isAwayBlock
          ? Math.min(1, Math.abs(cf - awayCenterCf) / awayHalfCf)
          : 0;
        pushSeat(
          x,
          y,
          z,
          -Math.PI / 2,
          rf,
          isAwayBlock ? awayLocalLat * 0.85 : edgeDist * 0.8,
          isAwayBlock ? CrowdSection.AwayEnd : CrowdSection.CornerAway,
          !isAwayBlock,
          isAwayBlock ? 0.54 : 0.30,
          blk,
          undefined,
          0,
          awayLocalLat,
          false,
          eastEndSeatScaleX
        );
      }

      if (useEastAway && awayMaxZ > awayMinZ + 0.2) {
        if (rf >= awaySectionFootprint.minRowFrac - 1e-4 && rf <= awaySectionFootprint.maxRowFrac + 1e-4) {
          for (let s = 0; s <= awaySteps; s++) {
            const sf = s / Math.max(1, awaySteps);
            const az = awayMinZ + sf * (awayMaxZ - awayMinZ);
            const localLat = Math.min(1, Math.abs(az - awayMidZ) / awayHalfW);
            const jZ = (hashDeterministic(r * 71.3 + s * 19.1) - 0.5) * 0.045;
            const jX = (hashDeterministic(r * 41.9 + s * 29.3) - 0.5) * 0.05;
            pushAwayStandingExtra(x + jX, y, az + jZ, -Math.PI / 2, rf, localLat, 0.54, 0, false);
          }
        }
        if (r < rowsEnd - 1) {
          const rfMid = (r + 0.5) / Math.max(1, rowsEnd - 1);
          if (rfMid >= awaySectionFootprint.minRowFrac - 1e-4 && rfMid <= awaySectionFootprint.maxRowFrac + 1e-4) {
            const yMid = tierOffsetY(rfMid, dims.awayHeight);
            const xMid = dims.standInnerX + tierOffsetDepth(rfMid);
            const stagger = awayPitchZ * 0.48;
            for (let s = 0; s < awaySteps; s++) {
              const az = awayMinZ + stagger + s * awayPitchZ;
              if (az > awayMaxZ) break;
              const localLat = Math.min(1, Math.abs(az - awayMidZ) / awayHalfW);
              const jZ = (hashDeterministic(r * 97.1 + s * 23.7) - 0.5) * 0.045;
              const jX = (hashDeterministic(r * 53.3 + s * 37.9) - 0.5) * 0.045;
              pushAwayStandingExtra(xMid + jX, yMid, az + jZ, -Math.PI / 2, rfMid, localLat, 0.52, 0, true);
            }
          }
        }
      }
    }
  }

  // 5. FOUR CORNERS — Packed at matching ~0.64 unit seat pitch with crisp mid-corner stair aisle!
  if (dims.hasCorners) {
    const cornerRows = rowsSideline;
    const quadrants: Array<{ sx: -1 | 1; sz: -1 | 1; sec: CrowdSection; skip: boolean }> = [
      { sx: -1, sz: -1, sec: CrowdSection.CornerHome, skip: false },
      { sx: 1, sz: -1, sec: CrowdSection.CornerAway, skip: false },
      { sx: -1, sz: 1, sec: CrowdSection.CornerHome, skip: dims.isBomboneraLayout },
      { sx: 1, sz: 1, sec: CrowdSection.CornerAway, skip: dims.isBomboneraLayout },
    ];

    for (const q of quadrants) {
      if (q.skip) continue;
      const endH = q.sx === 1 ? dims.awayHeight : dims.standHeight;
      const sideH = q.sz === 1 ? dims.southHeight : dims.standHeight;
      for (let r = 0; r < cornerRows; r++) {
        const rf = r / Math.max(1, cornerRows - 1);
        const rad = (dims.isRoundedBowl ? dims.cornerInnerR : 0.24) + tierOffsetDepth(rf);
        // Compute angular seat count from true quarter-arc length so corners match straight stand density 1:1
        const arcLen = Math.PI * 0.5 * rad;
        const stepsThisRow = Math.max(12, Math.round(arcLen / 0.58));
        const cornerSeatScaleX = computeSeatWidthScale(arcLen / stepsThisRow);
        const cornerAisle = stepsThisRow >= 14 ? Math.floor(stepsThisRow * 0.5) : -1;
        for (let a = 0; a < stepsThisRow; a++) {
          if (a === cornerAisle) continue;
          const theta = ((a + 0.5) / stepsThisRow) * (Math.PI * 0.5);
          const blend = theta / (Math.PI * 0.5);
          const maxH = endH + (sideH - endH) * blend;
          const y = tierOffsetY(rf, maxH) + 0.02;
          const cx = q.sx * (dims.straightHalfX + Math.cos(theta) * rad);
          const cz = q.sz * (dims.straightHalfZ + Math.sin(theta) * rad);
          // Face inward toward pitch center
          const rotY = Math.atan2(-cx, -cz);
          const blk = a < cornerAisle ? 0 : 1;
          pushSeat(
            cx,
            y,
            cz,
            rotY,
            rf,
            0.14 + Math.abs(theta - Math.PI * 0.25) * 0.24,
            q.sec,
            true,
            q.sx === -1 ? 0.34 : 0.30,
            blk,
            undefined,
            0,
            0,
            false,
            cornerSeatScaleX
          );
        }
      }
    }
  }
  }

  const count = seats.length;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const rotY = new Float32Array(count);
  const seatScaleX = new Float32Array(count);
  const bowlAngle = new Float32Array(count);
  const phase = new Float32Array(count);
  const freq = new Float32Array(count);
  const fillThreshold = new Float32Array(count);
  const section = new Uint8Array(count);
  const inHomeStandingTerrace = new Uint8Array(count);
  const isWing = new Uint8Array(count);
  const seatBlock = new Uint8Array(count);
  const rowFrac = new Float32Array(count);
  const awayLocalLat = new Float32Array(count);
  const colorBucket = new Uint8Array(count);
  const skinIndex = new Uint8Array(count);
  const seatToScarf = new Int32Array(count);

  // Rank-normalize fillThreshold within each stand section to [0.015, 0.985] so fill order
  // (midfield center lines + HomeCurva + AwayEnd first outside US/CAN; dispersed in US/CAN)
  // is strictly preserved while attendance scales smoothly all the way from 0% to 100% sellouts.
  const sectionBuckets = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const secKey = seats[i].section;
    let bucket = sectionBuckets.get(secKey);
    if (!bucket) {
      bucket = [];
      sectionBuckets.set(secKey, bucket);
    }
    bucket.push(i);
  }
  for (const bucket of sectionBuckets.values()) {
    const len = bucket.length;
    if (len <= 1) continue;
    bucket.sort((a, b) => seats[a].fillThreshold - seats[b].fillThreshold);
    const denom = len - 1;
    for (let r = 0; r < len; r++) {
      seats[bucket[r]].fillThreshold = 0.015 + (r / denom) * 0.97;
    }
  }

  const scarfList: number[] = [];

  for (let i = 0; i < count; i++) {
    const s = seats[i];
    x[i] = s.x;
    y[i] = s.y;
    z[i] = s.z;
    rotY[i] = s.rotY;
    seatScaleX[i] = s.seatScaleX;
    bowlAngle[i] = Math.atan2(s.z, s.x);
    phase[i] = hashDeterministic(i * 19.7 + 3.1) * Math.PI * 2;
    freq[i] = 0.72 + hashDeterministic(i * 31.3 + 7.7) * 0.66;
    fillThreshold[i] = s.fillThreshold;
    section[i] = s.section;
    inHomeStandingTerrace[i] = s.inHomeStandingTerrace;
    isWing[i] = s.isWing;
    seatBlock[i] = s.seatBlock;
    rowFrac[i] = s.rowFrac;
    awayLocalLat[i] = s.awayLocalLat;
    colorBucket[i] = s.colorBucket;
    skinIndex[i] = s.skinIndex;

    if (s.hasScarf) {
      seatToScarf[i] = scarfList.length;
      scarfList.push(i);
    } else {
      seatToScarf[i] = -1;
    }
  }

  const stCount = standingExtras.length;
  const stX = new Float32Array(stCount);
  const stY = new Float32Array(stCount);
  const stZ = new Float32Array(stCount);
  const stRotY = new Float32Array(stCount);
  const stBowlAngle = new Float32Array(stCount);
  const stPhase = new Float32Array(stCount);
  const stFreq = new Float32Array(stCount);
  const stFillThreshold = new Float32Array(stCount);
  const stSeatBlock = new Uint8Array(stCount);
  const stRowFrac = new Float32Array(stCount);
  const stColorBucket = new Uint8Array(stCount);
  const stSkinIndex = new Uint8Array(stCount);
  const stSeatToScarf = new Int32Array(stCount);
  const stScarfList: number[] = [];

  for (let i = 0; i < stCount; i++) {
    const s = standingExtras[i];
    stX[i] = s.x;
    stY[i] = s.y;
    stZ[i] = s.z;
    stRotY[i] = s.rotY;
    stBowlAngle[i] = Math.atan2(s.z, s.x);
    stPhase[i] = hashDeterministic((i + 7919) * 23.3 + 5.7) * Math.PI * 2;
    stFreq[i] = 0.72 + hashDeterministic((i + 7919) * 37.1 + 11.3) * 0.66;
    stFillThreshold[i] = s.fillThreshold;
    stSeatBlock[i] = s.seatBlock;
    stRowFrac[i] = s.rowFrac;
    stColorBucket[i] = s.colorBucket;
    stSkinIndex[i] = s.skinIndex;

    if (s.hasScarf) {
      stSeatToScarf[i] = stScarfList.length;
      stScarfList.push(i);
    } else {
      stSeatToScarf[i] = -1;
    }
  }

  const awCount = awayStandingExtras.length;
  const awX = new Float32Array(awCount);
  const awY = new Float32Array(awCount);
  const awZ = new Float32Array(awCount);
  const awRotY = new Float32Array(awCount);
  const awBowlAngle = new Float32Array(awCount);
  const awPhase = new Float32Array(awCount);
  const awFreq = new Float32Array(awCount);
  const awFillThreshold = new Float32Array(awCount);
  const awSeatBlock = new Uint8Array(awCount);
  const awRowFrac = new Float32Array(awCount);
  const awLocalLat = new Float32Array(awCount);
  const awIsMidRow = new Uint8Array(awCount);
  const awColorBucket = new Uint8Array(awCount);
  const awSkinIndex = new Uint8Array(awCount);
  const awSeatToScarf = new Int32Array(awCount);
  const awScarfList: number[] = [];

  for (let i = 0; i < awCount; i++) {
    const s = awayStandingExtras[i];
    awX[i] = s.x;
    awY[i] = s.y;
    awZ[i] = s.z;
    awRotY[i] = s.rotY;
    awBowlAngle[i] = Math.atan2(s.z, s.x);
    awPhase[i] = hashDeterministic((i + 14923) * 29.1 + 7.3) * Math.PI * 2;
    awFreq[i] = 0.74 + hashDeterministic((i + 14923) * 41.7 + 13.1) * 0.64;
    awFillThreshold[i] = s.fillThreshold;
    awSeatBlock[i] = s.seatBlock;
    awRowFrac[i] = s.rowFrac;
    awLocalLat[i] = s.awayLocalLat;
    awIsMidRow[i] = s.isMidRow;
    awColorBucket[i] = s.colorBucket;
    awSkinIndex[i] = s.skinIndex;

    if (s.hasScarf) {
      awSeatToScarf[i] = awScarfList.length;
      awScarfList.push(i);
    } else {
      awSeatToScarf[i] = -1;
    }
  }

  return {
    count,
    scarfCount: scarfList.length,
    x,
    y,
    z,
    rotY,
    seatScaleX,
    bowlAngle,
    phase,
    freq,
    fillThreshold,
    section,
    inHomeStandingTerrace,
    isWing,
    seatBlock,
    rowFrac,
    awayLocalLat,
    colorBucket,
    skinIndex,
    scarfSeatIndex: Int32Array.from(scarfList),
    seatToScarf,
    homeStandingFootprint,
    awaySectionFootprint,
    standingExtra: {
      count: stCount,
      scarfCount: stScarfList.length,
      x: stX,
      y: stY,
      z: stZ,
      rotY: stRotY,
      bowlAngle: stBowlAngle,
      phase: stPhase,
      freq: stFreq,
      fillThreshold: stFillThreshold,
      seatBlock: stSeatBlock,
      rowFrac: stRowFrac,
      colorBucket: stColorBucket,
      skinIndex: stSkinIndex,
      scarfSeatIndex: Int32Array.from(stScarfList),
      seatToScarf: stSeatToScarf,
    },
    awayStandingExtra: {
      count: awCount,
      scarfCount: awScarfList.length,
      x: awX,
      y: awY,
      z: awZ,
      rotY: awRotY,
      bowlAngle: awBowlAngle,
      phase: awPhase,
      freq: awFreq,
      fillThreshold: awFillThreshold,
      seatBlock: awSeatBlock,
      rowFrac: awRowFrac,
      localLat: awLocalLat,
      isMidRow: awIsMidRow,
      colorBucket: awColorBucket,
      skinIndex: awSkinIndex,
      scarfSeatIndex: Int32Array.from(awScarfList),
      seatToScarf: awSeatToScarf,
    },
    clubTier: effectiveClubTier,
    isDispersedNorthAmerica,
  };
}

export type GoalCelebrationSide = 'home' | 'away' | null;

/**
 * In World Cup tournament mode, splits the entire 3D stadium bowl 50/50 between
 * the two competing nations (West half x < 0 = Home Nation, East half x >= 0 = Opponent Nation).
 */
export function isWorldCupAwayHalfSeat(x: number, section: CrowdSection): boolean {
  if (section === CrowdSection.AwayEnd) return true;
  if (section === CrowdSection.HomeCurva) return false;
  return x >= 0;
}

/**
 * Determines whether a spectator seat belongs to the visiting/away supporter base.
 * - Regular club matches: only `CrowdSection.AwayEnd` represents away fans; all other stands support the home club.
 * - World Cup & Neutral Cup/Playoff/Supercup Finals: 50/50 dual-club bowl split (`isWorldCupAwayHalfSeat`).
 */
export function isFanOnAwaySide(
  section: CrowdSection,
  seatX: number,
  isWorldCup: boolean,
  isNeutralFinal: boolean = false
): boolean {
  if (isWorldCup || isNeutralFinal) return isWorldCupAwayHalfSeat(seatX, section);
  return section === CrowdSection.AwayEnd;
}

/**
 * Resolves a supporter's emotional reaction to an active goal celebration:
 * - `'celebrate'`: their own team scored -> wild jumping, raised scarves, full eruption.
 * - `'conceded'`: the opponent scored -> stunned silence, lowered scarves, no celebration.
 * - `'none'`: no active goal celebration.
 */
export function resolveFanGoalReaction(
  goalSide: GoalCelebrationSide,
  isAwayFan: boolean
): 'celebrate' | 'conceded' | 'none' {
  if (!goalSide) return 'none';
  if (goalSide === 'away') return isAwayFan ? 'celebrate' : 'conceded';
  return isAwayFan ? 'conceded' : 'celebrate';
}

/**
 * Resolves which team is currently celebrating a goal in the live 3D stadium scene.
 * Returns `'home'`, `'away'`, or `null` when no goal celebration is active.
 */
export function resolveLive3DGoalSide(params: {
  isGoal: boolean;
  celebrationTimer?: number;
  celebrationSide?: 'home' | 'away';
  ballInFlight?: boolean;
  ballIsGoalShot?: boolean;
  possessionSide?: 'home' | 'away';
  forcedGoalSide?: GoalCelebrationSide;
  shootoutActive?: boolean;
  shootoutScored?: boolean | null;
  shootoutTaker?: 'home' | 'away';
  outcomeUserGoals?: number;
  outcomeOppGoals?: number;
  subTick?: number;
}): GoalCelebrationSide {
  if (!params.isGoal) return null;
  if (params.shootoutActive && params.shootoutScored === true && params.shootoutTaker) {
    return params.shootoutTaker;
  }
  if ((params.celebrationTimer ?? 0) > 0 && params.celebrationSide) {
    return params.celebrationSide;
  }
  if (params.ballInFlight && params.ballIsGoalShot && params.possessionSide) {
    return params.possessionSide;
  }
  if (params.forcedGoalSide) {
    return params.forcedGoalSide;
  }
  const uGoals = params.outcomeUserGoals ?? 0;
  const oGoals = params.outcomeOppGoals ?? 0;
  if (oGoals > 0 && uGoals === 0) return 'away';
  if (oGoals > uGoals) return 'away';
  if (oGoals > 0 && oGoals === uGoals && ((params.subTick ?? 0) % 2 === 1)) return 'away';
  return 'home';
}

export interface ScorePillAppearance {
  tone: 'user_goal' | 'opp_goal' | 'leading' | 'trailing' | 'derby' | 'neutral';
  pillClassName: string;
  statusTextClassName: string;
  dotClassName: string;
  goalLabel: string;
}

/**
 * Resolves the scoreboard pill color and status label from the player's perspective
 * (accounting for away-host perspective flips) so opponent goals / trailing scores
 * never flash green and user goals / leads never flash red.
 */
export function resolveScorePillTone(params: {
  matchPhase: string;
  isLive: boolean;
  isDerby: boolean;
  userGoals: number;
  oppGoals: number;
  userSideOnPitch?: 'home' | 'away';
  goalSide?: GoalCelebrationSide;
  result?: 'W' | 'D' | 'L';
}): ScorePillAppearance {
  const isFlipped = params.userSideOnPitch === 'away';
  const viewerGoals = isFlipped ? params.oppGoals : params.userGoals;
  const rivalGoals = isFlipped ? params.userGoals : params.oppGoals;
  const viewerIsWinning = params.result ? params.result === 'W' : viewerGoals > rivalGoals;
  const viewerIsLosing = params.result ? params.result === 'L' : viewerGoals < rivalGoals;

  if (params.matchPhase === 'goal') {
    const scoredSide = params.goalSide;
    const isUserGoal =
      scoredSide === 'home'
        ? !isFlipped
        : scoredSide === 'away'
        ? isFlipped
        : viewerIsWinning
        ? true
        : viewerIsLosing
        ? false
        : viewerGoals > 0;

    if (isUserGoal) {
      return {
        tone: 'user_goal',
        pillClassName: 'bg-emerald-600 text-white',
        statusTextClassName: 'text-emerald-700',
        dotClassName: 'bg-emerald-500 animate-pulse',
        goalLabel: 'Goal',
      };
    }
    return {
      tone: 'opp_goal',
      pillClassName: 'bg-rose-600 text-white',
      statusTextClassName: 'text-rose-700',
      dotClassName: 'bg-rose-500 animate-pulse',
      goalLabel: 'Conceded',
    };
  }

  if (params.isLive) {
    if (viewerIsWinning) {
      return {
        tone: 'leading',
        pillClassName: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        statusTextClassName: params.isDerby ? 'text-amber-700' : 'text-emerald-700',
        dotClassName: 'bg-emerald-500 animate-pulse',
        goalLabel: 'Goal',
      };
    }
    if (viewerIsLosing) {
      return {
        tone: 'trailing',
        pillClassName: 'bg-rose-50 text-rose-800 border border-rose-200',
        statusTextClassName: params.isDerby ? 'text-amber-700' : 'text-rose-700',
        dotClassName: 'bg-rose-500 animate-pulse',
        goalLabel: 'Conceded',
      };
    }
    if (params.isDerby) {
      return {
        tone: 'derby',
        pillClassName: 'bg-amber-500 text-white',
        statusTextClassName: 'text-amber-700',
        dotClassName: 'bg-amber-500 animate-pulse',
        goalLabel: 'Goal',
      };
    }
  }

  return {
    tone: 'neutral',
    pillClassName: 'bg-[#F3F1EC] text-[#18191F]',
    statusTextClassName: params.isLive ? 'text-emerald-700' : 'text-[#4B5563]',
    dotClassName: 'bg-emerald-500 animate-pulse',
    goalLabel: 'Goal',
  };
}

/**
 * Evaluates whether seat index `i` is occupied under the current matchday attendance
 * profile, stadium fan policy, and per-matchday organic pocket spread (used by zero-teardown `updateCrowdInPlace`).
 */
export function isSeatOccupied(
  layout: StadiumSeatLayoutBuffers,
  index: number,
  seatProfile: SeatOccupancyProfile,
  stadiumPolicy: string,
  emptyBowl: boolean,
  matchdaySpreadSeed: number = 0,
  isWorldCup: boolean = false,
  rareEventType?: RareStadiumEventType | null,
  awayCurvaProfile?: AwayCurvaProfile | null,
  isNeutralFinal: boolean = false
): boolean {
  if (emptyBowl) return false;
  if (rareEventType === 'stadium_ban') return false;

  const sec = layout.section[index] as CrowdSection;
  if (rareEventType === 'ultra_strike' && sec === CrowdSection.HomeCurva) {
    return false;
  }

  const totalRatio = seatProfile.totalRatio;
  if (totalRatio <= 0) return false;

  const wing = layout.isWing[index] === 1;

  // Natural stadium-wide spread: lower prime rows fill densely while upper rows, outer wings,
  // and corners organically disperse into pockets & pairs with empty dark seat buckets visible,
  // while Home Curva (Fan Section) stays cohesive and Away End fluctuates realistically per match!
  const policySideBoost =
    stadiumPolicy === 'family' ? 0.08 : stadiumPolicy === 'commercial' ? 0.06 : 0;
  const isLowerLeague = !isWorldCup && !isNeutralFinal && (layout.clubTier ?? 1) >= 3;
  const isNorthAmericaDispersed = !isWorldCup && !isNeutralFinal && Boolean(layout.isDispersedNorthAmerica);

  // Above 82% attendance, smoothly lift lower-league, North-America, and commercial section discounts
  // so a 95%-full stadium packs wings, corners, and Home Curva with only sparse ~2-4% vacancies.
  const highOccBlend = totalRatio > 0.82 ? Math.min(1, (totalRatio - 0.82) / 0.13) : 0;
  const highOccSmooth = highOccBlend * highOccBlend * (3 - 2 * highOccBlend);
  const packedSectionFloor = Math.min(1, totalRatio + 0.022);
  const liftForHighOcc = (fill: number, weight: number = 1) =>
    highOccSmooth > 0
      ? Math.min(1, fill + Math.max(0, packedSectionFloor - fill) * highOccSmooth * weight)
      : fill;

  const northMidFill = liftForHighOcc(
    isNorthAmericaDispersed
      ? Math.min(1, Math.max(0, totalRatio * 1.02) + policySideBoost * 0.4)
      : isLowerLeague
      ? Math.min(1, Math.max(seatProfile.oppositeMidfieldFill + 0.05, totalRatio * 1.08 + 0.08) + (stadiumPolicy === 'commercial' ? 0.04 : 0))
      : Math.min(1, seatProfile.oppositeMidfieldFill + (stadiumPolicy === 'commercial' ? 0.04 : 0.02)),
    1.0
  );
  const southMidFill = liftForHighOcc(
    isNorthAmericaDispersed
      ? Math.min(1, Math.max(0, totalRatio * 1.02) + policySideBoost * 0.4)
      : isLowerLeague
      ? Math.min(1, Math.max(seatProfile.mainMidfieldFill + 0.06, totalRatio * 1.10 + 0.09) + (stadiumPolicy === 'commercial' ? 0.04 : 0))
      : Math.min(1, seatProfile.mainMidfieldFill + (stadiumPolicy === 'commercial' ? 0.04 : 0.03)),
    1.0
  );
  const northWingFill = liftForHighOcc(
    isNorthAmericaDispersed
      ? Math.min(1, Math.max(0, totalRatio * 0.96) + policySideBoost * 0.4)
      : isLowerLeague
      ? Math.min(1, Math.max(seatProfile.oppositeWingFill * 0.72, totalRatio * 0.56) + policySideBoost * 0.5)
      : Math.min(1, Math.max(seatProfile.oppositeWingFill, totalRatio * 0.62) + policySideBoost * 0.6),
    0.98
  );
  const southWingFill = liftForHighOcc(
    isNorthAmericaDispersed
      ? Math.min(1, Math.max(0, totalRatio * 0.96) + policySideBoost * 0.4)
      : isLowerLeague
      ? Math.min(1, Math.max(seatProfile.mainWingFill * 0.74, totalRatio * 0.58) + policySideBoost * 0.5)
      : Math.min(1, Math.max(seatProfile.mainWingFill, totalRatio * 0.64) + policySideBoost * 0.6),
    0.98
  );
  const cornerSpreadFill = liftForHighOcc(
    isNorthAmericaDispersed
      ? Math.min(1, Math.max(0, totalRatio * 0.90) + (stadiumPolicy === 'family' ? 0.04 : 0))
      : isLowerLeague
      ? Math.min(1, Math.max(seatProfile.cornerFill * 0.68, totalRatio * 0.48) + (stadiumPolicy === 'family' ? 0.04 : 0))
      : Math.min(1, Math.max(seatProfile.cornerFill, totalRatio * 0.54) + (stadiumPolicy === 'family' ? 0.04 : 0)),
    0.96
  );

  let sectionFill = southMidFill;
  let awayEnvelopePenalty = 0;
  if (sec === CrowdSection.HomeCurva) {
    const baseHomeCurva = isLowerLeague
      ? Math.min(1, Math.max(seatProfile.homeEndFill, totalRatio * 0.98 + 0.24))
      : seatProfile.homeEndFill;
    sectionFill =
      isNeutralFinal
        ? Math.max(0.95, seatProfile.homeEndFill)
        : stadiumPolicy === 'ultras'
        ? Math.min(1, baseHomeCurva * 1.14 + 0.06)
        : stadiumPolicy === 'commercial'
        ? liftForHighOcc(Math.max(0.22, baseHomeCurva * 0.76), 0.96)
        : baseHomeCurva;
  } else if (sec === CrowdSection.AwayEnd) {
    // Honor dynamic per-matchday away turnout + country/tier/club away-curva footprint!
    // Neutral Finals & World Cup matches always grant an equal 50/50 sellout allocation.
    if (isWorldCup || isNeutralFinal) {
      sectionFill = Math.max(0.95, seatProfile.awayEndFill);
    } else if (awayCurvaProfile) {
      sectionFill = Math.min(1, seatProfile.awayEndFill * awayCurvaProfile.turnoutScale);
      if (awayCurvaProfile.spanFrac < 0.94 || awayCurvaProfile.depthFrac < 0.94) {
        const edgeNoise = hashDeterministic(index * 23.1 + layout.x[index] * 0.43 + layout.z[index] * 0.37);
        const minAwayRf = layout.awaySectionFootprint?.minRowFrac || 0;
        const spanAwayRf = Math.max(0.05, (layout.awaySectionFootprint?.maxRowFrac ?? 1) - minAwayRf);
        const localAwayRf = Math.max(0, Math.min(1, (layout.rowFrac[index] - minAwayRf) / spanAwayRf));
        const env = evaluateOrganicCurvaEnvelope(
          layout.awayLocalLat[index],
          localAwayRf,
          awayCurvaProfile.spanFrac,
          awayCurvaProfile.depthFrac,
          edgeNoise
        );
        if (!env.isCurvaSeat) {
          // Smooth organic feathering outside a compact/small away curva instead of a hard box cutoff
          awayEnvelopePenalty = Math.min(0.88, 0.34 + Math.max(0, env.radialNorm - 1.0) * 0.55);
        } else {
          awayEnvelopePenalty = Math.max(0, env.radialNorm - 0.74) * 0.28;
        }
      }
    } else {
      sectionFill = seatProfile.awayEndFill;
    }
  } else if (sec === CrowdSection.NorthMain) {
    sectionFill = wing ? northWingFill : northMidFill;
  } else if (sec === CrowdSection.SouthMain) {
    sectionFill = wing ? southWingFill : southMidFill;
  } else {
    sectionFill = cornerSpreadFill;
  }

  if (rareEventType === 'club_legend_testimonial') {
    // Festive farewell surge scales proportionally with actual crowd turnout (never packing a 5%-full lower-tier bowl to 100%)
    const legendBoost = sec === CrowdSection.AwayEnd ? 1.04 : 1.12;
    const legendExtra = sec === CrowdSection.AwayEnd ? 0 : Math.min(0.06, totalRatio * 0.12);
    sectionFill = Math.min(1, sectionFill * legendBoost + legendExtra);
  }

  // Per-matchday organic pocket & ring dispersion:
  // Prevents crowds from turning on/off as a rigid front-to-back sheet when attendance fluctuates slightly.
  // Fades cleanly to 0 at >=94% section fill so 95%+ matches pack tightly with no artificial empty pockets!
  let adjustedThreshold = Math.min(0.995, layout.fillThreshold[index] + awayEnvelopePenalty);
  if (matchdaySpreadSeed !== 0 && sectionFill > 0.04 && sectionFill < 0.94) {
    const selloutFade = Math.min(1, (0.94 - sectionFill) / 0.18);
    const secSpreadWeight =
      sec === CrowdSection.HomeCurva
        ? 0.35
        : sec === CrowdSection.AwayEnd
        ? 0.52
        : wing || sec === CrowdSection.CornerHome || sec === CrowdSection.CornerAway
        ? 1.08
        : 0.90;
    const angle = layout.bowlAngle[index];
    const block = layout.seatBlock[index];
    const pocketWave =
      Math.sin(angle * 3.0 + matchdaySpreadSeed * 1.73) * 0.075 +
      Math.cos(block * 1.85 - matchdaySpreadSeed * 2.17) * 0.065;
    const microScatter =
      (hashDeterministic(index * 13.7 + matchdaySpreadSeed * 19.3) - 0.5) * 0.19;
    adjustedThreshold = Math.max(
      0.01,
      Math.min(0.995, adjustedThreshold + (pocketWave + microScatter) * secSpreadWeight * selloutFade)
    );
  }

  return adjustedThreshold <= sectionFill;
}

/**
 * Evaluates whether a dense standing-terrace-only supporter slot (`layout.standingExtra`) is occupied.
 * Always returns `false` when `ultrasStandingSection` is disabled, on empty bowls, stadium bans, or ultra strikes.
 */
export function isStandingExtraOccupied(
  layout: StadiumSeatLayoutBuffers,
  extraIndex: number,
  seatProfile: SeatOccupancyProfile,
  stadiumPolicy: string,
  emptyBowl: boolean,
  ultrasStandingSection: boolean,
  matchdaySpreadSeed: number = 0,
  _isWorldCup: boolean = false,
  rareEventType?: RareStadiumEventType | null
): boolean {
  if (!ultrasStandingSection) return false;
  if (emptyBowl) return false;
  if (rareEventType === 'stadium_ban' || rareEventType === 'ultra_strike') return false;
  if (seatProfile.totalRatio <= 0) return false;

  const extra = layout.standingExtra;
  if (extraIndex < 0 || extraIndex >= extra.count) return false;

  // Attendance-realistic standing-terrace density:
  // - Low attendance (e.g. 3–15%): only a tight front-center capo core packs shoulder-to-shoulder
  // - Mid attendance (35–65%): lower/middle terrace fills tightly while upper rails stay visibly open
  // - High attendance / sellout (86–100%): packs into a solid shoulder-to-shoulder European wall
  const rawTotal = Math.max(0, Math.min(1, seatProfile.totalRatio));
  const policyMult =
    stadiumPolicy === 'ultras'
      ? 1.12
      : stadiumPolicy === 'commercial'
      ? 0.68
      : 1.0;
  const selloutSurge = rawTotal > 0.86 ? ((rawTotal - 0.86) / 0.14) * 0.12 : 0;
  let sectionFill = Math.min(
    1,
    Math.pow(rawTotal, 0.88) * 1.04 * policyMult + selloutSurge
  );

  if (rareEventType === 'club_legend_testimonial') {
    const legendExtra = Math.min(0.06, rawTotal * 0.12);
    sectionFill = Math.min(1, sectionFill * 1.12 + legendExtra);
  }

  let adjustedThreshold = extra.fillThreshold[extraIndex];
  if (matchdaySpreadSeed !== 0 && sectionFill > 0.04 && sectionFill < 0.92) {
    const selloutFade = Math.min(1, (0.92 - sectionFill) / 0.24);
    const angle = extra.bowlAngle[extraIndex];
    const block = extra.seatBlock[extraIndex];
    const pocketWave =
      Math.sin(angle * 3.0 + matchdaySpreadSeed * 1.73) * 0.06 +
      Math.cos(block * 1.85 - matchdaySpreadSeed * 2.17) * 0.05;
    const microScatter =
      (hashDeterministic((extraIndex + 5003) * 13.7 + matchdaySpreadSeed * 19.3) - 0.5) * 0.16;
    adjustedThreshold = Math.max(
      0.01,
      Math.min(0.99, adjustedThreshold + (pocketWave + microScatter) * 0.28 * selloutFade)
    );
  }

  return adjustedThreshold <= sectionFill;
}

/**
 * Evaluates whether a dense standing-terrace Away Curva supporter slot (`layout.awayStandingExtra`)
 * is occupied on the current matchday. Dynamically respects country fan culture (zero in USA/CAN/AUS/ARG domestic),
 * visiting club tier/stature (big away curva vs small-town pocket vs reserve team), organic dome feathering,
 * and live matchday away turnout (`seatProfile.awayEndFill`).
 */
export function isAwayStandingExtraOccupied(
  layout: StadiumSeatLayoutBuffers,
  awayExtraIndex: number,
  seatProfile: SeatOccupancyProfile,
  emptyBowl: boolean,
  awayCurvaProfile?: AwayCurvaProfile | null,
  matchdaySpreadSeed: number = 0,
  isWorldCup: boolean = false,
  rareEventType?: RareStadiumEventType | null,
  isNeutralFinal: boolean = false
): boolean {
  if (emptyBowl) return false;
  if (rareEventType === 'stadium_ban') return false;
  if (isWorldCup || isNeutralFinal) return false;
  if (seatProfile.totalRatio <= 0) return false;
  if (!awayCurvaProfile || !awayCurvaProfile.allowAwayStanding) return false;

  const extra = layout.awayStandingExtra;
  if (awayExtraIndex < 0 || awayExtraIndex >= extra.count) return false;

  const lat = extra.localLat[awayExtraIndex];
  const rf = extra.rowFrac[awayExtraIndex];
  const isMid = extra.isMidRow[awayExtraIndex] === 1;
  const edgeNoise = hashDeterministic(
    (awayExtraIndex + 9011) * 17.3 + extra.x[awayExtraIndex] * 0.53 + extra.z[awayExtraIndex] * 0.41
  );
  const env = evaluateOrganicCurvaEnvelope(
    lat,
    rf,
    awayCurvaProfile.spanFrac,
    awayCurvaProfile.depthFrac,
    edgeNoise
  );
  if (isMid ? !env.allowStandingMidRow : !env.allowStandingBase) {
    return false;
  }

  const rawAway = Math.max(0, Math.min(1, seatProfile.awayEndFill * awayCurvaProfile.turnoutScale));
  if (rawAway <= 0.04) return false;

  // Big away curvas pack shoulder-to-shoulder cleanly; smaller away curvas feather smoothly outward
  const selloutSurge = rawAway > 0.84 ? ((rawAway - 0.84) / 0.16) * 0.14 : 0;
  const cultureDensityMult =
    awayCurvaProfile.culture === 'strong_curva'
      ? 1.06
      : awayCurvaProfile.culture === 'organized_no_pyro'
      ? 1.02
      : 0.88;
  const sectionFill = Math.min(
    1,
    Math.pow(rawAway, 0.88) * cultureDensityMult + selloutSurge
  );

  // Use local dome coordinates for compact away curves so small away groups still pack tightly at their front core
  const edgeFeather = env.isFullStand
    ? extra.fillThreshold[awayExtraIndex]
    : Math.min(
        0.99,
        Math.min(1.12, env.localRowFrac) * 0.34 +
          Math.max(0, env.radialNorm - 0.28) * 0.58 +
          extra.fillThreshold[awayExtraIndex] * 0.26
      );

  let adjustedThreshold = edgeFeather;
  if (matchdaySpreadSeed !== 0 && sectionFill > 0.05 && sectionFill < 0.92) {
    const selloutFade = Math.min(1, (0.92 - sectionFill) / 0.24);
    const microScatter =
      (hashDeterministic((awayExtraIndex + 12007) * 13.7 + matchdaySpreadSeed * 19.3) - 0.5) * 0.18;
    adjustedThreshold = Math.max(
      0.01,
      Math.min(0.99, adjustedThreshold + microScatter * 0.32 * selloutFade)
    );
  }

  return adjustedThreshold <= sectionFill;
}

export type UltraChantRoutine = 'bounce' | 'sway' | 'scarf_wall' | 'call_response';

export interface UltraChantPhaseState {
  routine: UltraChantRoutine;
  bounceWeight: number;
  swayWeight: number;
  scarfWeight: number;
  callResponseWeight: number;
  /** Shared Capo bass-drum transient pulse (0..1) */
  drumBeatPulse: number;
  /** Shared Capo bass-drum angular phase in radians */
  drumPhase: number;
}

export interface InstancedFanMotionSample {
  /** Vertical jump / stand-up displacement in world units (0 = grounded/seated) */
  jumpY: number;
  /** Overhead scarf raise intensity (0..1) */
  scarfLift: number;
  /** Overhead scarf roll/wave tilt in radians */
  scarfTilt: number;
  /** Lateral shoulder-to-shoulder torso sway in radians */
  bodySway: number;
  /** Forward lean toward the pitch in radians (positive = lean forward, negative = chest up) */
  pitchLean: number;
  /** Volume-preserving vertical squash/stretch multiplier around 1.0 */
  squashY: number;
  /** Relative head yaw offset in radians (organic looking/chatting before live ball-tracking blend) */
  headYaw: number;
}

/**
 * Resolves the active Capo-led choreography routine for an ultra terrace section.
 * Smoothly crossfades through 4 authentic European ultra routines on a 48s cycle:
 * 1. Unified rhythmic drum bounce ("Wer nicht hüpft")
 * 2. Synchronized arm-in-arm lateral terrace sway ("Schunkeln / Poznan")
 * 3. Sweeping overhead scarf wall ("Schalparade")
 * 4. Alternating front/back & wing call-and-response surges
 */
const ULTRA_CHANT_ROUTINES: readonly UltraChantRoutine[] = [
  'bounce',
  'sway',
  'scarf_wall',
  'call_response',
];

export function resolveUltraChantPhase(
  tSec: number,
  isLive: boolean,
  isGoal: boolean,
  cycleOffsetSec: number = 0,
  out?: UltraChantPhaseState,
  overrideDrumPhase?: number
): UltraChantPhaseState {
  const beatHz = isGoal ? 2.85 : isLive ? 2.35 : 1.95;
  const drumPhase =
    overrideDrumPhase !== undefined ? overrideDrumPhase : tSec * beatHz * Math.PI * 2;
  const rawCycles =
    overrideDrumPhase !== undefined ? overrideDrumPhase / (Math.PI * 2) : tSec * beatHz;
  const beatFrac = ((rawCycles % 1) + 1) % 1;
  const drumBeatPulse = Math.exp(-beatFrac * 6.5);

  if (isGoal) {
    if (out) {
      out.routine = 'bounce';
      out.bounceWeight = 1;
      out.swayWeight = 0.25;
      out.scarfWeight = 0.9;
      out.callResponseWeight = 0;
      out.drumBeatPulse = drumBeatPulse;
      out.drumPhase = drumPhase;
      return out;
    }
    return {
      routine: 'bounce',
      bounceWeight: 1,
      swayWeight: 0.25,
      scarfWeight: 0.9,
      callResponseWeight: 0,
      drumBeatPulse,
      drumPhase,
    };
  }

  const slotLen = 12.0;
  const cycleLen = slotLen * 4;
  const fadeLen = 1.6;
  const raw = (tSec + cycleOffsetSec) % cycleLen;
  const local = raw < 0 ? raw + cycleLen : raw;

  const slotIdx = Math.floor(local / slotLen) % 4;
  const inSlot = local - slotIdx * slotLen;

  let w0 = 0;
  let w1 = 0;
  let w2 = 0;
  let w3 = 0;
  if (inSlot < fadeLen) {
    const u = inSlot / fadeLen;
    const smooth = u * u * (3 - 2 * u);
    const prevIdx = (slotIdx + 3) % 4;
    if (slotIdx === 0) w0 = smooth;
    else if (slotIdx === 1) w1 = smooth;
    else if (slotIdx === 2) w2 = smooth;
    else w3 = smooth;
    const inv = 1 - smooth;
    if (prevIdx === 0) w0 = inv;
    else if (prevIdx === 1) w1 = inv;
    else if (prevIdx === 2) w2 = inv;
    else w3 = inv;
  } else {
    if (slotIdx === 0) w0 = 1;
    else if (slotIdx === 1) w1 = 1;
    else if (slotIdx === 2) w2 = 1;
    else w3 = 1;
  }

  const routine = ULTRA_CHANT_ROUTINES[slotIdx];
  if (out) {
    out.routine = routine;
    out.bounceWeight = w0;
    out.swayWeight = w1;
    out.scarfWeight = w2;
    out.callResponseWeight = w3;
    out.drumBeatPulse = drumBeatPulse;
    out.drumPhase = drumPhase;
    return out;
  }
  return {
    routine,
    bounceWeight: w0,
    swayWeight: w1,
    scarfWeight: w2,
    callResponseWeight: w3,
    drumBeatPulse,
    drumPhase,
  };
}

const _fallbackChantScratch: UltraChantPhaseState = {
  routine: 'bounce',
  bounceWeight: 1,
  swayWeight: 0,
  scarfWeight: 0,
  callResponseWeight: 0,
  drumBeatPulse: 0,
  drumPhase: 0,
};

const BOUNCE_CROSSOVER = -0.18;
const BOUNCE_AIR_INV = 1 / (1 - BOUNCE_CROSSOVER);
const BOUNCE_KNEE_INV = 1 / (1 + BOUNCE_CROSSOVER);

/**
 * C1-continuous buoyant jump arc from sin(theta) in [-1, 1]:
 * Seamless crossover at sin = -0.18 eliminates flat dead-pauses between hops while
 * preserving zero takeoff/landing velocity discontinuity and lush apex hang-time.
 */
function smoothBounceArc(sinVal: number): number {
  if (sinVal <= BOUNCE_CROSSOVER) return 0;
  const u = (sinVal - BOUNCE_CROSSOVER) * BOUNCE_AIR_INV;
  return u * u * (2.15 - 1.15 * u);
}

/**
 * Smooth elastic knee-compression curve meeting smoothBounceArc at sin = -0.18
 * with zero derivative kink so landing flows straight into knee load and rebound.
 */
function smoothKneeLoad(sinVal: number): number {
  if (sinVal >= BOUNCE_CROSSOVER) return 0;
  const k = (BOUNCE_CROSSOVER - sinVal) * BOUNCE_KNEE_INV;
  return k * k * (2.0 - k);
}

/**
 * High-speed, zero-allocation column-major 4x4 TRS matrix writer matching
 * Three.js Euler order 'YXZ' (R = Ry * Rx * Rz) directly into an InstancedMesh buffer.
 * Eliminates per-fan Object3D/Euler/Quaternion/Matrix4.compose overhead for silky 60-120fps.
 */
export function writeYXZInstanceMatrix(
  out: Float32Array | number[],
  offset: number,
  px: number,
  py: number,
  pz: number,
  rx: number,
  cosY: number,
  sinY: number,
  rz: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const cx = Math.cos(rx);
  const sinX = Math.sin(rx);
  const cz = Math.cos(rz);
  const sinZ = Math.sin(rz);

  const ce = cosY * cz;
  const cf = cosY * sinZ;
  const de = sinY * cz;
  const df = sinY * sinZ;

  out[offset] = (ce + df * sinX) * sx;
  out[offset + 1] = cx * sinZ * sx;
  out[offset + 2] = (cf * sinX - de) * sx;
  out[offset + 3] = 0;

  out[offset + 4] = (de * sinX - cf) * sy;
  out[offset + 5] = cx * cz * sy;
  out[offset + 6] = (df + ce * sinX) * sy;
  out[offset + 7] = 0;

  out[offset + 8] = cx * sinY * sz;
  out[offset + 9] = -sinX * sz;
  out[offset + 10] = cx * cosY * sz;
  out[offset + 11] = 0;

  out[offset + 12] = px;
  out[offset + 13] = py;
  out[offset + 14] = pz;
  out[offset + 15] = 1;
}

function writeMotionSample(
  out: InstancedFanMotionSample | undefined,
  jumpY: number,
  scarfLift: number,
  scarfTilt: number,
  bodySway: number,
  pitchLean: number,
  squashY: number,
  headYaw: number
): InstancedFanMotionSample {
  if (out) {
    out.jumpY = jumpY;
    out.scarfLift = scarfLift;
    out.scarfTilt = scarfTilt;
    out.bodySway = bodySway;
    out.pitchLean = pitchLean;
    out.squashY = squashY;
    out.headYaw = headYaw;
    return out;
  }
  return { jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw };
}

/**
 * Computes realistic per-fan 3D motion for GPU InstancedMesh animation ticks.
 *
 * Distinct, football-authentic crowd behavior by section:
 * - **Home Curva (Ultra Section)**: Capo & bass-drum synchronized choreography cycling smoothly
 *   through unified elastic bounce (C1 parabolic arcs + radial capo wave lag),
 *   arm-in-arm lateral terrace sway, overhead scarf wall waves, and call-and-response surges.
 * - **Away End**: Independent traveling-supporter chant rhythm & gritty elastic bounce/sway, exploding
 *   on away goals and falling silent on home goals.
 * - **General Seated Stands (North/South Main & Corners)**: Flowing, coherent stadium-wide ripples
 *   with buoyant elastic hops, sweeping "La Ola" waves, forward anticipation lean on attacking danger,
 *   localized stand-up cheering pockets, and full-bowl standing eruptions on home goals.
 *
 * Goal celebrations are strictly side-aware: conceding stands immediately drop into stunned stillness.
 */
export function evaluateInstancedFanWave(
  bowlAngle: number,
  phase: number,
  freq: number,
  section: CrowdSection,
  tSec: number,
  isLive: boolean,
  isGoal: boolean,
  isUltrasPolicy: boolean,
  rowFrac: number = 0.5,
  goalSide?: GoalCelebrationSide,
  isAwayFanOverride?: boolean,
  ballDanger: number = 0,
  awayChantIntensity: number = 1.0,
  out?: InstancedFanMotionSample,
  precomputedHomeChant?: UltraChantPhaseState,
  precomputedAwayChant?: UltraChantPhaseState,
  mainStandEnergyMult: number = 1.0,
  scarfBalanceMult: number = 1.0
): InstancedFanMotionSample {
  const clampedRow = Math.max(0, Math.min(1, rowFrac));
  const clampedFreq = Math.max(0.55, Math.min(1.65, freq));
  const clampedDanger = Math.max(0, Math.min(1, ballDanger));
  const mainEnergy = Math.max(0.45, Math.min(1.85, mainStandEnergyMult));
  const scarfMult = Math.max(0.35, Math.min(1.65, scarfBalanceMult));

  const isAwayFan =
    typeof isAwayFanOverride === 'boolean'
      ? isAwayFanOverride
      : section === CrowdSection.AwayEnd;
  const effectiveGoalSide: GoalCelebrationSide = isGoal
    ? goalSide === undefined
      ? 'home'
      : goalSide
    : null;
  const goalReaction = resolveFanGoalReaction(effectiveGoalSide, isAwayFan);

  // Conceding side reaction: stunned quiet stands, slumped posture, scarves lowered
  if (goalReaction === 'conceded') {
    const subtleBreath = Math.abs(Math.sin(tSec * 1.15 * clampedFreq + phase)) * 0.008;
    const slumpHeadYaw = Math.sin(phase * 1.9) * 0.06;
    return writeMotionSample(out, subtleBreath, 0, 0, 0, 0.075, 0.96, slumpHeadYaw);
  }

  const celebratingGoal = goalReaction === 'celebrate';

  // Deterministic individual enthusiasm personality (0..1) and independent scarf-preference seed (0..1)
  const personalitySeed = 0.5 + 0.5 * Math.sin(phase * 3.17 + clampedFreq * 7.43);
  const scarfHolderBias = 0.5 + 0.5 * Math.cos(phase * 5.29 - clampedFreq * 4.13 + bowlAngle * 3.1);

  // =========================================================================
  // 1. HOME CURVA (ULTRA SECTION) — LIQUID CAPO-LED BOUNCE & BALANCED SCARVES
  // =========================================================================
  if (section === CrowdSection.HomeCurva) {
    const chant =
      precomputedHomeChant ??
      resolveUltraChantPhase(tSec, isLive, celebratingGoal, 0, _fallbackChantScratch);

    // Musical harmonic locking to the Capo bass drum:
    // ~22% calmer upper/outer supporters bounce half-time (0.5x),
    // ~58% core terrace ultras lock solidly on-beat (1.0x),
    // ~20% wild front-core ultras pump on energetic 1.5x double-time
    const harmonicMult =
      clampedFreq < 0.86 ? 0.5 : clampedFreq > 1.2 ? 1.5 : 1.0;

    // Coherent radial wave lag from front-center capo podium + light organic human offset
    const capoLag = Math.abs(bowlAngle) * 1.45 + clampedRow * 1.10 + phase * 0.22;
    const beatAngle = chant.drumPhase * harmonicMult - capoLag;
    const beatSin = Math.sin(beatAngle);
    const groundedAir = smoothBounceArc(beatSin);
    const kneeLoad = smoothKneeLoad(beatSin);

    // Front/central ultras jump with highest energy; upper fringe tapers slightly for natural terrace silhouette
    const terraceCoreBias = 1.1 - clampedRow * 0.15;

    // Individual excitement tiers within the ultra block (cohesive athletic wall, no sky-high outliers)
    let ampMult: number;
    if (personalitySeed < 0.18) {
      ampMult = 0.60 + (personalitySeed / 0.18) * 0.18;
    } else if (personalitySeed < 0.66) {
      ampMult = 0.88 + ((personalitySeed - 0.18) / 0.48) * 0.20;
    } else {
      ampMult = 1.08 + ((personalitySeed - 0.66) / 0.34) * 0.16;
    }

    const energy = celebratingGoal ? 2.85 : isLive ? 2.28 : 1.44;
    const policyMult = (isUltrasPolicy ? 1.12 : 1.0) * (0.9 + mainEnergy * 0.1);

    // Routine-specific vertical jump amplitude modulation:
    // 'bounce' is pure hands-up terrace jumping with strongest elastic vertical pop;
    // 'sway' is arm-in-arm lateral rhythm; 'scarf_wall' is proud overhead display; 'call_response' surges in waves
    const callMask =
      0.32 +
      0.78 *
        (0.5 +
          0.5 *
            Math.sin(chant.drumPhase * 0.25 - clampedRow * 3.0 - bowlAngle * 2.2));
    const routineJumpGain =
      chant.bounceWeight * 1.14 +
      chant.swayWeight * 0.52 +
      chant.scarfWeight * 0.62 +
      chant.callResponseWeight * callMask;

    // Flowing terrace wave crest sweeping smoothly across the block
    const terraceWave =
      0.86 +
      0.28 *
        (0.5 + 0.5 * Math.sin(tSec * (celebratingGoal ? 4.8 : isLive ? 3.2 : 2.2) - bowlAngle * 3.8 - clampedRow * 2.1));

    const jumpY =
      groundedAir *
      0.28 *
      energy *
      policyMult *
      ampMult *
      terraceCoreBias *
      routineJumpGain *
      terraceWave;

    // Arm-in-arm synchronized lateral terrace sway (prominent during 'sway', lively during goal limbs)
    const swayPhase =
      chant.drumPhase * 0.5 - bowlAngle * 0.85 - clampedRow * 0.35 + phase * 0.08;
    const swaySin = Math.sin(swayPhase);
    const swayAmp = celebratingGoal
      ? 0.23 + ampMult * 0.05
      : chant.swayWeight * (0.25 + ampMult * 0.05) * policyMult +
        chant.bounceWeight * 0.056 +
        chant.scarfWeight * 0.085 +
        chant.callResponseWeight * 0.078;
    const bodySway = swaySin * swayAmp;

    // Forward pitch lean: slight anticipatory dip on knee load + buoyant upright lift on apex
    const beatLean = groundedAir * 0.065 - kneeLoad * 0.035;
    const pitchLean = celebratingGoal
      ? 0.11 + groundedAir * 0.09
      : chant.bounceWeight * (0.03 + beatLean) +
        chant.swayWeight * (0.02 + Math.abs(swaySin) * 0.032) +
        chant.scarfWeight * -0.045 +
        chant.callResponseWeight * (0.04 + callMask * 0.065);

    // Expressive volume-preserving knee-bend squash on contact + buoyant stretch on takeoff
    const squashY = celebratingGoal
      ? 1 + groundedAir * 0.13 - kneeLoad * 0.12
      : 1 + groundedAir * 0.105 * routineJumpGain - kneeLoad * 0.115 * routineJumpGain;

    // Subtle capo-ward / neighbor head motion
    const headYaw =
      swaySin * (0.075 + chant.swayWeight * 0.105) +
      Math.sin(phase * 2.3) * 0.05;

    // Balanced Scarves vs. Pure Jumping Without Scarves:
    // - 'bounce': ~80% pure hands-up terrace jumping WITHOUT scarves, ~20% sporadic scarf accents (scaled by scarfMult)
    // - 'sway': ~76% arm-in-arm swaying WITHOUT scarves, ~24% scarf accents
    // - 'scarf_wall': sweeping ~85-95% overhead scarf display (scaled by scarfMult)
    // - 'call_response': ~45% scarves / ~55% pure hands-up jumping
    // - 'celebratingGoal': ~54% wild whirling scarves / ~46% pure wild jumping without scarves
    const radialScarfWave =
      0.5 +
      0.5 *
        Math.sin(
          tSec * (celebratingGoal ? 3.8 : isLive ? 1.9 : 1.35) -
            Math.abs(bowlAngle) * 2.6 -
            clampedRow * 1.9 +
            phase * 0.25
        );
    const bounceScarfCutoff = Math.max(0.55, Math.min(0.94, 0.80 - (scarfMult - 1) * 0.20));
    const swayScarfCutoff = Math.max(0.50, Math.min(0.92, 0.76 - (scarfMult - 1) * 0.20));
    const callScarfCutoff = Math.max(0.28, Math.min(0.84, 0.55 - (scarfMult - 1) * 0.22));
    const goalScarfCutoff = Math.max(0.24, Math.min(0.82, 0.46 - (scarfMult - 1) * 0.22));
    const wallScarfCutoff = Math.max(0.0, Math.min(0.52, (1 - scarfMult) * 0.65));

    const bounceScarf =
      scarfHolderBias > bounceScarfCutoff
        ? 0.52 + groundedAir * 0.34 + radialScarfWave * 0.14
        : 0;
    const swayScarf =
      scarfHolderBias > swayScarfCutoff
        ? 0.46 + radialScarfWave * 0.36
        : 0;
    const wallScarf =
      scarfHolderBias >= wallScarfCutoff
        ? 0.82 + radialScarfWave * 0.18
        : 0;
    const callScarf =
      scarfHolderBias > callScarfCutoff
        ? callMask * 0.72 + groundedAir * 0.22
        : 0;

    const routineScarfBase =
      chant.scarfWeight * wallScarf +
      chant.bounceWeight * bounceScarf +
      chant.swayWeight * swayScarf +
      chant.callResponseWeight * callScarf;

    const goalScarfLift =
      scarfHolderBias > goalScarfCutoff
        ? 0.74 + groundedAir * 0.20 + radialScarfWave * 0.10
        : 0;

    const scarfLift = Math.min(
      1,
      celebratingGoal
        ? goalScarfLift
        : routineScarfBase * (isUltrasPolicy ? 1.06 : 1.0)
    );
    const scarfTilt =
      scarfLift > 0.14
        ? Math.sin(swayPhase * (celebratingGoal ? 2.0 : 1.0) + phase * 0.15) *
          (celebratingGoal ? 0.38 : chant.swayWeight * 0.32 + 0.18)
        : 0;

    return writeMotionSample(out, jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw);
  }

  // =========================================================================
  // 2. TRAVELING AWAY END — INDEPENDENT PASSIONATE AWAY TERRACE
  // =========================================================================
  if (section === CrowdSection.AwayEnd) {
    // Independent away chant timing (offset cycle & slightly distinct tempo so rivals never sync)
    const awayChant =
      precomputedAwayChant ??
      resolveUltraChantPhase(tSec * 0.94, isLive, celebratingGoal, 18.0, _fallbackChantScratch);
    const harmonicMult =
      clampedFreq < 0.85 ? 0.5 : clampedFreq > 1.22 ? 1.5 : 1.0;
    const awayLag = Math.abs(bowlAngle) * 1.05 + clampedRow * 0.80 + phase * 0.20;
    const beatAngle = awayChant.drumPhase * harmonicMult - awayLag;
    const beatSin = Math.sin(beatAngle);
    const groundedAir = smoothBounceArc(beatSin);
    const kneeLoad = smoothKneeLoad(beatSin);

    let ampMult: number;
    if (personalitySeed < 0.22) {
      ampMult = 0.44 + (personalitySeed / 0.22) * 0.18;
    } else if (personalitySeed < 0.68) {
      ampMult = 0.80 + ((personalitySeed - 0.22) / 0.46) * 0.36;
    } else {
      ampMult = 1.24 + ((personalitySeed - 0.68) / 0.32) * 0.44;
    }

    const clampedAwayIntensity = Math.max(0.2, Math.min(1.0, awayChantIntensity));
    const energy = celebratingGoal
      ? 2.82
      : (isLive ? 1.72 : 1.02) * clampedAwayIntensity;
    const routineJumpGain =
      awayChant.bounceWeight * 1.15 +
      awayChant.swayWeight * 0.42 +
      awayChant.scarfWeight * 0.52 +
      awayChant.callResponseWeight * 0.82;

    const jumpY = groundedAir * 0.28 * energy * ampMult * routineJumpGain;

    const swayPhase = awayChant.drumPhase * 0.5 - bowlAngle * 0.8 + phase * 0.12;
    const swaySin = Math.sin(swayPhase);
    const swayAmp = celebratingGoal
      ? 0.23
      : (awayChant.swayWeight * 0.23 + 0.052) * clampedAwayIntensity;
    const bodySway = swaySin * swayAmp;
    const pitchLean = celebratingGoal
      ? 0.12 + groundedAir * 0.08
      : 0.03 + clampedDanger * 0.05 + groundedAir * 0.055 * clampedAwayIntensity - kneeLoad * 0.03;
    const squashY = 1 + groundedAir * 0.095 * clampedAwayIntensity - kneeLoad * 0.105 * clampedAwayIntensity;
    const headYaw = swaySin * 0.085 + Math.sin(phase * 1.7) * 0.06;

    // Away End also balances pure jumping & raised scarves naturally
    const awayScarfWave =
      0.5 + 0.5 * Math.sin(tSec * (celebratingGoal ? 4.0 : 1.7) - bowlAngle * 2.5 + phase * 0.3);
    const awayRoutineScarf =
      awayChant.scarfWeight * (0.76 + awayScarfWave * 0.22) +
      awayChant.bounceWeight * (scarfHolderBias > 0.78 ? 0.48 + groundedAir * 0.34 : 0) +
      awayChant.swayWeight * (scarfHolderBias > 0.74 ? 0.44 + awayScarfWave * 0.32 : 0) +
      awayChant.callResponseWeight * (scarfHolderBias > 0.52 ? 0.52 + groundedAir * 0.26 : 0);

    const scarfLift = Math.min(
      1,
      celebratingGoal
        ? scarfHolderBias > 0.42
          ? 0.76 + groundedAir * 0.22
          : 0
        : awayRoutineScarf * (isLive ? 1.0 : 0.65) * clampedAwayIntensity
    );
    const scarfTilt =
      scarfLift > 0.14
        ? Math.sin(swayPhase * (celebratingGoal ? 2.0 : 1.0)) *
          (celebratingGoal ? 0.38 : 0.22 * clampedAwayIntensity)
        : 0;

    return writeMotionSample(out, jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw);
  }

  // =========================================================================
  // 3. GENERAL SEATED STANDS (NORTH/SOUTH MAIN & CORNERS)
  // =========================================================================

  // Goal eruption: entire seated stand LEAPS to its feet in huge fluid, elastic stadium-wide waves!
  if (celebratingGoal) {
    const goalWaveLag = bowlAngle * 2.2 + clampedRow * 1.15 + phase * 0.22;
    const goalBeat = tSec * (10.6 * (0.94 + (clampedFreq - 1) * 0.09)) - goalWaveLag;
    const goalSin = Math.sin(goalBeat);
    const goalAir = smoothBounceArc(goalSin);
    const goalKnee = smoothKneeLoad(goalSin);
    // Everyone leaps cleanly out of their seat (0.34..0.50 lift) + big buoyant elastic hops!
    const cultureGoalGain = 0.86 + mainEnergy * 0.20;
    const standUpLift = (0.34 + personalitySeed * 0.16) * cultureGoalGain;
    const goalAmp = (1.05 + personalitySeed * 0.85) * cultureGoalGain;
    const jumpY = standUpLift + goalAir * 0.56 * goalAmp;
    const bodySway =
      Math.sin(tSec * 5.8 - bowlAngle * 1.6 + phase * 0.35) * (0.22 + personalitySeed * 0.14) * cultureGoalGain;
    const pitchLean = 0.12 + goalAir * 0.11 - goalKnee * 0.05;
    // Noticeable standing stretch + elastic bounce squash-and-stretch
    const squashY = 1.15 + goalAir * 0.16 - goalKnee * 0.11;
    const headYaw = Math.sin(tSec * 3.8 + phase) * 0.20;
    const scarfRipple =
      0.5 + 0.5 * Math.sin(tSec * 3.8 - bowlAngle * 2.2 - clampedRow * 1.2 + phase * 0.4);
    const goalScarfCutoff = Math.max(0.24, Math.min(0.84, 0.48 - (scarfMult - 1) * 0.22));
    const scarfLift =
      scarfHolderBias > goalScarfCutoff
        ? Math.min(1, 0.74 + goalAir * 0.18 + scarfRipple * 0.14)
        : 0;
    const scarfTilt = scarfLift > 0.14 ? Math.sin(tSec * 8.8 * clampedFreq + phase) * 0.38 : 0;
    return writeMotionSample(out, jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw);
  }

  // Idle / Pre-match general stands: visibly lively, fluid stadium atmosphere with continuous
  // coherent bounce ripples, clapping waves, and swaying fans (clearly active at broadcast scale,
  // while HomeCurva ultras remain even livelier)
  if (!isLive) {
    const idleWaveHz = 1.85 * (0.95 + (clampedFreq - 1) * 0.08);
    const idleWaveLag = bowlAngle * 3.0 + clampedRow * 1.45 + phase * 0.22;
    const clapSin = Math.sin(tSec * idleWaveHz * Math.PI * 2 - idleWaveLag);
    const clapAir = smoothBounceArc(clapSin);
    const clapKnee = smoothKneeLoad(clapSin);

    const waveCrest =
      0.62 + 0.38 * (0.5 + 0.5 * Math.sin(tSec * 1.9 - bowlAngle * 2.1 - clampedRow * 0.95));
    const casualShift = Math.sin(tSec * 1.65 - bowlAngle * 1.3 + phase * 0.35);
    const earlyEnthusiast = personalitySeed > 0.48 ? (personalitySeed - 0.48) / 0.52 : 0;
    const baseIdleAmp = 0.58 + personalitySeed * 0.72;

    const idleBounce = clapAir * 0.24 * baseIdleAmp * waveCrest;
    const enthusiastStand =
      earlyEnthusiast * Math.max(0, Math.sin(tSec * 1.45 - bowlAngle * 2.4 - clampedRow * 1.0)) * 0.12;
    const jumpY = (idleBounce + enthusiastStand) * mainEnergy;

    const bodySway =
      (casualShift * 0.21 +
        Math.sin(tSec * 2.6 - bowlAngle * 1.4 + phase * 0.28) * (0.105 + earlyEnthusiast * 0.095)) *
      mainEnergy;
    const pitchLean =
      0.025 +
      clapAir * 0.045 * baseIdleAmp -
      clapKnee * 0.03 * baseIdleAmp +
      Math.sin(tSec * 1.35 - bowlAngle * 0.9 + phase * 0.35) * 0.055;
    const squashY =
      1.0 + (clapAir * 0.105 - clapKnee * 0.095) * (0.65 + earlyEnthusiast * 0.45) * mainEnergy;
    const headYaw = Math.sin(tSec * (1.28 * clampedFreq) + phase * 2.1) * 0.28;
    const idleScarfCutoff = Math.max(0.55, Math.min(0.96, 0.80 - (scarfMult - 1) * 0.16));
    const scarfLift =
      earlyEnthusiast > 0.36 && scarfHolderBias > idleScarfCutoff
        ? Math.max(0, Math.sin(tSec * 1.3 - bowlAngle * 0.8 + phase) * 0.62)
        : 0;
    const scarfTilt = scarfLift > 0.14 ? Math.sin(tSec * 3.1 + phase) * 0.18 : 0;
    return writeMotionSample(out, jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw);
  }

  // Live Match General Stands: high-energy liquid arena-wave fluidity across all four stands!
  // Neighboring fans share a harmonious bounce tempo with smooth spatial phase lag so elastic
  // ripples, La Ola stand-up waves, cheering pockets, and sway unmistakably animate the whole bowl.
  const calmThreshold = 0.32;
  const passionateThreshold = 0.64;

  // Bold sweeping stadium wave ("La Ola") visibly rolling around the entire bowl
  const olaPhase = tSec * 2.05 - bowlAngle * 2.4 - clampedRow * 0.95;
  const rawOla = Math.sin(olaPhase);
  const laOlaCrest = rawOla > 0.0 ? Math.pow(rawOla, 1.35) : 0;

  // Localized stand-up cheering pockets rippling across the North/South main stands
  const pocketWave = Math.max(0, Math.sin(tSec * 1.55 - bowlAngle * 3.1 - clampedRow * 1.15));
  const pocketStandUp =
    personalitySeed >= passionateThreshold && pocketWave > 0.24
      ? ((pocketWave - 0.24) / 0.76) * (0.18 + (personalitySeed - passionateThreshold) * 0.36)
      : 0;

  // Periodic calm-vs-excited match pulse + reactive clapping ripples radiating from the Home Curva
  const clapWave = Math.max(0, Math.sin(tSec * 1.25 - bowlAngle * 1.5));
  const matchBreath =
    0.92 + 0.30 * Math.sin(tSec * 0.85 - bowlAngle * 0.7) + clapWave * 0.24 + clampedDanger * 0.45;

  let baseAmp: number;
  if (personalitySeed < calmThreshold) {
    const u = personalitySeed / calmThreshold;
    baseAmp = 0.52 + u * 0.24;
  } else if (personalitySeed < passionateThreshold) {
    const u = (personalitySeed - calmThreshold) / (passionateThreshold - calmThreshold);
    baseAmp = 0.78 + u * 0.36;
  } else {
    const u = (personalitySeed - passionateThreshold) / (1 - passionateThreshold);
    baseAmp = 1.14 + u * 0.42;
  }

  // Coherent shared liquid bounce cadence (~2.15 Hz) with musical calm/core/hype tiers
  // so neighboring core seats flow in tight liquid waves while wild fans visibly outpace calm ones
  const mainHarmonic = clampedFreq < 0.80 ? 0.72 : clampedFreq > 1.28 ? 1.24 : 1.0;
  const coherentWaveHz = 2.15 * mainHarmonic * (0.96 + (clampedFreq - 1) * 0.05);
  const waveLag = bowlAngle * 3.4 + clampedRow * 1.65 + phase * 0.22;
  const hopAngle = tSec * coherentWaveHz * Math.PI * 2 - waveLag;
  const hopSin = Math.sin(hopAngle);
  const hopAir = smoothBounceArc(hopSin);
  const kneeLoad = smoothKneeLoad(hopSin);

  const seatedBob = hopAir * 0.275 * baseAmp * Math.min(1.40, matchBreath);
  const olaStandUp = laOlaCrest * (0.172 + baseAmp * 0.135);
  const dangerRise = clampedDanger * (personalitySeed > 0.25 ? 0.145 * baseAmp : 0.06);
  const jumpY = (seatedBob + olaStandUp + pocketStandUp * 0.85 + dangerRise) * mainEnergy;

  const bodySway =
    Math.sin(tSec * 3.15 - bowlAngle * 1.45 - clampedRow * 0.55 + phase * 0.26) *
    (0.155 + baseAmp * 0.115 + laOlaCrest * 0.13) *
    mainEnergy;

  const pitchLean =
    0.03 +
    clampedDanger * (0.13 + (1 - baseAmp * 0.15) * 0.05) +
    laOlaCrest * 0.082 * mainEnergy +
    hopAir * 0.048 * baseAmp -
    kneeLoad * 0.036 * baseAmp +
    Math.sin(tSec * 1.65 - bowlAngle * 0.8 + phase * 0.3) * 0.032;

  const standUpStretch = Math.min(0.20, (olaStandUp + pocketStandUp) * 0.42 * mainEnergy);
  const squashY = 1 + standUpStretch + hopAir * 0.115 * baseAmp - kneeLoad * 0.105 * baseAmp;

  const headYaw = Math.sin(tSec * 1.42 - bowlAngle * 0.7 + phase * 1.6) * 0.24;

  // Balanced scarves on general stands: mostly clapping/waving hands-up without scarves,
  // with scarves rising cleanly during La Ola crests & passionate pockets (scaled by scarfMult)
  const scarfWave =
    0.5 +
    0.5 * Math.sin(tSec * 1.85 - bowlAngle * 2.3 - clampedRow * 1.3 + phase * 0.4);
  const liveMainScarfCutoff = Math.max(0.28, Math.min(0.88, 0.62 - (scarfMult - 1) * 0.24));
  const rawMainScarf =
    scarfHolderBias > liveMainScarfCutoff
      ? personalitySeed >= passionateThreshold
        ? laOlaCrest * 0.62 + scarfWave * 0.58 + (hopAir > 0.45 ? 0.26 : 0)
        : laOlaCrest * 0.78 + (clampedDanger > 0.5 ? scarfWave * 0.32 : clapWave * 0.14)
      : laOlaCrest > 0.65 && scarfHolderBias > liveMainScarfCutoff - 0.16
      ? laOlaCrest * 0.64
      : 0;
  const scarfLift = Math.min(1, rawMainScarf * Math.min(1.25, 0.78 + scarfMult * 0.22));
  const scarfTilt =
    scarfLift > 0.14
      ? Math.sin(hopAngle * 0.5 + phase * 0.2) * (0.26 + laOlaCrest * 0.18)
      : 0;

  return writeMotionSample(out, jumpY, scarfLift, scarfTilt, bodySway, pitchLean, squashY, headYaw);
}

/**
 * Computes natural on-and-off choreographed pyro burst intensity (0..1) for flares and smoke.
 * - Goal celebrations erupt continuously at full intensity (1.0).
 * - Ultras First fires in ~16s curva waves (~6s active flare burst + ~1.5s smoke linger -> ~7s calm terrace).
 * - Standard high-attendance matches fire shorter occasional bursts (~4.5s every 22s).
 */
export function computePyroBurstEnvelope(
  tSec: number,
  isGoal: boolean,
  isUltras: boolean,
  phaseOffsetSec = 0,
  out?: { flareIntensity: number; smokeIntensity: number }
): { flareIntensity: number; smokeIntensity: number } {
  if (isGoal) {
    if (out) {
      out.flareIntensity = 1;
      out.smokeIntensity = 1;
      return out;
    }
    return { flareIntensity: 1, smokeIntensity: 1 };
  }

  const cycleLen = isUltras ? 16.0 : 22.0;
  const activeEnd = isUltras ? 6.0 : 4.2;
  const fadeOutEnd = activeEnd + 1.4;
  const smokeTailEnd = fadeOutEnd + 1.6;

  const raw = (tSec + phaseOffsetSec) % cycleLen;
  const local = raw < 0 ? raw + cycleLen : raw;

  let flareIntensity = 0;
  if (local < 0.9) {
    flareIntensity = local / 0.9;
  } else if (local <= activeEnd) {
    flareIntensity = 1;
  } else if (local < fadeOutEnd) {
    flareIntensity = 1 - (local - activeEnd) / (fadeOutEnd - activeEnd);
  }

  let smokeIntensity = 0;
  if (local < 1.2) {
    smokeIntensity = local / 1.2;
  } else if (local <= fadeOutEnd) {
    smokeIntensity = 1;
  } else if (local < smokeTailEnd) {
    smokeIntensity = 1 - (local - fadeOutEnd) / (smokeTailEnd - fadeOutEnd);
  }

  if (out) {
    out.flareIntensity = flareIntensity;
    out.smokeIntensity = smokeIntensity;
    return out;
  }
  return { flareIntensity, smokeIntensity };
}

export interface PyroSmokeTransformInput {
  emX: number;
  emY: number;
  emZ: number;
  life: number;
  tSec: number;
  puffIndex: number;
  isAway: boolean;
  isCelebrating: boolean;
  isUltras: boolean;
  smokeIntensity: number;
  /** True when this emitter stands beneath an overhead roof canopy. */
  underRoof?: boolean;
  /** World Y height of the roof underside/soffit directly above the emitter. */
  roofCeilingY?: number;
  /** Unit horizontal vector pointing inward from emitter toward the open pitch. */
  inwardX?: number;
  inwardZ?: number;
  /** Horizontal distance from emitter to clear the inner pitch-facing roof lip. */
  distToRoofLip?: number;
  /** Base geometry radius of the instanced smoke puff (default 0.58). */
  baseRadius?: number;
}

export interface PyroSmokeTransformOutput {
  x: number;
  y: number;
  z: number;
  scaleXZ: number;
  scaleY: number;
}

/**
 * Computes physically believable 3D smoke puff trajectory and squash/stretch.
 * When `underRoof` is true, smoke rises to the underside soffit, flattens and billows
 * forward horizontally beneath the canopy until clearing the inner pitch-facing lip,
 * and only then curls upward into the open stadium bowl sky — never piercing the roof.
 */
export function computePyroSmokePuffTransform(
  input: PyroSmokeTransformInput,
  out?: PyroSmokeTransformOutput
): PyroSmokeTransformOutput {
  const {
    emX,
    emY,
    emZ,
    life,
    tSec,
    puffIndex,
    isAway,
    isCelebrating,
    isUltras,
    smokeIntensity,
    underRoof = false,
    roofCeilingY,
    distToRoofLip = 0,
    baseRadius = 0.58,
  } = input;

  const baseScale =
    Math.sin(life * Math.PI) *
    (0.66 + life * 1.44) *
    (isCelebrating ? 1.28 : isUltras ? 1.18 : 0.85) *
    smokeIntensity;

  const maxRise = isCelebrating ? 6.8 : isUltras ? 5.4 : 4.5;
  const startY = emY + 0.52;

  const rawInX = typeof input.inwardX === 'number' ? input.inwardX : isAway ? -1 : 1;
  const rawInZ = typeof input.inwardZ === 'number' ? input.inwardZ : 0;
  const inLen = Math.hypot(rawInX, rawInZ);
  const inX = inLen > 1e-4 ? rawInX / inLen : isAway ? -1 : 1;
  const inZ = inLen > 1e-4 ? rawInZ / inLen : 0;
  const tanX = -inZ;
  const tanZ = inX;

  let x = emX;
  let y = startY;
  let z = emZ;
  let scaleXZ = baseScale;
  let scaleY = baseScale * 0.85;

  if (!underRoof || typeof roofCeilingY !== 'number' || !Number.isFinite(roofCeilingY)) {
    const rise = life * maxRise;
    const driftIn = life * 1.9 + Math.sin(tSec * 1.4 + puffIndex) * 0.4 * Math.abs(inX);
    const driftTan =
      Math.cos(tSec * 1.1 + puffIndex * 0.7) * 0.58 * life +
      Math.sin(tSec * 1.4 + puffIndex) * 0.4 * Math.abs(inZ);
    x = emX + inX * driftIn + tanX * driftTan;
    y = startY + rise;
    z = emZ + inZ * driftIn + tanZ * driftTan;
  } else {
    const lipDist = Math.max(0, distToRoofLip);
    const flatHalfY = baseRadius * baseScale * 0.56;
    const ceilSafeCenterY = roofCeilingY - 0.12 - flatHalfY;
    const headroom = Math.max(0.05, ceilSafeCenterY - startY);
    const tHit = Math.min(0.42, Math.max(0.12, headroom / Math.max(1, maxRise)));
    const startDrift = Math.min(0.85, lipDist * 0.24);
    const lipClearDist = lipDist + baseRadius * Math.max(0.6, baseScale * 0.9) + 0.32;

    let inwardDist: number;
    let lateralSpread: number;

    if (life <= tHit) {
      const riseFrac = life / tHit;
      // Smooth ease-out approach to the soffit ceiling
      const easedRise = 1 - (1 - riseFrac) * (1 - riseFrac);
      y = startY + headroom * easedRise;
      inwardDist = startDrift * riseFrac;
      lateralSpread =
        Math.cos(tSec * 1.1 + puffIndex * 0.7) * 0.38 * riseFrac +
        Math.sin(tSec * 1.5 + puffIndex) * 0.16;
      // Begin flattening gently as it approaches the ceiling
      const nearCeil = Math.max(0, (riseFrac - 0.55) / 0.45);
      scaleXZ = baseScale * (1 + 0.22 * nearCeil);
      scaleY = baseScale * (0.85 - 0.29 * nearCeil);
    } else {
      const postFrac = (life - tHit) / Math.max(0.01, 1 - tHit);
      const outflowSpan =
        Math.max(lipDist + 1.4, lipClearDist) - startDrift + (isCelebrating ? 2.8 : isUltras ? 2.3 : 1.9);
      inwardDist = startDrift + postFrac * outflowSpan;
      lateralSpread =
        Math.cos(tSec * 1.05 + puffIndex * 0.7) * (0.55 + postFrac * 0.95) +
        Math.sin(tSec * 1.45 + puffIndex) * 0.28;

      const clearance = inwardDist - lipClearDist;
      if (clearance <= 0) {
        // Trapped beneath the roof: hug the soffit, roll forward, flatten & widen
        const ripple = Math.abs(Math.sin(tSec * 2.0 + puffIndex * 0.9)) * 0.14;
        y = ceilSafeCenterY - ripple;
        scaleXZ = baseScale * 1.24;
        scaleY = baseScale * 0.54;
      } else {
        // Cleared the inner roof lip: curl gracefully upward into open sky and puff out
        const curlNorm = Math.min(1.6, clearance / 2.5);
        const escapeRise = curlNorm * curlNorm * (isCelebrating ? 2.75 : isUltras ? 2.25 : 1.8);
        y = ceilSafeCenterY + escapeRise;
        const unflatten = Math.min(1, clearance / 1.7);
        scaleXZ = baseScale * (1.24 - 0.16 * unflatten);
        scaleY = baseScale * (0.54 + 0.32 * unflatten);
      }
    }

    // Hard roof-clearance guard so no puff top vertex can pierce the soffit while beneath canopy
    const edgeUnderCanopy = inwardDist < lipDist + baseRadius * scaleXZ * 0.65;
    if (edgeUnderCanopy) {
      const maxAllowedY = roofCeilingY - 0.08 - baseRadius * scaleY;
      if (y > maxAllowedY) y = maxAllowedY;
    }

    x = emX + inX * inwardDist + tanX * lateralSpread;
    z = emZ + inZ * inwardDist + tanZ * lateralSpread;
  }

  if (out) {
    out.x = x;
    out.y = y;
    out.z = z;
    out.scaleXZ = scaleXZ;
    out.scaleY = scaleY;
    return out;
  }
  return { x, y, z, scaleXZ, scaleY };
}

/**
 * Commercialized matchday goal light-show gimmicks (flickering floodlights, strobing
 * goal beams, animated goal-flash LED sweeps) are restricted exclusively to top-flight
 * and second-tier commercial football (Tiers 1–2) plus World Cup fixtures.
 * Tiers 3–11 keep steady, authentic traditional stadium lighting on goals.
 */
export function isCommercializedGoalLightShowAllowed(
  tier?: number,
  worldCupActive?: boolean
): boolean {
  if (worldCupActive) return true;
  const resolvedTier = typeof tier === 'number' && Number.isFinite(tier) ? tier : 3;
  return resolvedTier <= 2;
}

export interface UltrasSectionTierProfile {
  /** Resolved league tier (1 = top flight .. 11 = grassroots amateur) */
  tier: number;
  /** Fraction (0.24..1.00) of the Home End width occupied by the active Ultra Section */
  spanFrac: number;
  /** Fraction (0.38..1.00) of the Home End row depth occupied by the active Ultra Section */
  depthFrac: number;
  /** Maximum waving club flags in the Home Curva (1..7) */
  maxHomeFlags: number;
  /** Maximum blueprint back-rail flags when Ultras First is active (1..4) */
  maxBackFlags: number;
  /** Maximum European two-stick banners ("Doppelhalter") under Ultras First (2..10) */
  maxTwoStickBanners: number;
  /** Core matchday pyro points in the Home Curva (1..6) */
  pyroCoreCount: number;
  /** Extra Ultras First bengalo points in the Home Curva (1..4) */
  pyroUltrasExtraCount: number;
  /** Flanking touchline pyro rig boxes in Ultras First (0, 2, or 4) */
  pyroRigBoxCount: 0 | 2 | 4;
  /** Scale multiplier for the Capo megaphone/drum podium (0.62..1.0) */
  capoScale: number;
  /** Whether twin bass drums are installed (lower amateur tiers use a compact single drum) */
  hasDualDrums: boolean;
}

/**
 * Computes how large and elaborate the Home Curva Ultra Section is for a given league tier
 * and Fan Strategy (`stadiumPolicy`).
 * - In grassroots / lower divisions (Tiers 7–11), ultras start as an intimate central block
 *   behind the goal and grow organically outward & upward as the club climbs toward Tier 1.
 * - `ultras` (Ultras First) accelerates ultra-section growth significantly through the tiers
 *   compared to `balanced` and `family` (Grassroots & Family), filling the full curva earlier.
 * - `family` (Grassroots & Family) grows the ultra section more gradually while favoring general
 *   and family seating.
 * - `commercial` (Executive Hospitality) compresses the ultra section into a noticeably smaller
 *   pocket across every tier as luxury boxes and corporate hospitality displace active terraces.
 */
export function computeUltrasSectionTierScale(
  tier?: number,
  worldCupActive?: boolean,
  stadiumPolicy?: string,
  clubContext?: ClubCurvaScaleContext | null
): UltrasSectionTierProfile {
  if (worldCupActive) {
    return {
      tier: 1,
      spanFrac: 1.0,
      depthFrac: 1.0,
      maxHomeFlags: 7,
      maxBackFlags: 4,
      maxTwoStickBanners: 10,
      pyroCoreCount: 6,
      pyroUltrasExtraCount: 4,
      pyroRigBoxCount: 4,
      capoScale: 1.0,
      hasDualDrums: true,
    };
  }

  const resolvedTier = Math.max(
    1,
    Math.min(11, Math.round(typeof tier === 'number' && Number.isFinite(tier) ? tier : 3))
  );

  // Baseline ('balanced') strict monotonic table from Tier 1 (full Curva) down to Tier 11 (compact grassroots pocket)
  const BALANCED_TABLE: Record<number, Omit<UltrasSectionTierProfile, 'tier'>> = {
    1:  { spanFrac: 1.00, depthFrac: 1.00, maxHomeFlags: 7, maxBackFlags: 4, maxTwoStickBanners: 10, pyroCoreCount: 6, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 1.00, hasDualDrums: true },
    2:  { spanFrac: 0.94, depthFrac: 0.96, maxHomeFlags: 6, maxBackFlags: 4, maxTwoStickBanners: 8,  pyroCoreCount: 5, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 0.96, hasDualDrums: true },
    3:  { spanFrac: 0.84, depthFrac: 0.90, maxHomeFlags: 5, maxBackFlags: 3, maxTwoStickBanners: 7,  pyroCoreCount: 4, pyroUltrasExtraCount: 3, pyroRigBoxCount: 4, capoScale: 0.92, hasDualDrums: true },
    4:  { spanFrac: 0.74, depthFrac: 0.82, maxHomeFlags: 5, maxBackFlags: 3, maxTwoStickBanners: 6,  pyroCoreCount: 4, pyroUltrasExtraCount: 2, pyroRigBoxCount: 4, capoScale: 0.88, hasDualDrums: true },
    5:  { spanFrac: 0.65, depthFrac: 0.74, maxHomeFlags: 4, maxBackFlags: 2, maxTwoStickBanners: 5,  pyroCoreCount: 3, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.84, hasDualDrums: true },
    6:  { spanFrac: 0.56, depthFrac: 0.67, maxHomeFlags: 3, maxBackFlags: 2, maxTwoStickBanners: 4,  pyroCoreCount: 3, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.80, hasDualDrums: true },
    7:  { spanFrac: 0.48, depthFrac: 0.60, maxHomeFlags: 3, maxBackFlags: 2, maxTwoStickBanners: 4,  pyroCoreCount: 2, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.76, hasDualDrums: true },
    8:  { spanFrac: 0.40, depthFrac: 0.54, maxHomeFlags: 2, maxBackFlags: 2, maxTwoStickBanners: 3,  pyroCoreCount: 2, pyroUltrasExtraCount: 1, pyroRigBoxCount: 2, capoScale: 0.72, hasDualDrums: false },
    9:  { spanFrac: 0.34, depthFrac: 0.48, maxHomeFlags: 2, maxBackFlags: 1, maxTwoStickBanners: 3,  pyroCoreCount: 1, pyroUltrasExtraCount: 1, pyroRigBoxCount: 0, capoScale: 0.68, hasDualDrums: false },
    10: { spanFrac: 0.29, depthFrac: 0.43, maxHomeFlags: 1, maxBackFlags: 1, maxTwoStickBanners: 2,  pyroCoreCount: 1, pyroUltrasExtraCount: 1, pyroRigBoxCount: 0, capoScale: 0.65, hasDualDrums: false },
    11: { spanFrac: 0.24, depthFrac: 0.38, maxHomeFlags: 1, maxBackFlags: 1, maxTwoStickBanners: 2,  pyroCoreCount: 1, pyroUltrasExtraCount: 1, pyroRigBoxCount: 0, capoScale: 0.62, hasDualDrums: false },
  };

  // Ultras First ('ultras'): accelerated tier progression — grows ~2.5 tiers ahead of Balanced/Grassroots
  const ULTRAS_FIRST_TABLE: Record<number, Omit<UltrasSectionTierProfile, 'tier'>> = {
    1:  { spanFrac: 1.00, depthFrac: 1.00, maxHomeFlags: 7, maxBackFlags: 4, maxTwoStickBanners: 10, pyroCoreCount: 6, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 1.00, hasDualDrums: true },
    2:  { spanFrac: 1.00, depthFrac: 1.00, maxHomeFlags: 7, maxBackFlags: 4, maxTwoStickBanners: 10, pyroCoreCount: 6, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 1.00, hasDualDrums: true },
    3:  { spanFrac: 0.98, depthFrac: 0.98, maxHomeFlags: 7, maxBackFlags: 4, maxTwoStickBanners: 10, pyroCoreCount: 6, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 1.00, hasDualDrums: true },
    4:  { spanFrac: 0.94, depthFrac: 0.96, maxHomeFlags: 6, maxBackFlags: 4, maxTwoStickBanners: 9,  pyroCoreCount: 5, pyroUltrasExtraCount: 4, pyroRigBoxCount: 4, capoScale: 0.98, hasDualDrums: true },
    5:  { spanFrac: 0.88, depthFrac: 0.92, maxHomeFlags: 6, maxBackFlags: 4, maxTwoStickBanners: 9,  pyroCoreCount: 5, pyroUltrasExtraCount: 3, pyroRigBoxCount: 4, capoScale: 0.95, hasDualDrums: true },
    6:  { spanFrac: 0.80, depthFrac: 0.86, maxHomeFlags: 5, maxBackFlags: 3, maxTwoStickBanners: 8,  pyroCoreCount: 4, pyroUltrasExtraCount: 3, pyroRigBoxCount: 4, capoScale: 0.92, hasDualDrums: true },
    7:  { spanFrac: 0.71, depthFrac: 0.79, maxHomeFlags: 4, maxBackFlags: 3, maxTwoStickBanners: 7,  pyroCoreCount: 4, pyroUltrasExtraCount: 3, pyroRigBoxCount: 4, capoScale: 0.88, hasDualDrums: true },
    8:  { spanFrac: 0.62, depthFrac: 0.72, maxHomeFlags: 4, maxBackFlags: 3, maxTwoStickBanners: 6,  pyroCoreCount: 3, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.84, hasDualDrums: true },
    9:  { spanFrac: 0.53, depthFrac: 0.65, maxHomeFlags: 3, maxBackFlags: 2, maxTwoStickBanners: 5,  pyroCoreCount: 3, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.80, hasDualDrums: true },
    10: { spanFrac: 0.45, depthFrac: 0.58, maxHomeFlags: 3, maxBackFlags: 2, maxTwoStickBanners: 4,  pyroCoreCount: 2, pyroUltrasExtraCount: 2, pyroRigBoxCount: 2, capoScale: 0.76, hasDualDrums: false },
    11: { spanFrac: 0.38, depthFrac: 0.52, maxHomeFlags: 2, maxBackFlags: 2, maxTwoStickBanners: 4,  pyroCoreCount: 2, pyroUltrasExtraCount: 2, pyroRigBoxCount: 0, capoScale: 0.72, hasDualDrums: false },
  };

  let profile: UltrasSectionTierProfile;

  if (stadiumPolicy === 'ultras') {
    profile = {
      tier: resolvedTier,
      ...ULTRAS_FIRST_TABLE[resolvedTier],
    };
  } else {
    const base = BALANCED_TABLE[resolvedTier];

    if (stadiumPolicy === 'family') {
      // Grassroots & Family: slower ultra-section expansion as affordable family stands lead growth
      profile = {
        tier: resolvedTier,
        spanFrac: Number(Math.max(0.20, Math.min(0.86, base.spanFrac * 0.86)).toFixed(2)),
        depthFrac: Number(Math.max(0.34, Math.min(0.88, base.depthFrac * 0.88)).toFixed(2)),
        maxHomeFlags: Math.max(1, Math.round(base.maxHomeFlags * 0.82)),
        maxBackFlags: Math.max(1, Math.round(base.maxBackFlags * 0.75)),
        maxTwoStickBanners: Math.max(2, Math.round(base.maxTwoStickBanners * 0.8)),
        pyroCoreCount: Math.max(1, Math.round(base.pyroCoreCount * 0.78)),
        pyroUltrasExtraCount: Math.max(1, Math.round(base.pyroUltrasExtraCount * 0.75)),
        pyroRigBoxCount: base.pyroRigBoxCount >= 4 ? 2 : 0,
        capoScale: Number(Math.max(0.58, base.capoScale * 0.94).toFixed(2)),
        hasDualDrums: resolvedTier <= 5,
      };
    } else if (stadiumPolicy === 'commercial') {
      // Executive Hospitality: noticeably smaller, squeezed ultra terrace across every division
      profile = {
        tier: resolvedTier,
        spanFrac: Number(Math.max(0.16, Math.min(0.58, base.spanFrac * 0.58)).toFixed(2)),
        depthFrac: Number(Math.max(0.28, Math.min(0.64, base.depthFrac * 0.64)).toFixed(2)),
        maxHomeFlags: Math.max(1, Math.round(base.maxHomeFlags * 0.5)),
        maxBackFlags: Math.max(1, Math.round(base.maxBackFlags * 0.5)),
        maxTwoStickBanners: Math.max(1, Math.round(base.maxTwoStickBanners * 0.5)),
        pyroCoreCount: Math.max(1, Math.round(base.pyroCoreCount * 0.5)),
        pyroUltrasExtraCount: 1,
        pyroRigBoxCount: 0,
        capoScale: Number(Math.max(0.52, base.capoScale * 0.86).toFixed(2)),
        hasDualDrums: resolvedTier <= 2,
      };
    } else {
      profile = {
        tier: resolvedTier,
        ...base,
      };
    }
  }

  if (!clubContext) return profile;

  const curvaScale = resolveClubCurvaScaleProfile({
    ...clubContext,
    tier: clubContext.tier ?? resolvedTier,
  });
  const allocPolicy = getStadiumFanAllocationPolicy(clubContext.country);
  const allocScale = computeUltrasAllocationScaleMultiplier(
    clubContext.ultrasSectionAllocationPct,
    clubContext.country
  );
  const hasExplicitAlloc =
    allocPolicy.ultrasAllocationAllowed &&
    typeof clubContext.ultrasSectionAllocationPct === 'number' &&
    Number.isFinite(clubContext.ultrasSectionAllocationPct);

  if (curvaScale.category === 'standard' && !hasExplicitAlloc) return profile;

  const combinedPropMult = curvaScale.propMult * allocScale.propMult;

  let scaledSpan: number;
  let scaledDepth: number;
  if (hasExplicitAlloc) {
    // Map explicit player Ultras Curva slider smoothly across the entire [min..max] range so
    // Tier 1 & Tier 2 mega arenas never flatline at 1.00 before reaching Max ("Full Wall"):
    //   - 5% (Compact Core): narrow centered lower-tier pocket behind the goal
    //   - Default (e.g. 18% GER): wide lower-tier curva (~0.66-0.70 span, ~0.68-0.70 depth)
    //   - Max (e.g. 30% GER): full-width AND full-height multi-tier standing wall (1.00 / 1.00)
    const clampedPct = Math.max(
      allocPolicy.ultrasMinPct,
      Math.min(allocPolicy.ultrasMaxPct, clubContext.ultrasSectionAllocationPct as number)
    );
    const pctRange = Math.max(1, allocPolicy.ultrasMaxPct - allocPolicy.ultrasMinPct);
    const norm = (clampedPct - allocPolicy.ultrasMinPct) / pctRange;
    const defNorm = (allocPolicy.ultrasDefaultPct - allocPolicy.ultrasMinPct) / pctRange;

    const baseCapSpan = Math.max(0.24, Math.min(1.0, profile.spanFrac * curvaScale.spanMult));
    const baseCapDepth = Math.max(0.32, Math.min(1.0, profile.depthFrac * curvaScale.depthMult));

    const minSpan = Math.max(0.18, Math.min(0.28, baseCapSpan * 0.28));
    const midSpan = Math.max(minSpan + 0.14, Math.min(0.72, baseCapSpan * 0.70));
    const maxSpan = Math.max(midSpan + 0.18, Math.min(1.0, 0.72 + baseCapSpan * 0.28));

    const minDepth = Math.max(0.28, Math.min(0.42, baseCapDepth * 0.42));
    const midDepth = Math.max(minDepth + 0.12, Math.min(0.72, baseCapDepth * 0.70));
    const maxDepth = Math.max(midDepth + 0.18, Math.min(1.0, 0.70 + baseCapDepth * 0.30));

    let rawSpan: number;
    let rawDepth: number;
    if (norm <= defNorm) {
      const t = defNorm > 0 ? norm / defNorm : 1;
      rawSpan = minSpan + (midSpan - minSpan) * t;
      rawDepth = minDepth + (midDepth - minDepth) * t;
    } else {
      const t = 1 - defNorm > 0 ? (norm - defNorm) / (1 - defNorm) : 0;
      rawSpan = midSpan + (maxSpan - midSpan) * t;
      rawDepth = midDepth + (maxDepth - midDepth) * t;
    }
    scaledSpan = Number(Math.max(0.16, Math.min(1.0, rawSpan)).toFixed(2));
    scaledDepth = Number(Math.max(0.24, Math.min(1.0, rawDepth)).toFixed(2));
  } else {
    const combinedSpanMult = curvaScale.spanMult * allocScale.spanMult;
    const combinedDepthMult = curvaScale.depthMult * allocScale.depthMult;
    scaledSpan = Number(
      Math.max(0.14, Math.min(1.0, profile.spanFrac * combinedSpanMult)).toFixed(2)
    );
    scaledDepth = Number(
      Math.max(0.22, Math.min(1.0, profile.depthFrac * combinedDepthMult)).toFixed(2)
    );
  }

  return {
    ...profile,
    spanFrac: scaledSpan,
    depthFrac: scaledDepth,
    maxHomeFlags: Math.max(1, Math.min(7, Math.round(profile.maxHomeFlags * combinedPropMult))),
    maxBackFlags:
      curvaScale.category === 'reserve'
        ? 0
        : Math.max(1, Math.min(4, Math.round(profile.maxBackFlags * combinedPropMult))),
    maxTwoStickBanners: Math.max(1, Math.min(10, Math.round(profile.maxTwoStickBanners * combinedPropMult))),
    pyroCoreCount: Math.max(1, Math.min(6, Math.round(profile.pyroCoreCount * combinedPropMult))),
    pyroUltrasExtraCount: Math.max(1, Math.min(4, Math.round(profile.pyroUltrasExtraCount * combinedPropMult))),
    pyroRigBoxCount:
      scaledSpan < 0.42 ? 0 : profile.pyroRigBoxCount >= 4 && combinedPropMult < 0.7 ? 2 : profile.pyroRigBoxCount,
    capoScale: Number(Math.max(0.48, Math.min(1.0, profile.capoScale * (0.76 + 0.24 * combinedPropMult))).toFixed(2)),
    hasDualDrums: profile.hasDualDrums && scaledSpan >= 0.45,
  };
}

export type UltraSecurityVestStyle = 'orange' | 'black';

export const MAX_HOME_SECURITY_STEWARDS = 14;
export const MAX_AWAY_SECURITY_STEWARDS = 12;

export interface UltraSecurityDeploymentInput {
  tier?: number;
  capacity: number;
  stadiumPolicy?: string;
  isDerby?: boolean;
  worldCupActive?: boolean;
  emptyBowl?: boolean;
  isMatchdayActive?: boolean;
  rareEventType?: RareStadiumEventType | null;
  homeEndFill?: number;
  awayEndFill?: number;
  /** Optional club Curva span multiplier (0.28–1.0) to trim home-end stewards for small-town/reserve curvas */
  homeCurvaScaleMult?: number;
  /** Optional away Curva span multiplier (0.22–1.0) to scale away-end stewards for small/tiny visiting sections */
  awayCurvaScaleMult?: number;
  /** Optional country away-curva culture (minimal steward presence in countries without away curvas) */
  awayCurvaCulture?: AwayCurvaCulture;
}

export interface UltraSecurityDeployment {
  tier: number;
  homeCount: number;
  awayCount: number;
  homeOrangeCount: number;
  homeBlackCount: number;
  awayOrangeCount: number;
  awayBlackCount: number;
  totalCount: number;
  homeVests: UltraSecurityVestStyle[];
  awayVests: UltraSecurityVestStyle[];
}

export interface UltraSecuritySlot {
  section: 'home' | 'away';
  x: number;
  z: number;
  rotY: number;
  phase: number;
  skinIndex: number;
}

/**
 * Interleaves black tactical security vests evenly across a steward line of length `total`
 * so orange hi-vis stewards and black tactical vests form an authentic mixed cordon.
 */
function buildInterleavedSecurityVests(
  total: number,
  blackCount: number
): UltraSecurityVestStyle[] {
  const safeTotal = Math.max(0, Math.round(total));
  const safeBlack = Math.max(0, Math.min(safeTotal, Math.round(blackCount)));
  if (safeTotal === 0) return [];
  const vests: UltraSecurityVestStyle[] = new Array(safeTotal).fill('orange');
  if (safeBlack === 0) return vests;
  if (safeBlack >= safeTotal) return vests.fill('black');

  // Evenly distribute black vests across the cordon (center/flanks balanced)
  for (let b = 0; b < safeBlack; b++) {
    const idx = Math.min(
      safeTotal - 1,
      Math.floor(((b + 0.5) * safeTotal) / safeBlack)
    );
    vests[idx] = 'black';
  }
  return vests;
}

/**
 * Computes how many pitchside matchday security stewards stand in front of Home Ultras
 * and Away Ultras, plus their orange hi-vis vs black tactical vest breakdown.
 *
 * - Scales sharply down in lower/grassroots tiers (1–2 local orange hi-vis stewards)
 *   and scales up into a dense orange + black tactical cordon in Tier 1 / mega arenas / derbies.
 * - Dynamically scales down on empty bowls, stadium bans, ultra strikes, or sparse turnouts.
 */
export function computeUltraSecurityDeployment(
  input: UltraSecurityDeploymentInput
): UltraSecurityDeployment {
  const resolvedTier = input.worldCupActive
    ? 1
    : Math.max(
        1,
        Math.min(
          11,
          Math.round(
            typeof input.tier === 'number' && Number.isFinite(input.tier)
              ? input.tier
              : 3
          )
        )
      );

  const empty: UltraSecurityDeployment = {
    tier: resolvedTier,
    homeCount: 0,
    awayCount: 0,
    homeOrangeCount: 0,
    homeBlackCount: 0,
    awayOrangeCount: 0,
    awayBlackCount: 0,
    totalCount: 0,
    homeVests: [],
    awayVests: [],
  };

  if (
    input.emptyBowl ||
    input.isMatchdayActive === false ||
    input.rareEventType === 'stadium_ban'
  ) {
    return empty;
  }

  // Strict monotonic baseline from Tier 1 (top-flight) down to Tier 11 (grassroots amateur)
  const TIER_BASE: Record<number, { home: number; away: number; homeBlackRatio: number; awayBlackRatio: number }> = {
    1:  { home: 10, away: 8, homeBlackRatio: 0.45, awayBlackRatio: 0.55 },
    2:  { home: 7,  away: 6, homeBlackRatio: 0.38, awayBlackRatio: 0.48 },
    3:  { home: 5,  away: 4, homeBlackRatio: 0.30, awayBlackRatio: 0.40 },
    4:  { home: 4,  away: 3, homeBlackRatio: 0.24, awayBlackRatio: 0.32 },
    5:  { home: 3,  away: 2, homeBlackRatio: 0.16, awayBlackRatio: 0.25 },
    6:  { home: 2,  away: 2, homeBlackRatio: 0.12, awayBlackRatio: 0.20 },
    7:  { home: 2,  away: 1, homeBlackRatio: 0.00, awayBlackRatio: 0.00 },
    8:  { home: 1,  away: 1, homeBlackRatio: 0.00, awayBlackRatio: 0.00 },
    9:  { home: 1,  away: 1, homeBlackRatio: 0.00, awayBlackRatio: 0.00 },
    10: { home: 1,  away: 1, homeBlackRatio: 0.00, awayBlackRatio: 0.00 },
    11: { home: 1,  away: 0, homeBlackRatio: 0.00, awayBlackRatio: 0.00 },
  };

  const base = TIER_BASE[resolvedTier];
  const cap = Math.max(500, Number.isFinite(input.capacity) ? input.capacity : 10000);
  const policy = input.stadiumPolicy || 'balanced';
  const isDerby = Boolean(input.isDerby);
  const isWC = Boolean(input.worldCupActive);
  const homeFill = Math.max(0, Math.min(1, input.homeEndFill ?? 0.72));
  const awayFill = Math.max(0, Math.min(1, input.awayEndFill ?? 0.65));

  let homeRaw = base.home;
  let awayRaw = base.away;

  // Stadium scale modifier (mega bowls deploy extra perimeter security; tiny grounds keep it minimal)
  if (cap >= 55000) {
    homeRaw += 2;
    awayRaw += 2;
  } else if (cap >= 25000) {
    homeRaw += 1;
    awayRaw += 1;
  } else if (cap < 3500 && resolvedTier >= 4 && !isDerby) {
    homeRaw = Math.min(homeRaw, 2);
    awayRaw = Math.min(awayRaw, 2);
  }

  // Fan strategy modifier
  if (policy === 'ultras') {
    homeRaw += resolvedTier <= 4 ? 2 : resolvedTier <= 8 ? 1 : 0;
    if (resolvedTier <= 3) awayRaw += 1;
  } else if (policy === 'commercial') {
    homeRaw = Math.max(resolvedTier <= 6 ? 1 : 0, homeRaw - (resolvedTier <= 3 ? 2 : 1));
  } else if (policy === 'family') {
    homeRaw = Math.max(1, homeRaw - (resolvedTier <= 3 ? 1 : 0));
  }

  // High-risk derby & World Cup surge
  if (isDerby) {
    homeRaw += resolvedTier <= 4 ? 2 : 1;
    awayRaw += resolvedTier <= 4 ? 2 : 1;
  }
  if (isWC) {
    homeRaw += 2;
    awayRaw += 2;
  }

  // Small-town / village / reserve home Curva scales home-end steward cordon proportionally
  if (
    typeof input.homeCurvaScaleMult === 'number' &&
    Number.isFinite(input.homeCurvaScaleMult) &&
    input.homeCurvaScaleMult < 0.99 &&
    !isWC
  ) {
    const clampedCurvaMult = Math.max(0.28, Math.min(1.0, input.homeCurvaScaleMult));
    homeRaw = Math.max(1, Math.round(homeRaw * (0.45 + 0.55 * clampedCurvaMult)));
  }

  // Visiting club / country away-curva footprint scales away-end steward cordon authentically
  if (!isWC) {
    if (input.awayCurvaCulture === 'no_away_curva') {
      awayRaw = isDerby ? Math.min(awayRaw, 2) : Math.min(awayRaw, 1);
    } else if (
      typeof input.awayCurvaScaleMult === 'number' &&
      Number.isFinite(input.awayCurvaScaleMult) &&
      input.awayCurvaScaleMult < 0.95
    ) {
      const clampedAwayMult = Math.max(0.22, Math.min(1.0, input.awayCurvaScaleMult));
      awayRaw = Math.max(1, Math.round(awayRaw * (0.35 + 0.65 * clampedAwayMult)));
    }
  }

  // Dynamic crowd-turnout scale-down / scale-up
  const homeTurnoutMult =
    homeFill < 0.02
      ? 0
      : homeFill < 0.22
      ? 0.45
      : homeFill < 0.45
      ? 0.72
      : homeFill >= 0.85
      ? 1.08
      : 1.0;

  const awayTurnoutMult =
    awayFill < 0.02
      ? 0
      : awayFill < 0.18
      ? 0.42
      : awayFill < 0.42
      ? 0.70
      : awayFill >= 0.80
      ? 1.12
      : 1.0;

  let homeCount =
    homeTurnoutMult <= 0
      ? 0
      : Math.max(1, Math.min(MAX_HOME_SECURITY_STEWARDS, Math.round(homeRaw * homeTurnoutMult)));

  let awayCount =
    awayTurnoutMult <= 0
      ? 0
      : awayRaw <= 0 && !isDerby && awayFill < 0.45
      ? 0
      : Math.max(1, Math.min(MAX_AWAY_SECURITY_STEWARDS, Math.round(Math.max(1, awayRaw) * awayTurnoutMult)));

  // Ultra boycott / strike leaves the home terrace silent -> minimal standby security on home end
  if (input.rareEventType === 'ultra_strike') {
    homeCount = resolvedTier <= 3 ? 1 : 0;
  }

  // Orange vs Black tactical vest ratio
  let homeBlackRatio = base.homeBlackRatio + (policy === 'ultras' ? 0.08 : 0) + (isDerby ? 0.18 : 0);
  let awayBlackRatio = base.awayBlackRatio + (isDerby ? 0.20 : 0);
  if (resolvedTier >= 7 && !isDerby) {
    homeBlackRatio = 0;
    awayBlackRatio = 0;
  } else {
    homeBlackRatio = Math.min(0.68, homeBlackRatio);
    awayBlackRatio = Math.min(0.72, awayBlackRatio);
  }

  // Ensure both colors are represented in Tier 1–4 when >= 2 stewards are deployed
  let homeBlackCount = Math.round(homeCount * homeBlackRatio);
  if (homeCount >= 2 && resolvedTier <= 4 && homeBlackCount === 0) homeBlackCount = 1;
  if (homeCount >= 2 && homeBlackCount >= homeCount) homeBlackCount = homeCount - 1;

  let awayBlackCount = Math.round(awayCount * awayBlackRatio);
  if (awayCount >= 2 && resolvedTier <= 4 && awayBlackCount === 0) awayBlackCount = 1;
  if (awayCount >= 2 && awayBlackCount >= awayCount) awayBlackCount = awayCount - 1;

  const homeVests = buildInterleavedSecurityVests(homeCount, homeBlackCount);
  const awayVests = buildInterleavedSecurityVests(awayCount, awayBlackCount);

  return {
    tier: resolvedTier,
    homeCount,
    awayCount,
    homeOrangeCount: homeCount - homeBlackCount,
    homeBlackCount,
    awayOrangeCount: awayCount - awayBlackCount,
    awayBlackCount,
    totalCount: homeCount + awayCount,
    homeVests,
    awayVests,
  };
}

/**
 * Generates collision-free, stand-facing world-space positions for `homeCount` stewards
 * in front of Home Ultras and `awayCount` stewards in front of Away Ultras across
 * rectangular, amateur grass-rail, small-oval, and full Olympic oval venues.
 */
export function computeUltraSecuritySlots(
  dims: StadiumDimensions3D,
  ultrasTierProfile: UltrasSectionTierProfile,
  homeCount: number,
  awayCount: number,
  worldCupActive?: boolean,
  awaySectionFootprint?: AwaySectionFootprint
): { homeSlots: UltraSecuritySlot[]; awaySlots: UltraSecuritySlot[] } {
  const homeSlots: UltraSecuritySlot[] = [];
  const awaySlots: UltraSecuritySlot[] = [];
  const safeHome = Math.max(0, Math.min(MAX_HOME_SECURITY_STEWARDS, Math.round(homeCount)));
  const safeAway = Math.max(0, Math.min(MAX_AWAY_SECURITY_STEWARDS, Math.round(awayCount)));
  const isWC = Boolean(worldCupActive);

  // -------------------------------------------------------------------------
  // 1. HOME ULTRAS SECURITY LINE (facing outward toward the Home Curva terrace)
  // -------------------------------------------------------------------------
  if (safeHome > 0) {
    if (dims.isOvalTrackBowl) {
      const hasWestStand = !dims.isSmallOvalVenue || dims.hasHomeEndStand;
      const rx = Math.max(dims.pitchHalfX + 1.35, dims.ovalInnerRx - 0.72);
      const rz = Math.max(dims.pitchHalfZ + 1.25, dims.ovalInnerRz - 0.72);

      if (hasWestStand) {
        const halfArc = Math.min(
          0.56,
          (dims.isSmallOvalVenue ? 0.44 : 0.62) * Math.max(0.46, ultrasTierProfile.spanFrac)
        );
        const capoGapArc = 0.085;
        for (let i = 0; i < safeHome; i++) {
          let theta: number;
          if (safeHome === 1) {
            // Single local steward stands cleanly beside the capo podium
            theta = Math.PI + 0.14;
          } else {
            const f = i / (safeHome - 1);
            let offset = -halfArc + f * halfArc * 2;
            if (Math.abs(offset) < capoGapArc) {
              offset = (offset < 0 ? -1 : 1) * capoGapArc;
            }
            theta = Math.PI + offset;
          }
          const x = Math.cos(theta) * rx;
          const z = Math.sin(theta) * rz;
          homeSlots.push({
            section: 'home',
            x,
            z,
            rotY: Math.atan2(x, z),
            phase: i * 1.17 + 0.4,
            skinIndex: (i * 2 + 1) % 6,
          });
        }
      } else {
        // Tiny small-oval with North stand only: Home Ultras sit on North-West bend
        const arcStart = -Math.PI * 0.78;
        const arcEnd = -Math.PI * 0.56;
        for (let i = 0; i < safeHome; i++) {
          const f = safeHome === 1 ? 0.5 : i / (safeHome - 1);
          const theta = arcStart + f * (arcEnd - arcStart);
          const x = Math.cos(theta) * rx;
          const z = Math.sin(theta) * rz;
          homeSlots.push({
            section: 'home',
            x,
            z,
            rotY: Math.atan2(x, z),
            phase: i * 1.17 + 0.4,
            skinIndex: (i * 2 + 1) % 6,
          });
        }
      }
    } else if (dims.hasHomeEndStand || dims.isAmateurGround) {
      // Rectangular West end apron right in front of Home Curva (strictly clear of pitch & photographers)
      const apronX = dims.hasHomeEndStand
        ? -(dims.standInnerX - 0.54)
        : -(dims.standInnerX + 0.12);
      const maxHalfZ = dims.hasHomeEndStand
        ? Math.max(2.0, (dims.straightHalfZ - 0.75) * Math.max(0.45, ultrasTierProfile.spanFrac))
        : Math.max(1.8, dims.pitchHalfZ * 0.68 * Math.max(0.42, ultrasTierProfile.spanFrac));
      const capoHalfGap = dims.hasHomeEndStand ? 1.05 : 0.65;

      for (let i = 0; i < safeHome; i++) {
        let z: number;
        if (safeHome === 1) {
          z = capoHalfGap + 0.45;
        } else {
          // Split evenly onto North (-Z) and South (+Z) flanks of the central capo podium
          const northCount = Math.floor(safeHome / 2);
          const southCount = safeHome - northCount;
          if (i < northCount) {
            const f = northCount === 1 ? 0.45 : i / (northCount - 1);
            z = -maxHalfZ + f * Math.max(0.6, maxHalfZ - capoHalfGap);
          } else {
            const sIdx = i - northCount;
            const f = southCount === 1 ? 0.45 : sIdx / (southCount - 1);
            z = capoHalfGap + f * Math.max(0.6, maxHalfZ - capoHalfGap);
          }
        }
        homeSlots.push({
          section: 'home',
          x: apronX,
          z,
          rotY: -Math.PI / 2, // Facing -X directly toward Home Ultras
          phase: i * 1.23 + 0.3,
          skinIndex: (i * 2 + 1) % 6,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. AWAY ULTRAS SECURITY LINE (facing outward toward the Away Sector)
  // -------------------------------------------------------------------------
  if (safeAway > 0) {
    if (dims.isOvalTrackBowl) {
      const rx = Math.max(dims.pitchHalfX + 1.35, dims.ovalInnerRx - 0.72);
      const rz = Math.max(dims.pitchHalfZ + 1.25, dims.ovalInnerRz - 0.72);
      const arcStart = isWC ? -0.44 : -1.16;
      const arcEnd = isWC ? 0.44 : -0.72;
      for (let i = 0; i < safeAway; i++) {
        const f = safeAway === 1 ? 0.5 : i / (safeAway - 1);
        const theta = arcStart + f * (arcEnd - arcStart);
        const x = Math.cos(theta) * rx;
        const z = Math.sin(theta) * rz;
        awaySlots.push({
          section: 'away',
          x,
          z,
          rotY: Math.atan2(x, z),
          phase: i * 1.31 + 2.1,
          skinIndex: (i * 2 + 3) % 6,
        });
      }
    } else if (isWC && dims.hasAwayEndStand) {
      // World Cup: Away nation occupies full East Goal Stand (+X)
      const apronX = dims.standInnerX - 0.54;
      const halfZ = Math.max(2.4, dims.straightHalfZ - 1.1);
      for (let i = 0; i < safeAway; i++) {
        const f = safeAway === 1 ? 0.5 : i / (safeAway - 1);
        const z = -halfZ + f * halfZ * 2;
        awaySlots.push({
          section: 'away',
          x: apronX,
          z,
          rotY: Math.PI / 2, // Facing +X toward East Stand
          phase: i * 1.31 + 2.1,
          skinIndex: (i * 2 + 3) % 6,
        });
      }
    } else if (dims.hasAwayEndStand) {
      // Standard club match: Away Sector sits in the North-East corner behind the opposing East Goal Stand (+X)
      const apronX = dims.standInnerX - 0.54;
      const halfZ = Math.max(2.4, dims.straightHalfZ - 0.9);
      const minZ = -halfZ;
      const maxZ =
        awaySectionFootprint && awaySectionFootprint.enabled && awaySectionFootprint.stand === 'east_end'
          ? Math.max(minZ + 0.6, Math.min(-0.4, awaySectionFootprint.dividerZ - 0.16))
          : Math.min(-0.4, -halfZ + halfZ * 2 * 0.44);
      for (let i = 0; i < safeAway; i++) {
        const f = safeAway === 1 ? 0.5 : i / (safeAway - 1);
        const z = minZ + f * (maxZ - minZ);
        awaySlots.push({
          section: 'away',
          x: apronX,
          z,
          rotY: Math.PI / 2, // Facing +X toward East Goal Stand Away corner
          phase: i * 1.31 + 2.1,
          skinIndex: (i * 2 + 3) % 6,
        });
      }
    } else if (dims.hasTopStand) {
      // Fallback tiny 1-stand amateur ground: far-right North sideline (-Z)
      const northHalfSpan = dims.isAmateurGround
        ? dims.pitchHalfX * 0.72
        : dims.straightHalfX - 0.4;
      const minX = northHalfSpan * 0.61;
      const maxX = northHalfSpan * 0.96;
      const apronZ = -(dims.standInnerZ - 0.52);

      for (let i = 0; i < safeAway; i++) {
        const f = safeAway === 1 ? 0.5 : i / (safeAway - 1);
        let x = minX + f * (maxX - minX);
        if (Math.abs(x - 10.6) < 0.48) {
          x += x < 10.6 ? -0.45 : 0.45;
          x = Math.max(minX, Math.min(maxX, x));
        }
        awaySlots.push({
          section: 'away',
          x,
          z: apronZ,
          rotY: Math.PI,
          phase: i * 1.31 + 2.1,
          skinIndex: (i * 2 + 3) % 6,
        });
      }
    }
  }

  return { homeSlots, awaySlots };
}

export type FanFlagKind = 'main' | 'short';

export interface FanFlagSpec {
  poleHeight: number;
  poleRadiusTop: number;
  poleRadiusBottom: number;
  poleCenterY: number;
  clothWidth: number;
  clothHeight: number;
  clothCenterY: number;
  clothHalfSpanX: number;
}

/**
 * Distinct European curva flag hierarchy:
 * - main: towering centerpiece Schwenkfahnen waving high above the terrace
 * - homeDoppelhalter / awayDoppelhalter: medium rigid twin-pole banners held mid-height
 * - short: compact hand-waved flags flanking main banners and along sidelines
 */
export const FAN_FLAG_SIZES = {
  main: {
    poleHeight: 4.10,
    poleRadiusTop: 0.048,
    poleRadiusBottom: 0.062,
    poleCenterY: 1.96,
    clothWidth: 2.62,
    clothHeight: 1.56,
    clothCenterY: 3.18,
    clothHalfSpanX: 1.31,
  },
  homeDoppelhalter: {
    poleHeight: 2.30,
    poleRadiusTop: 0.030,
    poleRadiusBottom: 0.034,
    poleCenterY: 1.10,
    clothWidth: 1.62,
    clothHeight: 0.96,
    clothCenterY: 1.68,
    clothHalfSpanX: 0.78,
  },
  awayDoppelhalter: {
    poleHeight: 2.06,
    poleRadiusTop: 0.027,
    poleRadiusBottom: 0.030,
    poleCenterY: 0.98,
    clothWidth: 1.38,
    clothHeight: 0.84,
    clothCenterY: 1.48,
    clothHalfSpanX: 0.66,
  },
  short: {
    poleHeight: 1.74,
    poleRadiusTop: 0.030,
    poleRadiusBottom: 0.036,
    poleCenterY: 0.80,
    clothWidth: 0.96,
    clothHeight: 0.58,
    clothCenterY: 1.32,
    clothHalfSpanX: 0.48,
  },
} as const satisfies Record<'main' | 'homeDoppelhalter' | 'awayDoppelhalter' | 'short', FanFlagSpec>;

/** Assigns centerpiece/alternating slots as towering main flags and flanking slots as compact short flags. */
export function classifyHomeFlagKind(index: number, count: number): FanFlagKind {
  if (count <= 1) return 'main';
  if (count === 2) return index === 0 ? 'main' : 'short';
  if (count === 3) return index === 1 ? 'main' : 'short';
  if (count === 4) return index === 1 || index === 2 ? 'main' : 'short';
  if (count === 5) return index === 2 ? 'main' : 'short';
  if (count === 6) return index === 1 || index === 4 ? 'main' : 'short';
  if (count === 7) return index === 1 || index === 3 || index === 5 ? 'main' : 'short';
  const distFromCenter = Math.abs(index - (count - 1) / 2);
  return distFromCenter < 0.6 || (index > 0 && index < count - 1 && index % 2 === 1) ? 'main' : 'short';
}

/**
 * Picks how many big centerpiece main flags a fan section flies for a given club/match seed:
 * naturally alternates between 1 towering centerpiece flag, 2 twin main flags, or 3 big flags
 * (bounded by available slots) so curva sections feel alive and varied.
 */
export function resolveCurvaFlagMainCount(seed: number, totalFlags: number): number {
  if (totalFlags <= 1) return Math.max(0, totalFlags);
  if (totalFlags === 2) return 1;
  const maxAllowed = totalFlags >= 5 ? 3 : totalFlags >= 3 ? 2 : 1;
  const bucket = Math.abs(Math.floor(seed)) % 3; // 0 -> 1 big flag, 1 -> 2 big flags, 2 -> 3 big flags
  const desired = bucket === 0 ? 1 : bucket === 1 ? 2 : 3;
  return Math.max(1, Math.min(maxAllowed, desired));
}

/**
 * Assigns 'main' vs 'short' flags across a curva section with deterministic variation so
 * some clubs/matches fly 1 giant flag while others fly 2 or 3 alongside short flags.
 */
export function classifyHomeFlagKindWithVariation(
  index: number,
  count: number,
  seed: number
): FanFlagKind {
  if (count <= 1) return 'main';
  if (index < 0 || index >= count) return 'short';
  const mainCount = resolveCurvaFlagMainCount(seed, count);
  if (mainCount === 1) {
    const center = Math.floor((count - 1) / 2);
    return index === center ? 'main' : 'short';
  }
  if (mainCount === 2) {
    if (count === 3) {
      return Math.abs(Math.floor(seed)) % 2 === 0
        ? index === 0 || index === 2 ? 'main' : 'short'
        : index === 0 || index === 1 ? 'main' : 'short';
    }
    const left = Math.max(0, Math.floor(count * 0.28));
    const right = Math.min(count - 1, Math.ceil((count - 1) * 0.72));
    return index === left || index === right ? 'main' : 'short';
  }
  // mainCount === 3
  const center = Math.floor((count - 1) / 2);
  const left = Math.max(0, center - Math.max(1, Math.floor((count - 1) / 3)));
  const right = Math.min(count - 1, center + Math.max(1, Math.floor((count - 1) / 3)));
  return index === left || index === center || index === right ? 'main' : 'short';
}

/**
 * Computes the maximum safe uniform scale for a fan flag so neither its pole tip nor cloth
 * ever pokes up into or through an overhanging stadium roof soffit/deck.
 */
export function computeRoofSafeFlagScale(
  flagBaseY: number,
  roofBottomY: number | null | undefined,
  poleTopLocalY: number,
  margin = 0.34,
  minScale = 0.32
): number {
  if (roofBottomY == null || !Number.isFinite(roofBottomY) || poleTopLocalY <= 0) {
    return 1.5;
  }
  const clearance = roofBottomY - margin - flagBaseY;
  if (clearance <= 0.15) return minScale;
  return Math.max(minScale, Math.min(1.5, clearance / poleTopLocalY));
}

/**
 * Pure visual metrics & palette for retro pixel-action 3D football players
 * (crisp dark-navy ink outlines, blocky-chibi oversized head with wide stepped hair tuft,
 * flat-faced jersey torso, exposed skin knee gap, white socks with cuff stripe, navy boots
 * with white sole highlight, and readable checkered black-and-white football).
 */
export const RETRO_PLAYER_STYLE = {
  outlineColor: '#1A2136',
  outlineScale: 1.12,
  bootColor: '#1E2C54',
  bootSoleColor: '#F8FAFC',
  defaultSockColor: '#F8FAFC',
  eyeColor: '#111827',
  hairPalette: ['#1E2438', '#3B2820', '#5C3420', '#C48A28'] as const,
  ballRadius: 0.25,
  ballOutlineScale: 1.14,
  headSize: [0.34, 0.28, 0.30] as const,
  hairCrownSize: [0.37, 0.10, 0.32] as const,
  hairBackSize: [0.36, 0.19, 0.10] as const,
  hairFringeSize: [0.35, 0.06, 0.09] as const,
  eyeSize: [0.048, 0.062, 0.025] as const,
  torsoSize: [0.42, 0.42, 0.26] as const,
  collarSize: [0.22, 0.055, 0.20] as const,
  neckSize: [0.13, 0.065, 0.13] as const,
  shortsSize: [0.40, 0.19, 0.25] as const,
  waistBandSize: [0.41, 0.042, 0.26] as const,
  thighSize: [0.145, 0.115, 0.145] as const,
  kneeSize: [0.118, 0.088, 0.118] as const,
  shinSize: [0.128, 0.16, 0.128] as const,
  sockCuffSize: [0.138, 0.044, 0.138] as const,
  bootSize: [0.136, 0.086, 0.215] as const,
  bootSoleSize: [0.142, 0.028, 0.222] as const,
  shoulderSize: [0.132, 0.118, 0.132] as const,
  sleeveUpperSize: [0.128, 0.125, 0.128] as const,
  sleeveCuffSize: [0.136, 0.036, 0.136] as const,
  forearmSize: [0.098, 0.145, 0.098] as const,
  handSize: [0.096, 0.096, 0.092] as const,
  fullArmSize: [0.118, 0.275, 0.118] as const,
} as const;





