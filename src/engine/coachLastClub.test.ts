import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCoachMarket, pickCoachLastClub } from './coachEngine';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';

const MOD_NAME_BY_ID = new Map<number, string>(TEAMS.map((t) => [t.id, t.name]));

test('pickCoachLastClub strictly matches clubs within tier ± 3 and excludes hiring club and reserves', () => {
  const sampleCases = [
    { tier: 1, country: 'GER', excludeClubId: 1, excludeClubName: 'Bavaria München' },
    { tier: 2, country: 'GER', excludeClubId: 32, excludeClubName: 'Elbe Magdeburg' },
    { tier: 4, country: 'ENG', excludeClubId: 500, excludeClubName: 'Test Town' },
    { tier: 6, country: 'GER', excludeClubId: 99999, excludeClubName: 'Sample FC' },
    { tier: 9, country: 'ENG', excludeClubId: 99998, excludeClubName: 'Village United' },
    { tier: 1, country: 'USA', excludeClubId: 1001, excludeClubName: 'Los Angeles FC' },
    { tier: 2, country: 'JPN', excludeClubId: 1101, excludeClubName: 'Tokyo Verdy' },
  ];

  for (const sc of sampleCases) {
    const minTier = Math.max(1, sc.tier - 3);
    const maxTier = sc.tier + 3;

    for (let i = 0; i < 25; i++) {
      const match = pickCoachLastClub({
        tier: sc.tier,
        country: sc.country,
        nationality: sc.country,
        excludeClubId: sc.excludeClubId,
        excludeClubName: sc.excludeClubName,
        isModActive: false,
      });

      assert.ok(match, `Expected a last club match for tier ${sc.tier} (${sc.country})`);
      assert.ok(
        match.tier >= minTier && match.tier <= maxTier,
        `Last club ${match.name} (Tier ${match.tier}) out of [${minTier}, ${maxTier}] for club Tier ${sc.tier}`
      );
      assert.notEqual(
        match.name.toLowerCase(),
        sc.excludeClubName.toLowerCase(),
        'Coach last club must never equal the hiring club'
      );
      assert.equal(
        /\s+(II|III|B|2|U23|U21|U19)$/i.test(match.name),
        false,
        `Last club "${match.name}" should not be a reserve team`
      );
    }
  }
});

test('pickCoachLastClub respects CR27 Real Name Mod flag without leaking mod names when OFF', () => {
  const baseClubNames = new Set(ALL_CLUBS.map((c) => c.name));
  const modOnlyNames = new Set<string>();
  for (const club of ALL_CLUBS) {
    const modName = MOD_NAME_BY_ID.get(club.id);
    if (modName && modName !== club.name && !baseClubNames.has(modName)) {
      modOnlyNames.add(modName);
    }
  }

  for (let i = 0; i < 30; i++) {
    const offMatch = pickCoachLastClub({
      tier: 1,
      country: 'GER',
      isModActive: false,
    });
    assert.ok(offMatch);
    assert.equal(
      modOnlyNames.has(offMatch.name),
      false,
      `Base mode leaked mod-only club name "${offMatch.name}"`
    );
  }

  let sawModName = false;
  for (let i = 0; i < 40; i++) {
    const onMatch = pickCoachLastClub({
      tier: 1,
      country: 'GER',
      isModActive: true,
    });
    assert.ok(onMatch);
    if (modOnlyNames.has(onMatch.name)) {
      sawModName = true;
      break;
    }
  }
  assert.equal(sawModName, true, 'Mod-active mode should resolve authentic real club names');
});

test('mid-season generateCoachMarket populates unique lastClub values within tier ± 3 for every candidate', () => {
  const tiersToTest = [1, 2, 4, 7];
  for (const tier of tiersToTest) {
    const minTier = Math.max(1, tier - 3);
    const maxTier = tier + 3;
    const market = generateCoachMarket(tier, 'GER', 65, 0, 'mid', undefined, {
      excludeClubId: 32,
      excludeClubName: '1. FC Magdeburg',
      isModActive: true,
    });

    assert.ok(market.length >= 4, `Expected >= 4 mid-season candidates at tier ${tier}`);
    const seenLastClubs = new Set<string>();
    for (const coach of market) {
      assert.ok(coach.lastClub && coach.lastClub.length > 0, `Mid-season coach ${coach.name} missing lastClub`);
      assert.ok(
        typeof coach.lastClubTier === 'number' &&
          coach.lastClubTier >= minTier &&
          coach.lastClubTier <= maxTier,
        `Coach ${coach.name} lastClubTier=${coach.lastClubTier} out of [${minTier}, ${maxTier}]`
      );
      assert.notEqual(coach.lastClub, '1. FC Magdeburg');
      assert.equal(
        seenLastClubs.has(coach.lastClub),
        false,
        `Duplicate lastClub "${coach.lastClub}" in the same mid-season shortlist`
      );
      seenLastClubs.add(coach.lastClub);
    }
  }
});
