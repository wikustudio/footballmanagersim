/**
 * Financial Health, Credit Rating, Escalating Debt Discipline & Strategic Capital Engine
 *
 * Pure, dependency-free financial domain logic:
 * 1. Opening-balance solvency guarantee (no club ever starts a career in debt).
 * 2. Tiered overdraft interest (10% mild -> 16% heavy -> 24% distressed spiral) & FFP leverage sanctions.
 * 3. Prudent Treasury reserve yield (4% p.a. up to the FFP wealth cap) & AAA credit borrowing discounts.
 * 4. Calculated high-risk / high-reward Capital Ventures (Treasury Bonds, Scouting Syndicate, Global Media).
 */

export type CreditRating = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC';

export type CapitalVentureId = 'treasury_bonds' | 'scouting_syndicate' | 'global_media_gamble';

export interface OpeningBudgetResolution {
  initialBudget: number;
  coachContributionK: number;
  boardSubsidizedCoachK: number;
  openingBudget: number;
}

export interface OverdraftInterestResult {
  debtAbsK: number;
  overdraftRatio: number;
  ratePct: number;
  tierLabel: 'None' | 'Standard Overdraft' | 'Heavy Leverage' | 'Distressed Spiral';
  interestK: number;
}

export interface FinancialHealthInput {
  budget: number;
  creditLimit: number;
  estRevenue: number;
  net: number;
  bankLoanPrincipal?: number;
  seasonsInDebt?: number;
  reputation?: number;
  isPublic?: boolean;
}

export interface ClubFinancialHealth {
  rating: CreditRating;
  label: string;
  summary: string;
  badgeTone: 'emerald' | 'sky' | 'amber' | 'rose';
  debtAbsK: number;
  bankLoanPrincipalK: number;
  totalDebtK: number;
  overdraftRatio: number;
  totalLeverageRatio: number;
  debtWarningThresholdK: number;
  overdraftAprPct: number;
  overdraftTierLabel: OverdraftInterestResult['tierLabel'];
  treasuryYieldK: number;
  loanInterestMultiplier: number;
  loanSpreadLabel: string;
  canLaunchCapitalVenture: boolean;
  isExtremeLeverage: boolean;
  isStructuredEligible: boolean;
}

export interface SeasonDebtSanctionInput {
  budget: number;
  creditLimit: number;
  net: number;
  seasonsInDebt: number;
  tier: number;
}

export interface SeasonDebtSanctionResult {
  pointsDeducted: number;
  nextSeasonsInDebt: number;
  moraleDelta: number;
  reputationDelta: number;
  isStructuredPause: boolean;
  isExtremeLeverageSanction: boolean;
  fiscalDisciplineReward: boolean;
  sanctionReason: string | null;
}

export interface CapitalVentureOffer {
  id: CapitalVentureId;
  title: string;
  subtitle: string;
  riskLabel: 'Low Risk' | 'Calculated Risk' | 'High Risk';
  stakeK: number;
  successChancePct: number;
  successMultiplier: number;
  failRecoveryRatio: number;
  potentialPayoutK: number;
  potentialProfitK: number;
  failReturnK: number;
  repBonusOnSuccess: number;
  fanGrowthPctOnSuccess: number;
  moralePenaltyOnFail: number;
  lockedReason?: string;
}

export interface CapitalVentureResolution {
  id: CapitalVentureId;
  title: string;
  succeeded: boolean;
  stakeK: number;
  payoutK: number;
  netProfitK: number;
  repDelta: number;
  fanGrowthPct: number;
  moraleDelta: number;
}

export const FFP_LUXURY_TAX_THRESHOLD_K = 60000;
export const EXTREME_LEVERAGE_RATIO = 0.65;

/**
 * Guarantees every club starts a new career from a healthy non-negative balance (>= 0).
 * Smart coach selection preserves more working capital; if an inaugural coach's salary
 * exceeds the club's raw opening funds, the club board covers the inaugural signing gap
 * so the director starts cleanly from 0 instead of immediate debt.
 */
export const computeOpeningClubBudget = (
  rawClubBudgetK: number,
  coachCostK: number = 0,
  archetype?: string
): OpeningBudgetResolution => {
  const safeRaw = Number.isFinite(rawClubBudgetK) ? Math.max(0, rawClubBudgetK) : 0;
  const initialBudget = Math.max(
    0,
    Math.round(safeRaw * (archetype === 'finance' ? 1.25 : 1.0))
  );
  const safeCoachCost = Number.isFinite(coachCostK) ? Math.max(0, Math.round(coachCostK)) : 0;
  const coachContributionK = Math.min(initialBudget, safeCoachCost);
  const boardSubsidizedCoachK = Math.max(0, safeCoachCost - coachContributionK);
  const openingBudget = Math.max(0, initialBudget - coachContributionK);

  return {
    initialBudget,
    coachContributionK,
    boardSubsidizedCoachK,
    openingBudget,
  };
};

/**
 * Tier-scaled threshold above which negative balances trigger formal Debt Watch / FFP scrutiny.
 * Preserves the classic 500K threshold for top tiers while scaling realistically for lower tiers.
 */
export const getDebtWarningThresholdK = (creditLimit: number): number => {
  const safeLimit = Math.max(50, Number.isFinite(creditLimit) ? creditLimit : 500);
  return Math.min(500, Math.max(20, Math.round(safeLimit * 0.06)));
};

/**
 * Escalating overdraft interest schedule:
 * - Mild overdraft (<= 35% of credit limit): 10% p.a.
 * - Heavy leverage (35% - 70% of credit limit): 16% p.a.
 * - Distressed spiral (> 70% of credit limit): 24% p.a.
 */
export const calculateOverdraftInterest = (
  budget: number,
  creditLimit: number
): OverdraftInterestResult => {
  if (!Number.isFinite(budget) || budget >= 0) {
    return {
      debtAbsK: 0,
      overdraftRatio: 0,
      ratePct: 0,
      tierLabel: 'None',
      interestK: 0,
    };
  }
  const debtAbsK = Math.abs(budget);
  const safeLimit = Math.max(100, Number.isFinite(creditLimit) ? creditLimit : 1000);
  const overdraftRatio = debtAbsK / safeLimit;

  let ratePct = 10;
  let tierLabel: OverdraftInterestResult['tierLabel'] = 'Standard Overdraft';
  if (overdraftRatio > 0.70) {
    ratePct = 24;
    tierLabel = 'Distressed Spiral';
  } else if (overdraftRatio > 0.35) {
    ratePct = 16;
    tierLabel = 'Heavy Leverage';
  }

  return {
    debtAbsK,
    overdraftRatio,
    ratePct,
    tierLabel,
    interestK: Math.floor(debtAbsK * (ratePct / 100)),
  };
};

/**
 * Prudent Treasury Reserve Yield (4% p.a. on positive reserves up to tier cap & €60M FFP ceiling).
 * Rewards clubs that stay solvent and build healthy cash reserves, without feeding runaway hoarding
 * above the €60M FFP Luxury Tax threshold.
 */
export const calculateTreasuryYieldK = (
  budget: number,
  creditLimit: number,
  ffpThresholdK: number = FFP_LUXURY_TAX_THRESHOLD_K
): number => {
  if (!Number.isFinite(budget) || budget <= 0) return 0;
  const safeLimit = Math.max(100, Number.isFinite(creditLimit) ? creditLimit : 1000);
  const safeFfpCap = Number.isFinite(ffpThresholdK) && ffpThresholdK > 0 ? ffpThresholdK : FFP_LUXURY_TAX_THRESHOLD_K;
  const tierYieldCap = Math.min(safeFfpCap, Math.max(100, Math.round(safeLimit * 0.34)));
  const eligibleReserveK = Math.min(budget, tierYieldCap, safeFfpCap);
  return Math.floor(eligibleReserveK * 0.04);
};

/**
 * Comprehensive Credit Rating & Financial Health assessment.
 */
export const evaluateClubFinancialHealth = (
  input: FinancialHealthInput
): ClubFinancialHealth => {
  const safeBudget = Number.isFinite(input.budget) ? input.budget : 0;
  const safeLimit = Math.max(100, Number.isFinite(input.creditLimit) ? input.creditLimit : 1000);
  const safeNet = Number.isFinite(input.net) ? input.net : 0;
  const bankLoanPrincipalK = Math.max(0, Number.isFinite(input.bankLoanPrincipal) ? (input.bankLoanPrincipal || 0) : 0);
  const seasonsInDebt = Math.max(0, input.seasonsInDebt || 0);
  const reputation = Math.max(0, Math.min(100, input.reputation ?? 50));

  const overdraft = calculateOverdraftInterest(safeBudget, safeLimit);
  const debtAbsK = overdraft.debtAbsK;
  const totalDebtK = debtAbsK + bankLoanPrincipalK;
  const overdraftRatio = overdraft.overdraftRatio;
  const totalLeverageRatio = totalDebtK / safeLimit;
  const debtWarningThresholdK = getDebtWarningThresholdK(safeLimit);
  const treasuryYieldK = calculateTreasuryYieldK(safeBudget, safeLimit);

  const isExtremeLeverage = safeBudget < -(safeLimit * EXTREME_LEVERAGE_RATIO);
  const isStructuredEligible =
    safeBudget < 0 &&
    !isExtremeLeverage &&
    safeNet >= 0;

  let rating: CreditRating = 'A';
  let label = 'Healthy';
  let summary = 'Balanced treasury with solid operating discipline and access to favorable capital.';
  let badgeTone: ClubFinancialHealth['badgeTone'] = 'sky';
  let loanInterestMultiplier = 0.95;
  let loanSpreadLabel = '-5% Healthy Discount';

  if (overdraftRatio >= 0.70 || seasonsInDebt >= 2 || safeBudget < -safeLimit) {
    rating = 'CCC';
    label = 'Insolvency Watch';
    summary = 'Severe over-leveraging triggers 24% distressed overdraft APR, FFP point deductions, and junk-bond loan spreads.';
    badgeTone = 'rose';
    loanInterestMultiplier = 1.45;
    loanSpreadLabel = '+45% Distressed Penalty';
  } else if (overdraftRatio >= 0.35 || seasonsInDebt >= 1 || (safeBudget < -debtWarningThresholdK && safeNet < 0)) {
    rating = 'B';
    label = 'Distressed';
    summary = 'Heavy debt stress elevates interest rates, restricts speculative capital plays, and risks FFP point deductions.';
    badgeTone = 'rose';
    loanInterestMultiplier = 1.28;
    loanSpreadLabel = '+28% Risk Spread';
  } else if (safeBudget < 0 || totalLeverageRatio >= 0.35) {
    rating = 'BB';
    label = 'Leveraged';
    summary = 'Manageable debt load. Keep operating margin positive to restructure safely without insolvency strikes.';
    badgeTone = 'amber';
    loanInterestMultiplier = 1.12;
    loanSpreadLabel = '+12% Leverage Spread';
  } else if (totalLeverageRatio >= 0.12 || safeNet < 0) {
    rating = 'BBB';
    label = 'Cautious';
    summary = 'Solvent balance sheet, though active debt service or tight operating margins warrant careful cash management.';
    badgeTone = 'amber';
    loanInterestMultiplier = 1.00;
    loanSpreadLabel = 'Standard Market Rate';
  } else if (
    safeBudget >= Math.max(150, Math.round(safeLimit * 0.06)) &&
    totalDebtK === 0 &&
    safeNet > 0 &&
    reputation >= 45
  ) {
    rating = 'AAA';
    label = 'Prime Solvent';
    summary = 'Elite fiscal stewardship: earning 4% treasury yield, -20% prime loan rates, and +5% venture execution edge.';
    badgeTone = 'emerald';
    loanInterestMultiplier = 0.80;
    loanSpreadLabel = '-20% Prime Discount';
  } else if (
    safeBudget >= Math.max(40, Math.round(safeLimit * 0.015)) &&
    totalDebtK === 0 &&
    safeNet > 0
  ) {
    rating = 'AA';
    label = 'Strong Reserves';
    summary = 'Debt-free with positive operating profit. Unlocks -12% borrowing discount, treasury yield, and +5% venture edge.';
    badgeTone = 'emerald';
    loanInterestMultiplier = 0.88;
    loanSpreadLabel = '-12% Strong Discount';
  }

  const canLaunchCapitalVenture = safeBudget > 0 && rating !== 'B' && rating !== 'CCC';

  return {
    rating,
    label,
    summary,
    badgeTone,
    debtAbsK,
    bankLoanPrincipalK,
    totalDebtK,
    overdraftRatio,
    totalLeverageRatio,
    debtWarningThresholdK,
    overdraftAprPct: overdraft.ratePct,
    overdraftTierLabel: overdraft.tierLabel,
    treasuryYieldK,
    loanInterestMultiplier,
    loanSpreadLabel,
    canLaunchCapitalVenture,
    isExtremeLeverage,
    isStructuredEligible,
  };
};

/**
 * End-of-season FFP & Fiscal Discipline Evaluation:
 * - Rewards debt-free profitable seasons with Morale (+3) & Reputation (+1).
 * - Preserves fair Structured Debt pause for moderate debt with operating profit.
 * - Closes the "infinite structured debt" loophole at extreme leverage (>65% of credit limit).
 * - Scales point deductions proportionally to tier credit limits so lower-tier reckless debt hurts too.
 */
export const evaluateSeasonDebtSanctions = (
  input: SeasonDebtSanctionInput
): SeasonDebtSanctionResult => {
  const safeBudget = Number.isFinite(input.budget) ? input.budget : 0;
  const safeLimit = Math.max(100, Number.isFinite(input.creditLimit) ? input.creditLimit : 1000);
  const safeNet = Number.isFinite(input.net) ? input.net : 0;
  const currentDebtSeasons = Math.max(0, input.seasonsInDebt || 0);
  const warningThreshold = getDebtWarningThresholdK(safeLimit);

  // Case 1: Clean solvent finish
  if (safeBudget >= -warningThreshold) {
    const fiscalDisciplineReward = safeBudget >= 0 && safeNet > 0 && currentDebtSeasons === 0;
    return {
      pointsDeducted: 0,
      nextSeasonsInDebt: 0,
      moraleDelta: fiscalDisciplineReward ? 3 : 0,
      reputationDelta: fiscalDisciplineReward ? 1 : 0,
      isStructuredPause: false,
      isExtremeLeverageSanction: false,
      fiscalDisciplineReward,
      sanctionReason: null,
    };
  }

  const debtAbs = Math.abs(safeBudget);
  const leverageRatio = debtAbs / safeLimit;
  const exceedsCreditLimit = safeBudget < -safeLimit;
  const isExtremeLeverage = leverageRatio > EXTREME_LEVERAGE_RATIO;

  // Case 2: Extreme reckless leverage (>65% of credit limit) — FFP sanctions apply even if net >= 0
  if (isExtremeLeverage) {
    const excessRatio = Math.max(0.05, leverageRatio - EXTREME_LEVERAGE_RATIO);
    const extremePts = Math.min(
      exceedsCreditLimit ? 12 : 6,
      Math.max(2, Math.round(2 + excessRatio * 10) + (safeNet < 0 ? currentDebtSeasons * 2 : 0))
    );
    const nextSeasons = (exceedsCreditLimit || safeNet < 0)
      ? currentDebtSeasons + 1
      : currentDebtSeasons;
    return {
      pointsDeducted: extremePts,
      nextSeasonsInDebt: nextSeasons,
      moraleDelta: -8,
      reputationDelta: -2,
      isStructuredPause: false,
      isExtremeLeverageSanction: true,
      fiscalDisciplineReward: false,
      sanctionReason: exceedsCreditLimit
        ? `FFP Credit Limit Breach (-${extremePts} pts): Debt exceeded maximum institutional credit ceiling.`
        : `FFP Excessive Leverage Sanction (-${extremePts} pts): Deficit exceeded 65% of division credit ceiling.`,
    };
  }

  // Case 3: Moderate Structured Debt with positive operating margin -> Insolvency timer paused, no points deducted
  if (safeNet >= 0) {
    return {
      pointsDeducted: 0,
      nextSeasonsInDebt: currentDebtSeasons,
      moraleDelta: 0,
      reputationDelta: 0,
      isStructuredPause: true,
      isExtremeLeverageSanction: false,
      fiscalDisciplineReward: false,
      sanctionReason: null,
    };
  }

  // Case 4: Operating loss while in debt -> Tier-scaled FFP point deductions + insolvency strike
  const unitScale = Math.min(2000, Math.max(150, Math.round(safeLimit * 0.04)));
  const baseDeduction = Math.floor(debtAbs / unitScale);
  let pointsDeducted = 1;
  let moraleDelta = -5;
  let reputationDelta = -1;

  if (currentDebtSeasons === 0) {
    pointsDeducted = Math.min(2, Math.max(1, debtAbs < unitScale ? 1 : 2));
    moraleDelta = -5;
    reputationDelta = -1;
  } else if (currentDebtSeasons === 1) {
    pointsDeducted = Math.min(5, Math.max(2, baseDeduction));
    moraleDelta = -8;
    reputationDelta = -2;
  } else {
    pointsDeducted = Math.min(15, Math.max(3, baseDeduction * currentDebtSeasons));
    moraleDelta = -12;
    reputationDelta = -3;
  }

  return {
    pointsDeducted,
    nextSeasonsInDebt: currentDebtSeasons + 1,
    moraleDelta,
    reputationDelta,
    isStructuredPause: false,
    isExtremeLeverageSanction: false,
    fiscalDisciplineReward: false,
    sanctionReason: `FFP Operating Deficit Deduction (-${pointsDeducted} pts): Finished season in debt while running an operating loss.`,
  };
};

/**
 * Generates 3 tier-scaled Strategic Capital Ventures for the Commercial Desk:
 * 1. Club Treasury Bonds (Low Risk, Guaranteed +5%)
 * 2. Talent Scouting Syndicate (Calculated Risk, 1.65x upside, boosted by Academy)
 * 3. Global Broadcast & Merch Venture (High Risk, 2.15x upside + fans/rep, boosted by Stature)
 */
export const getCapitalVentureOffers = (params: {
  budget: number;
  creditLimit: number;
  tier: number;
  academyLevel?: number;
  reputation?: number;
  rating: CreditRating;
  usedThisSeason?: boolean;
  hasActiveVenture?: boolean;
}): CapitalVentureOffer[] => {
  const safeBudget = Math.max(0, Number.isFinite(params.budget) ? params.budget : 0);
  const safeLimit = Math.max(100, Number.isFinite(params.creditLimit) ? params.creditLimit : 1000);
  const academyLevel = Math.max(1, Math.min(5, params.academyLevel || 1));
  const reputation = Math.max(10, Math.min(100, params.reputation ?? 50));
  const primeEdge = params.rating === 'AAA' || params.rating === 'AA' ? 5 : 0;

  const isDistressed = params.rating === 'B' || params.rating === 'CCC' || safeBudget <= 0;
  const globalLock = params.hasActiveVenture
    ? 'Active venture pending settlement at season end'
    : params.usedThisSeason
    ? 'Capital allocation limit reached this season (1/1)'
    : isDistressed
    ? 'Board FFP freeze: restore positive cash & credit rating first'
    : undefined;

  // Tier-aware floor and ceiling so stakes feel meaningful from Tier 7 FC United (£10K-£20K) up to Tier 1 (€5M-€25M)
  const minStakeBase = Math.max(5, Math.round(safeLimit * 0.005));
  const maxStakeCap = Math.min(30000, Math.max(50, Math.round(safeLimit * 0.09)));

  const buildStake = (pctOfBudget: number, minMult: number, capMult: number): number => {
    const raw = Math.round(safeBudget * pctOfBudget);
    const floor = Math.round(minStakeBase * minMult);
    const cap = Math.round(maxStakeCap * capMult);
    if (safeBudget < floor) {
      return Math.max(5, Math.min(safeBudget, floor));
    }
    return Math.max(floor, Math.min(cap, raw));
  };

  const bondStake = buildStake(0.20, 1.0, 0.75);
  const bondMult = 1.05;
  const bondPayout = Math.max(bondStake + 1, Math.round(bondStake * bondMult));

  const scoutStake = buildStake(0.28, 1.2, 0.90);
  const scoutOdds = Math.min(62, 42 + (academyLevel - 1) * 3 + Math.min(3, primeEdge));
  const scoutMult = 1.65;
  const scoutPayout = Math.round(scoutStake * scoutMult);
  const scoutFailReturn = Math.round(scoutStake * 0.25);

  const mediaStake = buildStake(0.38, 1.5, 1.15);
  const mediaOdds = Math.min(46, 28 + Math.floor((reputation - 20) / 10) * 2 + Math.min(3, primeEdge));
  const mediaMult = 2.15;
  const mediaPayout = Math.round(mediaStake * mediaMult);
  const mediaFailReturn = Math.round(mediaStake * 0.10);

  const lockForStake = (stake: number): string | undefined => {
    if (globalLock) return globalLock;
    if (safeBudget < stake || stake < 5) {
      return 'Insufficient liquid reserves to fund stake';
    }
    return undefined;
  };

  return [
    {
      id: 'treasury_bonds',
      title: 'Club Treasury Bonds',
      subtitle: 'Fixed-income reserve deposit maturing on Decision Day.',
      riskLabel: 'Low Risk',
      stakeK: bondStake,
      successChancePct: 100,
      successMultiplier: bondMult,
      failRecoveryRatio: 1.0,
      potentialPayoutK: bondPayout,
      potentialProfitK: bondPayout - bondStake,
      failReturnK: bondStake,
      repBonusOnSuccess: 0,
      fanGrowthPctOnSuccess: 0,
      moralePenaltyOnFail: 0,
      lockedReason: lockForStake(bondStake),
    },
    {
      id: 'scouting_syndicate',
      title: 'Talent Scouting Syndicate',
      subtitle: 'Co-fund regional scouting rights for sell-on windfalls. Boosted by Academy Level.',
      riskLabel: 'Calculated Risk',
      stakeK: scoutStake,
      successChancePct: scoutOdds,
      successMultiplier: scoutMult,
      failRecoveryRatio: 0.25,
      potentialPayoutK: scoutPayout,
      potentialProfitK: scoutPayout - scoutStake,
      failReturnK: scoutFailReturn,
      repBonusOnSuccess: 2,
      fanGrowthPctOnSuccess: 0,
      moralePenaltyOnFail: 0,
      lockedReason: lockForStake(scoutStake),
    },
    {
      id: 'global_media_gamble',
      title: 'Media & Brand Expansion',
      subtitle: 'Aggressive international rights & merch bet. Huge ROI + fanbase surge if it hits.',
      riskLabel: 'High Risk',
      stakeK: mediaStake,
      successChancePct: mediaOdds,
      successMultiplier: mediaMult,
      failRecoveryRatio: 0.10,
      potentialPayoutK: mediaPayout,
      potentialProfitK: mediaPayout - mediaStake,
      failReturnK: mediaFailReturn,
      repBonusOnSuccess: 3,
      fanGrowthPctOnSuccess: 7,
      moralePenaltyOnFail: 5,
      lockedReason: lockForStake(mediaStake),
    },
  ];
};

/**
 * Resolves an active Capital Venture on Decision Day.
 * Pass optional `roll01` in [0, 1) for deterministic testing.
 */
export const resolveCapitalVenture = (
  venture: {
    id: CapitalVentureId;
    title: string;
    stakeK: number;
    successChancePct: number;
    successMultiplier: number;
    failRecoveryRatio: number;
    repBonusOnSuccess: number;
    fanGrowthPctOnSuccess: number;
    moralePenaltyOnFail: number;
  },
  roll01?: number
): CapitalVentureResolution => {
  const r = typeof roll01 === 'number' ? roll01 : Math.random();
  const succeeded = venture.successChancePct >= 100 || r * 100 < venture.successChancePct;
  const payoutK = succeeded
    ? Math.max(venture.stakeK + 1, Math.round(venture.stakeK * venture.successMultiplier))
    : Math.round(venture.stakeK * venture.failRecoveryRatio);

  return {
    id: venture.id,
    title: venture.title,
    succeeded,
    stakeK: venture.stakeK,
    payoutK,
    netProfitK: payoutK - venture.stakeK,
    repDelta: succeeded ? venture.repBonusOnSuccess : 0,
    fanGrowthPct: succeeded ? venture.fanGrowthPctOnSuccess : 0,
    moraleDelta: succeeded ? 2 : -venture.moralePenaltyOnFail,
  };
};

// ---------------------------------------------------------------------------
// Corporate Income Tax, After-Tax Dividends & Share Buyback / Take Private
// ---------------------------------------------------------------------------

export const INITIAL_IPO_SHARES = 10_000_000;

const COUNTRY_CORPORATE_TAX_PCT: Record<string, number> = {
  GER: 20,
  ENG: 22,
  ESP: 22,
  FRA: 25,
  ITA: 24,
  NED: 20,
  BEL: 20,
  POR: 21,
  USA: 21,
  BRA: 22,
  ARG: 22,
  MEX: 22,
  TUR: 20,
  SCO: 21,
  AUT: 20,
  SUI: 18,
  DEN: 20,
  SWE: 20,
  NOR: 20,
  POL: 19,
  JPN: 23,
  KOR: 22,
};

/**
 * Resolves effective annual Corporate Income Tax % applied strictly to POSITIVE pre-tax profit.
 * Tier 5+ amateur/semi-pro clubs pay 0%; Tiers 3–4 pay a reduced 10% rate so Road-to-Glory
 * clubs are never crushed while profitable Tier 1–2 clubs face authentic corporate taxation.
 */
export const getCorporateTaxRatePct = (country: string = 'GER', tier: number = 1): number => {
  const safeTier = Number.isFinite(tier) ? Math.max(1, Math.round(tier)) : 1;
  if (safeTier >= 5) return 0;
  if (safeTier >= 3) return 10;
  const code = String(country || 'GER').trim().toUpperCase().slice(0, 3);
  return COUNTRY_CORPORATE_TAX_PCT[code] ?? 20;
};

/**
 * Computes active public float fraction (1.0 at IPO launch with 10M shares, down to 0 as shares are bought back).
 */
export const getPublicFloatRatio = (sharesOutstanding?: number): number => {
  if (typeof sharesOutstanding !== 'number' || !Number.isFinite(sharesOutstanding)) return 1;
  return Math.max(0, Math.min(1, sharesOutstanding / INITIAL_IPO_SHARES));
};

/**
 * Computes annual Public Shareholder Dividend paid out of AFTER-TAX profit and scaled by
 * active public float ratio and stock performance (capped at 60% of after-tax profit).
 */
export const computeShareholderDividendK = (params: {
  isPublic?: boolean;
  afterTaxProfitK: number;
  stockPrice?: number;
  ipoPrice?: number;
  sharesOutstanding?: number;
}): number => {
  if (!params.isPublic) return 0;
  const profit = Math.max(0, Number.isFinite(params.afterTaxProfitK) ? params.afterTaxProfitK : 0);
  if (profit <= 0) return 0;
  const floatRatio = getPublicFloatRatio(params.sharesOutstanding);
  if (floatRatio <= 0) return 0;
  const stockPrice =
    typeof params.stockPrice === 'number' && Number.isFinite(params.stockPrice) && params.stockPrice > 0
      ? params.stockPrice
      : 10;
  const ipoPrice =
    typeof params.ipoPrice === 'number' && Number.isFinite(params.ipoPrice) && params.ipoPrice > 0
      ? params.ipoPrice
      : stockPrice;
  const baseDividend = Math.floor(profit * 0.15 * floatRatio);
  const actualPayout = Math.floor(baseDividend * (stockPrice / ipoPrice));
  return Math.min(Math.floor(profit * 0.60), actualPayout);
};

export type ShareBuybackMode = '10pct' | '25pct' | 'take_private';

export interface ShareBuybackEvaluation {
  mode: ShareBuybackMode;
  allowed: boolean;
  reason?: string;
  sharesOutstandingBefore: number;
  sharesToBuy: number;
  sharesRemaining: number;
  floatPctBefore: number;
  floatPctAfter: number;
  tenderPremiumPct: number;
  effectivePricePerShare: number;
  cashCostK: number;
  priceLiftPct: number;
  newStockPrice: number;
  estimatedAnnualDividendSavedK: number;
  goesPrivate: boolean;
}

/**
 * Quotes an open-market share buyback (10% / 25% of initial 10M float) or full Take-Private buyout.
 * Enforces corporate governance rule: share buybacks require real treasury cash (cannot borrow on overdraft).
 */
export const evaluateShareBuyback = (params: {
  mode: ShareBuybackMode;
  isPublic?: boolean;
  budgetK: number;
  stockPrice?: number;
  ipoPrice?: number;
  sharesOutstanding?: number;
  currentAnnualDividendK?: number;
}): ShareBuybackEvaluation => {
  const sharesBefore =
    typeof params.sharesOutstanding === 'number' && Number.isFinite(params.sharesOutstanding)
      ? Math.max(0, Math.round(params.sharesOutstanding))
      : INITIAL_IPO_SHARES;
  const stockPrice =
    typeof params.stockPrice === 'number' && Number.isFinite(params.stockPrice) && params.stockPrice > 0
      ? params.stockPrice
      : 10;
  const currentDiv = Math.max(0, Math.round(params.currentAnnualDividendK || 0));

  const tenderPremiumPct = params.mode === 'take_private' ? 20 : 10;
  const effectivePricePerShare = Number((stockPrice * (1 + tenderPremiumPct / 100)).toFixed(2));

  let sharesToBuy = 0;
  if (params.mode === 'take_private') {
    sharesToBuy = sharesBefore;
  } else if (params.mode === '25pct') {
    sharesToBuy = Math.min(sharesBefore, Math.round(INITIAL_IPO_SHARES * 0.25));
  } else {
    sharesToBuy = Math.min(sharesBefore, Math.round(INITIAL_IPO_SHARES * 0.10));
  }

  const sharesRemaining = Math.max(0, sharesBefore - sharesToBuy);
  const goesPrivate = params.mode === 'take_private' || sharesRemaining === 0;
  // Cost in thousands (K): shares * price / 1000
  const cashCostK = Math.max(0, Math.round((sharesToBuy * effectivePricePerShare) / 1000));
  const priceLiftPct = goesPrivate ? 0 : params.mode === '25pct' ? 9 : 4;
  const newStockPrice = goesPrivate
    ? stockPrice
    : Number((stockPrice * (1 + priceLiftPct / 100)).toFixed(2));
  const floatPctBefore = Math.round((sharesBefore / INITIAL_IPO_SHARES) * 100);
  const floatPctAfter = Math.round((sharesRemaining / INITIAL_IPO_SHARES) * 100);
  const retiredFractionOfRemaining = sharesBefore > 0 ? sharesToBuy / sharesBefore : 0;
  const estimatedAnnualDividendSavedK = goesPrivate
    ? currentDiv
    : Math.round(currentDiv * retiredFractionOfRemaining);

  if (!params.isPublic || sharesBefore <= 0) {
    return {
      mode: params.mode,
      allowed: false,
      reason: 'Club is currently private',
      sharesOutstandingBefore: sharesBefore,
      sharesToBuy: 0,
      sharesRemaining: sharesBefore,
      floatPctBefore,
      floatPctAfter: floatPctBefore,
      tenderPremiumPct,
      effectivePricePerShare,
      cashCostK: 0,
      priceLiftPct: 0,
      newStockPrice: stockPrice,
      estimatedAnnualDividendSavedK: 0,
      goesPrivate: false,
    };
  }
  if (sharesToBuy <= 0) {
    return {
      mode: params.mode,
      allowed: false,
      reason: 'No public shares left to buy back',
      sharesOutstandingBefore: sharesBefore,
      sharesToBuy: 0,
      sharesRemaining,
      floatPctBefore,
      floatPctAfter,
      tenderPremiumPct,
      effectivePricePerShare,
      cashCostK: 0,
      priceLiftPct: 0,
      newStockPrice: stockPrice,
      estimatedAnnualDividendSavedK: 0,
      goesPrivate: false,
    };
  }
  if (!Number.isFinite(params.budgetK) || params.budgetK < cashCostK) {
    return {
      mode: params.mode,
      allowed: false,
      reason: 'Insufficient cash reserves (buybacks cannot use overdraft debt)',
      sharesOutstandingBefore: sharesBefore,
      sharesToBuy,
      sharesRemaining,
      floatPctBefore,
      floatPctAfter,
      tenderPremiumPct,
      effectivePricePerShare,
      cashCostK,
      priceLiftPct,
      newStockPrice,
      estimatedAnnualDividendSavedK,
      goesPrivate,
    };
  }

  return {
    mode: params.mode,
    allowed: true,
    sharesOutstandingBefore: sharesBefore,
    sharesToBuy,
    sharesRemaining,
    floatPctBefore,
    floatPctAfter,
    tenderPremiumPct,
    effectivePricePerShare,
    cashCostK,
    priceLiftPct,
    newStockPrice,
    estimatedAnnualDividendSavedK,
    goesPrivate,
  };
};

export interface ClubValuationInput {
  estRevenueK: number;
  budgetK: number;
  bankLoanPrincipalK?: number;
  stadiumCapacity: number;
  tier: number;
  countryMult: number;
  reputation?: number;
  baseOvr?: number;
  isPublic?: boolean;
  stockPrice?: number;
  sharesOutstanding?: number;
}

/**
 * Estimates realistic club enterprise equity valuation in thousands (€K / $K / £K).
 * Scales smoothly from semi-pro/amateur lower tiers (<€1M) through mid-market Tier 2
 * (~€6M–€12M) up to global Tier 1 giants (€1B–€4B+), or returns live market cap when listed.
 */
export const estimateClubEnterpriseValuationK = (params: ClubValuationInput): number => {
  if (
    params.isPublic &&
    typeof params.stockPrice === 'number' &&
    params.stockPrice > 0 &&
    typeof params.sharesOutstanding === 'number' &&
    params.sharesOutstanding > 0
  ) {
    return Math.max(50, Math.round((params.sharesOutstanding * params.stockPrice) / 1000));
  }

  const tier = Math.max(1, Math.min(12, Math.round(params.tier || 1)));
  const cMult = Math.max(0.015, Math.min(1.8, Number(params.countryMult) || 0.25));
  const revK = Math.max(0, Number(params.estRevenueK) || 0);
  const netCashK = (Number(params.budgetK) || 0) - Math.max(0, Number(params.bankLoanPrincipalK) || 0);
  const rep = Math.max(10, Math.min(100, Number(params.reputation ?? 50)));
  const ovr = Math.max(5, Math.min(99, Number(params.baseOvr ?? 60)));
  const stadium = Math.max(500, Number(params.stadiumCapacity) || 5000);

  // Real football club revenue multiples:
  // - Elite top-flight clubs (Big-5 / high rep) command ~3.4x–4.6x annual revenue
  // - Mid-market / Tier 2 clubs trade around ~1.9x–2.6x annual revenue
  // - Lower-league / amateur clubs trade around ~1.0x–1.6x annual revenue
  const tierFactor = tier === 1 ? 1.0 : tier === 2 ? 0.72 : tier === 3 ? 0.56 : 0.44;
  const repFactor = 0.72 + (rep / 100) * 0.68;
  const marketFactor = 0.78 + Math.min(1.0, Math.sqrt(cMult)) * 0.34;
  const revMultiple = Math.max(0.95, Math.min(4.8, 2.35 * tierFactor * repFactor * marketFactor));

  const revenueComponentK = revK * revMultiple;

  // Stadium equity scaled by country land/asset economics (avoiding €10K/seat flat inflation in small markets)
  const seatUnitValueK = Math.max(0.04, Math.min(2.2, 0.75 * Math.pow(cMult, 0.75) * (tier === 1 ? 1.0 : tier === 2 ? 0.58 : 0.32)));
  const stadiumEquityK = Math.min(stadium, 95000) * seatUnitValueK;

  // Modest squad / brand goodwill anchor (prevents flat €27M distortion for mid-OVR small-market clubs)
  const brandGoodwillK =
    Math.pow(ovr / 70, 2.2) *
    2800 *
    Math.pow(cMult, 0.85) *
    (tier === 1 ? 1.0 : tier === 2 ? 0.42 : tier === 3 ? 0.2 : 0.09);

  // Floor avoids negative equity while keeping GER T11 amateur clubs realistically well under €1M
  const minFloorK = Math.max(120, Math.round(revK * 0.4 + stadium * 0.025));
  const rawValuationK = revenueComponentK + stadiumEquityK + brandGoodwillK + netCashK;

  return Math.max(minFloorK, Math.round(rawValuationK));
};
