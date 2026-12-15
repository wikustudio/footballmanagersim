import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  disposeSceneResources,
  isCanvasCoveredByModalOverlay,
  releaseCanvasTextureMemory,
  safeDisposeWebGLRenderer,
  safeRenderWebGL,
} from './webglSafety';
import {
  applyFacilityUpgradeToBoardVision,
  applyYouthGraduationToBoardVision,
} from '../engine/boardVisionEngine';

test('safeDisposeWebGLRenderer catches Safari WebKit Three.js WeakRef null _.index crash during renderer.dispose()', () => {
  const order: string[] = [];
  const warnings: unknown[][] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };

  try {
    const scene = new THREE.Scene();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial();
    const origGeoDispose = geo.dispose.bind(geo);
    geo.dispose = () => {
      order.push('scene-geo-dispose');
      origGeoDispose();
    };
    scene.add(new THREE.Mesh(geo, mat));

    const fakeRenderer = {
      dispose: () => {
        order.push('renderer-dispose');
        throw new TypeError("null is not an object (evaluating '_.index')");
      },
    };

    assert.doesNotThrow(() => {
      safeDisposeWebGLRenderer(fakeRenderer, {
        scene,
        rig: {
          dispose: () => {
            order.push('rig-dispose');
          },
        },
        extraDisposables: [
          {
            dispose: () => {
              order.push('controls-dispose');
            },
          },
        ],
        label: 'StadiumWebGL3D',
      });
    });

    assert.deepEqual(order, [
      'controls-dispose',
      'rig-dispose',
      'scene-geo-dispose',
      'renderer-dispose',
    ]);
    assert.equal(scene.children.length, 0);
    assert.equal(warnings.length, 1);
  } finally {
    console.warn = origWarn;
  }
});

test('disposeSceneResources disposes geometries, multi-material arrays, and textures even if one resource throws', () => {
  const scene = new THREE.Scene();
  const disposed: string[] = [];

  const geo1 = new THREE.BoxGeometry(1, 1, 1);
  geo1.dispose = () => {
    disposed.push('geo1');
    throw new Error('simulated already-disposed geometry');
  };
  const geo2 = new THREE.SphereGeometry(0.5);
  geo2.dispose = () => {
    disposed.push('geo2');
  };

  const tex = new THREE.Texture();
  tex.dispose = () => {
    disposed.push('tex');
  };

  const mat1 = new THREE.MeshBasicMaterial({ map: tex });
  mat1.dispose = () => {
    disposed.push('mat1');
  };
  const mat2 = new THREE.MeshBasicMaterial();
  mat2.dispose = () => {
    disposed.push('mat2');
  };

  scene.add(new THREE.Mesh(geo1, [mat1, mat2]));
  scene.add(new THREE.Mesh(geo2, mat2));

  assert.doesNotThrow(() => disposeSceneResources(scene));
  assert.ok(disposed.includes('geo1'));
  assert.ok(disposed.includes('geo2'));
  assert.ok(disposed.includes('mat1'));
  assert.ok(disposed.includes('mat2'));
  assert.ok(disposed.includes('tex'));
  assert.equal(scene.children.length, 0);
});

test('releaseCanvasTextureMemory shrinks backing HTMLCanvasElement to 0x0 for iOS Safari reclamation', () => {
  const fakeCanvas = {
    width: 1024,
    height: 680,
    getContext: () => null,
  };
  const tex = new THREE.Texture(fakeCanvas as unknown as HTMLCanvasElement);
  releaseCanvasTextureMemory(tex);
  assert.equal(fakeCanvas.width, 0);
  assert.equal(fakeCanvas.height, 0);

  // Safely ignores null / non-canvas textures
  assert.doesNotThrow(() => releaseCanvasTextureMemory(null));
  assert.doesNotThrow(() => releaseCanvasTextureMemory(new THREE.Texture()));
});

test('safeRenderWebGL skips drawing when WebGL context is lost and catches render exceptions', () => {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera();
  let renderCalls = 0;

  const lostRenderer = {
    getContext: () => ({ isContextLost: () => true }) as unknown as WebGLRenderingContext,
    render: () => {
      renderCalls += 1;
    },
  };
  assert.equal(safeRenderWebGL(lostRenderer, scene, cam, 'Test'), false);
  assert.equal(renderCalls, 0);

  const okRenderer = {
    getContext: () => ({ isContextLost: () => false }) as unknown as WebGLRenderingContext,
    render: () => {
      renderCalls += 1;
    },
  };
  assert.equal(safeRenderWebGL(okRenderer, scene, cam, 'Test'), true);
  assert.equal(renderCalls, 1);

  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const throwingRenderer = {
      getContext: () => ({ isContextLost: () => false }) as unknown as WebGLRenderingContext,
      render: () => {
        throw new TypeError("null is not an object (evaluating '_.index')");
      },
    };
    assert.equal(safeRenderWebGL(throwingRenderer, scene, cam, 'Test'), false);
  } finally {
    console.warn = origWarn;
  }
});

test('3D builders & components enforce crash-hardening invariants across Safari/iOS and restricted WebViews', () => {
  const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

  const stadiumWebGL = read('src/components/StadiumWebGL3D.tsx');
  const campusWebGL = read('src/components/ClubCampusWebGL3D.tsx');
  const stadiumBowl = read('src/components/StadiumBowl3D.tsx');
  const clubCampus = read('src/components/ClubCampus3D.tsx');
  const stadiumBuilder = read('src/engine/stadiumWebGLBuilder.ts');
  const campusBuilder = read('src/engine/campusWebGLBuilder.ts');
  const boardroomBuilder = read('src/engine/boardroomWebGLBuilder.ts');
  const pwaHook = read('src/hooks/usePWAInstall.ts');

  // 1. Zero unguarded renderer.dispose / renderer.render
  assert.equal(/\brenderer\.dispose\s*\(/.test(stadiumWebGL), false);
  assert.equal(/\brenderer\.render\s*\(/.test(stadiumWebGL), false);
  assert.equal(/\brenderer\.dispose\s*\(/.test(campusWebGL), false);
  assert.equal(/\brenderer\.render\s*\(/.test(campusWebGL), false);
  assert.match(campusWebGL, /roomEnv\?\.dispose\(\)/);

  // 2. Zero non-null getContext('2d')! assertions across all 3D builders
  assert.equal(/getContext\(['"]2d['"]\)!/.test(stadiumBuilder), false);
  assert.equal(/getContext\(['"]2d['"]\)!/.test(campusBuilder), false);
  assert.equal(/getContext\(['"]2d['"]\)!/.test(boardroomBuilder), false);

  // 3. Local WebGLErrorBoundary wraps both 3D views with silent 2D fallback
  assert.match(stadiumBowl, /<WebGLErrorBoundary/);
  assert.match(clubCampus, /<WebGLErrorBoundary/);

  // 4. Observers & matchMedia are feature-detected
  assert.match(stadiumWebGL, /typeof ResizeObserver !== 'undefined'/);
  assert.match(stadiumWebGL, /typeof IntersectionObserver !== 'undefined'/);
  assert.match(campusWebGL, /typeof ResizeObserver !== 'undefined'/);
  assert.match(campusWebGL, /typeof IntersectionObserver !== 'undefined'/);
  assert.match(pwaHook, /window\.matchMedia\?\./);
  assert.match(stadiumWebGL, /subscribeBackgroundWebGLPause/);
  assert.match(campusWebGL, /subscribeBackgroundWebGLPause/);
});

test('isCanvasCoveredByModalOverlay pauses background dashboard canvases when a modal opens without pausing foreground modal canvases', () => {
  const bgContainer = { closest: () => null };
  const modalContainer = { closest: (sel: string) => (sel === '.fixed.inset-0' ? {} : null) };
  const activeModal = {
    contains: () => false,
    classList: { contains: () => false },
    getAttribute: () => null,
  };
  const nonBlockingOverlay = {
    contains: () => false,
    classList: { contains: (cls: string) => cls === 'pointer-events-none' },
    getAttribute: () => null,
  };

  // No modals open -> background canvas keeps running
  assert.equal(isCanvasCoveredByModalOverlay(bgContainer, []), false);
  // Pointer-events-none overlay -> does not pause background canvas
  assert.equal(isCanvasCoveredByModalOverlay(bgContainer, [nonBlockingOverlay]), false);
  // Real modal open -> background canvas pauses immediately
  assert.equal(isCanvasCoveredByModalOverlay(bgContainer, [activeModal]), true);
  // Foreground canvas inside a live match modal -> never pauses itself
  assert.equal(isCanvasCoveredByModalOverlay(modalContainer, [activeModal]), false);
});

test('boardVisionEngine upgrade & graduation helpers handle missing or malformed legacy save vision safely', () => {
  assert.doesNotThrow(() => {
    applyFacilityUpgradeToBoardVision(null as unknown as never, 'stadium');
    applyFacilityUpgradeToBoardVision({} as unknown as never, 'academy', 3);
    applyYouthGraduationToBoardVision(undefined as unknown as never, 1);
    applyYouthGraduationToBoardVision({ objectives: null } as unknown as never, 2);
  });
});

