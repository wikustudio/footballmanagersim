import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStadiumDimensions3D,
  computeUltraSecurityDeployment,
  computeUltraSecuritySlots,
  computeUltrasSectionTierScale,
} from './stadiumWebGLCrowd';
import { computeStadiumArchitecture } from './liveSimVisualEngine';

test('computeUltraSecurityDeployment scales monotonically from grassroots lower tiers up to Tier 1', () => {
  const tier1 = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 60000,
    stadiumPolicy: 'balanced',
    isMatchdayActive: true,
    homeEndFill: 0.85,
    awayEndFill: 0.8,
  });
  const tier3 = computeUltraSecurityDeployment({
    tier: 3,
    capacity: 14000,
    stadiumPolicy: 'balanced',
    isMatchdayActive: true,
    homeEndFill: 0.72,
    awayEndFill: 0.65,
  });
  const tier6 = computeUltraSecurityDeployment({
    tier: 6,
    capacity: 4500,
    stadiumPolicy: 'balanced',
    isMatchdayActive: true,
    homeEndFill: 0.72,
    awayEndFill: 0.65,
  });
  const tier10 = computeUltraSecurityDeployment({
    tier: 10,
    capacity: 1500,
    stadiumPolicy: 'balanced',
    isMatchdayActive: true,
    homeEndFill: 0.72,
    awayEndFill: 0.65,
  });

  // Lower tier deploys dramatically fewer stewards than top flight
  assert.ok(tier1.homeCount >= 10, `expected >=10 Tier 1 home stewards, got ${tier1.homeCount}`);
  assert.ok(tier1.awayCount >= 8, `expected >=8 Tier 1 away stewards, got ${tier1.awayCount}`);
  assert.ok(tier1.totalCount > tier3.totalCount);
  assert.ok(tier3.totalCount > tier6.totalCount);
  assert.ok(tier6.totalCount >= tier10.totalCount);
  assert.ok(tier10.totalCount <= 2, `expected <=2 grassroots Tier 10 stewards, got ${tier10.totalCount}`);

  // Tier 1 deploys both orange hi-vis and black tactical vests; grassroots uses orange hi-vis stewards
  assert.ok(tier1.homeOrangeCount > 0 && tier1.homeBlackCount > 0);
  assert.ok(tier1.awayOrangeCount > 0 && tier1.awayBlackCount > 0);
  assert.equal(tier10.homeBlackCount, 0);
  assert.equal(tier10.awayBlackCount, 0);
  assert.equal(tier1.homeVests.length, tier1.homeCount);
  assert.equal(tier1.awayVests.length, tier1.awayCount);
});

test('computeUltraSecurityDeployment surges on derbies & ultras policy, and scales down on empty bowls, bans, and ultra strikes', () => {
  const normal = computeUltraSecurityDeployment({
    tier: 2,
    capacity: 28000,
    stadiumPolicy: 'balanced',
    isDerby: false,
    isMatchdayActive: true,
    homeEndFill: 0.75,
    awayEndFill: 0.65,
  });
  const derbyUltras = computeUltraSecurityDeployment({
    tier: 2,
    capacity: 28000,
    stadiumPolicy: 'ultras',
    isDerby: true,
    isMatchdayActive: true,
    homeEndFill: 0.95,
    awayEndFill: 0.95,
  });
  const sparseAway = computeUltraSecurityDeployment({
    tier: 2,
    capacity: 28000,
    stadiumPolicy: 'balanced',
    isMatchdayActive: true,
    homeEndFill: 0.75,
    awayEndFill: 0.12,
  });
  const emptyBowl = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 75000,
    emptyBowl: true,
    isMatchdayActive: true,
  });
  const stadiumBan = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 75000,
    isMatchdayActive: true,
    rareEventType: 'stadium_ban',
  });
  const ultraStrike = computeUltraSecurityDeployment({
    tier: 1,
    capacity: 60000,
    isMatchdayActive: true,
    rareEventType: 'ultra_strike',
    homeEndFill: 0.1,
    awayEndFill: 0.75,
  });

  assert.ok(derbyUltras.totalCount > normal.totalCount);
  assert.ok(derbyUltras.homeBlackCount + derbyUltras.awayBlackCount >= normal.homeBlackCount + normal.awayBlackCount);
  assert.ok(sparseAway.awayCount < normal.awayCount);
  assert.equal(emptyBowl.totalCount, 0);
  assert.equal(stadiumBan.totalCount, 0);
  assert.equal(ultraStrike.homeCount, 1);
  assert.ok(ultraStrike.awayCount >= 6);
});

test('computeUltraSecuritySlots places all stewards outside pitch bounds and facing Home & Away Ultras across rectangular and oval stadiums', () => {
  const rectArch = computeStadiumArchitecture(52000, 'english_box');
  const rectDims = computeStadiumDimensions3D(rectArch, false);
  const rectProfile = computeUltrasSectionTierScale(1, false, 'ultras');
  const rectSlots = computeUltraSecuritySlots(rectDims, rectProfile, 12, 9, false);

  assert.equal(rectSlots.homeSlots.length, 12);
  assert.equal(rectSlots.awaySlots.length, 9);
  for (const s of rectSlots.homeSlots) {
    assert.ok(s.x < -rectDims.pitchHalfX, `home steward x=${s.x} must be behind West touchline`);
    assert.ok(s.x > -rectDims.standInnerX, `home steward x=${s.x} must stand in front of West stand`);
    assert.ok(Math.abs(s.z) >= 1.0, `home steward z=${s.z} must stay clear of central capo drum`);
    assert.equal(s.rotY, -Math.PI / 2);
  }
  for (const s of rectSlots.awaySlots) {
    assert.ok(s.x > rectDims.pitchHalfX, `away steward x=${s.x} must be behind East goal line`);
    assert.ok(s.x < rectDims.standInnerX, `away steward x=${s.x} must stand in front of East stand`);
    assert.ok(s.z < 0, `away steward z=${s.z} must stand in front of North-East Away Sector`);
    assert.equal(s.rotY, Math.PI / 2);
  }

  const smallOvalArch = computeStadiumArchitecture(6000, 'continental_bowl');
  const smallOvalDims = computeStadiumDimensions3D(smallOvalArch, false);
  const ovalProfile = computeUltrasSectionTierScale(3, false, 'balanced');
  const ovalSlots = computeUltraSecuritySlots(smallOvalDims, ovalProfile, 5, 4, false);

  assert.equal(ovalSlots.homeSlots.length, 5);
  assert.equal(ovalSlots.awaySlots.length, 4);
  for (const s of [...ovalSlots.homeSlots, ...ovalSlots.awaySlots]) {
    const insidePitch =
      Math.abs(s.x) <= smallOvalDims.pitchHalfX + 0.2 &&
      Math.abs(s.z) <= smallOvalDims.pitchHalfZ + 0.2;
    assert.equal(insidePitch, false, `oval steward (${s.x}, ${s.z}) must never stand on the pitch`);
    assert.ok(Number.isFinite(s.rotY));
  }
});
