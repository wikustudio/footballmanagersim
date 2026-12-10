import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureNormalizedCameraPose,
  clearAllPersistedStadiumCameraPoses,
  clearPersistedStadiumCameraPose,
  getPersistedStadiumCameraPose,
  resolveCameraPoseForStadiumSwap,
  resolvePresetSwitchOrthoZoom,
  setPersistedStadiumCameraPose,
} from './stadiumCameraState';

test('preserves user zoomed-out orthographic setting and orbit angle across Home <-> Away stadium swaps', () => {
  const homePreset = {
    pos: { x: -14.56, y: 40.56, z: 43.68 },
    target: { x: 0, y: 1.0, z: 0 },
    zoom: 0.96,
  };
  const homePersp = {
    pos: { x: -29, y: 11.5, z: 8.5 },
    target: { x: 4, y: 1.4, z: 0 },
  };

  // User zoomed out to 0.62 and rotated around to the opposite sideline (+X, -Z)
  const captured = captureNormalizedCameraPose({
    orthoPos: { x: 26, y: 38, z: -36 },
    orthoTarget: { x: 0, y: 1.0, z: 0 },
    orthoZoom: 0.62,
    orthoPreset: homePreset,
    perspPos: homePersp.pos,
    perspTarget: homePersp.target,
    perspPreset: homePersp,
    frustumScale: 1.0,
    autoSpin: false,
    cameraAngle: 'isometric',
    userModified: true,
  });

  // Away matchday swaps to a much larger 90k stadium (frustumScale = 1.35)
  const awayPreset = {
    pos: { x: -19.65, y: 54.76, z: 58.97 },
    target: { x: 0, y: 1.0, z: 0 },
    zoom: 0.96,
  };
  const awayPersp = {
    pos: { x: -39.15, y: 15.52, z: 11.47 },
    target: { x: 4, y: 1.4, z: 0 },
  };

  const resolvedAway = resolveCameraPoseForStadiumSwap({
    savedPose: captured,
    nextOrthoPreset: awayPreset,
    nextPerspPreset: awayPersp,
    nextFrustumScale: 1.35,
  });

  // Zoom must stay at 0.62 (NOT zoom back in to 0.96!)
  assert.ok(
    Math.abs(resolvedAway.orthoZoom - 0.62) < 0.001,
    `Expected zoom 0.62 to be preserved on away swap, got ${resolvedAway.orthoZoom}`
  );
  // Orbit angle must stay in the +X, -Z quadrant where the user orbited
  assert.ok(resolvedAway.orthoPos.x > 0, 'Expected preserved +X orbit hemisphere');
  assert.ok(resolvedAway.orthoPos.z < 0, 'Expected preserved -Z orbit hemisphere');

  // Next matchday swaps to a small amateur ground (preset zoom 1.02, frustumScale 0.92)
  const amateurPreset = {
    pos: { x: -11.3, y: 31.6, z: 34.0 },
    target: { x: 0, y: 1.0, z: 0 },
    zoom: 1.02,
  };
  const resolvedAmateur = resolveCameraPoseForStadiumSwap({
    savedPose: captured,
    nextOrthoPreset: amateurPreset,
    nextPerspPreset: homePersp,
    nextFrustumScale: 0.92,
  });
  const expectedAmateurZoom = 1.02 * (0.62 / 0.96);
  assert.ok(
    Math.abs(resolvedAmateur.orthoZoom - expectedAmateurZoom) < 0.002,
    `Expected relative zoom multiplier preserved across amateur swap (${expectedAmateurZoom.toFixed(3)}), got ${resolvedAmateur.orthoZoom}`
  );
});

test('preserves perspective Endzone zoom distance and orbit angle across stadium swaps', () => {
  const homePreset = {
    pos: { x: -14.56, y: 40.56, z: 43.68 },
    target: { x: 0, y: 1.0, z: 0 },
    zoom: 0.96,
  };
  const homePersp = {
    pos: { x: -29, y: 11.5, z: 8.5 },
    target: { x: 4, y: 1.4, z: 0 },
  };
  // User pulled back perspective camera to ~1.5x distance
  const captured = captureNormalizedCameraPose({
    orthoPos: homePreset.pos,
    orthoTarget: homePreset.target,
    orthoZoom: homePreset.zoom,
    orthoPreset: homePreset,
    perspPos: { x: -45.5, y: 16.55, z: 12.75 },
    perspTarget: homePersp.target,
    perspPreset: homePersp,
    frustumScale: 1.0,
    autoSpin: true,
    cameraAngle: 'endzone',
    userModified: true,
  });

  const resolved = resolveCameraPoseForStadiumSwap({
    savedPose: captured,
    nextOrthoPreset: homePreset,
    nextPerspPreset: homePersp,
    nextFrustumScale: 1.0,
    perspMaxDistance: 85,
  });

  const defaultDist = Math.hypot(-29 - 4, 11.5 - 1.4, 8.5);
  const resolvedDist = Math.hypot(
    resolved.perspPos.x - resolved.perspTarget.x,
    resolved.perspPos.y - resolved.perspTarget.y,
    resolved.perspPos.z - resolved.perspTarget.z
  );
  assert.ok(
    resolvedDist > defaultDist * 1.4,
    `Expected pulled-back perspective distance (${resolvedDist.toFixed(2)}) > 1.4x default (${defaultDist.toFixed(2)})`
  );
  assert.equal(resolved.autoSpin, true, 'Auto-spin toggle should persist across stadium swap');
});

test('unmodified camera cleanly adopts each new stadium default framing', () => {
  const awayPreset = {
    pos: { x: -18, y: 50, z: 54 },
    target: { x: 0, y: 1.0, z: 0 },
    zoom: 0.96,
  };
  const awayPersp = {
    pos: { x: -34, y: 13, z: 10 },
    target: { x: 4, y: 1.4, z: 0 },
  };

  const resolved = resolveCameraPoseForStadiumSwap({
    savedPose: null,
    nextOrthoPreset: awayPreset,
    nextPerspPreset: awayPersp,
    nextFrustumScale: 1.25,
  });

  assert.deepEqual(resolved.orthoPos, awayPreset.pos);
  assert.equal(resolved.orthoZoom, awayPreset.zoom);
  assert.deepEqual(resolved.perspPos, awayPersp.pos);
  assert.equal(resolved.autoSpin, false);
});

test('switching ortho camera presets preserves user zoom multiplier and reset clears persisted state', () => {
  clearAllPersistedStadiumCameraPoses();

  const preservedZoom = resolvePresetSwitchOrthoZoom({
    nextPresetZoom: 1.0, // topdown default
    userZoomMultiplier: 0.65,
    userModified: true,
  });
  assert.equal(preservedZoom, 0.65);

  const defaultZoom = resolvePresetSwitchOrthoZoom({
    nextPresetZoom: 1.0,
    userZoomMultiplier: 0.65,
    userModified: false,
  });
  assert.equal(defaultZoom, 1.0);

  // Persistence store isolates matchday vs venue and clears cleanly on Reset View
  const pose = captureNormalizedCameraPose({
    orthoPos: { x: -14, y: 40, z: 42 },
    orthoTarget: { x: 0, y: 1, z: 0 },
    orthoZoom: 0.6,
    orthoPreset: { pos: { x: -14, y: 40, z: 42 }, target: { x: 0, y: 1, z: 0 }, zoom: 0.96 },
    perspPos: { x: -29, y: 11.5, z: 8.5 },
    perspTarget: { x: 4, y: 1.4, z: 0 },
    perspPreset: { pos: { x: -29, y: 11.5, z: 8.5 }, target: { x: 4, y: 1.4, z: 0 } },
    frustumScale: 1,
    autoSpin: false,
    cameraAngle: 'isometric',
    userModified: true,
  });
  setPersistedStadiumCameraPose('matchday', pose);
  assert.ok(getPersistedStadiumCameraPose('matchday')?.userModified);
  assert.equal(getPersistedStadiumCameraPose('venue'), null);

  clearPersistedStadiumCameraPose('matchday');
  assert.equal(getPersistedStadiumCameraPose('matchday'), null);
});
