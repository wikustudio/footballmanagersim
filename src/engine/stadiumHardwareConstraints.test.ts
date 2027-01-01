import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CENTER_CUBE_MIN_CAPACITY,
  ARCH_CROWN_MIN_CAPACITY,
  CABLE_TENSION_MIN_CAPACITY,
  FLOATING_RING_MIN_CAPACITY,
  HALO_PADDLES_MIN_CAPACITY,
  LED_GANTRIES_MIN_CAPACITY,
  RIBBON_WALL_MIN_CAPACITY,
  DUAL_JUMBOTRON_MIN_CAPACITY,
  TWIN_TOWERS_MIN_CAPACITY,
  resolveEffectiveRoofPresence,
  evaluateRoofOptionConstraint,
  evaluateRoofMaterialConstraint,
  evaluateFloodlightOptionConstraint,
  evaluateScoreboardOptionConstraint,
  reconcileStadiumHardware,
} from './stadiumHardwareConstraints';

test('center_halo scoreboard requires 50k+ seats, covered roof, and 4 enclosed stands', () => {
  assert.equal(CENTER_CUBE_MIN_CAPACITY, 50000);

  const tooSmall = evaluateScoreboardOptionConstraint('center_halo', {
    capacity: 49999,
    hasRoof: true,
    hasAllFourStands: true,
  });
  assert.equal(tooSmall.allowed, false);
  assert.ok(tooSmall.shortBadge?.includes('50k+'));

  const openAir = evaluateScoreboardOptionConstraint('center_halo', {
    capacity: 65000,
    hasRoof: false,
    hasAllFourStands: true,
  });
  assert.equal(openAir.allowed, false);
  assert.ok(openAir.reason?.toLowerCase().includes('roof'));

  const partialStands = evaluateScoreboardOptionConstraint('center_halo', {
    capacity: 60000,
    hasRoof: true,
    hasAllFourStands: false,
  });
  assert.equal(partialStands.allowed, false);

  const eligible = evaluateScoreboardOptionConstraint('center_halo', {
    capacity: 50000,
    hasRoof: true,
    hasAllFourStands: true,
  });
  assert.equal(eligible.allowed, true);
});

test('structural roof styles, roof materials, and floodlights enforce realistic engineering constraints', () => {
  assert.equal(evaluateRoofOptionConstraint('arch_crown', ARCH_CROWN_MIN_CAPACITY - 1).allowed, false);
  assert.equal(evaluateRoofOptionConstraint('arch_crown', ARCH_CROWN_MIN_CAPACITY).allowed, true);
  assert.equal(evaluateRoofOptionConstraint('cable_tension', CABLE_TENSION_MIN_CAPACITY - 1).allowed, false);
  assert.equal(evaluateRoofOptionConstraint('floating_ring', FLOATING_RING_MIN_CAPACITY - 1).allowed, false);

  // Roof materials disabled on open-air grounds
  assert.equal(evaluateRoofMaterialConstraint('glass', false).allowed, false);
  assert.equal(evaluateRoofMaterialConstraint('glass', true).allowed, true);

  // Roof-mounted lights disabled when open air or below capacity floor
  assert.equal(
    evaluateFloodlightOptionConstraint('modern_ring', { capacity: 70000, hasRoof: false, hasAllFourStands: true }).allowed,
    false
  );
  assert.equal(
    evaluateFloodlightOptionConstraint('halo_paddles', { capacity: HALO_PADDLES_MIN_CAPACITY - 1, hasRoof: true, hasAllFourStands: true }).allowed,
    false
  );
  assert.equal(
    evaluateFloodlightOptionConstraint('led_gantries', { capacity: LED_GANTRIES_MIN_CAPACITY - 1, hasRoof: true, hasAllFourStands: true }).allowed,
    false
  );
  assert.equal(
    evaluateFloodlightOptionConstraint('twin_towers', { capacity: TWIN_TOWERS_MIN_CAPACITY - 1, hasRoof: false, hasAllFourStands: false }).allowed,
    false
  );
  assert.equal(
    evaluateFloodlightOptionConstraint('classic_pylons', { capacity: 3500, hasRoof: false, hasAllFourStands: false }).allowed,
    true
  );

  // Mid-tier scoreboards obey capacity floors
  assert.equal(
    evaluateScoreboardOptionConstraint('dual_jumbotron', { capacity: DUAL_JUMBOTRON_MIN_CAPACITY - 1, hasRoof: true, hasAllFourStands: true }).allowed,
    false
  );
  assert.equal(
    evaluateScoreboardOptionConstraint('ribbon_wall', { capacity: RIBBON_WALL_MIN_CAPACITY - 1, hasRoof: true, hasAllFourStands: true }).allowed,
    false
  );
});

test('reconcileStadiumHardware strips incompatible legacy or open-air hardware safely', () => {
  assert.equal(resolveEffectiveRoofPresence('open_air', true), false);
  assert.equal(resolveEffectiveRoofPresence('auto', true), true);
  assert.equal(resolveEffectiveRoofPresence('auto', false), false);
  assert.equal(resolveEffectiveRoofPresence('truss_canopy', false), true);

  // 25k club with center_halo + arch_crown downgrades both automatically
  const smallClub = reconcileStadiumHardware({
    capacity: 25000,
    autoHasRoof: true,
    hasAllFourStands: true,
    roofType: 'arch_crown',
    roofMaterial: 'glass',
    floodlightType: 'halo_paddles',
    scoreboardType: 'center_halo',
  });
  assert.equal(smallClub.roofType, 'truss_canopy');
  assert.equal(smallClub.scoreboardType, 'dual_jumbotron');
  assert.equal(smallClub.floodlightType, 'halo_paddles');
  assert.equal(smallClub.effectiveHasRoof, true);

  // 75k club switching to open_air strips center_halo, modern_ring lights, and glass roof material
  const openAirGiant = reconcileStadiumHardware({
    capacity: 75000,
    autoHasRoof: true,
    hasAllFourStands: true,
    roofType: 'open_air',
    roofMaterial: 'glass',
    floodlightType: 'modern_ring',
    scoreboardType: 'center_halo',
  });
  assert.equal(openAirGiant.effectiveHasRoof, false);
  assert.equal(openAirGiant.roofMaterial, 'auto');
  assert.equal(openAirGiant.floodlightType, 'classic_pylons');
  assert.equal(openAirGiant.scoreboardType, 'dual_jumbotron');

  // 75k roofed bowl keeps center_halo + arch_crown + halo_paddles intact
  const eliteGiant = reconcileStadiumHardware({
    capacity: 75000,
    autoHasRoof: true,
    hasAllFourStands: true,
    roofType: 'arch_crown',
    roofMaterial: 'aluminium',
    floodlightType: 'halo_paddles',
    scoreboardType: 'center_halo',
  });
  assert.equal(eliteGiant.roofType, 'arch_crown');
  assert.equal(eliteGiant.roofMaterial, 'aluminium');
  assert.equal(eliteGiant.floodlightType, 'halo_paddles');
  assert.equal(eliteGiant.scoreboardType, 'center_halo');
  assert.equal(eliteGiant.changedKeys.length, 0);
});
