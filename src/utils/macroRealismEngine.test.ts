import { describe, expect, it } from 'vitest';
import {
  advanceParachutePayment,
  buildMultiYearSponsorOffer,
  calculateMeritPositionMultiplier,
  computeBoardroomFactions,
  computeCSuiteBonuses,
  computeParachutePaymentOnRelegation,
  computeSmartCoachTenureMod,
  createSellOnClause,
  evaluateFixtureCongestion,
  evaluateSquadAgeProfile,
  evaluateSquadCostRatio,
  getClubGovernanceModel,
  getCSuiteOffers,
  getMidSeasonCalendarLabels,
  getNationCoefficientSummary,
  getNonMatchdayArenaEvents,
  isClosedTopFlight,
  isPromotionBlockedIntoClosedTopFlight,
  isQuadrennialClubWorldCupYear,
  isSocioElectionYear,
  isSpringAutumnCalendar,
  RECRUITMENT_CHANNELS,
  resolveMaturedSellOnClauses,
  shiftSquadAge,
  sumTransferAmortizationK,
  updateNationCoefficientsForSeason,
} from '../engine/macroRealismEngine';
import { generateLocalizedProspectName, getSeniorIntegrationOdds } from '../engine/incubatorEngine';
import { getHostNation, NATIONAL_TEAMS } from '../engine/internationalEngine';
import { computeStandingsZoneMap, getStandingsZoneLegendItems } from '../engine/standingsEngine';
import { evaluateDecisionDayTrigger } from '../engine/decisionDayEngine';
import { calculateClubFinancials } from '../data/gameConstants';

describe('Macro Football Realism Engine', () => {
  describe('Open Pyramid Mobility (USA MLS <-> USL Championship) & Decision Day', () => {
    it('keeps USA and all leagues open for full promotion and relegation mobility', () => {
      expect(isClosedTopFlight('USA', 1)).toBe(false);
      expect(isClosedTopFlight('USA', 2)).toBe(false);
      expect(isClosedTopFlight('ENG', 1)).toBe(false);
      expect(isPromotionBlockedIntoClosedTopFlight('USA', 2)).toBe(false);
      expect(isPromotionBlockedIntoClosedTopFlight('USA', 3)).toBe(false);
      expect(isPromotionBlockedIntoClosedTopFlight('GER', 2)).toBe(false);
    });

    it('shows relegation zones in USA Tier 1 (MLS) and auto-promo + playoff zones in USA Tier 2 (USL Championship)', () => {
      const dummyRows = Array.from({ length: 18 }, (_, i) => ({ name: `Metro City United #${i + 101}` }));
      const mlsZones = computeStandingsZoneMap({ rows: dummyRows, country: 'USA', tier: 1, maxTier: 5 });
      expect(mlsZones.get(15)).toBe('relegation');
      expect(mlsZones.get(16)).toBe('relegation');
      expect(mlsZones.get(17)).toBe('relegation');

      const uslZones = computeStandingsZoneMap({ rows: dummyRows, country: 'USA', tier: 2, maxTier: 5 });
      expect(uslZones.get(0)).toBe('auto_promo');
      expect(uslZones.get(1)).toBe('auto_promo');
      expect(uslZones.get(2)).toBe('playoff');
      expect(uslZones.get(5)).toBe('playoff');
      expect(uslZones.get(15)).toBe('relegation');

      const mlsLegend = getStandingsZoneLegendItems({ country: 'USA', tier: 1, maxTier: 5 });
      expect(mlsLegend.some((l) => l.label.toLowerCase().includes('relegation'))).toBe(true);
      const uslLegend = getStandingsZoneLegendItems({ country: 'USA', tier: 2, maxTier: 5 });
      expect(uslLegend.some((l) => l.key === 'auto_promo')).toBe(true);
      expect(uslLegend.some((l) => l.key === 'playoff')).toBe(true);
    });

    it('triggers promotion playoff for 3rd place in USL Championship (USA Tier 2) and relegation playoff for 16th in MLS (USA Tier 1)', () => {
      const mlsPlayoff = evaluateDecisionDayTrigger({
        approxPos: 16,
        pointsDeducted: 0,
        md33TitleGap: 40,
        md33RelGap: 1,
        titleDramaRoll: 0.9,
        titleDramaChance: 1,
        hasPromotionPlayoffs: false,
        isReserveBlockedFromPlayoff: false,
        maxPlayoffPos: 6,
        seasonLeague: 1,
        isBottomTier: false,
        isTier1Only: false,
        country: 'USA',
      });
      expect(mlsPlayoff.shouldTrigger).toBe(true);
      expect(mlsPlayoff.ddType).toBe('relegation');
      expect(mlsPlayoff.isCrossTierPlayoff).toBe(true);
      expect(mlsPlayoff.opponentTier).toBe(2);

      const uslThirdPlayoff = evaluateDecisionDayTrigger({
        approxPos: 3,
        pointsDeducted: 0,
        md33TitleGap: 12,
        md33RelGap: 25,
        titleDramaRoll: 0.9,
        titleDramaChance: 1,
        hasPromotionPlayoffs: true,
        isReserveBlockedFromPlayoff: false,
        maxPlayoffPos: 6,
        seasonLeague: 2,
        isBottomTier: false,
        isTier1Only: false,
        country: 'USA',
      });
      expect(uslThirdPlayoff.shouldTrigger).toBe(true);
      expect(uslThirdPlayoff.ddType).toBe('promotion_playoff');
      expect(uslThirdPlayoff.isCrossTierPlayoff).toBe(true);
      expect(uslThirdPlayoff.opponentTier).toBe(1);
    });
  });

  describe('Spring-Autumn vs Autumn-Spring Calendars', () => {
    it('classifies Brazil, Japan, USA, Sweden, Norway as Spring-Autumn with summer mid-season labels', () => {
      expect(isSpringAutumnCalendar('BRA')).toBe(true);
      expect(isSpringAutumnCalendar('JPN')).toBe(true);
      expect(isSpringAutumnCalendar('USA')).toBe(true);
      expect(isSpringAutumnCalendar('SWE')).toBe(true);
      expect(isSpringAutumnCalendar('GER')).toBe(false);
      expect(isSpringAutumnCalendar('ENG')).toBe(false);

      const braLabels = getMidSeasonCalendarLabels('BRA');
      expect(braLabels.isSpringAutumn).toBe(true);
      expect(braLabels.iconClass).toBe('fa-sun');
      expect(braLabels.windowTitle.toLowerCase()).toContain('mid-season');
      expect(braLabels.windowBanner.toLowerCase()).toContain('july');

      const gerLabels = getMidSeasonCalendarLabels('GER');
      expect(gerLabels.isSpringAutumn).toBe(false);
      expect(gerLabels.iconClass).toBe('fa-snowflake');
      expect(gerLabels.windowTitle.toLowerCase()).toContain('winter');
    });
  });

  describe('Localized Youth Names & Senior Integration', () => {
    it('generates culturally localized youth names across diverse nations', () => {
      const jpName = generateLocalizedProspectName('JPN');
      const brName = generateLocalizedProspectName('BRA');
      const esName = generateLocalizedProspectName('ESP');
      const ngName = generateLocalizedProspectName('NGA');
      const enName = generateLocalizedProspectName('ENG');
      const deName = generateLocalizedProspectName('GER');

      for (const n of [jpName, brName, esName, ngName, enName, deName]) {
        expect(n.trim().split(' ').length).toBeGreaterThanOrEqual(2);
      }
      expect(jpName).not.toEqual(deName);
    });

    it('boosts senior integration click odds with younger squad and Head of Recruitment', () => {
      const prospect = { id: 'p1', name: 'Test', age: 18, type: 'top_prospect' as const, position: 'MID' as const, boost: 3, timer: 0, status: 'ready' as const };
      const baseline = getSeniorIntegrationOdds(prospect, 75, { clubTier: 1, squadAvgAge: 26.0, recruitmentHeadLevel: 0 });
      const boosted = getSeniorIntegrationOdds(prospect, 75, { clubTier: 1, squadAvgAge: 23.2, recruitmentHeadLevel: 3 });
      const aging = getSeniorIntegrationOdds(prospect, 75, { clubTier: 1, squadAvgAge: 30.2, recruitmentHeadLevel: 0 });

      expect(boosted.clickChance).toBeGreaterThan(baseline.clickChance);
      expect(aging.clickChance).toBeLessThan(baseline.clickChance);
    });
  });

  describe('Smart Coach Tenure', () => {
    it('does not blindly penalize winning coaches at year 3+ with high morale', () => {
      expect(
        computeSmartCoachTenureMod({
          hasCoach: true,
          coachTenure: 5,
          morale: 85,
          trophyDrought: 0,
          isStaleTactic: false,
          squadAvgAge: 25.5,
          freshSigningsCount: 2,
        })
      ).toBe(0);
    });

    it('applies -1 OVR when long-tenured coach faces stagnation signals', () => {
      expect(
        computeSmartCoachTenureMod({
          hasCoach: true,
          coachTenure: 4,
          morale: 55,
          trophyDrought: 2,
          isStaleTactic: false,
        })
      ).toBe(-1);

      expect(
        computeSmartCoachTenureMod({
          hasCoach: true,
          coachTenure: 4,
          coachStrength: 'Continental Legend',
          morale: 50,
          trophyDrought: 3,
        })
      ).toBe(0);
    });
  });

  describe('48-Team World Cup & Co-Host Labelling', () => {
    it('expands national teams to 48 nations and includes 2026 & 2030 co-host labels', () => {
      expect(NATIONAL_TEAMS.length).toBe(48);
      const codes = new Set(NATIONAL_TEAMS.map((t) => t.code));
      expect(codes.size).toBe(48);
      const host2026 = getHostNation(2026);
      const host2030 = getHostNation(2030);
      expect(host2026.code).toBe('USA');
      expect(host2026.city).toContain('CAN');
      expect(host2030.code).toBe('ESP');
      expect(host2030.city).toContain('MAR');
    });
  });

  describe('Squad Cost Ratio (SCR), Merit Prizes, Parachute Payments & Amortization', () => {
    it('enforces 70% UEFA SCR cap when in Europe and 85% domestic cap otherwise', () => {
      const uefaBreach = evaluateSquadCostRatio({
        wagesK: 65000,
        amortizationK: 15000,
        estRevenueK: 100000,
        euroStatus: 'CL',
      });
      expect(uefaBreach.limitPct).toBe(70);
      expect(uefaBreach.scrPct).toBe(80);
      expect(uefaBreach.status).toBe('breach');
      expect(uefaBreach.fineK).toBeGreaterThan(0);

      const domesticOk = evaluateSquadCostRatio({
        wagesK: 65000,
        amortizationK: 15000,
        estRevenueK: 100000,
        euroStatus: null,
      });
      expect(domesticOk.limitPct).toBe(85);
      expect(domesticOk.status).toBe('watchlist');
      expect(domesticOk.fineK).toBe(0);
    });

    it('scales merit position prize monotonically from 1st to 18th', () => {
      expect(calculateMeritPositionMultiplier(1)).toBeGreaterThan(calculateMeritPositionMultiplier(4));
      expect(calculateMeritPositionMultiplier(4)).toBeGreaterThan(calculateMeritPositionMultiplier(10));
      expect(calculateMeritPositionMultiplier(10)).toBeGreaterThan(calculateMeritPositionMultiplier(18));
      expect(calculateMeritPositionMultiplier(undefined)).toBe(1.0);
    });

    it('grants 2-year parachute payments on Tier 1 relegation, tapers in Year 2, and revokes on promotion', () => {
      const p1 = computeParachutePaymentOnRelegation(1, 2, 'ENG');
      expect(p1).not.toBeNull();
      expect(p1!.yearsLeft).toBe(2);
      expect(p1!.annualK).toBeGreaterThan(5000);

      const p2 = advanceParachutePayment(p1, 2);
      expect(p2).not.toBeNull();
      expect(p2!.yearsLeft).toBe(1);
      expect(p2!.annualK).toBeLessThan(p1!.annualK);

      const revokedOnPromo = advanceParachutePayment(p1, 1);
      expect(revokedOnPromo).toBeNull();
    });

    it('integrates parachute, multi-year sponsor, C-Suite salary, and SCR book amortization cleanly into calculateClubFinancials', () => {
      const fin = calculateClubFinancials({
        club: { name: 'Test FC', tier: 2, country: 'ENG', baseOvr: 72, stadium: 28000, fanBase: 22000, academyLevel: 2, medicalLevel: 2 },
        budget: 15000,
        euroStatus: null,
        projectedPos: 2,
        parachutePayments: { annualK: 8000, yearsLeft: 2, sourceTier: 1 },
        multiYearSponsor: { partnerName: 'Aetheris Air', annualK: 2500, totalYears: 3, yearsLeft: 3 },
        transferAmortization: [{ label: 'Key Signing', annualK: 4000, yearsLeft: 3 }],
        executiveStaff: { ccoLevel: 2, recruitmentLevel: 1, cmoLevel: 1 },
        isManaged: true,
      });

      expect(fin.parachuteIncome).toBe(8000);
      expect(fin.multiYearSponsorIncome).toBe(2500);
      expect(fin.cSuiteSalary).toBeGreaterThan(0);
      expect(fin.transferAmortizationK).toBe(4000);
      expect(sumTransferAmortizationK([{ annualK: 4000, yearsLeft: 3 }])).toBe(4000);
      expect(fin.scr.limitPct).toBe(85);
      expect(fin.scr.scrPct).toBeGreaterThan(0);
    });
  });

  describe('Squad Age Cycle, Recruitment Channels, Sell-On Clauses & Fixture Congestion', () => {
    it('evaluates squad age bands and shifts age across signings, youth, and season aging', () => {
      expect(evaluateSquadAgeProfile(22.5).band).toBe('young');
      expect(evaluateSquadAgeProfile(25.8).band).toBe('prime');
      expect(evaluateSquadAgeProfile(28.5).band).toBe('veteran');
      expect(evaluateSquadAgeProfile(30.5).band).toBe('aging');

      const younger = shiftSquadAge(26.0, 'youth_promote');
      const older = shiftSquadAge(26.0, 'bosman_sign');
      expect(younger).toBeLessThan(26.0);
      expect(older).toBeGreaterThan(26.0);
    });

    it('configures recruitment channel discounts and flop protections', () => {
      expect(RECRUITMENT_CHANNELS.bosman_free.feeMult).toBeLessThan(0.6);
      expect(RECRUITMENT_CHANNELS.bosman_free.oncePerSeason).toBe(true);
      expect(RECRUITMENT_CHANNELS.relegated_raids.preventsFlop).toBe(true);
      expect(RECRUITMENT_CHANNELS.emerging_gems.upsideBonusChance).toBeGreaterThan(0);
    });

    it('creates and matures 20% sell-on clauses in 2-3 seasons', () => {
      const { upfrontCashK, clause } = createSellOnClause({
        playerName: 'Breakout Star',
        soldYear: 2026,
        baseSaleValueK: 20000,
        sellOnPct: 20,
      });
      expect(upfrontCashK).toBe(17000);
      expect(clause.maturesYear).toBeGreaterThanOrEqual(2028);

      const earlyCheck = resolveMaturedSellOnClauses([clause], 2027);
      expect(earlyCheck.totalPayoutK).toBe(0);
      expect(earlyCheck.remaining.length).toBe(1);

      const matured = resolveMaturedSellOnClauses([clause], clause.maturesYear, () => 0.25);
      expect(matured.remaining.length).toBe(0);
      expect(matured.totalPayoutK).toBeGreaterThan(5000);
      expect(matured.payouts[0].wasBigMove).toBe(true);
    });

    it('penalizes thin aging squads in 3+ fronts under Gegenpressing and mitigates with CMO + Medical', () => {
      const overloaded = evaluateFixtureCongestion({
        activeFronts: 3,
        tactic: 'Gegenpressing',
        squadSize: 20,
        medicalLevel: 1,
        squadAvgAge: 30.2,
        cmoLevel: 0,
      });
      expect(overloaded.ovrPenalty).toBeLessThan(0);

      const mitigated = evaluateFixtureCongestion({
        activeFronts: 3,
        tactic: 'Gegenpressing',
        squadSize: 28,
        medicalLevel: 5,
        squadAvgAge: 24.5,
        cmoLevel: 3,
      });
      expect(mitigated.ovrPenalty).toBe(0);
      expect(mitigated.loadScore).toBeLessThan(overloaded.loadScore);
    });
  });

  describe('Club Governance (50+1, Socio), 3-Faction Boardroom, Coefficients, CWC, C-Suite & Arena Events', () => {
    it('enforces Bundesliga 50+1 takeover block (with Werksclub exemptions) and Spanish Socio 4-year elections', () => {
      const bvb = getClubGovernanceModel({ country: 'GER', clubName: 'Borussia Dortmund' });
      expect(bvb.id).toBe('fifty_plus_one');
      expect(bvb.blocksHostileTakeover).toBe(true);

      const rbl = getClubGovernanceModel({ country: 'GER', clubName: 'RB Leipzig' });
      expect(rbl.blocksHostileTakeover).toBe(false);

      const madrid = getClubGovernanceModel({ country: 'ESP', clubName: 'Real Madrid' });
      expect(madrid.id).toBe('socio_presidential');
      expect(madrid.blocksHostileTakeover).toBe(true);
      expect(isSocioElectionYear({ name: 'Real Madrid', country: 'ESP' }, 2029)).toBe(true);
      expect(isSocioElectionYear({ name: 'Real Madrid', country: 'ESP' }, 2027)).toBe(false);
    });

    it('computes 3 independent boardroom factions responding to financial & terrace policy', () => {
      const gov = getClubGovernanceModel({ country: 'GER', clubName: 'Borussia Dortmund' });
      const factions = computeBoardroomFactions({
        boardConfidence: 80,
        morale: 85,
        netMarginK: 10000,
        budgetK: 40000,
        reputation: 78,
        stadiumPolicy: 'ultras',
        governance: gov,
      });
      expect(factions.length).toBe(3);
      expect(factions.every((f) => f.score >= 60)).toBe(true);
    });

    it('tracks 5-year nation coefficients, grants extra CL berth to Top-2 nations, and identifies quadrennial CWC years', () => {
      const engSummary = getNationCoefficientSummary('ENG');
      expect(engSummary.regionalRank).toBe(1);
      expect(engSummary.hasExtraClSpot).toBe(true);

      const dummyRows = Array.from({ length: 18 }, (_, i) => ({ name: `Club ${i + 1}` }));
      const engZonesWithExtra = computeStandingsZoneMap({
        rows: dummyRows,
        country: 'ENG',
        tier: 1,
        maxTier: 11,
        hasExtraClSpot: true,
      });
      expect(engZonesWithExtra.get(4)).toBe('champions_league');

      const updated = updateNationCoefficientsForSeason(undefined, 'GER', 5.0);
      expect(updated.GER).toBeGreaterThan(83.8);

      expect(isQuadrennialClubWorldCupYear(2025)).toBe(true);
      expect(isQuadrennialClubWorldCupYear(2029)).toBe(true);
      expect(isQuadrennialClubWorldCupYear(2026)).toBe(false);
    });

    it('scales C-Suite department heads, 3-Year Principal Sponsor, and 365-Day Arena Events', () => {
      const offers = getCSuiteOffers({ ccoLevel: 2, recruitmentLevel: 3, cmoLevel: 1 }, 1, 'ENG');
      expect(offers.length).toBe(3);
      const bonuses = computeCSuiteBonuses({ ccoLevel: 2, recruitmentLevel: 3, cmoLevel: 1 }, 1, 'ENG');
      expect(bonuses.sponsorYieldMult).toBe(1.15);
      expect(bonuses.transferFeeMult).toBe(0.78);
      expect(bonuses.annualStaffSalaryK).toBeGreaterThan(0);

      const deal = buildMultiYearSponsorOffer({ tier: 1, country: 'ENG', reputation: 80, year: 2026, ccoLevel: 2 });
      expect(deal.totalYears).toBe(3);
      expect(deal.signingBonusK).toBeGreaterThan(0);

      const smallVenue = getNonMatchdayArenaEvents({ stadiumCap: 10000, country: 'ENG', tier: 4, isReserve: false });
      expect(smallVenue.every((e) => !e.unlocked)).toBe(true);

      const bigVenue = getNonMatchdayArenaEvents({ stadiumCap: 50000, country: 'ENG', tier: 1, isReserve: false });
      expect(bigVenue.every((e) => e.unlocked)).toBe(true);
    });
  });
});
