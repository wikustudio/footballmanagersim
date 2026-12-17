import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_CLUBS } from '../data/clubsData';
import { COUNTRIES } from '../data/gameConstants';
import { getBaseModClubs, getSafeDefaultClubs } from '../engine/moddingEngine';
import {
  buildNeutralFallbackClubName,
  getCountryFallbackClubNames,
  healSyntheticScheduleOpponents,
  isSyntheticPlaceholderOpponent,
  resolveDivisionClubs,
} from '../engine/standingsEngine';
import { calculateProbabilisticSeason } from '../engine/seasonSimEngine';
import { simulateAiLeagues } from '../engine/simulateAiLeagues';
import { mergeClubsDbSafeguards, reconcileModClubsWithBase } from './modSafeguards';
import type { Club, GameState, MatchdayOutcome } from '../types';

const MOD_ONLY_COUNTRIES = [
  'BEL', 'BOL', 'CHI', 'CRO', 'DEN', 'GRE', 'IDN', 'IND', 'KOR', 'NED', 'NOR', 'PAR', 'PER', 'SVK', 'SWE',
] as const;

describe('Mod-added countries & lower tiers opponent integrity', () => {
  const baseModClubs = getBaseModClubs();
  const safeDefaultClubs = getSafeDefaultClubs();

  it('reconcileModClubsWithBase restores Poland Tiers 2-5 and all 13 mod-only countries from a truncated 1,206-club cache', () => {
    const editedDefault = safeDefaultClubs.map((c) =>
      c.id === 1 ? { ...c, stadium: 91000, baseOvr: 92 } : c
    );
    const reconciled = reconcileModClubsWithBase(editedDefault, baseModClubs, {
      isExplicitCustomJson: false,
    });

    const club1 = reconciled.find((c) => c.id === 1);
    expect(club1?.stadium).toBe(91000);
    expect(club1?.baseOvr).toBe(92);

    for (let tier = 1; tier <= 5; tier++) {
      const polTierClubs = reconciled.filter((c) => c.country === 'POL' && c.tier === tier);
      expect(polTierClubs.length).toBe(18);
    }

    for (const code of MOD_ONLY_COUNTRIES) {
      const countryClubs = reconciled.filter((c) => c.country === code);
      expect(countryClubs.length).toBeGreaterThanOrEqual(18);
    }
  });

  it('reconcileModClubsWithBase preserves small standalone custom fantasy JSON packs (< 100 clubs)', () => {
    const miniFantasyPack: Club[] = Array.from({ length: 18 }, (_, i) => ({
      id: 9500 + i,
      name: `Atlantis FC ${i + 1}`,
      tier: 1,
      baseOvr: 75,
      color: '2563eb',
      stadium: 20000,
      country: 'GER',
    }));
    const reconciled = reconcileModClubsWithBase(miniFantasyPack, baseModClubs, {
      isExplicitCustomJson: true,
    });
    expect(reconciled.length).toBe(18);
    expect(reconciled[0].name).toBe('Atlantis FC 1');
  });

  it('resolveDivisionClubs never falls back to "<Country> Club N" or country names for Poland T1-T5 and all 36 mod countries, even with a stale ALL_CLUBS db', () => {
    const allModCountries = [...new Set(baseModClubs.map((c) => c.country || 'GER'))].sort();
    expect(allModCountries.length).toBe(36);

    for (const country of allModCountries) {
      const tiers = [
        ...new Set(baseModClubs.filter((c) => (c.country || 'GER') === country).map((c) => c.tier)),
      ].sort((a, b) => a - b);

      for (const tier of tiers) {
        const userClub = baseModClubs.find(
          (c) => (c.country || 'GER') === country && c.tier === tier
        )!;
        const peersFromTruncated = resolveDivisionClubs({
          clubsDb: ALL_CLUBS,
          country,
          tier,
          year: 2026,
          userClub,
          excludeUserClub: true,
          isModActive: true,
        });

        expect(peersFromTruncated.length).toBe(17);
        for (const peer of peersFromTruncated) {
          expect(isSyntheticPlaceholderOpponent(peer.name, peer.id, country)).toBe(false);
          expect(peer.name).not.toMatch(/\bClub\s+\d+$/i);
          expect(peer.name.toLowerCase()).not.toBe((COUNTRIES[country]?.name || '').toLowerCase());
        }
      }
    }
  });

  it('calculateProbabilisticSeason produces 100% authentic club opponents across Poland Tiers 2-5 and all 13 mod-only countries', () => {
    const targets: Array<{ country: string; tier: number }> = [
      { country: 'POL', tier: 2 },
      { country: 'POL', tier: 3 },
      { country: 'POL', tier: 4 },
      { country: 'POL', tier: 5 },
      ...MOD_ONLY_COUNTRIES.map((country) => ({ country, tier: 1 })),
      { country: 'DEN', tier: 2 },
      { country: 'KOR', tier: 2 },
      { country: 'NOR', tier: 2 },
      { country: 'SWE', tier: 2 },
    ];

    for (const { country, tier } of targets) {
      const userClub = baseModClubs.find(
        (c) => (c.country || 'GER') === country && c.tier === tier
      )!;
      expect(userClub).toBeDefined();

      const state = {
        year: 2026,
        startYear: 2026,
        seasonCount: 1,
        club: userClub,
        budget: 2500,
        tactic: 'Total Football',
        history: [],
        seasonPhase: 'start',
      } as unknown as GameState;

      const firstHalf = calculateProbabilisticSeason(state, ALL_CLUBS, true, {});
      expect(firstHalf.matchdaySchedule.length).toBe(34);
      for (const m of firstHalf.matchdaySchedule) {
        expect(isSyntheticPlaceholderOpponent(m.opponentName, m.opponentId, country)).toBe(false);
        expect(m.opponentName).not.toMatch(/\bClub\s+\d+$/i);
        expect(m.opponentName.toLowerCase()).not.toBe((COUNTRIES[country]?.name || '').toLowerCase());
      }

      const secondHalf = calculateProbabilisticSeason(state, baseModClubs, true, {
        lockFirstHalfFrom: firstHalf,
        dilemmaChoice: 'B',
      });
      expect(secondHalf.matchdaySchedule.length).toBe(34);
      for (const m of secondHalf.matchdaySchedule) {
        expect(isSyntheticPlaceholderOpponent(m.opponentName, m.opponentId, country)).toBe(false);
      }
    }
  });

  it('healSyntheticScheduleOpponents repairs a corrupted saved Poland Tier 3 schedule while preserving scores and results', () => {
    const polT3Club = baseModClubs.find((c) => c.country === 'POL' && c.tier === 3)!;
    const corruptedSchedule: MatchdayOutcome[] = Array.from({ length: 17 }, (_, i) => ({
      matchday: i + 1,
      opponentId: 99300 + i,
      opponentName: i === 0 ? 'Poland' : `Poland Club ${i + 1}`,
      opponentColor: '#64748b',
      opponentOvr: 56,
      isHome: i % 2 === 0,
      userGoals: 2,
      oppGoals: 1,
      result: 'W',
      ptsEarned: 3,
      runningPts: (i + 1) * 3,
      runningPoints: (i + 1) * 3,
      runningWins: i + 1,
      runningW: i + 1,
      runningDraws: 0,
      runningD: 0,
      runningLosses: 0,
      runningL: 0,
      runningGf: (i + 1) * 2,
      runningGa: i + 1,
      runningGd: i + 1,
      runningPos: 1,
      runningPosition: 1,
    }));

    const { schedule: healed, healed: didHeal } = healSyntheticScheduleOpponents(corruptedSchedule, {
      clubsDb: baseModClubs,
      country: 'POL',
      tier: 3,
      year: 2026,
      userClub: polT3Club,
      isModActive: true,
    });

    expect(didHeal).toBe(true);
    expect(healed.length).toBe(17);
    const polT3PeerNames = new Set(
      baseModClubs.filter((c) => c.country === 'POL' && c.tier === 3 && c.id !== polT3Club.id).map((c) => c.name)
    );
    for (let i = 0; i < healed.length; i++) {
      expect(polT3PeerNames.has(healed[i].opponentName)).toBe(true);
      expect(healed[i].userGoals).toBe(2);
      expect(healed[i].oppGoals).toBe(1);
      expect(healed[i].runningPts).toBe((i + 1) * 3);
    }
  });

  it('multi-season simulateAiLeagues preserves 18 authentic Polish clubs per tier across 5 seasons', () => {
    let clubs = mergeClubsDbSafeguards(baseModClubs, safeDefaultClubs, null);
    const pol3 = clubs.find((c) => c.country === 'POL' && c.tier === 3)!;

    for (let year = 2026; year <= 2030; year++) {
      clubs = simulateAiLeagues(clubs, pol3.id, year, [], 3);
      for (let tier = 1; tier <= 5; tier++) {
        const tierClubs = clubs.filter((c) => c.country === 'POL' && c.tier === tier);
        expect(tierClubs.length).toBe(18);
      }
      const peers = resolveDivisionClubs({
        clubsDb: clubs,
        country: 'POL',
        tier: 3,
        year,
        userClub: pol3,
        excludeUserClub: true,
        isModActive: true,
      });
      expect(peers.length).toBe(17);
      expect(peers.every((p) => !isSyntheticPlaceholderOpponent(p.name, p.id, 'POL'))).toBe(true);
    }
  });

  it('every registered country has dedicated fallback club names and neutral generator never emits country names', () => {
    for (const [code, meta] of Object.entries(COUNTRIES)) {
      const top = getCountryFallbackClubNames(code, 1);
      const lower = getCountryFallbackClubNames(code, 3);
      expect(top.length).toBeGreaterThanOrEqual(10);
      expect(lower.length).toBeGreaterThanOrEqual(10);

      for (let idx = 0; idx < 10; idx++) {
        const neutral = buildNeutralFallbackClubName(code, 3, idx);
        expect(neutral.toLowerCase()).not.toContain(meta.name.toLowerCase());
        expect(neutral).not.toMatch(/\bClub\s+\d+$/i);
      }
    }
  });

  it('guards App.tsx and ModModal.tsx against overwriting custom_db with unmodded clubs on reload', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const modModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ModModal.tsx'), 'utf-8');

    expect(appSrc).toContain("safeReadLocalStorage('fms_real_mod_active') === 'true'\n      ? getBaseModClubs()");
    expect(appSrc).toContain('reconcileModClubsWithBase');
    expect(appSrc).toContain('healSyntheticScheduleOpponents');
    expect(modModalSrc).toContain("removeFromIndexedDB('fms_custom_mod_json')");
  });
});
