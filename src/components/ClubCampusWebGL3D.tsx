import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ActiveRareStadiumEvent, CampusUpgrades, Club, PitchDesignId } from '../types';
import { HqScaleSpec } from '../engine/campusAndBowlGeometry';
import { normalizeCampusUpgrades } from '../engine/campusUpgrades';
import {
  CampusCameraBillboardInfo,
  CampusWebGLSceneRig,
  buildCommercialHQWebGLScene,
  buildTrainingPitchWebGLScene,
} from '../engine/campusWebGLBuilder';

import {
  buildBoardroomWebGLScene,
  resolveBoardroomMood,
} from '../engine/boardroomWebGLBuilder';
import {
  resolveBoardroomTierStyle,
  resolvePracticeFieldFanCount,
} from '../engine/boardroomMood';
import { resolveTacticalPhilosophyProfile } from '../engine/match3DSimEngine';
import {
  disposeSceneResources,
  probeWebGLSupport,
  safeDisposeWebGLRenderer,
  safeRenderWebGL,
  scheduleDeferredWebGLDisposal,
  subscribeBackgroundWebGLPause,
} from '../utils/webglSafety';

const _campusCamDirVec = new THREE.Vector3();
const _campusCamBillboard: CampusCameraBillboardInfo = {
  yawRad: 0,
  tiltXRad: -0.35,
  dirX: 0,
  dirZ: -1,
};

export interface ClubCampusWebGL3DProps {
  sceneKind: 'training' | 'hq' | 'boardroom';
  club: Club;
  pitchDesignId?: PitchDesignId;
  academyLevel: number;
  medicalLevel: number;
  activeTactic: string;
  youthCount?: number;
  activeInjuryCount?: number;
  hqSpec: HqScaleSpec;
  commercialLevel: number;
  valuationLabel: string;
  revenueLabel: string;
  isPublic: boolean;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  financialDistress?: boolean;
  isProsperous?: boolean;
  managerName?: string;
  clubImpactScore?: number;
  trophyCount?: number;
  roadmapGoalsDone?: number;
  roadmapGoalsTotal?: number;
  boardConfidence?: number;
  hasUltimatum?: boolean;
  camIdx: 0 | 1 | 2;
  isDaytime: boolean;
  campusUpgrades?: CampusUpgrades;
  onWebGLUnavailable?: (reason: string) => void;
}

function getCampusCameraPreset(
  sceneKind: 'training' | 'hq' | 'boardroom',
  camIdx: 0 | 1 | 2,
  commercialLevel: number
): { pos: THREE.Vector3; target: THREE.Vector3; zoom: number } {
  if (sceneKind === 'boardroom') {
    if (camIdx === 1) {
      // Trophy Cabinet & Live KPI Screen Focus
      return {
        pos: new THREE.Vector3(14.5, 6.4, 10.5),
        target: new THREE.Vector3(-4.2, 2.9, 0.4),
        zoom: 1.32,
      };
    }
    if (camIdx === 2) {
      // Elevated Chairman & Conference Table Angle
      return {
        pos: new THREE.Vector3(12.2, 18.8, 12.2),
        target: new THREE.Vector3(0.6, 1.5, 0.2),
        zoom: 1.08,
      };
    }
    // Executive Isometric Cutaway Default (shows Panoramic Stadium Window, Trophy Cabinet, KPI Wall & Directors unobstructed)
    return {
      pos: new THREE.Vector3(17.8, 13.4, 18.4),
      target: new THREE.Vector3(-0.65, 3.05, 0.05),
      zoom: 0.87,
    };
  }

  if (sceneKind === 'training') {
    if (camIdx === 1) {
      // Tactical Overhead
      return {
        pos: new THREE.Vector3(0.1, 34, 8.5),
        target: new THREE.Vector3(0, 0, -1.2),
        zoom: 1.08,
      };
    }
    if (camIdx === 2) {
      // Pitchside Low Angle facing Performance Pavilion
      return {
        pos: new THREE.Vector3(-19.5, 11.5, 19.5),
        target: new THREE.Vector3(0, 1.4, -2.6),
        zoom: 1.18,
      };
    }
    // Broadcast Isometric Default
    return {
      pos: new THREE.Vector3(21.5, 20.5, 22.5),
      target: new THREE.Vector3(0, 0.8, -1.8),
      zoom: 1.04,
    };
  }

  // Commercial HQ Campus — scales elevation smoothly for L1 -> L5 towers
  const liftY = 1.9 + commercialLevel * 0.78;
  const distScale = 0.96 + commercialLevel * 0.055;
  if (camIdx === 1) {
    // Overhead Architectural Campus Plan
    return {
      pos: new THREE.Vector3(0.1, 36 * distScale, 11.5 * distScale),
      target: new THREE.Vector3(0, liftY * 0.5, 0.4),
      zoom: 0.98,
    };
  }
  if (camIdx === 2) {
    // Executive Plaza Low Hero Angle
    return {
      pos: new THREE.Vector3(-19 * distScale, 10.5 * distScale, 21.5 * distScale),
      target: new THREE.Vector3(0, liftY + 0.6, -1.2),
      zoom: 1.06,
    };
  }
  // Broadcast Isometric Default — leaves breathing room above L5 helipad & below top-left badge
  return {
    pos: new THREE.Vector3(22.5 * distScale, 20.5 * distScale, 23.5 * distScale),
    target: new THREE.Vector3(-0.6, liftY + 0.4, -0.4),
    zoom: 0.92,
  };
}

interface ParkedCampusSceneEntry {
  scene: THREE.Scene;
  rig: CampusWebGLSceneRig;
  structuralKey: string;
}

interface ParkedCampusWebGLCache {
  renderer: THREE.WebGLRenderer;
  envRT: THREE.WebGLRenderTarget | null;
  isSoftwareGl: boolean;
  scenes: Map<'training' | 'hq' | 'boardroom', ParkedCampusSceneEntry>;
}

let parkedCampusCache: ParkedCampusWebGLCache | null = null;
let campusPageHideBound = false;

function disposeParkedCampusCache(): void {
  const cache = parkedCampusCache;
  parkedCampusCache = null;
  if (!cache) return;
  for (const entry of cache.scenes.values()) {
    try {
      entry.rig.dispose();
    } catch {
      // Ignore cleanup errors during page teardown
    }
    disposeSceneResources(entry.scene);
  }
  cache.scenes.clear();
  safeDisposeWebGLRenderer(cache.renderer, {
    extraDisposables: [cache.envRT],
    label: 'ClubCampusWebGL3D',
  });
}

function ensureCampusPageHideHook(): void {
  if (campusPageHideBound || typeof window === 'undefined') return;
  campusPageHideBound = true;
  window.addEventListener('pagehide', disposeParkedCampusCache);
}

export const ClubCampusWebGL3D: React.FC<ClubCampusWebGL3DProps> = React.memo((props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CampusWebGLSceneRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const camRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const forceRenderRef = useRef<(() => void) | null>(null);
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
  const liveRef = useRef(props);
  liveRef.current = props;

  const [contextRestoreSeq, setContextRestoreSeq] = useState(0);
  const contextRecoveryAttemptsRef = useRef(0);
  const [hasEnteredViewport, setHasEnteredViewport] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined'
  );

  // Lazy-activate WebGL only once the campus card approaches or enters the viewport
  useEffect(() => {
    if (hasEnteredViewport) return;
    const container = mountRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setHasEnteredViewport(true);
      return;
    }
    const rect = container.getBoundingClientRect();
    const vh = typeof window !== 'undefined' ? window.innerHeight || 900 : 900;
    if (rect.top < vh + 180 && rect.bottom > -180 && rect.width > 0) {
      setHasEnteredViewport(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasEnteredViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: '180px 0px' }
    );
    io.observe(container);
    return () => io.disconnect();
  }, [hasEnteredViewport]);

  const normCampus = normalizeCampusUpgrades(props.campusUpgrades);
  const structuralKey = [
    props.sceneKind,
    props.club.id,
    props.club.name,
    props.club.color,
    props.pitchDesignId || 'default',
    props.sceneKind === 'training'
      ? `${props.club.tier ?? 1}:${props.academyLevel}:${props.medicalLevel}:${props.activeTactic}:${props.youthCount ?? 0}:${props.activeInjuryCount ?? 0}:${normCampus.trainingComplex}`
      : '',
    props.sceneKind === 'hq'
      ? `${props.commercialLevel}:${props.isPublic ? 'plc' : 'priv'}:${props.valuationLabel}:${props.activeRareStadiumEvent?.type || 'none'}:${props.financialDistress ? 'dist' : 'ok'}:${props.isProsperous ? 'prosp' : 'std'}:${normCampus.greenSolarCampus}:${normCampus.heritagePlaza}`
      : '',
    props.sceneKind === 'boardroom'
      ? `${props.club.tier ?? 1}:${props.trophyCount ?? 0}:${props.clubImpactScore ?? 50}:${Math.round(props.boardConfidence ?? 50)}:${props.roadmapGoalsDone ?? 0}:${props.hasUltimatum ? 'ult' : 'ok'}:${props.activeRareStadiumEvent?.type || 'none'}`
      : '',
  ].join('|');

  useEffect(() => {
    if (!hasEnteredViewport) return;
    const container = mountRef.current;
    if (!container) return;

    const probe = probeWebGLSupport();
    if (!probe.supported) {
      liveRef.current.onWebGLUnavailable?.('unsupported');
      return;
    }
    const isSoftwareGl = probe.isSoftwareGl;

    let bootCancelled = false;
    let bootRafId = 0;
    let cleanupScene: (() => void) | null = null;

    const isDashboardInstance =
      typeof container.closest !== 'function' || !container.closest('.fixed.inset-0');
    if (isDashboardInstance) {
      ensureCampusPageHideHook();
    }

    const initWebGLScene = () => {
      if (bootCancelled || !mountRef.current) return;

      const initial = liveRef.current;
      let renderer: THREE.WebGLRenderer;
      let envRT: THREE.WebGLRenderTarget | null = null;
      let reusedRenderer = false;

      if (isDashboardInstance && parkedCampusCache) {
        const parkedGl = parkedCampusCache.renderer.getContext();
        if (parkedGl && !parkedGl.isContextLost?.()) {
          renderer = parkedCampusCache.renderer;
          envRT = parkedCampusCache.envRT;
          reusedRenderer = true;
        } else {
          disposeParkedCampusCache();
        }
      }

      if (!reusedRenderer) {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: !isSoftwareGl,
            alpha: false,
            powerPreference: isSoftwareGl ? 'default' : 'high-performance',
            stencil: false,
          });
        } catch {
          liveRef.current.onWebGLUnavailable?.('renderer-init-failed');
          return;
        }
        const initGl = renderer.getContext();
        if (!initGl || initGl.isContextLost?.()) {
          safeDisposeWebGLRenderer(renderer, { label: 'ClubCampusWebGL3D' });
          liveRef.current.onWebGLUnavailable?.('context-lost-on-init');
          return;
        }

        // Subtle studio PMREM reflections for architectural glass & metallic surfaces (built once!)
        if (!isSoftwareGl) {
          let pmrem: THREE.PMREMGenerator | null = null;
          let roomEnv: RoomEnvironment | null = null;
          try {
            pmrem = new THREE.PMREMGenerator(renderer);
            roomEnv = new RoomEnvironment();
            envRT = pmrem.fromScene(roomEnv, 0.04);
          } catch {
            // Non-fatal fallback without PMREM
          } finally {
            try {
              roomEnv?.dispose();
            } catch {
              // Ignore RoomEnvironment disposal error
            }
            try {
              pmrem?.dispose();
            } catch {
              // Ignore PMREMGenerator disposal error
            }
          }
        }

        if (isDashboardInstance) {
          parkedCampusCache = {
            renderer,
            envRT,
            isSoftwareGl,
            scenes: new Map(),
          };
        }
      }

      const isMobileTouch =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileTouch ? 1.25 : 2);
      renderer.setPixelRatio(dpr);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.debug.checkShaderErrors = false;

      const initW = Math.max(1, container.clientWidth || 640);
      const initH = Math.max(1, container.clientHeight || 360);
      renderer.setSize(initW, initH, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = isMobileTouch ? 'pan-y' : 'none';
      renderer.domElement.setAttribute('data-campus-webgl', initial.sceneKind);
      renderer.domElement.setAttribute('data-software-gl', isSoftwareGl ? 'true' : 'false');

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      let scene: THREE.Scene;
      let rig: CampusWebGLSceneRig;
      let reusedScene = false;

      if (isDashboardInstance && parkedCampusCache) {
        const existingEntry = parkedCampusCache.scenes.get(initial.sceneKind);
        if (
          existingEntry &&
          existingEntry.structuralKey === structuralKey &&
          existingEntry.scene.children.length > 0
        ) {
          scene = existingEntry.scene;
          rig = existingEntry.rig;
          reusedScene = true;
        } else if (existingEntry) {
          try {
            existingEntry.rig.dispose();
          } catch {
            // Ignore stale rig dispose failure
          }
          disposeSceneResources(existingEntry.scene);
          parkedCampusCache.scenes.delete(initial.sceneKind);
        }
      }

      if (!reusedScene) {
        scene = new THREE.Scene();
        if (envRT) {
          scene.environment = envRT.texture;
        }
        try {
          rig =
            initial.sceneKind === 'training'
              ? buildTrainingPitchWebGLScene(scene, {
                  club: initial.club,
                  pitchDesignId: initial.pitchDesignId,
                  academyLevel: initial.academyLevel,
                  medicalLevel: initial.medicalLevel,
                  activeTactic: initial.activeTactic,
                  youthCount: initial.youthCount,
                  activeInjuryCount: initial.activeInjuryCount,
                  campusUpgrades: initial.campusUpgrades,
                })
              : initial.sceneKind === 'boardroom'
              ? buildBoardroomWebGLScene(scene, {
                  club: initial.club,
                  managerName: initial.managerName || 'Director',
                  clubImpactScore: initial.clubImpactScore ?? 50,
                  trophyCount: initial.trophyCount ?? 0,
                  roadmapGoalsDone: initial.roadmapGoalsDone ?? 0,
                  roadmapGoalsTotal: initial.roadmapGoalsTotal ?? 4,
                  boardConfidence: initial.boardConfidence ?? initial.clubImpactScore ?? 50,
                  hasUltimatum: initial.hasUltimatum,
                  activeRareStadiumEvent: initial.activeRareStadiumEvent,
                })
              : buildCommercialHQWebGLScene(scene, {
                  club: initial.club,
                  hqSpec: initial.hqSpec,
                  commercialLevel: initial.commercialLevel,
                  valuationLabel: initial.valuationLabel,
                  revenueLabel: initial.revenueLabel,
                  isPublic: initial.isPublic,
                  activeRareStadiumEvent: initial.activeRareStadiumEvent,
                  financialDistress: initial.financialDistress,
                  isProsperous: initial.isProsperous,
                  campusUpgrades: initial.campusUpgrades,
                });
        } catch (err) {
          console.warn('[ClubCampusWebGL3D] Scene build failed:', err);
          if (isDashboardInstance && parkedCampusCache) {
            disposeSceneResources(scene);
          } else {
            safeDisposeWebGLRenderer(renderer, {
              scene,
              extraDisposables: [envRT],
              label: 'ClubCampusWebGL3D',
            });
          }
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
          liveRef.current.onWebGLUnavailable?.('scene-build-failed');
          return;
        }
        if (isDashboardInstance && parkedCampusCache) {
          parkedCampusCache.scenes.set(initial.sceneKind, { scene, rig, structuralKey });
        }
      }

      container.setAttribute('data-webgl-reused', reusedScene ? 'true' : 'false');
      sceneRef.current = scene;
      rigRef.current = rig;
      rig.updateLightingForTimeOfDay(scene, initial.isDaytime);

      // Orthographic Architectural Camera matching StadiumWebGL3D
      const initialBoardroomTier = resolveBoardroomTierStyle(initial.club.tier);
      const frustumHalf =
        initial.sceneKind === 'hq'
          ? 16.5 + initial.commercialLevel * 1.15
          : initial.sceneKind === 'boardroom'
          ? initialBoardroomTier === 'simple'
            ? 9.4
            : initialBoardroomTier === 'modern'
            ? 10.6
            : 11.7
          : 16.2;
    const aspect = initW / initH;
    const cam = new THREE.OrthographicCamera(
      -frustumHalf * aspect,
      frustumHalf * aspect,
      frustumHalf,
      -frustumHalf,
      -120,
      260
    );
    const preset = getCampusCameraPreset(initial.sceneKind, initial.camIdx, initial.commercialLevel);
    cam.position.copy(preset.pos);
    cam.zoom = preset.zoom;
    cam.updateProjectionMatrix();
    camRef.current = cam;

    const controls = new OrbitControls(cam, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minZoom = 0.65;
    controls.maxZoom = 2.4;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.target.copy(preset.target);
    controls.update();
    controlsRef.current = controls;

    let isUserInteracting = false;
    const handleControlStart = () => {
      isUserInteracting = true;
      transitionRef.current.active = false;
    };
    const handleControlEnd = () => {
      isUserInteracting = false;
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);

    // Pause animation loop offscreen, when tab is hidden, or when covered by a modal
    let isVisible = true;
    let isDocHidden = typeof document !== 'undefined' && document.hidden;
    let isModalCovering = false;
    let disposed = false;
    let rafId = 0;
    let syncTimerId = 0;

    const gl = renderer.getContext();
    const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? gl : null;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            if (disposed) return;
            const entry = entries[0];
            if (!entry) return;
            if (entry.contentRect.width < 2 || entry.contentRect.height < 2) return;
            const w = Math.max(2, Math.round(entry.contentRect.width));
            const h = Math.max(2, Math.round(entry.contentRect.height));
            const a = w / h;
            try {
              if (!gl?.isContextLost?.()) {
                renderer.setSize(w, h, false);
              }
            } catch {
              // Ignore transient resize error on lost WebGL context
            }
            cam.left = -frustumHalf * a;
            cam.right = frustumHalf * a;
            cam.top = frustumHalf;
            cam.bottom = -frustumHalf;
            cam.updateProjectionMatrix();
          })
        : null;
    resizeObserver?.observe(container);

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (syncTimerId) {
        window.clearTimeout(syncTimerId);
        syncTimerId = 0;
      }
    };

    const afterDraw = (nextTick: () => void) => {
      if (disposed || !isVisible || isDocHidden || isModalCovering) return;
      if (isSoftwareGl && gl2 && !gl2.isContextLost?.()) {
        let sync: WebGLSync | null = null;
        try {
          sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) gl2.flush();
        } catch {
          sync = null;
        }
        if (!sync) {
          syncTimerId = window.setTimeout(() => {
            if (!disposed && isVisible && !isDocHidden && !isModalCovering) {
              rafId = requestAnimationFrame(nextTick);
            }
          }, 90);
          return;
        }
        let polls = 0;
        const poll = () => {
          if (disposed || gl2.isContextLost?.()) {
            try {
              gl2.deleteSync(sync);
            } catch {
              // Ignore deleteSync on lost context
            }
            return;
          }
          polls += 1;
          let status: number = gl2.CONDITION_SATISFIED;
          try {
            status = gl2.clientWaitSync(sync, 0, 0);
          } catch {
            status = gl2.CONDITION_SATISFIED;
          }
          if (status === gl2.TIMEOUT_EXPIRED && polls < 24) {
            syncTimerId = window.setTimeout(poll, 16);
          } else {
            try {
              gl2.deleteSync(sync);
            } catch {
              // Ignore deleteSync error
            }
            syncTimerId = window.setTimeout(() => {
              if (!disposed && isVisible && !isDocHidden && !isModalCovering) {
                rafId = requestAnimationFrame(nextTick);
              }
            }, 60);
          }
        };
        syncTimerId = window.setTimeout(poll, 16);
      } else if (!isUserInteracting && !transitionRef.current.active) {
        syncTimerId = window.setTimeout(() => {
          if (!disposed && isVisible && !isDocHidden && !isModalCovering) {
            rafId = requestAnimationFrame(nextTick);
          }
        }, isMobileTouch ? 42 : 38);
      } else {
        rafId = requestAnimationFrame(nextTick);
      }
    };

    let lastTime = performance.now();
    let elapsedSec = 0;

    const tick = () => {
      rafId = 0;
      syncTimerId = 0;
      if (disposed || !isVisible || isDocHidden || isModalCovering) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsedSec += dt;

      if (transitionRef.current.active) {
        const tr = transitionRef.current;
        const alpha = 1 - Math.exp(-dt * 8.5);
        cam.position.lerp(tr.targetPos, alpha);
        controls.target.lerp(tr.targetLook, alpha);
        cam.zoom += (tr.targetZoom - cam.zoom) * alpha;
        cam.updateProjectionMatrix();
        if (
          cam.position.distanceTo(tr.targetPos) < 0.08 &&
          Math.abs(cam.zoom - tr.targetZoom) < 0.01
        ) {
          cam.position.copy(tr.targetPos);
          controls.target.copy(tr.targetLook);
          cam.zoom = tr.targetZoom;
          cam.updateProjectionMatrix();
          tr.active = false;
        }
      }

      controls.update();
      cam.getWorldDirection(_campusCamDirVec);
      _campusCamBillboard.dirX = _campusCamDirVec.x;
      _campusCamBillboard.dirZ = _campusCamDirVec.z;
      _campusCamBillboard.yawRad = Math.atan2(-_campusCamDirVec.x, -_campusCamDirVec.z);
      const horizLen = Math.hypot(_campusCamDirVec.x, _campusCamDirVec.z) || 1;
      const rawPitch = Math.atan2(_campusCamDirVec.y, horizLen);
      _campusCamBillboard.tiltXRad = Math.max(-0.52, Math.min(-0.08, rawPitch * 0.62));
      rig.animateFrame(elapsedSec, dt, liveRef.current.isDaytime, _campusCamBillboard);
      safeRenderWebGL(renderer, scene, cam, 'ClubCampusWebGL3D');
      afterDraw(tick);
    };

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nowVis = entries.some((e) => e.isIntersecting);
              if (nowVis !== isVisible) {
                isVisible = nowVis;
                if (isVisible && !isDocHidden && !isModalCovering && !disposed) {
                  lastTime = performance.now();
                  tick();
                } else {
                  stopLoop();
                }
              }
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    const handleVisibilityChange = () => {
      isDocHidden = document.hidden;
      if (!isDocHidden && isVisible && !isModalCovering && !disposed) {
        lastTime = performance.now();
        tick();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const unsubscribeModalPause = subscribeBackgroundWebGLPause(container, (paused) => {
      isModalCovering = paused;
      if (isModalCovering) {
        stopLoop();
      } else if (!isDocHidden && isVisible && !disposed) {
        lastTime = performance.now();
        tick();
      }
    });

    let contextLostTimerId = 0;
    const clearContextLostTimer = () => {
      if (contextLostTimerId) {
        window.clearTimeout(contextLostTimerId);
        contextLostTimerId = 0;
      }
    };
    const recoverOrFallback = (reason: string) => {
      if (disposed) return;
      stopLoop();
      clearContextLostTimer();
      if (contextRecoveryAttemptsRef.current < 1) {
        contextRecoveryAttemptsRef.current += 1;
        setContextRestoreSeq((s) => s + 1);
      } else {
        liveRef.current.onWebGLUnavailable?.(reason);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
      clearContextLostTimer();
      contextLostTimerId = window.setTimeout(() => {
        contextLostTimerId = 0;
        if (!disposed && (!gl || gl.isContextLost?.())) {
          recoverOrFallback('context-lost-timeout');
        }
      }, 1400);
    };
    const handleContextRestored = () => {
      clearContextLostTimer();
      if (!disposed) {
        setContextRestoreSeq((s) => s + 1);
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    forceRenderRef.current = () => {
      if (!disposed) {
        safeRenderWebGL(renderer, scene, cam, 'ClubCampusWebGL3D');
      }
    };

    // Synchronous frame 0 for immediate paint
    tick();

      cleanupScene = () => {
        disposed = true;
        forceRenderRef.current = null;
        clearContextLostTimer();
        stopLoop();
        unsubscribeModalPause();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        controls.removeEventListener('start', handleControlStart);
        controls.removeEventListener('end', handleControlEnd);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
        rigRef.current = null;
        sceneRef.current = null;
        camRef.current = null;
        controlsRef.current = null;
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        const canPark =
          isDashboardInstance &&
          parkedCampusCache?.renderer === renderer &&
          !gl?.isContextLost?.() &&
          scene.children.length > 0;
        if (canPark) {
          try {
            controls.dispose();
          } catch {
            // Ignore OrbitControls dispose error
          }
        } else {
          if (parkedCampusCache?.renderer === renderer) {
            disposeParkedCampusCache();
          } else {
            scheduleDeferredWebGLDisposal(renderer, {
              scene,
              rig,
              extraDisposables: [controls, envRT],
              label: 'ClubCampusWebGL3D',
            });
          }
        }
      };
    };

    const hasWarmScene =
      isDashboardInstance &&
      Boolean(
        parkedCampusCache &&
          !parkedCampusCache.renderer.getContext()?.isContextLost?.() &&
          parkedCampusCache.scenes.get(liveRef.current.sceneKind)?.structuralKey === structuralKey
      );
    if (hasWarmScene) {
      initWebGLScene();
    } else {
      bootRafId = requestAnimationFrame(initWebGLScene);
    }

    return () => {
      bootCancelled = true;
      if (bootRafId) {
        cancelAnimationFrame(bootRafId);
        bootRafId = 0;
      }
      cleanupScene?.();
      cleanupScene = null;
    };
  }, [hasEnteredViewport, structuralKey, contextRestoreSeq]);

  // Zero-teardown Day/Night update
  useEffect(() => {
    if (rigRef.current && sceneRef.current) {
      rigRef.current.updateLightingForTimeOfDay(sceneRef.current, props.isDaytime);
      forceRenderRef.current?.();
    }
  }, [props.isDaytime]);

  // Smooth Camera Preset Transition
  useEffect(() => {
    const preset = getCampusCameraPreset(props.sceneKind, props.camIdx, props.commercialLevel);
    transitionRef.current = {
      active: true,
      targetPos: preset.pos.clone(),
      targetLook: preset.target.clone(),
      targetZoom: preset.zoom,
    };
  }, [props.camIdx, props.sceneKind, props.commercialLevel]);

  const boardMood = resolveBoardroomMood({
    boardConfidence: props.boardConfidence ?? props.clubImpactScore ?? 50,
    hasUltimatum: props.hasUltimatum,
    rareEventType: props.activeRareStadiumEvent?.type ?? null,
  });
  const tacticKey = resolveTacticalPhilosophyProfile(props.activeTactic).key;
  const hqMode =
    props.activeRareStadiumEvent?.type === 'ultra_strike'
      ? 'protest'
      : props.activeRareStadiumEvent?.type === 'corporate_sponsor_summit'
      ? 'vip_gala'
      : props.financialDistress
      ? 'austerity'
      : props.isProsperous && props.isPublic
      ? 'prosperity'
      : 'standard';

  const boardroomTierStyle = resolveBoardroomTierStyle(props.club.tier);
  const trainingFanCount = resolvePracticeFieldFanCount(
    props.club.tier,
    props.academyLevel,
    normCampus.trainingComplex
  );

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative"
      data-testid={`campus-webgl-${props.sceneKind}`}
      data-time-of-day={props.isDaytime ? 'day' : 'night'}
      data-tactic-drill={props.sceneKind === 'training' ? tacticKey : undefined}
      data-training-fans={props.sceneKind === 'training' ? trainingFanCount : undefined}
      data-hq-mode={props.sceneKind === 'hq' ? hqMode : undefined}
      data-boardroom-mood={props.sceneKind === 'boardroom' ? boardMood : undefined}
      data-boardroom-tier={props.sceneKind === 'boardroom' ? boardroomTierStyle : undefined}
    />
  );
});

ClubCampusWebGL3D.displayName = 'ClubCampusWebGL3D';
