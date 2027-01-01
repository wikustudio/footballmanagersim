import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScoreboardPlacement,
  computeStandingSeamRoofSpec,
  GLASS_ROOF_RENDER_ORDER,
  resolveEmptyBowlVenueState,
  resolveStadiumRoofRenderConfig,
  resolveStadiumRoofSurface,
  resolveStadiumRoofSurfaceSpec,
  resolveStadiumRoofSurfaceTint,
  shouldCutOlympiaMarathonGate,
  type ScoreboardPlacementFamily,
  type StadiumRoofSurface,
} from './stadiumRoofArchitecture';

test('computeStandingSeamRoofSpec gives equal full-size stand coverage across all 4 stands', () => {
  const northBox = computeStandingSeamRoofSpec({
    family: 'box_truss',
    standDepth: 7.0,
    spanLen: 26,
    isSouth: false,
  });
  const southBox = computeStandingSeamRoofSpec({
    family: 'box_truss',
    standDepth: 7.0,
    spanLen: 26,
    isSouth: true,
  });

  // Main stand roof covers ~98% of stand depth with realistic pitch slope & raised ribs
  assert.ok(northBox.canopyDepth >= 6.5, `Expected full-depth north roof (>=6.5), got ${northBox.canopyDepth}`);
  assert.ok(northBox.pitchRise >= 0.55, `Expected visible pitch slope, got ${northBox.pitchRise}`);
  assert.ok(northBox.bayCount >= 8, `Expected crisp architectural bays, got ${northBox.bayCount}`);
  assert.ok(northBox.edgeThickness >= 0.35, `Expected solid fascia edge thickness, got ${northBox.edgeThickness}`);
  assert.ok(northBox.ridgeBeamHeight >= 0.25);

  // Foreground South stand roof matches the other 3 stands identically
  assert.deepEqual(southBox, northBox);
});

test('computeStandingSeamRoofSpec scales consistently with full stand coverage across rounded bowl, oval track, and small oval grounds', () => {
  const rounded = computeStandingSeamRoofSpec({ family: 'rounded_bowl', standDepth: 7.5, spanLen: 28 });
  const roundedSouth = computeStandingSeamRoofSpec({ family: 'rounded_bowl', standDepth: 7.5, spanLen: 28, isSouth: true });
  const oval = computeStandingSeamRoofSpec({ family: 'oval_track', standDepth: 7.2, spanLen: 26 });
  const ovalSouth = computeStandingSeamRoofSpec({ family: 'oval_track', standDepth: 7.2, spanLen: 26, isSouth: true });
  const smallOval = computeStandingSeamRoofSpec({ family: 'small_oval', standDepth: 3.4, spanLen: 16 });

  assert.ok(rounded.canopyDepth >= 6.8, `Expected deep rounded bowl roof, got ${rounded.canopyDepth}`);
  assert.ok(oval.canopyDepth >= 6.4, `Expected deep oval track roof, got ${oval.canopyDepth}`);
  assert.ok(smallOval.canopyDepth >= 3.0, `Expected deep small oval roof, got ${smallOval.canopyDepth}`);
  assert.deepEqual(roundedSouth, rounded);
  assert.deepEqual(ovalSouth, oval);

  for (const spec of [rounded, oval, smallOval]) {
    assert.ok(spec.pitchRise > 0.35);
    assert.ok(spec.bayCount >= 6);
    assert.ok(spec.ribHeight > 0);
    assert.ok(spec.texRepeatU >= 1);
  }
});

test('computeStandingSeamRoofSpec covers 90k–150k colossus stands and ovals completely without premature capping', () => {
  const families = ['box_truss', 'rounded_bowl', 'oval_track'] as const;
  const colossusDepths = [10.5, 13.5, 15.0, 18.0];
  for (const family of families) {
    let prev = 0;
    for (const standDepth of colossusDepths) {
      const spec = computeStandingSeamRoofSpec({
        family,
        standDepth,
        spanLen: family === 'oval_track' ? 52.4 : 30.0,
      });
      const coverage = spec.canopyDepth / standDepth;
      assert.ok(
        coverage >= 0.96,
        `Expected ${family} roof at standDepth=${standDepth} to cover >=96%, got ${(coverage * 100).toFixed(1)}% (${spec.canopyDepth.toFixed(2)})`
      );
      assert.ok(
        spec.canopyDepth > prev,
        `Expected ${family} canopyDepth to grow monotonically (${prev} -> ${spec.canopyDepth})`
      );
      prev = spec.canopyDepth;
    }
  }
});

test('resolveStadiumRoofSurface produces genuine diversity across white membrane, aluminium, and glass roofs', () => {
  const seen = new Set<StadiumRoofSurface>();
  for (let id = 1; id <= 24; id++) {
    seen.add(resolveStadiumRoofSurface({ customRoof: 'auto', clubId: id, clubName: `Club ${id}`, tier: (id % 3) + 1 }));
  }
  assert.equal(seen.size, 3, `Expected all 3 distinct roof surfaces across clubs, got ${Array.from(seen).join(', ')}`);

  assert.equal(resolveStadiumRoofSurface({ customRoof: 'cable_tension', clubId: 1 }), 'glass');
  assert.equal(resolveStadiumRoofSurface({ customRoof: 'arch_crown', clubId: 2 }), 'glass');
  assert.equal(resolveStadiumRoofSurface({ roofLandmark: 'olympiastadion_cantilever', clubId: 3 }), 'glass');

  const white = resolveStadiumRoofSurfaceSpec('white_membrane');
  const alum = resolveStadiumRoofSurfaceSpec('aluminium');
  const glass = resolveStadiumRoofSurfaceSpec('glass');

  assert.equal(glass.transparent, true);
  assert.ok(glass.opacity < 0.85 && glass.opacity > 0.5);
  assert.equal(white.transparent, false);
  assert.equal(alum.transparent, false);
  assert.ok(alum.metalness > white.metalness + 0.4, 'Aluminium roof should look distinctly more metallic than white membrane');
  assert.ok(white.roughness > alum.roughness + 0.2, 'White membrane should read distinctly more matte than brushed aluminium');

  for (const surface of ['white_membrane', 'aluminium', 'glass'] as const) {
    const day = resolveStadiumRoofSurfaceTint(surface, 'day');
    const dusk = resolveStadiumRoofSurfaceTint(surface, 'dusk');
    const night = resolveStadiumRoofSurfaceTint(surface, 'night');
    assert.notEqual(day.color, night.color);
    assert.notEqual(dusk.color, night.color);
  }
});

test('resolveStadiumRoofSurface honors explicit roofMaterial overrides across every roof style and landmark', () => {
  for (const material of ['white_membrane', 'aluminium', 'glass'] as const) {
    assert.equal(
      resolveStadiumRoofSurface({ customRoof: 'cable_tension', roofMaterial: material, clubId: 1 }),
      material
    );
    assert.equal(
      resolveStadiumRoofSurface({ customRoof: 'arch_crown', roofMaterial: material, clubId: 2 }),
      material
    );
    assert.equal(
      resolveStadiumRoofSurface({
        customRoof: 'truss_canopy',
        roofMaterial: material,
        roofLandmark: 'olympiastadion_cantilever',
        clubId: 3,
      }),
      material
    );
  }
  assert.equal(
    resolveStadiumRoofSurface({ customRoof: 'cable_tension', roofMaterial: 'auto', clubId: 1 }),
    'glass'
  );
});

test('computeScoreboardPlacement mounts boards under inner roof lip when roofed and atop open-air ridge when unroofed across all 48 combos', () => {
  const families: ScoreboardPlacementFamily[] = ['box_truss', 'rounded_bowl', 'oval_track', 'small_oval'];
  const boardTypes = ['auto', 'classic_corner', 'dual_jumbotron', 'center_halo', 'retro_clock', 'ribbon_wall'] as const;

  let checked = 0;
  for (const family of families) {
    for (const hasRoof of [true, false]) {
      for (const boardType of boardTypes) {
        const p = computeScoreboardPlacement({
          boardType,
          family,
          hasRoof,
          standHeight: family === 'small_oval' ? 4.2 : 6.8,
          standDepth: family === 'small_oval' ? 3.5 : 7.0,
          standInnerZ: 14.5,
          straightHalfX: 16,
          ovalInnerRx: 21,
          ovalInnerRz: 16.5,
          isAmateurGround: family === 'small_oval',
          isGeordieAsym: false,
          hasArchCrown: family === 'rounded_bowl' && hasRoof,
          spanLen: family === 'small_oval' ? 18 : 30,
        });

        checked++;
        if (boardType === 'center_halo') {
          const cubeBottomY = p.y - p.screenH * 0.5;
          const cubeTopY = p.y + p.screenH * 0.5;
          assert.equal(p.mountMode, 'center_suspended');
          assert.equal(p.z, 0, `${family}/${hasRoof}/${boardType} must center above midfield`);
          assert.ok(cubeBottomY >= 6.0, `${family}/${hasRoof}/${boardType} cube bottom (${cubeBottomY}) must clear pitch >= 6m`);
          assert.ok(p.cableAnchorY >= p.northRidgeTopY + 1.5, `${family}/${hasRoof}/${boardType} cable anchor must sit on elevated roof-rim pylons`);
          assert.ok(p.cableAnchorY >= cubeTopY + 1.4, `${family}/${hasRoof}/${boardType} cables must slope upward from cube top to roof anchors`);
        } else if (hasRoof) {
          // Roofed stadiums MUST mount scoreboards strictly UNDERNEATH the North roof inner lip inside the bowl
          assert.equal(p.mountMode, 'under_roof_fascia', `${family}/roofed/${boardType} must hang under roof inner fascia`);
          assert.equal(p.legLen, 0, `${family}/roofed/${boardType} must not use upward-standing roof-top legs`);
          assert.ok(p.hangerLen >= 0.18, `${family}/roofed/${boardType} must suspend via top drop-hangers`);
          assert.ok(p.tiltDownRad > 0, `${family}/roofed/${boardType} must tilt slightly downward toward pitch`);
          const frameHalfH = boardType === 'retro_clock' ? p.screenH * 0.5 : (p.screenH + 0.36) * 0.5;
          const topY = p.y + frameHalfH;
          const botY = p.y - frameHalfH;
          assert.ok(
            Math.abs(topY + p.hangerLen - p.northInnerLipY) < 1e-6,
            `${family}/roofed/${boardType} hangers must bolt strictly flush into northInnerLipY (${topY + p.hangerLen} vs ${p.northInnerLipY})`
          );
          assert.ok(topY < p.northInnerLipY, `${family}/roofed/${boardType} top (${topY}) must stay strictly below roof lip (${p.northInnerLipY})`);
          assert.ok(botY >= 2.2, `${family}/roofed/${boardType} bottom (${botY}) must clear front seating rows`);
          assert.ok(p.z < 0 && Math.abs(p.z) < p.northRidgeOuterZ, `${family}/roofed/${boardType} must sit inside the bowl under the roof lip, never on the outer ridge`);
          assert.equal(p.showDeepSubPiers, false, `${family}/roofed/${boardType} must never render deep sub-piers`);
        } else if (boardType === 'retro_clock') {
          assert.equal(p.mountMode, 'open_air_ridge');
          assert.equal(p.showDeepSubPiers, true, `${family}/open-air/retro_clock must show grounded piers`);
          assert.ok(p.y >= 4.2, `${family}/open-air/retro_clock must rest flush on open-air ridge`);
          assert.ok(p.z < 0 && Math.abs(p.z) <= p.northRidgeOuterZ, `${family}/open-air/retro_clock must sit along North ridge`);
        } else {
          assert.equal(p.mountMode, 'open_air_ridge');
          const frameBottomY = p.y - (p.screenH + 0.36) * 0.5;
          const legBottomY = frameBottomY - p.legLen;
          assert.ok(
            Math.abs(legBottomY - p.northRidgeTopY) < 1e-6,
            `${family}/open-air/${boardType} legs must end strictly flush on northRidgeTopY (got ${legBottomY} vs ${p.northRidgeTopY})`
          );
          assert.ok(p.z < 0 && Math.abs(p.z) <= p.northRidgeOuterZ, `${family}/open-air/${boardType} must sit along North ridge`);
          assert.ok(p.maxYawRad <= 0.38, `${family}/open-air/${boardType} yaw must stay clamped`);
        }
      }
    }
  }
  assert.equal(checked, 48);
});

test('shouldCutOlympiaMarathonGate only opens the gate for Olympiastadion Berlin on auto roof', () => {
  assert.equal(
    shouldCutOlympiaMarathonGate({
      roofLandmark: 'olympiastadion_cantilever',
      userExplicitRoof: false,
      iconicStadiumId: 'olympiastadion_berlin',
    }),
    true
  );
  // Explicit user roof (e.g. Steel Truss · Aluminium) always wraps 360°
  assert.equal(
    shouldCutOlympiaMarathonGate({
      roofLandmark: 'olympiastadion_cantilever',
      userExplicitRoof: true,
      iconicStadiumId: 'olympiastadion_berlin',
    }),
    false
  );
  // Generic Olympic Bowl remodel (no iconic Berlin ID) always wraps 360°
  assert.equal(
    shouldCutOlympiaMarathonGate({
      roofLandmark: 'olympiastadion_cantilever',
      userExplicitRoof: false,
      iconicStadiumId: undefined,
    }),
    false
  );
  assert.equal(
    shouldCutOlympiaMarathonGate({
      roofLandmark: 'olympiastadion_cantilever',
      userExplicitRoof: true,
      iconicStadiumId: undefined,
    }),
    false
  );
  assert.equal(
    shouldCutOlympiaMarathonGate({
      roofLandmark: 'corner_stay_masts',
      userExplicitRoof: false,
      iconicStadiumId: 'olympiastadion_berlin',
    }),
    false
  );
});

test('resolveStadiumRoofRenderConfig elevates translucent glass roofs above people sprites and skips double-shaded soffits', () => {
  const glass = resolveStadiumRoofRenderConfig('glass');
  const white = resolveStadiumRoofRenderConfig('white_membrane');
  const alum = resolveStadiumRoofRenderConfig('aluminium');

  assert.equal(glass.renderOrder, GLASS_ROOF_RENDER_ORDER);
  assert.ok(glass.renderOrder >= 20, `Glass roof renderOrder (${glass.renderOrder}) must render after crew sprites`);
  assert.equal(glass.skipSoffit, true);
  assert.equal(glass.polygonOffset, true);
  assert.equal(glass.polygonOffsetFactor, -1);

  assert.equal(white.renderOrder, 0);
  assert.equal(white.skipSoffit, false);
  assert.equal(white.polygonOffset, true);

  assert.equal(alum.renderOrder, 0);
  assert.equal(alum.skipSoffit, false);
  assert.equal(alum.polygonOffset, true);
});

test('resolveEmptyBowlVenueState hides all people, folds goals, and powers off scoreboard when no match is active', () => {
  const empty = resolveEmptyBowlVenueState(true);
  assert.equal(empty.showMower, true);
  assert.equal(empty.showCrewSprites, false);
  assert.equal(empty.showMatchdayBroadcast, false);
  assert.equal(empty.showUprightGoals, false);
  assert.equal(empty.showFoldedGoals, true);
  assert.equal(empty.scoreboardPoweredOff, true);

  const matchday = resolveEmptyBowlVenueState(false);
  assert.equal(matchday.showMower, false);
  assert.equal(matchday.showCrewSprites, true);
  assert.equal(matchday.showMatchdayBroadcast, true);
  assert.equal(matchday.showUprightGoals, true);
  assert.equal(matchday.showFoldedGoals, false);
  assert.equal(matchday.scoreboardPoweredOff, false);
});
