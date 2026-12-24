import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildStadiumDistrictPlan,
  evaluateSidewalkPedestrianPose,
  evaluateStreetVehiclePose,
  isRectOverlappingRoadNetwork,
  normalizeCountryCode,
  resolveDistrictScaleTier,
  resolveEnvironmentArchetype,
  resolveLightingMoodProfile,
} from './stadiumSurroundings3D';
import {
  computeGoalPulseWave,
  computeTifoTargetDeployment,
  computeTrophyBannerSpecs,
} from './stadiumAtmosphereUpgrades';
import {
  cancelMicroCinematic,
  createMicroCinematicState,
  stepMicroCinematic,
  triggerExpansionCinematic,
  triggerGoalCinematic,
} from './stadiumCinematics';
import { getNextMatchTimeOfDay } from './liveSimVisualEngine';
import { TEAMS } from '../mod-data/teams';
import { getClubCatchment } from './catchmentEngine';
import { resolveClubRegionalStadium, resolveCountryBiomeId } from './regionalStadiums';

test('environment archetype prevents misplaced skyscrapers and matches real club geography across 3-letter codes and full names', () => {
  // Rural village (Hoffenheim / Sinsheim) -> rural_village, zero high-rises
  const rural = resolveEnvironmentArchetype({
    city: 'Sinsheim / Hoffenheim',
    population: 36000,
    regionName: 'Kraichgau Rural District',
    country: 'GER',
    clubTier: 1,
    capacity: 30150,
    isAmateurGround: false,
  });
  assert.equal(rural.archetype, 'rural_village');
  assert.equal(rural.allowHighRises, false);

  // British residential football neighborhood via 3-letter code ('ENG') -> brick terraces, zero skyscrapers
  const british = resolveEnvironmentArchetype({
    city: 'London',
    population: 9800000,
    regionName: 'Greater London',
    country: 'ENG',
    clubTier: 1,
    capacity: 60704,
    isAmateurGround: false,
  });
  assert.equal(british.archetype, 'british_brick_terrace');
  assert.equal(british.allowHighRises, false);

  // Coastal seaside town (Brighton / Kiel / Split / Bergen) -> waterfront, zero skyscrapers
  const coastal = resolveEnvironmentArchetype({
    city: 'Brighton',
    population: 480000,
    regionName: 'Brighton and Hove',
    country: 'ENG',
    clubTier: 1,
    capacity: 31800,
    isAmateurGround: false,
  });
  assert.equal(coastal.archetype, 'coastal_waterfront');
  assert.equal(coastal.allowHighRises, false);

  // True skyscraper metropolis (Toronto / New York / Tokyo / Seoul) -> highrise_metropolis with distant towers allowed
  const skyscraperCity = resolveEnvironmentArchetype({
    city: 'Toronto',
    population: 6200000,
    regionName: 'Greater Toronto Area',
    country: 'CAN',
    clubTier: 1,
    capacity: 30000,
    isAmateurGround: false,
  });
  assert.equal(skyscraperCity.archetype, 'highrise_metropolis');
  assert.equal(skyscraperCity.allowHighRises, true);

  // Full-name normalization still matches 3-letter codes seamlessly
  assert.equal(normalizeCountryCode('England'), 'ENG');
  assert.equal(normalizeCountryCode('Netherlands'), 'NED');
  assert.equal(normalizeCountryCode('Sweden'), 'SWE');
  assert.equal(normalizeCountryCode('Indonesia'), 'IDN');
  assert.equal(normalizeCountryCode('PER'), 'PER');
});

test('all 36 base + mod nations and World Cup regions resolve to geographically authentic environments, biomes, and stadiums', () => {
  // Spot-check every distinct geographic archetype across base + mod + World Cup countries
  const cases: Array<{
    country: string;
    city: string;
    pop: number;
    expected: string;
    allowTowers?: boolean;
  }> = [
    { country: 'ENG', city: 'Birmingham', pop: 3800000, expected: 'british_brick_terrace' },
    { country: 'SWE', city: 'Uppsala', pop: 240000, expected: 'nordic_timber_town' },
    { country: 'NOR', city: 'Trondheim', pop: 290000, expected: 'nordic_timber_town' },
    { country: 'DEN', city: 'Aarhus', pop: 350000, expected: 'nordic_timber_town' },
    { country: 'NED', city: 'Eindhoven', pop: 780000, expected: 'benelux_canal_town' },
    { country: 'BEL', city: 'Bruges', pop: 260000, expected: 'benelux_canal_town' },
    { country: 'GER', city: 'Munich', pop: 2600000, expected: 'european_town_park' },
    { country: 'SVK', city: 'Bratislava', pop: 670000, expected: 'european_town_park' },
    { country: 'ESP', city: 'Madrid', pop: 6800000, expected: 'mediterranean_barrio' },
    { country: 'GRE', city: 'Athens', pop: 3600000, expected: 'mediterranean_barrio' },
    { country: 'CRO', city: 'Zagreb', pop: 1100000, expected: 'mediterranean_barrio' },
    { country: 'BRA', city: 'Belo Horizonte', pop: 6000000, expected: 'latin_barrio' },
    { country: 'BOL', city: 'La Paz', pop: 2100000, expected: 'latin_barrio' },
    { country: 'PAR', city: 'Asunción', pop: 2350000, expected: 'latin_barrio' },
    { country: 'JPN', city: 'Saitama', pop: 1300000, expected: 'east_asian_urban' },
    { country: 'KOR', city: 'Jeonju', pop: 660000, expected: 'east_asian_urban' },
    { country: 'IDN', city: 'Bandung', pop: 8500000, expected: 'tropical_south_asian' },
    { country: 'IND', city: 'Kolkata', pop: 15300000, expected: 'tropical_south_asian' },
    { country: 'USA', city: 'Columbus', pop: 2100000, expected: 'north_american_suburban' },
    { country: 'CAN', city: 'Ottawa', pop: 1500000, expected: 'north_american_suburban' },
    { country: 'MAR', city: 'Marrakesh', pop: 1000000, expected: 'african_desert_savanna' },
    { country: 'RSA', city: 'Pretoria', pop: 2400000, expected: 'african_desert_savanna' },
    { country: 'NGA', city: 'Abuja', pop: 3400000, expected: 'african_desert_savanna' },
    { country: 'CRO', city: 'Split', pop: 350000, expected: 'coastal_waterfront' },
    { country: 'PER', city: 'Lima', pop: 11200000, expected: 'coastal_waterfront' },
    { country: 'IDN', city: 'Jakarta', pop: 31600000, expected: 'highrise_metropolis', allowTowers: true },
    { country: 'KOR', city: 'Seoul', pop: 26000000, expected: 'highrise_metropolis', allowTowers: true },
  ];

  for (const tc of cases) {
    const res = resolveEnvironmentArchetype({
      country: tc.country,
      city: tc.city,
      population: tc.pop,
      clubTier: 1,
      capacity: 32000,
      isAmateurGround: false,
    });
    assert.equal(
      res.archetype,
      tc.expected,
      `${tc.country} / ${tc.city} expected ${tc.expected}, got ${res.archetype}`
    );
    assert.equal(res.allowHighRises, Boolean(tc.allowTowers));
  }

  // Disambiguated cross-country mod clubs must resolve to their true city
  assert.equal(getClubCatchment({ name: 'Barcelona SC', country: 'ECU', tier: 1 }).city, 'Guayaquil');
  assert.equal(getClubCatchment({ name: 'Independiente del Valle', country: 'ECU', tier: 1 }).city, 'Sangolquí / Quito');
  assert.equal(getClubCatchment({ name: 'Tigres UANL', country: 'MEX', tier: 1 }).city, 'Monterrey');
  assert.equal(getClubCatchment({ name: 'HNK Hajduk Split', country: 'CRO', tier: 1 }).city, 'Split');

  // Verify ALL 1,692 modded clubs across all 36 nations never leak US ballparks or British biomes outside their regions
  const seenCountries = new Set<string>();
  const seenArchetypes = new Set<string>();
  for (const team of TEAMS) {
    seenCountries.add(team.country);
    const regional = resolveClubRegionalStadium(team as any, team.stadium);
    if (team.country !== 'USA') {
      assert.notEqual(
        regional.id,
        'am_usa_baseball_conversion',
        `${team.name} (${team.country}) must never receive US baseball ballpark`
      );
    }
    const biomeId = resolveCountryBiomeId(team.country, regional.biome);
    if (!['ENG', 'SCO', 'WAL', 'IRL', 'NIR'].includes(team.country)) {
      assert.notEqual(
        biomeId,
        'british_brick_town',
        `${team.name} (${team.country}) must never inherit British brick biome`
      );
    }
    const catchm = getClubCatchment(team as any);
    const env = resolveEnvironmentArchetype({
      city: catchm.city,
      population: catchm.population,
      regionName: catchm.regionName,
      country: team.country,
      biomeId,
      clubTier: team.tier,
      capacity: team.stadium,
      isAmateurGround: team.tier >= 6,
    });
    seenArchetypes.add(env.archetype);
  }
  assert.equal(seenCountries.size, 36, 'expected all 36 base + mod playable nations');
  assert.ok(
    seenArchetypes.size >= 11,
    `expected rich regional environment diversity across 36 nations (got ${seenArchetypes.size}: ${[...seenArchetypes].join(', ')})`
  );
});

test('district planner scales authentically from grassroots to metropolis, includes trees & pitched roofs, and respects clearance', () => {
  assert.equal(resolveDistrictScaleTier(3500, 7, true, false), 'grassroots');
  assert.equal(resolveDistrictScaleTier(16000, 3, false, false), 'town');
  assert.equal(resolveDistrictScaleTier(34000, 2, false, false), 'urban');
  assert.equal(resolveDistrictScaleTier(65000, 1, false, false), 'metropolis');

  const grassroots = buildStadiumDistrictPlan({
    capacity: 4200,
    clubTier: 6,
    country: 'England',
    city: 'Accrington',
    population: 35000,
    clubSeed: 'grassroots-fc',
    isAmateurGround: true,
    isSemiProGround: false,
    isOvalTrackBowl: false,
    hasRoof: false,
    outerRx: 21,
    outerRz: 16,
    plazaRx: 27,
    plazaRz: 21,
    pitchHalfX: 14,
    pitchHalfZ: 9.2,
    standInnerX: 15.5,
    standInnerZ: 10.6,
    standDepth: 4.5,
  });

  const britishTier1 = buildStadiumDistrictPlan({
    capacity: 60704,
    clubTier: 1,
    country: 'England',
    city: 'London',
    population: 9800000,
    clubSeed: 'north-london-red',
    isAmateurGround: false,
    isSemiProGround: false,
    isOvalTrackBowl: false,
    hasRoof: true,
    outerRx: 32,
    outerRz: 26,
    plazaRx: 40,
    plazaRz: 33,
    pitchHalfX: 16,
    pitchHalfZ: 10.6,
    standInnerX: 17.5,
    standInnerZ: 12.1,
    standDepth: 11.2,
  });

  assert.equal(grassroots.environmentArchetype, 'rural_village');
  assert.equal(grassroots.hasCommunityPitch, true);
  assert.ok(grassroots.buildings.every((b) => !b.isTower && b.roofKind === 'pitched'));
  assert.ok(grassroots.trees.length >= 40);

  assert.equal(britishTier1.environmentArchetype, 'british_brick_terrace');
  assert.equal(britishTier1.allowHighRises, false);
  assert.ok(britishTier1.buildings.every((b) => !b.isTower && b.height <= 6.0));
  assert.ok(britishTier1.buildings.some((b) => b.roofKind === 'pitched'));
  assert.ok(britishTier1.buildings.some((b) => b.hasAwning));
  assert.ok(britishTier1.trees.length >= 30);
  assert.equal(britishTier1.roofShadowStrips.length, 4);
  assert.ok(britishTier1.lamps.length >= 16);
  assert.equal(britishTier1.crosswalkBars.length, 20);

  // Every building must stay strictly outside the stadium perimeter & every road segment
  for (const b of britishTier1.buildings) {
    assert.equal(
      isRectOverlappingRoadNetwork(b.x, b.z, b.width * 0.5, b.depth * 0.5, britishTier1.roadSegments, 0.4),
      false,
      `building at (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) overlapped a road segment`
    );
    const insidePlazaBox =
      Math.abs(b.x) < britishTier1.clearRadiusX && Math.abs(b.z) < britishTier1.clearRadiusZ;
    assert.equal(
      insidePlazaBox,
      false,
      `building at (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) intruded inside stadium perimeter clearance`
    );
  }
});

test('perimeter boulevard grid never dead-ends into the stadium and keeps traffic, pedestrians, and trees clear', () => {
  const configs = [
    {
      label: 'grassroots',
      capacity: 4200,
      clubTier: 6,
      country: 'ENG',
      city: 'Accrington',
      population: 35000,
      isAmateurGround: true,
      outerRx: 21,
      outerRz: 16,
      plazaRx: 27,
      plazaRz: 21,
    },
    {
      label: 'urban_british',
      capacity: 60704,
      clubTier: 1,
      country: 'ENG',
      city: 'London',
      population: 9800000,
      isAmateurGround: false,
      outerRx: 32,
      outerRz: 26,
      plazaRx: 40,
      plazaRz: 33,
    },
    {
      label: 'metropolis',
      capacity: 52000,
      clubTier: 1,
      country: 'JPN',
      city: 'Tokyo',
      population: 37000000,
      isAmateurGround: false,
      outerRx: 31,
      outerRz: 25,
      plazaRx: 39,
      plazaRz: 32,
    },
    {
      label: 'coastal_waterfront',
      capacity: 31800,
      clubTier: 1,
      country: 'ENG',
      city: 'Brighton',
      population: 480000,
      isAmateurGround: false,
      outerRx: 29,
      outerRz: 23,
      plazaRx: 36,
      plazaRz: 29,
    },
  ];

  const scratch = { x: 0, z: 0, yaw: 0, bobY: 0 };

  for (const cfg of configs) {
    const plan = buildStadiumDistrictPlan({
      capacity: cfg.capacity,
      clubTier: cfg.clubTier,
      country: cfg.country,
      city: cfg.city,
      population: cfg.population,
      clubSeed: `grid-check-${cfg.label}`,
      isAmateurGround: cfg.isAmateurGround,
      isSemiProGround: false,
      isOvalTrackBowl: false,
      hasRoof: !cfg.isAmateurGround,
      outerRx: cfg.outerRx,
      outerRz: cfg.outerRz,
      plazaRx: cfg.plazaRx,
      plazaRz: cfg.plazaRz,
      pitchHalfX: 16,
      pitchHalfZ: 10.6,
      standInnerX: 17.5,
      standInnerZ: 12.1,
      standDepth: 9.0,
    });

    // 1. All 4 continuous perimeter through-boulevards must exist
    const ids = new Set(plan.roadSegments.map((s) => s.id));
    for (const reqId of ['perimeter_south_ew', 'perimeter_north_ew', 'perimeter_west_ns', 'perimeter_east_ns']) {
      assert.ok(ids.has(reqId), `${cfg.label}: missing continuous perimeter road ${reqId}`);
    }

    // 2. ZERO road segments may ever intersect the stadium plaza box (no roads ending in the stadium!)
    for (const seg of plan.roadSegments) {
      const overlapsX = Math.abs(seg.x) < plan.plazaRx + seg.width * 0.5;
      const overlapsZ = Math.abs(seg.z) < plan.plazaRz + seg.depth * 0.5;
      assert.equal(
        overlapsX && overlapsZ,
        false,
        `${cfg.label}: road ${seg.id} intersected stadium plaza (${plan.plazaRx}x${plan.plazaRz})`
      );
    }

    // 3. Lively streetscape elements present
    assert.ok(plan.laneDashes.length > 20, `${cfg.label}: expected yellow dashed road centerlines`);
    assert.ok(plan.busStops.length >= 2, `${cfg.label}: expected curbside bus stops`);
    assert.ok(plan.sidewalkCafes.length > 0, `${cfg.label}: expected sidewalk patio cafes`);
    assert.ok(plan.vehicles.length >= 10, `${cfg.label}: expected animated street traffic`);
    assert.ok(plan.pedestrians.length >= 18, `${cfg.label}: expected strolling neighborhood pedestrians`);

    // 4. Every neighborhood tree stays strictly off asphalt
    for (const t of plan.trees) {
      assert.equal(
        isRectOverlappingRoadNetwork(t.x, t.z, 0.65, 0.65, plan.roadSegments, 0.25),
        false,
        `${cfg.label}: tree at (${t.x.toFixed(1)}, ${t.z.toFixed(1)}) overlapped road asphalt`
      );
    }

    // 5. Animated traffic & sidewalk pedestrians stay finite and strictly outside the stadium plaza
    for (const tSec of [0, 5.2, 18.5, 42.0]) {
      for (const v of plan.vehicles) {
        evaluateStreetVehiclePose(v, plan, tSec, scratch);
        assert.ok(Number.isFinite(scratch.x) && Number.isFinite(scratch.z) && Number.isFinite(scratch.yaw));
        const inPlaza = Math.abs(scratch.x) < plan.plazaRx && Math.abs(scratch.z) < plan.plazaRz;
        assert.equal(inPlaza, false, `${cfg.label}: vehicle ${v.id} drove inside stadium plaza at t=${tSec}`);
      }
      for (const p of plan.pedestrians) {
        evaluateSidewalkPedestrianPose(p, plan, tSec, scratch);
        assert.ok(Number.isFinite(scratch.x) && Number.isFinite(scratch.z) && Number.isFinite(scratch.yaw));
        const inPlaza = Math.abs(scratch.x) < plan.plazaRx - 0.5 && Math.abs(scratch.z) < plan.plazaRz - 0.5;
        assert.equal(inPlaza, false, `${cfg.label}: pedestrian ${p.id} clipped inside stadium plaza at t=${tSec}`);
      }
    }
  }
});

test('Day -> Dusk (Golden Hour) -> Night lighting cycle and mood profiles are distinct and coherent', () => {
  assert.equal(getNextMatchTimeOfDay('day'), 'dusk');
  assert.equal(getNextMatchTimeOfDay('dusk'), 'night');
  assert.equal(getNextMatchTimeOfDay('night'), 'day');

  const day = resolveLightingMoodProfile('day');
  const dusk = resolveLightingMoodProfile('dusk');
  const night = resolveLightingMoodProfile('night');

  // Golden hour uses lower dramatic sun elevation than midday
  assert.ok(dusk.sunPosition[1] < day.sunPosition[1]);
  // District windows are dark in daytime, warmly glowing at dusk and night
  assert.equal(day.windowGlowOpacity, 0);
  assert.ok(dusk.windowGlowOpacity > 0.5);
  assert.ok(night.windowGlowOpacity > dusk.windowGlowOpacity);
  // Roof overhang shade is crispest during day & golden hour
  assert.ok(dusk.roofShadowOpacity > night.roofShadowOpacity);
});

test('reactive Home Curva tifo and goal LED pulse respond cleanly to match state', () => {
  assert.equal(
    computeTifoTargetDeployment({
      emptyBowl: true,
      isMatchdayActive: true,
      occPct: 0.9,
      isGoal: false,
      isLive: false,
      tSec: 2,
    }),
    0
  );
  assert.equal(
    computeTifoTargetDeployment({
      emptyBowl: false,
      isMatchdayActive: true,
      occPct: 0.9,
      isGoal: false,
      isLive: false,
      isStadiumBan: true,
      tSec: 2,
    }),
    0
  );
  const homeGoalTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: true,
    goalSide: 'home',
    isLive: true,
    tSec: 12,
  });
  assert.equal(homeGoalTifo, 1.0);

  const routinePreMatchTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: false,
    isLive: false,
    isDerby: false,
    tSec: 4,
  });
  assert.equal(routinePreMatchTifo, 0);

  const derbyPreMatchTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: false,
    isLive: false,
    isDerby: true,
    tSec: 4,
  });
  assert.equal(derbyPreMatchTifo, 0);

  const derbyLiveBurstTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: false,
    isLive: true,
    isDerby: true,
    tSec: 2,
  });
  assert.equal(derbyLiveBurstTifo, 0.85);

  const derbyLiveRetractedTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: false,
    isLive: true,
    isDerby: true,
    tSec: 15,
  });
  assert.equal(derbyLiveRetractedTifo, 0);

  const openPlayTifo = computeTifoTargetDeployment({
    emptyBowl: false,
    isMatchdayActive: true,
    occPct: 0.85,
    isGoal: false,
    isLive: true,
    isDerby: false,
    tSec: 15,
  });
  assert.equal(openPlayTifo, 0);

  assert.equal(computeGoalPulseWave(5.0, false), 0);
  const pulse = computeGoalPulseWave(5.2, true);
  assert.ok(pulse >= 0 && pulse <= 1);
});

test('trophy rafter banners scale from 0 to 8 evenly across the North stand', () => {
  const baseParams = {
    clubPrimary: '#DC2626',
    clubSecondary: '#FFFFFF',
    pitchHalfX: 16,
    standInnerZ: 12,
    standDepth: 10,
    standHeight: 9,
    isOvalTrackBowl: false,
    ovalInnerRz: 14,
    hasRoof: true,
  };
  assert.equal(computeTrophyBannerSpecs({ ...baseParams, trophiesWon: 0 }).length, 0);
  const three = computeTrophyBannerSpecs({ ...baseParams, trophiesWon: 3 });
  assert.equal(three.length, 3);
  assert.ok(three[0].x < three[1].x && three[1].x < three[2].x);

  const capped = computeTrophyBannerSpecs({ ...baseParams, trophiesWon: 25 });
  assert.equal(capped.length, 8);
});

test('micro-cinematic controller smoothly pushes on goals, sweeps on expansion, and cancels instantly on user drag', () => {
  const state = createMicroCinematicState();
  triggerGoalCinematic(state, {
    baseZoom: 1.0,
    baseTargetX: 0,
    baseTargetY: 1,
    baseTargetZ: 0,
    scoringGoalX: 16,
  });

  // Mid-way through goal cinematic, zoom increases and target pans softly toward +X goal
  let peakZoom = 1.0;
  let peakTargetX = 0;
  for (let i = 0; i < 40; i++) {
    const step = stepMicroCinematic(state, 0.03);
    if (step.zoom > peakZoom) peakZoom = step.zoom;
    if (step.targetX > peakTargetX) peakTargetX = step.targetX;
  }
  assert.ok(peakZoom > 1.05, `expected goal zoom push > 1.05, got ${peakZoom}`);
  assert.ok(peakTargetX > 1.0, `expected soft pan toward scoring goal, got ${peakTargetX}`);

  // Run to completion: returns cleanly to base pose and deactivates
  let finalStep = stepMicroCinematic(state, 0.03);
  for (let i = 0; i < 60 && finalStep.active; i++) {
    finalStep = stepMicroCinematic(state, 0.04);
  }
  assert.equal(finalStep.active, false);
  assert.equal(finalStep.zoom, 1.0);
  assert.equal(finalStep.targetX, 0);

  // Expansion reveal produces yaw sweep and cancels immediately on user input
  triggerExpansionCinematic(state, {
    baseZoom: 0.96,
    baseTargetX: 0,
    baseTargetY: 1,
    baseTargetZ: 0,
  });
  const expStep = stepMicroCinematic(state, 0.05);
  assert.equal(expStep.active, true);
  assert.ok(expStep.yawDeltaRad > 0);

  cancelMicroCinematic(state);
  const afterCancel = stepMicroCinematic(state, 0.05);
  assert.equal(afterCancel.active, false);
  assert.equal(afterCancel.yawDeltaRad, 0);
});

test('weather-reactive lighting profiles adapt sky, fog, ground, roofs, trees, puddles, lamps, and headlights across all 4 weather states', () => {
  const times: Array<'day' | 'dusk' | 'night'> = ['day', 'dusk', 'night'];

  for (const tod of times) {
    const clear = resolveLightingMoodProfile(tod, false, 'clear');
    const rain = resolveLightingMoodProfile(tod, false, 'rain');
    const snow = resolveLightingMoodProfile(tod, false, 'snow');
    const haze = resolveLightingMoodProfile(tod, false, 'floodlight_haze');

    // Atmospheric fog tightens meaningfully in rain, snow, and especially floodlight haze
    assert.ok(rain.fogFar < clear.fogFar, `${tod}: rain fogFar should be tighter than clear`);
    assert.ok(snow.fogFar < clear.fogFar, `${tod}: snow fogFar should be tighter than clear`);
    assert.ok(haze.fogFar < clear.fogFar, `${tod}: haze fogFar should be tighter than clear`);

    // Rain activates puddles & wet roof darkening, with zero snow accumulation
    assert.ok(rain.puddleOpacity > 0.3, `${tod}: rain should show reflective puddles`);
    assert.equal(clear.puddleOpacity, 0);
    assert.equal(snow.puddleOpacity, 0);
    assert.equal(haze.puddleOpacity, 0);
    assert.ok(rain.roofDarken > 0, `${tod}: rain should darken wet roofs`);
    assert.equal(rain.roofSnowBlend, 0);

    // Snow blankets roofs, trees, ground, and plaza distinctly from clear weather
    assert.ok(snow.roofSnowBlend > 0.5, `${tod}: snow should cap neighborhood roofs`);
    assert.ok(snow.treeSnowBlend > 0.4, `${tod}: snow should frost trees`);
    assert.equal(clear.roofSnowBlend, 0);
    assert.equal(clear.treeSnowBlend, 0);
    assert.notEqual(snow.groundHex, clear.groundHex, `${tod}: snow ground should differ from clear`);
    assert.notEqual(snow.plazaHex, clear.plazaHex, `${tod}: snow plaza should differ from clear`);
    assert.notEqual(rain.groundHex, clear.groundHex, `${tod}: rain ground should differ from clear`);
    assert.notEqual(rain.roadHex, clear.roadHex, `${tod}: wet asphalt should differ from dry`);

    // Even in daytime storm/snow/haze, cozy lights (lamps, windows, headlights) come on
    assert.ok(rain.lampPoolOpacity > 0, `${tod}: rain should illuminate streetlamp pools`);
    assert.ok(snow.lampPoolOpacity > 0, `${tod}: snow should illuminate streetlamp pools`);
    assert.ok(haze.lampPoolOpacity > 0, `${tod}: haze should illuminate streetlamp pools`);
    assert.ok(rain.headlightOpacity > 0, `${tod}: rain should switch on vehicle headlights`);
    assert.ok(snow.headlightOpacity > 0, `${tod}: snow should switch on vehicle headlights`);
    assert.ok(haze.headlightOpacity > 0, `${tod}: haze should switch on vehicle headlights`);
    assert.ok(rain.windowGlowOpacity > 0, `${tod}: rain should light neighborhood windows`);
    assert.ok(snow.windowGlowOpacity > 0, `${tod}: snow should light neighborhood windows`);
  }

  // Clear daytime remains crisp & bright with off-lamp pools and unobstructed sightlines
  const clearDay = resolveLightingMoodProfile('day', false, 'clear');
  const rainDay = resolveLightingMoodProfile('day', false, 'rain');
  assert.equal(clearDay.lampPoolOpacity, 0);
  assert.ok(rainDay.headlightOpacity > clearDay.headlightOpacity, 'rain should brighten vehicle headlights over daytime DRLs');
  assert.ok(rainDay.sunIntensity < clearDay.sunIntensity, 'overcast rain should dim midday sun');
});

test('weather puddles and winter snowdrifts stay outside stadium plaza, coastal waterfront sea, and road asphalt', () => {
  const plans = [
    buildStadiumDistrictPlan({
      capacity: 60704,
      clubTier: 1,
      country: 'ENG',
      city: 'London',
      population: 9800000,
      clubSeed: 'weather-london',
      isAmateurGround: false,
      isSemiProGround: false,
      isOvalTrackBowl: false,
      hasRoof: true,
      outerRx: 32,
      outerRz: 26,
      plazaRx: 40,
      plazaRz: 33,
      pitchHalfX: 16,
      pitchHalfZ: 10.6,
      standInnerX: 17.5,
      standInnerZ: 12.1,
      standDepth: 11.2,
    }),
    buildStadiumDistrictPlan({
      capacity: 31800,
      clubTier: 1,
      country: 'ENG',
      city: 'Brighton',
      population: 480000,
      clubSeed: 'weather-brighton-coastal',
      isAmateurGround: false,
      isSemiProGround: false,
      isOvalTrackBowl: false,
      hasRoof: true,
      outerRx: 29,
      outerRz: 23,
      plazaRx: 36,
      plazaRz: 29,
      pitchHalfX: 16,
      pitchHalfZ: 10.6,
      standInnerX: 17.5,
      standInnerZ: 12.1,
      standDepth: 9.0,
    }),
  ];

  for (const plan of plans) {
    assert.ok(plan.puddles.length >= 20, `${plan.environmentArchetype}: expected rain puddles`);
    assert.ok(plan.snowDrifts.length >= 16, `${plan.environmentArchetype}: expected winter snowdrifts`);

    const seawallLimitZ = -(plan.ringRoadZ + plan.roadHalfWidth + 1.8);

    for (const p of plan.puddles) {
      const inPlaza = Math.abs(p.x) < plan.plazaRx && Math.abs(p.z) < plan.plazaRz;
      assert.equal(inPlaza, false, `puddle (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) intruded inside stadium plaza`);
      if (plan.hasWaterfront) {
        assert.ok(p.z >= seawallLimitZ, `puddle (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) placed in coastal sea`);
      }
    }

    for (const sd of plan.snowDrifts) {
      const inPlaza = Math.abs(sd.x) < plan.plazaRx && Math.abs(sd.z) < plan.plazaRz;
      assert.equal(inPlaza, false, `snowdrift (${sd.x.toFixed(1)}, ${sd.z.toFixed(1)}) intruded inside stadium plaza`);
      assert.equal(
        isRectOverlappingRoadNetwork(sd.x, sd.z, sd.rx, sd.rz, plan.roadSegments, 0.1),
        false,
        `snowdrift (${sd.x.toFixed(1)}, ${sd.z.toFixed(1)}) overlapped road asphalt`
      );
      if (plan.hasWaterfront) {
        assert.ok(sd.z >= seawallLimitZ, `snowdrift (${sd.x.toFixed(1)}, ${sd.z.toFixed(1)}) placed in coastal sea`);
      }
    }
  }
});

