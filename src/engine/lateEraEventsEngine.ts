import type { Club, GameState, SeasonHistory } from '../types';
import {
  computeDynastyWageInflationPct,
  getCountryMult,
  getStadiumConditionAttendanceMultiplier,
  getStadiumConditionUpkeepMultiplier,
  isReserveClub,
  normalizeCountryCode,
} from '../data/gameConstants';

export {
  computeDynastyWageInflationPct,
  getStadiumConditionAttendanceMultiplier,
  getStadiumConditionUpkeepMultiplier,
};

import { getCoreCliffRisk } from './squadCoreEngine';

export type LateEraEventType =
  | 'rival_surge_response'
  | 'ownership_takeover_bid'
  | 'stadium_refurbishment'
  | 'naming_rights_renewal'
  | 'golden_era_transition'
  | 'hegemony_fatigue'
  | 'aging_core_cliff'
  | 'dressing_room_mutiny'
  | 'broadcast_market_correction';

export interface LateEraEventChoice {
  id: string;
  label: string;
  effectTag: string;
  description: string;
  costK?: number;
  tone: 'emerald' | 'amber' | 'sky' | 'rose' | 'slate';
}

export interface ActiveLateEraEvent {
  id: string;
  type: LateEraEventType;
  year: number;
  title: string;
  badge: string;
  summary: string;
  rivalClubId?: number;
  rivalClubName?: string;
  refurbCostK?: number;
  namingOfferAnnualK?: number;
  choices: LateEraEventChoice[];
}

export interface RivalSurgeState {
  clubId: number;
  clubName: string;
  country: string;
  tier: number;
  archetype: 'sovereign_backed' | 'billionaire_syndicate' | 'golden_academy' | 'tactical_wave';
  label: string;
  ovrBoost: number;
  baseOvrBeforeSurge: number;
  startedYear: number;
  yearsRemaining: number;
}

export interface LateEraEventHistoryEntry {
  year: number;
  type: LateEraEventType;
  title: string;
  choiceLabel: string;
  summary: string;
}

export interface LateEraChoiceOutcome {
  budgetDeltaK: number;
  ovrDelta: number;
  moraleDelta: number;
  reputationDelta: number;
  pressureDelta: number;
  fanDelta: number;
  boardTrustDelta: number;
  stadiumCondition?: number;
  lastStadiumRefurbYear?: number;
  ownershipUpdate?: 'billionaire' | 'fan_trust' | 'standard';
  namingRightsUpdate?: {
    partnerName: string;
    annualPayoutK: number;
    yearsLeft: number;
  } | null;
  rivalSurgeAdjust?: 'countered' | 'cleared' | null;
  refreshCoreSlot?: boolean;
  choiceLabel: string;
  summaryText: string;
}

export interface DynastyPulseSummary {
  showPulse: boolean;
  consecutiveTitles: number;
  yearsAtClub: number;
  stageLabel: string;
  stageTone: 'slate' | 'sky' | 'amber' | 'emerald' | 'rose';
  stadiumCondition: number;
  needsRefurb: boolean;
  refurbCostK: number;
  upkeepSurchargePct: number;
  attendanceDragPct: number;
  dynastyWageInflationPct: number;
  activeSurge: RivalSurgeState | null;
  headlineNote: string;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

const CORPORATE_NAMING_PARTNERS = [
  'Helios Energy',
  'Meridian Rail',
  'Nordic Cloud',
  'Apex Telecom',
  'Vanguard Aviation',
  'Solstice Bank',
  'Aether Motors',
  'Stratos Logistics',
];

/**
 * Computes consecutive top-flight titles, club tenure, peak OVR seasons, and European trophy drought.
 */
export function computeDynastyStreak(
  history: SeasonHistory[] | undefined,
  clubName?: string
): {
  consecutiveTitles: number;
  yearsAtClub: number;
  seasonsAtPeakOvr: number;
  europeanDrought: number;
} {
  if (!Array.isArray(history) || history.length === 0) {
    return { consecutiveTitles: 0, yearsAtClub: 1, seasonsAtPeakOvr: 0, europeanDrought: 0 };
  }

  let consecutiveTitles = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (clubName && h.clubName && h.clubName !== clubName) break;
    if ((h.tier || 1) === 1 && h.pos === 1) {
      consecutiveTitles++;
    } else {
      break;
    }
  }

  let yearsAtClub = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (clubName && h.clubName && h.clubName !== clubName) break;
    yearsAtClub++;
  }

  let seasonsAtPeakOvr = 0;
  for (let i = history.length - 1; i >= Math.max(0, history.length - 8); i--) {
    const h = history[i];
    if (clubName && h.clubName && h.clubName !== clubName) break;
    if (typeof h.ovr === 'number' && h.ovr >= 85) {
      seasonsAtPeakOvr++;
    }
  }

  let europeanDrought = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i] as any;
    if (clubName && h.clubName && h.clubName !== clubName) break;
    const t = h.trophiesThisYear || {};
    const euro =
      h.euroTrophy ||
      h.wonCL ||
      (t.cl || 0) > 0 ||
      (t.el || 0) > 0 ||
      (t.ecl || 0) > 0 ||
      (Array.isArray(h.trophies) &&
        h.trophies.some((tr: string) => /champions|europa|conference|libertadores|sudamericana/i.test(tr)));
    if (euro) break;
    europeanDrought++;
  }

  return {
    consecutiveTitles,
    yearsAtClub: Math.max(1, yearsAtClub),
    seasonsAtPeakOvr,
    europeanDrought,
  };
}

/**
 * Computes realistic cyclical refurbishment cost in thousands (€K / £K).
 */
export function computeStadiumRefurbCostK(params: {
  stadium: number;
  tier: number;
  country?: string;
  condition?: number;
}): number {
  const { stadium, tier, country, condition = 75 } = params;
  const cMult = Math.max(0.015, Math.min(1.4, getCountryMult(country || 'GER')));
  const wearDeficit = Math.max(15, 100 - clamp(condition, 10, 100));
  const tierFactor = tier === 1 ? 1.0 : tier === 2 ? 0.58 : tier === 3 ? 0.34 : 0.20;
  const perSeatWearCost = 0.005 * wearDeficit; // e.g. 32 pts wear on 75k Tier 1 GER = ~€12M; 4k Tier 1 WAL = ~€80K
  const rawK = Math.max(2000, stadium) * perSeatWearCost * tierFactor * cMult;
  return Math.max(tier <= 2 ? 150 : 40, Math.round(rawK / 10) * 10);
}

/**
 * Scales a consortium takeover capital injection by stadium capacity and club OVR
 * so newly promoted Tier 1 clubs don't receive the same flat windfall as global superclubs.
 */
export function computeTakeoverCashInjectionK(
  params: { stadium?: number; baseOvr?: number },
  cMult: number
): number {
  const stadiumFactor = clamp((params.stadium || 25000) / 50000, 0.40, 1.25);
  const ovrFactor = clamp(((params.baseOvr || 75) - 65) / 25, 0.50, 1.15);
  const statureScale = clamp(stadiumFactor * 0.5 + ovrFactor * 0.5, 0.35, 1.10);
  return Math.max(400, Math.round((45000 * cMult * statureScale) / 50) * 50);
}

/**
 * Advances cyclical stadium condition at the end of a season.
 * Pristine stadiums stay comfortable for the first ~4 years, then gently wear down 2-4 pts/year.
 */
export function computeStadiumAgingStep(params: {
  stadium: number;
  lastRefurbYear?: number;
  year: number;
  currentCondition?: number;
  yearsAtCurrentClub?: number;
  tier: number;
  country?: string;
}): {
  nextCondition: number;
  wearApplied: number;
  refurbCostK: number;
  upkeepMultiplier: number;
  attendanceMultiplier: number;
} {
  const {
    stadium,
    lastRefurbYear,
    year,
    currentCondition = 100,
    yearsAtCurrentClub = 1,
    tier,
    country,
  } = params;

  const baseCondition = clamp(
    typeof currentCondition === 'number' && Number.isFinite(currentCondition) ? currentCondition : 100,
    10,
    100
  );
  const yearsSinceRefurb = typeof lastRefurbYear === 'number' ? Math.max(0, year - lastRefurbYear) : yearsAtCurrentClub;

  let wearApplied = 0;
  if (yearsSinceRefurb >= 4 || baseCondition < 96) {
    wearApplied = stadium >= 65000 ? 4 : stadium >= 35000 ? 3 : 2;
    if (tier >= 4) wearApplied = Math.max(1, wearApplied - 1);
  } else if (yearsSinceRefurb >= 2) {
    wearApplied = 1;
  }

  const nextCondition = clamp(baseCondition - wearApplied, 10, 100);
  const refurbCostK = computeStadiumRefurbCostK({ stadium, tier, country, condition: nextCondition });

  return {
    nextCondition,
    wearApplied,
    refurbCostK,
    upkeepMultiplier: getStadiumConditionUpkeepMultiplier(nextCondition),
    attendanceMultiplier: getStadiumConditionAttendanceMultiplier(nextCondition),
  };
}

/**
 * Evaluates a bounded multi-season AI rival surge (strictly same country & Tier 1).
 * Never permanently mutates base clubs: tracks `baseOvrBeforeSurge` and `yearsRemaining`.
 */
export function evaluateRivalSurge(params: {
  clubs: Club[];
  userClub: Club;
  year: number;
  dynastyStreak: number;
  existingSurge?: RivalSurgeState | null;
  roll01?: number;
}): {
  nextSurge: RivalSurgeState | null;
  triggeredNew: boolean;
  expiredSurge: RivalSurgeState | null;
} {
  const { clubs, userClub, year, dynastyStreak, existingSurge, roll01 = Math.random() } = params;
  const userCountry = normalizeCountryCode(userClub.country || 'GER');

  // Tick down active surge first
  if (existingSurge && existingSurge.country === userCountry && existingSurge.tier === (userClub.tier || 1)) {
    const rivalStillHere = clubs.find(
      (c) =>
        c.id === existingSurge.clubId &&
        c.id !== userClub.id &&
        normalizeCountryCode(c.country || 'GER') === userCountry &&
        c.tier === 1
    );
    if (!rivalStillHere || existingSurge.yearsRemaining <= 1) {
      return { nextSurge: null, triggeredNew: false, expiredSurge: existingSurge };
    }
    return {
      nextSurge: {
        ...existingSurge,
        yearsRemaining: existingSurge.yearsRemaining - 1,
      },
      triggeredNew: false,
      expiredSurge: null,
    };
  }

  // Trigger a new Rival Surge when dominating Tier 1 for 2+ consecutive titles
  if ((userClub.tier || 1) !== 1 || dynastyStreak < 2) {
    return { nextSurge: null, triggeredNew: false, expiredSurge: existingSurge || null };
  }

  // 2 consecutive titles -> 40% chance; 3+ -> 70% chance
  const triggerChance = dynastyStreak >= 3 ? 0.70 : 0.40;
  if (roll01 >= triggerChance) {
    return { nextSurge: null, triggeredNew: false, expiredSurge: null };
  }

  const candidates = clubs
    .filter(
      (c) =>
        c.id !== userClub.id &&
        c.tier === 1 &&
        normalizeCountryCode(c.country || 'GER') === userCountry
    )
    .sort((a, b) => (b.baseOvr || 0) - (a.baseOvr || 0))
    .slice(0, 4);

  if (candidates.length === 0) {
    return { nextSurge: null, triggeredNew: false, expiredSurge: null };
  }

  const pickIdx = Math.min(candidates.length - 1, Math.floor((roll01 / triggerChance) * candidates.length));
  const target = candidates[pickIdx];
  const archetypes: Array<{ id: RivalSurgeState['archetype']; label: string; boost: number }> = [
    { id: 'sovereign_backed', label: 'Sovereign Wealth Surge', boost: 4 },
    { id: 'billionaire_syndicate', label: 'Billionaire Consortium', boost: 3 },
    { id: 'golden_academy', label: 'Golden Academy Wave', boost: 2 },
    { id: 'tactical_wave', label: 'Tactical Revolution', boost: 2 },
  ];
  const chosenArch = archetypes[Math.abs((target.id || 0) + year) % archetypes.length];
  const cappedBoost = Math.max(2, Math.min(4, chosenArch.boost));

  return {
    nextSurge: {
      clubId: target.id,
      clubName: target.name,
      country: userCountry,
      tier: 1,
      archetype: chosenArch.id,
      label: chosenArch.label,
      ovrBoost: cappedBoost,
      baseOvrBeforeSurge: target.baseOvr || 75,
      startedYear: year,
      yearsRemaining: 3,
    },
    triggeredNew: true,
    expiredSurge: null,
  };
}

/**
 * Evaluates whether a rare late-era strategic event should fire this season.
 * Enforces a cooldown of 2+ seasons so decisions feel weighty, never spammy.
 */
export function evaluateLateEraEvent(params: {
  state: GameState;
  year: number;
  dynastyStreak: number;
  stadiumCondition: number;
  rivalSurge: RivalSurgeState | null;
  triggeredNewSurge: boolean;
  seasonCount: number;
  yearsAtClub: number;
  seasonsAtPeakOvr: number;
  roll01?: number;
}): ActiveLateEraEvent | null {
  const {
    state,
    year,
    dynastyStreak,
    stadiumCondition,
    rivalSurge,
    triggeredNewSurge,
    seasonCount,
    yearsAtClub,
    seasonsAtPeakOvr,
    roll01 = Math.random(),
  } = params;

  if (state.activeLateEraEvent) return state.activeLateEraEvent;

  const lastYear = state.lastLateEraEventYear || 0;
  if (lastYear > 0 && year - lastYear < 2) return null;

  // Don't fire generic late-era events during inaugural 2 seasons
  if (seasonCount < 3 && yearsAtClub < 3) return null;

  const country = normalizeCountryCode(state.club.country || 'GER');
  const tier = state.club.tier || 1;
  const cMult = Math.max(0.015, Math.min(1.4, getCountryMult(country)));
  const refurbCostK = computeStadiumRefurbCostK({
    stadium: state.club.stadium || 25000,
    tier,
    country,
    condition: stadiumCondition,
  });

  // Priority 1: Fresh Rival Surge demands a strategic response
  if (triggeredNewSurge && rivalSurge) {
    const counterCostK = Math.max(150, Math.round((18000 * cMult) / 50) * 50);
    return {
      id: `late_rival_${year}_${rivalSurge.clubId}`,
      type: 'rival_surge_response',
      year,
      title: `${rivalSurge.clubName} Launches Title Surge`,
      badge: rivalSurge.label,
      summary: `Fresh backing has propelled ${rivalSurge.clubName} (+${rivalSurge.ovrBoost} OVR for ${rivalSurge.yearsRemaining} seasons) into a direct threat to your domestic crown. How does the boardroom respond?`,
      rivalClubId: rivalSurge.clubId,
      rivalClubName: rivalSurge.clubName,
      choices: [
        {
          id: 'counter_invest',
          label: 'Counter-Invest Now',
          effectTag: `-${Math.round(counterCostK / 1000 * 10) / 10}M · +1 OVR · Blunts surge`,
          description: 'Outspend the challenger immediately to blunt their momentum and raise squad strength.',
          costK: counterCostK,
          tone: 'emerald',
        },
        {
          id: 'trust_academy',
          label: 'Back Academy & System',
          effectTag: 'Free · +6 Morale · +2 Rep',
          description: 'Hold cash reserves steady and rely on tactical continuity and club identity.',
          tone: 'sky',
        },
        {
          id: 'rally_supporters',
          label: 'Rally Supporters',
          effectTag: 'Free · +4% Fans · +10 Pressure',
          description: 'Frame it as tradition vs. outside money to energize home crowds at higher scrutiny.',
          tone: 'amber',
        },
      ],
    };
  }

  // Priority 1B: Unforced Aging Core Cliff (2+ Core Trio players 31+ or long peak tenure)
  const coreRisk = getCoreCliffRisk(state.clubCore);
  if (
    tier === 1 &&
    (coreRisk.isAtCliff || (stadiumCondition > 72 && yearsAtClub >= 8 && (state.club.baseOvr || 70) >= 88 && roll01 < 0.36)) &&
    roll01 < 0.65
  ) {
    const bridgeCostK = Math.max(300, Math.round((42000 * cMult) / 50) * 50);
    const namesText = coreRisk.agingNames.length > 0
      ? coreRisk.agingNames.join(' & ')
      : 'your veteran core';
    return {
      id: `late_cliff_${year}`,
      type: 'aging_core_cliff',
      year,
      title: 'Aging Core Cliff',
      badge: 'Dynasty Disruptor',
      summary: `Physical data flags sharp decline in ${namesText}. Without intervention, your dynasty spine risks losing pace across a brutal fixture list.`,
      choices: [
        {
          id: 'bridge_rebuild',
          label: 'Fund Bridge Rebuild',
          effectTag: `-${Math.round(bridgeCostK / 1000)}M · -1 OVR · Core Reset`,
          description: 'Absorb a heavy transfer bill to swap out aging leadership with prime legs cleanly.',
          costK: bridgeCostK,
          tone: 'emerald',
        },
        {
          id: 'youth_reset',
          label: 'Forced Youth Reset',
          effectTag: '+Cash Buffer · -2 OVR · Fresh Core',
          description: 'Cut veteran wages immediately and promote youth into the starting spine.',
          tone: 'sky',
        },
        {
          id: 'last_dance',
          label: 'Squeeze One Last Dance',
          effectTag: 'Free · -10 Morale · +14 Pressure',
          description: 'Hold the veterans together one more year and risk a steep drop-off later.',
          tone: 'rose',
        },
      ],
    };
  }

  // Priority 2: Aging stadium refurbishment mandate when wear accumulates
  if (stadiumCondition <= 72 && roll01 < 0.72) {
    const patchCostK = Math.round(refurbCostK * 0.45);
    return {
      id: `late_stadium_${year}`,
      type: 'stadium_refurbishment',
      year,
      title: 'Aging Stadium Refurbishment Review',
      badge: `Condition ${Math.round(stadiumCondition)}%`,
      summary: `Structural engineers warn that wear at ${state.club.stadiumName || state.club.name + ' Arena'} is raising upkeep costs and dimming matchday hospitality.`,
      refurbCostK,
      choices: [
        {
          id: 'full_refurb',
          label: 'Full Modernization',
          effectTag: `-${Math.round(refurbCostK / 1000 * 10) / 10}M · 100% · +5% Fans`,
          description: 'Restore arena condition to 100%, eliminate aging upkeep surcharges, and lift corporate demand.',
          costK: refurbCostK,
          tone: 'emerald',
        },
        {
          id: 'phased_patch',
          label: 'Phased Maintenance',
          effectTag: `-${Math.round(patchCostK / 1000 * 10) / 10}M · +18% Condition`,
          description: 'Keep costs contained with targeted concourse and pitch-drainage repairs.',
          costK: patchCostK,
          tone: 'sky',
        },
        {
          id: 'defer_refurb',
          label: 'Defer Another Cycle',
          effectTag: 'Free · -4% Fans · +8 Pressure',
          description: 'Protect short-term liquidity while accepting heavier maintenance drag and supporter frustration.',
          tone: 'rose',
        },
      ],
    };
  }

  // Build candidate pool of rare late-era events
  const pool: ActiveLateEraEvent[] = [];

  if (tier === 1 && state.ownership !== 'billionaire' && (dynastyStreak >= 1 || (state.club.baseOvr || 70) >= 84)) {
    const cashInjectionK = computeTakeoverCashInjectionK(state.club, cMult);
    pool.push({
      id: `late_takeover_${year}`,
      type: 'ownership_takeover_bid',
      year,
      title: 'Consortium Takeover Proposal',
      badge: 'Ownership Bid',
      summary: `An international consortium tabled a formal bid for a controlling stake in ${state.club.name}, promising major capital in exchange for aggressive trophy mandates.`,
      choices: [
        {
          id: 'accept_bid',
          label: 'Approve Takeover',
          effectTag: `+${Math.round(cashInjectionK / 1000)}M · +18 Pressure`,
          description: 'Inject transformative cash reserves and accept billionaire-tier board scrutiny.',
          tone: 'emerald',
        },
        {
          id: 'fan_independence',
          label: 'Protect Independence',
          effectTag: 'Fan Trust · +8 Morale · +5% Fans',
          description: 'Reject outside control to lock in supporter trust and long-term club heritage.',
          tone: 'sky',
        },
      ],
    });
  }

  if (tier === 1 && yearsAtClub >= 4) {
    const annualK = Math.max(100, Math.round((14000 * cMult * (state.club.stadium >= 50000 ? 1.35 : 1.0)) / 50) * 50);
    const partner = CORPORATE_NAMING_PARTNERS[Math.abs(year + (state.club.id || 0)) % CORPORATE_NAMING_PARTNERS.length];
    pool.push({
      id: `late_naming_${year}`,
      type: 'naming_rights_renewal',
      year,
      title: 'Stadium Naming Rights Crossroads',
      badge: 'Commercial Legacy',
      summary: `${partner} offered a 4-year naming deal worth ${Math.round(annualK / 1000 * 10) / 10}M/yr, forcing a choice between commercial firepower and historic ground identity.`,
      namingOfferAnnualK: annualK,
      choices: [
        {
          id: 'sign_naming',
          label: `Sign ${partner}`,
          effectTag: `+${Math.round(annualK / 1000 * 10) / 10}M/yr · -3% Fans`,
          description: 'Lock in predictable commercial income over 4 seasons despite traditionalist grumbles.',
          tone: 'emerald',
        },
        {
          id: 'keep_historic_name',
          label: 'Keep Historic Name',
          effectTag: '+6% Fans · +4 Morale · +2 Rep',
          description: 'Turn down the corporate title to cement the ground as a cultural landmark.',
          tone: 'amber',
        },
      ],
    });
  }

  if (seasonsAtPeakOvr >= 4 || (yearsAtClub >= 6 && (state.club.baseOvr || 70) >= 85)) {
    const veteranCostK = Math.max(200, Math.round((24000 * cMult) / 50) * 50);
    pool.push({
      id: `late_golden_${year}`,
      type: 'golden_era_transition',
      year,
      title: 'Golden Generation at a Crossroads',
      badge: 'Squad Cycle',
      summary: `After multiple peak seasons, your core cycle is maturing. Choose whether to reset with academy depth, spend on proven winners, or squeeze out one last run.`,
      choices: [
        {
          id: 'retool_youth',
          label: 'Academy Transition',
          effectTag: '+Cash Buffer · -1 OVR · +10 Trust',
          description: 'Move on aging earners early to preserve payroll flexibility for the next 5-year arc.',
          tone: 'sky',
        },
        {
          id: 'buy_prime',
          label: 'Refresh With Prime Stars',
          effectTag: `-${Math.round(veteranCostK / 1000 * 10) / 10}M · +1 OVR · +6 Morale`,
          description: 'Spend heavily to extend the championship window without dipping a single tier.',
          costK: veteranCostK,
          tone: 'emerald',
        },
        {
          id: 'run_it_back',
          label: 'Run It Back',
          effectTag: 'Free · +4 Morale · +6 Pressure',
          description: 'Keep the veteran core intact for one final push on loyalty and chemistry.',
          tone: 'amber',
        },
      ],
    });
  }

  if (tier === 1 && dynastyStreak >= 3) {
    pool.push({
      id: `late_hegemony_${year}`,
      type: 'hegemony_fatigue',
      year,
      title: 'Domestic Hegemony Fatigue',
      badge: `${dynastyStreak} Straight Titles`,
      summary: `Supporters expect silverware as a formality and rival chairmen are lobbying against your dominance. Reset club energy before complacency creeps in.`,
      choices: [
        {
          id: 'freeze_tickets',
          label: 'Freeze Ticket Prices',
          effectTag: '+7% Fans · +10 Morale · -12 Pressure',
          description: 'Reward loyal matchgoers and re-ignite home atmosphere ahead of the next title defense.',
          tone: 'sky',
        },
        {
          id: 'all_in_europe',
          label: 'Demand Continental Glory',
          effectTag: '+1 OVR Focus · +15 Pressure · +3 Rep',
          description: 'Publicly raise the bar beyond domestic trophies to keep the dressing room sharp.',
          tone: 'amber',
        },
      ],
    });
  }

  // Unforced Disruptor: Player-Power Mutiny in entrenched superclubs
  if (tier === 1 && (dynastyStreak >= 3 || (seasonsAtPeakOvr >= 5 && (state.club.baseOvr || 70) >= 88))) {
    const loyaltyPoolK = Math.max(250, Math.round((36000 * cMult) / 50) * 50);
    pool.push({
      id: `late_mutiny_${year}`,
      type: 'dressing_room_mutiny',
      year,
      title: 'Dressing-Room Power Struggle',
      badge: 'Player Power',
      summary: `Senior egos inside ${state.club.name} are pushing back against rotation and pressing demands. Ignoring it risks poisoning a championship dressing room.`,
      choices: [
        {
          id: 'pay_loyalty_pool',
          label: 'Approve Bonus Pool',
          effectTag: `-${Math.round(loyaltyPoolK / 1000)}M · +10 Morale`,
          description: 'Restore peace with heavy appearance and trophy bonuses that bite reserves.',
          costK: loyaltyPoolK,
          tone: 'amber',
        },
        {
          id: 'purge_egos',
          label: 'Back Coach & Purge Stars',
          effectTag: '-2 OVR · +10 Trust · Core Reset',
          description: 'Move out disruptive veterans immediately — short-term hit, healthier culture.',
          tone: 'rose',
        },
        {
          id: 'ride_it_out',
          label: 'Hold Firm & Ignore Noise',
          effectTag: 'Free · -16 Morale · +18 Pressure',
          description: 'Refuse concessions and challenge the squad to respond on the pitch.',
          tone: 'slate',
        },
      ],
    });
  }

  // Unforced Disruptor: Broadcast / Regulatory Market Correction (Season 9+)
  if (tier === 1 && seasonCount >= 9 && (state.club.baseOvr || 70) >= 85) {
    const shockK = Math.max(350, Math.round((48000 * cMult) / 50) * 50);
    const saleReliefK = Math.max(250, Math.round((28000 * cMult) / 50) * 50);
    pool.push({
      id: `late_market_shock_${year}`,
      type: 'broadcast_market_correction',
      year,
      title: 'Broadcast Rights Correction',
      badge: 'Financial Shock',
      summary: `League TV renegotiations came in well below forecast. Every Tier 1 giant must absorb tighter margins or sell to stay compliant.`,
      choices: [
        {
          id: 'absorb_hit',
          label: 'Absorb From Reserves',
          effectTag: `-${Math.round(shockK / 1000)}M · Keep Squad`,
          description: 'Shield the squad intact by draining club war chests immediately.',
          costK: shockK,
          tone: 'amber',
        },
        {
          id: 'sell_to_comply',
          label: 'Sell Star to Rebalance',
          effectTag: `+${Math.round(saleReliefK / 1000)}M · -2 OVR · +8 Trust`,
          description: 'Cash in on a top asset to emerge lean and compliant for the next cycle.',
          tone: 'sky',
        },
      ],
    });
  }

  if (pool.length === 0) return null;
  // Probability gate so non-urgent events stay rare and special (~45% chance when eligible)
  if (roll01 >= 0.48) return null;

  const idx = Math.min(pool.length - 1, Math.floor((roll01 / 0.48) * pool.length));
  return pool[idx];
}

/**
 * Computes deterministic, bounded consequences for resolving any late-era event choice.
 */
export function applyLateEraChoice(
  state: GameState,
  event: ActiveLateEraEvent,
  choiceId: string
): LateEraChoiceOutcome {
  const country = normalizeCountryCode(state.club.country || 'GER');
  const cMult = Math.max(0.015, Math.min(1.4, getCountryMult(country)));
  const choice = event.choices.find((c) => c.id === choiceId) || event.choices[0];

  const base: LateEraChoiceOutcome = {
    budgetDeltaK: 0,
    ovrDelta: 0,
    moraleDelta: 0,
    reputationDelta: 0,
    pressureDelta: 0,
    fanDelta: 0,
    boardTrustDelta: 0,
    rivalSurgeAdjust: null,
    choiceLabel: choice.label,
    summaryText: `${choice.label} confirmed.`,
  };

  switch (event.type) {
    case 'rival_surge_response':
      if (choice.id === 'counter_invest') {
        return {
          ...base,
          budgetDeltaK: -(choice.costK || Math.round(18000 * cMult)),
          ovrDelta: 1,
          moraleDelta: 4,
          rivalSurgeAdjust: 'countered',
          summaryText: `Counter-investment approved: squad strengthened (+1 OVR) and ${event.rivalClubName || 'rival'}'s surge blunted.`,
        };
      }
      if (choice.id === 'trust_academy') {
        return {
          ...base,
          moraleDelta: 6,
          reputationDelta: 2,
          boardTrustDelta: 5,
          summaryText: 'Board backed internal development and tactical continuity over reactionary spending.',
        };
      }
      return {
        ...base,
        fanDelta: Math.round((state.club.fanBase || 50000) * 0.04),
        pressureDelta: 10,
        moraleDelta: 3,
        summaryText: 'Home atmosphere electrified against the challenger; media expectations sharpened.',
      };

    case 'ownership_takeover_bid':
      if (choice.id === 'accept_bid') {
        const cashK = computeTakeoverCashInjectionK(state.club, cMult);
        return {
          ...base,
          budgetDeltaK: cashK,
          pressureDelta: 18,
          ownershipUpdate: 'billionaire',
          boardTrustDelta: -5,
          summaryText: `Consortium takeover completed: +${Math.round(cashK / 1000)}M capital injected under elevated board scrutiny.`,
        };
      }
      return {
        ...base,
        ownershipUpdate: 'fan_trust',
        moraleDelta: 8,
        reputationDelta: 3,
        fanDelta: Math.round((state.club.fanBase || 50000) * 0.05),
        boardTrustDelta: 8,
        summaryText: 'Outside bid declined. Supporter trust and club heritage strengthened.',
      };

    case 'stadium_refurbishment': {
      const fullCost = choice.costK || event.refurbCostK || computeStadiumRefurbCostK({
        stadium: state.club.stadium || 25000,
        tier: state.club.tier || 1,
        country,
        condition: state.stadiumCondition ?? 70,
      });
      if (choice.id === 'full_refurb') {
        return {
          ...base,
          budgetDeltaK: -fullCost,
          stadiumCondition: 100,
          lastStadiumRefurbYear: state.year,
          fanDelta: Math.round((state.club.fanBase || 50000) * 0.05),
          moraleDelta: 4,
          summaryText: 'Full stadium modernization completed. Condition restored to 100% with fresh hospitality lift.',
        };
      }
      if (choice.id === 'phased_patch') {
        return {
          ...base,
          budgetDeltaK: -fullCost,
          stadiumCondition: clamp((state.stadiumCondition ?? 70) + 18, 10, 100),
          summaryText: 'Targeted concourse and drainage repairs stabilized stadium condition.',
        };
      }
      return {
        ...base,
        fanDelta: -Math.round((state.club.fanBase || 50000) * 0.04),
        pressureDelta: 8,
        summaryText: 'Refurbishment deferred. Higher aging upkeep and crowd frustration remain active.',
      };
    }

    case 'naming_rights_renewal':
      if (choice.id === 'sign_naming') {
        const annualPayoutK = event.namingOfferAnnualK || Math.round(14000 * cMult);
        const partner = CORPORATE_NAMING_PARTNERS[Math.abs(event.year + (state.club.id || 0)) % CORPORATE_NAMING_PARTNERS.length];
        return {
          ...base,
          namingRightsUpdate: {
            partnerName: partner,
            annualPayoutK,
            yearsLeft: 4,
          },
          fanDelta: -Math.round((state.club.fanBase || 50000) * 0.03),
          summaryText: `Signed 4-year naming deal with ${partner} (+${Math.round(annualPayoutK / 1000 * 10) / 10}M/yr).`,
        };
      }
      return {
        ...base,
        fanDelta: Math.round((state.club.fanBase || 50000) * 0.06),
        moraleDelta: 4,
        reputationDelta: 2,
        summaryText: 'Historic stadium name preserved. Supporters applauded the cultural commitment.',
      };

    case 'golden_era_transition':
      if (choice.id === 'retool_youth') {
        const refundK = Math.max(150, Math.round((16000 * cMult) / 50) * 50);
        return {
          ...base,
          budgetDeltaK: refundK,
          ovrDelta: -1,
          boardTrustDelta: 10,
          pressureDelta: -8,
          summaryText: `Veterans phased out (+${Math.round(refundK / 1000)}M buffer, -1 OVR) to launch the next cycle cleanly.`,
        };
      }
      if (choice.id === 'buy_prime') {
        return {
          ...base,
          budgetDeltaK: -(choice.costK || Math.round(24000 * cMult)),
          ovrDelta: 1,
          moraleDelta: 6,
          summaryText: 'Prime reinforcements signed to keep the championship window wide open (+1 OVR).',
        };
      }
      return {
        ...base,
        moraleDelta: 4,
        pressureDelta: 6,
        summaryText: 'Veteran core kept together for one final title charge.',
      };

    case 'hegemony_fatigue':
      if (choice.id === 'freeze_tickets') {
        return {
          ...base,
          fanDelta: Math.round((state.club.fanBase || 50000) * 0.07),
          moraleDelta: 10,
          pressureDelta: -12,
          summaryText: 'Ticket prices frozen to re-energize the stands and relieve domestic hegemony pressure.',
        };
      }
      return {
        ...base,
        ovrDelta: 1,
        pressureDelta: 15,
        reputationDelta: 3,
        summaryText: 'Continental mandate issued: higher scrutiny, sharper edge (+1 OVR focus).',
      };

    case 'aging_core_cliff':
      if (choice.id === 'bridge_rebuild') {
        return {
          ...base,
          budgetDeltaK: -(choice.costK || Math.round(42000 * cMult)),
          ovrDelta: -1,
          moraleDelta: 4,
          boardTrustDelta: 6,
          refreshCoreSlot: true,
          summaryText: 'Bridge rebuild funded: aging core slot refreshed with minimal drop-off (-1 OVR).',
        };
      }
      if (choice.id === 'youth_reset') {
        const cashFreedK = Math.max(180, Math.round((18000 * cMult) / 50) * 50);
        return {
          ...base,
          budgetDeltaK: cashFreedK,
          ovrDelta: -2,
          pressureDelta: -10,
          boardTrustDelta: 8,
          refreshCoreSlot: true,
          summaryText: `Forced youth reset completed (+${Math.round(cashFreedK / 1000)}M saved, -2 OVR) to reboot the next era.`,
        };
      }
      return {
        ...base,
        moraleDelta: -10,
        pressureDelta: 14,
        summaryText: 'Veterans kept for one last dance — rising fatigue and board scrutiny ahead.',
      };

    case 'dressing_room_mutiny':
      if (choice.id === 'pay_loyalty_pool') {
        return {
          ...base,
          budgetDeltaK: -(choice.costK || Math.round(36000 * cMult)),
          moraleDelta: 10,
          pressureDelta: -4,
          summaryText: 'Heavy dressing-room bonus pool approved. Peace restored at steep cost.',
        };
      }
      if (choice.id === 'purge_egos') {
        return {
          ...base,
          ovrDelta: -2,
          moraleDelta: 6,
          boardTrustDelta: 10,
          reputationDelta: 4,
          refreshCoreSlot: true,
          summaryText: 'Disruptive veteran purged (-2 OVR). Culture stabilized and youth promoted into core.',
        };
      }
      return {
        ...base,
        moraleDelta: -16,
        pressureDelta: 18,
        summaryText: 'Board refused player demands — sharp morale drop and intense media backlash.',
      };

    case 'broadcast_market_correction':
      if (choice.id === 'absorb_hit') {
        return {
          ...base,
          budgetDeltaK: -(choice.costK || Math.round(48000 * cMult)),
          moraleDelta: 3,
          summaryText: 'Club reserves absorbed the broadcast correction; squad kept intact.',
        };
      }
      return {
        ...base,
        budgetDeltaK: Math.max(250, Math.round((28000 * cMult) / 50) * 50),
        ovrDelta: -2,
        boardTrustDelta: 8,
        refreshCoreSlot: true,
        summaryText: 'Major asset sold to comply with tighter broadcast revenues (-2 OVR, +cash buffer).',
      };
  }
}

/**
 * Compact view-model for the Dynasty Pulse card inside Overview/Finance.
 */
export function buildDynastyPulseSummary(params: {
  state: GameState;
  tier?: number;
}): DynastyPulseSummary {
  const { state } = params;
  const tier = params.tier ?? state.club.tier ?? 1;
  const streak = state.dynastyStreak ?? state.consecutiveTitles ?? 0;
  const yearsAtClub = state.yearsAtCurrentClub || Math.max(1, (state.year || 2026) - (state.startYear || 2026) + 1);
  const stadiumCondition = clamp(
    typeof state.stadiumCondition === 'number' && Number.isFinite(state.stadiumCondition) ? state.stadiumCondition : 100,
    10,
    100
  );
  const refurbCostK = computeStadiumRefurbCostK({
    stadium: state.club.stadium || 25000,
    tier,
    country: state.club.country,
    condition: stadiumCondition,
  });
  const upkeepSurchargePct = Math.round((getStadiumConditionUpkeepMultiplier(stadiumCondition) - 1) * 100);
  const attendanceDragPct = Math.round((1 - getStadiumConditionAttendanceMultiplier(stadiumCondition)) * 100);
  const dynastyWageInflationPct = computeDynastyWageInflationPct({
    tier,
    consecutiveTitles: state.consecutiveTitles || 0,
    squadOvr: state.club.baseOvr || 70,
    isReserve: Boolean(state.club.isReserve) || isReserveClub(state.club.name),
  });

  const activeSurge =
    state.rivalSurge &&
    state.rivalSurge.country === normalizeCountryCode(state.club.country || 'GER') &&
    state.rivalSurge.tier === tier
      ? state.rivalSurge
      : null;

  let stageLabel = 'Club Building';
  let stageTone: DynastyPulseSummary['stageTone'] = 'slate';
  if (streak >= 4) {
    stageLabel = 'Global Hegemony';
    stageTone = 'amber';
  } else if (streak >= 2) {
    stageLabel = 'Title Dynasty';
    stageTone = 'emerald';
  } else if (streak === 1) {
    stageLabel = 'Defending Champion';
    stageTone = 'sky';
  } else if (stadiumCondition < 72) {
    stageLabel = 'Arena Renewal Due';
    stageTone = 'rose';
  } else if (activeSurge) {
    stageLabel = 'Rival Challenge';
    stageTone = 'rose';
  }

  let headlineNote = 'Stadium, payroll, and rival balance are steady.';
  if (activeSurge) {
    headlineNote = `${activeSurge.clubName} (+${activeSurge.ovrBoost} OVR) surging for ${activeSurge.yearsRemaining} more season${activeSurge.yearsRemaining === 1 ? '' : 's'}.`;
  } else if (stadiumCondition < 75) {
    headlineNote = `Wear adds +${upkeepSurchargePct}% upkeep${attendanceDragPct > 0 ? ` and -${attendanceDragPct}% demand` : ''}.`;
  } else if (dynastyWageInflationPct > 0) {
    headlineNote = `Elite retention adds +${dynastyWageInflationPct}% wage inflation pressure.`;
  } else if (streak >= 2) {
    headlineNote = `${streak} straight domestic titles — challengers are circling.`;
  }

  const showPulse = Boolean(
    state.activeLateEraEvent ||
      activeSurge ||
      streak >= 1 ||
      stadiumCondition < 92 ||
      dynastyWageInflationPct > 0 ||
      yearsAtClub >= 3 ||
      (tier === 1 && (state.club.baseOvr || 70) >= 82)
  );

  return {
    showPulse,
    consecutiveTitles: streak,
    yearsAtClub,
    stageLabel,
    stageTone,
    stadiumCondition: Math.round(stadiumCondition),
    needsRefurb: stadiumCondition < 85,
    refurbCostK,
    upkeepSurchargePct,
    attendanceDragPct,
    dynastyWageInflationPct,
    activeSurge,
    headlineNote,
  };
}
