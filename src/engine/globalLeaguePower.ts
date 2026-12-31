/**
 * Country- and tier-scoped ceiling for club progression and intercontinental
 * cup matchmaking across Europe, the Americas, and Asia-Pacific.
 *
 * Big-5 leagues remain open to 99 OVR for player-managed clubs while smaller
 * and mid-tier leagues enforce authentic domestic strength ceilings (e.g.
 * Scotland 80–85, Wales 61–64, Australia 74–77, Canada 70–73).
 */
const COUNTRY_TIER1_AI_OVR_CEILINGS: Readonly<Record<string, number>> = {
  // Big 5 European Leagues
  ENG: 96,
  ESP: 96,
  GER: 96,
  FRA: 96,
  ITA: 96,

  // Strong Secondary European Leagues
  POR: 90,
  NED: 90,
  BEL: 88,
  TUR: 88,

  // Top South American Powerhouses
  BRA: 89,
  ARG: 89,

  // Mid-Tier European Leagues
  SCO: 84, // Old Firm peak 84 (85 with CL/rep pull), rest of league ~80
  AUT: 84,
  DEN: 84,
  GRE: 84,
  SUI: 83,
  CRO: 83,
  NOR: 83,
  POL: 82,
  SWE: 82,
  SVK: 79,

  // Mid-Tier South American Leagues
  COL: 83,
  ECU: 82,
  CHI: 82,
  PAR: 81,
  PER: 81,
  BOL: 77,

  // North & Central America (CONCACAF)
  USA: 84,
  MEX: 83,
  CAN: 72,

  // Asia-Pacific (AFC)
  JPN: 82,
  KOR: 81,
  AUS: 76,
  IDN: 71,
  IND: 70,

  // Developing European League
  WAL: 63, // TNS starts at 62; Cymru Premier caps at 61–64 max
};

const BIG_FIVE_COUNTRIES = new Set(['ENG', 'ESP', 'GER', 'FRA', 'ITA']);
const DEFAULT_TIER1_CEILING = 81;

/**
 * How far below the domestic giant apex a typical non-giant club sits.
 */
function getNonGiantGap(baseT1: number): number {
  if (baseT1 >= 95) return 2; // Big 5: 94 vs 96
  if (baseT1 >= 88) return 4; // POR/NED/BRA/ARG/BEL/TUR: e.g. 85–86 vs 89–90
  if (baseT1 >= 80) return 3; // SCO/AUT/DEN/GRE/MEX/USA/JPN/etc.: e.g. 80–81 vs 83–84
  if (baseT1 >= 70) return 2; // AUS/CAN/BOL/IDN/IND/SVK
  return 2; // WAL: 61 non-giant vs 63 giant
}

const DEEP_PYRAMID_CEILINGS: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  GER: { 3: 74, 4: 66, 5: 58, 6: 50, 7: 42, 8: 34, 9: 27, 10: 21, 11: 14 },
  ENG: { 3: 74, 4: 64, 5: 52, 6: 41, 7: 30 },
  ESP: { 3: 72, 4: 60, 5: 48, 6: 35 },
  ITA: { 3: 72, 4: 60, 5: 48, 6: 35 },
  FRA: { 3: 71, 4: 58, 5: 42 },
  POR: { 2: 76, 3: 64, 4: 48, 5: 31, 6: 22 },
  POL: { 2: 69, 3: 58, 4: 45, 5: 31 },
  USA: { 2: 74, 3: 64, 4: 53, 5: 40 },
  AUT: { 2: 71 },
  SUI: { 2: 71 },
  GRE: { 2: 70 },
  CRO: { 2: 69 },
  SVK: { 2: 68 },
};

export function getAiClubOvrCeiling(
  country?: string,
  tier: number = 1,
  options?: { isProtectedGiant?: boolean }
): number {
  const code = (country || 'GER').trim().toUpperCase();
  const baseT1 = COUNTRY_TIER1_AI_OVR_CEILINGS[code] ?? DEFAULT_TIER1_CEILING;

  if (tier <= 1) {
    if (options?.isProtectedGiant) {
      return baseT1;
    }
    return Math.max(55, baseT1 - getNonGiantGap(baseT1));
  }

  const deepOverride = DEEP_PYRAMID_CEILINGS[code]?.[tier];
  if (typeof deepOverride === 'number') {
    return deepOverride;
  }

  if (tier === 2) {
    return Math.min(84, Math.max(55, baseT1 - 5));
  }

  if (tier === 3) {
    return Math.min(78, Math.max(50, baseT1 - 11));
  }

  if (tier === 4) {
    return Math.min(72, Math.max(38, baseT1 - 24));
  }

  if (tier === 5) {
    return Math.min(60, Math.max(28, baseT1 - 36));
  }

  if (tier === 6) {
    return Math.min(50, Math.max(20, baseT1 - 46));
  }

  if (tier === 7) {
    return Math.min(42, Math.max(16, baseT1 - 54));
  }

  if (tier === 8) {
    return Math.min(34, Math.max(14, baseT1 - 62));
  }

  if (tier === 9) {
    return Math.min(28, Math.max(12, baseT1 - 68));
  }

  if (tier === 10) {
    return Math.min(22, Math.max(10, baseT1 - 74));
  }

  return Math.min(16, Math.max(8, baseT1 - 80));
}

export interface EffectiveCeilingContext {
  country?: string;
  tier?: number;
  stadium?: number;
  fanBase?: number;
  academyLevel?: number;
  reputation?: number;
  euroStatus?: 'CL' | 'EL' | 'ECL' | null;
  isManaged?: boolean;
  isProtectedGiant?: boolean;
}

export interface LeagueCeilingResult {
  ceiling: number;
  baseDomesticCeiling: number;
  apexCountryCeiling: number;
  continentalBonus: number;
  isBigFive: boolean;
}

/**
 * Computes the clever, dynamic club OVR ceiling for a club in its current league:
 * - Big-5 Tier 1 clubs (user-managed) remain open up to 99 OVR.
 * - Smaller/mid-tier nations enforce realistic domestic ceilings (e.g. SCO 80–85, WAL 61–64).
 * - Clubs with major marquee stature (fanBase >= 4M or stadium >= 40K) unlock the nation's
 *   domestic giant apex without requiring fragile name tables.
 * - User clubs that earn Champions League football or world-class reputation/academy status
 *   unlock a modest +1 continental pull bonus above their national apex.
 */
export function getEffectiveClubOvrCeiling(ctx: EffectiveCeilingContext): LeagueCeilingResult {
  const code = (ctx.country || 'GER').trim().toUpperCase();
  const tier = Math.max(1, ctx.tier || 1);
  const isBigFive = BIG_FIVE_COUNTRIES.has(code);
  const apexT1 = COUNTRY_TIER1_AI_OVR_CEILINGS[code] ?? DEFAULT_TIER1_CEILING;

  // Big-5 top-flight player clubs stay open up to 99 OVR (existing super-team FFP gravity governs them)
  if (ctx.isManaged && isBigFive && tier <= 1) {
    return {
      ceiling: 99,
      baseDomesticCeiling: 94,
      apexCountryCeiling: apexT1,
      continentalBonus: 3,
      isBigFive: true,
    };
  }

  const hasGiantStature = Boolean(
    ctx.isProtectedGiant ||
      (tier <= 1 && ((ctx.stadium || 0) >= 42_000 || ((ctx.fanBase || 0) >= 6_000_000 && (ctx.stadium || 0) >= 25_000)))
  );

  const baseDomesticCeiling = getAiClubOvrCeiling(code, tier, {
    isProtectedGiant: hasGiantStature,
  });
  const apexForTier = getAiClubOvrCeiling(code, tier, { isProtectedGiant: true });

  // Earned continental ambition pull (+1 max for user clubs in non-Big-5 Tier 1)
  let continentalBonus = 0;
  if (ctx.isManaged && tier <= 1) {
    const earnedEurope = ctx.euroStatus === 'CL' || (ctx.reputation || 0) >= 82;
    const earnedEliteInfra = (ctx.academyLevel || 1) >= 4 && (ctx.stadium || 0) >= 15_000;
    if (earnedEurope || (hasGiantStature && earnedEliteInfra)) {
      continentalBonus = 1;
    }
  }

  // Non-marquee clubs can earn +1 above domestic baseline via sustained reputation or elite academy/stadium
  const earnedDomesticStep =
    !hasGiantStature &&
    ctx.isManaged &&
    tier <= 1 &&
    ((ctx.reputation || 0) >= apexForTier - 4 || ((ctx.academyLevel || 1) >= 4 && (ctx.stadium || 0) >= 20_000))
      ? 1
      : 0;

  const ceiling = Math.min(
    99,
    Math.max(
      baseDomesticCeiling,
      Math.min(
        apexForTier + continentalBonus,
        baseDomesticCeiling + continentalBonus + (hasGiantStature ? 0 : 1 + earnedDomesticStep)
      )
    )
  );

  return {
    ceiling,
    baseDomesticCeiling,
    apexCountryCeiling: apexForTier,
    continentalBonus,
    isBigFive,
  };
}

export interface LeagueCeilingGainResult {
  adjustedGain: number;
  cappedByLeague: boolean;
  softResisted: boolean;
  ceiling: number;
  distanceToCap: number;
}

export function getDeepTierActionOvrCap(
  tier: number,
  currentOvr: number,
  action: 'regular' | 'key' | 'loan' | 'youth'
): number {
  const safeOvr = Number.isFinite(currentOvr) ? currentOvr : 60;
  // Ultra-deep amateur football (e.g. GER T10–T11, POR T6, clubs <= 16 OVR)
  if (tier >= 10 || safeOvr <= 16) {
    if (action === 'key' || action === 'youth') return 2;
    return 1; // regular & loan
  }
  // Grassroots / regional tiers (e.g. ENG T6–T7, GER T6–T9, ESP/ITA T6, POR T5, POL T5, clubs <= 32 OVR)
  if (tier >= 6 || safeOvr <= 32) {
    if (action === 'key') return 3;
    if (action === 'youth' || action === 'regular') return 2;
    return 1; // loan
  }
  // Semi-pro lower tiers (T4–T5, clubs <= 50 OVR)
  if (tier >= 4 || safeOvr <= 50) {
    if (action === 'key') return 4;
    if (action === 'youth') return 3;
    return 2; // regular & loan
  }
  return 99; // Tiers 1–3 keep their full classic balance
}

/**
 * Applies soft league-pull resistance in the final 3 OVR points below a club's
 * effective league ceiling and hard-stops further permanent OVR growth once reached.
 * Never reduces negative deltas (flops/declines) or downgrades clubs already above cap.
 */
export function applyLeagueCeilingToOvrGain(
  currentOvr: number,
  rawGain: number,
  ctx: EffectiveCeilingContext
): LeagueCeilingGainResult {
  const { ceiling, isBigFive } = getEffectiveClubOvrCeiling({ ...ctx, isManaged: true });
  const safeOvr = Number.isFinite(currentOvr) ? currentOvr : 60;
  const safeGain = Number.isFinite(rawGain) ? Math.round(rawGain) : 0;

  if (safeGain <= 0 || (isBigFive && (ctx.tier || 1) <= 1)) {
    return {
      adjustedGain: safeGain,
      cappedByLeague: false,
      softResisted: false,
      ceiling,
      distanceToCap: Math.max(0, ceiling - safeOvr),
    };
  }

  const remaining = ceiling - safeOvr;
  if (remaining <= 0) {
    return {
      adjustedGain: 0,
      cappedByLeague: true,
      softResisted: false,
      ceiling,
      distanceToCap: 0,
    };
  }

  // Smooth diminishing pull in the final 3 OVR points below the league ceiling
  const softResisted = remaining <= 3 && safeGain >= 2;
  const resistedGain = softResisted ? Math.max(1, Math.ceil(safeGain / 2)) : safeGain;
  const adjustedGain = Math.min(remaining, resistedGain);

  return {
    adjustedGain,
    cappedByLeague: adjustedGain < safeGain && remaining <= safeGain,
    softResisted,
    ceiling,
    distanceToCap: Math.max(0, ceiling - (safeOvr + adjustedGain)),
  };
}

/**
 * Returns the maximum realistic opponent OVR an AI club from `country`/`tier`
 * can reach in a continental or Club World Cup match (allowing a small +2 peak
 * big-match form edge while preventing absurd 96–99 APAC/CAN/WAL giants).
 */
export function getCupOpponentOvrCeiling(
  country?: string,
  tier: number = 1,
  isFinal: boolean = false
): number {
  const ceiling = getAiClubOvrCeiling(country, tier, { isProtectedGiant: true });
  return Math.min(96, ceiling + (isFinal ? 2 : 0));
}

export function clampAiClubOvr(
  ovr: number,
  country?: string,
  tier: number = 1,
  options?: { isProtectedGiant?: boolean; floor?: number }
): number {
  const maxOvr = getAiClubOvrCeiling(country, tier, options);
  const minOvr = options?.floor ?? 10;
  return Math.max(minOvr, Math.min(maxOvr, Math.round(ovr)));
}
