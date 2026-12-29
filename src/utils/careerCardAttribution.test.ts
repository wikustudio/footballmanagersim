import { describe, it, expect } from 'vitest';
import {
  buildCareerTrophyAttribution,
  formatTrophyOriginTooltip,
} from './careerCardAttribution';
import type { SeasonHistory, SupercupResult } from '../types';

const makeHistory = (overrides: Partial<SeasonHistory>): SeasonHistory => ({
  year: 2026,
  clubName: 'Arsenal',
  clubId: 101,
  color: '#EF0107',
  leagueTag: 'PL',
  leagueCss: '',
  ovr: 86,
  tier: 1,
  wins: 26,
  draws: 5,
  losses: 3,
  pts: 83,
  pos: 1,
  gf: 78,
  ga: 26,
  att: 60000,
  util: 99,
  trophyIcons: '',
  trophiesThisYear: {},
  country: 'ENG',
  ...overrides,
});

const makeSupercup = (
  overrides: Partial<SupercupResult> & { year: number; cupName: string; won: boolean }
): SupercupResult => ({
  opponentName: 'Liverpool',
  opponentId: 2,
  opponentColor: '#C8102E',
  opponentOvr: 84,
  ourScore: 2,
  oppScore: 1,
  prizeK: 500,
  ...overrides,
});

const identityResolve = (h: {
  clubName?: string;
  color?: string;
  logo?: string;
  fallbackLogo?: string;
  country?: string;
}) => ({
  name: h.clubName || 'Club',
  color: h.color,
  logo: h.logo,
  fallbackLogo: h.fallbackLogo,
  country: h.country,
});

describe('careerCardAttribution', () => {
  it('resigning immediately after switching to a new club keeps trophies anchored to the club that won them', () => {
    const history: SeasonHistory[] = [
      makeHistory({
        year: 2026,
        clubName: 'Arsenal',
        clubId: 101,
        country: 'ENG',
        tier: 1,
        ovr: 85,
        trophiesThisYear: { bl: 1, dfb: 1 },
      }),
      makeHistory({
        year: 2027,
        clubName: 'Arsenal',
        clubId: 101,
        country: 'ENG',
        tier: 1,
        ovr: 88,
        trophiesThisYear: { bl: 1, cl: 1 },
      }),
    ];
    const supercupHistory: SupercupResult[] = [
      makeSupercup({
        year: 2027,
        cupName: 'Community Shield',
        won: true,
        clubId: 101,
        clubName: 'Arsenal',
      }),
    ];

    const result = buildCareerTrophyAttribution({
      history,
      supercupHistory,
      currentClub: {
        id: 1,
        name: 'Bayern Munich',
        country: 'GER',
        tier: 1,
        baseOvr: 92,
        color: '#DC052D',
      },
      resolvedCurrentClub: { name: 'Bayern Munich', country: 'GER', color: '#DC052D' },
      resolveHistoryClub: identityResolve,
    });

    expect(result.hasZeroCompletedSeasonsAtCurrentClub).toBe(true);
    expect(result.cardHeroClub.name).toBe('Arsenal');
    expect(result.cardHeroClub.country).toBe('ENG');
    expect(result.departedClubName).toBe('Bayern Munich');
    expect(result.verdictClubName).toBe('Arsenal');
    expect(result.ovrJourneyLabel).toBe('85 → 88 OVR');
    expect(result.trophyWinningClubs.length).toBe(1);
    expect(result.trophyWinningClubs[0].name).toBe('Arsenal');
    expect(result.trophyWinningClubs[0].totalTrophies).toBe(5);
    expect(result.trophyOrigins.bl.primaryCountry).toBe('ENG');
    expect(result.trophyOrigins.dfb.primaryCountry).toBe('ENG');
    expect(result.trophyOrigins.supercup.primaryCountry).toBe('ENG');
    expect(result.clubStats['Bayern Munich']).toBeUndefined();
    expect(formatTrophyOriginTooltip('Premier League', result.trophyOrigins.bl)).toBe(
      'Premier League — Arsenal (×2)'
    );
  });

  it('multi-club career attributes each trophy bucket to its actual winning clubs and primary country', () => {
    const history: SeasonHistory[] = [
      makeHistory({
        year: 2026,
        clubName: 'Colo-Colo',
        clubId: 3001,
        country: 'CHI',
        tier: 1,
        ovr: 76,
        trophiesThisYear: { bl: 1, dfb: 1 },
      }),
      makeHistory({
        year: 2027,
        clubName: 'Colo-Colo',
        clubId: 3001,
        country: 'CHI',
        tier: 1,
        ovr: 78,
        trophiesThisYear: { bl: 1 },
      }),
      makeHistory({
        year: 2028,
        clubName: 'Boca Juniors',
        clubId: 201,
        country: 'ARG',
        tier: 1,
        ovr: 82,
        trophiesThisYear: { cl: 1 },
      }),
    ];

    const result = buildCareerTrophyAttribution({
      history,
      supercupHistory: [],
      currentClub: {
        id: 99,
        name: 'Ulsan HD',
        country: 'KOR',
        tier: 1,
        baseOvr: 76,
        color: '#003399',
      },
      resolvedCurrentClub: { name: 'Ulsan HD', country: 'KOR', color: '#003399' },
      resolveHistoryClub: identityResolve,
    });

    expect(result.isMultiClubTrophies).toBe(true);
    expect(result.cardHeroClub.name).toBe('Colo-Colo');
    expect(result.cardHeroClub.country).toBe('CHI');
    expect(result.departedClubName).toBe('Ulsan HD');
    expect(result.trophyOrigins.bl.primaryCountry).toBe('CHI');
    expect(result.trophyOrigins.cl.primaryCountry).toBe('ARG');
    expect(result.trophyOrigins.cl.clubs[0].name).toBe('Boca Juniors');
    expect(result.trophyWinningClubs.map((c) => `${c.name}:${c.totalTrophies}`).join(',')).toBe(
      'Colo-Colo:3,Boca Juniors:1'
    );
    expect(result.clubStats['Ulsan HD']).toBeUndefined();
  });

  it('multi-club career where manager completed seasons at the final club keeps current club as hero while preserving exact trophy origins', () => {
    const history: SeasonHistory[] = [
      makeHistory({
        year: 2026,
        clubName: 'Arsenal',
        clubId: 101,
        country: 'ENG',
        tier: 1,
        ovr: 86,
        trophiesThisYear: { bl: 1, dfb: 1 },
      }),
      makeHistory({
        year: 2027,
        clubName: 'Real Madrid',
        clubId: 50,
        country: 'ESP',
        tier: 1,
        ovr: 94,
        trophiesThisYear: {},
      }),
    ];

    const result = buildCareerTrophyAttribution({
      history,
      supercupHistory: [],
      currentClub: {
        id: 50,
        name: 'Real Madrid',
        country: 'ESP',
        tier: 1,
        baseOvr: 95,
        color: '#FFFFFF',
      },
      resolvedCurrentClub: { name: 'Real Madrid', country: 'ESP', color: '#FFFFFF' },
      resolveHistoryClub: identityResolve,
    });

    expect(result.hasZeroCompletedSeasonsAtCurrentClub).toBe(false);
    expect(result.cardHeroClub.name).toBe('Real Madrid');
    expect(result.departedClubName).toBeNull();
    expect(result.trophyOrigins.bl.primaryCountry).toBe('ENG');
    expect(result.trophyOrigins.dfb.primaryCountry).toBe('ENG');
    expect(result.clubStats['Arsenal'].totalTrophies).toBe(2);
    expect(result.clubStats['Real Madrid'].totalTrophies).toBe(0);
  });

  it('supercup won at previous club right before mid-season switch stays with previous club even with zero full seasons recorded', () => {
    const history: SeasonHistory[] = [
      makeHistory({
        year: 2026,
        clubName: 'Celtic',
        clubId: 400,
        country: 'SCO',
        tier: 1,
        ovr: 76,
        trophiesThisYear: { bl: 1 },
      }),
    ];
    const supercupHistory: SupercupResult[] = [
      makeSupercup({
        year: 2027,
        cupName: 'Supercup',
        won: true,
        opponentName: 'Rangers',
        ourScore: 3,
        oppScore: 0,
        prizeK: 250,
        clubId: 400,
        clubName: 'Celtic',
      }),
    ];

    const result = buildCareerTrophyAttribution({
      history,
      supercupHistory,
      currentClub: {
        id: 1,
        name: 'Bayern Munich',
        country: 'GER',
        tier: 1,
        baseOvr: 90,
        color: '#DC052D',
      },
      resolvedCurrentClub: { name: 'Bayern Munich', country: 'GER', color: '#DC052D' },
      resolveHistoryClub: identityResolve,
    });

    expect(result.clubStats['Celtic'].trophyCounts.supercup).toBe(1);
    expect(result.clubStats['Bayern Munich']).toBeUndefined();
    expect(result.trophyOrigins.supercup.primaryCountry).toBe('SCO');
  });

  it('pre-season supercup explicitly won at old club before any full season completes creates its own entry instead of pinning to new club', () => {
    const supercupHistory: SupercupResult[] = [
      makeSupercup({
        year: 2026,
        cupName: 'Community Shield',
        won: true,
        opponentName: 'Chelsea',
        ourScore: 1,
        oppScore: 0,
        prizeK: 300,
        clubId: 101,
        clubName: 'Arsenal',
      }),
    ];

    const result = buildCareerTrophyAttribution({
      history: [],
      supercupHistory,
      currentClub: {
        id: 1,
        name: 'Bayern Munich',
        country: 'GER',
        tier: 1,
        baseOvr: 90,
        color: '#DC052D',
      },
      resolvedCurrentClub: { name: 'Bayern Munich', country: 'GER', color: '#DC052D' },
      resolveHistoryClub: identityResolve,
    });

    expect(result.clubStats['Arsenal'].trophyCounts.supercup).toBe(1);
    expect(result.clubStats['Bayern Munich']).toBeUndefined();
  });
});
