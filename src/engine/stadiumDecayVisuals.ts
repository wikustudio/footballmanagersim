export const STADIUM_CONDITION_MIN = 10;
export const STADIUM_DECAY_VISUAL_THRESHOLD = 30;
export const STADIUM_DOUBLE_CLOSURE_THRESHOLD = 20;

export interface StadiumDecayProfile {
  /** Exact condition clamped to [10, 100], or 100 if unset. */
  condition: number;
  /** True strictly when condition < 30%. At 30% and above, the bowl remains visually clean. */
  isDecayed: boolean;
  /** Normalized severity in [0, 1] across 30% -> 10% (0 when >= 30%). */
  severity: number;
  /** True when at least one seating bay is physically tarped off / closed. */
  isClosedSections: boolean;
  /** 0 (>=30%), 1 (20%–29%), or 2 (<20%). */
  closedSectionCount: number;
  /** Approximate fraction of open-bowl seats showing ripped-out/missing concrete gaps. */
  missingSeatRatio: number;
  /** Blend factor [0, 0.68] for weathered concrete tint on closed/aged seating (<30%). */
  weatheringFactor: number;
  /** Subtle seat fading patina [0, 0.24] across 84% -> 30% (0 at >=85%) so aging is gently visible in Venue before closures. */
  patinaFactor: number;
  /** Compact HUD label when decayed, otherwise null. */
  badgeLabel: string | null;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function hash2D(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 10000) / 10000;
}

export function computeStadiumDecayProfile(stadiumCondition?: number): StadiumDecayProfile {
  if (typeof stadiumCondition !== 'number' || !Number.isFinite(stadiumCondition)) {
    return {
      condition: 100,
      isDecayed: false,
      severity: 0,
      isClosedSections: false,
      closedSectionCount: 0,
      missingSeatRatio: 0,
      weatheringFactor: 0,
      patinaFactor: 0,
      badgeLabel: null,
    };
  }

  const c = Math.round(clamp(stadiumCondition, STADIUM_CONDITION_MIN, 100));
  if (c >= STADIUM_DECAY_VISUAL_THRESHOLD) {
    const patinaFactor =
      c >= 85 ? 0 : Math.round(((85 - c) / (85 - STADIUM_DECAY_VISUAL_THRESHOLD)) * 0.24 * 1000) / 1000;
    return {
      condition: c,
      isDecayed: false,
      severity: 0,
      isClosedSections: false,
      closedSectionCount: 0,
      missingSeatRatio: 0,
      weatheringFactor: 0,
      patinaFactor,
      badgeLabel: null,
    };
  }

  const severity = clamp((STADIUM_DECAY_VISUAL_THRESHOLD - c) / (STADIUM_DECAY_VISUAL_THRESHOLD - STADIUM_CONDITION_MIN), 0, 1);
  const closedSectionCount = c < STADIUM_DOUBLE_CLOSURE_THRESHOLD ? 2 : 1;

  return {
    condition: c,
    isDecayed: true,
    severity: Math.round(severity * 1000) / 1000,
    isClosedSections: true,
    closedSectionCount,
    missingSeatRatio: Math.round((0.14 + severity * 0.24) * 1000) / 1000,
    weatheringFactor: Math.round((0.25 + severity * 0.43) * 1000) / 1000,
    patinaFactor: 0.24,
    badgeLabel: 'Closed Sections',
  };
}

/**
 * Determines whether a seat falls inside a physically closed / tarped bay.
 * Uses normalized section, row fraction, and lateral position so it fits
 * rectangular, oval, 1-tier, multi-tier, and asymmetric lower-league grounds.
 * Section numbers match CrowdSection enum:
 *   HomeCurva=0, AwayEnd=1, NorthMain=2, SouthMain=3, CornerHome=4, CornerAway=5.
 */
export function isSeatInClosedDecayBay(params: {
  sec: number;
  x: number;
  rowFrac: number;
  isWing?: number;
  condition?: number;
  maxAbsX: number;
}): boolean {
  const profile = computeStadiumDecayProfile(params.condition);
  if (!profile.isDecayed) return false;

  const { sec, x, rowFrac, maxAbsX } = params;
  const safeMaxX = Math.max(8, maxAbsX);
  const doubleClosed = profile.closedSectionCount >= 2;

  // Primary closed bay on NorthMain upper/outer stand (clearly visible in Broadcast & Top-Down).
  const northMinRow = doubleClosed ? 0.30 : 0.40;
  const northMinX = doubleClosed ? -safeMaxX * 0.04 : safeMaxX * 0.08;
  if (sec === 2 && rowFrac >= northMinRow && x >= northMinX) {
    return true;
  }

  // Fallback for ultra-compact or wing-labeled bowls lacking standard NorthMain outer rows.
  if (sec === 2 && params.isWing === 1 && rowFrac >= 0.48) {
    return true;
  }

  if (doubleClosed) {
    // Second opposite closed bay on SouthMain upper stand (unmistakable from any camera angle).
    if (sec === 3 && rowFrac >= 0.34 && x <= safeMaxX * 0.02) {
      return true;
    }
    // Upper away corner also condemned below 20%.
    if (sec === 5 && rowFrac >= 0.35) {
      return true;
    }
  }

  return false;
}

/**
 * True for seats along the front boundary row of a closed bay so caution barrier
 * strips can hug the exact contour separating open rows from tarped closures.
 */
export function isSeatOnClosedBayFrontEdge(params: {
  sec: number;
  x: number;
  rowFrac: number;
  condition?: number;
  maxAbsX: number;
}): boolean {
  const profile = computeStadiumDecayProfile(params.condition);
  if (!profile.isDecayed) return false;

  const { sec, x, rowFrac, maxAbsX } = params;
  const safeMaxX = Math.max(8, maxAbsX);
  const doubleClosed = profile.closedSectionCount >= 2;

  const northMinRow = doubleClosed ? 0.30 : 0.40;
  const northMinX = doubleClosed ? -safeMaxX * 0.04 : safeMaxX * 0.08;
  if (sec === 2 && x >= northMinX && rowFrac >= northMinRow && rowFrac <= northMinRow + 0.11) {
    return true;
  }

  if (doubleClosed) {
    if (sec === 3 && x <= safeMaxX * 0.02 && rowFrac >= 0.34 && rowFrac <= 0.45) {
      return true;
    }
    if (sec === 5 && rowFrac >= 0.35 && rowFrac <= 0.46) {
      return true;
    }
  }

  return false;
}

/**
 * Deterministic spatial clustering for missing / ripped-out stadium chairs below 30%.
 * Strictly false at 30% and above. Creates believable 2–6 seat concrete gaps rather
 * than noisy single-pixel confetti.
 */
export function isSeatMissingDueToDecay(params: {
  index: number;
  sec: number;
  x: number;
  z: number;
  rowFrac: number;
  condition?: number;
}): boolean {
  const profile = computeStadiumDecayProfile(params.condition);
  if (!profile.isDecayed) return false;

  const { index, sec, x, z, rowFrac } = params;
  const cx = Math.floor(x / 3.0);
  const cz = Math.floor(z / 2.2);
  const cr = Math.floor(rowFrac * 6);

  // Coarse cluster mask picks patches of damaged seating; upper rows decay slightly faster.
  const clusterRoll = hash2D(cx * 3 + sec, cz * 5, cr * 7 + 19);
  const rowBias = rowFrac * 0.12;
  const clusterThreshold = Math.min(0.68, profile.missingSeatRatio * 1.45 + rowBias);
  if (clusterRoll > clusterThreshold) return false;

  // Fine per-seat mask leaves jagged partial rows inside damaged patches.
  const seatRoll = hash2D(index, sec * 13 + 7, cr + 3);
  return seatRoll < 0.58 + profile.severity * 0.28;
}
