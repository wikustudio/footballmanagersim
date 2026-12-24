import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSubJogTarget,
  resolveBallKidCount,
  resolveDugoutTierConfig,
  resolveFoulCardType,
  resolveGoalCelebrationStyle,
  resolvePitchWearProfile,
  shouldShowAerialBlimp,
  shouldShowVarMonitor,
} from './match3DAtmosphereDetails';

test('resolveDugoutTierConfig scales authentically from flagship glass down to grassroots wood', () => {
  const t1 = resolveDugoutTierConfig(1, false);
  assert.equal(t1.grade, 'flagship');
  assert.equal(t1.hasGlassSideWalls, true);
  assert.equal(t1.hasLedTrim, true);
  assert.equal(t1.hasBallBag, false);

  const t2 = resolveDugoutTierConfig(2, false);
  assert.equal(t2.grade, 'pro');
  assert.equal(t2.hasGlassSideWalls, true);
  assert.equal(t2.hasLedTrim, false);

  const t4 = resolveDugoutTierConfig(4, false);
  assert.equal(t4.grade, 'regional');
  assert.equal(t4.hasGlassSideWalls, false);
  assert.equal(t4.hasCorrugatedRoof, true);
  assert.equal(t4.hasBallBag, true);
  assert.equal(t4.hasTrainingCones, true);

  const t8 = resolveDugoutTierConfig(8, true);
  assert.equal(t8.grade, 'grassroots');
  assert.equal(t8.hasWoodenShelter, true);
  assert.equal(t8.hasGlassSideWalls, false);
  assert.equal(t8.hasWaterCrate, true);
  assert.ok(t8.roofWidth < t1.roofWidth);
});

test('resolvePitchWearProfile intensifies in lower tiers, late season, and rain', () => {
  const t1EarlyDry = resolvePitchWearProfile({ tier: 1, seasonProgress: 0.05, isRain: false });
  const t6LateRain = resolvePitchWearProfile({ tier: 6, seasonProgress: 0.9, isRain: true });

  assert.ok(t1EarlyDry.goalmouthOpacity < 0.08);
  assert.ok(t6LateRain.goalmouthOpacity > 0.45);
  assert.ok(t6LateRain.penaltySpotOpacity > t1EarlyDry.penaltySpotOpacity);
  assert.equal(t6LateRain.tintHex, '#5B4631');
});

test('upper-tier broadcast and event extras strictly gate by tier and context', () => {
  assert.equal(shouldShowVarMonitor(1, false), true);
  assert.equal(shouldShowVarMonitor(2, false), true);
  assert.equal(shouldShowVarMonitor(3, false), false);
  assert.equal(shouldShowVarMonitor(1, true), false);

  assert.equal(resolveBallKidCount(1, false), 6);
  assert.equal(resolveBallKidCount(2, false), 4);
  assert.equal(resolveBallKidCount(4, false), 0);
  assert.equal(resolveBallKidCount(1, true), 0);

  assert.equal(shouldShowAerialBlimp({ tier: 1, isDerby: true }), true);
  assert.equal(shouldShowAerialBlimp({ tier: 1, isWorldCup: true }), true);
  assert.equal(shouldShowAerialBlimp({ tier: 1, isDerby: false, isWorldCup: false }), false);
  assert.equal(shouldShowAerialBlimp({ tier: 2, isDerby: true }), false);
});

test('celebration styles, card colors, and active sub jog paths stay bounded and varied', () => {
  const styles = new Set([0, 1, 2, 3].map((s) => resolveGoalCelebrationStyle(s)));
  assert.deepEqual(
    [...styles].sort(),
    ['arms_up_run', 'corner_sprint', 'knee_slide', 'teammate_huddle']
  );

  assert.equal(resolveFoulCardType(0.3), 'yellow');
  assert.equal(resolveFoulCardType(0.92), 'red');

  const start = computeSubJogTarget({ progress01: 0, side: 'home', warmupZ: -11.5, pitchHalfZ: 10.5 });
  const wait = computeSubJogTarget({ progress01: 0.5, side: 'home', warmupZ: -11.5, pitchHalfZ: 10.5 });
  const back = computeSubJogTarget({ progress01: 1, side: 'home', warmupZ: -11.5, pitchHalfZ: 10.5 });

  assert.equal(start.x, -8.25);
  assert.equal(wait.x, -0.95);
  assert.equal(wait.facing, 0);
  assert.equal(back.x, -8.25);
});
