import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState } from '../types';
import { formatMoney, getLeagueScaledVal } from '../data/gameConstants';
import { analyzeCatchment } from '../engine/catchmentEngine';

export interface TourMatch {
  opponent: string;
  ourScore: number;
  theirScore: number;
}

interface OutcomeResult {
  title: string;
  fanDelta: number;
  ovrDelta: number;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
  matches?: TourMatch[];
}

interface MarketingModalProps {
  state: GameState;
  onClose: () => void;
  onMarketingAction?: (
    cost: number,
    dp: number,
    fanDelta: number,
    ovrDelta: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error',
    campaignId?: 'regional' | 'continental' | 'global_tour',
    matches?: TourMatch[],
    moraleDelta?: number
  ) => void;
  onCampaign?: (
    cost: number,
    dp: number,
    fanDelta: number,
    repDelta: number,
    moraleDelta: number,
    trustDelta: number,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error',
    ovrDelta?: number,
    campaignId?: 'regional' | 'continental' | 'global_tour'
  ) => void;
  onTourCompleted?: (summary: any) => void;
}

const SPIN_PLACEHOLDERS: string[] = [
  'Going Viral...',
  'Flight Delayed...',
  'Great Training...',
  'Jet Lag Fatigue...',
  'Stadium Sold Out...',
  'Logistical Snag...',
  'Sponsor Surge...',
  'Squad Chemistry Peak...',
  'Tough Turbulence...',
  'Local Excitement Peak...',
  'Flyer Distribution...'
];

export const MarketingModal: React.FC<MarketingModalProps> = ({
  state,
  onClose,
  onMarketingAction,
  onCampaign,
  onTourCompleted
}) => {
  const [rollingId, setRollingId] = useState<string | null>(null);
  const [flashText, setFlashText] = useState<string>('');
  const [flashCard, setFlashCard] = useState<{ id: string; success: boolean } | null>(null);
  const [lastOutcome, setLastOutcome] = useState<{ id: string; result: OutcomeResult } | null>(null);

  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const flashTimeoutRef = useRef<number | null>(null);

  const budget = state.budget || 0;
  const dp = state.skillPoints || 0;
  const fanBase = state.club.fanBase || 0;
  const tier = state.club.tier || 1;
  const country = state.club.country || 'GER';
  const isTier1 = tier === 1;
  const catchment = analyzeCatchment(state.club);

  const regionalCost = getLeagueScaledVal(tier, 250, country);
  const continentalCost = getLeagueScaledVal(tier, 1000, country);
  const globalTourCost = getLeagueScaledVal(1, 1500, country);

  const regionalFanScale = Math.max(0.08, Math.min(1.0, regionalCost / 250));
  const regionalFanHit = Math.max(1000, Math.round((15000 * regionalFanScale) / 100) * 100);
  const regionalFanMid = Math.max(400, Math.round((5000 * regionalFanScale) / 100) * 100);
  const regionalFanFlop = -Math.max(150, Math.round((2000 * regionalFanScale) / 50) * 50);

  const continentalFanScale = Math.max(0.08, Math.min(1.0, continentalCost / 1000));
  const continentalFanHit = Math.max(5000, Math.round((80000 * continentalFanScale) / 500) * 500);
  const continentalFanMid = Math.max(2500, Math.round((40000 * continentalFanScale) / 500) * 500);
  const continentalFanFlop = -Math.max(500, Math.round((10000 * continentalFanScale) / 250) * 250);

  const globalFanScale = Math.max(0.15, Math.min(1.2, globalTourCost / 1500));
  const globalFanSuccess = Math.max(2000, Math.round((15000 * globalFanScale) / 500) * 500);
  const globalFanFail = Math.max(500, Math.round((2500 * globalFanScale) / 100) * 100);

  const hasGlobalTourBudget = budget >= globalTourCost;
  const isTourCompletedThisSeason = (state.globalToursThisSeason || 0) >= 1;
  const canAccessGlobalTour = isTier1 && hasGlobalTourBudget && !isTourCompletedThisSeason;

  const tourTitle = state.club.country === 'USA'
    ? 'European Pre-Season Tour'
    : state.club.country === 'ECU'
    ? 'European Showcase Tour'
    : 'Global Tour (Asia/USA)';

  const tourDesc = state.club.country === 'USA'
    ? 'Showcase matches against European giants to expand global brand and hone squad chemistry.'
    : state.club.country === 'ECU'
    ? 'High-profile showcase matches across Europe and the Americas to elevate international standing.'
    : 'Expand global brand and test squad fitness. Marquee international showcase directly impacting overall rating.';

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (rollingId === null) return;
    const blockEscapeDuringRoll = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscapeDuringRoll, true);
    return () => window.removeEventListener('keydown', blockEscapeDuringRoll, true);
  }, [rollingId]);

  const handleLaunchCampaign = (
    campaignId: 'regional' | 'continental' | 'global_tour',
    cost: number,
    dpCost: number,
    rollOutcome: () => OutcomeResult
  ) => {
    if (rollingId !== null) return;

    setRollingId(campaignId);
    setFlashText(SPIN_PLACEHOLDERS[0]);
    setFlashCard(null);

    // Rapidly update flashText every 80ms with randomized placeholders
    intervalRef.current = window.setInterval(() => {
      const randomIndex = Math.floor(Math.random() * SPIN_PLACEHOLDERS.length);
      setFlashText(SPIN_PLACEHOLDERS[randomIndex]);
    }, 80);

    // After 2000ms, lock in the mathematical result
    timeoutRef.current = window.setTimeout(() => {
      if (intervalRef.current) clearInterval(intervalRef.current);

      const outcome = rollOutcome();
      const isSuccess = outcome.type === 'success';

      // Lock result & flash card background for 500ms
      setFlashCard({ id: campaignId, success: isSuccess });
      setLastOutcome({ id: campaignId, result: outcome });
      setRollingId(null);

      const tourMoraleDelta = campaignId === 'global_tour' ? (isSuccess ? 30 : -15) : 0;

      // Trigger state handler
      if (onMarketingAction) {
        onMarketingAction(cost, dpCost, outcome.fanDelta, outcome.ovrDelta, outcome.message, outcome.type, campaignId, outcome.matches, tourMoraleDelta);
      } else if (onCampaign) {
        onCampaign(cost, dpCost, outcome.fanDelta, 0, tourMoraleDelta, 0, outcome.message, outcome.type, outcome.ovrDelta, campaignId);
      }

      if (campaignId === 'global_tour' && outcome.matches && onTourCompleted) {
        onTourCompleted({
          matches: outcome.matches,
          fansGained: outcome.fanDelta,
          ovrChange: outcome.ovrDelta,
          cost: globalTourCost,
          clubName: state.club.name,
          moraleChange: tourMoraleDelta
        });
      }

      // Clear the 500ms flash
      flashTimeoutRef.current = window.setTimeout(() => {
        setFlashCard(null);
      }, 500);
    }, 2000);
  };

  // Card 1: Regional Fan Promo
  const runRegionalPromo = () => {
    if (budget < regionalCost || rollingId !== null) return;
    handleLaunchCampaign('regional', regionalCost, 0, () => {
      const roll = Math.random();
      if (roll < 0.60) {
        return {
          title: 'Regional Hit!',
          fanDelta: regionalFanHit,
          ovrDelta: 0,
          type: 'success',
          message: `Regional Promo Hit! Grassroots hype sparks local community excitement (+${regionalFanHit.toLocaleString()} Fans).`
        };
      } else if (roll < 0.90) {
        return {
          title: 'Break Even',
          fanDelta: regionalFanMid,
          ovrDelta: 0,
          type: 'info',
          message: `Regional Promo: Modest district turnout (+${regionalFanMid.toLocaleString()} Fans).`
        };
      } else {
        return {
          title: 'Promo Flop',
          fanDelta: regionalFanFlop,
          ovrDelta: 0,
          type: 'error',
          message: `Regional Promo Flop: Tone-deaf flyers discarded by local fans (${regionalFanFlop.toLocaleString()} Fans).`
        };
      }
    });
  };

  // Card 2: Continental Summer Tour (+ 1 DP)
  const runContinentalTour = () => {
    if (budget < continentalCost || dp < 1 || rollingId !== null) return;
    handleLaunchCampaign('continental', continentalCost, 1, () => {
      const roll = Math.random();
      if (roll < 0.20) {
        return {
          title: 'Tour Smash Hit!',
          fanDelta: continentalFanHit,
          ovrDelta: 0,
          type: 'success',
          message: `Continental Tour Smash Hit! Sold-out stadiums abroad build international fanbase (+${continentalFanHit.toLocaleString()} Fans).`
        };
      } else if (roll < 0.70) {
        return {
          title: 'Tour Success',
          fanDelta: continentalFanMid,
          ovrDelta: 0,
          type: 'success',
          message: `Continental Tour Success: Overseas supporter chapters established (+${continentalFanMid.toLocaleString()} Fans).`
        };
      } else {
        return {
          title: 'Logistical Nightmare',
          fanDelta: continentalFanFlop,
          ovrDelta: 0,
          type: 'error',
          message: `Logistical Nightmare! Travel delays and exhausted squad spark friction (${continentalFanFlop.toLocaleString()} Fans).`
        };
      }
    });
  };

  const getTourOpponents = (clubCountry: string) => {
    const usaPool = ['Real Madrid', 'Bayern Munich', 'Arsenal', 'Barcelona', 'Man City', 'PSG', 'Juventus', 'AC Milan', 'Liverpool', 'Dortmund'];
    const ecuPool = ['Boca Juniors', 'Flamengo', 'River Plate', 'Palmeiras', 'Santos', 'Colo-Colo', 'Sao Paulo', 'Penarol', 'Independiente'];
    const defaultPool = ['LA Galaxy', 'Tokyo FC', 'Sydney FC', 'NY City FC', 'Al Hilal', 'Yokohama FM', 'Seattle Sounders', 'Melbourne Victory', 'Urawa Reds', 'Al Nassr', 'Inter Miami'];
    
    const pool = clubCountry === 'USA' ? usaPool : clubCountry === 'ECU' ? ecuPool : defaultPool;
    return [...pool].sort(() => 0.5 - Math.random()).slice(0, 3);
  };

  // Card 3: Global Tour (Tier 1 Exclusive)
  const runGlobalTour = () => {
    if (!canAccessGlobalTour || rollingId !== null) return;
    handleLaunchCampaign('global_tour', globalTourCost, 0, () => {
      const roll = Math.random();
      const isSuccess = roll < 0.75;
      const opponents = getTourOpponents(country);
      const matches: TourMatch[] = opponents.map((opp) => {
        let ourScore = 0;
        let theirScore = 0;
        if (!isSuccess) {
          ourScore = Math.floor(Math.random() * 2);
          theirScore = Math.floor(Math.random() * 3) + 1;
        } else {
          ourScore = Math.floor(Math.random() * 3) + 1;
          theirScore = Math.floor(Math.random() * 2);
        }
        return { opponent: opp, ourScore, theirScore };
      });

      if (isSuccess) {
        return {
          title: `${tourTitle} Triumph!`,
          fanDelta: globalFanSuccess,
          ovrDelta: 1,
          type: 'success',
          message: `${tourTitle} Triumph! Electrifying showcase matches surge squad chemistry (+${globalFanSuccess.toLocaleString()} Fans, +1 OVR).`,
          matches
        };
      } else {
        return {
          title: `${tourTitle} Disaster!`,
          fanDelta: globalFanFail,
          ovrDelta: -2,
          type: 'error',
          message: `${tourTitle} Disaster! Punishing jet lag, fatigue, and knocks derail preparation (+${globalFanFail.toLocaleString()} Fans, -2 OVR).`,
          matches
        };
      }
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#18191F]/45 backdrop-blur-sm overflow-y-auto text-left cursor-pointer"
      onClick={() => {
        if (rollingId === null) onClose();
      }}
    >
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-white text-[#18191F] rounded-[28px] sm:rounded-[32px] border border-[#E6E3DC] shadow-[0_24px_64px_rgba(24,25,31,0.18)] flex flex-col max-h-[92vh] sm:max-h-[88vh] min-h-0 my-auto overflow-hidden cursor-default shrink-0"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-[#E6E3DC] bg-[#FAF9F6] flex items-center justify-between shrink-0 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#E6E3DC] flex items-center justify-center text-purple-700 text-base shadow-sm shrink-0">
              <i className="fa-solid fa-bullhorn"></i>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-700 mb-0.5">
                Marketing & PR
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#18191F] tracking-tight leading-tight">
                Commercial Campaigns
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={rollingId !== null}
            className="w-9 h-9 rounded-full bg-[#F5F4F0] hover:bg-[#EAE7E0] border border-[#E6E3DC] flex items-center justify-center text-[#6B7280] hover:text-[#18191F] disabled:opacity-30 transition cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Boardroom HUD Banner */}
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div>
              <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                Treasury
              </div>
              <div className="text-base sm:text-lg font-bold tabular-nums text-[#18191F]">
                {formatMoney(budget, country)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                Director Points
              </div>
              <div className="text-base sm:text-lg font-bold tabular-nums text-purple-700 flex items-center gap-1.5">
                <i className="fa-solid fa-graduation-cap text-xs"></i>
                <span>{dp} DP</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                Global Fanbase
              </div>
              <div className="text-base sm:text-lg font-bold tabular-nums text-emerald-700 flex items-center gap-1.5">
                <i className="fa-solid fa-users text-xs"></i>
                <span>{(fanBase ?? 0).toLocaleString()}</span>
              </div>
            </div>
            <div className="text-right sm:text-left">
              <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                Soft Stadium Ceiling
              </div>
              <div className="text-base sm:text-lg font-bold tabular-nums text-sky-700 flex items-center gap-1.5 justify-end sm:justify-start">
                <i className="fa-solid fa-building-shield text-xs"></i>
                <span>{(catchment?.softCapacityCeiling ?? 15000).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Demographic Bypass Context */}
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3 sm:p-3.5 flex items-start gap-3 text-xs text-[#4B5563]">
            <i className="fa-solid fa-circle-info text-purple-700 text-sm mt-0.5 shrink-0"></i>
            <div className="leading-relaxed">
              <span className="font-bold text-[#18191F]">Addressable Global Market: </span>
              Campaign rewards expand your global fanbase, which organically raises your stadium soft capacity ceiling in demographic simulations without artificially bloating immediate matchday attendance.
            </div>
          </div>

          {/* Last Roll Outcome Receipt */}
          {lastOutcome && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3.5 sm:p-4 rounded-2xl border text-xs flex flex-col gap-3 shadow-sm ${
                lastOutcome.result.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : lastOutcome.result.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
              }`}
            >
              <div className="flex items-center justify-between gap-3 w-full">
                <div className="flex items-center gap-2.5 min-w-0">
                  <i
                    className={`fa-solid text-sm sm:text-base shrink-0 ${
                      lastOutcome.result.type === 'success'
                        ? 'fa-circle-check text-emerald-700'
                        : lastOutcome.result.type === 'error'
                        ? 'fa-circle-exclamation text-rose-700'
                        : 'fa-circle-info text-sky-700'
                    }`}
                  ></i>
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] text-[#18191F] flex items-center gap-2 flex-wrap">
                      <span>{lastOutcome.result.title}</span>
                      {lastOutcome.result.ovrDelta !== 0 && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold tabular-nums border ${
                          lastOutcome.result.ovrDelta > 0 ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-rose-100 text-rose-800 border-rose-200'
                        }`}>
                          {lastOutcome.result.ovrDelta > 0 ? `+${lastOutcome.result.ovrDelta}` : lastOutcome.result.ovrDelta} OVR
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#4B5563] truncate sm:whitespace-normal">
                      {lastOutcome.result.message}
                    </div>
                  </div>
                </div>
                <div className="font-bold tabular-nums text-xs sm:text-sm shrink-0 text-[#18191F]">
                  {(lastOutcome.result.fanDelta ?? 0) > 0
                    ? `+${(lastOutcome.result.fanDelta ?? 0).toLocaleString()}`
                    : (lastOutcome.result.fanDelta ?? 0).toLocaleString()}{' '}
                  Fans
                </div>
              </div>

              {/* Tour Exhibition Game Results */}
              {lastOutcome.result.matches && lastOutcome.result.matches.length > 0 && (
                <div className="pt-2.5 border-t border-black/10 w-full">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <i className="fa-solid fa-futbol text-[9px]"></i>
                      <span>Exhibition Match Results</span>
                    </span>
                    <span className="text-[10px] text-[#6B7280] font-normal">
                      3 Fixtures Completed
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {lastOutcome.result.matches.map((m, idx) => {
                      const isWin = m.ourScore > m.theirScore;
                      const isLoss = m.ourScore < m.theirScore;
                      return (
                        <div
                          key={idx}
                          className="bg-white border border-[#E6E3DC] rounded-xl px-3 py-2 flex items-center justify-between gap-2 shadow-sm"
                        >
                          <span
                            className="text-xs font-semibold text-[#18191F] truncate max-w-[85px] sm:max-w-[100px]"
                            title={state.club.name}
                          >
                            {state.club.shortName || state.club.name}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md border ${
                                isWin
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : isLoss
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-[#F5F4F0] text-[#4B5563] border-[#E6E3DC]'
                              }`}
                            >
                              {m.ourScore} : {m.theirScore}
                            </span>
                          </div>
                          <span
                            className="text-xs text-[#4B5563] truncate max-w-[85px] sm:max-w-[100px] text-right"
                            title={m.opponent}
                          >
                            {m.opponent}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* 3 Campaign Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Regional Fan Promo */}
            <motion.div
              animate={
                flashCard?.id === 'regional'
                  ? { scale: [1, 1.025, 1], transition: { duration: 0.5, ease: 'easeOut' } }
                  : {}
              }
              className={`rounded-2xl p-5 flex flex-col justify-between transition-all shadow-sm ${
                flashCard?.id === 'regional'
                  ? flashCard.success
                    ? 'bg-emerald-50 border border-emerald-400 shadow-md'
                    : 'bg-rose-50 border border-rose-400 shadow-md'
                  : 'bg-[#FAF9F6] border border-[#E6E3DC] hover:border-[#C7C4BC]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E6E3DC] flex items-center justify-center text-sky-700 text-base">
                    <i className="fa-solid fa-signs-post"></i>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg">
                    {formatMoney(regionalCost, country)}
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Risk: Low
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-[#4B5563] border border-[#E6E3DC]">
                    Potential: Modest
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#18191F] mb-1">Regional Fan Promo</h3>
                <p className="text-[11px] text-[#6B7280] mb-4 leading-relaxed">
                  Safe, modest fan growth via local billboards, community radio spots, and school vouchers.
                </p>

                {/* Fixed-Height Div for Flash Text or Resting Preview (Zero UI Jitter) */}
                <div className="h-14 w-full rounded-xl bg-white border border-[#E6E3DC] mb-5 flex flex-col justify-center px-3 overflow-hidden relative">
                  {rollingId === 'regional' ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <div className="text-[9px] uppercase tracking-wider text-purple-700 font-bold flex items-center gap-1.5 animate-pulse mb-0.5">
                        <i className="fa-solid fa-arrows-spin fa-spin text-[10px]"></i>
                        <span>Spinning...</span>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-amber-700 tracking-tight truncate w-full text-center animate-pulse">
                        {flashText}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-purple-500 via-amber-500 to-purple-500 animate-pulse" />
                    </div>
                  ) : (
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">Peak Gain:</span>
                        <span className="font-bold tabular-nums text-emerald-700">+{regionalFanHit.toLocaleString()} Fans</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">Worst Case:</span>
                        <span className="font-bold tabular-nums text-rose-700">{regionalFanFlop.toLocaleString()} Fans</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={runRegionalPromo}
                disabled={budget < regionalCost || rollingId !== null}
                className="w-full bg-[#18191F] hover:bg-[#2A2C35] disabled:bg-[#EFECE4] disabled:text-[#9A9890] border border-[#18191F] disabled:border-[#E6E3DC] text-white font-bold text-xs py-3 px-3 rounded-xl transition shadow-sm cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {rollingId === 'regional' ? (
                  <>
                    <i className="fas fa-circle-notch fa-spin"></i>
                    <span>Spinning Wheel...</span>
                  </>
                ) : budget < regionalCost ? (
                  <span>Insufficient Funds</span>
                ) : (
                  <>
                    <i className="fa-solid fa-paper-plane text-sky-300"></i>
                    <span>Launch Promo ({formatMoney(regionalCost, country)})</span>
                  </>
                )}
              </button>
            </motion.div>

            {/* Card 2: Continental Summer Tour */}
            <motion.div
              animate={
                flashCard?.id === 'continental'
                  ? { scale: [1, 1.025, 1], transition: { duration: 0.5, ease: 'easeOut' } }
                  : {}
              }
              className={`rounded-2xl p-5 flex flex-col justify-between transition-all shadow-sm ${
                flashCard?.id === 'continental'
                  ? flashCard.success
                    ? 'bg-emerald-50 border border-emerald-400 shadow-md'
                    : 'bg-rose-50 border border-rose-400 shadow-md'
                  : 'bg-[#FAF9F6] border border-[#E6E3DC] hover:border-[#C7C4BC]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E6E3DC] flex items-center justify-center text-purple-700 text-base">
                    <i className="fa-solid fa-plane-departure"></i>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold tabular-nums text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-lg">
                      {formatMoney(continentalCost, country)}
                    </span>
                    <span className="text-xs font-bold tabular-nums text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded-lg flex items-center gap-1">
                      <i className="fa-solid fa-graduation-cap text-[9px]"></i> 1 DP
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Risk: Medium
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-[#4B5563] border border-[#E6E3DC]">
                    Potential: High
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#18191F] mb-1">Continental Summer Tour</h3>
                <p className="text-[11px] text-[#6B7280] mb-4 leading-relaxed">
                  Medium risk, high fan growth through pre-season showcase friendlies in European media hubs.
                </p>

                {/* Fixed-Height Div for Flash Text or Resting Preview (Zero UI Jitter) */}
                <div className="h-14 w-full rounded-xl bg-white border border-[#E6E3DC] mb-5 flex flex-col justify-center px-3 overflow-hidden relative">
                  {rollingId === 'continental' ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <div className="text-[9px] uppercase tracking-wider text-purple-700 font-bold flex items-center gap-1.5 animate-pulse mb-0.5">
                        <i className="fa-solid fa-arrows-spin fa-spin text-[10px]"></i>
                        <span>Spinning...</span>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-amber-700 tracking-tight truncate w-full text-center animate-pulse">
                        {flashText}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-purple-500 via-amber-500 to-purple-500 animate-pulse" />
                    </div>
                  ) : (
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">Peak Gain:</span>
                        <span className="font-bold tabular-nums text-emerald-700">+{continentalFanHit.toLocaleString()} Fans</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">Worst Case:</span>
                        <span className="font-bold tabular-nums text-rose-700">{continentalFanFlop.toLocaleString()} Fans</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={runContinentalTour}
                disabled={budget < continentalCost || dp < 1 || rollingId !== null}
                className="w-full bg-[#18191F] hover:bg-[#2A2C35] disabled:bg-[#EFECE4] disabled:text-[#9A9890] border border-[#18191F] disabled:border-[#E6E3DC] text-white font-bold text-xs py-3 px-3 rounded-xl transition shadow-sm cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {rollingId === 'continental' ? (
                  <>
                    <i className="fas fa-circle-notch fa-spin"></i>
                    <span>Spinning Wheel...</span>
                  </>
                ) : budget < continentalCost ? (
                  <span>Need {formatMoney(continentalCost, country)} Budget</span>
                ) : dp < 1 ? (
                  <span>Need 1 Director Point</span>
                ) : (
                  <>
                    <i className="fa-solid fa-route text-purple-300"></i>
                    <span>Book Tour ({formatMoney(continentalCost, country)} + 1 DP)</span>
                  </>
                )}
              </button>
            </motion.div>

            {/* Card 3: Global Tour */}
            <motion.div
              animate={
                flashCard?.id === 'global_tour'
                  ? { scale: [1, 1.025, 1], transition: { duration: 0.5, ease: 'easeOut' } }
                  : {}
              }
              className={`rounded-2xl p-5 flex flex-col justify-between transition-all shadow-sm ${
                flashCard?.id === 'global_tour'
                  ? flashCard.success
                    ? 'bg-emerald-50 border border-emerald-400 shadow-md'
                    : 'bg-rose-50 border border-rose-400 shadow-md'
                  : isTier1
                  ? 'bg-[#FAF9F6] border border-emerald-200 hover:border-emerald-300'
                  : 'bg-[#F5F4F0] border border-[#E6E3DC] opacity-75'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 text-base">
                    <i className="fa-solid fa-earth-americas"></i>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold tabular-nums text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                      {formatMoney(globalTourCost, country)}
                    </span>
                    {isTourCompletedThisSeason ? (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-lg flex items-center gap-1">
                        <i className="fa-solid fa-check text-[9px]"></i> Completed (1/1)
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-lg">
                        Tier 1 Req
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Risk: High (25% Disaster)
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Potential: +1 OVR Surge
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#18191F] mb-1">{tourTitle}</h3>
                <p className="text-[11px] text-[#6B7280] mb-4 leading-relaxed">
                  {tourDesc}
                </p>

                {/* Fixed-Height Div for Flash Text or Resting Preview (Zero UI Jitter) */}
                <div className="h-14 w-full rounded-xl bg-white border border-[#E6E3DC] mb-5 flex flex-col justify-center px-3 overflow-hidden relative">
                  {rollingId === 'global_tour' ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <div className="text-[9px] uppercase tracking-wider text-emerald-700 font-bold flex items-center gap-1.5 animate-pulse mb-0.5">
                        <i className="fa-solid fa-arrows-spin fa-spin text-[10px]"></i>
                        <span>Spinning...</span>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-amber-700 tracking-tight truncate w-full text-center animate-pulse">
                        {flashText}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-emerald-500 via-amber-500 to-emerald-500 animate-pulse" />
                    </div>
                  ) : isTourCompletedThisSeason ? (
                    (() => {
                      const tourMatches = state.latestTourMatches || (lastOutcome?.id === 'global_tour' ? lastOutcome.result.matches : undefined);
                      if (tourMatches && tourMatches.length > 0) {
                        const wins = tourMatches.filter((m) => m.ourScore > m.theirScore).length;
                        const draws = tourMatches.filter((m) => m.ourScore === m.theirScore).length;
                        const losses = tourMatches.filter((m) => m.ourScore < m.theirScore).length;
                        return (
                          <div className="space-y-1 text-[11px]">
                            <div className="flex justify-between items-center">
                              <span className="text-[#6B7280]">Exhibition Record:</span>
                              <span className="font-bold tabular-nums text-emerald-700">
                                {wins}W · {draws}D · {losses}L
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#6B7280]">Season Tour:</span>
                              <span className="font-semibold text-emerald-700 flex items-center gap-1">
                                <i className="fa-solid fa-check text-[9px]"></i> 3 Matches Completed
                              </span>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between items-center">
                            <span className="text-[#6B7280]">Season Status:</span>
                            <span className="font-bold text-emerald-700 flex items-center gap-1">
                              <i className="fa-solid fa-check text-[9px]"></i> Tour Completed
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-[#6B7280]">Exhibitions:</span>
                            <span className="text-[#18191F] font-semibold">3 Fixtures Finished</span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">75% Success:</span>
                        <span className="font-bold tabular-nums text-emerald-700">+{globalFanSuccess.toLocaleString()} Fans, +1 OVR</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[#6B7280]">25% Disaster:</span>
                        <span className="font-bold tabular-nums text-rose-700">+{globalFanFail.toLocaleString()} Fans, -2 OVR</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={runGlobalTour}
                disabled={!canAccessGlobalTour || rollingId !== null}
                className="w-full bg-[#18191F] hover:bg-[#2A2C35] disabled:bg-[#EFECE4] disabled:text-[#9A9890] border border-[#18191F] disabled:border-[#E6E3DC] text-white font-bold text-xs py-3 px-3 rounded-xl transition shadow-sm cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {rollingId === 'global_tour' ? (
                  <>
                    <i className="fas fa-circle-notch fa-spin"></i>
                    <span>Spinning Wheel...</span>
                  </>
                ) : isTourCompletedThisSeason ? (
                  <>
                    <i className="fa-solid fa-check text-emerald-600"></i>
                    <span>Completed This Season</span>
                  </>
                ) : !isTier1 ? (
                  <span>Requires Tier 1 Division</span>
                ) : !hasGlobalTourBudget ? (
                  <span>Need {formatMoney(globalTourCost, country)} Budget</span>
                ) : (
                  <>
                    <i className="fa-solid fa-plane-departure text-emerald-300"></i>
                    <span>Launch Tour ({formatMoney(globalTourCost, country)})</span>
                  </>
                )}
              </button>
            </motion.div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-[#E6E3DC] bg-[#FAF9F6] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280] shrink-0">
          <div className="flex items-center gap-2 text-[#6B7280]">
            <i className="fa-solid fa-shield-halved text-purple-700"></i>
            <span>Campaign rolls resolve with mathematical fairness calibrated to club stature.</span>
          </div>
          <button
            onClick={onClose}
            disabled={rollingId !== null}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#EFECE4] border border-[#E6E3DC] text-[#18191F] disabled:opacity-50 transition cursor-pointer text-xs font-semibold"
          >
            Close Desk
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
