import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRegionalAwayProximity,
  resolveClubTravelCoordinates,
} from './awayTravelProximity';
import {
  computeAwayCurvaProfile,
  getStadiumFanAllocationPolicy,
} from './clubCurvaScale';
import {
  computeMatchdayAwayTurnoutFactor,
  computeSeatOccupancyProfile,
  computeStadiumArchitecture,
} from './liveSimVisualEngine';
import {
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  CrowdSection,
  isSeatOccupied,
} from './stadiumWebGLCrowd';

function countSectionSeats(sectionBuf: Uint8Array, target: CrowdSection): number {
  let n = 0;
  for (let i = 0; i < sectionBuf.length; i++) {
    if (sectionBuf[i] === target) n++;
  }
  return n;
}

test('MLS / CAN / AUS / ARG shrink the AwayEnd guest pocket so home supporters fill the rest of the stand', () => {
  // Multi-tier MLS arena (e.g. 42,500 Atlanta / 30,321 NYC / 28,351 Toronto)
  const multiArch = computeStadiumArchitecture(42500, 'english_box');
  const multiDims = computeStadiumDimensions3D(multiArch, false);
  const gerMulti = buildStadiumSeatLayout(multiDims, 1, false, 'balanced', { country: 'GER', tier: 1, stadium: 42500 });
  const usaMulti = buildStadiumSeatLayout(multiDims, 1, false, 'balanced', { country: 'USA', tier: 1, stadium: 42500 });
  const argMulti = buildStadiumSeatLayout(multiDims, 1, false, 'balanced', { country: 'ARG', tier: 1, stadium: 42500 });

  const gerAway = countSectionSeats(gerMulti.section, CrowdSection.AwayEnd);
  const usaAway = countSectionSeats(usaMulti.section, CrowdSection.AwayEnd);
  const argAway = countSectionSeats(argMulti.section, CrowdSection.AwayEnd);
  const gerNorthHome = countSectionSeats(gerMulti.section, CrowdSection.NorthMain);
  const usaNorthHome = countSectionSeats(usaMulti.section, CrowdSection.NorthMain);

  assert.equal(getStadiumFanAllocationPolicy('USA').awaySectionAllowed, false);
  assert.equal(getStadiumFanAllocationPolicy('USA').awayDefaultPct, 3);
  assert.equal(usaMulti.awaySectionFootprint.isFullHeight, false, 'Multi-tier MLS guest pocket stays lower-tier only so home fans fill upper tier above');
  assert.ok(usaAway > 0, `MLS still keeps a compact guest pocket (got ${usaAway})`);
  assert.ok(usaAway < gerAway * 0.45, `MLS guest pocket (${usaAway}) must be less than 45% of GER 10% away end (${gerAway})`);
  assert.ok(argAway <= usaAway, `ARG domestic ban sliver (${argAway}) <= MLS pocket (${usaAway})`);
  assert.ok(usaNorthHome > gerNorthHome, `Reclaimed seats go straight to home fans in NorthMain (${usaNorthHome} > ${gerNorthHome})`);

  // Single-tier MLS soccer-specific ground (22,000 seats)
  const singleArch = computeStadiumArchitecture(22000, 'english_box');
  const singleDims = computeStadiumDimensions3D(singleArch, false);
  const gerSingle = buildStadiumSeatLayout(singleDims, 1, false, 'balanced', { country: 'GER', tier: 1, stadium: 22000 });
  const usaSingle = buildStadiumSeatLayout(singleDims, 1, false, 'balanced', { country: 'USA', tier: 1, stadium: 22000 });
  const gerSingleAway = countSectionSeats(gerSingle.section, CrowdSection.AwayEnd);
  const usaSingleAway = countSectionSeats(usaSingle.section, CrowdSection.AwayEnd);
  assert.ok(
    usaSingleAway > 0 && usaSingleAway < gerSingleAway * 0.55,
    `Single-tier MLS pocket (${usaSingleAway}) shrinks cleanly vs GER (${gerSingleAway})`
  );

  // Oval venue (e.g. BC Place / Olympic bowl)
  const ovalArch = computeStadiumArchitecture(54000, 'olympic_track');
  const ovalDims = computeStadiumDimensions3D(ovalArch, false);
  const gerOval = buildStadiumSeatLayout(ovalDims, 1, false, 'balanced', { country: 'GER', tier: 1, stadium: 54000 });
  const usaOval = buildStadiumSeatLayout(ovalDims, 1, false, 'balanced', { country: 'USA', tier: 1, stadium: 54000 });
  assert.ok(
    countSectionSeats(usaOval.section, CrowdSection.AwayEnd) <
      countSectionSeats(gerOval.section, CrowdSection.AwayEnd) * 0.40,
    'Oval MLS guest pocket shrinks tightly vs European 10% oval away sector'
  );
});

test('Regional closeness scales MLS & A-League away turnout (Toronto<->Montreal > Toronto<->NY >> Toronto<->LA)', () => {
  const toronto = { id: 1015, name: 'Toronto Red', country: 'USA', tier: 2, stadium: 28351 };
  const montreal = { id: 1008, name: 'Montreal Blue', country: 'USA', tier: 2, stadium: 19619 };
  const nyc = { id: 1011, name: 'New York Sky Blue', country: 'USA', tier: 1, stadium: 30321 };
  const nyRed = { id: 1012, name: 'New York Red', country: 'USA', tier: 1, stadium: 25000 };
  const laGalaxy = { id: 1021, name: 'Los Angeles Galaxy', country: 'USA', tier: 1, stadium: 27000 };

  const torMtl = computeRegionalAwayProximity(toronto, montreal);
  const torNy = computeRegionalAwayProximity(toronto, nyc);
  const torLa = computeRegionalAwayProximity(toronto, laGalaxy);
  const nyDerby = computeRegionalAwayProximity(nyc, nyRed);

  assert.equal(torMtl.known, true);
  assert.equal(torMtl.isRegionalClose, true);
  assert.equal(torMtl.isPassionateCorridor, true);
  assert.equal(torNy.isRegionalClose, true);
  assert.equal(torLa.band, 'long_haul');
  assert.equal(nyDerby.band, 'same_metro');

  assert.ok(
    torMtl.continentalTurnoutTarget > torNy.continentalTurnoutTarget,
    `Toronto<->Montreal (${torMtl.continentalTurnoutTarget}) > Toronto<->NY (${torNy.continentalTurnoutTarget})`
  );
  assert.ok(
    torNy.continentalTurnoutTarget > torLa.continentalTurnoutTarget + 0.25,
    `Toronto<->NY (${torNy.continentalTurnoutTarget}) >> Toronto<->LA (${torLa.continentalTurnoutTarget})`
  );

  // Real-name mod equivalents resolve identically
  const modTorMtl = computeRegionalAwayProximity(
    { name: 'Toronto FC', country: 'USA' },
    { name: 'CF Montréal', country: 'USA' }
  );
  assert.equal(modTorMtl.continentalTurnoutTarget, torMtl.continentalTurnoutTarget);

  // Average over 16 matchdays in computeMatchdayAwayTurnoutFactor
  let mtlSum = 0;
  let nySum = 0;
  let laSum = 0;
  for (let md = 1; md <= 16; md++) {
    mtlSum += computeMatchdayAwayTurnoutFactor(md, montreal.name, false, {
      tier: 1,
      homeClub: toronto,
      awayClub: montreal,
      hostCountry: 'USA',
    });
    nySum += computeMatchdayAwayTurnoutFactor(md, nyc.name, false, {
      tier: 1,
      homeClub: toronto,
      awayClub: nyc,
      hostCountry: 'USA',
    });
    laSum += computeMatchdayAwayTurnoutFactor(md, laGalaxy.name, false, {
      tier: 1,
      homeClub: toronto,
      awayClub: laGalaxy,
      hostCountry: 'USA',
    });
  }
  const mtlAvg = mtlSum / 16;
  const nyAvg = nySum / 16;
  const laAvg = laSum / 16;
  assert.ok(mtlAvg >= 0.85, `Montreal @ Toronto avg away turnout (${mtlAvg.toFixed(3)}) should pack the compact guest pocket`);
  assert.ok(nyAvg >= 0.70 && nyAvg < mtlAvg, `NY @ Toronto (${nyAvg.toFixed(3)}) should be strong but below Montreal (${mtlAvg.toFixed(3)})`);
  assert.ok(laAvg < 0.50, `LA @ Toronto (${laAvg.toFixed(3)}) should stay a smaller long-haul contingent`);

  // End-to-end 3D seat occupancy check inside Toronto's shrunk guest pocket
  const torArch = computeStadiumArchitecture(28351, 'english_box');
  const torLayout = buildStadiumSeatLayout(computeStadiumDimensions3D(torArch, false), 1, false, 'balanced', toronto);
  const countOccupiedAway = (awayClub: typeof montreal, turnoutFactor: number) => {
    const seatProfile = computeSeatOccupancyProfile(27800, 28351, true, { awayTurnoutFactor: turnoutFactor, tier: 1 });
    const curva = computeAwayCurvaProfile({
      hostCountry: 'USA',
      homeClub: toronto,
      awayClub,
      tier: 1,
      awayEndFill: seatProfile.awayEndFill,
    });
    let totalAwaySeats = 0;
    let filledAwaySeats = 0;
    for (let i = 0; i < torLayout.count; i++) {
      if (torLayout.section[i] === CrowdSection.AwayEnd) {
        totalAwaySeats++;
        if (isSeatOccupied(torLayout, i, seatProfile, 'balanced', false, 1, false, null, curva)) {
          filledAwaySeats++;
        }
      }
    }
    return { totalAwaySeats, filledAwaySeats, ratio: filledAwaySeats / Math.max(1, totalAwaySeats) };
  };

  const mtlOcc = countOccupiedAway(montreal, mtlAvg);
  const laOcc = countOccupiedAway(laGalaxy, laAvg);
  assert.ok(mtlOcc.ratio >= 0.72, `Montreal should fill >=72% of Toronto's compact guest pocket (got ${(mtlOcc.ratio * 100).toFixed(1)}%)`);
  assert.ok(laOcc.ratio < mtlOcc.ratio * 0.55, `LA Galaxy (${(laOcc.ratio * 100).toFixed(1)}%) fills far less than Montreal (${(mtlOcc.ratio * 100).toFixed(1)}%)`);
});

test('Country-scoped coordinate matchers prevent cross-nation homonym collisions', () => {
  assert.equal(resolveClubTravelCoordinates({ name: 'Perth Blue', country: 'SCO' }), null);
  assert.equal(resolveClubTravelCoordinates({ name: 'Newcastle United', country: 'ENG' }), null);
  assert.equal(resolveClubTravelCoordinates({ name: 'Arsenal London', country: 'ENG' }), null);
  assert.ok(resolveClubTravelCoordinates({ name: 'Perth Swan River', country: 'AUS' }) !== null);
  assert.ok(resolveClubTravelCoordinates({ name: 'Sydney Moore Park', country: 'AUS' }) !== null);

  const sydDerby = computeRegionalAwayProximity(
    { name: 'Sydney Moore Park', country: 'AUS' },
    { name: 'Western Sydney Parramatta', country: 'AUS' }
  );
  const sydPerth = computeRegionalAwayProximity(
    { name: 'Sydney Moore Park', country: 'AUS' },
    { name: 'Perth Swan River', country: 'AUS' }
  );
  assert.equal(sydDerby.band, 'same_metro');
  assert.equal(sydPerth.band, 'long_haul');
  assert.ok(sydDerby.continentalTurnoutTarget > sydPerth.continentalTurnoutTarget + 0.45);
});
