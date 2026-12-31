import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMatchMomentum,
  computePreMatchPreview,
  extractRecentForm,
} from './matchdayPreview';

test('extractRecentForm returns up to 5 latest completed match tokens oldest-to-newest', () => {
  const schedule = [
    { userGoals: 2, oppGoals: 1 },
    { userGoals: 1, oppGoals: 1 },
    { userGoals: 0, oppGoals: 2 },
    { userGoals: 3, oppGoals: 0 },
    { userGoals: 1, oppGoals: 0 },
    { userGoals: 2, oppGoals: 2 },
    { userGoals: 4, oppGoals: 0 }, // unplayed beyond playedMatchdays=6
  ];
  assert.deepEqual(extractRecentForm(schedule, 6, 5), ['D', 'L', 'W', 'W', 'D']);
  assert.deepEqual(extractRecentForm(schedule, 0, 5), []);
});

test('computePreMatchPreview detects iconic derbies and blocks cross-country or reserve false positives', () => {
  const derby = computePreMatchPreview({
    club: { id: 1, name: 'Borussia Dortmund', country: 'GER', tier: 1, baseOvr: 84 },
    opponent: { id: 2, name: 'FC Schalke 04', country: 'GER', tier: 1, baseOvr: 76 },
    year: 2027,
    standings: [
      { id: 1, name: 'Borussia Dortmund', pts: 42, isUser: true },
      { id: 2, name: 'FC Schalke 04', pts: 28 },
    ],
    schedule: [],
    playedMatchdays: 18,
    totalMatchdays: 34,
  });
  assert.equal(derby.isDerby, true);
  assert.equal(derby.stakesTone, 'derby');
  assert.equal(derby.derbyName, 'Revierderby');
  assert.equal(derby.rankGapText, '#1 vs #2');
  assert.equal(derby.pointsGapText, '+14 pts ahead');

  // Reserve team must NOT inherit iconic senior derby
  const reserveFalseMatch = computePreMatchPreview({
    club: { id: 10, name: 'Borussia Dortmund II', country: 'GER', tier: 3, baseOvr: 66 },
    opponent: { id: 2, name: 'FC Schalke 04', country: 'GER', tier: 2, baseOvr: 74 },
    year: 2027,
    standings: [],
    schedule: [],
    playedMatchdays: 5,
    totalMatchdays: 38,
  });
  assert.equal(reserveFalseMatch.isDerby, false);
  assert.equal(reserveFalseMatch.derbyName, null);

  // Cross-country fixture must NOT trigger domestic derby, and MD 1 must omit fake #1 vs #2 rankings
  const crossCountry = computePreMatchPreview({
    club: { id: 1, name: 'Liverpool', country: 'ENG', tier: 1, baseOvr: 86 },
    opponent: { id: 99, name: 'Liverpool Montevideo', country: 'URU', tier: 1, baseOvr: 70 },
    year: 2027,
    standings: [
      { id: 1, name: 'Liverpool', pts: 0, isUser: true },
      { id: 99, name: 'Liverpool Montevideo', pts: 0 },
    ],
    schedule: [],
    playedMatchdays: 0,
    totalMatchdays: 38,
  });
  assert.equal(crossCountry.isDerby, false);
  assert.equal(crossCountry.stakesLabel, 'Season Opener');
  assert.equal(crossCountry.rankGapText, null);
});

test('computePreMatchPreview classifies late-season title and relegation 6-pointers accurately', () => {
  const standings = Array.from({ length: 18 }, (_, i) => ({
    id: i + 1,
    name: `Club ${i + 1}`,
    pts: 55 - i * 2,
    isUser: i === 1,
  }));

  const titleClash = computePreMatchPreview({
    club: { id: 2, name: 'Club 2', country: 'GER', tier: 1, baseOvr: 82 },
    opponent: { id: 1, name: 'Club 1', country: 'GER', tier: 1, baseOvr: 84 },
    year: 2027,
    standings,
    schedule: [],
    playedMatchdays: 26,
    totalMatchdays: 34,
  });
  assert.equal(titleClash.stakesLabel, 'Title 6-Pointer');
  assert.equal(titleClash.stakesTone, 'title');

  const relStandings = Array.from({ length: 18 }, (_, i) => ({
    id: i + 1,
    name: `Club ${i + 1}`,
    pts: 55 - i * 2,
    isUser: i === 15,
  }));
  const relClash = computePreMatchPreview({
    club: { id: 16, name: 'Club 16', country: 'ENG', tier: 3, baseOvr: 64 },
    opponent: { id: 17, name: 'Club 17', country: 'ENG', tier: 3, baseOvr: 63 },
    year: 2027,
    standings: relStandings,
    schedule: [],
    playedMatchdays: 34,
    totalMatchdays: 46,
  });
  assert.equal(relClash.stakesLabel, 'Relegation Fight');
  assert.equal(relClash.stakesTone, 'relegation');
});

test('computeMatchMomentum responds cleanly to score, venue, and match progression', () => {
  const winningHome = computeMatchMomentum({
    outcome: { matchday: 12, isHome: true, opponentId: 5, userGoals: 3, oppGoals: 0, opponentOvr: 75 },
    subTick: 2,
    userOvr: 82,
    tactic: 'Gegenpress',
  });
  assert.equal(winningHome.favorsUser, true);
  assert.ok(winningHome.homePct > 65);
  assert.equal(winningHome.homePct + winningHome.awayPct, 100);
  assert.equal(winningHome.label, 'Dominant Spell');

  const losingAway = computeMatchMomentum({
    outcome: { matchday: 12, isHome: false, opponentId: 5, userGoals: 0, oppGoals: 3, opponentOvr: 85 },
    subTick: 2,
    userOvr: 75,
    tactic: 'Counter',
  });
  assert.equal(losingAway.favorsUser, false);
  assert.ok(losingAway.awayPct > 65);
  assert.equal(losingAway.label, 'Under Siege');
});
