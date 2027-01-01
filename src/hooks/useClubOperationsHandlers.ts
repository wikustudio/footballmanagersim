import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  Club,
  FacilityInvestmentLevel,
  GameState,
  Language,
  TacticalPressing,
  TacticalTempo,
} from '../types';
import {
  calculateClubFinancials,
  formatMoney,
  getCreditLimit as getCreditLimitConst,
  getLeagueScaledFans,
  getLeagueScaledVal,
  isReserveClub,
} from '../data/gameConstants';
import {
  evaluateFacilityDowngradeGuard,
  evaluateFacilityUpgradeGuard,
  evaluateSponsorPitchGuard,
  evaluateWinterCampGuard,
} from '../engine/actionGuards';
import { calculateSponsorDealOffers } from '../engine/commercialEngine';
import { applyFacilityUpgradeToBoardVision } from '../engine/boardVisionEngine';
import { recordOvrHistoryEntry } from '../engine/ovrAndYouthHelpers';
import {
  calculateProbabilisticSeason,
  type ManagerialDilemma,
} from '../engine/seasonSimEngine';
import { estimateDebtPointDeduction } from '../engine/standingsEngine';
import { getGlobalTourOpponents } from '../engine/realismAndFlowRules';
import type { GlobalTourSummaryData } from '../components/GlobalTourModal';
import type { InlineSimState } from '../components/WorkspaceTabs';
import { trackEvent } from '../analytics';

export interface UseClubOperationsHandlersDeps {
  gameState: GameState | null;
  clubsDb: Club[];
  latestGameStateRef: MutableRefObject<GameState | null>;
  isProcessingAction: MutableRefObject<boolean>;
  simOverlayCompleteResolveRef: MutableRefObject<(() => void) | null>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setClubsDb: Dispatch<SetStateAction<Club[]>>;
  setInlineSim: Dispatch<SetStateAction<InlineSimState>>;
  setShowMidSeasonDilemmaModal: Dispatch<SetStateAction<boolean>>;
  setShowWinterCampModal: Dispatch<SetStateAction<boolean>>;
  setShowAcademyModal: Dispatch<SetStateAction<boolean>>;
  setShowMedicalModal: Dispatch<SetStateAction<boolean>>;
  setShowTeamBondingModal: Dispatch<SetStateAction<boolean>>;
  setGlobalTourSummary: Dispatch<SetStateAction<GlobalTourSummaryData | null>>;
  isModActive: boolean;
  lang: Language | string;
  getActionCosts: () => { academy?: number; medical?: number; bonding?: number; [k: string]: number | undefined };
  canAffordWithCreditLimit: (cost: number) => boolean;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  adjustFans: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useClubOperationsHandlers({
  gameState,
  clubsDb,
  latestGameStateRef,
  isProcessingAction,
  simOverlayCompleteResolveRef,
  setGameState,
  setClubsDb,
  setInlineSim,
  setShowMidSeasonDilemmaModal,
  setShowWinterCampModal,
  setShowAcademyModal,
  setShowMedicalModal,
  setShowTeamBondingModal,
  setGlobalTourSummary,
  isModActive,
  lang,
  getActionCosts,
  canAffordWithCreditLimit,
  adjustBudget,
  adjustOvr,
  adjustFans,
  showToast,
}: UseClubOperationsHandlersDeps) {
  // --- PILLAR 3: GRASSROOTS TV CUP JACKPOT ("DAVID VS. GOLIATH" DRAW, TIERS 3–11) ---
  const handleClaimTvCupJackpot = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || !latest.tvCupJackpotAvailable || latest.tvCupJackpotClaimed || isReserveClub(latest.club.name)) return;
    const giantName = latest.tvCupJackpotOpponent || 'Top-Flight Giant';
    setGameState((prev) => {
      if (!prev || prev.tvCupJackpotClaimed) return prev;
      const nextMorale = Math.min(100, (prev.club.morale ?? 80) + 5);
      const nextJackpotState = {
        ...prev,
        budget: adjustBudget(prev.budget, 350),
        sponsorIncome: (prev.sponsorIncome || 0) + 350,
        tvCupJackpotClaimed: true,
        club: {
          ...prev.club,
          morale: nextMorale,
        },
      };
      latestGameStateRef.current = nextJackpotState;
      return nextJackpotState;
    });
    showToast(
      lang === 'de'
        ? `📺 TV-POKAL-JACKPOT! Live-Übertragung gegen ${giantName} bringt +${formatMoney(350)} und +5 Moral!`
        : `📺 TV CUP JACKPOT! Live broadcast tie vs. ${giantName} injects +${formatMoney(350)} and +5 Morale!`,
      'success'
    );
  };

  // --- PILLAR 4: MID-SEASON MANAGERIAL DILEMMA RESOLUTION ---
  const handleResolveMidSeasonDilemma = (choice: 'A' | 'B', dilemma: ManagerialDilemma) => {
    const opt = choice === 'A' ? dilemma?.optionA : dilemma?.optionB;
    setShowMidSeasonDilemmaModal(false);

    const safeOvrDelta = Number.isFinite(opt?.ovrDelta) ? opt.ovrDelta : 0;
    const safeMoraleDelta = Number.isFinite(opt?.moraleDelta) ? opt.moraleDelta : 0;
    const safeBudgetDeltaK = Number.isFinite(opt?.budgetDeltaK) ? opt.budgetDeltaK : 0;
    const safeLabelEn = opt?.labelEn || 'Standard Preparation';
    const safeLabelDe = opt?.labelDe || 'Standard-Vorbereitung';
    const safeBadgeEn = opt?.badgeEn || 'RESOLVED';
    const safeBadgeDe = opt?.badgeDe || 'ENTSCHIEDEN';

    const prev = latestGameStateRef.current || gameState;
    if (prev) {
      const newOvr = adjustOvr(prev.club.baseOvr, safeOvrDelta);
      const newMorale = Math.max(0, Math.min(100, (prev.club.morale ?? 80) + safeMoraleDelta));
      const newBudget = adjustBudget(prev.budget, safeBudgetDeltaK);
      const updatedState: GameState = {
        ...prev,
        budget: newBudget,
        maxOvrCap: Math.max(prev.maxOvrCap || 0, newOvr),
        ovrHistory: recordOvrHistoryEntry(
          prev.ovrHistory,
          prev.year,
          newOvr - prev.club.baseOvr,
          `Mid-Season Dilemma: ${safeLabelEn}`
        ),
        club: {
          ...prev.club,
          baseOvr: newOvr,
          ovr: newOvr,
          morale: newMorale,
        },
      };

      const estDilemmaFin = calculateClubFinancials({ ...updatedState, isManaged: true });
      const recalculatedPending = calculateProbabilisticSeason(
        updatedState,
        clubsDb,
        isModActive,
        {
          lockFirstHalfFrom: prev.pendingSeasonState || undefined,
          dilemmaChoice: choice,
          predictedPointsDeducted: estimateDebtPointDeduction(
            adjustBudget(updatedState.budget, estDilemmaFin.net),
            updatedState.seasonsInDebt || 0,
            estDilemmaFin.net,
            updatedState.club.tier || 1,
            updatedState.club.country || 'GER'
          ),
        }
      );
      updatedState.pendingSeasonState = recalculatedPending;
      latestGameStateRef.current = updatedState;
      setGameState(updatedState);
      setInlineSim((prevSim) => ({
        ...prevSim,
        schedule:
          recalculatedPending.matchdaySchedule ||
          recalculatedPending.schedule ||
          prevSim.schedule,
      }));
    }

    showToast(
      lang === 'de'
        ? `Entscheidung getroffen: ${safeLabelDe} (${safeBadgeDe})`
        : `Decision executed: ${safeLabelEn} (${safeBadgeEn})`,
      safeOvrDelta >= 0 && safeMoraleDelta >= 0 ? 'success' : 'info'
    );

    if (simOverlayCompleteResolveRef.current) {
      const res = simOverlayCompleteResolveRef.current;
      simOverlayCompleteResolveRef.current = null;
      res();
    }
  };

  const handleUpdateScoutingDial = (dialPct: number) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    const safeDial = Number.isFinite(dialPct) ? Math.max(0, Math.min(50, Math.round(dialPct))) : 0;
    const next: GameState = {
      ...latest,
      academyScoutingDial: safeDial,
    };
    latestGameStateRef.current = next;
    setGameState(next);
    showToast(
      lang === 'de'
        ? `Scouting- & Ernährungs-Dial auf +${safeDial}% gesetzt.`
        : `Academy scouting & nutrition dial set to +${safeDial}%.`,
      'info'
    );
  };

  const handleUpdateTacticalDials = (tempo: TacticalTempo, pressing: TacticalPressing) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    const next: GameState = {
      ...latest,
      tacticalTempo: tempo,
      tacticalPressing: pressing,
    };
    latestGameStateRef.current = next;
    setGameState(next);
  };

  const handleUpdateFacilityInvestment = (type: 'academy' | 'medical', level: FacilityInvestmentLevel) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver) return;
    const next: GameState = {
      ...latest,
      ...(type === 'academy'
        ? { academyInvestment: level }
        : { medicalInvestment: level }),
    };
    latestGameStateRef.current = next;
    setGameState(next);
    const deptLabel = type === 'academy' ? 'Youth Academy' : 'Medical Department';
    const invLabel = level === 'ambitious' ? 'Ambitious' : level === 'lean' ? 'Lean' : 'Standard';
    showToast(`${deptLabel} operating budget set to ${invLabel}.`, 'info');
  };

  const handleSponsorSelect = (type: 0 | 1 | 2) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateSponsorPitchGuard(latest, type);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Sponsor pitch unavailable.', 'warning');
      return;
    }

    const offers = calculateSponsorDealOffers(latest);
    const standardVal = offers.standardVal;
    const megaVal = offers.megaVal;
    const perfTotalVal = offers.perfTotalVal;
    const perfUpfront = offers.perfUpfrontVal;
    const perfCompletionBonus = offers.perfCompletionBonusVal;

    let isSuccess = true;
    if (type === 1) {
      isSuccess = Math.random() < offers.megaChance;
    }

    const updatedSponsorState: GameState = { ...latest, club: { ...latest.club } };
    updatedSponsorState.sponsorsPitchedThisSeason = (updatedSponsorState.sponsorsPitchedThisSeason || 0) + 1;

    if (type === 0) {
      updatedSponsorState.budget = adjustBudget(updatedSponsorState.budget, standardVal);
      updatedSponsorState.sponsorIncome = (updatedSponsorState.sponsorIncome || 0) + standardVal;
    } else if (type === 2) {
      updatedSponsorState.budget = adjustBudget(updatedSponsorState.budget, perfUpfront);
      updatedSponsorState.sponsorIncome = (updatedSponsorState.sponsorIncome || 0) + perfUpfront;
      updatedSponsorState.performanceSponsorSignedThisSeason = true;
      updatedSponsorState.activePerformanceSponsor = true;
      updatedSponsorState.activePerformanceSponsorTarget = {
        type: 'top4_finish',
        bonus: perfCompletionBonus,
        targetValue: 4,
        descEn: 'Finish Top 4 in the league table',
        descDe: 'Finish Top 4 in the league table',
      };
    } else if (type === 1) {
      if (isSuccess) {
        updatedSponsorState.budget = adjustBudget(updatedSponsorState.budget, megaVal);
        updatedSponsorState.sponsorIncome = (updatedSponsorState.sponsorIncome || 0) + megaVal;
        updatedSponsorState.failedMegaDeals = 0;
      } else {
        updatedSponsorState.failedMegaDeals = (updatedSponsorState.failedMegaDeals || 0) + 1;
        updatedSponsorState.skillPoints = (updatedSponsorState.skillPoints || 0) + 1;
      }
    }
    latestGameStateRef.current = updatedSponsorState;
    setGameState(updatedSponsorState);

    if (type === 0) {
      showToast(lang === 'de' ? `Sponsor gewonnen! +${formatMoney(standardVal)}` : `Sponsor secured! +${formatMoney(standardVal)}`, 'success');
    } else if (type === 2) {
      showToast(
        `Performance deal signed! +${formatMoney(perfUpfront)} upfront (+${formatMoney(perfCompletionBonus)} on Top-4 finish, total ${formatMoney(perfTotalVal)}).`,
        'success'
      );
    } else if (type === 1) {
      if (isSuccess) {
        showToast(lang === 'de' ? `Mega-Deal gewonnen! +${formatMoney(megaVal)}` : `Mega-Deal secured! +${formatMoney(megaVal)}`, 'success');
      } else {
        showToast(
          lang === 'de'
            ? `Pitch gescheitert! Der Sponsor brach ab, aber dein Stab lernte wertvolle Verhandlungstaktiken (+1 Management-Punkt).`
            : `Pitch Failed! The sponsor walked away, but your staff learned valuable negotiation tactics (+1 Management Point).`,
          'warning'
        );
      }
    }
  };

  const handleGlobalTour = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    if ((latest.globalToursThisSeason || 0) >= 1) return;

    const cost = getLeagueScaledVal(latest.club.tier, 1500, latest.club.country);
    if (!canAffordWithCreditLimit(cost)) return;

    const isFlop = Math.random() < 0.25;
    const opponents = getGlobalTourOpponents({
      clubName: latest.club.name,
      clubCountry: latest.club.country,
      isModActive,
      count: 3,
    });
    const matches = opponents.map(opp => {
      const ourScore = isFlop ? Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3) + 1;
      const theirScore = isFlop ? Math.floor(Math.random() * 3) + 1 : Math.floor(Math.random() * 2);
      return { opponent: opp, ourScore, theirScore };
    });

    const totalFans = isFlop
      ? getLeagueScaledFans(latest.club.tier, 2500, latest.club.country, latest.club.originalStartLeague)
      : getLeagueScaledFans(latest.club.tier, 15000, latest.club.country, latest.club.originalStartLeague);
    const moraleChange = isFlop ? -15 : 30;
    const ovrChange = isFlop ? -2 : 1;

    const summaryData: GlobalTourSummaryData = {
      matches,
      fansGained: totalFans,
      moraleChange,
      ovrChange,
      cost,
      clubName: latest.club.name,
    };

    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.budget = adjustBudget(updated.budget, -cost);
    updated.facilitySpend = (updated.facilitySpend || 0) + cost;
    updated.globalToursThisSeason = (updated.globalToursThisSeason || 0) + 1;
    updated.club.morale = isFlop
      ? Math.max(0, (updated.club.morale ?? 100) + moraleChange)
      : Math.min(100, (updated.club.morale ?? 100) + moraleChange);
    const preTourOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrChange);
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    if (updated.club.baseOvr !== preTourOvr) {
      updated.ovrHistory = recordOvrHistoryEntry(
        updated.ovrHistory,
        updated.year,
        updated.club.baseOvr - preTourOvr,
        isFlop ? 'Pre-Season Tour Fatigue' : 'Pre-Season Tour Surge'
      );
    }
    updated.club.fanBase = adjustFans(updated.club.fanBase, totalFans);
    latestGameStateRef.current = updated;
    setGameState(updated);

    setGlobalTourSummary(summaryData);
  };

  const handleSelectWinterCamp = (type: 'local' | 'spain' | 'dubai', cost: number) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const latestCreditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateWinterCampGuard(latest, cost, latestCreditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Winter training camp unavailable.', 'warning');
      setShowWinterCampModal(false);
      return;
    }

    setShowWinterCampModal(false);
    const updated: GameState = { ...latest, club: { ...latest.club } };
    const preCampOvr = updated.club.baseOvr;
    updated.budget = adjustBudget(updated.budget, -cost);
    updated.winterCampDone = true;

    let completedToast = 'Winter training camp completed.';
    if (type === 'local') {
      const currentMorale = updated.club.morale ?? 100;
      updated.club.morale = Math.min(100, currentMorale + 6);
      let gotOvr = false;
      if (currentMorale >= 80 && Math.random() < 0.35) {
        updated.club.baseOvr = adjustOvr(updated.club.baseOvr, 1);
        gotOvr = true;
      }
      completedToast = gotOvr
        ? 'Domestic Tactical Lab completed (+6 Morale, +1 OVR)!'
        : 'Domestic Tactical Lab completed (+6 Morale).';
    } else if (type === 'spain') {
      updated.club.morale = Math.min(100, (updated.club.morale ?? 100) + 12);
      let gotSquadOvr = false;
      if (Math.random() < 0.45) {
        updated.club.baseOvr = adjustOvr(updated.club.baseOvr, 1);
        gotSquadOvr = true;
      }
      let gotYouthOvr = false;
      if (updated.youthPipeline && updated.youthPipeline.length > 0 && Math.random() < 0.50) {
        const sorted = [...updated.youthPipeline].sort((a, b) => b.boost - a.boost);
        if (sorted[0]) {
          const target = sorted[0];
          const updatedYouth = {
            ...target,
            boost: Math.min(10, (target.boost || 1) + 1),
            currentOvr: ((target as any).currentOvr !== undefined ? (target as any).currentOvr + 1 : undefined)
          };
          updated.youthPipeline = updated.youthPipeline.map(p =>
            p === target || (target.id && p.id === target.id) || (target.name && p.name === target.name)
              ? updatedYouth
              : p
          );
          gotYouthOvr = true;
        }
      }
      const parts: string[] = ['+12 Morale'];
      if (gotSquadOvr) parts.push('+1 Squad OVR');
      if (gotYouthOvr) parts.push('+1 Youth Prospect OVR');
      completedToast = `Warm-Weather Camp Marbella completed (${parts.join(', ')})!`;
    } else if (type === 'dubai') {
      updated.club.morale = Math.min(100, (updated.club.morale ?? 100) + 20);
      updated.reputation = Math.min(100, (updated.reputation || 0) + 2);
      const fanGain = getLeagueScaledFans(updated.club.tier, 2500, updated.club.country || 'GER', updated.club.originalStartLeague || updated.club.tier);
      updated.club.fanBase = adjustFans(updated.club.fanBase, fanGain);
      let gotOvr = false;
      if (Math.random() < 0.65) {
        updated.club.baseOvr = adjustOvr(updated.club.baseOvr, 1);
        gotOvr = true;
      }
      completedToast = gotOvr
        ? `Elite Commercial Tour completed (+20 Morale, +2 Rep, +1 OVR, +${fanGain.toLocaleString('en-US')} Fans)!`
        : `Elite Commercial Tour completed (+20 Morale, +2 Rep, +${fanGain.toLocaleString('en-US')} Fans).`;
    }
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    if (updated.club.baseOvr !== preCampOvr) {
      updated.ovrHistory = recordOvrHistoryEntry(
        updated.ovrHistory,
        updated.year,
        updated.club.baseOvr - preCampOvr,
        type === 'local' ? 'Winter Camp: Tactical Lab' : type === 'spain' ? 'Winter Camp: Marbella' : 'Winter Camp: Commercial Tour'
      );
    }
    latestGameStateRef.current = updated;
    setGameState(updated);
    showToast(completedToast, 'success');
  };

  const handleUpgradeAcademy = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const cost = getActionCosts().academy || 0;
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateFacilityUpgradeGuard(latest, 'academy', cost, creditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Academy upgrade unavailable!', 'warning');
      return;
    }

    const upgradedLevel = (latest.club.academyLevel || 1) + 1;
    const targetClubId = latest.club.id;
    const nextVision = latest.boardVision
      ? applyFacilityUpgradeToBoardVision(latest.boardVision, 'academy', upgradedLevel)
      : undefined;
    const nextAcadState: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      academyUpgradedThisSeason: (latest.academyUpgradedThisSeason || 0) + 1,
      facilitiesUpgradedThisSeason: (latest.facilitiesUpgradedThisSeason || 0) + 1,
      facilitySpend: (latest.facilitySpend || 0) + cost,
      boardVision: nextVision || latest.boardVision,
      club: { ...latest.club, academyLevel: upgradedLevel },
    };
    latestGameStateRef.current = nextAcadState;
    setGameState(nextAcadState);
    setClubsDb(prevDb => prevDb.map(c => c.id === targetClubId ? { ...c, academyLevel: upgradedLevel } : c));
    setShowAcademyModal(false);
    trackEvent('facility_upgraded', {
      facility: 'academy',
      new_level: upgradedLevel,
      cost,
      tier: latest.club.tier,
      country: latest.club.country,
    });
    showToast(lang === 'de' ? `Akademie auf Stufe ${upgradedLevel} ausgebaut!` : `Academy upgraded to Level ${upgradedLevel}!`, 'success');
  };

  const handleDowngradeAcademy = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateFacilityDowngradeGuard(latest, 'academy');
    if (!preGuard.allowed) {
      if ((latest.academyUpgradedThisSeason || 0) > 0) {
        showToast(preGuard.reason || 'A facility cannot be scaled back in the same season it was upgraded!', 'warning');
      }
      return;
    }

    const refund = Math.floor((getActionCosts().academy || 0) * 0.25);
    const nextLevel = (latest.club.academyLevel || 1) - 1;
    const targetClubId = latest.club.id;
    let nextVision = latest.boardVision;
    if (nextVision && Array.isArray(nextVision.objectives)) {
      nextVision = {
        ...nextVision,
        objectives: nextVision.objectives.map(o => {
          if (o.id === 'obj_academy_lvl') {
            return { ...o, currentValue: nextLevel, isCompleted: nextLevel >= o.targetValue };
          }
          return o;
        })
      };
    }
    const currKey = String(latest.club.id || latest.club.name);
    const nextManagedAcad = latest.managedClubFacilities?.[currKey]
      ? {
          ...latest.managedClubFacilities,
          [currKey]: {
            ...latest.managedClubFacilities[currKey],
            academyLevel: nextLevel,
          },
        }
      : latest.managedClubFacilities;
    const nextAcadDownState: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, refund),
      boardVision: nextVision,
      managedClubFacilities: nextManagedAcad,
      club: { ...latest.club, academyLevel: nextLevel },
    };
    latestGameStateRef.current = nextAcadDownState;
    setGameState(nextAcadDownState);
    setClubsDb(prevDb => prevDb.map(c => c.id === targetClubId ? { ...c, academyLevel: nextLevel } : c));
    setShowAcademyModal(false);
    showToast(lang === 'de' ? 'Akademie verkleinert. Unterhaltskosten reduziert.' : 'Academy scaled back. Upkeep reduced.', 'success');
  };

  const handleDowngradeMedical = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateFacilityDowngradeGuard(latest, 'medical');
    if (!preGuard.allowed) {
      if ((latest.medicalUpgradedThisSeason || 0) > 0) {
        showToast(preGuard.reason || 'A facility cannot be scaled back in the same season it was upgraded!', 'warning');
      }
      return;
    }

    const refund = Math.floor((getActionCosts().medical || 0) * 0.25);
    const nextLevel = (latest.club.medicalLevel || 1) - 1;
    const targetClubId = latest.club.id;
    const currKey = String(latest.club.id || latest.club.name);
    const nextManagedMed = latest.managedClubFacilities?.[currKey]
      ? {
          ...latest.managedClubFacilities,
          [currKey]: {
            ...latest.managedClubFacilities[currKey],
            medicalLevel: nextLevel,
          },
        }
      : latest.managedClubFacilities;
    const nextMedDownState: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, refund),
      managedClubFacilities: nextManagedMed,
      club: { ...latest.club, medicalLevel: nextLevel },
    };
    latestGameStateRef.current = nextMedDownState;
    setGameState(nextMedDownState);
    setClubsDb(prevDb => prevDb.map(c => c.id === targetClubId ? { ...c, medicalLevel: nextLevel } : c));
    setShowMedicalModal(false);
    showToast(lang === 'de' ? 'Medizinische Abteilung verkleinert. Unterhaltskosten reduziert.' : 'Medical facility scaled back. Upkeep reduced.', 'success');
  };

  const handleUpgradeMedical = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const cost = getActionCosts().medical || 0;
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateFacilityUpgradeGuard(latest, 'medical', cost, creditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Medical facility upgrade unavailable!', 'warning');
      return;
    }

    const upgradedLevel = (latest.club.medicalLevel || 1) + 1;
    const targetClubId = latest.club.id;
    const nextVision = latest.boardVision
      ? applyFacilityUpgradeToBoardVision(latest.boardVision, 'medical')
      : undefined;
    const nextMedState: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      medicalUpgradedThisSeason: (latest.medicalUpgradedThisSeason || 0) + 1,
      facilitiesUpgradedThisSeason: (latest.facilitiesUpgradedThisSeason || 0) + 1,
      facilitySpend: (latest.facilitySpend || 0) + cost,
      boardVision: nextVision || latest.boardVision,
      club: { ...latest.club, medicalLevel: upgradedLevel },
    };
    latestGameStateRef.current = nextMedState;
    setGameState(nextMedState);
    setClubsDb(prevDb => prevDb.map(c => c.id === targetClubId ? { ...c, medicalLevel: upgradedLevel } : c));
    setShowMedicalModal(false);
    trackEvent('facility_upgraded', {
      facility: 'medical',
      new_level: upgradedLevel,
      cost,
      tier: latest.club.tier,
      country: latest.club.country,
    });
    showToast(lang === 'de' ? `Med. Abteilung auf Stufe ${upgradedLevel} ausgebaut!` : `Medical Facility upgraded to Level ${upgradedLevel}!`, 'success');
  };

  const handleTeamBonding = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    if (latest.teamBondingThisSeason) {
      showToast(
        lang === 'de'
          ? 'Teambuilding wurde diese Saison bereits veranstaltet! (Nur 1x pro Saison möglich)'
          : 'Team bonding already held this season! (Available once per season)',
        'warning'
      );
      setShowTeamBondingModal(false);
      return;
    }
    const cost = getActionCosts().bonding || 0;

    if (canAffordWithCreditLimit(cost)) {
      const roll = Math.random();
      let boostAmt = 0;
      let outcomeType: 'fail' | 'small' | 'medium' | 'jackpot' = 'fail';

      if (roll < 0.15) {
        boostAmt = 0;
        outcomeType = 'fail';
      } else if (roll < 0.40) {
        boostAmt = Math.floor(Math.random() * 6) + 5;
        outcomeType = 'small';
      } else if (roll < 0.75) {
        boostAmt = Math.floor(Math.random() * 11) + 15;
        outcomeType = 'medium';
      } else {
        boostAmt = Math.floor(Math.random() * 11) + 30;
        outcomeType = 'jackpot';
      }

      if (latest.budget - cost < -getCreditLimitConst(latest.club.tier, latest.club.country || 'GER')) {
        showToast('Insufficient credit limit for team bonding!', 'warning');
        return;
      }
      const nextBondingState: GameState = {
        ...latest,
        budget: adjustBudget(latest.budget, -cost),
        facilitySpend: (latest.facilitySpend || 0) + cost,
        teamBondingThisSeason: true,
        club: { ...latest.club, morale: Math.min(100, (latest.club.morale ?? 100) + boostAmt) },
      };
      latestGameStateRef.current = nextBondingState;
      setGameState(nextBondingState);

      let toastText = '';
      if (outcomeType === 'fail') {
        toastText = lang === 'de'
          ? 'Teambuilding verpufft! Die Aktion zeigte keine Wirkung auf die Kabine (0% Moral-Zuwachs).'
          : 'Gamble failed! The retreat fell flat — factions clashed and it did not work (0% Morale improvement).';
      } else if (outcomeType === 'small') {
        toastText = lang === 'de'
          ? `Verhaltener Abend. Ein paar ruhige Gespräche brachten einen kleinen Schub (+${boostAmt}% Moral).`
          : `Modest retreat. A quiet outing brought a small spark (+${boostAmt}% Morale).`;
      } else if (outcomeType === 'medium') {
        toastText = lang === 'de'
          ? `Guter Teamgeist! Gelungene Aussprache und gestärkter Zusammenhalt (+${boostAmt}% Moral).`
          : `Solid bonding! The squad cleared the air and connected well (+${boostAmt}% Morale).`;
      } else {
        toastText = lang === 'de'
          ? `Jackpot! Elektrisierende Kabinen-Atmosphäre und unzerbrechlicher Teamgeist (+${boostAmt}% Moral)!`
          : `Jackpot! Electric atmosphere, locker-room unity, and unbreakable spirit (+${boostAmt}% Morale)!`;
      }

      showToast(toastText, outcomeType === 'fail' ? 'warning' : 'success');
      setShowTeamBondingModal(false);
    }
  };

  return {
    handleClaimTvCupJackpot,
    handleResolveMidSeasonDilemma,
    handleUpdateScoutingDial,
    handleUpdateTacticalDials,
    handleUpdateFacilityInvestment,
    handleSponsorSelect,
    handleGlobalTour,
    handleSelectWinterCamp,
    handleUpgradeAcademy,
    handleDowngradeAcademy,
    handleDowngradeMedical,
    handleUpgradeMedical,
    handleTeamBonding,
  };
}
