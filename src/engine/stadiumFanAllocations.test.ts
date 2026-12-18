import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStadiumFanAllocationPolicy,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
  computeAwaySectionGeometryScale,
  computeUltrasAllocationScaleMultiplier,
  describeAwayAllocationEffect,
  describeUltrasAllocationEffect,
} from './clubCurvaScale';
import { computeStadiumArchitecture } from './liveSimVisualEngine';
import {
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  computeUltrasSectionTierScale,
  CrowdSection,
} from './stadiumWebGLCrowd';

function countSectionSeats(sectionBuf: Uint8Array, target: CrowdSection): number {
  let count = 0;
  for (let i = 0; i < sectionBuf.length; i++) {
    if (sectionBuf[i] === target) count++;
  }
  return count;
}

test('Country fan allocation policies gate away (5%-15%) and ultras scalers authentically', () => {
  for (const code of ['GER', 'ITA', 'POL', 'TUR', 'GRE', 'SRB', 'CRO', 'AUT', 'SWE']) {
    const p = getStadiumFanAllocationPolicy(code);
    assert.equal(p.awaySectionAllowed, true, `${code} allows away allocation`);
    assert.equal(p.awayMinPct, 5);
    assert.equal(p.awayMaxPct, 15);
    assert.equal(p.ultrasAllocationAllowed, true, `${code} allows ultras allocation`);
    assert.equal(p.ultrasMaxPct, 30, `${code} has 30% max ultras allocation`);
  }

  for (const code of ['FRA', 'SUI', 'NED', 'BEL', 'JPN', 'KOR', 'BRA']) {
    const p = getStadiumFanAllocationPolicy(code);
    assert.equal(p.awaySectionAllowed, true, `${code} allows away allocation`);
    assert.equal(p.ultrasAllocationAllowed, true, `${code} allows ultras allocation`);
    assert.equal(p.ultrasMaxPct, 25, `${code} has 25% max ultras allocation`);
  }

  for (const code of ['ESP', 'POR', 'SCO']) {
    const p = getStadiumFanAllocationPolicy(code);
    assert.equal(p.awaySectionAllowed, true, `${code} allows away allocation`);
    assert.equal(p.ultrasAllocationAllowed, true, `${code} allows ultras allocation`);
    assert.equal(p.ultrasMaxPct, 20, `${code} has 20% max ultras allocation`);
  }

  for (const code of ['ENG', 'WAL']) {
    const p = getStadiumFanAllocationPolicy(code);
    assert.equal(p.awaySectionAllowed, true, `${code} allows 5%-15% away end`);
    assert.equal(p.ultrasAllocationAllowed, false, `${code} does not show continental ultras scaler`);
  }

  const arg = getStadiumFanAllocationPolicy('ARG');
  assert.equal(arg.awaySectionAllowed, false, 'ARG domestic away ban disables away scaler');
  assert.equal(arg.ultrasAllocationAllowed, true, 'ARG allows ultras/barra allocation');
  assert.equal(arg.ultrasMaxPct, 30);

  for (const code of ['USA', 'CAN', 'AUS']) {
    const p = getStadiumFanAllocationPolicy(code);
    assert.equal(p.awaySectionAllowed, false, `${code} disables segregated away scaler`);
    assert.equal(p.ultrasAllocationAllowed, false, `${code} disables continental ultras scaler`);
  }
});

test('Clamping and effect labels respect bounds and zero-drift defaults', () => {
  assert.equal(resolveAwaySectionAllocationPct(undefined, 'GER'), 10);
  assert.equal(resolveAwaySectionAllocationPct(2, 'GER'), 5);
  assert.equal(resolveAwaySectionAllocationPct(25, 'GER'), 15);
  assert.equal(resolveAwaySectionAllocationPct(12, 'ENG'), 12);
  assert.equal(resolveAwaySectionAllocationPct(15, 'USA'), 10);

  assert.equal(resolveUltrasSectionAllocationPct(undefined, 'GER'), 18);
  assert.equal(resolveUltrasSectionAllocationPct(1, 'GER'), 5);
  assert.equal(resolveUltrasSectionAllocationPct(99, 'GER'), 30);
  assert.equal(resolveUltrasSectionAllocationPct(99, 'ESP'), 20);
  assert.equal(resolveUltrasSectionAllocationPct(99, 'FRA'), 25);

  // Zero-drift defaults when omitted
  const defaultAwayGeom = computeAwaySectionGeometryScale(undefined);
  const pct10AwayGeom = computeAwaySectionGeometryScale(10);
  assert.deepEqual(defaultAwayGeom, pct10AwayGeom);
  assert.equal(defaultAwayGeom.sidelineStartCf, 0.8);
  assert.equal(defaultAwayGeom.ovalHalfCos, 0.21);

  const defaultUltrasMult = computeUltrasAllocationScaleMultiplier(undefined, 'GER');
  assert.deepEqual(defaultUltrasMult, {
    spanMult: 1,
    depthMult: 1,
    propMult: 1,
    isMaxWall: false,
  });

  // Non-applicable country returns identity multiplier even if passed a number
  const engUltrasMult = computeUltrasAllocationScaleMultiplier(30, 'ENG');
  assert.equal(engUltrasMult.spanMult, 1);
  assert.equal(engUltrasMult.depthMult, 1);

  assert.equal(describeAwayAllocationEffect(5).badge, 'Tight Cage');
  assert.equal(describeAwayAllocationEffect(10).badge, 'League Standard');
  assert.equal(describeAwayAllocationEffect(15).badge, 'Expanded End');

  assert.equal(describeUltrasAllocationEffect(5, 30).badge, 'Compact Core');
  assert.equal(describeUltrasAllocationEffect(18, 30).badge, 'Balanced Curva');
  assert.equal(describeUltrasAllocationEffect(30, 30).badge, 'Full Wall');
});

test('3D rectangular and oval stadiums scale AwayEnd seat counts monotonically from 5% to 15%', () => {
  const rectArch = computeStadiumArchitecture(42000, 'english_box');
  const rectDims = computeStadiumDimensions3D(rectArch, false);

  const rect5 = buildStadiumSeatLayout(rectDims, 1, false, 'balanced', null, 5);
  const rect10 = buildStadiumSeatLayout(rectDims, 1, false, 'balanced', null, 10);
  const rect15 = buildStadiumSeatLayout(rectDims, 1, false, 'balanced', null, 15);

  const awayRect5 = countSectionSeats(rect5.section, CrowdSection.AwayEnd);
  const awayRect10 = countSectionSeats(rect10.section, CrowdSection.AwayEnd);
  const awayRect15 = countSectionSeats(rect15.section, CrowdSection.AwayEnd);

  assert.ok(awayRect5 > 0, `expected >0 away seats at 5%, got ${awayRect5}`);
  assert.ok(
    awayRect15 > awayRect10 && awayRect10 > awayRect5,
    `expected rectangular away seats 15% (${awayRect15}) > 10% (${awayRect10}) > 5% (${awayRect5})`
  );

  // Also test oval athletics bowl
  const ovalArch = computeStadiumArchitecture(68000, 'olympic_track');
  const ovalDims = computeStadiumDimensions3D(ovalArch, false);
  assert.equal(ovalDims.isOvalTrackBowl, true, 'expected oval track bowl');

  const oval5 = buildStadiumSeatLayout(ovalDims, 1, false, 'balanced', null, 5);
  const oval10 = buildStadiumSeatLayout(ovalDims, 1, false, 'balanced', null, 10);
  const oval15 = buildStadiumSeatLayout(ovalDims, 1, false, 'balanced', null, 15);

  const awayOval5 = countSectionSeats(oval5.section, CrowdSection.AwayEnd);
  const awayOval10 = countSectionSeats(oval10.section, CrowdSection.AwayEnd);
  const awayOval15 = countSectionSeats(oval15.section, CrowdSection.AwayEnd);

  assert.ok(awayOval5 > 0, `expected >0 oval away seats at 5%, got ${awayOval5}`);
  assert.ok(
    awayOval15 > awayOval10 && awayOval10 > awayOval5,
    `expected oval away seats 15% (${awayOval15}) > 10% (${awayOval10}) > 5% (${awayOval5})`
  );
});

test('3D Home Curva ultras tier scale grows monotonically with ultrasSectionAllocationPct in GER', () => {
  const clubBase = { country: 'GER', tier: 2, stadium: 35000, effectiveCapacity: 35000 };
  const p5 = computeUltrasSectionTierScale(2, false, 'balanced', {
    ...clubBase,
    ultrasSectionAllocationPct: 5,
  });
  const p18 = computeUltrasSectionTierScale(2, false, 'balanced', {
    ...clubBase,
    ultrasSectionAllocationPct: 18,
  });
  const p30 = computeUltrasSectionTierScale(2, false, 'balanced', {
    ...clubBase,
    ultrasSectionAllocationPct: 30,
  });

  assert.ok(
    p30.spanFrac > p18.spanFrac && p18.spanFrac > p5.spanFrac,
    `expected GER ultras spanFrac 30% (${p30.spanFrac}) > 18% (${p18.spanFrac}) > 5% (${p5.spanFrac})`
  );
  assert.ok(
    p30.depthFrac > p18.depthFrac && p18.depthFrac > p5.depthFrac,
    `expected GER ultras depthFrac 30% (${p30.depthFrac}) > 18% (${p18.depthFrac}) > 5% (${p5.depthFrac})`
  );
  assert.ok(
    p30.maxHomeFlags >= p18.maxHomeFlags && p18.maxHomeFlags >= p5.maxHomeFlags,
    `expected flags non-decreasing (${p5.maxHomeFlags} <= ${p18.maxHomeFlags} <= ${p30.maxHomeFlags})`
  );

  // Verify ENG club ignores ultrasSectionAllocationPct (zero change)
  const eng5 = computeUltrasSectionTierScale(2, false, 'balanced', {
    country: 'ENG',
    tier: 2,
    stadium: 30000,
    ultrasSectionAllocationPct: 5,
  });
  const eng30 = computeUltrasSectionTierScale(2, false, 'balanced', {
    country: 'ENG',
    tier: 2,
    stadium: 30000,
    ultrasSectionAllocationPct: 30,
  });
  assert.equal(eng5.spanFrac, eng30.spanFrac);
  assert.equal(eng5.depthFrac, eng30.depthFrac);
});
