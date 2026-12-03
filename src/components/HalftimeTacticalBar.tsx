import React from 'react';
import {
  getHalftimeTacticalOptions,
  HalftimeTacticId,
} from '../engine/halftimeTacticsEngine';

interface HalftimeTacticalBarProps {
  scoreMe: number;
  scoreOpp: number;
  isKnockout: boolean;
  onSelect: (call: HalftimeTacticId) => void;
}

export const HalftimeTacticalBar: React.FC<HalftimeTacticalBarProps> = ({
  scoreMe,
  scoreOpp,
  isKnockout,
  onSelect,
}) => {
  const diff = scoreMe - scoreOpp;
  const options = getHalftimeTacticalOptions(diff, isKnockout);

  const stateSummary =
    diff > 0
      ? `Leading ${scoreMe}–${scoreOpp} at the break`
      : diff < 0
      ? `Trailing ${scoreMe}–${scoreOpp} at the break`
      : `All square ${scoreMe}–${scoreOpp} at the break`;

  return (
    <div
      data-testid="halftime-tactical-bar"
      className="w-full max-w-md mt-3 rounded-2xl border border-[#E6E3DC] bg-white p-3.5 sm:p-4 shadow-sm text-left"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EAE7E0]">
        <div>
          <div className="text-[11px] font-bold text-[#18191F] tracking-tight">
            Halftime Touchline Call
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5 tabular-nums">
            <span>45&apos; HT</span>
            <span aria-hidden="true"> · </span>
            <span>{stateSummary}</span>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap shrink-0">
          Pick 2nd-Half Tactic
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
        {options.map((opt) => {
          const accentClasses =
            opt.tone === 'attack'
              ? 'border-amber-200 bg-amber-50/50 hover:bg-amber-50 hover:border-amber-400 text-[#18191F]'
              : opt.tone === 'defend'
              ? 'border-sky-200 bg-sky-50/50 hover:bg-sky-50 hover:border-sky-400 text-[#18191F]'
              : 'border-[#E6E3DC] bg-[#FAF9F6] hover:bg-[#F3F1EC] hover:border-[#C8C3B8] text-[#18191F]';

          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`halftime-call-${opt.id}`}
              onClick={() => onSelect(opt.id)}
              className={`min-h-[44px] rounded-xl border p-2.5 text-left transition duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18191F] flex flex-col justify-between gap-1 ${accentClasses}`}
            >
              <div className="text-xs font-extrabold tracking-tight whitespace-nowrap">
                {opt.label}
              </div>
              <div className="text-[10px] text-[#4B5563] leading-snug">
                {opt.subtitle}
              </div>
              <div className="text-[10px] font-semibold text-[#6B7280] pt-1 border-t border-black/[0.05]">
                {opt.tradeoff}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
