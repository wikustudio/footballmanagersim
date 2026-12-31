import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getNationalCoachCandidates } from '../engine/internationalEngine';
import { generateCoachMarket } from '../engine/coachEngine';
import { buildDynastyPulseSummary } from '../engine/lateEraEventsEngine';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import { isReserveClub } from '../data/gameConstants';
import { getNonMatchdayArenaEvents } from '../engine/macroRealismEngine';
import type { GameState, NationalTeam } from '../types';

describe('Comprehensive review fixes', () => {
  it('gates real national coach names behind Real-Name Mod toggle', () => {
    const por = { name: 'Portugal', code: 'POR', flag: '🇵🇹', color: '#b91c1c', ovr: 86, continent: 'UEFA' } as NationalTeam;

    const modOffCandidates = getNationalCoachCandidates(por, { isModActive: false });
    expect(modOffCandidates).toHaveLength(3);
    const modOffNames = modOffCandidates.map((c) => c.name);
    expect(modOffNames).not.toContain('Ruben Amorim');
    expect(modOffNames).not.toContain('Paulo Fonseca');
    expect(modOffNames).not.toContain('Nuno Conceicao');

    const modOnCandidates = getNationalCoachCandidates(por, { isModActive: true });
    expect(modOnCandidates.map((c) => c.name)).toEqual(['Ruben Amorim', 'Paulo Fonseca', 'Nuno Conceicao']);
  });

  it('prevents Relegation Specialist and Low-Tier Veteran badges on high-caliber coaches', () => {
    const forbidden = new Set(['Relegation Specialist', 'Low-Tier Veteran']);
    for (let i = 0; i < 20; i++) {
      const market = generateCoachMarket(1, 'ENG', 5, 0, undefined, undefined, { isModActive: false });
      for (const coach of market) {
        const winRate = coach.winRate ?? 0;
        const trophies = coach.trophyPedigree ?? 0;
        if (winRate >= 55 || trophies >= 3) {
          expect(forbidden.has(coach.strength || '')).toBe(false);
          expect(forbidden.has(coach.weakness || '')).toBe(false);
        }
      }
    }
  });

  it('treats unflagged reserve club names as reserves in buildDynastyPulseSummary', () => {
    const state = {
      year: 2032,
      startYear: 2026,
      consecutiveTitles: 5,
      dynastyStreak: 5,
      stadiumCondition: 90,
      club: {
        id: 99999,
        name: 'VfL Stuttgart II',
        tier: 3,
        country: 'GER',
        baseOvr: 66,
        stadium: 12000,
        color: '#dc2626',
        isReserve: false,
      },
    } as unknown as GameState;

    const pulse = buildDynastyPulseSummary({ state, tier: 3 });
    expect(pulse.dynastyWageInflationPct).toBe(0);
  });

  it('has zero unflagged reserve-like clubs in base and mod datasets', () => {
    const unflaggedBase = ALL_CLUBS.filter((c) => !c.isReserve && isReserveClub(c.name));
    const unflaggedMod = TEAMS.filter((c) => !(c as { isReserve?: boolean }).isReserve && isReserveClub(c.name));
    expect(unflaggedBase).toHaveLength(0);
    expect(unflaggedMod).toHaveLength(0);

    const guimaraesB = ALL_CLUBS.find((c) => c.id === 254);
    expect(guimaraesB?.name).toBe('Guimarães Branco B');
    expect(guimaraesB?.isReserve).toBe(true);
  });

  it('blocks non-matchday arena events for reserve teams even if isReserve flag is omitted', () => {
    const offers = getNonMatchdayArenaEvents({
      stadiumCap: 50000,
      country: 'GER',
      tier: 3,
      isReserve: false,
      clubName: 'VfL Stuttgart II',
    });
    expect(offers.every((offer) => offer.unlocked === false)).toBe(true);
  });

  it('uses Appointed Head Coach copy and aligns superclub chairman quote in ClubIntroModal', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/ClubIntroModal.tsx');
    const source = fs.readFileSync(filePath, 'utf8');
    expect(source).toContain('Appointed Head Coach');
    expect(source).not.toContain('Incumbent Head Coach');
    expect(source).toContain("boardVision.type === 'superclub_dominance'");
    expect(source).toContain('a league title challenge');
  });

  it('uses corrected historical winning managers in championsAlmanac', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/championsAlmanac.ts'), 'utf8');
    expect(source).toContain("2020: 'Jürgen Klopp'");
    expect(source).toContain("2017: 'Antonio Conte'");
    expect(source).toContain("2015: 'Pep Guardiola', 2016: 'Pep Guardiola', 2017: 'Carlo Ancelotti'");
    expect(source).toContain("2012: 'José Mourinho'");
    expect(source).toContain("2025: 'Hansi Flick'");
    expect(source).not.toContain("2025: 'Christophe Galtier'");
  });

  it('shows feature highlights on landing hero and Surprise RTG picker on Step 3', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Onboarding.tsx'), 'utf8');
    expect(source).toContain('21 Countries · 1,206 Clubs · 1954–2026 Eras · 3D Stadiums · World Cup');
    expect(source).toContain('Surprise RTG');
  });
});
