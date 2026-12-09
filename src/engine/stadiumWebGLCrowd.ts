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
  seatOffsetY: -0.02,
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

export type ArenaMediaLevel = 'local' | 'tier2' | 'tier1';

/**
 * Resolves 3D broadcast & press media presence from the club's league tier.
 * Tier 2 unlocks national TV camera crews, press photographers, TV press box & OB satellite truck.
 * Tier 1 adds overhead 4-cable Spidercam, dual goal-end camera cranes, studio desk & full OB compound.
 */
export function resolveArenaMediaLevel(clubTier?: number): ArenaMediaLevel {
  const t = Number(clubTier ?? 3);
  if (t <= 1) return 'tier1';
  if (t === 2) return 'tier2';
  return 'local';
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

export interface StadiumSeatLayoutBuffers {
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
  section: Uint8Array;
  isWing: Uint8Array;
  seatBlock: Uint8Array;
  rowFrac: Float32Array;
  colorBucket: Uint8Array;
  skinIndex: Uint8Array;
  /** Maps scarf instance index -> seat index */
  scarfSeatIndex: Int32Array;
  /** Maps seat index -> scarf instance index (-1 if none) */
  seatToScarf: Int32Array;
  /** Extra shoulder-to-shoulder standing supporters active in HomeCurva when ultrasStandingSection is ON */
  standingExtra: StadiumStandingExtraBuffers;
}

export function hashDeterministic(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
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
  const isOvalTrackBowl = hasRunningTrack && !arch.isAmateurGround && !isBomboneraLayout;
  const ovalInnerRx = 26.2;
  const ovalInnerRz = 15.2;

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
  stadiumPolicy?: string
): StadiumSeatLayoutBuffers {
  const ultrasTierProfile = computeUltrasSectionTierScale(
    clubTier === undefined ? 1 : clubTier,
    worldCupActive,
    stadiumPolicy
  );
  interface TempSeat {
    x: number;
    y: number;
    z: number;
    rotY: number;
    fillThreshold: number;
    section: CrowdSection;
    isWing: number;
    seatBlock: number;
    rowFrac: number;
    colorBucket: number;
    skinIndex: number;
    hasScarf: boolean;
  }

  const seats: TempSeat[] = [];
  const standingExtras: TempSeat[] = [];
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
    seatBlock = 0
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
    if (section === CrowdSection.HomeCurva) {
      // Home Curva (Fan Section) stays passionate, dense, and cohesive!
      const baseCurva = rowFrac * 0.28 + edgeDistFrac * 0.1 + r1 * 0.48 + pocketWave * 0.14;
      const isUpperUltra = rScatter < 0.18;
      naturalOrder = isUpperUltra ? baseCurva * 0.45 + r1 * 0.18 : baseCurva;
    } else if (section === CrowdSection.AwayEnd) {
      // Away supporters stay grouped cohesively in the Away End
      const baseAway = rowFrac * 0.34 + edgeDistFrac * 0.12 + r1 * 0.42 + pocketWave * 0.12;
      naturalOrder = rScatter < 0.16 ? baseAway * 0.5 + r1 * 0.16 : baseAway;
    } else {
      // Organic arena-style dispersion (lower prime rows dense with subtle gaps -> mid/upper rows
      // smoothly thinning into scattered pockets, pairs, and lone upper-tier fans against dark seats)
      const baseBowl =
        rowFrac * 0.42 + edgeDistFrac * 0.08 + r1 * 0.36 + pocketWave * 0.14;
      const isScatteredRegular = rScatter < 0.21;
      naturalOrder = isScatteredRegular
        ? baseBowl * 0.38 + r1 * 0.18
        : baseBowl;
    }

    naturalOrder = Math.min(0.992, Math.max(0.006, naturalOrder));

    const colorBucket = r2 < 0.56 ? 0 : r2 < 0.84 ? 1 : r2 < 0.94 ? 2 : 3;
    const skinIndex = Math.floor(r3 * 5) % 5;

    seats.push({
      x,
      y,
      z,
      rotY,
      fillThreshold: naturalOrder,
      section,
      isWing: isWing ? 1 : 0,
      seatBlock: seatBlock & 1,
      rowFrac,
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
    seatBlock = 0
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

    // Attendance-faithful front-center-to-back-corner packing: small crowds cluster tightly
    // behind the goal & capo podium, expanding outward and up the terrace as attendance climbs
    const baseCurva =
      rowFrac * 0.44 +
      edgeDistFrac * 0.22 +
      r1 * 0.24 +
      pocketWave * 0.10;
    const naturalOrder = Math.min(0.985, Math.max(0.006, baseCurva));

    const colorBucket = r2 < 0.54 ? 0 : r2 < 0.82 ? 1 : r2 < 0.93 ? 2 : 3;
    const skinIndex = Math.floor(r3 * 5) % 5;

    standingExtras.push({
      x,
      y,
      z,
      rotY,
      fillThreshold: naturalOrder,
      section: CrowdSection.HomeCurva,
      isWing: 0,
      seatBlock: seatBlock & 1,
      rowFrac,
      colorBucket,
      skinIndex,
      hasScarf: r1 < scarfProb,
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

  const colsSideline = dims.isAmateurGround
    ? Math.max(24, Math.round(dims.standDepth * 7.8))
    : Math.max(40, Math.min(68, Math.round(36 + dims.standDepth * 1.85)));

  const colsEnd = dims.isSemiProGround
    ? Math.max(22, Math.round(18 + dims.standDepth * 1.35))
    : Math.max(26, Math.min(44, Math.round(23 + dims.standDepth * 1.15)));

  // Crisp stair aisles dividing sidelines into neat architectural section blocks (like modern arenas)
  const isSidelineAisle = (c: number, totalCols: number): boolean => {
    if (totalCols < 28) return false;
    const a1 = Math.floor(totalCols * 0.2);
    const a2 = Math.floor(totalCols * 0.4);
    const a3 = Math.floor(totalCols * 0.6);
    const a4 = Math.floor(totalCols * 0.8);
    return c === a1 || c === a2 || c === a3 || c === a4;
  };
  const sidelineBlockIndex = (c: number, totalCols: number): number => {
    if (totalCols < 28) return 0;
    const cf = c / Math.max(1, totalCols - 1);
    return Math.min(4, Math.floor(cf * 5));
  };
  const isEndAisle = (c: number, totalCols: number): boolean => {
    if (totalCols < 20) return false;
    if (totalCols >= 24) {
      return c === Math.floor(totalCols * 0.33) || c === Math.floor(totalCols * 0.66);
    }
    return c === Math.floor(totalCols * 0.5);
  };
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
  // TRUE CONTINUOUS 360-DEGREE OVAL BOWL FOR RUNNING TRACK / OLYMPIC STADIUMS
  // =========================================================================
  if (dims.isOvalTrackBowl) {
    const ovalRows = rowsSideline;
    for (let r = 0; r < ovalRows; r++) {
      const rf = r / Math.max(1, ovalRows - 1);
      const d = tierOffsetDepth(rf);
      const rx = dims.ovalInnerRx + d;
      const rz = dims.ovalInnerRz + d;
      // Ramanujan ellipse circumference for uniform physical seat spacing around the entire oval
      const perim =
        Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz)));
      const seatSteps = Math.max(96, Math.round(perim / 0.62));
      const aisleStride = Math.max(8, Math.round(seatSteps / 16));

      for (let s = 0; s < seatSteps; s++) {
        // Leave 16 crisp radial stair aisles dividing the oval into clean architectural blocks
        if (s % aisleStride === 0) continue;
        const theta = ((s + 0.5) / seatSteps) * Math.PI * 2;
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
        const maxH = dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
        const y = tierOffsetY(rf, maxH) + 0.02;
        const rotY = Math.atan2(-cx, -cz);
        const blockIdx = Math.floor(s / aisleStride);

        let sec = CrowdSection.NorthMain;
        let scarfProb = 0.30;
        if (cosT < -0.62) {
          // West curve behind the home goal: active Ultra Section grows from a compact
          // lower-central pocket in lower tiers to the full curve in Tier 1.
          const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
          const maxUltraAng = 0.9 * ultrasTierProfile.spanFrac;
          const isInsideUltraZone =
            angFromWest <= maxUltraAng + 0.02 && rf <= ultrasTierProfile.depthFrac + 0.02;
          if (isInsideUltraZone) {
            sec = CrowdSection.HomeCurva;
            scarfProb = 0.66;
          } else {
            sec = CrowdSection.CornerHome;
            scarfProb = 0.32;
          }
        } else if (sinT < -0.50 && cosT > 0.36 && cosT < 0.78) {
          // Compact dedicated Away Sector on the far-right North sideline (not behind the goal)
          sec = CrowdSection.AwayEnd;
          scarfProb = 0.48;
        } else if (sinT >= 0) {
          sec = CrowdSection.SouthMain;
          scarfProb = 0.28;
        }
        const isWing =
          (Math.abs(cosT) > 0.35 && Math.abs(cosT) <= 0.62 && sec !== CrowdSection.AwayEnd) ||
          (cosT < -0.62 && sec === CrowdSection.CornerHome);
        pushSeat(cx, y, cz, rotY, rf, Math.abs(cosT) * 0.28, sec, isWing, scarfProb, blockIdx);
      }

      // Pack dense standing-terrace supporters inside the oval HomeCurva (interstitial + staggered half-row)
      const maxUltraAng = 0.9 * ultrasTierProfile.spanFrac;
      const ovalSegs = Math.max(4, Math.round(12 * ultrasTierProfile.spanFrac));
      const arcHalf = 0.86 * ultrasTierProfile.spanFrac;
      const effArcStart = Math.PI - arcHalf;
      const effArcEnd = Math.PI + arcHalf;
      const isOvalStandingGangway = (theta: number): boolean => {
        if (ovalSegs < 8) return false;
        const g1 = effArcStart + ((Math.floor(ovalSegs * 0.27) + 0.5) / ovalSegs) * (effArcEnd - effArcStart);
        const g2 = effArcStart + ((Math.floor(ovalSegs * 0.72) + 0.5) / ovalSegs) * (effArcEnd - effArcStart);
        return Math.abs(theta - g1) < 0.032 || Math.abs(theta - g2) < 0.032;
      };

      if (rf <= ultrasTierProfile.depthFrac + 0.02) {
        // Same-row interstitial fans halfway between every base oval seat along the West curve
        for (let s = 0; s < seatSteps; s++) {
          const theta = ((s + 1.0) / seatSteps) * Math.PI * 2;
          const cosT = Math.cos(theta);
          if (cosT >= -0.62) continue;
          const sinT = Math.sin(theta);
          const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
          if (angFromWest > maxUltraAng + 0.02) continue;
          if (isOvalStandingGangway(theta)) continue;
          const jRad = (hashDeterministic(r * 73.1 + s * 19.7) - 0.5) * 0.05;
          const jAng = (hashDeterministic(r * 41.3 + s * 29.1) - 0.5) * 0.004;
          const tJ = theta + jAng;
          const cx = Math.cos(tJ) * (rx + jRad);
          const cz = Math.sin(tJ) * (rz + jRad);
          const southBlend = Math.max(0, Math.sin(tJ));
          const maxH = dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
          const y = tierOffsetY(rf, maxH) + 0.02;
          const rotY = Math.atan2(-cx, -cz);
          const blockIdx = Math.floor(s / aisleStride);
          pushStandingExtra(cx, y, cz, rotY, rf, (angFromWest / Math.max(0.18, maxUltraAng)) * 0.7, 0.54, blockIdx);
        }
      }

      if (r < ovalRows - 1) {
        const rfMid = (r + 0.5) / Math.max(1, ovalRows - 1);
        if (rfMid <= ultrasTierProfile.depthFrac + 0.02) {
          const dMid = tierOffsetDepth(rfMid);
          const rxMid = dims.ovalInnerRx + dMid;
          const rzMid = dims.ovalInnerRz + dMid;
          const perimMid =
            Math.PI * (3 * (rxMid + rzMid) - Math.sqrt((3 * rxMid + rzMid) * (rxMid + 3 * rzMid)));
          const denseSteps = Math.max(192, Math.round(perimMid / 0.30));
          const startTheta = Math.PI - maxUltraAng - 0.02;
          const endTheta = Math.PI + maxUltraAng + 0.02;
          const sMin = Math.floor((startTheta / (Math.PI * 2)) * denseSteps);
          const sMax = Math.ceil((endTheta / (Math.PI * 2)) * denseSteps);
          for (let s = sMin; s <= sMax; s++) {
            const theta = ((s + 0.25) / denseSteps) * Math.PI * 2;
            const cosT = Math.cos(theta);
            if (cosT >= -0.62) continue;
            const sinT = Math.sin(theta);
            const angFromWest = Math.abs(Math.atan2(sinT, -cosT));
            if (angFromWest > maxUltraAng + 0.02) continue;
            if (isOvalStandingGangway(theta)) continue;
            const jRad = (hashDeterministic(r * 97.3 + s * 23.9) - 0.5) * 0.05;
            const jAng = (hashDeterministic(r * 59.7 + s * 37.3) - 0.5) * 0.004;
            const tJ = theta + jAng;
            const cx = Math.cos(tJ) * (rxMid + jRad);
            const cz = Math.sin(tJ) * (rzMid + jRad);
            const southBlend = Math.max(0, Math.sin(tJ));
            const maxH = dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;
            const y = tierOffsetY(rfMid, maxH) + 0.02;
            const rotY = Math.atan2(-cx, -cz);
            pushStandingExtra(cx, y, cz, rotY, rfMid, (angFromWest / Math.max(0.18, maxUltraAng)) * 0.7, 0.52, s & 1);
          }
        }
      }
    }
  } else {
  // 1. NORTH MAIN SIDELINE STAND (-Z, facing +Z -> rotY = 0)
  if (dims.hasTopStand) {
    const halfSpan = dims.isAmateurGround ? dims.pitchHalfX * 0.72 : dims.straightHalfX - 0.4;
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
        // Far-right sideline block (block 4, cf > 0.80) hosts the compact Away Supporters section
        const isAwaySidelineBlock = cf > 0.8;
        pushSeat(
          x,
          y,
          z,
          0,
          rf,
          isAwaySidelineBlock ? Math.abs(cf - 0.9) * 1.5 : edgeDist,
          isAwaySidelineBlock ? CrowdSection.AwayEnd : CrowdSection.NorthMain,
          !isAwaySidelineBlock && edgeDist > 0.58,
          isAwaySidelineBlock ? 0.48 : 0.30,
          blk
        );
      }
    }
  }

  // 2. SOUTH FOREGROUND SIDELINE STAND (+Z, facing -Z -> rotY = Math.PI)
  if (dims.hasBottomStand && !dims.isBomboneraLayout) {
    const halfSpan = dims.straightHalfX - 0.4;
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
        pushSeat(x, y, z, Math.PI, rf, edgeDist, CrowdSection.SouthMain, edgeDist > 0.58, 0.28, blk);
      }
    }
  }

  // 3. HOME CURVA END (-X, facing +X -> rotY = Math.PI / 2) — Ultra section starts compact behind
  // the goal in lower tiers and expands outward/upward into a full-stand wall as the club climbs!
  if (dims.hasHomeEndStand) {
    const halfSpan = dims.isSemiProGround ? dims.straightHalfZ * 0.82 : dims.straightHalfZ - 0.4;
    const fullStandingSpan = Math.max(7.6, dims.straightHalfZ * 1.84);
    const standingSpan = Math.max(2.6, fullStandingSpan * ultrasTierProfile.spanFrac);
    const hasMultiBayStanding = ultrasTierProfile.spanFrac >= 0.58;
    const gangwayZ = standingSpan * 0.17;
    const isStandingGangway = (zVal: number): boolean =>
      hasMultiBayStanding &&
      (Math.abs(zVal - -gangwayZ) < 0.34 || Math.abs(zVal - gangwayZ) < 0.34);
    const ultraHalfZ = halfSpan * Math.min(1, ultrasTierProfile.spanFrac + 0.02);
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
        const isInsideUltraZone =
          edgeDist <= ultrasTierProfile.spanFrac + 0.02 &&
          rf <= ultrasTierProfile.depthFrac + 0.02;
        if (isInsideUltraZone) {
          const localEdge = edgeDist / Math.max(0.18, ultrasTierProfile.spanFrac);
          pushSeat(x, y, z, Math.PI / 2, rf, Math.min(1, localEdge) * 0.7, CrowdSection.HomeCurva, false, 0.66, blk);
          baseUltraZ.push(z);
        } else {
          pushSeat(x, y, z, Math.PI / 2, rf, edgeDist * 0.8, CrowdSection.CornerHome, true, 0.30, blk);
        }
      }

      // Pack dense shoulder-to-shoulder standing supporters on this row between base seats
      // and right up to the crisp yellow stair gangways (active only when ultrasStandingSection is ON)
      if (rf <= ultrasTierProfile.depthFrac + 0.02 && ultraHalfZ > 0.25) {
        const denseCount = Math.max(4, Math.floor((ultraHalfZ * 2) / standingPitchZ));
        for (let dIdx = 0; dIdx <= denseCount; dIdx++) {
          const df = dIdx / Math.max(1, denseCount);
          const zCand = -ultraHalfZ + df * ultraHalfZ * 2;
          if (isStandingGangway(zCand)) continue;
          let overlapsBase = false;
          for (let b = 0; b < baseUltraZ.length; b++) {
            if (Math.abs(zCand - baseUltraZ[b]) < 0.165) {
              overlapsBase = true;
              break;
            }
          }
          if (overlapsBase) continue;
          const jZ = (hashDeterministic(r * 79.3 + dIdx * 17.1) - 0.5) * 0.038;
          const jX = (hashDeterministic(r * 43.7 + dIdx * 31.9) - 0.5) * 0.05;
          const finalZ = isStandingGangway(zCand + jZ) ? zCand : zCand + jZ;
          const localEdge = Math.min(1, Math.abs(finalZ) / Math.max(0.25, ultraHalfZ));
          const blk = hasMultiBayStanding ? (finalZ < -gangwayZ ? 0 : finalZ > gangwayZ ? 2 : 1) : 0;
          pushStandingExtra(x + jX, y, finalZ, Math.PI / 2, rf, localEdge * 0.7, 0.54, blk);
        }
      }

      // Staggered intermediate half-row standing supporters filling concrete depth strips between rows
      if (r < rowsEnd - 1) {
        const rfMid = (r + 0.5) / Math.max(1, rowsEnd - 1);
        if (rfMid <= ultrasTierProfile.depthFrac + 0.02 && ultraHalfZ > 0.25) {
          const yMid = tierOffsetY(rfMid, dims.standHeight);
          const xMid = -(dims.standInnerX + tierOffsetDepth(rfMid));
          const denseCount = Math.max(4, Math.floor((ultraHalfZ * 2) / standingPitchZ));
          const staggerOffset = standingPitchZ * 0.48;
          for (let dIdx = 0; dIdx < denseCount; dIdx++) {
            const zBase = -ultraHalfZ + staggerOffset + dIdx * standingPitchZ;
            if (zBase > ultraHalfZ) break;
            if (isStandingGangway(zBase)) continue;
            const jZ = (hashDeterministic(r * 101.7 + dIdx * 23.3) - 0.5) * 0.048;
            const jX = (hashDeterministic(r * 61.3 + dIdx * 41.1) - 0.5) * 0.045;
            const finalZ = isStandingGangway(zBase + jZ) ? zBase : zBase + jZ;
            const localEdge = Math.min(1, Math.abs(finalZ) / Math.max(0.25, ultraHalfZ));
            const blk = hasMultiBayStanding ? (finalZ < -gangwayZ ? 0 : finalZ > gangwayZ ? 2 : 1) : 0;
            pushStandingExtra(xMid + jX, yMid, finalZ, Math.PI / 2, rfMid, localEdge * 0.7, 0.52, blk);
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

  // 4. EAST GOAL STAND (+X, facing -X -> rotY = -Math.PI / 2) — Home supporters behind the East goal
  if (dims.hasAwayEndStand) {
    const halfSpan = dims.straightHalfZ - 0.4;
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
        pushSeat(x, y, z, -Math.PI / 2, rf, edgeDist * 0.8, CrowdSection.CornerAway, true, 0.30, blk);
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
            blk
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
  const bowlAngle = new Float32Array(count);
  const phase = new Float32Array(count);
  const freq = new Float32Array(count);
  const fillThreshold = new Float32Array(count);
  const section = new Uint8Array(count);
  const isWing = new Uint8Array(count);
  const seatBlock = new Uint8Array(count);
  const rowFrac = new Float32Array(count);
  const colorBucket = new Uint8Array(count);
  const skinIndex = new Uint8Array(count);
  const seatToScarf = new Int32Array(count);

  const scarfList: number[] = [];

  for (let i = 0; i < count; i++) {
    const s = seats[i];
    x[i] = s.x;
    y[i] = s.y;
    z[i] = s.z;
    rotY[i] = s.rotY;
    bowlAngle[i] = Math.atan2(s.z, s.x);
    phase[i] = hashDeterministic(i * 19.7 + 3.1) * Math.PI * 2;
    freq[i] = 0.72 + hashDeterministic(i * 31.3 + 7.7) * 0.66;
    fillThreshold[i] = s.fillThreshold;
    section[i] = s.section;
    isWing[i] = s.isWing;
    seatBlock[i] = s.seatBlock;
    rowFrac[i] = s.rowFrac;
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

  return {
    count,
    scarfCount: scarfList.length,
    x,
    y,
    z,
    rotY,
    bowlAngle,
    phase,
    freq,
    fillThreshold,
    section,
    isWing,
    seatBlock,
    rowFrac,
    colorBucket,
    skinIndex,
    scarfSeatIndex: Int32Array.from(scarfList),
    seatToScarf,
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
 * - World Cup neutral-venue matches: 50/50 dual-nation bowl split (`isWorldCupAwayHalfSeat`).
 */
export function isFanOnAwaySide(
  section: CrowdSection,
  seatX: number,
  isWorldCup: boolean
): boolean {
  if (isWorldCup) return isWorldCupAwayHalfSeat(seatX, section);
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
  rareEventType?: RareStadiumEventType | null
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
  const northMidFill = Math.min(1, Math.max(seatProfile.oppositeMidfieldFill, totalRatio * 0.84) + (stadiumPolicy === 'commercial' ? 0.07 : 0));
  const southMidFill = Math.min(1, Math.max(seatProfile.mainMidfieldFill, totalRatio * 0.86) + (stadiumPolicy === 'commercial' ? 0.07 : 0));
  const northWingFill = Math.min(
    1,
    Math.max(seatProfile.oppositeWingFill, totalRatio * 0.70 + 0.07) + policySideBoost
  );
  const southWingFill = Math.min(
    1,
    Math.max(seatProfile.mainWingFill, totalRatio * 0.72 + 0.07) + policySideBoost
  );
  const cornerSpreadFill = Math.min(
    1,
    Math.max(seatProfile.cornerFill, totalRatio * 0.56 + 0.05) + (stadiumPolicy === 'family' ? 0.05 : 0)
  );

  let sectionFill = southMidFill;
  if (sec === CrowdSection.HomeCurva) {
    sectionFill =
      stadiumPolicy === 'ultras'
        ? Math.min(1, seatProfile.homeEndFill * 1.14 + 0.06)
        : stadiumPolicy === 'commercial'
        ? Math.max(0.22, seatProfile.homeEndFill * 0.76)
        : seatProfile.homeEndFill;
  } else if (sec === CrowdSection.AwayEnd) {
    // Honor dynamic per-matchday away turnout directly so sparse away trips (~18-35%)
    // and packed derby allocations (~88-100%) are immediately visible in the stands!
    sectionFill = isWorldCup
      ? Math.max(0.92, seatProfile.awayEndFill)
      : seatProfile.awayEndFill;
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
  // Fades cleanly to 0 at >=96% sellouts so sold-out matches pack every seat!
  let adjustedThreshold = layout.fillThreshold[index];
  if (matchdaySpreadSeed !== 0 && sectionFill > 0.04 && sectionFill < 0.96) {
    const selloutFade = Math.min(1, (0.96 - sectionFill) / 0.24);
    const secSpreadWeight =
      sec === CrowdSection.HomeCurva
        ? 0.35
        : sec === CrowdSection.AwayEnd
        ? 0.58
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
      Math.min(0.99, adjustedThreshold + (pocketWave + microScatter) * secSpreadWeight * selloutFade)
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
 * Computes per-fan vertical bounce and overhead scarf raise/sway for GPU InstancedMesh
 * animation ticks (~30 Hz idle, 60 Hz during live match simulation & goal frenzies).
 *
 * Uses staggered spatial-cluster & per-spectator phase offsets so the crowd moves in a
 * continuous, organic rippling wave rather than a rigid synchronized jump. Individual
 * spectators vary noticeably in jump height and bounce tempo—from wild cheerers leaping
 * high with scarves raised overhead to calmer fans bobbing gently in place.
 *
 * Goal celebrations are strictly side-aware: when home scores, away fans stay subdued
 * with lowered scarves; when away scores, away fans erupt while home fans fall silent.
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
  isAwayFanOverride?: boolean
): { jumpY: number; scarfLift: number; scarfTilt: number } {
  const clampedRow = Math.max(0, Math.min(1, rowFrac));
  const clampedFreq = Math.max(0.55, Math.min(1.65, freq));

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

  // Conceding side reaction: stunned quiet stands, virtually no jumping, scarves lowered
  if (goalReaction === 'conceded') {
    const subtleBreath = Math.abs(Math.sin(tSec * 1.4 * clampedFreq + phase)) * 0.012;
    return { jumpY: subtleBreath, scarfLift: 0, scarfTilt: 0 };
  }

  const celebratingGoal = goalReaction === 'celebrate';

  // Deterministic individual enthusiasm personality (0..1):
  // separates wild cheerers from active bouncers and relaxed bobbers-in-place
  const personalitySeed = 0.5 + 0.5 * Math.sin(phase * 3.17 + clampedFreq * 7.43);

  // Small spatial cluster phase gradient across stand angle & row depth + individual phase stagger
  // produces a continuous, rolling rippling wave rather than uniform lockstep jumping.
  const clusterPhase = bowlAngle * 5.6 + clampedRow * 3.4;

  if (section === CrowdSection.HomeCurva) {
    // Passionate terrace energy: continuous rippling chant wave with individual speed & height variance
    const baseAngSpeed = celebratingGoal ? 9.8 : isLive ? 7.2 : 5.4;
    // Neighbors bounce slightly faster or slower around the terrace rhythm
    const personalSpeed = baseAngSpeed * (0.64 + clampedFreq * 0.36);

    // Staggered phase offset per cluster & spectator -> continuous rippling wave
    const staggeredOffset = clusterPhase * 0.85 + phase * 0.72;
    const bounceAngle = tSec * personalSpeed + staggeredOffset;
    const rawHop = Math.abs(Math.sin(bounceAngle));
    // Snappy organic bounce profile with slight hang-time at apex
    const hop = Math.pow(rawHop, 1.15);

    // Continuous travelling terrace crest rolling smoothly through the curva
    const waveSpeed = celebratingGoal ? 5.2 : isLive ? 3.5 : 2.4;
    const terraceWave = 0.5 + 0.5 * Math.sin(tSec * waveSpeed - bowlAngle * 4.4 - clampedRow * 2.5);

    // Individual excitement tiers in the ultra section:
    // ~18% bobbing in place (0.40..0.56), ~47% active bouncing (0.76..1.10), ~35% cheering wildly (1.24..1.64)
    let ampMult: number;
    if (personalitySeed < 0.18) {
      ampMult = 0.40 + (personalitySeed / 0.18) * 0.16;
    } else if (personalitySeed < 0.65) {
      ampMult = 0.76 + ((personalitySeed - 0.18) / 0.47) * 0.34;
    } else {
      ampMult = 1.24 + ((personalitySeed - 0.65) / 0.35) * 0.40;
    }

    const energy = celebratingGoal ? 2.05 : isLive ? 1.42 : 1.0;
    const policyMult = isUltrasPolicy ? 1.2 : 1.0;
    const waveMod = 0.72 + terraceWave * 0.48;

    const jumpY = hop * 0.21 * energy * policyMult * ampMult * waveMod;

    // Expressive rippling scarf raises sweeping across the Home Curva
    const scarfWave =
      0.5 +
      0.5 *
        Math.sin(
          tSec * (celebratingGoal ? 4.4 : isLive ? 2.1 : 1.45) -
            bowlAngle * 3.2 -
            clampedRow * 1.8 +
            phase * 0.38
        );
    const wildScarfBoost = personalitySeed > 0.62 ? 0.34 : personalitySeed > 0.28 ? 0.14 : 0;
    const scarfLift = Math.min(
      1,
      celebratingGoal
        ? 0.68 + hop * 0.22 + scarfWave * 0.14
        : scarfWave * 0.72 + hop * 0.26 + wildScarfBoost
    );
    const scarfTilt =
      Math.sin(tSec * (celebratingGoal ? 9.5 : 5.4) * (0.78 + clampedFreq * 0.22) + staggeredOffset) *
      (celebratingGoal ? 0.36 : 0.28);

    return { jumpY, scarfLift, scarfTilt };
  }

  const energy = celebratingGoal ? (isAwayFan ? 2.25 : 2.0) : isLive ? 1.42 : 1.0;
  const secBoost = section === CrowdSection.AwayEnd ? 1.18 : 0.90;

  // Individual enthusiasm diversity across Away End & general stands:
  // ~32% bobbing gently in place, ~44% medium bounce, ~24% cheering wildly
  const wildThreshold = section === CrowdSection.AwayEnd ? 0.68 : 0.76;
  const bobThreshold = section === CrowdSection.AwayEnd ? 0.22 : 0.32;
  let ampMult: number;
  let speedBias: number;
  if (personalitySeed < bobThreshold) {
    // Calm spectator gently bobbing in place (or jumping enthusiastically when their team scores!)
    ampMult = celebratingGoal
      ? 0.62 + (personalitySeed / bobThreshold) * 0.22
      : 0.22 + (personalitySeed / bobThreshold) * 0.18;
    speedBias = 0.80 + (personalitySeed / bobThreshold) * 0.10;
  } else if (personalitySeed < wildThreshold) {
    // Standard engaged supporter
    const t = (personalitySeed - bobThreshold) / (wildThreshold - bobThreshold);
    ampMult = celebratingGoal ? 0.92 + t * 0.38 : 0.56 + t * 0.42;
    speedBias = 0.94 + t * 0.14;
  } else {
    // Cheering wildly — higher jumps, faster tempo, eager scarf raises
    const t = (personalitySeed - wildThreshold) / (1 - wildThreshold);
    ampMult = 1.18 + t * 0.46;
    speedBias = 1.10 + t * 0.18;
  }

  // Continuous 360-degree travelling wave rippling smoothly across bowl angle & rows
  const waveSpeed = celebratingGoal ? 4.8 : isLive ? 3.1 : 2.1;
  const waveCrest = Math.max(0, Math.sin(tSec * waveSpeed - bowlAngle * 2.4 - clampedRow * 1.15));

  // Staggered phase offset per spectator & local cluster -> rippling wave rather than synchronized jump
  const chantSpeed = (celebratingGoal ? 9.4 : isLive ? 6.4 : 4.2) * clampedFreq * speedBias;
  const staggeredPhase = phase + clusterPhase * 0.42;
  const hop = Math.abs(Math.sin(tSec * chantSpeed + staggeredPhase));

  // Bobbers still rise slightly when the big stadium wave crest rolls right over their row
  const waveFloorLift = waveCrest * (0.16 + ampMult * 0.14);
  const jumpY = (hop * 0.13 * ampMult + hop * waveFloorLift) * energy * secBoost;

  // Rippling scarf raises: wave crests + wild cheerers + goal eruptions
  const scarfRipple =
    0.5 +
    0.5 *
      Math.sin(
        tSec * (celebratingGoal ? 4.2 : isLive ? 2.2 : 1.5) - bowlAngle * 2.6 - clampedRow * 1.4 + phase * 0.4
      );
  const wildScarfBoost = personalitySeed >= wildThreshold ? 0.34 : personalitySeed >= bobThreshold ? 0.10 : 0;
  const scarfLift = Math.min(
    1,
    celebratingGoal
      ? 0.68 + hop * 0.22 + scarfRipple * 0.14
      : waveCrest * 0.68 + scarfRipple * 0.24 + (hop > 0.68 ? 0.22 : 0) + wildScarfBoost
  );
  const scarfTilt =
    Math.sin(tSec * (celebratingGoal ? 10.5 : 5.8) * clampedFreq + staggeredPhase) *
    (celebratingGoal ? 0.36 : 0.30);

  return { jumpY, scarfLift, scarfTilt };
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
  phaseOffsetSec = 0
): { flareIntensity: number; smokeIntensity: number } {
  if (isGoal) return { flareIntensity: 1, smokeIntensity: 1 };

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

  return { flareIntensity, smokeIntensity };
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
  stadiumPolicy?: string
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

  if (stadiumPolicy === 'ultras') {
    return {
      tier: resolvedTier,
      ...ULTRAS_FIRST_TABLE[resolvedTier],
    };
  }

  const base = BALANCED_TABLE[resolvedTier];

  if (stadiumPolicy === 'family') {
    // Grassroots & Family: slower ultra-section expansion as affordable family stands lead growth
    return {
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
  }

  if (stadiumPolicy === 'commercial') {
    // Executive Hospitality: noticeably smaller, squeezed ultra terrace across every division
    return {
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
  }

  return {
    tier: resolvedTier,
    ...base,
  };
}



