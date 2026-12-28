export interface WebGLSupportProbe {
  supported: boolean;
  isSoftwareGl: boolean;
}

let cachedWebGLSupportProbe: WebGLSupportProbe | null = null;

/**
 * Probes WebGL2/WebGL availability and software-renderer status (SwiftShader,
 * llvmpipe, etc.) ONCE per browser session and caches the result so mounting
 * 3D cards or switching tabs never allocates redundant throwaway GPU contexts.
 * Kept strictly free of Three.js imports so the main bundle never eagerly loads Three.
 */
export function probeWebGLSupport(): WebGLSupportProbe {
  if (cachedWebGLSupportProbe) return cachedWebGLSupportProbe;
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: false };
  }
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) {
      cachedWebGLSupportProbe = { supported: false, isSoftwareGl: false };
      return cachedWebGLSupportProbe;
    }
    let isSoftwareGl = false;
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(
          rendererStr
        );
      }
    } catch {
      // Ignore restricted extension queries
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    testCanvas.width = 0;
    testCanvas.height = 0;
    cachedWebGLSupportProbe = { supported: true, isSoftwareGl };
    return cachedWebGLSupportProbe;
  } catch {
    cachedWebGLSupportProbe = { supported: false, isSoftwareGl: false };
    return cachedWebGLSupportProbe;
  }
}

export interface ModalOverlayNodeLike {
  contains?: (other: unknown) => boolean;
  classList?: { contains?: (cls: string) => boolean };
  getAttribute?: (name: string) => string | null;
  style?: { display?: string; visibility?: string; opacity?: string };
  hidden?: boolean;
}

/**
 * Pure predicate deciding whether a background WebGL canvas container is covered
 * by an active full-screen modal overlay (e.g. `.fixed.inset-0`).
 * Canvases mounted INSIDE a modal itself (such as CupRunModal or DecisionDayModal)
 * are never paused by this check.
 */
export function isCanvasCoveredByModalOverlay(
  container: { closest?: (sel: string) => unknown } | null | undefined,
  overlays: Iterable<ModalOverlayNodeLike>
): boolean {
  if (!container) return false;
  if (typeof container.closest === 'function' && container.closest('.fixed.inset-0')) {
    return false;
  }
  for (const overlay of overlays) {
    if (!overlay || overlay === (container as unknown)) continue;
    if (typeof overlay.contains === 'function' && overlay.contains(container)) continue;
    if (overlay.hidden) continue;
    if (overlay.classList?.contains?.('pointer-events-none')) continue;
    if (overlay.classList?.contains?.('hidden')) continue;
    if (overlay.classList?.contains?.('invisible')) continue;
    if (overlay.classList?.contains?.('opacity-0')) continue;
    if (overlay.style?.display === 'none' || overlay.style?.visibility === 'hidden' || overlay.style?.opacity === '0') {
      continue;
    }
    if (overlay.getAttribute?.('aria-hidden') === 'true') continue;
    return true;
  }
  return false;
}

/**
 * Subscribes a background 3D canvas container to automatically pause whenever a
 * full-screen modal overlay (`.fixed.inset-0`) mounts on top of the dashboard,
 * preventing two concurrent WebGL stadiums from burning GPU/battery at once.
 */
export function subscribeBackgroundWebGLPause(
  container: HTMLElement | null | undefined,
  onPauseChange: (paused: boolean) => void
): () => void {
  if (typeof document === 'undefined' || !container) {
    return () => {};
  }
  if (typeof container.closest === 'function' && container.closest('.fixed.inset-0')) {
    container.setAttribute('data-webgl-paused-by-modal', 'false');
    return () => {};
  }

  let lastPaused: boolean | null = null;
  let pendingTimer = 0;

  const evaluate = () => {
    const overlays = document.querySelectorAll('.fixed.inset-0');
    const paused = isCanvasCoveredByModalOverlay(container, overlays);
    if (paused !== lastPaused) {
      lastPaused = paused;
      container.setAttribute('data-webgl-paused-by-modal', paused ? 'true' : 'false');
      onPauseChange(paused);
    }
  };

  evaluate();

  if (typeof MutationObserver === 'undefined' || !document.body) {
    return () => {};
  }

  const scheduleEval = () => {
    if (pendingTimer) return;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = 0;
      evaluate();
    }, 16);
  };

  const observer = new MutationObserver(scheduleEval);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'aria-hidden', 'hidden'],
  });

  return () => {
    observer.disconnect();
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      pendingTimer = 0;
    }
  };
}
