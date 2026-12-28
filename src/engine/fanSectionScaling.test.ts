import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  computeAwayCurvaProfile,
  getStadiumFanAllocationPolicy,
  isAwaySectionAlwaysStanding,
} from './clubCurvaScale';
import {
  computeStandingFanMetrics,
  isStandingSectionSeat,
} from './stadiumSeatPatternEngine';
import { CrowdSection } from './stadiumWebGLCrowd';

test('away section is always standing in Germany and continental standing-terrace countries, but seated in all-seater nations', () => {
  for (const standingNation of ['GER', 'AUT', 'SUI', 'NED', 'BEL', 'POL', 'SWE', 'TUR', 'FRA']) {
    assert.equal(
      isAwaySectionAlwaysStanding(standingNation),
      true,
      `${standingNation} should enforce permanent standing away terracing`
    );
    const policy = getStadiumFanAllocationPolicy(standingNation);
    assert.equal(policy.awaySectionAllowed, true);
    assert.equal(policy.awayAlwaysStanding, true);
  }

  for (const seatedNation of ['ENG', 'ESP', 'POR', 'SCO', 'ITA']) {
    assert.equal(
      isAwaySectionAlwaysStanding(seatedNation),
      false,
      `${seatedNation} should not force standing-only away terrace`
    );
    const policy = getStadiumFanAllocationPolicy(seatedNation);
    assert.equal(policy.awayAlwaysStanding, false);
  }

  for (const noAwayNation of ['USA', 'ARG', 'CAN', 'AUS']) {
    const policy = getStadiumFanAllocationPolicy(noAwayNation);
    assert.equal(policy.awaySectionAllowed, false);
    assert.equal(policy.awayAlwaysStanding, false);
  }
});

test('isStandingSectionSeat and computeStandingFanMetrics keep AwayEnd standing in Germany even when HomeCurva is seated', () => {
  // Backwards-compatible default (awayAlwaysStanding = false)
  assert.equal(isStandingSectionSeat(CrowdSection.AwayEnd, true), false);
  assert.equal(isStandingSectionSeat(CrowdSection.HomeCurva, true), true);

  // Standing-culture host (awayAlwaysStanding = true) keeps AwayEnd standing even when HomeCurva is all-seater
  assert.equal(isStandingSectionSeat(CrowdSection.AwayEnd, false, true), true);
  assert.equal(isStandingSectionSeat(CrowdSection.HomeCurva, false, true), false);
  assert.equal(isStandingSectionSeat(CrowdSection.NorthMain, false, true), false);

  const awayStanding = computeStandingFanMetrics(CrowdSection.AwayEnd, false, true);
  const homeSeated = computeStandingFanMetrics(CrowdSection.NorthMain, false, true);
  assert.equal(awayStanding.isStanding, true);
  assert.equal(homeSeated.isStanding, false);
  assert.ok(awayStanding.torsoOffsetY > homeSeated.torsoOffsetY);
  assert.ok(awayStanding.hopMultiplier > 1.2);
});

test('computeAwayCurvaProfile always enables standing away fans in German host stadiums', () => {
  const smallVisitorInGermany = computeAwayCurvaProfile({
    hostCountry: 'GER',
    awayClub: { id: 8, name: 'TSG Hoffenheim', country: 'GER', tier: 1, stadium: 30150 },
    tier: 1,
    awayEndFill: 0.12,
  });
  assert.equal(smallVisitorInGermany.allowAwayStanding, true);

  const plMatchInEngland = computeAwayCurvaProfile({
    hostCountry: 'ENG',
    awayClub: { id: 713, name: 'Brentford FC', country: 'ENG', tier: 1, stadium: 17250 },
    tier: 1,
    isDerby: false,
    awayEndFill: 0.5,
  });
  assert.equal(plMatchInEngland.allowAwayStanding, false);
});

test('Venue Fan Strategy card avoids stretched vertical policy boxes and hosts integrated Fan Section Scaling', () => {
  const tabsSrc = fs.readFileSync('src/components/WorkspaceTabs.tsx', 'utf-8');
  const dockSrc = fs.readFileSync('src/components/StadiumConfiguratorDock.tsx', 'utf-8');
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');

  assert.ok(tabsSrc.includes('data-testid="infra-fan-allocations-grid"'));
  assert.ok(tabsSrc.includes('data-testid="infra-away-allocation-slider"'));
  assert.ok(tabsSrc.includes('data-testid="infra-ultras-allocation-slider"'));
  assert.ok(tabsSrc.includes('Fan Section Scaling'));
  assert.ok(tabsSrc.includes('Standing Terrace'));
  assert.ok(
    !tabsSrc.includes('grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch flex-1'),
    'Fan Strategy 2x2 grid must not stretch buttons with flex-1'
  );
  assert.ok(
    !dockSrc.includes('data-testid="infra-fan-allocations-grid"'),
    'StadiumConfiguratorDock Seats tab should not duplicate the Fan Section Scaling grid'
  );
  assert.ok(builderSrc.includes('awaySectionAlwaysStanding'));
  assert.ok(builderSrc.includes('awayAlwaysStanding: awaySectionAlwaysStanding'));
});

test('multi-tier mega arenas and 3-tier Munich-scale stadiums place away section strictly in the upper tier', async () => {
  const { computeAwaySectionGeometryScale } = await import('./clubCurvaScale');
  const { computeAwaySectionFootprint, computeStadiumDimensions3D } = await import(
    './stadiumWebGLCrowd'
  );
  const { computeStadiumArchitecture } = await import('./liveSimVisualEngine');

  const munichArch = computeStadiumArchitecture(75000, 'continental_bowl', { filledCorners: true });
  const munichDims = {
    ...computeStadiumDimensions3D(munichArch, false),
    hasAwayEndStand: true,
    hasUpperRing: true,
    hasThirdTier: true,
    isMegaArena: true,
  };
  const maxAwayGeom = computeAwaySectionGeometryScale(15);
  const munichFp = computeAwaySectionFootprint(munichDims, maxAwayGeom);
  assert.equal(munichFp.enabled, true);
  assert.equal(munichFp.stand, 'east_end');
  assert.equal(munichFp.isFullHeight, false);
  assert.equal(munichFp.minRowFrac, 0.75);
  assert.equal(munichFp.maxRowFrac, 1.0);

  const twoTierMegaDims = {
    ...munichDims,
    hasThirdTier: false,
  };
  const twoTierFp = computeAwaySectionFootprint(twoTierMegaDims, maxAwayGeom);
  assert.equal(twoTierFp.stand, 'east_end');
  assert.equal(twoTierFp.isFullHeight, false);
  assert.equal(twoTierFp.minRowFrac, 0.5);

  // Confirm away pyro emitters & stair walkers stay locked to the east_end upper-tier away section
  const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
  const walkerSrc = fs.readFileSync('src/engine/stadiumStairWalkers.ts', 'utf-8');
  assert.ok(
    builderSrc.includes("if (awayFp.enabled && awayFp.stand === 'east_end' && dims.hasAwayEndStand"),
    'Away pyro emitters must move to east_end when away section sits on east_end'
  );
  assert.ok(
    walkerSrc.includes('awaySectionFootprint.minRowFrac'),
    'Away stair walkers must stay bounded inside upper-tier minRowFrac'
  );
});

test('MANAGER_SKILLS copy stays synced with uncapped transfers and WorkspaceTabs count is dynamic', async () => {
  const { MANAGER_SKILLS } = await import('../data/gameConstants');
  const tabsSrc = fs.readFileSync('src/components/WorkspaceTabs.tsx', 'utf-8');
  assert.equal(Object.keys(MANAGER_SKILLS).length, 9);
  assert.ok(!MANAGER_SKILLS.star_magnet.descEn.includes('2 to 3'));
  assert.ok(!MANAGER_SKILLS.star_magnet.effectEn.includes('2 to 3'));
  assert.ok(MANAGER_SKILLS.star_magnet.effectEn.includes('10%'));
  assert.ok(!MANAGER_SKILLS.untouchable.descDe.startsWith('Board expectations'));
  assert.ok(tabsSrc.includes('Object.keys(MANAGER_SKILLS).length'));
});

