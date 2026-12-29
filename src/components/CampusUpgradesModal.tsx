import React from 'react';
import { motion } from 'motion/react';
import type { CampusUpgradeId, GameState } from '../types';
import { formatMoney, getCountryMult } from '../data/gameConstants';
import {
  CAMPUS_UPGRADE_SPECS,
  evaluateCampusUpgradePurchase,
  getCampusUpgradeEffects,
  normalizeCampusUpgrades,
} from '../engine/campusUpgrades';

interface CampusUpgradesModalProps {
  state: GameState;
  onClose: () => void;
  onUpgradeCampus: (id: CampusUpgradeId) => void;
}

export const CampusUpgradesModal: React.FC<CampusUpgradesModalProps> = ({
  state,
  onClose,
  onUpgradeCampus,
}) => {
  const country = state.club.country || 'GER';
  const cMult = getCountryMult(country);
  const currentUpgrades = normalizeCampusUpgrades(state.campusUpgrades);
  const effects = getCampusUpgradeEffects(currentUpgrades);
  const fmt = (k: number) => formatMoney(k, country);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      onClick={onClose}
      className="fixed inset-0 bg-[#18191F]/45 flex flex-col items-center p-2.5 sm:p-4 justify-center z-[60] backdrop-blur-sm cursor-pointer overflow-y-auto overscroll-contain"
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        data-testid="campus-upgrades-modal"
        className="bg-white text-[#18191F] w-full sm:max-w-lg rounded-[28px] sm:rounded-[32px] shadow-[0_24px_64px_rgba(24,25,31,0.18)] border border-[#E6E3DC] pointer-events-auto relative cursor-default max-h-[90vh] min-h-0 my-auto flex flex-col overflow-hidden shrink-0"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E6E3DC] flex items-center justify-between gap-3 bg-[#FAF9F6] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center text-base shrink-0">
              <i className="fa-solid fa-city" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700">
                Capital Infrastructure · {state.club.name}
              </div>
              <h3 className="text-lg font-black text-[#18191F] tracking-tight leading-tight truncate">
                Campus Upgrades
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] flex items-center justify-center text-[#6B7280] hover:text-[#18191F] transition cursor-pointer shrink-0"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3 custom-scrollbar text-left">
          {/* Live Treasury & Active Campus Bonus Strip */}
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-[10px] font-semibold text-[#6B7280] block">Available Cash</span>
              <span
                className={`text-base font-black tabular-nums ${
                  state.budget >= 0 ? 'text-[#18191F]' : 'text-rose-700'
                }`}
              >
                {fmt(state.budget)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 justify-end text-[10px] font-bold">
              {effects.upkeepReductionPct > 0 && (
                <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  -{effects.upkeepReductionPct}% Upkeep
                </span>
              )}
              {effects.commercialRevenueBonusPct > 0 && (
                <span className="px-2 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200">
                  +{effects.commercialRevenueBonusPct}% Rev
                </span>
              )}
              {effects.injuryReductionPct > 0 && (
                <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                  -{effects.injuryReductionPct}% Wear
                </span>
              )}
              {effects.upkeepReductionPct === 0 &&
                effects.commercialRevenueBonusPct === 0 &&
                effects.injuryReductionPct === 0 && (
                  <span className="text-[#6B7280] font-medium">
                    No upgrades built yet · Lowers Luxury Tax cash overhang
                  </span>
                )}
            </div>
          </div>

          <p className="text-[11px] text-[#6B7280] leading-relaxed">
            Reinvest surplus cash into permanent 3D expansions visible on your Training Pitch and Club HQ. Requires Tier 3+ and full cash funding (no overdraft debt).
          </p>

          {/* Upgrade Cards */}
          <div className="space-y-2.5">
            {CAMPUS_UPGRADE_SPECS.map((spec) => {
              const evalRes = evaluateCampusUpgradePurchase({
                id: spec.id,
                campusUpgrades: currentUpgrades,
                budgetK: state.budget,
                clubTier: state.club.tier,
                countryMult: cMult,
              });
              const currentLevel = evalRes.currentLevel;
              const nextSpec = evalRes.tierSpec;

              return (
                <div
                  key={spec.id}
                  data-testid={`campus-upgrade-card-${spec.id}`}
                  className="bg-white border border-[#E6E3DC] rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#F5F4F0] border border-[#E6E3DC] text-[#18191F] flex items-center justify-center text-sm shrink-0">
                        <i className={`fa-solid ${spec.icon}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#18191F] leading-tight">
                          {spec.name}
                        </div>
                        <div className="text-[10px] text-[#6B7280] mt-0.5 leading-snug">
                          {spec.shortDesc}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {[1, 2].map((lvl) => (
                        <span
                          key={lvl}
                          className={`w-5 h-2 rounded-sm ${
                            currentLevel >= lvl ? 'bg-emerald-600' : 'bg-[#E6E3DC]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {nextSpec ? (
                    <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#18191F]">
                          Level {nextSpec.level}: {nextSpec.title}
                        </div>
                        <div className="text-[10px] text-[#4B5563] mt-0.5 leading-snug">
                          {nextSpec.summary}
                        </div>
                        <div className="text-[10px] font-bold text-emerald-700 mt-1">
                          {nextSpec.effectTag} · Visible on {spec.scene === 'training' ? 'Training Pitch' : 'Club HQ'}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`campus-upgrade-btn-${spec.id}`}
                        disabled={!evalRes.allowed}
                        onClick={() => onUpgradeCampus(spec.id)}
                        className={`px-3 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          evalRes.allowed
                            ? 'bg-[#18191F] hover:bg-[#2A2C35] text-white active:scale-95'
                            : 'bg-[#EAE7E0] text-[#9CA3AF] cursor-not-allowed'
                        }`}
                      >
                        Build · {fmt(evalRes.costK)}
                      </button>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11px] font-bold text-emerald-800 flex items-center justify-between">
                      <span>Max Level Built (Level 2)</span>
                      <span>{spec.tiers[1].effectTag}</span>
                    </div>
                  )}

                  {nextSpec && !evalRes.allowed && evalRes.reason && (
                    <div className="text-[10px] font-medium text-amber-800">
                      {evalRes.reason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E6E3DC] bg-[#FAF9F6] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-[#18191F] hover:bg-[#2A2C35] text-white font-bold text-sm py-2.5 rounded-2xl transition active:scale-95 cursor-pointer"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
