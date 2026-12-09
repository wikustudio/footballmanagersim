import type { Club } from '../types';

/**
 * Uniform regulatory threshold before an Insolvency Crisis triggers.
 * Financial compliance is independent of on-pitch tactical formations.
 */
export const INSOLVENCY_MAX_DEBT_SEASONS = 3;

/**
 * Calculates a realistic initial Board Target finish based on the club's
 * squad OVR relative to its division's average OVR (not blindly hardcoding
 * Top 4 for every Tier 1 club or Top 8 for every Tier 2 club).
 */
export const calculateInitialBoardTarget = (
  clubOvr: number,
  leagueAvgOvr: number,
  tier: number
): number => {
  const safeOvr = Number.isFinite(clubOvr) ? clubOvr : leagueAvgOvr;
  const safeAvg = Number.isFinite(leagueAvgOvr) ? leagueAvgOvr : 65;
  const delta = safeOvr - safeAvg;

  if (tier <= 1) {
    if (delta >= 8) return 1;
    if (delta >= 4) return 4;
    if (delta >= 0) return 8;
    if (delta >= -4) return 12;
    return 15;
  }

  if (tier === 2) {
    if (delta >= 8) return 1;
    if (delta >= 4) return 4;
    if (delta >= 0) return 8;
    if (delta >= -4) return 12;
    return 15;
  }

  // Tier 3+
  if (delta >= 8) return 1;
  if (delta >= 4) return 6;
  if (delta >= 0) return 10;
  if (delta >= -4) return 13;
  return 15;
};

/**
 * Calculates a realistic Board Target for the upcoming season after season-end
 * promotion/relegation and OVR adjustments.
 * - Freshly promoted clubs get a survival target (15th) unless they already
 *   outclass the new division's average OVR by +4 or more.
 * - `boardExpectsSuccess` tightens expectations by one realistic bracket
 *   (e.g. 12th -> 8th, 8th -> 4th, 4th -> 1st) rather than blindly demanding
 *   Top 4 from relegation-tier squads.
 */
export const calculateNextSeasonBoardTarget = (params: {
  clubOvr: number;
  leagueAvgOvr: number;
  tier: number;
  wasPromoted?: boolean;
  boardExpectsSuccess?: boolean;
}): number => {
  const { clubOvr, leagueAvgOvr, tier, wasPromoted = false, boardExpectsSuccess = false } = params;
  const baseTarget = calculateInitialBoardTarget(clubOvr, leagueAvgOvr, tier);

  if (wasPromoted) {
    // Newly promoted clubs are expected to consolidate/survive unless already way stronger than the league
    if (clubOvr >= leagueAvgOvr + 4) {
      return Math.max(8, baseTarget);
    }
    return 15;
  }

  if (boardExpectsSuccess) {
    if (baseTarget <= 4) return 1;
    if (baseTarget <= 8) return 4;
    if (baseTarget <= 12) return 8;
    return 12;
  }

  return baseTarget;
};

/**
 * Event types that MUST be resolved by the manager before simulating the next season.
 * Includes forced job offers (after sacking/insolvency) and bankruptcy crisis decisions.
 */
export const isMandatoryBlockingEventType = (eventType?: string | null): boolean => {
  return eventType === 'job_offer' || eventType === 'bankruptcy_decision';
};

const LICENSED_REAL_CLUB_EVENT_PREFIXES = [
  'top_club_',
  'club_magdeburg_',
  'magdeburg_',
  'madrid_',
  'atletico_',
  'barca_',
  'bayern_',
  'bvb_',
  'leverkusen_',
  'arsenal_',
  'chelsea_',
  'spurs_',
  'mancity_',
  'juve_',
  'napoli_',
  'psg_',
  'usa_miami_',
  'arg_boca_',
  'arg_river_',
  'afc_richmond_',
];

/**
 * Returns true if a random event type references licensed real-world clubs,
 * brands, or trademarked stadiums and should therefore only fire when the
 * Real Name Mod is active.
 */
export const isLicensedRealClubEventType = (eventType?: string | null): boolean => {
  if (!eventType) return false;
  if (eventType === 'red_bull_collapse') return true;
  return LICENSED_REAL_CLUB_EVENT_PREFIXES.some((prefix) => eventType.startsWith(prefix));
};


/**
 * Finds the best swap candidate in `clubsDb` when a newly joined club's tier
 * needs to be reconciled with `targetTier`.
 * Always selects the lowest-OVR eligible club in the same country and targetTier
 * (rather than blindly grabbing index 0, which could demote a title powerhouse).
 */
export const findTierSwapCandidateIndex = (
  clubsDb: Club[],
  newClubIdx: number,
  targetTier: number,
  protectedClubId?: number | string | null
): number => {
  const targetClub = clubsDb[newClubIdx];
  if (!targetClub) return -1;
  const country = targetClub.country || 'GER';

  let bestIdx = -1;
  let lowestOvr = Infinity;

  for (let i = 0; i < clubsDb.length; i++) {
    if (i === newClubIdx) continue;
    const candidate = clubsDb[i];
    if (!candidate) continue;
    if (candidate.tier !== targetTier) continue;
    if ((candidate.country || 'GER') !== country) continue;
    if (
      protectedClubId != null &&
      candidate.id != null &&
      String(candidate.id) === String(protectedClubId)
    ) {
      continue;
    }

    const candOvr = Number.isFinite(candidate.baseOvr) ? candidate.baseOvr : 50;
    if (candOvr < lowestOvr) {
      lowestOvr = candOvr;
      bestIdx = i;
    }
  }

  return bestIdx;
};

/**
 * Determines whether a club can cash in on a breakout star / peak veteran sale.
 * In real football, mid-table top-flight clubs and ambitious Tier 2/3 clubs
 * regularly sell breakout stars to bigger buyers — not only 80+ OVR Tier 1 giants.
 */
export const evaluateStarPlayerSaleEligibility = (params: {
  tier: number;
  clubOvr: number;
  leagueAvgOvr: number;
}): boolean => {
  const { tier, clubOvr, leagueAvgOvr } = params;
  if (tier <= 1) {
    return clubOvr >= Math.max(66, leagueAvgOvr - 4);
  }
  if (tier === 2) {
    return clubOvr >= Math.max(60, leagueAvgOvr - 2);
  }
  if (tier === 3) {
    return clubOvr >= leagueAvgOvr + 2;
  }
  return false;
};

/**
 * Taking on a bank loan provides liquidity, NOT genuine debt-free solvency.
 * Preserves the existing `seasonsInDebt` counter so clubs cannot borrow cash
 * mid-crisis solely to wipe out consecutive insolvency strikes.
 */
export const getNextSeasonsInDebtAfterBankLoan = (currentSeasonsInDebt: number): number => {
  return Math.max(0, Number.isFinite(currentSeasonsInDebt) ? currentSeasonsInDebt : 0);
};

const normalizeClubName = (name?: string): string =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const LICENSED_BUYERS = [
  'Paris Saint-Germain',
  'Real Madrid',
  'Manchester City',
  'FC Bayern Munich',
  'FC Barcelona',
  'Arsenal FC',
  'Liverpool FC',
  'Chelsea FC',
];

const GENERIC_BUYERS = [
  'Paris Saint-Capital',
  'Real Castile CF',
  'Manchester Sky FC',
  'FC Bavaria Munich',
  'Catalonia Blaugrana',
  'North London Gunners',
  'Merseyside Reds FC',
  'West London Blues',
];

/**
 * Picks a realistic foreign megaclub buyer for the Wonderkid off-season dilemma:
 * - Respects `isModActive` (never leaks real club names when mod is off).
 * - Never picks the user's own club (prevents "selling your own player to yourself").
 */
export const getWonderkidBuyerName = (params: {
  clubName?: string;
  isModActive: boolean;
  seed?: number;
}): string => {
  const { clubName, isModActive, seed = 0 } = params;
  const userNorm = normalizeClubName(clubName);
  const pool = isModActive ? LICENSED_BUYERS : GENERIC_BUYERS;

  const filtered = pool.filter((candidate) => {
    const candNorm = normalizeClubName(candidate);
    if (!userNorm) return true;
    if (candNorm === userNorm) return false;
    if (candNorm.includes(userNorm) || userNorm.includes(candNorm)) return false;
    // Handle common abbreviations like "PSG" vs "Paris Saint-Germain"
    if (
      (userNorm === 'psg' || userNorm.includes('parissg') || userNorm.includes('parissaint')) &&
      candNorm.includes('paris')
    ) {
      return false;
    }
    if (userNorm.includes('bayern') && (candNorm.includes('bayern') || candNorm.includes('bavaria'))) {
      return false;
    }
    if (userNorm.includes('mancity') && candNorm.includes('manchestercity')) {
      return false;
    }
    return true;
  });

  const safePool = filtered.length > 0 ? filtered : [pool[1] || 'Continental Superclub'];
  const idx = Math.abs(Math.floor(seed)) % safePool.length;
  return safePool[idx];
};

type TourRegion = 'europe' | 'north_america' | 'south_america' | 'apac_mena';

const getClubTourRegion = (country?: string): TourRegion => {
  const code = String(country || 'GER').toUpperCase();
  if (['USA', 'CAN', 'MEX'].includes(code)) return 'north_america';
  if (['BRA', 'ARG', 'ECU', 'COL', 'CHI', 'URU', 'PER', 'PAR', 'BOL', 'VEN'].includes(code)) {
    return 'south_america';
  }
  if (['JPN', 'KOR', 'AUS', 'CHN', 'IDN', 'IND', 'KSA', 'QAT', 'UAE', 'THA', 'VIE'].includes(code)) {
    return 'apac_mena';
  }
  return 'europe';
};

const TOUR_POOLS_LICENSED: Record<TourRegion, string[]> = {
  europe: [
    'Real Madrid',
    'FC Bayern Munich',
    'Arsenal',
    'FC Barcelona',
    'Manchester City',
    'Paris Saint-Germain',
    'Juventus',
    'AC Milan',
    'Liverpool',
    'Borussia Dortmund',
  ],
  north_america: [
    'LA Galaxy',
    'Inter Miami',
    'Seattle Sounders',
    'New York City FC',
    'Club América',
    'CF Monterrey',
    'Toronto FC',
    'LAFC',
  ],
  south_america: [
    'Boca Juniors',
    'Flamengo',
    'River Plate',
    'Palmeiras',
    'São Paulo FC',
    'Colo-Colo',
    'Peñarol',
    'Santos FC',
  ],
  apac_mena: [
    'FC Tokyo',
    'Sydney FC',
    'Yokohama F. Marinos',
    'Urawa Red Diamonds',
    'Melbourne Victory',
    'Al-Hilal',
    'Al-Nassr',
    'Jeonbuk Hyundai',
  ],
};

const TOUR_POOLS_GENERIC: Record<TourRegion, string[]> = {
  europe: [
    'Real Castile',
    'FC Bavaria',
    'North London FC',
    'Catalonia FC',
    'Manchester Sky',
    'Paris Saint-Capital',
    'Turin Zebra FC',
    'Milano Rossoneri',
    'Merseyside Reds',
    'Westfalen Yellow',
  ],
  north_america: [
    'Los Angeles Stars',
    'South Beach FC',
    'Emerald City Sound',
    'Empire City FC',
    'Azteca Eagles',
    'Monterrey Stripes',
    'Lakefront Toronto',
    'Hollywood United',
  ],
  south_america: [
    'Buenos Aires Gold',
    'Rio Rubro-Negro',
    'La Plata Millonarios',
    'Paulista Verdão',
    'Tricolor Paulista',
    'Santiago Cacique',
    'Montevideo Aurinegro',
    'Baixada Peixe',
  ],
  apac_mena: [
    'Metropolitan Tokyo',
    'Harbour City Sydney',
    'Yokohama Mariners',
    'Saitama Reds',
    'Port Phillip Victory',
    'Riyadh Crescent',
    'Riyadh Knights',
    'Jeonju Motors',
  ],
};

/**
 * Picks 3 authentic overseas friendly opponents for the Global Pre-Season Tour:
 * - Never leaks real club names when `isModActive === false`.
 * - Sends clubs to OTHER continents (so European clubs tour Americas/APAC,
 *   APAC clubs tour Europe/Americas, USA clubs tour Europe/South America, etc.).
 * - Strictly excludes the user's own club.
 */
export const getGlobalTourOpponents = (params: {
  clubName?: string;
  clubCountry?: string;
  isModActive: boolean;
  count?: number;
  rng?: () => number;
}): string[] => {
  const { clubName, clubCountry, isModActive, count = 3, rng = Math.random } = params;
  const homeRegion = getClubTourRegion(clubCountry);
  const pools = isModActive ? TOUR_POOLS_LICENSED : TOUR_POOLS_GENERIC;

  const destinationRegions: TourRegion[] =
    homeRegion === 'europe'
      ? ['north_america', 'apac_mena']
      : homeRegion === 'north_america'
      ? ['europe', 'south_america']
      : homeRegion === 'south_america'
      ? ['europe', 'north_america']
      : ['europe', 'north_america'];

  const combined = destinationRegions.flatMap((r) => pools[r]);
  const userNorm = normalizeClubName(clubName);

  const eligible = combined.filter((opp) => {
    const oppNorm = normalizeClubName(opp);
    if (!userNorm) return true;
    return oppNorm !== userNorm && !oppNorm.includes(userNorm) && !userNorm.includes(oppNorm);
  });

  // Fisher-Yates shuffle using provided rng
  const shuffled = [...eligible];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, count);
};
