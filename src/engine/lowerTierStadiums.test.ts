import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL_CLUBS } from '../data/clubsData';
import { getBaseModClubs } from './moddingEngine';
import {
  EXTENDED_CLUB_STADIUM_STYLES,
  resolveCuratedExtendedStadiumStyle,
} from './clubStadiumDesigns';
import {
  computeStadiumArchitecture,
  getEffectiveStadiumName,
  resolveClubStadiumStyle,
} from './liveSimVisualEngine';
import { ICONIC_CLUB_STADIUMS, resolveIconicClubStadium } from './iconicClubStadiums';
import {
  getCuratedRegionalRemodelOptions,
  resolveClubRegionalStadium,
} from './regionalStadiums';
import {
  CrowdSection,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  computeUltraSecurityDeployment,
  computeUltrasSectionTierScale,
  evaluateOrganicCurvaEnvelope,
  resolveClubCurvaScaleProfile,
} from './stadiumWebGLCrowd';

test('100% of Tier 2 and lower clubs in BOTH base database and Real-Name Mod have curated stadium architectures', () => {
  const validStyles = new Set(['english_box', 'continental_bowl', 'olympic_track', 'open_terrace']);

  const baseLower = ALL_CLUBS.filter((c) => c.tier >= 2);
  const modLower = getBaseModClubs().filter((c) => c.tier >= 2);

  assert.ok(baseLower.length >= 820, `Expected >= 820 base Tier 2+ clubs, got ${baseLower.length}`);
  assert.ok(modLower.length >= 960, `Expected >= 960 mod Tier 2+ clubs, got ${modLower.length}`);

  const missingBase: string[] = [];
  for (const club of baseLower) {
    const curated = resolveCuratedExtendedStadiumStyle(club);
    const iconic = resolveIconicClubStadium(club);
    if (!curated && !iconic) {
      missingBase.push(`${club.country}:${club.id} (${club.name}, T${club.tier})`);
    }
    const resolved = resolveClubStadiumStyle(club);
    assert.ok(validStyles.has(resolved), `Invalid style ${resolved} for ${club.country}:${club.id}`);
  }
  assert.deepEqual(missingBase, [], `Uncurated base Tier 2+ clubs found: ${missingBase.slice(0, 15).join(', ')}`);

  const missingMod: string[] = [];
  for (const club of modLower) {
    const curated = resolveCuratedExtendedStadiumStyle(club);
    const iconic = resolveIconicClubStadium(club);
    if (!curated && !iconic) {
      missingMod.push(`${club.country}:${club.id} (${club.name}, T${club.tier})`);
    }
    const resolved = resolveClubStadiumStyle(club);
    assert.ok(validStyles.has(resolved), `Invalid mod style ${resolved} for ${club.country}:${club.id}`);
  }
  assert.deepEqual(missingMod, [], `Uncurated mod Tier 2+ clubs found: ${missingMod.slice(0, 15).join(', ')}`);
});

test('Zero duplicate clubKeys or false-positive iconic alias collisions across all 1,300+ Real-Name Mod clubs', () => {
  const seenKeyToBlueprint = new Map<string, string>();
  for (const bp of ICONIC_CLUB_STADIUMS) {
    for (const key of bp.clubKeys) {
      assert.ok(
        !seenKeyToBlueprint.has(key),
        `Duplicate iconic clubKey ${key} in ${bp.id} and ${seenKeyToBlueprint.get(key)}`
      );
      seenKeyToBlueprint.set(key, bp.id);
    }
  }

  for (const club of getBaseModClubs()) {
    const key = `${club.country.toUpperCase()}:${club.id}`;
    const bp = resolveIconicClubStadium(club);
    if (bp) {
      assert.ok(
        bp.clubKeys.includes(key),
        `Unexpected mod alias collision: ${key} (${club.name}) matched ${bp.id}`
      );
      // Iconic baseStyle must stay consistent with EXTENDED_CLUB_STADIUM_STYLES when curated
      const extended = EXTENDED_CLUB_STADIUM_STYLES[key];
      if (extended) {
        assert.equal(
          extended,
          bp.baseStyle,
          `Style mismatch between iconic (${bp.id}:${bp.baseStyle}) and extended (${extended}) for ${key}`
        );
      }
    }
  }
});

test('Real-world Tier 2–11 landmark spot checks across England, Germany, Poland, Spain, Italy, France, Portugal, Turkey, Nordics, Korea, Japan, Americas', () => {
  const modByKey = new Map(getBaseModClubs().map((c) => [`${c.country}:${c.id}`, c]));

  // England T2-T6
  assert.equal(resolveIconicClubStadium(modByKey.get('ENG:772'))?.id, 'stadium_mk');
  assert.equal(resolveClubStadiumStyle(modByKey.get('ENG:772')), 'continental_bowl');
  assert.equal(resolveIconicClubStadium(modByKey.get('ENG:800'))?.id, 'gateshead_international_stadium');
  assert.equal(resolveClubStadiumStyle(modByKey.get('ENG:800')), 'olympic_track');
  assert.equal(resolveIconicClubStadium(modByKey.get('ENG:743'))?.id, 'fratton_park_portsmouth');
  assert.equal(resolveIconicClubStadium(modByKey.get('ENG:775'))?.id, 'valley_parade_bradford');
  assert.equal(resolveIconicClubStadium(modByKey.get('ENG:745'))?.id, 'racecourse_ground_wrexham');

  // Germany T3-T11
  assert.equal(resolveIconicClubStadium(modByKey.get('GER:41'))?.id, 'ostseestadion_rostock');
  assert.equal(resolveIconicClubStadium(modByKey.get('GER:45'))?.id, 'gruenwalder_stadion_1860');
  assert.equal(resolveIconicClubStadium(modByKey.get('GER:92'))?.id, 'schauinsland_reisen_arena_duisburg');
  assert.equal(resolveIconicClubStadium(modByKey.get('GER:76'))?.id, 'auestadion_kassel');
  assert.equal(resolveClubStadiumStyle(modByKey.get('GER:127')), 'olympic_track'); // SSV Reutlingen Kreuzeiche
  assert.equal(resolveClubStadiumStyle(modByKey.get('GER:183')), 'olympic_track'); // Stahl Brandenburg Quenz

  // Poland T2-T4
  assert.equal(resolveIconicClubStadium(modByKey.get('POL:1520'))?.id, 'polsat_plus_arena_gdansk');
  assert.equal(resolveIconicClubStadium(modByKey.get('POL:1519'))?.id, 'stadion_miejski_gdynia');
  assert.equal(resolveClubStadiumStyle(modByKey.get('POL:1538')), 'olympic_track'); // Hutnik Kraków Suche Stawy
  assert.equal(resolveIconicClubStadium(modByKey.get('POL:1555'))?.id, 'stadion_krzyszkowiaka_bydgoszcz');

  // Spain, Italy, France, Portugal, Turkey
  assert.equal(resolveIconicClubStadium(modByKey.get('ESP:524'))?.id, 'la_romareda_zaragoza');
  assert.equal(resolveIconicClubStadium(modByKey.get('ESP:521'))?.id, 'el_molinon_gijon');
  assert.equal(resolveIconicClubStadium(modByKey.get('ITA:925'))?.id, 'stadio_arechi_salernitana');
  assert.equal(resolveIconicClubStadium(modByKey.get('ITA:920'))?.id, 'stadio_penzo_venezia');
  assert.equal(resolveIconicClubStadium(modByKey.get('FRA:420'))?.id, 'stade_saint_symphorien_metz');
  assert.equal(resolveIconicClubStadium(modByKey.get('POR:289'))?.id, 'estadio_municipal_aveiro');
  assert.equal(resolveIconicClubStadium(modByKey.get('TUR:2437'))?.id, 'timsah_arena_bursaspor');

  // Nordics, Korea, Japan, Americas
  assert.equal(resolveIconicClubStadium(modByKey.get('SWE:2726'))?.id, 'gamla_ullevi_gothenburg');
  assert.equal(resolveIconicClubStadium(modByKey.get('NOR:2629'))?.id, 'bislett_stadion_oslo');
  assert.equal(resolveIconicClubStadium(modByKey.get('KOR:3724'))?.id, 'ansan_wa_stadium');
  assert.equal(resolveClubStadiumStyle(modByKey.get('KOR:3722')), 'english_box'); // Gimpo Solteo Football Field
  assert.equal(resolveIconicClubStadium(modByKey.get('JPN:2029'))?.id, 'resonac_dome_oita');
  assert.equal(resolveIconicClubStadium(modByKey.get('USA:1038'))?.id, 'lynn_family_stadium_louisville');

  // Non-iconic Italian Serie B pure football box resolves to continental/European medium box (NOT Victorian red brick)
  const spezia = modByKey.get('ITA:929')!;
  const speziaRegional = resolveClubRegionalStadium(spezia, spezia.stadium, null, resolveClubStadiumStyle(spezia));
  assert.equal(speziaRegional.baseStyle, 'english_box');
  assert.notEqual(speziaRegional.id, 'eu_victorian_brick_box');

  // Effective stadium display names resolve to authentic real-world Tier 2-6 landmarks
  assert.equal(getEffectiveStadiumName(modByKey.get('ENG:772'), null, true), 'Stadium MK');
  assert.equal(getEffectiveStadiumName(modByKey.get('ENG:800'), null, true), 'Gateshead International Stadium');
  assert.equal(getEffectiveStadiumName(modByKey.get('ENG:775'), null, true), 'Valley Parade');
  assert.equal(getEffectiveStadiumName(modByKey.get('POL:1520'), null, true), 'Polsat Plus Arena Gdańsk');
  assert.equal(getEffectiveStadiumName(modByKey.get('TUR:2437'), null, true), 'Timsah Arena');
});

test('Unterhaching, Duisburg, and all non-iconic rectangular German clubs strictly render rectangular (non-oval) 3D stadiums', () => {
  const modByKey = new Map(getBaseModClubs().map((c) => [`${c.country}:${c.id}`, c]));

  const unterhaching = modByKey.get('GER:56')!;
  const duisburg = modByKey.get('GER:92')!;

  const hachingIconic = resolveIconicClubStadium(unterhaching);
  assert.equal(hachingIconic?.id, 'sportpark_unterhaching');
  assert.equal(hachingIconic?.baseStyle, 'english_box');
  assert.equal(hachingIconic?.filledCorners, false);
  assert.equal(getEffectiveStadiumName(unterhaching, null, true), 'Alpenbauer Sportpark');

  const duisburgIconic = resolveIconicClubStadium(duisburg);
  assert.equal(duisburgIconic?.id, 'schauinsland_reisen_arena_duisburg');
  assert.equal(duisburgIconic?.baseStyle, 'english_box');
  assert.equal(duisburgIconic?.filledCorners, true);
  assert.equal(getEffectiveStadiumName(duisburg, null, true), 'Schauinsland-Reisen-Arena');

  // Verify full geometry pipeline produces strictly non-oval rectangular bowls for iconic AND non-iconic German football grounds
  const rectangularGermanKeys = [
    'GER:56', // SpVgg Unterhaching (Alpenbauer Sportpark)
    'GER:92', // MSV Duisburg (Schauinsland-Reisen-Arena)
    'GER:9',  // 1. FC Heidenheim (Voith-Arena — non-iconic)
    'GER:20', // SV Darmstadt 98 (Böllenfalltor — non-iconic)
    'GER:29', // SV Elversberg (Waldstadion Kaiserlinde — non-iconic)
    'GER:49', // SV Sandhausen (Hardtwaldstadion — non-iconic)
    'GER:52', // SV Waldhof Mannheim (Carl-Benz-Stadion — non-iconic)
    'GER:53', // SC Verl (Sportclub Arena — non-iconic)
    'GER:35', // SC Preußen Münster (Preußenstadion — non-iconic)
    'GER:50', // FC Erzgebirge Aue (Erzgebirgsstadion — non-iconic)
  ];

  for (const key of rectangularGermanKeys) {
    const club = modByKey.get(key)!;
    const style = resolveClubStadiumStyle(club);
    assert.equal(style, 'english_box', `${key} (${club.name}) must resolve to english_box, got ${style}`);

    const regional = resolveClubRegionalStadium(club, club.stadium, null, style);
    assert.equal(
      regional.baseStyle,
      'english_box',
      `${key} (${club.name}) regional archetype ${regional.id} must stay english_box (not oval ${regional.baseStyle})`
    );

    const iconic = resolveIconicClubStadium(club);
    const arch = computeStadiumArchitecture(club.stadium, style, {
      filledCorners: iconic?.filledCorners,
    });
    const dims = computeStadiumDimensions3D(arch, false);
    assert.equal(arch.hasRunningTrack, false, `${key} must not have running track`);
    assert.equal(arch.isRoundedBowl, false, `${key} must not be a rounded bowl`);
    assert.equal(dims.isOvalTrackBowl, false, `${key} must not render as an oval track bowl`);
    assert.equal(dims.isSmallOvalVenue, false, `${key} must not render as a small oval venue`);
    assert.equal(dims.isRoundedBowl, false, `${key} 3D dimensions must be strictly rectangular`);

    // Venue Studio default remodel list excludes this rectangular default rather than an oval default
    const remodelOpts = getCuratedRegionalRemodelOptions(club, club.stadium, null, style);
    assert.ok(
      !remodelOpts.some((opt) => opt.id === regional.id),
      `${key} remodel options should exclude active rectangular default ${regional.id}`
    );
  }

  // Guard against regression in StadiumBowl3D.tsx: must never fall back to homeRegionalStadium.baseStyle
  const bowlSrc = fs.readFileSync('src/components/StadiumBowl3D.tsx', 'utf-8');
  assert.ok(
    !bowlSrc.includes('return homeRegionalStadium.baseStyle;'),
    'StadiumBowl3D must not let regional fallback override curated club stadium style'
  );
  assert.ok(
    !bowlSrc.includes('return displayRegionalStadium.baseStyle;'),
    'StadiumBowl3D away venue must not let regional fallback override curated club stadium style'
  );
});

test('Small-population, village, suburb, and reserve clubs render compact curvas compared to big-city clubs in the same tier', () => {
  const modByKey = new Map(getBaseModClubs().map((c) => [`${c.country}:${c.id}`, c]));

  const unterhaching = modByKey.get('GER:56')!; // T4 Munich suburb (pop. ~25k)
  const duisburg = modByKey.get('GER:92')!;     // T4 Ruhr city club (pop. ~500k)
  const munich1860 = modByKey.get('GER:45')!;   // T4 historic Munich club
  const hoffenheim = modByKey.get('GER:8')!;    // T1 village club (pop. 3.3k)
  const dortmund = modByKey.get('GER:3')!;      // T1 Gelbe Wand
  const elversberg = modByKey.get('GER:29')!;   // T2 village club (pop. 13k)
  const dresden = modByKey.get('GER:43')!;      // T2 Dynamo Dresden
  const bvbII = modByKey.get('GER:37')!;        // T3 Reserve side
  const nieciecza = modByKey.get('POL:1523')!;  // T2 village of 750

  assert.equal(resolveClubCurvaScaleProfile(unterhaching).category, 'micro');
  assert.equal(resolveClubCurvaScaleProfile(hoffenheim).category, 'micro');
  assert.equal(resolveClubCurvaScaleProfile(elversberg).category, 'micro');
  assert.equal(resolveClubCurvaScaleProfile(nieciecza).category, 'micro');
  assert.equal(resolveClubCurvaScaleProfile(bvbII).category, 'reserve');
  assert.equal(resolveClubCurvaScaleProfile(duisburg).category, 'standard');
  assert.equal(resolveClubCurvaScaleProfile(munich1860).category, 'standard');
  assert.equal(resolveClubCurvaScaleProfile(dortmund).category, 'standard');

  // Same-tier comparison: Unterhaching vs Duisburg / 1860 München (all T4)
  const hachingCurva = computeUltrasSectionTierScale(unterhaching.tier, false, 'balanced', unterhaching);
  const duisburgCurva = computeUltrasSectionTierScale(duisburg.tier, false, 'balanced', duisburg);
  assert.ok(
    hachingCurva.spanFrac <= duisburgCurva.spanFrac * 0.45,
    `Unterhaching spanFrac (${hachingCurva.spanFrac}) should be dramatically smaller than Duisburg (${duisburgCurva.spanFrac})`
  );
  assert.ok(
    hachingCurva.depthFrac < duisburgCurva.depthFrac * 0.65,
    `Unterhaching depthFrac (${hachingCurva.depthFrac}) should be shallower than Duisburg (${duisburgCurva.depthFrac})`
  );
  assert.ok(hachingCurva.maxHomeFlags < duisburgCurva.maxHomeFlags);
  assert.equal(hachingCurva.hasDualDrums, false);
  assert.equal(duisburgCurva.hasDualDrums, true);

  // Verify actual 3D HomeCurva seat counts generated by buildStadiumSeatLayout reflect the compact curva
  const sharedArch = computeStadiumArchitecture(15053, 'english_box', { filledCorners: false });
  const sharedDims = computeStadiumDimensions3D(sharedArch, false);
  const hachingLayout = buildStadiumSeatLayout(sharedDims, 4, false, 'balanced', unterhaching);
  const bigCityLayout = buildStadiumSeatLayout(sharedDims, 4, false, 'balanced', munich1860);

  let hachingCurvaSeats = 0;
  for (let i = 0; i < hachingLayout.count; i++) {
    if (hachingLayout.section[i] === CrowdSection.HomeCurva) hachingCurvaSeats++;
  }
  let bigCityCurvaSeats = 0;
  for (let i = 0; i < bigCityLayout.count; i++) {
    if (bigCityLayout.section[i] === CrowdSection.HomeCurva) bigCityCurvaSeats++;
  }
  assert.ok(hachingCurvaSeats > 0, 'Unterhaching should still retain a compact active curva pocket');
  assert.ok(
    hachingCurvaSeats < bigCityCurvaSeats * 0.35,
    `Unterhaching HomeCurva seats (${hachingCurvaSeats}) should be < 35% of 1860 München (${bigCityCurvaSeats}) in identical 15k bowl`
  );

  // Same-tier Tier 1 & Tier 2 checks (Hoffenheim vs Dortmund; Elversberg vs Dresden)
  const hoffCurva = computeUltrasSectionTierScale(hoffenheim.tier, false, 'balanced', hoffenheim);
  const bvbCurva = computeUltrasSectionTierScale(dortmund.tier, false, 'balanced', dortmund);
  assert.ok(hoffCurva.spanFrac < bvbCurva.spanFrac * 0.45);

  const elvCurva = computeUltrasSectionTierScale(elversberg.tier, false, 'balanced', elversberg);
  const sgdCurva = computeUltrasSectionTierScale(dresden.tier, false, 'balanced', dresden);
  assert.ok(elvCurva.spanFrac < sgdCurva.spanFrac * 0.45);

  // Reserve team always has a tiny pocket
  const bvbIICurva = computeUltrasSectionTierScale(bvbII.tier, false, 'balanced', bvbII);
  assert.ok(bvbIICurva.spanFrac <= 0.28);
  assert.equal(bvbIICurva.maxBackFlags, 0);

  // Road-to-Glory growth: expanding Unterhaching from 15k -> 50k organically grows its curva
  const hachingExpanded = computeUltrasSectionTierScale(1, false, 'balanced', {
    ...unterhaching,
    tier: 1,
    effectiveCapacity: 50000,
  });
  assert.ok(
    hachingExpanded.spanFrac > hachingCurva.spanFrac * 2,
    `Expanding Unterhaching to 50k in Tier 1 (${hachingExpanded.spanFrac}) should grow its curva well above starting T4 (${hachingCurva.spanFrac})`
  );

  // Small-town curva also trims home-end security stewards proportionally
  const hachingSec = computeUltraSecurityDeployment({
    tier: 4,
    capacity: 15053,
    stadiumPolicy: 'balanced',
    homeCurvaScaleMult: resolveClubCurvaScaleProfile(unterhaching).spanMult,
  });
  const standardSec = computeUltraSecurityDeployment({
    tier: 4,
    capacity: 15053,
    stadiumPolicy: 'balanced',
  });
  assert.ok(hachingSec.homeCount < standardSec.homeCount);

  // Base vs Real-Name Mod parity: identical curves for shared IDs AND swapped Spanish IDs handled safely
  const baseByKey = new Map(ALL_CLUBS.map((c) => [`${c.country}:${c.id}`, c]));
  assert.equal(resolveClubCurvaScaleProfile(baseByKey.get('GER:56')).category, 'micro');   // Vorstadt Unterhaching
  assert.equal(resolveClubCurvaScaleProfile(baseByKey.get('GER:92')).category, 'standard'); // Zebra Duisburg
  assert.equal(resolveClubCurvaScaleProfile(baseByKey.get('ESP:525')).category, 'micro');  // Base Eibar
  assert.equal(resolveClubCurvaScaleProfile(modByKey.get('ESP:530')).category, 'micro');   // Mod SD Eibar
  assert.equal(resolveClubCurvaScaleProfile(modByKey.get('ESP:525')).category, 'standard'); // Mod Real Oviedo (NOT shrunk)
  assert.equal(resolveClubCurvaScaleProfile(baseByKey.get('ESP:530')).category, 'standard'); // Base Levante (NOT shrunk)
  assert.equal(resolveClubCurvaScaleProfile(baseByKey.get('ESP:553')).category, 'micro');  // Base Andorra la Vella
  assert.equal(resolveClubCurvaScaleProfile(modByKey.get('ESP:540')).category, 'micro');   // Mod FC Andorra
});

test('Compact curvas spread organically in a front-wider dome with feathered skirt and halo spillover instead of a rigid rectangle', () => {
  const modByKey = new Map(getBaseModClubs().map((c) => [`${c.country}:${c.id}`, c]));
  const unterhaching = modByKey.get('GER:56')!;
  const hachingScale = computeUltrasSectionTierScale(unterhaching.tier, false, 'balanced', unterhaching);

  // 1) Pure envelope shape check: lower front rows spread strictly wider than upper rows (tapered dome, not vertical walls)
  const measureMaxActiveLat = (rowFrac: number) => {
    let maxLat = 0;
    for (let lat = 0; lat <= 1.0; lat += 0.01) {
      const sample = evaluateOrganicCurvaEnvelope(lat, rowFrac, hachingScale.spanFrac, hachingScale.depthFrac, 0.5);
      if (sample.isCurvaSeat) maxLat = lat;
    }
    return maxLat;
  };
  const frontWidth = measureMaxActiveLat(0.04);
  const midWidth = measureMaxActiveLat(hachingScale.depthFrac * 0.55);
  const topWidth = measureMaxActiveLat(hachingScale.depthFrac * 0.92);
  assert.ok(
    frontWidth > midWidth && midWidth > topWidth && topWidth > 0,
    `Expected organic front-wider dome taper: front=${frontWidth.toFixed(2)} > mid=${midWidth.toFixed(2)} > top=${topWidth.toFixed(2)}`
  );

  // 2) Scarf density and halo spillover fade smoothly from core -> skirt -> adjacent CornerHome halo
  const core = evaluateOrganicCurvaEnvelope(0.02, 0.05, hachingScale.spanFrac, hachingScale.depthFrac, 0.5);
  const skirt = evaluateOrganicCurvaEnvelope(frontWidth * 0.9, 0.10, hachingScale.spanFrac, hachingScale.depthFrac, 0.5);
  const halo = evaluateOrganicCurvaEnvelope(frontWidth + 0.08, 0.08, hachingScale.spanFrac, hachingScale.depthFrac, 0.5);
  assert.equal(core.allowStandingMidRow, true);
  assert.equal(skirt.allowStandingMidRow, false);
  assert.ok(core.scarfProb > skirt.scarfProb && skirt.scarfProb > halo.scarfProb);
  assert.equal(halo.isCurvaSeat, false);
  assert.ok(halo.haloBoost > 0.05, `Expected positive CornerHome halo boost beside curva, got ${halo.haloBoost}`);

  // 3) Full-stand Tier 1 curvas stay in untouched full-stand wall mode
  const fullTier1 = evaluateOrganicCurvaEnvelope(0.95, 0.95, 1.0, 1.0, 0.5);
  assert.equal(fullTier1.isFullStand, true);
  assert.equal(fullTier1.isCurvaSeat, true);
  assert.equal(fullTier1.allowStandingMidRow, true);

  // 4) Actual 3D seat layout for Unterhaching tapers laterally from front rows to upper curva rows
  //    AND feathers standing terrace density smoothly at mid-attendance (58%) instead of packing 100% solid to a brick edge
  const arch = computeStadiumArchitecture(15053, 'english_box', { filledCorners: false });
  const dims = computeStadiumDimensions3D(arch, false);
  const layout = buildStadiumSeatLayout(dims, 4, false, 'balanced', unterhaching);

  let frontMaxAbsZ = 0;
  let upperMaxAbsZ = 0;
  let coreStandingTotal = 0;
  let coreStandingFilled58 = 0;
  let outerStandingTotal = 0;
  let outerStandingFilled58 = 0;

  for (let i = 0; i < layout.count; i++) {
    if (layout.section[i] !== CrowdSection.HomeCurva) continue;
    const absZ = Math.abs(layout.z[i]);
    if (layout.rowFrac[i] < 0.14) frontMaxAbsZ = Math.max(frontMaxAbsZ, absZ);
    if (layout.rowFrac[i] > 0.28) upperMaxAbsZ = Math.max(upperMaxAbsZ, absZ);
  }
  assert.ok(
    frontMaxAbsZ > upperMaxAbsZ * 1.15,
    `Unterhaching 3D front curva width (${frontMaxAbsZ.toFixed(2)}m) should taper smoothly vs upper rows (${upperMaxAbsZ.toFixed(2)}m)`
  );

  const st = layout.standingExtra;
  for (let i = 0; i < st.count; i++) {
    const absZ = Math.abs(st.z[i]);
    const rf = st.rowFrac[i];
    const isCore = absZ < frontMaxAbsZ * 0.45 && rf < 0.18;
    const isOuter = absZ > frontMaxAbsZ * 0.68 || rf > 0.30;
    const filledAt58 = st.fillThreshold[i] <= 0.58;
    if (isCore) {
      coreStandingTotal++;
      if (filledAt58) coreStandingFilled58++;
    } else if (isOuter) {
      outerStandingTotal++;
      if (filledAt58) outerStandingFilled58++;
    }
  }
  assert.ok(coreStandingTotal > 10 && outerStandingTotal > 10, 'Expected standing supporters in both core and feathered outer skirt');
  const coreRate = coreStandingFilled58 / coreStandingTotal;
  const outerRate = outerStandingFilled58 / outerStandingTotal;
  assert.ok(
    coreRate > outerRate + 0.18,
    `Expected feathered standing falloff at 58% attendance: core=${(coreRate * 100).toFixed(1)}% vs outer=${(outerRate * 100).toFixed(1)}%`
  );
});


