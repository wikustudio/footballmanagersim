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

import { MatchPhase, MatchdayOutcome } from '../types';
import {
  ShootoutChoreographyState,
  computeLiveMatchChoreography,
} from './liveSimVisualEngine';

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
  setPieceMode: 'none' | 'corner' | 'free_kick';
  setPieceCornerSign: -1 | 1;
  setPieceSpotX: number;
  setPieceSpotZ: number;
  oneTwoOriginIndex: number;
  counterTimer: number;
  firstTimeShotPending: boolean;
  tackleFlashTimer: number;
}

export interface StepMatch3DParams {
  dt: number;
  elapsedSec: number;
  pitchHalfX: number;
  pitchHalfZ: number;
  tacticLabel: string;
  matchPhase: MatchPhase;
  subTick: number;
  isLive: boolean;
  outcome?: MatchdayOutcome;
  shootout?: ShootoutChoreographyState | null;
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
  };
}

function detRand(seed: number): number {
  const s = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return s - Math.floor(s);
}

function clampVal(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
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

// Zero-allocation scratch buffers for multi-presser trap selection
const _presserIdx = [-1, -1, -1];
const _presserDist = [Infinity, Infinity, Infinity];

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

  // Populate smooth quadratic/parabolic arc buffer for visual shot/cross trail
  for (let i = 0; i < b.trailCount; i++) {
    const f = i / (b.trailCount - 1);
    const inv = 1 - f;
    const bend = Math.sin(f * Math.PI) * curveZ;
    b.trailX[i] = fromX * inv + toX * f;
    b.trailZ[i] = fromZ * inv + toZ * f + bend;
    b.trailY[i] = 0.22 + Math.sin(f * Math.PI) * peakY;
  }
}

function advancePlayerKinematics(
  p: Player3DRuntimeKinematics,
  tx: number,
  tz: number,
  ty: number,
  ballX: number,
  ballZ: number,
  dampLambda: number,
  dt: number,
  seeded: boolean
): void {
  const prevX = p.x;
  const prevZ = p.z;

  if (!seeded) {
    p.x = tx;
    p.y = ty;
    p.z = tz;
    p.vx = 0;
    p.vz = 0;
    p.speed = 0;
  } else {
    p.x = dampVal(p.x, tx, dampLambda, dt);
    p.y = dampVal(p.y, ty, dampLambda * 1.4, dt);
    p.z = dampVal(p.z, tz, dampLambda, dt);
    const safeDt = Math.max(0.008, dt);
    p.vx = (p.x - prevX) / safeDt;
    p.vz = (p.z - prevZ) / safeDt;
    p.speed = Math.hypot(p.vx, p.vz);
  }

  // Face movement direction while running, or smoothly turn to track the ball when holding position
  let desiredFacing = p.facing;
  if (p.speed > 0.65) {
    desiredFacing = Math.atan2(p.vx, p.vz);
  } else {
    const dx = ballX - p.x;
    const dz = ballZ - p.z;
    if (dx * dx + dz * dz > 0.04) {
      desiredFacing = Math.atan2(dx, dz);
    }
  }
  p.facing = seeded ? dampAngle(p.facing, desiredFacing, 11, dt) : desiredFacing;

  // Speed-coupled stride phase so legs & arms swing naturally with actual turf velocity
  const strideFreq = p.speed > 0.35 ? clampVal(p.speed * 1.9, 4.5, 16.5) : 1.8;
  p.stridePhase += dt * strideFreq;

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
  sim.actionDuration = 0.62;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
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
  sim.actionDuration = 0.68;
  sim.oneTwoOriginIndex = -1;
  sim.counterTimer = 0;
  sim.firstTimeShotPending = false;
  sim.ball.inFlight = false;
  sim.ball.x = sim.setPieceSpotX;
  sim.ball.z = sim.setPieceSpotZ;
  sim.ball.y = 0.22;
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
  const homeTactic = resolveTacticalPhilosophyProfile(params.tacticLabel);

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
    sim.seeded = true;
    return;
  }

  // =========================================================================
  // 2. CONTINUOUS AUTONOMOUS LIVE FOOTBALL SIMULATION
  // =========================================================================
  const paceMult = isLive ? 1.4 : 0.98;

  // Detect live goal triggers from matchPhase or outcome changes
  const outcomeKey = params.outcome
    ? `${params.outcome.matchday ?? 0}-${params.outcome.userGoals ?? 0}-${params.outcome.oppGoals ?? 0}`
    : 'exhibition';
  const liveGoalRequested =
    isLive &&
    matchPhase === 'goal' &&
    sim.celebrationTimer <= 0 &&
    sim.actionKind !== 'shot_on_goal' &&
    (outcomeKey !== sim.lastOutcomeKey || params.subTick !== sim.lastSubTick);

  if (liveGoalRequested) {
    sim.lastOutcomeKey = outcomeKey;
    sim.lastSubTick = params.subTick;
    sim.setPieceMode = 'none';
    sim.oneTwoOriginIndex = -1;
    sim.firstTimeShotPending = false;
    const scoringSide: 'home' | 'away' =
      params.outcome && params.outcome.userGoals === 0 && params.outcome.oppGoals > 0
        ? 'away'
        : params.outcome &&
          params.outcome.oppGoals > 0 &&
          (params.outcome.oppGoals > params.outcome.userGoals ||
            (params.outcome.oppGoals === params.outcome.userGoals && sim.seqCounter % 2 === 1))
        ? 'away'
        : 'home';
    sim.possessionSide = scoringSide;
    const shooterIdx = SHOOTER_POOL[sim.seqCounter % SHOOTER_POOL.length];
    sim.carrierIndex = shooterIdx;
    sim.scorerIndex = shooterIdx;
    sim.celebrationSide = scoringSide;

    const shooter = scoringSide === 'home' ? sim.home[shooterIdx] : sim.away[shooterIdx];
    const attackDir = scoringSide === 'home' ? 1 : -1;
    const targetGoalX = attackDir * (pitchHalfX + 0.55);
    const targetCornerZ = (detRand(sim.seqCounter * 7.3) > 0.5 ? 1 : -1) * 1.45;
    const startX = sim.seeded ? shooter.x : attackDir * pitchHalfX * 0.62;
    const startZ = sim.seeded ? shooter.z : (detRand(sim.seqCounter * 3.1) - 0.5) * 4.2;

    shooter.kickTimer = 0.42;
    sim.actionKind = 'shot_on_goal';
    sim.actionTimer = 0;
    sim.actionDuration = 0.52;
    launchBallFlight(
      sim,
      startX,
      startZ,
      targetGoalX,
      targetCornerZ,
      1.65 + detRand(sim.seqCounter) * 0.85,
      0.46,
      (detRand(sim.seqCounter * 2.7) - 0.5) * 1.1,
      true,
      true
    );
    sim.seqCounter++;
  }

  // Advance ball flight or trigger next football play action
  if (sim.celebrationTimer > 0) {
    sim.celebrationTimer = Math.max(0, sim.celebrationTimer - dt);
    sim.actionKind = 'goal_celebration';
    sim.setPieceMode = 'none';
    if (sim.celebrationTimer === 0) {
      // Kickoff reset at center spot with conceding side taking possession
      sim.possessionSide = sim.celebrationSide === 'home' ? 'away' : 'home';
      sim.carrierIndex = 6;
      sim.receiverIndex = 7;
      sim.oneTwoOriginIndex = -1;
      sim.counterTimer = 0;
      sim.firstTimeShotPending = false;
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
    const inv = 1 - f;
    const bend = Math.sin(f * Math.PI) * sim.ball.flightCurveZ;
    sim.ball.x = sim.ball.flightFromX * inv + sim.ball.flightToX * f;
    sim.ball.z = sim.ball.flightFromZ * inv + sim.ball.flightToZ * f + bend;
    sim.ball.y = 0.22 + Math.sin(f * Math.PI) * sim.ball.flightPeakY;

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
          sim.celebrationTimer = isLive ? 1.45 : 2.1;
          sim.actionKind = 'goal_celebration';
          sim.setPieceMode = 'none';
        } else {
          // Goalkeeper save: either tipped behind for a dramatic Corner Kick OR collected for counter distribution!
          const saveRoll = detRand(sim.seqCounter * 19.3 + params.subTick * 5.7);
          const attackingSide = sim.possessionSide;
          if (saveRoll < 0.30) {
            const cornerSign: -1 | 1 = sim.ball.flightToZ >= 0 ? 1 : -1;
            triggerCornerKickSetup(sim, attackingSide, cornerSign, pitchHalfX, pitchHalfZ);
          } else {
            sim.possessionSide = attackingSide === 'home' ? 'away' : 'home';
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

        if (sim.firstTimeShotPending || prevAction === 'corner_kick' || prevAction === 'cutback_cross') {
          // Immediate one-touch header or volley finish off a corner or cutback!
          sim.firstTimeShotPending = false;
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const striker = team[sim.carrierIndex];
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          const rShot = detRand(sim.seqCounter * 17.9 + 2.3);
          const isGoalStrike = !isLive && rShot < 0.24;
          const cornerZ = (rShot > 0.5 ? 1 : -1) * (0.85 + detRand(sim.seqCounter * 8.1) * 0.85);
          sim.scorerIndex = sim.carrierIndex;
          striker.kickTimer = 0.42;
          sim.actionKind = 'shot_on_goal';
          sim.seqCounter++;
          launchBallFlight(
            sim,
            sim.ball.x,
            sim.ball.z,
            isGoalStrike ? attackDir * (pitchHalfX + 0.48) : attackDir * (pitchHalfX - 0.32),
            cornerZ,
            prevAction === 'corner_kick' ? 1.55 : 0.95 + rShot * 0.8,
            0.42,
            (rShot - 0.5) * 0.9,
            true,
            isGoalStrike
          );
        } else if (sim.oneTwoOriginIndex >= 0 && sim.oneTwoOriginIndex !== sim.carrierIndex) {
          // Instant crisp return wall-pass to complete the 1-2 triangle!
          const returnIdx = sim.oneTwoOriginIndex;
          sim.oneTwoOriginIndex = -1;
          const team = sim.possessionSide === 'home' ? sim.home : sim.away;
          const carrier = team[sim.carrierIndex];
          const recv = team[returnIdx];
          const attackDir = sim.possessionSide === 'home' ? 1 : -1;
          sim.receiverIndex = returnIdx;
          carrier.kickTimer = 0.30;
          sim.actionKind = 'one_two_pass';
          const leadX = clampVal(recv.x + attackDir * 2.4, -pitchHalfX * 0.85, pitchHalfX * 0.85);
          const leadZ = clampVal(recv.z, -pitchHalfZ * 0.84, pitchHalfZ * 0.84);
          launchBallFlight(sim, sim.ball.x, sim.ball.z, leadX, leadZ, 0.24, 0.34, 0, false, false);
        } else if (sim.counterTimer > 0) {
          sim.actionKind = 'counter_attack';
          sim.actionTimer = 0;
          sim.actionDuration = 0.34 + detRand(sim.seqCounter * 4.3) * 0.26;
        } else {
          sim.actionKind = 'dribble_run';
          sim.actionTimer = 0;
          sim.actionDuration = 0.36 + detRand(sim.seqCounter * 5.7) * 0.38;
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

      const forwardProgress = (carrier.x * attackDir) / pitchHalfX; // -1 own box -> +1 opp box

      if (sim.setPieceMode === 'corner') {
        // Whip an inswinging corner kick into the crowded penalty box!
        const targetIdx = r < 0.55 ? 10 : r < 0.8 ? 2 : 3;
        sim.receiverIndex = targetIdx;
        const boxTargetX = attackDir * pitchHalfX * (0.76 + r2 * 0.1);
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
        // Curl a dipping free kick around the 3-man wall toward the top corner!
        const isGoalStrike = !isLive && r < 0.22;
        const targetGoalX = isGoalStrike ? attackDir * (pitchHalfX + 0.45) : attackDir * (pitchHalfX - 0.35);
        const cornerZ = -sim.setPieceCornerSign * (1.05 + r2 * 0.65);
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
          2.15 + r2 * 0.65,
          0.56,
          sim.setPieceCornerSign * 1.55,
          true,
          isGoalStrike
        );
      } else if (sim.actionKind === 'keeper_save') {
        if (r < 0.44) {
          // Explosive quick keeper counter-attack throw/punt straight to sprinting wingers or striker!
          const nextIdx = r2 < 0.38 ? 8 : r2 < 0.76 ? 9 : 10;
          sim.receiverIndex = nextIdx;
          const recv = team[nextIdx];
          carrier.kickTimer = 0.40;
          sim.counterTimer = 2.4;
          sim.actionKind = 'counter_attack';
          const launchX = clampVal(recv.x + attackDir * 3.2, -pitchHalfX * 0.75, pitchHalfX * 0.75);
          launchBallFlight(sim, sim.ball.x, sim.ball.z, launchX, recv.z, 2.85, 0.76, (r3 - 0.5) * 0.7, false, false);
        } else {
          // Calm short build-out to fullback or holding midfielder
          const nextIdx = r < 0.68 ? 1 : r < 0.88 ? 4 : 6;
          sim.receiverIndex = nextIdx;
          const recv = team[nextIdx];
          carrier.kickTimer = 0.36;
          sim.actionKind = 'buildup_pass';
          launchBallFlight(sim, sim.ball.x, sim.ball.z, recv.x, recv.z, 0.95, 0.62, 0.25, false, false);
        }
      } else if (
        forwardProgress > 0.46 &&
        Math.abs(carrier.z) < pitchHalfZ * 0.56 &&
        (r < 0.58 || matchPhase === 'shot')
      ) {
        // Close/mid-box clinical strike on goal!
        const targetGoalX = attackDir * (pitchHalfX + 0.42);
        const cornerZ = (r2 > 0.5 ? 1 : -1) * (0.95 + detRand(sim.seqCounter * 4.1) * 0.75);
        const isExhibitionGoal = !isLive && r < 0.22;
        const isGoalStrike = (isLive && matchPhase === 'goal') || isExhibitionGoal;

        sim.scorerIndex = sim.carrierIndex;
        carrier.kickTimer = 0.44;
        sim.actionKind = 'shot_on_goal';
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          isGoalStrike ? targetGoalX : attackDir * (pitchHalfX - 0.35),
          cornerZ,
          1.4 + r2 * 1.0,
          0.46,
          (r - 0.5) * 1.35,
          true,
          isGoalStrike
        );
      } else if (
        forwardProgress > 0.20 &&
        forwardProgress <= 0.48 &&
        Math.abs(carrier.z) < pitchHalfZ * 0.52 &&
        sim.carrierIndex >= 5 &&
        r < 0.22
      ) {
        // Dipping 25-yard curling long-range screamer!
        const isGoalStrike = !isLive && r2 < 0.18;
        const targetGoalX = isGoalStrike ? attackDir * (pitchHalfX + 0.46) : attackDir * (pitchHalfX - 0.34);
        const cornerZ = (r3 > 0.5 ? 1 : -1) * (1.2 + r2 * 0.55);
        sim.scorerIndex = sim.carrierIndex;
        carrier.kickTimer = 0.46;
        sim.actionKind = 'long_shot';
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetGoalX,
          cornerZ,
          2.25 + r2 * 0.75,
          0.58,
          (carrier.z >= 0 ? -1 : 1) * (1.25 + r3 * 0.55),
          true,
          isGoalStrike
        );
      } else if (Math.abs(carrier.z) > pitchHalfZ * 0.44 && forwardProgress > 0.24) {
        if (forwardProgress > 0.44 && r < 0.46) {
          // Sharp low driven byline cutback to the penalty spot for an arriving striker/midfielder!
          const nextIdx = r2 < 0.58 ? 10 : 7;
          sim.receiverIndex = nextIdx;
          const cutX = attackDir * pitchHalfX * 0.62;
          const cutZ = (r2 - 0.5) * 2.4;
          carrier.kickTimer = 0.38;
          sim.actionKind = 'cutback_cross';
          sim.firstTimeShotPending = true;
          launchBallFlight(sim, sim.ball.x, sim.ball.z, cutX, cutZ, 0.28, 0.40, 0, false, false);
        } else {
          // Lofted parabolic far-post cross into the box!
          const nextIdx = r < 0.65 ? 10 : carrier.z < 0 ? 9 : 8;
          sim.receiverIndex = nextIdx;
          const boxTargetX = attackDir * pitchHalfX * (0.66 + r2 * 0.14);
          const boxTargetZ = (r2 - 0.5) * 4.4;
          carrier.kickTimer = 0.4;
          sim.actionKind = 'wing_cross';
          sim.firstTimeShotPending = r3 < 0.45;
          launchBallFlight(
            sim,
            sim.ball.x,
            sim.ball.z,
            boxTargetX,
            boxTargetZ,
            2.45 + r * 0.85,
            0.72,
            attackDir * (carrier.z > 0 ? -0.9 : 0.9),
            false,
            false
          );
        }
      } else if (forwardProgress > 0.16 && forwardProgress < 0.50 && r > 0.89 && r2 < 0.45) {
        // Tactical foul outside the penalty area -> Direct curling Free Kick!
        const sideSign: -1 | 1 = carrier.z >= 0 ? 1 : -1;
        triggerFreeKickSetup(sim, sim.possessionSide, sideSign, pitchHalfX, pitchHalfZ);
      } else if (
        r < (sim.possessionSide === 'away' ? homeTactic.tackleTurnoverChance : 0.18) &&
        forwardProgress > -0.2
      ) {
        // Active defensive tackle & turnover -> often ignites an explosive counter-attack!
        sim.possessionSide = sim.possessionSide === 'home' ? 'away' : 'home';
        const newTeam = sim.possessionSide === 'home' ? sim.home : sim.away;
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
        sim.tackleFlashTimer = 0.32;
        newTeam[closestIdx].kickTimer = 0.30;
        const breakChance = sim.possessionSide === 'home' ? homeTactic.counterBreakBias : 0.52;
        if (r2 < breakChance) {
          // Immediately spring a vertical counter-attack breakaway!
          sim.counterTimer = sim.possessionSide === 'home' && homeTactic.key === 'direct_counter' ? 3.2 : 2.6;
          sim.actionKind = 'counter_attack';
          sim.actionDuration = 0.28 * (sim.possessionSide === 'home' ? homeTactic.passTempoMult : 1);
        } else {
          sim.actionKind = 'tackle_turnover';
          sim.actionDuration = 0.38 * (sim.possessionSide === 'home' ? homeTactic.passTempoMult : 1);
        }
      } else if (
        (sim.carrierIndex === 1 || sim.carrierIndex === 4 || sim.carrierIndex === 8 || sim.carrierIndex === 9) &&
        Math.abs(carrier.z) > pitchHalfZ * 0.36 &&
        r < (sim.possessionSide === 'home' ? homeTactic.longSwitchBias : 0.38)
      ) {
        // Sweeping diagonal cross-field Long Switch to the opposite flank!
        const farWingIdx = carrier.z < 0 ? (r2 < 0.65 ? 9 : 4) : (r2 < 0.65 ? 8 : 1);
        sim.receiverIndex = farWingIdx;
        const recv = team[farWingIdx];
        const targetX = clampVal(recv.x + attackDir * 2.2, -pitchHalfX * 0.82, pitchHalfX * 0.82);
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
          3.05 + r2 * 0.65,
          0.82,
          (carrier.z < 0 ? -0.7 : 0.7),
          false,
          false
        );
      } else if (
        sim.carrierIndex >= 5 &&
        sim.carrierIndex <= 9 &&
        r < (sim.possessionSide === 'home' ? homeTactic.oneTwoBias : 0.48)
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
        const tempo = sim.possessionSide === 'home' ? homeTactic.passTempoMult : 1.0;
        const targetX = clampVal(recv.x + attackDir * 0.85, -pitchHalfX * 0.84, pitchHalfX * 0.84);
        const targetZ = clampVal(recv.z, -pitchHalfZ * 0.84, pitchHalfZ * 0.84);
        launchBallFlight(sim, sim.ball.x, sim.ball.z, targetX, targetZ, 0.18, clampVal(0.36 * tempo, 0.24, 0.48), 0, false, false);
      } else {
        // Crisp progressive passing sequence or vertical counter release
        const isHomeDirectLong =
          sim.possessionSide === 'home' &&
          (homeTactic.key === 'direct_counter' || homeTactic.key === 'low_block') &&
          sim.carrierIndex <= 6 &&
          r2 < 0.62;
        const pool = isHomeDirectLong
          ? MID_ADV_TARGETS
          : sim.carrierIndex <= 4
          ? DEF_PASS_TARGETS
          : sim.carrierIndex <= 7
          ? r2 < 0.5
            ? MID_ADV_TARGETS
            : MID_ALL_TARGETS
          : ATT_LINK_TARGETS;
        const nextIdx = pickCandidateExcluding(pool, sim.carrierIndex, r);
        sim.receiverIndex = nextIdx;
        const recv = team[nextIdx];

        const isCounterBreak = sim.counterTimer > 0 || isHomeDirectLong;
        const leadAdvance = attackDir * (isCounterBreak ? 3.5 : nextIdx >= 8 ? 2.2 : 1.0);
        const targetX = clampVal(recv.x + leadAdvance, -pitchHalfX * 0.86, pitchHalfX * 0.86);
        const targetZ = clampVal(recv.z + (r2 - 0.5) * 1.4, -pitchHalfZ * 0.86, pitchHalfZ * 0.86);
        const passDist = Math.hypot(targetX - sim.ball.x, targetZ - sim.ball.z);
        const isTikiTakaGround = sim.possessionSide === 'home' && homeTactic.key === 'tiki_taka';
        const isBigDiagonal = !isTikiTakaGround && (passDist > 10.2 || isHomeDirectLong);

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

        const tempo = sim.possessionSide === 'home' ? homeTactic.passTempoMult : 1.0;
        launchBallFlight(
          sim,
          sim.ball.x,
          sim.ball.z,
          targetX,
          targetZ,
          isBigDiagonal ? 2.65 : isTikiTakaGround ? 0.16 : 0.28 + Math.min(0.48, passDist * 0.04),
          clampVal((passDist / (isCounterBreak ? 21.5 : 17.5)) * tempo, 0.25, 0.78),
          isBigDiagonal ? (r2 - 0.5) * 1.05 : nextIdx >= 8 ? (r2 - 0.5) * 0.55 : 0,
          false,
          false
        );
      }
    }
  }

  // =========================================================================
  // 3. TACTICAL 11v11 PLAYER POSITIONING, SET PIECES, COUNTER-RUNS & DIVES
  // =========================================================================
  const ballNormX = clampVal(sim.ball.x / pitchHalfX, -1, 1);
  const ballNormZ = clampVal(sim.ball.z / pitchHalfZ, -1, 1);

  // Identify 1..3 closest defending pressers (Gegenpress swarms with 3 simultaneous pressers!)
  const defTeam = sim.possessionSide === 'home' ? sim.away : sim.home;
  const activePressersCount = sim.possessionSide === 'away' ? homeTactic.pressersCount : 1;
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

  const isCornerChoreo = sim.setPieceMode === 'corner' || sim.actionKind === 'corner_kick';
  const isFreeKickChoreo = sim.setPieceMode === 'free_kick';
  const isCounterPhase = sim.counterTimer > 0 || sim.actionKind === 'counter_attack';

  const updateTeam = (side: 'home' | 'away') => {
    const isHome = side === 'home';
    const players = isHome ? sim.home : sim.away;
    const anchors = isHome ? homeTactic.homeAnchors : AWAY_ANCHORS;
    const attackDir = isHome ? 1 : -1;
    const hasBall = sim.possessionSide === side;
    const isCelebratingSide = sim.celebrationTimer > 0 && sim.celebrationSide === side;
    const defendingShot =
      sim.ball.inFlight && sim.ball.isShot && sim.possessionSide !== side;

    for (let i = 0; i < 11; i++) {
      const p = players[i];
      const [ax, az] = anchors[i];

      let tx = ax * pitchHalfX;
      let tz = az * pitchHalfZ;
      let ty = 0;
      let dampLambda = 4.8;
      let wantArmsUp = 0;
      let wantDive = 0;

      if (i === 0) {
        // Goalkeeper tracks ball angle along goalmouth & dives horizontally on shots!
        const goalX = -attackDir * (pitchHalfX - 0.65);
        const stepOut = clampVal(ballNormX * attackDir + 0.4, 0, 1) * 1.45;
        tx = goalX + attackDir * stepOut;
        tz = clampVal(sim.ball.z * 0.38, -2.15, 2.15);
        dampLambda = 7.2;

        if (defendingShot) {
          tx = -attackDir * (pitchHalfX - 0.55);
          tz = clampVal(sim.ball.flightToZ * 0.92, -2.2, 2.2);
          ty = Math.sin(clampVal(sim.ball.flightProgress, 0, 1) * Math.PI) * 0.58;
          wantDive = sim.ball.flightToZ >= p.z ? 1 : -1;
          dampLambda = 11.8;
        } else if (isCelebratingSide) {
          wantArmsUp = 1;
        }
      } else if (isCelebratingSide) {
        // Scorer sprints toward the Home/Away corner flag with arms raised; teammates swarm!
        const cornerX = attackDir * (pitchHalfX * 0.78);
        const cornerZ = isHome ? -pitchHalfZ * 0.76 : pitchHalfZ * 0.76;
        if (i === sim.scorerIndex) {
          tx = cornerX;
          tz = cornerZ;
          ty = Math.abs(Math.sin(params.elapsedSec * 9)) * 0.24;
          dampLambda = 7.2;
          wantArmsUp = 1;
        } else if (i >= 5) {
          const swarmAngle = (i - 5) * 1.15;
          tx = cornerX - attackDir * (1.2 + Math.cos(swarmAngle) * 1.6);
          tz = cornerZ + Math.sin(swarmAngle) * 1.8;
          dampLambda = 6.0;
          wantArmsUp = 1;
        } else {
          tx = ax * pitchHalfX + attackDir * 2.5;
          tz = az * pitchHalfZ;
          wantArmsUp = 0.85;
        }
      } else if (isCornerChoreo) {
        // Authentic corner-kick box crowding!
        const attDir = sim.possessionSide === 'home' ? 1 : -1;
        if (hasBall) {
          if (i === sim.carrierIndex) {
            tx = sim.setPieceSpotX - attDir * 0.35;
            tz = sim.setPieceSpotZ - sim.setPieceCornerSign * 0.25;
            dampLambda = 9.0;
          } else if (i === sim.receiverIndex && sim.ball.inFlight) {
            tx = sim.ball.flightToX;
            tz = sim.ball.flightToZ;
            ty = Math.sin(clampVal(sim.ball.flightProgress, 0, 1) * Math.PI) * 0.45; // Aerial leap!
            dampLambda = 8.4;
          } else if (i === 10 || i === 2 || i === 3 || i === 8 || i === 9) {
            // 4-5 aerial targets pack near post, penalty spot, and far post
            const slot = i === 10 ? 0 : i === 2 ? -1.8 : i === 3 ? 1.8 : -0.9;
            tx = attDir * pitchHalfX * (0.76 + ((i % 2) * 0.06));
            tz = slot;
            dampLambda = 6.8;
          } else if (i === 5 || i === 7) {
            // Edge-of-the-D rebound lurkers
            tx = attDir * pitchHalfX * 0.56;
            tz = i === 5 ? -2.2 : 2.2;
            dampLambda = 6.0;
          } else {
            // Two defenders stay back near halfway line against counters
            tx = attDir * pitchHalfX * 0.05;
            tz = i === 1 ? -3.0 : 3.0;
            dampLambda = 5.4;
          }
        } else {
          // Defending team marks tightly inside the penalty area, keeping striker up for counter
          if (i === 10) {
            tx = attDir * pitchHalfX * 0.08;
            tz = 0.8;
          } else {
            const boxSpreadZ = ((i - 5) / 4) * 3.4;
            tx = attDir * pitchHalfX * (0.80 + (i <= 4 ? 0.07 : -0.04));
            tz = clampVal(boxSpreadZ, -3.6, 3.6);
          }
          dampLambda = 6.5;
        }
      } else if (isFreeKickChoreo) {
        // Direct free-kick setup with a true 3-man defensive wall!
        const attDir = sim.possessionSide === 'home' ? 1 : -1;
        if (hasBall) {
          if (i === sim.carrierIndex) {
            tx = sim.setPieceSpotX - attDir * 0.65;
            tz = sim.setPieceSpotZ - sim.setPieceCornerSign * 0.35;
            dampLambda = 9.0;
          } else if (i >= 8) {
            tx = attDir * pitchHalfX * 0.72;
            tz = (i - 9) * 2.1;
            dampLambda = 6.4;
          } else {
            tx = attDir * pitchHalfX * (0.34 + (i <= 4 ? -0.25 : 0.14));
            tz = az * pitchHalfZ * 0.7;
            dampLambda = 5.6;
          }
        } else {
          if (i === 5 || i === 6 || i === 7) {
            // Compact 3-man defensive wall between free-kick spot and goalmouth!
            const wallIdx = i - 6; // -1, 0, +1
            const wallX = sim.setPieceSpotX + attDir * 2.6;
            const wallZ = sim.setPieceSpotZ * 0.68 + wallIdx * 0.56;
            tx = clampVal(wallX, -pitchHalfX * 0.84, pitchHalfX * 0.84);
            tz = clampVal(wallZ, -pitchHalfZ * 0.7, pitchHalfZ * 0.7);
            dampLambda = 8.2;
          } else if (i <= 4) {
            tx = attDir * pitchHalfX * 0.76;
            tz = (i - 2.5) * 1.9;
            dampLambda = 6.4;
          } else {
            tx = attDir * pitchHalfX * 0.35;
            tz = az * pitchHalfZ * 0.7;
            dampLambda = 5.4;
          }
        }
      } else if (hasBall && i === sim.carrierIndex && !sim.ball.inFlight) {
        // Active ball carrier drives purposefully into open space toward goal or wing
        const weaveZ = Math.sin(params.elapsedSec * 2.8 + i) * 1.45;
        const speedBoost = isCounterPhase ? 3.8 : sim.actionKind === 'dribble_run' ? 2.9 : 1.5;
        const driveX = attackDir * speedBoost;
        tx = clampVal(p.x + driveX, -pitchHalfX * 0.86, pitchHalfX * 0.86);
        tz = clampVal(
          az * pitchHalfZ * 0.75 + ballNormZ * 2.4 + weaveZ,
          -pitchHalfZ * 0.86,
          pitchHalfZ * 0.86
        );
        dampLambda = isCounterPhase ? 7.6 : 6.4;
        if (sim.tackleFlashTimer > 0.12 && sim.actionKind === 'tackle_turnover') {
          wantDive = p.z >= 0 ? 1 : -1;
        }
      } else if (hasBall && i === sim.receiverIndex && sim.ball.inFlight) {
        // Target receiver checks smartly onto the ball's landing spot!
        tx = clampVal(sim.ball.flightToX, -pitchHalfX * 0.88, pitchHalfX * 0.88);
        tz = clampVal(sim.ball.flightToZ, -pitchHalfZ * 0.88, pitchHalfZ * 0.88);
        dampLambda = isCounterPhase ? 8.8 : 7.9;
      } else if (hasBall && i === sim.oneTwoOriginIndex) {
        // Give-and-go runner sprints past defender waiting for the immediate 1-2 return ball!
        tx = clampVal(p.x + attackDir * 3.1, -pitchHalfX * 0.84, pitchHalfX * 0.84);
        tz = clampVal(p.z + (p.z >= 0 ? -0.9 : 0.9), -pitchHalfZ * 0.82, pitchHalfZ * 0.82);
        dampLambda = 7.4;
      } else if (
        !hasBall &&
        sim.celebrationTimer <= 0 &&
        (i === _presserIdx[0] ||
          (activePressersCount >= 2 && i === _presserIdx[1]) ||
          (activePressersCount >= 3 && i === _presserIdx[2]))
      ) {
        // Active pressing trap! Gegenpress swarms with 3 coordinated pressers cutting passing lanes!
        const pressRank = i === _presserIdx[0] ? 0 : i === _presserIdx[1] ? 1 : 2;
        const pressOffsetX = pressRank === 0 ? -0.85 : pressRank === 1 ? -1.9 : 1.15;
        const pressOffsetZ =
          pressRank === 0
            ? (p.z >= sim.ball.z ? 0.45 : -0.45)
            : pressRank === 1
            ? (p.z >= sim.ball.z ? 1.75 : -1.75)
            : (p.z >= sim.ball.z ? -1.45 : 1.45);
        tx = clampVal(sim.ball.x + attackDir * pressOffsetX, -pitchHalfX * 0.88, pitchHalfX * 0.88);
        tz = clampVal(sim.ball.z + pressOffsetZ, -pitchHalfZ * 0.86, pitchHalfZ * 0.86);
        dampLambda = (pressRank === 0 ? 7.4 : 6.5) * (isHome ? homeTactic.sprintMult : 1.0);
      } else {
        // Cohesive team-block shifting shaped by active Tactical Philosophy!
        const isDef = i <= 4;
        const isMid = i >= 5 && i <= 7;
        const shiftWeightX = isDef
          ? isHome && homeTactic.key === 'low_block'
            ? 0.24
            : 0.42
          : isMid
          ? 0.56
          : 0.64;
        const counterPush = isCounterPhase
          ? (hasBall
              ? (i >= 8 ? (isHome && homeTactic.key === 'direct_counter' ? 0.46 : 0.36) : 0.22)
              : -0.24) * attackDir
          : 0;
        const lineShift = isHome ? homeTactic.defensiveLineShift : 0;
        const attPushBase = isHome ? homeTactic.attackPush : 0.18;
        const defPushBase = isHome ? homeTactic.defendPush : -0.1;
        const attackPush =
          (hasBall ? attPushBase + lineShift * 0.5 : defPushBase + lineShift * 0.55) * attackDir +
          counterPush;
        const overlapAmt = isHome ? homeTactic.fullbackOverlap : 0.36;
        const overlapBoost =
          hasBall && (i === 1 || i === 4) && ballNormX * attackDir > 0.04
            ? attackDir * overlapAmt
            : 0;
        // Total Football & Tiki-Taka False 9 drop + inverted wingers cutting inside
        const falseNineShift =
          isHome && hasBall && i === 10 && homeTactic.falseNineDrop !== 0
            ? attackDir * homeTactic.falseNineDrop
            : 0;
        const wingPinch =
          isHome && hasBall && (i === 8 || i === 9) && homeTactic.wingCutInside > 0
            ? (az > 0 ? -1 : 1) * homeTactic.wingCutInside
            : 0;
        // Total Football fluid positional swap rotation between fullback & winger
        const totalFootInvertZ =
          isHome && hasBall && homeTactic.key === 'total_football' && (i === 1 || i === 4)
            ? (az > 0 ? -0.18 : 0.18) * Math.sin(params.elapsedSec * 0.9 + i)
            : 0;
        const offBallRunX = Math.sin(params.elapsedSec * 1.55 + i * 1.1) * 0.09;
        const offBallRunZ = Math.cos(params.elapsedSec * 1.35 + i * 0.9) * 0.10;

        const normX = clampVal(
          ax + ballNormX * shiftWeightX + attackPush + overlapBoost + falseNineShift + offBallRunX,
          -0.88,
          0.88
        );
        const widthFactor = hasBall
          ? isCounterPhase
            ? 1.14
            : isHome
            ? homeTactic.possessionWidth
            : 1.06
          : isHome
          ? homeTactic.defendWidth
          : 0.82;
        const normZ = clampVal(
          az * widthFactor + wingPinch + totalFootInvertZ + ballNormZ * 0.34 + offBallRunZ,
          -0.88,
          0.88
        );

        tx = normX * pitchHalfX;
        tz = normZ * pitchHalfZ;
        const tempoSprint = isHome ? homeTactic.sprintMult : 1.0;
        dampLambda = (isCounterPhase && i >= 7 ? 7.4 : hasBall && i >= 8 ? 5.8 : 4.6) * tempoSprint;
      }

      advancePlayerKinematics(p, tx, tz, ty, sim.ball.x, sim.ball.z, dampLambda, dt, sim.seeded);
      p.armsUp = dampVal(p.armsUp, wantArmsUp, 8, dt);
      p.diveSign = wantDive;
      p.diveBlend = dampVal(p.diveBlend, wantDive !== 0 ? 1 : 0, 11, dt);
      p.celebrating = isCelebratingSide;
    }
  };

  updateTeam('home');
  updateTeam('away');

  // Match Referee tracks play smartly along the classic diagonal offset from the ball
  const refTx = clampVal(sim.ball.x * 0.68 - 1.6, -pitchHalfX * 0.72, pitchHalfX * 0.72);
  const refTz = clampVal(
    sim.ball.z * 0.52 + (sim.ball.z > 0 ? -3.1 : 3.1),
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
    4.2,
    dt,
    sim.seeded
  );

  sim.seeded = true;
}
