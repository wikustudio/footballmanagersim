import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ActiveRareStadiumEvent,
  CameraAngle,
  Club,
  ClubKitVariant,
  MatchdayOutcome,
  MatchPhase,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
  TacticalPressing,
  TacticalTempo,
} from '../types';
import { resolveEffectiveHomeKitVariant } from '../engine/clubKitEngine';
import {
  MatchTimeOfDay,
  SeatOccupancyProfile,
  ShootoutChoreographyState,
  StadiumArchitectureProfile,
  getClubCampusColors,
  getMatchPhaseForOutcome,
} from '../engine/liveSimVisualEngine';
import {
  cancelMicroCinematic,
  createMicroCinematicState,
  stepMicroCinematic,
  triggerExpansionCinematic,
  triggerGoalCinematic,
} from '../engine/stadiumCinematics';
import { IconicClubStadiumBlueprint } from '../engine/iconicClubStadiums';
import type { RegionalStadiumArchetype } from '../engine/regionalStadiums';
import {
  StadiumWebGLSceneRig,
  WorldCupAtmosphereConfig,
  buildStadiumWebGLScene,
} from '../engine/stadiumWebGLBuilder';
import { resolvePlayerTunnelTierConfig } from '../engine/playerTunnelConfig';
import { shouldShowAerialBlimp } from '../engine/match3DAtmosphereDetails';
import type { CrestClubLike } from '../engine/clubCrestCanvas';
import {
  Player3DRuntimeKinematics,
  createMatch3DSimState,
  resolveEffectiveTacticalProfile,
  resolveTacticalPhilosophyProfile,
  stepMatch3DSimulation,
} from '../engine/match3DSimEngine';
import {
  type ArticulatedLegPose,
  computeArticulatedLegGait,
  deformGoalNetRipple,
} from '../engine/match3DVisualRig';
import type { MatchdayWeatherType } from '../engine/stadiumWeatherEngine';
import { selectPixelSpriteState } from '../engine/pixelPlayerSprite';

const _camDirVec = new THREE.Vector3();
const _gaitPose: ArticulatedLegPose = {
  leftHipX: 0,
  leftKneeX: 0,
  rightHipX: 0,
  rightKneeX: 0,
  leftArmX: 0,
  rightArmX: 0,
  torsoTwistY: 0,
  runBob: 0,
  sprintLean: 0,
};
import {
  type ClubCurvaScaleContext,
  type GoalCelebrationSide,
  type StadiumDimensions3D,
  computeUltrasSectionTierScale,
  isCommercializedGoalLightShowAllowed,
  resolveClubCurvaScaleProfile,
  resolveLive3DGoalSide,
} from '../engine/stadiumWebGLCrowd';
import {
  getStadiumFanAllocationPolicy,
  resolveUltrasSectionAllocationPct,
} from '../engine/clubCurvaScale';
import {
  disposeSceneResources,
  pinRendererPrograms,
  probeWebGLSupport,
  safeDisposeWebGLRenderer,
  safeRenderWebGL,
  scheduleDeferredWebGLDisposal,
  subscribeBackgroundWebGLPause,
} from '../utils/webglSafety';
import {
  type PersistedStadiumCameraPose,
  captureNormalizedCameraPose,
  clearPersistedStadiumCameraPose,
  getPersistedStadiumCameraPose,
  resolveCameraPoseForStadiumSwap,
  resolvePresetSwitchOrthoZoom,
  setPersistedStadiumCameraPose,
} from '../engine/stadiumCameraState';
import {
  type FanCultureInvestmentLevel,
  normalizeFanCultureInvestment,
} from '../engine/fanCultureInvestment';

export interface StadiumWebGLOrbitHudSnapshot {
  zoom: number;
  yawDeg: number;
  modified: boolean;
  isAutoSpinning: boolean;
  atMinZoom: boolean;
  atMaxZoom: boolean;
  isInteracting: boolean;
}

export interface StadiumWebGL3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  toggleAutoSpin: () => void;
}

export interface StadiumWebGL3DProps {
  club: Club;
  capacity: number;
  stadiumName: string;
  arch: StadiumArchitectureProfile;
  iconicStadium: IconicClubStadiumBlueprint | null;
  regionalStadium?: RegionalStadiumArchetype | null;
  pitchDesignId?: PitchDesignId;
  stadiumStyle: StadiumArchitectureStyle;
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
  vipHospitalityActive: boolean;
  activeSponsorName?: string;
  isModActive?: boolean;
  homeKit?: ClubKitVariant | null;
  awayKit?: ClubKitVariant | null;
  // Dynamic live-match & atmosphere props (zero-teardown updates via refs)
  seatProfile: SeatOccupancyProfile;
  occPct: number;
  stadiumPolicy: string;
  fanCultureInvestment?: FanCultureInvestmentLevel;
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  isDaytime: boolean;
  timeOfDay?: MatchTimeOfDay;
  trophiesWon?: number;
  isExpansionShowcase?: boolean;
  isLive: boolean;
  currentOutcome?: MatchdayOutcome;
  subTick: number;
  forcedMatchPhase?: MatchPhase | null;
  forcedGoalSide?: GoalCelebrationSide;
  shootoutState?: ShootoutChoreographyState | null;
  tacticLabel: string;
  tacticalTempo?: TacticalTempo;
  tacticalPressing?: TacticalPressing;
  homeStrength?: number;
  awayStrength?: number;
  homeRank?: number;
  awayRank?: number;
  leagueTeamCount?: number;
  userSideOnPitch?: 'home' | 'away';
  userGoals: number;
  oppGoals: number;
  opponentName: string;
  opponentColor: string;
  awayClub?: (ClubCurvaScaleContext & CrestClubLike & { stadiumPolicy?: string }) | null;
  cameraAngle: CameraAngle;
  matchdaySpreadSeed?: number;
  allowPyro?: boolean;
  isDerby?: boolean;
  worldCupMode?: WorldCupAtmosphereConfig;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  showTacticalOverlay?: boolean;
  matchdayWeather?: MatchdayWeatherType;
  seasonProgress?: number;
  isLegendTestimonial?: boolean;
  stadiumCondition?: number;
  onOrbitHudChange?: (snapshot: StadiumWebGLOrbitHudSnapshot) => void;
  onWebGLUnavailable?: (reason: string) => void;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
    }
  } catch {
    // Ignore restricted extension queries
  }
  return false;
}

/**
 * Computes orthographic camera frustum half-height from actual 3D stadium footprint
 * so small grounds look authentically intimate, mid-sized bowls grow visibly in frame,
 * and 90k-150k colossi + oval track arenas stay cleanly framed without edge clipping.
 */
function computeStadiumFrustumHalf(dims: StadiumDimensions3D): number {
  const outerX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth;
  const outerZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth;
  const footprintSpan = Math.max(outerX * 0.74, outerZ * 1.18);
  return Math.max(24.5, footprintSpan + dims.standHeight * 0.34 + 2.5);
}

/**
 * Helper to compute clean camera preset coordinates for Broadcast/Isometric,
 * Top-Down, Inspection, and Perspective Endzone views.
 */
function getOrthoCameraPreset(
  angle: CameraAngle,
  isAmateur: boolean,
  frustumScale = 1
): { pos: THREE.Vector3; target: THREE.Vector3; zoom: number } {
  const s = (isAmateur ? 0.88 : 1.04) * Math.max(0.92, frustumScale);
  if (angle === 'topdown') {
    return {
      pos: new THREE.Vector3(0, 62 * s, 9.5 * s),
      target: new THREE.Vector3(0, 0.4, 0),
      zoom: isAmateur ? 1.12 : 1.0,
    };
  }
  if (angle === 'inspection') {
    return {
      pos: new THREE.Vector3(-26 * s, 32 * s, 34 * s),
      target: new THREE.Vector3(0, 1.4, 0),
      zoom: isAmateur ? 1.04 : 0.94,
    };
  }
  // Default Broadcast / Isometric hero angle showcasing pitch, stands, and exterior campus plaza
  return {
    pos: new THREE.Vector3(-14 * s, 39 * s, 42 * s),
    target: new THREE.Vector3(0, 1.0, 0),
    zoom: isAmateur ? 1.02 : 0.96,
  };
}

function getEndzonePerspectivePreset(
  isAmateur: boolean,
  frustumScale = 1
): {
  pos: THREE.Vector3;
  target: THREE.Vector3;
} {
  const s = (isAmateur ? 0.88 : 1.0) * Math.max(0.95, Math.min(1.38, frustumScale));
  return {
    pos: new THREE.Vector3(-29 * s, 11.5 * s, 8.5 * s),
    target: new THREE.Vector3(4, 1.4, 0),
  };
}

interface ParkedStadiumWebGLCache {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  rig: StadiumWebGLSceneRig | null;
  orthoCam: THREE.OrthographicCamera;
  perspCam: THREE.PerspectiveCamera;
  maxAniso: number;
  isSoftwareGl: boolean;
  frustumHalf: number;
  structuralKey: string;
  lastLightingKey: string;
  lastAwayKey: string;
  lastAwayKitKey: string;
  lastCrowdKey: string;
}

let parkedStadiumCache: ParkedStadiumWebGLCache | null = null;
let stadiumPageHideBound = false;

function disposeParkedStadiumCache(): void {
  const cache = parkedStadiumCache;
  parkedStadiumCache = null;
  if (!cache) return;
  scheduleDeferredWebGLDisposal(cache.renderer, {
    scene: cache.scene,
    rig: cache.rig,
    label: 'StadiumWebGL3D',
  });
}

function ensureStadiumPageHideHook(): void {
  if (stadiumPageHideBound || typeof window === 'undefined') return;
  stadiumPageHideBound = true;
  window.addEventListener('pagehide', disposeParkedStadiumCache);
}

export const StadiumWebGL3D = React.memo(
  React.forwardRef<StadiumWebGL3DHandle, StadiumWebGL3DProps>(
  (props, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const buildCountRef = useRef(0);
    const sceneSwapCountRef = useRef(0);
    const renderCommitRef = useRef(0);
    const lastStructuralSwapCommitRef = useRef(-1);
    const commitSeq = ++renderCommitRef.current;
    const [contextRestoreSeq, setContextRestoreSeq] = useState(0);
    const contextRecoveryAttemptsRef = useRef(0);

    // Live mutable state ref so requestAnimationFrame / fenceSync never triggers React re-renders or scene teardown
    const liveRef = useRef(props);
    liveRef.current = props;

    // Imperative references populated by the mount-only WebGL setup effect
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const maxAnisoRef = useRef<number>(1);
    const frustumHalfRef = useRef<number>(27);
    const rigRef = useRef<StadiumWebGLSceneRig | null>(null);
    const rigStructuralKeyRef = useRef<string | null>(null);
    const lastLightingKeyRef = useRef<string | null>(null);
    const lastAwayKeyRef = useRef<string | null>(null);
    const lastAwayKitKeyRef = useRef<string | null>(null);
    const lastCrowdKeyRef = useRef<string | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
    const perspCamRef = useRef<THREE.PerspectiveCamera | null>(null);
    const orthoControlsRef = useRef<OrbitControls | null>(null);
    const perspControlsRef = useRef<OrbitControls | null>(null);
    const autoSpinRef = useRef(false);
    const getCameraContextKey = () => (liveRef.current.emptyBowl ? 'venue' : 'matchday');
    const initialSavedPose = getPersistedStadiumCameraPose(props.emptyBowl ? 'venue' : 'matchday');
    const savedCameraPoseRef = useRef<PersistedStadiumCameraPose | null>(initialSavedPose);
    const userModifiedCameraRef = useRef<boolean>(Boolean(initialSavedPose?.userModified));
    const hasInitializedCameraRef = useRef<boolean>(false);
    const prevCameraAngleRef = useRef<CameraAngle>(props.cameraAngle);
    const lastCameraPresetMetaRef = useRef<{ isAmateur: boolean; cameraAngle: CameraAngle }>({
      isAmateur: props.arch.isAmateurGround,
      cameraAngle: props.cameraAngle,
    });
    const transitionRef = useRef<{
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
      targetZoom: number;
    }>({
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
      targetZoom: 1,
    });
    const emitHudRef = useRef<(() => void) | null>(null);
    const forceRenderRef = useRef<(() => void) | null>(null);
    const syncRigActorsRef = useRef<((targetRig: StadiumWebGLSceneRig) => void) | null>(null);
    const microCinematicRef = useRef(createMicroCinematicState());
    const prevClubCapacityRef = useRef<{ clubKey: string; capacity: number }>({
      clubKey: String(props.club.id ?? props.club.name),
      capacity: props.capacity,
    });
    const recentExpansionUntilRef = useRef<number>(0);

    const persistLiveCameraPose = (
      markModified = false,
      frustumHalfOverride?: number,
      presetMetaOverride?: { isAmateur: boolean; cameraAngle: CameraAngle }
    ) => {
      const orthoCam = orthoCamRef.current;
      const orthoControls = orthoControlsRef.current;
      const perspCam = perspCamRef.current;
      const perspControls = perspControlsRef.current;
      if (!orthoCam || !orthoControls || !perspCam || !perspControls) return;

      if (markModified) {
        userModifiedCameraRef.current = true;
      }
      if (!userModifiedCameraRef.current) return;

      const meta = presetMetaOverride ?? {
        isAmateur: liveRef.current.arch.isAmateurGround,
        cameraAngle: liveRef.current.cameraAngle,
      };
      const frustumScale = (frustumHalfOverride ?? frustumHalfRef.current) / 27;
      const orthoPreset = getOrthoCameraPreset(meta.cameraAngle, meta.isAmateur, frustumScale);
      const endPreset = getEndzonePerspectivePreset(meta.isAmateur, frustumScale);

      const captured = captureNormalizedCameraPose({
        orthoPos: orthoCam.position,
        orthoTarget: orthoControls.target,
        orthoZoom: orthoCam.zoom,
        orthoPreset,
        perspPos: perspCam.position,
        perspTarget: perspControls.target,
        perspPreset: endPreset,
        frustumScale,
        autoSpin: autoSpinRef.current,
        cameraAngle: meta.cameraAngle,
        userModified: true,
      });
      savedCameraPoseRef.current = captured;
      setPersistedStadiumCameraPose(getCameraContextKey(), captured);
    };

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          transitionRef.current.active = false;
          const isEndzone = liveRef.current.cameraAngle === 'endzone';
          if (isEndzone && perspCamRef.current && perspControlsRef.current) {
            const cam = perspCamRef.current;
            const ctrl = perspControlsRef.current;
            const dir = cam.position.clone().sub(ctrl.target);
            const nextDist = Math.max(ctrl.minDistance, dir.length() * 0.8);
            cam.position.copy(ctrl.target).add(dir.normalize().multiplyScalar(nextDist));
            ctrl.update();
          } else if (orthoCamRef.current && orthoControlsRef.current) {
            const cam = orthoCamRef.current;
            cam.zoom = Math.min(2.8, cam.zoom * 1.24);
            cam.updateProjectionMatrix();
            orthoControlsRef.current.update();
          }
          persistLiveCameraPose(true);
          emitHudRef.current?.();
        },
        zoomOut: () => {
          transitionRef.current.active = false;
          const isEndzone = liveRef.current.cameraAngle === 'endzone';
          if (isEndzone && perspCamRef.current && perspControlsRef.current) {
            const cam = perspCamRef.current;
            const ctrl = perspControlsRef.current;
            const dir = cam.position.clone().sub(ctrl.target);
            const nextDist = Math.min(ctrl.maxDistance, dir.length() * 1.24);
            cam.position.copy(ctrl.target).add(dir.normalize().multiplyScalar(nextDist));
            ctrl.update();
          } else if (orthoCamRef.current && orthoControlsRef.current) {
            const cam = orthoCamRef.current;
            cam.zoom = Math.max(0.52, cam.zoom / 1.24);
            cam.updateProjectionMatrix();
            orthoControlsRef.current.update();
          }
          persistLiveCameraPose(true);
          emitHudRef.current?.();
        },
        resetView: () => {
          autoSpinRef.current = false;
          userModifiedCameraRef.current = false;
          savedCameraPoseRef.current = null;
          clearPersistedStadiumCameraPose(getCameraContextKey());
          const isAmateur = liveRef.current.arch.isAmateurGround;
          const frustumScale = frustumHalfRef.current / 27;
          if (liveRef.current.cameraAngle === 'endzone') {
            const p = getEndzonePerspectivePreset(isAmateur, frustumScale);
            if (perspCamRef.current && perspControlsRef.current) {
              perspCamRef.current.position.copy(p.pos);
              perspControlsRef.current.target.copy(p.target);
              perspControlsRef.current.update();
            }
          } else {
            const p = getOrthoCameraPreset(liveRef.current.cameraAngle, isAmateur, frustumScale);
            transitionRef.current = {
              active: true,
              targetPos: p.pos.clone(),
              targetLook: p.target.clone(),
              targetZoom: p.zoom,
            };
          }
          emitHudRef.current?.();
        },
        toggleAutoSpin: () => {
          transitionRef.current.active = false;
          autoSpinRef.current = !autoSpinRef.current;
          persistLiveCameraPose(true);
          emitHudRef.current?.();
        },
      }),
      []
    );

    // =========================================================================
    // STRUCTURAL-ONLY WEBGL2 SCENE SETUP (Locked across live match ticks!)
    // =========================================================================
    const structuralKey = [
      props.club.id,
      props.club.name,
      props.club.color,
      props.club.tier ?? 3,
      props.capacity,
      props.stadiumName,
      props.stadiumStyle,
      props.arch.hasCorners ? 'corners' : 'open',
      props.roofType || 'auto',
      props.roofMaterial || 'auto',
      props.floodlightType || 'auto',
      props.scoreboardType || 'auto',
      props.iconicStadium?.id || 'none',
      props.regionalStadium?.id || 'none',
      props.pitchDesignId || 'default',
      props.stadiumPolicy || 'balanced',
      props.awaySectionAllocationPct ?? 'auto',
      props.ultrasSectionAllocationPct ?? 'auto',
      props.vipHospitalityActive ? 'vip' : 'std',
      props.activeSponsorName || '',
      props.isModActive ? 'mod' : 'std',
      `trophies:${Math.min(8, Math.max(0, Math.floor(props.trophiesWon ?? 0)))}`,
      props.worldCupMode?.active
        ? `wc:${props.worldCupMode.year || 0}:${props.worldCupMode.isFinal ? 'final' : 'stage'}:${props.worldCupMode.stageLabel || ''}`
        : 'club',
    ].join('|');

    // =========================================================================
    // MOUNT-ONLY PERSISTENT WEBGL2 RENDERER, CAMERAS, CONTROLS & RENDER LOOP
    // Never destroys or recreates the WebGL context across Home <-> Away swaps!
    // =========================================================================
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isDashboardInstance =
        typeof container.closest !== 'function' || !container.closest('.fixed.inset-0');
      if (isDashboardInstance) {
        ensureStadiumPageHideHook();
      }

      const probe = probeWebGLSupport();
      if (!probe.supported) {
        liveRef.current.onWebGLUnavailable?.('unsupported');
        return;
      }
      const isSoftwareGl = probe.isSoftwareGl;

      const isMobileTouch =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
      const initW = Math.max(container.clientWidth || 640, 320);
      const initH = Math.max(container.clientHeight || 400, 240);
      const aspect = initW / initH;
      const initial = liveRef.current;

      let renderer: THREE.WebGLRenderer;
      let scene: THREE.Scene;
      let orthoCam: THREE.OrthographicCamera;
      let perspCam: THREE.PerspectiveCamera;
      let reusedParked = false;

      if (isDashboardInstance && parkedStadiumCache) {
        const parkedGl = parkedStadiumCache.renderer.getContext() as WebGL2RenderingContext | null;
        const parkedSceneValid =
          !parkedStadiumCache.rig || parkedStadiumCache.scene.children.length > 0;
        if (parkedGl && !parkedGl.isContextLost?.() && parkedSceneValid) {
          renderer = parkedStadiumCache.renderer;
          scene = parkedStadiumCache.scene;
          orthoCam = parkedStadiumCache.orthoCam;
          perspCam = parkedStadiumCache.perspCam;
          maxAnisoRef.current = parkedStadiumCache.maxAniso;
          frustumHalfRef.current = parkedStadiumCache.frustumHalf;
          rigRef.current = parkedStadiumCache.rig;
          rigStructuralKeyRef.current = parkedStadiumCache.structuralKey;
          lastLightingKeyRef.current = parkedStadiumCache.lastLightingKey || null;
          lastAwayKeyRef.current = parkedStadiumCache.lastAwayKey || null;
          lastAwayKitKeyRef.current = parkedStadiumCache.lastAwayKitKey || null;
          lastCrowdKeyRef.current = parkedStadiumCache.lastCrowdKey || null;
          reusedParked = true;
        } else {
          disposeParkedStadiumCache();
        }
      }

      if (!reusedParked) {
        buildCountRef.current += 1;
        container.setAttribute('data-webgl-builds', String(buildCountRef.current));

        try {
          renderer = new THREE.WebGLRenderer({
            antialias: !isSoftwareGl,
            powerPreference: isSoftwareGl ? 'default' : 'high-performance',
            alpha: false,
            stencil: false,
          });
        } catch (err) {
          console.warn('[StadiumWebGL3D] WebGLRenderer initialization failed:', err);
          liveRef.current.onWebGLUnavailable?.('renderer-init-failed');
          return;
        }
        const initialGl = renderer.getContext() as WebGL2RenderingContext | null;
        if (!initialGl || initialGl.isContextLost?.()) {
          console.warn('[StadiumWebGL3D] Acquired lost or null WebGL context on mount; falling back.');
          safeDisposeWebGLRenderer(renderer, { label: 'StadiumWebGL3D' });
          liveRef.current.onWebGLUnavailable?.('context-lost-on-init');
          return;
        }
        renderer.setPixelRatio(
          isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileTouch ? 1.25 : 1.5)
        );
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.shadowMap.enabled = false;
        renderer.debug.checkShaderErrors = false;

        scene = new THREE.Scene();
        maxAnisoRef.current = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

        const initFrustumHalf = frustumHalfRef.current;
        const initFrustumScale = initFrustumHalf / 27;
        orthoCam = new THREE.OrthographicCamera(
          -initFrustumHalf * aspect,
          initFrustumHalf * aspect,
          initFrustumHalf,
          -initFrustumHalf,
          -160,
          340
        );
        const orthoPreset = getOrthoCameraPreset(
          initial.cameraAngle,
          initial.arch.isAmateurGround,
          initFrustumScale
        );
        orthoCam.position.copy(orthoPreset.pos);
        orthoCam.zoom = orthoPreset.zoom;
        orthoCam.updateProjectionMatrix();

        perspCam = new THREE.PerspectiveCamera(52, aspect, 0.5, 360);
        const endPreset = getEndzonePerspectivePreset(initial.arch.isAmateurGround, initFrustumScale);
        perspCam.position.copy(endPreset.pos);

        rigRef.current = null;
        rigStructuralKeyRef.current = null;
        lastLightingKeyRef.current = null;
        lastAwayKeyRef.current = null;
        lastAwayKitKeyRef.current = null;
        lastCrowdKeyRef.current = null;

        if (isDashboardInstance) {
          parkedStadiumCache = {
            renderer,
            scene,
            rig: null,
            orthoCam,
            perspCam,
            maxAniso: maxAnisoRef.current,
            isSoftwareGl,
            frustumHalf: initFrustumHalf,
            structuralKey: '',
            lastLightingKey: '',
            lastAwayKey: '',
            lastAwayKitKey: '',
            lastCrowdKey: '',
          };
        }
      } else {
        container.setAttribute('data-webgl-builds', String(buildCountRef.current));
        const fh = frustumHalfRef.current;
        orthoCam.left = -fh * aspect;
        orthoCam.right = fh * aspect;
        orthoCam.top = fh;
        orthoCam.bottom = -fh;
        orthoCam.updateProjectionMatrix();
        perspCam.aspect = aspect;
        perspCam.updateProjectionMatrix();
      }

      container.setAttribute('data-webgl-reused', reusedParked ? 'true' : 'false');
      renderer.setSize(initW, initH, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = isMobileTouch ? 'pan-y' : 'none';
      renderer.domElement.setAttribute('data-testid', 'stadium-webgl-canvas');
      renderer.domElement.setAttribute('data-software-gl', isSoftwareGl ? 'true' : 'false');

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      rendererRef.current = renderer;
      sceneRef.current = scene;
      orthoCamRef.current = orthoCam;
      perspCamRef.current = perspCam;

      const initFrustumHalf = frustumHalfRef.current;
      const initFrustumScale = initFrustumHalf / 27;
      const orthoPreset = getOrthoCameraPreset(
        initial.cameraAngle,
        initial.arch.isAmateurGround,
        initFrustumScale
      );
      const endPreset = getEndzonePerspectivePreset(initial.arch.isAmateurGround, initFrustumScale);

      // Paired OrbitControls
      const orthoControls = new OrbitControls(orthoCam, renderer.domElement);
      orthoControls.enableDamping = !isSoftwareGl;
      orthoControls.dampingFactor = 0.08;
      orthoControls.enablePan = false;
      orthoControls.minZoom = 0.52;
      orthoControls.maxZoom = 2.8;
      orthoControls.minPolarAngle = 0.14;
      orthoControls.maxPolarAngle = Math.PI * 0.475;
      orthoControls.target.copy(orthoPreset.target);
      orthoControls.update();
      orthoControlsRef.current = orthoControls;

      const perspControls = new OrbitControls(perspCam, renderer.domElement);
      perspControls.enableDamping = !isSoftwareGl;
      perspControls.dampingFactor = 0.08;
      perspControls.enablePan = false;
      perspControls.minDistance = 12;
      perspControls.maxDistance = Math.max(68, initFrustumHalf * 2.4);
      perspControls.minPolarAngle = 0.16;
      perspControls.maxPolarAngle = Math.PI * 0.46;
      perspControls.target.copy(endPreset.target);
      perspControls.enabled = initial.cameraAngle === 'endzone';
      orthoControls.enabled = initial.cameraAngle !== 'endzone';
      perspControls.update();
      perspControlsRef.current = perspControls;

      let userInteracting = false;
      let lastHudEmitMs = 0;

      const emitHud = (force = false) => {
        const now = performance.now();
        if (!force && now - lastHudEmitMs < 80) return;
        lastHudEmitMs = now;

        const isEndzone = liveRef.current.cameraAngle === 'endzone';
        const cam = isEndzone ? perspCam : orthoCam;
        const ctrl = isEndzone ? perspControls : orthoControls;
        const liveFrustumScale = frustumHalfRef.current / 27;
        const baseOrtho = getOrthoCameraPreset(
          liveRef.current.cameraAngle,
          liveRef.current.arch.isAmateurGround,
          liveFrustumScale
        );
        const rawYaw = (Math.atan2(cam.position.x - ctrl.target.x, cam.position.z - ctrl.target.z) * 180) / Math.PI;
        const yawDeg = ((rawYaw % 360) + 360) % 360;
        const zoomVal = isEndzone
          ? Number((32 / Math.max(8, cam.position.distanceTo(ctrl.target))).toFixed(2))
          : Number((orthoCam.zoom / baseOrtho.zoom).toFixed(2));
        const modified =
          userModifiedCameraRef.current ||
          autoSpinRef.current ||
          Math.abs(zoomVal - 1) > 0.06 ||
          Math.abs(cam.position.x - baseOrtho.pos.x) > 1.5;

        container.setAttribute('data-camera-zoom', zoomVal.toFixed(2));
        container.setAttribute('data-camera-modified', String(userModifiedCameraRef.current));

        const cb = liveRef.current.onOrbitHudChange;
        if (!cb) return;

        cb({
          zoom: zoomVal,
          yawDeg,
          modified,
          isAutoSpinning: autoSpinRef.current,
          atMinZoom: isEndzone
            ? cam.position.distanceTo(ctrl.target) >= perspControls.maxDistance - 0.5
            : orthoCam.zoom <= orthoControls.minZoom + 0.02,
          atMaxZoom: isEndzone
            ? cam.position.distanceTo(ctrl.target) <= perspControls.minDistance + 0.5
            : orthoCam.zoom >= orthoControls.maxZoom - 0.02,
          isInteracting: userInteracting,
        });
      };
      emitHudRef.current = () => emitHud(true);

      // Immediately cancel any camera transition or auto-spin the instant the user drags, scrolls, or pinches!
      const handleControlStart = () => {
        userInteracting = true;
        userModifiedCameraRef.current = true;
        transitionRef.current.active = false;
        autoSpinRef.current = false;
        cancelMicroCinematic(microCinematicRef.current);
        emitHud(true);
      };
      const handleControlEnd = () => {
        userInteracting = false;
        persistLiveCameraPose(true);
        emitHud(true);
      };
      const handleControlChange = () => {
        if (userInteracting || userModifiedCameraRef.current) {
          persistLiveCameraPose(userInteracting);
        }
        emitHud(false);
      };

      orthoControls.addEventListener('start', handleControlStart);
      orthoControls.addEventListener('end', handleControlEnd);
      orthoControls.addEventListener('change', handleControlChange);
      perspControls.addEventListener('start', handleControlStart);
      perspControls.addEventListener('end', handleControlEnd);
      perspControls.addEventListener('change', handleControlChange);

      // Viewport, Tab & Modal-Coverage GPU Protection (pauses loop completely when off-screen, hidden, or covered by a modal)
      let isInViewport = true;
      let isTabVisible = typeof document === 'undefined' || !document.hidden;
      let isModalCovering = false;
      let disposed = false;
      let rafId = 0;
      let syncTimerId = 0;
      let pendingRenderRafId = 0;
      let pendingRenderTimerId = 0;
      let frameIndex = 0;
      let elapsedSec = 0;
      let lastFrameMs = performance.now();
      const matchSim = createMatch3DSimState();
      let lastActionAttr = '';
      let lastExteriorWalkersAttr = '';
      let lastStairWalkersAttr = '';

      const gl = renderer.getContext() as WebGL2RenderingContext | null;

      const cancelPendingRender = () => {
        if (pendingRenderRafId) {
          window.cancelAnimationFrame(pendingRenderRafId);
          pendingRenderRafId = 0;
        }
        if (pendingRenderTimerId) {
          window.clearTimeout(pendingRenderTimerId);
          pendingRenderTimerId = 0;
        }
      };

      // Coalesce bursty React effects, resize ticks, and async crest texture finishes into 1 WebGL draw
      const requestRender = () => {
        if (disposed || !rigRef.current || !isInViewport || !isTabVisible || isModalCovering) return;
        if (pendingRenderRafId || pendingRenderTimerId) return;
        const flush = () => {
          pendingRenderRafId = 0;
          pendingRenderTimerId = 0;
          if (disposed || !rigRef.current || !isInViewport || !isTabVisible || isModalCovering) return;
          const isEndzone = liveRef.current.cameraAngle === 'endzone';
          const activeScene = sceneRef.current ?? scene;
          safeRenderWebGL(renderer, activeScene, isEndzone ? perspCam : orthoCam, 'StadiumWebGL3D');
        };
        if (isSoftwareGl) {
          pendingRenderTimerId = window.setTimeout(flush, 0);
        } else {
          pendingRenderRafId = window.requestAnimationFrame(flush);
        }
      };

      // Resize observer for crisp aspect/frustum sync using the active stadium's frustumHalfRef
      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver((entries) => {
              if (disposed) return;
              const entry = entries[0];
              if (!entry) return;
              // Ignore transient 0x0 collapses (e.g., hidden tab/transition) so the WebGL buffer never shrinks to 1x1
              if (entry.contentRect.width < 2 || entry.contentRect.height < 2) return;
              const w = Math.max(2, Math.round(entry.contentRect.width));
              const h = Math.max(2, Math.round(entry.contentRect.height));
              const asp = w / h;
              const fh = frustumHalfRef.current;
              orthoCam.left = -fh * asp;
              orthoCam.right = fh * asp;
              orthoCam.top = fh;
              orthoCam.bottom = -fh;
              orthoCam.updateProjectionMatrix();
              perspCam.aspect = asp;
              perspCam.updateProjectionMatrix();
              try {
                if (!gl?.isContextLost?.()) {
                  renderer.setSize(w, h, false);
                }
              } catch {
                // Ignore transient resize error on lost WebGL context
              }
              requestRender();
            })
          : null;
      resizeObserver?.observe(container);

      // Software-GL GPU completion fence pacer + idle power-save pacing (full 60fps on active matchdays)
      const afterDraw = (next: () => void) => {
        if (disposed || !isInViewport || !isTabVisible || isModalCovering) return;
        if (!isSoftwareGl) {
          const cur = liveRef.current;
          const isPowerSaveIdle =
            !cur.isLive &&
            !userInteracting &&
            !transitionRef.current.active &&
            !autoSpinRef.current;
          if (isPowerSaveIdle) {
            syncTimerId = window.setTimeout(() => {
              if (!disposed && isInViewport && isTabVisible && !isModalCovering) {
                rafId = window.requestAnimationFrame(next);
              }
            }, cur.emptyBowl ? (isMobileTouch ? 48 : 38) : (isMobileTouch ? 42 : 34));
          } else {
            rafId = window.requestAnimationFrame(next);
          }
          return;
        }
        if (gl && !gl.isContextLost?.() && typeof gl.fenceSync === 'function') {
          let sync: WebGLSync | null = null;
          try {
            sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
          } catch {
            sync = null;
          }
          if (sync) {
            let polls = 0;
            const poll = () => {
              if (disposed || gl.isContextLost?.()) {
                try {
                  gl.deleteSync(sync);
                } catch {
                  // Ignore deleteSync on lost context
                }
                return;
              }
              polls += 1;
              let status: number = gl.SIGNALED;
              try {
                status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
              } catch {
                status = gl.SIGNALED;
              }
              if (status === gl.UNSIGNALED && polls < 24) {
                syncTimerId = window.setTimeout(poll, 8);
              } else {
                try {
                  gl.deleteSync(sync);
                } catch {
                  // Ignore deleteSync error
                }
                // Pace gently under software rasterizer so main-thread UI clicks stay snappy
                syncTimerId = window.setTimeout(() => {
                  if (!disposed) next();
                }, 65);
              }
            };
            syncTimerId = window.setTimeout(poll, 5);
            return;
          }
        }
        syncTimerId = window.setTimeout(next, 50);
      };

      const scheduleLoop = () => {
        if (disposed || !isInViewport || !isTabVisible || isModalCovering) return;
        if (rafId || syncTimerId) return;
        lastFrameMs = performance.now();
        if (isSoftwareGl) {
          syncTimerId = window.setTimeout(tick, 16);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      const stopLoop = () => {
        cancelPendingRender();
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (syncTimerId) {
          window.clearTimeout(syncTimerId);
          syncTimerId = 0;
        }
      };

      let contextLostTimerId = 0;
      let consecutiveRenderFailures = 0;

      const clearContextLostTimer = () => {
        if (contextLostTimerId) {
          window.clearTimeout(contextLostTimerId);
          contextLostTimerId = 0;
        }
      };

      const recoverOrFallbackFromContextLoss = (reason: string) => {
        if (disposed) return;
        stopLoop();
        clearContextLostTimer();
        if (contextRecoveryAttemptsRef.current < 1) {
          contextRecoveryAttemptsRef.current += 1;
          setContextRestoreSeq((n) => n + 1);
        } else {
          liveRef.current.onWebGLUnavailable?.(reason);
        }
      };

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        stopLoop();
        clearContextLostTimer();
        // Give browser up to 1.4s to fire webglcontextrestored naturally; if evicted permanently
        // (e.g., Chrome/Safari WebGL context cap), auto-remount once or fall back to 2D SVG stadium.
        contextLostTimerId = window.setTimeout(() => {
          contextLostTimerId = 0;
          if (!disposed && (!gl || gl.isContextLost?.())) {
            recoverOrFallbackFromContextLoss('context-lost-timeout');
          }
        }, 1400);
      };
      const handleContextRestored = () => {
        clearContextLostTimer();
        if (!disposed) {
          setContextRestoreSeq((n) => n + 1);
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

      const intersectionObserver =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                const visible = entries[0]?.isIntersecting ?? true;
                if (visible === isInViewport) return;
                isInViewport = visible;
                if (isInViewport && isTabVisible && !isModalCovering) {
                  if (gl?.isContextLost?.()) {
                    recoverOrFallbackFromContextLoss('context-lost-on-viewport-resume');
                  } else {
                    scheduleLoop();
                  }
                } else {
                  stopLoop();
                }
              },
              { threshold: 0.04 }
            )
          : null;
      intersectionObserver?.observe(container);

      const handleVisibilityChange = () => {
        isTabVisible = !document.hidden;
        if (isTabVisible && isInViewport && !isModalCovering) {
          if (gl?.isContextLost?.()) {
            recoverOrFallbackFromContextLoss('context-lost-on-tab-resume');
          } else {
            scheduleLoop();
          }
        } else {
          stopLoop();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      const upAxis = new THREE.Vector3(0, 1, 0);
      const spinOffset = new THREE.Vector3();
      let lastGoalSideAttr = 'none';
      let prevTickGoalActive = false;

      const tick = () => {
        rafId = 0;
        syncTimerId = 0;
        cancelPendingRender();
        if (disposed || !isInViewport || !isTabVisible || isModalCovering) return;

        const rig = rigRef.current;
        if (!rig) {
          afterDraw(tick);
          return;
        }

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
        lastFrameMs = now;
        elapsedSec += dt;
        frameIndex++;

        const cur = liveRef.current;
        const isEndzone = cur.cameraAngle === 'endzone';
        orthoControls.enabled = !isEndzone;
        perspControls.enabled = isEndzone;

        // Smooth camera preset transition (cancelled instantly on user input)
        if (!isEndzone && transitionRef.current.active) {
          const tr = transitionRef.current;
          const lerpAlpha = 1 - Math.exp(-dt * 7.5);
          orthoCam.position.lerp(tr.targetPos, lerpAlpha);
          orthoControls.target.lerp(tr.targetLook, lerpAlpha);
          orthoCam.zoom = THREE.MathUtils.lerp(orthoCam.zoom, tr.targetZoom, lerpAlpha);
          orthoCam.updateProjectionMatrix();
          if (
            orthoCam.position.distanceTo(tr.targetPos) < 0.08 &&
            Math.abs(orthoCam.zoom - tr.targetZoom) < 0.008
          ) {
            tr.active = false;
          }
        }

        // Smooth 360° orbit auto-spin when toggled
        if (autoSpinRef.current) {
          const cam = isEndzone ? perspCam : orthoCam;
          const ctrl = isEndzone ? perspControls : orthoControls;
          spinOffset.copy(cam.position).sub(ctrl.target).applyAxisAngle(upAxis, dt * 0.42);
          cam.position.copy(ctrl.target).add(spinOffset);
          emitHud(false);
        } else if (
          !isEndzone &&
          !transitionRef.current.active &&
          !userInteracting &&
          microCinematicRef.current.kind !== 'none'
        ) {
          // Skippable micro-cinematic zoom/pan pulse on goals or stadium expansions
          const cine = stepMicroCinematic(microCinematicRef.current, dt);
          orthoCam.zoom = THREE.MathUtils.clamp(
            cine.zoom,
            orthoControls.minZoom,
            orthoControls.maxZoom
          );
          orthoCam.updateProjectionMatrix();
          orthoControls.target.set(cine.targetX, cine.targetY, cine.targetZ);
          if (cine.yawDeltaRad !== 0) {
            spinOffset
              .copy(orthoCam.position)
              .sub(orthoControls.target)
              .applyAxisAngle(upAxis, cine.yawDeltaRad);
            orthoCam.position.copy(orthoControls.target).add(spinOffset);
          }
        }

        if (isEndzone) {
          perspControls.update();
        } else {
          orthoControls.update();
        }

        // Match phase & continuous 11v11 live football simulation
        const matchPhase: MatchPhase =
          cur.forcedMatchPhase ??
          getMatchPhaseForOutcome(cur.currentOutcome, Math.floor(cur.subTick / 3), cur.isLive);

        // Advance pitch simulation FIRST so goalSide, celebrationSide, and ball coordinates are current-frame accurate
        const isMatchPitchActive = !cur.emptyBowl && cur.isMatchdayActive;
        if (isMatchPitchActive) {
          stepMatch3DSimulation(matchSim, {
            dt,
            elapsedSec,
            pitchHalfX: rig.dims.pitchHalfX,
            pitchHalfZ: rig.dims.pitchHalfZ,
            tacticLabel: cur.tacticLabel,
            tacticalTempo: cur.tacticalTempo,
            tacticalPressing: cur.tacticalPressing,
            matchPhase,
            subTick: cur.subTick,
            isLive: cur.isLive,
            outcome: cur.currentOutcome,
            homeGoals: cur.currentOutcome?.userGoals ?? cur.userGoals,
            awayGoals: cur.currentOutcome?.oppGoals ?? cur.oppGoals,
            shootout: cur.shootoutState,
            isOvalTrackBowl: rig.dims.isOvalTrackBowl,
            homeStrength: cur.homeStrength,
            awayStrength: cur.awayStrength,
            homeRank: cur.homeRank,
            awayRank: cur.awayRank,
            leagueTeamCount: cur.leagueTeamCount,
            userSideOnPitch: cur.userSideOnPitch,
            forcedGoalSide: cur.forcedGoalSide ?? null,
          });

          if (matchSim.actionKind !== lastActionAttr) {
            lastActionAttr = matchSim.actionKind;
            container.setAttribute('data-match-action', lastActionAttr);
          }
        }

        const isGoal =
          matchPhase === 'goal' ||
          matchSim.celebrationTimer > 0 ||
          (matchSim.ball.inFlight && matchSim.ball.isGoalShot);
        const goalSide = resolveLive3DGoalSide({
          isGoal,
          celebrationTimer: matchSim.celebrationTimer,
          celebrationSide: matchSim.celebrationSide,
          ballInFlight: matchSim.ball.inFlight,
          ballIsGoalShot: matchSim.ball.isGoalShot,
          possessionSide: matchSim.possessionSide,
          forcedGoalSide: cur.forcedGoalSide,
          shootoutActive: cur.shootoutState?.active,
          shootoutScored: cur.shootoutState?.scored,
          shootoutTaker: cur.shootoutState?.taker,
          outcomeUserGoals: cur.currentOutcome?.userGoals ?? cur.userGoals,
          outcomeOppGoals: cur.currentOutcome?.oppGoals ?? cur.oppGoals,
          subTick: cur.subTick,
        });
        const goalSideAttr = goalSide ?? 'none';
        if (goalSideAttr !== lastGoalSideAttr) {
          lastGoalSideAttr = goalSideAttr;
          container.setAttribute('data-goal-side', goalSideAttr);
        }

        // Trigger subtle, skippable goal celebration micro-cinematic push on fresh live goals
        if (
          isGoal &&
          !prevTickGoalActive &&
          cur.isLive &&
          !cur.emptyBowl &&
          !isEndzone &&
          !userInteracting &&
          !transitionRef.current.active &&
          !autoSpinRef.current &&
          microCinematicRef.current.kind === 'none'
        ) {
          const scoringGoalX =
            goalSide === 'away' ? -rig.dims.pitchHalfX : rig.dims.pitchHalfX;
          triggerGoalCinematic(microCinematicRef.current, {
            baseZoom: orthoCam.zoom,
            baseTargetX: orthoControls.target.x,
            baseTargetY: orthoControls.target.y,
            baseTargetZ: orthoControls.target.z,
            scoringGoalX,
          });
        }
        prevTickGoalActive = isGoal;

        // Keep expansion construction crane visible during preview OR short post-expansion celebration window
        const expansionActiveNow =
          Boolean(cur.isExpansionShowcase) || now < recentExpansionUntilRef.current;
        rig.setExpansionActive(expansionActiveNow);

        // 1. Smooth GPU-Instanced Crowd Wave Animation (full fluid refresh on all active matchdays)
        const shouldStepCrowd =
          !cur.emptyBowl || isGoal || cur.isLive || frameIndex <= 2;
        if (shouldStepCrowd) {
          rig.animateCrowdFrame(
            elapsedSec,
            cur.isLive,
            isGoal,
            cur.stadiumPolicy === 'ultras' &&
              cur.activeRareStadiumEvent?.type !== 'ultra_strike' &&
              cur.activeRareStadiumEvent?.type !== 'stadium_ban',
            goalSide,
            {
              x: matchSim.ball.x,
              z: matchSim.ball.z,
              active: isMatchPitchActive,
            },
            cur.fanCultureInvestment
          );
        }

        // 2. Living 3D Stadium Atmosphere (Flags, Pyro, Confetti, Flashes, LEDs, Tier 1 Spidercam & Jib Cranes)
        rig.animateAtmosphereFrame(elapsedSec, dt, {
          emptyBowl: cur.emptyBowl,
          isMatchdayActive: cur.isMatchdayActive,
          isDaytime: cur.isDaytime,
          isLive: cur.isLive,
          isGoal,
          goalSide,
          occPct: cur.occPct,
          stadiumPolicy: cur.stadiumPolicy,
          fanCultureInvestment: cur.fanCultureInvestment,
          allowPyro: cur.allowPyro,
          isDerby: cur.isDerby,
          ballX: matchSim.ball.x,
          ballZ: matchSim.ball.z,
          rareStadiumEvent: cur.activeRareStadiumEvent,
          weather: cur.matchdayWeather,
        });
        const exteriorWalkersAttr = String(rig.getActiveExteriorWalkerCount());
        if (exteriorWalkersAttr !== lastExteriorWalkersAttr) {
          lastExteriorWalkersAttr = exteriorWalkersAttr;
          container.setAttribute('data-exterior-walkers', exteriorWalkersAttr);
        }
        const stairWalkersAttr = String(rig.getActiveStairWalkerCount());
        if (stairWalkersAttr !== lastStairWalkersAttr) {
          lastStairWalkersAttr = stairWalkersAttr;
          container.setAttribute('data-stair-walkers', stairWalkersAttr);
        }

        // Dynamic pitch wear (dirty-checked in builder: tier + season progress + rain/snow)
        rig.updatePitchWear(
          cur.seasonProgress ?? 0.35,
          cur.matchdayWeather === 'rain',
          cur.matchdayWeather === 'snow'
        );

        // Tier 1 marquee derby / World Cup / testimonial aerial camera blimp orbit
        const showBlimp = shouldShowAerialBlimp({
          tier: cur.club.tier,
          isDerby: cur.isDerby,
          isWorldCup: cur.worldCupMode?.active,
          isLegendTestimonial: cur.isLegendTestimonial,
          isLive: cur.isLive,
        });
        rig.blimpGroup.visible = showBlimp;
        if (showBlimp) {
          const orbitRx = Math.max(22, rig.dims.pitchHalfX * 1.15);
          const orbitRz = Math.max(16, rig.dims.pitchHalfZ * 1.32);
          const ang = elapsedSec * 0.14;
          const bx = Math.cos(ang) * orbitRx;
          const bz = Math.sin(ang) * orbitRz;
          rig.blimpGroup.position.set(
            bx,
            rig.dims.standHeight + 13.5 + Math.sin(elapsedSec * 0.55) * 0.45,
            bz
          );
          rig.blimpGroup.rotation.y = Math.atan2(-Math.sin(ang) * orbitRx, Math.cos(ang) * orbitRz) - Math.PI * 0.5;
        }

        // 3. Pitch Actors: Empty-Bowl Lawn Mower OR Dynamic Autonomous 11v11 3D Football Match + Referee + Touchline Officials
        applyRigPitchActors(rig, isGoal);

        const activeScene = sceneRef.current ?? scene;
        const renderedOk = safeRenderWebGL(
          renderer,
          activeScene,
          isEndzone ? perspCam : orthoCam,
          'StadiumWebGL3D'
        );
        if (renderedOk) {
          consecutiveRenderFailures = 0;
          if (contextRecoveryAttemptsRef.current > 0 && frameIndex >= 6) {
            contextRecoveryAttemptsRef.current = 0;
          }
        } else {
          consecutiveRenderFailures += 1;
          if (consecutiveRenderFailures >= 3) {
            recoverOrFallbackFromContextLoss('consecutive-render-failures');
            return;
          }
        }
        afterDraw(tick);
      };

      const applyRigPitchActors = (targetRig: StadiumWebGLSceneRig, isGoalNow = false) => {
        const cur = liveRef.current;
        const isMatchPitchActive = !cur.emptyBowl && cur.isMatchdayActive;
        const activeCam = cur.cameraAngle === 'endzone' ? perspCam : orthoCam;
        activeCam.getWorldDirection(_camDirVec);
        const camDirX = _camDirVec.x;
        const camDirY = _camDirVec.y;
        const camDirZ = _camDirVec.z;
        const camYawRad = Math.atan2(-camDirX, -camDirZ);
        const horizLen = Math.hypot(camDirX, camDirZ) || 1;
        // Gently tilt the upright pixel sprite toward elevated broadcast cameras so athletes stay tall & sharp
        const rawPitch = Math.atan2(camDirY, horizLen); // negative when looking downward
        const camTiltXRad = Math.max(-0.52, Math.min(-0.08, rawPitch * 0.62));
        const PIXEL_BASE_Y = 0.03 + 1.44 * 0.48;

        // Billboard & gently animate stewards, camera crew, photographers, presenters, ball kids & dugout figures (hidden in emptyBowl)
        targetRig.syncCrewPixelSprites(
          camYawRad,
          camTiltXRad,
          camDirX,
          camDirZ,
          elapsedSec,
          cur.isLive,
          isGoalNow,
          cur.emptyBowl
        );

        if (!isMatchPitchActive) {
          targetRig.playersGroup.visible = false;
          targetRig.mowerGroup.visible = cur.emptyBowl;
          if (cur.emptyBowl) {
            const laneProgress = (elapsedSec * 0.22) % 2;
            const forward = laneProgress < 1;
            const frac = forward ? laneProgress : 2 - laneProgress;
            const mx = -targetRig.dims.pitchHalfX * 0.78 + frac * targetRig.dims.pitchHalfX * 1.56;
            const mz = Math.sin(elapsedSec * 0.14) * targetRig.dims.pitchHalfZ * 0.6;
            targetRig.mowerGroup.position.set(mx, 0.04, mz);
            targetRig.mowerGroup.rotation.y = forward ? 0 : Math.PI;
          }
          return;
        }

        // Ensure matchSim is seeded before first synchronous paint on initial mount or venue swap
        if (matchSim.home[0].x === 0 && matchSim.away[0].x === 0) {
          const seedPhase: MatchPhase =
            cur.forcedMatchPhase ??
            getMatchPhaseForOutcome(cur.currentOutcome, Math.floor(cur.subTick / 3), cur.isLive);
          stepMatch3DSimulation(matchSim, {
            dt: 0.016,
            elapsedSec,
            pitchHalfX: targetRig.dims.pitchHalfX,
            pitchHalfZ: targetRig.dims.pitchHalfZ,
            tacticLabel: cur.tacticLabel,
            tacticalTempo: cur.tacticalTempo,
            tacticalPressing: cur.tacticalPressing,
            matchPhase: seedPhase,
            subTick: cur.subTick,
            isLive: cur.isLive,
            outcome: cur.currentOutcome,
            homeGoals: cur.currentOutcome?.userGoals ?? cur.userGoals,
            awayGoals: cur.currentOutcome?.oppGoals ?? cur.oppGoals,
            shootout: cur.shootoutState,
            isOvalTrackBowl: targetRig.dims.isOvalTrackBowl,
            homeStrength: cur.homeStrength,
            awayStrength: cur.awayStrength,
            homeRank: cur.homeRank,
            awayRank: cur.awayRank,
            leagueTeamCount: cur.leagueTeamCount,
            userSideOnPitch: cur.userSideOnPitch,
            forcedGoalSide: cur.forcedGoalSide ?? null,
          });
        }

        targetRig.mowerGroup.visible = false;
        targetRig.playersGroup.visible = true;

          const applyPlayerPose = (
            handle: (typeof targetRig.homePlayers)[number],
            kin: Player3DRuntimeKinematics
          ) => {
            const pose = computeArticulatedLegGait(
              kin.stridePhase,
              kin.speed,
              kin.kickTimer,
              kin.diveBlend,
              _gaitPose
            );
            handle.group.position.set(kin.x, 0, kin.z);
            handle.bodyPivot.position.y = kin.y + pose.runBob;
            handle.bodyPivot.rotation.y = kin.facing;

            // Dynamic forward sprint lean + horizontal goalkeeper dive roll + athletic torso twist
            handle.bodyPivot.rotation.x = pose.sprintLean;
            handle.bodyPivot.rotation.z = kin.diveSign * kin.diveBlend * 1.18;
            handle.torso.rotation.y = pose.torsoTwistY;

            // Two-segment articulated leg stride (kept synced on hidden rig for compatibility)
            handle.leftLegPivot.rotation.x = pose.leftHipX;
            handle.leftKneePivot.rotation.x = pose.leftKneeX;
            handle.rightLegPivot.rotation.x = pose.rightHipX;
            handle.rightKneePivot.rotation.x = pose.rightKneeX;

            if (kin.diveBlend > 0.25) {
              handle.leftArmPivot.rotation.x = -Math.PI * 0.85 * kin.diveBlend;
              handle.rightArmPivot.rotation.x = -Math.PI * 0.85 * kin.diveBlend;
              handle.leftArmPivot.rotation.z = 0.28;
              handle.rightArmPivot.rotation.z = -0.28;
            } else if (kin.armsUp > 0.15) {
              const wave = Math.sin(elapsedSec * 12 + kin.stridePhase) * 0.18;
              handle.leftArmPivot.rotation.x = -Math.PI * 0.82 * kin.armsUp;
              handle.rightArmPivot.rotation.x = -Math.PI * 0.82 * kin.armsUp;
              handle.leftArmPivot.rotation.z = (0.34 + wave) * kin.armsUp;
              handle.rightArmPivot.rotation.z = -(0.34 + wave) * kin.armsUp;
            } else {
              handle.leftArmPivot.rotation.x = pose.leftArmX;
              handle.rightArmPivot.rotation.x = pose.rightArmX;
              handle.leftArmPivot.rotation.z = 0.08;
              handle.rightArmPivot.rotation.z = -0.08;
            }

            if (handle.pixelSpriteMesh) {
              const px = selectPixelSpriteState({
                facingRad: kin.facing,
                camDirX,
                camDirZ,
                speed: kin.speed,
                stridePhase: kin.stridePhase,
                kickTimer: kin.kickTimer,
                diveBlend: kin.diveBlend,
                armsUp: kin.armsUp,
              });
              const hopBob = px.pose === 'celebrate' ? Math.abs(Math.sin(elapsedSec * 10 + kin.stridePhase)) * 0.14 : pose.runBob;
              handle.pixelSpriteMesh.position.y = PIXEL_BASE_Y + kin.y + hopBob;
              targetRig.syncPixelPlayerSprite(
                handle,
                px.view,
                px.pose,
                px.flipX,
                camYawRad,
                camTiltXRad
              );
            }
          };

          for (let i = 0; i < 11; i++) {
            applyPlayerPose(targetRig.homePlayers[i], matchSim.home[i]);
            applyPlayerPose(targetRig.awayPlayers[i], matchSim.away[i]);
          }

          // Dramatic knee-slide celebration pose for the goal scorer when that style triggers
          if (matchSim.celebrationTimer > 0 && matchSim.celebrationStyle === 'knee_slide') {
            const scorerHandle =
              matchSim.celebrationSide === 'home'
                ? targetRig.homePlayers[matchSim.scorerIndex]
                : targetRig.awayPlayers[matchSim.scorerIndex];
            if (scorerHandle) {
              scorerHandle.bodyPivot.position.y -= 0.24;
              scorerHandle.bodyPivot.rotation.x = -0.26;
              scorerHandle.leftLegPivot.rotation.x = 0.25;
              scorerHandle.rightLegPivot.rotation.x = 0.25;
              scorerHandle.leftKneePivot.rotation.x = 1.65;
              scorerHandle.rightKneePivot.rotation.x = 1.65;
              scorerHandle.leftArmPivot.rotation.set(-0.6, 0, 1.05);
              scorerHandle.rightArmPivot.rotation.set(-0.6, 0, -1.05);
              if (scorerHandle.pixelSpriteMesh) {
                scorerHandle.pixelSpriteMesh.position.y = Math.max(
                  PIXEL_BASE_Y - 0.18,
                  scorerHandle.pixelSpriteMesh.position.y - 0.16
                );
              }
            }
          }

          applyPlayerPose(targetRig.referee, matchSim.referee);

          // Referee yellow / red card flash on tactical fouls
          const showingCard = matchSim.cardFlashTimer > 0 && Boolean(matchSim.cardFlashType);
          targetRig.refereeCardMesh.visible = !targetRig.referee.pixelSpriteMesh && showingCard;
          if (showingCard) {
            targetRig.refereeCardMat.color.setHex(
              matchSim.cardFlashType === 'red' ? 0xef4444 : 0xfacc15
            );
            targetRig.referee.rightArmPivot.rotation.set(-2.72, 0, -0.14);
            if (targetRig.referee.pixelSpriteMesh) {
              targetRig.syncPixelPlayerSprite(
                targetRig.referee,
                'front',
                'idle',
                false,
                camYawRad,
                camTiltXRad,
                matchSim.cardFlashType === 'red' ? 'red' : 'yellow',
                true
              );
            }
          }

          // Pitchside VAR monitor subtle live status glow (Tier 1-2 only)
          if (targetRig.varScreenMat) {
            if (matchSim.varReviewTimer > 0) {
              const pulse = Math.sin(elapsedSec * 9.0) > 0;
              targetRig.varScreenMat.color.setHex(pulse ? 0x38bdf8 : 0xf59e0b);
            } else {
              targetRig.varScreenMat.color.setHex(0x1e293b);
            }
          }

          // Touchline Actors: 2 Linesmen (with checkered flags), 2 Head Coaches, Fourth Official (LED board) & 4 Warmup Subs
          for (let li = 0; li < 2; li++) {
            const lmHandle = targetRig.linesmen[li];
            const lmKin = matchSim.linesmen[li];
            const lmPose = computeArticulatedLegGait(lmKin.stridePhase, lmKin.speed, 0, 0, _gaitPose);
            const lmRun = Math.min(1, lmKin.speed / 4.2);
            lmHandle.group.position.set(lmKin.x, 0, lmKin.z);
            lmHandle.bodyPivot.position.y = lmPose.runBob * 0.85;
            lmHandle.bodyPivot.rotation.set(lmPose.sprintLean * 0.72, lmKin.facing, 0);
            lmHandle.leftLegPivot.rotation.set(lmPose.leftHipX, 0, 0);
            lmHandle.leftKneePivot.rotation.set(lmPose.leftKneeX, 0, 0);
            lmHandle.rightLegPivot.rotation.set(lmPose.rightHipX, 0, 0);
            lmHandle.rightKneePivot.rotation.set(lmPose.rightKneeX, 0, 0);
            lmHandle.leftArmPivot.rotation.set(lmPose.leftArmX * 0.85, 0, 0.08);
            const flagElevation = lmKin.flagAngle * lmKin.flagRaise;
            lmHandle.rightArmPivot.rotation.set(
              -0.28 - flagElevation,
              0,
              -0.08 - lmKin.flagRaise * 0.12
            );
            lmHandle.flagCloth.rotation.z =
              Math.sin(elapsedSec * 9.5 + li * 1.9) * (0.06 + lmRun * 0.10 + lmKin.flagRaise * 0.14);
            if (lmHandle.pixelSpriteMesh) {
              const px = selectPixelSpriteState({
                facingRad: lmKin.facing,
                camDirX,
                camDirZ,
                speed: lmKin.speed,
                stridePhase: lmKin.stridePhase,
                kickTimer: 0,
                diveBlend: 0,
                armsUp: 0,
                role: 'linesman',
              });
              lmHandle.pixelSpriteMesh.position.y = PIXEL_BASE_Y + lmPose.runBob * 0.85;
              targetRig.syncPixelPlayerSprite(
                lmHandle,
                px.view,
                px.pose,
                px.flipX,
                camYawRad,
                camTiltXRad,
                null,
                lmKin.flagRaise > 0.35
              );
            }
          }

          for (let ci = 0; ci < 2; ci++) {
            const cHandle = targetRig.coaches[ci];
            const cKin = matchSim.coaches[ci];
            const cPose = computeArticulatedLegGait(cKin.stridePhase, cKin.speed * 1.25, 0, 0, _gaitPose);
            cHandle.group.position.set(cKin.x, 0, cKin.z);
            cHandle.bodyPivot.rotation.y = cKin.facing;
            cHandle.leftLegPivot.rotation.set(cPose.leftHipX * 0.72, 0, 0);
            cHandle.leftKneePivot.rotation.set(cPose.leftKneeX * 0.68, 0, 0);
            cHandle.rightLegPivot.rotation.set(cPose.rightHipX * 0.72, 0, 0);
            cHandle.rightKneePivot.rotation.set(cPose.rightKneeX * 0.68, 0, 0);

            let coachBob = cPose.runBob * 0.5;
            let coachArmsUp = 0;
            if (cKin.mood === 'celebrating' || cKin.armsUp > 0.2) {
              const hop = Math.abs(Math.sin(elapsedSec * 10 + ci)) * 0.14 * Math.max(cKin.armsUp, 0.5);
              coachBob = hop;
              coachArmsUp = 1;
              cHandle.bodyPivot.position.y = hop;
              cHandle.bodyPivot.rotation.x = -0.06;
              cHandle.bodyPivot.rotation.z = 0;
              cHandle.leftArmPivot.rotation.set(-Math.PI * 0.84, 0, 0.32);
              cHandle.rightArmPivot.rotation.set(-Math.PI * 0.88, 0, -0.32);
            } else if (cKin.mood === 'frustrated') {
              const shake = Math.sin(elapsedSec * 12) * 0.12;
              coachBob = Math.abs(Math.sin(elapsedSec * 6 + ci)) * 0.035;
              coachArmsUp = 0.45;
              cHandle.bodyPivot.position.y = 0;
              cHandle.bodyPivot.rotation.set(0.14, cKin.facing + shake, 0);
              cHandle.leftArmPivot.rotation.set(-1.35, 0, 0.42);
              cHandle.rightArmPivot.rotation.set(-1.45, 0, -0.42);
            } else {
              cHandle.bodyPivot.position.y = cPose.runBob * 0.5;
              cHandle.bodyPivot.rotation.set(0.06 + cKin.gestureIntensity * 0.07, cKin.facing, 0);
              cHandle.leftArmPivot.rotation.set(-0.68, 0, 0.14);
              const pointLift =
                0.38 + Math.abs(Math.sin(cKin.gesturePhase)) * cKin.gestureIntensity * 1.15;
              const pointSweep =
                Math.sin(cKin.gesturePhase * 0.7) * cKin.gestureIntensity * 0.28;
              cHandle.rightArmPivot.rotation.set(-pointLift, 0, -0.12 - pointSweep);
            }
            if (cHandle.pixelSpriteMesh) {
              const px = selectPixelSpriteState({
                facingRad: cKin.facing,
                camDirX,
                camDirZ,
                speed: cKin.speed,
                stridePhase: cKin.stridePhase,
                kickTimer: 0,
                diveBlend: 0,
                armsUp: coachArmsUp,
                role: 'coach',
              });
              cHandle.pixelSpriteMesh.position.y = PIXEL_BASE_Y + coachBob;
              targetRig.syncPixelPlayerSprite(
                cHandle,
                px.view,
                px.pose,
                px.flipX,
                camYawRad,
                camTiltXRad
              );
            }
          }

          {
            const foHandle = targetRig.fourthOfficial;
            const foKin = matchSim.fourthOfficial;
            const raise = foKin.boardRaised;
            foHandle.group.position.set(foKin.x, 0, foKin.z);
            foHandle.bodyPivot.position.y = 0;
            foHandle.bodyPivot.rotation.set(0, foKin.facing, 0);
            foHandle.leftLegPivot.rotation.set(0, 0, 0);
            foHandle.leftKneePivot.rotation.set(0, 0, 0);
            foHandle.rightLegPivot.rotation.set(0, 0, 0);
            foHandle.rightKneePivot.rotation.set(0, 0, 0);
            foHandle.leftArmPivot.rotation.set(-0.55 - raise * 2.02, 0, 0.16);
            foHandle.rightArmPivot.rotation.set(-0.55 - raise * 2.02, 0, -0.16);
            foHandle.boardGroup.position.set(0, 0.68 + raise * 0.64, 0.23 - raise * 0.05);
            if (foHandle.pixelSpriteMesh) {
              foHandle.pixelSpriteMesh.position.y = PIXEL_BASE_Y;
              targetRig.syncPixelPlayerSprite(
                foHandle,
                'front',
                'idle',
                false,
                camYawRad,
                camTiltXRad,
                null,
                raise > 0.35
              );
            }
          }

          for (let wi = 0; wi < targetRig.warmupSubs.length; wi++) {
            const wHandle = targetRig.warmupSubs[wi];
            const wKin = matchSim.warmupSubs[wi];
            if (!wKin) continue;
            wHandle.group.position.set(wKin.x, 0, wKin.z);
            wHandle.bodyPivot.rotation.y = wKin.facing;

            let subBob = 0;
            let subSpeed = wKin.speed;
            if (wKin.drill === 'high_knees') {
              const s = Math.sin(wKin.drillPhase);
              const lLift = Math.max(0, s);
              const rLift = Math.max(0, -s);
              subBob = Math.abs(s) * 0.085;
              subSpeed = 3.2;
              wHandle.bodyPivot.position.y = subBob;
              wHandle.bodyPivot.rotation.x = 0.08;
              wHandle.bodyPivot.rotation.z = 0;
              wHandle.leftLegPivot.rotation.set(-lLift * 1.18, 0, 0);
              wHandle.leftKneePivot.rotation.set(lLift * 1.48, 0, 0);
              wHandle.rightLegPivot.rotation.set(-rLift * 1.18, 0, 0);
              wHandle.rightKneePivot.rotation.set(rLift * 1.48, 0, 0);
              wHandle.leftArmPivot.rotation.set(-0.55 - rLift * 0.75, 0, 0.14);
              wHandle.rightArmPivot.rotation.set(-0.55 - lLift * 0.75, 0, -0.14);
            } else if (wKin.drill === 'shuffle') {
              const s = Math.sin(wKin.drillPhase);
              subBob = Math.abs(s) * 0.04;
              subSpeed = 2.4;
              wHandle.bodyPivot.position.y = -0.04 + subBob;
              wHandle.bodyPivot.rotation.x = 0.20;
              wHandle.bodyPivot.rotation.z = s * 0.08;
              wHandle.leftLegPivot.rotation.set(-0.18, 0, 0.12 + Math.max(0, s) * 0.30);
              wHandle.leftKneePivot.rotation.set(0.36, 0, 0);
              wHandle.rightLegPivot.rotation.set(-0.18, 0, -0.12 - Math.max(0, -s) * 0.30);
              wHandle.rightKneePivot.rotation.set(0.36, 0, 0);
              wHandle.leftArmPivot.rotation.set(-0.45, 0, 0.38);
              wHandle.rightArmPivot.rotation.set(-0.45, 0, -0.38);
            } else if (wKin.drill === 'stretch') {
              const pulse = 0.5 + 0.5 * Math.sin(wKin.drillPhase);
              subBob = -0.045 - pulse * 0.055;
              subSpeed = 0;
              wHandle.bodyPivot.position.y = -0.05 - pulse * 0.065;
              wHandle.bodyPivot.rotation.x = 0.22 + pulse * 0.22;
              wHandle.bodyPivot.rotation.z = 0;
              wHandle.leftLegPivot.rotation.set(-0.52 - pulse * 0.24, 0, 0);
              wHandle.leftKneePivot.rotation.set(0.62 + pulse * 0.24, 0, 0);
              wHandle.rightLegPivot.rotation.set(0.42 + pulse * 0.22, 0, 0);
              wHandle.rightKneePivot.rotation.set(0.32 + pulse * 0.16, 0, 0);
              wHandle.leftArmPivot.rotation.set(-0.35 - pulse * 0.35, 0, 0.16);
              wHandle.rightArmPivot.rotation.set(-0.35 - pulse * 0.35, 0, -0.16);
            } else {
              const wPose = computeArticulatedLegGait(wKin.stridePhase, Math.max(2.4, wKin.speed), 0, 0, _gaitPose);
              subBob = wPose.runBob * 0.88;
              subSpeed = Math.max(2.4, wKin.speed);
              wHandle.bodyPivot.position.y = subBob;
              wHandle.bodyPivot.rotation.x = wPose.sprintLean * 0.82;
              wHandle.bodyPivot.rotation.z = 0;
              wHandle.leftLegPivot.rotation.set(wPose.leftHipX, 0, 0);
              wHandle.leftKneePivot.rotation.set(wPose.leftKneeX, 0, 0);
              wHandle.rightLegPivot.rotation.set(wPose.rightHipX, 0, 0);
              wHandle.rightKneePivot.rotation.set(wPose.rightKneeX, 0, 0);
              wHandle.leftArmPivot.rotation.set(wPose.leftArmX, 0, 0.10);
              wHandle.rightArmPivot.rotation.set(wPose.rightArmX, 0, -0.10);
            }
            if (wHandle.pixelSpriteMesh) {
              const px = selectPixelSpriteState({
                facingRad: wKin.facing,
                camDirX,
                camDirZ,
                speed: subSpeed,
                stridePhase: wKin.drill === 'high_knees' || wKin.drill === 'shuffle' ? wKin.drillPhase : wKin.stridePhase,
                kickTimer: 0,
                diveBlend: 0,
                armsUp: 0,
                role: 'sub',
              });
              wHandle.pixelSpriteMesh.position.y = PIXEL_BASE_Y + subBob;
              targetRig.syncPixelPlayerSprite(
                wHandle,
                px.view,
                px.pose,
                px.flipX,
                camYawRad,
                camTiltXRad
              );
            }
          }

          // 3D Ball flight, realistic height arc, spin & altitude-reactive turf shadow
          const b = matchSim.ball;
          targetRig.ballGroup.position.set(b.x, 0, b.z);
          targetRig.ballMesh.position.y = b.y;
          targetRig.ballMesh.rotation.x = b.spinX;
          targetRig.ballMesh.rotation.z = b.spinZ;
          const shadowScale = Math.max(0.42, 1 - (b.y - 0.22) * 0.18);
          targetRig.ballShadow.scale.set(shadowScale, shadowScale, 1);

          // Curved flight trail arc during shots, lofted crosses & long switches
          const showTrail = b.inFlight && (b.isShot || b.flightPeakY > 0.95);
          if (showTrail) {
            targetRig.shotArcLine.visible = true;
            const posAttr = targetRig.shotArcLine.geometry.attributes.position as THREE.BufferAttribute;
            const nPts = Math.min(posAttr.count, b.trailCount);
            for (let s = 0; s < nPts; s++) {
              posAttr.setXYZ(s, b.trailX[s], b.trailY[s], b.trailZ[s]);
            }
            posAttr.needsUpdate = true;
            targetRig.shotArcLine.geometry.setDrawRange(0, nPts);
            const lineMat = targetRig.shotArcLine.material as THREE.LineBasicMaterial;
            lineMat.color.set(b.isGoalShot ? '#34D399' : b.isShot ? '#FEF08A' : '#E0F2FE');
            lineMat.opacity = b.isShot ? 0.92 : 0.62;
          } else {
            targetRig.shotArcLine.visible = false;
          }

          // True vertex-wave goal net ripple physics when the ball strikes the back of the net!
          const updateNetMesh = (netMesh: THREE.Mesh, activeIntensity: number) => {
            const ud = netMesh.userData as {
              basePositions?: Float32Array;
              pinWeights?: Float32Array;
              xSign?: -1 | 1;
              isDirty?: boolean;
            };
            const posAttr = netMesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
            if (!posAttr || !ud.basePositions || !ud.pinWeights || !ud.xSign) return;
            if (activeIntensity > 0.001) {
              deformGoalNetRipple(
                posAttr.array as Float32Array,
                ud.basePositions,
                ud.pinWeights,
                ud.xSign,
                elapsedSec,
                activeIntensity,
                b.z
              );
              posAttr.needsUpdate = true;
              ud.isDirty = true;
            } else if (ud.isDirty) {
              (posAttr.array as Float32Array).set(ud.basePositions);
              posAttr.needsUpdate = true;
              ud.isDirty = false;
            }
          };

          const homeNetIntensity =
            matchSim.goalNetRippleTimer > 0 && matchSim.goalNetRippleSide < 0
              ? matchSim.goalNetRippleTimer
              : 0;
          const awayNetIntensity =
            matchSim.goalNetRippleTimer > 0 && matchSim.goalNetRippleSide > 0
              ? matchSim.goalNetRippleTimer
              : 0;
          updateNetMesh(targetRig.homeGoalNet, homeNetIntensity);
          updateNetMesh(targetRig.awayGoalNet, awayNetIntensity);

          // 3D Tactical Turf Overlay (formation links, pressing engagement line & zone wash)
          targetRig.updateTacticalOverlay(
            Boolean(cur.showTacticalOverlay && !cur.emptyBowl && cur.isMatchdayActive),
            resolveEffectiveTacticalProfile(cur.tacticLabel, cur.tacticalTempo, cur.tacticalPressing),
            cur.userSideOnPitch === 'away' ? matchSim.away : matchSim.home
          );
      };

      syncRigActorsRef.current = applyRigPitchActors;

      forceRenderRef.current = requestRender;

      // Pause background stadium loop automatically whenever any full-screen modal covers the dashboard
      const unsubscribeModalPause = subscribeBackgroundWebGLPause(container, (paused) => {
        isModalCovering = paused;
        if (isModalCovering) {
          stopLoop();
        } else if (isTabVisible && isInViewport) {
          if (gl?.isContextLost?.()) {
            recoverOrFallbackFromContextLoss('context-lost-on-modal-close');
          } else {
            scheduleLoop();
          }
        }
      });

      // Start the animation loop (structural scene swap effect below builds rig & paints frame 0 synchronously)
      scheduleLoop();

      return () => {
        if (hasInitializedCameraRef.current && userModifiedCameraRef.current) {
          persistLiveCameraPose(false, frustumHalfRef.current, lastCameraPresetMetaRef.current);
        }
        disposed = true;
        forceRenderRef.current = null;
        syncRigActorsRef.current = null;
        clearContextLostTimer();
        stopLoop();
        unsubscribeModalPause();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        orthoControls.removeEventListener('start', handleControlStart);
        orthoControls.removeEventListener('end', handleControlEnd);
        orthoControls.removeEventListener('change', handleControlChange);
        perspControls.removeEventListener('start', handleControlStart);
        perspControls.removeEventListener('end', handleControlEnd);
        perspControls.removeEventListener('change', handleControlChange);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
        const activeScene = sceneRef.current ?? scene;
        const currentRig = rigRef.current;
        const currentStructuralKey = rigStructuralKeyRef.current || '';
        rigRef.current = null;
        rigStructuralKeyRef.current = null;
        rendererRef.current = null;
        sceneRef.current = null;
        orthoCamRef.current = null;
        perspCamRef.current = null;
        orthoControlsRef.current = null;
        perspControlsRef.current = null;
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        const canPark =
          isDashboardInstance &&
          parkedStadiumCache?.renderer === renderer &&
          !gl?.isContextLost?.() &&
          (!currentRig || activeScene.children.length > 0);
        if (canPark && parkedStadiumCache) {
          parkedStadiumCache.scene = activeScene;
          parkedStadiumCache.rig = currentRig;
          parkedStadiumCache.frustumHalf = frustumHalfRef.current;
          parkedStadiumCache.structuralKey = currentStructuralKey;
          parkedStadiumCache.lastLightingKey = lastLightingKeyRef.current || '';
          parkedStadiumCache.lastAwayKey = lastAwayKeyRef.current || '';
          parkedStadiumCache.lastAwayKitKey = lastAwayKitKeyRef.current || '';
          parkedStadiumCache.lastCrowdKey = lastCrowdKeyRef.current || '';
          try {
            orthoControls.dispose();
          } catch {
            // Ignore OrbitControls dispose error
          }
          try {
            perspControls.dispose();
          } catch {
            // Ignore OrbitControls dispose error
          }
        } else if (parkedStadiumCache?.renderer === renderer) {
          disposeParkedStadiumCache();
        } else {
          scheduleDeferredWebGLDisposal(renderer, {
            scene: activeScene,
            rig: currentRig,
            extraDisposables: [orthoControls, perspControls],
            label: 'StadiumWebGL3D',
          });
        }
      };
    }, [contextRestoreSeq]);

    // =========================================================================
    // ZERO-FLICKER IN-PLACE STADIUM SCENE SWAP (Home <-> Away, Size & Design)
    // Reuses the persistent WebGLRenderer & <canvas> with zero context churn!
    // =========================================================================
    useEffect(() => {
      const container = mountRef.current;
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      const orthoCam = orthoCamRef.current;
      const perspCam = perspCamRef.current;
      const orthoControls = orthoControlsRef.current;
      const perspControls = perspControlsRef.current;
      if (!container || !scene || !renderer || !orthoCam || !perspCam || !orthoControls || !perspControls) {
        return;
      }

      const cur = liveRef.current;
      const canReuseExistingRig = Boolean(
        rigRef.current &&
          rigStructuralKeyRef.current === structuralKey &&
          scene.children.length > 0
      );
      const prevScene = scene;
      const prevRig = rigRef.current;
      let targetScene = scene;
      let rig: StadiumWebGLSceneRig;

      if (canReuseExistingRig && rigRef.current) {
        rig = rigRef.current;
      } else {
        // Build & render the NEW stadium scene BEFORE disposing the old scene so Three.js
        // keeps shared compiled GLSL WebGLPrograms alive (usedTimes 1 -> 2 -> 1) instead
        // of deleting and recompiling every shader on every Home <-> Away stadium swap!
        const nextScene = new THREE.Scene();

        try {
          rig = buildStadiumWebGLScene(
            nextScene,
            {
              club: cur.club,
              capacity: cur.capacity,
              stadiumName: cur.stadiumName,
              arch: cur.arch,
              iconicStadium: cur.iconicStadium,
              regionalStadium: cur.regionalStadium ?? null,
              pitchDesignId: cur.pitchDesignId,
              stadiumStyle: cur.stadiumStyle,
              roofType: cur.roofType,
              roofMaterial: cur.roofMaterial,
              floodlightType: cur.floodlightType,
              scoreboardType: cur.scoreboardType,
              stadiumColor: cur.stadiumColor,
              stadiumSecondaryColor: cur.stadiumSecondaryColor,
              stadiumSeatPattern: cur.stadiumSeatPattern,
              ultrasStandingSection: cur.ultrasStandingSection,
              stadiumSectionSeating: cur.stadiumSectionSeating,
              awaySectionAllocationPct: cur.awaySectionAllocationPct,
              ultrasSectionAllocationPct: cur.ultrasSectionAllocationPct,
              stadiumPolicy: cur.stadiumPolicy,
              vipHospitalityActive: cur.vipHospitalityActive,
              activeSponsorName: cur.activeSponsorName,
              homeKit:
                cur.homeKit !== undefined
                  ? cur.homeKit
                  : resolveEffectiveHomeKitVariant(cur.club, Boolean(cur.isModActive)),
              awayKit: cur.awayKit ?? null,
              isModActive: Boolean(cur.isModActive),
              onFanCrestTextureUpdated: (side, mode) => {
                container.setAttribute(
                  side === 'home' ? 'data-home-crest-source' : 'data-away-crest-source',
                  mode
                );
                forceRenderRef.current?.();
              },
              worldCupMode: cur.worldCupMode,
              trophiesWon: cur.trophiesWon ?? 0,
              isExpansionShowcase:
                Boolean(cur.isExpansionShowcase) || performance.now() < recentExpansionUntilRef.current,
              stadiumCondition: cur.stadiumCondition ?? 100,
            },
            maxAnisoRef.current
          );
        } catch (err) {
          console.warn('[StadiumWebGL3D] In-place stadium scene swap failed:', err);
          disposeSceneResources(nextScene);
          liveRef.current.onWebGLUnavailable?.('scene-build-failed');
          return;
        }

        targetScene = nextScene;
        sceneRef.current = nextScene;
        rigRef.current = rig;
        rigStructuralKeyRef.current = structuralKey;
        if (parkedStadiumCache?.renderer === renderer) {
          parkedStadiumCache.scene = nextScene;
          parkedStadiumCache.rig = rig;
          parkedStadiumCache.structuralKey = structuralKey;
        }
        sceneSwapCountRef.current += 1;
      }

      lastStructuralSwapCommitRef.current = commitSeq;
      container.setAttribute('data-scene-swaps', String(sceneSwapCountRef.current));
      container.setAttribute('data-trophy-banners', String(rig.trophyBannerCount));

      // Re-apply lighting, weather landscape mood, opponent colors, crowd occupancy, and jumbotron immediately on the new stadium
      // (skip expensive texture repaints and 5,868-seat matrix uploads when reusing an unchanged warm dashboard rig!)
      const activeMode: MatchTimeOfDay = cur.timeOfDay ?? (cur.isDaytime ? 'day' : 'night');
      const activeWeather: MatchdayWeatherType = cur.emptyBowl ? 'clear' : cur.matchdayWeather ?? 'clear';
      const lightingKey = `${activeMode}|${activeWeather}`;
      const awayClubId = cur.awayClub?.id ?? cur.awayClub?.name ?? '';
      const awayKey = `${cur.opponentColor}|${awayClubId}|${cur.isModActive ? 1 : 0}`;
      const awayKitKey = `${cur.awayKit ? 'kit' : 'none'}|${cur.opponentColor}`;
      const crowdKey = [
        Math.round(cur.seatProfile.totalRatio * 1000),
        Math.round(cur.seatProfile.homeEndFill * 1000),
        Math.round(cur.seatProfile.awayEndFill * 1000),
        Math.round(cur.seatProfile.mainMidfieldFill * 1000),
        cur.stadiumPolicy,
        cur.emptyBowl ? 1 : 0,
        cur.isMatchdayActive ? 1 : 0,
        cur.opponentColor,
        cur.isDaytime ? 1 : 0,
        cur.isDerby ? 1 : 0,
        cur.matchdaySpreadSeed ?? '',
        cur.worldCupMode?.active ? 1 : 0,
        cur.activeRareStadiumEvent?.type || 'none',
        awayClubId,
        Math.round(cur.stadiumCondition ?? 100),
      ].join('|');

      if (!canReuseExistingRig || lastLightingKeyRef.current !== lightingKey) {
        rig.updateLightingForTimeOfDay(targetScene, activeMode, activeWeather);
        lastLightingKeyRef.current = lightingKey;
      }
      container.setAttribute('data-time-of-day', activeMode);
      container.setAttribute('data-weather', activeWeather);

      if (!canReuseExistingRig || lastAwayKeyRef.current !== awayKey) {
        rig.updateAwayTeamColors(cur.opponentColor, cur.awayClub);
        lastAwayKeyRef.current = awayKey;
      }
      if (!cur.awayKit && (!canReuseExistingRig || lastAwayKitKeyRef.current !== awayKitKey)) {
        rig.updateAwayKit(null, cur.opponentColor);
        lastAwayKitKeyRef.current = awayKitKey;
      } else if (cur.awayKit) {
        lastAwayKitKeyRef.current = 'custom';
      }

      const crestStatus = rig.getFanCrestStatus();
      container.setAttribute('data-fan-crest-mode', cur.isModActive ? 'real-mod' : 'default-logo');
      container.setAttribute('data-home-crest-source', crestStatus.homeMode);
      container.setAttribute('data-away-crest-source', crestStatus.awayMode);

      if (!canReuseExistingRig || lastCrowdKeyRef.current !== crowdKey) {
        rig.updateCrowdInPlace({
          seatProfile: cur.seatProfile,
          stadiumPolicy: cur.stadiumPolicy,
          emptyBowl: cur.emptyBowl,
          isMatchdayActive: cur.isMatchdayActive,
          opponentColor: cur.opponentColor,
          isDaytime: cur.isDaytime,
          isDerby: Boolean(cur.isDerby),
          matchdaySpreadSeed: cur.matchdaySpreadSeed,
          worldCupMode: cur.worldCupMode,
          rareStadiumEvent: cur.activeRareStadiumEvent,
          awayClub: cur.awayClub,
          stadiumCondition: cur.stadiumCondition ?? 100,
        });
        lastCrowdKeyRef.current = crowdKey;
      }
      if (parkedStadiumCache?.renderer === renderer) {
        parkedStadiumCache.lastLightingKey = lastLightingKeyRef.current || '';
        parkedStadiumCache.lastAwayKey = lastAwayKeyRef.current || '';
        parkedStadiumCache.lastAwayKitKey = lastAwayKitKeyRef.current || '';
        parkedStadiumCache.lastCrowdKey = lastCrowdKeyRef.current || '';
      }
      rig.animateAtmosphereFrame(performance.now() * 0.001, 0.016, {
        emptyBowl: cur.emptyBowl,
        isMatchdayActive: cur.isMatchdayActive,
        isDaytime: cur.isDaytime,
        isLive: cur.isLive,
        isGoal: false,
        goalSide: null,
        occPct: cur.occPct,
        stadiumPolicy: cur.stadiumPolicy,
        fanCultureInvestment: cur.fanCultureInvestment,
        allowPyro: cur.allowPyro,
        isDerby: cur.isDerby,
        rareStadiumEvent: cur.activeRareStadiumEvent,
        weather: cur.matchdayWeather,
      });

      const curHomeKit =
        cur.homeKit !== undefined
          ? cur.homeKit
          : resolveEffectiveHomeKitVariant(cur.club, Boolean(cur.isModActive));
      const awayCurva = rig.getAwayCurvaProfile();
      container.setAttribute('data-occupied-fans', String(rig.occupiedCount));
      container.setAttribute('data-away-curva-culture', awayCurva.culture);
      container.setAttribute('data-away-curva-size', awayCurva.sizeTier);
      container.setAttribute('data-away-standing-fans', String(rig.awayStandingCount));
      container.setAttribute('data-home-kit-pattern', curHomeKit?.pattern || 'default');
      container.setAttribute(
        'data-home-kit-sponsor',
        curHomeKit?.sponsorText || cur.activeSponsorName || ''
      );
      container.setAttribute('data-away-kit-pattern', cur.awayKit?.pattern || 'default');
      container.setAttribute('data-stadium-policy', cur.stadiumPolicy);
      container.setAttribute(
        'data-fan-culture-investment',
        normalizeFanCultureInvestment(cur.fanCultureInvestment)
      );
      container.setAttribute('data-rare-stadium-event', cur.activeRareStadiumEvent?.type || 'none');
      container.setAttribute('data-vip-suites', cur.vipHospitalityActive ? 'true' : 'false');
      container.setAttribute('data-pitch-design', cur.pitchDesignId || 'emerald_stripe');
      container.setAttribute('data-roof-type', cur.roofType || 'auto');
      container.setAttribute('data-roof-material', cur.roofMaterial || 'auto');
      container.setAttribute('data-floodlight-type', cur.floodlightType || 'auto');
      container.setAttribute('data-scoreboard-type', cur.scoreboardType || 'auto');
      container.setAttribute('data-stadium-color', cur.stadiumColor || 'club');
      container.setAttribute('data-seat-pattern', cur.stadiumSeatPattern || 'classic');
      container.setAttribute('data-ultras-standing', cur.ultrasStandingSection ? 'true' : 'false');
      const initStandingKeys = (['home_end', 'north', 'south', 'east_end', 'corners'] as const).filter(
        (k) => cur.stadiumSectionSeating?.[k] === 'standing' || (k === 'home_end' && !cur.stadiumSectionSeating?.home_end && Boolean(cur.ultrasStandingSection))
      );
      container.setAttribute('data-standing-sections', initStandingKeys.length > 0 ? initStandingKeys.join(',') : 'none');
      container.setAttribute('data-away-standing', rig.awayAlwaysStanding ? 'true' : 'false');
      container.setAttribute(
        'data-away-allocation-pct',
        cur.awaySectionAllocationPct != null ? String(cur.awaySectionAllocationPct) : 'default'
      );
      container.setAttribute(
        'data-ultras-allocation-pct',
        cur.ultrasSectionAllocationPct != null ? String(cur.ultrasSectionAllocationPct) : 'default'
      );
      container.setAttribute('data-stadium-region', cur.regionalStadium?.region || 'europe');
      container.setAttribute('data-regional-stadium', cur.regionalStadium?.id || 'none');
      container.setAttribute('data-world-cup-mode', cur.worldCupMode?.active ? 'true' : 'false');
      container.setAttribute(
        'data-crowd-split',
        cur.worldCupMode?.active || cur.worldCupMode?.isFinal ? '50-50' : 'home-away'
      );
      container.setAttribute('data-player-tunnel', 'true');
      container.setAttribute(
        'data-tunnel-grade',
        resolvePlayerTunnelTierConfig(cur.club.tier, rig.dims.isAmateurGround).grade
      );
      container.setAttribute('data-dugout-grade', rig.dugoutGrade);
      container.setAttribute('data-ball-kids', String(rig.ballKidCount));
      container.setAttribute('data-crew-pixel-actors', String(rig.crewPixelActorCount));
      container.setAttribute('data-var-monitor', rig.varScreenMat ? 'true' : 'false');
      container.setAttribute(
        'data-blimp-active',
        shouldShowAerialBlimp({
          tier: cur.club.tier,
          isDerby: cur.isDerby,
          isWorldCup: cur.worldCupMode?.active,
          isLegendTestimonial: cur.isLegendTestimonial,
          isLive: cur.isLive,
        })
          ? 'true'
          : 'false'
      );
      container.setAttribute('data-media-tier', rig.mediaLevel);
      container.setAttribute(
        'data-goal-lightshow',
        isCommercializedGoalLightShowAllowed(cur.club.tier, cur.worldCupMode?.active)
          ? 'commercial'
          : 'classic'
      );
      const allocPol = getStadiumFanAllocationPolicy(cur.club.country);
      const clubCurvaCtx = {
        ...cur.club,
        effectiveCapacity: cur.capacity,
        ultrasSectionAllocationPct:
          !cur.worldCupMode?.active && allocPol.ultrasAllocationAllowed
            ? resolveUltrasSectionAllocationPct(cur.ultrasSectionAllocationPct, cur.club.country)
            : undefined,
      };
      container.setAttribute(
        'data-ultras-scale',
        computeUltrasSectionTierScale(
          cur.club.tier,
          cur.worldCupMode?.active,
          cur.stadiumPolicy,
          clubCurvaCtx
        ).spanFrac.toFixed(2)
      );
      const homeFp = rig.layout.homeStandingFootprint;
      const awayFp = rig.layout.awaySectionFootprint;
      container.setAttribute(
        'data-home-terrace-span',
        (homeFp.isOval ? homeFp.halfArcRad * 2 : homeFp.standingSpan).toFixed(2)
      );
      container.setAttribute('data-home-terrace-full-height', homeFp.isFullHeight ? 'true' : 'false');
      container.setAttribute(
        'data-away-footprint-span',
        (awayFp.isOval
          ? Math.max(0, awayFp.awayArcEnd - awayFp.awayArcStart)
          : awayFp.stand === 'east_end'
          ? awayFp.awaySpanZ
          : awayFp.awaySpanX
        ).toFixed(2)
      );
      container.setAttribute('data-away-footprint-stand', awayFp.stand);
      container.setAttribute('data-away-footprint-upper', awayFp.minRowFrac > 0.05 ? 'true' : 'false');
      container.setAttribute('data-away-footprint-full-height', awayFp.isFullHeight ? 'true' : 'false');
      container.setAttribute(
        'data-curva-category',
        resolveClubCurvaScaleProfile(clubCurvaCtx).category
      );
      container.setAttribute('data-stand-depth', rig.dims.standDepth.toFixed(2));
      container.setAttribute(
        'data-tactical-philosophy',
        resolveTacticalPhilosophyProfile(cur.tacticLabel).key
      );
      container.setAttribute('data-tactical-tempo', cur.tacticalTempo || 'balanced');
      container.setAttribute('data-tactical-pressing', cur.tacticalPressing || 'mid');
      container.setAttribute('data-tactical-overlay', cur.showTacticalOverlay ? 'on' : 'off');
      container.setAttribute('data-stadium-weather', cur.matchdayWeather || 'clear');
      container.setAttribute('data-exterior-tier', rig.exteriorAmenityTier);
      container.setAttribute('data-exterior-amenities', String(rig.exteriorAmenityCount));
      container.setAttribute('data-exterior-walkers', String(rig.getActiveExteriorWalkerCount()));
      container.setAttribute('data-stair-walkers', String(rig.getActiveStairWalkerCount()));
      const secDep = rig.getSecurityDeployment();
      container.setAttribute('data-security-home', String(secDep.homeCount));
      container.setAttribute('data-security-away', String(secDep.awayCount));
      container.setAttribute('data-security-total', String(secDep.totalCount));
      container.setAttribute(
        'data-security-vests',
        `orange:${secDep.homeOrangeCount + secDep.awayOrangeCount},black:${secDep.homeBlackCount + secDep.awayBlackCount}`
      );

      const homeColors = getClubCampusColors(cur.club);
      container.setAttribute('data-home-fan-color', homeColors.primary);
      container.setAttribute('data-away-fan-color', cur.opponentColor);
      const isGoalForSwapJumbo =
        cur.forcedMatchPhase === 'goal' ||
        getMatchPhaseForOutcome(cur.currentOutcome, Math.floor(cur.subTick / 3), cur.isLive) ===
          'goal';
      rig.updateJumbotron({
        homeShort: cur.club.name.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'HOM',
        awayShort: cur.opponentName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'AWY',
        userGoals: cur.userGoals,
        oppGoals: cur.oppGoals,
        homeColor: homeColors.primary,
        awayColor: cur.opponentColor,
        isLive: cur.isLive,
        isGoal: isGoalForSwapJumbo,
        emptyBowl: cur.emptyBowl,
      });

      // Capture user's live camera zoom/orbit BEFORE swapping frustum scale so Home <-> Away swaps
      // during live simulation preserve their exact zoom & viewing angle instead of zooming back in!
      if (hasInitializedCameraRef.current && userModifiedCameraRef.current) {
        persistLiveCameraPose(false, frustumHalfRef.current, lastCameraPresetMetaRef.current);
      }

      // Dynamically re-frame camera frustum to match the new stadium's real capacity & footprint (1k -> 150k)
      const w = Math.max(container.clientWidth || 640, 320);
      const h = Math.max(container.clientHeight || 400, 240);
      const asp = w / h;
      const baseFrustumHalf = computeStadiumFrustumHalf(rig.dims);
      const venueAspectPad = cur.emptyBowl && asp < 1.32 ? Math.min(1.24, 1.36 / Math.max(0.88, asp)) : 1;
      const frustumHalf = baseFrustumHalf * venueAspectPad;
      frustumHalfRef.current = frustumHalf;
      const frustumScale = frustumHalf / 27;
      orthoCam.left = -frustumHalf * asp;
      orthoCam.right = frustumHalf * asp;
      orthoCam.top = frustumHalf;
      orthoCam.bottom = -frustumHalf;

      transitionRef.current.active = false;
      const orthoPreset = getOrthoCameraPreset(
        cur.cameraAngle,
        cur.arch.isAmateurGround,
        frustumScale
      );
      const endPreset = getEndzonePerspectivePreset(cur.arch.isAmateurGround, frustumScale);
      const nextPerspMaxDist = Math.max(68, frustumHalf * 2.4);

      const savedForContext =
        savedCameraPoseRef.current ?? getPersistedStadiumCameraPose(getCameraContextKey());
      const resolvedPose = resolveCameraPoseForStadiumSwap({
        savedPose: savedForContext,
        nextOrthoPreset: orthoPreset,
        nextPerspPreset: endPreset,
        nextFrustumScale: frustumScale,
        minZoom: orthoControls.minZoom,
        maxZoom: orthoControls.maxZoom,
        perspMinDistance: perspControls.minDistance,
        perspMaxDistance: nextPerspMaxDist,
      });

      orthoCam.position.set(resolvedPose.orthoPos.x, resolvedPose.orthoPos.y, resolvedPose.orthoPos.z);
      orthoCam.zoom = resolvedPose.orthoZoom;
      orthoCam.updateProjectionMatrix();
      orthoControls.target.set(
        resolvedPose.orthoTarget.x,
        resolvedPose.orthoTarget.y,
        resolvedPose.orthoTarget.z
      );
      orthoControls.update();

      perspCam.aspect = asp;
      perspCam.position.set(resolvedPose.perspPos.x, resolvedPose.perspPos.y, resolvedPose.perspPos.z);
      perspCam.updateProjectionMatrix();
      perspControls.maxDistance = nextPerspMaxDist;
      perspControls.target.set(
        resolvedPose.perspTarget.x,
        resolvedPose.perspTarget.y,
        resolvedPose.perspTarget.z
      );
      perspControls.update();

      autoSpinRef.current = resolvedPose.autoSpin;
      hasInitializedCameraRef.current = true;
      lastCameraPresetMetaRef.current = {
        isAmateur: cur.arch.isAmateurGround,
        cameraAngle: cur.cameraAngle,
      };

      // Synchronously pose all 11v11 players, ball, and touchline officials BEFORE Frame 0 paint
      // so Home <-> Away swaps during live matchday NEVER flash actors stacked at (0,0,0)!
      syncRigActorsRef.current?.(rig);

      // Render immediately on real GPUs for zero-flicker 1-frame swaps (and ALWAYS render synchronously when swapping scenes so GLSL programs stay warm!)
      if (canReuseExistingRig && probeWebGLSupport().isSoftwareGl && forceRenderRef.current) {
        forceRenderRef.current();
      } else {
        const isEndzone = cur.cameraAngle === 'endzone';
        safeRenderWebGL(renderer, targetScene, isEndzone ? perspCam : orthoCam, 'StadiumWebGL3D');
      }

      // Pin all compiled GLSL WebGLPrograms on this live renderer BEFORE disposing the
      // previous stadium so Three.js frees 100% of geometries/materials/textures without
      // deleting stadium-specific shaders (which otherwise stall 0.5-3s to recompile on
      // subsequent Home <-> Away toggles and matchday simulations!).
      if (!canReuseExistingRig && prevScene && prevScene !== targetScene) {
        pinRendererPrograms(renderer);
        if (prevRig) {
          try {
            prevRig.dispose();
          } catch (err) {
            console.warn('[StadiumWebGL3D] Previous rig dispose failed:', err);
          }
        }
        disposeSceneResources(prevScene);
      }

      emitHudRef.current?.();
    }, [structuralKey, contextRestoreSeq]);

    // =========================================================================
    // ZERO-TEARDOWN IN-PLACE UPDATERS (Never rebuilds WebGL scene!)
    // =========================================================================

    // 1. Attendance, Fan Policy, Empty Bowl & Opponent Away-Section Colors
    // Depend on scalar occupancy values so parent re-renders with identical attendance never rebuild matrices.
    const occTotalKey = Math.round(props.seatProfile.totalRatio * 1000);
    const occHomeKey = Math.round(props.seatProfile.homeEndFill * 1000);
    const occAwayKey = Math.round(props.seatProfile.awayEndFill * 1000);
    const occMainKey = Math.round(props.seatProfile.mainMidfieldFill * 1000);

    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      const awayClubId = props.awayClub?.id ?? props.awayClub?.name ?? '';
      const awayKey = `${props.opponentColor}|${awayClubId}|${props.isModActive ? 1 : 0}`;
      const crowdKey = [
        occTotalKey,
        occHomeKey,
        occAwayKey,
        occMainKey,
        props.stadiumPolicy,
        props.emptyBowl ? 1 : 0,
        props.isMatchdayActive ? 1 : 0,
        props.opponentColor,
        props.isDaytime ? 1 : 0,
        props.isDerby ? 1 : 0,
        props.matchdaySpreadSeed ?? '',
        props.worldCupMode?.active ? 1 : 0,
        props.activeRareStadiumEvent?.type || 'none',
        awayClubId,
        Math.round(props.stadiumCondition ?? 100),
      ].join('|');
      if (lastAwayKeyRef.current !== awayKey) {
        rig.updateAwayTeamColors(props.opponentColor, props.awayClub);
        lastAwayKeyRef.current = awayKey;
      }
      if (lastCrowdKeyRef.current !== crowdKey) {
        rig.updateCrowdInPlace({
          seatProfile: props.seatProfile,
          stadiumPolicy: props.stadiumPolicy,
          emptyBowl: props.emptyBowl,
          isMatchdayActive: props.isMatchdayActive,
          opponentColor: props.opponentColor,
          isDaytime: props.isDaytime,
          isDerby: Boolean(props.isDerby),
          matchdaySpreadSeed: props.matchdaySpreadSeed,
          worldCupMode: props.worldCupMode,
          rareStadiumEvent: props.activeRareStadiumEvent,
          awayClub: props.awayClub,
          stadiumCondition: props.stadiumCondition ?? 100,
        });
        lastCrowdKeyRef.current = crowdKey;
      }
      if (parkedStadiumCache?.renderer === rendererRef.current) {
        parkedStadiumCache.lastAwayKey = lastAwayKeyRef.current || '';
        parkedStadiumCache.lastCrowdKey = lastCrowdKeyRef.current || '';
      }
      if (mountRef.current) {
        const crestStatus = rig.getFanCrestStatus();
        mountRef.current.setAttribute('data-fan-crest-mode', props.isModActive ? 'real-mod' : 'default-logo');
        mountRef.current.setAttribute('data-home-crest-source', crestStatus.homeMode);
        mountRef.current.setAttribute('data-away-crest-source', crestStatus.awayMode);
        const awayCurva = rig.getAwayCurvaProfile();
        mountRef.current.setAttribute('data-occupied-fans', String(rig.occupiedCount));
        mountRef.current.setAttribute('data-away-curva-culture', awayCurva.culture);
        mountRef.current.setAttribute('data-away-curva-size', awayCurva.sizeTier);
        mountRef.current.setAttribute('data-away-standing-fans', String(rig.awayStandingCount));
        mountRef.current.setAttribute('data-stadium-policy', props.stadiumPolicy);
        mountRef.current.setAttribute('data-rare-stadium-event', props.activeRareStadiumEvent?.type || 'none');
        mountRef.current.setAttribute('data-world-cup-mode', props.worldCupMode?.active ? 'true' : 'false');
        mountRef.current.setAttribute(
          'data-crowd-split',
          props.worldCupMode?.active || props.worldCupMode?.isFinal ? '50-50' : 'home-away'
        );
        mountRef.current.setAttribute('data-home-fan-color', getClubCampusColors(props.club).primary);
        mountRef.current.setAttribute('data-away-fan-color', props.opponentColor);
        const secDep = rig.getSecurityDeployment();
        mountRef.current.setAttribute('data-security-home', String(secDep.homeCount));
        mountRef.current.setAttribute('data-security-away', String(secDep.awayCount));
        mountRef.current.setAttribute('data-security-total', String(secDep.totalCount));
        mountRef.current.setAttribute(
          'data-security-vests',
          `orange:${secDep.homeOrangeCount + secDep.awayOrangeCount},black:${secDep.homeBlackCount + secDep.awayBlackCount}`
        );
      }
      forceRenderRef.current?.();
    }, [
      occTotalKey,
      occHomeKey,
      occAwayKey,
      occMainKey,
      props.matchdaySpreadSeed,
      props.worldCupMode?.active,
      props.worldCupMode?.isFinal,
      props.stadiumPolicy,
      props.stadiumCondition,
      props.activeRareStadiumEvent?.id,
      props.activeRareStadiumEvent?.type,
      props.emptyBowl,
      props.isMatchdayActive,
      props.isDerby,
      props.opponentColor,
      props.isModActive,
      props.awayClub?.id,
      props.awayClub?.name,
      props.awayClub?.country,
      props.awayClub?.tier,
      props.awayClub?.stadium,
      props.awayClub?.effectiveCapacity,
      props.awayClub?.isReserve,
      props.awayClub?.stadiumPolicy,
      props.awayClub?.color,
    ]);

    // 2. Day / Dusk (Golden Hour) / Night & Weather Landscape Mood Toggle
    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      const scene = sceneRef.current;
      if (!rig || !scene) return;
      const activeMode: MatchTimeOfDay = props.timeOfDay ?? (props.isDaytime ? 'day' : 'night');
      const activeWeather: MatchdayWeatherType = props.emptyBowl ? 'clear' : props.matchdayWeather ?? 'clear';
      const lightingKey = `${activeMode}|${activeWeather}`;
      rig.updateLightingForTimeOfDay(scene, activeMode, activeWeather);
      lastLightingKeyRef.current = lightingKey;
      if (parkedStadiumCache?.renderer === rendererRef.current) {
        parkedStadiumCache.lastLightingKey = lightingKey;
      }
      if (mountRef.current) {
        mountRef.current.setAttribute('data-time-of-day', activeMode);
        mountRef.current.setAttribute('data-weather', activeWeather);
      }
      forceRenderRef.current?.();
    }, [props.isDaytime, props.timeOfDay, props.matchdayWeather, props.emptyBowl]);

    // 2x. Stadium Expansion Construction Crane & Reveal Micro-Cinematic
    useEffect(() => {
      const clubKey = String(props.club.id ?? props.club.name);
      const prev = prevClubCapacityRef.current;
      const expandedSameClub = prev.clubKey === clubKey && props.capacity > prev.capacity;
      prevClubCapacityRef.current = { clubKey, capacity: props.capacity };

      if (expandedSameClub && props.emptyBowl) {
        recentExpansionUntilRef.current = performance.now() + 9000;
        const orthoCam = orthoCamRef.current;
        const orthoControls = orthoControlsRef.current;
        if (orthoCam && orthoControls && props.cameraAngle !== 'endzone') {
          triggerExpansionCinematic(microCinematicRef.current, {
            baseZoom: orthoCam.zoom,
            baseTargetX: orthoControls.target.x,
            baseTargetY: orthoControls.target.y,
            baseTargetZ: orthoControls.target.z,
          });
        }
      }
      const rig = rigRef.current;
      if (rig) {
        rig.setExpansionActive(
          Boolean(props.isExpansionShowcase) || performance.now() < recentExpansionUntilRef.current
        );
        forceRenderRef.current?.();
      }
    }, [props.club.id, props.club.name, props.capacity, props.emptyBowl, props.isExpansionShowcase, props.cameraAngle]);

    // 2a. Tactical Philosophy, Dials, Overlay & Weather Telemetry Sync
    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      if (mountRef.current) {
        mountRef.current.setAttribute(
          'data-tactical-philosophy',
          resolveTacticalPhilosophyProfile(props.tacticLabel).key
        );
        mountRef.current.setAttribute('data-tactical-tempo', props.tacticalTempo || 'balanced');
        mountRef.current.setAttribute('data-tactical-pressing', props.tacticalPressing || 'mid');
        mountRef.current.setAttribute('data-tactical-overlay', props.showTacticalOverlay ? 'on' : 'off');
        mountRef.current.setAttribute('data-stadium-weather', props.matchdayWeather || 'clear');
      }
      forceRenderRef.current?.();
    }, [props.tacticLabel, props.tacticalTempo, props.tacticalPressing, props.showTacticalOverlay, props.matchdayWeather]);

    // 2b. Custom Stadium Paint Colors (Zero-teardown in-place material & seat color update)
    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      rig.updateStadiumColors(props.stadiumColor, props.stadiumSecondaryColor);
      if (mountRef.current) {
        mountRef.current.setAttribute('data-stadium-color', props.stadiumColor || 'club');
      }
      forceRenderRef.current?.();
    }, [props.stadiumColor, props.stadiumSecondaryColor]);

    // 2c. Seat Layout Pattern (Classic / Pixelated / Confetti) & Stand-by-Stand Standing Terraces (Zero-teardown)
    const sectionSeatingKey = (['home_end', 'north', 'south', 'east_end', 'corners'] as const)
      .map((k) => `${k}:${props.stadiumSectionSeating?.[k] ?? 'auto'}`)
      .join('|');
    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      const pattern = props.stadiumSeatPattern || 'classic';
      const standing = Boolean(props.ultrasStandingSection);
      rig.updateSeatAppearance(pattern, standing, props.stadiumSectionSeating);
      if (mountRef.current) {
        mountRef.current.setAttribute('data-seat-pattern', pattern);
        const effHomeStanding = props.stadiumSectionSeating?.home_end
          ? props.stadiumSectionSeating.home_end === 'standing'
          : standing;
        mountRef.current.setAttribute('data-ultras-standing', effHomeStanding ? 'true' : 'false');
        const standingKeys = (['home_end', 'north', 'south', 'east_end', 'corners'] as const).filter(
          (k) => props.stadiumSectionSeating?.[k] === 'standing' || (k === 'home_end' && !props.stadiumSectionSeating?.home_end && standing)
        );
        mountRef.current.setAttribute('data-standing-sections', standingKeys.length > 0 ? standingKeys.join(',') : 'none');
      }
      forceRenderRef.current?.();
    }, [props.stadiumSeatPattern, props.ultrasStandingSection, sectionSeatingKey]);

    // 2d. Home Matchday Kit (Custom or Official Mod Kit — zero-teardown CanvasTexture & material update)
    const effectiveHomeKit =
      props.homeKit !== undefined
        ? props.homeKit
        : resolveEffectiveHomeKitVariant(props.club, Boolean(props.isModActive));
    const homeKitKey = effectiveHomeKit
      ? [
          effectiveHomeKit.pattern,
          effectiveHomeKit.collar,
          effectiveHomeKit.primaryColor,
          effectiveHomeKit.secondaryColor,
          effectiveHomeKit.trimColor,
          effectiveHomeKit.shortsColor,
          effectiveHomeKit.socksColor,
          effectiveHomeKit.sponsorText || '',
        ].join('|')
      : 'default';

    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      rig.updateHomeKit(effectiveHomeKit || null);
      if (mountRef.current) {
        mountRef.current.setAttribute(
          'data-home-kit-pattern',
          effectiveHomeKit?.pattern || 'default'
        );
        mountRef.current.setAttribute(
          'data-home-kit-sponsor',
          effectiveHomeKit?.sponsorText || props.activeSponsorName || ''
        );
      }
      forceRenderRef.current?.();
    }, [homeKitKey, props.activeSponsorName]);

    // 2e. Away Opponent Official Mod Kit (Zero-teardown CanvasTexture & material update)
    const awayKitKey = props.awayKit
      ? [
          props.awayKit.pattern,
          props.awayKit.collar,
          props.awayKit.primaryColor,
          props.awayKit.secondaryColor,
          props.awayKit.trimColor,
          props.awayKit.shortsColor,
          props.awayKit.socksColor,
        ].join('|')
      : `solid:${props.opponentColor}`;

    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      rig.updateAwayKit(props.awayKit || null, props.opponentColor);
      lastAwayKitKeyRef.current = props.awayKit ? 'custom' : `none|${props.opponentColor}`;
      if (parkedStadiumCache?.renderer === rendererRef.current) {
        parkedStadiumCache.lastAwayKitKey = lastAwayKitKeyRef.current;
      }
      if (mountRef.current) {
        mountRef.current.setAttribute(
          'data-away-kit-pattern',
          props.awayKit?.pattern || 'default'
        );
      }
      forceRenderRef.current?.();
    }, [awayKitKey]);

    useEffect(() => {
      if (mountRef.current) {
        mountRef.current.setAttribute(
          'data-fan-culture-investment',
          normalizeFanCultureInvestment(props.fanCultureInvestment)
        );
      }
      forceRenderRef.current?.();
    }, [props.fanCultureInvestment]);

    // 3. Dynamic 3D Jumbotron Live Scoreboard (only repaints & uploads texture when scoreboard/goal actually changes)
    const isGoalForJumbo =
      props.forcedMatchPhase === 'goal' ||
      getMatchPhaseForOutcome(props.currentOutcome, Math.floor(props.subTick / 3), props.isLive) ===
        'goal';

    useEffect(() => {
      if (lastStructuralSwapCommitRef.current === commitSeq) return;
      const rig = rigRef.current;
      if (!rig) return;
      const homeColors = getClubCampusColors(props.club);
      rig.updateJumbotron({
        homeShort: props.club.name.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'HOM',
        awayShort: props.opponentName.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'AWY',
        userGoals: props.userGoals,
        oppGoals: props.oppGoals,
        homeColor: homeColors.primary,
        awayColor: props.opponentColor,
        isLive: props.isLive,
        isGoal: isGoalForJumbo,
        emptyBowl: props.emptyBowl,
      });
      forceRenderRef.current?.();
    }, [
      props.club,
      props.opponentName,
      props.opponentColor,
      props.userGoals,
      props.oppGoals,
      props.isLive,
      props.emptyBowl,
      isGoalForJumbo,
    ]);

    // 4. Camera Angle Preset Transitions (Smooth Ortho lerp / Endzone Perspective swap, preserving user zoom!)
    useEffect(() => {
      if (prevCameraAngleRef.current === props.cameraAngle) return;
      prevCameraAngleRef.current = props.cameraAngle;

      autoSpinRef.current = false;
      const isAmateur = liveRef.current.arch.isAmateurGround;
      const frustumScale = frustumHalfRef.current / 27;
      const prevMult = savedCameraPoseRef.current?.orthoZoomMultiplier ?? 1;

      if (props.cameraAngle === 'endzone') {
        transitionRef.current.active = false;
        const p = getEndzonePerspectivePreset(isAmateur, frustumScale);
        if (perspCamRef.current && perspControlsRef.current) {
          perspCamRef.current.position.copy(p.pos);
          perspControlsRef.current.target.copy(p.target);
          perspControlsRef.current.update();
        }
      } else {
        const p = getOrthoCameraPreset(props.cameraAngle, isAmateur, frustumScale);
        const preservedZoom = resolvePresetSwitchOrthoZoom({
          nextPresetZoom: p.zoom,
          userZoomMultiplier: prevMult,
          userModified: userModifiedCameraRef.current,
          minZoom: orthoControlsRef.current?.minZoom,
          maxZoom: orthoControlsRef.current?.maxZoom,
        });
        transitionRef.current = {
          active: true,
          targetPos: p.pos.clone(),
          targetLook: p.target.clone(),
          targetZoom: preservedZoom,
        };
        if (userModifiedCameraRef.current && perspCamRef.current && perspControlsRef.current) {
          const endPreset = getEndzonePerspectivePreset(isAmateur, frustumScale);
          const updatedPose = captureNormalizedCameraPose({
            orthoPos: p.pos,
            orthoTarget: p.target,
            orthoZoom: preservedZoom,
            orthoPreset: p,
            perspPos: perspCamRef.current.position,
            perspTarget: perspControlsRef.current.target,
            perspPreset: endPreset,
            frustumScale,
            autoSpin: false,
            cameraAngle: props.cameraAngle,
            userModified: true,
          });
          savedCameraPoseRef.current = updatedPose;
          setPersistedStadiumCameraPose(getCameraContextKey(), updatedPose);
        }
      }
      lastCameraPresetMetaRef.current = {
        isAmateur,
        cameraAngle: props.cameraAngle,
      };
      emitHudRef.current?.();
    }, [props.cameraAngle]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full relative"
        data-testid="stadium-webgl-mount"
        data-has-corners={String(Boolean(props.arch.hasCorners))}
      />
    );
  }
  )
);

StadiumWebGL3D.displayName = 'StadiumWebGL3D';
