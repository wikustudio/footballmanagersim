declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
    __fmsGaConfiguredIds?: Record<string, boolean>;
    __fmsConsentBootstrapped?: boolean;
  }
}

const EVENT_DEDUP_WINDOW_MS = 750;
const recentEventTimestamps = new Map<string, number>();

export const resetAnalyticsDedupCacheForTests = () => {
  recentEventTimestamps.clear();
};

const buildEventSignature = (eventName: string, params?: Record<string, any>): string => {
  if (!params) return eventName;
  const sortedKeys = Object.keys(params).sort();
  const normalized: Record<string, any> = {};
  for (const key of sortedKeys) {
    if (params[key] !== undefined) {
      normalized[key] = params[key];
    }
  }
  return `${eventName}::${JSON.stringify(normalized)}`;
};

export const shouldEmitAnalyticsEvent = (
  eventName: string,
  params?: Record<string, any>,
  now: number = Date.now()
): boolean => {
  if (!eventName) return false;
  const signature = buildEventSignature(eventName, params);
  const lastFired = recentEventTimestamps.get(signature);
  if (lastFired !== undefined && now - lastFired < EVENT_DEDUP_WINDOW_MS) {
    return false;
  }
  recentEventTimestamps.set(signature, now);
  if (recentEventTimestamps.size > 100) {
    for (const [key, ts] of recentEventTimestamps.entries()) {
      if (now - ts >= EVENT_DEDUP_WINDOW_MS) {
        recentEventTimestamps.delete(key);
      }
    }
  }
  return true;
};

export const initGA = (measurementId: string | undefined) => {
  if (!measurementId || typeof window === 'undefined' || typeof document === 'undefined') return;

  window.__fmsGaConfiguredIds = window.__fmsGaConfiguredIds || {};
  if (window.__fmsGaConfiguredIds[measurementId]) {
    return;
  }

  // If gtag.js script was already injected (e.g. via index.html) for this exact ID, do not re-config it
  const existingExactScript = document.querySelector(
    `script[src*="googletagmanager.com/gtag/js?id=${measurementId}"]`
  );
  if (existingExactScript) {
    window.__fmsGaConfiguredIds[measurementId] = true;
    return;
  }

  // If gtag.js is already loaded under another ID, configure this ID once without injecting a duplicate script
  if (document.getElementById('ga-script') || document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
    if (typeof window.gtag === 'function') {
      window.gtag('config', measurementId);
      window.__fmsGaConfiguredIds[measurementId] = true;
    }
    return;
  }

  const script = document.createElement('script');
  script.id = 'ga-script';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.async = true;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId);
  window.__fmsGaConfiguredIds[measurementId] = true;
};

export const trackEvent = (eventName: string, params?: Record<string, any>) => {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  if (!shouldEmitAnalyticsEvent(eventName, params)) return;
  window.gtag('event', eventName, params);
};

/**
 * Triggers the Consent & Privacy preferences modal from anywhere in the UI
 */
export const openPrivacySettings = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open_privacy_settings'));
  }
};
