import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { CampusUpgradeId, CapitalHistoryEntry, ExecutiveRoleId, GameState, Language } from '../types';
import {
  calculateClubFinancials,
  formatMoney,
  formatNum,
  getCountryCurrency,
  getCountryMult,
  getCreditLimit as getCreditLimitConst,
  getLeagueScaledFans,
  getLoanOptions,
  getMaxReputationForTier,
  getPrestigeCosts,
  isReserveClub,
} from '../data/gameConstants';
import {
  buildMultiYearSponsorOffer,
  getCSuiteOffers,
  getNonMatchdayArenaEvents,
  type ArenaNonMatchdayEventOffer,
} from '../engine/macroRealismEngine';
import {
  evaluateBankLoanGuard,
  evaluateIpoGuard,
  evaluateMarketingCampaignGuard,
  evaluatePrestigeUpgradeGuard,
} from '../engine/actionGuards';
import { getNextSeasonsInDebtAfterBankLoan } from '../engine/realismAndFlowRules';
import {
  evaluateClubFinancialHealth,
  evaluateShareBuyback,
  getCapitalVentureOffers,
  INITIAL_IPO_SHARES,
  type CapitalVentureId,
  type ShareBuybackMode,
} from '../engine/financialHealthEngine';
import {
  evaluateCampusUpgradePurchase,
  normalizeCampusUpgrades,
} from '../engine/campusUpgrades';
import { getLoanProgress } from '../engine/creditFacilityEngine';

export interface UseFinanceCommercialHandlersDeps {
  gameState: GameState | null;
  latestGameStateRef: MutableRefObject<GameState | null>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setArenaEvent3DPreview: Dispatch<SetStateAction<ArenaNonMatchdayEventOffer | null>>;
  setShowIpoModal: Dispatch<SetStateAction<boolean>>;
  lang: Language | string;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  adjustFans: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useFinanceCommercialHandlers({
  gameState,
  latestGameStateRef,
  setGameState,
  setArenaEvent3DPreview,
  setShowIpoModal,
  lang,
  adjustBudget,
  adjustOvr,
  adjustFans,
  showToast,
}: UseFinanceCommercialHandlersDeps) {
  const handleSignMultiYearSponsor = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    if (isReserveClub(latest.club.name)) {
      showToast('Reserve clubs cannot sign independent principal sponsor contracts.', 'warning');
      return;
    }
    if (latest.multiYearSponsor) {
      showToast(`Principal partner ${latest.multiYearSponsor.partnerName} is already locked in.`, 'info');
      return;
    }
    let signedOffer: ReturnType<typeof buildMultiYearSponsorOffer> | null = null;
    setGameState((prev) => {
      if (!prev || prev.isCareerOver || prev.multiYearSponsor || isReserveClub(prev.club.name)) return prev;
      const offer = buildMultiYearSponsorOffer({
        tier: prev.club.tier || 1,
        country: prev.club.country || 'GER',
        reputation: prev.reputation ?? 50,
        year: prev.year || 2026,
        ccoLevel: prev.executiveStaff?.ccoLevel || 0,
      });
      signedOffer = offer;
      const next: GameState = {
        ...prev,
        budget: adjustBudget(prev.budget, offer.signingBonusK),
        multiYearSponsor: {
          partnerName: offer.partnerName,
          annualK: offer.annualK,
          totalYears: offer.totalYears,
          yearsLeft: offer.yearsLeft,
          signedYear: offer.signedYear,
        },
      };
      latestGameStateRef.current = next;
      return next;
    });
    if (signedOffer) {
      const confirmed = signedOffer as ReturnType<typeof buildMultiYearSponsorOffer>;
      showToast(
        `3-Year Principal Partner Signed: ${confirmed.partnerName} (+${formatMoney(confirmed.signingBonusK)} upfront · +${formatMoney(confirmed.annualK)}/yr for 3 seasons).`,
        'success'
      );
    }
  };

  const handleHireCSuite = (roleId: ExecutiveRoleId) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    const preOffers = getCSuiteOffers(latest.executiveStaff, latest.club.tier || 1, latest.club.country || 'GER');
    const preRole = preOffers.find((o) => o.id === roleId);
    if (!preRole) return;
    if (preRole.currentLevel >= preRole.maxLevel) {
      showToast(`${preRole.title} is already at Elite Level 3.`, 'info');
      return;
    }
    if (latest.budget < preRole.upgradeCostK) {
      showToast(`Insufficient budget to appoint ${preRole.title} (${formatMoney(preRole.upgradeCostK)} required).`, 'error');
      return;
    }
    let appliedUpgrade: { title: string; nextLevel: number; benefit: string } | null = null;
    setGameState((prev) => {
      if (!prev || prev.isCareerOver) return prev;
      const liveOffers = getCSuiteOffers(prev.executiveStaff, prev.club.tier || 1, prev.club.country || 'GER');
      const liveRole = liveOffers.find((o) => o.id === roleId);
      if (!liveRole || liveRole.currentLevel >= liveRole.maxLevel || prev.budget < liveRole.upgradeCostK) {
        return prev;
      }
      const nextLevel = liveRole.currentLevel + 1;
      const prevStaff = prev.executiveStaff || { ccoLevel: 0, recruitmentLevel: 0, cmoLevel: 0 };
      const nextStaff = {
        ...prevStaff,
        ccoLevel: roleId === 'cco' ? Math.min(3, (prevStaff.ccoLevel || 0) + 1) : (prevStaff.ccoLevel || 0),
        recruitmentLevel: roleId === 'recruitment' ? Math.min(3, (prevStaff.recruitmentLevel || 0) + 1) : (prevStaff.recruitmentLevel || 0),
        cmoLevel: roleId === 'cmo' ? Math.min(3, (prevStaff.cmoLevel || 0) + 1) : (prevStaff.cmoLevel || 0),
      };
      appliedUpgrade = {
        title: liveRole.title,
        nextLevel,
        benefit: liveRole.levelBenefits[nextLevel - 1] || '',
      };
      const next: GameState = {
        ...prev,
        budget: adjustBudget(prev.budget, -liveRole.upgradeCostK),
        executiveStaff: nextStaff,
      };
      latestGameStateRef.current = next;
      return next;
    });
    if (appliedUpgrade) {
      const done = appliedUpgrade as { title: string; nextLevel: number; benefit: string };
      showToast(
        `${done.title} upgraded to Level ${done.nextLevel}/3 (${done.benefit}).`,
        'success'
      );
    }
  };

  const handleBookArenaEvent = (eventId: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    if (isReserveClub(latest.club.name)) {
      showToast('Parent club controls non-matchday arena bookings.', 'warning');
      return;
    }
    if (latest.arenaEventBookedYear === latest.year) {
      showToast('You have already hosted a non-matchday arena event this season.', 'warning');
      return;
    }
    const preEvents = getNonMatchdayArenaEvents({
      stadiumCap: latest.club.stadium || 10000,
      country: latest.club.country || 'GER',
      tier: latest.club.tier || 1,
      isReserve: Boolean(latest.club.isReserve) || isReserveClub(latest.club.name),
      clubName: latest.club.name,
    });
    const preOffer = preEvents.find((e) => e.id === eventId);
    if (!preOffer || !preOffer.unlocked) {
      showToast('Stadium capacity is too small to host this arena event.', 'warning');
      return;
    }
    let bookedOffer: ArenaNonMatchdayEventOffer | null = null;
    setGameState((prev) => {
      if (!prev || prev.isCareerOver || isReserveClub(prev.club.name) || prev.arenaEventBookedYear === prev.year) {
        return prev;
      }
      const liveEvents = getNonMatchdayArenaEvents({
        stadiumCap: prev.club.stadium || 10000,
        country: prev.club.country || 'GER',
        tier: prev.club.tier || 1,
        isReserve: Boolean(prev.club.isReserve) || isReserveClub(prev.club.name),
        clubName: prev.club.name,
      });
      const liveOffer = liveEvents.find((e) => e.id === eventId);
      if (!liveOffer || !liveOffer.unlocked) return prev;
      bookedOffer = liveOffer;
      const next: GameState = {
        ...prev,
        budget: adjustBudget(prev.budget, liveOffer.revenueK),
        arenaEventBookedYear: prev.year,
        lastArenaEventName: liveOffer.title,
        lastArenaEventId: liveOffer.id,
        club: {
          ...prev.club,
          fanBase: adjustFans(prev.club.fanBase, liveOffer.fanBonus),
          morale: Math.max(0, Math.min(100, (prev.club.morale ?? 80) + liveOffer.moraleDelta)),
        },
      };
      latestGameStateRef.current = next;
      return next;
    });
    if (bookedOffer) {
      const confirmed = bookedOffer as ArenaNonMatchdayEventOffer;
      setArenaEvent3DPreview(confirmed);
      showToast(
        `${confirmed.title} booked! +${formatMoney(confirmed.revenueK)} non-matchday revenue & +${confirmed.fanBonus.toLocaleString()} fans.`,
        'success'
      );
    }
  };

  const handleViewArenaEvent3D = (eventId: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    if (latest.arenaEventBookedYear !== latest.year) return;
    if (latest.lastArenaEventId && latest.lastArenaEventId !== eventId) return;
    const events = getNonMatchdayArenaEvents({
      stadiumCap: latest.club.stadium || 10000,
      country: latest.club.country || 'GER',
      tier: latest.club.tier || 1,
      isReserve: Boolean(latest.club.isReserve) || isReserveClub(latest.club.name),
      clubName: latest.club.name,
    });
    const offer = events.find((e) => e.id === eventId);
    if (offer && offer.unlocked) {
      setArenaEvent3DPreview(offer);
    }
  };

  const handleTakeBankLoan = (principal: number, years: 10 | 15 | 25) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateBankLoanGuard(latest, principal);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Club already has an active bank facility!', 'error');
      return;
    }
    const latestFin = calculateClubFinancials({ ...latest, isManaged: true });
    const latestHealth = evaluateClubFinancialHealth({
      budget: latest.budget,
      creditLimit: getCreditLimitConst(latest.club.tier, latest.club.country || 'GER'),
      estRevenue: latestFin.estRevenue,
      net: latestFin.net,
      bankLoanPrincipal: latest.bankLoan?.principal || 0,
      seasonsInDebt: latest.seasonsInDebt || 0,
      reputation: latest.reputation,
      isPublic: latest.isPublic,
    });
    const options = getLoanOptions(principal, latestHealth.loanInterestMultiplier);
    const selectedOpt = options.find((o) => o.years === years) || options[1];

    const nextLoanState: GameState = {
      ...latest,
      budget: latest.budget + principal,
      seasonsInDebt: getNextSeasonsInDebtAfterBankLoan(latest.seasonsInDebt || 0),
      bankLoan: {
        principal,
        initialPrincipal: principal,
        annualPayment: selectedOpt.annualPayment,
        totalYears: years,
        yearsLeft: years,
        loanType: (years === 25 ? 'bond' : 'bank') as 'bond' | 'bank',
        interestRate: selectedOpt.annualRatePct,
        totalPaidK: 0,
      },
    };
    latestGameStateRef.current = nextLoanState;
    setGameState(nextLoanState);
    showToast(
      `Bank loan of ${formatMoney(principal)} approved (${latestHealth.rating} rate · ${latestHealth.loanSpreadLabel})! Repayment: ${formatMoney(selectedOpt.annualPayment)}/yr over ${years} years.`,
      'success'
    );
  };

  const handlePayoffBankLoan = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || !latest.bankLoan) return;
    const progress = getLoanProgress(latest.bankLoan);
    const earlyPayoffCost = progress
      ? progress.earlyPayoffCost
      : Math.round(latest.bankLoan.principal * 0.92);
    if (latest.budget < earlyPayoffCost) {
      showToast('Insufficient treasury funds for early debt buyout!', 'error');
      return;
    }
    const nextPayoffState: GameState = {
      ...latest,
      budget: latest.budget - earlyPayoffCost,
      bankLoan: undefined,
      reputation: Math.min(100, (latest.reputation || 50) + 2),
      club: {
        ...latest.club,
        morale: Math.min(100, (latest.club.morale ?? 80) + 5),
      },
    };
    latestGameStateRef.current = nextPayoffState;
    setGameState(nextPayoffState);
    showToast(
      `Bank loan settled early (-${formatMoney(earlyPayoffCost)})! Debt-free reward: +2 Reputation & +5 Morale.`,
      'success'
    );
  };

  const handleLaunchCapitalVenture = (ventureId: CapitalVentureId) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const latestFin = calculateClubFinancials({ ...latest, isManaged: true });
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const health = evaluateClubFinancialHealth({
      budget: latest.budget,
      creditLimit,
      estRevenue: latestFin.estRevenue,
      net: latestFin.net,
      bankLoanPrincipal: latest.bankLoan?.principal || 0,
      seasonsInDebt: latest.seasonsInDebt || 0,
      reputation: latest.reputation,
      isPublic: latest.isPublic,
    });
    const offers = getCapitalVentureOffers({
      budget: latest.budget,
      creditLimit,
      tier: latest.club.tier,
      academyLevel: latest.club.academyLevel,
      reputation: latest.reputation,
      rating: health.rating,
      usedThisSeason: Boolean(latest.capitalVentureUsedThisSeason),
      hasActiveVenture: Boolean(latest.activeCapitalVenture),
    });
    const offer = offers.find((o) => o.id === ventureId);
    if (!offer) return;
    if (offer.lockedReason) {
      showToast(offer.lockedReason, 'warning');
      return;
    }
    if (latest.budget < offer.stakeK) {
      showToast('Insufficient treasury reserves to fund this capital allocation.', 'error');
      return;
    }

    const nextVentureState: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -offer.stakeK),
      capitalVentureUsedThisSeason: true,
      activeCapitalVenture: {
        id: offer.id,
        title: offer.title,
        stakeK: offer.stakeK,
        successChancePct: offer.successChancePct,
        successMultiplier: offer.successMultiplier,
        failRecoveryRatio: offer.failRecoveryRatio,
        repBonusOnSuccess: offer.repBonusOnSuccess,
        fanGrowthPctOnSuccess: offer.fanGrowthPctOnSuccess,
        moralePenaltyOnFail: offer.moralePenaltyOnFail,
      },
    };
    latestGameStateRef.current = nextVentureState;
    setGameState(nextVentureState);
    showToast(
      `Committed ${formatMoney(offer.stakeK)} to ${offer.title} (${offer.successChancePct}% odds · up to +${formatMoney(offer.potentialProfitK)} profit on Decision Day).`,
      'success'
    );
  };

  const handlePrestigePurchase = (type: 'statue' | 'stadium' | 'feeder' | 'immortality') => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluatePrestigeUpgradeGuard(latest, type);
    if (!preGuard.allowed) {
      if (preGuard.reason && !preGuard.reason.startsWith('Already')) {
        showToast(preGuard.reason, 'error');
      }
      return;
    }

    const prestigeCosts = getPrestigeCosts(latest.club.country || 'GER');

    if (type === 'statue') {
      const cost = prestigeCosts.statue;
      const next: GameState = {
        ...latest,
        budget: adjustBudget(latest.budget, -cost),
        immunityShields: (latest.immunityShields || 0) + 1,
        prestigeUpgrades: {
          ...latest.prestigeUpgrades,
          statueBuilt: true,
        },
      };
      latestGameStateRef.current = next;
      setGameState(next);
      showToast(
        lang === 'de'
          ? 'Bronzestatue vor den Toren errichtet! +1 permanenter Schutz-Schild erhalten.'
          : 'Bronze Statue erected outside the gates! Permanently granted +1 Immunity Shield.',
        'success'
      );
    } else if (type === 'stadium') {
      const cost = prestigeCosts.stadium;
      const stadiumFanGain = Math.max(5000, getLeagueScaledFans(latest.club.tier, 5000, latest.club.country || 'GER', latest.club.originalStartLeague || latest.club.tier));
      const currentFanBase = latest.club?.fanBase || 25000;
      const managerTitle = latest.managerName || 'Director';
      const next: GameState = {
        ...latest,
        budget: adjustBudget(latest.budget, -cost),
        clubImpactScore: Math.min(100, (latest.clubImpactScore || 50) + 10),
        club: {
          ...latest.club,
          stadiumName: `${managerTitle} Arena`,
          fanBase: adjustFans(currentFanBase, stadiumFanGain),
        },
        prestigeUpgrades: {
          ...latest.prestigeUpgrades,
          stadiumRenamed: true,
        },
      };
      latestGameStateRef.current = next;
      setGameState(next);
      showToast(
        lang === 'de'
          ? `Stadion nach Direktor benannt (${managerTitle} Arena)! +10 Vertrauen & +${formatNum(stadiumFanGain)} Fans.`
          : `Stadium renamed after manager (${managerTitle} Arena)! Permanently granted +10 Trust & +${formatNum(stadiumFanGain)} Fanbase.`,
        'success'
      );
    } else if (type === 'feeder') {
      const cost = prestigeCosts.feeder;
      const dpCost = 20;
      const next: GameState = {
        ...latest,
        budget: adjustBudget(latest.budget, -cost),
        skillPoints: Math.max(0, (latest.skillPoints || 0) - dpCost),
        prestigeUpgrades: {
          ...latest.prestigeUpgrades,
          feederClubPurchased: true,
        },
      };
      latestGameStateRef.current = next;
      setGameState(next);
      showToast(
        lang === 'de'
          ? 'Tier-5-Farmteam erworben! +1 GES-Bonus permanent auf alle zukünftigen Absolventen.'
          : 'Tier 5 Feeder Club acquired! Permanently guarantees +1 OVR boost to all future youth graduates.',
        'success'
      );
    } else if (type === 'immortality') {
      const cost = prestigeCosts.immortality;
      const dpCost = 100;
      const immortalityFanGain = Math.max(15000, getLeagueScaledFans(latest.club.tier, 15000, latest.club.country || 'GER', latest.club.originalStartLeague || latest.club.tier));
      const currentFanBase = latest.club?.fanBase || 25000;
      const next: GameState = {
        ...latest,
        budget: adjustBudget(latest.budget, -cost),
        skillPoints: Math.max(0, (latest.skillPoints || 0) - dpCost),
        immunityShields: (latest.immunityShields || 0) + 3,
        clubImpactScore: Math.min(100, (latest.clubImpactScore || 50) + 25),
        club: {
          ...latest.club,
          fanBase: adjustFans(currentFanBase, immortalityFanGain),
        },
        prestigeUpgrades: {
          ...latest.prestigeUpgrades,
          managerialImmortality: true,
        },
      };
      latestGameStateRef.current = next;
      setGameState(next);
      showToast(
        lang === 'de'
          ? `Direktoren-Unsterblichkeit erreicht! +3 Schutz-Schilde, +25 Vertrauen, +${formatNum(immortalityFanGain)} Fans.`
          : `Managerial Immortality unlocked! Permanently granted +3 Immunity Shields, +25 Trust & +${formatNum(immortalityFanGain)} Fanbase.`,
        'success'
      );
    }
  };

  const handleMarketingCampaign = (
    cost: number,
    dp: number,
    fanDelta: number,
    repDelta: number,
    moraleDelta: number,
    trustDelta: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info',
    ovrDelta: number = 0,
    campaignId?: string,
    matches?: { opponent: string; ourScore: number; theirScore: number }[]
  ) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const latestCreditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateMarketingCampaignGuard(latest, cost, dp, latestCreditLimit, campaignId);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Campaign unavailable.', 'warning');
      return;
    }

    const currentFanBase = latest.club?.fanBase || 25000;
    const newFanBase = adjustFans(currentFanBase, fanDelta, 100);

    const currentRep = latest.reputation ?? 50;
    const maxTierRep = getMaxReputationForTier(latest.club?.tier || 1);
    const newRep = Math.max(1, Math.min(maxTierRep, currentRep + (repDelta || 0)));

    const currentMorale = latest.club?.morale ?? 100;
    const newMorale = Math.max(0, Math.min(100, currentMorale + (moraleDelta || 0)));

    const currentTrust = latest.clubImpactScore ?? 50;
    const newTrust = Math.max(0, Math.min(100, currentTrust + (trustDelta || 0)));

    const currentOvr = latest.club?.baseOvr ?? 70;
    const newOvr = adjustOvr(currentOvr, ovrDelta || 0);

    const nextGlobalTours = campaignId === 'global_tour'
      ? (latest.globalToursThisSeason || 0) + 1
      : latest.globalToursThisSeason;

    const nextFacilitySpend = campaignId === 'global_tour'
      ? (latest.facilitySpend || 0) + cost
      : latest.facilitySpend;

    const nextTourMatches = campaignId === 'global_tour' && matches
      ? matches
      : latest.latestTourMatches;

    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      skillPoints: Math.max(0, (latest.skillPoints || 0) - dp),
      reputation: newRep,
      clubImpactScore: newTrust,
      maxOvrCap: Math.max(latest.maxOvrCap || 0, newOvr),
      globalToursThisSeason: nextGlobalTours,
      facilitySpend: nextFacilitySpend,
      latestTourMatches: nextTourMatches,
      club: {
        ...latest.club,
        baseOvr: newOvr,
        ovr: newOvr,
        fanBase: newFanBase,
        rep: newRep,
        morale: newMorale,
      },
    };
    latestGameStateRef.current = next;
    setGameState(next);
    showToast(message, type);
  };

  const handleMarketingAction = (
    cost: number,
    dp: number,
    fanDelta: number,
    ovrDelta: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info',
    campaignId?: string,
    matches?: { opponent: string; ourScore: number; theirScore: number }[],
    moraleDelta: number = 0
  ) => {
    handleMarketingCampaign(cost, dp, fanDelta, 0, moraleDelta, 0, message, type, ovrDelta, campaignId, matches);
  };

  const handleExecuteIpo = (
    finalIpoPrice: number,
    capitalRaisedK: number,
    stockPrice?: number,
    trustDelta?: number,
    repDelta?: number,
    moraleDelta?: number,
    toastMessage?: string,
    toastType: 'success' | 'error' | 'info' = 'success'
  ) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateIpoGuard(latest);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Club is already publicly traded.', 'warning');
      setShowIpoModal(false);
      return;
    }

    const newBudget = adjustBudget(latest.budget, capitalRaisedK);
    const postIpoPrice = typeof stockPrice === 'number' ? stockPrice : finalIpoPrice;

    const currentTrust = latest.clubImpactScore ?? 50;
    const newTrust = Math.max(0, Math.min(100, currentTrust + (trustDelta || 0)));

    const currentRep = latest.reputation ?? 50;
    const maxTierRep = getMaxReputationForTier(latest.club?.tier || 1);
    const newRep = Math.max(1, Math.min(maxTierRep, currentRep + (repDelta || 0)));

    const currentMorale = latest.club?.morale ?? 100;
    const newMorale = Math.max(0, Math.min(100, currentMorale + (moraleDelta || 0)));

    const ipoEntry: CapitalHistoryEntry = {
      year: latest.year,
      type: 'ipo',
      label: `IPO Issued (${(INITIAL_IPO_SHARES / 1_000_000).toFixed(0)}M shares)`,
      amountK: capitalRaisedK,
      sharesDelta: INITIAL_IPO_SHARES,
    };
    const nextHistory = [...(Array.isArray(latest.capitalHistory) ? latest.capitalHistory : []), ipoEntry].slice(-24);

    const next: GameState = {
      ...latest,
      budget: newBudget,
      reputation: newRep,
      clubImpactScore: newTrust,
      club: {
        ...latest.club,
        rep: newRep,
        morale: newMorale,
      },
      isPublic: true,
      stockPrice: postIpoPrice,
      ipoPrice: finalIpoPrice,
      ipoCapitalRaisedK: capitalRaisedK,
      ipoYear: latest.year,
      sharesOutstanding: INITIAL_IPO_SHARES,
      sharesBoughtBack: 0,
      buybackSpentTotalK: 0,
      capitalHistory: nextHistory,
      stockHistory: [{ year: latest.year, price: postIpoPrice }],
    };
    latestGameStateRef.current = next;
    setGameState(next);
    setShowIpoModal(false);

    if (toastMessage) {
      showToast(toastMessage, toastType);
    } else {
      const currSym = getCountryCurrency(latest.club?.country);
      showToast(
        lang === 'de'
          ? `Börsengang erfolgreich abgeschlossen! +${formatMoney(capitalRaisedK)} Eigenkapital zugeführt (${currSym}${finalIpoPrice.toFixed(2)}/Aktie).`
          : `Initial Public Offering Executed! +${formatMoney(capitalRaisedK)} in equity capital raised (${currSym}${finalIpoPrice.toFixed(2)}/share).`,
        'success'
      );
    }
  };

  const handleBuybackShares = (mode: ShareBuybackMode) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const liveFin = calculateClubFinancials(latest);
    const evalRes = evaluateShareBuyback({
      mode,
      isPublic: latest.isPublic,
      budgetK: latest.budget,
      stockPrice: latest.stockPrice,
      ipoPrice: latest.ipoPrice,
      sharesOutstanding: latest.sharesOutstanding,
      currentAnnualDividendK: liveFin.shareholderDividend || 0,
    });
    if (!evalRes.allowed) {
      showToast(evalRes.reason || 'Share buyback unavailable.', 'warning');
      return;
    }

    const newBudget = adjustBudget(latest.budget, -evalRes.cashCostK);
    const newSharesBoughtBack = (latest.sharesBoughtBack || 0) + evalRes.sharesToBuy;
    const newBuybackSpentK = (latest.buybackSpentTotalK || 0) + evalRes.cashCostK;
    const capEntry: CapitalHistoryEntry = {
      year: latest.year,
      type: evalRes.goesPrivate ? 'go_private' : 'buyback',
      label: evalRes.goesPrivate
        ? `Take-Private Buyout (${(evalRes.sharesToBuy / 1_000_000).toFixed(1)}M sh.)`
        : `Share Buyback (${(evalRes.sharesToBuy / 1_000_000).toFixed(1)}M sh., +${evalRes.tenderPremiumPct}% prem.)`,
      amountK: -evalRes.cashCostK,
      sharesDelta: -evalRes.sharesToBuy,
    };
    const nextHistory = [...(Array.isArray(latest.capitalHistory) ? latest.capitalHistory : []), capEntry].slice(-24);
    const nextStockHistory = evalRes.goesPrivate
      ? latest.stockHistory
      : [...(Array.isArray(latest.stockHistory) ? latest.stockHistory : []), { year: latest.year, price: evalRes.newStockPrice }].slice(-50);

    const trustBoost = evalRes.goesPrivate ? 10 : mode === '25pct' ? 5 : 2;
    const next: GameState = {
      ...latest,
      budget: newBudget,
      isPublic: !evalRes.goesPrivate,
      stockPrice: evalRes.newStockPrice,
      sharesOutstanding: evalRes.sharesRemaining,
      sharesBoughtBack: newSharesBoughtBack,
      buybackSpentTotalK: newBuybackSpentK,
      clubImpactScore: Math.min(100, (latest.clubImpactScore ?? 50) + trustBoost),
      capitalHistory: nextHistory,
      stockHistory: nextStockHistory,
    };
    latestGameStateRef.current = next;
    setGameState(next);

    const cCode = latest.club.country || 'GER';
    showToast(
      evalRes.goesPrivate
        ? `Club taken private! Spent ${formatMoney(evalRes.cashCostK, cCode)} to retire remaining float. Shareholder dividends ended.`
        : `Bought back ${(evalRes.sharesToBuy / 1_000_000).toFixed(1)}M shares for ${formatMoney(evalRes.cashCostK, cCode)}. Share price +${evalRes.priceLiftPct}%, float now ${evalRes.floatPctAfter}%.`,
      'success'
    );
  };

  const handleUpgradeCampus = (id: CampusUpgradeId) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const cCode = latest.club.country || 'GER';
    const cMult = getCountryMult(cCode);
    const evalRes = evaluateCampusUpgradePurchase({
      id,
      campusUpgrades: latest.campusUpgrades,
      budgetK: latest.budget,
      clubTier: latest.club.tier,
      countryMult: cMult,
    });
    if (!evalRes.allowed || !evalRes.nextLevel || !evalRes.tierSpec) {
      showToast(evalRes.reason || 'Campus upgrade unavailable.', 'warning');
      return;
    }

    const normalized = normalizeCampusUpgrades(latest.campusUpgrades);
    const nextCampusUpgrades = {
      ...normalized,
      [id]: evalRes.nextLevel,
    };
    const capEntry: CapitalHistoryEntry = {
      year: latest.year,
      type: 'campus_upgrade',
      label: `${evalRes.spec.name} L${evalRes.nextLevel}`,
      amountK: -evalRes.costK,
    };
    const nextHistory = [...(Array.isArray(latest.capitalHistory) ? latest.capitalHistory : []), capEntry].slice(-24);
    const nextRepFloorBonus = id === 'heritagePlaza' ? (evalRes.nextLevel === 2 ? 4 : 2) : id === 'greenSolarCampus' ? 2 : 1;
    const maxTierRep = getMaxReputationForTier(latest.club?.tier || 1);

    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -evalRes.costK),
      reputation: Math.min(maxTierRep, (latest.reputation || 50) + nextRepFloorBonus),
      clubImpactScore: Math.min(100, (latest.clubImpactScore ?? 50) + 4),
      campusUpgrades: nextCampusUpgrades,
      capitalHistory: nextHistory,
    };
    latestGameStateRef.current = next;
    setGameState(next);

    showToast(
      `Built ${evalRes.tierSpec.title} (L${evalRes.nextLevel}) for ${formatMoney(evalRes.costK, cCode)}! ${evalRes.tierSpec.effectTag}.`,
      'success'
    );
  };

  return {
    handleSignMultiYearSponsor,
    handleHireCSuite,
    handleBookArenaEvent,
    handleViewArenaEvent3D,
    handleTakeBankLoan,
    handlePayoffBankLoan,
    handleLaunchCapitalVenture,
    handlePrestigePurchase,
    handleMarketingCampaign,
    handleMarketingAction,
    handleExecuteIpo,
    handleBuybackShares,
    handleUpgradeCampus,
  };
}
