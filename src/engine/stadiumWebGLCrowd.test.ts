import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStadiumSeatLayout,
  computePyroBurstEnvelope,
  computeStadiumDimensions3D,
  computeUltrasSectionTierScale,
  CrowdSection,
  evaluateInstancedFanWave,
  FAN_3D_METRICS,
  isFanOnAwaySide,
  isSeatOccupied,
  PLAYER_3D_METRICS,
  PLAYER_TUNNEL_CLEARANCE,
  resolveArenaMediaLevel,
  resolveFanGoalReaction,
  resolveLive3DGoalSide,
} from './stadiumWebGLCrowd';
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
    clockBlock.includes('effectiveHasRoof') &&
      clockBlock.includes('roofY') &&
      clockBlock.includes('dims.standHeight') &&
      clockBlock.includes('northWallOuterZ'),
    'Heritage Clock Tower must anchor properly on the North outer crown for both roofed and open-air stands'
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
  assert.ok(builderSrc.includes('tryOverlayClubLogoOnCanvas'), 'stadiumWebGLBuilder must support async real club logo overlay on flags/banners');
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







