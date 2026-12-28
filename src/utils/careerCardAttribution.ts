import type { GameState, SeasonHistory, SupercupResult } from '../types';

type TrophyHistoryRecord = NonNullable<GameState['trophyHistory']>[number];

export type CareerTrophyBucketKey =
  | 'cl'
  | 'el'
  | 'ecl'
  | 'cwc'
  | 'bl'
  | 'lower'
  | 'dfb'
  | 'efl'
  | 'reg'
  | 'supercup'
  | 'wc';

export interface CareerTrophyClubCounts {
  cl: number;
  el: number;
  ecl: number;
  cwc: number;
  bl: number;
  lower: number;
  dfb: number;
  efl: number;
  reg: number;
  supercup: number;
}

export interface CareerClubStatEntry {
  name: string;
  clubId?: number;
  color: string;
  logo?: string;
  fallbackLogo?: string;
  country?: string;
  seasons: number;
  matches: number;
  wins: number;
  firstYear: number;
  lastYear: number;
  startTier?: number;
  endTier?: number;
  startOvr?: number;
  endOvr?: number;
  totalTrophies: number;
  trophyCounts: CareerTrophyClubCounts;
}

export interface TrophyBucketClubShare {
  name: string;
  country: string;
  clubId?: number;
  count: number;
}

export interface TrophyBucketOrigin {
  total: number;
  primaryCountry: string;
  clubs: TrophyBucketClubShare[];
}

export interface ResolvedClubRef {
  name: string;
  color?: string;
  logo?: string;
  fallbackLogo?: string;
  country?: string;
}

export interface CareerAttributionResult {
  clubStats: Record<string, CareerClubStatEntry>;
  totalTrophyCounts: CareerTrophyClubCounts & { wc: number };
  trophyOrigins: Record<CareerTrophyBucketKey, TrophyBucketOrigin>;
  trophyWinningClubs: CareerClubStatEntry[];
  hasZeroCompletedSeasonsAtCurrentClub: boolean;
  cardHeroClub: {
    id?: number;
    name: string;
    color: string;
    logo?: string;
    fallbackLogo?: string;
    country: string;
    tier: number;
    baseOvr: number;
  };
  departedClubName: string | null;
  tierJourneyLabel: string;
  ovrJourneyLabel: string;
  clubsCount: number;
  verdictClubName: string;
  isMultiClubTrophies: boolean;
}

const CLUB_BUCKETS: ReadonlyArray<Exclude<CareerTrophyBucketKey, 'wc' | 'supercup'>> = [
  'cl',
  'el',
  'ecl',
  'cwc',
  'bl',
  'lower',
  'dfb',
  'efl',
  'reg',
];

const ALL_BUCKETS: ReadonlyArray<CareerTrophyBucketKey> = [
  ...CLUB_BUCKETS,
  'supercup',
  'wc',
];

const emptyClubCounts = (): CareerTrophyClubCounts => ({
  cl: 0,
  el: 0,
  ecl: 0,
  cwc: 0,
  bl: 0,
  lower: 0,
  dfb: 0,
  efl: 0,
  reg: 0,
  supercup: 0,
});

const normName = (v?: string): string => (v || '').toLowerCase().trim();

const isSameClub = (
  a: { clubId?: number; name?: string; country?: string },
  b: { clubId?: number; name?: string; country?: string }
): boolean => {
  if (a.clubId != null && b.clubId != null && String(a.clubId) === String(b.clubId)) {
    return true;
  }
  const na = normName(a.name);
  const nb = normName(b.name);
  if (!na || !nb || na !== nb) return false;
  if (a.country && b.country) {
    return a.country.toUpperCase() === b.country.toUpperCase();
  }
  return true;
};

export function buildCareerTrophyAttribution(params: {
  history: SeasonHistory[];
  supercupHistory?: SupercupResult[];
  trophyHistory?: TrophyHistoryRecord[];
  currentClub: {
    id?: number;
    name: string;
    country?: string;
    tier: number;
    baseOvr: number;
    color?: string;
    logo?: string;
    fallbackLogo?: string;
  };
  resolvedCurrentClub: ResolvedClubRef;
  resolveHistoryClub: (h: {
    clubId?: number;
    clubName?: string;
    country?: string;
    color?: string;
    logo?: string;
    fallbackLogo?: string;
  }) => ResolvedClubRef;
}): CareerAttributionResult {
  const {
    history,
    supercupHistory = [],
    trophyHistory = [],
    currentClub,
    resolvedCurrentClub,
    resolveHistoryClub,
  } = params;

  const fallbackCountry = currentClub.country || 'GER';
  const clubStats: Record<string, CareerClubStatEntry> = {};
  const totalTrophyCounts: CareerTrophyClubCounts & { wc: number } = {
    ...emptyClubCounts(),
    wc: 0,
  };

  const bucketMaps: Record<CareerTrophyBucketKey, Map<string, TrophyBucketClubShare>> = {
    cl: new Map(),
    el: new Map(),
    ecl: new Map(),
    cwc: new Map(),
    bl: new Map(),
    lower: new Map(),
    dfb: new Map(),
    efl: new Map(),
    reg: new Map(),
    supercup: new Map(),
    wc: new Map(),
  };

  const recordBucket = (
    bucket: CareerTrophyBucketKey,
    count: number,
    clubName: string,
    country: string,
    clubId?: number
  ) => {
    if (!count || count <= 0) return;
    const map = bucketMaps[bucket];
    const key = `${clubName}::${country}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += count;
    } else {
      map.set(key, { name: clubName, country, clubId, count });
    }
  };

  const ensureClubEntry = (
    key: string,
    resolved: ResolvedClubRef,
    raw: { clubId?: number; color?: string; country?: string; year?: number; tier?: number; ovr?: number }
  ): CareerClubStatEntry => {
    if (!clubStats[key]) {
      clubStats[key] = {
        name: key,
        clubId: raw.clubId,
        color: resolved.color || raw.color || '#334155',
        logo: resolved.logo,
        fallbackLogo: resolved.fallbackLogo,
        country: raw.country || resolved.country || fallbackCountry,
        seasons: 0,
        matches: 0,
        wins: 0,
        firstYear: raw.year || 0,
        lastYear: raw.year || 0,
        startTier: raw.tier,
        endTier: raw.tier,
        startOvr: raw.ovr,
        endOvr: raw.ovr,
        totalTrophies: 0,
        trophyCounts: emptyClubCounts(),
      };
    }
    return clubStats[key];
  };

  history.forEach((h) => {
    const resolvedClub = resolveHistoryClub(h);
    const resolvedClubName = resolvedClub.name || h.clubName || resolvedCurrentClub.name || 'Club';
    const seasonCountry = h.country || resolvedClub.country || fallbackCountry;

    const club = ensureClubEntry(resolvedClubName, resolvedClub, {
      clubId: h.clubId,
      color: h.color,
      country: seasonCountry,
      year: h.year,
      tier: h.tier,
      ovr: h.ovr,
    });

    club.seasons += 1;
    if (club.clubId == null && h.clubId != null) club.clubId = h.clubId;
    if (typeof h.year === 'number' && h.year > 0) {
      if (!club.firstYear || h.year < club.firstYear) {
        club.firstYear = h.year;
        club.startTier = h.tier;
        club.startOvr = h.ovr;
      }
      if (!club.lastYear || h.year >= club.lastYear) {
        club.lastYear = h.year;
        club.endTier = h.tier;
        club.endOvr = h.ovr;
      }
    }
    if (!club.country && seasonCountry) club.country = seasonCountry;

    if (!h.bankrupt) {
      club.matches += 34;
      club.wins += h.wins || 0;
    }

    if (h.trophiesThisYear) {
      for (const bucket of CLUB_BUCKETS) {
        const val = Number(h.trophiesThisYear[bucket]) || 0;
        if (val > 0) {
          totalTrophyCounts[bucket] += val;
          club.trophyCounts[bucket] += val;
          club.totalTrophies += val;
          recordBucket(bucket, val, resolvedClubName, seasonCountry, h.clubId);
        }
      }
      const wcVal = Number(h.trophiesThisYear.wc) || 0;
      if (wcVal > 0) {
        totalTrophyCounts.wc += wcVal;
        recordBucket('wc', wcVal, resolvedClubName, seasonCountry, h.clubId);
      }
    }
  });

  // Attribute Supercup wins cleanly to the club that actually won them.
  // Never blindly assign a pre-season Supercup win to a newly joined 0-season club.
  supercupHistory.forEach((sc) => {
    if (!sc || !sc.won) return;
    totalTrophyCounts.supercup += 1;

    const matchedTrophy = trophyHistory.find(
      (th) => th.year === sc.year && th.name === sc.cupName
    );
    const histForYear =
      history.find((h) => h.year === sc.year) ||
      history.find((h) => h.year === sc.year - 1);

    const hasExplicitClub = Boolean(sc.clubName || sc.clubId != null || matchedTrophy?.clubName);
    const rawClubName =
      sc.clubName ||
      matchedTrophy?.clubName ||
      histForYear?.clubName ||
      (history.length === 0 ? currentClub.name : undefined);
    const rawClubId = sc.clubId ?? histForYear?.clubId ?? (history.length === 0 ? currentClub.id : undefined);

    if (!rawClubName) return;

    // Prefer the matching history entry's country when this Supercup belongs to a past club.
    const matchingHistory = history.find((h) =>
      isSameClub(
        { clubId: rawClubId, name: rawClubName },
        { clubId: h.clubId, name: h.clubName }
      )
    );
    const prelimResolvedSc = resolveHistoryClub({
      clubId: rawClubId,
      clubName: rawClubName,
      country: matchingHistory?.country || histForYear?.country,
      color: matchingHistory?.color,
      logo: matchingHistory?.logo || matchedTrophy?.logo,
    });
    const scCountry =
      matchingHistory?.country ||
      histForYear?.country ||
      prelimResolvedSc.country ||
      fallbackCountry;

    const resolvedScClub = prelimResolvedSc;
    const key = resolvedScClub.name || rawClubName;

    if (clubStats[key]) {
      clubStats[key].trophyCounts.supercup += 1;
      clubStats[key].totalTrophies += 1;
      recordBucket('supercup', 1, key, clubStats[key].country || scCountry, clubStats[key].clubId ?? rawClubId);
    } else if (hasExplicitClub) {
      // e.g., won Supercup at Club A before switching clubs & resigning before season end
      const created = ensureClubEntry(key, resolvedScClub, {
        clubId: rawClubId,
        country: scCountry,
        year: sc.year,
      });
      created.trophyCounts.supercup += 1;
      created.totalTrophies += 1;
      recordBucket('supercup', 1, key, created.country || scCountry, rawClubId);
    }
  });

  const trophyOrigins = {} as Record<CareerTrophyBucketKey, TrophyBucketOrigin>;
  ALL_BUCKETS.forEach((bucket) => {
    const shares = Array.from(bucketMaps[bucket].values()).sort((a, b) => b.count - a.count);
    const total = shares.reduce((sum, s) => sum + s.count, 0);
    const primaryCountry = shares[0]?.country || fallbackCountry;
    trophyOrigins[bucket] = { total, primaryCountry, clubs: shares };
  });

  const allClubEntries = Object.values(clubStats);
  const completedClubEntries = allClubEntries.filter((c) => c.seasons > 0);
  const trophyWinningClubs = [...allClubEntries]
    .filter((c) => c.totalTrophies > 0)
    .sort((a, b) => b.totalTrophies - a.totalTrophies || b.seasons - a.seasons || b.wins - a.wins);

  const hasZeroCompletedSeasonsAtCurrentClub =
    history.length > 0 &&
    !completedClubEntries.some((c) =>
      isSameClub(
        { clubId: c.clubId, name: c.name, country: c.country },
        { clubId: currentClub.id, name: resolvedCurrentClub.name, country: currentClub.country }
      )
    ) &&
    !completedClubEntries.some((c) =>
      isSameClub(
        { clubId: c.clubId, name: c.name, country: c.country },
        { clubId: currentClub.id, name: currentClub.name, country: currentClub.country }
      )
    );

  // Choose the club with the strongest actual legacy (most trophies, then seasons, then wins).
  const sortedLegacyClubs = [...allClubEntries].sort(
    (a, b) =>
      b.totalTrophies - a.totalTrophies ||
      b.seasons - a.seasons ||
      b.wins - a.wins ||
      b.lastYear - a.lastYear
  );
  const primaryLegacyClub = sortedLegacyClubs[0];

  const anchorToLegacyClub = Boolean(hasZeroCompletedSeasonsAtCurrentClub && primaryLegacyClub);

  const cardHeroClub = anchorToLegacyClub && primaryLegacyClub
    ? {
        id: primaryLegacyClub.clubId,
        name: primaryLegacyClub.name,
        color: primaryLegacyClub.color,
        logo: primaryLegacyClub.logo,
        fallbackLogo: primaryLegacyClub.fallbackLogo,
        country: primaryLegacyClub.country || fallbackCountry,
        tier: primaryLegacyClub.endTier ?? primaryLegacyClub.startTier ?? currentClub.tier,
        baseOvr: primaryLegacyClub.endOvr ?? primaryLegacyClub.startOvr ?? currentClub.baseOvr,
      }
    : {
        id: currentClub.id,
        name: resolvedCurrentClub.name || currentClub.name,
        color: resolvedCurrentClub.color || currentClub.color || '#334155',
        logo: resolvedCurrentClub.logo || currentClub.logo,
        fallbackLogo: resolvedCurrentClub.fallbackLogo || currentClub.fallbackLogo,
        country: fallbackCountry,
        tier: currentClub.tier,
        baseOvr: currentClub.baseOvr,
      };

  const departedClubName = anchorToLegacyClub
    ? (resolvedCurrentClub.name || currentClub.name)
    : null;

  // Keep journey badges strictly honest when resigning mid-career after a club change.
  const firstHist = history[0];
  const lastHist = history[history.length - 1];
  const startTier = firstHist?.tier || cardHeroClub.tier;
  const endTier = anchorToLegacyClub
    ? (lastHist?.tier || cardHeroClub.tier)
    : currentClub.tier;
  const tierJourneyLabel =
    startTier !== endTier ? `Tier ${startTier} → Tier ${endTier}` : `Tier ${endTier}`;

  const startOvr = anchorToLegacyClub
    ? (primaryLegacyClub?.startOvr ?? firstHist?.ovr)
    : firstHist?.ovr;
  const endOvr = anchorToLegacyClub
    ? (primaryLegacyClub?.endOvr ?? lastHist?.ovr ?? cardHeroClub.baseOvr)
    : currentClub.baseOvr;
  const ovrJourneyLabel =
    typeof startOvr === 'number' && startOvr !== endOvr
      ? `${startOvr} → ${endOvr} OVR`
      : `${endOvr} OVR`;

  const clubsCount = Math.max(1, allClubEntries.length);
  const verdictClubName =
    trophyWinningClubs.length > 0 && hasZeroCompletedSeasonsAtCurrentClub
      ? trophyWinningClubs[0].name
      : cardHeroClub.name;

  return {
    clubStats,
    totalTrophyCounts,
    trophyOrigins,
    trophyWinningClubs,
    hasZeroCompletedSeasonsAtCurrentClub,
    cardHeroClub,
    departedClubName,
    tierJourneyLabel,
    ovrJourneyLabel,
    clubsCount,
    verdictClubName,
    isMultiClubTrophies: trophyWinningClubs.length > 1,
  };
}

export function formatTrophyOriginTooltip(
  baseTitle: string,
  origin?: TrophyBucketOrigin
): string {
  if (!origin || origin.clubs.length === 0) return baseTitle;
  const breakdown = origin.clubs
    .map((c) => (c.count > 1 ? `${c.name} (×${c.count})` : c.name))
    .join(', ');
  return `${baseTitle} — ${breakdown}`;
}
