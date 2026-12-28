import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAcademyTierMeta,
  getFacilityInvestmentMultiplier,
  getMedicalTierMeta,
  resolveAcademyOperations,
  resolveAnnualYouthIntakeCycle,
  resolveMedicalOperations,
} from './facilitiesOperationsEngine';
import { YouthIntakeCycle } from '../types';

test('tier metadata maps 1-5 to realistic operational infrastructure names without raw Lvl wording', () => {
  const academyNames = [1, 2, 3, 4, 5].map((lvl) => getAcademyTierMeta(lvl).label);
  const medicalNames = [1, 2, 3, 4, 5].map((lvl) => getMedicalTierMeta(lvl).label);

  assert.deepEqual(academyNames, [
    'Basic Pitches',
    'Youth Wing',
    'Regional Hub',
    'National Centre',
    'Global Benchmark',
  ]);
  assert.deepEqual(medicalNames, [
    'Matchday Physio',
    'Club Clinic',
    'Sports Science Lab',
    'Performance Centre',
    'Elite Biomechanics Hub',
  ]);
  assert.ok(academyNames.every((n) => !/lvl|level/i.test(n)));
  assert.ok(medicalNames.every((n) => !/lvl|level/i.test(n)));
});

test('annual youth intake cycles are deterministic and include dry spells even at Global Benchmark', () => {
  const first = resolveAnnualYouthIntakeCycle({ year: 2028, clubId: 42, academyLevel: 5 });
  const second = resolveAnnualYouthIntakeCycle({ year: 2028, clubId: 42, academyLevel: 5 });
  assert.equal(first, second);

  const seen = new Set<YouthIntakeCycle>();
  for (let year = 2025; year < 2085; year++) {
    seen.add(resolveAnnualYouthIntakeCycle({ year, clubId: 101, academyLevel: 5 }));
  }
  assert.ok(seen.has('dry_spell'), 'Even top-tier academies must experience dry spells');
  assert.ok(seen.has('steady_crop'));
  assert.ok(seen.has('promising_class'));
  assert.ok(seen.has('golden_generation'));
});

test('academy operations enforce diminishing returns and realistic breakthrough cap even at peak setup', () => {
  const peakGolden = resolveAcademyOperations({
    academyLevel: 5,
    investment: 'ambitious',
    scoutingDialPct: 50,
    year: 2030,
    clubId: 7,
    existingIntakeYear: 2030,
    existingIntakeCycle: 'golden_generation',
    clubIdentity: 'wonderkid',
    hasTalentscoutSkill: true,
    coach: { name: 'Dev Guru', style: 'Total Football', strength: 'Youth Whisperer' },
  });
  const peakDry = resolveAcademyOperations({
    academyLevel: 5,
    investment: 'lean',
    scoutingDialPct: 0,
    year: 2030,
    clubId: 7,
    existingIntakeYear: 2030,
    existingIntakeCycle: 'dry_spell',
    coach: { name: 'Win Now', style: 'Defensive', weakness: 'Youth Apathy' },
  });

  assert.ok(peakGolden.starChancePct <= 34.0, `Star chance ${peakGolden.starChancePct}% must stay realistically capped`);
  assert.ok(peakGolden.topChancePct <= 56.0, `Top chance ${peakGolden.topChancePct}% must stay realistically capped`);
  assert.ok(peakGolden.pathwayScore > peakDry.pathwayScore + 25);
  assert.ok(peakGolden.starChancePct > peakDry.starChancePct * 3);
});

test('medical operations and investment multipliers respond to tactical intensity and schedule load', () => {
  assert.equal(getFacilityInvestmentMultiplier('lean'), 0.82);
  assert.equal(getFacilityInvestmentMultiplier('standard'), 1.0);
  assert.equal(getFacilityInvestmentMultiplier('ambitious'), 1.28);

  const stressed = resolveMedicalOperations({
    medicalLevel: 2,
    investment: 'lean',
    tactic: 'Gegenpressing',
    tacticalTempo: 'aggressive',
    tacticalPressing: 'high',
    activeFronts: 3,
    squadSize: 20,
    squadAvgAge: 28.5,
  });
  const protectedDept = resolveMedicalOperations({
    medicalLevel: 5,
    investment: 'ambitious',
    tactic: 'Park the Bus',
    tacticalTempo: 'cautious',
    tacticalPressing: 'low',
    activeFronts: 2,
    squadSize: 28,
    squadAvgAge: 24.5,
    cmoLevel: 3,
  });

  assert.ok(stressed.loadScore > protectedDept.loadScore + 20);
  assert.ok(protectedDept.recoverySpeedPct > stressed.recoverySpeedPct);
  assert.ok(protectedDept.injuryRiskReductionPct > stressed.injuryRiskReductionPct);
  assert.ok(protectedDept.reinjuryPreventionPct < 100, 'Medical department must never guarantee 100% immunity');
});
