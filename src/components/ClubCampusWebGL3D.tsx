import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Club, PitchDesignId } from '../types';
import { HqScaleSpec } from '../engine/campusAndBowlGeometry';
import {
  CampusWebGLSceneRig,
  buildCommercialHQWebGLScene,
  buildTrainingPitchWebGLScene,
} from '../engine/campusWebGLBuilder';

export interface ClubCampusWebGL3DProps {
  sceneKind: 'training' | 'hq';
  club: Club;
  pitchDesignId?: PitchDesignId;
  academyLevel: number;
  medicalLevel: number;
  activeTactic: string;
  hqSpec: HqScaleSpec;
  commercialLevel: number;
  valuationLabel: string;
  revenueLabel: string;
  isPublic: boolean;
  camIdx: 0 | 1 | 2;
  isDaytime: boolean;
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

function getCampusCameraPreset(
  sceneKind: 'training' | 'hq',
  camIdx: 0 | 1 | 2,
  commercialLevel: number
): { pos: THREE.Vector3; target: THREE.Vector3; zoom: number } {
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

export const ClubCampusWebGL3D: React.FC<ClubCampusWebGL3DProps> = React.memo((props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CampusWebGLSceneRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const camRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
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

  const structuralKey = [
    props.sceneKind,
    props.club.id,
    props.club.name,
    props.club.color,
    props.pitchDesignId || 'default',
    props.sceneKind === 'training' ? `${props.academyLevel}:${props.medicalLevel}:${props.activeTactic}` : '',
    props.sceneKind === 'hq' ? `${props.commercialLevel}:${props.isPublic ? 'plc' : 'priv'}:${props.valuationLabel}` : '',
  ].join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const testCanvas = document.createElement('canvas');
    const probeGl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!probeGl) return;
    const isSoftwareGl = detectSoftwareWebGL(probeGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
        stencil: false,
      });
    } catch {
      return;
    }

    const isMobileTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileTouch ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const initW = Math.max(1, container.clientWidth || 640);
    const initH = Math.max(1, container.clientHeight || 360);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = isMobileTouch ? 'pan-y' : 'none';
    renderer.domElement.setAttribute('data-campus-webgl', liveRef.current.sceneKind);
    renderer.domElement.setAttribute('data-software-gl', isSoftwareGl ? 'true' : 'false');

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Subtle studio PMREM reflections for architectural glass & metallic surfaces
    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        pmrem.dispose();
      } catch {
        // Non-fatal fallback without PMREM
      }
    }

    const initial = liveRef.current;
    let rig: CampusWebGLSceneRig;
    try {
      rig =
        initial.sceneKind === 'training'
          ? buildTrainingPitchWebGLScene(scene, {
              club: initial.club,
              pitchDesignId: initial.pitchDesignId,
              academyLevel: initial.academyLevel,
              medicalLevel: initial.medicalLevel,
              activeTactic: initial.activeTactic,
            })
          : buildCommercialHQWebGLScene(scene, {
              club: initial.club,
              hqSpec: initial.hqSpec,
              commercialLevel: initial.commercialLevel,
              valuationLabel: initial.valuationLabel,
              revenueLabel: initial.revenueLabel,
              isPublic: initial.isPublic,
            });
    } catch (err) {
      console.warn('[ClubCampusWebGL3D] Scene build failed:', err);
      envRT?.dispose();
      renderer.dispose();
      return;
    }
    rigRef.current = rig;
    rig.updateLightingForTimeOfDay(scene, initial.isDaytime);

    // Orthographic Architectural Camera matching StadiumWebGL3D
    const frustumHalf = initial.sceneKind === 'hq' ? 16.5 + initial.commercialLevel * 1.15 : 16.2;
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

    const handleControlStart = () => {
      transitionRef.current.active = false;
    };
    controls.addEventListener('start', handleControlStart);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.round(entry.contentRect.width));
      const h = Math.max(1, Math.round(entry.contentRect.height));
      const a = w / h;
      renderer.setSize(w, h, false);
      cam.left = -frustumHalf * a;
      cam.right = frustumHalf * a;
      cam.top = frustumHalf;
      cam.bottom = -frustumHalf;
      cam.updateProjectionMatrix();
    });
    resizeObserver.observe(container);

    // Pause animation loop offscreen or when tab is hidden
    let isVisible = true;
    let isDocHidden = typeof document !== 'undefined' && document.hidden;
    let disposed = false;
    let rafId = 0;
    let syncTimerId = 0;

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

    const gl = renderer.getContext();
    const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? gl : null;
    const afterDraw = (nextTick: () => void) => {
      if (disposed || !isVisible || isDocHidden) return;
      if (isSoftwareGl && gl2) {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          syncTimerId = window.setTimeout(() => {
            if (!disposed) rafId = requestAnimationFrame(nextTick);
          }, 90);
          return;
        }
        gl2.flush();
        const poll = () => {
          if (disposed) {
            gl2.deleteSync(sync);
            return;
          }
          const status = gl2.clientWaitSync(sync, 0, 0);
          if (status === gl2.TIMEOUT_EXPIRED) {
            syncTimerId = window.setTimeout(poll, 16);
          } else {
            gl2.deleteSync(sync);
            syncTimerId = window.setTimeout(() => {
              if (!disposed && isVisible && !isDocHidden) rafId = requestAnimationFrame(nextTick);
            }, 60);
          }
        };
        syncTimerId = window.setTimeout(poll, 16);
      } else {
        rafId = requestAnimationFrame(nextTick);
      }
    };

    let lastTime = performance.now();
    let elapsedSec = 0;

    const tick = () => {
      if (disposed || !isVisible || isDocHidden) return;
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
      rig.animateFrame(elapsedSec, dt, liveRef.current.isDaytime);
      renderer.render(scene, cam);
      afterDraw(tick);
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const nowVis = entries.some((e) => e.isIntersecting);
        if (nowVis !== isVisible) {
          isVisible = nowVis;
          if (isVisible && !isDocHidden && !disposed) {
            lastTime = performance.now();
            tick();
          } else {
            stopLoop();
          }
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      isDocHidden = document.hidden;
      if (!isDocHidden && isVisible && !disposed) {
        lastTime = performance.now();
        tick();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
    };
    const handleContextRestored = () => {
      setContextRestoreSeq((s) => s + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Synchronous frame 0 for immediate paint
    tick();

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      controls.dispose();
      rig.dispose();
      envRT?.dispose();
      renderer.dispose();
      rigRef.current = null;
      sceneRef.current = null;
      camRef.current = null;
      controlsRef.current = null;
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [structuralKey, contextRestoreSeq]);

  // Zero-teardown Day/Night update
  useEffect(() => {
    if (rigRef.current && sceneRef.current) {
      rigRef.current.updateLightingForTimeOfDay(sceneRef.current, props.isDaytime);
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

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative"
      data-testid={`campus-webgl-${props.sceneKind}`}
      data-time-of-day={props.isDaytime ? 'day' : 'night'}
    />
  );
});

ClubCampusWebGL3D.displayName = 'ClubCampusWebGL3D';
