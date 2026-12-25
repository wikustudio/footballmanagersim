import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchNotificationAction } from './notificationDispatch';
import { getFanStrategySeasonOutlook } from './fanCultureEngine';
import type { DashboardNotification } from './liveSimVisualEngine';

const makeNote = (overrides: Partial<DashboardNotification>): DashboardNotification => ({
  id: 'n1',
  category: 'decision',
  tone: 'sky',
  title: 'Test',
  detail: 'Detail',
  actionId: 'board_impact',
  ...overrides,
});

describe('dispatchNotificationAction', () => {
  it('routes commercial_sponsors to commercial tab and scrolls to sponsor quota badge', () => {
    const calls: string[] = [];
    dispatchNotificationAction(makeNote({ actionId: 'commercial_sponsors' }), {
      gameState: null,
      latestGameState: null,
      seasonFinishData: null,
      onDismissNotification: () => calls.push('dismiss'),
      onShowGameView: () => calls.push('showGame'),
      onSelectTab: (tab) => calls.push(`tab:${tab}`),
      onResetSeasonFinishClosingFlag: () => {},
      onClearActiveModal: () => {},
      onSetSeasonFinishData: () => {},
      onSetInternationalTournament: () => {},
      onSetActiveTransferSaga: () => {},
      onOpenTransferModal: () => {},
      onOpenPressureModal: () => {},
      onOpenLedgerModal: () => {},
      onOpenNamingRightsModal: () => {},
      onOpenYouthModal: () => {},
      onOpenCoachMarketModal: () => {},
      onOpenSquadRegistrationModal: () => {},
      onOpenBankLoanModal: () => {},
      onOpenImpactModal: () => {},
      onOpenSupercupModal: () => {},
      onOpenSkillsModal: () => {},
      onQueueForcedEvent: () => {},
      onScrollToSelector: (sel) => calls.push(`scroll:${sel}`),
    });

    assert.deepEqual(calls, [
      'dismiss',
      'showGame',
      'tab:commercial',
      'scroll:[data-testid="sponsor-quota-badge"]',
    ]);
  });

  it('opens transfer modal fallback when no active transfer saga exists', () => {
    let openedTransfer = false;
    dispatchNotificationAction(makeNote({ actionId: 'transfer_saga' }), {
      gameState: { activeTransferSaga: null } as any,
      latestGameState: null,
      seasonFinishData: null,
      onDismissNotification: () => {},
      onShowGameView: () => {},
      onSelectTab: () => {},
      onResetSeasonFinishClosingFlag: () => {},
      onClearActiveModal: () => {},
      onSetSeasonFinishData: () => {},
      onSetInternationalTournament: () => {},
      onSetActiveTransferSaga: () => {},
      onOpenTransferModal: () => { openedTransfer = true; },
      onOpenPressureModal: () => {},
      onOpenLedgerModal: () => {},
      onOpenNamingRightsModal: () => {},
      onOpenYouthModal: () => {},
      onOpenCoachMarketModal: () => {},
      onOpenSquadRegistrationModal: () => {},
      onOpenBankLoanModal: () => {},
      onOpenImpactModal: () => {},
      onOpenSupercupModal: () => {},
      onOpenSkillsModal: () => {},
      onQueueForcedEvent: () => {},
    });

    assert.equal(openedTransfer, true);
  });

  it('routes coach_renew to staff tab inside coach market modal', () => {
    let tabArg = '';
    dispatchNotificationAction(makeNote({ actionId: 'coach_renew' }), {
      gameState: null,
      latestGameState: null,
      seasonFinishData: null,
      onDismissNotification: () => {},
      onShowGameView: () => {},
      onSelectTab: () => {},
      onResetSeasonFinishClosingFlag: () => {},
      onClearActiveModal: () => {},
      onSetSeasonFinishData: () => {},
      onSetInternationalTournament: () => {},
      onSetActiveTransferSaga: () => {},
      onOpenTransferModal: () => {},
      onOpenPressureModal: () => {},
      onOpenLedgerModal: () => {},
      onOpenNamingRightsModal: () => {},
      onOpenYouthModal: () => {},
      onOpenCoachMarketModal: (t) => { tabArg = t; },
      onOpenSquadRegistrationModal: () => {},
      onOpenBankLoanModal: () => {},
      onOpenImpactModal: () => {},
      onOpenSupercupModal: () => {},
      onOpenSkillsModal: () => {},
      onQueueForcedEvent: () => {},
    });

    assert.equal(tabArg, 'staff');
  });
});

describe('getFanStrategySeasonOutlook', () => {
  it('flags elevated pyro fine risk for GER Ultras First with derby', () => {
    const out = getFanStrategySeasonOutlook({
      stadiumPolicy: 'ultras',
      country: 'GER',
      hasRivalDerby: true,
    });
    assert.equal(out.riskLevel, 'elevated');
    assert.match(out.riskLabel, /58%/);
    assert.match(out.attendanceCue, /\+1 OVR/);
  });

  it('never reports pyro fines for strict-ban nations like ENG', () => {
    const out = getFanStrategySeasonOutlook({
      stadiumPolicy: 'ultras',
      country: 'ENG',
      hasRivalDerby: true,
    });
    assert.equal(out.riskLevel, 'moderate');
    assert.doesNotMatch(out.riskLabel, /pyro/i);
    assert.match(out.riskLabel, /42%/);
  });

  it('links commercial hospitality to gate yield and boycott risk', () => {
    const out = getFanStrategySeasonOutlook({
      stadiumPolicy: 'commercial',
      country: 'ESP',
      hasRivalDerby: false,
    });
    assert.equal(out.riskLevel, 'elevated');
    assert.match(out.attendanceCue, /\+18%/);
    assert.match(out.riskLabel, /boycott/i);
  });

  it('links grassroots family strategy to fan growth and low protest risk', () => {
    const out = getFanStrategySeasonOutlook({
      stadiumPolicy: 'family',
      country: 'GER',
      hasRivalDerby: true,
    });
    assert.equal(out.riskLevel, 'low');
    assert.match(out.attendanceCue, /\+25%/);
    assert.match(out.riskLabel, /Low protest/i);
  });
});
