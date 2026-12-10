import { calculateClubFinancials } from '../data/gameConstants';
import { GameState, StadiumPolicy } from '../types';

export interface FacilityUpkeepPreview {
  currentLevel: number;
  nextLevel: number;
  isMax: boolean;
  currentUpkeep: number;
  newUpkeep: number;
}

export interface StadiumPolicyOvrTransition {
  newBaseOvr: number;
  delta: number;
  nextUltrasOvrBonusDelta: number;
}

/**
 * Computes exact base OVR transition when switching stadium policy.
 * Tracks the actual applied delta when entering 'ultras' (0 if already at 100 OVR, else +1)
 * so switching away from 'ultras' never permanently subtracts OVR that was never granted.
 */
export function computeStadiumPolicyOvrTransition(
  prevBaseOvr: number,
  prevPolicy: StadiumPolicy,
  nextPolicy: StadiumPolicy,
  prevAppliedDelta?: number
): StadiumPolicyOvrTransition {
  const safeOvr = Number.isFinite(prevBaseOvr) ? prevBaseOvr : 60;
  if (prevPolicy === nextPolicy) {
    return {
      newBaseOvr: safeOvr,
      delta: 0,
      nextUltrasOvrBonusDelta: prevPolicy === 'ultras' ? (prevAppliedDelta ?? 1) : 0,
    };
  }

  if (nextPolicy === 'ultras' && prevPolicy !== 'ultras') {
    const newBaseOvr = Math.min(100, safeOvr + 1);
    const actualGain = Math.max(0, newBaseOvr - safeOvr);
    return {
      newBaseOvr,
      delta: actualGain,
      nextUltrasOvrBonusDelta: actualGain,
    };
  }

  if (prevPolicy === 'ultras' && nextPolicy !== 'ultras') {
    const reversibleDelta =
      typeof prevAppliedDelta === 'number' && Number.isFinite(prevAppliedDelta)
        ? Math.max(0, Math.min(1, prevAppliedDelta))
        : 1;
    const newBaseOvr = Math.max(10, safeOvr - reversibleDelta);
    return {
      newBaseOvr,
      delta: newBaseOvr - safeOvr,
      nextUltrasOvrBonusDelta: 0,
    };
  }

  return {
    newBaseOvr: safeOvr,
    delta: 0,
    nextUltrasOvrBonusDelta: 0,
  };
}

/**
 * Resolves exact season matchday gate revenue in thousands (K) with 100% ledger parity.
 * Uses the recorded seasonData.matchdayIncomeK when available, otherwise computes via
 * calculateClubFinancials for the season's tier, country, stadium policy, and rare stadium event.
 */
export function resolveSeasonGateRevenueK(
  recordedMatchdayIncomeK: number | undefined,
  state: GameState,
  seasonTier: number,
  completedRareStadiumEvent?: GameState['activeRareStadiumEvent']
): number {
  if (typeof recordedMatchdayIncomeK === 'number' && Number.isFinite(recordedMatchdayIncomeK) && recordedMatchdayIncomeK >= 0) {
    return Math.round(recordedMatchdayIncomeK);
  }
  const fin = calculateClubFinancials({
    ...state,
    club: {
      ...state.club,
      tier: seasonTier,
    },
    activeRareStadiumEvent: completedRareStadiumEvent ?? state.activeRareStadiumEvent,
    isManaged: true,
  });
  return Math.max(0, Math.round(fin.matchdayIncomeK || 0));
}

/**
 * Computes the total construction projects already used in the current season
 * across Stadium Expansion / New Build, Youth Academy, and Medical Center.
 */
export function getTotalSeasonFacilityProjects(
  state: Pick<
    GameState,
    | 'facilitiesUpgradedThisSeason'
    | 'stadiumExpandedThisSeason'
    | 'academyUpgradedThisSeason'
    | 'medicalUpgradedThisSeason'
  >
): number {
  return Math.max(
    state.facilitiesUpgradedThisSeason || 0,
    (state.stadiumExpandedThisSeason || 0) +
      (state.academyUpgradedThisSeason || 0) +
      (state.medicalUpgradedThisSeason || 0)
  );
}

/**
 * Computes the exact annual upkeep shown in FacilityModal using calculateClubFinancials,
 * ensuring 100% parity with the Financial Ledger and season-end cashflow deductions
 * across all tiers, countries, Heritage discounts, and Academy scouting dial settings.
 */
export function computeFacilityUpkeepPreview(
  state: GameState,
  type: 'academy' | 'medical'
): FacilityUpkeepPreview {
  const isAcademy = type === 'academy';
  const currentLevel = isAcademy
    ? Math.max(1, Math.min(5, state.club.academyLevel || 1))
    : Math.max(1, Math.min(5, state.club.medicalLevel || 1));
  const nextLevel = Math.min(5, currentLevel + 1);
  const isMax = currentLevel >= 5;

  const currentFin = calculateClubFinancials({ ...state, isManaged: true });
  const currentUpkeep = isAcademy ? currentFin.academyOp : currentFin.medicalOp;

  if (isMax) {
    return {
      currentLevel,
      nextLevel,
      isMax,
      currentUpkeep,
      newUpkeep: currentUpkeep,
    };
  }

  const nextState: GameState = {
    ...state,
    club: {
      ...state.club,
      ...(isAcademy ? { academyLevel: nextLevel } : { medicalLevel: nextLevel }),
    },
  };
  const nextFin = calculateClubFinancials({ ...nextState, isManaged: true });
  const newUpkeep = isAcademy ? nextFin.academyOp : nextFin.medicalOp;

  return {
    currentLevel,
    nextLevel,
    isMax,
    currentUpkeep,
    newUpkeep,
  };
}

/**
 * Country-safe club matcher for updating clubsDb entries without cross-country
 * name collisions (e.g. Halifax in ENG vs Halifax in CAN).
 */
export function matchesClubSafely(
  candidate: { id?: number | string; name?: string; country?: string },
  target: { id?: number | string; name?: string; country?: string }
): boolean {
  if (
    candidate.id !== undefined &&
    target.id !== undefined &&
    (candidate.id === target.id || String(candidate.id) === String(target.id))
  ) {
    return true;
  }
  const candCountry = (candidate.country || 'GER').toUpperCase().trim();
  const targetCountry = (target.country || 'GER').toUpperCase().trim();
  if (candCountry !== targetCountry) return false;
  return (
    (candidate.name || '').toLowerCase().trim() !== '' &&
    (candidate.name || '').toLowerCase().trim() === (target.name || '').toLowerCase().trim()
  );
}
