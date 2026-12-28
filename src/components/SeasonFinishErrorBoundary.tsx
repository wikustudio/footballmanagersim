import React from 'react';
import type { SeasonFinishModalProps } from './SeasonFinishModal';

export interface SeasonFinishErrorBoundaryProps {
  key?: string | number;
  seasonData: SeasonFinishModalProps['seasonData'];
  onClose: () => void;
  children: React.ReactNode;
}

interface SeasonFinishErrorBoundaryState {
  hasError: boolean;
}

/**
 * Guarantees that even an unexpected runtime error inside the rich SeasonFinishModal
 * can never blank out or bypass the Season Wrap-Up reset gate.
 */
export class SeasonFinishErrorBoundary extends React.Component<
  SeasonFinishErrorBoundaryProps,
  SeasonFinishErrorBoundaryState
> {
  props: SeasonFinishErrorBoundaryProps;
  state: SeasonFinishErrorBoundaryState = { hasError: false };

  constructor(props: SeasonFinishErrorBoundaryProps) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(): SeasonFinishErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('SeasonFinishModal render fallback triggered:', error);
  }

  render() {
    if (this.state.hasError) {
      const s = this.props.seasonData;
      const completedYear = typeof s?.year === 'number' ? s.year : new Date().getFullYear();
      return (
        <div
          data-season-finish-modal="true"
          role="dialog"
          aria-modal="true"
          aria-label="Season Wrap-Up"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FAF8F4] border border-[#E6E3DC] shadow-2xl p-6 text-[#18191F]">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#6B6A64] mb-1">
              Season {completedYear} Wrap-Up
            </div>
            <h2 className="text-xl font-black tracking-tight mb-4">
              {s?.clubName || 'Club'} · Finished #{s?.pos ?? '-'}
            </h2>
            <div className="grid grid-cols-3 gap-2 mb-5 text-center">
              <div className="rounded-xl bg-white border border-[#E6E3DC] p-3">
                <div className="text-[10px] font-bold uppercase text-[#6B6A64]">Record</div>
                <div className="text-sm font-black tabular-nums">
                  {s?.wins ?? 0}-{s?.draws ?? 0}-{s?.losses ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#E6E3DC] p-3">
                <div className="text-[10px] font-bold uppercase text-[#6B6A64]">Points</div>
                <div className="text-sm font-black tabular-nums">{s?.pts ?? 0}</div>
              </div>
              <div className="rounded-xl bg-white border border-[#E6E3DC] p-3">
                <div className="text-[10px] font-bold uppercase text-[#6B6A64]">Goals</div>
                <div className="text-sm font-black tabular-nums">
                  {s?.gf ?? 0}:{s?.ga ?? 0}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="season-finish-continue-btn"
              onClick={this.props.onClose}
              className="w-full py-3 px-5 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] text-white font-semibold text-sm cursor-pointer transition"
            >
              Continue to {completedYear + 1} Season
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
