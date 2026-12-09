import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ICONIC_CLUB_STADIUMS,
  getIconicStadiumCount,
  resolveIconicClubStadium,
} from './iconicClubStadiums';

test('Flagship trio (Bayern Munich, SL Benfica, Boca Juniors) resolve to authentic 3D stadium blueprints by ID and real name', () => {
  // Bayern Munich: GER:1 (Bavaria München / FC Bayern München) -> Allianz Arena
  const bayernBase = resolveIconicClubStadium({ id: 1, country: 'GER', name: 'Bavaria München', stadium: 75024, tier: 1 });
  assert.ok(bayernBase, 'Expected Bayern Munich base club to match Allianz Arena');
  assert.equal(bayernBase.id, 'allianz_arena');
  assert.equal(bayernBase.facadeStyle, 'etfe_diamond_cushions');
  assert.equal(bayernBase.roofStyle, 'etfe_torus_oculus');
  assert.equal(bayernBase.suppressClassicGermanLook, true);
  assert.equal(bayernBase.suppressCornerFloodlightPylons, true);

  const bayernMod = resolveIconicClubStadium({ name: 'FC Bayern München', stadium: 75024, tier: 1 });
  assert.equal(bayernMod?.id, 'allianz_arena');

  // SL Benfica: POR:202 (Lisboa Vermelho / SL Benfica) -> Estádio da Luz
  const benficaBase = resolveIconicClubStadium({ id: 202, country: 'POR', name: 'Lisboa Vermelho', stadium: 64642, tier: 1 });
  assert.ok(benficaBase, 'Expected SL Benfica base club to match Estádio da Luz');
  assert.equal(benficaBase.id, 'estadio_da_luz');
  assert.equal(benficaBase.roofStyle, 'luz_quad_arches');
  assert.equal(benficaBase.suppressClassicGermanLook, true);

  const benficaMod = resolveIconicClubStadium({ name: 'SL Benfica', stadium: 64642, tier: 1 });
  assert.equal(benficaMod?.id, 'estadio_da_luz');

  // Boca Juniors: ARG:1902 (La Boca / Boca Juniors) -> La Bombonera
  const bocaBase = resolveIconicClubStadium({ id: 1902, country: 'ARG', name: 'La Boca', stadium: 54000, tier: 1 });
  assert.ok(bocaBase, 'Expected Boca Juniors base club to match La Bombonera');
  assert.equal(bocaBase.id, 'la_bombonera');
  assert.equal(bocaBase.facadeStyle, 'palcos_vip_wall');
  assert.equal(bocaBase.roofStyle, 'open_cauldron');
  assert.equal(bocaBase.asymmetricForegroundPalcos, true);
  assert.equal(bocaBase.openAirCauldron, true);

  const bocaMod = resolveIconicClubStadium({ name: 'Boca Juniors', stadium: 54000, tier: 1 });
  assert.equal(bocaMod?.id, 'la_bombonera');
});

test('Shared iconic stadiums map both clubs cleanly (San Siro & Maracanã)', () => {
  const inter = resolveIconicClubStadium({ id: 902, country: 'ITA', name: 'Milano Nerazzurro', stadium: 75817, tier: 1 });
  const milan = resolveIconicClubStadium({ id: 903, country: 'ITA', name: 'Milano Rossonero', stadium: 75817, tier: 1 });
  assert.equal(inter?.id, 'san_siro');
  assert.equal(milan?.id, 'san_siro');
  assert.equal(inter?.facadeStyle, 'helical_ramps');
  assert.equal(inter?.roofStyle, 'san_siro_red_girders');

  const fla = resolveIconicClubStadium({ id: 1402, country: 'BRA', name: 'Rio Mengão', stadium: 78838, tier: 1 });
  const flu = resolveIconicClubStadium({ id: 1404, country: 'BRA', name: 'Rio Flu', stadium: 78838, tier: 1 });
  assert.equal(fla?.id, 'maracana');
  assert.equal(flu?.id, 'maracana');
});

test('Reserve teams, amateur grounds, and rival city clubs never falsely inherit iconic senior mega-stadiums', () => {
  assert.equal(
    resolveIconicClubStadium({ id: 115, country: 'GER', name: 'Bavaria München II', stadium: 15000, tier: 4 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 234, country: 'POR', name: 'Lisboa Vermelho B', stadium: 3000, tier: 2 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 547, country: 'ESP', name: 'Barcelona II', stadium: 6000, tier: 3 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 514, country: 'ESP', name: 'Barcelona Azul y Blanco', stadium: 40000, tier: 1 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 817, country: 'ENG', name: 'Manchester United Red', stadium: 4400, tier: 7 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 453, country: 'FRA', name: 'Marseille Nord', stadium: 1500, tier: 3 }),
    null
  );
});

test('Explicit user stadiumStyle override disables iconic landmark when switching to another archetype', () => {
  const bayern = { id: 1, country: 'GER', name: 'Bavaria München', stadium: 75024, tier: 1 };
  // Same archetype keeps Allianz Arena
  assert.equal(resolveIconicClubStadium(bayern, 'continental_bowl')?.id, 'allianz_arena');
  // Explicit switch to Running Track or Open Terrace honors user customization
  assert.equal(resolveIconicClubStadium(bayern, 'olympic_track'), null);
  assert.equal(resolveIconicClubStadium(bayern, 'open_terrace'), null);
});

test('1. FC Magdeburg and major German clubs resolve to authentic real-world 3D stadium blueprints', () => {
  // 1. FC Magdeburg (GER:32 — FC Elbe Magdeburg / 1. FC Magdeburg) -> Avnet Arena (MDCC-Arena)
  const fcmBase = resolveIconicClubStadium({ id: 32, country: 'GER', name: 'FC Elbe Magdeburg', stadium: 30098, tier: 2 });
  assert.ok(fcmBase, 'Expected FC Elbe Magdeburg (GER:32) to match Avnet Arena');
  assert.equal(fcmBase.id, 'avnet_arena_magdeburg');
  assert.equal(fcmBase.baseStyle, 'english_box');
  assert.equal(fcmBase.facadeStyle, 'magdeburg_portal_glass');
  assert.equal(fcmBase.roofStyle, 'magdeburg_steel_canopy');
  assert.equal(fcmBase.accentPrimary, '#0054A6');

  const fcmMod = resolveIconicClubStadium({ name: '1. FC Magdeburg', stadium: 30098, tier: 2 });
  assert.equal(fcmMod?.id, 'avnet_arena_magdeburg');

  // Magdeburg II shares the first team's 30,098-seat Avnet Arena, while Tier-11 Prussia Magdeburg stays excluded
  const fcmIIBase = resolveIconicClubStadium({ id: 91, country: 'GER', name: 'FC Elbe Magdeburg II', stadium: 30098, tier: 6 });
  assert.equal(fcmIIBase?.id, 'avnet_arena_magdeburg');
  const fcmIIMod = resolveIconicClubStadium({ id: 91, country: 'GER', name: '1. FC Magdeburg II', stadium: 30098, tier: 6 });
  assert.equal(fcmIIMod?.id, 'avnet_arena_magdeburg');
  assert.equal(
    resolveIconicClubStadium({ id: 1095, country: 'GER', name: 'Prussia Magdeburg', stadium: 2000, tier: 11 }),
    null
  );

  // Other major German icons
  const expectedGerman: Array<[number, string, number, string, string]> = [
    [28, 'Knappen Gelsenkirchen', 62271, 'veltins_arena', 'veltins_twin_arches'],
    [6, 'Concordia Frankfurt', 58000, 'deutsche_bank_park', 'spoke_cable_ring'],
    [5, 'VfL Stuttgart', 60449, 'mhparena_stuttgart', 'spoke_cable_ring'],
    [22, 'Hanseat Hamburg', 57000, 'volksparkstadion', 'spoke_cable_ring'],
    [27, 'Spree Berlin West', 74667, 'olympiastadion_berlin', 'olympiastadion_cantilever'],
    [19, 'Domstadt Köln', 50000, 'rheinenergiestadion', 'koln_corner_light_towers'],
    [14, 'Prussia Mönchengladbach', 54057, 'borussia_park', 'twin_wing_arches'],
    [10, 'Weser Bremen', 42100, 'weserstadion', 'werder_solar_canopy'],
    [4, 'FC Rasen Leipzig', 47069, 'red_bull_arena_leipzig', 'twin_wing_arches'],
    [2, 'SV Leverkusen 04', 30210, 'bayarena_leverkusen', 'spoke_cable_ring'],
    [7, 'Breisgau Freiburg', 34700, 'europa_park_stadion', 'magdeburg_steel_canopy'],
    [15, 'Eisern Köpenick', 22012, 'alte_foersterei', 'old_trafford_trusses'],
    [31, 'Pfalz Kaiserslautern', 49780, 'fritz_walter_stadion', 'koln_corner_light_towers'],
    [43, 'Saxonia Dresden', 32066, 'rudolf_harbig_stadion', 'magdeburg_steel_canopy'],
    [17, 'Kiez Hamburg St. Pauli', 29546, 'millerntor_stadion', 'old_trafford_trusses'],
    [30, 'Franken Nürnberg', 50000, 'max_morlock_stadion', 'spoke_cable_ring'],
    [24, 'SV Hannover 96', 49000, 'heinz_von_heiden_arena', 'spoke_cable_ring'],
    [21, 'Rhine Düsseldorf 95', 54600, 'merkur_spiel_arena', 'veltins_twin_arches'],
  ];

  for (const [id, name, stadium, expectedId, expectedRoof] of expectedGerman) {
    const bp = resolveIconicClubStadium({ id, country: 'GER', name, stadium });
    assert.ok(bp, `Expected GER:${id} (${name}) to resolve to an iconic blueprint`);
    assert.equal(bp.id, expectedId, `Unexpected stadium id for GER:${id}`);
    assert.equal(bp.roofStyle, expectedRoof, `Unexpected roof style for GER:${id}`);
  }

  // Hertha BSC Olympiastadion Berlin keeps its unmistakable royal-blue Mondo running track
  const hertha = resolveIconicClubStadium({ id: 27, country: 'GER', name: 'Spree Berlin West', stadium: 74667, tier: 2 });
  assert.equal(hertha?.baseStyle, 'olympic_track');
  assert.equal(hertha?.trackColor, '#1D5FD6');

  // Werder Bremen Weserstadion keeps its iconic 4 corner floodlight masts alongside solar panels
  const werder = resolveIconicClubStadium({ id: 10, country: 'GER', name: 'Weser Bremen', stadium: 42100, tier: 1 });
  assert.equal(werder?.facadeStyle, 'solar_panel_oval');
  assert.equal(werder?.suppressCornerFloodlightPylons, false);
});

test('All 18 English Premier League Tier 1 clubs + 12 historic EFL cathedrals resolve to authentic 3D stadiums matching Tier 1 archetypes', async () => {
  const { TIER1_CLUB_STADIUM_STYLES } = await import('./tier1StadiumDesigns');
  const { ALL_CLUBS } = await import('../data/clubsData');

  // Verify every single ENG Tier 1 club (18/18) resolves to an iconic 3D stadium and matches TIER1_CLUB_STADIUM_STYLES
  const engTier1Clubs = ALL_CLUBS.filter((c) => c.country === 'ENG' && c.tier === 1);
  assert.equal(engTier1Clubs.length, 18, `Expected 18 ENG Tier 1 clubs, found ${engTier1Clubs.length}`);

  for (const club of engTier1Clubs) {
    const bp = resolveIconicClubStadium(club);
    assert.ok(bp, `Expected ENG:${club.id} (${club.name}, cap=${club.stadium}) to resolve to an iconic 3D stadium`);
    const tier1Style = TIER1_CLUB_STADIUM_STYLES[`ENG:${club.id}`];
    assert.equal(
      bp.baseStyle,
      tier1Style,
      `Base style mismatch for ENG:${club.id} (${club.name}): iconic=${bp.baseStyle} vs tier1=${tier1Style}`
    );
  }

  // Spot-check signature English architectural designs
  const chelsea = resolveIconicClubStadium({ id: 704, country: 'ENG', name: 'West London Blue', stadium: 40341, tier: 1 });
  assert.equal(chelsea?.id, 'stamford_bridge');
  assert.equal(chelsea?.roofStyle, 'stamford_shed_canopy');

  const newcastle = resolveIconicClubStadium({ id: 708, country: 'ENG', name: 'Newcastle Black-White', stadium: 52305, tier: 1 });
  assert.equal(newcastle?.id, 'st_james_park');
  assert.equal(newcastle?.roofStyle, 'asymmetric_geordie_cantilever');

  const villa = resolveIconicClubStadium({ id: 707, country: 'ENG', name: 'Birmingham Claret', stadium: 42640, tier: 1 });
  assert.equal(villa?.id, 'villa_park');
  assert.equal(villa?.facadeStyle, 'victorian_red_brick');
  assert.equal(villa?.roofStyle, 'craven_gable_pavilion');

  const fulham = resolveIconicClubStadium({ id: 712, country: 'ENG', name: 'Fulham', stadium: 25700, tier: 1 });
  assert.equal(fulham?.id, 'craven_cottage');
  assert.equal(fulham?.facadeStyle, 'victorian_red_brick');
  assert.equal(fulham?.roofStyle, 'craven_gable_pavilion');

  // Compact Premier League & EFL stadiums (11k–12k seats) must resolve cleanly
  const bournemouth = resolveIconicClubStadium({ id: 716, country: 'ENG', name: 'AFC Bournemouth', stadium: 11307, tier: 1 });
  assert.equal(bournemouth?.id, 'vitality_stadium');

  const luton = resolveIconicClubStadium({ id: 724, country: 'ENG', name: 'Luton Town', stadium: 12000, tier: 2 });
  assert.equal(luton?.id, 'kenilworth_road');

  // West Ham United London Stadium keeps its Olympic track + halo light paddles
  const westHam = resolveIconicClubStadium({ id: 710, country: 'ENG', name: 'East London Claret', stadium: 62500, tier: 2 });
  assert.equal(westHam?.id, 'london_stadium');
  assert.equal(westHam?.baseStyle, 'olympic_track');
  assert.equal(westHam?.roofStyle, 'london_stadium_halo');

  // Historic EFL Championship cathedrals
  const expectedEfl: Array<[number, string, number, string]> = [
    [725, 'Sunderland AFC', 49000, 'stadium_of_light'],
    [738, 'Sheffield Wednesday', 39732, 'hillsborough_stadium'],
    [727, 'Middlesbrough FC', 34742, 'riverside_stadium'],
    [741, 'Derby County', 33597, 'pride_park_stadium'],
    [720, 'Southampton FC', 32384, 'st_marys_stadium'],
    [717, 'Wolverhampton Wanderers', 32050, 'molineux_stadium'],
    [723, 'Sheffield United', 32050, 'bramall_lane'],
    [732, 'Blackburn Rovers', 31367, 'ewood_park'],
    [718, 'Ipswich Town', 29673, 'portman_road'],
    [722, 'Burnley FC', 21944, 'turf_moor'],
  ];
  for (const [id, realName, cap, expectedId] of expectedEfl) {
    const byKey = resolveIconicClubStadium({ id, country: 'ENG', name: realName, stadium: cap, tier: 2 });
    assert.equal(byKey?.id, expectedId, `Expected ENG:${id} (${realName}) -> ${expectedId}`);
    const byName = resolveIconicClubStadium({ name: realName, stadium: cap, tier: 2 });
    assert.equal(byName?.id, expectedId, `Expected real-name fallback for ${realName} -> ${expectedId}`);
  }

  // Rival / non-league English clubs must NEVER falsely inherit iconic stadiums
  assert.equal(
    resolveIconicClubStadium({ id: 817, country: 'ENG', name: 'FC United of Manchester', stadium: 4400, tier: 7 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ id: 737, country: 'ENG', name: 'Birmingham City', stadium: 29409, tier: 2 }),
    null
  );
});

test('Board vision sustainable_stability copy is tier-aware (never says Top-Flight on Tier 2+ clubs)', async () => {
  const { generateBoardVision } = await import('./boardVisionEngine');
  const grassrootsClub = {
    id: 999,
    name: 'FC Pipinsried',
    country: 'GER',
    tier: 6,
    baseOvr: 55,
    stadium: 2500,
    budget: 0,
    color: '#D4AF37',
  };

  let sawGrassrootsStability = false;
  for (let i = 0; i < 80; i++) {
    const vision = generateBoardVision(grassrootsClub as any, 2026);
    if (vision.type === 'sustainable_stability') {
      sawGrassrootsStability = true;
    }
    assert.ok(
      !/top-flight|top-division/i.test(`${vision.title} ${vision.description}`),
      `Tier 6 club got top-flight vision copy (${vision.type}/${vision.durationYears}y): ${vision.title} — ${vision.description}`
    );
  }
  assert.ok(sawGrassrootsStability, 'Expected at least one sustainable_stability vision for Tier 6 club');

  const tier1Club = { ...grassrootsClub, id: 1, name: 'Small Top Flight FC', tier: 1, baseOvr: 72, stadium: 30000 };
  let sawTier1TopFlight3y = false;
  for (let i = 0; i < 120; i++) {
    const vision = generateBoardVision(tier1Club as any, 2026);
    if (vision.type === 'sustainable_stability' && vision.durationYears === 3) {
      assert.equal(vision.title, 'Top-Flight Foundation & Survival');
      sawTier1TopFlight3y = true;
      break;
    }
  }
  assert.ok(sawTier1TopFlight3y, 'Expected Tier 1 3-year sustainable_stability vision to keep Top-Flight Foundation & Survival title');
});

test('All iconic stadium blueprints have unique IDs, unique club keys, and valid hex accent colors', () => {
  assert.ok(getIconicStadiumCount() >= 63, `Expected at least 63 iconic stadiums, got ${getIconicStadiumCount()}`);
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const hexRe = /^#[0-9A-Fa-f]{6}$/;

  for (const bp of ICONIC_CLUB_STADIUMS) {
    assert.ok(!seenIds.has(bp.id), `Duplicate stadium id: ${bp.id}`);
    seenIds.add(bp.id);
    assert.ok(bp.clubKeys.length > 0, `Missing clubKeys on ${bp.id}`);
    for (const k of bp.clubKeys) {
      assert.ok(!seenKeys.has(k), `Duplicate clubKey ${k} on ${bp.id}`);
      seenKeys.add(k);
    }
    assert.match(bp.accentPrimary, hexRe, `Invalid accentPrimary on ${bp.id}`);
    assert.match(bp.accentSecondary, hexRe, `Invalid accentSecondary on ${bp.id}`);
    assert.match(bp.nightGlowColor, hexRe, `Invalid nightGlowColor on ${bp.id}`);
  }
});

test('Zero false-positive alias collisions across all 1,200+ clubs in both base and real-name mod modes (e.g. CA Banfield never matches Anfield)', async () => {
  const { ALL_CLUBS } = await import('../data/clubsData');
  const { TEAMS } = await import('../mod-data/teams');
  const teamMap = new Map(TEAMS.map((t) => [t.id, t]));

  assert.equal(
    resolveIconicClubStadium({ id: 1918, country: 'ARG', name: 'CA Banfield', stadium: 34901, tier: 1 }),
    null
  );
  assert.equal(
    resolveIconicClubStadium({ name: 'CA Banfield', stadium: 34901, tier: 1 }),
    null
  );

  for (const club of ALL_CLUBS) {
    const key = `${club.country.toUpperCase()}:${club.id}`;
    const bpBase = resolveIconicClubStadium(club);
    if (bpBase) {
      assert.ok(
        bpBase.clubKeys.includes(key),
        `Unexpected base alias collision: ${key} (${club.name}) matched ${bpBase.id}`
      );
    }
    const mod = teamMap.get(club.id);
    if (mod) {
      const bpMod = resolveIconicClubStadium({ ...club, name: mod.name });
      assert.equal(
        bpBase?.id ?? null,
        bpMod?.id ?? null,
        `Base vs mod stadium mismatch for ${key}: base=${club.name}(${bpBase?.id}) vs mod=${mod.name}(${bpMod?.id})`
      );
      if (bpMod) {
        assert.ok(
          bpMod.clubKeys.includes(key),
          `Unexpected mod alias collision: ${key} (${mod.name}) matched ${bpMod.id}`
        );
      }
    }
  }
});
