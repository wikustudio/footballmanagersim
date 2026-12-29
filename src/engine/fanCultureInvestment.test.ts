import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAN_CULTURE_INVESTMENT_LEVELS,
  getFanCultureInvestmentCostK,
  getFanCultureInvestmentProfile,
  normalizeFanCultureInvestment,
} from './fanCultureInvestment';

test('normalizeFanCultureInvestment defaults invalid values to standard', () => {
  assert.equal(normalizeFanCultureInvestment(undefined), 'standard');
  assert.equal(normalizeFanCultureInvestment(null), 'standard');
  assert.equal(normalizeFanCultureInvestment('unknown'), 'standard');
  for (const lvl of FAN_CULTURE_INVESTMENT_LEVELS) {
    assert.equal(normalizeFanCultureInvestment(lvl), lvl);
  }
});

test('fan culture visual & gameplay multipliers increase monotonically from minimal to fortress', () => {
  const profiles = FAN_CULTURE_INVESTMENT_LEVELS.map((l) => getFanCultureInvestmentProfile(l));
  for (let i = 1; i < profiles.length; i++) {
    const prev = profiles[i - 1];
    const curr = profiles[i];
    assert.ok(curr.mainStandEnergyMult > prev.mainStandEnergyMult, `mainStandEnergyMult ${curr.level} > ${prev.level}`);
    assert.ok(curr.scarfBalanceMult > prev.scarfBalanceMult, `scarfBalanceMult ${curr.level} > ${prev.level}`);
    assert.ok(curr.flagCountMult > prev.flagCountMult, `flagCountMult ${curr.level} > ${prev.level}`);
    assert.ok(curr.sidelineFlagCount >= prev.sidelineFlagCount, `sidelineFlagCount ${curr.level} >= ${prev.level}`);
    assert.ok(curr.confettiIntensity > prev.confettiIntensity, `confettiIntensity ${curr.level} > ${prev.level}`);
    assert.ok(curr.fanGrowthMult > prev.fanGrowthMult, `fanGrowthMult ${curr.level} > ${prev.level}`);
    assert.ok(curr.attendanceLiftPct > prev.attendanceLiftPct, `attendanceLiftPct ${curr.level} > ${prev.level}`);
    assert.ok(curr.homePosBonus < prev.homePosBonus, `homePosBonus ${curr.level} stronger (more negative) than ${prev.level}`);
  }
});

test('fan culture annual cost scales authentically across tiers, countries, and reserve clubs', () => {
  // Minimal & standard never add surprise baseline cost
  assert.equal(getFanCultureInvestmentCostK('minimal', 1, 'GER'), 0);
  assert.equal(getFanCultureInvestmentCostK('standard', 1, 'GER'), 0);
  assert.equal(getFanCultureInvestmentCostK('fortress', 3, 'GER', true), 0);

  // Fortress > Passionate > 0 across all tiers
  const t1Pass = getFanCultureInvestmentCostK('passionate', 1, 'GER');
  const t1Fort = getFanCultureInvestmentCostK('fortress', 1, 'GER');
  const t4Pass = getFanCultureInvestmentCostK('passionate', 4, 'GER');
  const t11Pass = getFanCultureInvestmentCostK('passionate', 11, 'GER');

  assert.ok(t1Fort > t1Pass * 2, `Tier 1 fortress (${t1Fort}) > 2x passionate (${t1Pass})`);
  assert.ok(t1Pass > t4Pass * 5, `Tier 1 (${t1Pass}) scales far above Tier 4 (${t4Pass})`);
  assert.ok(t4Pass > t11Pass * 10, `Tier 4 (${t4Pass}) scales above Tier 11 (${t11Pass})`);
  assert.ok(t11Pass >= 1 && t11Pass <= 5, `Tier 11 RTG cost (${t11Pass}K) stays affordable`);

  // Country economy scaling: ENG > GER > POL
  const engCost = getFanCultureInvestmentCostK('fortress', 1, 'ENG');
  const gerCost = getFanCultureInvestmentCostK('fortress', 1, 'GER');
  const polCost = getFanCultureInvestmentCostK('fortress', 1, 'POL');
  assert.ok(engCost >= gerCost, `ENG (${engCost}) >= GER (${gerCost})`);
  assert.ok(gerCost > polCost, `GER (${gerCost}) > POL (${polCost})`);
});

test('fan culture investment and youth scouting intensity reconcile identically in calculateClubFinancials', async () => {
  const { calculateClubFinancials } = await import('../data/gameConstants');
  const makeState = (fanCultureInvestment: 'standard' | 'fortress', academyScoutingDial: number): any => ({
    isManaged: true,
    year: 2026,
    startYear: 2026,
    seasonCount: 2,
    budget: 25000,
    euroStatus: 'CL' as const,
    academyScoutingDial,
    fanCultureInvestment,
    club: {
      name: 'Prussia Dortmund',
      country: 'GER',
      tier: 1,
      baseOvr: 85,
      stadium: 81365,
      fanBase: 8000000,
      squadSize: 25,
      academyLevel: 4,
      medicalLevel: 4,
    },
  });

  const stdFin: any = calculateClubFinancials(makeState('standard', 0));
  const fin: any = calculateClubFinancials(makeState('fortress', 30));

  for (const key of ['estRevenue', 'wages', 'net', 'pureWages', 'stadiumOp', 'fanCultureCostK', 'academyOp', 'scoutingDialExtraK']) {
    assert.ok(Number.isFinite(fin[key]), `fin.${key} must be finite (got ${fin[key]})`);
  }

  assert.equal(stdFin.fanCultureCostK, 0, 'Standard fan culture carries 0 surcharge');
  assert.equal(stdFin.scoutingDialExtraK, 0, '0% scouting dial carries 0 surcharge');
  assert.ok(fin.fanCultureCostK > 0, `Fortress fan culture must carry an annual cost (got ${fin.fanCultureCostK})`);
  assert.ok(fin.scoutingDialExtraK > 0, `30% youth scouting dial must carry an annual surcharge (got ${fin.scoutingDialExtraK})`);
  assert.ok(fin.academyOp === stdFin.academyOp + fin.scoutingDialExtraK, 'academyOp includes scoutingDialExtraK');

  const ledgerExpenseSum =
    fin.pureWages +
    (fin.luxuryTax || 0) +
    fin.stadiumOp +
    fin.fanCultureCostK +
    fin.medicalOp +
    fin.academyOp +
    (fin.cSuiteSalary || 0) +
    (fin.severanceOp || 0) +
    (fin.debtInterest || 0) +
    (fin.bankLoanDebtService || 0) +
    (fin.corporateTax || 0) +
    (fin.shareholderDividend || 0) -
    (fin.campusUpkeepSavingsK || 0);

  assert.equal(
    ledgerExpenseSum,
    fin.wages,
    `Ledger itemized rows (${ledgerExpenseSum}) must equal Total Operating Expenses (${fin.wages}) down to the exact unit`
  );
  assert.equal(fin.estRevenue - ledgerExpenseSum, fin.net, 'Net margin must equal estRevenue - itemized ledger expenses');
});


