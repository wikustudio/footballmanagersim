import { describe, it, expect } from 'vitest';
import {
  computeOpeningClubBudget,
  calculateOverdraftInterest,
  calculateTreasuryYieldK,
  evaluateClubFinancialHealth,
  evaluateSeasonDebtSanctions,
  getCapitalVentureOffers,
  resolveCapitalVenture,
} from './financialHealthEngine';
import { generateCoachMarket } from './coachEngine';
import { parseAndNormalizeModBudget } from './moddingEngine';
import {
  calculateClubFinancials,
  getCreditLimit,
  getLoanOptions,
} from '../data/gameConstants';
import { TEAMS } from '../mod-data/teams';

describe('Financial Health Engine — Zero Starting Debt & Risk-Reward Finance', () => {
  describe('1. Opening Balance Zero-Debt Guarantee (Tiers 1–11 & FC United of Manchester)', () => {
    it('guarantees FC United of Manchester (Tier 7 ENG) starts debt-free (>= £0) with every generated coach', () => {
      const fcUnited = TEAMS.find((t) => t.name === 'FC United of Manchester');
      expect(fcUnited).toBeDefined();

      const rawBudget = parseAndNormalizeModBudget(fcUnited!.currentBudget, fcUnited!.tier, fcUnited!.country);
      expect(rawBudget).toBeGreaterThan(0);

      for (let trial = 0; trial < 10; trial++) {
        const coaches = generateCoachMarket(fcUnited!.tier, fcUnited!.country, 50, 0);
        for (const coach of coaches) {
          const opening = computeOpeningClubBudget(rawBudget, coach.cost, 'balanced');
          expect(opening.openingBudget).toBeGreaterThanOrEqual(0);
          expect(opening.openingBudget + opening.coachContributionK).toBe(opening.initialBudget);

          const fin = calculateClubFinancials({
            club: { ...fcUnited!, squadSize: 24, academyLevel: 1, medicalLevel: 1 },
            budget: opening.openingBudget,
            seasonCount: 1,
            year: 2026,
            startYear: 2026,
            isManaged: true,
          });
          const health = evaluateClubFinancialHealth({
            budget: opening.openingBudget,
            creditLimit: getCreditLimit(fcUnited!.tier, fcUnited!.country),
            estRevenue: fin.estRevenue,
            net: fin.net,
            seasonsInDebt: 0,
            reputation: 33,
          });
          expect(health.isStructuredEligible).toBe(false);
          expect(health.overdraftAprPct).toBe(0);
          expect(['AAA', 'AA', 'A', 'BBB']).toContain(health.rating);
        }
      }
    });

    it('guarantees Tier 4 & Tier 5 English clubs never plunge into -£800K Day-1 debt', () => {
      const lowerEngClubs = TEAMS.filter((t) => t.country === 'ENG' && (t.tier === 4 || t.tier === 5)).slice(0, 10);
      expect(lowerEngClubs.length).toBeGreaterThan(0);

      for (const club of lowerEngClubs) {
        const rawBudget = parseAndNormalizeModBudget(club.currentBudget, club.tier, club.country);
        const coaches = generateCoachMarket(club.tier, club.country, 50, 0);
        for (const coach of coaches) {
          const opening = computeOpeningClubBudget(rawBudget, coach.cost, 'balanced');
          expect(opening.openingBudget).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('rewards picking a budget coach with more working capital while board-backing any shortfall cleanly to 0', () => {
      const savvyChoice = computeOpeningClubBudget(100, 30, 'balanced');
      expect(savvyChoice.openingBudget).toBe(70);
      expect(savvyChoice.boardSubsidizedCoachK).toBe(0);

      const expensiveChoice = computeOpeningClubBudget(23, 45, 'balanced');
      expect(expensiveChoice.openingBudget).toBe(0);
      expect(expensiveChoice.boardSubsidizedCoachK).toBe(22);

      const financeArchetype = computeOpeningClubBudget(100, 30, 'finance');
      expect(financeArchetype.initialBudget).toBe(125);
      expect(financeArchetype.openingBudget).toBe(95);
    });
  });

  describe('2. Escalating Debt Punishment & Closing Extreme Leverage Loopholes', () => {
    it('escalates overdraft APR from 10% (mild) -> 16% (heavy) -> 24% (distressed spiral)', () => {
      const creditLimit = 10000;

      const solvent = calculateOverdraftInterest(2000, creditLimit);
      expect(solvent.ratePct).toBe(0);
      expect(solvent.interestK).toBe(0);

      const mild = calculateOverdraftInterest(-2000, creditLimit); // 20% of limit
      expect(mild.ratePct).toBe(10);
      expect(mild.interestK).toBe(200);

      const heavy = calculateOverdraftInterest(-5000, creditLimit); // 50% of limit
      expect(heavy.ratePct).toBe(16);
      expect(heavy.interestK).toBe(800);

      const distressed = calculateOverdraftInterest(-8000, creditLimit); // 80% of limit
      expect(distressed.ratePct).toBe(24);
      expect(distressed.interestK).toBe(1920);
    });

    it('enforces FFP point deductions & morale/rep penalties at extreme leverage (>65% credit limit) even with operating profit', () => {
      const creditLimit = 20000;
      const extremeSanction = evaluateSeasonDebtSanctions({
        budget: -16000, // 80% of credit limit (> 65%)
        creditLimit,
        net: 2500, // Positive operating margin cannot hide extreme leverage anymore
        seasonsInDebt: 0,
        tier: 4,
      });

      expect(extremeSanction.isExtremeLeverageSanction).toBe(true);
      expect(extremeSanction.isStructuredPause).toBe(false);
      expect(extremeSanction.pointsDeducted).toBeGreaterThanOrEqual(2);
      expect(extremeSanction.moraleDelta).toBeLessThan(0);
      expect(extremeSanction.reputationDelta).toBeLessThan(0);
    });

    it('still allows fair Structured Debt pause for moderate debt with operating profit', () => {
      const creditLimit = 50000;
      const moderate = evaluateSeasonDebtSanctions({
        budget: -12000, // 24% of credit limit
        creditLimit,
        net: 3000,
        seasonsInDebt: 1,
        tier: 3,
      });

      expect(moderate.isStructuredPause).toBe(true);
      expect(moderate.pointsDeducted).toBe(0);
      expect(moderate.nextSeasonsInDebt).toBe(1);
    });

    it('marks Structured Debt eligible whenever treasury is negative with positive net under 65% leverage (including mild overdrafts)', () => {
      const creditLimit = 100000;

      // Mild negative treasury (-€200K < €500K warning threshold) + positive net -> Structured Debt, NOT Bankruptcy Risk
      const mildPositive = evaluateClubFinancialHealth({
        budget: -200,
        creditLimit,
        estRevenue: 40000,
        net: 2500,
        seasonsInDebt: 0,
        reputation: 60,
      });
      expect(mildPositive.isStructuredEligible).toBe(true);
      expect(mildPositive.isExtremeLeverage).toBe(false);

      // Moderate negative treasury (-€20M = 20% of ceiling) + positive net -> Structured Debt
      const moderatePositive = evaluateClubFinancialHealth({
        budget: -20000,
        creditLimit,
        estRevenue: 40000,
        net: 1500,
        seasonsInDebt: 1,
        reputation: 60,
      });
      expect(moderatePositive.isStructuredEligible).toBe(true);

      // Negative treasury + negative net -> NOT Structured Debt
      const operatingLoss = evaluateClubFinancialHealth({
        budget: -20000,
        creditLimit,
        estRevenue: 40000,
        net: -1500,
        seasonsInDebt: 1,
        reputation: 60,
      });
      expect(operatingLoss.isStructuredEligible).toBe(false);

      // Extreme leverage (>65% ceiling) + positive net -> Extreme leverage blocks Structured Debt
      const extremeLeverage = evaluateClubFinancialHealth({
        budget: -70000,
        creditLimit,
        estRevenue: 40000,
        net: 3000,
        seasonsInDebt: 0,
        reputation: 60,
      });
      expect(extremeLeverage.isExtremeLeverage).toBe(true);
      expect(extremeLeverage.isStructuredEligible).toBe(false);
    });

    it('keeps tier-scaled debt point deductions aligned with Structured Debt (0 pts) and lower-tier >65% leverage', () => {
      const tier7Limit = getCreditLimit(7, 'ENG'); // 2,400K
      // Moderate negative treasury + positive net in Tier 7 -> Structured Debt pause -> 0 pts deducted
      const structuredTier7 = evaluateSeasonDebtSanctions({
        budget: -800,
        creditLimit: tier7Limit,
        net: 250,
        seasonsInDebt: 1,
        tier: 7,
      });
      expect(structuredTier7.pointsDeducted).toBe(0);
      expect(structuredTier7.isStructuredPause).toBe(true);

      // Extreme leverage (>65% of Tier 7 2,400K limit = -1,700K) -> points deducted even with positive net
      const extremeTier7 = evaluateSeasonDebtSanctions({
        budget: -1700,
        creditLimit: tier7Limit,
        net: 250,
        seasonsInDebt: 0,
        tier: 7,
      });
      expect(extremeTier7.isExtremeLeverageSanction).toBe(true);
      expect(extremeTier7.pointsDeducted).toBeGreaterThanOrEqual(2);
    });

    it('applies real tier-scaled point deductions to lower-tier clubs running operating losses in debt', () => {
      const tier7Limit = getCreditLimit(7, 'ENG'); // 2,400K
      const lowerTierLoss = evaluateSeasonDebtSanctions({
        budget: -800,
        creditLimit: tier7Limit,
        net: -120,
        seasonsInDebt: 1,
        tier: 7,
      });

      expect(lowerTierLoss.pointsDeducted).toBeGreaterThanOrEqual(2);
      expect(lowerTierLoss.nextSeasonsInDebt).toBe(2);
    });
  });

  describe('3. Fiscal Rewards, Prime Borrowing Terms & Risk-Reward Capital Ventures', () => {
    it('pays 4% treasury reserve yield on positive reserves up to tier/FFP ceiling and rewards AAA credit with -20% loan rates', () => {
      const tier1Limit = getCreditLimit(1, 'GER'); // 500,000
      expect(calculateTreasuryYieldK(50000, tier1Limit)).toBe(2000); // 4% of €50M
      expect(calculateTreasuryYieldK(150000, tier1Limit)).toBe(2400); // Capped at €60M FFP threshold
      expect(calculateTreasuryYieldK(-5000, tier1Limit)).toBe(0);

      const primeHealth = evaluateClubFinancialHealth({
        budget: 40000,
        creditLimit: tier1Limit,
        estRevenue: 80000,
        net: 12000,
        bankLoanPrincipal: 0,
        seasonsInDebt: 0,
        reputation: 75,
      });
      expect(primeHealth.rating).toBe('AAA');
      expect(primeHealth.loanInterestMultiplier).toBe(0.80);

      const distressedHealth = evaluateClubFinancialHealth({
        budget: -400000,
        creditLimit: tier1Limit,
        estRevenue: 60000,
        net: -10000,
        bankLoanPrincipal: 0,
        seasonsInDebt: 2,
        reputation: 40,
      });
      expect(distressedHealth.rating).toBe('CCC');
      expect(distressedHealth.loanInterestMultiplier).toBe(1.45);
      expect(distressedHealth.canLaunchCapitalVenture).toBe(false);

      const primeLoans = getLoanOptions(10000, primeHealth.loanInterestMultiplier);
      const standardLoans = getLoanOptions(10000, 1.0);
      const distressedLoans = getLoanOptions(10000, distressedHealth.loanInterestMultiplier);

      expect(primeLoans[1].totalRepayment).toBeLessThan(standardLoans[1].totalRepayment);
      expect(distressedLoans[1].totalRepayment).toBeGreaterThan(standardLoans[1].totalRepayment);
    });

    it('awards Fiscal Discipline Reward (+3 morale, +1 rep) for debt-free profitable seasons', () => {
      const cleanFinish = evaluateSeasonDebtSanctions({
        budget: 4500,
        creditLimit: 50000,
        net: 1200,
        seasonsInDebt: 0,
        tier: 3,
      });
      expect(cleanFinish.fiscalDisciplineReward).toBe(true);
      expect(cleanFinish.moraleDelta).toBe(3);
      expect(cleanFinish.reputationDelta).toBe(1);
    });

    it('offers safe & high-upside Strategic Capital Ventures for solvent clubs and blocks distressed clubs', () => {
      const healthyOffers = getCapitalVentureOffers({
        budget: 5000,
        creditLimit: 50000,
        tier: 3,
        academyLevel: 4,
        reputation: 65,
        rating: 'AAA',
      });
      expect(healthyOffers).toHaveLength(3);
      expect(healthyOffers.every((o) => !o.lockedReason)).toBe(true);

      const bondWin = resolveCapitalVenture(healthyOffers[0], 0.99);
      expect(bondWin.succeeded).toBe(true);
      expect(bondWin.netProfitK).toBeGreaterThan(0);

      const mediaWin = resolveCapitalVenture(healthyOffers[2], 0.05);
      expect(mediaWin.succeeded).toBe(true);
      expect(mediaWin.payoutK).toBeGreaterThan(mediaWin.stakeK * 2);
      expect(mediaWin.fanGrowthPct).toBe(7);

      const mediaFail = resolveCapitalVenture(healthyOffers[2], 0.99);
      expect(mediaFail.succeeded).toBe(false);
      expect(mediaFail.netProfitK).toBeLessThan(0);
      expect(mediaFail.moraleDelta).toBeLessThan(0);

      const distressedOffers = getCapitalVentureOffers({
        budget: -1000,
        creditLimit: 50000,
        tier: 3,
        academyLevel: 2,
        reputation: 40,
        rating: 'B',
      });
      expect(distressedOffers.every((o) => Boolean(o.lockedReason))).toBe(true);
    });
  });
});
