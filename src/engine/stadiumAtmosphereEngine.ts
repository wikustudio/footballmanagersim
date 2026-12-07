/**
 * Pure deterministic kinematics & layout engine for the 60 FPS GPU-composited
 * 3D Stadium Living Atmosphere overlay (animated bouncing fans, raised waving scarves,
 * cloth-physics ultras & away flags, rising curling pyro smoke plumes, sparkling
 * camera flashes, tumbling confetti, and sweeping pitchside LED boards).
 *
 * Zero React or DOM dependencies so every coordinate and wave calculation is
 * unit-testable and runs at <0.6ms/frame on an HTML5 Canvas 2D layer.
 */

import type { GoalCelebrationSide } from './stadiumWebGLCrowd';

export type AtmosphereSection = 'home' | 'away' | 'side' | 'front';

export interface ProjectedPoint {
  x: number;
  y: number;
}

export type StadiumProjectFn = (u: number, v: number, z?: number) => ProjectedPoint;

export interface AnimatedFanNode {
  x: number;
  y: number;
  layer: 'back' | 'front';
  section: AtmosphereSection;
  /** Angle around stadium center in radians (-PI..PI) for continuous Mexican-wave propagation */
  bowlAngle: number;
  /** Deterministic per-fan phase offset (0..2*PI) */
  phase: number;
  /** Individual bounce frequency multiplier (0.85..1.35) */
  freq: number;
  /** Primary shirt color */
  shirtColor: string;
  /** Scarf / accent color */
  scarfColor: string;
  /** Secondary scarf stripe color */
  scarfStripeColor: string;
  /** Skin tone hex */
  skinColor: string;
  /** Whether this fan raises a twin-bar club scarf during wave crests */
  hasScarf: boolean;
  /** Whether this fan raises cheering arms during chants/goals */
  hasArms: boolean;
  /** Scale factor calibrated to stadium tier & perspective */
  scale: number;
}

export interface AnimatedFlagNode {
  x: number;
  y: number;
  layer: 'back' | 'front';
  primaryColor: string;
  secondaryColor: string;
  poleHeight: number;
  flagWidth: number;
  flagHeight: number;
  phase: number;
  speed: number;
  /** Flip horizontal wave direction for away end vs home end */
  dir: 1 | -1;
}

export interface AnimatedPyroNode {
  x: number;
  y: number;
  layer: 'back' | 'front';
  glowColor: string;
  smokeColor: string;
  phase: number;
  boost: boolean;
  isAway?: boolean;
}

export interface AnimatedFlashNode {
  x: number;
  y: number;
  layer: 'back' | 'front';
  phase: number;
  period: number;
  warm: boolean;
}

export interface AnimatedConfettiNode {
  x: number;
  y: number;
  layer: 'back' | 'front';
  color: string;
  phase: number;
  driftX: number;
  fallSpan: number;
  size: number;
  spinSpeed: number;
}

export interface AnimatedLedSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  phase: number;
}

export interface StadiumAtmosphereScene {
  backFans: AnimatedFanNode[];
  frontFans: AnimatedFanNode[];
  flags: AnimatedFlagNode[];
  pyros: AnimatedPyroNode[];
  flashes: AnimatedFlashNode[];
  confetti: AnimatedConfettiNode[];
  ledSegments: AnimatedLedSegment[];
}

export interface StadiumAtmosphereLayoutInput {
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  isDaytime: boolean;
  occPct: number;
  stadiumPolicy: string;
  capacity: number;
  isRoundedBowl: boolean;
  isAmateurGround: boolean;
  isSemiProGround: boolean;
  isBomboneraLayout: boolean;
  hasHomeEndStand: boolean;
  hasAwayEndStand: boolean;
  hasBottomStand: boolean;
  hasCorners: boolean;
  standBaseU: number;
  standBaseV: number;
  standDepth: number;
  straightHalfU: number;
  straightHalfV: number;
  topStandHalfU: number;
  homeStandHalfV: number;
  bowlInnerR: number;
  tierHeight: number;
  rightTierHeight: number;
  fgTierHeight: number;
  homeCurvaFill: number;
  awayEndFill: number;
  topSidelineFill: number;
  bottomFill: number;
  homePrimary: string;
  homeSecondary: string;
  homeTertiary: string;
  awayPrimary: string;
  awaySecondary: string;
  smokePrimary: string;
  smokeSecondary: string;
  pyroActive: boolean;
  pyroBoost: boolean;
  creativeFanSectionsEnabled: boolean;
  hasTickerConfetti: boolean;
  project: StadiumProjectFn;
}

const FAN_SKIN_TONES = ['#F3C998', '#E0AA7A', '#C68652', '#8D5524', '#F8D9B8'];

/** Deterministic fast PRNG in [0, 1) */
export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Generates all projected 2D coordinates for animated fans, waving flags, pyro flares,
 * camera flashes, confetti streams, and pitchside LED sweep segments.
 * Runs ONLY when static stadium geometry or camera changes — never per frame!
 */
export function buildStadiumAtmosphereScene(
  input: StadiumAtmosphereLayoutInput
): StadiumAtmosphereScene {
  const empty: StadiumAtmosphereScene = {
    backFans: [],
    frontFans: [],
    flags: [],
    pyros: [],
    flashes: [],
    confetti: [],
    ledSegments: [],
  };

  if (input.emptyBowl || !input.isMatchdayActive) {
    return empty;
  }

  const {
    project,
    standBaseU,
    standBaseV,
    standDepth,
    straightHalfU,
    straightHalfV,
    topStandHalfU,
    homeStandHalfV,
    bowlInnerR,
    tierHeight,
    rightTierHeight,
    fgTierHeight,
    homePrimary,
    homeSecondary,
    homeTertiary,
    awayPrimary,
    awaySecondary,
    smokePrimary,
    smokeSecondary,
    stadiumPolicy,
    occPct,
    isRoundedBowl,
    isAmateurGround,
    isSemiProGround,
    isBomboneraLayout,
    hasHomeEndStand,
    hasAwayEndStand,
    hasBottomStand,
    hasCorners,
    homeCurvaFill,
    awayEndFill,
    topSidelineFill,
    bottomFill,
    pyroActive,
    pyroBoost,
    creativeFanSectionsEnabled,
    hasTickerConfetti,
  } = input;

  const backFans: AnimatedFanNode[] = [];
  const frontFans: AnimatedFanNode[] = [];
  const flags: AnimatedFlagNode[] = [];
  const pyros: AnimatedPyroNode[] = [];
  const flashes: AnimatedFlashNode[] = [];
  const confetti: AnimatedConfettiNode[] = [];
  const ledSegments: AnimatedLedSegment[] = [];

  const isUltras = stadiumPolicy === 'ultras';
  const isCommercial = stadiumPolicy === 'commercial';
  const fanScale = isAmateurGround ? 0.92 : isSemiProGround ? 0.96 : 1.02;

  const pushFan = (
    u: number,
    v: number,
    z: number,
    layer: 'back' | 'front',
    section: AtmosphereSection,
    idx: number,
    scarfChance: number
  ) => {
    const pt = project(u, v, z);
    const r1 = hash01(idx * 17.3 + u * 0.13 + v * 0.19);
    const r2 = hash01(idx * 29.7 + u * 0.27 - v * 0.11);
    const r3 = hash01(idx * 41.1 + v * 0.23);

    const isAway = section === 'away';
    const primary = isAway ? awayPrimary : homePrimary;
    const secondary = isAway ? awaySecondary : homeSecondary;
    const shirtColor =
      r1 < 0.56 ? primary : r1 < 0.84 ? secondary : isAway ? '#F8FAFC' : homeTertiary;

    const node: AnimatedFanNode = {
      x: pt.x,
      y: pt.y,
      layer,
      section,
      bowlAngle: Math.atan2(v, u),
      phase: r2 * Math.PI * 2,
      freq: 0.88 + r3 * 0.44,
      shirtColor,
      scarfColor: r2 < 0.5 ? primary : secondary,
      scarfStripeColor: r2 < 0.5 ? secondary : primary,
      skinColor: FAN_SKIN_TONES[Math.floor(r3 * FAN_SKIN_TONES.length) % FAN_SKIN_TONES.length],
      hasScarf: r1 < scarfChance,
      hasArms: r2 < (section === 'home' ? 0.82 : section === 'away' ? 0.72 : 0.52),
      scale: fanScale * (0.9 + r3 * 0.24),
    };

    if (layer === 'back') backFans.push(node);
    else frontFans.push(node);
  };

  let fanIdx = 1;

  // 1. HOME CURVA (Left / SW Goal End) — Highest energy, dense bouncing & scarves
  if (hasHomeEndStand && homeCurvaFill > 0.08) {
    const rows = isSemiProGround ? 3 : 6;
    const cols = Math.max(6, Math.round((isSemiProGround ? 9 : 16) * Math.min(1, homeCurvaFill + 0.25)));
    const scarfProb = isUltras ? 0.62 : isCommercial ? 0.22 : 0.48;
    const zTop = isSemiProGround ? tierHeight * 0.72 : tierHeight;
    for (let r = 0; r < rows; r++) {
      const rf = (r + 0.45) / rows;
      const u = -(standBaseU + 4 + standDepth * 0.86 * rf);
      const z = 4 + (zTop - 4) * rf;
      for (let c = 0; c < cols; c++) {
        const cf = cols === 1 ? 0.5 : c / (cols - 1);
        const jitter = (hash01(fanIdx * 7.1) - 0.5) * 6;
        const v = -(homeStandHalfV - 8) + (homeStandHalfV * 2 - 16) * cf + jitter;
        if (hash01(fanIdx * 13.7) <= Math.min(1, homeCurvaFill + 0.12)) {
          pushFan(u, v, z, 'back', 'home', fanIdx, scarfProb);
        }
        fanIdx++;
      }
    }
  } else if (isAmateurGround && occPct > 8) {
    // Amateur rail spectators along the left & top grass banking
    for (let i = 0; i < 16; i++) {
      const cf = i / 15;
      const v = -78 + 156 * cf;
      pushFan(-(standBaseU + 8), v, 2, 'back', 'home', fanIdx++, 0.35);
    }
  }

  // 2. TOP MAIN SIDELINE STAND (North / Back)
  if (topSidelineFill > 0.08) {
    const rows = isAmateurGround ? 2 : isSemiProGround ? 3 : 5;
    const cols = Math.max(8, Math.round((isAmateurGround ? 12 : 20) * Math.min(1, topSidelineFill + 0.22)));
    const scarfProb = isUltras ? 0.44 : isCommercial ? 0.16 : 0.32;
    const zTop = isAmateurGround ? Math.max(8, tierHeight * 0.75) : tierHeight;
    for (let r = 0; r < rows; r++) {
      const rf = (r + 0.45) / rows;
      const v = -(standBaseV + 4 + standDepth * 0.86 * rf);
      const z = 4 + (zTop - 4) * rf;
      for (let c = 0; c < cols; c++) {
        const cf = cols === 1 ? 0.5 : c / (cols - 1);
        const jitter = (hash01(fanIdx * 9.3) - 0.5) * 7;
        const u = -(topStandHalfU - 10) + (topStandHalfU * 2 - 20) * cf + jitter;
        if (hash01(fanIdx * 19.1) <= Math.min(1, topSidelineFill + 0.14)) {
          pushFan(u, v, z, 'back', 'side', fanIdx, scarfProb);
        }
        fanIdx++;
      }
    }
  }

  // 3. AWAY END SUPPORTERS (Right / NE Goal End)
  if (hasAwayEndStand && awayEndFill > 0.08) {
    const rows = 4;
    const cols = Math.max(6, Math.round(13 * Math.min(1, awayEndFill + 0.25)));
    const scarfProb = 0.46;
    for (let r = 0; r < rows; r++) {
      const rf = (r + 0.45) / rows;
      const u = standBaseU + 4 + standDepth * 0.84 * rf;
      const z = 3.5 + (rightTierHeight - 3.5) * rf;
      for (let c = 0; c < cols; c++) {
        const cf = cols === 1 ? 0.5 : c / (cols - 1);
        const jitter = (hash01(fanIdx * 11.9) - 0.5) * 5;
        const v = -(straightHalfV - 8) + (straightHalfV * 2 - 16) * cf + jitter;
        if (hash01(fanIdx * 23.3) <= Math.min(1, awayEndFill + 0.16)) {
          pushFan(u, v, z, 'back', 'away', fanIdx, scarfProb);
        }
        fanIdx++;
      }
    }
  }

  // 4. BACK CORNERS (Top-Left & Top-Right curved/mitered corner seating)
  if (hasCorners && occPct >= 20) {
    const cornerSteps = 5;
    for (const uSign of [-1, 1] as const) {
      for (let a = 0; a < cornerSteps; a++) {
        const theta = ((a + 0.5) / cornerSteps) * (Math.PI / 2);
        for (let rr = 0; rr < 2; rr++) {
          const rf = rr === 0 ? 0.34 : 0.7;
          const rCur = (isRoundedBowl ? bowlInnerR : 8) + standDepth * rf;
          const u = uSign * (straightHalfU + Math.cos(theta) * rCur);
          const v = -(straightHalfV + Math.sin(theta) * rCur);
          const zMax = uSign === -1 ? tierHeight : (tierHeight + rightTierHeight) * 0.5;
          const z = 4 + (zMax - 4) * rf;
          const sec: AtmosphereSection = uSign === -1 ? 'home' : a < 2 ? 'away' : 'side';
          pushFan(u, v, z, 'back', sec, fanIdx++, sec === 'home' ? 0.42 : 0.3);
        }
      }
    }
  }

  // 5. FOREGROUND BOTTOM STAND (South / Front — rendered on Layer 4 over Layer 3!)
  if (hasBottomStand && !isBomboneraLayout && bottomFill > 0.08) {
    const rows = 4;
    const cols = Math.max(8, Math.round(18 * Math.min(1, bottomFill + 0.22)));
    const scarfProb = isUltras ? 0.42 : isCommercial ? 0.15 : 0.32;
    for (let r = 0; r < rows; r++) {
      const rf = (r + 0.45) / rows;
      const v = standBaseV + 4 + standDepth * 0.84 * rf;
      const z = 2.5 + (fgTierHeight - 2.5) * rf;
      for (let c = 0; c < cols; c++) {
        const cf = cols === 1 ? 0.5 : c / (cols - 1);
        const jitter = (hash01(fanIdx * 15.7) - 0.5) * 6;
        const u = -(straightHalfU - 10) + (straightHalfU * 2 - 20) * cf + jitter;
        if (hash01(fanIdx * 31.1) <= Math.min(1, bottomFill + 0.15)) {
          pushFan(u, v, z, 'front', 'front', fanIdx, scarfProb);
        }
        fanIdx++;
      }
    }
  }

  // 6. FOREGROUND CORNERS (Bottom-Left & Bottom-Right)
  if (hasCorners && hasBottomStand && !isBomboneraLayout && occPct >= 25) {
    const cornerSteps = 4;
    for (const uSign of [-1, 1] as const) {
      for (let a = 0; a < cornerSteps; a++) {
        const theta = ((a + 0.5) / cornerSteps) * (Math.PI / 2);
        const rf = 0.48;
        const rCur = (isRoundedBowl ? bowlInnerR : 8) + standDepth * rf;
        const u = uSign * (straightHalfU + Math.cos(theta) * rCur);
        const v = straightHalfV + Math.sin(theta) * rCur;
        const z = 3 + (fgTierHeight - 3) * rf;
        pushFan(u, v, z, 'front', uSign === -1 ? 'home' : 'front', fanIdx++, 0.34);
      }
    }
  }

  // 7. WAVING CLOTH-PHYSICS ULTRAS & AWAY FLAGS
  const addFlag = (
    u: number,
    v: number,
    z: number,
    c1: string,
    c2: string,
    idx: number,
    dir: 1 | -1 = 1,
    large = false,
    layer: 'back' | 'front' = 'back'
  ) => {
    const pt = project(u, v, z);
    flags.push({
      x: pt.x,
      y: pt.y,
      layer,
      primaryColor: c1,
      secondaryColor: c2,
      poleHeight: large ? 22 : 18,
      flagWidth: large ? 19 : 15,
      flagHeight: large ? 10 : 8.5,
      phase: idx * 1.17,
      speed: 4.4 + (idx % 3) * 0.65,
      dir,
    });
  };

  if (hasHomeEndStand && homeCurvaFill > 0.12) {
    if (stadiumPolicy === 'ultras') {
      addFlag(-(standBaseU + standDepth * 0.44), -homeStandHalfV * 0.56, tierHeight * 0.5, homePrimary, homeSecondary, 1, 1, true);
      addFlag(-(standBaseU + standDepth * 0.52), 0, tierHeight * 0.56, homeSecondary, homePrimary, 2, 1, true);
      addFlag(-(standBaseU + standDepth * 0.44), homeStandHalfV * 0.56, tierHeight * 0.5, homePrimary, homeSecondary, 3, 1, true);
    } else if (stadiumPolicy === 'family') {
      addFlag(-(standBaseU + standDepth * 0.38), 0, tierHeight * 0.44, homePrimary, homeSecondary, 4, 1, false);
    } else if (stadiumPolicy === 'balanced') {
      addFlag(-(standBaseU + standDepth * 0.4), -36, tierHeight * 0.45, homePrimary, homeSecondary, 5, 1, false);
      addFlag(-(standBaseU + standDepth * 0.4), 36, tierHeight * 0.45, homeSecondary, homePrimary, 6, 1, false);
    }

    if (creativeFanSectionsEnabled) {
      addFlag(-(standBaseU + standDepth * 0.48), -Math.min(24, homeStandHalfV * 0.35), tierHeight * 0.52, homeSecondary, homePrimary, 7, 1, true);
      addFlag(-(standBaseU + standDepth * 0.52), Math.min(24, homeStandHalfV * 0.35), tierHeight * 0.56, homePrimary, homeSecondary, 8, 1, false);
      if (homeCurvaFill > 0.42) {
        addFlag(-(standBaseU + standDepth * 0.64), -homeStandHalfV * 0.72, tierHeight * 0.68, homePrimary, homeSecondary, 9, 1, false);
        addFlag(-(standBaseU + standDepth * 0.64), homeStandHalfV * 0.72, tierHeight * 0.66, homeSecondary, homePrimary, 10, 1, false);
      }
    }
  }

  if (creativeFanSectionsEnabled && bottomFill > 0.2) {
    addFlag(-Math.min(78, topStandHalfU * 0.55), -(standBaseV + standDepth * 0.35), tierHeight * 0.45, homePrimary, homeSecondary, 14, 1, false, 'back');
    addFlag(Math.min(64, topStandHalfU * 0.48), -(standBaseV + standDepth * 0.35), tierHeight * 0.45, homeSecondary, homePrimary, 15, 1, false, 'back');
    if (hasBottomStand && !isBomboneraLayout) {
      addFlag(-92, standBaseV + standDepth * 0.36, fgTierHeight * 0.5, homePrimary, homeSecondary, 16, 1, false, 'front');
      addFlag(48, standBaseV + standDepth * 0.36, fgTierHeight * 0.5, homeSecondary, homePrimary, 17, 1, false, 'front');
    }
  }

  if (hasAwayEndStand && awayEndFill > 0.12) {
    addFlag(standBaseU + standDepth * 0.45, 0, rightTierHeight * 0.6, awaySecondary, awayPrimary, 11, -1, false);
    if (awayEndFill > 0.4) {
      addFlag(standBaseU + standDepth * 0.52, -68, rightTierHeight * 0.68, awayPrimary, awaySecondary, 12, -1, false);
      addFlag(standBaseU + standDepth * 0.52, 68, rightTierHeight * 0.68, awayPrimary, awaySecondary, 13, -1, false);
    }
  }

  // 8. GLOWING ULTRAS PYRO FLARES & CONTINUOUS RISING SMOKE PLUMES
  const showAtmospherePyro = pyroActive || (occPct >= 70 && stadiumPolicy !== 'commercial' && hasHomeEndStand);
  if (showAtmospherePyro && hasHomeEndStand) {
    const p1 = project(-(standBaseU + standDepth * 0.7), -homeStandHalfV * 0.64, tierHeight * 0.7);
    const p2 = project(-(standBaseU + standDepth * 0.74), homeStandHalfV * 0.64, tierHeight * 0.72);
    pyros.push(
      { x: p1.x, y: p1.y, layer: 'back', glowColor: smokePrimary, smokeColor: smokePrimary, phase: 0.2, boost: pyroBoost || isUltras },
      { x: p2.x, y: p2.y, layer: 'back', glowColor: smokeSecondary, smokeColor: smokeSecondary, phase: 1.9, boost: pyroBoost || isUltras }
    );
    if (isUltras && homeCurvaFill > 0.5) {
      const pMid = project(-(standBaseU + standDepth * 0.58), 0, tierHeight * 0.58);
      pyros.push({
        x: pMid.x,
        y: pMid.y,
        layer: 'back',
        glowColor: '#FB923C',
        smokeColor: smokePrimary,
        phase: 3.4,
        boost: true,
      });
    }
  }
  if (pyroActive && hasAwayEndStand && awayEndFill > 0.25) {
    const a1 = project(standBaseU + 10, -50, 7);
    const a2 = project(standBaseU + 10, 50, 7);
    pyros.push(
      { x: a1.x, y: a1.y, layer: 'back', glowColor: awayPrimary, smokeColor: awayPrimary, phase: 2.7, boost: false, isAway: true },
      { x: a2.x, y: a2.y, layer: 'back', glowColor: awaySecondary, smokeColor: awaySecondary, phase: 4.5, boost: false, isAway: true }
    );
  }

  // 9. CAMERA FLASHES & STADIUM PHONE SPARKLES ACROSS ALL 4 STANDS
  const flashSpecs: Array<{ u: number; v: number; z: number; layer: 'back' | 'front' }> = [
    { u: -125, v: -(standBaseV + standDepth * 0.42), z: tierHeight * 0.58, layer: 'back' },
    { u: -52, v: -(standBaseV + standDepth * 0.62), z: tierHeight * 0.72, layer: 'back' },
    { u: 26, v: -(standBaseV + standDepth * 0.36), z: tierHeight * 0.52, layer: 'back' },
    { u: 108, v: -(standBaseV + standDepth * 0.54), z: tierHeight * 0.66, layer: 'back' },
    { u: -(standBaseU + standDepth * 0.54), v: -44, z: tierHeight * 0.62, layer: 'back' },
    { u: -(standBaseU + standDepth * 0.66), v: 18, z: tierHeight * 0.72, layer: 'back' },
    { u: -(standBaseU + standDepth * 0.42), v: 58, z: tierHeight * 0.52, layer: 'back' },
    { u: standBaseU + standDepth * 0.48, v: -34, z: rightTierHeight * 0.62, layer: 'back' },
    { u: standBaseU + standDepth * 0.56, v: 42, z: rightTierHeight * 0.68, layer: 'back' },
  ];
  if (hasBottomStand && !isBomboneraLayout) {
    flashSpecs.push(
      { u: -94, v: standBaseV + standDepth * 0.46, z: fgTierHeight * 0.64, layer: 'front' },
      { u: -18, v: standBaseV + standDepth * 0.58, z: fgTierHeight * 0.74, layer: 'front' },
      { u: 68, v: standBaseV + standDepth * 0.42, z: fgTierHeight * 0.6, layer: 'front' },
      { u: 124, v: standBaseV + standDepth * 0.52, z: fgTierHeight * 0.68, layer: 'front' }
    );
  }
  if (occPct >= 20) {
    flashSpecs.forEach((f, idx) => {
      const pt = project(f.u, f.v, f.z);
      flashes.push({
        x: pt.x,
        y: pt.y,
        layer: f.layer,
        phase: hash01(idx * 37.3) * 6.28,
        period: 1.6 + hash01(idx * 53.1) * 2.4,
        warm: idx % 3 === 0,
      });
    });
  }

  // 10. FLUTTERING CLUB-COLOR TICKER-TAPE & GOAL CONFETTI
  const confettiCount = hasTickerConfetti || isUltras ? 28 : occPct >= 55 ? 16 : 8;
  const confettiPalette = [homePrimary, homeSecondary, '#FFFFFF', '#FDE047'];
  for (let i = 0; i < confettiCount; i++) {
    const onHomeEnd = i < confettiCount * 0.65;
    const u = onHomeEnd
      ? -(standBaseU + 4 + standDepth * (0.2 + hash01(i * 11.1) * 0.65))
      : -topStandHalfU * 0.75 + topStandHalfU * 1.5 * hash01(i * 19.3);
    const v = onHomeEnd
      ? -(homeStandHalfV * 0.85) + homeStandHalfV * 1.7 * hash01(i * 23.7)
      : -(standBaseV + 6 + standDepth * (0.18 + hash01(i * 29.1) * 0.55));
    const z = tierHeight * (0.55 + hash01(i * 31.7) * 0.6);
    const pt = project(u, v, z);
    confetti.push({
      x: pt.x,
      y: pt.y,
      layer: 'back',
      color: confettiPalette[i % confettiPalette.length],
      phase: hash01(i * 43.9) * Math.PI * 2,
      driftX: (hash01(i * 59.3) - 0.5) * 14,
      fallSpan: 18 + hash01(i * 67.1) * 20,
      size: 2.1 + hash01(i * 71.3) * 1.5,
      spinSpeed: 3.2 + hash01(i * 79.7) * 4.0,
    });
  }

  // 11. ANIMATED PITCHSIDE LED PERIMETER SWEEP SEGMENTS (Top touchline + Home & Away ends)
  if (!isAmateurGround) {
    const topLedCount = 8;
    for (let i = 0; i < topLedCount; i++) {
      const u1 = -168 + (336 * i) / topLedCount;
      const u2 = -168 + (336 * (i + 1)) / topLedCount;
      const p1 = project(u1, -(standBaseV - 2), 3.6);
      const p2 = project(u2, -(standBaseV - 2), 3.6);
      ledSegments.push({
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        color: i % 2 === 0 ? homePrimary : homeSecondary,
        phase: i * 0.55,
      });
    }
    const endLedCount = 4;
    for (let i = 0; i < endLedCount; i++) {
      const v1 = -96 + (192 * i) / endLedCount;
      const v2 = -96 + (192 * (i + 1)) / endLedCount;
      const pL1 = project(-(standBaseU - 2), v1, 3.6);
      const pL2 = project(-(standBaseU - 2), v2, 3.6);
      ledSegments.push({
        x1: pL1.x,
        y1: pL1.y,
        x2: pL2.x,
        y2: pL2.y,
        color: i % 2 === 0 ? homeSecondary : homePrimary,
        phase: (i + 4) * 0.65,
      });
      if (hasAwayEndStand) {
        const pR1 = project(standBaseU - 2, v1, 3.6);
        const pR2 = project(standBaseU - 2, v2, 3.6);
        ledSegments.push({
          x1: pR1.x,
          y1: pR1.y,
          x2: pR2.x,
          y2: pR2.y,
          color: i % 2 === 0 ? awayPrimary : awaySecondary,
          phase: (i + 2) * 0.65,
        });
      }
    }
  }

  return {
    backFans,
    frontFans,
    flags,
    pyros,
    flashes,
    confetti,
    ledSegments,
  };
}

/**
 * Computes a single supporter's vertical jump offset, raised-scarf intensity (0..1),
 * and horizontal sway at animation time `tSec` for a given stadium excitement level.
 */
export function evaluateFanMotion(
  fan: AnimatedFanNode,
  tSec: number,
  isLive: boolean,
  isGoal: boolean,
  goalSide?: GoalCelebrationSide
): { dy: number; swayX: number; scarfLift: number; armsUp: boolean } {
  const effectiveGoalSide: GoalCelebrationSide = isGoal
    ? goalSide === undefined
      ? 'home'
      : goalSide
    : null;
  const isAwayFan = fan.section === 'away';
  const fanCelebrating =
    (effectiveGoalSide === 'home' && !isAwayFan) ||
    (effectiveGoalSide === 'away' && isAwayFan);
  const fanConceding =
    (effectiveGoalSide === 'home' && isAwayFan) ||
    (effectiveGoalSide === 'away' && !isAwayFan);

  if (fanConceding) {
    const subtleBreath = Math.abs(Math.sin(tSec * 1.4 * fan.freq + fan.phase)) * 0.12;
    return { dy: -subtleBreath, swayX: 0, scarfLift: 0, armsUp: false };
  }

  const energy = fanCelebrating ? 1.85 : isLive ? 1.35 : 1.0;
  const sectionBoost = fan.section === 'home' ? 1.25 : fan.section === 'away' ? (fanCelebrating ? 1.3 : 1.1) : 0.92;

  // Travelling stadium Mexican wave sweeping around the entire bowl
  const waveRaw = Math.sin(tSec * (fanCelebrating ? 4.4 : isLive ? 2.8 : 1.9) - fan.bowlAngle * 2.4);
  const waveCrest = Math.max(0, waveRaw);

  // Per-fan rhythmic jumping & chanting bounce
  const chantSpeed = (fanCelebrating ? 9.2 : isLive ? 6.4 : 4.2) * fan.freq;
  const hop = Math.abs(Math.sin(tSec * chantSpeed + fan.phase));

  const amp = (1.6 + waveCrest * 2.1) * energy * sectionBoost * fan.scale;
  const dy = -(hop * amp);
  const swayX = Math.sin(tSec * (2.6 * fan.freq) + fan.phase) * (0.65 + waveCrest * 0.65) * energy;

  // Scarf lifts smoothly during wave crests, chants, and continuously during own-team goals
  const scarfLift = fan.hasScarf
    ? Math.min(1, fanCelebrating ? 0.72 + hop * 0.28 : waveCrest * 0.85 + (hop > 0.72 ? 0.38 : 0))
    : 0;
  const armsUp = fan.hasArms && (fanCelebrating || waveCrest > 0.52 || hop > 0.76);

  return { dy, swayX, scarfLift, armsUp };
}

/**
 * Computes 4 cloth control points for a fluttering waving flag at time `tSec`.
 */
export function evaluateFlagWave(
  flag: AnimatedFlagNode,
  tSec: number,
  isLive: boolean,
  isGoal: boolean,
  goalSide?: GoalCelebrationSide
): {
  midX: number;
  midY: number;
  tipX: number;
  tipY: number;
  ripple: number;
} {
  const effectiveGoalSide: GoalCelebrationSide = isGoal
    ? goalSide === undefined
      ? 'home'
      : goalSide
    : null;
  const isAwayFlag = flag.dir === -1;
  const flagCelebrating =
    (effectiveGoalSide === 'home' && !isAwayFlag) ||
    (effectiveGoalSide === 'away' && isAwayFlag);
  const flagConceding =
    (effectiveGoalSide === 'home' && isAwayFlag) ||
    (effectiveGoalSide === 'away' && !isAwayFlag);

  const speedMul = flagCelebrating ? 1.55 : flagConceding ? 0.35 : isLive ? 1.25 : 1.0;
  const ampMul = flagConceding ? 0.25 : 1.0;
  const t = tSec * flag.speed * speedMul + flag.phase;
  const w1 = Math.sin(t) * 2.4 * ampMul;
  const w2 = Math.sin(t - 1.35) * 3.8 * ampMul;
  const poleTopY = flag.y - flag.poleHeight;

  return {
    midX: flag.x + flag.dir * flag.flagWidth * 0.52,
    midY: poleTopY + w1,
    tipX: flag.x + flag.dir * (flag.flagWidth - Math.abs(w2) * 0.28),
    tipY: poleTopY + 1.2 + w2,
    ripple: Math.cos(t - 0.6) * ampMul,
  };
}

/**
 * Computes a smoke puff's lifecycle progress [0..1), screen position, radius, and opacity
 * for a continuously rising, curling pyro plume.
 */
export function evaluateSmokePuff(
  pyro: AnimatedPyroNode,
  puffIndex: number,
  puffCount: number,
  tSec: number,
  isGoal: boolean
): { x: number; y: number; radius: number; opacity: number } {
  const cycleSec = pyro.boost || isGoal ? 3.0 : 3.8;
  const raw = (tSec / cycleSec + puffIndex / puffCount + pyro.phase * 0.13) % 1;
  const progress = raw < 0 ? raw + 1 : raw;

  const riseDist = (pyro.boost || isGoal ? 36 : 26) * progress;
  const windDrift = (10 + (pyro.boost ? 6 : 0)) * progress + Math.sin(progress * 5.2 + pyro.phase + puffIndex) * 4.2;
  const baseR = pyro.boost || isGoal ? 4.4 : 3.2;
  const radius = baseR + progress * (pyro.boost || isGoal ? 12.5 : 8.5);
  // Smooth fade-in then long soft dissipate
  const fadeIn = Math.min(1, progress * 5.0);
  const fadeOut = Math.pow(1 - progress, 1.35);
  const opacity = fadeIn * fadeOut * (pyro.boost || isGoal ? 0.44 : 0.32);

  return {
    x: pyro.x + windDrift,
    y: pyro.y - 4 - riseDist,
    radius,
    opacity,
  };
}

/**
 * Computes camera flash starburst intensity [0..1] at time `tSec`.
 */
export function evaluateCameraFlash(
  flash: AnimatedFlashNode,
  tSec: number,
  isDaytime: boolean,
  isLive: boolean,
  isGoal: boolean
): number {
  const speedMul = isGoal ? 2.2 : isLive ? 1.45 : 1.0;
  const phase = ((tSec * speedMul + flash.phase) % flash.period) / flash.period;
  // Crisp sharp flash pulse lasting ~16% of each period
  const pulseWindow = isGoal ? 0.26 : 0.16;
  if (phase > pulseWindow) return 0;
  const peak = Math.sin((phase / pulseWindow) * Math.PI);
  const dayScale = isDaytime ? (isGoal ? 0.85 : 0.58) : 1.0;
  return peak * dayScale;
}

/**
 * Computes exact SVG `viewBox="0 0 800 500" preserveAspectRatio="xMidYMid meet"`
 * transform parameters so an overlay `<canvas>` matches SVG pixel coordinates 1:1.
 */
export function computeMeetCanvasTransform(
  containerWidth: number,
  containerHeight: number,
  viewBoxWidth = 800,
  viewBoxHeight = 500
): { scale: number; offsetX: number; offsetY: number } {
  const cw = Math.max(1, containerWidth);
  const ch = Math.max(1, containerHeight);
  const scale = Math.min(cw / viewBoxWidth, ch / viewBoxHeight);
  const offsetX = (cw - viewBoxWidth * scale) / 2;
  const offsetY = (ch - viewBoxHeight * scale) / 2;
  return { scale, offsetX, offsetY };
}
