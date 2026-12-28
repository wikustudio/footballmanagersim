/**
 * Country- and tier-scoped ceiling for AI-controlled club progression and
 * intercontinental cup matchmaking.
 *
 * User-controlled clubs are NEVER capped by this helper so Road-to-Glory
 * saves can still climb to 99/100 OVR over long careers.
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
  BEL: 89,
  TUR: 89,

  // Top South American Powerhouses
  BRA: 89,
  ARG: 89,

  // Mid-Tier European Leagues
  AUT: 84,
  DEN: 84,
  GRE: 84,
  SUI: 84,
  SCO: 84,
  CRO: 83,
  NOR: 83,
  POL: 82,
  SWE: 82,
  SVK: 80,

  // Mid-Tier South American Leagues
  COL: 84,
  ECU: 83,
  CHI: 83,
  PAR: 81,
  PER: 81,
  BOL: 78,

  // North & Central America (CONCACAF)
  MEX: 83,
  USA: 82,
  CAN: 74,

  // Asia-Pacific (AFC)
  JPN: 82,
  KOR: 81,
  AUS: 77,
  IDN: 73,
  IND: 72,

  // Developing European League
  WAL: 70,
};

const DEFAULT_TIER1_CEILING = 82;

export function getAiClubOvrCeiling(
  country?: string,
  tier: number = 1,
  options?: { isProtectedGiant?: boolean }
): number {
  const code = (country || 'GER').trim().toUpperCase();
  const baseT1 = COUNTRY_TIER1_AI_OVR_CEILINGS[code] ?? DEFAULT_TIER1_CEILING;

  if (tier <= 1) {
    // Non-heavyweight organic drift stays slightly below the absolute giant peak
    // in Big-5 leagues so dynasties remain realistic without 10 random 96-OVR teams.
    if (!options?.isProtectedGiant && baseT1 >= 95) {
      return 94;
    }
    return baseT1;
  }

  if (tier === 2) {
    return Math.min(84, Math.max(58, baseT1 - 5));
  }

  if (tier === 3) {
    return Math.min(78, Math.max(52, baseT1 - 11));
  }

  return Math.min(72, Math.max(46, baseT1 - 17));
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
