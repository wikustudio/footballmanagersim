import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStadiumAtmosphereScene,
  computeMeetCanvasTransform,
  evaluateCameraFlash,
  evaluateFanMotion,
  evaluateFlagWave,
  evaluateSmokePuff,
  StadiumAtmosphereLayoutInput,
} from './stadiumAtmosphereEngine';

const mockProject = (u: number, v: number, z = 0) => ({
  x: 400 + (u - v) * 0.72,
  y: 255 + (u + v) * 0.36 - z * 0.85,
});

const baseInput: StadiumAtmosphereLayoutInput = {
  emptyBowl: false,
  isMatchdayActive: true,
  isDaytime: true,
  occPct: 95,
  stadiumPolicy: 'balanced',
  capacity: 53400,
  isRoundedBowl: true,
  isAmateurGround: false,
  isSemiProGround: false,
  isBomboneraLayout: false,
  hasHomeEndStand: true,
  hasAwayEndStand: true,
  hasBottomStand: true,
  hasCorners: true,
  standBaseU: 196,
  standBaseV: 118,
  standDepth: 66,
  straightHalfU: 146,
  straightHalfV: 72,
  topStandHalfU: 146,
  homeStandHalfV: 72,
  bowlInnerR: 48,
  tierHeight: 62,
  rightTierHeight: 54,
  fgTierHeight: 46,
  homeCurvaFill: 0.96,
  awayEndFill: 0.9,
  topSidelineFill: 0.95,
  bottomFill: 0.94,
  homePrimary: '#6CABDD',
  homeSecondary: '#FFFFFF',
  homeTertiary: '#1C2C5B',
  awayPrimary: '#EF4444',
  awaySecondary: '#FFFFFF',
  smokePrimary: '#6CABDD',
  smokeSecondary: '#FFFFFF',
  pyroActive: true,
  pyroBoost: false,
  creativeFanSectionsEnabled: true,
  hasTickerConfetti: true,
  project: mockProject,
};

test('emptyBowl returns completely empty atmosphere scene', () => {
  const scene = buildStadiumAtmosphereScene({ ...baseInput, emptyBowl: true });
  assert.equal(scene.backFans.length, 0);
  assert.equal(scene.frontFans.length, 0);
  assert.equal(scene.flags.length, 0);
  assert.equal(scene.pyros.length, 0);
  assert.equal(scene.flashes.length, 0);
  assert.equal(scene.confetti.length, 0);
  assert.equal(scene.ledSegments.length, 0);
});

test('matchday scene populates vibrant fans across all stands, flags, pyro, flashes, confetti, and LED sweep', () => {
  const scene = buildStadiumAtmosphereScene(baseInput);
  assert.ok(scene.backFans.length >= 120, `Expected >= 120 back fans, got ${scene.backFans.length}`);
  assert.ok(scene.frontFans.length >= 40, `Expected >= 40 front fans, got ${scene.frontFans.length}`);
  assert.ok(scene.flags.length >= 6, `Expected >= 6 waving flags, got ${scene.flags.length}`);
  assert.ok(scene.pyros.length >= 2, `Expected >= 2 pyro emitters, got ${scene.pyros.length}`);
  assert.ok(scene.flashes.length >= 10, `Expected >= 10 camera flashes, got ${scene.flashes.length}`);
  assert.ok(scene.confetti.length >= 16, `Expected >= 16 confetti pieces, got ${scene.confetti.length}`);
  assert.ok(scene.ledSegments.length >= 12, `Expected >= 12 LED segments, got ${scene.ledSegments.length}`);
  assert.ok(scene.backFans.some((f) => f.hasScarf), 'Expected scarf-waving fans in back stands');
  assert.ok(scene.frontFans.some((f) => f.hasScarf), 'Expected scarf-waving fans in front stand');
});

test('La Bombonera omits foreground bottom-stand fans on sheer Palcos wall', () => {
  const scene = buildStadiumAtmosphereScene({ ...baseInput, isBomboneraLayout: true });
  assert.equal(scene.frontFans.length, 0);
  assert.ok(scene.backFans.length >= 120);
});

test('evaluateFanMotion increases vertical jump height on live and goal phases', () => {
  const scene = buildStadiumAtmosphereScene(baseInput);
  const fan = scene.backFans.find((f) => f.section === 'home' && f.hasScarf)!;
  let idleMaxJump = 0;
  let goalMaxJump = 0;
  for (let i = 0; i < 40; i++) {
    const t = i * 0.08;
    idleMaxJump = Math.max(idleMaxJump, -evaluateFanMotion(fan, t, false, false).dy);
    goalMaxJump = Math.max(goalMaxJump, -evaluateFanMotion(fan, t, true, true).dy);
  }
  assert.ok(idleMaxJump > 1.2, 'Idle fans should visibly bounce');
  assert.ok(goalMaxJump > idleMaxJump * 1.4, 'Goal celebrations should jump significantly higher');
});

test('evaluateFlagWave oscillates smoothly over time and respects direction', () => {
  const scene = buildStadiumAtmosphereScene(baseInput);
  const homeFlag = scene.flags.find((f) => f.dir === 1)!;
  const awayFlag = scene.flags.find((f) => f.dir === -1)!;
  const a = evaluateFlagWave(homeFlag, 0.0, false, false);
  const b = evaluateFlagWave(homeFlag, 0.4, false, false);
  assert.notEqual(a.tipY, b.tipY, 'Flag tip should oscillate over time');
  assert.ok(a.tipX > homeFlag.x, 'Home flag flies right');
  const awayWave = evaluateFlagWave(awayFlag, 0.2, false, false);
  assert.ok(awayWave.tipX < awayFlag.x, 'Away flag flies left');
});

test('evaluateSmokePuff rises above flare origin and dissipates smoothly', () => {
  const scene = buildStadiumAtmosphereScene(baseInput);
  const pyro = scene.pyros[0];
  const early = evaluateSmokePuff(pyro, 0, 6, 0.1, false);
  const mid = evaluateSmokePuff(pyro, 0, 6, 1.5, false);
  assert.ok(mid.y < early.y, 'Smoke puff must rise upward');
  assert.ok(mid.radius > early.radius, 'Smoke puff must expand as it rises');
  assert.ok(early.opacity > 0 && mid.opacity > 0);
});

test('evaluateCameraFlash produces brighter pulses at night than day', () => {
  const scene = buildStadiumAtmosphereScene(baseInput);
  const fl = scene.flashes[0];
  let maxDay = 0;
  let maxNight = 0;
  for (let i = 0; i < 60; i++) {
    const t = i * 0.06;
    maxDay = Math.max(maxDay, evaluateCameraFlash(fl, t, true, false, false));
    maxNight = Math.max(maxNight, evaluateCameraFlash(fl, t, false, false, false));
  }
  assert.ok(maxDay > 0.3, 'Daytime matches still show crisp camera glints');
  assert.ok(maxNight > maxDay, 'Night matches show brighter camera flashes');
});

test('computeMeetCanvasTransform preserves exact 800x500 SVG meet aspect ratio', () => {
  const wide = computeMeetCanvasTransform(1000, 500);
  assert.equal(wide.scale, 1);
  assert.equal(wide.offsetX, 100);
  assert.equal(wide.offsetY, 0);

  const tall = computeMeetCanvasTransform(800, 600);
  assert.equal(tall.scale, 1);
  assert.equal(tall.offsetX, 0);
  assert.equal(tall.offsetY, 50);
});
