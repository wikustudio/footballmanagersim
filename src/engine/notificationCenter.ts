import type { DashboardNotification } from './liveSimVisualEngine';

/**
 * Resolves the stable fingerprint for a notification so manual or click-based dismissal
 * stays active while the underlying condition is unchanged, yet automatically re-surfaces
 * if a new season starts or the situation materially changes/escalates.
 */
export function getNotificationSignature(notification: DashboardNotification): string {
  return notification.signature || `${notification.id}:${notification.tone}:${notification.title}`;
}

/**
 * Filters raw active notifications against the persisted dismissal map (`id -> signature`).
 * Returns both the currently visible alerts and how many active alerts are currently dismissed
 * (so the player can optionally restore them inside the bell dropdown).
 */
export function filterVisibleNotifications(
  allNotifications: DashboardNotification[],
  dismissedMap?: Record<string, string> | null
): {
  visible: DashboardNotification[];
  dismissedCount: number;
} {
  if (!dismissedMap || Object.keys(dismissedMap).length === 0) {
    return { visible: allNotifications, dismissedCount: 0 };
  }

  const visible: DashboardNotification[] = [];
  let dismissedCount = 0;

  for (const item of allNotifications) {
    const savedSignature = dismissedMap[item.id];
    const currentSignature = getNotificationSignature(item);
    if (savedSignature && savedSignature === currentSignature) {
      dismissedCount += 1;
    } else {
      visible.push(item);
    }
  }

  return { visible, dismissedCount };
}

/**
 * Records a single notification as dismissed under its current signature, pruning
 * any stale entries for alerts that are no longer active.
 */
export function dismissNotificationInMap(
  dismissedMap: Record<string, string> | undefined | null,
  notification: DashboardNotification,
  activeNotifications?: DashboardNotification[]
): Record<string, string> {
  const next = activeNotifications
    ? pruneStaleDismissals(dismissedMap, activeNotifications)
    : { ...(dismissedMap || {}) };
  next[notification.id] = getNotificationSignature(notification);
  return next;
}

/**
 * Dismisses all currently active notifications in one action ("Clear all").
 */
export function dismissAllNotificationsInMap(
  dismissedMap: Record<string, string> | undefined | null,
  activeNotifications: DashboardNotification[]
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const item of activeNotifications) {
    next[item.id] = getNotificationSignature(item);
  }
  // Keep nothing stale from previous seasons
  if (activeNotifications.length === 0 && dismissedMap) {
    return {};
  }
  return next;
}

/**
 * Removes dismissed keys whose underlying alerts have disappeared or changed signature,
 * keeping career save state compact across 35-season dynasties.
 */
export function pruneStaleDismissals(
  dismissedMap: Record<string, string> | undefined | null,
  activeNotifications: DashboardNotification[]
): Record<string, string> {
  if (!dismissedMap) return {};
  const activeSignatures = new Map<string, string>();
  for (const item of activeNotifications) {
    activeSignatures.set(item.id, getNotificationSignature(item));
  }
  const pruned: Record<string, string> = {};
  for (const [id, sig] of Object.entries(dismissedMap)) {
    if (activeSignatures.get(id) === sig) {
      pruned[id] = sig;
    }
  }
  return pruned;
}

/**
 * Determines whether clicking a notification should immediately vanish it from the bell.
 * Advisory, commercial, and informational alerts auto-vanish on click so they stop nagging
 * once reviewed; hard game-blocking decisions remain until completed (unless dismissed via x).
 */
export function shouldAutoDismissOnSelect(notification: DashboardNotification): boolean {
  return notification.dismissOnClick !== false;
}

/**
 * Computes the highest urgency tone present in the visible notification list so the
 * header bell badge communicates severity at a glance.
 */
export function getHighestNotificationTone(
  visible: DashboardNotification[]
): DashboardNotification['tone'] | null {
  if (visible.length === 0) return null;
  if (visible.some((n) => n.tone === 'rose')) return 'rose';
  if (visible.some((n) => n.tone === 'amber')) return 'amber';
  if (visible.some((n) => n.tone === 'emerald')) return 'emerald';
  return 'sky';
}

/**
 * Maximum number of stacked transient toasts rendered simultaneously.
 */
export const MAX_VISIBLE_TOASTS = 3;

export interface ToastEntry {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

/**
 * Gates celebratory confetti strictly to genuine major career achievements
 * (titles, trophies, promotions, world cups, and milestones) rather than routine
 * club-management success confirmations.
 */
export function shouldCelebrateToastWithConfetti(
  message: string,
  type: 'info' | 'success' | 'warning' | 'error'
): boolean {
  if (type !== 'success') return false;
  const lower = message.toLowerCase();
  if (/\b(eliminated|knocked out|failed|missed|lost|defeat|relegated)\b/.test(lower)) {
    return false;
  }
  return (
    lower.includes('champion') ||
    lower.includes('meister') ||
    lower.includes('league title') ||
    lower.includes('trophy') ||
    lower.includes('pokal') ||
    lower.includes('cup winners') ||
    lower.includes('cup winner') ||
    lower.includes('world cup') ||
    lower.includes('won the cup') ||
    lower.includes('runner-up') ||
    lower.includes('vizemeister') ||
    lower.includes('promoted') ||
    lower.includes('aufstieg') ||
    lower.includes('milestone') ||
    /\b(club record|new record|all-time record|record finish|record points|record wins)\b/.test(lower)
  );
}

/**
 * Enqueues a toast into a bounded stack (newest appended last so active reading order
 * flows naturally). Identical rapid messages (same type + normalized text) refresh in place
 * instead of duplicating, returning any dropped toast IDs so timers can be cleaned up.
 */
export function enqueueToast<T extends ToastEntry>(
  existing: T[],
  next: T,
  maxCount: number = MAX_VISIBLE_TOASTS
): { toasts: T[]; evictedIds: string[] } {
  const limit = Math.max(1, maxCount);
  const norm = (s: string) => s.trim().toLowerCase();
  const nextNorm = norm(next.message);

  const evictedIds: string[] = [];
  const filtered: T[] = [];
  for (const item of existing) {
    if (item.type === next.type && norm(item.message) === nextNorm) {
      evictedIds.push(item.id);
    } else {
      filtered.push(item);
    }
  }

  const combined = [...filtered, next];
  while (combined.length > limit) {
    const oldest = combined.shift();
    if (oldest) evictedIds.push(oldest.id);
  }

  return { toasts: combined, evictedIds };
}

/**
 * Removes a single toast by ID without disturbing the rest of the stack.
 */
export function removeToastById<T extends ToastEntry>(existing: T[], id: string): T[] {
  return existing.filter((t) => t.id !== id);
}

/**
 * Resolves auto-dismiss duration (ms) for transient toast alerts so they vanish reliably
 * while giving major milestones and error warnings enough time to read.
 */
export function resolveToastDurationMs(
  message: string,
  type: 'info' | 'success' | 'warning' | 'error'
): number {
  if (shouldCelebrateToastWithConfetti(message, type)) return 4600;
  if (type === 'error' || type === 'warning') return 4000;
  return 3200;
}

