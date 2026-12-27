import { describe, it, expect } from 'vitest';
import {
  COUNTRY_LEAGUES,
  calculateClubFinancials,
  calculateExpectedAttendance,
} from '../data/gameConstants';
import {
  applyLateEraChoice,
  buildDynastyPulseSummary,
  computeDynastyStreak,
  computeDynastyWageInflationPct,
  computeStadiumAgingStep,
  computeStadiumRefurbCostK,
  evaluateLateEraEvent,
  evaluateRivalSurge,
  getStadiumConditionAttendanceMultiplier,
  getStadiumConditionUpkeepMultiplier,
} from '../engine/lateEraEventsEngine';
import type { Club, GameState } from '../types';

const makeClub = (overrides: Partial<Club> = {}): Club => ({
  id: 1,
  name: 'FC Example',
  country: 'GER',
  tier: 1,
  baseOvr: 88,
  stadium: 60000,
  fanBase: 400000,
  color: '#18191F',
  morale: 85,
  squadSize: 24,
  academyLevel: 3,
  medicalLevel: 3,
  ...overrides,
});

const makeState = (overrides: Partial<GameState> = {}): GameState =>
  ({
    managerName: 'Alex Director',
    nationality: 'GER',
    startYear: 2026,
    year: 2034,
    seasonCount: 9,
    tactic: 'Total Football',
    club: makeClub(),
    budget: 80000,
    euroStatus: 'CL',
    reputation: 88,
    mode: 'normal',
    maxOvrCap: 99,
    investmentsThisSeason: 0,
    sponsorsPitchedThisSeason: 0,
    stadiumExpandedThisSeason: 0,
    regTransfersThisSeason: 0,
    keyTransfersThisSeason: 0,
    jobMarketSearchesThisSeason: 0,
    isNewSeasonRender: false,
    initialRenderDone: true,
    clWins: 1,
    consecutiveTitles: 3,
    trophyDrought: 0,
    activePromise: false,
    boardWarning: false,
    boardExpectsSuccess: true,
    boardGracePeriod: 0,
    boardUltimatum: false,
    seasonsInDebt: 0,
    yearsAtCurrentClub: 9,
    ownership: 'standard',
    stadiumCondition: 100,
    lastStadiumRefurbYear: 2026,
    history: [],
    ...overrides,
  }) as GameState;

describe('Bespoke Tier 2 economics for all 10 previously single-tier countries', () => {
  const newlyCovered = ['WAL', 'AUT', 'SUI', 'AUS', 'COL', 'MEX', 'CAN', 'IDN', 'BOL', 'PAR'];

  it('defines bespoke Tier 2 leagues with monotonic drops vs Tier 1 across all 10 countries', () => {
    for (const code of newlyCovered) {
      const tiers = COUNTRY_LEAGUES[code];
      expect(tiers, `${code} must exist`).toBeDefined();
      expect(tiers[1], `${code} T1`).toBeDefined();
      expect(tiers[2], `${code} T2`).toBeDefined();
      expect(tiers[2].name.length).toBeGreaterThan(2);
      expect(tiers[2].tag.length).toBeGreaterThan(1);
      expect(tiers[2].avgOvr).toBeLessThan(tiers[1].avgOvr);
      expect(tiers[2].tvPrize).toBeLessThan(tiers[1].tvPrize);
      expect(tiers[2].wages).toBeLessThan(tiers[1].wages);
      expect(tiers[2].attBase).toBeLessThan(tiers[1].attBase);
      expect(tiers[2].stadBase).toBeLessThan(tiers[1].stadBase);
    }
  });
});

describe('Late-game financial realism: dynasty wage inflation & aging stadium upkeep', () => {
  it('keeps dynasty wage inflation strictly 0% for lower tiers and mid-table clubs', () => {
    expect(computeDynastyWageInflationPct({ tier: 2, consecutiveTitles: 5, squadOvr: 92 })).toBe(0);
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 0, squadOvr: 78 })).toBe(0);
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 1, squadOvr: 88 })).toBe(0);
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 4, squadOvr: 92, isReserve: true })).toBe(0);
  });

  it('scales dynasty wage inflation cleanly for multi-title winners and 92+ OVR defending champions', () => {
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 0, squadOvr: 92 })).toBe(0);
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 3, squadOvr: 92 })).toBe(7);
    expect(computeDynastyWageInflationPct({ tier: 1, consecutiveTitles: 10, squadOvr: 96 })).toBe(21);
  });

  it('adds aging stadium upkeep and mild attendance drag only when wear deepens', () => {
    expect(getStadiumConditionUpkeepMultiplier(100)).toBe(1.0);
    expect(getStadiumConditionUpkeepMultiplier(85)).toBe(1.0);
    expect(getStadiumConditionUpkeepMultiplier(40)).toBe(1.35);

    expect(getStadiumConditionAttendanceMultiplier(100)).toBe(1.0);
    expect(getStadiumConditionAttendanceMultiplier(70)).toBe(1.0);
    expect(getStadiumConditionAttendanceMultiplier(40)).toBe(0.9);

    const freshFin = calculateClubFinancials({
      club: makeClub({ baseOvr: 84, tier: 1 }),
      budget: 50000,
      year: 2034,
      startYear: 2026,
      seasonCount: 9,
      consecutiveTitles: 0,
      stadiumCondition: 100,
      isManaged: true,
    } as any);
    const dynastyAgedFin = calculateClubFinancials({
      club: makeClub({ baseOvr: 92, tier: 1 }),
      budget: 50000,
      year: 2034,
      startYear: 2026,
      seasonCount: 9,
      consecutiveTitles: 4,
      stadiumCondition: 55,
      isManaged: true,
    } as any);

    expect((freshFin as any).dynastyWageInflationK).toBe(0);
    expect((freshFin as any).stadiumAgingUpkeepK).toBe(0);
    expect((dynastyAgedFin as any).dynastyWageInflationK).toBeGreaterThan(0);
    expect((dynastyAgedFin as any).stadiumAgingUpkeepK).toBeGreaterThan(0);

    const freshAtt = calculateExpectedAttendance({
      club: makeClub({ baseOvr: 86 }),
      tier: 1,
      year: 2034,
      stadiumCondition: 100,
    });
    const wornAtt = calculateExpectedAttendance({
      club: makeClub({ baseOvr: 86 }),
      tier: 1,
      year: 2034,
      stadiumCondition: 45,
    });
    expect(wornAtt).toBeLessThan(freshAtt);
  });
});

describe('Late-Era Dynasty Events & Rival Surge engine', () => {
  it('computes consecutive Tier 1 title streaks and stops at club change or non-1st finish', () => {
    const streak = computeDynastyStreak(
      [
        { year: 2028, clubName: 'Old Club', tier: 1, pos: 1, ovr: 86 } as any,
        { year: 2029, clubName: 'FC Example', tier: 1, pos: 3, ovr: 82 } as any,
        { year: 2030, clubName: 'FC Example', tier: 1, pos: 1, ovr: 85 } as any,
        { year: 2031, clubName: 'FC Example', tier: 1, pos: 1, ovr: 88 } as any,
        { year: 2032, clubName: 'FC Example', tier: 1, pos: 1, ovr: 90 } as any,
      ],
      'FC Example'
    );
    expect(streak.consecutiveTitles).toBe(3);
    expect(streak.yearsAtClub).toBe(4);
    expect(streak.seasonsAtPeakOvr).toBe(3);
  });

  it('cycles stadium wear gently and computes country-scaled refurbishment cost', () => {
    const step = computeStadiumAgingStep({
      stadium: 70000,
      lastRefurbYear: 2026,
      year: 2032,
      currentCondition: 88,
      tier: 1,
      country: 'GER',
    });
    expect(step.nextCondition).toBe(84);
    expect(step.refurbCostK).toBeGreaterThan(0);

    const walCost = computeStadiumRefurbCostK({ stadium: 4000, tier: 1, country: 'WAL', condition: 65 });
    const gerCost = computeStadiumRefurbCostK({ stadium: 70000, tier: 1, country: 'GER', condition: 65 });
    expect(walCost).toBeLessThan(gerCost);
  });

  it('triggers, ticks down, and expires Rival Surge strictly within the same country and tier', () => {
    const userClub = makeClub({ id: 1, country: 'GER', tier: 1, baseOvr: 90 });
    const clubs: Club[] = [
      userClub,
      makeClub({ id: 2, name: 'Rival GER', country: 'GER', tier: 1, baseOvr: 84 }),
      makeClub({ id: 3, name: 'Foreign Giant', country: 'ENG', tier: 1, baseOvr: 95 }),
      makeClub({ id: 4, name: 'Tier 2 Club', country: 'GER', tier: 2, baseOvr: 78 }),
    ];

    const start = evaluateRivalSurge({
      clubs,
      userClub,
      year: 2034,
      dynastyStreak: 3,
      roll01: 0.1,
    });
    expect(start.triggeredNew).toBe(true);
    expect(start.nextSurge?.clubId).toBe(2);
    expect(start.nextSurge?.yearsRemaining).toBe(3);
    expect(start.nextSurge?.ovrBoost).toBeGreaterThanOrEqual(2);
    expect(start.nextSurge?.ovrBoost).toBeLessThanOrEqual(4);

    const tick1 = evaluateRivalSurge({
      clubs,
      userClub,
      year: 2035,
      dynastyStreak: 4,
      existingSurge: start.nextSurge,
    });
    expect(tick1.nextSurge?.yearsRemaining).toBe(2);

    const tick2 = evaluateRivalSurge({
      clubs,
      userClub,
      year: 2036,
      dynastyStreak: 5,
      existingSurge: tick1.nextSurge,
    });
    expect(tick2.nextSurge?.yearsRemaining).toBe(1);

    const expired = evaluateRivalSurge({
      clubs,
      userClub,
      year: 2037,
      dynastyStreak: 6,
      existingSurge: tick2.nextSurge,
    });
    expect(expired.nextSurge).toBeNull();
    expect(expired.expiredSurge?.clubId).toBe(2);
  });

  it('respects cooldown and applies bounded outcomes across event types', () => {
    const state = makeState({ lastLateEraEventYear: 2033 });
    const blocked = evaluateLateEraEvent({
      state,
      year: 2034,
      dynastyStreak: 3,
      stadiumCondition: 65,
      rivalSurge: null,
      triggeredNewSurge: false,
      seasonCount: 9,
      yearsAtClub: 9,
      seasonsAtPeakOvr: 5,
      roll01: 0.05,
    });
    expect(blocked).toBeNull();

    const refurbEvent = evaluateLateEraEvent({
      state: makeState({ lastLateEraEventYear: 2030, stadiumCondition: 62 }),
      year: 2034,
      dynastyStreak: 2,
      stadiumCondition: 62,
      rivalSurge: null,
      triggeredNewSurge: false,
      seasonCount: 9,
      yearsAtClub: 9,
      seasonsAtPeakOvr: 3,
      roll01: 0.2,
    });
    expect(refurbEvent?.type).toBe('stadium_refurbishment');
    const refurbOutcome = applyLateEraChoice(state, refurbEvent!, 'full_refurb');
    expect(refurbOutcome.budgetDeltaK).toBeLessThan(0);
    expect(refurbOutcome.stadiumCondition).toBe(100);
    expect(refurbOutcome.fanDelta).toBeGreaterThan(0);

    const pulse = buildDynastyPulseSummary({
      state: makeState({ consecutiveTitles: 3, dynastyStreak: 3, stadiumCondition: 68 }),
    });
    expect(pulse.showPulse).toBe(true);
    expect(pulse.needsRefurb).toBe(true);
    expect(pulse.upkeepSurchargePct).toBeGreaterThan(0);
  });
});
