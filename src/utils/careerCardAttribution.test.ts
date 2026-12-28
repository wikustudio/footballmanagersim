import test from 'node:test';
import assert from 'node:assert/strict';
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

const makeSupercup = (overrides: Partial<SupercupResult> & { year: number; cupName: string; won: boolean }): SupercupResult => ({
  opponentName: 'Liverpool',
  opponentId: 2,
  opponentColor: '#C8102E',
  opponentOvr: 84,
  ourScore: 2,
  oppScore: 1,
  prizeK: 500,
  ...overrides,
});

const identityResolve = (h: { clubName?: string; color?: string; logo?: string; fallbackLogo?: string; country?: string }) => ({
  name: h.clubName || 'Club',
  color: h.color,
  logo: h.logo,
  fallbackLogo: h.fallbackLogo,
  country: h.country,
});

test('resigning immediately after switching to a new club keeps trophies anchored to the club that won them', () => {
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

  assert.equal(result.hasZeroCompletedSeasonsAtCurrentClub, true);
  assert.equal(result.cardHeroClub.name, 'Arsenal');
  assert.equal(result.cardHeroClub.country, 'ENG');
  assert.equal(result.departedClubName, 'Bayern Munich');
  assert.equal(result.verdictClubName, 'Arsenal');
  assert.equal(result.ovrJourneyLabel, '85 → 88 OVR');
  assert.equal(result.trophyWinningClubs.length, 1);
  assert.equal(result.trophyWinningClubs[0].name, 'Arsenal');
  assert.equal(result.trophyWinningClubs[0].totalTrophies, 5);
  assert.equal(result.trophyOrigins.bl.primaryCountry, 'ENG');
  assert.equal(result.trophyOrigins.dfb.primaryCountry, 'ENG');
  assert.equal(result.trophyOrigins.supercup.primaryCountry, 'ENG');
  assert.equal(result.clubStats['Bayern Munich'], undefined);
  assert.equal(
    formatTrophyOriginTooltip('Premier League', result.trophyOrigins.bl),
    'Premier League — Arsenal (×2)'
  );
});

test('multi-club career attributes each trophy bucket to its actual winning clubs and primary country', () => {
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

  assert.equal(result.isMultiClubTrophies, true);
  assert.equal(result.cardHeroClub.name, 'Colo-Colo');
  assert.equal(result.cardHeroClub.country, 'CHI');
  assert.equal(result.departedClubName, 'Ulsan HD');
  assert.equal(result.trophyOrigins.bl.primaryCountry, 'CHI');
  assert.equal(result.trophyOrigins.cl.primaryCountry, 'ARG');
  assert.equal(result.trophyOrigins.cl.clubs[0].name, 'Boca Juniors');
  assert.equal(result.trophyWinningClubs.map((c) => `${c.name}:${c.totalTrophies}`).join(','), 'Colo-Colo:3,Boca Juniors:1');
  assert.equal(result.clubStats['Ulsan HD'], undefined);
});

test('multi-club career where manager completed seasons at the final club keeps current club as hero while preserving exact trophy origins', () => {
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

  assert.equal(result.hasZeroCompletedSeasonsAtCurrentClub, false);
  assert.equal(result.cardHeroClub.name, 'Real Madrid');
  assert.equal(result.departedClubName, null);
  assert.equal(result.trophyOrigins.bl.primaryCountry, 'ENG');
  assert.equal(result.trophyOrigins.dfb.primaryCountry, 'ENG');
  assert.equal(result.clubStats['Arsenal'].totalTrophies, 2);
  assert.equal(result.clubStats['Real Madrid'].totalTrophies, 0);
});

test('supercup won at previous club right before mid-season switch stays with previous club even with zero full seasons recorded', () => {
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

  assert.equal(result.clubStats['Celtic'].trophyCounts.supercup, 1);
  assert.equal(result.clubStats['Bayern Munich'], undefined);
  assert.equal(result.trophyOrigins.supercup.primaryCountry, 'SCO');
});

test('pre-season supercup explicitly won at old club before any full season completes creates its own entry instead of pinning to new club', () => {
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

  assert.equal(result.clubStats['Arsenal'].trophyCounts.supercup, 1);
  assert.equal(result.clubStats['Bayern Munich'], undefined);
});
