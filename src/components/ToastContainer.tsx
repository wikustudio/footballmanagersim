import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { shouldCelebrateToastWithConfetti } from '../engine/notificationCenter';

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss?: (id: string) => void;
  dockBottom?: boolean;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss, dockBottom = false }) => {
  const seenToasts = useRef<Set<string>>(new Set());

  useEffect(() => {
    toasts.forEach(toast => {
      if (!seenToasts.current.has(toast.id)) {
        seenToasts.current.add(toast.id);
        if (!shouldCelebrateToastWithConfetti(toast.message, toast.type)) {
          return;
        }
        
        const msg = toast.message.toLowerCase();
        let particleColors = ['#38bdf8', '#0284c7', '#34d399', '#ffffff'];
        let count = 45;
        let spread = 60;
        
        if (msg.includes('champion') || msg.includes('meister') || msg.includes('trophy') || msg.includes('pokal') || msg.includes('cup') || msg.includes('world cup')) {
          particleColors = ['#fbbf24', '#f59e0b', '#d97706', '#fef08a', '#ffffff'];
          count = 100;
          spread = 90;
        } else if (msg.includes('runner-up') || msg.includes('vizemeister')) {
          particleColors = ['#38bdf8', '#e0e7ff', '#94a3b8', '#ffffff', '#60a5fa'];
          count = 85;
          spread = 85;
        } else if (msg.includes('promoted') || msg.includes('aufstieg')) {
          particleColors = ['#38bdf8', '#0284c7', '#60a5fa', '#ffffff'];
          count = 75;
          spread = 75;
        }

        confetti({
          particleCount: count,
          spread,
          origin: { y: 0.05 },
          colors: particleColors,
          disableForReducedMotion: true,
          zIndex: 999999,
          ticks: 150,
          gravity: 0.8,
          scalar: 0.85
        });
      }
    });
  }, [toasts]);

  const cleanMessage = (raw: string) => {
    // Strip leading gaming emojis and clean up whitespace
    return raw.replace(/^(?:🎖️|🎓|[\s🏆🥈🚀👑⭐✨🔥💥⚡🎉👏\-–—])+/u, '').trim();
  };

  const renderFormattedMessage = (msg: string) => {
    const cleaned = cleanMessage(msg);
    // Regex to capture OVR/GES boosts or losses, money gains or losses across all club currencies
    const parts = cleaned.split(/([+-]\s*(?:[€£$¥₺₩₹]|R\$|A\$|CHF\s|kr\s|zł\s|Rp\s)?\s*[\d.,]*\d(?:\s*(?:Mio\.|[MKkB]\b))?(?:\s*(?:OVR|GES|Budget|Fans|Einnahmen|Reputation|Rep|Ansehen|DP|MP|Siegchance|Win|Lose|Loss|Sieg|Niederlage|Verlust|Plaetze|Seats|Kapazitaet|Capacity|Zuschauer|Morale|Moral|Youth|Jugend|Squad|Team))?)/gi);

    return parts.map((part, i) => {
      if (/^\+\s*(?:[€£$¥₺₩₹]|R\$|A\$|CHF\s|kr\s|zł\s|Rp\s)?\s*[\d.,]/i.test(part)) {
        return (
          <span key={i} className="text-emerald-700 font-bold tracking-tight tabular-nums">
            {part}
          </span>
        );
      }
      if (/^-\s*(?:[€£$¥₺₩₹]|R\$|A\$|CHF\s|kr\s|zł\s|Rp\s)?\s*[\d.,]/i.test(part)) {
        return (
          <span key={i} className="text-rose-700 font-bold tracking-tight tabular-nums">
            {part}
          </span>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div
      className={
        dockBottom
          ? 'fixed bottom-16 lg:bottom-5 right-0 sm:right-5 left-0 sm:left-auto z-[99999] pointer-events-none flex flex-col items-center sm:items-end gap-2 px-3 sm:px-0'
          : 'fixed top-[66px] sm:top-[128px] pt-safe right-0 sm:right-5 left-0 sm:left-auto z-[99999] pointer-events-none flex flex-col items-center sm:items-end gap-2 px-3 sm:px-0'
      }
    >
      <AnimatePresence initial={false}>
      {toasts.map((toast, index) => {
        const isNewest = index === toasts.length - 1;
        const msg = toast.message;
        const lower = msg.toLowerCase();

        // Specific toast classifications for winning a league or getting promoted as runner-up
        const isNegativeOrNonTitle =
          toast.type === 'error' ||
          toast.type === 'warning' ||
          lower.includes('champions league') ||
          lower.includes('runner-up') ||
          lower.includes('vizemeister') ||
          lower.includes('qualif') ||
          lower.includes('bonus') ||
          lower.includes('lost') ||
          lower.includes('defeat') ||
          lower.includes('missed') ||
          lower.includes('eliminated') ||
          lower.includes('knocked out') ||
          lower.includes('relegat') ||
          lower.includes('semi-final') ||
          lower.includes('quarter-final') ||
          lower.includes('finalist');
        const isLeagueChampion =
          !isNegativeOrNonTitle &&
          (lower.includes('league champion') ||
            lower.includes('tier champion') ||
            lower.includes('won the league') ||
            lower.includes('league title won') ||
            lower.includes('league title secured') ||
            lower.includes('meistertitel') ||
            /\bmeister\b/.test(lower) && !lower.includes('vizemeister'));
        const isRunnerUpPromotion =
          toast.type !== 'error' &&
          (lower.includes('runner-up') || lower.includes('vizemeister')) &&
          (lower.includes('promot') || lower.includes('aufstieg'));
        const isGeneralPromotion =
          toast.type !== 'error' &&
          !isLeagueChampion &&
          !isRunnerUpPromotion &&
          (lower.includes('promoted') || lower.includes('aufstieg'));

        let icon = 'fa-circle-info text-sky-700';
        let badgeBg = 'bg-sky-50 border-sky-200 text-sky-700';
        let containerBorder = 'border-[#E6E3DC]';
        let containerBg = 'bg-white';
        let containerGlow = 'shadow-[0_16px_44px_rgba(24,25,31,0.14)]';
        let kicker: string | null = null;
        let kickerClass = 'text-sky-700';

        if (isLeagueChampion) {
          icon = 'fa-trophy text-amber-700';
          badgeBg = 'bg-amber-50 border-amber-200 text-amber-700';
          containerBorder = 'border-amber-300';
          containerBg = 'bg-gradient-to-r from-amber-50 via-white to-amber-50';
          containerGlow = 'shadow-[0_18px_50px_rgba(217,119,6,0.18)]';
          kicker = 'League Champions · Domestic Crown';
          kickerClass = 'text-amber-800';
        } else if (isRunnerUpPromotion) {
          icon = 'fa-medal text-sky-700';
          badgeBg = 'bg-sky-50 border-sky-200 text-sky-700';
          containerBorder = 'border-sky-300';
          containerBg = 'bg-gradient-to-r from-sky-50 via-white to-sky-50';
          containerGlow = 'shadow-[0_18px_50px_rgba(2,132,199,0.16)]';
          kicker = 'Runner-Up Promotion · Top 2 Ascent';
          kickerClass = 'text-sky-800';
        } else if (isGeneralPromotion) {
          icon = 'fa-arrow-trend-up text-sky-700';
          badgeBg = 'bg-sky-50 border-sky-200 text-sky-700';
          containerBorder = 'border-sky-200';
          containerBg = 'bg-gradient-to-r from-sky-50 via-white to-emerald-50';
          containerGlow = 'shadow-[0_16px_44px_rgba(2,132,199,0.14)]';
          kicker = 'Promotion Secured · Division Ascent';
          kickerClass = 'text-sky-800';
        } else if (toast.type === 'success') {
          icon = 'fa-check text-emerald-700';
          badgeBg = 'bg-emerald-50 border-emerald-200 text-emerald-700';
          containerBorder = 'border-emerald-200';
          containerBg = 'bg-white';
          containerGlow = 'shadow-[0_16px_44px_rgba(16,185,129,0.14)]';
        } else if (toast.type === 'error') {
          icon = 'fa-xmark text-rose-700';
          badgeBg = 'bg-rose-50 border-rose-200 text-rose-700';
          containerBorder = 'border-rose-200';
          containerBg = 'bg-white';
          containerGlow = 'shadow-[0_16px_44px_rgba(225,29,72,0.14)]';
        } else if (toast.type === 'warning') {
          icon = 'fa-exclamation text-amber-700';
          badgeBg = 'bg-amber-50 border-amber-200 text-amber-700';
          containerBorder = 'border-amber-200';
          containerBg = 'bg-white';
        }

        return (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: isNewest ? 1 : 0.985,
            }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            role="status"
            data-testid="toast-notification"
            onClick={() => onDismiss?.(toast.id)}
            className={`flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-[20px] ${containerBg} border ${containerBorder} ${containerGlow} pointer-events-auto w-[92vw] sm:w-auto max-w-[95vw] sm:max-w-lg mx-auto cursor-pointer`}
          >
            {/* Icon Badge */}
            <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl ${badgeBg} border flex items-center justify-center shrink-0`}>
              <i className={`fas ${icon} text-xs sm:text-base`}></i>
            </div>

            {/* Content Text */}
            <div className="flex flex-col min-w-0 flex-1">
              {kicker && (
                <span className={`text-[10px] font-bold uppercase tracking-wider ${kickerClass} mb-0.5 break-words`}>
                  {kicker}
                </span>
              )}
              <span className="text-xs sm:text-[13px] font-semibold text-[#18191F] tracking-tight leading-snug break-words">
                {renderFormattedMessage(toast.message)}
              </span>
            </div>

            {onDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(toast.id);
                }}
                aria-label="Dismiss toast"
                data-testid="toast-dismiss-btn"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#9CA3AF] hover:text-[#18191F] hover:bg-black/5 transition shrink-0 cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            )}
          </motion.div>
        );
      })}
      </AnimatePresence>
    </div>
  );
};
