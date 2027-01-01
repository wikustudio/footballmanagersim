import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Club, GameEvent, GameState, Language, TransferSaga } from '../types';
import {
  calculateClubFinancials,
  formatMoney,
  getCreditLimit as getCreditLimitConst,
  getLeagueInfo,
  getLeagueScaledVal,
  getMaxTier,
} from '../data/gameConstants';
import { recordOvrHistoryEntry } from '../engine/ovrAndYouthHelpers';
import { applySeasonWrapupResetState } from '../engine/seasonWrapupLifecycle';
import { getClubGovernanceModel } from '../engine/macroRealismEngine';
import { getWonderkidBuyerName } from '../engine/realismAndFlowRules';
import { ensureClubCore } from '../engine/squadCoreEngine';
import { generateTransferSaga } from '../engine/transferSagaEngine';
import {
  getEligibleNationalOffers,
  isDirectorWorldCupEligible,
  isWorldCupYear,
} from '../engine/internationalEngine';
import { safeSaveGameState } from '../utils/storageManager';
import type { OffSeasonEvent } from '../components/OffSeasonEventModal';
import type { InlineSimState } from '../components/WorkspaceTabs';
import { generateJobOffers } from './useCareerJobHandlers';

export interface UseSeasonLifecycleHandlersDeps {
  gameState: GameState | null;
  clubsDb: Club[];
  seasonFinishData: any;
  pendingEvent: GameEvent | null;
  eventQueue: GameEvent[];
  lang: Language | string;
  isModActive: boolean;
  localStorageKey: string;
  latestGameStateRef: MutableRefObject<GameState | null>;
  seasonFinishClosingRef: MutableRefObject<boolean>;
  simOverlayCompleteResolveRef: MutableRefObject<(() => void) | null>;
  inlineSimCompletedRef: MutableRefObject<boolean>;
  midSeasonCloseConsumedRef: MutableRefObject<boolean>;
  careerSessionIdRef: MutableRefObject<number>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setSeasonFinishData: Dispatch<SetStateAction<any>>;
  setShowLeagueModal: Dispatch<SetStateAction<boolean>>;
  setShowMidSeasonModal: Dispatch<SetStateAction<boolean>>;
  setShowMidSeasonDilemmaModal: Dispatch<SetStateAction<boolean>>;
  setShowWinterCampModal: Dispatch<SetStateAction<boolean>>;
  setShowPressureModal: Dispatch<SetStateAction<boolean>>;
  setShowSimulatingOverlay: Dispatch<SetStateAction<boolean>>;
  setDecisionDay: Dispatch<SetStateAction<any>>;
  setCupRun: Dispatch<SetStateAction<any>>;
  setInlineSim: Dispatch<SetStateAction<InlineSimState>>;
  setInternationalTournament: Dispatch<SetStateAction<any>>;
  setOffSeasonEvent: Dispatch<SetStateAction<OffSeasonEvent | null>>;
  setActiveTransferSaga: Dispatch<SetStateAction<TransferSaga | null>>;
  triggerScreenTransition: (action: () => void, title?: string, subtitle?: string) => void;
  enqueueEvent: (evt: GameEvent) => void;
  triggerRandomSeasonEvent: (state: GameState) => void;
  getSameTierSagaRivalName: (
    club: Club,
    currentRival?: { id?: number | string; name: string }
  ) => string | undefined;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useSeasonLifecycleHandlers({
  gameState,
  clubsDb,
  seasonFinishData,
  pendingEvent,
  eventQueue,
  lang,
  isModActive,
  localStorageKey,
  latestGameStateRef,
  seasonFinishClosingRef,
  simOverlayCompleteResolveRef,
  inlineSimCompletedRef,
  midSeasonCloseConsumedRef,
  careerSessionIdRef,
  setGameState,
  setSeasonFinishData,
  setShowLeagueModal,
  setShowMidSeasonModal,
  setShowMidSeasonDilemmaModal,
  setShowWinterCampModal,
  setShowPressureModal,
  setShowSimulatingOverlay,
  setDecisionDay,
  setCupRun,
  setInlineSim,
  setInternationalTournament,
  setOffSeasonEvent,
  setActiveTransferSaga,
  triggerScreenTransition,
  enqueueEvent,
  triggerRandomSeasonEvent,
  getSameTierSagaRivalName,
  adjustBudget,
  adjustOvr,
  showToast,
}: UseSeasonLifecycleHandlersDeps) {
  const handleRenewCoachInFinish = (years: number) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const targetCoach = latest.currentCoach || seasonFinishData?.coachAtStartOfSim;
    if (!targetCoach) return;
    const currentContract = Math.max(0, targetCoach.contractYearsLeft || 0);
    if (currentContract >= 5) {
      showToast('Maximum contract length reached (5 years)!', 'error');
      return;
    }
    const actualYearsToAdd = Math.min(years, 5 - currentContract);
    if (actualYearsToAdd <= 0) {
      showToast('Maximum contract length reached (5 years)!', 'error');
      return;
    }
    // 1x annual salary as an agent renewal fee (matches market modal signing fee, avoiding double-charging annual wage)
    const renewCost = targetCoach.cost;
    if (
      latest.budget - renewCost <
      -getCreditLimitConst(latest.club.tier, latest.club.country || 'GER')
    ) {
      showToast('Insufficient budget for contract renewal!', 'error');
      return;
    }
    const newTotalYears = Math.min(5, currentContract + actualYearsToAdd);

    setGameState((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, club: { ...prev.club } };
      const wasEjected = !updated.currentCoach;
      if (wasEjected) {
        const preRenewOvr = updated.club.baseOvr;
        updated.club.baseOvr = adjustOvr(updated.club.baseOvr, targetCoach.ovrBoost);
        updated.club.ovr = updated.club.baseOvr;
        const actualRenewBoost = updated.club.baseOvr - preRenewOvr;
        updated.currentCoach = {
          ...targetCoach,
          contractYearsLeft: newTotalYears,
          appliedOvrBoost: actualRenewBoost,
          extendedThisSeason: true,
        } as any;
        updated.lastOvr = updated.club.baseOvr;
        updated.ovrHistory = recordOvrHistoryEntry(
          updated.ovrHistory,
          updated.year,
          actualRenewBoost,
          `Renewed Head Coach: ${targetCoach.name}`
        );
      } else {
        updated.currentCoach = {
          ...updated.currentCoach,
          contractYearsLeft: newTotalYears,
          extendedThisSeason: true,
        } as any;
      }
      updated.budget = adjustBudget(updated.budget, -renewCost);
      if (updated.pendingSeasonFinishData) {
        const updatedFinishCoach = updated.pendingSeasonFinishData.coachAtStartOfSim
          ? {
              ...updated.pendingSeasonFinishData.coachAtStartOfSim,
              contractYearsLeft: newTotalYears,
            }
          : undefined;
        updated.pendingSeasonFinishData = {
          ...updated.pendingSeasonFinishData,
          coachAtStartOfSim: updatedFinishCoach,
          endBudget: updated.budget,
          newBaseOvr: updated.club.baseOvr,
        };
      }
      latestGameStateRef.current = updated;
      safeSaveGameState(localStorageKey, updated);
      return updated;
    });

    setSeasonFinishData((prev: any) => {
      if (!prev) return prev;
      const updatedCoach = prev.coachAtStartOfSim
        ? { ...prev.coachAtStartOfSim, contractYearsLeft: newTotalYears }
        : undefined;
      const wasEjectedInFinish = !gameState?.currentCoach;
      return {
        ...prev,
        coachAtStartOfSim: updatedCoach,
        endBudget:
          (typeof prev.endBudget === 'number' ? prev.endBudget : gameState.budget) - renewCost,
        newBaseOvr:
          wasEjectedInFinish && typeof prev.newBaseOvr === 'number'
            ? adjustOvr(prev.newBaseOvr, targetCoach.ovrBoost)
            : prev.newBaseOvr,
      };
    });

    showToast(
      lang === 'de'
        ? `Vertrag verlängert! (${newTotalYears} Jahre Gesamt)`
        : `Contract renewed! (${newTotalYears} years total)`,
      'success'
    );
  };

  const handleCloseSeasonFinish = () => {
    if (seasonFinishClosingRef.current) return;
    seasonFinishClosingRef.current = true;
    try {
      setShowLeagueModal(false);
      setShowMidSeasonModal(false);
      setShowMidSeasonDilemmaModal(false);
      setShowWinterCampModal(false);
      setShowPressureModal(false);
      setShowSimulatingOverlay(false);
      setDecisionDay(null);
      setCupRun(null);
      simOverlayCompleteResolveRef.current = null;
      inlineSimCompletedRef.current = false;
      midSeasonCloseConsumedRef.current = false;

      const finishSnapshot =
        seasonFinishData ||
        latestGameStateRef.current?.pendingSeasonFinishData ||
        gameState?.pendingSeasonFinishData;
      const liveStateSnap = latestGameStateRef.current || gameState;
      if (!finishSnapshot || !liveStateSnap) {
        setSeasonFinishData(null);
        return;
      }
      if (finishSnapshot.isPostWorldCupRecap) {
        setGameState((prev) => {
          if (!prev) return prev;
          const cleared = { ...prev, pendingSeasonFinishData: null };
          latestGameStateRef.current = cleared;
          return cleared;
        });
        setSeasonFinishData(null);
        window.scrollTo(0, 0);
        return;
      }
      setGameState((prev) => {
        if (!prev) return prev;
        const next = applySeasonWrapupResetState(prev, finishSnapshot);
        latestGameStateRef.current = next;
        return next;
      });
      setInlineSim((prev) => ({
        ...prev,
        active: false,
        currentIdx: 0,
        startIdx: 0,
        targetEndIdx: 0,
        isSecondHalf: false,
        subTick: 0,
        schedule: [],
      }));
      const prevTier = finishSnapshot.tier;
      const nextTier =
        finishSnapshot.nextTier !== undefined
          ? finishSnapshot.nextTier
          : finishSnapshot.nextLeague !== undefined
          ? finishSnapshot.nextLeague
          : Math.max(1, prevTier - (finishSnapshot.pos <= 2 && prevTier > 1 ? 1 : 0));
      const isPromoted = nextTier < prevTier;
      const isSacked = finishSnapshot.isSackedRelegation;

      // If the head coach's contract expired and wasn't renewed in the Season Finish modal, they depart
      const latestSnap = latestGameStateRef.current || liveStateSnap;
      const wasCoachExpired =
        finishSnapshot.coachAtStartOfSim &&
        (finishSnapshot.coachAtStartOfSim.contractYearsLeft ?? 0) <= 0;
      if (wasCoachExpired && !latestSnap.currentCoach) {
        const coachName = finishSnapshot.coachAtStartOfSim.name;
        showToast(
          lang === 'de'
            ? `Vertrag von Cheftrainer ${coachName} ist ausgelaufen.`
            : `Head Coach ${coachName}'s contract has expired.`,
          'info'
        );
      } else if (latestSnap.currentCoach && (latestSnap.currentCoach.contractYearsLeft ?? 0) <= 0) {
        const coachName = latestSnap.currentCoach.name;
        setGameState((prev) => {
          if (!prev || !prev.currentCoach) return prev;
          const updated = { ...prev, club: { ...prev.club } };
          const preExpireOvr = updated.club.baseOvr;
          const boostToRemove =
            updated.currentCoach.appliedOvrBoost ?? updated.currentCoach.ovrBoost ?? 0;
          updated.club.baseOvr = adjustOvr(updated.club.baseOvr, -boostToRemove);
          updated.club.ovr = updated.club.baseOvr;
          updated.ovrHistory = recordOvrHistoryEntry(
            updated.ovrHistory,
            updated.year,
            updated.club.baseOvr - preExpireOvr,
            `Coach Contract Expired: ${coachName}`
          );
          updated.currentCoach = undefined;
          latestGameStateRef.current = updated;
          return updated;
        });
        showToast(
          lang === 'de'
            ? `Vertrag von Cheftrainer ${coachName} ist ausgelaufen.`
            : `Head Coach ${coachName}'s contract has expired.`,
          'info'
        );
      }

      triggerScreenTransition(
        () => {
          setSeasonFinishData(null);
          window.scrollTo(0, 0);
        },
        'Advancing Season...',
        'Updating Ledger & League Tables'
      );

      // Toast for winning a league or getting promoted as runner-up
      if (!isSacked) {
        const countryCode = liveStateSnap.club.country || 'GER';
        const leagueName = getLeagueInfo(prevTier, countryCode).name;
        const nextLeagueName = getLeagueInfo(nextTier, countryCode).name;

        if (finishSnapshot.pos === 1) {
          showToast(
            lang === 'de'
              ? `Meister! ${finishSnapshot.clubName} krönt sich zum Champion der ${leagueName}!`
              : `League Champions! ${finishSnapshot.clubName} crowned Champions of ${leagueName}!`,
            'success'
          );
        } else if (isPromoted && finishSnapshot.pos === 2) {
          showToast(
            lang === 'de'
              ? `Vizemeister-Aufstieg! ${finishSnapshot.clubName} steigt als Tabellenzweiter in die ${nextLeagueName} auf!`
              : `Promoted as Runner-Up! ${finishSnapshot.clubName} finishes 2nd and ascends to ${nextLeagueName}!`,
            'success'
          );
        } else if (isPromoted) {
          showToast(
            lang === 'de'
              ? `Aufstieg! ${finishSnapshot.clubName} steigt in die ${nextLeagueName} auf!`
              : `Promotion Secured! ${finishSnapshot.clubName} ascends to ${nextLeagueName}!`,
            'success'
          );
        }
      }
      if (isSacked) {
        if (
          liveStateSnap.pendingForcedEvent &&
          liveStateSnap.pendingForcedEvent.type === 'job_offer'
        ) {
          const forcedEvt = { ...liveStateSnap.pendingForcedEvent };
          setGameState((prev) => {
            if (!prev) return prev;
            const next = { ...prev, pendingForcedEvent: undefined };
            latestGameStateRef.current = next;
            return next;
          });
          enqueueEvent(forcedEvt);
          return;
        }
        const hasForcedJobEvent = (eventQueue || []).some(
          (e) => e.type === 'job_offer' && e.isForced
        );
        if (!hasForcedJobEvent) {
          const isTier1Only = getMaxTier(liveStateSnap.club.country || 'GER', clubsDb) === 1;
          const marketOffers = (generateJobOffers(liveStateSnap, clubsDb, 2) || [])
            .filter(Boolean)
            .map((c) => {
              const liveTier =
                liveStateSnap.livingTiers &&
                ((c.id != null ? liveStateSnap.livingTiers[c.id] : undefined) ??
                  (c.name ? liveStateSnap.livingTiers[c.name.toLowerCase().trim()] : undefined));
              return typeof liveTier === 'number' && liveTier >= 1 ? { ...c, tier: liveTier } : c;
            });
          enqueueEvent({
            id: 'sacked_relegation_' + Date.now(),
            type: 'job_offer',
            isForced: true,
            title: {
              en: isTier1Only
                ? 'Relieved of Duties · Bottom 3 Dismissal'
                : 'Relieved of Duties · Relegation Dismissal',
              de: isTier1Only
                ? 'Vertragsauflösung · Entlassung Plätze 16–18'
                : 'Vertragsauflösung · Abstieg',
            },
            desc: {
              en: isTier1Only
                ? `Following a bottom-3 finish in ${getLeagueInfo(1, liveStateSnap.club.country || 'GER').name}, the board has formally concluded your managerial contract (Immunity Shields offer no protection). The club remains in the league, but you must accept one of the following vacancies:`
                : `Following relegation, the board has formally concluded your managerial contract. Headhunters have secured official contract proposals from interested clubs seeking a manager:`,
              de: isTier1Only
                ? `Nach einem Platz unter den letzten Drei in der ${getLeagueInfo(1, liveStateSnap.club.country || 'GER').name} wurdest du fristlos entlassen (Schilde wirkungslos). Wähle eine neue Herausforderung:`
                : `Nach dem Abstieg wurde dein Vertrag offiziell aufgelöst. Folgende Klubs bieten dir sofort eine neue Chance als Manager:`,
            },
            clubs: marketOffers,
          });
        }
        return;
      }

      const activeSessionId = careerSessionIdRef.current;

      if ((latestSnap as any).pendingRandomEvent) {
        setGameState((prev) => {
          if (!prev) return prev;
          const updated = { ...prev };
          delete (updated as any).pendingRandomEvent;
          latestGameStateRef.current = updated;
          return updated;
        });
        setTimeout(() => {
          if (careerSessionIdRef.current !== activeSessionId || !latestGameStateRef.current) return;
          triggerRandomSeasonEvent(latestGameStateRef.current);
        }, 100);
      }

      if ((liveStateSnap as any).pendingReservePromo) {
        const rawParentClub = clubsDb.find(
          (c) => c.id === (liveStateSnap as any).pendingReservePromo
        );
        if (rawParentClub) {
          const liveParentTier =
            liveStateSnap.livingTiers &&
            ((rawParentClub.id != null ? liveStateSnap.livingTiers[rawParentClub.id] : undefined) ??
              (rawParentClub.name
                ? liveStateSnap.livingTiers[rawParentClub.name.toLowerCase().trim()]
                : undefined));
          const parentFac =
            liveStateSnap.managedClubFacilities?.[String(rawParentClub.id || rawParentClub.name)];
          const parentOvr = rawParentClub.baseOvr || 75;
          const parentFacFloor = rawParentClub.isInsolventGiant
            ? 1
            : parentOvr >= 90
            ? 5
            : parentOvr >= 85
            ? 4
            : parentOvr >= 80
            ? 3
            : parentOvr >= 75
            ? 2
            : 1;
          const parentClub: Club = {
            ...rawParentClub,
            tier:
              typeof liveParentTier === 'number' && liveParentTier >= 1
                ? liveParentTier
                : rawParentClub.tier,
            baseOvr: rawParentClub.baseOvr,
            stadium: Math.max(rawParentClub.stadium || 0, parentFac?.stadium || 0),
            academyLevel: Math.max(
              parentFacFloor,
              rawParentClub.academyLevel || 1,
              parentFac?.academyLevel || 1
            ),
            medicalLevel: Math.max(
              parentFacFloor,
              rawParentClub.medicalLevel || 1,
              parentFac?.medicalLevel || 1
            ),
          };
          setGameState((prev) => {
            if (!prev) return prev;
            const updated = { ...prev };
            delete (updated as any).pendingReservePromo;
            latestGameStateRef.current = updated;
            return updated;
          });
          setTimeout(() => {
            if (careerSessionIdRef.current !== activeSessionId || !latestGameStateRef.current)
              return;
            enqueueEvent({
              id: 'reserve_promo_' + Date.now(),
              type: 'job_offer',
              isForced: false,
              title: {
                en: 'FIRST TEAM CALL-UP!',
                de: 'BEFRDERUNG IN DIE ERSTE MANNSCHAFT!',
              },
              desc: {
                en: `The manager of ${parentClub.name} has been sacked! The board was impressed by your work with the reserves and is offering you the first-team job immediately!`,
                de: `Der Trainer von ${parentClub.name} wurde entlassen! Der Vorstand ist beeindruckt von deiner Arbeit mit der Reserve und bietet dir sofort den Cheftrainer-Posten an!`,
              },
              clubs: [parentClub],
            });
          }, 100);
        }
      }

      // Summer International Tournament Trigger (Every 4 Years: 1950, 1954 ... 2026, 2030, 2034, 2038...)
      const completedSeasonYear = finishSnapshot.year;
      const isInternationalYear = isWorldCupYear(completedSeasonYear);
      const isDirectorEligible = isDirectorWorldCupEligible(
        liveStateSnap.club.tier,
        liveStateSnap.reputation
      );
      const alreadyPlayedThisYear =
        (liveStateSnap.worldCupCampaigns || []).some((c) => c.year === completedSeasonYear) ||
        (liveStateSnap.trophyHistory || []).some(
          (t) => t.year === completedSeasonYear && t.name === 'World Cup'
        );

      if (isInternationalYear && !isSacked && isDirectorEligible && !alreadyPlayedThisYear) {
        const offers = getEligibleNationalOffers(
          liveStateSnap.nationality || liveStateSnap.club.country || 'GER',
          liveStateSnap.reputation || 50,
          completedSeasonYear
        );
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem(`fms_active_wc_state_${completedSeasonYear}`);
          } catch {
            // ignore
          }
        }
        const tournamentPayload = {
          year: completedSeasonYear,
          offeredTeams: offers,
          isFreshInvite: true,
          deferredSeasonFinishData: finishSnapshot,
        };
        setGameState((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            hasBeenWorldCupInvited: true,
            worldCupInvitationsReceived: (prev.worldCupInvitationsReceived || 0) + 1,
            pendingSeasonFinishData: null,
            pendingInternationalTournament: tournamentPayload,
          };
          latestGameStateRef.current = next;
          return next;
        });
        setInternationalTournament(tournamentPayload);
        return; // World Cup is the summer's major event
      } else if (
        isInternationalYear &&
        !isSacked &&
        !isDirectorEligible &&
        !alreadyPlayedThisYear
      ) {
        const reason =
          liveStateSnap.club.tier !== 1
            ? lang === 'de'
              ? 'Nur Erstliga-Manager (Tier 1) mit >80 Ruf erhalten Angebote.'
              : 'Only Tier 1 directors with >80 reputation receive federation offers.'
            : lang === 'de'
            ? `Dein Ruf (${liveStateSnap.reputation || 0}) liegt unter der Hürde von 80.`
            : `Your reputation (${liveStateSnap.reputation || 0}) is below the required 80.`;
        showToast(
          lang === 'de'
            ? `🏆 World Cup ${completedSeasonYear} findet statt! ${reason}`
            : `🏆 World Cup ${completedSeasonYear} is underway! ${reason}`,
          'info'
        );
        return; // World Cup is underway; skip other summer saga popups
      }

      const roll = Math.random();
      const hasQueuedSeasonEvent = Boolean(
        pendingEvent || (eventQueue && eventQueue.length > 0) || liveStateSnap.pendingForcedEvent
      );

      if (!hasQueuedSeasonEvent && isPromoted && prevTier >= 5 && roll < 0.1) {
        setOffSeasonEvent({
          id: 'stadium',
          titleEn: 'Community Effort!',
          titleDe: 'Gemeinschaftsprojekt!',
          descEn:
            'Due to massive fan demand following your promotion, the local community pitched in to build temporary stands! Your stadium capacity is expanded by 2,000 for the upcoming season.',
          descDe:
            'Aufgrund der riesigen Nachfrage nach dem Aufstieg hat die lokale Gemeinde provisorische Tribuenen errichtet! Die Stadionkapazitt erhht sich fuer die kommende Saison um 2.000 Plaetze.',
          options: [
            {
              labelEn: 'Amazing!',
              labelDe: 'Fantastisch!',
              action: () => {
                setGameState((prev) => {
                  if (!prev) return prev;
                  const next = {
                    ...prev,
                    club: { ...prev.club, stadium: prev.club.stadium + 2000 },
                  };
                  latestGameStateRef.current = next;
                  return next;
                });
                setOffSeasonEvent(null);
              },
              bgClass: 'bg-emerald-500 hover:bg-emerald-400 text-black',
            },
          ],
        });
        return;
      }

      const clubGovernanceForTakeover = getClubGovernanceModel({
        country: liveStateSnap.club.country || 'GER',
        clubName: liveStateSnap.club.name,
        ownership: liveStateSnap.ownership,
        isPublic: liveStateSnap.isPublic,
      });
      if (
        !hasQueuedSeasonEvent &&
        !liveStateSnap.billionaireTakeoverYear &&
        !clubGovernanceForTakeover.blocksHostileTakeover &&
        roll > 0.9 &&
        roll < 0.905
      ) {
        setOffSeasonEvent({
          id: 'billionaire',
          titleEn: 'Billionaire Takeover!',
          titleDe: 'Milliardaers-Uebernahme!',
          descEn:
            'A tech billionaire has bought your club! You receive a massive injection of 20 Skill Points and a huge debt-clearing budget! If you do not win a trophy within 2 seasons, they will withdraw their remaining unspent investment.',
          descDe:
            'Ein Tech-Milliardaer hat den Verein gekauft! Du erhaeltst sofort 20 Skillpunkte und ein riesiges, schuldenbefreiendes Budget! Wenn du nicht innerhalb von 2 Saisons einen Titel holst, zieht er sein restliches Kapital wieder ab.',
          options: [
            {
              labelEn: 'Accept the Investment',
              labelDe: 'Investment annehmen',
              action: () => {
                setGameState((prev) => {
                  if (!prev) return prev;
                  const annualWages = calculateClubFinancials({ ...prev, isManaged: true }).wages;
                  const windfall = Math.max(
                    getLeagueScaledVal(prev.club.tier || 1, 500000, prev.club.country || 'GER'),
                    annualWages * 3
                  );
                  const newBudget = Math.max(0, prev.budget || 0) + windfall;
                  const next: GameState = {
                    ...prev,
                    budget: newBudget,
                    club: { ...prev.club, currentBudget: newBudget },
                    seasonsInDebt: 0,
                    bankLoan: undefined,
                    ownership: 'billionaire',
                    skillPoints: (prev.skillPoints || 0) + 20,
                    billionaireTakeoverYear: prev.year,
                  };
                  latestGameStateRef.current = next;
                  return next;
                });
                setOffSeasonEvent(null);
              },
              bgClass: 'bg-amber-100 hover:bg-white text-amber-900',
            },
            {
              labelEn: 'Publicly Back Current Board (Reject Buyout)',
              labelDe: 'Vorstand stützen & Übernahme ablehnen',
              action: () => {
                setGameState((prev) => {
                  if (!prev) return prev;
                  const next = {
                    ...prev,
                    reputation: Math.min(100, (prev.reputation || 50) + 3),
                  };
                  latestGameStateRef.current = next;
                  return next;
                });
                setOffSeasonEvent(null);
              },
              bgClass: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200',
            },
          ],
        });
        return;
      }

      if (!hasQueuedSeasonEvent && roll > 0.95) {
        setOffSeasonEvent({
          id: 'wonderkid',
          titleEn: 'Generational Talent!',
          titleDe: 'Jahrhunderttalent!',
          descEn:
            'A 16-year-old generational talent has emerged from your youth academy. You must make a choice before the season starts:',
          descDe:
            'Ein 16-jhriges Jahrhunderttalent stammt aus deiner eigenen Jugend. Du musst vor Saisonbeginn eine Entscheidung treffen:',
          options: [
            {
              labelEn: 'Integrate into First Team (+3 OVR)',
              labelDe: 'In die 1. Mannschaft integrieren (+3 OVR)',
              action: () => {
                setGameState((prev) => {
                  if (!prev) return prev;
                  const preOvr = prev.club.baseOvr;
                  const newOvr = adjustOvr(preOvr, 3);
                  const next = {
                    ...prev,
                    maxOvrCap: Math.max(prev.maxOvrCap, newOvr),
                    ovrHistory: recordOvrHistoryEntry(
                      prev.ovrHistory,
                      prev.year,
                      newOvr - preOvr,
                      'Generational Talent Integrated'
                    ),
                    club: {
                      ...prev.club,
                      baseOvr: newOvr,
                      ovr: newOvr,
                    },
                  };
                  latestGameStateRef.current = next;
                  return next;
                });
                showToast(
                  lang === 'de'
                    ? 'Jahrhunderttalent integriert! GES +3.'
                    : 'Generational talent integrated! OVR +3.',
                  'success'
                );
                setOffSeasonEvent(null);
              },
              bgClass: 'bg-blue-500 hover:bg-blue-400 text-white mb-2',
            },
            ...(() => {
              const wonderkidBuyer = getWonderkidBuyerName({
                clubName: liveStateSnap.club.name,
                isModActive,
                seed: (liveStateSnap.year || 2026) + (Number(liveStateSnap.club.id) || 0),
              });
              return [
                {
                  labelEn: `Sell to ${wonderkidBuyer} (+5 Skill Points)`,
                  labelDe: `Sell to ${wonderkidBuyer} (+5 Skill Points)`,
                  action: () => {
                    const snapNow = latestGameStateRef.current || liveStateSnap;
                    const saleCash = getLeagueScaledVal(
                      snapNow?.club.tier || 1,
                      80000,
                      snapNow?.club.country || 'GER'
                    );
                    setGameState((prev) => {
                      if (!prev) return prev;
                      const exactCash = getLeagueScaledVal(
                        prev.club.tier || 1,
                        80000,
                        prev.club.country || 'GER'
                      );
                      const next = {
                        ...prev,
                        budget: adjustBudget(prev.budget, exactCash),
                        transferIncome: (prev.transferIncome || 0) + exactCash,
                        skillPoints: (prev.skillPoints || 0) + 5,
                      };
                      latestGameStateRef.current = next;
                      return next;
                    });
                    showToast(
                      `Generational talent sold to ${wonderkidBuyer}! +${formatMoney(saleCash)}, +5 DP.`,
                      'success'
                    );
                    setOffSeasonEvent(null);
                  },
                  bgClass: 'bg-emerald-500 hover:bg-emerald-400 text-black',
                },
              ];
            })(),
          ],
        });
        return;
      }

      if (!isSacked && !hasQueuedSeasonEvent) {
        // Transfer Saga Trigger (~40% chance during standard off-season when no World Cup or off-season event triggered)
        if (Math.random() < 0.4) {
          const rivalName = getSameTierSagaRivalName(liveStateSnap.club, liveStateSnap.currentRival);
          const saga = generateTransferSaga(
            liveStateSnap.club,
            rivalName,
            ensureClubCore(liveStateSnap.clubCore, liveStateSnap.club, liveStateSnap.year)
          );
          setGameState((prev) => {
            if (!prev) return prev;
            const next = { ...prev, activeTransferSaga: saga };
            latestGameStateRef.current = next;
            return next;
          });
          setActiveTransferSaga(saga);
        }
      }
    } finally {
      setTimeout(() => {
        seasonFinishClosingRef.current = false;
      }, 120);
    }
  };

  return {
    handleRenewCoachInFinish,
    handleCloseSeasonFinish,
  };
}
