import assert from 'node:assert/strict';
import test from 'node:test';
import { Coach } from '../types';
import {
  buildCoachScoutingProfile,
  compareCoachesByOutcome,
  resolveReputationTierLabel,
} from './coachScoutingEngine';

const makeCoach = (overrides: Partial<Coach>): Coach => ({
  id: 'c_base',
  name: 'Test Manager',
  style: 'Total Football',
  cost: 1200,
  ovrBoost: 2,
  repReq: 55,
  winRate: 52,
  strength: 'Balanced',
  weakness: 'None',
  country: 'GER',
  nationality: 'GER',
  contractYearsLeft: 2,
  ...overrides,
});

test('buildCoachScoutingProfile is deterministic and respects tactical identity bounds', () => {
  const busCoach = makeCoach({
    id: 'c_bus',
    name: 'Marco Rossi',
    style: 'Park the Bus',
    ovrBoost: 2,
    strength: 'Defensive Wall',
  });
  const tikiCoach = makeCoach({
    id: 'c_tiki',
    name: 'Pep Clone',
    style: 'Tiki-Taka',
    ovrBoost: 4,
    strength: 'Attacking Flair',
  });

  const pBusA = buildCoachScoutingProfile(busCoach, { clubTactic: 'Park the Bus' });
  const pBusB = buildCoachScoutingProfile(busCoach, { clubTactic: 'Park the Bus' });
  assert.deepEqual(pBusA, pBusB);

  const pTiki = buildCoachScoutingProfile(tikiCoach, { clubTactic: 'Tiki-Taka' });

  assert.ok(
    pBusA.avgPossessionPct >= 25.0 && pBusA.avgPossessionPct <= 35.8,
    `Park the Bus coach possession ${pBusA.avgPossessionPct}% should stay in 25%-35.8% range`
  );
  assert.ok(pTiki.avgPossessionPct > pBusA.avgPossessionPct + 20);
  assert.ok(pTiki.ppda < pBusA.ppda);
  assert.ok(!pBusA.scoutingSummary.includes('OVR'), 'Scouting summary must not leak raw OVR');
  assert.ok(!pTiki.scoutingSummary.includes('OVR'), 'Scouting summary must not leak raw OVR');
});

test('youth specialist graduates higher share and rigid mismatch triggers clash warning', () => {
  const youthCoach = makeCoach({
    id: 'c_youth',
    name: 'Youth Mentor',
    style: 'Gegenpressing',
    coachArchetype: 'youth_visionary',
    strength: 'Youth Whisperer',
    hiddenAttributes: {
      youthNurturing: 19,
      discipline: 12,
      tacticalFlexibility: 14,
      motivationalDrive: 15,
      manManagement: 13,
      boardAlignment: 12,
    },
  });
  const apathyCoach = makeCoach({
    id: 'c_apathy',
    name: 'Old Guard',
    style: 'Defensive',
    weakness: 'Tactical Rigidity',
    hiddenAttributes: {
      youthNurturing: 6,
      discipline: 16,
      tacticalFlexibility: 7,
      motivationalDrive: 11,
      manManagement: 9,
      boardAlignment: 11,
    },
  });
  apathyCoach.weakness = 'Tactical Rigidity';

  const pYouth = buildCoachScoutingProfile(youthCoach, { clubTactic: 'Gegenpressing' });
  const pRigidClash = buildCoachScoutingProfile(apathyCoach, { clubTactic: 'Tiki-Taka' });

  assert.ok(pYouth.youthGradRate > pRigidClash.youthGradRate + 15);
  assert.equal(pYouth.hasSynergy, true);
  assert.equal(pRigidClash.squadFitLabel, 'Clash Risk');
  assert.equal(pRigidClash.squadFitTone, 'rose');
  assert.ok(pRigidClash.squadFitWarning && pRigidClash.squadFitWarning.includes('Tiki-Taka'));
});

test('compareCoachesByOutcome sorts across all market outcome keys and reputation tiers map cleanly', () => {
  const attackCoach = makeCoach({
    id: 'c_atk',
    style: 'Gegenpressing',
    ovrBoost: 5,
    winRate: 64,
    cost: 4000,
    repReq: 85,
    strength: 'Attacking Flair',
  });
  const defCoach = makeCoach({
    id: 'c_def',
    style: 'Defensive',
    ovrBoost: 2,
    winRate: 48,
    cost: 900,
    repReq: 35,
    strength: 'Defensive Wall',
  });

  const ctx = { clubTactic: 'Defensive' };
  assert.ok(compareCoachesByOutcome(defCoach, attackCoach, 'synergy', ctx) < 0);
  assert.ok(compareCoachesByOutcome(attackCoach, defCoach, 'ppg', ctx) < 0);
  assert.ok(compareCoachesByOutcome(attackCoach, defCoach, 'attack', ctx) < 0);
  assert.ok(compareCoachesByOutcome(defCoach, attackCoach, 'defense', ctx) < 0);
  assert.ok(compareCoachesByOutcome(attackCoach, defCoach, 'possession', ctx) < 0);
  assert.ok(compareCoachesByOutcome(defCoach, attackCoach, 'wage', ctx) < 0);
  assert.ok(compareCoachesByOutcome(defCoach, attackCoach, 'rep', ctx) < 0);

  assert.equal(resolveReputationTierLabel(88), 'World Elite');
  assert.equal(resolveReputationTierLabel(72), 'Continental');
  assert.equal(resolveReputationTierLabel(55), 'Top-Flight');
  assert.equal(resolveReputationTierLabel(35), 'Established');
  assert.equal(resolveReputationTierLabel(10), 'Emerging');
});
