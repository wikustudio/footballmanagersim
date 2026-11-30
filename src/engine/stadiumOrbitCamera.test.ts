import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AERIAL_DEFAULT_TILT_DEG,
  AERIAL_SPIN_ZOOM,
  DOUBLE_TAP_ZOOM,
  ISOMETRIC_MAX_YAW_DEG,
  MAX_ZOOM,
  MIN_ZOOM,
  applyOrbitDrag,
  applyZoomAroundPoint,
  clampPanForZoom,
  clampZoom,
  computePinchGesture,
  createInitialOrbitState,
  isOrbitModified,
  normalizeDisplayYawDeg,
  normalizeReadableTextAngle,
  releaseOrbitInteraction,
  resetOrbitState,
  rotatePlanarUV,
  stepOrbitAnimation,
  stepOrbitZoom,
  toggleAerial360Spin,
  toggleDoubleTapZoom,
} from './stadiumOrbitCamera';

const RECT = { left: 0, top: 0, width: 800, height: 500 };

test('clampZoom hard-clamps when settled and applies smooth rubber-band resistance during pinch', () => {
  assert.equal(clampZoom(0.5, false), MIN_ZOOM);
  assert.equal(clampZoom(4.5, false), MAX_ZOOM);
  assert.equal(clampZoom(1.75, false), 1.75);

  const under = clampZoom(0.6, true);
  assert.ok(under < MIN_ZOOM && under >= 0.88, `Expected rubber-band min, got ${under}`);
  const over = clampZoom(4.0, true);
  assert.ok(over > MAX_ZOOM && over <= 2.85, `Expected rubber-band max, got ${over}`);
});

test('computePinchGesture computes accurate zoom ratio, midpoint pan, and two-finger twist angle', () => {
  const res = computePinchGesture(
    { x: 100, y: 200 },
    { x: 200, y: 200 },
    { x: 50, y: 210 },
    { x: 250, y: 210 }
  );
  assert.ok(Math.abs(res.scaleRatio - 2.0) < 0.001);
  assert.equal(res.midpointDeltaX, 0);
  assert.equal(res.midpointDeltaY, 10);
  assert.ok(Math.abs(res.twistDeg) < 0.001);

  // 90-degree clockwise twist around center (150, 200)
  const twisted = computePinchGesture(
    { x: 100, y: 200 },
    { x: 200, y: 200 },
    { x: 150, y: 150 },
    { x: 150, y: 250 }
  );
  assert.ok(Math.abs(twisted.scaleRatio - 1.0) < 0.001);
  assert.ok(Math.abs(twisted.twistDeg - 90) < 0.01);
});

test('applyZoomAroundPoint anchors focal point and clamps pan cleanly within viewport bounds', () => {
  const s0 = createInitialOrbitState();
  // Zooming into the top-left quadrant should pan positively (shifting top-left toward center)
  const zoomed = applyZoomAroundPoint(s0, 2.0, 200, 125, RECT);
  assert.equal(zoomed.targetZoom, 2.0);
  assert.ok(zoomed.targetPanX > 0, `Expected positive panX, got ${zoomed.targetPanX}`);
  assert.ok(zoomed.targetPanY > 0, `Expected positive panY, got ${zoomed.targetPanY}`);

  // Extreme pan stays strictly bounded
  const bounded = clampPanForZoom(9999, -9999, 2.0, 800, 500);
  assert.ok(bounded.panX <= 800 * 0.45 && bounded.panX > 0);
  assert.ok(bounded.panY >= -500 * 0.45 && bounded.panY < 0);

  // At 1.0x zoom, pan is always clamped to 0
  const resting = clampPanForZoom(120, -80, 1.0, 800, 500);
  assert.deepEqual(resting, { panX: 0, panY: 0 });
});

test('double-tap zoom toggles smoothly between resting 1x and zoomed-in state', () => {
  const s0 = createInitialOrbitState();
  const s1 = toggleDoubleTapZoom(s0, 520, 200, RECT);
  assert.equal(s1.targetZoom, DOUBLE_TAP_ZOOM);
  const s2 = toggleDoubleTapZoom(s1, 520, 200, RECT);
  assert.equal(s2.targetZoom, MIN_ZOOM);
  assert.equal(s2.targetPanX, 0);
  assert.equal(s2.targetPanY, 0);
});

test('toggleAerial360Spin launches zoom-in + 360° orbit and steps continuously without stalling', () => {
  const s0 = createInitialOrbitState();
  const spinning = toggleAerial360Spin(s0);
  assert.equal(spinning.mode, 'aerial360');
  assert.equal(spinning.isAutoSpinning, true);
  assert.equal(spinning.targetZoom, AERIAL_SPIN_ZOOM);
  assert.equal(spinning.targetTiltDeg, AERIAL_DEFAULT_TILT_DEG);
  assert.equal(isOrbitModified(spinning), true);

  let curr = spinning;
  for (let i = 0; i < 60; i++) {
    const step = stepOrbitAnimation(curr, 16, 800, 500);
    assert.equal(step.isSettled, false);
    curr = step.nextState;
  }
  assert.ok(curr.zoom > 1.25, `Expected zoom to animate toward ${AERIAL_SPIN_ZOOM}, got ${curr.zoom}`);
  assert.ok(curr.tiltDeg > 35, `Expected tiltDeg to animate toward ${AERIAL_DEFAULT_TILT_DEG}, got ${curr.tiltDeg}`);
  assert.ok(curr.yawDeg > 15, `Expected yawDeg to advance during auto-spin, got ${curr.yawDeg}`);

  // Toggling off smoothly springs back to neutral and settles
  let exiting = toggleAerial360Spin(curr);
  assert.equal(exiting.mode, 'standard');
  assert.equal(exiting.isAutoSpinning, false);
  let settled = false;
  for (let i = 0; i < 200; i++) {
    const step = stepOrbitAnimation(exiting, 16, 800, 500);
    exiting = step.nextState;
    if (step.isSettled) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true);
  assert.equal(exiting.zoom, 1);
  assert.equal(exiting.yawDeg, 0);
  assert.equal(isOrbitModified(exiting), false);
});

test('applyOrbitDrag orbits within safe isometric bounds in Broadcast and freely 360° in aerial360', () => {
  const isoStart = createInitialOrbitState();
  const isoDragged = applyOrbitDrag(isoStart, 500, 0, 16, 'isometric', 800, 500);
  assert.equal(isoDragged.targetYawDeg, ISOMETRIC_MAX_YAW_DEG);

  const aerialStart = toggleAerial360Spin(isoStart);
  const aerialDragged = applyOrbitDrag(aerialStart, 500, -40, 16, 'isometric', 800, 500);
  assert.equal(aerialDragged.isAutoSpinning, false);
  assert.ok(aerialDragged.targetYawDeg > 150, 'Aerial 360° drag must rotate freely past isometric clamp');
  assert.ok(aerialDragged.targetTiltDeg > aerialStart.targetTiltDeg);
});

test('stepOrbitZoom, releaseOrbitInteraction, rotatePlanarUV, and angle normalizers work deterministically', () => {
  let s = createInitialOrbitState();
  s = stepOrbitZoom(s, 'in', 800, 500);
  assert.ok(s.targetZoom > 1.25);
  s = stepOrbitZoom(s, 'out', 800, 500);
  assert.equal(s.targetZoom, MIN_ZOOM);

  const rubber = { ...s, isInteracting: true, targetZoom: 2.8 };
  const released = releaseOrbitInteraction(rubber, 800, 500);
  assert.equal(released.isInteracting, false);
  assert.equal(released.targetZoom, MAX_ZOOM);

  const r90 = rotatePlanarUV(100, 0, 90);
  assert.ok(Math.abs(r90.u) < 0.001 && Math.abs(r90.v - 100) < 0.001);

  assert.equal(normalizeDisplayYawDeg(-90), 270);
  assert.equal(normalizeDisplayYawDeg(360), 0);
  assert.equal(normalizeReadableTextAngle(175), -5);
  assert.equal(normalizeReadableTextAngle(-175), 5);
  assert.equal(normalizeReadableTextAngle(30), 30);

  const spunAerial = { ...toggleAerial360Spin(s), yawDeg: 215, targetYawDeg: 215, tiltDeg: 46, zoom: 1.4 };
  const reset = resetOrbitState(spunAerial);
  assert.equal(reset.targetZoom, 1);
  assert.equal(reset.zoom, 1.4);
  assert.equal(reset.yawDeg, 0);
  assert.equal(reset.targetYawDeg, 0);
  assert.equal(reset.tiltDeg, 0);
  assert.equal(reset.mode, 'standard');
});
