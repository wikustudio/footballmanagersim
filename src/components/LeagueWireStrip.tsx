import React from 'react';
import type { LeagueWireItem } from '../engine/leagueWorldPulse';

interface LeagueWireStripProps {
  items: LeagueWireItem[];
  activeIdx: number;
  onChangeIdx: (nextIdx: number) => void;
}

const TONE_CLASSES: Record<LeagueWireItem['tone'], string> = {
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  neutral: 'bg-[#F6F5F1] text-[#4B5563] border-[#E6E3DC]',
};

/**
 * Compact single-row macro AI news ticker extracted from WorkspaceTabs.
 * Surfaces multi-season league storylines, prior-season movements, rival surges,
 * and tier-authentic boardroom updates without cluttering the Overview canvas.
 */
export const LeagueWireStrip: React.FC<LeagueWireStripProps> = ({
  items,
  activeIdx,
  onChangeIdx,
}) => {
  if (!items.length) return null;
  const safeIdx = ((activeIdx % items.length) + items.length) % items.length;
  const active = items[safeIdx];
  const isMultiSeasonArc = active.kind === 'story';

  return (
    <div
      data-testid="league-wire-strip"
      data-wire-kind={active.kind || 'exec'}
      className="editorial-card px-3.5 py-2 flex items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#6B7280] shrink-0 hidden sm:inline">
          League Wire
        </span>
        <span
          className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap flex items-center gap-1 ${
            TONE_CLASSES[active.tone] || TONE_CLASSES.neutral
          }`}
        >
          {isMultiSeasonArc && (
            <i className="fa-solid fa-book-open text-[8px] opacity-80" aria-hidden="true" />
          )}
          {active.tag}
        </span>
        <span
          className="text-[11px] font-medium text-[#18191F] truncate"
          title={active.headline}
        >
          {active.headline}
        </span>
      </div>
      {items.length > 1 && (
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10px] font-bold text-[#6B7280] tabular-nums mr-0.5">
            {safeIdx + 1}/{items.length}
          </span>
          <button
            type="button"
            aria-label="Previous league news"
            onClick={() => onChangeIdx((safeIdx - 1 + items.length) % items.length)}
            className="w-6 h-6 rounded-full bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#4B5563] flex items-center justify-center transition cursor-pointer"
          >
            <i className="fa-solid fa-chevron-left text-[9px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next league news"
            onClick={() => onChangeIdx((safeIdx + 1) % items.length)}
            className="w-6 h-6 rounded-full bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] text-[#4B5563] flex items-center justify-center transition cursor-pointer"
          >
            <i className="fa-solid fa-chevron-right text-[9px]" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
