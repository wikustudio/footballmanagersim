import type { GameEvent, GameState, PressureMediaClipping, PressureScenario } from '../types';
import { formatMoney, getLeagueScaledVal } from '../data/gameConstants';
import { ensureClubCore } from './squadCoreEngine';
import { computeSquadProfileWageInflationPct, TRANSFER_TARGET_PROFILES } from './transferNeedsEngine';

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

/**
 * Scales mid-season operational event costs against both league tier and
 * actual club cash reserves so wealthy Tier 1 clubs face genuine trade-offs
 * rather than trivial flat auto-clicks.
 */
export function scaleDynamicEventCost(
  state: GameState,
  baseTier1K: number,
  budgetShare: number
): number {
  const tier = state.club.tier || 1;
  const country = state.club.country || 'GER';
  const tierFloor = getLeagueScaledVal(tier, baseTier1K, country);
  const cashReserve = Math.max(0, state.budget || 0);
  const reserveScaled = Math.round(cashReserve * budgetShare);
  // Cap maximum bite at 8x tier baseline so windfalls don't create absurd single-event bills
  const maxCap = Math.max(tierFloor, tierFloor * 8);
  return Math.max(tierFloor, Math.min(maxCap, Math.max(tierFloor, reserveScaled)));
}

export interface PressFlavorContext {
  clubName: string;
  coachName: string;
  managerName: string;
  leagueName: string;
  actualRank: number;
  expectedRank: number;
  ptsGap: number;
  scenario: PressureScenario;
  pressureScore: number;
  state: GameState;
}

const TACTIC_CRITICISM: Record<string, string[]> = {
  'Park the Bus': [
    'Matchgoers boo passive low-block stalemate — "Where is the ambition?"',
    'TV pundits slam sub-35% possession display after toothless attacking show.',
    'Local column: "Hard to beat is fine in survival fights, not with this wage bill."',
  ],
  Gegenpressing: [
    'Fitness analysts warn relentless pressing legs are fading after minute 60.',
    'Heavy sprint loads spark fresh injury whispers around the training ground.',
    'Rival coach mocks chaotic press: "Leave space behind them and they fold."',
  ],
  'Tiki-Taka': [
    'Sterile possession alarms: hundreds of passes, barely a clear shot on target.',
    'Supporters groan as sideways build-up invites counter-attack heartbreak.',
    'Pundit debate: "Beautiful triangles, zero killer instinct in the box."',
  ],
  'Direct Counter': [
    'Critics accuse the setup of bypassing midfield entirely when chasing games.',
    'Transition reliance stalls when opponents sit deep and deny space in behind.',
    'Supporter forum split: pragmatic steel or overly reactive football?',
  ],
  'Total Football': [
    'Fluid rotations look exposed when turnovers catch defenders out of position.',
    'Ambitious blueprint praised on paper, but chemistry looks frayed under stress.',
    'Tactical review: "Brilliant highs, glaring defensive rest-defense gaps."',
  ],
};

const OUTLET_NAMES = [
  'Matchday Chronicle',
  'The Football Analyst',
  'Terrace Wire',
  'Evening Kickoff',
  'National Sports Daily',
  'Boardroom Watch',
  'Fan Radio Live',
  'Touchline Review',
  'Capital Gazette',
  'Midweek Ledger',
  'Press Box Weekly',
  'Final Whistle',
];

/**
 * Generates contextual, rotating press clippings reflecting active tactic,
 * named Club Core Trio icons, payroll/target spending, stadium wear, and rival surges.
 * Keeps headlines concise and authentic across all career stages.
 */
export function buildDynamicPressClippings(ctx: PressFlavorContext): PressureMediaClipping[] {
  const { state, clubName, coachName, managerName, actualRank, ptsGap, scenario } = ctx;
  const seed = hashStr(`${clubName}:${state.year}:${actualRank}:${scenario}:${state.tactic}`);
  const core = ensureClubCore(state.clubCore, state.club, state.year);
  const star = core[seed % core.length];
  const profileWagePct = computeSquadProfileWageInflationPct(state.squadProfileBonus);
  const activeTarget = state.transferTargetProfile
    ? TRANSFER_TARGET_PROFILES[state.transferTargetProfile]?.shortLabel
    : null;
  const clippings: PressureMediaClipping[] = [];

  // 1. Tactical flavor clipping (always dynamic to active tactic)
  const tacticLines = TACTIC_CRITICISM[state.tactic] || TACTIC_CRITICISM['Total Football'];
  if (scenario !== 'none' || ctx.pressureScore >= 32) {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 1),
      headline: pick(tacticLines, seed),
      tone: scenario === 'title_collapse' || scenario === 'relegation_spiral' ? 'alarm' : 'critical',
    });
  } else {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 1),
      headline: `${clubName}'s ${state.tactic} looks sharp — ${star.name} thriving in a settled spine.`,
      tone: 'supportive',
    });
  }

  // 2. Named Core Trio / Dressing-room angle
  if (star.age >= 31 && (state.club.tier === 1 || ctx.pressureScore >= 35)) {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 3),
      headline: `Age question: Can ${star.name} (${star.age}y) still carry ${clubName} through congested fixtures?`,
      tone: ctx.pressureScore >= 55 ? 'critical' : 'critical',
    });
  } else if (scenario === 'title_collapse') {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 3),
      headline: `Sources say ${star.name} and senior leaders held clear-the-air talks after #${actualRank} slide (-${ptsGap} pts).`,
      tone: 'alarm',
    });
  } else if (scenario === 'relegation_spiral') {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 3),
      headline: `Fan radio calls for ${star.name} to drag ${clubName} out of #${actualRank} drop-zone panic.`,
      tone: 'alarm',
    });
  } else {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 3),
      headline: `${coachName} backs ${star.name} as the club's benchmark inside ${ctx.leagueName}.`,
      tone: 'supportive',
    });
  }

  // 3. Context bonus clipping: payroll/target spend OR rival surge OR stadium wear OR hegemony
  if (profileWagePct >= 4.0 && activeTarget) {
    clippings.push({
      outlet: 'Financial Pitch',
      headline: `Wage scrutiny: ${clubName}'s +${profileWagePct}% scarce-profile payroll (${activeTarget}) leaves zero margin for failure.`,
      tone: ctx.pressureScore >= 45 ? 'critical' : 'supportive',
    });
  } else if (state.rivalSurge && state.rivalSurge.yearsRemaining > 0) {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 5),
      headline: `${state.rivalSurge.clubName}'s ${state.rivalSurge.label} forces ${managerName} to answer fast.`,
      tone: 'critical',
    });
  } else if (typeof state.stadiumCondition === 'number' && state.stadiumCondition < 72) {
    clippings.push({
      outlet: 'Terrace Wire',
      headline: `Aging concourses (${Math.round(state.stadiumCondition)}%) add fuel to supporter grumbles around matchday value.`,
      tone: 'critical',
    });
  } else if ((state.consecutiveTitles || 0) >= 3 && ctx.actualRank === 1) {
    clippings.push({
      outlet: pick(OUTLET_NAMES, seed + 7),
      headline: `Target on their back: Every ${ctx.leagueName} rival treats facing ${clubName} like a cup final.`,
      tone: 'supportive',
    });
  }

  return clippings.slice(0, 3);
}

/**
 * Generates dynamic, varied mid-season events tied to named Core Trio players,
 * active tactics, media heat, wage/SCR spending, and academy cycles.
 * Returns null ~25% of the time so callers can blend smoothly with classic events.
 */
export function pickDynamicMidSeasonEvent(
  state: GameState,
  roll01: number = Math.random(),
  avoidType?: string
): GameEvent | null {
  const tier = state.club.tier || 1;
  const country = state.club.country || 'GER';
  const core = ensureClubCore(state.clubCore, state.club, state.year);
  const seed = hashStr(`${state.club.name}:${state.year}:${state.tactic}:mid`);
  const star = core[seed % core.length];
  const rawRival: unknown = state.currentRival;
  const rivalName =
    typeof rawRival === 'string'
      ? (rawRival.trim() || 'your closest rival')
      : (rawRival && typeof rawRival === 'object' && 'name' in rawRival && typeof (rawRival as { name?: unknown }).name === 'string'
        ? ((rawRival as { name: string }).name.trim() || 'your closest rival')
        : 'your closest rival');
  const heat = state.mediaPressure ?? 18;
  const profileWagePct = computeSquadProfileWageInflationPct(state.squadProfileBonus);
  const pool: GameEvent[] = [];

  // 1. Named Core Trio candid press interview
  pool.push({
    id: `dyn_core_int_${state.year}_${seed % 999}`,
    type: 'core_icon_interview',
    title: { en: `${star.name} Press Bombshell`, de: `${star.name} Press Bombshell` },
    desc: {
      en: `During an international break chat, ${star.name} (${star.age}y, ${star.pos}) challenged the club's ambition and hinted at watching the summer market closely.`,
      de: `During an international break chat, ${star.name} (${star.age}y, ${star.pos}) challenged the club's ambition and hinted at watching the summer market closely.`,
    },
    opt1: {
      title: { en: 'Publicly Back Their Ambition', de: 'Publicly Back Their Ambition' },
      goodPct: 65,
      goodTxt: { en: 'Unified message (+5 Morale, -6 Heat)', de: 'Unified message (+5 Morale, -6 Heat)' },
      badPct: 35,
      badTxt: { en: 'Seen as pandering (+8 Heat, -2 Morale)', de: 'Seen as pandering (+8 Heat, -2 Morale)' },
    },
    opt2: {
      title: { en: 'Discipline Behind Closed Doors', de: 'Discipline Behind Closed Doors' },
      goodPct: 60,
      goodTxt: { en: 'Respect earned (+1 OVR focus, -4 Heat)', de: 'Respect earned (+1 OVR focus, -4 Heat)' },
      badPct: 40,
      badTxt: { en: 'Rift leaks to press (-7 Morale)', de: 'Rift leaks to press (-7 Morale)' },
    },
    extraData: {
      opt1Good: { morale: 5 },
      opt1Bad: { morale: -2 },
      opt2Good: { ovr: 1 },
      opt2Bad: { morale: -7 },
    },
    isForced: false,
  });

  // 2. High-intensity pressing/tempo medical warning
  if (state.tacticalPressing === 'high' || state.tacticalTempo === 'aggressive') {
    const recoveryCost = getLeagueScaledVal(tier, 2200, country);
    pool.push({
      id: `dyn_load_alert_${state.year}_${seed % 999}`,
      type: 'medical_load_alert',
      title: { en: 'GPS Red-Zone Fatigue Warning', de: 'GPS Red-Zone Fatigue Warning' },
      desc: {
        en: `Your aggressive ${state.tactic} tempo has pushed sprint loads into the red zone — ${star.name} and three starters are flagged for soft-tissue risk.`,
        de: `Your aggressive ${state.tactic} tempo has pushed sprint loads into the red zone — ${star.name} and three starters are flagged for soft-tissue risk.`,
      },
      opt1: {
        title: { en: 'Fund Specialist Recovery Week', de: 'Fund Specialist Recovery Week' },
        goodPct: 100,
        goodTxt: { en: `Legs restored (+4 Morale, -${formatMoney(recoveryCost, country)})`, de: `Legs restored (+4 Morale, -${formatMoney(recoveryCost, country)})` },
      },
      opt2: {
        title: { en: 'Push Through the Fixture Run', de: 'Push Through the Fixture Run' },
        goodPct: 50,
        goodTxt: { en: 'Rhythm maintained (+1 OVR)', de: 'Rhythm maintained (+1 OVR)' },
        badPct: 50,
        badTxt: { en: 'Hamstring wave (-1 OVR, -4 Morale)', de: 'Hamstring wave (-1 OVR, -4 Morale)' },
      },
      cost: recoveryCost,
      extraData: {
        opt1Cost: recoveryCost,
        opt1Good: { morale: 4 },
        opt2Good: { ovr: 1 },
        opt2Bad: { ovr: -1, morale: -4 },
      },
      isForced: false,
    });
  }

  // 3. Dressing-room leak to press (under media heat or fragile morale)
  if (heat >= 40 || (state.club.morale ?? 80) < 68) {
    const prFee = scaleDynamicEventCost(state, 1900, 0.032);
    pool.push({
      id: `dyn_leak_${state.year}_${seed % 999}`,
      type: 'media_leak_mole',
      title: { en: 'Dressing-Room Lineup Leak', de: 'Dressing-Room Lineup Leak' },
      desc: {
        en: `Tactical memos and training frustrations reached tabloids hours before kickoff against ${rivalName}. Reporters smell blood in the water.`,
        de: `Tactical memos and training frustrations reached tabloids hours before kickoff against ${rivalName}. Reporters smell blood in the water.`,
      },
      opt1: {
        title: { en: 'Launch Internal Audit & Media Blackout', de: 'Launch Internal Audit & Media Blackout' },
        goodPct: 100,
        goodTxt: { en: `Leak plugged (-${formatMoney(prFee, country)}, +3 Morale)`, de: `Leak plugged (-${formatMoney(prFee, country)}, +3 Morale)` },
      },
      opt2: {
        title: { en: 'Laugh It Off at the Presser', de: 'Laugh It Off at the Presser' },
        goodPct: 45,
        goodTxt: { en: 'Journalists disarmed (+4 Morale)', de: 'Journalists disarmed (+4 Morale)' },
        badPct: 55,
        badTxt: { en: 'Story spirals (-6 Morale, -500 Fans)', de: 'Story spirals (-6 Morale, -500 Fans)' },
      },
      cost: prFee,
      extraData: {
        opt1Cost: prFee,
        opt1Good: { morale: 3 },
        opt2Good: { morale: 4 },
        opt2Bad: { morale: -6, fans: -500 },
      },
      isForced: false,
    });
  }

  // 4. Financial / SCR wage-pressure audit
  if (profileWagePct >= 3.0 || (tier === 1 && (state.club.baseOvr || 70) >= 84)) {
    const penaltyK = scaleDynamicEventCost(state, 4200, 0.065);
    pool.push({
      id: `dyn_scr_audit_${state.year}_${seed % 999}`,
      type: 'scr_audit_warning',
      title: { en: 'Mid-Year Payroll Audit Notice', de: 'Mid-Year Payroll Audit Notice' },
      desc: {
        en: `Financial regulators flagged rapid wage commitments${profileWagePct > 0 ? ` (+${profileWagePct}% scarce-profile payroll)` : ''} ahead of the second-half window.`,
        de: `Financial regulators flagged rapid wage commitments ahead of the second-half window.`,
      },
      opt1: {
        title: { en: 'Trim Fringe Bonuses Now', de: 'Trim Fringe Bonuses Now' },
        goodPct: 100,
        goodTxt: { en: 'Regulators satisfied (-4 Morale)', de: 'Regulators satisfied (-4 Morale)' },
      },
      opt2: {
        title: { en: 'Contest Accounting Valuation', de: 'Contest Accounting Valuation' },
        goodPct: 55,
        goodTxt: { en: 'Clean waiver granted (+4 Morale)', de: 'Clean waiver granted (+4 Morale)' },
        badPct: 45,
        badTxt: { en: `Compliance fine (-${formatMoney(penaltyK, country)})`, de: `Compliance fine (-${formatMoney(penaltyK, country)})` },
      },
      extraData: {
        opt1Good: { morale: -4 },
        opt2Good: { morale: 4 },
        opt2Bad: { budget: -penaltyK },
      },
      isForced: false,
    });
  }

  // 5. Rival poaching whisper on a Club Core icon
  const cashBonus = getLeagueScaledVal(tier, 3600, country);
  pool.push({
    id: `dyn_whisper_${state.year}_${seed % 999}`,
    type: 'rival_poaching_whisper',
    title: { en: `Transfer Whisper: ${star.name}`, de: `Transfer Whisper: ${star.name}` },
    desc: {
      en: `Agents linked ${star.name} with a shock move to ${rivalName} during the mid-season press cycle. Fans demand clarity before the deadline.`,
      de: `Agents linked ${star.name} with a shock move to ${rivalName} during the mid-season press cycle. Fans demand clarity before the deadline.`,
    },
    opt1: {
      title: { en: 'Declare Them "Not For Sale"', de: 'Declare Them "Not For Sale"' },
      goodPct: 70,
      goodTxt: { en: 'Fans ecstatic (+5 Morale, +800 Fans)', de: 'Fans ecstatic (+5 Morale, +800 Fans)' },
      badPct: 30,
      badTxt: { en: 'Player sulks (-5 Morale)', de: 'Player sulks (-5 Morale)' },
    },
    opt2: {
      title: { en: 'Stay Coy & Invite Bids', de: 'Stay Coy & Invite Bids' },
      goodPct: 100,
      goodTxt: { en: `Commercial buzz (+${formatMoney(cashBonus, country)}, -3 Morale)`, de: `Commercial buzz (+${formatMoney(cashBonus, country)}, -3 Morale)` },
    },
    extraData: {
      opt1Good: { morale: 5, fans: 800 },
      opt1Bad: { morale: -5 },
      opt2Good: { budget: cashBonus, morale: -3 },
    },
    isForced: false,
  });

  // 6. Dynasty target on your back
  if ((state.consecutiveTitles || 0) >= 2 && tier === 1) {
    const bonusK = getLeagueScaledVal(tier, 5000, country);
    pool.push({
      id: `dyn_target_back_${state.year}_${seed % 999}`,
      type: 'dynasty_target_back',
      title: { en: 'Global Spotlight Tour Offer', de: 'Global Spotlight Tour Offer' },
      desc: {
        en: `Reigning champions draw massive ratings. Broadcasters offer a lucrative mid-season media showcase while rivals plot to topple your streak.`,
        de: `Reigning champions draw massive ratings. Broadcasters offer a lucrative mid-season media showcase while rivals plot to topple your streak.`,
      },
      opt1: {
        title: { en: 'Take the Broadcast Check', de: 'Take the Broadcast Check' },
        goodPct: 100,
        goodTxt: { en: `+${formatMoney(bonusK, country)} · Slight distraction (-2 Morale)`, de: `+${formatMoney(bonusK, country)} · Slight distraction (-2 Morale)` },
      },
      opt2: {
        title: { en: 'Bunker Down for Title Push', de: 'Bunker Down for Title Push' },
        goodPct: 100,
        goodTxt: { en: 'Laser focus (+1 OVR, +4 Morale)', de: 'Laser focus (+1 OVR, +4 Morale)' },
      },
      extraData: {
        opt1Good: { budget: bonusK, morale: -2 },
        opt2Good: { ovr: 1, morale: 4 },
      },
      isForced: false,
    });
  }

  // 7. Academy hype cycle
  if (state.academyIntakeCycle === 'promising_class' || state.academyIntakeCycle === 'golden_generation') {
    pool.push({
      id: `dyn_academy_buzz_${state.year}_${seed % 999}`,
      type: 'academy_wonderkid_buzz',
      title: { en: 'Wonderkid Press Frenzy', de: 'Wonderkid Press Frenzy' },
      desc: {
        en: `Scouts and journalists flocked to your youth pitches to watch this year's ${state.academyIntakeCycle === 'golden_generation' ? 'Golden Generation' : 'Promising Class'}.`,
        de: `Scouts and journalists flocked to your youth pitches.`,
      },
      opt1: {
        title: { en: 'Fast-Track to Senior Training', de: 'Fast-Track to Senior Training' },
        goodPct: 65,
        goodTxt: { en: 'Spark of energy (+1 OVR, +4 Morale)', de: 'Spark of energy (+1 OVR, +4 Morale)' },
        badPct: 35,
        badTxt: { en: 'Too much hype too soon (-3 Morale)', de: 'Too much hype too soon (-3 Morale)' },
      },
      opt2: {
        title: { en: 'Shield From Microphones', de: 'Shield From Microphones' },
        goodPct: 100,
        goodTxt: { en: 'Healthy growth (+5 Morale, +600 Fans)', de: 'Healthy growth (+5 Morale, +600 Fans)' },
      },
      extraData: {
        opt1Good: { ovr: 1, morale: 4 },
        opt1Bad: { morale: -3 },
        opt2Good: { morale: 5, fans: 600 },
      },
      isForced: false,
    });
  }

  // 8. Captain's players-only rally dinner
  if ((state.club.morale ?? 80) < 88 || heat >= 28) {
    const dinnerCost = scaleDynamicEventCost(state, 900, 0.016);
    pool.push({
      id: `dyn_captain_rally_${state.year}_${seed % 999}`,
      type: 'captain_speech_rally',
      title: { en: `${star.name}'s Locker-Room Rally`, de: `${star.name}'s Locker-Room Rally` },
      desc: {
        en: `${star.name} wants to host a private team dinner to clear the air before the decisive stretch against ${rivalName}.`,
        de: `${star.name} wants to host a private team dinner to clear the air before the decisive stretch against ${rivalName}.`,
      },
      opt1: {
        title: { en: 'Quietly Sponsor the Dinner', de: 'Quietly Sponsor the Dinner' },
        goodPct: 100,
        goodTxt: { en: `Unity restored (+7 Morale, -${formatMoney(dinnerCost, country)})`, de: `Unity restored (+7 Morale, -${formatMoney(dinnerCost, country)})` },
      },
      opt2: {
        title: { en: 'Skip Dinner & Double Training', de: 'Skip Dinner & Double Training' },
        goodPct: 55,
        goodTxt: { en: 'Edge sharpened (+1 OVR)', de: 'Edge sharpened (+1 OVR)' },
        badPct: 45,
        badTxt: { en: 'Grumbling grows (-4 Morale)', de: 'Grumbling grows (-4 Morale)' },
      },
      cost: dinnerCost,
      extraData: {
        opt1Cost: dinnerCost,
        opt1Good: { morale: 7 },
        opt2Good: { ovr: 1 },
        opt2Bad: { morale: -4 },
      },
      isForced: false,
    });
  }

  // 9. Veteran testimonial request
  const vetPlayer = core.find((p) => p.age >= 30) || star;
  if (vetPlayer.age >= 29) {
    const gateCash = getLeagueScaledVal(tier, 3100, country);
    pool.push({
      id: `dyn_testimonial_${state.year}_${seed % 999}`,
      type: 'veteran_testimonial_request',
      title: { en: `${vetPlayer.name} Testimonial Pitch`, de: `${vetPlayer.name} Testimonial Pitch` },
      desc: {
        en: `Representatives for ${vetPlayer.name} (${vetPlayer.age}y) proposed a celebratory mid-season exhibition night to honour their loyalty.`,
        de: `Representatives for ${vetPlayer.name} (${vetPlayer.age}y) proposed a celebratory mid-season exhibition night.`,
      },
      opt1: {
        title: { en: 'Approve the Testimonial Night', de: 'Approve the Testimonial Night' },
        goodPct: 100,
        goodTxt: { en: `+${formatMoney(gateCash, country)}, +1,000 Fans (-1 OVR fatigue)`, de: `+${formatMoney(gateCash, country)}, +1,000 Fans (-1 OVR fatigue)` },
      },
      opt2: {
        title: { en: 'Defer Until After the Season', de: 'Defer Until After the Season' },
        goodPct: 75,
        goodTxt: { en: 'Players respect focus (+3 Morale)', de: 'Players respect focus (+3 Morale)' },
        badPct: 25,
        badTxt: { en: 'Veteran feels snubbed (-4 Morale)', de: 'Veteran feels snubbed (-4 Morale)' },
      },
      extraData: {
        opt1Good: { budget: gateCash, fans: 1000, ovr: -1 },
        opt2Good: { morale: 3 },
        opt2Bad: { morale: -4 },
      },
      isForced: false,
    });
  }

  // 10. Dressing-room clique friction
  pool.push({
    id: `dyn_clique_${state.year}_${seed % 999}`,
    type: 'dressing_room_clique',
    title: { en: 'Veterans vs. Young Guns Split', de: 'Veterans vs. Young Guns Split' },
    desc: {
      en: `A quiet divide opened in the canteen: senior players feel undervalued while younger signings demand immediate starts.`,
      de: `A quiet divide opened in the canteen between senior leaders and younger signings.`,
    },
    opt1: {
      title: { en: 'Back the Senior Spine', de: 'Back the Senior Spine' },
      goodPct: 60,
      goodTxt: { en: 'Experience steadies results (+4 Morale)', de: 'Experience steadies results (+4 Morale)' },
      badPct: 40,
      badTxt: { en: 'Youngsters disengage (-3 Morale)', de: 'Youngsters disengage (-3 Morale)' },
    },
    opt2: {
      title: { en: 'Promise Merit-Based Minutes', de: 'Promise Merit-Based Minutes' },
      goodPct: 65,
      goodTxt: { en: 'Training tempo surges (+1 OVR)', de: 'Training tempo surges (+1 OVR)' },
      badPct: 35,
      badTxt: { en: 'Seniors bristle (-5 Morale)', de: 'Seniors bristle (-5 Morale)' },
    },
    extraData: {
      opt1Good: { morale: 4 },
      opt1Bad: { morale: -3 },
      opt2Good: { ovr: 1 },
      opt2Bad: { morale: -5 },
    },
    isForced: false,
  });

  // 11. Set-piece specialist contract pitch
  const specialistCost = scaleDynamicEventCost(state, 1750, 0.03);
  pool.push({
    id: `dyn_set_piece_${state.year}_${seed % 999}`,
    type: 'set_piece_specialist_pitch',
    title: { en: 'Set-Piece Guru Offers Services', de: 'Set-Piece Guru Offers Services' },
    desc: {
      en: `A renowned dead-ball analyst left a rival staff and offers a six-month sprint to overhaul corners and free-kick routines.`,
      de: `A renowned dead-ball analyst offers a six-month sprint to overhaul corners and free-kick routines.`,
    },
    opt1: {
      title: { en: 'Hire for the Run-In', de: 'Hire for the Run-In' },
      goodPct: 100,
      goodTxt: { en: `Marginal gains (+1 OVR, -${formatMoney(specialistCost, country)})`, de: `Marginal gains (+1 OVR, -${formatMoney(specialistCost, country)})` },
    },
    opt2: {
      title: { en: 'Trust Existing Staff', de: 'Trust Existing Staff' },
      goodPct: 100,
      goodTxt: { en: 'Staff harmony kept (+2 Morale)', de: 'Staff harmony kept (+2 Morale)' },
    },
    cost: specialistCost,
    extraData: {
      opt1Cost: specialistCost,
      opt1Good: { ovr: 1 },
      opt2Good: { morale: 2 },
    },
    isForced: false,
  });

  // 12. Tactical video-session pushback
  pool.push({
    id: `dyn_video_revolt_${state.year}_${seed % 999}`,
    type: 'tactical_video_revolt',
    title: { en: 'Video-Session Fatigue', de: 'Video-Session Fatigue' },
    desc: {
      en: `After three marathon analysis meetings on ${state.tactic}, attackers complain the squad is over-coached and losing spontaneity.`,
      de: `After marathon analysis meetings on ${state.tactic}, attackers complain the squad is over-coached.`,
    },
    opt1: {
      title: { en: 'Loosen the Tactical Leash', de: 'Loosen the Tactical Leash' },
      goodPct: 60,
      goodTxt: { en: 'Freedom sparks flair (+1 OVR, +3 Morale)', de: 'Freedom sparks flair (+1 OVR, +3 Morale)' },
      badPct: 40,
      badTxt: { en: 'Shape unravels (-1 OVR)', de: 'Shape unravels (-1 OVR)' },
    },
    opt2: {
      title: { en: 'Hold the Line on Discipline', de: 'Hold the Line on Discipline' },
      goodPct: 70,
      goodTxt: { en: 'Defensive grit holds (+2 Morale)', de: 'Defensive grit holds (+2 Morale)' },
      badPct: 30,
      badTxt: { en: 'Eyes roll in meetings (-4 Morale)', de: 'Eyes roll in meetings (-4 Morale)' },
    },
    extraData: {
      opt1Good: { ovr: 1, morale: 3 },
      opt1Bad: { ovr: -1 },
      opt2Good: { morale: 2 },
      opt2Bad: { morale: -4 },
    },
    isForced: false,
  });

  // 13. Goalkeeper confidence wobble
  const gkCoachCost = scaleDynamicEventCost(state, 1400, 0.025);
  pool.push({
    id: `dyn_gk_dip_${state.year}_${seed % 999}`,
    type: 'goalkeeper_form_dip',
    title: { en: 'No. 1 Keeper Confidence Crisis', de: 'No. 1 Keeper Confidence Crisis' },
    desc: {
      en: `Two soft goals put your starting goalkeeper under the microscope. Supporters are nervously chanting for the backup.`,
      de: `Two soft goals put your starting goalkeeper under the microscope.`,
    },
    opt1: {
      title: { en: 'Bring in a Mental Skills Specialist', de: 'Bring in a Mental Skills Specialist' },
      goodPct: 100,
      goodTxt: { en: `Composure rebuilt (+4 Morale, -${formatMoney(gkCoachCost, country)})`, de: `Composure rebuilt (+4 Morale, -${formatMoney(gkCoachCost, country)})` },
    },
    opt2: {
      title: { en: 'Back the Backup for a Month', de: 'Back the Backup for a Month' },
      goodPct: 55,
      goodTxt: { en: 'Fresh competition lifts both (+1 OVR)', de: 'Fresh competition lifts both (+1 OVR)' },
      badPct: 45,
      badTxt: { en: 'Both keepers rattled (-1 OVR, -3 Morale)', de: 'Both keepers rattled (-1 OVR, -3 Morale)' },
    },
    cost: gkCoachCost,
    extraData: {
      opt1Cost: gkCoachCost,
      opt1Good: { morale: 4 },
      opt2Good: { ovr: 1 },
      opt2Bad: { ovr: -1, morale: -3 },
    },
    isForced: false,
  });

  // 14. Viral TV pundit feud
  if (heat >= 25 || tier <= 2) {
    pool.push({
      id: `dyn_pundit_feud_${state.year}_${seed % 999}`,
      type: 'pundit_feud_viral',
      title: { en: 'TV Pundit Calls Out Your Project', de: 'TV Pundit Calls Out Your Project' },
      desc: {
        en: `A loud former international ripped your ${state.tactic} plan on prime-time TV, claiming the club lacks a real identity.`,
        de: `A loud former international ripped your ${state.tactic} plan on prime-time TV.`,
      },
      opt1: {
        title: { en: 'Fire Back With Sharp Soundbite', de: 'Fire Back With Sharp Soundbite' },
        goodPct: 55,
        goodTxt: { en: 'Fans love the fight (+1,200 Fans, +4 Morale)', de: 'Fans love the fight (+1,200 Fans, +4 Morale)' },
        badPct: 45,
        badTxt: { en: 'Meme cycle backfires (-5 Morale)', de: 'Meme cycle backfires (-5 Morale)' },
      },
      opt2: {
        title: { en: 'Respond With Silence', de: 'Respond With Silence' },
        goodPct: 100,
        goodTxt: { en: 'Media storm cools (+2 Morale)', de: 'Media storm cools (+2 Morale)' },
      },
      extraData: {
        opt1Good: { fans: 1200, morale: 4 },
        opt1Bad: { morale: -5 },
        opt2Good: { morale: 2 },
      },
      isForced: false,
    });
  }

  // 15. Ultras tifo / banner appeal
  const fineCost = getLeagueScaledVal(tier, 1200, country);
  pool.push({
    id: `dyn_tifo_appeal_${state.year}_${seed % 999}`,
    type: 'ultras_tifo_ban_appeal',
    title: { en: 'Supporter Display Ban Before Derby', de: 'Supporter Display Ban Before Derby' },
    desc: {
      en: `League officials banned the main stand's choreo banner ahead of facing ${rivalName}. Fan groups ask the club to step in.`,
      de: `League officials banned the main stand's choreo banner ahead of facing ${rivalName}.`,
    },
    opt1: {
      title: { en: 'Pay Legal Appeal & Back the Fans', de: 'Pay Legal Appeal & Back the Fans' },
      goodPct: 100,
      goodTxt: { en: `+1,400 Fans, +5 Morale (-${formatMoney(fineCost, country)})`, de: `+1,400 Fans, +5 Morale (-${formatMoney(fineCost, country)})` },
    },
    opt2: {
      title: { en: 'Accept League Ruling Quietly', de: 'Accept League Ruling Quietly' },
      goodPct: 100,
      goodTxt: { en: 'Clean board image (-700 Fans, -2 Morale)', de: 'Clean board image (-700 Fans, -2 Morale)' },
    },
    cost: fineCost,
    extraData: {
      opt1Cost: fineCost,
      opt1Good: { fans: 1400, morale: 5 },
      opt2Good: { fans: -700, morale: -2 },
    },
    isForced: false,
  });

  // 16. Ex-staffer podcast expose
  const legalFee = getLeagueScaledVal(tier, 2100, country);
  pool.push({
    id: `dyn_podcast_${state.year}_${seed % 999}`,
    type: 'podcast_expose',
    title: { en: 'Ex-Coach Podcast Teaser Drops', de: 'Ex-Coach Podcast Teaser Drops' },
    desc: {
      en: `A viral clip shows a former analyst promising "unfiltered truths" about your dressing room before Sunday's fixture.`,
      de: `A viral clip shows a former analyst promising "unfiltered truths" about your dressing room.`,
    },
    opt1: {
      title: { en: 'Send Legal Cease-and-Desist', de: 'Send Legal Cease-and-Desist' },
      goodPct: 75,
      goodTxt: { en: `Episode pulled (-${formatMoney(legalFee, country)}, +3 Morale)`, de: `Episode pulled (-${formatMoney(legalFee, country)}, +3 Morale)` },
      badPct: 25,
      badTxt: { en: `Streisand effect (-${formatMoney(legalFee, country)}, -4 Morale)`, de: `Streisand effect (-${formatMoney(legalFee, country)}, -4 Morale)` },
    },
    opt2: {
      title: { en: 'Ignore the Noise Entirely', de: 'Ignore the Noise Entirely' },
      goodPct: 60,
      goodTxt: { en: 'Story fades in 48 hours (+2 Morale)', de: 'Story fades in 48 hours (+2 Morale)' },
      badPct: 40,
      badTxt: { en: 'Distracts squad (-4 Morale, -400 Fans)', de: 'Distracts squad (-4 Morale, -400 Fans)' },
    },
    cost: legalFee,
    extraData: {
      opt1Cost: legalFee,
      opt1Good: { morale: 3 },
      opt1Bad: { morale: -4 },
      opt2Good: { morale: 2 },
      opt2Bad: { morale: -4, fans: -400 },
    },
    isForced: false,
  });

  // 17. Regional sponsor bidding war
  const bidCash = getLeagueScaledVal(tier, 3300, country);
  pool.push({
    id: `dyn_sponsor_bid_${state.year}_${seed % 999}`,
    type: 'regional_sponsor_bidding',
    title: { en: 'Mid-Season Sleeve Sponsor War', de: 'Mid-Season Sleeve Sponsor War' },
    desc: {
      en: `Two ambitious brands want the open kit sleeve right now: a flashy energy-drink startup or a steady local manufacturer.`,
      de: `Two ambitious brands want the open kit sleeve right now.`,
    },
    opt1: {
      title: { en: 'Take Higher-Risk Energy Startup', de: 'Take Higher-Risk Energy Startup' },
      goodPct: 65,
      goodTxt: { en: `Big upside (+${formatMoney(Math.round(bidCash * 1.45), country)})`, de: `Big upside (+${formatMoney(Math.round(bidCash * 1.45), country)})` },
      badPct: 35,
      badTxt: { en: 'Fan backlash (-900 Fans, -3 Morale)', de: 'Fan backlash (-900 Fans, -3 Morale)' },
    },
    opt2: {
      title: { en: 'Sign Reliable Local Partner', de: 'Sign Reliable Local Partner' },
      goodPct: 100,
      goodTxt: { en: `+${formatMoney(bidCash, country)}, +400 Fans`, de: `+${formatMoney(bidCash, country)}, +400 Fans` },
    },
    extraData: {
      opt1Good: { budget: Math.round(bidCash * 1.45) },
      opt1Bad: { fans: -900, morale: -3 },
      opt2Good: { budget: bidCash, fans: 400 },
    },
    isForced: false,
  });

  // 18. Pitch drainage / turf crisis
  if ((state.stadiumCondition ?? 80) < 88 || tier >= 2) {
    const turfCost = getLeagueScaledVal(tier, 2000, country);
    pool.push({
      id: `dyn_turf_crisis_${state.year}_${seed % 999}`,
      type: 'stadium_pitch_drainage',
      title: { en: 'Waterlogged Pitch Emergency', de: 'Waterlogged Pitch Emergency' },
      desc: {
        en: `Relentless rain overwhelmed drainage pipes at your home ground. Groundskeepers warn the surface won't hold up for ${state.tactic}.`,
        de: `Relentless rain overwhelmed drainage pipes at your home ground.`,
      },
      opt1: {
        title: { en: 'Relay Hybrid Turf Immediately', de: 'Relay Hybrid Turf Immediately' },
        goodPct: 100,
        goodTxt: { en: `Carpet surface (+1 OVR, -${formatMoney(turfCost, country)})`, de: `Carpet surface (+1 OVR, -${formatMoney(turfCost, country)})` },
      },
      opt2: {
        title: { en: 'Patch It With Sand & Grit', de: 'Patch It With Sand & Grit' },
        goodPct: 50,
        goodTxt: { en: 'Ugly battles suit you (+2 Morale)', de: 'Ugly battles suit you (+2 Morale)' },
        badPct: 50,
        badTxt: { en: 'Bobbles hurt rhythm (-1 OVR)', de: 'Bobbles hurt rhythm (-1 OVR)' },
      },
      cost: turfCost,
      extraData: {
        opt1Cost: turfCost,
        opt1Good: { ovr: 1 },
        opt2Good: { morale: 2 },
        opt2Bad: { ovr: -1 },
      },
      isForced: false,
    });
  }

  if (pool.length === 0) return null;
  const filtered = avoidType && pool.length > 1 ? pool.filter((e) => e.type !== avoidType) : pool;
  const idx = Math.floor(Math.max(0, Math.min(0.999, roll01)) * filtered.length);
  return filtered[idx];
}
