import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
  FAN_3D_METRICS,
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
  assert.equal(resolveAwaySectionAllocationPct(15, 'USA'), 3);
  assert.equal(resolveAwaySectionAllocationPct(15, 'CAN'), 3);
  assert.equal(resolveAwaySectionAllocationPct(15, 'AUS'), 3);
  assert.equal(resolveAwaySectionAllocationPct(15, 'ARG'), 2);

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

test('Tier 1 mega-arena scales BOTH Home Curva (5%-18%-30%) and Away Section (5%-10%-15%) cleanly in 3D without flatlining', () => {
  const megaArch = computeStadiumArchitecture(75024, 'continental_bowl');
  const megaDims = computeStadiumDimensions3D(megaArch, false);
  assert.equal(megaDims.hasUpperRing, true, '75k mega arena must be multi-tier');

  const clubBase = { country: 'GER', tier: 1, stadium: 75024, effectiveCapacity: 75024 };
  const layoutU5 = buildStadiumSeatLayout(megaDims, 1, false, 'balanced', { ...clubBase, ultrasSectionAllocationPct: 5 }, 5);
  const layoutU18 = buildStadiumSeatLayout(megaDims, 1, false, 'balanced', { ...clubBase, ultrasSectionAllocationPct: 18 }, 10);
  const layoutU30 = buildStadiumSeatLayout(megaDims, 1, false, 'balanced', { ...clubBase, ultrasSectionAllocationPct: 30 }, 15);

  // Home Curva standing terrace grows monotonically from compact lower pocket -> wide lower curva -> full multi-tier wall
  const h5 = layoutU5.homeStandingFootprint;
  const h18 = layoutU18.homeStandingFootprint;
  const h30 = layoutU30.homeStandingFootprint;
  assert.equal(h5.isFullHeight, false, '5% Ultras on multi-tier arena should stay lower tier');
  assert.equal(h18.isFullHeight, false, '18% default Ultras on multi-tier arena should leave upper tier headroom');
  assert.equal(h30.isFullHeight, true, '30% Max Ultras on multi-tier arena must expand into full multi-tier wall');
  assert.equal(h30.isFullWidth, true, '30% Max Ultras must span full Home End width');
  assert.ok(
    h30.standingSpan > h18.standingSpan && h18.standingSpan > h5.standingSpan,
    `expected Home Curva span 30% (${h30.standingSpan.toFixed(2)}) > 18% (${h18.standingSpan.toFixed(2)}) > 5% (${h5.standingSpan.toFixed(2)})`
  );

  const hc5 = countSectionSeats(layoutU5.section, CrowdSection.HomeCurva);
  const hc18 = countSectionSeats(layoutU18.section, CrowdSection.HomeCurva);
  const hc30 = countSectionSeats(layoutU30.section, CrowdSection.HomeCurva);
  assert.ok(
    hc30 > hc18 && hc18 > hc5,
    `expected Tier 1 HomeCurva seats 30% (${hc30}) > 18% (${hc18}) > 5% (${hc5})`
  );

  // Away Section grows monotonically from compact lower-tier cage (5%) -> full-height standard (10%) -> expanded end (15%)
  const a5 = layoutU5.awaySectionFootprint;
  const a10 = layoutU18.awaySectionFootprint;
  const a15 = layoutU30.awaySectionFootprint;
  assert.equal(a5.isFullHeight, false, '5% Away on multi-tier arena should occupy lower tier only');
  assert.equal(a10.isFullHeight, true, '10% Away on multi-tier arena should expand to full height');
  assert.equal(a15.isFullHeight, true, '15% Away on multi-tier arena should be full height');
  assert.ok(
    a15.awaySpanX > a10.awaySpanX && a10.awaySpanX > a5.awaySpanX,
    `expected Away spanX 15% (${a15.awaySpanX.toFixed(2)}) > 10% (${a10.awaySpanX.toFixed(2)}) > 5% (${a5.awaySpanX.toFixed(2)})`
  );
  // Divider stays well clear of central North player entrance tunnel (halfWidthX = 1.75)
  assert.ok(
    a15.dividerX > 2.0,
    `15% Away dividerX (${a15.dividerX.toFixed(2)}) must stay well clear of central player tunnel`
  );

  const away5 = countSectionSeats(layoutU5.section, CrowdSection.AwayEnd);
  const away10 = countSectionSeats(layoutU18.section, CrowdSection.AwayEnd);
  const away15 = countSectionSeats(layoutU30.section, CrowdSection.AwayEnd);
  assert.ok(
    away15 > away10 * 1.5 && away10 > away5 * 2.0,
    `expected clear Away seat scaling: 5% (${away5}) << 10% (${away10}) << 15% (${away15})`
  );
});

test('ArenaEvent3DModal forwards custom away and ultras section allocations to buildStadiumWebGLScene', () => {
  const modalSrc = fs.readFileSync('src/components/ArenaEvent3DModal.tsx', 'utf-8');
  assert.ok(
    modalSrc.includes('awaySectionAllocationPct: state.awaySectionAllocationPct'),
    'ArenaEvent3DModal must pass state.awaySectionAllocationPct into buildStadiumWebGLScene'
  );
  assert.ok(
    modalSrc.includes('ultrasSectionAllocationPct: state.ultrasSectionAllocationPct'),
    'ArenaEvent3DModal must pass state.ultrasSectionAllocationPct into buildStadiumWebGLScene'
  );
});

test('Adjacent molded chairs never overlap along any straight stand row (zero coplanar z-fighting across 1k-150k)', () => {
  const configs: Array<{ cap: number; style: 'english_box' | 'continental_bowl' | 'olympic_track' }> = [
    { cap: 3500, style: 'english_box' },
    { cap: 15000, style: 'english_box' },
    { cap: 45000, style: 'continental_bowl' },
    { cap: 81044, style: 'continental_bowl' },
    { cap: 150000, style: 'continental_bowl' },
    { cap: 74000, style: 'olympic_track' },
  ];

  for (const cfg of configs) {
    const arch = computeStadiumArchitecture(cfg.cap, cfg.style);
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims, 1, false, 'balanced', {
      country: 'ESP',
      tier: 1,
      stadium: cfg.cap,
      effectiveCapacity: cfg.cap,
    });

    // Group straight Home End seats by rowFrac and verify every adjacent pair has strictly positive air gap
    const byRow = new Map<string, Array<{ z: number; halfW: number }>>();
    for (let i = 0; i < layout.count; i++) {
      if (Math.abs(layout.rotY[i] - Math.PI / 2) > 1e-3) continue;
      if (layout.x[i] > -dims.standInnerX + 0.1) continue;
      const key = layout.rowFrac[i].toFixed(4);
      const list = byRow.get(key) ?? [];
      list.push({ z: layout.z[i], halfW: FAN_3D_METRICS.seatWidth * layout.seatScaleX[i] * 0.5 });
      byRow.set(key, list);
    }

    for (const [rowKey, seats] of byRow.entries()) {
      seats.sort((a, b) => a.z - b.z);
      for (let k = 0; k < seats.length - 1; k++) {
        const pitch = seats[k + 1].z - seats[k].z;
        const combinedHalfW = seats[k].halfW + seats[k + 1].halfW;
        assert.ok(
          pitch > combinedHalfW + 0.01,
          `[${cfg.cap} ${cfg.style} row=${rowKey}] adjacent seats overlap: pitch=${pitch.toFixed(4)} <= width=${combinedHalfW.toFixed(4)}`
        );
      }
    }
  }
});

test('Seated Home Curva boundary frame centers cleanly in the seat gap with zero impaled chairs and clears 2nd-tier fascia & LED boards', () => {
  // Real Madrid / Bernabeu-style 81k multi-tier continental bowl (all-seater ESP club)
  const arch = computeStadiumArchitecture(81044, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  for (const pct of [5, 10, 12]) {
    const layout = buildStadiumSeatLayout(dims, 1, false, 'balanced', {
      country: 'ESP',
      tier: 1,
      stadium: 81044,
      effectiveCapacity: 81044,
      ultrasSectionAllocationPct: pct,
    });

    const fp = layout.homeStandingFootprint;
    assert.equal(fp.enabled, true);
    assert.equal(fp.isFullWidth, false);
    assert.equal(fp.isFullHeight, false);
    assert.ok(fp.seatedHalfSpanZ > 1.0, `seatedHalfSpanZ must be positive at ${pct}%, got ${fp.seatedHalfSpanZ}`);

    // Verify seatedHalfSpanZ clears EVERY Home End seat (both inner and outer!) by at least the rail half-width
    let minClearanceToChairEdge = Infinity;
    for (let i = 0; i < layout.count; i++) {
      if (Math.abs(layout.rotY[i] - Math.PI / 2) > 1e-3) continue;
      if (layout.x[i] > -dims.standInnerX + 0.1) continue;
      const chairHalfW = FAN_3D_METRICS.seatWidth * layout.seatScaleX[i] * 0.5;
      const edgeDist = Math.abs(Math.abs(layout.z[i]) - fp.seatedHalfSpanZ) - chairHalfW;
      minClearanceToChairEdge = Math.min(minClearanceToChairEdge, edgeDist);
    }
    assert.ok(
      minClearanceToChairEdge >= 0.018,
      `[${pct}%] Seated frame rail at ±${fp.seatedHalfSpanZ.toFixed(3)} clips a chair (min edge clearance=${minClearanceToChairEdge.toFixed(4)})`
    );
  }

  // Verify builder wires seatScaleX, seatedHalfSpanZ, elevated curva banner, and parapet-behind-LED capo drums
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  assert.ok(builderSrc.includes('dummy.scale.set(layout.seatScaleX[i], 1, 1);'));
  assert.ok(builderSrc.includes('standingFootprint.seatedHalfSpanZ'));
  assert.ok(builderSrc.includes('const bannerBaseY = dims.isAmateurGround ? 0.24 : 0.64;'));
  assert.ok(builderSrc.includes('-(dims.standInnerX + 0.12)'));
});

