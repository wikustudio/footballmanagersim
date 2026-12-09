import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFRICA_STADIUM_CATALOG,
  AMERICAS_STADIUM_CATALOG,
  APAC_STADIUM_CATALOG,
  COUNTRY_AUTHENTIC_ARCHETYPES,
  EUROPE_STADIUM_CATALOG,
  REGIONAL_STADIUM_CATALOG,
  StadiumRegionId,
  StadiumSizeBand,
  getCuratedRegionalRemodelOptions,
  getRegionalBiomePalette,
  getRegionalStadiumById,
  getRegionalStadiumCatalog,
  isRegionalStadiumAllowedForRegion,
  resolveClubRegionalStadium,
  resolveClubStadiumRegion,
  resolveStadiumSizeBand,
} from './regionalStadiums';
import { ALL_CLUBS } from '../data/clubsData';

const ALL_REGIONS: StadiumRegionId[] = ['europe', 'americas', 'apac', 'africa'];
const ALL_BANDS: StadiumSizeBand[] = ['small', 'medium', 'large', 'colossus'];

test('each of the 4 regions has exactly 20 unique stadium archetypes (80 total)', () => {
  assert.equal(EUROPE_STADIUM_CATALOG.length, 20);
  assert.equal(AMERICAS_STADIUM_CATALOG.length, 20);
  assert.equal(APAC_STADIUM_CATALOG.length, 20);
  assert.equal(AFRICA_STADIUM_CATALOG.length, 20);
  assert.equal(REGIONAL_STADIUM_CATALOG.length, 80);

  const uniqueIds = new Set(REGIONAL_STADIUM_CATALOG.map((s) => s.id));
  const uniqueNames = new Set(REGIONAL_STADIUM_CATALOG.map((s) => s.name));
  assert.equal(uniqueIds.size, 80, 'all 80 regional stadium IDs must be unique');
  assert.equal(uniqueNames.size, 80, 'all 80 regional stadium names must be unique');
});

test('every region spans small, medium, large, and colossus with 5 archetypes per band', () => {
  for (const region of ALL_REGIONS) {
    const catalog = getRegionalStadiumCatalog(region);
    assert.equal(catalog.length, 20, `${region} catalog must have 20 entries`);
    for (const item of catalog) {
      assert.equal(item.region, region, `entry ${item.id} must belong to ${region}`);
      const biome = getRegionalBiomePalette(item.biome);
      assert.ok(biome.groundHex.startsWith('#'));
      assert.ok(biome.plazaHex.startsWith('#'));
    }
    for (const band of ALL_BANDS) {
      const bandItems = catalog.filter((item) => item.sizeBand === band);
      assert.equal(
        bandItems.length,
        5,
        `${region} must have 5 archetypes in size band ${band} (got ${bandItems.length})`
      );
    }
  }
});

test('regional exclusivity strictly blocks cross-region stadium blueprints', () => {
  const euId = EUROPE_STADIUM_CATALOG[0].id;
  const amId = AMERICAS_STADIUM_CATALOG[0].id;
  const apId = APAC_STADIUM_CATALOG[0].id;
  const afId = AFRICA_STADIUM_CATALOG[0].id;

  assert.equal(isRegionalStadiumAllowedForRegion(euId, 'europe'), true);
  assert.equal(isRegionalStadiumAllowedForRegion(euId, 'americas'), false);
  assert.equal(isRegionalStadiumAllowedForRegion(euId, 'apac'), false);
  assert.equal(isRegionalStadiumAllowedForRegion(euId, 'africa'), false);

  assert.equal(isRegionalStadiumAllowedForRegion(amId, 'americas'), true);
  assert.equal(isRegionalStadiumAllowedForRegion(amId, 'europe'), false);
  assert.equal(isRegionalStadiumAllowedForRegion(apId, 'apac'), true);
  assert.equal(isRegionalStadiumAllowedForRegion(apId, 'europe'), false);
  assert.equal(isRegionalStadiumAllowedForRegion(afId, 'africa'), true);
  assert.equal(isRegionalStadiumAllowedForRegion(afId, 'americas'), false);

  // Attempting to assign an Americas stadium to a European club must be rejected
  const germanClub = { id: 1, name: 'Test FC', country: 'GER', stadium: 28000 };
  const resolved = resolveClubRegionalStadium(germanClub, 28000, amId);
  assert.equal(resolved.region, 'europe');
  assert.notEqual(resolved.id, amId);

  // Valid same-region override is honored
  const validEuOverride = EUROPE_STADIUM_CATALOG[12].id;
  const honored = resolveClubRegionalStadium(germanClub, 28000, validEuOverride);
  assert.equal(honored.id, validEuOverride);
  assert.equal(getRegionalStadiumById(validEuOverride)?.region, 'europe');
});

test('country-to-region mapping covers all playable countries and international regions', () => {
  assert.equal(resolveClubStadiumRegion('GER'), 'europe');
  assert.equal(resolveClubStadiumRegion('ENG'), 'europe');
  assert.equal(resolveClubStadiumRegion('ESP'), 'europe');
  assert.equal(resolveClubStadiumRegion('ITA'), 'europe');
  assert.equal(resolveClubStadiumRegion('FRA'), 'europe');
  assert.equal(resolveClubStadiumRegion('POR'), 'europe');
  assert.equal(resolveClubStadiumRegion('TUR'), 'europe');

  assert.equal(resolveClubStadiumRegion('USA'), 'americas');
  assert.equal(resolveClubStadiumRegion('CAN'), 'americas');
  assert.equal(resolveClubStadiumRegion('MEX'), 'americas');
  assert.equal(resolveClubStadiumRegion('BRA'), 'americas');
  assert.equal(resolveClubStadiumRegion('ARG'), 'americas');
  assert.equal(resolveClubStadiumRegion('COL'), 'americas');
  assert.equal(resolveClubStadiumRegion('ECU'), 'americas');

  assert.equal(resolveClubStadiumRegion('JPN'), 'apac');
  assert.equal(resolveClubStadiumRegion('AUS'), 'apac');
  assert.equal(resolveClubStadiumRegion('KOR'), 'apac');
  assert.equal(resolveClubStadiumRegion('QAT'), 'apac');

  assert.equal(resolveClubStadiumRegion('MAR'), 'africa');
  assert.equal(resolveClubStadiumRegion('EGY'), 'africa');
  assert.equal(resolveClubStadiumRegion('RSA'), 'africa');
  assert.equal(resolveClubStadiumRegion('SEN'), 'africa');
  assert.equal(resolveClubStadiumRegion('NGA'), 'africa');
});

test('every club in the 1,202-club universe resolves deterministically within its own region with strong diversity', () => {
  assert.ok(ALL_CLUBS.length >= 1000);
  const seenByRegion: Record<StadiumRegionId, Set<string>> = {
    europe: new Set(),
    americas: new Set(),
    apac: new Set(),
    africa: new Set(),
  };

  for (const club of ALL_CLUBS) {
    const region = resolveClubStadiumRegion(club.country);
    const a = resolveClubRegionalStadium(club, club.stadium);
    const b = resolveClubRegionalStadium(club, club.stadium);
    assert.equal(a.id, b.id, `deterministic resolution failed for ${club.name}`);
    assert.equal(a.region, region, `${club.name} (${club.country}) resolved outside ${region}`);
    seenByRegion[region].add(a.id);
  }

  assert.ok(
    seenByRegion.europe.size >= 15,
    `expected broad European stadium diversity across universe (got ${seenByRegion.europe.size})`
  );
  assert.ok(
    seenByRegion.americas.size >= 12,
    `expected broad Americas stadium diversity across universe (got ${seenByRegion.americas.size})`
  );
  assert.ok(
    seenByRegion.apac.size >= 8,
    `expected broad APAC stadium diversity across universe (got ${seenByRegion.apac.size})`
  );
});

test('all 80 regional stadium archetypes avoid conflicting double roof landmarks, open-air floating landmarks, or duplicate corner towers', () => {
  for (const s of REGIONAL_STADIUM_CATALOG) {
    if (s.defaultRoofType === 'open_air') {
      assert.equal(
        s.roofLandmark,
        'none',
        `open-air stadium ${s.id} must not attach a floating roofLandmark (${s.roofLandmark})`
      );
    }
    if (s.defaultRoofType === 'arch_crown' || s.defaultRoofType === 'cable_tension') {
      assert.equal(
        s.roofLandmark,
        'none',
        `${s.id} has ${s.defaultRoofType} roof and must not stack a second conflicting roofLandmark (${s.roofLandmark})`
      );
    }
    if (s.roofLandmark === 'koln_corner_light_towers') {
      assert.notEqual(
        s.defaultFloodlightType,
        'twin_towers',
        `${s.id} must not duplicate corner glass towers with twin_towers floodlights`
      );
    }
    if (s.roofLandmark === 'london_stadium_halo') {
      assert.notEqual(
        s.defaultFloodlightType,
        'halo_paddles',
        `${s.id} must not duplicate halo floodlight paddles`
      );
    }
  }
});

test('3D stadium roof landmarks and halo floodlights use grounded extruded/boxed geometry with zero floating ConeGeometry pyramids and clear clock-tower flanking', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/stadiumWebGLBuilder.ts'), 'utf8');

  const landmarkSectionStart = src.indexOf('ICONIC & REGIONAL 3D SKYLINE LANDMARKS');
  const scoreboardSectionStart = src.indexOf('6. DYNAMIC 3D SCOREBOARD SYSTEM');
  assert.ok(landmarkSectionStart > 0 && scoreboardSectionStart > landmarkSectionStart);
  const landmarkBlock = src.slice(landmarkSectionStart, scoreboardSectionStart);

  assert.equal(
    landmarkBlock.includes('new THREE.ConeGeometry'),
    false,
    'roof landmarks and halo floodlights must never instantiate floating ConeGeometry pyramids'
  );
  assert.ok(
    landmarkBlock.includes('buildGroundedGablePavilion') &&
      landmarkBlock.includes("customBoard === 'retro_clock'"),
    'craven_gable_pavilion must use grounded ExtrudeGeometry and cleanly flank retro_clock tower'
  );
  assert.ok(
    landmarkBlock.includes('sampleRoofRim'),
    'perimeter roof landmarks must sample exact oval/rounded/angular roof rim geometry'
  );
});

test('COUNTRY_AUTHENTIC_ARCHETYPES only references valid same-region, same-sizeBand blueprints and maps countries accurately', () => {
  for (const [country, bands] of Object.entries(COUNTRY_AUTHENTIC_ARCHETYPES)) {
    const expectedRegion = resolveClubStadiumRegion(country);
    for (const [band, ids] of Object.entries(bands)) {
      assert.ok(ids && ids.length > 0, `${country}.${band} must define at least one archetype`);
      for (const id of ids) {
        const bp = getRegionalStadiumById(id);
        assert.ok(bp, `${country}.${band} references unknown blueprint ID "${id}"`);
        assert.equal(
          bp.region,
          expectedRegion,
          `${country}.${band} blueprint "${id}" belongs to ${bp.region}, expected ${expectedRegion}`
        );
        assert.equal(
          bp.sizeBand,
          band,
          `${country}.${band} blueprint "${id}" has sizeBand ${bp.sizeBand}, expected ${band}`
        );
      }
    }
  }

  // Spot-check authentic country + capacity defaults
  assert.equal(
    resolveClubRegionalStadium({ id: 99, name: 'Harbor Athletic', country: 'ENG', stadium: 5000 }, 5000).id,
    'eu_english_parish_ground'
  );
  assert.equal(
    resolveClubRegionalStadium({ id: 100, name: 'Midlands Albion', country: 'ENG', stadium: 18000 }, 18000).id,
    'eu_victorian_brick_box'
  );
  assert.equal(
    resolveClubRegionalStadium({ id: 101, name: 'Tyne Rovers', country: 'ENG', stadium: 38000 }, 38000).id,
    'eu_british_cantilever_fortress'
  );
  assert.equal(
    resolveClubRegionalStadium({ id: 102, name: 'Rio Clube', country: 'BRA', stadium: 72000 }, 72000).id,
    'am_maracana_spoke_colossus'
  );
  assert.equal(
    resolveClubRegionalStadium({ id: 103, name: 'Buenos Aires CA', country: 'ARG', stadium: 65000 }, 65000).id,
    'am_monumental_plate_oval'
  );
  assert.equal(
    resolveClubRegionalStadium({ id: 104, name: 'Atlas Casablanca', country: 'MAR', stadium: 15000 }, 15000).id,
    'af_atlas_terracotta_box'
  );
  const jpnLarge = resolveClubRegionalStadium(
    { id: 105, name: 'Kansai FC', country: 'JPN', stadium: 32000 },
    32000
  );
  assert.ok(
    jpnLarge.id === 'ap_samurai_eave_arena' || jpnLarge.id === 'ap_shinkansen_metallic_veil',
    `expected Japanese large ground, got ${jpnLarge.id}`
  );
});

test('getCuratedRegionalRemodelOptions returns strictly 4 same-region, same-tier alternatives instead of all 20', () => {
  const sampleClubs = [
    { id: 1, name: 'Newcastle United', country: 'ENG', stadium: 52305 },
    { id: 2, name: 'Non-League Town', country: 'ENG', stadium: 4200 },
    { id: 3, name: '1. FC Magdeburg', country: 'GER', stadium: 30098 },
    { id: 4, name: 'Kobe FC', country: 'JPN', stadium: 29000 },
    { id: 5, name: 'LA Galaxy', country: 'USA', stadium: 27000 },
    { id: 6, name: 'Casablanca AC', country: 'MAR', stadium: 45000 },
  ];

  for (const club of sampleClubs) {
    const region = resolveClubStadiumRegion(club.country);
    const band = resolveStadiumSizeBand(club.stadium);
    const defaultBp = resolveClubRegionalStadium(club, club.stadium, null);
    const curated = getCuratedRegionalRemodelOptions(club, club.stadium, null);

    assert.equal(
      curated.length,
      4,
      `${club.name} (${region}/${band}) should receive strictly 4 curated alternatives, got ${curated.length}`
    );
    for (const bp of curated) {
      assert.equal(bp.region, region, `${bp.id} must stay within ${region}`);
      assert.equal(bp.sizeBand, band, `${bp.id} must match ${club.name} sizeBand ${band}`);
      assert.notEqual(bp.id, defaultBp.id, 'curated remodel options must not duplicate the authentic default ground');
    }
  }

  // If a club commissioned a valid lower-tier same-region blueprint before expanding, keep it visible without leaking cross-region ones
  const expanded = getCuratedRegionalRemodelOptions(
    { id: 1, name: 'Newcastle United', country: 'ENG', stadium: 55000 },
    55000,
    'eu_victorian_brick_box'
  );
  assert.equal(expanded.length, 5);
  assert.equal(expanded[0].id, 'eu_victorian_brick_box');

  // Cross-region explicit blueprint ID is ignored
  const blockedCrossRegion = getCuratedRegionalRemodelOptions(
    { id: 1, name: 'Newcastle United', country: 'ENG', stadium: 55000 },
    55000,
    'ap_tokyo_bamboo_national'
  );
  assert.equal(blockedCrossRegion.length, 4);
  assert.ok(blockedCrossRegion.every((bp) => bp.region === 'europe'));
});

test('English clubs use open-corner rectangular stands and German clubs strongly favor athletics tracks and rectangular non-bowls', async () => {
  const { resolveClubStadiumStyle, computeStadiumArchitecture } = await import('./liveSimVisualEngine');

  const engMidLarge = ALL_CLUBS.filter((c) => c.country === 'ENG' && c.stadium >= 10000 && c.stadium < 55000);
  assert.ok(engMidLarge.length >= 20);
  let engOpenCornerBoxCount = 0;
  for (const club of engMidLarge) {
    const style = resolveClubStadiumStyle(club);
    const arch = computeStadiumArchitecture(club.stadium, style);
    if (style === 'english_box' && !arch.hasCorners) {
      engOpenCornerBoxCount++;
    }
  }
  assert.ok(
    engOpenCornerBoxCount / engMidLarge.length >= 0.75,
    `Expected >= 75% of 10k-55k English grounds to be open-corner english_box, got ${engOpenCornerBoxCount}/${engMidLarge.length}`
  );

  const gerMidLarge = ALL_CLUBS.filter((c) => c.country === 'GER' && c.stadium >= 6000);
  assert.ok(gerMidLarge.length >= 30);
  let gerTrackCount = 0;
  let gerNonBowlCount = 0;
  for (const club of gerMidLarge) {
    const style = resolveClubStadiumStyle(club);
    if (style === 'olympic_track') gerTrackCount++;
    if (style !== 'continental_bowl') gerNonBowlCount++;
  }
  assert.ok(
    gerTrackCount / gerMidLarge.length >= 0.22,
    `Expected >= 22% of German grounds (6k+) to feature athletics running tracks, got ${gerTrackCount}/${gerMidLarge.length}`
  );
  assert.ok(
    gerNonBowlCount / gerMidLarge.length >= 0.7,
    `Expected >= 70% of German grounds (6k+) to be non-bowl (tracks, rectangular arenas, or open terraces), got ${gerNonBowlCount}/${gerMidLarge.length}`
  );

  // preferredBaseStyle ensures German athletics-track and rectangular-arena clubs pair with matching regional blueprints
  const trackClub = { id: 401, name: 'SV Leichtathletik', country: 'GER', stadium: 35000 };
  const trackBp = resolveClubRegionalStadium(trackClub, 35000, null, 'olympic_track');
  assert.equal(trackBp.baseStyle, 'olympic_track');
  assert.equal(trackBp.region, 'europe');

  const boxClub = { id: 402, name: 'SC Rechteck Arena', country: 'GER', stadium: 35000 };
  const boxBp = resolveClubRegionalStadium(boxClub, 35000, null, 'english_box');
  assert.equal(boxBp.baseStyle, 'english_box');
  assert.equal(boxBp.region, 'europe');
});


