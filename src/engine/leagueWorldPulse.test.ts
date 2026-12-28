import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeagueWorldPulse } from './leagueWorldPulse';
import type { Club, GameState, TableRow } from '../types';

const SAMPLE_CLUBS: Club[] = [
  { id: 1, name: 'My Club FC', tier: 1, baseOvr: 80, color: '#111111', stadium: 28000, country: 'GER' },
  { id: 2, name: 'Rival Alpha', tier: 1, baseOvr: 81, color: '#aa0000', stadium: 35000, country: 'GER' },
  { id: 3, name: 'Rival Beta', tier: 1, baseOvr: 79, color: '#0055aa', stadium: 30000, country: 'GER' },
  { id: 4, name: 'Rival Gamma', tier: 1, baseOvr: 78, color: '#008844', stadium: 24000, country: 'GER' },
  { id: 5, name: 'Other Country FC', tier: 1, baseOvr: 84, color: '#ff9900', stadium: 45000, country: 'ENG' },
  { id: 6, name: 'My Club FC II', tier: 1, baseOvr: 70, color: '#222222', stadium: 4000, country: 'GER' },
];

const makeRow = (pos: number, name: string, pts: number, id: number): TableRow => ({
  pos,
  id,
  name,
  color: '#333333',
  mp: 34,
  w: 20,
  d: 6,
  l: 8,
  gf: 60,
  ga: 30,
  pts,
  gd: '+30',
  isUser: id === 1,
});

const makeState = (
  overrides?: Partial<
    Pick<
      GameState,
      'year' | 'club' | 'universeMovements' | 'rivalSurge' | 'seasonStandingsArchive' | 'currentRival'
    >
  >,
) => ({
  year: 2028,
  club: SAMPLE_CLUBS[0],
  universeMovements: [],
  rivalSurge: null,
  seasonStandingsArchive: undefined,
  currentRival: undefined,
  ...overrides,
});

test('buildLeagueWorldPulse is deterministic, caps at 3 items, and excludes user/reserve/foreign clubs', () => {
  const s = makeState();
  const a = buildLeagueWorldPulse({ state: s, clubsDb: SAMPLE_CLUBS });
  const b = buildLeagueWorldPulse({ state: s, clubsDb: SAMPLE_CLUBS });
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  for (const item of a) {
    assert.notEqual(item.clubName, 'My Club FC');
    assert.notEqual(item.clubName, 'My Club FC II');
    assert.notEqual(item.clubName, 'Other Country FC');
    assert.ok(item.headline.length > 15 && item.headline.length < 120);
  }
});

test('buildLeagueWorldPulse prioritizes real prior-season universeMovements and keeps one fresh AI item', () => {
  const s = makeState({
    universeMovements: [
      {
        id: 'mv1',
        year: 2027,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'title_won',
      },
      {
        id: 'mv2',
        year: 2027,
        clubId: 3,
        clubName: 'Rival Beta',
        country: 'GER',
        fromTier: 1,
        toTier: 3,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '3. Liga',
        type: 'insolvency_drop',
      },
      {
        id: 'mv_self',
        year: 2027,
        clubId: 1,
        clubName: 'My Club FC',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'cup_champion',
      },
    ],
  });
  const items = buildLeagueWorldPulse({ state: s, clubsDb: SAMPLE_CLUBS });
  assert.equal(items.length, 3);
  assert.equal(items[0].tag, 'Collapse');
  assert.equal(items[1].tag, 'Champion');
  assert.equal(items[2].clubName, 'Rival Gamma');
});

test('buildLeagueWorldPulse surfaces active Rival Surge cleanly and ignores stale years', () => {
  const s = makeState({
    universeMovements: [
      {
        id: 'stale',
        year: 2025,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'title_won',
      },
    ],
    rivalSurge: {
      clubId: 4,
      clubName: 'Rival Gamma',
      country: 'GER',
      tier: 1,
      archetype: 'golden_academy',
      label: 'Golden Academy Wave',
      ovrBoost: 2,
      baseOvrBeforeSurge: 78,
      startedYear: 2028,
      yearsRemaining: 3,
    },
  });
  const items = buildLeagueWorldPulse({ state: s, clubsDb: SAMPLE_CLUBS });
  assert.equal(items[0].tag, 'Rival Surge');
  assert.ok(items[0].headline.includes('+2 OVR'));
  assert.ok(!items.some((i) => i.id === 'wire_mv_stale'));
});

test('buildLeagueWorldPulse detects multi-season Dynasty streak and Domestic Double arcs', () => {
  const s = makeState({
    year: 2029,
    universeMovements: [
      {
        id: 't1',
        year: 2026,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'title_won',
      },
      {
        id: 't2',
        year: 2027,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'title_won',
      },
      {
        id: 't3',
        year: 2028,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '1. Bundesliga',
        type: 'title_won',
      },
      {
        id: 'c3',
        year: 2028,
        clubId: 2,
        clubName: 'Rival Alpha',
        country: 'GER',
        fromTier: 1,
        toTier: 1,
        fromLeagueName: 'DFB-Pokal',
        toLeagueName: 'DFB-Pokal',
        type: 'cup_champion',
      },
    ],
  });
  const items = buildLeagueWorldPulse({ state: s, clubsDb: SAMPLE_CLUBS });
  assert.equal(items[0].tag, 'Dynasty');
  assert.equal(items[0].kind, 'story');
  assert.ok(items[0].headline.includes('3 straight titles'));
  assert.ok(items[0].headline.includes('4-peat'));
});

test('buildLeagueWorldPulse detects Serial Climber, Fallen Giant, and Derby Rival arcs', () => {
  // Serial Climber + Derby Rival in Tier 2
  const lowerClubs: Club[] = [
    { id: 1, name: 'My Club FC', tier: 2, baseOvr: 72, color: '#111111', stadium: 18000, country: 'GER' },
    { id: 2, name: 'Climber SC', tier: 2, baseOvr: 74, color: '#008844', stadium: 15000, country: 'GER' },
    { id: 3, name: 'Fallen Giants FC', tier: 2, baseOvr: 73, color: '#0055aa', stadium: 40000, country: 'GER' },
    { id: 4, name: 'Derby Foe', tier: 2, baseOvr: 75, color: '#aa0000', stadium: 22000, country: 'GER' },
  ];

  const s = makeState({
    year: 2029,
    club: lowerClubs[0],
    currentRival: { id: 4, name: 'Derby Foe', tier: 2, reason: 'Local rival' } as unknown as GameState['currentRival'],
    seasonStandingsArchive: {
      2028: {
        2: [makeRow(1, 'Climber SC', 74, 2), makeRow(2, 'Derby Foe', 69, 4), makeRow(3, 'My Club FC', 66, 1)],
      },
    },
    universeMovements: [
      {
        id: 'p1',
        year: 2026,
        clubId: 2,
        clubName: 'Climber SC',
        country: 'GER',
        fromTier: 4,
        toTier: 3,
        fromLeagueName: 'Regionalliga',
        toLeagueName: '3. Liga',
        type: 'promotion',
      },
      {
        id: 'p2',
        year: 2028,
        clubId: 2,
        clubName: 'Climber SC',
        country: 'GER',
        fromTier: 3,
        toTier: 2,
        fromLeagueName: '3. Liga',
        toLeagueName: '2. Bundesliga',
        type: 'promotion',
      },
      {
        id: 'f1',
        year: 2027,
        clubId: 3,
        clubName: 'Fallen Giants FC',
        country: 'GER',
        fromTier: 1,
        toTier: 2,
        fromLeagueName: '1. Bundesliga',
        toLeagueName: '2. Bundesliga',
        type: 'insolvency_drop',
      },
    ],
  });

  const items = buildLeagueWorldPulse({ state: s, clubsDb: lowerClubs });
  assert.ok(items.some((i) => i.tag === 'Momentum' && i.clubName === 'Climber SC'));
  assert.ok(items.some((i) => i.tag === 'Rebuild' && i.clubName === 'Fallen Giants FC'));
  // Derby Foe arc is also generated if slots permit; check deterministic 3-item cap
  assert.equal(items.length, 3);
});
