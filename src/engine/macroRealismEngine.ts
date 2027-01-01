/**
 * Macro Sporting Director & Global Football Realism Engine
 *
 * Pure, dependency-free domain logic covering:
 * - Open global pyramid & league structure rules
 * - Spring–Autumn vs Autumn–Spring calendar labels
 * - Smart coach tenure staleness (no arbitrary Year-3 punishment for thriving dynasties)
 * - UEFA 70% / Domestic 85% Squad Cost Ratio (SCR), merit-scaled TV/position prizes, transfer amortization & Parachute Payments
 * - Macro Squad Age Cycle, Recruitment Channels & Deferred 20% Sell-On Clauses
 * - Fixture Congestion & Tactical Intensity Load
 * - Club Governance Models (Bundesliga 50+1, Spanish Socio Elections) & 3-Faction Boardroom Pulse
 * - Dynamic 5-Year Nation Coefficients (Top-2 Extra CL Spot) & Quadrennial FIFA Club World Cup vs Intercontinental Cup
 * - C-Suite Executive Department Heads (CCO, Head of Recruitment, CMO)
 * - Multi-Year Commercial Principal Contracts & 365-Day Non-Matchday Arena Events
 */

import {
  Club,
  ExecutiveRoleId,
  ExecutiveStaffState,
  MultiYearSponsorDeal,
  ParachutePaymentState,
  PendingSellOnClause,
  RecruitmentChannelId,
} from '../types';
import { getCountryMult, getLeagueInfo, getLeagueScaledVal, isReserveClub } from '../data/gameConstants';
import { getRegion, getScrLimitPct } from '../utils/regionHelpers';

// ============================================================================
// 1. OPEN PYRAMID MOBILITY & CALENDAR SEASONALITY
// ============================================================================

// All countries—including USA (MLS <-> USL Championship)—use open promotion/relegation
// mobility so Road-to-Glory careers can climb and drop freely across every tier.
export const CLOSED_TOP_FLIGHT_COUNTRIES = new Set<string>();

/**
 * Returns true if the division is a closed top flight with no relegation to Tier 2.
 */
export const isClosedTopFlight = (country?: string, tier?: number): boolean => {
  return Boolean(country && CLOSED_TOP_FLIGHT_COUNTRIES.has(country) && tier === 1);
};

/**
 * Returns true if promotion from Tier 2 into Tier 1 is blocked by a closed top flight.
 */
export const isPromotionBlockedIntoClosedTopFlight = (country?: string, tier?: number): boolean => {
  return Boolean(country && CLOSED_TOP_FLIGHT_COUNTRIES.has(country) && tier === 2);
};

export const SPRING_AUTUMN_COUNTRIES = new Set([
  'USA',
  'BRA',
  'JPN',
  'KOR',
  'NOR',
  'SWE',
  'CAN',
  'COL',
  'ECU',
  'PER',
  'CHI',
  'BOL',
  'PAR',
  'IDN',
  'URU',
]);

export const isSpringAutumnCalendar = (country?: string): boolean => {
  return Boolean(country && SPRING_AUTUMN_COUNTRIES.has(country));
};

export interface MidSeasonCalendarLabels {
  isSpringAutumn: boolean;
  breakHeader: string;
  breakTitle: string;
  campTitle: string;
  campSubtitle: string;
  windowTitle: string;
  windowBanner: string;
  injuryTitle: string;
  injuryDesc: string;
  breakPhrase: string;
  iconClass: string;
}

export const getMidSeasonCalendarLabels = (country?: string): MidSeasonCalendarLabels => {
  if (isSpringAutumnCalendar(country)) {
    return {
      isSpringAutumn: true,
      breakHeader: 'Mid-Season Window',
      breakTitle: 'Mid-Season Break Overview',
      campTitle: 'Mid-Season Training Camp',
      campSubtitle: 'Mid-Season Preparation',
      windowTitle: 'Mid-Season Transfer Market',
      windowBanner:
        'July Window Open: Permanent signings uncapped · Incoming loans max 4/season. Optional Training Camp & Squad Bonding available in the dashboard.',
      injuryTitle: 'Mid-Season Camp Injury',
      injuryDesc:
        'A key starting player suffered a severe ligament injury during the mid-season training camp!',
      breakPhrase: 'mid-season break',
      iconClass: 'fa-sun',
    };
  }
  return {
    isSpringAutumn: false,
    breakHeader: 'Mid-Season Window',
    breakTitle: 'Winter Break Overview',
    campTitle: 'Winter Training Camp',
    campSubtitle: 'Mid-Season Preparation',
    windowTitle: 'Winter Transfer Market',
    windowBanner:
      'January Window Open: Permanent signings uncapped · Incoming loans max 4/season. Optional Training Camp & Squad Bonding available in the dashboard.',
    injuryTitle: 'Winter Camp Injury',
    injuryDesc:
      'A key starting player suffered a severe ligament injury during the winter training camp!',
    breakPhrase: 'winter break',
    iconClass: 'fa-snowflake',
  };
};

// ============================================================================
// 2. SMART COACH TENURE STALENESS (NO ARBITRARY YEAR-3 PENALTY)
// ============================================================================

export const computeSmartCoachTenureMod = (params: {
  hasCoach?: boolean;
  coachTenure?: number;
  coachStrength?: string;
  morale?: number;
  trophyDrought?: number;
  isStaleTactic?: boolean;
  squadAvgAge?: number;
  freshSigningsCount?: number;
}): number => {
  if (params.hasCoach === false) return 0;
  const tenure = params.coachTenure || 0;
  if (tenure < 3) return 0;
  if (params.coachStrength === 'Continental Legend') return 0;

  const morale = params.morale ?? 80;
  const drought = params.trophyDrought ?? 0;
  const agingStagnant = (params.squadAvgAge ?? 25.8) >= 29.0 && (params.freshSigningsCount ?? 0) === 0;
  const hasStagnationSignal =
    morale < 65 || drought >= 2 || Boolean(params.isStaleTactic) || agingStagnant;

  if (hasStagnationSignal) return -1;
  return 0;
};

// ============================================================================
// 3. SQUAD COST RATIO (UEFA 70% / DOMESTIC 85%), MERIT PRIZES & PARACHUTE PAYMENTS
// ============================================================================

export interface SquadCostRatioResult {
  scrPct: number;
  limitPct: number;
  status: 'compliant' | 'watchlist' | 'breach';
  label: string;
  excessK: number;
  headroomK: number;
  fineK: number;
  summary: string;
}

export const evaluateSquadCostRatio = (params: {
  wagesK: number;
  amortizationK?: number;
  estRevenueK: number;
  euroStatus?: 'CL' | 'EL' | 'ECL' | null;
  tier?: number;
  country?: string;
}): SquadCostRatioResult => {
  const safeRev = Math.max(1, Number.isFinite(params.estRevenueK) ? params.estRevenueK : 1);
  const safeWages = Math.max(0, Number.isFinite(params.wagesK) ? params.wagesK : 0);
  const safeAmort = Math.max(0, Number.isFinite(params.amortizationK) ? (params.amortizationK || 0) : 0);
  const totalSquadCostK = safeWages + safeAmort;

  const limitPct = getScrLimitPct(params.euroStatus, params.country || 'GER');
  const scrPct = Math.round((totalSquadCostK / safeRev) * 100);
  const allowedK = Math.floor(safeRev * (limitPct / 100));
  const excessK = Math.max(0, totalSquadCostK - allowedK);
  const headroomK = Math.max(0, allowedK - totalSquadCostK);

  const confed = getRegion(params.country || 'GER');
  let status: SquadCostRatioResult['status'] = 'compliant';
  let label = 'SCR Compliant';
  let fineK = 0;
  let summary = `Squad cost (${scrPct}%) is comfortably below the ${limitPct}% ${params.euroStatus ? confed : 'domestic'} ceiling.`;

  if (scrPct > limitPct) {
    status = 'breach';
    label = `SCR Breach (${scrPct}%/${limitPct}%)`;
    // Realistic continental settlement levy: 18% of squad cost overspend
    fineK = Math.round(excessK * 0.18);
    summary = `Exceeds ${limitPct}% ${params.euroStatus ? `${confed} Squad Cost Ratio` : 'Domestic SCR'} ceiling. Trim wages or boost commercial revenue to avoid regulatory fines.`;
  } else if (scrPct >= limitPct - 7) {
    status = 'watchlist';
    label = `SCR Watchlist (${scrPct}%/${limitPct}%)`;
    summary = `Approaching the ${limitPct}% ${params.euroStatus ? confed : 'domestic'} squad cost limit.`;
  }

  return {
    scrPct,
    limitPct,
    status,
    label,
    excessK,
    headroomK,
    fineK,
    summary,
  };
};

/**
 * Real-world merit prize multiplier by league table position (1..18).
 * Returns 1.0 when pos is undefined so baseline projections stay centered.
 */
export const calculateMeritPositionMultiplier = (pos?: number): number => {
  if (typeof pos !== 'number' || !Number.isFinite(pos)) return 1.0;
  const clamped = Math.max(1, Math.min(18, Math.round(pos)));
  // Smooth ladder: 1st = 1.75x, 4th = 1.42x, 9th = 1.00x, 18th = 0.45x
  const t = (18 - clamped) / 17; // 1.0 for 1st, 0.0 for 18th
  return Number((0.45 + Math.pow(t, 1.15) * 1.30).toFixed(2));
};

/**
 * Generates multi-season Parachute Payments when a club suffers relegation from Tier 1 -> Tier 2
 * (or Tier 2 -> Tier 3 in top-5 European markets).
 */
export const computeParachutePaymentOnRelegation = (
  fromTier: number,
  toTier: number,
  country: string = 'GER'
): ParachutePaymentState | null => {
  if (toTier <= fromTier) return null;
  if (fromTier === 1 && toTier === 2) {
    const tier1League = getLeagueInfo(1, country);
    const annualK = Math.max(250, Math.round((tier1League.tvPrize || 10000) * 0.35));
    return {
      annualK,
      yearsLeft: 2,
      sourceTier: 1,
    };
  }
  const top5 = ['ENG', 'ESP', 'GER', 'ITA', 'FRA'];
  if (fromTier === 2 && toTier === 3 && top5.includes(country)) {
    const tier2League = getLeagueInfo(2, country);
    const annualK = Math.max(120, Math.round((tier2League.tvPrize || 3000) * 0.22));
    return {
      annualK,
      yearsLeft: 1,
      sourceTier: 2,
    };
  }
  return null;
};

/**
 * Advances Parachute Payments at season end. Immediately revoked on promotion back up.
 */
export const advanceParachutePayment = (
  current: ParachutePaymentState | null | undefined,
  newTier: number
): ParachutePaymentState | null => {
  if (!current || current.yearsLeft <= 0) return null;
  if (newTier <= current.sourceTier) return null; // Promoted back up
  const nextYears = current.yearsLeft - 1;
  if (nextYears <= 0) return null;
  // Year 2 steps down by 40% (authentic Premier League / Championship taper)
  return {
    ...current,
    annualK: Math.max(50, Math.round(current.annualK * 0.6)),
    yearsLeft: nextYears,
  };
};

/**
 * Sums active annual transfer amortization book charges.
 */
export const sumTransferAmortizationK = (
  entries?: Array<{ annualK: number; yearsLeft: number }>
): number => {
  if (!Array.isArray(entries) || entries.length === 0) return 0;
  return entries.reduce(
    (sum, e) => (e && e.yearsLeft > 0 && Number.isFinite(e.annualK) ? sum + Math.max(0, Math.round(e.annualK)) : sum),
    0
  );
};

// ============================================================================
// 4. MACRO SQUAD AGE CYCLE, RECRUITMENT CHANNELS & DEFERRED SELL-ON CLAUSES
// ============================================================================

export type SquadAgeBand = 'young' | 'prime' | 'veteran' | 'aging';

export interface SquadAgeProfile {
  avgAge: number;
  band: SquadAgeBand;
  label: string;
  tone: 'sky' | 'emerald' | 'amber' | 'rose';
  matchdayOvrMod: number;
  youthClickBonusPct: number;
  congestionWearMult: number;
  endSeasonAttritionRisk: boolean;
  summary: string;
}

export const evaluateSquadAgeProfile = (avgAge: number = 25.8): SquadAgeProfile => {
  const safeAge = Number(Math.max(19.5, Math.min(34.0, Number.isFinite(avgAge) ? avgAge : 25.8)).toFixed(1));
  if (safeAge < 23.8) {
    return {
      avgAge: safeAge,
      band: 'young',
      label: 'Young Core',
      tone: 'sky',
      matchdayOvrMod: 0,
      youthClickBonusPct: 10,
      congestionWearMult: 0.85,
      endSeasonAttritionRisk: false,
      summary: 'High athletic energy & +10% academy integration click odds; rapid upside with low congestion fatigue.',
    };
  }
  if (safeAge <= 27.4) {
    return {
      avgAge: safeAge,
      band: 'prime',
      label: 'Prime Peak',
      tone: 'emerald',
      matchdayOvrMod: 0.5,
      youthClickBonusPct: 0,
      congestionWearMult: 1.0,
      endSeasonAttritionRisk: false,
      summary: 'Peak competitive balance (+0.5 matchday cohesion OVR) with steady athletic durability.',
    };
  }
  if (safeAge < 29.5) {
    return {
      avgAge: safeAge,
      band: 'veteran',
      label: 'Veteran Core',
      tone: 'amber',
      matchdayOvrMod: 0,
      youthClickBonusPct: -5,
      congestionWearMult: 1.18,
      endSeasonAttritionRisk: false,
      summary: 'Experienced spine, though +18% higher fixture congestion fatigue. Refresh with youth or emerging signings.',
    };
  }
  return {
    avgAge: safeAge,
    band: 'aging',
    label: 'Aging Squad',
    tone: 'rose',
    matchdayOvrMod: -0.5,
    youthClickBonusPct: -10,
    congestionWearMult: 1.32,
    endSeasonAttritionRisk: true,
    summary: 'Heavy legs (-0.5 OVR) & +32% congestion wear. Risk of -1 OVR natural end-of-season decline without refresh.',
  };
};

export type SquadAgeEvent =
  | 'youth_promote'
  | 'emerging_sign'
  | 'reg_sign'
  | 'key_sign'
  | 'galactico_sign'
  | 'bosman_sign'
  | 'relegated_raid'
  | 'veteran_ringer'
  | 'sell_player'
  | 'season_rollover';

export const shiftSquadAge = (currentAvgAge: number | undefined, event: SquadAgeEvent): number => {
  const base = Number.isFinite(currentAvgAge) ? (currentAvgAge as number) : 25.8;
  const deltas: Record<SquadAgeEvent, number> = {
    youth_promote: -0.55,
    emerging_sign: -0.50,
    reg_sign: -0.10,
    key_sign: 0.10,
    galactico_sign: 0.25,
    bosman_sign: 0.55,
    relegated_raid: 0.10,
    veteran_ringer: 0.85,
    sell_player: -0.15,
    season_rollover: 0.35,
  };
  return Number(Math.max(20.0, Math.min(33.5, base + (deltas[event] ?? 0))).toFixed(1));
};

export interface RecruitmentChannelSpec {
  id: RecruitmentChannelId;
  label: string;
  shortLabel: string;
  shortTag: string;
  tagline: string;
  feeMult: number;
  ageEvent: SquadAgeEvent;
  preventsFlop: boolean;
  upsideBonusChance: number;
  oncePerSeason?: boolean;
  desc: string;
}

export const RECRUITMENT_CHANNELS: Record<RecruitmentChannelId, RecruitmentChannelSpec> = {
  balanced: {
    id: 'balanced',
    label: 'Balanced Market',
    shortLabel: 'Balanced',
    shortTag: 'Standard',
    tagline: 'Standard fees across balanced scouting pools',
    feeMult: 1.0,
    ageEvent: 'reg_sign',
    preventsFlop: false,
    upsideBonusChance: 0,
    desc: 'Standard market fees across domestic and continental scouting pools.',
  },
  bosman_free: {
    id: 'bosman_free',
    label: 'Bosman Free Agents',
    shortLabel: 'Bosman Free',
    shortTag: '-45% Fee · 1/yr',
    tagline: 'Out-of-contract veterans (-45% fee · +0.6y age · 1/season)',
    feeMult: 0.55,
    ageEvent: 'bosman_sign',
    preventsFlop: false,
    upsideBonusChance: 0,
    oncePerSeason: true,
    desc: 'Out-of-contract veterans: pay signing bonus only (-45% fee), raises squad age (+0.55 yr).',
  },
  emerging_gems: {
    id: 'emerging_gems',
    label: 'Emerging Markets',
    shortLabel: 'Emerging',
    shortTag: '-25% Fee · Younger',
    tagline: 'Young high-upside pools (-25% fee · -0.5y age)',
    feeMult: 0.75,
    ageEvent: 'emerging_sign',
    preventsFlop: false,
    upsideBonusChance: 0.18,
    desc: 'Under-scouted talent pipelines: -25% fee, lowers squad age (-0.5 yr) with higher breakout upside.',
  },
  relegated_raids: {
    id: 'relegated_raids',
    label: 'Relegated-Club Raids',
    shortLabel: 'Clause Raid',
    shortTag: '-20% Fee · Safe Floor',
    tagline: 'Relegation release clauses (-20% fee · 0% flop risk)',
    feeMult: 0.80,
    ageEvent: 'relegated_raid',
    preventsFlop: true,
    upsideBonusChance: 0,
    desc: 'Trigger relegation release clauses (-20% fee) for league-proven starters with zero flop risk.',
  },
};

export const createSellOnClause = (params: {
  playerName: string;
  soldYear: number;
  baseSaleValueK: number;
  sellOnPct?: number;
}): { upfrontCashK: number; clause: PendingSellOnClause } => {
  const pct = params.sellOnPct ?? 20;
  const upfrontCashK = Math.max(1, Math.round(params.baseSaleValueK * 0.85));
  const delayYears = (params.soldYear + params.baseSaleValueK) % 2 === 0 ? 2 : 3;
  return {
    upfrontCashK,
    clause: {
      id: `sellon_${params.soldYear}_${Math.round(params.baseSaleValueK)}_${Math.floor(Math.random() * 10000)}`,
      playerName: params.playerName,
      soldYear: params.soldYear,
      maturesYear: params.soldYear + delayYears,
      baseSaleValueK: Math.max(1, Math.round(params.baseSaleValueK)),
      sellOnPct: pct,
    },
  };
};

export interface MaturedSellOnPayout {
  clause: PendingSellOnClause;
  payoutK: number;
  wasBigMove: boolean;
}

export const resolveMaturedSellOnClauses = (
  clauses: PendingSellOnClause[] | undefined,
  currentYear: number,
  rng: () => number = Math.random
): { remaining: PendingSellOnClause[]; payouts: MaturedSellOnPayout[]; totalPayoutK: number } => {
  if (!Array.isArray(clauses) || clauses.length === 0) {
    return { remaining: [], payouts: [], totalPayoutK: 0 };
  }
  const remaining: PendingSellOnClause[] = [];
  const payouts: MaturedSellOnPayout[] = [];
  let totalPayoutK = 0;

  for (const c of clauses) {
    if (c.maturesYear > currentYear) {
      remaining.push(c);
      continue;
    }
    // 60% chance the sold player earns a big step-up move (35%–70% of original fee); 40% modest resale (15%–25%)
    const roll = rng();
    const wasBigMove = roll < 0.60;
    const multiplier = wasBigMove ? 0.35 + (roll / 0.60) * 0.35 : 0.15 + ((roll - 0.60) / 0.40) * 0.10;
    const payoutK = Math.max(1, Math.round(c.baseSaleValueK * multiplier));
    payouts.push({ clause: c, payoutK, wasBigMove });
    totalPayoutK += payoutK;
  }

  return { remaining, payouts, totalPayoutK };
};

// ============================================================================
// 5. FIXTURE CONGESTION & TACTICAL INTENSITY LOAD
// ============================================================================

export interface FixtureCongestionAssessment {
  activeFronts: number;
  loadScore: number; // 0..100
  status: 'fresh' | 'managed' | 'strained' | 'overloaded';
  level: 'low' | 'moderate' | 'heavy' | 'critical';
  label: string;
  matchdayOvrPenalty: number; // 0 to -1.5
  ovrPenalty: number; // alias of matchdayOvrPenalty
  summary: string;
}

export const evaluateFixtureCongestion = (params: {
  activeFronts?: number;
  tactic?: string;
  tacticalTempo?: 'cautious' | 'balanced' | 'aggressive';
  tacticalPressing?: 'low' | 'mid' | 'high';
  euroStatus?: 'CL' | 'EL' | 'ECL' | null;
  tier?: number;
  country?: string;
  isReserve?: boolean;
  clubName?: string;
  squadSize?: number;
  medicalLevel?: number;
  medicalInvestment?: 'lean' | 'standard' | 'ambitious';
  squadAvgAge?: number;
  cmoLevel?: number;
  trainingComplexLevel?: number;
}): FixtureCongestionAssessment => {
  const tier = params.tier || 1;
  const country = params.country || 'GER';
  const isReserve = Boolean(params.isReserve) || isReserveClub(params.clubName || '');

  let activeFronts =
    typeof params.activeFronts === 'number' && params.activeFronts >= 1
      ? Math.round(params.activeFronts)
      : 1;
  if (typeof params.activeFronts !== 'number') {
    if (!isReserve && tier <= 3) activeFronts += 1; // Domestic Cup
    if (!isReserve && country === 'ENG' && tier <= 4) activeFronts += 1; // EFL Cup
    if (!isReserve && params.euroStatus) activeFronts += 1; // Continental Cup
  }

  const tactic = params.tactic || 'Total Football';
  const baseTacticIntensity =
    tactic === 'Gegenpressing'
      ? 1.35
      : tactic === 'Total Football'
      ? 1.15
      : tactic === 'Tiki-Taka'
      ? 1.05
      : tactic === 'Direct Counter'
      ? 0.90
      : 0.80; // Park the Bus / Catenaccio / Defensive
  const tempoWear =
    params.tacticalTempo === 'aggressive' ? 0.1 : params.tacticalTempo === 'cautious' ? -0.07 : 0;
  const pressWear =
    params.tacticalPressing === 'high' ? 0.12 : params.tacticalPressing === 'low' ? -0.07 : 0;
  const tacticIntensity = Math.max(0.68, baseTacticIntensity + tempoWear + pressWear);

  const ageProfile = evaluateSquadAgeProfile(params.squadAvgAge);
  const squadSize = params.squadSize ?? 24;
  const medicalLvl = Math.max(1, Math.min(5, params.medicalLevel || 1));
  const cmoLvl = Math.max(0, Math.min(3, params.cmoLevel || 0));

  // Depth cushion: 24 is baseline; <22 hurts heavily on 3-4 fronts; 26-30 cushions well
  const depthFactor = squadSize < 22 ? 1.25 : squadSize >= 28 ? 0.78 : squadSize >= 26 ? 0.88 : 1.0;
  // Medical Center Lv 1..5 reduces wear from 1.0 down to 0.68; operating investment nudges +/-8%
  const invRelief =
    params.medicalInvestment === 'ambitious' ? 0.92 : params.medicalInvestment === 'lean' ? 1.08 : 1.0;
  const medicalRelief = (1.0 - (medicalLvl - 1) * 0.08) * invRelief;
  const cmoRelief = cmoLvl === 3 ? 0.55 : cmoLvl === 2 ? 0.68 : cmoLvl === 1 ? 0.82 : 1.0;
  const tcLvl = Math.max(0, Math.min(2, Math.round(params.trainingComplexLevel || 0)));
  const trainingComplexRelief = tcLvl === 2 ? 0.86 : tcLvl === 1 ? 0.92 : 1.0;

  const baseFrontLoad = activeFronts === 1 ? 18 : activeFronts === 2 ? 40 : activeFronts === 3 ? 64 : 84;
  const rawLoad = baseFrontLoad * tacticIntensity * ageProfile.congestionWearMult * depthFactor * medicalRelief * cmoRelief * trainingComplexRelief;
  const loadScore = Math.max(5, Math.min(100, Math.round(rawLoad)));

  let status: FixtureCongestionAssessment['status'] = 'fresh';
  let level: FixtureCongestionAssessment['level'] = 'low';
  let label = 'Fresh';
  let matchdayOvrPenalty = 0;

  if (loadScore >= 82 && activeFronts >= 3) {
    status = 'overloaded';
    level = 'critical';
    label = 'Overloaded';
    matchdayOvrPenalty = -1.5;
  } else if (loadScore >= 66 && activeFronts >= 2) {
    status = 'strained';
    level = 'heavy';
    label = 'Strained';
    matchdayOvrPenalty = -0.5;
  } else if (loadScore >= 42) {
    status = 'managed';
    level = 'moderate';
    label = 'Managed';
    matchdayOvrPenalty = 0;
  }

  const summary =
    matchdayOvrPenalty < 0
      ? `${activeFronts}-front calendar under ${tactic} is stretching your ${squadSize}-man squad (${matchdayOvrPenalty} OVR). Upgrade Medical Center, add depth, or hire a Chief Medical Officer.`
      : `${activeFronts} active competition${activeFronts > 1 ? 's' : ''} cleanly absorbed by Medical Lv${medicalLvl} & ${squadSize}-man depth.`;

  return {
    activeFronts,
    loadScore,
    status,
    level,
    label,
    matchdayOvrPenalty,
    ovrPenalty: matchdayOvrPenalty,
    summary,
  };
};

// ============================================================================
// 6. CLUB GOVERNANCE (50+1, SPANISH SOCIO ELECTIONS) & 3-FACTION BOARDROOM
// ============================================================================

export type GovernanceModelId =
  | 'fifty_plus_one'
  | 'socio_presidential'
  | 'fan_trust'
  | 'billionaire_group'
  | 'listed_plc'
  | 'private_board';

export interface ClubGovernanceProfile {
  id: GovernanceModelId;
  label: string;
  shortLabel: string;
  blocksHostileTakeover: boolean;
  hasPresidentialElections: boolean;
  fanLoyaltyBonus: number;
  desc: string;
  summary: string;
}

const isGerman50Plus1Exempt = (rawLowerName: string): boolean => {
  const n = rawLowerName.trim().replace(/\s+/g, ' ');
  return (
    n === 'leipzig' ||
    n === 'leverkusen' ||
    n === 'wolfsburg' ||
    n === 'hoffenheim' ||
    /\brb leipzig\b|\brb\s*\/\s*leipzig\b|\brasenball(?:sport)?\b|\bleipzig red\b/.test(n) ||
    /\bbayer(?:\s*04)?\s+leverkusen\b|\brhine red-black\b/.test(n) ||
    /\bvfl\s+wolfsburg\b/.test(n) ||
    /\btsg(?:\s*1899)?\s+hoffenheim\b|\b1899\s+hoffenheim\b/.test(n)
  );
};

const SPANISH_SOCIO_CLUBS = [
  'real madrid',
  'madrid royal',
  'fc barcelona',
  'barcelona',
  'athletic bilbao',
  'athletic club',
  'osasuna',
  'ca osasuna',
];

export const getClubGovernanceModel = (
  input:
    | { country?: string; clubName?: string; name?: string; ownership?: string; isPublic?: boolean }
    | Pick<Club, 'name' | 'country'>,
  ownershipArg?: string,
  isPublicArg?: boolean
): ClubGovernanceProfile => {
  const country = input?.country || 'GER';
  const rawName = ('clubName' in input && input.clubName) || ('name' in input && input.name) || '';
  const lowerName = rawName.toLowerCase();
  const ownership = ('ownership' in input ? input.ownership : undefined) ?? ownershipArg;
  const isPublic = ('isPublic' in input ? input.isPublic : undefined) ?? isPublicArg;

  if (country === 'ESP' && SPANISH_SOCIO_CLUBS.some((s) => lowerName.includes(s))) {
    const desc = 'Member-owned club with presidential elections every 4 years. Strong supporter mandate required.';
    return {
      id: 'socio_presidential',
      label: 'Socio Presidential Club',
      shortLabel: 'Socio Club (4-Yr Vote)',
      blocksHostileTakeover: true,
      hasPresidentialElections: true,
      fanLoyaltyBonus: 10,
      desc,
      summary: desc,
    };
  }

  if (country === 'GER' && !isGerman50Plus1Exempt(lowerName)) {
    const desc = 'Members hold majority voting rights (50%+1). Blocks hostile external takeovers and anchors terrace culture.';
    return {
      id: 'fifty_plus_one',
      label: 'Bundesliga 50+1 Rule',
      shortLabel: 'Bundesliga 50+1',
      blocksHostileTakeover: true,
      hasPresidentialElections: false,
      fanLoyaltyBonus: 12,
      desc,
      summary: desc,
    };
  }

  if (isPublic) {
    const qualLabel = getRegion(country) === 'UEFA' ? 'European qualification' : 'continental qualification';
    const desc = `Public shareholders monitor quarterly margins, dividends, and ${qualLabel}.`;
    return {
      id: 'listed_plc',
      label: 'Publicly Listed PLC',
      shortLabel: 'Listed PLC',
      blocksHostileTakeover: false,
      hasPresidentialElections: false,
      fanLoyaltyBonus: 0,
      desc,
      summary: desc,
    };
  }

  if (ownership === 'billionaire') {
    const desc = 'High-ambition private consortium demanding rapid silverware and marquee commercial growth.';
    return {
      id: 'billionaire_group',
      label: 'Sovereign / Private Group',
      shortLabel: 'Private Consortium',
      blocksHostileTakeover: false,
      hasPresidentialElections: false,
      fanLoyaltyBonus: -4,
      desc,
      summary: desc,
    };
  }

  if (ownership === 'fan_trust') {
    const desc = 'Community-owned club prioritizing debt-free sustainability and supporter governance.';
    return {
      id: 'fan_trust',
      label: 'Supporters Trust',
      shortLabel: 'Supporters Trust',
      blocksHostileTakeover: true,
      hasPresidentialElections: false,
      fanLoyaltyBonus: 10,
      desc,
      summary: desc,
    };
  }

  const desc = 'Standard board of directors balancing sporting progression against operating solvency.';
  return {
    id: 'private_board',
    label: 'Private Club Board',
    shortLabel: 'Private Board',
    blocksHostileTakeover: false,
    hasPresidentialElections: false,
    fanLoyaltyBonus: 0,
    desc,
    summary: desc,
  };
};

export const isSocioElectionYear = (
  club: Pick<Club, 'name' | 'country'> | { clubName?: string; name?: string; country?: string },
  year: number
): boolean => {
  const gov = getClubGovernanceModel(club);
  return gov.hasPresidentialElections && year >= 2025 && (year - 2025) % 4 === 0;
};

export interface BoardroomFaction {
  id: 'owner_cfo' | 'sporting_coach' | 'supporters_ultras';
  name: string;
  label: string;
  score: number; // 0..100
  status: 'Aligned' | 'Watchful' | 'Restless';
  tone: 'emerald' | 'amber' | 'rose';
  note: string;
}

export const computeBoardroomFactions = (params: {
  club?: Pick<Club, 'name' | 'country' | 'morale' | 'tier'>;
  governance?: ClubGovernanceProfile;
  boardConfidence?: number;
  morale?: number;
  budget?: number;
  budgetK?: number;
  net?: number;
  netMarginK?: number;
  reputation?: number;
  scrPct?: number;
  scrLimitPct?: number;
  hasCoach?: boolean;
  hasTacticalSynergy?: boolean;
  stadiumPolicy?: string;
  ownership?: string;
  isPublic?: boolean;
  clubImpactScore?: number;
  trophyDrought?: number;
}): BoardroomFaction[] => {
  const gov =
    params.governance ||
    getClubGovernanceModel(
      params.club || { name: '', country: 'GER' },
      params.ownership,
      params.isPublic
    );

  const budget = params.budgetK ?? params.budget ?? 0;
  const net = params.netMarginK ?? params.net ?? 0;
  const scrPct = params.scrPct ?? 55;
  const scrLimitPct = params.scrLimitPct ?? 85;
  const morale = params.morale ?? params.club?.morale ?? 80;
  const boardConf = params.boardConfidence ?? params.clubImpactScore ?? 70;
  const rep = params.reputation ?? 50;

  // 1. Owner / CFO
  let cfoScore = Math.round(54 + (boardConf - 50) * 0.35);
  if (net > 0) cfoScore += 14;
  else if (net < 0) cfoScore -= 16;
  if (scrPct <= scrLimitPct) cfoScore += 8;
  else cfoScore -= 22;
  if (budget < 0) cfoScore -= 15;
  cfoScore = Math.max(15, Math.min(98, Math.round(cfoScore)));

  // 2. Sporting / Coaching Staff
  let coachScore = 56 + Math.round((morale - 60) * 0.55);
  if (params.hasCoach === false) coachScore -= 25;
  else if (params.hasTacticalSynergy) coachScore += 14;
  else if (params.hasTacticalSynergy === false) coachScore -= 6;
  coachScore = Math.max(15, Math.min(98, Math.round(coachScore)));

  // 3. Supporters / Ultras
  let fanScore = 60 + gov.fanLoyaltyBonus + Math.round((rep - 50) * 0.15);
  if (params.stadiumPolicy === 'ultras' || params.stadiumPolicy === 'family') fanScore += 12;
  else if (params.stadiumPolicy === 'commercial') fanScore -= 14;
  if (boardConf >= 68) fanScore += 6;
  if ((params.trophyDrought ?? 0) >= 4 && (params.club?.tier ?? 1) === 1) fanScore -= 10;
  fanScore = Math.max(15, Math.min(98, Math.round(fanScore)));

  const toStatus = (s: number): { status: BoardroomFaction['status']; tone: BoardroomFaction['tone'] } =>
    s >= 68
      ? { status: 'Aligned', tone: 'emerald' }
      : s >= 45
      ? { status: 'Watchful', tone: 'amber' }
      : { status: 'Restless', tone: 'rose' };

  return [
    {
      id: 'owner_cfo',
      name: 'Owner & CFO',
      label: 'Owner & CFO',
      score: cfoScore,
      ...toStatus(cfoScore),
      note:
        scrPct > scrLimitPct
          ? `Alarmed by ${scrPct}% SCR breach`
          : net >= 0
          ? 'Pleased with operating margin & SCR compliance'
          : 'Pressing to balance annual operating deficit',
    },
    {
      id: 'sporting_coach',
      name: 'Coaching Staff',
      label: 'Coaching Staff',
      score: coachScore,
      ...toStatus(coachScore),
      note:
        params.hasCoach === false
          ? 'Vacant dugout — appoint a permanent Head Coach'
          : params.hasTacticalSynergy
          ? 'Strong tactical synergy with current club philosophy'
          : 'Seeking better tactical alignment or dressing room morale',
    },
    {
      id: 'supporters_ultras',
      name: 'Supporters & Ultras',
      label: 'Supporters & Ultras',
      score: fanScore,
      ...toStatus(fanScore),
      note:
        params.stadiumPolicy === 'commercial'
          ? 'Frustrated by corporate hospitality pricing'
          : gov.id === 'fifty_plus_one'
          ? 'Backed by 50+1 member heritage & terrace culture'
          : 'Energized by club trajectory & matchday identity',
    },
  ];
};

// ============================================================================
// 7. DYNAMIC 5-YEAR NATION COEFFICIENTS & QUADRENNIAL CLUB WORLD CUP
// ============================================================================

export const INITIAL_NATION_COEFFICIENTS: Record<string, number> = {
  // UEFA
  ENG: 96.5,
  ITA: 88.2,
  ESP: 86.4,
  GER: 83.8,
  FRA: 66.5,
  POR: 58.0,
  NED: 57.5,
  BEL: 49.0,
  TUR: 39.5,
  SCO: 34.0,
  AUT: 33.0,
  SUI: 32.5,
  DEN: 31.0,
  NOR: 30.5,
  GRE: 30.0,
  POL: 29.0,
  CRO: 27.5,
  SWE: 24.5,
  SVK: 21.0,
  WAL: 12.0,
  // CONMEBOL
  BRA: 92.0,
  ARG: 84.0,
  COL: 56.0,
  ECU: 54.0,
  URU: 52.0,
  PAR: 46.0,
  CHI: 44.0,
  PER: 36.0,
  BOL: 28.0,
  // CONCACAF
  MEX: 78.0,
  USA: 74.0,
  CAN: 48.0,
  // AFC
  JPN: 74.0,
  KOR: 71.0,
  KSA: 76.0,
  AUS: 52.0,
  IDN: 30.0,
  IND: 26.0,
};

export interface NationCoefficientSummary {
  country: string;
  region: string;
  points: number;
  regionalRank: number;
  hasExtraClSpot: boolean;
  leaderCountry: string;
  leaderPoints: number;
}

export const getNationCoefficientSummary = (
  country: string,
  storedCoefficients?: Record<string, number>
): NationCoefficientSummary => {
  const merged = { ...INITIAL_NATION_COEFFICIENTS, ...(storedCoefficients || {}) };
  const region = getRegion(country);
  const peers = Object.entries(merged)
    .filter(([code]) => getRegion(code) === region)
    .sort((a, b) => b[1] - a[1]);

  const idx = peers.findIndex(([code]) => code === country);
  const regionalRank = idx >= 0 ? idx + 1 : peers.length + 1;
  const points = Number((merged[country] ?? 30.0).toFixed(1));
  const leader = peers[0] || [country, points];

  return {
    country,
    region,
    points,
    regionalRank,
    // UEFA / CONMEBOL / AFC top-2 nations earn the extra Champions berth (e.g. UEFA EPS Top 5)
    hasExtraClSpot: regionalRank <= 2,
    leaderCountry: leader[0],
    leaderPoints: Number(leader[1].toFixed(1)),
  };
};

export const updateNationCoefficientsForSeason = (
  current: Record<string, number> | undefined,
  userCountry: string,
  continentalGainPts: number
): Record<string, number> => {
  const next: Record<string, number> = { ...INITIAL_NATION_COEFFICIENTS, ...(current || {}) };
  // Mild natural regression toward mean for all peers + user's direct continental contribution
  for (const code of Object.keys(next)) {
    const base = INITIAL_NATION_COEFFICIENTS[code] ?? 30;
    const drift = (base - next[code]) * 0.08;
    next[code] = Number(Math.max(10, Math.min(120, next[code] + drift)).toFixed(1));
  }
  const currentVal = next[userCountry] ?? 30;
  next[userCountry] = Number(Math.max(10, Math.min(120, currentVal + continentalGainPts)).toFixed(1));
  return next;
};

/**
 * Quadrennial Expanded 32-Team FIFA Club World Cup runs every 4 years (2025, 2029, 2033, 2037...).
 * Non-CWC years feature the annual FIFA Intercontinental Cup (1-match Final).
 */
export const isQuadrennialClubWorldCupYear = (year: number): boolean => {
  return typeof year === 'number' && year >= 2025 && (year - 2025) % 4 === 0;
};

// ============================================================================
// 8. C-SUITE EXECUTIVE DEPARTMENT HEADS
// ============================================================================

export interface CSuiteRoleSpec {
  id: ExecutiveRoleId;
  title: string;
  shortTitle: string;
  icon: string;
  maxLevel: number;
  levelBenefits: string[];
  upgradeCostK: number;
  annualSalaryK: number;
  currentLevel: number;
}

export const getCSuiteOffers = (
  staff: ExecutiveStaffState | undefined,
  tier: number = 1,
  country: string = 'GER'
): CSuiteRoleSpec[] => {
  const ccoLvl = Math.max(0, Math.min(3, staff?.ccoLevel || 0));
  const recLvl = Math.max(0, Math.min(3, staff?.recruitmentLevel || 0));
  const cmoLvl = Math.max(0, Math.min(3, staff?.cmoLevel || 0));

  const costForNext = (lvl: number, baseTier1K: number) =>
    Math.max(15, Math.round(getLeagueScaledVal(tier, baseTier1K, country) * (1 + lvl * 0.75)));
  const salaryForLvl = (lvl: number, baseTier1K: number) =>
    lvl <= 0 ? 0 : Math.max(5, Math.round(getLeagueScaledVal(tier, baseTier1K, country) * lvl));

  return [
    {
      id: 'cco',
      title: 'Chief Commercial Officer',
      shortTitle: 'CCO',
      icon: 'fa-briefcase',
      maxLevel: 3,
      currentLevel: ccoLvl,
      levelBenefits: ['+8% Sponsor Yield', '+15% Sponsor Yield', '+22% Sponsor Yield'],
      upgradeCostK: costForNext(ccoLvl, 3200),
      annualSalaryK: salaryForLvl(ccoLvl, 650),
    },
    {
      id: 'recruitment',
      title: 'Head of Recruitment',
      shortTitle: 'Chief Scout',
      icon: 'fa-binoculars',
      maxLevel: 3,
      currentLevel: recLvl,
      levelBenefits: ['-8% Fees · +6% Youth', '-15% Fees · +12% Youth', '-22% Fees · +18% Youth'],
      upgradeCostK: costForNext(recLvl, 3000),
      annualSalaryK: salaryForLvl(recLvl, 600),
    },
    {
      id: 'cmo',
      title: 'Chief Medical Officer',
      shortTitle: 'CMO',
      icon: 'fa-kit-medical',
      maxLevel: 3,
      currentLevel: cmoLvl,
      levelBenefits: ['-18% Fixture Fatigue', '-32% Fixture Fatigue', '-45% Fixture Fatigue'],
      upgradeCostK: costForNext(cmoLvl, 2600),
      annualSalaryK: salaryForLvl(cmoLvl, 500),
    },
  ];
};

export const computeCSuiteBonuses = (
  staff: ExecutiveStaffState | undefined,
  tier: number = 1,
  country: string = 'GER'
): {
  sponsorYieldMult: number;
  transferFeeMult: number;
  youthClickBonusPct: number;
  cmoLevel: number;
  annualStaffSalaryK: number;
} => {
  const ccoLvl = Math.max(0, Math.min(3, staff?.ccoLevel || 0));
  const recLvl = Math.max(0, Math.min(3, staff?.recruitmentLevel || 0));
  const cmoLvl = Math.max(0, Math.min(3, staff?.cmoLevel || 0));

  const sponsorYieldMult = [1.0, 1.08, 1.15, 1.22][ccoLvl] || 1.0;
  const transferFeeMult = [1.0, 0.92, 0.85, 0.78][recLvl] || 1.0;
  const youthClickBonusPct = [0, 6, 12, 18][recLvl] || 0;

  const offers = getCSuiteOffers(staff, tier, country);
  const annualStaffSalaryK = offers.reduce((sum, o) => sum + o.annualSalaryK, 0);

  return {
    sponsorYieldMult,
    transferFeeMult,
    youthClickBonusPct,
    cmoLevel: cmoLvl,
    annualStaffSalaryK,
  };
};

// ============================================================================
// 9. MULTI-YEAR COMMERCIAL PRINCIPAL CONTRACT & 365-DAY ARENA EVENTS
// ============================================================================

const PRINCIPAL_PARTNER_NAMES = [
  'Aetheris Air',
  'Nordic Grid Energy',
  'Veloce Telecom',
  'Solstice FinTech',
  'Meridian Mobility',
  'Helios Cloud',
];

export interface MultiYearSponsorOffer extends MultiYearSponsorDeal {
  signingBonusK: number;
}

export const buildMultiYearSponsorOffer = (params: {
  tier: number;
  country: string;
  reputation: number;
  year: number;
  ccoLevel?: number;
}): MultiYearSponsorOffer => {
  const baseAnnual = getLeagueScaledVal(params.tier || 1, 5200, params.country || 'GER');
  const repMult = 0.85 + Math.max(0, Math.min(100, params.reputation || 50)) / 180;
  const ccoMult = [1.0, 1.08, 1.15, 1.22][Math.max(0, Math.min(3, params.ccoLevel || 0))] || 1.0;
  const annualK = Math.max(10, Math.round(baseAnnual * repMult * ccoMult));
  const signingBonusK = Math.max(5, Math.round(annualK * 0.25));
  const partnerName = PRINCIPAL_PARTNER_NAMES[(params.year + (params.tier || 1)) % PRINCIPAL_PARTNER_NAMES.length];

  return {
    partnerName,
    annualK,
    signingBonusK,
    totalYears: 3,
    yearsLeft: 3,
    signedYear: params.year,
  };
};

export interface ArenaNonMatchdayEventOffer {
  id: 'concert_tour' | 'international_showcase' | 'esports_festival';
  title: string;
  icon: string;
  minCapacity: number;
  unlocked: boolean;
  revenueK: number;
  fanBonus: number;
  moraleDelta: number;
  desc: string;
  description: string;
}

export const getNonMatchdayArenaEvents = (params: {
  stadiumCap: number;
  country?: string;
  tier?: number;
  isReserve?: boolean;
  clubName?: string;
}): ArenaNonMatchdayEventOffer[] => {
  const cap = params.stadiumCap || 0;
  const tier = Math.max(1, params.tier || 1);
  const isRes = Boolean(params.isReserve) || isReserveClub(params.clubName || '');
  const country = params.country || 'GER';
  const cMult = Math.max(0.02, Math.min(1.5, getCountryMult(country)));
  const tierFactor = tier === 1 ? 1.0 : tier === 2 ? 0.55 : tier === 3 ? 0.25 : tier === 4 ? 0.12 : 0.06;
  const capScale = Math.max(0.6, Math.min(3.8, cap / 25000));

  const esportsDesc = 'Zero pitch wear, strong Gen-Z fanbase expansion, and steady hospitality yield.';
  const showcaseDesc = 'Lucky draw: Dallas vs. Houston (NFL), New England vs. Denver (NFL), or Ireland vs. New Zealand (Rugby).';
  const concertDesc = 'Sold-out summer stadium concert tour. Top venue cash with minor turf re-lay wear.';

  return [
    {
      id: 'esports_festival',
      title: 'Esports & Music Finals',
      icon: 'fa-gamepad',
      minCapacity: 15000,
      unlocked: !isRes && cap >= 15000,
      revenueK: Math.max(15, Math.round(1150 * capScale * tierFactor * cMult)),
      fanBonus: Math.round(1800 * capScale * Math.max(0.35, tierFactor)),
      moraleDelta: 1,
      desc: esportsDesc,
      description: esportsDesc,
    },
    {
      id: 'international_showcase',
      title: 'Rugby / NFL Showcase',
      icon: 'fa-football',
      minCapacity: 28000,
      unlocked: !isRes && cap >= 28000,
      revenueK: Math.max(25, Math.round(1500 * capScale * tierFactor * cMult)),
      fanBonus: Math.round(1200 * capScale * Math.max(0.35, tierFactor)),
      moraleDelta: 0,
      desc: showcaseDesc,
      description: showcaseDesc,
    },
    {
      id: 'concert_tour',
      title: 'Global Stadium Concert',
      icon: 'fa-music',
      minCapacity: 42000,
      unlocked: !isRes && cap >= 42000,
      revenueK: Math.max(35, Math.round(1850 * capScale * tierFactor * cMult)),
      fanBonus: Math.round(600 * capScale * Math.max(0.35, tierFactor)),
      moraleDelta: -1,
      desc: concertDesc,
      description: concertDesc,
    },
  ];
};
