import React from 'react';
import { AnimatePresence } from 'motion/react';
import type { Club, GameState, Language } from '../types';
import {
  calculateExpectedAttendance,
  getCreditLimit as getCreditLimitConst,
  getClubMaxBankLoan,
} from '../data/gameConstants';
import { evaluateClubFinancialHealth } from '../engine/financialHealthEngine';
import { getOfficialModClubSponsor } from '../engine/clubKitEngine';
import type { NamingRightsOffer } from '../engine/liveSimVisualEngine';
import type { ClubCustomizationTab } from './ClubCustomizationModal';
import { ManagerProfileModal } from './ManagerProfileModal';
import { lazyNamedWithRetry, ChunkErrorBoundary } from '../utils/lazyWithRetry';

const ClubCustomizationModal = lazyNamedWithRetry(
  () => import('./ClubCustomizationModal'),
  'ClubCustomizationModal',
);
const ClubProfileModal = lazyNamedWithRetry(
  () => import('./ClubProfileModal'),
  'ClubProfileModal',
);
import { MoraleModal } from './MoraleModal';
import { ShieldsModal } from './ShieldsModal';
import { StadiumNamingModal } from './StadiumNamingModal';
import { AttendanceAnalyticsModal } from './AttendanceAnalyticsModal';
import { SupercupModal } from './SupercupModal';
import { BankLoanModal } from './BankLoanModal';

export interface AppStatusModalsProps {
  gameState: GameState;
  lang: Language;
  clubsDb: Club[];
  isModActive: boolean;
  financials: any;
  supercupEligibility: any;
  recentSponsorName?: string | null;
  showCustomizationModal: boolean;
  customizationModalTab: ClubCustomizationTab;
  onSaveCustomization: (...args: any[]) => any;
  onCloseCustomization: () => void;
  showProfileModal: boolean;
  onCloseProfile: () => void;
  showClubProfileModal: boolean;
  onCloseClubProfile: () => void;
  onOpenWorldCupHistory: () => void;
  onSelectIdentity: (identity: NonNullable<GameState['clubIdentity']>) => void;
  showMoraleModal: boolean;
  onCloseMorale: () => void;
  showShieldsModal: boolean;
  onCloseShields: () => void;
  showNamingRightsModal: boolean;
  onCloseNamingRights: () => void;
  onSignNamingRights: (offer: NamingRightsOffer) => void;
  onTerminateNamingRights?: () => void;
  showAttendanceModal: boolean;
  onCloseAttendance: () => void;
  showSupercupModal: boolean;
  onCloseSupercup: () => void;
  onCompleteSupercup: (...args: any[]) => any;
  showBankLoanModal: boolean;
  onCloseBankLoan: () => void;
  onPayoffBankLoan: () => void;
  onTakeBankLoan: (principal: number, years: number) => void;
}

/**
 * Grouped club/manager status, naming, analytics, supercup, and banking modals
 * extracted from App.tsx to slim the root monolith without altering state ownership.
 */
export const AppStatusModals: React.FC<AppStatusModalsProps> = ({
  gameState,
  lang,
  clubsDb,
  isModActive,
  financials,
  supercupEligibility,
  recentSponsorName,
  showCustomizationModal,
  customizationModalTab,
  onSaveCustomization,
  onCloseCustomization,
  showProfileModal,
  onCloseProfile,
  showClubProfileModal,
  onCloseClubProfile,
  onOpenWorldCupHistory,
  onSelectIdentity,
  showMoraleModal,
  onCloseMorale,
  showShieldsModal,
  onCloseShields,
  showNamingRightsModal,
  onCloseNamingRights,
  onSignNamingRights,
  onTerminateNamingRights,
  showAttendanceModal,
  onCloseAttendance,
  showSupercupModal,
  onCloseSupercup,
  onCompleteSupercup,
  showBankLoanModal,
  onCloseBankLoan,
  onPayoffBankLoan,
  onTakeBankLoan,
}) => {
  return (
    <>
      <ChunkErrorBoundary label="ClubCustomizationModal">
        <React.Suspense fallback={null}>
          <AnimatePresence>
            {showCustomizationModal && (
              <ClubCustomizationModal
                key={`ClubCustomizationModal-${gameState?.year || 'custom'}-${customizationModalTab}`}
                state={gameState}
                lang={lang}
                isModActive={isModActive}
                initialTab={customizationModalTab}
                sponsorName={
                  recentSponsorName ||
                  getOfficialModClubSponsor(gameState.club, isModActive) ||
                  gameState.stadiumNamingRights?.partnerName
                }
                onSave={onSaveCustomization}
                onClose={onCloseCustomization}
              />
            )}
          </AnimatePresence>
        </React.Suspense>
      </ChunkErrorBoundary>

      <AnimatePresence>
        {showProfileModal && (
          <ManagerProfileModal
            key={`ManagerProfileModal-${gameState?.year || 'profile'}`}
            state={gameState}
            lang={lang}
            isModActive={isModActive}
            onClose={onCloseProfile}
          />
        )}
      </AnimatePresence>

      <ChunkErrorBoundary label="ClubProfileModal">
        <React.Suspense fallback={null}>
          <AnimatePresence>
            {showClubProfileModal && (
              <ClubProfileModal
                key={`ClubProfileModal-${gameState?.year || 'club'}`}
                state={gameState}
                lang={lang}
                clubsDb={clubsDb}
                isModActive={isModActive}
                onClose={onCloseClubProfile}
                onOpenWorldCupHistory={onOpenWorldCupHistory}
                onSelectIdentity={onSelectIdentity}
              />
            )}
          </AnimatePresence>
        </React.Suspense>
      </ChunkErrorBoundary>

      <AnimatePresence>
        {showMoraleModal && (
          <MoraleModal
            key={`MoraleModal-${gameState?.year || 'morale'}`}
            state={gameState}
            lang={lang}
            onClose={onCloseMorale}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showShieldsModal && (
          <ShieldsModal
            key={`ShieldsModal-${gameState?.year || 'shields'}`}
            state={gameState}
            lang={lang}
            onClose={onCloseShields}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNamingRightsModal && (
          <StadiumNamingModal
            isOpen={showNamingRightsModal}
            onClose={onCloseNamingRights}
            club={gameState.club}
            reputation={gameState.reputation ?? 50}
            currentYear={gameState.year}
            namingRightsSignedYear={gameState.namingRightsSignedYear}
            currentDeal={gameState.stadiumNamingRights}
            onSignDeal={onSignNamingRights}
            onTerminateDeal={onTerminateNamingRights}
            isModActive={isModActive}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAttendanceModal && (
          <AttendanceAnalyticsModal
            isOpen={showAttendanceModal}
            onClose={onCloseAttendance}
            club={gameState.club}
            history={gameState.history || []}
            currentAvgAtt={
              'expectedAtt' in financials && financials.expectedAtt != null
                ? financials.expectedAtt
                : calculateExpectedAttendance({
                    club: gameState.club,
                    tier: gameState.club.tier,
                    year: gameState.year,
                    ownership: gameState.ownership,
                    stadiumPolicy: gameState.stadiumPolicy,
                    activeRareStadiumEvent: gameState.activeRareStadiumEvent,
                  })
            }
            annualMatchdayIncomeK={
              'matchdayIncomeK' in financials && financials.matchdayIncomeK != null
                ? financials.matchdayIncomeK
                : Math.round((financials.estRevenue || 1000) * 0.35)
            }
            policy={gameState.stadiumPolicy || 'balanced'}
            stadiumNamingDisplay={gameState.stadiumNamingRights?.stadiumDisplayName}
            isModActive={isModActive}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSupercupModal && supercupEligibility && (
          <SupercupModal
            isOpen={showSupercupModal}
            gameState={gameState}
            eligibility={supercupEligibility}
            isModActive={isModActive}
            onComplete={onCompleteSupercup}
            onClose={onCloseSupercup}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showBankLoanModal && (() => {
          const modalCreditLimit = getCreditLimitConst(gameState.club.tier, gameState.club.country || 'GER');
          const modalHealth = evaluateClubFinancialHealth({
            budget: gameState.budget,
            creditLimit: modalCreditLimit,
            estRevenue: financials.estRevenue,
            net: financials.net,
            bankLoanPrincipal: gameState.bankLoan?.principal || 0,
            seasonsInDebt: gameState.seasonsInDebt || 0,
            reputation: gameState.reputation,
            isPublic: gameState.isPublic,
          });
          return (
            <BankLoanModal
              isOpen={showBankLoanModal}
              onClose={onCloseBankLoan}
              maxLoanAmount={getClubMaxBankLoan(gameState.club, gameState.budget, gameState.reputation)}
              hasActiveLoan={Boolean(gameState.bankLoan && gameState.bankLoan.yearsLeft > 0)}
              activeLoan={gameState.bankLoan}
              onPayoffLoan={() => {
                onPayoffBankLoan();
                onCloseBankLoan();
              }}
              creditRating={modalHealth.rating}
              creditLabel={modalHealth.label}
              loanInterestMultiplier={modalHealth.loanInterestMultiplier}
              loanSpreadLabel={modalHealth.loanSpreadLabel}
              onConfirmLoan={(principal, years) => {
                onTakeBankLoan(principal, years);
                onCloseBankLoan();
              }}
              currentBudget={gameState.budget}
              clubName={gameState.club.name}
              country={gameState.club.country}
              lang={lang}
            />
          );
        })()}
      </AnimatePresence>
    </>
  );
};
