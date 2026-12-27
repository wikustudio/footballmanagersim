/**
 * Pure deterministic engine for stand-by-stand standing terrace vs seated bowl management.
 *
 * Enables complete all-standing terrace stadiums that managers can convert section by section
 * into modern plastic bucket seats (Home End, North Stand, South Stand, East End, Corners).
 * Zero DOM/Three.js imports so it stays trivially unit-testable with `node:test`.
 */

import { CrowdSection, type StadiumDimensions3D } from './stadiumWebGLCrowd';
import { shouldDefaultUltrasStanding } from './stadiumSeatPatternEngine';

export type StadiumStandSectionId = 'home_end' | 'north' | 'south' | 'east_end' | 'corners';
export type StadiumStandSeatingMode = 'standing' | 'seated';
export type StadiumSectionSeatingMap = Record<StadiumStandSectionId, StadiumStandSeatingMode>;
export type PartialStadiumSectionSeatingMap = Partial<Record<StadiumStandSectionId, StadiumStandSeatingMode>>;

export interface StadiumStandSectionMeta {
  id: StadiumStandSectionId;
  label: string;
  shortLabel: string;
  desc: string;
  /** Relative share of seat-conversion cost (sidelines > ends > corners) */
  costWeight: number;
}

export const STADIUM_STAND_SECTION_ORDER: readonly StadiumStandSectionId[] = [
  'home_end',
  'north',
  'south',
  'east_end',
  'corners',
] as const;

export const STADIUM_STAND_SECTIONS: readonly StadiumStandSectionMeta[] = [
  {
    id: 'home_end',
    label: 'Home End',
    shortLabel: 'Home',
    desc: 'West curve behind home goal',
    costWeight: 0.2,
  },
  {
    id: 'north',
    label: 'North Stand',
    shortLabel: 'North',
    desc: 'Far touchline sideline stand',
    costWeight: 0.28,
  },
  {
    id: 'south',
    label: 'South Stand',
    shortLabel: 'South',
    desc: 'Near broadcast main stand',
    costWeight: 0.26,
  },
  {
    id: 'east_end',
    label: 'East End',
    shortLabel: 'East',
    desc: 'Opposite goal-end stand',
    costWeight: 0.16,
  },
  {
    id: 'corners',
    label: 'Corners',
    shortLabel: 'Corners',
    desc: 'Bowl corner quadrant blocks',
    costWeight: 0.1,
  },
] as const;

export function getStandSectionMeta(id: StadiumStandSectionId): StadiumStandSectionMeta {
  return (
    STADIUM_STAND_SECTIONS.find((s) => s.id === id) || STADIUM_STAND_SECTIONS[0]
  );
}

export function getAvailableStandSections(dims: Pick<
  StadiumDimensions3D,
  'hasHomeEndStand' | 'hasTopStand' | 'hasBottomStand' | 'hasAwayEndStand' | 'hasCorners'
>): StadiumStandSectionId[] {
  const result: StadiumStandSectionId[] = [];
  if (dims.hasHomeEndStand) result.push('home_end');
  if (dims.hasTopStand) result.push('north');
  if (dims.hasBottomStand) result.push('south');
  if (dims.hasAwayEndStand) result.push('east_end');
  if (dims.hasCorners) result.push('corners');
  return result.length > 0 ? result : ['home_end', 'north', 'south'];
}

export function createAllStandingSectionMap(): StadiumSectionSeatingMap {
  return {
    home_end: 'standing',
    north: 'standing',
    south: 'standing',
    east_end: 'standing',
    corners: 'standing',
  };
}

export function createAllSeatedSectionMap(): StadiumSectionSeatingMap {
  return {
    home_end: 'seated',
    north: 'seated',
    south: 'seated',
    east_end: 'seated',
    corners: 'seated',
  };
}

/**
 * Resolves the complete 5-section map cleanly from saved career state.
 * Preserves full backward compatibility: existing saves without `stadiumSectionSeating`
 * keep seated sidelines/east/corners and mirror `ultrasStandingSection` on `home_end`.
 */
export function resolveSectionSeatingMap(
  explicitMap: PartialStadiumSectionSeatingMap | undefined | null,
  ultrasStandingSection: boolean | undefined | null,
  country?: string | null
): StadiumSectionSeatingMap {
  const homeDefaultStanding =
    typeof ultrasStandingSection === 'boolean'
      ? ultrasStandingSection
      : shouldDefaultUltrasStanding(country);

  const pick = (id: StadiumStandSectionId, fallback: StadiumStandSeatingMode): StadiumStandSeatingMode => {
    const raw = explicitMap?.[id];
    if (raw === 'standing' || raw === 'seated') return raw;
    return fallback;
  };

  return {
    home_end: pick('home_end', homeDefaultStanding ? 'standing' : 'seated'),
    north: pick('north', 'seated'),
    south: pick('south', 'seated'),
    east_end: pick('east_end', 'seated'),
    corners: pick('corners', 'seated'),
  };
}

/**
 * Authentic default for brand-new careers:
 * Grassroots / lower-tier small grounds (tier >= 4 and capacity <= 8,500) begin as
 * complete all-standing terrace stadiums ready to be converted section by section into seats.
 */
export function getDefaultSectionSeatingForNewClub(
  country: string | undefined | null,
  tier: number | undefined | null,
  capacity: number | undefined | null,
  ultrasStandingSection?: boolean
): StadiumSectionSeatingMap {
  const safeTier = Number(tier ?? 3);
  const safeCap = Number(capacity ?? 10000);
  if (safeTier >= 4 && safeCap <= 8500) {
    return createAllStandingSectionMap();
  }
  return resolveSectionSeatingMap(undefined, ultrasStandingSection, country);
}

/**
 * Pure geometric classifier mapping any seat coordinate & CrowdSection onto its
 * exact convertible stand section (handles oval track bowls, rectangular boxes,
 * continental bowls, Bombonera & amateur grounds).
 */
export function classifySeatToStandSection(
  section: CrowdSection,
  x: number,
  z: number,
  dims: Pick<
    StadiumDimensions3D,
    | 'isOvalTrackBowl'
    | 'ovalInnerRx'
    | 'ovalInnerRz'
    | 'standInnerX'
    | 'standInnerZ'
    | 'straightHalfX'
    | 'straightHalfZ'
    | 'hasCorners'
  >,
  inHomeStandingTerrace = false
): StadiumStandSectionId {
  // Any seat explicitly belonging to the Home Curva terrace footprint belongs strictly to home_end
  if (inHomeStandingTerrace) {
    return 'home_end';
  }

  if (dims.isOvalTrackBowl) {
    const rx = Math.max(1, dims.ovalInnerRx);
    const rz = Math.max(1, dims.ovalInnerRz);
    const normX = x / rx;
    const normZ = z / rz;
    const len = Math.hypot(normX, normZ) || 1;
    const cosT = normX / len;
    const sinT = normZ / len;
    if (cosT < -0.62) return 'home_end';
    if (cosT > 0.62) return 'east_end';
    if (sinT < 0) return 'north';
    return 'south';
  }

  // Straight stands in rectangular / continental / Bombonera bowls
  if (x <= -(dims.standInnerX - 0.15) && Math.abs(z) <= dims.straightHalfZ + 0.08) {
    return 'home_end';
  }
  if (x >= dims.standInnerX - 0.15 && Math.abs(z) <= dims.straightHalfZ + 0.08) {
    return 'east_end';
  }
  if (z <= -(dims.standInnerZ - 0.15) && Math.abs(x) <= dims.straightHalfX + 0.08) {
    return 'north';
  }
  if (z >= dims.standInnerZ - 0.15 && Math.abs(x) <= dims.straightHalfX + 0.08) {
    return 'south';
  }

  if (dims.hasCorners) {
    return 'corners';
  }
  // Fallback when corners are disabled
  if (section === CrowdSection.HomeCurva) return 'home_end';
  if (section === CrowdSection.SouthMain) return 'south';
  if (section === CrowdSection.NorthMain || section === CrowdSection.AwayEnd) return 'north';
  if (section === CrowdSection.CornerAway) return 'east_end';
  return 'home_end';
}

export function isSectionStanding(
  sectionId: StadiumStandSectionId,
  seatingMap: StadiumSectionSeatingMap
): boolean {
  return seatingMap[sectionId] === 'standing';
}

export function isSeatOnAnyStandingSection(
  seatCrowdSection: CrowdSection,
  seatStandSection: StadiumStandSectionId,
  _inHomeStandingTerrace: boolean,
  seatingMap: StadiumSectionSeatingMap,
  awayAlwaysStanding: boolean
): boolean {
  if (awayAlwaysStanding && seatCrowdSection === CrowdSection.AwayEnd) {
    return true;
  }
  return seatingMap[seatStandSection] === 'standing';
}

/**
 * Tier- and capacity-scaled cost (in $K) to convert a standing terrace section into bucket seats.
 * Converting Seated -> Standing is free so players can freely configure terraces.
 */
export function computeSectionSeatConversionCostK(
  sectionId: StadiumStandSectionId,
  maxAtt: number,
  tier: number,
  countryMult: number
): number {
  const meta = getStandSectionMeta(sectionId);
  const safeCap = Math.max(1000, Number(maxAtt) || 5000);
  const safeTier = Math.max(1, Math.min(11, Math.floor(Number(tier) || 4)));
  const safeMult = Math.max(0.15, Number(countryMult) || 1);

  // Approx ~$0.055k per converted seat scaled by league tier & country economy
  const tierFactor = safeTier <= 1 ? 1.5 : safeTier === 2 ? 1.0 : safeTier === 3 ? 0.65 : safeTier <= 5 ? 0.42 : 0.25;
  const rawCostK = safeCap * meta.costWeight * 0.055 * tierFactor * safeMult;
  return Math.max(5, Math.round(rawCostK / 5) * 5);
}

export interface StadiumSeatingSummary {
  standingCount: number;
  seatedCount: number;
  totalCount: number;
  isAllStanding: boolean;
  isAllSeater: boolean;
  standingRatio: number;
  statusLabel: string;
  /** Modest matchday ticket comfort yield bonus (0% all-standing up to +8% all-seater) */
  comfortTicketBonusPct: number;
  /** Short flavor note for atmosphere vs seating comfort */
  atmosphereLabel: string;
}

export function summarizeStandingSections(
  seatingMap: StadiumSectionSeatingMap,
  availableSections: readonly StadiumStandSectionId[]
): StadiumSeatingSummary {
  const totalCount = Math.max(1, availableSections.length);
  let standingCount = 0;
  for (const id of availableSections) {
    if (seatingMap[id] === 'standing') standingCount++;
  }
  const seatedCount = Math.max(0, totalCount - standingCount);
  const isAllStanding = standingCount === totalCount;
  const isAllSeater = standingCount === 0;
  const standingRatio = standingCount / totalCount;
  const statusLabel = isAllStanding
    ? 'All-Standing'
    : isAllSeater
    ? 'All-Seater'
    : `${standingCount}/${totalCount} Standing`;
  const comfortTicketBonusPct = Math.round((1 - standingRatio) * 8);
  const atmosphereLabel = isAllStanding
    ? 'Raw terrace roar'
    : isAllSeater
    ? 'Full seating comfort'
    : standingRatio >= 0.5
    ? 'Heavy terrace atmosphere'
    : 'Mixed terrace & seats';

  return {
    standingCount,
    seatedCount,
    totalCount,
    isAllStanding,
    isAllSeater,
    standingRatio,
    statusLabel,
    comfortTicketBonusPct,
    atmosphereLabel,
  };
}

export function serializeStandingSectionsKey(seatingMap: StadiumSectionSeatingMap): string {
  const active = STADIUM_STAND_SECTION_ORDER.filter((id) => seatingMap[id] === 'standing');
  return active.length > 0 ? active.join(',') : 'none';
}

export function areSectionSeatingMapsEqual(
  a: StadiumSectionSeatingMap,
  b: StadiumSectionSeatingMap
): boolean {
  for (const id of STADIUM_STAND_SECTION_ORDER) {
    if (a[id] !== b[id]) return false;
  }
  return true;
}
