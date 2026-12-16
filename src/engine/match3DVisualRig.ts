/**
 * Pure biomechanics & 3D goal-net geometry/ripple math for live match visuals.
 * Zero per-frame allocations; decoupled from DOM/WebGL renderer so node:test can verify every invariant.
 */

export interface ArticulatedLegPose {
  leftHipX: number;
  leftKneeX: number;
  rightHipX: number;
  rightKneeX: number;
  leftArmX: number;
  rightArmX: number;
  torsoTwistY: number;
  runBob: number;
  sprintLean: number;
}

export interface GoalNetGeometryBuffers {
  positions: Float32Array;
  basePositions: Float32Array;
  uvs: Float32Array;
  pinWeights: Float32Array;
  indices: Uint16Array;
  vertexCount: number;
  xSign: -1 | 1;
}

function clampVal(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Computes realistic two-segment hip + knee biomechanics for running, jogging,
 * standing idle, and two-stage football kicking (backswing wind-up -> strike follow-through).
 *
 * Sign convention (player local +Z = forward, legs hanging along -Y):
 * - Negative hipX swings thigh FORWARD (+Z); positive hipX extends thigh BACKWARD (-Z).
 * - Knee flexion is strictly non-negative (kneeX >= 0), bending the shin/boot BACKWARD.
 */
export function computeArticulatedLegGait(
  stridePhase: number,
  speed: number,
  kickTimer: number,
  diveBlend: number,
  out: ArticulatedLegPose
): ArticulatedLegPose {
  const runBlend = clampVal((speed - 0.18) / 5.1, 0, 1);
  // Smooth ease-in curve so slow walk transitions organically into full sprint
  const strideAmp = runBlend * (0.42 + 0.58 * Math.sqrt(runBlend));

  // Left leg phase = stridePhase; Right leg is 180 deg out of phase
  const lSin = Math.sin(stridePhase);
  const lCos = Math.cos(stridePhase);
  const rSin = -lSin;
  const rCos = -lCos;

  // Asymmetric athletic hip swing: stronger knee-drive forward (-X) than rear extension (+X)
  const computeLegCycle = (s: number, c: number): [number, number] => {
    const forwardDrive = s > 0 ? -s * 0.84 : -s * 0.64;
    const hipX = forwardDrive * strideAmp;

    // Realistic running knee bend:
    // - Peak heel-flick during rear recovery (s < 0, c rising)
    // - Moderate tuck during mid-swing to clear turf
    // - Straightens near heel strike (s peaking forward)
    const recoveryFold = Math.max(0, -s * 0.72 - c * 0.58);
    const swingClearance = Math.max(0, -c) * 0.42;
    const stanceCushion = Math.max(0, s * 0.25) * 0.22;
    const kneeX = clampVal((recoveryFold * 1.18 + swingClearance + stanceCushion) * strideAmp, 0, 1.42);
    return [hipX, kneeX];
  };

  let [leftHipX, leftKneeX] = computeLegCycle(lSin, lCos);
  let [rightHipX, rightKneeX] = computeLegCycle(rSin, rCos);

  // Two-stage football kick (kickTimer counts down from 0.44 -> 0.0):
  // Stage 1 (progress 0..0.34): wind-up backswing + knee cock + plant-leg stability bend
  // Stage 2 (progress 0.34..1.0): whip hip forward + snap knee straight through ball -> relax
  if (kickTimer > 0 && diveBlend < 0.3) {
    const kickProgress = clampVal(1 - kickTimer / 0.44, 0, 1);
    let kickWeight = 0;
    let kickHip = 0;
    let kickKnee = 0;
    let plantKneeBoost = 0;

    if (kickProgress < 0.34) {
      const t = kickProgress / 0.34;
      const ease = Math.sin(t * Math.PI * 0.5);
      kickWeight = ease;
      kickHip = 0.58 * ease; // Draw kicking thigh back (+X)
      kickKnee = 1.28 * ease; // Cock shin/boot behind thigh
      plantKneeBoost = 0.28 * ease;
    } else {
      const t = (kickProgress - 0.34) / 0.66;
      const whip = Math.sin(t * Math.PI);
      const impactStraighten = Math.exp(-Math.pow((t - 0.28) / 0.22, 2));
      kickWeight = 1 - t * 0.65;
      kickHip = -1.16 * whip; // Whip leg forward (-X)
      kickKnee = Math.max(0.06, 0.32 * (1 - impactStraighten) + 0.14 * t);
      plantKneeBoost = 0.22 * whip;
    }

    rightHipX = rightHipX * (1 - kickWeight) + kickHip * kickWeight;
    rightKneeX = rightKneeX * (1 - kickWeight) + kickKnee * kickWeight;
    leftKneeX = clampVal(leftKneeX + plantKneeBoost, 0, 1.35);
    leftHipX = leftHipX * (1 - kickWeight * 0.5) + 0.14 * kickWeight;
  }

  // Goalkeeper full-stretch dive extends both legs cleanly with slight athletic knee bend
  if (diveBlend > 0.05) {
    const inv = 1 - diveBlend;
    leftHipX = leftHipX * inv + 0.12 * diveBlend;
    rightHipX = rightHipX * inv - 0.16 * diveBlend;
    leftKneeX = leftKneeX * inv + 0.26 * diveBlend;
    rightKneeX = rightKneeX * inv + 0.18 * diveBlend;
  }

  // Natural opposite arm swing + subtle upper-body counter-rotation + grounded vertical stride bounce
  const leftArmX = -leftHipX * 0.78;
  const rightArmX = -rightHipX * 0.78;
  const torsoTwistY = lSin * strideAmp * 0.13 * (1 - diveBlend);
  // Double-frequency bounce (2 pushes per full left+right cycle), zeroed cleanly at rest
  const runBob = Math.abs(Math.sin(stridePhase)) * strideAmp * 0.075 * (1 - diveBlend);
  const sprintLean = strideAmp * 0.17 * (1 - diveBlend);

  out.leftHipX = leftHipX || 0;
  out.leftKneeX = leftKneeX || 0;
  out.rightHipX = rightHipX || 0;
  out.rightKneeX = rightKneeX || 0;
  out.leftArmX = leftArmX || 0;
  out.rightArmX = rightArmX || 0;
  out.torsoTwistY = torsoTwistY || 0;
  out.runBob = runBob || 0;
  out.sprintLean = sprintLean || 0;
  return out;
}

/**
 * Generates an open-front 4-panel tapered football goal net (Back + Top Roof + Left Side + Right Side)
 * with subtle realistic catenary drape and per-vertex pin weights (0 on posts/crossbar/ground pins,
 * 1 in the billowing back pocket) for genuine vertex-wave ripple physics on goals.
 */
export function buildGoalNetGeometryBuffers(
  goalW: number,
  goalH: number,
  topD: number,
  bottomD: number,
  xSign: -1 | 1,
  segW = 14,
  segH = 7,
  segD = 6
): GoalNetGeometryBuffers {
  const halfW = goalW * 0.5;
  const posList: number[] = [];
  const uvList: number[] = [];
  const pinList: number[] = [];
  const idxList: number[] = [];

  const uvScale = 4.2; // Crisp stadium diamond/square net mesh scale

  const pushGrid = (
    cols: number,
    rows: number,
    evalVertex: (
      u: number,
      v: number
    ) => { x: number; y: number; z: number; texU: number; texV: number; pin: number }
  ) => {
    const baseIdx = posList.length / 3;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const p = evalVertex(u, v);
        posList.push(p.x, p.y, p.z);
        uvList.push(p.texU, p.texV);
        pinList.push(clampVal(p.pin, 0, 1));
      }
    }
    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = baseIdx + r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        idxList.push(a, d, b, b, d, e);
      }
    }
  };

  // 1. Back Net Panel (tapers from bottomD at turf up to topD at roof bar, with gentle natural sag)
  pushGrid(segW, segH, (u, v) => {
    const z = -halfW + u * goalW;
    const y = v * goalH;
    const baseDepth = bottomD + (topD - bottomD) * Math.pow(v, 0.85);
    // Subtle gravity drape inward toward pitch in the middle of the back panel
    const centerBell = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    const sagX = -xSign * centerBell * 0.085;
    const x = xSign * baseDepth + sagX;
    // Pinned firmly at ground (v=0), top rear bar (v=1), and side stanchion edges (u=0,1)
    const pin = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.85 + Math.sin(v * Math.PI) * 0.15;
    return { x, y, z, texU: u * goalW * uvScale, texV: v * goalH * uvScale, pin };
  });

  // 2. Top Roof Net Panel (spans from crossbar x=0 to rear top stanchion x=xSign*topD)
  pushGrid(segW, segD, (u, v) => {
    const z = -halfW + u * goalW;
    const x = xSign * v * topD;
    // Gentle roof sag between crossbar and rear stanchion
    const sagY = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.055;
    const y = goalH + sagY;
    // Pinned at crossbar (v=0) and side brackets (u=0,1), ripples gently near back roof
    const pin = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.55;
    return { x, y, z, texU: u * goalW * uvScale, texV: v * topD * uvScale, pin };
  });

  // 3. Left & Right Trapezoidal Side Net Panels (open front at x=0, tapering to angled back edge)
  for (const zSide of [-1, 1] as const) {
    const zPos = zSide * halfW;
    pushGrid(segD, segH, (u, v) => {
      const y = v * goalH;
      const rowDepth = bottomD + (topD - bottomD) * Math.pow(v, 0.85);
      const x = xSign * u * rowDepth;
      // Subtle lateral tautness bow
      const pin = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.5;
      const bowZ = -zSide * pin * 0.04;
      return {
        x,
        y,
        z: zPos + bowZ,
        texU: u * bottomD * uvScale,
        texV: v * goalH * uvScale,
        pin,
      };
    });
  }

  const positions = new Float32Array(posList);
  const basePositions = new Float32Array(posList);
  const uvs = new Float32Array(uvList);
  const pinWeights = new Float32Array(pinList);
  const indices = new Uint16Array(idxList);

  return {
    positions,
    basePositions,
    uvs,
    pinWeights,
    indices,
    vertexCount: positions.length / 3,
    xSign,
  };
}

/**
 * Applies a realistic traveling outward bulge + damped elastic ripple wave across goal net vertices
 * while keeping post, crossbar, and ground-frame attachment edges strictly pinned (pinWeight = 0).
 */
export function deformGoalNetRipple(
  positions: Float32Array,
  basePositions: Float32Array,
  pinWeights: Float32Array,
  xSign: -1 | 1,
  elapsedSec: number,
  rippleIntensity: number,
  impactZ = 0
): void {
  const n = pinWeights.length;
  if (rippleIntensity <= 0.001) {
    positions.set(basePositions);
    return;
  }

  const clampedIntensity = clampVal(rippleIntensity, 0, 1.35);
  for (let i = 0; i < n; i++) {
    const pin = pinWeights[i];
    const i3 = i * 3;
    const bx = basePositions[i3];
    const by = basePositions[i3 + 1];
    const bz = basePositions[i3 + 2];

    if (pin <= 0.0001) {
      positions[i3] = bx;
      positions[i3 + 1] = by;
      positions[i3 + 2] = bz;
      continue;
    }

    // Distance from ball impact zone across the net face
    const dz = bz - impactZ;
    const dy = by - 0.78;
    const distFromImpact = Math.hypot(dz, dy);
    const localFocus = Math.exp(-distFromImpact * 0.85);

    // Outward pocket billow + fast elastic mesh ripple wave traveling away from impact
    const wave = Math.sin(elapsedSec * 28 - distFromImpact * 4.5);
    const billow = (0.34 * localFocus + 0.12) * clampedIntensity;
    const ripple = wave * 0.16 * clampedIntensity;
    const pushX = xSign * pin * (billow + ripple);
    const liftY = pin * Math.abs(wave) * 0.06 * clampedIntensity;
    const lateralShakeZ = pin * Math.cos(elapsedSec * 22 + by * 3.1) * 0.045 * clampedIntensity;

    positions[i3] = bx + pushX;
    positions[i3 + 1] = by + liftY;
    positions[i3 + 2] = bz + lateralShakeZ;
  }
}
