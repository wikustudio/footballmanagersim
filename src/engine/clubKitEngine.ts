import type {
  ClubKitConfig,
  ClubKitVariant,
  KitCollarStyle,
  KitPatternId,
  KitProviderId,
  KitSponsorMode,
  KitSponsorStyle,
} from '../types';
import {
  buildOfficialClubKitConfig,
  resolveOfficialModClubKitSpec,
} from '../mod-data/officialClubKits';

export interface ClubKitIdentity {
  id?: number;
  name?: string;
  color?: string;
  country?: string;
  tier?: number;
  customKit?: Partial<ClubKitConfig> | null;
}

export interface KitPatternPreset {
  id: KitPatternId;
  label: string;
  shortDesc: string;
}

export interface KitCollarPreset {
  id: KitCollarStyle;
  label: string;
}

export const KIT_PATTERN_PRESETS: readonly KitPatternPreset[] = [
  { id: 'solid', label: 'Classic Solid', shortDesc: 'Clean single-tone shirt' },
  { id: 'vertical_stripes', label: 'Vertical Stripes', shortDesc: 'Traditional striped heritage' },
  { id: 'hoops', label: 'Horizontal Hoops', shortDesc: 'Bold wrap-around bands' },
  { id: 'sash', label: 'Diagonal Sash', shortDesc: 'Iconic shoulder-to-hip band' },
  { id: 'half_and_half', label: 'Half & Half', shortDesc: 'Split two-tone crest block' },
  { id: 'center_band', label: 'Center Stripe', shortDesc: 'Focused vertical chest pillar' },
  { id: 'chevron', label: 'Chest Chevron', shortDesc: 'Sharp V-cut modern stripe' },
  { id: 'pinstripes', label: 'Pinstripes', shortDesc: 'Tailored fine vertical lines' },
] as const;

export const KIT_COLLAR_PRESETS: readonly KitCollarPreset[] = [
  { id: 'crew', label: 'Crew Neck' },
  { id: 'v_neck', label: 'V-Neck' },
  { id: 'polo', label: 'Folded Polo' },
] as const;

export const CURATED_KIT_SWATCHES: readonly string[] = [
  '#DC2626', // Club Red
  '#991B1B', // Deep Crimson
  '#1D4ED8', // Royal Blue
  '#1E3A8A', // Midnight Navy
  '#0EA5E9', // Sky Blue
  '#059669', // Pitch Emerald
  '#14532D', // Forest Green
  '#FACC15', // Golden Yellow
  '#EA580C', // Dutch Orange
  '#7C3AED', // Regal Violet
  '#18191F', // Pitch Charcoal
  '#F8FAFC', // Crisp White
] as const;

export interface KitSponsorPreset {
  id: string;
  name: string;
  sector: string;
}

export interface KitSponsorStylePreset {
  id: KitSponsorStyle;
  label: string;
}

export const CURATED_SPONSOR_PRESETS: readonly KitSponsorPreset[] = [
  { id: 'aerovia', name: 'AEROVIA', sector: 'Aviation' },
  { id: 'voltix', name: 'VOLTIX', sector: 'Energy' },
  { id: 'nordbank', name: 'NORDBANK', sector: 'Finance' },
  { id: 'kronos', name: 'KRONOS', sector: 'Horology' },
  { id: 'apexia', name: 'APEXIA', sector: 'Telecom' },
  { id: 'velox', name: 'VELOX', sector: 'Motors' },
  { id: 'solaris', name: 'SOLARIS', sector: 'Solar' },
  { id: 'helvetia', name: 'HELVETIA', sector: 'Insurance' },
] as const;

export const KIT_SPONSOR_STYLES: readonly KitSponsorStylePreset[] = [
  { id: 'clean', label: 'Bold' },
  { id: 'boxed', label: 'Framed' },
  { id: 'italic', label: 'Italic' },
  { id: 'minimal', label: 'Minimal' },
] as const;

export interface KitProviderPreset {
  id: KitProviderId;
  label: string;
  modLabel?: string;
  origin: string;
}

export const KIT_PROVIDER_PRESETS: readonly KitProviderPreset[] = [
  { id: 'apex', label: 'Apex', modLabel: 'Nike', origin: 'USA' },
  { id: 'dreistreifen', label: 'DreiStreifen', modLabel: 'Adidas', origin: 'Germany' },
  { id: 'pantera', label: 'Pantera', modLabel: 'Puma', origin: 'Germany' },
  { id: 'valkyr', label: 'Valkyr', modLabel: 'Hummel', origin: 'Denmark' },
  { id: 'corona', label: 'Corona', modLabel: 'Macron', origin: 'Italy' },
  { id: 'diamante', label: 'Diamante', modLabel: 'Umbro', origin: 'UK' },
  { id: 'castello', label: 'Castello', modLabel: 'Castore', origin: 'UK' },
  { id: 'solsport', label: 'SolSport', modLabel: 'Joma', origin: 'Spain' },
  { id: 'gemelli', label: 'Gemelli', modLabel: 'Kappa', origin: 'Italy' },
  { id: 'stride', label: 'Stride', modLabel: 'New Balance', origin: 'USA' },
  { id: 'kaze', label: 'Kaze', modLabel: 'Mizuno', origin: 'Japan' },
  { id: 'triad', label: 'Triad', modLabel: 'Erreà', origin: 'Italy' },
  { id: 'alpen', label: 'Alpen', modLabel: 'Jako', origin: 'Germany' },
  { id: 'gallia', label: 'Gallia', modLabel: 'Le Coq Sportif', origin: 'France' },
  { id: 'rheinsport', label: 'RheinSport', modLabel: 'Uhlsport', origin: 'Germany' },
  { id: 'none', label: 'None', origin: 'No Logo' },
] as const;

const VALID_PATTERNS = new Set<KitPatternId>(KIT_PATTERN_PRESETS.map((p) => p.id));
const VALID_COLLARS = new Set<KitCollarStyle>(KIT_COLLAR_PRESETS.map((c) => c.id));
const VALID_SPONSOR_MODES = new Set<KitSponsorMode>(['none', 'club_sponsor', 'preset', 'custom']);
const VALID_SPONSOR_STYLES = new Set<KitSponsorStyle>(KIT_SPONSOR_STYLES.map((s) => s.id));
const VALID_PROVIDERS = new Set<KitProviderId>(KIT_PROVIDER_PRESETS.map((p) => p.id));

export function resolveKitProviderId(provider?: KitProviderId | null): KitProviderId {
  if (provider && VALID_PROVIDERS.has(provider)) return provider;
  return 'apex';
}

export function resolveKitProviderDisplay(
  provider: KitProviderId | undefined | null,
  isModActive = false
): { id: KitProviderId; name: string; origin: string } {
  const id = resolveKitProviderId(provider);
  const preset = KIT_PROVIDER_PRESETS.find((p) => p.id === id) || KIT_PROVIDER_PRESETS[0];
  return {
    id: preset.id,
    name: isModActive && preset.modLabel ? preset.modLabel : preset.label,
    origin: preset.origin,
  };
}

export function sanitizeSponsorText(input: string | undefined | null): string {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 16);
}

export interface ResolvedKitSponsorDisplay {
  visible: boolean;
  mode: KitSponsorMode;
  style: KitSponsorStyle;
  label: string;
}

/**
 * Resolves the exact chest sponsor text, visibility, and visual print style
 * for any kit variant (supports legacy saves that only set `showSponsor`).
 */
export function resolveKitSponsorDisplay(
  kit: ClubKitVariant,
  activeClubSponsor?: string,
  clubName = 'FC'
): ResolvedKitSponsorDisplay {
  const mode: KitSponsorMode =
    kit.sponsorMode && VALID_SPONSOR_MODES.has(kit.sponsorMode)
      ? kit.sponsorMode
      : kit.showSponsor
      ? 'club_sponsor'
      : 'none';
  const style: KitSponsorStyle =
    kit.sponsorStyle && VALID_SPONSOR_STYLES.has(kit.sponsorStyle)
      ? kit.sponsorStyle
      : 'clean';

  if (mode === 'none') {
    return { visible: false, mode, style, label: '' };
  }

  const initials =
    (clubName || 'FC')
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'FC';

  if (mode === 'preset') {
    const label = sanitizeSponsorText(kit.sponsorText).toUpperCase() || CURATED_SPONSOR_PRESETS[0].name;
    return { visible: true, mode, style, label };
  }

  if (mode === 'custom') {
    const customLabel = sanitizeSponsorText(kit.sponsorText).toUpperCase();
    return {
      visible: customLabel.length > 0,
      mode,
      style,
      label: customLabel,
    };
  }

  // 'club_sponsor' mode: syncs with active commercial/naming sponsor or falls back cleanly
  const synced = sanitizeSponsorText(activeClubSponsor).toUpperCase();
  return {
    visible: true,
    mode,
    style,
    label: synced || initials,
  };
}

/**
 * Validates and normalizes any CSS hex color string (3 or 6 chars, with or without '#')
 * into an uppercase `#RRGGBB` string. Falls back cleanly if invalid.
 */
export function sanitizeKitHex(input: string | undefined | null, fallback = '#1D4ED8'): string {
  const safeFallback = /^#[0-9A-F]{6}$/i.test(fallback) ? fallback.toUpperCase() : '#1D4ED8';
  if (!input || typeof input !== 'string') return safeFallback;
  const trimmed = input.trim().replace(/^#/, '');
  if (/^[0-9A-F]{6}$/i.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  if (/^[0-9A-F]{3}$/i.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return safeFallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = sanitizeKitHex(hex, '#1D4ED8').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * WCAG 2.1 relative luminance in [0, 1].
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * WCAG contrast ratio between two hex colors (1.0 = identical, 21.0 = black vs white).
 */
export function computeColorContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function computeRgbDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

/**
 * Picks a high-contrast trim/accent tone (crisp white or deep charcoal) against a primary jersey color.
 */
export function pickContrastingTone(hex: string): string {
  return getRelativeLuminance(hex) > 0.48 ? '#18191F' : '#F8FAFC';
}

/**
 * Derives balanced, authentic default Home and Away kits directly from the club's primary color.
 * Guarantees Home and Away kits never clash out of the box.
 */
export function createDefaultClubKit(clubColor?: string): ClubKitConfig {
  const primary = sanitizeKitHex(clubColor, '#1D4ED8');
  const lum = getRelativeLuminance(primary);
  const isLightHome = lum > 0.56;
  const isVeryDarkHome = lum < 0.09;

  const homeSecondary = isLightHome ? '#1E293B' : '#F8FAFC';
  const homeTrim = isLightHome ? '#18191F' : '#F8FAFC';
  const homeShorts = isLightHome ? '#18191F' : '#F8FAFC';
  const homeSocks = primary;

  const awayPrimary = isLightHome ? '#1E293B' : isVeryDarkHome ? '#F8FAFC' : '#F8FAFC';
  const awaySecondary = primary;
  const awayTrim = isLightHome ? '#F8FAFC' : primary;
  const awayShorts = isLightHome ? '#0F172A' : primary;
  const awaySocks = isLightHome ? '#1E293B' : '#F8FAFC';

  return {
    home: {
      pattern: 'solid',
      collar: 'crew',
      primaryColor: primary,
      secondaryColor: homeSecondary,
      trimColor: homeTrim,
      shortsColor: homeShorts,
      socksColor: homeSocks,
      showCrest: true,
      showSponsor: true,
      sponsorMode: 'club_sponsor',
      sponsorText: '',
      sponsorStyle: 'clean',
      provider: 'apex',
    },
    away: {
      pattern: 'center_band',
      collar: 'v_neck',
      primaryColor: awayPrimary,
      secondaryColor: awaySecondary,
      trimColor: awayTrim,
      shortsColor: awayShorts,
      socksColor: awaySocks,
      showCrest: true,
      showSponsor: true,
      sponsorMode: 'club_sponsor',
      sponsorText: '',
      sponsorStyle: 'clean',
      provider: 'apex',
    },
  };
}

/**
 * Normalizes a possibly partial or legacy saved ClubKitConfig into a complete, valid kit config.
 */
export function normalizeClubKitVariant(
  variant: Partial<ClubKitVariant> | null | undefined,
  fallback: ClubKitVariant
): ClubKitVariant {
  if (!variant || typeof variant !== 'object') return { ...fallback };
  const pattern =
    variant.pattern && VALID_PATTERNS.has(variant.pattern) ? variant.pattern : fallback.pattern;
  const collar =
    variant.collar && VALID_COLLARS.has(variant.collar) ? variant.collar : fallback.collar;
  const resolvedShowSponsor =
    typeof variant.showSponsor === 'boolean' ? variant.showSponsor : fallback.showSponsor;
  const sponsorMode: KitSponsorMode =
    variant.sponsorMode && VALID_SPONSOR_MODES.has(variant.sponsorMode)
      ? variant.sponsorMode
      : resolvedShowSponsor
      ? fallback.sponsorMode || 'club_sponsor'
      : 'none';
  const sponsorStyle: KitSponsorStyle =
    variant.sponsorStyle && VALID_SPONSOR_STYLES.has(variant.sponsorStyle)
      ? variant.sponsorStyle
      : fallback.sponsorStyle || 'clean';
  const sponsorText =
    typeof variant.sponsorText === 'string'
      ? sanitizeSponsorText(variant.sponsorText)
      : fallback.sponsorText || '';
  const provider: KitProviderId =
    variant.provider && VALID_PROVIDERS.has(variant.provider)
      ? variant.provider
      : fallback.provider && VALID_PROVIDERS.has(fallback.provider)
      ? fallback.provider
      : 'apex';
  return {
    pattern,
    collar,
    primaryColor: sanitizeKitHex(variant.primaryColor, fallback.primaryColor),
    secondaryColor: sanitizeKitHex(variant.secondaryColor, fallback.secondaryColor),
    trimColor: sanitizeKitHex(variant.trimColor, fallback.trimColor),
    shortsColor: sanitizeKitHex(variant.shortsColor, fallback.shortsColor),
    socksColor: sanitizeKitHex(variant.socksColor, fallback.socksColor),
    showCrest: typeof variant.showCrest === 'boolean' ? variant.showCrest : fallback.showCrest,
    showSponsor: sponsorMode !== 'none',
    sponsorMode,
    sponsorText,
    sponsorStyle,
    provider,
  };
}

export function normalizeClubKit(
  kit: Partial<ClubKitConfig> | null | undefined,
  clubColor?: string
): ClubKitConfig {
  const defaults = createDefaultClubKit(clubColor);
  if (!kit || typeof kit !== 'object') return defaults;
  return {
    home: normalizeClubKitVariant(kit.home, defaults.home),
    away: normalizeClubKitVariant(kit.away, defaults.away),
    updatedAt: typeof kit.updatedAt === 'number' ? kit.updatedAt : undefined,
  };
}

/**
 * Returns true strictly when the CR27 Real Name Mod is active AND the club resolves
 * an official licensed jersey & sponsor preset (all 1,584 playable mod clubs).
 */
export function hasOfficialModClubKit(
  club: ClubKitIdentity | null | undefined,
  isModActive: boolean
): boolean {
  if (!isModActive || !club) return false;
  return Boolean(resolveOfficialModClubKitSpec(club));
}

/**
 * Returns the club's official real-world front-of-shirt sponsor strictly when
 * `isModActive === true`. Always returns `undefined` when the mod is OFF.
 */
export function getOfficialModClubSponsor(
  club: ClubKitIdentity | null | undefined,
  isModActive: boolean
): string | undefined {
  if (!isModActive || !club) return undefined;
  return resolveOfficialModClubKitSpec(club)?.sponsor;
}

/**
 * Returns the club's official mod Home & Away kit when `isModActive === true` and
 * the club is covered; otherwise returns the generic unlicensed color-derived default kit.
 */
export function getDefaultOrOfficialClubKit(
  club: ClubKitIdentity | null | undefined,
  isModActive: boolean
): ClubKitConfig {
  if (isModActive && club) {
    const spec = resolveOfficialModClubKitSpec(club);
    if (spec) {
      return buildOfficialClubKitConfig(spec);
    }
  }
  return createDefaultClubKit(club?.color);
}

/**
 * Resolves the effective Home & Away kit for UI previews & the Kit Designer:
 * - User-saved `club.customKit` always takes precedence (normalized against default/official base)
 * - Else, when `isModActive === true`, uses the official mod jersey & sponsor if available
 * - Else falls back to generic unlicensed defaults.
 */
export function resolveEffectiveClubKit(
  club: ClubKitIdentity | null | undefined,
  isModActive: boolean
): ClubKitConfig {
  const base = getDefaultOrOfficialClubKit(club, isModActive);
  if (!club?.customKit || typeof club.customKit !== 'object') {
    return base;
  }
  return {
    home: normalizeClubKitVariant(club.customKit.home, base.home),
    away: normalizeClubKitVariant(club.customKit.away, base.away),
    updatedAt: typeof club.customKit.updatedAt === 'number' ? club.customKit.updatedAt : undefined,
  };
}

/**
 * Resolves the Home matchday strip for the 3D/2D live pitch:
 * returns user custom home kit if saved, else official mod home kit when `isModActive`,
 * else `null` (default solid club-color pitch jerseys).
 */
export function resolveEffectiveHomeKitVariant(
  club: ClubKitIdentity | null | undefined,
  isModActive: boolean
): ClubKitVariant | null {
  if (!club) return null;
  if (club.customKit?.home) {
    const base = getDefaultOrOfficialClubKit(club, isModActive);
    return normalizeClubKitVariant(club.customKit.home, base.home);
  }
  if (isModActive) {
    const spec = resolveOfficialModClubKitSpec(club);
    if (spec) {
      return buildOfficialClubKitConfig(spec).home;
    }
  }
  return null;
}

/**
 * Resolves the Away opponent's official matchday kit on the 3D/2D pitch when `isModActive === true`.
 * Automatically switches the opponent to its official Away strip if its Home strip clashes with
 * the user's active Home kit. Always returns `null` when the mod is OFF.
 */
export function resolveOpponentMatchKitVariant(
  opponentClub: ClubKitIdentity | null | undefined,
  homeKit: ClubKitVariant | null | undefined,
  isModActive: boolean
): ClubKitVariant | null {
  if (!isModActive || !opponentClub) return null;
  const spec = resolveOfficialModClubKitSpec(opponentClub);
  if (!spec) return null;
  const oppConfig = buildOfficialClubKitConfig(spec);
  if (homeKit && hasKitClash(homeKit, oppConfig.home)) {
    return oppConfig.away;
  }
  return oppConfig.home;
}

/**
 * Detects whether Home and Away kits are visually too similar on the pitch.
 */
export function hasKitClash(home: ClubKitVariant, away: ClubKitVariant): boolean {
  const ratio = computeColorContrastRatio(home.primaryColor, away.primaryColor);
  const dist = computeRgbDistance(home.primaryColor, away.primaryColor);
  return ratio < 1.65 && dist < 95;
}

/**
 * Generates a clean, guaranteed non-clashing Away kit that harmonizes with the given Home kit.
 */
export function suggestNonClashingAwayKit(home: ClubKitVariant): ClubKitVariant {
  const homeLum = getRelativeLuminance(home.primaryColor);
  const awayPrimary = homeLum > 0.45 ? '#18191F' : '#F8FAFC';
  const awaySecondary = home.primaryColor;
  const awayTrim = homeLum > 0.45 ? '#FACC15' : home.primaryColor;
  const awayShorts = homeLum > 0.45 ? '#111827' : home.primaryColor;
  const awaySocks = awayPrimary;
  return {
    pattern: home.pattern === 'solid' ? 'sash' : 'solid',
    collar: home.collar === 'v_neck' ? 'crew' : 'v_neck',
    primaryColor: awayPrimary,
    secondaryColor: awaySecondary,
    trimColor: awayTrim,
    shortsColor: awayShorts,
    socksColor: awaySocks,
    showCrest: home.showCrest,
    showSponsor: home.showSponsor,
    sponsorMode: home.sponsorMode || (home.showSponsor ? 'club_sponsor' : 'none'),
    sponsorText: home.sponsorText || '',
    sponsorStyle: home.sponsorStyle || 'clean',
    provider: resolveKitProviderId(home.provider),
  };
}

/**
 * Generates an inspired, cohesive kit variant using classic football design templates.
 */
export function randomizeClubKitVariant(
  clubColor: string,
  slot: 'home' | 'away',
  seed = Date.now()
): ClubKitVariant {
  const s = Math.abs(Math.floor(seed)) || 1;
  const pick = <T,>(arr: readonly T[], offset: number): T =>
    arr[(s + offset * 7) % arr.length];

  const basePrimary = sanitizeKitHex(clubColor, '#1D4ED8');
  const pattern = pick(KIT_PATTERN_PRESETS, 1).id;
  const collar = pick(KIT_COLLAR_PRESETS, 2).id;
  const activeProviders = KIT_PROVIDER_PRESETS.filter((p) => p.id !== 'none');
  const provider = pick(activeProviders, 8).id;

  if (slot === 'home') {
    const contrast = pickContrastingTone(basePrimary);
    const altAccent = pick(['#F8FAFC', '#18191F', '#FACC15', '#E2E8F0'], 3);
    const secondary =
      computeRgbDistance(basePrimary, altAccent) > 105 ? altAccent : contrast;
    const shorts = pick([contrast, basePrimary, '#18191F', '#F8FAFC'], 4);
    return {
      pattern,
      collar,
      primaryColor: basePrimary,
      secondaryColor: secondary,
      trimColor: contrast,
      shortsColor: shorts,
      socksColor: pick([basePrimary, shorts], 5),
      showCrest: true,
      showSponsor: true,
      provider,
    };
  }

  // Away slot: pick a bold contrasting primary color from curated swatches
  const nonClashingSwatches = CURATED_KIT_SWATCHES.filter(
    (c) => computeRgbDistance(basePrimary, c) >= 120
  );
  const awayPrimary =
    nonClashingSwatches.length > 0
      ? pick(nonClashingSwatches, 3)
      : pickContrastingTone(basePrimary);
  const awayTrim =
    computeRgbDistance(awayPrimary, basePrimary) >= 100
      ? basePrimary
      : pickContrastingTone(awayPrimary);
  return {
    pattern,
    collar,
    primaryColor: awayPrimary,
    secondaryColor: awayTrim,
    trimColor: awayTrim,
    shortsColor: pick([awayPrimary, awayTrim, '#18191F'], 6),
    socksColor: awayPrimary,
    showCrest: true,
    showSponsor: true,
    provider,
  };
}

/**
 * Deterministic 2D Canvas jersey texture painter used by the 3D WebGL stadium player torso material.
 * Supports all 8 kit patterns + collar trim so custom kits render crisply on live 3D pitch players.
 */
export function renderKitPatternToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kit: ClubKitVariant
): void {
  const primary = sanitizeKitHex(kit.primaryColor, '#1D4ED8');
  const secondary = sanitizeKitHex(kit.secondaryColor, '#F8FAFC');
  const trim = sanitizeKitHex(kit.trimColor, '#F8FAFC');

  ctx.save();
  // Base jersey cloth fill
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = secondary;
  switch (kit.pattern) {
    case 'vertical_stripes': {
      const stripes = 6;
      const stripeW = width / stripes;
      for (let i = 0; i < stripes; i += 2) {
        ctx.fillRect(i * stripeW, 0, stripeW, height);
      }
      break;
    }
    case 'hoops': {
      const hoops = 5;
      const hoopH = height / hoops;
      for (let i = 1; i < hoops; i += 2) {
        ctx.fillRect(0, i * hoopH, width, hoopH);
      }
      break;
    }
    case 'sash': {
      ctx.beginPath();
      ctx.moveTo(width * 0.08, 0);
      ctx.lineTo(width * 0.34, 0);
      ctx.lineTo(width * 0.94, height);
      ctx.lineTo(width * 0.68, height);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'half_and_half': {
      ctx.fillRect(width * 0.5, 0, width * 0.5, height);
      break;
    }
    case 'center_band': {
      const bandW = width * 0.28;
      ctx.fillRect((width - bandW) * 0.5, 0, bandW, height);
      break;
    }
    case 'chevron': {
      ctx.beginPath();
      ctx.moveTo(0, height * 0.16);
      ctx.lineTo(width * 0.5, height * 0.44);
      ctx.lineTo(width, height * 0.16);
      ctx.lineTo(width, height * 0.34);
      ctx.lineTo(width * 0.5, height * 0.62);
      ctx.lineTo(0, height * 0.34);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'pinstripes': {
      const count = 10;
      const step = width / count;
      const lineW = Math.max(2, width * 0.025);
      for (let i = 0; i < count; i++) {
        ctx.fillRect(i * step + step * 0.45, 0, lineW, height);
      }
      break;
    }
    case 'solid':
    default:
      break;
  }

  // Collar trim band at top edge & crisp hem trim at bottom edge
  ctx.fillStyle = trim;
  const collarH = Math.max(4, Math.round(height * 0.1));
  if (kit.collar === 'v_neck') {
    ctx.beginPath();
    ctx.moveTo(width * 0.24, 0);
    ctx.lineTo(width * 0.76, 0);
    ctx.lineTo(width * 0.5, collarH * 2.1);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(0, 0, width, collarH);
  }
  ctx.fillRect(0, height - Math.max(3, Math.round(height * 0.06)), width, Math.max(3, Math.round(height * 0.06)));

  ctx.restore();
}
