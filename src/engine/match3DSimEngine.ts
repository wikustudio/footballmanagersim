/**
 * Continuous, zero-allocation 3D Football Match Simulation Engine.
 *
 * Drives realistic real-time 11v11 football on the WebGL pitch across every animation frame:
 * - Authentic tactical formations, compact defensive shifting, and offside-line cohesion
 * - Diverse live play repertoire: tiki-taka one-two wall passes, sweeping diagonal cross-field switches,
 *   explosive counter-attack breakaways, incisive through-balls, byline low cutbacks, lofted far-post
 *   crosses, dipping 25-yard long shots, clean tackle turnovers, inswinging corner kicks with box crowding,
 *   and direct curling free kicks around a 3-man defensive wall
 * - Active pressing duels, player heading rotation, articulated leg/arm sprint cycles, and kick follow-through
 * - Driven & curled shots on target, horizontal goalkeeper dives, net ripples, and goal celebrations
 * - Dedicated FIFA penalty shootout choreography and an animated match referee tracking play
 */

import { MatchPhase, MatchdayOutcome, TacticalPressing, TacticalTempo } from '../types';
import {
  ShootoutChoreographyState,
  computeLiveMatchChoreography,
} from './liveSimVisualEngine';
import {
  type GoalCelebrationStyle,
  computeSubJogTarget,
  resolveFoulCardType,
  resolveGoalCelebrationStyle,
} from './match3DAtmosphereDetails';

export type Match3DActionKind =
  | 'buildup_pass'
  | 'one_two_pass'
  | 'long_switch'
  | 'dribble_run'
  | 'counter_attack'
  | 'wing_cross'
  | 'cutback_cross'
  | 'through_ball'
  | 'long_shot'
  | 'shot_on_goal'
  | 'corner_kick'
  | 'free_kick'
  | 'throw_in'
  | 'goal_kick'
  | 'offside'
  | 'tackle_turnover'
  | 'goal_celebration'
  | 'keeper_save'
  | 'shootout';

export interface Player3DRuntimeKinematics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  speed: number;
  stridePhase: number;
  kickTimer: number;
  diveSign: number; // -1 left dive, 0 upright, +1 right dive
  diveBlend: number; // 0..1
  armsUp: number; // 0..1
  celebrating: boolean;
}

export interface Linesman3DRuntimeKinematics extends Player3DRuntimeKinematics {
  /** +1 = North-Right touchline (-Z, tracks Away offside line); -1 = South-Left touchline (+Z, tracks Home offside line) */
  halfSign: -1 | 1;
  /** 0..1 smooth raise blend for the checkered assistant referee flag */
  flagRaise: number;
  /** Target arm elevation angle in radians (0 = down, ~1.5 = horizontal corner/throw signal, ~2.85 = straight up offside) */
  flagAngle: number;
}

export type CoachGestureMood = 'calm' | 'directing' | 'pressing' | 'celebrating' | 'frustrated';

export interface Coach3DRuntimeKinematics extends Player3DRuntimeKinematics {
  side: 'home' | 'away';
  gestureIntensity: number;
  gesturePhase: number;
  mood: CoachGestureMood;
}

export type WarmupDrillKind = 'jog' | 'high_knees' | 'shuffle' | 'stretch';

export interface WarmupSub3DRuntimeKinematics extends Player3DRuntimeKinematics {
  side: 'home' | 'away';
  bibColor: 'lime' | 'orange';
  drill: WarmupDrillKind;
  drillPhase: number;
}

export interface FourthOfficial3DRuntimeKinematics extends Player3DRuntimeKinematics {
  /** 0..1 smooth raise of the glowing LED substitution / added-time board */
  boardRaised: number;
}

export interface Ball3DRuntimeKinematics {
  x: number;
  y: number;
  z: number;
  spinX: number;
  spinZ: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailZ: Float32Array;
  trailCount: number;
  inFlight: boolean;
  flightFromX: number;
  flightFromZ: number;
  flightToX: number;
  flightToZ: number;
  flightPeakY: number;
  flightProgress: number;
  flightDuration: number;
  flightCurveZ: number;
  isShot: boolean;
  isGoalShot: boolean;
}

export interface Match3DSimState {
  home: Player3DRuntimeKinematics[];
  away: Player3DRuntimeKinematics[];
  referee: Player3DRuntimeKinematics;
  linesmen: [Linesman3DRuntimeKinematics, Linesman3DRuntimeKinematics];
  coaches: [Coach3DRuntimeKinematics, Coach3DRuntimeKinematics];
  fourthOfficial: FourthOfficial3DRuntimeKinematics;
  warmupSubs: WarmupSub3DRuntimeKinematics[];
  ball: Ball3DRuntimeKinematics;
  possessionSide: 'home' | 'away';
  carrierIndex: number;
  receiverIndex: number;
  actionKind: Match3DActionKind;
  actionTimer: number;
  actionDuration: number;
  seqCounter: number;
  goalNetRippleSide: -1 | 0 | 1;
  goalNetRippleTimer: number;
  celebrationTimer: number;
  celebrationSide: 'home' | 'away';
  scorerIndex: number;
  lastOutcomeKey: string;
  lastSubTick: number;
  seeded: boolean;
  // Rich live-play state fields (zero heap allocation)
  setPieceMode: 'none' | 'corner' | 'free_kick' | 'throw_in' | 'goal_kick' | 'offside';
  setPieceCornerSign: -1 | 1;
  setPieceSpotX: number;
  setPieceSpotZ: number;
  oneTwoOriginIndex: number;
  counterTimer: number;
  firstTimeShotPending: boolean;
  tackleFlashTimer: number;
  homeOffsideLineX: number;
  awayOffsideLineX: number;
  offsideFlagTimer: number;
  offsideFlagHalf: -1 | 0 | 1;
  // Smooth continuous flow & inertia state (eliminates binary back-and-forth snapping)
  possessionBlend: number; // -1.0 (Away control) .. +1.0 (Home control)
  ballFocusX: number;
  ballFocusZ: number;
  dribbleTargetX: number;
  dribbleTargetZ: number;
  passChainCount: number;
  activePressers: [number, number, number];
  presserLockTimer: number;
  activeSupports: [number, number];
  supportLockTimer: number;
  // Realistic 2-stage goal sequence (assist pass into box -> clinical finish into net)
  pendingGoalShot: boolean;
  pendingGoalSide: 'home' | 'away';
  // Live storytelling timers & states (zero heap allocation)
  cardFlashTimer: number;
  cardFlashType: 'yellow' | 'red' | null;
  varReviewTimer: number;
  celebrationStyle: GoalCelebrationStyle;
  activeSubTimer: number;
  activeSubDuration: number;
  activeSubSide: 'home' | 'away';
  lastSubCycleIndex: number;
}

export interface StepMatch3DParams {
  dt: number;
  elapsedSec: number;
  pitchHalfX: number;
  pitchHalfZ: number;
  tacticLabel: string;
  /** Optional tactical tempo dial ('cautious' | 'balanced' | 'aggressive') */
  tacticalTempo?: TacticalTempo;
  /** Optional tactical pressing dial ('low' | 'mid' | 'high') */
  tacticalPressing?: TacticalPressing;
  matchPhase: MatchPhase;
  subTick: number;
  isLive: boolean;
  outcome?: MatchdayOutcome;
  /** Pitch-oriented live/final goals (home = left-to-right team, away = right-to-left team) */
  homeGoals?: number;
  awayGoals?: number;
  shootout?: ShootoutChoreographyState | null;
  isOvalTrackBowl?: boolean;
  /** Effective OVR (1..99) of the left-to-right (home) and right-to-left (away) teams on the 3D pitch */
  homeStrength?: number;
  awayStrength?: number;
  /** 1-indexed current league standings of home & away pitch sides (optional) */
  homeRank?: number;
  awayRank?: number;
  leagueTeamCount?: number;
  /** Which pitch side executes tacticLabel (flips to 'away' when viewing an away stadium!) */
  userSideOnPitch?: 'home' | 'away';
  /** Optional explicit goal side override when live goal phase fires */
  forcedGoalSide?: 'home' | 'away' | null;
}

export interface Match3DDominanceProfile {
  /** 0.12 (heavy Away siege) .. 0.50 (even back-and-forth) .. 0.88 (heavy Home siege) */
  homeDominance: number;
  /** Territorial pitch push (-0.24..+0.26) shifting both blocks toward the pinned team's box */
  homeTerritorialPush: number;
  homeTurnoverChance: number;
  awayTurnoverChance: number;
  homeMinPassesBeforeTurnover: number;
  awayMinPassesBeforeTurnover: number;
  homeCounterBreakBias: number;
  awayCounterBreakBias: number;
}

/**
 * Pure tactical + strength + league-standing dominance resolver.
 * Produces sustained one-way pressure when a stronger/higher-ranked team plays a proactive tactic,
 * counter-absorbing low-block spells for counter/low-block tactics, and realistic back-and-forth
 * momentum waves when two sides are evenly matched.
 */
export function computeMatch3DDominanceProfile(opts: {
  homeStrength?: number;
  awayStrength?: number;
  homeRank?: number;
  awayRank?: number;
  leagueTeamCount?: number;
  homeGoals?: number;
  awayGoals?: number;
  tactic: TacticalPhilosophy3DProfile;
  userSideOnPitch: 'home' | 'away';
  elapsedSec: number;
}): Match3DDominanceProfile {
  const hOvr = clampVal(opts.homeStrength ?? 78, 40, 99);
  const aOvr = clampVal(opts.awayStrength ?? 78, 40, 99);
  const teamCount = Math.max(8, opts.leagueTeamCount ?? 18);

  // 1. Squad strength differential (e.g. 95 vs 74 => +0.24 strong dominance)
  const ovrTerm = clampVal((hOvr - aOvr) / 26, -0.28, 0.28);

  // 2. League table standing differential (e.g. #1 vs #17 => +0.14 dominance)
  let rankTerm = 0;
  if (typeof opts.homeRank === 'number' && typeof opts.awayRank === 'number' && opts.homeRank > 0 && opts.awayRank > 0) {
    rankTerm = clampVal(((opts.awayRank - opts.homeRank) / Math.max(8, teamCount - 1)) * 0.16, -0.14, 0.14);
  }

  // 3. Tactical philosophy possession & territorial bias applied to the user's actual pitch side
  const tacticPossBias =
    opts.tactic.key === 'tiki_taka'
      ? 0.11
      : opts.tactic.key === 'total_football'
      ? 0.05
      : opts.tactic.key === 'gegenpress'
      ? 0.05
      : opts.tactic.key === 'direct_counter'
      ? -0.10
      : -0.16; // low_block intentionally concedes possession & absorbs pressure
  const tacticSign = opts.userSideOnPitch === 'home' ? 1 : -1;
  const tacticTerm = tacticPossBias * tacticSign;

  // 4. Scoreline game-state effect so 4-0 wins visibly pin opponents & 0-3 defeats show heavy pressure
  const goalDiff = (opts.homeGoals ?? 0) - (opts.awayGoals ?? 0);
  const scoreTerm = clampVal(goalDiff * 0.055, -0.18, 0.18);

  const rawStaticBias = ovrTerm + rankTerm + tacticTerm + scoreTerm;
  // Even matches naturally ebb & flow in 20-25s momentum waves; lopsided sieges stay pinned one-way
  const evenness = clampVal(1 - Math.abs(rawStaticBias) / 0.26, 0.2, 1.0);
  const momentumWave = Math.sin(opts.elapsedSec * 0.27) * 0.095 * evenness;

  const homeDominance = clampVal(0.5 + rawStaticBias + momentumWave, 0.12, 0.88);
  const awayDominance = 1 - homeDominance;

  // Territorial line push: shifts both team blocks smoothly into the pinned team's defensive third
  const homeTerritorialPush = clampVal((homeDominance - 0.5) * 0.62, -0.24, 0.26);

  // Turnover probabilities & minimum pass chains scale sharply with dominance so favorites pin underdogs!
  const userPressBonus = opts.tactic.key === 'gegenpress' ? 0.07 : 0;
  const homeTurnoverChance = clampVal(
    0.155 - (homeDominance - 0.5) * 0.44 + (opts.userSideOnPitch === 'away' ? userPressBonus : 0),
    0.024,
    0.46
  );
  const awayTurnoverChance = clampVal(
    0.155 - (awayDominance - 0.5) * 0.44 + (opts.userSideOnPitch === 'home' ? userPressBonus : 0),
    0.024,
    0.46
  );

  const homeMinPassesBeforeTurnover = homeDominance >= 0.68 ? 5 : homeDominance >= 0.32 ? 2 : 0;
  const awayMinPassesBeforeTurnover = awayDominance >= 0.68 ? 5 : awayDominance >= 0.32 ? 2 : 0;

  // Counter-attack break probability: high for Counter/Low Block tactics and pinned underdogs winning the ball
  const userCounterBase =
    opts.tactic.key === 'direct_counter'
      ? 0.88
      : opts.tactic.key === 'low_block'
      ? 0.78
      : opts.tactic.counterBreakBias;
  const homeCounterBreakBias =
    opts.userSideOnPitch === 'home'
      ? clampVal(userCounterBase + Math.max(0, 0.5 - homeDominance) * 0.45, 0.28, 0.94)
      : clampVal(0.42 + Math.max(0, 0.5 - homeDominance) * 0.65, 0.25, 0.88);
  const awayCounterBreakBias =
    opts.userSideOnPitch === 'away'
      ? clampVal(userCounterBase + Math.max(0, 0.5 - awayDominance) * 0.45, 0.28, 0.94)
      : clampVal(0.42 + Math.max(0, 0.5 - awayDominance) * 0.65, 0.25, 0.88);

  return {
    homeDominance,
    homeTerritorialPush,
    homeTurnoverChance,
    awayTurnoverChance,
    homeMinPassesBeforeTurnover,
    awayMinPassesBeforeTurnover,
    homeCounterBreakBias,
    awayCounterBreakBias,
  };
}

const TRAIL_POINTS = 18;

// Pre-allocated candidate tables (zero allocations during stepping)
const DEF_PASS_TARGETS = [5, 6, 7, 8, 9] as const;
const MID_ADV_TARGETS = [8, 9, 10] as const;
const MID_ALL_TARGETS = [5, 7, 8, 9, 10] as const;
const ATT_LINK_TARGETS = [7, 8, 9, 10, 5] as const;
const SHOOTER_POOL = [10, 8, 9, 7] as const;

function createPlayerKinematics(defaultFacing: number): Player3DRuntimeKinematics {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: defaultFacing,
    speed: 0,
    stridePhase: 0,
    kickTimer: 0,
    diveSign: 0,
    diveBlend: 0,
    armsUp: 0,
    celebrating: false,
  };
}

export function createMatch3DSimState(): Match3DSimState {
  const home: Player3DRuntimeKinematics[] = [];
  const away: Player3DRuntimeKinematics[] = [];
  for (let i = 0; i < 11; i++) {
    home.push(createPlayerKinematics(Math.PI / 2));
    away.push(createPlayerKinematics(-Math.PI / 2));
  }
  return {
    home,
    away,
    referee: createPlayerKinematics(0),
    linesmen: [
      { ...createPlayerKinematics(0), halfSign: 1, flagRaise: 0, flagAngle: 0 },
      { ...createPlayerKinematics(Math.PI), halfSign: -1, flagRaise: 0, flagAngle: 0 },
    ],
    coaches: [
      { ...createPlayerKinematics(0), side: 'home', gestureIntensity: 0.35, gesturePhase: 0, mood: 'directing' },
      { ...createPlayerKinematics(0), side: 'away', gestureIntensity: 0.3, gesturePhase: 1.7, mood: 'calm' },
    ],
    fourthOfficial: { ...createPlayerKinematics(0), boardRaised: 0 },
    warmupSubs: [
      { ...createPlayerKinematics(0), side: 'home', bibColor: 'lime', drill: 'jog', drillPhase: 0 },
      { ...createPlayerKinematics(0), side: 'home', bibColor: 'lime', drill: 'high_knees', drillPhase: 2.1 },
      { ...createPlayerKinematics(0), side: 'away', bibColor: 'orange', drill: 'shuffle', drillPhase: 1.1 },
      { ...createPlayerKinematics(0), side: 'away', bibColor: 'orange', drill: 'stretch', drillPhase: 3.4 },
    ],
    ball: {
      x: 0,
      y: 0.22,
      z: 0,
      spinX: 0,
      spinZ: 0,
      trailX: new Float32Array(TRAIL_POINTS),
      trailY: new Float32Array(TRAIL_POINTS),
      trailZ: new Float32Array(TRAIL_POINTS),
      trailCount: TRAIL_POINTS,
      inFlight: false,
      flightFromX: 0,
      flightFromZ: 0,
      flightToX: 0,
      flightToZ: 0,
      flightPeakY: 0.3,
      flightProgress: 0,
      flightDuration: 0.55,
      flightCurveZ: 0,
      isShot: false,
      isGoalShot: false,
    },
    possessionSide: 'home',
    carrierIndex: 7,
    receiverIndex: 9,
    actionKind: 'buildup_pass',
    actionTimer: 0,
    actionDuration: 0.62,
    seqCounter: 1,
    goalNetRippleSide: 0,
    goalNetRippleTimer: 0,
    celebrationTimer: 0,
    celebrationSide: 'home',
    scorerIndex: 10,
    lastOutcomeKey: '',
    lastSubTick: -1,
    seeded: false,
    setPieceMode: 'none',
    setPieceCornerSign: 1,
    setPieceSpotX: 0,
    setPieceSpotZ: 0,
    oneTwoOriginIndex: -1,
    counterTimer: 0,
    firstTimeShotPending: false,
    tackleFlashTimer: 0,
    homeOffsideLineX: -6.0,
    awayOffsideLineX: 6.0,
    offsideFlagTimer: 0,
    offsideFlagHalf: 0,
    possessionBlend: 1,
    ballFocusX: 0,
    ballFocusZ: 0,
    dribbleTargetX: 2.5,
    dribbleTargetZ: 0.8,
    passChainCount: 0,
    activePressers: [-1, -1, -1],
    presserLockTimer: 0,
    activeSupports: [-1, -1],
    supportLockTimer: 0,
    pendingGoalShot: false,
    pendingGoalSide: 'home',
    cardFlashTimer: 0,
    cardFlashType: null,
    varReviewTimer: 0,
    celebrationStyle: 'corner_sprint',
    activeSubTimer: 0,
    activeSubDuration: 4.2,
    activeSubSide: 'home',
    lastSubCycleIndex: -1,
  };
}

function detRand(seed: number): number {
  const s = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return s - Math.floor(s);
}

function clampVal(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Smooth asymptotic boundary compression: linear in the middle of [lo, hi],
 * softly compressing toward lo/hi via tanh so multiple players pushed deep
 * preserve their relative depth stagger instead of piling onto one identical flat line.
 */
function softBound(v: number, lo: number, hi: number, knee: number = 0.14): number {
  if (hi <= lo) return lo;
  const k = Math.min(knee, (hi - lo) * 0.45);
  if (v < lo + k) {
    const excess = lo + k - v;
    return lo + k - k * Math.tanh(excess / Math.max(0.001, k));
  }
  if (v > hi - k) {
    const excess = v - (hi - k);
    return hi - k + k * Math.tanh(excess / Math.max(0.001, k));
  }
  return v;
}

function dampVal(cur: number, target: number, lambda: number, dt: number): number {
  const t = 1 - Math.exp(-lambda * dt);
  return cur + (target - cur) * t;
}

function dampAngle(cur: number, target: number, lambda: number, dt: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const t = 1 - Math.exp(-lambda * dt);
  return cur + diff * t;
}

function pickCandidateExcluding(
  pool: ReadonlyArray<number>,
  excludeIdx: number,
  randVal: number
): number {
  let count = 0;
  for (let i = 0; i < pool.length; i++) {
    if (pool[i] !== excludeIdx) count++;
  }
  if (count === 0) return pool[0];
  let pick = Math.floor(randVal * count) % count;
  for (let i = 0; i < pool.length; i++) {
    if (pool[i] !== excludeIdx) {
      if (pick === 0) return pool[i];
      pick--;
    }
  }
  return pool[0];
}

export type TacticalPhilosophy3DKey =
  | 'total_football'
  | 'gegenpress'
  | 'tiki_taka'
  | 'direct_counter'
  | 'low_block';

export interface TacticalPhilosophy3DProfile {
  key: TacticalPhilosophy3DKey;
  label: string;
  formationLabel: string;
  accentHex: string;
  homeAnchors: ReadonlyArray<readonly [number, number]>;
  defensiveLineShift: number;
  attackPush: number;
  defendPush: number;
  pressersCount: 1 | 2 | 3;
  fullbackOverlap: number;
  falseNineDrop: number;
  wingCutInside: number;
  passTempoMult: number;
  oneTwoBias: number;
  longSwitchBias: number;
  counterBreakBias: number;
  possessionWidth: number;
  defendWidth: number;
  sprintMult: number;
  pressLineX: number; // normalized [-1..1] line where the pressing block engages
  tackleTurnoverChance: number;
}

// Base tactical shapes normalized to [-1, 1] x [-1, 1] for Home (attacking +X) and Away (attacking -X)
// Index 0 = GK, 1..4 = DEF, 5..7 = MID, 8..10 = Wingers / Striker

const TOTAL_FOOTBALL_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [-0.87, 0.0], // 0 Sweeper GK
  [-0.46, -0.62], // 1 High/Inverted LB
  [-0.56, -0.24], // 2 LCB
  [-0.56, 0.24], // 3 RCB
  [-0.46, 0.62], // 4 High/Inverted RB
  [-0.12, -0.34], // 5 LCM
  [-0.22, 0.0], // 6 Pivot
  [-0.08, 0.34], // 7 RCM
  [0.30, -0.56], // 8 Inside LW
  [0.30, 0.56], // 9 Inside RW
  [0.26, 0.0], // 10 False 9
];

const GEGENPRESS_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [-0.84, 0.0], // 0 High Sweeper GK
  [-0.42, -0.64], // 1 High LB
  [-0.44, -0.22], // 2 High LCB
  [-0.44, 0.22], // 3 High RCB
  [-0.42, 0.64], // 4 High RB
  [-0.04, -0.30], // 5 Pressing LCM
  [-0.16, 0.0], // 6 Counter-press Anchor
  [-0.02, 0.30], // 7 Pressing RCM
  [0.34, -0.50], // 8 Narrow Pressing LW
  [0.34, 0.50], // 9 Narrow Pressing RW
  [0.44, 0.0], // 10 Spearhead Press ST
];

const TIKI_TAKA_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [-0.86, 0.0], // 0 Ball-playing GK
  [-0.48, -0.66], // 1 LB
  [-0.54, -0.22], // 2 LCB
  [-0.54, 0.22], // 3 RCB
  [-0.48, 0.66], // 4 RB
  [-0.10, -0.26], // 5 Interior LCM (tight triangle)
  [-0.22, 0.0], // 6 Regista CDM
  [-0.10, 0.26], // 7 Interior RCM (tight triangle)
  [0.24, -0.76], // 8 Touchline LW
  [0.24, 0.76], // 9 Touchline RW
  [0.28, 0.0], // 10 Link-up False 9
];

const DIRECT_COUNTER_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [-0.93, 0.0], // 0 GK
  [-0.68, -0.62], // 1 LB
  [-0.72, -0.22], // 2 LCB
  [-0.72, 0.22], // 3 RCB
  [-0.68, 0.62], // 4 RB
  [-0.36, -0.30], // 5 Box-to-box LCM
  [-0.44, 0.0], // 6 Holding CDM
  [-0.34, 0.30], // 7 Vertical RCM
  [0.14, -0.68], // 8 Coiled Sprint LW
  [0.14, 0.68], // 9 Coiled Sprint RW
  [0.32, 0.0], // 10 Shoulder-of-last-defender ST
];

const LOW_BLOCK_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [-0.94, 0.0], // 0 Deep GK
  [-0.74, -0.58], // 1 Narrow LB
  [-0.80, -0.24], // 2 Deep LCB
  [-0.80, 0.24], // 3 Deep RCB
  [-0.74, 0.58], // 4 Narrow RB
  [-0.50, -0.44], // 5 Deep LM
  [-0.66, 0.0], // 6 3rd CB / Destroyer Anchor
  [-0.50, 0.44], // 7 Deep RM
  [-0.36, -0.22], // 8 Shuttling Mid/Wing
  [-0.36, 0.22], // 9 Shuttling Mid/Wing
  [0.08, 0.0], // 10 Lone Target ST
];

const TACTICAL_PROFILES: Record<TacticalPhilosophy3DKey, TacticalPhilosophy3DProfile> = {
  total_football: {
    key: 'total_football',
    label: 'Total Football',
    formationLabel: '4-3-3 Fluid Rotation',
    accentHex: '#38BDF8',
    homeAnchors: TOTAL_FOOTBALL_ANCHORS,
    defensiveLineShift: 0.12,
    attackPush: 0.22,
    defendPush: -0.02,
    pressersCount: 2,
    fullbackOverlap: 0.46,
    falseNineDrop: -0.15,
    wingCutInside: 0.22,
    passTempoMult: 0.90,
    oneTwoBias: 0.54,
    longSwitchBias: 0.46,
    counterBreakBias: 0.28,
    possessionWidth: 1.12,
    defendWidth: 0.84,
    sprintMult: 1.08,
    pressLineX: 0.32,
    tackleTurnoverChance: 0.19,
  },
  gegenpress: {
    key: 'gegenpress',
    label: 'Gegenpressing',
    formationLabel: '4-2-3-1 High Press',
    accentHex: '#F97316',
    homeAnchors: GEGENPRESS_ANCHORS,
    defensiveLineShift: 0.21,
    attackPush: 0.26,
    defendPush: 0.10,
    pressersCount: 3,
    fullbackOverlap: 0.36,
    falseNineDrop: 0.0,
    wingCutInside: 0.16,
    passTempoMult: 0.78,
    oneTwoBias: 0.44,
    longSwitchBias: 0.20,
    counterBreakBias: 0.62,
    possessionWidth: 1.02,
    defendWidth: 0.72,
    sprintMult: 1.24,
    pressLineX: 0.52,
    tackleTurnoverChance: 0.26,
  },
  tiki_taka: {
    key: 'tiki_taka',
    label: 'Tiki-Taka',
    formationLabel: '4-3-3 Positional Play',
    accentHex: '#10B981',
    homeAnchors: TIKI_TAKA_ANCHORS,
    defensiveLineShift: 0.15,
    attackPush: 0.20,
    defendPush: 0.03,
    pressersCount: 2,
    fullbackOverlap: 0.30,
    falseNineDrop: -0.11,
    wingCutInside: 0.04,
    passTempoMult: 0.72,
    oneTwoBias: 0.78,
    longSwitchBias: 0.10,
    counterBreakBias: 0.18,
    possessionWidth: 0.96,
    defendWidth: 0.80,
    sprintMult: 1.02,
    pressLineX: 0.38,
    tackleTurnoverChance: 0.16,
  },
  direct_counter: {
    key: 'direct_counter',
    label: 'Direct Counter',
    formationLabel: '4-2-3-1 Transition',
    accentHex: '#FACC15',
    homeAnchors: DIRECT_COUNTER_ANCHORS,
    defensiveLineShift: -0.11,
    attackPush: 0.14,
    defendPush: -0.20,
    pressersCount: 1,
    fullbackOverlap: 0.22,
    falseNineDrop: 0.0,
    wingCutInside: 0.10,
    passTempoMult: 0.94,
    oneTwoBias: 0.26,
    longSwitchBias: 0.52,
    counterBreakBias: 0.78,
    possessionWidth: 1.15,
    defendWidth: 0.70,
    sprintMult: 1.18,
    pressLineX: -0.10,
    tackleTurnoverChance: 0.22,
  },
  low_block: {
    key: 'low_block',
    label: 'Low Block',
    formationLabel: '5-4-1 Deep Shell',
    accentHex: '#94A3B8',
    homeAnchors: LOW_BLOCK_ANCHORS,
    defensiveLineShift: -0.22,
    attackPush: 0.04,
    defendPush: -0.28,
    pressersCount: 1,
    fullbackOverlap: 0.08,
    falseNineDrop: 0.0,
    wingCutInside: 0.0,
    passTempoMult: 1.14,
    oneTwoBias: 0.14,
    longSwitchBias: 0.58,
    counterBreakBias: 0.56,
    possessionWidth: 0.86,
    defendWidth: 0.60,
    sprintMult: 0.94,
    pressLineX: -0.34,
    tackleTurnoverChance: 0.21,
  },
};

export function resolveTacticalPhilosophyProfile(tacticLabel?: string): TacticalPhilosophy3DProfile {
  const s = (tacticLabel || '').trim().toLowerCase();
  if (/gegen|press|push\s*higher|all[\s-]*out\s*attack/.test(s)) return TACTICAL_PROFILES.gegenpress;
  if (/park|bus|low|catenaccio|defens|lock\s*down/.test(s)) return TACTICAL_PROFILES.low_block;
  if (/tiki|control|possess/.test(s)) return TACTICAL_PROFILES.tiki_taka;
  if (/counter|direct|vertical|lethal|wing/.test(s)) return TACTICAL_PROFILES.direct_counter;
  return TACTICAL_PROFILES.total_football;
}

const OPPONENT_BALANCED_PROFILE: TacticalPhilosophy3DProfile = {
  ...TACTICAL_PROFILES.total_football,
  label: 'Balanced',
  pressersCount: 2,
  defensiveLineShift: 0.0,
  attackPush: 0.16,
  defendPush: -0.08,
  fullbackOverlap: 0.28,
  falseNineDrop: 0.0,
  wingCutInside: 0.10,
  passTempoMult: 1.0,
  oneTwoBias: 0.36,
  longSwitchBias: 0.34,
  counterBreakBias: 0.42,
  possessionWidth: 1.02,
  defendWidth: 0.80,
  sprintMult: 1.0,
  pressLineX: 0.08,
  tackleTurnoverChance: 0.20,
};

/**
 * Applies the player's Tempo and Pressing tactical dials directly onto their active 3D
 * philosophy profile so switching dials immediately alters player line height, presser pack
 * size, pass speed, sprint urgency, and defensive compactness on the pitch.
 */
export function resolveEffectiveTacticalProfile(
  tacticLabel?: string,
  tacticalTempo?: TacticalTempo,
  tacticalPressing?: TacticalPressing
): TacticalPhilosophy3DProfile {
  const base = resolveTacticalPhilosophyProfile(tacticLabel);
  const tempo = tacticalTempo === 'aggressive' || tacticalTempo === 'cautious' ? tacticalTempo : 'balanced';
  const pressing = tacticalPressing === 'high' || tacticalPressing === 'low' ? tacticalPressing : 'mid';
  if (tempo === 'balanced' && pressing === 'mid') return base;

  const tempoPassMult = tempo === 'aggressive' ? 0.84 : tempo === 'cautious' ? 1.18 : 1.0;
  const tempoSprintMult = tempo === 'aggressive' ? 1.10 : tempo === 'cautious' ? 0.93 : 1.0;
  const tempoAttackShift = tempo === 'aggressive' ? 0.07 : tempo === 'cautious' ? -0.06 : 0.0;
  const tempoCounterDelta = tempo === 'aggressive' ? 0.14 : tempo === 'cautious' ? -0.10 : 0.0;
  const tempoWidthDelta = tempo === 'aggressive' ? 0.05 : tempo === 'cautious' ? -0.04 : 0.0;

  const pressLineShift = pressing === 'high' ? 0.12 : pressing === 'low' ? -0.14 : 0.0;
  const pressDefPushDelta = pressing === 'high' ? 0.09 : pressing === 'low' ? -0.10 : 0.0;
  const pressTriggerShift = pressing === 'high' ? 0.18 : pressing === 'low' ? -0.22 : 0.0;
  const pressTackleDelta = pressing === 'high' ? 0.05 : pressing === 'low' ? -0.02 : 0.0;
  const pressWidthDelta = pressing === 'high' ? -0.04 : pressing === 'low' ? -0.10 : 0.0;

  const pressersCount: 1 | 2 | 3 =
    pressing === 'high' ? 3 : pressing === 'low' ? 1 : base.pressersCount;

  return {
    ...base,
    defensiveLineShift: clampVal(base.defensiveLineShift + pressLineShift, -0.34, 0.30),
    attackPush: clampVal(base.attackPush + tempoAttackShift + (pressing === 'high' ? 0.05 : 0), -0.04, 0.34),
    defendPush: clampVal(base.defendPush + pressDefPushDelta, -0.36, 0.20),
    pressersCount,
    passTempoMult: clampVal(base.passTempoMult * tempoPassMult, 0.62, 1.38),
    counterBreakBias: clampVal(base.counterBreakBias + tempoCounterDelta, 0.12, 0.92),
    possessionWidth: clampVal(base.possessionWidth + tempoWidthDelta, 0.78, 1.24),
    defendWidth: clampVal(base.defendWidth + pressWidthDelta, 0.52, 0.96),
    sprintMult: clampVal(base.sprintMult * tempoSprintMult, 0.84, 1.34),
    pressLineX: clampVal(base.pressLineX + pressTriggerShift, -0.48, 0.66),
    tackleTurnoverChance: clampVal(base.tackleTurnoverChance + pressTackleDelta, 0.12, 0.34),
  };
}

/**
 * Deterministically maps a real match scoreline (homeGoals : awayGoals in pitch orientation)
 * to which side should score the next on-pitch goal celebration.
 * - Returns `null` for 0–0 draws (so players never fake goals in a goalless draw).
 * - Never awards a goal to a team with 0 goals on the scoreboard.
 * - Distributes multi-goal matches proportionally (e.g., 4–1 -> ~4 home goals per 1 away goal).
 */
export function resolveScorelineGoalSide(params: {
  homeGoals?: number;
  awayGoals?: number;
  goalSequenceIdx: number;
  forcedGoalSide?: 'home' | 'away' | null;
}): 'home' | 'away' | null {
  if (params.forcedGoalSide === 'home' || params.forcedGoalSide === 'away') {
    return params.forcedGoalSide;
  }
  const hasExplicitScore =
    typeof params.homeGoals === 'number' || typeof params.awayGoals === 'number';
  if (!hasExplicitScore) return 'home';

  const hGoals = Math.max(0, Math.floor(params.homeGoals ?? 0));
  const aGoals = Math.max(0, Math.floor(params.awayGoals ?? 0));
  const total = hGoals + aGoals;
  if (total === 0) return null;
  if (aGoals === 0) return 'home';
  if (hGoals === 0) return 'away';

  // Deterministic Bresenham-style proportional interleaving across each cycle of `total` goals
  const idx = ((Math.floor(params.goalSequenceIdx) % total) + total) % total;
  const prevHomeCount = Math.floor((idx * hGoals) / total);
  const nextHomeCount = Math.floor(((idx + 1) * hGoals) / total);
  return nextHomeCount > prevHomeCount ? 'home' : 'away';
}

const AWAY_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0.93, 0.0], // 0 GK
  [0.58, 0.68], // 1 LB
  [0.64, 0.24], // 2 LCB
  [0.64, -0.24], // 3 RCB
  [0.58, -0.68], // 4 RB
  [0.22, 0.32], // 5 LCM
  [0.28, 0.0], // 6 CDM
  [0.16, -0.34], // 7 RCM
  [-0.24, 0.66], // 8 LW
  [-0.24, -0.66], // 9 RW
  [-0.36, -0.02], // 10 ST
];

// Zero-allocation scratch buffers for multi-presser trap, rondo support & anti-clumping separation
const _presserIdx = [-1, -1, -1];
const _presserDist = [Infinity, Infinity, Infinity];
const _supportIdx = [-1, -1];
const _supportDist = [Infinity, Infinity];
const _targetHomeX = new Float32Array(11);
const _targetHomeZ = new Float32Array(11);
const _targetHomeY = new Float32Array(11);
const _targetHomeLambda = new Float32Array(11);
const _targetHomeArms = new Float32Array(11);
const _targetHomeDive = new Int8Array(11);
const _targetAwayX = new Float32Array(11);
const _targetAwayZ = new Float32Array(11);
const _targetAwayY = new Float32Array(11);
const _targetAwayLambda = new Float32Array(11);
const _targetAwayArms = new Float32Array(11);
const _targetAwayDive = new Int8Array(11);
const WARMUP_DRILLS: readonly WarmupDrillKind[] = ['jog', 'high_knees', 'shuffle', 'stretch'];

function launchBallFlight(
  sim: Match3DSimState,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  peakY: number,
  duration: number,
  curveZ: number,
  isShot: boolean,
  isGoalShot: boolean
): void {
  const b = sim.ball;
  b.inFlight = true;
  b.flightFromX = fromX;
  b.flightFromZ = fromZ;
  b.flightToX = toX;
  b.flightToZ = toZ;
  b.flightPeakY = peakY;
  b.flightProgress = 0;
  b.flightDuration = Math.max(0.24, duration);
  b.flightCurveZ = curveZ;
  b.isShot = isShot;
  b.isGoalShot = isGoalShot;

  // Populate aerodynamic quadratic/parabolic arc buffer for visual shot/cross trail
  const isGroundBall = !isShot && peakY < 0.65;
  for (let i = 0; i < b.trailCount; i++) {
    const f = i / (b.trailCount - 1);
    const travelF = isGroundBall ? 1 - Math.pow(1 - f, 1.32) : f;
    const inv = 1 - travelF;
    const bend = Math.sin(f * Math.PI) * curveZ;
    b.trailX[i] = fromX * inv + toX * travelF;
    b.trailZ[i] = fromZ * inv + toZ * travelF + bend;
    b.trailY[i] = 0.22 + (isGroundBall ? Math.sin(f * Math.PI) : 4 * f * (1 - f)) * peakY;
  }
}

function pickDribbleDestination(
  sim: Match3DSimState,
  carrier: Player3DRuntimeKinematics,
  attackDir: number,
  pitchHalfX: number,
  pitchHalfZ: number,
  tactic: TacticalPhilosophy3DProfile
): void {
  const rA = detRand(sim.seqCounter * 19.7 + sim.carrierIndex * 3.1 + 1.3);
  const rB = detRand(sim.seqCounter * 31.3 + sim.carrierIndex * 5.7 + 2.9);
  const isCounter = sim.counterTimer > 0;
  const carryDist = isCounter
    ? 4.4 + rA * 1.8
    : tactic.key === 'tiki_taka'
    ? 1.9 + rA * 1.4
    : 2.6 + rA * 2.1;

  // Wingers drive cleanly down the channel or cut diagonally inside; midfielders glide into open half-spaces
  let lateralDrift = (rB - 0.5) * 3.0;
  if (sim.carrierIndex === 8 || sim.carrierIndex === 9) {
    // Bias gently inside when deep in attacking third, or hold touchline width in buildup
    const inFinalThird = (carrier.x * attackDir) / pitchHalfX > 0.35;
    lateralDrift = inFinalThird
      ? -Math.sign(carrier.z || 1) * (1.2 + rB * 1.6)
      : Math.sign(carrier.z || (sim.carrierIndex === 8 ? -1 : 1)) * (0.4 + rB * 0.9);
  } else if (sim.carrierIndex <= 4) {
    lateralDrift = (rB - 0.5) * 1.6;
  }

  sim.dribbleTargetX = clampVal(
    carrier.x + attackDir * carryDist,
    -pitchHalfX * 0.84,
    pitchHalfX * 0.84
  );
  sim.dribbleTargetZ = clampVal(
    carrier.z + lateralDrift,
    -pitchHalfZ * 0.84,
    pitchHalfZ * 0.84
  );
}

/**
 * Second-order inertial athletic steering:
 * Players smoothly accelerate, curve into turns with realistic momentum, cruise up to maxSpeed,
 * and decelerate cleanly onto their destination — eliminating all first-order snappy jerking.
 */
function advancePlayerKinematics(
  p: Player3DRuntimeKinematics,
  tx: number,
  tz: number,
  ty: number,
  ballX: number,
  ballZ: number,
  urgencyLambda: number,
  dt: number,
  seeded: boolean
): void {
  if (!seeded) {
    p.x = tx;
    p.y = ty;
    p.z = tz;
    p.vx = 0;
    p.vz = 0;
    p.speed = 0;
  } else {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const dist = Math.hypot(dx, dz);

    // Map tactical urgency (4.0..11.8) to realistic pitch-scaled top sprint speeds (4.6..8.8 m/s)
    const maxSpeed = clampVal(2.4 + urgencyLambda * 0.56, 4.4, 8.8);
    // Smooth arrival braking radius prevents overshooting or twitching near the target
    const slowRadius = clampVal(maxSpeed * 0.38, 1.8, 3.0);
    let desiredVx = 0;
    let desiredVz = 0;
    if (dist > 0.08) {
      const arrivalScale = dist < slowRadius ? dist / slowRadius : 1.0;
      const desiredSpeed = maxSpeed * arrivalScale;
      desiredVx = (dx / dist) * desiredSpeed;
      desiredVz = (dz / dist) * desiredSpeed;
    }

    // Second-order velocity steering: continuous velocity & bounded athletic acceleration
    const accelLambda = clampVal(urgencyLambda * 0.92, 4.0, 9.8);
    const steerBlend = 1 - Math.exp(-accelLambda * dt);
    const dvx = (desiredVx - p.vx) * steerBlend;
    const dvz = (desiredVz - p.vz) * steerBlend;

    // Cap per-step acceleration/deceleration so direction reversals and role transitions carve smooth arcs
    const maxDeltaV = (10.5 + urgencyLambda * 0.82) * dt;
    const dvMag = Math.hypot(dvx, dvz);
    if (dvMag > maxDeltaV && dvMag > 1e-5) {
      const s = maxDeltaV / dvMag;
      p.vx += dvx * s;
      p.vz += dvz * s;
    } else {
      p.vx += dvx;
      p.vz += dvz;
    }

    // Physical sprint ceiling (role transitions decelerate smoothly via maxDeltaV instead of hard-clamping!)
    const physicalMaxSpeed = 8.9;
    const curSpd = Math.hypot(p.vx, p.vz);
    if (curSpd > physicalMaxSpeed && curSpd > 1e-5) {
      const s = physicalMaxSpeed / curSpd;
      p.vx *= s;
      p.vz *= s;
      p.speed = physicalMaxSpeed;
    } else {
      p.speed = curSpd;
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y = dampVal(p.y, ty, 9.5, dt);
  }

  // Smooth continuous blend between movement heading and ball-tracking gaze (no threshold snap!)
  const bx = ballX - p.x;
  const bz = ballZ - p.z;
  const ballFacing = bx * bx + bz * bz > 0.04 ? Math.atan2(bx, bz) : p.facing;
  let desiredFacing = ballFacing;
  if (p.speed > 0.55) {
    const moveFacing = Math.atan2(p.vx, p.vz);
    const moveWeight = clampVal((p.speed - 0.55) / 1.15, 0, 1);
    // Shortest-arc blend between ball gaze and movement direction
    let angleDiff = moveFacing - ballFacing;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    desiredFacing = ballFacing + angleDiff * moveWeight;
  }
  p.facing = seeded ? dampAngle(p.facing, desiredFacing, 7.2, dt) : desiredFacing;

  // Natural stride cadence coupled to actual turf velocity (halts smoothly when standing still)
  if (p.speed > 0.25) {
    const strideFreq = clampVal(p.speed * 1.75, 3.6, 13.5);
    p.stridePhase += dt * strideFreq;
  }

  if (p.kickTimer > 0) {
    p.kickTimer = Math.max(0, p.kickTimer - dt);
  }
}

function triggerCornerKickSetup(
  sim: Match3DSimState,
  attackingSide: 'home' | 'away',
  cornerSign: -1 | 1,
  pitchHalfX: number,
  pitchHalfZ: number
): void {
  const attackDir = attackingSide === 'home' ? 1 : -1;
  sim.possessionSide = attackingSide;
  sim.setPieceMode = 'corner';
  sim.setPieceCornerSign = cornerSign;
  sim.setPieceSpotX = attackDir * (pitchHalfX - 0.35);
  sim.setPieceSpotZ = cornerSign * (pitchHalfZ - 0.35);
  // Taker is the flank winger on that corner side
  sim.carrierIndex = (attackingSide === 'home' ? cornerSign < 0 : cornerSign > 0) ? 8 : 9;
  sim.receiverIndex = 10;
  sim.actionKind = 'corner_kick';
  sim.actionTimer = 0;
  sim.actionDuration = 1.25;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.passChainCount = 0;
  sim.firstTimeShotPending = false;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.22;
}

function triggerFreeKickSetup(
  sim: Match3DSimState,
  attackingSide: 'home' | 'away',
  sideSign: -1 | 1,
  pitchHalfX: number,
  pitchHalfZ: number
): void {
  const attackDir = attackingSide === 'home' ? 1 : -1;
  sim.possessionSide = attackingSide;
  sim.setPieceMode = 'free_kick';
  sim.setPieceCornerSign = sideSign;
  sim.setPieceSpotX = attackDir * pitchHalfX * 0.56;
  sim.setPieceSpotZ = sideSign * pitchHalfZ * 0.28;
  sim.carrierIndex = 7; // Playmaker dead-ball specialist
  sim.receiverIndex = 10;
  sim.actionKind = 'free_kick';
  sim.actionTimer = 0;
  sim.actionDuration = 1.32;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.passChainCount = 0;
  sim.firstTimeShotPending = false;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.22;
  // Flash a yellow (or rare red) referee card & trigger pitchside VAR glance on tactical fouls
  sim.cardFlashTimer = 1.75;
  sim.cardFlashType = resolveFoulCardType(detRand(sim.seqCounter * 13.7 + 0.5));
  sim.varReviewTimer = 1.9;
}

function triggerThrowInSetup(
  sim: Match3DSimState,
  attackingSide: 'home' | 'away',
  spotX: number,
  sideSign: -1 | 1,
  pitchHalfX: number,
  pitchHalfZ: number
): void {
  sim.possessionSide = attackingSide;
  sim.setPieceMode = 'throw_in';
  sim.setPieceCornerSign = sideSign;
  sim.setPieceSpotX = clampVal(spotX, -pitchHalfX * 0.78, pitchHalfX * 0.78);
  sim.setPieceSpotZ = sideSign * (pitchHalfZ - 0.12);
  // Fullback on that touchline takes the throw-in
  sim.carrierIndex = (attackingSide === 'home' ? sideSign < 0 : sideSign > 0) ? 1 : 4;
  sim.receiverIndex = (attackingSide === 'home' ? sideSign < 0 : sideSign > 0) ? 8 : 9;
  sim.actionKind = 'throw_in';
  sim.actionTimer = 0;
  sim.actionDuration = 1.05;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.passChainCount = 0;
  sim.firstTimeShotPending = false;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.85;
}

function triggerGoalKickSetup(
  sim: Match3DSimState,
  kickingSide: 'home' | 'away',
  pitchHalfX: number
): void {
  const kickDir = kickingSide === 'home' ? 1 : -1;
  sim.possessionSide = kickingSide;
  sim.setPieceMode = 'goal_kick';
  sim.setPieceCornerSign = 1;
  sim.setPieceSpotX = -kickDir * (pitchHalfX - 1.45);
  sim.setPieceSpotZ = 0.45;
  sim.carrierIndex = 0;
  sim.receiverIndex = 2;
  sim.actionKind = 'goal_kick';
  sim.actionTimer = 0;
  sim.actionDuration = 1.15;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.passChainCount = 0;
  sim.firstTimeShotPending = false;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.22;
}

function triggerOffsideSetup(
  sim: Match3DSimState,
  offendingSide: 'home' | 'away',
  spotX: number,
  spotZ: number,
  pitchHalfX: number,
  pitchHalfZ: number
): void {
  const restartSide: 'home' | 'away' = offendingSide === 'home' ? 'away' : 'home';
  sim.possessionSide = restartSide;
  sim.setPieceMode = 'offside';
  sim.setPieceSpotX = clampVal(spotX, -pitchHalfX * 0.72, pitchHalfX * 0.72);
  sim.setPieceSpotZ = clampVal(spotZ, -pitchHalfZ * 0.65, pitchHalfZ * 0.65);
  sim.carrierIndex = 2;
  sim.receiverIndex = 6;
  sim.actionKind = 'offside';
  sim.actionTimer = 0;
  sim.actionDuration = 1.18;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.passChainCount = 0;
  sim.firstTimeShotPending = false;
  sim.offsideFlagTimer = 1.85;
  // North-Right linesman (+1) flags offside in right half (+X); South-Left (-1) flags in left half (-X)
  sim.offsideFlagHalf = offendingSide === 'home' ? 1 : -1;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.22;
}

/**
 * Updates all touchline actors (2 FIFA diagonal Linesmen, 2 Head Coaches in Technical Areas,
 * Fourth Official with LED substitution board, and 4 animated Warming-Up Substitutes).
 * Strictly zero heap allocations per frame.
 */
function stepTouchlineActors(
  sim: Match3DSimState,
  pitchHalfX: number,
  pitchHalfZ: number,
  elapsedSec: number,
  dt: number,
  isLive: boolean,
  isOvalTrackBowl: boolean,
  userTactic: TacticalPhilosophy3DProfile,
  userSide: 'home' | 'away',
  homeGoals?: number,
  awayGoals?: number
): void {
  // 1. Compute live second-last defender offside lines for Home (defending -X) and Away (defending +X)
  let homeDeep1 = Infinity;
  let homeDeep2 = Infinity;
  let awayDeep1 = -Infinity;
  let awayDeep2 = -Infinity;
  for (let i = 0; i < 11; i++) {
    const hx = sim.home[i].x;
    if (hx < homeDeep1) {
      homeDeep2 = homeDeep1;
      homeDeep1 = hx;
    } else if (hx < homeDeep2) {
      homeDeep2 = hx;
    }
    const ax = sim.away[i].x;
    if (ax > awayDeep1) {
      awayDeep2 = awayDeep1;
      awayDeep1 = ax;
    } else if (ax > awayDeep2) {
      awayDeep2 = ax;
    }
  }
  const rawHomeOffside = clampVal(Math.min(homeDeep2, sim.ball.x), -pitchHalfX + 0.45, -0.35);
  const rawAwayOffside = clampVal(Math.max(awayDeep2, sim.ball.x), 0.35, pitchHalfX - 0.45);
  sim.homeOffsideLineX = sim.seeded ? dampVal(sim.homeOffsideLineX, rawHomeOffside, 4.5, dt) : rawHomeOffside;
  sim.awayOffsideLineX = sim.seeded ? dampVal(sim.awayOffsideLineX, rawAwayOffside, 4.5, dt) : rawAwayOffside;

  // 2. Two FIFA Diagonal Assistant Referees (Linesmen) with smooth inertial jogging
  // Index 0: North-Right (-Z touchline, x >= 0.35) tracking Away offside line
  // Index 1: South-Left  (+Z touchline, x <= -0.35) tracking Home offside line
  const lmNorth = sim.linesmen[0];
  const lmSouth = sim.linesmen[1];

  const lmNorthTargetX =
    sim.setPieceMode === 'corner' && sim.setPieceSpotX > 0 && sim.setPieceSpotZ < 0
      ? pitchHalfX - 0.45
      : clampVal(sim.awayOffsideLineX, 0.35, pitchHalfX - 0.35);
  const lmNorthTargetZ = -(pitchHalfZ + 0.22);

  const lmSouthTargetX =
    sim.setPieceMode === 'corner' && sim.setPieceSpotX < 0 && sim.setPieceSpotZ > 0
      ? -(pitchHalfX - 0.45)
      : clampVal(sim.homeOffsideLineX, -(pitchHalfX - 0.35), -0.35);
  const lmSouthTargetZ = pitchHalfZ + 0.22;

  for (let li = 0; li < 2; li++) {
    const lm = li === 0 ? lmNorth : lmSouth;
    const tx = li === 0 ? lmNorthTargetX : lmSouthTargetX;
    const tz = li === 0 ? lmNorthTargetZ : lmSouthTargetZ;
    if (!sim.seeded) {
      lm.x = tx;
      lm.z = tz;
      lm.vx = 0;
      lm.vz = 0;
      lm.speed = 0;
    } else {
      const dx = tx - lm.x;
      const desiredVx = clampVal(dx * 2.6, -5.2, 5.2);
      lm.vx = dampVal(lm.vx, desiredVx, 5.8, dt);
      lm.x += lm.vx * dt;
      lm.z = dampVal(lm.z, tz, 5.5, dt);
      lm.vz = 0;
      lm.speed = Math.abs(lm.vx);
    }
    // Always face onto the pitch (sidestepping/shuffling along touchline!)
    const pitchFacing = li === 0 ? 0 : Math.PI;
    lm.facing = sim.seeded ? dampAngle(lm.facing, pitchFacing, 8, dt) : pitchFacing;
    if (lm.speed > 0.22) {
      lm.stridePhase += dt * clampVal(lm.speed * 1.9, 4.0, 12.5);
    }

    // Dynamic flag signaling: offside (straight vertical 2.82), throw-in/corner/goal (horizontal 1.52)
    let wantFlagRaise = 0;
    let wantFlagAngle = 0;
    const isMyHalf = (li === 0 && sim.offsideFlagHalf === 1) || (li === 1 && sim.offsideFlagHalf === -1);
    if (sim.offsideFlagTimer > 0 && isMyHalf) {
      wantFlagRaise = 1;
      wantFlagAngle = 2.82;
    } else if (
      sim.setPieceMode === 'throw_in' &&
      ((li === 0 && sim.setPieceSpotZ < 0) || (li === 1 && sim.setPieceSpotZ > 0))
    ) {
      wantFlagRaise = 0.92;
      wantFlagAngle = 1.52;
    } else if (
      sim.setPieceMode === 'corner' &&
      ((li === 0 && sim.setPieceSpotX > 0) || (li === 1 && sim.setPieceSpotX < 0))
    ) {
      wantFlagRaise = 0.85;
      wantFlagAngle = 1.48;
    } else if (
      sim.celebrationTimer > 0 &&
      ((li === 0 && sim.celebrationSide === 'home') || (li === 1 && sim.celebrationSide === 'away'))
    ) {
      wantFlagRaise = 0.78;
      wantFlagAngle = 1.38;
    }
    lm.flagRaise = dampVal(lm.flagRaise, wantFlagRaise, 9.5, dt);
    lm.flagAngle = dampVal(lm.flagAngle, wantFlagAngle, 9.5, dt);
  }

  // 3. Two Head Coaches pacing inside their painted white Technical Areas (North touchline)
  const techZ = -(pitchHalfZ + 0.42);
  for (let ci = 0; ci < 2; ci++) {
    const coach = sim.coaches[ci];
    const isHomeCoach = ci === 0;
    const centerX = isHomeCoach ? -4.65 : 4.65;
    const ballBias = clampVal((sim.ball.x / pitchHalfX) * 0.92, -0.92, 0.92);
    const paceWave = Math.sin(elapsedSec * (isHomeCoach ? 0.68 : 0.56) + ci * 2.1) * 0.48;
    const tx = clampVal(centerX + ballBias + paceWave, centerX - 1.25, centerX + 1.25);
    const tz = techZ + Math.cos(elapsedSec * 0.85 + ci) * 0.08;

    const prevX = coach.x;
    const prevZ = coach.z;
    if (!sim.seeded) {
      coach.x = tx;
      coach.z = tz;
      coach.speed = 0;
    } else {
      coach.x = dampVal(coach.x, tx, 2.8, dt);
      coach.z = dampVal(coach.z, tz, 3.6, dt);
      const safeDt = Math.max(0.008, dt);
      coach.vx = (coach.x - prevX) / safeDt;
      coach.vz = (coach.z - prevZ) / safeDt;
      coach.speed = Math.hypot(coach.vx, coach.vz);
    }

    // Track the ball with head/body turn while staying oriented toward the pitch
    const desiredFacing = clampVal(Math.atan2(sim.ball.x - coach.x, Math.max(2.0, sim.ball.z - coach.z)), -0.78, 0.78);
    coach.facing = sim.seeded ? dampAngle(coach.facing, desiredFacing, 6.5, dt) : desiredFacing;
    coach.stridePhase += dt * (coach.speed > 0.15 ? clampVal(coach.speed * 3.2, 3.2, 8.5) : 0.8);

    // Expressive mood & gesture intensity driven by match flow, scoreline, and the user's actual side
    const isUserCoach = (isHomeCoach && userSide === 'home') || (!isHomeCoach && userSide === 'away');
    const isPressingTactic =
      isUserCoach && (userTactic.key === 'gegenpress' || userTactic.key === 'total_football' || userTactic.pressersCount >= 3);
    const coachGoalDiff =
      typeof homeGoals === 'number' || typeof awayGoals === 'number'
        ? (isHomeCoach ? (homeGoals ?? 0) - (awayGoals ?? 0) : (awayGoals ?? 0) - (homeGoals ?? 0))
        : 0;
    let mood: CoachGestureMood = 'calm';
    let targetIntensity = 0.28;
    let wantArmsUp = 0;

    if (sim.celebrationTimer > 0) {
      const scored = (isHomeCoach && sim.celebrationSide === 'home') || (!isHomeCoach && sim.celebrationSide === 'away');
      mood = scored ? 'celebrating' : 'frustrated';
      targetIntensity = 1.0;
      wantArmsUp = scored ? 1.0 : 0.15;
    } else if (coachGoalDiff <= -2 && sim.possessionSide !== (isHomeCoach ? 'home' : 'away')) {
      mood = 'frustrated';
      targetIntensity = 0.82;
    } else if (sim.actionKind === 'shot_on_goal' || sim.actionKind === 'counter_attack') {
      mood = 'pressing';
      targetIntensity = 0.88;
    } else if (sim.setPieceMode !== 'none' || isPressingTactic) {
      mood = isPressingTactic ? 'pressing' : 'directing';
      targetIntensity = isPressingTactic ? 0.72 : 0.56;
    } else {
      mood = isLive ? 'directing' : coachGoalDiff > 0 ? 'calm' : 'directing';
      targetIntensity = isLive ? 0.45 : coachGoalDiff < 0 ? 0.62 : 0.25;
    }

    coach.mood = mood;
    coach.gestureIntensity = dampVal(coach.gestureIntensity, targetIntensity, 4.5, dt);
    coach.gesturePhase += dt * (3.2 + coach.gestureIntensity * 4.4);
    coach.armsUp = dampVal(coach.armsUp, wantArmsUp, 7.5, dt);
    coach.celebrating = mood === 'celebrating';
  }

  // 4. Fourth Official centered between dugouts with glowing LED substitution / added-time board
  const fo = sim.fourthOfficial;
  const foTx = Math.sin(elapsedSec * 0.28) * 0.22;
  const foTz = -(pitchHalfZ + 0.60);
  fo.x = sim.seeded ? dampVal(fo.x, foTx, 3.0, dt) : foTx;
  fo.z = foTz;
  fo.facing = clampVal(Math.atan2(sim.ball.x - fo.x, Math.max(3.0, sim.ball.z - fo.z)), -0.55, 0.55);
  // Raise the glowing LED board periodically (e.g. every ~14s for 4.2s) during live play & pair with an active sub jog
  const subCycleIndex = Math.floor(elapsedSec / 14.0);
  const boardCycle = elapsedSec % 14.0;
  if (isLive && boardCycle > 9.5 && subCycleIndex !== sim.lastSubCycleIndex) {
    sim.lastSubCycleIndex = subCycleIndex;
    sim.activeSubDuration = 4.2;
    sim.activeSubTimer = 4.2;
    sim.activeSubSide = subCycleIndex % 2 === 0 ? 'home' : 'away';
  }
  const wantBoardUp = (isLive && (sim.activeSubTimer > 0 || (boardCycle > 9.5 && boardCycle < 12.8))) || sim.setPieceMode === 'throw_in' ? 1 : 0;
  fo.boardRaised = dampVal(fo.boardRaised, wantBoardUp, 6.0, dt);

  // 5. Four Animated Warming-Up Substitutes (2 Home in lime bibs North-Left, 2 Away in orange bibs North-Right)
  const warmupZBase = -(pitchHalfZ + (isOvalTrackBowl ? 1.14 : 0.76));
  const activeSubWarmupIdx = sim.activeSubSide === 'home' ? 0 : 2;
  for (let wi = 0; wi < sim.warmupSubs.length; wi++) {
    const sub = sim.warmupSubs[wi];
    const isHomeSub = sub.side === 'home';
    const laneCenter = isHomeSub ? -8.25 : 8.25;
    const laneOffset = wi % 2 === 0 ? -0.58 : 0.58;
    const laneZOffset = wi % 2 === 0 ? -0.10 : 0.12;

    // Cycle drills every 5.5 seconds with staggered offsets so each pair looks lively & natural
    const drillIdx = Math.floor((elapsedSec + wi * 2.15) / 5.5) % WARMUP_DRILLS.length;
    sub.drill = WARMUP_DRILLS[drillIdx];

    let tx = laneCenter + laneOffset;
    let tz = warmupZBase + laneZOffset;
    let desiredFacing = 0; // Face onto the pitch by default

    if (sim.activeSubTimer > 0 && wi === activeSubWarmupIdx) {
      const subProgress = 1 - sim.activeSubTimer / Math.max(0.1, sim.activeSubDuration);
      const target = computeSubJogTarget({
        progress01: subProgress,
        side: sim.activeSubSide,
        warmupZ: warmupZBase,
        pitchHalfZ,
      });
      tx = target.x;
      tz = target.z;
      desiredFacing = target.facing;
      sub.drill = 'jog';
      sub.drillPhase += dt * 11.2;
    } else if (sub.drill === 'jog') {
      const shuttle = Math.sin(elapsedSec * 1.35 + wi * 1.6);
      tx = clampVal(laneCenter + shuttle * 1.15 + laneOffset * 0.25, isHomeSub ? -9.55 : 6.95, isHomeSub ? -6.95 : 9.55);
      desiredFacing = Math.cos(elapsedSec * 1.35 + wi * 1.6) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      sub.drillPhase += dt * 9.5;
    } else if (sub.drill === 'high_knees') {
      const mini = Math.sin(elapsedSec * 0.9 + wi) * 0.35;
      tx = clampVal(laneCenter + laneOffset + mini, isHomeSub ? -9.55 : 6.95, isHomeSub ? -6.95 : 9.55);
      desiredFacing = 0;
      sub.drillPhase += dt * 11.5;
    } else if (sub.drill === 'shuffle') {
      const lat = Math.sin(elapsedSec * 2.1 + wi * 1.3) * 0.65;
      tx = clampVal(laneCenter + laneOffset * 0.5 + lat, isHomeSub ? -9.55 : 6.95, isHomeSub ? -6.95 : 9.55);
      desiredFacing = 0;
      sub.drillPhase += dt * 8.5;
    } else {
      // Stretch while watching play on the pitch
      desiredFacing = clampVal(Math.atan2(sim.ball.x - sub.x, Math.max(2.5, sim.ball.z - sub.z)), -0.65, 0.65);
      sub.drillPhase += dt * 2.4;
    }

    const prevX = sub.x;
    const prevZ = sub.z;
    if (!sim.seeded) {
      sub.x = tx;
      sub.z = tz;
      sub.speed = 0;
    } else {
      sub.x = dampVal(sub.x, tx, 4.8, dt);
      sub.z = dampVal(sub.z, tz, 6.0, dt);
      const safeDt = Math.max(0.008, dt);
      sub.vx = (sub.x - prevX) / safeDt;
      sub.vz = (sub.z - prevZ) / safeDt;
      sub.speed = Math.hypot(sub.vx, sub.vz);
    }
    sub.facing = sim.seeded ? dampAngle(sub.facing, desiredFacing, 8.0, dt) : desiredFacing;
    sub.stridePhase += dt * (sub.speed > 0.25 ? clampVal(sub.speed * 2.4, 5.2, 13.5) : 2.0);
  }
}

/**
 * Advances the continuous 3D football match simulation by `dt` seconds.
 */
export function stepMatch3DSimulation(
  sim: Match3DSimState,
  params: StepMatch3DParams
): void {
  const dt = clampVal(params.dt, 0.004, 0.05);
  const { pitchHalfX, pitchHalfZ, isLive, matchPhase, shootout } = params;
  const userTactic = resolveEffectiveTacticalProfile(
    params.tacticLabel,
    params.tacticalTempo,
    params.tacticalPressing
  );
  const userSide: 'home' | 'away' = params.userSideOnPitch ?? 'home';
  // Exact painted white goal line matching createPitchTexture (padX=28 on 1024px canvas)
  const goalLineX = pitchHalfX * (1 - 56 / 1024);
  // Resolve pitch-oriented goals (prefer explicit homeGoals/awayGoals; fall back to outcome)
  const hasMatchScoreline =
    typeof params.homeGoals === 'number' ||
    typeof params.awayGoals === 'number' ||
    Boolean(params.outcome);
  const resolvedHomeGoals = hasMatchScoreline
    ? Math.max(0, Math.floor(params.homeGoals ?? params.outcome?.userGoals ?? 0))
    : undefined;
  const resolvedAwayGoals = hasMatchScoreline
    ? Math.max(0, Math.floor(params.awayGoals ?? params.outcome?.oppGoals ?? 0))
    : undefined;
  const dom = computeMatch3DDominanceProfile({
    homeStrength: params.homeStrength,
    awayStrength: params.awayStrength,
    homeRank: params.homeRank,
    awayRank: params.awayRank,
    leagueTeamCount: params.leagueTeamCount,
    homeGoals: resolvedHomeGoals,
    awayGoals: resolvedAwayGoals,
    tactic: userTactic,
    userSideOnPitch: userSide,
    elapsedSec: params.elapsedSec,
  });

  // Decay net ripple, counter-attack momentum, and tackle timers
  if (sim.goalNetRippleTimer > 0) {
    sim.goalNetRippleTimer = Math.max(0, sim.goalNetRippleTimer - dt);
    if (sim.goalNetRippleTimer === 0) sim.goalNetRippleSide = 0;
  }
  if (sim.counterTimer > 0) {
    sim.counterTimer = Math.max(0, sim.counterTimer - dt);
  }
  if (sim.tackleFlashTimer > 0) {
    sim.tackleFlashTimer = Math.max(0, sim.tackleFlashTimer - dt);
  }
  if (sim.offsideFlagTimer > 0) {
    sim.offsideFlagTimer = Math.max(0, sim.offsideFlagTimer - dt);
    if (sim.offsideFlagTimer === 0) sim.offsideFlagHalf = 0;
  }
  if (sim.cardFlashTimer > 0) {
    sim.cardFlashTimer = Math.max(0, sim.cardFlashTimer - dt);
    if (sim.cardFlashTimer === 0) sim.cardFlashType = null;
  }
  if (sim.varReviewTimer > 0) {
    sim.varReviewTimer = Math.max(0, sim.varReviewTimer - dt);
  }
  if (sim.activeSubTimer > 0) {
    sim.activeSubTimer = Math.max(0, sim.activeSubTimer - dt);
  }

  // =========================================================================
  // 1. DEDICATED 3D PENALTY SHOOTOUT CHOREOGRAPHY
  // =========================================================================
  if (shootout?.active) {
    sim.actionKind = 'shootout';
    sim.setPieceMode = 'none';
    const choreo = computeLiveMatchChoreography({
      tactic: params.tacticLabel,
      phase: matchPhase,
      tick: params.subTick,
      isLive,
      outcome: params.outcome,
      shootout,
    });
    const mapU = (u: number) => (u / 200) * pitchHalfX;
    const mapV = (v: number) => (v / 120) * pitchHalfZ;
    const bx = mapU(choreo.ball.u);
    const bz = mapV(choreo.ball.v);
    const by = 0.22 + Math.max(0, choreo.ball.z * 0.28);

    sim.ball.x = sim.seeded ? dampVal(sim.ball.x, bx, 12, dt) : bx;
    sim.ball.y = sim.seeded ? dampVal(sim.ball.y, by, 12, dt) : by;
    sim.ball.z = sim.seeded ? dampVal(sim.ball.z, bz, 12, dt) : bz;
    sim.ball.inFlight = Boolean(choreo.shotTrajectory);
    sim.ball.isShot = Boolean(choreo.shotTrajectory);
    sim.ball.isGoalShot = Boolean(choreo.shotTrajectory?.isGoal);
    if (choreo.shotTrajectory) {
      const sx = mapU(choreo.shotTrajectory.fromU);
      const sz = mapV(choreo.shotTrajectory.fromV);
      const ex = mapU(choreo.shotTrajectory.toU);
      const ez = mapV(choreo.shotTrajectory.toV);
      const peak = Math.max(1.5, choreo.shotTrajectory.ctrlZ * 0.3);
      for (let i = 0; i < sim.ball.trailCount; i++) {
        const f = i / (sim.ball.trailCount - 1);
        sim.ball.trailX[i] = sx + (ex - sx) * f;
        sim.ball.trailZ[i] = sz + (ez - sz) * f;
        sim.ball.trailY[i] = 0.24 + Math.sin(f * Math.PI) * peak;
      }
    }

    for (let i = 0; i < 11; i++) {
      const hpNode = choreo.homePlayers[i];
      const hp = sim.home[i];
      if (hpNode && hp) {
        advancePlayerKinematics(
          hp,
          mapU(hpNode.u),
          mapV(hpNode.v),
          Math.max(0, hpNode.z * 0.16),
          sim.ball.x,
          sim.ball.z,
          8.5,
          dt,
          sim.seeded
        );
        hp.armsUp = dampVal(hp.armsUp, hpNode.pose === 'arms_up' ? 1 : 0, 8, dt);
        const diving = hpNode.pose === 'diving';
        hp.diveSign = diving ? (hpNode.v >= 0 ? 1 : -1) : 0;
        hp.diveBlend = dampVal(hp.diveBlend, diving ? 1 : 0, 10, dt);
        hp.celebrating = hpNode.pose === 'arms_up';
      }

      const apNode = choreo.awayPlayers[i];
      const ap = sim.away[i];
      if (apNode && ap) {
        advancePlayerKinematics(
          ap,
          mapU(apNode.u),
          mapV(apNode.v),
          Math.max(0, apNode.z * 0.16),
          sim.ball.x,
          sim.ball.z,
          8.5,
          dt,
          sim.seeded
        );
        ap.armsUp = dampVal(ap.armsUp, apNode.pose === 'arms_up' ? 1 : 0, 8, dt);
        const diving = apNode.pose === 'diving';
        ap.diveSign = diving ? (apNode.v >= 0 ? 1 : -1) : 0;
        ap.diveBlend = dampVal(ap.diveBlend, diving ? 1 : 0, 10, dt);
        ap.celebrating = apNode.pose === 'arms_up';
      }
    }

    advancePlayerKinematics(
      sim.referee,
      pitchHalfX * 0.52,
      -pitchHalfZ * 0.42,
      0,
      sim.ball.x,
      sim.ball.z,
      5.5,
      dt,
      sim.seeded
    );
    stepTouchlineActors(
      sim,
      pitchHalfX,
      pitchHalfZ,
      params.elapsedSec,
      dt,
      isLive,
      Boolean(params.isOvalTrackBowl),
      userTactic,
      userSide,
      resolvedHomeGoals,
      resolvedAwayGoals
    );
    sim.seeded = true;
    return;
  }

  // =========================================================================
  // 2. CONTINUOUS AUTONOMOUS LIVE FOOTBALL SIMULATION
  // =========================================================================
  // Natural broadcast football rhythm (no frenetic arcade speedup)
  const paceMult = isLive ? 1.08 : 0.92;

  // Smooth continuous possession & ball-focus filters so 22 players glide as cohesive units
  const targetPossBlend = sim.possessionSide === 'home' ? 1 : -1;
  sim.possessionBlend = sim.seeded
    ? dampVal(sim.possessionBlend, targetPossBlend, 1.65, dt)
    : targetPossBlend;
  sim.ballFocusX = sim.seeded ? dampVal(sim.ballFocusX, sim.ball.x, 2.4, dt) : sim.ball.x;
  sim.ballFocusZ = sim.seeded ? dampVal(sim.ballFocusZ, sim.ball.z, 2.4, dt) : sim.ball.z;
  if (sim.presserLockTimer > 0) sim.presserLockTimer = Math.max(0, sim.presserLockTimer - dt);
  if (sim.supportLockTimer > 0) sim.supportLockTimer = Math.max(0, sim.supportLockTimer - dt);

  // Detect live goal triggers from matchPhase or outcome changes
  const outcomeKey = params.outcome
    ? `${params.outcome.matchday ?? 0}-${params.outcome.userGoals ?? 0}-${params.outcome.oppGoals ?? 0}`
    : 'exhibition';
  const canScoreOnPitch = (side: 'home' | 'away'): boolean => {
    if (params.forcedGoalSide === side) return true;
    if (!hasMatchScoreline) return true;
    return side === 'home' ? (resolvedHomeGoals ?? 0) > 0 : (resolvedAwayGoals ?? 0) > 0;
  };
  const nextScheduledGoalSide = resolveScorelineGoalSide({
    homeGoals: resolvedHomeGoals,
    awayGoals: resolvedAwayGoals,
    goalSequenceIdx: sim.seqCounter,
    forcedGoalSide: params.forcedGoalSide ?? null,
  });
  const liveGoalRequested =
    isLive &&
    matchPhase === 'goal' &&
    sim.celebrationTimer <= 0 &&
    !sim.pendingGoalShot &&
    sim.actionKind !== 'shot_on_goal' &&
    nextScheduledGoalSide !== null &&
    (outcomeKey !== sim.lastOutcomeKey || params.subTick !== sim.lastSubTick);

  if (liveGoalRequested && nextScheduledGoalSide) {
    sim.lastOutcomeKey = outcomeKey;
    sim.lastSubTick = params.subTick;
    sim.setPieceMode = 'none';
    sim.oneTwoOriginIndex = -1;
    sim.firstTimeShotPending = false;
    const scoringSide: 'home' | 'away' = nextScheduledGoalSide;
    sim.possessionSide = scoringSide;
    const attackDir = scoringSide === 'home' ? 1 : -1;
    const scoringTeam = scoringSide === 'home' ? sim.home : sim.away;
    const finisherIdx = SHOOTER_POOL[sim.seqCounter % SHOOTER_POOL.length];
    const finisher = scoringTeam[finisherIdx];
    const finisherProg = (finisher.x * attackDir) / pitchHalfX;
    const alreadyInBox = sim.seeded && finisherProg >= 0.48 && Math.abs(finisher.z) <= pitchHalfZ * 0.46;

    sim.scorerIndex = finisherIdx;
    sim.celebrationSide = scoringSide;

    if (alreadyInBox) {
      // Finisher is already in the penalty area: fire a clinical strike cleanly inside the painted goal frame!
      sim.carrierIndex = finisherIdx;
      sim.pendingGoalShot = false;
      const targetGoalX = attackDir * (goalLineX + 0.66);
      const targetCornerZ = (detRand(sim.seqCounter * 7.3) > 0.5 ? 1 : -1) * (0.74 + detRand(sim.seqCounter * 11.7) * 0.58);
      finisher.kickTimer = 0.42;
      sim.actionKind = 'shot_on_goal';
      sim.actionTimer = 0;
      sim.actionDuration = 0.48;
      launchBallFlight(
        sim,
        finisher.x,
        finisher.z,
        targetGoalX,
        targetCornerZ,
        0.52 + detRand(sim.seqCounter * 5.1) * 0.68,
        0.42,
        (detRand(sim.seqCounter * 2.7) - 0.5) * 0.85,
        true,
        true
      );
    } else {
      // Realistic 2-stage goal build-up: slide an assist pass (cutback / through-ball) into the penalty box -> one-touch clinical finish!
      const assisterIdx =
        finisherIdx === 10
          ? sim.seqCounter % 2 === 0
            ? 8
            : 9
          : finisherIdx === 8 || finisherIdx === 9
          ? 7
          : 8;
      const assister = scoringTeam[assisterIdx];
      sim.carrierIndex = assisterIdx;
      sim.receiverIndex = finisherIdx;
      sim.pendingGoalShot = true;
      sim.pendingGoalSide = scoringSide;

      const assistFromX = sim.seeded
        ? clampVal(assister.x, attackDir > 0 ? 0.5 : -goalLineX * 0.86, attackDir > 0 ? goalLineX * 0.86 : -0.5)
        : attackDir * goalLineX * 0.54;
      const assistFromZ = sim.seeded ? assister.z : (detRand(sim.seqCounter * 3.1) > 0.5 ? 1 : -1) * pitchHalfZ * 0.52;
      const finishSpotX = attackDir * (goalLineX - (2.4 + detRand(sim.seqCounter * 9.3) * 2.1));
      const finishSpotZ = (detRand(sim.seqCounter * 6.7) - 0.5) * 3.4;
      const isWideAssist = Math.abs(assistFromZ) > pitchHalfZ * 0.36;

      assister.kickTimer = 0.36;
      sim.actionKind = isWideAssist ? 'cutback_cross' : 'through_ball';
      sim.actionTimer = 0;
      sim.actionDuration = 0.46;
      launchBallFlight(
        sim,
        assistFromX,
        assistFromZ,
        finishSpotX,
        finishSpotZ,
        isWideAssist ? 0.32 : 0.22,
        0.42,
        isWideAssist ? (assistFromZ > 0 ? -0.35 : 0.35) : 0,
        false,
        false
      );
    }
    sim.seqCounter++;
  }

  // Advance ball flight or trigger next football play action
  if (sim.celebrationTimer > 0) {
    sim.celebrationTimer = Math.max(0, sim.celebrationTimer - dt);
    sim.actionKind = 'goal_celebration';
    sim.setPieceMode = 'none';
    sim.pendingGoalShot = false;
    if (sim.celebrationTimer === 0) {
      // Kickoff reset at center spot with conceding side taking possession
      sim.possessionSide = sim.celebrationSide === 'home' ? 'away' : 'home';
      sim.carrierIndex = 6;
      sim.receiverIndex = 7;
      sim.oneTwoOriginIndex = -1;
      sim.counterTimer = 0;
      sim.firstTimeShotPending = false;
      sim.pendingGoalShot = false;
      sim.passChainCount = 0;
      sim.ball.inFlight = false;
      sim.ball.isShot = false;
      sim.ball.isGoalShot = false;
      sim.ball.x = 0;
      sim.ball.y = 0.22;
      sim.ball.z = 0;
      sim.actionKind = 'buildup_pass';
      sim.actionTimer = 0;
      sim.actionDuration = 0.55;
    }
  } else if (sim.ball.inFlight) {
    sim.ball.flightProgress += (dt * paceMult) / sim.ball.flightDuration;
    const f = clampVal(sim.ball.flightProgress, 0, 1);
    // Ground passes ease out naturally from turf friction; lofted balls follow parabolic gravity arcs
    const isGroundBall = !sim.ball.isShot && sim.ball.flightPeakY < 0.65;
    const travelF = isGroundBall ? 1 - Math.pow(1 - f, 1.32) : f;
    const inv = 1 - travelF;
    const bend = Math.sin(f * Math.PI) * sim.ball.flightCurveZ;
    sim.ball.x = sim.ball.flightFromX * inv + sim.ball.flightToX * travelF;
    sim.ball.z = sim.ball.flightFromZ * inv + sim.ball.flightToZ * travelF + bend;
    sim.ball.y = 0.22 + (isGroundBall ? Math.sin(f * Math.PI) : 4 * f * (1 - f)) * sim.ball.flightPeakY;

    // Spin visibly along flight vector
    const flightDx = sim.ball.flightToX - sim.ball.flightFromX;
    const flightDz = sim.ball.flightToZ - sim.ball.flightFromZ;
    sim.ball.spinX += dt * Math.sign(flightDz || 1) * (sim.ball.isShot ? 25 : 14);
    sim.ball.spinZ -= dt * Math.sign(flightDx || 1) * (sim.ball.isShot ? 25 : 14);

    if (f >= 1) {
      sim.ball.inFlight = false;
      sim.ball.y = 0.22;

      if (sim.ball.isShot) {
        if (sim.ball.isGoalShot) {
          // Ball hits the back of the net! Trigger ripple & celebration run!
          sim.goalNetRippleSide = sim.ball.flightToX > 0 ? 1 : -1;
          sim.goalNetRippleTimer = 1.1;
          sim.celebrationSide = sim.possessionSide;
          sim.celebrationStyle = resolveGoalCelebrationStyle(sim.seqCounter + params.subTick * 3);
          sim.varReviewTimer = 1.6;
          sim.celebrationTimer = isLive ? 2.65 : 2.8;
          sim.actionKind = 'goal_celebration';
          sim.setPieceMode = 'none';
          sim.pendingGoalShot = false;
        } else {
          // Goalkeeper save: corner kick, goal kick restart, OR clean keeper collection!
          const saveRoll = detRand(sim.seqCounter * 19.3 + params.subTick * 5.7);
          const attackingSide = sim.possessionSide;
          const defendingSide: 'home' | 'away' = attackingSide === 'home' ? 'away' : 'home';
          const attDom = attackingSide === 'home' ? dom.homeDominance : 1 - dom.homeDominance;
          // Dominant sieges win more corners / keep territorial pressure alive!
          const cornerThreshold = attDom >= 0.64 ? 0.52 : 0.28;
          if (saveRoll < cornerThreshold) {
            const cornerSign: -1 | 1 = sim.ball.flightToZ >= 0 ? 1 : -1;
            triggerCornerKickSetup(sim, attackingSide, cornerSign, goalLineX, pitchHalfZ * (1 - 48 / 680));
          } else if (saveRoll < cornerThreshold + 0.20) {
            triggerGoalKickSetup(sim, defendingSide, goalLineX);
          } else {
            sim.possessionSide = defendingSide;
            sim.passChainCount = 0;
            sim.carrierIndex = 0; // Keeper collects cleanly
            sim.actionKind = 'keeper_save';
            sim.actionTimer = 0;
            sim.actionDuration = 0.52;
            sim.setPieceMode = 'none';
          }
        }
        sim.ball.isShot = false;
        sim.ball.isGoalShot = false;
      } else {
        // Receiver collects pass/cross/corner!
        const prevAction = sim.actionKind;
        sim.carrierIndex = sim.receiverIndex;
        sim.setPieceMode = 'none';
        sim.passChainCount++;

        if (sim.pendingGoalShot && sim.possessionSide === sim.pendingGoalSide) {
          // Stage 2 of realistic live goal: clinical one-touch box finish inside the posts & under the crossbar!
          sim.pendingGoalShot = false;
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const striker = team[sim.carrierIndex];
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          const rFin = detRand(sim.seqCounter * 11.3 + 5.7);
          const cornerZ = (rFin > 0.5 ? 1 : -1) * (0.76 + detRand(sim.seqCounter * 6.1) * 0.58);
          sim.scorerIndex = sim.carrierIndex;
          striker.kickTimer = 0.42;
          sim.actionKind = 'shot_on_goal';
          sim.seqCounter++;
          launchBallFlight(
            sim,
            sim.ball.x,
            sim.ball.z,
            attackDir * (goalLineX + 0.66),
            cornerZ,
            0.48 + rFin * 0.72,
            0.40,
            (rFin - 0.5) * 0.75,
            true,
            true
          );
        } else if (sim.firstTimeShotPending || prevAction === 'corner_kick' || prevAction === 'cutback_cross') {
          // Immediate one-touch header or volley finish off a corner or cutback!
          sim.firstTimeShotPending = false;
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const striker = team[sim.carrierIndex];
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          const rShot = detRand(sim.seqCounter * 17.9 + 2.3);
          const isGoalStrike =
            !isLive && canScoreOnPitch(sim.possessionSide) && nextScheduledGoalSide === sim.possessionSide && rShot < 0.24;
          const cornerZ = (rShot > 0.5 ? 1 : -1) * (0.72 + detRand(sim.seqCounter * 8.1) * 0.64);
          sim.scorerIndex = sim.carrierIndex;
          striker.kickTimer = 0.42;
          sim.actionKind = 'shot_on_goal';
          sim.seqCounter++;
          launchBallFlight(
            sim,
            sim.ball.x,
            sim.ball.z,
            isGoalStrike ? attackDir * (goalLineX + 0.62) : attackDir * (goalLineX - 0.36),
            cornerZ,
            prevAction === 'corner_kick' ? 1.15 : 0.62 + rShot * 0.65,
            0.44,
            (rShot - 0.5) * 0.75,
            true,
            isGoalStrike
          );
        } else if (sim.oneTwoOriginIndex >= 0 && sim.oneTwoOriginIndex !== sim.carrierIndex) {
          // Crisp return wall-pass to complete the 1-2 triangle!
          const returnIdx = sim.oneTwoOriginIndex;
          sim.oneTwoOriginIndex = -1;
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const carrier = team[sim.carrierIndex];
          const recv = team[returnIdx];
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          sim.receiverIndex = returnIdx;
          carrier.kickTimer = 0.30;
          sim.actionKind = 'one_two_pass';
          const leadX = clampVal(recv.x + attackDir * 2.2, -goalLineX * 0.88, goalLineX * 0.88);
          const leadZ = clampVal(recv.z, -pitchHalfZ * 0.84, pitchHalfZ * 0.84);
          const dist12 = Math.hypot(leadX - sim.ball.x, leadZ - sim.ball.z);
          launchBallFlight(sim, sim.ball.x, sim.ball.z, leadX, leadZ, 0.22, clampVal(dist12 / 14.5, 0.38, 0.62), 0, false, false);
        } else if (sim.counterTimer > 0) {
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          const activeTactic = sim.possessionSide === userSide ? userTactic : OPPONENT_BALANCED_PROFILE;
          pickDribbleDestination(sim, team[sim.carrierIndex], attackDir, pitchHalfX, pitchHalfZ, activeTactic);
          sim.actionKind = 'counter_attack';
          sim.actionTimer = 0;
          sim.actionDuration = 0.56 + detRand(sim.seqCounter * 4.3) * 0.34;
        } else {
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          const activeTactic = sim.possessionSide === userSide ? userTactic : OPPONENT_BALANCED_PROFILE;
          pickDribbleDestination(sim, team[sim.carrierIndex], attackDir, pitchHalfX, pitchHalfZ, activeTactic);
          sim.actionKind = 'dribble_run';
          sim.actionTimer = 0;
          const tempoMult = sim.possessionSide === userSide ? userTactic.passTempoMult : 1.0;
          const possDom = sim.possessionSide === 'home' ? dom.homeDominance : 1 - dom.homeDominance;
          const pressRushMult = possDom < 0.36 ? 0.64 : 1.0;
          sim.actionDuration =
            (0.72 + detRand(sim.seqCounter * 5.7) * 0.52) *
            clampVal(tempoMult, 0.78, 1.15) *
            pressRushMult;
        }
      }
    }
  } else {
    // Player is carrying/dribbling, setting up a set-piece, or holding the ball before next decision
    sim.actionTimer += dt * paceMult;
    const team = sim.possessionSide === 'home' ? sim.home : sim.away;
    const carrier = team[sim.carrierIndex];
    const attackDir = sim.possessionSide === 'home' ? 1 : -1;

    if (sim.setPieceMode !== 'none') {
      // Ball rests cleanly on the dead-ball spot during brief tactical setup
      sim.ball.x = sim.setPieceSpotX;
      sim.ball.z = sim.setPieceSpotZ;
      sim.ball.y = 0.22;
    } else {
      // Ball stays crisply at carrier's leading boot while dribbling
      const leadX = carrier.x + Math.sin(carrier.facing) * 0.46;
      const leadZ = carrier.z + Math.cos(carrier.facing) * 0.46;
      sim.ball.x = sim.seeded ? dampVal(sim.ball.x, leadX, 18, dt) : leadX;
      sim.ball.z = sim.seeded ? dampVal(sim.ball.z, leadZ, 18, dt) : leadZ;
      sim.ball.y = 0.22 + Math.abs(Math.sin(carrier.stridePhase)) * 0.05;
      sim.ball.spinZ -= dt * carrier.vx * 2.2;
      sim.ball.spinX += dt * carrier.vz * 2.2;
    }

    if (sim.actionTimer >= sim.actionDuration) {
      sim.actionTimer = 0;
      sim.seqCounter++;
      const r = detRand(sim.seqCounter * 13.7 + params.subTick * 3.1);
      const r2 = detRand(sim.seqCounter * 29.1 + 4.2);
      const r3 = detRand(sim.seqCounter * 43.9 + 7.1);

      const forwardProgress = (carrier.x * attackDir) / goalLineX; // -1 own box -> +1 opp box
      const isUserPoss = sim.possessionSide === userSide;
      const sideDom = sim.possessionSide === 'home' ? dom.homeDominance : 1 - dom.homeDominance;
      const sideTurnoverChance = sim.possessionSide === 'home' ? dom.homeTurnoverChance : dom.awayTurnoverChance;
      const sideMinPasses =
        sim.possessionSide === 'home' ? dom.homeMinPassesBeforeTurnover : dom.awayMinPassesBeforeTurnover;
      const sideCounterBias = sim.possessionSide === 'home' ? dom.homeCounterBreakBias : dom.awayCounterBreakBias;

      if (sim.setPieceMode === 'corner') {
        // Whip an inswinging corner kick into the crowded penalty box!
        const targetIdx = r < 0.55 ? 10 : r < 0.8 ? 2 : 3;
        sim.receiverIndex = targetIdx;
        const boxTargetX = attackDir * goalLineX * (0.76 + r2 * 0.1);
        const boxTargetZ = (r2 - 0.5) * 3.8;
        carrier.kickTimer = 0.44;
        sim.actionKind = 'corner_kick';
        sim.firstTimeShotPending = true;
        launchBallFlight(
          sim,
          sim.setPieceSpotX,
          sim.setPieceSpotZ,
          boxTargetX,
          boxTargetZ,
          2.65 + r * 0.7,
          0.74,
          -sim.setPieceCornerSign * 1.15,
          false,
          false
        );
      } else if (sim.setPieceMode === 'free_kick') {
        // Curl a dipping free kick around the 3-man wall toward the corner!
        const isGoalStrike =
          !isLive && canScoreOnPitch(sim.possessionSide) && nextScheduledGoalSide === sim.possessionSide && r < 0.22;
        const targetGoalX = isGoalStrike ? attackDir * (goalLineX + 0.62) : attackDir * (goalLineX - 0.36);
        const cornerZ = -sim.setPieceCornerSign * (0.88 + r2 * 0.48);
        sim.scorerIndex = sim.carrierIndex;
        carrier.kickTimer = 0.46;
        sim.actionKind = 'free_kick';
        sim.setPieceMode = 'none';
        launchBallFlight(
          sim,
          sim.setPieceSpotX,
          sim.setPieceSpotZ,
          targetGoalX,
          cornerZ,
          isGoalStrike ? 1.18 + r2 * 0.25 : 1.85 + r2 * 0.45,
          0.54,
          sim.setPieceCornerSign * 1.35,
          true,
          isGoalStrike
        );
      } else if (sim.setPieceMode === 'throw_in') {
        // Overhead throw-in down the line or into central midfield
        const targetIdx = r < 0.55 ? (sim.setPieceCornerSign < 0 ? 8 : 9) : 6;
        sim.receiverIndex = targetIdx;
        const recv = team[targetIdx];
        sim.setPieceMode = 'none';
        sim.actionKind = 'buildup_pass';
        carrier.kickTimer = 0.25;
        const tx = clampVal(recv.x + attackDir * 1.1, -goalLineX * 0.85, goalLineX * 0.85);
        const tz = clampVal(recv.z * 0.85, -pitchHalfZ * 0.78, pitchHalfZ * 0.78);
        launchBallFlight(sim, sim.setPieceSpotX, sim.setPieceSpotZ, tx, tz, 1.35, 0.50, 0, false, false);
      } else if (sim.setPieceMode === 'goal_kick') {
        // Tactic & dominance-aware Goal Kick: short build-out from split CBs vs hurried long clearance under heavy press!
        const underHeavySiege = sideDom < 0.36;
        const shortBuildout = !underHeavySiege && (
          isUserPoss
            ? userTactic.key === 'tiki_taka' || userTactic.key === 'total_football' || r < 0.42
            : sideDom > 0.52 || r < 0.42
        );
        sim.setPieceMode = 'none';
        carrier.kickTimer = 0.42;
        if (shortBuildout) {
          const cbIdx = r2 < 0.5 ? 2 : 3;
          sim.receiverIndex = cbIdx;
          const recv = team[cbIdx];
          sim.actionKind = 'buildup_pass';
          launchBallFlight(sim, sim.setPieceSpotX, sim.setPieceSpotZ, recv.x, recv.z, 0.28, 0.46, 0, false, false);
        } else if (underHeavySiege && r < 0.70) {
          // Pressured long clearance easily recycled by the dominant team's high defensive line!
          const oppSide: 'home' | 'away' = sim.possessionSide === 'home' ? 'away' : 'home';
          const oppTeam = oppSide === 'home' ? sim.home : sim.away;
          const interceptIdx = r2 < 0.5 ? 6 : 2;
          sim.possessionSide = oppSide;
          sim.passChainCount = 0;
          sim.receiverIndex = interceptIdx;
          sim.actionKind = 'long_switch';
          const rec = oppTeam[interceptIdx];
          launchBallFlight(sim, sim.setPieceSpotX, sim.setPieceSpotZ, rec.x, rec.z, 3.05, 0.82, (r3 - 0.5) * 0.5, false, false);
        } else {
          const targetIdx = r2 < 0.5 ? 10 : r2 < 0.75 ? 8 : 9;
          sim.receiverIndex = targetIdx;
          const recv = team[targetIdx];
          sim.actionKind = 'long_switch';
          const launchX = clampVal(recv.x + attackDir * 2.2, -goalLineX * 0.65, goalLineX * 0.65);
          launchBallFlight(sim, sim.setPieceSpotX, sim.setPieceSpotZ, launchX, recv.z, 3.15, 0.84, (r3 - 0.5) * 0.6, false, false);
        }
      } else if (sim.setPieceMode === 'offside') {
        // Indirect free-kick restart after linesman offside call
        const targetIdx = r < 0.5 ? 6 : 5;
        sim.receiverIndex = targetIdx;
        const recv = team[targetIdx];
        sim.setPieceMode = 'none';
        sim.actionKind = 'buildup_pass';
        carrier.kickTimer = 0.36;
        launchBallFlight(sim, sim.setPieceSpotX, sim.setPieceSpotZ, recv.x, recv.z, 0.75, 0.55, 0, false, false);
      } else if (sim.actionKind === 'keeper_save') {
        if (sideDom < 0.36 && r < 0.62) {
          // Pinned keeper punts long under relentless siege; dominant opponent wins the second ball at halfway
          const oppSide: 'home' | 'away' = sim.possessionSide === 'home' ? 'away' : 'home';
          const oppTeam = oppSide === 'home' ? sim.home : sim.away;
          const interceptIdx = r2 < 0.5 ? 6 : 5;
          sim.possessionSide = oppSide;
          sim.passChainCount = 0;
          sim.receiverIndex = interceptIdx;
          carrier.kickTimer = 0.42;
          sim.actionKind = 'long_switch';
          const rec = oppTeam[interceptIdx];
          launchBallFlight(sim, sim.ball.x, sim.ball.z, rec.x, rec.z, 2.95, 0.78, (r3 - 0.5) * 0.4, false, false);
        } else if (r < sideCounterBias * 0.75) {
          // Explosive quick keeper counter-attack throw/punt straight to sprinting wingers or striker!
          const nextIdx = r2 < 0.38 ? 8 : r2 < 0.76 ? 9 : 10;
          sim.receiverIndex = nextIdx;
          const recv = team[nextIdx];
          carrier.kickTimer = 0.40;
          sim.counterTimer = isUserPoss && userTactic.key === 'direct_counter' ? 3.2 : 2.4;
          sim.actionKind = 'counter_attack';
          const launchX = clampVal(recv.x + attackDir * 3.2, -goalLineX * 0.78, goalLineX * 0.78);
          launchBallFlight(sim, sim.ball.x, sim.ball.z, launchX, recv.z, 2.65, 0.74, (r3 - 0.5) * 0.7, false, false);
        } else {
          // Calm short build-out to fullback or holding midfielder
          const nextIdx = r < 0.68 ? 1 : r < 0.88 ? 4 : 6;
          sim.receiverIndex = nextIdx;
          const recv = team[nextIdx];
          carrier.kickTimer = 0.36;
          sim.actionKind = 'buildup_pass';
          launchBallFlight(sim, sim.ball.x, sim.ball.z, recv.x, recv.z, 0.85, 0.58, 0.2, false, false);
        }
      } else if (
        forwardProgress > 0.54 &&
        Math.abs(carrier.z) < pitchHalfZ * 0.48 &&
        (r < (sideDom >= 0.62 ? 0.30 : 0.48) || matchPhase === 'shot')
      ) {
        // Close/mid-box clinical strike on goal (strictly inside painted goalposts & under crossbar!)
        const targetGoalX = attackDir * (goalLineX + 0.62);
        const cornerZ = (r2 > 0.5 ? 1 : -1) * (0.72 + detRand(sim.seqCounter * 4.1) * 0.64);
        const isExhibitionGoal =
          !isLive &&
          canScoreOnPitch(sim.possessionSide) &&
          nextScheduledGoalSide === sim.possessionSide &&
          r < (sideDom >= 0.62 ? 0.28 : 0.20);
        const isGoalStrike =
          (isLive && matchPhase === 'goal' && canScoreOnPitch(sim.possessionSide)) || isExhibitionGoal;

        sim.scorerIndex = sim.carrierIndex;
        carrier.kickTimer = 0.44;
        sim.actionKind = 'shot_on_goal';
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          isGoalStrike ? targetGoalX : attackDir * (goalLineX - 0.36),
          cornerZ,
          isGoalStrike ? 0.58 + r2 * 0.68 : 0.85 + r2 * 0.85,
          0.44,
          (r - 0.5) * 0.95,
          true,
          isGoalStrike
        );
      } else if (
        forwardProgress > 0.24 &&
        forwardProgress <= 0.52 &&
        Math.abs(carrier.z) < pitchHalfZ * 0.48 &&
        sim.carrierIndex >= 5 &&
        r < (sideDom >= 0.64 ? 0.14 : 0.20)
      ) {
        // Dipping curling strike from outside the D!
        const isGoalStrike =
          !isLive && canScoreOnPitch(sim.possessionSide) && nextScheduledGoalSide === sim.possessionSide && r2 < 0.16;
        const targetGoalX = isGoalStrike ? attackDir * (goalLineX + 0.60) : attackDir * (goalLineX - 0.36);
        const cornerZ = (r3 > 0.5 ? 1 : -1) * (0.82 + r2 * 0.52);
        sim.scorerIndex = sim.carrierIndex;
        carrier.kickTimer = 0.46;
        sim.actionKind = 'long_shot';
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetGoalX,
          cornerZ,
          isGoalStrike ? 1.02 + r2 * 0.34 : 1.75 + r2 * 0.65,
          0.54,
          (carrier.z >= 0 ? -1 : 1) * (1.05 + r3 * 0.45),
          true,
          isGoalStrike
        );
      } else if (
        Math.abs(carrier.z) > pitchHalfZ * 0.44 &&
        forwardProgress > 0.24 &&
        r < (sideDom >= 0.62 ? 0.44 : 0.68)
      ) {
        if (forwardProgress > 0.44 && r < 0.48) {
          // Sharp low driven byline cutback to the penalty spot for an arriving striker/midfielder!
          const nextIdx = r2 < 0.58 ? 10 : 7;
          sim.receiverIndex = nextIdx;
          const cutX = attackDir * goalLineX * 0.68;
          const cutZ = (r2 - 0.5) * 2.4;
          carrier.kickTimer = 0.38;
          sim.actionKind = 'cutback_cross';
          sim.firstTimeShotPending = true;
          launchBallFlight(sim, sim.ball.x, sim.ball.z, cutX, cutZ, 0.26, 0.40, 0, false, false);
        } else {
          // Lofted parabolic far-post cross into the box!
          const nextIdx = r < 0.65 ? 10 : carrier.z < 0 ? 9 : 8;
          sim.receiverIndex = nextIdx;
          const boxTargetX = attackDir * goalLineX * (0.70 + r2 * 0.12);
          const boxTargetZ = (r2 - 0.5) * 4.2;
          carrier.kickTimer = 0.4;
          sim.actionKind = 'wing_cross';
          sim.firstTimeShotPending = r3 < 0.45;
          launchBallFlight(
            sim,
            sim.ball.x,
            sim.ball.z,
            boxTargetX,
            boxTargetZ,
            2.35 + r * 0.75,
            0.70,
            attackDir * (carrier.z > 0 ? -0.85 : 0.85),
            false,
            false
          );
        }
      } else if (forwardProgress > 0.16 && forwardProgress < 0.50 && sim.passChainCount >= 2 && r > 0.92 && r2 < 0.42) {
        // Tactical foul outside the penalty area -> Direct curling Free Kick!
        const sideSign: -1 | 1 = carrier.z >= 0 ? 1 : -1;
        triggerFreeKickSetup(sim, sim.possessionSide, sideSign, goalLineX, pitchHalfZ);
      } else if (Math.abs(carrier.z) > pitchHalfZ * 0.68 && sim.passChainCount >= 2 && r > 0.88 && r2 < 0.44) {
        // Ball deflected over the sideline during a touchline duel -> Authentic Throw-In!
        const sideSign: -1 | 1 = carrier.z >= 0 ? 1 : -1;
        const nextSide: 'home' | 'away' = r3 < (0.45 + sideDom * 0.25) ? sim.possessionSide : sim.possessionSide === 'home' ? 'away' : 'home';
        triggerThrowInSetup(sim, nextSide, carrier.x, sideSign, goalLineX, pitchHalfZ);
      } else if (forwardProgress > 0.36 && sim.carrierIndex >= 8 && sim.passChainCount >= 2 && r > 0.92 && r2 >= 0.44) {
        // Striker caught marginally ahead of the last defender -> Linesman raises Offside Flag!
        triggerOffsideSetup(sim, sim.possessionSide, carrier.x, carrier.z, goalLineX, pitchHalfZ);
      } else if (
        (sim.passChainCount >= sideMinPasses && r < sideTurnoverChance && (forwardProgress > -0.35 || sideDom < 0.40)) ||
        (sideDom < 0.36 && forwardProgress < -0.10 && r < 0.46)
      ) {
        // Active defensive tackle / high-press turnover scaled by real team strength, league standing & tactical press!
        sim.possessionSide = sim.possessionSide === 'home' ? 'away' : 'home';
        sim.passChainCount = 0;
        sim.presserLockTimer = 0;
        sim.supportLockTimer = 0;
        const newTeam = sim.possessionSide === 'home' ? sim.home : sim.away;
        const newAttackDir = sim.possessionSide === 'home' ? 1 : -1;
        let closestIdx = 6;
        let bestDist = Infinity;
        for (let idx = 1; idx < 11; idx++) {
          const d = Math.hypot(newTeam[idx].x - sim.ball.x, newTeam[idx].z - sim.ball.z);
          if (d < bestDist) {
            bestDist = d;
            closestIdx = idx;
          }
        }
        sim.carrierIndex = closestIdx;
        sim.receiverIndex = closestIdx === 10 ? 8 : 10;
        sim.oneTwoOriginIndex = -1;
        sim.tackleFlashTimer = 0.28;
        newTeam[closestIdx].kickTimer = 0.28;
        const newIsUser = sim.possessionSide === userSide;
        pickDribbleDestination(
          sim,
          newTeam[closestIdx],
          newAttackDir,
          pitchHalfX,
          pitchHalfZ,
          newIsUser ? userTactic : OPPONENT_BALANCED_PROFILE
        );
        const breakChance = sim.possessionSide === 'home' ? dom.homeCounterBreakBias : dom.awayCounterBreakBias;
        const newTempo = newIsUser ? userTactic.passTempoMult : 1.0;
        if (r2 < breakChance) {
          // Immediately spring a vertical counter-attack breakaway!
          sim.counterTimer = newIsUser && (userTactic.key === 'direct_counter' || userTactic.key === 'low_block') ? 3.6 : 2.8;
          sim.actionKind = 'counter_attack';
          sim.actionDuration = 0.48 * newTempo;
        } else {
          sim.actionKind = 'tackle_turnover';
          sim.actionDuration = 0.62 * newTempo;
        }
      } else if (
        (sim.carrierIndex === 1 || sim.carrierIndex === 4 || sim.carrierIndex === 8 || sim.carrierIndex === 9) &&
        Math.abs(carrier.z) > pitchHalfZ * 0.36 &&
        r < (isUserPoss ? userTactic.longSwitchBias : 0.36)
      ) {
        // Sweeping diagonal cross-field Long Switch to the opposite flank!
        const farWingIdx = carrier.z < 0 ? (r2 < 0.65 ? 9 : 4) : (r2 < 0.65 ? 8 : 1);
        sim.receiverIndex = farWingIdx;
        const recv = team[farWingIdx];
        const targetX = clampVal(recv.x + attackDir * 2.0, -goalLineX * 0.85, goalLineX * 0.85);
        const targetZ = clampVal(
          carrier.z < 0 ? pitchHalfZ * 0.68 : -pitchHalfZ * 0.68,
          -pitchHalfZ * 0.84,
          pitchHalfZ * 0.84
        );
        carrier.kickTimer = 0.42;
        sim.actionKind = 'long_switch';
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetX,
          targetZ,
          2.85 + r2 * 0.55,
          0.94,
          (carrier.z < 0 ? -0.7 : 0.7),
          false,
          false
        );
      } else if (
        sim.carrierIndex >= 5 &&
        sim.carrierIndex <= 9 &&
        r < (isUserPoss ? userTactic.oneTwoBias : sideDom >= 0.62 ? 0.54 : 0.42)
      ) {
        // Crisp Tiki-Taka / fluid One-Two wall-pass triangle!
        const partnerIdx =
          sim.carrierIndex === 5
            ? 8
            : sim.carrierIndex === 7
            ? 9
            : sim.carrierIndex === 6
            ? 7
            : 10;
        sim.oneTwoOriginIndex = sim.carrierIndex;
        sim.receiverIndex = partnerIdx;
        const recv = team[partnerIdx];
        carrier.kickTimer = 0.28;
        sim.actionKind = 'one_two_pass';
        const tempo = isUserPoss ? userTactic.passTempoMult : 1.0;
        const targetX = clampVal(recv.x + attackDir * 0.9, -goalLineX * 0.88, goalLineX * 0.88);
        const targetZ = clampVal(recv.z, -pitchHalfZ * 0.84, pitchHalfZ * 0.84);
        const dist12 = Math.hypot(targetX - sim.ball.x, targetZ - sim.ball.z);
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetX,
          targetZ,
          0.18,
          clampVal((dist12 / 14.0) * tempo, 0.36, 0.62),
          0,
          false,
          false
        );
      } else {
        // Crisp progressive passing sequence, siege box-recycling, or vertical counter release
        const isDirectLong =
          isUserPoss &&
          (userTactic.key === 'direct_counter' || userTactic.key === 'low_block') &&
          sim.carrierIndex <= 6 &&
          r2 < 0.66;
        // Heavily pinned underdog hoofing a pressured long ball often loses the aerial duel to the dominant side's CB/DM
        if (sideDom < 0.32 && isDirectLong && r3 < 0.44) {
          const oppSide: 'home' | 'away' = sim.possessionSide === 'home' ? 'away' : 'home';
          const oppTeam = oppSide === 'home' ? sim.home : sim.away;
          const interceptIdx = r < 0.5 ? 6 : 2;
          sim.possessionSide = oppSide;
          sim.passChainCount = 0;
          sim.receiverIndex = interceptIdx;
          carrier.kickTimer = 0.40;
          sim.actionKind = 'long_switch';
          const rec = oppTeam[interceptIdx];
          launchBallFlight(sim, sim.ball.x, sim.ball.z, rec.x, rec.z, 2.75, 0.78, (r2 - 0.5) * 0.5, false, false);
        } else {
        const isSiegeCamp = sideDom >= 0.62 && forwardProgress > 0.22;
        const pool = isDirectLong
          ? MID_ADV_TARGETS
          : isSiegeCamp
          ? ATT_LINK_TARGETS
          : sim.carrierIndex <= 4
          ? DEF_PASS_TARGETS
          : sim.carrierIndex <= 7
          ? r2 < 0.55
            ? MID_ADV_TARGETS
            : MID_ALL_TARGETS
          : ATT_LINK_TARGETS;
        const nextIdx = pickCandidateExcluding(pool, sim.carrierIndex, r);
        sim.receiverIndex = nextIdx;
        const recv = team[nextIdx];

        const isCounterBreak = sim.counterTimer > 0 || isDirectLong;
        const leadAdvance = attackDir * (isCounterBreak ? 3.2 : nextIdx >= 8 ? 2.0 : isSiegeCamp ? 1.5 : 1.0);
        const targetX = clampVal(recv.x + leadAdvance, -goalLineX * 0.88, goalLineX * 0.88);
        const targetZ = clampVal(recv.z + (r2 - 0.5) * 1.2, -pitchHalfZ * 0.86, pitchHalfZ * 0.86);
        const passDist = Math.hypot(targetX - sim.ball.x, targetZ - sim.ball.z);
        const isTikiTakaGround = isUserPoss && userTactic.key === 'tiki_taka';
        const isBigDiagonal = !isTikiTakaGround && (passDist > 10.2 || isDirectLong);

        carrier.kickTimer = 0.34;
        if (isCounterBreak) {
          sim.actionKind = 'counter_attack';
        } else if (isBigDiagonal) {
          sim.actionKind = 'long_switch';
        } else if (nextIdx >= 8 && forwardProgress > 0.06) {
          sim.actionKind = 'through_ball';
        } else {
          sim.actionKind = 'buildup_pass';
        }

        const tempo = isUserPoss ? userTactic.passTempoMult : 1.0;
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetX,
          targetZ,
          isBigDiagonal ? 2.45 : isTikiTakaGround ? 0.16 : 0.24 + Math.min(0.40, passDist * 0.035),
          clampVal((passDist / (isCounterBreak ? 17.5 : 14.2)) * tempo, 0.40, 0.94),
          isBigDiagonal ? (r2 - 0.5) * 0.9 : nextIdx >= 8 ? (r2 - 0.5) * 0.42 : 0,
          false,
          false
        );
        }
      }
    }
  }

  // =========================================================================
  // 3. TACTICAL 11v11 PLAYER POSITIONING, SET PIECES, COUNTER-RUNS & DIVES
  // =========================================================================
  // Off-ball team block tracks smoothly filtered ballFocus so 20 players never snap on every pass
  const ballNormX = clampVal(sim.ballFocusX / pitchHalfX, -1, 1);
  const ballNormZ = clampVal(sim.ballFocusZ / pitchHalfZ, -1, 1);

  // Hysteresis-locked 1..3 closest defending pressers (prevents frame-by-frame presser swap jitter!)
  const defSide: 'home' | 'away' = sim.possessionSide === 'home' ? 'away' : 'home';
  const defTeam = defSide === 'home' ? sim.home : sim.away;
  const defSideDom = defSide === 'home' ? dom.homeDominance : 1 - dom.homeDominance;
  const activePressersCount =
    defSide === userSide
      ? userTactic.pressersCount
      : defSideDom >= 0.64
      ? 2
      : 1;
  if (sim.presserLockTimer <= 0 || sim.activePressers[0] < 1) {
    _presserIdx[0] = -1;
    _presserIdx[1] = -1;
    _presserIdx[2] = -1;
    _presserDist[0] = Infinity;
    _presserDist[1] = Infinity;
    _presserDist[2] = Infinity;
    for (let i = 1; i < 11; i++) {
      const d = Math.hypot(defTeam[i].x - sim.ball.x, defTeam[i].z - sim.ball.z);
      if (d < _presserDist[0]) {
        _presserDist[2] = _presserDist[1];
        _presserIdx[2] = _presserIdx[1];
        _presserDist[1] = _presserDist[0];
        _presserIdx[1] = _presserIdx[0];
        _presserDist[0] = d;
        _presserIdx[0] = i;
      } else if (d < _presserDist[1]) {
        _presserDist[2] = _presserDist[1];
        _presserIdx[2] = _presserIdx[1];
        _presserDist[1] = d;
        _presserIdx[1] = i;
      } else if (d < _presserDist[2]) {
        _presserDist[2] = d;
        _presserIdx[2] = i;
      }
    }
    sim.activePressers[0] = _presserIdx[0];
    sim.activePressers[1] = _presserIdx[1];
    sim.activePressers[2] = _presserIdx[2];
    sim.presserLockTimer = 0.72;
  } else {
    _presserIdx[0] = sim.activePressers[0];
    _presserIdx[1] = sim.activePressers[1];
    _presserIdx[2] = sim.activePressers[2];
  }

  const isCornerChoreo = sim.setPieceMode === 'corner' || sim.actionKind === 'corner_kick';
  const isFreeKickChoreo = sim.setPieceMode === 'free_kick';
  const isThrowInChoreo = sim.setPieceMode === 'throw_in';
  const isGoalKickChoreo = sim.setPieceMode === 'goal_kick';
  const isCounterPhase = sim.counterTimer > 0 || sim.actionKind === 'counter_attack';

  // Hysteresis-locked rondo support triangles for Tiki-Taka and Total Football on user's actual pitch side
  if (
    sim.possessionSide === userSide &&
    (userTactic.key === 'tiki_taka' || userTactic.key === 'total_football') &&
    sim.setPieceMode === 'none'
  ) {
    const userTeam = userSide === 'home' ? sim.home : sim.away;
    if (
      sim.supportLockTimer <= 0 ||
      sim.activeSupports[0] < 1 ||
      sim.activeSupports[0] === sim.carrierIndex ||
      sim.activeSupports[1] === sim.carrierIndex
    ) {
      _supportIdx[0] = -1;
      _supportIdx[1] = -1;
      _supportDist[0] = Infinity;
      _supportDist[1] = Infinity;
      for (let i = 1; i < 11; i++) {
        if (i === sim.carrierIndex) continue;
        const d = Math.hypot(userTeam[i].x - sim.ball.x, userTeam[i].z - sim.ball.z);
        if (d < _supportDist[0]) {
          _supportDist[1] = _supportDist[0];
          _supportIdx[1] = _supportIdx[0];
          _supportDist[0] = d;
          _supportIdx[0] = i;
        } else if (d < _supportDist[1]) {
          _supportDist[1] = d;
          _supportIdx[1] = i;
        }
      }
      sim.activeSupports[0] = _supportIdx[0];
      sim.activeSupports[1] = _supportIdx[1];
      sim.supportLockTimer = 0.78;
    } else {
      _supportIdx[0] = sim.activeSupports[0];
      _supportIdx[1] = sim.activeSupports[1];
    }
  } else {
    _supportIdx[0] = -1;
    _supportIdx[1] = -1;
  }

  const computeTeamTargets = (
    side: 'home' | 'away',
    outX: Float32Array,
    outZ: Float32Array,
    outY: Float32Array,
    outLambda: Float32Array,
    outArms: Float32Array,
    outDive: Int8Array
  ) => {
    const isHome = side === 'home';
    const isUser = side === userSide;
    const players = isHome ? sim.home : sim.away;
    const attackDir = isHome ? 1 : -1;
    const hasBall = sim.possessionSide === side;
    const isCelebratingSide = sim.celebrationTimer > 0 && sim.celebrationSide === side;
    const defendingShot =
      sim.ball.inFlight && sim.ball.isShot && sim.possessionSide !== side;

    for (let i = 0; i < 11; i++) {
      const p = players[i];
      // Mirror user's tactical anchors cleanly when user is on the Away pitch side
      let ax: number;
      let az: number;
      if (isUser) {
        const [ux, uz] = userTactic.homeAnchors[i];
        ax = isHome ? ux : -ux;
        az = isHome ? uz : -uz;
      } else {
        const [ox, oz] = AWAY_ANCHORS[i];
        ax = isHome ? -ox : ox;
        az = isHome ? -oz : oz;
      }

      let tx = ax * pitchHalfX;
      let tz = az * pitchHalfZ;
      let ty = 0;
      let dampLambda = 4.8;
      let wantArmsUp = 0;
      let wantDive = 0;

      if (i === 0) {
        // Goalkeeper tracks ball angle along painted goal line & dives horizontally on shots!
        const goalX = -attackDir * (goalLineX - 0.58);
        const stepOut = clampVal(ballNormX * attackDir + 0.4, 0, 1) * 1.35;
        tx = goalX + attackDir * stepOut;
        tz = clampVal(sim.ball.z * 0.36, -1.95, 1.95);
        dampLambda = 7.2;

        if (isGoalKickChoreo && hasBall) {
          tx = sim.setPieceSpotX - attackDir * 0.55;
          tz = sim.setPieceSpotZ;
          dampLambda = 8.5;
        } else if (defendingShot) {
          tx = -attackDir * (goalLineX - 0.48);
          tz = clampVal(sim.ball.flightToZ * 0.92, -2.05, 2.05);
          ty = Math.sin(clampVal(sim.ball.flightProgress, 0, 1) * Math.PI) * 0.58;
          wantDive = sim.ball.flightToZ >= p.z ? 1 : -1;
          dampLambda = 11.8;
        } else if (isCelebratingSide) {
          wantArmsUp = 1;
        }
      } else if (isCelebratingSide) {
        // Varied authentic goal celebrations (corner sprint, knee slide, teammate huddle, arms-up triumph run)
        const cStyle = sim.celebrationStyle;
        if (cStyle === 'knee_slide') {
          const slideX = attackDir * (goalLineX * 0.72);
          const slideZ = isHome ? -pitchHalfZ * 0.56 : pitchHalfZ * 0.56;
          if (i === sim.scorerIndex) {
            tx = slideX;
            tz = slideZ;
            ty = 0;
            dampLambda = 6.8;
            wantArmsUp = 0.9;
          } else if (i >= 5) {
            const swarmAngle = (i - 5) * 1.1;
            tx = slideX - attackDir * (1.25 + Math.cos(swarmAngle) * 1.7);
            tz = slideZ + Math.sin(swarmAngle) * 1.7;
            dampLambda = 5.8;
            wantArmsUp = 1;
          } else {
            tx = ax * pitchHalfX + attackDir * 2.2;
            tz = az * pitchHalfZ;
            wantArmsUp = 0.85;
          }
        } else if (cStyle === 'teammate_huddle') {
          const hubX = attackDir * (goalLineX * 0.62);
          const hubZ = 0;
          if (i === sim.scorerIndex) {
            tx = hubX;
            tz = hubZ;
            ty = Math.abs(Math.sin(params.elapsedSec * 7.5)) * 0.14;
            dampLambda = 6.4;
            wantArmsUp = 1;
          } else if (i >= 5) {
            const ringAngle = (i - 5) * ((Math.PI * 2) / 6);
            tx = hubX + Math.cos(ringAngle) * 1.35;
            tz = hubZ + Math.sin(ringAngle) * 1.35;
            dampLambda = 6.2;
            wantArmsUp = 1;
          } else {
            tx = ax * pitchHalfX + attackDir * 2.0;
            tz = az * pitchHalfZ;
            wantArmsUp = 0.8;
          }
        } else if (cStyle === 'arms_up_run') {
          const runX = attackDir * (goalLineX * 0.34);
          const runZ = (isHome ? -1 : 1) * pitchHalfZ * 0.38;
          if (i === sim.scorerIndex) {
            tx = runX;
            tz = runZ;
            ty = Math.abs(Math.sin(params.elapsedSec * 10)) * 0.22;
            dampLambda = 7.4;
            wantArmsUp = 1;
          } else if (i >= 5) {
            const chaseAngle = (i - 5) * 1.25;
            tx = runX - attackDir * (1.5 + Math.cos(chaseAngle) * 1.8);
            tz = runZ + Math.sin(chaseAngle) * 1.9;
            dampLambda = 5.6;
            wantArmsUp = 1;
          } else {
            tx = ax * pitchHalfX + attackDir * 1.8;
            tz = az * pitchHalfZ;
            wantArmsUp = 0.9;
          }
        } else {
          const cornerX = attackDir * (goalLineX * 0.82);
          const cornerZ = isHome ? -pitchHalfZ * 0.76 : pitchHalfZ * 0.76;
          if (i === sim.scorerIndex) {
            tx = cornerX;
            tz = cornerZ;
            ty = Math.abs(Math.sin(params.elapsedSec * 9)) * 0.24;
            dampLambda = 7.2;
            wantArmsUp = 1;
          } else if (i >= 5) {
            const swarmAngle = (i - 5) * 1.15;
            tx = cornerX - attackDir * (1.4 + Math.cos(swarmAngle) * 1.9);
            tz = cornerZ + Math.sin(swarmAngle) * 2.0;
            dampLambda = 6.0;
            wantArmsUp = 1;
          } else {
            tx = ax * pitchHalfX + attackDir * 2.5;
            tz = az * pitchHalfZ;
            wantArmsUp = 0.85;
          }
        }
      } else if (isCornerChoreo) {
        // Authentic corner-kick choreography: staggered near-post, penalty-spot, far-post & edge-of-D roles (zero foosball lines!)
        const attDir = sim.possessionSide === 'home' ? 1 : -1;
        const cSign = sim.setPieceCornerSign || 1;
        const sway = Math.sin(params.elapsedSec * 1.45 + i * 1.3) * 0.24;
        if (hasBall) {
          if (i === sim.carrierIndex) {
            tx = sim.setPieceSpotX - attDir * 0.35;
            tz = sim.setPieceSpotZ - cSign * 0.25;
            dampLambda = 9.0;
          } else if (i === sim.receiverIndex && sim.ball.inFlight) {
            tx = sim.ball.flightToX;
            tz = sim.ball.flightToZ;
            ty = Math.sin(clampVal(sim.ball.flightProgress, 0, 1) * Math.PI) * 0.45;
            dampLambda = 8.4;
          } else if (i === 10) {
            // Central penalty-spot target attacker
            tx = attDir * goalLineX * 0.77 + sway * 0.5;
            tz = -cSign * 0.35 + sway;
            dampLambda = 6.8;
          } else if (i === 2) {
            // Near-post flick-on center-back
            tx = attDir * goalLineX * 0.85;
            tz = cSign * 1.75 + sway * 0.6;
            dampLambda = 6.8;
          } else if (i === 3) {
            // Far-post aerial threat center-back
            tx = attDir * goalLineX * 0.81;
            tz = -cSign * 2.15 - sway * 0.6;
            dampLambda = 6.8;
          } else if (i === 8 || i === 9) {
            // One decoy near the 6-yard corner, one lurking outside the D for second balls
            const isNearDecoy = (i === 8 && cSign < 0) || (i === 9 && cSign > 0);
            tx = attDir * goalLineX * (isNearDecoy ? 0.88 : 0.63);
            tz = isNearDecoy ? cSign * 0.85 : -cSign * 1.35;
            dampLambda = 6.5;
          } else if (i === 5 || i === 7) {
            // Edge-of-box rebound shooters / short-corner option
            const isShortOpt = i === 5;
            tx = attDir * goalLineX * (isShortOpt ? 0.68 : 0.55);
            tz = isShortOpt ? cSign * 3.85 : -cSign * 2.15;
            dampLambda = 6.0;
          } else if (i === 6) {
            // Deep central screening midfielder at halfway
            tx = attDir * goalLineX * 0.24;
            tz = cSign * 0.75;
            dampLambda = 5.4;
          } else {
            // Fullbacks holding rest-defense cover near halfway
            tx = attDir * goalLineX * (i === 1 ? 0.04 : 0.14);
            tz = i === 1 ? -2.85 : 2.85;
            dampLambda = 5.4;
          }
        } else {
          // Mixed zonal + man-marking corner defense: near-post, 6-yard zone, penalty-spot markers, edge-of-D, and counter outlets
          if (i === 10) {
            tx = attDir * goalLineX * 0.04;
            tz = cSign * 0.9;
          } else if (i === 9) {
            tx = attDir * goalLineX * 0.24;
            tz = -cSign * 2.55;
          } else if (i === 1) {
            // Near-post defender
            tx = attDir * goalLineX * 0.91;
            tz = cSign * 1.72;
          } else if (i === 2) {
            // Central 6-yard zonal header
            tx = attDir * goalLineX * 0.86;
            tz = cSign * 0.25;
          } else if (i === 3) {
            // Penalty-spot central marker
            tx = attDir * goalLineX * 0.76;
            tz = -cSign * 0.65 + sway * 0.5;
          } else if (i === 4) {
            // Far-post zonal cover
            tx = attDir * goalLineX * 0.84;
            tz = -cSign * 2.25;
          } else if (i === 5) {
            // Front-of-box marker
            tx = attDir * goalLineX * 0.72;
            tz = cSign * 1.55 - sway * 0.5;
          } else if (i === 6) {
            // Deep penalty-spot / near-zone screen
            tx = attDir * goalLineX * 0.80;
            tz = cSign * 1.05;
          } else if (i === 7) {
            // Short-corner / edge-of-box blocker
            tx = attDir * goalLineX * 0.64;
            tz = cSign * 3.35;
          } else {
            // Edge-of-D second-ball sweeper
            tx = attDir * goalLineX * 0.57;
            tz = -cSign * 1.45;
          }
          dampLambda = 6.5;
        }
      } else if (isFreeKickChoreo) {
        const attDir = sim.possessionSide === 'home' ? 1 : -1;
        const fSign = sim.setPieceCornerSign || 1;
        if (hasBall) {
          if (i === sim.carrierIndex) {
            tx = sim.setPieceSpotX - attDir * 0.65;
            tz = sim.setPieceSpotZ - fSign * 0.35;
            dampLambda = 9.0;
          } else if (i >= 8) {
            // Staggered attacking box line ready to attack the delivery
            const fkDepth = i === 10 ? 0.74 : i === 8 ? 0.69 : 0.72;
            const fkLat = i === 10 ? -fSign * 0.4 : i === 8 ? -2.35 : 2.25;
            tx = attDir * goalLineX * fkDepth;
            tz = fkLat;
            dampLambda = 6.4;
          } else {
            tx = attDir * goalLineX * (i <= 4 ? 0.14 + (i % 2) * 0.08 : 0.44 + (i % 2) * 0.07);
            tz = az * pitchHalfZ * 0.72;
            dampLambda = 5.6;
          }
        } else {
          if (i === 5 || i === 6 || i === 7) {
            // Angled 3-man wall positioned perpendicular to the ball-to-goal line
            const wallIdx = i - 6;
            const toGoalX = attDir * goalLineX - sim.setPieceSpotX;
            const toGoalZ = -sim.setPieceSpotZ;
            const gLen = Math.max(1.0, Math.hypot(toGoalX, toGoalZ));
            const ux = toGoalX / gLen;
            const uz = toGoalZ / gLen;
            const px = -uz;
            const pz = ux;
            const wallX = sim.setPieceSpotX + ux * 2.75 + px * wallIdx * 0.62;
            const wallZ = sim.setPieceSpotZ + uz * 2.75 + pz * wallIdx * 0.62;
            tx = clampVal(wallX, -goalLineX * 0.88, goalLineX * 0.88);
            tz = clampVal(wallZ, -pitchHalfZ * 0.74, pitchHalfZ * 0.74);
            dampLambda = 8.2;
          } else if (i <= 4) {
            // Staggered defensive line across the edge of the box (not one flat X!)
            const defDepth = i === 2 || i === 3 ? 0.75 + (i === 2 ? 0.03 : -0.02) : 0.71 + (i === 1 ? 0.03 : -0.01);
            tx = attDir * goalLineX * defDepth;
            tz = (i - 2.5) * 1.95;
            dampLambda = 6.4;
          } else if (i === 10) {
            // Counter-attack outlet near halfway
            tx = attDir * goalLineX * 0.08;
            tz = -fSign * 1.2;
            dampLambda = 5.4;
          } else {
            tx = attDir * goalLineX * (0.38 + (i === 8 ? 0.10 : -0.06));
            tz = az * pitchHalfZ * 0.72;
            dampLambda = 5.4;
          }
        }
      } else if (isThrowInChoreo) {
        // Throw-in setup: taker stands right on the touchline with arms raised; nearby teammates check to receive
        if (hasBall && i === sim.carrierIndex) {
          tx = sim.setPieceSpotX;
          tz = sim.setPieceCornerSign * (pitchHalfZ + 0.08);
          wantArmsUp = 0.88;
          dampLambda = 9.0;
        } else if (hasBall && i === sim.receiverIndex) {
          tx = clampVal(sim.setPieceSpotX + attackDir * 2.6, -goalLineX * 0.86, goalLineX * 0.86);
          tz = sim.setPieceCornerSign * (pitchHalfZ * 0.66);
          dampLambda = 7.0;
        } else {
          tx = clampVal(ax * pitchHalfX * 0.65 + sim.setPieceSpotX * 0.35, -goalLineX * 0.88, goalLineX * 0.88);
          tz = clampVal(az * pitchHalfZ * 0.72 + sim.setPieceCornerSign * 1.4, -pitchHalfZ * 0.82, pitchHalfZ * 0.82);
          dampLambda = 5.2;
        }
      } else if (isGoalKickChoreo) {
        // Tactic-aware Goal Kick spacing: CBs split wide around the 18-yard box for short build-out!
        if (hasBall && (i === 2 || i === 3)) {
          tx = -attackDir * goalLineX * 0.74;
          tz = i === 2 ? -pitchHalfZ * 0.44 : pitchHalfZ * 0.44;
          dampLambda = 6.5;
        } else {
          tx = clampVal(ax * pitchHalfX, -goalLineX * 0.86, goalLineX * 0.86);
          tz = clampVal(az * pitchHalfZ * 0.92, -pitchHalfZ * 0.82, pitchHalfZ * 0.82);
          dampLambda = 5.0;
        }
      } else if (hasBall && i === sim.carrierIndex && !sim.ball.inFlight) {
        // Committed smooth dribble carry toward open space (zero high-frequency sine jitter!)
        tx = sim.dribbleTargetX;
        tz = sim.dribbleTargetZ;
        dampLambda = isCounterPhase ? 7.6 : 6.0;
        if (sim.tackleFlashTimer > 0.12 && sim.actionKind === 'tackle_turnover') {
          wantDive = p.z >= 0 ? 1 : -1;
        }
      } else if (hasBall && i === sim.receiverIndex && sim.ball.inFlight) {
        tx = clampVal(sim.ball.flightToX, -goalLineX * 0.90, goalLineX * 0.90);
        tz = clampVal(sim.ball.flightToZ, -pitchHalfZ * 0.88, pitchHalfZ * 0.88);
        dampLambda = isCounterPhase || sim.pendingGoalShot ? 8.8 : 7.4;
      } else if (hasBall && i === sim.oneTwoOriginIndex) {
        tx = clampVal(p.x + attackDir * 2.8, -goalLineX * 0.88, goalLineX * 0.88);
        tz = clampVal(p.z + (p.z >= 0 ? -0.9 : 0.9), -pitchHalfZ * 0.82, pitchHalfZ * 0.82);
        dampLambda = 7.0;
      } else if (
        isUser &&
        hasBall &&
        (userTactic.key === 'tiki_taka' || userTactic.key === 'total_football') &&
        (i === _supportIdx[0] || i === _supportIdx[1])
      ) {
        // Dynamic rondo support triangle anchored to smooth ballFocus: 2 teammates present clean 3.5m passing angles!
        const triSign = i === _supportIdx[0] ? 1 : -1;
        const triAngle = triSign * 0.95;
        tx = clampVal(sim.ballFocusX + attackDir * Math.cos(triAngle) * 3.5, -goalLineX * 0.88, goalLineX * 0.88);
        tz = clampVal(sim.ballFocusZ + Math.sin(triAngle) * 3.5, -pitchHalfZ * 0.84, pitchHalfZ * 0.84);
        dampLambda = 5.6;
      } else if (
        !hasBall &&
        sim.celebrationTimer <= 0 &&
        (i === _presserIdx[0] ||
          (activePressersCount >= 2 && i === _presserIdx[1]) ||
          (activePressersCount >= 3 && i === _presserIdx[2]))
      ) {
        // Coordinated pressing trap! Rank 0 closes ball carrier; Ranks 1-2 cut cover-shadow passing lanes!
        const pressRank = i === _presserIdx[0] ? 0 : i === _presserIdx[1] ? 1 : 2;
        const pressOffsetX = pressRank === 0 ? -1.05 : pressRank === 1 ? -2.25 : 1.35;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const pressOffsetZ =
          pressRank === 0
            ? sideSign * 0.65
            : pressRank === 1
            ? sideSign * 2.15
            : -sideSign * 1.95;
        tx = clampVal(sim.ballFocusX + attackDir * pressOffsetX, -goalLineX * 0.90, goalLineX * 0.90);
        tz = clampVal(sim.ballFocusZ + pressOffsetZ, -pitchHalfZ * 0.86, pitchHalfZ * 0.86);
        dampLambda = (pressRank === 0 ? 6.8 : 5.8) * (isUser ? userTactic.sprintMult : 1.0);
      } else {
        // Cohesive fluid team-block shifting shaped by active Tactical Philosophy, team strength/standing dominance & continuous possessionBlend!
        const possFactor = clampVal(isHome ? (sim.possessionBlend + 1) * 0.5 : (1 - sim.possessionBlend) * 0.5, 0, 1);
        const isDef = i <= 4;
        const isMid = i >= 5 && i <= 7;
        const shiftWeightX = isDef
          ? isUser && userTactic.key === 'low_block'
            ? 0.22
            : 0.40
          : isMid
          ? 0.52
          : 0.60;
        const counterPush = isCounterPhase
          ? (hasBall
              ? (i >= 8 ? (isUser && userTactic.key === 'direct_counter' ? 0.44 : 0.34) : 0.20)
              : -0.22) * attackDir
          : 0;
        const lineShift = isUser ? userTactic.defensiveLineShift : 0;
        const attPushBase = isUser ? userTactic.attackPush : 0.18;
        const defPushBase = isUser ? userTactic.defendPush : -0.10;
        // Territorial pitch tilt from squad OVR, league table standing & tactical dominance
        const territoryShift = dom.homeTerritorialPush * (isDef ? 0.82 : isMid ? 0.96 : 0.90);
        const blendedPush =
          (defPushBase + (attPushBase - defPushBase) * possFactor + lineShift * 0.52) * attackDir +
          counterPush +
          territoryShift;
        const overlapAmt = isUser ? userTactic.fullbackOverlap : 0.34;
        const overlapGate = clampVal((ballNormX * attackDir - 0.02) * 3.0, 0, 1) * possFactor;
        const overlapBoost = (i === 1 || i === 4) ? attackDir * overlapAmt * overlapGate : 0;
        const falseNineShift =
          isUser && i === 10 && userTactic.falseNineDrop !== 0
            ? attackDir * userTactic.falseNineDrop * possFactor
            : 0;
        const wingPinch =
          isUser && (i === 8 || i === 9) && userTactic.wingCutInside > 0
            ? (az > 0 ? -1 : 1) * userTactic.wingCutInside * possFactor
            : 0;
        // Total Football fluid positional swap between fullbacks & CMs (slow, graceful rotation)
        const totalFootSwap =
          isUser && userTactic.key === 'total_football'
            ? ((i === 1 || i === 4)
                ? (az > 0 ? -0.18 : 0.18) * Math.sin(params.elapsedSec * 0.48 + i)
                : (i === 5 || i === 7)
                ? (az > 0 ? 0.14 : -0.14) * Math.sin(params.elapsedSec * 0.48 + i)
                : 0) * possFactor
            : 0;
        // Low Block synchronized 2-bank 5-4-1 defensive wall sliding laterally with the ball
        const lowBlockBankSync =
          isUser && userTactic.key === 'low_block' && i >= 1 && i <= 9
            ? ballNormZ * 0.16 * (1 - possFactor)
            : 0;
        // Ball-side tactical curvature (defensive crescent & staggered cover shadow):
        // Prevents robotic flat horizontal "foosball rod" lines by stepping the ball-side fullback/CB
        // slightly forward to engage while tucking the far-side defender half a step deeper for cover.
        const ballSideMatch = az * ballNormZ; // >0 when player is on the same flank as the ball
        const isDefendingDeep = (1 - possFactor) * clampVal(-(ballNormX * attackDir) * 0.8 + 0.45, 0, 1);
        let roleDepthStagger = 0;
        if (i === 1 || i === 4) {
          // Ball-side fullback steps forward to press the flank; weak-side fullback tucks deeper & inside
          roleDepthStagger = (ballSideMatch >= 0 ? 0.075 : -0.045) * (0.45 + 0.55 * isDefendingDeep) * attackDir;
        } else if (i === 2 || i === 3) {
          // Near-ball CB steps half a yard ahead to contest; partner drops into cover shadow
          roleDepthStagger = (ballSideMatch >= 0 ? 0.04 : -0.035) * attackDir;
        } else if (i === 6) {
          // Holding pivot anchors the pocket between back-4 and interiors
          roleDepthStagger = -0.045 * attackDir;
        } else if (i === 5 || i === 7) {
          // Ball-side #8 engages higher while weak-side #8 balances the half-space
          roleDepthStagger = (ballSideMatch >= 0 ? 0.055 : -0.025) * attackDir;
        } else if (i === 8 || i === 9) {
          // Far-side winger attacks back-post channel in possession or stays higher as counter outlet
          roleDepthStagger = (ballSideMatch >= 0 ? -0.03 : 0.065) * attackDir;
        } else if (i === 10) {
          // Striker stays on the shoulder of the last defender / halfway outlet (never drops into own box)
          roleDepthStagger = (0.045 + 0.06 * (1 - possFactor)) * attackDir;
        }

        // Weak-side fullback tucks slightly narrower toward the back post when defending wide attacks
        const weakSideTuckZ =
          (i === 1 || i === 4) && ballSideMatch < 0
            ? -Math.sign(az || 1) * 0.14 * (1 - possFactor)
            : 0;

        // Gentle, natural athletic breathing drift (no high-frequency back-and-forth vibration!)
        const offBallRunX = Math.sin(params.elapsedSec * 0.46 + i * 1.1) * 0.042;
        const offBallRunZ = Math.cos(params.elapsedSec * 0.40 + i * 0.9) * 0.046;

        // Role-specific progress envelopes (in attackDir space: -1 = own goal line, +1 = opp goal line)
        // Guarantees DEF, MID, and ATT NEVER flatten onto a single wall inside their own penalty box!
        const isLowBlockSide = isUser && userTactic.key === 'low_block';
        let minProg: number;
        let maxProg: number;
        if (isDef) {
          minProg = i === 2 || i === 3 ? (isLowBlockSide ? -0.78 : -0.75) : (isLowBlockSide ? -0.75 : -0.71);
          maxProg = i === 1 || i === 4 ? 0.60 : 0.36;
        } else if (isMid) {
          minProg = i === 6 ? (isLowBlockSide ? -0.61 : -0.57) : (isLowBlockSide ? -0.55 : -0.50);
          maxProg = i === 6 ? 0.52 : 0.72;
        } else if (i === 10) {
          minProg = isLowBlockSide ? -0.26 : -0.18;
          maxProg = 0.84;
        } else {
          minProg = isLowBlockSide ? -0.46 : -0.38;
          maxProg = 0.82;
        }

        const rawNormX =
          ax + ballNormX * shiftWeightX + blendedPush + overlapBoost + falseNineShift + roleDepthStagger + offBallRunX;
        const rawProg = rawNormX * attackDir;
        const smoothProg = softBound(rawProg, minProg, maxProg, 0.16);
        const normX = clampVal(smoothProg * attackDir, -0.85, 0.85);

        const attWidth = isCounterPhase ? 1.12 : isUser ? userTactic.possessionWidth : 1.04;
        const defWidth = isUser ? userTactic.defendWidth : 0.82;
        const widthFactor = defWidth + (attWidth - defWidth) * possFactor;
        const normZ = clampVal(
          az * widthFactor + wingPinch + totalFootSwap + weakSideTuckZ + ballNormZ * 0.32 + lowBlockBankSync + offBallRunZ,
          -0.88,
          0.88
        );

        tx = normX * pitchHalfX;
        tz = normZ * pitchHalfZ;
        const tempoSprint = isUser ? userTactic.sprintMult : 1.0;
        dampLambda = (isCounterPhase && i >= 7 ? 6.8 : hasBall && i >= 8 ? 5.2 : 4.2) * tempoSprint;
      }

      outX[i] = tx;
      outZ[i] = tz;
      outY[i] = ty;
      outLambda[i] = dampLambda;
      outArms[i] = wantArmsUp;
      outDive[i] = wantDive;
    }

    // Structural multi-line cohesion guard during open play:
    // Guarantees Midfield bank stays cleanly ahead of the Back 4, and Forwards/Striker stay ahead of Midfield,
    // completely eliminating the flat 8-man horizontal wall inside the defending team's penalty area!
    if (!isCelebratingSide && !isCornerChoreo && !isFreeKickChoreo && !isThrowInChoreo && !isGoalKickChoreo) {
      let defProgSum = 0;
      let defCount = 0;
      for (let d = 1; d <= 4; d++) {
        if ((hasBall && (d === sim.carrierIndex || (sim.ball.inFlight && d === sim.receiverIndex))) ||
            (!hasBall && (d === _presserIdx[0] || d === _presserIdx[1] || d === _presserIdx[2]))) {
          continue;
        }
        defProgSum += (outX[d] * attackDir) / pitchHalfX;
        defCount++;
      }
      if (defCount > 0) {
        const defLineProg = defProgSum / defCount;
        // 1. Keep non-active midfielders cleanly ahead of the defensive back line (~2.0m-2.7m screening gap)
        let midProgSum = 0;
        let midCount = 0;
        for (let m = 5; m <= 7; m++) {
          const isSpecial =
            (hasBall && (m === sim.carrierIndex || m === sim.oneTwoOriginIndex || (sim.ball.inFlight && m === sim.receiverIndex))) ||
            (!hasBall && (m === _presserIdx[0] || (activePressersCount >= 2 && m === _presserIdx[1]) || (activePressersCount >= 3 && m === _presserIdx[2])));
          if (!isSpecial) {
            const minGap = m === 6 ? 0.12 : 0.17;
            const curProg = (outX[m] * attackDir) / pitchHalfX;
            if (curProg < defLineProg + minGap) {
              const liftedProg = Math.min(0.68, defLineProg + minGap + (m === 5 ? 0.02 : m === 7 ? 0.04 : 0));
              outX[m] = liftedProg * attackDir * pitchHalfX;
            }
          }
          midProgSum += (outX[m] * attackDir) / pitchHalfX;
          midCount++;
        }
        const midLineProg = midCount > 0 ? midProgSum / midCount : defLineProg + 0.18;
        // 2. Keep non-active wingers & #10 striker ahead of the midfield bank as genuine transition outlets
        for (let a = 8; a <= 10; a++) {
          const isSpecial =
            (hasBall && (a === sim.carrierIndex || a === sim.oneTwoOriginIndex || (sim.ball.inFlight && a === sim.receiverIndex))) ||
            (!hasBall && (a === _presserIdx[0] || (activePressersCount >= 2 && a === _presserIdx[1]) || (activePressersCount >= 3 && a === _presserIdx[2])));
          if (isSpecial) continue;
          const minAttGap = a === 10 ? 0.22 : 0.12;
          const curProg = (outX[a] * attackDir) / pitchHalfX;
          if (curProg < midLineProg + minAttGap) {
            const liftedProg = Math.min(0.82, midLineProg + minAttGap + (a === 9 ? 0.03 : 0));
            outX[a] = liftedProg * attackDir * pitchHalfX;
          }
        }
      }
    }
  };

  computeTeamTargets(
    'home',
    _targetHomeX,
    _targetHomeZ,
    _targetHomeY,
    _targetHomeLambda,
    _targetHomeArms,
    _targetHomeDive
  );
  computeTeamTargets(
    'away',
    _targetAwayX,
    _targetAwayZ,
    _targetAwayY,
    _targetAwayLambda,
    _targetAwayArms,
    _targetAwayDive
  );

  // Zero-allocation pairwise anti-clumping separation pass so outfield players curve smoothly around each other!
  if (!isFreeKickChoreo && !isCornerChoreo && sim.celebrationTimer <= 0) {
    const minTeammateSep = 2.75;
    const minOppSep = 1.35;
    const clampBoundX = pitchHalfX * 0.90;
    const clampBoundZ = pitchHalfZ * 0.90;

    // Gentle local avoidance based on current turf positions so crossing teammates arc cleanly around each other
    if (sim.seeded) {
      for (let i = 1; i < 11; i++) {
        for (let j = i + 1; j < 11; j++) {
          const hdx = sim.home[j].x - sim.home[i].x;
          const hdz = sim.home[j].z - sim.home[i].z;
          const hd = Math.hypot(hdx, hdz);
          if (hd < 2.55) {
            const nx = hd > 0.01 ? hdx / hd : (j % 2 === 0 ? 1 : -1);
            const nz = hd > 0.01 ? hdz / hd : 0;
            const avoid = (2.55 - hd) * 0.95;
            _targetHomeX[i] = clampVal(_targetHomeX[i] - nx * avoid, -clampBoundX, clampBoundX);
            _targetHomeZ[i] = clampVal(_targetHomeZ[i] - nz * avoid, -clampBoundZ, clampBoundZ);
            _targetHomeX[j] = clampVal(_targetHomeX[j] + nx * avoid, -clampBoundX, clampBoundX);
            _targetHomeZ[j] = clampVal(_targetHomeZ[j] + nz * avoid, -clampBoundZ, clampBoundZ);
          }
          const adx = sim.away[j].x - sim.away[i].x;
          const adz = sim.away[j].z - sim.away[i].z;
          const ad = Math.hypot(adx, adz);
          if (ad < 2.55) {
            const nx = ad > 0.01 ? adx / ad : (j % 2 === 0 ? 1 : -1);
            const nz = ad > 0.01 ? adz / ad : 0;
            const avoid = (2.55 - ad) * 0.95;
            _targetAwayX[i] = clampVal(_targetAwayX[i] - nx * avoid, -clampBoundX, clampBoundX);
            _targetAwayZ[i] = clampVal(_targetAwayZ[i] - nz * avoid, -clampBoundZ, clampBoundZ);
            _targetAwayX[j] = clampVal(_targetAwayX[j] + nx * avoid, -clampBoundX, clampBoundX);
            _targetAwayZ[j] = clampVal(_targetAwayZ[j] + nz * avoid, -clampBoundZ, clampBoundZ);
          }
        }
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      // Teammate spacing (Home) — diagonal nudge when |dx| is tiny prevents lining teammates up on one flat X rod
      for (let i = 1; i < 11; i++) {
        for (let j = i + 1; j < 11; j++) {
          const dx = _targetHomeX[j] - _targetHomeX[i];
          const dz = _targetHomeZ[j] - _targetHomeZ[i];
          const d = Math.hypot(dx, dz);
          if (d < minTeammateSep) {
            const rawNx = d > 0.01 ? dx / d : (j % 2 === 0 ? 1 : -1);
            const rawNz = d > 0.01 ? dz / d : 0;
            const diagBias = Math.abs(rawNx) < 0.25 ? (j > i ? 0.35 : -0.35) : 0;
            const len = Math.hypot(rawNx + diagBias, rawNz) || 1;
            const nx = (rawNx + diagBias) / len;
            const nz = rawNz / len;
            const push = (minTeammateSep - d) * 0.54;
            _targetHomeX[i] = clampVal(_targetHomeX[i] - nx * push, -clampBoundX, clampBoundX);
            _targetHomeZ[i] = clampVal(_targetHomeZ[i] - nz * push, -clampBoundZ, clampBoundZ);
            _targetHomeX[j] = clampVal(_targetHomeX[j] + nx * push, -clampBoundX, clampBoundX);
            _targetHomeZ[j] = clampVal(_targetHomeZ[j] + nz * push, -clampBoundZ, clampBoundZ);
          }
        }
      }
      // Teammate spacing (Away)
      for (let i = 1; i < 11; i++) {
        for (let j = i + 1; j < 11; j++) {
          const dx = _targetAwayX[j] - _targetAwayX[i];
          const dz = _targetAwayZ[j] - _targetAwayZ[i];
          const d = Math.hypot(dx, dz);
          if (d < minTeammateSep) {
            const rawNx = d > 0.01 ? dx / d : (j % 2 === 0 ? 1 : -1);
            const rawNz = d > 0.01 ? dz / d : 0;
            const diagBias = Math.abs(rawNx) < 0.25 ? (j > i ? -0.35 : 0.35) : 0;
            const len = Math.hypot(rawNx + diagBias, rawNz) || 1;
            const nx = (rawNx + diagBias) / len;
            const nz = rawNz / len;
            const push = (minTeammateSep - d) * 0.54;
            _targetAwayX[i] = clampVal(_targetAwayX[i] - nx * push, -clampBoundX, clampBoundX);
            _targetAwayZ[i] = clampVal(_targetAwayZ[i] - nz * push, -clampBoundZ, clampBoundZ);
            _targetAwayX[j] = clampVal(_targetAwayX[j] + nx * push, -clampBoundX, clampBoundX);
            _targetAwayZ[j] = clampVal(_targetAwayZ[j] + nz * push, -clampBoundZ, clampBoundZ);
          }
        }
      }
      // Opponent separation (prevents body overlap during duels)
      for (let i = 1; i < 11; i++) {
        for (let j = 1; j < 11; j++) {
          const dx = _targetAwayX[j] - _targetHomeX[i];
          const dz = _targetAwayZ[j] - _targetHomeZ[i];
          const d = Math.hypot(dx, dz);
          if (d < minOppSep) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            const push = (minOppSep - d) * 0.45;
            _targetHomeX[i] = clampVal(_targetHomeX[i] - nx * push, -clampBoundX, clampBoundX);
            _targetHomeZ[i] = clampVal(_targetHomeZ[i] - nz * push, -clampBoundZ, clampBoundZ);
            _targetAwayX[j] = clampVal(_targetAwayX[j] + nx * push, -clampBoundX, clampBoundX);
            _targetAwayZ[j] = clampVal(_targetAwayZ[j] + nz * push, -clampBoundZ, clampBoundZ);
          }
        }
      }
    }
  }

  for (let i = 0; i < 11; i++) {
    const hp = sim.home[i];
    advancePlayerKinematics(
      hp,
      _targetHomeX[i],
      _targetHomeZ[i],
      _targetHomeY[i],
      sim.ball.x,
      sim.ball.z,
      _targetHomeLambda[i],
      dt,
      sim.seeded
    );
    hp.armsUp = dampVal(hp.armsUp, _targetHomeArms[i], 8, dt);
    hp.diveSign = _targetHomeDive[i];
    hp.diveBlend = dampVal(hp.diveBlend, _targetHomeDive[i] !== 0 ? 1 : 0, 11, dt);
    hp.celebrating = sim.celebrationTimer > 0 && sim.celebrationSide === 'home';

    const ap = sim.away[i];
    advancePlayerKinematics(
      ap,
      _targetAwayX[i],
      _targetAwayZ[i],
      _targetAwayY[i],
      sim.ball.x,
      sim.ball.z,
      _targetAwayLambda[i],
      dt,
      sim.seeded
    );
    ap.armsUp = dampVal(ap.armsUp, _targetAwayArms[i], 8, dt);
    ap.diveSign = _targetAwayDive[i];
    ap.diveBlend = dampVal(ap.diveBlend, _targetAwayDive[i] !== 0 ? 1 : 0, 11, dt);
    ap.celebrating = sim.celebrationTimer > 0 && sim.celebrationSide === 'away';
  }

  // Match Referee tracks play smoothly along the continuous FIFA diagonal (zero z=0 discontinuity!)
  const refTx = clampVal(sim.ballFocusX * 0.64 - 1.5, -pitchHalfX * 0.72, pitchHalfX * 0.72);
  const refTz = clampVal(
    sim.ballFocusZ * 0.48 - Math.tanh(sim.ballFocusZ * 0.35) * 3.0,
    -pitchHalfZ * 0.78,
    pitchHalfZ * 0.78
  );
  advancePlayerKinematics(
    sim.referee,
    refTx,
    refTz,
    0,
    sim.ball.x,
    sim.ball.z,
    4.0,
    dt,
    sim.seeded
  );
  const refSignalArm =
    sim.setPieceMode === 'offside' || sim.setPieceMode === 'free_kick' ? 0.65 : 0;
  sim.referee.armsUp = dampVal(sim.referee.armsUp, refSignalArm, 7.5, dt);

  // Update all touchline actors (Linesmen, Head Coaches, Fourth Official, Warming-Up Subs)
  stepTouchlineActors(
    sim,
    pitchHalfX,
    pitchHalfZ,
    params.elapsedSec,
    dt,
    isLive,
    Boolean(params.isOvalTrackBowl),
    userTactic,
    userSide,
    resolvedHomeGoals,
    resolvedAwayGoals
  );

  sim.seeded = true;
}
