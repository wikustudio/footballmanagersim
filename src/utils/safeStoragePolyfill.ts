export function createMemoryStorage(): Storage {
  const store = new Map<string, string>();

  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string): string | null {
      const k = String(key);
      return store.has(k) ? store.get(k)! : null;
    },
    key(index: number): string | null {
      if (index < 0 || index >= store.size) return null;
      let i = 0;
      for (const k of store.keys()) {
        if (i === index) return k;
        i++;
      }
      return null;
    },
    removeItem(key: string): void {
      store.delete(String(key));
    },
    setItem(key: string, value: string): void {
      store.set(String(key), String(value));
    },
  };

  return storage;
}

export function isStorageAccessible(target: any, prop: 'localStorage' | 'sessionStorage'): boolean {
  if (!target) return false;
  try {
    const storage = target[prop] as Storage | undefined;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return false;
    }
    // Reading must never throw in an accessible Web Storage implementation
    storage.getItem('__fms_storage_probe__');
    return true;
  } catch {
    return false;
  }
}

export function ensureSafeBrowserStorage(target: any = typeof window !== 'undefined' ? window : undefined): void {
  if (!target) return;

  for (const prop of ['localStorage', 'sessionStorage'] as const) {
    if (!isStorageAccessible(target, prop)) {
      const fallback = createMemoryStorage();
      try {
        Object.defineProperty(target, prop, {
          value: fallback,
          configurable: true,
          writable: true,
        });
      } catch {
        try {
          target[prop] = fallback;
        } catch {
          // Ignore immutable host environment property
        }
      }
    }
  }
}

const memoryShadow = {
  local: new Map<string, string>(),
  session: new Map<string, string>(),
};

const EVICTABLE_LEGACY_KEYS = [
  'fms_logo_data_cache_v1',
  'fms_logo_data_cache',
  'fms_cached_svgs_v1',
  'footy_manager_sim_state_v1',
  'footy_manager_sim_state_v2',
];

function resolveNativeStorage(
  kind: 'local' | 'session',
  target: any = typeof window !== 'undefined' ? window : undefined
): Storage | null {
  if (!target) return null;
  const prop = kind === 'local' ? 'localStorage' : 'sessionStorage';
  try {
    const storage = target[prop] as Storage | undefined;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

export function safeStorageGet(
  kind: 'local' | 'session',
  key: string,
  target: any = typeof window !== 'undefined' ? window : undefined
): string | null {
  const k = String(key);
  const shadow = memoryShadow[kind];
  if (shadow.has(k)) {
    return shadow.get(k)!;
  }
  const storage = resolveNativeStorage(kind, target);
  if (!storage) return null;
  try {
    return storage.getItem(k);
  } catch {
    return null;
  }
}

export function safeStorageSet(
  kind: 'local' | 'session',
  key: string,
  value: string,
  target: any = typeof window !== 'undefined' ? window : undefined
): boolean {
  const k = String(key);
  const v = String(value);
  const shadow = memoryShadow[kind];
  const storage = resolveNativeStorage(kind, target);

  if (!storage) {
    shadow.set(k, v);
    return false;
  }

  // Skip redundant writes when the exact value is already stored (prevents QuotaExceededError
  // on full/proxied storage when re-writing existing flags like fms_real_mod_active).
  try {
    if (storage.getItem(k) === v) {
      shadow.delete(k);
      return true;
    }
  } catch {
    // Proceed to guarded write attempt
  }

  try {
    storage.setItem(k, v);
    shadow.delete(k);
    return true;
  } catch {
    // On QuotaExceededError for localStorage, try evicting legacy caches once and retry
    if (kind === 'local') {
      try {
        for (const legacyKey of EVICTABLE_LEGACY_KEYS) {
          if (legacyKey !== k) {
            try {
              storage.removeItem(legacyKey);
            } catch {
              // Ignore eviction failures
            }
          }
        }
        storage.setItem(k, v);
        shadow.delete(k);
        return true;
      } catch {
        // Fall back to in-memory shadow below
      }
    }
    shadow.set(k, v);
    return false;
  }
}

export function safeStorageRemove(
  kind: 'local' | 'session',
  key: string,
  target: any = typeof window !== 'undefined' ? window : undefined
): void {
  const k = String(key);
  memoryShadow[kind].delete(k);
  const storage = resolveNativeStorage(kind, target);
  if (!storage) return;
  try {
    storage.removeItem(k);
  } catch {
    // Ignore storage restriction errors
  }
}

export function isRealModActiveFlag(
  target: any = typeof window !== 'undefined' ? window : undefined
): boolean {
  return safeStorageGet('local', 'fms_real_mod_active', target) === 'true';
}

export function resetSafeStorageShadow(): void {
  memoryShadow.local.clear();
  memoryShadow.session.clear();
}

if (typeof window !== 'undefined') {
  ensureSafeBrowserStorage(window);
}
