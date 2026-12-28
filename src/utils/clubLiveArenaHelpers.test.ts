import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  abbreviateClubCode,
  buildClubShootoutSequence,
  computeClubLiveTelemetry,
  resolveClubLiveSponsorName,
  resolveClubMatchVenueConfig,
  resolveSupercupNeutralVenue,
} from '../engine/clubLiveArenaHelpers';
import { resolveWorldCupVenueHardware } from '../engine/worldCupStadiums';
import { Club, GameState } from '../types';
import { safeStorageRemove, safeStorageSet } from './safeStoragePolyfill';

const makeClub = (overrides: Partial<Club> = {}): Club =>
  ({
    id: 'test_club',
    name: 'FC Bayern München',
    country: 'Germany',
    league: 'Bundesliga',
    tier: 1,
    ovr: 86,
    budget: 85,
    stadium: 75000,
    stadiumName: 'Allianz Arena',
    stadiumStyle: 'continental_bowl',
    primary: '#DC052D',
    secondary: '#FFFFFF',
    rival: 'Borussia Dortmund',
    ...overrides,
  }) as Club;

const makeGameState = (overrides: Partial<GameState> = {}): GameState =>
  ({
    stadiumStyle: 'continental_bowl',
    stadiumRoofType: 'floating_ring',
    stadiumFloodlightType: 'modern_ring',
    stadiumScoreboardType: 'center_halo',
    pitchDesign: 'emerald_stripe',
    stadiumPolicy: 'ultras',
    vipHospitality: true,
    ultrasStandingSection: true,
    ...overrides,
  }) as GameState;

describe('clubLiveArenaHelpers', () => {
  it('abbreviates club names cleanly while stripping common football prefixes', () => {
    expect(abbreviateClubCode('FC Bayern München')).toBe('BAY');
    expect(abbreviateClubCode('Real Madrid')).toBe('MAD');
    expect(abbreviateClubCode('1. FC Köln')).toBe('KOL');
    expect(abbreviateClubCode('US Avranches')).toBe('AVR');
    expect(abbreviateClubCode('VfB Stuttgart')).toBe('STU');
    expect(abbreviateClubCode('Arsenal')).toBe('ARS');
    expect(abbreviateClubCode('SC')).toBe('SCX');
    expect(abbreviateClubCode('')).toBe('CLB');
  });

  it('uses the player own upgraded stadium for Home Decision Day matches', () => {
    const club = makeClub({
      name: 'Bury AFC',
      tier: 4,
      stadium: 14500,
      stadiumName: 'Gigg Lane',
      stadiumStyle: 'english_box',
    });
    const gs = makeGameState({
      stadiumNamingRights: {
        partnerName: 'Gigg Energy',
        stadiumDisplayName: 'New Gigg Arena',
        tier: 'regional',
        annualPayoutK: 500,
        signingBonusK: 200,
        totalYears: 3,
        yearsLeft: 2,
        signedYear: 2026,
      },
      stadiumStyle: 'english_box',
      stadiumRoofType: 'truss_canopy',
      stadiumFloodlightType: 'twin_towers',
      stadiumScoreboardType: 'dual_jumbotron',
      pitchDesign: 'club_heritage',
      stadiumPolicy: 'ultras',
      ultrasStandingSection: true,
    });

    const venue = resolveClubMatchVenueConfig({
      club,
      gameState: gs,
      opponentName: 'Salford City',
      isHomeMatch: true,
      isDecisionDay: true,
      competitionId: 'league',
    });

    expect(venue.useClubIdentity).toBe(true);
    expect(venue.name).toBe('New Gigg Arena');
    expect(venue.stadiumStyle).toBe('english_box');
    expect(venue.roofType).toBe('truss_canopy');
    expect(venue.floodlightType).toBe('twin_towers');
    expect(venue.scoreboardType).toBe('dual_jumbotron');
    expect(venue.pitchDesignId).toBe('club_heritage');
    expect(venue.capacity).toBe(14500);
    expect(venue.attendance).toBeGreaterThan(14000);
    expect(venue.timeOfDay).toBe('day');
    expect(venue.atmosphereTag).toBe('Home Fortress · Sold Out');
  });

  it('resolves iconic neutral Cup Final venues with authentic 3D architecture and night lighting', () => {
    const club = makeClub();
    const gs = makeGameState();

    const wembley = resolveClubMatchVenueConfig({
      club,
      gameState: gs,
      opponentName: 'Manchester City',
      isHomeMatch: false,
      isFinal: true,
      competitionId: 'cl',
      stadiumOverride: { name: 'Wembley Stadium, London', capacity: 90000 },
    });

    expect(wembley.useClubIdentity).toBe(false);
    expect(wembley.name).toBe('Wembley Stadium');
    expect(wembley.stadiumStyle).toBe('english_box');
    expect(wembley.roofType).toBe('arch_crown');
    expect(wembley.timeOfDay).toBe('night');
    expect(wembley.pitchDesignId).toBe('continental_carpet');
    expect(wembley.subtitle).toContain('London');
    expect(wembley.subtitle).toContain('Continental Showpiece');

    const olympiastadion = resolveClubMatchVenueConfig({
      club,
      gameState: gs,
      opponentName: 'RB Leipzig',
      isHomeMatch: false,
      isFinal: true,
      competitionId: 'cup',
      stadiumOverride: { name: 'Olympiastadion Berlin', capacity: 74475 },
    });

    expect(olympiastadion.stadiumStyle).toBe('olympic_track');
    expect(olympiastadion.timeOfDay).toBe('night');
    expect(olympiastadion.atmosphereTag).toBe('Cup Final Cauldron');
    expect(olympiastadion.stadiumColor).toBe('#1D4ED8');
    expect(olympiastadion.stadiumSecondaryColor).toBe('#334155');
    expect(olympiastadion.stadiumSeatPattern).toBe('classic');
    expect(wembley.stadiumColor).toBe('#B91C1C');
    expect(wembley.stadiumSecondaryColor).toBe('#7F1D1D');
    expect(wembley.stadiumSeatPattern).toBe('classic');

    const unknownFinal = resolveClubMatchVenueConfig({
      club: makeClub({ tier: 1, stadium: 30000 }),
      gameState: makeGameState(),
      opponentName: 'Rival FC',
      isHomeMatch: false,
      isFinal: true,
      competitionId: 'cup',
      stadiumOverride: { name: 'Neutral Civic Bowl', capacity: 60000 },
    });
    expect(unknownFinal.stadiumColor).toBe('#475569');
    expect(unknownFinal.stadiumSecondaryColor).toBe('#334155');

    const cupSrc = fs.readFileSync(path.resolve('src/components/CupRunModal.tsx'), 'utf8');
    expect(cupSrc).toContain("activeSponsorName={round === 'final' ? undefined : recentSponsorName}");
  });

  it('renders regional lower-tier away ties as daytime community grounds', () => {
    const club = makeClub({ tier: 5, stadium: 3200 });
    const gs = makeGameState();

    const venue = resolveClubMatchVenueConfig({
      club,
      gameState: gs,
      opponentName: 'Woking FC',
      isHomeMatch: false,
      isFinal: false,
      competitionId: 'reg',
      stadiumOverride: { name: 'Kingfield Ground', capacity: 3800 },
    });

    expect(venue.stadiumStyle).toBe('open_terrace');
    expect(venue.timeOfDay).toBe('day');
    expect(venue.pitchDesignId).toBe('classic_cut');
    expect(venue.useClubIdentity).toBe(false);
  });

  it('builds exact alternating FIFA shootout sequences for standard and sudden-death scorelines', () => {
    const cases: Array<[number, number]> = [
      [5, 4],
      [4, 2],
      [3, 2],
      [4, 5],
      [2, 4],
      [7, 6],
      [9, 8],
      [6, 7],
      [10, 9],
      [0, 3],
    ];

    for (const [uTarget, oTarget] of cases) {
      const seq = buildClubShootoutSequence(uTarget, oTarget);
      const userKicks = seq.filter((k) => k.taker === 'user');
      const oppKicks = seq.filter((k) => k.taker === 'opp');
      const userScored = userKicks.filter((k) => k.scored).length;
      const oppScored = oppKicks.filter((k) => k.scored).length;

      expect(userScored).toBe(uTarget);
      expect(oppScored).toBe(oTarget);
      expect(seq.length).toBeGreaterThanOrEqual(10);
      expect(userKicks.length).toBe(oppKicks.length);

      // Verify strict alternating user/opp order and monotonically increasing rounds
      seq.forEach((kick, idx) => {
        expect(kick.taker).toBe(idx % 2 === 0 ? 'user' : 'opp');
        expect(kick.round).toBe(Math.floor(idx / 2) + 1);
      });
    }
  });

  it('computes bounded possession, directive shifts, xG/shots progression, and stadium phases', () => {
    const tiki = computeClubLiveTelemetry({
      minute: 60,
      endMinute: 90,
      userOvr: 84,
      oppOvr: 78,
      userGoals: 2,
      oppGoals: 1,
      appliedDirective: 'Tiki-Taka',
      events: [],
      phase: 'match',
      goalBannerActive: false,
    });

    const bus = computeClubLiveTelemetry({
      minute: 60,
      endMinute: 90,
      userOvr: 84,
      oppOvr: 78,
      userGoals: 2,
      oppGoals: 1,
      appliedDirective: 'Park the Bus',
      events: [],
      phase: 'match',
      goalBannerActive: false,
    });

    expect(tiki.userPossession + tiki.oppPossession).toBe(100);
    expect(tiki.userPossession).toBeGreaterThan(bus.userPossession);
    expect(tiki.userPossession).toBeLessThanOrEqual(69);
    expect(bus.userPossession).toBeGreaterThanOrEqual(33);
    expect(Number(tiki.userXg)).toBeGreaterThan(Number(tiki.oppXg));
    expect(tiki.userShots).toBeGreaterThanOrEqual(2);

    const goalPhase = computeClubLiveTelemetry({
      minute: 42,
      endMinute: 90,
      userOvr: 80,
      oppOvr: 80,
      userGoals: 1,
      oppGoals: 0,
      events: [{ minute: 42, text: 'GOAL!', isGoal: true, forUser: true }],
      phase: 'match',
      goalBannerActive: true,
    });
    expect(goalPhase.stadiumPhase).toBe('goal');

    const htPhase = computeClubLiveTelemetry({
      minute: 45,
      endMinute: 90,
      userOvr: 80,
      oppOvr: 80,
      userGoals: 1,
      oppGoals: 0,
      events: [],
      phase: 'halftime',
      goalBannerActive: false,
    });
    expect(htPhase.stadiumPhase).toBe('idle');

    const etPhase = computeClubLiveTelemetry({
      minute: 90,
      endMinute: 120,
      userOvr: 80,
      oppOvr: 80,
      userGoals: 1,
      oppGoals: 1,
      events: [],
      phase: 'extra_time_banner',
      goalBannerActive: false,
    });
    expect(etPhase.stadiumPhase).toBe('setpiece');
  });

  it('wires ClubLiveMatchArena with World Cup simulation controls in both CupRunModal and DecisionDayModal', () => {
    const cupSrc = fs.readFileSync(path.resolve('src/components/CupRunModal.tsx'), 'utf8');
    const ddSrc = fs.readFileSync(path.resolve('src/components/DecisionDayModal.tsx'), 'utf8');
    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');

    expect(cupSrc).toContain('<ClubLiveMatchArena');
    expect(cupSrc).toContain('buildClubShootoutSequence');
    expect(cupSrc).toContain('stadiumOverride=');

    expect(ddSrc).toContain('<ClubLiveMatchArena');
    expect(ddSrc).toContain('buildClubShootoutSequence');
    expect(ddSrc).toContain('stadiumOverride=');

    expect(arenaSrc).toContain('resolveClubMatchVenueConfig');
    expect(arenaSrc).toContain('<StadiumBowl3D');
    expect(arenaSrc).toContain('PENALTY SHOOTOUT');
    expect(arenaSrc).toContain("EXTRA TIME · 91'–120'");
    expect(arenaSrc).toContain('Possession');

    const scSrc = fs.readFileSync(path.resolve('src/components/SupercupModal.tsx'), 'utf8');
    expect(scSrc).toContain('<ClubLiveMatchArena');
    expect(scSrc).toContain('resolveSupercupNeutralVenue');
  });

  it('resolves neutral Supercup stadiums and region-authentic continental atmosphere tags across all regions', () => {
    expect(resolveSupercupNeutralVenue('ENG').name).toContain('Wembley');
    expect(resolveSupercupNeutralVenue('GER').name).toContain('Olympiastadion');
    expect(resolveSupercupNeutralVenue('BRA').name).toContain('Mané Garrincha');
    expect(resolveSupercupNeutralVenue('JPN').name).toContain('National Stadium');
    expect(resolveSupercupNeutralVenue('USA').name).toContain('Rose Bowl');

    const gs = makeGameState();
    const conmebolVenue = resolveClubMatchVenueConfig({
      club: makeClub({ country: 'BRA' }),
      gameState: gs,
      opponentName: 'River Plate',
      isHomeMatch: false,
      isFinal: false,
      competitionId: 'cl',
    });
    expect(conmebolVenue.atmosphereTag).toBe('Copa Night');
    expect(conmebolVenue.atmosphereTag).not.toContain('European');

    const afcVenue = resolveClubMatchVenueConfig({
      club: makeClub({ country: 'JPN' }),
      gameState: gs,
      opponentName: 'Al-Hilal',
      isHomeMatch: false,
      isFinal: false,
      competitionId: 'cl',
    });
    expect(afcVenue.atmosphereTag).toBe('Asian Champions Night');

    const supercupVenue = resolveClubMatchVenueConfig({
      club: makeClub({ country: 'ENG' }),
      gameState: gs,
      opponentName: 'Liverpool Red',
      isHomeMatch: false,
      isFinal: true,
      competitionId: 'supercup',
      stadiumOverride: resolveSupercupNeutralVenue('ENG'),
    });
    expect(supercupVenue.name).toBe('Wembley Stadium');
    expect(supercupVenue.atmosphereTag).toBe('Supercup Curtain Raiser');
  });

  it('aligns HalftimeTacticalBar full-width inside ClubLiveMatchArena and preserves club tactic on Hold Shape', async () => {
    const { getHalftimeTacticalOptions } = await import('../engine/halftimeTacticsEngine');
    const opts = getHalftimeTacticalOptions(0, true);
    expect(opts.map((o) => o.label)).toEqual(['Hold Shape', 'Push Higher', 'Lock Down']);

    const htSrc = fs.readFileSync(path.resolve('src/components/HalftimeTacticalBar.tsx'), 'utf8');
    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');
    const cupSrc = fs.readFileSync(path.resolve('src/components/CupRunModal.tsx'), 'utf8');
    const ddSrc = fs.readFileSync(path.resolve('src/components/DecisionDayModal.tsx'), 'utf8');
    const scSrc = fs.readFileSync(path.resolve('src/components/SupercupModal.tsx'), 'utf8');

    expect(htSrc).not.toContain('max-w-md');
    expect(htSrc).toContain('items-stretch');
    expect(htSrc).toContain('data-testid="halftime-tactical-bar"');

    expect(arenaSrc).toContain('halftimeSlot');
    expect(arenaSrc).toMatch(/hold\\s\*shape\/i/);

    expect(cupSrc).toContain('halftimeSlot={');
    expect(ddSrc).toContain('halftimeSlot={');
    expect(scSrc).toContain('items-stretch');
  });

  it('varies Decision Day 3D match lighting between daytime and night instead of locking all deciders to night', () => {
    const club = makeClub({ id: 9001, name: 'Hutnik Kraków', country: 'POL', tier: 2, stadium: 6000 });
    let homeDerbyDays = 0;
    let homeDerbyNights = 0;
    let awayPlayoffDays = 0;
    let awayPlayoffNights = 0;

    for (let year = 2026; year < 2050; year++) {
      const gs = makeGameState({ year });
      const homeDecider = resolveClubMatchVenueConfig({
        club,
        gameState: gs,
        opponentName: `Rival ${year}`,
        isHomeMatch: true,
        isDecisionDay: true,
        isDerby: true,
        competitionId: 'league',
      });
      if (homeDecider.timeOfDay === 'day') homeDerbyDays++;
      else homeDerbyNights++;

      const awayPlayoff = resolveClubMatchVenueConfig({
        club,
        gameState: gs,
        opponentName: `Playoff ${year}`,
        isHomeMatch: false,
        isDecisionDay: true,
        isDerby: true,
        competitionId: 'league',
        stadiumOverride: { name: `Playoff Arena ${year}`, capacity: 12000 },
      });
      if (awayPlayoff.timeOfDay === 'day') awayPlayoffDays++;
      else awayPlayoffNights++;
    }

    expect(homeDerbyDays).toBeGreaterThanOrEqual(10);
    expect(homeDerbyNights).toBeGreaterThanOrEqual(2);
    expect(awayPlayoffDays).toBeGreaterThanOrEqual(8);
    expect(awayPlayoffNights).toBeGreaterThanOrEqual(4);
  });

  it('mirrors the exact current user venue for Home Cup Run ties (preserving auto hardware, custom colors, blueprint, iconic name, and ultras standing)', () => {
    const dortmund = makeClub({
      id: 2,
      name: 'Prussia Dortmund',
      country: 'GER',
      tier: 1,
      stadium: 81365,
      stadiumName: undefined,
      stadiumStyle: undefined,
    });
    const uncustomizedGs = {
      year: 2026,
      stadiumPolicy: 'balanced',
      vipHospitality: false,
    } as unknown as GameState;

    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      const homeCupDefault = resolveClubMatchVenueConfig({
        club: dortmund,
        gameState: uncustomizedGs,
        opponentName: 'Bavaria München',
        isHomeMatch: true,
        isFinal: false,
        competitionId: 'dfb',
      });

      expect(homeCupDefault.useClubIdentity).toBe(true);
      expect(homeCupDefault.name).toBe('Westfalenstadion');
      expect(homeCupDefault.capacity).toBe(81365);
      expect(homeCupDefault.explicitStadiumStyle).toBeUndefined();
      expect(homeCupDefault.roofType).toBe('auto');
      expect(homeCupDefault.floodlightType).toBe('auto');
      expect(homeCupDefault.scoreboardType).toBe('auto');
      expect(homeCupDefault.pitchDesignId).toBe('emerald_stripe');
      expect(homeCupDefault.ultrasStandingSection).toBeUndefined();
      expect(homeCupDefault.vipHospitalityActive).toBe(false);
    } finally {
      safeStorageRemove('local', 'fms_real_mod_active');
    }

    const customizedGs = makeGameState({
      stadiumBlueprintId: 'eu_victorian_brick_box',
      stadiumColor: '#1E3A8A',
      stadiumSecondaryColor: '#FACC15',
      stadiumSeatPattern: 'confetti',
      stadiumRoofType: 'cable_tension',
      stadiumFloodlightType: 'halo_paddles',
      stadiumScoreboardType: 'ribbon_wall',
      pitchDesign: 'club_heritage',
      ultrasStandingSection: true,
      stadiumPolicy: 'commercial',
      vipHospitality: false,
    });

    const homeCupCustom = resolveClubMatchVenueConfig({
      club: makeClub({ id: 48, name: 'SpVgg Unterhaching', country: 'GER', tier: 3, stadium: 32500, stadiumName: undefined, stadiumStyle: undefined }),
      gameState: customizedGs,
      opponentName: 'FC Bayern München',
      isHomeMatch: true,
      isFinal: false,
      competitionId: 'dfb',
    });

    expect(homeCupCustom.useClubIdentity).toBe(true);
    expect(homeCupCustom.capacity).toBe(32500);
    expect(homeCupCustom.stadiumBlueprintId).toBe('eu_victorian_brick_box');
    expect(homeCupCustom.stadiumColor).toBe('#1E3A8A');
    expect(homeCupCustom.stadiumSecondaryColor).toBe('#FACC15');
    expect(homeCupCustom.stadiumSeatPattern).toBe('confetti');
    expect(homeCupCustom.roofType).toBe('cable_tension');
    expect(homeCupCustom.floodlightType).toBe('halo_paddles');
    expect(homeCupCustom.scoreboardType).toBe('ribbon_wall');
    expect(homeCupCustom.pitchDesignId).toBe('club_heritage');
    expect(homeCupCustom.ultrasStandingSection).toBe(true);
    expect(homeCupCustom.vipHospitalityActive).toBe(true);

    // Contract check: CupRunModal uses user home stadium for QF/SF and neutral override only for finals,
    // and ClubLiveMatchArena forwards stadiumColor & stadiumSecondaryColor to StadiumBowl3D.
    const cupSrc = fs.readFileSync(path.resolve('src/components/CupRunModal.tsx'), 'utf8');
    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');
    expect(cupSrc).toContain("isHomeMatch={round !== 'final'}");
    expect(cupSrc).toContain("stadiumOverride={round === 'final' ? stadium : null}");
    expect(arenaSrc).toContain('stadiumColor={venue.useClubIdentity || isFinal ? venue.stadiumColor : undefined}');
    expect(arenaSrc).toContain('stadiumSecondaryColor={venue.useClubIdentity || isFinal ? venue.stadiumSecondaryColor : undefined}');
    expect(arenaSrc).toContain("stadiumSeatPattern={venue.useClubIdentity ? venue.stadiumSeatPattern : isFinal ? 'classic' : undefined}");
  });

  it('resolves Away Playoff Leg 1 to the real host opponent ground with auto iconic hardware and flips pitch identity cleanly', () => {
    const userClub = makeClub({
      id: 48,
      name: 'SpVgg Unterhaching',
      country: 'GER',
      tier: 3,
      stadium: 15053,
      color: '#dc2626',
    });
    const hostOpponent: Partial<Club> = {
      id: 19,
      name: 'FC Schalke 04',
      country: 'GER',
      tier: 2,
      stadium: 62271,
      color: '#004D9D',
    };
    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      const awayLeg = resolveClubMatchVenueConfig({
        club: userClub,
        gameState: makeGameState(),
        opponentName: 'FC Schalke 04',
        hostClub: hostOpponent,
        isHomeMatch: false,
        isFinal: false,
        isDecisionDay: true,
        competitionId: 'promotion_playoff',
      });

      expect(awayLeg.useClubIdentity).toBe(false);
      expect(awayLeg.name).toBe('Veltins-Arena');
      expect(awayLeg.capacity).toBe(62271);
      expect(awayLeg.roofType).toBe('auto');
      expect(awayLeg.floodlightType).toBe('auto');
      expect(awayLeg.scoreboardType).toBe('auto');
    } finally {
      safeStorageRemove('local', 'fms_real_mod_active');
    }

    const ddSrc = fs.readFileSync(path.resolve('src/components/DecisionDayModal.tsx'), 'utf8');
    expect(ddSrc).toContain('name: getEffectiveStadiumName(oppClub, null)');
    expect(ddSrc).not.toContain('`${oppClub.name} Stadium`');
  });

  it('defers roofType to auto for iconic neutral Final/World Cup grounds with bespoke roof landmarks while preserving Wembley arch', () => {
    expect(resolveWorldCupVenueHardware('Wembley Stadium', 'english_box', 90000).roofType).toBe('arch_crown');
    expect(resolveWorldCupVenueHardware('San Siro', 'continental_bowl', 75923).roofType).toBe('auto');
    expect(resolveWorldCupVenueHardware('Santiago Bernabéu', 'continental_bowl', 83186).roofType).toBe('auto');
    expect(resolveWorldCupVenueHardware('Olympiastadion Berlin', 'olympic_track', 74475).roofType).toBe('auto');
    expect(resolveWorldCupVenueHardware('Anfield', 'english_box', 61276).roofType).toBe('auto');
  });

  it('enforces behind-closed-doors stadium bans and resolves real sponsor names on home live arenas', () => {
    const club = makeClub({ id: 2, name: 'Borussia Dortmund', country: 'GER', stadium: 81365 });
    const bannedState = makeGameState({
      activeRareStadiumEvent: {
        id: 'ban_1',
        type: 'stadium_ban',
        year: 2026,
        title: 'Closed-Doors Stadium Ban',
        badge: 'STADIUM BAN',
        bannerText: 'CLOSED DOORS',
        summary: 'Disciplinary sanction',
        triggerReason: 'Pyro incident',
        tone: 'ban',
        blocksUltrasOvrBonus: true,
        emptyCurvaOnly: false,
        emptyAllStands: true,
        forceSellout: false,
        attendanceMultiplier: 0,
        gateRevenueMultiplier: 0,
        ovrModifier: 0,
        moraleDelta: -2,
      },
      stadiumNamingRights: {
        partnerName: 'Apex Aviation',
        stadiumDisplayName: 'Apex Park',
        tier: 'global',
        annualPayoutK: 2000,
        signingBonusK: 1000,
        totalYears: 5,
        yearsLeft: 4,
        signedYear: 2026,
      },
    });

    const venue = resolveClubMatchVenueConfig({
      club,
      gameState: bannedState,
      opponentName: 'RB Leipzig',
      isHomeMatch: true,
      isFinal: false,
      competitionId: 'dfb',
    });

    expect(venue.attendance).toBe(0);
    expect(venue.atmosphereTag).toContain('Stadium Ban');
    expect(venue.subtitle).toContain('Behind Closed Doors');

    expect(resolveClubLiveSponsorName(bannedState, 'NovaBank')).toBe('NovaBank');
    expect(resolveClubLiveSponsorName(bannedState)).toBe('Apex Aviation');
    expect(
      resolveClubLiveSponsorName(
        makeGameState({
          club: makeClub({
            customKit: {
              home: {
                pattern: 'solid',
                collar: 'crew',
                primaryColor: '#111111',
                secondaryColor: '#222222',
                trimColor: '#ffffff',
                shortsColor: '#111111',
                socksColor: '#111111',
                showCrest: true,
                showSponsor: true,
                sponsorText: 'Custom Corp',
              },
              away: {
                pattern: 'solid',
                collar: 'crew',
                primaryColor: '#ffffff',
                secondaryColor: '#111111',
                trimColor: '#111111',
                shortsColor: '#ffffff',
                socksColor: '#ffffff',
                showCrest: true,
                showSponsor: true,
              },
            },
          }),
        })
      )
    ).toBe('Custom Corp');

    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');
    expect(arenaSrc).toContain('activeRareStadiumEvent={venue.useClubIdentity ? gameState.activeRareStadiumEvent : null}');
    expect(arenaSrc).not.toContain('activeSponsors');
    expect(arenaSrc).not.toContain('if (!venue.useClubIdentity) return null;');
  });

  it('themes live commentary feeds to match the active competition broadcast design and wires 50/50 final crowds', () => {
    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');
    const feedIdx = arenaSrc.indexOf('commentary-feed');
    expect(feedIdx).toBeGreaterThan(-1);
    const feedSection = arenaSrc.slice(Math.max(0, feedIdx - 400), feedIdx + 2400);
    expect(feedSection).toContain('brand.topBarBgHex');
    expect(feedSection).toContain('brand.borderHex');
    expect(feedSection).toContain('brand.topStripeGradient');
    expect(feedSection).toContain('brand.accentLightHex');
    expect(feedSection).not.toContain('bg-[#FAF9F6]');
    expect(feedSection).not.toContain('bg-white border-[#E6E3DC]');

    const wcModalSrc = fs.readFileSync(path.resolve('src/components/InternationalTournamentModal.tsx'), 'utf8');
    const finalTickerIdx = wcModalSrc.indexOf('Commentary Ticker');
    expect(finalTickerIdx).toBeGreaterThan(-1);
    const finalTickerBlock = wcModalSrc.slice(finalTickerIdx, finalTickerIdx + 900);
    expect(finalTickerBlock).toContain('bg-[#0F172A]');
    expect(finalTickerBlock).not.toContain('bg-[#FAF9F6]');

    const bowlSrc = fs.readFileSync(path.resolve('src/components/StadiumBowl3D.tsx'), 'utf8');
    const webglSrc = fs.readFileSync(path.resolve('src/components/StadiumWebGL3D.tsx'), 'utf8');
    const builderSrc = fs.readFileSync(path.resolve('src/engine/stadiumWebGLBuilder.ts'), 'utf8');
    const ddSrc = fs.readFileSync(path.resolve('src/components/DecisionDayModal.tsx'), 'utf8');

    expect(bowlSrc).toContain('isNeutralFinalSplit');
    expect(bowlSrc).toContain("data-crowd-split={isNeutralFinalSplit ? '50-50' : 'home-away'}");
    expect(webglSrc).toContain("'data-crowd-split'");
    expect(builderSrc).toContain('isNeutralClubFinal');
    expect(ddSrc).toContain('isSingleLegPlayoffFinal');
  });

  it('orders away two-legged playoff scoreboards host-first to match the active home 3D stadium and fixes onboarding/copy regressions', () => {
    const arenaSrc = fs.readFileSync(path.resolve('src/components/ClubLiveMatchArena.tsx'), 'utf8');
    expect(arenaSrc).toContain('const leftClub = isAwayHostVenue ? awayClub : homeClub;');
    expect(arenaSrc).toContain('const rightClub = isAwayHostVenue ? homeClub : awayClub;');
    expect(arenaSrc).toContain('const leftGoals = isAwayHostVenue ? oppGoals : userGoals;');
    expect(arenaSrc).toContain('const rightGoals = isAwayHostVenue ? userGoals : oppGoals;');

    const ddSrc = fs.readFileSync(path.resolve('src/components/DecisionDayModal.tsx'), 'utf8');
    expect(ddSrc).toContain('const isAwayLeg1 = isTwoLegged && currentLeg === 1;');
    expect(ddSrc).toContain('First Leg Result · Away at {oppClub.name}');
    expect(ddSrc).toContain('{leg1Result.opp} – {leg1Result.me}');

    const onboardingSrc = fs.readFileSync(path.resolve('src/components/Onboarding.tsx'), 'utf8');
    expect(onboardingSrc).toContain('A rising star in the coaching world.');
    expect(onboardingSrc).not.toContain('A rising star in the sporting director world.');
    expect(onboardingSrc).toContain("useState<string>('Tiki-Taka')");

    const coachSrc = fs.readFileSync(path.resolve('src/engine/coachEngine.ts'), 'utf8');
    expect(coachSrc).not.toContain("name: 'Desperate Interim'");

    const workspaceSrc = fs.readFileSync(path.resolve('src/components/WorkspaceTabs.tsx'), 'utf8');
    expect(workspaceSrc).toContain('>Director Rep</div>');
    expect(workspaceSrc).toContain('>Executive / 100</div>');

    const rivalrySrc = fs.readFileSync(path.resolve('src/engine/rivalryEngine.ts'), 'utf8');
    expect(rivalrySrc).toContain("'rhine düsseldorf 95'");
  });
});

