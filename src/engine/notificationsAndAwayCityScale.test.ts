import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../types';
import {
  buildActiveNotifications,
  computeMatchdayAwayTurnoutFactor,
  computeSeatOccupancyProfile,
} from './liveSimVisualEngine';
import {
  getClubCatchment,
  getAwayCityTurnoutScale,
} from './catchmentEngine';
import { computeAwayCurvaProfile } from './clubCurvaScale';

const makeCleanState = (overrides: Partial<GameState> = {}): GameState =>
  ({
    year: 2027,
    budget: 25000,
    mediaPressure: 18,
    boardWarning: false,
    boardUltimatum: false,
    sponsorsPitchedThisSeason: 3,
    arenaEventBookedYear: 2027,
    namingRightsSignedYear: 2027,
    stadiumNamingRights: {
      partnerName: 'AeroTech',
      stadiumDisplayName: 'AeroTech Arena',
      tier: 'national',
      annualPayoutK: 1500,
      signingBonusK: 500,
      totalYears: 4,
      yearsLeft: 3,
      signedYear: 2027,
    },
    currentCoach: {
      id: 'c1',
      name: 'Thomas Brandt',
      ovrBoost: 3,
      cost: 2200,
      repReq: 50,
      country: 'NED',
      contractYearsLeft: 3,
      style: 'possession',
    },
    skillPoints: 4,
    managerSkills: [],
    youthPipeline: [],
    club: {
      id: 3802,
      name: 'AFC Ajax',
      tier: 1,
      country: 'NED',
      baseOvr: 81,
      color: 'd2122e',
      stadium: 55865,
      squadSize: 25,
    },
    ...overrides,
  }) as unknown as GameState;

test('buildActiveNotifications stays empty when all club decisions are resolved', () => {
  const alerts = buildActiveNotifications(makeCleanState(), {
    net: 4000,
    wages: 12000,
    estRevenue: 16000,
  });
  assert.equal(alerts.length, 0, `Expected 0 alerts for clean state, got: ${alerts.map((a) => a.id).join(', ')}`);
});

test('buildActiveNotifications captures all actionable managerial decisions and sorts by urgency', () => {
  const state = makeCleanState({
    budget: 500,
    mediaPressure: 52,
    pressureMomentResolvedYear: 2026,
    boardUltimatum: true,
    sponsorsPitchedThisSeason: 1,
    arenaEventBookedYear: 2026,
    stadiumNamingRights: null,
    namingRightsSignedYear: 2026,
    tvCupJackpotAvailable: true,
    tvCupJackpotClaimed: false,
    skillPoints: 12,
    managerSkills: [],
    pendingSeasonFinishData: { year: 2027 } as any,
    pendingInternationalTournament: { year: 2027, offeredTeams: [{ id: 'NED', name: 'Netherlands' }] } as any,
    activeTransferSaga: { id: 's1', playerName: 'Lucas Bergvall' } as any,
    bankLoan: { principal: 10000, annualPayment: 2000, totalYears: 10, interestRate: 6, yearsLeft: 4 },
    currentCoach: {
      id: 'c1',
      name: 'Thomas Brandt',
      ovrBoost: 3,
      cost: 2200,
      repReq: 50,
      country: 'NED',
      contractYearsLeft: 1,
      style: 'possession',
    },
    youthPipeline: [{ id: 'y1', name: 'Jorrel Hato Jr', age: 17, timer: 0, status: 'ready', ovrGain: 2 } as any],
    club: {
      id: 3802,
      name: 'AFC Ajax',
      tier: 1,
      country: 'NED',
      baseOvr: 81,
      color: 'd2122e',
      stadium: 55865,
      squadSize: 16,
    } as any,
  });

  const alerts = buildActiveNotifications(
    state,
    { net: -1500, wages: 18000, estRevenue: 16500 },
    { supercupEligible: true, supercupTitle: 'Johan Cruijff Schaal', hasPendingEvent: true }
  );

  const ids = new Set(alerts.map((a) => a.id));
  for (const expected of [
    'season_wrapup_pending',
    'pending_event',
    'intl_tournament_invite',
    'active_transfer_saga',
    'coach_contract_expiring',
    'squad_roster_crisis',
    'board_confidence_critical',
    'pressure_moment_ready',
    'loan_repayment_risk',
    'proj_loss',
    'supercup_available',
    'tv_cup_jackpot',
    'youth_ready',
    'skill_points_unspent',
    'naming_rights',
    'arena_event_slot',
    'sponsor_slots',
  ]) {
    assert.ok(ids.has(expected), `Missing expected update bell decision: ${expected}`);
  }

  // Verify urgency ordering: rose before amber before emerald before sky
  const rank: Record<string, number> = { rose: 0, amber: 1, emerald: 2, sky: 3 };
  for (let i = 1; i < alerts.length; i++) {
    assert.ok(
      rank[alerts[i - 1].tone] <= rank[alerts[i].tone],
      `Alert order violated: ${alerts[i - 1].id}(${alerts[i - 1].tone}) before ${alerts[i].id}(${alerts[i].tone})`
    );
  }
});

test('buildActiveNotifications suppresses non-applicable arena events for small stadiums and reserve teams', () => {
  const smallGround = makeCleanState({
    arenaEventBookedYear: 2026,
    club: {
      id: 3818,
      name: 'Almere City FC',
      tier: 1,
      country: 'NED',
      baseOvr: 70,
      color: 'e30613',
      stadium: 4501,
      squadSize: 24,
    } as any,
  });
  const reserveTeam = makeCleanState({
    arenaEventBookedYear: 2026,
    tvCupJackpotAvailable: true,
    tvCupJackpotClaimed: false,
    stadiumNamingRights: null,
    namingRightsSignedYear: 2026,
    club: {
      id: 3835,
      name: 'Jong Ajax',
      tier: 2,
      country: 'NED',
      baseOvr: 66,
      color: 'd2122e',
      stadium: 20000,
      squadSize: 24,
      isReserve: true,
    } as any,
  });

  const smallAlerts = buildActiveNotifications(smallGround, { net: 500, wages: 2000, estRevenue: 2500 });
  const reserveAlerts = buildActiveNotifications(reserveTeam, { net: 500, wages: 2000, estRevenue: 2500 });

  assert.ok(!smallAlerts.some((a) => a.id === 'arena_event_slot'), '4,501-seat ground should not get arena_event_slot');
  assert.ok(!reserveAlerts.some((a) => a.id === 'arena_event_slot'), 'Reserve club should not get arena_event_slot');
  assert.ok(!reserveAlerts.some((a) => a.id === 'naming_rights'), 'Reserve club should not get naming_rights');
  assert.ok(!reserveAlerts.some((a) => a.id === 'tv_cup_jackpot'), 'Reserve club should not get tv_cup_jackpot');
});

test('catchmentEngine resolves Dutch and Belgian cities and scales getAwayCityTurnoutScale monotonically', () => {
  const ajax = getClubCatchment({ id: 3802, name: 'AFC Ajax', country: 'NED', tier: 1 });
  const feyenoord = getClubCatchment({ id: 3803, name: 'Feyenoord', country: 'NED', tier: 1 });
  const heerenveen = getClubCatchment({ id: 3809, name: 'SC Heerenveen', country: 'NED', tier: 1 });
  const volendam = getClubCatchment({ id: 3820, name: 'FC Volendam', country: 'NED', tier: 2 });
  const anderlecht = getClubCatchment({ id: 3902, name: 'RSC Anderlecht', country: 'BEL', tier: 1 });
  const antwerp = getClubCatchment({ id: 3905, name: 'Royal Antwerp FC', country: 'BEL', tier: 1 });
  const westerlo = getClubCatchment({ id: 3911, name: 'KVC Westerlo', country: 'BEL', tier: 1 });

  assert.equal(ajax.city, 'Amsterdam');
  assert.equal(feyenoord.city, 'Rotterdam');
  assert.equal(heerenveen.city, 'Heerenveen');
  assert.equal(volendam.city, 'Volendam');
  assert.equal(anderlecht.city, 'Brussels (Anderlecht)');
  assert.equal(antwerp.city, 'Antwerp');
  assert.equal(westerlo.city, 'Westerlo');

  assert.ok(ajax.population > feyenoord.population);
  assert.ok(feyenoord.population > heerenveen.population);
  assert.ok(heerenveen.population > volendam.population);
  assert.ok(anderlecht.population > antwerp.population);
  assert.ok(antwerp.population > westerlo.population);

  const scaleAjax = getAwayCityTurnoutScale({ id: 3802, name: 'AFC Ajax', country: 'NED', tier: 1 });
  const scaleUtrecht = getAwayCityTurnoutScale({ id: 3806, name: 'FC Utrecht', country: 'NED', tier: 1 });
  const scaleHeerenveen = getAwayCityTurnoutScale({ id: 3809, name: 'SC Heerenveen', country: 'NED', tier: 1 });
  const scaleVolendam = getAwayCityTurnoutScale({ id: 3820, name: 'FC Volendam', country: 'NED', tier: 2 });

  assert.ok(scaleAjax > scaleUtrecht, `Ajax (${scaleAjax}) should outscale Utrecht (${scaleUtrecht})`);
  assert.ok(scaleUtrecht > scaleHeerenveen, `Utrecht (${scaleUtrecht}) should outscale Heerenveen (${scaleHeerenveen})`);
  assert.ok(scaleHeerenveen > scaleVolendam, `Heerenveen (${scaleHeerenveen}) should outscale Volendam (${scaleVolendam})`);
});

test('Tier 1 away sections are almost always full and scale clearly with away city size', () => {
  const bigCityClub = { id: 3802, name: 'AFC Ajax', country: 'NED', tier: 1, stadium: 55865 };
  const midCityClub = { id: 3804, name: 'AZ Alkmaar', country: 'NED', tier: 1, stadium: 19500 };
  const smallTownClub = { id: 3817, name: 'RKC Waalwijk', country: 'NED', tier: 1, stadium: 7508 };

  let bigSum = 0;
  let midSum = 0;
  let smallSum = 0;

  for (let md = 1; md <= 24; md++) {
    const bigF = computeMatchdayAwayTurnoutFactor(md, bigCityClub.name, false, {
      tier: 1,
      awayClub: bigCityClub,
      hostCountry: 'NED',
    });
    const midF = computeMatchdayAwayTurnoutFactor(md, midCityClub.name, false, {
      tier: 1,
      awayClub: midCityClub,
      hostCountry: 'NED',
    });
    const smallF = computeMatchdayAwayTurnoutFactor(md, smallTownClub.name, false, {
      tier: 1,
      awayClub: smallTownClub,
      hostCountry: 'NED',
    });

    // Even at 72% home attendance, Tier 1 away section stays packed!
    const bigOcc = computeSeatOccupancyProfile(21600, 30000, true, { awayTurnoutFactor: bigF, tier: 1 });
    const smallOcc = computeSeatOccupancyProfile(21600, 30000, true, { awayTurnoutFactor: smallF, tier: 1 });

    assert.ok(bigOcc.awayEndFill >= 0.94, `Tier 1 big-city away fill on MD ${md} should be >= 0.94, got ${bigOcc.awayEndFill}`);
    assert.ok(smallOcc.awayEndFill >= 0.76, `Tier 1 small-town away fill on MD ${md} should stay strong (>= 0.76), got ${smallOcc.awayEndFill}`);

    bigSum += bigF;
    midSum += midF;
    smallSum += smallF;
  }

  const bigAvg = bigSum / 24;
  const midAvg = midSum / 24;
  const smallAvg = smallSum / 24;
  assert.ok(bigAvg > midAvg && midAvg > smallAvg, `Expected bigAvg(${bigAvg.toFixed(3)}) > midAvg(${midAvg.toFixed(3)}) > smallAvg(${smallAvg.toFixed(3)})`);

  // Also verify away curva profile scales with city population for comparable clubs in lower tiers
  const bigCityT2 = computeAwayCurvaProfile({
    hostCountry: 'NED',
    awayClub: { id: 3822, name: 'ADO Den Haag', country: 'NED', tier: 2, stadium: 15000 },
    tier: 2,
    awayEndFill: 0.78,
  });
  const smallTownT2 = computeAwayCurvaProfile({
    hostCountry: 'NED',
    awayClub: { id: 3824, name: 'De Graafschap', country: 'NED', tier: 2, stadium: 12600 },
    tier: 2,
    awayEndFill: 0.78,
  });
  assert.ok(
    bigCityT2.spanFrac > smallTownT2.spanFrac && bigCityT2.turnoutScale > smallTownT2.turnoutScale,
    `ADO Den Haag T2 (${bigCityT2.spanFrac}/${bigCityT2.turnoutScale}) should outscale De Graafschap T2 (${smallTownT2.spanFrac}/${smallTownT2.turnoutScale})`
  );
});
