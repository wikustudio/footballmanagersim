/**
 * Pure configuration and kinematic helpers for tier-authentic 3D match details
 * (lower-tier dugouts/wear/props, upper-tier VAR/ball kids/derby blimp, referee
 * yellow/red cards, active substitutions, and varied goal celebrations).
 *
 * Strictly zero DOM/Three.js imports so node:test can verify every invariant.
 */

export type DugoutTierGrade = 'flagship' | 'pro' | 'regional' | 'grassroots';

export type GoalCelebrationStyle =
  | 'corner_sprint'
  | 'knee_slide'
  | 'arms_up_run'
  | 'teammate_huddle';

export interface DugoutTierConfig {
  grade: DugoutTierGrade;
  hasGlassSideWalls: boolean;
  hasLedTrim: boolean;
  hasPaddedSeats: boolean;
  hasCorrugatedRoof: boolean;
  hasWoodenShelter: boolean;
  hasWaterCrate: boolean;
  hasBallBag: boolean;
  hasTrainingCones: boolean;
  roofHeight: number;
  roofWidth: number;
}

export interface PitchWearProfile {
  goalmouthOpacity: number;
  penaltySpotOpacity: number;
  centerOpacity: number;
  tintHex: string;
}

/**
 * Scales team dugouts authentically from Tier 1 smoked-glass luxury shelters
 * down to painted corrugated steel (T4-5) and rustic grassroots wooden benches (T6+).
 */
export function resolveDugoutTierConfig(
  tier: number,
  isAmateurGround: boolean
): DugoutTierConfig {
  const safeTier = Math.max(1, Math.round(tier || 1));
  if (!isAmateurGround && safeTier <= 1) {
    return {
      grade: 'flagship',
      hasGlassSideWalls: true,
      hasLedTrim: true,
      hasPaddedSeats: true,
      hasCorrugatedRoof: false,
      hasWoodenShelter: false,
      hasWaterCrate: true,
      hasBallBag: false,
      hasTrainingCones: false,
      roofHeight: 1.34,
      roofWidth: 3.65,
    };
  }
  if (!isAmateurGround && safeTier <= 3) {
    return {
      grade: 'pro',
      hasGlassSideWalls: true,
      hasLedTrim: false,
      hasPaddedSeats: false,
      hasCorrugatedRoof: false,
      hasWoodenShelter: false,
      hasWaterCrate: true,
      hasBallBag: false,
      hasTrainingCones: false,
      roofHeight: 1.30,
      roofWidth: 3.45,
    };
  }
  if (!isAmateurGround && safeTier <= 5) {
    return {
      grade: 'regional',
      hasGlassSideWalls: false,
      hasLedTrim: false,
      hasPaddedSeats: false,
      hasCorrugatedRoof: true,
      hasWoodenShelter: false,
      hasWaterCrate: true,
      hasBallBag: true,
      hasTrainingCones: true,
      roofHeight: 1.24,
      roofWidth: 3.25,
    };
  }
  return {
    grade: 'grassroots',
    hasGlassSideWalls: false,
    hasLedTrim: false,
    hasPaddedSeats: false,
    hasCorrugatedRoof: false,
    hasWoodenShelter: true,
    hasWaterCrate: true,
    hasBallBag: true,
    hasTrainingCones: true,
    roofHeight: 1.18,
    roofWidth: 3.05,
  };
}

/**
 * Computes subtle turf wear intensity for goalmouths, penalty spots, and center circle.
 * Lower tiers, rainy matches, and late-season fixtures show grittier worn grass patches;
 * early-season Tier 1 pitches stay nearly pristine.
 */
export function resolvePitchWearProfile(params: {
  tier: number;
  seasonProgress: number; // 0..1
  isRain: boolean;
  isSnow?: boolean;
}): PitchWearProfile {
  const safeTier = Math.max(1, Math.round(params.tier || 1));
  const progress = Math.max(0, Math.min(1, params.seasonProgress || 0));
  const tierFactor = safeTier <= 1 ? 0.25 : safeTier <= 3 ? 0.52 : safeTier <= 5 ? 0.78 : 1.0;
  const weatherBoost = params.isRain ? 0.36 : params.isSnow ? 0.16 : 0;
  const raw = Math.min(1, tierFactor * (0.28 + progress * 0.56) + weatherBoost);

  return {
    goalmouthOpacity: Number((raw * 0.52).toFixed(3)),
    penaltySpotOpacity: Number((raw * 0.38).toFixed(3)),
    centerOpacity: Number((raw * 0.24).toFixed(3)),
    tintHex: params.isRain ? '#5B4631' : '#7A6340',
  };
}

/**
 * Pitchside VAR monitor is installed exclusively in top two professional tiers.
 */
export function shouldShowVarMonitor(tier: number, isAmateurGround: boolean): boolean {
  return !isAmateurGround && Math.max(1, Math.round(tier || 1)) <= 2;
}

/**
 * Ball kids crouch behind the boards in Tiers 1-3 (6 in Tier 1, 4 in Tiers 2-3, 0 below).
 */
export function resolveBallKidCount(tier: number, isAmateurGround: boolean): number {
  if (isAmateurGround) return 0;
  const safeTier = Math.max(1, Math.round(tier || 1));
  if (safeTier <= 1) return 6;
  if (safeTier <= 3) return 4;
  return 0;
}

/**
 * Aerial camera blimp orbits high above Tier 1 marquee derbies, cup finals, or World Cup nights.
 */
export function shouldShowAerialBlimp(params: {
  tier: number;
  isDerby?: boolean;
  isWorldCup?: boolean;
  isLegendTestimonial?: boolean;
  isLive?: boolean;
}): boolean {
  const safeTier = Math.max(1, Math.round(params.tier || 1));
  if (safeTier > 1) return false;
  return Boolean(params.isDerby || params.isWorldCup || params.isLegendTestimonial);
}

/**
 * Deterministic celebration picker so goals vary visibly across corner sprints,
 * dramatic knee slides, arms-up runs, and tight teammate huddles.
 */
export function resolveGoalCelebrationStyle(seed: number): GoalCelebrationStyle {
  const idx = Math.abs(Math.floor(seed)) % 4;
  if (idx === 0) return 'corner_sprint';
  if (idx === 1) return 'knee_slide';
  if (idx === 2) return 'teammate_huddle';
  return 'arms_up_run';
}

/**
 * Determines yellow vs red card flash on a tactical foul (rare red card ~14%).
 */
export function resolveFoulCardType(roll01: number): 'yellow' | 'red' {
  return roll01 >= 0.86 ? 'red' : 'yellow';
}

/**
 * Computes active-substitution touchline target coordinates near the halfway line
 * when the 4th official lifts the glowing LED substitution board.
 */
export function computeSubJogTarget(params: {
  progress01: number; // 0 (at warmup lane) -> 0.5 (halfway line waiting) -> 1 (back/entered)
  side: 'home' | 'away';
  warmupZ: number;
  pitchHalfZ: number;
}): { x: number; z: number; facing: number } {
  const t = Math.max(0, Math.min(1, params.progress01));
  const homeX = params.side === 'home' ? -8.25 : 8.25;
  const waitX = params.side === 'home' ? -0.95 : 0.95;
  const waitZ = -(params.pitchHalfZ + 0.34);

  if (t < 0.35) {
    const f = t / 0.35;
    return {
      x: homeX + (waitX - homeX) * f,
      z: params.warmupZ + (waitZ - params.warmupZ) * f,
      facing: params.side === 'home' ? Math.PI * 0.5 : -Math.PI * 0.5,
    };
  }
  if (t < 0.72) {
    return { x: waitX, z: waitZ, facing: 0 };
  }
  const f = (t - 0.72) / 0.28;
  return {
    x: waitX + (homeX - waitX) * f,
    z: waitZ + (params.warmupZ - waitZ) * f,
    facing: params.side === 'home' ? -Math.PI * 0.5 : Math.PI * 0.5,
  };
}
