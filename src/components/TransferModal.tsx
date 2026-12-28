import React, { useState } from 'react';
import { motion } from 'motion/react';
import { GameState, RecruitmentChannelId, TransferTargetProfileId } from '../types';
import { formatMoney, sanitizePlayerName, getAcademyCallUpCap } from '../data/gameConstants';
import { getVeteranRingerEconomics, pickVeteranRinger } from '../engine/seasonSimEngine';
import {
  evaluateSquadAgeProfile,
  getMidSeasonCalendarLabels,
  RECRUITMENT_CHANNELS,
} from '../engine/macroRealismEngine';
import {
  MAX_LOANS_PER_SEASON,
  TRANSFER_TARGET_ORDER,
  TRANSFER_TARGET_PROFILES,
  computeSquadProfileWageInflationPct,
  normalizeTransferTargetProfile,
  resolveTeamTransferNeed,
} from '../engine/transferNeedsEngine';
import { computeSeasonPerformanceStats } from '../engine/seasonPerformanceStats';
import { ensureClubCore, getCoreRoleBadge } from '../engine/squadCoreEngine';

interface CompactTreasuryProps {
  budget: number;
  country?: string;
  financials: { estRevenue: number; wages: number; net: number };
  squadSize: number;
  isModActive?: boolean;
  t: (en: string, de: string) => string;
}

const CompactTreasury: React.FC<CompactTreasuryProps> = ({ budget, country, financials, squadSize, isModActive = false, t }) => {
  return (
    <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 grid grid-cols-3 gap-2 text-left">
      <div className="min-w-0">
        <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5 truncate">
          {isModActive ? 'Market Budget' : t('Transfer Budget', 'Transferbudget')}
        </div>
        <div className="text-sm sm:text-lg font-bold font-mono text-[#18191F] tracking-tight tabular-nums truncate">
          {formatMoney(budget, country)}
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5 truncate">
          {t('Net / Season', 'Netto / Saison')}
        </div>
        <div className={`text-sm sm:text-lg font-bold font-mono tabular-nums truncate ${financials.net >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
          {financials.net >= 0 ? '+' : ''}{formatMoney(financials.net, country)}
        </div>
      </div>
      <div className="text-right min-w-0">
        <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5 truncate">
          {t('Squad Capacity', 'Kadergröße')}
        </div>
        <div className="text-sm sm:text-lg font-bold font-mono text-[#18191F] tabular-nums truncate">
          {squadSize}<span className="text-[#6B7280] font-normal text-xs">/50</span>
        </div>
      </div>
    </div>
  );
};

interface TransferSalePreview {
  canSell: boolean;
  reason?: string;
  marketSaturationPct: number;
  regFee: number;
  starFee: number;
  canSellStar: boolean;
}

interface TransferLastDeal {
  id: number;
  tone: 'success' | 'error' | 'info' | 'warning';
  title: string;
  detail: string;
}

interface TransferModalProps {
  state: GameState;
  lang: string;
  financials: { estRevenue: number; wages: number; net: number };
  actionCosts: { bidReg: number; bidKey: number };
  onBidReg: () => void;
  onBidKey: (replaceCore?: boolean) => void;
  onGalacticoTransfer: () => void;
  onLoanPlayer: () => void;
  onSellPlayer: (withSellOnClause?: boolean) => void;
  onExecuteSale?: (saleType: 'regular' | 'star', withSellOnClause: boolean) => void;
  getSalePreview?: (attachSellOn: boolean) => TransferSalePreview;
  lastDeal?: TransferLastDeal | null;
  onDismissLastDeal?: () => void;
  onSelectRecruitmentChannel?: (channel: RecruitmentChannelId) => void;
  onSelectTargetProfile?: (profile: TransferTargetProfileId) => void;
  onPullYouthToSquad?: (id: string) => void;
  onSignVeteranRinger?: () => void;
  onClose: () => void;
  isMinimized?: boolean;
  isModActive?: boolean;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  state,
  lang,
  financials,
  actionCosts,
  onBidReg,
  onBidKey,
  onGalacticoTransfer,
  onLoanPlayer,
  onSellPlayer,
  onExecuteSale,
  getSalePreview,
  lastDeal = null,
  onDismissLastDeal,
  onSelectRecruitmentChannel,
  onSelectTargetProfile,
  onPullYouthToSquad,
  onSignVeteranRinger,
  onClose,
  isMinimized = false,
  isModActive = false,
}) => {
  const brandTabActive = isModActive
    ? 'bg-[#1A3151] text-white shadow-xs'
    : 'bg-[#18191F] text-white shadow-xs';
  const fitBadgeClass =
    'text-[10px] font-semibold px-1.5 py-0.5 rounded-md leading-none shrink-0';
  const isDe = lang === 'de';
  const t = (en: string, de: string, es: string = en) => (lang === 'de' ? de : lang === 'es' ? es : en);
  const [promoteToCore, setPromoteToCore] = useState(false);
  const isWinter = state.seasonPhase === 'mid';
  const calLabels = getMidSeasonCalendarLabels(state.club.country);
  const isUnderdog = (state.managerSkills || []).includes('rosinenpicker');
  const hasTalentMagnet = state.currentCoach?.strength === 'Talent Magnet';
  const hasStarMagnet = (state.managerSkills || []).includes('star_magnet');
  const activeChannel: RecruitmentChannelId = state.recruitmentChannel || 'balanced';
  const activeChannelSpec = RECRUITMENT_CHANNELS[activeChannel] || RECRUITMENT_CHANNELS.balanced;
  const squadAgeProfile = evaluateSquadAgeProfile(state.squadAvgAge ?? 25.8);
  const pendingSellOns = state.pendingSellOnClauses || [];

  const teamNeed = React.useMemo(() => {
    const lastSeason = state.history && state.history.length > 0 ? state.history[state.history.length - 1] : null;
    let recentStats: {
      xgDelta?: number;
      xgaDelta?: number;
      avgPossessionPct?: number;
      goalsForPerGame?: number;
      leagueAvgGfPerGame?: number;
      goalsAgainstPerGame?: number;
      leagueAvgGaPerGame?: number;
      ppda?: number;
    } | null = null;

    if (lastSeason && lastSeason.wins + (lastSeason.draws || 0) + (lastSeason.losses || 0) > 0) {
      const w = lastSeason.wins;
      const d = lastSeason.draws || 0;
      const l = lastSeason.losses || 0;
      const played = w + d + l;
      const computed = computeSeasonPerformanceStats({
        year: lastSeason.year,
        tactic: state.tactic,
        tacticalTempo: state.tacticalTempo,
        tacticalPressing: state.tacticalPressing,
        squadProfileBonus: state.squadProfileBonus,
        played,
        wins: w,
        draws: d,
        losses: l,
        pts: lastSeason.pts ?? (w * 3 + d),
        gf: lastSeason.gf,
        ga: lastSeason.ga,
        pos: lastSeason.pos,
        totalTeams: 18,
        phaseLabel: 'full',
      });
      recentStats = {
        xgDelta: computed.xgDelta,
        xgaDelta: computed.xgaDelta,
        avgPossessionPct: computed.avgPossessionPct,
        goalsForPerGame: computed.goalsForPerGame,
        leagueAvgGfPerGame: computed.leagueAvgGfPerGame,
        goalsAgainstPerGame: computed.goalsAgainstPerGame,
        leagueAvgGaPerGame: computed.leagueAvgGaPerGame,
        ppda: computed.ppda,
      };
    }

    return resolveTeamTransferNeed({
      tactic: state.tactic,
      tacticalTempo: state.tacticalTempo,
      tacticalPressing: state.tacticalPressing,
      squadAvgAge: state.squadAvgAge ?? 25.8,
      squadProfileBonus: state.squadProfileBonus,
      recentStats,
    });
  }, [state.history, state.tactic, state.tacticalTempo, state.tacticalPressing, state.squadProfileBonus, state.squadAvgAge]);

  const activeTargetProfile = normalizeTransferTargetProfile(state.transferTargetProfile, state.tactic);
  const activeTargetSpec = TRANSFER_TARGET_PROFILES[activeTargetProfile];
  const activeTargetFit = teamNeed.fitByProfile[activeTargetProfile];
  const clubCorePlayers = React.useMemo(
    () => ensureClubCore(state.clubCore, state.club, state.year),
    [state.clubCore, state.club, state.year]
  );
  const profileWagePct = computeSquadProfileWageInflationPct(state.squadProfileBonus);

  const [activeTab, setActiveTab] = useState<'all' | 'signings' | 'outgoings' | 'galactico' | 'academy'>('all');
  const [attachSellOnClause, setAttachSellOnClause] = useState(false);
  const [showSellOptions, setShowSellOptions] = useState(false);
  const [showTargetDetails, setShowTargetDetails] = useState(false);
  const [isLocalProcessing, setIsLocalProcessing] = useState(false);
  const localProcessingRef = React.useRef(false);
  const actionTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (actionTimerRef.current) {
        clearTimeout(actionTimerRef.current);
        actionTimerRef.current = null;
      }
    };
  }, []);

  const handleAction = (action: () => void) => {
    if (localProcessingRef.current || isLocalProcessing) return;
    localProcessingRef.current = true;
    setIsLocalProcessing(true);
    action();
    if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    actionTimerRef.current = setTimeout(() => {
      localProcessingRef.current = false;
      setIsLocalProcessing(false);
      actionTimerRef.current = null;
    }, 350);
  };
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const savedScrollTop = React.useRef<number>(0);

  React.useEffect(() => {
    if (isMinimized) {
      if (scrollRef.current) {
        savedScrollTop.current = scrollRef.current.scrollTop;
      }
    } else {
      if (scrollRef.current && savedScrollTop.current > 0) {
        scrollRef.current.scrollTop = savedScrollTop.current;
      }
    }
  }, [isMinimized]);

  const handleTabChange = (tab: 'all' | 'signings' | 'outgoings' | 'galactico' | 'academy') => {
    setActiveTab(tab);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const salesThisSeason = state.squadSalesThisSeason || 0;
  const currentSquadSize = state.club.squadSize || 24;
  const minSquadSize = 18;
  const availableSales = Math.max(0, currentSquadSize - minSquadSize);
  const isSellDisabled = availableSales <= 0;
  const sellReason = isSellDisabled
    ? t('Min Squad Size (18)', 'Min. Kadergröße (18)')
    : `${salesThisSeason} sold · Min 18`;

  // Squad capacity lock (hard 50-man limit) & embargo check
  const isSquadFull = currentSquadSize >= 50;
  const isEmbargoed = Boolean(state.transferEmbargoActive);

  // Uncapped transfer & loan activity (bounded by budget, squad size, morale & embargo)
  const regCount = isWinter ? (state.winterTransfers || 0) : (state.regTransfersThisSeason || 0);
  const isRegDisabled = isSquadFull || isEmbargoed;

  const keyCount = isWinter ? (state.winterKeyTransfers || 0) : (state.keyTransfersThisSeason || 0);
  const isMoraleLow = (state.club.morale ?? 100) < 40;
  const isMoneyball = state.clubIdentity === 'moneyball';
  const isKeyDisabled = isSquadFull || isEmbargoed || isMoraleLow || isMoneyball;

  // Academy Call-up Allowance (still tied to Academy level)
  const callUpCap = getAcademyCallUpCap(state.club.academyLevel || 1);
  const callUpsUsed = state.academyCallUpsThisSeason || 0;
  const isCallUpCapped = isSquadFull || callUpsUsed >= callUpCap;

  const loanCount = state.loansThisSeason || 0;
  const isLoanCapped = loanCount >= MAX_LOANS_PER_SEASON;
  const isLoanDisabled = isSquadFull || isEmbargoed || isLoanCapped;

  const isGalacticoDisabled = isSquadFull || isEmbargoed || state.club.tier !== 1 || (state.galacticosThisSeason || 0) >= 1 || isMoraleLow || isMoneyball;

  const urgencyDotClass = (urgency: 'red' | 'yellow' | 'green', isSelected: boolean) =>
    urgency === 'red'
      ? isSelected ? 'bg-rose-400' : 'bg-rose-500'
      : urgency === 'yellow'
      ? isSelected ? 'bg-amber-300' : 'bg-amber-500'
      : isSelected ? 'bg-emerald-400' : 'bg-emerald-500';
  const urgencyTextClass = (urgency: 'red' | 'yellow' | 'green') =>
    urgency === 'red'
      ? 'text-rose-700'
      : urgency === 'yellow'
      ? 'text-amber-700'
      : 'text-emerald-700';
  const urgencyBadgeClass = (urgency: 'red' | 'yellow' | 'green') =>
    urgency === 'red'
      ? 'bg-rose-50 text-rose-700 border border-rose-200'
      : urgency === 'yellow'
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  const featuredLegend = React.useMemo(
    () =>
      pickVeteranRinger(state.club.country || 'GER', state.year, state.club.id || 0, {
        isModActive,
        tier: state.club.tier || 3,
        rep: state.reputation ?? state.club.rep ?? 65,
      }),
    [state.club.country, state.year, state.club.id, isModActive, state.club.tier, state.reputation, state.club.rep]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: isMinimized ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      onClick={() => {
        if (!isMinimized) onClose();
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-2.5 sm:p-4 bg-[#18191F]/45 backdrop-blur-sm text-left cursor-pointer overflow-y-auto overscroll-contain transition-opacity duration-150 ${isMinimized ? 'opacity-0 pointer-events-none invisible' : ''}`}
    >
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl bg-white text-[#18191F] rounded-[28px] sm:rounded-[32px] border border-[#E6E3DC] shadow-[0_24px_64px_rgba(24,25,31,0.18)] flex flex-col max-h-[94vh] sm:max-h-[92vh] min-h-0 my-auto overflow-hidden cursor-default shrink-0"
      >
        {/* Header */}
        <div
          className={`px-4 py-2.5 sm:px-5 sm:py-2.5 bg-[#FAF9F6] flex items-center justify-between shrink-0 relative z-10 border-b-2 ${
            isModActive ? 'border-[#1A3151]' : 'border-[#E6E3DC]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {isModActive ? (
              <div
                data-testid="transfer-brand-badge"
                className="w-11 h-11 rounded-2xl bg-[#1A3151] text-white flex flex-col items-center justify-center shadow-xs shrink-0 select-none"
                aria-hidden="true"
              >
                <span className="text-[13px] font-black tracking-tighter leading-none">TM</span>
                <span className="text-[7px] font-bold tracking-[0.16em] text-sky-200 uppercase mt-0.5 leading-none">MKT</span>
              </div>
            ) : (
              <div
                data-testid="transfer-brand-badge"
                className={`w-11 h-11 rounded-2xl bg-white border border-[#E6E3DC] flex items-center justify-center ${
                  isWinter ? (calLabels.isSpringAutumn ? 'text-amber-600' : 'text-sky-700') : 'text-[#18191F]'
                } text-base shadow-xs shrink-0`}
              >
                <i className={isWinter ? `fa-solid ${calLabels.iconClass}` : 'fa-solid fa-right-left'}></i>
              </div>
            )}
            <div className="min-w-0">
              <div
                className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 truncate ${
                  isModActive ? 'text-[#1A3151]' : 'text-sky-700'
                }`}
              >
                {isModActive
                  ? isWinter
                    ? `Transfermarkt · ${calLabels.breakTitle}`
                    : 'Transfermarkt · Market Values'
                  : isWinter
                    ? `${calLabels.breakTitle} Window`
                    : 'Transfer Hub · Open Window'}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#18191F] tracking-tight leading-tight truncate">
                {isModActive
                  ? 'Transfermarkt'
                  : isWinter
                    ? calLabels.windowTitle
                    : 'Squad Market'}
              </h2>
            </div>
          </div>
          <button
            aria-label="Close modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#EFECE4] text-[#6B7280] hover:text-[#18191F] flex items-center justify-center transition border border-[#E6E3DC] cursor-pointer shrink-0"
          >
            <i className="fas fa-xmark text-xs"></i>
          </button>
        </div>

        {/* Treasury Metrics Strip */}
        <div className="px-4 sm:px-5 pt-2 shrink-0 relative z-10 bg-white">
          <CompactTreasury
            budget={state.budget}
            country={state.club.country}
            financials={financials}
            squadSize={currentSquadSize}
            isModActive={isModActive}
            t={t}
          />
        </div>

        {/* Segmented Navigation */}
        <div className="px-4 sm:px-5 pt-1.5 shrink-0 relative z-10 bg-white">
          <div className="flex items-center gap-1 p-1 bg-[#EFECE4] border border-[#E6E3DC] rounded-xl overflow-x-auto custom-scrollbar">
            <button
              onClick={() => handleTabChange('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                activeTab === 'all' ? brandTabActive : 'text-[#4B5563] hover:text-[#18191F]'
              }`}
            >
              {t('All', 'Alle')}
            </button>
            <button
              onClick={() => handleTabChange('signings')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                activeTab === 'signings' ? brandTabActive : 'text-[#4B5563] hover:text-[#18191F]'
              }`}
            >
              {t('Signings', 'Neuzugänge')}
            </button>
            <button
              onClick={() => handleTabChange('outgoings')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                activeTab === 'outgoings' ? brandTabActive : 'text-[#4B5563] hover:text-[#18191F]'
              }`}
            >
              {t('Loans & Sales', 'Leihe & Verkäufe')}
            </button>
            {state.club.tier === 1 && (
              <button
                onClick={() => handleTabChange('galactico')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                  activeTab === 'galactico'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:bg-amber-50'
                }`}
              >
                {t('Galactico Elite', 'Galactico')}
              </button>
            )}
            {state.youthPipeline && state.youthPipeline.length > 0 && (
              <button
                onClick={() => handleTabChange('academy')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'academy'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                <span>{t('Academy Call-Up', 'Jugend-Abruf')}</span>
                <span className={`text-[10px] px-1.5 py-0.5 leading-none rounded-full font-mono tabular-nums ${
                  activeTab === 'academy' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {state.youthPipeline.length}
                </span>
              </button>
            )}
          </div>
          {lastDeal && (
            <div
              data-testid="transfer-last-deal-banner"
              className={`mt-2 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                lastDeal.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : lastDeal.tone === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : lastDeal.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
              }`}
            >
              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-bold truncate">{lastDeal.title}</span>
                <span className="font-mono text-[11px] opacity-90 tabular-nums">{lastDeal.detail}</span>
              </div>
              {onDismissLastDeal && (
                <button
                  type="button"
                  aria-label="Dismiss deal notice"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDismissLastDeal();
                  }}
                  className="w-6 h-6 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <i className="fa-solid fa-xmark text-[10px]"></i>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Operations Body */}
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-2 sm:px-5 sm:py-2.5 space-y-2 custom-scrollbar relative z-10 bg-white">
          {isEmbargoed && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <i className="fa-solid fa-ban shrink-0"></i>
              <span>{t('Transfer embargo active — incoming signings and loans are locked this season.', 'Transfer-Sperre aktiv — Neuzugänge und Leihen sind diese Saison gesperrt.')}</span>
            </div>
          )}
          {/* Signings Section */}
          {(activeTab === 'all' || activeTab === 'signings') && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5">
                  <span className={isModActive ? 'text-[#1A3151]' : 'text-[#18191F]'}>1 · Core</span>
                  <span className="text-[#9A9890] font-normal normal-case tracking-normal">Your spine</span>
                </div>
                <div className="text-[11px] font-semibold text-[#4B5563] tabular-nums">
                  Avg Age <span className="text-[#18191F] font-bold">{squadAgeProfile.avgAge.toFixed(1)}y</span>
                  <span className="text-[#9A9890] mx-1">·</span>
                  <span className={squadAgeProfile.band === 'aging' ? 'text-rose-700' : squadAgeProfile.band === 'prime' ? 'text-emerald-700' : 'text-sky-700'}>
                    {squadAgeProfile.label}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5" data-testid="transfer-club-core">
                {clubCorePlayers.map((player) => {
                  const isAging = player.age >= 31;
                  return (
                    <div
                      key={player.id}
                      className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-2.5 py-1.5 min-w-0"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wide">
                          {getCoreRoleBadge(player.role)}
                        </span>
                        <span className={`text-[10px] font-mono tabular-nums font-semibold flex items-center gap-1 ${isAging ? 'text-amber-700' : 'text-[#6B7280]'}`}>
                          {isAging && <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>}
                          {player.age}y
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#18191F] truncate mt-0.5">
                        {player.name}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(onSelectTargetProfile || onSelectRecruitmentChannel) && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-[10px]">
                    <span className={`font-bold uppercase tracking-wider ${isModActive ? 'text-[#1A3151]' : 'text-[#18191F]'}`}>
                      2 · Plan
                    </span>
                    <span className="text-[#6B7280] font-medium">
                      Sets profile &amp; deal terms
                    </span>
                  </div>
                  <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3 space-y-2.5">
                  {onSelectTargetProfile && (
                    <div className="space-y-1.5" data-testid="transfer-target-profile">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold uppercase tracking-wider text-[#6B7280]">
                            Target
                          </span>
                          <span className="flex items-center gap-1.5 text-[10px] text-[#6B7280] whitespace-nowrap" data-testid="transfer-urgency-legend">
                            <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Needed</span>
                            <span className="text-[#C7C4BC]">·</span>
                            <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Improve</span>
                            <span className="text-[#C7C4BC]">·</span>
                            <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Good</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-semibold truncate ${urgencyTextClass(activeTargetFit.urgency)}`}>
                            {activeTargetFit.urgencyLabel} · {activeTargetFit.flopRiskDelta < 0 ? `${Math.round(activeTargetFit.flopRiskDelta * 100)}% flop` : activeTargetFit.flopRiskDelta > 0 ? `+${Math.round(activeTargetFit.flopRiskDelta * 100)}% flop` : 'Neutral'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowTargetDetails((v) => !v);
                            }}
                            className="text-[#6B7280] hover:text-[#18191F] font-semibold flex items-center gap-1 cursor-pointer shrink-0 transition"
                            aria-expanded={showTargetDetails}
                          >
                            <span>{showTargetDetails ? 'Hide' : 'Why?'}</span>
                            <i className={`fa-solid fa-chevron-${showTargetDetails ? 'up' : 'down'} text-[8px]`}></i>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {TRANSFER_TARGET_ORDER.map((profileId) => {
                          const spec = TRANSFER_TARGET_PROFILES[profileId];
                          const fit = teamNeed.fitByProfile[profileId];
                          const isSelected = activeTargetProfile === profileId;
                          const isRecommended = teamNeed.recommendedId === profileId;
                          const dotColor = urgencyDotClass(fit.urgency, isSelected);
                          const idleBorder =
                            fit.urgency === 'red'
                              ? 'border-rose-300 text-[#18191F] bg-white hover:bg-rose-50/60'
                              : fit.urgency === 'yellow'
                              ? 'border-amber-300 text-[#18191F] bg-white hover:bg-amber-50/60'
                              : 'border-[#E6E3DC] text-[#4B5563] bg-white hover:bg-[#EFECE4] hover:text-[#18191F]';
                          return (
                            <button
                              key={profileId}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTargetProfile(profileId);
                              }}
                              title={`${spec.label}: ${fit.urgencyLabel} (${fit.label})`}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                                isSelected
                                  ? isModActive
                                    ? 'bg-[#1A3151] text-white border-[#1A3151]'
                                    : 'bg-[#18191F] text-white border-[#18191F]'
                                  : idleBorder
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`}></span>
                              <span>{spec.shortLabel}</span>
                              {isRecommended && !isSelected && (
                                <span className={`text-[9px] font-bold uppercase tracking-tight ${fit.urgency === 'red' ? 'text-rose-600' : fit.urgency === 'yellow' ? 'text-amber-700' : 'text-emerald-700'}`}>
                                  !
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {showTargetDetails && (
                        <div className="mt-1.5 pt-2 border-t border-[#E6E3DC]/70 text-[11px] text-[#4B5563] space-y-1">
                          <div>
                            <span className="font-semibold text-[#18191F]">Rec: {TRANSFER_TARGET_PROFILES[teamNeed.recommendedId].label}</span>
                            {' — '}{teamNeed.reason}
                          </div>
                          <div className="text-[10px] text-[#6B7280] flex flex-wrap items-center justify-between gap-2">
                            <span>
                              {activeTargetFit.summary}
                              {activeTargetSpec.feePremiumMult > 1
                                ? ` Market premium: +${Math.round((activeTargetSpec.feePremiumMult - 1) * 100)}% fee.`
                                : ''}
                            </span>
                            {(profileWagePct > 0 || (state.squadProfileBonus?.[activeTargetProfile] || 0) >= 0.5) && (
                              <span className="font-mono font-semibold text-[#18191F] tabular-nums">
                                {profileWagePct > 0 ? `Payroll +${profileWagePct}%` : ''}
                                {profileWagePct > 0 && (state.squadProfileBonus?.[activeTargetProfile] || 0) >= 0.5 ? ' · ' : ''}
                                {(state.squadProfileBonus?.[activeTargetProfile] || 0) >= 0.5
                                  ? `DNA +${(state.squadProfileBonus?.[activeTargetProfile] || 0).toFixed(1)}`
                                  : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {onSelectRecruitmentChannel && (
                    <div
                      className={`space-y-1.5 ${onSelectTargetProfile ? 'pt-2.5 border-t border-[#E6E3DC]/80' : ''}`}
                      data-testid="transfer-recruitment-channel"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-bold uppercase tracking-wider text-[#6B7280]">
                          Channel
                        </span>
                        <span className="text-[#6B7280] font-medium truncate">
                          {activeChannelSpec.tagline}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['balanced', 'bosman_free', 'emerging_gems', 'relegated_raids'] as RecruitmentChannelId[]).map((chId) => {
                          const spec = RECRUITMENT_CHANNELS[chId];
                          const isSelected = activeChannel === chId;
                          const isBosmanSpent = chId === 'bosman_free' && Boolean(state.bosmanUsedThisSeason);
                          const discountPct = spec.feeMult < 1 ? Math.round((1 - spec.feeMult) * 100) : 0;
                          return (
                            <button
                              key={chId}
                              type="button"
                              disabled={isBosmanSpent}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectRecruitmentChannel(chId);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                                isSelected
                                  ? isModActive
                                    ? 'bg-[#1A3151] text-white border-[#1A3151]'
                                    : 'bg-[#18191F] text-white border-[#18191F]'
                                  : 'bg-white text-[#4B5563] border-[#E6E3DC] hover:bg-[#EFECE4] hover:text-[#18191F]'
                              }`}
                            >
                              <span>{spec.shortLabel}</span>
                              {isBosmanSpent ? (
                                <span className="text-[9px] font-mono opacity-75">Used</span>
                              ) : discountPct > 0 ? (
                                <span className={`text-[9px] font-mono tabular-nums ${isSelected ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                  -{discountPct}%
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5 text-[10px]">
                <div className="flex items-center gap-2">
                  <span className={`font-bold uppercase tracking-wider ${isModActive ? 'text-[#1A3151]' : 'text-[#18191F]'}`}>
                    3 · Act
                  </span>
                  <span className="text-[#6B7280] font-medium">
                    Signings uncapped · Loans max {MAX_LOANS_PER_SEASON}/season
                  </span>
                </div>
                <label
                  className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#4B5563] cursor-pointer select-none"
                  data-testid="promote-to-core-toggle"
                >
                  <input
                    type="checkbox"
                    checked={promoteToCore}
                    onChange={(e) => setPromoteToCore(e.target.checked)}
                    className="w-3 h-3 rounded border-[#D1CEC7] text-[#18191F] focus:ring-0 cursor-pointer"
                  />
                  <span>Replace Core Trio slot on Key signing</span>
                </label>
              </div>

              {/* Buy Regular Squad Player */}
              <button
                onClick={(e) => { e.stopPropagation(); handleAction(onBidReg); }}
                disabled={isRegDisabled || isLocalProcessing}
                className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE7] p-2.5 sm:p-3 rounded-2xl border border-[#E6E3DC] text-left transition-all duration-200 cursor-pointer flex flex-col gap-1 relative overflow-hidden group disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <div className="flex items-center justify-between gap-2.5 w-full">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 text-xs shrink-0 group-hover:scale-105 transition-transform">
                      <i className="fa-solid fa-user-plus"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#18191F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{t('Sign Squad Player', 'Stammspieler verpflichten')}</span>
                        <span
                          className={`${fitBadgeClass} ${urgencyBadgeClass(activeTargetFit.urgency)}`}
                        >
                          {activeTargetFit.urgencyShort}
                        </span>
                        {(isUnderdog || hasTalentMagnet) && (
                          <span className={`text-[10px] font-semibold ${hasTalentMagnet ? 'text-emerald-700' : 'text-amber-700'}`}>
                            · -20%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6B7280] font-normal truncate mt-0.5">
                        Depth &amp; base OVR · {activeTargetSpec.shortLabel} · {activeChannelSpec.shortLabel}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-[#18191F] text-sm tabular-nums">
                      -{formatMoney(actionCosts.bidReg)}
                    </div>
                    <div className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                      {regCount} signed · Uncapped
                    </div>
                  </div>
                </div>
              </button>

              {/* Buy Key Player */}
              <button
                onClick={(e) => { e.stopPropagation(); handleAction(() => onBidKey(promoteToCore)); }}
                disabled={isKeyDisabled || isLocalProcessing}
                className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE7] p-2.5 sm:p-3 rounded-2xl border border-[#E6E3DC] text-left transition-all duration-200 cursor-pointer flex flex-col gap-1 relative overflow-hidden group disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <div className="flex items-center justify-between gap-2.5 w-full">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700 text-xs shrink-0 group-hover:scale-105 transition-transform">
                      <i className="fa-solid fa-star"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#18191F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{t('Sign Key Player', 'Schlüsselspieler verpflichten')}</span>
                        <span
                          className={`${fitBadgeClass} ${urgencyBadgeClass(activeTargetFit.urgency)}`}
                        >
                          {activeTargetFit.urgencyShort}
                        </span>
                        {hasStarMagnet && (
                          <span className="text-[10px] text-purple-700 font-semibold">
                            · Star Magnet
                          </span>
                        )}
                        {(isUnderdog || hasTalentMagnet) && (
                          <span className={`text-[10px] font-semibold ${hasTalentMagnet ? 'text-emerald-700' : 'text-amber-700'}`}>
                            · -20%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6B7280] font-normal truncate mt-0.5">
                        {isMoneyball ? (
                          <span className="text-amber-700 font-semibold">
                            {t('Locked by Moneyball Syndicate', 'Durch Moneyball-Syndikat gesperrt')}
                          </span>
                        ) : isMoraleLow ? (
                          <span className="text-rose-700 font-semibold">
                            {t('Morale too low (< 40%)', 'Kadermoral zu niedrig (< 40%)')}
                          </span>
                        ) : (
                          `High-impact signing · ${activeTargetSpec.shortLabel} · ${activeChannelSpec.shortLabel}`
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-[#18191F] text-sm tabular-nums">
                      -{formatMoney(actionCosts.bidKey)}
                    </div>
                    <div className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                      {keyCount} signed · Uncapped
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Galactico Section (Tier 1) */}
          {(activeTab === 'all' || activeTab === 'galactico') && state.club.tier === 1 && (
            <div className="space-y-3">
              <div className="text-[10px] font-semibold tracking-wider text-amber-700 uppercase px-1">
                {t('Galactico Marquee Signing', 'Galactico Verpflichtung')}
              </div>

              <button
                onClick={(e) => { e.stopPropagation(); handleAction(onGalacticoTransfer); }}
                disabled={isGalacticoDisabled || isLocalProcessing}
                className="w-full bg-amber-50 hover:bg-amber-100/70 p-4 rounded-2xl border border-amber-200 text-left transition-all duration-200 cursor-pointer flex flex-col gap-2 relative overflow-hidden group disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <div className="flex items-start sm:items-center justify-between gap-2.5 w-full">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-700 text-xs shrink-0 group-hover:scale-105 transition-transform">
                      <i className="fa-solid fa-crown"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-[#18191F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{t('Sign Galactico', 'Galactico Verpflichten')}</span>
                        <span className="text-[10px] text-amber-800 font-semibold">· Tier 1 Exclusive</span>
                        {hasTalentMagnet && (
                          <span className="text-[10px] text-emerald-700 font-semibold">· 20% Talent Magnet</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#4B5563] font-normal leading-snug mt-0.5">
                        {isMoneyball ? (
                          <span className="text-amber-800 font-semibold">
                            {t('Moneyball Syndicate: Locked out of Galactico signings.', 'Moneyball-Syndikat: Keine Verpflichtung von Galacticos erlaubt.')}
                          </span>
                        ) : state.club.baseOvr >= 96
                          ? t('Elite squad diminishing returns: Guaranteed +1 OVR and +5,000 Fans.', 'Elite-Kader mit abnehmendem Ertrag: Garantiert +1 GES und +5.000 Fans.')
                          : state.club.baseOvr > 92
                          ? t('Elite roster diminishing returns: Guaranteed +2 OVR and +5,000 Fans.', 'Elite-Kader mit abnehmendem Ertrag: Garantiert +2 GES und +5.000 Fans.')
                          : t('Bypass OVR cap limits. Guaranteed +4 OVR and +5,000 Fans immediately.', 'Umgeht GES-Limits. Garantiert sofort +4 GES und +5.000 Fans.')}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-amber-800 text-sm tabular-nums">
                      -{formatMoney(actionCosts.bidKey * 2)}
                    </div>
                    <div className="font-mono text-[10px] text-amber-700 tabular-nums">
                      {state.galacticosThisSeason || 0} / 1 {t('season', 'Saison')}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Outgoings Section */}
          {(activeTab === 'all' || activeTab === 'outgoings') && (
            <div className="space-y-3">
              <div className="text-[10px] font-semibold tracking-wider text-[#6B7280] uppercase px-1">
                {t('Loans & Outgoings', 'Leihe & Abgänge')}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Loan Player */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleAction(onLoanPlayer); }}
                  disabled={isLoanDisabled || isLocalProcessing}
                  className="bg-[#FAF9F6] hover:bg-[#F2EFE7] p-4 rounded-2xl border border-[#E6E3DC] text-left transition-all duration-200 cursor-pointer flex flex-col justify-between gap-2.5 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="text-xs sm:text-sm font-semibold text-[#18191F] flex items-center gap-1.5 min-w-0">
                      <i className="fa-solid fa-handshake text-sky-700 text-xs shrink-0"></i>
                      <span className="truncate">{t('Loan In', 'Leihe')}</span>
                      <span className={`${fitBadgeClass} ${urgencyBadgeClass(activeTargetFit.urgency)}`}>
                        {activeTargetFit.urgencyShort}
                      </span>
                    </div>
                    <span className="text-emerald-700 font-mono text-xs font-semibold shrink-0">Free</span>
                  </div>

                  <div className="text-[11px] text-[#6B7280] font-normal leading-snug">
                    {t(
                      `Temporary ${activeTargetSpec.shortLabel} (-1 to +2 OVR). Returns at season end.`,
                      `Temporäre Leihe · ${activeTargetSpec.shortLabel} (-1 bis +2 GES).`
                    )}
                  </div>

                  <div className={`font-mono text-[10px] pt-2 border-t border-[#E6E3DC] tabular-nums ${isLoanCapped ? 'text-rose-700 font-semibold' : 'text-[#6B7280]'}`}>
                    {loanCount} / {MAX_LOANS_PER_SEASON} {t('loaned this season', 'Leihen diese Saison')}
                  </div>
                </button>

                {/* Sell Players */}
                <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-[#E6E3DC] text-left flex flex-col justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onExecuteSale && getSalePreview) {
                        setShowSellOptions((prev) => !prev);
                      } else {
                        handleAction(() => onSellPlayer(attachSellOnClause));
                      }
                    }}
                    disabled={isSellDisabled || isLocalProcessing}
                    className="w-full text-left cursor-pointer flex flex-col gap-2 disabled:opacity-45 disabled:cursor-not-allowed group"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="text-xs sm:text-sm font-semibold text-[#18191F] flex items-center gap-2 group-hover:text-emerald-800 transition-colors">
                        <i className="fa-solid fa-arrow-trend-up text-emerald-700 text-xs"></i>
                        <span>{t('Sell Player', 'Spieler Verkaufen')}</span>
                      </div>
                      <span className="text-emerald-700 font-mono text-xs font-semibold">
                        {attachSellOnClause ? '85% + 20% Clause' : '+Cash'}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#6B7280] font-normal leading-snug">
                      {attachSellOnClause
                        ? 'Take 85% cash today and bank a 20% future sell-on windfall in 2–3 seasons.'
                        : t('Liquidate surplus talent to reduce squad wage bill and inject capital.', 'Kader verkleinern, Gehaltskosten senken und Budget freisetzen.')}
                    </div>
                  </button>

                  {showSellOptions && onExecuteSale && getSalePreview && (() => {
                    const salePreview = getSalePreview(attachSellOnClause);
                    if (!salePreview.canSell) {
                      return (
                        <div className="pt-2 border-t border-[#E6E3DC] text-[11px] text-amber-800 font-medium flex items-center justify-between gap-2">
                          <span>{salePreview.reason || t('Cannot sell right now.', 'Verkauf aktuell nicht möglich.')}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowSellOptions(false);
                            }}
                            className="text-[#4B5563] hover:text-[#18191F] font-semibold cursor-pointer shrink-0"
                          >
                            {t('Close', 'Schließen')}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        data-testid="inline-sell-options"
                        onClick={(e) => e.stopPropagation()}
                        className="pt-2.5 border-t border-[#E6E3DC] space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[10px] text-[#6B7280]">
                          <span className="font-semibold uppercase tracking-wide">{t('Confirm Sale', 'Verkauf bestätigen')}</span>
                          <span className="font-mono tabular-nums">{t('Market', 'Markt')} {salePreview.marketSaturationPct}%</span>
                        </div>
                        <button
                          type="button"
                          disabled={isLocalProcessing}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAction(() => {
                              onExecuteSale('regular', attachSellOnClause);
                              setShowSellOptions(false);
                            });
                          }}
                          className="w-full px-2.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-left flex items-center justify-between gap-2 text-[11px] font-semibold text-[#18191F] cursor-pointer transition disabled:opacity-45"
                        >
                          <span>{t('Regular Player', 'Stammspieler')} <span className="text-rose-700 font-mono">(-2 OVR)</span></span>
                          <span className="text-emerald-700 font-mono tabular-nums">+{formatMoney(salePreview.regFee)}</span>
                        </button>
                        {salePreview.canSellStar && (
                          <button
                            type="button"
                            disabled={isLocalProcessing}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAction(() => {
                                onExecuteSale('star', attachSellOnClause);
                                setShowSellOptions(false);
                              });
                            }}
                            className="w-full px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-left flex items-center justify-between gap-2 text-[11px] font-semibold text-[#18191F] cursor-pointer transition disabled:opacity-45"
                          >
                            <span>{t('Peak Star', 'Star-Veteran')} <span className="text-rose-700 font-mono">(-4 OVR)</span></span>
                            <span className="text-emerald-700 font-mono tabular-nums">+{formatMoney(salePreview.starFee)}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowSellOptions(false);
                          }}
                          className="w-full py-1.5 rounded-lg text-[10px] font-semibold text-[#6B7280] hover:text-[#18191F] hover:bg-[#EFECE4] cursor-pointer transition"
                        >
                          {t('Cancel', 'Abbrechen')}
                        </button>
                      </div>
                    );
                  })()}

                  <div className="pt-2 border-t border-[#E6E3DC] flex items-center justify-between gap-2">
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 text-[10px] font-semibold text-[#4B5563] cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={attachSellOnClause}
                        onChange={(e) => setAttachSellOnClause(e.target.checked)}
                        className="rounded border-[#D6D3CB] text-[#18191F] focus:ring-0 cursor-pointer"
                      />
                      <span>20% Sell-On Clause</span>
                    </label>
                    <span className="font-mono text-[10px] text-[#6B7280] tabular-nums shrink-0">
                      {sellReason}
                    </span>
                  </div>
                </div>
              </div>

              {pendingSellOns.length > 0 && (
                <div className="px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    Active Sell-On Clauses ({pendingSellOns.length})
                  </span>
                  <span className="font-mono text-[10px] text-emerald-700 tabular-nums">
                    Next matures {Math.min(...pendingSellOns.map((c) => c.matureYear))}
                  </span>
                </div>
              )}

              {/* Veteran Ringer Promotion Gamble (Tiers 3-11) */}
              {(() => {
                const ringerEcon = getVeteranRingerEconomics(state);
                if (!ringerEcon.isEligibleTier) return null;
                const canAffordRinger = state.budget >= ringerEcon.signingFeeK;
                const isRingerDisabled =
                  ringerEcon.alreadySigned ||
                  ringerEcon.isBlockedByDebtVeto ||
                  !canAffordRinger ||
                  isSquadFull ||
                  isLocalProcessing;

                return (
                  <div className="mt-2 bg-amber-50/70 border border-amber-200 rounded-2xl p-2.5 sm:p-3 relative overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
                          <span className="text-amber-800">
                            <i className="fa-solid fa-fire-flame-curved mr-1.5" />
                            {t('Veteran Ringer', 'Altstar-Vertrag')}
                          </span>
                          <span className="text-[#9A9890]" aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-mono">
                            +5 OVR · 1 YR
                          </span>
                        </div>
                        <div className="text-sm font-bold text-[#18191F] tracking-tight">
                          {ringerEcon.alreadySigned && state.veteranRingerName
                            ? state.veteranRingerName
                            : `${t('Sign Legend', 'Ikone verpflichten')} (${featuredLegend.name})`}
                        </div>
                        <p className="text-[11px] text-[#4B5563] leading-snug">
                          {t(
                            `+5 OVR for 1 season. +${formatMoney(ringerEcon.annualWageBurdenK)}/yr wages.`,
                            `+5 GES für 1 Saison. +${formatMoney(ringerEcon.annualWageBurdenK)}/Jahr Gehalt.`
                          )}
                        </p>
                        {ringerEcon.isBlockedByDebtVeto && (
                          <div className="text-[10px] font-semibold text-rose-700 flex items-center gap-1.5 pt-1">
                            <i className="fa-solid fa-ban" />
                            {t(
                              'Blocked while in debt.',
                              'Bei Verschuldung gesperrt.'
                            )}
                          </div>
                        )}
                      </div>

                      {onSignVeteranRinger && (
                        <button
                          type="button"
                          disabled={isRingerDisabled}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAction(onSignVeteranRinger);
                          }}
                          className={`shrink-0 px-4 py-2.5 rounded-xl font-bold text-xs tracking-wide transition flex flex-col items-center justify-center min-w-[128px] border ${
                            ringerEcon.alreadySigned
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-not-allowed'
                              : isRingerDisabled
                              ? 'bg-[#EFECE4] border-[#E6E3DC] text-[#9A9890] cursor-not-allowed'
                              : 'bg-[#18191F] hover:bg-[#2A2C35] text-white border-[#18191F] shadow-xs cursor-pointer active:scale-[0.98]'
                          }`}
                        >
                          {ringerEcon.alreadySigned ? (
                            <>
                              <span>{t('Signed', 'Aktiv')}</span>
                              <span className="text-[10px] font-mono opacity-80">+5 OVR</span>
                            </>
                          ) : (
                            <>
                              <span>{t('Sign Legend', 'Verpflichten')}</span>
                              <span className="text-[10px] font-mono font-semibold tabular-nums opacity-85">
                                {formatMoney(ringerEcon.signingFeeK)} {t('Fee', 'Handgeld')}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Academy Call-Up Section */}
          {(activeTab === 'all' || activeTab === 'academy') && state.youthPipeline && state.youthPipeline.length > 0 && (
            <div className="space-y-3">
              <div className="text-[10px] font-semibold tracking-wider text-emerald-700 uppercase px-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span>{t('Incubator Squad Pull (Cost of OVR)', 'Jugendakademie-Abruf (GES-Integration)')}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] leading-none font-mono font-bold border tabular-nums ${
                    isCallUpCapped
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {callUpsUsed} / {callUpCap} {t('Call-ups Used', 'Berufungen')} (Lvl {state.club.academyLevel || 1})
                  </span>
                </div>
                <span className="text-[#6B7280] font-normal">Zero Transfer Fee</span>
              </div>

              {isCallUpCapped && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
                  <i className="fa-solid fa-circle-exclamation text-amber-700 text-sm shrink-0"></i>
                  <span>
                    {t(
                      `Seasonal call-up cap reached (${callUpsUsed}/${callUpCap}). Upgrade your Youth Academy to unlock higher call-up limits each season.`,
                      `Saison-Limit für Berufungen erreicht (${callUpsUsed}/${callUpCap}). Baue die Jugendakademie aus für mehr Kaderberufungen pro Saison.`
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                {state.youthPipeline.map((p) => {
                  const isLoaned = p.status === 'loaned';
                  const isReady = (p.status === 'ready' || (typeof p.timer === 'number' && p.timer <= 0)) && !isLoaned;
                  const hasNlzBonus = isReady && (state.club.academyLevel || 1) >= 3;
                  const hasFeederBonus = Boolean(state.prestigeUpgrades?.feederClubPurchased && !(p as any).feederBonusApplied);
                  const rawBoost = p.boost + (hasNlzBonus ? 1 : 0) + (hasFeederBonus ? 1 : 0);
                  let netGain = isReady ? rawBoost : Math.max(1, rawBoost - 1);
                  if (state.currentCoach) {
                    const cStr = state.currentCoach.strength;
                    const cWeak = state.currentCoach.weakness;
                    const cArch = (state.currentCoach as any).archetype;
                    if (cWeak === 'Youth Apathy' || cArch === 'iron_disciplinarian' || cArch === 'pragmatic_grinder') {
                      netGain = Math.max(1, Math.floor(netGain / 2));
                    } else if (cStr === 'Youth Whisperer' || cStr === 'Youth Focus' || cArch === 'youth_visionary') {
                      netGain += 1;
                    }
                  }

                  return (
                    <div
                      key={p.id}
                      className="bg-emerald-50/50 hover:bg-emerald-50 p-3.5 rounded-2xl border border-emerald-200 text-left transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 text-xs shrink-0">
                          <i className="fa-solid fa-graduation-cap"></i>
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-semibold text-[#18191F] flex flex-wrap items-center gap-1.5">
                            <span>{sanitizePlayerName(p.name)}</span>
                            {p.position && (
                              <span className="text-[#6B7280] font-mono text-[11px]">· {p.position}</span>
                            )}
                            {isLoaned && (
                              <span className="bg-sky-50 text-sky-700 border border-sky-200 text-[10px] leading-none px-1.5 py-0.5 rounded-full font-bold">
                                {t('On Loan', 'Verliehen')}
                              </span>
                            )}
                            {isReady && (
                              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] leading-none px-1.5 py-0.5 rounded-full font-bold">
                                {t('Matured', 'Reif')}
                              </span>
                            )}
                            {hasNlzBonus && (
                              <span className="bg-sky-50 text-sky-700 border border-sky-200 text-[10px] leading-none px-1.5 py-0.5 rounded-full font-mono font-bold">
                                {t('+1 NLZ Bonus', '+1 NLZ-Bonus')}
                              </span>
                            )}
                            {hasFeederBonus && (
                              <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px] leading-none px-1.5 py-0.5 rounded-full font-mono font-bold">
                                {t('+1 Feeder', '+1 Farmteam')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B7280] font-normal flex flex-wrap items-center gap-1.5">
                            <span className="text-emerald-700 font-semibold">+{p.boost} {t('Potential', 'Potenzial')}</span>
                            {isLoaned ? (
                              <>
                                <span className="text-[#D6D3CB]">·</span>
                                <span className="text-sky-700 font-medium">{t('Developing on loan (Returns next season)', 'Auf Ausbildungsleihe (Rückkehr nächste Saison)')}</span>
                              </>
                            ) : isReady ? (
                              <>
                                <span className="text-[#D6D3CB]">·</span>
                                <span className="text-emerald-700 font-medium">{t('Graduation Ready (0 Penalty)', 'Abschlussbereit (0 Abzug)')}</span>
                              </>
                            ) : (
                              <>
                                <span className="text-[#D6D3CB]">·</span>
                                <span className="text-rose-700 font-medium">{t('-1 OVR Early Promotion Penalty', '-1 GES Vorzeitige Berufung')}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                        <div className="text-right hidden sm:block">
                          <div className="font-mono font-bold text-emerald-700 text-xs tabular-nums">
                            +{netGain} {t('Net OVR', 'Netto GES')}
                          </div>
                          <div className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                            {formatMoney(0)} {t('Fee', 'Ablöse')}
                          </div>
                        </div>

                        {onPullYouthToSquad && (
                          <button
                            type="button"
                            disabled={isCallUpCapped || isLoaned || isSquadFull || isLocalProcessing}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAction(() => onPullYouthToSquad(p.id));
                            }}
                            className={`font-semibold text-xs px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shadow-xs ${
                              (isCallUpCapped || isLoaned || isSquadFull || isLocalProcessing)
                                ? 'bg-[#EFECE4] text-[#9A9890] border border-[#E6E3DC] cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-95'
                            }`}
                            title={
                              isLoaned
                                ? t('Prospect is currently out on farm loan', 'Talent ist aktuell an Partnerverein verliehen')
                                : isCallUpCapped
                                ? `Seasonal call-up cap reached (${callUpsUsed}/${callUpCap})`
                                : undefined
                            }
                          >
                            <i className="fa-solid fa-arrow-up-from-bracket text-[10px]"></i>
                            <span>
                              {isLoaned
                                ? t('On Loan', 'Verliehen')
                                : isCallUpCapped
                                ? t('Cap Reached', 'Limit erreicht')
                                : t('Pull to Squad', 'In Kader berufen')}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[#E6E3DC] bg-[#FAF9F6] shrink-0 relative z-10">
          <button
            aria-label="Close modal"
            onClick={onClose}
            className="w-full py-3.5 px-6 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white font-semibold text-xs transition cursor-pointer shadow-xs"
          >
            {t('Close Window', 'Fenster Schließen')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
