/**
 * Pure deterministic stadium seat pattern & Ultras Safe-Standing Terrace engine.
 *
 * Supports:
 * - 'classic': alternating aisle-divided club primary / secondary sections
 * - 'pixelated': modern European multi-tone dithered seat mosaic fading up the tiers
 * - 'confetti': Düsseldorf Merkur Spiel-Arena style vibrant multi-colored confetti bowl
 * - Ultras Safe-Standing Section: converts the Home Curva from plastic bucket seats
 *   into raw stepped concrete Stehplatz with steel crush-barrier rails and taller,
 *   higher-energy standing matchday supporters.
 */

import type { StadiumSeatPattern } from '../types';
import { CrowdSection, FAN_3D_METRICS, PLAYER_3D_METRICS, hashDeterministic } from './stadiumWebGLCrowd';

export interface StadiumSeatPatternOption {
  id: StadiumSeatPattern;
  name: string;
  shortName: string;
  desc: string;
}

export const STADIUM_SEAT_PATTERN_OPTIONS: StadiumSeatPatternOption[] = [
  {
    id: 'classic',
    name: 'Classic Blocks',
    shortName: 'Classic',
    desc: 'Alternating club-colored sections framed by stadium aisles.',
  },
  {
    id: 'pixelated',
    name: 'Pixelated Mosaic',
    shortName: 'Pixel',
    desc: 'Modern dithered multi-tone club mosaic fading cleanly up the tiers.',
  },
  {
    id: 'confetti',
    name: 'Confetti Arena',
    shortName: 'Confetti',
    desc: 'Vibrant multi-color confetti seats scattered across every stand.',
  },
];

/**
 * Curated 8-color vibrant stadium-plastic palette inspired directly by Düsseldorf's
 * Merkur Spiel-Arena confetti seating. High chroma ensures crisp legibility at
 * isometric broadcast distance without averaging to mud.
 */
export const DUSSELDORF_CONFETTI_PALETTE: readonly string[] = [
  '#E11D48', // Electric Crimson
  '#2563EB', // Rhine Cobalt Blue
  '#FACC15', // Sunlit Gold Yellow
  '#10B981', // Stadium Emerald Green
  '#F97316', // Signal Orange
  '#F8FAFC', // Crisp Chalk White
  '#06B6D4', // Sky Cyan
  '#8B5CF6', // Vivid Violet
] as const;

export const PIXELATED_AWAY_PALETTE: readonly string[] = [
  '#475569',
  '#64748B',
  '#94A3B8',
  '#CBD5E1',
] as const;

/**
 * Calibrated standing-terrace fan dimensions & animation multipliers.
 * Keeps standing supporters visibly taller and more energetic than seated fans
 * while strictly staying shorter than standing 11v11 pitch athletes (1.24 units).
 */
export const ULTRAS_STANDING_METRICS = {
  torsoOffsetDeltaY: 0.08,
  headOffsetDeltaY: 0.11,
  scarfOffsetDeltaY: 0.13,
  torsoScaleY: 1.15,
  torsoScaleX: 1.13,
  hopMultiplier: 1.42,
  standingHeight: FAN_3D_METRICS.seatedHeight + 0.11, // 0.59 < 1.24 pitch player
  maxAllowedHeight: PLAYER_3D_METRICS.totalHeight,
} as const;

export function normalizeStadiumSeatPattern(raw?: unknown): StadiumSeatPattern {
  if (raw === 'pixelated' || raw === 'confetti' || raw === 'classic') {
    return raw;
  }
  return 'classic';
}

export function getStadiumSeatPatternMeta(
  pattern?: StadiumSeatPattern | null
): StadiumSeatPatternOption {
  const normalized = normalizeStadiumSeatPattern(pattern);
  return (
    STADIUM_SEAT_PATTERN_OPTIONS.find((opt) => opt.id === normalized) ||
    STADIUM_SEAT_PATTERN_OPTIONS[0]
  );
}

/**
 * Countries where Ultras Safe-Standing terraces in the Home Curva are authentic and
 * activated by default: Germany, Italy, France, Austria, Eastern European football nations,
 * plus traditional safe-standing cultures (Switzerland, Turkey, Sweden, Argentina).
 */
export const ULTRAS_STANDING_DEFAULT_COUNTRIES: ReadonlySet<string> = new Set([
  // Central & Western Europe with active ultras standing culture
  'GER',
  'ITA',
  'FRA',
  'AUT',
  'SUI',
  'NED',
  'BEL',
  'SWE',
  // Eastern & Southeastern Europe
  'POL',
  'CZE',
  'SVK',
  'HUN',
  'ROU',
  'BUL',
  'CRO',
  'SRB',
  'SVN',
  'BIH',
  'UKR',
  'RUS',
  'GRE',
  'ALB',
  'MKD',
  'MNE',
  'BLR',
  'MDA',
  'LTU',
  'LVA',
  'EST',
  'KOS',
  // Historic standing-terrace atmospheres
  'TUR',
  'ARG',
]);

export function shouldDefaultUltrasStanding(country?: string | null): boolean {
  const code = String(country || '').trim().toUpperCase();
  if (!code) return false;
  return ULTRAS_STANDING_DEFAULT_COUNTRIES.has(code);
}

export function resolveUltrasStandingPreference(
  explicitValue: boolean | undefined | null,
  country?: string | null
): boolean {
  if (typeof explicitValue === 'boolean') return explicitValue;
  return shouldDefaultUltrasStanding(country);
}

export {
  NO_AWAY_ALLOCATION_COUNTRIES,
  AWAY_ALWAYS_STANDING_COUNTRIES,
  HIGH_CAP_ULTRAS_COUNTRIES,
  STANDARD_CAP_ULTRAS_COUNTRIES,
  MODERATE_CAP_ULTRAS_COUNTRIES,
  type StadiumFanAllocationPolicy,
  type AwaySectionGeometryScale,
  type UltrasAllocationScaleMultiplier,
  isAwaySectionAlwaysStanding,
  getStadiumFanAllocationPolicy,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
  computeAwaySectionGeometryScale,
  computeUltrasAllocationScaleMultiplier,
  describeAwayAllocationEffect,
  describeUltrasAllocationEffect,
} from './clubCurvaScale';

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function parseHexRgb(hex: string, fallback = '#2563EB'): RgbTuple {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex.trim()) ? hex.trim() : fallback;
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: RgbTuple): string {
  const toByte = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const clamped = Math.max(0, Math.min(1, t));
  return rgbToHex({
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  });
}

function rgbDistance(a: RgbTuple, b: RgbTuple): number {
  return Math.hypot((a.r - b.r) / 255, (a.g - b.g) / 255, (a.b - b.b) / 255);
}

function relativeLuma(c: RgbTuple): number {
  return (c.r * 0.299 + c.g * 0.587 + c.b * 0.114) / 255;
}

/**
 * Builds a crisp 6-tone modern European pixelated mosaic palette derived from
 * the club's primary & secondary stadium paint colors:
 *   0: Deep rich primary (lower rows anchor)
 *   1: Core vibrant primary
 *   2: Bright lifted primary
 *   3: Distinct secondary / dark-accent pixel
 *   4: Light club-tinted pixel (upper-row fade)
 *   5: Bright chalk-tinted highlight pixel (top-tier airy sparkle)
 */
export function buildPixelatedClubPalette(primaryHex: string, secondaryHex: string): string[] {
  const pri = parseHexRgb(primaryHex, '#DC2626');
  const sec = parseHexRgb(secondaryHex, '#1E293B');
  const priHex = rgbToHex(pri);
  const secHex = rgbToHex(sec);

  const dist = rgbDistance(pri, sec);
  const secLuma = relativeLuma(sec);

  const deepPrimary = mixHex(priHex, '#0F172A', 0.36);
  const corePrimary = mixHex(priHex, '#1E293B', 0.12);
  const brightPrimary = mixHex(priHex, '#FFFFFF', 0.2);
  const accentTone =
    dist > 0.24 && secLuma < 0.86
      ? mixHex(secHex, '#1E293B', 0.14)
      : mixHex(priHex, '#0F172A', 0.54);
  const lightTint = mixHex(priHex, '#F8FAFC', 0.56);
  const chalkHighlight = mixHex('#F8FAFC', priHex, 0.16);

  return [deepPrimary, corePrimary, brightPrimary, accentTone, lightTint, chalkHighlight];
}

/**
 * Deterministic per-seat palette index selector for 'pixelated' and 'confetti' layouts.
 * Combines single-seat spatial hashes with subtle 2-seat cluster coherence so pixels
 * and confetti flecks remain razor-sharp from isometric broadcast cameras.
 */
export function resolveSeatPatternToneIndex(
  pattern: StadiumSeatPattern,
  section: CrowdSection,
  seatBlock: number,
  rowFrac: number,
  x: number,
  z: number,
  seatIndex: number
): number {
  const rf = Math.max(0, Math.min(1, Number.isFinite(rowFrac) ? rowFrac : 0.5));

  if (pattern === 'confetti') {
    // 32% subtle 2-seat cluster pairs + 68% single-seat Düsseldorf confetti scatter
    const clusterGate = hashDeterministic(seatIndex * 17.3 + x * 1.19 + z * 0.87);
    const qx = clusterGate < 0.32 ? Math.round(x * 0.85) : Math.round(x * 1.9);
    const qz = clusterGate < 0.32 ? Math.round(z * 0.85) : Math.round(z * 1.9);
    const h = hashDeterministic(qx * 43.17 + qz * 71.53 + seatIndex * 3.13 + seatBlock * 11.7);
    return Math.floor(h * DUSSELDORF_CONFETTI_PALETTE.length) % DUSSELDORF_CONFETTI_PALETTE.length;
  }

  if (pattern === 'pixelated') {
    const hSingle = hashDeterministic(x * 37.9 + z * 61.3 + seatIndex * 5.71);
    const hPair = hashDeterministic(Math.round(x * 0.9) * 29.1 + Math.round(z * 0.9) * 53.7);
    // Slight 2-seat horizontal mosaic grouping prevents blurry sub-pixel averaging at broadcast zoom
    const h = hSingle < 0.38 ? hPair : hSingle;

    if (section === CrowdSection.AwayEnd) {
      // Cool architectural slate mosaic for the Away End
      const awayVal = h * 0.72 + rf * 0.28;
      if (awayVal < 0.26) return 0;
      if (awayVal < 0.56) return 1;
      if (awayVal < 0.82) return 2;
      return 3;
    }

    // Vertical gradient mosaic: deeper club tones near pitch -> lively mid-tier dither -> lighter airy top rows
    const grad = rf;
    if (grad < 0.34) {
      // Lower tier: deep & core primary with scattered secondary/bright flecks
      if (h < 0.34) return 0;
      if (h < 0.68) return 1;
      if (h < 0.84) return 3;
      if (h < 0.95) return 2;
      return 4;
    }
    if (grad < 0.72) {
      // Mid tier: bold balanced 6-tone pixelated mosaic
      if (h < 0.14) return 0;
      if (h < 0.38) return 1;
      if (h < 0.58) return 2;
      if (h < 0.75) return 3;
      if (h < 0.9) return 4;
      return 5;
    }
    // Upper tier: lighter pixelated fade with chalk & bright club flecks
    if (h < 0.1) return 1;
    if (h < 0.26) return 3;
    if (h < 0.5) return 2;
    if (h < 0.78) return 4;
    return 5;
  }

  // 'classic' fallback (handled directly by block rules)
  return seatBlock & 1;
}

/**
 * Returns true if the given stadium section is converted into a Safe-Standing Terrace
 * (plastic seats removed, steel crush-barrier rails installed, standing fans taller & livelier):
 * - HomeCurva when `ultrasStandingSection` is active
 * - AwayEnd when `awayAlwaysStanding` is true (Germany, Austria, Switzerland, Poland, Benelux, etc.)
 */
export function isStandingSectionSeat(
  section: CrowdSection,
  ultrasStandingSection: boolean,
  awayAlwaysStanding = false
): boolean {
  if (awayAlwaysStanding && section === CrowdSection.AwayEnd) return true;
  return ultrasStandingSection && section === CrowdSection.HomeCurva;
}

export interface StandingFanTransformAdjust {
  isStanding: boolean;
  torsoOffsetY: number;
  headOffsetY: number;
  scarfOffsetY: number;
  torsoScaleX: number;
  torsoScaleY: number;
  hopMultiplier: number;
}

const STANDING_FAN_METRICS: Readonly<StandingFanTransformAdjust> = Object.freeze({
  isStanding: true,
  torsoOffsetY: FAN_3D_METRICS.torsoOffsetY + ULTRAS_STANDING_METRICS.torsoOffsetDeltaY,
  headOffsetY: FAN_3D_METRICS.headOffsetY + ULTRAS_STANDING_METRICS.headOffsetDeltaY,
  scarfOffsetY: FAN_3D_METRICS.scarfOffsetY + ULTRAS_STANDING_METRICS.scarfOffsetDeltaY,
  torsoScaleX: ULTRAS_STANDING_METRICS.torsoScaleX,
  torsoScaleY: ULTRAS_STANDING_METRICS.torsoScaleY,
  hopMultiplier: ULTRAS_STANDING_METRICS.hopMultiplier,
});

const SEATED_FAN_METRICS: Readonly<StandingFanTransformAdjust> = Object.freeze({
  isStanding: false,
  torsoOffsetY: FAN_3D_METRICS.torsoOffsetY,
  headOffsetY: FAN_3D_METRICS.headOffsetY,
  scarfOffsetY: FAN_3D_METRICS.scarfOffsetY,
  torsoScaleX: 1,
  torsoScaleY: 1,
  hopMultiplier: 1,
});

export function computeStandingFanMetrics(
  section: CrowdSection,
  ultrasStandingSection: boolean,
  awayAlwaysStanding = false
): StandingFanTransformAdjust {
  return isStandingSectionSeat(section, ultrasStandingSection, awayAlwaysStanding)
    ? STANDING_FAN_METRICS
    : SEATED_FAN_METRICS;
}
