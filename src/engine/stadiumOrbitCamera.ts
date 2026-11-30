/**
 * Pure camera orbit, pinch-to-zoom, pan, and spring-physics engine for StadiumBowl3D.
 * Framework-free and deterministic so all gesture math & animation physics can be unit-tested.
 */

export type OrbitCameraMode = 'standard' | 'aerial360';

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StadiumOrbitState {
  mode: OrbitCameraMode;
  zoom: number;
  targetZoom: number;
  yawDeg: number;
  targetYawDeg: number;
  yawVelocity: number;
  tiltDeg: number;
  targetTiltDeg: number;
  panX: number;
  panY: number;
  targetPanX: number;
  targetPanY: number;
  isAutoSpinning: boolean;
  isInteracting: boolean;
}

export interface PinchGestureResult {
  scaleRatio: number;
  midpoint: Point2D;
  midpointDeltaX: number;
  midpointDeltaY: number;
  twistDeg: number;
}

export interface OrbitStepResult {
  nextState: StadiumOrbitState;
  isSettled: boolean;
}

export const MIN_ZOOM = 1.0;
export const MAX_ZOOM = 2.6;
export const RUBBER_MIN_ZOOM = 0.88;
export const RUBBER_MAX_ZOOM = 2.85;
export const ISOMETRIC_MAX_YAW_DEG = 32;
export const AERIAL_DEFAULT_TILT_DEG = 46;
export const AERIAL_MIN_TILT_DEG = 22;
export const AERIAL_MAX_TILT_DEG = 58;
export const AERIAL_SPIN_ZOOM = 1.36;
export const DOUBLE_TAP_ZOOM = 1.78;
export const AUTO_SPIN_DEG_PER_SEC = 28;
export const ZOOM_STEP_FACTOR = 1.32;

export function createInitialOrbitState(): StadiumOrbitState {
  return {
    mode: 'standard',
    zoom: 1,
    targetZoom: 1,
    yawDeg: 0,
    targetYawDeg: 0,
    yawVelocity: 0,
    tiltDeg: 0,
    targetTiltDeg: 0,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
    isAutoSpinning: false,
    isInteracting: false,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Clamps zoom level; when `allowRubberBand` is true (active pinch gesture),
 * applies soft asymptotic resistance past [MIN_ZOOM, MAX_ZOOM] for tactile spring-back.
 */
export function clampZoom(zoom: number, allowRubberBand = false): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  if (!allowRubberBand) {
    return clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  }
  if (zoom < MIN_ZOOM) {
    const over = MIN_ZOOM - zoom;
    const damped = MIN_ZOOM - over / (1 + over * 3.5);
    return Math.max(RUBBER_MIN_ZOOM, damped);
  }
  if (zoom > MAX_ZOOM) {
    const over = zoom - MAX_ZOOM;
    const damped = MAX_ZOOM + over / (1 + over * 2.4);
    return Math.min(RUBBER_MAX_ZOOM, damped);
  }
  return zoom;
}

/**
 * Normalizes an arbitrary yaw angle in degrees to [0, 360) for HUD display.
 */
export function normalizeDisplayYawDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped >= 359.5 ? 0 : wrapped;
}

/**
 * Computes shortest signed angular delta (b - a) in [-180, 180].
 */
export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 180) % 360 + 360) % 360 - 180;
  if (diff < -180) diff += 360;
  return diff;
}

/**
 * Keeps projected text angles right-side up in [-90, 90] degrees regardless of rotation.
 */
export function normalizeReadableTextAngle(angleDeg: number): number {
  let a = ((angleDeg + 180) % 360 + 360) % 360 - 180;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  return a;
}

/**
 * Rotates stadium ground-plane coordinates (u, v) around the center circle (0, 0)
 * for true 3D isometric camera yaw orbit.
 */
export function rotatePlanarUV(u: number, v: number, yawDeg: number): { u: number; v: number } {
  if (Math.abs(yawDeg) < 0.001) {
    return { u, v };
  }
  const rad = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    u: u * cos - v * sin,
    v: u * sin + v * cos,
  };
}

/**
 * Clamps pan offsets proportionally to current zoom so the stadium never leaves the viewport.
 */
export function clampPanForZoom(
  panX: number,
  panY: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number
): { panX: number; panY: number } {
  const effectiveZoom = Math.max(1, zoom);
  const maxPanX = Math.max(0, ((effectiveZoom - 1) * Math.max(240, viewportWidth)) * 0.44);
  const maxPanY = Math.max(0, ((effectiveZoom - 1) * Math.max(180, viewportHeight)) * 0.44);
  const px = clamp(panX, -maxPanX, maxPanX);
  const py = clamp(panY, -maxPanY, maxPanY);
  return {
    panX: px === 0 ? 0 : px,
    panY: py === 0 ? 0 : py,
  };
}

/**
 * Computes two-finger pinch scale ratio, midpoint movement, and twist rotation delta.
 */
export function computePinchGesture(
  p1Prev: Point2D,
  p2Prev: Point2D,
  p1Now: Point2D,
  p2Now: Point2D
): PinchGestureResult {
  const prevDx = p2Prev.x - p1Prev.x;
  const prevDy = p2Prev.y - p1Prev.y;
  const nowDx = p2Now.x - p1Now.x;
  const nowDy = p2Now.y - p1Now.y;

  const prevDist = Math.hypot(prevDx, prevDy);
  const nowDist = Math.hypot(nowDx, nowDy);
  const scaleRatio = prevDist > 6 ? clamp(nowDist / prevDist, 0.5, 2.0) : 1;

  const prevMid = { x: (p1Prev.x + p2Prev.x) * 0.5, y: (p1Prev.y + p2Prev.y) * 0.5 };
  const nowMid = { x: (p1Now.x + p2Now.x) * 0.5, y: (p1Now.y + p2Now.y) * 0.5 };

  const prevAngle = (Math.atan2(prevDy, prevDx) * 180) / Math.PI;
  const nowAngle = (Math.atan2(nowDy, nowDx) * 180) / Math.PI;
  const twistDeg = prevDist > 16 && nowDist > 16 ? shortestAngleDeltaDeg(prevAngle, nowAngle) : 0;

  return {
    scaleRatio,
    midpoint: nowMid,
    midpointDeltaX: nowMid.x - prevMid.x,
    midpointDeltaY: nowMid.y - prevMid.y,
    twistDeg,
  };
}

/**
 * Zooms smoothly toward a specific focal point (cursor or pinch midpoint) inside the viewport.
 */
export function applyZoomAroundPoint(
  state: StadiumOrbitState,
  desiredZoom: number,
  focalClientX: number,
  focalClientY: number,
  rect: ViewportRect,
  allowRubberBand = false
): StadiumOrbitState {
  const nextTargetZoom = clampZoom(desiredZoom, allowRubberBand);
  const prevZoom = Math.max(0.5, state.targetZoom);
  const ratio = nextTargetZoom / prevZoom;

  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const relX = focalClientX - cx;
  const relY = focalClientY - cy;

  const rawPanX = state.targetPanX * ratio + relX * (1 - ratio);
  const rawPanY = state.targetPanY * ratio + relY * (1 - ratio);
  const clamped = clampPanForZoom(rawPanX, rawPanY, nextTargetZoom, rect.width, rect.height);

  return {
    ...state,
    targetZoom: nextTargetZoom,
    targetPanX: clamped.panX,
    targetPanY: clamped.panY,
  };
}

/**
 * Steps zoom in or out around viewport center (for accessible HUD +/- buttons).
 */
export function stepOrbitZoom(
  state: StadiumOrbitState,
  direction: 'in' | 'out',
  viewportWidth: number,
  viewportHeight: number
): StadiumOrbitState {
  const factor = direction === 'in' ? ZOOM_STEP_FACTOR : 1 / ZOOM_STEP_FACTOR;
  const rawNext = state.targetZoom * factor;
  // Snap cleanly to 1.0 when zooming out close to resting scale
  const nextZoom =
    direction === 'out' && rawNext < 1.08 ? MIN_ZOOM : clampZoom(rawNext, false);
  const clampedPan = clampPanForZoom(
    nextZoom <= 1.01 ? 0 : state.targetPanX * (nextZoom / Math.max(1, state.targetZoom)),
    nextZoom <= 1.01 ? 0 : state.targetPanY * (nextZoom / Math.max(1, state.targetZoom)),
    nextZoom,
    viewportWidth,
    viewportHeight
  );
  return {
    ...state,
    targetZoom: nextZoom,
    targetPanX: clampedPan.panX,
    targetPanY: clampedPan.panY,
  };
}

/**
 * Toggles double-tap / double-click zoom between 1.0x and 1.78x centered on tap point.
 */
export function toggleDoubleTapZoom(
  state: StadiumOrbitState,
  clientX: number,
  clientY: number,
  rect: ViewportRect
): StadiumOrbitState {
  if (state.targetZoom > 1.25) {
    return {
      ...state,
      targetZoom: MIN_ZOOM,
      targetPanX: 0,
      targetPanY: 0,
    };
  }
  return applyZoomAroundPoint(state, DOUBLE_TAP_ZOOM, clientX, clientY, rect, false);
}

/**
 * Applies a pointer/touch drag delta either to 3D orbit spin, elevation tilt, or zoomed pan.
 */
export function applyOrbitDrag(
  state: StadiumOrbitState,
  dx: number,
  dy: number,
  dtMs: number,
  camera: 'isometric' | 'topdown' | 'endzone' | 'inspection',
  viewportWidth: number,
  viewportHeight: number
): StadiumOrbitState {
  const safeDt = Math.max(8, Math.min(64, dtMs)) / 1000;

  // In 360° Aerial Orbit or Top-Down camera: horizontal drag spins freely 360°!
  if (state.mode === 'aerial360' || camera === 'topdown') {
    const isZoomedPan = state.targetZoom > 1.55 && Math.abs(dy) > Math.abs(dx) * 1.15;
    if (isZoomedPan) {
      const nextPan = clampPanForZoom(
        state.targetPanX + dx,
        state.targetPanY + dy,
        state.targetZoom,
        viewportWidth,
        viewportHeight
      );
      return {
        ...state,
        isAutoSpinning: false,
        targetPanX: nextPan.panX,
        targetPanY: nextPan.panY,
      };
    }

    const yawDelta = dx * 0.42;
    const nextYaw = state.targetYawDeg + yawDelta;
    const nextTilt =
      state.mode === 'aerial360'
        ? clamp(state.targetTiltDeg - dy * 0.16, AERIAL_MIN_TILT_DEG, AERIAL_MAX_TILT_DEG)
        : state.targetTiltDeg;

    return {
      ...state,
      isAutoSpinning: false,
      targetYawDeg: nextYaw,
      yawVelocity: clamp(yawDelta / safeDt, -260, 260),
      targetTiltDeg: nextTilt,
    };
  }

  // In Isometric / Inspect / Endzone:
  // When zoomed in meaningfully, drag pans across the close-up stadium;
  // at resting zoom (<= 1.18x), horizontal drag smoothly orbits 3D camera yaw within safe bounds.
  if (state.targetZoom > 1.18 || camera === 'endzone') {
    const nextPan = clampPanForZoom(
      state.targetPanX + dx,
      state.targetPanY + dy,
      state.targetZoom,
      viewportWidth,
      viewportHeight
    );
    return {
      ...state,
      isAutoSpinning: false,
      targetPanX: nextPan.panX,
      targetPanY: nextPan.panY,
    };
  }

  const yawDelta = dx * 0.24;
  const nextYaw = clamp(
    state.targetYawDeg + yawDelta,
    -ISOMETRIC_MAX_YAW_DEG,
    ISOMETRIC_MAX_YAW_DEG
  );
  return {
    ...state,
    isAutoSpinning: false,
    targetYawDeg: nextYaw,
    yawVelocity: clamp(yawDelta / safeDt, -140, 140),
  };
}

/**
 * Toggles the signature animated Zoom-In + 360° Stadium Flyaround.
 * Entering starts a smooth animated zoom & continuous 360° orbit;
 * exiting smoothly springs back to neutral Broadcast resting view.
 */
export function toggleAerial360Spin(state: StadiumOrbitState): StadiumOrbitState {
  if (state.mode === 'aerial360' && state.isAutoSpinning) {
    return resetOrbitState(state);
  }
  return {
    ...state,
    mode: 'aerial360',
    isAutoSpinning: true,
    targetZoom: Math.max(state.targetZoom, AERIAL_SPIN_ZOOM),
    targetTiltDeg:
      state.mode === 'aerial360' && state.targetTiltDeg >= AERIAL_MIN_TILT_DEG
        ? state.targetTiltDeg
        : AERIAL_DEFAULT_TILT_DEG,
    targetPanX: 0,
    targetPanY: 0,
    yawVelocity: 0,
  };
}

/**
 * Smoothly springs zoom, rotation, tilt, and pan back to neutral resting pose.
 */
export function resetOrbitState(state: StadiumOrbitState): StadiumOrbitState {
  const exitingAerial = state.mode === 'aerial360';
  return {
    ...state,
    mode: 'standard',
    targetZoom: MIN_ZOOM,
    yawDeg: exitingAerial ? 0 : state.yawDeg,
    targetYawDeg: 0,
    yawVelocity: 0,
    tiltDeg: exitingAerial ? 0 : state.tiltDeg,
    targetTiltDeg: 0,
    targetPanX: 0,
    targetPanY: 0,
    isAutoSpinning: false,
    isInteracting: false,
  };
}

/**
 * Snaps rubber-banded zoom & pan targets into valid resting limits upon gesture release.
 */
export function releaseOrbitInteraction(
  state: StadiumOrbitState,
  viewportWidth: number,
  viewportHeight: number
): StadiumOrbitState {
  const settledZoom = clampZoom(state.targetZoom, false);
  const clampedPan = clampPanForZoom(
    state.targetPanX,
    state.targetPanY,
    settledZoom,
    viewportWidth,
    viewportHeight
  );
  return {
    ...state,
    isInteracting: false,
    targetZoom: settledZoom,
    targetPanX: settledZoom <= 1.01 ? 0 : clampedPan.panX,
    targetPanY: settledZoom <= 1.01 ? 0 : clampedPan.panY,
  };
}

/**
 * Returns true if the camera is currently zoomed, spun, panned, or in 360° orbit mode.
 */
export function isOrbitModified(state: StadiumOrbitState): boolean {
  return (
    state.mode === 'aerial360' ||
    state.isAutoSpinning ||
    state.zoom > 1.03 ||
    state.targetZoom > 1.03 ||
    Math.abs(state.yawDeg) > 1.0 ||
    Math.abs(state.targetYawDeg) > 1.0 ||
    Math.abs(state.panX) > 2 ||
    Math.abs(state.panY) > 2
  );
}

/**
 * Advances spring interpolation, inertia momentum, and auto-spin by `dtMs`.
 * Returns `isSettled: true` when no further animation frames are needed (0% idle CPU).
 */
export function stepOrbitAnimation(
  state: StadiumOrbitState,
  dtMs: number,
  viewportWidth: number,
  viewportHeight: number
): OrbitStepResult {
  const dt = clamp(dtMs, 1, 64) / 1000;
  let targetYaw = state.targetYawDeg;
  let yawVel = state.yawVelocity;

  if (state.isAutoSpinning && !state.isInteracting) {
    targetYaw += AUTO_SPIN_DEG_PER_SEC * dt;
    yawVel = 0;
  } else if (!state.isInteracting && Math.abs(yawVel) > 0.4) {
    targetYaw += yawVel * dt;
    yawVel *= Math.exp(-5.4 * dt);
    if (state.mode === 'standard') {
      if (targetYaw > ISOMETRIC_MAX_YAW_DEG) {
        targetYaw = ISOMETRIC_MAX_YAW_DEG;
        yawVel = 0;
      } else if (targetYaw < -ISOMETRIC_MAX_YAW_DEG) {
        targetYaw = -ISOMETRIC_MAX_YAW_DEG;
        yawVel = 0;
      }
    }
  } else if (!state.isInteracting) {
    yawVel = 0;
  }

  // Smooth critically-damped exponential approach (faster while dragging, silky spring on release)
  const springRate = state.isInteracting ? 22 : 10.5;
  const alpha = 1 - Math.exp(-springRate * dt);

  const nextZoom = state.zoom + (state.targetZoom - state.zoom) * alpha;
  const nextYaw = state.yawDeg + (targetYaw - state.yawDeg) * alpha;
  const nextTilt = state.tiltDeg + (state.targetTiltDeg - state.tiltDeg) * alpha;
  const clampedTargetPan = clampPanForZoom(
    state.targetPanX,
    state.targetPanY,
    Math.max(1, state.targetZoom),
    viewportWidth,
    viewportHeight
  );
  const nextPanX = state.panX + (clampedTargetPan.panX - state.panX) * alpha;
  const nextPanY = state.panY + (clampedTargetPan.panY - state.panY) * alpha;

  const isClose =
    Math.abs(nextZoom - state.targetZoom) < 0.0015 &&
    Math.abs(nextYaw - targetYaw) < 0.05 &&
    Math.abs(nextTilt - state.targetTiltDeg) < 0.05 &&
    Math.abs(nextPanX - clampedTargetPan.panX) < 0.25 &&
    Math.abs(nextPanY - clampedTargetPan.panY) < 0.25 &&
    Math.abs(yawVel) < 0.4 &&
    !state.isAutoSpinning &&
    !state.isInteracting;

  if (isClose) {
    // Keep yaw bounded cleanly in [0, 360) when settling in aerial360 or exact 0 in standard
    const finalYaw =
      state.mode === 'standard' && Math.abs(targetYaw) < 0.1
        ? 0
        : targetYaw;
    return {
      isSettled: true,
      nextState: {
        ...state,
        zoom: state.targetZoom,
        yawDeg: finalYaw,
        targetYawDeg: finalYaw,
        yawVelocity: 0,
        tiltDeg: state.targetTiltDeg,
        panX: clampedTargetPan.panX,
        panY: clampedTargetPan.panY,
        targetPanX: clampedTargetPan.panX,
        targetPanY: clampedTargetPan.panY,
      },
    };
  }

  return {
    isSettled: false,
    nextState: {
      ...state,
      zoom: nextZoom,
      yawDeg: nextYaw,
      targetYawDeg: targetYaw,
      yawVelocity: yawVel,
      tiltDeg: nextTilt,
      panX: nextPanX,
      panY: nextPanY,
      targetPanX: clampedTargetPan.panX,
      targetPanY: clampedTargetPan.panY,
    },
  };
}
