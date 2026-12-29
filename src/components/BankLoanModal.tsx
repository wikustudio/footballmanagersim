import React, { useState } from 'react';
import { motion } from 'motion/react';
import { formatMoney, getLoanOptions, LoanTermOption } from '../data/gameConstants';
import { BankLoan, Language } from '../types';
import { getLoanProgress } from '../engine/creditFacilityEngine';
import { CreditRating } from '../engine/financialHealthEngine';

interface BankLoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  maxLoanAmount: number;
  hasActiveLoan?: boolean;
  activeLoan?: BankLoan;
  onPayoffLoan?: () => void;
  creditRating?: CreditRating;
  creditLabel?: string;
  loanInterestMultiplier?: number;
  loanSpreadLabel?: string;
  onConfirmLoan: (principal: number, years: 10 | 15 | 25) => void;
  currentBudget: number;
  clubName: string;
  country?: string;
  lang: Language;
}

export const BankLoanModal: React.FC<BankLoanModalProps> = ({
  isOpen,
  onClose,
  maxLoanAmount,
  hasActiveLoan = false,
  activeLoan,
  onPayoffLoan,
  creditRating = 'A',
  creditLabel = 'Healthy',
  loanInterestMultiplier = 1.0,
  loanSpreadLabel = 'Standard Market Rate',
  onConfirmLoan,
  currentBudget,
  clubName,
  country,
}) => {
  const fmt = (val: number) => formatMoney(val, country);
  const [selectedTenure, setSelectedTenure] = useState<10 | 15 | 25>(15);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = React.useRef(false);

  React.useEffect(() => {
    if (isOpen) {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const options: LoanTermOption[] = getLoanOptions(maxLoanAmount, loanInterestMultiplier);
  const activeOption = options.find((opt) => opt.years === selectedTenure) || options[1];
  const projectedTreasury = currentBudget + maxLoanAmount;
  const loanProgress = activeLoan ? getLoanProgress(activeLoan) : null;
  const earlyPayoffCost = loanProgress
    ? loanProgress.earlyPayoffCost
    : activeLoan
    ? Math.round(activeLoan.principal)
    : 0;
  const canPayoffEarly = Boolean(activeLoan && onPayoffLoan && currentBudget >= earlyPayoffCost);

  const isPrimeDiscount = loanInterestMultiplier < 1.0;
  const isDistressedSpread = loanInterestMultiplier > 1.0;

  // Isolate Escape key to pop only this sub-modal without dismissing parent StadiumModal or LedgerModal
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      onClick={onClose}
      className="fixed inset-0 bg-[#18191F]/45 flex items-center justify-center p-3 sm:p-4 z-[70] backdrop-blur-sm cursor-pointer"
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-[#18191F] w-full sm:max-w-lg rounded-[28px] sm:rounded-[32px] p-5 sm:p-6 shadow-[0_24px_64px_rgba(24,25,31,0.18)] border border-[#E6E3DC] text-left relative cursor-default max-h-[92vh] overflow-y-auto custom-scrollbar"
      >
        {/* Top Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F5F4F0] border border-[#E6E3DC] flex items-center justify-center text-sky-700 text-lg shrink-0">
              <i className="fa-solid fa-building-columns"></i>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                <span>Board & Financial Advisory</span>
                <span className="text-[#C7C4BC]">·</span>
                <span className="text-[#6B7280]">{clubName}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-[#18191F] tracking-tight mt-0.5">
                Commercial Credit Facility
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F4F0] hover:bg-[#EAE7E0] border border-[#E6E3DC] flex items-center justify-center text-[#6B7280] hover:text-[#18191F] transition active:scale-95 cursor-pointer shrink-0"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Credit Rating & Institutional Pricing Banner */}
        <div
          data-testid="bank-loan-credit-banner"
          className={`rounded-2xl p-3 mb-4 border flex items-center justify-between gap-2 text-xs ${
            isPrimeDiscount
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
              : isDistressedSpread
              ? 'bg-rose-50/80 border-rose-200 text-rose-900'
              : 'bg-[#FAF9F6] border-[#E6E3DC] text-[#18191F]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-black text-xs px-2 py-0.5 rounded-lg bg-white border border-current/20 tabular-nums shrink-0">
              {creditRating}
            </span>
            <div className="min-w-0">
              <div className="font-extrabold text-xs truncate">{creditLabel} Credit Profile</div>
              <div className="text-[10px] opacity-80 leading-snug">
                {isPrimeDiscount
                  ? 'Strong solvency unlocks lower institutional interest rates.'
                  : isDistressedSpread
                  ? 'Elevated debt increases borrowing spread. Stabilize cash flow to lower rates.'
                  : 'Standard market borrowing rates apply.'}
              </div>
            </div>
          </div>
          <span className="font-extrabold text-[11px] shrink-0 tabular-nums">
            {loanSpreadLabel}
          </span>
        </div>

        {/* Active Loan Early Buyout Card (when a loan is already active) */}
        {hasActiveLoan && activeLoan && (
          <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 mb-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-amber-900 font-bold uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                <i className="fa-solid fa-scale-balanced"></i>
                Active Loan Settlement
              </span>
              <span className="text-amber-900 font-extrabold tabular-nums text-xs">
                {activeLoan.yearsLeft}/{activeLoan.totalYears} yrs left
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-[#4B5563] mb-2">
              <span>Remaining Principal: <strong className="text-[#18191F] tabular-nums">{fmt(activeLoan.principal)}</strong></span>
              <span>Annual Service: <strong className="text-rose-700 tabular-nums">-{fmt(activeLoan.annualPayment)}/yr</strong></span>
            </div>
            {(() => {
              const pctPaid = loanProgress?.percentPaidOff ?? 0;
              if (pctPaid < 10) {
                return (
                  <div className="text-[10px] text-amber-900 bg-amber-100/70 border border-amber-300 rounded-xl px-2.5 py-1.5 mb-2.5">
                    Early buyout (&lt;10% repaid) carries a <strong>5% fee</strong>. Settles with <strong>+2 Reputation &amp; +5 Squad Morale</strong>.
                  </div>
                );
              }
              if (pctPaid <= 50) {
                return (
                  <div className="text-[10px] text-sky-900 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5 mb-2.5">
                    Standard payoff at <strong>face value (0% fee)</strong>. Pass 50% repaid for an 8% discount. Awards <strong>+2 Reputation &amp; +5 Squad Morale</strong>.
                  </div>
                );
              }
              return (
                <div className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 mb-2.5">
                  Early payoff (&gt;50% repaid) saves <strong>8% interest</strong> &amp; rewards <strong>+2 Reputation &amp; +5 Squad Morale</strong>.
                </div>
              );
            })()}
            {onPayoffLoan && (
              <button
                type="button"
                disabled={!canPayoffEarly}
                onClick={onPayoffLoan}
                className={`w-full py-2.5 rounded-xl text-xs font-bold transition ${
                  canPayoffEarly
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer'
                    : 'bg-[#F5F4F0] text-[#9A9890] border border-[#E6E3DC] cursor-not-allowed'
                }`}
              >
                {canPayoffEarly
                  ? `Settle Loan Early (-${fmt(earlyPayoffCost)})`
                  : `Need ${fmt(earlyPayoffCost)} to Buy Out Early`}
              </button>
            )}
          </div>
        )}

        {/* Lifeline / Liquidity Banner */}
        <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-3.5 mb-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-sky-800 font-bold uppercase text-[10px] tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-shield-halved"></i>
              Growth & Liquidity Capital
            </span>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg text-[10px] font-bold tabular-nums">
              +{fmt(maxLoanAmount)} Cash
            </span>
          </div>
          <p className="text-[11px] text-[#4B5563] leading-relaxed mb-2.5">
            Draw institutional capital to fund a bold promotion push, expand facilities, or refinance overdrafts. Achieving Promotion or continental qualification while leveraged earns a 15% interest rebate.
          </p>
          <div className="pt-2 border-t border-sky-200/80 flex justify-between items-center text-xs">
            <span className="text-[#4B5563] font-medium">Projected Post-Loan Treasury:</span>
            <span className={`font-extrabold tabular-nums text-sm ${projectedTreasury >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {fmt(projectedTreasury)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-sky-200/60 flex items-center justify-between text-[10px]">
            <span className="text-sky-800 flex items-center gap-1.5 font-semibold">
              <i className="fa-solid fa-circle-check text-sky-700"></i>
              Independent Credit Line:
            </span>
            <span className="text-[#6B7280]">
              Does not consume your seasonal Sponsor Pitch.
            </span>
          </div>
        </div>

        {/* Tenure Selection Cards (10, 15, 25 Years) */}
        <div className="mb-4">
          <label className="block text-[10px] font-bold text-[#6B7280] uppercase tracking-wider mb-2.5">
            Select Repayment Horizon & Amortization
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {options.map((opt) => {
              const isSelected = selectedTenure === opt.years;
              return (
                <button
                  key={opt.years}
                  type="button"
                  onClick={() => setSelectedTenure(opt.years)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#18191F] text-white border-[#18191F] shadow-sm'
                      : 'bg-[#F5F4F0] hover:bg-[#EFECE4] border-[#E6E3DC] text-[#18191F]'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-2.5 right-2.5 text-emerald-400 text-xs">
                      <i className="fa-solid fa-circle-check"></i>
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5 mb-1 tabular-nums">
                      <span className={`text-base font-black ${isSelected ? 'text-white' : 'text-[#18191F]'}`}>{opt.years}</span>
                      <span className={`text-xs font-semibold ${isSelected ? 'text-zinc-300' : 'text-[#6B7280]'}`}>Years</span>
                    </div>
                    <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${isSelected ? 'text-sky-300' : 'text-sky-700'}`}>
                      {opt.taglineEn}
                    </div>
                  </div>

                  <div className={`border-t pt-2 mt-1 ${isSelected ? 'border-white/15' : 'border-[#E6E3DC]'}`}>
                    <div className={`text-[9px] uppercase tracking-wider ${isSelected ? 'text-zinc-400' : 'text-[#6B7280]'}`}>Annual Service</div>
                    <div className={`text-sm font-bold tabular-nums ${isSelected ? 'text-rose-300' : 'text-rose-700'}`}>
                      -{fmt(opt.annualPayment)}/yr
                    </div>
                    <div className={`text-[9px] mt-0.5 tabular-nums ${isSelected ? 'text-zinc-400' : 'text-[#6B7280]'}`}>
                      {opt.annualRatePct}% principal/yr
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Plan Details Bento */}
        <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-3.5 mb-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider">
              Total Repayment ({selectedTenure} Yrs):
            </span>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="text-sm font-bold text-[#18191F]">
                {fmt(activeOption.totalRepayment)}
              </span>
              <span className="text-[10px] font-medium text-[#4B5563] bg-white px-1.5 py-0.5 rounded border border-[#E6E3DC]">
                +{activeOption.totalInterestPct}% interest
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E6E3DC] flex items-center gap-1.5 text-[10px] text-amber-800">
            <i className="fa-solid fa-triangle-exclamation text-amber-600 text-[10px] shrink-0"></i>
            <span>
              Max 1 active credit facility per club (resets on club transfer).
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={hasActiveLoan || maxLoanAmount <= 0 || isSubmitting}
            onClick={() => {
              if (!hasActiveLoan && maxLoanAmount > 0 && !submittingRef.current && !isSubmitting) {
                submittingRef.current = true;
                setIsSubmitting(true);
                onConfirmLoan(maxLoanAmount, selectedTenure);
              }
            }}
            className={`flex-1 ${
              hasActiveLoan || maxLoanAmount <= 0 || isSubmitting
                ? 'bg-[#F5F4F0] text-[#9A9890] cursor-not-allowed border border-[#E6E3DC]'
                : 'bg-[#18191F] hover:bg-[#2A2C35] text-white shadow-sm active:scale-98 cursor-pointer'
            } font-bold text-sm py-3 px-4 rounded-2xl transition flex items-center justify-center gap-2`}
          >
            <i className="fa-solid fa-file-signature"></i>
            <span>
              {hasActiveLoan
                ? 'Active Loan Must Be Settled First'
                : maxLoanAmount <= 0
                ? 'Credit Facility Maxed'
                : `Authorize Loan (+${fmt(maxLoanAmount)})`}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-[#F5F4F0] hover:bg-[#EAE7E0] text-[#18191F] font-semibold text-sm py-3 px-5 rounded-2xl transition active:scale-98 cursor-pointer border border-[#E6E3DC]"
          >
            Cancel
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

