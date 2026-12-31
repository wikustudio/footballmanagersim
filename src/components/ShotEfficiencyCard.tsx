import React, { useEffect, useMemo, useState } from 'react';
import { MatchdayOutcome } from '../types';
import {
  TACTICAL_SYSTEMS,
  buildTacticalOutcomeHeatmap,
} from '../engine/liveSimVisualEngine';

interface ShotEfficiencyCardProps {
  tactic?: string;
  subTick?: number;
  schedule: MatchdayOutcome[];
  upToIdx: number;
  clubOvr: number;
  divisionAvgOvr?: number;
  playedMatchdays: number;
  clubColor?: string;
  onChangeTactic?: () => void;
  onSelectTactic?: (tactic: string) => void;
}

const getHeatColor = (
  intensity: number,
  tint: string,
  glow: string,
  tacticKey: string
): string => {
  if (tacticKey === 'Defensive') {
    // Relaxed, calm low-block palette (cool sky & emerald, never hot red/orange)
    if (intensity >= 0.65) return '#38BDF8';
    if (intensity >= 0.42) return '#10B981';
    if (intensity >= 0.24) return '#0EA5E9';
    return '#047857';
  }
  if (intensity >= 0.78) return glow;
  if (intensity >= 0.52) return tint;
  if (intensity >= 0.30) return '#38BDF8';
  return '#10B981';
};

const TACTIC_SHORT_LABELS: Record<string, string> = {
  'Total Football': 'Total',
  Gegenpressing: 'Press',
  'Tiki-Taka': 'Tiki',
  'Direct Counter': 'Counter',
  Defensive: 'Low',
};

const TACTIC_PITCH_BLUEPRINTS: Record<
  string,
  {
    accent: string;
    nodes: Array<[number, number]>; // [x, y] in 0..100 x 0..62 pitch space (attacking left -> right)
    links: Array<[number, number]>; // indices into nodes
    arrows: Array<[number, number, number, number]>; // [x1, y1, x2, y2] style movement/pressing vectors
  }
> = {
  'Total Football': {
    accent: '#F59E0B',
    // Fluid 4-3-3 with high wingers & overlapping fullbacks
    nodes: [
      [10, 31],
      [25, 11], [22, 24], [22, 38], [25, 51],
      [44, 17], [38, 31], [44, 45],
      [67, 13], [73, 31], [67, 49],
    ],
    links: [
      [1, 5], [2, 6], [3, 6], [4, 7],
      [5, 6], [6, 7], [5, 8], [6, 9], [7, 10],
    ],
    arrows: [
      [27, 11, 54, 9], [27, 51, 54, 53], [67, 13, 81, 21], [67, 49, 81, 41],
    ],
  },
  Gegenpressing: {
    accent: '#FB7185',
    // Aggressive high-line 4-2-3-1 squeezing the opponent's half
    nodes: [
      [13, 31],
      [34, 12], [31, 25], [31, 37], [34, 50],
      [52, 23], [52, 39],
      [67, 13], [66, 31], [67, 49],
      [79, 31],
    ],
    links: [
      [2, 5], [3, 6], [5, 6], [5, 7], [5, 8], [6, 8], [6, 9], [8, 10],
    ],
    arrows: [
      [67, 13, 83, 19], [67, 49, 83, 43], [79, 31, 88, 31], [52, 23, 63, 21],
    ],
  },
  'Tiki-Taka': {
    accent: '#38BDF8',
    // Compact midfield possession triangles in 4-3-3
    nodes: [
      [11, 31],
      [27, 12], [24, 24], [24, 38], [27, 50],
      [41, 31], [49, 20], [49, 42],
      [66, 15], [64, 31], [66, 47],
    ],
    links: [
      [2, 5], [3, 5], [5, 6], [5, 7], [6, 7],
      [6, 9], [7, 9], [6, 8], [7, 10], [8, 9], [9, 10],
    ],
    arrows: [
      [49, 20, 62, 18], [49, 42, 62, 44], [64, 31, 77, 31],
    ],
  },
  'Direct Counter': {
    accent: '#FBBF24',
    // Disciplined mid-block 4-4-2 springing vertical transitions
    nodes: [
      [10, 31],
      [22, 13], [19, 25], [19, 37], [22, 49],
      [38, 14], [35, 25], [35, 37], [38, 48],
      [65, 23], [67, 39],
    ],
    links: [
      [1, 5], [2, 6], [3, 7], [4, 8],
      [6, 7], [5, 9], [8, 10], [9, 10],
    ],
    arrows: [
      [38, 14, 72, 15], [38, 48, 72, 47], [65, 23, 84, 28], [67, 39, 84, 34],
    ],
  },
  Defensive: {
    accent: '#6EE7B7',
    // Deep compact 5-3-2 low block protecting the box
    nodes: [
      [9, 31],
      [19, 11], [17, 21], [15, 31], [17, 41], [19, 51],
      [31, 19], [29, 31], [31, 43],
      [53, 24], [53, 38],
    ],
    links: [
      [1, 2], [2, 3], [3, 4], [4, 5],
      [6, 7], [7, 8], [2, 6], [4, 8], [9, 10],
    ],
    arrows: [
      [31, 19, 44, 18], [31, 43, 44, 44], [53, 24, 68, 26],
    ],
  },
};

export const ShotEfficiencyCard: React.FC<ShotEfficiencyCardProps> = React.memo(({
  tactic = 'Total Football',
  subTick = 0,
  schedule,
  upToIdx,
  clubOvr,
  divisionAvgOvr,
  playedMatchdays,
  onChangeTactic,
}) => {
  // Update heatmap cleanly on matchday / live-sim phase progression without burning idle CPU/GPU every 1.1s
  const effectiveTick = Math.floor(subTick / 2);

  const outcome = useMemo(
    () => buildTacticalOutcomeHeatmap(tactic, clubOvr, schedule, upToIdx, effectiveTick, divisionAvgOvr),
    [tactic, clubOvr, schedule, upToIdx, effectiveTick, divisionAvgOvr]
  );

  const isDefensiveRelaxed = outcome.tacticKey === 'Defensive';
  const blueprint = TACTIC_PITCH_BLUEPRINTS[outcome.tacticKey] || TACTIC_PITCH_BLUEPRINTS['Total Football'];

  return (
    <div
      className="editorial-card p-3.5 xl:p-4 h-full flex flex-col justify-between"
      data-testid="tactical-outcome-card"
      data-tactic={outcome.tacticKey}
      data-heat-posture={isDefensiveRelaxed ? 'relaxed' : 'active'}
    >
      <div className="flex items-start justify-between gap-2 mb-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-xs xl:text-sm font-extrabold text-[#18191F] tracking-tight truncate">
              Tactical Outcome
            </h3>
            <span className="hidden 2xl:inline text-[10px] font-semibold text-[#6B7280] shrink-0">
              · {isDefensiveRelaxed ? 'Low block' : 'Active model'}
            </span>
          </div>
          <p className="text-[11px] font-medium text-[#6B7280] truncate" title={`${outcome.displayName} · ${outcome.styleTag}`}>
            {outcome.styleTag}
          </p>
        </div>

        {onChangeTactic ? (
          <button
            type="button"
            onClick={onChangeTactic}
            className="px-2.5 py-1 rounded-full bg-[#18191F] hover:bg-[#2A2C35] text-white text-[10px] font-bold transition cursor-pointer shrink-0"
          >
            Philosophy
          </button>
        ) : (
          <span className="px-2 py-0.5 rounded-full bg-[#F6F5F1] border border-[#E6E3DC] text-[10px] font-bold text-[#18191F] shrink-0">
            {outcome.tacticKey}
          </span>
        )}
      </div>

      {/* 5-Philosophy Status Strip — Balanced single row, active highlighted */}
      <div
        className="grid grid-cols-5 gap-1 mb-2.5 shrink-0"
        data-testid="tactical-outcome-selector"
      >
        {TACTICAL_SYSTEMS.map((sys) => {
          const active = outcome.tacticKey === sys.key;
          return (
            <button
              key={sys.key}
              type="button"
              disabled={!active}
              aria-disabled={!active}
              data-active={active ? 'true' : 'false'}
              data-testid={`tactic-btn-${sys.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              onClick={active && onChangeTactic ? onChangeTactic : undefined}
              title={
                active
                  ? `Active Philosophy: ${sys.key}`
                  : `${sys.key} locked on summary — open Philosophy to adapt tactical system`
              }
              className={`min-w-0 px-1 py-1 rounded-lg text-[9.5px] font-extrabold text-center truncate transition ${
                active
                  ? 'bg-[#18191F] text-white shadow-xs cursor-pointer'
                  : 'bg-[#F5F3EE] text-[#8A8881] border border-[#E6E3DC] opacity-75 cursor-not-allowed'
              }`}
            >
              {TACTIC_SHORT_LABELS[sys.key] || sys.shortLabel}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] font-medium text-[#8A8881] -mt-1.5 mb-2 text-center truncate shrink-0">
        Locked to club identity · Open Philosophy to adapt
      </p>

      {/* Projected Match Outcome Probability Strip */}
      <div className="mb-2.5 bg-[#F6F5F1] border border-[#EAE6DE] rounded-xl p-2.5 shrink-0">
        <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1.5 tabular-nums">
          <span className="text-emerald-700">Win {outcome.winProb}%</span>
          <span className="text-[#6B7280]">Draw {outcome.drawProb}%</span>
          <span className="text-rose-700">Loss {outcome.lossProb}%</span>
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-[#E6E3DC]">
          <div
            className="h-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${outcome.winProb}%` }}
          />
          <div
            className="h-full bg-amber-400 transition-all duration-500"
            style={{ width: `${outcome.drawProb}%` }}
          />
          <div
            className="h-full bg-rose-500 transition-all duration-500"
            style={{ width: `${outcome.lossProb}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#6B7280] mt-1.5 tabular-nums">
          <span className="truncate">{outcome.styleTag}</span>
          <span className="font-extrabold text-[#18191F] shrink-0">xGD {outcome.expectedGoalDiff}</span>
        </div>
      </div>

      {/* Full-Pitch Fluctuating Spatial Tactical Heatmap + Formation Blueprint */}
      <div
        className="w-full rounded-xl overflow-hidden border border-[#1E6E3E]/40 bg-[#1D6B3D] mb-2.5 relative flex-1 min-h-[144px]"
        data-testid="tactical-heatmap-svg"
      >
        <svg
          viewBox="0 0 100 62"
          preserveAspectRatio="none"
          className="w-full aspect-[100/62] max-h-44 lg:max-h-none lg:aspect-auto lg:absolute lg:inset-0 lg:h-full block"
        >
          <defs>
            <clipPath id="tacticalPitchClip">
              <rect x="0" y="0" width="100" height="62" />
            </clipPath>
            <radialGradient id="heatGradHot" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={outcome.heatGlow} stopOpacity="0.95" />
              <stop offset="55%" stopColor={outcome.heatTint} stopOpacity="0.60" />
              <stop offset="100%" stopColor={outcome.heatTint} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="heatGradWarm" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={outcome.heatTint} stopOpacity="0.88" />
              <stop offset="60%" stopColor={outcome.heatTint} stopOpacity="0.42" />
              <stop offset="100%" stopColor={outcome.heatTint} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="heatGradSky" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.84" />
              <stop offset="58%" stopColor="#0EA5E9" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="heatGradCool" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.68" />
              <stop offset="60%" stopColor="#059669" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0" />
            </radialGradient>
            <marker
              id="tacticalArrowHead"
              viewBox="0 0 6 6"
              refX="5"
              refY="3"
              markerWidth="3.6"
              markerHeight="3.6"
              orient="auto-start-reverse"
            >
              <path d="M0,0.5 L5.5,3 L0,5.5 Z" fill="rgba(255,255,255,0.88)" />
            </marker>
          </defs>

          <g clipPath="url(#tacticalPitchClip)">
            {/* Mowed Turf Stripes */}
            <rect x="0" y="0" width="100" height="62" fill="#1D6B3D" />
            {[14, 34, 54, 74].map((x) => (
              <rect key={x} x={x} y="0" width="10" height="62" fill="#185E35" />
            ))}

            {/* Soft Radial-Gradient Spatial Heat Blobs (Zero CPU feGaussianBlur Convolution) */}
            <g>
              {outcome.zones.map((z) => {
                const py = 5 + (z.row + 0.5) * (52 / 4);
                const px = 5 + (z.col + 0.5) * (90 / 6);
                const radius = (isDefensiveRelaxed ? 10.5 : 11.2) + z.intensity * (isDefensiveRelaxed ? 10 : 12);
                const maxOp = isDefensiveRelaxed ? 0.80 : 0.94;
                const fillGrad = isDefensiveRelaxed
                  ? z.intensity >= 0.45
                    ? 'url(#heatGradSky)'
                    : 'url(#heatGradCool)'
                  : z.intensity >= 0.72
                  ? 'url(#heatGradHot)'
                  : z.intensity >= 0.48
                  ? 'url(#heatGradWarm)'
                  : z.intensity >= 0.28
                  ? 'url(#heatGradSky)'
                  : 'url(#heatGradCool)';
                return (
                  <circle
                    key={z.id}
                    cx={px}
                    cy={py}
                    r={radius}
                    fill={fillGrad}
                    opacity={Math.min(maxOp, 0.22 + z.intensity * (isDefensiveRelaxed ? 0.56 : 0.72))}
                  />
                );
              })}
            </g>
          </g>

          {/* Crisp Pitch Markings Over Heat Layer */}
          <rect x="5" y="5" width="90" height="52" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.7" />
          <line x1="50" y1="5" x2="50" y2="57" stroke="rgba(255,255,255,0.75)" strokeWidth="0.6" />
          <circle cx="50" cy="31" r="8.5" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.6" />
          <circle cx="50" cy="31" r="0.8" fill="#FFFFFF" />

          {/* Left Penalty Box */}
          <rect x="5" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.65" />
          <rect x="5" y="23" width="5" height="16" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.65" />
          <rect x="3" y="26" width="2" height="10" fill="rgba(255,255,255,0.28)" stroke="#FFFFFF" strokeWidth="0.7" />

          {/* Right Penalty Box */}
          <rect x="81" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.65" />
          <rect x="90" y="23" width="5" height="16" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.65" />
          <rect x="95" y="26" width="2" height="10" fill="rgba(255,255,255,0.28)" stroke="#FFFFFF" strokeWidth="0.7" />

          {/* Passing Triangles / Shape Connections */}
          <g data-testid="tactical-shape-links" opacity="0.58">
            {blueprint.links.map(([aIdx, bIdx]) => {
              const a = blueprint.nodes[aIdx];
              const b = blueprint.nodes[bIdx];
              if (!a || !b) return null;
              return (
                <line
                  key={`link-${aIdx}-${bIdx}`}
                  x1={a[0]}
                  y1={a[1]}
                  x2={b[0]}
                  y2={b[1]}
                  stroke="rgba(255,255,255,0.82)"
                  strokeWidth="0.55"
                  strokeDasharray="1.6 1.4"
                />
              );
            })}
          </g>

          {/* Style Movement & Pressing Vectors */}
          <g data-testid="tactical-style-vectors" opacity="0.9">
            {blueprint.arrows.map(([x1, y1, x2, y2], idx) => (
              <line
                key={`vec-${idx}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(255,255,255,0.88)"
                strokeWidth="0.7"
                markerEnd="url(#tacticalArrowHead)"
              />
            ))}
          </g>

          {/* 11-Player Tactical Formation Nodes */}
          <g data-testid="tactical-formation-nodes">
            {blueprint.nodes.map(([nx, ny], idx) => {
              const isGk = idx === 0;
              return (
                <g key={`node-${idx}`}>
                  <circle
                    cx={nx}
                    cy={ny}
                    r={isGk ? 2.15 : 1.95}
                    fill={isGk ? '#FFFFFF' : blueprint.accent}
                    fillOpacity="0.95"
                    stroke="#0F3E23"
                    strokeWidth="0.65"
                  />
                  <circle
                    cx={nx}
                    cy={ny}
                    r={isGk ? 2.85 : 2.65}
                    fill="none"
                    stroke="rgba(255,255,255,0.5)"
                    strokeWidth="0.35"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* 3 Tactical Output Index Tiles */}
      <div className="grid grid-cols-3 gap-1.5">
        <div
          title="Tactical attacking threat index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-2 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Attack</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.attackIndex}</div>
          <div className="text-[10px] font-medium text-[#6B7280] truncate">
            <span className="lg:inline xl:hidden">Style</span>
            <span className="hidden xl:inline">Style idx</span>
          </div>
        </div>
        <div
          title="Tactical pressing tempo index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-2 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Press</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.pressIntensity}</div>
          <div className="text-[10px] font-medium text-[#6B7280] truncate">
            <span className="lg:inline xl:hidden">Tempo</span>
            <span className="hidden xl:inline">Press idx</span>
          </div>
        </div>
        <div
          title="Tactical compactness & ball control index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-2 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Control</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.controlIndex}</div>
          <div className="text-[10px] font-medium text-[#6B7280] truncate">
            <span className="lg:inline xl:hidden">Shape</span>
            <span className="hidden xl:inline">Shape idx</span>
          </div>
        </div>
      </div>
    </div>
  );
});
