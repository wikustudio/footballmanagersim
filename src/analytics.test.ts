import test from 'node:test';
import assert from 'node:assert/strict';
import { initGA, trackEvent, shouldEmitAnalyticsEvent, resetAnalyticsDedupCacheForTests } from './analytics';
import { initializeConsentOnLoad, acceptAllConsent } from './utils/consentMode';

test('shouldEmitAnalyticsEvent deduplicates identical rapid bursts regardless of key order while allowing distinct or later events', () => {
  resetAnalyticsDedupCacheForTests();

  assert.equal(shouldEmitAnalyticsEvent('club_chosen', { club_name: 'Woking', country: 'ENG' }, 1000), true);
  // Same event within 750ms window with reordered keys -> blocked
  assert.equal(shouldEmitAnalyticsEvent('club_chosen', { country: 'ENG', club_name: 'Woking' }, 1200), false);
  // Different event or different params within window -> allowed
  assert.equal(shouldEmitAnalyticsEvent('club_chosen', { club_name: 'Sutton', country: 'ENG' }, 1200), true);
  assert.equal(shouldEmitAnalyticsEvent('career_started', { club_name: 'Woking', country: 'ENG' }, 1200), true);
  // Same event after dedup window -> allowed
  assert.equal(shouldEmitAnalyticsEvent('club_chosen', { club_name: 'Woking', country: 'ENG' }, 1900), true);
});

test('initGA is idempotent and never fires duplicate gtag config calls when index.html already configured the Measurement ID', () => {
  const calls: any[][] = [];
  const origWindow = (globalThis as any).window;
  const origDocument = (globalThis as any).document;

  try {
    (globalThis as any).window = {
      dataLayer: [],
      gtag: (...args: any[]) => calls.push(args),
      __fmsGaConfiguredIds: { 'G-S92NGYEEEG': true },
    };
    (globalThis as any).document = {
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({}),
      head: { appendChild: () => {} },
    };

    // Already marked configured by index.html -> zero extra gtag('config') calls
    initGA('G-S92NGYEEEG');
    initGA('G-S92NGYEEEG');
    assert.equal(calls.length, 0);

    // Script tag already present for the exact ID -> marks configured without calling gtag('config') again
    (globalThis as any).window.__fmsGaConfiguredIds = {};
    (globalThis as any).document.querySelector = (sel: string) =>
      sel.includes('G-S92NGYEEEG') ? { tagName: 'SCRIPT' } : null;
    initGA('G-S92NGYEEEG');
    assert.equal(calls.length, 0);
    assert.equal((globalThis as any).window.__fmsGaConfiguredIds['G-S92NGYEEEG'], true);

    // trackEvent emits once and blocks rapid duplicate
    resetAnalyticsDedupCacheForTests();
    trackEvent('stadium_expanded', { seats_added: 2500, cost: 1500000 });
    trackEvent('stadium_expanded', { seats_added: 2500, cost: 1500000 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'event');
    assert.equal(calls[0][1], 'stadium_expanded');
  } finally {
    (globalThis as any).window = origWindow;
    (globalThis as any).document = origDocument;
  }
});

test('initializeConsentOnLoad skips redundant update when index.html bootstrapped consent, while explicit user choice still updates', () => {
  const calls: any[][] = [];
  const origWindow = (globalThis as any).window;
  const origLocalStorage = (globalThis as any).localStorage;
  const origCustomEvent = (globalThis as any).CustomEvent;

  try {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    };
    (globalThis as any).CustomEvent = class {
      type: string;
      detail: any;
      constructor(type: string, init?: any) {
        this.type = type;
        this.detail = init?.detail;
      }
    };
    (globalThis as any).window = {
      dataLayer: [],
      gtag: (...args: any[]) => calls.push(args),
      dispatchEvent: () => true,
      __fmsConsentBootstrapped: true,
    };

    initializeConsentOnLoad();
    assert.equal(calls.length, 0, 'Expected no redundant consent update on mount after index.html bootstrap');

    acceptAllConsent();
    assert.equal(calls.length, 1, 'Expected explicit acceptAllConsent to dispatch gtag consent update');
    assert.equal(calls[0][0], 'consent');
    assert.equal(calls[0][1], 'update');
    assert.equal(calls[0][2].analytics_storage, 'granted');
  } finally {
    (globalThis as any).window = origWindow;
    (globalThis as any).localStorage = origLocalStorage;
    (globalThis as any).CustomEvent = origCustomEvent;
  }
});
