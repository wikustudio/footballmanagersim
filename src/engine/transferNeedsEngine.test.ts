import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSquadProfileStatModifiers,
  evaluateTransferProfileFit,
  incrementSquadProfileBonus,
  normalizeTransferTargetProfile,
  resolveTeamTransferNeed,
} from './transferNeedsEngine';
import { computeSeasonPerformanceStats } from './seasonPerformanceStats';

test('default tactical recommendations match football DNA', () => {
  assert.equal(resolveTeamTransferNeed({ tactic: 'Tiki-Taka' }).recommendedId, 'ball_handlers');
  assert.equal(resolveTeamTransferNeed({ tactic: 'Gegenpressing' }).recommendedId, 'pressing_engines');
  assert.equal(resolveTeamTransferNeed({ tactic: 'Total Football' }).recommendedId, 'fluid_creators');
  assert.equal(resolveTeamTransferNeed({ tactic: 'Direct Counter' }).recommendedId, 'direct_finishers');
  assert.equal(resolveTeamTransferNeed({ tactic: 'Park the Bus' }).recommendedId, 'box_defenders');
});

test('normalizeTransferTargetProfile falls back to tactic default', () => {
  assert.equal(normalizeTransferTargetProfile(undefined, 'Tiki-Taka'), 'ball_handlers');
  assert.equal(normalizeTransferTargetProfile('invalid_profile', 'Park the Bus'), 'box_defenders');
  assert.equal(normalizeTransferTargetProfile('direct_finishers', 'Tiki-Taka'), 'direct_finishers');
});

test('recent performance stats override default recommendations for clear team needs', () => {
  const leaky = resolveTeamTransferNeed({
    tactic: 'Tiki-Taka',
    recentStats: { xgaDelta: -3.1, xgDelta: 0.5 },
  });
  assert.equal(leaky.recommendedId, 'box_defenders');
  assert.equal(leaky.secondaryId, 'ball_handlers');

  const wasteful = resolveTeamTransferNeed({
    tactic: 'Total Football',
    recentStats: { xgDelta: -3.0, xgaDelta: 0.4 },
  });
  assert.equal(wasteful.recommendedId, 'direct_finishers');
  assert.equal(wasteful.secondaryId, 'fluid_creators');

  const flatPress = resolveTeamTransferNeed({
    tactic: 'Total Football',
    tacticalPressing: 'high',
    recentStats: { ppda: 11.2, xgDelta: 0, xgaDelta: 0 },
  });
  assert.equal(flatPress.recommendedId, 'pressing_engines');
});

test('evaluateTransferProfileFit produces accurate risk and upside deltas', () => {
  const aligned = evaluateTransferProfileFit('ball_handlers', 'Tiki-Taka', 'balanced', 'mid');
  assert.equal(aligned.fit, 'aligned');
  assert.equal(aligned.flopRiskDelta, -0.08);
  assert.equal(aligned.upsideBonusDelta, 0.16);

  const clash = evaluateTransferProfileFit('box_defenders', 'Tiki-Taka', 'balanced', 'mid');
  assert.equal(clash.fit, 'clash');
  assert.equal(clash.flopRiskDelta, 0.1);
  assert.equal(clash.upsideBonusDelta, -0.06);

  const gapFill = evaluateTransferProfileFit('direct_finishers', 'Tiki-Taka', 'balanced', 'mid');
  assert.equal(gapFill.fit, 'complementary');
  assert.equal(gapFill.flopRiskDelta, 0);
  assert.equal(gapFill.upsideBonusDelta, 0.04);
});

test('incrementSquadProfileBonus caps at 3.0 and stat modifiers stay bounded', () => {
  let bonus = incrementSquadProfileBonus(undefined, 'ball_handlers', 1.25);
  assert.equal(bonus.ball_handlers, 1.25);
  bonus = incrementSquadProfileBonus(bonus, 'ball_handlers', 1.25);
  assert.equal(bonus.ball_handlers, 2.5);
  bonus = incrementSquadProfileBonus(bonus, 'ball_handlers', 1.25);
  assert.equal(bonus.ball_handlers, 3);

  const mods = computeSquadProfileStatModifiers({
    ball_handlers: 10,
    pressing_engines: 10,
    fluid_creators: 10,
    direct_finishers: 10,
    box_defenders: 10,
  });
  assert.ok(mods.possDelta <= 3.8 && mods.possDelta >= -1.8);
  assert.ok(mods.passAccDelta <= 2.8 && mods.passAccDelta >= -0.8);
  assert.ok(mods.ppdaDelta >= -1.5 && mods.ppdaDelta <= 0.8);
  assert.ok(mods.xgDelta <= 0.25 && mods.xgDelta >= -0.05);
  assert.ok(mods.xgaDelta >= -0.25 && mods.xgaDelta <= 0.05);
});

test('computeSeasonPerformanceStats reflects squadProfileBonus while respecting tactical clamps', () => {
  const baseInput = {
    year: 2027,
    tactic: 'Tiki-Taka',
    tacticalTempo: 'balanced' as const,
    tacticalPressing: 'mid' as const,
    played: 34,
    wins: 20,
    draws: 8,
    losses: 6,
    pts: 68,
    gf: 64,
    ga: 32,
    pos: 3,
    totalTeams: 18,
    phaseLabel: 'full' as const,
  };

  const withoutBonus = computeSeasonPerformanceStats(baseInput);
  const withBallHandlers = computeSeasonPerformanceStats({
    ...baseInput,
    squadProfileBonus: { ball_handlers: 2.5 },
  });
  assert.ok(withBallHandlers.avgPossessionPct > withoutBonus.avgPossessionPct);
  assert.ok(withBallHandlers.passAccuracyPct > withoutBonus.passAccuracyPct);

  const withDefenders = computeSeasonPerformanceStats({
    ...baseInput,
    squadProfileBonus: { box_defenders: 2.5 },
  });
  assert.ok(withDefenders.xgAgainstPerGame < withoutBonus.xgAgainstPerGame);

  const parkBusBoosted = computeSeasonPerformanceStats({
    ...baseInput,
    tactic: 'Park the Bus',
    squadProfileBonus: { ball_handlers: 3 },
  });
  assert.ok(parkBusBoosted.avgPossessionPct >= 24.5 && parkBusBoosted.avgPossessionPct <= 35.8);
  assert.equal(
    Math.round((parkBusBoosted.avgPossessionPct + parkBusBoosted.oppPossessionPct) * 10) / 10,
    100
  );
});

test('evaluateTransferProfileFit exposes clear red/yellow/green traffic-light urgency', () => {
  // Recommended target starts RED (Deeply Needed), moves to YELLOW (Improve), then GREEN (Good)
  const red = evaluateTransferProfileFit('ball_handlers', 'Tiki-Taka', 'balanced', 'mid', {
    units: 0,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(red.urgency, 'red');
  assert.equal(red.urgencyShort, 'Needed');
  assert.equal(red.urgencyLabel, 'Deeply Needed');

  const yellow = evaluateTransferProfileFit('ball_handlers', 'Tiki-Taka', 'balanced', 'mid', {
    units: 1.25,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(yellow.urgency, 'yellow');
  assert.equal(yellow.urgencyShort, 'Improve');
  assert.equal(yellow.urgencyLabel, 'Could Be Better');

  const green = evaluateTransferProfileFit('ball_handlers', 'Tiki-Taka', 'balanced', 'mid', {
    units: 2.0,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(green.urgency, 'green');
  assert.equal(green.urgencyShort, 'Good');
  assert.equal(green.urgencyLabel, 'Good');

  // Secondary aligned profile starts red under 0.75 units and transitions to yellow at 1.0
  const secondaryLow = evaluateTransferProfileFit('fluid_creators', 'Tiki-Taka', 'balanced', 'mid', {
    units: 0.5,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(secondaryLow.urgency, 'red');

  const secondaryPartial = evaluateTransferProfileFit('fluid_creators', 'Tiki-Taka', 'balanced', 'mid', {
    units: 1.0,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(secondaryPartial.urgency, 'yellow');

  // Complementary secondary need is yellow before hitting 2.0 units
  const secondaryComp = evaluateTransferProfileFit('direct_finishers', 'Tiki-Taka', 'balanced', 'mid', {
    units: 0.5,
    recommendedId: 'ball_handlers',
    secondaryId: 'direct_finishers',
  });
  assert.equal(secondaryComp.urgency, 'yellow');

  // Non-needed clash profile is already green (not deeply needed)
  const clash = evaluateTransferProfileFit('box_defenders', 'Tiki-Taka', 'balanced', 'mid', {
    units: 0,
    recommendedId: 'ball_handlers',
    secondaryId: 'fluid_creators',
  });
  assert.equal(clash.urgency, 'green');
});

