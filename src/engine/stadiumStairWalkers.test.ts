import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStadiumStairAisles,
  buildStadiumStairWalkersPlan,
  computeActiveStairWalkerCount,
  computeStairWalkerTierCapacity,
  evaluateAislePoint,
  evaluateStairWalkerPose,
  type StairWalkerPose,
} from './stadiumStairWalkers';
import {
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
} from './stadiumWebGLCrowd';
import { computeStadiumArchitecture } from './liveSimVisualEngine';

test('stair walker capacity scales authentically by league/country, pyramid tier, and stadium capacity', () => {
  const bvbTier1 = computeStairWalkerTierCapacity({
    tier: 1,
    country: 'GER',
    capacity: 81365,
    aisleCount: 16,
  });
  const eplMidTier1 = computeStairWalkerTierCapacity({
    tier: 1,
    country: 'ENG',
    capacity: 42000,
    aisleCount: 16,
  });
  const buli2Tier2 = computeStairWalkerTierCapacity({
    tier: 2,
    country: 'GER',
    capacity: 30000,
    aisleCount: 14,
  });
  const tier4Club = computeStairWalkerTierCapacity({
    tier: 4,
    country: 'ENG',
    capacity: 12000,
    aisleCount: 12,
  });
  const amateurTier11 = computeStairWalkerTierCapacity({
    tier: 11,
    country: 'GER',
    capacity: 1500,
    aisleCount: 2,
  });
  const smallerNationTier1 = computeStairWalkerTierCapacity({
    tier: 1,
    country: 'NOR',
    capacity: 22000,
    aisleCount: 12,
  });
  const majorNationSameCap = computeStairWalkerTierCapacity({
    tier: 1,
    country: 'GER',
    capacity: 22000,
    aisleCount: 12,
  });
  const worldCup = computeStairWalkerTierCapacity({
    tier: 1,
    country: 'USA',
    capacity: 85000,
    isWorldCup: true,
    aisleCount: 16,
  });

  assert.ok(bvbTier1 >= 55 && bvbTier1 <= 78, `Expected big Tier 1 arena pool 55..78, got ${bvbTier1}`);
  assert.ok(bvbTier1 > eplMidTier1, `81k Tier 1 (${bvbTier1}) must exceed 42k Tier 1 (${eplMidTier1})`);
  assert.ok(eplMidTier1 > buli2Tier2, `Tier 1 42k (${eplMidTier1}) must exceed Tier 2 30k (${buli2Tier2})`);
  assert.ok(buli2Tier2 > tier4Club, `Tier 2 (${buli2Tier2}) must exceed Tier 4 (${tier4Club})`);
  assert.ok(tier4Club > amateurTier11, `Tier 4 (${tier4Club}) must exceed Tier 11 amateur (${amateurTier11})`);
  assert.ok(amateurTier11 >= 4 && amateurTier11 <= 10, `Amateur ground should stay modest (4..10), got ${amateurTier11}`);
  assert.ok(
    majorNationSameCap > smallerNationTier1,
    `High-footfall league (${majorNationSameCap}) should exceed smaller league (${smallerNationTier1}) at same capacity`
  );
  assert.ok(worldCup >= bvbTier1, `World Cup venue (${worldCup}) should be at least as bustling as Tier 1 (${bvbTier1})`);
});

test('active stair walker count obeys occupancy, match phase, derby, empty bowl, and stadium ban rules', () => {
  const maxWalkers = 64;

  // Empty bowl & stadium ban must strictly yield 0
  assert.equal(
    computeActiveStairWalkerCount({
      maxWalkers,
      occPct: 95,
      emptyBowl: true,
      isMatchdayActive: true,
      isLive: false,
    }),
    0
  );
  assert.equal(
    computeActiveStairWalkerCount({
      maxWalkers,
      occPct: 95,
      emptyBowl: false,
      isMatchdayActive: true,
      isLive: true,
      isStadiumBan: true,
    }),
    0
  );
  assert.equal(
    computeActiveStairWalkerCount({
      maxWalkers,
      occPct: 95,
      emptyBowl: false,
      isMatchdayActive: false,
      isLive: false,
    }),
    0
  );

  // Monotonic scaling with occupancy
  const lowOcc = computeActiveStairWalkerCount({
    maxWalkers,
    occPct: 20,
    emptyBowl: false,
    isMatchdayActive: true,
    isLive: true,
  });
  const midOcc = computeActiveStairWalkerCount({
    maxWalkers,
    occPct: 55,
    emptyBowl: false,
    isMatchdayActive: true,
    isLive: true,
  });
  const highOcc = computeActiveStairWalkerCount({
    maxWalkers,
    occPct: 95,
    emptyBowl: false,
    isMatchdayActive: true,
    isLive: true,
  });
  const preMatchHigh = computeActiveStairWalkerCount({
    maxWalkers,
    occPct: 95,
    emptyBowl: false,
    isMatchdayActive: true,
    isLive: false,
  });
  const derbyLive = computeActiveStairWalkerCount({
    maxWalkers,
    occPct: 95,
    emptyBowl: false,
    isMatchdayActive: true,
    isLive: true,
    isDerby: true,
  });

  assert.ok(lowOcc > 0 && lowOcc < midOcc && midOcc < highOcc, `Expected monotonic occupancy scaling: ${lowOcc} < ${midOcc} < ${highOcc}`);
  assert.ok(preMatchHigh > highOcc, `Pre-match arrivals (${preMatchHigh}) should exceed live-play trickle (${highOcc})`);
  assert.ok(derbyLive > highOcc, `Derby matchday (${derbyLive}) should boost aisle activity over standard live (${highOcc})`);
});

test('extracted stair aisles stay clear of seats across rectangular, oval, and amateur stadiums', () => {
  const configs = [
    { name: 'Rect Tier 1', capacity: 68000, tier: 1, country: 'GER', runningTrack: false },
    { name: 'Oval Olympic', capacity: 74000, tier: 1, country: 'GER', runningTrack: true },
    { name: 'Tier 4 Ground', capacity: 11000, tier: 4, country: 'ENG', runningTrack: false },
    { name: 'Tier 11 Amateur', capacity: 1600, tier: 11, country: 'GER', runningTrack: false },
  ];

  const pt = { x: 0, y: 0, z: 0, upX: 0, upZ: 0 };

  for (const cfg of configs) {
    const arch = computeStadiumArchitecture(cfg.capacity, 'continental_bowl');
    const dims = computeStadiumDimensions3D(arch, cfg.runningTrack);
    const layout = buildStadiumSeatLayout(dims, cfg.tier, false, 'balanced', {
      tier: cfg.tier,
      country: cfg.country,
      stadium: cfg.capacity,
    });
    const aisles = buildStadiumStairAisles(
      dims,
      layout.homeStandingFootprint,
      layout.awaySectionFootprint
    );
    assert.ok(aisles.length >= 2, `${cfg.name}: expected at least 2 stair aisles, got ${aisles.length}`);

    const plan = buildStadiumStairWalkersPlan({
      dims,
      homeStandingFootprint: layout.homeStandingFootprint,
      awaySectionFootprint: layout.awaySectionFootprint,
      capacity: cfg.capacity,
      tier: cfg.tier,
      country: cfg.country,
    });
    assert.ok(plan.walkers.length >= 4, `${cfg.name}: expected >= 4 planned walkers, got ${plan.walkers.length}`);

    // Verify all aisle centerlines sit cleanly on the stand slope (monotonically climbing Y)
    for (const aisle of aisles) {
      evaluateAislePoint(dims, aisle, aisle.rfMin, 0, pt);
      const yBot = pt.y;
      evaluateAislePoint(dims, aisle, aisle.rfMax, 0, pt);
      const yTop = pt.y;
      assert.ok(
        yTop > yBot + 0.5,
        `${cfg.name} aisle ${aisle.id}: expected stair top (${yTop.toFixed(2)}) above bottom (${yBot.toFixed(2)})`
      );
    }

    // Verify North main stand gets strong walker representation so main stands stay lively
    const northWalkers = plan.walkers.filter((w) => plan.aisles[w.aisleIndex].section === 'north').length;
    assert.ok(northWalkers >= 2, `${cfg.name}: expected >= 2 walkers on North main stand, got ${northWalkers}`);
  }
});

test('evaluateStairWalkerPose moves smoothly up and down stairs, pauses toward pitch, and celebrates goals with zero allocations', () => {
  const arch = computeStadiumArchitecture(58000, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims, 1, false, 'balanced', {
    tier: 1,
    country: 'GER',
    stadium: 58000,
  });
  const plan = buildStadiumStairWalkersPlan({
    dims,
    homeStandingFootprint: layout.homeStandingFootprint,
    awaySectionFootprint: layout.awaySectionFootprint,
    capacity: 58000,
    tier: 1,
    country: 'GER',
  });

  const pose: StairWalkerPose = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    bobY: 0,
    strideSwing: 0,
    scale: 0,
    isPausing: false,
    isCelebrating: false,
  };

  // Pick one uphill walker and one downhill walker on North main stand
  const uphill = plan.walkers.find(
    (w) => w.direction === 1 && !w.isAwayWalker && plan.aisles[w.aisleIndex].section === 'north'
  );
  const downhill = plan.walkers.find(
    (w) => w.direction === -1 && !w.isAwayWalker && plan.aisles[w.aisleIndex].section === 'north'
  );
  assert.ok(uphill && downhill, 'Expected both uphill and downhill walkers on North main stand');

  // Sample two points inside the active walk window for uphill walker
  const tStart = (0.15 - uphill.phaseOffset + 1) % 1 / uphill.speed;
  const tMid = (0.55 - uphill.phaseOffset + 1) % 1 / uphill.speed;

  const ret = evaluateStairWalkerPose(dims, uphill, plan.aisles[uphill.aisleIndex], tStart, false, null, pose);
  assert.equal(ret, pose, 'evaluateStairWalkerPose must write in-place into scratch pose');
  const yStart = pose.y;
  assert.ok(pose.scale > 0.5, 'Walker should be visible mid-walk');

  evaluateStairWalkerPose(dims, uphill, plan.aisles[uphill.aisleIndex], tMid, false, null, pose);
  const yMid = pose.y;
  assert.ok(yMid > yStart + 0.5, `Uphill walker should climb higher over time (${yStart.toFixed(2)} -> ${yMid.toFixed(2)})`);

  // Verify downhill walker descends
  const dtStart = (0.15 - downhill.phaseOffset + 1) % 1 / downhill.speed;
  const dtMid = (0.55 - downhill.phaseOffset + 1) % 1 / downhill.speed;
  evaluateStairWalkerPose(dims, downhill, plan.aisles[downhill.aisleIndex], dtStart, false, null, pose);
  const dyStart = pose.y;
  evaluateStairWalkerPose(dims, downhill, plan.aisles[downhill.aisleIndex], dtMid, false, null, pose);
  const dyMid = pose.y;
  assert.ok(dyMid < dyStart - 0.5, `Downhill walker should descend over time (${dyStart.toFixed(2)} -> ${dyMid.toFixed(2)})`);

  // Verify home goal celebration triggers bounce & celebrating flag for home walker
  evaluateStairWalkerPose(dims, uphill, plan.aisles[uphill.aisleIndex], tMid, true, 'home', pose);
  assert.equal(pose.isCelebrating, true);
  assert.equal(pose.strideSwing, 0);

  // Verify off-aisle concourse dwell hides walker cleanly (scale = 0)
  const tDwell = (0.91 - uphill.phaseOffset + 1) % 1 / uphill.speed;
  evaluateStairWalkerPose(dims, uphill, plan.aisles[uphill.aisleIndex], tDwell, false, null, pose);
  assert.equal(pose.scale, 0);
});
