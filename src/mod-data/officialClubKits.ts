import type { ClubKitConfig, ClubKitVariant, KitCollarStyle, KitPatternId, KitSponsorStyle } from '../types';
import type { OfficialClubKitSpec, OfficialKitTuple } from './officialKitTypes';
import { OFFICIAL_KITS_EUROPE_WEST } from './officialKitsEuropeWest';
import { OFFICIAL_KITS_EUROPE_EAST } from './officialKitsEuropeEast';
import { OFFICIAL_KITS_AMERICAS } from './officialKitsAmericas';
import { OFFICIAL_KITS_ASIA_OCEANIA } from './officialKitsAsiaOceania';
import { OFFICIAL_KITS_LOWER_ENG_GER } from './officialKitsLowerEngGer';
import { OFFICIAL_KITS_LOWER_ESP_ITA } from './officialKitsLowerEspIta';
import { OFFICIAL_KITS_LOWER_FRA_POR_SCO_TUR } from './officialKitsLowerFraPorScoTur';
import { OFFICIAL_KITS_LOWER_NORDIC_POL } from './officialKitsLowerNordicPol';
import { OFFICIAL_KITS_LOWER_AMERICAS_ASIA } from './officialKitsLowerAmericasAsia';
import { OFFICIAL_KITS_NED_BEL } from './officialKitsNedBel';
import { OFFICIAL_KITS_TIER2_EXPANSION } from './officialKitsTier2Expansion';

export type { OfficialClubKitSpec, OfficialKitTuple };

export interface ModClubKitLookupInput {
  id?: number;
  name?: string;
  color?: string;
  country?: string;
  tier?: number;
}

/**
 * Hand-authored CR27 Official Mod Jersey & Sponsor Database:
 * - All 612 Tier 1 clubs across all 34 countries (34 × 18)
 * - All Tier 2 leagues worldwide (GER, ENG, ESP, ITA, FRA, POR, SCO, TUR, POL, DEN, NOR, SWE, ARG, BRA, ECU, USA, JPN, KOR)
 * - All Tier 3 leagues worldwide (ENG, GER, ESP, ITA, FRA, POR, TUR, POL, USA)
 * - Tier 4 leagues in ENG, GER, ESP, ITA, FRA
 * - Tier 5 leagues in ENG & GER
 * Total hand-authored bespoke clubs: 1,224.
 *
 * Reserve/B-teams inherit their parent club's exact official jersey & sponsor, and
 * remaining Tier 4–11 grassroots/regional clubs resolve authentic mod-only heritage kits
 * & localized regional sponsors via `resolveOfficialModClubKitSpec`, achieving 100% coverage
 * across all 1,584 clubs when `isModActive === true`.
 *
 * Strictly gated behind `isModActive === true` via `clubKitEngine.ts`.
 */
export const OFFICIAL_MOD_CLUB_KITS: Record<number, OfficialClubKitSpec> = {
  ...OFFICIAL_KITS_EUROPE_WEST,
  ...OFFICIAL_KITS_EUROPE_EAST,
  ...OFFICIAL_KITS_AMERICAS,
  ...OFFICIAL_KITS_ASIA_OCEANIA,
  ...OFFICIAL_KITS_LOWER_ENG_GER,
  ...OFFICIAL_KITS_LOWER_ESP_ITA,
  ...OFFICIAL_KITS_LOWER_FRA_POR_SCO_TUR,
  ...OFFICIAL_KITS_LOWER_NORDIC_POL,
  ...OFFICIAL_KITS_LOWER_AMERICAS_ASIA,
  ...OFFICIAL_KITS_NED_BEL,
  ...OFFICIAL_KITS_TIER2_EXPANSION,
};

/**
 * Reserve / II / B-team -> Parent first-team club ID mapping so reserve sides
 * automatically wear their parent club's exact official jersey & front-of-shirt sponsor.
 */
export const RESERVE_PARENT_CLUB_IDS: Record<number, number> = {
  39: 5, // VfB Stuttgart II -> VfB Stuttgart
  37: 3, // Borussia Dortmund II -> Borussia Dortmund
  38: 24, // Hannover 96 II -> Hannover 96
  115: 1, // FC Bayern München II -> FC Bayern München
  112: 13, // 1. FSV Mainz 05 II -> 1. FSV Mainz 05
  113: 6, // Eintracht Frankfurt II -> Eintracht Frankfurt
  100: 93, // VfB Lübeck II -> VfB Lübeck
  81: 45, // TSV 1860 München II -> TSV 1860 München
  106: 14, // Borussia Mönchengladbach II -> Borussia Mönchengladbach
  117: 30, // 1. FC Nürnberg II -> 1. FC Nürnberg
  105: 19, // 1. FC Köln II -> 1. FC Köln
  99: 27, // Hertha BSC II -> Hertha BSC
  107: 28, // FC Schalke 04 II -> FC Schalke 04
  91: 32, // 1. FC Magdeburg II -> 1. FC Magdeburg
  109: 25, // SC Paderborn 07 II -> SC Paderborn 07
  108: 21, // Fortuna Düsseldorf II -> Fortuna Düsseldorf
  116: 11, // FC Augsburg II -> FC Augsburg
  168: 35, // SC Preußen Münster II -> SC Preußen Münster
  234: 202, // S.L. Benfica B -> S.L. Benfica
  235: 203, // FC Porto B -> FC Porto
  237: 201, // Sporting CP B -> Sporting CP
  253: 204, // S.C. Braga B -> S.C. Braga
  254: 205, // Vitória S.C. B -> Vitória S.C.
  1060: 1024, // Portland Timbers 2 -> Portland Timbers
  3835: 3802, // Jong Ajax -> AFC Ajax
  3836: 3801, // Jong PSV -> PSV Eindhoven
  3853: 3804, // Jong AZ -> AZ Alkmaar
  3854: 3810, // Jong Sparta Rotterdam -> Sparta Rotterdam
  3933: 3901, // Club NXT -> Club Brugge KV
  3934: 3902, // RSCA Futures -> RSC Anderlecht
  3935: 3904, // Jong KRC Genk -> KRC Genk
  3936: 3907, // SL16 FC -> Standard Liège
  3953: 3906, // Jong KAA Gent -> KAA Gent
  3954: 3905, // Young Reds Antwerp -> Royal Antwerp FC
};

/**
 * Country-localized grassroots & regional real-world sponsors (<= 16 chars)
 * used exclusively for Tier 4–11 clubs outside the 1,224 hand-authored map when Mod is ON.
 */
const REGIONAL_MOD_SPONSORS: Record<string, readonly string[]> = {
  GER: [
    'SPARKASSE',
    'VOLKSBANK',
    'STADTWERKE',
    'LOTTO',
    'BITBURGER',
    'KROMBACHER',
    'VELTINS',
    'ERDINGER',
    'WARSTEINER',
    'DEVK',
    'HUK-COBURG',
    'AOK',
    'EDEKA',
    'REWE',
    'GLOBUS',
    'BAUHAUS',
    'ADAC',
    'LVM',
  ],
  ENG: [
    'GREENE KING',
    'JEWSON',
    'TRAVIS PERKINS',
    'SCREWFIX',
    'HOWDENS',
    'HALFORDS',
    'GREGGS',
    'WICKES',
    'MARSTON\'S',
    'FULLER\'S',
    'TIMPSON',
    'SHEPHERD NEAME',
    'TOOLSTATION',
    'SELCO',
  ],
  ESP: [
    'CAJA RURAL',
    'ESTRELLA',
    'MAHOU',
    'CRUZCAMPO',
    'MAPFRE',
    'IBERDROLA',
    'REPSOL',
    'ENDESA',
    'ABANCA',
    'KUTXABANK',
    'CAIXABANK',
    'SAN MIGUEL',
  ],
  ITA: [
    'CONAD',
    'COOP',
    'ENEL',
    'LAVAZZA',
    'BARILLA',
    'PERONI',
    'MORETTI',
    'UNIPOL',
    'CRAI',
    'BANCA POPOLARE',
    'INTESA',
    'POSTE ITALIANE',
  ],
  FRA: [
    'CRÉDIT AGRIC.',
    'INTERMARCHÉ',
    'SYSTÈME U',
    'GROUPAMA',
    'MAAF',
    'E.LECLERC',
    'BOUYGUES',
    'VEOLIA',
    'ORANGE',
    'CAISSE ÉPARGNE',
  ],
  POR: [
    'SUPER BOCK',
    'SAGRES',
    'MILLENNIUM',
    'FIDELIDADE',
    'GALP',
    'EDP',
    'CONTINENTE',
    'SOLVERDE.PT',
    'PLACARD.PT',
    'MEO',
  ],
  POL: [
    'ORLEN',
    'PKO BP',
    'ŻABKA',
    'TYSKIE',
    'LECH',
    'ENEA',
    'TAURON',
    'STS',
    'KGHM',
    'PZU',
  ],
  USA: [
    'CHASE',
    'TARGET',
    'CARMAX',
    'PUBLIX',
    'KROGER',
    'STATE FARM',
    'GEICO',
    'DELTA',
    'FORD',
    'CHEVROLET',
  ],
  NED: [
    'HEINEKEN',
    'RABOBANK',
    'ABN AMRO',
    'ALBERT HEIJN',
    'JUMBO',
    'BOL.COM',
    'PHILIPS',
    'KPN',
    'POSTNL',
    'GROLSCH',
  ],
  BEL: [
    'JUPILER',
    'KBC BANK',
    'PROXIMUS',
    'BELFIUS',
    'COLRUYT',
    'DELHAIZE',
    'LOTTO',
    'SOUDAL',
    'STELLA ARTOIS',
    'BPOST',
  ],
};

const DEFAULT_REGIONAL_SPONSORS: readonly string[] = [
  'ERREA',
  'JOMA',
  'HUMMEL',
  'JAKO',
  'MACRON',
  'KAPPA',
];

function normalizeHex(input?: string): string {
  if (!input || typeof input !== 'string') return '#1D4ED8';
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9A-F]{6}$/i.test(cleaned)) return `#${cleaned.toUpperCase()}`;
  if (/^[0-9A-F]{3}$/i.test(cleaned)) {
    return `#${cleaned
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase()}`;
  }
  return '#1D4ED8';
}

function relativeLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function rgbDist(hexA: string, hexB: string): number {
  const a = normalizeHex(hexA).slice(1);
  const b = normalizeHex(hexB).slice(1);
  return Math.hypot(
    parseInt(a.slice(0, 2), 16) - parseInt(b.slice(0, 2), 16),
    parseInt(a.slice(2, 4), 16) - parseInt(b.slice(2, 4), 16),
    parseInt(a.slice(4, 6), 16) - parseInt(b.slice(4, 6), 16)
  );
}

function hashClubSeed(club: ModClubKitLookupInput): number {
  let h = (club.id ?? 17) * 2654435761;
  const name = club.name || '';
  for (let i = 0; i < name.length; i++) {
    h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Deterministically synthesizes an authentic, clash-free heritage jersey & localized
 * regional sponsor for lower-tier Tier 4–11 clubs when the CR27 Real Name Pack is active.
 */
function buildModHeritageClubKitSpec(club: ModClubKitLookupInput): OfficialClubKitSpec {
  const seed = hashClubSeed(club);
  const rawPrimary = normalizeHex(club.color);
  // Keep ultra-dark #000000 rendered as rich football kit charcoal #18191F for crisp details
  const primary = rawPrimary === '#000000' ? '#18191F' : rawPrimary === '#FFFFFF' ? '#F8FAFC' : rawPrimary;
  const nameLower = (club.name || '').toLowerCase();

  let homePrimary = primary;
  let homeSecondary = relativeLuminance(primary) > 0.52 ? '#18191F' : '#F8FAFC';
  let homePattern: KitPatternId = 'solid';

  // Authentic European/local club-name heritage color & pattern cues
  if (/rot[- ]?wei(ß|ss)/i.test(nameLower)) {
    homePrimary = '#DC2626';
    homeSecondary = '#F8FAFC';
    homePattern = seed % 2 === 0 ? 'vertical_stripes' : 'solid';
  } else if (/blau[- ]?wei(ß|ss)/i.test(nameLower)) {
    homePrimary = '#1D4ED8';
    homeSecondary = '#F8FAFC';
    homePattern = 'vertical_stripes';
  } else if (/schwarz[- ]?wei(ß|ss)/i.test(nameLower)) {
    homePrimary = '#18191F';
    homeSecondary = '#F8FAFC';
    homePattern = 'vertical_stripes';
  } else if (/grün[- ]?wei(ß|ss)/i.test(nameLower)) {
    homePrimary = '#15803D';
    homeSecondary = '#F8FAFC';
    homePattern = seed % 2 === 0 ? 'hoops' : 'vertical_stripes';
  } else if (/schwarz[- ]?gelb|borussia|alemannia/i.test(nameLower)) {
    homePrimary = '#FACC15';
    homeSecondary = '#18191F';
    homePattern = seed % 2 === 0 ? 'vertical_stripes' : 'solid';
  } else if (/blau[- ]?gelb/i.test(nameLower)) {
    homePrimary = '#1D4ED8';
    homeSecondary = '#FACC15';
    homePattern = 'vertical_stripes';
  } else if (/rot[- ]?blau|blau[- ]?rot/i.test(nameLower)) {
    homePrimary = '#DC2626';
    homeSecondary = '#1D4ED8';
    homePattern = 'vertical_stripes';
  } else {
    const patternPool: readonly KitPatternId[] = [
      'solid',
      'solid',
      'vertical_stripes',
      'hoops',
      'center_band',
      'pinstripes',
      'sash',
      'half_and_half',
    ];
    homePattern = patternPool[seed % patternPool.length];
  }

  const homeLum = relativeLuminance(homePrimary);
  const homeTrim = homeLum > 0.52 ? '#18191F' : '#F8FAFC';
  const homeShorts =
    homeLum > 0.65
      ? '#18191F'
      : seed % 3 === 0
      ? homePrimary
      : homeLum < 0.08
      ? '#18191F'
      : '#F8FAFC';
  const homeSocks = homePrimary;

  const collarPool: readonly KitCollarStyle[] = ['crew', 'crew', 'v_neck', 'polo'];
  const homeCollar = collarPool[(seed >>> 3) % collarPool.length];

  // Pick guaranteed non-clashing Away primary color
  const awayCandidates =
    homeLum > 0.48
      ? ['#18191F', '#0F172A', '#1E3A8A', '#7F1D1D', '#14532D']
      : homeLum < 0.08
      ? ['#F8FAFC', '#FACC15', '#38BDF8', '#E2E8F0']
      : ['#F8FAFC', '#18191F', '#FACC15', '#0F172A'];

  let awayPrimary = awayCandidates[seed % awayCandidates.length];
  if (rgbDist(homePrimary, awayPrimary) < 115) {
    awayPrimary = homeLum > 0.45 ? '#18191F' : '#F8FAFC';
  }
  const awayLum = relativeLuminance(awayPrimary);
  const awaySecondary =
    rgbDist(awayPrimary, homePrimary) >= 100 ? homePrimary : awayLum > 0.48 ? '#18191F' : '#F8FAFC';
  const awayTrim = awayLum > 0.48 ? '#18191F' : '#F8FAFC';
  const awayShorts = awayLum > 0.55 ? (homeLum < 0.5 ? homePrimary : '#18191F') : awayPrimary;
  const awaySocks = awayPrimary;
  const awayPattern: KitPatternId =
    homePattern === 'solid' && (seed >>> 5) % 3 === 0 ? 'center_band' : 'solid';

  const countryCode = (club.country || '').toUpperCase();
  const sponsorPool = REGIONAL_MOD_SPONSORS[countryCode] || DEFAULT_REGIONAL_SPONSORS;
  const sponsor = sponsorPool[(seed >>> 7) % sponsorPool.length];
  const sponsorStyles: readonly KitSponsorStyle[] = ['clean', 'clean', 'boxed', 'minimal'];
  const sponsorStyle = sponsorStyles[(seed >>> 11) % sponsorStyles.length];

  return {
    sponsor,
    sponsorStyle,
    home: [homePattern, homeCollar, homePrimary, homeSecondary, homeTrim, homeShorts, homeSocks],
    away: [awayPattern, 'v_neck', awayPrimary, awaySecondary, awayTrim, awayShorts, awaySocks],
  };
}

/**
 * Direct hand-authored lookup by club ID (also follows explicit Reserve/B-team parent IDs).
 */
export function getOfficialModClubKitSpec(clubId?: number): OfficialClubKitSpec | undefined {
  if (typeof clubId !== 'number' || !Number.isFinite(clubId)) return undefined;
  const direct = OFFICIAL_MOD_CLUB_KITS[clubId];
  if (direct) return direct;
  const parentId = RESERVE_PARENT_CLUB_IDS[clubId];
  if (typeof parentId === 'number') {
    return OFFICIAL_MOD_CLUB_KITS[parentId];
  }
  return undefined;
}

/**
 * Full CR27 Real Name Pack kit resolver covering 100% of clubs:
 * 1. Direct hand-authored official club kit & sponsor (1,224 clubs)
 * 2. Automatic Reserve / B-team parent-club inheritance
 * 3. Authentic deterministic club-heritage kit & localized regional sponsor for remaining Tier 4–11 clubs
 *
 * NOTE: Must ONLY be called when `isModActive === true` (enforced by `clubKitEngine.ts`).
 */
export function resolveOfficialModClubKitSpec(
  club?: ModClubKitLookupInput | null
): OfficialClubKitSpec | undefined {
  if (!club) return undefined;
  const directOrParent = getOfficialModClubKitSpec(club.id);
  if (directOrParent) return directOrParent;
  if (typeof club.id === 'number' && Number.isFinite(club.id)) {
    return buildModHeritageClubKitSpec(club);
  }
  return undefined;
}

function tupleToVariant(
  tuple: OfficialKitTuple,
  sponsor: string,
  sponsorStyle: ClubKitVariant['sponsorStyle']
): ClubKitVariant {
  const [pattern, collar, primaryColor, secondaryColor, trimColor, shortsColor, socksColor] = tuple;
  return {
    pattern,
    collar,
    primaryColor,
    secondaryColor,
    trimColor,
    shortsColor,
    socksColor,
    showCrest: true,
    showSponsor: true,
    sponsorMode: 'custom',
    sponsorText: sponsor,
    sponsorStyle: sponsorStyle || 'clean',
  };
}

export function buildOfficialClubKitConfig(spec: OfficialClubKitSpec): ClubKitConfig {
  return {
    home: tupleToVariant(spec.home, spec.sponsor, spec.sponsorStyle),
    away: tupleToVariant(spec.away, spec.sponsor, spec.sponsorStyle),
  };
}
