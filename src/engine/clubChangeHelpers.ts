import { Club, StadiumPolicy, TableRow, UniverseMovement } from '../types';

const VALID_STADIUM_POLICIES: ReadonlySet<StadiumPolicy> = new Set([
  'balanced',
  'ultras',
  'commercial',
  'family',
]);

/**
 * Normalizes any persisted or transitional stadiumPolicy string into a valid
 * StadiumPolicy union member, healing legacy invalid values such as 'atmosphere'.
 */
export function sanitizeStadiumPolicy(policy: unknown): StadiumPolicy {
  if (typeof policy === 'string' && VALID_STADIUM_POLICIES.has(policy as StadiumPolicy)) {
    return policy as StadiumPolicy;
  }
  return 'balanced';
}

/**
 * Computes the accurate total years directed for a departing club without double-counting.
 * End-of-season processing already increments `managedClubFacilities[key].yearsDirected`
 * by +1 on every completed season, so departing should never add `yearsAtCurrentClub`
 * on top of an already-incremented counter (and should not fabricate 1 year when leaving
 * at 0 completed seasons).
 */
export function computeNextManagedClubYearsDirected(
  existingYearsDirected: number | undefined,
  yearsAtCurrentClub: number | undefined
): number {
  const existing =
    typeof existingYearsDirected === 'number' && Number.isFinite(existingYearsDirected) && existingYearsDirected > 0
      ? Math.floor(existingYearsDirected)
      : 0;
  const current =
    typeof yearsAtCurrentClub === 'number' && Number.isFinite(yearsAtCurrentClub) && yearsAtCurrentClub > 0
      ? Math.floor(yearsAtCurrentClub)
      : 0;
  return Math.max(existing, current);
}

/**
 * Finds a club in clubsDb prioritizing exact ID match first, then falling back
 * to a country-scoped normalized name match so clubs sharing a name across nations
 * (e.g., Halifax ENG vs Halifax CAN) never collide.
 */
export function findClubInDbSafe(
  clubsDb: Club[],
  target: { id?: number | string | null; name?: string | null; country?: string | null }
): Club | undefined {
  if (!Array.isArray(clubsDb) || clubsDb.length === 0) return undefined;
  if (target.id != null) {
    const byId = clubsDb.find((c) => c.id === target.id || String(c.id) === String(target.id));
    if (byId) return byId;
  }
  const normName = target.name ? target.name.toLowerCase().trim() : '';
  if (!normName) return undefined;
  const targetCountry = target.country ? target.country.toUpperCase().trim() : '';
  if (targetCountry) {
    const byCountryAndName = clubsDb.find(
      (c) =>
        (c.country || 'GER').toUpperCase().trim() === targetCountry &&
        c.name.toLowerCase().trim() === normName
    );
    if (byCountryAndName) return byCountryAndName;
  }
  return clubsDb.find((c) => c.name.toLowerCase().trim() === normName);
}

function mapTier1RankToEuroStatus(
  rank: number,
  country: string
): 'CL' | 'EL' | 'ECL' | null {
  if (!Number.isFinite(rank) || rank < 1) return null;
  const c = (country || 'GER').toUpperCase();
  const isConmebol = ['BRA', 'ARG', 'COL', 'ECU', 'PER', 'BOL', 'PAR', 'CHI', 'URU', 'VEN'].includes(c);
  const isConcacaf = ['USA', 'CAN', 'MEX', 'CRC', 'HON'].includes(c);
  const isAfcOrCaf = ['JPN', 'KOR', 'AUS', 'KSA', 'IDN', 'IND', 'CHN', 'QAT', 'UAE', 'RSA', 'NGA'].includes(c);
  const isTopUefa = ['GER', 'ENG', 'ESP', 'ITA', 'FRA'].includes(c);

  if (isConmebol) {
    return rank <= 4 ? 'CL' : rank <= 8 ? 'EL' : null;
  }
  if (isAfcOrCaf) {
    return rank <= 2 ? 'CL' : rank <= 4 ? 'EL' : rank <= 6 ? 'ECL' : null;
  }
  if (isTopUefa || isConcacaf) {
    return rank <= 4 ? 'CL' : rank <= 6 ? 'EL' : rank === 7 ? 'ECL' : null;
  }
  return rank === 1 ? 'CL' : rank <= 3 ? 'EL' : rank <= 6 ? 'ECL' : null;
}

/**
 * Resolves authentic continental competition eligibility when accepting a new club.
 * - Tier 2+ clubs always start with `null`.
 * - If last season's archived Tier 1 table belongs to the new club's country:
 *   uses the exact archived rank (and returns `null` if absent, e.g. newly promoted).
 * - If switching to a DIFFERENT country (where last season's standings archive was
 *   recorded for the previous country) or before any archive exists:
 *   excludes freshly promoted clubs from `universeMovements` for `prevYear` and
 *   derives the club's authentic Tier 1 standing by OVR rank within its country.
 */
export function resolveEuroStatusForJoinedClub(params: {
  targetTier: number;
  newClub: { id?: number | string; name: string; country?: string; baseOvr?: number };
  year: number;
  clubsDb: Club[];
  seasonStandingsArchive?: Record<number, Record<number, TableRow[]>>;
  universeMovements?: UniverseMovement[];
}): 'CL' | 'EL' | 'ECL' | null {
  const { targetTier, newClub, year, clubsDb, seasonStandingsArchive, universeMovements } = params;
  if (targetTier !== 1) return null;

  const newCountry = (newClub.country || 'GER').toUpperCase();
  const prevYear = (year || 2026) - 1;
  const lastTier1Table = seasonStandingsArchive?.[prevYear]?.[1];

  if (Array.isArray(lastTier1Table) && lastTier1Table.length > 0) {
    // Determine whether this archived Tier 1 table belongs to newCountry
    const sameCountryMatches = lastTier1Table.reduce((acc, row) => {
      const dbClub = findClubInDbSafe(clubsDb, { id: row.id, name: row.name });
      return acc + (dbClub && (dbClub.country || 'GER').toUpperCase() === newCountry ? 1 : 0);
    }, 0);
    const archiveMatchesNewCountry = sameCountryMatches >= Math.min(3, lastTier1Table.length);

    if (archiveMatchesNewCountry) {
      const archivedRow = lastTier1Table.find(
        (r) =>
          (newClub.id != null && (r.id === newClub.id || String(r.id) === String(newClub.id))) ||
          (r.name && newClub.name && r.name.toLowerCase().trim() === newClub.name.toLowerCase().trim())
      );
      if (typeof archivedRow?.pos === 'number' && archivedRow.pos >= 1) {
        return mapTier1RankToEuroStatus(archivedRow.pos, newCountry);
      }
      // Club was not in same-country Tier 1 last year (e.g. freshly promoted) -> no continental slot
      return null;
    }
  }

  // Cross-country move or Year 1 (no same-country archive):
  // If club was just promoted into Tier 1 last season, it has not qualified for continental cups yet.
  const wasJustPromoted = Array.isArray(universeMovements) && universeMovements.some(
    (m) =>
      m.year === prevYear &&
      m.type === 'promotion' &&
      m.toTier === 1 &&
      ((newClub.id != null && (m.clubId === newClub.id || String(m.clubId) === String(newClub.id))) ||
        (m.clubName && m.clubName.toLowerCase().trim() === newClub.name.toLowerCase().trim() &&
          (m.country || 'GER').toUpperCase() === newCountry))
  );
  if (wasJustPromoted) return null;

  // Derive realistic Tier 1 rank among same-country Tier 1 clubs by baseOvr
  const countryTier1 = (clubsDb || [])
    .filter((c) => (c.country || 'GER').toUpperCase() === newCountry && c.tier === 1)
    .sort((a, b) => (b.baseOvr || 0) - (a.baseOvr || 0) || (b.stadium || 0) - (a.stadium || 0));

  const idx = countryTier1.findIndex(
    (c) =>
      (newClub.id != null && (c.id === newClub.id || String(c.id) === String(newClub.id))) ||
      c.name.toLowerCase().trim() === newClub.name.toLowerCase().trim()
  );
  if (idx === -1) return null;

  return mapTier1RankToEuroStatus(idx + 1, newCountry);
}
