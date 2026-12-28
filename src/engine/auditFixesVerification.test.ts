import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCoachMarket } from './coachEngine';
import { getCapitalVentureOffers } from './financialHealthEngine';
import { getClubGovernanceModel, getNonMatchdayArenaEvents } from './macroRealismEngine';
import { computeDynastyStreak, computeTakeoverCashInjectionK, evaluateLateEraEvent } from './lateEraEventsEngine';
import { generateBoardVision, updateBoardVisionSeasonEnd } from './boardVisionEngine';
import { getStructuredLoanQuotes } from './creditFacilityEngine';
import { getLoanOptions, getLeagueInfo, calculateClubFinancials } from '../data/gameConstants';
import { evaluateTrophyHunterMilestones } from './dynastyMilestonesEngine';
import { calculateAcademySubLedger } from './subLedgerEngine';
import { resolveClubMatchVenueConfig } from './clubLiveArenaHelpers';
import { getScrLimitPct } from '../utils/regionHelpers';
import type { GameState } from '../types';

test('Capital Ventures keep risk-free bonds modest and expected value bounded even at max upgrades', () => {
  const offers = getCapitalVentureOffers({
    budget: 50000,
    creditLimit: 500000,
    tier: 1,
    academyLevel: 5,
    reputation: 100,
    rating: 'AAA',
  });
  const [bonds, scout, media] = offers;
  assert.equal(bonds.successMultiplier, 1.05);
  assert.equal(bonds.successChancePct, 100);

  const scoutEv = (scout.successChancePct / 100) * scout.successMultiplier + (1 - scout.successChancePct / 100) * scout.failRecoveryRatio;
  const mediaEv = (media.successChancePct / 100) * media.successMultiplier + (1 - media.successChancePct / 100) * media.failRecoveryRatio;
  assert.ok(scout.successChancePct <= 62, `scout odds ${scout.successChancePct} too high`);
  assert.ok(media.successChancePct <= 46, `media odds ${media.successChancePct} too high`);
  assert.ok(scoutEv < 1.15, `scout EV ${scoutEv.toFixed(3)} too high`);
  assert.ok(mediaEv < 1.15, `media EV ${mediaEv.toFixed(3)} too high`);
});

test('German 50+1 exemptions only match corporate-qualified clubs and spare rival/lower-tier Leipzig clubs', () => {
  assert.equal(getClubGovernanceModel({ country: 'GER', name: 'BSG Chemie Leipzig' }).id, 'fifty_plus_one');
  assert.equal(getClubGovernanceModel({ country: 'GER', name: '1. FC Lokomotive Leipzig' }).id, 'fifty_plus_one');
  assert.equal(getClubGovernanceModel({ country: 'GER', name: 'RB Leipzig' }).blocksHostileTakeover, false);
  assert.equal(getClubGovernanceModel({ country: 'GER', name: 'Bayer 04 Leverkusen' }).blocksHostileTakeover, false);
  assert.equal(getClubGovernanceModel({ country: 'GER', name: 'VfL Wolfsburg' }).blocksHostileTakeover, false);
  assert.equal(getClubGovernanceModel({ country: 'GER', name: 'TSG 1899 Hoffenheim' }).blocksHostileTakeover, false);
});

test('Non-matchday arena events scale sharply by club tier so Tier 4 clubs in large municipal ovals stay realistic', () => {
  const tier1Events = getNonMatchdayArenaEvents({ stadiumCap: 23000, country: 'GER', tier: 1 });
  const tier4Events = getNonMatchdayArenaEvents({ stadiumCap: 23000, country: 'GER', tier: 4 });
  assert.ok(tier4Events[0].revenueK < tier1Events[0].revenueK * 0.2, 'Tier 4 esports revenue must scale far below Tier 1');
  assert.ok(tier4Events[0].revenueK < 250, `Expected Tier 4 oval esports event < 250K, got ${tier4Events[0].revenueK}K`);
});

test('Late-era events scale down for small-market Tier 1 nations (Wales) and reset europeanDrought on club change', () => {
  const walState = {
    year: 2032,
    startYear: 2026,
    seasonCount: 7,
    yearsAtCurrentClub: 6,
    budget: 800,
    ownership: 'fan_trust',
    club: { id: 1, name: 'TNS', country: 'WAL', tier: 1, baseOvr: 86, stadium: 3500, fanBase: 5000 },
    history: [
      { year: 2027, clubName: 'Old Club', trophiesThisYear: {} },
      { year: 2028, clubName: 'Old Club', trophiesThisYear: {} },
      { year: 2029, clubName: 'TNS', trophiesThisYear: { cl: 1 } },
      { year: 2030, clubName: 'TNS', trophiesThisYear: {} },
    ],
  } as unknown as GameState;

  const sig = computeDynastyStreak(walState.history, walState.club.name);
  assert.equal(sig.europeanDrought, 1, 'europeanDrought must count only current club since last trophiesThisYear.cl win');

  const evt = evaluateLateEraEvent({
    state: walState,
    year: 2032,
    seasonCount: 7,
    yearsAtClub: 6,
    seasonsAtPeakOvr: 2,
    dynastyStreak: 3,
    stadiumCondition: 95,
    triggeredNewSurge: true,
    rivalSurge: {
      clubId: 2,
      clubName: 'Connah Quay',
      ovrBoost: 4,
      yearsRemaining: 2,
      country: 'WAL',
      tier: 1,
      label: 'Surge',
      archetype: 'billionaire_syndicate',
      baseOvrBeforeSurge: 60,
      startedYear: 2032,
    },
    roll01: 0.1,
  });
  assert.ok(evt, 'Expected rival surge event');
  assert.ok((evt!.choices[0].costK || 0) <= 500, `Expected Welsh counter-invest cost <= 500K, got ${evt!.choices[0].costK}`);
});

test('boardVisionEngine disambiguates superclubs by country, keeps hoard_cash uncompleted at spawn, and ignores reg cup for continental_final', () => {
  const nonEuroSuperNames = [
    { id: 1, name: 'SC Internacional', country: 'BRA', tier: 1, baseOvr: 77, currentBudget: 8000, stadium: 40000, color: '#f00' },
    { id: 2, name: 'Arsenal de Sarandí', country: 'ARG', tier: 1, baseOvr: 70, currentBudget: 3000, stadium: 18000, color: '#0af' },
    { id: 3, name: 'Barcelona SC', country: 'ECU', tier: 1, baseOvr: 75, currentBudget: 5000, stadium: 50000, color: '#ff0' },
  ];
  for (const club of nonEuroSuperNames) {
    for (let i = 0; i < 15; i++) {
      const v = generateBoardVision(club, 2027);
      assert.notEqual(v.type, 'superclub_dominance', `${club.name} (${club.country}) must not be treated as a European superclub`);
    }
  }

  // Verify hoard_cash never spawns pre-completed
  let sawRebuild = false;
  for (let i = 0; i < 80; i++) {
    const v = generateBoardVision(
      { id: 9, name: 'FC Midtable', country: 'GER', tier: 1, baseOvr: 78, currentBudget: 95000, stadium: 30000, color: '#333' },
      2027
    );
    if (v.type === 'transitional_rebuild') {
      sawRebuild = true;
      const hoardObj = v.objectives.find((o) => o.type === 'hoard_cash');
      assert.ok(hoardObj && !hoardObj.isCompleted && hoardObj.targetValue > hoardObj.currentValue);
      break;
    }
  }
  assert.ok(sawRebuild, 'Expected to sample transitional_rebuild');

  // Verify reg cup win does not advance continental_final
  const res = updateBoardVisionSeasonEnd(
    {
      id: 'v1',
      title: 'Test',
      type: 'continental_ascendance',
      description: '',
      startYear: 2026,
      durationYears: 3,
      currentYearOfVision: 1,
      objectives: [{ id: 'cf', desc: 'Reach final', targetValue: 1, currentValue: 0, unit: 'Final', type: 'continental_final', isCompleted: false }],
      reward: { budgetBonus: 1000, trustBonus: 10, immunityBonus: 0, skillPointsBonus: 5, desc: '' },
      penalty: { ultimatum: false, trustPenalty: 10, desc: '' },
      status: 'active',
    },
    {
      pos: 5,
      tier: 1,
      trophiesWon: { reg: 1 },
      graduatedYouthCount: 0,
      netTransferProfitK: 0,
      academyLevel: 2,
      facilitiesUpgradedThisSeason: 0,
      isInDebt: false,
      isRelegated: false,
      isPromoted: false,
      baseOvr: 78,
      qualifiedEuro: false,
      madeCupFinal: false,
      fanbaseGrowthPct: 0,
    }
  );
  assert.equal(res.updatedVision.objectives[0].currentValue, 0);
});

test('15-year bank loan quote matches getLoanOptions exactly', () => {
  const quote = getStructuredLoanQuotes(20000).find((q) => q.type === 'bank')!;
  const opt = getLoanOptions(20000, 1.0).find((o) => o.years === 15)!;
  assert.equal(quote.annualPayment, opt.annualPayment);
  assert.equal(quote.totalRepayment, opt.totalRepayment);
});

test('MLS and USL Championship sit realistically below European Top-5 and Championship baselines', () => {
  const mls = getLeagueInfo(1, 'USA');
  const bundesliga = getLeagueInfo(1, 'GER');
  const uslc = getLeagueInfo(2, 'USA');
  const bundesliga2 = getLeagueInfo(2, 'GER');
  assert.ok(mls.tvPrize < bundesliga.tvPrize && mls.wages < bundesliga.wages);
  assert.ok(uslc.avgOvr < bundesliga2.avgOvr);
});

test('dynastyMilestonesEngine does not treat regional internationalTrophies as World Cup wins', () => {
  const state = {
    worldCupTrophies: 0,
    internationalTrophies: 3,
    history: [],
    totals: { trophies: 0 },
  } as unknown as GameState;
  const summary = evaluateTrophyHunterMilestones(state);
  const wc = summary.milestones.find((m) => /world cup/i.test(m.title));
  assert.ok(wc, 'Expected World Cup milestone to exist');
  assert.equal(wc!.unlocked, false);
});

test('subLedgerEngine reports zero graduates/ROI instead of fabricating a fake unit cost', () => {
  const state = {
    year: 2026,
    club: { tier: 3, country: 'GER', academyLevel: 2 },
    youthPipeline: [],
    academySpendHistory: [],
  } as unknown as GameState;
  const report = calculateAcademySubLedger(state);
  assert.equal(report.totalGraduates3Yr, 0);
  assert.equal(report.effectiveCostPerGraduateK, 0);
  assert.equal(report.roiMultiplier, 0);
});

test('Regional Cup home ties use realistic fill rate and Regional Cup Tie label instead of Home Cup Night', () => {
  const state = {
    year: 2026,
    club: { id: 10, name: 'Test Regional FC', country: 'GER', tier: 4, baseOvr: 56, stadium: 10000, color: '#111' },
  } as unknown as GameState;
  const venue = resolveClubMatchVenueConfig({
    gameState: state,
    club: state.club,
    opponentName: 'Rival FC',
    competitionId: 'reg',
    isHomeMatch: true,
    isFinal: false,
  });
  assert.equal(venue.atmosphereTag, 'Regional Cup Tie');
  assert.ok(venue.attendance <= 7500, `Expected <= 75% fill for regional cup tie, got ${venue.attendance}`);
});

test('Low-win-rate coaches never roll Award-Winning Pedigree or Continental Legend traits', () => {
  for (let i = 0; i < 40; i++) {
    const market = generateCoachMarket(5, 'GER', 48, 0);
    for (const c of market) {
      if (c.winRate < 52 && c.trophyPedigree < 3) {
        assert.notEqual(c.strength, 'Award-Winning Pedigree');
        assert.notEqual(c.strength, 'Continental Legend');
      }
    }
  }
});

test('SCR enforces 70% strictly for UEFA continental clubs and 85% for domestic and non-UEFA confederations', () => {
  assert.equal(getScrLimitPct('CL', 'GER'), 70);
  assert.equal(getScrLimitPct('EL', 'ENG'), 70);
  assert.equal(getScrLimitPct('ECL', 'ITA'), 70);
  assert.equal(getScrLimitPct(null, 'GER'), 85);
  assert.equal(getScrLimitPct('CL', 'USA'), 85);
  assert.equal(getScrLimitPct('CL', 'BRA'), 85);
  assert.equal(getScrLimitPct('EL', 'JPN'), 85);

  const usaFin = calculateClubFinancials({
    year: 2026,
    budget: 20000,
    club: { id: 1, name: 'Chicago Fire FC', country: 'USA', tier: 1, baseOvr: 90, ovr: 90, stadium: 35000, rep: 85, fanBase: 90000 },
    euroStatus: 'CL',
    transferAmortization: [],
  } as unknown as GameState);
  assert.equal(usaFin.scr.limitPct, 85);
  assert.equal(usaFin.scr.status === 'breach', false, `Expected baseline USA CL club not to breach 85% cap, got ${usaFin.scr.scrPct}%`);

  const braFin = calculateClubFinancials({
    year: 2026,
    budget: 20000,
    club: { id: 2, name: 'Goias EC', country: 'BRA', tier: 1, baseOvr: 86, ovr: 86, stadium: 32000, rep: 78, fanBase: 80000 },
    euroStatus: 'CL',
    transferAmortization: [],
  } as unknown as GameState);
  assert.equal(braFin.scr.limitPct, 85);
  assert.equal(braFin.scr.status === 'breach', false, `Expected baseline BRA CL club not to breach 85% cap, got ${braFin.scr.scrPct}%`);
});

test('Consortium takeover cash injection scales by stadium capacity and OVR instead of flat Tier-1 payout', () => {
  const promotedEng = computeTakeoverCashInjectionK({ stadium: 25000, baseOvr: 82 }, 1.4);
  const superclubEng = computeTakeoverCashInjectionK({ stadium: 75000, baseOvr: 95 }, 1.4);
  const promotedGer = computeTakeoverCashInjectionK({ stadium: 30000, baseOvr: 85 }, 1.0);
  const superclubGer = computeTakeoverCashInjectionK({ stadium: 75000, baseOvr: 95 }, 1.0);

  assert.ok(promotedEng < superclubEng * 0.65, `Promoted ENG (${promotedEng}) should sit well below superclub (${superclubEng})`);
  assert.ok(promotedGer <= 35000, `Promoted GER (${promotedGer}) should stay modest instead of flat 55M`);
  assert.ok(superclubGer >= 45000 && superclubGer <= 55000, `Superclub GER (${superclubGer}) should stay transformative but bounded`);
});
