import type { Club, GameState } from '../types';
import { isReserveClub } from '../data/gameConstants';
import {
  computeRivalryStory,
  isFixtureAgainstRival,
  matchIconicDerbyBetweenClubs,
  resolveDerbyName,
} from './rivalryEngine';

export type StakesTone = 'derby' | 'title' | 'promotion' | 'relegation' | 'opener' | 'finale' | 'neutral';

export type MatchFormResult = 'W' | 'D' | 'L';

export interface StandingsRowLike {
  id: number;
  name: string;
  pts: number;
  isUser?: boolean;
}

export interface ScheduleOutcomeLike {
  matchday?: number;
  isHome?: boolean;
  opponentId?: number;
  opponentName?: string;
  opponentOvr?: number;
  userGoals?: number;
  oppGoals?: number;
  result?: string;
  isDerby?: boolean;
  derbyName?: string;
}

export interface PreMatchPreview {
  stakesLabel: string;
  stakesTone: StakesTone;
  isDerby: boolean;
  derbyName: string | null;
  streakText: string | null;
  userRank: number | null;
  oppRank: number | null;
  rankGapText: string | null;
  pointsGapText: string | null;
  userForm: MatchFormResult[];
  venueTag: 'Home' | 'Away';
  matchdayNumber: number;
  totalMatchdays: number;
}

export interface MatchMomentumSnapshot {
  /** Signed momentum balance: -100 (opponent dominance) .. +100 (user dominance) */
  balance: number;
  /** User visual share percentage (8..92) */
  homePct: number;
  /** Opponent visual share percentage (8..92) */
  awayPct: number;
  /** Short editorial status text */
  label: string;
  /** True during dramatic swings, late pushes, or dominant spells */
  isHotSpell: boolean;
  favorsUser: boolean;
}

function normalizeFormToken(row: ScheduleOutcomeLike): MatchFormResult | null {
  if (typeof row.userGoals === 'number' && typeof row.oppGoals === 'number') {
    if (row.userGoals > row.oppGoals) return 'W';
    if (row.userGoals < row.oppGoals) return 'L';
    return 'D';
  }
  const res = (row.result || '').toUpperCase();
  if (res === 'W' || res === 'WIN') return 'W';
  if (res === 'L' || res === 'LOSS') return 'L';
  if (res === 'D' || res === 'DRAW') return 'D';
  return null;
}

/**
 * Extracts the club's most recent completed form tokens (oldest -> newest, up to `maxCount`).
 */
export function extractRecentForm(
  schedule: ScheduleOutcomeLike[],
  playedMatchdays: number,
  maxCount = 5
): MatchFormResult[] {
  const limit = Math.max(0, Math.min(playedMatchdays, schedule.length));
  const results: MatchFormResult[] = [];
  for (let i = limit - 1; i >= 0 && results.length < maxCount; i--) {
    const token = normalizeFormToken(schedule[i]);
    if (token) results.push(token);
  }
  return results.reverse();
}

/**
 * Computes a compact, tier- and country-safe Pre-Match Stakes & Derby summary
 * for the next upcoming (or currently live) fixture. Strictly guards against
 * reserve/B-team clubs or cross-country fixtures inheriting iconic senior derbies.
 */
export function computePreMatchPreview(params: {
  club: Pick<Club, 'id' | 'name' | 'country' | 'tier' | 'baseOvr' | 'ovr'>;
  opponent?: Pick<Club, 'id' | 'name' | 'country' | 'tier' | 'baseOvr' | 'ovr'> | null;
  currentRival?: GameState['currentRival'] | null;
  year: number;
  standings: StandingsRowLike[];
  schedule: ScheduleOutcomeLike[];
  playedMatchdays: number;
  totalMatchdays: number;
  currentOutcome?: ScheduleOutcomeLike | null;
}): PreMatchPreview {
  const {
    club,
    opponent,
    currentRival,
    year,
    standings,
    schedule,
    playedMatchdays,
    totalMatchdays,
    currentOutcome,
  } = params;

  const teamCount = standings.length;
  const userIdx = standings.findIndex((r) => r.isUser);
  const oppIdx = opponent
    ? standings.findIndex((r) => r.id === opponent.id)
    : -1;
  const userRank = userIdx >= 0 ? userIdx + 1 : null;
  const oppRank = oppIdx >= 0 ? oppIdx + 1 : null;
  const userPts = userIdx >= 0 ? standings[userIdx].pts : null;
  const oppPts = oppIdx >= 0 ? standings[oppIdx].pts : null;

  const matchdayNumber = Math.max(
    1,
    Math.min(
      Math.max(1, totalMatchdays),
      currentOutcome?.matchday || (playedMatchdays < totalMatchdays ? playedMatchdays + 1 : totalMatchdays)
    )
  );
  const venueTag: 'Home' | 'Away' = currentOutcome?.isHome === false ? 'Away' : 'Home';
  const userForm = extractRecentForm(schedule, playedMatchdays, 5);

  // Strict derby guard: never assign iconic derbies across countries or involving reserve/B teams
  const clubIsReserve = isReserveClub(club.name);
  const oppIsReserve = opponent ? isReserveClub(opponent.name) : false;
  const sameCountry = !opponent?.country || !club.country || opponent.country === club.country;
  const fixtureTarget = currentOutcome || (opponent ? { opponentId: opponent.id, opponentName: opponent.name } : null);

  let isDerby = false;
  let derbyName: string | null = null;
  let streakText: string | null = null;

  if (!clubIsReserve && !oppIsReserve && sameCountry && fixtureTarget) {
    const againstTrackedRival = Boolean(
      currentRival && isFixtureAgainstRival(fixtureTarget, currentRival)
    );
    const iconicMatch =
      opponent && club.country
        ? matchIconicDerbyBetweenClubs(club.name, opponent.name, club.country)
        : null;

    if (againstTrackedRival || Boolean(currentOutcome?.isDerby) || Boolean(iconicMatch)) {
      isDerby = true;
      if (againstTrackedRival && currentRival) {
        const story = computeRivalryStory(currentRival, club.name, club.country, year);
        derbyName = currentOutcome?.derbyName || story.derbyName;
        streakText = story.totalMatches > 0 ? story.streakText : null;
      } else {
        derbyName =
          currentOutcome?.derbyName ||
          iconicMatch?.derbyName ||
          resolveDerbyName(club.name, opponent?.name, club.country);
      }
    }
  }

  // Compute rank and points context (suppress arbitrary table positions before MD 1 is played)
  let rankGapText: string | null = null;
  let pointsGapText: string | null = null;
  if (playedMatchdays > 0) {
    if (userRank !== null && oppRank !== null) {
      rankGapText = `#${userRank} vs #${oppRank}`;
    } else if (userRank !== null) {
      rankGapText = `#${userRank}`;
    }
  }
  if (playedMatchdays > 0 && userPts !== null && oppPts !== null) {
    const diff = userPts - oppPts;
    if (diff === 0) pointsGapText = 'Level on pts';
    else if (diff > 0) pointsGapText = `+${diff} pts ahead`;
    else pointsGapText = `${Math.abs(diff)} pts behind`;
  }

  // Classify stakes label (compact, concise, browser-translate safe)
  const remaining = Math.max(0, totalMatchdays - playedMatchdays);
  const lateSeason = totalMatchdays > 0 && playedMatchdays >= Math.floor(totalMatchdays * 0.5);
  const promotionCutoff = club.tier >= 2 ? 4 : 4;
  const relegationCutoff = teamCount >= 12 ? teamCount - 3 : Math.max(2, teamCount - 2);
  const ptsDiff = userPts !== null && oppPts !== null ? Math.abs(userPts - oppPts) : 99;

  let stakesLabel = 'League Fixture';
  let stakesTone: StakesTone = 'neutral';

  if (isDerby) {
    stakesLabel = derbyName || 'Derby Day';
    stakesTone = 'derby';
  } else if (playedMatchdays === 0) {
    stakesLabel = 'Season Opener';
    stakesTone = 'opener';
  } else if (remaining <= 1 && playedMatchdays >= totalMatchdays - 1) {
    stakesLabel = 'Final Day';
    stakesTone = 'finale';
  } else if (
    lateSeason &&
    userRank !== null &&
    oppRank !== null &&
    userRank <= 3 &&
    oppRank <= 3 &&
    ptsDiff <= 6
  ) {
    stakesLabel = club.tier === 1 ? 'Title 6-Pointer' : 'Promotion 6-Pointer';
    stakesTone = club.tier === 1 ? 'title' : 'promotion';
  } else if (
    lateSeason &&
    userRank !== null &&
    oppRank !== null &&
    userRank >= relegationCutoff &&
    oppRank >= relegationCutoff &&
    ptsDiff <= 6
  ) {
    stakesLabel = 'Relegation Fight';
    stakesTone = 'relegation';
  } else if (
    lateSeason &&
    club.tier >= 2 &&
    userRank !== null &&
    oppRank !== null &&
    userRank <= promotionCutoff + 1 &&
    oppRank <= promotionCutoff + 1
  ) {
    stakesLabel = 'Promotion Clash';
    stakesTone = 'promotion';
  } else if (
    club.tier === 1 &&
    userRank !== null &&
    oppRank !== null &&
    userRank <= 4 &&
    oppRank <= 4
  ) {
    stakesLabel = 'Top-4 Clash';
    stakesTone = 'title';
  } else if (
    playedMatchdays >= totalMatchdays * 0.35 &&
    userRank !== null &&
    userRank >= relegationCutoff
  ) {
    stakesLabel = 'Survival Push';
    stakesTone = 'relegation';
  } else if (
    playedMatchdays >= totalMatchdays * 0.35 &&
    oppRank !== null &&
    oppRank <= 2
  ) {
    stakesLabel = 'Giant-Killing Shot';
    stakesTone = 'title';
  }

  return {
    stakesLabel,
    stakesTone,
    isDerby,
    derbyName,
    streakText,
    userRank,
    oppRank,
    rankGapText,
    pointsGapText,
    userForm,
    venueTag,
    matchdayNumber,
    totalMatchdays,
  };
}

/**
 * Computes a deterministic live momentum readout during inline match simulation
 * (synchronized with `currentOutcome`, `subTick`, venue, derby heat, OVR gap, and tactic).
 */
export function computeMatchMomentum(params: {
  outcome?: ScheduleOutcomeLike | null;
  subTick: number;
  userOvr: number;
  opponentOvr?: number;
  isDerby?: boolean;
  tactic?: string;
}): MatchMomentumSnapshot {
  const { outcome, subTick, userOvr, opponentOvr, isDerby = false, tactic = '' } = params;
  const clampedTick = Math.max(0, Math.min(3, Math.round(subTick || 0)));

  const oppOvr =
    typeof opponentOvr === 'number' && opponentOvr > 0
      ? opponentOvr
      : typeof outcome?.opponentOvr === 'number' && outcome.opponentOvr > 0
      ? outcome.opponentOvr
      : userOvr;

  const isHome = outcome?.isHome !== false;
  const goalDiff =
    typeof outcome?.userGoals === 'number' && typeof outcome?.oppGoals === 'number'
      ? outcome.userGoals - outcome.oppGoals
      : 0;

  // Base tactical lean (gentle swing, never extreme without score/OVR backing)
  const tacLower = tactic.toLowerCase();
  const tacticLean =
    tacLower.includes('gegen') || tacLower.includes('attack') || tacLower.includes('total')
      ? 6
      : tacLower.includes('park') || tacLower.includes('counter')
      ? -3
      : 0;

  // Deterministic wave per matchday & tick so momentum feels alive and shifts smoothly
  const mdSeed = (outcome?.matchday || 1) * 1.7 + (outcome?.opponentId || 7) * 0.31;
  const waveAmp = isDerby ? 18 : 13;
  const wave = Math.sin(mdSeed + clampedTick * 1.55) * waveAmp;

  const ovrComponent = Math.max(-24, Math.min(24, (userOvr - oppOvr) * 2.1));
  const venueComponent = isHome ? 9 : -7;
  // Score influence ramps up slightly as the match progresses
  const scoreWeight = clampedTick === 0 ? 6 : clampedTick === 1 ? 14 : clampedTick === 2 ? 20 : 24;
  const scoreComponent = Math.max(-52, Math.min(52, goalDiff * scoreWeight));

  const rawBalance = ovrComponent + venueComponent + tacticLean + scoreComponent + wave;
  const balance = Math.max(-92, Math.min(92, Math.round(rawBalance)));

  const homePct = Math.max(10, Math.min(90, Math.round(50 + balance * 0.42)));
  const awayPct = 100 - homePct;
  const favorsUser = balance >= 0;

  let label = 'Even Battle';
  let isHotSpell = false;

  if (clampedTick >= 3) {
    if (goalDiff >= 2) {
      label = 'Commanding Finish';
      isHotSpell = true;
    } else if (goalDiff === 1) {
      label = 'Seeing It Out';
    } else if (goalDiff === 0) {
      label = isDerby ? 'Derby Stalemate' : 'Honours Even';
    } else if (goalDiff === -1) {
      label = 'Late Charge';
      isHotSpell = true;
    } else {
      label = 'Overrun Late';
    }
  } else if (balance >= 42) {
    label = 'Dominant Spell';
    isHotSpell = true;
  } else if (balance >= 20) {
    label = 'On Top';
  } else if (balance >= 6) {
    label = 'Slight Edge';
  } else if (balance <= -42) {
    label = 'Under Siege';
    isHotSpell = true;
  } else if (balance <= -20) {
    label = 'Pinned Back';
  } else if (balance <= -6) {
    label = 'Chasing Play';
  } else {
    label = isDerby ? 'Heated Midfield' : 'Even Battle';
  }

  return {
    balance,
    homePct,
    awayPct,
    label,
    isHotSpell,
    favorsUser,
  };
}
