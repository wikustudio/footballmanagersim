/**
 * Pure Season Wrap-Up & Reset Lifecycle Guard Engine.
 *
 * Guarantees that:
 * 1. Every completed season presents its Season Wrap-Up modal (`SeasonFinishModal`)
 *    before the next season can be simulated.
 * 2. Attempting to trigger a new simulation while a Season Wrap-Up is pending
 *    never starts the next season over it; instead, it re-surfaces the wrap-up.
 * 3. Even if an unexpected error occurs during 2nd-half resolution (including Season 1
 *    when `history` is empty), a valid fallback wrap-up payload is synthesized so the
 *    user still gets the Season Wrap-Up & clean season reset.
 * 4. Closing the Season Wrap-Up executes an idempotent, complete season reset.
 */

import type { GameState, SeasonHistory } from '../types';

export interface SeasonSimGateInput {
  hasGameState: boolean;
  isSimulating: boolean;
  isCareerOver?: boolean;
  seasonFinishData?: any | null;
  pendingSeasonFinishData?: any | null;
}

export interface SeasonSimGateResult {
  allowed: boolean;
  reason?: 'no_state' | 'already_simulating' | 'career_over' | 'pending_season_wrapup';
  shouldSurfaceWrapup: boolean;
  wrapupPayload: any | null;
}

/**
 * Evaluates whether a new half-season simulation is allowed to start.
 * If a completed season's wrap-up has not yet been acknowledged and closed,
 * blocks simulation and instructs the caller to surface the Season Wrap-Up modal.
 */
export function evaluateSeasonSimulationGate(input: SeasonSimGateInput): SeasonSimGateResult {
  if (!input.hasGameState) {
    return { allowed: false, reason: 'no_state', shouldSurfaceWrapup: false, wrapupPayload: null };
  }
  if (input.isSimulating) {
    return { allowed: false, reason: 'already_simulating', shouldSurfaceWrapup: false, wrapupPayload: null };
  }
  if (input.isCareerOver) {
    return { allowed: false, reason: 'career_over', shouldSurfaceWrapup: false, wrapupPayload: null };
  }
  const activeWrapup = input.seasonFinishData || input.pendingSeasonFinishData || null;
  if (activeWrapup) {
    return {
      allowed: false,
      reason: 'pending_season_wrapup',
      shouldSurfaceWrapup: true,
      wrapupPayload: activeWrapup,
    };
  }
  return { allowed: true, shouldSurfaceWrapup: false, wrapupPayload: null };
}

export interface FallbackSeasonFinishOptions {
  completedHistorySnap?: SeasonHistory[] | null;
  completedSeasonYearSnap?: number | null;
}

/**
 * Builds a complete, render-safe SeasonFinishModal payload during error recovery.
 * Always returns a non-null payload even on Season 1 when `history` is empty.
 */
export function buildFallbackSeasonFinishPayload(
  prev: GameState,
  opts: FallbackSeasonFinishOptions = {}
): Record<string, any> {
  if (prev.pendingSeasonFinishData && typeof prev.pendingSeasonFinishData === 'object') {
    return prev.pendingSeasonFinishData;
  }

  const fallbackHist =
    (opts.completedHistorySnap && opts.completedHistorySnap.length > 0
      ? opts.completedHistorySnap
      : prev.history) || [];
  const latestSeasonEntry =
    fallbackHist.length > 0 ? fallbackHist[fallbackHist.length - 1] : null;
  const completedYear =
    opts.completedSeasonYearSnap != null
      ? opts.completedSeasonYearSnap
      : latestSeasonEntry?.year && latestSeasonEntry.year >= (prev.year || 2026)
      ? latestSeasonEntry.year
      : prev.year || 2026;

  // Only reuse latestSeasonEntry stats when that entry actually corresponds to the completed season
  const matchesCompletedSeason = Boolean(
    latestSeasonEntry &&
      typeof latestSeasonEntry.year === 'number' &&
      latestSeasonEntry.year === completedYear
  );

  const pending = prev.pendingSeasonState as any;
  const fallbackTier = matchesCompletedSeason
    ? latestSeasonEntry!.tier || prev.club.tier || 1
    : prev.club.tier || 1;
  const fallbackWins = matchesCompletedSeason
    ? latestSeasonEntry!.wins || 0
    : typeof pending?.wins === 'number'
    ? pending.wins
    : 12;
  const fallbackDraws = matchesCompletedSeason
    ? latestSeasonEntry!.draws || 0
    : typeof pending?.draws === 'number'
    ? pending.draws
    : 10;
  const fallbackLosses = matchesCompletedSeason
    ? latestSeasonEntry!.losses || 0
    : typeof pending?.losses === 'number'
    ? pending.losses
    : 12;
  const fallbackPts = matchesCompletedSeason
    ? latestSeasonEntry!.pts || 0
    : typeof pending?.pts === 'number'
    ? pending.pts
    : fallbackWins * 3 + fallbackDraws;
  const fallbackPos = matchesCompletedSeason
    ? latestSeasonEntry!.pos || 10
    : typeof pending?.pos === 'number'
    ? pending.pos
    : 10;
  const fallbackGf = matchesCompletedSeason
    ? latestSeasonEntry!.gf || 0
    : typeof pending?.gf === 'number'
    ? pending.gf
    : 42;
  const fallbackGa = matchesCompletedSeason
    ? latestSeasonEntry!.ga || 0
    : typeof pending?.ga === 'number'
    ? pending.ga
    : 42;
  const histAny = latestSeasonEntry as any;
  const fallbackRevenue = matchesCompletedSeason ? Number(histAny?.revenue) || 0 : 0;
  const fallbackWages = matchesCompletedSeason ? Number(histAny?.wages) || 0 : 0;

  return {
    year: completedYear,
    clubName: (matchesCompletedSeason && latestSeasonEntry?.clubName) || prev.club.name,
    clubColor: prev.club.color,
    clubLogo: prev.club.logo,
    tier: fallbackTier,
    nextLeague: prev.club.tier || fallbackTier,
    nextTier: prev.club.tier || fallbackTier,
    pos: fallbackPos,
    wins: fallbackWins,
    draws: fallbackDraws,
    losses: fallbackLosses,
    pts: fallbackPts,
    gf: fallbackGf,
    ga: fallbackGa,
    revenue: fallbackRevenue,
    wages: fallbackWages,
    netProfit: fallbackRevenue - fallbackWages,
    endBudget: prev.budget,
    trophiesThisYear: (matchesCompletedSeason && histAny?.trophiesThisYear) || {},
    euroNextSeason: prev.euroStatus || null,
    euroThisSeason: prev.euroStatus || null,
    newBaseOvr: prev.club.baseOvr,
    startOvr: prev.lastOvr ?? prev.club.baseOvr,
    seasonStartOvr: prev.lastOvr ?? prev.club.baseOvr,
    totalSkillPoints: prev.skillPoints || 0,
    recoveredFromError: true,
  };
}

export interface WorldCupWrapupRecap {
  year: number;
  teamName: string;
  wonTrophy: boolean;
  bestFinish: string;
  finalScore?: string;
  runnerUp?: string;
  tournamentWinner?: string;
}

/**
 * Builds the enriched post-World Cup Season Wrap-Up payload shown immediately after
 * completing an international World Cup campaign so the player never loses or misses
 * their season recap and sees any World Cup trophy reflected in the summary card.
 */
export function buildPostWorldCupSeasonWrapup(
  basePayload: Record<string, any> | null | undefined,
  stateAfterWc: GameState,
  wc: WorldCupWrapupRecap
): Record<string, any> {
  const safeBase =
    basePayload && typeof basePayload === 'object'
      ? { ...basePayload }
      : buildFallbackSeasonFinishPayload(stateAfterWc, {
          completedSeasonYearSnap: wc.year,
        });

  const mergedTrophies = {
    ...(safeBase.trophiesThisYear || {}),
    ...(wc.wonTrophy ? { wc: 1 } : {}),
  };

  return {
    ...safeBase,
    year: typeof safeBase.year === 'number' ? safeBase.year : wc.year,
    trophiesThisYear: mergedTrophies,
    endBudget: stateAfterWc.budget,
    totalSkillPoints: stateAfterWc.skillPoints ?? safeBase.totalSkillPoints ?? 0,
    isPostWorldCupRecap: true,
    worldCupRecap: wc,
  };
}

/**
 * Executes the clean, idempotent season reset when the user closes the Season Wrap-Up modal.
 * Clears all transient season-phase artifacts and guarantees monotonic season year/count progression.
 */
export function applySeasonWrapupResetState(
  prev: GameState,
  seasonFinishData?: { year?: number } | null
): GameState {
  const historyArr = Array.isArray(prev.history) ? prev.history : [];
  const maxHistYr = historyArr.reduce(
    (m, h) => (typeof h?.year === 'number' && Number.isFinite(h.year) ? Math.max(m, h.year) : m),
    0
  );
  const completedYr =
    typeof seasonFinishData?.year === 'number' && Number.isFinite(seasonFinishData.year)
      ? seasonFinishData.year
      : 0;
  const safeStartYr = prev.startYear || completedYr || prev.year || 2026;
  const nextYr = Math.max(
    prev.year,
    completedYr > 0 ? completedYr + 1 : 0,
    maxHistYr > 0 ? maxHistYr + 1 : 0,
    safeStartYr + historyArr.length
  );
  const nextSeasonCount = Math.max(
    prev.seasonCount || 1,
    historyArr.length + 1,
    nextYr - safeStartYr + 1
  );

  return {
    ...prev,
    year: nextYr,
    seasonCount: nextSeasonCount,
    seasonPhase: 'start',
    pendingSeasonFinishData: null,
    pendingSeasonState: null,
    midSeasonPts: undefined,
    midSeasonResignedCoach: undefined,
    cupProgress: {},
    isNewSeasonRender: true,
    regTransfersThisSeason: 0,
    keyTransfersThisSeason: 0,
    winterTransfers: 0,
    winterKeyTransfers: 0,
    winterCampDone: false,
  };
}

export const WRAPUP_CLICK_GRACE_MS = 450;
export const WRAPUP_ENTER_GRACE_MS = 1200;

export interface WrapupDismissCheckInput {
  source: 'click' | 'enter';
  elapsedMs: number;
  isDownloading: boolean;
  hasAlreadyClosed: boolean;
}

/**
 * Prevents accidental bleed-through double-taps or stray Enter presses from a preceding
 * modal (e.g. TrophyModal "Continue to Season Summary" or Skip) from instantly dismissing
 * SeasonFinishModal on the first frames after mount.
 */
export function shouldAllowWrapupDismiss(input: WrapupDismissCheckInput): boolean {
  if (input.hasAlreadyClosed || input.isDownloading) return false;
  const elapsed = Number.isFinite(input.elapsedMs) ? input.elapsedMs : 0;
  const minGrace =
    input.source === 'enter' ? WRAPUP_ENTER_GRACE_MS : WRAPUP_CLICK_GRACE_MS;
  return elapsed >= minGrace;
}

/**
 * Classifies whether a GameState change is a critical career lifecycle transition
 * (requiring immediate synchronous persistence) vs. a cosmetic/minor edit (safe for a
 * brief trailing debounce so rapid UI clicks stay silky-smooth at 60fps).
 */
export function shouldPersistGameStateImmediately(
  prev: GameState | null | undefined,
  next: GameState | null | undefined
): boolean {
  if (!next) return false;
  if (!prev) return true;
  if (prev.year !== next.year) return true;
  if (prev.seasonCount !== next.seasonCount) return true;
  if (prev.seasonPhase !== next.seasonPhase) return true;
  if (prev.isCareerOver !== next.isCareerOver) return true;
  if (prev.club?.id !== next.club?.id) return true;
  if (prev.club?.tier !== next.club?.tier) return true;
  if ((prev.history?.length || 0) !== (next.history?.length || 0)) return true;
  if (Boolean(prev.pendingSeasonFinishData) !== Boolean(next.pendingSeasonFinishData)) return true;
  if (Boolean(prev.pendingForcedEvent) !== Boolean(next.pendingForcedEvent)) return true;
  if (Boolean(prev.pendingInternationalTournament) !== Boolean(next.pendingInternationalTournament)) return true;
  return false;
}

