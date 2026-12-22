/**
 * Pure deterministic layout & kinematics engine for 3D stadium exterior amenities
 * and attendance-scaled walking matchday fans.
 *
 * Guarantees:
 * - Amenities scale authentically across 4 architectural tiers (grassroots -> colossus)
 *   and adapt cleanly to rectangular, rounded, and elliptical oval stadium footprints.
 * - Both Matchday and Venue views generate the exact same deterministic exterior amenities.
 * - Walking exterior fans scale smoothly from sparse (empty/low occupancy) to bustling (sellout),
 *   and drop strictly to 0 in Venue mode (`emptyBowl === true`) or during a stadium ban.
 */

import { StadiumDimensions3D, hashDeterministic } from './stadiumWebGLCrowd';

export type ExteriorAmenityTier = 'grassroots' | 'regional' | 'professional' | 'colossus';

export type ExteriorAmenityKind =
  | 'clubhouse'
  | 'megastore'
  | 'food_kiosk'
  | 'snack_van'
  | 'ticket_booth'
  | 'turnstile_gate'
  | 'fan_plaza_fountain'
  | 'fan_stage_screen'
  | 'team_bus_home'
  | 'team_bus_away'
  | 'transit_station'
  | 'parking_lot'
  | 'bike_rack'
  | 'lamp_post'
  | 'plaza_flagpole';

export interface ExteriorAmenityPlacement {
  id: string;
  kind: ExteriorAmenityKind;
  x: number;
  z: number;
  rotY: number;
  scale: number;
  /** Footprint exclusion radius so perimeter trees never spawn inside buildings/kiosks/lots */
  clearanceRadius: number;
  /** Optional car count for parking lots */
  carCount?: number;
}

export interface ExteriorWalkerSpec {
  id: number;
  mode: 'promenade' | 'plaza_mingle';
  /** Normalized loop angle [0..2PI] at t=0 for promenade walkers */
  startAngle: number;
  /** Angular speed (rad/s) with sign (+1 CCW, -1 CW) */
  angularSpeed: number;
  /** Radial lane offset outside the outer stadium shell */
  laneOffset: number;
  /** For plaza_mingle walkers: anchor around an amenity */
  anchorX: number;
  anchorZ: number;
  mingleRadius: number;
  minglePhase: number;
  mingleSpeed: number;
  stridePhase: number;
  /** Color bucket: 0=homePrimary, 1=homeSecondary, 2=awayPrimary, 3=casualDark, 4=casualLight */
  colorBucket: number;
  skinIndex: number;
  heightScale: number;
  /** Normalized activation threshold [0..1] — walkers with threshold <= activeFrac are visible */
  activationThreshold: number;
}

export interface ExteriorFootprintMetrics {
  isOval: boolean;
  /** Outer wall semi-axes (world units from pitch center) */
  shellRx: number;
  shellRz: number;
  /** Plaza outer semi-axes */
  plazaRx: number;
  plazaRz: number;
  /** Walkable perimeter promenade centerline semi-axes */
  walkRx: number;
  walkRz: number;
}

export type ExteriorEntranceStyle =
  | 'heritage_gate'
  | 'concourse_portal'
  | 'grand_portal'
  | 'monumental_vestibule';

export interface ExteriorWallEntrancePlacement {
  id: string;
  style: ExteriorEntranceStyle;
  /** Which exterior wall side this portal is flush-mounted onto */
  side: 'north' | 'south' | 'west' | 'east';
  x: number;
  z: number;
  /** Outward-facing Y rotation so the portal canopy & doors project cleanly outward from the wall */
  rotY: number;
  /** Portal width along the wall tangent */
  width: number;
  /** Portal height clamped safely below the stand wall crest */
  height: number;
  /** Depth projecting outward from the outer stadium wall */
  depth: number;
  /** Whether this portal serves the away-fans concourse */
  isAwayGate?: boolean;
}

export interface StadiumExteriorPlan {
  tier: ExteriorAmenityTier;
  footprint: ExteriorFootprintMetrics;
  /** Architectural stadium entrances flush-mounted directly onto the outer stadium walls */
  entrances: ExteriorWallEntrancePlacement[];
  amenities: ExteriorAmenityPlacement[];
  maxWalkers: number;
  walkers: ExteriorWalkerSpec[];
}

export interface ExteriorWalkerPose {
  x: number;
  z: number;
  yaw: number;
  bobY: number;
  strideSwing: number;
}

/**
 * Classifies a stadium into one of four exterior campus scale tiers so amenities,
 * parking, transit, and walking-crowd caps match the venue's physical size.
 */
export function resolveExteriorAmenityTier(
  dims: Pick<StadiumDimensions3D, 'isAmateurGround' | 'isSemiProGround' | 'isMegaArena' | 'isColossus'>,
  capacity: number,
  clubTier?: number
): ExteriorAmenityTier {
  const safeCap = Math.max(500, capacity || 5000);
  if (dims.isColossus || dims.isMegaArena || safeCap >= 48000) {
    return 'colossus';
  }
  if (dims.isAmateurGround || safeCap < 5500) {
    return 'grassroots';
  }
  if (dims.isSemiProGround || safeCap < 18000 || (clubTier !== undefined && clubTier >= 4 && safeCap < 24000)) {
    return 'regional';
  }
  return 'professional';
}

/**
 * Returns the maximum exterior walking-fan pool for each venue scale tier.
 */
export function getMaxExteriorWalkersForTier(tier: ExteriorAmenityTier): number {
  switch (tier) {
    case 'grassroots':
      return 28;
    case 'regional':
      return 56;
    case 'professional':
      return 96;
    case 'colossus':
      return 140;
  }
}

/**
 * Computes the exact number of walking fans visible outside the stadium.
 *
 * Rules:
 * - Strictly 0 in Venue mode (`emptyBowl === true`), during a stadium ban, or when matchday is inactive.
 * - Scales smoothly from sparse stragglers when the stadium is nearly empty (low `occPct`)
 *   to full lively matchday crowds as the stadium approaches sellout (`occPct -> 100`).
 */
export function computeExteriorWalkerCount(params: {
  maxWalkers: number;
  occPct: number;
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  isStadiumBan?: boolean;
  isUltraStrike?: boolean;
}): number {
  const { maxWalkers, occPct, emptyBowl, isMatchdayActive, isStadiumBan, isUltraStrike } = params;
  if (emptyBowl || isStadiumBan || !isMatchdayActive || maxWalkers <= 0) {
    return 0;
  }
  const clampedOcc = Math.max(0, Math.min(100, occPct || 0));
  const strikeFactor = isUltraStrike ? 0.65 : 1.0;

  if (clampedOcc <= 0) {
    // Almost-empty matchday (not Venue emptyBowl): just a sparse handful of early/passing fans
    return Math.max(1, Math.round(maxWalkers * 0.05 * strikeFactor));
  }

  // Smooth curve: 6% base floor at 1% occ rising smoothly to 100% at sellout
  const norm = clampedOcc / 100;
  const eased = 0.06 + 0.94 * Math.pow(norm, 0.92);
  return Math.max(1, Math.min(maxWalkers, Math.round(maxWalkers * eased * strikeFactor)));
}

/**
 * Computes exact outer shell, plaza apron, and pedestrian promenade semi-axes
 * for oval, rounded, and rectangular stadiums.
 */
export function computeExteriorFootprintMetrics(dims: StadiumDimensions3D): ExteriorFootprintMetrics {
  const isOval = dims.isOvalTrackBowl || dims.isRoundedBowl;
  const baseRx = dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX;
  const baseRz = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;

  const shellRx = baseRx + dims.standDepth + (dims.isOvalTrackBowl ? 1.45 : 1.35);
  const shellRz = baseRz + dims.standDepth + (dims.isOvalTrackBowl ? 1.45 : 1.35);

  // Extended paved apron supports amenities + walking avenues around the full 360° perimeter
  const plazaPad = dims.isAmateurGround ? 9.4 : dims.isMegaArena || dims.isColossus ? 12.6 : 11.0;
  const plazaRx = shellRx + plazaPad;
  const plazaRz = shellRz + plazaPad;

  // Walkable promenade ring sits cleanly between the outer stadium walls and the amenity ring
  const walkRx = shellRx + 2.55;
  const walkRz = shellRz + 2.55;

  return {
    isOval,
    shellRx,
    shellRz,
    plazaRx,
    plazaRz,
    walkRx,
    walkRz,
  };
}

/**
 * Evaluates a point and tangent on either an ellipse (oval/rounded bowls)
 * or a smooth rounded-rectangle superellipse (rectangular bowls) so walking paths
 * hug the actual building silhouette without clipping corners.
 */
export function samplePerimeterLoop(
  angle: number,
  rx: number,
  rz: number,
  isOval: boolean
): { x: number; z: number; tx: number; tz: number } {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  if (isOval) {
    return {
      x: cosA * rx,
      z: sinA * rz,
      tx: -sinA * rx,
      tz: cosA * rz,
    };
  }

  // Smooth rounded-rectangle superellipse (n = 4, exponent = 0.52) matches rectangular stadium walls
  const exp = 0.52;
  const signC = cosA >= 0 ? 1 : -1;
  const signS = sinA >= 0 ? 1 : -1;
  const absC = Math.abs(cosA);
  const absS = Math.abs(sinA);
  const x = signC * Math.pow(absC, exp) * rx;
  const z = signS * Math.pow(absS, exp) * rz;

  // Finite-difference tangent for smooth corner yaw
  const eps = 0.012;
  const c2 = Math.cos(angle + eps);
  const s2 = Math.sin(angle + eps);
  const x2 = (c2 >= 0 ? 1 : -1) * Math.pow(Math.abs(c2), exp) * rx;
  const z2 = (s2 >= 0 ? 1 : -1) * Math.pow(Math.abs(s2), exp) * rz;

  return {
    x,
    z,
    tx: x2 - x,
    tz: z2 - z,
  };
}

/**
 * Checks whether a candidate `(x, z)` tree or prop point falls inside any amenity footprint
 * (so perimeter trees cleanly frame amenities instead of growing through roofs or buses).
 */
export function isPointBlockedByExteriorAmenities(
  x: number,
  z: number,
  amenities: readonly ExteriorAmenityPlacement[],
  extraPad = 0.8
): boolean {
  for (let i = 0; i < amenities.length; i++) {
    const a = amenities[i];
    const r = a.clearanceRadius + extraPad;
    const dx = x - a.x;
    const dz = z - a.z;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }
  return false;
}

/**
 * Computes deterministic architectural exterior stadium entrances anchored flush against
 * the stadium's actual outer facade walls (oval ellipse or straight stands).
 *
 * Guarantees:
 * - Zero floating: portals seat directly on the outer wall coordinates (`ovalInner + standDepth + 0.92`
 *   for ovals, `standInner + standDepth + 0.80` for straight stands, or Palcos wall face for Bombonera).
 * - Never overlaps South-Center OB broadcast bay or North-Center policy pavilion bay.
 * - Height is strictly clamped below the outer stand wall crest so portals never poke above the roof.
 */
export function buildStadiumWallEntrances(params: {
  dims: StadiumDimensions3D;
  tier: ExteriorAmenityTier;
  hasBottomStand?: boolean;
  isBombonera?: boolean;
}): ExteriorWallEntrancePlacement[] {
  const { dims, tier, isBombonera } = params;
  const hasBottom = params.hasBottomStand ?? dims.hasBottomStand;
  const style: ExteriorEntranceStyle =
    tier === 'colossus'
      ? 'monumental_vestibule'
      : tier === 'professional'
      ? 'grand_portal'
      : tier === 'regional'
      ? 'concourse_portal'
      : 'heritage_gate';

  const baseW =
    tier === 'colossus' ? 5.4 : tier === 'professional' ? 4.4 : tier === 'regional' ? 3.5 : 2.7;
  const baseH =
    tier === 'colossus' ? 3.35 : tier === 'professional' ? 2.75 : tier === 'regional' ? 2.25 : 1.75;
  const baseD =
    tier === 'colossus' ? 1.55 : tier === 'professional' ? 1.28 : tier === 'regional' ? 1.0 : 0.78;

  const clampH = (wallH: number) =>
    Number(Math.max(1.35, Math.min(baseH, wallH - 0.32)).toFixed(2));

  const entrances: ExteriorWallEntrancePlacement[] = [];

  if (dims.isOvalTrackBowl) {
    // Exact outer wall semi-axes matching ovalExtWall in stadiumWebGLBuilder.ts (extOuterD = standDepth + 0.92)
    const wallRx = dims.ovalInnerRx + dims.standDepth + 0.92;
    const wallRz = dims.ovalInnerRz + dims.standDepth + 0.92;

    const ovalSlots: Array<{
      id: string;
      side: 'north' | 'south' | 'west' | 'east';
      theta: number;
      isAwayGate?: boolean;
    }> =
      tier === 'colossus'
        ? [
            { id: 'ent-north-w', side: 'north', theta: -Math.PI * 0.61 },
            { id: 'ent-north-e', side: 'north', theta: -Math.PI * 0.39 },
            { id: 'ent-south-w', side: 'south', theta: Math.PI * 0.60 },
            { id: 'ent-south-e', side: 'south', theta: Math.PI * 0.40 },
            { id: 'ent-west-n', side: 'west', theta: -Math.PI * 0.88 },
            { id: 'ent-west-s', side: 'west', theta: Math.PI * 0.88 },
            { id: 'ent-east-n', side: 'east', theta: -Math.PI * 0.12, isAwayGate: true },
            { id: 'ent-east-s', side: 'east', theta: Math.PI * 0.12, isAwayGate: true },
          ]
        : tier === 'professional'
        ? [
            { id: 'ent-north-w', side: 'north', theta: -Math.PI * 0.62 },
            { id: 'ent-north-e', side: 'north', theta: -Math.PI * 0.38 },
            { id: 'ent-south-w', side: 'south', theta: Math.PI * 0.61 },
            { id: 'ent-south-e', side: 'south', theta: Math.PI * 0.39 },
            { id: 'ent-west', side: 'west', theta: Math.PI },
            { id: 'ent-east', side: 'east', theta: 0, isAwayGate: true },
          ]
        : [
            { id: 'ent-north-w', side: 'north', theta: -Math.PI * 0.65 },
            { id: 'ent-north-e', side: 'north', theta: -Math.PI * 0.35 },
            { id: 'ent-west', side: 'west', theta: Math.PI },
            { id: 'ent-east', side: 'east', theta: 0, isAwayGate: true },
          ];

    for (const slot of ovalSlots) {
      const cosT = Math.cos(slot.theta);
      const sinT = Math.sin(slot.theta);
      const x = cosT * wallRx;
      const z = sinT * wallRz;
      // Outward ellipse surface normal: (cosT / wallRx, sinT / wallRz)
      const nx = cosT / Math.max(1, wallRx);
      const nz = sinT / Math.max(1, wallRz);
      const rotY = Math.atan2(nx, nz);
      const wallH = sinT > 0 ? Math.min(dims.standHeight, dims.southHeight + 0.5) : dims.standHeight;

      entrances.push({
        id: slot.id,
        style,
        side: slot.side,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        rotY: Number(rotY.toFixed(3)),
        width: baseW,
        height: clampH(wallH),
        depth: baseD,
        isAwayGate: slot.isAwayGate,
      });
    }
    return entrances;
  }

  // Straight/Rounded box stands: exact outer wall face is at standInner + standDepth + 0.80
  const wallFaceX = dims.standInnerX + dims.standDepth + 0.8;
  const wallFaceZ = dims.standInnerZ + dims.standDepth + 0.8;

  // North Main Stand (-Z, faces outward toward -Z -> rotY = Math.PI)
  if (dims.hasTopStand) {
    const northHalfLen = dims.isAmateurGround ? dims.pitchHalfX * 0.75 : dims.straightHalfX;
    const xOff = Number(Math.max(3.6, northHalfLen * 0.54).toFixed(2));
    for (const [suffix, sign] of [
      ['w', -1],
      ['e', 1],
    ] as const) {
      entrances.push({
        id: `ent-north-${suffix}`,
        style,
        side: 'north',
        x: Number((sign * xOff).toFixed(2)),
        z: Number((-wallFaceZ).toFixed(2)),
        rotY: Number(Math.PI.toFixed(3)),
        width: baseW,
        height: clampH(dims.standHeight),
        depth: baseD,
      });
    }
  }

  // South Main Stand (+Z, faces outward toward +Z -> rotY = 0)
  // Keeps South-Center (x = 0) completely clear for OB broadcast trucks!
  if (isBombonera) {
    // Flush on the outer street face of La Bombonera's sheer Palcos VIP tower wall (z = standInnerZ + 2.9)
    const palcosFaceZ = dims.standInnerZ + 2.9;
    const xOff = Number(Math.max(4.4, dims.straightHalfX * 0.58).toFixed(2));
    for (const [suffix, sign] of [
      ['w', -1],
      ['e', 1],
    ] as const) {
      entrances.push({
        id: `ent-south-${suffix}`,
        style,
        side: 'south',
        x: Number((sign * xOff).toFixed(2)),
        z: Number(palcosFaceZ.toFixed(2)),
        rotY: 0,
        width: baseW,
        height: clampH(dims.standHeight + 1.4),
        depth: baseD,
      });
    }
  } else if (hasBottom && !dims.isAmateurGround) {
    const xOff = Number(Math.max(4.4, dims.straightHalfX * 0.56).toFixed(2));
    if (tier === 'regional') {
      entrances.push({
        id: 'ent-south-w',
        style,
        side: 'south',
        x: -xOff,
        z: Number(wallFaceZ.toFixed(2)),
        rotY: 0,
        width: baseW,
        height: clampH(dims.southHeight),
        depth: baseD,
      });
    } else {
      for (const [suffix, sign] of [
        ['w', -1],
        ['e', 1],
      ] as const) {
        entrances.push({
          id: `ent-south-${suffix}`,
          style,
          side: 'south',
          x: Number((sign * xOff).toFixed(2)),
          z: Number(wallFaceZ.toFixed(2)),
          rotY: 0,
          width: baseW,
          height: clampH(dims.southHeight),
          depth: baseD,
        });
      }
    }
  }

  // West / Home Curva End (-X, faces outward toward -X -> rotY = -Math.PI / 2)
  if (dims.hasHomeEndStand) {
    if (tier === 'colossus' && dims.straightHalfZ >= 5.2) {
      const zOff = Number((dims.straightHalfZ * 0.46).toFixed(2));
      for (const [suffix, sign] of [
        ['n', -1],
        ['s', 1],
      ] as const) {
        entrances.push({
          id: `ent-west-${suffix}`,
          style,
          side: 'west',
          x: Number((-wallFaceX).toFixed(2)),
          z: Number((sign * zOff).toFixed(2)),
          rotY: Number((-Math.PI / 2).toFixed(3)),
          width: baseW,
          height: clampH(dims.standHeight),
          depth: baseD,
        });
      }
    } else {
      entrances.push({
        id: 'ent-west',
        style,
        side: 'west',
        x: Number((-wallFaceX).toFixed(2)),
        z: 0,
        rotY: Number((-Math.PI / 2).toFixed(3)),
        width: baseW,
        height: clampH(dims.standHeight),
        depth: baseD,
      });
    }
  }

  // East / Away End (+X, faces outward toward +X -> rotY = +Math.PI / 2)
  if (dims.hasAwayEndStand) {
    if (tier === 'colossus' && dims.straightHalfZ >= 5.2) {
      const zOff = Number((dims.straightHalfZ * 0.46).toFixed(2));
      for (const [suffix, sign] of [
        ['n', -1],
        ['s', 1],
      ] as const) {
        entrances.push({
          id: `ent-east-${suffix}`,
          style,
          side: 'east',
          x: Number(wallFaceX.toFixed(2)),
          z: Number((sign * zOff).toFixed(2)),
          rotY: Number((Math.PI / 2).toFixed(3)),
          width: baseW,
          height: clampH(dims.awayHeight),
          depth: baseD,
          isAwayGate: true,
        });
      }
    } else {
      entrances.push({
        id: 'ent-east',
        style,
        side: 'east',
        x: Number(wallFaceX.toFixed(2)),
        z: 0,
        rotY: Number((Math.PI / 2).toFixed(3)),
        width: baseW,
        height: clampH(dims.awayHeight),
        depth: baseD,
        isAwayGate: true,
      });
    }
  }

  return entrances;
}

/**
 * Builds the complete deterministic exterior campus layout (wall entrances + amenities + walking fan specs)
 * for a stadium. Keeps the South-Center OB broadcast bay and North-Center policy pavilion bay unobstructed.
 */
export function buildStadiumExteriorPlan(params: {
  dims: StadiumDimensions3D;
  capacity: number;
  clubTier?: number;
  hasBottomStand?: boolean;
  isBombonera?: boolean;
}): StadiumExteriorPlan {
  const { dims, capacity, clubTier, hasBottomStand, isBombonera } = params;
  const tier = resolveExteriorAmenityTier(dims, capacity, clubTier);
  const footprint = computeExteriorFootprintMetrics(dims);
  const { isOval, shellRx, shellRz } = footprint;
  const entrances = buildStadiumWallEntrances({ dims, tier, hasBottomStand, isBombonera });
  const amenities: ExteriorAmenityPlacement[] = [];

  const placeOnRing = (
    id: string,
    kind: ExteriorAmenityKind,
    theta: number,
    ringOffset: number,
    clearanceRadius: number,
    opts: { scale?: number; faceInward?: boolean; yawOffset?: number; carCount?: number } = {}
  ) => {
    const sample = samplePerimeterLoop(theta, shellRx + ringOffset, shellRz + ringOffset, isOval);
    const inwardYaw = Math.atan2(-sample.x, -sample.z);
    const rotY = (opts.faceInward !== false ? inwardYaw : Math.atan2(sample.tx, sample.tz)) + (opts.yawOffset ?? 0);
    amenities.push({
      id,
      kind,
      x: Number(sample.x.toFixed(2)),
      z: Number(sample.z.toFixed(2)),
      rotY: Number(rotY.toFixed(3)),
      scale: opts.scale ?? 1,
      clearanceRadius,
      carCount: opts.carCount,
    });
  };

  const buildingScale =
    tier === 'colossus' ? 1.24 : tier === 'professional' ? 1.08 : tier === 'regional' ? 0.94 : 0.82;

  // -------------------------------------------------------------------------
  // 1. PRIMARY CLUB AMENITIES (Tier-Matched, Collision-Free Around 360°)
  //    Note: South-Center (theta ~ +PI/2) reserved for OB trucks
  //          North-Center (theta ~ -PI/2) reserved for Policy Tents / Lounges
  // -------------------------------------------------------------------------
  if (tier === 'grassroots') {
    placeOnRing('clubhouse-sw', 'clubhouse', Math.PI * 0.76, 5.2, 3.6, { scale: buildingScale });
    placeOnRing('ticket-w', 'ticket_booth', Math.PI * 1.0, 4.4, 2.2, { scale: 0.9 });
    placeOnRing('snack-van-se', 'snack_van', Math.PI * 0.24, 5.2, 3.2, { scale: 0.92 });
    placeOnRing('bike-rack-nw', 'bike_rack', -Math.PI * 0.85, 4.7, 2.3, { scale: 0.92 });
    placeOnRing('bus-home-nw', 'team_bus_home', -Math.PI * 0.66, 5.2, 3.3, {
      scale: 0.84,
      faceInward: false,
    });
    placeOnRing('bus-away-ne', 'team_bus_away', -Math.PI * 0.34, 5.2, 3.3, {
      scale: 0.84,
      faceInward: false,
    });
    placeOnRing('parking-e', 'parking_lot', -Math.PI * 0.02, 5.8, 4.8, {
      scale: 0.88,
      carCount: 5,
    });
  } else if (tier === 'regional') {
    placeOnRing('megastore-sw', 'megastore', Math.PI * 0.73, 5.6, 4.2, { scale: buildingScale });
    placeOnRing('ticket-sw', 'ticket_booth', Math.PI * 0.89, 5.0, 2.2, { scale: 0.94 });
    placeOnRing('gate-west', 'turnstile_gate', Math.PI, 3.4, 2.6, { scale: 0.95 });
    placeOnRing('gate-away-ne', 'turnstile_gate', -Math.PI * 0.22, 3.5, 2.6, { scale: 0.92 });
    placeOnRing('food-se', 'food_kiosk', Math.PI * 0.26, 5.4, 3.0, { scale: 0.95 });
    placeOnRing('food-nw', 'food_kiosk', -Math.PI * 0.84, 5.6, 3.0, { scale: 0.95 });
    placeOnRing('bus-home-nw', 'team_bus_home', -Math.PI * 0.68, 6.2, 3.6, {
      scale: 0.94,
      faceInward: false,
    });
    placeOnRing('bus-away-ne', 'team_bus_away', -Math.PI * 0.36, 6.2, 3.6, {
      scale: 0.94,
      faceInward: false,
    });
    placeOnRing('parking-e', 'parking_lot', Math.PI * 0.02, 6.3, 5.2, {
      scale: 0.94,
      carCount: 8,
    });
  } else if (tier === 'professional') {
    placeOnRing('megastore-sw', 'megastore', Math.PI * 0.72, 6.2, 4.8, { scale: buildingScale });
    placeOnRing('ticket-sw', 'ticket_booth', Math.PI * 0.85, 5.4, 2.4, { scale: 1.0 });
    placeOnRing('fountain-w', 'fan_plaza_fountain', Math.PI * 0.97, 6.6, 3.8, { scale: 1.02 });
    placeOnRing('gate-west', 'turnstile_gate', -Math.PI * 0.95, 3.5, 2.8, { scale: 1.04 });
    placeOnRing('gate-nw', 'turnstile_gate', -Math.PI * 0.75, 3.5, 2.8, { scale: 1.0 });
    placeOnRing('gate-away-ne', 'turnstile_gate', -Math.PI * 0.23, 3.5, 2.8, { scale: 1.0 });
    placeOnRing('food-se', 'food_kiosk', Math.PI * 0.26, 5.8, 3.2, { scale: 1.04 });
    placeOnRing('food-nw', 'food_kiosk', -Math.PI * 0.84, 6.0, 3.2, { scale: 1.02 });
    placeOnRing('food-ne', 'food_kiosk', -Math.PI * 0.14, 6.0, 3.2, { scale: 1.0 });
    placeOnRing('bus-home-nw', 'team_bus_home', -Math.PI * 0.68, 6.6, 3.8, {
      scale: 0.98,
      faceInward: false,
    });
    placeOnRing('bus-away-ne', 'team_bus_away', -Math.PI * 0.32, 6.6, 3.8, {
      scale: 0.98,
      faceInward: false,
    });
    placeOnRing('parking-e', 'parking_lot', Math.PI * 0.03, 6.6, 5.6, {
      scale: 1.04,
      carCount: 12,
    });
  } else {
    placeOnRing('food-sw', 'food_kiosk', Math.PI * 0.64, 6.4, 3.4, { scale: 1.1 });
    placeOnRing('megastore-sw', 'megastore', Math.PI * 0.75, 6.8, 5.2, { scale: buildingScale });
    placeOnRing('ticket-sw', 'ticket_booth', Math.PI * 0.84, 5.6, 2.5, { scale: 1.1 });
    placeOnRing('fountain-w', 'fan_plaza_fountain', Math.PI * 0.93, 6.8, 4.2, { scale: 1.16 });
    placeOnRing('gate-west', 'turnstile_gate', Math.PI, 3.6, 3.0, { scale: 1.16 });
    placeOnRing('fan-screen-w', 'fan_stage_screen', -Math.PI * 0.92, 7.0, 3.8, { scale: 1.12 });
    placeOnRing('food-nw', 'food_kiosk', -Math.PI * 0.82, 6.4, 3.4, { scale: 1.12 });
    placeOnRing('gate-nw', 'turnstile_gate', -Math.PI * 0.74, 3.7, 3.0, { scale: 1.1 });
    placeOnRing('bus-home-nw', 'team_bus_home', -Math.PI * 0.68, 7.2, 4.0, {
      scale: 1.06,
      faceInward: false,
    });
    placeOnRing('bus-away-ne', 'team_bus_away', -Math.PI * 0.31, 7.2, 4.0, {
      scale: 1.06,
      faceInward: false,
    });
    placeOnRing('gate-away-ne', 'turnstile_gate', -Math.PI * 0.23, 3.7, 3.0, { scale: 1.1 });
    placeOnRing('food-ne', 'food_kiosk', -Math.PI * 0.15, 6.4, 3.4, { scale: 1.1 });
    placeOnRing('parking-e', 'parking_lot', -Math.PI * 0.02, 7.0, 5.8, {
      scale: 1.12,
      carCount: 16,
    });
    placeOnRing('gate-east', 'turnstile_gate', Math.PI * 0.09, 3.6, 3.0, { scale: 1.12 });
    placeOnRing('transit-se', 'transit_station', Math.PI * 0.19, 7.2, 4.6, {
      scale: 1.08,
      faceInward: false,
    });
    placeOnRing('food-se', 'food_kiosk', Math.PI * 0.3, 6.2, 3.4, { scale: 1.12 });
  }

  // -------------------------------------------------------------------------
  // 2. ARCHITECTURAL PLAZA LAMP POSTS & CEREMONIAL FLAGPOLES AROUND WALKWAY
  // -------------------------------------------------------------------------
  const majorAmenities = amenities.slice();
  const lampCount = tier === 'colossus' ? 18 : tier === 'professional' ? 14 : tier === 'regional' ? 10 : 6;
  for (let i = 0; i < lampCount; i++) {
    const theta = (i / lampCount) * Math.PI * 2 + 0.11;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    if (sinT > 0.86 && Math.abs(cosT) < 0.32) continue;
    const probe = samplePerimeterLoop(theta, shellRx + 4.1, shellRz + 4.1, isOval);
    if (isPointBlockedByExteriorAmenities(probe.x, probe.z, majorAmenities, 0.2)) continue;
    placeOnRing(`lamp-${i}`, 'lamp_post', theta, 4.1, 0.9, { scale: tier === 'grassroots' ? 0.85 : 1.05 });
  }

  const flagpoleCount = tier === 'colossus' ? 6 : tier === 'professional' ? 4 : tier === 'regional' ? 2 : 0;
  for (let i = 0; i < flagpoleCount; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const theta = Math.PI + sideSign * (0.28 + rank * 0.14);
    const probe = samplePerimeterLoop(theta, shellRx + 4.85, shellRz + 4.85, isOval);
    if (isPointBlockedByExteriorAmenities(probe.x, probe.z, majorAmenities, 0.15)) continue;
    placeOnRing(`flagpole-${i}`, 'plaza_flagpole', theta, 4.85, 0.8, { scale: buildingScale });
  }

  // -------------------------------------------------------------------------
  // 3. DETERMINISTIC EXTERIOR WALKING FAN POOL (Attendance-Scaled at Runtime)
  // -------------------------------------------------------------------------
  const maxWalkers = getMaxExteriorWalkersForTier(tier);
  const mingleAnchors: Array<{ id: string; x: number; z: number }> = [
    ...amenities
      .filter(
        (a) =>
          a.kind === 'megastore' ||
          a.kind === 'clubhouse' ||
          a.kind === 'food_kiosk' ||
          a.kind === 'snack_van' ||
          a.kind === 'fan_plaza_fountain' ||
          a.kind === 'turnstile_gate' ||
          a.kind === 'transit_station'
      )
      .map((a) => ({ id: a.id, x: a.x, z: a.z })),
    ...entrances.map((e) => ({
      id: e.isAwayGate ? `${e.id}-away` : e.id,
      x: Number((e.x + Math.sin(e.rotY) * (e.depth + 1.55)).toFixed(2)),
      z: Number((e.z + Math.cos(e.rotY) * (e.depth + 1.55)).toFixed(2)),
    })),
  ];

  const walkers: ExteriorWalkerSpec[] = [];
  for (let i = 0; i < maxWalkers; i++) {
    const h1 = hashDeterministic(i * 19.7 + 3.1);
    const h2 = hashDeterministic(i * 43.3 + 7.9);
    const h3 = hashDeterministic(i * 71.1 + 13.7);
    const h4 = hashDeterministic(i * 101.9 + 29.3);

    const isMingle = mingleAnchors.length > 0 && h1 > 0.72;
    const anchor = isMingle ? mingleAnchors[i % mingleAnchors.length] : null;

    const startAngle = (i / maxWalkers) * Math.PI * 2 + (h2 - 0.5) * 0.35;
    const isNearAwaySector =
      (anchor && (anchor.id.includes('away') || anchor.id.includes('-ne'))) ||
      (startAngle > -1.35 && startAngle < -0.15) ||
      (startAngle > Math.PI * 2 - 1.35 && startAngle < Math.PI * 2 - 0.15);

    let colorBucket = 0;
    if (isNearAwaySector && h3 < 0.58) {
      colorBucket = 2;
    } else if (h3 < 0.52) {
      colorBucket = 0;
    } else if (h3 < 0.70) {
      colorBucket = 1;
    } else if (h3 < 0.86) {
      colorBucket = 3;
    } else {
      colorBucket = 4;
    }

    const activationThreshold = ((i * 0.61803398875) % 1 + 1) % 1;

    const dir = i % 2 === 0 ? 1 : -1;
    const avgRadius = (footprint.walkRx + footprint.walkRz) * 0.5;
    const linearSpeed = 1.35 + h2 * 1.05;
    const angularSpeed = dir * (linearSpeed / Math.max(12, avgRadius));

    const laneOffset = -1.0 + h4 * 2.35;

    walkers.push({
      id: i,
      mode: isMingle ? 'plaza_mingle' : 'promenade',
      startAngle,
      angularSpeed,
      laneOffset,
      anchorX: anchor ? anchor.x : 0,
      anchorZ: anchor ? anchor.z : 0,
      mingleRadius: 1.55 + h2 * 1.65,
      minglePhase: h3 * Math.PI * 2,
      mingleSpeed: dir * (0.28 + h4 * 0.24),
      stridePhase: h1 * Math.PI * 2,
      colorBucket,
      skinIndex: Math.floor(h4 * 6) % 6,
      heightScale: 0.9 + h2 * 0.2,
      activationThreshold,
    });
  }

  return {
    tier,
    footprint,
    entrances,
    amenities,
    maxWalkers,
    walkers,
  };
}

/**
 * Evaluates a single exterior walking fan's world-space position, facing yaw,
 * vertical walk bob, and leg-stride swing at time `tSec`. Zero allocations.
 */
export function evaluateExteriorWalkerPose(
  walker: ExteriorWalkerSpec,
  footprint: ExteriorFootprintMetrics,
  tSec: number,
  out: ExteriorWalkerPose
): ExteriorWalkerPose {
  if (walker.mode === 'promenade') {
    const theta = walker.startAngle + walker.angularSpeed * tSec;
    const rx = footprint.walkRx + walker.laneOffset;
    const rz = footprint.walkRz + walker.laneOffset;
    const sample = samplePerimeterLoop(theta, rx, rz, footprint.isOval);

    const dirSign = walker.angularSpeed >= 0 ? 1 : -1;
    const vx = sample.tx * dirSign;
    const vz = sample.tz * dirSign;

    const strideCycle = tSec * 7.2 + walker.stridePhase;
    out.x = sample.x;
    out.z = sample.z;
    out.yaw = Math.atan2(vx, vz);
    out.bobY = Math.abs(Math.sin(strideCycle)) * 0.055;
    out.strideSwing = Math.sin(strideCycle) * 0.52;
    return out;
  }

  const a = walker.minglePhase + walker.mingleSpeed * tSec;
  const localX = Math.cos(a) * walker.mingleRadius;
  const localZ = Math.sin(a) * walker.mingleRadius * 0.72;
  const vx = -Math.sin(a) * walker.mingleRadius * walker.mingleSpeed;
  const vz = Math.cos(a) * walker.mingleRadius * 0.72 * walker.mingleSpeed;

  let wx = walker.anchorX + localX;
  let wz = walker.anchorZ + localZ;

  const nx = wx / Math.max(1, footprint.shellRx + 0.9);
  const nz = wz / Math.max(1, footprint.shellRz + 0.9);
  const radialSq = nx * nx + nz * nz;
  if (radialSq < 1.0 && radialSq > 1e-6) {
    const push = 1.03 / Math.sqrt(radialSq);
    wx *= push;
    wz *= push;
  }

  const strideCycle = tSec * 5.6 + walker.stridePhase;
  out.x = wx;
  out.z = wz;
  out.yaw = Math.atan2(vx, vz);
  out.bobY = Math.abs(Math.sin(strideCycle)) * 0.04;
  out.strideSwing = Math.sin(strideCycle) * 0.38;
  return out;
}
