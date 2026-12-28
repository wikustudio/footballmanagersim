import { isTacticalSynergy } from '../data/gameConstants';
import { Coach } from '../types';
import { resolveTacticalArchetype, TacticalArchetypeKey } from './seasonPerformanceStats';

export type CoachFitTone = 'emerald' | 'sky' | 'amber' | 'rose';
export type CoachMarketSortKey =
  | 'synergy'
  | 'ppg'
  | 'attack'
  | 'defense'
  | 'possession'
  | 'youth'
  | 'wage'
  | 'rep';

export interface CoachScoutingContext {
  clubTactic?: string;
  clubTier?: number;
  clubOvr?: number;
  leagueAvgOvr?: number;
}

export interface CoachScoutingProfile {
  archetype: TacticalArchetypeKey;
  avgPossessionPct: number;
  goalsForPerGame: number;
  xgaPerGame: number;
  pointsPerGame: number;
  cleanSheetPct: number;
  underdogWinPct: number;
  youthGradRate: number;
  ppda: number;
  reputationTierLabel: string;
  squadFitLabel: string;
  squadFitTone: CoachFitTone;
  squadFitWarning: string | null;
  hasSynergy: boolean;
  scoutingSummary: string;
  styleTagline: string;
}

const ARCHETYPE_BASELINES: Record<
  TacticalArchetypeKey,
  {
    possBase: number;
    possMin: number;
    possMax: number;
    gfBase: number;
    xgaBase: number;
    csBase: number;
    ppdaBase: number;
    tagline: string;
  }
> = {
  defensive: {
    possBase: 30.8,
    possMin: 25.0,
    possMax: 35.8,
    gfBase: 1.08,
    xgaBase: 0.94,
    csBase: 39,
    ppdaBase: 16.0,
    tagline: 'Compact low-block · protects the box & grinds results',
  },
  direct_counter: {
    possBase: 41.6,
    possMin: 34.5,
    possMax: 47.5,
    gfBase: 1.44,
    xgaBase: 1.18,
    csBase: 31,
    ppdaBase: 12.2,
    tagline: 'Direct transitions · vertical threat on the break',
  },
  gegenpressing: {
    possBase: 52.8,
    possMin: 45.0,
    possMax: 60.0,
    gfBase: 1.82,
    xgaBase: 1.31,
    csBase: 28,
    ppdaBase: 7.4,
    tagline: 'Aggressive press · high turnovers & relentless tempo',
  },
  total_football: {
    possBase: 57.9,
    possMin: 49.5,
    possMax: 66.5,
    gfBase: 1.76,
    xgaBase: 1.24,
    csBase: 31,
    ppdaBase: 9.2,
    tagline: 'Fluid attacking rotations · balanced territory control',
  },
  tiki_taka: {
    possBase: 64.4,
    possMin: 56.5,
    possMax: 72.5,
    gfBase: 1.68,
    xgaBase: 1.09,
    csBase: 36,
    ppdaBase: 8.6,
    tagline: 'Positional control · dominates ball share & tempo',
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededSigned(seed: string, salt: number): number {
  let h = (hashSeed(seed) ^ (salt * 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return ((h >>> 0) % 10000) / 5000 - 1;
}

export function resolveReputationTierLabel(repReq: number = 0): string {
  if (repReq >= 82) return 'World Elite';
  if (repReq >= 68) return 'Continental';
  if (repReq >= 50) return 'Top-Flight';
  if (repReq >= 30) return 'Established';
  return 'Emerging';
}

/**
 * Builds deterministic career-average outcome stats for a coach so managers
 * evaluate hiring decisions on play style, goals, defence, points, and squad fit
 * rather than reading a raw hidden `+X OVR` number.
 */
export function buildCoachScoutingProfile(
  coach: Coach,
  context: CoachScoutingContext = {}
): CoachScoutingProfile {
  const archetype = resolveTacticalArchetype(coach.style);
  const base = ARCHETYPE_BASELINES[archetype];
  const seed = `${coach.id || coach.name}:${coach.style}`;

  const attrs =
    coach.hiddenAttributes && typeof coach.hiddenAttributes.tacticalFlexibility === 'number'
      ? coach.hiddenAttributes
      : {
          tacticalFlexibility: Math.round(clamp(10 + seededSigned(seed, 11) * 4, 5, 19)),
          youthNurturing: Math.round(clamp(10 + seededSigned(seed, 12) * 4, 5, 19)),
          discipline: Math.round(clamp(11 + seededSigned(seed, 13) * 4, 5, 19)),
          motivationalDrive: Math.round(clamp(11 + seededSigned(seed, 14) * 4, 5, 19)),
          manManagement: Math.round(clamp(10 + seededSigned(seed, 15) * 4, 5, 19)),
          boardAlignment: Math.round(clamp(10 + seededSigned(seed, 16) * 4, 5, 19)),
        };

  // Hidden quality anchors quietly shape career outcomes without exposing raw ovrBoost
  const boostFactor = clamp(coach.ovrBoost ?? 0, -4, 6);
  const winRate = clamp(
    typeof coach.winRate === 'number' && Number.isFinite(coach.winRate)
      ? coach.winRate
      : 42 + boostFactor * 3.8 + (attrs.tacticalFlexibility - 10) * 0.7,
    24,
    76
  );

  // Career PPG anchored to win rate with realistic draw share
  const drawShare = archetype === 'defensive' ? 0.29 : archetype === 'tiki_taka' ? 0.24 : 0.23;
  const derivedPpg = (winRate / 100) * 3 + drawShare * (1 - winRate / 100);
  const pointsPerGame = round2(
    clamp(derivedPpg + boostFactor * 0.045 + seededSigned(seed, 1) * 0.06, 0.92, 2.38)
  );

  // Possession % strictly obeys tactical identity bounds
  const possAdjust =
    (attrs.tacticalFlexibility - 11) * 0.28 +
    boostFactor * 0.55 +
    seededSigned(seed, 2) * 1.4;
  const avgPossessionPct = round1(
    clamp(base.possBase + possAdjust, base.possMin, base.possMax)
  );

  // Goals scored per game
  const attackBias =
    (coach.strength === 'Tactical Chessboard Maestro' || coach.coachArchetype === 'chessboard_maestro' ? 0.14 : 0) +
    (coach.strength === 'Attacking Flair' ? 0.16 : 0) +
    (coach.weakness === 'Passive Tactics' ? -0.14 : 0);
  const goalsForPerGame = round2(
    clamp(
      base.gfBase +
        boostFactor * 0.095 +
        (attrs.tacticalFlexibility - 11) * 0.024 +
        (attrs.motivationalDrive - 11) * 0.015 +
        attackBias +
        seededSigned(seed, 3) * 0.09,
      0.82,
      2.65
    )
  );

  // Expected goals against (lower is better)
  const defenseBias =
    (coach.weakness === 'Leaky Defence' || coach.weakness === 'High Line Fragility' ? 0.18 : 0) +
    (coach.coachArchetype === 'iron_disciplinarian' ? -0.14 : 0) +
    (coach.strength === 'Defensive Wall' ? -0.12 : 0);
  const xgaPerGame = round2(
    clamp(
      base.xgaBase -
        boostFactor * 0.065 -
        (attrs.discipline - 11) * 0.032 +
        defenseBias +
        seededSigned(seed, 4) * 0.08,
      0.66,
      1.98
    )
  );

  // Clean sheet % linked inversely to xGA/G
  const cleanSheetPct = Math.round(
    clamp(
      base.csBase + (1.2 - xgaPerGame) * 26 + (attrs.discipline - 11) * 0.7 + seededSigned(seed, 5) * 3,
      14,
      58
    )
  );

  // Underdog win % driven by motivational drive, defensive pragmatism, and clutch traits
  const underdogWinPct = Math.round(
    clamp(
      24 +
        (attrs.motivationalDrive - 10) * 2.1 +
        (archetype === 'defensive' || archetype === 'direct_counter' ? 6 : 0) +
        (coach.coachArchetype === 'low_tier_veteran' || coach.coachArchetype === 'pragmatic_grinder' ? 5 : 0) +
        boostFactor * 1.4 +
        seededSigned(seed, 6) * 3.5,
      12,
      62
    )
  );

  // Youth graduation rate % tied directly to hiddenAttributes.youthNurturing & traits
  const isYouthSpecialist =
    coach.coachArchetype === 'youth_visionary' ||
    coach.strength === 'Youth Focus' ||
    coach.strength === 'Youth Whisperer' ||
    coach.strength === 'Youth Integration';
  const youthApathy = coach.weakness === 'Youth Apathy';
  const youthGradRate = Math.round(
    clamp(
      22 +
        (attrs.youthNurturing - 10) * 3.4 +
        (isYouthSpecialist ? 14 : 0) -
        (youthApathy ? 14 : 0) +
        seededSigned(seed, 7) * 4,
      6,
      78
    )
  );

  // PPDA (lower = sharper pressing)
  const ppda = round1(
    clamp(
      base.ppdaBase -
        (attrs.motivationalDrive - 11) * 0.18 -
        boostFactor * 0.12 +
        seededSigned(seed, 8) * 0.65,
      5.5,
      19.5
    )
  );

  const hasSynergy = context.clubTactic
    ? isTacticalSynergy(coach.style, context.clubTactic)
    : false;
  const isDogmatist = coach.weakness === 'Tactical Rigidity';

  let squadFitLabel = 'Balanced Fit';
  let squadFitTone: CoachFitTone = 'sky';
  let squadFitWarning: string | null = null;

  if (hasSynergy) {
    squadFitLabel = isDogmatist ? 'Exact Match' : 'Aligned Fit';
    squadFitTone = 'emerald';
  } else if (isDogmatist && context.clubTactic) {
    squadFitLabel = 'Clash Risk';
    squadFitTone = 'rose';
    squadFitWarning = `Rigid ${coach.style} ideologue — clashes heavily with ${context.clubTactic} DNA.`;
  } else if (context.clubTactic) {
    squadFitLabel = 'Transition Fit';
    squadFitTone = 'amber';
    squadFitWarning = `Prefers ${coach.style} over active ${context.clubTactic} DNA.`;
  }

  const reputationTierLabel = resolveReputationTierLabel(coach.repReq);

  const strengths: string[] = [];
  if (xgaPerGame <= 1.05) strengths.push('stingy defence');
  if (goalsForPerGame >= 1.85) strengths.push('high-volume attack');
  if (avgPossessionPct >= 60) strengths.push('ball dominance');
  if (youthGradRate >= 48) strengths.push('strong youth pathway');
  if (underdogWinPct >= 38) strengths.push('giant-killing grit');
  if (pointsPerGame >= 1.85) strengths.push('proven title pace');
  if (strengths.length === 0) strengths.push('steady tactical profile');

  const scoutingSummary = `${reputationTierLabel} ${coach.style} profile · known for ${strengths.slice(0, 2).join(' and ')}.`;

  return {
    archetype,
    avgPossessionPct,
    goalsForPerGame,
    xgaPerGame,
    pointsPerGame,
    cleanSheetPct,
    underdogWinPct,
    youthGradRate,
    ppda,
    reputationTierLabel,
    squadFitLabel,
    squadFitTone,
    squadFitWarning,
    hasSynergy,
    scoutingSummary,
    styleTagline: base.tagline,
  };
}

export function compareCoachesByOutcome(
  a: Coach,
  b: Coach,
  sortBy: CoachMarketSortKey,
  context: CoachScoutingContext = {}
): number {
  const pa = buildCoachScoutingProfile(a, context);
  const pb = buildCoachScoutingProfile(b, context);

  switch (sortBy) {
    case 'synergy': {
      if (pa.hasSynergy !== pb.hasSynergy) return pa.hasSynergy ? -1 : 1;
      return pb.pointsPerGame - pa.pointsPerGame;
    }
    case 'ppg':
      return pb.pointsPerGame - pa.pointsPerGame;
    case 'attack':
      return pb.goalsForPerGame - pa.goalsForPerGame;
    case 'defense':
      return pa.xgaPerGame - pb.xgaPerGame;
    case 'possession':
      return pb.avgPossessionPct - pa.avgPossessionPct;
    case 'youth':
      return pb.youthGradRate - pa.youthGradRate;
    case 'wage':
      return a.cost - b.cost;
    case 'rep':
      return a.repReq - b.repReq;
    default:
      return 0;
  }
}
