export const LEADERBOARD_SCORING_VERSION = 'calibrated_v2' as const;
export const LEGACY_SCORING_VERSION = 'legacy_v1' as const;
export type LeaderboardScoringVersion =
  | typeof LEADERBOARD_SCORING_VERSION
  | typeof LEGACY_SCORING_VERSION;

/**
 * ISO cutoff date when calibrated_v2 (Road-to-Glory starting-tier multiplier)
 * scoring went live. Entries without an explicit scoringVersion recorded
 * before this timestamp are treated as legacy_v1.
 */
export const CALIBRATED_V2_CUTOFF_ISO = '2026-12-28T00:00:00.000Z';

/**
 * Road-to-Glory multiplier applied to earned top-flight points and major
 * silverware based on the club's original starting tier.
 */
export const ROAD_TO_GLORY_MULTIPLIERS: Record<number, number> = {
  1: 1.00,
  2: 1.15,
  3: 1.30,
  4: 1.45,
  5: 1.65,
  6: 1.85,
  7: 2.05,
  8: 2.25,
  9: 2.45,
  10: 2.65,
  11: 2.85,
};

export function getStartingTierMultiplier(startTier?: number): number {
  const safeTier = Math.max(1, Math.min(11, Math.round(Number(startTier) || 1)));
  return ROAD_TO_GLORY_MULTIPLIERS[safeTier] ?? 1.0;
}

export function formatStartTierBadge(startTier?: number, currentTier?: number): string {
  const start = Math.max(1, Math.min(11, Math.round(Number(startTier) || 1)));
  const current =
    currentTier !== undefined && Number.isFinite(Number(currentTier))
      ? Math.max(1, Math.min(11, Math.round(Number(currentTier))))
      : null;
  if (current !== null && current !== start) {
    return `T${start} → T${current}`;
  }
  return `T${start}`;
}

export function resolveLeaderboardScoringVersion(entry: {
  scoringVersion?: string | null;
  scoring_version?: string | null;
  date?: string | null;
  created_at?: string | null;
}): LeaderboardScoringVersion {
  const explicit = String(entry.scoringVersion || entry.scoring_version || '').trim();
  if (explicit === LEADERBOARD_SCORING_VERSION) return LEADERBOARD_SCORING_VERSION;
  if (explicit === LEGACY_SCORING_VERSION) return LEGACY_SCORING_VERSION;

  const rawDate = entry.date || entry.created_at || '';
  if (rawDate) {
    const parsedMs = Date.parse(rawDate);
    const cutoffMs = Date.parse(CALIBRATED_V2_CUTOFF_ISO);
    if (Number.isFinite(parsedMs) && Number.isFinite(cutoffMs) && parsedMs >= cutoffMs) {
      return LEADERBOARD_SCORING_VERSION;
    }
  }
  return LEGACY_SCORING_VERSION;
}

export interface RoadToGlorySeasonScoreInput {
  seasonLeague: number;
  originalStartLeague: number;
  netPts: number;
  approxPos: number;
  nextTier: number;
  clubCountry?: string;
  trophiesThisYear: {
    cl?: number;
    el?: number;
    ecl?: number;
    cwc?: number;
    bl?: number;
    dfb?: number;
    efl?: number;
    lower?: number;
    reg?: number;
  };
}

export function computeRoadToGlorySeasonScore(input: RoadToGlorySeasonScoreInput): {
  seasonScore: number;
  rtgMultiplier: number;
  leagueMultiplier: number;
} {
  const {
    seasonLeague,
    originalStartLeague,
    netPts,
    approxPos,
    nextTier,
    clubCountry,
    trophiesThisYear,
  } = input;

  const tierMults: Record<number, number> = { 1: 5.0, 2: 4.0, 3: 3.0, 4: 2.0, 5: 1.0 };
  const leagueMultiplier = tierMults[seasonLeague] || 0.5;
  const rtgMultiplier = getStartingTierMultiplier(originalStartLeague);

  let seasonScore = 0;

  // Apply Road-to-Glory multiplier to earned top-flight points and major silverware
  const topFlightMult = seasonLeague === 1 ? rtgMultiplier : 1.0;
  seasonScore += netPts * 10 * leagueMultiplier * topFlightMult;

  const majorSilverwareRaw =
    (trophiesThisYear.cl || 0) * 5000 +
    (trophiesThisYear.el || 0) * 2500 +
    (trophiesThisYear.ecl || 0) * 1500 +
    (trophiesThisYear.cwc || 0) * 2000 +
    (trophiesThisYear.bl || 0) * 3000 +
    (trophiesThisYear.dfb || 0) * 1000 +
    (trophiesThisYear.efl || 0) * 800;

  seasonScore += majorSilverwareRaw * rtgMultiplier;
  seasonScore += (trophiesThisYear.lower || 0) * 500;
  seasonScore += (trophiesThisYear.reg || 0) * 250;

  // Promotion bonuses (Road-to-Glory climbs are deeply rewarded)
  if (nextTier < seasonLeague) {
    const promoTable: Record<number, number> = { 5: 3500, 4: 3000, 3: 2500, 2: 2000 };
    const promoBonus = seasonLeague >= 6 ? 4000 : promoTable[seasonLeague] || 2000;
    seasonScore += promoBonus;
  }

  // Survival Battle Bonus (narrowly avoiding relegation)
  const isSurvivalBattle =
    clubCountry === 'TUR' && seasonLeague === 3
      ? nextTier === seasonLeague && approxPos >= 15 && approxPos <= 16
      : nextTier === seasonLeague && approxPos >= 14 && approxPos <= 16;
  if (isSurvivalBattle) {
    seasonScore += 1500 * leagueMultiplier;
  }

  // Overachiever bonus (top 6 in lower tiers while staying up)
  if (seasonLeague > 2 && approxPos <= 6 && nextTier === seasonLeague) {
    seasonScore += 1000 * leagueMultiplier;
  }

  return {
    seasonScore: Math.round(seasonScore),
    rtgMultiplier,
    leagueMultiplier,
  };
}

/**
 * Targeted profanity / slur filter for leaderboard manager names.
 * Uses word boundaries and targeted evasion patterns to avoid false positives
 * on legitimate football names/cities (e.g. "Scunthorpe", "Arsenal", "Dickson").
 */
const PROFANITY_PATTERNS: RegExp[] = [
  /\bm+o+t+h+e+r+\s*f+u+c+k+(?:e+r+s?|i+n+g?|e+d+|s+)?\b/gi,
  /\bf+\s*[u*@v]+\s*c+\s*k+(?:e+r+s?|i+n+g?|e+d+|s+|y+)?\b/gi,
  /\bc+\s*[u*@v]+\s*n+\s*t+(?:s+|y+|z+)?\b/gi,
  /\bn+\s*[i1!|]+\s*g+\s*g+\s*(?:e+r+s?|a+s?|a+z?|y+)?\b/gi,
  /\bn+\s*[a@4]+\s*g+\s*g+\s*e+\s*r+s?\b/gi,
  /\bf+\s*[a@4]+\s*g+\s*g+\s*[o0]+\s*t+s?\b/gi,
  /\br+\s*e+\s*t+\s*[a@4]+\s*r+\s*d+(?:e+d+|s+)?\b/gi,
  /\bs+\s*h+\s*[i1!|]+\s*t+(?:t+y+|e+r+s?|s+|h+e+a+d+|b+a+g+)?\b/gi,
  /\bb+\s*[i1!|]+\s*t+\s*c+\s*h+(?:e+s+|y+|i+n+g+)?\b/gi,
  /\ba+\s*s+\s*s+\s*h+\s*[o0]+\s*l+\s*e+s?\b/gi,
  /\bd+\s*[i1!|]+\s*c+\s*k+\s*h+\s*e+\s*a+\s*d+s?\b/gi,
  /\bw+\s*h+\s*[o0]+\s*r+\s*e+s?\b/gi,
  /\bs+\s*l+\s*u+\s*t+s?\b/gi,
  /\bn+\s*[a@4]+\s*z+\s*[i1!|]+s?\b/gi,
  /\bh+\s*[i1!|]+\s*t+\s*l+\s*e+\s*r+\b/gi,
  /\bk+\s*[i1!|]+\s*k+\s*e+s?\b/gi,
  /\bsp[i1!|]ck?s?\b/gi,
  /\bch[i1!|]nks?\b/gi,
];

const SEVERE_SLUR_REGEX =
  /\b(?:n+\s*[i1!|]+\s*g+\s*g+|n+\s*[a@4]+\s*g+\s*g+\s*e+\s*r|f+\s*[a@4]+\s*g+\s*g+\s*[o0]+\s*t|k+\s*[i1!|]+\s*k+\s*e|n+\s*[a@4]+\s*z+\s*[i1!|]|h+\s*[i1!|]+\s*t+\s*l+\s*e+\s*r)/i;

export function containsLeaderboardProfanity(raw: string): boolean {
  const value = String(raw || '');
  if (!value.trim()) return false;
  return PROFANITY_PATTERNS.some((rx) => {
    rx.lastIndex = 0;
    return rx.test(value);
  });
}

export function sanitizeLeaderboardManagerName(raw: string, fallback: string = 'Manager'): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

  if (!cleaned) return fallback;

  if (SEVERE_SLUR_REGEX.test(cleaned)) {
    const tokens = cleaned.split(/\s+/);
    if (tokens.length <= 1) return fallback;
  }

  let sanitized = cleaned;
  for (const rx of PROFANITY_PATTERNS) {
    rx.lastIndex = 0;
    sanitized = sanitized.replace(rx, (match) => {
      const compact = match.replace(/\s+/g, '');
      return '*'.repeat(Math.max(3, Math.min(compact.length, 6)));
    });
  }

  const alphaNumRemaining = sanitized.replace(/[^a-zA-Z0-9]/g, '');
  if (!alphaNumRemaining) {
    return fallback;
  }

  return sanitized;
}
