import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  INITIAL_IPO_SHARES,
  computeShareholderDividendK,
  evaluateShareBuyback,
  getCorporateTaxRatePct,
  getPublicFloatRatio,
} from '../engine/financialHealthEngine';
import {
  evaluateCampusUpgradePurchase,
  getCampusUpgradeCostK,
  getCampusUpgradeEffects,
  getTotalCampusCapExK,
  normalizeCampusUpgrades,
} from '../engine/campusUpgrades';
import { resolvePracticeFieldFanCount } from '../engine/boardroomMood';
import { evaluateFixtureCongestion } from '../engine/macroRealismEngine';
import { calculateClubFinancials } from '../data/gameConstants';
import { LedgerModal } from '../components/LedgerModal';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_CLUBS } from '../data/clubsData';
import { simulateAiLeagues } from '../engine/simulateAiLeagues';
import type { Club, GameState } from '../types';

const makeClub = (overrides: Partial<Club> = {}): Club => ({
  id: 999999,
  name: 'Test United',
  country: 'GER',
  tier: 1,
  baseOvr: 84,
  fanBase: 4_500_000,
  stadium: 60000,
  academyLevel: 4,
  medicalLevel: 4,
  morale: 82,
  squadSize: 25,
  color: '#1E3A8A',
  ...overrides,
});

const makeState = (overrides: Partial<GameState> = {}): GameState => ({
  club: makeClub(),
  year: 2029,
  budget: 250000,
  reputation: 82,
  boardTrust: 80,
  trophies: 2,
  isPublic: false,
  ...overrides,
} as GameState);

describe('Corporate Income Tax & After-Tax Dividend Waterfall', () => {
  it('applies country-specific tax rates for Tier 1–2 and shields lower tiers', () => {
    expect(getCorporateTaxRatePct('GER', 1)).toBe(20);
    expect(getCorporateTaxRatePct('ENG', 1)).toBe(22);
    expect(getCorporateTaxRatePct('FRA', 2)).toBe(25);
    expect(getCorporateTaxRatePct('SUI', 1)).toBe(18);
    expect(getCorporateTaxRatePct('GER', 3)).toBe(10);
    expect(getCorporateTaxRatePct('ENG', 4)).toBe(10);
    expect(getCorporateTaxRatePct('GER', 5)).toBe(0);
    expect(getCorporateTaxRatePct('ENG', 7)).toBe(0);
  });

  it('scales public float ratio cleanly from 1.0 down to 0', () => {
    expect(getPublicFloatRatio(undefined)).toBe(1);
    expect(getPublicFloatRatio(INITIAL_IPO_SHARES)).toBe(1);
    expect(getPublicFloatRatio(5_000_000)).toBe(0.5);
    expect(getPublicFloatRatio(0)).toBe(0);
    expect(getPublicFloatRatio(-100)).toBe(0);
  });

  it('pays shareholder dividends from after-tax profit scaled by float & stock multiple, capped at 60%', () => {
    expect(
      computeShareholderDividendK({
        isPublic: false,
        afterTaxProfitK: 100000,
        stockPrice: 20,
        ipoPrice: 10,
        sharesOutstanding: INITIAL_IPO_SHARES,
      })
    ).toBe(0);

    expect(
      computeShareholderDividendK({
        isPublic: true,
        afterTaxProfitK: -20000,
        stockPrice: 20,
        ipoPrice: 10,
        sharesOutstanding: INITIAL_IPO_SHARES,
      })
    ).toBe(0);

    const fullFloat = computeShareholderDividendK({
      isPublic: true,
      afterTaxProfitK: 100000,
      stockPrice: 15,
      ipoPrice: 10,
      sharesOutstanding: INITIAL_IPO_SHARES,
    });
    const halfFloat = computeShareholderDividendK({
      isPublic: true,
      afterTaxProfitK: 100000,
      stockPrice: 15,
      ipoPrice: 10,
      sharesOutstanding: INITIAL_IPO_SHARES / 2,
    });
    expect(fullFloat).toBe(22500);
    expect(halfFloat).toBe(11250);

    // Extreme stock appreciation still capped at 60% of after-tax profit
    expect(
      computeShareholderDividendK({
        isPublic: true,
        afterTaxProfitK: 100000,
        stockPrice: 100,
        ipoPrice: 10,
        sharesOutstanding: INITIAL_IPO_SHARES,
      })
    ).toBe(60000);
  });

  it('preserves calculateClubFinancials tax & dividend identity end-to-end', () => {
    const fin = calculateClubFinancials(
      makeState({
        club: makeClub({ stadium: 75000, fanBase: 14_000_000, baseOvr: 80 }),
        euroStatus: 'CL',
        isPublic: true,
        ipoPrice: 20,
        stockPrice: 26,
        sharesOutstanding: 7_500_000,
      })
    );
    expect(fin.corporateTaxRatePct).toBe(20);
    expect(fin.publicFloatPct).toBe(75);
    expect(fin.preTaxProfit).toBeGreaterThan(0);
    expect(fin.corporateTax).toBe(Math.floor((fin.preTaxProfit * 20) / 100));
    expect(fin.afterTaxProfit).toBe(fin.preTaxProfit - fin.corporateTax);
    expect(fin.shareholderDividend).toBeGreaterThan(0);
    expect(fin.shareholderDividend).toBeLessThanOrEqual(Math.floor(fin.afterTaxProfit * 0.6));
    expect(fin.net).toBe(fin.afterTaxProfit - fin.shareholderDividend);

    // Loss-making club pays 0 corporate tax & 0 dividend, and afterTaxProfit stays truthful (negative)
    const lossFin = calculateClubFinancials(
      makeState({
        club: makeClub({ stadium: 20000, fanBase: 500_000, baseOvr: 92 }),
        euroStatus: null,
        isPublic: true,
        ipoPrice: 20,
        stockPrice: 20,
        sharesOutstanding: 10_000_000,
      })
    );
    expect(lossFin.preTaxProfit).toBeLessThan(0);
    expect(lossFin.corporateTax).toBe(0);
    expect(lossFin.afterTaxProfit).toBe(lossFin.preTaxProfit);
    expect(lossFin.shareholderDividend).toBe(0);
    expect(lossFin.net).toBe(lossFin.preTaxProfit);
  });
});

describe('Share Buyback & Take Private Governance', () => {
  it('quotes 10% and 25% buybacks at +10% tender premium with share price lift', () => {
    const q10 = evaluateShareBuyback({
      mode: '10pct',
      isPublic: true,
      budgetK: 200000,
      stockPrice: 20,
      sharesOutstanding: 10_000_000,
      currentAnnualDividendK: 20000,
    });
    expect(q10.allowed).toBe(true);
    expect(q10.tenderPremiumPct).toBe(10);
    expect(q10.effectivePricePerShare).toBe(22);
    expect(q10.sharesToBuy).toBe(1_000_000);
    expect(q10.sharesRemaining).toBe(9_000_000);
    expect(q10.cashCostK).toBe(22000);
    expect(q10.newStockPrice).toBe(20.8);
    expect(q10.estimatedAnnualDividendSavedK).toBe(2000);
    expect(q10.goesPrivate).toBe(false);

    const q25 = evaluateShareBuyback({
      mode: '25pct',
      isPublic: true,
      budgetK: 200000,
      stockPrice: 20,
      sharesOutstanding: 10_000_000,
      currentAnnualDividendK: 20000,
    });
    expect(q25.allowed).toBe(true);
    expect(q25.sharesToBuy).toBe(2_500_000);
    expect(q25.sharesRemaining).toBe(7_500_000);
    expect(q25.newStockPrice).toBe(21.8);
    expect(q25.estimatedAnnualDividendSavedK).toBe(5000);
  });

  it('quotes Take Private buyout at +20% tender premium and blocks overdraft purchases', () => {
    const tp = evaluateShareBuyback({
      mode: 'take_private',
      isPublic: true,
      budgetK: 300000,
      stockPrice: 20,
      sharesOutstanding: 7_500_000,
      currentAnnualDividendK: 15000,
    });
    expect(tp.allowed).toBe(true);
    expect(tp.tenderPremiumPct).toBe(20);
    expect(tp.effectivePricePerShare).toBe(24);
    expect(tp.cashCostK).toBe(180000);
    expect(tp.sharesRemaining).toBe(0);
    expect(tp.goesPrivate).toBe(true);
    expect(tp.estimatedAnnualDividendSavedK).toBe(15000);

    const denied = evaluateShareBuyback({
      mode: 'take_private',
      isPublic: true,
      budgetK: 50000,
      stockPrice: 20,
      sharesOutstanding: 7_500_000,
    });
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toContain('Insufficient cash reserves');
  });
});

describe('Campus Infrastructure Upgrades & Late-Game Impact', () => {
  it('normalizes levels, enforces Tier 3+ and cash-only CapEx rules, and totals CapEx history', () => {
    expect(normalizeCampusUpgrades(undefined)).toEqual({
      trainingComplex: 0,
      greenSolarCampus: 0,
      heritagePlaza: 0,
    });
    expect(
      normalizeCampusUpgrades({ trainingComplex: 5, greenSolarCampus: -2, heritagePlaza: 1 } as any)
    ).toEqual({
      trainingComplex: 2,
      greenSolarCampus: 0,
      heritagePlaza: 1,
    });

    const lockedTier = evaluateCampusUpgradePurchase({
      id: 'heritagePlaza',
      budgetK: 200000,
      clubTier: 4,
      countryMult: 1,
    });
    expect(lockedTier.allowed).toBe(false);
    expect(lockedTier.reason).toContain('Tier 3');

    const lockedCash = evaluateCampusUpgradePurchase({
      id: 'greenSolarCampus',
      budgetK: 1000,
      clubTier: 1,
      countryMult: 1,
    });
    expect(lockedCash.allowed).toBe(false);
    expect(lockedCash.reason).toContain('Insufficient cash');

    expect(getCampusUpgradeCostK('trainingComplex', 1, 1.0)).toBe(22000);
    expect(getCampusUpgradeCostK('trainingComplex', 2, 1.0)).toBe(48000);

    const totalCapEx = getTotalCampusCapExK([
      { year: 2029, type: 'ipo', label: 'IPO', amountK: 120000 },
      { year: 2030, type: 'campus_upgrade', label: 'Solar L1', amountK: -28000 },
      { year: 2031, type: 'campus_upgrade', label: 'Heritage L1', amountK: -32000 },
      { year: 2031, type: 'buyback', label: '10% Buyback', amountK: -22000 },
    ]);
    expect(totalCapEx).toBe(60000);
  });

  it('applies ESG upkeep savings, ESG sponsor bonus, and Heritage yield directly in financials', () => {
    const base = calculateClubFinancials(makeState({ campusUpgrades: {} }));
    const upgraded = calculateClubFinancials(
      makeState({
        campusUpgrades: {
          greenSolarCampus: 2,
          heritagePlaza: 2,
          trainingComplex: 2,
        },
      })
    );
    const fx = getCampusUpgradeEffects(upgraded && { greenSolarCampus: 2, heritagePlaza: 2, trainingComplex: 2 });
    expect(fx.upkeepReductionPct).toBe(22);
    expect(fx.sponsorBonusPct).toBe(8);
    expect(fx.commercialRevenueBonusPct).toBe(12);
    expect(fx.injuryReductionPct).toBe(14);
    expect(fx.extraTrainingFans).toBe(6);

    expect(upgraded.campusSponsorBonusK).toBeGreaterThan(0);
    expect(upgraded.heritagePlazaIncomeK).toBeGreaterThan(0);
    expect(upgraded.campusUpkeepSavingsK).toBeGreaterThan(0);
    expect(upgraded.estRevenue).toBeGreaterThan(base.estRevenue);
    expect(upgraded.preTaxProfit).toBeGreaterThan(base.preTaxProfit);
  });

  it('adds +6 Tier 1 training fans at Training Complex L2 and eases fixture congestion load', () => {
    const t1BaseFans = resolvePracticeFieldFanCount(1, 3, 0);
    const t1L2Fans = resolvePracticeFieldFanCount(1, 3, 2);
    expect(t1L2Fans).toBe(t1BaseFans + 6);
    expect(resolvePracticeFieldFanCount(2, 5, 2)).toBe(0);

    const load0 = evaluateFixtureCongestion({
      activeFronts: 3,
      tactic: 'Gegenpressing',
      squadSize: 23,
      medicalLevel: 3,
      squadAvgAge: 28,
      trainingComplexLevel: 0,
    });
    const load2 = evaluateFixtureCongestion({
      activeFronts: 3,
      tactic: 'Gegenpressing',
      squadSize: 23,
      medicalLevel: 3,
      squadAvgAge: 28,
      trainingComplexLevel: 2,
    });
    expect(load2.loadScore).toBeLessThan(load0.loadScore);
  });
});

describe('LedgerModal Malformed Save Resilience', () => {
  it('renders cleanly with malformed capitalHistory, NaN budget, non-finite IPO/buyback fields, and bad bankLoan', () => {
    const html = renderToStaticMarkup(
      React.createElement(LedgerModal, {
        state: makeState({
          budget: Number.NaN,
          seasonsInDebt: Number.NaN,
          isPublic: true,
          ipoPrice: null as any,
          stockPrice: Number.NaN,
          sharesOutstanding: undefined as any,
          ipoCapitalRaisedK: 'invalid' as any,
          sharesBoughtBack: Number.NaN,
          buybackSpentTotalK: Number.POSITIVE_INFINITY,
          capitalHistory: [
            null,
            undefined,
            {},
            { year: 2029, type: 'ipo', label: 'Bad', amountK: Number.NaN },
            { year: undefined, type: 'campus_upgrade', label: '', amountK: -25000 },
          ] as any,
          bankLoan: {
            initialPrincipal: 10000,
            principal: Number.NaN,
            totalYears: 0,
            yearsLeft: 2,
            annualPayment: Number.NaN,
          } as any,
        }),
        lang: 'en',
        onClose: () => {},
      })
    );

    expect(html).toContain('data-testid="ledger-modal"');
    expect(html).toContain('z-[60]');
    expect(html).toContain('Legacy IPO (unlogged)');
    expect(html).toContain('Capital Event');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
  });

  it('keeps calculateClubFinancials safe when youthPipeline contains null or invalid entries', () => {
    const fin = calculateClubFinancials(
      makeState({
        youthPipeline: [null, undefined, 'bad', { type: 'generational' }] as any,
      })
    );
    expect(Number.isFinite(fin.wages)).toBe(true);
    expect(Number.isFinite(fin.net)).toBe(true);
  });
});

describe('10-Pillar Realism, Licensing, AI Parity & Accessibility Contracts', () => {
  it('keeps WAL Tier 1 median wage-to-revenue sustainable alongside peer European leagues', () => {
    const wal = ALL_CLUBS.filter((c) => c.country === 'WAL' && c.tier === 1 && !c.isReserve);
    expect(wal.length).toBeGreaterThanOrEqual(10);
    const ratios = wal
      .map((c) => {
        const f = calculateClubFinancials(makeState({ club: c, budget: 1000, reputation: 45 }));
        return f.wages / Math.max(1, f.estRevenue);
      })
      .sort((a, b) => a - b);
    const median = ratios[Math.floor(ratios.length / 2)];
    expect(median).toBeGreaterThanOrEqual(0.72);
    expect(median).toBeLessThanOrEqual(0.95);
  });

  it('scrubs real stadium leaks from Base Mode Liverpool aliases while restoring DE/EN event accents', () => {
    const gameConstantsSrc = fs.readFileSync(path.resolve('src/data/gameConstants.ts'), 'utf8');
    const sliceEntry = (key: string) => {
      const start = gameConstantsSrc.indexOf(key);
      const end = gameConstantsSrc.indexOf('},', start);
      return gameConstantsSrc.slice(start, end);
    };
    const lbBlock = sliceEntry('"Liverpool Blue"');
    const lrBlock = sliceEntry('"Liverpool Red"');
    expect(lbBlock).not.toContain('Goodison Park');
    expect(lrBlock).not.toContain('Anfield');

    const eventsSrc = fs.readFileSync(path.resolve('src/data/randomEvents.ts'), 'utf8');
    for (const typo of ['GALCTICO', 'Bernabu', 'MNCHEN', 'Spektakulr', 'Mentalitt', 'Tempofuball', 'Stehpltze']) {
      expect(eventsSrc).not.toContain(typo);
    }
  });

  it('breaks 15-season single-leader monopolies in GER and FRA AI simulations', () => {
    for (const country of ['GER', 'FRA'] as const) {
      const seenLeaders = new Set<string>();
      for (let run = 0; run < 3; run++) {
        let clubs = ALL_CLUBS.map((c) => ({ ...c }));
        const userClub = clubs.find((c) => c.country === country && c.tier === 3) || clubs.find((c) => c.country === 'GER' && c.tier === 4)!;
        for (let yr = 2026; yr < 2041; yr++) {
          const sim = simulateAiLeagues(clubs, userClub.id, yr, []);
          const top = sim
            .filter((c) => c.country === country && c.tier === 1 && !c.isReserve)
            .sort((a, b) => b.baseOvr - a.baseOvr);
          if (top[0]) seenLeaders.add(top[0].name);
          clubs = sim.map((c) => ({ ...c }));
        }
      }
      expect(seenLeaders.size).toBeGreaterThanOrEqual(2);
    }
  }, 15000);

  it('keeps modal backdrops above header dropdowns with role="dialog" and Escape coverage', () => {
    const compDir = path.resolve('src/components');
    const modalFiles = fs.readdirSync(compDir).filter((f) => f.endsWith('Modal.tsx') || f === 'CareerSummary.tsx');
    for (const f of modalFiles) {
      const src = fs.readFileSync(path.join(compDir, f), 'utf8');
      expect(src, `${f} should not leave fixed inset-0 on z-50`).not.toMatch(/fixed\s+inset-0[^>]*\bz-50\b/);
      expect(src, `${f} should expose role="dialog"`).toMatch(/role=(?:"dialog"|\{)/);
    }

    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    expect(appSrc).toContain('if (showImpactModal) { setShowImpactModal(false); return; }');
    expect(appSrc).toContain('if (showJobMarketModal) { setShowJobMarketModal(false); return; }');
    expect(appSrc).toContain('if (showLedgerModal) { setShowLedgerModal(false); return; }');
    expect(appSrc).toContain('if (showOvrModal) { setShowOvrModal(false); return; }');
  });

  it('bills promoted youth call-ups above 24 players at rookie wages while preserving 95+ OVR gravity', () => {
    const eliteGer = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 1 && !c.isReserve && c.baseOvr >= 80)!;
    expect(eliteGer).toBeTruthy();

    const base24 = calculateClubFinancials(
      makeState({ club: { ...eliteGer, baseOvr: 97, squadSize: 24 }, academyCallUpsThisSeason: 0 })
    );
    const youth26 = calculateClubFinancials(
      makeState({ club: { ...eliteGer, baseOvr: 97, squadSize: 26 }, academyCallUpsThisSeason: 2 })
    );
    const senior26 = calculateClubFinancials(
      makeState({ club: { ...eliteGer, baseOvr: 97, squadSize: 26 }, academyCallUpsThisSeason: 0 })
    );

    const youthDelta = youth26.wages - base24.wages;
    const seniorDelta = senior26.wages - base24.wages;
    expect(youthDelta).toBeGreaterThanOrEqual(0);
    expect(youthDelta).toBeLessThan(seniorDelta * 0.45);
    expect(youth26.wages).toBeLessThan(senior26.wages);
  });

  it('prevents +4 OVR youth breakthroughs from spiking Scottish Premiership wage bills and delivers realistic UEFA CL payouts', () => {
    const celtic = ALL_CLUBS.find((c) => c.country === 'SCO' && c.name === 'Glasgow Green')!;
    const hearts = ALL_CLUBS.find((c) => c.country === 'SCO' && c.name === 'Edinburgh Maroon')!;
    expect(celtic).toBeTruthy();
    expect(hearts).toBeTruthy();

    const heartsBase = calculateClubFinancials(
      makeState({ club: { ...hearts, squadSize: 24, academyLevel: 2, medicalLevel: 1 }, budget: 5000, seasonCount: 2 })
    );
    const heartsYouth2 = calculateClubFinancials(
      makeState({
        club: { ...hearts, baseOvr: hearts.baseOvr + 8, squadSize: 26, academyLevel: 2, medicalLevel: 1 },
        budget: 5000,
        seasonCount: 2,
        academyCallUpsThisSeason: 2,
        academyOvrGainThisSeason: 8,
      })
    );
    const heartsSenior2 = calculateClubFinancials(
      makeState({
        club: { ...hearts, baseOvr: hearts.baseOvr + 8, squadSize: 26, academyLevel: 2, medicalLevel: 1 },
        budget: 5000,
        seasonCount: 2,
        academyCallUpsThisSeason: 0,
        academyOvrGainThisSeason: 0,
      })
    );
    // Homegrown youth jump must be dramatically lower than buying +8 OVR on the senior market
    expect(heartsYouth2.pureWages - heartsBase.pureWages).toBeLessThan((heartsSenior2.pureWages - heartsBase.pureWages) * 0.35);
    expect(heartsYouth2.pureWages / heartsBase.pureWages).toBeLessThan(1.2);

    // UEFA CL payout for Scotland must be meaningful (~€15M), not cMult-crushed (~€3M)
    const celticNoEur = calculateClubFinancials(
      makeState({ club: { ...celtic, squadSize: 24 }, budget: 15000, seasonCount: 2, euroStatus: null })
    );
    const celticCl = calculateClubFinancials(
      makeState({ club: { ...celtic, squadSize: 24 }, budget: 15000, seasonCount: 2, euroStatus: 'CL' })
    );
    expect(celticCl.estRevenue - celticNoEur.estRevenue).toBeGreaterThanOrEqual(14000);
  });
});


