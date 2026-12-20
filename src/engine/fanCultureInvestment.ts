export type FanCultureInvestmentLevel = 'minimal' | 'standard' | 'passionate' | 'fortress';

const COUNTRY_ECONOMY_MULT: Record<string, number> = {
  ENG: 1.6,
  ESP: 1.0,
  GER: 1.0,
  ITA: 0.85,
  FRA: 0.75,
  USA: 0.5,
  BRA: 0.4,
  MEX: 0.3,
  NED: 0.3,
  POR: 0.28,
  BEL: 0.28,
  ARG: 0.28,
  SCO: 0.28,
  AUT: 0.28,
  SUI: 0.32,
  JPN: 0.35,
  KOR: 0.28,
  TUR: 0.28,
  POL: 0.28,
};

export const FAN_CULTURE_INVESTMENT_LEVELS: readonly FanCultureInvestmentLevel[] = [
  'minimal',
  'standard',
  'passionate',
  'fortress',
] as const;

export interface FanCultureInvestmentProfile {
  level: FanCultureInvestmentLevel;
  label: string;
  shortLabel: string;
  summary: string;
  /** Gameplay league table position boost (negative = better finish) */
  homePosBonus: number;
  /** Annual fanbase growth multiplier */
  fanGrowthMult: number;
  /** Additive attendance fill lift (percentage points, e.g. +2.5 => +2.5%) */
  attendanceLiftPct: number;
  /** Main stand crowd energy multiplier (idle ripples, live La Ola, stand-up pockets & goal bounce) */
  mainStandEnergyMult: number;
  /** Curva & main stand scarf frequency multiplier (keeps bounce/sway pure jumping balanced) */
  scarfBalanceMult: number;
  /** Home Curva waving club-logo flag count multiplier */
  flagCountMult: number;
  /** Controls how many North Main sideline club-logo waving flags appear (0..4) */
  sidelineFlagCount: number;
  /** Goal & live confetti density/scale multiplier */
  confettiIntensity: number;
  /** Pyro burst intensity multiplier (still respects country pyro legality & stadium bans) */
  pyroIntensityMult: number;
  /** Staircase & aisle walker density multiplier */
  stairWalkerMult: number;
}

export const FAN_CULTURE_INVESTMENT_PROFILES: Record<
  FanCultureInvestmentLevel,
  FanCultureInvestmentProfile
> = {
  minimal: {
    level: 'minimal',
    label: 'Minimal',
    shortLabel: 'Minimal',
    summary: 'Low-key stands, sparse scarves, fewer flags',
    homePosBonus: 0.08,
    fanGrowthMult: 0.94,
    attendanceLiftPct: -2.0,
    mainStandEnergyMult: 0.62,
    scarfBalanceMult: 0.45,
    flagCountMult: 0.52,
    sidelineFlagCount: 0,
    confettiIntensity: 0.35,
    pyroIntensityMult: 0.55,
    stairWalkerMult: 0.84,
  },
  standard: {
    level: 'standard',
    label: 'Standard',
    shortLabel: 'Standard',
    summary: 'Balanced scarves & jumping, active stands',
    homePosBonus: 0,
    fanGrowthMult: 1.0,
    attendanceLiftPct: 0,
    mainStandEnergyMult: 1.0,
    scarfBalanceMult: 1.0,
    flagCountMult: 1.0,
    sidelineFlagCount: 2,
    confettiIntensity: 1.0,
    pyroIntensityMult: 1.0,
    stairWalkerMult: 1.0,
  },
  passionate: {
    level: 'passionate',
    label: 'Passionate',
    shortLabel: 'Passionate',
    summary: 'Lively main stands, extra sideline flags & scarves',
    homePosBonus: -0.22,
    fanGrowthMult: 1.12,
    attendanceLiftPct: 2.5,
    mainStandEnergyMult: 1.32,
    scarfBalanceMult: 1.24,
    flagCountMult: 1.25,
    sidelineFlagCount: 3,
    confettiIntensity: 1.35,
    pyroIntensityMult: 1.22,
    stairWalkerMult: 1.1,
  },
  fortress: {
    level: 'fortress',
    label: 'Fortress',
    shortLabel: 'Fortress',
    summary: 'Roaring full-bowl waves, max flags, tifos & confetti',
    homePosBonus: -0.38,
    fanGrowthMult: 1.24,
    attendanceLiftPct: 5.0,
    mainStandEnergyMult: 1.62,
    scarfBalanceMult: 1.44,
    flagCountMult: 1.5,
    sidelineFlagCount: 4,
    confettiIntensity: 1.72,
    pyroIntensityMult: 1.45,
    stairWalkerMult: 1.2,
  },
};

export function normalizeFanCultureInvestment(
  raw?: string | null
): FanCultureInvestmentLevel {
  if (
    raw === 'minimal' ||
    raw === 'standard' ||
    raw === 'passionate' ||
    raw === 'fortress'
  ) {
    return raw;
  }
  return 'standard';
}

export function getFanCultureInvestmentProfile(
  level?: FanCultureInvestmentLevel | string | null
): FanCultureInvestmentProfile {
  return FAN_CULTURE_INVESTMENT_PROFILES[normalizeFanCultureInvestment(level)];
}

/**
 * Tier- & country-authentic annual Fan Culture Investment budget (in thousands, K).
 * - 'minimal' and 'standard' carry 0 extra spend above normal matchday operations.
 * - 'passionate' and 'fortress' scale smoothly across Tiers 1..11 and country economic multipliers
 *   so lower-league Road-to-Glory clubs can genuinely invest without breaking solvency.
 */
export function getFanCultureInvestmentCostK(
  level: FanCultureInvestmentLevel | string | null | undefined,
  tier: number,
  country: string = 'GER',
  isReserve: boolean = false,
  explicitCountryMult?: number
): number {
  const norm = normalizeFanCultureInvestment(level);
  if (isReserve || norm === 'minimal' || norm === 'standard') return 0;

  const clampedTier = Math.max(1, Math.min(11, Math.round(Number(tier) || 5)));
  const tierPassionateBaseK: Record<number, number> = {
    1: 650,
    2: 260,
    3: 115,
    4: 55,
    5: 26,
    6: 14,
    7: 8,
    8: 5,
    9: 3,
    10: 2,
    11: 1,
  };
  const baseK = tierPassionateBaseK[clampedTier] ?? 10;
  const levelMult = norm === 'fortress' ? 2.45 : 1.0;
  const code = (country || 'GER').toUpperCase().trim();
  const rawMult =
    typeof explicitCountryMult === 'number' && Number.isFinite(explicitCountryMult)
      ? explicitCountryMult
      : COUNTRY_ECONOMY_MULT[code] ?? 0.3;
  const cMult = Math.max(0.28, Math.min(1.65, rawMult));
  return Math.max(1, Math.round(baseK * levelMult * cMult));
}
