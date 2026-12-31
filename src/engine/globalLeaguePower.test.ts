import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAiClubOvrCeiling,
  getCupOpponentOvrCeiling,
  clampAiClubOvr,
  getEffectiveClubOvrCeiling,
  applyLeagueCeilingToOvrGain,
  getDeepTierActionOvrCap,
} from './globalLeaguePower';
import { simulateAiLeagues } from './simulateAiLeagues';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import { COUNTRY_LEAGUES } from '../data/gameConstants';
import type { Club } from '../types';

const avgT1 = (clubs: Club[], country: string, tier = 1): number => {
  const list = clubs.filter((c) => c.country === country && c.tier === tier);
  assert.ok(list.length > 0, `Missing clubs for ${country}:${tier}`);
  return list.reduce((s, c) => s + (c.baseOvr || 0), 0) / list.length;
};

test('country-scoped AI ceilings enforce global hierarchy from Big-5 to SCO/APAC/CAN/WAL and scale by tier', () => {
  // APAC / AFC apex (protected giant) vs non-giant ceilings
  assert.equal(getAiClubOvrCeiling('JPN', 1, { isProtectedGiant: true }), 82);
  assert.equal(getAiClubOvrCeiling('KOR', 1, { isProtectedGiant: true }), 81);
  assert.equal(getAiClubOvrCeiling('AUS', 1, { isProtectedGiant: true }), 76);
  assert.equal(getAiClubOvrCeiling('IDN', 1, { isProtectedGiant: true }), 71);
  assert.equal(getAiClubOvrCeiling('IND', 1, { isProtectedGiant: true }), 70);

  // Scotland (Old Firm 84, rest ~81) & Developing leagues (CAN 72, WAL 63)
  assert.equal(getAiClubOvrCeiling('SCO', 1, { isProtectedGiant: true }), 84);
  assert.equal(getAiClubOvrCeiling('SCO', 1, { isProtectedGiant: false }), 81);
  assert.equal(getAiClubOvrCeiling('CAN', 1, { isProtectedGiant: true }), 72);
  assert.equal(getAiClubOvrCeiling('WAL', 1, { isProtectedGiant: true }), 63);
  assert.equal(getAiClubOvrCeiling('WAL', 1, { isProtectedGiant: false }), 61);

  // Big 5 protected vs non-protected organic drift
  assert.equal(getAiClubOvrCeiling('ENG', 1, { isProtectedGiant: true }), 96);
  assert.equal(getAiClubOvrCeiling('ENG', 1, { isProtectedGiant: false }), 94);
  assert.equal(getAiClubOvrCeiling('ESP', 1, { isProtectedGiant: true }), 96);
  assert.equal(getAiClubOvrCeiling('ITA', 1, { isProtectedGiant: false }), 94);

  // Lower tiers stay strictly below tier 1 and decay cleanly through amateur Tiers 4–11
  for (const cc of ['ENG', 'GER', 'BRA', 'USA', 'SCO', 'JPN', 'AUS', 'CAN', 'WAL']) {
    const t1 = getAiClubOvrCeiling(cc, 1);
    const t2 = getAiClubOvrCeiling(cc, 2);
    const t3 = getAiClubOvrCeiling(cc, 3);
    const t4 = getAiClubOvrCeiling(cc, 4);
    assert.ok(t2 < t1, `${cc} T2 ceiling (${t2}) must be < T1 (${t1})`);
    assert.ok(t3 < t2, `${cc} T3 ceiling (${t3}) must be < T2 (${t2})`);
    assert.ok(t4 < t3, `${cc} T4 ceiling (${t4}) must be < T3 (${t3})`);
  }
  for (let tier = 5; tier <= 11; tier++) {
    assert.ok(
      getAiClubOvrCeiling('GER', tier) < getAiClubOvrCeiling('GER', tier - 1),
      `GER T${tier} ceiling must be strictly below T${tier - 1}`
    );
  }

  assert.equal(clampAiClubOvr(99, 'JPN', 1, { isProtectedGiant: true }), 82);
  assert.equal(clampAiClubOvr(99, 'SCO', 1, { isProtectedGiant: true }), 84);
  assert.equal(clampAiClubOvr(99, 'AUS', 1, { isProtectedGiant: true }), 76);
  assert.equal(clampAiClubOvr(99, 'WAL', 1, { isProtectedGiant: true }), 63);
});

test('dynamic league ceilings cap user clubs realistically in SCO/WAL/APAC while keeping Big-5 open to 99', () => {
  // Scotland: Celtic/Rangers stature reaches 84 base, 85 with CL pull; smaller club caps ~82 max
  const celticBase = getEffectiveClubOvrCeiling({ country: 'SCO', tier: 1, stadium: 60411, fanBase: 7600000, isManaged: true });
  const celticCl = getEffectiveClubOvrCeiling({ country: 'SCO', tier: 1, stadium: 60411, fanBase: 7600000, euroStatus: 'CL', isManaged: true });
  const heartsBase = getEffectiveClubOvrCeiling({ country: 'SCO', tier: 1, stadium: 19852, fanBase: 2700000, isManaged: true });
  assert.equal(celticBase.ceiling, 84);
  assert.equal(celticCl.ceiling, 85);
  assert.ok(heartsBase.ceiling >= 80 && heartsBase.ceiling <= 83, `Expected SCO non-giant ceiling 80-83, got ${heartsBase.ceiling}`);

  // Wales: caps at 61-64 max even with CL qualification
  const tnsCl = getEffectiveClubOvrCeiling({ country: 'WAL', tier: 1, stadium: 3000, fanBase: 600000, euroStatus: 'CL', isManaged: true });
  assert.ok(tnsCl.ceiling >= 62 && tnsCl.ceiling <= 64, `Expected WAL apex ceiling 62-64, got ${tnsCl.ceiling}`);

  // Big-5 managed clubs remain uncapped up to 99
  assert.equal(getEffectiveClubOvrCeiling({ country: 'ENG', tier: 1, isManaged: true }).ceiling, 99);
  assert.equal(getEffectiveClubOvrCeiling({ country: 'GER', tier: 1, isManaged: true }).ceiling, 99);

  // Soft resistance & hard stop without touching negative/flop deltas
  const atCap = applyLeagueCeilingToOvrGain(85, 4, { country: 'SCO', tier: 1, stadium: 60411, fanBase: 7600000, euroStatus: 'CL' });
  assert.equal(atCap.adjustedGain, 0);
  assert.equal(atCap.cappedByLeague, true);

  const nearCap = applyLeagueCeilingToOvrGain(83, 4, { country: 'SCO', tier: 1, stadium: 60411, fanBase: 7600000, euroStatus: 'CL' });
  assert.equal(nearCap.softResisted, true);
  assert.ok(nearCap.adjustedGain >= 1 && nearCap.adjustedGain <= 2);

  const flop = applyLeagueCeilingToOvrGain(85, -2, { country: 'SCO', tier: 1, stadium: 60411, fanBase: 7600000, euroStatus: 'CL' });
  assert.equal(flop.adjustedGain, -2);
  assert.equal(flop.cappedByLeague, false);
});

test('Cup World Cup opponent ceilings prevent 95-99 smaller/APAC finalists', () => {
  assert.ok(getCupOpponentOvrCeiling('JPN', 1, true) <= 84);
  assert.ok(getCupOpponentOvrCeiling('KOR', 1, true) <= 83);
  assert.ok(getCupOpponentOvrCeiling('AUS', 1, true) <= 78);
  assert.ok(getCupOpponentOvrCeiling('IDN', 1, true) <= 73);
  assert.ok(getCupOpponentOvrCeiling('IND', 1, true) <= 72);
  assert.ok(getCupOpponentOvrCeiling('CAN', 1, true) <= 74);
  assert.ok(getCupOpponentOvrCeiling('WAL', 1, true) <= 65);
  assert.ok(getCupOpponentOvrCeiling('SCO', 1, true) <= 86);
  assert.ok(getCupOpponentOvrCeiling('BRA', 1, true) <= 91);
  assert.ok(getCupOpponentOvrCeiling('ENG', 1, true) <= 96);
  assert.ok(getCupOpponentOvrCeiling('ESP', 1, false) <= 96);
});

test('global starting strength ladder is ordered across base game, mod, and COUNTRY_LEAGUES', () => {
  // Check mod dataset (all 36 countries)
  const modOrderPairs: Array<[string, string]> = [
    // UEFA Big 5
    ['ENG', 'ESP'],
    ['ESP', 'ITA'],
    ['ITA', 'GER'],
    ['GER', 'FRA'],
    ['FRA', 'POR'],
    // Secondary Europe
    ['POR', 'NED'],
    ['NED', 'BEL'],
    ['BEL', 'TUR'],
    // CONMEBOL
    ['BRA', 'ARG'],
    ['ARG', 'COL'],
    ['COL', 'ECU'],
    ['ECU', 'CHI'],
    ['CHI', 'PAR'],
    ['PAR', 'PER'],
    ['PER', 'BOL'],
    // CONCACAF
    ['MEX', 'USA'],
    ['USA', 'CAN'],
    // APAC
    ['JPN', 'KOR'],
    ['KOR', 'AUS'],
    ['AUS', 'IDN'],
    ['IDN', 'IND'],
    // Developing UEFA floor
    ['SVK', 'WAL'],
  ];

  for (const [stronger, weaker] of modOrderPairs) {
    const a = avgT1(TEAMS, stronger);
    const b = avgT1(TEAMS, weaker);
    assert.ok(a > b, `Expected ${stronger} (${a.toFixed(1)}) > ${weaker} (${b.toFixed(1)}) in TEAMS`);
  }

  // Base game countries stay in exact lockstep with mod dataset
  const baseCountries = new Set(ALL_CLUBS.map((c) => c.country).filter(Boolean) as string[]);
  for (const cc of baseCountries) {
    const aBase = avgT1(ALL_CLUBS, cc, 1);
    const aMod = avgT1(TEAMS, cc, 1);
    assert.ok(Math.abs(aBase - aMod) < 0.05, `${cc}:1 base (${aBase.toFixed(2)}) drifted from mod (${aMod.toFixed(2)})`);
  }

  // USA T2 strictly below USA T1 (and below GER T2)
  assert.ok(avgT1(ALL_CLUBS, 'USA', 2) < avgT1(ALL_CLUBS, 'USA', 1));
  assert.ok(COUNTRY_LEAGUES.USA[2].avgOvr < COUNTRY_LEAGUES.GER[2].avgOvr);

  // COUNTRY_LEAGUES T1 avgOvr stays tightly synced to actual starting averages
  for (const cc of Object.keys(COUNTRY_LEAGUES)) {
    const actual = avgT1(TEAMS, cc, 1);
    const cfg = COUNTRY_LEAGUES[cc][1].avgOvr;
    assert.ok(Math.abs(actual - cfg) <= 0.6, `${cc}:1 cfg avgOvr=${cfg} vs actual=${actual.toFixed(1)}`);
  }
});

test('multi-season AI simulation never inflates APAC/CAN/WAL AI clubs above country ceiling and leaves user club uncapped', () => {
  const userClubId = 999901;
  let clubs: Club[] = TEAMS.filter((c) =>
    ['JPN', 'KOR', 'AUS', 'IDN', 'IND', 'CAN', 'WAL', 'ENG'].includes(c.country || '') && c.tier === 1
  ).map((c) => ({ ...c }));

  // Add a Road-to-Glory user club in Japan at 98 OVR — must remain exempt from AI ceilings
  clubs.push({
    id: userClubId,
    name: 'User RTG FC',
    country: 'JPN',
    tier: 1,
    baseOvr: 98,
    color: '#000000',
    stadium: 55000,
    currentBudget: 250000,
  });

  // Seed one AI club per restricted country just below/at ceiling to stress-test upward pressure
  for (const cc of ['JPN', 'KOR', 'AUS', 'IDN', 'IND', 'CAN', 'WAL']) {
    const target = clubs.find((c) => c.country === cc && c.id !== userClubId);
    if (target) {
      target.baseOvr = getAiClubOvrCeiling(cc, 1);
      target.currentBudget = 500000;
    }
  }

  for (let season = 2026; season < 2038; season++) {
    clubs = simulateAiLeagues(clubs, userClubId, season);

    const userClub = clubs.find((c) => c.id === userClubId);
    assert.equal(userClub?.baseOvr, 98, `User RTG club must stay uncapped in season ${season}`);

    for (const c of clubs) {
      if (c.id === userClubId) continue;
      if (!['JPN', 'KOR', 'AUS', 'IDN', 'IND', 'CAN', 'WAL'].includes(c.country || '')) continue;
      const cap = getAiClubOvrCeiling(c.country, c.tier, { isProtectedGiant: true });
      assert.ok(
        c.baseOvr <= cap,
        `Season ${season}: AI club ${c.name} (${c.country}:${c.tier}) reached ${c.baseOvr} > ceiling ${cap}`
      );
    }
  }
});

test('deep-tier single-action OVR caps prevent one loan, signing, or youth graduate from doubling low-tier clubs', () => {
  // Germany Tier 11 (1–10 OVR, cap 14)
  assert.equal(getDeepTierActionOvrCap(11, 5, 'loan'), 1);
  assert.equal(getDeepTierActionOvrCap(11, 5, 'regular'), 1);
  assert.equal(getDeepTierActionOvrCap(11, 5, 'key'), 2);
  assert.equal(getDeepTierActionOvrCap(11, 5, 'youth'), 2);

  // England Tier 7 / Portugal Tier 5 / Poland Tier 5 (~20 OVR, cap 30–31)
  assert.equal(getDeepTierActionOvrCap(7, 20, 'loan'), 1);
  assert.equal(getDeepTierActionOvrCap(7, 20, 'regular'), 2);
  assert.equal(getDeepTierActionOvrCap(7, 20, 'key'), 3);
  assert.equal(getDeepTierActionOvrCap(7, 20, 'youth'), 2);

  // Semi-pro T4–T5
  assert.equal(getDeepTierActionOvrCap(4, 45, 'loan'), 2);
  assert.equal(getDeepTierActionOvrCap(4, 45, 'key'), 4);

  // Tiers 1–3 keep classic balance untouched
  assert.equal(getDeepTierActionOvrCap(1, 77, 'key'), 99);
  assert.equal(getDeepTierActionOvrCap(2, 68, 'loan'), 99);

  // Incoming loans cannot bypass the league ceiling in GER T11
  const loanAtCap = applyLeagueCeilingToOvrGain(14, 1, { country: 'GER', tier: 11, stadium: 100, fanBase: 100 });
  assert.equal(loanAtCap.adjustedGain, 0);
  assert.equal(loanAtCap.cappedByLeague, true);
});

