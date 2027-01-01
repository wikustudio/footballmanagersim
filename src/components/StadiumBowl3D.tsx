import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  ActiveRareStadiumEvent,
  CameraAngle,
  Club,
  MatchdayOutcome,
  MatchPhase,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumNamingRightsDeal,
  StadiumPolicy,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
  TacticalPressing,
  TacticalTempo,
} from '../types';
import {
  MatchTimeOfDay,
  ShootoutChoreographyState,
  StadiumVenueMode,
  SupercupEligibility,
  computeLiveMatchChoreography,
  computeLiveSimTimeOfDay,
  computeMatchdayAwayTurnoutFactor,
  computeMatchTimeOfDay,
  computeSeatOccupancyProfile,
  computeStadiumArchitecture,
  estimateAwayVenueAttendance,
  evaluateStadiumSeatOccupancy,
  getClubCampusColors,
  getEffectiveStadiumName,
  getMatchPhaseForOutcome,
  getNextMatchTimeOfDay,
  getPitchDesign,
  resolveActiveStadiumVenueView,
  resolveClubStadiumStyle,
  resolveMatchdayHomeAndAwayFanColors,
} from '../engine/liveSimVisualEngine';
import { formatNum, isReserveClub } from '../data/gameConstants';
import { ClubLogo } from './ClubLogo';
import { JumbotronOverlaySpec, NightFlashSpot, StadiumLivePitchLayer } from './StadiumLivePitchLayer';
import { StadiumAtmosphereCanvas } from './StadiumAtmosphereCanvas';
import { probeWebGLSupport } from '../utils/webglProbe';
import {
  type GoalCelebrationSide,
  computeUltrasSectionTierScale,
  isCommercializedGoalLightShowAllowed,
  resolveLive3DGoalSide,
  resolveScorePillTone,
} from '../engine/stadiumWebGLCrowd';
import { buildStadiumAtmosphereScene } from '../engine/stadiumAtmosphereEngine';
import type { WorldCupAtmosphereConfig } from '../engine/stadiumWebGLBuilder';
import {
  getOfficialModClubSponsor,
  resolveEffectiveHomeKitVariant,
  resolveOpponentMatchKitVariant,
} from '../engine/clubKitEngine';
import type {
  StadiumWebGL3DHandle,
  StadiumWebGL3DProps,
  StadiumWebGLOrbitHudSnapshot,
} from './StadiumWebGL3D';
import { lazyNamedWithRetry } from '../utils/lazyWithRetry';

const StadiumWebGL3D = lazyNamedWithRetry<
  React.ForwardRefExoticComponent<
    StadiumWebGL3DProps & React.RefAttributes<StadiumWebGL3DHandle>
  >
>(() => import('./StadiumWebGL3D'), 'StadiumWebGL3D');
import { WebGLErrorBoundary } from './WebGLErrorBoundary';
import {
  buildBehindGoalBoardCopy,
  computeCurvaBannerWithLogoLayout,
  computeProjectedBoardTextLayout,
  getFanSectionAislePositions,
  isCoordOnFanAisle,
} from '../engine/campusAndBowlGeometry';
import {
  RailMiniBanner,
  TwoPoleBannerSpec,
  buildCreativeFanSectionConfig,
  resolveClubBannerTheme,
} from '../engine/fanSectionDesign';
import {
  ISOMETRIC_MAX_YAW_DEG,
  MAX_ZOOM,
  MIN_ZOOM,
  OrbitCameraMode,
  Point2D,
  StadiumOrbitState,
  applyOrbitDrag,
  applyZoomAroundPoint,
  clamp,
  clampPanForZoom,
  computePinchGesture,
  createInitialOrbitState,
  isOrbitModified,
  normalizeDisplayYawDeg,
  releaseOrbitInteraction,
  resetOrbitState,
  rotatePlanarUV,
  stepOrbitAnimation,
  stepOrbitZoom,
  toggleAerial360Spin,
  toggleDoubleTapZoom,
} from '../engine/stadiumOrbitCamera';
import { resolveIconicClubStadium } from '../engine/iconicClubStadiums';
import {
  getRegionalStadiumById,
  isRegionalStadiumAllowedForRegion,
  resolveClubRegionalStadium,
  resolveClubStadiumRegion,
} from '../engine/regionalStadiums';
import type { IconicRenderContext } from './IconicStadiumLayers';

const IconicBomboneraPalcosStand = lazyNamedWithRetry(
  () => import('./IconicStadiumLayers'),
  'IconicBomboneraPalcosStand',
);
const IconicFacadeDetailLayer = lazyNamedWithRetry(
  () => import('./IconicStadiumLayers'),
  'IconicFacadeDetailLayer',
);
const IconicForegroundLandmarkLayer = lazyNamedWithRetry(
  () => import('./IconicStadiumLayers'),
  'IconicForegroundLandmarkLayer',
);
const IconicRoofLandmarkLayer = lazyNamedWithRetry(
  () => import('./IconicStadiumLayers'),
  'IconicRoofLandmarkLayer',
);
import { shouldShow3DPyro } from '../engine/fanCultureEngine';
import {
  MatchdayWeatherType,
  WEATHER_CYCLE_ORDER,
  getWeatherMeta,
  resolveMatchdayWeather,
} from '../engine/stadiumWeatherEngine';
import { resolveTacticalPhilosophyProfile } from '../engine/match3DSimEngine';
import {
  resolveUltrasStandingPreference,
  shouldDefaultUltrasStanding,
} from '../engine/stadiumSeatPatternEngine';

export interface LiveDerbyBannerInfo {
  derbyName: string;
  rivalryTitle: string;
  streakText: string;
  attendanceBoostPct?: number;
  isPyroCulture: boolean;
  pauseDurationMs?: number;
  isArchRival?: boolean;
}

export interface StadiumOpponentPreview {
  id?: number | string;
  name: string;
  color?: string;
  logo?: string;
  fallbackLogo?: string;
  stadium?: number;
  country?: string;
  tier?: number;
  baseOvr?: number;
  stadiumName?: string;
  stadiumStyle?: StadiumArchitectureStyle;
  isReserve?: boolean;
}

interface StadiumBowl3DProps {
  club: Club;
  namingRights?: StadiumNamingRightsDeal | null;
  pitchDesignId?: PitchDesignId;
  stadiumStyle?: StadiumArchitectureStyle;
  stadiumBlueprintId?: string;
  roofType?: StadiumRoofType;
  roofMaterial?: StadiumRoofMaterial;
  floodlightType?: StadiumFloodlightType;
  scoreboardType?: StadiumScoreboardType;
  stadiumColor?: string;
  stadiumSecondaryColor?: string;
  stadiumSeatPattern?: StadiumSeatPattern;
  ultrasStandingSection?: boolean;
  stadiumSectionSeating?: Partial<Record<'home_end' | 'north' | 'south' | 'east_end' | 'corners', 'standing' | 'seated'>>;
  awaySectionAllocationPct?: number;
  ultrasSectionAllocationPct?: number;
  stadiumPolicy?: StadiumPolicy;
  fanCultureInvestment?: 'minimal' | 'standard' | 'passionate' | 'fortress';
  vipHospitalityActive?: boolean;
  attendance: number;
  capacity: number;
  emptyBowl?: boolean;
  isLive?: boolean;
  currentOutcome?: MatchdayOutcome;
  currentMatchday?: number;
  totalMatchdays?: number;
  subTick?: number;
  opponentName?: string;
  opponentColor?: string;
  opponentClub?: StadiumOpponentPreview | null;
  userOvr?: number;
  userRank?: number;
  oppRank?: number;
  leagueTeamCount?: number;
  userGoals?: number;
  oppGoals?: number;
  userRecord?: string;
  oppRecord?: string;
  tacticLabel?: string;
  tacticalTempo?: TacticalTempo;
  tacticalPressing?: TacticalPressing;
  userSideOnPitch?: 'home' | 'away';
  onOpenTactic?: () => void;
  onSelectTactic?: (tactic: string) => void;
  supercupEligibility?: SupercupEligibility | null;
  seasonPhase?: 'start' | 'pre' | 'mid' | 'end';
  hasPendingSeasonWrapup?: boolean;
  isFinalizingSim?: boolean;
  isFastMode?: boolean;
  onSimulateSeason?: () => void;
  onOpenSupercup?: () => void;
  onToggleSimSpeed?: () => void;
  onSkipInlineSim?: () => void;
  isModActive?: boolean;
  activeSponsorName?: string;
  cameraAngle?: CameraAngle;
  onCameraChange?: (cam: CameraAngle) => void;
  compactMode?: boolean;
  hideTopHud?: boolean;
  initialTimeOfDay?: MatchTimeOfDay | 'auto';
  forcedMatchPhase?: MatchPhase | null;
  forcedGoalSide?: GoalCelebrationSide;
  shootoutState?: ShootoutChoreographyState | null;
  customTopBoardText?: string;
  customBottomBoardText?: string;
  customHomeBoardText?: string;
  customAwayBoardText?: string;
  worldCupMode?: WorldCupAtmosphereConfig;
  derbyBanner?: LiveDerbyBannerInfo | null;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  trophiesWon?: number;
  isExpansionShowcase?: boolean;
  stadiumCondition?: number;
  containerClassName?: string;
}

const CAMERA_OPTIONS: Array<{ id: CameraAngle; label: string }> = [
  { id: 'isometric', label: 'Broadcast' },
  { id: 'topdown', label: 'Top-Down' },
  { id: 'endzone', label: 'Endzone' },
  { id: 'inspection', label: 'Inspect' },
];

const SKIN_TONES = ['#FDE68A', '#F3C998', '#D99B66', '#B87344', '#7C4B2C', '#F8FAFC'];

interface Pt2 {
  x: number;
  y: number;
}

export const StadiumBowl3D: React.FC<StadiumBowl3DProps> = React.memo(({
  club,
  namingRights,
  pitchDesignId,
  stadiumStyle,
  stadiumBlueprintId,
  roofType,
  roofMaterial,
  floodlightType,
  scoreboardType,
  stadiumColor,
  stadiumSecondaryColor,
  stadiumSeatPattern,
  ultrasStandingSection,
  stadiumSectionSeating,
  awaySectionAllocationPct,
  ultrasSectionAllocationPct,
  stadiumPolicy = 'balanced',
  fanCultureInvestment = 'standard',
  vipHospitalityActive = false,
  attendance,
  capacity,
  emptyBowl = false,
  isLive = false,
  currentOutcome,
  currentMatchday = 0,
  totalMatchdays = 34,
  subTick = 0,
  opponentName,
  opponentColor = '#DC2626',
  opponentClub,
  userOvr,
  userRank,
  oppRank,
  leagueTeamCount = 18,
  userGoals = 0,
  oppGoals = 0,
  userRecord = '0–0–0',
  oppRecord = '0–0–0',
  tacticLabel = 'Balanced',
  tacticalTempo,
  tacticalPressing,
  userSideOnPitch,
  supercupEligibility,
  seasonPhase,
  hasPendingSeasonWrapup = false,
  isFinalizingSim = false,
  isFastMode = false,
  onSimulateSeason,
  onOpenSupercup,
  onToggleSimSpeed,
  onSkipInlineSim,
  isModActive = false,
  activeSponsorName,
  cameraAngle: controlledCam,
  onCameraChange,
  compactMode = false,
  hideTopHud = false,
  initialTimeOfDay = 'auto',
  forcedMatchPhase = null,
  forcedGoalSide = null,
  shootoutState = null,
  customTopBoardText,
  customBottomBoardText,
  customHomeBoardText,
  customAwayBoardText,
  worldCupMode,
  derbyBanner = null,
  activeRareStadiumEvent = null,
  trophiesWon = 0,
  isExpansionShowcase = false,
  stadiumCondition,
  containerClassName,
}) => {
  const [internalCam, setInternalCam] = useState<CameraAngle>('isometric');
  const [inspectZoom, setInspectZoom] = useState(1);
  const [forcedTimeOfDay, setForcedTimeOfDay] = useState<MatchTimeOfDay | 'auto'>(initialTimeOfDay);
  const [showTacticalOverlay, setShowTacticalOverlay] = useState<boolean>(false);
  const [forcedWeather, setForcedWeather] = useState<MatchdayWeatherType | 'auto'>('auto');
  const [venueMode, setVenueMode] = useState<StadiumVenueMode>('auto');
  const [mobileViewMenuOpen, setMobileViewMenuOpen] = useState<boolean>(false);
  const mobileViewMenuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!mobileViewMenuOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (mobileViewMenuRef.current && !mobileViewMenuRef.current.contains(e.target as Node)) {
        setMobileViewMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileViewMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileViewMenuOpen]);
  const canToggleAwayVenue =
    !emptyBowl &&
    !compactMode &&
    !worldCupMode?.active &&
    Boolean(opponentClub && opponentClub.name && opponentClub.name.trim().length > 0);
  const resolvedVenueView = resolveActiveStadiumVenueView({
    venueMode,
    canToggleAwayVenue,
    currentOutcome,
  });
  const isViewingAwayStadium = resolvedVenueView === 'away';
  useEffect(() => {
    setVenueMode('auto');
  }, [club.id, emptyBowl, worldCupMode?.active]);
  const effectiveHomeKit = useMemo(
    () => resolveEffectiveHomeKitVariant(club, Boolean(isModActive)),
    [club, isModActive]
  );
  const effectiveAwayKit = useMemo(
    () => resolveOpponentMatchKitVariant(opponentClub, effectiveHomeKit, Boolean(isModActive)),
    [opponentClub, effectiveHomeKit, isModActive]
  );
  const effectiveSponsorName = useMemo(
    () => activeSponsorName || getOfficialModClubSponsor(club, Boolean(isModActive)),
    [activeSponsorName, club, isModActive]
  );
  const [liveSimSeed, setLiveSimSeed] = useState<number>(1);
  const prevIsLiveRef = useRef<boolean>(isLive);
  const camera = controlledCam ?? internalCam;

  // When a new live simulation run starts, resume automatic occasional Day/Night lighting
  // AND automatic Home <-> Away stadium switching so every fixture renders its real venue.
  useEffect(() => {
    const wasLive = prevIsLiveRef.current;
    prevIsLiveRef.current = isLive;
    if (isLive && !wasLive) {
      setLiveSimSeed((s) => s + 1);
      setVenueMode('auto');
      if (initialTimeOfDay === 'auto') {
        setForcedTimeOfDay('auto');
      }
    }
  }, [isLive, initialTimeOfDay]);

  const [webglCrashed, setWebglCrashed] = useState(false);

  // Real-time WebGL2 Three.js stadium capability check (always active in modern browsers & Chromium;
  // legacy 2D SVG stays as a non-mounted graceful fallback only when WebGL is unavailable or fails).
  const webglSupported = useMemo(() => probeWebGLSupport().supported, []);
  const useWebGL = webglSupported && !webglCrashed;

  // Interactive Pinch-to-Zoom, Pan & 360° Stadium Spin/Orbit Engine
  const rootWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglRef = useRef<StadiumWebGL3DHandle | null>(null);
  const readoutZoomRef = useRef<HTMLSpanElement | null>(null);
  const readoutYawRef = useRef<HTMLSpanElement | null>(null);
  const isDraggingStageRef = useRef<boolean>(false);
  const stageSizeRef = useRef<{ width: number; height: number }>({ width: 800, height: 460 });
  const orbitRef = useRef<StadiumOrbitState>(createInitialOrbitState());
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const lastIsoYawRef = useRef<number>(0);
  const cameraRef = useRef<CameraAngle>(camera);
  cameraRef.current = camera;

  const [isoYawDeg, setIsoYawDeg] = useState(0);
  const [showHudReadout, setShowHudReadout] = useState(false);
  const showHudReadoutRef = useRef<boolean>(false);
  showHudReadoutRef.current = showHudReadout;
  const hudHideTimerRef = useRef<number | null>(null);
  const [orbitUi, setOrbitUi] = useState<{
    mode: OrbitCameraMode;
    isAutoSpinning: boolean;
    modified: boolean;
    atMinZoom: boolean;
    atMaxZoom: boolean;
  }>({
    mode: 'standard',
    isAutoSpinning: false,
    modified: false,
    atMinZoom: true,
    atMaxZoom: false,
  });
  const orbitUiRef = useRef(orbitUi);
  orbitUiRef.current = orbitUi;

  const isAerial360 = orbitUi.mode === 'aerial360';
  const renderCamera: CameraAngle = isAerial360 ? 'topdown' : camera;

  const pulseHudReadout = useCallback((keepOpen = false) => {
    if (!showHudReadoutRef.current) {
      showHudReadoutRef.current = true;
      setShowHudReadout(true);
    }
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current);
      hudHideTimerRef.current = null;
    }
    if (!keepOpen) {
      hudHideTimerRef.current = window.setTimeout(() => {
        showHudReadoutRef.current = false;
        setShowHudReadout(false);
        hudHideTimerRef.current = null;
      }, 1500);
    }
  }, []);

  const applyStageTransform = useCallback((s: StadiumOrbitState, activeCam: CameraAngle) => {
    const stage = stageRef.current;
    if (stage) {
      const is360OrTop = s.mode === 'aerial360' || activeCam === 'topdown';
      stage.style.transformOrigin = is360OrTop ? '50% 50%' : '50% 54%';

      if (is360OrTop) {
        const hasTilt = s.tiltDeg > 0.25;
        const hasSpin = Math.abs(s.yawDeg) > 0.02;
        const parts: string[] = [
          `translate3d(${s.panX.toFixed(2)}px, ${s.panY.toFixed(2)}px, 0)`,
          `scale(${s.zoom.toFixed(4)})`,
        ];
        if (hasTilt) {
          parts.push('perspective(1050px)');
          parts.push(`rotateX(${s.tiltDeg.toFixed(2)}deg)`);
        }
        if (hasSpin) {
          parts.push(`rotateZ(${s.yawDeg.toFixed(2)}deg)`);
        }
        stage.style.transform = parts.join(' ');
      } else {
        // Standard Broadcast / Inspect / Endzone: GPU pinch-zoom & pan + subtle micro-parallax bridge
        const microDelta = s.yawDeg - lastIsoYawRef.current;
        const parts: string[] = [
          `translate3d(${s.panX.toFixed(2)}px, ${s.panY.toFixed(2)}px, 0)`,
          `scale(${s.zoom.toFixed(4)})`,
        ];
        if (Math.abs(microDelta) > 0.08 && activeCam !== 'endzone') {
          parts.push('perspective(1200px)');
          parts.push(`rotateY(${(microDelta * 0.28).toFixed(2)}deg)`);
        }
        stage.style.transform = parts.join(' ');
      }
    }

    // Update live zoom/yaw telemetry attributes & HUD readout directly via DOM refs (zero React re-renders at 60fps)
    const displayYaw = Math.round(normalizeDisplayYawDeg(s.yawDeg));
    const root = rootWrapRef.current;
    if (root) {
      root.dataset.zoom = s.zoom.toFixed(2);
      root.dataset.yaw = String(displayYaw);
    }
    if (readoutZoomRef.current) {
      readoutZoomRef.current.textContent = `${s.zoom.toFixed(1)}×`;
    }
    if (readoutYawRef.current) {
      readoutYawRef.current.textContent =
        s.mode === 'aerial360' ? `360° · ${displayYaw}°` : `${displayYaw}°`;
    }
  }, []);

  const syncOrbitUiSnapshot = useCallback((s: StadiumOrbitState, _force = false) => {
    const modified = isOrbitModified(s);
    const atMinZoom = s.zoom <= MIN_ZOOM + 0.02;
    const atMaxZoom = s.zoom >= MAX_ZOOM - 0.02;
    const prev = orbitUiRef.current;
    if (
      prev.mode !== s.mode ||
      prev.isAutoSpinning !== s.isAutoSpinning ||
      prev.modified !== modified ||
      prev.atMinZoom !== atMinZoom ||
      prev.atMaxZoom !== atMaxZoom
    ) {
      setOrbitUi({
        mode: s.mode,
        isAutoSpinning: s.isAutoSpinning,
        modified,
        atMinZoom,
        atMaxZoom,
      });
    }
  }, []);

  const scheduleOrbitFrame = useCallback(() => {
    if (rafRef.current !== null) return;
    canvasWrapRef.current?.classList.add('fms-stage-orbiting');
    lastFrameTsRef.current = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.max(4, Math.min(64, now - lastFrameTsRef.current));
      lastFrameTsRef.current = now;
      const vw = stageSizeRef.current.width;
      const vh = stageSizeRef.current.height;

      const { nextState, isSettled } = stepOrbitAnimation(orbitRef.current, dtMs, vw, vh);
      orbitRef.current = nextState;

      const activeCam = cameraRef.current;
      // Quantized true-3D projection update for standard isometric yaw orbit (coarser during active drag so GPU parallax stays 60fps)
      if (nextState.mode === 'standard' && (activeCam === 'isometric' || activeCam === 'inspection')) {
        const safeIsoYaw = clamp(nextState.yawDeg, -ISOMETRIC_MAX_YAW_DEG, ISOMETRIC_MAX_YAW_DEG);
        const yawStepThreshold = isDraggingStageRef.current ? 4.5 : 2.2;
        if (Math.abs(safeIsoYaw - lastIsoYawRef.current) >= yawStepThreshold || (isSettled && lastIsoYawRef.current !== safeIsoYaw)) {
          lastIsoYawRef.current = isSettled && Math.abs(safeIsoYaw) < 0.1 ? 0 : safeIsoYaw;
          setIsoYawDeg(lastIsoYawRef.current);
        }
      } else if (lastIsoYawRef.current !== 0) {
        lastIsoYawRef.current = 0;
        setIsoYawDeg(0);
      }

      applyStageTransform(nextState, activeCam);
      syncOrbitUiSnapshot(nextState, isSettled);

      if (!isSettled) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        canvasWrapRef.current?.classList.remove('fms-stage-orbiting');
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [applyStageTransform, syncOrbitUiSnapshot]);

  // Track stage container size via ResizeObserver so the 60fps orbit rAF loop never triggers synchronous layout reflows
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        stageSizeRef.current = { width: rect.width, height: rect.height };
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        if (cr && cr.width > 0 && cr.height > 0) {
          stageSizeRef.current = { width: cr.width, height: cr.height };
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, []);

  // Clean up animation frame & readout timer on unmount
  useEffect(() => {
    return () => {
      canvasWrapRef.current?.classList.remove('fms-stage-orbiting');
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (hudHideTimerRef.current !== null) window.clearTimeout(hudHideTimerRef.current);
    };
  }, []);

  // Native non-passive touch (pinch-to-zoom + twist + drag) & wheel handlers so mobile pinch never triggers browser zoom
  useEffect(() => {
    if (useWebGL) return;
    const el = canvasWrapRef.current;
    if (!el) return;

    let activeDragPointer = false;
    let lastPt: Point2D = { x: 0, y: 0 };
    let lastDragTs = 0;
    let touchMode: 'none' | 'pending' | 'drag' | 'scroll' | 'pinch' = 'none';
    let touchStartPt: Point2D = { x: 0, y: 0 };
    let prevPinchP1: Point2D = { x: 0, y: 0 };
    let prevPinchP2: Point2D = { x: 0, y: 0 };
    let lastTapTs = 0;
    let lastTapPt: Point2D = { x: 0, y: 0 };

    const isHudControlTarget = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('button, a, input, select, [data-stadium-hud="true"]'));

    const handleWheel = (e: WheelEvent) => {
      if (isHudControlTarget(e.target)) return;
      const cur = orbitRef.current;
      const isPinchWheel = e.ctrlKey || e.metaKey;
      const isZoomedOrOrbit = cur.targetZoom > 1.02 || cur.mode === 'aerial360';
      if (!isPinchWheel && !isZoomedOrOrbit) return;
      // If zooming out at resting 1x without Ctrl pinch, allow normal page scroll
      if (!isPinchWheel && e.deltaY > 0 && cur.targetZoom <= 1.02 && cur.mode === 'standard') return;

      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sensitivity = isPinchWheel ? 0.0085 : 0.0028;
      const scaleMult = Math.exp(-e.deltaY * sensitivity);
      const next = applyZoomAroundPoint(
        cur,
        cur.targetZoom * scaleMult,
        e.clientX,
        e.clientY,
        rect,
        false
      );
      orbitRef.current = next;
      pulseHudReadout(next.isAutoSpinning);
      scheduleOrbitFrame();
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isHudControlTarget(e.target)) return;
      activeDragPointer = true;
      isDraggingStageRef.current = true;
      lastPt = { x: e.clientX, y: e.clientY };
      lastDragTs = performance.now();
      orbitRef.current = { ...orbitRef.current, isInteracting: true, yawVelocity: 0 };
      el.classList.remove('cursor-grab');
      el.classList.add('cursor-grabbing');
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!activeDragPointer) return;
      const now = performance.now();
      const dx = e.clientX - lastPt.x;
      const dy = e.clientY - lastPt.y;
      const dtMs = Math.max(8, now - lastDragTs);
      lastPt = { x: e.clientX, y: e.clientY };
      lastDragTs = now;

      const rect = el.getBoundingClientRect();
      orbitRef.current = applyOrbitDrag(
        orbitRef.current,
        dx,
        dy,
        dtMs,
        cameraRef.current,
        rect.width,
        rect.height
      );
      pulseHudReadout(false);
      scheduleOrbitFrame();
    };

    const handleWindowMouseUp = () => {
      if (!activeDragPointer) return;
      activeDragPointer = false;
      isDraggingStageRef.current = false;
      el.classList.remove('cursor-grabbing');
      el.classList.add('cursor-grab');
      const rect = el.getBoundingClientRect();
      orbitRef.current = releaseOrbitInteraction(orbitRef.current, rect.width, rect.height);
      scheduleOrbitFrame();
    };

    const handleDoubleClick = (e: MouseEvent) => {
      if (isHudControlTarget(e.target)) return;
      const rect = el.getBoundingClientRect();
      orbitRef.current = toggleDoubleTapZoom(orbitRef.current, e.clientX, e.clientY, rect);
      pulseHudReadout(orbitRef.current.isAutoSpinning);
      scheduleOrbitFrame();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (isHudControlTarget(e.target)) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        touchMode = 'pinch';
        prevPinchP1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        prevPinchP2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        orbitRef.current = { ...orbitRef.current, isInteracting: true, isAutoSpinning: false, yawVelocity: 0 };
        pulseHudReadout(true);
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        const now = performance.now();
        if (
          now - lastTapTs < 280 &&
          Math.hypot(t.clientX - lastTapPt.x, t.clientY - lastTapPt.y) < 28
        ) {
          e.preventDefault();
          lastTapTs = 0;
          const rect = el.getBoundingClientRect();
          orbitRef.current = toggleDoubleTapZoom(orbitRef.current, t.clientX, t.clientY, rect);
          pulseHudReadout(orbitRef.current.isAutoSpinning);
          scheduleOrbitFrame();
          return;
        }
        lastTapTs = now;
        lastTapPt = { x: t.clientX, y: t.clientY };
        touchMode = 'pending';
        touchStartPt = { x: t.clientX, y: t.clientY };
        lastPt = { x: t.clientX, y: t.clientY };
        lastDragTs = now;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchMode === 'scroll') return;
      const rect = el.getBoundingClientRect();

      if (e.touches.length === 2) {
        e.preventDefault();
        const p1Now = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const p2Now = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        if (touchMode !== 'pinch') {
          touchMode = 'pinch';
          prevPinchP1 = p1Now;
          prevPinchP2 = p2Now;
          return;
        }
        const gesture = computePinchGesture(prevPinchP1, prevPinchP2, p1Now, p2Now);
        prevPinchP1 = p1Now;
        prevPinchP2 = p2Now;

        let next = applyZoomAroundPoint(
          { ...orbitRef.current, isInteracting: true, isAutoSpinning: false },
          orbitRef.current.targetZoom * gesture.scaleRatio,
          gesture.midpoint.x,
          gesture.midpoint.y,
          rect,
          true
        );
        const panned = clampPanForZoom(
          next.targetPanX + gesture.midpointDeltaX,
          next.targetPanY + gesture.midpointDeltaY,
          Math.max(1, next.targetZoom),
          rect.width,
          rect.height
        );
        next = {
          ...next,
          targetPanX: panned.panX,
          targetPanY: panned.panY,
        };
        if (Math.abs(gesture.twistDeg) > 0.35) {
          const isFree360 = next.mode === 'aerial360' || cameraRef.current === 'topdown';
          const nextYaw = isFree360
            ? next.targetYawDeg + gesture.twistDeg
            : Math.max(-32, Math.min(32, next.targetYawDeg + gesture.twistDeg * 0.55));
          next = { ...next, targetYawDeg: nextYaw };
        }
        orbitRef.current = next;
        pulseHudReadout(true);
        scheduleOrbitFrame();
        return;
      }

      if (e.touches.length === 1 && (touchMode === 'pending' || touchMode === 'drag')) {
        const t = e.touches[0];
        if (touchMode === 'pending') {
          const totalDx = t.clientX - touchStartPt.x;
          const totalDy = t.clientY - touchStartPt.y;
          if (Math.hypot(totalDx, totalDy) < 7) return;
          const cur = orbitRef.current;
          // Allow natural vertical page scroll on mobile when resting at 1x standard view
          if (
            cur.mode === 'standard' &&
            cur.targetZoom <= 1.05 &&
            Math.abs(totalDy) > Math.abs(totalDx) * 1.15
          ) {
            touchMode = 'scroll';
            return;
          }
          touchMode = 'drag';
          isDraggingStageRef.current = true;
          orbitRef.current = { ...cur, isInteracting: true, yawVelocity: 0 };
        }
        e.preventDefault();
        const now = performance.now();
        const dx = t.clientX - lastPt.x;
        const dy = t.clientY - lastPt.y;
        const dtMs = Math.max(8, now - lastDragTs);
        lastPt = { x: t.clientX, y: t.clientY };
        lastDragTs = now;
        orbitRef.current = applyOrbitDrag(
          orbitRef.current,
          dx,
          dy,
          dtMs,
          cameraRef.current,
          rect.width,
          rect.height
        );
        pulseHudReadout(false);
        scheduleOrbitFrame();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        isDraggingStageRef.current = false;
        if (touchMode === 'pinch' || touchMode === 'drag') {
          const rect = el.getBoundingClientRect();
          orbitRef.current = releaseOrbitInteraction(orbitRef.current, rect.width, rect.height);
          pulseHudReadout(orbitRef.current.isAutoSpinning);
          scheduleOrbitFrame();
        }
        touchMode = 'none';
      } else if (e.touches.length === 1 && touchMode === 'pinch') {
        touchMode = 'drag';
        isDraggingStageRef.current = true;
        lastPt = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        lastDragTs = performance.now();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('mousedown', handleMouseDown);
    el.addEventListener('dblclick', handleDoubleClick);
    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('mousedown', handleMouseDown);
      el.removeEventListener('dblclick', handleDoubleClick);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [pulseHudReadout, scheduleOrbitFrame, useWebGL]);

  const handleWebGLOrbitHudChange = useCallback(
    (snap: StadiumWebGLOrbitHudSnapshot) => {
      const root = rootWrapRef.current;
      if (root) {
        root.dataset.zoom = snap.zoom.toFixed(2);
        root.dataset.yaw = String(Math.round(snap.yawDeg));
      }
      if (readoutZoomRef.current) {
        readoutZoomRef.current.textContent = `${snap.zoom.toFixed(1)}×`;
      }
      if (readoutYawRef.current) {
        readoutYawRef.current.textContent = snap.isAutoSpinning
          ? `360° · ${Math.round(snap.yawDeg)}°`
          : `${Math.round(snap.yawDeg)}°`;
      }
      if (snap.isInteracting || snap.isAutoSpinning) {
        pulseHudReadout(snap.isAutoSpinning);
      }
      const prev = orbitUiRef.current;
      const nextMode: OrbitCameraMode = snap.isAutoSpinning ? 'aerial360' : 'standard';
      if (
        prev.mode !== nextMode ||
        prev.isAutoSpinning !== snap.isAutoSpinning ||
        prev.modified !== snap.modified ||
        prev.atMinZoom !== snap.atMinZoom ||
        prev.atMaxZoom !== snap.atMaxZoom
      ) {
        setOrbitUi({
          mode: nextMode,
          isAutoSpinning: snap.isAutoSpinning,
          modified: snap.modified,
          atMinZoom: snap.atMinZoom,
          atMaxZoom: snap.atMaxZoom,
        });
      }
    },
    [pulseHudReadout]
  );

  const handleToggleSpin360 = useCallback(() => {
    if (useWebGL) {
      webglRef.current?.toggleAutoSpin();
      return;
    }
    const next = toggleAerial360Spin(orbitRef.current);
    orbitRef.current = next;
    syncOrbitUiSnapshot(next, true);
    pulseHudReadout(next.isAutoSpinning);
    scheduleOrbitFrame();
  }, [pulseHudReadout, scheduleOrbitFrame, syncOrbitUiSnapshot, useWebGL]);

  const handleStepZoom = useCallback(
    (dir: 'in' | 'out') => {
      if (useWebGL) {
        if (dir === 'in') webglRef.current?.zoomIn();
        else webglRef.current?.zoomOut();
        pulseHudReadout(false);
        return;
      }
      const rect = canvasWrapRef.current?.getBoundingClientRect();
      const next = stepOrbitZoom(orbitRef.current, dir, rect?.width || 800, rect?.height || 460);
      orbitRef.current = next;
      syncOrbitUiSnapshot(next, true);
      pulseHudReadout(next.isAutoSpinning);
      scheduleOrbitFrame();
    },
    [pulseHudReadout, scheduleOrbitFrame, syncOrbitUiSnapshot, useWebGL]
  );

  const handleResetOrbit = useCallback(() => {
    if (useWebGL) {
      webglRef.current?.resetView();
      pulseHudReadout(false);
      return;
    }
    const next = resetOrbitState(orbitRef.current);
    orbitRef.current = next;
    syncOrbitUiSnapshot(next, true);
    pulseHudReadout(false);
    scheduleOrbitFrame();
  }, [pulseHudReadout, scheduleOrbitFrame, syncOrbitUiSnapshot, useWebGL]);

  // Sync external time-of-day changes (e.g. World Cup daylight kickoff transitioning to floodlit Extra Time)
  useEffect(() => {
    setForcedTimeOfDay(initialTimeOfDay);
  }, [initialTimeOfDay]);

  const setCamera = (cam: CameraAngle) => {
    setInternalCam(cam);
    onCameraChange?.(cam);
    if (cam !== 'inspection') setInspectZoom(1);
    else setInspectZoom((z) => (z === 1 ? 1.18 : 1.08));
    // Smoothly spring back from 360° orbit / offset rotation when selecting a broadcast preset
    const next = resetOrbitState(orbitRef.current);
    orbitRef.current = next;
    syncOrbitUiSnapshot(next, true);
    scheduleOrbitFrame();
  };

  const design = getPitchDesign(pitchDesignId);
  const palette = useMemo(() => getClubCampusColors(club), [club]);
  const bannerTheme = useMemo(() => resolveClubBannerTheme(palette), [palette]);
  const fanSectionConfig = useMemo(
    () => buildCreativeFanSectionConfig(club, stadiumPolicy, isReserveClub(club.name)),
    [club, stadiumPolicy]
  );
  const stadiumName = useMemo(
    () => getEffectiveStadiumName(club, namingRights),
    [club, namingRights]
  );

  const effectiveOppName = opponentClub?.name || opponentName || 'League Rival';
  const effectiveOppColor = opponentClub?.color || opponentColor || '#DC2626';

  const oppPalette = useMemo(
    () => getClubCampusColors({ name: effectiveOppName, color: effectiveOppColor }),
    [effectiveOppName, effectiveOppColor]
  );

  // Freeze heavy stadium crowd/architecture inputs during fast multi-matchday live simulation ticks (42-105ms/tick)
  // so 3,200 spectator paths are NEVER rebuilt 17x/sec while the HUD scoreboard & live pitch players stay 100% live!
  const liveGeomLockRef = useRef<{
    locked: boolean;
    attendance: number;
    matchday: number;
    oppName: string;
    oppColor: string;
  }>({
    locked: false,
    attendance,
    matchday: currentMatchday,
    oppName: effectiveOppName,
    oppColor: effectiveOppColor,
  });
  if (isLive) {
    // Keep the already-baked pre-sim static stadium snapshot frozen across the entire live
    // simulation so staticRenderKey never invalidates on tick 1 (0ms JSX rebuild, 0ms bitmap re-bake).
    liveGeomLockRef.current.locked = true;
  } else {
    liveGeomLockRef.current = {
      locked: false,
      attendance,
      matchday: currentMatchday,
      oppName: effectiveOppName,
      oppColor: effectiveOppColor,
    };
  }
  const geomAttendance = liveGeomLockRef.current.attendance;
  const geomMatchday = liveGeomLockRef.current.matchday;
  const geomOppName = liveGeomLockRef.current.oppName;
  const geomOppColor = liveGeomLockRef.current.oppColor;

  const oppStandPalette = useMemo(
    () => getClubCampusColors({ name: geomOppName, color: geomOppColor }),
    [geomOppName, geomOppColor]
  );

  // Occasional irregular Day/Night switching during live simulation + user manual override toggle
  const autoTimeOfDay: MatchTimeOfDay = useMemo(
    () =>
      emptyBowl
        ? 'day'
        : isLive
        ? computeLiveSimTimeOfDay(currentMatchday, club.id ?? club.name, `${liveSimSeed}:${geomOppName}`)
        : computeMatchTimeOfDay(geomMatchday, club.id ?? club.name, geomOppName),
    [emptyBowl, isLive, currentMatchday, geomMatchday, club.id, club.name, liveSimSeed, geomOppName]
  );
  const timeOfDay: MatchTimeOfDay = forcedTimeOfDay === 'auto' ? autoTimeOfDay : forcedTimeOfDay;
  const isDaytime = timeOfDay === 'day';

  // Crowd atmosphere driven by attendance + capacity + per-matchday away turnout & rare stadium events
  const isStadiumBan = activeRareStadiumEvent?.type === 'stadium_ban';
  const effectiveAttendance = emptyBowl || isStadiumBan ? 0 : attendance;
  const geomEffectiveAttendance = emptyBowl || isStadiumBan ? 0 : geomAttendance;
  // Keep 11v11 live football active on pitch even when Stadium Ban empties 100% of stands!
  const isMatchdayActive =
    !emptyBowl && (isLive || currentMatchday > 0 || effectiveAttendance > 0 || isStadiumBan);
  const isWorldCupActive = Boolean(worldCupMode?.active);
  const isNeutralFinalSplit = isWorldCupActive || Boolean(worldCupMode?.isFinal);

  const autoWeather: MatchdayWeatherType = useMemo(
    () =>
      resolveMatchdayWeather({
        matchday: Math.max(1, currentMatchday || 1),
        totalMatchdays,
        country: club.country,
        isDaytime,
        isDerby: Boolean(derbyBanner || currentOutcome?.isDerby),
        isContinental: isWorldCupActive,
        emptyBowl,
        seed: liveSimSeed,
      }),
    [currentMatchday, totalMatchdays, club.country, isDaytime, derbyBanner, currentOutcome?.isDerby, isWorldCupActive, emptyBowl, liveSimSeed]
  );
  useEffect(() => {
    setForcedWeather('auto');
  }, [club.id]);

  const matchdayWeather: MatchdayWeatherType = emptyBowl
    ? 'clear'
    : forcedWeather === 'auto'
    ? autoWeather
    : forcedWeather;
  const weatherMeta = getWeatherMeta(matchdayWeather);
  const tacticalProfile = useMemo(
    () => resolveTacticalPhilosophyProfile(tacticLabel),
    [tacticLabel]
  );

  const matchdaySpreadSeed = useMemo(() => {
    const key = `${currentMatchday}:${effectiveOppName}:${liveSimSeed}`;
    let h = 17;
    for (let i = 0; i < key.length; i++) {
      h = (h * 31 + key.charCodeAt(i)) % 9973;
    }
    return h + 1;
  }, [currentMatchday, effectiveOppName, liveSimSeed]);

  const isDerbyFixture = Boolean(derbyBanner || currentOutcome?.isDerby);
  const homeMatchAwayClub = useMemo(() => {
    if (opponentClub) {
      return {
        id: typeof opponentClub.id === 'number' ? opponentClub.id : Number(opponentClub.id) || undefined,
        name: effectiveOppName,
        country: opponentClub.country || club.country,
        tier: opponentClub.tier ?? club.tier,
        stadium: opponentClub.stadium,
        isReserve: opponentClub.isReserve,
      };
    }
    return effectiveOppName ? { name: effectiveOppName, country: club.country, tier: club.tier } : null;
  }, [opponentClub, effectiveOppName, club.country, club.tier]);

  const liveAwayTurnoutFactor = useMemo(() => {
    const base = computeMatchdayAwayTurnoutFactor(
      Math.max(1, currentMatchday + liveSimSeed * 37),
      effectiveOppName,
      isNeutralFinalSplit,
      {
        tier: club.tier,
        homeClub: club,
        awayClub: homeMatchAwayClub,
        hostCountry: club.country,
      }
    );
    return isDerbyFixture ? Math.max(0.96, base) : base;
  }, [currentMatchday, liveSimSeed, effectiveOppName, isNeutralFinalSplit, club, homeMatchAwayClub, isDerbyFixture]);

  const seatProfile = useMemo(
    () =>
      computeSeatOccupancyProfile(geomEffectiveAttendance, capacity, isMatchdayActive, {
        awayTurnoutFactor: liveAwayTurnoutFactor,
        isWorldCup: isNeutralFinalSplit,
        tier: club.tier,
      }),
    [geomEffectiveAttendance, capacity, isMatchdayActive, liveAwayTurnoutFactor, isNeutralFinalSplit, club.tier]
  );
  // Real-time WebGL2 uses zero-teardown InstancedMesh updates (<0.3ms), so attendance,
  // arena-wide crowd spreading, and away-fan turnout fluctuate dynamically on EVERY simulated matchday!
  const liveSeatProfile = useMemo(
    () =>
      computeSeatOccupancyProfile(effectiveAttendance, capacity, isMatchdayActive, {
        matchdaySeed: matchdaySpreadSeed,
        awayTurnoutFactor: liveAwayTurnoutFactor,
        isWorldCup: isNeutralFinalSplit,
        tier: club.tier,
      }),
    [effectiveAttendance, capacity, isMatchdayActive, matchdaySpreadSeed, liveAwayTurnoutFactor, isNeutralFinalSplit, club.tier]
  );

  const effectiveTick = isLive ? subTick : 0;
  const matchPhase: MatchPhase = useMemo(
    () =>
      forcedMatchPhase ??
      getMatchPhaseForOutcome(currentOutcome, Math.floor(effectiveTick / 3), isLive),
    [forcedMatchPhase, currentOutcome, effectiveTick, isLive]
  );

  // Lightweight choreography metadata for root data attributes & crowd goal focus
  const choreo = useMemo(
    () =>
      computeLiveMatchChoreography({
        tactic: tacticLabel,
        phase: matchPhase,
        tick: effectiveTick,
        isLive,
        outcome: currentOutcome,
        shootout: shootoutState,
      }),
    [tacticLabel, matchPhase, effectiveTick, isLive, currentOutcome, shootoutState]
  );

  // Resolve regional stadium archetype (strictly gated to the club's own region: Europe / Americas / APAC / Africa)
  const homeRegion = useMemo(() => resolveClubStadiumRegion(club.country), [club.country]);
  const validExplicitBlueprintId = useMemo(() => {
    const candidate = stadiumBlueprintId ?? club.stadiumBlueprintId;
    return candidate && isRegionalStadiumAllowedForRegion(candidate, homeRegion)
      ? candidate
      : undefined;
  }, [stadiumBlueprintId, club.stadiumBlueprintId, homeRegion]);

  const explicitBlueprint = useMemo(
    () => (validExplicitBlueprintId ? getRegionalStadiumById(validExplicitBlueprintId) : null),
    [validExplicitBlueprintId]
  );

  // Real-world iconic club stadium blueprint (bypassed when player explicitly commissions a regional blueprint!)
  const iconicStadium = useMemo(
    () => (validExplicitBlueprintId ? null : resolveIconicClubStadium(club, stadiumStyle, capacity)),
    [validExplicitBlueprintId, club, stadiumStyle, capacity]
  );

  // Resolve architectural style & regional archetype in strict sync with StadiumConfiguratorDock:
  // explicit regional blueprint -> curated/iconic/explicit club architecture -> authentic regional archetype matching that exact shape
  const homeRegionalStadium = useMemo(() => {
    if (explicitBlueprint) return explicitBlueprint;
    const preferred = resolveClubStadiumStyle(club, stadiumStyle);
    return resolveClubRegionalStadium(
      { ...club, stadiumBlueprintId: undefined },
      capacity,
      null,
      preferred
    );
  }, [explicitBlueprint, club, stadiumStyle, capacity]);

  const resolvedStyle = useMemo(() => {
    if (explicitBlueprint) return explicitBlueprint.baseStyle;
    return resolveClubStadiumStyle(club, stadiumStyle);
  }, [explicitBlueprint, club, stadiumStyle]);

  const standGeom = useMemo(
    () =>
      computeStadiumArchitecture(capacity, resolvedStyle, {
        filledCorners: iconicStadium?.filledCorners,
      }),
    [capacity, resolvedStyle, iconicStadium?.filledCorners]
  );
  const isBomboneraLayout = Boolean(
    (iconicStadium?.asymmetricForegroundPalcos ||
      (!iconicStadium && homeRegionalStadium.asymmetricForegroundPalcos)) &&
      !standGeom.isAmateurGround &&
      !standGeom.isSemiProGround
  );
  const isOpenAirCauldron = Boolean(
    iconicStadium?.openAirCauldron || (!iconicStadium && homeRegionalStadium.openAirCauldron)
  );
  const palcosDepth = Math.max(11, Math.round(standGeom.standDepth * 0.2));
  const scaleBand = standGeom.scaleBand;
  const tierLabel = standGeom.tierLabel;

  const apronFill = design.apronColor === 'CLUB_PRIMARY' ? palette.primary : design.apronColor;
  const occPct = emptyBowl ? 0 : Math.min(100, Math.round((effectiveAttendance / Math.max(1, capacity)) * 100));

  // Guarantee exact Home <-> Away fan color inversion across Home and Away stadium switches
  const matchdayFanColors = useMemo(
    () =>
      resolveMatchdayHomeAndAwayFanColors({
        userClub: club,
        opponentClub,
        fallbackOpponentColor: effectiveOppColor,
        isViewingAwayStadium,
      }),
    [club, opponentClub, effectiveOppColor, isViewingAwayStadium]
  );

  // Away-stadium host resolution when user toggles to view the opponent's venue in simulation
  const awayHostClub: Club | null = useMemo(() => {
    if (!isViewingAwayStadium || !opponentClub) return null;
    return {
      id: Number(opponentClub.id) || 0,
      name: effectiveOppName,
      tier: opponentClub.tier ?? club.tier ?? 2,
      baseOvr: opponentClub.baseOvr ?? club.baseOvr ?? 70,
      color: matchdayFanColors.homeFanColor,
      stadium: Math.max(1000, opponentClub.stadium || 22000),
      country: opponentClub.country || club.country || 'GER',
      stadiumName: opponentClub.stadiumName,
      stadiumStyle: opponentClub.stadiumStyle,
      isReserve: opponentClub.isReserve,
      logo: opponentClub.logo,
      fallbackLogo: opponentClub.fallbackLogo,
    };
  }, [
    isViewingAwayStadium,
    opponentClub,
    effectiveOppName,
    matchdayFanColors.homeFanColor,
    club.tier,
    club.baseOvr,
    club.country,
  ]);

  const homeHostClub: Club = useMemo(() => {
    const normalizedClubHex = getClubCampusColors(club).primary.toUpperCase();
    if (matchdayFanColors.homeFanColor.toUpperCase() === normalizedClubHex) return club;
    return { ...club, color: matchdayFanColors.homeFanColor };
  }, [club, matchdayFanColors.homeFanColor]);

  const displayHostClub = awayHostClub ?? homeHostClub;
  const displayAwayClubContext = useMemo(() => {
    if (isViewingAwayStadium) {
      return {
        id: club.id,
        name: club.name,
        color: club.color,
        logo: club.logo,
        fallbackLogo: club.fallbackLogo,
        country: club.country,
        tier: club.tier,
        stadium: club.stadium,
        effectiveCapacity: capacity,
        isReserve: club.isReserve,
        stadiumPolicy,
      };
    }
    if (!opponentClub) return null;
    return {
      id:
        typeof opponentClub.id === 'number'
          ? opponentClub.id
          : Number(opponentClub.id) || undefined,
      name: effectiveOppName,
      color: opponentClub.color,
      logo: opponentClub.logo,
      fallbackLogo: opponentClub.fallbackLogo,
      country: opponentClub.country || club.country,
      tier: opponentClub.tier ?? club.tier,
      stadium: opponentClub.stadium,
      isReserve: opponentClub.isReserve,
    };
  }, [isViewingAwayStadium, club, capacity, stadiumPolicy, opponentClub, effectiveOppName]);
  const displayCapacity = awayHostClub ? Math.max(1000, awayHostClub.stadium) : capacity;
  const displayStadiumName = useMemo(
    () => (awayHostClub ? getEffectiveStadiumName(awayHostClub, null) : stadiumName),
    [awayHostClub, stadiumName]
  );
  const displayIconicStadium = useMemo(
    () => (awayHostClub ? resolveIconicClubStadium(awayHostClub, undefined, displayCapacity) : iconicStadium),
    [awayHostClub, displayCapacity, iconicStadium]
  );
  const displayRegionalStadium = useMemo(() => {
    if (!awayHostClub) return homeRegionalStadium;
    const preferred = resolveClubStadiumStyle(awayHostClub);
    return resolveClubRegionalStadium(
      { ...awayHostClub, stadiumBlueprintId: undefined },
      displayCapacity,
      null,
      preferred
    );
  }, [awayHostClub, displayCapacity, homeRegionalStadium]);
  const displayResolvedStyle = useMemo(() => {
    if (!awayHostClub) return resolvedStyle;
    return resolveClubStadiumStyle(awayHostClub);
  }, [awayHostClub, resolvedStyle]);
  const displayStandGeom = useMemo(
    () =>
      awayHostClub
        ? computeStadiumArchitecture(displayCapacity, displayResolvedStyle, {
            filledCorners: displayIconicStadium?.filledCorners,
          })
        : standGeom,
    [awayHostClub, displayCapacity, displayResolvedStyle, displayIconicStadium?.filledCorners, standGeom]
  );
  const [venueCutActive, setVenueCutActive] = useState(false);
  const lastVenueCutKeyRef = useRef<string | null>(null);
  const venueCutKey = `${displayHostClub.country || 'GER'}:${displayHostClub.id}:${isViewingAwayStadium ? 'away' : 'home'}`;
  useEffect(() => {
    if (lastVenueCutKeyRef.current === null) {
      lastVenueCutKeyRef.current = venueCutKey;
      return;
    }
    if (lastVenueCutKeyRef.current === venueCutKey) return;
    lastVenueCutKeyRef.current = venueCutKey;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    setVenueCutActive(true);
    const tid = window.setTimeout(() => setVenueCutActive(false), 210);
    return () => window.clearTimeout(tid);
  }, [venueCutKey]);
  const displayAttendance = useMemo(
    () =>
      awayHostClub
        ? estimateAwayVenueAttendance(awayHostClub, displayCapacity, {
            isDerby: isDerbyFixture,
            matchdaySeed: matchdaySpreadSeed,
            emptyBowl,
          })
        : effectiveAttendance,
    [awayHostClub, displayCapacity, isDerbyFixture, matchdaySpreadSeed, emptyBowl, effectiveAttendance]
  );
  const displayOccPct = emptyBowl
    ? 0
    : Math.min(100, Math.round((displayAttendance / Math.max(1, displayCapacity)) * 100));
  const awayVenueTurnoutFactor = useMemo(() => {
    if (!awayHostClub) return liveAwayTurnoutFactor;
    const base = computeMatchdayAwayTurnoutFactor(
      Math.max(1, currentMatchday + liveSimSeed * 37),
      club.name,
      false,
      {
        tier: awayHostClub.tier,
        homeClub: awayHostClub,
        awayClub: displayAwayClubContext,
        hostCountry: awayHostClub.country,
      }
    );
    return isDerbyFixture ? Math.max(0.96, base) : base;
  }, [awayHostClub, liveAwayTurnoutFactor, currentMatchday, liveSimSeed, club.name, displayAwayClubContext, isDerbyFixture]);

  const displayLiveSeatProfile = useMemo(
    () =>
      awayHostClub
        ? computeSeatOccupancyProfile(displayAttendance, displayCapacity, isMatchdayActive, {
            matchdaySeed: matchdaySpreadSeed,
            awayTurnoutFactor: awayVenueTurnoutFactor,
            isWorldCup: false,
            tier: awayHostClub.tier,
          })
        : liveSeatProfile,
    [awayHostClub, displayAttendance, displayCapacity, isMatchdayActive, matchdaySpreadSeed, awayVenueTurnoutFactor, liveSeatProfile]
  );
  const displayHomeKit = useMemo(
    () => (awayHostClub ? resolveEffectiveHomeKitVariant(awayHostClub, Boolean(isModActive)) : effectiveHomeKit),
    [awayHostClub, isModActive, effectiveHomeKit]
  );
  const displayAwayKit = useMemo(
    () => (awayHostClub ? resolveOpponentMatchKitVariant(club, displayHomeKit, Boolean(isModActive)) : effectiveAwayKit),
    [awayHostClub, club, displayHomeKit, isModActive, effectiveAwayKit]
  );
  const displaySponsorName = useMemo(
    () =>
      isNeutralFinalSplit
        ? ''
        : awayHostClub
        ? getOfficialModClubSponsor(awayHostClub, Boolean(isModActive))
        : effectiveSponsorName,
    [isNeutralFinalSplit, awayHostClub, isModActive, effectiveSponsorName]
  );
  const displayOutcome = useMemo<MatchdayOutcome | undefined>(() => {
    if (!currentOutcome || !awayHostClub) return currentOutcome;
    return {
      ...currentOutcome,
      isHome: !currentOutcome.isHome,
      userGoals: currentOutcome.oppGoals,
      oppGoals: currentOutcome.userGoals,
    };
  }, [currentOutcome, awayHostClub]);
  const displayForcedGoalSide: GoalCelebrationSide = useMemo(() => {
    if (!awayHostClub || !forcedGoalSide) return forcedGoalSide;
    return forcedGoalSide === 'home' ? 'away' : 'home';
  }, [awayHostClub, forcedGoalSide]);
  const displayVipHospitality = isViewingAwayStadium
    ? (displayHostClub.tier ?? 3) <= 1
    : Boolean(vipHospitalityActive || stadiumPolicy === 'commercial');
  const displayUltrasStanding = isViewingAwayStadium
    ? shouldDefaultUltrasStanding(displayHostClub.country)
    : resolveUltrasStandingPreference(ultrasStandingSection, club.country);
  const displaySeatPattern: StadiumSeatPattern | undefined = isViewingAwayStadium
    ? 'classic'
    : stadiumSeatPattern;

  // Unified 3D -> 2D projection supporting Broadcast Isometric (with 3D yaw orbit), Top-Down / 360° Aerial, Endzone & Inspect cameras
  const project = useMemo(() => {
    return (u: number, v: number, z = 0): Pt2 => {
      if (renderCamera === 'topdown') {
        const tdZoom = standGeom.zoomFactor * (isAerial360 ? 0.94 : 0.98);
        if (isAerial360) {
          // Mathematically isotropic 1:1 scaling centered at (400, 250) so curves stay perfectly circular throughout 360° spin
          return {
            x: 400 + u * 0.98 * tdZoom,
            y: 250 + v * 0.98 * tdZoom,
          };
        }
        return {
          x: 400 + u * 1.06 * tdZoom,
          y: 258 + v * 0.94 * tdZoom,
        };
      }
      if (renderCamera === 'endzone') {
        const depth = (u + 260) / 520; // 0 = near home goal, 1 = far away goal
        const fScale = (1.12 - depth * 0.44) * standGeom.zoomFactor;
        return {
          x: 400 + v * 1.44 * fScale,
          y: 396 - depth * 202 - z * (0.82 - depth * 0.24),
        };
      }
      const zoom = (renderCamera === 'inspection' ? inspectZoom : 1.0) * standGeom.zoomFactor;
      const rot = Math.abs(isoYawDeg) > 0.05 ? rotatePlanarUV(u, v, isoYawDeg) : { u, v };
      const ux = 0.62 * zoom;
      const uy = 0.28 * zoom;
      const vx = -0.68 * zoom;
      const vy = 0.31 * zoom;
      const isoBaseY =
        standGeom.isAmateurGround
          ? 274
          : 280 + Math.max(0, standGeom.tierHeight - 44) * 0.38;
      return {
        x: 400 + rot.u * ux + rot.v * vx,
        y: isoBaseY + rot.u * uy + rot.v * vy - z * zoom,
      };
    };
  }, [renderCamera, isAerial360, isoYawDeg, inspectZoom, standGeom.zoomFactor, standGeom.tierHeight, standGeom.isAmateurGround]);

  const ptsStr = (pts: Pt2[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const polyUV = (
    u1: number,
    u2: number,
    v1: number,
    v2: number,
    z1 = 0,
    z2 = z1,
    z3 = z2,
    z4 = z1
  ) => ptsStr([project(u1, v1, z1), project(u2, v1, z2), project(u2, v2, z3), project(u1, v2, z4)]);

  // Rounded stadium/track perimeter path in (u, v, z) space
  const roundRectUVPts = (halfU: number, halfV: number, cornerR: number, z = 0, segs = 7): Pt2[] => {
    const r = Math.max(0, Math.min(cornerR, halfU * 0.85, halfV * 0.96));
    if (r <= 1.5) {
      return [
        project(-halfU, -halfV, z),
        project(halfU, -halfV, z),
        project(halfU, halfV, z),
        project(-halfU, halfV, z),
      ];
    }
    const iu = halfU - r;
    const iv = halfV - r;
    const pts: Pt2[] = [];
    // Top-left (-iu, -iv): PI -> 1.5*PI
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI + (i / segs) * (Math.PI * 0.5);
      pts.push(project(-iu + Math.cos(a) * r, -iv + Math.sin(a) * r, z));
    }
    // Top-right (iu, -iv): -0.5*PI -> 0
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI * 0.5 + (i / segs) * (Math.PI * 0.5);
      pts.push(project(iu + Math.cos(a) * r, -iv + Math.sin(a) * r, z));
    }
    // Bottom-right (iu, iv): 0 -> 0.5*PI
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * (Math.PI * 0.5);
      pts.push(project(iu + Math.cos(a) * r, iv + Math.sin(a) * r, z));
    }
    // Bottom-left (-iu, iv): 0.5*PI -> PI
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI * 0.5 + (i / segs) * (Math.PI * 0.5);
      pts.push(project(-iu + Math.cos(a) * r, iv + Math.sin(a) * r, z));
    }
    return pts;
  };

  // Curved quarter-circle stadium corner deck flush between straight touchline (-/+iu) and goal (-/+iv) stands
  const curvedCornerStandUV = (
    uSign: -1 | 1,
    vSign: -1 | 1,
    iu: number,
    iv: number,
    innerR: number,
    standDepth: number,
    zInnerSideline: number,
    zInnerGoal: number,
    zOuterSideline: number,
    zOuterGoal = zOuterSideline,
    segs = 12
  ) => {
    const outerR = innerR + standDepth;
    const innerPts: Pt2[] = [];
    const outerPts: Pt2[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = t * (Math.PI * 0.5);
      const uIn = uSign * (iu + Math.sin(a) * innerR);
      const vIn = vSign * (iv + Math.cos(a) * innerR);
      const uOut = uSign * (iu + Math.sin(a) * outerR);
      const vOut = vSign * (iv + Math.cos(a) * outerR);
      const zIn = zInnerSideline + (zInnerGoal - zInnerSideline) * t;
      const zOut = zOuterSideline + (zOuterGoal - zOuterSideline) * t;
      innerPts.push(project(uIn, vIn, zIn));
      outerPts.push(project(uOut, vOut, zOut));
    }
    return ptsStr([...innerPts, ...outerPts.reverse()]);
  };

  const lineAngleDeg = (a: Pt2, b: Pt2) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

  // Pitch boundaries in canonical coordinates: u [-210, 210], v [-135, 135]
  const P_U = 210;
  const P_V = 135;
  const A_U = 228;
  const A_V = 153;
  // Architectural setback from pitch apron to inner concrete stand wall
  const standBaseU = A_U + standGeom.standGapU;
  const standBaseV = A_V + standGeom.standGapV;
  // Classic old-school German rounded bowl styling (continental_bowl >= 10k, disabled for modern iconic landmarks like Allianz Arena / Estádio da Luz)
  const isClassicGermanBowl =
    standGeom.style === 'continental_bowl' &&
    standGeom.isRoundedBowl &&
    !iconicStadium?.suppressClassicGermanLook;
  // Exact inner arc & straight span coordinates so curved/mitered corners join straight stands with 0 gap
  const bowlInnerR = standGeom.hasRunningTrack
    ? 144
    : isClassicGermanBowl
    ? 76
    : standGeom.isRoundedBowl
    ? 60
    : 0;
  const straightHalfU = standGeom.isRoundedBowl
    ? standBaseU - bowlInnerR
    : standGeom.hasCorners
    ? standBaseU
    : P_U + 8;
  const straightHalfV = standGeom.isRoundedBowl
    ? standBaseV - bowlInnerR
    : standGeom.hasCorners
    ? standBaseV
    : P_V + 6;
  // Amateur single stand spans ~68% of the far touchline so clubhouse, grass verges & trees frame the wings
  const topStandHalfU = standGeom.isAmateurGround
    ? Math.round(P_U * 0.66)
    : standGeom.isSemiProGround
    ? Math.round(P_U * 0.88)
    : straightHalfU;
  const homeStandHalfV = standGeom.isSemiProGround ? Math.round(P_V * 0.82) : straightHalfV;
  const vipSpanHalfU = Math.max(64, Math.min(132, topStandHalfU - 8));

  // Perimeter LED board copy reflecting active Fan Strategy (or neutral final / World Cup branding)
  const neutralBoardLabel = (
    worldCupMode?.stageLabel ||
    worldCupMode?.competitionLed?.title ||
    'CHAMPIONSHIP FINAL'
  ).toUpperCase();
  const topBoardText =
    customTopBoardText ||
    (isNeutralFinalSplit
      ? neutralBoardLabel
      : stadiumPolicy === 'commercial'
      ? `${(namingRights?.partnerName || activeSponsorName || club.name).toUpperCase()} · VIP HOSPITALITY`
      : stadiumPolicy === 'family'
      ? `${club.name.toUpperCase()} · FAMILY STAND`
      : namingRights?.partnerName || activeSponsorName || `${club.name.toUpperCase()} MATCHDAY`);
  const bottomBoardText = (customBottomBoardText || stadiumName).toUpperCase();
  const homeBoardText =
    customHomeBoardText ||
    (isNeutralFinalSplit
      ? club.name.toUpperCase().slice(0, 22)
      : buildBehindGoalBoardCopy(
          club.name,
          stadiumPolicy,
          isReserveClub(club.name)
        ));
  const awayBoardText =
    customAwayBoardText ||
    (isMatchdayActive && effectiveOppName
      ? `${effectiveOppName.toUpperCase().slice(0, 18)} AWAY`
      : 'VISITING STAND');

  // Geometrically projected LED board layouts (scale smoothly with stadium capacity, zoom & camera angle)
  const topBoardLayout = computeProjectedBoardTextLayout(
    project(-138, -(A_V + 4), 3.2),
    project(138, -(A_V + 4), 3.2),
    topBoardText,
    { maxFontPx: 6.4, minFontPx: 2.8, maxFillRatio: 0.84 }
  );
  const bottomBoardLayout = computeProjectedBoardTextLayout(
    project(-138, A_V + 2.2, 4.4),
    project(138, A_V + 2.2, 4.4),
    bottomBoardText,
    { maxFontPx: 6.0, minFontPx: 2.8, maxFillRatio: 0.84 }
  );
  const homeBoardLayout = computeProjectedBoardTextLayout(
    project(-(A_U + 4.2), -82, 3.2),
    project(-(A_U + 4.2), 82, 3.2),
    homeBoardText,
    { maxFontPx: 6.0, minFontPx: 2.8, maxFillRatio: 0.86 }
  );
  const awayBoardLayout = computeProjectedBoardTextLayout(
    project(A_U + 4.2, -82, 3.2),
    project(A_U + 4.2, 82, 3.2),
    awayBoardText,
    { maxFontPx: 6.0, minFontPx: 2.8, maxFillRatio: 0.86 }
  );

  const ultrasTierProfile = computeUltrasSectionTierScale(
    displayHostClub.tier,
    worldCupMode?.active,
    stadiumPolicy,
    { ...displayHostClub, effectiveCapacity: displayCapacity }
  );

  // Behind-goal Home Curva parapet banner layout with Club Crest + Label (tier-scaled within homeStandHalfV)
  const curvaBannerSpanV = Math.min(
    homeStandHalfV * 0.9,
    Math.max(24, homeStandHalfV * 0.86 * ultrasTierProfile.spanFrac)
  );
  const curvaBannerLayout = computeCurvaBannerWithLogoLayout(
    project(-(standBaseU + standGeom.standDepth * 0.17), -curvaBannerSpanV, standGeom.tierHeight * 0.25),
    project(-(standBaseU + standGeom.standDepth * 0.17), curvaBannerSpanV, standGeom.tierHeight * 0.25),
    fanSectionConfig.curvaBannerTitle,
    { maxFontPx: 7.0, minFontPx: 2.8, maxFillRatio: 0.84 }
  );

  const sidelineAisles = useMemo(
    () => (standGeom.isAmateurGround ? [-0.36, 0.36] : getFanSectionAislePositions(standGeom, 'sideline')),
    [standGeom]
  );
  const endAisles = useMemo(
    () => getFanSectionAislePositions(standGeom, 'end'),
    [standGeom]
  );

  const centerScreen = project(0, 0, 0);
  // Projection-safe foreground & right stand heights: scale impressively on 60k-150k mega-arenas without ever overlapping the pitch
  const maxSafeRightZ = Math.max(6, Math.round((standBaseU - P_U + standGeom.standDepth) * 0.27 - 3));
  const maxSafeFgZ = Math.max(5, Math.round((standBaseV - P_V + standGeom.standDepth) * 0.28 - 6));
  const rightTierHeight = standGeom.hasAwayEndStand
    ? Math.max(
        5,
        Math.min(maxSafeRightZ, Math.round(standGeom.tierHeight * (standGeom.isMegaArena ? 0.56 : 0.42)))
      )
    : 4;
  const fgTierHeight = standGeom.hasBottomStand
    ? Math.max(
        4,
        Math.min(maxSafeFgZ, Math.round(standGeom.tierHeight * (standGeom.isMegaArena ? 0.48 : 0.36)))
      )
    : 4;
  const topSidelineFill = seatProfile.oppositeMidfieldFill;
  const bottomSidelineFill = seatProfile.mainMidfieldFill;
  const homeCurvaEffectiveFill =
    !isMatchdayActive
      ? 0
      : stadiumPolicy === 'ultras'
      ? Math.min(1, seatProfile.homeEndFill * 1.12 + 0.05)
      : stadiumPolicy === 'commercial'
      ? Math.max(0.18, seatProfile.homeEndFill * 0.74)
      : seatProfile.homeEndFill;

  const vipBoxesCount = standGeom.isAmateurGround
    ? 0
    : Math.max(
        seatProfile.vipBoxesCount,
        vipHospitalityActive || stadiumPolicy === 'commercial' ? 10 : 0
      );
  const vipSuitesVisible = vipBoxesCount > 0;
  const vipSuitesIlluminated =
    vipHospitalityActive || stadiumPolicy === 'commercial' || isMatchdayActive;

  const geomOccPct = emptyBowl
    ? 0
    : Math.min(100, Math.round((geomEffectiveAttendance / Math.max(1, capacity)) * 100));
  const countryAllowsPyro = shouldShow3DPyro({
    country: club.country,
    stadiumPolicy: stadiumPolicy as 'balanced' | 'ultras' | 'family' | 'commercial',
    isDerby: isDerbyFixture,
    occPct: geomOccPct,
    homeEndFill: seatProfile.homeEndFill,
    isMatchdayActive,
    isWorldCup: isWorldCupActive,
  });
  const displayAllowPyro = isViewingAwayStadium
    ? shouldShow3DPyro({
        country: displayHostClub.country,
        stadiumPolicy: 'balanced',
        isDerby: isDerbyFixture,
        occPct: displayOccPct,
        homeEndFill: displayLiveSeatProfile.homeEndFill,
        isMatchdayActive,
        isWorldCup: isWorldCupActive,
      })
    : countryAllowsPyro && !isStadiumBan;
  const pyroActive =
    isMatchdayActive &&
    standGeom.hasHomeEndStand &&
    fanSectionConfig.creativeFanSectionsEnabled &&
    countryAllowsPyro;
  const pyroBoost = stadiumPolicy === 'ultras' || isDerbyFixture;

  /**
   * High-Density Spectator & Seat Builder (returns stable 4-cohort geometry independent of sub-ticks)
   */
  interface SpectatorGridResult {
    key: string;
    emptySeats: React.ReactNode[];
    baseCohorts: Array<React.ReactNode[]>;
    exciteCohorts: Array<React.ReactNode[]>;
    goalCohorts: Array<React.ReactNode[]>;
    focusEndType: 'home' | 'away' | 'side';
  }

  const buildSpectatorBlock = (
    u1: number,
    u2: number,
    v1: number,
    v2: number,
    uCount: number,
    vCount: number,
    zMin: number,
    zMax: number,
    outwardAxis: 'u-' | 'u+' | 'v-' | 'v+',
    fillRatio: number,
    primaryCol: string,
    secondaryCol: string,
    centerOut = true,
    isGoalEnd = false,
    focusEndType: 'home' | 'away' | 'side' = 'side',
    roundedCornerMask?: {
      iu: number;
      iv: number;
      rMin: number;
      rMax: number;
      zMinStart?: number;
      zMinEnd?: number;
      zMaxStart?: number;
      zMaxEnd?: number;
      fillStart?: number;
      fillEnd?: number;
      awayWedgeStartT?: number;
      awayPrimaryCol?: string;
      awaySecondaryCol?: string;
    },
    aisles?: number[],
    wingFillRatio?: number,
    isMiterCorner = false,
    miterCornerZ?: [number, number, number, number]
  ): SpectatorGridResult => {
    const emptySeats: React.ReactNode[] = [];
    const baseCohorts: Array<React.ReactNode[]> = [[], [], []];
    const exciteCohorts: Array<React.ReactNode[]> = [[], [], []];
    const goalCohorts: Array<React.ReactNode[]> = [[], [], []];

    // Preserve equal linear density around curved oval sweeps, behind the goal, and along sidelines
    const arcMidR = roundedCornerMask ? 0.5 * (roundedCornerMask.rMin + roundedCornerMask.rMax) : 0;
    const effUCount = roundedCornerMask
      ? Math.max(24, Math.min(54, Math.round((Math.PI * 0.5 * arcMidR) / 5.0)))
      : isGoalEnd
      ? Math.min(uCount, 12)
      : Math.min(uCount, 58);
    const effVCount = roundedCornerMask ? Math.min(vCount, 16) : isGoalEnd ? Math.min(vCount, 32) : Math.min(vCount, 12);
    const polarRadSteps = roundedCornerMask
      ? Math.max(8, Math.min(16, Math.round((roundedCornerMask.rMax - roundedCornerMask.rMin) / 4.2)))
      : effVCount;
    const cornerUSign: -1 | 1 = (u1 + u2) >= 0 ? 1 : -1;
    const cornerVSign: -1 | 1 = (v1 + v2) >= 0 ? 1 : -1;
    const bodyR =
      standGeom.clampedCapacity >= 75000
        ? 2.4
        : standGeom.clampedCapacity >= 30000
        ? 2.55
        : standGeom.clampedCapacity >= 10000
        ? 2.7
        : 2.85;
    const headR = bodyR * 0.58;

    // Color-grouped SVG <path> batching using Skia/CoreGraphics axis-aligned micro-rect fast-path (M x y h w v h h -w z)
    // Eliminates diagonal polygon edge tessellation and cuts crowd SVG path payload by >3x while staying crisp at 2.4-2.8px scale
    const bodyHalfW = bodyR * 0.94;
    const bodyHalfH = bodyR * 0.92;
    const bodyWStr = (bodyHalfW * 2).toFixed(1);
    const bodyHStr = (bodyHalfH * 2).toFixed(1);
    const bodyRectRel = `h${bodyWStr}v${bodyHStr}h-${bodyWStr}z`;
    const headHalf = headR * 0.94;
    const headWStr = (headHalf * 2).toFixed(1);
    const headRectRel = `h${headWStr}v${headWStr}h-${headWStr}z`;
    const scarfWStr = (bodyR * 2.84).toFixed(2);
    const scarfMidWStr = (bodyR * 0.96).toFixed(2);

    interface CohortBatch {
      armsByCol: Map<string, string[]>;
      scarfArmsBySkin: Map<string, string[]>;
      scarfPrimaryByCol: Map<string, string[]>;
      scarfWhite: string[];
      scarfSecondaryByCol: Map<string, string[]>;
      bodiesByCol: Map<string, string[]>;
      headsBySkin: Map<string, string[]>;
    }
    const makeBatch = (): CohortBatch => ({
      armsByCol: new Map(),
      scarfArmsBySkin: new Map(),
      scarfPrimaryByCol: new Map(),
      scarfWhite: [],
      scarfSecondaryByCol: new Map(),
      bodiesByCol: new Map(),
      headsBySkin: new Map(),
    });
    const appendToMap = (map: Map<string, string[]>, color: string, seg: string) => {
      let arr = map.get(color);
      if (!arr) {
        arr = [];
        map.set(color, arr);
      }
      arr.push(seg);
    };
    const pushArms = (batch: CohortBatch, px: number, py: number, col: string) => {
      appendToMap(
        batch.armsByCol,
        col,
        `M${(px - bodyR * 0.55).toFixed(1)} ${(py - bodyR * 0.25).toFixed(1)}L${(px - bodyR * 1.18).toFixed(1)} ${(py - bodyR * 1.55).toFixed(1)}M${(px + bodyR * 0.55).toFixed(1)} ${(py - bodyR * 0.25).toFixed(1)}L${(px + bodyR * 1.18).toFixed(1)} ${(py - bodyR * 1.55).toFixed(1)}`
      );
    };
    const pushScarf = (
      batch: CohortBatch,
      px: number,
      py: number,
      skinCol: string,
      effPrimaryCol: string,
      effSecondaryCol: string
    ) => {
      appendToMap(
        batch.scarfArmsBySkin,
        skinCol,
        `M${(px - bodyR * 0.65).toFixed(1)} ${(py - bodyR * 0.25).toFixed(1)}L${(px - bodyR * 1.15).toFixed(1)} ${(py - bodyR * 1.72).toFixed(1)}M${(px + bodyR * 0.65).toFixed(1)} ${(py - bodyR * 0.25).toFixed(1)}L${(px + bodyR * 1.15).toFixed(1)} ${(py - bodyR * 1.72).toFixed(1)}`
      );
      const sy = (py - bodyR * 2.15).toFixed(1);
      appendToMap(
        batch.scarfPrimaryByCol,
        effPrimaryCol,
        `M${(px - bodyR * 1.42).toFixed(1)} ${sy}h${scarfWStr}v2.2h-${scarfWStr}z`
      );
      batch.scarfWhite.push(`M${(px - bodyR * 0.48).toFixed(1)} ${sy}h${scarfMidWStr}v2.2h-${scarfMidWStr}z`);
      appendToMap(
        batch.scarfSecondaryByCol,
        effSecondaryCol,
        `M${(px + bodyR * 0.46).toFixed(1)} ${sy}h${scarfMidWStr}v2.2h-${scarfMidWStr}z`
      );
    };

    const emptyPathParts: string[] = [];
    const baseBatches: [CohortBatch, CohortBatch, CohortBatch] = [makeBatch(), makeBatch(), makeBatch()];
    const exciteBatches: [CohortBatch, CohortBatch, CohortBatch] = [makeBatch(), makeBatch(), makeBatch()];
    const goalBatches: [CohortBatch, CohortBatch, CohortBatch] = [makeBatch(), makeBatch(), makeBatch()];

    // Fan Strategy shapes ambient vibrancy, scarf ratio & raised-arm animation
    const baseScarfPct =
      stadiumPolicy === 'commercial'
        ? focusEndType === 'home'
          ? 5
          : 4
        : stadiumPolicy === 'family'
        ? focusEndType === 'home'
          ? 8
          : 6
        : focusEndType === 'home' && stadiumPolicy === 'ultras'
        ? 34
        : isGoalEnd
        ? 22
        : 15;
    const baseArmsPct =
      stadiumPolicy === 'commercial'
        ? 4
        : stadiumPolicy === 'family'
        ? 6
        : focusEndType === 'home' && stadiumPolicy === 'ultras'
        ? 24
        : isGoalEnd
        ? 15
        : 10;

    for (let ui = 0; ui < effUCount; ui++) {
      for (let vi = 0; vi < polarRadSteps; vi++) {
        const uFrac = effUCount > 1 ? ui / (effUCount - 1) : 0.5;
        const vFrac = polarRadSteps > 1 ? vi / (polarRadSteps - 1) : 0.5;

        // Keep concrete gangway stairs & horizontal mid-tier walkway clear so seats look like real fan sectors
        if (aisles && aisles.length > 0 && !roundedCornerMask) {
          const longCoord = isGoalEnd ? vFrac * 2 - 1 : uFrac * 2 - 1;
          const aisleHalfWidth = isGoalEnd ? 0.048 : 0.03;
          if (isCoordOnFanAisle(longCoord, aisles, aisleHalfWidth)) {
            continue;
          }
        }
        if (standGeom.hasUpperRing) {
          const depthFrac = roundedCornerMask ? vFrac : isGoalEnd ? uFrac : vFrac;
          const walkwayHalfBand = isGoalEnd ? 0.046 : 0.036;
          if (Math.abs(depthFrac - 0.52) < walkwayHalfBand) {
            continue;
          }
        }

        let u: number;
        let v: number;
        let radialRatio: number | null = null;
        let cornerAngT = 0.5;
        if (roundedCornerMask) {
          const angT = (ui + 0.5) / effUCount;
          cornerAngT = angT;
          // Crisp radial sector stairs that preserve dense oval side seating
          const isTrackWideArc = arcMidR > 110;
          if (isTrackWideArc) {
            if (Math.abs(angT - 0.34) < 0.022 || Math.abs(angT - 0.68) < 0.022) continue;
          } else if (Math.abs(angT - 0.5) < 0.032) {
            continue;
          }
          const ang = angT * (Math.PI * 0.5);
          radialRatio = (vi + 0.5) / polarRadSteps;
          const r =
            roundedCornerMask.rMin +
            radialRatio * (roundedCornerMask.rMax - roundedCornerMask.rMin);
          u = cornerUSign * (roundedCornerMask.iu + Math.sin(ang) * r);
          v = cornerVSign * (roundedCornerMask.iv + Math.cos(ang) * r);
        } else {
          u = u1 + ((ui + 0.5) / effUCount) * (u2 - u1);
          v = v1 + ((vi + 0.5) / polarRadSteps) * (v2 - v1);
        }

        const standHalfSpanU = Math.max(1, Math.max(Math.abs(u1), Math.abs(u2)));
        const standHalfSpanV = Math.max(1, Math.max(Math.abs(v1), Math.abs(v2)));
        const normUDist = Math.min(1, Math.abs(u) / standHalfSpanU);
        const normVDist = Math.min(1, Math.abs(v) / standHalfSpanV);

        const frontBackRatio =
          radialRatio !== null
            ? radialRatio
            : outwardAxis === 'u-'
            ? 1 - uFrac
            : outwardAxis === 'u+'
            ? uFrac
            : outwardAxis === 'v-'
            ? 1 - vFrac
            : vFrac;

        const isCornerBlock = Boolean(roundedCornerMask) || isMiterCorner;
        const { isOccupied } = evaluateStadiumSeatOccupancy({
          isMatchdayActive,
          isCorner: isCornerBlock,
          isGoalEnd,
          centerOut,
          uNorm: isCornerBlock ? uFrac : normUDist,
          vNorm: isCornerBlock ? vFrac : normVDist,
          frontBackRatio,
          cornerAngT: roundedCornerMask ? cornerAngT : uFrac,
          fillRatio,
          wingFillRatio,
          fillStart: roundedCornerMask?.fillStart,
          fillEnd: roundedCornerMask?.fillEnd,
          ui,
          vi,
        });

        const effZMin =
          roundedCornerMask &&
          roundedCornerMask.zMinStart !== undefined &&
          roundedCornerMask.zMinEnd !== undefined
            ? roundedCornerMask.zMinStart +
              (roundedCornerMask.zMinEnd - roundedCornerMask.zMinStart) * cornerAngT
            : zMin;
        const effZMax =
          roundedCornerMask &&
          roundedCornerMask.zMaxStart !== undefined &&
          roundedCornerMask.zMaxEnd !== undefined
            ? roundedCornerMask.zMaxStart +
              (roundedCornerMask.zMaxEnd - roundedCornerMask.zMaxStart) * cornerAngT
            : zMax;

        let z: number;
        if (miterCornerZ && !roundedCornerMask) {
          const [mz1, mz2, mz3, mz4] = miterCornerZ;
          const s = (ui + 0.5) / effUCount;
          const t = (vi + 0.5) / polarRadSteps;
          z =
            (1 - s) * (1 - t) * mz1 +
            s * (1 - t) * mz2 +
            s * t * mz3 +
            (1 - s) * t * mz4;
        } else {
          z = effZMin + frontBackRatio * (effZMax - effZMin);
        }
        const pt = project(u, v, z);

        if (!isOccupied) {
          // Render visible unoccupied bucket seats so <100% crowds clearly show open terraces & corners
          const shouldDrawEmptySeat =
            standGeom.clampedCapacity < 75000 || (ui + vi) % 2 === 0;
          if (shouldDrawEmptySeat) {
            emptyPathParts.push(`M${(pt.x - 1.55).toFixed(1)} ${(pt.y - 1.05).toFixed(1)}h3.1v2.1h-3.1z`);
          }
          continue;
        }

        const jx = (((ui * 17 + vi * 31) % 7) - 3) * 0.25;
        const jy = (((ui * 23 + vi * 19) % 5) - 2) * 0.2;
        const px = pt.x + jx;
        const py = pt.y + jy;

        const inAwayWedge =
          Boolean(
            roundedCornerMask &&
              roundedCornerMask.awayWedgeStartT !== undefined &&
              cornerAngT >= roundedCornerMask.awayWedgeStartT
          );
        const effPrimaryCol =
          inAwayWedge && roundedCornerMask?.awayPrimaryCol
            ? roundedCornerMask.awayPrimaryCol
            : primaryCol;
        const effSecondaryCol =
          inAwayWedge && roundedCornerMask?.awaySecondaryCol
            ? roundedCornerMask.awaySecondaryCol
            : secondaryCol;

        const col =
          (ui + vi) % 3 === 0
            ? effSecondaryCol
            : (ui * 3 + vi) % 8 === 0
            ? inAwayWedge
              ? '#E2E8F0'
              : bannerTheme.spectatorTertiary
            : effPrimaryCol;
        const skinCol = SKIN_TONES[(ui * 7 + vi * 3) % SKIN_TONES.length];
        // Unified single base cohort cuts per-stand SVG <path> count by 3x (~150 paths total instead of 512)
        const cohortIdx = 0;

        const fanHash = (ui * 37 + vi * 23) % 100;
        const baseHasScarf = fanHash < baseScarfPct;
        const baseHasArms = !baseHasScarf && fanHash < baseScarfPct + baseArmsPct;
        const exciteHasScarf = !baseHasScarf && !baseHasArms && fanHash >= 36 && fanHash < 52;
        const exciteHasArms = !baseHasScarf && !baseHasArms && fanHash >= 52 && fanHash < 70;
        const goalHasScarf = !baseHasScarf && !exciteHasScarf && fanHash >= 70 && fanHash < 86;
        const goalHasArms = !baseHasScarf && !baseHasArms && !exciteHasScarf && !exciteHasArms && !goalHasScarf && fanHash >= 86;

        const baseBatch = baseBatches[cohortIdx];
        if (baseHasArms) pushArms(baseBatch, px, py, col);
        if (baseHasScarf) pushScarf(baseBatch, px, py, skinCol, effPrimaryCol, effSecondaryCol);
        appendToMap(
          baseBatch.bodiesByCol,
          col,
          `M${(px - bodyHalfW).toFixed(1)} ${(py - bodyHalfH).toFixed(1)}${bodyRectRel}`
        );
        appendToMap(
          baseBatch.headsBySkin,
          skinCol,
          `M${(px - headHalf).toFixed(1)} ${(py - bodyR * 0.8 - headHalf).toFixed(1)}${headRectRel}`
        );

        if (exciteHasScarf) {
          pushScarf(exciteBatches[cohortIdx], px, py, skinCol, effPrimaryCol, effSecondaryCol);
        } else if (exciteHasArms) {
          pushArms(exciteBatches[cohortIdx], px, py, col);
        }

        if (goalHasScarf) {
          pushScarf(goalBatches[cohortIdx], px, py, skinCol, effPrimaryCol, effSecondaryCol);
        } else if (goalHasArms) {
          pushArms(goalBatches[cohortIdx], px, py, col);
        }
      }
    }

    const blockPrefix = `sb-${u1}-${v1}`;
    if (emptyPathParts.length > 0) {
      emptySeats.push(
        <path
          key={`${blockPrefix}-empty`}
          d={emptyPathParts.join('')}
          fill="rgba(226, 232, 240, 0.52)"
          stroke="rgba(51, 65, 85, 0.42)"
          strokeWidth="0.35"
          strokeLinejoin="round"
        />
      );
    }

    const materializeBatch = (batch: CohortBatch, prefix: string, includeBodies: boolean): React.ReactNode[] => {
      const nodes: React.ReactNode[] = [];
      let colorIdx = 0;

      batch.armsByCol.forEach((segs, col) => {
        nodes.push(
          <path
            key={`${prefix}-arm-${colorIdx++}`}
            d={segs.join('')}
            stroke={col}
            strokeWidth={bodyR * 0.44}
            strokeLinecap="round"
            fill="none"
          />
        );
      });

      if (batch.scarfWhite.length > 0) {
        const scarfChildren: React.ReactNode[] = [];
        let sIdx = 0;
        batch.scarfArmsBySkin.forEach((segs, skinCol) => {
          scarfChildren.push(
            <path
              key={`${prefix}-sa-${sIdx++}`}
              d={segs.join('')}
              stroke={skinCol}
              strokeWidth="1.0"
              strokeLinecap="round"
              fill="none"
            />
          );
        });
        batch.scarfPrimaryByCol.forEach((segs, col) => {
          scarfChildren.push(
            <path
              key={`${prefix}-sp-${sIdx++}`}
              d={segs.join('')}
              fill={col}
              stroke="rgba(15,23,42,0.55)"
              strokeWidth="0.35"
              strokeLinejoin="round"
            />
          );
        });
        scarfChildren.push(
          <path key={`${prefix}-sw`} d={batch.scarfWhite.join('')} fill="#FFFFFF" />
        );
        batch.scarfSecondaryByCol.forEach((segs, col) => {
          scarfChildren.push(
            <path key={`${prefix}-ss-${sIdx++}`} d={segs.join('')} fill={col} />
          );
        });
        nodes.push(
          <g key={`${prefix}-scarves`} data-testid="crowd-scarf">
            {scarfChildren}
          </g>
        );
      }

      if (includeBodies) {
        batch.bodiesByCol.forEach((segs, col) => {
          nodes.push(
            <path
              key={`${prefix}-body-${colorIdx++}`}
              d={segs.join('')}
              fill={col}
              stroke="rgba(15,23,42,0.5)"
              strokeWidth="0.45"
            />
          );
        });
        batch.headsBySkin.forEach((segs, skinCol) => {
          nodes.push(
            <path key={`${prefix}-head-${colorIdx++}`} d={segs.join('')} fill={skinCol} />
          );
        });
      }
      return nodes;
    };

    for (let c = 0; c < 3; c++) {
      baseCohorts[c] = materializeBatch(baseBatches[c], `${blockPrefix}-b${c}`, true);
      exciteCohorts[c] = materializeBatch(exciteBatches[c], `${blockPrefix}-e${c}`, false);
      goalCohorts[c] = materializeBatch(goalBatches[c], `${blockPrefix}-g${c}`, false);
    }

    return {
      key: `stand-block-${u1}-${v1}`,
      emptySeats,
      baseCohorts,
      exciteCohorts,
      goalCohorts,
      focusEndType,
    };
  };

  const renderAnimatedSpectatorBlock = (block: SpectatorGridResult) => {
    // Keep Layer 1 & Layer 3 spectator DOM 100% immutable during fast live-sim ticks so Chromium
    // never invalidates and CPU-rasterizes the 800x500 static stadium bitmap (eliminates 250ms repaints!).
    return (
      <g key={block.key}>
        {block.emptySeats.length > 0 && <g opacity="0.85">{block.emptySeats}</g>}
        {block.baseCohorts.map((group, idx) =>
          group.length > 0 ? <g key={`${block.key}-coh-${idx}`}>{group}</g> : null
        )}
      </g>
    );
  };

  const renderFlag = (u: number, v: number, z: number, c1: string, c2: string, idx: number) => {
    const pt = project(u, v, z);
    return (
      <g
        key={`flag-${idx}`}
        className="fms-flag-wave"
        style={{ animationDelay: `${(idx % 4) * 0.24}s` }}
      >
        <line x1={pt.x} y1={pt.y + 4} x2={pt.x} y2={pt.y - 16} stroke="#F8FAFC" strokeWidth="1.4" />
        <path
          d={`M ${pt.x} ${pt.y - 16} Q ${pt.x + 8} ${pt.y - 18} ${pt.x + 15} ${pt.y - 14} L ${pt.x + 15} ${pt.y - 7} Q ${pt.x + 8} ${pt.y - 9} ${pt.x} ${pt.y - 8} Z`}
          fill={c1}
          stroke="rgba(15,23,42,0.35)"
          strokeWidth="0.4"
        />
        <path
          d={`M ${pt.x} ${pt.y - 12} Q ${pt.x + 8} ${pt.y - 13.5} ${pt.x + 15} ${pt.y - 10.5} L ${pt.x + 15} ${pt.y - 7} Q ${pt.x + 8} ${pt.y - 9} ${pt.x} ${pt.y - 8} Z`}
          fill={c2}
        />
      </g>
    );
  };

  const renderPyro = (
    u: number,
    v: number,
    z: number,
    glowCol: string,
    smokeCol: string,
    idx: number,
    boost = false
  ) => {
    const pt = project(u, v, z);
    return (
      <g key={`pyro-${idx}`}>
        <circle
          cx={pt.x + (idx % 2 === 0 ? 4 : -4)}
          cy={pt.y - 12}
          r={boost ? 12 : 9}
          fill={smokeCol}
          className="fms-smoke-rise"
          style={{ animationDelay: `${idx * 0.45}s` }}
        />
        <circle
          cx={pt.x}
          cy={pt.y - 6}
          r={boost ? 8.5 : 6.2}
          fill="#E2E8F0"
          className="fms-smoke-rise"
          style={{ animationDelay: `${idx * 0.45 + 0.55}s` }}
        />
        <circle
          cx={pt.x}
          cy={pt.y}
          r={boost ? 7.8 : 5.5}
          fill={glowCol}
          opacity="0.78"
          className="fms-pyro-glow"
          style={{ animationDelay: `${idx * 0.2}s` }}
        />
        <circle cx={pt.x} cy={pt.y} r={boost ? 2.5 : 2.0} fill="#FEF9C3" />
      </g>
    );
  };

  // Creative Fan-Section Renderers — 100% locked to club colors (bannerTheme.primary & bannerTheme.secondary)
  const renderCreativeTifoMosaic = () => {
    const uOuter = -(standBaseU + 3 + standGeom.standDepth * 0.78);
    const uInner = -(standBaseU + 3 + standGeom.standDepth * 0.22);
    const zOuter = standGeom.tierHeight * 0.78;
    const zInner = standGeom.tierHeight * 0.26;
    const spanV = straightHalfV * 1.56;
    const op = fanSectionConfig.tifoOpacity;

    if (fanSectionConfig.tifoPattern === 'checkered_wall') {
      const cols = 6;
      const rows = 2;
      const segV = spanV / cols;
      const tiles: React.ReactNode[] = [];
      for (let r = 0; r < rows; r++) {
        const uA = uOuter + ((uInner - uOuter) * r) / rows;
        const uB = uOuter + ((uInner - uOuter) * (r + 1)) / rows;
        const zA = zOuter + ((zInner - zOuter) * r) / rows;
        const zB = zOuter + ((zInner - zOuter) * (r + 1)) / rows;
        for (let c = 0; c < cols; c++) {
          const vA = -spanV / 2 + c * segV;
          const vB = vA + segV;
          const tileCol = (r + c) % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary;
          tiles.push(
            <polygon
              key={`tifo-chk-${r}-${c}`}
              points={polyUV(uA, uB, vA + 0.8, vB - 0.8, zA, zB, zB, zA)}
              fill={tileCol}
              opacity={op}
            />
          );
        }
      }
      return <g data-testid="curva-tifo-mosaic" data-tifo-pattern="checkered_wall">{tiles}</g>;
    }

    if (fanSectionConfig.tifoPattern === 'sunburst_rays') {
      const rayCount = 7;
      const centerPt = project(uInner + 1.5, 0, zInner);
      const rays = Array.from({ length: rayCount }).map((_, idx) => {
        const vA = -spanV / 2 + (idx / rayCount) * spanV;
        const vB = -spanV / 2 + ((idx + 1) / rayCount) * spanV;
        const pA = project(uOuter, vA, zOuter);
        const pB = project(uOuter, vB, zOuter);
        return (
          <polygon
            key={`tifo-ray-${idx}`}
            points={ptsStr([centerPt, pA, pB])}
            fill={idx % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary}
            opacity={op}
          />
        );
      });
      return <g data-testid="curva-tifo-mosaic" data-tifo-pattern="sunburst_rays">{rays}</g>;
    }

    if (fanSectionConfig.tifoPattern === 'chevron_wave') {
      const bands = 4;
      const vHalf = spanV / 2;
      const chevrons = Array.from({ length: bands }).map((_, idx) => {
        const tA = idx / bands;
        const tB = (idx + 1) / bands;
        const uA = uOuter + (uInner - uOuter) * tA;
        const uB = uOuter + (uInner - uOuter) * tB;
        const zA = zOuter + (zInner - zOuter) * tA;
        const zB = zOuter + (zInner - zOuter) * tB;
        const uTipA = uA + (uInner - uOuter) * 0.14;
        const uTipB = uB + (uInner - uOuter) * 0.14;
        const zTipA = zA + (zInner - zOuter) * 0.14;
        const zTipB = zB + (zInner - zOuter) * 0.14;
        const pts = [
          project(uA, -vHalf, zA),
          project(uTipA, 0, zTipA),
          project(uA, vHalf, zA),
          project(uB, vHalf, zB),
          project(uTipB, 0, zTipB),
          project(uB, -vHalf, zB),
        ];
        return (
          <polygon
            key={`tifo-chv-${idx}`}
            points={ptsStr(pts)}
            fill={idx % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary}
            opacity={op}
          />
        );
      });
      return <g data-testid="curva-tifo-mosaic" data-tifo-pattern="chevron_wave">{chevrons}</g>;
    }

    if (fanSectionConfig.tifoPattern === 'giant_jersey') {
      const uMid = (uOuter + uInner) / 2;
      const zMid = (zOuter + zInner) / 2;
      const bodyV = Math.min(straightHalfV * 0.42, 42);
      const sleeveV = Math.min(straightHalfV * 0.68, 66);
      const uShoulder = uOuter + (uInner - uOuter) * 0.18;
      const zShoulder = zOuter + (zInner - zOuter) * 0.18;
      const uSleeveBot = uOuter + (uInner - uOuter) * 0.48;
      const zSleeveBot = zOuter + (zInner - zOuter) * 0.48;
      const jerseyPts = [
        project(uOuter, -bodyV * 0.82, zOuter),
        project(uShoulder, -sleeveV, zShoulder),
        project(uSleeveBot, -sleeveV * 0.92, zSleeveBot),
        project(uSleeveBot, -bodyV, zSleeveBot),
        project(uInner, -bodyV, zInner),
        project(uInner, bodyV, zInner),
        project(uSleeveBot, bodyV, zSleeveBot),
        project(uSleeveBot, sleeveV * 0.92, zSleeveBot),
        project(uShoulder, sleeveV, zShoulder),
        project(uOuter, bodyV * 0.82, zOuter),
      ];
      const badgePt = project(uMid, 0, zMid);
      const vLeft = project(uMid, -bodyV, zMid);
      const vRight = project(uMid, bodyV, zMid);
      const ang = lineAngleDeg(vLeft, vRight);
      return (
        <g data-testid="curva-tifo-mosaic" data-tifo-pattern="giant_jersey">
          <polygon
            points={polyUV(uOuter, uInner, -spanV / 2, spanV / 2, zOuter, zInner, zInner, zOuter)}
            fill={bannerTheme.secondary}
            opacity={op * 0.45}
          />
          <polygon
            points={ptsStr(jerseyPts)}
            fill={bannerTheme.primary}
            stroke={bannerTheme.secondary}
            strokeWidth="1.2"
            opacity={Math.min(0.68, op + 0.18)}
          />
          <polygon
            points={polyUV(uOuter + 1, uInner - 1, -bodyV * 0.24, bodyV * 0.24, zOuter, zInner, zInner, zOuter)}
            fill={bannerTheme.secondary}
            opacity={Math.min(0.6, op + 0.12)}
          />
          <text
            x={badgePt.x}
            y={badgePt.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill={bannerTheme.altBannerText}
            fontSize="8.5"
            fontWeight="900"
            transform={`rotate(${ang.toFixed(1)} ${badgePt.x.toFixed(1)} ${badgePt.y.toFixed(1)})`}
            opacity="0.92"
          >
            12
          </text>
        </g>
      );
    }

    // Default: 'club_stripes' (7 vertical club-colored stripes)
    const segCount = 7;
    const segSpan = spanV / segCount;
    return (
      <g data-testid="curva-tifo-mosaic" data-tifo-pattern="club_stripes">
        {Array.from({ length: segCount }).map((_, idx) => {
          const vA = -spanV / 2 + idx * segSpan;
          const vB = vA + segSpan;
          const tileCol = idx % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary;
          return (
            <polygon
              key={`tifo-seg-${idx}`}
              points={polyUV(uOuter, uInner, vA + 0.9, vB - 0.9, zOuter, zInner, zInner, zOuter)}
              fill={tileCol}
              opacity={op}
            />
          );
        })}
      </g>
    );
  };

  const renderRailMiniBanners = (banners: RailMiniBanner[], axis: 'home' | 'top') => {
    const testId = axis === 'home' ? 'home-rail-banners' : 'top-stand-rail-banners';
    return (
      <g data-testid={testId}>
        {banners.map((b) => {
          const fillCol = b.inverted ? bannerTheme.secondary : bannerTheme.primary;
          const accentCol = b.inverted ? bannerTheme.primary : bannerTheme.secondary;
          const textCol = b.inverted ? bannerTheme.altBannerText : bannerTheme.bannerText;

          if (axis === 'home') {
            const halfW = Math.min(18, Math.max(10, straightHalfV * 0.145));
            const vC = straightHalfV * 0.84 * b.vFrac;
            const vA = vC - halfW;
            const vB = vC + halfW;
            const uTop = -(standBaseU + 1.1);
            const uBot = -(standBaseU - 2.2);
            const pL = project((uTop + uBot) / 2, vA, 4.2);
            const pR = project((uTop + uBot) / 2, vB, 4.2);
            const midX = (pL.x + pR.x) / 2;
            const midY = (pL.y + pR.y) / 2;
            const ang = lineAngleDeg(pL, pR);
            const normAng = ang > 90 || ang < -90 ? ang + 180 : ang;

            return (
              <g key={b.id} data-banner-fill={fillCol}>
                <polygon
                  points={polyUV(uTop, uBot, vA, vB, 6.2, 2.3, 2.3, 6.2)}
                  fill={fillCol}
                  stroke={accentCol}
                  strokeWidth={b.style === 'bordered' ? '1.1' : '0.65'}
                />
                {b.style === 'striped' && (
                  <polygon
                    points={polyUV(uTop, uBot, vC - halfW * 0.34, vC + halfW * 0.34, 6.2, 2.3, 2.3, 6.2)}
                    fill={accentCol}
                    opacity="0.88"
                  />
                )}
                {b.style === 'chevron' && (
                  <polygon
                    points={ptsStr([
                      project(uTop, vA + halfW * 0.25, 6.2),
                      project(uBot, vC, 2.3),
                      project(uTop, vB - halfW * 0.25, 6.2),
                    ])}
                    fill={accentCol}
                    opacity="0.82"
                  />
                )}
                <text
                  x={midX}
                  y={midY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={b.style === 'striped' ? (b.inverted ? bannerTheme.bannerText : bannerTheme.altBannerText) : textCol}
                  fontSize="3.4"
                  fontWeight="900"
                  letterSpacing="0.3"
                  transform={`rotate(${normAng.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)})`}
                >
                  {b.label}
                </text>
              </g>
            );
          }

          // Top opposite stand hanging parapet banners
          const halfW = Math.min(26, Math.max(14, straightHalfU * 0.135));
          const uC = straightHalfU * 0.86 * b.vFrac;
          const uA = uC - halfW;
          const uB = uC + halfW;
          const vWall = -standBaseV;
          const pL = project(uA, vWall, 2.2);
          const pR = project(uB, vWall, 2.2);
          const midX = (pL.x + pR.x) / 2;
          const midY = (pL.y + pR.y) / 2;
          const ang = lineAngleDeg(pL, pR);
          const normAng = ang > 90 || ang < -90 ? ang + 180 : ang;

          return (
            <g key={b.id} data-banner-fill={fillCol}>
              <polygon
                points={polyUV(uA, uB, vWall, vWall, 4.1, 4.1, 0.3, 0.3)}
                fill={fillCol}
                stroke={accentCol}
                strokeWidth={b.style === 'bordered' ? '1.0' : '0.6'}
              />
              {b.style === 'striped' && (
                <polygon
                  points={polyUV(uC - halfW * 0.32, uC + halfW * 0.32, vWall, vWall, 4.1, 4.1, 0.3, 0.3)}
                  fill={accentCol}
                  opacity="0.88"
                />
              )}
              {b.style === 'chevron' && (
                <polygon
                  points={ptsStr([
                    project(uA + halfW * 0.28, vWall, 4.1),
                    project(uC, vWall, 0.4),
                    project(uB - halfW * 0.28, vWall, 4.1),
                  ])}
                  fill={accentCol}
                  opacity="0.82"
                />
              )}
              <text
                x={midX}
                y={midY}
                textAnchor="middle"
                dominantBaseline="central"
                fill={b.style === 'striped' ? (b.inverted ? bannerTheme.bannerText : bannerTheme.altBannerText) : textCol}
                fontSize="3.2"
                fontWeight="900"
                letterSpacing="0.3"
                transform={`rotate(${normAng.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)})`}
              >
                {b.label}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const renderTwoPoleBanner = (spec: TwoPoleBannerSpec, idx: number) => {
    const u = -(standBaseU + 2 + standGeom.standDepth * spec.uRatio);
    const v = straightHalfV * 0.86 * spec.vFrac;
    const z = standGeom.tierHeight * (0.14 + spec.uRatio * 0.82);
    const pt = project(u, v, z);
    const bg = spec.inverted ? bannerTheme.secondary : bannerTheme.primary;
    const fg = spec.inverted ? bannerTheme.primary : bannerTheme.secondary;
    const txtCol = spec.inverted ? bannerTheme.altBannerText : bannerTheme.bannerText;
    const w = 11.4;
    const h = 8.4;
    const x0 = pt.x - w / 2;
    const y0 = pt.y - 13.2;

    return (
      <g
        key={spec.id}
        className="fms-crowd-bob"
        style={{ animationDelay: `${(idx % 4) * 0.22}s` }}
        data-banner-fill={bg}
      >
        <line x1={x0 + 0.6} y1={pt.y + 1} x2={x0 + 0.6} y2={y0} stroke="#F8FAFC" strokeWidth="0.95" />
        <line x1={x0 + w - 0.6} y1={pt.y + 1} x2={x0 + w - 0.6} y2={y0} stroke="#F8FAFC" strokeWidth="0.95" />
        <rect
          x={x0}
          y={y0}
          width={w}
          height={h}
          rx="1.1"
          fill={bg}
          stroke={fg}
          strokeWidth="0.7"
        />
        {spec.motif === 'stripes' && (
          <>
            <rect x={x0 + w * 0.25} y={y0 + 0.4} width={w * 0.2} height={h - 0.8} fill={fg} />
            <rect x={x0 + w * 0.62} y={y0 + 0.4} width={w * 0.2} height={h - 0.8} fill={fg} />
          </>
        )}
        {spec.motif === 'checker' && (
          <>
            <rect x={x0 + 0.5} y={y0 + 0.5} width={(w - 1) / 2} height={(h - 1) / 2} fill={fg} />
            <rect x={x0 + w / 2} y={y0 + h / 2} width={(w - 1) / 2} height={(h - 1) / 2} fill={fg} />
          </>
        )}
        {spec.motif === 'chevron' && (
          <polyline
            points={`${x0 + 1.5},${y0 + 2.2} ${x0 + w / 2},${y0 + h - 2} ${x0 + w - 1.5},${y0 + 2.2}`}
            fill="none"
            stroke={fg}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {spec.motif === 'star' && (
          <polygon
            points={`${pt.x},${y0 + 1.4} ${pt.x + 1.1},${y0 + 3.4} ${pt.x + 3.3},${y0 + 3.7} ${pt.x + 1.6},${y0 + 5.1} ${pt.x + 2.1},${y0 + 7.2} ${pt.x},${y0 + 6.1} ${pt.x - 2.1},${y0 + 7.2} ${pt.x - 1.6},${y0 + 5.1} ${pt.x - 3.3},${y0 + 3.7} ${pt.x - 1.1},${y0 + 3.4}`}
            fill={fg}
          />
        )}
        {spec.motif === 'jersey12' && (
          <text
            x={pt.x}
            y={y0 + h / 2 + 0.3}
            textAnchor="middle"
            dominantBaseline="central"
            fill={txtCol}
            fontSize="5.0"
            fontWeight="900"
          >
            12
          </text>
        )}
      </g>
    );
  };

  const renderCapoDrumSection = () => {
    const capoPt = project(-(standBaseU + 3.4), 0, 7.6);
    const drumL = project(-(standBaseU + 4.4), -13, 8.2);
    const drumR = project(-(standBaseU + 4.4), 13, 8.2);
    return (
      <g data-testid="capo-drum-section">
        {[drumL, drumR].map((dPt, i) => (
          <g key={`drum-${i}`}>
            <circle
              cx={dPt.x}
              cy={dPt.y}
              r="5.2"
              fill="none"
              stroke={bannerTheme.secondary}
              strokeWidth="0.9"
              className="fms-beacon-pulse"
              style={{ animationDelay: `${i * 0.55}s` }}
            />
            <ellipse
              cx={dPt.x}
              cy={dPt.y}
              rx="3.1"
              ry="2.2"
              fill={bannerTheme.primary}
              stroke={bannerTheme.secondary}
              strokeWidth="0.85"
            />
            <ellipse cx={dPt.x} cy={dPt.y - 0.5} rx="2.1" ry="1.2" fill="#FFFFFF" opacity="0.85" />
          </g>
        ))}
        {/* Capo Podium Stand + Megaphone Silhouette */}
        <rect
          x={capoPt.x - 4.2}
          y={capoPt.y - 1.4}
          width="8.4"
          height="3.2"
          rx="0.9"
          fill={bannerTheme.primary}
          stroke={bannerTheme.secondary}
          strokeWidth="0.8"
        />
        <circle cx={capoPt.x} cy={capoPt.y - 3.6} r="1.7" fill={bannerTheme.secondary} stroke="#0F172A" strokeWidth="0.35" />
        <polygon
          points={`${capoPt.x + 1.4},${capoPt.y - 3.8} ${capoPt.x + 5.2},${capoPt.y - 5.4} ${capoPt.x + 5.2},${capoPt.y - 2.3}`}
          fill={bannerTheme.secondary}
          stroke={bannerTheme.primary}
          strokeWidth="0.4"
        />
      </g>
    );
  };

  const renderPennantGarland = () => {
    const uLine = -(standBaseU + 2 + standGeom.standDepth * 0.24);
    const zLine = standGeom.tierHeight * 0.34 + 6.5;
    const count = 9;
    const vSpan = straightHalfV * 0.82;
    const linePts: Pt2[] = [];
    const pennants: React.ReactNode[] = [];
    for (let i = 0; i <= count; i++) {
      const frac = i / count;
      const v = -vSpan + frac * (vSpan * 2);
      const sag = Math.sin(frac * Math.PI) * 3.2;
      linePts.push(project(uLine, v, zLine - sag));
    }
    for (let i = 0; i < count; i++) {
      const a = linePts[i];
      const b = linePts[i + 1];
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2 + 5.4;
      const col = i % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary;
      pennants.push(
        <polygon
          key={`pennant-${i}`}
          points={`${a.x.toFixed(1)},${a.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)} ${midX.toFixed(1)},${midY.toFixed(1)}`}
          fill={col}
          stroke="rgba(15,23,42,0.28)"
          strokeWidth="0.35"
        />
      );
    }
    return (
      <g data-testid="pennant-garland">
        <polyline
          points={ptsStr(linePts)}
          fill="none"
          stroke={bannerTheme.secondary}
          strokeWidth="0.75"
          opacity="0.9"
        />
        {pennants}
      </g>
    );
  };

  const renderTickerConfetti = () => {
    const spots = [
      { u: 0.32, v: -0.62 },
      { u: 0.56, v: -0.44 },
      { u: 0.26, v: -0.18 },
      { u: 0.64, v: -0.06 },
      { u: 0.42, v: 0.14 },
      { u: 0.72, v: 0.34 },
      { u: 0.30, v: 0.56 },
      { u: 0.54, v: 0.66 },
    ];
    return (
      <g data-testid="ticker-confetti" pointerEvents="none">
        {spots.map((sp, idx) => {
          const pt = project(
            -(standBaseU + 2 + standGeom.standDepth * sp.u),
            straightHalfV * 0.84 * sp.v,
            standGeom.tierHeight * (0.28 + sp.u * 0.72) + 8
          );
          const col = idx % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary;
          return (
            <rect
              key={`conf-${idx}`}
              x={pt.x - 1.5}
              y={pt.y - 1.1}
              width="3.0"
              height="1.9"
              rx="0.4"
              fill={col}
              stroke="rgba(15,23,42,0.25)"
              strokeWidth="0.25"
              className="fms-confetti-drift"
              style={{ animationDelay: `${idx * 0.31}s` }}
            />
          );
        })}
      </g>
    );
  };

  // Mowed stripes polygon strip helper
  const stripeCount = 10;
  const stripeStep = (P_U * 2) / stripeCount;

  const centerCirclePoints = useMemo(() => {
    const pts: Pt2[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      pts.push(project(Math.cos(a) * 36, Math.sin(a) * 36, 0));
    }
    return ptsStr(pts);
  }, [project]);

  const leftArcPoints = useMemo(() => {
    const pts: Pt2[] = [];
    for (let i = -8; i <= 8; i++) {
      const a = (i / 14) * (Math.PI * 0.44);
      pts.push(project(-166 + Math.cos(a) * 34, Math.sin(a) * 34, 0));
    }
    return ptsStr(pts);
  }, [project]);

  const rightArcPoints = useMemo(() => {
    const pts: Pt2[] = [];
    for (let i = -8; i <= 8; i++) {
      const a = Math.PI + (i / 14) * (Math.PI * 0.44);
      pts.push(project(166 + Math.cos(a) * 34, Math.sin(a) * 34, 0));
    }
    return ptsStr(pts);
  }, [project]);

  // HUD mode flags
  const isInteractiveMatchMode = Boolean(onSimulateSeason);
  const statusBadgeText = isLive
    ? `Live · MD ${currentMatchday}/${totalMatchdays}`
    : supercupEligibility
    ? 'Final'
    : 'Matchday';
  const contextPillText = supercupEligibility
    ? supercupEligibility.cupName
    : seasonPhase === 'mid'
    ? `2nd half · MD ${Math.floor(totalMatchdays / 2) + 1}–${totalMatchdays}`
    : `1st half · MD 1–${Math.max(1, Math.floor(totalMatchdays / 2))}`;
  const scoreboardPhaseText = isLive
    ? seasonPhase === 'mid'
      ? '2nd half'
      : '1st half'
    : supercupEligibility
    ? 'Supercup Final'
    : seasonPhase === 'mid'
    ? 'Second half'
    : 'First half';

  const renderCameraIcon = (id: CameraAngle) => {
    if (id === 'isometric') {
      return (
        <svg viewBox="0 0 24 18" className="w-5 h-3.5" fill="none">
          <polygon
            points="12,2 22,9 12,16 2,9"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line x1="7" y1="5.5" x2="17" y2="12.5" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
    }
    if (id === 'topdown') {
      return (
        <svg viewBox="0 0 24 18" className="w-5 h-3.5" fill="none">
          <rect
            x="3"
            y="2.5"
            width="18"
            height="13"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line x1="12" y1="2.5" x2="12" y2="15.5" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="12" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
    }
    if (id === 'endzone') {
      return (
        <svg viewBox="0 0 24 18" className="w-5 h-3.5" fill="none">
          <polygon
            points="6,3 18,3 22,15 2,15"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line x1="4" y1="9" x2="20" y2="9" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="12" cy="9" r="1.8" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
    }
    return <i className="fa-solid fa-magnifying-glass-plus text-[11px]" />;
  };

  const renderGoal = (uPos: number, outwardDir: -1 | 1) => {
    const uOuter = uPos + outwardDir * 12;
    const h = 12;
    const gHalf = 22;
    const pFL = project(uPos, -gHalf, 0);
    const pFR = project(uPos, gHalf, 0);
    const pTL = project(uPos, -gHalf, h);
    const pTR = project(uPos, gHalf, h);
    const bBL = project(uOuter, -gHalf, 0);
    const bBR = project(uOuter, gHalf, 0);
    const bTL = project(uOuter, -gHalf, h - 2);
    const bTR = project(uOuter, gHalf, h - 2);
    return (
      <g>
        <polygon
          points={ptsStr([pTL, pTR, bTR, bTL])}
          fill="rgba(255,255,255,0.22)"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="0.95"
        />
        <polygon
          points={ptsStr([pFL, bBL, bTL, pTL])}
          fill="rgba(255,255,255,0.16)"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="0.95"
        />
        <polygon
          points={ptsStr([pFR, bBR, bTR, pTR])}
          fill="rgba(255,255,255,0.16)"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="0.95"
        />
        <polyline
          points={ptsStr([pFL, pTL, pTR, pFR])}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </g>
    );
  };

  // Memoize static stand spectator geometry once per stadium/attendance/camera state (zero sub-tick DOM rebuilds)
  const upperAndEndBlocks = useMemo(() => {
    if (useWebGL) {
      return {
        topStand: null,
        topLeftCorner: null,
        topRightCorner: null,
        homeEnd: null,
        awayEnd: null,
      };
    }
    const topStandZMax = standGeom.tierHeight + (standGeom.hasUpperRing ? 5 : 0);
    const cornerMaskBase = standGeom.isRoundedBowl
      ? {
          iu: straightHalfU,
          iv: straightHalfV,
          rMin: bowlInnerR + 2.5,
          rMax: bowlInnerR + standGeom.standDepth * 0.94,
        }
      : undefined;
    const cornerUOuter = straightHalfU + (standGeom.isRoundedBowl ? bowlInnerR + standGeom.standDepth * 0.94 : standGeom.standDepth * 0.92);
    const cornerUInner = standGeom.isRoundedBowl ? straightHalfU : standBaseU + 2;
    const cornerVOuter = straightHalfV + (standGeom.isRoundedBowl ? bowlInnerR + standGeom.standDepth * 0.94 : standGeom.standDepth * 0.92);
    const cornerVInner = standGeom.isRoundedBowl ? straightHalfV : standBaseV + 2;
    const miterCornerFill = seatProfile.cornerFill;
    const topLeftFillStart = Math.min(1, seatProfile.cornerFill * 0.90 + seatProfile.oppositeWingFill * 0.10);
    const topLeftFillEnd = Math.min(1, seatProfile.cornerFill * 0.78 + homeCurvaEffectiveFill * 0.22);
    const topRightFillStart = Math.min(1, seatProfile.cornerFill * 0.92 + seatProfile.oppositeWingFill * 0.08);
    const topRightFillEnd = Math.min(1, seatProfile.cornerFill * 0.88 + seatProfile.awayEndFill * 0.12);

    return {
      topStand: buildSpectatorBlock(
        -(topStandHalfU - 2),
        topStandHalfU - 2,
        -(standBaseV + 2 + standGeom.standDepth * 0.92),
        -(standBaseV + 2),
        standGeom.isAmateurGround ? Math.min(34, standGeom.sideCols) : standGeom.sideCols,
        standGeom.isAmateurGround ? Math.min(6, standGeom.sideRows) : standGeom.sideRows,
        4,
        topStandZMax,
        'v-',
        standGeom.isAmateurGround ? Math.min(1, Math.max(topSidelineFill, homeCurvaEffectiveFill)) : topSidelineFill,
        palette.primary,
        palette.secondary,
        true,
        false,
        'side',
        undefined,
        sidelineAisles,
        seatProfile.oppositeWingFill
      ),
      topLeftCorner: standGeom.hasCorners
        ? buildSpectatorBlock(
            -cornerUOuter,
            -cornerUInner,
            -cornerVOuter,
            -cornerVInner,
            standGeom.cornerCols,
            standGeom.cornerRows,
            4,
            standGeom.tierHeight,
            'v-',
            miterCornerFill,
            palette.primary,
            palette.secondary,
            false,
            false,
            'home',
            cornerMaskBase
              ? {
                  ...cornerMaskBase,
                  zMinStart: 4,
                  zMinEnd: 4,
                  zMaxStart: topStandZMax,
                  zMaxEnd: standGeom.tierHeight,
                  fillStart: topLeftFillStart,
                  fillEnd: topLeftFillEnd,
                }
              : undefined,
            undefined,
            undefined,
            !cornerMaskBase,
            !cornerMaskBase
              ? [
                  Math.max(
                    standGeom.tierHeight +
                      (standGeom.capacityTier === 'colossus'
                        ? 16
                        : standGeom.isMegaArena
                        ? 12
                        : standGeom.hasUpperRing
                        ? 7
                        : 0),
                    standGeom.tierHeight +
                      (standGeom.capacityTier === 'colossus'
                        ? 14
                        : standGeom.isMegaArena
                        ? 10
                        : standGeom.hasUpperRing
                        ? 5
                        : 0)
                  ),
                  standGeom.tierHeight +
                    (standGeom.capacityTier === 'colossus'
                      ? 16
                      : standGeom.isMegaArena
                      ? 12
                      : standGeom.hasUpperRing
                      ? 7
                      : 0),
                  4,
                  standGeom.tierHeight +
                    (standGeom.capacityTier === 'colossus'
                      ? 14
                      : standGeom.isMegaArena
                      ? 10
                      : standGeom.hasUpperRing
                      ? 5
                      : 0),
                ]
              : undefined
          )
        : null,
      topRightCorner: standGeom.hasCorners
        ? buildSpectatorBlock(
            cornerUInner,
            cornerUOuter,
            -cornerVOuter,
            -cornerVInner,
            standGeom.cornerCols,
            standGeom.cornerRows,
            4,
            rightTierHeight,
            'v-',
            miterCornerFill,
            standGeom.isRoundedBowl ? palette.primary : oppStandPalette.primary,
            standGeom.isRoundedBowl ? palette.secondary : '#E2E8F0',
            false,
            false,
            standGeom.isRoundedBowl ? 'side' : 'away',
            cornerMaskBase
              ? {
                  ...cornerMaskBase,
                  zMinStart: 4,
                  zMinEnd: 3,
                  zMaxStart: topStandZMax,
                  zMaxEnd: rightTierHeight,
                  fillStart: topRightFillStart,
                  fillEnd: topRightFillEnd,
                  awayWedgeStartT: 0.74,
                  awayPrimaryCol: oppStandPalette.primary,
                  awaySecondaryCol: oppStandPalette.secondary,
                }
              : undefined,
            undefined,
            undefined,
            !cornerMaskBase,
            !cornerMaskBase
              ? [
                  standGeom.tierHeight +
                    (standGeom.capacityTier === 'colossus'
                      ? 16
                      : standGeom.isMegaArena
                      ? 12
                      : standGeom.hasUpperRing
                      ? 7
                      : 0),
                  rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0),
                  rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0),
                  3.5,
                ]
              : undefined
          )
        : null,
      homeEnd: standGeom.hasHomeEndStand
        ? buildSpectatorBlock(
            -(standBaseU + 2 + standGeom.standDepth * 0.92),
            -(standBaseU + 2),
            -(homeStandHalfV - 3),
            homeStandHalfV - 3,
            standGeom.isSemiProGround ? Math.min(7, standGeom.endCols) : standGeom.endCols,
            standGeom.endRows,
            4,
            standGeom.isSemiProGround ? Math.round(standGeom.tierHeight * 0.72) : standGeom.tierHeight,
            'u-',
            homeCurvaEffectiveFill,
            palette.primary,
            palette.secondary,
            true,
            true,
            'home',
            undefined,
            endAisles
          )
        : null,
      awayEnd: standGeom.hasAwayEndStand
        ? buildSpectatorBlock(
            standBaseU + 2,
            standBaseU + 2 + standGeom.standDepth * 0.92,
            -(straightHalfV - 3),
            straightHalfV - 3,
            standGeom.endCols,
            standGeom.endRows,
            3,
            rightTierHeight,
            'u+',
            seatProfile.awayEndFill,
            oppStandPalette.primary,
            oppStandPalette.secondary,
            true,
            true,
            'away',
            undefined,
            endAisles
          )
        : null,
    };
  }, [
    project,
    standGeom,
    standBaseU,
    standBaseV,
    bowlInnerR,
    straightHalfU,
    straightHalfV,
    topStandHalfU,
    homeStandHalfV,
    topSidelineFill,
    seatProfile.oppositeWingFill,
    seatProfile.cornerFill,
    seatProfile.awayEndFill,
    homeCurvaEffectiveFill,
    palette,
    bannerTheme.spectatorTertiary,
    oppStandPalette,
    rightTierHeight,
    stadiumPolicy,
    isMatchdayActive,
    sidelineAisles,
    endAisles,
    useWebGL,
  ]);

  const foregroundBlocks = useMemo(() => {
    if (useWebGL) {
      return {
        bottomLeftCorner: null,
        bottomRightCorner: null,
        bottomStand: null,
      };
    }
    const bottomStandZMax = fgTierHeight + (standGeom.hasUpperRing ? 1.5 : 0);
    const cornerMaskBase = standGeom.isRoundedBowl
      ? {
          iu: straightHalfU,
          iv: straightHalfV,
          rMin: bowlInnerR + 2.5,
          rMax: bowlInnerR + standGeom.standDepth * 0.94,
        }
      : undefined;
    const cornerUOuter = straightHalfU + (standGeom.isRoundedBowl ? bowlInnerR + standGeom.standDepth * 0.94 : standGeom.standDepth * 0.92);
    const cornerUInner = standGeom.isRoundedBowl ? straightHalfU : standBaseU + 2;
    const cornerVOuter = straightHalfV + (standGeom.isRoundedBowl ? bowlInnerR + standGeom.standDepth * 0.94 : standGeom.standDepth * 0.92);
    const cornerVInner = standGeom.isRoundedBowl ? straightHalfV : standBaseV + 2;
    const miterCornerFill = seatProfile.cornerFill;
    const bottomLeftFillStart = Math.min(1, seatProfile.cornerFill * 0.90 + seatProfile.mainWingFill * 0.10);
    const bottomLeftFillEnd = Math.min(1, seatProfile.cornerFill * 0.78 + homeCurvaEffectiveFill * 0.22);
    const bottomRightFillStart = Math.min(1, seatProfile.cornerFill * 0.92 + seatProfile.mainWingFill * 0.08);
    const bottomRightFillEnd = Math.min(1, seatProfile.cornerFill * 0.88 + seatProfile.awayEndFill * 0.12);

    return {
      bottomLeftCorner:
        standGeom.hasCorners && !isBomboneraLayout
          ? buildSpectatorBlock(
            -cornerUOuter,
            -cornerUInner,
            cornerVInner,
            cornerVOuter,
            standGeom.cornerCols,
            standGeom.cornerRows,
            2,
            fgTierHeight,
            'v+',
            miterCornerFill,
            palette.primary,
            palette.secondary,
            false,
            false,
            'home',
            cornerMaskBase
              ? {
                  ...cornerMaskBase,
                  zMinStart: 2,
                  zMinEnd: 4,
                  zMaxStart: bottomStandZMax,
                  zMaxEnd: standGeom.tierHeight,
                  fillStart: bottomLeftFillStart,
                  fillEnd: bottomLeftFillEnd,
                }
              : undefined,
            undefined,
            undefined,
            !cornerMaskBase,
            !cornerMaskBase
              ? [
                  standGeom.tierHeight +
                    (standGeom.capacityTier === 'colossus'
                      ? 14
                      : standGeom.isMegaArena
                      ? 10
                      : standGeom.hasUpperRing
                      ? 5
                      : 0),
                  2,
                  fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0),
                  fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0),
                ]
              : undefined
          )
        : null,
      bottomRightCorner:
        standGeom.hasCorners && !isBomboneraLayout
          ? buildSpectatorBlock(
            cornerUInner,
            cornerUOuter,
            cornerVInner,
            cornerVOuter,
            standGeom.cornerCols,
            standGeom.cornerRows,
            2,
            fgTierHeight,
            'v+',
            miterCornerFill,
            palette.primary,
            palette.secondary,
            false,
            false,
            'side',
            cornerMaskBase
              ? {
                  ...cornerMaskBase,
                  zMinStart: 2,
                  zMinEnd: 3,
                  zMaxStart: bottomStandZMax,
                  zMaxEnd: rightTierHeight,
                  fillStart: bottomRightFillStart,
                  fillEnd: bottomRightFillEnd,
                }
              : undefined,
            undefined,
            undefined,
            !cornerMaskBase,
            !cornerMaskBase
              ? [
                  2.5,
                  rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0),
                  fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0),
                  fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0),
                ]
              : undefined
          )
        : null,
      bottomStand:
        standGeom.hasBottomStand && !isBomboneraLayout
          ? buildSpectatorBlock(
            -(straightHalfU - 2),
            straightHalfU - 2,
            standBaseV + 2,
            standBaseV + 2 + standGeom.standDepth * 0.92,
            standGeom.sideCols,
            standGeom.sideRows,
            2,
            bottomStandZMax,
            'v+',
            bottomSidelineFill,
            palette.primary,
            palette.secondary,
            true,
            false,
            'side',
            undefined,
            sidelineAisles,
            seatProfile.mainWingFill
          )
        : null,
    };
  }, [
    project,
    standGeom,
    standBaseU,
    standBaseV,
    bowlInnerR,
    straightHalfU,
    straightHalfV,
    fgTierHeight,
    rightTierHeight,
    seatProfile.mainWingFill,
    seatProfile.cornerFill,
    seatProfile.awayEndFill,
    homeCurvaEffectiveFill,
    bottomSidelineFill,
    palette,
    bannerTheme.spectatorTertiary,
    stadiumPolicy,
    isMatchdayActive,
    sidelineAisles,
    isBomboneraLayout,
    useWebGL,
  ]);

  const renderAmateurRailSpectators = (side: 'home' | 'bottom') => {
    if (!isMatchdayActive || seatProfile.totalRatio <= 0.02) return null;
    const fanCount = Math.max(5, Math.min(24, Math.round(seatProfile.totalRatio * (side === 'bottom' ? 24 : 14))));
    const nodes: React.ReactNode[] = [];
    for (let i = 0; i < fanCount; i++) {
      const t = (i + 0.5) / fanCount;
      const spread = (t * 2 - 1) * 0.76;
      const jitter = (((i * 19 + 7) % 9) - 4) * 1.4;
      const u = side === 'bottom' ? spread * P_U + jitter : -(standBaseU + 8.5 + (i % 3) * 3.4);
      const v = side === 'bottom' ? standBaseV + 9.5 + (i % 2) * 4.2 : spread * P_V * 0.78 + jitter;
      const pt = project(u, v, 1.8);
      const col = i % 3 === 0 ? palette.secondary : i % 4 === 0 ? '#475569' : palette.primary;
      const skin = SKIN_TONES[(i * 5 + 2) % SKIN_TONES.length];
      nodes.push(
        <g key={`am-fan-${side}-${i}`}>
          <circle cx={pt.x} cy={pt.y} r="2.8" fill={col} stroke="rgba(15,23,42,0.5)" strokeWidth="0.5" />
          <circle cx={pt.x} cy={pt.y - 2.3} r="1.6" fill={skin} />
        </g>
      );
    }
    return <g data-testid={`amateur-standing-fans-${side}`}>{nodes}</g>;
  };

  // Deterministic visual cache key for static stadium architecture & crowd layers (Layer 1 & Layer 3).
  // Frozen against fast per-tick live-sim updates via liveGeomLockRef so React skips ALL 3,500 lines of static JSX
  // (0ms jsxDEV) and Chromium composites pre-baked 2x Retina GPU bitmaps at locked 60 FPS during spin/zoom/live sim!
  const staticRenderKey = [
    club.id ?? club.name,
    club.name,
    club.color || '',
    stadiumName,
    capacity,
    resolvedStyle,
    iconicStadium?.id || 'none',
    stadiumPolicy,
    vipHospitalityActive ? 1 : 0,
    pitchDesignId || 'default',
    emptyBowl ? 1 : 0,
    renderCamera,
    isDaytime ? 1 : 0,
    isMatchdayActive ? 1 : 0,
    geomAttendance,
    geomMatchday,
    geomOppName,
    geomOppColor,
    activeSponsorName || '',
    isModActive ? 1 : 0,
    namingRights?.sponsorName || '',
  ].join('|');

  const layer1SvgRef = useRef<SVGSVGElement | null>(null);
  const layer3SvgRef = useRef<SVGSVGElement | null>(null);
  const cachedStaticLayersRef = useRef<{
    key: string;
    layer1Inner: React.ReactNode;
    layer3Inner: React.ReactNode;
  } | null>(null);
  const activeBitmapUrlsRef = useRef<{ layer1Url: string | null; layer3Url: string | null }>({
    layer1Url: null,
    layer3Url: null,
  });
  const [bitmapCache, setBitmapCache] = useState<{
    key: string;
    layer1Url: string | null;
    layer3Url: string | null;
  }>({ key: '', layer1Url: null, layer3Url: null });

  const staticLayersDirty = cachedStaticLayersRef.current?.key !== staticRenderKey;
  const bitmapReady =
    !emptyBowl &&
    bitmapCache.key === staticRenderKey &&
    Boolean(bitmapCache.layer1Url && bitmapCache.layer3Url);

  // Bake Layer 1 & Layer 3 static vector SVGs once per staticRenderKey into crisp 2x Retina PNG bitmaps
  // (Skipped completely when real-time WebGL2 Three.js renderer is active!)
  useEffect(() => {
    if (useWebGL || emptyBowl) return;
    if (
      typeof window === 'undefined' ||
      typeof XMLSerializer === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return;
    }

    let cancelled = false;
    const bakeOne = (svgEl: SVGSVGElement, extraDefsHtml: string): Promise<string | null> =>
      new Promise((resolve) => {
        try {
          let raw = new XMLSerializer().serializeToString(svgEl);
          // Normalize root <svg> attributes for crisp 1680x1050 rasterization with 20% bleed on all 4 sides
          raw = raw.replace(/<svg\b([^>]*)>/, (_match, attrs: string) => {
            let cleanAttrs = attrs
              .replace(/\s+style="[^"]*"/g, '')
              .replace(/\s+class="[^"]*"/g, '')
              .replace(/\s+width="[^"]*"/g, '')
              .replace(/\s+height="[^"]*"/g, '')
              .replace(/\s+viewBox="[^"]*"/g, '');
            if (!/\bxmlns=/.test(cleanAttrs)) {
              cleanAttrs += ' xmlns="http://www.w3.org/2000/svg"';
            }
            return `<svg${cleanAttrs} viewBox="-160 -100 1120 700" width="1680" height="1050">`;
          });
          if (extraDefsHtml) {
            raw = raw.replace(/(<svg\b[^>]*>)/, `$1<defs>${extraDefsHtml}</defs>`);
          }
          const svgBlob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
          const svgUrl = URL.createObjectURL(svgBlob);
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            URL.revokeObjectURL(svgUrl);
            if (cancelled) {
              resolve(null);
              return;
            }
            try {
              const canvas = document.createElement('canvas');
              canvas.width = 1680;
              canvas.height = 1050;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(null);
                return;
              }
              ctx.drawImage(img, 0, 0, 1680, 1050);
              const finishBlob = (blob: Blob | null) => {
                if (cancelled || !blob) {
                  resolve(null);
                  return;
                }
                resolve(URL.createObjectURL(blob));
              };
              canvas.toBlob(
                (webpBlob) => {
                  if (cancelled) {
                    resolve(null);
                    return;
                  }
                  if (webpBlob && webpBlob.size > 0) {
                    finishBlob(webpBlob);
                  } else {
                    canvas.toBlob(finishBlob, 'image/png');
                  }
                },
                'image/webp',
                0.94
              );
            } catch {
              resolve(null);
            }
          };
          img.onerror = () => {
            URL.revokeObjectURL(svgUrl);
            resolve(null);
          };
          img.src = svgUrl;
        } catch {
          resolve(null);
        }
      });

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      const svg1 = layer1SvgRef.current;
      const svg3 = layer3SvgRef.current;
      if (!svg1 || !svg3) return;
      const defsEl = svg1.querySelector('defs');
      const defsHtml = defsEl ? defsEl.innerHTML : '';

      Promise.all([bakeOne(svg1, ''), bakeOne(svg3, defsHtml)]).then(([url1, url3]) => {
        if (cancelled || !url1 || !url3) {
          if (url1) URL.revokeObjectURL(url1);
          if (url3) URL.revokeObjectURL(url3);
          return;
        }
        const prev = activeBitmapUrlsRef.current;
        if (prev.layer1Url) URL.revokeObjectURL(prev.layer1Url);
        if (prev.layer3Url) URL.revokeObjectURL(prev.layer3Url);
        activeBitmapUrlsRef.current = { layer1Url: url1, layer3Url: url3 };
        setBitmapCache({ key: staticRenderKey, layer1Url: url1, layer3Url: url3 });
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [staticRenderKey, emptyBowl]);

  useEffect(() => {
    return () => {
      const prev = activeBitmapUrlsRef.current;
      if (prev.layer1Url) URL.revokeObjectURL(prev.layer1Url);
      if (prev.layer3Url) URL.revokeObjectURL(prev.layer3Url);
      activeBitmapUrlsRef.current = { layer1Url: null, layer3Url: null };
    };
  }, []);

  const memoizedUpperAndEndCrowd = useWebGL || !staticLayersDirty ? null : (
    <>
      {/* Top Opposite / Main Stand */}
      {upperAndEndBlocks.topStand && renderAnimatedSpectatorBlock(upperAndEndBlocks.topStand)}

      {/* Corners (Top-Left, Top-Right) */}
      {(upperAndEndBlocks.topLeftCorner || upperAndEndBlocks.topRightCorner) && (
        <g opacity="0.94">
          {upperAndEndBlocks.topLeftCorner && renderAnimatedSpectatorBlock(upperAndEndBlocks.topLeftCorner)}
          {upperAndEndBlocks.topRightCorner && renderAnimatedSpectatorBlock(upperAndEndBlocks.topRightCorner)}
        </g>
      )}

      {/* HOME END SUPPORTERS (Left / SW Goal): Present on 5k+ grounds; Amateur <5k has standing grass-rail fans instead */}
      {standGeom.hasHomeEndStand && upperAndEndBlocks.homeEnd ? (
        <g
          data-testid="home-supporters-end"
          data-fan-vibrancy={fanSectionConfig.vibrancyLevel}
          data-creative-fan-sections={String(fanSectionConfig.creativeFanSectionsEnabled)}
        >
          {/* Per-Club Creative Tifo Choreography Mosaic (Balanced Tradition & Fortress Curva only, 10k+ bowls) */}
          {isMatchdayActive &&
            !standGeom.isSemiProGround &&
            fanSectionConfig.creativeFanSectionsEnabled &&
            homeCurvaEffectiveFill > 0.15 &&
            renderCreativeTifoMosaic()}

          {renderAnimatedSpectatorBlock(upperAndEndBlocks.homeEnd)}

          {/* Home Terrace Front Wall Parapet (ALWAYS locked to club colors across all Fan Strategies) */}
          <g data-testid="home-terrace-parapet">
            <polygon
              points={polyUV(-(standBaseU + 1.5), -(standBaseU - 2.5), -homeStandHalfV * 0.84, homeStandHalfV * 0.84, 6.5, 2, 2, 6.5)}
              fill={bannerTheme.primary}
              stroke="rgba(255,255,255,0.62)"
              strokeWidth="0.9"
              data-testid="home-parapet-primary"
            />
            <polygon
              points={polyUV(-(standBaseU + 1.5), -(standBaseU - 2.5), -homeStandHalfV * 0.38, homeStandHalfV * 0.38, 6.5, 2, 2, 6.5)}
              fill={bannerTheme.secondary}
              opacity="0.92"
              data-testid="home-parapet-secondary"
            />
          </g>

          {/* Draped Club Fan-Club Mini-Banners along the Home End Front Rail (Balanced Tradition & Fortress Curva only) */}
          {fanSectionConfig.railMiniBanners.length > 0 &&
            renderRailMiniBanners(fanSectionConfig.railMiniBanners, 'home')}

          {/* Creative Home End Club-Crested Terrace Banner Ribbon (Balanced Tradition & Fortress Curva only) */}
          {isMatchdayActive && !standGeom.isSemiProGround && fanSectionConfig.creativeFanSectionsEnabled && (
            <g data-testid="curva-stand-banner">
              <polygon
                points={polyUV(
                  -(standBaseU + 2 + standGeom.standDepth * 0.28),
                  -(standBaseU + 2 + standGeom.standDepth * 0.06),
                  -curvaBannerSpanV,
                  curvaBannerSpanV,
                  standGeom.tierHeight * 0.34,
                  standGeom.tierHeight * 0.14,
                  standGeom.tierHeight * 0.14,
                  standGeom.tierHeight * 0.34
                )}
                fill={bannerTheme.bannerFill}
                stroke={bannerTheme.bannerStroke}
                strokeWidth="1.05"
                opacity="0.96"
                data-testid="curva-stand-banner-bg"
              />
              <g
                transform={`translate(${curvaBannerLayout.midX.toFixed(1)}, ${curvaBannerLayout.midY.toFixed(1)}) rotate(${curvaBannerLayout.angleDeg.toFixed(2)})`}
              >
                <g
                  data-testid="curva-banner-logo"
                  transform={`translate(${(curvaBannerLayout.logoX + curvaBannerLayout.logoSize * 0.5).toFixed(1)}, ${(curvaBannerLayout.logoY + curvaBannerLayout.logoSize * 0.5).toFixed(1)})`}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r={(curvaBannerLayout.logoSize * 0.48).toFixed(2)}
                    fill={bannerTheme.primary}
                    stroke={bannerTheme.secondary}
                    strokeWidth="0.7"
                  />
                  <text
                    x="0"
                    y="0.3"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={bannerTheme.bannerText}
                    fontSize={(curvaBannerLayout.logoSize * 0.44).toFixed(2)}
                    fontWeight="900"
                  >
                    {(club.name || 'FC')
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase()}
                  </text>
                </g>
                <text
                  x={curvaBannerLayout.textX}
                  y={curvaBannerLayout.textY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={bannerTheme.bannerText}
                  fontSize={curvaBannerLayout.fontSize}
                  fontWeight="900"
                  letterSpacing={curvaBannerLayout.letterSpacing}
                  data-testid="curva-stand-banner-text"
                >
                  {fanSectionConfig.curvaBannerTitle}
                </text>
              </g>
            </g>
          )}

          {/* Raised European Two-Pole Doppelhalter Supporter Banners (Balanced Tradition & Fortress Curva only) */}
          {isMatchdayActive &&
            fanSectionConfig.creativeFanSectionsEnabled &&
            fanSectionConfig.twoPoleBanners.length > 0 &&
            homeCurvaEffectiveFill > 0.15 && (
              <g data-testid="two-pole-banners">
                {fanSectionConfig.twoPoleBanners
                  .slice(
                    0,
                    Math.max(
                      1,
                      Math.round(fanSectionConfig.twoPoleBanners.length * ultrasTierProfile.spanFrac)
                    )
                  )
                  .map((spec, idx) => renderTwoPoleBanner(spec, idx))}
              </g>
            )}

          {/* Capo Megaphone Stand & Pulsing Supporter Drums (Balanced Tradition & Fortress Curva only) */}
          {isMatchdayActive && fanSectionConfig.hasCapoDrums && homeCurvaEffectiveFill > 0.2 && renderCapoDrumSection()}

          {/* Festive Club-Colored Pennant Bunting Garland (Balanced Tradition only) */}
          {isMatchdayActive && fanSectionConfig.hasPennantGarland && renderPennantGarland()}

          {/* Dynamic animated club confetti, waving ultras/away flags & rising pyro smoke render at 60 FPS on StadiumAtmosphereCanvas */}
          {isMatchdayActive && stadiumPolicy === 'ultras' && (
            <g data-testid="fan-policy-visual-ultras" />
          )}

          {isMatchdayActive && stadiumPolicy === 'commercial' && (
            <g data-testid="fan-policy-visual-commercial" />
          )}

          {isMatchdayActive && stadiumPolicy === 'family' && (
            <g data-testid="fan-policy-visual-family" />
          )}

          {isMatchdayActive && stadiumPolicy === 'balanced' && (
            <g data-testid="fan-policy-visual-balanced" />
          )}

          {pyroActive && <g data-testid="home-ultras-pyro" />}
        </g>
      ) : (
        renderAmateurRailSpectators('home')
      )}

      {/* AWAY END SUPPORTERS (Right / NE Goal): Present on 10k+ 4-stand grounds */}
      {standGeom.hasAwayEndStand && upperAndEndBlocks.awayEnd && (
        <g data-testid="away-supporters-end">
          {renderAnimatedSpectatorBlock(upperAndEndBlocks.awayEnd)}
          <polygon
            points={polyUV(standBaseU - 3, standBaseU + 1, -84, 84, 2, 5, 5, 2)}
            fill={bannerTheme.primary}
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.75"
            data-testid="right-stand-parapet"
          />
          {isMatchdayActive && seatProfile.awayEndFill > 0.12 && (
            <polygon
              points={polyUV(standBaseU - 2.6, standBaseU + 0.6, -28, 28, 2.2, 4.7, 4.7, 2.2)}
              fill={oppStandPalette.primary}
              stroke={oppStandPalette.secondary}
              strokeWidth="0.65"
              opacity="0.92"
            />
          )}
          {pyroActive && <g data-testid="away-supporters-pyro" />}
        </g>
      )}
    </>
  );

  const memoizedForegroundCrowd = useWebGL || !staticLayersDirty ? null : (
    <>
      {(foregroundBlocks.bottomLeftCorner || foregroundBlocks.bottomRightCorner) && (
        <g opacity="0.95">
          {foregroundBlocks.bottomLeftCorner && renderAnimatedSpectatorBlock(foregroundBlocks.bottomLeftCorner)}
          {foregroundBlocks.bottomRightCorner && renderAnimatedSpectatorBlock(foregroundBlocks.bottomRightCorner)}
        </g>
      )}
      {foregroundBlocks.bottomStand
        ? renderAnimatedSpectatorBlock(foregroundBlocks.bottomStand)
        : !isBomboneraLayout && renderAmateurRailSpectators('bottom')}
    </>
  );

  // Unified render context for composable Iconic Club 3D Architectural Landmarks
  const iconicFacadeDrop = standGeom.isMegaArena
    ? Math.min(26, Math.max(15, standGeom.facadeHeight * 0.58))
    : Math.min(13, Math.max(6, standGeom.facadeHeight * 0.4));
  const iconicCtx: IconicRenderContext | null = iconicStadium
    ? {
        iconic: iconicStadium,
        standGeom,
        isDaytime,
        renderCamera,
        standBaseU,
        standBaseV,
        straightHalfU,
        straightHalfV,
        bowlInnerR,
        fgTierHeight,
        rightTierHeight,
        facadeDrop: iconicFacadeDrop,
        palcosDepth,
        project,
        ptsStr,
        polyUV,
        curvedCornerStandUV,
      }
    : null;

  const nightFlashSpots = useMemo<NightFlashSpot[]>(
    () => [
      { u: -118, v: -(standBaseV + standGeom.standDepth * 0.42), z: standGeom.tierHeight * 0.62 },
      { u: -18, v: -(standBaseV + standGeom.standDepth * 0.56), z: standGeom.tierHeight * 0.72 },
      { u: 96, v: -(standBaseV + standGeom.standDepth * 0.38), z: standGeom.tierHeight * 0.58 },
      { u: -(standBaseU + standGeom.standDepth * 0.54), v: -32, z: standGeom.tierHeight * 0.65 },
      { u: -(standBaseU + standGeom.standDepth * 0.62), v: 26, z: standGeom.tierHeight * 0.7 },
      { u: standBaseU + standGeom.standDepth * 0.48, v: -20, z: rightTierHeight * 0.6 },
      { u: -68, v: standBaseV + standGeom.standDepth * 0.48, z: fgTierHeight * 0.68 },
      { u: 84, v: standBaseV + standGeom.standDepth * 0.52, z: fgTierHeight * 0.72 },
    ],
    [standBaseU, standBaseV, standGeom.standDepth, standGeom.tierHeight, rightTierHeight, fgTierHeight]
  );

  const jumbotronOverlay: JumbotronOverlaySpec | null = useMemo(() => {
    if (useWebGL || renderCamera === 'topdown') return null;
    if (capacity >= 5000) {
      const jU = straightHalfU + (standGeom.isRoundedBowl ? bowlInnerR * 0.72 : standGeom.standDepth * 0.68);
      const jV = -(straightHalfV + (standGeom.isRoundedBowl ? bowlInnerR * 0.72 : standGeom.standDepth * 0.68));
      const jZ = standGeom.tierHeight + (standGeom.hasRoofCanopy ? 18 : 15);
      const jc = project(jU, jV, jZ);
      return {
        kind: 'pro',
        x: jc.x,
        y: jc.y,
        userGoals,
        oppGoals,
        awayColor: effectiveOppColor,
      };
    }
    if (standGeom.isAmateurGround) {
      const sbTop = project(topStandHalfU + 36, -(standBaseV + 18), 18);
      return {
        kind: 'amateur',
        x: sbTop.x,
        y: sbTop.y,
        userGoals,
        oppGoals,
        awayColor: effectiveOppColor,
      };
    }
    return null;
  }, [
    useWebGL,
    renderCamera,
    capacity,
    straightHalfU,
    straightHalfV,
    bowlInnerR,
    standGeom.isRoundedBowl,
    standGeom.standDepth,
    standGeom.tierHeight,
    standGeom.hasRoofCanopy,
    standGeom.isAmateurGround,
    topStandHalfU,
    standBaseV,
    project,
    userGoals,
    oppGoals,
    effectiveOppColor,
  ]);

  // Pre-projected living stadium atmosphere scene (recomputed ONLY when static stadium layout changes;
  // animated at locked 60 FPS inside StadiumAtmosphereCanvas with zero React re-renders!)
  const atmosphereScene = useMemo(
    () =>
      useWebGL
        ? null
        : buildStadiumAtmosphereScene({
        emptyBowl,
        isMatchdayActive,
        isDaytime,
        occPct: geomOccPct,
        stadiumPolicy,
        capacity,
        isRoundedBowl: standGeom.isRoundedBowl,
        isAmateurGround: standGeom.isAmateurGround,
        isSemiProGround: standGeom.isSemiProGround,
        isBomboneraLayout,
        hasHomeEndStand: standGeom.hasHomeEndStand,
        hasAwayEndStand: standGeom.hasAwayEndStand,
        hasBottomStand: standGeom.hasBottomStand,
        hasCorners: standGeom.hasCorners,
        standBaseU,
        standBaseV,
        standDepth: standGeom.standDepth,
        straightHalfU,
        straightHalfV,
        topStandHalfU,
        homeStandHalfV,
        bowlInnerR,
        tierHeight: standGeom.tierHeight,
        rightTierHeight,
        fgTierHeight,
        homeCurvaFill: homeCurvaEffectiveFill,
        awayEndFill: seatProfile.awayEndFill,
        topSidelineFill,
        bottomFill: bottomSidelineFill,
        homePrimary: bannerTheme.primary,
        homeSecondary: bannerTheme.secondary,
        homeTertiary: bannerTheme.spectatorTertiary,
        awayPrimary: oppStandPalette.primary,
        awaySecondary: oppStandPalette.secondary,
        smokePrimary: bannerTheme.smokePrimary,
        smokeSecondary: bannerTheme.smokeSecondary,
        pyroActive,
        pyroBoost,
        creativeFanSectionsEnabled: fanSectionConfig.creativeFanSectionsEnabled,
        hasTickerConfetti: fanSectionConfig.hasTickerConfetti,
        project,
      }),
    [
      emptyBowl,
      isMatchdayActive,
      isDaytime,
      geomOccPct,
      stadiumPolicy,
      capacity,
      standGeom.isRoundedBowl,
      standGeom.isAmateurGround,
      standGeom.isSemiProGround,
      isBomboneraLayout,
      standGeom.hasHomeEndStand,
      standGeom.hasAwayEndStand,
      standGeom.hasBottomStand,
      standGeom.hasCorners,
      standBaseU,
      standBaseV,
      standGeom.standDepth,
      straightHalfU,
      straightHalfV,
      topStandHalfU,
      homeStandHalfV,
      bowlInnerR,
      standGeom.tierHeight,
      rightTierHeight,
      fgTierHeight,
      homeCurvaEffectiveFill,
      seatProfile.awayEndFill,
      topSidelineFill,
      bottomSidelineFill,
      bannerTheme.primary,
      bannerTheme.secondary,
      bannerTheme.spectatorTertiary,
      oppStandPalette.primary,
      oppStandPalette.secondary,
      bannerTheme.smokePrimary,
      bannerTheme.smokeSecondary,
      pyroActive,
      pyroBoost,
      fanSectionConfig.creativeFanSectionsEnabled,
      fanSectionConfig.hasTickerConfetti,
      project,
      useWebGL,
    ]
  );

  return (
    <div
      ref={rootWrapRef}
      className={`@container relative w-full overflow-hidden select-none ${
        containerClassName
          ? containerClassName
          : `rounded-[26px] border ${
              isDaytime ? 'border-[#4A6587]/80' : 'border-[#2C3B52]'
            } shadow-[0_12px_32px_-8px_rgba(15,23,42,0.22)] ${compactMode ? 'h-[300px] sm:h-[360px]' : 'h-[340px] sm:h-[470px] lg:h-full lg:min-h-[470px]'}`
      }`}
      style={{
        contain: 'layout style paint',
        background: standGeom.isAmateurGround
          ? isDaytime
            ? 'radial-gradient(ellipse at 50% 45%, #5C8E6B 0%, #3F6E51 60%, #2B4F3B 100%)'
            : 'radial-gradient(ellipse at 50% 45%, #274038 0%, #1C2F2B 64%, #121E1D 100%)'
          : isDaytime
          ? 'radial-gradient(ellipse at 50% 42%, #6E90BA 0%, #4C6A91 58%, #344D6E 100%)'
          : `radial-gradient(ellipse at 50% 48%, #3F5576 0%, ${design.standBg} 64%, #1C293B 100%)`,
      }}
      data-testid="stadium-bowl-3d"
      data-camera={camera}
      data-time-of-day={timeOfDay}
      data-empty-bowl={emptyBowl ? 'true' : 'false'}
      data-attendance={String(displayAttendance)}
      data-occ-pct={String(displayOccPct)}
      data-pitch-design={pitchDesignId || 'emerald_stripe'}
      data-stadium-policy={isViewingAwayStadium ? 'balanced' : stadiumPolicy}
      data-fan-culture-investment={isViewingAwayStadium ? 'standard' : fanCultureInvestment}
      data-vip-hospitality={displayVipHospitality ? 'true' : 'false'}
      data-match-phase={matchPhase}
      data-play-pattern={choreo.playPattern}
      data-tactic={choreo.tacticKey}
      data-scale-band={displayStandGeom.scaleBand}
      data-capacity-tier={displayStandGeom.capacityTier}
      data-stand-layout={displayStandGeom.standLayout}
      data-stadium-style={displayStandGeom.style}
      data-has-running-track={displayStandGeom.hasRunningTrack ? 'true' : 'false'}
      data-orbit-mode={orbitUi.mode}
      data-zoom={orbitRef.current.zoom.toFixed(2)}
      data-yaw={String(Math.round(normalizeDisplayYawDeg(orbitRef.current.yawDeg)))}
      data-auto-spin={orbitUi.isAutoSpinning ? 'true' : 'false'}
      data-iconic-stadium={displayIconicStadium?.id || 'none'}
      data-iconic-facade={displayIconicStadium?.facadeStyle || displayRegionalStadium.facadeStyle}
      data-iconic-roof={displayIconicStadium?.roofStyle || displayRegionalStadium.roofLandmark}
      data-stadium-region={displayRegionalStadium.region}
      data-regional-stadium={displayRegionalStadium.id}
      data-regional-stadium-name={displayRegionalStadium.name}
      data-roof-type={isViewingAwayStadium ? 'auto' : roofType || 'auto'}
      data-roof-material={isViewingAwayStadium ? 'auto' : roofMaterial || 'auto'}
      data-floodlight-type={isViewingAwayStadium ? 'auto' : floodlightType || 'auto'}
      data-scoreboard-type={isViewingAwayStadium ? 'auto' : scoreboardType || 'auto'}
      data-away-fill-pct={String(Math.round(displayLiveSeatProfile.awayEndFill * 100))}
      data-world-cup-mode={isWorldCupActive ? 'true' : 'false'}
      data-crowd-split={isNeutralFinalSplit ? '50-50' : 'home-away'}
      data-derby-active={isDerbyFixture && isLive ? 'true' : 'false'}
      data-venue-view={resolvedVenueView}
      data-venue-mode={venueMode}
      data-stadium-name={displayStadiumName}
      data-home-fan-color={matchdayFanColors.homeFanColor}
      data-away-fan-color={matchdayFanColors.awayFanColor}
    >
      {/* Broadcast Daylight Sun Wash (only for 2D SVG fallback; WebGL2 handles real 3D lighting) */}
      {!useWebGL && (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isDaytime
            ? 'radial-gradient(circle at 24% 12%, rgba(254,249,195,0.34), transparent 48%), radial-gradient(circle at 78% 16%, rgba(255,255,255,0.24), transparent 46%), radial-gradient(circle at 50% 50%, rgba(255,255,255,0.12), transparent 64%)'
            : 'radial-gradient(circle at 20% 18%, rgba(255,255,255,0.16), transparent 42%), radial-gradient(circle at 80% 18%, rgba(255,255,255,0.16), transparent 42%), radial-gradient(circle at 50% 50%, rgba(255,255,255,0.07), transparent 60%)',
        }}
      />
      )}

      {/* Interactive Pinch-to-Zoom & 3D Orbit Canvas Surface */}
      <div
        ref={canvasWrapRef}
        data-testid="stadium-interactive-canvas"
        className="absolute inset-0 flex items-center justify-center cursor-grab"
        role="img"
        aria-label={`${displayStadiumName} 3D Football Stadium Bowl — Pinch or scroll to zoom, drag to spin`}
      >
        {/* Subtle broadcast crossfade curtain on Home <-> Away stadium switches */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ease-out ${
            venueCutActive ? 'opacity-100' : 'opacity-0'
          } ${isDaytime ? 'bg-[#ECEAE2]/55' : 'bg-[#0F172A]/45'}`}
        />
        {useWebGL ? (
          <WebGLErrorBoundary
            label="StadiumWebGL3D"
            onError={() => setWebglCrashed(true)}
          >
            <React.Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-[11px] font-semibold uppercase tracking-widest opacity-55">
                    Loading 3D stadium…
                  </span>
                </div>
              }
            >
            <StadiumWebGL3D
              ref={webglRef}
              club={displayHostClub}
              capacity={displayCapacity}
              stadiumName={displayStadiumName}
              arch={displayStandGeom}
              iconicStadium={displayIconicStadium}
              regionalStadium={displayRegionalStadium}
              pitchDesignId={isViewingAwayStadium ? 'emerald_stripe' : pitchDesignId}
              stadiumStyle={displayResolvedStyle}
              roofType={isViewingAwayStadium ? 'auto' : roofType}
              roofMaterial={isViewingAwayStadium ? 'auto' : roofMaterial}
              floodlightType={isViewingAwayStadium ? 'auto' : floodlightType}
              scoreboardType={isViewingAwayStadium ? 'auto' : scoreboardType}
              stadiumColor={isViewingAwayStadium ? undefined : stadiumColor}
              stadiumSecondaryColor={isViewingAwayStadium ? undefined : stadiumSecondaryColor}
              stadiumSeatPattern={displaySeatPattern}
              ultrasStandingSection={displayUltrasStanding}
              stadiumSectionSeating={isViewingAwayStadium ? undefined : stadiumSectionSeating}
              awaySectionAllocationPct={isViewingAwayStadium ? undefined : awaySectionAllocationPct}
              ultrasSectionAllocationPct={isViewingAwayStadium ? undefined : ultrasSectionAllocationPct}
              vipHospitalityActive={displayVipHospitality}
              activeSponsorName={displaySponsorName}
              isModActive={isModActive}
              homeKit={displayHomeKit}
              awayKit={displayAwayKit}
              seatProfile={displayLiveSeatProfile}
              occPct={displayOccPct}
              stadiumPolicy={isViewingAwayStadium ? 'balanced' : stadiumPolicy}
              fanCultureInvestment={isViewingAwayStadium ? 'standard' : fanCultureInvestment}
              emptyBowl={emptyBowl}
              isMatchdayActive={isMatchdayActive}
              isDaytime={isDaytime}
              isLive={isLive}
              timeOfDay={timeOfDay}
              trophiesWon={isViewingAwayStadium ? 0 : trophiesWon}
              isExpansionShowcase={emptyBowl && Boolean(isExpansionShowcase)}
              currentOutcome={displayOutcome}
              subTick={subTick}
              forcedMatchPhase={forcedMatchPhase}
              forcedGoalSide={displayForcedGoalSide}
              shootoutState={shootoutState}
              tacticLabel={tacticLabel}
              tacticalTempo={tacticalTempo}
              tacticalPressing={tacticalPressing}
              homeStrength={
                isViewingAwayStadium
                  ? (opponentClub?.baseOvr ?? Math.max(60, (userOvr ?? club.baseOvr ?? 76) - 4))
                  : (userOvr ?? club.baseOvr ?? 78)
              }
              awayStrength={
                isViewingAwayStadium
                  ? (userOvr ?? club.baseOvr ?? 78)
                  : (opponentClub?.baseOvr ?? Math.max(60, (userOvr ?? club.baseOvr ?? 76) - 4))
              }
              homeRank={isViewingAwayStadium ? oppRank : userRank}
              awayRank={isViewingAwayStadium ? userRank : oppRank}
              leagueTeamCount={leagueTeamCount}
              userSideOnPitch={userSideOnPitch ?? (isViewingAwayStadium ? 'away' : 'home')}
              userGoals={isViewingAwayStadium ? oppGoals : userGoals}
              oppGoals={isViewingAwayStadium ? userGoals : oppGoals}
              opponentName={isViewingAwayStadium ? club.name : effectiveOppName}
              opponentColor={matchdayFanColors.awayFanColor}
              awayClub={displayAwayClubContext}
              cameraAngle={camera}
              matchdaySpreadSeed={matchdaySpreadSeed}
              allowPyro={displayAllowPyro}
              isDerby={isDerbyFixture}
              worldCupMode={worldCupMode}
              activeRareStadiumEvent={isViewingAwayStadium ? null : activeRareStadiumEvent}
              stadiumCondition={isViewingAwayStadium ? 100 : (stadiumCondition ?? 100)}
              showTacticalOverlay={showTacticalOverlay}
              matchdayWeather={matchdayWeather}
              seasonProgress={Math.max(0, Math.min(1, (currentMatchday || 1) / Math.max(1, totalMatchdays || 38)))}
              onOrbitHudChange={handleWebGLOrbitHudChange}
              onWebGLUnavailable={() => setWebglCrashed(true)}
            />
            </React.Suspense>
          </WebGLErrorBoundary>
        ) : (
        <div
          ref={stageRef}
          className="relative w-full h-full flex items-center justify-center will-change-transform"
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
        {/* LAYER 1: GPU-Cached 2x Retina Bitmap (once baked) + Memoized Source Static Stadium SVG */}
        {bitmapReady && bitmapCache.layer1Url && (
          <svg
            viewBox="0 0 800 500"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full overflow-visible pointer-events-none"
            style={{ transform: 'translateZ(0)' }}
            aria-hidden="true"
            data-testid="stadium-layer1-bitmap"
          >
            <image
              href={bitmapCache.layer1Url}
              x="-160"
              y="-100"
              width="1120"
              height="700"
            />
          </svg>
        )}
        <svg
          ref={layer1SvgRef}
          viewBox="0 0 800 500"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full overflow-visible fms-stadium-static-layer"
          style={bitmapReady ? { display: 'none' } : { transform: 'translateZ(0)' }}
          aria-hidden="true"
        >
          {!staticLayersDirty && cachedStaticLayersRef.current
            ? cachedStaticLayersRef.current.layer1Inner
            : (cachedStaticLayersRef.current = {
                key: staticRenderKey,
                layer3Inner: null,
                layer1Inner: (
                  <>
          <defs>
            <linearGradient id="standConcreteGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#647B96' : '#465A75'} />
              <stop offset="100%" stopColor={isDaytime ? '#445770' : '#2C3B50'} />
            </linearGradient>
            <linearGradient id="standUpperGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#7E96B4' : '#5C7290'} />
              <stop offset="100%" stopColor={isDaytime ? '#556B87' : '#3A4D66'} />
            </linearGradient>
            <linearGradient id="standSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#94ACC8' : '#6F86A6'} />
              <stop offset="100%" stopColor={isDaytime ? '#647B98' : '#465B76'} />
            </linearGradient>
            <linearGradient id="megaFacadeWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#CBD5E1' : '#334155'} />
              <stop offset="55%" stopColor={isDaytime ? '#94A3B8' : '#1E293B'} />
              <stop offset="100%" stopColor={isDaytime ? '#64748B' : '#0F172A'} />
            </linearGradient>
            <linearGradient id="megaFacadeRightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#AEBDCB' : '#293548'} />
              <stop offset="55%" stopColor={isDaytime ? '#7E90A4' : '#182233'} />
              <stop offset="100%" stopColor={isDaytime ? '#526378' : '#0B1324'} />
            </linearGradient>
            <linearGradient id="megaRoofCrownGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#F8FAFC' : '#CBD5E1'} />
              <stop offset="55%" stopColor={isDaytime ? '#E2E8F0' : '#94A3B8'} />
              <stop offset="100%" stopColor={isDaytime ? '#CBD5E1' : '#64748B'} />
            </linearGradient>
            <linearGradient id="amateurShedRoofGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#94A3B8' : '#64748B'} />
              <stop offset="100%" stopColor={isDaytime ? '#64748B' : '#334155'} />
            </linearGradient>
            {/* Classic Old-School German Rounded Bowl Gradients (Wallanlage earth berm, raw concrete & galvanized steel roof) */}
            <linearGradient id="germanEmbankmentGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#6B9A63' : '#2C4A38'} />
              <stop offset="60%" stopColor={isDaytime ? '#4E7B4C' : '#1F372A'} />
              <stop offset="100%" stopColor={isDaytime ? '#385B38' : '#13241B'} />
            </linearGradient>
            <linearGradient id="germanConcreteWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#D2CEC4' : '#454C59'} />
              <stop offset="50%" stopColor={isDaytime ? '#ABA69B' : '#2D3440'} />
              <stop offset="100%" stopColor={isDaytime ? '#7E7A70' : '#191E28'} />
            </linearGradient>
            <linearGradient id="germanConcreteRightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#B8B3A8' : '#383F4B'} />
              <stop offset="50%" stopColor={isDaytime ? '#928D82' : '#232934'} />
              <stop offset="100%" stopColor={isDaytime ? '#68645B' : '#131720'} />
            </linearGradient>
            <linearGradient id="germanTrussRoofGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#D5DCE3' : '#64748B'} />
              <stop offset="55%" stopColor={isDaytime ? '#A3B0BE' : '#475569'} />
              <stop offset="100%" stopColor={isDaytime ? '#7B8A9A' : '#334155'} />
            </linearGradient>
            {/* Iconic Allianz Arena ETFE Inflated Diamond Cushion Gradients (Frosted White by Day, Glowing Ruby Red at Night) */}
            <linearGradient id="etfeFacadeFrontGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#FFFFFF' : '#FF4D6D'} />
              <stop offset="52%" stopColor={isDaytime ? '#E8EEF5' : '#DC052D'} />
              <stop offset="100%" stopColor={isDaytime ? '#CBD5E1' : '#880820'} />
            </linearGradient>
            <linearGradient id="etfeFacadeRightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#F1F5F9' : '#E11D48'} />
              <stop offset="52%" stopColor={isDaytime ? '#D4DEE9' : '#B91C1C'} />
              <stop offset="100%" stopColor={isDaytime ? '#B2C0D0' : '#7F1D1D'} />
            </linearGradient>
            {/* Iconic Santiago Bernabéu Brushed Metallic Louver Carapace Gradients */}
            <linearGradient id="metallicLouverFrontGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#F8FAFC' : '#64748B'} />
              <stop offset="50%" stopColor={isDaytime ? '#CBD5E1' : '#334155'} />
              <stop offset="100%" stopColor={isDaytime ? '#94A3B8' : '#1E293B'} />
            </linearGradient>
            <linearGradient id="metallicLouverRightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDaytime ? '#E2E8F0' : '#475569'} />
              <stop offset="50%" stopColor={isDaytime ? '#94A3B8' : '#263244'} />
              <stop offset="100%" stopColor={isDaytime ? '#64748B' : '#151E2E'} />
            </linearGradient>
            <radialGradient id="stadiumShadowGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#090F1A" stopOpacity={isDaytime ? '0.42' : '0.62'} />
              <stop offset="72%" stopColor="#090F1A" stopOpacity={isDaytime ? '0.18' : '0.32'} />
              <stop offset="100%" stopColor="#090F1A" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="playerSpotlightGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
              <stop offset="55%" stopColor="#F8FAFC" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 1. GROUND ENVIRONMENT: Blueprint Grid in Upgrade Inspection Mode | Grounded Park/Meadow for Amateur | Architectural Plaza for Pro & Mega-Arenas */}
          {emptyBowl && (
            <g data-testid="stadium-blueprint-grid" opacity="0.44">
              {[262, 294, 326, 358].map((ru, idx) => {
                const rv = 176 + idx * 21;
                return (
                  <polygon
                    key={`bp-${ru}`}
                    points={polyUV(-ru, ru, -rv, rv, 0)}
                    fill="none"
                    stroke={isDaytime ? 'rgba(255, 255, 255, 0.24)' : 'rgba(226, 232, 240, 0.18)'}
                    strokeWidth={idx === 3 ? '0.95' : '0.65'}
                    strokeDasharray={idx === 3 ? '5 4' : undefined}
                  />
                );
              })}
              {[
                [project(-360, 0, 0), project(360, 0, 0)],
                [project(0, -248, 0), project(0, 248, 0)],
              ].map(([a, b], idx) => (
                <line
                  key={`ray-${idx}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={isDaytime ? 'rgba(255, 255, 255, 0.2)' : 'rgba(226, 232, 240, 0.15)'}
                  strokeWidth="0.7"
                />
              ))}
            </g>
          )}

          {/* AMATEUR (<5k) & SEMI-PRO (5k-10k) GRASSROOTS VILLAGE SURROUND: Meadow Turf, Gravel Path, Clubhouse Pavilion, Trees & White Pitch Rail */}
          {(standGeom.isAmateurGround || standGeom.isSemiProGround) && (
            <g data-testid="amateur-ground-surround">
              {/* Expansive Edge-to-Edge Community Meadow Parkland */}
              <polygon
                points={polyUV(-580, 580, -420, 420, -0.8)}
                fill={isDaytime ? '#3C7A49' : '#1D362B'}
              />
              {/* Subtle Mowed Outer Grass Verge */}
              <polygon
                points={polyUV(-310, 310, -216, 216, -0.4)}
                fill={isDaytime ? '#448752' : '#223E31'}
                stroke={isDaytime ? 'rgba(255,255,255,0.09)' : 'rgba(148,163,184,0.08)'}
                strokeWidth="0.9"
              />
              {/* Local Gravel Footpath & Spectators Standing Perimeter */}
              <polygon
                points={polyUV(-(standBaseU + 22), standBaseU + 22, -(standBaseV + 22), standBaseV + 22, -0.2)}
                fill={isDaytime ? '#9CA3AF' : '#475569'}
                fillOpacity={isDaytime ? '0.46' : '0.38'}
                stroke={isDaytime ? 'rgba(255,255,255,0.22)' : 'rgba(148,163,184,0.2)'}
                strokeWidth="0.8"
              />

              {/* Low White Tubular-Steel Pitch Perimeter Rail on Open Sides Without Stands */}
              <g data-testid="amateur-perimeter-rail">
                {/* Far-left & Far-right wing rails flanking the single main stand */}
                {[
                  [-standBaseU, -topStandHalfU - 3, -(standBaseV + 1), -(standBaseV + 1)],
                  [topStandHalfU + 3, standBaseU, -(standBaseV + 1), -(standBaseV + 1)],
                  // Open near touchline rail (when no bottom stand)
                  ...(!standGeom.hasBottomStand ? [[-standBaseU, standBaseU, standBaseV + 1, standBaseV + 1]] : []),
                  // Open home goal end rail (amateur <5k only)
                  ...(!standGeom.hasHomeEndStand ? [[-(standBaseU + 1), -(standBaseU + 1), -standBaseV, standBaseV]] : []),
                  // Open away goal end rail (<10k)
                  ...(!standGeom.hasAwayEndStand ? [[standBaseU + 1, standBaseU + 1, -standBaseV, standBaseV]] : []),
                ].map(([u1, u2, v1, v2], rIdx) => {
                  const pA = project(u1, v1, 3.2);
                  const pB = project(u2, v2, 3.2);
                  const pA0 = project(u1, v1, 0);
                  const pB0 = project(u2, v2, 0);
                  return (
                    <g key={`rail-${rIdx}`}>
                      <line x1={pA0.x} y1={pA0.y} x2={pB0.x} y2={pB0.y} stroke="rgba(15,23,42,0.25)" strokeWidth="1.2" />
                      <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke={isDaytime ? '#F8FAFC' : '#CBD5E1'} strokeWidth="1.6" />
                      {[0, 0.25, 0.5, 0.75, 1].map((t, pIdx) => {
                        const pu = u1 + (u2 - u1) * t;
                        const pv = v1 + (v2 - v1) * t;
                        const b = project(pu, pv, 0);
                        const top = project(pu, pv, 3.5);
                        return (
                          <line
                            key={`rp-${rIdx}-${pIdx}`}
                            x1={b.x}
                            y1={b.y}
                            x2={top.x}
                            y2={top.y}
                            stroke={isDaytime ? '#E2E8F0' : '#94A3B8'}
                            strokeWidth="1.0"
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </g>

              {/* Cozy Local Village Clubhouse & Canteen Pavilion (Far-Left Wing Beside Main Stand) */}
              {(() => {
                const cU1 = -(topStandHalfU + 64);
                const cU2 = -(topStandHalfU + 12);
                const cV1 = -(standBaseV + 34);
                const cV2 = -(standBaseV + 6);
                const chH = 14;
                const roofPeakZ = 22;
                const midV = (cV1 + cV2) * 0.5;
                return (
                  <g data-testid="amateur-clubhouse">
                    {/* Ground patio slab */}
                    <polygon
                      points={polyUV(cU1 - 6, cU2 + 6, cV1 - 4, cV2 + 5, 0.2)}
                      fill={isDaytime ? '#CBD5E1' : '#475569'}
                      opacity="0.72"
                    />
                    {/* Front wall facing pitch */}
                    <polygon
                      points={polyUV(cU1, cU2, cV2, cV2, chH, chH, 0, 0)}
                      fill={isDaytime ? '#F1ECE1' : '#64748B'}
                      stroke="rgba(30,41,59,0.45)"
                      strokeWidth="0.85"
                    />
                    {/* Right gable side wall */}
                    <polygon
                      points={polyUV(cU2, cU2, cV1, cV2, chH, chH, 0, 0)}
                      fill={isDaytime ? '#DFD8C8' : '#475569'}
                      stroke="rgba(30,41,59,0.45)"
                      strokeWidth="0.85"
                    />
                    {/* Warm illuminated clubhouse windows */}
                    {[-0.3, 0.05, 0.36].map((wf, wIdx) => {
                      const wu = (cU1 + cU2) * 0.5 + wf * (cU2 - cU1);
                      return (
                        <polygon
                          key={`chw-${wIdx}`}
                          points={polyUV(wu - 4.5, wu + 4.5, cV2 + 0.2, cV2 + 0.2, 9.5, 9.5, 4.5, 4.5)}
                          fill={isDaytime ? '#38BDF8' : '#FDE68A'}
                          fillOpacity={isDaytime ? '0.62' : '0.92'}
                          stroke="#1E293B"
                          strokeWidth="0.55"
                        />
                      );
                    })}
                    {/* Pitched Terracotta / Slate Pavilion Roof */}
                    <polygon
                      points={ptsStr([
                        project(cU1 - 3, cV2 + 3, chH - 1),
                        project(cU2 + 3, cV2 + 3, chH - 1),
                        project(cU2 + 3, midV, roofPeakZ),
                        project(cU1 - 3, midV, roofPeakZ),
                      ])}
                      fill={isDaytime ? '#B8543E' : '#6E352B'}
                      stroke="rgba(15,23,42,0.42)"
                      strokeWidth="0.85"
                    />
                    <polygon
                      points={ptsStr([
                        project(cU1 - 3, cV1 - 3, chH - 1),
                        project(cU2 + 3, cV1 - 3, chH - 1),
                        project(cU2 + 3, midV, roofPeakZ),
                        project(cU1 - 3, midV, roofPeakZ),
                      ])}
                      fill={isDaytime ? '#9E4532' : '#572820'}
                      stroke="rgba(15,23,42,0.42)"
                      strokeWidth="0.85"
                    />
                    {/* Small Club Pennant on Clubhouse Roof */}
                    {(() => {
                      const fp = project((cU1 + cU2) * 0.5, midV, roofPeakZ);
                      return (
                        <g>
                          <line x1={fp.x} y1={fp.y} x2={fp.x} y2={fp.y - 10} stroke="#E2E8F0" strokeWidth="1" />
                          <polygon
                            points={`${fp.x},${fp.y - 10} ${fp.x + 7},${fp.y - 7.5} ${fp.x},${fp.y - 5}`}
                            fill={palette.primary}
                          />
                        </g>
                      );
                    })()}
                  </g>
                );
              })()}

              {/* Rustic Local Scoreboard Pole on Far-Right Wing (Amateur <5k only; >=5k has jumbotron) */}
              {standGeom.isAmateurGround && renderCamera !== 'topdown' && (() => {
                const sbBase = project(topStandHalfU + 36, -(standBaseV + 18), 0);
                const sbTop = project(topStandHalfU + 36, -(standBaseV + 18), 18);
                return (
                  <g data-testid="amateur-scoreboard">
                    <line x1={sbBase.x - 6} y1={sbBase.y} x2={sbTop.x - 6} y2={sbTop.y + 4} stroke="#94A3B8" strokeWidth="1.4" />
                    <line x1={sbBase.x + 6} y1={sbBase.y} x2={sbTop.x + 6} y2={sbTop.y + 4} stroke="#94A3B8" strokeWidth="1.4" />
                    <rect
                      x={sbTop.x - 16}
                      y={sbTop.y - 7}
                      width="32"
                      height="13"
                      rx="2"
                      fill="#1E293B"
                      stroke="#E2E8F0"
                      strokeWidth="0.9"
                    />
                  </g>
                );
              })()}

              {/* Stylized Village Trees & Hedgerows Framing the Open Grass Sides */}
              <g data-testid="amateur-trees-hedges">
                {[
                  // Far wing trees beside main stand & clubhouse
                  { u: -242, v: -(standBaseV + 22), r: 10 },
                  { u: -268, v: -(standBaseV + 4), r: 9 },
                  { u: topStandHalfU + 64, v: -(standBaseV + 24), r: 10.5 },
                  { u: topStandHalfU + 86, v: -(standBaseV + 6), r: 8.5 },
                  // Open away-end (right) tree line
                  ...(!standGeom.hasAwayEndStand
                    ? [
                        { u: standBaseU + 32, v: -88, r: 9.5 },
                        { u: standBaseU + 38, v: -28, r: 11 },
                        { u: standBaseU + 34, v: 42, r: 10 },
                        { u: standBaseU + 30, v: 104, r: 9 },
                      ]
                    : []),
                  // Open home-end (left) trees for amateur 1-stand grounds
                  ...(!standGeom.hasHomeEndStand
                    ? [
                        { u: -(standBaseU + 34), v: -76, r: 10 },
                        { u: -(standBaseU + 38), v: 6, r: 11 },
                        { u: -(standBaseU + 32), v: 88, r: 9.5 },
                      ]
                    : []),
                  // Distant trees along open near edge (small, never obstructing pitch)
                  ...(!standGeom.hasBottomStand
                    ? [
                        { u: -158, v: standBaseV + 34, r: 8.5 },
                        { u: -48, v: standBaseV + 38, r: 8 },
                        { u: 72, v: standBaseV + 36, r: 8.5 },
                        { u: 174, v: standBaseV + 32, r: 9 },
                      ]
                    : []),
                ].map((tr, tIdx) => {
                  const base = project(tr.u, tr.v, 0);
                  const crown = project(tr.u, tr.v, 11);
                  const rad = tr.r * standGeom.zoomFactor;
                  return (
                    <g key={`tree-${tIdx}`}>
                      <ellipse cx={base.x + 2} cy={base.y + 1.5} rx={rad * 0.85} ry={rad * 0.42} fill="rgba(15,23,42,0.24)" />
                      <line x1={base.x} y1={base.y} x2={crown.x} y2={crown.y + rad * 0.35} stroke="#5C4033" strokeWidth="2.2" />
                      <circle
                        cx={crown.x}
                        cy={crown.y}
                        r={rad}
                        fill={isDaytime ? (tIdx % 2 === 0 ? '#2E6F40' : '#387D49') : '#1E402E'}
                        stroke={isDaytime ? 'rgba(20,60,32,0.42)' : 'rgba(15,23,42,0.45)'}
                        strokeWidth="0.7"
                      />
                      <circle
                        cx={crown.x - rad * 0.28}
                        cy={crown.y - rad * 0.26}
                        r={rad * 0.48}
                        fill={isDaytime ? '#4FA15D' : '#2C5C42'}
                        opacity="0.75"
                      />
                    </g>
                  );
                })}
              </g>
            </g>
          )}

          {/* 360° Aerial Orbit Grounded Shadow Halo */}
          {isAerial360 && !standGeom.isAmateurGround && (
            <g data-testid="aerial-360-shadow" pointerEvents="none">
              <polygon
                points={ptsStr(
                  roundRectUVPts(
                    standGeom.outerU + 22,
                    standGeom.outerV + 22,
                    (standGeom.isRoundedBowl ? bowlInnerR + standGeom.standDepth : 36) + 20,
                    0,
                    12
                  )
                )}
                fill="rgba(9, 15, 26, 0.36)"
              />
            </g>
          )}

          {/* PRO & MEGA-ARENA GROUNDED ARCHITECTURAL PLAZA / GERMAN WALLANLAGE EMBANKMENT (>= 10,000 seats, Isometric / Inspect only) */}
          {!standGeom.isAmateurGround &&
            !standGeom.isSemiProGround &&
            (renderCamera === 'isometric' || renderCamera === 'inspection') && (
              <g data-testid="stadium-plaza-base">
                {/* Soft Cast Ground Shadow Anchoring the Monumental Arena */}
                <ellipse
                  cx={centerScreen.x}
                  cy={centerScreen.y + (standGeom.isMegaArena ? 22 : 12)}
                  rx={(standGeom.outerU * 0.64 + standGeom.outerV * 0.68) * standGeom.zoomFactor * 1.04}
                  ry={(standGeom.outerU * 0.29 + standGeom.outerV * 0.32) * standGeom.zoomFactor * 1.06}
                  fill="url(#stadiumShadowGrad)"
                />
                {isClassicGermanBowl ? (
                  <g data-testid="german-wallanlage-embankment">
                    {/* Outer Grassy Stadium Park Embankment (Wallanlage) */}
                    <polygon
                      points={ptsStr(
                        roundRectUVPts(
                          standGeom.outerU + (standGeom.isMegaArena ? 34 : 26),
                          standGeom.outerV + (standGeom.isMegaArena ? 30 : 24),
                          bowlInnerR + standGeom.standDepth + (standGeom.isMegaArena ? 32 : 24),
                          -Math.min(18, standGeom.facadeHeight * 0.45) - 2,
                          12
                        )
                      )}
                      fill="url(#germanEmbankmentGrad)"
                      fillOpacity={isDaytime ? '0.84' : '0.72'}
                      stroke={isDaytime ? 'rgba(226, 232, 224, 0.5)' : 'rgba(148, 163, 184, 0.25)'}
                      strokeWidth="1.25"
                    />
                    {/* Classic Concrete Perimeter Footpath Ring */}
                    <polygon
                      points={ptsStr(
                        roundRectUVPts(
                          standGeom.outerU + (standGeom.isMegaArena ? 17 : 12),
                          standGeom.outerV + (standGeom.isMegaArena ? 15 : 10),
                          bowlInnerR + standGeom.standDepth + (standGeom.isMegaArena ? 15 : 10),
                          -Math.min(18, standGeom.facadeHeight * 0.45),
                          12
                        )
                      )}
                      fill={isDaytime ? 'rgba(218, 214, 204, 0.34)' : 'rgba(30, 41, 59, 0.48)'}
                      stroke={isDaytime ? 'rgba(236, 232, 222, 0.58)' : 'rgba(148, 163, 184, 0.28)'}
                      strokeWidth="1.05"
                    />
                    {/* Parkland Trees flanking the outer Wallanlage earth berm */}
                    {[
                      { u: -(standGeom.outerU + 22), v: -70, r: 6.4 },
                      { u: -(standGeom.outerU + 20), v: -28, r: 5.5 },
                      { u: -(standGeom.outerU + 21), v: 26, r: 5.8 },
                      { u: -88, v: -(standGeom.outerV + 20), r: 6.0 },
                      { u: 84, v: -(standGeom.outerV + 20), r: 5.8 },
                      { u: standGeom.outerU + 22, v: -56, r: 5.6 },
                      { u: standGeom.outerU + 21, v: 22, r: 5.4 },
                    ].map((tr, tIdx) => {
                      const pt = project(tr.u, tr.v, -Math.min(14, standGeom.facadeHeight * 0.36));
                      const rad = tr.r * Math.max(0.78, standGeom.zoomFactor);
                      return (
                        <g key={`ger-tree-${tIdx}`} opacity={isDaytime ? '0.9' : '0.74'}>
                          <circle cx={pt.x + 1.8} cy={pt.y + 2.2} r={rad} fill="#0F172A" opacity="0.24" />
                          <circle cx={pt.x} cy={pt.y} r={rad} fill={isDaytime ? '#35663E' : '#1E3A2C'} />
                          <circle
                            cx={pt.x - rad * 0.25}
                            cy={pt.y - rad * 0.25}
                            r={rad * 0.48}
                            fill={isDaytime ? '#5B9A62' : '#2E5842'}
                            opacity="0.78"
                          />
                        </g>
                      );
                    })}
                  </g>
                ) : (
                  /* Clean Architectural Concourse Apron Ring */
                  <polygon
                    points={
                      standGeom.isRoundedBowl
                        ? ptsStr(
                            roundRectUVPts(
                              standGeom.outerU + (standGeom.isMegaArena ? 26 : 16),
                              standGeom.outerV + (standGeom.isMegaArena ? 24 : 15),
                              bowlInnerR + standGeom.standDepth + (standGeom.isMegaArena ? 24 : 15),
                              -Math.min(18, standGeom.facadeHeight * 0.45),
                              9
                            )
                          )
                        : polyUV(
                            -(standBaseU + standGeom.standDepth + (standGeom.isMegaArena ? 20 : 12)),
                            standBaseU + standGeom.standDepth + (standGeom.isMegaArena ? 20 : 12),
                            -(standBaseV + standGeom.standDepth + (standGeom.isMegaArena ? 18 : 12)),
                            isBomboneraLayout
                              ? standBaseV + palcosDepth + 14
                              : standBaseV + standGeom.standDepth + (standGeom.isMegaArena ? 18 : 12),
                            -Math.min(18, standGeom.facadeHeight * 0.45)
                          )
                    }
                    fill={
                      iconicStadium?.facadeStyle === 'etfe_diamond_cushions' && !isDaytime
                        ? 'rgba(220, 5, 45, 0.24)'
                        : isDaytime
                        ? 'rgba(226, 232, 240, 0.14)'
                        : 'rgba(15, 23, 42, 0.34)'
                    }
                    stroke={
                      iconicStadium?.facadeStyle === 'etfe_diamond_cushions' && !isDaytime
                        ? 'rgba(255, 77, 109, 0.52)'
                        : isDaytime
                        ? 'rgba(255, 255, 255, 0.22)'
                        : 'rgba(148, 163, 184, 0.18)'
                    }
                    strokeWidth={iconicStadium?.facadeStyle === 'etfe_diamond_cushions' && !isDaytime ? '1.6' : '1.0'}
                  />
                )}
              </g>
            )}

          {/* 2. OUTER STADIUM SHELL & EXPANDING STAND DECKS */}
          <g data-testid={`stadium-tier-${scaleBand}`}>
            {/* Enclosed Pro Outer Bowl Shell (Omitted in endzone & on open-corner 4-stand grounds so no floating corner wings appear) */}
            {!standGeom.isAmateurGround &&
              !standGeom.isSemiProGround &&
              renderCamera !== 'endzone' &&
              (standGeom.isRoundedBowl || standGeom.hasCorners) && (
                <>
                  {standGeom.isRoundedBowl ? (
                    <polygon
                      points={ptsStr(
                        roundRectUVPts(
                          standGeom.outerU,
                          standGeom.outerV,
                          bowlInnerR + standGeom.standDepth + 4,
                          fgTierHeight * 0.45,
                          10
                        )
                      )}
                      fill={isDaytime ? '#2B3E56' : '#1B2739'}
                      stroke={palette.primary}
                      strokeOpacity={standGeom.isMegaArena ? 0.78 : 0.55}
                      strokeWidth={standGeom.isMegaArena ? 2.2 : 1.3}
                    />
                  ) : (
                    <polygon
                      points={polyUV(
                        -(standBaseU + standGeom.standDepth),
                        standBaseU + standGeom.standDepth,
                        -(standBaseV + standGeom.standDepth),
                        isBomboneraLayout ? standBaseV + palcosDepth : standBaseV + standGeom.standDepth,
                        2
                      )}
                      fill={isDaytime ? '#2B3E56' : '#1B2739'}
                      stroke={palette.primary}
                      strokeOpacity={standGeom.isMegaArena ? 0.65 : 0.45}
                      strokeWidth={standGeom.isMegaArena ? 1.6 : 1.1}
                    />
                  )}

                  {/* Subtle Architectural Rim Accent behind Top & Home Stands (60k+ Mega-Arenas) */}
                  {standGeom.isMegaArena && <g data-testid="mega-arena-outer-crown" />}
                </>
              )}

            {/* FLOODLIGHT PYLONS (Slim village poles for amateur 1.8k-5k, classic 4-corner lattice towers for mid-tier, iconic Flutlichtmasten for Classic German Rounded Bowls at all sizes!) */}
            {standGeom.hasFloodlightPylons &&
              !isClassicGermanBowl &&
              !iconicStadium?.suppressCornerFloodlightPylons &&
              [
                {
                  u: -(standGeom.isAmateurGround ? P_U + 22 : standGeom.outerU - 8),
                  v: -(standGeom.isAmateurGround ? P_V + 20 : standGeom.outerV - 8),
                  zTop: standGeom.isAmateurGround ? 30 : standGeom.tierHeight + 26,
                },
                {
                  u: standGeom.isAmateurGround ? P_U + 22 : standGeom.outerU - 8,
                  v: -(standGeom.isAmateurGround ? P_V + 20 : standGeom.outerV - 8),
                  zTop: standGeom.isAmateurGround ? 30 : Math.max(26, rightTierHeight + 24),
                },
                {
                  u: -(standGeom.isAmateurGround ? P_U + 22 : standGeom.outerU - 8),
                  v: standGeom.isAmateurGround ? P_V + 20 : standGeom.outerV - 8,
                  zTop: standGeom.isAmateurGround ? 28 : Math.max(24, fgTierHeight + 22),
                },
                {
                  u: standGeom.isAmateurGround ? P_U + 22 : standGeom.outerU - 8,
                  v: standGeom.isAmateurGround ? P_V + 20 : standGeom.outerV - 8,
                  zTop: standGeom.isAmateurGround ? 28 : Math.max(24, fgTierHeight + 22),
                  skipOnOpenPro: !standGeom.isAmateurGround && !standGeom.isSemiProGround && !standGeom.hasCorners,
                },
              ]
                .filter((p) => !('skipOnOpenPro' in p && p.skipOnOpenPro))
                .map((p, idx) => {
                  const base = project(p.u, p.v, 0);
                  const top = project(p.u, p.v, p.zTop);
                  const isVillagePole = standGeom.isAmateurGround;
                  return (
                    <g key={`pylon-${idx}`} data-testid="stadium-floodlight-pylon">
                      <line
                        x1={base.x}
                        y1={base.y}
                        x2={top.x}
                        y2={top.y}
                        stroke="#CBD5E1"
                        strokeWidth={isVillagePole ? '1.35' : '2.1'}
                      />
                      {!isVillagePole && (
                        <line
                          x1={base.x + 2.4}
                          y1={base.y}
                          x2={top.x + 1.2}
                          y2={top.y}
                          stroke="#94A3B8"
                          strokeWidth="1.0"
                          opacity="0.7"
                        />
                      )}
                      {!isDaytime && (
                        <circle cx={top.x} cy={top.y} r={isVillagePole ? '9' : '14'} fill="#FEF08A" opacity="0.16" />
                      )}
                      <rect
                        x={top.x - (isVillagePole ? 4.2 : 6.5)}
                        y={top.y - (isVillagePole ? 2.2 : 3.2)}
                        width={isVillagePole ? '8.4' : '13'}
                        height={isVillagePole ? '3.8' : '5.4'}
                        rx="1.2"
                        fill="#1E293B"
                        stroke="#CBD5E1"
                        strokeWidth="0.7"
                      />
                      {(isVillagePole ? [-2, 2] : [-4, -1.3, 1.3, 4]).map((dx) => (
                        <circle
                          key={`lamp-${dx}`}
                          cx={top.x + dx}
                          cy={top.y - 0.3}
                          r={isVillagePole ? '0.95' : '1.15'}
                          fill={isDaytime ? '#E2E8F0' : '#FEF9C3'}
                        />
                      ))}
                    </g>
                  );
                })}

            {/* ICONIC OLD-SCHOOL GERMAN LATTICE FLOODLIGHT MASTS (Flutlichtmasten hugging the sweeping curved corners) */}
            {isClassicGermanBowl &&
              renderCamera !== 'endzone' &&
              (() => {
                const mastR = bowlInnerR + standGeom.standDepth + 9;
                const diag = 0.7071;
                const mastHeight = standGeom.tierHeight + (standGeom.isMegaArena ? 50 : 38);
                const mastCorners: Array<{ uSign: -1 | 1; vSign: -1 | 1; zTop: number; topDownOnly?: boolean }> = [
                  { uSign: -1, vSign: -1, zTop: mastHeight },
                  { uSign: 1, vSign: -1, zTop: Math.max(rightTierHeight + 40, mastHeight * 0.88) },
                  { uSign: -1, vSign: 1, zTop: Math.max(fgTierHeight + 40, mastHeight * 0.86) },
                  { uSign: 1, vSign: 1, zTop: Math.max(fgTierHeight + 36, mastHeight * 0.82), topDownOnly: true },
                ];
                return (
                  <g data-testid="german-floodlight-masts">
                    {mastCorners
                      .filter((m) => !m.topDownOnly || renderCamera === 'topdown')
                      .map((m, idx) => {
                        const mu = m.uSign * (straightHalfU + mastR * diag);
                        const mv = m.vSign * (straightHalfV + mastR * diag);
                        const base = project(mu, mv, -4);
                        const top = project(mu, mv, m.zTop);
                        const halfWBase = standGeom.isMegaArena ? 3.5 : 2.9;
                        const halfWTop = standGeom.isMegaArena ? 1.65 : 1.35;
                        const headW = standGeom.isMegaArena ? 23 : 19;
                        const headH = standGeom.isMegaArena ? 9.0 : 7.6;
                        const rungs = [0.22, 0.44, 0.66, 0.86];
                        return (
                          <g key={`ger-mast-${idx}`} data-testid="stadium-floodlight-pylon">
                            {/* Tapered Twin-Leg Steel Lattice Mast (crisp dark galvanized steel in daylight, cool steel at night) */}
                            <line
                              x1={base.x - halfWBase}
                              y1={base.y}
                              x2={top.x - halfWTop}
                              y2={top.y + 3.5}
                              stroke={isDaytime ? '#334155' : '#94A3B8'}
                              strokeWidth="1.9"
                            />
                            <line
                              x1={base.x + halfWBase}
                              y1={base.y}
                              x2={top.x + halfWTop}
                              y2={top.y + 3.5}
                              stroke={isDaytime ? '#475569' : '#64748B'}
                              strokeWidth="1.65"
                            />
                            {/* Classic Lattice X Cross-Bracing */}
                            {rungs.map((f, rIdx) => {
                              const prevF = rIdx === 0 ? 0.04 : rungs[rIdx - 1];
                              const xL1 = base.x - halfWBase + (top.x - halfWTop - (base.x - halfWBase)) * prevF;
                              const xR1 = base.x + halfWBase + (top.x + halfWTop - (base.x + halfWBase)) * prevF;
                              const y1 = base.y + (top.y + 3.5 - base.y) * prevF;
                              const xL2 = base.x - halfWBase + (top.x - halfWTop - (base.x - halfWBase)) * f;
                              const xR2 = base.x + halfWBase + (top.x + halfWTop - (base.x + halfWBase)) * f;
                              const y2 = base.y + (top.y + 3.5 - base.y) * f;
                              return (
                                <g key={`brace-${rIdx}`} stroke={isDaytime ? '#475569' : '#7C8DA3'} strokeWidth="0.9" opacity="0.88">
                                  <line x1={xL1} y1={y1} x2={xR2} y2={y2} />
                                  <line x1={xR1} y1={y1} x2={xL2} y2={y2} />
                                  <line x1={xL2} y1={y2} x2={xR2} y2={y2} />
                                </g>
                              );
                            })}
                            {/* Crossbar mounting yoke */}
                            <line
                              x1={top.x - headW * 0.44}
                              y1={top.y + headH * 0.52}
                              x2={top.x + headW * 0.44}
                              y2={top.y + headH * 0.52}
                              stroke={isDaytime ? '#334155' : '#94A3B8'}
                              strokeWidth="1.3"
                            />
                            {/* Night Warm Halogen Floodlight Bloom */}
                            {!isDaytime && (
                              <>
                                <circle cx={top.x} cy={top.y} r={standGeom.isMegaArena ? '25' : '19'} fill="#FEF08A" opacity="0.15" />
                                <circle cx={top.x} cy={top.y} r={standGeom.isMegaArena ? '13.5' : '10.5'} fill="#FEF9C3" opacity="0.26" />
                              </>
                            )}
                            {/* Classic Wide Rectangular 2x5 German Floodlight Head Box */}
                            <rect
                              x={top.x - headW * 0.5}
                              y={top.y - headH * 0.5}
                              width={headW}
                              height={headH}
                              rx="1.3"
                              fill="#0F172A"
                              stroke={isDaytime ? '#CBD5E1' : '#94A3B8'}
                              strokeWidth="1.05"
                            />
                            {[-0.38, -0.19, 0, 0.19, 0.38].map((fx, lIdx) => (
                              <g key={`glamp-${lIdx}`}>
                                <circle
                                  cx={top.x + headW * fx}
                                  cy={top.y - headH * 0.2}
                                  r="1.15"
                                  fill={isDaytime ? '#F8FAFC' : '#FFFBEB'}
                                />
                                <circle
                                  cx={top.x + headW * fx}
                                  cy={top.y + headH * 0.2}
                                  r="1.15"
                                  fill={isDaytime ? '#CBD5E1' : '#FEF08A'}
                                />
                              </g>
                            ))}
                          </g>
                        );
                      })}
                  </g>
                );
              })()}

            {/* TOP MAIN / OPPOSITE STAND (Always present — compact freestanding tribune on Amateur grounds, towering 3–4 deck stand on 60k+ Mega-Arenas) */}
            <g data-testid={standGeom.isAmateurGround ? 'amateur-single-stand' : 'top-main-stand'}>
              {/* Freestanding end gable walls on amateur & semi-pro main stands so it reads as a standalone local tribune */}
              {(standGeom.isAmateurGround || standGeom.isSemiProGround) && (
                <>
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      -topStandHalfU,
                      -(standBaseV + standGeom.standDepth),
                      -standBaseV,
                      standGeom.tierHeight,
                      4,
                      0,
                      0
                    )}
                    fill={isDaytime ? '#5B6E84' : '#334155'}
                    stroke="rgba(15,23,42,0.45)"
                    strokeWidth="0.85"
                  />
                  <polygon
                    points={polyUV(
                      topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth),
                      -standBaseV,
                      standGeom.tierHeight,
                      4,
                      0,
                      0
                    )}
                    fill={isDaytime ? '#4A5B70' : '#253347'}
                    stroke="rgba(15,23,42,0.45)"
                    strokeWidth="0.85"
                  />
                </>
              )}
              <polygon
                points={polyUV(
                  -topStandHalfU,
                  topStandHalfU,
                  -(standBaseV + standGeom.standDepth),
                  -standBaseV,
                  standGeom.tierHeight,
                  standGeom.tierHeight,
                  4,
                  4
                )}
                fill="url(#standConcreteGrad)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.1"
              />
              {standGeom.hasUpperRing && (
                <>
                  {/* Subtle recessed cantilever shadow lip under Upper Deck */}
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth * 0.54),
                      -(standBaseV + standGeom.standDepth * 0.49),
                      standGeom.tierHeight * 0.54,
                      standGeom.tierHeight * 0.54,
                      standGeom.tierHeight * 0.49,
                      standGeom.tierHeight * 0.49
                    )}
                    fill="#0B1220"
                    opacity="0.65"
                  />
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth),
                      -(standBaseV + standGeom.standDepth * 0.52),
                      standGeom.tierHeight + (standGeom.isMegaArena ? 11 : 7),
                      standGeom.tierHeight + (standGeom.isMegaArena ? 11 : 7),
                      standGeom.tierHeight * 0.56,
                      standGeom.tierHeight * 0.56
                    )}
                    fill="url(#standUpperGrad)"
                    stroke="rgba(255,255,255,0.24)"
                    strokeWidth="0.9"
                  />
                </>
              )}
              {/* Elevated 3rd / 4th Sky-Deck Step for 60k+ Mega-Arenas */}
              {standGeom.isMegaArena && (
                <>
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth * 0.79),
                      -(standBaseV + standGeom.standDepth * 0.75),
                      standGeom.tierHeight * 0.84,
                      standGeom.tierHeight * 0.84,
                      standGeom.tierHeight * 0.78,
                      standGeom.tierHeight * 0.78
                    )}
                    fill="#090F1C"
                    opacity="0.72"
                  />
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth),
                      -(standBaseV + standGeom.standDepth * 0.77),
                      standGeom.tierHeight + (standGeom.capacityTier === 'colossus' ? 16 : 12),
                      standGeom.tierHeight + (standGeom.capacityTier === 'colossus' ? 16 : 12),
                      standGeom.tierHeight * 0.82,
                      standGeom.tierHeight * 0.82
                    )}
                    fill="url(#standSkyGrad)"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="0.95"
                  />
                </>
              )}
              <polygon
                points={polyUV(-topStandHalfU, topStandHalfU, -standBaseV, -standBaseV, 4, 4, 0, 0)}
                fill={bannerTheme.primary}
                opacity="0.94"
                data-testid="top-stand-fascia"
              />
              {fanSectionConfig.topStandMiniBanners.length > 0 &&
                !standGeom.isAmateurGround &&
                renderRailMiniBanners(fanSectionConfig.topStandMiniBanners, 'top')}

              {/* Modest Pitched Corrugated/Timber Shed Roof on Amateur (1.8k–5k) & Semi-Pro (5k–10k) Main Stand */}
              {(standGeom.hasMainStandShedRoof || standGeom.isSemiProGround) && (
                <g data-testid="amateur-main-stand-roof">
                  {/* Slim steel stanchion support posts along the front lip */}
                  {[-0.86, -0.44, 0, 0.44, 0.86].map((frac, sIdx) => {
                    const su = topStandHalfU * frac;
                    const bot = project(su, -(standBaseV + 2), 4);
                    const top = project(su, -(standBaseV + 2), standGeom.tierHeight + 5);
                    return (
                      <line
                        key={`stanchion-${sIdx}`}
                        x1={bot.x}
                        y1={bot.y}
                        x2={top.x}
                        y2={top.y}
                        stroke="#CBD5E1"
                        strokeWidth="1.05"
                        opacity="0.72"
                      />
                    );
                  })}
                  {/* Sloped corrugated roof overhang covering back ~68% of the single stand */}
                  <polygon
                    points={polyUV(
                      -(topStandHalfU + 3),
                      topStandHalfU + 3,
                      -(standBaseV + standGeom.standDepth + 2),
                      -(standBaseV + standGeom.standDepth * 0.34),
                      standGeom.tierHeight + 8,
                      standGeom.tierHeight + 8,
                      standGeom.tierHeight + 5.5,
                      standGeom.tierHeight + 5.5
                    )}
                    fill="url(#amateurShedRoofGrad)"
                    fillOpacity="0.62"
                    stroke={palette.primary}
                    strokeOpacity="0.82"
                    strokeWidth="1.25"
                  />
                </g>
              )}
            </g>

            {/* LEFT HOME ULTRAS STAND (Present on Semi-Pro 5k+ and Pro/Mega 10k+; OMITTED on Amateur <5k 1-stand grounds!) */}
            {standGeom.hasHomeEndStand && (
              <g data-testid="home-end-stand-deck">
                <polygon
                  points={polyUV(
                    -(standBaseU + standGeom.standDepth),
                    -standBaseU,
                    -homeStandHalfV,
                    homeStandHalfV,
                    standGeom.isSemiProGround ? Math.round(standGeom.tierHeight * 0.72) : standGeom.tierHeight,
                    4,
                    4,
                    standGeom.isSemiProGround ? Math.round(standGeom.tierHeight * 0.72) : standGeom.tierHeight
                  )}
                  fill="url(#standConcreteGrad)"
                  stroke={bannerTheme.primary}
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                {standGeom.hasUpperRing && (
                  <polygon
                    points={polyUV(
                      -(standBaseU + standGeom.standDepth),
                      -(standBaseU + standGeom.standDepth * 0.52),
                      -homeStandHalfV,
                      homeStandHalfV,
                      standGeom.tierHeight + (standGeom.isMegaArena ? 9 : 5),
                      standGeom.tierHeight * 0.56,
                      standGeom.tierHeight * 0.56,
                      standGeom.tierHeight + (standGeom.isMegaArena ? 9 : 5)
                    )}
                    fill="url(#standUpperGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.85"
                  />
                )}
                {standGeom.isMegaArena && (
                  <polygon
                    points={polyUV(
                      -(standBaseU + standGeom.standDepth),
                      -(standBaseU + standGeom.standDepth * 0.77),
                      -homeStandHalfV,
                      homeStandHalfV,
                      standGeom.tierHeight + (standGeom.capacityTier === 'colossus' ? 14 : 10),
                      standGeom.tierHeight * 0.80,
                      standGeom.tierHeight * 0.80,
                      standGeom.tierHeight + (standGeom.capacityTier === 'colossus' ? 14 : 10)
                    )}
                    fill="url(#standSkyGrad)"
                    stroke="rgba(255,255,255,0.26)"
                    strokeWidth="0.9"
                  />
                )}
              </g>
            )}

            {/* RIGHT AWAY END STAND (Present on 10k+ 4-stand grounds; OMITTED on Amateur & Semi-Pro!) */}
            {standGeom.hasAwayEndStand && (
              <g data-testid="away-end-stand-deck">
                <polygon
                  points={polyUV(
                    standBaseU,
                    standBaseU + standGeom.standDepth,
                    -straightHalfV,
                    straightHalfV,
                    3,
                    rightTierHeight,
                    rightTierHeight,
                    3
                  )}
                  fill="url(#standConcreteGrad)"
                  stroke={bannerTheme.primary}
                  strokeOpacity="0.52"
                  strokeWidth="1.2"
                />
                {standGeom.hasUpperRing && (
                  <polygon
                    points={polyUV(
                      standBaseU + standGeom.standDepth * 0.52,
                      standBaseU + standGeom.standDepth,
                      -straightHalfV,
                      straightHalfV,
                      rightTierHeight * 0.56,
                      rightTierHeight + (standGeom.isMegaArena ? 4 : 1.5),
                      rightTierHeight + (standGeom.isMegaArena ? 4 : 1.5),
                      rightTierHeight * 0.56
                    )}
                    fill="url(#standUpperGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.85"
                  />
                )}
              </g>
            )}

            {/* CORNER BOWLS: Smooth curved arcs for Rounded/Track Bowls vs sharp mitered corners for English Box (10k+ only) */}
            {standGeom.hasCorners &&
              (standGeom.isRoundedBowl ? (
                <g data-testid="rounded-corner-stands">
                  <polygon
                    points={curvedCornerStandUV(
                      -1,
                      -1,
                      straightHalfU,
                      straightHalfV,
                      bowlInnerR,
                      standGeom.standDepth,
                      4,
                      4,
                      standGeom.tierHeight + (standGeom.isMegaArena ? 12 : standGeom.hasUpperRing ? 7 : 0),
                      standGeom.tierHeight + (standGeom.isMegaArena ? 10 : 0)
                    )}
                    fill="url(#standConcreteGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.9"
                  />
                  <polygon
                    points={curvedCornerStandUV(
                      1,
                      -1,
                      straightHalfU,
                      straightHalfV,
                      bowlInnerR,
                      standGeom.standDepth,
                      4,
                      3,
                      standGeom.tierHeight + (standGeom.isMegaArena ? 12 : standGeom.hasUpperRing ? 7 : 0),
                      rightTierHeight + (standGeom.isMegaArena ? 4 : 0)
                    )}
                    fill="url(#standConcreteGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.9"
                  />
                  <polygon
                    points={curvedCornerStandUV(
                      -1,
                      1,
                      straightHalfU,
                      straightHalfV,
                      bowlInnerR,
                      standGeom.standDepth,
                      2,
                      4,
                      fgTierHeight + (standGeom.isMegaArena ? 4 : standGeom.hasUpperRing ? 2 : 0),
                      standGeom.tierHeight + (standGeom.isMegaArena ? 10 : 0)
                    )}
                    fill="url(#standConcreteGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.9"
                  />
                  <polygon
                    points={curvedCornerStandUV(
                      1,
                      1,
                      straightHalfU,
                      straightHalfV,
                      bowlInnerR,
                      standGeom.standDepth,
                      2,
                      3,
                      fgTierHeight + (standGeom.isMegaArena ? 4 : standGeom.hasUpperRing ? 2 : 0),
                      rightTierHeight + (standGeom.isMegaArena ? 4 : 0)
                    )}
                    fill="url(#standConcreteGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="0.9"
                  />
                </g>
              ) : (() => {
                const topOuterZ =
                  standGeom.tierHeight +
                  (standGeom.capacityTier === 'colossus'
                    ? 16
                    : standGeom.isMegaArena
                    ? 12
                    : standGeom.hasUpperRing
                    ? 7
                    : 0);
                const homeOuterZ =
                  standGeom.tierHeight +
                  (standGeom.capacityTier === 'colossus'
                    ? 14
                    : standGeom.isMegaArena
                    ? 10
                    : standGeom.hasUpperRing
                    ? 5
                    : 0);
                const rightCornerZ =
                  rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0);
                const fgCornerZ =
                  fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0);
                const outerStandU = standBaseU + standGeom.standDepth;
                const outerStandV = standBaseV + standGeom.standDepth;
                return (
                  <g data-testid="angular-corner-stands">
                    {/* Top-Left Angular Corner */}
                    <polygon
                      points={polyUV(
                        -outerStandU,
                        -standBaseU,
                        -outerStandV,
                        -standBaseV,
                        Math.max(topOuterZ, homeOuterZ),
                        topOuterZ,
                        4,
                        homeOuterZ
                      )}
                      fill="url(#standConcreteGrad)"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.9"
                    />
                    {/* Top-Right Angular Corner (Level outer right edge at rightCornerZ to meet right facade seamlessly) */}
                    <polygon
                      points={polyUV(
                        standBaseU,
                        outerStandU,
                        -outerStandV,
                        -standBaseV,
                        topOuterZ,
                        rightCornerZ,
                        rightCornerZ,
                        3.5
                      )}
                      fill="url(#standConcreteGrad)"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.9"
                    />
                    {/* Bottom-Left & Bottom-Right Angular Corners (Omitted on La Bombonera where sheer Palcos VIP wall closes the +v touchline) */}
                    {!isBomboneraLayout && (
                      <>
                        {/* Bottom-Left Angular Corner (Level outer front edge at fgCornerZ to meet front facade seamlessly) */}
                        <polygon
                          points={polyUV(
                            -outerStandU,
                            -standBaseU,
                            standBaseV,
                            outerStandV,
                            homeOuterZ,
                            2,
                            fgCornerZ,
                            fgCornerZ
                          )}
                          fill="url(#standConcreteGrad)"
                          stroke="rgba(255,255,255,0.22)"
                          strokeWidth="0.9"
                        />
                        {/* Bottom-Right Angular Corner (Clean 90-degree miter matching both front & right exterior walls) */}
                        <polygon
                          points={polyUV(
                            standBaseU,
                            outerStandU,
                            standBaseV,
                            outerStandV,
                            2.5,
                            rightCornerZ,
                            fgCornerZ,
                            fgCornerZ
                          )}
                          fill="url(#standConcreteGrad)"
                          stroke="rgba(255,255,255,0.22)"
                          strokeWidth="0.9"
                        />
                      </>
                    )}
                  </g>
                );
              })())}

            {/* 3D END GABLE WALLS FOR OPEN-CORNER FREESTANDING STANDS (Top & Home Ends; closes open side faces cleanly) */}
            {standGeom.hasBottomStand &&
              !standGeom.hasCorners &&
              (renderCamera === 'isometric' || renderCamera === 'inspection') && (() => {
                const topOuterZ =
                  standGeom.tierHeight + (standGeom.hasUpperRing ? 7 : 0);
                const homeOuterZ =
                  standGeom.tierHeight + (standGeom.hasUpperRing ? 5 : 0);
                const outerStandU = standBaseU + standGeom.standDepth;
                const outerStandV = standBaseV + standGeom.standDepth;
                return (
                  <g data-testid="open-corner-gable-walls">
                    {/* Top Stand Right Open-End Gable Wall */}
                    <polygon
                      points={ptsStr([
                        project(topStandHalfU, -standBaseV, 4),
                        project(topStandHalfU, -outerStandV, topOuterZ),
                        project(topStandHalfU, -outerStandV, 0),
                        project(topStandHalfU, -standBaseV, 0),
                      ])}
                      fill="url(#megaFacadeRightGrad)"
                      stroke={isDaytime ? 'rgba(255,255,255,0.24)' : 'rgba(148,163,184,0.24)'}
                      strokeWidth="0.9"
                    />
                    {/* Home End Stand Bottom Open-End Gable Wall */}
                    <polygon
                      points={ptsStr([
                        project(-standBaseU, homeStandHalfV, 4),
                        project(-outerStandU, homeStandHalfV, homeOuterZ),
                        project(-outerStandU, homeStandHalfV, 0),
                        project(-standBaseU, homeStandHalfV, 0),
                      ])}
                      fill="url(#megaFacadeWallGrad)"
                      stroke={isDaytime ? 'rgba(255,255,255,0.28)' : 'rgba(148,163,184,0.26)'}
                      strokeWidth="0.9"
                    />
                  </g>
                );
              })()}

            {/* AUTHENTIC STADIUM FAN SECTIONS: Clean Stepped Concrete Tier Risers, Radial Gangway Stairs & Vomitory Tunnels */}
            <g data-testid="fan-section-aisles">
              {/* Horizontal Tier Risers only on stands that actually exist */}
              {(standGeom.capacityTier === 'colossus'
                ? [0.22, 0.46, 0.70, 0.88]
                : standGeom.hasThirdTier
                ? [0.26, 0.52, 0.78]
                : standGeom.isAmateurGround
                ? [0.35, 0.70]
                : [0.34, 0.68]
              ).map((frac, idx) => (
                <g key={`step-${idx}`} opacity={idx === 1 && standGeom.hasUpperRing ? 0.44 : 0.28}>
                  {/* Top Stand Riser */}
                  <line
                    x1={project(-topStandHalfU, -(standBaseV + standGeom.standDepth * frac), 4 + (standGeom.tierHeight - 4) * frac).x}
                    y1={project(-topStandHalfU, -(standBaseV + standGeom.standDepth * frac), 4 + (standGeom.tierHeight - 4) * frac).y}
                    x2={project(topStandHalfU, -(standBaseV + standGeom.standDepth * frac), 4 + (standGeom.tierHeight - 4) * frac).x}
                    y2={project(topStandHalfU, -(standBaseV + standGeom.standDepth * frac), 4 + (standGeom.tierHeight - 4) * frac).y}
                    stroke="#E2E8F0"
                    strokeWidth="0.85"
                  />
                  {/* Bottom Foreground Stand Riser (10k+ only, omitted on La Bombonera Palcos wall) */}
                  {standGeom.hasBottomStand && !isBomboneraLayout && (
                    <line
                      x1={project(-straightHalfU, standBaseV + standGeom.standDepth * frac, 2 + (fgTierHeight - 2) * frac).x}
                      y1={project(-straightHalfU, standBaseV + standGeom.standDepth * frac, 2 + (fgTierHeight - 2) * frac).y}
                      x2={project(straightHalfU, standBaseV + standGeom.standDepth * frac, 2 + (fgTierHeight - 2) * frac).x}
                      y2={project(straightHalfU, standBaseV + standGeom.standDepth * frac, 2 + (fgTierHeight - 2) * frac).y}
                      stroke="#E2E8F0"
                      strokeWidth="0.85"
                    />
                  )}
                  {/* Home End Riser (5k+ only) */}
                  {standGeom.hasHomeEndStand && (
                    <line
                      x1={project(-(standBaseU + standGeom.standDepth * frac), -homeStandHalfV, 4 + ((standGeom.isSemiProGround ? standGeom.tierHeight * 0.72 : standGeom.tierHeight) - 4) * frac).x}
                      y1={project(-(standBaseU + standGeom.standDepth * frac), -homeStandHalfV, 4 + ((standGeom.isSemiProGround ? standGeom.tierHeight * 0.72 : standGeom.tierHeight) - 4) * frac).y}
                      x2={project(-(standBaseU + standGeom.standDepth * frac), homeStandHalfV, 4 + ((standGeom.isSemiProGround ? standGeom.tierHeight * 0.72 : standGeom.tierHeight) - 4) * frac).x}
                      y2={project(-(standBaseU + standGeom.standDepth * frac), homeStandHalfV, 4 + ((standGeom.isSemiProGround ? standGeom.tierHeight * 0.72 : standGeom.tierHeight) - 4) * frac).y}
                      stroke="#E2E8F0"
                      strokeWidth="0.85"
                    />
                  )}
                  {/* Away End Riser (10k+ only) */}
                  {standGeom.hasAwayEndStand && (
                    <line
                      x1={project(standBaseU + standGeom.standDepth * frac, -straightHalfV, 3 + (rightTierHeight - 3) * frac).x}
                      y1={project(standBaseU + standGeom.standDepth * frac, -straightHalfV, 3 + (rightTierHeight - 3) * frac).y}
                      x2={project(standBaseU + standGeom.standDepth * frac, straightHalfV, 3 + (rightTierHeight - 3) * frac).x}
                      y2={project(standBaseU + standGeom.standDepth * frac, straightHalfV, 3 + (rightTierHeight - 3) * frac).y}
                      stroke="#E2E8F0"
                      strokeWidth="0.85"
                    />
                  )}
                </g>
              ))}

              {/* Mid-Tier Illuminated LED Concourse Ribbon separating Lower & Upper Decks */}
              {standGeom.hasUpperRing && (
                <g data-testid="mid-tier-led-ribbon">
                  <polygon
                    points={polyUV(
                      -topStandHalfU,
                      topStandHalfU,
                      -(standBaseV + standGeom.standDepth * 0.535),
                      -(standBaseV + standGeom.standDepth * 0.485),
                      standGeom.tierHeight * 0.56,
                      standGeom.tierHeight * 0.56,
                      standGeom.tierHeight * 0.52,
                      standGeom.tierHeight * 0.52
                    )}
                    fill={
                      iconicStadium?.tierBandColors
                        ? iconicStadium.tierBandColors[1]
                        : standGeom.isMegaArena
                        ? '#0B1220'
                        : palette.primary
                    }
                    stroke={iconicStadium?.tierBandColors ? iconicStadium.tierBandColors[0] : palette.primary}
                    strokeWidth={standGeom.isMegaArena || iconicStadium?.tierBandColors ? '1.35' : '0.4'}
                    opacity="0.92"
                  />
                  {standGeom.isMegaArena && (
                    <line
                      x1={project(-topStandHalfU, -(standBaseV + standGeom.standDepth * 0.505), standGeom.tierHeight * 0.545).x}
                      y1={project(-topStandHalfU, -(standBaseV + standGeom.standDepth * 0.505), standGeom.tierHeight * 0.545).y}
                      x2={project(topStandHalfU, -(standBaseV + standGeom.standDepth * 0.505), standGeom.tierHeight * 0.545).x}
                      y2={project(topStandHalfU, -(standBaseV + standGeom.standDepth * 0.505), standGeom.tierHeight * 0.545).y}
                      stroke={isDaytime ? palette.primary : '#F8FAFC'}
                      strokeOpacity={isDaytime ? '0.95' : '0.88'}
                      strokeWidth="1.6"
                    />
                  )}
                  {standGeom.hasHomeEndStand && (
                    <polygon
                      points={polyUV(
                        -(standBaseU + standGeom.standDepth * 0.535),
                        -(standBaseU + standGeom.standDepth * 0.485),
                        -homeStandHalfV,
                        homeStandHalfV,
                        standGeom.tierHeight * 0.56,
                        standGeom.tierHeight * 0.52,
                        standGeom.tierHeight * 0.52,
                        standGeom.tierHeight * 0.56
                      )}
                      fill={
                        iconicStadium?.tierBandColors
                          ? iconicStadium.tierBandColors[1]
                          : standGeom.isMegaArena
                          ? '#0B1220'
                          : palette.primary
                      }
                      stroke={iconicStadium?.tierBandColors ? iconicStadium.tierBandColors[0] : palette.primary}
                      strokeWidth={standGeom.isMegaArena || iconicStadium?.tierBandColors ? '1.25' : '0.4'}
                      opacity="0.9"
                    />
                  )}
                  {standGeom.hasAwayEndStand && standGeom.isMegaArena && (
                    <polygon
                      points={polyUV(
                        standBaseU + standGeom.standDepth * 0.49,
                        standBaseU + standGeom.standDepth * 0.535,
                        -straightHalfV,
                        straightHalfV,
                        rightTierHeight * 0.52,
                        rightTierHeight * 0.56,
                        rightTierHeight * 0.56,
                        rightTierHeight * 0.52
                      )}
                      fill="#0B1220"
                      stroke={palette.primary}
                      strokeWidth="1.15"
                      opacity="0.88"
                    />
                  )}
                  {(standGeom.isMegaArena || standGeom.capacityTier === 'colossus') && (
                    <>
                      {/* Grand Sky-Deck Concourse Fascia for 60k+ Mega-Arenas & 90k+ Colossi */}
                      <polygon
                        points={polyUV(
                          -topStandHalfU,
                          topStandHalfU,
                          -(standBaseV + standGeom.standDepth * 0.795),
                          -(standBaseV + standGeom.standDepth * 0.755),
                          standGeom.tierHeight * 0.83,
                          standGeom.tierHeight * 0.83,
                          standGeom.tierHeight * 0.79,
                          standGeom.tierHeight * 0.79
                        )}
                        fill={palette.secondary}
                        opacity={standGeom.capacityTier === 'colossus' ? '0.82' : '0.62'}
                      />
                      <polygon
                        points={polyUV(
                          -(standBaseU + standGeom.standDepth * 0.795),
                          -(standBaseU + standGeom.standDepth * 0.755),
                          -homeStandHalfV,
                          homeStandHalfV,
                          standGeom.tierHeight * 0.83,
                          standGeom.tierHeight * 0.79,
                          standGeom.tierHeight * 0.79,
                          standGeom.tierHeight * 0.83
                        )}
                        fill={palette.secondary}
                        opacity={standGeom.capacityTier === 'colossus' ? '0.78' : '0.58'}
                      />
                    </>
                  )}
                </g>
              )}

              {/* Cleaned-Up Sideline Radial Concrete Stairways & Vomitories */}
              {sidelineAisles.map((normU, idx) => {
                const uPos = normU * (topStandHalfU - 4);
                const aisleHalfU = Math.max(2.2, standGeom.standDepth * 0.055);
                return (
                  <g key={`side-aisle-${idx}`}>
                    {/* Top Stand Gangway Stairs (Clean architectural concrete without noisy neon yellow) */}
                    <polygon
                      points={polyUV(
                        uPos - aisleHalfU,
                        uPos + aisleHalfU,
                        -(standBaseV + standGeom.standDepth * 0.96),
                        -(standBaseV + 1.5),
                        standGeom.tierHeight,
                        standGeom.tierHeight,
                        4,
                        4
                      )}
                      fill="#94A8BF"
                      opacity={standGeom.isAmateurGround ? '0.45' : '0.56'}
                    />
                    {!standGeom.isAmateurGround && (
                      <line
                        x1={project(uPos, -(standBaseV + standGeom.standDepth * 0.94), standGeom.tierHeight).x}
                        y1={project(uPos, -(standBaseV + standGeom.standDepth * 0.94), standGeom.tierHeight).y}
                        x2={project(uPos, -(standBaseV + 2), 4).x}
                        y2={project(uPos, -(standBaseV + 2), 4).y}
                        stroke="#E2E8F0"
                        strokeOpacity="0.28"
                        strokeWidth="0.85"
                        strokeDasharray="2 3"
                      />
                    )}
                    {/* Vomitory Portal Entrance (Pro 10k+ stadiums only) */}
                    {!standGeom.isAmateurGround && !standGeom.isSemiProGround && idx % 2 === 0 && (
                      <polygon
                        points={polyUV(
                          uPos - aisleHalfU * 1.3,
                          uPos + aisleHalfU * 1.3,
                          -(standBaseV + standGeom.standDepth * 0.45),
                          -(standBaseV + standGeom.standDepth * 0.34),
                          standGeom.tierHeight * 0.47,
                          standGeom.tierHeight * 0.47,
                          standGeom.tierHeight * 0.34,
                          standGeom.tierHeight * 0.34
                        )}
                        fill="#0F172A"
                        stroke="rgba(255,255,255,0.35)"
                        strokeWidth="0.55"
                      />
                    )}
                    {/* Bottom Foreground Stand Gangway Stairs (10k+ only, omitted on La Bombonera Palcos wall) */}
                    {standGeom.hasBottomStand && !isBomboneraLayout && (
                      <>
                        <polygon
                          points={polyUV(
                            uPos - aisleHalfU,
                            uPos + aisleHalfU,
                            standBaseV + 1.5,
                            standBaseV + standGeom.standDepth * 0.96,
                            2,
                            2,
                            fgTierHeight,
                            fgTierHeight
                          )}
                          fill="#94A8BF"
                          opacity="0.52"
                        />
                        <line
                          x1={project(uPos, standBaseV + 2, 2).x}
                          y1={project(uPos, standBaseV + 2, 2).y}
                          x2={project(uPos, standBaseV + standGeom.standDepth * 0.94, fgTierHeight).x}
                          y2={project(uPos, standBaseV + standGeom.standDepth * 0.94, fgTierHeight).y}
                          stroke="#E2E8F0"
                          strokeOpacity="0.24"
                          strokeWidth="0.8"
                          strokeDasharray="2 3"
                        />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Behind-Goal Radial Concrete Stairways (Only when Home / Away End stands exist) */}
              {(standGeom.hasHomeEndStand || standGeom.hasAwayEndStand) &&
                endAisles.map((normV, idx) => {
                  const vPos = normV * (homeStandHalfV - 3);
                  const aisleHalfV = Math.max(2.1, standGeom.standDepth * 0.055);
                  const homeZTop = standGeom.isSemiProGround
                    ? Math.round(standGeom.tierHeight * 0.72)
                    : standGeom.tierHeight;
                  return (
                    <g key={`end-aisle-${idx}`}>
                      {standGeom.hasHomeEndStand && (
                        <>
                          <polygon
                            points={polyUV(
                              -(standBaseU + standGeom.standDepth * 0.96),
                              -(standBaseU + 1.5),
                              vPos - aisleHalfV,
                              vPos + aisleHalfV,
                              homeZTop,
                              4,
                              4,
                              homeZTop
                            )}
                            fill="#94A8BF"
                            opacity="0.56"
                          />
                          {!standGeom.isSemiProGround && (
                            <polygon
                              points={polyUV(
                                -(standBaseU + standGeom.standDepth * 0.49),
                                -(standBaseU + standGeom.standDepth * 0.36),
                                vPos - aisleHalfV * 1.2,
                                vPos + aisleHalfV * 1.2,
                                homeZTop * 0.51,
                                homeZTop * 0.36,
                                homeZTop * 0.36,
                                homeZTop * 0.51
                              )}
                              fill="#0F172A"
                              stroke="rgba(255,255,255,0.35)"
                              strokeWidth="0.55"
                            />
                          )}
                        </>
                      )}
                      {standGeom.hasAwayEndStand && (
                        <polygon
                          points={polyUV(
                            standBaseU + 1.5,
                            standBaseU + standGeom.standDepth * 0.96,
                            vPos - aisleHalfV,
                            vPos + aisleHalfV,
                            3,
                            rightTierHeight,
                            rightTierHeight,
                            3
                          )}
                          fill="#94A8BF"
                          opacity="0.52"
                        />
                      )}
                    </g>
                  );
                })}

              {/* Radial Corner Stairways for Rounded/Track Bowls */}
              {standGeom.hasCorners &&
                standGeom.isRoundedBowl &&
                [
                  { uS: -1, vS: -1, zO: standGeom.tierHeight },
                  { uS: 1, vS: -1, zO: rightTierHeight },
                  { uS: -1, vS: 1, zO: fgTierHeight },
                  { uS: 1, vS: 1, zO: fgTierHeight },
                ].map((c, idx) => {
                  const ang = Math.PI * 0.25;
                  const rIn = bowlInnerR + 2;
                  const rOut = bowlInnerR + standGeom.standDepth * 0.94;
                  const pIn = project(c.uS * (straightHalfU + Math.sin(ang) * rIn), c.vS * (straightHalfV + Math.cos(ang) * rIn), 3);
                  const pOut = project(c.uS * (straightHalfU + Math.sin(ang) * rOut), c.vS * (straightHalfV + Math.cos(ang) * rOut), c.zO);
                  return (
                    <line
                      key={`corner-aisle-${idx}`}
                      x1={pIn.x}
                      y1={pIn.y}
                      x2={pOut.x}
                      y2={pOut.y}
                      stroke="#94A8BF"
                      strokeWidth="3.4"
                      strokeOpacity="0.54"
                    />
                  );
                })}
              {/* Classic Old-School German Standing-Terrace Crush Barriers (Wellenbrecher) on the Home Stehplatz-Kurve */}
              {isClassicGermanBowl && (
                <g data-testid="german-crush-barriers" opacity="0.62">
                  {[0.24, 0.42].map((depthFrac, rIdx) => {
                    const uRail = -(standBaseU + standGeom.standDepth * depthFrac);
                    const zRail = 4 + (standGeom.tierHeight - 4) * depthFrac + 1.2;
                    return [-0.66, -0.22, 0.22, 0.66].map((vSeg, sIdx) => {
                      const vA = straightHalfV * (vSeg - 0.14);
                      const vB = straightHalfV * (vSeg + 0.14);
                      const pA = project(uRail, vA, zRail);
                      const pB = project(uRail, vB, zRail);
                      return (
                        <line
                          key={`wb-${rIdx}-${sIdx}`}
                          x1={pA.x}
                          y1={pA.y}
                          x2={pB.x}
                          y2={pB.y}
                          stroke={isDaytime ? '#1E293B' : '#CBD5E1'}
                          strokeWidth="1.25"
                          strokeLinecap="round"
                        />
                      );
                    });
                  })}
                </g>
              )}
            </g>

            {/* VIP Hospitality Executive Skyboxes (Flush within rear top stand fascia — never on amateur pitches) */}
            {vipSuitesVisible && (
              <g data-testid="vip-skyboxes">
                {Array.from({ length: vipBoxesCount }).map((_, idx) => {
                  const span = vipSpanHalfU * 2;
                  const boxLen = span / vipBoxesCount - 4;
                  const uStart = -vipSpanHalfU + idx * (span / vipBoxesCount);
                  const vVipBack = -(standBaseV + standGeom.standDepth - 1);
                  const vVipFront = -(standBaseV + standGeom.standDepth - 10);
                  const vipZ = standGeom.tierHeight + (standGeom.isMegaArena ? 11 : 6);
                  return (
                    <polygon
                      key={`vip-${idx}`}
                      points={polyUV(
                        uStart,
                        uStart + boxLen,
                        vVipBack,
                        vVipFront,
                        vipZ,
                        vipZ,
                        vipZ - 4.5,
                        vipZ - 4.5
                      )}
                      fill={vipSuitesIlluminated ? '#FDE68A' : '#475569'}
                      stroke={bannerTheme.secondary}
                      strokeWidth="0.95"
                      opacity={vipSuitesIlluminated ? 0.94 : 0.72}
                    />
                  );
                })}
              </g>
            )}

          </g>

          {/* 3. TOP & BEHIND-GOAL SPECTATORS */}
          {memoizedUpperAndEndCrowd}

          {/* 3B. ARCHITECTURAL CANTILEVERED ROOF CANOPY & MONUMENTAL 60k+ MEGA-ROOF RING (Rendered cleanly ABOVE upper-deck spectators) */}
          {standGeom.hasRoofCanopy && !isOpenAirCauldron && (
            <g
              opacity={standGeom.isMegaArena ? 0.94 : standGeom.style === 'english_box' ? 0.72 : 0.62}
              data-testid="stadium-roof-canopy"
              pointerEvents="none"
            >
              {standGeom.isMegaArena ? (
                <g data-testid="mega-arena-roof">
                  {/* Top Stand Cantilevered Roof Crown (Classic galvanized steel truss roof on German bowls vs sleek silver crown) */}
                  <polygon
                    points={polyUV(
                      isClassicGermanBowl
                        ? -straightHalfU
                        : standGeom.isRoundedBowl
                        ? -(straightHalfU + 4)
                        : -(standBaseU + standGeom.standDepth),
                      isClassicGermanBowl
                        ? straightHalfU
                        : standGeom.isRoundedBowl
                        ? straightHalfU + 4
                        : straightHalfU,
                      -(standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0)),
                      -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64)),
                      standGeom.tierHeight + 16,
                      standGeom.tierHeight + 16,
                      standGeom.tierHeight + 13,
                      standGeom.tierHeight + 13
                    )}
                    fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                    fillOpacity={isClassicGermanBowl ? '0.92' : '0.88'}
                    stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                    strokeOpacity={isClassicGermanBowl ? '0.45' : '0.72'}
                    strokeWidth={isClassicGermanBowl ? '0.9' : '1.3'}
                  />
                  {/* Tapered Top-Right Corner Roof Join for Angular 60k+ Mega-Arenas (English Box / Open Terrace) */}
                  {!standGeom.isRoundedBowl && standGeom.hasCorners && (
                    <polygon
                      points={polyUV(
                        straightHalfU,
                        standBaseU + standGeom.standDepth,
                        -(standBaseV + standGeom.standDepth),
                        -(standBaseV + standGeom.standDepth * 0.64),
                        standGeom.tierHeight + 16,
                        rightTierHeight + 10,
                        rightTierHeight + 7,
                        standGeom.tierHeight + 13
                      )}
                      fill="url(#megaRoofCrownGrad)"
                      fillOpacity="0.84"
                      stroke={palette.primary}
                      strokeOpacity="0.64"
                      strokeWidth="1.15"
                    />
                  )}
                  {/* Inner Cantilever Overhang (Corrugated steel rim on Classic German Bowl vs translucent glass skylight) */}
                  <polygon
                    points={polyUV(
                      isClassicGermanBowl
                        ? -straightHalfU
                        : standGeom.isRoundedBowl
                        ? -(straightHalfU + 4)
                        : -(standBaseU + standGeom.standDepth * 0.64),
                      isClassicGermanBowl
                        ? straightHalfU
                        : standGeom.isRoundedBowl
                        ? straightHalfU + 4
                        : straightHalfU,
                      -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64)),
                      -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.32)),
                      standGeom.tierHeight + 13,
                      standGeom.tierHeight + 13,
                      standGeom.tierHeight + 10,
                      standGeom.tierHeight + 10
                    )}
                    fill={
                      isClassicGermanBowl
                        ? isDaytime
                          ? 'rgba(148, 163, 184, 0.42)'
                          : 'rgba(71, 85, 105, 0.36)'
                        : isDaytime
                        ? 'rgba(241, 245, 249, 0.24)'
                        : 'rgba(203, 213, 225, 0.16)'
                    }
                    stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : 'rgba(255, 255, 255, 0.55)'}
                    strokeOpacity={isClassicGermanBowl ? '0.45' : '1'}
                    strokeWidth="0.85"
                  />
                  {/* Left Home End Cantilevered Roof Crown + Inner Overhang (Omitted in endzone camera where it sits behind lens) */}
                  {renderCamera !== 'endzone' && (
                    <>
                      <polygon
                        points={polyUV(
                          -(standBaseU + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0)),
                          -(standBaseU + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64)),
                          standGeom.isRoundedBowl
                            ? -straightHalfV
                            : -(standBaseV + standGeom.standDepth * 0.64),
                          straightHalfV,
                          standGeom.tierHeight + 15,
                          standGeom.tierHeight + 12,
                          standGeom.tierHeight + 12,
                          standGeom.tierHeight + 15
                        )}
                        fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                        fillOpacity={isClassicGermanBowl ? '0.9' : '0.86'}
                        stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                        strokeOpacity={isClassicGermanBowl ? '0.42' : '0.68'}
                        strokeWidth={isClassicGermanBowl ? '0.85' : '1.25'}
                      />
                      <polygon
                        points={polyUV(
                          -(standBaseU + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64)),
                          -(standBaseU + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.34)),
                          standGeom.isRoundedBowl
                            ? -straightHalfV
                            : -(standBaseV + standGeom.standDepth * 0.32),
                          straightHalfV,
                          standGeom.tierHeight + 12,
                          standGeom.tierHeight + 9,
                          standGeom.tierHeight + 9,
                          standGeom.tierHeight + 12
                        )}
                        fill={
                          isClassicGermanBowl
                            ? isDaytime
                              ? 'rgba(148, 163, 184, 0.36)'
                              : 'rgba(71, 85, 105, 0.3)'
                            : isDaytime
                            ? 'rgba(241, 245, 249, 0.2)'
                            : 'rgba(203, 213, 225, 0.14)'
                        }
                        stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : 'rgba(255, 255, 255, 0.45)'}
                        strokeOpacity={isClassicGermanBowl ? '0.42' : '1'}
                        strokeWidth="0.8"
                      />
                    </>
                  )}
                  {/* Right Away End Cantilevered Outer Roof Rim */}
                  <polygon
                    points={polyUV(
                      standBaseU + standGeom.standDepth * (isClassicGermanBowl ? 0.6 : 0.68),
                      standBaseU + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0),
                      standGeom.isRoundedBowl
                        ? -straightHalfV
                        : -(standBaseV + standGeom.standDepth * 0.64),
                      straightHalfV,
                      rightTierHeight + 7,
                      rightTierHeight + 10,
                      rightTierHeight + 10,
                      rightTierHeight + 7
                    )}
                    fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                    fillOpacity={isClassicGermanBowl ? '0.88' : '0.78'}
                    stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                    strokeOpacity={isClassicGermanBowl ? '0.42' : '0.62'}
                    strokeWidth={isClassicGermanBowl ? '0.85' : '1.2'}
                  />
                  {/* Flush Curved Corner Roof Rim Bands for Rounded 60k+ Mega-Arenas */}
                  {standGeom.isRoundedBowl && (
                    <>
                      {renderCamera !== 'endzone' && (
                        <>
                          <polygon
                            points={curvedCornerStandUV(
                              -1,
                              -1,
                              straightHalfU,
                              straightHalfV,
                              bowlInnerR + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64),
                              standGeom.standDepth * (isClassicGermanBowl ? 0.44 : 0.36) + 3,
                              standGeom.tierHeight + 13,
                              standGeom.tierHeight + 12,
                              standGeom.tierHeight + 16,
                              standGeom.tierHeight + 15,
                              12
                            )}
                            fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                            fillOpacity={isClassicGermanBowl ? '0.92' : '0.86'}
                            stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                            strokeOpacity={isClassicGermanBowl ? '0.42' : '0.72'}
                            strokeWidth={isClassicGermanBowl ? '0.85' : '1.25'}
                          />
                          <polygon
                            points={curvedCornerStandUV(
                              -1,
                              -1,
                              straightHalfU,
                              straightHalfV,
                              bowlInnerR + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.34),
                              standGeom.standDepth * (isClassicGermanBowl ? 0.2 : 0.3),
                              standGeom.tierHeight + 10,
                              standGeom.tierHeight + 9,
                              standGeom.tierHeight + 13,
                              standGeom.tierHeight + 12,
                              12
                            )}
                            fill={
                              isClassicGermanBowl
                                ? isDaytime
                                  ? 'rgba(148, 163, 184, 0.38)'
                                  : 'rgba(71, 85, 105, 0.32)'
                                : isDaytime
                                ? 'rgba(241, 245, 249, 0.2)'
                                : 'rgba(203, 213, 225, 0.14)'
                            }
                            stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : 'rgba(255,255,255,0.42)'}
                            strokeOpacity={isClassicGermanBowl ? '0.4' : '1'}
                            strokeWidth="0.8"
                          />
                        </>
                      )}
                      <polygon
                        points={curvedCornerStandUV(
                          1,
                          -1,
                          straightHalfU,
                          straightHalfV,
                          bowlInnerR + standGeom.standDepth * (isClassicGermanBowl ? 0.6 : 0.66),
                          standGeom.standDepth * (isClassicGermanBowl ? 0.4 : 0.34) + 3,
                          standGeom.tierHeight + 13,
                          rightTierHeight + 7,
                          standGeom.tierHeight + 16,
                          rightTierHeight + 10,
                          12
                        )}
                        fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                        fillOpacity={isClassicGermanBowl ? '0.88' : '0.82'}
                        stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                        strokeOpacity={isClassicGermanBowl ? '0.42' : '0.68'}
                        strokeWidth={isClassicGermanBowl ? '0.85' : '1.15'}
                      />
                    </>
                  )}
                  {/* Radial Cantilever Steel Truss Ribs (Bold dark-steel box girders on Classic German Bowls + stay-cable roof pylons!) */}
                  {[-0.9, -0.68, -0.45, -0.22, 0, 0.22, 0.45, 0.68, 0.9].map((frac, rIdx) => {
                    const uRib = straightHalfU * frac;
                    const p1 = project(
                      uRib,
                      -(standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0)),
                      standGeom.tierHeight + 16.5
                    );
                    const p2 = project(
                      uRib,
                      -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.32)),
                      standGeom.tierHeight + 10
                    );
                    const isStayPylon = isClassicGermanBowl && rIdx % 2 === 1;
                    const pMastTop = isStayPylon
                      ? project(uRib, -(standBaseV + standGeom.standDepth + 5), standGeom.tierHeight + 29)
                      : null;
                    return (
                      <g key={`mega-rib-t-${frac}`}>
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={isClassicGermanBowl ? (isDaytime ? '#334155' : '#CBD5E1') : '#F8FAFC'}
                          strokeWidth={isClassicGermanBowl ? '1.85' : '1.5'}
                          opacity="0.92"
                        />
                        {pMastTop && (
                          <g data-testid="german-roof-stay-pylon">
                            <line
                              x1={p1.x}
                              y1={p1.y}
                              x2={pMastTop.x}
                              y2={pMastTop.y}
                              stroke={isDaytime ? '#475569' : '#CBD5E1'}
                              strokeWidth="1.9"
                            />
                            <line
                              x1={pMastTop.x}
                              y1={pMastTop.y}
                              x2={p2.x}
                              y2={p2.y}
                              stroke={isDaytime ? '#64748B' : '#94A3B8'}
                              strokeWidth="0.95"
                              opacity="0.85"
                            />
                          </g>
                        )}
                        {!isDaytime && (
                          <>
                            <circle cx={p2.x} cy={p2.y} r="6.2" fill="#FEF9C3" opacity="0.22" />
                            <circle cx={p2.x} cy={p2.y} r="2.0" fill="#FFFBEB" opacity="0.96" />
                          </>
                        )}
                      </g>
                    );
                  })}
                  {renderCamera !== 'endzone' &&
                    [-0.72, -0.36, 0, 0.36, 0.72].map((frac, lIdx) => {
                      const vRib = straightHalfV * frac;
                      const pL1 = project(
                        -(standBaseU + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0)),
                        vRib,
                        standGeom.tierHeight + 15.5
                      );
                      const pL2 = project(
                        -(standBaseU + standGeom.standDepth * (isClassicGermanBowl ? 0.38 : 0.34)),
                        vRib,
                        standGeom.tierHeight + 9.2
                      );
                      const pLMast =
                        isClassicGermanBowl && lIdx % 2 === 1
                          ? project(-(standBaseU + standGeom.standDepth + 5), vRib, standGeom.tierHeight + 27)
                          : null;
                      return (
                        <g key={`mega-rib-l-${frac}`}>
                          <line
                            x1={pL1.x}
                            y1={pL1.y}
                            x2={pL2.x}
                            y2={pL2.y}
                            stroke={isClassicGermanBowl ? (isDaytime ? '#334155' : '#CBD5E1') : '#F8FAFC'}
                            strokeWidth={isClassicGermanBowl ? '1.7' : '1.35'}
                            opacity="0.88"
                          />
                          {pLMast && (
                            <>
                              <line x1={pL1.x} y1={pL1.y} x2={pLMast.x} y2={pLMast.y} stroke={isDaytime ? '#475569' : '#CBD5E1'} strokeWidth="1.75" />
                              <line x1={pLMast.x} y1={pLMast.y} x2={pL2.x} y2={pL2.y} stroke={isDaytime ? '#64748B' : '#94A3B8'} strokeWidth="0.9" opacity="0.82" />
                            </>
                          )}
                          {!isDaytime && (
                            <>
                              <circle cx={pL2.x} cy={pL2.y} r="5.2" fill="#FEF9C3" opacity="0.18" />
                              <circle cx={pL2.x} cy={pL2.y} r="1.75" fill="#FFFBEB" opacity="0.92" />
                            </>
                          )}
                        </g>
                      );
                    })}
                  {/* Signature Soaring Architectural Tension Arch for 90k+ World Colossi (skipped when club has bespoke iconic roof landmark) */}
                  {standGeom.capacityTier === 'colossus' && !iconicStadium && (() => {
                    const aL = project(-(straightHalfU + 14), -(standBaseV + standGeom.standDepth + 3), standGeom.tierHeight + 15);
                    const aR = project(straightHalfU + 14, -(standBaseV + standGeom.standDepth + 3), standGeom.tierHeight + 15);
                    const aMid = project(0, -(standBaseV + standGeom.standDepth + 5), standGeom.tierHeight + 44);
                    return (
                      <g data-testid="colossus-signature-arch">
                        <path
                          d={`M ${aL.x.toFixed(1)} ${aL.y.toFixed(1)} Q ${aMid.x.toFixed(1)} ${aMid.y.toFixed(1)} ${aR.x.toFixed(1)} ${aR.y.toFixed(1)}`}
                          fill="none"
                          stroke={isClassicGermanBowl ? '#CBD5E1' : '#F8FAFC'}
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          opacity="0.94"
                        />
                        <path
                          d={`M ${aL.x.toFixed(1)} ${aL.y.toFixed(1)} Q ${aMid.x.toFixed(1)} ${aMid.y.toFixed(1)} ${aR.x.toFixed(1)} ${aR.y.toFixed(1)}`}
                          fill="none"
                          stroke={palette.primary}
                          strokeWidth="1.25"
                          strokeLinecap="round"
                          opacity="0.82"
                        />
                      </g>
                    );
                  })()}
                </g>
              ) : (
                <>
                  {(standGeom.hasFullRoofWrap || standGeom.style === 'english_box' || standGeom.hasCantileverRoof || isClassicGermanBowl) && (
                    <>
                      <polygon
                        points={polyUV(
                          standGeom.style === 'english_box' && standGeom.hasCorners
                            ? -(standBaseU + standGeom.standDepth)
                            : isClassicGermanBowl
                            ? -straightHalfU
                            : standGeom.isRoundedBowl
                            ? -(straightHalfU + 4)
                            : -straightHalfU,
                          isClassicGermanBowl
                            ? straightHalfU
                            : standGeom.isRoundedBowl
                            ? straightHalfU + 4
                            : straightHalfU,
                          -(standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 2 : 0)),
                          -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.38 : 0.42)),
                          standGeom.tierHeight + (isClassicGermanBowl ? 13 : 12),
                          standGeom.tierHeight + (isClassicGermanBowl ? 13 : 12),
                          standGeom.tierHeight + (isClassicGermanBowl ? 9 : 8.5),
                          standGeom.tierHeight + (isClassicGermanBowl ? 9 : 8.5)
                        )}
                        fill={
                          isClassicGermanBowl
                            ? 'url(#germanTrussRoofGrad)'
                            : standGeom.style === 'english_box'
                            ? 'rgba(241, 245, 249, 0.34)'
                            : 'rgba(226, 232, 240, 0.24)'
                        }
                        fillOpacity={isClassicGermanBowl ? '0.88' : '1'}
                        stroke={
                          isClassicGermanBowl
                            ? isDaytime
                              ? '#475569'
                              : '#64748B'
                            : standGeom.style === 'english_box'
                            ? palette.primary
                            : 'rgba(248, 250, 252, 0.55)'
                        }
                        strokeOpacity={isClassicGermanBowl ? '0.52' : '1'}
                        strokeWidth={isClassicGermanBowl ? '1.0' : '1.2'}
                      />
                      {/* Classic German Curved Partial Kurve Roof Wings on 35k-59k Rounded Bowls (10k-34k keeps open-air Stehkurven!) */}
                      {isClassicGermanBowl && standGeom.clampedCapacity >= 35000 && renderCamera !== 'endzone' && (
                        <>
                          <polygon
                            points={curvedCornerStandUV(
                              -1,
                              -1,
                              straightHalfU,
                              straightHalfV,
                              bowlInnerR + standGeom.standDepth * 0.38,
                              standGeom.standDepth * 0.62 + 2,
                              standGeom.tierHeight + 9,
                              standGeom.tierHeight + 9,
                              standGeom.tierHeight + 13,
                              standGeom.tierHeight + 13,
                              12
                            )}
                            fill="url(#germanTrussRoofGrad)"
                            fillOpacity="0.88"
                            stroke={isDaytime ? '#475569' : '#64748B'}
                            strokeOpacity="0.45"
                            strokeWidth="0.9"
                          />
                          <polygon
                            points={polyUV(
                              -(standBaseU + standGeom.standDepth + 2),
                              -(standBaseU + standGeom.standDepth * 0.38),
                              -straightHalfV,
                              straightHalfV,
                              standGeom.tierHeight + 13,
                              standGeom.tierHeight + 9,
                              standGeom.tierHeight + 9,
                              standGeom.tierHeight + 13
                            )}
                            fill="url(#germanTrussRoofGrad)"
                            fillOpacity="0.88"
                            stroke={isDaytime ? '#475569' : '#64748B'}
                            strokeOpacity="0.45"
                            strokeWidth="0.9"
                          />
                        </>
                      )}
                      {/* Clean tapered Top-Right roof corner join for enclosed English Box grounds */}
                      {standGeom.style === 'english_box' && standGeom.hasCorners && (
                        <polygon
                          points={polyUV(
                            straightHalfU,
                            standBaseU + standGeom.standDepth,
                            -(standBaseV + standGeom.standDepth),
                            -(standBaseV + standGeom.standDepth * 0.42),
                            standGeom.tierHeight + 12,
                            rightTierHeight + 9,
                            rightTierHeight + 5.5,
                            standGeom.tierHeight + 8.5
                          )}
                          fill="rgba(241, 245, 249, 0.3)"
                          stroke={palette.primary}
                          strokeOpacity="0.65"
                          strokeWidth="1.05"
                        />
                      )}
                    </>
                  )}
                  {standGeom.style === 'english_box' && (
                    <>
                      {renderCamera !== 'endzone' && (
                        <polygon
                          points={polyUV(
                            -(standBaseU + standGeom.standDepth),
                            -(standBaseU + standGeom.standDepth * 0.44),
                            standGeom.hasCorners ? -(standBaseV + standGeom.standDepth * 0.42) : -straightHalfV,
                            straightHalfV,
                            standGeom.tierHeight + 10,
                            standGeom.tierHeight + 7,
                            standGeom.tierHeight + 7,
                            standGeom.tierHeight + 10
                          )}
                          fill="rgba(241, 245, 249, 0.24)"
                          stroke={palette.primary}
                          strokeOpacity="0.55"
                          strokeWidth="1.0"
                        />
                      )}
                      <polygon
                        points={polyUV(
                          standBaseU + standGeom.standDepth * 0.44,
                          standBaseU + standGeom.standDepth,
                          standGeom.hasCorners ? -(standBaseV + standGeom.standDepth * 0.42) : -straightHalfV,
                          straightHalfV,
                          rightTierHeight + 5.5,
                          rightTierHeight + 9,
                          rightTierHeight + 9,
                          rightTierHeight + 5.5
                        )}
                        fill="rgba(241, 245, 249, 0.24)"
                        stroke={bannerTheme.primary}
                        strokeOpacity="0.5"
                        strokeWidth="1.0"
                      />
                    </>
                  )}
                  {[-0.78, -0.45, -0.15, 0.15, 0.45, 0.78].map((frac, rIdx) => {
                    const uRib = straightHalfU * frac;
                    const p1 = project(
                      uRib,
                      -(standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 2 : 0)),
                      standGeom.tierHeight + (isClassicGermanBowl ? 13 : 12)
                    );
                    const p2 = project(
                      uRib,
                      -(standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.42)),
                      standGeom.tierHeight + (isClassicGermanBowl ? 9 : 8.5)
                    );
                    const pStay =
                      isClassicGermanBowl && (rIdx === 0 || rIdx === 2 || rIdx === 3 || rIdx === 5)
                        ? project(uRib, -(standBaseV + standGeom.standDepth + 4), standGeom.tierHeight + 22)
                        : null;
                    return (
                      <g key={`rib-t-${frac}`}>
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={isClassicGermanBowl ? (isDaytime ? '#334155' : '#CBD5E1') : '#F1F5F9'}
                          strokeWidth={isClassicGermanBowl ? '1.8' : '1.5'}
                        />
                        {pStay && (
                          <>
                            <line x1={p1.x} y1={p1.y} x2={pStay.x} y2={pStay.y} stroke={isDaytime ? '#475569' : '#CBD5E1'} strokeWidth="1.6" />
                            <line x1={pStay.x} y1={pStay.y} x2={p2.x} y2={p2.y} stroke={isDaytime ? '#64748B' : '#94A3B8'} strokeWidth="0.85" opacity="0.82" />
                          </>
                        )}
                        {!isDaytime && (
                          <>
                            <circle cx={p2.x} cy={p2.y} r="5.2" fill="#FEF9C3" opacity="0.22" />
                            <circle cx={p2.x} cy={p2.y} r="1.8" fill="#FFFBEB" opacity="0.96" />
                          </>
                        )}
                      </g>
                    );
                  })}
                </>
              )}
            </g>
          )}

          {/* 3C. ICONIC REAL-WORLD TIER 1 CLUB ROOF & SKYLINE LANDMARKS (Estádio da Luz 4 Arches, Allianz ETFE Oculus, Dortmund 8 Yellow Pylons, San Siro Red Girders, La Bombonera Open Cauldron Rim, etc.) */}
          {iconicCtx && (
            <React.Suspense fallback={null}>
              <IconicRoofLandmarkLayer ctx={iconicCtx} />
            </React.Suspense>
          )}

          {/* In-Stadium LED Video Scoreboard / Retro German Matrix Anzeigetafel on Upper Rim for >= 5,000 Seat Venues */}
          {capacity >= 5000 && renderCamera !== 'topdown' && (() => {
            const jU = straightHalfU + (standGeom.isRoundedBowl ? bowlInnerR * 0.72 : standGeom.standDepth * 0.68);
            const jV = -(straightHalfV + (standGeom.isRoundedBowl ? bowlInnerR * 0.72 : standGeom.standDepth * 0.68));
            const jZ = standGeom.tierHeight + (standGeom.hasRoofCanopy ? 18 : 15);
            const jc = project(jU, jV, jZ);
            const jBase = project(jU, jV, Math.max(4, jZ - 12));
            return (
              <g data-testid="stadium-jumbotron" pointerEvents="none">
                <line x1={jBase.x - 10} y1={jBase.y} x2={jc.x - 10} y2={jc.y + 8} stroke="#64748B" strokeWidth="1.8" />
                <line x1={jBase.x + 10} y1={jBase.y} x2={jc.x + 10} y2={jc.y + 8} stroke="#64748B" strokeWidth="1.8" />
                <rect
                  x={jc.x - 24}
                  y={jc.y - 10}
                  width="48"
                  height="20"
                  rx={isClassicGermanBowl ? '1.5' : '3'}
                  fill={isClassicGermanBowl ? '#18181B' : '#090D16'}
                  stroke={isClassicGermanBowl ? '#F59E0B' : isDaytime ? '#94A3B8' : '#FDE047'}
                  strokeOpacity={isClassicGermanBowl ? '0.88' : isDaytime ? '0.85' : '0.68'}
                  strokeWidth={isClassicGermanBowl ? '1.4' : '1.2'}
                />
                <rect x={jc.x - 22} y={jc.y - 8} width="3" height="16" rx="1" fill={palette.primary} />
              </g>
            );
          })()}

          {/* 4. OPTIONAL OLYMPIC RUNNING TRACK OVAL + PITCH APRON & 105×68m GRASS FIELD */}
          {standGeom.hasRunningTrack && (
            <g data-testid="olympic-running-track">
              {/* Outer concrete athletics perimeter */}
              <polygon
                points={ptsStr(roundRectUVPts(standBaseU - 1, standBaseV - 1, 150, 0, 10))}
                fill="#475569"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.1"
              />
              {/* Oval running track surface (classic terracotta or iconic Hertha Olympiastadion royal blue) */}
              <polygon
                points={ptsStr(roundRectUVPts(standBaseU - 4, standBaseV - 4, 146, 0, 10))}
                fill={iconicStadium?.trackColor || '#B64D3B'}
                stroke={iconicStadium?.trackStrokeColor || '#7F1D1D'}
                strokeWidth="1.35"
              />
              {/* 4 crisp concentric white athletics lane dividers */}
              {[0.22, 0.44, 0.66, 0.86].map((frac, idx) => {
                const laneU = A_U + 7 + (standBaseU - 5 - (A_U + 7)) * frac;
                const laneV = A_V + 6 + (standBaseV - 5 - (A_V + 6)) * frac;
                const laneR = 96 + (145 - 96) * frac;
                return (
                  <polygon
                    key={`track-lane-${idx}`}
                    points={ptsStr(roundRectUVPts(laneU, laneV, laneR, 0, 10))}
                    fill="none"
                    stroke="rgba(255,255,255,0.62)"
                    strokeWidth="0.9"
                  />
                );
              })}
              {/* 100m Finish Line on upper straight */}
              {(() => {
                const finA = project(0, -(A_V + 6), 0);
                const finB = project(0, -(standBaseV - 4), 0);
                return (
                  <line
                    x1={finA.x}
                    y1={finA.y}
                    x2={finB.x}
                    y2={finB.y}
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    opacity="0.88"
                  />
                );
              })()}
              {/* Semicircular green D-sector infield inside running track curve */}
              <polygon
                points={ptsStr(roundRectUVPts(A_U + 7, A_V + 6, 94, 0, 9))}
                fill={design.turfStripe}
                stroke="rgba(255,255,255,0.52)"
                strokeWidth="1.1"
              />
            </g>
          )}

          <polygon
            points={polyUV(-A_U, A_U, -A_V, A_V, 0)}
            fill={apronFill}
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.4"
          />

          {Array.from({ length: stripeCount }).map((_, idx) => {
            const uStart = -P_U + idx * stripeStep;
            const uEnd = uStart + stripeStep;
            return (
              <polygon
                key={`stripe-${idx}`}
                points={polyUV(uStart, uEnd, -P_V, P_V, 0)}
                fill={idx % 2 === 0 ? design.turfPrimary : design.turfStripe}
              />
            );
          })}

          {/* 4 Right-Side-Up Perimeter Boards (Modest printed timber/white signs on amateur grounds; glowing LED hoardings on pro arenas) */}
          <g data-testid="led-board-top">
            <polygon
              points={polyUV(
                standGeom.isAmateurGround ? -Math.min(132, topStandHalfU) : -155,
                standGeom.isAmateurGround ? Math.min(132, topStandHalfU) : 155,
                -(A_V + (standGeom.isAmateurGround ? 5.2 : 7)),
                -(A_V + 1),
                standGeom.isAmateurGround ? 4.2 : 6,
                standGeom.isAmateurGround ? 4.2 : 6,
                0,
                0
              )}
              fill={standGeom.isAmateurGround ? (isDaytime ? '#F8FAFC' : '#CBD5E1') : '#0F172A'}
              stroke={bannerTheme.primary}
              strokeWidth={standGeom.isAmateurGround ? '1.05' : '0.95'}
            />
            <text
              x={topBoardLayout.midX}
              y={topBoardLayout.midY}
              textAnchor="middle"
              dominantBaseline="central"
              fill={standGeom.isAmateurGround ? '#0F172A' : '#FFFFFF'}
              fontSize={standGeom.isAmateurGround ? Math.max(2.8, topBoardLayout.fontSize * 0.86) : topBoardLayout.fontSize}
              fontWeight="800"
              letterSpacing={topBoardLayout.letterSpacing}
              transform={`rotate(${topBoardLayout.angleDeg.toFixed(2)} ${topBoardLayout.midX.toFixed(1)} ${topBoardLayout.midY.toFixed(1)})`}
            >
              {topBoardText}
            </text>
          </g>

          <g data-testid="led-board-home">
            {!standGeom.isAmateurGround && (
              <>
                <polygon points={polyUV(-(A_U + 7), -(A_U + 1), -90, 90, 6, 0, 0, 6)} fill="#0F172A" stroke={bannerTheme.primary} strokeWidth="0.9" />
                <text
                  x={homeBoardLayout.midX}
                  y={homeBoardLayout.midY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize={homeBoardLayout.fontSize}
                  fontWeight="800"
                  letterSpacing={homeBoardLayout.letterSpacing}
                  transform={`rotate(${homeBoardLayout.angleDeg.toFixed(2)} ${homeBoardLayout.midX.toFixed(1)} ${homeBoardLayout.midY.toFixed(1)})`}
                >
                  {homeBoardText}
                </text>
              </>
            )}
          </g>

          <g data-testid="led-board-away">
            {!standGeom.isAmateurGround && (
              <>
                <polygon points={polyUV(A_U + 1, A_U + 7, -90, 90, 0, 6, 6, 0)} fill="#0F172A" stroke={bannerTheme.primary} strokeWidth="0.9" />
                <text
                  x={awayBoardLayout.midX}
                  y={awayBoardLayout.midY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#E2E8F0"
                  fontSize={awayBoardLayout.fontSize}
                  fontWeight="800"
                  letterSpacing={awayBoardLayout.letterSpacing}
                  transform={`rotate(${awayBoardLayout.angleDeg.toFixed(2)} ${awayBoardLayout.midX.toFixed(1)} ${awayBoardLayout.midY.toFixed(1)})`}
                >
                  {awayBoardText}
                </text>
              </>
            )}
          </g>

          {/* 5. CRISP CHALK PITCH MARKINGS (Clean Center Line & Center Spot without Club Crest) */}
          <polygon points={polyUV(-P_U, P_U, -P_V, P_V, 0)} fill="none" stroke={design.lineColor} strokeWidth="1.8" />
          <line
            x1={project(0, -P_V, 0).x}
            y1={project(0, -P_V, 0).y}
            x2={project(0, P_V, 0).x}
            y2={project(0, P_V, 0).y}
            stroke={design.lineColor}
            strokeWidth="1.7"
          />
          <polygon points={centerCirclePoints} fill="none" stroke={design.lineColor} strokeWidth="1.7" />
          <circle
            cx={centerScreen.x}
            cy={centerScreen.y}
            r={renderCamera === 'topdown' ? 3.0 : 2.6}
            fill={design.lineColor}
            data-testid="pitch-center-spot"
          />

          {/* Left & Right Penalty Boxes + 6-yard Boxes + Arcs */}
          <polygon points={polyUV(-P_U, -142, -82, 82, 0)} fill="none" stroke={design.lineColor} strokeWidth="1.65" />
          <polygon points={polyUV(-P_U, -184, -38, 38, 0)} fill="none" stroke={design.lineColor} strokeWidth="1.55" />
          <polyline points={leftArcPoints} fill="none" stroke={design.lineColor} strokeWidth="1.55" />

          <polygon points={polyUV(142, P_U, -82, 82, 0)} fill="none" stroke={design.lineColor} strokeWidth="1.65" />
          <polygon points={polyUV(184, P_U, -38, 38, 0)} fill="none" stroke={design.lineColor} strokeWidth="1.55" />
          <polyline points={rightArcPoints} fill="none" stroke={design.lineColor} strokeWidth="1.55" />

          {/* 12-Yard Penalty Spots */}
          <g data-testid="pitch-penalty-spots">
            {[-160, 160].map((spotU) => {
              const sp = project(spotU, 0, 0);
              return (
                <circle
                  key={`pen-spot-${spotU}`}
                  cx={sp.x}
                  cy={sp.y}
                  r={renderCamera === 'topdown' ? 2.4 : 2.1}
                  fill={design.lineColor}
                />
              );
            })}
          </g>

          {/* 4 Chalk Corner Quadrant Arcs */}
          <g data-testid="pitch-corner-arcs">
            {[
              { u: -P_U, v: -P_V, su: 1, sv: 1 },
              { u: -P_U, v: P_V, su: 1, sv: -1 },
              { u: P_U, v: -P_V, su: -1, sv: 1 },
              { u: P_U, v: P_V, su: -1, sv: -1 },
            ].map((ca, idx) => {
              const arcPts: Pt2[] = [];
              const rCorner = 9.5;
              for (let s = 0; s <= 5; s++) {
                const a = (s / 5) * (Math.PI / 2);
                arcPts.push(project(ca.u + ca.su * Math.cos(a) * rCorner, ca.v + ca.sv * Math.sin(a) * rCorner, 0));
              }
              return (
                <polyline
                  key={`corner-arc-${idx}`}
                  points={ptsStr(arcPts)}
                  fill="none"
                  stroke={design.lineColor}
                  strokeWidth="1.35"
                />
              );
            })}
          </g>

          {/* Home & Away Technical Dugouts + Center-Line Player Tunnel (Simple local benches on amateur grounds, recessed tunnel on 5k+ grounds) */}
          <g data-testid="stadium-dugouts-tunnel">
            {!standGeom.isAmateurGround && (
              <>
                {/* Recessed Center-Line Player Tunnel Portal */}
                <polygon
                  points={polyUV(-9, 9, -(A_V + 7), -(A_V + 1.2), 5.8, 5.8, 0.2, 0.2)}
                  fill="#020617"
                  stroke="#64748B"
                  strokeWidth="0.9"
                />
                <polygon
                  points={polyUV(-11, 11, -(A_V + 1.2), -(P_V + 4.5), 0.2)}
                  fill="#334155"
                  opacity="0.72"
                />
              </>
            )}
            {/* Home Technical Dugout (Left of Halfway) & Away Technical Dugout (Right of Halfway) */}
            {[
              { u1: standGeom.isAmateurGround ? -44 : -50, u2: standGeom.isAmateurGround ? -16 : -18, accent: palette.primary, id: 'home-dugout' },
              { u1: standGeom.isAmateurGround ? 16 : 18, u2: standGeom.isAmateurGround ? 44 : 50, accent: effectiveOppColor, id: 'away-dugout' },
            ].map((dg) => (
              <g key={dg.id} data-testid={dg.id}>
                {/* Technical Area Chalk Box */}
                {!standGeom.isAmateurGround && (
                  <polygon
                    points={polyUV(dg.u1 - 3, dg.u2 + 3, -(P_V + 9.5), -(P_V + 2.2), 0.1)}
                    fill="none"
                    stroke="rgba(255,255,255,0.42)"
                    strokeWidth="0.8"
                    strokeDasharray="2.5 2"
                  />
                )}
                {/* Dugout Back & Bench Base */}
                <polygon
                  points={polyUV(
                    dg.u1,
                    dg.u2,
                    -(A_V + (standGeom.isAmateurGround ? -1.5 : 0.2)),
                    -(P_V + 6.5),
                    standGeom.isAmateurGround ? 3.2 : 4.6,
                    standGeom.isAmateurGround ? 3.2 : 4.6,
                    0.5,
                    0.5
                  )}
                  fill={standGeom.isAmateurGround ? '#57534E' : '#0F172A'}
                  fillOpacity="0.9"
                  stroke={standGeom.isAmateurGround ? '#A8A29E' : dg.accent}
                  strokeWidth="0.95"
                />
                {/* Shelter Canopy (Corrugated shed on amateur vs glass pro shelter) */}
                <polygon
                  points={polyUV(
                    dg.u1,
                    dg.u2,
                    -(A_V + (standGeom.isAmateurGround ? -1.2 : 0.4)),
                    -(P_V + 5.8),
                    standGeom.isAmateurGround ? 3.9 : 5.6,
                    standGeom.isAmateurGround ? 3.9 : 5.6,
                    standGeom.isAmateurGround ? 3.1 : 4.4,
                    standGeom.isAmateurGround ? 3.1 : 4.4
                  )}
                  fill={standGeom.isAmateurGround ? 'rgba(148, 163, 184, 0.62)' : 'rgba(226, 232, 240, 0.32)'}
                  stroke={standGeom.isAmateurGround ? '#CBD5E1' : 'rgba(255,255,255,0.68)'}
                  strokeWidth="0.7"
                />
                {/* Seated Substitutes & Technical Staff (Visible on Matchdays) */}
                {!emptyBowl &&
                  [-0.65, -0.22, 0.22, 0.65].map((f, sIdx) => {
                    const su = (dg.u1 + dg.u2) / 2 + ((dg.u2 - dg.u1) * 0.42) * f;
                    const sp = project(su, -(P_V + 8.0), 1.8);
                    return (
                      <circle
                        key={`sub-${sIdx}`}
                        cx={sp.x}
                        cy={sp.y}
                        r="1.55"
                        fill={dg.accent}
                        stroke="#F8FAFC"
                        strokeWidth="0.55"
                      />
                    );
                  })}
              </g>
            ))}
          </g>

          {/* Corner Flags */}
          {[
            { u: -P_U, v: -P_V },
            { u: -P_U, v: P_V },
            { u: P_U, v: -P_V },
            { u: P_U, v: P_V },
          ].map((cf, i) => {
            const p = project(cf.u, cf.v, 0);
            return (
              <g key={`cf-${i}`}>
                <line x1={p.x} y1={p.y} x2={p.x} y2={p.y - 9} stroke="#FFFFFF" strokeWidth="1.15" />
                <polygon points={`${p.x},${p.y - 9} ${p.x + 6},${p.y - 6.5} ${p.x},${p.y - 4}`} fill={palette.primary} />
              </g>
            );
          })}

          {/* 3D Extruded Football Goals */}
          {renderGoal(-P_U, -1)}
          {renderGoal(P_U, 1)}

          {/* 5B. INFRASTRUCTURE PITCH MAINTENANCE: ANIMATED RIDE-ON LAWN MOWER */}
          {emptyBowl && !isMatchdayActive && (() => {
            const p1 = project(-68, -22, 0);
            const p2 = project(68, -22, 0);
            const p3 = project(68, 14, 0);
            const p4 = project(-68, 14, 0);
            const mowerStyle = {
              '--mx1': `${(p2.x - p1.x).toFixed(1)}px`,
              '--my1': `${(p2.y - p1.y).toFixed(1)}px`,
              '--mx2': `${(p3.x - p1.x).toFixed(1)}px`,
              '--my2': `${(p3.y - p1.y).toFixed(1)}px`,
              '--mx3': `${(p4.x - p1.x).toFixed(1)}px`,
              '--my3': `${(p4.y - p1.y).toFixed(1)}px`,
            } as React.CSSProperties;
            return (
              <g pointerEvents="none">
                {/* Freshly Cut Mowing Lanes Sheen */}
                <polygon
                  points={polyUV(-72, 72, -27, -17, 0.2)}
                  fill="rgba(255,255,255,0.09)"
                />
                <polygon
                  points={polyUV(-72, 72, 9, 19, 0.2)}
                  fill="rgba(255,255,255,0.07)"
                />
                <g transform={`translate(${p1.x.toFixed(1)}, ${p1.y.toFixed(1)})`}>
                  <g
                    data-testid="infrastructure-lawn-mower"
                    className="fms-mower-sweep"
                    style={mowerStyle}
                  >
                    {/* Turf Shadow */}
                    <ellipse cx="1" cy="2.5" rx="13" ry="6.2" fill="rgba(15,23,42,0.34)" />
                    {/* Under-Chassis Cutting Deck */}
                    <ellipse cx="2.5" cy="0.5" rx="8.5" ry="4.2" fill="#CBD5E1" stroke="#334155" strokeWidth="0.9" />
                    {/* Rear Hopper / Grass Catcher */}
                    <polygon points="-12,-3 -5,-6 -5,1 -12,4" fill="#1E293B" stroke="#0F172A" strokeWidth="0.7" />
                    {/* Main Mower Body */}
                    <polygon
                      points="-6,-1 8,-7 12,-2 -2,4"
                      fill={palette.primary}
                      stroke="#FFFFFF"
                      strokeWidth="0.85"
                    />
                    <polygon
                      points="-2,4 12,-2 12,1 -2,7"
                      fill="#15803D"
                      stroke="#0F172A"
                      strokeWidth="0.6"
                    />
                    {/* Tires */}
                    <circle cx="-5.5" cy="3.5" r="2.7" fill="#0F172A" stroke="#94A3B8" strokeWidth="0.8" />
                    <circle cx="7.5" cy="-1.5" r="2.1" fill="#0F172A" stroke="#94A3B8" strokeWidth="0.7" />
                    {/* Steering Wheel */}
                    <line x1="5" y1="-4.5" x2="7" y2="-9" stroke="#E2E8F0" strokeWidth="1.2" />
                    <ellipse cx="7.2" cy="-9.5" rx="2.2" ry="1.1" fill="none" stroke="#0F172A" strokeWidth="1.1" />
                    {/* Groundsman Operator */}
                    <rect x="-2.2" y="-11.5" width="4.8" height="6.8" rx="1.6" fill="#FACC15" stroke="#854D0E" strokeWidth="0.6" />
                    <circle cx="0.2" cy="-14" r="2.4" fill="#F3C998" stroke="#1E293B" strokeWidth="0.55" />
                    <path d="M -2.2 -14.8 Q 0.2 -17.6 2.8 -14.8 Z" fill={palette.primary} />
                  </g>
                </g>
              </g>
            );
          })()}

                  </>
                ),
              }).layer1Inner}
        </svg>

        {/* LAYER 1B: 60 FPS GPU-Composited Living Crowd, Waving Flags, Pyro Smoke, Flashes & LED Sweep (Back Stands) */}
        {atmosphereScene && (
        <StadiumAtmosphereCanvas
          layer="back"
          scene={atmosphereScene}
          isLive={isLive}
          isGoal={matchPhase === 'goal'}
          goalSide={resolveLive3DGoalSide({
            isGoal: matchPhase === 'goal',
            forcedGoalSide: displayForcedGoalSide,
            shootoutActive: shootoutState?.active,
            shootoutScored: shootoutState?.scored,
            shootoutTaker: shootoutState?.taker,
            outcomeUserGoals: isViewingAwayStadium
              ? (currentOutcome?.oppGoals ?? oppGoals)
              : (currentOutcome?.userGoals ?? userGoals),
            outcomeOppGoals: isViewingAwayStadium
              ? (currentOutcome?.userGoals ?? userGoals)
              : (currentOutcome?.oppGoals ?? oppGoals),
            subTick,
          })}
          isDaytime={isDaytime}
          commercialGoalLightShow={isCommercializedGoalLightShowAllowed(club.tier, worldCupMode?.active)}
          enabled={!emptyBowl && isMatchdayActive}
        />
        )}

        {/* LAYER 2: Featherweight Dynamic Live Pitch Overlay (22 Players, Ball, Pass Links, Shots, Goals & data-testid="crowd-night-flashes") */}
        <StadiumLivePitchLayer
          emptyBowl={emptyBowl}
          isMatchdayActive={isMatchdayActive}
          isLive={isLive}
          isDaytime={isDaytime}
          occPct={occPct}
          subTick={subTick}
          forcedMatchPhase={forcedMatchPhase}
          currentOutcome={currentOutcome}
          tacticLabel={tacticLabel}
          shootoutState={shootoutState}
          homePrimary={palette.primary}
          homeSecondary={palette.secondary}
          homeKit={effectiveHomeKit}
          awayPrimary={oppPalette.primary}
          awaySecondary={oppPalette.secondary}
          awayKit={effectiveAwayKit}
          project={project}
          orbitRef={orbitRef}
          nightFlashSpots={nightFlashSpots}
          jumbotronOverlay={jumbotronOverlay}
        />

        {/* LAYER 3: GPU-Cached 2x Retina Foreground Bitmap (once baked) + Memoized Source Foreground Stand SVG */}
        {bitmapReady && bitmapCache.layer3Url && (
          <svg
            viewBox="0 0 800 500"
            preserveAspectRatio="xMidYMid meet"
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
            style={{ transform: 'translateZ(0)' }}
            aria-hidden="true"
            data-testid="stadium-layer3-bitmap"
          >
            <image
              href={bitmapCache.layer3Url}
              x="-160"
              y="-100"
              width="1120"
              height="700"
            />
          </svg>
        )}
        <svg
          ref={layer3SvgRef}
          viewBox="0 0 800 500"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible fms-stadium-static-layer"
          style={bitmapReady ? { display: 'none' } : { transform: 'translateZ(0)' }}
          aria-hidden="true"
        >
          {!staticLayersDirty && cachedStaticLayersRef.current?.layer3Inner
            ? cachedStaticLayersRef.current.layer3Inner
            : (cachedStaticLayersRef.current!.layer3Inner = (
                <>
          {/* 7. FOREGROUND BOTTOM STAND (10k+ only — Omitted on Amateur & Semi-Pro Grounds; La Bombonera renders sheer Palcos VIP Tower Wall) */}
          {standGeom.hasBottomStand && (
            <g data-testid="foreground-bottom-stand">
              {isBomboneraLayout && iconicCtx ? (
                <React.Suspense fallback={null}>
                  <IconicBomboneraPalcosStand ctx={iconicCtx} />
                </React.Suspense>
              ) : (
                <>
                  <polygon
                    points={polyUV(
                      -straightHalfU,
                      straightHalfU,
                      standBaseV,
                      standBaseV + standGeom.standDepth,
                      2,
                      2,
                      fgTierHeight,
                      fgTierHeight
                    )}
                    fill="url(#standConcreteGrad)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.1"
                  />
                  {standGeom.hasUpperRing && (
                    <polygon
                      points={polyUV(
                        -straightHalfU,
                        straightHalfU,
                        standBaseV + standGeom.standDepth * 0.52,
                        standBaseV + standGeom.standDepth,
                        fgTierHeight * 0.55,
                        fgTierHeight * 0.55,
                        fgTierHeight + (standGeom.isMegaArena ? 4 : 2),
                        fgTierHeight + (standGeom.isMegaArena ? 4 : 2)
                      )}
                      fill="url(#standUpperGrad)"
                      stroke="rgba(255,255,255,0.24)"
                      strokeWidth="0.9"
                    />
                  )}
                  {standGeom.isMegaArena && (
                    <polygon
                      points={polyUV(
                        -straightHalfU,
                        straightHalfU,
                        standBaseV + standGeom.standDepth * 0.5,
                        standBaseV + standGeom.standDepth * 0.54,
                        fgTierHeight * 0.54,
                        fgTierHeight * 0.54,
                        fgTierHeight * 0.58,
                        fgTierHeight * 0.58
                      )}
                      fill={isDaytime ? '#0F172A' : bannerTheme.primary}
                      fillOpacity={isDaytime ? '0.68' : '0.82'}
                    />
                  )}
                  <polygon
                    points={polyUV(-straightHalfU, straightHalfU, standBaseV, standBaseV, 3, 3, 0, 0)}
                    fill={palette.primary}
                    opacity="0.94"
                  />
                </>
              )}
            </g>
          )}

          {/* 3D VERTICAL EXTERIOR ARCHITECTURAL FACADE SKIRT (Isometric / Inspect only; seamless rounded or razor-sharp 90-degree box walls) */}
          {standGeom.hasBottomStand &&
            standGeom.facadeHeight > 0 &&
            (renderCamera === 'isometric' || renderCamera === 'inspection') && (() => {
              const outerV = isBomboneraLayout
                ? standBaseV + palcosDepth
                : standBaseV + standGeom.standDepth;
              const outerU = standBaseU + standGeom.standDepth;
              const fgTopZ = fgTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 2) : 0);
              const rightTopZ = rightTierHeight + (standGeom.hasUpperRing ? (standGeom.isMegaArena ? 4 : 1.5) : 0);
              const leftTopZ = standGeom.tierHeight + (standGeom.isMegaArena ? 10 : 0);
              const facadeDrop = iconicFacadeDrop;
              const outerR = bowlInnerR + standGeom.standDepth;

              // For angular box stadiums (english_box / open_terrace), span the ENTIRE exterior wall edge-to-edge when enclosed
              const isEnclosedBox = !standGeom.isRoundedBowl && standGeom.hasCorners;
              const boxHalfU = isEnclosedBox ? outerU : straightHalfU;
              const boxHalfV = isEnclosedBox ? outerV : straightHalfV;
              const rightWallTopZAt = (rv: number) => {
                if (!isEnclosedBox || rv <= straightHalfV || isBomboneraLayout) return rightTopZ;
                const t = Math.max(0, Math.min(1, (rv - straightHalfV) / Math.max(1, boxHalfV - straightHalfV)));
                return rightTopZ + (fgTopZ - rightTopZ) * t;
              };

              const buildCurvedFacadeStrip = (
                uSign: -1 | 1,
                vSign: -1 | 1,
                tStart: number,
                tEnd: number,
                zSideline: number,
                zGoal: number,
                segs = 10
              ) => {
                const topPts: Pt2[] = [];
                const botPts: Pt2[] = [];
                for (let i = 0; i <= segs; i++) {
                  const t = tStart + (tEnd - tStart) * (i / segs);
                  const a = t * (Math.PI * 0.5);
                  const uOut = uSign * (straightHalfU + Math.sin(a) * outerR);
                  const vOut = vSign * (straightHalfV + Math.cos(a) * outerR);
                  const zTop = zSideline + (zGoal - zSideline) * t;
                  topPts.push(project(uOut, vOut, zTop));
                  botPts.push(project(uOut, vOut, -facadeDrop));
                }
                return ptsStr([...topPts, ...botPts.reverse()]);
              };

              const buildCurvedFacadeLine = (
                uSign: -1 | 1,
                vSign: -1 | 1,
                tStart: number,
                tEnd: number,
                zSideline: number,
                zGoal: number,
                bandFrac: number,
                segs = 8
              ) => {
                const pts: Pt2[] = [];
                for (let i = 0; i <= segs; i++) {
                  const t = tStart + (tEnd - tStart) * (i / segs);
                  const a = t * (Math.PI * 0.5);
                  const uOut = uSign * (straightHalfU + Math.sin(a) * outerR);
                  const vOut = vSign * (straightHalfV + Math.cos(a) * outerR);
                  const zTop = zSideline + (zGoal - zSideline) * t;
                  const zBand = -facadeDrop + (zTop + facadeDrop) * bandFrac;
                  pts.push(project(uOut, vOut, zBand));
                }
                return ptsStr(pts);
              };

              const bottomWallPts = ptsStr([
                project(-boxHalfU, outerV, fgTopZ),
                project(boxHalfU, outerV, fgTopZ),
                project(boxHalfU, outerV, -facadeDrop),
                project(-boxHalfU, outerV, -facadeDrop),
              ]);
              const rightWallPts = isBomboneraLayout
                ? ptsStr([
                    project(outerU, -(standBaseV + standGeom.standDepth), rightTopZ),
                    project(outerU, standBaseV, rightTopZ),
                    project(outerU, standBaseV, -facadeDrop),
                    project(outerU, -(standBaseV + standGeom.standDepth), -facadeDrop),
                  ])
                : isEnclosedBox
                ? ptsStr([
                    project(outerU, -boxHalfV, rightTopZ),
                    project(outerU, straightHalfV, rightTopZ),
                    project(outerU, boxHalfV, fgTopZ),
                    project(outerU, boxHalfV, -facadeDrop),
                    project(outerU, -boxHalfV, -facadeDrop),
                  ])
                : ptsStr([
                    project(outerU, -straightHalfV, rightTopZ),
                    project(outerU, straightHalfV, rightTopZ),
                    project(outerU, straightHalfV, -facadeDrop),
                    project(outerU, -straightHalfV, -facadeDrop),
                  ]);

              const ribCountBottom = standGeom.isMegaArena ? (isEnclosedBox ? 15 : 13) : isEnclosedBox ? 9 : 7;
              const ribCountRight = standGeom.isMegaArena ? (isEnclosedBox ? 9 : 7) : isEnclosedBox ? 6 : 4;
              const cornerRibTs = standGeom.isMegaArena ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.66];

              const wallFrontFill =
                iconicStadium?.facadeStyle === 'etfe_diamond_cushions'
                  ? 'url(#etfeFacadeFrontGrad)'
                  : iconicStadium?.facadeStyle === 'metallic_louvers'
                  ? 'url(#metallicLouverFrontGrad)'
                  : isClassicGermanBowl
                  ? 'url(#germanConcreteWallGrad)'
                  : 'url(#megaFacadeWallGrad)';
              const wallRightFill =
                iconicStadium?.facadeStyle === 'etfe_diamond_cushions'
                  ? 'url(#etfeFacadeRightGrad)'
                  : iconicStadium?.facadeStyle === 'metallic_louvers'
                  ? 'url(#metallicLouverRightGrad)'
                  : isClassicGermanBowl
                  ? 'url(#germanConcreteRightGrad)'
                  : 'url(#megaFacadeRightGrad)';
              const showFacadeRibs =
                !isBomboneraLayout &&
                iconicStadium?.facadeStyle !== 'etfe_diamond_cushions' &&
                iconicStadium?.facadeStyle !== 'metallic_louvers' &&
                (standGeom.hasFacadeRibs || isClassicGermanBowl);

              return (
                <g data-testid={standGeom.isMegaArena ? 'mega-arena-facade' : 'stadium-exterior-facade'}>
                  {/* Front-Left Curved Corner Facade (Rounded Bowls only) */}
                  {standGeom.hasCorners && standGeom.isRoundedBowl && (
                    <polygon
                      points={buildCurvedFacadeStrip(-1, 1, 0, 0.84, fgTopZ, leftTopZ, 12)}
                      fill={wallFrontFill}
                      stroke={isDaytime ? 'rgba(255,255,255,0.28)' : 'rgba(148,163,184,0.24)'}
                      strokeWidth="0.9"
                    />
                  )}

                  {/* Open-Corner 3D End Gable Walls for Foreground Bottom & Away Stands (Closes freestanding stand sides) */}
                  {!standGeom.hasCorners && !isBomboneraLayout && (
                    <>
                      {/* Foreground Bottom Stand Right-Side Gable Wall */}
                      <polygon
                        points={ptsStr([
                          project(straightHalfU, standBaseV, 2),
                          project(straightHalfU, outerV, fgTopZ),
                          project(straightHalfU, outerV, -facadeDrop),
                          project(straightHalfU, standBaseV, 0),
                        ])}
                        fill="url(#megaFacadeRightGrad)"
                        stroke={isDaytime ? 'rgba(255,255,255,0.24)' : 'rgba(148,163,184,0.24)'}
                        strokeWidth="0.9"
                      />
                      {/* Away End Stand Bottom-Side Gable Wall */}
                      <polygon
                        points={ptsStr([
                          project(standBaseU, straightHalfV, 3),
                          project(outerU, straightHalfV, rightTopZ),
                          project(outerU, straightHalfV, -facadeDrop),
                          project(standBaseU, straightHalfV, 0),
                        ])}
                        fill="url(#megaFacadeWallGrad)"
                        stroke={isDaytime ? 'rgba(255,255,255,0.28)' : 'rgba(148,163,184,0.26)'}
                        strokeWidth="0.9"
                      />
                    </>
                  )}

                  {/* Main Foreground Bottom Exterior Facade Wall (Skipped on La Bombonera where Palcos VIP Tower Wall forms the +v face) */}
                  {!isBomboneraLayout && (
                    <polygon
                      points={bottomWallPts}
                      fill={wallFrontFill}
                      stroke={isDaytime ? 'rgba(255,255,255,0.32)' : 'rgba(148,163,184,0.28)'}
                      strokeWidth="1.0"
                    />
                  )}

                  {/* Main Right Exterior Facade Wall (Continuous edge-to-edge on enclosed angular boxes) */}
                  <polygon
                    points={rightWallPts}
                    fill={wallRightFill}
                    stroke={isDaytime ? 'rgba(255,255,255,0.24)' : 'rgba(148,163,184,0.22)'}
                    strokeWidth="1.0"
                  />

                  {/* Front-Right & Top-Right Curved Corner Facades (Rounded Bowls only — angular boxes already form a crisp 90-degree corner) */}
                  {standGeom.hasCorners && standGeom.isRoundedBowl && (
                    <>
                      {/* Blend smoothly across the bottom-right curve: sunlit first half, shaded second half */}
                      <polygon
                        points={buildCurvedFacadeStrip(1, 1, 0, 0.52, fgTopZ, rightTopZ, 7)}
                        fill={wallFrontFill}
                        stroke="none"
                      />
                      <polygon
                        points={buildCurvedFacadeStrip(1, 1, 0.5, 1, fgTopZ, rightTopZ, 7)}
                        fill={wallRightFill}
                        stroke="none"
                      />
                      <polygon
                        points={buildCurvedFacadeStrip(1, 1, 0, 1, fgTopZ, rightTopZ, 12)}
                        fill="none"
                        stroke={isDaytime ? 'rgba(255,255,255,0.26)' : 'rgba(148,163,184,0.24)'}
                        strokeWidth="0.9"
                      />
                      <polygon
                        points={buildCurvedFacadeStrip(
                          1,
                          -1,
                          0.52,
                          1,
                          standGeom.tierHeight + (standGeom.isMegaArena ? 12 : 7),
                          rightTopZ,
                          6
                        )}
                        fill={wallRightFill}
                        stroke={isDaytime ? 'rgba(255,255,255,0.2)' : 'rgba(148,163,184,0.2)'}
                        strokeWidth="0.85"
                      />
                    </>
                  )}

                  {/* Classic Old-School German Recessed Concrete Entrance Portals (Eingänge) along the Lower Wall */}
                  {isClassicGermanBowl && (
                    <g data-testid="german-facade-portals" opacity={isDaytime ? '0.78' : '0.72'}>
                      {[-0.68, -0.34, 0, 0.34, 0.68].map((uFrac, pIdx) => {
                        const pu = straightHalfU * uFrac;
                        const halfPW = 6.5;
                        const zPortalTop = -facadeDrop + (fgTopZ + facadeDrop) * 0.42;
                        return (
                          <polygon
                            key={`ger-portal-b-${pIdx}`}
                            points={ptsStr([
                              project(pu - halfPW, outerV + 0.4, zPortalTop),
                              project(pu + halfPW, outerV + 0.4, zPortalTop),
                              project(pu + halfPW, outerV + 0.4, -facadeDrop),
                              project(pu - halfPW, outerV + 0.4, -facadeDrop),
                            ])}
                            fill={isDaytime ? '#3B3F46' : '#0B101B'}
                            stroke={isDaytime ? '#E5E1D8' : '#475569'}
                            strokeWidth="0.7"
                          />
                        );
                      })}
                      {[-0.45, 0.45].map((vFrac, pIdx) => {
                        const pv = straightHalfV * vFrac;
                        const halfPW = 6.0;
                        const zPortalTop = -facadeDrop + (rightTopZ + facadeDrop) * 0.42;
                        return (
                          <polygon
                            key={`ger-portal-r-${pIdx}`}
                            points={ptsStr([
                              project(outerU + 0.4, pv - halfPW, zPortalTop),
                              project(outerU + 0.4, pv + halfPW, zPortalTop),
                              project(outerU + 0.4, pv + halfPW, -facadeDrop),
                              project(outerU + 0.4, pv - halfPW, -facadeDrop),
                            ])}
                            fill={isDaytime ? '#2E3238' : '#090D16'}
                            stroke={isDaytime ? '#C8C3B8' : '#334155'}
                            strokeWidth="0.7"
                          />
                        );
                      })}
                    </g>
                  )}

                  {/* Continuous Exterior Concourse Gallery Bands (Skipped on La Bombonera & ETFE/Louver bespoke facades) */}
                  {!isBomboneraLayout &&
                    iconicStadium?.facadeStyle !== 'etfe_diamond_cushions' &&
                    iconicStadium?.facadeStyle !== 'metallic_louvers' &&
                    (standGeom.isMegaArena ? [0.24, 0.62] : [0.44]).map((bandT, bIdx) => {
                    const zBandB = -facadeDrop + (fgTopZ + facadeDrop) * bandT;
                    const zBandR = -facadeDrop + (rightTopZ + facadeDrop) * bandT;
                    const pB1 = project(-boxHalfU, outerV, zBandB);
                    const pB2 = project(boxHalfU, outerV, zBandB);
                    const bandColor = !isDaytime
                      ? bIdx === 1 && standGeom.isMegaArena
                        ? palette.primary
                        : '#FDE68A'
                      : isClassicGermanBowl
                      ? '#ECE8DF'
                      : '#E2E8F0';
                    const sw = standGeom.isMegaArena ? 2.0 : 1.3;
                    return (
                      <g key={`facade-gallery-${bIdx}`} opacity={!isDaytime ? (bIdx === 1 ? 0.72 : 0.46) : 0.52}>
                        <line x1={pB1.x} y1={pB1.y} x2={pB2.x} y2={pB2.y} stroke={bandColor} strokeWidth={sw} />
                        {isEnclosedBox ? (
                          <polyline
                            points={ptsStr([
                              project(outerU, -boxHalfV, zBandR),
                              project(outerU, straightHalfV, zBandR),
                              project(outerU, boxHalfV, zBandB),
                            ])}
                            fill="none"
                            stroke={bandColor}
                            strokeWidth={sw * 0.9}
                          />
                        ) : (
                          <line
                            x1={project(outerU, -straightHalfV, zBandR).x}
                            y1={project(outerU, -straightHalfV, zBandR).y}
                            x2={project(outerU, straightHalfV, zBandR).x}
                            y2={project(outerU, straightHalfV, zBandR).y}
                            stroke={bandColor}
                            strokeWidth={sw * 0.9}
                          />
                        )}
                        {standGeom.hasCorners && standGeom.isRoundedBowl && (
                          <>
                            <polyline
                              points={buildCurvedFacadeLine(-1, 1, 0, 0.84, fgTopZ, leftTopZ, bandT, 10)}
                              fill="none"
                              stroke={bandColor}
                              strokeWidth={sw * 0.92}
                            />
                            <polyline
                              points={buildCurvedFacadeLine(1, 1, 0, 1, fgTopZ, rightTopZ, bandT, 12)}
                              fill="none"
                              stroke={bandColor}
                              strokeWidth={sw * 0.95}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

                  {/* Sculpted Vertical Exterior Buttress Ribs / Concrete Pilasters (Wrap full box walls & curved walls!) */}
                  {showFacadeRibs && (
                    <g opacity={isDaytime ? '0.62' : '0.56'}>
                      {Array.from({ length: ribCountBottom }, (_, i) => {
                        const f = (i + 1) / (ribCountBottom + 1);
                        const ru = -boxHalfU + boxHalfU * 2 * f;
                        const ptTop = project(ru, outerV, fgTopZ);
                        const ptBot = project(ru, outerV, -facadeDrop);
                        return (
                          <line
                            key={`rib-b-${i}`}
                            x1={ptTop.x}
                            y1={ptTop.y}
                            x2={ptBot.x}
                            y2={ptBot.y}
                            stroke={isDaytime ? '#F8FAFC' : '#94A3B8'}
                            strokeWidth={standGeom.isMegaArena ? '1.3' : '0.95'}
                          />
                        );
                      })}
                      {Array.from({ length: ribCountRight }, (_, i) => {
                        const f = (i + 1) / (ribCountRight + 1);
                        const rv = -boxHalfV + boxHalfV * 2 * f;
                        const ptTop = project(outerU, rv, rightWallTopZAt(rv));
                        const ptBot = project(outerU, rv, -facadeDrop);
                        return (
                          <line
                            key={`rib-r-${i}`}
                            x1={ptTop.x}
                            y1={ptTop.y}
                            x2={ptBot.x}
                            y2={ptBot.y}
                            stroke={isDaytime ? '#E2E8F0' : '#64748B'}
                            strokeWidth={standGeom.isMegaArena ? '1.2' : '0.9'}
                          />
                        );
                      })}
                      {standGeom.hasCorners &&
                        standGeom.isRoundedBowl &&
                        cornerRibTs.map((t, cIdx) => {
                          const a = t * (Math.PI * 0.5);
                          const uBR = straightHalfU + Math.sin(a) * outerR;
                          const vBR = straightHalfV + Math.cos(a) * outerR;
                          const zBR = fgTopZ + (rightTopZ - fgTopZ) * t;
                          const pBRTop = project(uBR, vBR, zBR);
                          const pBRBot = project(uBR, vBR, -facadeDrop);

                          const tBL = t * 0.82;
                          const aBL = tBL * (Math.PI * 0.5);
                          const uBL = -(straightHalfU + Math.sin(aBL) * outerR);
                          const vBL = straightHalfV + Math.cos(aBL) * outerR;
                          const zBL = fgTopZ + (leftTopZ - fgTopZ) * tBL;
                          const pBLTop = project(uBL, vBL, zBL);
                          const pBLBot = project(uBL, vBL, -facadeDrop);
                          return (
                            <g key={`rib-c-${cIdx}`}>
                              <line
                                x1={pBRTop.x}
                                y1={pBRTop.y}
                                x2={pBRBot.x}
                                y2={pBRBot.y}
                                stroke={isDaytime ? '#F1F5F9' : '#94A3B8'}
                                strokeWidth="1.2"
                              />
                              <line
                                x1={pBLTop.x}
                                y1={pBLTop.y}
                                x2={pBLBot.x}
                                y2={pBLBot.y}
                                stroke={isDaytime ? '#F1F5F9' : '#94A3B8'}
                                strokeWidth="1.2"
                              />
                            </g>
                          );
                        })}
                    </g>
                  )}

                  {/* Continuous Night Architectural Club-Color Cornice Glow on 60k+ Mega-Arenas */}
                  {standGeom.isMegaArena && !isDaytime && (
                    <g opacity="0.68">
                      <line
                        x1={project(-boxHalfU, outerV, fgTopZ - 1).x}
                        y1={project(-boxHalfU, outerV, fgTopZ - 1).y}
                        x2={project(boxHalfU, outerV, fgTopZ - 1).x}
                        y2={project(boxHalfU, outerV, fgTopZ - 1).y}
                        stroke={palette.primary}
                        strokeWidth="2.3"
                      />
                      {isEnclosedBox ? (
                        <polyline
                          points={ptsStr([
                            project(outerU, -boxHalfV, rightTopZ - 1),
                            project(outerU, straightHalfV, rightTopZ - 1),
                            project(outerU, boxHalfV, fgTopZ - 1),
                          ])}
                          fill="none"
                          stroke={palette.primary}
                          strokeWidth="2.1"
                        />
                      ) : (
                        <line
                          x1={project(outerU, -straightHalfV, rightTopZ - 1).x}
                          y1={project(outerU, -straightHalfV, rightTopZ - 1).y}
                          x2={project(outerU, straightHalfV, rightTopZ - 1).x}
                          y2={project(outerU, straightHalfV, rightTopZ - 1).y}
                          stroke={palette.primary}
                          strokeWidth="2.1"
                        />
                      )}
                      {standGeom.hasCorners && standGeom.isRoundedBowl && (
                        <>
                          <polyline
                            points={buildCurvedFacadeLine(-1, 1, 0, 0.84, fgTopZ, leftTopZ, 0.96, 8)}
                            fill="none"
                            stroke={palette.primary}
                            strokeWidth="2.2"
                          />
                          <polyline
                            points={buildCurvedFacadeLine(1, 1, 0, 1, fgTopZ, rightTopZ, 0.96, 10)}
                            fill="none"
                            stroke={palette.primary}
                            strokeWidth="2.2"
                          />
                        </>
                      )}
                    </g>
                  )}
                  {/* Iconic Real-World Club Facade Signature Details (Allianz ETFE Diamonds, Bernabéu Louvers, San Siro Helical Towers, Parc Porticos, etc.) */}
                  {iconicCtx && !isBomboneraLayout && (
                    <React.Suspense fallback={null}>
                      <IconicFacadeDetailLayer
                        ctx={iconicCtx}
                        outerU={outerU}
                        outerV={outerV}
                        fgTopZ={fgTopZ}
                        rightTopZ={rightTopZ}
                        leftTopZ={leftTopZ}
                        isEnclosedBox={isEnclosedBox}
                        boxHalfU={boxHalfU}
                        boxHalfV={boxHalfV}
                      />
                    </React.Suspense>
                  )}
                </g>
              );
            })()}

          {/* Foreground Bottom Corners & Stand Spectators */}
          {memoizedForegroundCrowd}

          {/* Foreground-Side Iconic Real-World Landmarks (Estádio da Luz South Arch, Dortmund Foreground Yellow Pylons, San Siro Front Red Girder) */}
          {iconicCtx && (
            <React.Suspense fallback={null}>
              <IconicForegroundLandmarkLayer ctx={iconicCtx} />
            </React.Suspense>
          )}

          {/* Endzone Right-Touchline (+v) Cantilevered Roof Canopy (Rendered above Layer 7 crowd for clean broadcast symmetry) */}
          {renderCamera === 'endzone' && standGeom.hasRoofCanopy && standGeom.isMegaArena && !isOpenAirCauldron && (
            <g data-testid="endzone-right-roof-canopy" opacity="0.9">
              <polygon
                points={polyUV(
                  -straightHalfU,
                  straightHalfU,
                  standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64),
                  standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0),
                  fgTierHeight + 11,
                  fgTierHeight + 11,
                  fgTierHeight + 14,
                  fgTierHeight + 14
                )}
                fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                fillOpacity={isClassicGermanBowl ? '0.9' : '0.86'}
                stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                strokeOpacity={isClassicGermanBowl ? '0.45' : '0.7'}
                strokeWidth={isClassicGermanBowl ? '0.9' : '1.25'}
              />
              <polygon
                points={polyUV(
                  -straightHalfU,
                  straightHalfU,
                  standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.34),
                  standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.56 : 0.64),
                  fgTierHeight + 8,
                  fgTierHeight + 8,
                  fgTierHeight + 11,
                  fgTierHeight + 11
                )}
                fill={
                  isClassicGermanBowl
                    ? isDaytime
                      ? 'rgba(148, 163, 184, 0.36)'
                      : 'rgba(71, 85, 105, 0.3)'
                    : isDaytime
                    ? 'rgba(241, 245, 249, 0.22)'
                    : 'rgba(203, 213, 225, 0.15)'
                }
                stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : 'rgba(255, 255, 255, 0.48)'}
                strokeOpacity={isClassicGermanBowl ? '0.42' : '1'}
                strokeWidth="0.85"
              />
              {standGeom.isRoundedBowl ? (
                <polygon
                  points={curvedCornerStandUV(
                    1,
                    1,
                    straightHalfU,
                    straightHalfV,
                    bowlInnerR + standGeom.standDepth * (isClassicGermanBowl ? 0.6 : 0.66),
                    standGeom.standDepth * (isClassicGermanBowl ? 0.4 : 0.34) + 3,
                    fgTierHeight + 11,
                    rightTierHeight + 7,
                    fgTierHeight + 14,
                    rightTierHeight + 10,
                    12
                  )}
                  fill={isClassicGermanBowl ? 'url(#germanTrussRoofGrad)' : 'url(#megaRoofCrownGrad)'}
                  fillOpacity="0.88"
                  stroke={isClassicGermanBowl ? (isDaytime ? '#475569' : '#64748B') : palette.primary}
                  strokeOpacity={isClassicGermanBowl ? '0.42' : '0.68'}
                  strokeWidth={isClassicGermanBowl ? '0.85' : '1.15'}
                />
              ) : (
                standGeom.hasCorners && (
                  <polygon
                    points={polyUV(
                      straightHalfU,
                      standBaseU + standGeom.standDepth,
                      standBaseV + standGeom.standDepth * 0.64,
                      standBaseV + standGeom.standDepth,
                      fgTierHeight + 11,
                      rightTierHeight + 7,
                      rightTierHeight + 10,
                      fgTierHeight + 14
                    )}
                    fill="url(#megaRoofCrownGrad)"
                    fillOpacity="0.82"
                    stroke={palette.primary}
                    strokeOpacity="0.6"
                    strokeWidth="1.1"
                  />
                )
              )}
              {[-0.85, -0.56, -0.28, 0, 0.28, 0.56, 0.85].map((frac) => {
                const uRib = straightHalfU * frac;
                const p1 = project(
                  uRib,
                  standBaseV + standGeom.standDepth + (standGeom.isRoundedBowl ? 3 : 0),
                  fgTierHeight + 14.2
                );
                const p2 = project(
                  uRib,
                  standBaseV + standGeom.standDepth * (isClassicGermanBowl ? 0.36 : 0.34),
                  fgTierHeight + 8
                );
                return (
                  <line
                    key={`ez-rib-r-${frac}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={isClassicGermanBowl ? (isDaytime ? '#334155' : '#CBD5E1') : '#F8FAFC'}
                    strokeWidth={isClassicGermanBowl ? '1.65' : '1.35'}
                    opacity="0.88"
                  />
                );
              })}
            </g>
          )}

          {/* Touchline Waving Supporter Flags render dynamically at 60 FPS on StadiumAtmosphereCanvas */}
          {isMatchdayActive && fanSectionConfig.creativeFanSectionsEnabled && bottomSidelineFill > 0.22 && (
            <g data-testid="touchline-supporter-flags" />
          )}

          {/* Night Match Atmosphere: Subtle Floodlight Volumetric Beams (Camera flashes live on Layer 2 dynamic SVG) */}
          {!isDaytime && isMatchdayActive && (
            <g pointerEvents="none">
              <g data-testid="stadium-floodlight-beams" opacity={standGeom.isAmateurGround ? '0.05' : '0.08'}>
                {[
                  { fromU: -standGeom.outerU, fromV: -standGeom.outerV, z: standGeom.tierHeight + 22, toU: -70, toV: -10 },
                  { fromU: standGeom.outerU, fromV: -standGeom.outerV, z: rightTierHeight + 22, toU: 70, toV: -10 },
                ].map((beam, bIdx) => {
                  const pSrc = project(beam.fromU, beam.fromV, beam.z);
                  const pDstA = project(beam.toU - 55, beam.toV + 38, 0);
                  const pDstB = project(beam.toU + 55, beam.toV - 38, 0);
                  return (
                    <polygon
                      key={`fbeam-${bIdx}`}
                      points={`${pSrc.x.toFixed(1)},${pSrc.y.toFixed(1)} ${pDstA.x.toFixed(1)},${pDstA.y.toFixed(1)} ${pDstB.x.toFixed(1)},${pDstB.y.toFixed(1)}`}
                      fill="#FEF9C3"
                    />
                  );
                })}
              </g>
            </g>
          )}

          {/* Foreground Bottom Stadium Name Signboard (Modest painted rail nameplate on amateur grounds; LED hoarding on pro arenas) */}
          <g data-testid="led-board-bottom">
            <polygon
              points={polyUV(
                standGeom.isAmateurGround ? -98 : -155,
                standGeom.isAmateurGround ? 98 : 155,
                A_V + 1,
                A_V + (standGeom.isAmateurGround ? 2.2 : 3.2),
                0,
                0,
                standGeom.isAmateurGround ? 4.6 : 8.2,
                standGeom.isAmateurGround ? 4.6 : 8.2
              )}
              fill={standGeom.isAmateurGround ? (isDaytime ? '#F8FAFC' : '#CBD5E1') : '#0B1120'}
              stroke={standGeom.isAmateurGround ? bannerTheme.primary : bannerTheme.secondary}
              strokeWidth="0.95"
            />
            <text
              x={bottomBoardLayout.midX}
              y={bottomBoardLayout.midY}
              textAnchor="middle"
              dominantBaseline="central"
              fill={standGeom.isAmateurGround ? '#0F172A' : '#FFFFFF'}
              fontSize={standGeom.isAmateurGround ? Math.max(2.8, bottomBoardLayout.fontSize * 0.88) : bottomBoardLayout.fontSize}
              fontWeight="800"
              letterSpacing={bottomBoardLayout.letterSpacing}
              transform={`rotate(${bottomBoardLayout.angleDeg.toFixed(2)} ${bottomBoardLayout.midX.toFixed(1)} ${bottomBoardLayout.midY.toFixed(1)})`}
              data-testid="stadium-name-board"
            >
              {bottomBoardText}
            </text>
          </g>
                </>
              ))}
        </svg>

        {/* LAYER 3B: 60 FPS GPU-Composited Living Foreground Stand Fans, Scarves, Flags & Camera Flashes */}
        {atmosphereScene && (
        <StadiumAtmosphereCanvas
          layer="front"
          scene={atmosphereScene}
          isLive={isLive}
          isGoal={matchPhase === 'goal'}
          goalSide={resolveLive3DGoalSide({
            isGoal: matchPhase === 'goal',
            forcedGoalSide: displayForcedGoalSide,
            shootoutActive: shootoutState?.active,
            shootoutScored: shootoutState?.scored,
            shootoutTaker: shootoutState?.taker,
            outcomeUserGoals: isViewingAwayStadium
              ? (currentOutcome?.oppGoals ?? oppGoals)
              : (currentOutcome?.userGoals ?? userGoals),
            outcomeOppGoals: isViewingAwayStadium
              ? (currentOutcome?.userGoals ?? userGoals)
              : (currentOutcome?.oppGoals ?? oppGoals),
            subTick,
          })}
          isDaytime={isDaytime}
          commercialGoalLightShow={isCommercializedGoalLightShowAllowed(club.tier, worldCupMode?.active)}
          enabled={!emptyBowl && isMatchdayActive}
        />
        )}
        </div>
        )}
      </div>

      {/* RIGHT-EDGE COMPACT PINCH-ZOOM & 360° SPIN ORBIT RAIL */}
      <div
        data-stadium-hud="true"
        data-testid="stadium-orbit-controls"
        className={`pointer-events-auto absolute right-2 sm:right-3 ${
          compactMode && isInteractiveMatchMode ? 'top-[58%]' : 'top-[56%] @[440px]:top-1/2'
        } -translate-y-1/2 bg-white/95 border border-white/85 ring-1 ring-black/[0.04] rounded-2xl p-1 shadow-[0_8px_24px_rgba(15,23,42,0.16)] flex flex-col items-center gap-1`}
      >
        <button
          type="button"
          data-testid="stadium-spin-toggle"
          onClick={handleToggleSpin360}
          aria-label={orbitUi.isAutoSpinning ? 'Stop 360 degree stadium spin' : 'Start 360 degree stadium zoom and spin'}
          aria-pressed={orbitUi.isAutoSpinning}
          title={orbitUi.isAutoSpinning ? 'Stop 360° Spin' : '360° Zoom & Spin Around Stadium'}
          className={`hidden @[440px]:flex w-8 h-8 rounded-xl text-[10px] font-black transition active:scale-95 cursor-pointer items-center justify-center ${
            orbitUi.isAutoSpinning || orbitUi.mode === 'aerial360'
              ? 'bg-[#18191F] text-white shadow-xs'
              : 'bg-[#F6F5F1] text-[#374151] hover:bg-[#EAE7E0] hover:text-[#18191F]'
          }`}
        >
          <i
            className={`fa-solid fa-rotate text-[11px] ${
              orbitUi.isAutoSpinning ? 'animate-spin' : ''
            }`}
            style={orbitUi.isAutoSpinning ? { animationDuration: '4.5s' } : undefined}
          />
        </button>

        <div className="hidden @[440px]:block w-4 h-[1px] bg-[#E6E3DC]" />

        <button
          type="button"
          data-testid="stadium-zoom-in"
          onClick={() => handleStepZoom('in')}
          disabled={orbitUi.atMaxZoom}
          aria-label="Zoom in stadium"
          title="Zoom In (Pinch / Double-Click)"
          className="w-8 h-8 rounded-xl bg-[#F6F5F1] hover:bg-[#EAE7E0] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-[#18191F] transition cursor-pointer flex items-center justify-center"
        >
          <i className="fa-solid fa-plus text-[10px]" />
        </button>

        <button
          type="button"
          data-testid="stadium-zoom-out"
          onClick={() => handleStepZoom('out')}
          disabled={orbitUi.atMinZoom}
          aria-label="Zoom out stadium"
          title="Zoom Out"
          className="w-8 h-8 rounded-xl bg-[#F6F5F1] hover:bg-[#EAE7E0] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-[#18191F] transition cursor-pointer flex items-center justify-center"
        >
          <i className="fa-solid fa-minus text-[10px]" />
        </button>

        {orbitUi.modified && (
          <>
            <div className="w-4 h-[1px] bg-[#E6E3DC]" />
            <button
              type="button"
              data-testid="stadium-orbit-reset"
              onClick={handleResetOrbit}
              aria-label="Reset stadium zoom and rotation"
              title="Reset View"
              className="w-8 h-8 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/90 active:scale-95 text-amber-900 transition cursor-pointer flex items-center justify-center"
            >
              <i className="fa-solid fa-compress text-[10px]" />
            </button>
          </>
        )}
      </div>

      {/* LIVE ZOOM & ORBIT ANGLE READOUT PILL (Updated directly via DOM refs at 60fps with zero React re-renders) */}
      {(showHudReadout || orbitUi.isAutoSpinning) && orbitUi.modified && (
        <div
          data-testid="stadium-orbit-readout"
          className="pointer-events-none absolute bottom-[60px] sm:bottom-[64px] left-1/2 -translate-x-1/2 bg-[#18191F]/92 text-white border border-white/15 rounded-full px-2.5 py-1 shadow-md flex items-center gap-1.5 text-[10px] font-mono font-bold tabular-nums tracking-tight"
        >
          {orbitUi.isAutoSpinning && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          )}
          <span ref={readoutZoomRef}>{orbitRef.current.zoom.toFixed(1)}×</span>
          <span className="text-white/40">·</span>
          <span ref={readoutYawRef}>
            {orbitUi.mode === 'aerial360'
              ? `360° · ${Math.round(normalizeDisplayYawDeg(orbitRef.current.yawDeg))}°`
              : `${Math.round(normalizeDisplayYawDeg(orbitRef.current.yawDeg))}°`}
          </span>
        </div>
      )}

      {/* =====================================================================
          FLOATING CORNER HUD CARDS (Clean without Tactics or 3D Pitch Options)
         ===================================================================== */}

      {/* LIVE DERBY RIM GLOW (Unmistakable peripheral visual cue during the 1.15s–1.5s derby spotlight beat) */}
      {isLive && derbyBanner && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-2 ring-inset ring-amber-400/80 shadow-[inset_0_0_46px_rgba(245,158,11,0.24)] transition-opacity duration-200"
        />
      )}

      {/* RARE 1-SEASON STADIUM EVENT RIM ACCENT (Non-blocking perimeter frame cue) */}
      {activeRareStadiumEvent && !(isLive && derbyBanner) && !emptyBowl && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-2 ring-inset ${
            activeRareStadiumEvent.tone === 'legend'
              ? 'ring-amber-400/80 shadow-[inset_0_0_38px_rgba(250,204,21,0.18)]'
              : activeRareStadiumEvent.tone === 'vip'
              ? 'ring-indigo-400/80 shadow-[inset_0_0_38px_rgba(99,102,241,0.2)]'
              : activeRareStadiumEvent.tone === 'ban'
              ? 'ring-rose-500/80 shadow-[inset_0_0_40px_rgba(225,29,72,0.22)]'
              : 'ring-rose-400/75 shadow-[inset_0_0_36px_rgba(244,63,94,0.16)]'
          }`}
        />
      )}

      {/* TOP HUD ROW: Unified Broadcast Match Bar (Interactive) OR Clean Venue Showcase Header */}
      {!hideTopHud && (
      <div className="pointer-events-none absolute inset-x-1.5 top-1.5 @[440px]:inset-x-3 @[440px]:top-3 z-20 flex items-start justify-between gap-1.5 @[440px]:gap-2">
        {isInteractiveMatchMode ? (
          <div
            data-testid="stadium-matchup-hud"
            className={`pointer-events-auto w-full overflow-hidden bg-white/95 rounded-xl @[440px]:rounded-2xl px-2 py-1 @[480px]:px-3.5 @[480px]:py-2 shadow-[0_8px_24px_rgba(15,23,42,0.14)] flex flex-col @[440px]:flex-row @[440px]:items-center @[440px]:justify-between gap-1 @[440px]:gap-2 transition-colors duration-200 ${
              isLive && derbyBanner
                ? 'border border-amber-400 ring-2 ring-amber-400/30'
                : 'border border-white/85 ring-1 ring-black/[0.04]'
            }`}
          >
            {/* Unified Broadcast Scoreline + Quiet Venue Context */}
            <div className="min-w-0 flex-1 space-y-0 @[440px]:space-y-1">
              {/* Row 1: Single Non-Duplicated Scorebug */}
              <div
                data-testid="stadium-scoreboard-hud"
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 @[440px]:flex @[440px]:justify-start @[480px]:gap-2 min-w-0"
              >
                <div className="flex items-center gap-1 @[480px]:gap-1.5 min-w-0">
                  <ClubLogo
                    club={club}
                    size={20}
                    isModActive={isModActive}
                    className="w-4 h-4 @[480px]:w-5 @[480px]:h-5 shrink-0 rounded-md ring-1 ring-black/10"
                  />
                  <span className="text-[10.5px] @[480px]:text-xs font-extrabold text-[#18191F] truncate @[480px]:max-w-[152px] leading-tight">
                    {club.name}
                  </span>
                </div>

                {(() => {
                  const scorePillIsPitchFlipped = userSideOnPitch === 'away';
                  const pillGoalSide = resolveLive3DGoalSide({
                    isGoal: matchPhase === 'goal',
                    forcedGoalSide: scorePillIsPitchFlipped ? displayForcedGoalSide : forcedGoalSide,
                    shootoutActive: shootoutState?.active,
                    shootoutScored: shootoutState?.scored,
                    shootoutTaker: shootoutState?.taker,
                    outcomeUserGoals: currentOutcome?.userGoals ?? userGoals,
                    outcomeOppGoals: currentOutcome?.oppGoals ?? oppGoals,
                    subTick,
                  });
                  const pillStyle = resolveScorePillTone({
                    matchPhase,
                    isLive,
                    isDerby: Boolean(derbyBanner),
                    userGoals,
                    oppGoals,
                    userSideOnPitch: scorePillIsPitchFlipped ? 'away' : 'home',
                    goalSide: pillGoalSide,
                  });
                  return (
                    <div
                      data-testid="live-score-pill"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-mono text-xs @[480px]:text-sm font-black tabular-nums leading-none shrink-0 transition-colors ${pillStyle.pillClassName}`}
                    >
                      <span>{userGoals}</span>
                      <span className="opacity-50 text-[10px]">–</span>
                      <span>{oppGoals}</span>
                    </div>
                  );
                })()}

                <div className="flex items-center justify-end gap-1 @[480px]:gap-1.5 min-w-0">
                  <span className="text-[10.5px] @[480px]:text-xs font-extrabold text-[#18191F] truncate @[480px]:max-w-[152px] leading-tight text-right @[440px]:text-left">
                    {effectiveOppName}
                  </span>
                  <ClubLogo
                    name={effectiveOppName}
                    id={opponentClub?.id}
                    color={effectiveOppColor}
                    logo={opponentClub?.logo}
                    fallbackLogo={opponentClub?.fallbackLogo}
                    isModActive={isModActive}
                    size={20}
                    className="w-4 h-4 @[480px]:w-5 @[480px]:h-5 shrink-0 rounded-md ring-1 ring-black/10"
                  />
                </div>
              </div>

              {/* Row 2: Unboxed Quiet Venue & Matchday Metadata */}
              {(() => {
                const statusPillIsPitchFlipped = userSideOnPitch === 'away';
                const statusGoalSide = resolveLive3DGoalSide({
                  isGoal: matchPhase === 'goal',
                  forcedGoalSide: statusPillIsPitchFlipped ? displayForcedGoalSide : forcedGoalSide,
                  shootoutActive: shootoutState?.active,
                  shootoutScored: shootoutState?.scored,
                  shootoutTaker: shootoutState?.taker,
                  outcomeUserGoals: currentOutcome?.userGoals ?? userGoals,
                  outcomeOppGoals: currentOutcome?.oppGoals ?? oppGoals,
                  subTick,
                });
                const statusStyle = resolveScorePillTone({
                  matchPhase,
                  isLive,
                  isDerby: Boolean(derbyBanner),
                  userGoals,
                  oppGoals,
                  userSideOnPitch: statusPillIsPitchFlipped ? 'away' : 'home',
                  goalSide: statusGoalSide,
                });
                return (
              <div className="flex items-center gap-1.5 text-[10px] text-[#6B7280] min-w-0 overflow-hidden leading-tight">
                <span
                  className={`inline-flex items-center gap-1 font-extrabold shrink-0 ${statusStyle.statusTextClassName}`}
                >
                  {isLive && (
                    <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dotClassName}`} />
                  )}
                  <span>
                    {isLive && derbyBanner && matchPhase !== 'goal'
                      ? 'Derby'
                      : matchPhase === 'goal'
                      ? statusStyle.goalLabel
                      : statusBadgeText}
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                <span
                  data-testid="stadium-active-venue-label"
                  className="font-semibold text-[#4B5563] truncate min-w-0 flex-1"
                >
                  <span
                    className={`font-extrabold ${
                      isViewingAwayStadium ? 'text-amber-800' : 'text-[#18191F]'
                    }`}
                  >
                    {isViewingAwayStadium ? 'Away' : 'Home'}
                  </span>
                  <span aria-hidden="true" className="text-[#9CA3AF]"> · </span>
                  <span>{displayStadiumName}</span>
                </span>
                <span aria-hidden="true" className="hidden @[440px]:inline text-[#D1D5DB]">·</span>
                <span className="hidden @[440px]:inline font-mono tabular-nums text-[#6B7280] shrink-0">
                  {scoreboardPhaseText}
                </span>
                <span className="hidden @[680px]:inline font-mono tabular-nums text-[#9CA3AF] shrink-0">
                  · {userRecord} vs {oppRecord}
                </span>
              </div>
                );
              })()}
            </div>

            {/* Right Action Cluster: Single Focused CTA / Speed Control */}
            <div className="flex items-center gap-1.5 w-full @[440px]:w-auto shrink-0">
              {isLive ? (
                <>
                  <button
                    type="button"
                    onClick={onToggleSimSpeed}
                    className="min-h-[34px] @[440px]:min-h-[32px] px-2.5 py-1 rounded-xl bg-[#F6F5F1] hover:bg-[#EAE7E0] active:scale-95 border border-[#E6E3DC] text-[#18191F] text-[10px] sm:text-[11px] font-mono font-bold tabular-nums transition cursor-pointer whitespace-nowrap flex-1 @[440px]:flex-initial justify-center flex items-center"
                  >
                    {isFastMode ? '2X' : '1X'}
                  </button>
                  <button
                    type="button"
                    onClick={onSkipInlineSim}
                    className="min-h-[34px] @[440px]:min-h-[32px] px-2.5 py-1 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] active:scale-95 text-white text-[10px] sm:text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap flex-1 @[440px]:flex-initial justify-center flex items-center"
                  >
                    Skip →
                  </button>
                </>
              ) : supercupEligibility ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenSupercup}
                    data-testid="play-supercup-btn"
                    className="min-h-[34px] @[440px]:min-h-[32px] px-2.5 py-1 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] active:scale-95 text-white text-[10px] sm:text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs min-w-0 flex-1 @[440px]:flex-initial"
                  >
                    <i className="fa-solid fa-trophy text-[10px] shrink-0" />
                    <span className="truncate">
                      Play {supercupEligibility.cupName}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onSimulateSeason}
                    data-testid="simulate-season-btn"
                    className="min-h-[34px] @[440px]:min-h-[32px] px-3 py-1 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] active:scale-95 text-white text-[10px] sm:text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center"
                  >
                    Sim →
                  </button>
                </>
              ) : hasPendingSeasonWrapup ? (
                <button
                  type="button"
                  onClick={onSimulateSeason}
                  data-testid="simulate-season-btn"
                  className="min-h-[34px] @[440px]:min-h-[32px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap w-full @[440px]:w-auto"
                >
                  <i className="fa-solid fa-trophy text-[10px] shrink-0" />
                  <span>Season Wrap-Up</span>
                </button>
              ) : isFinalizingSim ? (
                <button
                  type="button"
                  disabled
                  data-testid="simulate-season-btn"
                  className="min-h-[34px] @[440px]:min-h-[32px] px-3 py-1.5 rounded-xl bg-[#18191F]/80 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap cursor-wait opacity-90 w-full @[440px]:w-auto"
                >
                  <i className="fa-solid fa-spinner fa-spin text-[10px] shrink-0" />
                  <span>Finalizing...</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSimulateSeason}
                  data-testid="simulate-season-btn"
                  className="min-h-[30px] @[440px]:min-h-[32px] px-3 py-1 @[440px]:py-1.5 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] active:scale-95 text-white text-[10.5px] @[440px]:text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap w-full @[440px]:w-auto"
                >
                  <i className="fa-solid fa-play text-[9px] shrink-0" />
                  <span>
                    {seasonPhase === 'mid' ? 'Simulate 2nd Half' : 'Simulate 1st Half'}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Infrastructure / Clean Venue Showcase Header Cards */
          <>
            <div className="pointer-events-auto min-w-0 max-w-[58%] @[480px]:max-w-[48%] bg-white/95 border border-white/85 ring-1 ring-black/[0.04] rounded-2xl px-2 py-1.5 @[440px]:px-3 @[440px]:py-2 shadow-[0_8px_24px_rgba(15,23,42,0.14)] flex items-center gap-2">
              <ClubLogo
                club={displayHostClub}
                size={28}
                isModActive={isModActive}
                className="w-6 h-6 @[440px]:w-7 @[440px]:h-7 shrink-0 rounded-lg"
              />
              <div className="min-w-0">
                <div className="text-[11px] @[440px]:text-xs font-extrabold text-[#18191F] truncate leading-tight">
                  {displayStadiumName}
                </div>
                <div className="text-[10px] font-medium text-[#6B7280] truncate">
                  {isModActive && displayIconicStadium
                    ? (displayStadiumName.trim().toLowerCase() === displayIconicStadium.displayLandmarkName.trim().toLowerCase()
                        ? displayIconicStadium.shortTag
                        : displayIconicStadium.displayLandmarkName)
                    : displayRegionalStadium.name}{' '}
                  · {design.name}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto shrink-0 max-w-[40%] @[440px]:max-w-[44%] bg-white/95 border border-white/85 ring-1 ring-black/[0.04] rounded-2xl px-2 py-1.5 @[440px]:px-3 @[440px]:py-2 shadow-[0_8px_24px_rgba(15,23,42,0.14)] text-right">
              <div
                className="text-[11px] @[440px]:text-xs font-mono font-black text-[#18191F] tabular-nums leading-tight whitespace-nowrap"
                data-testid="stadium-capacity-badge"
              >
                {formatNum(displayCapacity)} Seats
              </div>
              <div className="text-[10px] font-semibold text-[#6B7280] tabular-nums mt-0.5 truncate">
                {emptyBowl ? (
                  <>
                    <span className="@[440px]:hidden">Empty · Blueprint</span>
                    <span className="hidden @[440px]:inline">Empty Bowl · Blueprint</span>
                  </>
                ) : isLive || (currentMatchday > 0 && currentMatchday < totalMatchdays)
                  ? `MD ${currentMatchday} · ${formatNum(displayAttendance)} (${displayOccPct}%)`
                  : `Avg ${formatNum(displayAttendance)} (${displayOccPct}% full)`}
              </div>
            </div>
          </>
        )}
      </div>
      )}

      {/* LIVE 3D DERBY SPOTLIGHT BANNER (Theatrical 1.15s–1.5s slowed beat with countdown bar, zero click pause) */}
      {isLive && derbyBanner && (
        <div
          key={`derby-spotlight-${currentMatchday}-${derbyBanner.derbyName}`}
          data-testid="live-derby-banner"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-20 @[440px]:bottom-16 z-30 w-[calc(100%-24px)] max-w-[440px]"
        >
          <div className="animate-derby-pop relative overflow-hidden bg-slate-950/95 border border-amber-400/60 rounded-2xl px-3.5 py-2.5 shadow-[0_18px_42px_rgba(0,0,0,0.55)] text-center">
            <div className="text-xs sm:text-[15px] font-black tracking-tight text-white flex items-center justify-center gap-1.5 whitespace-nowrap">
              <span aria-hidden="true">🔥</span>
              <span className="truncate">{derbyBanner.derbyName}</span>
              <span aria-hidden="true">🔥</span>
            </div>
            <div className="mt-1 flex items-center justify-center gap-2 text-[11px] sm:text-xs font-extrabold text-white/95 tabular-nums">
              <span className="truncate max-w-[125px] sm:max-w-[155px] text-right">{club.name}</span>
              <span
                className={`px-2 py-0.5 rounded-lg font-mono font-black tracking-tight shrink-0 ${
                  userGoals > oppGoals
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                    : userGoals < oppGoals
                    ? 'bg-rose-500/25 text-rose-300 border border-rose-400/40'
                    : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                }`}
              >
                {userGoals}–{oppGoals}
              </span>
              <span className="truncate max-w-[125px] sm:max-w-[155px] text-left">{effectiveOppName}</span>
            </div>
            <div className="mt-1 text-[10px] sm:text-[11px] font-medium text-amber-200/95 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 tabular-nums">
              <span className="font-bold text-amber-300">{derbyBanner.rivalryTitle}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-white/90">{derbyBanner.streakText}</span>
              {(typeof derbyBanner.attendanceBoostPct === 'number' && derbyBanner.attendanceBoostPct > 0) ? (
                <>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="text-emerald-300 font-semibold">
                    +{derbyBanner.attendanceBoostPct}% Derby Crowd
                  </span>
                </>
              ) : occPct >= 99 ? (
                <>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="text-emerald-300 font-semibold">Sold-Out Derby</span>
                </>
              ) : null}
            </div>
            {/* Live Slow-Motion Spotlight Countdown Drain Bar */}
            <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
              <div
                className="h-full w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 animate-derby-drain"
                style={
                  {
                    '--derby-pause-ms': `${derbyBanner.pauseDurationMs || 1500}ms`,
                  } as React.CSSProperties
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* SEVERE STADIUM DECAY / CLOSED SECTIONS BADGE (<30% condition only, never on away stadiums) */}
      {!isViewingAwayStadium && typeof stadiumCondition === 'number' && Math.round(stadiumCondition) < 30 && (
        <div
          data-testid="stadium-closed-sections-badge"
          className="pointer-events-none absolute top-[62px] left-2 @[440px]:top-[68px] @[440px]:left-3 z-20"
        >
          <div className="px-2.5 py-1 rounded-lg bg-[#23150B]/95 border border-amber-400/90 shadow-[0_6px_16px_rgba(15,23,42,0.35)] flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 whitespace-nowrap">
            <i className="fas fa-triangle-exclamation text-amber-400 text-[10px]"></i>
            <span>Closed Sections · {Math.round(Math.max(10, stadiumCondition))}%</span>
          </div>
        </div>
      )}

      {/* RARE 1-SEASON VISUAL STADIUM EVENT STRIP (Clean solid card, zero backdrop-blur over WebGL) */}
      {activeRareStadiumEvent && !emptyBowl && !(isLive && derbyBanner) && (
        <div
          data-testid="stadium-rare-event-banner"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-14 @[440px]:bottom-14 z-20 max-w-[calc(100%-16px)]"
        >
          <div
            className={`px-3 py-1.5 rounded-xl border shadow-[0_10px_24px_rgba(15,23,42,0.34)] flex items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-tight whitespace-nowrap ${
              activeRareStadiumEvent.tone === 'legend'
                ? 'bg-[#2B1D07] border-amber-400 text-amber-100'
                : activeRareStadiumEvent.tone === 'vip'
                ? 'bg-[#111827] border-amber-400/90 text-amber-50'
                : activeRareStadiumEvent.tone === 'ban'
                ? 'bg-[#1F0A12] border-rose-500 text-rose-100'
                : 'bg-[#18191F] border-rose-400 text-white'
            }`}
          >
            <i
              className={`fas ${
                activeRareStadiumEvent.tone === 'legend'
                  ? 'fa-star text-amber-400'
                  : activeRareStadiumEvent.tone === 'vip'
                  ? 'fa-champagne-glasses text-amber-300'
                  : activeRareStadiumEvent.tone === 'ban'
                  ? 'fa-lock text-rose-400'
                  : 'fa-bullhorn text-rose-400'
              } shrink-0`}
            ></i>
            <span className="truncate max-w-[190px] sm:max-w-[290px]">
              {activeRareStadiumEvent.title}
            </span>
            <span
              className={`hidden sm:inline px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider shrink-0 ${
                activeRareStadiumEvent.tone === 'legend' || activeRareStadiumEvent.tone === 'vip'
                  ? 'bg-amber-400/20 text-amber-200'
                  : 'bg-rose-500/25 text-rose-200'
              }`}
            >
              {activeRareStadiumEvent.type === 'club_legend_testimonial'
                ? '+35% Crowd · +1 OVR'
                : activeRareStadiumEvent.type === 'corporate_sponsor_summit'
                ? '+22% Gate · VIP Gala'
                : activeRareStadiumEvent.type === 'stadium_ban'
                ? '0 Fans · Closed Doors'
                : stadiumPolicy === 'ultras'
                ? 'Empty Curva · Ultras +1 Blocked'
                : 'Empty Curva · -22% Attendance'}
            </span>
          </div>
        </div>
      )}

      {/* BOTTOM HUD ROW: Calm Compact Controls (Mobile View Popover <440px | Full Inline Bar >=440px) */}
      <div
        ref={mobileViewMenuRef}
        data-stadium-hud="true"
        className="pointer-events-none absolute inset-x-2 bottom-2 @[440px]:inset-x-3 @[440px]:bottom-3 z-20 flex flex-nowrap @[440px]:flex-wrap items-end justify-between gap-1.5 @[440px]:gap-2"
      >
        {/* NARROW MOBILE (<440px): Clean Labeled "View" Trigger + Floating Control Sheet */}
        <div className="pointer-events-auto relative @[440px]:hidden flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="stadium-mobile-view-btn"
            aria-expanded={mobileViewMenuOpen}
            aria-label="Open stadium camera, lighting, and weather controls"
            title="Camera, lighting & weather controls"
            onClick={() => setMobileViewMenuOpen((prev) => !prev)}
            className={`min-h-[38px] px-3 py-1.5 rounded-2xl border shadow-[0_8px_24px_rgba(15,23,42,0.16)] flex items-center gap-1.5 text-[11px] font-extrabold transition active:scale-95 cursor-pointer whitespace-nowrap ${
              mobileViewMenuOpen
                ? 'bg-[#18191F] text-white border-[#18191F]'
                : 'bg-white/95 text-[#18191F] border-white/85 ring-1 ring-black/[0.04]'
            }`}
          >
            <i
              className={`fa-solid ${
                mobileViewMenuOpen ? 'fa-xmark' : 'fa-sliders'
              } text-[11px] shrink-0`}
            />
            <span>View</span>
            <span className="text-[10px] opacity-65">·</span>
            <i
              className={`fa-solid ${
                timeOfDay === 'day'
                  ? 'fa-sun text-amber-500'
                  : timeOfDay === 'dusk'
                  ? 'fa-cloud-sun text-orange-500'
                  : 'fa-moon text-amber-300'
              } text-[10px] shrink-0`}
            />
            {!emptyBowl && matchdayWeather !== 'clear' && (
              <i className={`fa-solid ${weatherMeta.iconClass} text-sky-600 text-[10px] shrink-0`} />
            )}
          </button>

          {mobileViewMenuOpen && (
            <div
              data-testid="stadium-mobile-view-popover"
              className="absolute bottom-[44px] left-0 w-[min(338px,calc(100vw-32px))] max-h-[268px] overflow-y-auto overscroll-contain bg-white border border-[#E6E3DC] rounded-2xl p-2.5 shadow-[0_18px_40px_rgba(15,23,42,0.28)] space-y-1.5 z-30"
            >
              {/* Venue Home/Away Switch */}
              {!emptyBowl && canToggleAwayVenue && (
                <div className="flex items-center gap-1.5">
                  <span className="w-[46px] text-[9px] font-bold uppercase tracking-wider text-[#6B7280] shrink-0">
                    Venue
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 flex-1">
                    <button
                      type="button"
                      onClick={() => setVenueMode('home')}
                      title={`View Home Stadium (${stadiumName})`}
                      aria-label="View Home Stadium"
                      className={`min-h-[34px] px-2 py-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        !isViewingAwayStadium
                          ? 'bg-[#18191F] text-white'
                          : 'bg-[#F6F5F1] text-[#374151]'
                      }`}
                    >
                      <i className="fa-solid fa-house text-[10px]" />
                      <span>Home</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVenueMode('away')}
                      title={`View Away Stadium (${effectiveOppName})`}
                      aria-label="View Away Stadium"
                      className={`min-h-[34px] px-2 py-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        isViewingAwayStadium
                          ? 'bg-[#18191F] text-white'
                          : 'bg-[#F6F5F1] text-[#374151]'
                      }`}
                    >
                      <i className="fa-solid fa-plane-departure text-[10px]" />
                      <span>Away</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Camera Angle */}
              <div className="flex items-center gap-1.5">
                <span className="w-[46px] text-[9px] font-bold uppercase tracking-wider text-[#6B7280] shrink-0">
                  Camera
                </span>
                <div className="grid grid-cols-4 gap-1 flex-1">
                  {CAMERA_OPTIONS.map((opt) => {
                    const active = camera === opt.id;
                    const shortLabel =
                      opt.id === 'isometric'
                        ? 'TV'
                        : opt.id === 'topdown'
                        ? 'Top'
                        : opt.id === 'endzone'
                        ? 'End'
                        : 'Inspect';
                    return (
                      <button
                        key={`mob-cam-${opt.id}`}
                        type="button"
                        aria-label={opt.label}
                        title={opt.label}
                        onClick={() => setCamera(opt.id)}
                        className={`min-h-[38px] px-1 py-1 rounded-xl text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
                          active
                            ? 'bg-[#18191F] text-white'
                            : 'bg-[#F6F5F1] text-[#374151]'
                        }`}
                      >
                        {renderCameraIcon(opt.id)}
                        <span className="leading-none">{shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lighting */}
              <div className="flex items-center gap-1.5">
                <span className="w-[46px] text-[9px] font-bold uppercase tracking-wider text-[#6B7280] shrink-0">
                  Light
                </span>
                <div className="grid grid-cols-3 gap-1 flex-1">
                  {(
                    [
                      { id: 'day', label: 'Day', icon: 'fa-sun text-amber-500' },
                      { id: 'dusk', label: 'Dusk', icon: 'fa-cloud-sun text-orange-500' },
                      { id: 'night', label: 'Night', icon: 'fa-moon text-amber-300' },
                    ] as const
                  ).map((l) => (
                    <button
                      key={`mob-light-${l.id}`}
                      type="button"
                      onClick={() => setForcedTimeOfDay(l.id)}
                      className={`min-h-[34px] px-1.5 py-1 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                        timeOfDay === l.id
                          ? 'bg-[#18191F] text-white'
                          : 'bg-[#F6F5F1] text-[#374151]'
                      }`}
                    >
                      <i className={`fa-solid ${l.icon} text-[10px]`} />
                      <span>{l.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather */}
              {!emptyBowl && (
                <div className="flex items-center gap-1.5">
                  <span className="w-[46px] text-[9px] font-bold uppercase tracking-wider text-[#6B7280] shrink-0">
                    Sky
                  </span>
                  <div className="grid grid-cols-4 gap-1 flex-1">
                    {WEATHER_CYCLE_ORDER.map((w) => {
                      const meta = getWeatherMeta(w);
                      const shortLbl =
                        w === 'clear' ? 'Clear' : w === 'rain' ? 'Rain' : w === 'snow' ? 'Snow' : 'Haze';
                      const active = matchdayWeather === w;
                      return (
                        <button
                          key={`mob-weather-${w}`}
                          type="button"
                          title={`Set weather to ${meta.label}`}
                          aria-label={`Set weather to ${meta.label}`}
                          onClick={() => {
                            setForcedWeather(w);
                            if (w === 'floodlight_haze' && isDaytime) {
                              setForcedTimeOfDay('night');
                            }
                          }}
                          className={`min-h-[34px] px-1 py-1 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                            active
                              ? 'bg-sky-600 text-white'
                              : 'bg-[#F6F5F1] text-[#374151]'
                          }`}
                        >
                          <i className={`fa-solid ${meta.iconClass} text-[10px]`} />
                          <span>{shortLbl}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick 3D Toggles: Tactics Overlay + 360° Spin */}
              <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#EAE7E0]">
                {!emptyBowl && (
                  <button
                    type="button"
                    title={`Toggle 3D Tactical Overlay (${tacticalProfile.label})`}
                    aria-label="Toggle 3D Tactical Overlay"
                    onClick={() => setShowTacticalOverlay((prev) => !prev)}
                    className={`min-h-[34px] px-2 py-1 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      showTacticalOverlay
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#F6F5F1] text-[#374151]'
                    }`}
                  >
                    <i className="fa-solid fa-diagram-project text-[10px]" />
                    <span>3D Tactics</span>
                  </button>
                )}
                <button
                  type="button"
                  title={orbitUi.isAutoSpinning ? 'Stop 360° Stadium Spin' : 'Start 360° Stadium Spin'}
                  aria-label={orbitUi.isAutoSpinning ? 'Stop 360 degree stadium spin' : 'Start 360 degree stadium spin'}
                  onClick={handleToggleSpin360}
                  className={`min-h-[34px] px-2 py-1 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    emptyBowl ? 'col-span-2' : ''
                  } ${
                    orbitUi.isAutoSpinning
                      ? 'bg-[#18191F] text-white'
                      : 'bg-[#F6F5F1] text-[#374151]'
                  }`}
                >
                  <i className="fa-solid fa-rotate text-[10px]" />
                  <span>{orbitUi.isAutoSpinning ? 'Stop Spin' : '360° Spin'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* TABLET & DESKTOP (>=440px): Full Single-Row Inline Camera, Lighting & Weather Bar */}
        <div
          data-testid="stadium-camera-pill"
          className="hidden @[440px]:flex pointer-events-auto bg-white/95 border border-white/85 ring-1 ring-black/[0.04] rounded-2xl px-1.5 py-1 shadow-[0_8px_24px_rgba(15,23,42,0.14)] items-center gap-1 shrink-0 max-w-full overflow-hidden"
        >
          {!emptyBowl && canToggleAwayVenue && (
            <>
              <button
                type="button"
                data-testid="stadium-venue-toggle"
                aria-pressed={isViewingAwayStadium}
                aria-label={isViewingAwayStadium ? 'Switch to Home Stadium' : 'Switch to Away Stadium'}
                onClick={() => setVenueMode(isViewingAwayStadium ? 'home' : 'away')}
                title={
                  isViewingAwayStadium
                    ? `Viewing Away Stadium (${displayStadiumName}) — Click to switch to Home Stadium`
                    : `Viewing Home Stadium (${stadiumName}) — Click to switch to ${effectiveOppName}'s Away Stadium`
                }
                className={`shrink-0 whitespace-nowrap px-1.5 @[540px]:px-2 py-1 rounded-xl text-[10px] font-extrabold transition active:scale-95 cursor-pointer flex items-center gap-1 min-h-[28px] ${
                  isViewingAwayStadium
                    ? 'bg-[#18191F] text-white shadow-xs hover:bg-[#2A2C35]'
                    : 'bg-[#F6F5F1] text-[#18191F] hover:bg-[#EAE7E0]'
                }`}
              >
                <i
                  className={`fa-solid ${
                    isViewingAwayStadium ? 'fa-plane-departure text-amber-300' : 'fa-house text-[#4B5563]'
                  } text-[10px] shrink-0`}
                />
                <span className="hidden @[540px]:inline">{isViewingAwayStadium ? 'Away' : 'Home'}</span>
              </button>
              <div className="h-4 w-[1px] bg-[#E6E3DC] mx-0.5 shrink-0" />
            </>
          )}
          {CAMERA_OPTIONS.map((opt) => {
            const active = camera === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCamera(opt.id)}
                title={`${opt.label} View`}
                aria-label={`${opt.label} Camera View`}
                className={`shrink-0 px-1.5 @[440px]:px-2 py-1 rounded-xl text-[10px] font-bold transition active:scale-95 cursor-pointer flex items-center justify-center min-h-[28px] ${
                  active
                    ? 'bg-[#18191F] text-white shadow-xs'
                    : 'bg-[#F6F5F1] text-[#4B5563] hover:bg-[#EAE7E0] hover:text-[#18191F]'
                }`}
              >
                {renderCameraIcon(opt.id)}
              </button>
            );
          })}
          <div className="h-4 w-[1px] bg-[#E6E3DC] mx-0.5 shrink-0" />
          <button
            type="button"
            data-testid="stadium-time-toggle"
            onClick={() => setForcedTimeOfDay(getNextMatchTimeOfDay(timeOfDay))}
            aria-label={
              timeOfDay === 'day'
                ? 'Switch to Golden Hour Dusk Lighting'
                : timeOfDay === 'dusk'
                ? 'Switch to Night Lighting'
                : 'Switch to Daytime Lighting'
            }
            title={`Lighting: ${timeOfDay === 'day' ? 'Daytime' : timeOfDay === 'dusk' ? 'Golden Hour Dusk' : 'Floodlit Night'} — Click to cycle`}
            className={`shrink-0 whitespace-nowrap px-1.5 @[440px]:px-2 py-1 rounded-xl text-[10px] font-extrabold transition active:scale-95 cursor-pointer flex items-center gap-1 min-h-[28px] ${
              timeOfDay === 'day'
                ? 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100'
                : timeOfDay === 'dusk'
                ? 'bg-orange-100 text-orange-950 border border-orange-300/90 hover:bg-orange-200'
                : 'bg-[#18191F] text-white hover:bg-[#2A2C35]'
            }`}
          >
            <i
              className={`fa-solid ${
                timeOfDay === 'day'
                  ? 'fa-sun text-amber-500'
                  : timeOfDay === 'dusk'
                  ? 'fa-cloud-sun text-orange-500'
                  : 'fa-moon text-amber-300'
              } text-[10px] shrink-0`}
            />
            <span className="hidden @[560px]:inline">
              {timeOfDay === 'day' ? 'Day' : timeOfDay === 'dusk' ? 'Dusk' : 'Night'}
            </span>
          </button>
          {!emptyBowl && (
            <>
              <button
                type="button"
                data-testid="stadium-tactics-toggle"
                aria-pressed={showTacticalOverlay}
                aria-label="Toggle 3D Tactical Overlay"
                onClick={() => setShowTacticalOverlay((prev) => !prev)}
                title={`3D Tactical Overlay · ${tacticalProfile.label} (${tacticalProfile.formationLabel})`}
                className={`shrink-0 whitespace-nowrap px-1.5 @[440px]:px-2 py-1 rounded-xl text-[10px] font-extrabold transition active:scale-95 cursor-pointer flex items-center gap-1 min-h-[28px] ${
                  showTacticalOverlay
                    ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                    : 'bg-[#F6F5F1] text-[#374151] hover:bg-[#EAE7E0] hover:text-[#18191F]'
                }`}
              >
                <i className="fa-solid fa-diagram-project text-[10px] shrink-0" />
              </button>
              <button
                type="button"
                data-testid="stadium-weather-toggle"
                aria-label="Cycle Matchday Weather"
                onClick={() => {
                  const idx = WEATHER_CYCLE_ORDER.indexOf(matchdayWeather);
                  const next = WEATHER_CYCLE_ORDER[(idx + 1) % WEATHER_CYCLE_ORDER.length];
                  setForcedWeather(next);
                  if (next === 'floodlight_haze' && isDaytime) {
                    setForcedTimeOfDay('night');
                  }
                }}
                title={`${weatherMeta.label} — Click to cycle matchday weather`}
                className={`shrink-0 whitespace-nowrap px-1.5 @[440px]:px-2 py-1 rounded-xl text-[10px] font-extrabold transition active:scale-95 cursor-pointer flex items-center gap-1 min-h-[28px] ${
                  matchdayWeather !== 'clear'
                    ? 'bg-sky-50 text-sky-900 border border-sky-200/80 hover:bg-sky-100'
                    : 'bg-[#F6F5F1] text-[#374151] hover:bg-[#EAE7E0] hover:text-[#18191F]'
                }`}
              >
                <i className={`fa-solid ${weatherMeta.iconClass} text-[10px] shrink-0`} />
              </button>
            </>
          )}
        </div>

        <div
          data-testid="stadium-attendance-pill"
          className="pointer-events-auto bg-white/95 border border-white/85 ring-1 ring-black/[0.04] rounded-2xl px-2.5 py-2 @[440px]:py-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.14)] flex items-center gap-1 @[540px]:gap-1.5 text-[10px] @[540px]:text-[11px] font-mono font-bold text-[#18191F] tabular-nums shrink-0 whitespace-nowrap"
        >
          {emptyBowl ? (
            <>
              <span className="font-sans font-semibold text-[#6B7280]">Empty</span>
              <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
              <span>{formatNum(displayCapacity)}</span>
              <span className="hidden @[500px]:inline font-sans font-semibold text-[#6B7280]">seats</span>
            </>
          ) : (
            <>
              <span>{formatNum(displayAttendance)}</span>
              <span className="text-[#52525B] font-medium">/ {formatNum(displayCapacity)}</span>
              <span aria-hidden="true" className="hidden @[540px]:inline text-[#9CA3AF]">·</span>
              <span className="hidden @[540px]:inline font-sans font-semibold text-[#52525B]">
                {displayOccPct}%
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
