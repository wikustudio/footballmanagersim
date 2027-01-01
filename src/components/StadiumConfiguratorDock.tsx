import React, { useEffect, useRef, useState } from 'react';
import {
  Club,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
} from '../types';
import {
  DUSSELDORF_CONFETTI_PALETTE,
  STADIUM_SEAT_PATTERN_OPTIONS,
  buildPixelatedClubPalette,
  getStadiumFanAllocationPolicy,
  getStadiumSeatPatternMeta,
  normalizeStadiumSeatPattern,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
  shouldDefaultUltrasStanding,
} from '../engine/stadiumSeatPatternEngine';
import {
  type PartialStadiumSectionSeatingMap,
  type StadiumStandSectionId,
  STADIUM_STAND_SECTIONS,
  computeSectionSeatConversionCostK,
  getAvailableStandSections,
  resolveSectionSeatingMap,
  summarizeStandingSections,
} from '../engine/stadiumStandingSections';
import { computeStadiumDimensions3D } from '../engine/stadiumWebGLCrowd';
import { computeStadiumArchitecture } from '../engine/liveSimVisualEngine';
import {
  STADIUM_COLOR_PRESETS,
  STADIUM_FLOODLIGHT_OPTIONS,
  STADIUM_ROOF_MATERIAL_OPTIONS,
  STADIUM_ROOF_OPTIONS,
  STADIUM_SCOREBOARD_OPTIONS,
  STADIUM_STYLE_OPTIONS,
  getClubCampusColors,
  getStadiumColorMeta,
  getStadiumFloodlightMeta,
  getStadiumRoofMaterialMeta,
  getStadiumRoofMeta,
  getStadiumScoreboardMeta,
  resolveClubStadiumStyle,
} from '../engine/liveSimVisualEngine';
import {
  getStadiumArchitectureRemodelCostK,
  isStadiumStyleOwned,
} from '../engine/campusAndBowlGeometry';
import {
  formatMoney,
  formatNum,
  getCountryMult,
  getCreditLimit,
} from '../data/gameConstants';
import {
  STADIUM_SIZE_BAND_META,
  getCuratedRegionalRemodelOptions,
  getRegionDisplayMeta,
  getRegionalBiomePalette,
  getRegionalStadiumById,
  isRegionalBlueprintOwned,
  resolveClubRegionalStadium,
  resolveClubStadiumRegion,
  resolveStadiumSizeBand,
} from '../engine/regionalStadiums';
import { resolveIconicClubStadium } from '../engine/iconicClubStadiums';
import {
  evaluateFloodlightOptionConstraint,
  evaluateRoofMaterialConstraint,
  evaluateRoofOptionConstraint,
  evaluateScoreboardOptionConstraint,
  resolveEffectiveRoofPresence,
} from '../engine/stadiumHardwareConstraints';

export type StudioSectionId = 'architecture' | 'color' | 'roof' | 'lights' | 'scoreboard' | 'scale';

interface StadiumConfiguratorDockProps {
  club: Club;
  budget: number;
  maxAtt: number;
  isModActive?: boolean;
  stadiumStyle?: StadiumArchitectureStyle;
  stadiumBlueprintId?: string;
  unlockedStadiumStyles?: StadiumArchitectureStyle[];
  unlockedStadiumBlueprints?: string[];
  roofType?: StadiumRoofType;
  roofMaterial?: StadiumRoofMaterial;
  floodlightType?: StadiumFloodlightType;
  scoreboardType?: StadiumScoreboardType;
  stadiumColor?: string;
  stadiumSecondaryColor?: string;
  stadiumSeatPattern?: StadiumSeatPattern;
  ultrasStandingSection?: boolean;
  stadiumSectionSeating?: PartialStadiumSectionSeatingMap;
  awaySectionAllocationPct?: number;
  ultrasSectionAllocationPct?: number;
  infraPreviewCap: number | null;
  pendingRemodelStyle: StadiumArchitectureStyle | null;
  pendingRemodelBlueprintId?: string | null;
  onSelectStadiumStyle?: (style: StadiumArchitectureStyle | 'auto', costK?: number) => void;
  onSelectStadiumBlueprint?: (blueprintId: string | 'auto', costK?: number) => void;
  onSelectStadiumRoof?: (roof: StadiumRoofType) => void;
  onSelectStadiumRoofMaterial?: (material: StadiumRoofMaterial) => void;
  onSelectStadiumFloodlight?: (lights: StadiumFloodlightType) => void;
  onSelectStadiumScoreboard?: (board: StadiumScoreboardType) => void;
  onSelectStadiumColor?: (primary: string | null, secondary?: string | null) => void;
  onSelectStadiumSeatPattern?: (pattern: StadiumSeatPattern) => void;
  onToggleUltrasStandingSection?: (enabled: boolean) => void;
  onChangeStandSectionSeating?: (sectionId: StadiumStandSectionId, mode: 'standing' | 'seated', costK: number) => void;
  onSetAllStandSections?: (mode: 'standing' | 'seated', costK: number) => void;
  onSelectAwaySectionAllocation?: (pct: number) => void;
  onSelectUltrasSectionAllocation?: (pct: number) => void;
  onChangePreviewCap: (cap: number | null) => void;
  onChangePendingRemodel: (style: StadiumArchitectureStyle | null) => void;
  onChangePendingBlueprint?: (blueprintId: string | null) => void;
}

const SCALE_PRESETS: Array<{ cap: number | null; label: string; tierHint: string }> = [
  { cap: null, label: 'Current', tierHint: 'Actual bowl' },
  { cap: 5000, label: '5,000', tierHint: 'Local ground' },
  { cap: 22000, label: '22,000', tierHint: 'Regional bowl' },
  { cap: 55000, label: '55,000', tierHint: 'Championship' },
  { cap: 120000, label: '120,000', tierHint: 'Colossus arena' },
];

export const StadiumConfiguratorDock: React.FC<StadiumConfiguratorDockProps> = ({
  club,
  budget,
  maxAtt,
  isModActive = false,
  stadiumStyle,
  stadiumBlueprintId,
  unlockedStadiumStyles = [],
  unlockedStadiumBlueprints = [],
  roofType = 'auto' as StadiumRoofType,
  roofMaterial = 'auto' as StadiumRoofMaterial,
  floodlightType = 'auto' as StadiumFloodlightType,
  scoreboardType = 'auto' as StadiumScoreboardType,
  stadiumColor,
  stadiumSecondaryColor,
  stadiumSeatPattern = 'classic',
  ultrasStandingSection = false,
  stadiumSectionSeating,
  awaySectionAllocationPct,
  ultrasSectionAllocationPct,
  infraPreviewCap,
  pendingRemodelStyle,
  pendingRemodelBlueprintId = null,
  onSelectStadiumStyle,
  onSelectStadiumBlueprint,
  onSelectStadiumRoof,
  onSelectStadiumRoofMaterial,
  onSelectStadiumFloodlight,
  onSelectStadiumScoreboard,
  onSelectStadiumColor,
  onSelectStadiumSeatPattern,
  onToggleUltrasStandingSection,
  onChangeStandSectionSeating,
  onSetAllStandSections,
  onSelectAwaySectionAllocation,
  onSelectUltrasSectionAllocation,
  onChangePreviewCap,
  onChangePendingRemodel,
  onChangePendingBlueprint,
}) => {
  const [activeSection, setActiveSection] = useState<StudioSectionId>('architecture');

  const clubRegion = resolveClubStadiumRegion(club.country);
  const regionMeta = getRegionDisplayMeta(clubRegion);
  const effectiveCapForCurated = infraPreviewCap ?? maxAtt;
  const currentSizeBand = resolveStadiumSizeBand(effectiveCapForCurated);
  const currentSizeMeta = STADIUM_SIZE_BAND_META[currentSizeBand];
  const resolvedAuto = resolveClubStadiumStyle({ ...club, stadiumStyle: undefined }, null);
  const defaultRegionalBlueprint = resolveClubRegionalStadium(
    { ...club, stadiumBlueprintId: undefined },
    effectiveCapForCurated,
    null,
    resolvedAuto
  );
  const iconicDefault = resolveIconicClubStadium(
    { ...club, stadiumStyle: undefined },
    null,
    effectiveCapForCurated
  );
  const explicitBlueprintId = stadiumBlueprintId ?? club.stadiumBlueprintId;
  const activeRegionalBlueprint =
    (explicitBlueprintId && getRegionalStadiumById(explicitBlueprintId)) ||
    defaultRegionalBlueprint;
  const pendingBlueprintMeta = pendingRemodelBlueprintId
    ? getRegionalStadiumById(pendingRemodelBlueprintId)
    : null;
  const curatedRemodelOptions = getCuratedRegionalRemodelOptions(
    club,
    effectiveCapForCurated,
    explicitBlueprintId,
    resolvedAuto
  );

  const explicitStyle = stadiumStyle ?? club.stadiumStyle;
  const activeStyleMeta = STADIUM_STYLE_OPTIONS.find(
    (s) => s.id === (explicitStyle || resolvedAuto)
  );
  const activeColorMeta = getStadiumColorMeta(stadiumColor);
  const normalizedSeatPattern = normalizeStadiumSeatPattern(stadiumSeatPattern);
  const activeSeatPatternMeta = getStadiumSeatPatternMeta(normalizedSeatPattern);
  const activeRoofMeta = getStadiumRoofMeta(roofType);
  const activeRoofMaterialMeta = getStadiumRoofMaterialMeta(roofMaterial);
  const activeLightsMeta = getStadiumFloodlightMeta(floodlightType);
  const activeBoardMeta = getStadiumScoreboardMeta(scoreboardType);

  const remodelCostK = getStadiumArchitectureRemodelCostK(
    maxAtt,
    club.tier || 1,
    getCountryMult(club.country || 'GER')
  );
  const availableLiquidity = budget + getCreditLimit(club.tier || 1, club.country || 'GER');
  const canAffordRemodel = availableLiquidity >= remodelCostK;
  const pendingMeta = pendingRemodelStyle
    ? STADIUM_STYLE_OPTIONS.find((s) => s.id === pendingRemodelStyle)
    : null;

  const defaultUltrasStanding = shouldDefaultUltrasStanding(club.country);
  const fanAllocPolicy = getStadiumFanAllocationPolicy(club.country);
  const activeAwayAllocPct = resolveAwaySectionAllocationPct(awaySectionAllocationPct, club.country);
  const activeUltrasAllocPct = resolveUltrasSectionAllocationPct(ultrasSectionAllocationPct, club.country);

  const hasCustomHardwareOrScale =
    Boolean(stadiumColor) ||
    normalizedSeatPattern !== 'classic' ||
    Boolean(ultrasStandingSection) !== defaultUltrasStanding ||
    (fanAllocPolicy.awaySectionAllowed && activeAwayAllocPct !== fanAllocPolicy.awayDefaultPct) ||
    (fanAllocPolicy.ultrasAllocationAllowed && activeUltrasAllocPct !== fanAllocPolicy.ultrasDefaultPct) ||
    roofType !== 'auto' ||
    roofMaterial !== 'auto' ||
    floodlightType !== 'auto' ||
    scoreboardType !== 'auto' ||
    infraPreviewCap !== null;

  const handleResetAll = () => {
    if (stadiumColor) onSelectStadiumColor?.(null, null);
    if (normalizedSeatPattern !== 'classic') onSelectStadiumSeatPattern?.('classic');
    if (Boolean(ultrasStandingSection) !== defaultUltrasStanding) {
      onToggleUltrasStandingSection?.(defaultUltrasStanding);
    }
    if (fanAllocPolicy.awaySectionAllowed && activeAwayAllocPct !== fanAllocPolicy.awayDefaultPct) {
      onSelectAwaySectionAllocation?.(fanAllocPolicy.awayDefaultPct);
    }
    if (fanAllocPolicy.ultrasAllocationAllowed && activeUltrasAllocPct !== fanAllocPolicy.ultrasDefaultPct) {
      onSelectUltrasSectionAllocation?.(fanAllocPolicy.ultrasDefaultPct);
    }
    if (roofType !== 'auto') onSelectStadiumRoof?.('auto');
    if (roofMaterial !== 'auto') onSelectStadiumRoofMaterial?.('auto');
    if (floodlightType !== 'auto') onSelectStadiumFloodlight?.('auto');
    if (scoreboardType !== 'auto') onSelectStadiumScoreboard?.('auto');
    if (infraPreviewCap !== null) onChangePreviewCap(null);
    if (pendingRemodelStyle !== null) onChangePendingRemodel(null);
    if (pendingRemodelBlueprintId !== null) onChangePendingBlueprint?.(null);
  };

  const resolvedSeatingMap = resolveSectionSeatingMap(
    stadiumSectionSeating,
    ultrasStandingSection,
    club.country
  );
  const effectiveBowlArch = computeStadiumArchitecture(effectiveCapForCurated, explicitStyle || resolvedAuto);
  const effectiveBowlDims = computeStadiumDimensions3D(effectiveBowlArch, false);
  const actualBowlArch = computeStadiumArchitecture(maxAtt, explicitStyle || resolvedAuto);
  const actualBowlDims = computeStadiumDimensions3D(actualBowlArch, false);
  const actualEffectiveHasRoof = resolveEffectiveRoofPresence(roofType, actualBowlDims.hasRoofCanopy);
  const actualHasAllFourStands = Boolean(
    actualBowlDims.hasTopStand &&
      actualBowlDims.hasBottomStand &&
      actualBowlDims.hasHomeEndStand &&
      actualBowlDims.hasAwayEndStand
  );
  const hardwareConstraintCtx = {
    capacity: maxAtt,
    hasRoof: actualEffectiveHasRoof,
    hasAllFourStands: actualHasAllFourStands,
  };
  const availableStandSections = getAvailableStandSections(effectiveBowlDims);
  const seatingSummary = summarizeStandingSections(resolvedSeatingMap, availableStandSections);
  const countryMult = getCountryMult(club.country || 'GER');
  const convertAllToSeatsCostK = availableStandSections.reduce(
    (sum, id) =>
      sum +
      (resolvedSeatingMap[id] === 'standing'
        ? computeSectionSeatConversionCostK(id, maxAtt, club.tier || 4, countryMult)
        : 0),
    0
  );

  const colorTabSummary =
    seatingSummary.isAllStanding
      ? 'Standing'
      : seatingSummary.standingCount > 1
      ? `${seatingSummary.standingCount}/${seatingSummary.totalCount} Std`
      : seatingSummary.standingCount === 1
      ? 'Standing'
      : normalizedSeatPattern !== 'classic'
      ? activeSeatPatternMeta.shortName
      : activeColorMeta.shortName;

  const bowlTabValue = pendingBlueprintMeta
    ? pendingBlueprintMeta.shortName
    : explicitBlueprintId
    ? activeRegionalBlueprint.shortName
    : iconicDefault
    ? 'Authentic'
    : defaultRegionalBlueprint.shortName;

  const tabs: Array<{ id: StudioSectionId; label: string; value: string }> = [
    {
      id: 'architecture',
      label: 'Bowl',
      value: bowlTabValue,
    },
    {
      id: 'color',
      label: 'Seats',
      value: colorTabSummary,
    },
    {
      id: 'roof',
      label: 'Roof',
      value:
        roofType !== 'open_air' && roofMaterial !== 'auto'
          ? `${activeRoofMeta.shortName} · ${activeRoofMaterialMeta.shortName}`
          : activeRoofMeta.shortName,
    },
    {
      id: 'lights',
      label: 'Lights',
      value: activeLightsMeta.shortName,
    },
    {
      id: 'scoreboard',
      label: 'Board',
      value: activeBoardMeta.shortName,
    },
    {
      id: 'scale',
      label: 'Scale',
      value: infraPreviewCap ? `${Math.round(infraPreviewCap / 1000)}k` : 'Actual',
    },
  ];

  const clubCampusColors = getClubCampusColors(club);
  const normalizedActiveHex =
    stadiumColor && /^#[0-9A-Fa-f]{6}$/.test(stadiumColor.trim())
      ? stadiumColor.trim().toUpperCase()
      : null;
  const pickerDisplayHex = normalizedActiveHex || clubCampusColors.primary || '#2563EB';
  const [draftCustomHex, setDraftCustomHex] = useState<string>(pickerDisplayHex);
  const customColorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftCustomHex(pickerDisplayHex);
  }, [pickerDisplayHex]);

  useEffect(() => {
    return () => {
      if (customColorTimerRef.current !== null) {
        window.clearTimeout(customColorTimerRef.current);
      }
    };
  }, []);

  const handleCustomPickerInput = (hex: string) => {
    const upper = hex.toUpperCase();
    setDraftCustomHex(upper);
    if (customColorTimerRef.current !== null) {
      window.clearTimeout(customColorTimerRef.current);
    }
    customColorTimerRef.current = window.setTimeout(() => {
      customColorTimerRef.current = null;
      onSelectStadiumColor?.(upper, null);
    }, 140);
  };

  const handleCustomPickerCommit = (hex: string) => {
    const upper = hex.toUpperCase();
    if (customColorTimerRef.current !== null) {
      window.clearTimeout(customColorTimerRef.current);
      customColorTimerRef.current = null;
    }
    if (upper !== normalizedActiveHex) {
      onSelectStadiumColor?.(upper, null);
    }
  };

  return (
    <div
      className="pt-3 border-t border-[#EAE7E0] space-y-3"
      data-testid="infra-venue-customization"
    >
      {/* Category Switcher Rail + Quiet Reset Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="grid grid-cols-3 sm:inline-flex items-stretch gap-1 p-1 rounded-xl bg-[#F3F1EC] border border-[#E6E3DC] w-full sm:w-auto"
          role="tablist"
          aria-label="Stadium customization categories"
        >
          {tabs.map((tab) => {
            const isSelected = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`infra-studio-tab-${tab.id}`}
                onClick={() => setActiveSection(tab.id)}
                className={`min-w-0 px-1.5 sm:px-2.5 py-1.5 rounded-lg text-center sm:text-left transition-colors duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18191F] ${
                  isSelected
                    ? 'bg-white text-[#18191F] shadow-2xs'
                    : 'text-[#6B7280] hover:text-[#18191F]'
                }`}
              >
                <span className="block text-[11px] font-extrabold leading-none truncate">
                  {tab.label}
                </span>
                <span
                  className={`block text-[9px] font-semibold mt-0.5 leading-none tabular-nums truncate ${
                    isSelected ? 'text-[#4B5563]' : 'text-[#8C8A82]'
                  }`}
                >
                  {tab.value}
                </span>
              </button>
            );
          })}
        </div>

        {hasCustomHardwareOrScale && (
          <button
            type="button"
            data-testid="infra-studio-reset-btn"
            onClick={handleResetAll}
            className="text-[11px] font-semibold text-[#6B7280] hover:text-[#18191F] underline underline-offset-2 transition cursor-pointer whitespace-nowrap px-1"
          >
            Reset defaults
          </button>
        )}
      </div>

      {/* Active Category Panel — Progressive Disclosure (1 clean grid at a time) */}
      {activeSection === 'architecture' && (
        <div
          className="space-y-3"
          data-testid="infra-style-preview-bar"
          data-region-catalog={clubRegion}
          data-region-catalog-count={String(curatedRemodelOptions.length + 1)}
          data-size-band={currentSizeBand}
        >
          {/* Pre-defined Real-Life Ground Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <span
                data-testid="infra-region-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#18191F] text-white text-[10px] font-extrabold tracking-wide uppercase shrink-0"
              >
                <i className="fa-solid fa-earth-americas text-[9px] opacity-80" />
                <span>
                  {regionMeta.shortName} · {currentSizeMeta.label}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-[#6B7280] leading-snug sm:truncate">
                {isModActive && iconicDefault
                  ? `Pre-defined real-life venue (${iconicDefault.displayLandmarkName}) · Optional remodels`
                  : `Pre-defined ${regionMeta.shortName} club ground (${currentSizeMeta.rangeLabel}) · Optional remodels`}
              </span>
            </div>
          </div>

          {/* Streamlined Single-Row Blueprint Grid (1 Real-Life Ground + 4 Curated Tier-Matched Remodels) */}
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
            data-testid="infra-regional-blueprint-grid"
          >
            {/* Pre-Defined Real-Life Ground Card */}
            <button
              type="button"
              data-testid="infra-style-btn-auto"
              data-active={!explicitBlueprintId && !explicitStyle ? 'true' : 'false'}
              onClick={() => {
                onChangePendingRemodel(null);
                onChangePendingBlueprint?.(null);
                if (onSelectStadiumBlueprint) {
                  onSelectStadiumBlueprint('auto', 0);
                } else {
                  onSelectStadiumStyle?.('auto', 0);
                }
              }}
              className={`text-left p-2.5 rounded-xl border transition-colors duration-100 cursor-pointer flex flex-col justify-between min-h-[70px] ${
                !explicitBlueprintId && !explicitStyle
                  ? 'bg-[#18191F] border-[#18191F] text-white'
                  : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-extrabold leading-tight truncate">
                  Real-Life Ground
                </span>
                {!explicitBlueprintId && !explicitStyle && (
                  <i className="fa-solid fa-check text-[9px] shrink-0" />
                )}
              </div>
              <div
                className={`text-[9.5px] leading-snug mt-1 flex items-center justify-between gap-1 ${
                  !explicitBlueprintId && !explicitStyle ? 'text-white/75' : 'text-[#6B7280]'
                }`}
              >
                <span className="truncate">
                  {isModActive && iconicDefault
                    ? iconicDefault.displayLandmarkName
                    : defaultRegionalBlueprint.shortName}
                </span>
                <span className="shrink-0 font-semibold">Authentic</span>
              </div>
            </button>

            {curatedRemodelOptions.map((bp) => {
              const isActive = explicitBlueprintId === bp.id;
              const owned = isRegionalBlueprintOwned(
                bp.id,
                defaultRegionalBlueprint.id,
                explicitBlueprintId,
                unlockedStadiumBlueprints
              );
              const isPending = pendingRemodelBlueprintId === bp.id;
              const sizeMeta = STADIUM_SIZE_BAND_META[bp.sizeBand];
              const biomePal = getRegionalBiomePalette(bp.biome);
              const swatchHex = bp.wallHex || biomePal.plazaHex;

              return (
                <button
                  key={bp.id}
                  type="button"
                  data-testid={`infra-regional-btn-${bp.id}`}
                  data-region={bp.region}
                  data-size-band={bp.sizeBand}
                  data-active={isActive ? 'true' : 'false'}
                  data-owned={owned ? 'true' : 'false'}
                  onClick={() => {
                    onChangePendingRemodel(null);
                    if (isActive) {
                      onChangePendingBlueprint?.(null);
                      return;
                    }
                    if (owned) {
                      onChangePendingBlueprint?.(null);
                      onSelectStadiumBlueprint?.(bp.id, 0);
                    } else {
                      onChangePendingBlueprint?.(isPending ? null : bp.id);
                    }
                  }}
                  className={`text-left p-2.5 rounded-xl border transition-colors duration-100 cursor-pointer flex flex-col justify-between min-h-[70px] ${
                    isActive
                      ? 'bg-[#18191F] border-[#18191F] text-white'
                      : isPending
                      ? 'bg-amber-50/90 border-amber-300 text-[#18191F] ring-1 ring-amber-300/70'
                      : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: swatchHex }}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-extrabold leading-tight truncate">
                        {bp.shortName}
                      </span>
                    </span>
                    {isActive ? (
                      <i className="fa-solid fa-check text-[9px] shrink-0" />
                    ) : isPending ? (
                      <i className="fa-solid fa-eye text-[9px] text-amber-700 shrink-0" />
                    ) : !owned ? (
                      <i className="fa-solid fa-lock text-[9px] text-[#9CA3AF] shrink-0" />
                    ) : null}
                  </div>
                  <div
                    className={`text-[9.5px] leading-snug mt-1 flex items-center justify-between gap-1 tabular-nums ${
                      isActive
                        ? 'text-white/75'
                        : isPending
                        ? 'text-amber-900 font-semibold'
                        : 'text-[#6B7280]'
                    }`}
                  >
                    <span className="truncate">{sizeMeta.label}</span>
                    <span className="shrink-0 font-semibold">
                      {isPending
                        ? formatMoney(remodelCostK)
                        : owned
                        ? 'Owned'
                        : formatMoney(remodelCostK)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {pendingRemodelBlueprintId && pendingBlueprintMeta && (
            <div
              data-testid="infra-style-remodel-confirm"
              className="px-3.5 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[#18191F]">
                  Live 3D Preview · {pendingBlueprintMeta.name} ({regionMeta.shortName}{' '}
                  {STADIUM_SIZE_BAND_META[pendingBlueprintMeta.sizeBand].label})
                </div>
                <div className="text-[10px] text-[#4B5563] mt-0.5">
                  {pendingBlueprintMeta.tagline} · Remodel fee:{' '}
                  <span className="font-bold text-rose-700 tabular-nums">
                    -{formatMoney(remodelCostK)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="infra-style-remodel-cancel-btn"
                  onClick={() => onChangePendingBlueprint?.(null)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#4B5563] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="infra-style-remodel-pay-btn"
                  disabled={!canAffordRemodel}
                  onClick={() => {
                    onSelectStadiumBlueprint?.(pendingRemodelBlueprintId, remodelCostK);
                    onChangePendingBlueprint?.(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#18191F] hover:bg-[#2A2C35] disabled:bg-rose-50 disabled:text-rose-700 disabled:border disabled:border-rose-200 disabled:cursor-not-allowed text-white text-[11px] font-extrabold transition cursor-pointer tabular-nums whitespace-nowrap"
                >
                  {canAffordRemodel
                    ? `Pay ${formatMoney(remodelCostK)} & Remodel`
                    : 'Insufficient Liquidity'}
                </button>
              </div>
            </div>
          )}

          {pendingRemodelStyle && pendingMeta && !pendingRemodelBlueprintId && (
            <div
              data-testid="infra-style-remodel-confirm"
              className="px-3.5 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[#18191F]">
                  Live 3D Preview · {pendingMeta.name}
                </div>
                <div className="text-[10px] text-[#4B5563] mt-0.5">
                  {pendingMeta.desc} · Remodel fee:{' '}
                  <span className="font-bold text-rose-700 tabular-nums">
                    -{formatMoney(remodelCostK)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="infra-style-remodel-cancel-btn"
                  onClick={() => onChangePendingRemodel(null)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#4B5563] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="infra-style-remodel-pay-btn"
                  disabled={!canAffordRemodel}
                  onClick={() => {
                    onSelectStadiumStyle?.(pendingRemodelStyle, remodelCostK);
                    onChangePendingRemodel(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#18191F] hover:bg-[#2A2C35] disabled:bg-rose-50 disabled:text-rose-700 disabled:border disabled:border-rose-200 disabled:cursor-not-allowed text-white text-[11px] font-extrabold transition cursor-pointer tabular-nums whitespace-nowrap"
                >
                  {canAffordRemodel
                    ? `Pay ${formatMoney(remodelCostK)} & Remodel`
                    : 'Insufficient Liquidity'}
                </button>
              </div>
            </div>
          )}

          <p className="text-[10px] text-[#6B7280] leading-snug">
            Every club uses its real-life country &amp; capacity ground by default. Expanding your stadium unlocks higher-tier{' '}
            <span className="font-bold text-[#18191F]">{regionMeta.shortName}</span> remodel blueprints.
          </p>
        </div>
      )}

      {activeSection === 'color' && (
        <div className="space-y-3" data-testid="infra-color-panel">
          {/* Seat Layout Pattern (Classic / Pixelated Mosaic / Confetti Arena) */}
          <div className="space-y-1.5" data-testid="infra-seat-pattern-bar">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                Seat Layout Pattern
              </span>
              <span className="text-[10px] font-semibold text-[#6B7280]">
                {activeSeatPatternMeta.name}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {STADIUM_SEAT_PATTERN_OPTIONS.map((opt) => {
                const isActive = normalizedSeatPattern === opt.id;
                const pixelSwatches = buildPixelatedClubPalette(
                  pickerDisplayHex,
                  stadiumSecondaryColor || clubCampusColors.secondary
                );
                const swatchTiles =
                  opt.id === 'confetti'
                    ? DUSSELDORF_CONFETTI_PALETTE.slice(0, 8)
                    : opt.id === 'pixelated'
                    ? [
                        pixelSwatches[0],
                        pixelSwatches[2],
                        pixelSwatches[1],
                        pixelSwatches[4],
                        pixelSwatches[3],
                        pixelSwatches[1],
                        pixelSwatches[5],
                        pixelSwatches[2],
                      ]
                    : [
                        pickerDisplayHex,
                        pickerDisplayHex,
                        stadiumSecondaryColor || clubCampusColors.secondary,
                        stadiumSecondaryColor || clubCampusColors.secondary,
                        pickerDisplayHex,
                        pickerDisplayHex,
                        stadiumSecondaryColor || clubCampusColors.secondary,
                        stadiumSecondaryColor || clubCampusColors.secondary,
                      ];

                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`infra-seat-pattern-btn-${opt.id}`}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => onSelectStadiumSeatPattern?.(opt.id)}
                    className={`text-left p-2.5 rounded-xl border cursor-pointer flex items-start gap-2.5 ${
                      isActive
                        ? 'bg-[#18191F] border-[#18191F] text-white'
                        : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                    }`}
                  >
                    <span className="grid grid-cols-4 grid-rows-2 w-8 h-5 rounded-md overflow-hidden border border-black/15 shrink-0 mt-0.5">
                      {swatchTiles.map((hex, idx) => (
                        <span key={idx} style={{ backgroundColor: hex }} />
                      ))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-extrabold leading-tight truncate">
                          {opt.name}
                        </span>
                        {isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />}
                      </div>
                      <span
                        className={`block text-[10px] leading-snug mt-0.5 ${
                          isActive ? 'text-white/75' : 'text-[#6B7280]'
                        }`}
                      >
                        {opt.desc}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stand-by-Stand Standing Terraces & Seat Conversion */}
          <div
            className="px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] space-y-2.5"
            data-testid="infra-standing-sections-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-[#18191F]">
                    Standing Terraces &amp; Seating
                  </span>
                  <span
                    data-testid="infra-seating-status-badge"
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                      seatingSummary.standingCount > 0
                        ? 'bg-[#18191F] text-white'
                        : 'bg-[#EAE7E0] text-[#6B7280]'
                    }`}
                  >
                    {seatingSummary.isAllStanding
                      ? 'All-Standing · Standing Active'
                      : seatingSummary.standingCount > 0
                      ? `${seatingSummary.statusLabel} · Standing Active`
                      : 'All-Seater'}
                  </span>
                </div>
                <div className="text-[10px] text-[#6B7280] mt-0.5">
                  {seatingSummary.atmosphereLabel} · Ticket comfort bonus:{' '}
                  <span className="font-bold text-[#18191F] tabular-nums">
                    +{seatingSummary.comfortTicketBonusPct}%
                  </span>
                  {fanAllocPolicy.awayAlwaysStanding
                    ? ' · Away pocket stays standing by league rule.'
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="infra-all-standing-btn"
                  disabled={seatingSummary.isAllStanding}
                  onClick={() => onSetAllStandSections?.('standing', 0)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border border-[#D8D4CA] bg-white hover:bg-[#EAE7E0] disabled:opacity-45 disabled:cursor-not-allowed text-[#18191F] transition cursor-pointer whitespace-nowrap"
                >
                  All-Standing
                </button>
                <button
                  type="button"
                  data-testid="infra-all-seater-btn"
                  disabled={seatingSummary.isAllSeater || availableLiquidity < convertAllToSeatsCostK}
                  onClick={() => onSetAllStandSections?.('seated', convertAllToSeatsCostK)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border border-[#18191F] bg-[#18191F] hover:bg-[#2A2C35] disabled:opacity-45 disabled:cursor-not-allowed text-white transition cursor-pointer tabular-nums whitespace-nowrap"
                >
                  {seatingSummary.isAllSeater
                    ? 'All-Seater'
                    : `Seat All · ${formatMoney(convertAllToSeatsCostK)}`}
                </button>
              </div>
            </div>

            <div
              className={`grid gap-1.5 ${
                availableStandSections.length <= 1
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : availableStandSections.length === 2
                  ? 'grid-cols-2'
                  : availableStandSections.length === 3
                  ? 'grid-cols-2 sm:grid-cols-3'
                  : availableStandSections.length === 4
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
              }`}
            >
              {STADIUM_STAND_SECTIONS.filter((sec) => availableStandSections.includes(sec.id)).map((sec) => {
                const isStanding = resolvedSeatingMap[sec.id] === 'standing';
                const seatCostK = computeSectionSeatConversionCostK(
                  sec.id,
                  maxAtt,
                  club.tier || 4,
                  countryMult
                );
                const canAfford = !isStanding || availableLiquidity >= seatCostK;
                const isHomeEnd = sec.id === 'home_end';

                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="switch"
                    aria-checked={isStanding}
                    aria-label={`${sec.label} ${isStanding ? 'standing terrace — convert to seats' : 'seated — convert to standing'}`}
                    data-testid={isHomeEnd ? 'infra-ultras-standing-toggle' : `infra-stand-section-btn-${sec.id}`}
                    data-mode={isStanding ? 'standing' : 'seated'}
                    disabled={isStanding && !canAfford}
                    onClick={() => {
                      const nextMode: 'standing' | 'seated' = isStanding ? 'seated' : 'standing';
                      if (onChangeStandSectionSeating) {
                        onChangeStandSectionSeating(sec.id, nextMode, isStanding ? seatCostK : 0);
                      } else if (isHomeEnd) {
                        onToggleUltrasStandingSection?.(nextMode === 'standing');
                      }
                    }}
                    className={`text-left p-2 rounded-lg border transition cursor-pointer flex flex-col justify-between min-h-[60px] disabled:opacity-50 disabled:cursor-not-allowed ${
                      isStanding
                        ? 'bg-[#18191F] border-[#18191F] text-white hover:bg-[#2A2C35]'
                        : 'bg-white border-[#E6E3DC] text-[#18191F] hover:bg-[#F1EFEA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-extrabold leading-tight truncate">
                        {sec.label}
                      </span>
                      <span
                        className={`text-[8.5px] font-extrabold uppercase tracking-wide px-1 py-0.5 rounded shrink-0 ${
                          isStanding ? 'bg-amber-400/20 text-amber-200' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isStanding ? 'Terrace' : 'Seats'}
                      </span>
                    </div>
                    <span
                      className={`text-[9.5px] font-semibold mt-1 tabular-nums leading-tight ${
                        isStanding ? 'text-white/75' : 'text-[#6B7280]'
                      }`}
                    >
                      {isStanding
                        ? canAfford
                          ? `Install Seats · ${formatMoney(seatCostK)}`
                          : `Need ${formatMoney(seatCostK)}`
                        : 'Switch to Terrace'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seat & Bowl Color Palette */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                Seat &amp; Bowl Color
              </span>
              {normalizedSeatPattern === 'confetti' && (
                <span className="text-[10px] text-[#6B7280]">
                  Confetti seats active · tint applies to fascia &amp; exterior
                </span>
              )}
            </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
            {/* Club Default Palette */}
            <button
              type="button"
              data-testid="infra-color-btn-default"
              data-active={!normalizedActiveHex ? 'true' : 'false'}
              onClick={() => onSelectStadiumColor?.(null, null)}
              className={`text-left px-2.5 py-2 rounded-xl border transition-colors duration-100 cursor-pointer flex items-center gap-2 min-h-[44px] ${
                !normalizedActiveHex
                  ? 'bg-[#18191F] border-[#18191F] text-white'
                  : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
              }`}
            >
              <span className="w-5 h-5 rounded-md shrink-0 overflow-hidden border border-black/15 flex">
                <span className="w-1/2 h-full" style={{ backgroundColor: clubCampusColors.primary }} />
                <span className="w-1/2 h-full" style={{ backgroundColor: clubCampusColors.secondary }} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold leading-tight truncate">
                    Club Default
                  </span>
                  {!normalizedActiveHex && <i className="fa-solid fa-check text-[9px] shrink-0" />}
                </div>
                <span
                  className={`block text-[9px] leading-tight mt-0.5 truncate ${
                    !normalizedActiveHex ? 'text-white/75' : 'text-[#6B7280]'
                  }`}
                >
                  Original club palette
                </span>
              </div>
            </button>

            {STADIUM_COLOR_PRESETS.map((preset) => {
              const isActive =
                normalizedActiveHex === preset.primary.toUpperCase() &&
                (!stadiumSecondaryColor ||
                  stadiumSecondaryColor.toUpperCase() === preset.secondary.toUpperCase());
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`infra-color-btn-${preset.id}`}
                  data-active={isActive ? 'true' : 'false'}
                  onClick={() => onSelectStadiumColor?.(preset.primary, preset.secondary)}
                  className={`text-left px-2.5 py-2 rounded-xl border transition-colors duration-100 cursor-pointer flex items-center gap-2 min-h-[44px] ${
                    isActive
                      ? 'bg-[#18191F] border-[#18191F] text-white'
                      : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  <span className="w-5 h-5 rounded-md shrink-0 overflow-hidden border border-black/15 flex">
                    <span className="w-1/2 h-full" style={{ backgroundColor: preset.primary }} />
                    <span className="w-1/2 h-full" style={{ backgroundColor: preset.secondary }} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-extrabold leading-tight truncate">
                        {preset.name}
                      </span>
                      {isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />}
                    </div>
                    <span
                      className={`block text-[9px] leading-tight mt-0.5 tabular-nums truncate ${
                        isActive ? 'text-white/75' : 'text-[#6B7280]'
                      }`}
                    >
                      {preset.primary}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          </div>

          {/* Custom Color Picker Row */}
          <div className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[#18191F]">
                Custom Stadium Paint
              </div>
              <div className="text-[10px] text-[#6B7280]">
                Repaints bowl exterior, seats, roof fascia &amp; night glow while preserving club kits.
              </div>
            </div>
            <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] hover:border-[#18191F]/40 transition cursor-pointer shrink-0">
              <input
                type="color"
                aria-label="Custom stadium primary color"
                data-testid="infra-color-custom-input"
                value={draftCustomHex}
                onChange={(e) => handleCustomPickerInput(e.target.value)}
                onBlur={(e) => handleCustomPickerCommit(e.target.value)}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-[11px] font-extrabold text-[#18191F] tabular-nums">
                {draftCustomHex.toUpperCase()}
              </span>
            </label>
          </div>
        </div>
      )}

      {activeSection === 'roof' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {STADIUM_ROOF_OPTIONS.map((opt) => {
              const isActive = roofType === opt.id;
              const check = evaluateRoofOptionConstraint(opt.id, maxAtt);
              const isLocked = !check.allowed;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isLocked}
                  title={check.reason}
                  data-testid={`infra-roof-btn-${opt.id}`}
                  onClick={() => onSelectStadiumRoof?.(opt.id)}
                  className={`text-left p-2.5 rounded-xl border transition-colors duration-100 flex flex-col justify-between min-h-[68px] ${
                    isLocked
                      ? 'opacity-50 cursor-not-allowed bg-[#F5F4F0] border-[#E6E3DC] text-[#6B7280]'
                      : isActive
                      ? 'cursor-pointer bg-[#18191F] border-[#18191F] text-white'
                      : 'cursor-pointer bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-extrabold leading-tight">{opt.name}</span>
                    {isLocked && check.shortBadge ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#E6E3DC] text-[#4B5563] shrink-0">
                        {check.shortBadge}
                      </span>
                    ) : (
                      isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />
                    )}
                  </div>
                  <span
                    className={`text-[10px] leading-snug mt-1 line-clamp-2 ${
                      isActive && !isLocked ? 'text-white/75' : 'text-[#6B7280]'
                    }`}
                  >
                    {isLocked && check.reason ? check.reason : opt.desc}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#E6E3DC]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                Roof Material
              </span>
              {!actualEffectiveHasRoof && (
                <span className="text-[10px] font-semibold text-[#9CA3AF]">
                  Select a covered roof style above to customize finish
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STADIUM_ROOF_MATERIAL_OPTIONS.map((opt) => {
                const isActive = roofMaterial === opt.id;
                const matCheck = evaluateRoofMaterialConstraint(opt.id, actualEffectiveHasRoof);
                const isDisabled = !matCheck.allowed || !actualEffectiveHasRoof;
                const swatch =
                  opt.id === 'white_membrane'
                    ? '#F4F1EA'
                    : opt.id === 'aluminium'
                    ? '#9CA6B2'
                    : opt.id === 'glass'
                    ? '#7EB2CE'
                    : '#CFCBC2';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    title={matCheck.reason}
                    data-testid={`infra-roof-mat-btn-${opt.id}`}
                    onClick={() => onSelectStadiumRoofMaterial?.(opt.id)}
                    className={`text-left px-2.5 py-2 rounded-xl border transition-colors duration-100 flex items-center gap-2 ${
                      isDisabled
                        ? 'opacity-45 cursor-not-allowed bg-[#F5F4F0] border-[#E6E3DC] text-[#6B7280]'
                        : isActive
                        ? 'cursor-pointer bg-[#18191F] border-[#18191F] text-white'
                        : 'cursor-pointer bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-md shrink-0 border ${
                        isActive ? 'border-white/40' : 'border-black/15'
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-extrabold leading-tight truncate">
                        {opt.shortName}
                      </span>
                      <span
                        className={`block text-[9px] leading-tight truncate ${
                          isActive ? 'text-white/70' : 'text-[#6B7280]'
                        }`}
                      >
                        {opt.name}
                      </span>
                    </span>
                    {isActive && !isDisabled && <i className="fa-solid fa-check text-[9px] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'lights' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {STADIUM_FLOODLIGHT_OPTIONS.map((opt) => {
            const isActive = floodlightType === opt.id;
            const check = evaluateFloodlightOptionConstraint(opt.id, hardwareConstraintCtx);
            const isLocked = !check.allowed;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isLocked}
                title={check.reason}
                data-testid={`infra-lights-btn-${opt.id}`}
                onClick={() => onSelectStadiumFloodlight?.(opt.id)}
                className={`text-left p-2.5 rounded-xl border transition-colors duration-100 flex flex-col justify-between min-h-[68px] ${
                  isLocked
                    ? 'opacity-50 cursor-not-allowed bg-[#F5F4F0] border-[#E6E3DC] text-[#6B7280]'
                    : isActive
                    ? 'cursor-pointer bg-[#18191F] border-[#18191F] text-white'
                    : 'cursor-pointer bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-extrabold leading-tight">{opt.name}</span>
                  {isLocked && check.shortBadge ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#E6E3DC] text-[#4B5563] shrink-0">
                      {check.shortBadge}
                    </span>
                  ) : (
                    isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />
                  )}
                </div>
                <span
                  className={`text-[10px] leading-snug mt-1 line-clamp-2 ${
                    isActive && !isLocked ? 'text-white/75' : 'text-[#6B7280]'
                  }`}
                >
                  {isLocked && check.reason ? check.reason : opt.desc}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeSection === 'scoreboard' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {STADIUM_SCOREBOARD_OPTIONS.map((opt) => {
            const isActive = scoreboardType === opt.id;
            const check = evaluateScoreboardOptionConstraint(opt.id, hardwareConstraintCtx);
            const isLocked = !check.allowed;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isLocked}
                title={check.reason}
                data-testid={`infra-board-btn-${opt.id}`}
                onClick={() => onSelectStadiumScoreboard?.(opt.id)}
                className={`text-left p-2.5 rounded-xl border transition-colors duration-100 flex flex-col justify-between min-h-[68px] ${
                  isLocked
                    ? 'opacity-50 cursor-not-allowed bg-[#F5F4F0] border-[#E6E3DC] text-[#6B7280]'
                    : isActive
                    ? 'cursor-pointer bg-[#18191F] border-[#18191F] text-white'
                    : 'cursor-pointer bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-extrabold leading-tight">{opt.name}</span>
                  {isLocked && check.shortBadge ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#E6E3DC] text-[#4B5563] shrink-0">
                      {check.shortBadge}
                    </span>
                  ) : (
                    isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />
                  )}
                </div>
                <span
                  className={`text-[10px] leading-snug mt-1 line-clamp-2 ${
                    isActive && !isLocked ? 'text-white/75' : 'text-[#6B7280]'
                  }`}
                >
                  {isLocked && check.reason ? check.reason : opt.desc}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeSection === 'scale' && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SCALE_PRESETS.map((preset) => {
              const isActive = infraPreviewCap === preset.cap;
              const headline = preset.cap === null ? formatNum(maxAtt) : preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  data-testid={`infra-scale-btn-${preset.cap ?? 'actual'}`}
                  onClick={() => onChangePreviewCap(preset.cap)}
                  className={`text-left p-2.5 rounded-xl border transition-colors duration-100 cursor-pointer flex flex-col justify-between min-h-[62px] ${
                    isActive
                      ? 'bg-[#18191F] border-[#18191F] text-white'
                      : 'bg-[#FAF9F6] hover:bg-[#F1EFEA] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-extrabold tabular-nums leading-tight">
                      {headline}
                    </span>
                    {isActive && <i className="fa-solid fa-check text-[9px] shrink-0" />}
                  </div>
                  <span
                    className={`text-[10px] leading-snug mt-1 ${
                      isActive ? 'text-white/75' : 'text-[#6B7280]'
                    }`}
                  >
                    {preset.tierHint}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-[#6B7280] px-0.5">
            Preview only — test how your stadium design scales from 5,000 to 120,000 seats before committing expansion funds.
          </p>
        </div>
      )}
    </div>
  );
};
