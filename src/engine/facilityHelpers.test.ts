import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFacilityUpkeepPreview,
  computeStadiumPolicyOvrTransition,
  getTotalSeasonFacilityProjects,
  matchesClubSafely,
  resolveSeasonGateRevenueK,
} from './facilityHelpers';
import { calculateClubFinancials } from '../data/gameConstants';
import { buildRareStadiumEvent } from './rareStadiumEventEngine';
import type { GameState } from '../types';

function makeMockState(overrides: Partial<GameState> = {}): GameState {
  return {
    year: 2027,
    startYear: 2026,
    seasonCount: 2,
    seasonPhase: 'start',
    isManaged: true,
    budget: 25000,
    club: {
      id: 19,
      name: 'FC Elbe Magdeburg',
      tier: 2,
      baseOvr: 76,
      ovr: 76,
      color: '005ca9',
      stadium: 30098,
      country: 'GER',
      fanBase: 400000,
      academyLevel: 1,
      medicalLevel: 1,
      morale: 80,
      squadSize: 24,
    },
    tactic: 'Gegenpressing',
    stadiumPolicy: 'balanced',
    ownership: '50+1',
    archetype: 'tactician',
    managerSkills: [],
    youthPipeline: [],
    history: [],
    ...overrides,
  } as GameState;
}

test('computeFacilityUpkeepPreview matches calculateClubFinancials exactly for medical & academy', () => {
  const base = makeMockState();
  const medPreview = computeFacilityUpkeepPreview(base, 'medical');
  const finL1 = calculateClubFinancials({ ...base, isManaged: true });
  const finL2 = calculateClubFinancials({
    ...base,
    isManaged: true,
    club: { ...base.club, medicalLevel: 2 },
  });

  assert.equal(medPreview.currentUpkeep, finL1.medicalOp);
  assert.equal(medPreview.newUpkeep, finL2.medicalOp);
  assert.ok(medPreview.newUpkeep > medPreview.currentUpkeep);

  const acadPreview = computeFacilityUpkeepPreview(base, 'academy');
  const finAcadL2 = calculateClubFinancials({
    ...base,
    isManaged: true,
    club: { ...base.club, academyLevel: 2 },
  });
  assert.equal(acadPreview.currentUpkeep, finL1.academyOp);
  assert.equal(acadPreview.newUpkeep, finAcadL2.academyOp);
});

test('computeFacilityUpkeepPreview handles max Level 5 cleanly', () => {
  const maxed = makeMockState({
    club: { ...makeMockState().club, academyLevel: 5, medicalLevel: 5 },
  });
  const preview = computeFacilityUpkeepPreview(maxed, 'academy');
  assert.equal(preview.isMax, true);
  assert.equal(preview.currentLevel, 5);
  assert.equal(preview.nextLevel, 5);
  assert.equal(preview.newUpkeep, preview.currentUpkeep);
});

test('getTotalSeasonFacilityProjects counts stadium + academy + medical projects consistently', () => {
  assert.equal(
    getTotalSeasonFacilityProjects({
      stadiumExpandedThisSeason: 1,
      academyUpgradedThisSeason: 1,
      medicalUpgradedThisSeason: 0,
      facilitiesUpgradedThisSeason: 2,
    }),
    2
  );
  assert.equal(
    getTotalSeasonFacilityProjects({
      stadiumExpandedThisSeason: 1,
      academyUpgradedThisSeason: 0,
      medicalUpgradedThisSeason: 0,
      facilitiesUpgradedThisSeason: 0,
    }),
    1
  );
});

test('matchesClubSafely avoids cross-country name collisions like Halifax ENG vs Halifax CAN', () => {
  const halifaxEng = { id: 804, name: 'Halifax Town', country: 'ENG' };
  const halifaxCan = { id: 2304, name: 'Halifax Town', country: 'CAN' };

  assert.equal(matchesClubSafely(halifaxEng, halifaxEng), true);
  assert.equal(matchesClubSafely(halifaxCan, halifaxEng), false);
  assert.equal(matchesClubSafely({ name: 'Halifax Town', country: 'ENG' }, halifaxEng), true);
});

test('computeStadiumPolicyOvrTransition preserves OVR 100 when toggling ultras on and off', () => {
  const enterAt100 = computeStadiumPolicyOvrTransition(100, 'balanced', 'ultras', 0);
  assert.equal(enterAt100.newBaseOvr, 100);
  assert.equal(enterAt100.delta, 0);
  assert.equal(enterAt100.nextUltrasOvrBonusDelta, 0);

  const leaveAt100 = computeStadiumPolicyOvrTransition(
    enterAt100.newBaseOvr,
    'ultras',
    'balanced',
    enterAt100.nextUltrasOvrBonusDelta
  );
  assert.equal(leaveAt100.newBaseOvr, 100, 'Leaving ultras after entering at OVR 100 must never drop to 99');
  assert.equal(leaveAt100.delta, 0);

  const enterNormal = computeStadiumPolicyOvrTransition(80, 'balanced', 'ultras', 0);
  assert.equal(enterNormal.newBaseOvr, 81);
  assert.equal(enterNormal.delta, 1);
  assert.equal(enterNormal.nextUltrasOvrBonusDelta, 1);

  const leaveNormal = computeStadiumPolicyOvrTransition(81, 'ultras', 'commercial', enterNormal.nextUltrasOvrBonusDelta);
  assert.equal(leaveNormal.newBaseOvr, 80);
  assert.equal(leaveNormal.delta, -1);
});

test('resolveSeasonGateRevenueK matches exact calculateClubFinancials matchdayIncomeK and recorded values', () => {
  const engT1State = makeMockState({
    club: {
      ...makeMockState().club,
      country: 'ENG',
      tier: 1,
      stadium: 60000,
      baseOvr: 86,
      ovr: 86,
      fanBase: 1800000,
    },
  });
  const fin = calculateClubFinancials({ ...engT1State, isManaged: true });

  assert.equal(resolveSeasonGateRevenueK(12345, engT1State, 1), 12345);
  assert.equal(resolveSeasonGateRevenueK(undefined, engT1State, 1), Math.round(fin.matchdayIncomeK));
  assert.equal(
    resolveSeasonGateRevenueK(
      undefined,
      engT1State,
      1,
      buildRareStadiumEvent('stadium_ban', {
        year: 2027,
        clubName: engT1State.club.name,
        country: 'ENG',
        triggerReason: 'Disciplinary sanction',
      })
    ),
    0
  );
});
