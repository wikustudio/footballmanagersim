import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Language, ViewMode, WorkspaceTab } from '../types';
import { t } from '../data/translations';
import { formatMoney } from '../data/gameConstants';
import { ClubLogo } from './ClubLogo';
import { DashboardNotification } from '../engine/liveSimVisualEngine';
import { getHighestNotificationTone } from '../engine/notificationCenter';
import { PWAInstallButton } from './PWAInstallButton';

export interface QuickActionItem {
  id: string;
  label: string;
  category: string;
  icon: string;
  onSelect: () => void;
}

interface HeaderProps {
  lang: Language;
  viewMode: ViewMode;
  onToggleLang?: (l: Language) => void;
  onToggleViewMode: (v: ViewMode) => void;
  onResetGame: () => void;
  hasActiveGame: boolean;
  onOpenModModal?: () => void;
  isModActive?: boolean;
  onOpenFeedbackModal?: () => void;
  unreadCrashCount?: number;
  // Workspace props
  gameState?: GameState | null;
  activeTab?: WorkspaceTab;
  onSelectTab?: (tab: WorkspaceTab) => void;
  notifications?: DashboardNotification[];
  dismissedNotificationCount?: number;
  onNotificationSelect?: (notification: DashboardNotification) => void;
  onDismissNotification?: (notification: DashboardNotification) => void;
  onClearAllNotifications?: () => void;
  onRestoreNotifications?: () => void;
  quickActions?: QuickActionItem[];
  onOpenManagerProfile?: () => void;
  isSimulating?: boolean;
  isFinalizing?: boolean;
  onQuickSimulate?: () => void;
}

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string; shortLabel: string; icon: string }> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: 'fa-table-columns' },
  { id: 'squad', label: 'Squad', shortLabel: 'Squad', icon: 'fa-users' },
  { id: 'commercial', label: 'Finance', shortLabel: 'Finance', icon: 'fa-briefcase' },
  { id: 'infrastructure', label: 'Venue', shortLabel: 'Venue', icon: 'fa-landmark' },
  { id: 'board', label: 'Board', shortLabel: 'Board', icon: 'fa-user-tie' },
];

export const Header: React.FC<HeaderProps> = React.memo(({
  lang,
  viewMode,
  onToggleLang,
  onToggleViewMode,
  onResetGame,
  hasActiveGame,
  onOpenModModal,
  isModActive,
  onOpenFeedbackModal,
  unreadCrashCount = 0,
  gameState,
  activeTab = 'overview',
  onSelectTab,
  notifications = [],
  dismissedNotificationCount = 0,
  onNotificationSelect,
  onDismissNotification,
  onClearAllNotifications,
  onRestoreNotifications,
  quickActions = [],
  onOpenManagerProfile,
  isSimulating = false,
  isFinalizing = false,
  onQuickSimulate,
}) => {
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const moreMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredActions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return quickActions.slice(0, 8);
    return quickActions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [quickActions, searchQuery]);

  const tr = (en: string, de: string) => t(lang, en, de);
  const managerDisplay = gameState?.managerName?.trim() || 'DIRECTOR';
  const difficultyDisplay =
    gameState?.difficulty === 'hardcore'
      ? 'Hardcore'
      : gameState?.difficulty === 'casual'
      ? 'Casual'
      : 'Standard';

  const mobileBudgetStr =
    hasActiveGame && gameState
      ? formatMoney(gameState.budget, gameState.club?.country)
      : '';

  return (
    <>
    <header className="fixed top-0 inset-x-0 z-40 bg-[#F5F3EE] border-b border-[#E5E1D8] shadow-[0_1px_12px_rgba(24,25,31,0.04)] transition-colors">
      <div className="max-w-[1440px] mx-auto w-full px-3 sm:px-6 py-1.5 sm:py-2">
        {/* Main Single Row */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Club Identity */}
          <button
            type="button"
            onClick={() => {
              if (viewMode !== 'game') {
                onToggleViewMode('game');
              } else if (hasActiveGame && onSelectTab) {
                onSelectTab('overview');
              } else {
                onResetGame();
              }
            }}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer hover:opacity-85 transition text-left flex-1 lg:flex-none min-w-0 min-h-[44px]"
          >
            {hasActiveGame && gameState?.club ? (
              <ClubLogo
                club={gameState.club}
                size={32}
                isModActive={isModActive}
                className="w-8 h-8 rounded-xl shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl overflow-hidden shadow-sm shrink-0 border border-[#E6E3DC] bg-[#18191F]">
                <img src="/assets/a_footballsim_logo.jpg" alt="Football Manager Sim" className="w-full h-full object-cover" />
              </div>
            )}
            <div className="min-w-0 leading-snug py-0.5">
              <span className="block text-[13px] sm:text-[15px] font-extrabold tracking-tight text-[#18191F] truncate max-w-full lg:max-w-[135px] xl:max-w-[200px]">
                {hasActiveGame && gameState?.club ? gameState.club.name : 'Football Manager Sim'}
              </span>
              {hasActiveGame && gameState && (
                <span className="lg:hidden block text-[10px] leading-snug font-mono font-bold text-[#5E5D57] tabular-nums truncate">
                  {mobileBudgetStr} · {gameState.year}
                </span>
              )}
            </div>
          </button>

          {/* Center: 5 Workspace Tabs (Desktop) */}
          {hasActiveGame && viewMode === 'game' && onSelectTab && (
            <nav
              aria-label="Workspace navigation"
              className="hidden lg:flex items-center bg-white border border-[#E6E3DC] rounded-full p-1 shadow-[0_1px_2px_rgba(24,25,31,0.04)] shrink-0"
            >
              {WORKSPACE_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`px-2.5 xl:px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-[#18191F] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#18191F] hover:bg-[#F5F4F0]'
                    }`}
                  >
                    <i className={`fa-solid ${tab.icon} text-[11px]`} aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right: Install PWA / Search Actions / Notifications / Profile / More */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            {/* Quick Action Search (Tablet md & Wide Desktop xl+) */}
            {hasActiveGame && viewMode === 'game' && quickActions.length > 0 && (
              <div ref={searchRef} className="relative hidden md:block lg:hidden xl:block">
                <div className="flex items-center gap-2 bg-white border border-[#E6E3DC] focus-within:border-[#18191F]/45 focus-within:ring-2 focus-within:ring-[#18191F]/8 rounded-full px-3 py-1.5 shadow-[0_1px_2px_rgba(24,25,31,0.03)] w-44 xl:w-52 transition-all">
                  <i className="fa-solid fa-magnifying-glass text-[11px] text-[#6B7280]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    placeholder="Search actions..."
                    aria-label="Search actions"
                    className="w-full bg-transparent text-xs font-medium text-[#18191F] placeholder-[#6B7280] focus:outline-none"
                  />
                </div>
                <AnimatePresence>
                  {searchOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.12 }}
                      className="absolute right-0 top-full mt-2 w-72 bg-white border border-[#E6E3DC] rounded-2xl shadow-[0_20px_48px_rgba(24,25,31,0.14)] p-2 z-50"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] px-2 py-1">
                        Quick Actions
                      </div>
                      {filteredActions.length === 0 ? (
                        <div className="px-2 py-3 text-xs text-[#6B7280] text-center">
                          No matching club actions
                        </div>
                      ) : (
                        <div className="space-y-0.5 max-h-64 overflow-y-auto">
                          {filteredActions.map((act) => (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => {
                                act.onSelect();
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-[#F6F5F1] text-left transition cursor-pointer"
                            >
                              <span className="flex items-center gap-2 text-xs font-bold text-[#18191F]">
                                <i className={`fa-solid ${act.icon} text-[11px] text-[#4B5563] w-4 text-center`} />
                                {act.label}
                              </span>
                              <span className="text-[10px] font-semibold text-[#6B7280]">
                                {act.category}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Return to Dugout button when viewing About or Leaderboard */}
            {viewMode !== 'game' && (
              <button
                type="button"
                onClick={() => onToggleViewMode('game')}
                className="px-3 py-1.5 rounded-full bg-[#18191F] text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <i className="fa-solid fa-arrow-left text-[10px]" />
                <span>{hasActiveGame ? 'Workspace' : 'Play'}</span>
              </button>
            )}

            {/* 1-Tap Mobile Quick-Sim / Skip / Finalizing / Wrap-Up Action (always reachable from any tab on phones/tablets) */}
            {hasActiveGame && viewMode === 'game' && onQuickSimulate && !gameState?.isCareerOver && (
              <button
                type="button"
                disabled={isFinalizing && !gameState?.pendingSeasonFinishData}
                onClick={onQuickSimulate}
                data-testid="mobile-quick-sim-btn"
                aria-label={
                  gameState?.pendingSeasonFinishData
                    ? 'Open Season Wrap-Up'
                    : isFinalizing
                    ? 'Finalizing Season'
                    : isSimulating
                    ? 'Skip live simulation'
                    : gameState?.seasonPhase === 'mid'
                    ? 'Simulate 2nd Half'
                    : 'Simulate 1st Half'
                }
                className={`lg:hidden min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 active:scale-95 transition shrink-0 shadow-xs ${
                  gameState?.pendingSeasonFinishData
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer'
                    : isFinalizing
                    ? 'bg-[#18191F]/80 text-white cursor-wait opacity-90'
                    : isSimulating
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    : 'bg-[#18191F] hover:bg-[#2A2C35] text-white cursor-pointer'
                }`}
              >
                <i
                  className={`fa-solid ${
                    gameState?.pendingSeasonFinishData
                      ? 'fa-trophy'
                      : isFinalizing
                      ? 'fa-spinner fa-spin'
                      : isSimulating
                      ? 'fa-forward'
                      : 'fa-play'
                  } text-[9px]`}
                />
                <span className="whitespace-nowrap">
                  {gameState?.pendingSeasonFinishData
                    ? 'Wrap-Up'
                    : isFinalizing
                    ? 'Finalizing'
                    : isSimulating
                    ? 'Skip'
                    : gameState?.seasonPhase === 'mid'
                    ? '2nd Half'
                    : 'Sim'}
                </span>
              </button>
            )}

            {/* Notifications Bell */}
            {hasActiveGame && (() => {
              const highestTone = getHighestNotificationTone(notifications);
              const badgeColorClass =
                highestTone === 'rose'
                  ? 'bg-rose-600'
                  : highestTone === 'amber'
                  ? 'bg-[#EA580C]'
                  : highestTone === 'emerald'
                  ? 'bg-emerald-600'
                  : 'bg-[#18191F]';

              return (
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((p) => !p)}
                    aria-label="Club Notifications"
                    aria-expanded={notifOpen}
                    data-testid="notifications-bell-btn"
                    className="relative w-9 h-9 rounded-full bg-white border border-[#E6E3DC] text-[#18191F] hover:bg-[#F6F5F1] hover:border-[#CBC6BA] active:scale-95 flex items-center justify-center cursor-pointer transition shadow-[0_1px_2px_rgba(24,25,31,0.03)]"
                  >
                    <i className={`${notifications.length > 0 ? 'fa-solid' : 'fa-regular'} fa-bell text-sm`} />
                    {notifications.length > 0 && (
                      <span
                        data-testid="notifications-bell-count"
                        className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full ${badgeColorClass} text-white text-[10px] font-black flex items-center justify-center tabular-nums border-2 border-[#F5F3EE]`}
                      >
                        {notifications.length}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {notifOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.08 }}
                        data-testid="notifications-dropdown"
                        className="fixed left-3 right-3 top-14 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[340px] bg-white border border-[#E6E3DC] rounded-2xl shadow-[0_20px_50px_rgba(24,25,31,0.16)] p-2.5 z-50"
                      >
                        <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-b border-[#E6E3DC] mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-extrabold text-[#18191F] truncate">
                              Club Alerts
                            </span>
                            <span className="text-[10px] font-bold text-[#6B7280] tabular-nums shrink-0">
                              {notifications.length > 0 ? `${notifications.length} active` : 'All clear'}
                            </span>
                          </div>
                          {notifications.length > 0 && onClearAllNotifications && (
                            <button
                              type="button"
                              onClick={() => onClearAllNotifications()}
                              data-testid="notifications-clear-all-btn"
                              className="text-[11px] font-bold text-[#6B7280] hover:text-[#18191F] px-2 py-0.5 rounded-lg hover:bg-[#F6F5F1] transition cursor-pointer shrink-0"
                            >
                              Clear all
                            </button>
                          )}
                        </div>

                        {notifications.length === 0 ? (
                          <div className="py-5 px-3 text-center">
                            <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-2">
                              <i className="fa-solid fa-check text-xs" />
                            </div>
                            <p className="text-xs font-bold text-[#18191F]">All caught up</p>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              No pending club alerts right now.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-[60vh] sm:max-h-80 overflow-y-auto overscroll-contain pr-0.5">
                            <AnimatePresence initial={false}>
                              {notifications.map((n) => {
                                const iconWrapClass =
                                  n.tone === 'rose'
                                    ? 'bg-rose-50 text-rose-600 border-rose-200'
                                    : n.tone === 'amber'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : n.tone === 'emerald'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-sky-50 text-sky-700 border-sky-200';
                                const ctaClass =
                                  n.tone === 'rose'
                                    ? 'text-rose-700'
                                    : n.tone === 'amber'
                                    ? 'text-amber-800'
                                    : n.tone === 'emerald'
                                    ? 'text-emerald-700'
                                    : 'text-sky-700';

                                return (
                                  <motion.div
                                    key={n.id}
                                    layout
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, x: 18, height: 0, marginBottom: 0 }}
                                    transition={{ duration: 0.16 }}
                                    data-testid={`notification-item-${n.id}`}
                                    className="group relative flex items-stretch rounded-xl bg-[#F6F5F1] hover:bg-[#EAE7E0] border border-[#E6E3DC] transition overflow-hidden"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onNotificationSelect) {
                                          onNotificationSelect(n);
                                        } else if (n.actionTab && onSelectTab) {
                                          onToggleViewMode('game');
                                          onSelectTab(n.actionTab);
                                        }
                                        setNotifOpen(false);
                                      }}
                                      className="flex-1 min-w-0 text-left p-2.5 flex items-start gap-2.5 cursor-pointer"
                                    >
                                      <span
                                        className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconWrapClass}`}
                                        aria-hidden="true"
                                      >
                                        <i className={`fa-solid ${n.icon || 'fa-bell'} text-[11px]`} />
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1.5">
                                          <span className="text-xs font-extrabold text-[#18191F] leading-tight">
                                            {n.title}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                                          {n.detail}
                                        </p>
                                        {n.ctaLabel && (
                                          <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold mt-1 ${ctaClass}`}>
                                            <span>{n.ctaLabel}</span>
                                            <i className="fa-solid fa-arrow-right text-[8px]" aria-hidden="true" />
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                    {onDismissNotification && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onDismissNotification(n);
                                        }}
                                        aria-label={`Dismiss ${n.title}`}
                                        data-testid={`notification-dismiss-${n.id}`}
                                        className="w-8 shrink-0 flex items-start justify-center pt-2.5 text-[#9CA3AF] hover:text-[#18191F] hover:bg-black/5 transition cursor-pointer"
                                      >
                                        <i className="fa-solid fa-xmark text-xs" />
                                      </button>
                                    )}
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>
                        )}

                        {dismissedNotificationCount > 0 && onRestoreNotifications && (
                          <div className="mt-2 pt-2 border-t border-[#E6E3DC] flex items-center justify-between px-1.5">
                            <span className="text-[10px] font-semibold text-[#6B7280] tabular-nums">
                              {dismissedNotificationCount} dismissed this season
                            </span>
                            <button
                              type="button"
                              onClick={() => onRestoreNotifications()}
                              data-testid="notifications-restore-btn"
                              className="text-[10px] font-bold text-[#18191F] hover:underline cursor-pointer"
                            >
                              Restore
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })()}

            {/* Manager Profile Pill */}
            {hasActiveGame && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenManagerProfile) onOpenManagerProfile();
                  else onSelectTab?.('board');
                }}
                className="hidden sm:flex items-center gap-2 bg-white border border-[#E6E3DC] hover:border-[#18191F] rounded-full pl-1.5 pr-3 lg:pr-1.5 xl:pr-3 py-1 transition cursor-pointer shadow-[0_1px_2px_rgba(24,25,31,0.03)]"
              >
                <span className="w-7 h-7 rounded-full bg-[#18191F] text-white text-xs font-black flex items-center justify-center shrink-0">
                  {managerDisplay.charAt(0).toUpperCase()}
                </span>
                <div className="text-left leading-tight lg:hidden xl:block">
                  <div className="text-[11px] font-extrabold text-[#18191F] uppercase truncate max-w-[100px]">
                    {managerDisplay}
                  </div>
                  <div className="text-[10px] font-semibold text-[#6B7280]">
                    {difficultyDisplay}
                  </div>
                </div>
              </button>
            )}

            {/* Consolidated "More" Menu */}
            <div ref={moreMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((prev) => !prev)}
                aria-label="More options"
                className={`flex items-center justify-center gap-1.5 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full border transition active:scale-95 text-xs font-bold cursor-pointer ${
                  moreMenuOpen
                    ? 'bg-[#18191F] text-white border-[#18191F] shadow-sm'
                    : 'bg-white text-[#18191F] border-[#E6E3DC] hover:bg-[#F6F5F1] hover:border-[#CBC6BA]'
                }`}
                title="More options & community"
              >
                <i className="fa-solid fa-bars text-xs" />
                <span className={hasActiveGame ? 'hidden sm:inline' : 'inline'}>More</span>
                {unreadCrashCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-rose-500/20" />
                )}
              </button>

              <AnimatePresence>
                {moreMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -4 }}
                    transition={{ duration: 0.1 }}
                    className="fixed left-3 right-3 top-14 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 max-h-[calc(100svh-5rem)] overflow-y-auto overflow-x-hidden overscroll-contain bg-white border border-[#E6E3DC] rounded-2xl shadow-[0_24px_56px_rgba(24,25,31,0.18)] p-2 z-50 text-left"
                  >
                    <div className="p-1 space-y-1">
                      {hasActiveGame && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenManagerProfile) onOpenManagerProfile();
                            else onSelectTab?.('board');
                            setMoreMenuOpen(false);
                          }}
                          className="sm:hidden w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-bold transition cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-lg bg-[#18191F] text-white flex items-center justify-center shrink-0 text-[10px] font-black">
                              {managerDisplay.charAt(0).toUpperCase()}
                            </div>
                            <span>Manager Profile</span>
                          </div>
                          <span className="text-[10px] font-semibold text-[#6B7280]">{difficultyDisplay}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onToggleViewMode(viewMode === 'leaderboard' ? 'game' : 'leaderboard');
                          setMoreMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-bold transition cursor-pointer text-left"
                      >
                        <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-trophy text-xs" />
                        </div>
                        <span>Leaderboard & Press Wall</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onToggleViewMode(viewMode === 'about' ? 'game' : 'about');
                          setMoreMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-bold transition cursor-pointer text-left"
                      >
                        <div className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-circle-info text-xs" />
                        </div>
                        <span>{tr('About & Rules', 'About & Rules')}</span>
                      </button>

                      {onOpenFeedbackModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenFeedbackModal();
                            setMoreMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-bold transition cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                              <i className="fa-solid fa-bug text-xs" />
                            </div>
                            <span>Report Bug / Feedback</span>
                          </div>
                          {unreadCrashCount > 0 && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                              {unreadCrashCount}
                            </span>
                          )}
                        </button>
                      )}

                      {onOpenModModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenModModal();
                            setMoreMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-bold transition cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <i className="fa-solid fa-layer-group text-xs" />
                            </div>
                            <span>CR27 Database Mod</span>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isModActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-[#F6F5F1] text-[#6B7280]'
                            }`}
                          >
                            {isModActive ? 'Active' : 'Off'}
                          </span>
                        </button>
                      )}

                      <PWAInstallButton
                        variant="menu"
                        onActionComplete={() => setMoreMenuOpen(false)}
                      />

                      {hasActiveGame && (
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            onResetGame();
                          }}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-rose-50 text-rose-700 text-xs font-bold transition cursor-pointer text-left"
                        >
                          <div className="w-6 h-6 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                            <i className="fa-solid fa-rotate-right text-xs" />
                          </div>
                          <span>Start Over</span>
                        </button>
                      )}
                    </div>

                    <div className="h-[1px] bg-[#E6E3DC] my-1.5" />

                    <div className="p-1 space-y-1">
                      <a
                        href="https://buymeacoffee.com/willykuhne"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMoreMenuOpen(false)}
                        className="flex items-center justify-between p-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <i className="fa-solid fa-mug-hot text-amber-600 text-xs" />
                          <span>Buy Me a Coffee</span>
                        </div>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-60" />
                      </a>

                      <a
                        href="https://www.reddit.com/r/FootballManagerSim/"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMoreMenuOpen(false)}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-semibold transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <i className="fa-brands fa-reddit text-[#FF4500] text-xs shrink-0" />
                          <div className="min-w-0">
                            <span className="block truncate">Reddit Community</span>
                            <span className="block text-[10px] font-medium text-[#6B7280] truncate">r/FootballManagerSim</span>
                          </div>
                        </div>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-40 shrink-0" />
                      </a>
                    </div>

                    <div className="h-[1px] bg-[#E6E3DC] my-1.5" />

                    <div className="p-1 space-y-1">
                      <div className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider px-2">
                        Other Games
                      </div>
                      <a
                        href="https://basketballmanagersim.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMoreMenuOpen(false)}
                        className="flex items-center justify-between p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-semibold transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <i className="fa-solid fa-basketball text-orange-500 text-xs" />
                          <span>Basketball Manager Sim</span>
                        </div>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-40" />
                      </a>
                      <a
                        href="https://handballmanagersim.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMoreMenuOpen(false)}
                        className="flex items-center justify-between p-2 rounded-xl hover:bg-[#F6F5F1] text-[#18191F] text-xs font-semibold transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <i className="fa-solid fa-volleyball text-sky-600 text-xs" />
                          <span>Handball Manager Sim</span>
                        </div>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-40" />
                      </a>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

      </div>
    </header>

    {/* Native Thumb-Zone Fixed Bottom Navigation Bar (Mobile & Tablet < lg) */}
    {hasActiveGame && viewMode === 'game' && onSelectTab && !gameState?.isCareerOver && (
      <nav
        aria-label="Mobile workspace navigation"
        data-testid="mobile-bottom-nav"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#F5F3EE] border-t border-[#DCD8CE] shadow-[0_-4px_20px_rgba(24,25,31,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-[1440px] mx-auto grid grid-cols-5 gap-1.5 px-3 sm:px-6 py-1.5">
          {WORKSPACE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectTab(tab.id);
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[48px] px-1 py-1.5 rounded-xl text-[10px] font-bold transition active:scale-95 cursor-pointer flex flex-col items-center justify-center gap-1 min-w-0 leading-none ${
                  isActive
                    ? 'bg-[#18191F] text-white shadow-[0_3px_10px_rgba(24,25,31,0.2)]'
                    : 'text-[#52525B] hover:text-[#18191F] hover:bg-white/70'
                }`}
              >
                <i className={`fa-solid ${tab.icon} text-[13px] shrink-0`} />
                <span className="truncate max-w-full tracking-tight">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    )}
    </>
  );
}, (prev, next) =>
  prev.lang === next.lang &&
  prev.viewMode === next.viewMode &&
  prev.hasActiveGame === next.hasActiveGame &&
  prev.isModActive === next.isModActive &&
  prev.unreadCrashCount === next.unreadCrashCount &&
  prev.gameState === next.gameState &&
  prev.activeTab === next.activeTab &&
  prev.notifications === next.notifications &&
  prev.isSimulating === next.isSimulating
);
