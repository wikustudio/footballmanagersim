import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveStandingsPreviewMaxRows,
  sliceStandingsPreviewWindow,
} from '../utils/seasonSnapshotHelper';
import { computeStadiumArchitecture, LiveStandingsRow } from './liveSimVisualEngine';
import {
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  CrowdSection,
} from './stadiumWebGLCrowd';
import { resolveAuthenticFallbackStadiumStyle } from './clubStadiumDesigns';
import { resolveClubRegionalStadium } from './regionalStadiums';
import {
  resolveClubMatchVenueConfig,
  resolveDecisionDayTimeOfDay,
} from './clubLiveArenaHelpers';
import { Club, GameState } from '../types';

function makeLeagueTable(count: number, userPos: number): LiveStandingsRow[] {
  return Array.from({ length: count }, (_, idx) => {
    const pos = idx + 1;
    return {
      clubId: pos,
      pos,
      name: `Club ${pos}`,
      color: '#1D4ED8',
      mp: 10,
      w: Math.max(0, 10 - Math.floor(idx / 2)),
      d: 2,
      l: Math.floor(idx / 2),
      gf: 24 - idx,
      ga: 8 + idx,
      gd: `${16 - idx * 2 >= 0 ? '+' : ''}${16 - idx * 2}`,
      pts: Math.max(0, 30 - idx * 2),
      isUser: pos === userPos,
    };
  });
}

test('resolveStandingsPreviewMaxRows scales visible rows by viewport size', () => {
  assert.ok(resolveStandingsPreviewMaxRows(1440, 900) >= 18);
  assert.ok(resolveStandingsPreviewMaxRows(1366, 768) >= 18);
  assert.ok(resolveStandingsPreviewMaxRows(1280, 720) >= 18);
  assert.ok(resolveStandingsPreviewMaxRows(1024, 768) >= 18);
  assert.equal(resolveStandingsPreviewMaxRows(1024, 680), 14);
  assert.equal(resolveStandingsPreviewMaxRows(820, 1180), 12);
  assert.equal(resolveStandingsPreviewMaxRows(390, 844), 9);
});

test('sliceStandingsPreviewWindow displays all 18 clubs on desktop and smart-slices on mobile', () => {
  const table18 = makeLeagueTable(18, 18);

  const desktopRows = sliceStandingsPreviewWindow(
    table18,
    resolveStandingsPreviewMaxRows(1440, 900)
  );
  assert.equal(desktopRows.length, 18);
  assert.equal(desktopRows[0].pos, 1);
  assert.equal(desktopRows[17].pos, 18);
  assert.equal(desktopRows[17].isUser, true);

  const mobileRows = sliceStandingsPreviewWindow(
    table18,
    resolveStandingsPreviewMaxRows(390, 844)
  );
  assert.equal(mobileRows.length, 9);
  assert.ok(mobileRows.some((r) => r.isUser && r.pos === 18));
  // Ensure no duplicate positions and strictly ascending order
  const uniquePositions = new Set(mobileRows.map((r) => r.pos));
  assert.equal(uniquePositions.size, mobileRows.length);
  for (let i = 1; i < mobileRows.length; i++) {
    assert.ok(mobileRows[i].pos > mobileRows[i - 1].pos);
  }
});

test('small-scale oval venues render curved oval geometry with compact radii and monotonic crowd scaling', () => {
  const amateurTrack = computeStadiumArchitecture(2500, 'olympic_track');
  const semiProTrack = computeStadiumArchitecture(6000, 'olympic_track');
  const proTrack = computeStadiumArchitecture(18000, 'olympic_track');

  const dAmateur = computeStadiumDimensions3D(amateurTrack, false);
  const dSemiPro = computeStadiumDimensions3D(semiProTrack, false);
  const dPro = computeStadiumDimensions3D(proTrack, false);

  assert.equal(dAmateur.isSmallOvalVenue, true);
  assert.equal(dAmateur.isOvalTrackBowl, true);
  assert.equal(dAmateur.hasRunningTrack, true);
  assert.equal(dAmateur.hasHomeEndStand, false);
  assert.ok(dAmateur.ovalInnerRx < dSemiPro.ovalInnerRx);
  assert.ok(dSemiPro.ovalInnerRx < dPro.ovalInnerRx);

  assert.equal(dSemiPro.isSmallOvalVenue, true);
  assert.equal(dSemiPro.isOvalTrackBowl, true);
  assert.equal(dSemiPro.hasHomeEndStand, true);

  assert.equal(dPro.isSmallOvalVenue, false);
  assert.equal(dPro.isOvalTrackBowl, true);

  const layoutAmateur = buildStadiumSeatLayout(dAmateur, 5);
  const layoutSemiPro = buildStadiumSeatLayout(dSemiPro, 3);
  const layoutPro = buildStadiumSeatLayout(dPro, 2);

  assert.ok(layoutAmateur.count >= 80);
  assert.ok(layoutAmateur.count < layoutSemiPro.count);
  assert.ok(layoutSemiPro.count < layoutPro.count);

  let amateurAwayCount = 0;
  for (let i = 0; i < layoutAmateur.count; i++) {
    if (layoutAmateur.section[i] === CrowdSection.AwayEnd) amateurAwayCount++;
    // Amateur small oval only populates the North curved arc (z < 0)
    assert.ok(
      layoutAmateur.z[i] < 0,
      `Expected amateur small oval seat ${i} on North curved arc (z < 0), got z=${layoutAmateur.z[i]}`
    );
  }
  assert.ok(amateurAwayCount >= 12, `Expected >= 12 AwayEnd seats, got ${amateurAwayCount}`);

  // Compact football oval below 7k stays an open-arc small oval venue without a running track
  const smallBowlDims = computeStadiumDimensions3D(
    computeStadiumArchitecture(6000, 'continental_bowl'),
    false
  );
  assert.equal(smallBowlDims.isSmallOvalVenue, true);
  assert.equal(smallBowlDims.isOvalTrackBowl, true);
  assert.equal(smallBowlDims.hasRunningTrack, false);
  assert.ok(smallBowlDims.ovalInnerRx < dSemiPro.ovalInnerRx);

  // Just below 7k still keeps the open-arc green grass hill style
  const justUnder7kTrack = computeStadiumDimensions3D(
    computeStadiumArchitecture(6999, 'olympic_track'),
    false
  );
  assert.equal(justUnder7kTrack.isSmallOvalVenue, true);
  assert.equal(justUnder7kTrack.isOvalTrackBowl, true);

  // At 7k+, both running-track and football ovals wrap continuously 360° all the way around
  const track7k = computeStadiumDimensions3D(
    computeStadiumArchitecture(7000, 'olympic_track'),
    false
  );
  const bowl7k = computeStadiumDimensions3D(
    computeStadiumArchitecture(7000, 'continental_bowl'),
    false
  );
  assert.equal(track7k.isSmallOvalVenue, false);
  assert.equal(track7k.isOvalTrackBowl, true);
  assert.equal(track7k.hasRunningTrack, true);
  assert.equal(bowl7k.isSmallOvalVenue, false);
  assert.equal(bowl7k.isOvalTrackBowl, true);
  assert.equal(bowl7k.hasRunningTrack, false);
  assert.ok(bowl7k.ovalInnerRx < track7k.ovalInnerRx);

  for (const [label, dims7k] of [
    ['7k olympic_track', track7k],
    ['7k continental_bowl', bowl7k],
  ] as const) {
    const layout7k = buildStadiumSeatLayout(dims7k, 3);
    let hasNorth = false;
    let hasSouth = false;
    let hasWest = false;
    let hasEast = false;
    for (let i = 0; i < layout7k.count; i++) {
      if (layout7k.z[i] < -dims7k.pitchHalfZ) hasNorth = true;
      if (layout7k.z[i] > dims7k.pitchHalfZ) hasSouth = true;
      if (layout7k.x[i] < -dims7k.pitchHalfX) hasWest = true;
      if (layout7k.x[i] > dims7k.pitchHalfX) hasEast = true;
    }
    assert.ok(hasNorth && hasSouth && hasWest && hasEast, `${label} must seat fans all 360° around`);
  }
});

test('Polish and Continental European small grounds include authentic small oval variety while British grounds stay rectangular', () => {
  const polStyles = new Set<string>();
  for (let id = 1; id <= 30; id++) {
    polStyles.add(
      resolveAuthenticFallbackStadiumStyle({
        id,
        name: `Polish Club ${id}`,
        country: 'POL',
        stadium: 6000,
        tier: 2,
      })
    );
  }
  assert.ok(
    polStyles.has('olympic_track') || polStyles.has('continental_bowl'),
    `Expected POL small grounds to include oval styles, got: ${[...polStyles].join(', ')}`
  );

  // British small grounds remain authentic terraced / box grounds
  for (let id = 1; id <= 25; id++) {
    const engStyle = resolveAuthenticFallbackStadiumStyle({
      id,
      name: `Town FC ${id}`,
      country: 'ENG',
      stadium: 4500,
      tier: 5,
    });
    assert.notEqual(engStyle, 'olympic_track');
  }

  // Regional archetype resolver for POL small clubs includes oval track grounds
  const polRegionalStyles = new Set<string>();
  for (let id = 1; id <= 30; id++) {
    const arch = resolveClubRegionalStadium({
      id,
      name: `Klub ${id}`,
      country: 'POL',
      stadium: 6000,
    });
    polRegionalStyles.add(arch.baseStyle);
  }
  assert.ok(
    polRegionalStyles.has('olympic_track'),
    `Expected POL regional small archetypes to include olympic_track, got: ${[...polRegionalStyles].join(', ')}`
  );
});

test('Decision Day 3D matches feature realistic daytime and floodlit evening variety instead of always night', () => {
  const baseClub = {
    id: 'hutnik_krakow',
    name: 'Hutnik Kraków',
    country: 'POL',
    league: 'I Liga',
    tier: 2,
    ovr: 60,
    budget: 2,
    stadium: 6000,
    stadiumName: 'Stadion Suche Stawy',
    stadiumStyle: 'olympic_track',
    primary: '#1D4ED8',
    secondary: '#FFFFFF',
  } as unknown as Club;

  const baseGs = {
    year: 2026,
    stadiumStyle: 'olympic_track',
  } as unknown as GameState;

  let md34DerbyDay = 0;
  let md34DerbyNight = 0;
  let playoffAwayDay = 0;
  let playoffAwayNight = 0;

  for (let year = 2026; year < 2056; year++) {
    const homeDecider = resolveClubMatchVenueConfig({
      club: baseClub,
      gameState: { ...baseGs, year },
      opponentName: `Rival ${year}`,
      isHomeMatch: true,
      isDecisionDay: true,
      isDerby: true,
      competitionId: 'league',
    });
    if (homeDecider.timeOfDay === 'day') md34DerbyDay++;
    else md34DerbyNight++;

    const awayPlayoff = resolveClubMatchVenueConfig({
      club: baseClub,
      gameState: { ...baseGs, year },
      opponentName: `Playoff Opp ${year}`,
      isHomeMatch: false,
      isDecisionDay: true,
      isDerby: true,
      competitionId: 'league',
      stadiumOverride: { name: `Playoff Ground ${year}`, capacity: 14000 },
    });
    if (awayPlayoff.timeOfDay === 'day') playoffAwayDay++;
    else playoffAwayNight++;
  }

  assert.ok(md34DerbyDay >= 14, `Expected majority daytime MD 34 deciders, got ${md34DerbyDay}/30`);
  assert.ok(md34DerbyNight >= 3, `Expected occasional floodlit MD 34 deciders, got ${md34DerbyNight}/30`);
  assert.ok(playoffAwayDay >= 10, `Expected daytime away playoff legs too, got ${playoffAwayDay}/30`);
  assert.ok(playoffAwayNight >= 6, `Expected evening away playoff legs too, got ${playoffAwayNight}/30`);

  // Deterministic across repeated calls
  assert.equal(
    resolveDecisionDayTimeOfDay({ year: 2029, clubId: 'hutnik', opponentName: 'Wisla', isDerby: true }),
    resolveDecisionDayTimeOfDay({ year: 2029, clubId: 'hutnik', opponentName: 'Wisla', isDerby: true })
  );
});
