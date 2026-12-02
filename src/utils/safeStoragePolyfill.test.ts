import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryStorage,
  ensureSafeBrowserStorage,
  isStorageAccessible,
  safeStorageGet,
  safeStorageSet,
  safeStorageRemove,
  resetSafeStorageShadow,
} from './safeStoragePolyfill';

test('createMemoryStorage implements full Web Storage interface', () => {
  const mem = createMemoryStorage();
  assert.equal(mem.length, 0);
  assert.equal(mem.getItem('missing'), null);

  mem.setItem('club', 'Magdeburg');
  mem.setItem('year', '2026');
  assert.equal(mem.length, 2);
  assert.equal(mem.getItem('club'), 'Magdeburg');
  assert.equal(mem.key(0), 'club');
  assert.equal(mem.key(1), 'year');
  assert.equal(mem.key(2), null);

  mem.removeItem('club');
  assert.equal(mem.getItem('club'), null);
  assert.equal(mem.length, 1);

  mem.clear();
  assert.equal(mem.length, 0);
});

test('ensureSafeBrowserStorage replaces SecurityError-throwing storage getters without touching healthy storage', () => {
  const healthyLocal = createMemoryStorage();
  healthyLocal.setItem('existing_save', '{"year":2028}');

  const fakeWindow: any = {
    localStorage: healthyLocal,
  };
  Object.defineProperty(fakeWindow, 'sessionStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError: Failed to read the sessionStorage property from Window');
    },
  });

  assert.equal(isStorageAccessible(fakeWindow, 'localStorage'), true);
  assert.equal(isStorageAccessible(fakeWindow, 'sessionStorage'), false);

  ensureSafeBrowserStorage(fakeWindow);

  // Healthy localStorage is preserved untouched
  assert.equal(fakeWindow.localStorage.getItem('existing_save'), '{"year":2028}');
  // Blocked sessionStorage is replaced with working in-memory Storage
  assert.equal(isStorageAccessible(fakeWindow, 'sessionStorage'), true);
  fakeWindow.sessionStorage.setItem('fms_dismissed_boardroom_1', 'true');
  assert.equal(fakeWindow.sessionStorage.getItem('fms_dismissed_boardroom_1'), 'true');
});

test('safeStorageSet survives QuotaExceededError from a proxied Storage without throwing and preserves value in shadow', () => {
  resetSafeStorageShadow();
  const backing = createMemoryStorage();
  const quotaThrowingProxy = new Proxy(backing, {
    get(target, prop, receiver) {
      if (prop === 'setItem') {
        return (key: string) => {
          const err = new Error(
            `Failed to execute 'setItem' on 'Storage': Setting the value of '__io$https://footballmanagersim.com@${key}' exceeded the quota.`
          );
          err.name = 'QuotaExceededError';
          throw err;
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  });

  const fakeWindow: any = {
    localStorage: quotaThrowingProxy,
    sessionStorage: quotaThrowingProxy,
  };

  // Must not throw when setting fms_real_mod_active on full/proxied storage
  const persisted = safeStorageSet('local', 'fms_real_mod_active', 'true', fakeWindow);
  assert.equal(persisted, false);
  assert.equal(safeStorageGet('local', 'fms_real_mod_active', fakeWindow), 'true');

  // Session storage also gracefully falls back without throwing
  const sessPersisted = safeStorageSet('session', 'fms_dismissed_boardroom_42', 'true', fakeWindow);
  assert.equal(sessPersisted, false);
  assert.equal(safeStorageGet('session', 'fms_dismissed_boardroom_42', fakeWindow), 'true');

  // Removing clears both shadow and underlying storage without throwing
  safeStorageRemove('local', 'fms_real_mod_active', fakeWindow);
  assert.equal(safeStorageGet('local', 'fms_real_mod_active', fakeWindow), null);
  resetSafeStorageShadow();
});

test('safeStorageSet skips redundant setItem when identical value already exists on quota-full storage', () => {
  resetSafeStorageShadow();
  const backing = createMemoryStorage();
  backing.setItem('fms_real_mod_active', 'true');

  let setItemCalls = 0;
  const quotaFullWithExistingKey = new Proxy(backing, {
    get(target, prop, receiver) {
      if (prop === 'setItem') {
        return () => {
          setItemCalls += 1;
          throw new Error('QuotaExceededError');
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  });

  const fakeWindow: any = { localStorage: quotaFullWithExistingKey };

  // Writing the exact same value should short-circuit and succeed without calling setItem
  const ok = safeStorageSet('local', 'fms_real_mod_active', 'true', fakeWindow);
  assert.equal(ok, true);
  assert.equal(setItemCalls, 0);
  assert.equal(safeStorageGet('local', 'fms_real_mod_active', fakeWindow), 'true');
  resetSafeStorageShadow();
});

test('safeStorageSet evicts bulky legacy caches and retries before falling back to shadow', () => {
  resetSafeStorageShadow();
  const backing = createMemoryStorage();
  backing.setItem('fms_logo_data_cache_v1', 'HUGE_BASE64_BLOB');

  const tightStorage: Storage = {
    get length() {
      return backing.length;
    },
    clear() {
      backing.clear();
    },
    getItem(k: string) {
      return backing.getItem(k);
    },
    key(i: number) {
      return backing.key(i);
    },
    removeItem(k: string) {
      backing.removeItem(k);
    },
    setItem(k: string, v: string) {
      if (backing.getItem('fms_logo_data_cache_v1') != null) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      backing.setItem(k, v);
    },
  };

  const fakeWindow: any = { localStorage: tightStorage };
  const ok = safeStorageSet('local', 'fms_real_mod_active', 'true', fakeWindow);
  assert.equal(ok, true);
  assert.equal(backing.getItem('fms_logo_data_cache_v1'), null);
  assert.equal(backing.getItem('fms_real_mod_active'), 'true');
  resetSafeStorageShadow();
});

test('App and mod dialogs never call raw localStorage.setItem for fms_real_mod_active', async () => {
  const fs = await import('node:fs');
  for (const relPath of [
    'src/App.tsx',
    'src/components/ModModal.tsx',
    'src/components/DatabaseModal.tsx',
  ]) {
    const src = fs.readFileSync(relPath, 'utf-8');
    assert.equal(
      src.includes("localStorage.setItem('fms_real_mod_active'"),
      false,
      `${relPath} must use safeStorageSet instead of raw localStorage.setItem for fms_real_mod_active`
    );
  }
});
