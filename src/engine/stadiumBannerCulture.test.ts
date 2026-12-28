import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePerimeterBannerLayout,
  getCountryBannerCultureProfile,
} from './stadiumBannerCulture';
import { TEAMS } from '../mod-data/teams';
import { getEffectiveStadiumName } from './liveSimVisualEngine';
import { resolveIconicClubStadium } from './iconicClubStadiums';
import { findIconicDerbyMatch } from './rivalryEngine';
import type { Club } from '../types';

test('banner culture wraps nearly the entire stadium in terrace countries and restricts corporate markets', () => {
  const gerFull = computePerimeterBannerLayout({
    country: 'GER',
    tier: 1,
    capacity: 60000,
    fillRatio: 0.96,
    curvaCategory: 'standard',
    stadiumPolicy: 'ultras',
    hasUpperRing: true,
    isDerby: true,
    seed: 'dortmund',
  });
  assert.equal(gerFull.profile.mode, 'full_wrap');
  assert.ok(gerFull.coverageFrac >= 0.9, `GER full derby coverage should be >= 0.9, got ${gerFull.coverageFrac}`);
  assert.ok(gerFull.counts.northSide >= 8, `GER north side should wrap banners (got ${gerFull.counts.northSide})`);
  assert.ok(gerFull.counts.southSide >= 9, `GER south side should wrap banners (got ${gerFull.counts.southSide})`);
  assert.ok(gerFull.counts.upperTier >= 12, `GER multi-tier upper fascia should carry banners (got ${gerFull.counts.upperTier})`);

  // Corporate-strict markets: USA, CAN, ENG, SCO, WAL, AUS
  for (const cc of ['USA', 'CAN', 'ENG', 'SCO', 'WAL', 'AUS']) {
    const corp = computePerimeterBannerLayout({
      country: cc,
      tier: 1,
      capacity: 45000,
      fillRatio: 0.95,
      curvaCategory: 'standard',
      stadiumPolicy: 'balanced',
      hasUpperRing: true,
      isDerby: false,
      seed: `${cc}-club`,
    });
    assert.equal(corp.profile.mode, 'corporate_strict', `${cc} must be corporate_strict`);
    assert.equal(corp.counts.northSide, 0, `${cc} top-flight must keep north touchline clean`);
    assert.equal(corp.counts.southSide, 0, `${cc} top-flight must keep south touchline clean`);
    assert.equal(corp.counts.upperTier, 0, `${cc} top-flight must not wrap upper fascia banners`);
    assert.ok(corp.counts.total < gerFull.counts.total * 0.15, `${cc} banner count must be far lower than GER`);
  }

  // UK non-league relaxes slightly while remaining much sparser than full_wrap Europe
  const engT6 = getCountryBannerCultureProfile('ENG', 6);
  const engT1 = getCountryBannerCultureProfile('ENG', 1);
  assert.ok(engT6.baseCoverageFrac > engT1.baseCoverageFrac);
  assert.equal(engT6.allowSideStands, true);
  assert.equal(engT1.allowSideStands, false);
});

test('perimeter banner counts scale monotonically with tier, attendance, policy, club size, and bans', () => {
  const mk = (overrides: Partial<Parameters<typeof computePerimeterBannerLayout>[0]>) =>
    computePerimeterBannerLayout({
      country: 'GER',
      tier: 1,
      capacity: 30000,
      fillRatio: 0.85,
      curvaCategory: 'standard',
      stadiumPolicy: 'balanced',
      hasUpperRing: false,
      isDerby: false,
      seed: 'scale-test',
      ...overrides,
    });

  // Tier scaling: T1 > T4 > T8 > T11
  const t1 = mk({ tier: 1, capacity: 45000 });
  const t4 = mk({ tier: 4, capacity: 15000 });
  const t8 = mk({ tier: 8, capacity: 5000 });
  const t11 = mk({ tier: 11, capacity: 2000 });
  assert.ok(t1.counts.total > t4.counts.total, `Expected T1 (${t1.counts.total}) > T4 (${t4.counts.total})`);
  assert.ok(t4.counts.total > t8.counts.total, `Expected T4 (${t4.counts.total}) > T8 (${t8.counts.total})`);
  assert.ok(t8.counts.total > t11.counts.total, `Expected T8 (${t8.counts.total}) > T11 (${t11.counts.total})`);

  // Attendance scaling
  const full = mk({ fillRatio: 0.98 });
  const half = mk({ fillRatio: 0.50 });
  const low = mk({ fillRatio: 0.18 });
  assert.ok(full.counts.total > half.counts.total && half.counts.total > low.counts.total);

  // Policy scaling: ultras >= balanced > family > commercial
  const pUltras = mk({ stadiumPolicy: 'ultras' });
  const pBalanced = mk({ stadiumPolicy: 'balanced' });
  const pFamily = mk({ stadiumPolicy: 'family' });
  const pCommercial = mk({ stadiumPolicy: 'commercial' });
  assert.ok(pUltras.counts.total >= pBalanced.counts.total);
  assert.ok(pBalanced.counts.total > pFamily.counts.total);
  assert.ok(pFamily.counts.total > pCommercial.counts.total);

  // Reserve & closed doors
  const reserve = mk({ curvaCategory: 'reserve' });
  assert.ok(reserve.counts.total < pBalanced.counts.total * 0.4);
  const banned = mk({ isClosedDoors: true });
  assert.equal(banned.counts.total, 0);
  const strike = mk({ isUltraStrike: true });
  assert.ok(strike.counts.total < pBalanced.counts.total * 0.5);
});

test('Germany Tiers 1 through 11 achieve 100% real-world stadium names (mod ON) and full T1+T2 3D likenesses', () => {
  const ger = (TEAMS as unknown as Club[]).filter((c) => c.country === 'GER');
  assert.equal(ger.length, 198);

  for (let t = 1; t <= 11; t++) {
    const tierClubs = ger.filter((c) => c.tier === t);
    assert.equal(tierClubs.length, 18, `GER T${t} should have 18 clubs`);
    for (const c of tierClubs) {
      const modName = getEffectiveStadiumName(c, null, true);
      const baseName = getEffectiveStadiumName(c, null, false);
      const isRes = Boolean(c.isReserve) || / II$| U21$| U23$/i.test(c.name);
      if (isRes) {
        assert.ok(modName && !modName.endsWith('Academy Ground'), `Reserve club ${c.name} should have a real reserve ground (got ${modName})`);
      } else {
        assert.notEqual(modName, baseName, `GER T${t} club ${c.name} missing real-world stadium name (got ${modName})`);
      }
    }
  }

  // Every GER T1+T2 club now resolves a bespoke 3D iconic stadium landmark
  for (const c of ger.filter((cl) => cl.tier <= 2)) {
    assert.ok(resolveIconicClubStadium(c), `GER T${c.tier} ${c.name} should have an iconic 3D stadium blueprint`);
  }

  // New German lower-league regional derbies resolve cleanly
  const checkGerDerby = (clubName: string, expectedDerby: string) => {
    const club = ger.find((c) => c.name === clubName);
    assert.ok(club, `Missing GER club ${clubName}`);
    const match = findIconicDerbyMatch(club!, ger);
    assert.ok(match, `No derby found for ${clubName}`);
    assert.equal(match!.derbyName, expectedDerby);
  };
  checkGerDerby('SC Preußen Münster', 'Westfalenderby');
  checkGerDerby('SV Waldhof Mannheim', 'Mannheimer Stadtderby');
  checkGerDerby('FC Carl Zeiss Jena', 'Thüringenderby');
  checkGerDerby('Hallescher FC', 'Sachsen-Anhalt-Derby');
  checkGerDerby('SG Wattenscheid 09', 'Bochumer Nachbarschaftsduell');
});

test('top-of-railing banners activate for full-wrap countries and stay off in corporate-strict markets', () => {
  const gerFull = computePerimeterBannerLayout({
    country: 'GER',
    tier: 1,
    capacity: 60000,
    fillRatio: 0.92,
    curvaCategory: 'standard',
    stadiumPolicy: 'ultras',
    hasUpperRing: true,
    isDerby: false,
    seed: 'ger-top-rail',
  });
  assert.ok(gerFull.counts.topRail >= 6, `GER full-wrap should hang top-of-railing banners (got ${gerFull.counts.topRail})`);

  for (const cc of ['USA', 'CAN', 'ENG']) {
    const corp = computePerimeterBannerLayout({
      country: cc,
      tier: 1,
      capacity: 50000,
      fillRatio: 0.95,
      curvaCategory: 'standard',
      stadiumPolicy: 'balanced',
      hasUpperRing: true,
      isDerby: false,
      seed: `${cc}-top-rail`,
    });
    assert.equal(corp.counts.topRail, 0, `${cc} top-flight corporate-strict must not place top-rail banners`);
  }
});

test('crowd fill centers on midfield + curva + away first outside US/CAN, away glass box excludes super clubs, oval aisles match, and Ecuador T2 events resolve oval bowl', async () => {
  const {
    buildStadiumSeatLayout,
    computeStadiumDimensions3D,
    CrowdSection,
    getOvalRadialAisleAngles,
    isNorthAmericaDispersedCrowdCountry,
    isSeatOccupied,
    resolveArenaMediaLevel,
  } = await import('./stadiumWebGLCrowd');
  const { hasGlassBoxedAwaySection, isBiggerSuperClubForOpenAway } = await import('./clubCurvaScale');
  const { computeSeatOccupancyProfile, computeStadiumArchitecture, resolveClubStadiumStyle } = await import('./liveSimVisualEngine');

  // 1. Media level includes Tier 3
  assert.equal(resolveArenaMediaLevel(1), 'tier1');
  assert.equal(resolveArenaMediaLevel(2), 'tier2');
  assert.equal(resolveArenaMediaLevel(3), 'tier3');
  assert.equal(resolveArenaMediaLevel(4), 'local');

  // 2. US/CAN dispersed vs ROW midfield center-line + curva + away first
  assert.equal(isNorthAmericaDispersedCrowdCountry('USA'), true);
  assert.equal(isNorthAmericaDispersedCrowdCountry('CAN'), true);
  assert.equal(isNorthAmericaDispersedCrowdCountry('GER'), false);
  assert.equal(isNorthAmericaDispersedCrowdCountry('ECU'), false);

  const arch = computeStadiumArchitecture(42000, 'continental_bowl');
  const dims = computeStadiumDimensions3D(arch, false);
  const prof = computeSeatOccupancyProfile(18000, 42000, true); // ~43% attendance

  const gerLayout = buildStadiumSeatLayout(dims, 2, false, 'balanced', { country: 'GER' });
  const usaLayout = buildStadiumSeatLayout(dims, 2, false, 'balanced', { country: 'USA' });
  assert.equal(usaLayout.isDispersedNorthAmerica, true);
  assert.equal(gerLayout.isDispersedNorthAmerica, false);

  const measureCenterVsWing = (layout: typeof gerLayout) => {
    let midOcc = 0;
    let midTot = 0;
    let wingOcc = 0;
    let wingTot = 0;
    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i];
      if (sec !== CrowdSection.NorthMain && sec !== CrowdSection.SouthMain) continue;
      const isCenter = Math.abs(layout.x[i]) < dims.pitchHalfX * 0.42;
      const isWing = Math.abs(layout.x[i]) > dims.pitchHalfX * 0.62;
      const occ = isSeatOccupied(layout, i, prof, 'balanced', false) ? 1 : 0;
      if (isCenter) {
        midTot++;
        midOcc += occ;
      } else if (isWing) {
        wingTot++;
        wingOcc += occ;
      }
    }
    return { midRate: midOcc / Math.max(1, midTot), wingRate: wingOcc / Math.max(1, wingTot) };
  };

  const gerRates = measureCenterVsWing(gerLayout);
  const usaRates = measureCenterVsWing(usaLayout);
  assert.ok(
    gerRates.midRate > gerRates.wingRate + 0.12,
    `GER crowd must pack midfield center lines first (mid=${gerRates.midRate.toFixed(2)}, wing=${gerRates.wingRate.toFixed(2)})`
  );
  assert.ok(
    Math.abs(usaRates.midRate - usaRates.wingRate) < Math.abs(gerRates.midRate - gerRates.wingRate),
    `USA crowd must be more dispersed across sidelines than GER (usa diff=${Math.abs(usaRates.midRate - usaRates.wingRate).toFixed(2)}, ger diff=${Math.abs(gerRates.midRate - gerRates.wingRate).toFixed(2)})`
  );

  // 3. Away section glass box rules (boxed by default; open for bigger super clubs, ARG/USA/CAN/AUS, World Cup)
  assert.equal(isBiggerSuperClubForOpenAway({ tier: 1, capacity: 75000, ovr: 84 }), true);
  assert.equal(isBiggerSuperClubForOpenAway({ tier: 1, capacity: 45000, ovr: 90 }), true);
  assert.equal(isBiggerSuperClubForOpenAway({ tier: 2, capacity: 60000, ovr: 72 }), false);
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'GER', tier: 2, capacity: 25000, ovr: 70, awaySectionAllowed: true }),
    true
  );
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'ECU', tier: 2, capacity: 22000, ovr: 68, awaySectionAllowed: true }),
    true
  );
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'ENG', tier: 1, capacity: 38000, ovr: 80, awaySectionAllowed: true }),
    true
  );
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'ESP', tier: 1, capacity: 81000, ovr: 91, awaySectionAllowed: true }),
    false
  );
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'GER', tier: 1, capacity: 40000, ovr: 80, worldCupActive: true, awaySectionAllowed: true }),
    false
  );
  assert.equal(
    hasGlassBoxedAwaySection({ country: 'USA', tier: 1, capacity: 25000, ovr: 72 }),
    false
  );

  // 4. Oval radial aisle angles shared by seats & stairs
  const fullOvalAngles = getOvalRadialAisleAngles({ isSmallOvalVenue: false, hasHomeEndStand: true });
  const smallOvalAngles = getOvalRadialAisleAngles({ isSmallOvalVenue: true, hasHomeEndStand: true });
  assert.equal(fullOvalAngles.length, 16);
  assert.ok(smallOvalAngles.length >= 4 && smallOvalAngles.length <= 16);

  // 5. Ecuador Tier 2 oval clubs resolve olympic_track for ArenaEvent3DModal / NFL showcases
  const ecuClubs = (TEAMS as unknown as Club[]).filter((c) => c.country === 'ECU' && c.tier === 2);
  const cumbaya = ecuClubs.find((c) => c.id === 869);
  const imbabura = ecuClubs.find((c) => c.id === 870);
  assert.ok(cumbaya && imbabura, 'Expected ECU Tier 2 oval clubs 869 & 870');
  assert.equal(resolveClubStadiumStyle(cumbaya!, undefined), 'olympic_track');
  assert.equal(resolveClubStadiumStyle(imbabura!, undefined), 'olympic_track');
});

test('all 36 playable countries have explicit away-fan and ultras policies including IDN, IND, BOL, and PAR', async () => {
  const {
    getStadiumFanAllocationPolicy,
    MODERATE_AWAY_CURVA_COUNTRIES,
    STANDARD_CAP_ULTRAS_COUNTRIES,
  } = await import('./clubCurvaScale');

  const countries = Array.from(
    new Set((TEAMS as unknown as Club[]).map((c) => c.country).filter(Boolean) as string[])
  );
  assert.equal(countries.length, 36, `Expected 36 playable countries, got ${countries.length}`);

  for (const cc of ['IDN', 'IND', 'BOL', 'PAR']) {
    assert.equal(MODERATE_AWAY_CURVA_COUNTRIES.has(cc), true, `${cc} should be in MODERATE_AWAY_CURVA_COUNTRIES`);
    assert.equal(STANDARD_CAP_ULTRAS_COUNTRIES.has(cc), true, `${cc} should be in STANDARD_CAP_ULTRAS_COUNTRIES`);
    const policy = getStadiumFanAllocationPolicy(cc);
    assert.equal(policy.ultrasAllocationAllowed, true, `${cc} must explicitly allow ultras allocation`);
    assert.equal(policy.awayDefaultPct, 8, `${cc} awayDefaultPct should be 8%`);
    assert.equal(policy.ultrasDefaultPct, 15, `${cc} ultrasDefaultPct should be 15%`);
    assert.equal(policy.ultrasMaxPct, 25, `${cc} ultrasMaxPct should be 25%`);
  }
});

