import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GameState } from '../types';
import type { ArenaNonMatchdayEventOffer } from '../engine/macroRealismEngine';
import {
  buildStadiumWebGLScene,
  type StadiumWebGLSceneRig,
} from '../engine/stadiumWebGLBuilder';
import {
  attachArenaEvent3DOverlay,
  computeConcertBehindStageCutoffX,
  getArenaEvent3DConfig,
  getShowcaseMatchupSpec,
  type ArenaEvent3DOverlayHandle,
  type ArenaEventCameraPreset,
} from '../engine/arenaEvent3DBuilder';
import { resolveArenaEventStadiumSpec } from '../engine/arenaEventStadiumSpec';
import {
  computeSeatOccupancyProfile,
  getClubCampusColors,
} from '../engine/liveSimVisualEngine';
import { resolveEffectiveHomeKitVariant } from '../engine/clubKitEngine';
import { formatMoney } from '../data/gameConstants';
import { probeWebGLSupport, safeDisposeWebGLRenderer, safeRenderWebGL } from '../utils/webglSafety';

interface ArenaEvent3DModalProps {
  state: GameState;
  offer: ArenaNonMatchdayEventOffer;
  isModActive?: boolean;
  onClose: () => void;
}

export const ArenaEvent3DModal: React.FC<ArenaEvent3DModalProps> = ({
  state,
  offer,
  isModActive = false,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [activePreset, setActivePreset] = useState<ArenaEventCameraPreset['id']>('broadcast');
  const [webglFallback, setWebglFallback] = useState(false);

  const showcaseMatchupId =
    offer.id === 'international_showcase'
      ? (state.lastArenaEventMatchupId ?? 'dallas_houston')
      : undefined;
  const eventConfig = useMemo(
    () => getArenaEvent3DConfig(offer.id, showcaseMatchupId),
    [offer.id, showcaseMatchupId]
  );
  const clubCountry = state.club.country || 'GER';
  const venueSpec = useMemo(
    () => resolveArenaEventStadiumSpec(state, isModActive),
    [
      state.club,
      state.stadiumStyle,
      state.stadiumBlueprintId,
      state.stadiumNamingRights,
      state.stadiumSectionSeating,
      state.stadiumPolicy,
      state.vipHospitality,
      state.stadiumCondition,
      state.totals?.trophies,
      state.trophyHistory?.length,
      isModActive,
    ]
  );
  const stadiumCap = venueSpec.capacity;
  const stadiumName = venueSpec.stadiumName;

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    setActivePreset('broadcast');
  }, [offer.id]);

  const applyCameraPreset = (presetId: ArenaEventCameraPreset['id']) => {
    setActivePreset(presetId);
    const preset = eventConfig.cameraPresets.find((p) => p.id === presetId) || eventConfig.cameraPresets[0];
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (cam && ctrl && preset) {
      cam.position.set(preset.position[0], preset.position[1], preset.position[2]);
      ctrl.target.set(preset.target[0], preset.target[1], preset.target[2]);
      ctrl.update();
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let controls: OrbitControls | null = null;
    let rig: StadiumWebGLSceneRig | null = null;
    let overlay: ArenaEvent3DOverlayHandle | null = null;

    let handleContextLost: ((e: Event) => void) | null = null;
    let consecutiveRenderFailures = 0;

    const cleanupPartialResources = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (renderer && handleContextLost) {
        try {
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
        } catch {
          // ignore
        }
      }
      try {
        overlay?.dispose();
      } catch {
        // ignore
      }
      if (renderer) {
        safeDisposeWebGLRenderer(renderer, {
          scene,
          rig,
          extraDisposables: [controls],
          label: 'ArenaEvent3DModal',
        });
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };

    try {
      const width = Math.max(300, container.clientWidth || 720);
      const height = Math.max(240, container.clientHeight || 420);

      // Use session-cached software WebGL probe (SwiftShader / llvmpipe) to keep rendering crisp and responsive
      const glProbe = probeWebGLSupport();
      if (!glProbe.supported) {
        setWebglFallback(true);
        return undefined;
      }
      const isSoftwareGl = glProbe.isSoftwareGl;

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      if (renderer.getContext()?.isContextLost?.()) {
        cleanupPartialResources();
        setWebglFallback(true);
        return undefined;
      }
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = false;
      renderer.debug.checkShaderErrors = false;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      handleContextLost = (e: Event) => {
        e.preventDefault();
        if (disposed) return;
        disposed = true;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        setWebglFallback(true);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

      scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 420);
      const initialPreset = eventConfig.cameraPresets[0];
      camera.position.set(
        initialPreset.position[0],
        initialPreset.position[1],
        initialPreset.position[2]
      );
      cameraRef.current = camera;

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI * 0.465;
      controls.minPolarAngle = 0.16;
      controls.minDistance = 12;
      controls.maxDistance = 95;
      controls.target.set(
        initialPreset.target[0],
        initialPreset.target[1],
        initialPreset.target[2]
      );
      controls.update();
      controlsRef.current = controls;

      // Build the club's EXACT 3D stadium architecture matching StadiumBowl3D / StadiumWebGL3D
      const {
        iconicStadium,
        regionalStadium,
        effectiveStyle,
        arch,
        vipHospitalityActive,
        stadiumSectionSeating,
        trophiesWon,
        stadiumCondition,
      } = venueSpec;
      const homeKit = resolveEffectiveHomeKitVariant(state.club, isModActive);
      const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

      rig = buildStadiumWebGLScene(
        scene,
        {
          club: state.club,
          capacity: stadiumCap,
          stadiumName,
          arch,
          iconicStadium,
          regionalStadium,
          pitchDesignId: state.pitchDesign || 'emerald_stripe',
          stadiumStyle: effectiveStyle,
          roofType: state.stadiumRoofType,
          roofMaterial: state.stadiumRoofMaterial,
          floodlightType: state.stadiumFloodlightType,
          scoreboardType: state.stadiumScoreboardType,
          stadiumColor: state.stadiumColor,
          stadiumSecondaryColor: state.stadiumSecondaryColor,
          stadiumSeatPattern: state.stadiumSeatPattern,
          ultrasStandingSection: state.ultrasStandingSection,
          stadiumSectionSeating,
          awaySectionAllocationPct: state.awaySectionAllocationPct,
          ultrasSectionAllocationPct: state.ultrasSectionAllocationPct,
          stadiumPolicy: state.stadiumPolicy || 'balanced',
          vipHospitalityActive,
          activeSponsorName:
            state.multiYearSponsor?.brandName ||
            state.stadiumNamingRights?.partnerName ||
            undefined,
          homeKit,
          awayKit: null,
          isModActive,
          trophiesWon,
          stadiumCondition,
        },
        maxAniso
      );

      rig.updateLightingForTimeOfDay(scene, eventConfig.isDaytime);

      // Populate stadium bowl stands to sold-out non-matchday spectacle capacity (~94%)
      // In concerts, seats behind the West-end stage & IMAG wings remain strictly empty!
      const soldOutProfile = computeSeatOccupancyProfile(
        Math.round(stadiumCap * 0.94),
        stadiumCap,
        true
      );
      const behindStageCutoffX =
        offer.id === 'concert_tour'
          ? computeConcertBehindStageCutoffX(rig.dims.pitchHalfX)
          : undefined;
      rig.updateCrowdInPlace({
        seatProfile: soldOutProfile,
        stadiumPolicy: 'balanced',
        emptyBowl: false,
        isMatchdayActive: true,
        opponentColor: eventConfig.accentHex,
        isDaytime: eventConfig.isDaytime,
        isDerby: false,
        excludeSeatsBehindX: behindStageCutoffX,
        nonMatchdayEvent: offer.id,
      });

      const colors = getClubCampusColors(state.club);
      if (offer.id === 'international_showcase') {
        const matchup = getShowcaseMatchupSpec(showcaseMatchupId);
        rig.updateJumbotron({
          homeShort: matchup.home.short,
          awayShort: matchup.away.short,
          userGoals: matchup.score[0],
          oppGoals: matchup.score[1],
          homeColor: matchup.home.primaryHex,
          awayColor: matchup.away.primaryHex,
          isLive: true,
          isGoal: false,
          emptyBowl: false,
        });
      } else if (offer.id === 'esports_festival') {
        rig.updateJumbotron({
          homeShort: 'ALP',
          awayShort: 'OMG',
          userGoals: 2,
          oppGoals: 1,
          homeColor: '#06B6D4',
          awayColor: '#EC4899',
          isLive: true,
          isGoal: false,
          emptyBowl: false,
        });
      } else {
        rig.updateJumbotron({
          homeShort: 'LIVE',
          awayShort: 'TOUR',
          userGoals: 94,
          oppGoals: 100,
          homeColor: '#F43F5E',
          awayColor: '#A855F7',
          isLive: true,
          isGoal: false,
          emptyBowl: false,
        });
      }

      overlay = attachArenaEvent3DOverlay(scene, rig, offer.id, {
        clubName: state.club.name,
        stadiumName,
        primaryHex: colors.primary,
        secondaryHex: colors.secondary,
        maxAnisotropy: maxAniso,
        showcaseMatchupId,
      });

      let behindStageCount = 0;
      if (behindStageCutoffX !== undefined) {
        for (let i = 0; i < rig.layout.count; i++) {
          if (rig.occupiedFlags[i] && rig.layout.x[i] < behindStageCutoffX) {
            behindStageCount++;
          }
        }
      }
      container.setAttribute('data-behind-stage-fans', String(behindStageCount));
      container.setAttribute('data-occupied-fans', String(rig.occupiedCount));
      container.setAttribute('data-webgl-ready', 'true');
      setWebglFallback(false);

      const gl = renderer.getContext();
      const afterDraw = (cb: () => void) => {
        if (!isSoftwareGl || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        gl.flush();
        const poll = () => {
          if (disposed) {
            try {
              gl.deleteSync(sync);
            } catch {
              // ignore
            }
            return;
          }
          const st = gl.clientWaitSync(sync, 0, 0);
          if (st === gl.TIMEOUT_EXPIRED) {
            window.setTimeout(poll, 16);
            return;
          }
          try {
            gl.deleteSync(sync);
          } catch {
            // ignore
          }
          rafId = window.requestAnimationFrame(cb);
        };
        window.setTimeout(poll, 0);
      };

      const startMs = performance.now();
      let lastMs = startMs;

      const tick = () => {
        if (disposed || !renderer || !scene || !controls || !rig || !overlay) return;
        const now = performance.now();
        const tSec = (now - startMs) * 0.001;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) * 0.001));
        lastMs = now;

        controls.update();
        overlay.update(tSec, dt);
        rig.animateCrowdFrame(tSec, true, false, false);
        rig.animateAtmosphereFrame(tSec, dt, {
          emptyBowl: false,
          isMatchdayActive: true,
          isDaytime: eventConfig.isDaytime,
          isLive: true,
          isGoal: false,
          occPct: 94,
          stadiumPolicy: 'balanced',
          allowPyro: false,
          isDerby: false,
          nonMatchdayEvent: offer.id,
        });

        if (safeRenderWebGL(renderer, scene, camera, 'ArenaEvent3DModal')) {
          consecutiveRenderFailures = 0;
        } else {
          consecutiveRenderFailures += 1;
          if (consecutiveRenderFailures >= 3) {
            disposed = true;
            setWebglFallback(true);
            return;
          }
        }
        afterDraw(tick);
      };

      // Render Frame 0 synchronously so modal opens already painted (with football flags/banners hidden)
      overlay.update(0, 0.016);
      rig.animateAtmosphereFrame(0, 0.016, {
        emptyBowl: false,
        isMatchdayActive: true,
        isDaytime: eventConfig.isDaytime,
        isLive: true,
        isGoal: false,
        occPct: 94,
        stadiumPolicy: 'balanced',
        allowPyro: false,
        isDerby: false,
        nonMatchdayEvent: offer.id,
      });
      safeRenderWebGL(renderer, scene, camera, 'ArenaEvent3DModal');
      afterDraw(tick);

      const ro = new ResizeObserver((entries) => {
        if (disposed || !renderer) return;
        for (const entry of entries) {
          if (entry.contentRect.width < 2 || entry.contentRect.height < 2) continue;
          const w = Math.max(280, Math.floor(entry.contentRect.width));
          const h = Math.max(220, Math.floor(entry.contentRect.height));
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }
      });
      ro.observe(container);

      return () => {
        disposed = true;
        ro.disconnect();
        cameraRef.current = null;
        controlsRef.current = null;
        cleanupPartialResources();
      };
    } catch (err) {
      console.warn('[ArenaEvent3DModal] Failed to initialize 3D venue showcase:', err);
      disposed = true;
      cameraRef.current = null;
      controlsRef.current = null;
      cleanupPartialResources();
      setWebglFallback(true);
      return undefined;
    }
  }, [
    offer.id,
    showcaseMatchupId,
    eventConfig,
    venueSpec,
    state.club,
    clubCountry,
    stadiumCap,
    stadiumName,
    isModActive,
    state.pitchDesign,
    state.stadiumRoofType,
    state.stadiumRoofMaterial,
    state.stadiumFloodlightType,
    state.stadiumScoreboardType,
    state.stadiumColor,
    state.stadiumSecondaryColor,
    state.stadiumSeatPattern,
    state.ultrasStandingSection,
    state.awaySectionAllocationPct,
    state.ultrasSectionAllocationPct,
    state.stadiumPolicy,
    state.multiYearSponsor?.brandName,
    state.stadiumNamingRights?.partnerName,
  ]);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={eventConfig.headline}
      data-testid="arena-event-3d-modal"
      data-event-id={offer.id}
      data-showcase-matchup={showcaseMatchupId || ''}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#0B0F1A] text-white rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col">
        {/* Compact Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0F1524] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 border border-slate-600/70"
                style={{ color: eventConfig.accentHex }}
              >
                {eventConfig.badgeLabel}
              </span>
              {offer.id === 'international_showcase' && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                  Lucky Draw
                </span>
              )}
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                {offer.id === 'international_showcase' ? eventConfig.headline : offer.title} · {stadiumName}
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {eventConfig.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 3D venue showcase"
            data-testid="close-arena-event-3d-modal"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Dedicated 3D WebGL Viewport */}
        <div className="relative w-full h-[52vh] min-h-[290px] max-h-[520px] bg-[#070B14] overflow-hidden">
          {webglFallback ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300">
              <i className={`fa-solid ${offer.icon} text-3xl mb-2 text-slate-400`}></i>
              <div className="text-sm font-bold text-white">{eventConfig.headline}</div>
              <div className="text-xs text-slate-400 mt-1 max-w-md">{eventConfig.subtitle}</div>
            </div>
          ) : (
            <div
              ref={mountRef}
              className="w-full h-full cursor-grab active:cursor-grabbing"
              data-testid="arena-event-3d-canvas-host"
            />
          )}

          {/* Solid Bottom Camera Preset Dock (No backdrop-filter over WebGL) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-[#0F172A] border border-slate-700 rounded-xl p-1 shadow-lg max-w-[95%] overflow-x-auto">
            {eventConfig.cameraPresets.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCameraPreset(preset.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A]'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Commercial Impact Footer */}
        <div className="px-4 py-3 bg-[#0F1524] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-4 flex-wrap text-xs">
            <span className="font-mono font-black text-emerald-400 tabular-nums">
              +{formatMoney(offer.revenueK, clubCountry)} Venue Revenue
            </span>
            <span className="font-semibold text-sky-300 tabular-nums">
              +{offer.fanBonus.toLocaleString()} Fans
            </span>
            <span className="text-slate-400 hidden sm:inline">
              {stadiumCap.toLocaleString()} Capacity · Drag to Orbit · Scroll to Zoom
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white hover:bg-slate-200 text-[#0F172A] text-xs font-extrabold transition cursor-pointer"
          >
            Back to Venue
          </button>
        </div>
      </div>
    </div>
  );
};
