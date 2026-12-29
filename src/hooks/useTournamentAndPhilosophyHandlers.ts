import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  Club,
  GameEvent,
  GameState,
  Language,
  SupercupResult,
  TransferSaga,
  TransferSagaOption,
  WorldCupCampaignStats,
} from '../types';
import {
  formatMoney,
  isReserveClub,
  MANAGER_SKILLS,
} from '../data/gameConstants';
import { recordOvrHistoryEntry } from '../engine/ovrAndYouthHelpers';
import {
  ensureClubCore,
  refreshOldestCoreSlot,
} from '../engine/squadCoreEngine';
import { buildPostWorldCupSeasonWrapup } from '../engine/seasonWrapupLifecycle';
import { generateTransferSaga } from '../engine/transferSagaEngine';
import { isWorldCupYear } from '../engine/internationalEngine';
import { trackEvent } from '../analytics';

export interface UseTournamentAndPhilosophyHandlersDeps {
  gameState: GameState | null;
  clubsDb: Club[];
  latestGameStateRef: MutableRefObject<GameState | null>;
  careerSessionIdRef: MutableRefObject<number>;
  isSimulatingRef: MutableRefObject<boolean>;
  activeTransferSaga: TransferSaga | null;
  internationalTournament: any;
  pendingEvent: GameEvent | null;
  eventQueue: GameEvent[];
  lang: Language | string;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setShowSupercupModal: Dispatch<SetStateAction<boolean>>;
  setActiveTransferSaga: Dispatch<SetStateAction<TransferSaga | null>>;
  setInternationalTournament: Dispatch<SetStateAction<any>>;
  setSeasonFinishData: Dispatch<SetStateAction<any>>;
  canAffordWithCreditLimit: (cost: number) => boolean;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useTournamentAndPhilosophyHandlers({
  gameState,
  clubsDb,
  latestGameStateRef,
  careerSessionIdRef,
  isSimulatingRef,
  activeTransferSaga,
  internationalTournament,
  pendingEvent,
  eventQueue,
  lang,
  setGameState,
  setShowSupercupModal,
  setActiveTransferSaga,
  setInternationalTournament,
  setSeasonFinishData,
  canAffordWithCreditLimit,
  adjustBudget,
  adjustOvr,
  showToast,
}: UseTournamentAndPhilosophyHandlersDeps) {
  const handleCompleteSupercup = (result: SupercupResult) => {
    setShowSupercupModal(false);
    const latest = latestGameStateRef.current || gameState;
    if (!latest || latest.supercupPlayedYear === latest.year) return;

    const nextTrophyHistory = result.won
      ? [
          {
            year: latest.year,
            clubName: latest.club.name,
            name: result.cupName,
            logo: latest.club.logo,
            color: latest.club.color,
          },
          ...(latest.trophyHistory || []),
        ]
      : latest.trophyHistory;
    const recordedSupercup: SupercupResult = {
      ...result,
      clubId: result.clubId ?? latest.club.id,
      clubName: result.clubName ?? latest.club.name,
    };
    const updated: GameState = {
      ...latest,
      supercupPlayedYear: latest.year,
      supercupHistory: [recordedSupercup, ...(latest.supercupHistory || [])].slice(0, 30),
      budget: adjustBudget(latest.budget, result.prizeK),
      reputation: result.won ? Math.min(100, (latest.reputation || 50) + 2) : latest.reputation,
      club: {
        ...latest.club,
        morale: Math.max(0, Math.min(100, (latest.club.morale ?? 80) + (result.won ? 5 : -2))),
      },
      totals: {
        ...latest.totals,
        trophies: (latest.totals?.trophies || 0) + (result.won ? 1 : 0),
        domTrophies: (latest.totals?.domTrophies || 0) + (result.won ? 1 : 0),
      },
      trophies:
        result.won && !(latest.trophies || []).includes(result.cupName)
          ? [...(latest.trophies || []), result.cupName]
          : latest.trophies,
      trophyHistory: nextTrophyHistory,
    };
    latestGameStateRef.current = updated;
    setGameState(updated);
    showToast(
      result.won
        ? `${result.cupName} Champions! (${result.ourScore}–${result.oppScore}) +${formatMoney(result.prizeK)}`
        : `${result.cupName}: Narrow ${result.ourScore}–${result.oppScore} defeat (+${formatMoney(result.prizeK)} fee)`,
      result.won ? 'success' : 'info'
    );
  };

  const getSameTierSagaRivalName = (
    club: Club,
    currentRival?: { id?: number | string; name: string }
  ): string | undefined => {
    if (currentRival) {
      const rivalLower = (currentRival.name || '').toLowerCase().trim();
      const rivalInDb = clubsDb.find(
        (c) =>
          (currentRival.id != null &&
            (c.id === currentRival.id || String(c.id) === String(currentRival.id))) ||
          (rivalLower && c.name.toLowerCase().trim() === rivalLower)
      );
      if (!rivalInDb || rivalInDb.tier === club.tier) {
        return currentRival.name;
      }
    }
    const sameTierChallengers = clubsDb
      .filter(
        (c) =>
          c.id !== club.id &&
          (c.country || 'GER') === (club.country || 'GER') &&
          c.tier === club.tier &&
          !isReserveClub(c.name)
      )
      .sort(
        (a, b) =>
          Math.abs((a.baseOvr || 65) - (club.baseOvr || 65)) -
          Math.abs((b.baseOvr || 65) - (club.baseOvr || 65))
      );
    return sameTierChallengers[0]?.name || undefined;
  };

  const handleResolveTransferSaga = (option: TransferSagaOption) => {
    if (!gameState || !activeTransferSaga) return;

    if (option.budgetChange < 0 && !canAffordWithCreditLimit(Math.abs(option.budgetChange))) {
      showToast(
        lang === 'de'
          ? 'Nicht genug Budget / Kreditlinie erschöpft!'
          : 'Insufficient funds / credit line exceeded!',
        'error'
      );
      return;
    }

    if (option.ovrChange > 0 && (gameState.club.squadSize || 24) >= 50) {
      showToast(
        lang === 'de'
          ? 'Kaderlimit erreicht (max. 50 Spieler)!'
          : 'Squad limit reached (max 50 players)!',
        'error'
      );
      return;
    }

    if (option.ovrChange < 0 && option.budgetChange > 0 && (gameState.club.squadSize || 24) <= 18) {
      showToast(
        'Release clause fee banked! Emergency youth promoted to maintain minimum 18 roster.',
        'info'
      );
    }

    if (option.successRate !== undefined && Math.random() > option.successRate) {
      showToast(
        `Negotiations collapsed! ${activeTransferSaga.playerName} was snapped up by rivals.`,
        'warning'
      );
      setGameState((prev) => {
        if (!prev) return prev;
        const next = { ...prev, activeTransferSaga: null };
        latestGameStateRef.current = next;
        return next;
      });
      setActiveTransferSaga(null);
      return;
    }

    setGameState((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, club: { ...prev.club } };

      if (option.budgetChange !== 0) {
        updated.budget = adjustBudget(updated.budget, option.budgetChange);
        if (option.budgetChange < 0) {
          updated.transferSpend = (updated.transferSpend || 0) + Math.abs(option.budgetChange);
        } else {
          updated.transferIncome = (updated.transferIncome || 0) + option.budgetChange;
        }
      }

      if (option.ovrChange !== 0) {
        const preSagaOvr = updated.club.baseOvr;
        updated.club.baseOvr = adjustOvr(updated.club.baseOvr, option.ovrChange);
        updated.club.ovr = updated.club.baseOvr;
        updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
        updated.ovrHistory = recordOvrHistoryEntry(
          updated.ovrHistory,
          updated.year,
          updated.club.baseOvr - preSagaOvr,
          `Transfer Saga: ${activeTransferSaga.playerName || option.title}`
        );
      }

      if (option.ovrChange > 0) {
        updated.club.squadSize = Math.min(50, (updated.club.squadSize || 24) + 1);
      } else if (option.ovrChange < 0 && option.budgetChange > 0) {
        updated.club.squadSize = Math.max(18, (updated.club.squadSize || 24) - 1);
      }

      if (option.moraleChange !== 0) {
        updated.club.morale = Math.max(
          0,
          Math.min(100, (updated.club.morale ?? 100) + option.moraleChange)
        );
      }

      if (option.reputationChange) {
        updated.reputation = Math.max(
          10,
          Math.min(100, (updated.reputation || 50) + option.reputationChange)
        );
      }

      if (option.replacesCoreName) {
        const refreshed = refreshOldestCoreSlot(
          updated.clubCore,
          updated.club,
          updated.year,
          option.replacesCoreName
        );
        updated.clubCore = refreshed.nextCore;
      }

      updated.activeTransferSaga = null;
      latestGameStateRef.current = updated;
      return updated;
    });

    showToast(`Transfer saga resolved: ${option.title}!`, 'success');
    setActiveTransferSaga(null);
  };

  const handleCompleteInternationalTournament = (
    wonTrophy: boolean,
    teamName?: string,
    stats?: WorldCupCampaignStats
  ) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const rawTournamentYear =
      internationalTournament?.year ||
      latest.pendingInternationalTournament?.year ||
      latest.year;
    const tournamentYear =
      !isWorldCupYear(rawTournamentYear) && isWorldCupYear(rawTournamentYear - 1)
        ? rawTournamentYear - 1
        : rawTournamentYear;

    // Idempotency guard: prevent double-counting trophies, matches, or career points on duplicate completion
    const alreadyRecorded = (latest.worldCupCampaigns || []).some(
      (c) => c.year === tournamentYear
    );
    if (alreadyRecorded) {
      if (latest.pendingInternationalTournament) {
        const cleared: GameState = { ...latest, pendingInternationalTournament: null };
        latestGameStateRef.current = cleared;
        setGameState(cleared);
      }
    } else {
      const updated: GameState = {
        ...latest,
        totals: latest.totals
          ? { ...latest.totals }
          : { matches: 0, wins: 0, att: 0, trophies: 0, domTrophies: 0, intTrophies: 0 },
        trophies: [...(latest.trophies || [])],
        trophyHistory: [...(latest.trophyHistory || [])],
        history: (latest.history || []).map((h) => ({
          ...h,
          trophiesThisYear: h.trophiesThisYear ? { ...h.trophiesThisYear } : undefined,
        })),
      };
      updated.hasBeenWorldCupInvited = true;
      updated.internationalTournamentsPlayed = (updated.internationalTournamentsPlayed || 0) + 1;
      updated.worldCupTournamentsPlayed = (updated.worldCupTournamentsPlayed || 0) + 1;

      if (stats) {
        updated.worldCupMatchesPlayed = (updated.worldCupMatchesPlayed || 0) + stats.matchesPlayed;
        updated.worldCupMatchesWon = (updated.worldCupMatchesWon || 0) + stats.matchesWon;
        updated.worldCupMatchesDrawn = (updated.worldCupMatchesDrawn || 0) + stats.matchesDrawn;
        updated.worldCupMatchesLost = (updated.worldCupMatchesLost || 0) + stats.matchesLost;
        updated.worldCupGoalsFor = (updated.worldCupGoalsFor || 0) + stats.goalsFor;
        updated.worldCupGoalsAgainst = (updated.worldCupGoalsAgainst || 0) + stats.goalsAgainst;
        updated.worldCupBestFinish = wonTrophy
          ? 'Champion 🏆'
          : updated.worldCupBestFinish === 'Champion 🏆'
          ? 'Champion 🏆'
          : stats.bestFinish;
        updated.worldCupLastTeam = teamName || stats.teamName;

        const campaignRecord = {
          year: tournamentYear,
          teamName: teamName || stats.teamName,
          wonTrophy,
          bestFinish: wonTrophy ? 'Champion 🏆' : stats.bestFinish,
          matchesPlayed: stats.matchesPlayed,
          matchesWon: stats.matchesWon,
          matchesDrawn: stats.matchesDrawn,
          matchesLost: stats.matchesLost,
          goalsFor: stats.goalsFor,
          goalsAgainst: stats.goalsAgainst,
          ...(stats.teamFlag ? { teamFlag: stats.teamFlag } : {}),
          ...(stats.hostCountry ? { hostCountry: stats.hostCountry } : {}),
          ...(stats.coachName ? { coachName: stats.coachName } : {}),
          ...(stats.coachStyle ? { coachStyle: stats.coachStyle } : {}),
          ...(stats.runnerUp ? { runnerUp: stats.runnerUp } : {}),
          ...(stats.finalScore ? { finalScore: stats.finalScore } : {}),
          ...(stats.tournamentWinner ? { tournamentWinner: stats.tournamentWinner } : {}),
        };

        updated.worldCupCampaigns = [...(updated.worldCupCampaigns || []), campaignRecord];
      }

      if (wonTrophy) {
        updated.internationalTrophies = (updated.internationalTrophies || 0) + 1;
        updated.worldCupTrophies = (updated.worldCupTrophies || 0) + 1;
        updated.totals.trophies = (updated.totals.trophies || 0) + 1;
        updated.totals.intTrophies = (updated.totals.intTrophies || 0) + 1;

        updated.reputation = Math.min(100, (updated.reputation || 50) + 25);
        updated.careerScore = (updated.careerScore || 0) + 5000;

        const trophyTitle = `🏆 World Cup Champion (${teamName || 'National Team'})`;
        if (!updated.trophies.includes(trophyTitle)) {
          updated.trophies.push(trophyTitle);
        }

        const alreadyInWcHistory = updated.trophyHistory.some(
          (t: any) =>
            t.year === tournamentYear &&
            t.name === 'World Cup' &&
            t.clubName === (teamName || 'National Team')
        );
        if (!alreadyInWcHistory) {
          updated.trophyHistory.unshift({
            year: tournamentYear,
            clubName: teamName || 'National Team',
            name: 'World Cup',
            color: '#eab308',
          });
        }

        if (updated.history && updated.history.length > 0) {
          const matchingSeason =
            updated.history.find((h) => h.year === tournamentYear) ||
            updated.history[updated.history.length - 1];
          if (matchingSeason) {
            if (!matchingSeason.trophiesThisYear) matchingSeason.trophiesThisYear = {};
            matchingSeason.trophiesThisYear.wc = 1;
          }
        }
      } else {
        updated.reputation = Math.min(100, (updated.reputation || 50) + 8);
        updated.careerScore = (updated.careerScore || 0) + 800;
      }

      if (updated.history && updated.history.length > 0) {
        updated.history.forEach((h) => {
          if (h.trophiesThisYear?.wc && h.trophiesThisYear.wc > 1) {
            h.trophiesThisYear.wc = 1;
          }
          if (!isWorldCupYear(h.year) && h.trophiesThisYear?.wc) {
            delete h.trophiesThisYear.wc;
          }
        });
      }

      const deferredBase =
        internationalTournament?.deferredSeasonFinishData ||
        latest.pendingInternationalTournament?.deferredSeasonFinishData ||
        null;
      const postWcWrapup = buildPostWorldCupSeasonWrapup(deferredBase, updated, {
        year: tournamentYear,
        teamName: teamName || stats?.teamName || updated.worldCupLastTeam || 'National Team',
        wonTrophy,
        bestFinish: wonTrophy
          ? 'Champion 🏆'
          : stats?.bestFinish || updated.worldCupBestFinish || 'Group Stage',
        finalScore: stats?.finalScore,
        runnerUp: stats?.runnerUp,
        tournamentWinner: stats?.tournamentWinner,
      });

      updated.pendingInternationalTournament = null;
      updated.pendingSeasonFinishData = postWcWrapup;
      latestGameStateRef.current = updated;
      setGameState(updated);
      setSeasonFinishData(postWcWrapup);

      if (wonTrophy) {
        showToast(
          `WORLD CHAMPION! Lifted the World Cup with ${teamName}! (+1 Trophy, +5,000 Career Pts, +25 Rep)`,
          'success'
        );
      } else {
        showToast('International tournament campaign concluded.', 'info');
      }
    }
    setInternationalTournament(null);

    // Queue off-season transfer saga if rolled and no other event is pending
    const latestAfterWc = latestGameStateRef.current || gameState;
    if (
      latestAfterWc &&
      !latestAfterWc.isCareerOver &&
      !latestAfterWc.pendingForcedEvent &&
      !latestAfterWc.pendingSeasonFinishData &&
      !pendingEvent &&
      (eventQueue || []).length === 0 &&
      Math.random() < 0.4
    ) {
      const rivalName = getSameTierSagaRivalName(latestAfterWc.club, latestAfterWc.currentRival);
      const saga = generateTransferSaga(
        latestAfterWc.club,
        rivalName,
        ensureClubCore(latestAfterWc.clubCore, latestAfterWc.club, latestAfterWc.year)
      );
      const activeSessionId = careerSessionIdRef.current;
      setTimeout(() => {
        const snap = latestGameStateRef.current;
        if (
          careerSessionIdRef.current !== activeSessionId ||
          isSimulatingRef.current ||
          !snap ||
          snap.isCareerOver ||
          snap.pendingForcedEvent ||
          snap.pendingSeasonFinishData ||
          snap.seasonPhase === 'mid'
        ) {
          return;
        }
        setGameState((prev) => {
          if (
            !prev ||
            prev.isCareerOver ||
            prev.seasonPhase === 'mid' ||
            isSimulatingRef.current
          ) {
            return prev;
          }
          const next = { ...prev, activeTransferSaga: saga };
          latestGameStateRef.current = next;
          return next;
        });
        setActiveTransferSaga(saga);
      }, 500);
    }
  };

  const handleDeclineInternationalTournament = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        hasBeenWorldCupInvited: true,
        pendingInternationalTournament: null,
      };
      latestGameStateRef.current = next;
      return next;
    });
    setInternationalTournament(null);
    showToast('Declined international offer. Focused 100% on club duties.', 'info');
    const latestAfterDecline = latestGameStateRef.current || gameState;
    if (
      latestAfterDecline &&
      !latestAfterDecline.isCareerOver &&
      !latestAfterDecline.pendingForcedEvent &&
      !pendingEvent &&
      (eventQueue || []).length === 0 &&
      Math.random() < 0.4
    ) {
      const rivalName = getSameTierSagaRivalName(
        latestAfterDecline.club,
        latestAfterDecline.currentRival
      );
      const saga = generateTransferSaga(
        latestAfterDecline.club,
        rivalName,
        ensureClubCore(
          latestAfterDecline.clubCore,
          latestAfterDecline.club,
          latestAfterDecline.year
        )
      );
      const activeSessionId = careerSessionIdRef.current;
      setTimeout(() => {
        const snap = latestGameStateRef.current;
        if (
          careerSessionIdRef.current !== activeSessionId ||
          isSimulatingRef.current ||
          !snap ||
          snap.isCareerOver ||
          snap.pendingForcedEvent ||
          snap.pendingSeasonFinishData ||
          snap.seasonPhase === 'mid'
        ) {
          return;
        }
        setGameState((prev) => {
          if (
            !prev ||
            prev.isCareerOver ||
            prev.seasonPhase === 'mid' ||
            isSimulatingRef.current
          ) {
            return prev;
          }
          const next = { ...prev, activeTransferSaga: saga };
          latestGameStateRef.current = next;
          return next;
        });
        setActiveTransferSaga(saga);
      }, 500);
    }
  };

  const getSkillCost = (currentCount: number) => {
    if (currentCount === 0) return 10;
    if (currentCount === 1) return 15;
    if (currentCount === 2) return 25;
    if (currentCount === 3) return 50;
    return 100;
  };

  const handleUnlockSkill = (skillId: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const points = latest.skillPoints || 0;
    const currentSkills = latest.managerSkills || [];
    const isDe = lang === 'de';
    const skillInfo = MANAGER_SKILLS[skillId];

    if (currentSkills.includes(skillId)) {
      showToast(isDe ? 'Perk bereits freigeschaltet!' : 'Perk already unlocked!', 'info');
      return;
    }

    const cost = getSkillCost(currentSkills.length);
    if (points < cost) {
      showToast(
        isDe
          ? `Erfordert ${cost} Direktor-Punkte (Du hast ${points} DP)!`
          : `Requires ${cost} Director Points (You have ${points} DP)!`,
        'warning'
      );
      return;
    }

    const nextSkillState: GameState = {
      ...latest,
      skillPoints: points - cost,
      managerSkills: [...currentSkills, skillId],
    };
    latestGameStateRef.current = nextSkillState;
    setGameState(nextSkillState);

    showToast(
      isDe
        ? ` Perk freigeschaltet: ${skillInfo?.nameDe || skillId}!`
        : ` Perk unlocked: ${skillInfo?.nameEn || skillId}!`,
      'success'
    );
  };

  const handleSelectPhilosophy = (philosophyKey: string) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const isReinventingCurrent =
      philosophyKey === latest.tactic &&
      (latest.staleTactic === latest.tactic ||
        (latest.consecutiveTitlesWithSameTactic || 0) >= 1);
    if (philosophyKey === latest.tactic && !isReinventingCurrent) return;

    const points = latest.skillPoints || 0;
    const PHILOSOPHY_COST = 5;

    if (points < PHILOSOPHY_COST) {
      showToast(
        lang === 'de'
          ? `Erfordert ${PHILOSOPHY_COST} Direktor-Punkte zum Wechseln (Du hast ${points} DP)!`
          : `Requires ${PHILOSOPHY_COST} Director Points to adapt philosophy (You have ${points} DP)!`,
        'warning'
      );
      return;
    }

    const nextPhilosophyState: GameState = {
      ...latest,
      tactic: philosophyKey,
      skillPoints: (latest.skillPoints || 0) - PHILOSOPHY_COST,
      glassCeilingCursed: Math.random() < 1 / 7,
      top4FinishStreak: 0,
      staleTactic: undefined,
      consecutiveTitlesWithSameTactic: 0,
    };
    latestGameStateRef.current = nextPhilosophyState;
    setGameState(nextPhilosophyState);
    trackEvent('tactic_chosen', {
      tactic: philosophyKey,
      context: isReinventingCurrent ? 'reinvent_system' : 'manual_change',
    });

    showToast(
      isReinventingCurrent
        ? `Tactical Evolution: Reinvented ${philosophyKey} blueprint (-${PHILOSOPHY_COST} DP)! Coach synergy preserved & tactical obsolescence cleared.`
        : lang === 'de'
        ? `Manager-Philosophie auf ${philosophyKey} geändert (-${PHILOSOPHY_COST} DP)! Taktische Stagnation überwunden.`
        : `Manager Philosophy adapted to ${philosophyKey} (-${PHILOSOPHY_COST} DP)! Tactical obsolescence broken.`,
      'success'
    );
  };

  return {
    handleCompleteSupercup,
    getSameTierSagaRivalName,
    handleResolveTransferSaga,
    handleCompleteInternationalTournament,
    handleDeclineInternationalTournament,
    getSkillCost,
    handleUnlockSkill,
    handleSelectPhilosophy,
  };
}
