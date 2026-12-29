import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  disposeSceneResources,
  isCanvasCoveredByModalOverlay,
  pinRendererPrograms,
  releaseCanvasTextureMemory,
  releasePinnedRendererPrograms,
  releaseWebGLContextSlot,
  safeDisposeWebGLRenderer,
  safeRenderWebGL,
  scheduleDeferredWebGLDisposal,
} from './webglSafety';
import {
  captureNormalizedCameraPose,
  resolveCameraPoseForStadiumSwap,
} from '../engine/stadiumCameraState';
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

  const progA = { usedTimes: 1 };
  const progB = { usedTimes: 2 };
  const fakePinRenderer = {
    info: { programs: [progA, progB] },
    dispose: () => {},
  };
  assert.equal(pinRendererPrograms(fakePinRenderer), 2);
  assert.equal(progA.usedTimes, 2);
  assert.equal(progB.usedTimes, 3);
  // Idempotent on subsequent swaps for already-pinned programs
  assert.equal(pinRendererPrograms(fakePinRenderer), 0);
  assert.equal(progA.usedTimes, 2);
  // Released cleanly on full renderer teardown
  safeDisposeWebGLRenderer(fakePinRenderer, { skipForceContextLoss: true });
  assert.equal(progA.usedTimes, 1);
  assert.equal(progB.usedTimes, 2);
  assert.equal(releasePinnedRendererPrograms(fakePinRenderer), 0);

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

test('releaseWebGLContextSlot & scheduleDeferredWebGLDisposal immediately reclaim GPU context slots and zero canvas backing store', () => {
  let lost = false;
  let forceLossCalls = 0;
  let disposeCalls = 0;
  const fakeCanvas = { width: 1280, height: 720 };
  const fakeRenderer = {
    domElement: fakeCanvas as unknown as HTMLCanvasElement,
    getContext: () => ({ isContextLost: () => lost }) as unknown as WebGLRenderingContext,
    forceContextLoss: () => {
      forceLossCalls += 1;
      lost = true;
    },
    dispose: () => {
      disposeCalls += 1;
    },
  };

  // Synchronous reclamation before deferred cleanup prevents tab/modal swaps from exceeding 8/16 WebGL context limits
  scheduleDeferredWebGLDisposal(fakeRenderer, { label: 'StadiumWebGL3D' });
  assert.equal(forceLossCalls, 1);
  assert.equal(fakeCanvas.width, 0);
  assert.equal(fakeCanvas.height, 0);
  assert.equal(disposeCalls, 1);

  // Calling releaseWebGLContextSlot again on an already-lost context is a safe no-op
  releaseWebGLContextSlot(fakeRenderer);
  assert.equal(forceLossCalls, 1);
});

test('isCanvasCoveredByModalOverlay ignores hidden, invisible, or opacity-0 overlays so stadium never stays stuck paused', () => {
  const bgContainer = { closest: () => null };
  const hiddenClassOverlay = {
    contains: () => false,
    classList: { contains: (cls: string) => cls === 'hidden' },
    getAttribute: () => null,
  };
  const opacityZeroOverlay = {
    contains: () => false,
    classList: { contains: (cls: string) => cls === 'opacity-0' },
    getAttribute: () => null,
  };
  const displayNoneOverlay = {
    contains: () => false,
    classList: { contains: () => false },
    getAttribute: () => null,
    style: { display: 'none' },
  };

  assert.equal(isCanvasCoveredByModalOverlay(bgContainer, [hiddenClassOverlay, opacityZeroOverlay, displayNoneOverlay]), false);
});

test('StadiumWebGL3D and ClubCampusWebGL3D wire automatic context-loss recovery and onWebGLUnavailable 2D fallback', () => {
  const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
  const stadiumWebGL = read('src/components/StadiumWebGL3D.tsx');
  const stadiumBowl = read('src/components/StadiumBowl3D.tsx');
  const campusWebGL = read('src/components/ClubCampusWebGL3D.tsx');
  const clubCampus = read('src/components/ClubCampus3D.tsx');

  assert.match(stadiumWebGL, /onWebGLUnavailable\?\./);
  assert.match(stadiumWebGL, /recoverOrFallbackFromContextLoss/);
  assert.match(stadiumWebGL, /entry\.contentRect\.width < 2 \|\| entry\.contentRect\.height < 2/);
  assert.match(stadiumBowl, /onWebGLUnavailable=\{\(\) => setWebglCrashed\(true\)\}/);

  assert.match(campusWebGL, /onWebGLUnavailable\?\./);
  assert.match(campusWebGL, /entry\.contentRect\.width < 2 \|\| entry\.contentRect\.height < 2/);
  assert.match(clubCampus, /onWebGLUnavailable=\{\(\) => setWebglCrashed\(true\)\}/);

  const arenaModal = read('src/components/ArenaEvent3DModal.tsx');
  assert.match(arenaModal, /!glProbe\.supported/);
  assert.match(arenaModal, /webglcontextlost/);
  assert.match(arenaModal, /cleanupPartialResources\(\)/);
  assert.match(arenaModal, /entry\.contentRect\.width < 2 \|\| entry\.contentRect\.height < 2/);
});

test('stadiumCameraState sanitizes NaN/Infinity camera poses so the 3D stadium never disappears off-screen', () => {
  const orthoPreset = { pos: { x: -14, y: 39, z: 42 }, target: { x: 0, y: 1, z: 0 }, zoom: 0.96 };
  const perspPreset = { pos: { x: -29, y: 11.5, z: 8.5 }, target: { x: 4, y: 1.4, z: 0 } };

  const captured = captureNormalizedCameraPose({
    orthoPos: { x: Number.NaN, y: 39, z: 42 },
    orthoTarget: { x: 0, y: Number.POSITIVE_INFINITY, z: 0 },
    orthoZoom: Number.NaN,
    orthoPreset,
    perspPos: { x: Number.NaN, y: 10, z: 8 },
    perspTarget: perspPreset.target,
    perspPreset,
    frustumScale: Number.NaN,
    autoSpin: false,
    cameraAngle: 'isometric',
    userModified: true,
  });
  assert.ok(Number.isFinite(captured.orthoZoomMultiplier));
  assert.ok(Number.isFinite(captured.orthoNormDist));
  assert.ok(Number.isFinite(captured.orthoDir.x) && Number.isFinite(captured.orthoDir.y) && Number.isFinite(captured.orthoDir.z));

  const resolvedFromCorrupt = resolveCameraPoseForStadiumSwap({
    savedPose: {
      userModified: true,
      orthoZoomMultiplier: Number.NaN,
      orthoDir: { x: Number.NaN, y: 0.5, z: 0.5 },
      orthoNormDist: Number.POSITIVE_INFINITY,
      orthoTargetOffset: { x: 0, y: 0, z: 0 },
      perspDir: { x: -1, y: 0, z: 0 },
      perspDistMultiplier: 1,
      autoSpin: false,
      cameraAngle: 'isometric',
    },
    nextOrthoPreset: orthoPreset,
    nextPerspPreset: perspPreset,
    nextFrustumScale: 1.2,
  });

  assert.deepEqual(resolvedFromCorrupt.orthoPos, orthoPreset.pos);
  assert.deepEqual(resolvedFromCorrupt.orthoTarget, orthoPreset.target);
  assert.equal(resolvedFromCorrupt.orthoZoom, orthoPreset.zoom);
});

test('StadiumWebGL3D captures activeScene before nulling sceneRef and never parks or reuses an empty scene', () => {
  const stadiumWebGL = fs.readFileSync(
    path.resolve('src/components/StadiumWebGL3D.tsx'),
    'utf8'
  );

  // Scope ordering check strictly to the mount effect cleanup so earlier activeScene reads cannot mask a regression.
  const cleanupStartIdx = stadiumWebGL.indexOf(
    "renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);"
  );
  assert.ok(cleanupStartIdx > 0, 'expected mount cleanup block');
  const cleanupBlock = stadiumWebGL.slice(cleanupStartIdx, cleanupStartIdx + 1200);
  const activeSceneIdx = cleanupBlock.indexOf('const activeScene = sceneRef.current ?? scene;');
  const sceneNullIdx = cleanupBlock.indexOf('sceneRef.current = null;');
  assert.ok(activeSceneIdx > 0, 'expected cleanup to capture activeScene from sceneRef.current');
  assert.ok(sceneNullIdx > 0, 'expected cleanup to null sceneRef.current');
  assert.ok(
    activeSceneIdx < sceneNullIdx,
    'activeScene must be captured before sceneRef.current = null inside mount cleanup'
  );

  // Parking, cache reuse, and rig reuse must all guard against an empty scene (children.length > 0).
  assert.match(stadiumWebGL, /const parkedSceneValid\s*=[^;]*parkedStadiumCache\.scene\.children\.length > 0/);
  assert.match(stadiumWebGL, /const canPark\s*=[^;]*activeScene\.children\.length > 0/);
  assert.match(stadiumWebGL, /const canReuseExistingRig\s*=[^;]*scene\.children\.length > 0/);
});

test('stadium batching excludes animated or toggled objects and preserves mutable materials', () => {
  const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');
  const stadiumBuilder = read('src/engine/stadiumWebGLBuilder.ts');
  const atmosphereUpgrades = read('src/engine/stadiumAtmosphereUpgrades.ts');
  const exterior3D = read('src/engine/stadiumExterior3D.ts');
  const surroundings3D = read('src/engine/stadiumSurroundings3D.ts');

  const batchBlockStart = stadiumBuilder.indexOf('const excludedForBatch:');
  assert.ok(batchBlockStart > 0, 'expected excludedForBatch declaration');
  const batchBlock = stadiumBuilder.slice(batchBlockStart, batchBlockStart + 3200);

  const excludedIdx = batchBlock.indexOf('const mutableForBatch:');
  assert.ok(excludedIdx > 0, 'expected mutableForBatch declaration');
  const excludedSection = batchBlock.slice(0, excludedIdx);
  const mutableSection = batchBlock.slice(excludedIdx);

  // Dynamic / toggled scene objects must stay excluded from scene batching
  assert.match(excludedSection, /\bultrasStandingGroup\b/);
  assert.match(excludedSection, /\bultrasSeatedFrameGroup\b/);
  assert.match(excludedSection, /\.\.\.capoDrumMeshes\b/);
  assert.match(excludedSection, /\.\.\.craneArms\.map\(/);

  // Runtime-mutated materials must stay in mutableForBatch so vertex-color baking never freezes them
  assert.match(mutableSection, /\bledMat\b/);
  assert.match(mutableSection, /\.\.\.curvaBannerMaterials\b/);
  assert.match(mutableSection, /\.\.\.tallyLedMats\b/);
  assert.match(mutableSection, /\.\.\.exteriorRig\.mutableMaterials\b/);
  assert.match(mutableSection, /\.\.\.surroundingsRig\.mutableMaterials\b/);

  // policyUltrasRails must be excluded from policyGroups.ultras batching
  assert.match(mutableSection, /policyUltrasRailsObj/);
  assert.match(mutableSection, /ultrasExcludedForBatch/);

  // Trophy rafter banners sway in animate(), so they must stay tagged __noBatch
  assert.match(atmosphereUpgrades, /mesh\.userData\.__noBatch\s*=\s*true;[\s\S]{0,80}bannerMeshes\.push\(mesh\)/);

  // Exterior & surroundings rigs must expose their runtime-mutated materials
  assert.match(exterior3D, /mutableMaterials:\s*\[clubPrimaryMat,\s*clubSecondaryMat,\s*awayPrimaryMat,\s*signGlowMat\]/);
  assert.match(surroundings3D, /mutableMaterials:\s*\[waterMat,\s*seawallMat,\s*miniPitchMat\]/);
});

test('ArenaEvent3DModal matches StadiumWebGL3D graphics pipeline, ClubCampusWebGL3D guards empty scenes, and StadiumWebGL3D syncs lighting/kit cache keys', () => {
  const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');
  const arenaModal = read('src/components/ArenaEvent3DModal.tsx');
  const campusWebGL = read('src/components/ClubCampusWebGL3D.tsx');
  const stadiumWebGL = read('src/components/StadiumWebGL3D.tsx');

  // ArenaEvent3DModal must match StadiumWebGL3D's exact NoToneMapping / no-RoomEnvironment pipeline
  assert.match(arenaModal, /renderer\.toneMapping\s*=\s*THREE\.NoToneMapping/);
  assert.match(arenaModal, /renderer\.shadowMap\.enabled\s*=\s*false/);
  assert.doesNotMatch(arenaModal, /RoomEnvironment|ACESFilmicToneMapping/);
  assert.match(arenaModal, /resolveArenaEventStadiumSpec/);

  // ClubCampusWebGL3D must guard cache reuse and parking against empty scenes
  assert.match(campusWebGL, /existingEntry\.scene\.children\.length > 0/);
  assert.match(campusWebGL, /const canPark\s*=[\s\S]{0,180}scene\.children\.length > 0/);

  // StadiumWebGL3D must sync lastLightingKeyRef & lastAwayKitKeyRef to parkedStadiumCache on in-place updates
  assert.match(stadiumWebGL, /rig\.updateLightingForTimeOfDay\(scene,\s*activeMode,\s*activeWeather\);\s*lastLightingKeyRef\.current\s*=\s*lightingKey;/);
  assert.match(stadiumWebGL, /parkedStadiumCache\.lastLightingKey\s*=\s*lightingKey;/);
  assert.match(stadiumWebGL, /rig\.updateAwayKit\(props\.awayKit \|\| null,\s*props\.opponentColor\);\s*lastAwayKitKeyRef\.current\s*=/);
  assert.match(stadiumWebGL, /parkedStadiumCache\.lastAwayKitKey\s*=\s*lastAwayKitKeyRef\.current;/);
});


