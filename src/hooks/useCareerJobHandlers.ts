import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  BoardVision,
  Club,
  ClubKitConfig,
  Coach,
  GameEvent,
  GameState,
  Language,
  TransferSaga,
} from '../types';
import {
  calculateInitialFanBase,
  formatNum,
  getLeagueInfo,
  getMaxTier,
  getStartingBudget,
  isReserveClub,
  rand,
  setGlobalCurrencyCountry,
} from '../data/gameConstants';
import { applyCustomClubIdentity } from '../engine/clubIdentitySync';
import { generateExistingCoachForClub } from '../engine/coachEngine';
import { generateBoardVision } from '../engine/boardVisionEngine';
import { rollGrassrootsTvCupDraw } from '../engine/seasonSimEngine';
import { calculateClubLeagueHistory } from '../engine/clubProgressionEngine';
import { getSafeDefaultClubs, parseAndNormalizeModBudget } from '../engine/moddingEngine';
import {
  calculateInitialBoardTarget,
  findTierSwapCandidateIndex,
} from '../engine/realismAndFlowRules';
import {
  computeNextManagedClubYearsDirected,
  findClubInDbSafe,
  resolveEuroStatusForJoinedClub,
} from '../engine/clubChangeHelpers';
import { shouldDefaultUltrasStanding } from '../engine/stadiumSeatPatternEngine';
import { getDefaultSectionSeatingForNewClub } from '../engine/stadiumStandingSections';
import { assignRival } from '../utils/rivalHelpers';
import { autoRepairClubsDb } from '../utils/modSafeguards';
import { safeSaveClubsDb, safeSaveGameState } from '../utils/storageManager';
import type { InlineSimState } from '../components/WorkspaceTabs';
import type { ModalType } from '../components/TrophyModal';
import { trackEvent } from '../analytics';

// Realistic & Incremental Job Offers Generator aligned with Director Reputation, Country Preference & Performance
export const generateJobOffers = (state: GameState, currentClubsDb: Club[], count = 2): Club[] => {
  const userCountry = state.club.country || 'GER';
  const rep = state.reputation || 50;
  const curTier = state.club.tier;
  const hasWonCL = state.clWins > 0 || Boolean(state.history && state.history.some((h) => h.trophiesThisYear?.cl));

  const historyTrophySum = (state.history || []).reduce((acc, h) => {
    const tr = h?.trophiesThisYear;
    if (!tr) return acc;
    return acc + (tr.cl || 0) + (tr.el || 0) + (tr.ecl || 0) + (tr.cwc || 0) + (tr.bl || 0) + (tr.dfb || 0) + (tr.efl || 0) + (tr.lower || 0) + (tr.reg || 0);
  }, 0);
  const totalCareerTrophies = Math.max(
    state.totals?.trophies || 0,
    state.trophyHistory?.length || 0,
    state.trophies?.length || 0,
    historyTrophySum
  );

  const lastHist = state.history && state.history.length > 0 ? state.history[state.history.length - 1] : null;
  const lastPos = lastHist ? lastHist.pos : 1;
  const wonLeagueTitle = lastHist ? lastHist.pos === 1 : false;
  const everWonLeagueTitle =
    wonLeagueTitle ||
    Boolean(state.history && state.history.some((h) => h.pos === 1 || h.trophiesThisYear?.bl));

  const isBadSeason = lastPos >= 10 && !(rep >= 88 && totalCareerTrophies >= 2);

  const isHeavyweightEligible =
    !isBadSeason &&
    (hasWonCL ||
      rep >= 85 ||
      (rep >= 78 && (totalCareerTrophies >= 2 || everWonLeagueTitle)) ||
      (curTier === 1 && wonLeagueTitle && rep >= 75));

  let targetTiers: number[] = [];

  if (!isBadSeason && (isHeavyweightEligible || hasWonCL || rep >= 80)) {
    targetTiers = [1];
  } else if (isBadSeason) {
    targetTiers = [curTier, Math.min(getMaxTier(userCountry, currentClubsDb), curTier + 1), Math.min(getMaxTier(userCountry, currentClubsDb), curTier + 2)];
  } else {
    let canStepUp = false;
    if (curTier >= 5 && (rep >= 30 || lastPos <= 3)) canStepUp = true;
    else if (curTier === 4 && (rep >= 45 || lastPos <= 2)) canStepUp = true;
    else if (curTier === 3 && (rep >= 65 || lastPos === 1)) canStepUp = true;
    else if (curTier === 2 && (rep >= 75 || lastPos === 1)) canStepUp = true;

    const canJumpTwoTiers = wonLeagueTitle && rep >= 65 && curTier >= 4;

    if (canJumpTwoTiers) {
      targetTiers = [curTier - 2, curTier - 1, curTier];
    } else if (canStepUp && curTier > 1) {
      targetTiers = [curTier - 1, curTier];
    } else {
      targetTiers = [curTier, Math.min(getMaxTier(userCountry, currentClubsDb), curTier + 1)];
    }
  }

  const maxAllowedOvr = isHeavyweightEligible
    ? 100
    : isBadSeason
    ? Math.min(state.club.baseOvr - 2, 85)
    : Math.max(state.club.baseOvr + 2, 70 + Math.floor(rep / 4));

  let validClubs = currentClubsDb.filter(c => c.baseOvr <= maxAllowedOvr && !isReserveClub(c.name) && !c.isReserve);
  if (validClubs.filter(c => targetTiers.includes(c.tier)).length === 0) {
    validClubs = currentClubsDb.filter(c => c.baseOvr <= Math.max(86, maxAllowedOvr + 5) && !isReserveClub(c.name) && !c.isReserve);
  }

  let sameCountryCandidates = validClubs.filter(
    (c) => c.id !== state.club.id && (c.country || 'GER') === userCountry && targetTiers.includes(c.tier) && !c.isInsolventGiant
  );

  let intlCandidates = validClubs.filter(
    (c) => c.id !== state.club.id && (c.country || 'GER') !== userCountry && targetTiers.includes(c.tier) && !c.isInsolventGiant
  );

  if (isBadSeason) {
    sameCountryCandidates.sort((a, b) => Math.abs(a.baseOvr - state.club.baseOvr) - Math.abs(b.baseOvr - state.club.baseOvr));
    intlCandidates.sort((a, b) => Math.abs(a.baseOvr - state.club.baseOvr) - Math.abs(b.baseOvr - state.club.baseOvr));
  } else if (isHeavyweightEligible || rep >= 75) {
    sameCountryCandidates.sort((a, b) => b.baseOvr - a.baseOvr);
    intlCandidates.sort((a, b) => b.baseOvr - a.baseOvr);
    const topDomFloor = sameCountryCandidates.length > 0 ? Math.max(76, sameCountryCandidates[0].baseOvr - 6) : 76;
    const filteredDom = sameCountryCandidates.filter(c => c.baseOvr >= topDomFloor);
    if (filteredDom.length > 0) sameCountryCandidates = filteredDom;
    const filteredIntl = intlCandidates.filter(c => c.baseOvr >= 82);
    if (filteredIntl.length > 0) intlCandidates = filteredIntl;
  }

  const result: Club[] = [];

  if (isHeavyweightEligible) {
    const topGiantNames = [
      'Madrid FC', 'Madrid Blanco', 'Real Madrid', 'Real Madrid CF',
      'Catalonia FC', 'Barcelona', 'FC Barcelona',
      'Manchester Blue', 'Manchester City', 'Manchester Red', 'Manchester United',
      'North London Red', 'London Cannon', 'Arsenal', 'Arsenal FC',
      'FC Bavaria', 'Bavaria München', 'FC Bayern München', 'Bayern Munich',
      'SV Leverkusen 04', 'Bayer Leverkusen', 'Bayer 04 Leverkusen',
      'PSG', 'Paris Saint-Germain',
      'Sporting CP', 'SL Benfica', 'S.L. Benfica', 'FC Porto',
      'Borussia West', 'Prussia Dortmund', 'Borussia Dortmund',
      'Milan Blue', 'Inter', 'Inter Milan', 'AC Milan',
      'Piemonte Calcio', 'Juventus', 'Juventus FC',
      'Merseyside Red', 'Liverpool Red', 'Liverpool', 'Liverpool FC',
      'Madrid Rojo y Blanco', 'Atlético Madrid', 'Atlético de Madrid',
      'London Blue', 'Chelsea', 'Chelsea FC',
    ];
    const minGiantOvr = rep >= 90 || (rep >= 85 && totalCareerTrophies >= 2) || hasWonCL ? 84 : 82;
    let giantCandidates = currentClubsDb.filter(
      (c) =>
        c.id !== state.club.id &&
        c.tier === 1 &&
        !c.isInsolventGiant &&
        !isReserveClub(c.name) &&
        !c.isReserve &&
        (c.baseOvr >= minGiantOvr || (topGiantNames.includes(c.name) && c.baseOvr >= 82))
    );
    if (giantCandidates.length < 3) {
      giantCandidates = currentClubsDb.filter(
        (c) =>
          c.id !== state.club.id &&
          c.tier === 1 &&
          !c.isInsolventGiant &&
          !isReserveClub(c.name) &&
          !c.isReserve &&
          (topGiantNames.includes(c.name) || c.baseOvr >= 80)
      );
    }
    if (giantCandidates.length > 0) {
      const maxGiantSlots = count >= 5 ? Math.max(2, count - 2) : count;
      const domGiants = giantCandidates
        .filter((c) => (c.country || 'GER') === userCountry)
        .sort((a, b) => b.baseOvr - a.baseOvr);
      const intlGiants = giantCandidates
        .filter((c) => (c.country || 'GER') !== userCountry)
        .sort((a, b) => b.baseOvr - a.baseOvr);

      if (count >= 5) {
        const domPool = domGiants.length > 0 ? [...domGiants] : [...sameCountryCandidates];
        const targetDomSlots = Math.min(2, domPool.length, Math.floor(maxGiantSlots / 2));
        for (let i = 0; i < targetDomSlots && result.length < maxGiantSlots; i++) {
          const topWindow = Math.min(domPool.length, 4);
          const idx = Math.floor(Math.random() * topWindow);
          result.push(domPool[idx]);
          domPool.splice(idx, 1);
        }
        const intlPool = [...intlGiants];
        while (result.length < maxGiantSlots && intlPool.length > 0) {
          const topWindow = Math.min(intlPool.length, 8);
          const idx = Math.floor(Math.random() * topWindow);
          result.push(intlPool[idx]);
          intlPool.splice(idx, 1);
        }
      }

      const availableGiants = giantCandidates
        .filter((c) => !result.some((r) => r.id === c.id))
        .sort((a, b) => b.baseOvr - a.baseOvr);
      while (result.length < maxGiantSlots && availableGiants.length > 0) {
        const topWindow = Math.min(availableGiants.length, 10);
        const idx = Math.floor(Math.random() * topWindow);
        result.push(availableGiants[idx]);
        availableGiants.splice(idx, 1);
      }
    }
  }

  if (!isBadSeason && rep >= 30 && result.length < count) {
    const fallenGiantCandidates = currentClubsDb.filter(
      (c) => c.id !== state.club.id && !isReserveClub(c.name) && !c.isReserve && c.isInsolventGiant && Math.abs(c.tier - curTier) <= 2 && !result.some((r) => r.id === c.id)
    );
    if (fallenGiantCandidates.length > 0 && (count >= 5 || (!isHeavyweightEligible && Math.random() < 0.70))) {
      const pickedFallenGiant = fallenGiantCandidates[Math.floor(Math.random() * fallenGiantCandidates.length)];
      result.push({ ...pickedFallenGiant, isInsolventGiant: true });
    }

    if (count >= 5 && result.filter((r) => r.isInsolventGiant).length < 2) {
      const sleepingOrFallenPool = currentClubsDb.filter(
        (c) =>
          c.id !== state.club.id &&
          !isReserveClub(c.name) &&
          !c.isReserve &&
          !result.some((r) => r.id === c.id) &&
          (c.isInsolventGiant || (c.tier >= 2 && ((c.stadium || 0) >= 28000 || (c.fanBase || 0) >= 80000)))
      );
      const domesticFallen = sleepingOrFallenPool.filter((c) => (c.country || 'GER') === userCountry);
      const intlFallen = sleepingOrFallenPool.filter((c) => (c.country || 'GER') !== userCountry);

      if (domesticFallen.length > 0 && result.length < count && !result.some((r) => r.isInsolventGiant && (r.country || 'GER') === userCountry)) {
        const pickDom = domesticFallen[Math.floor(Math.random() * domesticFallen.length)];
        result.push({ ...pickDom, isInsolventGiant: true });
      }
      if (intlFallen.length > 0 && result.length < count && result.filter((r) => r.isInsolventGiant).length < 2) {
        const pickIntl = intlFallen[Math.floor(Math.random() * intlFallen.length)];
        result.push({ ...pickIntl, isInsolventGiant: true });
      } else if (sleepingOrFallenPool.length > 0 && result.length < count && result.filter((r) => r.isInsolventGiant).length === 0) {
        const pickAny = sleepingOrFallenPool[Math.floor(Math.random() * sleepingOrFallenPool.length)];
        result.push({ ...pickAny, isInsolventGiant: true });
      }
    }
  }

  while (result.length < count) {
    const roll = Math.random();
    const intlChance = hasWonCL || rep >= 80 ? 0.50 : 0.20;

    if (roll < intlChance && intlCandidates.length > 0) {
      const unusedIntl = intlCandidates.filter((c) => !result.some((r) => r.id === c.id));
      if (unusedIntl.length > 0) {
        const poolSize = isBadSeason ? Math.min(3, unusedIntl.length) : unusedIntl.length;
        const picked = unusedIntl[Math.floor(Math.random() * poolSize)];
        result.push(picked);
        continue;
      }
    }

    const unusedSame = sameCountryCandidates.filter((c) => !result.some((r) => r.id === c.id));
    if (unusedSame.length > 0) {
      const poolSize = isBadSeason ? Math.min(3, unusedSame.length) : unusedSame.length;
      const picked = unusedSame[Math.floor(Math.random() * poolSize)];
      result.push(picked);
    } else {
      const fallbackTarget = currentClubsDb.filter(
        (c) => c.id !== state.club.id && !isReserveClub(c.name) && !c.isReserve && targetTiers.includes(c.tier) && !result.some((r) => r.id === c.id)
      );
      if (fallbackTarget.length > 0) {
        const picked = fallbackTarget[Math.floor(Math.random() * fallbackTarget.length)];
        result.push(picked);
      } else {
        const absoluteFallback = currentClubsDb.filter(
          (c) => c.id !== state.club.id && !isReserveClub(c.name) && !c.isReserve && (!hasWonCL || c.tier === 1) && !result.some((r) => r.id === c.id)
        );
        if (absoluteFallback.length > 0) {
          const picked = absoluteFallback[Math.floor(Math.random() * absoluteFallback.length)];
          result.push(picked);
        } else {
          break;
        }
      }
    }
  }

  if (result.length === 0) {
    const emergencyPool = (currentClubsDb.length > 0 ? currentClubsDb : getSafeDefaultClubs()).filter(
      (c) => c.id !== state.club.id && !isReserveClub(c.name) && !c.isReserve
    );
    for (let i = 0; i < Math.min(count, emergencyPool.length); i++) {
      result.push(emergencyPool[i]);
    }
  }

  return result.map(club => {
    let narrative = '';
    const r = Math.random();

    const c = club.country || 'GER';
    const isEurope = ['ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'SCO', 'WAL', 'AUT', 'SUI', 'POL', 'TUR'].includes(c);
    const isNA = ['USA', 'CAN', 'MEX'].includes(c);
    const isSA = ['BRA', 'ARG', 'COL', 'ECU'].includes(c);
    const isAsia = ['JPN', 'AUS'].includes(c);

    let continentName = 'the continent';
    if (isEurope) continentName = 'Europe';
    if (isNA) continentName = 'North America';
    if (isSA) continentName = 'South America';
    if (isAsia) continentName = 'Asia';

    let cupName = 'continental';
    if (isEurope) cupName = 'Champions Cup';
    if (isNA) cupName = 'Champions Cup';
    if (isSA) cupName = 'Copa Libertadores';
    if (isAsia) cupName = 'Champions Cup';

    const clubLeagueName = getLeagueInfo(club.tier, c)?.name || `Tier ${club.tier}`;
    const stadiumSeats = formatNum(club.stadium || 30000);
    const insolventNarratives = [
      `Fallen Giant Recovery: Once a proud powerhouse with a ${stadiumSeats}-seat stadium, financial mismanagement has left them in ${clubLeagueName}. Stabilize the books and lead them back to the top flight.`,
      `Fallen Giant Recovery: A historic institution stripped of its former glory. Clear the toxic wage bill, rebuild around youth, and restore ${club.name} to Tier 1.`,
      `Fallen Giant Recovery: Over ${stadiumSeats} seats wait to roar again. Years of boardroom chaos buried this giant in ${clubLeagueName} — your mandate is full sporting and financial resurrection.`,
      'A points deduction has left the club at the bottom of the table. You need a miracle run to save them from liquidation.',
      'The owner has frozen all funds. You must sell your best players to balance the books and survive with academy prospects.',
      'A fallen giant stripped of its former glory. Free the club from crippling debt and return it to the top flight.',
      'Massive financial irregularities have ruined this historic club. Your sole mandate is freeing debt and restoring their legendary status.',
      'Bankrupted and broken. Clear the debt, win back the fans, and bring this club back to fame.'
    ];

    const tier1Narratives = [
      `The board expects ${cupName} football. Massive pressure to deliver immediate results.`,
      'Rebuilding phase. The squad is aging and the board wants a young, dynamic manager to overhaul the roster.',
      `A historic powerhouse looking to dominate domestically and conquer ${continentName}. High budget, but zero patience for failure.`,
      'A newly wealthy consortium has taken over. Money is no object, but the expectations are astronomically high.',
      'The club has lost its identity. They want a tactical purist to implement a distinct philosophy and win with style.',
      'A bitter rival has dominated the league for too long. The board demands you break their streak and bring the title home.',
      "An aging 'golden generation' has one last chance at glory. Deliver a major trophy before the squad requires a total rebuild.",
      "The trophy cabinet has been gathering dust for a decade. The board demands you win trophies and restore the club's aura of invincibility.",
      'A sleeping giant. Bring the club back to fame by winning the league and asserting dominance on the continental stage.'
    ];

    const tier2Narratives = [
      'Ambitious ownership group aiming for top flight promotion within 2 seasons. Solid transfer war chest available.',
      "Struggling to stay afloat. The primary objective is surviving relegation and stabilizing the club's finances.",
      'A sleeping giant stuck in the second division. Desperate for a manager to awaken the fanbase and lead a promotion charge.',
      'A perennial mid-table club. The board wants a tactical innovator to finally push them into the playoff spots.',
      'Recently relegated and in free-fall. You need to stop the bleeding, clear out the deadwood, and bounce straight back up.',
      'The club has repeatedly stumbled in the playoffs. They need a proven winner to finally cross the finish line into the top flight.',
      'Recently acquired by a data-driven syndicate. You are expected to find undervalued gems and flip them while competing for promotion.',
      'A former heavyweight whose legacy has faded. Bring the club back to fame by securing promotion and winning cup silverware.',
      'Saddled with historical debt, the board wants a sporting director who can free up wages while building a trophy-winning squad.'
    ];

    const lowerTierNarratives = [
      'The board has heavily invested in the squad. They expect promotion at all costs this season, anything less is a failure.',
      'A financially prudent club looking to sustain their league status and organically grow through youth development.',
      'Currently battling the drop. You have been brought in as a firefighter — avoid relegation to the amateur leagues at all costs.',
      'Fierce local rivalry demands dominance. The fans care more about beating the local neighbors than winning the league.',
      'Extremely tight finances. You will need to rely heavily on the youth academy and free transfers to survive.',
      'A community-owned club with passionate ultras. They want aggressive, attacking football and a strong cup run.',
      'A tiny village club punching above its weight. Facilities are poor, but team spirit is incredibly high.',
      'Backed by a controversial local businessman. He demands attacking football and expects back-to-back promotions.',
      'The stadium is far too small for their ambitions. Build a squad that can generate enough revenue to fund an expansion.',
      'A newly formed phoenix club climbing the pyramid. The fans own the team and demand 100% effort every single match.',
      'Stuck in a long-term trophy drought. Even a minor regional cup run would make you a local legend here.',
      'Drowning in old debt from past mismanagement. Your goal: free the debt, win trophies, and bring this forgotten club back to fame.'
    ];

    if (club.isInsolventGiant) {
      narrative = insolventNarratives[Math.floor(r * insolventNarratives.length)];
    } else if (club.tier === 1) {
      narrative = tier1Narratives[Math.floor(r * tier1Narratives.length)];
    } else if (club.tier === 2) {
      narrative = tier2Narratives[Math.floor(r * tier2Narratives.length)];
    } else {
      narrative = lowerTierNarratives[Math.floor(r * lowerTierNarratives.length)];
    }
    return { ...club, narrative };
  });
};

export interface ClubIntroPayload {
  club: Club;
  coach?: Coach;
  targetPos: number;
  budget: number;
  rivalName?: string;
  boardVision?: BoardVision;
}

export interface ActiveModalPayload {
  resolve?: () => void;
  title: string;
  message: string;
  type: ModalType;
  logo?: string;
  prizeMoney?: number;
}

export interface UseCareerJobHandlersDeps {
  gameState: GameState | null;
  clubsDb: Club[];
  latestGameStateRef: MutableRefObject<GameState | null>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setClubsDb: Dispatch<SetStateAction<Club[]>>;
  setInlineSim: Dispatch<SetStateAction<InlineSimState>>;
  setSeasonFinishData: Dispatch<SetStateAction<any>>;
  setShowJobMarketModal: Dispatch<SetStateAction<boolean>>;
  setActiveTransferSaga: Dispatch<SetStateAction<TransferSaga | null>>;
  setEventQueue: Dispatch<SetStateAction<GameEvent[]>>;
  setClubIntroData: Dispatch<SetStateAction<ClubIntroPayload | null>>;
  setActiveModal: Dispatch<SetStateAction<ActiveModalPayload | null>>;
  isModActive: boolean;
  lang: Language | string;
  localStorageKey: string;
  clubsDbStorageKey: string;
  dynamicUniverseStorageKey: string;
  adjustOvr: (current: number | undefined, change: number, min?: number, max?: number) => number;
  saveHighscore: (stateToSave: GameState) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useCareerJobHandlers({
  gameState,
  clubsDb,
  latestGameStateRef,
  setGameState,
  setClubsDb,
  setInlineSim,
  setSeasonFinishData,
  setShowJobMarketModal,
  setActiveTransferSaga,
  setEventQueue,
  setClubIntroData,
  setActiveModal,
  isModActive,
  lang,
  localStorageKey,
  clubsDbStorageKey,
  dynamicUniverseStorageKey,
  adjustOvr,
  saveHighscore,
  showToast,
}: UseCareerJobHandlersDeps) {
  const handleSaveCustomization = (
    name: string,
    color: string,
    logo: string,
    narrative: string,
    customKit?: ClubKitConfig
  ) => {
    setGameState(prev => {
      if (!prev) return prev;
      const dbBaseline = clubsDb.find(
        c => c.id === prev.club.id || String(c.id) === String(prev.club.id)
      );
      const updated: GameState = {
        ...prev,
        club: applyCustomClubIdentity(
          prev.club,
          { name, color, logo, narrative, customKit },
          dbBaseline
        ),
      };
      latestGameStateRef.current = updated;
      return updated;
    });
  };

  const handleAcceptJobOffer = (newClub: Club) => {
    const currentSnap = latestGameStateRef.current || gameState;
    const newClubKey = String(newClub.id || newClub.name);
    const existingInDb = findClubInDbSafe(clubsDb, newClub);
    const savedFacilities = currentSnap?.managedClubFacilities?.[newClubKey];
    const preservedStadium = Math.max(newClub.stadium || 0, existingInDb?.stadium || 0, savedFacilities?.stadium || 0);

    const newClubLower = newClub.name ? newClub.name.toLowerCase().trim() : '';
    const newClubCountry = newClub.country || existingInDb?.country || 'GER';
    const livingTier = (currentSnap?.livingTiers && (
      (newClub.id != null ? currentSnap.livingTiers[newClub.id] : undefined) ??
      (newClubLower ? currentSnap.livingTiers[`${newClubCountry}_${newClubLower}`] : undefined) ??
      (newClubLower ? currentSnap.livingTiers[newClubLower] : undefined)
    ));
    const targetTier = (typeof livingTier === 'number' && livingTier >= 1)
      ? livingTier
      : ((existingInDb && typeof existingInDb.tier === 'number' && existingInDb.tier >= 1) ? existingInDb.tier : newClub.tier);
    const targetBaseOvr = (existingInDb && typeof existingInDb.baseOvr === 'number' && existingInDb.baseOvr > 0)
      ? existingInDb.baseOvr
      : (newClub.baseOvr || 70);

    const isTargetInsolvent = Boolean(newClub.isInsolventGiant || existingInDb?.isInsolventGiant);
    const ovrFacilityFloor = isTargetInsolvent
      ? 1
      : targetBaseOvr >= 90
      ? 5
      : targetBaseOvr >= 85
      ? 4
      : targetBaseOvr >= 80
      ? 3
      : targetBaseOvr >= 75 || targetTier === 1
      ? 2
      : 1;
    const preservedAcademy = Math.max(
      ovrFacilityFloor,
      newClub.academyLevel || 1,
      existingInDb?.academyLevel || 1,
      savedFacilities?.academyLevel || 1
    );
    const preservedMedical = Math.max(
      ovrFacilityFloor,
      newClub.medicalLevel || 1,
      existingInDb?.medicalLevel || 1,
      savedFacilities?.medicalLevel || 1
    );

    const initialFans = calculateInitialFanBase(preservedStadium, targetTier, isReserveClub(newClub.name), newClub.country || 'GER', newClub.name);
    const incumbentCoach = generateExistingCoachForClub(targetTier, newClub.country || existingInDb?.country || 'GER');
    const boostedNewClubOvr = incumbentCoach
      ? adjustOvr(targetBaseOvr, incumbentCoach.ovrBoost || 0)
      : targetBaseOvr;
    const incumbentCoachWithApplied = incumbentCoach
      ? { ...incumbentCoach, appliedOvrBoost: boostedNewClubOvr - targetBaseOvr }
      : undefined;
    const resolvedNewClub: Club = {
      ...newClub,
      tier: targetTier,
      baseOvr: boostedNewClubOvr,
      ovr: boostedNewClubOvr,
      originalStartLeague: newClub.originalStartLeague ?? existingInDb?.originalStartLeague ?? targetTier,
      stadium: preservedStadium,
      academyLevel: preservedAcademy,
      medicalLevel: preservedMedical,
      morale: 75,
      fanBase: isReserveClub(newClub.name) ? initialFans : Math.max(newClub.fanBase || 0, existingInDb?.fanBase || 0, savedFacilities?.fanBase || 0, initialFans),
    };
    setGlobalCurrencyCountry(resolvedNewClub.country || 'GER');
    const startingBudget = Math.max(
      0,
      typeof newClub.offerBudget === 'number' && Number.isFinite(newClub.offerBudget) && newClub.offerBudget > 0
        ? Math.round(newClub.offerBudget)
        : newClub.currentBudget != null
        ? parseAndNormalizeModBudget(newClub.currentBudget, targetTier, newClub.country || 'GER')
        : getStartingBudget(targetTier, newClub.country || 'GER')
    );

    const newLeagueInfoObj = getLeagueInfo(targetTier, resolvedNewClub.country || 'GER');
    const newAvgOvr = newLeagueInfoObj.avgOvr || 65;
    const targetPos = calculateInitialBoardTarget(
      resolvedNewClub.baseOvr,
      newAvgOvr,
      targetTier
    );

    const assignedRival = assignRival(resolvedNewClub, clubsDb);
    const rivalName = assignedRival?.name;
    const assignedBoardVision = generateBoardVision(resolvedNewClub, currentSnap?.year || 2026);
    const newClubCupDraw = rollGrassrootsTvCupDraw(targetTier, resolvedNewClub.country || 'GER', clubsDb, isModActive, resolvedNewClub.name);

    if (currentSnap && currentSnap.club) {
      const departingClub = currentSnap.club;
      setClubsDb(prevDb => {
        const newDb = [...prevDb];
        const departingCountry = (departingClub.country || 'GER').toUpperCase();
        const prevIdx = newDb.findIndex(c => (departingClub.id != null && (c.id === departingClub.id || String(c.id) === String(departingClub.id))) || ((c.country || 'GER').toUpperCase() === departingCountry && c.name.toLowerCase().trim() === departingClub.name.toLowerCase().trim()));
        if (prevIdx !== -1) {
          const departingCoachBoost = currentSnap.currentCoach?.appliedOvrBoost ?? currentSnap.currentCoach?.ovrBoost ?? 0;
          const departingTempBoost =
            (currentSnap.activeLoanOvrBoost || 0) +
            (currentSnap.youthChampOvrBoost || 0) +
            (currentSnap.veteranRingerActive ? (currentSnap.veteranRingerOvrGain ?? 5) : 0);
          const trueDepartingBaseOvr = adjustOvr(departingClub.baseOvr || 60, -(departingCoachBoost + departingTempBoost));
          newDb[prevIdx] = {
            ...newDb[prevIdx],
            ...departingClub,
            tier: departingClub.tier,
            baseOvr: Math.max(trueDepartingBaseOvr || 0, newDb[prevIdx].baseOvr || 0),
            stadium: Math.max(departingClub.stadium || 0, newDb[prevIdx].stadium || 0),
            academyLevel: Math.max(departingClub.academyLevel || 1, newDb[prevIdx].academyLevel || 1),
            medicalLevel: Math.max(departingClub.medicalLevel || 1, newDb[prevIdx].medicalLevel || 1),
            fanBase: Math.max(departingClub.fanBase || 0, newDb[prevIdx].fanBase || 0),
          };
        }
        const newIdx = newDb.findIndex(c => (newClub.id != null && (c.id === newClub.id || String(c.id) === String(newClub.id))) || ((c.country || 'GER').toUpperCase() === newClubCountry.toUpperCase() && c.name.toLowerCase().trim() === newClub.name.toLowerCase().trim()));
        if (newIdx !== -1) {
          const oldTierOfNewClub = newDb[newIdx].tier;
          if (oldTierOfNewClub !== targetTier && targetTier >= 1) {
            const swapCandIdx = findTierSwapCandidateIndex(newDb, newIdx, targetTier, departingClub.id);
            if (swapCandIdx !== -1) {
              newDb[swapCandIdx] = {
                ...newDb[swapCandIdx],
                tier: oldTierOfNewClub,
              };
            }
          }
          newDb[newIdx] = {
            ...newDb[newIdx],
            tier: targetTier,
            baseOvr: targetBaseOvr,
            stadium: Math.max(preservedStadium, newDb[newIdx].stadium || 0),
            academyLevel: Math.max(preservedAcademy, newDb[newIdx].academyLevel || 1),
            medicalLevel: Math.max(preservedMedical, newDb[newIdx].medicalLevel || 1),
          };
        }
        const repaired = autoRepairClubsDb(newDb, isModActive, currentSnap);
        safeSaveClubsDb(dynamicUniverseStorageKey, repaired);
        safeSaveClubsDb(clubsDbStorageKey, repaired);
        return repaired;
      });
    }

    setGameState((prev) => {
      if (!prev) return prev;
      const nextFacilities = { ...(prev.managedClubFacilities || {}) };
      if (prev.club) {
        const prevKey = String(prev.club.id || prev.club.name);
        nextFacilities[prevKey] = {
          tier: prev.club.tier,
          stadium: Math.max(prev.club.stadium || 0, nextFacilities[prevKey]?.stadium || 0),
          academyLevel: Math.max(prev.club.academyLevel || 1, nextFacilities[prevKey]?.academyLevel || 1),
          medicalLevel: Math.max(prev.club.medicalLevel || 1, nextFacilities[prevKey]?.medicalLevel || 1),
          fanBase: Math.max(prev.club.fanBase || 0, nextFacilities[prevKey]?.fanBase || 0),
          peakOvr: Math.max(prev.club.baseOvr || 0, nextFacilities[prevKey]?.peakOvr || 0),
          yearsDirected: computeNextManagedClubYearsDirected(
            nextFacilities[prevKey]?.yearsDirected,
            prev.yearsAtCurrentClub
          ),
        };
      }

      const updated: GameState = {
        ...prev,
        managedClubFacilities: nextFacilities,
        livingTiers: { ...(prev.livingTiers || {}) },
        club: { ...resolvedNewClub },
        pendingForcedEvent: undefined,
      };
      delete (updated as any).pendingForcedEvent;

      const baseCap = targetBaseOvr + (6 - targetTier) * 3;
      const rRoll = rand(1, 100);
      const bonusCap = rRoll <= 30 ? rand(8, 12) : rRoll <= 70 ? rand(12, 18) : rand(18, 25);
      const maxOvrCap = Math.max(50, Math.min(100, baseCap + bonusCap));

      if (prev.club) {
        if (prev.club.id != null) updated.livingTiers[prev.club.id] = prev.club.tier;
        if (prev.club.name) {
          const prevLower = prev.club.name.toLowerCase().trim();
          updated.livingTiers[`${prev.club.country || 'GER'}_${prevLower}`] = prev.club.tier;
          updated.livingTiers[prevLower] = prev.club.tier;
        }
      }
      if (newClub.id != null) updated.livingTiers[newClub.id] = targetTier;
      if (newClub.name) {
        const nextLower = newClub.name.toLowerCase().trim();
        updated.livingTiers[`${resolvedNewClub.country || 'GER'}_${nextLower}`] = targetTier;
        updated.livingTiers[nextLower] = targetTier;
      }

      updated.budget = startingBudget;
      updated.lastBudget = startingBudget;
      updated.currentCoach = incumbentCoachWithApplied;
      updated.coachTenure = 0;
      updated.hasNewManagerBounce = !!incumbentCoach;
      updated.seasonsInDebt = 0;
      updated.bankLoan = undefined;
      updated.severances = [];
      updated.hasResolvedInsolvencyBefore = false;
      updated.clubImpactScore = 50;
      updated.yearsAtCurrentClub = 0;
      updated.boardTargetFinish = targetPos;
      updated.boardTarget = targetPos;
      updated.activePromise = false;
      updated.mediaPressure = 15;
      updated.pressureContext = null;
      updated.pressureMomentResolvedYear = undefined;
      updated.pressureChoiceThisSeason = null;
      updated.pressureBoostOvr = 0;
      updated.pressureCommitment = null;

      updated.seasonPhase = 'start';
      updated.midSeasonPts = undefined;
      updated.midSeasonDilemmaResolvedThisSeason = false;
      updated.dilemmaResolvedYear = undefined;
      updated.dilemmaResolvedHalf = undefined;
      updated.pendingSeasonFinishData = null;
      updated.seasonFanCultureIncidents = [];
      updated.dismissedNotifications = {};
      (updated as any).lastRivalChallengerYear = undefined;
      updated.winterTransfers = 0;
      updated.winterKeyTransfers = 0;
      updated.winterCampDone = false;
      updated.teamBondingThisSeason = false;
      updated.fanBondingThisSeason = false;
      updated.cupProgress = {};
      updated.playedCupOpponents = {};
      updated.madeCupFinal = false;
      updated.cupRunResults = [];
      updated.cupRunsPlayedThisSeason = [];
      updated.cupEliminated = {};
      updated.midSeasonResignedCoach = undefined;

      updated.facilitiesUpgradedThisSeason = 0;
      updated.billionaireTakeoverYear = undefined;
      updated.regionalCupWinner = false;
      updated.activePerformanceSponsor = false;
      updated.performanceSponsorSignedThisSeason = false;
      updated.activePerformanceSponsorTarget = undefined;
      updated.failedSponsorTargetNextSeason = false;
      updated.currentRival = assignedRival;
      updated.boardVision = assignedBoardVision;
      updated.youthTrophies = 0;
      updated.youthChampionshipPlayedYear = undefined;
      updated.lastYouthChampionshipResult = undefined;
      updated.ovrHistory = [];
      updated.performanceSponsorBlockedNextSeason = false;
      updated.euroStatus = resolveEuroStatusForJoinedClub({
        targetTier,
        newClub: resolvedNewClub,
        year: updated.year || 2026,
        clubsDb,
        seasonStandingsArchive: prev.seasonStandingsArchive,
        universeMovements: prev.universeMovements,
      });
      updated.maxOvrCap = maxOvrCap;
      updated.boardGracePeriod = 1;
      updated.boardExpectsSuccess = false;
      updated.boardWarning = false;
      updated.boardUltimatum = false;
      updated.glassCeilingCursed = Math.random() < (1 / 7);
      updated.top4FinishStreak = 0;
      updated.consecutiveTitles = 0;
      updated.consecutiveTitlesWithSameTactic = 0;
      updated.staleTactic = undefined;
      updated.superVillainRivalId = undefined;
      updated.marqueeSignedThisSeason = false;
      updated.clubIdentity = undefined;
      updated.ownership = 'standard';
      updated.ownershipCashGiven = false;
      updated.stadiumNamingRights = null;
      updated.namingRightsSignedYear = undefined;
      updated.multiYearSponsor = undefined;
      updated.executiveStaff = { ccoLevel: 0, recruitmentLevel: 0, cmoLevel: 0 };
      updated.lastArenaEventId = undefined;
      updated.lastArenaEventName = undefined;
      updated.stadiumStyle = resolvedNewClub.stadiumStyle || undefined;
      updated.stadiumBlueprintId = resolvedNewClub.stadiumBlueprintId || undefined;
      updated.unlockedStadiumStyles = [];
      updated.unlockedStadiumBlueprints = [];
      updated.pitchDesign = 'emerald_stripe';
      updated.stadiumRoofType = 'auto';
      updated.stadiumRoofMaterial = 'auto';
      updated.stadiumFloodlightType = 'auto';
      updated.stadiumScoreboardType = 'auto';
      updated.stadiumColor = undefined;
      updated.stadiumSecondaryColor = undefined;
      updated.stadiumSeatPattern = 'classic';
      updated.ultrasStandingSection =
        (resolvedNewClub.tier || updated.club.tier) >= 4 &&
        (resolvedNewClub.stadium || updated.club.stadium || 10000) <= 8500
          ? true
          : shouldDefaultUltrasStanding(resolvedNewClub.country || updated.club.country || 'GER');
      updated.stadiumSectionSeating = getDefaultSectionSeatingForNewClub(
        resolvedNewClub.country || updated.club.country || 'GER',
        resolvedNewClub.tier || updated.club.tier,
        resolvedNewClub.stadium || updated.club.stadium,
        shouldDefaultUltrasStanding(resolvedNewClub.country || updated.club.country || 'GER')
      );
      updated.awaySectionAllocationPct = undefined;
      updated.ultrasSectionAllocationPct = undefined;
      updated.vipHospitality = false;
      updated.stadiumPolicy = 'balanced';
      updated.fanCultureInvestment = 'standard';
      updated.ultrasOvrBonusDelta = 0;
      updated.activeRareStadiumEvent = null;
      updated.lastRareStadiumEventYear = undefined;
      updated.dynastyStreak = 0;
      updated.stadiumCondition = 100;
      updated.lastStadiumRefurbYear = updated.year;
      updated.lastLateEraEventYear = undefined;
      updated.rivalSurge = null;
      updated.activeLateEraEvent = null;
      updated.trophyDrought = 0;
      updated.isPublic = false;
      updated.stockPrice = undefined;
      updated.ipoPrice = undefined;
      updated.sharesOutstanding = undefined;
      updated.stockHistory = undefined;
      const updatedLegacy = updated as unknown as Record<string, unknown>;
      updatedLegacy.ipoCooldown = undefined;
      updated.immunityShields = 2;
      updated.prestigeUpgrades = {
        statueBuilt: false,
        stadiumRenamed: false,
        feederClubPurchased: false,
        managerialImmortality: false,
      };
      const careerStart = (updatedLegacy.careerStartYear as number | undefined) || updated.startYear || 2026;
      updatedLegacy.careerStartYear = careerStart;

      updated.youthPipeline = [];
      updated.academyScoutingDial = 0;
      updated.academySpendHistory = [];
      updated.wonderkidOvrBoost = 0;
      updated.investmentsThisSeason = 0;
      updated.sponsorsPitchedThisSeason = 0;
      updated.activeCapitalVenture = undefined;
      updated.capitalVentureUsedThisSeason = false;
      updated.globalToursThisSeason = 0;
      updated.latestTourMatches = undefined;
      updated.stadiumExpandedThisSeason = 0;
      updated.lastOvr = boostedNewClubOvr;
      updated.academyUpgradedThisSeason = 0;
      updated.medicalUpgradedThisSeason = 0;
      updated.academyCallUpsThisSeason = 0;
      updated.academyOvrGainThisSeason = 0;
      updated.regTransfersThisSeason = 0;
      updated.keyTransfersThisSeason = 0;
      updated.galacticosThisSeason = 0;
      updated.squadSalesThisSeason = 0;
      updated.loansThisSeason = 0;
      updated.transferEmbargoActive = false;
      updated.jobMarketSearchesThisSeason = 0;
      updated.sponsorIncome = 0;
      updated.failedMegaDeals = 0;
      updated.transferSpend = 0;
      updated.transferIncome = 0;
      updated.facilitySpend = 0;
      updated.youthSpend = 0;
      updated.coachMarketPool = undefined;
      updated.scoutedCoachIds = [];
      if (updated.activeLoanOvrBoost) updated.activeLoanOvrBoost = 0;
      if (updated.youthChampOvrBoost) updated.youthChampOvrBoost = 0;
      updated.activeTransferSaga = null;
      updated.pendingSeasonState = null;
      updated.youthScoutedThisSeason = 0;
      updated.youthScoutsThisSeason = 0;
      updated.veteranRingerActive = false;
      updated.veteranRingerSignedThisSeason = false;
      updated.veteranRingerOvrGain = 0;
      updated.veteranRingerName = undefined;
      updated.veteranRingerPosition = undefined;
      updated.veteranRingerNationality = undefined;
      updated.veteranRingerWageK = 0;
      updated.tvCupJackpotAvailable = newClubCupDraw.drawn;
      updated.tvCupJackpotClaimed = false;
      updated.tvCupJackpotClaimedThisSeason = false;
      updated.tvCupJackpotOpponent = newClubCupDraw.opponentName || undefined;
      updated.tvCupOpponentName = undefined;
      updated.tvCupOpponentLogo = undefined;
      updated.tvCupOpponentColor = undefined;
      updated.tvCupOpponentOvr = undefined;
      updated.tvCupJackpotClaimedYear = undefined;

      const calculatedLeagueHistory = calculateClubLeagueHistory(
        resolvedNewClub,
        careerStart,
        updated.year || 2026,
        updated.history,
        updated.clubLeagueHistories,
        updated.universeMovements
      );
      updated.clubLeagueHistories = {
        ...(updated.clubLeagueHistories || {}),
        [newClubKey]: calculatedLeagueHistory,
      };
      updated.club.leagueHistory = calculatedLeagueHistory;

      latestGameStateRef.current = updated;
      safeSaveGameState(localStorageKey, updated);
      return updated;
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
    setSeasonFinishData(null);
    setShowJobMarketModal(false);
    setActiveTransferSaga(null);
    setEventQueue(prev => (prev || []).filter(e => !e.isForced && e.type !== 'job_offer'));

    setClubIntroData({
      club: resolvedNewClub,
      coach: incumbentCoach,
      targetPos,
      budget: startingBudget,
      rivalName,
      boardVision: assignedBoardVision,
    });

    trackEvent('club_switched', {
      from_club: currentSnap?.club?.name || '',
      to_club: resolvedNewClub.name,
      to_country: newClubCountry,
      to_tier: targetTier,
      year: currentSnap?.year || 2026,
    });

    showToast(
      lang === 'de'
        ? `Du bist jetzt Direktor von ${newClub.name}!`
        : `You are now director of ${newClub.name}!`,
      'success'
    );
  };

  const handleResign = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;

    const updated: GameState = { ...latest, isCareerOver: true };
    saveHighscore(updated);
    latestGameStateRef.current = updated;
    setGameState(updated);

    setActiveModal({
      title: lang === 'de' ? 'KARRIERE-ENDE' : 'CAREER COMPLETE',
      message: lang === 'de'
        ? `Du hast dich entschieden, deine Karriere vorzeitig zu beenden. Geniee den Ruhestand!`
        : `You decided to end your managerial career early. Enjoy your retirement!`,
      type: 'platinum',
    });
  };

  const handleJobMarketSearch = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    if ((latest.jobMarketSearchesThisSeason || 0) >= 1) {
      showToast(
        lang === 'de'
          ? 'Du hast den Arbeitsmarkt diese Saison schon durchsucht!'
          : 'You already searched the job market this season!',
        'warning'
      );
      return;
    }

    const next: GameState = { ...latest, jobMarketSearchesThisSeason: 1 };
    latestGameStateRef.current = next;
    setGameState(next);
    setShowJobMarketModal(true);
  };

  return {
    handleSaveCustomization,
    handleAcceptJobOffer,
    handleResign,
    handleJobMarketSearch,
  };
}
