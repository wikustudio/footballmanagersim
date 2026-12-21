/**
 * Pure, skippable Micro-Cinematic Camera Controller for peak 3D Stadium moments:
 *  - Goal Celebration Push: subtle +11% zoom-in & gentle focus shift toward the scoring goal
 *    for ~1.8s, smoothly returning to the user's exact camera pose.
 *  - Stadium Expansion Reveal: celebratory ~2.2s gentle zoom-out/settle showcasing newly
 *    expanded stands.
 *  - Instant User Override: calling `cancelMicroCinematic` (bound to OrbitControls 'start')
 *    immediately hands 100% control back to the user with zero fighting or snapping.
 *
 * Zero Three.js or DOM dependencies for fast, deterministic `node:test` verification.
 */

export type MicroCinematicKind = 'none' | 'goal' | 'expansion';

export interface MicroCinematicState {
  kind: MicroCinematicKind;
  elapsed: number;
  duration: number;
  baseZoom: number;
  baseTargetX: number;
  baseTargetY: number;
  baseTargetZ: number;
  goalFocusX: number;
  zoomDelta: number;
  currentZoomOffset: number;
  currentTargetOffsetX: number;
  currentOrbitYawOffset: number;
}

export interface MicroCinematicStepResult {
  active: boolean;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  yawDeltaRad: number;
}

export function createMicroCinematicState(): MicroCinematicState {
  return {
    kind: 'none',
    elapsed: 0,
    duration: 0,
    baseZoom: 1,
    baseTargetX: 0,
    baseTargetY: 1,
    baseTargetZ: 0,
    goalFocusX: 0,
    zoomDelta: 0,
    currentZoomOffset: 0,
    currentTargetOffsetX: 0,
    currentOrbitYawOffset: 0,
  };
}

export function triggerGoalCinematic(
  state: MicroCinematicState,
  params: {
    baseZoom: number;
    baseTargetX: number;
    baseTargetY: number;
    baseTargetZ: number;
    scoringGoalX: number;
  }
): void {
  state.kind = 'goal';
  state.elapsed = 0;
  state.duration = 1.85;
  state.baseZoom = params.baseZoom;
  state.baseTargetX = params.baseTargetX;
  state.baseTargetY = params.baseTargetY;
  state.baseTargetZ = params.baseTargetZ;
  // Subtle 20% pan toward the scoring goal so the whole pitch stays readable
  state.goalFocusX = params.scoringGoalX * 0.22;
  state.zoomDelta = Math.min(0.16, Math.max(0.08, params.baseZoom * 0.11));
  state.currentZoomOffset = 0;
  state.currentTargetOffsetX = 0;
  state.currentOrbitYawOffset = 0;
}

export function triggerExpansionCinematic(
  state: MicroCinematicState,
  params: {
    baseZoom: number;
    baseTargetX: number;
    baseTargetY: number;
    baseTargetZ: number;
  }
): void {
  state.kind = 'expansion';
  state.elapsed = 0;
  state.duration = 2.2;
  state.baseZoom = params.baseZoom;
  state.baseTargetX = params.baseTargetX;
  state.baseTargetY = params.baseTargetY;
  state.baseTargetZ = params.baseTargetZ;
  state.goalFocusX = 0;
  state.zoomDelta = -Math.min(0.11, params.baseZoom * 0.08);
  state.currentZoomOffset = 0;
  state.currentTargetOffsetX = 0;
  state.currentOrbitYawOffset = 0;
}

export function cancelMicroCinematic(state: MicroCinematicState): void {
  state.kind = 'none';
  state.elapsed = 0;
  state.duration = 0;
  state.currentZoomOffset = 0;
  state.currentTargetOffsetX = 0;
  state.currentOrbitYawOffset = 0;
}

/**
 * Advances active micro-cinematic by `dt` seconds using smooth bell-curve envelope
 * and exponential damping so transitions are buttery smooth at any frame rate.
 */
export function stepMicroCinematic(
  state: MicroCinematicState,
  dt: number
): MicroCinematicStepResult {
  if (state.kind === 'none' || state.duration <= 0) {
    return {
      active: false,
      zoom: state.baseZoom,
      targetX: state.baseTargetX,
      targetY: state.baseTargetY,
      targetZ: state.baseTargetZ,
      yawDeltaRad: 0,
    };
  }

  state.elapsed += Math.max(0, Math.min(0.08, dt));
  const progress = Math.min(1, state.elapsed / state.duration);
  // Smooth bell curve: 0 at start, peaks smoothly at ~45%, returns cleanly to 0 at end
  const envelope = Math.sin(progress * Math.PI);
  const smoothEnv = envelope * envelope * (3 - 2 * envelope);
  const alpha = 1 - Math.exp(-Math.max(0.001, dt) * 8.5);

  const desiredZoomOffset = state.zoomDelta * smoothEnv;
  const desiredTargetX = state.goalFocusX * smoothEnv;

  state.currentZoomOffset += (desiredZoomOffset - state.currentZoomOffset) * alpha;
  state.currentTargetOffsetX += (desiredTargetX - state.currentTargetOffsetX) * alpha;

  const yawDeltaRad =
    state.kind === 'expansion' ? Math.sin(progress * Math.PI) * dt * 0.24 : 0;

  if (progress >= 1) {
    const finalZoom = state.baseZoom;
    const finalX = state.baseTargetX;
    const finalY = state.baseTargetY;
    const finalZ = state.baseTargetZ;
    cancelMicroCinematic(state);
    return {
      active: false,
      zoom: finalZoom,
      targetX: finalX,
      targetY: finalY,
      targetZ: finalZ,
      yawDeltaRad: 0,
    };
  }

  return {
    active: true,
    zoom: Math.max(0.55, state.baseZoom + state.currentZoomOffset),
    targetX: state.baseTargetX + state.currentTargetOffsetX,
    targetY: state.baseTargetY,
    targetZ: state.baseTargetZ,
    yawDeltaRad,
  };
}
