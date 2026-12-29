import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ICONIC_DERBIES,
  RIVAL_DRIFT_SEASONS_THRESHOLD,
  arrangeDivisionFixtureOrder,
  computeDerbyAttendanceBoost,
  computeRivalryStory,
  evaluateOrganicRivalryEvolution,
  findIconicDerbyMatch,
  getLiveSimStepDurationMs,
  matchIconicDerbyBetweenClubs,
  recordDerbyOutcome,
  resolveDerbyName,
} from './rivalryEngine';
import {
  evaluateSeasonFanCultureIncident,
  getCountryFanCulture,
  shouldShow3DPyro,
} from './fanCultureEngine';
import {
  getHalftimeTacticalOptions,
  resolveSecondHalfAfterHalftimeCall,
  shouldPauseForHalftimeCall,
  simulateFirstHalf,
} from './halftimeTacticsEngine';
import { assignRival } from '../utils/rivalHelpers';
import { Club } from '../types';

test('iconic real-world derbies pair authentically across nations and aliases', () => {
  const sampleClubs: Club[] = [
    { id: 1, name: 'Borussia Dortmund', tier: 1, baseOvr: 84, color: '#FDE100', stadium: 81365, country: 'GER' },
    { id: 2, name: 'FC Schalke 04', tier: 2, baseOvr: 73, color: '#004D9D', stadium: 62271, country: 'GER' },
    { id: 3, name: 'Barcelona SC', tier: 1, baseOvr: 74, color: '#FDE100', stadium: 59283, country: 'ECU' },
    { id: 4, name: 'CS Emelec', tier: 1, baseOvr: 72, color: '#0055A4', stadium: 40020, country: 'ECU' },
    { id: 5, name: 'North London Red', tier: 1, baseOvr: 86, color: '#EF0107', stadium: 60704, country: 'ENG' },
    { id: 6, name: 'North East London', tier: 1, baseOvr: 83, color: '#132257', stadium: 62850, country: 'ENG' },
    { id: 7, name: 'Boca Juniors', tier: 1, baseOvr: 81, color: '#0038A8', stadium: 54000, country: 'ARG' },
    { id: 8, name: 'River Plate', tier: 1, baseOvr: 82, color: '#E31B23', stadium: 84567, country: 'ARG' },
  ];

  const revier = findIconicDerbyMatch(sampleClubs[0], sampleClubs);
  assert.equal(revier?.derbyName, 'Revierderby');
  assert.equal(revier?.rival.id, 2);

  const astillero = assignRival(sampleClubs[2], sampleClubs);
  assert.equal(astillero.derbyName, 'Clásico del Astillero');
  assert.equal(astillero.name, 'CS Emelec');

  const northLondon = assignRival(sampleClubs[4], sampleClubs);
  assert.equal(northLondon.derbyName, 'North London Derby');
  assert.equal(northLondon.name, 'North East London');

  const superclasico = resolveDerbyName('Boca Juniors', 'River Plate', 'ARG');
  assert.equal(superclasico, 'Superclásico');
});

test('rivalry streak tracker evolves titles from Fresh -> Derby King -> Nemesis -> Curse Breaker', () => {
  let rival: NonNullable<import('../types').GameState['currentRival']> = {
    id: 2,
    name: 'FC Schalke 04',
    wins: 0,
    draws: 0,
    losses: 0,
    derbyName: 'Revierderby',
    descEn: 'Ruhr derby',
    descDe: 'Ruhr derby',
  };

  assert.equal(computeRivalryStory(rival, 'Borussia Dortmund', 'GER', 2026).rivalryTitle, 'Fresh Rivalry');

  for (let i = 0; i < 3; i++) {
    rival = recordDerbyOutcome(rival, { result: 'W', userGoals: 2, oppGoals: 0, year: 2026 + i }).updated;
  }
  const kingStory = computeRivalryStory(rival, 'Borussia Dortmund', 'GER', 2028);
  assert.equal(kingStory.rivalryTitle, 'Derby King');
  assert.equal(kingStory.streakText, '3-Match Win Streak');
  assert.deepEqual(kingStory.recentResults, ['W', 'W', 'W']);

  // Now lose 3 straight -> Historical Nemesis
  for (let i = 0; i < 3; i++) {
    rival = recordDerbyOutcome(rival, { result: 'L', userGoals: 1, oppGoals: 3, year: 2029 + i }).updated;
  }
  const nemesisStory = computeRivalryStory(rival, 'Borussia Dortmund', 'GER', 2031);
  assert.equal(nemesisStory.rivalryTitle, 'Historical Nemesis');
  assert.equal(nemesisStory.tone, 'nemesis');

  // Win next -> Curse Breaker!
  const breakRes = recordDerbyOutcome(rival, { result: 'W', userGoals: 3, oppGoals: 1, year: 2032 });
  assert.equal(breakRes.brokeNemesisCurse, true);
  const brokenStory = computeRivalryStory(breakRes.updated, 'Borussia Dortmund', 'GER', 2032);
  assert.equal(brokenStory.rivalryTitle, 'Curse Breaker');
  assert.equal(brokenStory.lastMeetingText, 'Last meeting: 3–1 (W · 2032)');
});

test('lower-league derbies get larger attendance boost and 1.0–1.5s slowed simulation beat', () => {
  const tier5Boost = computeDerbyAttendanceBoost({ tier: 5, baseAttendance: 1200, stadiumCapacity: 4000 });
  const tier1Boost = computeDerbyAttendanceBoost({ tier: 1, baseAttendance: 45000, stadiumCapacity: 55000 });

  assert.ok(tier5Boost.boostPct >= 50, `Expected strong lower-league boost, got ${tier5Boost.boostPct}%`);
  assert.ok(tier5Boost.boostedAttendance >= 3120);
  assert.ok(tier1Boost.boostedAttendance <= 55000);
  assert.ok(tier5Boost.boostPct > tier1Boost.boostPct);

  const derbyNormalMs = getLiveSimStepDurationMs({ isDerby: true, isFastMode: false });
  const derbyFastMs = getLiveSimStepDurationMs({ isDerby: true, isFastMode: true });
  assert.equal(derbyNormalMs, 1500);
  assert.equal(derbyFastMs, 1150);
  assert.ok(derbyNormalMs >= 1000 && derbyNormalMs <= 1500, `Expected 1000..1500ms, got ${derbyNormalMs}`);
  assert.ok(derbyFastMs >= 1000 && derbyFastMs <= 1500, `Expected 1000..1500ms in 2X, got ${derbyFastMs}`);
  assert.equal(getLiveSimStepDurationMs({ isDerby: false, isFastMode: false }), 105);
  assert.equal(getLiveSimStepDurationMs({ isDerby: false, isFastMode: true }), 42);
});

test('active arch-rival fixture sits in mid-half window and organic rivalry evolution forges new arch rivals after 3+ seasons apart', () => {
  // Verify iconic match helper still resolves unmodded aliases accurately
  assert.equal(matchIconicDerbyBetweenClubs('Prussia Dortmund', 'Bavaria München', 'GER')?.derbyName, 'Der Klassiker');
  assert.equal(matchIconicDerbyBetweenClubs('Prussia Dortmund', 'TSV 1860 München', 'GER'), null);
  assert.equal(matchIconicDerbyBetweenClubs('Hanseat Hamburg', 'Kiez Hamburg St. Pauli', 'GER')?.derbyName, 'Hamburger Stadtderby');

  const peers = Array.from({ length: 17 }, (_, i) => ({
    id: 100 + i,
    name: i === 16 ? 'Knappen Gelsenkirchen' : `Club ${i}`,
  }));
  const rival = { id: 116, name: 'Knappen Gelsenkirchen' };

  for (let yr = 2026; yr <= 2035; yr++) {
    const ordered = arrangeDivisionFixtureOrder(peers, 'Prussia Dortmund', 'GER', rival, yr);
    assert.equal(ordered.length, 17);
    const schalkeIdx = ordered.findIndex((c) => c.id === 116);
    assert.ok(
      schalkeIdx >= 3 && schalkeIdx <= 13,
      `Year ${yr}: Active arch-rival index ${schalkeIdx} should land in mid-half window 3..13 (MD 4..14)`
    );
  }

  // Organic rivalry evolution: Dortmund (Tier 1) & Schalke (Tier 2) drift apart
  const dortmund: Club = { id: 3, name: 'Prussia Dortmund', tier: 1, baseOvr: 86, color: '#FDE100', stadium: 81365, country: 'GER' };
  const schalke: Club = { id: 28, name: 'Knappen Gelsenkirchen', tier: 2, baseOvr: 74, color: '#004B93', stadium: 62271, country: 'GER' };
  const bayern: Club = { id: 1, name: 'Bavaria München', tier: 1, baseOvr: 92, color: '#DC052D', stadium: 75024, country: 'GER' };
  const leverkusen: Club = { id: 2, name: 'SV Leverkusen 04', tier: 1, baseOvr: 84, color: '#E32219', stadium: 30210, country: 'GER' };
  const allClubs = [dortmund, schalke, bayern, leverkusen];

  let activeRival: NonNullable<import('../types').GameState['currentRival']> = {
    id: 28,
    name: 'Knappen Gelsenkirchen',
    wins: 4,
    draws: 1,
    losses: 2,
    derbyName: 'Revierderby',
    descEn: 'Ruhr derby',
    descDe: 'Ruhr derby',
    seasonsApart: 0,
  };

  // Seasons 1 & 2 apart: stay faithful to historic rival without replacing prematurely
  assert.equal(RIVAL_DRIFT_SEASONS_THRESHOLD, 3);
  const yr1 = evaluateOrganicRivalryEvolution({
    userClub: dortmund,
    currentRival: activeRival,
    rivalIsPaused: true,
    nextTier: 1,
    userFinalPos: 2,
    allClubs,
    livingTiers: { 3: 1, 28: 2, 1: 1, 2: 1 },
    completedYear: 2026,
  });
  assert.equal(yr1.forgedNewRival, false);
  assert.equal(yr1.updatedRival.id, 28);
  assert.equal(yr1.updatedRival.seasonsApart, 1);

  const yr2 = evaluateOrganicRivalryEvolution({
    userClub: dortmund,
    currentRival: yr1.updatedRival,
    rivalIsPaused: true,
    nextTier: 1,
    userFinalPos: 2,
    allClubs,
    livingTiers: { 3: 1, 28: 2, 1: 1, 2: 1 },
    completedYear: 2027,
  });
  assert.equal(yr2.forgedNewRival, false);
  assert.equal(yr2.updatedRival.seasonsApart, 2);

  // If Schalke promotes back to Tier 1 before season 3 completes, separation resets to 0
  const reunion = evaluateOrganicRivalryEvolution({
    userClub: dortmund,
    currentRival: yr2.updatedRival,
    rivalIsPaused: true,
    nextTier: 1,
    userFinalPos: 2,
    allClubs,
    livingTiers: { 3: 1, 28: 1, 1: 1, 2: 1 },
    completedYear: 2028,
  });
  assert.equal(reunion.forgedNewRival, false);
  assert.equal(reunion.updatedRival.id, 28);
  assert.equal(reunion.updatedRival.seasonsApart, 0);

  // Season 3 apart -> organically forges Der Klassiker vs Bavaria München!
  const yr3 = evaluateOrganicRivalryEvolution({
    userClub: dortmund,
    currentRival: yr2.updatedRival,
    rivalIsPaused: true,
    nextTier: 1,
    userFinalPos: 2,
    allClubs,
    livingTiers: { 3: 1, 28: 2, 1: 1, 2: 1 },
    completedYear: 2028,
  });
  assert.equal(yr3.forgedNewRival, true);
  assert.equal(yr3.previousRivalName, 'Knappen Gelsenkirchen');
  assert.equal(yr3.updatedRival.name, 'Bavaria München');
  assert.equal(yr3.updatedRival.derbyName, 'Der Klassiker');
  assert.equal(yr3.updatedRival.wins, 0);
  assert.equal(yr3.updatedRival.seasonsApart, 0);

  // Close-competitor forging when no iconic derby exists in current tier (skips reserve clubs)
  const underdog: Club = { id: 50, name: 'SC Paderborn 07', tier: 1, baseOvr: 80, color: '#005CA9', stadium: 15000, country: 'GER' };
  const oldTier4Rival: Club = { id: 99, name: 'SV Lippstadt', tier: 4, baseOvr: 55, color: '#000000', stadium: 4000, country: 'GER' };
  const titleFoe: Club = { id: 51, name: 'VfL Stuttgart', tier: 1, baseOvr: 81, color: '#E32219', stadium: 60449, country: 'GER' };
  const midTable: Club = { id: 52, name: 'FSV Mainz 05', tier: 1, baseOvr: 74, color: '#C8102E', stadium: 33305, country: 'GER' };
  const reserveTeam: Club = { id: 53, name: 'Bavaria München II', tier: 1, baseOvr: 80, color: '#DC052D', stadium: 10000, country: 'GER', isReserve: true };

  const forgedFromTable = evaluateOrganicRivalryEvolution({
    userClub: underdog,
    currentRival: {
      id: 99,
      name: 'SV Lippstadt',
      wins: 2,
      draws: 0,
      losses: 0,
      derbyName: 'Regional Derby',
      descEn: 'Old derby',
      descDe: 'Old derby',
      seasonsApart: 2,
    },
    rivalIsPaused: true,
    nextTier: 1,
    userFinalPos: 1,
    divisionTablePeers: [
      { id: 50, name: 'SC Paderborn 07', pos: 1, pts: 76 },
      { id: 51, name: 'VfL Stuttgart', pos: 2, pts: 74 },
      { id: 52, name: 'FSV Mainz 05', pos: 11, pts: 42 },
    ],
    allClubs: [underdog, oldTier4Rival, titleFoe, midTable, reserveTeam],
    completedYear: 2031,
  });
  assert.equal(forgedFromTable.forgedNewRival, true);
  assert.equal(forgedFromTable.updatedRival.name, 'VfL Stuttgart');
  assert.equal(forgedFromTable.updatedRival.derbyName, 'Title Rivalry');
});

test('country-authentic fan culture blocks pyro fines/visuals in ENG/USA/CAN/JPN/AUS while enabling GER/ITA/ARG/ECU/POL', () => {
  for (const strictCountry of ['ENG', 'USA', 'CAN', 'JPN', 'AUS', 'SCO', 'WAL', 'KOR', 'ESP']) {
    const profile = getCountryFanCulture(strictCountry);
    assert.equal(profile.allowsPyroFines, false, `${strictCountry} must not allow routine pyro fines`);
    assert.equal(profile.allowsPyroVisuals, false, `${strictCountry} must not render routine 3D pyro`);
    assert.equal(
      shouldShow3DPyro({ country: strictCountry, stadiumPolicy: 'ultras', isDerby: true, isMatchdayActive: true }),
      false
    );

    // Even with rng returning 0 (always trigger), incident is NEVER a pyro fine
    const inc = evaluateSeasonFanCultureIncident({
      country: strictCountry,
      tier: 1,
      year: 2027,
      stadiumPolicy: 'ultras',
      hadDerbyThisSeason: true,
      derbyName: 'North London Derby',
      rivalName: 'Tottenham',
      clubName: 'Arsenal',
      rng: () => 0.05,
    });
    assert.ok(inc !== null);
    assert.equal(inc.isPyroFine, false);
  }

  for (const pyroCountry of ['GER', 'ITA', 'ARG', 'BRA', 'ECU', 'POL', 'TUR', 'NED', 'FRA', 'NOR', 'SWE', 'DEN', 'SVK', 'IDN', 'PER', 'BOL', 'PAR']) {
    const profile = getCountryFanCulture(pyroCountry);
    assert.equal(profile.allowsPyroFines, true, `${pyroCountry} should allow pyro fines`);
    assert.equal(profile.allowsPyroVisuals, true, `${pyroCountry} should allow 3D pyro visuals`);
    assert.equal(
      shouldShow3DPyro({ country: pyroCountry, stadiumPolicy: 'ultras', isDerby: true, isMatchdayActive: true }),
      true
    );

    const inc = evaluateSeasonFanCultureIncident({
      country: pyroCountry,
      tier: 1,
      year: 2027,
      stadiumPolicy: 'ultras',
      hadDerbyThisSeason: true,
      derbyName: 'Revierderby',
      rivalName: 'Schalke',
      clubName: 'Dortmund',
      rng: () => 0.05,
    });
    assert.ok(inc !== null);
    assert.equal(inc.isPyroFine, true);
    assert.ok(inc.fineK > 0);
  }
});

test('halftime tactical calls pause ONLY on Cup Finals, Continental Finals, and Decision Days', () => {
  assert.equal(shouldPauseForHalftimeCall({ kind: 'cup', round: 'quarter' }), false);
  assert.equal(shouldPauseForHalftimeCall({ kind: 'cup', round: 'semi' }), false);
  assert.equal(shouldPauseForHalftimeCall({ kind: 'cup', round: 'final' }), true);
  assert.equal(shouldPauseForHalftimeCall({ kind: 'decision_day', isTwoLegged: false }), true);
  assert.equal(shouldPauseForHalftimeCall({ kind: 'decision_day', isTwoLegged: true, currentLeg: 1 }), false);
  assert.equal(shouldPauseForHalftimeCall({ kind: 'decision_day', isTwoLegged: true, currentLeg: 2 }), true);

  const optsTrailing = getHalftimeTacticalOptions(-1, true);
  assert.equal(optsTrailing.length, 3);
  assert.deepEqual(optsTrailing.map((o) => o.id), ['hold_shape', 'push_higher', 'lock_down']);

  // Verify push_higher increases 2nd half goal scoring rate vs lock_down statistically
  let pushGoals = 0;
  let lockGoalsConceded = 0;
  let pushGoalsConceded = 0;
  let lockGoals = 0;
  let seed = 42;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const fh = simulateFirstHalf({ ovrDiff: 0, userClubName: 'Club A', oppClubName: 'Club B', rng: detRng });
  assert.ok(fh.meGoals >= 0 && fh.meGoals <= 3);

  for (let i = 0; i < 400; i++) {
    const p = resolveSecondHalfAfterHalftimeCall({
      firstHalfMe: 1,
      firstHalfOpp: 1,
      ovrDiff: 0,
      call: 'push_higher',
      isKnockout: false,
      userClubName: 'Club A',
      oppClubName: 'Club B',
      rng: detRng,
    });
    pushGoals += p.finalMe - 1;
    pushGoalsConceded += p.finalOpp - 1;

    const l = resolveSecondHalfAfterHalftimeCall({
      firstHalfMe: 1,
      firstHalfOpp: 0,
      ovrDiff: 0,
      call: 'lock_down',
      isKnockout: false,
      userClubName: 'Club A',
      oppClubName: 'Club B',
      rng: detRng,
    });
    lockGoals += l.finalMe - 1;
    lockGoalsConceded += l.finalOpp;
  }

  assert.ok(pushGoals > lockGoals, `push_higher (${pushGoals}) should score more than lock_down (${lockGoals})`);
  assert.ok(
    lockGoalsConceded < pushGoalsConceded,
    `lock_down (${lockGoalsConceded}) should concede fewer than push_higher (${pushGoalsConceded})`
  );
});

test('all 36 playable countries carry at least 4 authentic derbies and key fixtures resolve accurately', () => {
  const countsByCountry = new Map<string, number>();
  for (const d of ICONIC_DERBIES) {
    countsByCountry.set(d.country, (countsByCountry.get(d.country) || 0) + 1);
  }
  assert.equal(countsByCountry.size, 36, `Expected derbies across all 36 countries, got ${countsByCountry.size}`);
  for (const [cc, count] of countsByCountry.entries()) {
    assert.ok(count >= 4, `${cc} should have >= 4 derbies, got ${count}`);
  }
  assert.ok(ICONIC_DERBIES.length >= 210, `Expected >= 210 total derbies, got ${ICONIC_DERBIES.length}`);

  // Key fixed & added derbies
  assert.equal(matchIconicDerbyBetweenClubs('Real Madrid', 'Atlético de Madrid', 'ESP')?.derbyName, 'El Derbi Madrileño');
  assert.equal(matchIconicDerbyBetweenClubs('Celta de Vigo', 'Deportivo de La Coruña', 'ESP')?.derbyName, 'Derbi Gallego');
  assert.equal(matchIconicDerbyBetweenClubs('Sporting de Gijón', 'Real Oviedo', 'ESP')?.derbyName, 'Derbi Asturiano');
  assert.equal(matchIconicDerbyBetweenClubs('Valencia CF', 'Levante UD', 'ESP')?.derbyName, 'Derbi del Turia');
  assert.equal(matchIconicDerbyBetweenClubs("Newell's Old Boys", 'Rosario Central', 'ARG')?.derbyName, 'Clásico Rosarino');
  assert.equal(matchIconicDerbyBetweenClubs('LDU Quito', 'SD Aucas', 'ECU')?.derbyName, 'Superclásico de Quito');
  assert.equal(matchIconicDerbyBetweenClubs('Persebaya Surabaya', 'Arema FC', 'IDN')?.derbyName, 'Derbi Jawa Timur');
  assert.equal(matchIconicDerbyBetweenClubs('Sydney FC', 'Melbourne Victory', 'AUS')?.derbyName, 'Big Blue');
});

