import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../mod-data/teams';
import { calculateClubFinancials, getLeagueInfo } from '../data/gameConstants';
import { findIconicDerbyMatch, ICONIC_DERBIES } from './rivalryEngine';
import { getEffectiveStadiumName } from './liveSimVisualEngine';
import { resolveIconicClubStadium } from './iconicClubStadiums';
import { resolveClubTravelCoordinates } from './awayTravelProximity';
import type { Club } from '../types';

const allModClubs = TEAMS as unknown as Club[];

test('all 36 playable countries have at least one scripted iconic derby that resolves against real clubs', () => {
  const countries = [...new Set(allModClubs.map((c) => c.country))].sort();
  assert.equal(countries.length, 36);

  for (const country of countries) {
    const entries = ICONIC_DERBIES.filter((d) => d.country === country);
    assert.ok(entries.length >= 1, `Expected at least 1 iconic derby for ${country}`);

    const countryClubs = allModClubs.filter((c) => c.country === country);
    const matched = countryClubs.some((club) => {
      const m = findIconicDerbyMatch(club, countryClubs);
      return Boolean(m && m.rival.id !== club.id && m.rival.country === country);
    });
    assert.ok(matched, `Expected at least one resolvable iconic derby pair inside ${country}`);
  }
});

test('flagship South American, Asian, Nordic, and European mod derbies resolve cleanly', () => {
  const checkDerby = (country: string, nameA: string, expectedDerby: string, expectedRival: string) => {
    const pool = allModClubs.filter((c) => c.country === country);
    const clubA = pool.find((c) => c.name === nameA);
    assert.ok(clubA, `Club not found: ${country} ${nameA}`);
    const res = findIconicDerbyMatch(clubA!, pool);
    assert.ok(res, `No derby found for ${nameA}`);
    assert.equal(res!.derbyName, expectedDerby);
    assert.equal(res!.rival.name, expectedRival);
  };

  checkDerby('CHI', 'Colo-Colo', 'Superclásico Chileno', 'Universidad de Chile');
  checkDerby('BOL', 'Club Bolívar', 'Clásico Paceño', 'The Strongest');
  checkDerby('PER', 'Universitario de Deportes', 'Superclásico Peruano', 'Alianza Lima');
  checkDerby('PAR', 'Club Olimpia', 'Superclásico Paraguayo', 'Cerro Porteño');
  checkDerby('CRO', 'GNK Dinamo Zagreb', 'Eternal Derby', 'HNK Hajduk Split');
  checkDerby('DEN', 'FC Copenhagen', 'New Firm Derby', 'Brøndby IF');
  checkDerby('SVK', 'ŠK Slovan Bratislava', 'Tradičné Derby', 'FC Spartak Trnava');
  checkDerby('IND', 'Mohun Bagan Super Giant', 'Kolkata Derby', 'East Bengal FC');
  checkDerby('IDN', 'Persija Jakarta', 'El Clasico Indonesia', 'Persib Bandung');
  checkDerby('KOR', 'FC Seoul', 'Super Match', 'Suwon Samsung Bluewings');
  checkDerby('AUT', 'SK Rapid Wien', 'Wiener Derby', 'FK Austria Wien');
  checkDerby('SUI', 'FC Zürich', 'Zürcher Derby', 'Grasshopper Club Zürich');
  checkDerby('AUS', 'Melbourne Victory FC', 'Melbourne Derby', 'Melbourne City FC');
  checkDerby('WAL', 'The New Saints FC', 'Cymru Title Clash', "Connah's Quay Nomads FC");
});

test('previously 0%-6% stadium-name countries now resolve authentic real-world venues when Real-Name Mod is ON', () => {
  const spotChecks: Array<[string, string, string]> = [
    ['CHI', 'Colo-Colo', 'Estadio Monumental David Arellano'],
    ['CHI', 'Universidad de Chile', 'Estadio Nacional Julio Martínez Prádanos'],
    ['BOL', 'Club Bolívar', 'Estadio Hernando Siles'],
    ['PER', 'Alianza Lima', 'Estadio Alejandro Villanueva'],
    ['PAR', 'Cerro Porteño', 'Estadio General Pablo Rojas'],
    ['CRO', 'GNK Dinamo Zagreb', 'Stadion Maksimir'],
    ['DEN', 'FC Copenhagen', 'Parken Stadium'],
    ['GRE', 'Olympiacos FC', 'Karaiskakis Stadium'],
    ['IDN', 'Persib Bandung', 'Gelora Bandung Lautan Api'],
    ['IND', 'Mohun Bagan Super Giant', 'Vivekananda Yuba Bharati Krirangan'],
    ['SVK', 'ŠK Slovan Bratislava', 'Tehelné pole'],
    ['NOR', 'FK Bodø/Glimt', 'Aspmyra Stadion'],
    ['SWE', 'Malmö FF', 'Eleda Stadion'],
    ['KOR', 'FC Seoul', 'Seoul World Cup Stadium'],
    ['WAL', 'The New Saints FC', 'Park Hall'],
    ['ECU', 'Independiente del Valle', 'Estadio Banco Guayaquil'],
  ];

  for (const [country, clubName, expectedStadium] of spotChecks) {
    const club = allModClubs.find((c) => c.country === country && c.name === clubName);
    assert.ok(club, `Missing club ${country} ${clubName}`);
    assert.equal(getEffectiveStadiumName(club, null, true), expectedStadium, `${country} ${clubName}`);
    // Real-Name Mod OFF still masks real stadium names
    assert.notEqual(getEffectiveStadiumName(club, null, false), expectedStadium, `${country} ${clubName} must stay gated when mod is OFF`);
  }

  // Every single one of those countries should have at least 40% real stadium names across T1
  const targetCountries = ['CHI', 'BOL', 'PER', 'PAR', 'CRO', 'DEN', 'GRE', 'IDN', 'IND', 'SVK', 'NOR', 'SWE', 'KOR', 'WAL', 'ECU'];
  for (const country of targetCountries) {
    const t1 = allModClubs.filter((c) => c.country === country && c.tier === 1);
    const named = t1.filter((c) => !getEffectiveStadiumName(c, null, true).endsWith(' Arena') || /Opus|MCH|Energi Viborg|AEL FC|SR-Bank|Romssa|Intility|Strawberry|3Arena|Bravida|Borås|PlatinumCars|Guldfågeln|Behrn|MOL|ZELPO|Mumbai Football/.test(getEffectiveStadiumName(c, null, true)));
    assert.ok(named.length / t1.length >= 0.44, `${country} T1 named stadium ratio too low (${named.length}/${t1.length})`);
  }
});

test('realigned global leagues stay tightly calibrated to roster OVR and baseline-solvent in Season 2', () => {
  const realigned: Array<[string, number]> = [
    ['USA', 2],
    ['FRA', 2],
    ['IND', 1],
    ['IDN', 1],
    ['PER', 1],
    ['SWE', 1],
    ['KOR', 1],
    ['KOR', 2],
    ['BOL', 1],
    ['PAR', 1],
    ['CRO', 1],
    ['WAL', 1],
    ['SCO', 1],
    ['SCO', 2],
    ['CAN', 1],
    ['NED', 1],
    ['NOR', 1],
    ['SVK', 1],
  ];

  for (const [country, tier] of realigned) {
    const info = getLeagueInfo(tier, country);
    const clubs = allModClubs.filter((c) => c.country === country && c.tier === tier);
    assert.ok(clubs.length >= 10, `Expected clubs for ${country}:${tier}`);
    const actualAvg = clubs.reduce((s, c) => s + (c.baseOvr || c.ovr || 0), 0) / clubs.length;
    assert.ok(Math.abs(actualAvg - info.avgOvr) <= 3.5, `${country}:${tier} avgOvr drift too large (info=${info.avgOvr}, act=${actualAvg.toFixed(1)})`);

    if (tier === 2) {
      assert.ok(info.avgOvr < getLeagueInfo(1, country).avgOvr, `${country} T2 avgOvr must be < T1`);
    }

    for (const c of clubs) {
      const fin = calculateClubFinancials({
        club: { ...c, baseOvr: c.baseOvr || c.ovr || 60, academyLevel: 1, medicalLevel: 1, squadSize: 24 },
        budget: 1000,
        isManaged: true,
        seasonCount: 2,
      });
      assert.ok(fin.net >= 0, `${country}:${tier} ${c.name} should be baseline-solvent in Season 2 (got ${fin.net})`);
    }
  }
});

test('all 36 countries reach 100% T1 real stadium coverage and all 5 APAC countries reach 100% T1+T2 coverage', () => {
  const countries = [...new Set(allModClubs.map((c) => c.country))].sort();
  for (const country of countries) {
    const t1 = allModClubs.filter((c) => c.country === country && c.tier === 1);
    const missing = t1.filter((c) => getEffectiveStadiumName(c, null, true) === getEffectiveStadiumName(c, null, false));
    assert.equal(missing.length, 0, `${country} T1 still missing real stadium names: ${missing.map((m) => m.name).join(', ')}`);
  }

  for (const country of ['JPN', 'KOR', 'AUS', 'IND', 'IDN']) {
    const apacAll = allModClubs.filter((c) => c.country === country && c.tier <= 2);
    const missing = apacAll.filter((c) => getEffectiveStadiumName(c, null, true) === getEffectiveStadiumName(c, null, false));
    assert.equal(missing.length, 0, `${country} APAC T1+T2 missing real stadium names: ${missing.map((m) => m.name).join(', ')}`);
  }
});

test('all 36 playable countries feature at least one bespoke iconic 3D stadium landmark', () => {
  const countries = [...new Set(allModClubs.map((c) => c.country))].sort();
  for (const country of countries) {
    const clubs = allModClubs.filter((c) => c.country === country);
    const hasIconic = clubs.some((c) => Boolean(resolveIconicClubStadium(c)));
    assert.ok(hasIconic, `Expected at least 1 bespoke iconic 3D stadium for ${country}`);
  }
});

test('global and APAC league strength hierarchy matches real-world confederation order and travel coords cover key continents', () => {
  const t1Avg = (country: string) => {
    const clubs = allModClubs.filter((c) => c.country === country && c.tier === 1);
    return clubs.reduce((s, c) => s + (c.baseOvr || 0), 0) / clubs.length;
  };
  assert.ok(t1Avg('JPN') > t1Avg('KOR'), `Expected JPN (${t1Avg('JPN').toFixed(1)}) > KOR (${t1Avg('KOR').toFixed(1)})`);
  assert.ok(t1Avg('KOR') > t1Avg('AUS'), `Expected KOR (${t1Avg('KOR').toFixed(1)}) > AUS (${t1Avg('AUS').toFixed(1)})`);
  assert.ok(t1Avg('AUS') > t1Avg('IDN'), `Expected AUS (${t1Avg('AUS').toFixed(1)}) > IDN (${t1Avg('IDN').toFixed(1)})`);
  assert.ok(t1Avg('IDN') > t1Avg('IND'), `Expected IDN (${t1Avg('IDN').toFixed(1)}) > IND (${t1Avg('IND').toFixed(1)})`);
  assert.ok(t1Avg('NED') > t1Avg('BEL') && t1Avg('BEL') > t1Avg('GRE'), 'Expected NED > BEL > GRE');
  assert.ok(t1Avg('BRA') > t1Avg('ARG') && t1Avg('ARG') > t1Avg('CHI') && t1Avg('CHI') > t1Avg('BOL'), 'Expected BRA > ARG > CHI > BOL');

  for (const country of ['AUS', 'CAN', 'USA', 'JPN', 'KOR', 'IND', 'IDN']) {
    const t1 = allModClubs.filter((c) => c.country === country && c.tier === 1);
    const withCoord = t1.filter((c) => Boolean(resolveClubTravelCoordinates(c)));
    assert.ok(withCoord.length / t1.length >= 0.85, `${country} T1 travel coords too low: ${withCoord.length}/${t1.length}`);
  }
});
