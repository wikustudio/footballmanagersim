import { describe, expect, it } from 'vitest';
import {
  applyRareStadiumEventAttendance,
  buildRareStadiumEvent,
  evaluateRareStadiumEventForNewSeason,
  getRareStadiumEventOvrModifier,
  shouldSuppressUltrasHomeEdge,
} from '../engine/rareStadiumEventEngine';
import { computeMatchdayOvrBreakdown } from '../engine/ovrAndYouthHelpers';
import {
  calculateClubFinancials,
  calculateExpectedAttendance,
} from '../data/gameConstants';
import {
  buildFluctuatingMatchdayAttendances,
  calculateProbabilisticSeason,
} from '../engine/seasonSimEngine';
import {
  CrowdSection,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  isSeatOccupied,
} from '../engine/stadiumWebGLCrowd';
import {
  computeSeatOccupancyProfile,
  computeStadiumArchitecture,
} from '../engine/liveSimVisualEngine';
import type { Club, FanCultureIncident, GameState, StadiumPolicy } from '../types';

const sampleClub: Club = {
  id: 101,
  name: 'FC Rheinstadt',
  country: 'GER',
  tier: 1,
  baseOvr: 78,
  ovr: 78,
  stadium: 40000,
  fanBase: 450000,
  color: '#1D4ED8',
  morale: 82,
  academyLevel: 3,
  medicalLevel: 3,
};

const samplePyroIncident: FanCultureIncident = {
  id: 'pyro_2027',
  year: 2027,
  type: 'pyro_fine',
  country: 'GER',
  culture: 'high_pyro',
  authorityName: 'DFB Sports Court',
  fineK: 45,
  moraleDelta: -2,
  isPyroFine: true,
  headline: 'DFB Sports Court: Pyrotechnic Flare Fine',
  summary: 'Pyrotechnics ignited in the Home Curva.',
};

describe('Rare 1-Season Visual Stadium Events', () => {
  it('STRICT GATING: Stadium Ban can ONLY trigger under Ultras First and NEVER under balanced, family, or commercial', () => {
    const nonUltrasPolicies: StadiumPolicy[] = ['balanced', 'family', 'commercial'];
    for (const policy of nonUltrasPolicies) {
      for (let i = 0; i < 200; i++) {
        const rolled = evaluateRareStadiumEventForNewSeason({
          stadiumPolicy: policy,
          year: 2028 + i * 5,
          seasonCount: 4,
          yearsAtCurrentClub: 3,
          country: 'GER',
          clubName: sampleClub.name,
          clubId: sampleClub.id,
          tier: 1,
          finishedPos: 17,
          boardTargetFinish: 8,
          wasRelegated: true,
          wasPromoted: false,
          wonTrophy: false,
          morale: 30,
          mediaPressure: 95,
          derbyLossesThisSeason: 2,
          derbyMatchesThisSeason: 2,
          hasNamingRightsSold: true,
          isPublic: true,
          fanCultureIncident: samplePyroIncident,
          rng: () => i / 10000,
        });
        expect(rolled?.type).not.toBe('stadium_ban');
        if (policy !== 'commercial') {
          expect(rolled?.type).not.toBe('ultra_strike');
        }
      }
    }

    const banEvt = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'ultras',
      year: 2028,
      seasonCount: 3,
      yearsAtCurrentClub: 2,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 12,
      boardTargetFinish: 10,
      wasRelegated: false,
      wasPromoted: false,
      wonTrophy: false,
      morale: 70,
      mediaPressure: 70,
      derbyLossesThisSeason: 1,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: false,
      isPublic: false,
      fanCultureIncident: samplePyroIncident,
      rng: () => 0.005,
    });
    expect(banEvt).not.toBeNull();
    expect(banEvt?.type).toBe('stadium_ban');
    expect(banEvt?.emptyAllStands).toBe(true);
    expect(banEvt?.attendanceMultiplier).toBe(0);
  });

  it('STRICT GATING: Club Legend Testimonial can ONLY trigger under Balanced Tradition or Grassroots & Family', () => {
    const disallowedPolicies: StadiumPolicy[] = ['ultras', 'commercial'];
    for (const policy of disallowedPolicies) {
      for (let i = 0; i < 200; i++) {
        const rolled = evaluateRareStadiumEventForNewSeason({
          stadiumPolicy: policy,
          year: 2029 + i * 5,
          seasonCount: 5,
          yearsAtCurrentClub: 5,
          country: 'ENG',
          clubName: 'Northport FC',
          clubId: 55,
          tier: 1,
          finishedPos: 1,
          boardTargetFinish: 6,
          wasRelegated: false,
          wasPromoted: false,
          wonTrophy: true,
          morale: 98,
          mediaPressure: 10,
          derbyLossesThisSeason: 0,
          derbyMatchesThisSeason: 2,
          hasNamingRightsSold: false,
          isPublic: false,
          fanCultureIncident: null,
          rng: () => i / 10000,
        });
        expect(rolled?.type).not.toBe('club_legend_testimonial');
      }
    }

    for (const allowedPolicy of ['balanced', 'family'] as StadiumPolicy[]) {
      const legendEvt = evaluateRareStadiumEventForNewSeason({
        stadiumPolicy: allowedPolicy,
        year: 2029,
        seasonCount: 4,
        yearsAtCurrentClub: 3,
        country: 'ITA',
        clubName: 'AC Verona',
        clubId: 77,
        tier: 1,
        finishedPos: 4,
        boardTargetFinish: 8,
        wasRelegated: false,
        wasPromoted: false,
        wonTrophy: true,
        morale: 90,
        mediaPressure: 20,
        derbyLossesThisSeason: 0,
        derbyMatchesThisSeason: 2,
        hasNamingRightsSold: false,
        isPublic: false,
        fanCultureIncident: null,
        rng: () => 0.01,
      });
      expect(legendEvt).not.toBeNull();
      expect(legendEvt?.type).toBe('club_legend_testimonial');
      expect(legendEvt?.legendName).toBeTruthy();
      expect(legendEvt?.forceSellout).toBe(false);
      expect(legendEvt?.attendanceMultiplier).toBe(1.35);
      expect(legendEvt?.ovrModifier).toBe(1);
    }
  });

  it('triggers Ultra Strike under Ultras First when supporter tension exists and respects 4-season cooldown', () => {
    let call = 0;
    const seqRng = () => (call++ === 0 ? 0.5 : 0.01);

    const strikeEvt = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'ultras',
      year: 2029,
      seasonCount: 4,
      yearsAtCurrentClub: 3,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 15,
      boardTargetFinish: 8,
      wasRelegated: false,
      wasPromoted: false,
      wonTrophy: false,
      morale: 52,
      mediaPressure: 72,
      derbyLossesThisSeason: 2,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: false,
      fanCultureIncident: null,
      rng: seqRng,
    });
    expect(strikeEvt?.type).toBe('ultra_strike');
    expect(strikeEvt?.blocksUltrasOvrBonus).toBe(true);
    expect(strikeEvt?.emptyCurvaOnly).toBe(true);

    const blockedByCooldown = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'ultras',
      year: 2031,
      seasonCount: 6,
      yearsAtCurrentClub: 5,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 17,
      boardTargetFinish: 8,
      wasRelegated: true,
      wasPromoted: false,
      wonTrophy: false,
      morale: 20,
      mediaPressure: 95,
      derbyLossesThisSeason: 2,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: true,
      fanCultureIncident: samplePyroIncident,
      lastRareStadiumEventYear: 2029,
      rng: () => 0.0,
    });
    expect(blockedByCooldown).toBeNull();
  });

  it('blocks Ultras First +1 Squad OVR on Ultra Strike and lifts +1 OVR on Club Legend Testimonial without mutating baseOvr', () => {
    const ultraStrike = buildRareStadiumEvent('ultra_strike', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Derby loss',
    });
    const legendEvt = buildRareStadiumEvent('club_legend_testimonial', {
      year: 2030,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Trophy win',
    });

    expect(
      getRareStadiumEventOvrModifier({
        stadiumPolicy: 'ultras',
        activeRareStadiumEvent: ultraStrike,
      })
    ).toBe(-1);
    expect(
      shouldSuppressUltrasHomeEdge({
        stadiumPolicy: 'ultras',
        activeRareStadiumEvent: ultraStrike,
      })
    ).toBe(true);

    const baseState = {
      club: { ...sampleClub, baseOvr: 79 },
      tactic: 'Total Football',
      currentCoach: null,
      clubIdentity: undefined,
      managerSkills: [],
      hasNewManagerBounce: false,
      coachTenure: 1,
      staleTactic: undefined,
      consecutiveTitlesWithSameTactic: 0,
      pressureBoostOvr: 0,
      mediaPressure: 20,
      pressureChoiceThisSeason: null,
      stadiumPolicy: 'ultras' as StadiumPolicy,
    };

    const normalBreakdown = computeMatchdayOvrBreakdown({
      ...baseState,
      activeRareStadiumEvent: null,
    });
    const strikeBreakdown = computeMatchdayOvrBreakdown({
      ...baseState,
      activeRareStadiumEvent: ultraStrike,
    });
    const legendBreakdown = computeMatchdayOvrBreakdown({
      ...baseState,
      stadiumPolicy: 'balanced',
      activeRareStadiumEvent: legendEvt,
    });

    expect(strikeBreakdown.rareStadiumEventMod).toBe(-1);
    expect(strikeBreakdown.effectiveMatchdayOvr).toBe(normalBreakdown.effectiveMatchdayOvr - 1);
    expect(legendBreakdown.rareStadiumEventMod).toBe(1);
    expect(legendBreakdown.effectiveMatchdayOvr).toBe(normalBreakdown.effectiveMatchdayOvr + 1);
  });

  it('impacts expected attendance, matchday schedule attendance, and club matchday income accurately', () => {
    const strikeEvt = buildRareStadiumEvent('ultra_strike', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Derby defeat',
    });
    const banEvt = buildRareStadiumEvent('stadium_ban', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Pyro fines',
    });
    const legendEvt = buildRareStadiumEvent('club_legend_testimonial', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Club unity',
    });

    const baseAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2029,
      stadiumPolicy: 'ultras',
    });
    const strikeAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2029,
      stadiumPolicy: 'ultras',
      activeRareStadiumEvent: strikeEvt,
    });
    const banAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2029,
      stadiumPolicy: 'ultras',
      activeRareStadiumEvent: banEvt,
    });
    const legendAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2029,
      stadiumPolicy: 'balanced',
      activeRareStadiumEvent: legendEvt,
    });

    expect(strikeAtt).toBe(Math.round(baseAtt * 0.78));
    expect(banAtt).toBe(0);
    expect(legendAtt).toBe(sampleClub.stadium);

    const fixtures = Array.from({ length: 10 }, (_, idx) => ({
      matchday: idx + 1,
      opponentId: 200 + idx,
      opponentOvr: 76,
    }));
    const banMatchdays = buildFluctuatingMatchdayAttendances({
      fixtures,
      targetAvgAtt: 0,
      stadiumCapacity: sampleClub.stadium,
      leagueAvgOvr: 78,
    });
    expect(banMatchdays.every((a) => a === 0)).toBe(true);

    const baseFin = calculateClubFinancials({
      club: sampleClub,
      budget: 20000,
      year: 2029,
      stadiumPolicy: 'ultras',
    });
    const strikeFin = calculateClubFinancials({
      club: sampleClub,
      budget: 20000,
      year: 2029,
      stadiumPolicy: 'ultras',
      activeRareStadiumEvent: strikeEvt,
    });
    const banFin = calculateClubFinancials({
      club: sampleClub,
      budget: 20000,
      year: 2029,
      stadiumPolicy: 'ultras',
      activeRareStadiumEvent: banEvt,
    });
    const balancedFin = calculateClubFinancials({
      club: sampleClub,
      budget: 20000,
      year: 2029,
      stadiumPolicy: 'balanced',
    });
    const legendFin = calculateClubFinancials({
      club: sampleClub,
      budget: 20000,
      year: 2029,
      stadiumPolicy: 'balanced',
      activeRareStadiumEvent: legendEvt,
    });

    expect(banFin.matchdayIncomeK).toBe(0);
    expect(strikeFin.matchdayIncomeK).toBeLessThan(baseFin.matchdayIncomeK);
    expect(legendFin.matchdayIncomeK).toBeGreaterThan(balancedFin.matchdayIncomeK);

    // Tier 11 oversized stadium regression: 764 baseline in 15,500-seat Stadion am Quenz must surge realistically (~1,031), NEVER 15,500!
    const tier11Surged = applyRareStadiumEventAttendance(764, 15500, legendEvt);
    expect(tier11Surged).toBe(Math.round(764 * 1.35));
    expect(tier11Surged).toBeLessThan(1500);

    // Legacy saved testimonial payloads (with old forceSellout: true, attendanceMultiplier: 1.0) must also be healed
    const legacySavedLegend = { ...legendEvt, forceSellout: true, attendanceMultiplier: 1.0 };
    expect(applyRareStadiumEventAttendance(764, 15500, legacySavedLegend)).toBe(Math.round(764 * 1.35));
  });

  it('3D WebGL Crowd Occupancy: Ultra Strike empties ONLY Home Curva, Stadium Ban empties ALL stands, Legend packs 100%', () => {
    const arch = computeStadiumArchitecture(40000);
    const dims = computeStadiumDimensions3D(arch, null);
    const layout = buildStadiumSeatLayout(dims);
    const seatProfile = computeSeatOccupancyProfile(28000, 40000, true, {
      awayTurnoutFactor: 0.7,
    });

    const countBySection = (rareType: 'ultra_strike' | 'stadium_ban' | 'club_legend_testimonial' | null) => {
      let curva = 0;
      let sidelines = 0;
      let away = 0;
      let total = 0;
      for (let i = 0; i < layout.count; i++) {
        if (isSeatOccupied(layout, i, seatProfile, 'ultras', false, 42, false, rareType)) {
          total++;
          const sec = layout.section[i] as CrowdSection;
          if (sec === CrowdSection.HomeCurva) curva++;
          else if (sec === CrowdSection.AwayEnd) away++;
          else sidelines++;
        }
      }
      return { curva, sidelines, away, total };
    };

    const normal = countBySection(null);
    const strike = countBySection('ultra_strike');
    const ban = countBySection('stadium_ban');
    const legend = countBySection('club_legend_testimonial');

    expect(normal.curva).toBeGreaterThan(0);
    expect(normal.sidelines).toBeGreaterThan(0);
    expect(normal.away).toBeGreaterThan(0);

    expect(strike.curva).toBe(0);
    expect(strike.sidelines).toBeGreaterThan(0);
    expect(strike.away).toBeGreaterThan(0);

    expect(ban.total).toBe(0);
    expect(ban.curva).toBe(0);
    expect(ban.sidelines).toBe(0);
    expect(ban.away).toBe(0);

    expect(legend.total).toBeGreaterThan(normal.total);
    expect(legend.total / layout.count).toBeGreaterThan(normal.total / layout.count);

    // Low-tier oversized bowl (e.g. 1,031 fans in 15,500 seats) must NOT falsely pack 95-100% of seats during testimonial
    const lowTierProfile = computeSeatOccupancyProfile(1031, 15500, true, {
      awayTurnoutFactor: 0.35,
    });
    let lowTierLegendOccupied = 0;
    for (let i = 0; i < layout.count; i++) {
      if (isSeatOccupied(layout, i, lowTierProfile, 'balanced', false, 42, false, 'club_legend_testimonial')) {
        lowTierLegendOccupied++;
      }
    }
    expect(lowTierLegendOccupied / layout.count).toBeLessThan(0.35);
  });

  it('keeps effective matchday OVR consistent with zero drift or exploit when switching Fan Strategy mid-season during Ultra Strike', () => {
    const ultraStrike = buildRareStadiumEvent('ultra_strike', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Terrace protest',
    });

    const common = {
      tactic: 'Total Football',
      currentCoach: null,
      clubIdentity: undefined,
      managerSkills: [] as string[],
      hasNewManagerBounce: false,
      coachTenure: 1,
      staleTactic: undefined,
      consecutiveTitlesWithSameTactic: 0,
      pressureBoostOvr: 0,
      mediaPressure: 20,
      pressureChoiceThisSeason: null,
      activeRareStadiumEvent: ultraStrike,
    };

    // Start in Ultras First (baseOvr already holds +1 from Ultras First: 78 -> 79)
    const onUltras = computeMatchdayOvrBreakdown({
      ...common,
      club: { ...sampleClub, baseOvr: 79 },
      stadiumPolicy: 'ultras',
    });
    // Switch mid-season to Balanced (handleSelectStadiumPolicy subtracts 1 from baseOvr: 79 -> 78)
    const switchedToBalanced = computeMatchdayOvrBreakdown({
      ...common,
      club: { ...sampleClub, baseOvr: 78 },
      stadiumPolicy: 'balanced',
    });
    // Switch back to Ultras First (baseOvr goes back 78 -> 79, Ultra Strike re-blocks +1)
    const switchedBackToUltras = computeMatchdayOvrBreakdown({
      ...common,
      club: { ...sampleClub, baseOvr: 79 },
      stadiumPolicy: 'ultras',
    });

    expect(onUltras.rareStadiumEventMod).toBe(-1);
    expect(switchedToBalanced.rareStadiumEventMod).toBe(0);
    expect(switchedBackToUltras.rareStadiumEventMod).toBe(-1);
    expect(onUltras.effectiveMatchdayOvr).toBe(switchedToBalanced.effectiveMatchdayOvr);
    expect(switchedBackToUltras.effectiveMatchdayOvr).toBe(onUltras.effectiveMatchdayOvr);
  });

  it('never fires on opening season (seasonCount === 1) and Stadium Ban suppresses Ultras home edge with 0 OVR mod', () => {
    const openingRoll = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'ultras',
      year: 2026,
      seasonCount: 1,
      yearsAtCurrentClub: 1,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 17,
      boardTargetFinish: 6,
      wasRelegated: true,
      wasPromoted: false,
      wonTrophy: false,
      morale: 20,
      mediaPressure: 95,
      derbyLossesThisSeason: 2,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: true,
      fanCultureIncident: samplePyroIncident,
      rng: () => 0.0,
    });
    expect(openingRoll).toBeNull();

    const banEvt = buildRareStadiumEvent('stadium_ban', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Pyro flashpoints',
    });
    expect(
      getRareStadiumEventOvrModifier({ stadiumPolicy: 'ultras', activeRareStadiumEvent: banEvt })
    ).toBe(0);
    expect(
      shouldSuppressUltrasHomeEdge({ stadiumPolicy: 'ultras', activeRareStadiumEvent: banEvt })
    ).toBe(true);
  });

  it('propagates all 3 rare stadium events end-to-end through calculateProbabilisticSeason matchday schedules and cache metadata', () => {
    const rivals: Club[] = Array.from({ length: 18 }, (_, i) => ({
      id: i === 0 ? sampleClub.id : 500 + i,
      name: i === 0 ? sampleClub.name : `FC Rival ${i}`,
      country: 'GER',
      tier: 1,
      baseOvr: i === 0 ? sampleClub.baseOvr : 74 + (i % 6),
      ovr: i === 0 ? sampleClub.baseOvr : 74 + (i % 6),
      stadium: i === 0 ? sampleClub.stadium : 32000,
      fanBase: 300000,
      color: '#334155',
      morale: 80,
      academyLevel: 2,
      medicalLevel: 2,
    }));

    const makeState = (
      policy: StadiumPolicy,
      activeRareStadiumEvent: GameState['activeRareStadiumEvent']
    ): GameState =>
      ({
        club: { ...sampleClub },
        year: 2029,
        startYear: 2026,
        seasonCount: 4,
        yearsAtCurrentClub: 4,
        budget: 25000,
        tactic: 'Total Football',
        currentCoach: null,
        stadiumPolicy: policy,
        activeRareStadiumEvent,
        managerSkills: [],
        history: [],
        transferHistory: [],
        trophies: [],
        boardConfidence: 70,
        reputation: 65,
        mediaPressure: 25,
        ownership: 'standard',
      } as unknown as GameState);

    const banEvt = buildRareStadiumEvent('stadium_ban', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Pyro flashpoints',
    });
    const legendEvt = buildRareStadiumEvent('club_legend_testimonial', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Club unity',
    });
    const strikeEvt = buildRareStadiumEvent('ultra_strike', {
      year: 2029,
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      country: 'GER',
      triggerReason: 'Terrace boycott',
    });

    const banSeason = calculateProbabilisticSeason(makeState('ultras', banEvt), rivals);
    const legendSeason = calculateProbabilisticSeason(makeState('balanced', legendEvt), rivals);
    const strikeSeason = calculateProbabilisticSeason(makeState('ultras', strikeEvt), rivals);

    const banSchedule = banSeason.matchdaySchedule || [];
    const legendSchedule = legendSeason.matchdaySchedule || [];
    const strikeSchedule = strikeSeason.matchdaySchedule || [];

    expect(banSchedule.length).toBeGreaterThan(0);
    // Every matchday under Stadium Ban must report strictly 0 attendance (even derby fixtures!)
    expect(banSchedule.every((m) => (m.attendance ?? 0) === 0)).toBe(true);
    expect(banSeason._meta?.rareStadiumEventIdAtCalculation).toBe(banEvt.id);

    // Every matchday under Club Legend Testimonial must sell out to 100% stadium capacity
    expect(legendSchedule.length).toBeGreaterThan(0);
    expect(legendSchedule.every((m) => m.attendance === sampleClub.stadium)).toBe(true);
    expect(legendSeason._meta?.rareStadiumEventIdAtCalculation).toBe(legendEvt.id);

    // Ultra Strike must still produce valid reduced non-zero matchday crowds and stamp cache metadata
    expect(strikeSchedule.length).toBeGreaterThan(0);
    const avgStrikeAtt =
      strikeSchedule.reduce((sum, m) => sum + (m.attendance || 0), 0) / strikeSchedule.length;
    expect(avgStrikeAtt).toBeGreaterThan(0);
    expect(avgStrikeAtt).toBeLessThan(sampleClub.stadium * 0.9);
    expect(strikeSeason._meta?.rareStadiumEventIdAtCalculation).toBe(strikeEvt.id);
  });

  it('STRICT GATING: Global Sponsor & VIP Gala triggers ONLY under Executive Hospitality and boosts attendance (+8%) & gate revenue (+22%)', () => {
    const nonCommercialPolicies: StadiumPolicy[] = ['ultras', 'balanced', 'family'];
    for (const policy of nonCommercialPolicies) {
      for (let i = 0; i < 150; i++) {
        const rolled = evaluateRareStadiumEventForNewSeason({
          stadiumPolicy: policy,
          year: 2029 + i * 5,
          seasonCount: 5,
          yearsAtCurrentClub: 4,
          country: 'ENG',
          clubName: sampleClub.name,
          clubId: sampleClub.id,
          tier: 1,
          finishedPos: 2,
          boardTargetFinish: 5,
          wasRelegated: false,
          wasPromoted: false,
          wonTrophy: true,
          morale: 92,
          mediaPressure: 15,
          derbyLossesThisSeason: 0,
          derbyMatchesThisSeason: 2,
          hasNamingRightsSold: true,
          isPublic: true,
          fanCultureIncident: null,
          rng: () => i / 10000,
        });
        expect(rolled?.type).not.toBe('corporate_sponsor_summit');
      }
    }

    const summitEvt = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'commercial',
      year: 2030,
      seasonCount: 4,
      yearsAtCurrentClub: 3,
      country: 'ENG',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 3,
      boardTargetFinish: 6,
      wasRelegated: false,
      wasPromoted: false,
      wonTrophy: true,
      morale: 88,
      mediaPressure: 20,
      derbyLossesThisSeason: 0,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: true,
      fanCultureIncident: null,
      rng: () => 0.01,
    });
    expect(summitEvt).not.toBeNull();
    expect(summitEvt?.type).toBe('corporate_sponsor_summit');
    expect(summitEvt?.tone).toBe('vip');
    expect(summitEvt?.gateRevenueMultiplier).toBe(1.22);
    expect(summitEvt?.attendanceMultiplier).toBe(1.08);
    expect(summitEvt?.moraleDelta).toBe(4);

    const baseAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2030,
      stadiumPolicy: 'commercial',
    });
    const summitAtt = calculateExpectedAttendance({
      club: sampleClub,
      tier: 1,
      year: 2030,
      stadiumPolicy: 'commercial',
      activeRareStadiumEvent: summitEvt,
    });
    expect(summitAtt).toBeGreaterThan(baseAtt);

    const baseFin = calculateClubFinancials({
      club: sampleClub,
      budget: 25000,
      year: 2030,
      stadiumPolicy: 'commercial',
    });
    const summitFin = calculateClubFinancials({
      club: sampleClub,
      budget: 25000,
      year: 2030,
      stadiumPolicy: 'commercial',
      activeRareStadiumEvent: summitEvt,
    });
    expect(summitFin.matchdayIncomeK).toBeGreaterThan(baseFin.matchdayIncomeK);
  });

  it('EXECUTIVE HOSPITALITY BOYCOTTS: triggers full-season Curva Boycott (ultra_strike) significantly more frequently than Ultras First', () => {
    const TRIALS = 1000;

    // Scenario A: Normal mid-table campaign (no relegation crisis)
    let commNormalBoycotts = 0;
    let ultrasNormalBoycotts = 0;
    for (let i = 0; i < TRIALS; i++) {
      const r = i / TRIALS;
      const commEvt = evaluateRareStadiumEventForNewSeason({
        stadiumPolicy: 'commercial',
        year: 2031,
        seasonCount: 4,
        yearsAtCurrentClub: 3,
        country: 'GER',
        clubName: sampleClub.name,
        clubId: sampleClub.id,
        tier: 1,
        finishedPos: 9,
        boardTargetFinish: 8,
        wasRelegated: false,
        wasPromoted: false,
        wonTrophy: false,
        morale: 72,
        mediaPressure: 30,
        derbyLossesThisSeason: 0,
        derbyMatchesThisSeason: 2,
        hasNamingRightsSold: true,
        isPublic: false,
        fanCultureIncident: null,
        rng: () => r,
      });
      if (commEvt?.type === 'ultra_strike') commNormalBoycotts++;

      const ultrasEvt = evaluateRareStadiumEventForNewSeason({
        stadiumPolicy: 'ultras',
        year: 2031,
        seasonCount: 4,
        yearsAtCurrentClub: 3,
        country: 'GER',
        clubName: sampleClub.name,
        clubId: sampleClub.id,
        tier: 1,
        finishedPos: 9,
        boardTargetFinish: 8,
        wasRelegated: false,
        wasPromoted: false,
        wonTrophy: false,
        morale: 72,
        mediaPressure: 30,
        derbyLossesThisSeason: 0,
        derbyMatchesThisSeason: 2,
        hasNamingRightsSold: true,
        isPublic: false,
        fanCultureIncident: null,
        rng: () => r,
      });
      if (ultrasEvt?.type === 'ultra_strike') ultrasNormalBoycotts++;
    }
    expect(commNormalBoycotts).toBeGreaterThanOrEqual(100); // >=10% even in normal seasons
    expect(commNormalBoycotts).toBeGreaterThanOrEqual(ultrasNormalBoycotts * 3); // >=3x more frequent than Ultras First

    // Scenario B: Crisis season (relegation + low morale)
    let commCrisisBoycotts = 0;
    let ultrasCrisisBoycotts = 0;
    for (let i = 0; i < TRIALS; i++) {
      const r = i / TRIALS;
      const commEvt = evaluateRareStadiumEventForNewSeason({
        stadiumPolicy: 'commercial',
        year: 2032,
        seasonCount: 5,
        yearsAtCurrentClub: 4,
        country: 'GER',
        clubName: sampleClub.name,
        clubId: sampleClub.id,
        tier: 1,
        finishedPos: 17,
        boardTargetFinish: 9,
        wasRelegated: true,
        wasPromoted: false,
        wonTrophy: false,
        morale: 38,
        mediaPressure: 85,
        derbyLossesThisSeason: 2,
        derbyMatchesThisSeason: 2,
        hasNamingRightsSold: true,
        isPublic: true,
        fanCultureIncident: null,
        rng: () => r,
      });
      if (commEvt?.type === 'ultra_strike') commCrisisBoycotts++;

      const ultrasEvt = evaluateRareStadiumEventForNewSeason({
        stadiumPolicy: 'ultras',
        year: 2032,
        seasonCount: 5,
        yearsAtCurrentClub: 4,
        country: 'GER',
        clubName: sampleClub.name,
        clubId: sampleClub.id,
        tier: 1,
        finishedPos: 17,
        boardTargetFinish: 9,
        wasRelegated: true,
        wasPromoted: false,
        wonTrophy: false,
        morale: 38,
        mediaPressure: 85,
        derbyLossesThisSeason: 2,
        derbyMatchesThisSeason: 2,
        hasNamingRightsSold: true,
        isPublic: true,
        fanCultureIncident: null,
        rng: () => r,
      });
      if (ultrasEvt?.type === 'ultra_strike') ultrasCrisisBoycotts++;
    }
    expect(commCrisisBoycotts).toBeGreaterThan(ultrasCrisisBoycotts);

    // Commercial boycott keeps OVR neutral (no Ultras +1 bonus to cancel) while cutting attendance 22%
    const commercialBoycott = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'commercial',
      year: 2032,
      seasonCount: 5,
      yearsAtCurrentClub: 4,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 10,
      boardTargetFinish: 8,
      wasRelegated: false,
      wasPromoted: false,
      wonTrophy: false,
      morale: 65,
      mediaPressure: 40,
      derbyLossesThisSeason: 0,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: false,
      fanCultureIncident: null,
      rng: () => 0.01,
    });
    expect(commercialBoycott?.type).toBe('ultra_strike');
    expect(commercialBoycott?.emptyCurvaOnly).toBe(true);
    expect(commercialBoycott?.attendanceMultiplier).toBe(0.78);
    expect(
      getRareStadiumEventOvrModifier({
        activeRareStadiumEvent: commercialBoycott,
        stadiumPolicy: 'commercial',
      })
    ).toBe(0);
  });

  it('NEVER triggers Ultra Strike after a promotion season across any Fan Strategy, even with heavy grievances', () => {
    const allPolicies: StadiumPolicy[] = ['ultras', 'commercial', 'balanced', 'family'];
    const TRIALS = 1000;

    for (const policy of allPolicies) {
      let strikesAfterPromotion = 0;
      for (let i = 0; i < TRIALS; i++) {
        const rolled = evaluateRareStadiumEventForNewSeason({
          stadiumPolicy: policy,
          year: 2033,
          seasonCount: 5,
          yearsAtCurrentClub: 4,
          country: 'GER',
          clubName: sampleClub.name,
          clubId: sampleClub.id,
          tier: 1,
          finishedPos: 2,
          boardTargetFinish: 6,
          wasRelegated: false,
          wasPromoted: true,
          wonTrophy: false,
          morale: 25,
          mediaPressure: 95,
          derbyLossesThisSeason: 2,
          derbyMatchesThisSeason: 2,
          hasNamingRightsSold: true,
          isPublic: true,
          fanCultureIncident: null,
          rng: () => i / TRIALS,
        });
        if (rolled?.type === 'ultra_strike') {
          strikesAfterPromotion++;
        }
      }
      expect(strikesAfterPromotion).toBe(0);
    }

    // Positive celebrations (e.g., VIP Summit under commercial, Legend Testimonial under balanced) remain eligible after promotion
    const postPromoSummit = evaluateRareStadiumEventForNewSeason({
      stadiumPolicy: 'commercial',
      year: 2033,
      seasonCount: 5,
      yearsAtCurrentClub: 4,
      country: 'GER',
      clubName: sampleClub.name,
      clubId: sampleClub.id,
      tier: 1,
      finishedPos: 1,
      boardTargetFinish: 4,
      wasRelegated: false,
      wasPromoted: true,
      wonTrophy: true,
      morale: 92,
      mediaPressure: 15,
      derbyLossesThisSeason: 0,
      derbyMatchesThisSeason: 2,
      hasNamingRightsSold: true,
      isPublic: true,
      fanCultureIncident: null,
      rng: () => 0.01,
    });
    expect(postPromoSummit?.type).toBe('corporate_sponsor_summit');
  });
});



