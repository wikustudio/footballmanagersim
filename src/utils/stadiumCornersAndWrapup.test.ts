import { describe, expect, it } from 'vitest';
import { ALL_CLUBS } from '../data/clubsData';
import { ICONIC_CLUB_STADIUMS, resolveIconicClubStadium } from '../engine/iconicClubStadiums';
import { computeStadiumArchitecture } from '../engine/liveSimVisualEngine';
import {
  CrowdSection,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
} from '../engine/stadiumWebGLCrowd';
import {
  resolveUltrasStandingPreference,
  shouldDefaultUltrasStanding,
} from '../engine/stadiumSeatPatternEngine';
import {
  WRAPUP_CLICK_GRACE_MS,
  WRAPUP_ENTER_GRACE_MS,
  applySeasonWrapupResetState,
  buildFallbackSeasonFinishPayload,
  buildPostWorldCupSeasonWrapup,
  evaluateSeasonSimulationGate,
  shouldAllowWrapupDismiss,
  shouldPersistGameStateImmediately,
} from '../engine/seasonWrapupLifecycle';
import type { GameState } from '../types';

function findClubByKey(country: string, id: number) {
  const match = ALL_CLUBS.find((c) => (c.country || 'GER') === country && c.id === id);
  if (!match) {
    throw new Error(`Club not found in ALL_CLUBS: ${country}:${id}`);
  }
  return match;
}

function findClubByIconicId(iconicId: string) {
  const blueprint = ICONIC_CLUB_STADIUMS.find((b) => b.id === iconicId);
  if (!blueprint || blueprint.clubKeys.length === 0) {
    throw new Error(`Iconic blueprint not found: ${iconicId}`);
  }
  const [country, rawId] = blueprint.clubKeys[0].split(':');
  return findClubByKey(country, Number(rawId));
}

describe('Iconic stadium corner architecture (Magdeburg & real-world grounds)', () => {
  it('gives 1. FC Magdeburg and 1. FC Magdeburg II filled corners with generated corner seating', () => {
    const magdeburg = findClubByKey('GER', 32);
    const magdeburgII = findClubByKey('GER', 91);

    const iconicFirst = resolveIconicClubStadium(magdeburg);
    const iconicReserve = resolveIconicClubStadium(magdeburgII);

    expect(iconicFirst?.id).toBe('avnet_arena_magdeburg');
    expect(iconicReserve?.id).toBe('avnet_arena_magdeburg');
    expect(iconicFirst?.filledCorners).toBe(true);
    expect(iconicReserve?.filledCorners).toBe(true);

    const arch = computeStadiumArchitecture(
      magdeburg.stadium || 30098,
      iconicFirst!.baseStyle,
      { filledCorners: iconicFirst!.filledCorners }
    );
    expect(arch.hasCorners).toBe(true);

    const dims = computeStadiumDimensions3D(arch, false);
    expect(dims.hasCorners).toBe(true);

    const layout = buildStadiumSeatLayout(dims, magdeburg.tier || 2);
    let cornerSeatCount = 0;
    for (let i = 0; i < layout.count; i++) {
      if (
        layout.section[i] === CrowdSection.CornerHome ||
        layout.section[i] === CrowdSection.CornerAway
      ) {
        cornerSeatCount++;
      }
    }
    expect(cornerSeatCount).toBeGreaterThan(200);
    expect(layout.standingExtra.count).toBeGreaterThan(0);
  });

  it('gives real-world filled-corner German and English stadiums filled corners regardless of 55k threshold', () => {
    const filledCornerIconicIds = [
      'avnet_arena_magdeburg',
      'europa_park_stadion',
      'rudolf_harbig_stadion',
      'borussia_park',
      'rheinenergiestadion',
      'merkur_spiel_arena',
      'fritz_walter_stadion',
      'stamford_bridge',
      'st_james_park',
      'gtech_community_stadium',
      'bramall_lane',
    ];

    for (const iconicId of filledCornerIconicIds) {
      const club = findClubByIconicId(iconicId);
      const iconic = resolveIconicClubStadium(club);
      expect(iconic?.id, `${iconicId} should resolve`).toBe(iconicId);
      expect(iconic?.filledCorners, `${iconicId} should have filledCorners=true`).toBe(true);

      const arch = computeStadiumArchitecture(club.stadium || 35000, iconic!.baseStyle, {
        filledCorners: iconic!.filledCorners,
      });
      expect(arch.hasCorners, `${iconicId} arch.hasCorners should be true`).toBe(true);
    }
  });

  it('preserves authentic open corners for Millerntor (St. Pauli), Alte Försterei, and traditional open-corner English grounds', () => {
    const openCornerIconicIds = [
      'millerntor_stadion',
      'alte_foersterei',
      'villa_park',
      'craven_cottage',
      'goodison_park',
      'selhurst_park',
    ];

    for (const iconicId of openCornerIconicIds) {
      const club = findClubByIconicId(iconicId);
      const iconic = resolveIconicClubStadium(club);
      expect(iconic?.id, `${iconicId} should resolve`).toBe(iconicId);
      expect(iconic?.filledCorners, `${iconicId} should have filledCorners=false`).toBe(false);

      const arch = computeStadiumArchitecture(club.stadium || 30000, iconic!.baseStyle, {
        filledCorners: iconic!.filledCorners,
      });
      expect(arch.hasCorners, `${iconicId} arch.hasCorners should be false`).toBe(false);
    }
  });
});

describe('Regional Ultras Safe Standing defaults', () => {
  it('activates ultras safe standing by default for Germany, Italy, France, Austria, and Eastern Europe', () => {
    const expectedOn = [
      'GER', 'ITA', 'FRA', 'AUT',
      'POL', 'CZE', 'SVK', 'HUN', 'ROU', 'BUL', 'CRO', 'SRB', 'SVN', 'UKR', 'GRE',
      'SUI', 'SWE', 'TUR', 'ARG',
    ];
    for (const country of expectedOn) {
      expect(shouldDefaultUltrasStanding(country), `${country} should default ON`).toBe(true);
      expect(resolveUltrasStandingPreference(undefined, country)).toBe(true);
    }
  });

  it('keeps ultras safe standing off by default for non-standing countries and respects explicit user toggles', () => {
    const expectedOff = ['ENG', 'ESP', 'POR', 'USA', 'JPN', 'AUS', 'BRA', 'MEX'];
    for (const country of expectedOff) {
      expect(shouldDefaultUltrasStanding(country), `${country} should default OFF`).toBe(false);
      expect(resolveUltrasStandingPreference(undefined, country)).toBe(false);
    }

    // Explicit user overrides always take precedence
    expect(resolveUltrasStandingPreference(false, 'GER')).toBe(false);
    expect(resolveUltrasStandingPreference(true, 'ENG')).toBe(true);
    expect(resolveUltrasStandingPreference(null, 'ITA')).toBe(true);
    expect(resolveUltrasStandingPreference(null, 'USA')).toBe(false);
  });
});

describe('Season Wrap-Up lifecycle & reset gate', () => {
  const makeMockState = (overrides: Partial<GameState> = {}): GameState => {
    const stPauli = findClubByIconicId('millerntor_stadion');
    return {
      club: { ...stPauli, currentBudget: 15_000_000 },
      year: 2026,
      startYear: 2026,
      seasonCount: 1,
      budget: 15_000_000,
      reputation: 68,
      skillPoints: 5,
      tactic: 'Gegenpress',
      seasonPhase: 'mid',
      history: [],
      cupProgress: { nationalCup: 'Quarter-Finals' },
      ultrasStandingSection: true,
      pendingSeasonFinishData: null,
      pendingSeasonState: null,
      ...overrides,
    } as GameState;
  };

  it('blocks starting a new simulation whenever Season Wrap-Up is still open or pending', () => {
    const pendingPayload = { year: 2026, pos: 11, pts: 42, tier: 1 };

    const gateFromPending = evaluateSeasonSimulationGate({
      hasGameState: true,
      isSimulating: false,
      seasonFinishData: null,
      pendingSeasonFinishData: pendingPayload,
    });
    expect(gateFromPending.allowed).toBe(false);
    expect(gateFromPending.shouldSurfaceWrapup).toBe(true);
    expect(gateFromPending.wrapupPayload).toEqual(pendingPayload);

    const gateFromModal = evaluateSeasonSimulationGate({
      hasGameState: true,
      isSimulating: false,
      seasonFinishData: pendingPayload,
      pendingSeasonFinishData: null,
    });
    expect(gateFromModal.allowed).toBe(false);
    expect(gateFromModal.shouldSurfaceWrapup).toBe(true);

    const gateClear = evaluateSeasonSimulationGate({
      hasGameState: true,
      isSimulating: false,
      seasonFinishData: null,
      pendingSeasonFinishData: null,
    });
    expect(gateClear.allowed).toBe(true);
    expect(gateClear.shouldSurfaceWrapup).toBe(false);
  });

  it('synthesizes a complete fallback wrap-up payload even on Season 1 with empty history', () => {
    const state = makeMockState({ year: 2026, seasonCount: 1, history: [] });
    const fallback = buildFallbackSeasonFinishPayload(state, {
      completedSeasonYearSnap: 2026,
      completedHistorySnap: [],
    });

    expect(fallback).toBeTruthy();
    expect(fallback.year).toBe(2026);
    expect(fallback.clubName).toBe(state.club.name);
    expect(fallback.tier).toBe(state.club.tier);
    expect(typeof fallback.pos).toBe('number');
    expect(typeof fallback.pts).toBe('number');
    expect(fallback.nextTier).toBe(state.club.tier);
  });

  it('resets season state cleanly and advances year/seasonCount monotonically and idempotently', () => {
    const pendingWrapup = {
      year: 2026,
      pos: 12,
      pts: 40,
      tier: 1,
      nextTier: 1,
    };
    const stateAtEndOfS1 = makeMockState({
      year: 2026,
      seasonCount: 1,
      seasonPhase: 'mid',
      pendingSeasonFinishData: pendingWrapup,
      pendingSeasonState: { seasonTable: [], matchSchedule: [] } as any,
      midSeasonPts: 21,
      midSeasonResignedCoach: { name: 'Old Coach' } as any,
      regTransfersThisSeason: 3,
      keyTransfersThisSeason: 1,
      winterTransfers: 2,
      winterKeyTransfers: 1,
      winterCampDone: true,
      isNewSeasonRender: false,
    });

    const resetOnce = applySeasonWrapupResetState(stateAtEndOfS1, pendingWrapup);
    expect(resetOnce.seasonPhase).toBe('start');
    expect(resetOnce.pendingSeasonFinishData).toBeNull();
    expect(resetOnce.pendingSeasonState).toBeNull();
    expect(resetOnce.year).toBe(2027);
    expect(resetOnce.seasonCount).toBe(2);
    expect(resetOnce.midSeasonPts).toBeUndefined();
    expect(resetOnce.midSeasonResignedCoach).toBeUndefined();
    expect(resetOnce.cupProgress).toEqual({});
    expect(resetOnce.regTransfersThisSeason).toBe(0);
    expect(resetOnce.keyTransfersThisSeason).toBe(0);
    expect(resetOnce.winterTransfers).toBe(0);
    expect(resetOnce.winterKeyTransfers).toBe(0);
    expect(resetOnce.winterCampDone).toBe(false);
    expect(resetOnce.isNewSeasonRender).toBe(true);

    // Calling reset again with the same already-completed wrap-up must remain idempotent (never double-skip a year)
    const resetTwice = applySeasonWrapupResetState(resetOnce, pendingWrapup);
    expect(resetTwice.year).toBe(2027);
    expect(resetTwice.seasonCount).toBe(2);
    expect(resetTwice.seasonPhase).toBe('start');
  });

  it('blocks accidental bleed-through clicks and early Enter presses right after Season Wrap-Up mounts', () => {
    // Click grace window (< 450ms blocked, >= 450ms allowed)
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: 0,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: 200,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: WRAPUP_CLICK_GRACE_MS - 1,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: WRAPUP_CLICK_GRACE_MS,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(true);
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: 1000,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(true);

    // Enter grace window (< 1200ms blocked, >= 1200ms allowed)
    expect(
      shouldAllowWrapupDismiss({
        source: 'enter',
        elapsedMs: 500,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'enter',
        elapsedMs: WRAPUP_ENTER_GRACE_MS - 1,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'enter',
        elapsedMs: WRAPUP_ENTER_GRACE_MS,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(true);

    // Always block while exporting share card or after already closing once
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: 5000,
        isDownloading: true,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'enter',
        elapsedMs: 5000,
        isDownloading: false,
        hasAlreadyClosed: true,
      })
    ).toBe(false);
    expect(
      shouldAllowWrapupDismiss({
        source: 'click',
        elapsedMs: Number.NaN,
        isDownloading: false,
        hasAlreadyClosed: false,
      })
    ).toBe(false);
  });

  it('classifies critical lifecycle changes for immediate save vs cosmetic tweaks for debounced save', () => {
    const base = makeMockState({ year: 2026, seasonPhase: 'start', seasonCount: 1 });

    // First save (prev is null) is always immediate
    expect(shouldPersistGameStateImmediately(null, base)).toBe(true);
    expect(shouldPersistGameStateImmediately(base, null)).toBe(false);

    // Critical lifecycle transitions must persist immediately
    expect(shouldPersistGameStateImmediately(base, { ...base, year: 2027 })).toBe(true);
    expect(shouldPersistGameStateImmediately(base, { ...base, seasonPhase: 'mid' })).toBe(true);
    expect(shouldPersistGameStateImmediately(base, { ...base, seasonCount: 2 })).toBe(true);
    expect(shouldPersistGameStateImmediately(base, { ...base, isCareerOver: true })).toBe(true);
    expect(
      shouldPersistGameStateImmediately(base, {
        ...base,
        pendingSeasonFinishData: { year: 2026, pos: 8 },
      })
    ).toBe(true);
    expect(
      shouldPersistGameStateImmediately(base, {
        ...base,
        club: { ...base.club, id: base.club.id + 1 },
      })
    ).toBe(true);
    expect(
      shouldPersistGameStateImmediately(base, {
        ...base,
        club: { ...base.club, tier: (base.club.tier || 1) + 1 },
      })
    ).toBe(true);

    // Rapid cosmetic studio adjustments can use the brief trailing debounce
    expect(
      shouldPersistGameStateImmediately(base, {
        ...base,
        ultrasStandingSection: !base.ultrasStandingSection,
      })
    ).toBe(false);
    expect(
      shouldPersistGameStateImmediately(base, {
        ...base,
        stadiumColor: '#1e3a8a',
      } as GameState)
    ).toBe(false);
  });

  it('builds enriched post-World Cup Season Wrap-Up payload and falls back safely when deferred payload is missing', () => {
    const stateAfterWc = makeMockState({
      year: 2027,
      budget: 28_500_000,
      skillPoints: 9,
      history: [{ year: 2026, tier: 1, pos: 1, pts: 74, wins: 23, draws: 5, losses: 6, gf: 70, ga: 30 } as any],
    });

    const basePayload = {
      year: 2026,
      clubName: stateAfterWc.club.name,
      trophiesThisYear: { league: 1 },
      endBudget: 25_000_000,
      totalSkillPoints: 7,
    };

    const wonRecap = buildPostWorldCupSeasonWrapup(basePayload, stateAfterWc, {
      year: 2026,
      teamName: 'Germany',
      wonTrophy: true,
      bestFinish: 'Champion 🏆',
      finalScore: '2-1',
    });
    expect(wonRecap.isPostWorldCupRecap).toBe(true);
    expect(wonRecap.year).toBe(2026);
    expect(wonRecap.trophiesThisYear).toEqual({ league: 1, wc: 1 });
    expect(wonRecap.endBudget).toBe(28_500_000);
    expect(wonRecap.totalSkillPoints).toBe(9);
    expect(wonRecap.worldCupRecap?.teamName).toBe('Germany');
    expect(wonRecap.worldCupRecap?.finalScore).toBe('2-1');

    const lostRecap = buildPostWorldCupSeasonWrapup(basePayload, stateAfterWc, {
      year: 2026,
      teamName: 'Germany',
      wonTrophy: false,
      bestFinish: 'Semi-Finals',
    });
    expect(lostRecap.isPostWorldCupRecap).toBe(true);
    expect(lostRecap.trophiesThisYear).toEqual({ league: 1 });
    expect(lostRecap.trophiesThisYear.wc).toBeUndefined();

    // Missing deferred payload synthesizes a valid fallback wrap-up instead of dropping the modal
    const fallbackRecap = buildPostWorldCupSeasonWrapup(null, stateAfterWc, {
      year: 2026,
      teamName: 'Brazil',
      wonTrophy: true,
      bestFinish: 'Champion 🏆',
    });
    expect(fallbackRecap.isPostWorldCupRecap).toBe(true);
    expect(fallbackRecap.year).toBe(2026);
    expect(fallbackRecap.clubName).toBe(stateAfterWc.club.name);
    expect(fallbackRecap.trophiesThisYear.wc).toBe(1);
    expect(fallbackRecap.recoveredFromError).toBe(true);
  });
});
