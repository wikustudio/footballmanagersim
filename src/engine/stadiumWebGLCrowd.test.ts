import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  CrowdSection,
  evaluateInstancedFanWave,
  FAN_3D_METRICS,
  isSeatOccupied,
  PLAYER_3D_METRICS,
  PLAYER_TUNNEL_CLEARANCE,
  resolveArenaMediaLevel,
} from './stadiumWebGLCrowd';
import { computeSeatOccupancyProfile, computeStadiumArchitecture } from './liveSimVisualEngine';

test('stadium 3D seat layout scales cleanly from amateur pitch to colossus arena', () => {
  const amateurArch = computeStadiumArchitecture(2800, 'continental_bowl');
  const proArch = computeStadiumArchitecture(53400, 'continental_bowl');
  const colossusArch = computeStadiumArchitecture(95000, 'continental_bowl');

  const amateurLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(amateurArch, false));
  const proLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(proArch, false));
  const colossusLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(colossusArch, false));

  assert.ok(amateurLayout.count >= 80 && amateurLayout.count < proLayout.count);
  assert.ok(proLayout.count >= 1200, `Expected >= 1200 seats for 53k stadium, got ${proLayout.count}`);
  assert.ok(colossusLayout.count > proLayout.count, 'Colossus should have more seats than 53k stadium');
  assert.ok(proLayout.scarfCount > 300, 'Expected substantial instanced scarf pool');
});

test('attendance scaling hides empty seats and preserves Home Curva + Away End sections', () => {
  const arch = computeStadiumArchitecture(53400, 'continental_bowl');
  const layout = buildStadiumSeatLayout(computeStadiumDimensions3D(arch, false));

  const emptyProf = computeSeatOccupancyProfile(0, 53400, false);
  const halfProf = computeSeatOccupancyProfile(26700, 53400, true);
  const fullProf = computeSeatOccupancyProfile(53400, 53400, true);

  let emptyOccupied = 0;
  let halfOccupied = 0;
  let fullOccupied = 0;
  let homeCurvaCount = 0;
  let awayEndCount = 0;

  for (let i = 0; i < layout.count; i++) {
    if (isSeatOccupied(layout, i, emptyProf, 'balanced', true)) emptyOccupied++;
    if (isSeatOccupied(layout, i, halfProf, 'balanced', false)) halfOccupied++;
    if (isSeatOccupied(layout, i, fullProf, 'balanced', false)) {
      fullOccupied++;
      if (layout.section[i] === CrowdSection.HomeCurva) homeCurvaCount++;
      if (layout.section[i] === CrowdSection.AwayEnd) awayEndCount++;
    }
  }

  assert.equal(emptyOccupied, 0, 'Empty bowl must collapse 100% of fans');
  assert.ok(halfOccupied > layout.count * 0.25 && halfOccupied < layout.count * 0.85, 'Half attendance fills proportionally');
  assert.ok(fullOccupied > layout.count * 0.92, 'Full attendance fills >92% of seats');
  assert.ok(homeCurvaCount >= 120, 'Home Curva must be densely populated');
  assert.ok(awayEndCount >= 100, 'Away End must be distinctly populated');
});

test('La Bombonera omits South Main seats for sheer Palcos VIP Tower Wall', () => {
  const arch = computeStadiumArchitecture(54000, 'english_box');
  const layout = buildStadiumSeatLayout(computeStadiumDimensions3D(arch, true));
  let southCount = 0;
  for (let i = 0; i < layout.count; i++) {
    if (layout.section[i] === CrowdSection.SouthMain) southCount++;
  }
  assert.equal(southCount, 0, 'La Bombonera South wall has Palcos VIP tower instead of sloped stand seats');
  assert.ok(layout.count >= 800, 'Other 3 sides remain densely seated');
});

test('crowd wave kinematics amplify jump height and scarf lift during live sim and goals', () => {
  let idleMax = 0;
  let liveMax = 0;
  let goalMax = 0;

  for (let i = 0; i < 60; i++) {
    const t = i * 0.06;
    idleMax = Math.max(idleMax, evaluateInstancedFanWave(0.5, 0.2, 1.0, CrowdSection.HomeCurva, t, false, false, false).jumpY);
    liveMax = Math.max(liveMax, evaluateInstancedFanWave(0.5, 0.2, 1.0, CrowdSection.HomeCurva, t, true, false, false).jumpY);
    goalMax = Math.max(goalMax, evaluateInstancedFanWave(0.5, 0.2, 1.0, CrowdSection.HomeCurva, t, true, true, true).jumpY);
  }

  assert.ok(idleMax > 0.12, 'Idle crowd should visibly bounce');
  assert.ok(liveMax > idleMax * 1.25, 'Live match should boost crowd energy');
  assert.ok(goalMax > liveMax * 1.35, 'Goal celebrations should erupt dramatically');
});

test('curved corners are densely populated matching straight stand density', () => {
  const arch = computeStadiumArchitecture(75000, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims);
  const fullProf = computeSeatOccupancyProfile(75000, 75000, true);

  let cornerSeatTotal = 0;
  let cornerOccupied = 0;
  for (let i = 0; i < layout.count; i++) {
    const sec = layout.section[i] as CrowdSection;
    if (sec === CrowdSection.CornerHome || sec === CrowdSection.CornerAway) {
      cornerSeatTotal++;
      if (isSeatOccupied(layout, i, fullProf, 'balanced', false)) {
        cornerOccupied++;
      }
    }
  }

  assert.ok(
    cornerSeatTotal >= 500,
    `Expected >= 500 densely packed curved corner seats on 75k arena, got ${cornerSeatTotal}`
  );
  assert.ok(
    cornerOccupied / cornerSeatTotal >= 0.9,
    `Expected >= 90% corner occupancy on sellout, got ${cornerOccupied}/${cornerSeatTotal}`
  );
});

test('running-track stadium uses true continuous 360-degree elliptical oval bowl layout', () => {
  const arch = computeStadiumArchitecture(74667, 'olympic_track');
  const dims = computeStadiumDimensions3D(arch, false);
  assert.equal(dims.isOvalTrackBowl, true, 'Olympic track pro stadium must enable oval track bowl');

  const layout = buildStadiumSeatLayout(dims);
  assert.ok(layout.count >= 1400, `Expected >= 1400 oval seats, got ${layout.count}`);

  // Verify seats wrap continuously around all 8 octants of the ellipse and stay strictly outside the track
  const octantCounts = new Array(8).fill(0);
  let maxNormR = 0;
  let minNormR = Infinity;
  for (let i = 0; i < layout.count; i++) {
    const x = layout.x[i];
    const z = layout.z[i];
    const angle = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const oct = Math.floor((angle / (Math.PI * 2)) * 8) % 8;
    octantCounts[oct]++;

    const normInner = Math.hypot(x / dims.ovalInnerRx, z / dims.ovalInnerRz);
    minNormR = Math.min(minNormR, normInner);
    maxNormR = Math.max(maxNormR, normInner);
  }

  for (let o = 0; o < 8; o++) {
    assert.ok(octantCounts[o] >= 120, `Octant ${o} should have >= 120 continuous oval seats, got ${octantCounts[o]}`);
  }
  assert.ok(minNormR > 1.01, `Innermost oval seats must clear running track ellipse, got minNormR=${minNormR.toFixed(3)}`);
  assert.ok(maxNormR < 1.85, `Outermost oval seats must remain tightly bound to stadium depth, got maxNormR=${maxNormR.toFixed(3)}`);
});

test('partial attendance naturally spreads fans along North/South sidelines, outer wings, and corners', () => {
  const arch = computeStadiumArchitecture(53400, 'continental_bowl');
  const layout = buildStadiumSeatLayout(computeStadiumDimensions3D(arch, false));
  const lowMidProf = computeSeatOccupancyProfile(16000, 53400, true); // ~30% attendance

  let homeCurva = 0;
  let awayEnd = 0;
  let northWings = 0;
  let southWings = 0;
  let corners = 0;

  for (let i = 0; i < layout.count; i++) {
    if (!isSeatOccupied(layout, i, lowMidProf, 'balanced', false)) continue;
    const sec = layout.section[i] as CrowdSection;
    const wing = layout.isWing[i] === 1;
    if (sec === CrowdSection.HomeCurva) homeCurva++;
    else if (sec === CrowdSection.AwayEnd) awayEnd++;
    else if (sec === CrowdSection.NorthMain && wing) northWings++;
    else if (sec === CrowdSection.SouthMain && wing) southWings++;
    else if (sec === CrowdSection.CornerHome || sec === CrowdSection.CornerAway) corners++;
  }

  assert.ok(homeCurva >= 40, `Home Curva should remain lively at 30%, got ${homeCurva}`);
  assert.ok(awayEnd >= 20, `Away End should have visible supporters at 30%, got ${awayEnd}`);
  assert.ok(northWings >= 12, `North sideline wings must have scattered fans even at 30%, got ${northWings}`);
  assert.ok(southWings >= 12, `South sideline wings must have scattered fans even at 30%, got ${southWings}`);
  assert.ok(corners >= 10, `Corners should have scattered supporters even at 30%, got ${corners}`);
});

test('dynamic matchday attendance changes strictly scale occupied fan counts across simulated fixtures', () => {
  const arch = computeStadiumArchitecture(74667, 'olympic_track');
  const layout = buildStadiumSeatLayout(computeStadiumDimensions3D(arch, false));
  const countAt = (att: number) => {
    const prof = computeSeatOccupancyProfile(att, 74667, true);
    let n = 0;
    for (let i = 0; i < layout.count; i++) {
      if (isSeatOccupied(layout, i, prof, 'balanced', false)) n++;
    }
    return n;
  };

  const c30 = countAt(22000);
  const c55 = countAt(41000);
  const c80 = countAt(60000);
  const c98 = countAt(73500);

  assert.ok(c30 < c55, `Expected 41k (${c55}) > 22k (${c30})`);
  assert.ok(c55 < c80, `Expected 60k (${c80}) > 41k (${c55})`);
  assert.ok(c80 < c98, `Expected 73.5k (${c98}) > 60k (${c80})`);
});

test('seated spectators are strictly smaller than standing 3D players across every dimension', () => {
  assert.ok(
    FAN_3D_METRICS.seatedHeight < PLAYER_3D_METRICS.totalHeight * 0.65,
    `Seated fan height (${FAN_3D_METRICS.seatedHeight}) must be noticeably smaller than standing player height (${PLAYER_3D_METRICS.totalHeight})`
  );
  assert.ok(
    FAN_3D_METRICS.torsoWidth < PLAYER_3D_METRICS.torsoWidth,
    `Fan torso width (${FAN_3D_METRICS.torsoWidth}) must be smaller than player torso width (${PLAYER_3D_METRICS.torsoWidth})`
  );
  assert.ok(
    FAN_3D_METRICS.torsoHeight < PLAYER_3D_METRICS.torsoHeight,
    `Fan torso height (${FAN_3D_METRICS.torsoHeight}) must be smaller than player torso height (${PLAYER_3D_METRICS.torsoHeight})`
  );
  assert.ok(
    FAN_3D_METRICS.headRadius < PLAYER_3D_METRICS.headRadius,
    `Fan head radius (${FAN_3D_METRICS.headRadius}) must be smaller than player head radius (${PLAYER_3D_METRICS.headRadius})`
  );
});

test('North Main stand leaves a clear central Player Entrance Tunnel vomitory on lowest rows (straight & oval)', () => {
  for (const style of ['continental_bowl', 'english_box', 'olympic_track'] as const) {
    const arch = computeStadiumArchitecture(55000, style);
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);
    const innerZ = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;
    let obstructingSeats = 0;

    for (let i = 0; i < layout.count; i++) {
      if (
        layout.section[i] === CrowdSection.NorthMain &&
        Math.abs(layout.x[i]) < PLAYER_TUNNEL_CLEARANCE.halfWidthX - 0.05 &&
        layout.z[i] > -(innerZ + 1.45)
      ) {
        obstructingSeats++;
      }
    }
    assert.equal(
      obstructingSeats,
      0,
      `[${style}] Expected 0 obstructing seats in front of central Player Entrance Tunnel, found ${obstructingSeats}`
    );
  }
});

test('Fan Strategy never alters stadium seat colors and keeps North Player Entrance Tunnel clear', async () => {
  const fs = await import('node:fs');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');

  // Seat colors must not have policy-specific override palettes or a policy repaint function
  assert.ok(
    !builderSrc.includes('paintSeatBowlForPolicy'),
    'Fan Strategy must not repaint seat colors via paintSeatBowlForPolicy'
  );
  assert.ok(
    !builderSrc.includes('familySkySeatColor') && !builderSrc.includes('commGoldSeatColor'),
    'Seat colors must strictly follow the club palette and never use policy-tinted overrides'
  );

  // applyStadiumPolicyVisuals must only toggle policyGroups visibility
  const fnMatch = builderSrc.match(/const applyStadiumPolicyVisuals =[\s\S]*?^\s{2}\};/m);
  assert.ok(fnMatch, 'Expected applyStadiumPolicyVisuals helper in stadiumWebGLBuilder.ts');
  assert.ok(
    !fnMatch[0].includes('seatMesh.setColorAt'),
    'applyStadiumPolicyVisuals must never call seatMesh.setColorAt'
  );

  // North Family/Commercial banners must flank tunnelClearHalf rather than spanning across x = 0
  assert.ok(
    builderSrc.includes('const tunnelClearHalf = 2.35;'),
    'North policy banners must flank the central Player Entrance Tunnel clearance'
  );
});

test('stadium 3D dimensions and seat layouts scale strictly monotonically from 2.5k to 150k without premature capping', () => {
  const capacities = [2500, 7500, 18000, 42000, 65000, 95000, 120000, 150000];
  let prevDepth = 0;
  let prevHeight = 0;
  let prevSeats = 0;

  for (const cap of capacities) {
    const arch = computeStadiumArchitecture(cap, 'continental_bowl');
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);

    assert.ok(
      dims.standDepth > prevDepth,
      `Expected standDepth at ${cap} (${dims.standDepth.toFixed(2)}) > previous (${prevDepth.toFixed(2)})`
    );
    assert.ok(
      dims.standHeight > prevHeight,
      `Expected standHeight at ${cap} (${dims.standHeight.toFixed(2)}) > previous (${prevHeight.toFixed(2)})`
    );
    assert.ok(
      layout.count > prevSeats,
      `Expected seat count at ${cap} (${layout.count}) > previous (${prevSeats})`
    );
    if (cap >= 90000) {
      assert.equal(dims.hasThirdTier, true, `Expected 3rd tier enabled on ${cap} colossus`);
    } else {
      assert.equal(dims.hasThirdTier, false, `Expected 3rd tier disabled below 90k (${cap})`);
    }
    prevDepth = dims.standDepth;
    prevHeight = dims.standHeight;
    prevSeats = layout.count;
  }
});

test('Tier 1 and Tier 2 media level resolver and removal of green goal celebration circle', async () => {
  assert.equal(resolveArenaMediaLevel(1), 'tier1');
  assert.equal(resolveArenaMediaLevel(2), 'tier2');
  assert.equal(resolveArenaMediaLevel(3), 'local');
  assert.equal(resolveArenaMediaLevel(4), 'local');
  assert.equal(resolveArenaMediaLevel(undefined), 'local');

  const fs = await import('node:fs');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  const compSrc = fs.readFileSync('src/components/StadiumWebGL3D.tsx', 'utf-8');

  assert.ok(!builderSrc.includes('goalRingMesh'), 'Green goalRingMesh must be removed from stadiumWebGLBuilder.ts');
  assert.ok(!compSrc.includes('goalRingMesh'), 'Green goalRingMesh must be removed from StadiumWebGL3D.tsx');
  assert.ok(builderSrc.includes('WORLD FEED · PRESS BOX'), 'Tier 1 press box must be present');
  assert.ok(builderSrc.includes('spidercamPod'), 'Tier 1 animated Spidercam must be present');
});

test('Away Supporters section is a compact right-side sideline block (not behind the goal) strictly smaller than Home Curva', () => {
  for (const style of ['continental_bowl', 'english_box', 'olympic_track'] as const) {
    const arch = computeStadiumArchitecture(55000, style);
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);

    let homeCurvaSeats = 0;
    let awaySeats = 0;
    let eastGoalHomeSeats = 0;

    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i] as CrowdSection;
      if (sec === CrowdSection.HomeCurva) homeCurvaSeats++;
      if (sec === CrowdSection.AwayEnd) {
        awaySeats++;
        assert.ok(layout.z[i] < -dims.pitchHalfZ, `[${style}] Away seat must sit along the North sideline (z=${layout.z[i].toFixed(2)})`);
        assert.ok(layout.x[i] > 0, `[${style}] Away seat must sit on the right side of the sideline (x=${layout.x[i].toFixed(2)})`);
      } else if (layout.x[i] > dims.pitchHalfX && Math.abs(layout.z[i]) < dims.pitchHalfZ) {
        eastGoalHomeSeats++;
      }
    }

    assert.ok(awaySeats >= 90, `[${style}] Away section should remain visibly populated (${awaySeats})`);
    assert.ok(
      awaySeats < homeCurvaSeats * 0.55,
      `[${style}] Away section (${awaySeats}) must be compact (<55% of Home Curva ${homeCurvaSeats})`
    );
    assert.ok(
      eastGoalHomeSeats >= 100,
      `[${style}] Stand behind the right goal must belong to home supporters (${eastGoalHomeSeats})`
    );
  }
});



