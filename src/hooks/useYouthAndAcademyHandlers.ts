import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { GameState, Language, YouthProspect } from '../types';
import {
  formatMoney,
  getAcademyCallUpCap,
  getAcademyScoutCap,
  getLeagueScaledVal,
  rand,
  sanitizePlayerName,
} from '../data/gameConstants';
import {
  calculateTrainingCompensationK,
  evaluateSeniorSquadIntegration,
  getIncubatorCapacity,
  promoteProspectToSenior,
} from '../engine/incubatorEngine';
import {
  resolveAcademyOperations,
  resolveAnnualYouthIntakeCycle,
} from '../engine/facilitiesOperationsEngine';
import { recordSeasonAcademySpend } from '../engine/subLedgerEngine';
import { applyYouthGraduationToBoardVision } from '../engine/boardVisionEngine';
import { shiftSquadAge } from '../engine/macroRealismEngine';
import {
  evaluateYouthChampionshipEntry,
  recordOvrHistoryEntry,
} from '../engine/ovrAndYouthHelpers';
import { evaluateYouthVictoryClaimGuard } from '../engine/actionGuards';
import { applyLeagueCeilingToOvrGain, getDeepTierActionOvrCap } from '../engine/globalLeaguePower';
import {
  getVeteranRingerEconomics,
  pickVeteranRinger,
} from '../engine/seasonSimEngine';
import type {
  PlayerRevealPayload,
  TransferDealSummary,
} from './useTransferHandlers';
import { trackEvent } from '../analytics';

export interface UseYouthAndAcademyHandlersDeps {
  gameState: GameState | null;
  latestGameStateRef: MutableRefObject<GameState | null>;
  returnToYouthModalRef: MutableRefObject<boolean>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setLastTransferDeal: Dispatch<SetStateAction<TransferDealSummary | null>>;
  setPlayerRevealData: Dispatch<SetStateAction<PlayerRevealPayload | null>>;
  setShowYouthModal: Dispatch<SetStateAction<boolean>>;
  setShowYouthChampionshipModal: Dispatch<SetStateAction<boolean>>;
  showTransferModal: boolean;
  showYouthModal: boolean;
  isModActive: boolean;
  lang: Language | string;
  getActionCosts: () => { youth: number; [k: string]: number };
  canAffordWithCreditLimit: (cost: number) => boolean;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useYouthAndAcademyHandlers({
  gameState,
  latestGameStateRef,
  returnToYouthModalRef,
  setGameState,
  setLastTransferDeal,
  setPlayerRevealData,
  setShowYouthModal,
  setShowYouthChampionshipModal,
  showTransferModal,
  showYouthModal,
  isModActive,
  lang,
  getActionCosts,
  canAffordWithCreditLimit,
  adjustBudget,
  adjustOvr,
  showToast,
}: UseYouthAndAcademyHandlersDeps) {
  const handleGraduateYouth = (
    id: string,
    action: 'promote' | 'loan' | 'compensation',
    options?: { suppressReveal?: boolean }
  ) => {
    if (!gameState) return;
    const rawProspect = (gameState.youthPipeline || []).find((y) => y.id === id);
    if (!rawProspect) return;
    const prospect = { ...rawProspect, name: sanitizePlayerName(rawProspect.name) };

    if (action === 'promote') {
      if (prospect.status === 'loaned') {
        showToast(lang === 'de' ? 'Dieses Talent ist aktuell an einen Partnerverein verliehen!' : 'This prospect is currently out on farm loan!', 'warning');
        return;
      }
      if ((gameState.club.squadSize || 24) >= 50) {
        showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
        return;
      }
      const callUpCap = getAcademyCallUpCap(gameState.club.academyLevel || 1);
      const usedCallUps = gameState.academyCallUpsThisSeason || 0;
      if (usedCallUps >= callUpCap) {
        showToast(
          lang === 'de'
            ? `Akademie-Limit erreicht (${usedCallUps}/${callUpCap} Berufungen diese Saison). Baue die Akademie aus für höhere Kapazität!`
            : `Academy call-up cap reached (${usedCallUps}/${callUpCap} promotions this season). Upgrade your Youth Academy for higher capacity!`,
          'warning'
        );
        return;
      }

      let { newOvr, netGain, integrationCost } = promoteProspectToSenior(
        prospect,
        gameState.club.baseOvr,
        gameState.club.academyLevel || 1,
        Boolean(gameState.prestigeUpgrades?.feederClubPurchased)
      );

      if (gameState.currentCoach) {
        const cStr = gameState.currentCoach.strength;
        const cWeak = gameState.currentCoach.weakness;
        const cArch = (gameState.currentCoach as any).archetype;

        // The Youth Bottleneck: Disciplinarians & Apathetic coaches halve youth impact
        if (cWeak === 'Youth Apathy' || cArch === 'iron_disciplinarian' || cArch === 'pragmatic_grinder') {
          netGain = Math.max(1, Math.floor(netGain / 2));
          integrationCost += 2; // Harder to integrate into a veteran squad
        }
        // The Youth Maximizer: Visionaries squeeze every drop of potential out of kids
        else if (cStr === 'Youth Whisperer' || cStr === 'Youth Focus' || cArch === 'youth_visionary') {
          netGain += 1;
          integrationCost = Math.max(0, integrationCost - 1);
        }
      }

      const integrationResult = evaluateSeniorSquadIntegration(
        prospect,
        gameState.club.baseOvr,
        netGain,
        {
          coachStrength: gameState.currentCoach?.strength,
          coachWeakness: gameState.currentCoach?.weakness,
          coachArchetype: (gameState.currentCoach as any)?.archetype,
          hasTalentscout: (gameState.managerSkills || []).includes('talentscout'),
          clubTier: gameState.club.tier || 1,
          clubCountry: gameState.club.country || 'GER',
          squadAvgAge: gameState.squadAvgAge,
          recruitmentHeadLevel: gameState.executiveStaff?.recruitmentLevel || 0,
        }
      );

      const deepYouthGainCap = getDeepTierActionOvrCap(gameState.club.tier || 1, gameState.club.baseOvr, 'youth');
      const scaledYouthGain =
        integrationResult.actualGain > 0
          ? Math.min(integrationResult.actualGain, deepYouthGainCap)
          : integrationResult.actualGain;
      const ceilingCheck = applyLeagueCeilingToOvrGain(
        gameState.club.baseOvr,
        scaledYouthGain,
        {
          country: gameState.club.country,
          tier: gameState.club.tier,
          stadium: gameState.club.stadium,
          fanBase: gameState.club.fanBase,
          academyLevel: gameState.club.academyLevel,
          reputation: gameState.reputation,
          euroStatus: gameState.euroStatus,
          isManaged: true,
        }
      );
      const finalOvrGain = ceilingCheck.adjustedGain;
      newOvr = adjustOvr(gameState.club.baseOvr, finalOvrGain);

      setGameState((prev) => {
        if (!prev || !(prev.youthPipeline || []).some((y) => y.id === id)) return prev;
        if ((prev.club.squadSize || 24) >= 50 || (prev.academyCallUpsThisSeason || 0) >= callUpCap) return prev;
        const updatedPipeline = (prev.youthPipeline || []).filter((y) => y.id !== id);
        const nextVision = prev.boardVision ? applyYouthGraduationToBoardVision(prev.boardVision, 1) : prev.boardVision;
        const nextOvr = adjustOvr(prev.club.baseOvr, finalOvrGain);
        const appliedDelta = Math.max(0, nextOvr - prev.club.baseOvr);
        const nextMorale = Math.max(0, Math.min(100, (prev.club.morale ?? 80) + integrationResult.moraleDelta));
        const nextGradState = {
          ...prev,
          budget: integrationResult.sellOnFeeK > 0 ? adjustBudget(prev.budget, integrationResult.sellOnFeeK) : prev.budget,
          transferIncome: (prev.transferIncome || 0) + integrationResult.sellOnFeeK,
          squadAvgAge:
            integrationResult.outcome === 'mismatch'
              ? prev.squadAvgAge
              : shiftSquadAge(prev.squadAvgAge, 'youth_promote'),
          maxOvrCap: Math.max(prev.maxOvrCap, nextOvr),
          ovrHistory: recordOvrHistoryEntry(
            prev.ovrHistory,
            prev.year,
            nextOvr - prev.club.baseOvr,
            `Youth Graduate: ${prospect.name}${prospect.position ? ` (${prospect.position})` : ''}`
          ),
          club: {
            ...prev.club,
            baseOvr: nextOvr,
            ovr: nextOvr,
            morale: nextMorale,
            squadSize: integrationResult.outcome === 'mismatch'
              ? (prev.club.squadSize || 24)
              : Math.min(50, (prev.club.squadSize || 24) + 1),
          },
          youthPipeline: updatedPipeline,
          boardVision: nextVision || prev.boardVision,
          academySpendHistory: recordSeasonAcademySpend(prev, 1),
          academyCallUpsThisSeason: (prev.academyCallUpsThisSeason || 0) + 1,
          academyOvrGainThisSeason: (prev.academyOvrGainThisSeason || 0) + appliedDelta,
        };
        latestGameStateRef.current = nextGradState;
        return nextGradState;
      });
      if (finalOvrGain >= 4 && !options?.suppressReveal && !showTransferModal) {
        setPlayerRevealData({
          ovr: finalOvrGain,
          cost: 0,
          isStar: false,
          name: prospect.name,
          nationality: prospect.nationality,
          position: prospect.position,
          cardType: 'youth',
        });
      }
      if (integrationResult.outcome === 'clicked') {
        const capNote = ceilingCheck.cappedByLeague ? ` · League cap ${ceilingCheck.ceiling} OVR` : '';
        showToast(
          `🌟 Seamless Breakthrough! ${prospect.name} clicked immediately with the Senior Squad (+${finalOvrGain} OVR, +2 Morale${capNote})!`,
          'success'
        );
        if (showTransferModal || options?.suppressReveal) {
          setLastTransferDeal({
            id: Date.now(),
            tone: 'success',
            title: `${prospect.name} Promoted`,
            detail: `Academy call-up · OVR +${finalOvrGain} · Morale +2`,
          });
        }
      } else if (integrationResult.outcome === 'partial') {
        showToast(
          `⚖️ Mixed Senior Adaptation: ${prospect.name} struggled with first-team intensity and settled into a rotational role (+${finalOvrGain} OVR of +${netGain} potential).`,
          finalOvrGain > 0 ? 'info' : 'warning'
        );
        if (showTransferModal || options?.suppressReveal) {
          setLastTransferDeal({
            id: Date.now(),
            tone: finalOvrGain > 0 ? 'info' : 'warning',
            title: `${prospect.name} Promoted`,
            detail: `Rotational role · OVR +${finalOvrGain}`,
          });
        }
      } else {
        showToast(
          `⚠️ Tactical Mismatch: Despite elite academy numbers, ${prospect.name} failed to click in the Senior XI (+0 OVR). Moved on with sell-on clauses for +${formatMoney(integrationResult.sellOnFeeK)}.`,
          'warning'
        );
        if (showTransferModal || options?.suppressReveal) {
          setLastTransferDeal({
            id: Date.now(),
            tone: 'warning',
            title: `${prospect.name} Moved On`,
            detail: `Tactical mismatch · +${formatMoney(integrationResult.sellOnFeeK)}`,
          });
        }
      }
    } else if (action === 'loan') {
      if (prospect.status === 'loaned') return;
      if ((prospect.loansServed || 0) >= 2) {
        showToast(
          lang === 'de'
            ? `${prospect.name} hat bereits das Maximum von 2 Leihen absolviert!`
            : `${prospect.name} has already completed the maximum of 2 farm loans!`,
          'warning'
        );
        return;
      }
      if ((prospect.age || 18) >= 20) {
        showToast(
          lang === 'de'
            ? `${prospect.name} ist zu alt für eine weitere Ausbildungsleihe (max. 19 Jahre)!`
            : `${prospect.name} is too old for an academy development loan (max age 19)!`,
          'warning'
        );
        return;
      }

      setGameState((prev) => {
        if (!prev || !(prev.youthPipeline || []).some((y) => y.id === id && y.status !== 'loaned')) return prev;
        const updatedPipeline = (prev.youthPipeline || []).map((y) => {
          if (y.id === id) {
            return {
              ...y,
              status: 'loaned' as const,
              boost: y.boost + 1,
              loansServed: (y.loansServed || 0) + 1,
            };
          }
          return y;
        });
        const nextLoanState = {
          ...prev,
          youthPipeline: updatedPipeline,
        };
        latestGameStateRef.current = nextLoanState;
        return nextLoanState;
      });
      showToast(
        lang === 'de'
          ? `${prospect.name} an Partnerverein verliehen (+1 GES Entwicklung extern, Leihe ${(prospect.loansServed || 0) + 1}/2)!`
          : `${prospect.name} loaned to affiliate farm (+1 OVR off-site development, loan ${(prospect.loansServed || 0) + 1}/2)!`,
        'info'
      );
    } else if (action === 'compensation') {
      if (prospect.status === 'loaned') {
        showToast(lang === 'de' ? 'Dieses Talent ist aktuell verliehen und kann erst nach Rückkehr abgegeben werden!' : 'This prospect is currently out on farm loan and cannot be released for compensation until they return!', 'warning');
        return;
      }
      let fee = calculateTrainingCompensationK(prospect, gameState.club.tier || 1, gameState.club.country || 'GER');
      if (gameState.clubIdentity === 'wonderkid') {
        fee = Math.round(fee * 1.35);
      }
      setGameState((prev) => {
        if (!prev || !(prev.youthPipeline || []).some((y) => y.id === id)) return prev;
        const updatedPipeline = (prev.youthPipeline || []).filter((y) => y.id !== id);
        const nextCompState = {
          ...prev,
          budget: prev.budget + fee,
          transferIncome: (prev.transferIncome || 0) + fee,
          youthPipeline: updatedPipeline,
          academySpendHistory: recordSeasonAcademySpend(prev, 1),
        };
        latestGameStateRef.current = nextCompState;
        return nextCompState;
      });
      showToast(
        lang === 'de'
          ? `Ausbildungsentschädigung erhalten: +${formatMoney(fee)} für ${prospect.name}!`
          : `Training compensation fee received: +${formatMoney(fee)} for ${prospect.name}!`,
        'success'
      );
    }
  };

  // --- PILLAR 2: VETERAN RINGER PROMOTION GAMBLE (TIERS 3–11) ---
  const handleSignVeteranRinger = () => {
    if (!gameState) return;
    const econ = getVeteranRingerEconomics(gameState);
    if (!econ.isEligibleTier) {
      showToast(lang === 'de' ? 'Nur für Vereine in Liga 3 bis 11 verfügbar!' : 'Only available for clubs in Tiers 3 to 11!', 'warning');
      return;
    }
    if (econ.alreadySigned) {
      showToast(lang === 'de' ? 'Du hast diese Saison bereits einen Altstar verpflichtet!' : 'You already signed a Veteran Ringer this season!', 'warning');
      return;
    }
    if (econ.isBlockedByDebtVeto) {
      showToast(lang === 'de' ? 'Vorstands-Veto: Keine Luxus-Altstarverträge während Schuldenkrise!' : 'Board Debt Veto: Luxury veteran contracts blocked during debt!', 'error');
      return;
    }
    if ((gameState.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }
    if (gameState.budget < econ.signingFeeK) {
      showToast(lang === 'de' ? 'Nicht genügend Budget für das Handgeld!' : 'Insufficient budget for the veteran signing fee!', 'error');
      return;
    }

    const legend = pickVeteranRinger(gameState.club.country || 'GER', gameState.year, gameState.club.id || 0, {
      isModActive: Boolean(isModActive),
      tier: gameState.club.tier || 3,
      rep: gameState.reputation ?? gameState.club.rep ?? 65,
    });
    const projectedRingerGain = adjustOvr(gameState.club.baseOvr, 5) - gameState.club.baseOvr;
    setGameState((prev) => {
      if (!prev || prev.veteranRingerSignedThisSeason || (prev.club.squadSize || 24) >= 50) return prev;
      const newOvr = adjustOvr(prev.club.baseOvr, 5);
      const actualRingerGain = newOvr - prev.club.baseOvr;
      const nextRingerState = {
        ...prev,
        budget: adjustBudget(prev.budget, -econ.signingFeeK),
        transferSpend: (prev.transferSpend || 0) + econ.signingFeeK,
        veteranRingerSignedThisSeason: true,
        veteranRingerActive: true,
        veteranRingerOvrGain: actualRingerGain,
        veteranRingerName: legend.name,
        veteranRingerWageK: econ.annualWageBurdenK,
        squadAvgAge: shiftSquadAge(prev.squadAvgAge, 'veteran_ringer'),
        maxOvrCap: Math.max(prev.maxOvrCap || 0, newOvr),
        ovrHistory: recordOvrHistoryEntry(
          prev.ovrHistory,
          prev.year,
          actualRingerGain,
          `Veteran Ringer: ${legend.name}`
        ),
        club: {
          ...prev.club,
          baseOvr: newOvr,
          ovr: newOvr,
          squadSize: Math.min(50, (prev.club.squadSize || 24) + 1),
        },
      };
      latestGameStateRef.current = nextRingerState;
      return nextRingerState;
    });

    if (showTransferModal) {
      showToast(
        `Veteran Ringer Signed! ${legend.name} (-${formatMoney(econ.signingFeeK)}, OVR +${projectedRingerGain})`,
        'success'
      );
    } else {
      setPlayerRevealData({
        ovr: projectedRingerGain,
        cost: econ.signingFeeK,
        isStar: true,
        name: legend.name,
        nationality: legend.nationality,
        position: legend.position,
        cardType: 'star',
        returnToTransferMarket: true,
      });
    }
    setLastTransferDeal({
      id: Date.now(),
      tone: 'success',
      title: `Legend Signed: ${legend.name}`,
      detail: `-${formatMoney(econ.signingFeeK)} · OVR +${projectedRingerGain} (1 yr)`,
    });
  };

  const handleStartYouthChampionship = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        youthChampionshipPlayedYear: prev.year,
        lastYouthChampionshipResult: prev.lastYouthChampionshipResult?.won && prev.lastYouthChampionshipResult.year === prev.year
          ? prev.lastYouthChampionshipResult
          : { year: prev.year, won: false, stage: 'participated' }
      };
      latestGameStateRef.current = next;
      return next;
    });
  };

  const handleOpenYouthChampionship = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const entryCheck = evaluateYouthChampionshipEntry(latest);
    if (!entryCheck.allowed) {
      showToast(
        lang === 'de'
          ? (entryCheck.messageDe || 'Turnier derzeit nicht verfügbar!')
          : (entryCheck.messageEn || 'Tournament currently unavailable!'),
        'info'
      );
      return;
    }

    returnToYouthModalRef.current = showYouthModal;
    setShowYouthModal(false);
    setShowYouthChampionshipModal(true);
  };

  const handleYouthTournamentVictory = (prizeMoney: number, cohortBoost: number = 2) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.isCareerOver || !evaluateYouthVictoryClaimGuard(latest).allowed) return;
    const safePrize = Number.isFinite(prizeMoney) ? Math.max(0, Math.min(25000, Math.round(prizeMoney))) : 0;
    const safeBoost = Number.isFinite(cohortBoost) ? Math.max(1, Math.min(3, Math.round(cohortBoost))) : 2;

    let awarded = false;
    setGameState((prev) => {
      if (!prev || prev.isCareerOver || !evaluateYouthVictoryClaimGuard(prev).allowed) return prev;
      awarded = true;
      const updatedPipeline = (prev.youthPipeline || []).map((p) => ({
        ...p,
        boost: Math.min(6, p.boost + safeBoost),
        currentOvr: Math.min(88, (p.currentOvr || 50) + safeBoost),
      }));
      const next: GameState = {
        ...prev,
        budget: adjustBudget(prev.budget, safePrize),
        youthTrophies: (prev.youthTrophies || 0) + 1,
        youthChampionshipPlayedYear: prev.year,
        youthPipeline: updatedPipeline,
        lastYouthChampionshipResult: { year: prev.year, won: true, stage: 'final' }
      };
      latestGameStateRef.current = next;
      return next;
    });
    if (awarded) {
      showToast(
        lang === 'de'
          ? `U19-Meister! +${formatMoney(safePrize)} Prämie & +${safeBoost} GES für alle Akademie-Talente!`
          : `National U19 Champions! +${formatMoney(safePrize)} prize & +${safeBoost} OVR for all talents!`,
        'success'
      );
    }
  };

  const handlePullYouthEarly = () => {
    if (!gameState) return;
    if ((gameState.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }
    const callUpCap = getAcademyCallUpCap(gameState.club.academyLevel || 1);
    const usedCallUps = gameState.academyCallUpsThisSeason || 0;
    if (usedCallUps >= callUpCap) {
      showToast(
        lang === 'de'
          ? `Akademie-Limit erreicht (${usedCallUps}/${callUpCap} Berufungen diese Saison).`
          : `Academy call-up cap reached (${usedCallUps}/${callUpCap} promotions this season).`,
        'warning'
      );
      return;
    }
    const eligibleYouths = (gameState.youthPipeline || []).filter(y => y.timer <= 1).filter(y => y.status !== 'loaned');
    if (eligibleYouths.length === 0) return;

    eligibleYouths.sort((a, b) => b.boost - a.boost);
    const chosen = eligibleYouths[0];
    let { netGain: projectedNetGain } = promoteProspectToSenior(chosen, gameState.club.baseOvr, gameState.club.academyLevel || 1, Boolean(gameState.prestigeUpgrades?.feederClubPurchased));
    if (gameState.currentCoach) {
      const cStr = gameState.currentCoach.strength;
      const cWeak = gameState.currentCoach.weakness;
      const cArch = (gameState.currentCoach as any).archetype;
      if (cWeak === 'Youth Apathy' || cArch === 'iron_disciplinarian' || cArch === 'pragmatic_grinder') {
        projectedNetGain = Math.max(1, Math.floor(projectedNetGain / 2));
      } else if (cStr === 'Youth Whisperer' || cStr === 'Youth Focus' || cArch === 'youth_visionary') {
        projectedNetGain += 1;
      }
    }

    const integrationResult = evaluateSeniorSquadIntegration(
      chosen,
      gameState.club.baseOvr,
      projectedNetGain,
      {
        coachStrength: gameState.currentCoach?.strength,
        coachWeakness: gameState.currentCoach?.weakness,
        coachArchetype: (gameState.currentCoach as any)?.archetype,
        hasTalentscout: (gameState.managerSkills || []).includes('talentscout'),
        clubTier: gameState.club.tier || 1,
        clubCountry: gameState.club.country || 'GER',
        squadAvgAge: gameState.squadAvgAge,
        recruitmentHeadLevel: gameState.executiveStaff?.recruitmentLevel || 0,
      }
    );
    const deepEarlyYouthCap = getDeepTierActionOvrCap(gameState.club.tier || 1, gameState.club.baseOvr, 'youth');
    const scaledEarlyYouthGain =
      integrationResult.actualGain > 0
        ? Math.min(integrationResult.actualGain, deepEarlyYouthCap)
        : integrationResult.actualGain;
    const earlyCeilingCheck = applyLeagueCeilingToOvrGain(
      gameState.club.baseOvr,
      scaledEarlyYouthGain,
      {
        country: gameState.club.country,
        tier: gameState.club.tier,
        stadium: gameState.club.stadium,
        fanBase: gameState.club.fanBase,
        academyLevel: gameState.club.academyLevel,
        reputation: gameState.reputation,
        euroStatus: gameState.euroStatus,
        isManaged: true,
      }
    );
    const displayNetGain = earlyCeilingCheck.adjustedGain;

    setGameState(prev => {
      if (!prev || !(prev.youthPipeline || []).some(y => y.id === chosen.id)) return prev;
      const newOvr = adjustOvr(prev.club.baseOvr, displayNetGain);
      const appliedEarlyDelta = Math.max(0, newOvr - prev.club.baseOvr);
      const nextVision = prev.boardVision ? applyYouthGraduationToBoardVision(prev.boardVision, 1) : prev.boardVision;
      const nextMorale = Math.max(0, Math.min(100, (prev.club.morale ?? 80) + integrationResult.moraleDelta));
      const nextYouthEarlyState = {
        ...prev,
        budget: integrationResult.sellOnFeeK > 0 ? adjustBudget(prev.budget, integrationResult.sellOnFeeK) : prev.budget,
        transferIncome: (prev.transferIncome || 0) + integrationResult.sellOnFeeK,
        squadAvgAge:
          integrationResult.outcome === 'mismatch'
            ? prev.squadAvgAge
            : shiftSquadAge(prev.squadAvgAge, 'youth_promote'),
        maxOvrCap: Math.max(prev.maxOvrCap || 0, newOvr),
        ovrHistory: recordOvrHistoryEntry(
          prev.ovrHistory,
          prev.year,
          newOvr - prev.club.baseOvr,
          `Early Youth Call-Up: ${chosen.name}${chosen.position ? ` (${chosen.position})` : ''}`
        ),
        boardVision: nextVision || prev.boardVision,
        academySpendHistory: recordSeasonAcademySpend(prev, 1),
        academyCallUpsThisSeason: (prev.academyCallUpsThisSeason || 0) + 1,
        academyOvrGainThisSeason: (prev.academyOvrGainThisSeason || 0) + appliedEarlyDelta,
        club: {
          ...prev.club,
          baseOvr: newOvr,
          ovr: newOvr,
          morale: nextMorale,
          squadSize: integrationResult.outcome === 'mismatch'
            ? (prev.club.squadSize || 24)
            : Math.min(50, (prev.club.squadSize || 24) + 1),
        },
        youthPipeline: (prev.youthPipeline || []).filter(y => y.id !== chosen.id)
      };
      latestGameStateRef.current = nextYouthEarlyState;
      return nextYouthEarlyState;
    });

    if (displayNetGain >= 4) {
      setPlayerRevealData({ ovr: displayNetGain, cost: 0, isStar: false, name: chosen.name, nationality: chosen.nationality, position: chosen.position, cardType: 'youth' });
    } else if (integrationResult.outcome === 'clicked') {
      showToast(`🌟 ${chosen.name} clicked immediately with the first team (+${displayNetGain} OVR)!`, 'success');
    } else if (integrationResult.outcome === 'partial') {
      showToast(`⚖️ ${chosen.name} adapted into a rotational squad role (+${displayNetGain} OVR of +${projectedNetGain} potential).`, displayNetGain > 0 ? 'info' : 'warning');
    } else {
      showToast(`⚠️ ${chosen.name} failed to click in the Senior XI (+0 OVR) and was sold with clauses for +${formatMoney(integrationResult.sellOnFeeK, gameState.club.country)}.`, 'warning');
    }
  };

  const handleYouthAcademy = () => {
    trackEvent('youth_scout', { tier: gameState?.club.tier });
    if (!gameState) return;
    const pipelineCount = gameState.youthPipeline ? gameState.youthPipeline.length : 0;
    if ((gameState.club.squadSize || 24) + pipelineCount >= 50) {
      showToast(lang === 'de' ? 'Kader und Akademie voll! (Max. 50 kombiniert)' : 'Squad and Academy full! (Max 50 combined)', 'error');
      return;
    }

    const academyLevel = Math.max(1, Math.min(5, gameState.club.academyLevel || 1));
    const scoutCap = getAcademyScoutCap(academyLevel);
    const scoutsUsed = gameState.youthScoutedThisSeason || 0;
    if (scoutsUsed >= scoutCap) {
      showToast(
        lang === 'de'
          ? `Saison-Scouting-Limit erreicht (${scoutsUsed}/${scoutCap} auf Akademie-Stufe ${academyLevel})! Baue die Akademie aus für mehr Scouts.`
          : `Seasonal scouting cap reached (${scoutsUsed}/${scoutCap} at Academy Level ${academyLevel})! Upgrade your Youth Academy for more scouts.`,
        'warning'
      );
      return;
    }

    const maxCap = getIncubatorCapacity(academyLevel);
    if ((gameState.youthPipeline || []).length >= maxCap) {
      showToast(
        lang === 'de'
          ? `Deine Jugendakademie ist voll (${maxCap}/${maxCap} Talente)!`
          : `Youth academy incubator is full (${maxCap}/${maxCap} prospects)!`,
        'warning'
      );
      return;
    }

    const cost = getActionCosts().youth;
    if (!canAffordWithCreditLimit(cost)) return;

    const country = gameState.club.country || 'GER';
    const tier = gameState.club.tier || 5;

    const scoutSuccessOdds = tier === 1 ? 0.95 : tier === 2 ? 0.85 : tier === 3 ? 0.70 : tier === 4 ? 0.55 : 0.40;
    if (Math.random() > scoutSuccessOdds) {
      setGameState((prev) => {
        if (!prev) return prev;
        if ((prev.youthScoutedThisSeason || 0) >= scoutCap) return prev;
        const next = {
          ...prev,
          budget: adjustBudget(prev.budget, -cost),
          youthSpend: (prev.youthSpend || 0) + cost,
          youthScoutedThisSeason: (prev.youthScoutedThisSeason || 0) + 1,
        };
        latestGameStateRef.current = next;
        return next;
      });
      showToast(lang === 'de' ? 'Das Scouting war erfolglos. Kein Talent gefunden.' : 'Scouting unsuccessful. No talent found.', 'warning');
      return;
    }

    let firstNames: string[] = [];
    let lastNames: string[] = [];

    switch (country) {
      case 'ITA':
        firstNames = ['Lorenzo', 'Alessandro', 'Mattia', 'Leonardo', 'Andrea', 'Gabriele', 'Matteo', 'Tommaso', 'Riccardo', 'Edoardo', 'Federico', 'Giuseppe', 'Antonio', 'Giovanni', 'Davide', 'Barella', 'Bastoni', 'Chiesa'];
        lastNames = ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Costa', 'Giordano', 'Mancini', 'Rizzo', 'Lombardi', 'Moretti'];
        break;
      case 'POR':
        firstNames = ['Joao', 'Martim', 'Rodrigo', 'Tiago', 'Francisco', 'Tomas', 'Afonso', 'Diogo', 'Miguel', 'Goncalo', 'Pedro', 'Duarte', 'Rafael', 'Guilherme', 'Gabriel', 'Santiago'];
        lastNames = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Jesus', 'Sousa', 'Fernandes', 'Gomes', 'Marques', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho'];
        break;
      case 'ESP':
        firstNames = ['Hugo', 'Martin', 'Lucas', 'Mateo', 'Leo', 'Daniel', 'Alejandro', 'Pablo', 'Manuel', 'Alvaro', 'Adrian', 'David', 'Mario', 'Diego', 'Javier', 'Pedri', 'Gavi', 'Lamine'];
        lastNames = ['Garcia', 'Rodriguez', 'Gonzalez', 'Fernandez', 'Lopez', 'Martinez', 'Sanchez', 'Perez', 'Gomez', 'Martin', 'Jimenez', 'Ruiz', 'Hernandez', 'Diaz', 'Moreno'];
        break;
      case 'ENG':
        firstNames = ['Oliver', 'George', 'Harry', 'Jack', 'Jacob', 'Noah', 'Charlie', 'Muhammad', 'Thomas', 'Oscar', 'William', 'James', 'Jude', 'Phil', 'Bukayo', 'Declan', 'Cole'];
        lastNames = ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Robinson', 'Wright', 'Thompson', 'Evans', 'Walker', 'White', 'Roberts', 'Green', 'Hall', 'Wood'];
        break;
      case 'ECU':
        firstNames = ['Moises', 'Piero', 'Kendry', 'Gonzalo', 'Enner', 'Pervis', 'Angelo', 'William', 'Felix', 'Kevin', 'Jeremy', 'John', 'Alan', 'Jhojan', 'Leonardo', 'Jackson'];
        lastNames = ['Caicedo', 'Valencia', 'Hincapie', 'Estupinan', 'Preciado', 'Franco', 'Torres', 'Pacho', 'Sarmiento', 'Paez', 'Mena', 'Ortiz', 'Gruezo', 'Mendez', 'Plata', 'Rodriguez'];
        break;
      case 'FRA':
        firstNames = ['Kylian', 'Antoine', 'Eduardo', 'Aurelien', 'Ousmane', 'Randal', 'Marcus', 'Dayot', 'Ibrahima', 'Theo', 'Jules', 'William', 'Warren', 'Rayan', 'Bradley', 'Mathys'];
        lastNames = ['Mbappe', 'Griezmann', 'Tchouameni', 'Camavinga', 'Coman', 'Dembele', 'Kolo Muani', 'Thuram', 'Upamecano', 'Konate', 'Hernandez', 'Kounde', 'Saliba', 'Zaire-Emery'];
        break;
      case 'USA':
        firstNames = ['Christian', 'Weston', 'Tyler', 'Gio', 'Brenden', 'Tim', 'Antonee', 'Folarin', 'Walker', 'Sergio', 'Matt', 'Kellyn', 'DeAndre', 'Malik', 'Ricardo', 'Josh'];
        lastNames = ['Pulisic', 'McKennie', 'Adams', 'Reyna', 'Aaronson', 'Weah', 'Robinson', 'Balogun', 'Zimmerman', 'Dest', 'Turner', 'Acosta', 'Yedlin', 'Tillman', 'Pepi', 'Sargent'];
        break;
      case 'SCO':
        firstNames = ['Jack', 'James', 'Oliver', 'Logan', 'Leo', 'Finlay', 'Archie', 'Lewis', 'Harry', 'Harris', 'Alexander', 'Brodie', 'Alfrie', 'Scott', 'Andy', 'Callum'];
        lastNames = ['Smith', 'Brown', 'Wilson', 'Robertson', 'Thomson', 'Campbell', 'Stewart', 'Anderson', 'Scott', 'MacDonald', 'Murray', 'Clark', 'Taylor', 'Mitchell', 'Watson'];
        break;
      case 'WAL':
        firstNames = ['Gareth', 'Aaron', 'Brennan', 'Ethan', 'Kieffer', 'Connor', 'Neco', 'Harry', 'Ben', 'Joe', 'Daniel', 'David', 'Dylan', 'Evan', 'Lloyd', 'Rhys'];
        lastNames = ['Bale', 'Ramsey', 'Johnson', 'Ampadu', 'Moore', 'Roberts', 'Williams', 'Wilson', 'Davies', 'Rodon', 'James', 'Brooks', 'Ward', 'Hennessey', 'Mepham'];
        break;
      case 'BRA':
        firstNames = ['Vinicius', 'Rodrygo', 'Neymar', 'Alisson', 'Ederson', 'Marquinhos', 'Casemiro', 'Gabriel', 'Lucas', 'Endrick', 'Vitor', 'Raphinha', 'Antony', 'Richarlison', 'Bruno', 'Pedro'];
        lastNames = ['Junior', 'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida'];
        break;
      case 'POL':
        firstNames = ['Robert', 'Piotr', 'Wojciech', 'Arkadiusz', 'Jan', 'Kacper', 'Jakub', 'Szymon', 'Filip', 'Mateusz', 'Michal', 'Kamil', 'Dawid', 'Igor', 'Oliwier'];
        lastNames = ['Lewandowski', 'Zielinski', 'Szczesny', 'Milik', 'Nowak', 'Kowalski', 'Wisniewski', 'Dabrowski', 'Kaminski', 'Kowalczyk', 'Szymanski', 'Wojtowicz', 'Kozlowski'];
        break;
      case 'AUT':
        firstNames = ['David', 'Marcel', 'Marko', 'Konrad', 'Christoph', 'Xaver', 'Stefan', 'Philipp', 'Florian', 'Alexander', 'Michael', 'Patrick', 'Christian', 'Daniel', 'Lukas'];
        lastNames = ['Alaba', 'Sabitzer', 'Arnautovic', 'Laimer', 'Baumgartner', 'Schlager', 'Lienhart', 'Posch', 'Danso', 'Wober', 'Seiwald', 'Gregoritsch', 'Kalajdzic', 'Grillitsch'];
        break;
      case 'SUI':
        firstNames = ['Granit', 'Xherdan', 'Yann', 'Manuel', 'Remo', 'Denis', 'Breel', 'Fabian', 'Nico', 'Djibril', 'Michel', 'Silvan', 'Ruben', 'Dan', 'Noah'];
        lastNames = ['Xhaka', 'Shaqiri', 'Sommer', 'Akanji', 'Freuler', 'Zakaria', 'Embolo', 'Schar', 'Elvedi', 'Sow', 'Aebischer', 'Widmer', 'Vargas', 'Ndoye', 'Okafor'];
        break;
      case 'AUS':
        firstNames = ['Mathew', 'Jackson', 'Harry', 'Aaron', 'Craig', 'Aziz', 'Riley', 'Mitchell', 'Cameron', 'Martin', 'Awer', 'Garang', 'Kye', 'Nathan', 'Jamie'];
        lastNames = ['Ryan', 'Irvine', 'Souttar', 'Mooy', 'Goodwin', 'Behich', 'McGree', 'Duke', 'Burgess', 'Boyle', 'Mabil', 'Kuol', 'Rowles', 'Maclaren', 'Cumming'];
        break;
      case 'ARG':
        firstNames = ['Lionel', 'Angel', 'Emiliano', 'Julian', 'Enzo', 'Alexis', 'Rodrigo', 'Cristian', 'Nahuel', 'Lisandro', 'Nicolas', 'Paulo', 'Lautaro', 'Giovani', 'Exequiel'];
        lastNames = ['Messi', 'Di Maria', 'Martinez', 'Alvarez', 'Fernandez', 'Mac Allister', 'De Paul', 'Romero', 'Molina', 'Otamendi', 'Tagliafico', 'Dybala', 'Paredes', 'Palacios'];
        break;
      case 'JPN':
        firstNames = ['Takefusa', 'Kaoru', 'Wataru', 'Hidemasa', 'Daichi', 'Takehiro', 'Ko', 'Hiroki', 'Junya', 'Takumi', 'Ritsu', 'Ao', 'Zion', 'Ayase'];
        lastNames = ['Kubo', 'Mitoma', 'Endo', 'Morita', 'Kamada', 'Tomiyasu', 'Itakura', 'Ito', 'Minamino', 'Doan', 'Tanaka', 'Suzuki', 'Ueda', 'Asano', 'Maeda'];
        break;
      case 'COL':
        firstNames = ['Luis', 'James', 'Radamel', 'Juan', 'Yerry', 'Davinson', 'Jefferson', 'Mateus', 'Wilmar', 'David', 'Camilo', 'Rafael', 'Jhon', 'Carlos'];
        lastNames = ['Diaz', 'Rodriguez', 'Falcao', 'Cuadrado', 'Mina', 'Sanchez', 'Lerma', 'Uribe', 'Barrios', 'Ospina', 'Vargas', 'Santos Borre', 'Duran', 'Cuesta'];
        break;
      case 'MEX':
        firstNames = ['Guillermo', 'Edson', 'Hirving', 'Raul', 'Santiago', 'Johan', 'Cesar', 'Orbelin', 'Julian', 'Luis', 'Uriel', 'Erick', 'Roberto', 'Henry'];
        lastNames = ['Ochoa', 'Alvarez', 'Lozano', 'Jimenez', 'Gimenez', 'Vasquez', 'Montes', 'Pineda', 'Quinones', 'Chavez', 'Romo', 'Antuna', 'Sanchez', 'Martin'];
        break;
      case 'CAN':
        firstNames = ['Alphonso', 'Jonathan', 'Stephen', 'Tajon', 'Ismael', 'Alistair', 'Kamal', 'Cyle', 'Richie', 'Samuel', 'Dayne', 'Lucas', 'Milan', 'Maxime'];
        lastNames = ['Davies', 'David', 'Eustaquio', 'Buchanan', 'Kone', 'Johnston', 'Miller', 'Larin', 'Laryea', 'Piette', 'St. Clair', 'Cavallini', 'Borjan', 'Crepeau'];
        break;
      case 'TUR':
        firstNames = ['Arda', 'Kenan', 'Baris', 'Kerem', 'Ferdi', 'Hakan', 'Semih', 'Orkun', 'Cenk', 'Enes', 'Yunus', 'Merih', 'Caglar', 'Irfan', 'Altay', 'Salih', 'Emre', 'Yusuf', 'Can', 'Kaan'];
        lastNames = ['Yilmaz', 'Celik', 'Demiral', 'Kabak', 'Kokcu', 'Akturkoglu', 'Guler', 'Yildiz', 'Kahveci', 'Tosun', 'Bayindir', 'Cakir', 'Ozcan', 'Ayhan', 'Yazici', 'Aydin', 'Ozturk', 'Kaya', 'Demir', 'Sahin'];
        break;
      case 'KOR':
        firstNames = ['Min-jae', 'Heung-min', 'Kang-in', 'Hee-chan', 'Hyun-woo', 'Young-gwon', 'Jae-sung', 'In-beom', 'Jin-seok', 'Seung-ho', 'Gue-sung', 'Woo-yeong', 'Sang-ho', 'Tae-hwan'];
        lastNames = ['Kim', 'Lee', 'Park', 'Son', 'Hwang', 'Cho', 'Jung', 'Song', 'Yoon', 'Kang', 'Shin', 'Han', 'Oh', 'Ko'];
        break;
      case 'DEN':
        firstNames = ['Rasmus', 'Christian', 'Pierre-Emile', 'Kasper', 'Joachim', 'Andreas', 'Mikkel', 'Victor', 'Morten', 'Jonas', 'Yussuf', 'Gustav', 'Mathias', 'Anders'];
        lastNames = ['Hojlund', 'Eriksen', 'Schmeichel', 'Hojbjerg', 'Christensen', 'Andersen', 'Damsgaard', 'Wind', 'Lindstrom', 'Poulsen', 'Kjaer', 'Dolberg', 'Jensen', 'Nielsen'];
        break;
      case 'NOR':
        firstNames = ['Erling', 'Martin', 'Alexander', 'Sander', 'Antonio', 'Leo', 'Julian', 'Jorgen', 'Morten', 'Patrick', 'Andreas', 'Kristian', 'Fredrik', 'Henrik'];
        lastNames = ['Haaland', 'Odegaard', 'Sorloth', 'Berge', 'Nusa', 'Strand Larsen', 'Ryerson', 'Ajer', 'Schjelderup', 'Thorsby', 'Berg', 'Hansen', 'Olsen', 'Pedersen'];
        break;
      case 'SWE':
        firstNames = ['Alexander', 'Dejan', 'Viktor', 'Emil', 'Anthony', 'Hugo', 'Lucas', 'Isak', 'Carl', 'Gabriel', 'Jesper', 'Sebastian', 'Robin', 'Ken'];
        lastNames = ['Isak', 'Kulusevski', 'Gyokeres', 'Forsberg', 'Elanga', 'Larsson', 'Bergvall', 'Hien', 'Lindelof', 'Karlsson', 'Augustinsson', 'Svanberg', 'Olsson', 'Nilsson'];
        break;
      case 'CRO':
        firstNames = ['Luka', 'Josko', 'Mateo', 'Andrej', 'Marcelo', 'Dominik', 'Borna', 'Mario', 'Ivan', 'Lovro', 'Petar', 'Josip', 'Martin', 'Baturina'];
        lastNames = ['Modric', 'Gvardiol', 'Kovacic', 'Kramaric', 'Brozovic', 'Livakovic', 'Sosa', 'Pasalic', 'Perisic', 'Majer', 'Sutalo', 'Stanisic', 'Juranovic', 'Kalic'];
        break;
      case 'GRE':
        firstNames = ['Konstantinos', 'Anastasios', 'Georgios', 'Fotis', 'Christos', 'Vangelis', 'Petros', 'Odysseas', 'Dimitrios', 'Giannis', 'Panagiotis', 'Sotiris'];
        lastNames = ['Tsimikas', 'Bakasetas', 'Pavlidis', 'Masouras', 'Tzolis', 'Vlachodimos', 'Mavropanos', 'Koulierakis', 'Pelkas', 'Ioannidis', 'Retsos', 'Chatzidiakos', 'Papadopoulos'];
        break;
      case 'SVK':
        firstNames = ['Milan', 'Stanislav', 'Ondrej', 'David', 'Lukas', 'Martin', 'Peter', 'Denis', 'Tomas', 'Leo', 'Patrik', 'Juraj'];
        lastNames = ['Skriniar', 'Lobotka', 'Hancko', 'Duda', 'Haraslin', 'Dubravka', 'Pekarik', 'Vavro', 'Suslov', 'Sauer', 'Bozenik', 'Kucka', 'Polievka', 'Rodak'];
        break;
      case 'PER':
        firstNames = ['Pedro', 'Renato', 'Gianluca', 'Piero', 'Oliver', 'Luis', 'Edison', 'Wilder', 'Bryan', 'Marcos', 'Yoshimar', 'Paolo', 'Carlos', 'Sergio'];
        lastNames = ['Gallese', 'Tapia', 'Lapadula', 'Quispe', 'Sonne', 'Advincula', 'Flores', 'Cartagena', 'Reyna', 'Lopez', 'Yotun', 'Guerrero', 'Zambrano', 'Pena'];
        break;
      case 'BOL':
        firstNames = ['Marcelo', 'Ramiro', 'Carmelo', 'Roberto', 'Boris', 'Miguel', 'Gabriel', 'Guillermo', 'Diego', 'Jeyson', 'Henry', 'Jairo'];
        lastNames = ['Moreno', 'Vaca', 'Algaranaz', 'Fernandez', 'Cespedes', 'Terceros', 'Villamil', 'Viscarra', 'Bejarano', 'Chura', 'Sagredo', 'Haquin', 'Cuellar'];
        break;
      case 'PAR':
        firstNames = ['Miguel', 'Julio', 'Gustavo', 'Antonio', 'Mathias', 'Diego', 'Ramon', 'Junior', 'Omar', 'Alejandro', 'Damian', 'Matias'];
        lastNames = ['Almiron', 'Enciso', 'Gomez', 'Sanabria', 'Villasanti', 'Sosa', 'Alonso', 'Alderete', 'Romero', 'Bobadilla', 'Galarza', 'Balbuena', 'Bareiro'];
        break;
      case 'CHI':
        firstNames = ['Alexis', 'Ben', 'Marcelino', 'Dario', 'Victor', 'Paulo', 'Gabriel', 'Alexander', 'Erick', 'Brayan', 'Carlos', 'Diego'];
        lastNames = ['Sanchez', 'Brereton', 'Nunez', 'Osorio', 'Davila', 'Diaz', 'Suazo', 'Pulgar', 'Cortes', 'Pavez', 'Palacios', 'Catalan', 'Valdes'];
        break;
      case 'IDN':
        firstNames = ['Marselino', 'Rafael', 'Justin', 'Thom', 'Nathan', 'Ivar', 'Jay', 'Rizky', 'Egy', 'Witan', 'Pratama', 'Ernando', 'Sandy', 'Calvin'];
        lastNames = ['Ferdinan', 'Struick', 'Hubner', 'Haye', 'Tjoe-A-On', 'Jenner', 'Idzes', 'Ridho', 'Vikri', 'Sulaeman', 'Arhan', 'Ari', 'Walsh', 'Verdonk'];
        break;
      case 'IND':
        firstNames = ['Sunil', 'Lallianzuala', 'Sahal', 'Manvir', 'Liston', 'Anirudh', 'Gurpreet', 'Sandesh', 'Anwar', 'Suresh', 'Mahesh', 'Rahul', 'Brandon'];
        lastNames = ['Chhetri', 'Chhangte', 'Samad', 'Singh', 'Colaco', 'Thapa', 'Sandhu', 'Jhingan', 'Ali', 'Wangjam', 'Naorem', 'Bheke', 'Fernandes', 'Pujari'];
        break;
      case 'NED':
        firstNames = ['Daan', 'Sem', 'Bram', 'Luuk', 'Tijjani', 'Xavi', 'Brian', 'Micky', 'Quinten', 'Mats', 'Jorrel', 'Kenneth', 'Wout', 'Noa', 'Kees'];
        lastNames = ['de Jong', 'van Dijk', 'Bakker', 'de Vries', 'van den Berg', 'Koopmeiners', 'Reijnders', 'Timber', 'Brobbey', 'Gakpo', 'Verbruggen', 'Hato', 'Wieffer', 'Smit', 'Jansen'];
        break;
      case 'BEL':
        firstNames = ['Arthur', 'Noah', 'Lucas', 'Lois', 'Charles', 'Johan', 'Romeo', 'Amadou', 'Zeno', 'Maxim', 'Arne', 'Kobe', 'Thibaut', 'Youri', 'Malick'];
        lastNames = ['De Bruyne', 'Peeters', 'Janssens', 'Maes', 'De Ketelaere', 'Bakayoko', 'Debast', 'Vermeeren', 'Onana', 'Openda', 'Tielemans', 'De Cuyper', 'Fofana', 'Vanaken', 'Mertens'];
        break;
      case 'GER':
      default:
        firstNames = ['Leon', 'Lukas', 'Finn', 'Elias', 'Jonas', 'Maximilian', 'Paul', 'Noah', 'Felix', 'Julian', 'Moritz', 'Tim', 'Luca', 'Florian', 'Kai', 'Jamal', 'Ilkay'];
        lastNames = ['Weber', 'Schneider', 'Fischer', 'Hoffmann', 'Bauer', 'Wagner', 'Richter', 'Becker', 'Schulz', 'Schaefer', 'Koch', 'Klein', 'Wolf', 'Schroeder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krueger', 'Hofmann'];
        break;
    }

    let name = '';
    let nameGenAttempts = 0;
    while (nameGenAttempts < 10) {
      if (country === 'GER' && Math.random() < 0.05) {
        const rareNames = ['Willy Kuehne', 'Jonas Riedel', 'Anatoli Schultz', 'Christian Fiebig', 'Max Schmietendorf'];
        name = rareNames[rand(0, rareNames.length - 1)];
      } else {
        name = `${firstNames[rand(0, firstNames.length - 1)]} ${lastNames[rand(0, lastNames.length - 1)]}`;
      }
      name = sanitizePlayerName(name);
      const nameExists = (gameState.youthPipeline || []).some(p => p.name === name);
      if (!nameExists) break;
      nameGenAttempts++;
    }

    let type: 'generational' | 'top_prospect' | 'local_talent' = 'local_talent';
    let boost = 1;
    const timer = Math.floor(Math.random() * 3) + 1;

    const hasTalentscout = (gameState.managerSkills || []).includes('talentscout');
    const isYouthWhisperer = gameState.currentCoach?.strength === 'Youth Whisperer';
    const hasYouthApathy = gameState.currentCoach?.weakness === 'Youth Apathy';
    const intakeCycle = resolveAnnualYouthIntakeCycle({
      year: gameState.year || 2026,
      clubId: gameState.club.id,
      academyLevel,
      investment: gameState.academyInvestment,
      existingYear: gameState.academyIntakeYear,
      existingCycle: gameState.academyIntakeCycle,
    });
    const academyOps = resolveAcademyOperations({
      academyLevel,
      investment: gameState.academyInvestment,
      scoutingDialPct: gameState.academyScoutingDial || 0,
      year: gameState.year || 2026,
      clubId: gameState.club.id,
      existingIntakeYear: gameState.year || 2026,
      existingIntakeCycle: intakeCycle,
      coach: gameState.currentCoach,
      clubIdentity: gameState.clubIdentity,
      hasTalentscoutSkill: hasTalentscout,
    });

    const starProb = academyOps.starChancePct / 100;
    const topProb = Math.min(0.85, starProb + academyOps.topChancePct / 100);
    const roll = Math.random();
    if (roll < starProb) {
      type = 'generational';
      boost = Math.max(4, (hasTalentscout ? 6 : 5) + (isYouthWhisperer ? 1 : 0) + (intakeCycle === 'golden_generation' ? 1 : 0));
    } else if (roll < topProb) {
      type = 'top_prospect';
      const baseTop = academyLevel >= 3 ? 3 : 2;
      boost = baseTop + (hasTalentscout && intakeCycle !== 'dry_spell' ? 1 : 0);
    } else {
      type = 'local_talent';
      const twoOvrChance =
        academyLevel >= 5 ? (intakeCycle === 'dry_spell' ? 0.45 : 0.72) : academyLevel >= 4 ? 0.35 : 0.12;
      boost = Math.random() < twoOvrChance ? 2 : 1;
    }

    const rep = gameState.reputation || 50;

    let baseRejection = 0;
    if (tier > 2) {
      baseRejection = type === 'generational' ? 0.65 : type === 'top_prospect' ? 0.40 : 0.15;
    } else if (tier === 2) {
      baseRejection = type === 'generational' ? 0.30 : type === 'top_prospect' ? 0.12 : 0.05;
    }

    const academyPrestigeDiscount = Math.max(0, (academyLevel - 1) * 0.15);
    let rejectionChance = Math.max(0.04, baseRejection - academyPrestigeDiscount);
    if (hasTalentscout) rejectionChance *= 0.5;
    if (isYouthWhisperer) rejectionChance *= 0.4;
    if (hasYouthApathy) rejectionChance = Math.min(0.90, rejectionChance + 0.30);
    if (rep > 60) rejectionChance *= 0.7;

    const typeStr =
      type === 'generational'
        ? (lang === 'de' ? 'Jahrhundert-Talent ' : lang === 'es' ? 'Talento Generacional ' : 'Generational Talent ')
        : type === 'top_prospect'
        ? (lang === 'de' ? 'Top-Talent ' : lang === 'es' ? 'Joven Perla ' : 'Top Prospect ')
        : (lang === 'de' ? 'Lokaltalent ' : lang === 'es' ? 'Talento Local ' : 'Local Talent ');

    if (Math.random() < rejectionChance) {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          budget: prev.budget - cost,
          youthSpend: (prev.youthSpend || 0) + cost,
          youthScoutedThisSeason: (prev.youthScoutedThisSeason || 0) + 1,
        };
        latestGameStateRef.current = next;
        return next;
      });

      showToast(
        lang === 'de'
          ? `TALENT-ABSAGE! ${name} hat dein Angebot abgelehnt! Gebhr verloren (-${formatMoney(cost)}).`
          : `ACADEMY OFFER REJECTED! ${name} declined! Scout fee lost (-${formatMoney(cost)}).`,
        'error'
      );
      return;
    }

    const positions: ('GK' | 'DEF' | 'MID' | 'FWD')[] = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD'];
    const position = positions[Math.floor(Math.random() * positions.length)];
    const age = Math.floor(Math.random() * 4) + 15;

    let nationality = gameState.club.country || 'GER';
    if (Math.random() < 0.15) {
      const foreignNations = ['FRA', 'BRA', 'ARG', 'ENG', 'ESP', 'POR', 'NED', 'CRO', 'JPN', 'USA'];
      nationality = foreignNations[Math.floor(Math.random() * foreignNations.length)];
    }

    const playstyles = {
      GK: ['Shot Stopper', 'Sweeper Keeper', 'Penalty Specialist', 'Reflex Expert'],
      DEF: ['Ball-Playing Defender', 'No-Nonsense', 'Attacking Fullback', 'Libero'],
      MID: ['Box-to-Box', 'Deep-Lying Playmaker', 'Mezzala', 'Ball Winner', 'Advanced Playmaker'],
      FWD: ['Poacher', 'Target Man', 'False 9', 'Inside Forward', 'Speedster']
    };
    const styles = playstyles[position];
    const playstyle = styles[Math.floor(Math.random() * styles.length)];

    const prospect: YouthProspect = {
      id: Math.random().toString(36).substring(2, 9),
      name,
      timer,
      boost,
      type,
      position,
      age,
      nationality,
      playstyle,
      status: 'incubating',
    };

    setGameState((prev) => {
      if (!prev) return prev;
      const prevAcadLvl = Math.max(1, Math.min(5, prev.club.academyLevel || 1));
      const prevScoutCap = getAcademyScoutCap(prevAcadLvl);
      const prevMaxCap = getIncubatorCapacity(prevAcadLvl);
      if ((prev.youthScoutedThisSeason || 0) >= prevScoutCap) return prev;
      if ((prev.youthPipeline || []).length >= prevMaxCap) return prev;
      const next = {
        ...prev,
        budget: prev.budget - cost,
        youthSpend: (prev.youthSpend || 0) + cost,
        youthScoutedThisSeason: (prev.youthScoutedThisSeason || 0) + 1,
        youthPipeline: [...(prev.youthPipeline || []), prospect],
      };
      latestGameStateRef.current = next;
      return next;
    });

    if (boost >= 4) {
      setPlayerRevealData({ ovr: boost, cost: 0, isStar: false, name: prospect.name, nationality: prospect.nationality, position: prospect.position, cardType: 'youth' });
    } else {
      showToast(
        lang === 'de'
          ? `Talent aufgenommen: ${name} (${typeStr})!`
          : `Prospect recruited: ${name} (${typeStr})!`,
        type === 'generational' ? 'success' : 'info'
      );
    }
  };

  const handleProtectYouth = (id: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const targetProspect = (latest.youthPipeline || []).find(y => y.id === id);
    if (!targetProspect || targetProspect.isProtected) return;
    const cost = getLeagueScaledVal(latest.club.tier, 25000, latest.club.country);
    if (!canAffordWithCreditLimit(cost)) return;

    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      youthPipeline: latest.youthPipeline.map(y => y.id === id ? { ...y, isProtected: true } : y)
    };
    latestGameStateRef.current = next;
    setGameState(next);
    showToast(lang === 'de' ? `Talent geschützt (-${formatMoney(cost, latest.club.country)}).` : `Prospect protected (-${formatMoney(cost, latest.club.country)}).`, 'success');
  };

  return {
    handleGraduateYouth,
    handleSignVeteranRinger,
    handleStartYouthChampionship,
    handleOpenYouthChampionship,
    handleYouthTournamentVictory,
    handlePullYouthEarly,
    handleYouthAcademy,
    handleProtectYouth,
  };
}
