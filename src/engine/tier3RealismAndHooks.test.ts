import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL_CLUBS } from '../data/clubsData';
import { getBaseModClubs } from './moddingEngine';
import { isReserveClub } from '../data/gameConstants';
import { getEffectiveStadiumName } from './liveSimVisualEngine';
import {
  MOD_TIER3_REAL_STADIUMS,
  resolveModTier3RealStadium,
} from './modTier3RealStadiums';
import { resolveBaseModeStadiumName } from './baseModeStadiumNames';
import { ICONIC_DERBIES, matchIconicDerbyBetweenClubs } from './rivalryEngine';
import { getRegion } from '../utils/regionHelpers';

const modMap = new Map(getBaseModClubs().map((c) => [`${c.country || 'GER'}:${c.id}`, c]));
const allT3 = [
  ...ALL_CLUBS.filter(
    (c) => (c.tier || 1) >= 3 && (getRegion(c.country || 'GER') === 'UEFA' || c.country === 'USA')
  ).map((c) => ({ base: c, mod: modMap.get(`${c.country || 'GER'}:${c.id}`) || c })),
  ...getBaseModClubs()
    .filter((c) => (c.tier || 1) >= 3 && (c.country === 'NED' || c.country === 'BEL'))
    .map((c) => ({ base: c, mod: c })),
];

test('covers all 630 Tier 3+ European & USA clubs with authentic real stadium names (Mod ON) and zero Base-Mode real-name leaks', () => {
  assert.equal(allT3.length, 630);
  assert.ok(Object.keys(MOD_TIER3_REAL_STADIUMS).length >= 375);

  const allowedExactMatchNames = new Set([
    'Lexington SC Stadium', // Official real-world stadium name for Lexington SC (USA 1047)
  ]);

  for (const { base, mod } of allT3) {
    const cc = mod.country || 'GER';
    const modName = getEffectiveStadiumName(mod, undefined, true);
    assert.ok(modName.length > 2, `Mod stadium missing for ${cc}:${mod.id} ${mod.name}`);

    if (!isReserveClub(mod.name) && !allowedExactMatchNames.has(modName)) {
      assert.notEqual(modName, `${mod.name} Stadium`, `Generic fallback remained for ${cc}:${mod.id} ${mod.name}`);
      assert.notEqual(modName, `${mod.name} Arena`, `Generic fallback remained for ${cc}:${mod.id} ${mod.name}`);
    }

    // Non-German Base Mode venues must never leak real-world stadium names (POR 274/305 share generic wording)
    if (cc !== 'GER' && !isReserveClub(base.name) && mod.id !== 274 && mod.id !== 305) {
      const baseName = getEffectiveStadiumName(base, undefined, false);
      assert.notEqual(baseName, modName, `Base mode leaked real stadium for ${cc}:${mod.id}`);
    }
  }
});

test('strictly guards resolveModTier3RealStadium by both exact club.id and country code', () => {
  assert.equal(resolveModTier3RealStadium(739, 'ENG'), 'Home Park');
  assert.equal(resolveModTier3RealStadium(739, 'GER'), null);
  assert.equal(resolveModTier3RealStadium(739, 'FRA'), null);
  assert.equal(resolveModTier3RealStadium(3838, 'NED'), 'Sportpark Nieuw Zuid');
  assert.equal(resolveModTier3RealStadium(3838, 'BEL'), null);
  assert.equal(resolveModTier3RealStadium(3937, 'BEL'), 'Stade de la Neuville');
  assert.equal(resolveModTier3RealStadium(undefined, 'ENG'), null);
});

test('generates deterministic, regionally flavored generic stadium names in Base Mode across all 10 countries', () => {
  const cases: Array<{ country: string; tier: number; pattern: RegExp }> = [
    { country: 'GER', tier: 5, pattern: /Sportplatz|Bezirkssportanlage|Waldstadion|Gemeindesportplatz/ },
    { country: 'ENG', tier: 4, pattern: /Recreation Ground|Lane|Meadow|Community Ground/ },
    { country: 'ITA', tier: 4, pattern: /Campo Sportivo|Stadio Comunale|Impianto Comunale/ },
    { country: 'ESP', tier: 4, pattern: /Campo de Fútbol|Polideportivo|Municipal de/ },
    { country: 'FRA', tier: 4, pattern: /Complexe Sportif|Stade de la Commune|Terrain Honneur/ },
    { country: 'POR', tier: 4, pattern: /Campo de Jogos|Parque Desportivo|Estádio da Vila/ },
    { country: 'USA', tier: 4, pattern: /Community Park|Memorial Field|Municipal Stadium|Sports Complex/ },
    { country: 'TUR', tier: 3, pattern: /Belediye Stadyumu|Sentetik Sahası|Stadı/ },
    { country: 'NED', tier: 3, pattern: /Sportpark|Sportcomplex/ },
    { country: 'BEL', tier: 3, pattern: /Sportcomplex|Terrein|Stade de la Ville/ },
  ];
  for (const { country, tier, pattern } of cases) {
    const a = resolveBaseModeStadiumName({ clubId: 123, clubName: 'Testville FC', country, tier });
    const b = resolveBaseModeStadiumName({ clubId: 123, clubName: 'Testville FC', country, tier });
    assert.equal(a, b);
    assert.match(a, pattern);
  }
});

test('verifies all 41 newly added Tier 3+ lower-league derbies match their exact two clubs in the same country', () => {
  const allModClubs = [
    ...ALL_CLUBS.map((c) => modMap.get(`${c.country || 'GER'}:${c.id}`) || c),
    ...getBaseModClubs().filter((c) => c.country === 'NED' || c.country === 'BEL'),
  ];
  const added = ICONIC_DERBIES.slice(-41);
  assert.equal(added.length, 41);

  for (const derby of added) {
    const pool = allModClubs.filter((c) => (c.country || 'GER') === derby.country);
    const a = pool.find((c) => derby.clubAKeywords.some((k) => c.name.toLowerCase() === k.slice(1)));
    const b = pool.find((c) => derby.clubBKeywords.some((k) => c.name.toLowerCase() === k.slice(1)));
    assert.ok(a, `Missing club A for ${derby.country} ${derby.derbyName}`);
    assert.ok(b, `Missing club B for ${derby.country} ${derby.derbyName}`);
    assert.equal(isReserveClub(a!.name), false);
    assert.equal(isReserveClub(b!.name), false);

    const match = matchIconicDerbyBetweenClubs(a!.name, b!.name, derby.country);
    assert.equal(match?.derbyName, derby.derbyName, `Failed derby match for ${derby.derbyName}`);
  }
});

test('delegates domain handlers from App.tsx into 9 dedicated custom hooks', () => {
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
  const lineCount = appSrc.split('\n').length;
  assert.ok(lineCount < 14500, `Expected App.tsx < 14500 lines, got ${lineCount}`);
  assert.ok(appSrc.includes('useStadiumVenueHandlers({'));
  assert.ok(appSrc.includes('useTransferHandlers({'));
  assert.ok(appSrc.includes('useFinanceCommercialHandlers({'));
  assert.ok(appSrc.includes('useYouthAndAcademyHandlers({'));
  assert.ok(appSrc.includes('useClubOperationsHandlers({'));
  assert.ok(appSrc.includes('useStadiumBuildHandlers({'));
  assert.ok(appSrc.includes('useCareerJobHandlers({'));
  assert.ok(appSrc.includes('useTournamentAndPhilosophyHandlers({'));
  assert.ok(appSrc.includes('useSeasonLifecycleHandlers({'));
  assert.ok(appSrc.includes('generateJobOffers'));
});
