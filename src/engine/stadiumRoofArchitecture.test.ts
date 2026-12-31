import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScoreboardPlacement,
  computeStandingSeamRoofSpec,
  resolveStadiumRoofSurface,
  resolveStadiumRoofSurfaceSpec,
  resolveStadiumRoofSurfaceTint,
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

test('computeScoreboardPlacement keeps every scoreboard grounded above roof ridge across all 48 family × roof × type combos', () => {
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
          assert.equal(p.z, 0, `${family}/${hasRoof}/${boardType} must center above midfield`);
          assert.ok(p.y > p.northRidgeTopY + 3.5, `${family}/${hasRoof}/${boardType} must clear roof ridge`);
          assert.ok(p.cableAnchorY >= p.northRidgeTopY, `${family}/${hasRoof}/${boardType} cable anchor must sit on/above ridge`);
        } else if (boardType === 'retro_clock') {
          assert.equal(p.showDeepSubPiers, !hasRoof, `${family}/${hasRoof}/retro_clock deep piers must hide on roofed stands`);
          assert.ok(p.y >= (hasRoof ? p.northRidgeTopY : 4.2), `${family}/${hasRoof}/retro_clock must rest flush on ridge`);
          assert.ok(p.z < 0 && Math.abs(p.z) <= p.northRidgeOuterZ, `${family}/${hasRoof}/retro_clock must sit along North ridge`);
        } else {
          const frameBottomY = p.y - (p.screenH + 0.36) * 0.5;
          const legBottomY = frameBottomY - p.legLen;
          assert.ok(
            Math.abs(legBottomY - p.northRidgeTopY) < 1e-6,
            `${family}/${hasRoof}/${boardType} legs must end strictly flush on northRidgeTopY (got ${legBottomY} vs ${p.northRidgeTopY})`
          );
          assert.ok(p.z < 0 && Math.abs(p.z) <= p.northRidgeOuterZ, `${family}/${hasRoof}/${boardType} must sit along North ridge`);
          assert.ok(p.maxYawRad <= 0.38, `${family}/${hasRoof}/${boardType} yaw must stay clamped`);
        }
      }
    }
  }
  assert.equal(checked, 48);
});

