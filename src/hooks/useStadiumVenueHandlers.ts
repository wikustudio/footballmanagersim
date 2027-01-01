import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  GameState,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
} from '../types';
import type { ScopedRecentSponsor } from '../engine/clubIdentitySync';
import {
  formatMoney,
  getCountryMult,
  getCreditLimit as getCreditLimitConst,
} from '../data/gameConstants';
import {
  computeStadiumArchitecture,
  getPitchDesign,
  getStadiumColorMeta,
  getStadiumFloodlightMeta,
  getStadiumRoofMaterialMeta,
  getStadiumRoofMeta,
  getStadiumScoreboardMeta,
  getStadiumStyleMeta,
  resolveClubStadiumStyle,
  type NamingRightsOffer,
} from '../engine/liveSimVisualEngine';
import { computeStadiumDimensions3D } from '../engine/stadiumWebGLCrowd';
import {
  evaluateFloodlightOptionConstraint,
  evaluateRoofMaterialConstraint,
  evaluateRoofOptionConstraint,
  evaluateScoreboardOptionConstraint,
  reconcileStadiumHardware,
  resolveEffectiveRoofPresence,
} from '../engine/stadiumHardwareConstraints';
import {
  getStadiumArchitectureRemodelCostK,
  isStadiumStyleOwned,
} from '../engine/campusAndBowlGeometry';
import {
  getRegionalStadiumById,
  isRegionalBlueprintOwned,
  isRegionalStadiumAllowedForRegion,
  resolveClubRegionalStadium,
  resolveClubStadiumRegion,
} from '../engine/regionalStadiums';
import {
  getStadiumFanAllocationPolicy,
  getStadiumSeatPatternMeta,
  normalizeStadiumSeatPattern,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
} from '../engine/stadiumSeatPatternEngine';
import {
  createAllSeatedSectionMap,
  createAllStandingSectionMap,
  getStandSectionMeta,
  resolveSectionSeatingMap,
  type StadiumStandSectionId,
} from '../engine/stadiumStandingSections';
import { evaluateNamingRightsSignGuard } from '../engine/actionGuards';

export interface UseStadiumVenueHandlersDeps {
  gameState: GameState | null;
  latestGameStateRef: MutableRefObject<GameState | null>;
  setGameState: Dispatch<SetStateAction<GameState | null>>;
  setRecentSponsorRecord: Dispatch<SetStateAction<ScopedRecentSponsor | null>>;
  setShowNamingRightsModal: Dispatch<SetStateAction<boolean>>;
  getCreditLimit: () => number;
  adjustBudget: (current: number | undefined, change: number) => number;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useStadiumVenueHandlers({
  gameState,
  latestGameStateRef,
  setGameState,
  setRecentSponsorRecord,
  setShowNamingRightsModal,
  getCreditLimit,
  adjustBudget,
  showToast,
}: UseStadiumVenueHandlersDeps) {
  const handleSelectPitchDesign = (pitchId: PitchDesignId) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, pitchDesign: pitchId };
      latestGameStateRef.current = updated;
      return updated;
    });
    const design = getPitchDesign(pitchId);
    showToast(`Pitch design updated: ${design.name}`, 'info');
  };

  const handleSelectStadiumStyle = (style: StadiumArchitectureStyle | 'auto', explicitCostK?: number) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;

    const resolvedAuto = resolveClubStadiumStyle({ ...cur.club, stadiumStyle: undefined }, null);
    const unlocked = cur.unlockedStadiumStyles || [];
    const currentExplicit = cur.stadiumStyle ?? cur.club.stadiumStyle;
    const owned = isStadiumStyleOwned(style, resolvedAuto, currentExplicit, unlocked);
    const remodelCostK =
      style === 'auto' || owned
        ? 0
        : explicitCostK ??
          getStadiumArchitectureRemodelCostK(
            cur.club.stadium || 10000,
            cur.club.tier || 1,
            getCountryMult(cur.club.country || 'GER')
          );

    if (remodelCostK > 0 && style !== 'auto') {
      const creditLim = getCreditLimitConst(cur.club.tier || 1, cur.club.country || 'GER');
      if (cur.budget + creditLim < remodelCostK) {
        showToast(
          `Insufficient liquidity for ${getStadiumStyleMeta(style).name} remodel (Cost: ${formatMoney(remodelCostK)})`,
          'error'
        );
        return;
      }
    }

    const nextStyle = style === 'auto' ? undefined : style;
    setGameState((prev) => {
      if (!prev) return prev;
      const prevUnlocked = prev.unlockedStadiumStyles || [];
      const nextUnlocked =
        nextStyle && !prevUnlocked.includes(nextStyle) ? [...prevUnlocked, nextStyle] : prevUnlocked;
      const updated: GameState = {
        ...prev,
        budget: remodelCostK > 0 ? adjustBudget(prev.budget, -remodelCostK) : prev.budget,
        stadiumStyle: nextStyle,
        unlockedStadiumStyles: nextUnlocked,
        club: { ...prev.club, stadiumStyle: nextStyle },
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    if (style === 'auto') {
      showToast('Stadium architecture restored to Club Heritage Auto', 'info');
    } else {
      const meta = getStadiumStyleMeta(style);
      showToast(
        remodelCostK > 0
          ? `Stadium remodeled to ${meta.name} (-${formatMoney(remodelCostK)})`
          : `Stadium style updated: ${meta.name}`,
        remodelCostK > 0 ? 'success' : 'info'
      );
    }
  };

  const handleSelectStadiumBlueprint = (blueprintId: string | 'auto', explicitCostK?: number) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;

    const clubRegion = resolveClubStadiumRegion(cur.club.country);
    if (blueprintId !== 'auto' && !isRegionalStadiumAllowedForRegion(blueprintId, clubRegion)) {
      showToast('This stadium blueprint is exclusive to another world region.', 'error');
      return;
    }

    const defaultBlueprint = resolveClubRegionalStadium(
      { ...cur.club, stadiumBlueprintId: undefined },
      cur.club.stadium || 10000,
      null
    );
    const unlocked = cur.unlockedStadiumBlueprints || [];
    const currentExplicit = cur.stadiumBlueprintId ?? cur.club.stadiumBlueprintId;
    const owned = isRegionalBlueprintOwned(
      blueprintId,
      defaultBlueprint.id,
      currentExplicit,
      unlocked
    );
    const remodelCostK =
      blueprintId === 'auto' || owned
        ? 0
        : explicitCostK ??
          getStadiumArchitectureRemodelCostK(
            cur.club.stadium || 10000,
            cur.club.tier || 1,
            getCountryMult(cur.club.country || 'GER')
          );

    const blueprintMeta = blueprintId === 'auto' ? null : getRegionalStadiumById(blueprintId);
    if (remodelCostK > 0 && blueprintMeta) {
      const creditLim = getCreditLimitConst(cur.club.tier || 1, cur.club.country || 'GER');
      if (cur.budget + creditLim < remodelCostK) {
        showToast(
          `Insufficient liquidity for ${blueprintMeta.name} remodel (Cost: ${formatMoney(remodelCostK)})`,
          'error'
        );
        return;
      }
    }

    const nextBlueprintId = blueprintId === 'auto' ? undefined : blueprintId;
    const nextStyle = blueprintId === 'auto' ? undefined : blueprintMeta?.baseStyle;
    setGameState((prev) => {
      if (!prev) return prev;
      const prevUnlocked = prev.unlockedStadiumBlueprints || [];
      const nextUnlocked =
        nextBlueprintId && !prevUnlocked.includes(nextBlueprintId)
          ? [...prevUnlocked, nextBlueprintId]
          : prevUnlocked;
      const updated: GameState = {
        ...prev,
        budget: remodelCostK > 0 ? adjustBudget(prev.budget, -remodelCostK) : prev.budget,
        stadiumBlueprintId: nextBlueprintId,
        stadiumStyle: nextStyle,
        unlockedStadiumBlueprints: nextUnlocked,
        club: {
          ...prev.club,
          stadiumBlueprintId: nextBlueprintId,
          stadiumStyle: nextStyle,
        },
      };
      latestGameStateRef.current = updated;
      return updated;
    });

    if (blueprintId === 'auto') {
      showToast('Stadium architecture restored to Club Heritage Auto', 'info');
    } else if (blueprintMeta) {
      showToast(
        remodelCostK > 0
          ? `Stadium remodeled to ${blueprintMeta.name} (-${formatMoney(remodelCostK)})`
          : `Stadium blueprint updated: ${blueprintMeta.name}`,
        remodelCostK > 0 ? 'success' : 'info'
      );
    }
  };

  const getVenueHardwareContext = (state: GameState) => {
    const capacity = Math.max(0, state.club.stadium || 10000);
    const resolvedStyle =
      state.stadiumStyle ??
      state.club.stadiumStyle ??
      resolveClubStadiumStyle({ ...state.club, stadiumStyle: undefined }, null);
    const arch = computeStadiumArchitecture(capacity, resolvedStyle);
    const dims = computeStadiumDimensions3D(arch, false);
    const autoHasRoof = Boolean(dims.hasRoofCanopy);
    const hasAllFourStands = Boolean(
      dims.hasTopStand &&
        dims.hasBottomStand &&
        dims.hasHomeEndStand &&
        dims.hasAwayEndStand
    );
    const effectiveHasRoof = resolveEffectiveRoofPresence(state.stadiumRoofType, autoHasRoof);
    return { capacity, autoHasRoof, effectiveHasRoof, hasAllFourStands };
  };

  const handleSelectStadiumRoof = (roofType: StadiumRoofType) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    const ctx = getVenueHardwareContext(cur);
    const check = evaluateRoofOptionConstraint(roofType, ctx.capacity);
    if (!check.allowed) {
      showToast(check.reason || 'This roof option requires a larger stadium.', 'warning');
      return;
    }

    const reconciled = reconcileStadiumHardware({
      capacity: ctx.capacity,
      autoHasRoof: ctx.autoHasRoof,
      hasAllFourStands: ctx.hasAllFourStands,
      roofType,
      roofMaterial: cur.stadiumRoofMaterial,
      floodlightType: cur.stadiumFloodlightType,
      scoreboardType: cur.stadiumScoreboardType,
    });

    const updated: GameState = {
      ...cur,
      stadiumRoofType: reconciled.roofType,
      stadiumRoofMaterial: reconciled.roofMaterial,
      stadiumFloodlightType: reconciled.floodlightType,
      stadiumScoreboardType: reconciled.scoreboardType,
    };
    latestGameStateRef.current = updated;
    setGameState(updated);

    const meta = getStadiumRoofMeta(reconciled.roofType);
    const adjustedParts: string[] = [];
    if (reconciled.changedKeys.includes('scoreboardType')) adjustedParts.push('scoreboard');
    if (reconciled.changedKeys.includes('floodlightType')) adjustedParts.push('floodlights');
    if (reconciled.changedKeys.includes('roofMaterial')) adjustedParts.push('roof material');
    if (adjustedParts.length > 0) {
      showToast(
        `Stadium roof updated: ${meta.name} (incompatible ${adjustedParts.join(', ')} adjusted automatically)`,
        'info'
      );
    } else {
      showToast(`Stadium roof updated: ${meta.name}`, 'info');
    }
  };

  const handleSelectStadiumRoofMaterial = (roofMaterial: StadiumRoofMaterial) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    const ctx = getVenueHardwareContext(cur);
    const check = evaluateRoofMaterialConstraint(roofMaterial, ctx.effectiveHasRoof);
    if (!check.allowed) {
      showToast(check.reason || 'Install a roof canopy first to customize roof material.', 'warning');
      return;
    }
    const updated: GameState = { ...cur, stadiumRoofMaterial: roofMaterial };
    latestGameStateRef.current = updated;
    setGameState(updated);
    const meta = getStadiumRoofMaterialMeta(roofMaterial);
    showToast(`Roof material updated: ${meta.name}`, 'info');
  };

  const handleSelectStadiumFloodlight = (floodlightType: StadiumFloodlightType) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    const ctx = getVenueHardwareContext(cur);
    const check = evaluateFloodlightOptionConstraint(floodlightType, {
      capacity: ctx.capacity,
      hasRoof: ctx.effectiveHasRoof,
      hasAllFourStands: ctx.hasAllFourStands,
    });
    if (!check.allowed) {
      showToast(check.reason || 'This floodlight setup is incompatible with your stadium.', 'warning');
      return;
    }
    const updated: GameState = { ...cur, stadiumFloodlightType: floodlightType };
    latestGameStateRef.current = updated;
    setGameState(updated);
    const meta = getStadiumFloodlightMeta(floodlightType);
    showToast(`Floodlights updated: ${meta.name}`, 'info');
  };

  const handleSelectStadiumScoreboard = (scoreboardType: StadiumScoreboardType) => {
    const cur = latestGameStateRef.current || gameState;
    if (!cur) return;
    const ctx = getVenueHardwareContext(cur);
    const check = evaluateScoreboardOptionConstraint(scoreboardType, {
      capacity: ctx.capacity,
      hasRoof: ctx.effectiveHasRoof,
      hasAllFourStands: ctx.hasAllFourStands,
    });
    if (!check.allowed) {
      showToast(check.reason || 'This scoreboard is incompatible with your stadium.', 'warning');
      return;
    }
    const updated: GameState = { ...cur, stadiumScoreboardType: scoreboardType };
    latestGameStateRef.current = updated;
    setGameState(updated);
    const meta = getStadiumScoreboardMeta(scoreboardType);
    showToast(`Scoreboard updated: ${meta.name}`, 'info');
  };

  const handleSelectStadiumColor = (primary: string | null, secondary?: string | null) => {
    const cleanPrimary =
      primary && /^#[0-9A-Fa-f]{6}$/.test(primary.trim()) ? primary.trim().toUpperCase() : undefined;
    const cleanSecondary =
      cleanPrimary && secondary && /^#[0-9A-Fa-f]{6}$/.test(secondary.trim())
        ? secondary.trim().toUpperCase()
        : undefined;
    const current = latestGameStateRef.current || gameState;
    if (
      current &&
      (current.stadiumColor?.toUpperCase() || undefined) === cleanPrimary &&
      (current.stadiumSecondaryColor?.toUpperCase() || undefined) === cleanSecondary
    ) {
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      if (
        (prev.stadiumColor?.toUpperCase() || undefined) === cleanPrimary &&
        (prev.stadiumSecondaryColor?.toUpperCase() || undefined) === cleanSecondary
      ) {
        return prev;
      }
      const updated: GameState = {
        ...prev,
        stadiumColor: cleanPrimary,
        stadiumSecondaryColor: cleanSecondary,
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    const meta = getStadiumColorMeta(cleanPrimary);
    showToast(
      cleanPrimary ? `Stadium color updated: ${meta.name}` : 'Stadium color reset to Club Default',
      'info'
    );
  };

  const handleSelectStadiumSeatPattern = (pattern: StadiumSeatPattern) => {
    const normalized = normalizeStadiumSeatPattern(pattern);
    const current = latestGameStateRef.current || gameState;
    if (current && normalizeStadiumSeatPattern(current.stadiumSeatPattern) === normalized) {
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      if (normalizeStadiumSeatPattern(prev.stadiumSeatPattern) === normalized) return prev;
      const updated: GameState = {
        ...prev,
        stadiumSeatPattern: normalized,
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    const meta = getStadiumSeatPatternMeta(normalized);
    showToast(`Seat layout updated: ${meta.name}`, 'info');
  };

  const handleToggleUltrasStandingSection = (enabled: boolean) => {
    const next = Boolean(enabled);
    const current = latestGameStateRef.current || gameState;
    if (current && Boolean(current.ultrasStandingSection) === next) {
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      if (Boolean(prev.ultrasStandingSection) === next) return prev;
      const updated: GameState = {
        ...prev,
        ultrasStandingSection: next,
        stadiumSectionSeating: {
          ...resolveSectionSeatingMap(prev.stadiumSectionSeating, prev.ultrasStandingSection, prev.club.country),
          home_end: next ? 'standing' : 'seated',
        },
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    showToast(
      next
        ? 'Ultras Safe-Standing Terrace installed in the Home Curva'
        : 'Home Curva converted back to all-seater stands',
      'info'
    );
  };

  const handleChangeStandSectionSeating = (
    sectionId: StadiumStandSectionId,
    mode: 'standing' | 'seated',
    costK: number
  ) => {
    const current = latestGameStateRef.current || gameState;
    if (!current) return;
    const feeK = mode === 'seated' ? Math.max(0, Math.round(costK || 0)) : 0;
    const liquidity = current.budget + getCreditLimit();
    if (feeK > 0 && liquidity < feeK) {
      showToast(`Need ${formatMoney(feeK)} to convert ${getStandSectionMeta(sectionId).label} to seats`, 'error');
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const curMap = resolveSectionSeatingMap(
        prev.stadiumSectionSeating,
        prev.ultrasStandingSection,
        prev.club.country
      );
      if (curMap[sectionId] === mode) return prev;
      const nextMap = { ...curMap, [sectionId]: mode };
      const updated: GameState = {
        ...prev,
        budget: prev.budget - feeK,
        stadiumSectionSeating: nextMap,
        ultrasStandingSection: nextMap.home_end === 'standing',
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    const label = getStandSectionMeta(sectionId).label;
    showToast(
      mode === 'seated'
        ? `${label} converted to seats${feeK > 0 ? ` (-${formatMoney(feeK)})` : ''}`
        : `${label} converted to standing terrace`,
      mode === 'seated' ? 'success' : 'info'
    );
  };

  const handleSetAllStandSections = (mode: 'standing' | 'seated', costK: number) => {
    const current = latestGameStateRef.current || gameState;
    if (!current) return;
    const feeK = mode === 'seated' ? Math.max(0, Math.round(costK || 0)) : 0;
    const liquidity = current.budget + getCreditLimit();
    if (feeK > 0 && liquidity < feeK) {
      showToast(`Need ${formatMoney(feeK)} to convert the whole stadium to seats`, 'error');
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextMap =
        mode === 'standing' ? createAllStandingSectionMap() : createAllSeatedSectionMap();
      const updated: GameState = {
        ...prev,
        budget: prev.budget - feeK,
        stadiumSectionSeating: nextMap,
        ultrasStandingSection: mode === 'standing',
      };
      latestGameStateRef.current = updated;
      return updated;
    });
    showToast(
      mode === 'standing'
        ? 'Entire stadium converted to standing terraces'
        : `Entire stadium converted to all-seater${feeK > 0 ? ` (-${formatMoney(feeK)})` : ''}`,
      mode === 'seated' ? 'success' : 'info'
    );
  };

  const handleSelectAwaySectionAllocation = (pct: number) => {
    const current = latestGameStateRef.current || gameState;
    const country = current?.club?.country || 'GER';
    const policy = getStadiumFanAllocationPolicy(country);
    if (!policy.awaySectionAllowed) return;
    const clamped = resolveAwaySectionAllocationPct(pct, country);
    if (current && resolveAwaySectionAllocationPct(current.awaySectionAllocationPct, country) === clamped && current.awaySectionAllocationPct === clamped) {
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextClamped = resolveAwaySectionAllocationPct(pct, prev.club.country);
      if (prev.awaySectionAllocationPct === nextClamped) return prev;
      const updated: GameState = {
        ...prev,
        awaySectionAllocationPct: nextClamped,
      };
      latestGameStateRef.current = updated;
      return updated;
    });
  };

  const handleSelectUltrasSectionAllocation = (pct: number) => {
    const current = latestGameStateRef.current || gameState;
    const country = current?.club?.country || 'GER';
    const policy = getStadiumFanAllocationPolicy(country);
    if (!policy.ultrasAllocationAllowed) return;
    const clamped = resolveUltrasSectionAllocationPct(pct, country);
    if (current && resolveUltrasSectionAllocationPct(current.ultrasSectionAllocationPct, country) === clamped && current.ultrasSectionAllocationPct === clamped) {
      return;
    }
    setGameState((prev) => {
      if (!prev) return prev;
      const nextClamped = resolveUltrasSectionAllocationPct(pct, prev.club.country);
      if (prev.ultrasSectionAllocationPct === nextClamped) return prev;
      const updated: GameState = {
        ...prev,
        ultrasSectionAllocationPct: nextClamped,
      };
      latestGameStateRef.current = updated;
      return updated;
    });
  };

  const handleSignNamingRights = (offer: NamingRightsOffer) => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest) return;
    const preGuard = evaluateNamingRightsSignGuard(latest, offer);
    if (!preGuard.allowed) {
      showToast(preGuard.reason || 'Cannot sign stadium naming rights deal right now.', 'warning');
      return;
    }

    const updated: GameState = {
      ...latest,
      budget: adjustBudget(latest.budget, offer.signingBonusK),
      sponsorIncome: (latest.sponsorIncome || 0) + offer.signingBonusK,
      namingRightsSignedYear: latest.year,
      stadiumNamingRights: {
        partnerName: offer.partnerName,
        stadiumDisplayName: offer.stadiumDisplayName,
        tagline: offer.tagline,
        tier: offer.tier,
        annualPayoutK: offer.annualPayoutK,
        signingBonusK: offer.signingBonusK,
        totalYears: offer.totalYears,
        yearsLeft: offer.totalYears,
        signedYear: latest.year,
        accentColor: offer.accentColor,
      },
    };
    latestGameStateRef.current = updated;
    setGameState(updated);
    setRecentSponsorRecord({ clubId: updated.club.id, partnerName: offer.partnerName });
    setShowNamingRightsModal(false);
    showToast(
      `Stadium Naming Rights signed with ${offer.partnerName}! (+${formatMoney(offer.signingBonusK)} signing bonus, +${formatMoney(offer.annualPayoutK)}/yr)`,
      'success'
    );
  };

  const handleTerminateNamingRights = () => {
    const latest = latestGameStateRef.current || gameState;
    if (!latest || !latest.stadiumNamingRights) return;
    const updated: GameState = {
      ...latest,
      stadiumNamingRights: null,
      namingRightsSignedYear: latest.namingRightsSignedYear ?? latest.year,
    };
    latestGameStateRef.current = updated;
    setGameState(updated);
    setRecentSponsorRecord(null);
    showToast('Stadium naming rights contract concluded. New offers open next season.', 'info');
  };

  return {
    handleSelectPitchDesign,
    handleSelectStadiumStyle,
    handleSelectStadiumBlueprint,
    handleSelectStadiumRoof,
    handleSelectStadiumRoofMaterial,
    handleSelectStadiumFloodlight,
    handleSelectStadiumScoreboard,
    handleSelectStadiumColor,
    handleSelectStadiumSeatPattern,
    handleToggleUltrasStandingSection,
    handleChangeStandSectionSeating,
    handleSetAllStandSections,
    handleSelectAwaySectionAllocation,
    handleSelectUltrasSectionAllocation,
    handleSignNamingRights,
    handleTerminateNamingRights,
  };
}
