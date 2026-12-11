import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  disposeSceneResources,
  safeDisposeWebGLRenderer,
  safeRenderWebGL,
} from './webglSafety';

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

test('StadiumWebGL3D and ClubCampusWebGL3D guard all renderer.dispose/render calls and dispose RoomEnvironment', () => {
  const stadiumSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/StadiumWebGL3D.tsx'),
    'utf8'
  );
  const campusSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ClubCampusWebGL3D.tsx'),
    'utf8'
  );

  assert.equal(
    /\brenderer\.dispose\s*\(/.test(stadiumSrc),
    false,
    'StadiumWebGL3D must use safeDisposeWebGLRenderer instead of raw renderer.dispose()'
  );
  assert.equal(
    /\brenderer\.render\s*\(/.test(stadiumSrc),
    false,
    'StadiumWebGL3D must use safeRenderWebGL instead of raw renderer.render()'
  );
  assert.equal(
    /\brenderer\.dispose\s*\(/.test(campusSrc),
    false,
    'ClubCampusWebGL3D must use safeDisposeWebGLRenderer instead of raw renderer.dispose()'
  );
  assert.equal(
    /\brenderer\.render\s*\(/.test(campusSrc),
    false,
    'ClubCampusWebGL3D must use safeRenderWebGL instead of raw renderer.render()'
  );
  assert.match(
    campusSrc,
    /roomEnv\?\.dispose\(\)/,
    'ClubCampusWebGL3D must explicitly dispose RoomEnvironment after PMREM bake'
  );
});
