import React from 'react';
import {
  isStaleBundleOrProxyModuleError,
  resolveSafeNamedModule,
} from './bundleRecovery';

const CHUNK_RELOAD_STORAGE_KEY = 'fms_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export interface RetryImportOptions {
  /** Number of automatic retries after the initial attempt fails. Defaults to 2. */
  retries?: number;
  /** Base delay in ms for exponential backoff. Defaults to 250ms (250ms, 500ms). */
  baseDelayMs?: number;
  /** Custom delay function (injectable for unit tests). */
  delayFn?: (ms: number) => Promise<void>;
  /** Whether to trigger a one-shot session-guarded page reload on terminal stale chunk error. */
  allowAutoReload?: boolean;
}

const defaultDelay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function shouldAttemptChunkReload(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  nowMs: number = Date.now(),
  cooldownMs: number = CHUNK_RELOAD_COOLDOWN_MS,
): boolean {
  if (!storage) return false;
  try {
    const lastRaw = storage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastMs = lastRaw ? Number(lastRaw) : 0;
    if (Number.isFinite(lastMs) && lastMs > 0 && nowMs - lastMs < cooldownMs) {
      return false;
    }
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(nowMs));
    return true;
  } catch {
    return false;
  }
}

export async function retryImportWithBackoff<T>(
  importer: () => Promise<T>,
  options: RetryImportOptions = {},
): Promise<T> {
  const retries = options.retries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const delayFn = options.delayFn ?? defaultDelay;
  const attemptTimeoutMs = 8000;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        importer(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            const err = new Error('ChunkLoadError: Dynamic import timed out');
            err.name = 'ChunkLoadError';
            reject(err);
          }, attemptTimeoutMs);
        }),
      ]);
      if (timeoutId) clearTimeout(timeoutId);
      if (result === undefined || result === null) {
        const err = new Error('ChunkLoadError: Dynamic import resolved to empty module');
        err.name = 'ChunkLoadError';
        throw err;
      }
      return result;
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      lastError = err;
      if (attempt < retries) {
        await delayFn(baseDelayMs * Math.pow(2, attempt));
      }
    }
  }

  if (
    options.allowAutoReload !== false &&
    typeof window !== 'undefined' &&
    isStaleBundleOrProxyModuleError(lastError)
  ) {
    let storage: Pick<Storage, 'getItem' | 'setItem'> | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    if (shouldAttemptChunkReload(storage)) {
      window.location.reload();
      // Give the browser a brief window to unload; otherwise surface ChunkErrorBoundary instead of spinning forever.
      return new Promise<T>((_, reject) => {
        setTimeout(() => reject(lastError), 2500);
      });
    }
  }

  throw lastError;
}

/**
 * Safely lazy-loads a named component export with retry backoff,
 * proxy/undefined-export validation, and one-shot stale-chunk reload recovery.
 */
export function lazyNamedWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<unknown>,
  exportName: string,
  options?: RetryImportOptions,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const mod = await retryImportWithBackoff(importer, options);
    return resolveSafeNamedModule<T>(mod, exportName);
  });
}

/**
 * Safely lazy-loads a default component export with retry backoff,
 * proxy/undefined-export validation, and one-shot stale-chunk reload recovery.
 */
export function lazyDefaultWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<unknown>,
  fallbackExportName: string,
  options?: RetryImportOptions,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const mod = await retryImportWithBackoff(importer, options);
    if (mod && typeof mod === 'object' && 'default' in (mod as Record<string, unknown>)) {
      const def = (mod as Record<string, unknown>).default;
      if (def !== undefined && def !== null) {
        return { default: def as T };
      }
    }
    return resolveSafeNamedModule<T>(mod, fallbackExportName);
  });
}

interface ChunkErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  label?: string;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

/**
 * Catches lazy chunk load errors after retries are exhausted and renders a
 * compact, recoverable refresh prompt instead of crashing the entire app.
 */
export class ChunkErrorBoundary extends React.Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  props: ChunkErrorBoundaryProps;
  state: ChunkErrorBoundaryState = { hasError: false, isChunkError: false };
  declare setState: (state: Partial<ChunkErrorBoundaryState>) => void;

  constructor(props: ChunkErrorBoundaryProps) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(error: unknown): ChunkErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isStaleBundleOrProxyModuleError(error),
    };
  }

  componentDidCatch(error: Error) {
    console.warn(`[ChunkErrorBoundary${this.props.label ? `:${this.props.label}` : ''}]`, error);
  }

  private handleReset = () => {
    this.setState({ hasError: false, isChunkError: false });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <div
          role="alert"
          data-testid="chunk-error-fallback"
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] border border-[#E6E3DC] shadow-xl p-5 text-[#18191F] text-center">
            <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <i className="fas fa-rotate-right text-sm" />
            </div>
            <h3 className="text-base font-black tracking-tight mb-1">
              {this.state.isChunkError ? 'Update available' : 'View could not load'}
            </h3>
            <p className="text-xs text-[#6B6A64] mb-4 leading-relaxed">
              {this.state.isChunkError
                ? 'A newer version of this screen was deployed or the connection dropped.'
                : 'Something interrupted loading this panel. Try again or refresh the page.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#EAE7E0] border border-[#E6E3DC] text-xs font-bold text-[#18191F] cursor-pointer transition"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] text-xs font-bold text-white cursor-pointer transition"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
