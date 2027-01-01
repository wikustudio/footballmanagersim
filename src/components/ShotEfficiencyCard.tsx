import React, { useMemo } from 'react';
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
  opponentName?: string;
  opponentOvr?: number;
  isHome?: boolean;
  isLive?: boolean;
  liveGoalDiff?: number;
  onChangeTactic?: () => void;
  onSelectTactic?: (tactic: string) => void;
}

const TACTIC_SHORT_LABELS: Record<string, string> = {
  'Total Football': 'Total',
  Gegenpressing: 'Press',
  'Tiki-Taka': 'Tiki',
  'Direct Counter': 'Counter',
  Defensive: 'Low',
};

interface TacticalNodeSpec {
  x: number;
  y: number;
  role: string;
}

interface TacticalCurveSpec {
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  x2: number;
  y2: number;
}

const TACTIC_PITCH_BLUEPRINTS: Record<
  string,
  {
    accent: string;
    nodes: TacticalNodeSpec[];
    links: Array<[number, number]>;
    curves: TacticalCurveSpec[];
    focusBox: { x: number; y: number; w: number; h: number; label: string };
  }
> = {
  'Total Football': {
    accent: '#F59E0B',
    // Fluid 4-3-3 with overlapping fullbacks & inverted wingers
    nodes: [
      { x: 10, y: 31, role: 'GK' },
      { x: 26, y: 11, role: 'LB' },
      { x: 22, y: 24, role: 'CB' },
      { x: 22, y: 38, role: 'CB' },
      { x: 26, y: 51, role: 'RB' },
      { x: 45, y: 17, role: 'CM' },
      { x: 39, y: 31, role: 'DM' },
      { x: 45, y: 45, role: 'CM' },
      { x: 68, y: 14, role: 'LW' },
      { x: 75, y: 31, role: 'ST' },
      { x: 68, y: 48, role: 'RW' },
    ],
    links: [
      [1, 5], [2, 6], [3, 6], [4, 7],
      [5, 6], [6, 7], [5, 8], [6, 9], [7, 10],
    ],
    curves: [
      { x1: 29, y1: 10, cx: 43, cy: 7, x2: 58, y2: 10 },
      { x1: 29, y1: 52, cx: 43, cy: 55, x2: 58, y2: 52 },
      { x1: 70, y1: 16, cx: 78, cy: 19, x2: 83, y2: 24 },
      { x1: 70, y1: 46, cx: 78, cy: 43, x2: 83, y2: 38 },
    ],
    focusBox: { x: 54, y: 14, w: 32, h: 34, label: '5-LANE OVERLOAD' },
  },
  Gegenpressing: {
    accent: '#FB7185',
    // High-line 4-2-3-1 counter-pressing traps in final third
    nodes: [
      { x: 13, y: 31, role: 'GK' },
      { x: 35, y: 12, role: 'LB' },
      { x: 32, y: 24, role: 'CB' },
      { x: 32, y: 38, role: 'CB' },
      { x: 35, y: 50, role: 'RB' },
      { x: 52, y: 23, role: 'DM' },
      { x: 52, y: 39, role: 'DM' },
      { x: 68, y: 14, role: 'LW' },
      { x: 66, y: 31, role: 'AM' },
      { x: 68, y: 48, role: 'RW' },
      { x: 80, y: 31, role: 'ST' },
    ],
    links: [
      [2, 5], [3, 6], [5, 6], [5, 7], [5, 8], [6, 8], [6, 9], [8, 10],
    ],
    curves: [
      { x1: 70, y1: 15, cx: 79, cy: 15, x2: 86, y2: 21 },
      { x1: 70, y1: 47, cx: 79, cy: 47, x2: 86, y2: 41 },
      { x1: 55, y1: 23, cx: 61, cy: 20, x2: 65, y2: 21 },
      { x1: 82, y1: 31, cx: 86, cy: 31, x2: 90, y2: 31 },
    ],
    focusBox: { x: 62, y: 12, w: 28, h: 38, label: 'PRESS TRAP' },
  },
  'Tiki-Taka': {
    accent: '#38BDF8',
    // Compact midfield possession triangles & Zone 14 overload
    nodes: [
      { x: 11, y: 31, role: 'GK' },
      { x: 28, y: 12, role: 'LB' },
      { x: 24, y: 24, role: 'CB' },
      { x: 24, y: 38, role: 'CB' },
      { x: 28, y: 50, role: 'RB' },
      { x: 42, y: 31, role: 'DM' },
      { x: 52, y: 20, role: 'CM' },
      { x: 52, y: 42, role: 'CM' },
      { x: 69, y: 15, role: 'LW' },
      { x: 66, y: 31, role: 'F9' },
      { x: 69, y: 47, role: 'RW' },
    ],
    links: [
      [2, 5], [3, 5], [5, 6], [5, 7], [6, 7],
      [6, 9], [7, 9], [6, 8], [7, 10], [8, 9], [9, 10],
    ],
    curves: [
      { x1: 54, y1: 21, cx: 61, cy: 24, x2: 64, y2: 28 },
      { x1: 54, y1: 41, cx: 61, cy: 38, x2: 64, y2: 34 },
      { x1: 69, y1: 31, cx: 76, cy: 31, x2: 83, y2: 31 },
    ],
    focusBox: { x: 40, y: 17, w: 33, h: 28, label: 'ZONE 14 CORE' },
  },
  'Direct Counter': {
    accent: '#FBBF24',
    // Compact mid-block 4-4-2 springing rapid vertical flank breaks
    nodes: [
      { x: 10, y: 31, role: 'GK' },
      { x: 22, y: 13, role: 'LB' },
      { x: 19, y: 25, role: 'CB' },
      { x: 19, y: 37, role: 'CB' },
      { x: 22, y: 49, role: 'RB' },
      { x: 38, y: 13, role: 'LM' },
      { x: 35, y: 25, role: 'CM' },
      { x: 35, y: 37, role: 'CM' },
      { x: 38, y: 49, role: 'RM' },
      { x: 64, y: 23, role: 'ST' },
      { x: 66, y: 39, role: 'ST' },
    ],
    links: [
      [1, 5], [2, 6], [3, 7], [4, 8],
      [6, 7], [5, 9], [8, 10], [9, 10],
    ],
    curves: [
      { x1: 41, y1: 13, cx: 59, cy: 10, x2: 77, y2: 15 },
      { x1: 41, y1: 49, cx: 59, cy: 52, x2: 77, y2: 47 },
      { x1: 67, y1: 23, cx: 77, cy: 25, x2: 86, y2: 28 },
      { x1: 69, y1: 39, cx: 78, cy: 37, x2: 86, y2: 34 },
    ],
    focusBox: { x: 52, y: 8, w: 36, h: 46, label: 'BREAK LANES' },
  },
  Defensive: {
    accent: '#34D399',
    // Deep compact 5-3-2 low-block box shield
    nodes: [
      { x: 9, y: 31, role: 'GK' },
      { x: 20, y: 11, role: 'WB' },
      { x: 17, y: 21, role: 'CB' },
      { x: 15, y: 31, role: 'CB' },
      { x: 17, y: 41, role: 'CB' },
      { x: 20, y: 51, role: 'WB' },
      { x: 32, y: 19, role: 'CM' },
      { x: 29, y: 31, role: 'DM' },
      { x: 32, y: 43, role: 'CM' },
      { x: 54, y: 24, role: 'ST' },
      { x: 54, y: 38, role: 'ST' },
    ],
    links: [
      [1, 2], [2, 3], [3, 4], [4, 5],
      [6, 7], [7, 8], [2, 6], [4, 8], [9, 10],
    ],
    curves: [
      { x1: 35, y1: 19, cx: 44, cy: 17, x2: 52, y2: 19 },
      { x1: 35, y1: 43, cx: 44, cy: 45, x2: 52, y2: 43 },
      { x1: 57, y1: 24, cx: 66, cy: 25, x2: 75, y2: 27 },
    ],
    focusBox: { x: 11, y: 13, w: 26, h: 36, label: 'LOW BLOCK' },
  },
};

export const ShotEfficiencyCard: React.FC<ShotEfficiencyCardProps> = React.memo(({
  tactic = 'Total Football',
  subTick = 0,
  schedule,
  upToIdx,
  clubOvr,
  divisionAvgOvr,
  clubColor,
  opponentName,
  opponentOvr,
  isHome,
  isLive,
  liveGoalDiff,
  onChangeTactic,
}) => {
  const effectiveTick = Math.floor(subTick / 2);

  const outcome = useMemo(
    () =>
      buildTacticalOutcomeHeatmap(
        tactic,
        clubOvr,
        schedule,
        upToIdx,
        effectiveTick,
        divisionAvgOvr,
        opponentName || opponentOvr
          ? {
              opponentName,
              opponentOvr,
              isHome,
              isLive,
              liveGoalDiff,
            }
          : undefined
      ),
    [tactic, clubOvr, schedule, upToIdx, effectiveTick, divisionAvgOvr, opponentName, opponentOvr, isHome, isLive, liveGoalDiff]
  );

  const isDefensiveRelaxed = outcome.tacticKey === 'Defensive';
  const blueprint = TACTIC_PITCH_BLUEPRINTS[outcome.tacticKey] || TACTIC_PITCH_BLUEPRINTS['Total Football'];
  const defLineX = 5 + (outcome.defensiveLinePct / 100) * 90;
  const nodeFill = clubColor && /^#[0-9a-fA-F]{6}$/.test(clubColor) ? clubColor : blueprint.accent;
  const nodeIsLight = (() => {
    const r = parseInt(nodeFill.slice(1, 3), 16);
    const g = parseInt(nodeFill.slice(3, 5), 16);
    const b = parseInt(nodeFill.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 175;
  })();
  const nodeTextColor = nodeIsLight ? '#0F172A' : '#FFFFFF';
  const nodeStrokeColor = nodeIsLight ? '#1E293B' : '#FFFFFF';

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
            <span className="text-[10px] font-bold text-[#6B7280] shrink-0 tabular-nums">
              · {outcome.formationLabel}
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
            className="px-2.5 py-1 rounded-full bg-[#18191F] hover:bg-[#2A2C35] text-white text-[10px] font-bold transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            Philosophy
          </button>
        ) : (
          <span className="text-[10px] font-bold text-[#4B5563] shrink-0">
            {outcome.tacticKey}
          </span>
        )}
      </div>

      {/* 5-Philosophy Status Strip */}
      <div
        className="grid grid-cols-5 gap-1 mb-2 shrink-0"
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

      {/* Projected Match Outcome Probability Strip */}
      <div className="mb-2 bg-[#F6F5F1] border border-[#EAE6DE] rounded-xl p-2 shrink-0">
        <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1 tabular-nums">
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
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#6B7280] mt-1 tabular-nums">
          <span className="truncate" title={outcome.matchupNote}>
            {outcome.matchupNote}
          </span>
          <span className="font-extrabold text-[#18191F] shrink-0">xGD {outcome.expectedGoalDiff}</span>
        </div>
      </div>

      {/* Undistorted 100:62 Broadcast Spatial Tactical Map + 5-Channel Grid + Curved Runs */}
      <div className="w-full mb-2 shrink-0" data-testid="tactical-heatmap-svg">
        <div className="w-full rounded-xl overflow-hidden border border-[#14532D]/60 bg-[#14532D] relative">
          <svg
            viewBox="0 0 100 62"
            preserveAspectRatio="none"
            className="w-full aspect-[100/62] block"
          >
            <defs>
              <clipPath id="tacticalPitchClip">
                <rect x="0" y="0" width="100" height="62" />
              </clipPath>
              <radialGradient id="heatGradHot" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={outcome.heatGlow} stopOpacity="0.88" />
                <stop offset="48%" stopColor={outcome.heatTint} stopOpacity="0.46" />
                <stop offset="100%" stopColor={outcome.heatTint} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heatGradWarm" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={outcome.heatTint} stopOpacity="0.72" />
                <stop offset="55%" stopColor={outcome.heatTint} stopOpacity="0.28" />
                <stop offset="100%" stopColor={outcome.heatTint} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heatGradSky" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.62" />
                <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heatGradCool" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.40" />
                <stop offset="60%" stopColor="#059669" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#047857" stopOpacity="0" />
              </radialGradient>
              <marker
                id="tacticalArrowHead"
                viewBox="0 0 6 6"
                refX="4.8"
                refY="3"
                markerWidth="3.2"
                markerHeight="3.2"
                orient="auto-start-reverse"
              >
                <path d="M0.4,0.8 L5.4,3 L0.4,5.2 Z" fill="rgba(255,255,255,0.92)" />
              </marker>
            </defs>

            <g clipPath="url(#tacticalPitchClip)">
              {/* Broadcast Mowed Turf Stripes */}
              <rect x="0" y="0" width="100" height="62" fill="#165B33" />
              {[5, 20, 35, 50, 65, 80].map((x) => (
                <rect key={x} x={x} y="0" width="7.5" height="62" fill="#134F2C" />
              ))}

              {/* Subtle 5-Channel Juego de Posicion Horizontal Lanes & Pitch Thirds */}
              {[16, 25.5, 36.5, 46].map((y) => (
                <line
                  key={`lane-${y}`}
                  x1="5"
                  y1={y}
                  x2="95"
                  y2={y}
                  stroke="rgba(255,255,255,0.11)"
                  strokeWidth="0.32"
                  strokeDasharray="1.5 1.8"
                />
              ))}
              {[35, 65].map((x) => (
                <line
                  key={`third-${x}`}
                  x1={x}
                  y1="5"
                  x2={x}
                  y2="57"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.35"
                  strokeDasharray="1.6 1.6"
                />
              ))}

              {/* Precision Spatial Contour Heat Zones (Zero CPU feGaussianBlur) */}
              <g>
                {outcome.zones.map((z) => {
                  const py = 5 + (z.row + 0.5) * (52 / 4);
                  const px = 5 + (z.col + 0.5) * (90 / 6);
                  const radius = (isDefensiveRelaxed ? 7.4 : 7.8) + z.intensity * (isDefensiveRelaxed ? 6.4 : 7.2);
                  const maxOp = isDefensiveRelaxed ? 0.72 : 0.86;
                  const fillGrad = isDefensiveRelaxed
                    ? z.intensity >= 0.45
                      ? 'url(#heatGradSky)'
                      : 'url(#heatGradCool)'
                    : z.intensity >= 0.74
                    ? 'url(#heatGradHot)'
                    : z.intensity >= 0.52
                    ? 'url(#heatGradWarm)'
                    : z.intensity >= 0.30
                    ? 'url(#heatGradSky)'
                    : 'url(#heatGradCool)';
                  return (
                    <circle
                      key={z.id}
                      cx={px}
                      cy={py}
                      r={radius}
                      fill={fillGrad}
                      opacity={Math.min(maxOp, 0.14 + z.intensity * (isDefensiveRelaxed ? 0.52 : 0.68))}
                    />
                  );
                })}
              </g>

              {/* Tactical Primary Focus Zone Frame */}
              <rect
                x={blueprint.focusBox.x}
                y={blueprint.focusBox.y}
                width={blueprint.focusBox.w}
                height={blueprint.focusBox.h}
                rx="2.2"
                fill="rgba(255,255,255,0.04)"
                stroke={blueprint.accent}
                strokeOpacity="0.48"
                strokeWidth="0.45"
                strokeDasharray="2 1.4"
              />
            </g>

            {/* Crisp Broadcast Pitch Markings */}
            <rect x="5" y="5" width="90" height="52" fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth="0.65" />
            <line x1="50" y1="5" x2="50" y2="57" stroke="rgba(255,255,255,0.72)" strokeWidth="0.55" />
            <circle cx="50" cy="31" r="8.2" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="0.55" />
            <circle cx="50" cy="31" r="0.75" fill="#FFFFFF" />

            {/* Left Penalty Area & Arc */}
            <rect x="5" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="0.6" />
            <rect x="5" y="23" width="5" height="16" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.55" />
            <path d="M19,25.2 A7.2,7.2 0 0,1 19,36.8" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="0.5" />
            <rect x="3" y="26" width="2" height="10" fill="rgba(255,255,255,0.22)" stroke="#FFFFFF" strokeWidth="0.65" />

            {/* Right Penalty Area & Arc */}
            <rect x="81" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="0.6" />
            <rect x="90" y="23" width="5" height="16" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.55" />
            <path d="M81,25.2 A7.2,7.2 0 0,0 81,36.8" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="0.5" />
            <rect x="95" y="26" width="2" height="10" fill="rgba(255,255,255,0.22)" stroke="#FFFFFF" strokeWidth="0.65" />

            {/* Dynamic Defensive Line Height Indicator */}
            <g data-testid="tactical-defensive-line">
              <line
                x1={defLineX}
                y1="5.2"
                x2={defLineX}
                y2="56.8"
                stroke="#FDE047"
                strokeOpacity="0.65"
                strokeWidth="0.55"
                strokeDasharray="1.8 1.4"
              />
              <text
                x={Math.min(82, Math.max(8, defLineX + 1.2))}
                y="9.2"
                fill="rgba(254,240,138,0.92)"
                fontSize="2.8"
                fontWeight="700"
                fontFamily="monospace"
              >
                LINE
              </text>
            </g>

            {/* Attacking Direction Cue */}
            <text
              x="93.5"
              y="9.2"
              textAnchor="end"
              fill="rgba(255,255,255,0.82)"
              fontSize="2.8"
              fontWeight="700"
              fontFamily="monospace"
            >
              ATK →
            </text>

            {/* Passing Triangles / Shape Connections */}
            <g data-testid="tactical-shape-links" opacity="0.55">
              {blueprint.links.map(([aIdx, bIdx]) => {
                const a = blueprint.nodes[aIdx];
                const b = blueprint.nodes[bIdx];
                if (!a || !b) return null;
                return (
                  <line
                    key={`link-${aIdx}-${bIdx}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="rgba(255,255,255,0.8)"
                    strokeWidth="0.48"
                    strokeDasharray="1.4 1.3"
                  />
                );
              })}
            </g>

            {/* Curved Style Movement & Pressing Vectors */}
            <g data-testid="tactical-style-vectors" opacity="0.92">
              {blueprint.curves.map((cv, idx) => (
                <path
                  key={`vec-${idx}`}
                  d={`M ${cv.x1} ${cv.y1} Q ${cv.cx} ${cv.cy} ${cv.x2} ${cv.y2}`}
                  fill="none"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  markerEnd="url(#tacticalArrowHead)"
                />
              ))}
            </g>

            {/* 11-Player Role-Labeled Tactical Formation Nodes */}
            <g data-testid="tactical-formation-nodes">
              {blueprint.nodes.map((node, idx) => {
                const isGk = idx === 0;
                return (
                  <g key={`node-${idx}`}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isGk ? 2.75 : 2.55}
                      fill={isGk ? '#F8FAFC' : nodeFill}
                      stroke={isGk ? '#0F172A' : nodeStrokeColor}
                      strokeWidth="0.55"
                    />
                    <text
                      x={node.x}
                      y={node.y + 0.95}
                      textAnchor="middle"
                      fill={isGk ? '#0F172A' : nodeTextColor}
                      fontSize="2.15"
                      fontWeight="800"
                      fontFamily="sans-serif"
                    >
                      {node.role}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Territorial Thirds Split & Channel Readout */}
        <div className="mt-1.5 px-0.5" data-testid="tactical-territorial-split">
          <div className="flex items-center justify-between text-[9.5px] font-mono font-bold text-[#4B5563] tabular-nums mb-1">
            <span>DEF {outcome.thirdShares.defPct}%</span>
            <span>MID {outcome.thirdShares.midPct}%</span>
            <span>ATT {outcome.thirdShares.attPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-[#E6E3DC]">
            <div
              className="h-full bg-slate-500 transition-all duration-500"
              style={{ width: `${outcome.thirdShares.defPct}%` }}
            />
            <div
              className="h-full bg-sky-500 transition-all duration-500"
              style={{ width: `${outcome.thirdShares.midPct}%` }}
            />
            <div
              className="h-full bg-emerald-600 transition-all duration-500"
              style={{ width: `${outcome.thirdShares.attPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[9.5px] font-medium text-[#6B7280] mt-1">
            <span>{outcome.defensiveLineLabel}</span>
            <span className="truncate">{outcome.primaryChannelLabel}</span>
          </div>
        </div>
      </div>

      {/* 3 Tactical Output Index Tiles */}
      <div className="grid grid-cols-3 gap-1.5 shrink-0">
        <div
          title="Tactical attacking threat index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-1.5 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Attack</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.attackIndex}</div>
          <div className="text-[9.5px] font-medium text-[#6B7280] truncate">Threat</div>
        </div>
        <div
          title="Tactical pressing tempo index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-1.5 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Press</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.pressIntensity}</div>
          <div className="text-[9.5px] font-medium text-[#6B7280] truncate">Tempo</div>
        </div>
        <div
          title="Tactical compactness & ball control index (0–100), not squad OVR"
          className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl px-1.5 py-1.5 xl:p-2 text-center min-w-0"
        >
          <div className="text-[10px] font-semibold text-[#6B7280] truncate">Control</div>
          <div className="text-sm font-black text-[#18191F] tabular-nums">{outcome.controlIndex}</div>
          <div className="text-[9.5px] font-medium text-[#6B7280] truncate">Shape</div>
        </div>
      </div>
    </div>
  );
});
