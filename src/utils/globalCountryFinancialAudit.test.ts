import { readAppWithHooksSource } from '../testUtils/readAppSource';
import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  COUNTRIES,
  calculateClubFinancials,
  getAcademySolidarityDividendK,
  getCountryCurrency,
  getCountryMult,
  getCreditLimit,
  getLeagueInfo,
  getLeagueScaledVal,
  getLeagueStadiumRequirement,
  getLuxuryTaxThresholds,
  getMaxTier,
  getPrestigeCosts,
  getStartingBudget,
  setGlobalCurrencyCountry,
} from '../data/gameConstants';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import { generateBoardVision } from '../engine/boardVisionEngine';
import { generateCoachMarket } from '../engine/coachEngine';
import { calculateTreasuryYieldK } from '../engine/financialHealthEngine';
import { generateMidSeasonEvent } from '../engine/midSeasonEngine';
import { evaluatePrestigeUpgradeGuard } from '../engine/actionGuards';
import { calculateTrainingCompensationK } from '../engine/incubatorEngine';
import { calculateAcademySubLedger } from '../engine/subLedgerEngine';
import { parseAndNormalizeModBudget } from '../engine/moddingEngine';
import { YOUTH_ACADEMY_MILESTONES } from '../engine/seasonSimEngine';
import { Club, GameState, YouthProspect } from '../types';

const BASE_COUNTRIES = Object.keys(COUNTRIES);
const MOD_ONLY_COUNTRIES = Array.from(
  new Set(TEAMS.map((t) => t.country).filter((c): c is string => Boolean(c) && !COUNTRIES[c]))
);
const ALL_34_COUNTRIES = [...BASE_COUNTRIES, ...MOD_ONLY_COUNTRIES];
const CUSTOM_MOD_COUNTRIES = ['NED', 'XYZ'];

const NON_EURO_COUNTRIES = ALL_34_COUNTRIES.filter((c) => {
  const sym = getCountryCurrency(c).trim();
  return sym !== '€' && sym !== 'EUR';
});

function buildRepresentativeClub(country: string, tier: number): Club {
  const info = getLeagueInfo(tier, country);
  const matchingClubs = [...ALL_CLUBS, ...TEAMS].filter(
    (c) => (c.country || 'GER') === country && c.tier === tier
  );
  const avgStad = matchingClubs.length
    ? Math.round(matchingClubs.reduce((s, c) => s + (c.stadium || info.stadBase), 0) / matchingClubs.length)
    : info.stadBase;
  const avgFans = matchingClubs.length
    ? Math.round(
        matchingClubs.reduce((s, c) => s + (c.fanBase || Math.round(info.attBase * 2.5)), 0) / matchingClubs.length
      )
    : Math.max(1500, Math.round(info.attBase * 2.5));

  return {
    id: 900000 + tier,
    name: `${country} Tier ${tier} FC`,
    color: '#2563eb',
    country,
    tier,
    baseOvr: info.avgOvr,
    ovr: info.avgOvr,
    stadium: Math.max(avgStad, getLeagueStadiumRequirement(tier, country)),
    fanBase: avgFans,
    academyLevel: 1,
    medicalLevel: 1,
    currentBudget: getStartingBudget(tier, country),
    morale: 65,
  };
}

describe('Global Country & Mod-Country Financial Systems Audit', () => {
  it('verifies Season 2 operating solvency and finite math across all 21 base, 13 mod, and custom community countries', () => {
    const testedCountries = [...ALL_34_COUNTRIES, ...CUSTOM_MOD_COUNTRIES];
    expect(testedCountries.length).toBeGreaterThanOrEqual(36);

    for (const country of testedCountries) {
      const maxTier = Math.min(getMaxTier(country), 6);
      for (let tier = 1; tier <= maxTier; tier++) {
        const club = buildRepresentativeClub(country, tier);
        const fin = calculateClubFinancials({
          club,
          budget: club.currentBudget ?? 0,
          year: 2027,
          startYear: 2026,
          seasonCount: 2,
          isManaged: true,
        });

        expect(Number.isFinite(fin.estRevenue), `${country} T${tier} revenue finite`).toBe(true);
        expect(Number.isFinite(fin.wages), `${country} T${tier} wages finite`).toBe(true);
        expect(Number.isFinite(fin.net), `${country} T${tier} net finite`).toBe(true);
        expect(fin.estRevenue, `${country} T${tier} revenue > 0`).toBeGreaterThan(0);
        expect(fin.wages, `${country} T${tier} wages > 0`).toBeGreaterThan(0);
        expect(fin.net, `${country} T${tier} S2 operating net >= 0 (rev=${fin.estRevenue}, exp=${fin.wages})`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('scales custom community mod country fallback wages and TV prizes proportionally to getCountryMult', () => {
    const gerT1 = getLeagueInfo(1, 'GER');
    const islT1 = getLeagueInfo(1, 'ISL');
    const xyzT1 = getLeagueInfo(1, 'XYZ');
    const customMult = getCountryMult('ISL');

    expect(customMult).toBe(0.5);
    expect(islT1.wages).toBeLessThan(gerT1.wages);
    expect(islT1.wages).toBe(Math.round(gerT1.wages * customMult));
    expect(islT1.tvPrize).toBe(Math.round(gerT1.tvPrize * customMult));
    expect(xyzT1.wages).toBe(islT1.wages);
    expect(getLeagueStadiumRequirement(1, 'ISL')).toBeLessThan(getLeagueStadiumRequirement(1, 'GER'));

    // Official NED & BEL mod countries have dedicated financial multipliers and Tier 1 league configs
    expect(getCountryMult('NED')).toBe(0.30);
    expect(getCountryMult('BEL')).toBe(0.24);
    expect(getLeagueInfo(1, 'NED').name).toBe('Eredivisie');
    expect(getLeagueInfo(1, 'BEL').name).toBe('Jupiler Pro League');
  });

  it('ensures Tier 1 stadium requirements are realistic for all 21 base and 13 mod countries', () => {
    for (const country of ALL_34_COUNTRIES) {
      const t1Clubs = [...ALL_CLUBS, ...TEAMS].filter(
        (c) => (c.country || 'GER') === country && c.tier === 1
      );
      if (t1Clubs.length === 0) continue;
      const avgCap = Math.round(t1Clubs.reduce((s, c) => s + (c.stadium || 0), 0) / t1Clubs.length);
      const req = getLeagueStadiumRequirement(1, country);
      expect(
        req,
        `${country} T1 stadium req (${req}) should not exceed league avg stadium (${avgCap})`
      ).toBeLessThanOrEqual(avgCap);
    }
  });

  it('never leaks EUR/€ in Board Vision or Mid-Season Event copy for non-Euro base and mod countries', () => {
    // Deliberately leave global currency set to GER (€) to verify explicit country propagation
    setGlobalCurrencyCountry('GER');

    for (const country of NON_EURO_COUNTRIES) {
      const expectedSym = getCountryCurrency(country).trim();
      const club = buildRepresentativeClub(country, 1);

      // Test multiple vision rolls to cover reward and objective descriptions
      for (let i = 0; i < 6; i++) {
        const vision = generateBoardVision(club, 2026 + i);
        expect(vision.reward.desc, `${country} board vision reward uses ${expectedSym}`).toContain(expectedSym);
        expect(vision.reward.desc, `${country} board vision reward must not leak €`).not.toContain('€');

        for (const obj of vision.objectives) {
          if (obj.type === 'transfer_profit' || obj.type === 'hoard_cash') {
            expect(obj.unit, `${country} objective unit`).toBe(expectedSym);
            expect(obj.desc, `${country} objective desc must not leak €`).not.toContain('€');
            expect(obj.desc, `${country} objective desc uses ${expectedSym}`).toContain(expectedSym);
          }
        }
      }

      // Test mid-season money events across several rolls
      const mockState = {
        year: 2026,
        budget: club.currentBudget ?? 1000,
        club: { ...club, baseOvr: club.baseOvr - 5 },
      } as unknown as GameState;

      for (let i = 0; i < 20; i++) {
        const ev = generateMidSeasonEvent(mockState);
        if (!ev) continue;
        const getEn = (v?: string | { en: string }) => (typeof v === 'string' ? v : v?.en || '');
        const texts = [getEn(ev.opt1?.goodTxt), getEn(ev.opt2?.goodTxt)].filter(Boolean).join(' | ');
        if (ev.type === 'relegation_sponsors' || ev.type === 'midseason_injury' || ev.type === 'midseason_sponsor_bonus') {
          expect(texts, `${country} mid-season event (${ev.type}) must not leak €`).not.toContain('€');
          expect(texts, `${country} mid-season event (${ev.type}) uses ${expectedSym}`).toContain(expectedSym);
        }
      }
    }
  });

  it('scales Level 5 Academy Solidarity Dividend by country and tier and matches calculateClubFinancials', () => {
    expect(getAcademySolidarityDividendK('GER', 1)).toBe(1500);
    expect(getAcademySolidarityDividendK('GER', 5)).toBe(getLeagueScaledVal(5, 1500, 'GER'));
    expect(getAcademySolidarityDividendK('WAL', 1)).toBeLessThan(100);
    expect(getAcademySolidarityDividendK('IND', 1)).toBeLessThan(200);

    for (const [country, tier] of [
      ['ENG', 5],
      ['WAL', 1],
      ['IND', 1],
      ['CRO', 1],
      ['DEN', 1],
    ] as const) {
      const baseClub = buildRepresentativeClub(country, tier);
      const l4 = calculateClubFinancials({
        club: { ...baseClub, academyLevel: 4 },
        budget: 500,
        year: 2027,
        startYear: 2026,
        seasonCount: 2,
      });
      const l5 = calculateClubFinancials({
        club: { ...baseClub, academyLevel: 5 },
        budget: 500,
        year: 2027,
        startYear: 2026,
        seasonCount: 2,
      });
      expect(l5.estRevenue - l4.estRevenue).toBe(getAcademySolidarityDividendK(country, tier));
    }

    const l5Milestone = YOUTH_ACADEMY_MILESTONES.find((m) => m.level === 5);
    expect(l5Milestone?.badgeEn).not.toContain('€');
    expect(l5Milestone?.perkEn).not.toContain('€');
  });

  it('scales Prestige costs and action guards proportionally across rich, mid, and small/mod countries', () => {
    const ger = getPrestigeCosts('GER');
    const eng = getPrestigeCosts('ENG');
    const cro = getPrestigeCosts('CRO');
    const wal = getPrestigeCosts('WAL');

    expect(ger).toEqual({
      unlockThreshold: 100000,
      statue: 100000,
      stadium: 250000,
      feeder: 500000,
      immortality: 500000,
    });
    expect(eng.statue).toBe(160000);
    expect(cro.statue).toBeLessThan(ger.statue);
    expect(wal.statue).toBe(5000);

    // Guard uses the same country-scaled cost
    const croAllow = evaluatePrestigeUpgradeGuard(
      { budget: cro.statue, skillPoints: 0, prestigeUpgrades: {}, club: { country: 'CRO' } as Club },
      'statue'
    );
    const croBlock = evaluatePrestigeUpgradeGuard(
      { budget: cro.statue - 1, skillPoints: 0, prestigeUpgrades: {}, club: { country: 'CRO' } as Club },
      'statue'
    );
    expect(croAllow.allowed).toBe(true);
    expect(croBlock.allowed).toBe(false);
  });

  it('scales Luxury Tax, Training Compensation, Academy Sub-Ledger Benchmark, and Mod Budget Parser by country', () => {
    // 1. Luxury Tax scales by country economy
    const walRich = calculateClubFinancials({
      club: buildRepresentativeClub('WAL', 1),
      budget: 5000, // Above WAL 3000K threshold, well below GER 60000K threshold
      year: 2027,
      startYear: 2026,
      seasonCount: 2,
    });
    expect(walRich.luxuryTax).toBeGreaterThan(0);

    const engMid = calculateClubFinancials({
      club: buildRepresentativeClub('ENG', 1),
      budget: 80000, // Above GER 60M threshold, below ENG 96M threshold
      year: 2027,
      startYear: 2026,
      seasonCount: 2,
    });
    expect(engMid.luxuryTax).toBe(0);

    // 2. Training compensation scales down for small markets while preserving ARG export premium
    const prospect: YouthProspect = {
      id: 'yp_test',
      name: 'Test Wonderkid',
      boost: 4,
      timer: 0,
      type: 'generational',
      status: 'ready',
      age: 18,
    };
    const gerComp = calculateTrainingCompensationK(prospect, 1, 'GER');
    const argComp = calculateTrainingCompensationK(prospect, 1, 'ARG');
    const walComp = calculateTrainingCompensationK(prospect, 1, 'WAL');
    const indComp = calculateTrainingCompensationK(prospect, 1, 'IND');
    expect(argComp).toBeGreaterThan(gerComp);
    expect(walComp).toBeLessThan(gerComp * 0.1);
    expect(indComp).toBeLessThan(gerComp * 0.2);

    // 3. Sub-ledger benchmark scales by country & tier
    const gerBench = calculateAcademySubLedger({
      club: buildRepresentativeClub('GER', 1),
      seasonCount: 2,
    } as GameState).marketBenchmarkCostK;
    const indBench = calculateAcademySubLedger({
      club: buildRepresentativeClub('IND', 1),
      seasonCount: 2,
    } as GameState).marketBenchmarkCostK;
    expect(indBench).toBeLessThan(gerBench * 0.2);

    // 4. Mod budget parser does NOT misclassify small-market K budgets (e.g., 250 / 500) as shorthand millions
    expect(parseAndNormalizeModBudget(250, 1, 'IND')).toBe(250);
    expect(parseAndNormalizeModBudget(250, 1, 'CRO')).toBeLessThan(1000);
    expect(parseAndNormalizeModBudget(500, 1, 'CRO')).toBe(500);
    expect(parseAndNormalizeModBudget(250, 1, 'WAL')).toBe(250);
    expect(parseAndNormalizeModBudget(250, 1, 'SVK')).toBe(250);
    expect(parseAndNormalizeModBudget(103500, 1, 'ESP')).toBe(103500);
    expect(parseAndNormalizeModBudget(250000, 1, 'ENG')).toBe(250000);
  });

  it('enforces static source guards: zero 2-arg getLeagueScaledVal calls in App.tsx and proper scaling in modals', () => {
    const appSrc = readAppWithHooksSource();
    const marketingSrc = fs.readFileSync('src/components/MarketingModal.tsx', 'utf-8');

    // Count 2-arg getLeagueScaledVal calls in src/App.tsx
    const regex = /getLeagueScaledVal\(/g;
    let m: RegExpExecArray | null;
    const twoArgLines: number[] = [];
    while ((m = regex.exec(appSrc)) !== null) {
      let i = m.index + m[0].length;
      let depth = 1;
      let commas = 0;
      while (i < appSrc.length && depth > 0) {
        const ch = appSrc[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (ch === ',' && depth === 1) commas++;
        i++;
      }
      if (commas === 1) {
        twoArgLines.push(appSrc.slice(0, m.index).split('\n').length);
      }
    }

    expect(twoArgLines, `Unexpected 2-arg getLeagueScaledVal calls in src/App.tsx at lines ${twoArgLines.join(', ')}`).toEqual([]);
    expect(appSrc).toContain("setGlobalCurrencyCountry(selectedClub.country || 'GER');");
    expect(appSrc).toContain("setGlobalCurrencyCountry(resolvedNewClub.country || 'GER');");
    expect(appSrc).toContain('const cMultWindfall = getCountryMult(clubCountry);');
    expect(marketingSrc).toContain('const regionalCost = getLeagueScaledVal(tier, 250, country);');
    expect(marketingSrc).toContain('const continentalCost = getLeagueScaledVal(tier, 1000, country);');
    expect(marketingSrc).toContain('const globalTourCost = getLeagueScaledVal(1, 1500, country);');
  });

  it('simulates authentic Sporting Director economics: superclub CL reliance, relegation pressure, facility overbuilding, and zero transfer arbitrage', () => {
    // 1. Country-scaled Luxury Tax thresholds match calculateClubFinancials & LedgerModal
    expect(getLuxuryTaxThresholds('GER')).toEqual({ t1: 60000, t2: 150000, t3: 300000 });
    expect(getLuxuryTaxThresholds('ENG')).toEqual({ t1: 96000, t2: 240000, t3: 480000 });
    expect(getLuxuryTaxThresholds('WAL')).toEqual({ t1: 3000, t2: 7500, t3: 15000 });
    const ledgerSrc = fs.readFileSync('src/components/LedgerModal.tsx', 'utf-8');
    expect(ledgerSrc).toContain('getLuxuryTaxThresholds(clubCountry)');
    expect(ledgerSrc).toContain('ledger-squad-cost-ratio');

    // 2. Global superclubs (Real Madrid, PSG, Man City) are sustainable WITH Champions League,
    //    but suffer genuine operating deficits when missing Champions League
    for (const clubName of ['Madrid Blanco', 'Paris', 'Manchester Blue']) {
      const club = ALL_CLUBS.find((c) => c.name === clubName);
      expect(club, `${clubName} exists`).toBeDefined();
      const finNoEur = calculateClubFinancials({
        club: { ...club!, academyLevel: 1, medicalLevel: 1, squadSize: 24 },
        budget: 25000,
        isManaged: true,
        seasonCount: 2,
      });
      const finCL = calculateClubFinancials({
        club: { ...club!, academyLevel: 1, medicalLevel: 1, squadSize: 24 },
        budget: 25000,
        isManaged: true,
        seasonCount: 2,
        euroStatus: 'CL',
      });
      expect(finCL.net, `${clubName} sustainable with CL`).toBeGreaterThan(0);
      expect(finNoEur.net, `${clubName} faces real FFP pressure without CL`).toBeLessThan(0);
      expect(finCL.net - finNoEur.net, `${clubName} CL windfall meaningfully lifts margin`).toBeGreaterThan(30000);
    }

    // 3. Relegation shock: a Tier 1 club relegated to Tier 2 keeping its Tier 1 OVR suffers a higher wage/rev ratio & lower profit
    const gerMid = ALL_CLUBS.find((c) => c.name === 'Weser Bremen')!;
    const gerT1 = calculateClubFinancials({
      club: { ...gerMid, academyLevel: 2, medicalLevel: 2, squadSize: 24 },
      budget: 15000,
      isManaged: true,
      seasonCount: 2,
    });
    const gerRelT2 = calculateClubFinancials({
      club: { ...gerMid, tier: 2, academyLevel: 2, medicalLevel: 2, squadSize: 24 },
      budget: 15000,
      isManaged: true,
      seasonCount: 3,
    });
    expect(gerRelT2.estRevenue).toBeLessThan(gerT1.estRevenue * 0.55);
    expect(gerRelT2.pureWages / gerRelT2.estRevenue).toBeGreaterThan(gerT1.pureWages / gerT1.estRevenue);
    expect(gerRelT2.net).toBeLessThan(gerT1.net * 0.5);

    // 4. Overbuilding punishment: Tier 5 club prematurely building L5/L5 facilities + bloated OVR runs a real operating deficit
    const engT5 = ALL_CLUBS.filter((c) => c.country === 'ENG' && c.tier === 5).sort((a, b) => a.baseOvr - b.baseOvr)[0]!;
    const t5Lean = calculateClubFinancials({
      club: { ...engT5, academyLevel: 1, medicalLevel: 1, squadSize: 24 },
      budget: 100,
      isManaged: true,
      seasonCount: 2,
    });
    const t5Overbuilt = calculateClubFinancials({
      club: { ...engT5, baseOvr: engT5.baseOvr + 10, academyLevel: 5, medicalLevel: 5, squadSize: 24 },
      budget: 100,
      isManaged: true,
      seasonCount: 2,
    });
    expect(t5Lean.net).toBeGreaterThanOrEqual(0);
    expect(t5Overbuilt.net).toBeLessThan(0);

    // 5. USA Tier 2 starting clubs remain baseline-solvent in Season 2 (no false over-division wage penalty)
    const usaT2Clubs = ALL_CLUBS.filter((c) => c.country === 'USA' && c.tier === 2);
    expect(usaT2Clubs.length).toBeGreaterThan(10);
    for (const c of usaT2Clubs) {
      const fin = calculateClubFinancials({
        club: { ...c, academyLevel: 1, medicalLevel: 1, squadSize: 24 },
        budget: 1000,
        isManaged: true,
        seasonCount: 2,
      });
      expect(fin.net, `USA T2 ${c.name} baseline solvent`).toBeGreaterThanOrEqual(0);
    }

    // 6. Zero buy/sell player transfer arbitrage in England (no double engMult on sales)
    const appSrc = readAppWithHooksSource();
    expect(appSrc).not.toContain("const engMult = country === 'ENG' ? 1.3 : 1.0;");
    expect(getLeagueScaledVal(1, 12000, 'ENG')).toBeLessThan(getLeagueScaledVal(1, 15000, 'ENG'));

    // 7. Appointing an elite head coach (+2 OVR tactical boost) does not trigger phantom player-wage spikes
    const manBlue = ALL_CLUBS.find((c) => c.name === 'Manchester Blue')!;
    const manBlueBase = calculateClubFinancials({
      club: { ...manBlue, academyLevel: 5, medicalLevel: 5, squadSize: 24 },
      budget: 60000,
      isManaged: true,
      seasonCount: 2,
      euroStatus: 'CL',
    });
    const manBlueWithCoach = calculateClubFinancials({
      club: { ...manBlue, baseOvr: manBlue.baseOvr + 2, academyLevel: 5, medicalLevel: 5, squadSize: 24 },
      budget: 60000,
      isManaged: true,
      seasonCount: 2,
      euroStatus: 'CL',
      currentCoach: { appliedOvrBoost: 2 },
    });
    expect(manBlueWithCoach.pureWages).toBe(manBlueBase.pureWages);
    expect(manBlueWithCoach.net).toBeGreaterThan(0);
  });

  it('prevents small-market and grassroots budget inversions across all base and mod clubs', () => {
    // Specific regression values that previously inverted (poorer club clamped to 5M/7.5M/15M/375K/100K)
    expect(parseAndNormalizeModBudget(220000, 1, 'WAL')).toBe(220);
    expect(parseAndNormalizeModBudget(85000, 1, 'WAL')).toBe(85);
    expect(parseAndNormalizeModBudget(650000, 1, 'WAL')).toBe(650);
    expect(parseAndNormalizeModBudget(200000, 1, 'CAN')).toBe(200);
    expect(parseAndNormalizeModBudget(150000, 1, 'AUS')).toBe(180);
    expect(parseAndNormalizeModBudget(20000, 5, 'POR')).toBe(20);
    expect(parseAndNormalizeModBudget(420, 10, 'GER')).toBe(1);
    expect(parseAndNormalizeModBudget(300, 11, 'GER')).toBe(1);

    // Monotonicity check: within every (country, tier) across ALL_CLUBS and TEAMS,
    // a club with a higher raw currentBudget must never parse to a lower in-engine budget
    for (const dataset of [ALL_CLUBS, TEAMS]) {
      const grouped = new Map<string, typeof ALL_CLUBS>();
      for (const c of dataset) {
        const key = `${c.country || 'GER'}_T${c.tier}`;
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(c);
      }
      for (const [key, clubs] of grouped) {
        const parsed = clubs
          .map((c) => ({
            raw: c.currentBudget ?? 0,
            val: parseAndNormalizeModBudget(c.currentBudget, c.tier, c.country || 'GER'),
          }))
          .sort((a, b) => a.raw - b.raw);
        for (let i = 1; i < parsed.length; i++) {
          expect(parsed[i].val, `${key} budget monotonicity`).toBeGreaterThanOrEqual(parsed[i - 1].val);
        }
      }
    }
  });

  it('preserves rich-vs-poor starting budget differentiation and Year-2 solvency in all 21 base Tier 1 leagues', () => {
    const baseCountries = Array.from(new Set(ALL_CLUBS.map((c) => c.country || 'GER')));
    expect(baseCountries.length).toBe(21);

    for (const country of baseCountries) {
      const t1Clubs = ALL_CLUBS.filter((c) => c.country === country && c.tier === 1);
      expect(t1Clubs.length, `${country} T1 club count`).toBe(18);
      const parsed = t1Clubs.map((c) => parseAndNormalizeModBudget(c.currentBudget, 1, country));
      const uniqueBudgets = new Set(parsed).size;
      expect(uniqueBudgets, `${country} T1 must have genuine rich-vs-poor budget spread`).toBeGreaterThanOrEqual(7);

      // No non-Top-5 base Tier 1 club should be forced into a Year-2 operating deficit purely by Day-1 Luxury Tax
      if (!['ENG', 'ESP', 'FRA', 'GER', 'ITA'].includes(country)) {
        for (let i = 0; i < t1Clubs.length; i++) {
          const fin = calculateClubFinancials({
            club: { ...t1Clubs[i], academyLevel: 1, medicalLevel: 1, squadSize: 24 },
            budget: parsed[i],
            seasonCount: 2,
            year: 2027,
            startYear: 2026,
            isManaged: true,
          });
          expect(fin.net, `${country} T1 ${t1Clubs[i].name} Year-2 net`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('enforces realistic Tier 1-3 coach salary ceilings, country-aware treasury yield caps, and explicit modal currencies', () => {
    // Coach market salaries across all 34 countries must never exceed 85% of division squad payroll
    for (const country of ALL_34_COUNTRIES) {
      const lg = getLeagueInfo(1, country);
      for (let i = 0; i < 8; i++) {
        const coaches = generateCoachMarket(1, country, 95, 0);
        for (const coach of coaches) {
          expect(coach.cost, `${country} T1 coach ${coach.name} salary ceiling`).toBeLessThanOrEqual(
            Math.round(lg.wages * 0.85)
          );
        }
      }
    }

    // England's £96M luxury tax cap is honored for treasury yield when passed from calculateClubFinancials
    const engLimit = getCreditLimit(1, 'ENG');
    const engTaxT1 = getLuxuryTaxThresholds('ENG').t1;
    expect(engTaxT1).toBe(96000);
    expect(calculateTreasuryYieldK(96000, engLimit, engTaxT1)).toBe(3840);
    expect(calculateTreasuryYieldK(150000, engLimit, engTaxT1)).toBe(3840);
    // Default 2-arg call keeps €60M backward-compatible cap
    expect(calculateTreasuryYieldK(150000, getCreditLimit(1, 'GER'))).toBe(2400);

    // Cross-country modals explicitly pass the club's country currency to formatMoney
    const ledgerSrc = fs.readFileSync('src/components/LedgerModal.tsx', 'utf-8');
    expect(ledgerSrc).not.toContain('{formatMoney(state.bankLoan.principal)}');
    const jobSrc = fs.readFileSync('src/components/JobMarketModal.tsx', 'utf-8');
    expect(jobSrc).toContain("formatMoney(startingBudget, club.country || 'GER')");
    const eventSrc = fs.readFileSync('src/components/EventUI.tsx', 'utf-8');
    expect(eventSrc).toContain('formatMoney(displayBudget, countryCode)');
  });
});

