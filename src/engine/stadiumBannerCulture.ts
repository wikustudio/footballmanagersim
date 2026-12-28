import type { ClubCurvaCategory } from './clubCurvaScale';

export type StadiumBannerCultureMode = 'full_wrap' | 'corporate_strict';

export type PerimeterBannerZone =
  | 'home_end_wings'
  | 'north_side'
  | 'south_side'
  | 'upper_north'
  | 'upper_south'
  | 'upper_home'
  | 'top_north'
  | 'top_south'
  | 'top_home';

export type PerimeterBannerPattern =
  | 'h_band'
  | 'tri_stripe'
  | 'bordered_cloth'
  | 'vertical_bars';

export interface CountryBannerCultureProfile {
  country: string;
  mode: StadiumBannerCultureMode;
  /** Baseline eligibility fraction (0..1) of perimeter railing covered by supporter banners. */
  baseCoverageFrac: number;
  /** Whether supporter banners drape along the main North & South touchline stands. */
  allowSideStands: boolean;
  /** Whether upper-tier fascia balconies carry hanging supporter banners in multi-tier bowls. */
  allowUpperTierFascia: boolean;
  /** Extra fervor multiplier for iconic ultra/barra/curva nations. */
  fervorMult: number;
  /** Plain-English culture label for UI / tests. */
  description: string;
}

export interface PerimeterBannerSlot {
  id: string;
  zone: PerimeterBannerZone;
  /** Normalized position [-1, 1] along the stand span (for straight stands) or wing slot index (for home end). */
  centerFrac: number;
  /** Normalized half-width (in stand-span units) occupied by this cloth banner. */
  widthFrac: number;
  /** Vertical banner drop height multiplier (0.75..1.25). */
  heightScale: number;
  /** Visual pattern variant drawn from shared club-colored procedural atlas textures. */
  pattern: PerimeterBannerPattern;
  /** Color swap variant: 0 = club primary bg, 1 = club secondary bg, 2 = deep dark accent cloth. */
  colorVariant: 0 | 1 | 2;
  /** Deterministic visibility priority (lower numbers stay hung when attendance/tier drops). */
  priority: number;
  /** Side sign for home_end_wings (-1 = north wing, +1 = south wing). */
  wingSide?: -1 | 1;
}

export interface PerimeterBannerLayoutInput {
  country?: string | null;
  tier?: number | null;
  capacity?: number | null;
  /** Fraction of stadium filled (0..1). */
  fillRatio?: number | null;
  /** Home Curva scale category ('standard' | 'small_town' | 'micro' | 'reserve'). */
  curvaCategory?: ClubCurvaCategory | null;
  /** Active stadium policy ('ultras' | 'balanced' | 'family' | 'commercial'). */
  stadiumPolicy?: string | null;
  /** True when stadium has a second tier / upper ring. */
  hasUpperRing?: boolean;
  /** True for rivalry/derby fixtures. */
  isDerby?: boolean;
  /** True for closed-doors stadium ban. */
  isClosedDoors?: boolean;
  /** True during active ultra boycott/strike. */
  isUltraStrike?: boolean;
  /** True for non-matchday concerts/esports. */
  isNonMatchday?: boolean;
  /** Seed string for deterministic banner pattern variation per club. */
  seed?: string | number | null;
}

export interface PerimeterBannerLayoutResult {
  profile: CountryBannerCultureProfile;
  /** Effective computed coverage fraction (0..1) after tier, fans, policy, and club size. */
  coverageFrac: number;
  /** Ordered list of active perimeter railing banner slots to display. */
  banners: PerimeterBannerSlot[];
  /** Quick counts per zone for tests/telemetry. */
  counts: {
    total: number;
    homeEndWings: number;
    northSide: number;
    southSide: number;
    upperTier: number;
    topRail: number;
  };
}

/**
 * Countries with strict corporate perimeter regulations (clean sponsor fascia / LED boards,
 * banners heavily restricted to the supporters' end behind the goal).
 */
export const CORPORATE_STRICT_BANNER_COUNTRIES: ReadonlySet<string> = new Set([
  'USA',
  'CAN',
  'ENG',
  'SCO',
  'WAL',
  'AUS',
]);

/**
 * Countries famous for ultra-dense wall-to-wall Zaunfahnen / trapos / striscioni / banners
 * draped over nearly every perimeter railing across lower and upper tiers.
 */
export const PEAK_BANNER_CULTURE_COUNTRIES: ReadonlySet<string> = new Set([
  'GER',
  'ITA',
  'ARG',
  'BRA',
  'TUR',
  'GRE',
  'POL',
  'CRO',
  'AUT',
  'SWE',
  'CHI',
  'COL',
  'IDN',
]);

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getCountryBannerCultureProfile(
  country?: string | null,
  tier: number = 1
): CountryBannerCultureProfile {
  const code = String(country || 'GER').trim().toUpperCase() || 'GER';
  const safeTier = Math.max(1, Math.min(11, Math.round(tier || 1)));

  if (CORPORATE_STRICT_BANNER_COUNTRIES.has(code)) {
    // UK lower leagues (non-league T5–T7 / Championship edges) allow slightly more hometown flags
    // than Premier League, MLS, CPL, or A-League, while still far cleaner than Germany/Italy/South America.
    const isUkLowerTier = (code === 'ENG' || code === 'WAL') && safeTier >= 5;
    const isUkMidTier = code === 'ENG' && safeTier >= 3 && safeTier <= 4;
    const isScoLower = code === 'SCO' && safeTier >= 2;
    return {
      country: code,
      mode: 'corporate_strict',
      baseCoverageFrac: isUkLowerTier ? 0.34 : isUkMidTier || isScoLower ? 0.28 : code === 'SCO' ? 0.24 : 0.20,
      allowSideStands: isUkLowerTier,
      allowUpperTierFascia: false,
      fervorMult: isUkLowerTier ? 0.55 : isUkMidTier || isScoLower ? 0.45 : code === 'SCO' ? 0.42 : 0.35,
      description:
        code === 'USA' || code === 'CAN'
          ? 'Corporate perimeter rules — banners restricted to supporters end'
          : code === 'AUS'
          ? 'A-League corporate fascia — sparse banners behind active end'
          : isUkLowerTier
          ? 'British grassroots — modest hometown flags behind ends and edges'
          : 'UK broadcast regulations — clean touchlines, minimal supporter-end flags',
    };
  }

  if (PEAK_BANNER_CULTURE_COUNTRIES.has(code)) {
    return {
      country: code,
      mode: 'full_wrap',
      baseCoverageFrac: 0.94,
      allowSideStands: true,
      allowUpperTierFascia: true,
      fervorMult: 1.0,
      description: 'Full-stadium supporter banner culture (Zaunfahnen / trapos / striscioni)',
    };
  }

  // Standard global terrace banner culture (ESP, POR, FRA, NED, BEL, SUI, DEN, NOR, SVK,
  // MEX, ECU, PER, PAR, BOL, JPN, KOR, IND, etc.)
  return {
    country: code,
    mode: 'full_wrap',
    baseCoverageFrac: 0.84,
    allowSideStands: true,
    allowUpperTierFascia: true,
    fervorMult: 0.88,
    description: 'Active global banner culture draped across stand railings',
  };
}

/**
 * Computes tier scaling (0.36..1.00):
 * - Top flight (T1–T2) supports full stadium-wide fan-club coverage.
 * - Mid tiers (T3–T5) keep lively regional supporter presence.
 * - Grassroots tiers (T6–T11, e.g. German Oberliga/Verbandsliga/Kreisliga) scale
 *   down smoothly to a realistic handful of local town flags.
 */
function computeTierBannerScale(tier: number, capacity: number): number {
  const safeTier = Math.max(1, Math.min(11, Math.round(tier || 1)));
  const baseTierMult =
    safeTier === 1
      ? 1.0
      : safeTier === 2
      ? 0.92
      : safeTier === 3
      ? 0.84
      : safeTier === 4
      ? 0.76
      : safeTier === 5
      ? 0.68
      : safeTier === 6
      ? 0.60
      : safeTier === 7
      ? 0.54
      : safeTier === 8
      ? 0.48
      : safeTier === 9
      ? 0.43
      : safeTier === 10
      ? 0.39
      : 0.36;

  // Road-to-Glory bonus: a small lower-tier club that has expanded to a huge arena still fills more railings
  const capLift =
    capacity >= 45000 ? 0.14 : capacity >= 28000 ? 0.08 : capacity >= 15000 ? 0.03 : capacity <= 3000 ? -0.10 : 0;
  return Math.max(0.28, Math.min(1.0, baseTierMult + capLift));
}

function computeAttendanceBannerScale(fillRatio: number): number {
  const clamped = Math.max(0, Math.min(1.0, Number.isFinite(fillRatio) ? fillRatio : 0.75));
  // Even at low turnout, a loyal core hangs ~25% of their flags; near-sellout unlocks 100%
  if (clamped <= 0.02) return 0;
  return Math.min(1.0, 0.24 + clamped * 0.78);
}

function computePolicyBannerMult(policy?: string | null): number {
  const p = String(policy || 'balanced').trim().toLowerCase();
  if (p === 'ultras') return 1.15;
  if (p === 'family') return 0.58;
  if (p === 'commercial') return 0.38;
  return 1.0;
}

function computeCurvaCategoryBannerMult(cat?: ClubCurvaCategory | null): number {
  if (cat === 'reserve') return 0.22;
  if (cat === 'micro') return 0.46;
  if (cat === 'small_town') return 0.76;
  return 1.0;
}

const PATTERNS: readonly PerimeterBannerPattern[] = [
  'h_band',
  'tri_stripe',
  'bordered_cloth',
  'vertical_bars',
];

function buildZoneSlots(
  zone: PerimeterBannerZone,
  centers: readonly number[],
  halfWidth: number,
  seedVal: number,
  basePriority: number,
  wingSides?: readonly (-1 | 1)[],
  heightScale = 1.0
): PerimeterBannerSlot[] {
  const slots: PerimeterBannerSlot[] = [];
  for (let i = 0; i < centers.length; i++) {
    const h = hashSeed(`${seedVal}:${zone}:${i}`);
    const pattern = PATTERNS[h % PATTERNS.length];
    const rollColor = (h >>> 3) % 10;
    const colorVariant: 0 | 1 | 2 = rollColor < 5 ? 0 : rollColor < 8 ? 1 : 2;
    const jitterH = heightScale * (0.86 + ((h >>> 7) % 28) / 100);
    // Prioritize center-out / inner positions so sparse crowds still cluster banners naturally
    const distFromCenter = Math.abs(centers[i]);
    const priority = basePriority + distFromCenter * 0.35 + ((h >>> 11) % 10) * 0.01;
    slots.push({
      id: `${zone}-${i}`,
      zone,
      centerFrac: centers[i],
      widthFrac: halfWidth * (0.84 + ((h >>> 15) % 22) / 100),
      heightScale: Number(jitterH.toFixed(2)),
      pattern,
      colorVariant,
      priority: Number(priority.toFixed(3)),
      wingSide: wingSides?.[i],
    });
  }
  return slots;
}

/**
 * Generates deterministic, country-aware, tier-scaled, and fan-scaled railing banners
 * ("Zaunfahnen" / club flags) wrapped around the stadium perimeter.
 */
export function computePerimeterBannerLayout(
  input: PerimeterBannerLayoutInput
): PerimeterBannerLayoutResult {
  const tier = Math.max(1, Math.min(11, Math.round(input.tier ?? 1)));
  const capacity = Math.max(500, Number.isFinite(input.capacity) ? Number(input.capacity) : 18000);
  const profile = getCountryBannerCultureProfile(input.country, tier);
  const fillRatio = input.fillRatio ?? 0.78;

  if (input.isClosedDoors || input.isNonMatchday || fillRatio <= 0.01) {
    return {
      profile,
      coverageFrac: 0,
      banners: [],
      counts: { total: 0, homeEndWings: 0, northSide: 0, southSide: 0, upperTier: 0, topRail: 0 },
    };
  }

  const tierScale = computeTierBannerScale(tier, capacity);
  const attScale = computeAttendanceBannerScale(fillRatio);
  const policyMult = computePolicyBannerMult(input.stadiumPolicy);
  const curvaMult = computeCurvaCategoryBannerMult(input.curvaCategory);
  const derbyBoost = input.isDerby ? 0.16 : 0;
  const strikePenalty = input.isUltraStrike ? 0.25 : 1.0;

  const rawCoverage =
    profile.baseCoverageFrac * tierScale * attScale * policyMult * curvaMult * strikePenalty +
    (profile.mode === 'full_wrap' ? derbyBoost * attScale * strikePenalty : derbyBoost * 0.25);

  const maxCap = profile.mode === 'corporate_strict' ? 0.40 : 0.98;
  const coverageFrac = Number(Math.max(0, Math.min(maxCap, rawCoverage)).toFixed(3));

  const seedVal = hashSeed(`${input.country || 'GER'}:${input.seed ?? 'club'}`);

  // Build candidate slots across the full stadium perimeter.
  // Home End Wings flank the central crested Curva banner cleanly.
  const homeWingSlots = buildZoneSlots(
    'home_end_wings',
    [-0.78, -0.58, 0.58, 0.78, -0.91, 0.91],
    0.085,
    seedVal,
    0.05,
    [-1, -1, 1, 1, -1, 1],
    1.04
  );

  // North side touchline stand (skips central player tunnel mouth at ~0.0)
  const northSlots = profile.allowSideStands
    ? buildZoneSlots(
        'north_side',
        [-0.86, -0.68, -0.50, -0.32, -0.17, 0.17, 0.32, 0.50, 0.68, 0.86],
        0.072,
        seedVal,
        0.18,
        undefined,
        0.96
      )
    : [];

  // South side touchline stand (continuous railing facing the main broadcast camera!)
  const southSlots = profile.allowSideStands
    ? buildZoneSlots(
        'south_side',
        [-0.88, -0.71, -0.54, -0.37, -0.20, -0.02, 0.15, 0.32, 0.49, 0.66, 0.83],
        0.074,
        seedVal,
        0.14,
        undefined,
        0.98
      )
    : [];

  // Upper-tier balcony fascia (multi-tier bowls in banner-culture countries)
  const upperEnabled = Boolean(input.hasUpperRing && profile.allowUpperTierFascia);
  const upperNorthSlots = upperEnabled
    ? buildZoneSlots(
        'upper_north',
        [-0.78, -0.52, -0.26, 0.0, 0.26, 0.52, 0.78],
        0.095,
        seedVal,
        0.34,
        undefined,
        0.92
      )
    : [];
  const upperSouthSlots = upperEnabled
    ? buildZoneSlots(
        'upper_south',
        [-0.80, -0.54, -0.27, 0.0, 0.27, 0.54, 0.80],
        0.095,
        seedVal,
        0.32,
        undefined,
        0.92
      )
    : [];
  const upperHomeSlots = upperEnabled
    ? buildZoneSlots(
        'upper_home',
        [-0.66, -0.28, 0.28, 0.66],
        0.13,
        seedVal,
        0.24,
        undefined,
        1.0
      )
    : [];

  const selectByCoverage = (slots: PerimeterBannerSlot[], zoneMult = 1.0): PerimeterBannerSlot[] => {
    if (slots.length === 0) return [];
    const targetFrac = Math.min(1, coverageFrac * zoneMult);
    const keepCount =
      profile.mode === 'corporate_strict' && targetFrac > 0.06
        ? Math.min(slots.length, Math.max(1, Math.round(slots.length * targetFrac)))
        : Math.min(slots.length, Math.round(slots.length * targetFrac));
    if (keepCount <= 0) return [];
    return [...slots].sort((a, b) => a.priority - b.priority).slice(0, keepCount);
  };

  // In corporate-strict markets, only keep the tightest 1–2 wing flags on the active supporters' end
  const activeHomeWings =
    profile.mode === 'corporate_strict'
      ? selectByCoverage(homeWingSlots.slice(0, 4), 1.0).slice(0, profile.allowSideStands ? 3 : 2)
      : selectByCoverage(homeWingSlots, 1.15);

  // Side stands activate progressively in full-wrap markets (and very lightly in UK non-league)
  const activeNorth = profile.allowSideStands
    ? selectByCoverage(northSlots, profile.mode === 'corporate_strict' ? 0.65 : 1.04)
    : [];
  const activeSouth = profile.allowSideStands
    ? selectByCoverage(southSlots, profile.mode === 'corporate_strict' ? 0.65 : 1.06)
    : [];

  // Upper tier banners come online nicely as tier & attendance climb
  const upperGate = coverageFrac >= 0.36 ? 0.92 : 0.45;
  const activeUpperNorth = upperEnabled ? selectByCoverage(upperNorthSlots, upperGate) : [];
  const activeUpperSouth = upperEnabled ? selectByCoverage(upperSouthSlots, upperGate) : [];
  const activeUpperHome = upperEnabled ? selectByCoverage(upperHomeSlots, Math.min(1.0, upperGate + 0.12)) : [];

  // Top-of-stadium back railing banners (high parapet / upper deck back rail)
  const topRailEnabled = profile.mode === 'full_wrap' && profile.allowSideStands;
  const topNorthSlots = topRailEnabled
    ? buildZoneSlots(
        'top_north',
        [-0.72, -0.36, 0.0, 0.36, 0.72],
        0.105,
        seedVal,
        0.38,
        undefined,
        0.88
      )
    : [];
  const topSouthSlots = topRailEnabled
    ? buildZoneSlots(
        'top_south',
        [-0.74, -0.37, 0.0, 0.37, 0.74],
        0.105,
        seedVal,
        0.36,
        undefined,
        0.88
      )
    : [];
  const topHomeSlots = topRailEnabled
    ? buildZoneSlots(
        'top_home',
        [-0.58, 0.0, 0.58],
        0.14,
        seedVal,
        0.28,
        undefined,
        0.92
      )
    : [];

  const topGate = coverageFrac >= 0.42 ? 0.85 : 0.48;
  const activeTopNorth = topRailEnabled ? selectByCoverage(topNorthSlots, topGate) : [];
  const activeTopSouth = topRailEnabled ? selectByCoverage(topSouthSlots, topGate) : [];
  const activeTopHome = topRailEnabled ? selectByCoverage(topHomeSlots, Math.min(1.0, topGate + 0.14)) : [];

  const banners: PerimeterBannerSlot[] = [
    ...activeHomeWings,
    ...activeNorth,
    ...activeSouth,
    ...activeUpperNorth,
    ...activeUpperSouth,
    ...activeUpperHome,
    ...activeTopNorth,
    ...activeTopSouth,
    ...activeTopHome,
  ];

  return {
    profile,
    coverageFrac,
    banners,
    counts: {
      total: banners.length,
      homeEndWings: activeHomeWings.length,
      northSide: activeNorth.length,
      southSide: activeSouth.length,
      upperTier: activeUpperNorth.length + activeUpperSouth.length + activeUpperHome.length,
      topRail: activeTopNorth.length + activeTopSouth.length + activeTopHome.length,
    },
  };
}
