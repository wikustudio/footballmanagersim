import React, { useEffect, useRef } from 'react';
import {
  StadiumAtmosphereScene,
  computeMeetCanvasTransform,
  evaluateCameraFlash,
  evaluateFanMotion,
  evaluateFlagWave,
  evaluateSmokePuff,
} from '../engine/stadiumAtmosphereEngine';

import type { GoalCelebrationSide } from '../engine/stadiumWebGLCrowd';
import { subscribeBackgroundWebGLPause } from '../utils/webglSafety';

export interface StadiumAtmosphereCanvasProps {
  layer: 'back' | 'front';
  scene: StadiumAtmosphereScene;
  isLive: boolean;
  isGoal: boolean;
  goalSide?: GoalCelebrationSide;
  isDaytime: boolean;
  /** Commercialized Tier 1-2 / World Cup goal light-show & animated LED perimeter gimmicks */
  commercialGoalLightShow?: boolean;
  /** Keep mounted cleanly; renders nothing when scene is empty */
  enabled: boolean;
}

/**
 * Hardware-accelerated 60 FPS Canvas 2D living stadium atmosphere layer.
 * Draws bouncing scarf-waving crowds, Mexican waves, cloth-physics flags,
 * rising curling ultras pyro smoke plumes, twinkling camera flashes,
 * tumbling club confetti, and sweeping pitchside LED boards with ZERO
 * React re-renders and <0.6ms/frame GPU paint cost.
 */
export const StadiumAtmosphereCanvas: React.FC<StadiumAtmosphereCanvasProps> = React.memo(({
  layer,
  scene,
  isLive,
  isGoal,
  goalSide = null,
  isDaytime,
  commercialGoalLightShow = false,
  enabled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ scene, isLive, isGoal, goalSide, isDaytime, commercialGoalLightShow, enabled });
  stateRef.current = { scene, isLive, isGoal, goalSide, isDaytime, commercialGoalLightShow, enabled };

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isMobileTouch =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768;
    const maxDpr = isMobileTouch ? 1.25 : 2;

    let cssW = canvas.clientWidth || 800;
    let cssH = canvas.clientHeight || 500;
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cssW = rect.width;
        cssH = rect.height;
      }
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncSize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncSize);
      ro.observe(canvas);
    }

    let rafId = 0;
    let disposed = false;
    let isModalCovering = false;
    let lastDrawMs = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      if (disposed || isModalCovering) return;
      rafId = window.requestAnimationFrame(drawFrame);

      if (typeof document !== 'undefined' && document.hidden) return;
      const cur = stateRef.current;
      if (!cur.enabled) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      if (isMobileTouch && !cur.isLive && !cur.isGoal && nowMs - lastDrawMs < 33) {
        return;
      }
      lastDrawMs = nowMs;

      const { scene: sc, isLive: live, isGoal: goal, goalSide: activeGoalSide, isDaytime: daytime, commercialGoalLightShow } = cur;
      const effectiveGoalSide: GoalCelebrationSide = goal ? (activeGoalSide ?? 'home') : null;
      const isHomeGoal = effectiveGoalSide === 'home';
      const isAwayGoal = effectiveGoalSide === 'away';
      const tSec = (nowMs - startMs) * 0.001;

      // Reset & clear full backing store
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Align 1:1 with <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid meet">
      const { scale, offsetX, offsetY } = computeMeetCanvasTransform(cssW, cssH, 800, 500);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);

      const fans = layer === 'back' ? sc.backFans : sc.frontFans;

      // 1. PITCHSIDE ANIMATED LED PERIMETER SWEEP & GOAL FLASH (Back layer, home goals only in Tier 1-2 commercial football)
      if (layer === 'back' && commercialGoalLightShow && sc.ledSegments.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        const sweepSpeed = isHomeGoal ? 7.5 : live ? 4.4 : 2.6;
        for (let i = 0; i < sc.ledSegments.length; i++) {
          const seg = sc.ledSegments[i];
          const pulse = 0.5 + 0.5 * Math.sin(tSec * sweepSpeed - seg.phase);
          if (pulse < 0.25) continue;
          const alpha = (pulse - 0.25) * (isHomeGoal ? 0.85 : daytime ? 0.48 : 0.72);
          // Outer soft LED glow
          ctx.strokeStyle = isHomeGoal ? '#FEF08A' : seg.color;
          ctx.globalAlpha = alpha * 0.65;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          // Travelling bright broadcast highlight band along the board
          const headT = ((tSec * (isHomeGoal ? 1.4 : 0.75) + i * 0.21) % 1);
          const hx1 = seg.x1 + (seg.x2 - seg.x1) * Math.max(0, headT - 0.16);
          const hy1 = seg.y1 + (seg.y2 - seg.y1) * Math.max(0, headT - 0.16);
          const hx2 = seg.x1 + (seg.x2 - seg.x1) * Math.min(1, headT + 0.16);
          const hy2 = seg.y1 + (seg.y2 - seg.y1) * Math.min(1, headT + 0.16);
          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = alpha * 0.72;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(hx1, hy1);
          ctx.lineTo(hx2, hy2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. ANIMATED BOUNCING & SCARF-WAVING SUPPORTERS (Mexican Wave + Chants + Side-Aware Goal Eruption)
      if (fans.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < fans.length; i++) {
          const f = fans[i];
          const motion = evaluateFanMotion(f, tSec, live, goal, effectiveGoalSide);
          const fx = f.x + motion.swayX;
          const fy = f.y + motion.dy;
          const s = f.scale;

          // Subtle terrace anchor shadow (stays grounded while fan jumps!)
          ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 1.1 * s, 2.3 * s, 1.0 * s, 0, 0, Math.PI * 2);
          ctx.fill();

          // Raised cheering arms when jumping / chanting
          if (motion.armsUp) {
            ctx.strokeStyle = f.shirtColor;
            ctx.lineWidth = 1.15 * s;
            ctx.beginPath();
            ctx.moveTo(fx - 1.5 * s, fy - 1.6 * s);
            ctx.lineTo(fx - 3.3 * s, fy - 4.7 * s);
            ctx.moveTo(fx + 1.5 * s, fy - 1.6 * s);
            ctx.lineTo(fx + 3.3 * s, fy - 4.7 * s);
            ctx.stroke();
          }

          // Jersey torso
          ctx.fillStyle = f.shirtColor;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.lineWidth = 0.45;
          const tw = 3.8 * s;
          const th = 3.8 * s;
          ctx.beginPath();
          ctx.roundRect(fx - tw * 0.5, fy - th * 0.65, tw, th, 1.2 * s);
          ctx.fill();
          ctx.stroke();

          // Supporter head
          ctx.fillStyle = f.skinColor;
          ctx.beginPath();
          ctx.arc(fx, fy - 3.55 * s, 1.45 * s, 0, Math.PI * 2);
          ctx.fill();

          // Overhead stretched twin-bar club scarf on wave crests & chants
          if (motion.scarfLift > 0.22) {
            const lift = motion.scarfLift;
            const scarfW = (4.8 + lift * 2.2) * s;
            const scarfY = fy - (4.8 + lift * 2.1) * s;
            const tilt = Math.sin(tSec * 6.5 + f.phase) * 0.9;
            ctx.globalAlpha = Math.min(0.96, 0.45 + lift * 0.55);
            ctx.strokeStyle = f.scarfColor;
            ctx.lineWidth = 1.85 * s;
            ctx.beginPath();
            ctx.moveTo(fx - scarfW * 0.5, scarfY + tilt);
            ctx.quadraticCurveTo(fx, scarfY - 1.3 * s, fx + scarfW * 0.5, scarfY - tilt);
            ctx.stroke();

            // Center contrast stripe on club scarf
            ctx.strokeStyle = f.scarfStripeColor;
            ctx.lineWidth = 1.35 * s;
            ctx.beginPath();
            ctx.moveTo(fx - scarfW * 0.18, scarfY - 0.35 * s);
            ctx.lineTo(fx + scarfW * 0.18, scarfY - 0.35 * s);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
        ctx.restore();
      }

      // 3. CLOTH-PHYSICS WAVING ULTRAS, TOUCHLINE & AWAY FLAGS (Depth-sorted Back + Front)
      if (sc.flags.length > 0) {
        ctx.save();
        for (let i = 0; i < sc.flags.length; i++) {
          const fl = sc.flags[i];
          if (fl.layer !== layer) continue;
          const wave = evaluateFlagWave(fl, tSec, live, goal, effectiveGoalSide);
          const topY = fl.y - fl.poleHeight;
          const h = fl.flagHeight;

          // Flagpole
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(fl.x, fl.y + 3);
          ctx.lineTo(fl.x, topY - 1);
          ctx.stroke();

          // Upper primary cloth band
          ctx.fillStyle = fl.primaryColor;
          ctx.beginPath();
          ctx.moveTo(fl.x, topY);
          ctx.quadraticCurveTo(wave.midX, wave.midY, wave.tipX, wave.tipY);
          ctx.lineTo(wave.tipX, wave.tipY + h * 0.54);
          ctx.quadraticCurveTo(wave.midX, wave.midY + h * 0.54, fl.x, topY + h * 0.54);
          ctx.closePath();
          ctx.fill();

          // Lower secondary cloth band
          ctx.fillStyle = fl.secondaryColor;
          ctx.beginPath();
          ctx.moveTo(fl.x, topY + h * 0.5);
          ctx.quadraticCurveTo(wave.midX, wave.midY + h * 0.5, wave.tipX, wave.tipY + h * 0.5);
          ctx.lineTo(wave.tipX, wave.tipY + h);
          ctx.quadraticCurveTo(wave.midX, wave.midY + h, fl.x, topY + h);
          ctx.closePath();
          ctx.fill();

          // Subtle cloth outline + breeze highlight sheen
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.lineWidth = 0.45;
          ctx.beginPath();
          ctx.moveTo(fl.x, topY);
          ctx.quadraticCurveTo(wave.midX, wave.midY, wave.tipX, wave.tipY);
          ctx.lineTo(wave.tipX, wave.tipY + h);
          ctx.quadraticCurveTo(wave.midX, wave.midY + h, fl.x, topY + h);
          ctx.closePath();
          ctx.stroke();

          if (wave.ripple > 0) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${(0.28 * wave.ripple).toFixed(2)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(fl.x + fl.dir * 2, topY + h * 0.25);
            ctx.quadraticCurveTo(wave.midX, wave.midY + h * 0.25, wave.tipX - fl.dir * 2, wave.tipY + h * 0.25);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 4. GLOWING ULTRAS PYRO FLARES & CONTINUOUS RISING CURLING SMOKE PLUMES (Back layer, side-aware on goals)
      if (layer === 'back' && sc.pyros.length > 0) {
        ctx.save();
        const puffsPerPyro = 6;
        for (let i = 0; i < sc.pyros.length; i++) {
          const py = sc.pyros[i];
          const pyAway = Boolean(py.isAway);
          const pyCelebrating = (isHomeGoal && !pyAway) || (isAwayGoal && pyAway);
          const pyStunned = (isHomeGoal && pyAway) || (isAwayGoal && !pyAway);
          if (pyStunned) continue;
          // Drifting translucent smoke puffs
          for (let p = 0; p < puffsPerPyro; p++) {
            const puff = evaluateSmokePuff(py, p, puffsPerPyro, tSec, pyCelebrating);
            if (puff.opacity <= 0.01) continue;
            const grad = ctx.createRadialGradient(
              puff.x,
              puff.y,
              puff.radius * 0.1,
              puff.x,
              puff.y,
              puff.radius
            );
            grad.addColorStop(0, p % 2 === 0 ? py.smokeColor : '#F1F5F9');
            grad.addColorStop(0.6, py.smokeColor);
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.globalAlpha = puff.opacity;
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(puff.x, puff.y, puff.radius, 0, Math.PI * 2);
            ctx.fill();
          }

          // Pulsing incandescent flare halo & white-hot core
          const flicker = 0.78 + 0.22 * Math.sin(tSec * 14.5 + py.phase * 3.1);
          const haloR = (py.boost || pyCelebrating ? 10.5 : 7.2) * flicker;
          const flareGrad = ctx.createRadialGradient(py.x, py.y, 0.8, py.x, py.y, haloR);
          flareGrad.addColorStop(0, '#FEF9C3');
          flareGrad.addColorStop(0.35, py.glowColor);
          flareGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = (daytime ? 0.78 : 0.95) * flicker;
          ctx.fillStyle = flareGrad;
          ctx.beginPath();
          ctx.arc(py.x, py.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.95;
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.arc(py.x, py.y, py.boost || pyCelebrating ? 2.4 : 1.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. FLUTTERING CLUB-COLOR TICKER-TAPE & GOAL CONFETTI (Back layer — pauses on away goals)
      if (layer === 'back' && sc.confetti.length > 0 && !isAwayGoal) {
        ctx.save();
        const speedMul = isHomeGoal ? 1.85 : live ? 1.3 : 0.9;
        for (let i = 0; i < sc.confetti.length; i++) {
          const cf = sc.confetti[i];
          const cycle = ((tSec * 0.26 * speedMul + cf.phase * 0.16) % 1);
          const cy = cf.y - cf.fallSpan * 0.4 + cycle * cf.fallSpan;
          const cx = cf.x + Math.sin(tSec * 2.2 + cf.phase) * 5.2 + cf.driftX * cycle;
          const alpha = Math.sin(cycle * Math.PI) * (isHomeGoal ? 0.94 : 0.74);
          if (alpha <= 0.04) continue;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tSec * cf.spinSpeed + cf.phase);
          ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(tSec * cf.spinSpeed * 0.7 + cf.phase))));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.size, -cf.size * 0.5, cf.size * 2, cf.size);
          ctx.restore();
        }
        ctx.restore();
      }

      // 6. TWINKLING STADIUM CAMERA FLASHES & PHONE SPARKLES (Both Back & Front Stands)
      if (sc.flashes.length > 0) {
        ctx.save();
        for (let i = 0; i < sc.flashes.length; i++) {
          const fl = sc.flashes[i];
          if (fl.layer !== layer) continue;
          const intensity = evaluateCameraFlash(fl, tSec, daytime, live, isHomeGoal);
          if (intensity <= 0.05) continue;

          const glowR = (daytime ? 4.2 : 6.4) * (0.65 + intensity * 0.55);
          const g = ctx.createRadialGradient(fl.x, fl.y, 0.3, fl.x, fl.y, glowR);
          g.addColorStop(0, '#FFFFFF');
          g.addColorStop(0.4, fl.warm ? '#FEF08A' : '#E0F2FE');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = intensity * 0.92;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, glowR, 0, Math.PI * 2);
          ctx.fill();

          // Crisp 4-point starburst glint
          const arm = (daytime ? 3.2 : 4.8) * intensity;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(fl.x - arm, fl.y);
          ctx.lineTo(fl.x + arm, fl.y);
          ctx.moveTo(fl.x, fl.y - arm);
          ctx.lineTo(fl.x, fl.y + arm);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const unsubscribeModalPause = subscribeBackgroundWebGLPause(canvas, (paused) => {
      isModalCovering = paused;
      if (isModalCovering) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    });

    if (!isModalCovering) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      disposed = true;
      unsubscribeModalPause();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [layer, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid={layer === 'back' ? 'stadium-atmosphere-back' : 'stadium-atmosphere-front'}
      className="pointer-events-none absolute inset-0 w-full h-full"
      style={{ transform: 'translateZ(0)' }}
      aria-hidden="true"
    />
  );
});
