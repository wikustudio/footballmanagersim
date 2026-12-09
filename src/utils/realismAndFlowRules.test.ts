import { describe, it, expect } from 'vitest';
import {
  INSOLVENCY_MAX_DEBT_SEASONS,
  calculateInitialBoardTarget,
  calculateNextSeasonBoardTarget,
  isMandatoryBlockingEventType,
  isLicensedRealClubEventType,
  findTierSwapCandidateIndex,
  evaluateStarPlayerSaleEligibility,
  getNextSeasonsInDebtAfterBankLoan,
  getWonderkidBuyerName,
  getGlobalTourOpponents,
} from '../engine/realismAndFlowRules';
import type { Club } from '../types';

describe('realismAndFlowRules', () => {
  describe('calculateInitialBoardTarget', () => {
    it('gives newly promoted / lower-OVR Tier 1 clubs realistic survival or mid-table targets instead of Top 4', () => {
      // League avg 77; newly promoted 71 OVR club (delta -6) -> survival target (15)
      expect(calculateInitialBoardTarget(71, 77, 1)).toBe(15);
      // Lower mid-table 74 OVR club (delta -3) -> 12th
      expect(calculateInitialBoardTarget(74, 77, 1)).toBe(12);
      // Upper mid-table 78 OVR club (delta +1) -> 8th
      expect(calculateInitialBoardTarget(78, 77, 1)).toBe(8);
      // Contender 82 OVR club (delta +5) -> Top 4
      expect(calculateInitialBoardTarget(82, 77, 1)).toBe(4);
      // Superpower 86 OVR club (delta +9) -> Title (1st)
      expect(calculateInitialBoardTarget(86, 77, 1)).toBe(1);
    });

    it('gives lower-OVR Tier 2 clubs realistic mid-table/survival targets instead of forcing Top 8', () => {
      expect(calculateInitialBoardTarget(63, 69, 2)).toBe(15);
      expect(calculateInitialBoardTarget(67, 69, 2)).toBe(12);
      expect(calculateInitialBoardTarget(70, 69, 2)).toBe(8);
      expect(calculateInitialBoardTarget(74, 69, 2)).toBe(4);
      expect(calculateInitialBoardTarget(78, 69, 2)).toBe(1);
    });
  });

  describe('calculateNextSeasonBoardTarget', () => {
    it('keeps Tier 1 mid-table and relegation battlers at realistic targets after Season 1 instead of forcing Top 4', () => {
      // St. Pauli / Augsburg (OVR 73 in Tier 1 avg 77) stays at 12th, NOT Top 4
      expect(
        calculateNextSeasonBoardTarget({ clubOvr: 73, leagueAvgOvr: 77, tier: 1 })
      ).toBe(12);
      // Heidenheim / Bochum (OVR 71 in Tier 1 avg 77) stays at survival (15th)
      expect(
        calculateNextSeasonBoardTarget({ clubOvr: 71, leagueAvgOvr: 77, tier: 1 })
      ).toBe(15);
      // Newly promoted club always targets survival (15th) unless already far above average
      expect(
        calculateNextSeasonBoardTarget({ clubOvr: 76, leagueAvgOvr: 77, tier: 1, wasPromoted: true })
      ).toBe(15);
      // Ambitious board only tightens by one bracket (12th -> 8th, 8th -> 4th)
      expect(
        calculateNextSeasonBoardTarget({ clubOvr: 74, leagueAvgOvr: 77, tier: 1, boardExpectsSuccess: true })
      ).toBe(8);
      expect(
        calculateNextSeasonBoardTarget({ clubOvr: 78, leagueAvgOvr: 77, tier: 1, boardExpectsSuccess: true })
      ).toBe(4);
    });
  });

  describe('isMandatoryBlockingEventType', () => {
    it('blocks season simulation for both job_offer and bankruptcy_decision', () => {
      expect(isMandatoryBlockingEventType('job_offer')).toBe(true);
      expect(isMandatoryBlockingEventType('bankruptcy_decision')).toBe(true);
      expect(isMandatoryBlockingEventType('transfer_bid')).toBe(false);
      expect(isMandatoryBlockingEventType(undefined)).toBe(false);
    });
  });

  describe('isLicensedRealClubEventType', () => {
    it('flags real-club and trademarked brand events so they do not fire when mod is off', () => {
      expect(isLicensedRealClubEventType('top_club_psg_parc_galacticos')).toBe(true);
      expect(isLicensedRealClubEventType('top_club_bvb_yellow_wall')).toBe(true);
      expect(isLicensedRealClubEventType('red_bull_collapse')).toBe(true);
      expect(isLicensedRealClubEventType('bayern_fc_hollywood')).toBe(true);
      expect(isLicensedRealClubEventType('afc_richmond_believe')).toBe(true);
      expect(isLicensedRealClubEventType('event_var_controversy')).toBe(false);
      expect(isLicensedRealClubEventType('ticket_boycott_crisis')).toBe(false);
    });
  });

  describe('findTierSwapCandidateIndex', () => {
    it('selects the weakest eligible club in the target tier rather than index 0 giant', () => {
      const clubs: Club[] = [
        { id: 1, name: 'Bayern Giant', country: 'GER', tier: 1, baseOvr: 88, stadium: 75000, color: '#dc2626' },
        { id: 2, name: 'Dortmund Contender', country: 'GER', tier: 1, baseOvr: 84, stadium: 81000, color: '#eab308' },
        { id: 3, name: 'Relegation Battler', country: 'GER', tier: 1, baseOvr: 70, stadium: 18000, color: '#2563eb' },
        { id: 4, name: 'Promoted Club', country: 'GER', tier: 2, baseOvr: 73, stadium: 30000, color: '#16a34a' },
      ];
      expect(findTierSwapCandidateIndex(clubs, 3, 1)).toBe(2);
    });

    it('never picks a protected club (e.g. departing user club) or a club from another country', () => {
      const clubs: Club[] = [
        { id: 10, name: 'Foreign Weak', country: 'ENG', tier: 1, baseOvr: 60, stadium: 15000, color: '#000' },
        { id: 11, name: 'Departing User Club', country: 'GER', tier: 1, baseOvr: 68, stadium: 25000, color: '#111' },
        { id: 12, name: 'Second Weakest GER', country: 'GER', tier: 1, baseOvr: 72, stadium: 20000, color: '#222' },
        { id: 13, name: 'New Club', country: 'GER', tier: 2, baseOvr: 74, stadium: 30000, color: '#333' },
      ];
      expect(findTierSwapCandidateIndex(clubs, 3, 1, 11)).toBe(2);
    });
  });

  describe('evaluateStarPlayerSaleEligibility', () => {
    it('allows mid-table Tier 1 and strong Tier 2/3 clubs to sell breakout stars', () => {
      expect(evaluateStarPlayerSaleEligibility({ tier: 1, clubOvr: 75, leagueAvgOvr: 77 })).toBe(true);
      expect(evaluateStarPlayerSaleEligibility({ tier: 2, clubOvr: 70, leagueAvgOvr: 69 })).toBe(true);
      expect(evaluateStarPlayerSaleEligibility({ tier: 3, clubOvr: 66, leagueAvgOvr: 63 })).toBe(true);
    });

    it('blocks deep lower-tier or critically depleted clubs from star sales', () => {
      expect(evaluateStarPlayerSaleEligibility({ tier: 4, clubOvr: 65, leagueAvgOvr: 55 })).toBe(false);
      expect(evaluateStarPlayerSaleEligibility({ tier: 1, clubOvr: 60, leagueAvgOvr: 77 })).toBe(false);
    });
  });

  describe('bank loan debt counter & uniform insolvency threshold', () => {
    it('preserves seasonsInDebt when taking out a bank loan instead of wiping it to 0', () => {
      expect(getNextSeasonsInDebtAfterBankLoan(2)).toBe(2);
      expect(getNextSeasonsInDebtAfterBankLoan(1)).toBe(1);
      expect(getNextSeasonsInDebtAfterBankLoan(0)).toBe(0);
    });

    it('enforces a uniform 3-season insolvency limit independent of tactics', () => {
      expect(INSOLVENCY_MAX_DEBT_SEASONS).toBe(3);
    });
  });

  describe('getWonderkidBuyerName', () => {
    it('never leaks real club names like PSG when mod is inactive', () => {
      const buyer = getWonderkidBuyerName({ clubName: 'FC St. Pauli', isModActive: false, seed: 0 });
      expect(buyer).not.toMatch(/Paris Saint-Germain|PSG|Real Madrid|Bayern|Barcelona/i);
      expect(buyer.length).toBeGreaterThan(3);
    });

    it('never lets PSG sell its own wonderkid to PSG when mod is active', () => {
      for (let seed = 0; seed < 10; seed++) {
        const buyer = getWonderkidBuyerName({ clubName: 'Paris Saint-Germain', isModActive: true, seed });
        expect(buyer.toLowerCase()).not.toContain('paris');
      }
      for (let seed = 0; seed < 10; seed++) {
        const buyerShort = getWonderkidBuyerName({ clubName: 'PSG', isModActive: true, seed });
        expect(buyerShort.toLowerCase()).not.toContain('paris');
      }
    });
  });

  describe('getGlobalTourOpponents', () => {
    it('never leaks real club names when mod is inactive', () => {
      const opps = getGlobalTourOpponents({
        clubName: 'Hamburg Brown-White',
        clubCountry: 'GER',
        isModActive: false,
      });
      expect(opps).toHaveLength(3);
      for (const opp of opps) {
        expect(opp).not.toMatch(/LA Galaxy|Inter Miami|Tokyo FC|Sydney FC|Real Madrid|Bayern|PSG|Boca Juniors/i);
      }
    });

    it('routes Japanese/Australian clubs to overseas tours in Europe/Americas instead of domestic APAC clubs', () => {
      const jpnOpps = getGlobalTourOpponents({
        clubName: 'FC Tokyo',
        clubCountry: 'JPN',
        isModActive: true,
      });
      expect(jpnOpps).toHaveLength(3);
      for (const opp of jpnOpps) {
        expect(opp).not.toMatch(/Tokyo|Yokohama|Urawa|Sydney|Melbourne/i);
      }
    });

    it('never schedules a friendly against the user own club', () => {
      for (let i = 0; i < 15; i++) {
        const miamiOpps = getGlobalTourOpponents({
          clubName: 'Inter Miami',
          clubCountry: 'USA',
          isModActive: true,
        });
        expect(miamiOpps.some((o) => o.toLowerCase().includes('miami'))).toBe(false);

        const bayernOpps = getGlobalTourOpponents({
          clubName: 'FC Bayern Munich',
          clubCountry: 'GER',
          isModActive: true,
        });
        expect(bayernOpps.some((o) => o.toLowerCase().includes('bayern'))).toBe(false);
      }
    });
  });
});
