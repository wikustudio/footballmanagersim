import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceClubCoreSeason,
  ensureClubCore,
  getCoreCliffRisk,
  refreshOldestCoreSlot,
  replaceCoreSlotForSigning,
} from './squadCoreEngine';
import {
  computeSquadProfileWageInflationPct,
  getTransferProfileFeeMult,
} from './transferNeedsEngine';
import { applyLateEraChoice, evaluateLateEraEvent } from './lateEraEventsEngine';
import { generateTransferSaga } from './transferSagaEngine';

const sampleClub = {
  id: 42,
  name: 'Northbridge FC',
  country: 'ENG',
  tier: 1,
  baseOvr: 88,
  ovr: 88,
  stadium: 60000,
  fanBase: 180000,
  morale: 82,
} as any;

test('ensureClubCore deterministically initializes 3 named distinct core icons', () => {
  const coreA = ensureClubCore(undefined, sampleClub, 2027);
  const coreB = ensureClubCore(undefined, sampleClub, 2027);
  assert.equal(coreA.length, 3);
  assert.deepEqual(coreA.map((p) => p.name), coreB.map((p) => p.name));
  assert.deepEqual(coreA.map((p) => p.role), ['anchor', 'engine', 'talisman']);
  assert.equal(new Set(coreA.map((p) => p.name)).size, 3);
});

test('advanceClubCoreSeason ages players and triggers natural retirement succession', () => {
  const agingCore = ensureClubCore(undefined, sampleClub, 2027).map((p, idx) =>
    idx === 0 ? { ...p, age: 35, status: 'decline' as const } : { ...p, age: 26, status: 'prime' as const }
  );
  const res = advanceClubCoreSeason(agingCore, sampleClub, 2028, true);
  assert.equal(res.retirements.length, 1);
  assert.equal(res.retirements[0], agingCore[0].name);
  assert.ok(res.nextCore[0].age <= 24);
  assert.equal(res.nextCore[1].age, 27);
});

test('replaceCoreSlotForSigning routes scarce target profiles into matching spine slots', () => {
  const base = ensureClubCore(undefined, sampleClub, 2027);
  const striker = replaceCoreSlotForSigning({
    existing: base,
    club: sampleClub,
    year: 2028,
    targetProfileId: 'direct_finishers',
    ovrBoost: 2,
  });
  assert.equal(striker.signedPlayer.role, 'talisman');
  assert.equal(striker.nextCore.find((p) => p.role === 'talisman')?.name, striker.signedPlayer.name);

  const defender = replaceCoreSlotForSigning({
    existing: base,
    club: sampleClub,
    year: 2028,
    targetProfileId: 'box_defenders',
    ovrBoost: 1,
  });
  assert.equal(defender.signedPlayer.role, 'anchor');
});

test('demand-side scarcity fee multipliers and payroll premiums stay realistic and capped', () => {
  assert.ok(getTransferProfileFeeMult('direct_finishers') > getTransferProfileFeeMult('ball_handlers'));
  assert.ok(getTransferProfileFeeMult('ball_handlers') > getTransferProfileFeeMult('box_defenders'));
  assert.equal(getTransferProfileFeeMult('box_defenders'), 1.0);

  const moderateWage = computeSquadProfileWageInflationPct({ direct_finishers: 2, ball_handlers: 1 });
  assert.equal(moderateWage, 5.5);

  const cappedWage = computeSquadProfileWageInflationPct({
    direct_finishers: 10,
    ball_handlers: 10,
    fluid_creators: 10,
    pressing_engines: 10,
  });
  assert.equal(cappedWage, 12);
});

test('aging core cliff triggers on 2+ veterans and refreshes core cleanly on reset', () => {
  const veteranCore = ensureClubCore(undefined, sampleClub, 2034).map((p, idx) => ({
    ...p,
    age: idx < 2 ? 32 : 25,
    status: idx < 2 ? ('aging' as const) : ('prime' as const),
  }));
  const risk = getCoreCliffRisk(veteranCore);
  assert.equal(risk.isAtCliff, true);
  assert.equal(risk.agingCount, 2);

  const state: any = {
    club: sampleClub,
    clubCore: veteranCore,
    year: 2034,
    lastLateEraEventYear: 2030,
    activeLateEraEvent: null,
  };
  const evt = evaluateLateEraEvent({
    state,
    year: 2034,
    dynastyStreak: 3,
    stadiumCondition: 92,
    rivalSurge: null,
    triggeredNewSurge: false,
    seasonCount: 10,
    yearsAtClub: 9,
    seasonsAtPeakOvr: 5,
    roll01: 0.25,
  });
  assert.ok(evt);
  assert.equal(evt.type, 'aging_core_cliff');
  assert.ok(evt.summary.includes(veteranCore[0].name));

  const outcome = applyLateEraChoice(state, evt, 'youth_reset');
  assert.equal(outcome.ovrDelta, -2);
  assert.equal(outcome.refreshCoreSlot, true);

  const refreshed = refreshOldestCoreSlot(veteranCore, sampleClub, 2034);
  assert.notEqual(refreshed.arrivalName, refreshed.departedName);
});

test('new late-era disruptors apply sharp meaningful trade-offs', () => {
  const state: any = { club: sampleClub, year: 2036 };
  const mutinyEvt: any = {
    id: 'm1',
    type: 'dressing_room_mutiny',
    year: 2036,
    title: 'Dressing-Room Power Struggle',
    badge: 'Player Power',
    summary: 'Test',
    choices: [
      { id: 'purge_egos', label: 'Purge', effectTag: '', description: '', tone: 'rose' },
      { id: 'ride_it_out', label: 'Ignore', effectTag: '', description: '', tone: 'slate' },
    ],
  };
  const purge = applyLateEraChoice(state, mutinyEvt, 'purge_egos');
  assert.equal(purge.ovrDelta, -2);
  assert.equal(purge.refreshCoreSlot, true);

  const shockEvt: any = {
    id: 's1',
    type: 'broadcast_market_correction',
    year: 2036,
    title: 'Broadcast Rights Correction',
    badge: 'Financial Shock',
    summary: 'Test',
    choices: [
      { id: 'sell_to_comply', label: 'Sell', effectTag: '', description: '', tone: 'sky' },
    ],
  };
  const sell = applyLateEraChoice(state, shockEvt, 'sell_to_comply');
  assert.ok(sell.budgetDeltaK > 0);
  assert.equal(sell.ovrDelta, -2);
});

test('generateTransferSaga attaches named core icons and concise risk tags', () => {
  const core = ensureClubCore(undefined, sampleClub, 2029);
  const coreNames = new Set(core.map((p) => p.name));
  let sawCore = false;
  for (let i = 0; i < 20; i++) {
    const saga = generateTransferSaga(sampleClub, 'Westport United', core);
    assert.ok(saga.options.every((opt) => Boolean(opt.riskTag)));
    if (saga.isCoreIcon && coreNames.has(saga.playerName)) {
      sawCore = true;
    }
  }
  assert.equal(sawCore, true);
});
