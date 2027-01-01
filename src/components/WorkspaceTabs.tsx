import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraAngle,
  Club,
  GameState,
  Language,
  MatchdayOutcome,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumPolicy,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
  TacticalPressing,
  TacticalTempo,
  WorkspaceTab,
} from '../types';
import {
  PITCH_DESIGNS,
  SupercupEligibility,
  buildLiveStandingsSnapshot,
  getEffectiveStadiumName,
} from '../engine/liveSimVisualEngine';
import {
  calculateExpectedAttendance,
  formatMoney,
  formatNum,
  getCountryCurrency,
  getClubMaxBankLoan,
  getCountryMult,
  getCreditLimit,
  getLeagueInfo,
  getLeagueScaledVal,
  getMaxTier,
  MANAGER_SKILLS,
  isReserveClub,
  isTacticalSynergy,
} from '../data/gameConstants';
import { calculateSponsorDealOffers } from '../engine/commercialEngine';
import { getLoanProgress } from '../engine/creditFacilityEngine';
import {
  evaluateClubFinancialHealth,
  estimateClubEnterpriseValuationK,
  getCapitalVentureOffers,
  CapitalVentureId,
} from '../engine/financialHealthEngine';
import { getIncubatorCapacity } from '../engine/incubatorEngine';
import { calculateYouthCohortOvr, evaluateYouthChampionshipEntry } from '../engine/ovrAndYouthHelpers';
import { StadiumBowl3D } from './StadiumBowl3D';
import { ClubCampus3D } from './ClubCampus3D';
import { computeCommercialLevelFromFacilities } from '../engine/campusAndBowlGeometry';
import { ShotEfficiencyCard } from './ShotEfficiencyCard';
import { LeagueWireStrip } from './LeagueWireStrip';
import { ChunkErrorBoundary, lazyNamedWithRetry } from '../utils/lazyWithRetry';

const StadiumConfiguratorDock = lazyNamedWithRetry(
  () => import('./StadiumConfiguratorDock'),
  'StadiumConfiguratorDock',
);
const SeasonHistoryTable = lazyNamedWithRetry(
  () => import('./SeasonHistoryTable'),
  'SeasonHistoryTable',
);
import { ClubKitPreview } from './ClubKitPreview';
import {
  KIT_PATTERN_PRESETS,
  getOfficialModClubSponsor,
  hasOfficialModClubKit,
  resolveEffectiveClubKit,
  resolveKitSponsorDisplay,
} from '../engine/clubKitEngine';
import { ClubLogo } from './ClubLogo';
import {
  computeMatchMomentum,
  computePreMatchPreview,
} from '../engine/matchdayPreview';
import { NamingRightsOffer } from '../engine/liveSimVisualEngine';
import { getStadiumOptions } from '../engine/stadiumOptionsHelper';
import { CompetitionLogo } from './CompetitionLogo';
import { getRegion } from '../utils/regionHelpers';
import {
  FAN_CULTURE_INVESTMENT_LEVELS,
  FAN_CULTURE_INVESTMENT_PROFILES,
  type FanCultureInvestmentLevel,
  getFanCultureInvestmentCostK,
  normalizeFanCultureInvestment,
} from '../engine/fanCultureInvestment';
import {
  buildSeasonSnapshotOptions,
  resolveSeasonSnapshotView,
  resolveStandingsForSeasonSnapshot,
  resolveStandingsPreviewMaxRows,
} from '../utils/seasonSnapshotHelper';
import { evaluateTrophyHunterMilestones } from '../engine/dynastyMilestonesEngine';
import {
  computeRivalryStory,
  getLiveSimStepDurationMs,
  isFixtureAgainstRival,
} from '../engine/rivalryEngine';
import { getCountryFanCulture, getFanStrategySeasonOutlook } from '../engine/fanCultureEngine';
import {
  describeAwayAllocationEffect,
  describeUltrasAllocationEffect,
  getStadiumFanAllocationPolicy,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
} from '../engine/clubCurvaScale';
import { getRareStadiumEventOvrModifier } from '../engine/rareStadiumEventEngine';
import {
  computeStandingsZoneMap,
  getStandingsZoneLegendItems,
  resolveOverviewStandingsRowZoneStyle,
} from '../engine/standingsEngine';
import {
  buildMultiYearSponsorOffer,
  computeBoardroomFactions,
  evaluateFixtureCongestion,
  evaluateSquadAgeProfile,
  getClubGovernanceModel,
  getCSuiteOffers,
  getNationCoefficientSummary,
  getNonMatchdayArenaEvents,
} from '../engine/macroRealismEngine';
import { buildDynastyPulseSummary, computeStadiumAgingStep } from '../engine/lateEraEventsEngine';
import { buildLeagueWorldPulse } from '../engine/leagueWorldPulse';
import { buildCoachScoutingProfile } from '../engine/coachScoutingEngine';
import { projectTacticalDialPreview } from '../engine/seasonPerformanceStats';
import { resolveAcademyOperations, resolveMedicalOperations } from '../engine/facilitiesOperationsEngine';
import { getCampusUpgradeEffects, normalizeCampusUpgrades } from '../engine/campusUpgrades';
import { ExecutiveRoleId } from '../types';
import {
  MOBILE_SUBTABS_BY_WORKSPACE,
  MobileCardGroup,
  getDefaultMobileSubTab,
  isMobileCardVisible,
  normalizeMobileSubTab,
} from '../utils/mobileWorkspaceTabs';

export interface InlineSimState {
  active: boolean;
  currentIdx: number;
  startIdx: number;
  targetEndIdx: number;
  isSecondHalf: boolean;
  isFastMode: boolean;
  subTick: number;
  schedule: MatchdayOutcome[];
  totalMatchdays: number;
}

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onSelectTab?: (tab: WorkspaceTab) => void;
  state: GameState;
  clubsDb: Club[];
  lang: Language;
  isModActive: boolean;
  financials: {
    wages: number;
    estRevenue: number;
    net: number;
    expectedAtt?: number;
    avgAtt?: number;
    matchdayRevenue?: number;
    namingRightsIncome?: number;
    scr?: { scrPct: number; limitPct: number; status: 'compliant' | 'watchlist' | 'breach'; excessK: number; fineK: number };
    parachuteIncome?: number;
    multiYearSponsorIncome?: number;
    cSuiteSalary?: number;
    dynastyWageInflationK?: number;
    dynastyWageInflationPct?: number;
    stadiumAgingUpkeepK?: number;
    stadiumCondition?: number;
  };
  actionCosts: {
    stadium: number;
    bidReg: number;
    bidKey: number;
    youth: number;
    sponsor: number;
    academy?: number;
    medical?: number;
    bonding?: number;
  };
  inlineSim: InlineSimState;
  isSimulating?: boolean;
  supercupEligibility: SupercupEligibility | null;
  cameraAngle: CameraAngle;
  onCameraChange: (cam: CameraAngle) => void;
  onSimulateSeason: () => void;
  onToggleSimSpeed: () => void;
  onSkipInlineSim: () => void;
  onOpenSupercup: () => void;
  onSelectPitchDesign: (id: PitchDesignId) => void;
  onSelectStadiumStyle?: (style: StadiumArchitectureStyle | 'auto', costK?: number) => void;
  onSelectStadiumBlueprint?: (blueprintId: string | 'auto', costK?: number) => void;
  onSelectStadiumRoof?: (roof: StadiumRoofType) => void;
  onSelectStadiumRoofMaterial?: (material: StadiumRoofMaterial) => void;
  onSelectStadiumFloodlight?: (lights: StadiumFloodlightType) => void;
  onSelectStadiumScoreboard?: (board: StadiumScoreboardType) => void;
  onSelectStadiumColor?: (primary: string | null, secondary?: string | null) => void;
  onSelectStadiumSeatPattern?: (pattern: StadiumSeatPattern) => void;
  onToggleUltrasStandingSection?: (enabled: boolean) => void;
  onChangeStandSectionSeating?: (sectionId: 'home_end' | 'north' | 'south' | 'east_end' | 'corners', mode: 'standing' | 'seated', costK: number) => void;
  onSetAllStandSections?: (mode: 'standing' | 'seated', costK: number) => void;
  onSelectAwaySectionAllocation?: (pct: number) => void;
  onSelectUltrasSectionAllocation?: (pct: number) => void;
  onSelectStadiumPolicy: (policy: StadiumPolicy) => void;
  onSelectFanCultureInvestment?: (level: FanCultureInvestmentLevel) => void;
  onToggleVipHospitality?: () => void;
  onOpenNamingRights: () => void;
  onOpenAttendanceAnalytics: () => void;
  onSponsorSelect: (type: 0 | 1 | 2) => void;
  onLaunchCapitalVenture?: (ventureId: CapitalVentureId) => void;
  onOpenLedger: () => void;
  onOpenBankLoan: () => void;
  onOpenMarketing: () => void;
  onOpenIpo: () => void;
  onOpenTable: (initialSeason?: 'current' | number) => void;
  onOpenTransfers: () => void;
  onOpenPhilosophy: () => void;
  onUpdateTacticalDials?: (tempo: TacticalTempo, pressing: TacticalPressing) => void;
  onOpenCoachMarket: () => void;
  onOpenCoachStaff?: () => void;
  onOpenCoachDossier: (coach: any) => void;
  onOpenOvrModal: () => void;
  onOpenYouthModal: () => void;
  onOpenAcademyModal: () => void;
  onOpenMedicalModal: () => void;
  onOpenTeamBonding: () => void;
  onOpenWinterCamp: () => void;
  onOpenYouthChampionship: () => void;
  onOpenStadiumModal: () => void;
  onOpenNewBuildModal: () => void;
  onOpenCustomizeClub: () => void;
  onOpenKitDesigner?: () => void;
  onOpenManagerProfile: () => void;
  onOpenClubImpact: () => void;
  onOpenBoardMandate: () => void;
  onOpenManagerSkills: () => void;
  onOpenMediaHeat: () => void;
  onOpenJobMarket: () => void;
  onOpenClubProfile: () => void;
  onOpenWorldCupHistory: () => void;
  onOpenTrophyCabinet: () => void;
  onOpenSquadRegistration?: () => void;
  onOpenMorale?: () => void;
  onOpenFanBonding?: () => void;
  onOpenPrestige?: () => void;
  onOpenCampusUpgrades?: () => void;
  onOpenShields?: () => void;
  onSignMultiYearSponsor?: () => void;
  onHireCSuite?: (roleId: ExecutiveRoleId) => void;
  onBookArenaEvent?: (eventId: string) => void;
  onViewArenaEvent3D?: (eventId: string) => void;
  onResolveLateEraEvent?: (choiceId: string) => void;
  onRefurbishStadium?: () => void;
  onResign: () => void;
  recentSponsorName?: string;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  activeTab,
  onSelectTab,
  state,
  clubsDb,
  lang,
  isModActive,
  financials,
  actionCosts,
  inlineSim,
  isSimulating = false,
  supercupEligibility,
  cameraAngle,
  onCameraChange,
  onSimulateSeason,
  onToggleSimSpeed,
  onSkipInlineSim,
  onOpenSupercup,
  onSelectPitchDesign,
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
  onSelectStadiumPolicy,
  onSelectFanCultureInvestment,
  onToggleVipHospitality,
  onOpenNamingRights,
  onOpenAttendanceAnalytics,
  onSponsorSelect,
  onLaunchCapitalVenture,
  onOpenLedger,
  onOpenBankLoan,
  onOpenMarketing,
  onOpenIpo,
  onOpenTable,
  onOpenTransfers,
  onOpenPhilosophy,
  onUpdateTacticalDials,
  onOpenCoachMarket,
  onOpenCoachStaff,
  onOpenCoachDossier,
  onOpenOvrModal,
  onOpenYouthModal,
  onOpenAcademyModal,
  onOpenMedicalModal,
  onOpenTeamBonding,
  onOpenWinterCamp,
  onOpenYouthChampionship,
  onOpenStadiumModal,
  onOpenNewBuildModal,
  onOpenCustomizeClub,
  onOpenKitDesigner,
  onOpenManagerProfile,
  onOpenClubImpact,
  onOpenBoardMandate,
  onOpenManagerSkills,
  onOpenMediaHeat,
  onOpenJobMarket,
  onOpenClubProfile,
  onOpenWorldCupHistory,
  onOpenTrophyCabinet,
  onOpenSquadRegistration,
  onOpenMorale,
  onOpenFanBonding,
  onOpenPrestige,
  onOpenCampusUpgrades,
  onOpenShields,
  onSignMultiYearSponsor,
  onHireCSuite,
  onBookArenaEvent,
  onViewArenaEvent3D,
  onResolveLateEraEvent,
  onRefurbishStadium,
  onResign,
  recentSponsorName,
}) => {
  const effectiveStadiumName = useMemo(
    () => getEffectiveStadiumName(state.club, state.stadiumNamingRights),
    [state.club, state.stadiumNamingRights]
  );
  const clubKit = useMemo(
    () => resolveEffectiveClubKit(state.club, isModActive),
    [state.club, isModActive]
  );
  const officialModSponsor = useMemo(
    () => getOfficialModClubSponsor(state.club, isModActive),
    [state.club, isModActive]
  );
  const effectiveSponsorName = recentSponsorName || officialModSponsor;
  const usingOfficialModKit = Boolean(
    isModActive && !state.club.customKit && hasOfficialModClubKit(state.club, true)
  );

  // Active live match telemetry during simulation, Mid-Season Dilemma, post-MD34 wrap-up, or Winter Break pause
  const pendingSchedule =
    state.pendingSeasonState?.matchdaySchedule ||
    state.pendingSeasonState?.schedule ||
    [];
  const activeSchedule =
    inlineSim.active && inlineSim.schedule.length > 0
      ? inlineSim.schedule
      : pendingSchedule.length > 0
      ? pendingSchedule
      : inlineSim.schedule;
  const totalMds = inlineSim.active
    ? inlineSim.totalMatchdays
    : state.pendingSeasonState?.totalMatchdays || inlineSim.totalMatchdays || 34;

  const playedMatchdays = inlineSim.active
    ? Math.max(0, inlineSim.currentIdx + 1)
    : state.pendingSeasonState && inlineSim.currentIdx > 0 && activeSchedule.length > 0
    ? Math.min(activeSchedule.length, inlineSim.currentIdx + 1)
    : state.seasonPhase === 'mid'
    ? Math.floor(totalMds / 2)
    : 0;

  const currentOutcome =
    playedMatchdays > 0 ? activeSchedule[playedMatchdays - 1] : undefined;

  const liveStandings = useMemo(
    () => buildLiveStandingsSnapshot(state, clubsDb, playedMatchdays, currentOutcome),
    [state, clubsDb, playedMatchdays, currentOutcome]
  );

  const divisionAvgOvr = useMemo(() => {
    const activeCountry = state.club.country || 'GER';
    const activeTier = state.club.tier || 1;
    const peers = (clubsDb || []).filter(
      (c) => (c.country || 'GER') === activeCountry && c.tier === activeTier && typeof c.baseOvr === 'number'
    );
    if (peers.length === 0) return state.club.baseOvr || 70;
    const sum = peers.reduce((acc, c) => acc + (c.baseOvr || 68), 0);
    return Math.round(sum / peers.length);
  }, [clubsDb, state.club.country, state.club.tier, state.club.baseOvr]);

  // Opponent & W-D-L records for embedded stadium Matchup + Scoreboard HUD (with full stadium metadata for Home/Away toggle)
  const previewOpponent = useMemo(() => {
    const enrichFromDb = (
      id: number,
      fallback: { name: string; color?: string; logo?: string; fallbackLogo?: string; club?: Club }
    ) => {
      const normalizedFallbackName = (fallback.name || '').trim().toLowerCase();
      const matched =
        fallback.club ||
        (clubsDb || []).find((c) => c.id === id) ||
        (normalizedFallbackName
          ? (clubsDb || []).find((c) => c.name.trim().toLowerCase() === normalizedFallbackName)
          : undefined);
      return {
        id: matched?.id ?? id,
        name: fallback.name || matched?.name || 'League Rival',
        color: matched?.color || fallback.color || '#DC2626',
        logo: matched?.logo || fallback.logo,
        fallbackLogo: matched?.fallbackLogo || fallback.fallbackLogo,
        stadium: matched?.stadium,
        country: matched?.country || state.club.country,
        tier: matched?.tier ?? state.club.tier,
        baseOvr: matched?.baseOvr ?? state.club.baseOvr,
        stadiumName: matched?.stadiumName,
        stadiumStyle: matched?.stadiumStyle,
        isReserve: matched?.isReserve,
      };
    };

    if (inlineSim.active && currentOutcome) {
      return enrichFromDb(currentOutcome.opponentId, {
        name: currentOutcome.opponentName,
        color: currentOutcome.opponentColor,
        logo: currentOutcome.opponentLogo,
      });
    }
    if (supercupEligibility?.opponent) {
      return enrichFromDb(supercupEligibility.opponent.id, {
        name: supercupEligibility.opponent.name,
        color: supercupEligibility.opponent.color,
        logo: supercupEligibility.opponent.logo,
        fallbackLogo: supercupEligibility.opponent.fallbackLogo,
        club: supercupEligibility.opponent,
      });
    }
    const nextFixture = activeSchedule[playedMatchdays];
    if (nextFixture) {
      return enrichFromDb(nextFixture.opponentId, {
        name: nextFixture.opponentName,
        color: nextFixture.opponentColor,
        logo: nextFixture.opponentLogo,
      });
    }
    const fallbackPeer =
      liveStandings.find((r) => !r.isUser) ||
      (clubsDb || []).find((c) => (c.country || 'GER') === (state.club.country || 'GER') && c.tier === state.club.tier && c.id !== state.club.id);
    if (fallbackPeer) {
      return enrichFromDb(fallbackPeer.id, {
        name: fallbackPeer.name,
        color: fallbackPeer.color,
        logo: fallbackPeer.logo,
      });
    }
    return {
      id: 99901,
      name: 'League Rival',
      color: '#DC2626',
      stadium: Math.max(8000, state.club.stadium || 18000),
      country: state.club.country,
      tier: state.club.tier,
      baseOvr: state.club.baseOvr,
    };
  }, [inlineSim.active, currentOutcome, supercupEligibility, activeSchedule, playedMatchdays, clubsDb, liveStandings, state.club.country, state.club.tier, state.club.id, state.club.baseOvr, state.club.stadium]);

  const [infraPreviewCap, setInfraPreviewCap] = useState<number | null>(null);
  const [pendingRemodelStyle, setPendingRemodelStyle] = useState<StadiumArchitectureStyle | null>(null);
  const [pendingRemodelBlueprintId, setPendingRemodelBlueprintId] = useState<string | null>(null);
  useEffect(() => {
    setPendingRemodelStyle(null);
    setPendingRemodelBlueprintId(null);
  }, [state.club.id]);
  const [selectedSnapshotHistoryIdx, setSelectedSnapshotHistoryIdx] = useState<number | null>(null);
  const [snapshotYearMenuOpen, setSnapshotYearMenuOpen] = useState(false);
  const [dynastyDetailsOpen, setDynastyDetailsOpen] = useState(false);
  const [leagueWireIdx, setLeagueWireIdx] = useState(0);
  const snapshotYearMenuRef = useRef<HTMLDivElement | null>(null);

  // Reset selected snapshot season and unpaid architecture preview whenever a new season starts or club changes
  useEffect(() => {
    setSelectedSnapshotHistoryIdx(null);
    setSnapshotYearMenuOpen(false);
    setDynastyDetailsOpen(false);
    setPendingRemodelStyle(null);
  }, [state.year, state.club.id]);

  // Close the Season Snapshot year picker on outside click or Escape
  useEffect(() => {
    if (!snapshotYearMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (snapshotYearMenuRef.current && !snapshotYearMenuRef.current.contains(e.target as Node)) {
        setSnapshotYearMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSnapshotYearMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [snapshotYearMenuOpen]);

  const seasonSnapshotOptions = useMemo(
    () => buildSeasonSnapshotOptions(state),
    [state]
  );

  // Season Snapshot stats (live W-D-L during sim, previous season preview before kickoff, or any archived season selected by the user)
  const snapshotStats = useMemo(
    () =>
      resolveSeasonSnapshotView({
        state,
        selectedHistoryIndex: selectedSnapshotHistoryIdx,
        playedMatchdays,
        currentOutcome,
        activeSchedule,
        totalMds,
        clubsDb,
      }),
    [state, selectedSnapshotHistoryIdx, playedMatchdays, currentOutcome, activeSchedule, totalMds, clubsDb]
  );

  // Responsive viewport dimensions so Standings scales to show all 18 clubs on desktop while staying compact on mobile
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1440, height: 900 }
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const handleResize = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const nextW = window.innerWidth;
        const nextH = window.innerHeight;
        setViewportDims((prev) =>
          prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
        );
      });
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const standingsMaxPreviewRows = useMemo(
    () => resolveStandingsPreviewMaxRows(viewportDims.width, viewportDims.height),
    [viewportDims.width, viewportDims.height]
  );

  // Mobile-only (<lg) sub-section switcher so phones see 1 focused panel at a time without scrolling past 6 stacked desktop cards
  const [mobileSubTab, setMobileSubTab] = useState<string>(() =>
    getDefaultMobileSubTab(activeTab)
  );
  useEffect(() => {
    setMobileSubTab(getDefaultMobileSubTab(activeTab));
  }, [activeTab]);
  const activeMobileSubTab = normalizeMobileSubTab(activeTab, mobileSubTab);
  const showMobileGroup = (group: MobileCardGroup) =>
    isMobileCardVisible(activeTab, activeMobileSubTab, group);
  const renderMobileSubTabBar = (extraClassName = '') => {
    const options = MOBILE_SUBTABS_BY_WORKSPACE[activeTab] || [];
    if (options.length <= 1) return null;
    return (
      <div
        role="tablist"
        aria-label={`${activeTab} sections`}
        data-testid="mobile-subtab-bar"
        className={`lg:hidden flex items-center gap-1 p-1 rounded-2xl bg-[#EFECE4] border border-[#E6E3DC] ${extraClassName}`}
      >
        {options.map((opt) => {
          const active = activeMobileSubTab === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`mobile-subtab-${opt.id}`}
              onClick={() => setMobileSubTab(opt.id)}
              className={`flex-1 min-h-[40px] px-2.5 py-2 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-[#18191F] shadow-xs border border-[#E6E3DC]/80'
                  : 'text-[#52525B] hover:text-[#18191F]'
              }`}
            >
              <i
                className={`fa-solid ${opt.icon} text-[10px] ${
                  active ? 'text-[#18191F]' : 'text-[#6B7280]'
                }`}
              />
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  // Standings card stays 100% synchronized with the selected live or archived season (league, year, emblem, and rows)
  const standingsCardData = useMemo(
    () =>
      resolveStandingsForSeasonSnapshot({
        state,
        snapshot: snapshotStats,
        liveStandings,
        playedMatchdays,
        clubsDb,
        isModActive,
        maxPreviewRows: standingsMaxPreviewRows,
      }),
    [state, snapshotStats, liveStandings, playedMatchdays, clubsDb, isModActive, standingsMaxPreviewRows]
  );
  const standingsPreview = standingsCardData.previewRows;
  const isDenseStandingsView = standingsPreview.length > 10;
  const standingsMaxTier = useMemo(
    () => getMaxTier(standingsCardData.country, clubsDb),
    [standingsCardData.country, clubsDb]
  );
  const standingsNationCoeff = useMemo(
    () => getNationCoefficientSummary(standingsCardData.country, state.nationCoefficients),
    [standingsCardData.country, state.nationCoefficients]
  );
  const standingsZoneMap = useMemo(
    () =>
      computeStandingsZoneMap({
        rows: standingsCardData.rows,
        tier: standingsCardData.tier,
        country: standingsCardData.country,
        maxTier: standingsMaxTier,
        clubsDb,
        hasExtraClSpot: standingsNationCoeff.hasExtraClSpot,
      }),
    [standingsCardData.rows, standingsCardData.tier, standingsCardData.country, standingsMaxTier, clubsDb, standingsNationCoeff.hasExtraClSpot]
  );
  const standingsZoneLegend = useMemo(
    () =>
      getStandingsZoneLegendItems({
        tier: standingsCardData.tier,
        country: standingsCardData.country,
        maxTier: standingsMaxTier,
        compact: true,
        hasExtraClSpot: standingsNationCoeff.hasExtraClSpot,
      }),
    [standingsCardData.tier, standingsCardData.country, standingsMaxTier, standingsNationCoeff.hasExtraClSpot]
  );

  const userRank = liveStandings.find((r) => r.isUser)?.pos ?? state.history?.[state.history.length - 1]?.pos ?? 1;
  const maxAtt = Math.max(100, state.club.stadium || 10000);
  const avgAtt =
    financials.expectedAtt ??
    financials.avgAtt ??
    calculateExpectedAttendance({
      club: state.club,
      tier: state.club.tier,
      year: state.year,
      ownership: state.ownership,
      stadiumPolicy: state.stadiumPolicy,
      fanCultureInvestment: state.fanCultureInvestment,
      activeRareStadiumEvent: state.activeRareStadiumEvent,
    });
  const maxLoanAmount = getClubMaxBankLoan(state.club, state.budget, state.reputation);
  const loanProgress = state.bankLoan ? getLoanProgress(state.bankLoan) : null;
  const youthCap = getIncubatorCapacity(state.club.academyLevel || 1);
  const valuationK = estimateClubEnterpriseValuationK({
    estRevenueK: financials.estRevenue,
    budgetK: state.budget,
    bankLoanPrincipalK: state.bankLoan?.principal || 0,
    stadiumCapacity: state.club.stadium || 10000,
    tier: state.club.tier || 1,
    countryMult: getCountryMult(state.club.country || 'GER'),
    reputation: state.reputation ?? 50,
    baseOvr: state.club.baseOvr || 65,
    isPublic: Boolean(state.isPublic),
    stockPrice: state.stockPrice,
    sharesOutstanding: state.sharesOutstanding,
  });
  const stadiumOptions = useMemo(() => getStadiumOptions(state.club), [state.club]);
  const baseExpandCost = actionCosts.stadium || stadiumOptions[0]?.cost || 2500;
  const progressPct = Math.round((playedMatchdays / Math.max(1, totalMds)) * 100);
  const totalTrophiesCount = state.totals?.trophies || 0;
  const legacyMilestoneSummary = useMemo(() => evaluateTrophyHunterMilestones(state), [state]);
  const roadmapTotal = state.boardVision?.objectives?.length || 4;
  const roadmapDone = (state.boardVision?.objectives || []).filter(
    (o) => o.isCompleted || o.currentValue >= o.targetValue
  ).length;
  const shields =
    (state.immunityShields || 0) +
    (state.boardVision?.reward?.immunityBonus && roadmapDone >= roadmapTotal ? 1 : 0);

  const policyChoices: Array<{
    id: StadiumPolicy;
    title: string;
    badge: string;
    desc: string;
  }> = [
    {
      id: 'balanced',
      title: 'Balanced Tradition',
      badge: 'All-Round Equilibrium',
      desc: 'Stable turnstile renewals & harmonious atmosphere across all stands with standard ticket yield. Normal event distribution.',
    },
    {
      id: 'ultras',
      title: 'Ultras First',
      badge: '+1 Squad OVR',
      desc: '+1 Squad OVR & accelerated ultra-section growth through the divisions with full curva pyro, two-stick banners & club flags. Note: Lacks corporate executive revenue, triggering more budget events.',
    },
    {
      id: 'commercial',
      title: 'Executive Hospitality',
      badge: '+18% Matchday Cash',
      desc: '+18% Matchday & Hospitality Revenue boost every season. Note: Compresses the ultra section into a smaller pocket and triggers significantly more frequent supporter boycotts & protests.',
    },
    {
      id: 'family',
      title: 'Grassroots & Family',
      badge: '+10% Youth & +25% Fans',
      desc: '+10% Youth Academy Promotion Chance & +25% Fanbase Growth per season, with gradual ultra-section growth as affordable family stands expand first. Normal event distribution.',
    },
  ];

  const clubCreditLimit = getCreditLimit(state.club.tier || 1, state.club.country || 'GER');
  const clubFinancialHealth = evaluateClubFinancialHealth({
    budget: state.budget,
    creditLimit: clubCreditLimit,
    estRevenue: financials.estRevenue,
    net: financials.net,
    bankLoanPrincipal: state.bankLoan?.principal || 0,
    seasonsInDebt: state.seasonsInDebt || 0,
    reputation: state.reputation,
    isPublic: state.isPublic,
  });

  // Shared Treasury Card Builder
  const renderTreasuryCard = (compact = false, extraClassName = '') => (
    <div className={`editorial-card p-4 xl:p-5 flex flex-col justify-between ${extraClassName}`.trim()}>
      <div>
        <div className="flex items-center justify-between mb-1 gap-1.5">
          <span className="text-xs font-extrabold text-[#18191F]">Treasury</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="treasury-credit-rating"
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border tabular-nums ${
                clubFinancialHealth.badgeTone === 'emerald'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : clubFinancialHealth.badgeTone === 'sky'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : clubFinancialHealth.badgeTone === 'amber'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
              title={clubFinancialHealth.summary}
            >
              {clubFinancialHealth.rating}
            </span>
            <span
              data-testid="treasury-status-badge"
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                clubFinancialHealth.isStructuredEligible
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : state.budget < 0
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-[#F6F5F1] text-[#6B7280] border border-[#E6E3DC]'
              }`}
            >
              {state.isPublic || state.ipoDone ? 'Listed PLC' : clubFinancialHealth.isStructuredEligible ? 'Structured Debt' : state.budget < 0 ? 'In Debt' : 'Solvent'}
            </span>
          </div>
        </div>
        <div className="text-[11px] font-medium text-[#6B7280]">Available balance</div>
        <div
          className={`text-2xl font-black tracking-tight tabular-nums mt-0.5 ${
            state.budget < 0 ? 'text-rose-700' : 'text-[#18191F]'
          }`}
        >
          {formatMoney(state.budget)}
        </div>

        <div className="grid grid-cols-3 gap-1.5 mt-3">
          <div className="editorial-well p-2 lg:px-1.5 2xl:p-2.5 min-w-0 flex flex-col justify-between">
            <div className="text-[9px] xl:text-[10px] font-medium text-[#6B7280] leading-tight truncate">Revenue</div>
            <div
              className="text-[10px] 2xl:text-[11px] font-extrabold text-emerald-700 tabular-nums tracking-tight whitespace-nowrap truncate leading-tight mt-1"
              title={`+${formatMoney(Math.abs(financials.estRevenue))}`}
            >
              {`+${formatMoney(Math.abs(financials.estRevenue))}`}
            </div>
          </div>
          <div className="editorial-well p-2 lg:px-1.5 2xl:p-2.5 min-w-0 flex flex-col justify-between">
            <div className="text-[9px] xl:text-[10px] font-medium text-[#6B7280] leading-tight truncate">Expenses</div>
            <div
              className="text-[10px] 2xl:text-[11px] font-extrabold text-rose-700 tabular-nums tracking-tight whitespace-nowrap truncate leading-tight mt-1"
              title={`-${formatMoney(Math.abs(financials.wages))}`}
            >
              {`-${formatMoney(Math.abs(financials.wages))}`}
            </div>
          </div>
          <div className="editorial-well p-2 lg:px-1.5 2xl:p-2.5 min-w-0 flex flex-col justify-between">
            <div className="text-[9px] xl:text-[10px] font-medium text-[#6B7280] leading-tight truncate">Net</div>
            <div
              className={`text-[10px] 2xl:text-[11px] font-extrabold tabular-nums tracking-tight whitespace-nowrap truncate leading-tight mt-1 ${
                financials.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
              title={`${financials.net >= 0 ? '+' : ''}${formatMoney(financials.net)}`}
            >
              {`${financials.net >= 0 ? '+' : ''}${formatMoney(financials.net)}`}
            </div>
          </div>
        </div>
        {!compact && (
          <div className="editorial-well p-2.5 mt-3 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]" title="Operating overdraft insolvency ceiling">Overdraft limit</span>
              <span className="font-extrabold text-[#18191F] tabular-nums">
                {formatMoney(clubCreditLimit)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">Bank debt</span>
              <span className="font-extrabold text-[#18191F] tabular-nums">
                {state.bankLoan?.principal ? formatMoney(state.bankLoan.principal) : 'Debt-free'}
              </span>
            </div>
            <p className="text-[10px] text-[#6B7280] leading-snug pt-1 border-t border-[#E6E3DC]">
              {clubFinancialHealth.summary}
            </p>
          </div>
        )}
      </div>

      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-1'} gap-2 mt-3.5`}>
        <button
          type="button"
          onClick={onOpenLedger}
          className="w-full py-2 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
        >
          {compact ? 'Ledger' : 'Inspect Financial Ledger'}
        </button>
        {compact && (
          <button
            type="button"
            data-testid="overview-treasury-sponsors-btn"
            onClick={() => (onSelectTab ? onSelectTab('commercial') : onOpenNamingRights())}
            className="w-full py-2 px-3 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
          >
            Sponsors
          </button>
        )}
      </div>
    </div>
  );

  // =========================================================================
  // 1. OVERVIEW TAB (3-Column Dashboard + Inline Live Simulation — Flush Aligned)
  // =========================================================================
  if (activeTab === 'overview') {
    const leagueName = getLeagueInfo(state.club.tier || 1, state.club.country || 'GER', undefined, isModActive).name;
    const seasonYearSpan = `${state.year}–${String((state.year + 1) % 100).padStart(2, '0')}`;
    const coachInitials = state.currentCoach?.name
      ? state.currentCoach.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
      : 'HC';

    const dynastyPulse = buildDynastyPulseSummary({ state, tier: state.club.tier || 1 });
    const leagueWireItems = buildLeagueWorldPulse({ state, clubsDb });
    const activeWireIdx = leagueWireItems.length > 0 ? leagueWireIdx % leagueWireItems.length : 0;
    const activeLateEraEvent = state.activeLateEraEvent || null;
    const pulseBadgeClasses =
      dynastyPulse.stageTone === 'amber'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : dynastyPulse.stageTone === 'emerald'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : dynastyPulse.stageTone === 'sky'
        ? 'bg-sky-50 text-sky-700 border-sky-200'
        : dynastyPulse.stageTone === 'rose'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-[#F6F5F1] text-[#4B5563] border-[#E6E3DC]';

    return (
      <div className="space-y-3">
        {activeLateEraEvent && onResolveLateEraEvent && (
          <div
            data-testid="late-era-event-card"
            className="editorial-card p-3.5 sm:p-4 border-l-4 border-l-amber-500 bg-gradient-to-r from-amber-50/70 via-white to-white"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                    {activeLateEraEvent.badge}
                  </span>
                  <h3 className="text-sm font-black text-[#18191F] leading-tight">
                    {activeLateEraEvent.title}
                  </h3>
                </div>
                <p className="text-xs text-[#4B5563] mt-1 leading-snug max-w-4xl">
                  {activeLateEraEvent.summary}
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#6B7280] shrink-0">
                Board Decision
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-2.5">
              {activeLateEraEvent.choices.map((choice) => {
                const btnStyle =
                  choice.tone === 'emerald'
                    ? 'border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50/70'
                    : choice.tone === 'sky'
                    ? 'border-sky-200 hover:border-sky-500 hover:bg-sky-50/70'
                    : choice.tone === 'amber'
                    ? 'border-amber-200 hover:border-amber-500 hover:bg-amber-50/70'
                    : choice.tone === 'rose'
                    ? 'border-rose-200 hover:border-rose-500 hover:bg-rose-50/70'
                    : 'border-[#E6E3DC] hover:border-[#18191F] hover:bg-[#F6F5F1]';
                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`late-era-choice-${choice.id}`}
                    onClick={() => onResolveLateEraEvent(choice.id)}
                    className={`text-left p-2.5 rounded-xl bg-white border transition cursor-pointer flex flex-col justify-between gap-1 ${btnStyle}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#18191F] truncate">
                        {choice.label}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-[#4B5563]">
                      {choice.effectTag}
                    </div>
                    <div className="text-[10px] text-[#6B7280] leading-snug">
                      {choice.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" data-testid="overview-3col-grid">
        {/* ROW 1 · LEFT (Season Snapshot + Treasury — pairs 2-up on portrait tablet, aligns Row 1 bottom flush on desktop) */}
        <div
          className={`${showMobileGroup('overview_match') ? 'grid' : 'hidden'} order-4 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-1 grid-cols-1 md:grid-cols-2 lg:flex lg:flex-col gap-4 items-stretch h-full`}
          data-testid="overview-col-left-top"
        >
          {/* Season Snapshot */}
          <div className="editorial-card p-4 xl:p-5 relative flex flex-col justify-between h-full lg:h-auto" data-testid="season-snapshot-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <ClubLogo
                  club={
                    snapshotStats.isHistorical
                      ? {
                          id: snapshotStats.clubId ?? state.club.id,
                          name: snapshotStats.clubName,
                          color: snapshotStats.clubColor,
                          logo: snapshotStats.clubLogo,
                          fallbackLogo: snapshotStats.clubFallbackLogo,
                        }
                      : state.club
                  }
                  size={24}
                  isModActive={isModActive}
                  className="w-6 h-6 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[11px] xl:text-xs font-extrabold text-[#18191F] leading-tight truncate">
                      Season snapshot
                    </h3>
                    {snapshotStats.isHistorical && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-extrabold uppercase tracking-wide text-amber-800 shrink-0">
                        Archive
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-medium text-[#6B7280] truncate">
                    {snapshotStats.clubName}
                  </div>
                </div>
              </div>

              {/* Clickable Season Year Switcher */}
              <div className="relative shrink-0" ref={snapshotYearMenuRef}>
                <button
                  type="button"
                  data-testid="season-snapshot-year-btn"
                  aria-haspopup="listbox"
                  aria-expanded={snapshotYearMenuOpen}
                  title="Browse current and previous seasons"
                  onClick={() => setSnapshotYearMenuOpen((open) => !open)}
                  className={`inline-flex items-center gap-1 min-h-[28px] px-2.5 py-1 rounded-full border text-[10px] xl:text-[11px] font-extrabold tabular-nums transition cursor-pointer whitespace-nowrap ${
                    snapshotStats.isHistorical
                      ? 'bg-[#18191F] border-[#18191F] text-white hover:bg-[#2A2C35]'
                      : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] border-[#E6E3DC] hover:border-[#18191F]/40 text-[#18191F]'
                  }`}
                >
                  <span>{snapshotStats.yearSpan}</span>
                  <i
                    className={`fa-solid fa-chevron-down text-[9px] transition-transform ${
                      snapshotYearMenuOpen ? 'rotate-180' : ''
                    } ${snapshotStats.isHistorical ? 'text-white/80' : 'text-[#6B7280]'}`}
                  />
                </button>

                {snapshotYearMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Select season snapshot"
                    data-testid="season-snapshot-year-menu"
                    className="absolute right-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-[#E6E3DC] shadow-[0_18px_48px_rgba(24,25,31,0.16)] z-30 overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-[#E6E3DC] bg-[#F6F5F1] flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        Season History
                      </span>
                      <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums">
                        {Math.max(0, seasonSnapshotOptions.length - 1)} past
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto overscroll-contain p-1.5 space-y-1">
                      {seasonSnapshotOptions.map((opt) => {
                        const isSelected =
                          opt.historyIndex === selectedSnapshotHistoryIdx;
                        const statusLabel =
                          opt.status === 'C'
                            ? 'Champ'
                            : opt.status === 'P'
                            ? 'Prom'
                            : opt.status === 'R'
                            ? 'Rel'
                            : null;
                        return (
                          <button
                            key={opt.isCurrent ? 'current' : `hist-${opt.historyIndex}`}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            data-testid={
                              opt.isCurrent
                                ? 'season-snapshot-opt-current'
                                : `season-snapshot-opt-${opt.year}`
                            }
                            onClick={() => {
                              setSelectedSnapshotHistoryIdx(opt.historyIndex);
                              setSnapshotYearMenuOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-xl transition cursor-pointer flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#18191F] text-white'
                                : 'hover:bg-[#F6F5F1] text-[#18191F]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold tabular-nums">
                                  {opt.yearSpan}
                                </span>
                                {opt.isCurrent ? (
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                                      isSelected
                                        ? 'bg-emerald-500/25 text-emerald-200'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}
                                  >
                                    Live
                                  </span>
                                ) : statusLabel ? (
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                                      opt.status === 'R'
                                        ? isSelected
                                          ? 'bg-rose-500/25 text-rose-200'
                                          : 'bg-rose-50 text-rose-700'
                                        : isSelected
                                        ? 'bg-amber-400/25 text-amber-200'
                                        : 'bg-amber-50 text-amber-800'
                                    }`}
                                  >
                                    {statusLabel}
                                  </span>
                                ) : null}
                              </div>
                              <div
                                className={`text-[10px] truncate mt-0.5 ${
                                  isSelected ? 'text-white/75' : 'text-[#6B7280]'
                                }`}
                              >
                                {opt.clubName} · {opt.leagueName}
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              {opt.isCurrent ? (
                                <span
                                  className={`text-[10px] font-bold ${
                                    isSelected ? 'text-white/80' : 'text-[#6B7280]'
                                  }`}
                                >
                                  Current
                                </span>
                              ) : (
                                <>
                                  <div className="text-xs font-black">#{opt.pos}</div>
                                  <div
                                    className={`text-[10px] font-semibold ${
                                      isSelected ? 'text-white/75' : 'text-[#6B7280]'
                                    }`}
                                  >
                                    {opt.pts} pts
                                  </div>
                                </>
                              )}
                            </div>
                          </button>
                        );
                      })}
                      {seasonSnapshotOptions.length === 1 && (
                        <div className="px-2.5 py-2 text-[11px] text-[#6B7280] leading-snug">
                          Complete your first campaign to browse past seasons here.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-end justify-between gap-3 mt-3.5">
              <div className="shrink-0">
                <div className="text-[11px] font-medium text-[#6B7280]">Win rate</div>
                <div
                  className="text-3xl font-mono font-extrabold text-[#18191F] tabular-nums tracking-tight leading-none mt-1"
                  data-testid="season-snapshot-winrate"
                >
                  {snapshotStats.winRateExact.toFixed(1)}
                  <span className="text-base font-bold">%</span>
                </div>
              </div>
              <div className="text-right min-w-0 flex-1">
                <div className="text-[11px] font-medium text-[#6B7280]">Record</div>
                <div
                  className="text-lg font-mono font-extrabold text-[#18191F] tabular-nums tracking-tight leading-tight mt-0.5"
                  data-testid="season-snapshot-record"
                >
                  {snapshotStats.w}–{snapshotStats.d}–{snapshotStats.l}
                </div>
                <div
                  className="text-[10px] font-medium text-[#6B7280] truncate"
                  data-testid="season-snapshot-subtitle"
                  title={snapshotStats.subtitle}
                >
                  {snapshotStats.subtitle}
                </div>
              </div>
            </div>

            {snapshotStats.isHistorical && (
              <div
                className="mt-3 grid grid-cols-3 gap-1.5"
                data-testid="season-snapshot-archive-strip"
              >
                <div className="editorial-well px-2 py-1.5 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] truncate">
                    Goals
                  </div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {snapshotStats.gf ?? 0}–{snapshotStats.ga ?? 0}
                  </div>
                </div>
                <div className="editorial-well px-2 py-1.5 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] truncate">
                    Squad OVR
                  </div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {snapshotStats.ovr ?? '—'}
                  </div>
                </div>
                <div className="editorial-well px-2 py-1.5 min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] truncate">
                    Avg Att
                  </div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5 truncate">
                    {snapshotStats.att != null ? formatNum(snapshotStats.att) : '—'}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3.5 pt-3 border-t border-[#E6E3DC]">
              <div className="flex items-center justify-between text-[10px] font-semibold text-[#6B7280] mb-2">
                <span>
                  {snapshotStats.isHistorical ? 'Final five games' : 'Last five games'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">{snapshotStats.playedCount} played</span>
                  {snapshotStats.isHistorical && (
                    <button
                      type="button"
                      data-testid="season-snapshot-back-live"
                      onClick={() => setSelectedSnapshotHistoryIdx(null)}
                      className="text-[10px] font-extrabold text-[#18191F] underline underline-offset-2 hover:text-emerald-700 cursor-pointer"
                    >
                      Back to {seasonYearSpan}
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const res = snapshotStats.last5[idx];
                  return (
                    <span
                      key={idx}
                      className={`h-7 rounded-xl text-[10px] font-black flex items-center justify-center ${
                        res === 'W'
                          ? 'bg-emerald-600 text-white'
                          : res === 'D'
                          ? 'bg-[#EAE7E0] text-[#4B5563]'
                          : res === 'L'
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#F6F5F1] text-[#9CA3AF] border border-[#EAE7E0]'
                      }`}
                    >
                      {res || '—'}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Treasury */}
          {renderTreasuryCard(true, 'flex-1 h-full lg:h-auto')}
        </div>

        {/* ROW 2 · LEFT (Standings — stretches flush with Row 2 bottom edge) */}
        <div
          className={`${showMobileGroup('overview_match') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}
          data-testid="overview-col-left"
        >
          <div
            className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between"
            data-testid="live-standings-card"
            data-standings-year={standingsCardData.year}
            data-standings-tier={standingsCardData.tier}
            data-standings-country={standingsCardData.country}
            data-standings-historical={standingsCardData.isHistorical ? 'true' : 'false'}
            data-standings-visible-rows={standingsPreview.length}
            data-standings-total-rows={standingsCardData.rows.length}
          >
            <div>
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CompetitionLogo
                    kind="league"
                    country={standingsCardData.country}
                    tier={standingsCardData.tier}
                    isModActive={isModActive}
                    alt="Competition emblem"
                    className="w-6 h-6 object-contain shrink-0 drop-shadow-xs"
                    data-testid="live-standings-comp-logo"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-xs font-extrabold text-[#18191F] truncate">Standings</h3>
                      {standingsCardData.isHistorical && (
                        <span
                          data-testid="standings-archive-badge"
                          className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] leading-none font-extrabold uppercase tracking-wide text-amber-800 shrink-0"
                        >
                          {standingsCardData.yearSpan}
                        </span>
                      )}
                    </div>
                    <p
                      data-testid="live-standings-subtitle"
                      className="text-[10px] font-medium text-[#6B7280] tabular-nums truncate"
                    >
                      {standingsCardData.subtitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="live-standings-full-table-btn"
                  onClick={() =>
                    onOpenTable(
                      selectedSnapshotHistoryIdx !== null ? selectedSnapshotHistoryIdx : 'current'
                    )
                  }
                  className="px-2.5 py-1 rounded-full bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[10px] font-extrabold text-[#18191F] transition cursor-pointer shrink-0"
                >
                  Full table →
                </button>
              </div>

              <div className={isDenseStandingsView ? 'space-y-0.5' : 'space-y-1'}>
                <div className="flex items-center justify-between px-2.5 py-1 border-l-[3px] border-transparent text-[10px] font-bold uppercase text-[#6B7280]">
                  <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                    <span className="w-4 text-center shrink-0">#</span>
                    <span>Club</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums shrink-0">
                    <span className="w-8 text-right">GD</span>
                    <span className="w-8 text-right">PTS</span>
                  </div>
                </div>
                {standingsPreview.map((row, idx) => {
                  const zoneStatus = standingsZoneMap.get(row.pos - 1);
                  const zoneStyle = resolveOverviewStandingsRowZoneStyle({
                    status: zoneStatus,
                    isUser: row.isUser,
                    country: standingsCardData.country,
                  });
                  return (
                    <React.Fragment key={`${row.id}-${row.pos}`}>
                      {idx > 0 && row.pos > standingsPreview[idx - 1].pos + 1 && (
                        <div className="flex items-center gap-2 px-2.5 py-0.5 text-[10px] font-bold text-[#9CA3AF] select-none">
                          <span className="tracking-widest">···</span>
                          <div className="flex-1 border-t border-dashed border-[#E6E3DC]" />
                        </div>
                      )}
                      <div
                        data-testid={`standings-row-${row.pos}`}
                        data-zone={zoneStyle.zoneKey}
                        title={zoneStyle.title || undefined}
                        className={`flex items-center justify-between px-2.5 ${
                          isDenseStandingsView ? 'py-1 rounded-r-xl rounded-l-[4px]' : 'py-1.5 rounded-r-2xl rounded-l-[5px]'
                        } text-xs transition ${zoneStyle.rowClass}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                          <span
                            className={`w-4 text-center text-[11px] font-extrabold tabular-nums shrink-0 ${zoneStyle.rankClass}`}
                          >
                            {row.pos}
                          </span>
                          <ClubLogo
                            name={row.name}
                            id={row.id}
                            color={row.color}
                            logo={row.logo}
                            isModActive={isModActive}
                            size={18}
                            className="w-4 h-4 shrink-0"
                          />
                          <span className="truncate text-[11px] font-bold">{row.name}</span>
                          {!standingsCardData.isHistorical &&
                            row.relegationCrisisYears &&
                            row.relegationCrisisYears > 0 && (
                              <span
                                data-testid="standings-relegation-crisis-tag"
                                aria-label={`Post-relegation turmoil (${row.relegationCrisisYears} season${row.relegationCrisisYears === 1 ? '' : 's'} remaining)`}
                                title={`Post-relegation turmoil & financial pressure (${row.relegationCrisisYears} season${row.relegationCrisisYears === 1 ? '' : 's'} remaining)`}
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-50 border border-amber-200 text-amber-700 shrink-0"
                              >
                                <i className="fa-solid fa-triangle-exclamation text-[8px]" aria-hidden="true"></i>
                              </span>
                            )}
                          {!standingsCardData.isHistorical &&
                            dynastyPulse.activeSurge &&
                            (standingsCardData.country === dynastyPulse.activeSurge.country || !dynastyPulse.activeSurge.country) &&
                            standingsCardData.tier === dynastyPulse.activeSurge.tier &&
                            row.id === dynastyPulse.activeSurge.clubId &&
                            row.name.trim().toLowerCase() ===
                              dynastyPulse.activeSurge.clubName.trim().toLowerCase() && (
                              <span
                                data-testid="standings-rival-surge-tag"
                                aria-label={`Rival Surge: +${dynastyPulse.activeSurge.ovrBoost} OVR`}
                                title={`Rival Surge (${dynastyPulse.activeSurge.label}): +${dynastyPulse.activeSurge.ovrBoost} OVR squad boost for ${dynastyPulse.activeSurge.yearsRemaining} more season${dynastyPulse.activeSurge.yearsRemaining === 1 ? '' : 's'}`}
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-50 border border-rose-200 text-rose-600 shrink-0"
                              >
                                <i className="fa-solid fa-fire-flame-curved text-[9px]" aria-hidden="true"></i>
                              </span>
                            )}
                        </div>
                        <div className="flex items-center gap-3 tabular-nums text-[11px] shrink-0">
                          <span className={`w-8 text-right ${row.isUser ? 'text-zinc-300' : 'text-[#6B7280]'}`}>
                            {row.gd}
                          </span>
                          <span className="w-8 text-right font-black">{row.pts}</span>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
            {!standingsCardData.isHistorical &&
              dynastyPulse.activeSurge &&
              (standingsCardData.country === dynastyPulse.activeSurge.country || !dynastyPulse.activeSurge.country) &&
              standingsCardData.tier === dynastyPulse.activeSurge.tier && (
                <div
                  data-testid="standings-rival-surge-banner"
                  className="mt-2 px-2.5 py-1.5 rounded-xl bg-rose-50/90 border border-rose-200/80 flex items-center gap-1.5 text-[10px] text-rose-900 leading-snug"
                >
                  <i className="fa-solid fa-fire-flame-curved text-rose-600 shrink-0" aria-hidden="true"></i>
                  <span className="min-w-0 truncate">
                    <span className="font-bold">Rival Surge:</span>{' '}
                    {dynastyPulse.activeSurge.clubName}{' '}
                    <span className="font-extrabold tabular-nums">+{dynastyPulse.activeSurge.ovrBoost} OVR</span>
                    <span className="text-rose-700/80">
                      {' '}· {dynastyPulse.activeSurge.yearsRemaining} {dynastyPulse.activeSurge.yearsRemaining === 1 ? 'season' : 'seasons'}
                    </span>
                  </span>
                </div>
              )}
            {standingsZoneLegend.length > 0 && (
              <div
                data-testid="standings-zone-legend"
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 mt-2 border-t border-[#EFECE4] text-[10px] font-semibold text-[#6B7280]"
              >
                {standingsZoneLegend.map((item) => (
                  <span key={item.key} className="inline-flex items-center gap-1 shrink-0">
                    <span className={`w-2 h-2 rounded-[2px] shrink-0 ${item.dotClass}`} />
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ROW 1 · CENTER (3D Stadium Matchday Hero — aligns Row 1 top & bottom flush) */}
        <div
          className="order-1 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-1 relative flex flex-col gap-2 h-full"
          data-testid="center-match-card"
        >
            {(() => {
              const liveUserIdx = liveStandings.findIndex((r) => r.isUser);
              const liveUserRow = liveUserIdx >= 0 ? liveStandings[liveUserIdx] : undefined;
              const liveUserRank = liveUserIdx >= 0 ? liveUserIdx + 1 : undefined;
              const userRec =
                playedMatchdays > 0 || Boolean(state.pendingSeasonFinishData)
                  ? liveUserRow
                    ? `${liveUserRow.w}–${liveUserRow.d}–${liveUserRow.l}`
                    : `${snapshotStats.w}–${snapshotStats.d}–${snapshotStats.l}`
                  : '0–0–0';
              const oppIdx = liveStandings.findIndex((r) => r.id === previewOpponent.id);
              const oppRow = oppIdx >= 0 ? liveStandings[oppIdx] : undefined;
              const liveOppRank = oppIdx >= 0 ? oppIdx + 1 : undefined;
              const oppRec =
                playedMatchdays > 0 && oppRow ? `${oppRow.w}–${oppRow.d}–${oppRow.l}` : '0–0–0';

              const isMidSimOrMidSeason =
                inlineSim.active || (playedMatchdays > 0 && playedMatchdays < totalMds);
              const isClosedDoorsBan = state.activeRareStadiumEvent?.type === 'stadium_ban';
              const realizedScheduleAvg =
                isClosedDoorsBan
                  ? 0
                  : activeSchedule.length > 0 && activeSchedule.every((m) => typeof m.attendance === 'number' && m.attendance > 0)
                  ? Math.round(
                      activeSchedule.reduce((sum, m) => sum + (m.attendance || avgAtt), 0) /
                        activeSchedule.length
                    )
                  : avgAtt;
              const displayedAttendance = isClosedDoorsBan
                ? 0
                : isMidSimOrMidSeason && currentOutcome?.attendance
                ? currentOutcome.attendance
                : playedMatchdays >= totalMds && !inlineSim.active
                ? realizedScheduleAvg
                : avgAtt;

              const isArchRivalFixture = Boolean(
                currentOutcome && isFixtureAgainstRival(currentOutcome, state.currentRival)
              );
              const liveDerbyBanner =
                inlineSim.active && isArchRivalFixture
                  ? (() => {
                      const fanCulture = getCountryFanCulture(state.club.country);
                      const pauseDurationMs = getLiveSimStepDurationMs({
                        isDerby: true,
                        isFastMode: inlineSim.isFastMode,
                      });
                      const story = computeRivalryStory(
                        state.currentRival,
                        state.club.name,
                        state.club.country,
                        state.year
                      );
                      return {
                        derbyName: currentOutcome?.derbyName || story.derbyName,
                        rivalryTitle: story.rivalryTitle,
                        streakText: story.streakText,
                        attendanceBoostPct: currentOutcome?.derbyAttendanceBoostPct,
                        isPyroCulture: fanCulture.allowsPyroVisuals,
                        pauseDurationMs,
                        isArchRival: true,
                      };
                    })()
                  : null;

              const preMatchPreview = computePreMatchPreview({
                club: state.club,
                opponent: previewOpponent,
                currentRival: state.currentRival,
                year: state.year,
                standings: liveStandings,
                schedule: activeSchedule,
                playedMatchdays,
                totalMatchdays: totalMds,
                currentOutcome,
              });
              const liveMomentum = inlineSim.active
                ? computeMatchMomentum({
                    outcome: currentOutcome,
                    subTick: inlineSim.subTick,
                    userOvr: state.club.ovr ?? state.club.baseOvr,
                    opponentOvr: previewOpponent?.ovr ?? previewOpponent?.baseOvr,
                    isDerby: preMatchPreview.isDerby || isArchRivalFixture,
                    tactic: state.tactic,
                  })
                : null;
              const stakesDotClass =
                preMatchPreview.stakesTone === 'derby'
                  ? 'bg-amber-500'
                  : preMatchPreview.stakesTone === 'title'
                  ? 'bg-emerald-600'
                  : preMatchPreview.stakesTone === 'promotion'
                  ? 'bg-sky-600'
                  : preMatchPreview.stakesTone === 'relegation'
                  ? 'bg-rose-600'
                  : preMatchPreview.stakesTone === 'opener' || preMatchPreview.stakesTone === 'finale'
                  ? 'bg-[#18191F]'
                  : 'bg-[#9CA3AF]';
              const stakesTextClass =
                preMatchPreview.stakesTone === 'derby'
                  ? 'text-amber-800'
                  : preMatchPreview.stakesTone === 'title'
                  ? 'text-emerald-800'
                  : preMatchPreview.stakesTone === 'promotion'
                  ? 'text-sky-800'
                  : preMatchPreview.stakesTone === 'relegation'
                  ? 'text-rose-700'
                  : 'text-[#18191F]';

              return (
                <>
                  <div className="relative flex-1 min-h-0 flex flex-col">
                    <StadiumBowl3D
                      club={state.club}
                      namingRights={state.stadiumNamingRights}
                      pitchDesignId={state.pitchDesign}
                      stadiumStyle={state.stadiumStyle}
                      stadiumBlueprintId={state.stadiumBlueprintId}
                      roofType={state.stadiumRoofType}
                      roofMaterial={state.stadiumRoofMaterial}
                      floodlightType={state.stadiumFloodlightType}
                      scoreboardType={state.stadiumScoreboardType}
                      stadiumColor={state.stadiumColor}
                      stadiumSecondaryColor={state.stadiumSecondaryColor}
                      stadiumSeatPattern={state.stadiumSeatPattern}
                      ultrasStandingSection={state.ultrasStandingSection}
                      stadiumSectionSeating={state.stadiumSectionSeating}
                      awaySectionAllocationPct={state.awaySectionAllocationPct}
                      ultrasSectionAllocationPct={state.ultrasSectionAllocationPct}
                      stadiumPolicy={state.stadiumPolicy || 'balanced'}
                      fanCultureInvestment={normalizeFanCultureInvestment(state.fanCultureInvestment)}
                      vipHospitalityActive={Boolean(state.vipHospitality || state.stadiumPolicy === 'commercial')}
                      activeRareStadiumEvent={state.activeRareStadiumEvent}
                      stadiumCondition={state.stadiumCondition}
                      attendance={displayedAttendance}
                      capacity={maxAtt}
                      isLive={inlineSim.active}
                      currentOutcome={currentOutcome}
                      currentMatchday={playedMatchdays}
                      totalMatchdays={totalMds}
                      subTick={inlineSim.subTick}
                      opponentName={previewOpponent.name}
                      opponentColor={previewOpponent.color}
                      opponentClub={previewOpponent}
                      userOvr={state.club.ovr ?? state.club.baseOvr}
                      userRank={liveUserRank}
                      oppRank={liveOppRank}
                      leagueTeamCount={liveStandings.length || 18}
                      userGoals={currentOutcome?.userGoals ?? 0}
                      oppGoals={currentOutcome?.oppGoals ?? 0}
                      userRecord={userRec}
                      oppRecord={oppRec}
                      tacticLabel={state.tactic || 'Total Football'}
                      tacticalTempo={state.tacticalTempo}
                      tacticalPressing={state.tacticalPressing}
                      supercupEligibility={supercupEligibility}
                      seasonPhase={state.seasonPhase}
                      hasPendingSeasonWrapup={Boolean(state.pendingSeasonFinishData)}
                      isFinalizingSim={Boolean(isSimulating && !inlineSim.active)}
                      isFastMode={inlineSim.isFastMode}
                      onSimulateSeason={onSimulateSeason}
                      onOpenSupercup={onOpenSupercup}
                      onToggleSimSpeed={onToggleSimSpeed}
                      onSkipInlineSim={onSkipInlineSim}
                      isModActive={isModActive}
                      activeSponsorName={effectiveSponsorName}
                      cameraAngle={cameraAngle}
                      onCameraChange={onCameraChange}
                      derbyBanner={liveDerbyBanner}
                      trophiesWon={totalTrophiesCount}
                      containerClassName="rounded-[26px] border border-[#4A6587]/80 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.22)] h-[340px] sm:h-[430px] lg:h-full lg:min-h-[420px]"
                    />
                    {/* Live Matchday Progress Track (Overlay docked flush along inner bottom edge of the 3D bowl) */}
                    {(inlineSim.active || playedMatchdays > 0) && (
                      <div
                        data-testid="live-matchday-progress"
                        className="pointer-events-none absolute bottom-1.5 inset-x-5 h-1 rounded-full bg-black/25 backdrop-blur-[2px] overflow-hidden z-20"
                      >
                        <div
                          className={`h-full transition-all duration-200 ${
                            liveDerbyBanner
                              ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                              : 'bg-white/90'
                          }`}
                          style={{ width: `${Math.max(5, progressPct)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Compact Pre-Match Stakes Strip OR Live In-Match Momentum Bar */}
                  {liveMomentum ? (
                    <div
                      data-testid="live-momentum-bar"
                      className={`shrink-0 rounded-2xl border px-3 py-2 flex items-center justify-between gap-2.5 min-h-[42px] transition-colors ${
                        preMatchPreview.isDerby || isArchRivalFixture
                          ? 'bg-amber-50/90 border-amber-300'
                          : 'bg-white border-[#E6E3DC]'
                      } shadow-[0_1px_3px_rgba(24,25,31,0.04)]`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            liveMomentum.isHotSpell ? 'animate-pulse ' : ''
                          }${
                            liveMomentum.balance <= -18
                              ? 'bg-rose-500'
                              : Math.abs(liveMomentum.balance) < 18
                              ? 'bg-[#6B7280]'
                              : preMatchPreview.isDerby || isArchRivalFixture
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                          }`}
                        />
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] shrink-0">
                            Momentum
                          </span>
                          <span className="text-xs font-extrabold text-[#18191F] truncate">
                            {liveMomentum.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline text-[11px] font-bold text-[#18191F] tabular-nums">
                          {liveMomentum.homePct}%
                        </span>
                        <div
                          className="w-24 sm:w-40 h-2 rounded-full bg-[#EFECE4] overflow-hidden flex"
                          role="meter"
                          aria-label="Live match momentum"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={liveMomentum.homePct}
                        >
                          <div
                            className={`h-full transition-all duration-300 ease-out ${
                              preMatchPreview.isDerby || isArchRivalFixture
                                ? 'bg-amber-500'
                                : liveMomentum.balance >= 18
                                ? 'bg-[#18191F]'
                                : 'bg-[#52525B]'
                            }`}
                            style={{ width: `${liveMomentum.homePct}%` }}
                          />
                          <div
                            className={`h-full transition-all duration-300 ease-out ${
                              liveMomentum.balance <= -28
                                ? 'bg-rose-500'
                                : 'bg-[#D6D3CD]'
                            }`}
                            style={{ width: `${liveMomentum.awayPct}%` }}
                          />
                        </div>
                        <span className="hidden sm:inline text-[11px] font-semibold text-[#6B7280] tabular-nums">
                          {liveMomentum.awayPct}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      data-testid="prematch-stakes-card"
                      className={`shrink-0 rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 min-h-[42px] transition-colors ${
                        preMatchPreview.isDerby
                          ? 'bg-amber-50/90 border-amber-300'
                          : 'bg-white border-[#E6E3DC]'
                      } shadow-[0_1px_3px_rgba(24,25,31,0.04)]`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${stakesDotClass}`} />
                        <span className={`text-[11px] font-extrabold uppercase tracking-wide truncate ${stakesTextClass}`}>
                          {preMatchPreview.stakesLabel}
                        </span>
                        {preMatchPreview.rankGapText && (
                          <span className="text-[11px] font-bold text-[#4B5563] tabular-nums shrink-0">
                            {preMatchPreview.rankGapText}
                          </span>
                        )}
                        {preMatchPreview.pointsGapText && (
                          <span className="hidden md:inline text-[11px] font-medium text-[#6B7280] tabular-nums shrink-0">
                            · {preMatchPreview.pointsGapText}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {preMatchPreview.streakText && preMatchPreview.isDerby ? (
                          <span className="hidden sm:inline text-[11px] font-semibold text-amber-800 truncate max-w-[140px]">
                            {preMatchPreview.streakText}
                          </span>
                        ) : null}
                        {preMatchPreview.userForm.length > 0 ? (
                          <div
                            className="flex items-center gap-1"
                            aria-label="Recent league form"
                            data-testid="prematch-form-dots"
                          >
                            {preMatchPreview.userForm.map((res, idx) => (
                              <span
                                key={`${res}-${idx}`}
                                title={res === 'W' ? 'Win' : res === 'D' ? 'Draw' : 'Loss'}
                                className={`w-4 h-4 rounded-[5px] text-[9px] font-black flex items-center justify-center leading-none ${
                                  res === 'W'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : res === 'D'
                                    ? 'bg-[#EFECE4] text-[#4B5563]'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {res}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                            MD {preMatchPreview.matchdayNumber}/{preMatchPreview.totalMatchdays}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Ambient Pre-Simulate Fan Strategy Cue */}
                  {!inlineSim.active && (() => {
                    const fanOutlook = getFanStrategySeasonOutlook({
                      stadiumPolicy: state.stadiumPolicy,
                      country: state.club.country,
                      hasRivalDerby: Boolean(state.currentRival),
                    });
                    const riskColor =
                      fanOutlook.riskLevel === 'elevated'
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : fanOutlook.riskLevel === 'moderate'
                        ? 'text-amber-800 bg-amber-50 border-amber-200'
                        : 'text-emerald-700 bg-emerald-50 border-emerald-200';
                    const dotColor =
                      fanOutlook.riskLevel === 'elevated'
                        ? 'bg-rose-500'
                        : fanOutlook.riskLevel === 'moderate'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                    return (
                      <button
                        type="button"
                        data-testid="fan-strategy-outlook-cue"
                        title={`${fanOutlook.summary} Click to adjust in Venue.`}
                        onClick={() => onSelectTab?.('infrastructure')}
                        className="w-full shrink-0 rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] hover:bg-white hover:border-[#18191F]/25 px-3 py-1.5 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                          <span className="text-[11px] font-bold text-[#18191F] truncate">
                            {fanOutlook.strategyLabel}
                          </span>
                          <span className="hidden sm:inline text-[11px] text-[#6B7280] truncate">
                            · {fanOutlook.attendanceCue}
                          </span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums shrink-0 whitespace-nowrap ${riskColor}`}>
                          {fanOutlook.riskLabel}
                        </span>
                      </button>
                    );
                  })()}
                </>
              );
            })()}
        </div>

        {renderMobileSubTabBar('order-2')}

        {/* ROW 2 · CENTER (Season & Club History Archive — stretches flush to exact Row 2 bottom edge) */}
        <div
          className={`${showMobileGroup('overview_history') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-2 lg:flex flex-col h-full`}
          data-testid="overview-col-center"
        >
          <ChunkErrorBoundary label="SeasonHistoryTable" fallback={null}>
            <React.Suspense
              fallback={
                <div className="editorial-card p-5 h-full min-h-[200px] flex items-center justify-center">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                    Loading season archive…
                  </span>
                </div>
              }
            >
              <SeasonHistoryTable
                state={state}
                lang={lang}
                clubsDb={clubsDb}
                isModActive={isModActive}
                onOpenWorldCupHistory={onOpenWorldCupHistory}
                onOpenDossier={onOpenClubProfile}
                onOpenTrophyCabinet={onOpenTrophyCabinet}
                onOpenTable={() => onOpenTable('current')}
              />
            </React.Suspense>
          </ChunkErrorBoundary>
        </div>

        {/* ROW 1 · RIGHT (Tactical Outcome — stretches flush with Row 1 Stadium & Treasury) */}
        <div
          className={`${showMobileGroup('overview_tactics') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}
          data-testid="overview-col-right-top"
        >
          <ShotEfficiencyCard
            tactic={state.tactic}
            subTick={inlineSim.subTick}
            schedule={activeSchedule}
            upToIdx={Math.max(-1, playedMatchdays - 1)}
            clubOvr={state.club.ovr ?? state.club.baseOvr ?? 70}
            divisionAvgOvr={divisionAvgOvr}
            playedMatchdays={playedMatchdays}
            clubColor={state.club.color}
            opponentName={previewOpponent?.name}
            opponentOvr={previewOpponent?.baseOvr}
            isHome={currentOutcome ? currentOutcome.isHome : (activeSchedule[playedMatchdays]?.isHome ?? true)}
            isLive={inlineSim.active}
            liveGoalDiff={
              inlineSim.active && currentOutcome
                ? (currentOutcome.userGoals ?? 0) - (currentOutcome.oppGoals ?? 0)
                : 0
            }
            onChangeTactic={onOpenPhilosophy}
          />
        </div>

        {/* ROW 2 · RIGHT (Club Health + Tactics & Squad — pairs 2-up on portrait tablet, aligns Row 2 bottom flush on desktop) */}
        <div
          className={`${showMobileGroup('overview_tactics') ? 'grid' : 'hidden'} order-4 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-2 grid-cols-1 md:grid-cols-2 lg:flex lg:flex-col gap-4 items-stretch h-full`}
          data-testid="overview-col-right"
        >
          {/* Club Health */}
          <div className="editorial-card p-4 xl:p-5 flex flex-col justify-between h-full lg:h-auto" data-testid="club-health-card">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <ClubLogo
                    club={state.club}
                    size={20}
                    isModActive={isModActive}
                    className="w-5 h-5 shrink-0"
                  />
                  <h3 className="text-xs font-extrabold text-[#18191F] truncate">Club Health</h3>
                </div>
                <button
                  type="button"
                  onClick={onOpenClubImpact}
                  className="text-[10px] font-semibold text-[#6B7280] hover:text-[#18191F] tabular-nums cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span className="hidden xl:inline">{totalTrophiesCount} trophies · </span>
                  {formatNum(state.club.fanBase || 0)} reach
                </button>
              </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenOvrModal}
                className="editorial-well p-3 text-left hover:border-[#18191F] transition cursor-pointer"
              >
                <div className="text-[10px] font-semibold text-[#6B7280]">OVR</div>
                <div className="text-xl font-black text-[#18191F] tabular-nums leading-tight mt-0.5">
                  {state.club.baseOvr}
                </div>
                {(() => {
                  const rareMod = getRareStadiumEventOvrModifier(state);
                  if (rareMod < 0) {
                    return (
                      <div className="text-[10px] font-bold text-rose-600 mt-0.5 truncate">
                        Ultras +1 blocked
                      </div>
                    );
                  }
                  if (rareMod > 0) {
                    return (
                      <div className="text-[10px] font-bold text-amber-700 mt-0.5 truncate">
                        +{rareMod} Matchday (Legend)
                      </div>
                    );
                  }
                  return <div className="text-[10px] font-medium text-[#6B7280] mt-0.5">Out of 100</div>;
                })()}
              </button>
              <button
                type="button"
                onClick={onOpenClubImpact}
                className="editorial-well p-3 text-left hover:border-[#18191F] transition cursor-pointer"
              >
                <div className="text-[10px] font-semibold text-[#6B7280]">Impact</div>
                <div className="text-xl font-black text-[#18191F] tabular-nums leading-tight mt-0.5">
                  {state.clubImpactScore ?? 50}
                </div>
                <div className="text-[10px] font-medium text-[#6B7280] mt-0.5">
                  {shields} {shields === 1 ? 'shield' : 'shields'}
                </div>
              </button>
              <button
                type="button"
                onClick={onOpenJobMarket}
                className="editorial-well p-3 text-left hover:border-[#18191F] transition cursor-pointer"
              >
                <div className="text-[10px] font-semibold text-[#6B7280]">Director Rep</div>
                <div className="text-xl font-black text-[#18191F] tabular-nums leading-tight mt-0.5">
                  {state.reputation ?? 50}
                </div>
                <div className="text-[10px] font-medium text-[#6B7280] mt-0.5">Executive / 100</div>
              </button>
              <button
                type="button"
                onClick={onOpenMediaHeat}
                className="editorial-well p-3 text-left hover:border-[#18191F] transition cursor-pointer"
              >
                <div className="text-[10px] font-semibold text-[#6B7280]">Media Heat</div>
                <div
                  className={`text-xl font-black tabular-nums leading-tight mt-0.5 ${
                    (state.mediaPressure ?? 15) >= 65
                      ? 'text-rose-700'
                      : (state.mediaPressure ?? 15) >= 40
                      ? 'text-amber-700'
                      : 'text-[#18191F]'
                  }`}
                >
                  {state.mediaPressure ?? 15}
                </div>
                <div className="text-[10px] font-medium text-[#6B7280] mt-0.5">
                  {(state.mediaPressure ?? 15) >= 65 ? 'Hot · High' : (state.mediaPressure ?? 15) >= 40 ? 'Warm · Watch' : 'Calm · Low'}
                </div>
              </button>
            </div>
            </div>

            <div className="mt-3.5 pt-2.5 border-t border-[#E6E3DC]">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                <span className="text-[#6B7280]">Board confidence</span>
                <span className="text-[#18191F] tabular-nums">
                  {Math.min(100, Math.max(10, state.clubImpactScore ?? 50))}/100
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#EAE7E0] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (state.clubImpactScore ?? 50) >= 60
                      ? 'bg-emerald-600'
                      : (state.clubImpactScore ?? 50) >= 35
                      ? 'bg-amber-500'
                      : 'bg-rose-600'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(8, state.clubImpactScore ?? 50))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Tactics & Squad (Fills bottom of Right column so bottom buttons align flush with Left & Center) */}
          <div
            className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full lg:h-auto"
            data-testid="tactics-squad-card"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold text-[#18191F]">Tactics &amp; Squad</h3>
                <button
                  type="button"
                  onClick={onOpenManagerSkills}
                  className="text-[11px] font-extrabold text-[#18191F] hover:underline cursor-pointer tabular-nums"
                >
                  {state.skillPoints || 0} DP →
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  state.currentCoach ? onOpenCoachDossier(state.currentCoach) : onOpenCoachMarket()
                }
                className="w-full editorial-well p-3 flex items-center justify-between gap-2.5 hover:border-[#18191F] transition cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full text-white text-[11px] font-black flex items-center justify-center shrink-0 ${
                      state.currentCoach ? 'bg-emerald-600' : 'bg-amber-600'
                    }`}
                  >
                    {coachInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#18191F] truncate">
                      {state.currentCoach ? state.currentCoach.name : 'Head Coach Vacant'}
                    </div>
                    <div
                      className={`text-[10px] font-medium truncate ${
                        state.currentCoach ? 'text-[#6B7280]' : 'text-amber-700 font-semibold'
                      }`}
                    >
                      {state.currentCoach
                        ? `${state.currentCoach.style} · Yr ${state.seasonCount || (state.history?.length || 0) + 1}`
                        : 'Interim Caretaker (-4 OVR) · Hire →'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-black text-[#18191F] tabular-nums">
                    {snapshotStats.winRate}%
                  </div>
                  <div className="text-[10px] font-medium text-[#6B7280]">Win %</div>
                </div>
              </button>

              <div className="grid grid-cols-2 gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={onOpenSquadRegistration || onOpenTransfers}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280] font-medium">Squad Size</div>
                  <div className="text-xs font-black text-[#18191F] tabular-nums mt-0.5">
                    {state.club.squadSize ?? 24} / 50
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenYouthModal}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280] font-medium">Youth Team Size</div>
                  <div className="text-xs font-black text-[#18191F] tabular-nums mt-0.5">
                    {(state.youthPipeline || []).length} / {youthCap}
                  </div>
                </button>
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280] font-medium">Active tactic</div>
                  <div className="text-xs font-extrabold text-[#18191F] truncate mt-0.5">
                    {state.tactic || 'Total Football'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenPhilosophy}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280] font-medium">System</div>
                  <div className="text-xs font-extrabold text-[#18191F] truncate mt-0.5">
                    Change tactic →
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-[#E6E3DC]">
              <button
                type="button"
                onClick={onOpenCoachStaff || onOpenCoachMarket}
                className="w-full py-2 px-3 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
              >
                Coach Overview
              </button>
              <button
                type="button"
                onClick={onOpenTransfers}
                className="w-full py-2 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
              >
                Transfers
              </button>
            </div>
          </div>
        </div>
      </div>

      {dynastyPulse.showPulse && (
        <div
          data-testid="dynasty-pulse-strip"
          className="editorial-card px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${pulseBadgeClasses}`}>
                {dynastyPulse.stageLabel}
              </span>
              {dynastyPulse.consecutiveTitles >= 1 && (
                <span className="text-[11px] font-extrabold text-[#18191F] tabular-nums whitespace-nowrap">
                  {dynastyPulse.consecutiveTitles}× Streak
                </span>
              )}
              {dynastyPulse.activeSurge && (
                <span
                  data-testid="dynasty-rival-surge-badge"
                  className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"
                >
                  Threat: {dynastyPulse.activeSurge.clubName} +{dynastyPulse.activeSurge.ovrBoost} OVR ({dynastyPulse.activeSurge.yearsRemaining}y)
                </span>
              )}
              {dynastyPulse.dynastyWageInflationPct > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap tabular-nums">
                  Wage Inflation +{dynastyPulse.dynastyWageInflationPct}%
                </span>
              )}
              <span className="text-[11px] text-[#6B7280] truncate hidden xl:inline">
                {dynastyPulse.headlineNote}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-[#6B7280] whitespace-nowrap">
                  Arena
                </span>
                <div className="w-16 h-1.5 rounded-full bg-[#EAE7E0] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      dynastyPulse.stadiumCondition >= 80
                        ? 'bg-emerald-500'
                        : dynastyPulse.stadiumCondition >= 65
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${dynastyPulse.stadiumCondition}%` }}
                  />
                </div>
                <span
                  data-testid="dynasty-arena-condition"
                  className="text-[11px] font-extrabold text-[#18191F] tabular-nums whitespace-nowrap"
                >
                  {dynastyPulse.stadiumCondition}%
                </span>
              </div>
              {dynastyPulse.needsRefurb && (
                <button
                  type="button"
                  data-testid="dynasty-open-venue-btn"
                  onClick={() => {
                    onSelectTab('infrastructure');
                    window.scrollTo(0, 0);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#18191F] hover:bg-[#2A2C35] text-white text-[10px] font-bold transition cursor-pointer whitespace-nowrap"
                >
                  Refurbish in Venue →
                </button>
              )}
              <button
                type="button"
                data-testid="dynasty-details-toggle"
                onClick={() => setDynastyDetailsOpen((prev) => !prev)}
                className="px-2.5 py-1 rounded-full bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-[10px] font-bold transition cursor-pointer whitespace-nowrap"
              >
                {dynastyDetailsOpen ? 'Hide details' : 'Details'}
              </button>
            </div>
          </div>

          {dynastyDetailsOpen && (
            <div
              data-testid="dynasty-details-panel"
              className="mt-3 pt-3 border-t border-[#EFECE4] space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <div className="editorial-well p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#18191F]">Dynasty Wage Inflation</span>
                    <span className="font-extrabold text-amber-800 tabular-nums">
                      +{dynastyPulse.dynastyWageInflationPct}%
                    </span>
                  </div>
                  <p className="text-[10px] text-[#6B7280] leading-snug">
                    Active only in Tier 1: +2.5% per consecutive title after the 1st (cap +15%), plus +2% per OVR at 92–94+ when defending the title.
                  </p>
                  {((financials as any).dynastyWageInflationK || 0) > 0 && (
                    <div className="text-[10px] font-bold text-amber-800 tabular-nums">
                      Current season cost: -{formatMoney((financials as any).dynastyWageInflationK)}
                    </div>
                  )}
                </div>

                <div className="editorial-well p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#18191F]">Arena Wear &amp; Upkeep</span>
                    <span className="font-extrabold text-[#18191F] tabular-nums">
                      {dynastyPulse.stadiumCondition}%
                    </span>
                  </div>
                  <p className="text-[10px] text-[#6B7280] leading-snug">
                    Wear begins after 4 years without refurbishment or expansion. Below 85% raises upkeep (up to +60%); below 70% trims demand (up to -35%). Below 30%: sections physically close with tarps and visible seat decay. Refurbish in the Venue tab or expand to reset to 100%.
                  </p>
                  <div className="text-[10px] font-bold text-[#4B5563] tabular-nums">
                    {dynastyPulse.upkeepSurchargePct > 0 || dynastyPulse.attendanceDragPct > 0
                      ? `Now: +${dynastyPulse.upkeepSurchargePct}% upkeep${dynastyPulse.attendanceDragPct > 0 ? ` · -${dynastyPulse.attendanceDragPct}% demand` : ''}`
                      : 'Now: No aging penalty active'}
                  </div>
                </div>

                <div className="editorial-well p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#18191F]">Rival Surge</span>
                    <span className="font-extrabold text-rose-700 tabular-nums">
                      {dynastyPulse.activeSurge ? `+${dynastyPulse.activeSurge.ovrBoost} OVR` : 'Inactive'}
                    </span>
                  </div>
                  {dynastyPulse.activeSurge ? (
                    <>
                      <p className="text-[10px] text-[#6B7280] leading-snug">
                        <span className="font-bold text-[#18191F]">{dynastyPulse.activeSurge.clubName}</span> · {dynastyPulse.activeSurge.label}. Started {dynastyPulse.activeSurge.startedYear}; expires in {dynastyPulse.activeSurge.yearsRemaining} season{dynastyPulse.activeSurge.yearsRemaining === 1 ? '' : 's'}.
                      </p>
                      <div className="text-[10px] font-bold text-rose-700">
                        Boost reverses when the surge ends.
                      </div>
                    </>
                  ) : (
                    <p className="text-[10px] text-[#6B7280] leading-snug">
                      After 2+ straight Tier 1 titles, a same-league rival can launch a temporary 3-season investment surge (+2 to +4 OVR).
                    </p>
                  )}
                </div>
              </div>

              {Array.isArray(state.lateEraEventHistory) && state.lateEraEventHistory.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                    Recent Board Decisions
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {state.lateEraEventHistory.slice(-4).reverse().map((entry, idx) => (
                      <div
                        key={`${entry.year}-${entry.type}-${idx}`}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E6E3DC] flex items-start justify-between gap-2 text-[10px]"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#18191F] truncate">
                            {entry.year} · {entry.choiceLabel}
                          </div>
                          <div className="text-[#6B7280] leading-snug">{entry.summary}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <LeagueWireStrip
        items={leagueWireItems}
        activeIdx={activeWireIdx}
        onChangeIdx={setLeagueWireIdx}
      />
      </div>
    );
  }

  // =========================================================================
  // 2. COMMERCIAL TAB (3-Column Flush Aligned: Treasury/Loans | 3D HQ + Sponsors | Marketing/IPO)
  // =========================================================================
  if (activeTab === 'commercial') {
    const pitchLeft = Math.max(0, 3 - (state.sponsorsPitchedThisSeason || 0));
    const acadLvl = Math.max(1, Math.min(5, state.club.academyLevel || 1));
    const medLvl = Math.max(1, Math.min(5, state.club.medicalLevel || 1));
    const commercialLevel = computeCommercialLevelFromFacilities(acadLvl, medLvl);
    const sponsorOffers = calculateSponsorDealOffers(state);
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" data-testid="commercial-3col-grid">
        {renderMobileSubTabBar('order-first')}
        {/* ROW 1 · LEFT (Treasury) */}
        <div className={`${showMobileGroup('commercial_treasury') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
          {renderTreasuryCard(false, 'flex-1 h-full')}
        </div>

        {/* ROW 2 · LEFT (Loans — aligns top & bottom flush with Row 2) */}
        <div className={`${showMobileGroup('commercial_capital') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
          <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#18191F]">Loans</h3>
                <span className="text-[10px] font-semibold text-[#6B7280]">{clubFinancialHealth.rating} · {clubFinancialHealth.loanSpreadLabel}</span>
              </div>
              <div className="text-[11px] text-[#6B7280] mt-2">
                {state.bankLoan ? 'Remaining Principal' : 'Max bank loan'}
              </div>
              <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                {state.bankLoan
                  ? formatMoney(state.bankLoan.principal)
                  : `+${formatMoney(maxLoanAmount)}`}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">15-yr est. service</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.bankLoan
                      ? `${formatMoney(state.bankLoan.annualPayment)}/yr`
                      : `${formatMoney(Math.max(1, Math.round((maxLoanAmount * (1 + 0.425 * clubFinancialHealth.loanInterestMultiplier)) / 15)))}/yr`}
                  </div>
                </div>
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Facility status</div>
                  <div
                    className={`text-xs font-extrabold mt-0.5 ${
                      state.bankLoan ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {loanProgress ? `${loanProgress.percentPaidOff}% Repaid` : 'Debt-free'}
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenBankLoan}
              className="w-full mt-4 py-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
            >
              Open Credit Facility
            </button>
          </div>
        </div>

        {/* ROW 1 · CENTER (3D Commercial HQ) */}
        <div className={`${showMobileGroup('commercial_hq') ? 'flex' : 'hidden'} order-1 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-1 lg:flex flex-col h-full`}>
          <ClubCampus3D
            scene="hq"
            club={state.club}
            commercialLevel={commercialLevel}
            academyLevel={acadLvl}
            medicalLevel={medLvl}
            isPublic={Boolean(state.isPublic)}
            estRevenueK={financials.estRevenue}
            valuationK={valuationK}
            activeRareStadiumEvent={state.activeRareStadiumEvent}
            financialDistress={(state.budget < 0 && !clubFinancialHealth.isStructuredEligible) || Boolean(state.bankLoan && state.bankLoan.yearsLeft > 0 && financials.net < 0)}
            isProsperous={state.budget > 0 && financials.net > 0 && !state.bankLoan}
            isModActive={isModActive}
            campusUpgrades={state.campusUpgrades}
            primaryActionLabel="Financial Ledger"
            secondaryActionLabel="PLC Shares"
            tertiaryActionLabel={onOpenCampusUpgrades ? 'Campus' : undefined}
            onPrimaryAction={onOpenLedger}
            onSecondaryAction={onOpenIpo}
            onTertiaryAction={onOpenCampusUpgrades}
          />
        </div>

        {/* ROW 2 · CENTER (Sponsorship Deals + Strategic Capital Desk) */}
        <div className={`${showMobileGroup('commercial_revenue') ? 'contents' : 'hidden'} lg:flex lg:col-start-4 lg:col-span-6 lg:row-start-2 lg:flex-col lg:gap-4 lg:h-full`}>
          {/* Sponsorship Deals w/ Direct-Linked Cards (Stretches to align bottom edge flush) */}
          <div className="editorial-card p-4 sm:p-5 flex-1 flex flex-col justify-between order-3 lg:order-none">
            {(() => {
              const pitchedCount = Math.min(3, state.sponsorsPitchedThisSeason || 0);
              const quotaExhausted = pitchLeft <= 0;
              const isPerfActive = Boolean(
                state.activePerformanceSponsor || state.activePerformanceSponsorTarget
              );
              const isPerfLocked = Boolean(
                quotaExhausted ||
                  state.performanceSponsorBlockedNextSeason ||
                  state.performanceSponsorSignedThisSeason ||
                  isPerfActive
              );
              const isReserveGround = isReserveClub(state.club.name);

              return (
                <>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#18191F]">Sponsorship Deals</h3>
                        <p className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                          {pitchLeft > 0
                            ? `Select a package below · ${pitchLeft} pitch${pitchLeft === 1 ? '' : 'es'} left`
                            : 'Season sponsor pitch quota filled (3/3)'}
                        </p>
                      </div>
                      <div
                        data-testid="sponsor-quota-badge"
                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold tabular-nums border ${
                          quotaExhausted
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-[#F6F5F1] text-[#18191F] border-[#E6E3DC]'
                        }`}
                      >
                        {state.sponsorIncome && state.sponsorIncome > 0
                          ? `+${formatMoney(state.sponsorIncome)} · ${pitchedCount}/3 Pitched`
                          : `${pitchedCount}/3 Pitched`}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-stretch">
                      <button
                        type="button"
                        data-testid="sponsor-card-standard"
                        disabled={quotaExhausted}
                        onClick={() => onSponsorSelect(0)}
                        className={`editorial-well p-3 text-left transition h-full flex flex-col justify-between ${
                          quotaExhausted
                            ? 'opacity-55 cursor-not-allowed'
                            : 'hover:border-[#18191F] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-[11px] font-bold text-[#6B7280] truncate">Standard Partner</div>
                          <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-tight shrink-0">Upfront</span>
                        </div>
                        <div className="text-sm font-black text-[#18191F] tabular-nums mt-0.5">
                          +{formatMoney(sponsorOffers.standardVal)}
                        </div>
                        <div className="text-[10px] font-semibold text-[#6B7280] mt-0.5">
                          {quotaExhausted ? 'Quota filled' : '1-yr lump sum · Guaranteed'}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="sponsor-card-mega"
                        disabled={quotaExhausted}
                        onClick={() => onSponsorSelect(1)}
                        className={`editorial-well p-3 text-left transition h-full flex flex-col justify-between ${
                          quotaExhausted
                            ? 'opacity-55 cursor-not-allowed'
                            : 'hover:border-[#18191F] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-[11px] font-bold text-[#6B7280] truncate">Corporate Megadeal</div>
                          <span className="text-[9px] font-bold text-amber-700 uppercase tracking-tight shrink-0">Upfront</span>
                        </div>
                        <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
                          +{formatMoney(sponsorOffers.megaVal)}
                        </div>
                        <div className="text-[10px] font-semibold text-[#6B7280] mt-0.5">
                          {quotaExhausted
                            ? 'Quota filled'
                            : `1-yr lump sum · ${Math.round(sponsorOffers.megaChance * 100)}% chance`}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="sponsor-card-performance"
                        disabled={isPerfLocked}
                        onClick={() => onSponsorSelect(2)}
                        className={`p-3 rounded-2xl border text-left transition h-full flex flex-col justify-between ${
                          isPerfActive
                            ? 'bg-emerald-50 border-emerald-200 cursor-not-allowed'
                            : isPerfLocked
                            ? 'bg-[#F6F5F1] border-[#E6E3DC] opacity-55 cursor-not-allowed'
                            : 'bg-[#F6F5F1] border-[#E6E3DC] hover:border-[#18191F] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-[11px] font-bold text-[#6B7280] truncate">Performance Bonus</div>
                          <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-tight shrink-0">Total</span>
                        </div>
                        <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
                          +{formatMoney(sponsorOffers.perfTotalVal)}
                        </div>
                        <div className="text-[10px] font-semibold text-[#6B7280] mt-0.5 truncate">
                          {isPerfActive
                            ? 'Active · Top 4 Target'
                            : state.performanceSponsorBlockedNextSeason
                            ? 'Blocked this season'
                            : quotaExhausted
                            ? 'Quota filled'
                            : `1-yr · +${formatMoney(sponsorOffers.perfUpfrontVal)} now + Top 4`}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="sponsor-card-naming"
                        disabled={isReserveGround}
                        onClick={onOpenNamingRights}
                        className={`p-3 rounded-2xl border text-left transition h-full flex flex-col justify-between ${
                          isReserveGround
                            ? 'bg-[#F6F5F1] border-[#E6E3DC] opacity-55 cursor-not-allowed'
                            : state.stadiumNamingRights
                            ? 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 cursor-pointer'
                            : 'bg-[#F6F5F1] border-[#E6E3DC] hover:border-[#18191F] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-[11px] font-bold text-[#6B7280] truncate">Stadium Naming</div>
                          <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-tight shrink-0">Annual</span>
                        </div>
                        <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
                          {isReserveGround
                            ? 'Unavailable'
                            : state.stadiumNamingRights
                            ? `+${formatMoney(state.stadiumNamingRights.annualPayoutK)}/yr`
                            : `+${formatMoney(sponsorOffers.namingAnnualPreviewK)}/yr`}
                        </div>
                        <div className="text-[10px] font-semibold text-[#6B7280] truncate mt-0.5">
                          {isReserveGround
                            ? 'Parent club venue'
                            : state.stadiumNamingRights
                            ? `Multi-yr · ${state.stadiumNamingRights.partnerName} (${state.stadiumNamingRights.yearsLeft}y)`
                            : 'Multi-yr annual · Name ground'}
                        </div>
                      </button>
                    </div>
                    {/* 3-Year Principal Sponsor Contract Strip */}
                    {!isReserveGround && (() => {
                      const activeMulti = state.multiYearSponsor;
                      const multiOffer = buildMultiYearSponsorOffer({
                        tier: state.club.tier || 1,
                        country: state.club.country || 'GER',
                        reputation: state.reputation ?? 50,
                        year: state.year || 2026,
                        ccoLevel: state.executiveStaff?.ccoLevel || 0,
                      });
                      return (
                        <div className="mt-3 pt-3 border-t border-[#E6E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5" data-testid="commercial-multiyear-sponsor">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#18191F] flex flex-wrap items-center gap-1.5">
                              <span>3-Year Principal Partner</span>
                              <span className="text-[#9A9890]">·</span>
                              <span className="text-emerald-700 font-mono tabular-nums">
                                {activeMulti
                                  ? `${activeMulti.partnerName} (+${formatMoney(activeMulti.annualK)}/yr · ${activeMulti.yearsLeft}y left)`
                                  : `${multiOffer.partnerName} (+${formatMoney(multiOffer.annualK)}/yr)`}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              {activeMulti
                                ? 'Locked recurring commercial income protecting your Squad Cost Ratio across multiple seasons.'
                                : `Lock in 3 seasons of guaranteed recurring revenue (+${formatMoney(multiOffer.signingBonusK)} signing bonus upfront).`}
                            </p>
                          </div>
                          {onSignMultiYearSponsor && (
                            <button
                              type="button"
                              disabled={Boolean(activeMulti)}
                              onClick={onSignMultiYearSponsor}
                              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                                activeMulti
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-not-allowed'
                                  : 'bg-[#18191F] hover:bg-[#2A2C35] text-white'
                              }`}
                            >
                              {activeMulti ? 'Contract Active' : 'Sign 3-Yr Deal'}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#E6E3DC] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#6B7280]">
                    <span className="tabular-nums">
                      Commercial HQ L{commercialLevel}/5 ·{' '}
                      {financials.scr ? (
                        <span
                          className={
                            financials.scr.status === 'breach'
                              ? 'text-rose-700 font-bold'
                              : financials.scr.status === 'watchlist'
                              ? 'text-amber-800 font-bold'
                              : 'text-emerald-700 font-bold'
                          }
                        >
                          {state.euroStatus ? getRegion(state.club.country || 'GER') : 'Dom.'} SCR {financials.scr.scrPct}%/{financials.scr.limitPct}%
                        </span>
                      ) : (
                        <>Academy L{acadLvl} &amp; Medical L{medLvl}</>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenLedger}
                      className="font-extrabold text-[#18191F] hover:underline cursor-pointer"
                    >
                      Inspect Ledger →
                    </button>
                  </div>
                </>
              );
            })()}
          </div>

          {/* Strategic Capital Desk (Risk-Reward Treasury Allocations) */}
          {(() => {
            const ventureOffers = getCapitalVentureOffers({
              budget: state.budget,
              creditLimit: clubCreditLimit,
              tier: state.club.tier || 1,
              academyLevel: acadLvl,
              reputation: state.reputation,
              rating: clubFinancialHealth.rating,
              usedThisSeason: Boolean(state.capitalVentureUsedThisSeason),
              hasActiveVenture: Boolean(state.activeCapitalVenture),
            });
            const isDistressedFrozen =
              state.budget < 0 ||
              clubFinancialHealth.rating === 'B' ||
              clubFinancialHealth.rating === 'CCC';
            return (
              <div className="editorial-card p-4 sm:p-5 order-3 lg:order-none" data-testid="strategic-capital-desk">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18191F]">Strategic Capital Desk</h3>
                    <p className="text-[11px] font-medium text-[#6B7280]">
                      {state.activeCapitalVenture
                        ? `Active allocation: ${state.activeCapitalVenture.title} (${formatMoney(state.activeCapitalVenture.stakeK)} staked · settles on Decision Day)`
                        : !clubFinancialHealth.canLaunchCapitalVenture && !isDistressedFrozen
                        ? 'Sign a sponsor or build cash reserves to deploy surplus capital (1/season)'
                        : 'Deploy surplus cash for guaranteed yield or calculated high-upside returns (1/season)'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border tabular-nums ${
                      state.activeCapitalVenture
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : clubFinancialHealth.canLaunchCapitalVenture
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : isDistressedFrozen
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-[#F6F5F1] text-[#6B7280] border-[#E6E3DC]'
                    }`}
                  >
                    {state.activeCapitalVenture
                      ? '1/1 Active'
                      : clubFinancialHealth.canLaunchCapitalVenture
                      ? clubFinancialHealth.rating === 'AAA' || clubFinancialHealth.rating === 'AA'
                        ? `${clubFinancialHealth.rating} +5% Edge`
                        : 'Open'
                      : isDistressedFrozen
                      ? 'FFP Frozen'
                      : 'Need Cash Reserve'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-stretch">
                  {ventureOffers.map((offer) => {
                    const isActiveThis = state.activeCapitalVenture?.id === offer.id;
                    const isLocked = Boolean(offer.lockedReason);
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        data-testid={`capital-venture-${offer.id}`}
                        disabled={isLocked || !onLaunchCapitalVenture}
                        onClick={() => onLaunchCapitalVenture && onLaunchCapitalVenture(offer.id)}
                        className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between h-full ${
                          isActiveThis
                            ? 'bg-sky-50 border-sky-300 cursor-default'
                            : isLocked
                            ? 'bg-[#F6F5F1] border-[#E6E3DC] opacity-60 cursor-not-allowed'
                            : 'bg-[#F6F5F1] border-[#E6E3DC] hover:border-[#18191F] cursor-pointer'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-[11px] font-extrabold text-[#18191F] leading-tight">
                              {offer.title}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                offer.riskLabel === 'Low Risk'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : offer.riskLabel === 'Calculated Risk'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {offer.successChancePct}%
                            </span>
                          </div>
                          <div className="text-[10px] text-[#6B7280] leading-snug mb-2">
                            {offer.subtitle}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-[#E6E3DC] flex items-center justify-between text-[10px] tabular-nums">
                          <span className="font-bold text-[#18191F]">
                            Stake -{formatMoney(offer.stakeK)}
                          </span>
                          <span className="font-extrabold text-emerald-700">
                            +{formatMoney(offer.potentialProfitK)} max
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* ROW 1 · RIGHT (Marketing & PR — aligns flush with HQ 3D & Treasury) */}
        <div className={`${showMobileGroup('commercial_capital') ? 'flex' : 'hidden'} order-1 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
          <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#18191F]">Marketing & PR</h3>
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {(state.mediaPressure ?? 15) >= 60 ? 'Hot press' : 'Calm press'}
                </span>
              </div>
              <div className="text-[11px] text-[#6B7280] mt-2">Global supporter reach</div>
              <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                {formatNum(state.club.fanBase || 0)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Brand stature</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.reputation ?? 50} / 100
                  </div>
                </div>
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Media heat</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.mediaPressure ?? 15} / 100
                  </div>
                </div>
              </div>
              <div className="editorial-well p-2.5 mt-2 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B7280]">Avg. attendance</span>
                  <span className="font-extrabold text-[#18191F] tabular-nums">
                    {formatNum(avgAtt)} / {formatNum(maxAtt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B7280]">Stadium fill</span>
                  <span className="font-extrabold text-emerald-700 tabular-nums">
                    {Math.min(100, Math.round((avgAtt / maxAtt) * 100))}%
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mt-3.5">
              <button
                type="button"
                onClick={onOpenMarketing}
                className="col-span-2 py-2 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
              >
                Campaigns & PR
              </button>
              <button
                type="button"
                data-testid="commercial-fan-event-btn"
                onClick={onOpenFanBonding || onOpenMediaHeat}
                className="py-2 px-2 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer truncate"
              >
                {state.fanBondingThisSeason ? 'Fan Done' : 'Fan Event'}
              </button>
            </div>
          </div>
        </div>

        {/* ROW 2 · RIGHT (Go Public / IPO — aligns top & bottom flush with Row 2) */}
        <div className={`${showMobileGroup('commercial_capital') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
          <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#18191F]">Go Public / IPO</h3>
                <span
                  className={`text-[11px] font-bold ${
                    state.isPublic ? 'text-emerald-700' : 'text-[#6B7280]'
                  }`}
                >
                  {state.isPublic ? 'Listed PLC' : 'Private Club'}
                </span>
              </div>
              <div className="text-[11px] text-[#6B7280] mt-2">Estimated equity valuation</div>
              <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                {formatMoney(valuationK)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">
                    {state.isPublic ? 'Live share price' : 'Est. share value'}
                  </div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {getCountryCurrency(state.club.country)}
                    {(
                      state.isPublic && state.stockPrice
                        ? state.stockPrice
                        : Math.max(0.1, (valuationK * 1000) / Math.max(1000000, state.sharesOutstanding || 10000000))
                    ).toFixed(2)}
                  </div>
                </div>
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Market Status</div>
                  <div className="text-xs font-extrabold text-emerald-700 mt-0.5">
                    {state.isPublic ? 'Trading' : 'Eligible'}
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenIpo}
              className="w-full mt-4 py-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
            >
              Open Stock Exchange
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. SQUAD TAB (3-Column Flush Aligned: Squad/Youth Tourney | 3D Training Pitch + Transfers | Academy/Retreat)
  // =========================================================================
  if (activeTab === 'squad') {
    const readyCount = (state.youthPipeline || []).filter(
      (p) => (p.status === 'ready' || (typeof p.timer === 'number' && p.timer <= 0)) && p.status !== 'loaned'
    ).length;
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" data-testid="squad-3col-grid">
        {renderMobileSubTabBar('order-first')}
        {/* ROW 1 · LEFT (Squad Overview) */}
        <div className={`${showMobileGroup('squad_overview') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
          <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ClubLogo club={state.club} size={28} isModActive={isModActive} className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#18191F]">Squad Overview</div>
                    <div className="text-[10px] text-[#6B7280] truncate">{state.club.name}</div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="squad-ovr-badge-btn"
                  onClick={onOpenOvrModal}
                  aria-label="Open Squad OVR Dynamics"
                  className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] hover:border-[#18191F] text-[10px] font-black text-[#18191F] tabular-nums shrink-0 transition cursor-pointer inline-flex items-center"
                >
                  OVR {state.club.baseOvr}
                </button>
              </div>

              <div className="text-[11px] text-[#6B7280] mt-3">Transfer Funds Available</div>
              <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                {formatMoney(state.budget)}
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  data-testid="squad-team-ovr-btn"
                  onClick={onOpenOvrModal}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280]">Team OVR</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.club.baseOvr} OVR
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenSquadRegistration || onOpenTransfers}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280]">Squad size</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.club.squadSize ?? 24} / 50
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenMorale || onOpenTeamBonding}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280]">Morale</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {state.club.morale ?? 80}%
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="squad-youth-slots-btn"
                  onClick={onOpenYouthModal}
                  className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer"
                >
                  <div className="text-[10px] text-[#6B7280]">Youth slots</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {(state.youthPipeline || []).length} / {youthCap}
                  </div>
                </button>
                {(() => {
                  const ageProf = evaluateSquadAgeProfile(state.squadAvgAge ?? 25.8);
                  const activeFronts = 2 + (state.euroStatus ? 1 : 0);
                  const cong = evaluateFixtureCongestion({
                    activeFronts,
                    tactic: state.tactic || 'Total Football',
                    tacticalTempo: state.tacticalTempo,
                    tacticalPressing: state.tacticalPressing,
                    squadSize: state.club.squadSize ?? 24,
                    medicalLevel: state.club.medicalLevel ?? 1,
                    medicalInvestment: state.medicalInvestment,
                    squadAvgAge: state.squadAvgAge ?? 25.8,
                    cmoLevel: state.executiveStaff?.cmoLevel ?? 0,
                    trainingComplexLevel: state.campusUpgrades?.trainingComplex ?? 0,
                  });
                  return (
                    <>
                      <div className="editorial-well p-2.5" data-testid="squad-age-cycle-stat">
                        <div className="text-[10px] text-[#6B7280]">Avg Age Cycle</div>
                        <div className={`text-xs font-extrabold tabular-nums mt-0.5 truncate ${
                          ageProf.band === 'aging'
                            ? 'text-rose-700'
                            : ageProf.band === 'prime'
                            ? 'text-emerald-700'
                            : 'text-[#18191F]'
                        }`}>
                          {ageProf.avgAge.toFixed(1)}y · {ageProf.label.split(' ')[0]}
                        </div>
                      </div>
                      <div
                        className="editorial-well p-2.5 cursor-help"
                        data-testid="squad-congestion-stat"
                        title={cong.summary}
                      >
                        <div className="text-[10px] text-[#6B7280] flex items-center justify-between gap-1">
                          <span>Fixture Load</span>
                          {cong.matchdayOvrPenalty < 0 && (
                            <span className="font-mono font-bold text-rose-700 tabular-nums">{cong.matchdayOvrPenalty}</span>
                          )}
                        </div>
                        <div className={`text-xs font-extrabold tabular-nums mt-0.5 truncate ${
                          cong.level === 'critical'
                            ? 'text-rose-700'
                            : cong.level === 'heavy'
                            ? 'text-amber-800'
                            : 'text-emerald-700'
                        }`}>
                          {activeFronts} Fronts · {cong.label}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenOvrModal}
              className="w-full mt-3.5 py-2.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
            >
              OVR & Squad Breakdown
            </button>
          </div>
        </div>

        {/* ROW 2 · LEFT (Youth Tournament — aligns flush with Row 2) */}
        <div className={`${showMobileGroup('squad_youth') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
          {(() => {
            const youthCohortOvr = calculateYouthCohortOvr(state);
            const entryCheck = evaluateYouthChampionshipEntry(state);
            const isPlayed = entryCheck.reasonCode === 'already_played';
            const isMidSeasonLocked = entryCheck.reasonCode === 'not_preseason';
            return (
              <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-[#18191F]">Youth Tournament</h3>
                    <span className="text-[10px] font-bold text-[#6B7280] tabular-nums">
                      {readyCount} Ready
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6B7280] mt-2">U19 National Championship</div>
                  <div className="text-xl font-black text-[#18191F] tabular-nums mt-0.5">
                    {youthCohortOvr} Cohort OVR
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <div className="editorial-well p-2.5">
                      <div className="text-[10px] text-[#6B7280]">Champion bonus</div>
                      <div className="text-xs font-extrabold text-emerald-700 mt-0.5">+2 OVR Cohort</div>
                    </div>
                    <div className="editorial-well p-2.5">
                      <div className="text-[10px] text-[#6B7280]">Youth titles</div>
                      <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                        {state.youthTrophies || 0} won
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenYouthChampionship}
                  className={`w-full mt-4 py-2.5 rounded-2xl border text-xs font-bold transition cursor-pointer ${
                    isPlayed || isMidSeasonLocked
                      ? 'bg-[#FAF9F6] border-[#E6E3DC] text-[#6B7280] hover:bg-[#EFECE4]'
                      : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  {isPlayed
                    ? `Completed Season ${state.year} · Next: ${state.year + 1}`
                    : isMidSeasonLocked
                    ? `Pre-Season Only · Next: ${state.year + 1}`
                    : 'Enter U19 Championship'}
                </button>
              </div>
            );
          })()}
        </div>

        {/* ROW 1 · CENTER (3D Training Pitch) */}
        <div className={`${showMobileGroup('squad_pitch') ? 'flex' : 'hidden'} order-1 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-1 lg:flex flex-col h-full`}>
          <ClubCampus3D
            scene="training"
            club={state.club}
            academyLevel={state.club.academyLevel || 1}
            medicalLevel={state.club.medicalLevel || 1}
            squadSize={state.club.squadSize ?? 24}
            maxSquadSize={50}
            morale={state.club.morale ?? 80}
            youthCount={(state.youthPipeline || []).length}
            activeInjuryCount={
              (state.club.morale ?? 80) < 60
                ? 2
                : (state.club.medicalLevel || 1) >= 2
                ? 1
                : 0
            }
            activeTactic={state.tactic || 'Total Football'}
            pitchDesignId={state.pitchDesign}
            activeSponsorName={effectiveSponsorName}
            isModActive={isModActive}
            campusUpgrades={state.campusUpgrades}
            primaryActionLabel="Transfers"
            secondaryActionLabel="Tactics"
            tertiaryActionLabel={onOpenCampusUpgrades ? 'Campus' : undefined}
            onPrimaryAction={onOpenTransfers}
            onSecondaryAction={onOpenPhilosophy}
            onTertiaryAction={onOpenCampusUpgrades}
          />
        </div>

        {/* ROW 2 · CENTER (Transfer Market + Coach Card — aligns flush with Row 2) */}
        <div className={`${showMobileGroup('squad_transfers') ? 'grid' : 'hidden'} order-3 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-2 lg:grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch h-full`}>
            {/* Transfer Market Card */}
            <div className="editorial-card p-4 sm:p-5 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18191F]">Transfer Market</h3>
                    <p className="text-[11px] text-[#6B7280]">
                      Sign starters, marquee key players & negotiate sales.
                    </p>
                  </div>
                  {(() => {
                    const signedCount =
                      (state.regTransfersThisSeason || 0) +
                      (state.keyTransfersThisSeason || 0) +
                      (state.winterTransfers || 0) +
                      (state.winterKeyTransfers || 0) +
                      (state.galacticosThisSeason || 0);
                    const loanCount = state.loansThisSeason || 0;
                    const soldCount = state.squadSalesThisSeason || 0;
                    const label =
                      loanCount > 0 || soldCount > 0
                        ? `${signedCount} signed · ${loanCount} ${loanCount === 1 ? 'loan' : 'loans'} · ${soldCount} sold`
                        : `${signedCount} ${signedCount === 1 ? 'signed' : 'moves'}`;
                    return (
                      <span className="text-[10px] font-bold text-[#6B7280] tabular-nums shrink-0 text-right">
                        {label}
                      </span>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  <div className="editorial-well p-2 min-w-0">
                    <div className="text-[10px] text-[#6B7280] truncate">Starter</div>
                    <div className="text-xs font-black text-[#18191F] tabular-nums mt-0.5 truncate">
                      {formatMoney(actionCosts.bidReg)}
                    </div>
                  </div>
                  <div className="editorial-well p-2 min-w-0">
                    <div className="text-[10px] text-[#6B7280] truncate">Key Bid</div>
                    <div className="text-xs font-black text-[#18191F] tabular-nums mt-0.5 truncate">
                      {formatMoney(actionCosts.bidKey)}
                    </div>
                  </div>
                  <div className="editorial-well p-2 min-w-0">
                    <div className="text-[10px] text-[#6B7280] truncate">Spots</div>
                    <div className="text-xs font-black text-[#18191F] tabular-nums mt-0.5 truncate">
                      {Math.max(0, 50 - (state.club.squadSize ?? 24))} open
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-2">
                <button
                  type="button"
                  onClick={onOpenTransfers}
                  className="py-2.5 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-extrabold transition cursor-pointer"
                >
                  Transfer Market
                </button>
                <button
                  type="button"
                  data-testid="squad-roster-rules-btn"
                  onClick={onOpenSquadRegistration || onOpenPhilosophy}
                  className="py-2.5 px-3 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
                >
                  Roster Rules
                </button>
              </div>
            </div>

            {/* Coaching Staff, Tactical Dials & Market Card */}
            {(() => {
              const coach = state.currentCoach;
              const activeTactic = state.tactic || 'Total Football';
              const activeTempo: TacticalTempo = state.tacticalTempo || 'balanced';
              const activePressing: TacticalPressing = state.tacticalPressing || 'mid';
              const coachOutcome = coach
                ? buildCoachScoutingProfile(coach, {
                    clubTactic: activeTactic,
                    clubTier: state.club.tier,
                    clubOvr: state.club.baseOvr,
                  })
                : null;
              const dialPreview = projectTacticalDialPreview(activeTactic, activeTempo, activePressing);
              const coachInitials = coach?.name
                ? coach.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()
                : 'HC';
              const fitToneClass = coachOutcome
                ? coachOutcome.squadFitTone === 'emerald'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : coachOutcome.squadFitTone === 'rose'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : coachOutcome.squadFitTone === 'amber'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-sky-50 text-sky-700 border border-sky-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200';
              const fatigueToneClass =
                dialPreview.fatigueTone === 'rose'
                  ? 'text-rose-700'
                  : dialPreview.fatigueTone === 'amber'
                  ? 'text-amber-800'
                  : dialPreview.fatigueTone === 'sky'
                  ? 'text-sky-700'
                  : 'text-emerald-700';

              return (
                <div
                  className="editorial-card p-4 sm:p-5 flex flex-col justify-between h-full"
                  data-testid="squad-coach-card"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0 ${
                            coach ? 'bg-emerald-600' : 'bg-amber-600'
                          }`}
                        >
                          {coachInitials}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-[#18191F] truncate">
                            {coach ? coach.name : 'Head Coach Vacant'}
                          </h3>
                          <p
                            className={`text-[11px] truncate ${
                              coach ? 'text-[#6B7280]' : 'text-amber-700 font-semibold'
                            }`}
                          >
                            {coach
                              ? `${coach.style} · ${coach.contractYearsLeft ?? 2}y left`
                              : 'Caretaker in charge'}
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="squad-coach-fit-badge"
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${fitToneClass}`}
                      >
                        {coachOutcome ? coachOutcome.squadFitLabel : 'Vacant'}
                      </span>
                    </div>

                    <div className="space-y-1.5 mb-2.5">
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="editorial-well p-1.5 min-w-0 text-center">
                          <div className="text-[9px] text-[#6B7280] uppercase font-semibold tracking-wide truncate">PPG</div>
                          <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                            {coachOutcome ? coachOutcome.pointsPerGame.toFixed(2) : '—'}
                          </div>
                        </div>
                        <div className="editorial-well p-1.5 min-w-0 text-center">
                          <div className="text-[9px] text-[#6B7280] uppercase font-semibold tracking-wide truncate">Poss</div>
                          <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                            {coachOutcome ? `${coachOutcome.avgPossessionPct.toFixed(0)}%` : '—'}
                          </div>
                        </div>
                        <div className="editorial-well p-1.5 min-w-0 text-center">
                          <div className="text-[9px] text-[#6B7280] uppercase font-semibold tracking-wide truncate">Salary</div>
                          <div className="text-[11px] font-extrabold text-[#18191F] tabular-nums mt-0.5 truncate">
                            {coach ? `${formatMoney(coach.cost)}/y` : '—'}
                          </div>
                        </div>
                      </div>

                      {/* Tactical Tempo & Pressing Dials */}
                      <div className="editorial-well p-2 space-y-1.5" data-testid="tactical-dials-panel">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-bold uppercase tracking-wider text-[#6B7280]">
                            Tempo
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['cautious', 'balanced', 'aggressive'] as TacticalTempo[]).map((opt) => {
                              const active = activeTempo === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  data-testid={`tempo-dial-${opt}`}
                                  onClick={() => onUpdateTacticalDials?.(opt, activePressing)}
                                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold capitalize transition cursor-pointer ${
                                    active
                                      ? 'bg-[#18191F] text-white'
                                      : 'bg-white text-[#4B5563] border border-[#E6E3DC] hover:bg-[#EAE7E0]'
                                  }`}
                                >
                                  {opt === 'aggressive' ? 'Fast' : opt === 'cautious' ? 'Slow' : 'Bal'}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-bold uppercase tracking-wider text-[#6B7280]">
                            Pressing
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['low', 'mid', 'high'] as TacticalPressing[]).map((opt) => {
                              const active = activePressing === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  data-testid={`pressing-dial-${opt}`}
                                  onClick={() => onUpdateTacticalDials?.(activeTempo, opt)}
                                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold capitalize transition cursor-pointer ${
                                    active
                                      ? 'bg-[#18191F] text-white'
                                      : 'bg-white text-[#4B5563] border border-[#E6E3DC] hover:bg-[#EAE7E0]'
                                  }`}
                                >
                                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#E6E3DC] text-[9px] font-semibold tabular-nums">
                          <span className="text-[#4B5563]">
                            {dialPreview.possDelta === 0 && dialPreview.ppdaDelta === 0
                              ? 'Balanced · Neutral tempo & press'
                              : `Poss ${dialPreview.possDelta >= 0 ? '+' : ''}${dialPreview.possDelta}% · PPDA ${dialPreview.ppdaDelta > 0 ? '+' : ''}${dialPreview.ppdaDelta}`}
                          </span>
                          <span className={fatigueToneClass}>
                            {dialPreview.fatigueRisk} Strain
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    <button
                      type="button"
                      data-testid="squad-coach-overview-btn"
                      onClick={() => (onOpenCoachStaff ? onOpenCoachStaff() : onOpenCoachMarket())}
                      className="py-2.5 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-extrabold transition cursor-pointer"
                    >
                      Coach Overview
                    </button>
                    <button
                      type="button"
                      data-testid="squad-coach-market-btn"
                      onClick={onOpenCoachMarket}
                      className="py-2.5 px-3 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
                    >
                      Coach Market
                    </button>
                  </div>
                </div>
              );
            })()}
        </div>

        {/* ROW 1 · RIGHT (Youth Academy — aligns flush with Training Pitch & Squad Overview) */}
        <div className={`${showMobileGroup('squad_youth') ? 'flex' : 'hidden'} order-1 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
          {(() => {
            const acadOps = resolveAcademyOperations({
              academyLevel: state.club.academyLevel || 1,
              investment: state.academyInvestment,
              scoutingDialPct: state.academyScoutingDial,
              year: state.year,
              clubId: state.club.id ?? state.club.name,
              existingIntakeYear: state.academyIntakeYear,
              existingIntakeCycle: state.academyIntakeCycle,
              coach: state.currentCoach,
              clubIdentity: state.clubIdentity,
              hasTalentscoutSkill: (state.managerSkills || []).includes('talentscout'),
            });
            const medOps = resolveMedicalOperations({
              medicalLevel: state.club.medicalLevel || 1,
              investment: state.medicalInvestment,
              tactic: state.tactic || 'Total Football',
              tacticalTempo: state.tacticalTempo,
              tacticalPressing: state.tacticalPressing,
              activeFronts: 2 + (state.euroStatus ? 1 : 0),
              squadSize: state.club.squadSize ?? 24,
              squadAvgAge: state.squadAvgAge ?? 25.8,
              cmoLevel: state.executiveStaff?.cmoLevel ?? 0,
            });
            const intakeToneClass =
              acadOps.intakeTone === 'amber'
                ? 'text-amber-700'
                : acadOps.intakeTone === 'emerald'
                ? 'text-emerald-700'
                : acadOps.intakeTone === 'rose'
                ? 'text-rose-700'
                : 'text-sky-700';
            const loadToneClass =
              medOps.loadTone === 'rose'
                ? 'text-rose-700'
                : medOps.loadTone === 'amber'
                ? 'text-amber-800'
                : medOps.loadTone === 'sky'
                ? 'text-sky-700'
                : 'text-emerald-700';
            return (
              <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-[#18191F]">Youth Academy</h3>
                    <span className="text-[10px] font-bold text-[#6B7280] truncate">
                      {acadOps.tierLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mt-2">
                    <div>
                      <div className="text-[11px] text-[#6B7280]">Enrolled U19 prospects</div>
                      <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                        {(state.youthPipeline || []).length} / {youthCap}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        {state.year} Intake
                      </div>
                      <div className={`text-[11px] font-extrabold ${intakeToneClass}`}>
                        {acadOps.intakeLabel}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <div className="editorial-well p-2.5">
                      <div className="text-[10px] text-[#6B7280]">Pathway Score</div>
                      <div className="text-xs font-extrabold text-emerald-700 tabular-nums mt-0.5">
                        {acadOps.pathwayScore} / 100
                      </div>
                    </div>
                    <div className="editorial-well p-2.5">
                      <div className="text-[10px] text-[#6B7280]">Breakthrough</div>
                      <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                        {acadOps.starChancePct}% odds
                      </div>
                    </div>
                  </div>
                  <div className="editorial-well p-2.5 mt-2 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#6B7280] truncate">{medOps.tierLabel}</span>
                      <span className={`font-extrabold tabular-nums shrink-0 ${loadToneClass}`}>
                        {medOps.loadStatus}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#6B7280] leading-snug pt-1 border-t border-[#E6E3DC]">
                      {readyCount > 0
                        ? `${readyCount} prospect${readyCount > 1 ? 's' : ''} ready · ${acadOps.investmentLabel} spend`
                        : `${acadOps.investmentLabel} spend · -${medOps.injuryRiskReductionPct}% injury risk`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenYouthModal}
                  className="w-full mt-3.5 py-2.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
                >
                  Open Youth Academy
                </button>
              </div>
            );
          })()}
        </div>

        {/* ROW 2 · RIGHT (Team Retreat — aligns top & bottom flush with Row 2) */}
        <div className={`${showMobileGroup('squad_youth') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
          <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[#18191F]">Team Retreat</h3>
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {state.teamBondingThisSeason ? 'Completed' : '0/1 used'}
                </span>
              </div>
              <div className="text-[11px] text-[#6B7280] mt-2">Dressing room morale</div>
              <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                {state.club.morale ?? 80}%
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Harmony effect</div>
                  <div className="text-xs font-extrabold text-emerald-700 mt-0.5">+15–30% Morale</div>
                </div>
                <div className="editorial-well p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Camp fee</div>
                  <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {formatMoney(actionCosts.bonding || 150)}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-1.5 mt-4">
              <button
                type="button"
                onClick={onOpenTeamBonding}
                className="w-full py-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
              >
                Organize Team Retreat
              </button>
              <button
                type="button"
                onClick={onOpenWinterCamp}
                className="w-full py-2 rounded-2xl bg-white hover:bg-[#F6F5F1] border border-[#E6E3DC] text-[#4B5563] text-[11px] font-bold transition cursor-pointer"
              >
                Winter Training Camp
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. INFRASTRUCTURE TAB (Flush Aligned: Left Venue/Fan Strategy/Facilities + Right Empty 3D Stadium w/ VIP Hospitality & Size Expansion)
  // =========================================================================
  if (activeTab === 'infrastructure') {
    const selectedPitch = state.pitchDesign || 'emerald_stripe';
    const selectedPolicy: StadiumPolicy =
      state.stadiumPolicy === 'ultras' ||
      state.stadiumPolicy === 'family' ||
      state.stadiumPolicy === 'commercial'
        ? state.stadiumPolicy
        : 'balanced';
    const activePolicyInfo = policyChoices.find((p) => p.id === selectedPolicy) || policyChoices[0];
    const vipSuitesShown = Boolean(state.vipHospitality || selectedPolicy === 'commercial');
    const fanAllocPolicy = getStadiumFanAllocationPolicy(state.club.country);
    const effectiveVenueCap = infraPreviewCap ?? maxAtt;
    const activeAwayAllocPct = resolveAwaySectionAllocationPct(
      state.awaySectionAllocationPct,
      state.club.country
    );
    const activeUltrasAllocPct = resolveUltrasSectionAllocationPct(
      state.ultrasSectionAllocationPct,
      state.club.country
    );
    const awayAllocSeats = Math.round((effectiveVenueCap * activeAwayAllocPct) / 100);
    const ultrasAllocSeats = Math.round((effectiveVenueCap * activeUltrasAllocPct) / 100);
    const awayAllocMeta = describeAwayAllocationEffect(activeAwayAllocPct);
    const ultrasAllocMeta = describeUltrasAllocationEffect(
      activeUltrasAllocPct,
      fanAllocPolicy.ultrasMaxPct
    );
    const awayPctForBar = fanAllocPolicy.awaySectionAllowed ? activeAwayAllocPct : 0;
    const ultrasPctForBar = fanAllocPolicy.ultrasAllocationAllowed ? activeUltrasAllocPct : 0;
    const homeSeatedPctForBar = Math.max(0, 100 - awayPctForBar - ultrasPctForBar);
    const hasFanSectionScalers =
      fanAllocPolicy.awaySectionAllowed || fanAllocPolicy.ultrasAllocationAllowed;
    const venuePulse = buildDynastyPulseSummary({ state, tier: state.club.tier || 1 });
    const venueCondition = venuePulse.stadiumCondition;
    const isVenueDecayed = venueCondition < 30;
    const canRefurbishVenue = Boolean(onRefurbishStadium && venueCondition < 95);
    const venueAgingUpkeepK = (financials as any).stadiumAgingUpkeepK || 0;
    const venueLastWorkYear =
      typeof state.lastStadiumRefurbYear === 'number'
        ? state.lastStadiumRefurbYear
        : state.startYear || state.year;
    const venueAgingPreview = computeStadiumAgingStep({
      stadium: state.club.stadium || maxAtt,
      lastRefurbYear: state.lastStadiumRefurbYear,
      year: state.year,
      currentCondition: venueCondition,
      yearsAtCurrentClub: state.yearsAtCurrentClub || Math.max(1, (state.year || 2026) - (state.startYear || 2026) + 1),
      tier: state.club.tier || 1,
      country: state.club.country,
    });
    const venueStatusMeta =
      venueCondition < 30
        ? {
            label: 'Closed Sections',
            shortLabel: 'Closed',
            bar: 'bg-rose-500',
            card: 'bg-rose-50 border-rose-200',
            text: 'text-rose-700',
            pill: 'bg-rose-600 text-white border-rose-600',
            headerPill: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
          }
        : venueCondition < 50
        ? {
            label: 'Heavy Wear',
            shortLabel: 'Worn',
            bar: 'bg-orange-500',
            card: 'bg-orange-50/80 border-orange-200',
            text: 'text-orange-700',
            pill: 'bg-orange-500 text-white border-orange-500',
            headerPill: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100',
          }
        : venueCondition < 85
        ? {
            label: 'Aging',
            shortLabel: 'Aging',
            bar: 'bg-amber-500',
            card: 'bg-amber-50/70 border-amber-200',
            text: 'text-amber-800',
            pill: 'bg-amber-100 text-amber-800 border-amber-300',
            headerPill: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
          }
        : venueCondition < 95
        ? {
            label: 'Good',
            shortLabel: 'Good',
            bar: 'bg-emerald-500',
            card: 'bg-[#F6F5F1] border-[#E6E3DC]',
            text: 'text-emerald-700',
            pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            headerPill: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
          }
        : {
            label: 'Pristine',
            shortLabel: 'Pristine',
            bar: 'bg-emerald-500',
            card: 'bg-[#F6F5F1] border-[#E6E3DC]',
            text: 'text-emerald-700',
            pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            headerPill: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
          };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" data-testid="infrastructure-grid">
        {renderMobileSubTabBar('order-2')}
        {/* ROW 1 · LEFT (5 cols on desktop; dissolves on <lg so 3D Stadium Studio leads on mobile/tablet) */}
        <div className={`${showMobileGroup('infra_design') ? 'contents' : 'hidden'} lg:flex lg:col-start-1 lg:col-span-5 lg:row-start-1 lg:flex-col lg:gap-4 lg:h-full`}>
          {/* Stadium & Matchday Venue + Pitch Design Picker */}
          <div className="editorial-card p-4 sm:p-5 order-3 lg:order-none">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubLogo club={state.club} size={32} isModActive={isModActive} className="w-8 h-8 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold text-[#6B7280]">
                    Stadium & Matchday Venue
                  </div>
                  <h3 className="text-sm font-extrabold text-[#18191F] truncate">
                    {effectiveStadiumName}
                  </h3>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-black text-[#18191F] tabular-nums">
                  {formatNum(maxAtt)} / 150,000 Seats
                </div>
                <div className="text-[10px] font-medium text-[#6B7280] tabular-nums">
                  Avg {formatNum(avgAtt)} ({Math.round((avgAtt / maxAtt) * 100)}% full)
                </div>
              </div>
            </div>

            {/* Arena Condition & Maintenance (Always visible across pristine, aging, worn, and closed states) */}
            <div
              id="venue-condition-section"
              data-testid="venue-condition-card"
              className={`mb-3 p-3 rounded-2xl border transition-colors ${venueStatusMeta.card}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-extrabold text-[#18191F] whitespace-nowrap">
                    Arena Condition
                  </span>
                  <span
                    data-testid="venue-condition-status-badge"
                    className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md border whitespace-nowrap shrink-0 ${venueStatusMeta.pill}`}
                  >
                    {venueStatusMeta.label}
                  </span>
                </div>
                <span
                  data-testid="venue-condition-pct"
                  className={`text-xs font-black tabular-nums whitespace-nowrap ${venueStatusMeta.text}`}
                >
                  {venueCondition}%
                </span>
              </div>

              <div className="mt-1.5 w-full h-2 rounded-full bg-black/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${venueStatusMeta.bar}`}
                  style={{ width: `${Math.max(0, Math.min(100, venueCondition))}%` }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#6B7280] tabular-nums">
                <span>Last work: {venueLastWorkYear}</span>
                <span>
                  {venueAgingPreview.wearApplied > 0
                    ? `Annual wear: -${venueAgingPreview.wearApplied}%/yr`
                    : 'No wear next season'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10px] text-[#4B5563] leading-snug min-w-0 flex-1">
                  {venuePulse.upkeepSurchargePct > 0 || venuePulse.attendanceDragPct > 0 ? (
                    <span className="font-bold text-[#18191F] tabular-nums">
                      +{venuePulse.upkeepSurchargePct}% upkeep
                      {venuePulse.attendanceDragPct > 0 ? ` · -${venuePulse.attendanceDragPct}% demand` : ''}
                      {venueAgingUpkeepK > 0 ? ` (-${formatMoney(venueAgingUpkeepK)}/yr)` : ''}
                    </span>
                  ) : (
                    <span>Below 85% adds upkeep · Below 30% closes sections</span>
                  )}
                  {isVenueDecayed && (
                    <div className="text-rose-700 font-semibold mt-0.5">
                      Tarped bays &amp; missing seats clear after refurbishing or expanding.
                    </div>
                  )}
                </div>

                {canRefurbishVenue ? (
                  <button
                    type="button"
                    data-testid="venue-refurbish-btn"
                    onClick={onRefurbishStadium}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      isVenueDecayed
                        ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                        : 'bg-[#18191F] hover:bg-[#2A2C35] text-white'
                    }`}
                  >
                    Refurbish ({formatMoney(venuePulse.refurbCostK)})
                  </button>
                ) : (
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0">
                    Up to date
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-[#18191F] mb-2">
              <span>105×68m Pitch Design</span>
              <span className="text-[10px] font-medium text-[#6B7280]">
                Applies to Matchday & Bowl
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PITCH_DESIGNS.map((pd) => {
                const isSelected = selectedPitch === pd.id;
                const dotA = pd.swatchA === 'CLUB_PRIMARY' ? `#${(state.club.color || '1D4ED8').replace('#', '')}` : pd.swatchA;
                const dotB = pd.swatchB === 'CLUB_SECONDARY' ? '#FFFFFF' : pd.swatchB;
                return (
                  <button
                    key={pd.id}
                    type="button"
                    onClick={() => onSelectPitchDesign(pd.id)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#18191F] text-white border-[#18191F] shadow-sm'
                        : 'bg-[#F6F5F1] text-[#18191F] border-[#E6E3DC] hover:border-[#18191F]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">{pd.name}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span className="w-2.5 h-2.5 rounded-full border border-black/15" style={{ backgroundColor: dotA }} />
                        <span className="w-2.5 h-2.5 rounded-full border border-black/15" style={{ backgroundColor: dotB }} />
                      </span>
                    </div>
                    <p
                      className={`text-[10px] mt-1 leading-snug line-clamp-2 ${
                        isSelected ? 'text-zinc-300' : 'text-[#6B7280]'
                      }`}
                    >
                      {pd.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <button
                type="button"
                onClick={onOpenAttendanceAnalytics}
                className="w-full py-2.5 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
              >
                5-Year Attendance Analytics
              </button>
            </div>
          </div>

          {/* Fan Strategy & Country-Authentic Fan Section Scaling */}
          <div
            className="editorial-card p-4 sm:p-5 order-4 lg:order-none lg:flex-1 flex flex-col gap-3.5"
            data-testid="fan-strategy-card"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-xs font-extrabold text-[#18191F]">Fan Strategy</h3>
                <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] font-extrabold">
                  <span className="text-[#18191F]">{activePolicyInfo.badge}</span>
                  {vipSuitesShown && selectedPolicy !== 'commercial' && (
                    <span
                      data-testid="fan-strategy-vip-combo-badge"
                      className="text-amber-700"
                    >
                      · + VIP Suites (+18% Cash)
                    </span>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#6B7280]">
                Shapes supporter atmosphere, club events &amp; matchday visuals in the 3D stadium.
              </p>
              {state.activeRareStadiumEvent && (
                <div
                  data-testid="fan-strategy-rare-event-alert"
                  className={`mt-2.5 p-2.5 rounded-xl border text-[11px] leading-snug ${
                    state.activeRareStadiumEvent.tone === 'legend'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : state.activeRareStadiumEvent.tone === 'vip'
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                      : 'bg-rose-50 border-rose-300 text-rose-950'
                  }`}
                >
                  <div className="font-extrabold flex items-center justify-between gap-2">
                    <span>{state.activeRareStadiumEvent.title}</span>
                    <span className="text-[9px] uppercase tracking-wider opacity-80 shrink-0">
                      {state.activeRareStadiumEvent.badge}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-90 mt-0.5">{state.activeRareStadiumEvent.summary}</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch">
              {policyChoices.map((pol) => {
                const active = selectedPolicy === pol.id;
                return (
                  <button
                    key={pol.id}
                    type="button"
                    data-testid={`fan-strategy-${pol.id}`}
                    onClick={() => onSelectStadiumPolicy(pol.id)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-start ${
                      active
                        ? 'bg-[#18191F] text-white border-[#18191F] shadow-xs'
                        : 'bg-[#F6F5F1] text-[#18191F] border-[#E6E3DC] hover:border-[#18191F]'
                    }`}
                  >
                    <div className="text-xs font-extrabold leading-tight">{pol.title}</div>
                    <div
                      className={`text-[10px] font-extrabold mt-0.5 ${
                        active ? 'text-amber-300' : 'text-emerald-700'
                      }`}
                    >
                      {pol.badge}
                    </div>
                    <p
                      className={`text-[10px] mt-1 leading-snug ${
                        active ? 'text-zinc-300' : 'text-[#6B7280]'
                      }`}
                    >
                      {pol.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Fan Culture Investment — player-chosen matchday atmosphere budget (shapes main stand energy, scarves, flags & confetti) */}
            {onSelectFanCultureInvestment && (
              <div
                className="border-t border-[#EAE7E0] pt-3 space-y-2"
                data-testid="fan-culture-investment-section"
              >
                {(() => {
                  const selectedCulture = normalizeFanCultureInvestment(state.fanCultureInvestment);
                  const activeCultureProfile = FAN_CULTURE_INVESTMENT_PROFILES[selectedCulture];
                  const isRes = isReserveClub(state.club.name);
                  const cMult = getCountryMult(state.club.country || 'GER');
                  const activeCostK = getFanCultureInvestmentCostK(
                    selectedCulture,
                    state.club.tier || 5,
                    state.club.country || 'GER',
                    isRes,
                    cMult
                  );
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[#18191F]">
                          Fan Culture Investment
                        </h4>
                        <span
                          className="text-[10px] font-extrabold text-[#18191F] tabular-nums shrink-0"
                          data-testid="fan-culture-investment-active-cost"
                        >
                          {activeCostK > 0
                            ? `${formatMoney(activeCostK, state.club.country)}/yr`
                            : 'Included'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {FAN_CULTURE_INVESTMENT_LEVELS.map((lvl) => {
                          const prof = FAN_CULTURE_INVESTMENT_PROFILES[lvl];
                          const costK = getFanCultureInvestmentCostK(
                            lvl,
                            state.club.tier || 5,
                            state.club.country || 'GER',
                            isRes,
                            cMult
                          );
                          const isActive = selectedCulture === lvl;
                          const costText =
                            costK > 0
                              ? `${formatMoney(costK, state.club.country)}/yr`
                              : lvl === 'minimal'
                              ? 'Low-Key'
                              : 'Baseline';
                          return (
                            <button
                              key={lvl}
                              type="button"
                              data-testid={`fan-culture-investment-${lvl}`}
                              aria-pressed={isActive}
                              onClick={() => onSelectFanCultureInvestment(lvl)}
                              className={`px-2.5 py-2 rounded-xl border text-left cursor-pointer ${
                                isActive
                                  ? 'bg-[#18191F] text-white border-[#18191F] shadow-xs'
                                  : 'bg-[#F6F5F1] text-[#18191F] border-[#E6E3DC] hover:border-[#18191F]'
                              }`}
                            >
                              <div className="text-[11px] font-extrabold leading-tight truncate">
                                {prof.shortLabel}
                              </div>
                              <div
                                className={`text-[10px] font-bold mt-0.5 tabular-nums truncate ${
                                  isActive ? 'text-amber-300' : 'text-[#6B7280]'
                                }`}
                              >
                                {costText}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-[#6B7280] leading-snug">
                        {activeCultureProfile.summary}
                        {activeCultureProfile.attendanceLiftPct > 0
                          ? ` · +${activeCultureProfile.attendanceLiftPct}% demand & +${Math.round((activeCultureProfile.fanGrowthMult - 1) * 100)}% fan growth.`
                          : activeCultureProfile.attendanceLiftPct < 0
                          ? ` · ${activeCultureProfile.attendanceLiftPct}% demand.`
                          : '.'}
                      </p>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Integrated Fan Section Scaling (Away 5%-15% & Country-Applicable Ultras Curva) */}
            {hasFanSectionScalers && (
              <div
                className="border-t border-[#EAE7E0] pt-3.5 space-y-3"
                data-testid="infra-fan-allocations-grid"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold text-[#18191F]">Fan Section Scaling</h4>
                    <div className="text-[10px] font-semibold text-[#6B7280] tabular-nums truncate">
                      <span>Home {homeSeatedPctForBar}%</span>
                      {fanAllocPolicy.ultrasAllocationAllowed && (
                        <span> · Ultras {activeUltrasAllocPct}%</span>
                      )}
                      {fanAllocPolicy.awaySectionAllowed && (
                        <span> · Away {activeAwayAllocPct}%</span>
                      )}
                    </div>
                  </div>
                  <div
                    className="h-1.5 w-full rounded-full bg-[#EAE7E0] overflow-hidden flex"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#CBC6BA] transition-all duration-150"
                      style={{ width: `${homeSeatedPctForBar}%` }}
                    />
                    {fanAllocPolicy.ultrasAllocationAllowed && (
                      <div
                        className="h-full bg-[#18191F] transition-all duration-150"
                        style={{ width: `${ultrasPctForBar}%` }}
                      />
                    )}
                    {fanAllocPolicy.awaySectionAllowed && (
                      <div
                        className="h-full bg-sky-600 transition-all duration-150"
                        style={{ width: `${awayPctForBar}%` }}
                      />
                    )}
                  </div>
                </div>

                {fanAllocPolicy.awaySectionAllowed && (
                  <div className="space-y-1.5" data-testid="infra-away-allocation-card">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                        <span className="w-2 h-2 rounded-xs bg-sky-600 shrink-0" aria-hidden="true" />
                        <span className="text-[11px] font-extrabold text-[#18191F] whitespace-nowrap">
                          Away Section
                        </span>
                        <span className="text-[10px] font-medium text-[#6B7280] whitespace-nowrap">
                          · {awayAllocMeta.badge}
                        </span>
                        {fanAllocPolicy.awayAlwaysStanding && (
                          <span className="text-[10px] font-semibold text-sky-700 whitespace-nowrap">
                            · Standing Terrace
                          </span>
                        )}
                      </div>
                      <span
                        className="text-[11px] font-black text-[#18191F] tabular-nums shrink-0"
                        data-testid="infra-away-allocation-value"
                      >
                        {activeAwayAllocPct}% · ~{formatNum(awayAllocSeats)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums w-5">
                        {fanAllocPolicy.awayMinPct}%
                      </span>
                      <input
                        type="range"
                        min={fanAllocPolicy.awayMinPct}
                        max={fanAllocPolicy.awayMaxPct}
                        step={1}
                        value={activeAwayAllocPct}
                        aria-label="Away Section Allocation percentage"
                        data-testid="infra-away-allocation-slider"
                        onChange={(e) => onSelectAwaySectionAllocation?.(Number(e.target.value))}
                        className="flex-1 h-1.5 accent-[#18191F] cursor-pointer"
                      />
                      <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums w-6 text-right">
                        {fanAllocPolicy.awayMaxPct}%
                      </span>
                      <div className="flex items-center gap-1 shrink-0 ml-1">
                        {[5, 10, 15].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            data-testid={`infra-away-allocation-preset-${preset}`}
                            onClick={() => onSelectAwaySectionAllocation?.(preset)}
                            className={`min-h-[28px] min-w-[34px] px-2 py-1 rounded-lg text-[10px] font-extrabold tabular-nums transition cursor-pointer border whitespace-nowrap ${
                              activeAwayAllocPct === preset
                                ? 'bg-[#18191F] border-[#18191F] text-white'
                                : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] border-[#E6E3DC] text-[#4B5563]'
                            }`}
                          >
                            {preset}%
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-[10px] text-[#6B7280] leading-snug">
                      {fanAllocPolicy.awayAlwaysStanding
                        ? `${awayAllocMeta.effectText}. Always safe-standing terracing in this country.`
                        : awayAllocMeta.effectText}
                    </p>
                  </div>
                )}

                {fanAllocPolicy.ultrasAllocationAllowed && (
                  <div
                    className={`space-y-1.5 ${
                      fanAllocPolicy.awaySectionAllowed ? 'pt-2.5 border-t border-[#F0EDE6]' : ''
                    }`}
                    data-testid="infra-ultras-allocation-card"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                        <span className="w-2 h-2 rounded-xs bg-[#18191F] shrink-0" aria-hidden="true" />
                        <span className="text-[11px] font-extrabold text-[#18191F] whitespace-nowrap">
                          Ultras Curva
                        </span>
                        <span className="text-[10px] font-medium text-[#6B7280] whitespace-nowrap">
                          · {ultrasAllocMeta.badge}
                        </span>
                      </div>
                      <span
                        className="text-[11px] font-black text-[#18191F] tabular-nums shrink-0"
                        data-testid="infra-ultras-allocation-value"
                      >
                        {activeUltrasAllocPct}% · ~{formatNum(ultrasAllocSeats)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums w-5">
                        {fanAllocPolicy.ultrasMinPct}%
                      </span>
                      <input
                        type="range"
                        min={fanAllocPolicy.ultrasMinPct}
                        max={fanAllocPolicy.ultrasMaxPct}
                        step={1}
                        value={activeUltrasAllocPct}
                        aria-label="Ultras Allocation percentage"
                        data-testid="infra-ultras-allocation-slider"
                        onChange={(e) => onSelectUltrasSectionAllocation?.(Number(e.target.value))}
                        className="flex-1 h-1.5 accent-[#18191F] cursor-pointer"
                      />
                      <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums w-6 text-right">
                        {fanAllocPolicy.ultrasMaxPct}%
                      </span>
                      <div className="flex items-center gap-1 shrink-0 ml-1">
                        {[
                          { id: 'min', pct: fanAllocPolicy.ultrasMinPct },
                          { id: 'default', pct: fanAllocPolicy.ultrasDefaultPct },
                          { id: 'max', pct: fanAllocPolicy.ultrasMaxPct },
                        ].map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`infra-ultras-allocation-preset-${preset.id}`}
                            onClick={() => onSelectUltrasSectionAllocation?.(preset.pct)}
                            className={`min-h-[28px] min-w-[34px] px-2 py-1 rounded-lg text-[10px] font-extrabold tabular-nums transition cursor-pointer border whitespace-nowrap ${
                              activeUltrasAllocPct === preset.pct
                                ? 'bg-[#18191F] border-[#18191F] text-white'
                                : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] border-[#E6E3DC] text-[#4B5563]'
                            }`}
                          >
                            {preset.pct}%
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-[10px] text-[#6B7280] leading-snug">
                      {ultrasAllocMeta.effectText}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ROW 2 · LEFT (Club Facilities — aligns top & bottom flush with Increase Stadium Size & New Stadium) */}
        <div className={`${showMobileGroup('infra_expand') ? 'flex' : 'hidden'} order-4 lg:order-none lg:col-start-1 lg:col-span-5 lg:row-start-2 lg:flex flex-col h-full`}>
          <div
            className="editorial-card p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 flex-1 h-full"
            data-testid="club-facilities-card"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-extrabold text-[#18191F]">Club Facilities</h3>
                <p className="text-[10px] text-[#6B7280]">
                  Youth Academy campus & Sports Science Center upgrades.
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#6B7280] tabular-nums">
                {Math.max(
                  state.facilitiesUpgradedThisSeason || 0,
                  (state.stadiumExpandedThisSeason || 0) +
                    (state.academyUpgradedThisSeason || 0) +
                    (state.medicalUpgradedThisSeason || 0)
                )}/2 this yr
              </span>
            </div>

            {(() => {
              const acadOps = resolveAcademyOperations({
                academyLevel: state.club.academyLevel || 1,
                investment: state.academyInvestment,
                scoutingDialPct: state.academyScoutingDial,
                year: state.year,
                clubId: state.club.id ?? state.club.name,
                existingIntakeYear: state.academyIntakeYear,
                existingIntakeCycle: state.academyIntakeCycle,
                coach: state.currentCoach,
                clubIdentity: state.clubIdentity,
                hasTalentscoutSkill: (state.managerSkills || []).includes('talentscout'),
              });
              const medOps = resolveMedicalOperations({
                medicalLevel: state.club.medicalLevel || 1,
                investment: state.medicalInvestment,
                tactic: state.tactic || 'Total Football',
                tacticalTempo: state.tacticalTempo,
                tacticalPressing: state.tacticalPressing,
                activeFronts: 2 + (state.euroStatus ? 1 : 0),
                squadSize: state.club.squadSize ?? 24,
                squadAvgAge: state.squadAvgAge ?? 25.8,
                cmoLevel: state.executiveStaff?.cmoLevel ?? 0,
                trainingComplexLevel: state.campusUpgrades?.trainingComplex ?? 0,
              });
              return (
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  <button
                    type="button"
                    onClick={onOpenAcademyModal}
                    className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer flex flex-col justify-between gap-2 h-full"
                  >
                    <ClubCampus3D
                      scene="facility_academy"
                      club={state.club}
                      academyLevel={state.club.academyLevel || 1}
                    />
                    <div>
                      <div className="text-xs font-extrabold text-[#18191F] truncate">
                        {acadOps.tierLabel}
                      </div>
                      <div className="text-[10px] font-semibold text-[#6B7280] tabular-nums truncate">
                        {acadOps.intakeLabel} · {acadOps.starChancePct}% odds
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenMedicalModal}
                    className="editorial-well p-2.5 text-left hover:border-[#18191F] transition cursor-pointer flex flex-col justify-between gap-2 h-full"
                  >
                    <ClubCampus3D
                      scene="facility_medical"
                      club={state.club}
                      medicalLevel={state.club.medicalLevel || 1}
                    />
                    <div>
                      <div className="text-xs font-extrabold text-[#18191F] truncate">
                        {medOps.tierLabel}
                      </div>
                      <div className="text-[10px] font-semibold text-[#6B7280] tabular-nums truncate">
                        {medOps.loadStatus} · -{medOps.injuryRiskReductionPct}% risk
                      </div>
                    </div>
                  </button>
                </div>
              );
            })()}

            {onOpenCampusUpgrades && (() => {
              const norm = normalizeCampusUpgrades(state.campusUpgrades);
              const fx = getCampusUpgradeEffects(norm);
              const builtLevels = norm.trainingComplex + norm.greenSolarCampus + norm.heritagePlaza;
              const isTierLocked = (state.club.tier || 1) > 3;
              const summaryParts: string[] = [];
              if (fx.upkeepReductionPct > 0) summaryParts.push(`-${fx.upkeepReductionPct}% Upkeep`);
              if (fx.commercialRevenueBonusPct > 0) summaryParts.push(`+${fx.commercialRevenueBonusPct}% Rev`);
              if (fx.injuryReductionPct > 0) summaryParts.push(`-${fx.injuryReductionPct}% Wear`);
              return (
                <button
                  type="button"
                  data-testid="venue-campus-upgrades-btn"
                  onClick={onOpenCampusUpgrades}
                  className="w-full rounded-2xl px-3 py-2.5 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 transition cursor-pointer flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#18191F] truncate">
                        3D Campus Upgrades
                      </span>
                      <span className="text-[10px] font-bold text-emerald-800 tabular-nums shrink-0">
                        {builtLevels}/6
                      </span>
                    </div>
                    <div className="text-[10px] font-medium text-[#4B5563] truncate mt-0.5">
                      {isTierLocked
                        ? 'Unlocks at Tier 3+ · Training, Solar ESG & Museum'
                        : summaryParts.length > 0
                        ? summaryParts.join(' · ')
                        : 'Solar microgrid, Heritage museum & Training dome'}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[#18191F] text-white text-[10px] font-bold shrink-0 whitespace-nowrap">
                    {isTierLocked ? 'View' : builtLevels >= 6 ? 'Built' : 'Expand'}
                  </span>
                </button>
              );
            })()}
          </div>
        </div>

        {/* ROW 1 · RIGHT (3D Stadium Studio — aligns Row 1 top & bottom flush with Left) */}
        <div className="order-1 lg:order-none lg:col-start-6 lg:col-span-7 lg:row-start-1 flex flex-col h-full">
          <div className="editorial-card p-3.5 sm:p-4 flex flex-col gap-3 flex-1 h-full">
            {/* Clean 1-line Studio Header: Title + Unboxed Capacity + Primary Venue Actions */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-0.5 shrink-0"
              data-testid="infra-capacity-preview-bar"
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xs font-extrabold text-[#18191F]">
                  3D Stadium Studio
                </span>
                <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                  {infraPreviewCap
                    ? `Preview · ${formatNum(infraPreviewCap)} seats`
                    : `${formatNum(maxAtt)} seats`}
                </span>
                <button
                  type="button"
                  data-testid="venue-header-condition-pill"
                  onClick={() => {
                    setMobileSubTab('design');
                    requestAnimationFrame(() => {
                      document.getElementById('venue-condition-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    });
                  }}
                  className={`min-h-[28px] px-2.5 py-1 rounded-lg border text-[10px] font-extrabold tabular-nums transition cursor-pointer whitespace-nowrap inline-flex items-center ${venueStatusMeta.headerPill}`}
                >
                  {venueStatusMeta.shortLabel} · {venueCondition}%
                </button>
                {infraPreviewCap !== null && (
                  <button
                    type="button"
                    onClick={() => setInfraPreviewCap(null)}
                    className="text-[10px] font-bold text-[#18191F] underline underline-offset-2 hover:opacity-75 transition cursor-pointer"
                  >
                    Actual
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="infra-vip-hospitality-btn"
                  onClick={() => {
                    if (onToggleVipHospitality) {
                      onToggleVipHospitality();
                    } else {
                      onSelectStadiumPolicy(selectedPolicy === 'commercial' ? 'balanced' : 'commercial');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    vipSuitesShown
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] text-[#18191F] border border-[#E6E3DC]'
                  }`}
                >
                  <i className="fa-solid fa-champagne-glasses text-[10px]" />
                  <span>{vipSuitesShown ? 'VIP Active' : 'Add VIP Suites'}</span>
                </button>

                <button
                  type="button"
                  data-testid="infra-increase-size-btn"
                  onClick={onOpenStadiumModal}
                  disabled={isReserveClub(state.club.name)}
                  className="px-3 py-1.5 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] disabled:opacity-50 text-white text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap"
                >
                  + Expand Stands
                </button>
              </div>
            </div>

            {/* Hero 3D Stadium Viewport First — Uncluttered Visual Anchor */}
            <div className="flex-1 flex flex-col min-h-0">
              <StadiumBowl3D
                club={state.club}
                namingRights={state.stadiumNamingRights}
                pitchDesignId={state.pitchDesign}
                stadiumStyle={pendingRemodelStyle ?? state.stadiumStyle}
                stadiumBlueprintId={pendingRemodelBlueprintId ?? state.stadiumBlueprintId}
                roofType={state.stadiumRoofType}
                roofMaterial={state.stadiumRoofMaterial}
                floodlightType={state.stadiumFloodlightType}
                scoreboardType={state.stadiumScoreboardType}
                stadiumColor={state.stadiumColor}
                stadiumSecondaryColor={state.stadiumSecondaryColor}
                stadiumSeatPattern={state.stadiumSeatPattern}
                ultrasStandingSection={state.ultrasStandingSection}
                stadiumSectionSeating={state.stadiumSectionSeating}
                awaySectionAllocationPct={state.awaySectionAllocationPct}
                ultrasSectionAllocationPct={state.ultrasSectionAllocationPct}
                stadiumPolicy={selectedPolicy}
                fanCultureInvestment={normalizeFanCultureInvestment(state.fanCultureInvestment)}
                vipHospitalityActive={vipSuitesShown}
                attendance={0}
                capacity={infraPreviewCap ?? maxAtt}
                emptyBowl={true}
                isLive={false}
                isModActive={isModActive}
                activeSponsorName={effectiveSponsorName}
                cameraAngle={cameraAngle}
                onCameraChange={onCameraChange}
                trophiesWon={totalTrophiesCount}
                stadiumCondition={state.stadiumCondition}
                isExpansionShowcase={Boolean(infraPreviewCap && infraPreviewCap > maxAtt)}
              />
            </div>

            {/* Smart Tabbed Stadium Configurator Dock (1 Focused Category at a Time) */}
            <div className="shrink-0">
              <ChunkErrorBoundary label="StadiumConfiguratorDock" fallback={null}>
                <React.Suspense
                  fallback={
                    <div className="editorial-card p-4 text-center text-[11px] font-semibold uppercase tracking-widest text-[#6B7280]">
                      Loading Stadium Studio controls…
                    </div>
                  }
                >
              <StadiumConfiguratorDock
                club={state.club}
                budget={state.budget}
                maxAtt={maxAtt}
                isModActive={isModActive}
                stadiumStyle={state.stadiumStyle}
                stadiumBlueprintId={state.stadiumBlueprintId}
                unlockedStadiumStyles={state.unlockedStadiumStyles}
                unlockedStadiumBlueprints={state.unlockedStadiumBlueprints}
                roofType={state.stadiumRoofType}
                roofMaterial={state.stadiumRoofMaterial}
                floodlightType={state.stadiumFloodlightType}
                scoreboardType={state.stadiumScoreboardType}
                stadiumColor={state.stadiumColor}
                stadiumSecondaryColor={state.stadiumSecondaryColor}
                stadiumSeatPattern={state.stadiumSeatPattern}
                ultrasStandingSection={state.ultrasStandingSection}
                stadiumSectionSeating={state.stadiumSectionSeating}
                awaySectionAllocationPct={state.awaySectionAllocationPct}
                ultrasSectionAllocationPct={state.ultrasSectionAllocationPct}
                infraPreviewCap={infraPreviewCap}
                pendingRemodelStyle={pendingRemodelStyle}
                pendingRemodelBlueprintId={pendingRemodelBlueprintId}
                onSelectStadiumStyle={onSelectStadiumStyle}
                onSelectStadiumBlueprint={onSelectStadiumBlueprint}
                onSelectStadiumRoof={onSelectStadiumRoof}
                onSelectStadiumRoofMaterial={onSelectStadiumRoofMaterial}
                onSelectStadiumFloodlight={onSelectStadiumFloodlight}
                onSelectStadiumScoreboard={onSelectStadiumScoreboard}
                onSelectStadiumColor={onSelectStadiumColor}
                onSelectStadiumSeatPattern={onSelectStadiumSeatPattern}
                onToggleUltrasStandingSection={onToggleUltrasStandingSection}
                onChangeStandSectionSeating={onChangeStandSectionSeating}
                onSetAllStandSections={onSetAllStandSections}
                onSelectAwaySectionAllocation={onSelectAwaySectionAllocation}
                onSelectUltrasSectionAllocation={onSelectUltrasSectionAllocation}
                onChangePreviewCap={setInfraPreviewCap}
                onChangePendingRemodel={setPendingRemodelStyle}
                onChangePendingBlueprint={setPendingRemodelBlueprintId}
              />
                </React.Suspense>
              </ChunkErrorBoundary>
            </div>
          </div>
        </div>

        {/* ROW 2 · RIGHT (Increase Stadium Size & VIP + New Stadium Complex — aligns flush with Club Facilities) */}
        <div className={`${showMobileGroup('infra_expand') ? 'grid' : 'hidden'} order-3 lg:order-none lg:col-start-6 lg:col-span-7 lg:row-start-2 lg:grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch h-full`}>
            {/* Increase Stadium Size & VIP Hospitality Suites */}
            <div className="editorial-card p-3.5 sm:p-4 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#18191F]">
                    Increase Stadium Size &amp; VIP
                  </h3>
                  <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                    From {formatMoney(baseExpandCost)}
                  </span>
                </div>
                <div className="text-[11px] text-[#6B7280] mt-2">Current seating bowl</div>
                <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                  {formatNum(maxAtt)} / 150,000
                </div>
                <p className="text-xs text-[#6B7280] mt-2 leading-relaxed">
                  Add tiered seating stands &amp; luxury VIP Executive Hospitality suites (+18% Matchday Cash) directly reflected in the empty 3D stadium.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  type="button"
                  data-testid="infra-add-vip-suites-btn"
                  onClick={() => {
                    if (onToggleVipHospitality) {
                      onToggleVipHospitality();
                    } else {
                      onSelectStadiumPolicy(selectedPolicy === 'commercial' ? 'balanced' : 'commercial');
                    }
                  }}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold transition cursor-pointer border ${
                    vipSuitesShown
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-[#F6F5F1] hover:bg-[#EAE7E0] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  {vipSuitesShown ? 'VIP Suites Active' : 'Add VIP Suites'}
                </button>
                <button
                  type="button"
                  onClick={onOpenStadiumModal}
                  disabled={isReserveClub(state.club.name)}
                  className="py-2.5 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer"
                >
                  {isReserveClub(state.club.name) ? 'Locked' : 'Expand Stands'}
                </button>
              </div>
            </div>

            {/* New Stadium Complex */}
            <div className="editorial-card p-3.5 sm:p-4 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#18191F]">New Stadium Complex</h3>
                  <span className="text-[11px] font-semibold text-[#6B7280]">10–25 yr credit</span>
                </div>
                <div className="text-[11px] text-[#6B7280] mt-2">Landmark capacity ceiling</div>
                <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
                  Up to 150,000
                </div>
                <p className="text-xs text-[#6B7280] mt-2 leading-relaxed">
                  Commission a modern multi-tier championship arena with wrap-around VIP skyboxes via treasury or long-term credit (+10 Club Impact).
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewBuildModal}
                disabled={isReserveClub(state.club.name)}
                className="w-full mt-4 py-2.5 px-4 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] disabled:opacity-50 text-[#18191F] text-xs font-extrabold transition cursor-pointer"
              >
                {isReserveClub(state.club.name) ? 'Parent Venue Controlled' : 'Commission New Stadium'}
              </button>
            </div>
        </div>

        {/* ROW 3 · FULL WIDTH: 365-Day Non-Matchday Arena Events */}
        {(() => {
          const isRes = isReserveClub(state.club.name);
          const alreadyBooked = state.arenaEventBookedYear === state.year;
          const arenaEvents = getNonMatchdayArenaEvents({
            stadiumCap: state.club.stadium || 10000,
            country: state.club.country || 'GER',
            tier: state.club.tier || 1,
            isReserve: isRes,
            clubName: state.club.name,
          });
          return (
            <div className={`${showMobileGroup('infra_expand') ? 'block' : 'hidden'} lg:block order-5 lg:order-none lg:col-span-12 editorial-card p-3.5 sm:p-4`} data-testid="infra-arena-events-section">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#18191F]">365-Day Non-Matchday Arena Events</h3>
                  <p className="text-[11px] text-[#6B7280]">
                    {isRes
                      ? 'Reserve teams do not control stadium commercial event bookings.'
                      : alreadyBooked
                      ? `Booked for ${state.year}: ${state.lastArenaEventName || 'Major Arena Event'} (1 booking per season).`
                      : 'Monetize your stadium during off-season & international breaks with major non-football events (1/season).'}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                  {formatNum(maxAtt)} Seats · {alreadyBooked ? 'Booked' : '1 Slot Open'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {arenaEvents.map((ev) => {
                  const isBookedEvent =
                    alreadyBooked &&
                    (state.lastArenaEventId === ev.id || state.lastArenaEventName === ev.title);
                  const locked = isRes || alreadyBooked || !ev.unlocked;
                  return (
                    <div key={ev.id} className="editorial-well p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#18191F] flex items-center gap-1.5">
                            <i className={`fa-solid ${ev.icon} text-[#4B5563] text-[11px]`}></i>
                            {ev.title}
                          </span>
                          <span className="text-xs font-black text-emerald-700 font-mono tabular-nums shrink-0">
                            +{formatMoney(ev.revenueK)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B7280] mt-1 leading-snug">
                          {isBookedEvent && ev.id === 'international_showcase' && state.lastArenaEventName
                            ? `Drawn fixture: ${state.lastArenaEventName}`
                            : ev.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6E3DC]">
                        <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums">
                          {ev.unlocked ? `Req: ${formatNum(ev.minCapacity)}+` : `Needs ${formatNum(ev.minCapacity)} seats`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isBookedEvent && onViewArenaEvent3D && (
                            <button
                              type="button"
                              onClick={() => onViewArenaEvent3D(ev.id)}
                              data-testid={`view-3d-arena-event-${ev.id}`}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-[#18191F] hover:bg-[#2A2C35] text-white transition cursor-pointer flex items-center gap-1"
                            >
                              <i className="fa-solid fa-cube text-[10px]"></i>
                              View 3D
                            </button>
                          )}
                          {onBookArenaEvent && !isBookedEvent && (
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => onBookArenaEvent(ev.id)}
                              data-testid={`book-arena-event-${ev.id}`}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                                locked
                                  ? 'bg-[#EFECE4] text-[#9A9890] cursor-not-allowed'
                                  : 'bg-[#18191F] hover:bg-[#2A2C35] text-white'
                              }`}
                            >
                              {alreadyBooked ? 'Slot Used' : ev.unlocked ? 'Host Event' : 'Too Small'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // =========================================================================
  // 5. BOARD & MANAGER TAB (3-Column Flush Aligned + Dedicated Club Identity & Kit Studio Section)
  // =========================================================================
  const homePatternLabel =
    KIT_PATTERN_PRESETS.find((p) => p.id === clubKit.home.pattern)?.label || 'Classic Solid';
  const awayPatternLabel =
    KIT_PATTERN_PRESETS.find((p) => p.id === clubKit.away.pattern)?.label || 'Center Stripe';
  const homeSponsorSummary = resolveKitSponsorDisplay(
    clubKit.home,
    effectiveSponsorName,
    state.club.name
  );
  const awaySponsorSummary = resolveKitSponsorDisplay(
    clubKit.away,
    effectiveSponsorName,
    state.club.name
  );

  return (
    <div className="space-y-4">
      {renderMobileSubTabBar()}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" data-testid="board-3col-grid">
      {/* ROW 1 · LEFT (Manager Overview) */}
      <div className={`${showMobileGroup('board_mandate') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
        <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <ClubLogo club={state.club} size={28} isModActive={isModActive} className="w-7 h-7 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#18191F]">Manager Overview</div>
                  <div className="text-[10px] font-bold text-[#6B7280] uppercase truncate">
                    {state.managerName || 'Director'}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                Yr {state.seasonCount || (state.history?.length || 0) + 1}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Career win rate</div>
                <div className="text-base font-black text-[#18191F] tabular-nums mt-0.5">
                  {state.totals?.matches
                    ? `${Math.round(((state.totals.wins || 0) / state.totals.matches) * 100)}%`
                    : `${snapshotStats.winRate}%`}
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Mode / Profile</div>
                <div className="text-xs font-extrabold text-[#18191F] mt-1">
                  {state.mode
                    ? state.mode.charAt(0).toUpperCase() + state.mode.slice(1)
                    : 'Standard'}
                </div>
              </div>
            </div>

            <div className="editorial-well p-2.5 mt-2">
              <div className="flex items-center justify-between text-[10px] text-[#6B7280]">
                <span>Current board mandate</span>
                <span className="font-bold text-[#18191F]">Tier {state.club.tier}</span>
              </div>
              <div className="text-xs font-extrabold text-[#18191F] mt-1 truncate">
                {state.boardVision?.title || 'League Consolidation & Growth'}
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#6B7280] mt-2 pt-1.5 border-t border-[#E6E3DC]">
                <span>Seasons completed</span>
                <span className="font-bold text-[#18191F] tabular-nums">
                  {(state.history || []).length}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-3 gap-1.5 mt-3">
              <button
                type="button"
                onClick={onOpenManagerProfile}
                className="col-span-2 py-2 px-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
              >
                Manager Dossier
              </button>
              <button
                type="button"
                data-testid="board-prestige-btn"
                onClick={onOpenPrestige || onOpenBoardMandate}
                className="py-2 px-2 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
              >
                Prestige
              </button>
            </div>

            <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#E6E3DC] text-xs font-bold">
              <button
                type="button"
                onClick={onOpenClubProfile}
                className="text-[#4B5563] hover:text-[#18191F] cursor-pointer"
              >
                Club Heritage →
              </button>
              <button
                type="button"
                onClick={onResign}
                className="text-rose-700 hover:underline cursor-pointer"
              >
                Resign Post
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2 · LEFT (Club Impact — aligns top & bottom flush with Row 2) */}
      <div className={`${showMobileGroup('board_impact') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-1 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
        <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#18191F]">Club Impact</h3>
              <button
                type="button"
                onClick={onOpenShields || onOpenClubImpact}
                className="text-[11px] font-bold text-[#6B7280] hover:text-[#18191F] tabular-nums cursor-pointer"
              >
                {shields} shield{shields === 1 ? '' : 's'} →
              </button>
            </div>
            <div className="text-[11px] text-[#6B7280] mt-2">Board standing score</div>
            <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
              {state.clubImpactScore ?? 50} <span className="text-sm font-bold text-[#6B7280]">/ 100</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EAE7E0] overflow-hidden mt-2">
              <div
                className="h-full bg-[#EA580C] rounded-full"
                style={{ width: `${Math.min(100, Math.max(8, state.clubImpactScore ?? 50))}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Trophy count</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  {totalTrophiesCount} total
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Current Rank</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  #{userRank} · Tier {state.club.tier}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenManagerProfile}
              className="w-full mt-2.5 px-3 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] flex items-center justify-between text-xs transition cursor-pointer"
            >
              <span className="font-semibold text-[#4B5563]">Legacy Milestones</span>
              <span className="font-extrabold text-amber-800 tabular-nums">
                {legacyMilestoneSummary.unlockedCount} / {legacyMilestoneSummary.totalCount} →
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenClubImpact}
            className="w-full mt-4 py-2.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
          >
            Open Club Impact
          </button>
        </div>
      </div>

      {/* ROW 1 · CENTER (3D Boardroom) */}
      <div className={`${showMobileGroup('board_room') ? 'flex' : 'hidden'} order-1 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-1 lg:flex flex-col h-full`}>
        <ClubCampus3D
          scene="boardroom"
          club={state.club}
          managerName={state.managerName || 'Director'}
          archetypeLabel={state.mode || 'Standard'}
          clubImpactScore={state.clubImpactScore ?? 50}
          boardConfidence={state.clubImpactScore ?? 50}
          hasUltimatum={Boolean(state.boardWarning)}
          activeRareStadiumEvent={state.activeRareStadiumEvent}
          shieldsCount={shields}
          roadmapGoalsDone={roadmapDone}
          roadmapGoalsTotal={roadmapTotal}
          skillPoints={state.skillPoints || 0}
          trophyCount={totalTrophiesCount}
          isModActive={isModActive}
          primaryActionLabel="Board Mandate"
          secondaryActionLabel="Dossier"
          onPrimaryAction={onOpenBoardMandate}
          onSecondaryAction={onOpenManagerProfile}
        />
      </div>

      {/* ROW 2 · CENTER (Board Roadmap + Manager Skills — aligns flush with Row 2) */}
      <div className={`${showMobileGroup('board_mandate') ? 'grid' : 'hidden'} order-1 lg:order-none lg:col-start-4 lg:col-span-6 lg:row-start-2 lg:grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch h-full`}>
        <div className="editorial-card p-4 sm:p-5 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#18191F]">Board Roadmap</h3>
              <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                {state.boardVision?.startYear || state.year}–
                {(state.boardVision?.startYear || state.year) + (state.boardVision?.durationYears || 3)}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-1 truncate">
              {state.boardVision?.title || 'Long-Term Club Vision'}
            </p>
            <div className="text-2xl font-black text-[#18191F] tabular-nums mt-2">
              {roadmapDone} / {roadmapTotal} Goals
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Confidence</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  {state.clubImpactScore ?? 50}%
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Next reward</div>
                <div className="text-xs font-extrabold text-amber-700 mt-0.5">
                  +{state.boardVision?.reward?.skillPointsBonus || 15} DP
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenBoardMandate}
            className="w-full mt-4 py-2.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-extrabold transition cursor-pointer"
          >
            Open Board Roadmap
          </button>
        </div>

        <div className="editorial-card p-4 sm:p-5 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#18191F]">Manager Skills</h3>
              <span className="text-[11px] font-extrabold text-[#18191F] tabular-nums">
                {state.skillPoints || 0} DP
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-1">Unlocked executive perks</p>
            <div className="text-2xl font-black text-[#18191F] tabular-nums mt-2">
              {(state.managerSkills || []).length} / {Object.keys(MANAGER_SKILLS).length}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Unspent points</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  {state.skillPoints || 0} DP
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Status</div>
                <div className="text-xs font-extrabold text-emerald-700 mt-0.5">
                  {(state.managerSkills || []).length > 0 ? 'Perks Active' : 'Unlockable'}
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenManagerSkills}
            className="w-full mt-4 py-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-extrabold transition cursor-pointer"
          >
            Open Manager Skills
          </button>
        </div>
      </div>

      {/* ROW 1 · RIGHT (Media Impact — aligns flush with Boardroom 3D & Manager Overview) */}
      <div className={`${showMobileGroup('board_office') ? 'flex' : 'hidden'} order-2 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-1 lg:flex flex-col h-full`}>
        <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#18191F]">Media Impact</h3>
              <span
                className={`text-[11px] font-bold ${
                  (state.mediaPressure ?? 15) >= 65
                    ? 'text-rose-700'
                    : (state.mediaPressure ?? 15) >= 40
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {(state.mediaPressure ?? 15) >= 65
                  ? 'Crisis Heat'
                  : (state.mediaPressure ?? 15) >= 40
                  ? 'Under Scrutiny'
                  : 'Calm'}
              </span>
            </div>
            <div className="text-[11px] text-[#6B7280] mt-2">Press scrutiny level</div>
            <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
              {state.mediaPressure ?? 15} <span className="text-sm font-bold text-[#6B7280]">/ 100</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Board patience</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  {Math.min(100, Math.max(0, state.clubImpactScore ?? 50))}%
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Narrative</div>
                <div className="text-xs font-extrabold text-[#18191F] truncate mt-0.5">
                  {(state.mediaPressure ?? 15) >= 60 ? 'Under Fire' : (state.mediaPressure ?? 15) >= 35 ? 'Watchful' : 'Stable'}
                </div>
              </div>
            </div>
            <div className="editorial-well p-2.5 mt-2 text-[10px] text-[#6B7280] leading-snug">
              {(state.mediaPressure ?? 15) >= 65
                ? 'High scrutiny amplifies every setback. Strong results or PR campaigns cool the press.'
                : 'Low scrutiny keeps dressing-room focus sharp and limits boardroom interference.'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenMediaHeat}
            className="w-full mt-3.5 py-2.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition cursor-pointer"
          >
            Open Press Room
          </button>
        </div>
      </div>

      {/* ROW 2 · RIGHT (Job Market — aligns top & bottom flush with Row 2) */}
      <div className={`${showMobileGroup('board_office') ? 'flex' : 'hidden'} order-3 lg:order-none lg:col-start-10 lg:col-span-3 lg:row-start-2 lg:flex flex-col h-full`}>
        <div className="editorial-card p-4 xl:p-5 flex-1 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#18191F]">Job Market</h3>
              <span className="text-[11px] font-semibold text-[#6B7280]">
                Tier {state.club.tier} Club
              </span>
            </div>
            <div className="text-[11px] text-[#6B7280] mt-2">Executive reputation</div>
            <div className="text-2xl font-black text-[#18191F] tabular-nums mt-0.5">
              {state.reputation ?? 50} <span className="text-sm font-bold text-[#6B7280]">/ 100</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">Career silverware</div>
                <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                  {state.totals?.trophies || 0} trophies
                </div>
              </div>
              <div className="editorial-well p-2.5">
                <div className="text-[10px] text-[#6B7280]">League appeal</div>
                <div className="text-xs font-extrabold text-[#18191F] mt-0.5">
                  {(state.reputation ?? 50) >= 75 ? 'Elite' : 'Growing'}
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenJobMarket}
            className="w-full mt-4 py-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-bold transition cursor-pointer"
          >
            Open Job Market
          </button>
        </div>
      </div>
      </div>

      {/* Club Governance, 3-Faction Boardroom Pulse, 5-Year Coefficients & Executive C-Suite */}
      {(() => {
        const clubCountry = state.club.country || 'GER';
        const governance = getClubGovernanceModel({
          country: clubCountry,
          clubName: state.club.name,
          ownership: state.ownership,
          isPublic: state.isPublic,
        });
        const factions = computeBoardroomFactions({
          boardConfidence: state.boardConfidence ?? 75,
          morale: state.club.morale ?? 80,
          netMarginK: financials.net,
          budgetK: state.budget,
          reputation: state.reputation ?? 50,
          stadiumPolicy: state.stadiumPolicy,
          governance,
        });
        const coeff = getNationCoefficientSummary(clubCountry, state.nationCoefficients);
        const cSuiteOffers = getCSuiteOffers(state.executiveStaff, state.club.tier || 1, clubCountry);

        return (
          <section
            className={`${showMobileGroup('board_office') ? 'block' : 'hidden'} lg:block editorial-card p-4 sm:p-5`}
            data-testid="board-governance-csuite-section"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left 5 cols: Governance Model + 3-Faction Pulse + 5-Year Nation Coefficient */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#18191F]">Governance &amp; Boardroom Pulse</h3>
                    <span className="text-[11px] font-bold text-[#4B5563]">{governance.shortLabel}</span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] mt-1 leading-snug">{governance.summary}</p>

                  <div className="space-y-2 mt-3">
                    {factions.map((f) => (
                      <div key={f.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#18191F]">{f.label}</span>
                          <span className="font-mono font-bold tabular-nums text-[#4B5563]">
                            {f.score}% · {f.status}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#EFECE4] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              f.score >= 70 ? 'bg-emerald-600' : f.score >= 45 ? 'bg-amber-500' : 'bg-rose-600'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, f.score))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="editorial-well p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      {coeff.region} 5-Yr Nation Coefficient
                    </div>
                    <div className="text-xs font-extrabold text-[#18191F] tabular-nums mt-0.5">
                      #{coeff.regionalRank} ({coeff.points.toFixed(1)} pts)
                      {coeff.hasExtraClSpot && (
                        <span className="text-emerald-700 ml-1.5">· +1 Extra Champions Berth</span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-[#6B7280] tabular-nums shrink-0">
                    #1 {coeff.leaderCountry} {coeff.leaderPoints.toFixed(1)}
                  </span>
                </div>
              </div>

              {/* Right 7 cols: C-Suite Executive Department Heads */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18191F]">Executive C-Suite Department Heads</h3>
                    <p className="text-[11px] text-[#6B7280]">
                      Delegate commercial yield, transfer scouting discounts, and squad fatigue prevention.
                    </p>
                  </div>
                  {(financials.cSuiteSalary || 0) > 0 && (
                    <span className="text-[11px] font-mono font-bold text-[#4B5563] tabular-nums">
                      Payroll -{formatMoney(financials.cSuiteSalary || 0)}/yr
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                  {cSuiteOffers.map((role) => {
                    const isMax = role.currentLevel >= role.maxLevel;
                    const canAfford = state.budget >= role.upgradeCostK;
                    const currentBenefit =
                      role.currentLevel > 0 ? role.levelBenefits[role.currentLevel - 1] : 'Vacant (Lv 0)';
                    const nextBenefit = !isMax ? role.levelBenefits[role.currentLevel] : 'Max Level';
                    return (
                      <div key={role.id} className="editorial-well p-3 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-extrabold text-[#18191F] flex items-center gap-1.5 truncate">
                              <i className={`fa-solid ${role.icon} text-[#4B5563] text-[11px]`}></i>
                              {role.shortTitle}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-[#6B7280] tabular-nums shrink-0">
                              Lv {role.currentLevel}/3
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-700 mt-1 leading-snug">
                            {currentBenefit}
                          </div>
                          {!isMax && (
                            <div className="text-[10px] text-[#6B7280] mt-0.5 leading-snug">
                              Next: {nextBenefit}
                            </div>
                          )}
                        </div>
                        {onHireCSuite && (
                          <button
                            type="button"
                            disabled={isMax || !canAfford}
                            onClick={() => onHireCSuite(role.id)}
                            className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer tabular-nums ${
                              isMax
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-not-allowed'
                                : !canAfford
                                ? 'bg-[#EFECE4] text-[#9A9890] cursor-not-allowed'
                                : 'bg-[#18191F] hover:bg-[#2A2C35] text-white'
                            }`}
                          >
                            {isMax
                              ? 'Elite Lv 3'
                              : `${role.currentLevel === 0 ? 'Hire' : 'Upgrade'} · ${formatMoney(role.upgradeCostK)}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Dedicated Optional Club Studio & Identity Section (Cleanly Aligned Full-Width Row Under Board) */}
      <section
        className={`${showMobileGroup('board_office') ? 'block' : 'hidden'} lg:block editorial-card p-5 sm:p-6`}
        data-testid="board-club-studio-section"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Club Identity Overview & Studio Actions */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 h-full">
            <div className="flex items-start gap-3.5 min-w-0">
              <ClubLogo
                club={state.club}
                size={48}
                isModActive={isModActive}
                className="w-12 h-12 shrink-0 drop-shadow-xs"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  {usingOfficialModKit ? 'Club Studio · Official Mod Kit' : 'Club Studio · Optional'}
                </div>
                <h3 className="text-base sm:text-lg font-black text-[#18191F] leading-tight truncate mt-0.5">
                  Club Identity &amp; Kit Designer
                </h3>
                <p className="text-xs text-[#6B7280] mt-1 leading-relaxed line-clamp-2">
                  {state.club.narrative?.trim()
                    ? state.club.narrative
                    : 'Personalize your club name, primary colors, crest, narrative vision, and live Home & Away matchday strips.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="board-customize-club-btn"
                onClick={onOpenCustomizeClub}
                className="py-2.5 px-3.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#18191F] text-xs font-extrabold transition cursor-pointer"
              >
                Customize Club
              </button>
              <button
                type="button"
                data-testid="board-kit-designer-btn"
                onClick={onOpenKitDesigner || onOpenCustomizeClub}
                className="py-2.5 px-3.5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-extrabold transition cursor-pointer"
              >
                Open Kit Designer
              </button>
            </div>
          </div>

          {/* Right: Live Home & Away Kit Showcase */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch h-full">
            <button
              type="button"
              onClick={onOpenKitDesigner || onOpenCustomizeClub}
              className="editorial-well p-3.5 text-left hover:border-[#18191F] transition cursor-pointer flex items-center gap-3.5 h-full"
            >
              <ClubKitPreview
                kit={clubKit.home}
                clubName={state.club.name}
                clubLogo={state.club.logo || undefined}
                sponsorName={effectiveSponsorName}
                className="w-16 h-24 shrink-0"
                showShadow={false}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Home Strip
                </div>
                <div className="text-sm font-black text-[#18191F] truncate mt-0.5">
                  {homePatternLabel}
                </div>
                <div className="text-[11px] text-[#6B7280] mt-1 truncate">
                  Sponsor: {homeSponsorSummary.visible ? homeSponsorSummary.label : 'None'}
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.home.primaryColor }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.home.secondaryColor }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.home.shortsColor }}
                  />
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenKitDesigner || onOpenCustomizeClub}
              className="editorial-well p-3.5 text-left hover:border-[#18191F] transition cursor-pointer flex items-center gap-3.5 h-full"
            >
              <ClubKitPreview
                kit={clubKit.away}
                clubName={state.club.name}
                clubLogo={state.club.logo || undefined}
                sponsorName={effectiveSponsorName}
                className="w-16 h-24 shrink-0"
                showShadow={false}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Away Strip
                </div>
                <div className="text-sm font-black text-[#18191F] truncate mt-0.5">
                  {awayPatternLabel}
                </div>
                <div className="text-[11px] text-[#6B7280] mt-1 truncate">
                  Sponsor: {awaySponsorSummary.visible ? awaySponsorSummary.label : 'None'}
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.away.primaryColor }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.away.secondaryColor }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: clubKit.away.shortsColor }}
                  />
                </div>
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
