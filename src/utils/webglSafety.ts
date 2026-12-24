import * as THREE from 'three';

export interface DisposableLike {
  dispose: () => void;
}

export interface WebGLSupportProbe {
  supported: boolean;
  isSoftwareGl: boolean;
}

let cachedWebGLSupportProbe: WebGLSupportProbe | null = null;

/**
 * Probes WebGL2/WebGL availability and software-renderer status (SwiftShader,
 * llvmpipe, etc.) ONCE per browser session and caches the result so mounting
 * 3D cards or switching tabs never allocates redundant throwaway GPU contexts.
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

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'emissiveMap',
  'alphaMap',
  'roughnessMap',
  'metalnessMap',
  'normalMap',
  'bumpMap',
  'aoMap',
  'lightMap',
  'envMap',
  'gradientMap',
] as const;

/**
 * Shrinks an HTMLCanvasElement backing store to 0x0 after its Three.js Texture
 * is disposed so iOS Safari / WebKit immediately reclaims 2D canvas GPU memory
 * instead of accumulating toward WebKit's ~250-380 MB total canvas limit.
 */
export function releaseCanvasTextureMemory(tex: THREE.Texture | null | undefined): void {
  if (!tex) return;
  const zeroCanvas = (node: unknown) => {
    if (
      node &&
      typeof node === 'object' &&
      typeof (node as HTMLCanvasElement).getContext === 'function' &&
      'width' in node &&
      'height' in node
    ) {
      const canvas = node as HTMLCanvasElement;
      if (canvas.width !== 0) canvas.width = 0;
      if (canvas.height !== 0) canvas.height = 0;
    }
  };
  try {
    zeroCanvas((tex as unknown as { image?: unknown }).image);
    const mipmaps = (tex as unknown as { mipmaps?: unknown[] }).mipmaps;
    if (Array.isArray(mipmaps)) {
      for (const mip of mipmaps) {
        zeroCanvas(mip);
      }
    }
  } catch {
    // Ignore read-only or detached image objects
  }
}

/**
 * Safely disposes every BufferGeometry, Material, and Texture reachable in a
 * THREE.Scene before clearing it. Wrapping each disposal independently prevents
 * a single stale/already-disposed resource from aborting teardown and leaving
 * orphaned WeakRef entries inside Three.js's WebGLGeometries cache.
 */
export function disposeSceneResources(scene: THREE.Scene | null | undefined): void {
  if (!scene) return;
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  try {
    scene.traverse((obj) => {
      const maybeGeo = (obj as unknown as { geometry?: unknown }).geometry;
      if (maybeGeo && maybeGeo instanceof THREE.BufferGeometry) {
        seenGeos.add(maybeGeo);
      }
      const maybeMat = (obj as unknown as { material?: unknown }).material;
      if (Array.isArray(maybeMat)) {
        for (const m of maybeMat) {
          if (m && typeof (m as DisposableLike).dispose === 'function') {
            seenMats.add(m as THREE.Material);
          }
        }
      } else if (maybeMat && typeof (maybeMat as DisposableLike).dispose === 'function') {
        seenMats.add(maybeMat as THREE.Material);
      }
    });
  } catch {
    // Best-effort traversal during teardown
  }

  for (const mat of seenMats) {
    const rec = mat as unknown as Record<string, unknown>;
    for (const slot of MATERIAL_TEXTURE_SLOTS) {
      const tex = rec[slot];
      if (tex && tex instanceof THREE.Texture) {
        seenTex.add(tex);
      }
    }
  }

  for (const geo of seenGeos) {
    try {
      geo.dispose();
    } catch {
      // Ignore already-disposed or driver-invalidated geometry
    }
  }
  for (const mat of seenMats) {
    try {
      mat.dispose();
    } catch {
      // Ignore already-disposed material
    }
  }
  for (const tex of seenTex) {
    try {
      tex.dispose();
    } catch {
      // Ignore already-disposed texture
    }
    releaseCanvasTextureMemory(tex);
  }
  try {
    scene.clear();
  } catch {
    // Ignore scene clear errors during teardown
  }
}

/**
 * Safely renders a WebGL frame, skipping draws when the WebGL context is lost
 * and catching transient GPU/driver errors so React effects and rAF loops never
 * crash the application into an ErrorBoundary.
 */
export function safeRenderWebGL(
  renderer: Pick<THREE.WebGLRenderer, 'render' | 'getContext'> | null | undefined,
  scene: THREE.Scene | null | undefined,
  camera: THREE.Camera | null | undefined,
  label = 'WebGL'
): boolean {
  if (!renderer || !scene || !camera) return false;
  try {
    const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
    if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
      return false;
    }
    renderer.render(scene, camera);
    return true;
  } catch (err) {
    console.warn(`[${label}] WebGL render skipped after error:`, err);
    return false;
  }
}

/**
 * Explicitly releases the underlying browser WebGL context slot and shrinks
 * the canvas backing store to 0x0 so Chrome (16-context cap) and Safari/iOS
 * (8-context cap) reclaim GPU contexts immediately across long multi-season
 * sessions and tab/modal switches instead of evicting the active stadium.
 */
export function releaseWebGLContextSlot(
  renderer:
    | (Pick<THREE.WebGLRenderer, 'dispose'> & {
        forceContextLoss?: () => void;
        getContext?: () => WebGLRenderingContext | WebGL2RenderingContext | null;
        domElement?: HTMLCanvasElement | null;
      })
    | null
    | undefined
): void {
  if (!renderer) return;
  try {
    const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
    const alreadyLost = Boolean(gl && typeof gl.isContextLost === 'function' && gl.isContextLost());
    if (!alreadyLost) {
      if (typeof renderer.forceContextLoss === 'function') {
        renderer.forceContextLoss();
      } else if (gl && typeof gl.getExtension === 'function') {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
  } catch {
    // Ignore driver/mock errors when forcing context loss during unmount
  }
  try {
    const canvas = renderer.domElement;
    if (canvas && typeof canvas === 'object' && 'width' in canvas && 'height' in canvas) {
      if (canvas.width !== 0) canvas.width = 0;
      if (canvas.height !== 0) canvas.height = 0;
    }
  } catch {
    // Ignore read-only/detached canvas objects
  }
}

/**
 * Safely tears down Three.js controls, rigs, scene resources, and the
 * WebGLRenderer itself.
 *
 * Explicitly disposes scene geometries BEFORE `renderer.dispose()` and guards
 * `renderer.dispose()` with try/catch to protect Safari/WebKit users against
 * Three.js r187 `WebGLGeometries.dispose()` crashes when a WeakRef deref
 * yields null (`TypeError: null is not an object (evaluating '_.index')`),
 * which would otherwise bubble out of React's useEffect cleanup and trigger
 * a full-app ErrorBoundary crash.
 *
 * Also explicitly frees the browser's WebGL context slot via `forceContextLoss()`
 * and zeroes the canvas backing store so multi-season play never hits the
 * browser WebGL context cap and leaves the stadium blank.
 */
interface PinnedProgramLike {
  usedTimes?: number;
}

const pinnedProgramsByRenderer = new WeakMap<object, Set<PinnedProgramLike>>();

/**
 * Pins every currently compiled GLSL WebGLProgram on a live WebGLRenderer by
 * incrementing its `usedTimes` refcount once. Calling this before disposing a
 * swapped-out scene lets Three.js free 100% of geometries, materials, and
 * textures while preventing `gl.deleteProgram()` / synchronous shader
 * recompilation (`gl.linkProgram` + `getProgramParameter`) when the player
 * toggles Home <-> Away or simulates through different stadiums.
 */
export function pinRendererPrograms(
  renderer:
    | { info?: { programs?: Array<unknown> | null } | null }
    | null
    | undefined
): number {
  if (!renderer || typeof renderer !== 'object') return 0;
  const programs = renderer.info?.programs;
  if (!Array.isArray(programs) || programs.length === 0) return 0;
  let pinned = pinnedProgramsByRenderer.get(renderer);
  if (!pinned) {
    pinned = new Set<PinnedProgramLike>();
    pinnedProgramsByRenderer.set(renderer, pinned);
  }
  let newlyPinned = 0;
  for (const entry of programs) {
    if (!entry || typeof entry !== 'object') continue;
    const prog = entry as PinnedProgramLike;
    if (typeof prog.usedTimes !== 'number') continue;
    if (!pinned.has(prog)) {
      prog.usedTimes += 1;
      pinned.add(prog);
      newlyPinned += 1;
    }
  }
  return newlyPinned;
}

/**
 * Releases any GLSL WebGLProgram refcounts previously pinned on a renderer.
 * Invoked automatically by `safeDisposeWebGLRenderer` on true teardown.
 */
export function releasePinnedRendererPrograms(
  renderer: object | null | undefined
): number {
  if (!renderer || typeof renderer !== 'object') return 0;
  const pinned = pinnedProgramsByRenderer.get(renderer);
  if (!pinned) return 0;
  pinnedProgramsByRenderer.delete(renderer);
  let released = 0;
  for (const prog of pinned) {
    if (typeof prog.usedTimes === 'number' && prog.usedTimes > 0) {
      prog.usedTimes -= 1;
      released += 1;
    }
  }
  return released;
}

export function safeDisposeWebGLRenderer(
  renderer:
    | (Pick<THREE.WebGLRenderer, 'dispose'> & {
        forceContextLoss?: () => void;
        getContext?: () => WebGLRenderingContext | WebGL2RenderingContext | null;
        domElement?: HTMLCanvasElement | null;
      })
    | null
    | undefined,
  opts?: {
    scene?: THREE.Scene | null;
    rig?: DisposableLike | null;
    extraDisposables?: Array<DisposableLike | null | undefined>;
    label?: string;
    skipForceContextLoss?: boolean;
  }
): void {
  const label = opts?.label || 'WebGL';

  if (opts?.extraDisposables) {
    for (const item of opts.extraDisposables) {
      if (!item) continue;
      try {
        item.dispose();
      } catch (err) {
        console.warn(`[${label}] Extra disposable cleanup failed:`, err);
      }
    }
  }

  if (opts?.rig) {
    try {
      opts.rig.dispose();
    } catch (err) {
      console.warn(`[${label}] Scene rig dispose failed:`, err);
    }
  }

  if (opts?.scene) {
    disposeSceneResources(opts.scene);
  }

  if (renderer) {
    releasePinnedRendererPrograms(renderer);
    try {
      renderer.dispose();
    } catch (err) {
      console.warn(`[${label}] WebGLRenderer.dispose() caught non-fatal cleanup error:`, err);
    }
    if (!opts?.skipForceContextLoss) {
      releaseWebGLContextSlot(renderer);
    }
  }
}

/**
 * Defers heavy WebGL geometry/texture/renderer disposal until the next macrotask
 * after React finishes committing and painting a tab switch or modal close,
 * preventing synchronous GPU pipeline flushes from stalling UI responsiveness,
 * while synchronously releasing the WebGL context slot first so an immediately
 * mounting replacement view (e.g. Overview <-> Venue) never overflows the
 * browser's active WebGL context limit.
 */
export function scheduleDeferredWebGLDisposal(
  renderer:
    | (Pick<THREE.WebGLRenderer, 'dispose'> & {
        forceContextLoss?: () => void;
        getContext?: () => WebGLRenderingContext | WebGL2RenderingContext | null;
        domElement?: HTMLCanvasElement | null;
      })
    | null
    | undefined,
  opts?: {
    scene?: THREE.Scene | null;
    rig?: DisposableLike | null;
    extraDisposables?: Array<DisposableLike | null | undefined>;
    label?: string;
  }
): void {
  // Reclaim the browser's WebGL context slot immediately before the next component mounts
  releaseWebGLContextSlot(renderer);
  const run = () =>
    safeDisposeWebGLRenderer(renderer, {
      ...opts,
      skipForceContextLoss: true,
    });
  if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
    window.setTimeout(run, 0);
  } else {
    run();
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
  // Foregound modal canvases (e.g. CupRunModal, DecisionDayModal, SupercupModal) never self-pause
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

