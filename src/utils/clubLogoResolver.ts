import { TEAMS } from '../mod-data/teams';
import { REAL_CLUB_ALIASES, simplifyClubName, sanitizeLogoUrl } from '../engine/moddingEngine';
import { normalizeCountryCode } from '../data/gameConstants';

export interface ModLogoEntry {
  id: number;
  name: string;
  country: string;
  logo?: string;
  fallbackLogo?: string;
}

const stripReserveSuffix = (raw: string): string =>
  raw
    .replace(/\s+res\.?$/i, '')
    .replace(/\s+reserve$/i, '')
    .replace(/\s+ii$/i, '')
    .replace(/\s+\(?b\)?$/i, '')
    .replace(/\s+castilla$/i, '')
    .replace(/\s+b$/i, '')
    .replace(/\s+2$/i, '')
    .trim();

const normalizeText = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const entriesShareLogo = (a: ModLogoEntry, b: ModLogoEntry): boolean => {
  if (a.id === b.id) return true;
  if (a.logo && b.logo && a.logo === b.logo) return true;
  return false;
};

// Pre-indexed O(1) lookup tables with strict collision guards so clubs with similar names
// (e.g. PSG vs Paris FC, Eintracht Frankfurt vs FSV Frankfurt, Vitória F.C. vs Vitória S.C.,
// CD Guadalajara ESP vs MEX, Universidad Católica ECU vs CHI) NEVER hijack each other's crests.
const idToModEntry = new Map<number, ModLogoEntry>();
const countryExactMap = new Map<string, ModLogoEntry>();
const exactModLogoMap = new Map<string, ModLogoEntry | null>();
const fuzzyModLogoMap = new Map<string, ModLogoEntry | null>();

const setSafe = (map: Map<string, ModLogoEntry | null>, key: string, entry: ModLogoEntry) => {
  if (!key) return;
  if (!map.has(key)) {
    map.set(key, entry);
    return;
  }
  const existing = map.get(key);
  if (existing === null) return; // already marked ambiguous
  if (existing && !entriesShareLogo(existing, entry)) {
    map.set(key, null); // collision between two distinct clubs — do not guess!
  }
};

// 1. Index all TEAMS directly by their canonical ID and unambiguous names first
for (let i = 0; i < TEAMS.length; i++) {
  const t = TEAMS[i];
  if (!t.name) continue;
  const normCountry = normalizeCountryCode(t.country || 'GER');
  const entry: ModLogoEntry = {
    id: t.id,
    name: t.name,
    country: normCountry,
    logo: t.logo,
    fallbackLogo: t.fallbackLogo
  };

  if (typeof t.id === 'number' && !idToModEntry.has(t.id)) {
    idToModEntry.set(t.id, entry);
  }

  const lower = t.name.toLowerCase().trim();
  const cleanLower = stripReserveSuffix(t.name).toLowerCase().trim();
  const unaccented = normalizeText(t.name);
  const unaccentedClean = normalizeText(stripReserveSuffix(t.name));
  const unaccentedNoDe = unaccented.replace(/\bde\b\s*/g, '').replace(/\s+/g, ' ').trim();
  const simp = simplifyClubName(t.name);
  const simpUnaccented = simplifyClubName(unaccented);

  if (!countryExactMap.has(`${normCountry}:${lower}`)) {
    countryExactMap.set(`${normCountry}:${lower}`, entry);
  }
  if (cleanLower && !countryExactMap.has(`${normCountry}:${cleanLower}`)) {
    countryExactMap.set(`${normCountry}:${cleanLower}`, entry);
  }

  setSafe(exactModLogoMap, lower, entry);
  setSafe(fuzzyModLogoMap, cleanLower, entry);
  setSafe(fuzzyModLogoMap, unaccented, entry);
  setSafe(fuzzyModLogoMap, unaccentedClean, entry);
  setSafe(fuzzyModLogoMap, unaccentedNoDe, entry);
  setSafe(fuzzyModLogoMap, simp, entry);
  setSafe(fuzzyModLogoMap, simpUnaccented, entry);
}

// 2. Map default unmodded / alias names from REAL_CLUB_ALIASES without overwriting TEAMS entries
for (const [alias, clubId] of Object.entries(REAL_CLUB_ALIASES)) {
  const lowerAlias = alias.toLowerCase().trim();
  const cleanAlias = stripReserveSuffix(lowerAlias);
  const entry =
    idToModEntry.get(clubId) ||
    exactModLogoMap.get(lowerAlias) ||
    fuzzyModLogoMap.get(cleanAlias) ||
    undefined;

  if (!entry) continue;
  if (!idToModEntry.has(clubId)) {
    idToModEntry.set(clubId, entry);
  }

  // Only register unambiguous alias keys (never override an existing different club!)
  if (!exactModLogoMap.has(lowerAlias)) {
    exactModLogoMap.set(lowerAlias, entry);
  }
  const unaccAlias = normalizeText(alias);
  if (unaccAlias && !fuzzyModLogoMap.has(unaccAlias)) {
    fuzzyModLogoMap.set(unaccAlias, entry);
  }
  const simpAlias = simplifyClubName(alias);
  if (simpAlias && !fuzzyModLogoMap.has(simpAlias)) {
    fuzzyModLogoMap.set(simpAlias, entry);
  }
}

export const resolveModLogoEntry = (
  id?: number,
  name?: string,
  country?: string
): ModLogoEntry | undefined => {
  const rawName = (name || '').trim();
  const lowerName = rawName.toLowerCase();
  const lowerNoRes = lowerName ? lowerName.replace(/\s+res\.?$/i, '').trim() : '';
  const cleanName = rawName ? stripReserveSuffix(rawName) : '';
  const lowerClean = cleanName.toLowerCase();
  const unaccName = rawName ? normalizeText(rawName) : '';
  const unaccClean = cleanName ? normalizeText(cleanName) : '';
  const simp = rawName ? simplifyClubName(rawName) : '';
  const simpClean = cleanName ? simplifyClubName(cleanName) : '';
  const normCountry = country ? normalizeCountryCode(country) : undefined;

  // 1. Direct canonical ID match from TEAMS (highest precision; handles all 1,584 clubs including mod-only countries)
  if (id != null && idToModEntry.has(id)) {
    const idEntry = idToModEntry.get(id)!;
    if (!rawName) return idEntry;

    const entryLower = idEntry.name.toLowerCase().trim();
    const entryUnacc = normalizeText(idEntry.name);
    const entryCleanLower = stripReserveSuffix(idEntry.name).toLowerCase().trim();

    const matchesIdName =
      lowerName === entryLower ||
      lowerNoRes === entryLower ||
      lowerClean === entryCleanLower ||
      unaccName === entryUnacc ||
      REAL_CLUB_ALIASES[lowerName] === id ||
      REAL_CLUB_ALIASES[lowerNoRes] === id ||
      REAL_CLUB_ALIASES[lowerClean] === id;

    if (matchesIdName) {
      return idEntry;
    }

    // If the supplied name does NOT exact-match a different club, trust the canonical ID
    const otherExact = exactModLogoMap.get(lowerName);
    if (!otherExact || otherExact.id === id) {
      return idEntry;
    }
  }

  // 2. Country-scoped exact name match (prevents cross-country collisions like Guadalajara ESP vs MEX)
  if (normCountry && lowerName) {
    const byCountry =
      countryExactMap.get(`${normCountry}:${lowerName}`) ||
      (lowerNoRes ? countryExactMap.get(`${normCountry}:${lowerNoRes}`) : undefined) ||
      (lowerClean ? countryExactMap.get(`${normCountry}:${lowerClean}`) : undefined);
    if (byCountry) return byCountry;
  }

  // 3. Unambiguous exact name match
  if (lowerName) {
    const exact = exactModLogoMap.get(lowerName);
    if (exact) return exact;
  }
  if (lowerNoRes) {
    const exactNoRes = exactModLogoMap.get(lowerNoRes);
    if (exactNoRes) return exactNoRes;
  }
  if (lowerClean) {
    const exactClean = exactModLogoMap.get(lowerClean);
    if (exactClean) return exactClean;
  }

  // 4. Unambiguous fuzzy/simplified name match (ambiguous collisions return null and are skipped)
  const fuzzy =
    (unaccName ? fuzzyModLogoMap.get(unaccName) : undefined) ||
    (unaccClean ? fuzzyModLogoMap.get(unaccClean) : undefined) ||
    (simp ? fuzzyModLogoMap.get(simp) : undefined) ||
    (simpClean ? fuzzyModLogoMap.get(simpClean) : undefined);

  return fuzzy || undefined;
};

const isCustomUpload = (u: unknown): u is string =>
  typeof u === 'string' && (u.startsWith('data:image/') || u.startsWith('blob:'));

export const buildClubLogoSources = (params: {
  isModActive: boolean;
  id?: number;
  name?: string;
  country?: string;
  logo?: string | string[];
  fallbackLogo?: string;
  cachedDataUrl?: string;
  cachedWorkingUrl?: string;
}): string[] => {
  const { isModActive, id, name, country, logo, fallbackLogo, cachedDataUrl, cachedWorkingUrl } = params;

  // STRICT CHECK: When Real-Name Mod is OFF, NEVER load real crests, mod assets,
  // local /assets/club-crests/, or cached mod URLs. Only manual custom user uploads are allowed.
  if (!isModActive) {
    if (Array.isArray(logo)) {
      return logo.filter(isCustomUpload);
    }
    if (isCustomUpload(logo)) {
      return [logo];
    }
    return [];
  }

  const list: string[] = [];

  const addUrl = (u?: string) => {
    if (!u || typeof u !== 'string') return;
    const clean = sanitizeLogoUrl(u);
    if (!clean) return;
    // Legacy unbundled /assets/logos/ folder does not exist in public/assets/; skip it.
    // Bundled /assets/club-crests/ SVGs are permitted ONLY here (when isModActive === true).
    if (clean.startsWith('/assets/logos/') || clean.startsWith('./assets/logos/')) return;

    if (clean.includes('wikimedia.org') || clean.includes('wikipedia.org')) {
      let fileName = '';
      const langMatch = clean.match(/\/wikipedia\/([a-z]{2,3})\//i);
      const hostLangMatch = clean.match(/https?:\/\/([a-z]{2,3})\.wikipedia\.org/i);
      const wikiLang = (langMatch?.[1] || hostLangMatch?.[1] || '').toLowerCase();
      const wikiDomain =
        wikiLang && wikiLang !== 'commons'
          ? `${wikiLang}.wikipedia.org`
          : 'commons.wikimedia.org';

      if (clean.includes('/wiki/Special:FilePath/')) {
        fileName = clean.split('/wiki/Special:FilePath/')[1]?.split(/[?#]/)[0];
      } else if (clean.includes('/wikipedia/')) {
        const parts = clean.split('/');
        fileName = parts[parts.length - 1]?.split(/[?#]/)[0];
      }
      if (fileName) {
        try {
          const decoded = decodeURIComponent(fileName);
          const pngThumb = `https://${wikiDomain}/wiki/Special:FilePath/${encodeURIComponent(decoded)}?width=240`;
          if (!list.includes(pngThumb)) list.push(pngThumb);
        } catch {
          const pngThumb = `https://${wikiDomain}/wiki/Special:FilePath/${fileName}?width=240`;
          if (!list.includes(pngThumb)) list.push(pngThumb);
        }
      }
    }

    if (!list.includes(clean)) list.push(clean);

    if (clean.includes('upload.wikimedia.org/wikipedia/')) {
      const parts = clean.split('/');
      const fileName = parts[parts.length - 1]?.split(/[?#]/)[0];
      const langMatch = clean.match(/\/wikipedia\/([a-z]{2,3})\//i);
      const wikiLang = (langMatch?.[1] || '').toLowerCase();
      const wikiDomain =
        wikiLang && wikiLang !== 'commons'
          ? `${wikiLang}.wikipedia.org`
          : 'commons.wikimedia.org';
      if (fileName) {
        try {
          const decoded = decodeURIComponent(fileName);
          const filePath = `https://${wikiDomain}/wiki/Special:FilePath/${encodeURIComponent(decoded)}`;
          if (!list.includes(filePath)) list.push(filePath);
        } catch {
          const filePath = `https://${wikiDomain}/wiki/Special:FilePath/${fileName}`;
          if (!list.includes(filePath)) list.push(filePath);
        }
      }
    }
  };

  // 1. Manual user custom image uploads always have top priority
  if (Array.isArray(logo)) {
    logo.filter(isCustomUpload).forEach(addUrl);
  } else if (isCustomUpload(logo)) {
    addUrl(logo);
  }

  // 2. Cached verified URLs (memory data URL / verified URL from current v2 cache)
  if (cachedDataUrl && !list.includes(cachedDataUrl)) {
    list.push(cachedDataUrl);
  }
  if (cachedWorkingUrl && !list.includes(cachedWorkingUrl)) {
    list.push(cachedWorkingUrl);
  }

  // 3. Verified authentic mod crest resolved cleanly by ID / country / unambiguous name
  const modded = resolveModLogoEntry(id, name, country);
  if (modded) {
    if (modded.logo) addUrl(modded.logo);
    if (modded.fallbackLogo) addUrl(modded.fallbackLogo);
  }

  // 4. External HTTP/HTTPS or bundled mod crest URLs passed via props
  if (Array.isArray(logo)) {
    logo.filter((u) => !isCustomUpload(u)).forEach(addUrl);
  } else if (logo && typeof logo === 'string' && !isCustomUpload(logo)) {
    addUrl(logo);
  }
  if (fallbackLogo && typeof fallbackLogo === 'string' && !isCustomUpload(fallbackLogo)) {
    addUrl(fallbackLogo);
  }

  return list.filter(Boolean);
};
