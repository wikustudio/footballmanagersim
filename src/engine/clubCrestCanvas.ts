import type { Club } from '../types';
import { getInitials, getMonogramHex } from '../data/gameConstants';
import { buildClubLogoSources } from '../utils/clubLogoResolver';
import { getCachedLogo, getClubLogoKey } from '../utils/logoCache';

export type DefaultLogoShape =
  | 'circle'
  | 'rounded'
  | 'rounded-sm'
  | 'shield'
  | 'shield-round'
  | 'shield-modern'
  | 'hexagon'
  | 'oval'
  | 'diamond'
  | 'cross';

export type DefaultLogoPattern =
  | 'solid'
  | 'stripes-v'
  | 'stripes-h'
  | 'stripes-thin-v'
  | 'stripes-thin-h'
  | 'halves-v'
  | 'halves-h'
  | 'sash-diag'
  | 'sash-diag-reverse'
  | 'quarters'
  | 'cross'
  | 'diamond-check'
  | 'center-stripe-h'
  | 'center-stripe-v'
  | 'checks';

export type DefaultLogoTextStyle = 'initials' | 'single' | 'icon' | 'none';

export interface DefaultClubLogoConfig {
  shape: DefaultLogoShape;
  pattern: DefaultLogoPattern;
  pColor: string;
  sColor: string;
  inner: boolean;
  textStyle?: DefaultLogoTextStyle;
  icon?: string;
}

export interface CrestClubLike {
  id?: number;
  name?: string;
  color?: string;
  country?: string;
  logo?: string | string[];
  fallbackLogo?: string;
}

// Deterministic hash function for shapes and patterns (shared identically with ClubLogo.tsx)
const hashCode = (str: string): number => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
};

export const stripReserveSuffixForCrest = (name?: string): string =>
  (name || '')
    .replace(/\s+Res\.?$/i, '')
    .replace(/\s+Reserve$/i, '')
    .replace(/\s+II$/, '')
    .replace(/\s+\(?B\)?$/, '')
    .replace(/\s+Castilla$/, '')
    .replace(/\s+B$/, '')
    .replace(/\s+2$/, '')
    .replace(/\s+Res\.?$/i, '')
    .trim();

export const normalizeHexColor = (hex: string | undefined, fallback: string = '#1D4ED8'): string => {
  const raw = (hex || '').trim();
  if (!raw) return fallback;
  const withHash = raw.startsWith('#') ? raw : `#${raw}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) return withHash;
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    return `#${withHash[1]}${withHash[1]}${withHash[2]}${withHash[2]}${withHash[3]}${withHash[3]}`;
  }
  return fallback;
};

export const getLogoTextColor = (hex: string): string => {
  const clean = normalizeHexColor(hex, '#1D4ED8').slice(1);
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 128 ? '#000000' : '#ffffff';
};

const LOOKALIKES: Array<{
  keys: string[];
  shape: DefaultLogoShape;
  pattern: DefaultLogoPattern;
  sColor: string;
  inner: boolean;
  pColor: string;
}> = [
  { keys: ['Magdeburg'], shape: 'shield', pattern: 'halves-v', sColor: '#ffffff', inner: false, pColor: '#0054a6' },
  { keys: ['São Paulo'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#ff0000' },
  { keys: ['Flamengo', 'Rio Red-Black'], shape: 'shield', pattern: 'stripes-h', sColor: '#000000', inner: true, pColor: '#c9141d' },
  { keys: ['Boca', 'Buenos Aires Blue-Gold'], shape: 'shield', pattern: 'center-stripe-h', sColor: '#ffb000', inner: true, pColor: '#004791' },
  { keys: ['River', 'Buenos Aires Red-White'], shape: 'shield', pattern: 'sash-diag', sColor: '#ff0000', inner: true, pColor: '#ffffff' },
  { keys: ['Celtic', 'Glasgow Green'], shape: 'circle', pattern: 'stripes-h', sColor: '#ffffff', inner: true, pColor: '#018749' },
  { keys: ['Rangers', 'Glasgow Blue'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1b458f' },
  { keys: ['Legia', 'Warsaw White'], shape: 'shield', pattern: 'sash-diag', sColor: '#000000', inner: true, pColor: '#ffffff' },
  { keys: ['Salzburg'], shape: 'circle', pattern: 'halves-v', sColor: '#ffffff', inner: true, pColor: '#de002a' },
  { keys: ['Basel', 'Basel Red-Blue'], shape: 'shield', pattern: 'halves-v', sColor: '#003882', inner: true, pColor: '#db001b' },
  { keys: ['Sydney'], shape: 'circle', pattern: 'solid', sColor: '#000080', inner: true, pColor: '#6cabdd' },
  { keys: ['Melbourne City'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#6cabdd' },
  { keys: ['Nacional', 'Medellin Green'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#006a36' },
  { keys: ['America', 'Mexico City Yellow-Blue'], shape: 'circle', pattern: 'solid', sColor: '#00005a', inner: true, pColor: '#fbeb00' },
  { keys: ['Cruz Azul', 'Mexico City Blue'], shape: 'cross', pattern: 'cross', sColor: '#ffffff', inner: true, pColor: '#003db3' },
  { keys: ['Toronto'], shape: 'shield', pattern: 'halves-v', sColor: '#303e48', inner: true, pColor: '#e31837' },
  { keys: ['Munich Red', 'Muenchen'], shape: 'circle', pattern: 'diamond-check', sColor: '#ffffff', inner: true, pColor: '#dc052d' },
  { keys: ['Dortmund Yellow', 'Dortmund'], shape: 'circle', pattern: 'solid', sColor: '#000000', inner: true, pColor: '#fde100' },
  { keys: ['Leverkusen Red-Black', 'Leverkusen'], shape: 'circle', pattern: 'halves-v', sColor: '#000000', inner: false, pColor: '#e32219' },
  { keys: ['Leipzig Yellow'], shape: 'shield', pattern: 'stripes-v', sColor: '#0054a6', inner: true, pColor: '#eab308' },
  { keys: ['Leipzig Green'], shape: 'shield', pattern: 'halves-v', sColor: '#ffffff', inner: true, pColor: '#15803d' },
  { keys: ['Leipzig Rasen', 'Leipzig Red', 'Leipzig'], shape: 'shield', pattern: 'halves-v', sColor: '#dd011d', inner: true, pColor: '#ffffff' },
  { keys: ['Stuttgart'], shape: 'shield', pattern: 'center-stripe-h', sColor: '#ffffff', inner: false, pColor: '#e32219' },
  { keys: ['Gladbach'], shape: 'diamond', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#ffffff' },
  { keys: ['Koln'], shape: 'circle', pattern: 'halves-v', sColor: '#ffffff', inner: true, pColor: '#ed1c24' },
  { keys: ['Frankfurt Eagle', 'Frankfurt'], shape: 'shield', pattern: 'stripes-v', sColor: '#e1000f', inner: true, pColor: '#000000' },
  { keys: ['Bremen'], shape: 'diamond', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1d8438' },
  { keys: ['Gelsenkirchen', 'Schalke'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#004d9d' },
  { keys: ['Madrid White'], shape: 'circle', pattern: 'sash-diag', sColor: '#00529f', inner: true, pColor: '#ffffff' },
  { keys: ['Madrid Red', 'Madrid Rojo y Blanco', 'Madrid Rojiblanco', 'Madrid Rojo', 'Atletico', 'Atlético'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#cb3524' },
  { keys: ['Athletic Club', 'Athletic Bilbao', 'Bilbao'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#ee2523' },
  { keys: ['Barcelona', 'Catalunya'], shape: 'shield', pattern: 'stripes-v', sColor: '#a50044', inner: true, pColor: '#004d98' },
  { keys: ['Valencia'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#000000' },
  { keys: ['Sevilla'], shape: 'shield', pattern: 'halves-v', sColor: '#d11515', inner: false, pColor: '#ffffff' },
  { keys: ['Man Red'], shape: 'shield', pattern: 'halves-v', sColor: '#fbe122', inner: true, pColor: '#da291c' },
  { keys: ['Man Blue'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#6cabdd' },
  { keys: ['North London'], shape: 'shield', pattern: 'halves-v', sColor: '#ffffff', inner: true, pColor: '#ef0107' },
  { keys: ['West London'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#034694' },
  { keys: ['Merseyside Red'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#c8102E' },
  { keys: ['Milan (R)', 'AC Milan', 'Milan'], shape: 'oval', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#fb090b' },
  { keys: ['Milan (B)', 'Inter'], shape: 'circle', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#010E80' },
  { keys: ['Juventus', 'Turin'], shape: 'oval', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#ffffff' },
  { keys: ['Rome', 'Roma'], shape: 'shield', pattern: 'halves-v', sColor: '#f0bc42', inner: false, pColor: '#8e1f2f' },
  { keys: ['Napoli', 'Naples'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#003cb2' },
  { keys: ['Paris'], shape: 'circle', pattern: 'center-stripe-v', sColor: '#da291c', inner: true, pColor: '#004170' },
  { keys: ['Marseille'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#2faee0' },
  { keys: ['Lyon'], shape: 'shield', pattern: 'halves-v', sColor: '#da291c', inner: true, pColor: '#ffffff' },
  { keys: ['Lisbon (B)', 'Benfica'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#ed1c24' },
  { keys: ['Porto'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#00428c' },
  { keys: ['Lisbon (S)', 'Sporting'], shape: 'circle', pattern: 'stripes-h', sColor: '#ffffff', inner: true, pColor: '#008040' },
  { keys: ['Ajax', 'Amsterdam'], shape: 'shield', pattern: 'center-stripe-v', sColor: '#d2122b', inner: false, pColor: '#ffffff' },
  { keys: ['Celtic'], shape: 'circle', pattern: 'stripes-h', sColor: '#ffffff', inner: true, pColor: '#018749' },
  { keys: ['Belém OS', 'C.F. Os Belenenses', 'Os Belenenses', 'Belenenses', 'Belem'], shape: 'shield-round', pattern: 'cross', sColor: '#ffffff', inner: true, pColor: '#0054a6' },
  { keys: ['Quito Oro', 'SD Aucas', 'S.D. Aucas', 'Aucas'], shape: 'shield', pattern: 'halves-v', sColor: '#dc2626', inner: true, pColor: '#eab308' },
  { keys: ['FC Copenhagen', 'Copenhagen', 'København', 'Kobenhavn'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#004b93' },
  { keys: ['Brøndby', 'Brondby'], shape: 'shield', pattern: 'halves-v', sColor: '#004b93', inner: true, pColor: '#facc15' },
  { keys: ['Midtjylland'], shape: 'circle', pattern: 'stripes-h', sColor: '#000000', inner: true, pColor: '#dc2626' },
  { keys: ['AGF', 'Aarhus'], shape: 'shield-round', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#1e3a8a' },
  { keys: ['Aalborg', 'AaB'], shape: 'circle', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#dc2626' },
  { keys: ['Malmö', 'Malmo'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#38bdf8' },
  { keys: ['IFK Göteborg', 'Göteborg', 'Goteborg'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#1d4ed8' },
  { keys: ['IFK Norrköping', 'Norrköping', 'Norrkoping'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1d4ed8' },
  { keys: ['Djurgården', 'Djurgarden'], shape: 'shield', pattern: 'stripes-v', sColor: '#1e3a8a', inner: true, pColor: '#0284c7' },
  { keys: ['AIK'], shape: 'shield', pattern: 'solid', sColor: '#facc15', inner: true, pColor: '#0f172a' },
  { keys: ['Rosenborg'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0f172a' },
  { keys: ['Bodø/Glimt', 'Bodo/Glimt', 'Bodø'], shape: 'circle', pattern: 'solid', sColor: '#0f172a', inner: true, pColor: '#facc15' },
  { keys: ['Molde'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0284c7' },
  { keys: ['Viking'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1e3a8a' },
  { keys: ['Fredrikstad'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#dc2626' },
  { keys: ['Olympiacos', 'Piraeus'], shape: 'circle', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#dc2626' },
  { keys: ['Panathinaikos'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#15803d' },
  { keys: ['AEK Athens', 'AEK'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#eab308' },
  { keys: ['PAOK'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#0f172a' },
  { keys: ['Dinamo Zagreb', 'Zagreb Blue'], shape: 'circle', pattern: 'halves-v', sColor: '#dc2626', inner: true, pColor: '#1d4ed8' },
  { keys: ['Hajduk Split', 'Hajduk'], shape: 'circle', pattern: 'checks', sColor: '#dc2626', inner: true, pColor: '#1d4ed8' },
  { keys: ['Rijeka'], shape: 'shield', pattern: 'cross', sColor: '#38bdf8', inner: true, pColor: '#0284c7' },
  { keys: ['Colo-Colo', 'Colo Colo'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0f172a' },
  { keys: ['Universidad de Chile'], shape: 'circle', pattern: 'solid', sColor: '#dc2626', inner: true, pColor: '#1d4ed8' },
  { keys: ['Universidad Católica', 'Universidad Catolica'], shape: 'shield', pattern: 'center-stripe-h', sColor: '#1d4ed8', inner: true, pColor: '#0284c7' },
  { keys: ['Universitario'], shape: 'circle', pattern: 'solid', sColor: '#fef3c7', inner: true, pColor: '#7f1d1d' },
  { keys: ['Alianza Lima'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#1e3a8a' },
  { keys: ['Sporting Cristal'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0284c7' },
  { keys: ['Club Olimpia', 'Olimpia'], shape: 'shield', pattern: 'center-stripe-h', sColor: '#ffffff', inner: true, pColor: '#0f172a' },
  { keys: ['Cerro Porteño', 'Cerro Porteno'], shape: 'shield', pattern: 'stripes-v', sColor: '#1e3a8a', inner: true, pColor: '#dc2626' },
  { keys: ['Libertad'], shape: 'shield', pattern: 'stripes-v', sColor: '#ffffff', inner: true, pColor: '#0f172a' },
  { keys: ['Club Bolívar', 'Bolivar'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0284c7' },
  { keys: ['The Strongest'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#eab308' },
  { keys: ['Wilstermann'], shape: 'shield', pattern: 'solid', sColor: '#1e3a8a', inner: true, pColor: '#dc2626' },
  { keys: ['Slovan Bratislava', 'Slovan'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#0284c7' },
  { keys: ['MŠK Žilina', 'Zilina'], shape: 'shield', pattern: 'halves-v', sColor: '#15803d', inner: true, pColor: '#eab308' },
  { keys: ['Spartak Trnava', 'Trnava'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#dc2626' },
  { keys: ['Jeonbuk'], shape: 'shield', pattern: 'solid', sColor: '#064e3b', inner: true, pColor: '#16a34a' },
  { keys: ['Ulsan'], shape: 'shield', pattern: 'stripes-v', sColor: '#facc15', inner: true, pColor: '#1d4ed8' },
  { keys: ['Seongnam'], shape: 'shield', pattern: 'solid', sColor: '#eab308', inner: true, pColor: '#0f172a' },
  { keys: ['FC Seoul', 'Seoul'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#b91c1c' },
  { keys: ['Pohang'], shape: 'shield', pattern: 'stripes-h', sColor: '#000000', inner: true, pColor: '#dc2626' },
  { keys: ['Suwon'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1d4ed8' },
  { keys: ['Persib'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#1d4ed8' },
  { keys: ['Persija'], shape: 'shield', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#ea580c' },
  { keys: ['Persipura'], shape: 'shield', pattern: 'stripes-v', sColor: '#000000', inner: true, pColor: '#dc2626' },
  { keys: ['Mohun Bagan'], shape: 'circle', pattern: 'halves-v', sColor: '#15803d', inner: true, pColor: '#7f1d1d' },
  { keys: ['East Bengal'], shape: 'circle', pattern: 'halves-v', sColor: '#eab308', inner: true, pColor: '#dc2626' },
  { keys: ['Mumbai City'], shape: 'circle', pattern: 'solid', sColor: '#ffffff', inner: true, pColor: '#38bdf8' },
  { keys: ['Bengaluru'], shape: 'shield', pattern: 'solid', sColor: '#dc2626', inner: true, pColor: '#1d4ed8' },
];

const lookalikeConfigCache = new Map<string, DefaultClubLogoConfig>();

const computeDefaultClubLogoConfig = (baseName: string, primaryFallback: string): DefaultClubLogoConfig => {
  const clean = (baseName || '').replace(/\s+\(?B\)?$/, '').trim();
  for (const l of LOOKALIKES) {
    for (const key of l.keys) {
      if (clean === key || (clean && clean.startsWith(key))) {
        return {
          shape: l.shape,
          pattern: l.pattern,
          sColor: l.sColor,
          inner: l.inner,
          pColor: l.pColor || primaryFallback,
          textStyle: 'initials',
        };
      }
    }
  }

  const h = hashCode(clean || 'FC');
  const SHAPES: DefaultLogoShape[] = [
    'shield',
    'shield-round',
    'shield-modern',
    'circle',
    'rounded',
    'rounded-sm',
    'hexagon',
  ];
  const PATTERNS: DefaultLogoPattern[] = [
    'solid',
    'stripes-v',
    'stripes-h',
    'stripes-thin-v',
    'stripes-thin-h',
    'halves-v',
    'halves-h',
    'sash-diag',
    'sash-diag-reverse',
    'quarters',
    'cross',
    'diamond-check',
    'center-stripe-h',
    'center-stripe-v',
    'checks',
  ];

  const cleanHex = normalizeHexColor(primaryFallback, '#ffffff').slice(1);
  const r = parseInt(cleanHex.slice(0, 2), 16) || 0;
  const g = parseInt(cleanHex.slice(2, 4), 16) || 0;
  const b = parseInt(cleanHex.slice(4, 6), 16) || 0;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  const isVeryLightPrimary = yiq >= 210;
  const contrastSecondary = yiq >= 180 ? '#0f172a' : '#ffffff';

  const TEXT_STYLES: DefaultLogoTextStyle[] = ['initials', 'initials', 'single', 'single', 'icon'];
  const ICONS = ['fa-shield-halved', 'fa-futbol', 'fa-crown', 'fa-star', 'fa-bolt', 'fa-anchor', 'fa-leaf'];

  return {
    shape: SHAPES[h % SHAPES.length],
    pattern: PATTERNS[(h >> 2) % PATTERNS.length],
    sColor: contrastSecondary,
    pColor: normalizeHexColor(primaryFallback, '#1D4ED8'),
    inner: isVeryLightPrimary ? true : h % 2 === 0,
    textStyle: TEXT_STYLES[(h >> 3) % TEXT_STYLES.length],
    icon: ICONS[(h >> 4) % ICONS.length],
  };
};

export const getDefaultClubLogoConfig = (
  baseName: string,
  primaryFallback: string
): DefaultClubLogoConfig => {
  const cacheKey = `${baseName}|${primaryFallback}`;
  const cached = lookalikeConfigCache.get(cacheKey);
  if (cached) return cached;
  const computed = computeDefaultClubLogoConfig(baseName, primaryFallback);
  if (lookalikeConfigCache.size < 2500) lookalikeConfigCache.set(cacheKey, computed);
  return computed;
};

/**
 * Checks whether a logo URL can be safely loaded with `crossOrigin = 'anonymous'` onto an
 * HTML5 2D canvas without CORS console errors or tainting the WebGL texture.
 *
 * Verified CORS-clean sources:
 * - `data:image/...` and `blob:...` (custom uploads & cached blobs)
 * - Same-origin bundled `/assets/club-crests/...` SVGs
 * - Direct `upload.wikimedia.org/...` (serves `Access-Control-Allow-Origin: *`)
 * - Direct `cdn.jsdelivr.net/...` (serves `Access-Control-Allow-Origin: *`)
 *
 * Explicitly skips `Special:FilePath` redirects (302 without CORS headers) and unverified
 * third-party hosts so WebGL textures never spam console errors or taint canvases.
 */
export const isCorsSafeCanvasLogoUrl = (url: string): boolean => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('/assets/club-crests/') || trimmed.startsWith('./assets/club-crests/')) {
    return true;
  }
  if (/^https:\/\/upload\.wikimedia\.org\//i.test(trimmed)) return true;
  if (/^https:\/\/cdn\.jsdelivr\.net\//i.test(trimmed)) return true;
  return false;
};

/**
 * Resolves the prioritized list of CORS-safe logo URLs for 3D fan flags and banners.
 *
 * - When `isModActive === false` (Mod OFF): returns ONLY custom user uploads (`data:image/` or `blob:`).
 *   Real club logos, mod assets, and cached mod URLs are strictly excluded so flags & banners always
 *   display the club's default procedural logo.
 * - When `isModActive === true` (Mod ON): resolves the club's real crest via `buildClubLogoSources`
 *   and orders CORS-safe direct URLs first (`data:`/`blob:`, `/assets/club-crests/`, `upload.wikimedia.org`,
 *   `cdn.jsdelivr.net`) so WebGL canvas textures load the real crest with zero CORS errors.
 */
export const resolveFanCrestLogoSources = (
  club: CrestClubLike | null | undefined,
  isModActive: boolean
): string[] => {
  if (!club) return [];
  const clubKey = getClubLogoKey(club.id, club.name);
  const cached = isModActive ? getCachedLogo(clubKey) : {};

  const rawSources = buildClubLogoSources({
    isModActive,
    id: club.id,
    name: club.name,
    country: club.country,
    logo: club.logo,
    fallbackLogo: club.fallbackLogo,
    cachedDataUrl: cached.dataUrl,
    cachedWorkingUrl: cached.workingUrl,
  });

  const safe = rawSources.filter(isCorsSafeCanvasLogoUrl);

  // Deduplicate and prioritize: data/blob -> bundled local SVG -> direct upload.wikimedia.org / cdn.jsdelivr.net
  const rank = (u: string): number => {
    if (u.startsWith('data:image/') || u.startsWith('blob:')) return 0;
    if (u.startsWith('/assets/club-crests/') || u.startsWith('./assets/club-crests/')) return 1;
    if (/^https:\/\/cdn\.jsdelivr\.net\//i.test(u)) return 2;
    if (/^https:\/\/upload\.wikimedia\.org\//i.test(u)) return 3;
    return 4;
  };

  const unique: string[] = [];
  for (const u of safe) {
    if (!unique.includes(u)) unique.push(u);
  }
  unique.sort((a, b) => rank(a) - rank(b));
  return unique;
};

// Trace a badge shape centered at (cx, cy) inside a box of side 2*r
const traceBadgeShapePath = (
  ctx: CanvasRenderingContext2D,
  shape: DefaultLogoShape,
  cx: number,
  cy: number,
  r: number
): void => {
  const x0 = cx - r;
  const y0 = cy - r;
  const size = r * 2;

  ctx.beginPath();
  switch (shape) {
    case 'circle':
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      break;
    case 'oval':
      ctx.ellipse(cx, cy, r * 0.84, r, 0, 0, Math.PI * 2);
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      break;
    case 'hexagon':
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy - r * 0.5);
      ctx.lineTo(cx + r, cy + r * 0.5);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy + r * 0.5);
      ctx.lineTo(cx - r, cy - r * 0.5);
      ctx.closePath();
      break;
    case 'rounded':
    case 'rounded-sm': {
      const cr = shape === 'rounded' ? size * 0.24 : size * 0.14;
      ctx.moveTo(x0 + cr, y0);
      ctx.lineTo(x0 + size - cr, y0);
      ctx.quadraticCurveTo(x0 + size, y0, x0 + size, y0 + cr);
      ctx.lineTo(x0 + size, y0 + size - cr);
      ctx.quadraticCurveTo(x0 + size, y0 + size, x0 + size - cr, y0 + size);
      ctx.lineTo(x0 + cr, y0 + size);
      ctx.quadraticCurveTo(x0, y0 + size, x0, y0 + size - cr);
      ctx.lineTo(x0, y0 + cr);
      ctx.quadraticCurveTo(x0, y0, x0 + cr, y0);
      ctx.closePath();
      break;
    }
    case 'shield-modern':
      ctx.moveTo(x0 + size * 0.06, y0);
      ctx.lineTo(x0 + size * 0.94, y0);
      ctx.lineTo(x0 + size, y0 + size * 0.15);
      ctx.lineTo(x0 + size, y0 + size * 0.70);
      ctx.lineTo(cx, y0 + size);
      ctx.lineTo(x0, y0 + size * 0.70);
      ctx.lineTo(x0, y0 + size * 0.15);
      ctx.closePath();
      break;
    case 'shield-round': {
      const topR = size * 0.14;
      ctx.moveTo(x0 + topR, y0);
      ctx.lineTo(x0 + size - topR, y0);
      ctx.quadraticCurveTo(x0 + size, y0, x0 + size, y0 + topR);
      ctx.lineTo(x0 + size, y0 + size * 0.70);
      ctx.lineTo(cx, y0 + size);
      ctx.lineTo(x0, y0 + size * 0.70);
      ctx.lineTo(x0, y0 + topR);
      ctx.quadraticCurveTo(x0, y0, x0 + topR, y0);
      ctx.closePath();
      break;
    }
    case 'cross':
    case 'shield':
    default:
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + size, y0);
      ctx.lineTo(x0 + size, y0 + size * 0.74);
      ctx.lineTo(cx, y0 + size);
      ctx.lineTo(x0, y0 + size * 0.74);
      ctx.closePath();
      break;
  }
};

// Paint the deterministic ClubLogo.tsx pattern inside the currently clipped badge shape
const fillBadgePattern = (
  ctx: CanvasRenderingContext2D,
  pattern: DefaultLogoPattern,
  p: string,
  s: string,
  cx: number,
  cy: number,
  r: number
): void => {
  const x0 = cx - r;
  const y0 = cy - r;
  const size = r * 2;

  ctx.fillStyle = p;
  ctx.fillRect(x0, y0, size, size);

  ctx.fillStyle = s;
  switch (pattern) {
    case 'solid':
      break;
    case 'stripes-v':
      for (let i = 0; i < 4; i++) {
        if (i % 2 === 1) ctx.fillRect(x0 + (i * size) / 4, y0, size / 4, size);
      }
      break;
    case 'stripes-h':
      for (let i = 0; i < 4; i++) {
        if (i % 2 === 1) ctx.fillRect(x0, y0 + (i * size) / 4, size, size / 4);
      }
      break;
    case 'stripes-thin-v':
      for (let i = 0; i < 10; i++) {
        if (i % 2 === 1) ctx.fillRect(x0 + (i * size) / 10, y0, size / 10, size);
      }
      break;
    case 'stripes-thin-h':
      for (let i = 0; i < 10; i++) {
        if (i % 2 === 1) ctx.fillRect(x0, y0 + (i * size) / 10, size, size / 10);
      }
      break;
    case 'halves-v':
      ctx.fillRect(cx, y0, r, size);
      break;
    case 'halves-h':
      ctx.fillRect(x0, cy, size, r);
      break;
    case 'sash-diag':
      ctx.beginPath();
      ctx.moveTo(x0, y0 + size * 0.72);
      ctx.lineTo(x0 + size * 0.72, y0);
      ctx.lineTo(x0 + size, y0);
      ctx.lineTo(x0 + size, y0 + size * 0.28);
      ctx.lineTo(x0 + size * 0.28, y0 + size);
      ctx.lineTo(x0, y0 + size);
      ctx.closePath();
      ctx.fill();
      break;
    case 'sash-diag-reverse':
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + size * 0.28, y0);
      ctx.lineTo(x0 + size, y0 + size * 0.72);
      ctx.lineTo(x0 + size, y0 + size);
      ctx.lineTo(x0 + size * 0.72, y0 + size);
      ctx.lineTo(x0, y0 + size * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    case 'quarters':
      ctx.fillRect(cx, y0, r, r);
      ctx.fillRect(x0, cy, r, r);
      break;
    case 'checks': {
      const cell = size / 4;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          if ((row + col) % 2 === 1) {
            ctx.fillRect(x0 + col * cell, y0 + row * cell, cell, cell);
          }
        }
      }
      break;
    }
    case 'diamond-check': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      const cell = size * 0.26;
      for (let row = -3; row <= 3; row++) {
        for (let col = -3; col <= 3; col++) {
          if ((row + col + 10) % 2 === 1) {
            ctx.fillRect(col * cell, row * cell, cell, cell);
          }
        }
      }
      ctx.restore();
      break;
    }
    case 'cross':
      ctx.fillRect(x0 + size * 0.4, y0, size * 0.2, size);
      ctx.fillRect(x0, y0 + size * 0.4, size, size * 0.2);
      break;
    case 'center-stripe-h':
      ctx.fillRect(x0, y0 + size * 0.33, size, size * 0.34);
      break;
    case 'center-stripe-v':
      ctx.fillRect(x0 + size * 0.33, y0, size * 0.34, size);
      break;
  }
};

// Crisp vector emblems mirroring ClubLogo.tsx's fallback icon set
const drawCrestVectorIcon = (
  ctx: CanvasRenderingContext2D,
  iconName: string,
  cx: number,
  cy: number,
  r: number,
  fill: string
): void => {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (iconName) {
    case 'fa-star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r * 0.85 : r * 0.38;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fa-crown': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.78, cy + r * 0.48);
      ctx.lineTo(cx - r * 0.85, cy - r * 0.35);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.05);
      ctx.lineTo(cx, cy - r * 0.62);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.85, cy - r * 0.35);
      ctx.lineTo(cx + r * 0.78, cy + r * 0.48);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fa-bolt': {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.14, cy - r * 0.85);
      ctx.lineTo(cx - r * 0.56, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.04, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.18, cy + r * 0.85);
      ctx.lineTo(cx + r * 0.58, cy - r * 0.12);
      ctx.lineTo(cx + r * 0.06, cy - r * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fa-futbol': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const px = cx + Math.cos(ang) * r * 0.34;
        const py = cy + Math.sin(ang) * r * 0.34;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fa-anchor': {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.52, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.3);
      ctx.lineTo(cx, cy + r * 0.72);
      ctx.moveTo(cx - r * 0.45, cy - r * 0.05);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.22, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'fa-leaf': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.6, cy + r * 0.6);
      ctx.quadraticCurveTo(cx - r * 0.55, cy - r * 0.55, cx + r * 0.65, cy - r * 0.65);
      ctx.quadraticCurveTo(cx + r * 0.55, cy + r * 0.55, cx - r * 0.6, cy + r * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fa-shield-halved':
    default: {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.54);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.18);
      ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.62, cx, cy + r * 0.82);
      ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.62, cx - r * 0.62, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.68, cy - r * 0.54);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.54);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.18);
      ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.62, cx, cy + r * 0.82);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
};

/**
 * Draws the club's exact default procedural club logo (matching ClubLogo.tsx shape, pattern,
 * colors, inner badge, and monogram/icon) onto a 2D canvas for 3D flags and banners.
 */
export function drawDefaultClubLogoOnCanvas(
  ctx: CanvasRenderingContext2D,
  club: CrestClubLike,
  cx: number,
  cy: number,
  radius: number,
  primaryOverride?: string
): void {
  const rawName = (club.name || 'FC').trim();
  const cleanName = stripReserveSuffixForCrest(rawName) || rawName || 'FC';
  const fallbackHex = normalizeHexColor(
    primaryOverride || club.color || getMonogramHex(cleanName),
    '#1D4ED8'
  );
  const cfg = getDefaultClubLogoConfig(cleanName, fallbackHex);
  const initials = getInitials(cleanName);
  const r = Math.max(8, radius * 0.92);

  ctx.save();

  // Subtle dark outer drop-shadow halo so badge pops crisply over club flag stripes & banners
  ctx.save();
  traceBadgeShapePath(ctx, cfg.shape, cx, cy, r * 1.05);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.fill();
  ctx.restore();

  // Clip outer badge shape and fill with the exact ClubLogo.tsx pattern
  ctx.save();
  traceBadgeShapePath(ctx, cfg.shape, cx, cy, r);
  ctx.clip();
  fillBadgePattern(ctx, cfg.pattern, cfg.pColor, cfg.sColor, cx, cy, r);

  // Subtle diagonal gloss highlight matching ClubLogo.tsx overlay
  const gloss = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
  gloss.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = gloss;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Outer crisp white + hairline dark trim border
  traceBadgeShapePath(ctx, cfg.shape, cx, cy, r);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.stroke();

  // Optional inner nested medallion matching ClubLogo.tsx `config.inner`
  if (cfg.inner) {
    const innerShape: DefaultLogoShape = cfg.shape === 'oval' ? 'circle' : cfg.shape;
    const ir = r * 0.64;
    ctx.save();
    traceBadgeShapePath(ctx, innerShape, cx, cy, ir);
    ctx.fillStyle = cfg.pColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.stroke();
    ctx.restore();
  }

  // Monogram initials / single letter / vector emblem
  const textColor = getLogoTextColor(cfg.pColor);
  const tStyle = cfg.textStyle || 'initials';
  if (tStyle === 'icon') {
    drawCrestVectorIcon(ctx, cfg.icon || 'fa-shield-halved', cx, cy, r * 0.44, textColor);
  } else if (tStyle !== 'none') {
    const label = tStyle === 'single' ? initials.charAt(0) : initials;
    const fontScale = tStyle === 'single' ? 0.92 : label.length > 2 ? 0.56 : 0.70;
    ctx.font = `900 ${Math.max(10, Math.round(r * fontScale))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.strokeStyle = textColor === '#ffffff' ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)';
    ctx.strokeText(label, cx, cy + r * 0.04);
    ctx.fillStyle = textColor;
    ctx.fillText(label, cx, cy + r * 0.04);
  }

  ctx.restore();
}

// ============================================================================
// IN-MEMORY DECODED REAL CREST IMAGE CACHE & IN-FLIGHT REQUEST DEDUPLICATION
// Ensures 5 home textures + 3 away textures share at most 1 network fetch & decode
// per club URL, with zero duplicate downloads and instant synchronous cache hits.
// ============================================================================
const decodedCrestImageCache = new Map<string, HTMLImageElement>();
const failedCrestUrls = new Set<string>();
const inFlightCrestSubscribers = new Map<string, Array<(img: HTMLImageElement | null) => void>>();
const MAX_DECODED_CREST_CACHE = 120;

const cacheDecodedCrestImage = (url: string, img: HTMLImageElement): void => {
  if (decodedCrestImageCache.size >= MAX_DECODED_CREST_CACHE && !decodedCrestImageCache.has(url)) {
    const firstKey = decodedCrestImageCache.keys().next().value;
    if (firstKey) decodedCrestImageCache.delete(firstKey);
  }
  decodedCrestImageCache.set(url, img);
};

/**
 * Loads a single CORS-safe crest image URL with in-flight deduplication so concurrent
 * calls for the same club (e.g., flags, two-sticks, and curva banners) share a single
 * Image fetch and decode instead of firing duplicate requests.
 */
export const loadSharedCorsCrestImage = (
  candidate: string,
  onDone: (img: HTMLImageElement | null) => void
): void => {
  const cached = decodedCrestImageCache.get(candidate);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    onDone(cached);
    return;
  }
  if (failedCrestUrls.has(candidate) || typeof Image === 'undefined') {
    onDone(null);
    return;
  }

  const existing = inFlightCrestSubscribers.get(candidate);
  if (existing) {
    existing.push(onDone);
    return;
  }

  const subscribers: Array<(img: HTMLImageElement | null) => void> = [onDone];
  inFlightCrestSubscribers.set(candidate, subscribers);

  const settle = (img: HTMLImageElement | null) => {
    const waiters = inFlightCrestSubscribers.get(candidate);
    inFlightCrestSubscribers.delete(candidate);
    if (img) {
      cacheDecodedCrestImage(candidate, img);
    } else {
      failedCrestUrls.add(candidate);
    }
    if (!waiters) return;
    for (let i = 0; i < waiters.length; i++) {
      try {
        waiters[i](img);
      } catch {
        // Isolate individual texture callback failures
      }
    }
  };

  try {
    const img = new Image();
    img.decoding = 'async';
    if (!candidate.startsWith('data:') && !candidate.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    img.onload = () => {
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      settle(nw > 0 && nh > 0 ? img : null);
    };
    img.onerror = () => settle(null);
    img.src = candidate;
  } catch {
    settle(null);
  }
};

/** Test-only helper to inspect or clear the crest loader caches deterministically. */
export const __resetCrestImageLoaderCachesForTest = (): void => {
  decodedCrestImageCache.clear();
  failedCrestUrls.clear();
  inFlightCrestSubscribers.clear();
};

interface CrestSlotPatchSnapshot {
  canvas: HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const releasePatchSnapshots = (patches: Array<CrestSlotPatchSnapshot | null> | null): void => {
  if (!patches) return;
  for (let i = 0; i < patches.length; i++) {
    const p = patches[i];
    if (p && p.canvas) {
      p.canvas.width = 0;
      p.canvas.height = 0;
    }
    patches[i] = null;
  }
};

export const drawRealCrestImageOnCanvas = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
  cleanBackingCanvas?: HTMLCanvasElement | CrestSlotPatchSnapshot | null
): void => {
  ctx.save();
  // If we captured a clean pre-crest background snapshot, restore the crest patch cleanly first
  // so no default shield corners poke out behind transparent real crests!
  if (cleanBackingCanvas) {
    if ('canvas' in cleanBackingCanvas) {
      if (cleanBackingCanvas.sw > 0 && cleanBackingCanvas.sh > 0 && cleanBackingCanvas.canvas.width > 0) {
        ctx.drawImage(
          cleanBackingCanvas.canvas,
          0,
          0,
          cleanBackingCanvas.sw,
          cleanBackingCanvas.sh,
          cleanBackingCanvas.sx,
          cleanBackingCanvas.sy,
          cleanBackingCanvas.sw,
          cleanBackingCanvas.sh
        );
      }
    } else if (cleanBackingCanvas.width > 0 && cleanBackingCanvas.height > 0) {
      const pad = Math.ceil(radius * 1.18);
      const sx = Math.max(0, Math.floor(cx - pad));
      const sy = Math.max(0, Math.floor(cy - pad));
      const sw = Math.min(cleanBackingCanvas.width - sx, pad * 2);
      const sh = Math.min(cleanBackingCanvas.height - sy, pad * 2);
      if (sw > 0 && sh > 0) {
        ctx.drawImage(cleanBackingCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
      }
    }
  }

  // Clean subtle bright circular medallion backing so dark/transparent crests remain ultra-legible
  // against busy club stripes, diagonals, or dark Ultras banners
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.93)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = Math.max(1.8, radius * 0.075);
  ctx.stroke();

  const maxDim = radius * 1.56;
  const nw = Math.max(1, img.naturalWidth || img.width || 128);
  const nh = Math.max(1, img.naturalHeight || img.height || 128);
  const scale = Math.min(maxDim / nw, maxDim / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  ctx.drawImage(img, cx - dw * 0.5, cy - dh * 0.5, dw, dh);
  ctx.restore();
};

export interface PaintClubCrestSlotOptions {
  club: CrestClubLike;
  isModActive: boolean;
  ctx: CanvasRenderingContext2D;
  slots: Array<{ cx: number; cy: number; radius: number }>;
  primaryOverride?: string;
  isDisposed: () => boolean;
  onUpdated: (mode: 'real' | 'default') => void;
}

/**
 * Paints the club crest onto one or more target slots on a 2D flag/banner canvas:
 * 1. Fast synchronous path FIRST: when `isModActive === true` and the real crest is already decoded
 *    in memory, paints it immediately with ZERO offscreen canvas allocations.
 * 2. Otherwise captures compact per-slot background patches, paints the club's exact default
 *    procedural logo synchronously (Frame 0, zero blank flicker), and deduplicates async loading
 *    across concurrent textures via `loadSharedCorsCrestImage`.
 * 3. Releases patch canvas backing stores immediately on completion or disposal so mobile/Safari
 *    never accumulates detached 2D canvas memory.
 */
export function paintClubCrestOnCanvasSlots(opts: PaintClubCrestSlotOptions): 'real' | 'default' {
  const { club, isModActive, ctx, slots, primaryOverride, isDisposed, onUpdated } = opts;
  if (slots.length === 0) return 'default';

  const sources = resolveFanCrestLogoSources(club, isModActive).filter((u) => !failedCrestUrls.has(u));

  // Fast synchronous path FIRST: zero snapshot canvas allocations on cache hit!
  for (let i = 0; i < sources.length; i++) {
    const cachedImg = decodedCrestImageCache.get(sources[i]);
    if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
      try {
        for (let s = 0; s < slots.length; s++) {
          const slot = slots[s];
          drawRealCrestImageOnCanvas(ctx, cachedImg, slot.cx, slot.cy, slot.radius, null);
        }
        return 'real';
      } catch {
        // Fall through to default logo
      }
    }
  }

  // Capture compact per-slot pre-crest patches ONLY when an async real crest load will run
  let slotPatches: Array<CrestSlotPatchSnapshot | null> | null = null;
  if (sources.length > 0 && typeof document !== 'undefined' && typeof window !== 'undefined' && typeof Image !== 'undefined') {
    slotPatches = new Array<CrestSlotPatchSnapshot | null>(slots.length);
    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s];
      try {
        const pad = Math.ceil(slot.radius * 1.18);
        const sx = Math.max(0, Math.floor(slot.cx - pad));
        const sy = Math.max(0, Math.floor(slot.cy - pad));
        const sw = Math.min(ctx.canvas.width - sx, pad * 2);
        const sh = Math.min(ctx.canvas.height - sy, pad * 2);
        if (sw > 0 && sh > 0) {
          const patchCanvas = document.createElement('canvas');
          patchCanvas.width = sw;
          patchCanvas.height = sh;
          const pctx = patchCanvas.getContext('2d');
          if (pctx) {
            pctx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            slotPatches[s] = { canvas: patchCanvas, sx, sy, sw, sh };
          } else {
            patchCanvas.width = 0;
            patchCanvas.height = 0;
            slotPatches[s] = null;
          }
        } else {
          slotPatches[s] = null;
        }
      } catch {
        slotPatches[s] = null;
      }
    }
  }

  // Always paint the exact default club logo synchronously on Frame 0
  for (let s = 0; s < slots.length; s++) {
    const slot = slots[s];
    drawDefaultClubLogoOnCanvas(ctx, club, slot.cx, slot.cy, slot.radius, primaryOverride);
  }

  if (sources.length === 0 || typeof window === 'undefined' || typeof Image === 'undefined') {
    releasePatchSnapshots(slotPatches);
    return 'default';
  }

  // Deduplicated async CORS-safe cascade through candidate real crest URLs
  let idx = 0;
  const tryNext = () => {
    if (isDisposed() || idx >= sources.length) {
      releasePatchSnapshots(slotPatches);
      return;
    }
    const candidate = sources[idx++];
    if (failedCrestUrls.has(candidate)) {
      tryNext();
      return;
    }
    loadSharedCorsCrestImage(candidate, (img) => {
      if (isDisposed()) {
        releasePatchSnapshots(slotPatches);
        return;
      }
      if (!img) {
        tryNext();
        return;
      }
      try {
        for (let s = 0; s < slots.length; s++) {
          const slot = slots[s];
          drawRealCrestImageOnCanvas(
            ctx,
            img,
            slot.cx,
            slot.cy,
            slot.radius,
            slotPatches ? slotPatches[s] : null
          );
        }
        releasePatchSnapshots(slotPatches);
        onUpdated('real');
      } catch {
        failedCrestUrls.add(candidate);
        tryNext();
      }
    });
  };

  tryNext();
  return 'default';
}
