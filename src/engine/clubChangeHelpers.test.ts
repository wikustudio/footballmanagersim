import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeStadiumPolicy,
  computeNextManagedClubYearsDirected,
  findClubInDbSafe,
  resolveEuroStatusForJoinedClub,
} from './clubChangeHelpers';
import { ALL_CLUBS } from '../data/clubsData';

test('sanitizeStadiumPolicy normalizes invalid legacy values like atmosphere to balanced', () => {
  assert.equal(sanitizeStadiumPolicy('atmosphere'), 'balanced');
  assert.equal(sanitizeStadiumPolicy(undefined), 'balanced');
  assert.equal(sanitizeStadiumPolicy(null), 'balanced');
  assert.equal(sanitizeStadiumPolicy('balanced'), 'balanced');
  assert.equal(sanitizeStadiumPolicy('ultras'), 'ultras');
  assert.equal(sanitizeStadiumPolicy('commercial'), 'commercial');
  assert.equal(sanitizeStadiumPolicy('family'), 'family');
});

test('computeNextManagedClubYearsDirected never double-counts completed seasons or invents years on 0-season exit', () => {
  // Completed 2 seasons (end-of-season already set existing=2, yearsAtCurrentClub=2) -> stays 2 (not 4!)
  assert.equal(computeNextManagedClubYearsDirected(2, 2), 2);
  // Completed 8 seasons -> stays 8 (not 16!)
  assert.equal(computeNextManagedClubYearsDirected(8, 8), 8);
  // Left mid-season on Year 0 before completing any season -> 0 (not 1!)
  assert.equal(computeNextManagedClubYearsDirected(undefined, 0), 0);
  // Returned to club previously directed 3 years and left mid-season of return year (yearsAtCurrentClub=0) -> preserves 3
  assert.equal(computeNextManagedClubYearsDirected(3, 0), 3);
  // Fallback when existing wasn't yet seeded -> uses yearsAtCurrentClub
  assert.equal(computeNextManagedClubYearsDirected(undefined, 1), 1);
});

test('findClubInDbSafe avoids cross-country name collisions (e.g. Halifax ENG vs Halifax CAN)', () => {
  const engHalifax = findClubInDbSafe(ALL_CLUBS, { name: 'Halifax', country: 'ENG' });
  const canHalifax = findClubInDbSafe(ALL_CLUBS, { name: 'Halifax', country: 'CAN' });
  assert.ok(engHalifax, 'Expected Halifax ENG');
  assert.ok(canHalifax, 'Expected Halifax CAN');
  assert.equal(engHalifax.country, 'ENG');
  assert.equal(canHalifax.country, 'CAN');
  assert.notEqual(engHalifax.id, canHalifax.id);
});

test('resolveEuroStatusForJoinedClub grants authentic continental qualification on cross-country Tier 1 move', () => {
  const gerTier1 = ALL_CLUBS.filter((c) => (c.country || 'GER') === 'GER' && c.tier === 1).slice(0, 18);
  const gerArchiveTable = gerTier1.map((c, idx) => ({
    pos: idx + 1,
    id: c.id,
    name: c.name,
    color: c.color,
    mp: 34,
    w: 20,
    d: 8,
    l: 6,
    gf: 60,
    ga: 30,
    pts: 68 - idx * 2,
    gd: '+30',
    isUser: idx === 5,
  }));

  // Top Spanish giant (highest OVR in ESP Tier 1) joined from Germany in 2028
  const espTop = ALL_CLUBS.filter((c) => c.country === 'ESP' && c.tier === 1).sort((a, b) => b.baseOvr - a.baseOvr)[0];
  assert.ok(espTop);
  const euroCrossCountry = resolveEuroStatusForJoinedClub({
    targetTier: 1,
    newClub: espTop,
    year: 2028,
    clubsDb: ALL_CLUBS,
    seasonStandingsArchive: { 2027: { 1: gerArchiveTable } },
    universeMovements: [],
  });
  assert.equal(euroCrossCountry, 'CL');

  // Same-country Tier 2 club freshly promoted (not in GER 2027 Tier 1 archive) -> null
  const gerTier2 = ALL_CLUBS.find((c) => (c.country || 'GER') === 'GER' && c.tier === 2)!;
  const euroPromotedSameCountry = resolveEuroStatusForJoinedClub({
    targetTier: 1,
    newClub: gerTier2,
    year: 2028,
    clubsDb: ALL_CLUBS,
    seasonStandingsArchive: { 2027: { 1: gerArchiveTable } },
    universeMovements: [],
  });
  assert.equal(euroPromotedSameCountry, null);

  // Foreign club that was just promoted into Tier 1 in 2027 -> null
  const euroPromotedForeign = resolveEuroStatusForJoinedClub({
    targetTier: 1,
    newClub: espTop,
    year: 2028,
    clubsDb: ALL_CLUBS,
    seasonStandingsArchive: { 2027: { 1: gerArchiveTable } },
    universeMovements: [
      {
        id: 'm1',
        year: 2027,
        clubId: espTop.id,
        clubName: espTop.name,
        country: 'ESP',
        fromTier: 2,
        toTier: 1,
        fromLeagueName: 'Tier 2',
        toLeagueName: 'Tier 1',
        type: 'promotion',
      },
    ],
  });
  assert.equal(euroPromotedForeign, null);

  // Tier 2 club -> always null
  const euroTier2 = resolveEuroStatusForJoinedClub({
    targetTier: 2,
    newClub: espTop,
    year: 2028,
    clubsDb: ALL_CLUBS,
    seasonStandingsArchive: { 2027: { 1: gerArchiveTable } },
    universeMovements: [],
  });
  assert.equal(euroTier2, null);
});
