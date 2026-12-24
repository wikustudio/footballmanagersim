import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../types';
import { buildActiveNotifications } from './liveSimVisualEngine';
import {
  MAX_VISIBLE_TOASTS,
  dismissAllNotificationsInMap,
  dismissNotificationInMap,
  enqueueToast,
  filterVisibleNotifications,
  getHighestNotificationTone,
  pruneStaleDismissals,
  removeToastById,
  resolveToastDurationMs,
  shouldAutoDismissOnSelect,
  shouldCelebrateToastWithConfetti,
  type ToastEntry,
} from './notificationCenter';

const makeState = (overrides: Partial<GameState> = {}): GameState =>
  ({
    year: 2027,
    budget: 25000,
    mediaPressure: 18,
    boardWarning: false,
    boardUltimatum: false,
    sponsorsPitchedThisSeason: 0,
    arenaEventBookedYear: 2027,
    namingRightsSignedYear: 2026,
    stadiumNamingRights: null,
    currentCoach: {
      id: 'c1',
      name: 'Thomas Brandt',
      ovrBoost: 3,
      cost: 2200,
      repReq: 50,
      country: 'NED',
      contractYearsLeft: 3,
      style: 'possession',
    },
    skillPoints: 0,
    managerSkills: [],
    youthPipeline: [],
    club: {
      id: 3802,
      name: 'AFC Ajax',
      tier: 1,
      country: 'NED',
      baseOvr: 81,
      color: 'd2122e',
      stadium: 55865,
      squadSize: 25,
    },
    ...overrides,
  }) as unknown as GameState;

test('dismissing a single notification hides it while keeping other active alerts visible', () => {
  const all = buildActiveNotifications(makeState(), { net: 4000, wages: 12000, estRevenue: 16000 });
  assert.ok(all.some((n) => n.id === 'naming_rights'));
  assert.ok(all.some((n) => n.id === 'sponsor_slots'));

  const naming = all.find((n) => n.id === 'naming_rights')!;
  const dismissedMap = dismissNotificationInMap({}, naming, all);
  const { visible, dismissedCount } = filterVisibleNotifications(all, dismissedMap);

  assert.equal(dismissedCount, 1);
  assert.ok(!visible.some((n) => n.id === 'naming_rights'));
  assert.ok(visible.some((n) => n.id === 'sponsor_slots'));
});

test('Clear all dismisses every currently active alert and yields an empty bell badge', () => {
  const all = buildActiveNotifications(makeState(), { net: 4000, wages: 12000, estRevenue: 16000 });
  assert.ok(all.length >= 2);

  const dismissedMap = dismissAllNotificationsInMap({}, all);
  const { visible, dismissedCount } = filterVisibleNotifications(all, dismissedMap);

  assert.equal(visible.length, 0);
  assert.equal(dismissedCount, all.length);
  assert.equal(getHighestNotificationTone(visible), null);
});

test('dismissed alerts automatically re-trigger when a new season starts or severity escalates', () => {
  // Dismiss board warning in 2027
  const warnState = makeState({ boardWarning: true, boardUltimatum: false });
  const warnAlerts = buildActiveNotifications(warnState, { net: 4000, wages: 12000, estRevenue: 16000 });
  const boardWarn = warnAlerts.find((n) => n.id === 'board_confidence_critical')!;
  const dismissedMap = dismissNotificationInMap({}, boardWarn, warnAlerts);

  assert.equal(
    filterVisibleNotifications(warnAlerts, dismissedMap).visible.some((n) => n.id === 'board_confidence_critical'),
    false,
    'Dismissed warning should remain hidden while unchanged'
  );

  // Escalate from Board Warning -> Board Ultimatum in the same season -> must reappear!
  const ultimatumAlerts = buildActiveNotifications(
    makeState({ boardWarning: true, boardUltimatum: true }),
    { net: 4000, wages: 12000, estRevenue: 16000 }
  );
  assert.equal(
    filterVisibleNotifications(ultimatumAlerts, dismissedMap).visible.some(
      (n) => n.id === 'board_confidence_critical' && n.tone === 'rose'
    ),
    true,
    'Escalation to Board Ultimatum must re-surface even if warning was dismissed'
  );

  // Advance to next season -> dismissed naming_rights re-triggers for the new season
  const naming2027 = warnAlerts.find((n) => n.id === 'naming_rights')!;
  const map2027 = dismissNotificationInMap({}, naming2027, warnAlerts);
  const alerts2028 = buildActiveNotifications(
    makeState({ year: 2028 }),
    { net: 4000, wages: 12000, estRevenue: 16000 }
  );
  assert.equal(
    filterVisibleNotifications(alerts2028, map2027).visible.some((n) => n.id === 'naming_rights'),
    true,
    'New season should cleanly re-surface seasonal opportunities'
  );
});

test('media_heat automatically vanishes once the season press briefing is resolved', () => {
  const unresolved = buildActiveNotifications(
    makeState({ mediaPressure: 68, pressureMomentResolvedYear: 2026 }),
    { net: 4000, wages: 12000, estRevenue: 16000 }
  );
  assert.ok(unresolved.some((n) => n.id === 'media_heat'));

  const resolved = buildActiveNotifications(
    makeState({ mediaPressure: 68, pressureMomentResolvedYear: 2027 }),
    { net: 4000, wages: 12000, estRevenue: 16000 }
  );
  assert.ok(!resolved.some((n) => n.id === 'media_heat'), 'media_heat should vanish once press briefing is resolved this year');
});

test('auto-dismiss-on-click policy distinguishes advisory/opportunity alerts from blocking decisions', () => {
  const all = buildActiveNotifications(
    makeState({
      pendingSeasonFinishData: { year: 2027 } as any,
      activeTransferSaga: { id: 's1', playerName: 'Lucas' } as any,
      currentCoach: undefined,
      sponsorsPitchedThisSeason: 1,
      stadiumNamingRights: null,
    }),
    { net: 4000, wages: 12000, estRevenue: 16000 },
    { hasPendingEvent: true }
  );

  const byId = new Map(all.map((n) => [n.id, n]));
  assert.equal(shouldAutoDismissOnSelect(byId.get('season_wrapup_pending')!), false);
  assert.equal(shouldAutoDismissOnSelect(byId.get('pending_event')!), false);
  assert.equal(shouldAutoDismissOnSelect(byId.get('active_transfer_saga')!), false);
  assert.equal(shouldAutoDismissOnSelect(byId.get('coach_vacant')!), false);
  assert.equal(shouldAutoDismissOnSelect(byId.get('naming_rights')!), true);
  assert.equal(shouldAutoDismissOnSelect(byId.get('sponsor_slots')!), true);
});

test('pruneStaleDismissals removes resolved entries and toast duration scales by severity', () => {
  const all = buildActiveNotifications(makeState(), { net: 4000, wages: 12000, estRevenue: 16000 });
  const pruned = pruneStaleDismissals(
    {
      stale_from_2025: 'y2025:old',
      naming_rights: all.find((n) => n.id === 'naming_rights')!.signature!,
    },
    all
  );
  assert.deepEqual(Object.keys(pruned), ['naming_rights']);

  assert.equal(resolveToastDurationMs('Sponsor pitch signed!', 'success'), 3200);
  assert.equal(resolveToastDurationMs('Insufficient funds', 'error'), 4000);
  assert.equal(resolveToastDurationMs('League Champions! Trophy won!', 'success'), 4600);
});

test('shouldCelebrateToastWithConfetti fires only for genuine major celebrations', () => {
  assert.equal(shouldCelebrateToastWithConfetti('Coach hired successfully', 'success'), false);
  assert.equal(shouldCelebrateToastWithConfetti('Facility upgraded (+2 OVR)', 'success'), false);
  assert.equal(shouldCelebrateToastWithConfetti('Sponsor deal signed', 'success'), false);
  assert.equal(shouldCelebrateToastWithConfetti('Cup draw complete', 'success'), false);
  assert.equal(shouldCelebrateToastWithConfetti('Eliminated from World Cup', 'success'), false);
  assert.equal(shouldCelebrateToastWithConfetti('League Champions!', 'error'), false);

  assert.equal(shouldCelebrateToastWithConfetti('League Champions! Trophy secured!', 'success'), true);
  assert.equal(shouldCelebrateToastWithConfetti('Runner-up! Promoted to Division 1', 'success'), true);
  assert.equal(shouldCelebrateToastWithConfetti('DFB-Pokal winners!', 'success'), true);
  assert.equal(shouldCelebrateToastWithConfetti('Club record 94 points!', 'success'), true);
  assert.equal(shouldCelebrateToastWithConfetti('Career milestone: 500 wins', 'success'), true);
  assert.equal(shouldCelebrateToastWithConfetti('World Cup Glory!', 'success'), true);
});

test('enqueueToast caps stack at 3, deduplicates rapid repeats, and returns evicted IDs', () => {
  let stack: ToastEntry[] = [];

  const r1 = enqueueToast(stack, { id: 't1', message: 'Transfer done', type: 'success' });
  stack = r1.toasts;
  assert.deepEqual(r1.evictedIds, []);
  assert.equal(stack.length, 1);

  const r2 = enqueueToast(stack, { id: 't2', message: 'Youth promoted', type: 'info' });
  stack = r2.toasts;
  const r3 = enqueueToast(stack, { id: 't3', message: 'Low morale warning', type: 'warning' });
  stack = r3.toasts;
  assert.equal(stack.length, 3);

  // Adding a 4th distinct toast evicts oldest (t1)
  const r4 = enqueueToast(stack, { id: 't4', message: 'Stadium expanded', type: 'success' });
  stack = r4.toasts;
  assert.equal(stack.length, MAX_VISIBLE_TOASTS);
  assert.deepEqual(r4.evictedIds, ['t1']);
  assert.deepEqual(
    stack.map((t) => t.id),
    ['t2', 't3', 't4']
  );

  // Repeating an identical message+type refreshes in place and evicts its prior ID
  const r5 = enqueueToast(stack, { id: 't5', message: '  youth promoted ', type: 'info' });
  stack = r5.toasts;
  assert.equal(stack.length, 3);
  assert.deepEqual(r5.evictedIds, ['t2']);
  assert.deepEqual(
    stack.map((t) => t.id),
    ['t3', 't4', 't5']
  );

  // Dismissing one toast leaves the remaining stack intact
  stack = removeToastById(stack, 't4');
  assert.deepEqual(
    stack.map((t) => t.id),
    ['t3', 't5']
  );
});

