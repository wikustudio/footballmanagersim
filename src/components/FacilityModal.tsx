import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { FacilityInvestmentLevel, GameState, Language } from '../types';
import { t as tr } from '../data/translations';
import { formatMoney, getAcademyCallUpCap, getAcademyScoutCap } from '../data/gameConstants';
import { YOUTH_ACADEMY_MILESTONES, MEDICAL_CENTER_MILESTONES } from '../engine/seasonSimEngine';
import { computeFacilityUpkeepPreview, getTotalSeasonFacilityProjects } from '../engine/facilityHelpers';
import {
  FACILITY_INVESTMENT_ORDER,
  FACILITY_INVESTMENT_PROFILES,
  getAcademyTierMeta,
  getMedicalTierMeta,
  resolveAcademyOperations,
  resolveMedicalOperations,
} from '../engine/facilitiesOperationsEngine';

export interface FacilityModalProps {
  type: 'academy' | 'medical';
  state: GameState;
  lang: Language;
  cost: number;
  onClose: () => void;
  onConfirm: () => void;
  onDowngrade?: () => void;
  onUpdateInvestment?: (level: FacilityInvestmentLevel) => void;
  canAfford: boolean;
}

export const FacilityModal: React.FC<FacilityModalProps> = ({
  type,
  state,
  lang,
  cost,
  onClose,
  onConfirm,
  onDowngrade,
  onUpdateInvestment,
  canAfford,
}) => {
  const isDe = lang === 'de';
  const t = (en: string, de?: string) => tr(lang, en, de);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const isAcademy = type === 'academy';
  const { currentLevel, nextLevel, isMax, currentUpkeep, newUpkeep } = computeFacilityUpkeepPreview(state, type);
  const thisFacilityUpgraded = isAcademy
    ? (state.academyUpgradedThisSeason || 0) >= 1
    : (state.medicalUpgradedThisSeason || 0) >= 1;
  const totalProjects = getTotalSeasonFacilityProjects(state);
  const callUpCap = getAcademyCallUpCap(currentLevel);
  const scoutCap = getAcademyScoutCap(currentLevel);
  const milestones = isAcademy ? YOUTH_ACADEMY_MILESTONES : MEDICAL_CENTER_MILESTONES;

  const acadOps = resolveAcademyOperations({
    academyLevel: state.club.academyLevel || 1,
    investment: state.academyInvestment,
    scoutingDialPct: state.academyScoutingDial,
    year: state.year,
    clubId: state.club.id ?? state.club.name,
    existingIntakeYear: state.academyIntakeYear,
    existingIntakeCycle: state.academyIntakeCycle,
    coach: state.currentCoach,
    clubIdentity: state.clubIdentity,
    hasTalentscoutSkill: (state.managerSkills || []).includes('talentscout'),
  });
  const medOps = resolveMedicalOperations({
    medicalLevel: state.club.medicalLevel || 1,
    investment: state.medicalInvestment,
    tactic: state.tactic || 'Total Football',
    tacticalTempo: state.tacticalTempo,
    tacticalPressing: state.tacticalPressing,
    activeFronts: 2 + (state.euroStatus ? 1 : 0),
    squadSize: state.club.squadSize ?? 24,
    squadAvgAge: state.squadAvgAge ?? 25.8,
    cmoLevel: state.executiveStaff?.cmoLevel ?? 0,
  });

  const activeTierLabel = isAcademy ? acadOps.tierLabel : medOps.tierLabel;
  const nextTierLabel = isAcademy ? acadOps.nextTierLabel : medOps.nextTierLabel;
  const activeInvestment = isAcademy ? acadOps.investment : medOps.investment;
  const baseUnscaledUpkeep = Math.max(
    1,
    Math.round(currentUpkeep / (FACILITY_INVESTMENT_PROFILES[activeInvestment].upkeepMultiplier || 1))
  );

  const cycleBadgeTone =
    acadOps.intakeTone === 'amber'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : acadOps.intakeTone === 'emerald'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : acadOps.intakeTone === 'rose'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-sky-50 text-sky-700 border-sky-200';
  const loadBadgeTone =
    medOps.loadTone === 'rose'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : medOps.loadTone === 'amber'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : medOps.loadTone === 'sky'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-2.5 sm:p-4 bg-[#18191F]/45 backdrop-blur-sm text-left cursor-pointer overflow-y-auto overscroll-contain"
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E6E3DC] rounded-[28px] sm:rounded-[32px] max-w-lg w-full shadow-[0_24px_64px_rgba(24,25,31,0.18)] relative flex flex-col max-h-[92vh] sm:max-h-[88vh] min-h-0 my-auto shrink-0 overflow-hidden cursor-default"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#E6E3DC] bg-[#FAF9F6] flex items-center justify-between shrink-0 relative z-10">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl bg-white border border-[#E6E3DC] flex items-center justify-center ${
                isAcademy ? 'text-emerald-700' : 'text-rose-700'
              } text-base shadow-sm shrink-0`}
            >
              <i className={`fas ${isAcademy ? 'fa-seedling' : 'fa-heart-pulse'}`}></i>
            </div>
            <div>
              <div
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  isAcademy ? 'text-emerald-700' : 'text-rose-700'
                } mb-0.5`}
              >
                {isAcademy
                  ? t('Development Infrastructure', 'Jugend-Infrastruktur')
                  : t('Sports Science & Longevity', 'Medizinische Abteilung')}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#18191F] tracking-tight leading-tight">
                {isAcademy
                  ? t(`Youth Academy · ${activeTierLabel}`, `Jugendakademie · ${activeTierLabel}`)
                  : t(`Medical Dept. · ${activeTierLabel}`, `Medizinzentrum · ${activeTierLabel}`)}
              </h2>
            </div>
          </div>
          <button
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#EAE7E0] text-[#6B7280] hover:text-[#18191F] flex items-center justify-center transition border border-[#E6E3DC] cursor-pointer shrink-0"
          >
            <i className="fas fa-xmark text-xs"></i>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">
          {/* Active Operational Telemetry */}
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  {isAcademy ? t(`${state.year} Intake Cycle`, `${state.year} Jahrgang`) : t('Department Load', 'Abteilungs-Auslastung')}
                </div>
                <div className="text-sm font-black text-[#18191F] truncate">
                  {activeTierLabel}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                  isAcademy ? cycleBadgeTone : loadBadgeTone
                }`}
              >
                {isAcademy ? acadOps.intakeLabel : `${medOps.loadStatus} · ${medOps.loadScore}/100`}
              </span>
            </div>

            {isAcademy ? (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Pathway</div>
                  <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">
                    {acadOps.pathwayScore}/100
                  </div>
                </div>
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Breakthrough</div>
                  <div className="text-sm font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {acadOps.starChancePct}%
                  </div>
                </div>
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Scouts / yr</div>
                  <div className="text-sm font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {scoutCap} / {callUpCap}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Recovery</div>
                  <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">
                    +{medOps.recoverySpeedPct}%
                  </div>
                </div>
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Injury Cut</div>
                  <div className="text-sm font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    -{medOps.injuryRiskReductionPct}%
                  </div>
                </div>
                <div className="bg-white border border-[#E6E3DC] rounded-xl p-2.5 text-center">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#6B7280]">Re-injury</div>
                  <div className="text-sm font-extrabold text-[#18191F] tabular-nums mt-0.5">
                    {medOps.reinjuryPreventionPct}%
                  </div>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#4B5563] leading-snug">
              {isAcademy ? `${acadOps.intakeDesc} ${acadOps.coachSynergyNote}` : medOps.intensityNote}
            </p>
          </div>

          {/* Operating Investment Dial */}
          {onUpdateInvestment && (
            <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5 space-y-2" data-testid={`facility-investment-${type}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  {t('Operating Investment', 'Betriebsbudget')}
                </span>
                <span className="text-[11px] font-semibold text-[#18191F] tabular-nums">
                  {formatMoney(currentUpkeep, state.club.country)}/yr
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FACILITY_INVESTMENT_ORDER.map((key) => {
                  const prof = FACILITY_INVESTMENT_PROFILES[key];
                  const isActive = activeInvestment === key;
                  const estCost = Math.max(1, Math.round(baseUnscaledUpkeep * prof.upkeepMultiplier));
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`facility-investment-btn-${key}`}
                      onClick={() => onUpdateInvestment(key)}
                      className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer ${
                        isActive
                          ? 'bg-[#18191F] border-[#18191F] text-white shadow-sm'
                          : 'bg-white border-[#E6E3DC] text-[#18191F] hover:bg-[#EFECE4]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{prof.label}</div>
                      <div className={`text-[9px] tabular-nums mt-0.5 ${isActive ? 'text-zinc-300' : 'text-[#6B7280]'}`}>
                        {formatMoney(estCost, state.club.country)}/yr
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[#6B7280] leading-snug">
                {FACILITY_INVESTMENT_PROFILES[activeInvestment].summary}
              </p>
            </div>
          )}

          {/* Infrastructure Progression Roadmap */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                {t('Infrastructure Pathway', 'Infrastruktur-Ausbau')}
              </span>
              <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums">
                {activeTierLabel}
              </span>
            </div>

            <div className="space-y-2">
              {milestones.map((m) => {
                const isUnlocked = currentLevel >= m.level;
                const isCurrent = currentLevel === m.level;
                const isNext = !isMax && nextLevel === m.level;

                return (
                  <div
                    key={m.level}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      isCurrent
                        ? isAcademy
                          ? 'bg-emerald-50 border-emerald-300'
                          : 'bg-rose-50 border-rose-300'
                        : isNext
                        ? 'bg-amber-50/60 border-amber-300'
                        : isUnlocked
                        ? 'bg-[#F5F4F0] border-[#E6E3DC]'
                        : 'bg-[#FAF9F6] border-[#E6E3DC] opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-extrabold tracking-tight tabular-nums flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? isAcademy
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                              : isUnlocked
                              ? 'bg-[#18191F] text-white'
                              : isNext
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-[#EAE7E0] text-[#6B7280]'
                          }`}
                        >
                          {m.level}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-[#18191F] tracking-tight truncate">
                          {isAcademy
                            ? getAcademyTierMeta(m.level).label
                            : getMedicalTierMeta(m.level).label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] tracking-tight tabular-nums shrink-0">
                        <span
                          className={
                            isCurrent
                              ? isAcademy
                                ? 'text-emerald-700 font-semibold'
                                : 'text-rose-700 font-semibold'
                              : isNext
                              ? 'text-amber-700 font-semibold'
                              : 'text-[#6B7280] font-medium'
                          }
                        >
                          {isDe ? m.badgeDe : m.badgeEn}
                        </span>
                        {isCurrent && (
                          <>
                            <span className="text-[#C7C4BC]" aria-hidden="true">·</span>
                            <span className={isAcademy ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                              {t('Active', 'Aktiv')}
                            </span>
                          </>
                        )}
                        {isNext && (
                          <>
                            <span className="text-[#C7C4BC]" aria-hidden="true">·</span>
                            <span className="text-amber-700 font-bold">
                              {t('Next', 'Nächste')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-[#4B5563] pl-8.5 leading-relaxed tabular-nums">
                      {isDe ? m.perkDe : m.perkEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Financial & Upkeep Summary Bento */}
          <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-4 space-y-2.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-[10px] font-semibold text-[#6B7280] uppercase tracking-wider">
                {t('Facility Upgrade', 'Ausbau')}
              </span>
              <div className="flex items-center gap-1.5 tracking-tight tabular-nums">
                <span className="font-bold text-[#4B5563]">{activeTierLabel}</span>
                {isMax ? (
                  <>
                    <span className="text-[#C7C4BC]" aria-hidden="true">·</span>
                    <span className="text-amber-700 font-bold">{t('Benchmark', 'Spitzenklasse')}</span>
                  </>
                ) : (
                  <>
                    <span className="text-[#9A9890]">→</span>
                    <span className={`font-bold ${isAcademy ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {nextTierLabel}
                    </span>
                  </>
                )}
              </div>
            </div>

            {!isMax && (
              <div className="flex justify-between items-center pt-2 border-t border-[#E6E3DC] text-xs">
                <span className="text-[#4B5563]">{t('Upgrade Cost', 'Baukosten')}</span>
                <span className="font-extrabold text-[#18191F] text-sm tracking-tight tabular-nums">
                  {formatMoney(cost, state.club.country)}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-[#E6E3DC] text-xs">
              <span className="text-[#4B5563]">{t('Annual Upkeep', 'Jährliche Betriebskosten')}</span>
              <div className="text-right tracking-tight tabular-nums">
                {isMax ? (
                  <span className="font-bold text-[#18191F]">{formatMoney(currentUpkeep, state.club.country)}/yr</span>
                ) : (
                  <>
                    <span className="font-bold text-rose-700">{formatMoney(newUpkeep, state.club.country)}/yr</span>
                    <span className="text-[10px] text-[#9A9890] line-through ml-1.5 font-normal">
                      {formatMoney(currentUpkeep, state.club.country)}/yr
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Construction Limit Notice */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 flex gap-2.5 items-center">
            <i className="fas fa-triangle-exclamation text-amber-600 shrink-0 text-xs"></i>
            <p className="text-[11px] text-amber-900 leading-tight font-normal">
              {t(
                `Construction Limit: Max 1 upgrade per facility per season (${totalProjects}/2 total club projects used).`,
                `Baugrenze: Max. 1 Ausbau pro Anlage pro Saison (${totalProjects}/2 Vereinsprojekte genutzt).`
              )}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[#E6E3DC] bg-[#FAF9F6] flex flex-col gap-2 shrink-0 relative z-10">
          <div className="flex items-center gap-2">
            <button
              onClick={onConfirm}
              disabled={!canAfford || totalProjects >= 2 || thisFacilityUpgraded || isMax}
              className={`flex-1 py-3.5 px-5 rounded-2xl font-bold text-xs tracking-wide transition shadow-sm ${
                isMax || totalProjects >= 2 || thisFacilityUpgraded
                  ? 'bg-[#F5F4F0] text-[#9A9890] border border-[#E6E3DC] cursor-not-allowed'
                  : !canAfford
                  ? 'bg-rose-50 text-rose-700 border border-rose-200 cursor-not-allowed'
                  : 'bg-[#18191F] hover:bg-[#2A2C35] active:scale-[0.98] text-white cursor-pointer'
              }`}
            >
              {isMax
                ? t('Peak Infrastructure Built', 'Spitzen-Infrastruktur erreicht')
                : thisFacilityUpgraded
                ? t('Already Upgraded This Season (1/1)', 'Diese Saison bereits ausgebaut (1/1)')
                : totalProjects >= 2
                ? t(`Construction Limit Reached (${totalProjects}/2)`, `Baugrenze erreicht (${totalProjects}/2)`)
                : !canAfford
                ? t('Insufficient Funds', 'Nicht genügend Budget')
                : t(`Build ${nextTierLabel} (${formatMoney(cost, state.club.country)})`, `${nextTierLabel} bauen (${formatMoney(cost, state.club.country)})`)}
            </button>

            <button
              aria-label="Close modal"
              onClick={onClose}
              className="py-3.5 px-5 rounded-2xl bg-white hover:bg-[#EAE7E0] text-[#18191F] font-semibold text-xs transition border border-[#E6E3DC] cursor-pointer shrink-0"
            >
              {t('Close', 'Schließen')}
            </button>
          </div>

          {currentLevel > 1 && onDowngrade && (
            <button
              onClick={onDowngrade}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 transition border border-rose-200 cursor-pointer"
            >
              <i className="fas fa-arrow-down mr-1.5 text-[10px]"></i>
              {t('Downgrade & Scale Back Overhead', 'Abbauen & Betriebskosten senken')}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
