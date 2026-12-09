import React, { useEffect, useMemo, useState } from 'react';
import { ClubKitVariant, MatchdayOutcome, MatchPhase } from '../types';
import {
  PitchPlayerNode,
  ShootoutChoreographyState,
  computeLiveMatchChoreography,
  getMatchPhaseForOutcome,
} from '../engine/liveSimVisualEngine';
import { StadiumOrbitState } from '../engine/stadiumOrbitCamera';

const SKIN_TONES = ['#F3C998', '#E0AA7A', '#C68652', '#8D5524', '#F8D9B8'];

export interface NightFlashSpot {
  u: number;
  v: number;
  z: number;
}

export interface JumbotronOverlaySpec {
  kind: 'pro' | 'amateur';
  x: number;
  y: number;
  userGoals: number;
  oppGoals: number;
  awayColor: string;
}

export interface StadiumLivePitchLayerProps {
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  isLive: boolean;
  isDaytime: boolean;
  occPct: number;
  subTick: number;
  forcedMatchPhase?: MatchPhase;
  currentOutcome?: MatchdayOutcome | null;
  tacticLabel: string;
  shootoutState?: ShootoutChoreographyState | null;
  homePrimary: string;
  homeSecondary: string;
  homeKit?: ClubKitVariant | null;
  awayPrimary: string;
  awaySecondary: string;
  awayKit?: ClubKitVariant | null;
  project: (u: number, v: number, z?: number) => { x: number; y: number };
  orbitRef: React.RefObject<StadiumOrbitState>;
  nightFlashSpots: NightFlashSpot[];
  jumbotronOverlay?: JumbotronOverlaySpec | null;
}

export const StadiumLivePitchLayer: React.FC<StadiumLivePitchLayerProps> = React.memo(({
  emptyBowl,
  isMatchdayActive,
  isLive,
  isDaytime,
  occPct,
  subTick,
  forcedMatchPhase,
  currentOutcome,
  tacticLabel,
  shootoutState,
  homePrimary,
  homeSecondary,
  homeKit,
  awayPrimary,
  awaySecondary,
  awayKit,
  project,
  orbitRef,
  nightFlashSpots,
  jumbotronOverlay,
}) => {
  const [idleTick, setIdleTick] = useState(0);

  // Isolated idle warm-up ticker: ONLY re-renders this featherweight ~40-node pitch overlay (<0.5ms),
  // NEVER touching the heavy 3D stadium architecture or spectator layers underneath!
  useEffect(() => {
    if (emptyBowl || isLive) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const orb = orbitRef.current;
      if (orb && (orb.isInteracting || orb.isAutoSpinning)) return;
      setIdleTick((t) => (t + 1) % 48);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [emptyBowl, isLive, orbitRef]);

  const effectiveTick = isLive ? subTick : idleTick;

  const matchPhase: MatchPhase = useMemo(
    () =>
      forcedMatchPhase ??
      getMatchPhaseForOutcome(currentOutcome, Math.floor(effectiveTick / 3), isLive),
    [forcedMatchPhase, currentOutcome, effectiveTick, isLive]
  );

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

  const showPitchPlayers = !emptyBowl && isMatchdayActive;
  if (!showPitchPlayers && !jumbotronOverlay) return null;

  const renderPlayerSprite = (p: PitchPlayerNode, idx: number, side: 'home' | 'away') => {
    const pt = project(p.u, p.v, p.z);
    const isHome = side === 'home';
    const jerseyCol = p.gk
      ? isHome
        ? '#F59E0B'
        : '#38BDF8'
      : isHome
      ? homeKit?.primaryColor || homePrimary
      : awayKit?.primaryColor || awayPrimary;
    const trimCol = p.gk
      ? isHome
        ? '#FEF3C7'
        : '#E0F2FE'
      : isHome
      ? homeKit?.secondaryColor || homeSecondary
      : awayKit?.secondaryColor || awaySecondary;
    const shortsCol = p.gk
      ? '#1E293B'
      : isHome && homeKit?.shortsColor
      ? homeKit.shortsColor
      : !isHome && awayKit?.shortsColor
      ? awayKit.shortsColor
      : trimCol === jerseyCol
      ? '#FFFFFF'
      : trimCol;
    const skinCol = SKIN_TONES[(idx * (isHome ? 3 : 5) + (isHome ? 0 : 1)) % SKIN_TONES.length];
    const showRaisedArms = p.pose === 'arms_up' || p.pose === 'shooting' || p.pose === 'diving';
    const stridePhase = (effectiveTick + idx) % 2 === 0 ? 1 : -1;
    const legOffset = p.pose === 'sprinting' ? 1.8 * stridePhase : 1.0 * stridePhase;
    const bodyTilt =
      p.pose === 'diving'
        ? isHome
          ? -34
          : 34
        : p.pose === 'tackling'
        ? isHome
          ? 42
          : -42
        : p.pose === 'sprinting'
        ? isHome
          ? 8
          : -8
        : 0;

    return (
      <g
        key={`${side}-p-${idx}`}
        transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}
        style={{
          transform: `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`,
          transition: isLive ? 'transform 0.36s linear' : 'transform 1.5s ease-in-out',
        }}
        data-testid={`live-player-${side}-${idx}`}
        data-player-role={p.role}
        data-player-pose={p.pose}
      >
        {p.hasSpotlight && (
          <ellipse cx="0" cy="3.2" rx="13.5" ry="7.2" fill="url(#livePlayerSpotlightGrad)" />
        )}

        {/* Ground Shadow */}
        <ellipse
          cx="0"
          cy="4.4"
          rx={p.pose === 'diving' || p.pose === 'tackling' ? '6.6' : '4.4'}
          ry="2.0"
          fill="rgba(0,0,0,0.38)"
        />

        <g transform={bodyTilt !== 0 ? `rotate(${bodyTilt} 0 1)` : undefined}>
          {/* Running Legs & Boots */}
          <line
            x1="-1.4"
            y1="2.2"
            x2={p.pose === 'tackling' ? -4.8 : -1.6 - legOffset * 0.5}
            y2={p.pose === 'tackling' ? 4.8 : 4.4 + legOffset * 0.35}
            stroke={skinCol}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="1.4"
            y1="2.2"
            x2={p.pose === 'tackling' ? 5.2 : 1.6 + legOffset * 0.5}
            y2={p.pose === 'tackling' ? 3.4 : 4.4 - legOffset * 0.35}
            stroke={skinCol}
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Raised Cheering / GK / Shooting Arms */}
          {showRaisedArms && (
            <>
              <line
                x1="-2.6"
                y1="-3.6"
                x2="-5.8"
                y2="-9.8"
                stroke={jerseyCol}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <line
                x1="2.6"
                y1="-3.6"
                x2="5.8"
                y2="-9.8"
                stroke={jerseyCol}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Shorts / Lower Body */}
          <rect
            x="-3.0"
            y="-0.6"
            width="6.0"
            height="4.4"
            rx="2.0"
            fill={shortsCol}
            stroke="rgba(15,23,42,0.45)"
            strokeWidth="0.6"
          />

          {/* Jersey Torso */}
          <rect
            x="-3.6"
            y="-6.2"
            width="7.2"
            height="6.8"
            rx="3.1"
            fill={jerseyCol}
            stroke={trimCol}
            strokeWidth="1.15"
          />

          {/* Player Head */}
          <circle
            cx="0"
            cy="-8.4"
            r="2.55"
            fill={skinCol}
            stroke="rgba(15,23,42,0.5)"
            strokeWidth="0.55"
          />
        </g>
      </g>
    );
  };

  const b = project(choreo.ball.u, choreo.ball.v, choreo.ball.z);
  const bShadow = project(choreo.ball.u, choreo.ball.v, 0);

  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
      style={{ transform: 'translateZ(0)' }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="livePlayerSpotlightGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE047" stopOpacity="0.62" />
          <stop offset="65%" stopColor="#FDE047" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
        </radialGradient>
      </defs>

      {showPitchPlayers && (
      <g
        data-testid="live-match-players"
        data-formation={choreo.formationCode}
        data-phase={choreo.phase}
        data-play-pattern={choreo.playPattern}
      >
        {/* Tactical Pass, Run & Press Links */}
        {choreo.tacticalLinks.length > 0 && (
          <g data-testid="tactical-pitch-links" opacity="0.88">
            {choreo.tacticalLinks.map((lnk, idx) => {
              const pA = project(lnk.fromU, lnk.fromV, 0.8);
              const pB = project(lnk.toU, lnk.toV, 0.8);
              const stroke =
                lnk.kind === 'pass'
                  ? 'rgba(255,255,255,0.78)'
                  : lnk.kind === 'press'
                  ? '#F59E0B'
                  : '#6EE7B7';
              const dash =
                lnk.kind === 'pass'
                  ? '4 3'
                  : lnk.kind === 'press'
                  ? '2 2.5'
                  : '6 3';
              return (
                <g key={`tlink-${idx}`}>
                  <line
                    x1={pA.x.toFixed(1)}
                    y1={pA.y.toFixed(1)}
                    x2={pB.x.toFixed(1)}
                    y2={pB.y.toFixed(1)}
                    stroke={stroke}
                    strokeWidth={lnk.kind === 'pass' ? '1.35' : '1.15'}
                    strokeDasharray={dash}
                    strokeLinecap="round"
                  />
                  <circle cx={pB.x.toFixed(1)} cy={pB.y.toFixed(1)} r="1.9" fill={stroke} />
                </g>
              );
            })}
          </g>
        )}

        {/* Active Duel / Pressing / Penalty Ring */}
        {choreo.duelRing && (() => {
          const dr = choreo.duelRing;
          const c = project(dr.u, dr.v, 0.3);
          const ringCol =
            dr.kind === 'save'
              ? '#38BDF8'
              : dr.kind === 'tackle'
              ? '#F59E0B'
              : dr.kind === 'penalty'
              ? '#FDE047'
              : '#34D399';
          return (
            <g data-testid="pitch-duel-ring" data-duel-kind={dr.kind}>
              <ellipse
                cx={c.x.toFixed(1)}
                cy={(c.y + 2).toFixed(1)}
                rx="22"
                ry="11"
                fill={ringCol}
                fillOpacity="0.14"
                stroke={ringCol}
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <ellipse
                cx={c.x.toFixed(1)}
                cy={(c.y + 2).toFixed(1)}
                rx="13.5"
                ry="6.8"
                fill="none"
                stroke={ringCol}
                strokeWidth="1.2"
                strokeOpacity="0.82"
              />
            </g>
          );
        })()}

        {/* 3D Curved Shot Trajectory & Ball Trail */}
        {choreo.shotTrajectory && (() => {
          const st = choreo.shotTrajectory;
          const pFrom = project(st.fromU, st.fromV, st.fromZ);
          const pCtrl = project(st.ctrlU, st.ctrlV, st.ctrlZ);
          const pTo = project(st.toU, st.toV, st.toZ);
          const pGroundEnd = project(st.toU, st.toV, 0);
          const trail1 = project(
            st.fromU * 0.65 + st.toU * 0.35,
            st.fromV * 0.65 + st.toV * 0.35,
            st.ctrlZ * 0.65
          );
          const trail2 = project(
            st.fromU * 0.3 + st.toU * 0.7,
            st.fromV * 0.3 + st.toV * 0.7,
            st.ctrlZ * 0.85
          );
          const arcStroke = st.isGoal ? '#34D399' : '#FDE047';
          return (
            <g data-testid="shot-trajectory-arc">
              <line
                x1={pFrom.x}
                y1={pFrom.y}
                x2={pGroundEnd.x}
                y2={pGroundEnd.y}
                stroke="rgba(15,23,42,0.28)"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <path
                d={`M ${pFrom.x.toFixed(1)} ${pFrom.y.toFixed(1)} Q ${pCtrl.x.toFixed(1)} ${pCtrl.y.toFixed(1)} ${pTo.x.toFixed(1)} ${pTo.y.toFixed(1)}`}
                fill="none"
                stroke={arcStroke}
                strokeWidth="3.8"
                strokeOpacity="0.26"
                strokeLinecap="round"
              />
              <path
                d={`M ${pFrom.x.toFixed(1)} ${pFrom.y.toFixed(1)} Q ${pCtrl.x.toFixed(1)} ${pCtrl.y.toFixed(1)} ${pTo.x.toFixed(1)} ${pTo.y.toFixed(1)}`}
                fill="none"
                stroke={arcStroke}
                strokeWidth="1.9"
                strokeDasharray={st.isGoal ? undefined : '5 3'}
                strokeLinecap="round"
              />
              <circle cx={trail1.x} cy={trail1.y} r="2.0" fill="#FFFFFF" opacity="0.45" />
              <circle cx={trail2.x} cy={trail2.y} r="2.8" fill="#FFFFFF" opacity="0.72" />
            </g>
          );
        })()}

        {/* Goal-Net Impact Ripple & Celebration Touchline Glow */}
        {choreo.ball.inNet && (() => {
          const netPt = project(choreo.ball.u, choreo.ball.v, choreo.ball.z);
          const celebCornerPt = project(choreo.scoringSide === 'home' ? 168 : -168, 52, 0);
          return (
            <g data-testid="goal-celebration-fx">
              <circle cx={netPt.x} cy={netPt.y} r="22" fill="#10B981" opacity="0.32" />
              <circle
                cx={netPt.x}
                cy={netPt.y}
                r="12"
                fill="none"
                stroke="#A7F3D0"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <circle
                cx={celebCornerPt.x}
                cy={celebCornerPt.y}
                r="26"
                fill={choreo.scoringSide === 'home' ? homePrimary : awayPrimary}
                opacity="0.24"
              />
            </g>
          );
        })()}

        {/* Smoothly Interpolated 11v11 Stylized 3D Players */}
        {choreo.homePlayers.map((p, idx) => renderPlayerSprite(p, idx, 'home'))}
        {choreo.awayPlayers.map((p, idx) => renderPlayerSprite(p, idx, 'away'))}

        {/* Smoothly Interpolated Match Ball */}
        <g
          data-testid="live-match-ball"
          data-in-net={choreo.ball.inNet ? 'true' : 'false'}
          transform={`translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)})`}
          style={{
            transform: `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`,
            transition: isLive ? 'transform 0.36s linear' : 'transform 1.5s ease-in-out',
          }}
        >
          <ellipse
            cx={bShadow.x - b.x}
            cy={bShadow.y - b.y + 3.2}
            rx="3.5"
            ry="1.4"
            fill="rgba(0,0,0,0.42)"
          />
          {choreo.ball.inNet && <circle cx="0" cy="0" r="6.8" fill="#FDE047" opacity="0.48" />}
          <circle cx="0" cy="0" r="3.9" fill="#FFFFFF" stroke="#18191F" strokeWidth="1.25" />
        </g>
      </g>
      )}

      {/* Live Jumbotron / Amateur Scoreboard Dynamic Digits (Rendered on Layer 2 so Layer 1 Stadium SVG stays 100% GPU-cached during live sim) */}
      {jumbotronOverlay && (
        <g pointerEvents="none">
          {jumbotronOverlay.kind === 'pro' ? (
            <>
              <rect
                x={jumbotronOverlay.x + 19}
                y={jumbotronOverlay.y - 8}
                width="3"
                height="16"
                rx="1"
                fill={jumbotronOverlay.awayColor}
              />
              <text
                x={jumbotronOverlay.x}
                y={jumbotronOverlay.y - 1.5}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="8.2"
                fontWeight="900"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {emptyBowl ? 'READY' : `${jumbotronOverlay.userGoals} - ${jumbotronOverlay.oppGoals}`}
              </text>
              <text
                x={jumbotronOverlay.x}
                y={jumbotronOverlay.y + 6.2}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isLive ? '#34D399' : '#94A3B8'}
                fontSize="4.2"
                fontWeight="800"
                letterSpacing="0.8"
              >
                {emptyBowl ? 'STADIUM' : isLive ? 'LIVE' : 'MATCHDAY'}
              </text>
            </>
          ) : (
            <text
              x={jumbotronOverlay.x}
              y={jumbotronOverlay.y - 0.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#F8FAFC"
              fontSize="6.2"
              fontWeight="900"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {emptyBowl ? 'PITCH' : `${jumbotronOverlay.userGoals} - ${jumbotronOverlay.oppGoals}`}
            </text>
          )}
        </g>
      )}

      {/* Night Match Crowd Camera Flashes (Kept on Lightweight Dynamic Layer so Static Stadium SVG stays GPU-Cached) */}
      {showPitchPlayers && !isDaytime && occPct >= 30 && nightFlashSpots.length > 0 && (
        <g data-testid="crowd-night-flashes" pointerEvents="none">
          {nightFlashSpots.map((fl, fIdx) => {
            const pt = project(fl.u, fl.v, fl.z);
            const activePulse = (effectiveTick + fIdx * 3) % 5 === 0 || matchPhase === 'goal';
            return (
              <g key={`flash-${fIdx}`} opacity={activePulse ? 0.92 : 0.25}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={activePulse ? '3.4' : '1.4'}
                  fill="#FEF9C3"
                  opacity="0.35"
                />
                <circle cx={pt.x} cy={pt.y} r={activePulse ? '1.35' : '0.85'} fill="#FFFFFF" />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
});
