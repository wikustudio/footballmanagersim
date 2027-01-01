import { describe, it, expect } from 'vitest';
import { ALL_CLUBS } from '../data/clubsData';
import {
  COUNTRIES,
  MOD_ONLY_COUNTRIES,
  getDomesticCupInfo,
  getFAInfo,
  getLeagueInfo,
  getMaxTier,
  getCountryMult,
  normalizeCountryCode,
  isReserveClub,
  getMinAllowedTierForReserve,
} from '../data/gameConstants';
import { getBaseModClubs } from '../engine/moddingEngine';
import { getOfficialModClubKitSpec } from '../mod-data/officialClubKits';
import { TIER1_CLUB_STADIUM_STYLES, resolveCuratedTier1StadiumStyle } from '../engine/tier1StadiumDesigns';
import { resolveIconicClubStadium } from '../engine/iconicClubStadiums';
import { getEffectiveStadiumName, computeStadiumArchitecture } from '../engine/liveSimVisualEngine';
import { UEFA_COUNTRIES, getRegion, getContinentalCupNames } from './regionHelpers';
import {
  REAL_TIER1_LEAGUE_URLS,
  REAL_DOMESTIC_CUP_URLS,
  REAL_SUPERCUP_URLS,
  getCompetitionLogo,
} from './competitionLogos';
import { getBroadcastNetwork } from './broadcastNetworks';
import { getCountryCurrency } from './currencyHelpers';
import { safeStorageRemove, safeStorageSet } from './safeStoragePolyfill';
import fs from 'fs';
import {
  drawShowcaseMatchup,
  getArenaEvent3DConfig,
  getShowcaseMatchupSpec,
  SHOWCASE_MATCHUPS,
  CONCERT_STAGE_OFFSET_FROM_WEST_EDGE,
  computeConcertBehindStageCutoffX,
} from '../engine/arenaEvent3DBuilder';
import { getNonMatchdayArenaEvents } from '../engine/macroRealismEngine';
import {
  computeStadiumDimensions3D,
  buildStadiumSeatLayout,
} from '../engine/stadiumWebGLCrowd';
import { resolveArenaEventStadiumSpec } from '../engine/arenaEventStadiumSpec';
import {
  getRegionalStadiumById,
  resolveClubRegionalStadium,
} from '../engine/regionalStadiums';
import { resolveClubStadiumStyle } from '../engine/liveSimVisualEngine';

describe('Netherlands & Belgium Mod-Only Tier 1–3 Expansion + 3D Arena Event Scenes', () => {
  const modClubs = getBaseModClubs();

  it('strictly keeps NED and BEL out of base-game ALL_CLUBS and populates 54 clubs each (18x3) in mod DB', () => {
    expect(ALL_CLUBS.filter((c) => c.country === 'NED' || c.country === 'BEL')).toHaveLength(0);
    expect(MOD_ONLY_COUNTRIES).toContain('NED');
    expect(MOD_ONLY_COUNTRIES).toContain('BEL');
    expect(COUNTRIES.NED?.name).toBe('Netherlands');
    expect(COUNTRIES.BEL?.name).toBe('Belgium');
    expect(normalizeCountryCode('Holland')).toBe('NED');
    expect(normalizeCountryCode('België')).toBe('BEL');

    for (const country of ['NED', 'BEL'] as const) {
      expect(getMaxTier(country)).toBe(3);
      for (const tier of [1, 2, 3]) {
        const tierClubs = modClubs.filter((c) => c.country === country && c.tier === tier);
        expect(tierClubs).toHaveLength(18);
        for (const c of tierClubs) {
          expect(c.logo).toBeTruthy();
          expect(c.stadium).toBeGreaterThanOrEqual(1500);
          expect(c.historicContext).toBeTruthy();
          expect(getOfficialModClubKitSpec(c.id)).toBeTruthy();
        }
      }
    }
  });

  it('provides authentic Dutch & Belgian league names, finances, Euro currency, real logos, domestic cups, UEFA integration, iconic 3D stadiums, and broadcasters', () => {
    // League structure & finances
    expect(getLeagueInfo(1, 'NED').name).toBe('Eredivisie');
    expect(getLeagueInfo(2, 'NED').name).toBe('Keuken Kampioen Divisie');
    expect(getLeagueInfo(3, 'NED').name).toBe('Tweede Divisie');
    expect(getLeagueInfo(1, 'BEL').name).toBe('Jupiler Pro League');
    expect(getLeagueInfo(2, 'BEL').name).toBe('Challenger Pro League');
    expect(getLeagueInfo(3, 'BEL').name).toBe('1ste Nationale');
    expect(getCountryMult('NED')).toBeGreaterThan(0.25);
    expect(getCountryMult('BEL')).toBeGreaterThan(0.20);
    expect(getCountryCurrency('NED')).toBe('€');
    expect(getCountryCurrency('BEL')).toBe('€');

    // Domestic cups & FA info
    expect(getDomesticCupInfo('NED', 1).name).toBe('KNVB Beker');
    expect(getDomesticCupInfo('BEL', 1).name).toBe('Croky Cup');
    expect(getFAInfo('NED').name).toBe('KNVB');
    expect(getFAInfo('BEL').name).toBe('RBFA');

    // Real competition & cup logos
    expect(REAL_TIER1_LEAGUE_URLS.NED).toContain('Eredivisie');
    expect(REAL_TIER1_LEAGUE_URLS.BEL).toContain('Belgian_Pro_League');
    expect(REAL_DOMESTIC_CUP_URLS.NED).toContain('KNVB_Beker');
    expect(REAL_DOMESTIC_CUP_URLS.BEL).toContain('Coupe_de_Belgique');
    expect(REAL_SUPERCUP_URLS.NED).toContain('Johan_Cruijff_Schaal');
    expect(REAL_SUPERCUP_URLS.BEL).toContain('Supercoupe_de_Belgique');
    expect(getCompetitionLogo({ kind: 'league', country: 'NED', tier: 1, isModActive: true })).toContain('Eredivisie');
    expect(getCompetitionLogo({ kind: 'league', country: 'BEL', tier: 1, isModActive: true })).toContain('Belgian_Pro_League');
    expect(getCompetitionLogo({ kind: 'cup', competitionId: 'dfb', country: 'NED', tier: 1, isModActive: true })).toContain('KNVB_Beker');
    expect(getCompetitionLogo({ kind: 'cup', competitionId: 'dfb', country: 'BEL', tier: 1, isModActive: true })).toContain('Coupe_de_Belgique');

    // UEFA CL / EL / ECL integration
    expect(UEFA_COUNTRIES).toContain('NED');
    expect(UEFA_COUNTRIES).toContain('BEL');
    expect(getRegion('NED')).toBe('UEFA');
    expect(getRegion('BEL')).toBe('UEFA');
    expect(getContinentalCupNames('NED').cl).toBe('Euro Champions Cup');
    expect(getContinentalCupNames('BEL').cl).toBe('Euro Champions Cup');

    // Reserve rules & Willem II Roman-numeral non-reserve exemption
    expect(isReserveClub('Willem II Tilburg')).toBe(false);
    expect(isReserveClub('Jong Ajax')).toBe(true);
    expect(isReserveClub('Club NXT')).toBe(true);
    expect(getMinAllowedTierForReserve('NED')).toBe(2);
    expect(getMinAllowedTierForReserve('BEL')).toBe(2);

    // Iconic 3D Stadiums & Tier 1 designs
    const ajax = modClubs.find((c) => c.id === 3802)!;
    const brugge = modClubs.find((c) => c.id === 3901)!;
    expect(TIER1_CLUB_STADIUM_STYLES['NED:3802']).toBeTruthy();
    expect(TIER1_CLUB_STADIUM_STYLES['BEL:3901']).toBeTruthy();
    expect(resolveCuratedTier1StadiumStyle(ajax)).toBeTruthy();
    expect(resolveCuratedTier1StadiumStyle(brugge)).toBeTruthy();
    expect(resolveIconicClubStadium(ajax)?.displayLandmarkName).toContain('Cruijff');
    expect(resolveIconicClubStadium(brugge)?.displayLandmarkName).toContain('Jan Breydel');
    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      expect(getEffectiveStadiumName(ajax)).toBe('Johan Cruijff ArenA');
      expect(getEffectiveStadiumName(brugge)).toBe('Jan Breydelstadion');
    } finally {
      safeStorageRemove('local', 'fms_real_mod_active');
    }

    // Broadcast networks (mod-only)
    expect(getBroadcastNetwork('NED', 'league', false, 1)).toBeNull();
    expect(getBroadcastNetwork('NED', 'league', true, 1)?.name).toBe('ESPN Netherlands');
    expect(getBroadcastNetwork('NED', 'KNVB Beker', true, 1)?.tagline).toBe('KNVB BEKER');
    expect(getBroadcastNetwork('BEL', 'league', true, 1)?.name).toBe('DAZN Belgium');
    expect(getBroadcastNetwork('BEL', 'Croky Cup', true, 1)?.tagline).toBe('CROKY CUP');
  });

  it('provides distinct 3D arena event configs for Concert, NFL Showcase, and Esports Finals', () => {
    const offers = getNonMatchdayArenaEvents({ stadiumCap: 55865, country: 'NED', tier: 1, isReserve: false });
    expect(offers).toHaveLength(3);
    expect(offers.every((o) => o.unlocked)).toBe(true);

    const concert = getArenaEvent3DConfig('concert_tour');
    expect(concert.isDaytime).toBe(false);
    expect(concert.cameraPresets).toHaveLength(4);
    expect(concert.subtitle.toLowerCase()).toContain('pitch');

    const nfl = getArenaEvent3DConfig('international_showcase');
    expect(nfl.isDaytime).toBe(true);
    expect(nfl.cameraPresets).toHaveLength(4);
    expect(nfl.subtitle.toLowerCase()).toContain('nfl');

    // Lucky draw covers exact 3 fixtures: Dallas vs. Houston (NFL), New England vs. Denver (NFL), Ireland vs. New Zealand (Rugby)
    expect(SHOWCASE_MATCHUPS).toHaveLength(3);
    const draw1 = drawShowcaseMatchup(() => 0.1);
    const draw2 = drawShowcaseMatchup(() => 0.5);
    const draw3 = drawShowcaseMatchup(() => 0.9);
    expect(draw1.id).toBe('dallas_houston');
    expect(draw1.sport).toBe('nfl');
    expect(draw1.label).toBe('Dallas vs. Houston');
    expect(draw2.id).toBe('new_england_denver');
    expect(draw2.sport).toBe('nfl');
    expect(draw2.label).toBe('New England vs. Denver');
    expect(draw3.id).toBe('ireland_new_zealand');
    expect(draw3.sport).toBe('rugby');
    expect(draw3.label).toBe('Ireland vs. New Zealand');
    expect(getShowcaseMatchupSpec('ireland_new_zealand').home.short).toBe('IRE');
    expect(getShowcaseMatchupSpec('ireland_new_zealand').away.short).toBe('NZL');

    const rugbyCfg = getArenaEvent3DConfig('international_showcase', 'ireland_new_zealand');
    expect(rugbyCfg.badgeLabel).toBe('RUGBY SHOWCASE');
    expect(rugbyCfg.headline).toContain('Ireland vs. New Zealand');
    expect(rugbyCfg.subtitle.toLowerCase()).toContain('rugby');

    const esports = getArenaEvent3DConfig('esports_festival');
    expect(esports.isDaytime).toBe(false);
    expect(esports.cameraPresets).toHaveLength(4);
    expect(esports.subtitle.toLowerCase()).toContain('jumbotron');
    expect(esports.subtitle.toLowerCase()).toContain('led');
  });

  it('excludes all behind-stage concert seats, keeps oval grass berm out of stands, and sets Leaderboard headline to Football Manager Sim', () => {
    // 1. Concert behind-stage cutoff cleanly clears West-end seats behind stage on both rectangular and oval bowls
    const archetypes = ['continental_bowl', 'olympic_track'] as const;
    for (const arch of archetypes) {
      const stArch = computeStadiumArchitecture(48000, arch);
      const dims = computeStadiumDimensions3D(stArch, false);
      const layout = buildStadiumSeatLayout(dims);
      const stageX = -dims.pitchHalfX + CONCERT_STAGE_OFFSET_FROM_WEST_EDGE;
      const cutoffX = computeConcertBehindStageCutoffX(dims.pitchHalfX);

      expect(cutoffX).toBeGreaterThan(stageX);

      let blockedCount = 0;
      let openCount = 0;
      for (let i = 0; i < layout.count; i++) {
        if (layout.x[i] < cutoffX) blockedCount++;
        else openCount++;
      }
      expect(blockedCount).toBeGreaterThan(0);
      expect(openCount).toBeGreaterThan(layout.count * 0.55);
    }

    // 2. Small oval grass berm spans strictly the open non-stand arc so grass never pokes through stands/seats
    const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
    expect(builderSrc).toContain('const bermArcStart = smallArcEnd + 0.004;');
    expect(builderSrc).toContain('const bermArcEnd = smallArcStart + Math.PI * 2 - 0.004;');
    expect(builderSrc).toContain('nonMatchdayEvent?: \'concert_tour\' | \'international_showcase\' | \'esports_festival\' | null;');
    expect(builderSrc).toContain('excludeSeatsBehindX?: number;');

    // 3. Leaderboard pinned headline partner is Football Manager Sim (never Wiku Studio)
    const wallSrc = fs.readFileSync('src/components/PressConferenceWall.tsx', 'utf-8');
    expect(wallSrc).toContain('Football Manager Sim');
    expect(wallSrc).not.toContain('Wiku Studio');
  });

  it('resolves exact home venue specs in ArenaEvent3DModal matching StadiumBowl3D (blueprints, filledCorners, VIP, and Ecuador T2 oval)', () => {
    const ajax = modClubs.find((c) => c.id === 3802)!;

    // 1. Default iconic resolution honors iconic stadium & vipHospitality / commercial policy
    const ajaxDefault = resolveArenaEventStadiumSpec(
      {
        club: ajax,
        stadiumStyle: undefined,
        stadiumBlueprintId: undefined,
        stadiumNamingRights: undefined,
        stadiumSectionSeating: { north: 'standing' },
        stadiumPolicy: 'balanced',
        vipHospitality: true,
        stadiumCondition: 88,
        totals: { trophies: 4 } as any,
        trophyHistory: [],
      },
      true
    );
    expect(ajaxDefault.iconicStadium?.id).toBeTruthy();
    expect(ajaxDefault.vipHospitalityActive).toBe(true);
    expect(ajaxDefault.stadiumSectionSeating).toEqual({ north: 'standing' });
    expect(ajaxDefault.trophiesWon).toBe(4);
    expect(ajaxDefault.stadiumCondition).toBe(88);
    expect(ajaxDefault.effectiveStyle).toBe(resolveClubStadiumStyle(ajax, undefined));

    const ajaxCommercial = resolveArenaEventStadiumSpec(
      {
        club: ajax,
        stadiumStyle: undefined,
        stadiumBlueprintId: undefined,
        stadiumNamingRights: undefined,
        stadiumSectionSeating: undefined,
        stadiumPolicy: 'commercial',
        vipHospitality: false,
        stadiumCondition: undefined,
        totals: undefined,
        trophyHistory: [{ name: 'Cup', year: 2026 } as any],
      },
      false
    );
    expect(ajaxCommercial.vipHospitalityActive).toBe(true);
    expect(ajaxCommercial.trophiesWon).toBe(1);
    expect(ajaxCommercial.stadiumCondition).toBe(100);

    // 2. Top-level state.stadiumBlueprintId overrides club.stadiumBlueprintId & disables iconicStadium
    const bp = getRegionalStadiumById('eu_german_kurve_arena');
    expect(bp).toBeTruthy();
    const overridden = resolveArenaEventStadiumSpec(
      {
        club: { ...ajax, stadiumBlueprintId: undefined },
        stadiumStyle: undefined,
        stadiumBlueprintId: bp!.id,
        stadiumNamingRights: undefined,
        stadiumSectionSeating: undefined,
        stadiumPolicy: 'balanced',
        vipHospitality: false,
        stadiumCondition: 95,
        totals: undefined,
        trophyHistory: [],
      },
      false
    );
    expect(overridden.iconicStadium).toBeNull();
    expect(overridden.regionalStadium.id).toBe('eu_german_kurve_arena');
    expect(overridden.effectiveStyle).toBe(bp!.baseStyle);

    // 3. Ecuador Tier 2 oval club resolves identically to StadiumBowl3D (olympic_track oval preserved)
    const ecuT2Oval = ALL_CLUBS.find(
      (c) =>
        c.country === 'ECU' &&
        c.tier === 2 &&
        resolveClubStadiumStyle(c, undefined) === 'olympic_track'
    );
    expect(ecuT2Oval).toBeTruthy();
    const ecuSpec = resolveArenaEventStadiumSpec(
      {
        club: ecuT2Oval!,
        stadiumStyle: undefined,
        stadiumBlueprintId: undefined,
        stadiumNamingRights: undefined,
        stadiumSectionSeating: undefined,
        stadiumPolicy: 'balanced',
        vipHospitality: false,
        stadiumCondition: 90,
        totals: undefined,
        trophyHistory: [],
      },
      false
    );
    const expectedStyle = resolveClubStadiumStyle(ecuT2Oval!, undefined);
    const expectedRegional = resolveClubRegionalStadium(
      { ...ecuT2Oval!, stadiumBlueprintId: undefined },
      ecuT2Oval!.stadium || 25000,
      null,
      expectedStyle
    );
    expect(ecuSpec.effectiveStyle).toBe('olympic_track');
    expect(ecuSpec.regionalStadium.id).toBe(expectedRegional.id);
    expect(ecuSpec.arch.hasRunningTrack).toBe(true);
  });
});
