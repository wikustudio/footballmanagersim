import React, { useState } from 'react';
import { SeasonPerformanceStats } from '../engine/seasonPerformanceStats';

interface TacticalPerformanceCardProps {
  stats: SeasonPerformanceStats;
  heading?: string;
  eyebrow?: string;
  compact?: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  testId?: string;
}

const VERDICT_CLASSES: Record<SeasonPerformanceStats['verdictTone'], string> = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  sky: 'bg-sky-50 text-sky-800 border-sky-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
};

const POSSESSION_BAR_COLOR: Record<SeasonPerformanceStats['archetype'], string> = {
  defensive: 'bg-emerald-600',
  direct_counter: 'bg-cyan-600',
  gegenpressing: 'bg-amber-500',
  total_football: 'bg-sky-600',
  tiki_taka: 'bg-indigo-600',
};

function formatSigned(val: number): string {
  return `${val > 0 ? '+' : ''}${val.toFixed(1)}`;
}

function clampPct(val: number, maxVal: number): number {
  if (maxVal <= 0) return 0;
  return Math.max(4, Math.min(100, (val / maxVal) * 100));
}

export const TacticalPerformanceCard: React.FC<TacticalPerformanceCardProps> = ({
  stats,
  heading = 'Season Performance Report',
  eyebrow = 'Season Stats',
  compact = false,
  collapsible = true,
  defaultExpanded = false,
  testId = 'tactical-performance-card',
}) => {
  const [isExpanded, setIsExpanded] = useState(!collapsible || defaultExpanded);
  const barColor = POSSESSION_BAR_COLOR[stats.archetype];
  const verdictClass = VERDICT_CLASSES[stats.verdictTone];

  const gfPct = clampPct(stats.goalsForPerGame, stats.leagueMaxGfPerGame);
  const gfAvgPct = clampPct(stats.leagueAvgGfPerGame, stats.leagueMaxGfPerGame);

  const gaPct = clampPct(stats.goalsAgainstPerGame, stats.leagueMaxGaPerGame);
  const gaAvgPct = clampPct(stats.leagueAvgGaPerGame, stats.leagueMaxGaPerGame);
  const gaBetterThanAvg = stats.goalsAgainstPerGame <= stats.leagueAvgGaPerGame;

  const ppgPct = clampPct(stats.pointsPerGame, stats.leagueMaxPpg);
  const ppgAvgPct = clampPct(stats.leagueAvgPpg, stats.leagueMaxPpg);

  const totalMatches = Math.max(1, stats.wins + stats.draws + stats.losses);
  const wWidth = (stats.wins / totalMatches) * 100;
  const dWidth = (stats.draws / totalMatches) * 100;
  const lWidth = (stats.losses / totalMatches) * 100;

  const ms = stats.matchSummary;

  return (
    <div
      data-testid={testId}
      className={`bg-white border border-[#E6E3DC] rounded-2xl ${
        compact ? '' : 'sm:rounded-3xl shadow-xs'
      } overflow-hidden`}
    >
      {/* Collapsible Dropdown Header */}
      {collapsible ? (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          data-testid={`${testId}-toggle`}
          className={`w-full min-h-[48px] text-left flex items-center justify-between gap-2.5 cursor-pointer hover:bg-[#FAF9F6] transition-colors ${
            compact ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5'
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B6A64]">
                {eyebrow} · {stats.played} GP
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-[#F6F5F1] text-[#18191F] border border-[#E6E3DC] whitespace-nowrap">
                {stats.displayTacticName}
              </span>
              {stats.tacticalTempo !== 'balanced' && (
                <span className="text-[9.5px] font-semibold uppercase tracking-wider px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-200 whitespace-nowrap">
                  {stats.tacticalTempo === 'aggressive' ? 'Fast Tempo' : 'Cautious'}
                </span>
              )}
              {stats.tacticalPressing !== 'mid' && (
                <span className="text-[9.5px] font-semibold uppercase tracking-wider px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                  {stats.tacticalPressing === 'high' ? 'High Press' : 'Low Block'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
              <span className={`${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'} font-extrabold text-[#18191F] tracking-tight`}>
                {heading}
              </span>
              {!isExpanded && (
                <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums whitespace-nowrap">
                  {stats.avgPossessionPct.toFixed(1)}% Poss · {stats.goalsForPerGame.toFixed(2)} GF/G · {stats.xgForPerGame.toFixed(2)} xG
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${verdictClass}`}>
              {stats.verdictLabel}
            </span>
            <span className="w-7 h-7 rounded-full bg-[#F6F5F1] border border-[#E6E3DC] flex items-center justify-center text-[#52525B]">
              <i
                className={`fa-solid fa-chevron-down text-[10px] transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </span>
          </div>
        </button>
      ) : (
        <div className={`border-b border-[#E6E3DC] ${compact ? 'px-3.5 pt-3.5 pb-2.5' : 'px-4 sm:px-5 pt-4 sm:pt-5 pb-2.5'}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B6A64]">
                {eyebrow} · {stats.played} GP
              </div>
              <h3
                className={`${
                  compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                } font-extrabold text-[#18191F] tracking-tight mt-0.5 leading-snug`}
              >
                {heading}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F6F5F1] text-[#18191F] border border-[#E6E3DC] whitespace-nowrap">
                {stats.displayTacticName}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${verdictClass}`}>
                {stats.verdictLabel}
              </span>
            </div>
          </div>
        </div>
      )}

      {isExpanded && (
        <div
          data-testid={`${testId}-body`}
          className={`${collapsible ? 'border-t border-[#E6E3DC]' : ''} ${
            compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
          }`}
        >
        {/* Exact League Rankings Strip */}
        <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-lg px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B6A64]">Table</div>
            <div className="text-xs font-black text-[#18191F]">
              #{stats.tablePos}<span className="text-[10px] font-semibold text-[#6B6A64]">/{stats.totalTeams}</span>
            </div>
          </div>
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-lg px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B6A64]">Attack</div>
            <div className={`text-xs font-black ${stats.attackRank <= 4 ? 'text-emerald-700' : 'text-[#18191F]'}`}>
              #{stats.attackRank}<span className="text-[10px] font-semibold text-[#6B6A64]"> ({stats.goalsFor} GF)</span>
            </div>
          </div>
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-lg px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B6A64]">Defence</div>
            <div className={`text-xs font-black ${stats.defenseRank <= 4 ? 'text-emerald-700' : 'text-[#18191F]'}`}>
              #{stats.defenseRank}<span className="text-[10px] font-semibold text-[#6B6A64]"> ({stats.goalsAgainst} GA)</span>
            </div>
          </div>
        </div>

      {/* Dual Split Bars: W/D/L Record & Avg Possession */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="font-bold text-[#18191F]">Match Record</span>
            <span className="text-[10px] font-bold text-[#4B5563]">
              <span className="text-emerald-700">{stats.wins}W</span> ·{' '}
              <span className="text-amber-700">{stats.draws}D</span> ·{' '}
              <span className="text-rose-700">{stats.losses}L</span>
            </span>
          </div>
          <div
            className="w-full h-2.5 rounded-full bg-[#E6E3DC] overflow-hidden flex"
            role="img"
            aria-label={`${stats.wins} wins, ${stats.draws} draws, ${stats.losses} losses`}
          >
            {wWidth > 0 && <div className="h-full bg-emerald-600" style={{ width: `${wWidth}%` }} />}
            {dWidth > 0 && <div className="h-full bg-amber-400" style={{ width: `${dWidth}%` }} />}
            {lWidth > 0 && <div className="h-full bg-rose-500" style={{ width: `${lWidth}%` }} />}
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#6B7280] tabular-nums">
            <span>{stats.winRatePct.toFixed(0)}% Win Rate</span>
            <span>GD {stats.goalsFor - stats.goalsAgainst > 0 ? '+' : ''}{stats.goalsFor - stats.goalsAgainst}</span>
          </div>
        </div>

        <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="font-bold text-[#18191F]">Avg Possession</span>
            <span className="text-xs font-black text-[#18191F]">{stats.avgPossessionPct.toFixed(1)}%</span>
          </div>
          <div
            className="w-full h-2.5 rounded-full bg-[#E6E3DC] overflow-hidden flex"
            role="img"
            aria-label={`Average possession ${stats.avgPossessionPct.toFixed(1)}% vs opponents ${stats.oppPossessionPct.toFixed(1)}%`}
          >
            <div className={`h-full transition-all duration-300 ${barColor}`} style={{ width: `${stats.avgPossessionPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#6B7280] tabular-nums">
            <span>Opp {stats.oppPossessionPct.toFixed(1)}%</span>
            <span>PPDA <strong className="text-[#18191F] font-semibold">{stats.ppda.toFixed(1)}</strong></span>
          </div>
        </div>
      </div>

      {/* Real-World League Benchmark Comparison Bars (vs actual league table average) */}
      <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl p-3 space-y-2.5 tabular-nums">
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-bold uppercase tracking-wider text-[#6B6A64]">Per Game vs League Avg</span>
          <span className="inline-flex items-center gap-1.5 text-[#6B7280]">
            <span className="inline-block w-0.5 h-2.5 bg-[#18191F]" aria-hidden="true" />
            <span>League Avg</span>
          </span>
        </div>

        {/* Goals / Game + xG */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#18191F]">
              Goals / G{' '}
              <span className="font-black text-[#18191F] ml-1">{stats.goalsForPerGame.toFixed(2)}</span>
              <span className="text-[10px] text-[#6B7280] ml-1.5">Avg {stats.leagueAvgGfPerGame.toFixed(2)}</span>
            </span>
            <span
              className="text-[10px] font-semibold text-[#4B5563] whitespace-nowrap"
              title={`Goals vs xG: ${formatSigned(stats.goalsForPerGame - stats.xgForPerGame)}/game (${formatSigned(stats.xgDelta)} over season)`}
            >
              xG <strong className="text-sky-700">{stats.xgForPerGame.toFixed(2)}</strong>{' '}
              <span className={stats.xgDelta >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                ({formatSigned(Number((stats.goalsForPerGame - stats.xgForPerGame).toFixed(2)))}/g)
              </span>
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-[#E6E3DC]">
            <div
              className={`h-full rounded-full ${
                stats.goalsForPerGame >= stats.leagueAvgGfPerGame ? 'bg-emerald-600' : 'bg-sky-600'
              }`}
              style={{ width: `${gfPct}%` }}
            />
            <div
              className="absolute -top-0.5 h-3 w-0.5 bg-[#18191F] rounded-full"
              style={{ left: `${gfAvgPct}%` }}
              title={`League Avg: ${stats.leagueAvgGfPerGame.toFixed(2)}`}
            />
          </div>
        </div>

        {/* Conceded / Game + xGA */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#18191F]">
              Conceded / G{' '}
              <span className="font-black text-[#18191F] ml-1">{stats.goalsAgainstPerGame.toFixed(2)}</span>
              <span className="text-[10px] text-[#6B7280] ml-1.5">Avg {stats.leagueAvgGaPerGame.toFixed(2)}</span>
            </span>
            <span
              className="text-[10px] font-semibold text-[#4B5563] whitespace-nowrap"
              title={`xGA vs Conceded: ${formatSigned(stats.xgAgainstPerGame - stats.goalsAgainstPerGame)}/game (${formatSigned(stats.xgaDelta)} prevented over season)`}
            >
              xGA <strong className="text-sky-700">{stats.xgAgainstPerGame.toFixed(2)}</strong>{' '}
              <span className={stats.xgaDelta >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                ({formatSigned(Number((stats.xgAgainstPerGame - stats.goalsAgainstPerGame).toFixed(2)))}/g)
              </span>
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-[#E6E3DC]">
            <div
              className={`h-full rounded-full ${gaBetterThanAvg ? 'bg-emerald-600' : 'bg-rose-500'}`}
              style={{ width: `${gaPct}%` }}
            />
            <div
              className="absolute -top-0.5 h-3 w-0.5 bg-[#18191F] rounded-full"
              style={{ left: `${gaAvgPct}%` }}
              title={`League Avg: ${stats.leagueAvgGaPerGame.toFixed(2)}`}
            />
          </div>
        </div>

        {/* Points / Game */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#18191F]">
              Points / G{' '}
              <span className="font-black text-[#18191F] ml-1">{stats.pointsPerGame.toFixed(2)}</span>
              <span className="text-[10px] text-[#6B7280] ml-1.5">Avg {stats.leagueAvgPpg.toFixed(2)}</span>
            </span>
            <span className="text-[10px] font-bold text-[#18191F] whitespace-nowrap">
              {stats.pts} pts total
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-[#E6E3DC]">
            <div
              className={`h-full rounded-full ${
                stats.pointsPerGame >= stats.leagueAvgPpg ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
              style={{ width: `${ppgPct}%` }}
            />
            <div
              className="absolute -top-0.5 h-3 w-0.5 bg-[#18191F] rounded-full"
              style={{ left: `${ppgAvgPct}%` }}
              title={`League Avg: ${stats.leagueAvgPpg.toFixed(2)}`}
            />
          </div>
        </div>
      </div>

      {/* Match Results & Tactical Profile Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
        <div className="bg-white border border-[#E6E3DC] rounded-xl p-2 text-center">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#6B6A64]">Clean Sheets</div>
          <div className="text-sm font-black text-emerald-700 mt-0.5">
            {stats.cleanSheets} <span className="text-[10px] font-bold text-[#6B7280]">({stats.cleanSheetPct.toFixed(0)}%)</span>
          </div>
        </div>
        <div className="bg-white border border-[#E6E3DC] rounded-xl p-2 text-center">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#6B6A64]">Failed to Score</div>
          <div className="text-sm font-black text-[#18191F] mt-0.5">
            {stats.failedToScore} <span className="text-[10px] font-bold text-[#6B7280]">({stats.failedToScorePct.toFixed(0)}%)</span>
          </div>
        </div>
        <div className="bg-white border border-[#E6E3DC] rounded-xl p-2 text-center">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#6B6A64]">Shots / G</div>
          <div className="text-sm font-black text-[#18191F] mt-0.5">
            {stats.shotsPerGame.toFixed(1)}{' '}
            <span className="text-[10px] font-semibold text-[#6B7280]">({stats.shotsOnTargetPerGame.toFixed(1)} SOT)</span>
          </div>
        </div>
        <div className="bg-white border border-[#E6E3DC] rounded-xl p-2 text-center">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#6B6A64]">Pass Acc.</div>
          <div className="text-sm font-black text-[#18191F] mt-0.5">
            {stats.passAccuracyPct.toFixed(1)}%{' '}
            <span className="text-[10px] font-semibold text-[#6B7280]">({stats.shotConversionPct.toFixed(0)}% conv)</span>
          </div>
        </div>
      </div>

      {/* Home / Away Split & Biggest Results (Real Match Results Only) */}
      {ms && (
        <div className="pt-2.5 border-t border-[#E6E3DC] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] tabular-nums">
          <div className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-[#E6E3DC] rounded-lg px-2.5 py-1.5">
            <span className="text-[#6B7280] font-semibold">Home / Away</span>
            <span className="font-bold text-[#18191F] whitespace-nowrap">
              {ms.homeW}–{ms.homeD}–{ms.homeL} <span className="text-[#C7C4BC] mx-0.5">/</span> {ms.awayW}–{ms.awayD}–{ms.awayL}
            </span>
          </div>
          {(ms.biggestWin || ms.biggestLoss) && (
            <div className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-[#E6E3DC] rounded-lg px-2.5 py-1.5 min-w-0">
              <span className="text-[#6B7280] font-semibold shrink-0">
                {ms.biggestWin ? 'Best Win' : 'Heaviest Loss'}
              </span>
              <span
                className={`font-bold truncate ${ms.biggestWin ? 'text-emerald-700' : 'text-rose-700'}`}
                title={ms.biggestWin ? `${ms.biggestWin.score} vs ${ms.biggestWin.oppName}` : `${ms.biggestLoss!.score} vs ${ms.biggestLoss!.oppName}`}
              >
                {ms.biggestWin
                  ? `${ms.biggestWin.score} vs ${ms.biggestWin.oppName}`
                  : `${ms.biggestLoss!.score} vs ${ms.biggestLoss!.oppName}`}
              </span>
            </div>
          )}
        </div>
      )}

      {stats.recommendations && stats.recommendations.length > 0 && (
        <div
          data-testid={`${testId}-recommendations`}
          className="pt-2.5 border-t border-[#E6E3DC] space-y-1.5"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B6A64]">
            Managerial Readout
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {stats.recommendations.map((rec) => {
              const toneClass =
                rec.tone === 'emerald'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : rec.tone === 'rose'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : rec.tone === 'amber'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900';
              return (
                <div
                  key={rec.id}
                  className={`rounded-xl border px-2.5 py-2 text-[11px] leading-snug ${toneClass}`}
                >
                  <div className="font-bold">{rec.title}</div>
                  <div className="text-[10.5px] opacity-90 mt-0.5">{rec.actionHint}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] text-[#6B7280] leading-snug">
        <span>{stats.styleTagline}</span>
        <span className="tabular-nums">
          Totals: {stats.xgFor.toFixed(1)} xG ({formatSigned(stats.xgDelta)}) · {stats.xgAgainst.toFixed(1)} xGA ({formatSigned(stats.xgaDelta)})
        </span>
      </div>
        </div>
      )}
    </div>
  );
};
