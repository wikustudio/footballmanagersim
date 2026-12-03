import { computeCupTieOdds, computeThreeWayOdds } from './matchOddsEngine';

export type HalftimeTacticId = 'hold_shape' | 'push_higher' | 'lock_down';

export interface HalftimeTacticOption {
  id: HalftimeTacticId;
  label: string;
  subtitle: string;
  tradeoff: string;
  tone: 'neutral' | 'attack' | 'defend';
}

export interface MatchTimelineEvent {
  min: number;
  isMe: boolean;
  text: string;
}

export interface FirstHalfResult {
  meGoals: number;
  oppGoals: number;
  events: MatchTimelineEvent[];
}

export interface SecondHalfResolution {
  finalMe: number;
  finalOpp: number;
  events: MatchTimelineEvent[];
  hasPenalties: boolean;
  penMe: number;
  penOpp: number;
  won: boolean;
  draw: boolean;
  tacticSummary: string;
}

/**
 * Determines whether a match should pause at 45' for a Halftime Tactical Call.
 * Strictly limited to Cup Finals, Continental Finals, and Decision Day deciders
 * so routine rounds and regular league fixtures remain zero-friction.
 */
export function shouldPauseForHalftimeCall(context: {
  kind: 'cup' | 'decision_day';
  round?: 'quarter' | 'semi' | 'final';
  isTwoLegged?: boolean;
  currentLeg?: 1 | 2;
}): boolean {
  if (context.kind === 'cup') {
    return context.round === 'final';
  }
  // Decision Days: pause on single-leg deciders and on the decisive Leg 2 of two-legged playoffs
  if (context.isTwoLegged && context.currentLeg === 1) {
    return false;
  }
  return true;
}

/**
 * Returns 3 score-aware, plain-language halftime tactical adjustments.
 */
export function getHalftimeTacticalOptions(
  scoreDiff: number,
  isKnockout: boolean
): HalftimeTacticOption[] {
  const isLeading = scoreDiff > 0;
  const isTrailing = scoreDiff < 0;

  return [
    {
      id: 'hold_shape',
      label: 'Hold Shape',
      subtitle: isLeading
        ? 'Keep rhythm and stay disciplined without dropping too deep.'
        : isTrailing
        ? 'Trust the gameplan and wait for structured openings.'
        : 'Stay composed and let your club identity dictate tempo.',
      tradeoff: 'Balanced 2nd half · Low counter risk',
      tone: 'neutral',
    },
    {
      id: 'push_higher',
      label: 'Push Higher',
      subtitle: isTrailing
        ? 'Commit numbers forward and press high to force a comeback.'
        : isLeading
        ? 'Hunt the killer goal to put the match out of reach.'
        : 'Raise pressing intensity to break the deadlock before full time.',
      tradeoff: 'Higher scoring chance · Exposed in transition',
      tone: 'attack',
    },
    {
      id: 'lock_down',
      label: 'Lock Down',
      subtitle: isLeading
        ? 'Compact low block to protect the lead and kill opponent space.'
        : isKnockout
        ? 'Tighten the backline and play for counters or penalties.'
        : 'Shut down central lanes and absorb pressure on the break.',
      tradeoff: 'Stronger defense · Fewer chances created',
      tone: 'defend',
    },
  ];
}

const pickUniqueMinute = (start: number, end: number, used: Set<number>, rng: () => number): number => {
  let m = Math.floor(rng() * (end - start + 1)) + start;
  let tries = 0;
  while (used.has(m) && tries < 30) {
    m = Math.floor(rng() * (end - start + 1)) + start;
    tries++;
  }
  used.add(m);
  return m;
};

/**
 * Generates a realistic 1st-half (1'-45') scoreline and goal timeline.
 */
export function simulateFirstHalf(params: {
  ovrDiff: number;
  userClubName: string;
  oppClubName: string;
  isParkTheBus?: boolean;
  rng?: () => number;
}): FirstHalfResult {
  const { ovrDiff, userClubName, oppClubName, isParkTheBus = false, rng = Math.random } = params;
  const clampedDiff = Math.max(-20, Math.min(20, ovrDiff));

  // Calibrated half-match expected goals (~0.62 baseline per side, shifted by OVR diff)
  const tempoMult = isParkTheBus ? 0.72 : 1.0;
  const meLambda = Math.max(0.18, Math.min(1.65, (0.64 + clampedDiff * 0.026) * tempoMult));
  const oppLambda = Math.max(0.18, Math.min(1.65, (0.64 - clampedDiff * 0.026) * tempoMult));

  const sampleHalfGoals = (lambda: number): number => {
    // Poisson-like capped distribution (0..3 goals in a single half)
    const p0 = Math.exp(-lambda);
    const p1 = p0 * lambda;
    const p2 = (p1 * lambda) / 2;
    const r = rng();
    if (r < p0) return 0;
    if (r < p0 + p1) return 1;
    if (r < p0 + p1 + p2) return 2;
    return 3;
  };

  const meGoals = sampleHalfGoals(meLambda);
  const oppGoals = sampleHalfGoals(oppLambda);
  const used = new Set<number>();
  const events: MatchTimelineEvent[] = [];

  for (let i = 0; i < meGoals; i++) {
    events.push({
      min: pickUniqueMinute(4, 44, used, rng),
      isMe: true,
      text: `GOAL! ${userClubName} finds the net!`,
    });
  }
  for (let i = 0; i < oppGoals; i++) {
    events.push({
      min: pickUniqueMinute(4, 44, used, rng),
      isMe: false,
      text: `GOAL! ${oppClubName} scores.`,
    });
  }
  events.sort((a, b) => a.min - b.min);

  return { meGoals, oppGoals, events };
}

/**
 * Resolves the 2nd half (46'-90', plus penalties if knockout level) incorporating
 * the manager's 45' Halftime Tactical Call.
 */
export function resolveSecondHalfAfterHalftimeCall(params: {
  firstHalfMe: number;
  firstHalfOpp: number;
  ovrDiff: number;
  call: HalftimeTacticId;
  isKnockout: boolean;
  userClubName: string;
  oppClubName: string;
  isRelegationSpecialistBoost?: boolean;
  rng?: () => number;
}): SecondHalfResolution {
  const {
    firstHalfMe,
    firstHalfOpp,
    ovrDiff,
    call,
    isKnockout,
    userClubName,
    oppClubName,
    isRelegationSpecialistBoost = false,
    rng = Math.random,
  } = params;

  const clampedDiff = Math.max(-20, Math.min(20, ovrDiff));
  const htDiff = firstHalfMe - firstHalfOpp;

  // Base 2nd-half goal expectation (slightly higher than 1st half due to fatigue/openness)
  let meLambda = Math.max(0.20, Math.min(1.85, 0.72 + clampedDiff * 0.028));
  let oppLambda = Math.max(0.20, Math.min(1.85, 0.72 - clampedDiff * 0.028));

  if (isRelegationSpecialistBoost) {
    meLambda *= 1.12;
    oppLambda *= 0.9;
  }

  let tacticSummary = 'Halftime call: Held shape and kept tactical composure through the second half.';

  if (call === 'push_higher') {
    // Rewards chasing or pressing high, with real counter-attack exposure
    meLambda *= htDiff < 0 ? 1.48 : 1.32;
    oppLambda *= 1.24;
    tacticSummary =
      htDiff < 0
        ? 'Halftime call: Pushed higher to chase the game, throwing bodies into the final third.'
        : 'Halftime call: Pressed aggressively after the break in search of a decisive cushion.';
  } else if (call === 'lock_down') {
    // Protects leads or grinds tight matches at the cost of attacking output
    meLambda *= 0.68;
    oppLambda *= htDiff > 0 ? 0.58 : 0.68;
    tacticSummary =
      htDiff > 0
        ? 'Halftime call: Locked down defensively in a compact low block to protect the lead.'
        : 'Halftime call: Tightened defensive lines and frustrated the opposition through the second half.';
  } else {
    // Hold shape: modest composure edge when ahead or level
    if (htDiff >= 0) {
      meLambda *= 1.04;
      oppLambda *= 0.96;
    }
  }

  const sampleHalfGoals = (lambda: number): number => {
    const p0 = Math.exp(-lambda);
    const p1 = p0 * lambda;
    const p2 = (p1 * lambda) / 2;
    const r = rng();
    if (r < p0) return 0;
    if (r < p0 + p1) return 1;
    if (r < p0 + p1 + p2) return 2;
    return 3;
  };

  const shMe = sampleHalfGoals(meLambda);
  const shOpp = sampleHalfGoals(oppLambda);
  const finalMe = firstHalfMe + shMe;
  const finalOpp = firstHalfOpp + shOpp;

  const used = new Set<number>();
  const events: MatchTimelineEvent[] = [];
  for (let i = 0; i < shMe; i++) {
    events.push({
      min: pickUniqueMinute(48, 89, used, rng),
      isMe: true,
      text: `GOAL! ${userClubName} strikes after the break!`,
    });
  }
  for (let i = 0; i < shOpp; i++) {
    events.push({
      min: pickUniqueMinute(48, 89, used, rng),
      isMe: false,
      text: `GOAL! ${oppClubName} scores in the second half.`,
    });
  }
  events.sort((a, b) => a.min - b.min);

  let hasPenalties = false;
  let penMe = 0;
  let penOpp = 0;
  let won = finalMe > finalOpp;
  let draw = finalMe === finalOpp;

  if (isKnockout && finalMe === finalOpp) {
    hasPenalties = true;
    draw = false;
    const tieOdds = computeCupTieOdds(clampedDiff, { isParkTheBus: call === 'lock_down' });
    const penWinProb = Math.max(0.38, Math.min(0.62, tieOdds.penWinProb + (call === 'lock_down' ? 0.02 : 0)));
    won = rng() < penWinProb;

    const stdPairs: [number, number][] = [
      [5, 4],
      [5, 3],
      [4, 3],
      [4, 2],
      [3, 2],
    ];
    const pair = stdPairs[Math.floor(rng() * stdPairs.length)] || [5, 4];
    penMe = won ? pair[0] : pair[1];
    penOpp = won ? pair[1] : pair[0];
  } else if (!isKnockout) {
    // Reference computeThreeWayOdds to ensure odds module linkage remains intact
    computeThreeWayOdds(clampedDiff);
  }

  return {
    finalMe,
    finalOpp,
    events,
    hasPenalties,
    penMe,
    penOpp,
    won,
    draw,
    tacticSummary,
  };
}
