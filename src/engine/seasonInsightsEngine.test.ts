import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isCurrencyBoardObjective,
  formatBoardObjectiveTarget,
  formatBoardObjectiveProgress,
  getBoardObjectiveProgressPct,
} from './boardVisionEngine';
import {
  buildSeasonCausalInsights,
  buildAttendanceDrivers,
} from './seasonInsightsEngine';

describe('boardVisionEngine objective formatting helpers', () => {
  it('identifies currency objectives by type or symbol', () => {
    assert.equal(isCurrencyBoardObjective({ type: 'transfer_profit', unit: '€' }), true);
    assert.equal(isCurrencyBoardObjective({ type: 'hoard_cash', unit: '£' }), true);
    assert.equal(isCurrencyBoardObjective({ type: 'graduate_youth', unit: 'Players' }), false);
    assert.equal(isCurrencyBoardObjective({ type: 'avoid_relegation', unit: 'Seasons' }), false);
  });

  it('formats monetary objectives in thousands instead of raw integers', () => {
    assert.equal(
      formatBoardObjectiveTarget({ type: 'transfer_profit', targetValue: 20, unit: '€' }, 'GER'),
      '€20K'
    );
    assert.equal(
      formatBoardObjectiveProgress({ type: 'transfer_profit', currentValue: 12, targetValue: 20, unit: '€' }, 'GER'),
      '€12K of €20K'
    );
    assert.equal(
      formatBoardObjectiveTarget({ type: 'hoard_cash', targetValue: 15000, unit: '£' }, 'ENG'),
      '£15M'
    );
    assert.equal(
      formatBoardObjectiveTarget({ type: 'hoard_cash', targetValue: 2500, unit: '$' }, 'USA'),
      '$2.5M'
    );
  });

  it('formats non-currency units with clean singularization and level prefix', () => {
    assert.equal(
      formatBoardObjectiveTarget({ type: 'graduate_youth', targetValue: 1, unit: 'Players' }, 'GER'),
      '1 Player'
    );
    assert.equal(
      formatBoardObjectiveTarget({ type: 'graduate_youth', targetValue: 3, unit: 'Players' }, 'GER'),
      '3 Players'
    );
    assert.equal(
      formatBoardObjectiveTarget({ type: 'upgrade_facilities', targetValue: 2, unit: 'Level' }, 'GER'),
      'Level 2'
    );
    assert.equal(
      formatBoardObjectiveProgress({ type: 'upgrade_facilities', currentValue: 1, targetValue: 2, unit: 'Level' }, 'GER'),
      'Level 1 of 2'
    );
  });

  it('clamps completion percentages to 0..100', () => {
    assert.equal(getBoardObjectiveProgressPct({ currentValue: -5, targetValue: 20 }), 0);
    assert.equal(getBoardObjectiveProgressPct({ currentValue: 10, targetValue: 20 }), 50);
    assert.equal(getBoardObjectiveProgressPct({ currentValue: 40, targetValue: 20 }), 100);
    assert.equal(getBoardObjectiveProgressPct({ currentValue: 0, targetValue: 20, isCompleted: true }), 100);
  });
});

describe('seasonInsightsEngine causal narratives', () => {
  it('builds 4 grounded causal insights covering Squad, Crowd, Finance, and Board', () => {
    const items = buildSeasonCausalInsights({
      country: 'ENG',
      pos: 3,
      targetPos: 8,
      isPromoted: true,
      ovrDelta: 3,
      endOvr: 74,
      graduatedYouthsCount: 2,
      transfersIn: 3,
      transfersOut: 1,
      coachName: 'Graham',
      coachBoost: 2,
      avgAttendance: 18400,
      prevAttendance: 15200,
      stadiumCapacity: 19000,
      fillPct: 97,
      stadiumPolicy: 'ultras',
      netProfitK: 2400,
      revenueK: 14000,
      wagesK: 7000,
      matchdayIncomeK: 4200,
      endBudgetK: 6500,
      boardTrustAfter: 82,
      trustDelta: 12,
    });

    assert.equal(items.length, 4);
    assert.deepEqual(items.map((i) => i.category), ['Squad', 'Crowd', 'Finance', 'Board']);
    assert.match(items[0].headline, /\+3 OVR/);
    assert.match(items[0].cause, /Graham/);
    assert.match(items[0].cause, /2 academy graduates/);
    assert.match(items[1].headline, /\+21% YoY/);
    assert.match(items[1].cause, /promotion buzz/i);
    assert.match(items[2].headline, /£2\.4M/);
    assert.match(items[2].cause, /30% of income/);
    assert.match(items[3].headline, /82\/100 \(\+12\)/);
    assert.match(items[3].cause, /Promotion/);
  });

  it('handles closed-doors sanctions and negative debt states clearly', () => {
    const items = buildSeasonCausalInsights({
      country: 'GER',
      pos: 16,
      targetPos: 10,
      isRelegated: true,
      ovrDelta: -2,
      endOvr: 61,
      graduatedYouthsCount: 0,
      transfersIn: 0,
      transfersOut: 2,
      decayReasons: ['Veteran regression'],
      avgAttendance: 0,
      stadiumCapacity: 12000,
      fillPct: 0,
      isClosedDoors: true,
      netProfitK: -800,
      revenueK: 1200,
      wagesK: 1800,
      endBudgetK: -350,
      boardTrustAfter: 24,
      trustDelta: -18,
    });

    assert.equal(items[1].tone, 'negative');
    assert.match(items[1].headline, /closed-doors/i);
    assert.equal(items[2].tone, 'negative');
    assert.match(items[2].headline, /-€350K/);
    assert.match(items[2].cause, /150%/);
    assert.equal(items[3].tone, 'negative');
  });

  it('builds attendance drivers with sellout bottleneck and YoY comparison', () => {
    const result = buildAttendanceDrivers({
      currentAvgAtt: 19200,
      previousAvgAtt: 16000,
      capacity: 20000,
      policy: 'family',
      lastStatus: 'P',
      tier: 2,
      totalSupporters: 48000,
    });

    assert.equal(result.yoyDelta, 3200);
    assert.equal(result.yoyDeltaPct, 20);
    assert.match(result.summary, /Sellout pressure/i);
    assert.ok(result.drivers.some((d) => d.id === 'momentum' && d.tone === 'positive'));
    assert.ok(result.drivers.some((d) => d.id === 'capacity' && /96%/.test(d.label)));
    assert.ok(result.drivers.some((d) => d.id === 'policy' && /Grassroots/.test(d.label)));
  });

  it('explains closed-doors sanctions in attendance analytics', () => {
    const result = buildAttendanceDrivers({
      currentAvgAtt: 0,
      previousAvgAtt: 9000,
      capacity: 12000,
      policy: 'balanced',
      tier: 3,
      totalSupporters: 20000,
    });

    assert.equal(result.drivers.length, 1);
    assert.equal(result.drivers[0].id, 'sanction');
  });
});
