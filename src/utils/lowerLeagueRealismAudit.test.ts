import { describe, it, expect } from 'vitest';
import {
  calculateClubFinancials,
  calculateExpectedAttendance,
  getLeagueInfo,
  getLeagueMaxAttendance,
} from '../data/gameConstants';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import { parseAndNormalizeModBudget } from '../engine/moddingEngine';
import { getNamingRightsOffers } from '../engine/liveSimVisualEngine';
import { calculateSponsorDealOffers } from '../engine/commercialEngine';
import { getManagerialDilemmas, getVeteranRingerEconomics } from '../engine/seasonSimEngine';
import { isCommercializedGoalLightShowAllowed } from '../engine/stadiumWebGLCrowd';
import { GameState } from '../types';

describe('Lower-League Attendance & Financial Realism Audit (Tiers 4-11)', () => {
  it('separates passionate fallen-giant crowds from ordinary village/amateur clubs across GER Tiers 5-11', () => {
    // Ordinary small/village amateur clubs stay strictly grounded
    expect(getLeagueMaxAttendance(11, false, 'GER', 'CFC Hertha 06')).toBeLessThanOrEqual(70);
    expect(getLeagueMaxAttendance(10, false, 'GER', 'SpVg Schonnebeck')).toBeLessThanOrEqual(150);

    // Fallen giants & historic challengers draw strong cult crowds across lower tiers
    expect(getLeagueMaxAttendance(11, false, 'GER', 'SSV Reutlingen 05')).toBe(750);
    expect(getLeagueMaxAttendance(11, false, 'GER', 'BSG Stahl Brandenburg')).toBe(750);
    expect(getLeagueMaxAttendance(11, false, 'GER', 'FC Brandenburg')).toBe(750);
    expect(getLeagueMaxAttendance(10, false, 'GER', 'KFC Uerdingen 05')).toBe(950);
    expect(getLeagueMaxAttendance(9, false, 'GER', 'VfR Mannheim')).toBe(1250);
    expect(getLeagueMaxAttendance(8, false, 'GER', 'SV Eintracht Trier 05')).toBe(1950);
    expect(getLeagueMaxAttendance(7, false, 'GER', 'SV Stuttgarter Kickers')).toBe(3200);
    expect(getLeagueMaxAttendance(5, false, 'GER', 'KSV Hessen Kassel')).toBe(8200);

    const reutlingen = TEAMS.find((c) => c.name === 'SSV Reutlingen 05')!;
    const stahl = TEAMS.find((c) => c.name === 'BSG Stahl Brandenburg')!;
    const hertha06 = TEAMS.find((c) => c.name === 'CFC Hertha 06')!;
    const uerdingen = TEAMS.find((c) => c.name === 'KFC Uerdingen 05')!;
    const kassel = TEAMS.find((c) => c.name === 'KSV Hessen Kassel')!;

    const attReutlingen = calculateExpectedAttendance({ club: reutlingen, tier: 11, year: 2026 });
    const attStahl = calculateExpectedAttendance({ club: stahl, tier: 11, year: 2026 });
    const attHertha06 = calculateExpectedAttendance({ club: hertha06, tier: 11, year: 2026 });
    const attUerdingen = calculateExpectedAttendance({ club: uerdingen, tier: 10, year: 2026 });
    const attKassel = calculateExpectedAttendance({ club: kassel, tier: 5, year: 2026 });

    expect(attHertha06).toBeGreaterThanOrEqual(25);
    expect(attHertha06).toBeLessThanOrEqual(70);
    expect(attReutlingen).toBeGreaterThanOrEqual(450);
    expect(attReutlingen).toBeLessThanOrEqual(750);
    expect(attStahl).toBeGreaterThanOrEqual(550);
    expect(attStahl).toBeLessThanOrEqual(750);
    expect(attUerdingen).toBeGreaterThanOrEqual(750);
    expect(attUerdingen).toBeLessThanOrEqual(950);
    expect(attKassel).toBeGreaterThanOrEqual(5500);
    expect(attKassel).toBeLessThanOrEqual(8200);
  });

  it('maintains strict monotonic attendance climb on promotion from Tier 11 to Tier 1 for lower-league clubs', () => {
    const stahl = TEAMS.find((c) => c.name === 'BSG Stahl Brandenburg')!;
    const reutlingen = TEAMS.find((c) => c.name === 'SSV Reutlingen 05')!;

    for (const club of [stahl, reutlingen]) {
      let prevAtt = 0;
      for (let tier = 11; tier >= 1; tier--) {
        const lg = getLeagueInfo(tier, 'GER');
        const att = calculateExpectedAttendance({
          club: {
            ...club,
            tier,
            baseOvr: lg.avgOvr,
            stadium:
              tier === 1
                ? Math.max(club.stadium, 28000)
                : tier === 2
                ? Math.max(club.stadium, 18000)
                : club.stadium,
            fanBase: Math.max(club.fanBase || 0, lg.attBase * 2),
          },
          tier,
          year: 2027,
        });
        expect(att, `${club.name} T${tier} (${att}) must exceed T${tier + 1} (${prevAtt})`).toBeGreaterThan(prevAtt);
        prevAtt = att;
      }
    }
  });

  it('prevents unrealistic cash printing in Tiers 4-11 across first teams, fallen giants, and reserve teams', () => {
    const duisburg = TEAMS.find((c) => c.name === 'MSV Duisburg')!;
    const kassel = TEAMS.find((c) => c.name === 'KSV Hessen Kassel')!;
    const reutlingen = TEAMS.find((c) => c.name === 'SSV Reutlingen 05')!;
    const stahl = TEAMS.find((c) => c.name === 'BSG Stahl Brandenburg')!;
    const hertha06 = TEAMS.find((c) => c.name === 'CFC Hertha 06')!;
    const augsburgII = TEAMS.find((c) => c.name === 'FC Augsburg II')!;
    const muensterII = TEAMS.find((c) => c.name === 'SC Preußen Münster II')!;
    const nottsCounty = TEAMS.find((c) => c.name === 'Notts County')!;
    const beiraMar = TEAMS.find((c) => c.name === 'S.C. Beira-Mar')!;

    const evalS2 = (club: typeof duisburg) => {
      const country = club.country || 'GER';
      const bud = parseAndNormalizeModBudget(club.currentBudget, club.tier, country);
      return calculateClubFinancials({
        club: { ...club, academyLevel: 1, medicalLevel: 1, squadSize: 22 },
        budget: bud,
        year: 2027,
        startYear: 2026,
        seasonCount: 2,
        isManaged: true,
      });
    };

    // Tier 4 fallen giants earn healthy surpluses, NOT multi-million €2.5M / £3.7M windfalls
    const finDuisburg = evalS2(duisburg);
    expect(finDuisburg.net).toBeGreaterThan(100);
    expect(finDuisburg.net).toBeLessThanOrEqual(500);

    const finNotts = evalS2(nottsCounty);
    expect(finNotts.net).toBeGreaterThan(100);
    expect(finNotts.net).toBeLessThanOrEqual(900);

    // Tier 5 Oberliga & POR Distritais remain realistic semi-pro margins
    const finKassel = evalS2(kassel);
    expect(finKassel.net).toBeGreaterThanOrEqual(20);
    expect(finKassel.net).toBeLessThanOrEqual(160);

    const finBeiraMar = evalS2(beiraMar);
    expect(finBeiraMar.net).toBeGreaterThanOrEqual(20);
    expect(finBeiraMar.net).toBeLessThanOrEqual(160);

    // Tier 7-8 reserve teams stay solvent without printing €160K-€170K from oversized parent grants
    const finAugII = evalS2(augsburgII);
    const finMuenII = evalS2(muensterII);
    expect(finAugII.net).toBeGreaterThanOrEqual(0);
    expect(finAugII.net).toBeLessThanOrEqual(20);
    expect(finMuenII.net).toBeGreaterThanOrEqual(0);
    expect(finMuenII.net).toBeLessThanOrEqual(12);

    // Tier 10-11 Kreisliga clubs have €0 TV broadcast income and modest amateur margins
    expect(getLeagueInfo(10, 'GER').tvPrize).toBe(0);
    expect(getLeagueInfo(11, 'GER').tvPrize).toBe(0);

    const finReutlingen = evalS2(reutlingen);
    const finStahl = evalS2(stahl);
    const finHertha06 = evalS2(hertha06);
    expect(finReutlingen.net).toBeGreaterThanOrEqual(0);
    expect(finReutlingen.net).toBeLessThanOrEqual(12);
    expect(finStahl.net).toBeGreaterThanOrEqual(0);
    expect(finStahl.net).toBeLessThanOrEqual(15);
    expect(finHertha06.net).toBeGreaterThanOrEqual(0);
    expect(finHertha06.net).toBeLessThanOrEqual(3);
  });

  it('guarantees 100% Season 1 & Season 2 baseline solvency across all 486 MOD and 450 BASE Tier 4-11 clubs', () => {
    for (const [label, dataset] of [
      ['MOD TEAMS', TEAMS],
      ['BASE ALL_CLUBS', ALL_CLUBS],
    ] as const) {
      const lowerClubs = dataset.filter((c) => (c.tier || 1) >= 4);
      expect(lowerClubs.length).toBeGreaterThanOrEqual(450);

      for (const club of lowerClubs) {
        const country = club.country || 'GER';
        const bud = parseAndNormalizeModBudget(club.currentBudget, club.tier, country);
        for (const seasonCount of [1, 2]) {
          const fin = calculateClubFinancials({
            club: { ...club, academyLevel: 1, medicalLevel: 1, squadSize: 22 },
            budget: bud,
            year: 2025 + seasonCount,
            startYear: 2026,
            seasonCount,
            isManaged: true,
          });
          expect(
            fin.net,
            `[${label}] ${country} T${club.tier} ${club.name} S${seasonCount} net must be >= 0 (rev=${fin.estRevenue}, exp=${fin.wages})`
          ).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('scales lower-league naming rights, veteran ringers, and managerial dilemmas proportionally down to Tier 11', () => {
    const stahl = TEAMS.find((c) => c.name === 'BSG Stahl Brandenburg')!;
    const namingT11 = getNamingRightsOffers(stahl, 25, stahl.stadium);
    expect(namingT11[0].annualPayoutK).toBeGreaterThanOrEqual(1);
    expect(namingT11[0].annualPayoutK).toBeLessThanOrEqual(3);
    expect(namingT11[0].signingBonusK).toBeLessThanOrEqual(2);

    const mockStateT11 = {
      club: stahl,
      budget: 5,
      year: 2026,
      reputation: 25,
      managerSkills: [],
      tactic: 'Balanced',
    } as unknown as GameState;

    const commercialT11 = calculateSponsorDealOffers(mockStateT11);
    expect(commercialT11.namingAnnualPreviewK).toBeLessThanOrEqual(3);
    expect(commercialT11.standardVal).toBeLessThanOrEqual(5);

    const ringerT11 = getVeteranRingerEconomics(mockStateT11);
    expect(ringerT11.signingFeeK).toBeLessThanOrEqual(10);
    expect(ringerT11.annualWageBurdenK).toBeLessThanOrEqual(3);

    const dilemmasT11 = getManagerialDilemmas(mockStateT11);
    const maxDilemmaCost = Math.max(
      ...dilemmasT11.flatMap((d) => [Math.abs(d.optionA.budgetDeltaK), Math.abs(d.optionB.budgetDeltaK)])
    );
    expect(maxDilemmaCost).toBeLessThanOrEqual(10);
  });

  it('restricts commercialized goal light-show gimmicks (flickering floodlights & LED flashes) strictly to Tiers 1-2 and World Cup', () => {
    expect(isCommercializedGoalLightShowAllowed(1, false)).toBe(true);
    expect(isCommercializedGoalLightShowAllowed(2, false)).toBe(true);
    expect(isCommercializedGoalLightShowAllowed(3, false)).toBe(false);
    expect(isCommercializedGoalLightShowAllowed(4, false)).toBe(false);
    expect(isCommercializedGoalLightShowAllowed(7, false)).toBe(false);
    expect(isCommercializedGoalLightShowAllowed(11, false)).toBe(false);
    expect(isCommercializedGoalLightShowAllowed(undefined, false)).toBe(false);
    expect(isCommercializedGoalLightShowAllowed(5, true)).toBe(true);
  });
});
