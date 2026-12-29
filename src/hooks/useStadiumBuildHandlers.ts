import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Club, GameState, Language, StadiumPolicy } from '../types';
import {
  formatMoney,
  formatNum,
  getCountryMult,
  getCreditLimit as getCreditLimitConst,
  isReserveClub,
} from '../data/gameConstants';
import { evaluateFacilityUpgradeGuard } from '../engine/actionGuards';
import { applyFacilityUpgradeToBoardVision } from '../engine/boardVisionEngine';
import {
  computeStadiumPolicyOvrTransition,
  matchesClubSafely,
} from '../engine/facilityHelpers';
import {
  applyLateEraChoice,
  computeStadiumRefurbCostK,
} from '../engine/lateEraEventsEngine';
import { refreshOldestCoreSlot } from '../engine/squadCoreEngine';
import { recordOvrHistoryEntry } from '../engine/ovrAndYouthHelpers';
import {
  type FanCultureInvestmentLevel,
  getFanCultureInvestmentCostK,
  getFanCultureInvestmentProfile,
  normalizeFanCultureInvestment,
} from '../engine/fanCultureInvestment';
import { trackEvent } from '../analytics';

export interface UseStadiumBuildHandlersDeps {
  gameState: GameState | null;
  latestGameStateRef: MutableRefObject<GameState | null>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setClubsDb: Dispatch<SetStateAction<Club[]>>;
  setShowNewBuildModal: Dispatch<SetStateAction<boolean>>;
  setShowStadiumModal: Dispatch<SetStateAction<boolean>>;
  lang: Language | string;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustFans: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useStadiumBuildHandlers({
  gameState,
  latestGameStateRef,
  setGameState,
  setClubsDb,
  setShowNewBuildModal,
  setShowStadiumModal,
  lang,
  adjustBudget,
  adjustFans,
  showToast,
}: UseStadiumBuildHandlersDeps) {
  const handleNewBuild = (seats: number, cost: number, fanBoost: number, bundle?: { academyLevel: number; medicalLevel: number }) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateFacilityUpgradeGuard(latest, 'stadium', cost, creditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Stadium project unavailable!', 'warning');
      return;
    }

    const builtFanBase = adjustFans(latest.club.fanBase || 0, fanBoost);
    let nextVision = latest.boardVision
      ? applyFacilityUpgradeToBoardVision(latest.boardVision, 'stadium')
      : undefined;
    if (bundle && nextVision) {
      if (bundle.academyLevel > (latest.club.academyLevel || 1)) {
        nextVision = applyFacilityUpgradeToBoardVision(nextVision, 'academy', bundle.academyLevel);
      }
      if (bundle.medicalLevel > (latest.club.medicalLevel || 1)) {
        nextVision = applyFacilityUpgradeToBoardVision(nextVision, 'medical');
      }
    }
    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      facilitySpend: (latest.facilitySpend || 0) + cost,
      stadiumExpandedThisSeason: (latest.stadiumExpandedThisSeason || 0) + 1,
      facilitiesUpgradedThisSeason: (latest.facilitiesUpgradedThisSeason || 0) + 1,
      stadiumCondition: 100,
      lastStadiumRefurbYear: latest.year,
      boardVision: nextVision || latest.boardVision,
      club: {
        ...latest.club,
        stadium: seats,
        fanBase: builtFanBase,
        ...(bundle ? {
          academyLevel: Math.max(latest.club.academyLevel || 1, bundle.academyLevel),
          medicalLevel: Math.max(latest.club.medicalLevel || 1, bundle.medicalLevel)
        } : {})
      }
    };
    latestGameStateRef.current = next;
    setGameState(next);

    setClubsDb((prevDb) =>
      prevDb.map((c) =>
        matchesClubSafely(c, latest.club)
          ? {
              ...c,
              stadium: seats,
              fanBase: builtFanBase,
              ...(bundle ? {
                academyLevel: Math.max(c.academyLevel || 1, bundle.academyLevel),
                medicalLevel: Math.max(c.medicalLevel || 1, bundle.medicalLevel)
              } : {})
            }
          : c
      )
    );
    trackEvent('stadium_built', { new_capacity: seats, cost });
    showToast(`New Mega-Project constructed! (${formatNum(seats)} seats)`, 'success');
    setShowNewBuildModal(false);
  };

  const handleStadiumExpand = (seats: number, cost: number, fanBoost: number) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateFacilityUpgradeGuard(latest, 'stadium', cost, creditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Stadium expansion unavailable!', 'warning');
      return;
    }

    const nextStadiumSize = latest.club.stadium + seats;
    const nextFans = adjustFans(latest.club.fanBase || 0, fanBoost);
    const nextVision = latest.boardVision
      ? applyFacilityUpgradeToBoardVision(latest.boardVision, 'stadium')
      : undefined;
    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      facilitySpend: (latest.facilitySpend || 0) + cost,
      stadiumExpandedThisSeason: (latest.stadiumExpandedThisSeason || 0) + 1,
      facilitiesUpgradedThisSeason: (latest.facilitiesUpgradedThisSeason || 0) + 1,
      stadiumCondition: 100,
      lastStadiumRefurbYear: latest.year,
      boardVision: nextVision || latest.boardVision,
      club: {
        ...latest.club,
        stadium: nextStadiumSize,
        fanBase: nextFans,
      }
    };
    latestGameStateRef.current = next;
    setGameState(next);

    setClubsDb((prevDb) =>
      prevDb.map((c) =>
        matchesClubSafely(c, latest.club)
          ? { ...c, stadium: nextStadiumSize, fanBase: nextFans }
          : c
      )
    );
    trackEvent('stadium_expanded', { seats_added: seats, cost });
    showToast(
      lang === 'de'
        ? `Stadionausbau erfolgreich! +${formatNum(seats)} Plaetze & +${formatNum(fanBoost)} neue Fans.`
        : `Stadium expansion successful! +${formatNum(seats)} seats & +${formatNum(fanBoost)} new fans.`,
      'success'
    );
  };

  const handlePerformStadiumExpansion = (seats: number, cost: number, fanBoost: number) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const creditLimit = getCreditLimitConst(latest.club.tier, latest.club.country || 'GER');
    const preGuard = evaluateFacilityUpgradeGuard(latest, 'stadium', cost, creditLimit);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Stadium expansion allowed only once per season!', 'warning');
      return;
    }

    const finalStadium = latest.club.stadium + seats;
    const finalFanBase = adjustFans(
      latest.club.fanBase || Math.floor(latest.club.stadium * 0.7),
      fanBoost
    );
    const nextVision = latest.boardVision
      ? applyFacilityUpgradeToBoardVision(latest.boardVision, 'stadium')
      : undefined;

    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -cost),
      facilitySpend: (latest.facilitySpend || 0) + cost,
      stadiumExpandedThisSeason: (latest.stadiumExpandedThisSeason || 0) + 1,
      facilitiesUpgradedThisSeason: (latest.facilitiesUpgradedThisSeason || 0) + 1,
      stadiumCondition: 100,
      lastStadiumRefurbYear: latest.year,
      boardVision: nextVision || latest.boardVision,
      club: {
        ...latest.club,
        stadium: finalStadium,
        fanBase: finalFanBase,
      },
    };
    latestGameStateRef.current = next;
    setGameState(next);

    setClubsDb((prevDb) =>
      prevDb.map((c) =>
        matchesClubSafely(c, latest.club)
          ? { ...c, stadium: finalStadium, fanBase: finalFanBase }
          : c
      )
    );

    setShowStadiumModal(false);
    trackEvent('stadium_expanded', {
      seats_added: seats,
      new_capacity: finalStadium,
      cost,
      tier: latest.club.tier,
      country: latest.club.country,
    });

    showToast(
      lang === 'de'
        ? `Stadion erweitert! +${seats.toLocaleString()} Plaetze (-${formatMoney(cost, latest.club.country)}).`
        : `Stadium expanded! +${seats.toLocaleString()} seats (-${formatMoney(cost, latest.club.country)}).`,
      'success'
    );
  };

  const handleRefurbishStadium = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const condition = typeof latest.stadiumCondition === 'number' ? latest.stadiumCondition : 100;
    if (condition >= 95) {
      showToast('Stadium condition is already near pristine.', 'info');
      return;
    }
    const costK = computeStadiumRefurbCostK({
      stadium: latest.club.stadium || 25000,
      tier: latest.club.tier || 1,
      country: latest.club.country,
      condition,
    });
    const creditLimit = getCreditLimitConst(latest.club.tier || 1, latest.club.country || 'GER');
    if (latest.budget - costK < -creditLimit) {
      showToast(`Insufficient funds for refurbishment (${formatMoney(costK, latest.club.country)}).`, 'warning');
      return;
    }
    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, -costK),
      facilitySpend: (latest.facilitySpend || 0) + costK,
      stadiumCondition: 100,
      lastStadiumRefurbYear: latest.year,
      club: {
        ...latest.club,
        morale: Math.min(100, (latest.club.morale ?? 80) + 3),
      },
    };
    latestGameStateRef.current = next;
    setGameState(next);
    trackEvent('stadium_refurbished', { cost: costK, prev_condition: condition });
    showToast(`Arena refurbished to 100% (-${formatMoney(costK, latest.club.country)}).`, 'success');
  };

  const handleResolveLateEraEvent = (choiceId: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || !latest.activeLateEraEvent) return;
    const activeEvt = latest.activeLateEraEvent;
    const outcome = applyLateEraChoice(latest, activeEvt as any, choiceId);

    const nextOvr = Math.max(40, Math.min(99, (latest.club.baseOvr || 70) + outcome.ovrDelta));
    const nextMorale = Math.max(0, Math.min(100, (latest.club.morale ?? 80) + outcome.moraleDelta));
    const nextFans = Math.max(500, (latest.club.fanBase || 0) + outcome.fanDelta);
    const nextPressure = Math.max(0, Math.min(100, (latest.mediaPressure ?? 0) + outcome.pressureDelta));
    const nextRep = Math.max(0, Math.min(100, (latest.reputation || 50) + outcome.reputationDelta));
    const nextImpact = Math.max(0, Math.min(100, (latest.clubImpactScore ?? 50) + outcome.boardTrustDelta));

    let nextSurge = latest.rivalSurge ? { ...latest.rivalSurge } : null;
    if (outcome.rivalSurgeAdjust === 'countered' && nextSurge) {
      const reducedBoost = Math.max(1, nextSurge.ovrBoost - 1);
      const boostDelta = nextSurge.ovrBoost - reducedBoost;
      nextSurge = { ...nextSurge, ovrBoost: reducedBoost };
      if (boostDelta > 0) {
        const surgeClubId = nextSurge.clubId;
        setClubsDb((prevDb) =>
          prevDb.map((c) =>
            c.id === surgeClubId
              ? { ...c, baseOvr: Math.max(40, (c.baseOvr || 70) - boostDelta) }
              : c
          )
        );
      }
    } else if (outcome.rivalSurgeAdjust === 'cleared') {
      nextSurge = null;
    }

    const nextClubCore = outcome.refreshCoreSlot
      ? refreshOldestCoreSlot(latest.clubCore, latest.club, latest.year).nextCore
      : latest.clubCore;

    const prevHist = Array.isArray(latest.lateEraEventHistory) ? latest.lateEraEventHistory : [];
    const next: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, outcome.budgetDeltaK),
      reputation: nextRep,
      mediaPressure: nextPressure,
      clubImpactScore: nextImpact,
      ownership: outcome.ownershipUpdate ?? latest.ownership,
      stadiumCondition: outcome.stadiumCondition ?? latest.stadiumCondition,
      lastStadiumRefurbYear: outcome.lastStadiumRefurbYear ?? latest.lastStadiumRefurbYear,
      stadiumNamingRights:
        outcome.namingRightsUpdate !== undefined
          ? outcome.namingRightsUpdate
          : latest.stadiumNamingRights,
      rivalSurge: nextSurge,
      clubCore: nextClubCore,
      activeLateEraEvent: null,
      lastLateEraEventYear: latest.year,
      lateEraEventHistory: [
        ...prevHist,
        {
          year: latest.year,
          type: activeEvt.type,
          title: activeEvt.title,
          choiceLabel: outcome.choiceLabel,
          summary: outcome.summaryText,
        },
      ].slice(-20),
      club: {
        ...latest.club,
        baseOvr: nextOvr,
        morale: nextMorale,
        fanBase: nextFans,
      },
    };
    latestGameStateRef.current = next;
    setGameState(next);
    if (outcome.ovrDelta !== 0 || outcome.fanDelta !== 0) {
      setClubsDb((prevDb) =>
        prevDb.map((c) =>
          matchesClubSafely(c, latest.club)
            ? { ...c, baseOvr: nextOvr, fanBase: nextFans }
            : c
        )
      );
    }
    trackEvent('late_era_decision', { event_type: activeEvt.type, choice_id: choiceId });
    showToast(outcome.summaryText, 'success');
  };

  const handleSelectStadiumPolicy = (policy: StadiumPolicy) => {
    setGameState(prev => {
      if (!prev) return prev;
      const prevPolicy = prev.stadiumPolicy || 'balanced';
      if (prevPolicy === policy) return prev;

      const transition = computeStadiumPolicyOvrTransition(
        prev.club.baseOvr,
        prevPolicy,
        policy,
        prev.ultrasOvrBonusDelta
      );
      const newBaseOvr = transition.newBaseOvr;

      const next = {
        ...prev,
        stadiumPolicy: policy,
        ultrasOvrBonusDelta: transition.nextUltrasOvrBonusDelta,
        ovrHistory:
          transition.delta !== 0
            ? recordOvrHistoryEntry(
                prev.ovrHistory,
                prev.year,
                transition.delta,
                transition.delta > 0
                  ? 'Stadium Strategy: Ultras First'
                  : 'Left Ultras First Strategy'
              )
            : prev.ovrHistory,
        club: {
          ...prev.club,
          baseOvr: newBaseOvr,
          ovr: newBaseOvr,
        },
        maxOvrCap: Math.max(prev.maxOvrCap || 0, newBaseOvr),
      };
      latestGameStateRef.current = next;
      return next;
    });

    const policyMessages: Record<StadiumPolicy, { en: string; de: string }> = {
      balanced: {
        en: 'Stadium Strategy: Balanced Tradition. Equilibrium maintained across all stands with normal events.',
        de: 'Stadion-Strategie: Ausgewogene Tradition. Harmonische Ränge & normale Events.',
      },
      ultras: {
        en: 'Stadium Strategy: Ultras First! +1 Squad OVR, faster ultra-section growth, pyro & full curva vibrancy (faces more budget events).',
        de: 'Stadion-Strategie: Ultras First! +1 Kader-GES & Hexenkessel (mehr Budget-Events).',
      },
      commercial: {
        en: 'Stadium Strategy: Executive Hospitality! +18% Matchday & VIP Revenue (smaller ultra section & more frequent boycotts).',
        de: 'Stadion-Strategie: VIP-Hospitality! +18% Spieltags- & Logeneinnahmen (mehr Ultras-Events).',
      },
      family: {
        en: 'Stadium Strategy: Grassroots & Family! +10% Youth Graduate Bonus, +25% Fan Growth & gradual ultra-section growth (normal events).',
        de: 'Stadion-Strategie: Familien- & Nachwuchsfokus! +10% Jugend-Erfolgsbonus & +25% Fan-Wachstum.',
      },
    };

    const isUltraStrikeBlocking =
      policy === 'ultras' && latestGameStateRef.current?.activeRareStadiumEvent?.type === 'ultra_strike';
    const msg = policyMessages[policy];
    showToast(
      isUltraStrikeBlocking
        ? 'Stadium Strategy: Ultras First selected — note that the +1 Squad OVR bonus remains suspended this season due to the active Ultra Strike.'
        : (lang === 'de' ? msg.de : msg.en),
      isUltraStrikeBlocking ? 'info' : 'success'
    );
  };

  const handleSelectFanCultureInvestment = (level: FanCultureInvestmentLevel) => {
    const normalized = normalizeFanCultureInvestment(level);
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    if (normalizeFanCultureInvestment(cur.fanCultureInvestment) === normalized) return;

    setGameState((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        fanCultureInvestment: normalized,
      };
      latestGameStateRef.current = next;
      return next;
    });

    const profile = getFanCultureInvestmentProfile(normalized);
    const annualCostK = getFanCultureInvestmentCostK(
      normalized,
      cur.club.tier || 5,
      cur.club.country || 'GER',
      isReserveClub(cur.club.name),
      getCountryMult(cur.club.country || 'GER')
    );
    const costLabel =
      annualCostK > 0
        ? ` (${formatMoney(annualCostK, cur.club.country)}/yr)`
        : ' (Baseline)';
    trackEvent('fan_culture_investment_selected', {
      level: normalized,
      tier: cur.club.tier,
      country: cur.club.country,
    });
    showToast(
      `Fan Culture Investment: ${profile.label}${costLabel} — ${profile.summary}.`,
      'success'
    );
  };

  const handleToggleVipHospitality = () => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    const currentlyActive = Boolean(cur.vipHospitality || cur.stadiumPolicy === 'commercial');
    const nextVip = !currentlyActive;

    setGameState((prev) => {
      if (!prev) return prev;
      const prevPolicy = prev.stadiumPolicy || 'balanced';
      const nextPolicy = !nextVip && prevPolicy === 'commercial' ? 'balanced' : prevPolicy;
      const updated: GameState = {
        ...prev,
        vipHospitality: nextVip,
        stadiumPolicy: nextPolicy,
      };
      latestGameStateRef.current = updated;
      return updated;
    });

    showToast(
      nextVip
        ? cur.stadiumPolicy === 'ultras'
          ? 'VIP Hospitality Suites activated alongside Ultras First (+18% Matchday Cash)!'
          : 'VIP Hospitality Suites activated (+18% Matchday Cash)!'
        : 'VIP Hospitality Suites deactivated.',
      nextVip ? 'success' : 'info'
    );
  };

  return {
    handleNewBuild,
    handleStadiumExpand,
    handlePerformStadiumExpansion,
    handleRefurbishStadium,
    handleResolveLateEraEvent,
    handleSelectStadiumPolicy,
    handleSelectFanCultureInvestment,
    handleToggleVipHospitality,
  };
}
