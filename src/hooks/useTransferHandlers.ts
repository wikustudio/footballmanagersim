import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  GameEvent,
  GameState,
  Language,
  RecruitmentChannelId,
  TransferTargetProfileId,
} from '../types';
import {
  formatMoney,
  getLeagueInfo,
  getLeagueScaledVal,
} from '../data/gameConstants';
import {
  RECRUITMENT_CHANNELS,
  createSellOnClause,
  shiftSquadAge,
} from '../engine/macroRealismEngine';
import {
  MAX_LOANS_PER_SEASON,
  TRANSFER_TARGET_PROFILES,
  evaluateTransferProfileFit,
  incrementSquadProfileBonus,
  normalizeTransferTargetProfile,
} from '../engine/transferNeedsEngine';
import { replaceCoreSlotForSigning } from '../engine/squadCoreEngine';
import { recordOvrHistoryEntry } from '../engine/ovrAndYouthHelpers';
import { evaluateStarPlayerSaleEligibility } from '../engine/realismAndFlowRules';
import { applyLeagueCeilingToOvrGain, getDeepTierActionOvrCap } from '../engine/globalLeaguePower';
import { trackEvent } from '../analytics';

export interface TransferDealSummary {
  id: number;
  tone: 'success' | 'error' | 'info' | 'warning';
  title: string;
  detail: string;
}

export interface PlayerRevealPayload {
  ovr: number;
  cost: number;
  isStar: boolean;
  name?: string;
  nationality?: string;
  position?: string;
  cardType?: 'galactico' | 'star' | 'youth';
  returnToTransferMarket?: boolean;
}

export interface UseTransferHandlersDeps {
  gameState: GameState | null;
  latestGameStateRef: MutableRefObject<GameState | null>;
  isProcessingAction: MutableRefObject<boolean>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setLastTransferDeal: Dispatch<SetStateAction<TransferDealSummary | null>>;
  setPlayerRevealData: Dispatch<SetStateAction<PlayerRevealPayload | null>>;
  enqueueEvent: (ev: GameEvent) => void;
  showTransferModal: boolean;
  lang: Language | string;
  getActionCosts: () => { bidReg: number; bidKey: number; [k: string]: number };
  canAffordWithCreditLimit: (cost: number) => boolean;
  adjustBudget: (current: number | undefined, change: number) => number;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  adjustFans: (current: number | undefined, change: number, min?: number, max?: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useTransferHandlers({
  gameState,
  latestGameStateRef,
  isProcessingAction,
  setGameState,
  setLastTransferDeal,
  setPlayerRevealData,
  enqueueEvent,
  showTransferModal,
  lang,
  getActionCosts,
  canAffordWithCreditLimit,
  adjustBudget,
  adjustOvr,
  adjustFans,
  showToast,
}: UseTransferHandlersDeps) {
  const handleBidReg = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const isWinter = latest.seasonPhase === 'mid';
    if (latest.transferEmbargoActive) {
      showToast(lang === 'de' ? 'Transfer-Sperre aktiv! Neuzugänge diese Saison gesperrt.' : 'Transfer embargo active! Incoming signings are locked this season.', 'warning');
      return;
    }
    if ((latest.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }

    const hasTalentMagnet = latest.currentCoach?.strength === 'Talent Magnet';
    const hasStarMagnet = (latest.managerSkills || []).includes('star_magnet');
    const isCursed = latest.currentCoach?.strength === 'Cursed';
    const isChaos = latest.currentCoach?.strength === 'Chaos Magnet';
    const cost = getActionCosts().bidReg;
    if (!canAffordWithCreditLimit(cost)) return;

    const isRelegationBattle = latest.club.baseOvr < getLeagueInfo(latest.club.tier, latest.club.country).avgOvr - 2;
    const rawExtraRisk = ((latest.regTransfersThisSeason || 0) + (latest.keyTransfersThisSeason || 0)) * 0.04;
    const extraRiskBase = Math.min(hasStarMagnet ? 0.10 : 0.25, rawExtraRisk);
    const relegationPenalty = isRelegationBattle ? 0.30 : 0;
    const hasHeartbreak = latest.currentCoach?.weakness === 'Late Match Heartbreak';
    const coachRiskMod = hasTalentMagnet ? -0.12 : (isCursed || hasHeartbreak ? +0.18 : 0);
    const activeChannelId: RecruitmentChannelId =
      latest.recruitmentChannel === 'bosman_free' && latest.bosmanUsedThisSeason
        ? 'balanced'
        : (latest.recruitmentChannel || 'balanced');
    const channelSpec = RECRUITMENT_CHANNELS[activeChannelId] || RECRUITMENT_CHANNELS.balanced;
    const activeTargetId = normalizeTransferTargetProfile(latest.transferTargetProfile, latest.tactic);
    const activeTargetSpec = TRANSFER_TARGET_PROFILES[activeTargetId];
    const targetFit = evaluateTransferProfileFit(
      activeTargetId,
      latest.tactic,
      latest.tacticalTempo,
      latest.tacticalPressing
    );
    let flopOdds = Math.max(
      0.05,
      Math.min(0.85, 0.20 + extraRiskBase + relegationPenalty + coachRiskMod + targetFit.flopRiskDelta)
    );
    if (latest.clubIdentity === 'moneyball') {
      flopOdds = 0.05;
    }
    if (channelSpec.preventsFlop) {
      flopOdds = 0;
    }
    const isFlop = Math.random() < flopOdds;
    let ovrGain = isFlop
      ? -1
      : (Math.random() < Math.max(0.05, 0.25 + channelSpec.upsideBonusChance + targetFit.upsideBonusDelta) ? 2 : 1);
    let moraleChange = 0;
    if (isFlop) {
      if (isCursed) moraleChange = -5;
    } else {
      if (hasTalentMagnet && Math.random() < 0.5) {
        ovrGain += 1;
      }
      if (isChaos) {
        if (Math.random() < 0.35) {
          ovrGain += 2;
        } else if (Math.random() < 0.25) {
          moraleChange = -5;
        }
      }
    }

    if (!isFlop && ovrGain > 0) {
      ovrGain = Math.min(ovrGain, getDeepTierActionOvrCap(latest.club.tier || 1, latest.club.baseOvr, 'regular'));
      if (latest.club.baseOvr > 92) {
        ovrGain = Math.max(1, Math.ceil(ovrGain / 3));
      }
    }
    const regCapCheck = applyLeagueCeilingToOvrGain(latest.club.baseOvr, ovrGain, {
      country: latest.club.country,
      tier: latest.club.tier,
      stadium: latest.club.stadium,
      fanBase: latest.club.fanBase,
      academyLevel: latest.club.academyLevel,
      reputation: latest.reputation,
      euroStatus: latest.euroStatus,
      isManaged: true,
    });
    if (!isFlop) {
      ovrGain = regCapCheck.adjustedGain;
    }

    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.budget = adjustBudget(updated.budget, -cost);
    if (isWinter) {
      updated.winterTransfers = (updated.winterTransfers || 0) + 1;
    } else {
      updated.regTransfersThisSeason = (updated.regTransfersThisSeason || 0) + 1;
    }
    updated.transferSpend = (updated.transferSpend || 0) + cost;
    updated.squadAvgAge = shiftSquadAge(updated.squadAvgAge, channelSpec.ageEvent);
    if (activeChannelId === 'bosman_free') {
      updated.bosmanUsedThisSeason = true;
      updated.recruitmentChannel = 'balanced';
    }

    const preRegOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrGain);
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    updated.ovrHistory = recordOvrHistoryEntry(
      updated.ovrHistory,
      updated.year,
      updated.club.baseOvr - preRegOvr,
      isFlop ? 'Regular Transfer Flop' : 'Regular Squad Signing'
    );
    if (moraleChange !== 0) {
      updated.club.morale = Math.max(0, Math.min(100, (updated.club.morale ?? 100) + moraleChange));
    }
    if (!isFlop) {
      updated.squadProfileBonus = incrementSquadProfileBonus(updated.squadProfileBonus, activeTargetId, 0.75);
    }
    updated.club.squadSize = (updated.club.squadSize || 24) + 1;
    latestGameStateRef.current = updated;
    setGameState(updated);

    if (isFlop) {
      const msg = isCursed
        ? `Cursed Coach Bad Luck! ${activeTargetSpec.shortLabel} flop (-${formatMoney(cost)}, OVR -1, Morale -5)`
        : targetFit.fit === 'clash'
        ? `System Clash Flop! ${activeTargetSpec.shortLabel} didn't fit (-${formatMoney(cost)}, OVR -1)`
        : (lang === 'de' ? `Transfer-Flop! (-${formatMoney(cost)}, GES -1)` : `Transfer Flop! (-${formatMoney(cost)}, OVR -1)`);
      showToast(msg, 'error');
      setLastTransferDeal({
        id: Date.now(),
        tone: 'error',
        title: `${activeTargetSpec.shortLabel} Flopped`,
        detail: `-${formatMoney(cost)} · OVR -1${isCursed ? ' · Morale -5' : ''}`,
      });
    } else {
      const fitSuffix = targetFit.fit === 'aligned' ? ' · System Fit' : targetFit.fit === 'clash' ? ' · System Clash' : '';
      const capSuffix = regCapCheck.cappedByLeague ? ` · League cap ${regCapCheck.ceiling}` : '';
      let toastMsg = lang === 'de'
        ? `Stammspieler verpflichtet! (-${formatMoney(cost)}, GES +${ovrGain}${capSuffix})`
        : `${activeTargetSpec.shortLabel} Signed! (-${formatMoney(cost)}, OVR +${ovrGain}${fitSuffix}${capSuffix})`;
      if (hasTalentMagnet) {
        toastMsg = `Talent Magnet ${activeTargetSpec.shortLabel}! (-${formatMoney(cost)} [20% off], OVR +${ovrGain}${fitSuffix}${capSuffix})`;
      } else if (isChaos && ovrGain >= 3) {
        toastMsg = `⚡ Chaos Masterstroke! ${activeTargetSpec.shortLabel} unearthed! (-${formatMoney(cost)}, OVR +${ovrGain})`;
      }
      if (ovrGain >= 4 && !showTransferModal) {
        setPlayerRevealData({ ovr: ovrGain, cost: cost, isStar: false, cardType: 'star', returnToTransferMarket: true });
      } else {
        showToast(toastMsg, 'success');
      }
      setLastTransferDeal({
        id: Date.now(),
        tone: 'success',
        title: `${activeTargetSpec.shortLabel} Signed`,
        detail: `-${formatMoney(cost)} · OVR +${ovrGain}${fitSuffix}`,
      });
    }
  };

  const handleBidKey = (replaceCore: boolean = false) => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const hasStarMagnet = (latest.managerSkills || []).includes('star_magnet');
    const isWinter = latest.seasonPhase === 'mid';
    if (latest.transferEmbargoActive) {
      showToast(lang === 'de' ? 'Transfer-Sperre aktiv! Neuzugänge diese Saison gesperrt.' : 'Transfer embargo active! Incoming signings are locked this season.', 'warning');
      return;
    }

    if (latest.clubIdentity === 'moneyball') {
      showToast('Moneyball Syndicate policy prohibits Key Player signings.', 'warning');
      return;
    }
    if ((latest.club.morale ?? 100) < 40) {
      showToast('Squad morale is too low (< 40%). High-profile players refuse to sign.', 'error');
      return;
    }

    if ((latest.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }

    const hasTalentMagnet = latest.currentCoach?.strength === 'Talent Magnet';
    const isCursed = latest.currentCoach?.strength === 'Cursed';
    const isChaos = latest.currentCoach?.strength === 'Chaos Magnet';
    const cost = getActionCosts().bidKey;
    if (!canAffordWithCreditLimit(cost)) return;

    const rawExtraKeyRisk = ((latest.regTransfersThisSeason || 0) + (latest.keyTransfersThisSeason || 0)) * 0.04;
    const extraRisk = Math.min(hasStarMagnet ? 0.10 : 0.25, rawExtraKeyRisk);
    const hasHeartbreak = latest.currentCoach?.weakness === 'Late Match Heartbreak';
    const starMagnetRiskMod = hasStarMagnet ? -0.15 : 0;
    const coachRiskMod = hasTalentMagnet ? -0.15 : (isCursed || hasHeartbreak ? +0.18 : 0);
    const activeChannelId: RecruitmentChannelId =
      latest.recruitmentChannel === 'bosman_free' && latest.bosmanUsedThisSeason
        ? 'balanced'
        : (latest.recruitmentChannel || 'balanced');
    const channelSpec = RECRUITMENT_CHANNELS[activeChannelId] || RECRUITMENT_CHANNELS.balanced;
    const activeTargetId = normalizeTransferTargetProfile(latest.transferTargetProfile, latest.tactic);
    const activeTargetSpec = TRANSFER_TARGET_PROFILES[activeTargetId];
    const targetFit = evaluateTransferProfileFit(
      activeTargetId,
      latest.tactic,
      latest.tacticalTempo,
      latest.tacticalPressing
    );
    let isFlop = channelSpec.preventsFlop
      ? false
      : Math.random() < Math.max(0.05, Math.min(0.85, 0.30 + extraRisk + coachRiskMod + starMagnetRiskMod + targetFit.flopRiskDelta));

    if (!channelSpec.preventsFlop && latest.currentCoach?.strength === 'Star Power') {
      isFlop = Math.random() < Math.max(0.05, (isFlop ? 0.4 : 0.1) - 0.15);
    } else if (!channelSpec.preventsFlop && latest.currentCoach?.weakness === 'Financial Hazard') {
      isFlop = Math.random() < 0.45;
    }

    const hasRosinenpicker = (latest.managerSkills || []).includes('rosinenpicker');
    let ovrGain = 0;
    let moraleChange = 0;
    if (isFlop) {
      ovrGain = -Math.floor(Math.random() * 3) - 1;
      if (isCursed) moraleChange = -8;
    } else {
      let baseGain = latest.club.tier === 1 ? (Math.floor(Math.random() * 3) + 3) : (Math.floor(Math.random() * 2) + 2);
      if (hasRosinenpicker) baseGain += 1;
      if (hasStarMagnet) baseGain += 1;
      if (hasTalentMagnet) baseGain += 1;
      if (latest.clubIdentity === 'galactico') baseGain += 1;
      const bonusRollChance = Math.max(0, channelSpec.upsideBonusChance + targetFit.upsideBonusDelta);
      if (bonusRollChance > 0 && Math.random() < bonusRollChance) baseGain += 1;
      if (isChaos) {
        if (Math.random() < 0.35) {
          baseGain += 2;
        } else if (Math.random() < 0.25) {
          moraleChange = -8;
        }
      }
      ovrGain = latest.club.tier === 1 ? baseGain : Math.min(5, baseGain);
      if (ovrGain > 0) {
        ovrGain = Math.min(ovrGain, getDeepTierActionOvrCap(latest.club.tier || 1, latest.club.baseOvr, 'key'));
      }
      if (latest.club.baseOvr > 92 && ovrGain > 0) {
        ovrGain = latest.club.baseOvr >= 96 ? 1 : Math.ceil(ovrGain / 3);
      }
    }
    const keyCapCheck = applyLeagueCeilingToOvrGain(latest.club.baseOvr, ovrGain, {
      country: latest.club.country,
      tier: latest.club.tier,
      stadium: latest.club.stadium,
      fanBase: latest.club.fanBase,
      academyLevel: latest.club.academyLevel,
      reputation: latest.reputation,
      euroStatus: latest.euroStatus,
      isManaged: true,
    });
    if (!isFlop) {
      ovrGain = keyCapCheck.adjustedGain;
    }

    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.budget = adjustBudget(updated.budget, -cost);
    updated.marqueeSignedThisSeason = true;

    if (isWinter) {
      updated.winterKeyTransfers = (updated.winterKeyTransfers || 0) + 1;
    } else {
      updated.keyTransfersThisSeason = (updated.keyTransfersThisSeason || 0) + 1;
    }

    updated.transferSpend = (updated.transferSpend || 0) + cost;
    updated.squadAvgAge = shiftSquadAge(updated.squadAvgAge, activeChannelId === 'balanced' ? 'key_sign' : channelSpec.ageEvent);
    if (activeChannelId === 'bosman_free') {
      updated.bosmanUsedThisSeason = true;
      updated.recruitmentChannel = 'balanced';
    }
    if (cost >= 30) {
      updated.transferAmortization = [
        ...(updated.transferAmortization || []),
        {
          id: `amort_key_${updated.year}_${Date.now()}`,
          label: `Key Signing (${updated.year})`,
          annualK: Math.max(1, Math.round(cost / 3)),
          yearsLeft: 3,
        },
      ];
    }
    const preKeyOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrGain);
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    updated.ovrHistory = recordOvrHistoryEntry(
      updated.ovrHistory,
      updated.year,
      updated.club.baseOvr - preKeyOvr,
      isFlop ? 'Star Transfer Flop' : 'Star Player Signing'
    );
    if (moraleChange !== 0) {
      updated.club.morale = Math.max(0, Math.min(100, (updated.club.morale ?? 100) + moraleChange));
    }
    let signedCoreName: string | null = null;
    if (!isFlop) {
      updated.squadProfileBonus = incrementSquadProfileBonus(updated.squadProfileBonus, activeTargetId, 1.25);
      if (replaceCore) {
        const coreUpdate = replaceCoreSlotForSigning({
          existing: updated.clubCore,
          club: updated.club,
          year: updated.year,
          targetProfileId: activeTargetId,
          ovrBoost: ovrGain,
        });
        updated.clubCore = coreUpdate.nextCore;
        signedCoreName = coreUpdate.signedPlayer.name;
      }
    }
    updated.club.squadSize = (updated.club.squadSize || 24) + 1;
    latestGameStateRef.current = updated;
    setGameState(updated);

    if (isFlop) {
      const msg = isCursed
        ? `Cursed Coach Bad Luck! ${activeTargetSpec.shortLabel} star flop (-${formatMoney(cost)}, OVR ${ovrGain}, Morale -8)`
        : targetFit.fit === 'clash'
        ? `System Clash Flop! ${activeTargetSpec.shortLabel} star misfired (-${formatMoney(cost)}, OVR ${ovrGain})`
        : `Star Flop! (-${formatMoney(cost)}, OVR ${ovrGain})`;
      showToast(msg, 'error');
      setLastTransferDeal({
        id: Date.now(),
        tone: 'error',
        title: `Key ${activeTargetSpec.shortLabel} Flopped`,
        detail: `-${formatMoney(cost)} · OVR ${ovrGain}${isCursed ? ' · Morale -8' : ''}`,
      });
    } else {
      const fitSuffix = targetFit.fit === 'aligned' ? ' · System Fit' : targetFit.fit === 'clash' ? ' · System Clash' : '';
      const capSuffix = keyCapCheck.cappedByLeague ? ` · League cap ${keyCapCheck.ceiling}` : '';
      const namePrefix = signedCoreName ? `${signedCoreName} signed` : `Star ${activeTargetSpec.shortLabel} Signed`;
      let toastMsg = `${namePrefix}! (-${formatMoney(cost)}, OVR +${ovrGain}${fitSuffix}${capSuffix})`;
      if (hasTalentMagnet) {
        toastMsg = `Talent Magnet: ${namePrefix}! (-${formatMoney(cost)}, OVR +${ovrGain}${fitSuffix}${capSuffix})`;
      } else if (isChaos && ovrGain >= 3) {
        toastMsg = `⚡ Chaos Masterstroke: ${namePrefix}! (-${formatMoney(cost)}, OVR +${ovrGain})`;
      }
      if (ovrGain >= 4 && !showTransferModal) {
        setPlayerRevealData({ ovr: ovrGain, cost: cost, isStar: true, cardType: 'star', returnToTransferMarket: true });
      } else {
        showToast(toastMsg, 'success');
      }
      setLastTransferDeal({
        id: Date.now(),
        tone: 'success',
        title: signedCoreName ? `${signedCoreName} (Core Trio)` : `Key ${activeTargetSpec.shortLabel} Signed`,
        detail: `-${formatMoney(cost)} · OVR +${ovrGain}${fitSuffix}`,
      });
    }
  };

  const handleGalacticoTransfer = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    if (latest.transferEmbargoActive) {
      showToast('Transfer embargo active! Incoming Galactico signings are locked this season.', 'warning');
      return;
    }
    if (latest.club.tier !== 1) return;
    if ((latest.galacticosThisSeason || 0) >= 1) {
      showToast(lang === 'de' ? 'Maximal 1 Galactico-Transfer pro Saison erlaubt!' : 'Maximum 1 Galactico transfer allowed per season!', 'warning');
      return;
    }
    if (latest.clubIdentity === 'moneyball') {
      showToast('Moneyball Syndicate policy prohibits Galactico signings.', 'warning');
      return;
    }
    if ((latest.club.morale ?? 100) < 40) {
      showToast('Squad morale is too low (< 40%). Galactico stars refuse to sign.', 'error');
      return;
    }
    if ((latest.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }

    const hasTalentMagnet = latest.currentCoach?.strength === 'Talent Magnet';
    const cost = getActionCosts().bidKey * 2;
    if (!canAffordWithCreditLimit(cost)) return;
    let ovrGain = hasTalentMagnet ? 5 : 4;
    if (latest.clubIdentity === 'galactico') {
      ovrGain += 1;
    }
    if (latest.club.baseOvr > 92) {
      ovrGain = latest.club.baseOvr >= 96 ? 1 : Math.ceil(ovrGain / 3);
    }
    const galCapCheck = applyLeagueCeilingToOvrGain(latest.club.baseOvr, ovrGain, {
      country: latest.club.country,
      tier: latest.club.tier,
      stadium: latest.club.stadium,
      fanBase: latest.club.fanBase,
      academyLevel: latest.club.academyLevel,
      reputation: latest.reputation,
      euroStatus: latest.euroStatus,
      isManaged: true,
    });
    ovrGain = galCapCheck.adjustedGain;

    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.budget = adjustBudget(updated.budget, -cost);
    updated.galacticosThisSeason = (updated.galacticosThisSeason || 0) + 1;
    updated.marqueeSignedThisSeason = true;
    updated.transferSpend = (updated.transferSpend || 0) + cost;
    updated.squadAvgAge = shiftSquadAge(updated.squadAvgAge, 'galactico_sign');
    if (cost >= 30) {
      updated.transferAmortization = [
        ...(updated.transferAmortization || []),
        {
          id: `amort_gal_${updated.year}_${Date.now()}`,
          label: `Galactico (${updated.year})`,
          annualK: Math.max(1, Math.round(cost / 3)),
          yearsLeft: 3,
        },
      ];
    }
    const preGalOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrGain);
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    const galacticoFanGain = Math.round(5000 * (updated.clubIdentity === 'galactico' ? 1.5 : 1.0));
    updated.club.fanBase = adjustFans(updated.club.fanBase, galacticoFanGain);
    updated.ovrHistory = recordOvrHistoryEntry(
      updated.ovrHistory,
      updated.year,
      updated.club.baseOvr - preGalOvr,
      'Galactico Marquee Signing'
    );
    updated.club.squadSize = (updated.club.squadSize || 24) + 1;
    latestGameStateRef.current = updated;
    setGameState(updated);

    trackEvent('transfer_made', { type: 'galactico', cost });
    if (showTransferModal) {
      const capSuffix = galCapCheck.cappedByLeague ? ` · League cap ${galCapCheck.ceiling}` : '';
      showToast(
        `Galactico Signed! (-${formatMoney(cost)}, OVR +${ovrGain}, +${galacticoFanGain.toLocaleString()} Fans${capSuffix})`,
        'success'
      );
    } else {
      setPlayerRevealData({ ovr: ovrGain, cost: cost, isStar: true, cardType: 'galactico', returnToTransferMarket: true });
    }
    setLastTransferDeal({
      id: Date.now(),
      tone: 'success',
      title: 'Galactico Marquee Signed',
      detail: `-${formatMoney(cost)} · OVR +${ovrGain} · +${galacticoFanGain.toLocaleString()} Fans`,
    });
  };

  const handleLoanPlayer = () => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    if (latest.transferEmbargoActive) {
      showToast(lang === 'de' ? 'Transfer-Sperre aktiv! Leihen sind diese Saison gesperrt.' : 'Transfer embargo active! Loans are locked this season.', 'warning');
      return;
    }
    if ((latest.loansThisSeason || 0) >= MAX_LOANS_PER_SEASON) {
      showToast(
        lang === 'de'
          ? `Leih-Limit erreicht! Maximal ${MAX_LOANS_PER_SEASON} Leihspieler pro Saison.`
          : `Loan cap reached! Maximum ${MAX_LOANS_PER_SEASON} incoming loans per season.`,
        'warning'
      );
      return;
    }
    if ((latest.club.squadSize || 24) >= 50) {
      showToast(lang === 'de' ? 'Kader ist voll! (Max. 50 Spieler)' : 'Squad is full! (Max 50 players)', 'error');
      return;
    }

    const activeTargetId = normalizeTransferTargetProfile(latest.transferTargetProfile, latest.tactic);
    const activeTargetSpec = TRANSFER_TARGET_PROFILES[activeTargetId];
    const targetFit = evaluateTransferProfileFit(
      activeTargetId,
      latest.tactic,
      latest.tacticalTempo,
      latest.tacticalPressing
    );
    const baseFlopChance = (latest.currentCoach && ((latest.currentCoach as any).archetype === 'pragmatic_grinder' || latest.currentCoach.strength === 'Relegation Specialist')) ? 0.10 : 0.25;
    const isFlop = Math.random() < Math.max(0.05, Math.min(0.65, baseFlopChance + targetFit.flopRiskDelta));
    let ovrGain = isFlop ? -1 : Math.floor(Math.random() * 2) + 1;

    if (!isFlop && latest.currentCoach && ((latest.currentCoach as any).archetype === 'pragmatic_grinder' || latest.currentCoach.strength === 'Relegation Specialist')) {
      ovrGain += 1;
    }
    if (!isFlop && ovrGain > 0) {
      ovrGain = Math.min(ovrGain, getDeepTierActionOvrCap(latest.club.tier || 1, latest.club.baseOvr, 'loan'));
    }
    const loanCapCheck = applyLeagueCeilingToOvrGain(latest.club.baseOvr, ovrGain, {
      country: latest.club.country,
      tier: latest.club.tier,
      stadium: latest.club.stadium,
      fanBase: latest.club.fanBase,
      academyLevel: latest.club.academyLevel,
      reputation: latest.reputation,
      euroStatus: latest.euroStatus,
      isManaged: true,
    });
    if (!isFlop) {
      ovrGain = loanCapCheck.adjustedGain;
    }

    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.loansThisSeason = (updated.loansThisSeason || 0) + 1;
    if (!isFlop) {
      updated.squadProfileBonus = incrementSquadProfileBonus(updated.squadProfileBonus, activeTargetId, 0.5);
    }
    const preLoanOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrGain);
    const appliedLoanDelta = updated.club.baseOvr - preLoanOvr;
    updated.activeLoanOvrBoost = (updated.activeLoanOvrBoost || 0) + appliedLoanDelta;
    updated.club.ovr = updated.club.baseOvr;
    updated.maxOvrCap = Math.max(updated.maxOvrCap || 0, updated.club.baseOvr);
    updated.ovrHistory = recordOvrHistoryEntry(
      updated.ovrHistory,
      updated.year,
      appliedLoanDelta,
      isFlop ? `Loan Flop (${activeTargetSpec.shortLabel})` : `Loan Signed (${activeTargetSpec.shortLabel})`
    );
    updated.club.squadSize = (updated.club.squadSize || 24) + 1;
    latestGameStateRef.current = updated;
    setGameState(updated);

    if (isFlop) {
      showToast(
        lang === 'de'
          ? `Leihspieler (${activeTargetSpec.shortLabel}) enttäuscht. (GES -1)`
          : `${activeTargetSpec.shortLabel} loan flopped. Team chemistry disturbed (OVR -1).`,
        'error'
      );
      setLastTransferDeal({
        id: Date.now(),
        tone: 'error',
        title: `Loan ${activeTargetSpec.shortLabel} Flopped`,
        detail: `Free loan · OVR -1 · ${updated.loansThisSeason}/${MAX_LOANS_PER_SEASON} used`,
      });
    } else {
      const fitSuffix = targetFit.fit === 'aligned' ? ' · System Fit' : targetFit.fit === 'clash' ? ' · System Clash' : '';
      const capSuffix = loanCapCheck.cappedByLeague ? ` · League cap ${loanCapCheck.ceiling}` : '';
      showToast(
        lang === 'de'
          ? `Leihspieler (${activeTargetSpec.shortLabel}) integriert. GES +${ovrGain}!${capSuffix}`
          : `${activeTargetSpec.shortLabel} loan integrated! (OVR +${ovrGain}${fitSuffix}${capSuffix})`,
        'success'
      );
      setLastTransferDeal({
        id: Date.now(),
        tone: 'success',
        title: `Loan ${activeTargetSpec.shortLabel} Signed`,
        detail: `Free loan · OVR +${ovrGain}${fitSuffix}${capSuffix} · ${updated.loansThisSeason}/${MAX_LOANS_PER_SEASON} used`,
      });
    }
  };

  const computeSquadSaleQuote = (sourceState: GameState | null, attachSellOn: boolean) => {
    if (!sourceState) {
      return {
        canSell: false,
        reason: 'No active club',
        marketSaturationPct: 100,
        regFee: 0,
        starFee: 0,
        originalRegFee: 0,
        originalStarFee: 0,
        canSellStar: false,
      };
    }
    if ((sourceState.club.squadSize || 24) <= 18) {
      return {
        canSell: false,
        reason: lang === 'de' ? 'Kadergröße am Minimum!' : 'Squad size at minimum (18)!',
        marketSaturationPct: 100,
        regFee: 0,
        starFee: 0,
        originalRegFee: 0,
        originalStarFee: 0,
        canSellStar: false,
      };
    }
    const tier = sourceState.club.tier;
    const country = sourceState.club.country || 'GER';
    const leagueAvg = getLeagueInfo(tier, country)?.avgOvr || 60;
    const minOvr = Math.max(15, leagueAvg - 40);
    if (sourceState.club.baseOvr <= minOvr) {
      return {
        canSell: false,
        reason: lang === 'de' ? 'Kader-Qualität ist zu niedrig für weitere Verkäufe!' : 'Squad quality too low for further sales!',
        marketSaturationPct: 100,
        regFee: 0,
        starFee: 0,
        originalRegFee: 0,
        originalStarFee: 0,
        canSellStar: false,
      };
    }
    const salesCount = sourceState.squadSalesThisSeason || 0;
    const marketSaturation = sourceState.budget < 0 ? 0.9 : Math.pow(0.75, salesCount);
    const canSellStar = evaluateStarPlayerSaleEligibility({
      tier,
      clubOvr: sourceState.club.baseOvr,
      leagueAvgOvr: leagueAvg,
    });
    let ovrHealthMod = 1.0;
    if (sourceState.club.baseOvr <= 20) ovrHealthMod = 0.2;
    else if (sourceState.club.baseOvr <= 30) ovrHealthMod = 0.5;
    const baseRegFee = getLeagueScaledVal(tier, 12000, country);
    const baseStarFee = getLeagueScaledVal(tier, 35000, country);
    let regFee = Math.round(baseRegFee * marketSaturation * ovrHealthMod);
    let starFee = Math.round(baseStarFee * marketSaturation * ovrHealthMod);
    if (sourceState.clubIdentity === 'wonderkid') {
      regFee = Math.round(regFee * 1.35);
      starFee = Math.round(starFee * 1.35);
    }
    const originalRegFee = regFee;
    const originalStarFee = starFee;
    if (attachSellOn) {
      regFee = Math.max(1, Math.round(regFee * 0.85));
      starFee = Math.max(1, Math.round(starFee * 0.85));
    }
    return {
      canSell: true,
      marketSaturationPct: Math.round(marketSaturation * 100),
      regFee,
      starFee,
      originalRegFee,
      originalStarFee,
      canSellStar,
    };
  };

  const handleExecuteDirectSale = (saleType: 'regular' | 'star', withSellOnClause: boolean = false) => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 250);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const quote = computeSquadSaleQuote(latest, withSellOnClause);
    if (!quote.canSell) {
      showToast(quote.reason || 'Cannot sell players right now.', 'warning');
      return;
    }
    if (saleType === 'star' && !quote.canSellStar) {
      showToast('Peak Star sale is not eligible for this club right now.', 'warning');
      return;
    }

    const isStarSale = saleType === 'star';
    const fee = isStarSale ? quote.starFee : quote.regFee;
    const origFee = isStarSale ? quote.originalStarFee : quote.originalRegFee;
    const ovrDrop = isStarSale ? -4 : -2;
    const updated: GameState = { ...latest, club: { ...latest.club } };
    updated.budget = adjustBudget(updated.budget, fee);
    updated.transferIncome = (updated.transferIncome || 0) + fee;
    const preSaleOvr = updated.club.baseOvr;
    updated.club.baseOvr = adjustOvr(updated.club.baseOvr, ovrDrop);
    updated.club.ovr = updated.club.baseOvr;
    updated.ovrHistory = recordOvrHistoryEntry(
      updated.ovrHistory,
      updated.year,
      updated.club.baseOvr - preSaleOvr,
      isStarSale ? 'Sold Peak Star' : 'Sold Squad Regular'
    );
    updated.squadSalesThisSeason = (updated.squadSalesThisSeason || 0) + 1;
    updated.club.squadSize = Math.max(18, (updated.club.squadSize || 24) - 1);
    updated.squadAvgAge = shiftSquadAge(updated.squadAvgAge, 'sell_player');
    if (withSellOnClause) {
      const { clause } = createSellOnClause({
        playerName: isStarSale ? `Star Player (${updated.year})` : `Squad Regular (${updated.year})`,
        soldYear: updated.year,
        baseSaleValueK: origFee,
        sellOnPct: 20,
      });
      updated.pendingSellOnClauses = [...(updated.pendingSellOnClauses || []), clause];
    }
    latestGameStateRef.current = updated;
    setGameState(updated);
    showToast(
      isStarSale
        ? `Peak Star sold! +${formatMoney(fee)} received (OVR -4)${withSellOnClause ? ' + 20% Sell-On Clause attached.' : '.'}`
        : `Regular player sold! +${formatMoney(fee)} received (OVR -2)${withSellOnClause ? ' + 20% Sell-On Clause attached.' : '.'}`,
      'success'
    );
    setLastTransferDeal({
      id: Date.now(),
      tone: 'success',
      title: isStarSale ? 'Peak Star Sold' : 'Regular Player Sold',
      detail: `+${formatMoney(fee)} · OVR ${ovrDrop}${withSellOnClause ? ' · +20% Sell-On' : ''}`,
    });
  };

  const handleSellPlayer = (withSellOnClause?: boolean) => {
    if (isProcessingAction.current) return;
    isProcessingAction.current = true;
    setTimeout(() => isProcessingAction.current = false, 300);
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const attachSellOn = withSellOnClause === true;
    const quote = computeSquadSaleQuote(latest, attachSellOn);
    if (!quote.canSell) {
      showToast(quote.reason || 'Cannot sell players right now.', 'warning');
      return;
    }
    const { regFee, starFee, originalRegFee, originalStarFee, canSellStar, marketSaturationPct } = quote;
    const sellOnSuffix = attachSellOn ? ' + 20% Sell-On' : '';

    const event: GameEvent = {
      type: 'squad_sale',
      saleVal: regFee,
      extraData: { starFee, withSellOnClause: attachSellOn, originalRegFee, originalStarFee },
      title: {
        de: 'KADERVERKLEINERUNG & SPIELERVERKAUF',
        en: 'SQUAD DOWNSIZING & PLAYER SALES',
      },
      desc: {
        de: `Verkaufe Spieler zur Kaderverjüngung oder Schuldensenkung. Aktueller Marktwert-Modifikator: ${marketSaturationPct}%`,
        en: `Sell squad members for generational transition or debt reduction. Market value modifier: ${marketSaturationPct}%${attachSellOn ? ' · 20% Sell-On Clause attached (85% upfront cash, matures in 2-3 seasons).' : ''}`,
      },
      opt1: {
        title: { de: `Stammspieler verkaufen (+${formatMoney(regFee)}${sellOnSuffix}, GES -2)`, en: `Sell Regular Player (+${formatMoney(regFee)}${sellOnSuffix}, OVR -2)` },
        icon: 'fa-user-minus',
        goodPct: 100,
        goodTxt: { de: `+${formatMoney(regFee)}!`, en: `+${formatMoney(regFee)}!` }
      },
      opt2: {
        title: { de: 'Abbrechen', en: 'Cancel' },
        icon: 'fa-xmark'
      },
      ...(canSellStar ? {
        opt3: {
          title: { de: `Star-Veteran verkaufen (+${formatMoney(starFee)}${sellOnSuffix}, GES -4)`, en: `Cash In on Peak Star / Veteran (+${formatMoney(starFee)}${sellOnSuffix}, OVR -4)` },
          icon: 'fa-star-half-stroke',
          goodPct: 100,
          goodTxt: { de: `+${formatMoney(starFee)}!`, en: `+${formatMoney(starFee)}!` }
        }
      } : {})
    };
    enqueueEvent(event);
  };

  const handleSelectRecruitmentChannel = (channel: RecruitmentChannelId) => {
    setGameState((prev) => {
      if (!prev) return prev;
      if (channel === 'bosman_free' && prev.bosmanUsedThisSeason) return prev;
      const next: GameState = { ...prev, recruitmentChannel: channel };
      latestGameStateRef.current = next;
      return next;
    });
  };

  const handleSelectTransferTargetProfile = (profile: TransferTargetProfileId) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const next: GameState = { ...prev, transferTargetProfile: profile };
      latestGameStateRef.current = next;
      return next;
    });
  };

  return {
    handleBidReg,
    handleBidKey,
    handleGalacticoTransfer,
    handleLoanPlayer,
    computeSquadSaleQuote,
    handleExecuteDirectSale,
    handleSellPlayer,
    handleSelectRecruitmentChannel,
    handleSelectTransferTargetProfile,
  };
}
