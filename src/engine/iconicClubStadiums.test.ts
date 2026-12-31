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
    resolveIconicClubStadium({ id: 514, country: 'ESP', name: 'Barcelona Azul y Blanco', stadium: 40000, tier: 1 })?.id,
    'rcde_stadium_espanyol'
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
  // Birmingham City now resolves to its own St Andrew's blueprint (never Aston Villa's Villa Park)
  assert.equal(
    resolveIconicClubStadium({ id: 737, country: 'ENG', name: 'Birmingham City', stadium: 29409, tier: 2 })?.id,
    'st_andrews_birmingham'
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

test('All iconic stadium blueprints have unique IDs, unique club keys, valid hex accent colors, and broad global coverage', () => {
  assert.ok(getIconicStadiumCount() >= 190, `Expected at least 190 iconic stadiums, got ${getIconicStadiumCount()}`);
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const countries = new Set<string>();
  const hexRe = /^#[0-9A-Fa-f]{6}$/;

  for (const bp of ICONIC_CLUB_STADIUMS) {
    assert.ok(!seenIds.has(bp.id), `Duplicate stadium id: ${bp.id}`);
    seenIds.add(bp.id);
    countries.add(bp.country);
    assert.ok(bp.clubKeys.length > 0, `Missing clubKeys on ${bp.id}`);
    for (const k of bp.clubKeys) {
      assert.ok(!seenKeys.has(k), `Duplicate clubKey ${k} on ${bp.id}`);
      seenKeys.add(k);
    }
    assert.match(bp.accentPrimary, hexRe, `Invalid accentPrimary on ${bp.id}`);
    assert.match(bp.accentSecondary, hexRe, `Invalid accentSecondary on ${bp.id}`);
    assert.match(bp.nightGlowColor, hexRe, `Invalid nightGlowColor on ${bp.id}`);
  }
  assert.ok(countries.size >= 18, `Expected real-life stadium coverage across >= 18 countries, got ${countries.size}`);
});

test('Americas realism: Palcos 3-sided cliff is exclusive to Boca, South America uses VIP balconies, US/CAN stay modern with rare US baseball conversion', async () => {
  const { AMERICAS_STADIUM_CATALOG, resolveClubRegionalStadium } = await import('./regionalStadiums');

  // Zero generic Americas regional archetypes use Boca's 3-sided cliff wall
  for (const arch of AMERICAS_STADIUM_CATALOG) {
    assert.notEqual(
      arch.asymmetricForegroundPalcos,
      true,
      `Generic Americas archetype ${arch.id} must not overuse Boca Juniors asymmetricForegroundPalcos`
    );
  }

  // Only Boca Juniors uses asymmetricForegroundPalcos among iconic blueprints
  const palcosIconics = ICONIC_CLUB_STADIUMS.filter((bp) => bp.asymmetricForegroundPalcos);
  assert.deepEqual(
    palcosIconics.map((bp) => bp.id),
    ['la_bombonera']
  );

  // Non-Boca South American clubs get authentic 4-stand VIP lounges & balconies
  const racing = resolveIconicClubStadium({ id: 1903, country: 'ARG', name: 'Avellaneda Celeste', stadium: 61000, tier: 1 });
  assert.equal(racing?.id, 'el_cilindro_racing');
  assert.equal(racing?.southAmericanVipBalconies, true);
  assert.notEqual(racing?.asymmetricForegroundPalcos, true);

  const palmeiras = resolveIconicClubStadium({ id: 1401, country: 'BRA', name: 'Verdão São Paulo', stadium: 43713, tier: 1 });
  assert.equal(palmeiras?.id, 'allianz_parque');
  assert.equal(palmeiras?.southAmericanVipBalconies, true);

  // NYCFC resolves to authentic rare US baseball-stadium conversion (Yankee Stadium)
  const nycfc = resolveIconicClubStadium({ id: 1011, country: 'USA', name: 'New York Sky Blue', stadium: 30321, tier: 1 });
  assert.equal(nycfc?.id, 'yankee_stadium_nycfc');
  assert.equal(nycfc?.isBaseballConversion, true);

  // Modern US & Canadian MLS clubs stay modern (not baseball conversions or South American palcos)
  const atlanta = resolveIconicClubStadium({ id: 1001, country: 'USA', name: 'Atlanta Red', stadium: 42500, tier: 1 });
  assert.equal(atlanta?.id, 'mercedes_benz_stadium');
  assert.notEqual(atlanta?.isBaseballConversion, true);

  // Non-iconic Canadian & South American clubs NEVER get US baseball conversions
  for (let i = 0; i < 40; i++) {
    const canBp = resolveClubRegionalStadium({ id: 9000 + i, name: `Canada FC ${i}`, country: 'CAN', stadium: 30000 }, 30000, null, 'english_box');
    assert.notEqual(canBp.isBaseballConversion, true);
    assert.notEqual(canBp.southAmericanVipBalconies, true);

    const argBp = resolveClubRegionalStadium({ id: 9100 + i, name: `Argentina CA ${i}`, country: 'ARG', stadium: 32000 }, 32000, null, 'english_box');
    assert.notEqual(argBp.isBaseballConversion, true);
    assert.notEqual(argBp.asymmetricForegroundPalcos, true);
    assert.equal(argBp.southAmericanVipBalconies, true);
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

test('getEffectiveStadiumName has zero rival, cross-country, or lower-tier substring collisions across all clubs', async () => {
  const { ALL_CLUBS } = await import('../data/clubsData');
  const { TEAMS } = await import('../mod-data/teams');
  const { getEffectiveStadiumName } = await import('./liveSimVisualEngine');
  const teamMap = new Map(TEAMS.map((t) => [t.id, t]));

  const byId = (id: number) => ALL_CLUBS.find((c) => c.id === id)!;
  const withMod = (id: number) => {
    const base = byId(id);
    const mod = teamMap.get(id);
    return mod ? { ...base, name: mod.name } : base;
  };

  // Arch-rival & real-life ground accuracy (with Real-Name Mod active)
  assert.equal(getEffectiveStadiumName(byId(714), null, true), 'Goodison Park'); // Liverpool Blue (Everton)
  assert.equal(getEffectiveStadiumName(withMod(714), null, true), 'Goodison Park'); // Everton FC
  assert.equal(getEffectiveStadiumName(byId(703), null, true), 'Anfield'); // Liverpool Red
  assert.equal(getEffectiveStadiumName(byId(507), null, true), 'Benito Villamarín'); // Sevilla Verde (Real Betis)
  assert.equal(getEffectiveStadiumName(byId(508), null, true), 'Ramón Sánchez-Pizjuán'); // Sevilla Rojo
  // Mod-OFF genericizes landmark names cleanly
  assert.equal(getEffectiveStadiumName(byId(714), null, false), 'Liverpool Blue Arena');

  // Cross-country & substring collision immunity
  assert.notEqual(getEffectiveStadiumName(byId(1036)), 'Stadio Diego Armando Maradona'); // Indianapolis Blue
  assert.notEqual(getEffectiveStadiumName(byId(1072)), 'Stadio Diego Armando Maradona'); // Annapolis Blue
  assert.notEqual(getEffectiveStadiumName(withMod(1072)), 'Stadio Diego Armando Maradona'); // Annapolis Blues FC
  assert.notEqual(getEffectiveStadiumName(withMod(740)), 'Ibrox Stadium'); // Queens Park Rangers
  assert.notEqual(getEffectiveStadiumName(withMod(1083)), 'Ibrox Stadium'); // Little Rock Rangers
  assert.notEqual(getEffectiveStadiumName(withMod(1225)), 'Ibrox Stadium'); // Cove Rangers FC
  assert.notEqual(getEffectiveStadiumName(withMod(824)), 'Celtic Park'); // Farsley Celtic
  assert.notEqual(getEffectiveStadiumName(byId(817)), 'Old Trafford'); // Manchester United Red (Tier 7)
  assert.notEqual(getEffectiveStadiumName(byId(1810)), "St James' Park"); // Newcastle Hunter (AUS)
  assert.notEqual(getEffectiveStadiumName(withMod(1810)), "St James' Park"); // Newcastle Jets FC (AUS)
  assert.notEqual(getEffectiveStadiumName(byId(166)), 'Westfalenstadion'); // Dortmund West 08 (Tier 9)
  assert.notEqual(getEffectiveStadiumName(withMod(166)), 'Westfalenstadion'); // ASC 09 Dortmund (Tier 9)
  assert.notEqual(getEffectiveStadiumName(withMod(126)), 'Olympiastadion Berlin'); // CFC Hertha 06 (Tier 11)
  assert.notEqual(getEffectiveStadiumName(byId(453)), 'Stade Vélodrome'); // Marseille Nord (Tier 3)
  assert.notEqual(getEffectiveStadiumName(withMod(278)), 'Estádio da Luz'); // C.D. Arronches e Benfica (Tier 6)
  assert.notEqual(getEffectiveStadiumName(withMod(279)), 'Estádio da Luz'); // Sport Abrantes e Benfica (Tier 6)

  // Genuine clubs still keep their real-life stadiums when Real-Name Mod is active
  assert.equal(getEffectiveStadiumName(withMod(1201), null, true), 'Celtic Park');
  assert.equal(getEffectiveStadiumName(withMod(1202), null, true), 'Ibrox Stadium');
  assert.equal(getEffectiveStadiumName(byId(183), null, true), 'Stadion am Quenz');
  assert.equal(getEffectiveStadiumName(withMod(183), null, true), 'Stadion am Quenz');
  assert.equal(getEffectiveStadiumName(withMod(236), null, true), 'Estádio do Restelo');
  assert.equal(getEffectiveStadiumName(withMod(857), null, true), 'Estadio Gonzalo Pozo Ripalda');
});

test('Iconic derbies and club contexts never misassign arch-rival identities (e.g. Liverpool Blue, Sevilla Verde)', async () => {
  const { ALL_CLUBS } = await import('../data/clubsData');
  const { findIconicDerbyMatch } = await import('./rivalryEngine');
  const { getClubHistoricContext } = await import('../data/gameConstants');

  const byId = (id: number) => ALL_CLUBS.find((c) => c.id === id)!;
  const everton = byId(714); // Liverpool Blue
  const liverpool = byId(703); // Liverpool Red
  const betis = byId(507); // Sevilla Verde
  const sevilla = byId(508); // Sevilla Rojo

  const evertonDerby = findIconicDerbyMatch(everton, ALL_CLUBS);
  assert.equal(evertonDerby?.derbyName, 'Merseyside Derby');
  assert.equal(evertonDerby?.rival.id, liverpool.id);

  const betisDerby = findIconicDerbyMatch(betis, ALL_CLUBS);
  assert.equal(betisDerby?.derbyName, 'El Gran Derbi');
  assert.equal(betisDerby?.rival.id, sevilla.id);

  const evertonBioBase = getClubHistoricContext(everton.name, everton.tier, false, everton.country);
  assert.ok(evertonBioBase.includes('Merseyside'));
  assert.ok(!evertonBioBase.includes('Anfield'));

  const evertonBioMod = getClubHistoricContext('Everton', everton.tier, false, everton.country);
  assert.ok(evertonBioMod.includes('Goodison Park'));
  assert.ok(!evertonBioMod.includes('Anfield'));

  const liverpoolBioBase = getClubHistoricContext(liverpool.name, liverpool.tier, false, liverpool.country);
  assert.ok(liverpoolBioBase.includes('Merseyside'));
  assert.ok(!liverpoolBioBase.includes('Anfield'));

  const liverpoolBioMod = getClubHistoricContext('Liverpool FC', liverpool.tier, false, liverpool.country);
  assert.ok(liverpoolBioMod.includes('Anfield'));
});

test('getClubHistoricContext, findIconicDerbyMatch, isTopOvrClub, and getClubCampusColors have zero cross-club substring collisions across all clubs', async () => {
  const { ALL_CLUBS } = await import('../data/clubsData');
  const { TEAMS } = await import('../mod-data/teams');
  const { getClubHistoricContext } = await import('../data/gameConstants');
  const { findIconicDerbyMatch } = await import('./rivalryEngine');
  const { isTopOvrClub } = await import('./clubProgressionEngine');
  const { getClubCampusColors } = await import('./liveSimVisualEngine');

  const teamMap = new Map(TEAMS.map((t) => [t.id, t]));
  const modClubs = ALL_CLUBS.map((c) => {
    const m = teamMap.get(c.id);
    return m ? { ...c, name: m.name } : c;
  });
  const byId = (clubs: typeof ALL_CLUBS, id: number) => clubs.find((c) => c.id === id)!;

  // 1. Historic bios: St. Pauli != HSV, Ulm/Bocholt != Preussen Muenster, FSV Frankfurt != Eintracht,
  // Stuttgarter Kickers != VfB, ASC 09 Dortmund != BVB, SW Essen != RWE, Arminia Magdeburg != 1. FC Magdeburg
  assert.ok(!getClubHistoricContext('Kiez Hamburg St. Pauli', 1, false, 'GER').includes('Volksparkstadion'));
  assert.ok(!getClubHistoricContext('FC St. Pauli', 1, false, 'GER').includes('Volksparkstadion'));
  assert.ok(!getClubHistoricContext('Münsterstadt Ulm', 3, false, 'GER').includes('Preußen'));
  assert.ok(!getClubHistoricContext('Münsterland Bocholt', 4, false, 'GER').includes('Preußen'));
  assert.ok(!getClubHistoricContext('FSV Frankfurt', 4, false, 'GER').includes('Waldstadion'));
  assert.ok(!getClubHistoricContext('Stuttgarter Kickers', 4, false, 'GER').includes('Cannstatt'));
  assert.ok(!getClubHistoricContext('ASC 09 Dortmund', 9, false, 'GER').includes('Yellow Wall'));
  assert.ok(!getClubHistoricContext('ETB Schwarz-Weiß Essen', 5, false, 'GER').includes('Hafenstraße'));
  assert.ok(!getClubHistoricContext('Arminia Magdeburg', 11, false, 'GER').includes('1974'));
  assert.ok(!getClubHistoricContext('FC Bayern München II', 4, false, 'GER').includes('record champions'));

  // 2. Iconic derbies: zero false-positive amateur, cross-city, or reserve matches
  assert.equal(findIconicDerbyMatch(byId(modClubs, 418), modClubs)?.derbyName, 'Derby de Paris'); // Paris FC -> Derby de Paris (not Le Classique)
  assert.equal(findIconicDerbyMatch(byId(modClubs, 1225), modClubs), null); // Cove Rangers != Old Firm
  assert.equal(findIconicDerbyMatch(byId(modClubs, 1516), modClubs)?.derbyName, 'Derby Poznania'); // Warta Poznan -> Derby Poznania (not Derby Polski)
  assert.equal(findIconicDerbyMatch(byId(modClubs, 1928), modClubs), null); // Independiente Rivadavia != Avellaneda
  assert.equal(findIconicDerbyMatch(byId(modClubs, 278), modClubs), null); // Arronches e Benfica != O Classico
  assert.equal(findIconicDerbyMatch(byId(modClubs, 279), modClubs), null); // Abrantes e Benfica != O Classico
  assert.equal(findIconicDerbyMatch(byId(modClubs, 777), modClubs), null); // Forest Green Rovers != East Midlands
  assert.equal(findIconicDerbyMatch(byId(modClubs, 166), modClubs), null); // ASC 09 Dortmund != Der Klassiker
  assert.equal(findIconicDerbyMatch(byId(modClubs, 126), modClubs), null); // CFC Hertha 06 != Berliner Stadtderby
  assert.equal(findIconicDerbyMatch(byId(modClubs, 1070), modClubs), null); // Ballard FC != Cascadia Cup
  assert.equal(findIconicDerbyMatch(byId(modClubs, 115), modClubs), null); // Bayern II reserve -> null

  // Genuine base-mode derbies resolve cleanly
  assert.equal(findIconicDerbyMatch(byId(ALL_CLUBS, 1201), ALL_CLUBS)?.derbyName, 'Old Firm');
  assert.equal(findIconicDerbyMatch(byId(ALL_CLUBS, 1901), ALL_CLUBS)?.derbyName, 'Superclásico');
  assert.equal(findIconicDerbyMatch(byId(ALL_CLUBS, 501), ALL_CLUBS)?.derbyName, 'El Clásico');
  assert.equal(findIconicDerbyMatch(byId(ALL_CLUBS, 902), ALL_CLUBS)?.derbyName, 'Derby della Madonnina');
  assert.equal(findIconicDerbyMatch(byId(ALL_CLUBS, 203), ALL_CLUBS)?.derbyName, 'O Clássico');

  // 3. Top OVR heavyweight classification: exact BASE vs MOD parity and zero rival/overseas false positives
  const baseTopIds = ALL_CLUBS.filter((c) => isTopOvrClub({ ...c, baseOvr: 75 })).map((c) => c.id).sort((a, b) => a - b);
  const modTopIds = modClubs.filter((c) => isTopOvrClub({ ...c, baseOvr: 75 })).map((c) => c.id).sort((a, b) => a - b);
  assert.deepEqual(baseTopIds, modTopIds);
  assert.equal(isTopOvrClub({ ...byId(ALL_CLUBS, 714), baseOvr: 75 }), false); // Liverpool Blue
  assert.equal(isTopOvrClub({ ...byId(modClubs, 418), baseOvr: 75 }), false); // Paris FC
  assert.equal(isTopOvrClub({ ...byId(ALL_CLUBS, 514), baseOvr: 75 }), false); // Espanyol
  assert.equal(isTopOvrClub({ ...byId(modClubs, 1007), baseOvr: 75 }), false); // Inter Miami

  // 4. Campus colors: Inter Miami & Espanyol do not inherit Inter Milan / FC Barcelona accents
  assert.notEqual(getClubCampusColors(byId(modClubs, 1007)).secondary, '#0F172A');
  assert.notEqual(getClubCampusColors(byId(ALL_CLUBS, 514)).secondary, '#A50044');
});



