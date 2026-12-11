import * as THREE from 'three';

export interface DisposableLike {
  dispose: () => void;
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
  try {
    const img = (tex as unknown as { image?: unknown }).image;
    if (
      img &&
      typeof img === 'object' &&
      typeof (img as HTMLCanvasElement).getContext === 'function' &&
      'width' in img &&
      'height' in img
    ) {
      const canvas = img as HTMLCanvasElement;
      if (canvas.width !== 0) canvas.width = 0;
      if (canvas.height !== 0) canvas.height = 0;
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
 * Safely tears down Three.js controls, rigs, scene resources, and the
 * WebGLRenderer itself.
 *
 * Explicitly disposes scene geometries BEFORE `renderer.dispose()` and guards
 * `renderer.dispose()` with try/catch to protect Safari/WebKit users against
 * Three.js r187 `WebGLGeometries.dispose()` crashes when a WeakRef deref
 * yields null (`TypeError: null is not an object (evaluating '_.index')`),
 * which would otherwise bubble out of React's useEffect cleanup and trigger
 * a full-app ErrorBoundary crash.
 */
export function safeDisposeWebGLRenderer(
  renderer: Pick<THREE.WebGLRenderer, 'dispose'> | null | undefined,
  opts?: {
    scene?: THREE.Scene | null;
    rig?: DisposableLike | null;
    extraDisposables?: Array<DisposableLike | null | undefined>;
    label?: string;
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
    try {
      renderer.dispose();
    } catch (err) {
      console.warn(`[${label}] WebGLRenderer.dispose() caught non-fatal cleanup error:`, err);
    }
  }
}
