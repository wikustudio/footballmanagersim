import assert from 'node:assert/strict';
import test from 'node:test';
import { getLeagueInfo, localizeLeagueNameForMod, REAL_LEAGUE_NAMES } from './gameConstants';
import { classifyTrophyHistoryName } from '../utils/trophyCollection';

test('getLeagueInfo returns authentic real-world league names when Real-Name Mod is ON and unlicensed names when OFF', () => {
  // Mod OFF preserves base unlicensed names
  assert.equal(getLeagueInfo(1, 'ENG', undefined, false).name, 'English Premier Div');
  assert.equal(getLeagueInfo(2, 'ENG', undefined, false).name, 'English Championship');
  assert.equal(getLeagueInfo(3, 'ENG', undefined, false).name, 'English League One');
  assert.equal(getLeagueInfo(4, 'ENG', undefined, false).name, 'English League Two');
  assert.equal(getLeagueInfo(5, 'ENG', undefined, false).name, 'National Premier');
  assert.equal(getLeagueInfo(6, 'ENG', undefined, false).name, 'National North/South');
  assert.equal(getLeagueInfo(7, 'ENG', undefined, false).name, 'Regional Premier');

  // Mod ON swaps to real-world league names
  assert.equal(getLeagueInfo(1, 'ENG', undefined, true).name, 'Premier League');
  assert.equal(getLeagueInfo(2, 'ENG', undefined, true).name, 'EFL Championship');
  assert.equal(getLeagueInfo(3, 'ENG', undefined, true).name, 'EFL League One');
  assert.equal(getLeagueInfo(4, 'ENG', undefined, true).name, 'EFL League Two');
  assert.equal(getLeagueInfo(5, 'ENG', undefined, true).name, 'National League');
  assert.equal(getLeagueInfo(6, 'ENG', undefined, true).name, 'National League North/South');
  assert.equal(getLeagueInfo(7, 'ENG', undefined, true).name, 'Regional Premier Divisions');

  // Other updated nations
  assert.equal(getLeagueInfo(1, 'ESP', undefined, true).name, 'LaLiga');
  assert.equal(getLeagueInfo(2, 'ESP', undefined, true).name, 'LaLiga Hypermotion');
  assert.equal(getLeagueInfo(1, 'GER', undefined, true).name, 'Bundesliga');
  assert.equal(getLeagueInfo(1, 'POR', undefined, true).name, 'Liga Portugal');
  assert.equal(getLeagueInfo(1, 'ECU', undefined, true).name, 'LigaPro Serie A');
  assert.equal(getLeagueInfo(2, 'ECU', undefined, true).name, 'LigaPro Serie B');
  assert.equal(getLeagueInfo(1, 'ARG', undefined, true).name, 'Liga Profesional');
  assert.equal(getLeagueInfo(1, 'AUS', undefined, true).name, 'A-League Men');
});

test('localizeLeagueNameForMod rewrites persisted history & trophy strings without mangling unrelated countries', () => {
  assert.equal(localizeLeagueNameForMod('English Premier Div', false), 'English Premier Div');
  assert.equal(localizeLeagueNameForMod('English Premier Div', true), 'Premier League');
  assert.equal(localizeLeagueNameForMod('English Premier Div Title', true), 'Premier League Title');
  assert.equal(localizeLeagueNameForMod('English Championship', true), 'EFL Championship');
  assert.equal(localizeLeagueNameForMod('National Premier', true), 'National League');
  assert.equal(localizeLeagueNameForMod('National North/South', true), 'National League North/South');
  assert.equal(localizeLeagueNameForMod('La Liga', true), 'LaLiga');
  assert.equal(localizeLeagueNameForMod('Segunda División', true), 'LaLiga Hypermotion');
  assert.equal(localizeLeagueNameForMod('1. Bundesliga', true), 'Bundesliga');
  assert.equal(localizeLeagueNameForMod('Primeira Liga', true), 'Liga Portugal');
  // Do NOT accidentally rename Paraguay/Chile Primera División
  assert.equal(
    localizeLeagueNameForMod('Primera División de Paraguay', true),
    'Primera División de Paraguay'
  );
  assert.equal(
    localizeLeagueNameForMod('Primera División de Chile', true),
    'Primera División de Chile'
  );
});

test('classifyTrophyHistoryName accurately buckets all Real-Name Mod league titles', () => {
  for (const [country, tiers] of Object.entries(REAL_LEAGUE_NAMES)) {
    for (const [tierStr, name] of Object.entries(tiers)) {
      const tier = Number(tierStr);
      const bucket = classifyTrophyHistoryName(`${name} Title`);
      if (tier === 1) {
        assert.equal(bucket, 'bl', `${country} T1 "${name}" should classify as top-flight 'bl'`);
      } else {
        assert.equal(bucket, 'lower', `${country} T${tier} "${name}" should classify as 'lower'`);
      }
    }
  }
});
