import React from 'react';
import {
  getHalftimeTacticalOptions,
  HalftimeTacticId,
} from '../engine/halftimeTacticsEngine';
import { CompetitionBroadcastBrand } from '../engine/competitionBroadcastBrand';

interface HalftimeTacticalBarProps {
  scoreMe: number;
  scoreOpp: number;
  isKnockout: boolean;
  onSelect: (call: HalftimeTacticId) => void;
  brand?: CompetitionBroadcastBrand;
}

export const HalftimeTacticalBar: React.FC<HalftimeTacticalBarProps> = ({
  scoreMe,
  scoreOpp,
  isKnockout,
  onSelect,
  brand,
}) => {
  const diff = scoreMe - scoreOpp;
  const options = getHalftimeTacticalOptions(diff, isKnockout);

  const stateSummary =
    diff > 0
      ? `Leading ${scoreMe}–${scoreOpp} at the break`
      : diff < 0
      ? `Trailing ${scoreMe}–${scoreOpp} at the break`
      : `All square ${scoreMe}–${scoreOpp} at the break`;

  const shellBg = brand?.topBarBgHex ?? '#111622';
  const borderColor = brand?.borderHex ?? 'rgba(148,163,184,0.28)';
  const accentLight = brand?.accentLightHex ?? '#FBBF24';
  const topStripe =
    brand?.topStripeGradient ?? 'linear-gradient(90deg, #F59E0B 0%, #38BDF8 100%)';

  return (
    <div
      data-testid="halftime-tactical-bar"
      className="w-full rounded-2xl border overflow-hidden shadow-lg text-left"
      style={{
        backgroundColor: shellBg,
        borderColor,
      }}
    >
      <div className="h-1 w-full" style={{ background: topStripe }} />

      <div className="p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2.5 border-b border-white/10">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white tracking-tight">
              Halftime Touchline Call
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
              <span>45&apos; HT</span>
              <span aria-hidden="true"> · </span>
              <span>{stateSummary}</span>
            </div>
          </div>
          <span
            className="text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0"
            style={{ color: accentLight }}
          >
            Pick 2nd-Half Tactic
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 items-stretch">
          {options.map((opt) => {
            const toneLabel =
              opt.tone === 'attack'
                ? 'Attacking'
                : opt.tone === 'defend'
                ? 'Defensive'
                : 'Balanced';

            const toneLabelClass =
              opt.tone === 'attack'
                ? 'text-amber-300'
                : opt.tone === 'defend'
                ? 'text-sky-300'
                : 'text-emerald-300';

            const cardClasses =
              opt.tone === 'attack'
                ? 'border-amber-400/30 bg-amber-500/[0.09] hover:bg-amber-500/[0.18] hover:border-amber-300/70'
                : opt.tone === 'defend'
                ? 'border-sky-400/30 bg-sky-500/[0.09] hover:bg-sky-500/[0.18] hover:border-sky-300/70'
                : 'border-white/15 bg-white/[0.06] hover:bg-white/[0.13] hover:border-white/35';

            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`halftime-call-${opt.id}`}
                onClick={() => onSelect(opt.id)}
                className={`w-full h-full min-h-[44px] rounded-xl border p-3 text-left transition duration-150 cursor-pointer active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white flex flex-col justify-between ${cardClasses}`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold text-white tracking-tight whitespace-nowrap">
                      {opt.label}
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${toneLabelClass}`}>
                      {toneLabel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 leading-snug mt-1.5">
                    {opt.subtitle}
                  </div>
                </div>
                <div className="text-[10px] font-semibold text-slate-200/90 mt-2.5 pt-2 border-t border-white/10 leading-snug sm:min-h-[38px]">
                  {opt.tradeoff}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
