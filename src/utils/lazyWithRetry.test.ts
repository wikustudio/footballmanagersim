import test from 'node:test';
import assert from 'node:assert/strict';
import { retryImportWithBackoff, shouldAttemptChunkReload } from './lazyWithRetry';

test('retryImportWithBackoff retries transient failures with exponential backoff and resolves', async () => {
  let attempts = 0;
  const delays: number[] = [];

  const result = await retryImportWithBackoff(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error('Failed to fetch dynamically imported module: transient glitch');
      }
      return { ok: true };
    },
    {
      retries: 2,
      baseDelayMs: 100,
      delayFn: async (ms) => {
        delays.push(ms);
      },
      allowAutoReload: false,
    },
  );

  assert.deepEqual(result, { ok: true });
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('retryImportWithBackoff converts undefined/null resolved modules into ChunkLoadError and retries', async () => {
  let attempts = 0;

  await assert.rejects(
    () =>
      retryImportWithBackoff(
        async () => {
          attempts += 1;
          return undefined as unknown as { ok: boolean };
        },
        {
          retries: 1,
          baseDelayMs: 10,
          delayFn: async () => {},
          allowAutoReload: false,
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.equal(err.name, 'ChunkLoadError');
      return true;
    },
  );

  assert.equal(attempts, 2);
});

test('shouldAttemptChunkReload enforces a cooldown window to prevent infinite reload loops', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.equal(shouldAttemptChunkReload(mockStorage, 100_000, 30_000), true);
  // Within cooldown -> must NOT reload again
  assert.equal(shouldAttemptChunkReload(mockStorage, 110_000, 30_000), false);
  // After cooldown expires -> allowed once again
  assert.equal(shouldAttemptChunkReload(mockStorage, 135_000, 30_000), true);
  // Missing storage -> safe false
  assert.equal(shouldAttemptChunkReload(null, 200_000, 30_000), false);
});
