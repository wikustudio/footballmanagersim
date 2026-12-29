import React from 'react';
import { motion } from 'motion/react';
import { GameState } from '../types';
import { getLeagueInfo, formatMoney, calculateClubFinancials, getCreditLimit, isReserveClub, getLuxuryTaxThresholds } from '../data/gameConstants';
import { getFanCultureInvestmentProfile } from '../engine/fanCultureInvestment';
import { evaluateClubFinancialHealth } from '../engine/financialHealthEngine';
import { getTotalCampusCapExK } from '../engine/campusUpgrades';
import { getRegion, getScrLimitPct } from '../utils/regionHelpers';
import { t as translate } from '../data/translations';

const EUROPEAN_PRIZE_COUNTRIES = new Set([
  'GER', 'ENG', 'ESP', 'ITA', 'FRA', 'POR', 'NED', 'BEL', 'SCO', 'WAL', 'POL', 'AUT', 'SUI', 'TUR',
  'DEN', 'NOR', 'SWE', 'CRO', 'GRE', 'SVK',
]);

interface LedgerModalProps {
  state: GameState;
  lang: 'en' | 'de' | 'es';
  onUpdateScoutingDial?: (dialPct: number) => void;
  onClose: () => void;
}

export const LedgerModal: React.FC<LedgerModalProps> = ({ state, lang, onUpdateScoutingDial, onClose }) => {
  const tr = (en: string, de?: string) => translate(lang, en, de);
  const t = tr;
  const clubCountry = state.club.country || 'GER';
  const fmt = (val: number) => formatMoney(val, clubCountry);
  const league = getLeagueInfo(state.club.tier, clubCountry);
  const safeBudget = typeof state.budget === 'number' && Number.isFinite(state.budget) ? state.budget : 0;
  const fin = calculateClubFinancials({ ...state, budget: safeBudget, isManaged: true });
  const financials = fin;

  const wages = fin.wages;
  const matchdayIncomeK = fin.matchdayIncomeK;
  const posPrizeK = fin.posPrizeK;
  const euroRev = fin.euroRev;
  const sponsorInc = fin.sponsorInc;
  const parentClubGrant = fin.parentClubGrant;
  const namingRightsIncome = (fin as any).namingRightsIncome || 0;
  const extraSponsorInc = (fin as any).extraSponsorInc || 0;
  const estRevenue = fin.estRevenue;

  const pureWages = (fin as any).pureWages;
  const luxuryTax = (fin as any).luxuryTax;
  const stadiumTotal = (fin as any).stadiumOp;
  const fanCultureCostK = (fin as any).fanCultureCostK || 0;
  const fanCultureProfile = getFanCultureInvestmentProfile(state.fanCultureInvestment);
  const medicalTotal = (fin as any).medicalOp;
  const youthTotal = (fin as any).academyOp;
  const cSuiteSalary = (fin as any).cSuiteSalary || 0;
  const parachuteIncome = (fin as any).parachuteIncome || 0;
  const multiYearSponsorIncome = (fin as any).multiYearSponsorIncome || 0;
  const transferAmortizationK = (fin as any).transferAmortizationK || 0;
  const scrInfo = (fin as any).scr || {
    scrPct: estRevenue > 0 ? Math.round((pureWages / estRevenue) * 100) : 0,
    limitPct: getScrLimitPct(state.euroStatus, clubCountry),
    status: 'compliant',
    excessK: 0,
    fineK: 0,
  };
  const severanceOp = (fin as any).severanceOp || 0;
  const bankLoanDebtService = (fin as any).bankLoanDebtService || 0;
  const shareholderDividend = (fin as any).shareholderDividend || 0;
  const corporateTax = (fin as any).corporateTax || 0;
  const corporateTaxRatePct = (fin as any).corporateTaxRatePct ?? 0;
  const preTaxProfit = (fin as any).preTaxProfit ?? 0;
  const publicFloatPct = (fin as any).publicFloatPct ?? 100;
  const campusSponsorBonusK = (fin as any).campusSponsorBonusK || 0;
  const heritagePlazaIncomeK = (fin as any).heritagePlazaIncomeK || 0;
  const campusUpkeepSavingsK = (fin as any).campusUpkeepSavingsK || 0;
  const totalCampusCapExK = getTotalCampusCapExK(state.capitalHistory);
  const capitalHistory = Array.isArray(state.capitalHistory)
    ? state.capitalHistory.filter(
        (ev): ev is NonNullable<typeof ev> =>
          Boolean(ev && typeof ev === 'object' && Number.isFinite(ev.amountK))
      )
    : [];

  const operatingMargin = Number.isFinite(fin.net) ? fin.net : 0;
  
  const creditLimit = getCreditLimit(state.club.tier, clubCountry);
  const luxuryThresholds = getLuxuryTaxThresholds(clubCountry);
  const seasonsInDebt = Number.isFinite(state.seasonsInDebt) ? (state.seasonsInDebt || 0) : 0;
  const maxDebtYears = 3;

  const currentBudget = safeBudget;
  const projectedEndBalance = currentBudget + operatingMargin;
  const treasuryYield = (fin as any).treasuryYield || 0;
  const debtInterestRatePct = (fin as any).debtInterestRatePct || 10;
  const overdraftTierLabel = (fin as any).overdraftTierLabel || 'Standard Overdraft';
  const squadCostRatioPct = scrInfo.scrPct;
  const clubConfed = getRegion(clubCountry);
  const squadCostBand =
    scrInfo.status === 'breach'
      ? { label: `Breach (Limit ${scrInfo.limitPct}%)`, tone: 'text-rose-700' }
      : scrInfo.status === 'watchlist'
      ? { label: `Watchlist (Limit ${scrInfo.limitPct}%)`, tone: 'text-amber-800' }
      : squadCostRatioPct <= 55
      ? { label: 'Lean Payroll', tone: 'text-emerald-700' }
      : { label: `${state.euroStatus ? clubConfed : 'Domestic'} Compliant`, tone: 'text-sky-700' };
  const finHealth = evaluateClubFinancialHealth({
    budget: currentBudget,
    creditLimit,
    estRevenue,
    net: operatingMargin,
    bankLoanPrincipal: state.bankLoan?.principal || 0,
    seasonsInDebt,
    reputation: state.reputation,
    isPublic: state.isPublic,
  });


  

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
        data-testid="ledger-modal"
        initial={{ scale: 0.98, opacity: 0 }} 
        animate={{ scale: 1, opacity: 1 }} 
        exit={{ scale: 0.98, opacity: 0 }} 
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-[#18191F] w-full sm:max-w-lg rounded-[28px] sm:rounded-[32px] shadow-[0_24px_64px_rgba(24,25,31,0.18)] border border-[#E6E3DC] pointer-events-auto relative cursor-default max-h-[92vh] sm:max-h-[88vh] min-h-0 my-auto flex flex-col overflow-hidden shrink-0"
      >
        {/* Sticky Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-[#E6E3DC] bg-[#FAF9F6] flex items-center justify-between shrink-0 relative z-10 text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#E6E3DC] flex items-center justify-center text-sky-700 text-base shrink-0 shadow-sm">
              <i className="fa-solid fa-file-invoice-dollar"></i>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-700">
                <span>{tr('Financial Ledger', 'Finanzbericht')}</span>
                <span className="text-[#C7C4BC]">·</span>
                <span className="text-[#6B7280]">{league.name}</span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-[#18191F] tracking-tight leading-tight mt-0.5">
                {state.club.name}
              </h3>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] flex items-center justify-center text-[#6B7280] hover:text-[#18191F] transition active:scale-95 cursor-pointer shrink-0"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-4 custom-scrollbar relative z-10 text-left">
        
        {luxuryTax > 0 && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-left text-xs mb-3 flex items-start gap-2.5">
            <i className="fa-solid fa-sack-dollar text-rose-700 mt-0.5 shrink-0"></i>
            <div className="text-[11px] text-[#4B5563] leading-snug">
              <span className="font-bold text-rose-800 mr-1.5">{tr('FFP Luxury Tax Active:', 'FFP-Reichensteuer aktiv:')}</span>
              {tr(
                `Luxury Tax active on cash reserves over ${fmt(luxuryThresholds.t1)}: 10% >${fmt(luxuryThresholds.t1)} · 25% >${fmt(luxuryThresholds.t2)} · 40% >${fmt(luxuryThresholds.t3)}. Reinvest before year-end to minimize taxation.`,
                `Reichensteuer auf Barreserven über ${fmt(luxuryThresholds.t1)}: 10% >${fmt(luxuryThresholds.t1)} · 25% >${fmt(luxuryThresholds.t2)} · 40% >${fmt(luxuryThresholds.t3)}. Vor Saisonende reinvestieren.`
              )}
            </div>
          </div>
        )}

        <div className="text-left space-y-3">
          {/* Credit Rating & Financial Health Strip */}
          <div
            data-testid="ledger-credit-health-card"
            className={`rounded-2xl p-3.5 border flex items-start justify-between gap-3 ${
              finHealth.badgeTone === 'emerald'
                ? 'bg-emerald-50/75 border-emerald-200 text-emerald-950'
                : finHealth.badgeTone === 'sky'
                ? 'bg-sky-50/75 border-sky-200 text-sky-950'
                : finHealth.badgeTone === 'amber'
                ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                : 'bg-rose-50/85 border-rose-200 text-rose-950'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-white border border-current/20 tabular-nums">
                  {finHealth.rating}
                </span>
                <span className="text-xs font-extrabold">{finHealth.label}</span>
              </div>
              <p className="text-[11px] opacity-85 mt-1 leading-snug">{finHealth.summary}</p>
              <div className="mt-1.5 space-y-1" data-testid="ledger-squad-cost-ratio">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-bold tabular-nums">
                  <span className="opacity-75">
                    {state.euroStatus ? `${clubConfed} SCR (${scrInfo.limitPct}% Cap):` : 'Domestic SCR (85% Cap):'}
                  </span>
                  <span className={squadCostBand.tone}>
                    {squadCostRatioPct}% · {squadCostBand.label}
                  </span>
                </div>
                <div className="h-1.5 w-full max-w-[220px] rounded-full bg-black/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      scrInfo.status === 'breach'
                        ? 'bg-rose-600'
                        : scrInfo.status === 'watchlist'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((squadCostRatioPct / Math.max(1, scrInfo.limitPct)) * 100))}%` }}
                  />
                </div>
                {scrInfo.fineK > 0 && (
                  <div className="text-[10px] font-semibold text-rose-700 tabular-nums">
                    Projected SCR Settlement Fine: -{fmt(scrInfo.fineK)}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right shrink-0 text-[10px] font-bold tabular-nums">
              <div>{finHealth.loanSpreadLabel}</div>
              {treasuryYield > 0 && (
                <div className="text-emerald-700 mt-0.5">+{fmt(treasuryYield)}/yr Yield</div>
              )}
              {finHealth.overdraftAprPct > 0 && (
                <div className="text-rose-700 mt-0.5">{finHealth.overdraftAprPct}% Overdraft APR</div>
              )}
            </div>
          </div>

          {/* Compact 3-Column Treasury Summary */}
          <div className="bg-[#F5F4F0] rounded-2xl p-4 border border-[#E6E3DC]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
              <div className="p-2 sm:p-0 border-b sm:border-b-0 sm:border-r border-[#E6E3DC] sm:pr-3">
                <span className="text-[#6B7280] font-semibold text-[11px] block mb-1">
                  {tr('Current treasury', 'Aktuelles Budget')}
                </span>
                <span className={`text-lg sm:text-xl font-black tabular-nums ${currentBudget < 0 ? 'text-rose-700' : 'text-[#18191F]'}`}>
                  {fmt(currentBudget)}
                </span>
              </div>
              <div className="p-2 sm:p-0 border-b sm:border-b-0 sm:border-r border-[#E6E3DC] sm:px-3">
                <span className="text-[#6B7280] font-semibold text-[11px] block mb-1">
                  {tr('Projected margin', 'Betriebsbilanz')}
                </span>
                <span className={`text-lg sm:text-xl font-black tabular-nums ${operatingMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {operatingMargin >= 0 ? '+' : ''}{fmt(operatingMargin)}
                </span>
              </div>
              <div className="p-2 sm:p-0 sm:pl-3">
                <span className="text-[#6B7280] font-semibold text-[11px] block mb-1">
                  {tr('Est. end balance', 'Gesch. Saisonende')}
                </span>
                <span className={`text-lg sm:text-xl font-black tabular-nums ${projectedEndBalance < 0 ? 'text-rose-700' : 'text-sky-700'}`}>
                  {fmt(projectedEndBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Operations Breakdown */}
          <div className="bg-[#FAF9F6] rounded-2xl p-4 border border-[#E6E3DC]">
            <div className="text-[#18191F] font-extrabold mb-3 text-xs flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-sky-700"></i>
              <span>{tr('End-of-season operations projection', 'Saisonende Betriebs-Prognose')}</span>
            </div>
            
            <div className="text-[11px] text-emerald-700 font-bold mb-2.5 border-b border-[#E6E3DC] pb-1.5">
              {tr('Operating income', 'Betriebseinnahmen')}
            </div>
            
            {matchdayIncomeK >= 1 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{tr('Matchday Income', 'Spieltageinnahmen')}</span>
                <span className="text-[#18191F] tabular-nums font-semibold">+{fmt(matchdayIncomeK)}</span>
              </div>
            )}
            
            {league.tvPrize > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{tr('TV Rights', 'TV-Rechte')}</span>
                <span className="text-[#18191F] tabular-nums font-semibold">+{fmt(league.tvPrize)}</span>
              </div>
            )}
            
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#4B5563]">{tr('League Position (Est.)', 'Liga-Platzierung (Gesch.)')}</span>
              <span className="text-[#18191F] tabular-nums font-semibold">+{fmt(posPrizeK)}</span>
            </div>
            
            {euroRev > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{EUROPEAN_PRIZE_COUNTRIES.has(clubCountry) ? 'European Prize' : 'Continental Prize'} ({state.euroStatus})</span>
                <span className="text-[#18191F] tabular-nums font-semibold">+{fmt(euroRev)}</span>
              </div>
            )}
            
            {parentClubGrant > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{isReserveClub(state.club.name) ? tr('Parent Club Grant (II Team)', 'Mutterverein-Zuschuss (II)') : tr('Association Grant', 'Verbandszuschuss')}</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(parentClubGrant)}</span>
              </div>
            )}
            
            {fin.boardSubsidy > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{tr('Board Subsidy', 'Vorstandszuschuss')}</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(fin.boardSubsidy)}</span>
              </div>
            )}

            {(fin as any).academyDividend > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">{tr('Youth Solidarity Dividend (Lvl 5)', 'Solidaritätsdividende (Akademie Lvl 5)')}</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt((fin as any).academyDividend)}</span>
              </div>
            )}
            
            {namingRightsIncome > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563] truncate pr-2">
                  {tr('Stadium Naming Rights', 'Stadion-Namensrechte')}
                  {state.stadiumNamingRights?.partnerName ? ` (${state.stadiumNamingRights.partnerName})` : ''}
                </span>
                <span className="text-emerald-700 tabular-nums font-semibold shrink-0">+{fmt(namingRightsIncome)}</span>
              </div>
            )}

            {parachuteIncome > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">
                  Parachute Payment ({state.parachutePayments?.yearsLeft || 1} yr left)
                </span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(parachuteIncome)}</span>
              </div>
            )}

            {multiYearSponsorIncome > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563] truncate pr-2">
                  Principal Partner ({state.multiYearSponsor?.partnerName || '3-Yr Contract'} · {state.multiYearSponsor?.yearsLeft || 1}y left)
                </span>
                <span className="text-emerald-700 tabular-nums font-semibold shrink-0">+{fmt(multiYearSponsorIncome)}</span>
              </div>
            )}

            {treasuryYield > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">Treasury Reserve Yield (4%)</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(treasuryYield)}</span>
              </div>
            )}

            {campusSponsorBonusK > 0 && (
              <div className="flex justify-between text-xs mb-1.5" data-testid="ledger-esg-bonus">
                <span className="text-[#4B5563]">ESG Green Sponsor Bonus</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(campusSponsorBonusK)}</span>
              </div>
            )}

            {heritagePlazaIncomeK > 0 && (
              <div className="flex justify-between text-xs mb-1.5" data-testid="ledger-heritage-income">
                <span className="text-[#4B5563]">Heritage Plaza &amp; Museum Yield</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(heritagePlazaIncomeK)}</span>
              </div>
            )}
            
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#4B5563] flex items-center gap-1.5">
                <span>{tr('Base Sponsorships', 'Sponsoring')}</span>
                {state.failedSponsorTargetNextSeason && (
                  <span className="text-[9px] text-amber-800 font-semibold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                    {tr('-40% Penalty', '-40% Strafe')}
                  </span>
                )}
              </span>
              <span className={`tabular-nums font-semibold ${sponsorInc < 0 ? 'text-rose-700' : 'text-[#18191F]'}`}>
                {sponsorInc < 0 ? '' : '+'}{fmt(sponsorInc)}
              </span>
            </div>

            {extraSponsorInc > 0 && (
              <div className="text-[10px] text-emerald-800 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-2.5 py-1.5 mb-2 flex justify-between items-center gap-2">
                <span>{tr('Upfront Commercial Deals (Already Credited to Treasury)', 'Sofort-Sponsorendeals (Bereits auf Konto gebucht)')}</span>
                <span className="font-bold tabular-nums shrink-0">+{fmt(extraSponsorInc)}</span>
              </div>
            )}

            <div className="flex justify-between text-xs pt-1.5 mb-3 border-t border-dashed border-[#E6E3DC] font-semibold">
              <span className="text-[#4B5563]">{tr('Total Operating Income', 'Gesamte Betriebseinnahmen')}</span>
              <span className="text-emerald-700 tabular-nums font-bold">+{fmt(estRevenue)}</span>
            </div>
            
            <div className="text-[11px] text-rose-700 font-bold mb-2.5 mt-3 border-b border-[#E6E3DC] pb-1.5">
              {tr('Operating expenses', 'Betriebsausgaben')}
            </div>
            
            <div className="flex justify-between text-xs mb-1.5 flex-wrap">
              <span className="text-[#4B5563]">{tr('Squad Wage', 'Kader-Gehaelter')}</span>
              <span className="text-[#18191F] tabular-nums font-semibold">-{fmt((fin as any).pureWages)}</span>
              {(state.veteranRingerActive || state.veteranRingerSignedThisSeason) && (
                <div className="w-full text-[10px] text-amber-700 mt-0.5">
                  {tr(
                    `Includes Veteran Ringer Contract (${state.veteranRingerName || 'Legend'}: -${fmt((fin as any).veteranRingerWageSurcharge || state.veteranRingerWageK || 0)})`,
                    `Enthält Altstar-Vertrag (${state.veteranRingerName || 'Ikone'}: -${fmt((fin as any).veteranRingerWageSurcharge || state.veteranRingerWageK || 0)})`
                  )}
                </div>
              )}
            </div>

            {((fin as any).dynastyWageInflationK || 0) > 0 && (
              <div className="flex justify-between text-xs mb-1.5 flex-wrap" data-testid="ledger-dynasty-wage-inflation">
                <span className="text-amber-800 font-medium">
                  Dynasty Wage Inflation (+{(fin as any).dynastyWageInflationPct || 0}%)
                </span>
                <span className="text-amber-800 tabular-nums font-semibold">
                  -{fmt((fin as any).dynastyWageInflationK)}
                </span>
                <div className="w-full text-[10px] text-[#6B7280] mt-0.5">
                  Tier 1 streak &amp; elite retention: +2.5% per title after 1st (cap +15%) plus +2%/OVR at 92–94+ while defending.
                </div>
              </div>
            )}
            
            {(fin as any).luxuryTax > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-rose-700 font-medium">{tr('FFP Wealth & Luxury Tax', 'FFP Reichensteuer')}</span>
                <span className="text-rose-700 tabular-nums font-semibold">-{fmt((fin as any).luxuryTax)}</span>
              </div>
            )}
            
            <div className="flex justify-between text-xs mb-1.5 flex-wrap">
              <span className="text-[#4B5563]">{tr('Stadium Upkeep', 'Stadion-Unterhalt')}</span>
              <span className="text-[#18191F] tabular-nums font-semibold">-{fmt(stadiumTotal)}</span>
              {fin.venueRentFee > 0 && <div className="w-full text-[10px] text-amber-700 mt-0.5">{tr('Includes Venue Lease Deficit Fee', 'Enthaelt Stadion-Ausweichmiete')}</div>}
            </div>

            {((fin as any).stadiumAgingUpkeepK || 0) > 0 && (
              <div className="flex justify-between text-xs mb-1.5 flex-wrap" data-testid="ledger-stadium-aging-upkeep">
                <span className="text-amber-800 font-medium">
                  Aging Stadium Maintenance ({Math.round((fin as any).stadiumCondition ?? 100)}%)
                </span>
                <span className="text-amber-800 tabular-nums font-semibold">
                  -{fmt((fin as any).stadiumAgingUpkeepK)}
                </span>
                <div className="w-full text-[10px] text-[#6B7280] mt-0.5">
                  Below 85% raises upkeep (up to +60%); below 70% trims attendance (up to -35%). Below 30%: sections physically close with tarps and visible seat decay. Refurbish in the Venue tab or expand to reset to 100%.
                </div>
              </div>
            )}

            {campusUpkeepSavingsK > 0 && (
              <div className="flex justify-between text-xs mb-1.5" data-testid="ledger-solar-savings">
                <span className="text-emerald-700 font-medium">Solar &amp; ESG Upkeep Savings</span>
                <span className="text-emerald-700 tabular-nums font-semibold">+{fmt(campusUpkeepSavingsK)} credit</span>
              </div>
            )}

            {fanCultureCostK > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">
                  {tr('Fan Culture Investment', 'Fankultur-Investment')} ({fanCultureProfile.label})
                </span>
                <span className="text-[#18191F] tabular-nums font-semibold">-{fmt(fanCultureCostK)}</span>
              </div>
            )}
            
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#4B5563]">{tr('Medical Staff', 'Medizin-Personal')}</span>
              <span className="text-[#18191F] tabular-nums font-semibold">-{fmt(medicalTotal)}</span>
            </div>
            
            <div className="flex justify-between text-xs mb-1.5 flex-wrap">
              <span className="text-[#4B5563]">{tr('Academy & Youth Scouting', 'Jugendakademie & Scouting')}</span>
              <span className="text-[#18191F] tabular-nums font-semibold">-{fmt(youthTotal)}</span>
              {(fin as any).scoutingDialExtraK > 0 && (
                <div className="w-full text-[10px] text-emerald-700 mt-0.5">
                  {tr(
                    `Includes +${(fin as any).scoutingDialPct}% Extra Youth Scouting (-${fmt((fin as any).scoutingDialExtraK)}/yr)`,
                    `Enthält +${(fin as any).scoutingDialPct}% Extra-Jugendscouting (-${fmt((fin as any).scoutingDialExtraK)}/Jahr)`
                  )}
                </div>
              )}
            </div>

            {cSuiteSalary > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">Executive C-Suite Salaries</span>
                <span className="text-[#18191F] tabular-nums font-semibold">-{fmt(cSuiteSalary)}</span>
              </div>
            )}

            {transferAmortizationK > 0 && (
              <div className="flex justify-between text-[11px] mb-1.5 text-[#6B7280]">
                <span>Transfer Fee Amortization (SCR Book Only)</span>
                <span className="tabular-nums font-medium">{fmt(transferAmortizationK)}/yr</span>
              </div>
            )}

            {severanceOp > 0 && (
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-rose-700 font-medium">{tr('Coach Severance Pay', 'Trainer-Abfindungen')}</span>
                <span className="text-rose-700 tabular-nums font-semibold">-{fmt(severanceOp)}</span>
              </div>
            )}

            {(fin as any).debtInterest > 0 && (
              <div className="flex justify-between text-xs mb-1.5 mt-2 pt-2 border-t border-[#E6E3DC]">
                <span className="text-rose-700 font-medium">
                  Overdraft Debt Interest ({debtInterestRatePct}% · {overdraftTierLabel})
                </span>
                <span className="text-rose-700 tabular-nums font-semibold">-{fmt((fin as any).debtInterest)}</span>
              </div>
            )}

            {bankLoanDebtService > 0 && (
              <div className="flex justify-between text-xs mb-1.5 mt-2 pt-2 border-t border-[#E6E3DC]">
                <span className="text-rose-700 font-medium flex items-center gap-1.5">
                  <i className="fa-solid fa-building-columns text-[10px]"></i>
                  <span>
                    {tr('Bank Debt Service', 'Bankkredit-Tilgung')}
                    {state.bankLoan && state.bankLoan.totalYears > 0 && (
                      <span className="text-[10px] text-[#6B7280] ml-1 font-normal">
                        ({Math.max(1, state.bankLoan.totalYears - state.bankLoan.yearsLeft + 1)}/{state.bankLoan.totalYears} {tr('yrs', 'J.')})
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-rose-700 tabular-nums font-semibold">-{fmt(bankLoanDebtService)}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs mb-1.5 mt-2 pt-2 border-t border-[#E6E3DC]" data-testid="ledger-corporate-tax">
              <span className="text-[#4B5563]">
                Corporate Income Tax{' '}
                <span className="text-[10px] text-[#6B7280]">
                  ({corporateTaxRatePct}%{preTaxProfit <= 0 ? ' · Loss/Breakeven' : corporateTaxRatePct === 0 ? ' · Lower-Tier Exempt' : ' on profit'})
                </span>
              </span>
              <span className={`tabular-nums font-semibold ${corporateTax > 0 ? 'text-rose-700' : 'text-[#6B7280]'}`}>
                {corporateTax > 0 ? `-${fmt(corporateTax)}` : fmt(0)}
              </span>
            </div>

            {state.isPublic && (
              <div className="flex items-center justify-between text-xs mb-1.5 text-amber-800 font-medium" data-testid="ledger-shareholder-dividend">
                <span>
                  {t('Public Shareholder Dividend', 'Aktionärsdividende')}{' '}
                  <span className="text-[10px] text-[#6B7280] font-normal">
                    ({publicFloatPct}% float · after-tax)
                  </span>
                </span>
                <span className="font-bold tabular-nums">
                  -{fmt(shareholderDividend)}
                </span>
              </div>
            )}

            <div className="flex justify-between text-xs pt-1.5 mt-2 border-t border-dashed border-[#E6E3DC] font-semibold">
              <span className="text-[#4B5563]">{tr('Total Operating Expenses', 'Gesamte Betriebsausgaben')}</span>
              <span className="text-rose-700 tabular-nums font-bold">-{fmt(wages)}</span>
            </div>

            <div className="border-t border-[#E6E3DC] mt-3 pt-2.5 flex items-center justify-between font-bold text-sm">
              <span className="text-[#18191F]">{tr('Annual Projected Margin', 'Prognostizierte Betriebsbilanz')}</span>
              <span className={`tabular-nums font-black ${operatingMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {operatingMargin >= 0 ? '+' : ''}{fmt(operatingMargin)}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-1 text-left font-medium">
              {tr('Applied to your club treasury on Decision Day.', 'Diese Bilanz wird am Decision Day mit dem Konto verrechnet.')}
            </p>
          </div>

          {/* Capital & Financing Statement (Balance-Sheet Flows — Separate from Operating Margin) */}
          <div className="bg-[#FAF9F6] rounded-2xl p-4 border border-[#E6E3DC] space-y-2" data-testid="ledger-capital-financing">
            <div className="flex items-center justify-between border-b border-[#E6E3DC] pb-1.5">
              <span className="text-[11px] font-extrabold text-[#18191F]">
                Capital &amp; Financing Statement
              </span>
              <span className="text-[10px] font-semibold text-[#6B7280]">
                {state.isPublic ? `Listed PLC · ${publicFloatPct}% Float` : 'Private Ownership'}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-[#4B5563]">
                IPO Equity Raised{state.ipoYear ? ` (${state.ipoYear})` : ''}
              </span>
              <span className="tabular-nums font-semibold text-emerald-700">
                {typeof state.ipoCapitalRaisedK === 'number' && Number.isFinite(state.ipoCapitalRaisedK) && state.ipoCapitalRaisedK > 0
                  ? `+${fmt(state.ipoCapitalRaisedK)}`
                  : state.isPublic
                  ? 'Legacy IPO (unlogged)'
                  : fmt(0)}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-[#4B5563]">
                Cumulative Share Buybacks
                {typeof state.sharesBoughtBack === 'number' && Number.isFinite(state.sharesBoughtBack) && state.sharesBoughtBack > 0
                  ? ` (${(state.sharesBoughtBack / 1_000_000).toFixed(1)}M sh.)`
                  : ''}
              </span>
              <span className={`tabular-nums font-semibold ${typeof state.buybackSpentTotalK === 'number' && Number.isFinite(state.buybackSpentTotalK) && state.buybackSpentTotalK > 0 ? 'text-rose-700' : 'text-[#6B7280]'}`}>
                {typeof state.buybackSpentTotalK === 'number' && Number.isFinite(state.buybackSpentTotalK) && state.buybackSpentTotalK > 0
                  ? `-${fmt(state.buybackSpentTotalK)}`
                  : fmt(0)}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-[#4B5563]">Campus &amp; Infrastructure CapEx</span>
              <span className={`tabular-nums font-semibold ${totalCampusCapExK > 0 ? 'text-rose-700' : 'text-[#6B7280]'}`}>
                {totalCampusCapExK > 0 ? `-${fmt(totalCampusCapExK)}` : fmt(0)}
              </span>
            </div>

            {capitalHistory.length > 0 && (
              <div className="pt-2 border-t border-[#E6E3DC] space-y-1">
                <div className="text-[10px] font-bold text-[#6B7280]">Recent Capital Events</div>
                {capitalHistory.slice(-4).reverse().map((ev, idx) => (
                  <div key={`${ev.type || 'event'}-${ev.year ?? 'na'}-${idx}`} className="flex justify-between text-[11px] gap-2">
                    <span className="text-[#4B5563] truncate">
                      {ev.year ?? '—'} · {ev.label || 'Capital Event'}
                    </span>
                    <span className={`tabular-nums font-semibold shrink-0 ${ev.amountK >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {ev.amountK >= 0 ? `+${fmt(ev.amountK)}` : `-${fmt(Math.abs(ev.amountK))}`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[10px] text-[#6B7280] leading-snug pt-1">
              Equity raises, buybacks, and campus CapEx update treasury cash immediately and are tracked separately from Operating Margin to avoid double-counting.
            </p>
          </div>

          {/* Credit & Debt Rules */}
          <div className="bg-[#F5F4F0] rounded-2xl p-4 border border-[#E6E3DC] space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-amber-800 font-extrabold text-xs flex items-center gap-1.5">
                <i className="fa-solid fa-scale-balanced text-xs"></i>
                <span>{tr('Credit & debt rules', 'Kredit & Schuldenregeln')}</span>
              </span>
              <span className="text-[#18191F] tabular-nums text-xs font-bold">
                {tr('Max limit:', 'Max Limit:')} -{fmt(creditLimit)}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2.5 border-t border-[#E6E3DC]">
              <span className="text-[#4B5563] text-xs">{tr(`Insolvency Counter (${maxDebtYears} Yr Max)`, `Insolvenz-Zaehler (Max ${maxDebtYears} J.)`)}</span>
              <span className={`font-semibold px-2.5 py-1 rounded-xl text-[10px] tabular-nums ${
                seasonsInDebt >= maxDebtYears - 1
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : seasonsInDebt >= 1
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}>
                {seasonsInDebt}/{maxDebtYears} {tr('Red Seasons', 'Schuldenjahre')}
              </span>
            </div>

            <div className="pt-2 border-t border-[#E6E3DC] text-[11px] text-[#4B5563] leading-relaxed space-y-1">
              <div>
                <strong className="text-[#18191F]">Tiered Overdraft APR:</strong> 10% mild (≤35% limit) · 16% heavy (35–70%) · 24% distressed (&gt;70%).
              </div>
              <div>
                <strong className="text-[#18191F]">Structured Debt:</strong> When treasury is negative but operating net is positive (and deficit stays ≤65% of credit ceiling), the insolvency timer pauses with 0 FFP point deductions.
              </div>
              <div>
                <strong className="text-[#18191F]">FFP Discipline:</strong> Debt beyond 65% of credit ceiling triggers automatic point deductions even with operating profit. Staying debt-free & profitable earns 4% reserve yield, +3 Morale & +1 Reputation.
              </div>
            </div>

            {(currentBudget < 0 || seasonsInDebt > 0) && (
              finHealth.isStructuredEligible ? (
                <div
                  data-testid="ledger-structured-debt-status"
                  className="pt-2 border-t border-[#E6E3DC] text-[11px] text-amber-900 leading-relaxed flex items-start gap-2"
                >
                  <i className="fa-solid fa-building-columns text-amber-700 text-xs mt-0.5 shrink-0"></i>
                  <span>
                    <strong>Structured Debt Active:</strong> Positive projected net (+{fmt(operatingMargin)}) pauses your insolvency timer with 0 FFP point deductions while your deficit stays under 65% of the credit ceiling ({debtInterestRatePct}% overdraft APR still applies).
                  </span>
                </div>
              ) : currentBudget >= 0 && seasonsInDebt > 0 ? (
                <div
                  data-testid="ledger-debt-recovery-status"
                  className="pt-2 border-t border-[#E6E3DC] text-[11px] text-emerald-800 leading-relaxed flex items-start gap-2"
                >
                  <i className="fa-solid fa-shield-halved text-emerald-600 text-xs mt-0.5 shrink-0"></i>
                  <span>
                    <strong>Debt Recovery On Track:</strong> Treasury is back in the black ({fmt(currentBudget)}). Finishing the season solvent resets your {seasonsInDebt}/{maxDebtYears} insolvency counter.
                  </span>
                </div>
              ) : (
                <div className="pt-2 border-t border-[#E6E3DC] text-[11px] text-rose-800 leading-relaxed flex items-start gap-2">
                  <i className="fa-solid fa-triangle-exclamation text-rose-600 text-xs mt-0.5 shrink-0"></i>
                  <span>
                    {finHealth.isExtremeLeverage
                      ? `Extreme Leverage (>65% ceiling): Automatic FFP point deductions & ${debtInterestRatePct}% distressed APR apply even with positive operating net.`
                      : `Finishing in debt with an operating loss triggers tier-scaled FFP point deductions & ${debtInterestRatePct}% overdraft interest. After ${maxDebtYears} red seasons: Emergency Fire Sale (-40% to -50% squad OVR) or administrative demotion!`}
                  </span>
                </div>
              )
            )}

            {state.bankLoan && Number.isFinite(state.bankLoan.yearsLeft) && state.bankLoan.yearsLeft > 0 && (
              <div className="pt-2.5 border-t border-[#E6E3DC] text-xs">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sky-700 text-xs font-bold flex items-center gap-1.5">
                    <i className="fa-solid fa-building-columns text-[10px]"></i>
                    {tr('Active bank facility', 'Aktiver Bankkredit')}
                  </span>
                  <span className="text-sky-800 text-[11px] font-bold tabular-nums">
                    {state.bankLoan.yearsLeft} / {Number.isFinite(state.bankLoan.totalYears) && state.bankLoan.totalYears > 0 ? state.bankLoan.totalYears : state.bankLoan.yearsLeft} {tr('yrs left', 'Jahre')}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[#4B5563] text-[11px]">
                  <span>{tr('Principal Repayment / Yr', 'Tilgung p.a.')}</span>
                  <span className="text-rose-700 font-semibold tabular-nums">
                    -{fmt(Number.isFinite(state.bankLoan.annualPayment) ? state.bankLoan.annualPayment : 0)}/yr
                  </span>
                </div>
                <div className="flex justify-between items-center text-[#4B5563] text-[11px] mt-0.5">
                  <span>{tr('Estimated Balance Due', 'Restverbindlichkeit')}</span>
                  <span className="text-[#18191F] font-semibold tabular-nums">
                    {Number.isFinite(state.bankLoan.principal) ? (
                      <>{fmt(state.bankLoan.principal)}</>
                    ) : (
                      fmt(0)
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="p-4 sm:p-5 border-t border-[#E6E3DC] bg-[#FAF9F6] shrink-0 relative z-10">
          <button 
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-full bg-[#18191F] hover:bg-[#2A2C35] text-white font-bold text-sm py-3 rounded-2xl transition active:scale-95 cursor-pointer"
          >
            {tr('Close', 'Schliessen')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
