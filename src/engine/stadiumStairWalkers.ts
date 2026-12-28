/**
 * Pure, zero-GC staircase & aisle walker engine for 3D Football Manager Sim stadiums.
 *
 * Extracts exact seat-free stair aisle paths matching `stadiumWebGLCrowd.ts` across
 * rectangular bowls, oval running-track arenas, and lower-league / amateur grounds,
 * scales active foot traffic authentically by league/country, division tier (1..11),
 * stadium capacity, and matchday attendance, and evaluates smooth stair-climbing
 * kinematics for GPU-instanced rendering (3 draw calls total).
 */

import {
  type AwaySectionFootprint,
  type GoalCelebrationSide,
  type HomeStandingTerraceFootprint,
  PLAYER_TUNNEL_CLEARANCE,
  type StadiumDimensions3D,
  computeHomeEndCols,
  computeSidelineCols,
  hashDeterministic,
  isEndStandAisle,
  isSidelineStandAisle,
} from './stadiumWebGLCrowd';

export type StairAisleSection =
  | 'north'
  | 'south'
  | 'home_end'
  | 'east_end'
  | 'corner'
  | 'oval';

export interface StairAislePath {
  id: string;
  section: StairAisleSection;
  kind: 'north' | 'south' | 'home_end' | 'east_end' | 'corner' | 'oval';
  /** Constant X coordinate (sidelines) or sign (-1/+1) for corners */
  anchorX: number;
  /** Constant Z coordinate (ends) or sign (-1/+1) for corners */
  anchorZ: number;
  /** Radial angle for oval or corner aisles */
  theta: number;
  /** Max stand height used in tierOffsetY */
  maxH: number;
  /** Minimum row fraction along the stair (avoiding front rail / player tunnel) */
  rfMin: number;
  /** Maximum row fraction along the stair */
  rfMax: number;
  /** Whether this aisle serves the visiting away supporter sector */
  isAwaySector: boolean;
  /** Priority weight for walker allocation (main stands weighted higher so they stay lively) */
  priorityWeight: number;
}

export interface StairWalkerSpec {
  aisleIndex: number;
  /** +1 = climbing uphill from lower rows toward upper concourse; -1 = descending toward seats */
  direction: 1 | -1;
  /** Lateral passing-lane offset (meters/world units) so uphill/downhill walkers pass cleanly */
  laneOffset: number;
  /** Full loop cycles per second */
  speed: number;
  /** Deterministic phase offset in [0, 1) */
  phaseOffset: number;
  /** Fraction of active walk spent glancing toward the pitch near pauseAtWalk (0 = continuous walk) */
  pauseDuration: number;
  /** Walk progress [0.22..0.76] where a brief pitch-glance pause can occur */
  pauseAtWalk: number;
  /** 0 = home primary, 1 = home secondary, 2 = casual neutral, 3 = away color */
  colorBucket: number;
  /** Skin tone index 0..4 */
  skinIndex: number;
  /** Slight height diversity multiplier */
  heightScale: number;
  /** Activation order threshold in [0, 1) */
  activationThreshold: number;
  /** Whether this spectator supports the away side */
  isAwayWalker: boolean;
}

export interface StadiumStairWalkersPlan {
  dims: StadiumDimensions3D;
  aisles: StairAislePath[];
  walkers: StairWalkerSpec[];
  maxWalkers: number;
}

export interface StairWalkerPose {
  x: number;
  y: number;
  z: number;
  /** Facing yaw in radians */
  yaw: number;
  /** Uphill/downhill torso pitch in radians */
  pitch: number;
  /** Step vertical bob / goal bounce */
  bobY: number;
  /** Signed leg swing angle in radians */
  strideSwing: number;
  /** Smooth concourse entry/exit visibility scale (0 = hidden off-aisle, 1 = full size) */
  scale: number;
  /** True while briefly pausing mid-stair to glance at the pitch */
  isPausing: boolean;
  /** True while celebrating a goal on the stairs */
  isCelebrating: boolean;
}

export interface StairWalkerTierCapacityParams {
  tier?: number;
  country?: string;
  capacity: number;
  isWorldCup?: boolean;
  aisleCount?: number;
}

export interface ActiveStairWalkerCountParams {
  maxWalkers: number;
  occPct: number;
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  isLive: boolean;
  isGoal?: boolean;
  isDerby?: boolean;
  isStadiumBan?: boolean;
  isUltraStrike?: boolean;
}

export interface BuildStadiumStairWalkersPlanParams {
  dims: StadiumDimensions3D;
  homeStandingFootprint: HomeStandingTerraceFootprint;
  awaySectionFootprint: AwaySectionFootprint;
  capacity: number;
  tier?: number;
  country?: string;
  isWorldCup?: boolean;
}

/** High-footfall top football nations with bustling matchday concourses and stands */
const HIGH_FOOTFALL_COUNTRIES = new Set(['GER', 'ENG']);
const STRONG_FOOTFALL_COUNTRIES = new Set([
  'ESP',
  'ITA',
  'BRA',
  'ARG',
  'MEX',
  'TUR',
]);
const SOLID_FOOTFALL_COUNTRIES = new Set([
  'FRA',
  'NED',
  'POR',
  'JPN',
  'USA',
  'SCO',
  'BEL',
  'POL',
  'AUT',
  'SUI',
]);

/** Matches `tierOffsetY` in `stadiumWebGLCrowd.ts` verbatim so feet sit cleanly on the steps. */
export function computeStairTierY(
  dims: StadiumDimensions3D,
  rf: number,
  maxH: number
): number {
  const base = 0.56 + rf * (maxH - 0.65);
  if (!dims.hasUpperRing) return base;
  let extra = rf >= 0.48 ? 0.34 : 0;
  if (dims.hasThirdTier && rf >= 0.74) extra += 0.32;
  return base + extra;
}

/** Matches `tierOffsetDepth` in `stadiumWebGLCrowd.ts` verbatim so walkers stay centered in aisles. */
export function computeStairTierDepth(
  dims: StadiumDimensions3D,
  rf: number
): number {
  const d = 0.48 + rf * (dims.standDepth - 0.85);
  if (!dims.hasUpperRing) return d;
  let extra = rf >= 0.48 ? 0.24 : 0;
  if (dims.hasThirdTier && rf >= 0.74) extra += 0.22;
  return d + extra;
}

/**
 * Evaluates the exact 3D point, uphill unit vector, and lateral right-hand unit vector
 * along a stair aisle at normalized row fraction `rf` (0 = front rail, 1 = back wall).
 */
export function evaluateAislePoint(
  dims: StadiumDimensions3D,
  aisle: StairAislePath,
  rf: number,
  laneOffset: number,
  out: { x: number; y: number; z: number; upX: number; upZ: number }
): void {
  const d = computeStairTierDepth(dims, rf);
  const y = computeStairTierY(dims, rf, aisle.maxH) + 0.03;

  if (aisle.kind === 'north') {
    // North stand (-Z), uphill is -Z, tangent right is +X
    out.x = aisle.anchorX + laneOffset;
    out.y = y;
    out.z = -(dims.standInnerZ + d);
    out.upX = 0;
    out.upZ = -1;
    return;
  }

  if (aisle.kind === 'south') {
    // South stand (+Z), uphill is +Z, tangent right is -X
    out.x = aisle.anchorX - laneOffset;
    out.y = y;
    out.z = dims.standInnerZ + d;
    out.upX = 0;
    out.upZ = 1;
    return;
  }

  if (aisle.kind === 'home_end') {
    // West / Home End (-X), uphill is -X, tangent right is -Z
    out.x = -(dims.standInnerX + d);
    out.y = y;
    out.z = aisle.anchorZ - laneOffset;
    out.upX = -1;
    out.upZ = 0;
    return;
  }

  if (aisle.kind === 'east_end') {
    // East End (+X), uphill is +X, tangent right is +Z
    out.x = dims.standInnerX + d;
    out.y = y;
    out.z = aisle.anchorZ + laneOffset;
    out.upX = 1;
    out.upZ = 0;
    return;
  }

  if (aisle.kind === 'corner') {
    const sx = aisle.anchorX;
    const sz = aisle.anchorZ;
    const cosT = Math.cos(aisle.theta);
    const sinT = Math.sin(aisle.theta);
    const rad = (dims.isRoundedBowl ? dims.cornerInnerR : 0.24) + d;
    const upX = sx * cosT;
    const upZ = sz * sinT;
    // Perpendicular horizontal vector to radial uphill
    const tanX = -upZ;
    const tanZ = upX;
    out.x = sx * (dims.straightHalfX + cosT * rad) + tanX * laneOffset;
    out.y = y + 0.02;
    out.z = sz * (dims.straightHalfZ + sinT * rad) + tanZ * laneOffset;
    out.upX = upX;
    out.upZ = upZ;
    return;
  }

  // Elliptical oval running-track radial aisle
  const cosT = Math.cos(aisle.theta);
  const sinT = Math.sin(aisle.theta);
  const rx = dims.ovalInnerRx + d;
  const rz = dims.ovalInnerRz + d;
  const tanX = -sinT;
  const tanZ = cosT;
  out.x = cosT * rx + tanX * laneOffset;
  out.y = y + 0.02;
  out.z = sinT * rz + tanZ * laneOffset;
  out.upX = cosT;
  out.upZ = sinT;
}

/**
 * Computes all seat-free staircase/aisle paths for a stadium, matching the exact aisle
 * gaps carved in `stadiumWebGLCrowd.ts`.
 */
export function buildStadiumStairAisles(
  dims: StadiumDimensions3D,
  homeStandingFootprint: HomeStandingTerraceFootprint,
  awaySectionFootprint: AwaySectionFootprint
): StairAislePath[] {
  const aisles: StairAislePath[] = [];

  if (dims.isOvalTrackBowl) {
    const smallArcStart = dims.hasHomeEndStand ? 0.78 * Math.PI : 1.22 * Math.PI;
    const smallArcEnd = 1.78 * Math.PI;
    const isAngleInSmallOvalStand = (theta: number): boolean => {
      if (!dims.isSmallOvalVenue) return true;
      const tNorm = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return tNorm >= smallArcStart + 0.05 && tNorm <= smallArcEnd - 0.05;
    };

    // Match the 16 radial stair aisles carved in `buildStadiumSeatLayout` (s % aisleStride === 0)
    const midDepth = computeStairTierDepth(dims, 0.5);
    const rxMid = dims.ovalInnerRx + midDepth;
    const rzMid = dims.ovalInnerRz + midDepth;
    const perimMid =
      Math.PI * (3 * (rxMid + rzMid) - Math.sqrt((3 * rxMid + rzMid) * (rxMid + 3 * rzMid)));
    const seatSteps = Math.max(96, Math.round(perimMid / (dims.isSmallOvalVenue ? 0.68 : 0.62)));
    const aisleStride = Math.max(8, Math.round(seatSteps / 16));

    for (let s = 0; s < seatSteps; s += aisleStride) {
      const theta = ((s + 0.5) / seatSteps) * Math.PI * 2;
      if (!isAngleInSmallOvalStand(theta)) continue;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Avoid clipping the central North player tunnel opening on the bottom rows
      const frontX = cosT * (dims.ovalInnerRx + computeStairTierDepth(dims, 0.05));
      const overlapsTunnel =
        sinT < -0.5 && Math.abs(frontX) < PLAYER_TUNNEL_CLEARANCE.halfWidthX + 0.45;
      const rfMin = overlapsTunnel ? 0.34 : 0.05;

      const southBlend = Math.max(0, sinT);
      const maxH = dims.isSmallOvalVenue
        ? dims.standHeight
        : dims.standHeight + (dims.southHeight - dims.standHeight) * southBlend * 0.65;

      const isHomeCurve = cosT < -0.62;
      const isAwayCurve =
        awaySectionFootprint.enabled &&
        sinT < awaySectionFootprint.ovalSinLimit &&
        cosT > awaySectionFootprint.ovalAwayCosMin &&
        cosT < awaySectionFootprint.ovalAwayCosMax;

      const section: StairAisleSection = isHomeCurve
        ? 'home_end'
        : sinT >= 0 && !dims.isSmallOvalVenue
        ? 'south'
        : 'north';

      // Main North/South sideline arcs carry highest concourse visibility
      const priorityWeight =
        section === 'north'
          ? isAwayCurve
            ? 0.9
            : 1.55
          : section === 'south'
          ? 1.4
          : 0.75;

      aisles.push({
        id: `oval_${s}`,
        section,
        kind: 'oval',
        anchorX: 0,
        anchorZ: 0,
        theta,
        maxH,
        rfMin,
        rfMax: 0.95,
        isAwaySector: isAwayCurve,
        priorityWeight,
      });
    }

    return aisles;
  }

  const colsSideline = computeSidelineCols(dims);
  const colsEnd = computeHomeEndCols(dims);

  // 1. North Main Stand (-Z) — Primary focal main stand!
  if (dims.hasTopStand) {
    const halfSpan = dims.isAmateurGround ? dims.pitchHalfX * 0.72 : dims.straightHalfX - 0.4;
    let addedNorth = 0;
    for (let c = 0; c < colsSideline; c++) {
      if (!isSidelineStandAisle(c, colsSideline)) continue;
      const cf = c / Math.max(1, colsSideline - 1);
      const x = -halfSpan + cf * halfSpan * 2;
      const isAwaySector =
        awaySectionFootprint.enabled &&
        awaySectionFootprint.stand === 'north' &&
        x >= awaySectionFootprint.dividerX + 0.12;
      const overlapsTunnel = Math.abs(x) < PLAYER_TUNNEL_CLEARANCE.halfWidthX + 0.35;
      aisles.push({
        id: `north_${c}`,
        section: 'north',
        kind: 'north',
        anchorX: x,
        anchorZ: 0,
        theta: 0,
        maxH: dims.standHeight,
        rfMin: overlapsTunnel ? 0.32 : 0.05,
        rfMax: 0.95,
        isAwaySector,
        priorityWeight: isAwaySector ? 0.95 : 1.75,
      });
      addedNorth++;
    }
    // Small amateur single-stand grounds (<28 cols): place two clean flank steps beside the wooden stand
    if (addedNorth === 0) {
      for (const side of [-1, 1] as const) {
        aisles.push({
          id: `north_amateur_${side < 0 ? 'L' : 'R'}`,
          section: 'north',
          kind: 'north',
          anchorX: side * (halfSpan + 0.42),
          anchorZ: 0,
          theta: 0,
          maxH: dims.standHeight,
          rfMin: 0.05,
          rfMax: 0.92,
          isAwaySector: false,
          priorityWeight: 1.5,
        });
      }
    }
  }

  // 2. South Foreground Sideline Stand (+Z)
  if (dims.hasBottomStand && !dims.isBomboneraLayout) {
    const halfSpan = dims.straightHalfX - 0.4;
    for (let c = 0; c < colsSideline; c++) {
      if (!isSidelineStandAisle(c, colsSideline)) continue;
      const cf = c / Math.max(1, colsSideline - 1);
      const x = -halfSpan + cf * halfSpan * 2;
      aisles.push({
        id: `south_${c}`,
        section: 'south',
        kind: 'south',
        anchorX: x,
        anchorZ: 0,
        theta: 0,
        maxH: dims.southHeight,
        rfMin: 0.05,
        rfMax: 0.95,
        isAwaySector: false,
        priorityWeight: 1.55,
      });
    }
  }

  // 3. Home Curva End (-X)
  if (dims.hasHomeEndStand) {
    const halfSpan = dims.isSemiProGround ? dims.straightHalfZ * 0.82 : dims.straightHalfZ - 0.4;
    if (homeStandingFootprint.enabled && homeStandingFootprint.hasMultiBay) {
      // Exact twin safe-standing gangways cleared in `buildStadiumSeatLayout`
      for (const side of [-1, 1] as const) {
        aisles.push({
          id: `home_gangway_${side < 0 ? 'N' : 'S'}`,
          section: 'home_end',
          kind: 'home_end',
          anchorX: 0,
          anchorZ: side * homeStandingFootprint.gangwayZ,
          theta: 0,
          maxH: dims.standHeight,
          rfMin: 0.05,
          rfMax: 0.95,
          isAwaySector: false,
          priorityWeight: 0.85,
        });
      }
    } else {
      for (let c = 0; c < colsEnd; c++) {
        if (!isEndStandAisle(c, colsEnd)) continue;
        const cf = c / Math.max(1, colsEnd - 1);
        const z = -halfSpan + cf * halfSpan * 2;
        // Never walk through a single-bay standing terrace without gangways
        if (
          homeStandingFootprint.enabled &&
          Math.abs(z) < homeStandingFootprint.halfSpanZ + 0.25
        ) {
          continue;
        }
        aisles.push({
          id: `home_end_${c}`,
          section: 'home_end',
          kind: 'home_end',
          anchorX: 0,
          anchorZ: z,
          theta: 0,
          maxH: dims.standHeight,
          rfMin: 0.05,
          rfMax: 0.95,
          isAwaySector: false,
          priorityWeight: 0.85,
        });
      }
    }
  }

  // 4. East Goal Stand (+X)
  if (dims.hasAwayEndStand) {
    const halfSpan = dims.straightHalfZ - 0.4;
    for (let c = 0; c < colsEnd; c++) {
      if (!isEndStandAisle(c, colsEnd)) continue;
      const cf = c / Math.max(1, colsEnd - 1);
      const z = -halfSpan + cf * halfSpan * 2;
      const isAwaySector =
        awaySectionFootprint.enabled &&
        awaySectionFootprint.stand === 'east_end' &&
        z <= awaySectionFootprint.dividerZ - 0.12;
      const rfMin =
        isAwaySector && awaySectionFootprint.minRowFrac > 0.05
          ? Math.min(0.88, awaySectionFootprint.minRowFrac)
          : 0.05;
      aisles.push({
        id: `east_end_${c}`,
        section: 'east_end',
        kind: 'east_end',
        anchorX: 0,
        anchorZ: z,
        theta: 0,
        maxH: dims.awayHeight,
        rfMin,
        rfMax: 0.95,
        isAwaySector,
        priorityWeight: isAwaySector ? 0.95 : 1.0,
      });
    }
  }

  // 5. Four Corner Mid-Aisles (theta = π/4)
  if (dims.hasCorners) {
    const quadrants: Array<{ sx: -1 | 1; sz: -1 | 1; skip: boolean; tag: string }> = [
      { sx: -1, sz: -1, skip: false, tag: 'NW' },
      { sx: 1, sz: -1, skip: false, tag: 'NE' },
      { sx: -1, sz: 1, skip: dims.isBomboneraLayout, tag: 'SW' },
      { sx: 1, sz: 1, skip: dims.isBomboneraLayout, tag: 'SE' },
    ];
    for (const q of quadrants) {
      if (q.skip) continue;
      const endH = q.sx === 1 ? dims.awayHeight : dims.standHeight;
      const sideH = q.sz === 1 ? dims.southHeight : dims.standHeight;
      aisles.push({
        id: `corner_${q.tag}`,
        section: 'corner',
        kind: 'corner',
        anchorX: q.sx,
        anchorZ: q.sz,
        theta: Math.PI * 0.25,
        maxH: (endH + sideH) * 0.5,
        rfMin: 0.08,
        rfMax: 0.94,
        isAwaySector: false,
        priorityWeight: 0.72,
      });
    }
  }

  return aisles;
}

/**
 * Resolves the authentic league/country concourse footfall multiplier.
 */
export function resolveLeagueStairFootfallMultiplier(
  country?: string,
  isWorldCup?: boolean
): number {
  if (isWorldCup) return 1.22;
  const code = (country ?? '').toUpperCase().trim();
  if (HIGH_FOOTFALL_COUNTRIES.has(code)) return 1.12;
  if (STRONG_FOOTFALL_COUNTRIES.has(code)) return 1.06;
  if (SOLID_FOOTFALL_COUNTRIES.has(code)) return 0.98;
  return 0.86;
}

/**
 * Resolves the division tier multiplier (Tier 1 flagship down to Tier 11 amateur).
 */
export function resolveTierStairMultiplier(tier?: number): number {
  const t = Math.max(1, Math.min(11, Math.round(tier ?? 1)));
  switch (t) {
    case 1:
      return 1.0;
    case 2:
      return 0.88;
    case 3:
      return 0.76;
    case 4:
      return 0.64;
    case 5:
      return 0.54;
    case 6:
      return 0.45;
    case 7:
    case 8:
      return 0.36;
    default:
      return 0.28;
  }
}

/**
 * Computes the maximum stair-walker pool size for a club's venue, scaling cleanly
 * across league/country, pyramid tier (1..11), stadium capacity, and available aisles.
 */
export function computeStairWalkerTierCapacity(
  params: StairWalkerTierCapacityParams
): number {
  const cap = Math.max(500, params.capacity || 5000);
  const leagueMult = resolveLeagueStairFootfallMultiplier(
    params.country,
    params.isWorldCup
  );
  const tierMult = params.isWorldCup ? 1.0 : resolveTierStairMultiplier(params.tier);

  // Smooth sublinear capacity curve: 1.5k -> ~7, 15k -> ~25, 45k -> ~48, 81k -> ~70
  const capBase = 6 + Math.pow(Math.max(0, cap - 1000) / 80000, 0.68) * 64;
  // Blend capacity & tier so a Tier 1 small-capacity ground is still livelier than a Tier 6 ground
  const blended = capBase * (0.42 + 0.58 * tierMult) * leagueMult;

  const aisleCap =
    typeof params.aisleCount === 'number' && params.aisleCount > 0
      ? Math.max(4, params.aisleCount * 6)
      : 78;

  return Math.max(4, Math.min(78, aisleCap, Math.round(blended)));
}

/**
 * Computes the live number of active stair walkers for the current matchday moment.
 * Strictly 0 during Venue empty-bowl inspection or behind-closed-doors stadium bans.
 */
export function computeActiveStairWalkerCount(
  params: ActiveStairWalkerCountParams
): number {
  if (
    params.emptyBowl ||
    !params.isMatchdayActive ||
    params.isStadiumBan ||
    params.maxWalkers <= 0 ||
    params.occPct <= 2
  ) {
    return 0;
  }

  const clampedOcc = Math.max(0, Math.min(100, params.occPct));
  const occFactor = Math.pow(clampedOcc / 100, 0.85);
  // Pre-match has heavier aisle traffic (arrivals, seat-finding, halftime/kickoff drinks);
  // live play maintains a natural, steady concourse trickle without distracting from the pitch.
  const phaseFactor = params.isLive ? 0.78 : 1.05;
  const derbyBoost = params.isDerby ? 1.12 : 1.0;
  const strikeFactor = params.isUltraStrike ? 0.7 : 1.0;

  const raw = Math.round(
    params.maxWalkers * occFactor * phaseFactor * derbyBoost * strikeFactor
  );
  const minFloor = clampedOcc >= 8 ? 1 : 0;
  return Math.max(minFloor, Math.min(params.maxWalkers, raw));
}

/**
 * Deterministically builds the full staircase walker plan for a stadium, weighting
 * North & South main stands so the broadcast view always looks authentically alive.
 */
export function buildStadiumStairWalkersPlan(
  params: BuildStadiumStairWalkersPlanParams
): StadiumStairWalkersPlan {
  const aisles = buildStadiumStairAisles(
    params.dims,
    params.homeStandingFootprint,
    params.awaySectionFootprint
  );

  if (aisles.length === 0) {
    return {
      dims: params.dims,
      aisles: [],
      walkers: [],
      maxWalkers: 0,
    };
  }

  const maxWalkers = computeStairWalkerTierCapacity({
    tier: params.tier,
    country: params.country,
    capacity: params.capacity,
    isWorldCup: params.isWorldCup,
    aisleCount: aisles.length,
  });

  // Build weighted aisle selection table so North/South main stands receive rich foot traffic
  const weightedAisleIndices: number[] = [];
  for (let i = 0; i < aisles.length; i++) {
    const slots = Math.max(1, Math.round(aisles[i].priorityWeight * 4));
    for (let s = 0; s < slots; s++) {
      weightedAisleIndices.push(i);
    }
  }

  const walkers: StairWalkerSpec[] = [];
  for (let i = 0; i < maxWalkers; i++) {
    const h1 = hashDeterministic(i * 19.37 + 3.11);
    const h2 = hashDeterministic(i * 41.73 + 7.91);
    const h3 = hashDeterministic(i * 67.19 + 13.43);
    const h4 = hashDeterministic(i * 93.53 + 21.17);
    const h5 = hashDeterministic(i * 127.81 + 37.29);

    // First round-robin through main aisles, then distribute across weighted pool
    const aisleIndex =
      i < aisles.length
        ? i
        : weightedAisleIndices[
            Math.floor(h1 * weightedAisleIndices.length) % weightedAisleIndices.length
          ];
    const aisle = aisles[aisleIndex];

    const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;
    // Right-hand passing lane (uphill slightly +0.15, downhill slightly -0.15) with small jitter
    const laneOffset = direction * (0.14 + (h2 - 0.5) * 0.05);

    // Natural stair-climbing pace: ~14–24s full aisle traversal depending on stand depth
    const depthScale = Math.max(0.75, Math.min(1.45, params.dims.standDepth / 9.5));
    const baseSpeed = (0.044 + h3 * 0.028) / depthScale;

    // ~38% of walkers briefly pause mid-stair for 1–2s to glance at the pitch before continuing
    const pauseDuration = h4 > 0.62 ? 0.08 + (h4 - 0.62) * 0.16 : 0;
    const pauseAtWalk = 0.26 + h5 * 0.48;

    const isAwayWalker = aisle.isAwaySector;
    let colorBucket: number;
    if (isAwayWalker) {
      colorBucket = h2 < 0.76 ? 3 : 2;
    } else if (h2 < 0.46) {
      colorBucket = 0; // Home primary jersey
    } else if (h2 < 0.68) {
      colorBucket = 1; // Home secondary jersey
    } else {
      colorBucket = 2; // Casual neutral jacket/hoodie
    }

    walkers.push({
      aisleIndex,
      direction,
      laneOffset,
      speed: baseSpeed,
      phaseOffset: (i / Math.max(1, maxWalkers) + h1 * 0.19) % 1,
      pauseDuration,
      pauseAtWalk,
      colorBucket,
      skinIndex: Math.floor(h3 * 5) % 5,
      heightScale: 0.92 + h5 * 0.15,
      activationThreshold: i / Math.max(1, maxWalkers),
      isAwayWalker,
    });
  }

  return {
    dims: params.dims,
    aisles,
    walkers,
    maxWalkers,
  };
}

const _aislePtScratch = { x: 0, y: 0, z: 0, upX: 0, upZ: 0 };

/**
 * Zero-allocation kinematic pose evaluator for a staircase walker at time `tSec`.
 * Writes directly into `out` so per-frame updates generate zero heap garbage.
 */
export function evaluateStairWalkerPose(
  dims: StadiumDimensions3D,
  walker: StairWalkerSpec,
  aisle: StairAislePath,
  tSec: number,
  isGoal: boolean,
  goalSide: GoalCelebrationSide,
  out: StairWalkerPose
): StairWalkerPose {
  // Cycle: 0..0.82 active on stairs, 0.82..1.00 inside concourse / seated row (scale = 0)
  const rawCycle = ((tSec * walker.speed + walker.phaseOffset) % 1 + 1) % 1;
  const activeSpan = 0.82;

  if (rawCycle >= activeSpan) {
    out.x = 0;
    out.y = -50;
    out.z = 0;
    out.yaw = 0;
    out.pitch = 0;
    out.bobY = 0;
    out.strideSwing = 0;
    out.scale = 0;
    out.isPausing = false;
    out.isCelebrating = false;
    return out;
  }

  const activeNorm = rawCycle / activeSpan; // 0..1 while visible on the staircase

  // Optional brief mid-stair glance toward the pitch
  let walkProg = activeNorm;
  let isPausing = false;
  if (walker.pauseDuration > 0.001) {
    const pStart = walker.pauseAtWalk;
    const pEnd = Math.min(0.88, pStart + walker.pauseDuration);
    const moveSpan = 1 - (pEnd - pStart);
    if (activeNorm < pStart) {
      walkProg = activeNorm / moveSpan;
    } else if (activeNorm <= pEnd) {
      walkProg = pStart / moveSpan;
      isPausing = true;
    } else {
      walkProg = (activeNorm - (pEnd - pStart)) / moveSpan;
    }
  }

  const clampedWalk = Math.max(0, Math.min(1, walkProg));
  const rf =
    walker.direction === 1
      ? aisle.rfMin + clampedWalk * (aisle.rfMax - aisle.rfMin)
      : aisle.rfMax - clampedWalk * (aisle.rfMax - aisle.rfMin);

  evaluateAislePoint(dims, aisle, rf, walker.laneOffset, _aislePtScratch);

  // Smooth entry/exit scale near top concourse & bottom entry so walkers never pop abruptly
  let edgeFade = 1;
  if (activeNorm < 0.08) {
    const u = activeNorm / 0.08;
    edgeFade = u * u * (3 - 2 * u);
  } else if (activeNorm > 0.92) {
    const u = (1 - activeNorm) / 0.08;
    edgeFade = u * u * (3 - 2 * u);
  }

  const celebrating =
    isGoal &&
    ((goalSide === 'home' && !walker.isAwayWalker) ||
      (goalSide === 'away' && walker.isAwayWalker) ||
      goalSide === undefined);

  const pitchYaw = Math.atan2(-_aislePtScratch.x, -_aislePtScratch.z);
  const moveDx = _aislePtScratch.upX * walker.direction;
  const moveDz = _aislePtScratch.upZ * walker.direction;
  const travelYaw = Math.atan2(moveDx, moveDz);

  out.x = _aislePtScratch.x;
  out.y = _aislePtScratch.y;
  out.z = _aislePtScratch.z;
  out.scale = edgeFade * walker.heightScale;
  out.isPausing = isPausing && !celebrating;
  out.isCelebrating = celebrating;

  if (celebrating) {
    // Pause on the steps, face the pitch, and bounce in celebration!
    const hopSin = Math.sin(tSec * 9.2 + walker.phaseOffset * 18.0);
    const hopAir = hopSin > 0 ? Math.pow(hopSin, 0.78) : 0;
    out.yaw = pitchYaw;
    out.pitch = 0.08;
    out.bobY = 0.04 + hopAir * 0.16;
    out.strideSwing = 0;
    return out;
  }

  if (isPausing) {
    out.yaw = pitchYaw;
    out.pitch = 0.06;
    out.bobY = Math.sin(tSec * 2.2 + walker.phaseOffset * 12) * 0.012;
    out.strideSwing = 0;
    return out;
  }

  // Smooth stair-climbing/descending cadence
  const cadence = 6.2 + (walker.speed * 42.0);
  const stepPhase = tSec * cadence + walker.phaseOffset * 24.0;
  out.yaw = travelYaw;
  out.pitch = walker.direction === 1 ? 0.14 : -0.05;
  out.bobY = Math.abs(Math.sin(stepPhase)) * 0.046;
  out.strideSwing = Math.sin(stepPhase) * 0.42;
  return out;
}
