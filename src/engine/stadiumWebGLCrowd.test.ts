import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildStadiumSeatLayout,
  computeAwayCurvaProfile,
  computePyroBurstEnvelope,
  computePyroSmokePuffTransform,
  computeStadiumDimensions3D,
  computeUltraSecurityDeployment,
  computeUltrasSectionTierScale,
  CrowdSection,
  evaluateInstancedFanWave,
  FAN_3D_METRICS,
  FAN_FLAG_SIZES,
  classifyHomeFlagKind,
  classifyHomeFlagKindWithVariation,
  computeRoofSafeFlagScale,
  resolveCurvaFlagMainCount,
  isAwayStandingExtraOccupied,
  isFanOnAwaySide,
  isSeatOccupied,
  isStandingExtraOccupied,
  PLAYER_3D_METRICS,
  RETRO_PLAYER_STYLE,
  PLAYER_TUNNEL_CLEARANCE,
  resolveArenaMediaLevel,
  resolveAwayCurvaCulture,
  resolveFanGoalReaction,
  resolveLive3DGoalSide,
  resolveScorePillTone,
  resolveUltraChantPhase,
  writeYXZInstanceMatrix,
  type InstancedFanMotionSample,
  type UltraChantPhaseState,
} from './stadiumWebGLCrowd';
import { computeStandingFanMetrics } from './stadiumSeatPatternEngine';
import {
  computeSeatOccupancyProfile,
  computeStadiumArchitecture,
  getStadiumColorMeta,
  STADIUM_COLOR_PRESETS,
} from './liveSimVisualEngine';
import { resolveIconicClubStadium } from './iconicClubStadiums';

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
  assert.ok(awayEndCount >= 80, `Away End must be distinctly populated, got ${awayEndCount}`);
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

test('crowd uses staggered phase offsets to create a continuous rippling wave rather than a rigid synchronized jump', () => {
  // Sample 24 spectators across both HomeCurva and NorthMain at several instants:
  // at every instant, neighbors should be staggered across the wave cycle (never all peaking or all grounded together)
  for (const section of [CrowdSection.HomeCurva, CrowdSection.NorthMain]) {
    for (const t of [0.35, 1.12, 2.48]) {
      const jumps: number[] = [];
      for (let k = 0; k < 24; k++) {
        const angle = -0.6 + k * 0.05;
        const phase = (k * 1.618) % (Math.PI * 2);
        const freq = 0.72 + ((k * 7) % 11) * 0.06;
        const rowFrac = (k % 6) / 5;
        jumps.push(
          evaluateInstancedFanWave(angle, phase, freq, section, t, true, false, true, rowFrac).jumpY
        );
      }
      const minJ = Math.min(...jumps);
      const maxJ = Math.max(...jumps);
      const avgJ = jumps.reduce((a, b) => a + b, 0) / jumps.length;

      assert.ok(maxJ > 0.18, `[sec=${section}, t=${t}] Active spectators should visibly jump (max=${maxJ.toFixed(3)})`);
      assert.ok(
        (maxJ - minJ) / Math.max(0.001, maxJ) > 0.55,
        `[sec=${section}, t=${t}] Spectators must be staggered across the bounce cycle rather than locked in sync (min=${minJ.toFixed(3)}, max=${maxJ.toFixed(3)})`
      );
      assert.ok(
        avgJ > minJ && avgJ < maxJ,
        `[sec=${section}, t=${t}] Continuous rippling wave should keep a smooth spread between troughs and crests`
      );
    }
  }
});

test('different spectators jump higher, lower, faster, or slower (wild cheerers vs. bobbing in place) and raise scarves', () => {
  // Verify stretched horizontal scarf geometry and rich scarf pool
  assert.ok(
    FAN_3D_METRICS.scarfWidth >= FAN_3D_METRICS.scarfHeight * 3,
    'Raised scarves should be wide stretched horizontal banners rather than small squares'
  );

  const arch = computeStadiumArchitecture(53400, 'continental_bowl');
  const layout = buildStadiumSeatLayout(computeStadiumDimensions3D(arch, false), 1, false, 'ultras');

  let curvaTotal = 0;
  let curvaScarves = 0;
  let minFreq = Infinity;
  let maxFreq = 0;
  for (let i = 0; i < layout.count; i++) {
    minFreq = Math.min(minFreq, layout.freq[i]);
    maxFreq = Math.max(maxFreq, layout.freq[i]);
    if (layout.section[i] === CrowdSection.HomeCurva) {
      curvaTotal++;
      if (layout.seatToScarf[i] >= 0) curvaScarves++;
    }
  }
  assert.ok(
    maxFreq - minFreq >= 0.55,
    `Spectator bounce speeds must span a clear faster/slower range (got ${minFreq.toFixed(2)}..${maxFreq.toFixed(2)})`
  );
  assert.ok(
    curvaScarves / Math.max(1, curvaTotal) >= 0.55,
    `Home Curva should feature dense club scarves for scarf raises (${curvaScarves}/${curvaTotal})`
  );

  // Measure individual peak jump height & bounce cycle count over 4s across 30 spectators per section
  for (const section of [CrowdSection.HomeCurva, CrowdSection.NorthMain]) {
    const peaks: number[] = [];
    const peakScarfLifts: number[] = [];
    const cycleCounts: number[] = [];

    for (let k = 0; k < 30; k++) {
      const angle = -0.3 + k * 0.04;
      const phase = (k * 2.13) % (Math.PI * 2);
      const freq = 0.72 + (k / 29) * 0.66;
      const rowFrac = (k % 5) / 4;

      let maxJump = 0;
      let maxScarf = 0;
      let prev = 0;
      let rising = false;
      let crests = 0;

      for (let step = 0; step < 160; step++) {
        const t = step * 0.025; // 4.0 seconds at 40 Hz
        const res = evaluateInstancedFanWave(angle, phase, freq, section, t, true, false, false, rowFrac);
        if (res.jumpY > maxJump) maxJump = res.jumpY;
        if (res.scarfLift > maxScarf) maxScarf = res.scarfLift;
        if (res.jumpY > prev) {
          rising = true;
        } else if (rising && res.jumpY < prev) {
          crests++;
          rising = false;
        }
        prev = res.jumpY;
      }

      peaks.push(maxJump);
      peakScarfLifts.push(maxScarf);
      cycleCounts.push(crests);
    }

    const lowestBobber = Math.min(...peaks);
    const wildestCheerer = Math.max(...peaks);
    const slowestCrests = Math.min(...cycleCounts);
    const fastestCrests = Math.max(...cycleCounts);
    const maxScarfSeen = Math.max(...peakScarfLifts);

    assert.ok(
      wildestCheerer >= lowestBobber * 1.9,
      `[sec=${section}] Wild cheerers (${wildestCheerer.toFixed(3)}) must jump substantially higher than calm bobbers (${lowestBobber.toFixed(3)})`
    );
    assert.ok(
      fastestCrests > slowestCrests + 2,
      `[sec=${section}] Faster spectators (${fastestCrests} bounces/4s) must visibly outpace slower neighbors (${slowestCrests} bounces/4s)`
    );
    assert.ok(
      maxScarfSeen >= 0.85,
      `[sec=${section}] Scarf raises must lift prominently overhead during waves/cheers (maxScarf=${maxScarfSeen.toFixed(2)})`
    );
  }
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
  assert.ok(awayEnd >= 10, `Away End should have visible supporters at 30%, got ${awayEnd}`);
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

test('Tier 1, Tier 2, and Tier 3 media level resolver and removal of green goal celebration circle', async () => {
  assert.equal(resolveArenaMediaLevel(1), 'tier1');
  assert.equal(resolveArenaMediaLevel(2), 'tier2');
  assert.equal(resolveArenaMediaLevel(3), 'tier3');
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

test('Away Supporters section is a compact corner/sideline block strictly smaller than Home Curva', () => {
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
        if (style === 'olympic_track') {
          assert.ok(layout.z[i] < -dims.pitchHalfZ, `[${style}] Away seat must sit along the North sideline arc (z=${layout.z[i].toFixed(2)})`);
          assert.ok(layout.x[i] > 0, `[${style}] Away seat must sit on the right side (x=${layout.x[i].toFixed(2)})`);
        } else {
          assert.ok(layout.x[i] > dims.pitchHalfX, `[${style}] Away seat must sit in the East Goal corner (x=${layout.x[i].toFixed(2)})`);
          assert.ok(layout.z[i] < 0, `[${style}] Away seat must sit in the North-East corner (z=${layout.z[i].toFixed(2)})`);
        }
      } else if (layout.x[i] > dims.pitchHalfX && Math.abs(layout.z[i]) < dims.pitchHalfZ) {
        eastGoalHomeSeats++;
      }
    }

    assert.ok(awaySeats >= 80, `[${style}] Away section should remain visibly populated (${awaySeats})`);
    assert.ok(
      awaySeats < homeCurvaSeats * 0.65,
      `[${style}] Away section (${awaySeats}) must be compact (<65% of Home Curva ${homeCurvaSeats})`
    );
    assert.ok(
      eastGoalHomeSeats >= 80,
      `[${style}] Home supporters must still occupy the remainder of the East Goal stand (${eastGoalHomeSeats})`
    );
  }
});

test('STADIUM_COLOR_PRESETS and getStadiumColorMeta resolve presets, custom hex, and Club Default cleanly', () => {
  assert.ok(STADIUM_COLOR_PRESETS.length >= 10, 'Expected at least 10 architectural stadium color presets');
  for (const preset of STADIUM_COLOR_PRESETS) {
    assert.match(preset.primary, /^#[0-9A-Fa-f]{6}$/);
    assert.match(preset.secondary, /^#[0-9A-Fa-f]{6}$/);
    const meta = getStadiumColorMeta(preset.primary.toLowerCase());
    assert.equal(meta.isCustom, true);
    assert.equal(meta.name, preset.name);
    assert.equal(meta.shortName, preset.shortName);
  }

  const defNull = getStadiumColorMeta(null);
  assert.equal(defNull.isCustom, false);
  assert.equal(defNull.name, 'Club Default');

  const defInvalid = getStadiumColorMeta('not-a-hex');
  assert.equal(defInvalid.isCustom, false);

  const customHex = getStadiumColorMeta('#12ab34');
  assert.equal(customHex.isCustom, true);
  assert.equal(customHex.shortName, '#12AB34');
});

test('Heritage Clock Tower uses grounded piers, extruded gable roof, double-sided 512px brass clocks, and zero ConeGeometry pediment', async () => {
  const fs = await import('node:fs');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  const startIdx = builderSrc.indexOf("else if (customBoard === 'retro_clock')");
  const endIdx = builderSrc.indexOf("else if (customBoard === 'ribbon_wall')", startIdx);
  assert.ok(startIdx > 0 && endIdx > startIdx, 'retro_clock builder block must exist');
  const clockBlock = builderSrc.slice(startIdx, endIdx);

  assert.ok(!clockBlock.includes('ConeGeometry'), 'Broken ConeGeometry pediment must not be used in retro_clock');
  assert.ok(clockBlock.includes('ExtrudeGeometry(gableShape'), 'Heritage Clock Tower must use symmetric ExtrudeGeometry gable roof');
  assert.ok(clockBlock.includes('clockCanvas.width = 512'), 'Clock dial must render at crisp 512x512 resolution');
  assert.ok(clockBlock.includes('clockTex.anisotropy = maxAnisotropy'), 'Clock dial must enable anisotropic filtering');
  assert.ok(clockBlock.includes('for (const sz of [1, -1]'), 'Clock bezel and dial must be double-sided front and back');
  assert.ok(clockBlock.includes('const pierGeo'), 'Heritage Clock Tower must have grounded support piers');
  assert.ok(
    builderSrc.includes('computeScoreboardPlacement(') &&
      clockBlock.includes('boardPlacement.showDeepSubPiers') &&
      clockBlock.includes('boardPlacement.y') &&
      clockBlock.includes('boardPlacement.z'),
    'Heritage Clock Tower must anchor properly via computeScoreboardPlacement and gate deep piers when roofed'
  );
});

test('custom stadium color is wired end-to-end across state, UI dock, and 3D WebGL scene builder', async () => {
  const fs = await import('node:fs');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  const webglSrc = fs.readFileSync('src/components/StadiumWebGL3D.tsx', 'utf-8');
  const dockSrc = fs.readFileSync('src/components/StadiumConfiguratorDock.tsx', 'utf-8');
  const tabsSrc = fs.readFileSync('src/components/WorkspaceTabs.tsx', 'utf-8');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');

  assert.ok(builderSrc.includes('updateStadiumColors'), 'stadiumWebGLBuilder must expose zero-teardown updateStadiumColors');
  assert.ok(webglSrc.includes('rig.updateStadiumColors('), 'StadiumWebGL3D must update stadium colors in-place without scene teardown');
  assert.ok(!webglSrc.includes("props.stadiumColor || 'club',\n"), 'StadiumWebGL3D structuralKey must not tear down WebGL on stadiumColor changes');
  assert.ok(dockSrc.includes('infra-color-custom-input'), 'StadiumConfiguratorDock must provide custom color picker');
  assert.ok(tabsSrc.includes('onSelectStadiumColor={onSelectStadiumColor}'), 'WorkspaceTabs must pass onSelectStadiumColor to configurator dock');
  assert.ok(appSrc.includes('handleSelectStadiumColor'), 'App must implement handleSelectStadiumColor');
});

test('Ultras First fan culture uses shared club-logo flag textures, GPU-instanced two-stick banners, and 10-point curva pyro', async () => {
  const fs = await import('node:fs');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  const tabsSrc = fs.readFileSync('src/components/WorkspaceTabs.tsx', 'utf-8');
  const modalSrc = fs.readFileSync('src/components/StadiumModal.tsx', 'utf-8');

  assert.ok(tabsSrc.includes("title: 'Ultras First'"), 'WorkspaceTabs Fan Strategy must label ultras strategy Ultras First');
  assert.ok(modalSrc.includes("labelEn: 'Ultras First'"), 'StadiumModal must label ultras strategy Ultras First');
  assert.ok(builderSrc.includes('createClubFlagTexture'), 'stadiumWebGLBuilder must create shared club-crested flag textures');
  assert.ok(builderSrc.includes('paintClubCrestOnCanvasSlots'), 'stadiumWebGLBuilder must support real and default club logo rendering on flags/banners');
  assert.ok(builderSrc.includes('createTwoStickBannerTexture'), 'stadiumWebGLBuilder must create shared two-stick banner (Doppelhalter) textures');
  assert.ok(builderSrc.includes('ultrasTwoStickPoleMesh'), 'Ultras First must render two-stick banner poles via InstancedMesh');
  assert.ok(builderSrc.includes('ultrasTwoStickClothA'), 'Ultras First must render two-stick banner cloths via InstancedMesh');
  assert.ok(builderSrc.includes('isUltrasOnly'), 'Ultras First must ignite expanded 10-point curva pyro emitters');
});

test('Ultras First pyro pulses on and off naturally in waves and erupts continuously on goals', () => {
  const burst = computePyroBurstEnvelope(3.0, false, true);
  assert.equal(burst.flareIntensity, 1, 'Pyro flares must burn brightly during active burst window');
  assert.equal(burst.smokeIntensity, 1, 'Pyro smoke must rise fully during active burst window');

  const calm = computePyroBurstEnvelope(12.0, false, true);
  assert.equal(calm.flareIntensity, 0, 'Pyro flares must turn off during calm terrace window');
  assert.equal(calm.smokeIntensity, 0, 'Pyro smoke must clear during calm terrace window');

  const goalDuringCalm = computePyroBurstEnvelope(12.0, true, true);
  assert.equal(goalDuringCalm.flareIntensity, 1, 'Goals must ignite pyro continuously even in calm cycle phase');
  assert.equal(goalDuringCalm.smokeIntensity, 1, 'Goals must emit full smoke continuously');
});

test('Iconic 3D club stadium landmarks resolve for Boca Juniors, Lazio, LDU Quito, and Barcelona SC', () => {
  const boca = resolveIconicClubStadium({ id: 1902, name: 'La Boca', country: 'ARG', stadium: 54000 });
  const lazio = resolveIconicClubStadium({ id: 907, name: 'Roma Biancoceleste', country: 'ITA', stadium: 70634 });
  const ldu = resolveIconicClubStadium({ id: 851, name: 'Quito Blanca', country: 'ECU', stadium: 41575 });
  const bsc = resolveIconicClubStadium({ id: 852, name: 'Guayaquil Amarilla', country: 'ECU', stadium: 59283 });

  assert.equal(boca?.displayLandmarkName, 'La Bombonera');
  assert.equal(boca?.asymmetricForegroundPalcos, true);
  assert.equal(lazio?.displayLandmarkName, 'Stadio Olimpico');
  assert.equal(lazio?.baseStyle, 'olympic_track');
  assert.equal(ldu?.displayLandmarkName, 'Estadio Rodrigo Paz Delgado');
  assert.equal(bsc?.displayLandmarkName, 'Estadio Monumental Banco Pichincha');
  assert.equal(bsc?.openAirCauldron, true);
});

test('Ultra section starts compact in lower tiers and grows strictly monotonically as the club climbs to Tier 1', () => {
  // 1. Profile metrics must grow monotonically from Tier 11 -> Tier 1
  for (let t = 11; t >= 2; t--) {
    const lower = computeUltrasSectionTierScale(t, false);
    const higher = computeUltrasSectionTierScale(t - 1, false);
    assert.ok(
      higher.spanFrac > lower.spanFrac,
      `Tier ${t - 1} spanFrac (${higher.spanFrac}) must exceed Tier ${t} (${lower.spanFrac})`
    );
    assert.ok(
      higher.depthFrac > lower.depthFrac,
      `Tier ${t - 1} depthFrac (${higher.depthFrac}) must exceed Tier ${t} (${lower.depthFrac})`
    );
    assert.ok(higher.maxHomeFlags >= lower.maxHomeFlags);
    assert.ok(higher.maxTwoStickBanners >= lower.maxTwoStickBanners);
    assert.ok(
      higher.pyroCoreCount + higher.pyroUltrasExtraCount >=
        lower.pyroCoreCount + lower.pyroUltrasExtraCount
    );
  }

  const t11Profile = computeUltrasSectionTierScale(11, false);
  const t1Profile = computeUltrasSectionTierScale(1, false);
  const wcProfile = computeUltrasSectionTierScale(9, true);
  assert.ok(t11Profile.spanFrac <= 0.30, 'Tier 11 ultra section should be compact (<=30% width)');
  assert.equal(t1Profile.spanFrac, 1.0, 'Tier 1 ultra section commands full Home Curva width');
  assert.equal(wcProfile.spanFrac, 1.0, 'World Cup fixtures use full Home Curva width');

  // 2. Actual 3D HomeCurva seat footprint grows steadily across promotions on the EXACT same stadium
  for (const style of ['continental_bowl', 'olympic_track'] as const) {
    const arch = computeStadiumArchitecture(25000, style);
    const dims = computeStadiumDimensions3D(arch, false);
    const countHomeCurva = (tier: number) => {
      const layout = buildStadiumSeatLayout(dims, tier, false);
      let curva = 0;
      let maxAbsZ = 0;
      for (let i = 0; i < layout.count; i++) {
        if (layout.section[i] === CrowdSection.HomeCurva) {
          curva++;
          maxAbsZ = Math.max(maxAbsZ, Math.abs(layout.z[i]));
        }
      }
      return { curva, maxAbsZ, total: layout.count };
    };

    const s11 = countHomeCurva(11);
    const s7 = countHomeCurva(7);
    const s4 = countHomeCurva(4);
    const s1 = countHomeCurva(1);

    // Same physical stadium total seats, but ultra section grows from small central core to full end
    assert.equal(s11.total, s1.total, `[${style}] Total stadium seat count must remain identical across tiers`);
    assert.ok(s11.curva > 0 && s11.curva < s7.curva, `[${style}] T11 (${s11.curva}) < T7 (${s7.curva})`);
    assert.ok(s7.curva < s4.curva, `[${style}] T7 (${s7.curva}) < T4 (${s4.curva})`);
    assert.ok(s4.curva < s1.curva, `[${style}] T4 (${s4.curva}) < T1 (${s1.curva})`);
    assert.ok(s11.curva < s1.curva * 0.25, `[${style}] Tier 11 ultra block (${s11.curva}) should be much smaller than Tier 1 (${s1.curva})`);
    assert.ok(s11.maxAbsZ < s1.maxAbsZ * 0.55, `[${style}] Tier 11 ultra block stays centrally clustered behind goal`);
  }
});

test('Fan Strategy modulates ultra-section growth: Ultras First grows quicker than Grassroots/Balanced, Executive Hospitality shrinks ultra section', () => {
  // 1. Across every division (Tier 11 -> Tier 1), Ultras First >= Balanced > Grassroots & Family > Executive Hospitality
  for (let tier = 11; tier >= 1; tier--) {
    const ultras = computeUltrasSectionTierScale(tier, false, 'ultras');
    const balanced = computeUltrasSectionTierScale(tier, false, 'balanced');
    const family = computeUltrasSectionTierScale(tier, false, 'family');
    const commercial = computeUltrasSectionTierScale(tier, false, 'commercial');

    if (tier >= 2) {
      assert.ok(
        ultras.spanFrac > balanced.spanFrac,
        `Tier ${tier}: Ultras First spanFrac (${ultras.spanFrac}) must grow quicker than Balanced (${balanced.spanFrac})`
      );
      assert.ok(
        ultras.depthFrac > balanced.depthFrac,
        `Tier ${tier}: Ultras First depthFrac (${ultras.depthFrac}) must exceed Balanced (${balanced.depthFrac})`
      );
    } else {
      assert.equal(ultras.spanFrac, 1.0);
    }

    assert.ok(
      ultras.spanFrac > family.spanFrac,
      `Tier ${tier}: Ultras First (${ultras.spanFrac}) must exceed Grassroots & Family (${family.spanFrac})`
    );
    assert.ok(
      balanced.spanFrac > family.spanFrac,
      `Tier ${tier}: Balanced (${balanced.spanFrac}) must exceed Grassroots & Family (${family.spanFrac})`
    );
    assert.ok(
      family.spanFrac > commercial.spanFrac,
      `Tier ${tier}: Grassroots & Family (${family.spanFrac}) must exceed Executive Hospitality (${commercial.spanFrac})`
    );
    assert.ok(
      family.depthFrac > commercial.depthFrac,
      `Tier ${tier}: Grassroots & Family depth (${family.depthFrac}) must exceed Executive Hospitality (${commercial.depthFrac})`
    );
  }

  // 2. Monotonic tier growth holds within every individual policy
  for (const policy of ['ultras', 'balanced', 'family', 'commercial'] as const) {
    for (let t = 11; t >= 2; t--) {
      const lower = computeUltrasSectionTierScale(t, false, policy);
      const higher = computeUltrasSectionTierScale(t - 1, false, policy);
      assert.ok(
        higher.spanFrac >= lower.spanFrac && higher.depthFrac >= lower.depthFrac,
        `[${policy}] Tier ${t - 1} must be >= Tier ${t}`
      );
    }
  }

  // 3. Verify 3D HomeCurva seat count reflects policy footprint on the exact same physical ground
  const arch = computeStadiumArchitecture(25000, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  const countCurva = (tier: number, policy: string) => {
    const layout = buildStadiumSeatLayout(dims, tier, false, policy);
    let curva = 0;
    for (let i = 0; i < layout.count; i++) {
      if (layout.section[i] === CrowdSection.HomeCurva) curva++;
    }
    return curva;
  };

  for (const tier of [11, 7, 4, 1]) {
    const cUltras = countCurva(tier, 'ultras');
    const cBalanced = countCurva(tier, 'balanced');
    const cFamily = countCurva(tier, 'family');
    const cCommercial = countCurva(tier, 'commercial');

    if (tier >= 2) {
      assert.ok(cUltras > cBalanced, `Tier ${tier}: Ultras First seats (${cUltras}) > Balanced (${cBalanced})`);
    }
    assert.ok(cUltras > cFamily, `Tier ${tier}: Ultras First seats (${cUltras}) > Grassroots (${cFamily})`);
    assert.ok(cFamily > cCommercial, `Tier ${tier}: Grassroots seats (${cFamily}) > Commercial (${cCommercial})`);
    assert.ok(cCommercial > 0, `Tier ${tier}: Commercial still retains a small core ultra pocket`);
  }
});

test('side-aware goal celebrations: home goals excite home fans while away fans stay subdued, and vice versa', () => {
  const samplePeak = (
    section: CrowdSection,
    goalSide: 'home' | 'away' | null,
    isAwayOverride?: boolean
  ) => {
    let maxJump = 0;
    let maxScarf = 0;
    let maxTilt = 0;
    for (let k = 0; k < 8; k++) {
      const phase = (k * 1.37) % (Math.PI * 2);
      const freq = 0.8 + k * 0.07;
      for (let step = 0; step < 60; step++) {
        const t = step * 0.04;
        const res = evaluateInstancedFanWave(
          0.35 + k * 0.08,
          phase,
          freq,
          section,
          t,
          true,
          goalSide !== null,
          true,
          (k % 4) / 3,
          goalSide,
          isAwayOverride
        );
        maxJump = Math.max(maxJump, res.jumpY);
        maxScarf = Math.max(maxScarf, res.scarfLift);
        maxTilt = Math.max(maxTilt, Math.abs(res.scarfTilt));
      }
    }
    return { maxJump, maxScarf, maxTilt };
  };

  // 1. Home goal: HomeCurva & NorthMain erupt; AwayEnd stays quiet with lowered scarves
  const homeGoalHomeCurva = samplePeak(CrowdSection.HomeCurva, 'home');
  const homeGoalNorth = samplePeak(CrowdSection.NorthMain, 'home');
  const homeGoalAwayEnd = samplePeak(CrowdSection.AwayEnd, 'home');

  assert.ok(homeGoalHomeCurva.maxJump > 0.35, `HomeCurva must leap high on home goal (${homeGoalHomeCurva.maxJump.toFixed(3)})`);
  assert.ok(homeGoalHomeCurva.maxScarf >= 0.72, `HomeCurva must raise scarves on home goal (${homeGoalHomeCurva.maxScarf.toFixed(2)})`);
  assert.ok(homeGoalNorth.maxJump > 0.22, `Home sideline fans must celebrate home goal (${homeGoalNorth.maxJump.toFixed(3)})`);
  assert.ok(homeGoalAwayEnd.maxJump <= 0.015, `AwayEnd must NOT celebrate home goals (got jump=${homeGoalAwayEnd.maxJump.toFixed(4)})`);
  assert.equal(homeGoalAwayEnd.maxScarf, 0, 'AwayEnd scarves must remain lowered on home goals');
  assert.equal(homeGoalAwayEnd.maxTilt, 0, 'AwayEnd scarf tilt must remain zero on home goals');

  // 2. Away goal: AwayEnd erupts wildly; HomeCurva & NorthMain fall silent with lowered scarves
  const awayGoalAwayEnd = samplePeak(CrowdSection.AwayEnd, 'away');
  const awayGoalHomeCurva = samplePeak(CrowdSection.HomeCurva, 'away');
  const awayGoalNorth = samplePeak(CrowdSection.NorthMain, 'away');

  assert.ok(awayGoalAwayEnd.maxJump > 0.30, `AwayEnd must erupt wildly on away goal (${awayGoalAwayEnd.maxJump.toFixed(3)})`);
  assert.ok(awayGoalAwayEnd.maxScarf >= 0.68, `AwayEnd must raise scarves on away goal (${awayGoalAwayEnd.maxScarf.toFixed(2)})`);
  assert.ok(awayGoalHomeCurva.maxJump <= 0.015, `HomeCurva must NOT celebrate away goals (got jump=${awayGoalHomeCurva.maxJump.toFixed(4)})`);
  assert.equal(awayGoalHomeCurva.maxScarf, 0, 'HomeCurva scarves must stay lowered on away goals');
  assert.ok(awayGoalNorth.maxJump <= 0.015, `Home sideline fans must NOT celebrate away goals (got jump=${awayGoalNorth.maxJump.toFixed(4)})`);
  assert.equal(awayGoalNorth.maxScarf, 0, 'Home sideline scarves must stay lowered on away goals');

  // 3. World Cup 50/50 split: East half fans (x > 0) celebrate away goals while West half (x < 0) stay quiet
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, 12, false), false);
  assert.equal(isFanOnAwaySide(CrowdSection.AwayEnd, 12, false), true);
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, 12, true), true);
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, -12, true), false);

  const wcEastOnAwayGoal = samplePeak(CrowdSection.NorthMain, 'away', true);
  const wcWestOnAwayGoal = samplePeak(CrowdSection.NorthMain, 'away', false);
  assert.ok(wcEastOnAwayGoal.maxJump > 0.25, 'World Cup away-half sideline must celebrate away goals');
  assert.ok(wcWestOnAwayGoal.maxJump <= 0.015, 'World Cup home-half sideline must not celebrate away goals');

  // 4. Helper contracts: resolveFanGoalReaction & resolveLive3DGoalSide
  assert.equal(resolveFanGoalReaction('home', false), 'celebrate');
  assert.equal(resolveFanGoalReaction('home', true), 'conceded');
  assert.equal(resolveFanGoalReaction('away', true), 'celebrate');
  assert.equal(resolveFanGoalReaction('away', false), 'conceded');
  assert.equal(resolveFanGoalReaction(null, false), 'none');

  assert.equal(resolveLive3DGoalSide({ isGoal: false, celebrationSide: 'away', celebrationTimer: 2 }), null);
  assert.equal(
    resolveLive3DGoalSide({
      isGoal: true,
      shootoutActive: true,
      shootoutScored: true,
      shootoutTaker: 'away',
      celebrationSide: 'home',
      celebrationTimer: 2,
    }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, celebrationTimer: 1.2, celebrationSide: 'away' }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, ballInFlight: true, ballIsGoalShot: true, possessionSide: 'away' }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, outcomeUserGoals: 0, outcomeOppGoals: 2 }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, outcomeUserGoals: 1, outcomeOppGoals: 2, subTick: 0 }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, outcomeUserGoals: 2, outcomeOppGoals: 2, subTick: 1 }),
    'away'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, outcomeUserGoals: 2, outcomeOppGoals: 2, subTick: 2 }),
    'home'
  );
  assert.equal(
    resolveLive3DGoalSide({ isGoal: true, forcedGoalSide: 'away' }),
    'away'
  );
});

test('safe-standing terrace packs HomeCurva >= 2.4x denser shoulder-to-shoulder when enabled, stays off in seated mode, and clears on bans/strikes', () => {
  for (const style of ['continental_bowl', 'english_box', 'olympic_track'] as const) {
    const arch = computeStadiumArchitecture(32000, style);
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims, 1, false, 'ultras');
    const fullProf = computeSeatOccupancyProfile(32000, 32000, true);
    const emptyProf = computeSeatOccupancyProfile(0, 32000, false);

    assert.ok(
      layout.standingExtra.count > 400,
      `[${style}] Expected rich standingExtra pool (>400), got ${layout.standingExtra.count}`
    );

    let baseCurvaSeated = 0;
    for (let i = 0; i < layout.count; i++) {
      if (
        layout.section[i] === CrowdSection.HomeCurva &&
        isSeatOccupied(layout, i, fullProf, 'ultras', false)
      ) {
        baseCurvaSeated++;
      }
    }

    let extraWhenSeated = 0;
    let extraWhenStanding = 0;
    let extraOnEmpty = 0;
    let extraOnStrike = 0;
    let extraOnBan = 0;

    for (let e = 0; e < layout.standingExtra.count; e++) {
      if (isStandingExtraOccupied(layout, e, fullProf, 'ultras', false, false)) extraWhenSeated++;
      if (isStandingExtraOccupied(layout, e, fullProf, 'ultras', false, true)) extraWhenStanding++;
      if (isStandingExtraOccupied(layout, e, emptyProf, 'ultras', true, true)) extraOnEmpty++;
      if (isStandingExtraOccupied(layout, e, fullProf, 'ultras', false, true, 0, false, 'ultra_strike')) {
        extraOnStrike++;
      }
      if (isStandingExtraOccupied(layout, e, fullProf, 'ultras', false, true, 0, false, 'stadium_ban')) {
        extraOnBan++;
      }
    }

    assert.equal(extraWhenSeated, 0, `[${style}] Standing-only supporters must NEVER appear in seated mode`);
    assert.equal(extraOnEmpty, 0, `[${style}] Empty bowl must clear 100% of standing-only supporters`);
    assert.equal(extraOnStrike, 0, `[${style}] Ultra strike must clear 100% of standing-only supporters`);
    assert.equal(extraOnBan, 0, `[${style}] Stadium ban must clear 100% of standing-only supporters`);

    const totalStandingCurva = baseCurvaSeated + extraWhenStanding;
    assert.ok(
      totalStandingCurva >= baseCurvaSeated * 2.4,
      `[${style}] Standing terrace (${totalStandingCurva}) must be >= 2.4x denser than seated curva (${baseCurvaSeated})`
    );
  }

  // Monotonic tier growth of standingExtra on the exact same physical ground while layout.count stays invariant
  const arch = computeStadiumArchitecture(28000, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  const l11 = buildStadiumSeatLayout(dims, 11, false, 'balanced');
  const l6 = buildStadiumSeatLayout(dims, 6, false, 'balanced');
  const l1 = buildStadiumSeatLayout(dims, 1, false, 'balanced');

  assert.equal(l11.count, l1.count, 'Molded stadium seat count must remain identical across tiers');
  assert.ok(l11.standingExtra.count > 0 && l11.standingExtra.count < l6.standingExtra.count);
  assert.ok(l6.standingExtra.count < l1.standingExtra.count);

  // Verify straight-stand standing supporters respect the crisp yellow stair gangways (±standingSpan * 0.17)
  const fullStandingSpan = Math.max(7.6, dims.straightHalfZ * 1.84);
  const gangwayZ = fullStandingSpan * 0.17;
  let onGangway = 0;
  for (let e = 0; e < l1.standingExtra.count; e++) {
    const z = l1.standingExtra.z[e];
    if (Math.abs(z - -gangwayZ) < 0.30 || Math.abs(z - gangwayZ) < 0.30) {
      onGangway++;
    }
  }
  assert.equal(onGangway, 0, 'Standing supporters must stay clear of the yellow stair gangways');
});

test('standing terrace crowd density scales realistically with attendance numbers (sparse reserve crowd vs mid vs sellout)', () => {
  const arch = computeStadiumArchitecture(30098, 'english_box');
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims, 2, false, 'balanced');

  const countStandingAt = (att: number) => {
    const prof = computeSeatOccupancyProfile(att, 30098, true);
    let extra = 0;
    let avgRow = 0;
    for (let e = 0; e < layout.standingExtra.count; e++) {
      if (isStandingExtraOccupied(layout, e, prof, 'balanced', false, true)) {
        extra++;
        avgRow += layout.standingExtra.rowFrac[e];
      }
    }
    return {
      extra,
      frac: extra / Math.max(1, layout.standingExtra.count),
      avgRow: extra > 0 ? avgRow / extra : 0,
    };
  };

  const sparse5Pct = countStandingAt(1500);   // ~5% (e.g. reserve match in 30k arena)
  const low20Pct = countStandingAt(6000);     // ~20%
  const mid50Pct = countStandingAt(15000);    // ~50%
  const sellout98Pct = countStandingAt(29600); // ~98%

  assert.ok(
    sparse5Pct.frac < 0.14,
    `At 5% attendance (1,500/30,098), standingExtra must stay realistically sparse (<14%), got ${(sparse5Pct.frac * 100).toFixed(1)}%`
  );
  assert.ok(
    sparse5Pct.avgRow < 0.30,
    `Sparse 5% standing fans should cluster in lower front rows behind the goal (avgRow=${sparse5Pct.avgRow.toFixed(2)})`
  );
  assert.ok(sparse5Pct.extra < low20Pct.extra, `20% (${low20Pct.extra}) > 5% (${sparse5Pct.extra})`);
  assert.ok(low20Pct.extra < mid50Pct.extra, `50% (${mid50Pct.extra}) > 20% (${low20Pct.extra})`);
  assert.ok(mid50Pct.extra < sellout98Pct.extra, `98% (${sellout98Pct.extra}) > 50% (${mid50Pct.extra})`);
  assert.ok(
    sellout98Pct.frac >= 0.94,
    `Near-sellout (98%) must pack >= 94% of the dense standing terrace, got ${(sellout98Pct.frac * 100).toFixed(1)}%`
  );
});

test('all clubs across Tier 1-11 receive authentic stadium styles and Magdeburg II shares Avnet Arena', async () => {
  const { ALL_CLUBS } = await import('../data/clubsData');
  const {
    estimateAwayVenueAttendance,
    getEffectiveStadiumName,
    resolveClubStadiumStyle,
  } = await import('./liveSimVisualEngine');

  const validStyles = new Set(['english_box', 'continental_bowl', 'olympic_track', 'open_terrace']);

  // Every single club in the database resolves to a valid stadium style
  for (const club of ALL_CLUBS) {
    const style = resolveClubStadiumStyle(club);
    assert.ok(validStyles.has(style), `Invalid stadium style '${style}' for ${club.country}:${club.id}`);
  }

  // English lower-league clubs (except real-world track venues West Ham ENG:710 and Gateshead ENG:800) must never get random Olympic tracks
  const engRandomTracks = ALL_CLUBS.filter(
    (c) => c.country === 'ENG' && c.id !== 710 && c.id !== 800 && resolveClubStadiumStyle(c) === 'olympic_track'
  );
  assert.equal(
    engRandomTracks.length,
    0,
    `Expected 0 non-West-Ham/Gateshead English clubs with olympic_track, found: ${engRandomTracks.map((c) => `${c.id}:${c.name}`).join(', ')}`
  );

  // Authentic Tier 2-4 real-world German stadium spot checks
  assert.equal(resolveClubStadiumStyle({ id: 23, country: 'GER', name: 'Karlsruher SC', stadium: 34302, tier: 2 }), 'english_box');
  assert.equal(resolveClubStadiumStyle({ id: 16, country: 'GER', name: 'VfL Bochum', stadium: 26000, tier: 2 }), 'english_box');
  assert.equal(resolveClubStadiumStyle({ id: 30, country: 'GER', name: '1. FC Nürnberg', stadium: 50000, tier: 2 }), 'olympic_track');
  assert.equal(resolveClubStadiumStyle({ id: 33, country: 'GER', name: 'Eintracht Braunschweig', stadium: 23325, tier: 2 }), 'olympic_track');
  assert.equal(resolveClubStadiumStyle({ id: 37, country: 'GER', name: 'Borussia Dortmund II', stadium: 9999, tier: 3 }), 'olympic_track');
  assert.equal(resolveClubStadiumStyle({ id: 92, country: 'GER', name: 'MSV Duisburg', stadium: 31500, tier: 4 }), 'english_box');

  // Magdeburg II shares the 30,098-seat Avnet Arena with the first team
  const magdeburgII = ALL_CLUBS.find((c) => c.country === 'GER' && c.id === 91);
  assert.ok(magdeburgII, 'Expected GER:91 Magdeburg II in ALL_CLUBS');
  assert.equal(magdeburgII.stadium, 30098);
  assert.equal(resolveClubStadiumStyle(magdeburgII), 'english_box');
  assert.equal(getEffectiveStadiumName({ ...magdeburgII, name: '1. FC Magdeburg II' }), 'Avnet Arena');

  // Away venue attendance estimator scales realistically and respects emptyBowl & derby boosts
  const normalAway = estimateAwayVenueAttendance({ id: 28, name: 'FC Schalke 04', tier: 2, stadium: 62271 }, 62271, { isDerby: false });
  const derbyAway = estimateAwayVenueAttendance({ id: 28, name: 'FC Schalke 04', tier: 2, stadium: 62271 }, 62271, { isDerby: true });
  assert.ok(normalAway > 35000 && normalAway <= 62271, `Expected realistic Tier 2 away crowd, got ${normalAway}`);
  assert.ok(derbyAway >= Math.round(62271 * 0.94), `Expected packed away derby crowd, got ${derbyAway}`);
  assert.equal(estimateAwayVenueAttendance({ id: 28, name: 'FC Schalke 04', tier: 2, stadium: 62271 }, 62271, { emptyBowl: true }), 0);
});

test('resolveActiveStadiumVenueView alternates Home and Away automatically on fixtures and honors manual overrides', async () => {
  const { resolveActiveStadiumVenueView } = await import('./liveSimVisualEngine');

  // Pre-kickoff (no active outcome): defaults to home in auto mode, switches to away on manual toggle
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'auto', canToggleAwayVenue: true, currentOutcome: undefined }),
    'home'
  );
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'away', canToggleAwayVenue: true, currentOutcome: undefined }),
    'away'
  );
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'home', canToggleAwayVenue: true, currentOutcome: undefined }),
    'home'
  );

  // Live simulation schedule alternating Home -> Away -> Home -> Away automatically switches back and forth
  const simulatedSequence = [true, false, true, false, true, false].map((isHome) =>
    resolveActiveStadiumVenueView({
      venueMode: 'auto',
      canToggleAwayVenue: true,
      currentOutcome: { isHome },
    })
  );
  assert.deepEqual(simulatedSequence, ['home', 'away', 'home', 'away', 'home', 'away']);

  // Manual override locks to requested venue until reset
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'home', canToggleAwayVenue: true, currentOutcome: { isHome: false } }),
    'home'
  );
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'away', canToggleAwayVenue: true, currentOutcome: { isHome: true } }),
    'away'
  );

  // Empty bowl / World Cup / missing opponent always locks to home
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'away', canToggleAwayVenue: false, currentOutcome: { isHome: false } }),
    'home'
  );
  assert.equal(
    resolveActiveStadiumVenueView({ venueMode: 'auto', canToggleAwayVenue: false, currentOutcome: { isHome: false } }),
    'home'
  );
});

test('StadiumWebGL3D keeps a persistent WebGLRenderer across Home/Away swaps and updates stadium size/design cleanly', async () => {
  const fs = await import('node:fs');
  const webglSrc = fs.readFileSync('src/components/StadiumWebGL3D.tsx', 'utf-8');

  // WebGLRenderer mount effect must depend only on [contextRestoreSeq], never structuralKey
  assert.ok(
    webglSrc.includes('}, [contextRestoreSeq]);'),
    'WebGLRenderer lifecycle effect must stay mounted across Home <-> Away structural swaps'
  );
  assert.ok(
    webglSrc.includes('data-scene-swaps'),
    'StadiumWebGL3D must track in-place scene swaps separately from WebGL context builds'
  );
  assert.ok(
    webglSrc.includes('frustumHalfRef.current = frustumHalf'),
    'StadiumWebGL3D must dynamically re-sync orthographic/perspective camera frustum on stadium size changes'
  );

  // Verify small Tier-6 open terrace, mid 30k English box, and giant 74k Olympic bowl produce distinct 3D footprints
  const smallDims = computeStadiumDimensions3D(computeStadiumArchitecture(3500, 'open_terrace'), false);
  const midDims = computeStadiumDimensions3D(computeStadiumArchitecture(30098, 'english_box'), false);
  const giantDims = computeStadiumDimensions3D(computeStadiumArchitecture(74475, 'olympic_track'), false);

  assert.ok(smallDims.standDepth < midDims.standDepth, 'Mid 30k stadium must have deeper stands than 3.5k ground');
  assert.ok(midDims.standDepth < giantDims.standDepth, 'Giant 74k bowl must have deeper stands than 30k ground');
  assert.equal(smallDims.isOvalTrackBowl, false);
  assert.equal(midDims.isOvalTrackBowl, false);
  assert.equal(giantDims.isOvalTrackBowl, true);
});

test('Home and Away stadium switches strictly invert Home stands and Away fan section colors (including custom club kits and amateur grounds)', async () => {
  const { resolveMatchdayHomeAndAwayFanColors } = await import('./liveSimVisualEngine');
  const fs = await import('node:fs');

  // 1. Standard clubs with hex values missing leading '#' (as stored in clubsData.ts)
  const magdeburg = { id: 91, name: '1. FC Magdeburg II', color: '005ca9' };
  const fulda = { id: 95, name: 'SG Barockstadt Fulda', color: 'e2001a' };

  const atHome = resolveMatchdayHomeAndAwayFanColors({
    userClub: magdeburg,
    opponentClub: fulda,
    isViewingAwayStadium: false,
  });
  const atAway = resolveMatchdayHomeAndAwayFanColors({
    userClub: magdeburg,
    opponentClub: fulda,
    isViewingAwayStadium: true,
  });

  assert.equal(atHome.homeFanColor, '#005CA9', 'At Home: Home stands must use user home color');
  assert.equal(atHome.awayFanColor, '#E2001A', 'At Home: Away fan section must use opponent home color');
  assert.equal(atAway.homeFanColor, '#E2001A', 'At Away: Home stands must use opponent home color');
  assert.equal(atAway.awayFanColor, '#005CA9', 'At Away: Away fan section must use user home color');
  assert.equal(atHome.homeFanColor, atAway.awayFanColor, 'Home color at Home must strictly equal Away fan color at Away');
  assert.equal(atHome.awayFanColor, atAway.homeFanColor, 'Away fan color at Home must strictly equal Home color at Away');

  // 2. Custom kit primary color override must follow user fans to the Away section when away
  const customizedUser = {
    id: 24,
    name: '1. FC Magdeburg',
    color: '005ca9',
    customKit: {
      home: {
        pattern: 'solid' as const,
        collar: 'crew' as const,
        primaryColor: '#10b981',
        secondaryColor: '#ffffff',
        trimColor: '#065f46',
        shortsColor: '#ffffff',
        socksColor: '#10b981',
        showCrest: true,
        showSponsor: true,
      },
      away: {
        pattern: 'solid' as const,
        collar: 'crew' as const,
        primaryColor: '#ffffff',
        secondaryColor: '#10b981',
        trimColor: '#065f46',
        shortsColor: '#10b981',
        socksColor: '#ffffff',
        showCrest: true,
        showSponsor: true,
      },
    },
  };
  const stPauli = { id: 12, name: 'FC St. Pauli', color: '61432d' };
  const customHome = resolveMatchdayHomeAndAwayFanColors({
    userClub: customizedUser,
    opponentClub: stPauli,
    isViewingAwayStadium: false,
  });
  const customAway = resolveMatchdayHomeAndAwayFanColors({
    userClub: customizedUser,
    opponentClub: stPauli,
    isViewingAwayStadium: true,
  });
  assert.equal(customHome.homeFanColor, '#10B981');
  assert.equal(customHome.awayFanColor, '#61432D');
  assert.equal(customAway.homeFanColor, '#61432D');
  assert.equal(customAway.awayFanColor, '#10B981');

  // 3. Even compact Tier 5-11 amateur grounds (<4,500 seats) must include a dedicated AwayEnd fan section
  const amateurArch = computeStadiumArchitecture(3500, 'open_terrace');
  const amateurDims = computeStadiumDimensions3D(amateurArch, false);
  assert.equal(amateurDims.isAmateurGround, true);
  const amateurLayout = buildStadiumSeatLayout(amateurDims);
  let amateurAwaySeats = 0;
  for (let i = 0; i < amateurLayout.count; i++) {
    if (amateurLayout.section[i] === CrowdSection.AwayEnd) amateurAwaySeats++;
  }
  assert.ok(amateurAwaySeats >= 12, `Expected >= 12 dedicated AwayEnd seats on compact amateur ground, got ${amateurAwaySeats}`);

  // 4. Builder must tint away banners and flags from opponentColor, while NEVER painting AwayEnd physical stadium seats in guest colors
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  assert.ok(builderSrc.includes('createAwayBannerTexture'), 'Builder must create tintable away front-rail banner texture');
  assert.equal(
    builderSrc.includes('paintAwayEndSeatsInPlace'),
    false,
    'AwayEnd physical stadium seats must NEVER be painted in the guest club color'
  );
  assert.equal(
    builderSrc.includes('PIXELATED_AWAY_PALETTE'),
    false,
    'AwayEnd physical stadium seats must always stay in the host stadium seat palette'
  );
  assert.ok(builderSrc.includes('awayBannerMaterials'), 'updateAwayTeamColors must tint away banners in-place');
  assert.ok(!builderSrc.includes('if (dims.hasTopStand && !dims.isAmateurGround) {\n      const awayFlagCount'), 'Away waving flags must render on amateur grounds too');
});

test('Ultra fan section cycles smoothly through bounce, arm-in-arm sway, scarf wall, and call-response with grounded jump physics', () => {
  // 1. Routine cycle & smooth crossfade normalization
  const sampleTimes = [4.0, 16.0, 28.0, 40.0];
  const expectedRoutines = ['bounce', 'sway', 'scarf_wall', 'call_response'] as const;
  for (let i = 0; i < sampleTimes.length; i++) {
    const ph = resolveUltraChantPhase(sampleTimes[i], true, false);
    assert.equal(ph.routine, expectedRoutines[i], `t=${sampleTimes[i]}s should be in ${expectedRoutines[i]}`);
    const sum = ph.bounceWeight + ph.swayWeight + ph.scarfWeight + ph.callResponseWeight;
    assert.ok(Math.abs(sum - 1) < 1e-6, `Routine weights must sum to 1 (got ${sum})`);
    assert.ok(ph.drumBeatPulse >= 0 && ph.drumBeatPulse <= 1, 'Drum pulse must stay in [0, 1]');
  }
  // Crossfade boundary at t = 12.8s (halfway through 1.6s fade from bounce -> sway)
  const fadeState = resolveUltraChantPhase(12.8, true, false);
  assert.ok(fadeState.bounceWeight > 0.3 && fadeState.swayWeight > 0.3, 'Routine transitions must crossfade smoothly without snapping');

  // 2. Compare physical movement signatures across routines for HomeCurva fans
  const measureRoutine = (tStart: number) => {
    let maxJump = 0;
    let maxSway = 0;
    let avgScarf = 0;
    let groundedSamples = 0;
    let airborneSamples = 0;
    let total = 0;
    for (let s = 0; s < 80; s++) {
      const t = tStart + s * 0.05; // 4s window inside routine
      const res = evaluateInstancedFanWave(0.1, 0.4, 1.0, CrowdSection.HomeCurva, t, true, false, true, 0.3);
      if (res.jumpY > maxJump) maxJump = res.jumpY;
      if (Math.abs(res.bodySway) > maxSway) maxSway = Math.abs(res.bodySway);
      avgScarf += res.scarfLift;
      if (res.jumpY === 0) groundedSamples++;
      else airborneSamples++;
      total++;
    }
    return { maxJump, maxSway, avgScarf: avgScarf / total, groundedFrac: groundedSamples / total, airborneFrac: airborneSamples / total };
  };

  const bounce = measureRoutine(3.0);
  const sway = measureRoutine(15.0);
  const scarfWall = measureRoutine(27.0);

  // Grounded jump physics: fans must spend realistic grounded dwell time between jumps (not perpetually mid-air)
  assert.ok(
    bounce.groundedFrac >= 0.35 && bounce.airborneFrac >= 0.35,
    `Grounded bounce must alternate real foot-plant dwell (${bounce.groundedFrac.toFixed(2)}) and airborne arc (${bounce.airborneFrac.toFixed(2)})`
  );
  // Arm-in-arm sway produces substantially larger lateral torso sway than pure bounce
  assert.ok(
    sway.maxSway > bounce.maxSway * 2.5,
    `Arm-in-arm sway (${sway.maxSway.toFixed(3)} rad) must clearly exceed bounce sway (${bounce.maxSway.toFixed(3)} rad)`
  );
  // Scarf wall elevates overhead scarves substantially above normal bounce
  assert.ok(
    scarfWall.avgScarf > bounce.avgScarf + 0.15 && scarfWall.avgScarf >= 0.85,
    `Scarf wall routine must hold dense overhead scarves (scarfWall=${scarfWall.avgScarf.toFixed(2)}, bounce=${bounce.avgScarf.toFixed(2)})`
  );
});

test('General seated fan section stays calm at rest, leans on attacking danger, contrasts sharply with Ultras, and erupts on goals', () => {
  const sampleSection = (
    section: CrowdSection,
    isLive: boolean,
    isGoal: boolean,
    ballDanger: number = 0
  ) => {
    let jumpSum = 0;
    let scarfSum = 0;
    let leanSum = 0;
    let swaySum = 0;
    let count = 0;
    for (let k = 0; k < 40; k++) {
      const angle = -1.2 + k * 0.06;
      const phase = (k * 1.91) % (Math.PI * 2);
      const freq = 0.72 + ((k * 5) % 13) * 0.05;
      const rowFrac = (k % 5) / 4;
      for (let s = 0; s < 20; s++) {
        const t = 2.0 + s * 0.15;
        const res = evaluateInstancedFanWave(
          angle,
          phase,
          freq,
          section,
          t,
          isLive,
          isGoal,
          false,
          rowFrac,
          isGoal ? 'home' : null,
          undefined,
          ballDanger
        );
        jumpSum += res.jumpY;
        scarfSum += res.scarfLift;
        leanSum += res.pitchLean;
        swaySum += Math.abs(res.bodySway);
        count++;
      }
    }
    return {
      avgJump: jumpSum / count,
      avgScarf: scarfSum / count,
      avgLean: leanSum / count,
      avgAbsSway: swaySum / count,
    };
  };

  // 1. Pre-match / Idle: general stands visibly bounce & sway in waves while HomeCurva ultras remain livelier
  const idleGeneral = sampleSection(CrowdSection.NorthMain, false, false, 0);
  const idleUltra = sampleSection(CrowdSection.HomeCurva, false, false, 0);
  assert.ok(
    idleGeneral.avgJump > 0.055 && idleGeneral.avgJump < 0.16,
    `Idle general stands should visibly ripple & bounce (avgJump=${idleGeneral.avgJump.toFixed(4)})`
  );
  assert.ok(
    idleGeneral.avgAbsSway > 0.09,
    `Idle general stands should have broadcast-visible organic sway (avgAbsSway=${idleGeneral.avgAbsSway.toFixed(4)})`
  );
  assert.ok(idleGeneral.avgScarf < 0.12, `Idle general stands should keep scarves mostly lowered (avgScarf=${idleGeneral.avgScarf.toFixed(3)})`);
  assert.ok(
    idleUltra.avgJump > idleGeneral.avgJump * 1.45,
    `Idle HomeCurva ultras (${idleUltra.avgJump.toFixed(3)}) must remain noticeably livelier than general stands (${idleGeneral.avgJump.toFixed(3)})`
  );

  // 2. Live play: general stands visibly bounce & ripple in waves, sway strongly, lean on danger, while ultras stay even higher energy
  const liveGeneralCalm = sampleSection(CrowdSection.NorthMain, true, false, 0);
  const liveGeneralDanger = sampleSection(CrowdSection.NorthMain, true, false, 0.95);
  const liveUltra = sampleSection(CrowdSection.HomeCurva, true, false, 0);
  assert.ok(
    liveGeneralCalm.avgJump > 0.17,
    `Live general stands must have unmistakably visible bouncing & wave movement (avgJump=${liveGeneralCalm.avgJump.toFixed(4)})`
  );
  assert.ok(
    liveGeneralCalm.avgAbsSway > 0.12,
    `Live general stands must sway visibly so main stands never look silent (avgAbsSway=${liveGeneralCalm.avgAbsSway.toFixed(4)})`
  );
  assert.ok(
    liveUltra.avgJump > liveGeneralCalm.avgJump * 1.15,
    `Live HomeCurva ultras (${liveUltra.avgJump.toFixed(3)}) must stay more active than general seated stands (${liveGeneralCalm.avgJump.toFixed(3)})`
  );
  assert.ok(
    liveGeneralDanger.avgLean > liveGeneralCalm.avgLean + 0.06,
    `General seated fans must lean forward when play enters attacking danger (calm=${liveGeneralCalm.avgLean.toFixed(3)}, danger=${liveGeneralDanger.avgLean.toFixed(3)})`
  );

  // 3. Home Goal: general seated stands erupt onto their feet!
  const goalGeneral = sampleSection(CrowdSection.NorthMain, true, true, 1.0);
  assert.ok(
    goalGeneral.avgJump > liveGeneralCalm.avgJump * 2.1,
    `General stands must erupt onto their feet on goals (live=${liveGeneralCalm.avgJump.toFixed(3)}, goal=${goalGeneral.avgJump.toFixed(3)})`
  );

  // 4. Away End runs an independent chant cycle from HomeCurva (never in lockstep with rivals)
  let diffSum = 0;
  for (let s = 0; s < 30; s++) {
    const t = s * 0.25;
    const h = evaluateInstancedFanWave(0.2, 0.5, 1.0, CrowdSection.HomeCurva, t, true, false, false, 0.4);
    const a = evaluateInstancedFanWave(0.2, 0.5, 1.0, CrowdSection.AwayEnd, t, true, false, false, 0.4);
    diffSum += Math.abs(h.jumpY - a.jumpY) + Math.abs(h.bodySway - a.bodySway);
  }
  assert.ok(diffSum / 30 > 0.04, 'AwayEnd must move on its own independent chant rhythm rather than mirroring HomeCurva');
});

test('away curva culture and profile authentically differentiate countries, tiers, club stature, reserves, and international trips', () => {
  // 1. Country culture classification
  assert.equal(resolveAwayCurvaCulture('GER', 'GER', false), 'strong_curva');
  assert.equal(resolveAwayCurvaCulture('ITA', 'ITA', false), 'strong_curva');
  assert.equal(resolveAwayCurvaCulture('POL', 'POL', false), 'strong_curva');
  assert.equal(resolveAwayCurvaCulture('JPN', 'JPN', false), 'organized_no_pyro');
  assert.equal(resolveAwayCurvaCulture('ENG', 'ENG', false), 'british_away');
  assert.equal(resolveAwayCurvaCulture('ESP', 'ESP', false), 'moderate_curva');
  assert.equal(resolveAwayCurvaCulture('ARG', 'ARG', false), 'no_away_curva');
  assert.equal(resolveAwayCurvaCulture('USA', 'USA', false), 'no_away_curva');
  assert.equal(resolveAwayCurvaCulture('AUS', 'AUS', false), 'no_away_curva');
  // Cross-border continental away trips override domestic restrictions
  assert.equal(resolveAwayCurvaCulture('ARG', 'BRA', false), 'moderate_curva');
  assert.equal(resolveAwayCurvaCulture('USA', 'GER', false), 'strong_curva');
  assert.equal(resolveAwayCurvaCulture('USA', 'USA', true), 'strong_curva');

  // 2. Strong European away curva (GER Tier 1 big city club)
  const gerBigT1 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 1, name: 'Borussia Dortmund', country: 'GER', tier: 1, stadium: 81365 },
    tier: 1,
    awayEndFill: 0.85,
  });
  assert.equal(gerBigT1.culture, 'strong_curva');
  assert.equal(gerBigT1.sizeTier, 'big');
  assert.equal(gerBigT1.hasAwayCurva, true);
  assert.equal(gerBigT1.allowAwayStanding, true);
  assert.ok(gerBigT1.maxAwayFlags >= 4 && gerBigT1.maxAwayTwoSticks >= 5 && gerBigT1.maxAwayPyro >= 2);

  // 3. Organized no-pyro away curva (JPN Tier 1)
  const jpnT1 = computeAwayCurvaProfile({
    hostCountry: 'JPN',
    awayClub: { id: 1801, name: 'Urawa Red Diamonds', country: 'JPN', tier: 1, stadium: 63700 },
    tier: 1,
    awayEndFill: 0.85,
  });
  assert.equal(jpnT1.culture, 'organized_no_pyro');
  assert.equal(jpnT1.hasAwayCurva, true);
  assert.equal(jpnT1.allowAwayStanding, true);
  assert.equal(jpnT1.maxAwayPyro, 0, 'Japan J-League away curva must never use pyro');
  assert.ok(jpnT1.maxAwayFlags >= 3 && jpnT1.maxAwayTwoSticks >= 4);

  // 4. British Away End (ENG Tier 1 vs Tier 3)
  const engT1 = computeAwayCurvaProfile({
    hostCountry: 'ENG',
    awayClub: { id: 701, name: 'Arsenal', country: 'ENG', tier: 1, stadium: 60704 },
    tier: 1,
    awayEndFill: 0.85,
  });
  assert.equal(engT1.culture, 'british_away');
  assert.equal(engT1.maxAwayTwoSticks, 0, 'English away ends do not use continental two-stick banners');
  assert.equal(engT1.maxAwayPyro, 0, 'English away ends must have zero pyro');

  // 5. No-away-curva domestic leagues (ARG sin público visitante, USA MLS)
  const argDom = computeAwayCurvaProfile({
    hostCountry: 'ARG',
    awayClub: { id: 1901, name: 'Boca Juniors', country: 'ARG', tier: 1, stadium: 54000 },
    tier: 1,
    awayEndFill: 0.85,
  });
  assert.equal(argDom.culture, 'no_away_curva');
  assert.equal(argDom.sizeTier, 'none');
  assert.equal(argDom.hasAwayCurva, false);
  assert.equal(argDom.allowAwayStanding, false);
  assert.equal(argDom.maxAwayFlags, 0);
  assert.equal(argDom.maxAwayTwoSticks, 0);
  assert.equal(argDom.maxAwayPyro, 0);
  assert.ok(argDom.turnoutScale <= 0.15);

  const usaDom = computeAwayCurvaProfile({
    hostCountry: 'USA',
    awayClub: { id: 2001, name: 'LA Galaxy', country: 'USA', tier: 1, stadium: 27000 },
    tier: 1,
    awayEndFill: 0.8,
  });
  assert.equal(usaDom.culture, 'no_away_curva');
  assert.equal(usaDom.allowAwayStanding, false);
  assert.equal(usaDom.maxAwayTwoSticks, 0);
  assert.equal(usaDom.maxAwayPyro, 0);

  // 6. Tier scaling (GER Tier 1 > Tier 4 > Tier 10)
  const gerT4 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 74, name: 'Kickers Offenbach', country: 'GER', tier: 4, stadium: 20500 },
    tier: 4,
    awayEndFill: 0.8,
  });
  const gerT10 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 199, name: 'SV Kreisliga', country: 'GER', tier: 10, stadium: 1200 },
    tier: 10,
    awayEndFill: 0.8,
  });
  assert.ok(gerBigT1.spanFrac > gerT4.spanFrac && gerT4.spanFrac > gerT10.spanFrac);
  assert.ok(gerBigT1.maxAwayFlags >= gerT4.maxAwayFlags && gerT4.maxAwayFlags >= gerT10.maxAwayFlags);

  // 7. Visiting club stature in same tier: big city > small-town/village (Unterhaching) > reserve team
  const gerDuisburgT3 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 44, name: 'MSV Duisburg', country: 'GER', tier: 3, stadium: 31500 },
    tier: 3,
    awayEndFill: 0.8,
  });
  const gerUnterhachingT3 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 56, name: 'SpVgg Unterhaching', country: 'GER', tier: 3, stadium: 15053 },
    tier: 3,
    awayEndFill: 0.8,
  });
  const gerReserveT3 = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 62, name: 'Borussia Dortmund II', country: 'GER', tier: 3, stadium: 10000, isReserve: true },
    tier: 3,
    awayEndFill: 0.8,
  });
  assert.ok(gerDuisburgT3.spanFrac > gerUnterhachingT3.spanFrac);
  assert.ok(gerUnterhachingT3.spanFrac > gerReserveT3.spanFrac);
  assert.equal(gerReserveT3.hasAwayCurva, false);
  assert.equal(gerReserveT3.allowAwayStanding, false);
  assert.equal(gerReserveT3.maxAwayFlags, 0);
  assert.equal(gerReserveT3.maxAwayTwoSticks, 0);
  assert.equal(gerReserveT3.maxAwayPyro, 0);

  // 8. Derby surge & Ultras First away policy boost
  const gerT4DerbyUltras = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 74, name: 'Kickers Offenbach', country: 'GER', tier: 4, stadium: 20500 },
    tier: 4,
    awayStadiumPolicy: 'ultras',
    isDerby: true,
    awayEndFill: 0.9,
  });
  assert.ok(gerT4DerbyUltras.spanFrac > gerT4.spanFrac);
  assert.ok(gerT4DerbyUltras.maxAwayFlags >= gerT4.maxAwayFlags);
});

test('awayStandingExtra pre-allocates cleanly on rectangular and oval bowls and gates occupancy by away curva profile', () => {
  const rectArch = computeStadiumArchitecture(48000, 'continental_bowl');
  const rectLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(rectArch, false), 1, false);
  const ovalArch = computeStadiumArchitecture(54000, 'olympic_track');
  const ovalLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(ovalArch, false), 1, false);

  assert.ok(
    rectLayout.awayStandingExtra.count >= 40,
    `Expected pre-allocated rectangular awayStandingExtra slots, got ${rectLayout.awayStandingExtra.count}`
  );
  assert.ok(
    ovalLayout.awayStandingExtra.count >= 30,
    `Expected pre-allocated oval awayStandingExtra slots, got ${ovalLayout.awayStandingExtra.count}`
  );

  const fullProfile = computeSeatOccupancyProfile(44000, 48000, true);
  const gerBigProfile = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 1, name: 'Borussia Dortmund', country: 'GER', tier: 1, stadium: 81365 },
    tier: 1,
    awayEndFill: fullProfile.awayEndFill,
  });
  const gerMicroProfile = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 56, name: 'SpVgg Unterhaching', country: 'GER', tier: 4, stadium: 15053 },
    tier: 4,
    awayEndFill: fullProfile.awayEndFill,
  });
  const usaDomesticProfile = computeAwayCurvaProfile({
    hostCountry: 'USA',
    awayClub: { id: 2001, name: 'LA Galaxy', country: 'USA', tier: 1, stadium: 27000 },
    tier: 1,
    awayEndFill: fullProfile.awayEndFill,
  });

  const countAwayActive = (profile: ReturnType<typeof computeAwayCurvaProfile>, empty = false) => {
    let baseAway = 0;
    let extraAway = 0;
    for (let i = 0; i < rectLayout.count; i++) {
      if (
        rectLayout.section[i] === CrowdSection.AwayEnd &&
        isSeatOccupied(rectLayout, i, fullProfile, 'balanced', empty, 3, false, null, profile)
      ) {
        baseAway++;
      }
    }
    for (let ae = 0; ae < rectLayout.awayStandingExtra.count; ae++) {
      if (isAwayStandingExtraOccupied(rectLayout, ae, fullProfile, empty, profile, 3, false, null)) {
        extraAway++;
      }
    }
    return { baseAway, extraAway, total: baseAway + extraAway };
  };

  const gerBigCounts = countAwayActive(gerBigProfile);
  const gerMicroCounts = countAwayActive(gerMicroProfile);
  const usaDomCounts = countAwayActive(usaDomesticProfile);
  const emptyCounts = countAwayActive(gerBigProfile, true);

  assert.ok(gerBigCounts.extraAway > 25, `GER T1 big away curva should pack dense standing extras, got ${gerBigCounts.extraAway}`);
  assert.ok(
    gerBigCounts.total > gerMicroCounts.total * 1.4,
    `GER T1 big away curva (${gerBigCounts.total}) must clearly dwarf T4 small-town pocket (${gerMicroCounts.total})`
  );
  assert.equal(usaDomCounts.extraAway, 0, 'USA domestic away pocket must have 0 dense standing extras');
  assert.ok(usaDomCounts.total < gerBigCounts.total * 0.45, 'USA domestic away pocket must be far smaller than GER T1 away curva');
  assert.equal(emptyCounts.total, 0, 'Empty bowl must render 0 away fans');

  // Security steward deployment scales down for no-away-curva domestic matches
  const secGer = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 48000,
    stadiumPolicy: 'balanced',
    isDerby: true,
    emptyBowl: false,
    isMatchdayActive: true,
    homeEndFill: 0.9,
    awayEndFill: 0.9,
    awayCurvaScaleMult: gerBigProfile.spanFrac,
    awayCurvaCulture: gerBigProfile.culture,
  });
  const secUsa = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 48000,
    stadiumPolicy: 'balanced',
    isDerby: false,
    emptyBowl: false,
    isMatchdayActive: true,
    homeEndFill: 0.9,
    awayEndFill: 0.9,
    awayCurvaScaleMult: usaDomesticProfile.spanFrac,
    awayCurvaCulture: usaDomesticProfile.culture,
  });
  assert.ok(
    secGer.awayCount > secUsa.awayCount,
    `Strong European away derby (${secGer.awayCount}) should deploy more away stewards than quiet MLS fixture (${secUsa.awayCount})`
  );
});

test('Home Curva safe-standing concrete terrace cleanly separates from flanking bucket seats with zero overlap or divider clipping', () => {
  // 1. Single-tier compact block (FSV Zwickau-style 10k Tier 4 english_box)
  const zwickauArch = computeStadiumArchitecture(10134, 'english_box');
  const zwickauDims = computeStadiumDimensions3D(zwickauArch, false);
  assert.equal(zwickauDims.hasUpperRing, false, '10k stadium should be single-tier');
  const zwickauLayout = buildStadiumSeatLayout(zwickauDims, 4, false, 'balanced');
  const zFp = zwickauLayout.homeStandingFootprint;

  assert.equal(zFp.enabled, true);
  assert.equal(zFp.isFullHeight, true, 'Single-tier standing block must run full height so no red seats float behind it');
  assert.equal(zFp.maxRowFrac, 1.0);
  assert.equal(zFp.isFullWidth, false, 'Tier 4 balanced compact curva should have seated wing blocks flanking it');

  let insideTerraceCount = 0;
  let outsideHomeEndCount = 0;
  let minOutsideClearance = Infinity;
  for (let i = 0; i < zwickauLayout.count; i++) {
    // Identify Home End seats (facing +X -> rotY === Math.PI/2, x <= -standInnerX)
    const isHomeEndSeat =
      Math.abs(zwickauLayout.rotY[i] - Math.PI / 2) < 1e-3 &&
      zwickauLayout.x[i] <= -zwickauDims.standInnerX + 0.1;
    if (!isHomeEndSeat) {
      assert.equal(zwickauLayout.inHomeStandingTerrace[i], 0, 'Non-Home-End seat must never be flagged inHomeStandingTerrace');
      continue;
    }
    const absZ = Math.abs(zwickauLayout.z[i]);
    const expectedInside = absZ <= zFp.halfSpanZ + 1e-4 && zwickauLayout.rowFrac[i] <= zFp.maxRowFrac + 1e-4;
    assert.equal(
      zwickauLayout.inHomeStandingTerrace[i] === 1,
      expectedInside,
      `Seat z=${zwickauLayout.z[i].toFixed(2)} rf=${zwickauLayout.rowFrac[i].toFixed(2)} must match concrete terrace footprint exactly`
    );
    if (expectedInside) {
      insideTerraceCount++;
    } else {
      outsideHomeEndCount++;
      assert.notEqual(
        zwickauLayout.section[i],
        CrowdSection.HomeCurva,
        'Seats outside the standing terrace must never be tagged HomeCurva'
      );
      minOutsideClearance = Math.min(minOutsideClearance, absZ - zFp.halfSpanZ);
    }
  }
  assert.ok(insideTerraceCount > 40, `Expected substantial standing terrace seats, got ${insideTerraceCount}`);
  assert.ok(outsideHomeEndCount > 40, `Expected flanking red bucket seat wings, got ${outsideHomeEndCount}`);
  assert.ok(
    minOutsideClearance >= 0.28,
    `Outside bucket seats must maintain >= 0.28 clearance from divider kerb (got ${minOutsideClearance.toFixed(3)})`
  );

  // Zero standingExtra fans spilling past the side divider walls onto seated wings
  assert.ok(zwickauLayout.standingExtra.count > 20);
  for (let e = 0; e < zwickauLayout.standingExtra.count; e++) {
    const absZ = Math.abs(zwickauLayout.standingExtra.z[e]);
    assert.ok(
      absZ <= zFp.halfSpanZ - 0.18,
      `standingExtra fan z=${zwickauLayout.standingExtra.z[e].toFixed(2)} spilled past side divider ±${zFp.halfSpanZ.toFixed(2)}`
    );
  }

  // 2. Multi-tier compact curve (35k continental_bowl Tier 5 -> lower-tier standing, upper-tier seated)
  const multiArch = computeStadiumArchitecture(35000, 'continental_bowl');
  const multiDims = computeStadiumDimensions3D(multiArch, false);
  assert.equal(multiDims.hasUpperRing, true);
  const multiLayout = buildStadiumSeatLayout(multiDims, 5, false, 'balanced');
  const mFp = multiLayout.homeStandingFootprint;

  assert.equal(mFp.isFullHeight, false, 'Compact Tier 5 curva on 2-tier bowl should occupy lower tier only');
  assert.equal(mFp.maxRowFrac, 0.475);
  let upperSeatedAboveTerrace = 0;
  for (let i = 0; i < multiLayout.count; i++) {
    const isHomeEndSeat =
      Math.abs(multiLayout.rotY[i] - Math.PI / 2) < 1e-3 &&
      multiLayout.x[i] <= -multiDims.standInnerX + 0.1;
    if (!isHomeEndSeat) continue;
    if (multiLayout.rowFrac[i] >= 0.48) {
      assert.equal(multiLayout.inHomeStandingTerrace[i], 0, 'Upper-tier rows must remain seated above lower standing block');
      upperSeatedAboveTerrace++;
    }
  }
  assert.ok(upperSeatedAboveTerrace > 60);
  for (let e = 0; e < multiLayout.standingExtra.count; e++) {
    assert.ok(multiLayout.standingExtra.rowFrac[e] <= mFp.maxRowFrac, 'standingExtra must stay in lower tier');
    assert.ok(Math.abs(multiLayout.standingExtra.z[e]) <= mFp.halfSpanZ - 0.18, 'standingExtra must stay inside side dividers');
  }

  // 3. Full-stand Tier 1 wall (48k english_box -> 100% of Home End seats inside terrace)
  const wallArch = computeStadiumArchitecture(48000, 'english_box');
  const wallDims = computeStadiumDimensions3D(wallArch, false);
  const wallLayout = buildStadiumSeatLayout(wallDims, 1, false, 'ultras');
  assert.equal(wallLayout.homeStandingFootprint.isFullWidth, true);
  assert.equal(wallLayout.homeStandingFootprint.isFullHeight, true);
  for (let i = 0; i < wallLayout.count; i++) {
    const isHomeEndSeat =
      Math.abs(wallLayout.rotY[i] - Math.PI / 2) < 1e-3 &&
      wallLayout.x[i] <= -wallDims.standInnerX + 0.1;
    if (isHomeEndSeat) {
      assert.equal(wallLayout.inHomeStandingTerrace[i], 1, 'Full Tier 1 wall must convert 100% of Home End seats');
    }
  }

  // 4. Oval track bowl (45k olympic_track Tier 4 -> strict angular & rowFrac containment)
  const ovalArch = computeStadiumArchitecture(45000, 'olympic_track');
  const ovalDims = computeStadiumDimensions3D(ovalArch, false);
  const ovalLayout = buildStadiumSeatLayout(ovalDims, 4, false, 'balanced');
  const oFp = ovalLayout.homeStandingFootprint;
  assert.equal(oFp.enabled, true);
  assert.equal(oFp.isOval, true);
  for (let e = 0; e < ovalLayout.standingExtra.count; e++) {
    const cx = ovalLayout.standingExtra.x[e];
    const cz = ovalLayout.standingExtra.z[e];
    const angFromWest = Math.abs(Math.atan2(cz / ovalDims.ovalInnerRz, -cx / ovalDims.ovalInnerRx));
    assert.ok(
      angFromWest <= oFp.halfArcRad + 0.03,
      `Oval standingExtra angle ${angFromWest.toFixed(3)} exceeded terrace arc ${oFp.halfArcRad.toFixed(3)}`
    );
    assert.ok(ovalLayout.standingExtra.rowFrac[e] <= oFp.maxRowFrac + 0.01);
  }
});

test('Neutral Club Finals enforce an exact 50/50 audience split with equal sellout density and dual-half goal reactions', () => {
  const finalArch = computeStadiumArchitecture(70000, 'continental_bowl');
  const finalDims = computeStadiumDimensions3D(finalArch, false);
  const finalLayout = buildStadiumSeatLayout(finalDims, 1, false, 'ultras');
  const soldOutProfile = computeSeatOccupancyProfile(69650, 70000, true, {
    awayTurnoutFactor: 1.0,
    isWorldCup: true,
    tier: 1,
  });

  // Even if the away finalist has a tiny/no-curva domestic profile (e.g. MLS club in Leagues Challenge final),
  // a neutral final MUST pack both halves equally at 50/50!
  const smallAwayProfile = computeAwayCurvaProfile({
    hostCountry: 'USA',
    tier: 1,
    awayClub: { name: 'Charlotte FC', country: 'USA', tier: 1, stadium: 38000 },
    awayEndFill: 0.4,
  });

  let homeHalfOccupied = 0;
  let awayHalfOccupied = 0;
  for (let i = 0; i < finalLayout.count; i++) {
    const occ = isSeatOccupied(
      finalLayout,
      i,
      soldOutProfile,
      'ultras',
      false,
      7,
      false, // isWorldCup = false (club final!)
      null,
      smallAwayProfile,
      true // isNeutralFinal = true
    );
    if (!occ) continue;
    const sec = finalLayout.section[i] as CrowdSection;
    const isAway = isFanOnAwaySide(sec, finalLayout.x[i], false, true);
    if (isAway) awayHalfOccupied++;
    else homeHalfOccupied++;
  }

  const totalOcc = homeHalfOccupied + awayHalfOccupied;
  assert.ok(totalOcc > 500, `Final bowl must be densely occupied, got ${totalOcc}`);
  const awayShare = awayHalfOccupied / totalOcc;
  assert.ok(
    awayShare >= 0.47 && awayShare <= 0.53,
    `Neutral final audience must be 50/50 (away share ${(awayShare * 100).toFixed(1)}%, home=${homeHalfOccupied}, away=${awayHalfOccupied})`
  );

  // Regular club match (isNeutralFinal=false) keeps North/South midfield seats on Home side
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, 12, false, false), false);
  // Neutral final (isNeutralFinal=true) splits North/South midfield seats 50/50 across x=0
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, 12, false, true), true);
  assert.equal(isFanOnAwaySide(CrowdSection.NorthMain, -12, false, true), false);
  assert.equal(isFanOnAwaySide(CrowdSection.SouthMain, 12, false, true), true);
  assert.equal(isFanOnAwaySide(CrowdSection.SouthMain, -12, false, true), false);

  // Neutral all-seater finals disable lopsided away standing extras
  for (let ae = 0; ae < finalLayout.awayStandingExtra.count; ae++) {
    assert.equal(
      isAwayStandingExtraOccupied(finalLayout, ae, soldOutProfile, false, smallAwayProfile, 7, false, null, true),
      false
    );
  }
});

test('Zero-allocation scratch overloads in crowd kinematics and pyro envelope match allocating outputs bit-for-bit', () => {
  const homeChantOut: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 0,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const awayChantOut: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 0,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const motionOut: InstancedFanMotionSample = {
    jumpY: 0,
    scarfLift: 0,
    scarfTilt: 0,
    bodySway: 0,
    pitchLean: 0,
    squashY: 1,
    headYaw: 0,
  };
  const pyroOut = { flareIntensity: 0, smokeIntensity: 0 };

  const sections = [CrowdSection.HomeCurva, CrowdSection.AwayEnd, CrowdSection.NorthMain];
  const goalSides: Array<'home' | 'away' | null> = [null, 'home', 'away'];

  for (const t of [0.42, 3.15, 11.8, 22.6]) {
    for (const isLive of [false, true]) {
      for (const goalSide of goalSides) {
        const isGoal = goalSide !== null;
        const homeCelebrating = goalSide === 'home';
        const awayCelebrating = goalSide === 'away';
        const expectedHomeChant = resolveUltraChantPhase(t, isLive, homeCelebrating, 0);
        const actualHomeChant = resolveUltraChantPhase(t, isLive, homeCelebrating, 0, homeChantOut);
        assert.strictEqual(actualHomeChant, homeChantOut);
        assert.deepEqual(actualHomeChant, expectedHomeChant);

        const expectedAwayChant = resolveUltraChantPhase(t * 0.94, isLive, awayCelebrating, 18.0);
        const actualAwayChant = resolveUltraChantPhase(
          t * 0.94,
          isLive,
          awayCelebrating,
          18.0,
          awayChantOut
        );
        assert.strictEqual(actualAwayChant, awayChantOut);
        assert.deepEqual(actualAwayChant, expectedAwayChant);

        for (const section of sections) {
          const expectedMotion = evaluateInstancedFanWave(
            0.37,
            1.91,
            1.14,
            section,
            t,
            isLive,
            isGoal,
            true,
            0.45,
            goalSide,
            section === CrowdSection.AwayEnd,
            0.35,
            0.9
          );
          const actualMotion = evaluateInstancedFanWave(
            0.37,
            1.91,
            1.14,
            section,
            t,
            isLive,
            isGoal,
            true,
            0.45,
            goalSide,
            section === CrowdSection.AwayEnd,
            0.35,
            0.9,
            motionOut,
            actualHomeChant,
            actualAwayChant
          );
          assert.strictEqual(actualMotion, motionOut);
          assert.deepEqual(actualMotion, expectedMotion);
        }
      }
    }

    for (const isGoal of [false, true]) {
      for (const isUltras of [false, true]) {
        const expectedPyro = computePyroBurstEnvelope(t, isGoal, isUltras, 1.4);
        const actualPyro = computePyroBurstEnvelope(t, isGoal, isUltras, 1.4, pyroOut);
        assert.strictEqual(actualPyro, pyroOut);
        assert.deepEqual(actualPyro, expectedPyro);
      }
    }
  }

  // computeStandingFanMetrics returns frozen cached objects without per-fan heap allocations
  const standingA = computeStandingFanMetrics(CrowdSection.HomeCurva, true, false);
  const standingB = computeStandingFanMetrics(CrowdSection.AwayEnd, false, true);
  const seatedA = computeStandingFanMetrics(CrowdSection.NorthMain, true, false);
  const seatedB = computeStandingFanMetrics(CrowdSection.AwayEnd, true, false);
  assert.strictEqual(standingA, standingB);
  assert.strictEqual(seatedA, seatedB);
  assert.notStrictEqual(standingA, seatedA);
});

test('Scarves vs. pure jumping balance: bounce & sway keep most fans scarf-free while scarf_wall lifts dense overhead scarves and goals mix both', () => {
  const measureScarfShare = (tStart: number, isGoal: boolean, scarfMult: number = 1.0) => {
    let raised = 0;
    let total = 0;
    for (let k = 0; k < 50; k++) {
      const angle = -0.6 + k * 0.025;
      const phase = (k * 1.73) % (Math.PI * 2);
      const freq = 0.72 + ((k * 7) % 13) * 0.06;
      const rowFrac = (k % 5) / 4;
      const res = evaluateInstancedFanWave(
        angle,
        phase,
        freq,
        CrowdSection.HomeCurva,
        tStart,
        true,
        isGoal,
        true,
        rowFrac,
        isGoal ? 'home' : null,
        false,
        0,
        1.0,
        undefined,
        undefined,
        undefined,
        1.0,
        scarfMult
      );
      if (res.scarfLift > 0.14) raised++;
      total++;
    }
    return raised / total;
  };

  const bounceShare = measureScarfShare(4.0, false);
  const swayShare = measureScarfShare(16.0, false);
  const scarfWallShare = measureScarfShare(28.0, false);
  const goalShare = measureScarfShare(4.0, true);

  assert.ok(
    bounceShare <= 0.35,
    `Bounce routine should be predominantly pure jumping without scarves (got ${(bounceShare * 100).toFixed(0)}%)`
  );
  assert.ok(
    swayShare <= 0.40,
    `Sway routine should keep majority scarf-free arm-in-arm (got ${(swayShare * 100).toFixed(0)}%)`
  );
  assert.ok(
    scarfWallShare >= 0.85,
    `Scarf wall routine must raise a dense overhead scarf display (got ${(scarfWallShare * 100).toFixed(0)}%)`
  );
  assert.ok(
    goalShare >= 0.35 && goalShare <= 0.72,
    `Goal celebrations should balance raised scarves and pure wild jumping without scarves (got ${(goalShare * 100).toFixed(0)}%)`
  );
});

test('Main stands erupt strongly on goals and scale energy & scarves cleanly with Fan Culture Investment (minimal vs fortress)', () => {
  const sampleMain = (isGoal: boolean, mainEnergy: number, scarfMult: number) => {
    let jumpSum = 0;
    let scarfRaised = 0;
    let count = 0;
    for (let k = 0; k < 40; k++) {
      const angle = -1.2 + k * 0.06;
      const phase = (k * 1.91) % (Math.PI * 2);
      const freq = 0.75 + ((k * 5) % 11) * 0.06;
      const rowFrac = (k % 5) / 4;
      for (let s = 0; s < 12; s++) {
        const t = 2.0 + s * 0.2;
        const res = evaluateInstancedFanWave(
          angle,
          phase,
          freq,
          CrowdSection.NorthMain,
          t,
          true,
          isGoal,
          false,
          rowFrac,
          isGoal ? 'home' : null,
          false,
          0.3,
          1.0,
          undefined,
          undefined,
          undefined,
          mainEnergy,
          scarfMult
        );
        jumpSum += res.jumpY;
        if (res.scarfLift > 0.14) scarfRaised++;
        count++;
      }
    }
    return { avgJump: jumpSum / count, scarfShare: scarfRaised / count };
  };

  const minimalLive = sampleMain(false, 0.62, 0.45);
  const standardLive = sampleMain(false, 1.0, 1.0);
  const fortressLive = sampleMain(false, 1.62, 1.44);
  const standardGoal = sampleMain(true, 1.0, 1.0);

  assert.ok(
    standardGoal.avgJump >= 0.36,
    `Main stand goal eruption must be unmistakable at broadcast scale (got avgJump=${standardGoal.avgJump.toFixed(3)})`
  );
  assert.ok(
    minimalLive.avgJump < standardLive.avgJump && standardLive.avgJump < fortressLive.avgJump,
    `Main stand live energy must scale Minimal (${minimalLive.avgJump.toFixed(3)}) < Standard (${standardLive.avgJump.toFixed(3)}) < Fortress (${fortressLive.avgJump.toFixed(3)})`
  );
  assert.ok(
    minimalLive.scarfShare < fortressLive.scarfShare,
    `Fortress investment (${(fortressLive.scarfShare * 100).toFixed(0)}%) must lift more main-stand scarves than Minimal (${(minimalLive.scarfShare * 100).toFixed(0)}%)`
  );
});

test('Crowd jumping uses C1-smooth elastic bounce arcs, coherent spatial wave ripples on main stands, and squash-and-stretch', () => {
  // 1. C1-smooth takeoff, realistic athletic jump height ceiling, & expressive squash-and-stretch
  let minSquash = 2;
  let maxSquash = 0;
  let maxJump = 0;
  let maxTakeoffDelta = 0;
  let prevJump = 0;
  for (let i = 0; i <= 120; i++) {
    const t = 2.0 + i * 0.008; // 125 Hz fine sampling
    const s = evaluateInstancedFanWave(
      0.1,
      0.4,
      1.0,
      CrowdSection.HomeCurva,
      t,
      true,
      false,
      true,
      0.35
    );
    minSquash = Math.min(minSquash, s.squashY);
    maxSquash = Math.max(maxSquash, s.squashY);
    maxJump = Math.max(maxJump, s.jumpY);
    if (i > 0 && prevJump === 0 && s.jumpY > 0) {
      maxTakeoffDelta = Math.max(maxTakeoffDelta, s.jumpY - prevJump);
    }
    prevJump = s.jumpY;
  }
  assert.ok(
    minSquash < 0.94 && maxSquash > 1.08,
    `Bounce should exhibit expressive knee-load squash (${minSquash.toFixed(3)}) and apex stretch (${maxSquash.toFixed(3)})`
  );
  assert.ok(
    maxJump >= 0.45 && maxJump <= 1.15,
    `Live HomeCurva peak jump must be broadcast-readable yet grounded & athletic (got ${maxJump.toFixed(3)})`
  );
  assert.ok(
    maxTakeoffDelta < 0.025,
    `C1-smooth takeoff must launch smoothly from grounded contact without an instantaneous snap (got ${maxTakeoffDelta.toFixed(4)})`
  );

  // 2. Neighboring seats in NorthMain move with coherent wave fluidity (positive correlation)
  let sumA = 0;
  let sumB = 0;
  const samplesA: number[] = [];
  const samplesB: number[] = [];
  for (let i = 0; i < 60; i++) {
    const t = 1.5 + i * 0.05;
    const a = evaluateInstancedFanWave(0.10, 0.5, 1.0, CrowdSection.NorthMain, t, true, false, false, 0.4).jumpY;
    const b = evaluateInstancedFanWave(0.16, 0.8, 1.05, CrowdSection.NorthMain, t, true, false, false, 0.4).jumpY;
    samplesA.push(a);
    samplesB.push(b);
    sumA += a;
    sumB += b;
  }
  const meanA = sumA / samplesA.length;
  const meanB = sumB / samplesB.length;
  let cov = 0;
  let varA = 0;
  let varB = 0;
  for (let i = 0; i < samplesA.length; i++) {
    const da = samplesA[i] - meanA;
    const db = samplesB[i] - meanB;
    cov += da * db;
    varA += da * da;
    varB += db * db;
  }
  const corr = cov / Math.sqrt(Math.max(1e-9, varA * varB));
  assert.ok(
    corr > 0.65,
    `Adjacent main-stand seats should flow in coherent liquid waves rather than uncorrelated jitter (corr=${corr.toFixed(3)})`
  );
});

test('writeYXZInstanceMatrix matches THREE.Object3D YXZ matrices exactly and overrideDrumPhase keeps goal transitions phase-continuous', () => {
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const buf = new Float32Array(32);

  const cases = [
    { px: 12.5, py: 4.2, pz: -18.7, rx: 0.14, ry: 1.23, rz: -0.21, sx: 1.08, sy: 0.94, sz: 1.0 },
    { px: -22.1, py: 8.6, pz: 9.4, rx: -0.09, ry: -2.41, rz: 0.32, sx: 0.85, sy: 1.24, sz: 0.95 },
    { px: 0, py: 0.5, pz: 15.0, rx: 0.28, ry: Math.PI, rz: 0.18, sx: 1.1, sy: 1.05, sz: 1.02 },
  ];
  for (const c of cases) {
    dummy.position.set(c.px, c.py, c.pz);
    dummy.rotation.set(c.rx, c.ry, c.rz);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    writeYXZInstanceMatrix(
      buf,
      16,
      c.px,
      c.py,
      c.pz,
      c.rx,
      Math.cos(c.ry),
      Math.sin(c.ry),
      c.rz,
      c.sx,
      c.sy,
      c.sz
    );
    for (let i = 0; i < 16; i++) {
      const diff = Math.abs(buf[16 + i] - dummy.matrix.elements[i]);
      assert.ok(
        diff < 1e-5,
        `Matrix element [${i}] mismatch: fast=${buf[16 + i]} vs three=${dummy.matrix.elements[i]}`
      );
    }
  }

  // Integrated drum phase continuity across live -> goal toggle at t=35s (zero phase teleport!)
  const dt = 1 / 60;
  let phase = 35 * 2.35 * Math.PI * 2;
  const before = resolveUltraChantPhase(35.0, true, false, 0, undefined, phase);
  phase += dt * 2.42 * Math.PI * 2;
  const after = resolveUltraChantPhase(35.0 + dt, true, true, 0, undefined, phase);
  const deltaPhase = after.drumPhase - before.drumPhase;
  assert.ok(
    deltaPhase > 0 && deltaPhase < 0.35,
    `Continuous drumPhase must step smoothly on goal trigger (got delta=${deltaPhase.toFixed(4)} rad)`
  );
});

test('resolveScorePillTone maps user goals/leads to green and opponent goals/losses to rose (including away flip)', () => {
  // Home user winning goal flash -> green
  const homeGoal = resolveScorePillTone({
    matchPhase: 'goal',
    isLive: true,
    isDerby: false,
    userGoals: 2,
    oppGoals: 1,
    userSideOnPitch: 'home',
    goalSide: 'home',
  });
  assert.equal(homeGoal.tone, 'user_goal');
  assert.match(homeGoal.pillClassName, /bg-emerald-600/);
  assert.equal(homeGoal.goalLabel, 'Goal');

  // Home user conceding (0-1 loss) goal flash -> rose, NOT green
  const oppGoal = resolveScorePillTone({
    matchPhase: 'goal',
    isLive: true,
    isDerby: false,
    userGoals: 0,
    oppGoals: 1,
    userSideOnPitch: 'home',
    goalSide: 'away',
  });
  assert.equal(oppGoal.tone, 'opp_goal');
  assert.match(oppGoal.pillClassName, /bg-rose-600/);
  assert.equal(oppGoal.goalLabel, 'Conceded');

  // Live trailing score (not goal flash) -> subtle rose tint
  const trailing = resolveScorePillTone({
    matchPhase: 'play',
    isLive: true,
    isDerby: false,
    userGoals: 1,
    oppGoals: 2,
    userSideOnPitch: 'home',
  });
  assert.equal(trailing.tone, 'trailing');
  assert.match(trailing.pillClassName, /bg-rose-50/);

  // Away-host venue perspective flip: host=0, visitor(user)=2 -> user is WINNING -> green
  const awayWin = resolveScorePillTone({
    matchPhase: 'play',
    isLive: true,
    isDerby: false,
    userGoals: 0,
    oppGoals: 2,
    userSideOnPitch: 'away',
  });
  assert.equal(awayWin.tone, 'leading');
  assert.match(awayWin.pillClassName, /bg-emerald-50/);

  // Away-host venue perspective flip: host=2, visitor(user)=0, host scores -> user CONCEDED -> rose
  const awayConceded = resolveScorePillTone({
    matchPhase: 'goal',
    isLive: true,
    isDerby: false,
    userGoals: 2,
    oppGoals: 0,
    userSideOnPitch: 'away',
    goalSide: 'home',
  });
  assert.equal(awayConceded.tone, 'opp_goal');
  assert.match(awayConceded.pillClassName, /bg-rose-600/);
});

test('lower-league crowds cluster heavily at the center line spreading outward with dense hardcore fans behind the home goal', () => {
  const arch = computeStadiumArchitecture(15000, 'english_box');
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims, 4, false, 'balanced');
  const prof = computeSeatOccupancyProfile(4200, 15000, true, { tier: 4 }); // ~28% attendance

  let centerTotal = 0;
  let centerOcc = 0;
  let outerWingTotal = 0;
  let outerWingOcc = 0;
  let curvaTotal = 0;
  let curvaOcc = 0;

  for (let i = 0; i < layout.count; i++) {
    const sec = layout.section[i] as CrowdSection;
    const occ = isSeatOccupied(layout, i, prof, 'balanced', false);
    if (sec === CrowdSection.NorthMain || sec === CrowdSection.SouthMain) {
      if (Math.abs(layout.x[i]) <= dims.straightHalfX * 0.34) {
        centerTotal++;
        if (occ) centerOcc++;
      } else if (layout.isWing[i] === 1) {
        outerWingTotal++;
        if (occ) outerWingOcc++;
      }
    } else if (sec === CrowdSection.HomeCurva) {
      curvaTotal++;
      if (occ) curvaOcc++;
    }
  }

  const centerRate = centerOcc / Math.max(1, centerTotal);
  const wingRate = outerWingOcc / Math.max(1, outerWingTotal);
  const curvaRate = curvaOcc / Math.max(1, curvaTotal);

  assert.ok(centerTotal > 0 && outerWingTotal > 0 && curvaTotal > 0);
  assert.ok(
    centerRate > wingRate * 1.9,
    `Lower-league center line (${(centerRate * 100).toFixed(1)}%) should be far denser than outer wings (${(wingRate * 100).toFixed(1)}%)`
  );
  assert.ok(
    curvaRate >= 0.45,
    `Lower-league hardcore HomeCurva pocket behind the goal should stay lively (${(curvaRate * 100).toFixed(1)}%)`
  );
});

test('oval track bowl lower-league crowds cluster at the center line spreading outward with dense HomeCurva pocket', () => {
  const arch = computeStadiumArchitecture(23067, 'olympic_track');
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims, 4, false, 'balanced');
  const prof = computeSeatOccupancyProfile(10921, 23067, true, { tier: 4 }); // ~47% attendance (Wuppertal)

  let centerTotal = 0;
  let centerOcc = 0;
  let outerWingTotal = 0;
  let outerWingOcc = 0;
  let eastEndTotal = 0;
  let eastEndOcc = 0;
  let curvaTotal = 0;
  let curvaOcc = 0;

  for (let i = 0; i < layout.count; i++) {
    const sec = layout.section[i] as CrowdSection;
    const occ = isSeatOccupied(layout, i, prof, 'balanced', false);
    if (sec === CrowdSection.NorthMain || sec === CrowdSection.SouthMain) {
      const cosApprox = layout.x[i] / Math.max(1, dims.ovalInnerRx);
      if (Math.abs(cosApprox) <= 0.30) {
        centerTotal++;
        if (occ) centerOcc++;
      } else if (layout.isWing[i] === 1) {
        outerWingTotal++;
        if (occ) outerWingOcc++;
        if (cosApprox > 0.62) {
          eastEndTotal++;
          if (occ) eastEndOcc++;
        }
      }
    } else if (sec === CrowdSection.HomeCurva) {
      curvaTotal++;
      if (occ) curvaOcc++;
    }
  }

  const centerRate = centerOcc / Math.max(1, centerTotal);
  const wingRate = outerWingOcc / Math.max(1, outerWingTotal);
  const eastRate = eastEndOcc / Math.max(1, eastEndTotal);
  const curvaRate = curvaOcc / Math.max(1, curvaTotal);

  assert.ok(centerTotal > 0 && outerWingTotal > 0 && eastEndTotal > 0 && curvaTotal > 0);
  assert.ok(
    centerRate > wingRate * 2.0,
    `Oval lower-league center line (${(centerRate * 100).toFixed(1)}%) must be >2x denser than wings/curves (${(wingRate * 100).toFixed(1)}%)`
  );
  assert.ok(
    centerRate > eastRate * 2.5,
    `Oval lower-league center line (${(centerRate * 100).toFixed(1)}%) must strongly exceed opposing East curve (${(eastRate * 100).toFixed(1)}%)`
  );
  assert.ok(
    curvaRate >= 0.60,
    `Oval lower-league HomeCurva hardcore pocket (${(curvaRate * 100).toFixed(1)}%) should stay dense behind the goal`
  );
});

test('fan section flag hierarchy cleanly separates main flags, Doppelhalter, and short flags', () => {
  const { main, homeDoppelhalter, awayDoppelhalter, short } = FAN_FLAG_SIZES;

  // Pole height ordering: main >> home Doppelhalter > away Doppelhalter > short
  assert.ok(main.poleHeight > homeDoppelhalter.poleHeight * 1.6, 'Main flags must tower over home Doppelhalter');
  assert.ok(homeDoppelhalter.poleHeight > awayDoppelhalter.poleHeight, 'Home Doppelhalter should edge away Doppelhalter');
  assert.ok(awayDoppelhalter.poleHeight > short.poleHeight, 'Away Doppelhalter poles must be taller than short flags');

  // Cloth width ordering: main >> home Doppelhalter > away Doppelhalter > short
  assert.ok(main.clothWidth > homeDoppelhalter.clothWidth * 1.4, 'Main flag cloth must be much wider than Doppelhalter');
  assert.ok(homeDoppelhalter.clothWidth > awayDoppelhalter.clothWidth, 'Home Doppelhalter cloth should exceed away');
  assert.ok(awayDoppelhalter.clothWidth > short.clothWidth * 1.3, 'Doppelhalter must be clearly wider than short flags');

  // Cloth area ordering: dramatic visual hierarchy
  const area = (s: { clothWidth: number; clothHeight: number }) => s.clothWidth * s.clothHeight;
  assert.ok(area(main) > area(homeDoppelhalter) * 2.2, 'Main flag area must strongly dominate Doppelhalter');
  assert.ok(area(homeDoppelhalter) > area(awayDoppelhalter));
  assert.ok(area(awayDoppelhalter) > area(short) * 1.8, 'Away Doppelhalter area must clearly exceed short flags');

  // Cloth stays strictly within pole top clearance for every spec
  for (const [name, s] of Object.entries(FAN_FLAG_SIZES)) {
    const poleTop = s.poleCenterY + s.poleHeight * 0.5;
    const clothTop = s.clothCenterY + s.clothHeight * 0.5;
    assert.ok(clothTop <= poleTop + 0.01, `${name} cloth top (${clothTop}) must not float above pole top (${poleTop})`);
    assert.ok(s.poleCenterY - s.poleHeight * 0.5 <= 0.0, `${name} pole must anchor into crowd/deck`);
  }

  // Home curva slot classification mixes towering main flags with flanking short flags
  assert.deepEqual([0, 1, 2].map((i) => classifyHomeFlagKind(i, 3)), ['short', 'main', 'short']);
  assert.deepEqual([0, 1, 2, 3].map((i) => classifyHomeFlagKind(i, 4)), ['short', 'main', 'main', 'short']);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((i) => classifyHomeFlagKind(i, 7)),
    ['short', 'main', 'short', 'main', 'short', 'main', 'short']
  );
});

test('retro pixel-action player style enforces crisp outline, wide blocky hair/head proportions, and readable ball size', () => {
  assert.match(RETRO_PLAYER_STYLE.outlineColor, /^#[0-9A-Fa-f]{6}$/);
  assert.ok(
    RETRO_PLAYER_STYLE.outlineScale > 1.06 && RETRO_PLAYER_STYLE.outlineScale <= 1.2,
    `Ink outline scale (${RETRO_PLAYER_STYLE.outlineScale}) should read crisply without blobbing`
  );
  // Head & hair crown stay wider than tall so players read as cute blocky-chibi sprites, not tall narrow rectangles
  assert.ok(RETRO_PLAYER_STYLE.headSize[0] > RETRO_PLAYER_STYLE.headSize[1], 'Head width should exceed height');
  assert.ok(RETRO_PLAYER_STYLE.hairCrownSize[0] >= RETRO_PLAYER_STYLE.headSize[0], 'Hair crown should frame head width');
  assert.ok(
    RETRO_PLAYER_STYLE.hairCrownSize[1] < RETRO_PLAYER_STYLE.headSize[1] * 0.5,
    'Hair crown should stay compact and stepped rather than tall'
  );
  // Contrast between navy boots, white sole highlight, and bright white socks
  assert.notEqual(RETRO_PLAYER_STYLE.bootColor, RETRO_PLAYER_STYLE.bootSoleColor);
  assert.notEqual(RETRO_PLAYER_STYLE.bootColor, RETRO_PLAYER_STYLE.defaultSockColor);
  assert.ok(RETRO_PLAYER_STYLE.hairPalette.length >= 4, 'Players should vary across multiple hair shades');
  assert.ok(RETRO_PLAYER_STYLE.ballRadius >= 0.24 && RETRO_PLAYER_STYLE.ballOutlineScale > 1.08);
});

test('fan sections vary deterministically between 1, 2, and 3 big flags and never clip through roofs', () => {
  const counts = [0, 1, 2].map((seed) =>
    [0, 1, 2, 3, 4, 5, 6].filter((i) => classifyHomeFlagKindWithVariation(i, 7, seed) === 'main').length
  );
  assert.deepEqual(counts, [1, 2, 3]);
  assert.equal(resolveCurvaFlagMainCount(0, 5), 1);
  assert.equal(resolveCurvaFlagMainCount(2, 5), 3);

  const mainPoleTop = FAN_FLAG_SIZES.main.poleCenterY + FAN_FLAG_SIZES.main.poleHeight * 0.5;
  const safeScale = computeRoofSafeFlagScale(2.5, 5.2, mainPoleTop, 0.32);
  assert.ok(2.5 + mainPoleTop * safeScale <= 5.2 - 0.30, 'Scaled flag top must remain strictly under roof soffit');
  assert.ok(computeRoofSafeFlagScale(2.5, null, mainPoleTop) >= 1.2, 'Open-air venues allow full flag scale');
});

test('pyro smoke deflects beneath roof soffit, rolls past inner lip, and curls upward only in open air', () => {
  const roofCeilingY = 5.4;
  const distToRoofLip = 3.2;
  const baseRadius = 0.58;
  const emX = -20;
  const emY = 2.0;
  const emZ = 0;

  let sawFlattenedUnderRoof = false;
  let sawCurledAboveRoofAfterLip = false;
  let sawOpenAirAboveRoof = false;

  for (let step = 1; step <= 40; step++) {
    const life = step / 41;
    const input = {
      emX,
      emY,
      emZ,
      life,
      tSec: 3.5,
      puffIndex: 4,
      isAway: false,
      isCelebrating: true,
      isUltras: true,
      smokeIntensity: 1,
      underRoof: true,
      roofCeilingY,
      inwardX: 1,
      inwardZ: 0,
      distToRoofLip,
      baseRadius,
    };

    const puff = computePyroSmokePuffTransform(input);
    const scratch = { x: 0, y: 0, z: 0, scaleXZ: 0, scaleY: 0 };
    computePyroSmokePuffTransform(input, scratch);
    assert.deepEqual(scratch, puff, 'Zero-allocation scratch overload must match allocating result exactly');

    assert.ok(Number.isFinite(puff.x) && Number.isFinite(puff.y) && Number.isFinite(puff.z));

    const inwardDist = puff.x - emX;
    const edgeStillUnderCanopy = inwardDist < distToRoofLip + baseRadius * puff.scaleXZ * 0.65;
    if (edgeStillUnderCanopy) {
      const topY = puff.y + baseRadius * puff.scaleY;
      assert.ok(
        topY <= roofCeilingY - 0.07,
        `Smoke puff top (${topY.toFixed(3)}) must stay below roof soffit (${roofCeilingY}) while under canopy at life=${life.toFixed(2)}`
      );
      if (life > 0.35 && puff.scaleXZ > puff.scaleY * 1.9) {
        sawFlattenedUnderRoof = true;
      }
    } else if (puff.y > roofCeilingY + 0.15) {
      sawCurledAboveRoofAfterLip = true;
    }

    const openPuff = computePyroSmokePuffTransform({
      ...input,
      underRoof: false,
    });
    if (openPuff.y > roofCeilingY + 0.5) {
      sawOpenAirAboveRoof = true;
    }
  }

  assert.ok(sawFlattenedUnderRoof, 'Smoke trapped under the roof must flatten and widen while rolling outward');
  assert.ok(sawCurledAboveRoofAfterLip, 'Smoke must curl upward past the roof edge once clearing the inner lip');
  assert.ok(sawOpenAirAboveRoof, 'Open-air pyro smoke must rise freely above roof height');

  // Tight low-ceiling amateur ground edge case (zero NaN, strict soffit clamp)
  const lowRoofPuff = computePyroSmokePuffTransform({
    emX: 18,
    emY: 2.2,
    emZ: 0,
    life: 0.45,
    tSec: 1.2,
    puffIndex: 1,
    isAway: true,
    isCelebrating: false,
    isUltras: true,
    smokeIntensity: 0.9,
    underRoof: true,
    roofCeilingY: 3.1,
    inwardX: -1,
    inwardZ: 0,
    distToRoofLip: 3.8,
    baseRadius,
  });
  assert.ok(lowRoofPuff.x < 18, 'East away smoke must drift inward (-X) toward the pitch');
  assert.ok(
    lowRoofPuff.y + baseRadius * lowRoofPuff.scaleY <= 3.1 - 0.07,
    'Low-roof smoke must remain strictly clamped beneath the soffit'
  );
});

