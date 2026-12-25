import type { DashboardNotification } from './liveSimVisualEngine';
import { shouldAutoDismissOnSelect } from './notificationCenter';
import type { GameState, GameEvent } from '../types';

export type WorkspaceTabKey = 'overview' | 'squad' | 'commercial' | 'infrastructure' | 'board';

export interface NotificationDispatchDeps {
  gameState: GameState | null;
  latestGameState: GameState | null;
  seasonFinishData: any;
  onDismissNotification: (n: DashboardNotification) => void;
  onShowGameView: () => void;
  onSelectTab: (tab: any) => void;
  onResetSeasonFinishClosingFlag: () => void;
  onClearActiveModal: () => void;
  onSetSeasonFinishData: (data: any) => void;
  onSetInternationalTournament: (t: NonNullable<GameState['pendingInternationalTournament']>) => void;
  onSetActiveTransferSaga: (saga: any) => void;
  onOpenTransferModal: () => void;
  onOpenPressureModal: () => void;
  onOpenLedgerModal: () => void;
  onOpenNamingRightsModal: () => void;
  onOpenYouthModal: () => void;
  onOpenCoachMarketModal: (tab: 'market' | 'staff') => void;
  onOpenSquadRegistrationModal: () => void;
  onOpenBankLoanModal: () => void;
  onOpenImpactModal: () => void;
  onOpenSupercupModal: () => void;
  onOpenSkillsModal: () => void;
  onQueueForcedEvent: (event: GameEvent) => void;
  onScrollToSelector?: (selector: string) => void;
  onScrollToTop?: () => void;
}

/**
 * Pure dispatcher that routes a clicked Header notification to the matching tab,
 * modal, or anchored dashboard section without embedding an 80-line switch in App.tsx.
 */
export function dispatchNotificationAction(
  n: DashboardNotification,
  deps: NotificationDispatchDeps
): void {
  if (shouldAutoDismissOnSelect(n)) {
    deps.onDismissNotification(n);
  }
  deps.onShowGameView();
  if (n.actionTab) {
    deps.onSelectTab(n.actionTab);
  }

  const state = deps.gameState;
  const latest = deps.latestGameState;

  switch (n.actionId) {
    case 'season_wrapup': {
      const pendingWrapup =
        deps.seasonFinishData ||
        latest?.pendingSeasonFinishData ||
        state?.pendingSeasonFinishData;
      if (pendingWrapup && !state?.isCareerOver) {
        deps.onResetSeasonFinishClosingFlag();
        deps.onClearActiveModal();
        deps.onSetSeasonFinishData(pendingWrapup);
      }
      return;
    }
    case 'intl_tournament':
      if (state?.pendingInternationalTournament) {
        deps.onSetInternationalTournament(state.pendingInternationalTournament);
      }
      return;
    case 'transfer_saga':
      if (state?.activeTransferSaga) {
        deps.onSetActiveTransferSaga(state.activeTransferSaga);
      } else {
        deps.onOpenTransferModal();
      }
      return;
    case 'media_heat':
      deps.onOpenPressureModal();
      return;
    case 'ledger':
      deps.onOpenLedgerModal();
      return;
    case 'naming_rights':
      deps.onOpenNamingRightsModal();
      return;
    case 'youth_academy':
      deps.onOpenYouthModal();
      return;
    case 'coach_market':
      deps.onOpenCoachMarketModal('market');
      return;
    case 'coach_renew':
      deps.onOpenCoachMarketModal('staff');
      return;
    case 'squad_roster':
      deps.onOpenSquadRegistrationModal();
      return;
    case 'bank_loan':
      deps.onOpenBankLoanModal();
      return;
    case 'board_impact':
      deps.onOpenImpactModal();
      return;
    case 'supercup':
      deps.onOpenSupercupModal();
      return;
    case 'manager_skills':
      deps.onOpenSkillsModal();
      return;
    case 'arena_events':
      deps.onSelectTab('infrastructure');
      deps.onScrollToSelector?.('[data-testid="infra-arena-events-section"]');
      return;
    case 'commercial_sponsors':
      deps.onSelectTab('commercial');
      deps.onScrollToSelector?.('[data-testid="sponsor-quota-badge"]');
      return;
    case 'commercial_desk':
      deps.onSelectTab('commercial');
      deps.onScrollToTop?.();
      return;
    case 'pending_event': {
      const forced = latest?.pendingForcedEvent || state?.pendingForcedEvent;
      if (forced) {
        deps.onQueueForcedEvent(forced);
      }
      return;
    }
    default:
      return;
  }
}
