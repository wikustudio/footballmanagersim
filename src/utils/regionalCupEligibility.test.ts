import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL_CLUBS as CLUBS } from '../data/clubsData';
import { COUNTRIES, getMaxTier } from '../data/gameConstants';
import { buildChampionsAlmanac } from './championsAlmanac';

test('Regional Cup never includes tier 1 or tier 2 teams in Champions Almanac across all countries', () => {
  const clubById = new Map(CLUBS.map((c) => [c.id, c]));
  const clubByName = new Map(CLUBS.map((c) => [c.name.toLowerCase().trim(), c]));

  const mockState: any = {
    club: CLUBS.find((c) => c.country === 'GER' && c.tier === 4) || CLUBS[0],
    year: 2028,
    startYear: 2026,
    history: [],
    trophyHistory: [],
    universeMovements: [],
    seasonStandingsArchive: {},
  };

  for (const country of Object.keys(COUNTRIES)) {
    const maxTier = getMaxTier(country);
    const records = buildChampionsAlmanac(mockState, country, CLUBS, false);
    for (const rec of records) {
      const regCup = rec.cupWinners.find((w) => w.competitionId === 'regional-cup');
      if (maxTier < 3) {
        assert.equal(
          regCup,
          undefined,
          `2-tier country ${country} (maxTier=${maxTier}) must not generate a Regional Cup in ${rec.year}`
        );
        continue;
      }
      if (regCup) {
        const matched =
          (regCup.clubId != null ? clubById.get(Number(regCup.clubId)) : undefined) ||
          clubByName.get((regCup.clubName || '').toLowerCase().trim());
        if (matched) {
          assert.ok(
            Number(matched.tier) >= 3,
            `Tier ${matched.tier} club "${matched.name}" must never win Regional Cup in ${country} (${rec.year})`
          );
        }
      }
    }
  }
});

test('Regional Cup rejects live universe move winners from tier 1-2', () => {
  const tier1Club = CLUBS.find((c) => c.country === 'GER' && c.tier === 1)!;
  const mockState: any = {
    club: CLUBS.find((c) => c.country === 'GER' && c.tier === 4) || CLUBS[0],
    year: 2028,
    startYear: 2026,
    history: [],
    trophyHistory: [],
    universeMovements: [
      {
        id: 'bad-tier1-reg-move',
        year: 2027,
        type: 'cup_champion',
        country: 'GER',
        clubId: tier1Club.id,
        clubName: tier1Club.name,
        fromLeagueName: 'Landespokal',
      },
    ],
    seasonStandingsArchive: {},
  };

  const records = buildChampionsAlmanac(mockState, 'GER', CLUBS, false);
  const rec2027 = records.find((r) => r.year === 2027);
  const regCup = rec2027?.cupWinners.find((w) => w.competitionId === 'regional-cup');
  assert.ok(regCup, 'Expected Regional Cup record for GER 2027');
  assert.notEqual(regCup!.clubId, tier1Club.id, 'Tier 1 club must be rejected from Regional Cup move');
});

test('CupRunModal enforces tier >= 3 for Regional Cup eligibility and fallback opponents', () => {
  const src = fs.readFileSync('src/components/CupRunModal.tsx', 'utf-8');
  assert.match(src, /cupRun\.id === 'reg' \|\| cupRun\.id === 'lower'[\s\S]*?Number\(c\.tier\) >= 3/);
  assert.match(src, /tier3FallbackSameCountry[\s\S]*?Number\(cl\.tier\) >= 3/);
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
  assert.ok(appSrc.includes("if (cupId === 'reg' && seasonTier <= 2) continue;"));
});
