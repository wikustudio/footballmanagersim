import type { CameraAngle } from '../types';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface OrthoPresetLike {
  pos: Vec3Tuple;
  target: Vec3Tuple;
  zoom: number;
}

export interface PerspPresetLike {
  pos: Vec3Tuple;
  target: Vec3Tuple;
}

export interface PersistedStadiumCameraPose {
  /** Whether the user has explicitly zoomed, orbited, or enabled auto-spin since last Reset View */
  userModified: boolean;
  /** User's chosen zoom relative to the stadium's default ortho preset zoom (1.0 = default) */
  orthoZoomMultiplier: number;
  /** Unit direction vector from target -> camera for orthographic view */
  orthoDir: Vec3Tuple;
  /** Orbit radius normalized by frustumScale for orthographic view */
  orthoNormDist: number;
  /** Target offset relative to preset target for orthographic view */
  orthoTargetOffset: Vec3Tuple;
  /** Unit direction vector from target -> camera for perspective endzone view */
  perspDir: Vec3Tuple;
  /** Distance multiplier relative to the default perspective preset distance (1.0 = default) */
  perspDistMultiplier: number;
  /** Whether 360° auto-spin is active */
  autoSpin: boolean;
  /** Last active camera angle when pose was saved */
  cameraAngle: CameraAngle;
}

export interface ResolvedCameraSwapPose {
  orthoPos: Vec3Tuple;
  orthoTarget: Vec3Tuple;
  orthoZoom: number;
  perspPos: Vec3Tuple;
  perspTarget: Vec3Tuple;
  autoSpin: boolean;
}

const ORTHO_MIN_ZOOM = 0.52;
const ORTHO_MAX_ZOOM = 2.8;

/**
 * Module-scoped session store keyed by view context ('matchday' | 'venue')
 * so camera zoom & orbit settings persist across Home <-> Away fixture swaps,
 * tab switches, and season transitions until the user explicitly resets the view.
 */
const persistedCameraByContext = new Map<string, PersistedStadiumCameraPose>();

export function getPersistedStadiumCameraPose(
  contextKey: string
): PersistedStadiumCameraPose | null {
  const existing = persistedCameraByContext.get(contextKey);
  if (!existing) return null;
  return {
    ...existing,
    orthoDir: { ...existing.orthoDir },
    orthoTargetOffset: { ...existing.orthoTargetOffset },
    perspDir: { ...existing.perspDir },
  };
}

export function setPersistedStadiumCameraPose(
  contextKey: string,
  pose: PersistedStadiumCameraPose
): void {
  persistedCameraByContext.set(contextKey, {
    ...pose,
    orthoDir: { ...pose.orthoDir },
    orthoTargetOffset: { ...pose.orthoTargetOffset },
    perspDir: { ...pose.perspDir },
  });
}

export function clearPersistedStadiumCameraPose(contextKey: string): void {
  persistedCameraByContext.delete(contextKey);
}

export function clearAllPersistedStadiumCameraPoses(): void {
  persistedCameraByContext.clear();
}

function isFiniteVec3(v: Vec3Tuple | null | undefined): v is Vec3Tuple {
  return Boolean(
    v &&
      Number.isFinite(v.x) &&
      Number.isFinite(v.y) &&
      Number.isFinite(v.z)
  );
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function vecLen(v: Vec3Tuple): number {
  return Math.hypot(v.x, v.y, v.z);
}

function subVec(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function addVec(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function normalizeVec(v: Vec3Tuple, fallback: Vec3Tuple): Vec3Tuple {
  if (!isFiniteVec3(v)) return { ...fallback };
  const len = vecLen(v);
  if (!Number.isFinite(len) || len < 1e-5) return { ...fallback };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Captures the live camera pose normalized against the active stadium's frustumScale and preset,
 * so the exact visual framing & zoom level transfer seamlessly to any other stadium size (1k–150k).
 */
export function captureNormalizedCameraPose(params: {
  orthoPos: Vec3Tuple;
  orthoTarget: Vec3Tuple;
  orthoZoom: number;
  orthoPreset: OrthoPresetLike;
  perspPos: Vec3Tuple;
  perspTarget: Vec3Tuple;
  perspPreset: PerspPresetLike;
  frustumScale: number;
  autoSpin: boolean;
  cameraAngle: CameraAngle;
  userModified: boolean;
}): PersistedStadiumCameraPose {
  const safeScale = Number.isFinite(params.frustumScale) ? Math.max(0.4, params.frustumScale) : 1;
  const safeOrthoPos = isFiniteVec3(params.orthoPos) ? params.orthoPos : params.orthoPreset.pos;
  const safeOrthoTarget = isFiniteVec3(params.orthoTarget) ? params.orthoTarget : params.orthoPreset.target;
  const orthoOffset = subVec(safeOrthoPos, safeOrthoTarget);
  const orthoDefaultOffset = subVec(params.orthoPreset.pos, params.orthoPreset.target);
  const orthoDist = clamp(vecLen(orthoOffset), 4, 240);
  const orthoDir = normalizeVec(orthoOffset, normalizeVec(orthoDefaultOffset, { x: -0.25, y: 0.65, z: 0.71 }));
  const orthoZoomMultiplier = clamp(
    (Number.isFinite(params.orthoZoom) ? params.orthoZoom : params.orthoPreset.zoom) /
      Math.max(0.2, params.orthoPreset.zoom),
    0.3,
    3.5
  );

  const safePerspPos = isFiniteVec3(params.perspPos) ? params.perspPos : params.perspPreset.pos;
  const safePerspTarget = isFiniteVec3(params.perspTarget) ? params.perspTarget : params.perspPreset.target;
  const perspOffset = subVec(safePerspPos, safePerspTarget);
  const perspDefaultOffset = subVec(params.perspPreset.pos, params.perspPreset.target);
  const perspDefaultDist = Math.max(8, vecLen(perspDefaultOffset));
  const perspDist = clamp(vecLen(perspOffset), 8, 240);
  const perspDir = normalizeVec(perspOffset, normalizeVec(perspDefaultOffset, { x: -0.92, y: 0.3, z: 0.24 }));
  const perspDistMultiplier = clamp(perspDist / perspDefaultDist, 0.35, 3.0);

  const rawTargetOffset = subVec(safeOrthoTarget, params.orthoPreset.target);
  const orthoTargetOffset: Vec3Tuple = {
    x: clamp(rawTargetOffset.x, -20, 20),
    y: clamp(rawTargetOffset.y, -10, 10),
    z: clamp(rawTargetOffset.z, -20, 20),
  };

  return {
    userModified: params.userModified,
    orthoZoomMultiplier,
    orthoDir,
    orthoNormDist: clamp(orthoDist / safeScale, 12, 140),
    orthoTargetOffset,
    perspDir,
    perspDistMultiplier,
    autoSpin: params.autoSpin,
    cameraAngle: params.cameraAngle,
  };
}

/**
 * Resolves the target Orthographic & Perspective camera poses when swapping stadiums
 * (e.g. Home <-> Away matchday swaps during live simulation, or stadium upgrades/style changes).
 *
 * - If the user has NOT modified the camera, cleanly frames the new stadium's default preset.
 * - If the user HAS zoomed, orbited, or toggled auto-spin, preserves their exact zoom level,
 *   orbit angle, and spin state scaled proportionally to the new stadium's footprint.
 */
export function resolveCameraPoseForStadiumSwap(params: {
  savedPose: PersistedStadiumCameraPose | null;
  nextOrthoPreset: OrthoPresetLike;
  nextPerspPreset: PerspPresetLike;
  nextFrustumScale: number;
  minZoom?: number;
  maxZoom?: number;
  perspMinDistance?: number;
  perspMaxDistance?: number;
}): ResolvedCameraSwapPose {
  const minZoom = params.minZoom ?? ORTHO_MIN_ZOOM;
  const maxZoom = params.maxZoom ?? ORTHO_MAX_ZOOM;
  const minDist = params.perspMinDistance ?? 12;
  const maxDist = params.perspMaxDistance ?? 80;
  const { savedPose, nextOrthoPreset, nextPerspPreset } = params;

  const fallbackDefault = (): ResolvedCameraSwapPose => ({
    orthoPos: { ...nextOrthoPreset.pos },
    orthoTarget: { ...nextOrthoPreset.target },
    orthoZoom: clamp(nextOrthoPreset.zoom, minZoom, maxZoom),
    perspPos: { ...nextPerspPreset.pos },
    perspTarget: { ...nextPerspPreset.target },
    autoSpin: false,
  });

  if (
    !savedPose ||
    !savedPose.userModified ||
    !isFiniteVec3(savedPose.orthoDir) ||
    !isFiniteVec3(savedPose.orthoTargetOffset) ||
    !isFiniteVec3(savedPose.perspDir) ||
    !Number.isFinite(savedPose.orthoZoomMultiplier) ||
    !Number.isFinite(savedPose.orthoNormDist) ||
    !Number.isFinite(savedPose.perspDistMultiplier)
  ) {
    return fallbackDefault();
  }

  const safeScale = Number.isFinite(params.nextFrustumScale) ? Math.max(0.4, params.nextFrustumScale) : 1;
  const clampedOffset: Vec3Tuple = {
    x: clamp(savedPose.orthoTargetOffset.x, -20, 20),
    y: clamp(savedPose.orthoTargetOffset.y, -10, 10),
    z: clamp(savedPose.orthoTargetOffset.z, -20, 20),
  };
  const orthoTarget = addVec(nextOrthoPreset.target, clampedOffset);
  const safeOrthoDir = normalizeVec(savedPose.orthoDir, { x: -0.25, y: 0.65, z: 0.71 });
  const orthoDist = clamp(savedPose.orthoNormDist * safeScale, 12, 180);
  const orthoPos: Vec3Tuple = {
    x: orthoTarget.x + safeOrthoDir.x * orthoDist,
    y: Math.max(2, orthoTarget.y + safeOrthoDir.y * orthoDist),
    z: orthoTarget.z + safeOrthoDir.z * orthoDist,
  };
  const orthoZoom = clamp(nextOrthoPreset.zoom * savedPose.orthoZoomMultiplier, minZoom, maxZoom);

  const nextPerspDefaultDist = Math.max(
    minDist,
    vecLen(subVec(nextPerspPreset.pos, nextPerspPreset.target))
  );
  const perspDist = clamp(nextPerspDefaultDist * savedPose.perspDistMultiplier, minDist, maxDist);
  const perspTarget = { ...nextPerspPreset.target };
  const safePerspDir = normalizeVec(savedPose.perspDir, { x: -0.92, y: 0.3, z: 0.24 });
  const perspPos: Vec3Tuple = {
    x: perspTarget.x + safePerspDir.x * perspDist,
    y: Math.max(2.5, perspTarget.y + safePerspDir.y * perspDist),
    z: perspTarget.z + safePerspDir.z * perspDist,
  };

  if (!isFiniteVec3(orthoPos) || !isFiniteVec3(orthoTarget) || !isFiniteVec3(perspPos) || !Number.isFinite(orthoZoom)) {
    return fallbackDefault();
  }

  return {
    orthoPos,
    orthoTarget,
    orthoZoom,
    perspPos,
    perspTarget,
    autoSpin: savedPose.autoSpin,
  };
}

/**
 * Computes the target zoom when switching between Orthographic camera angle presets
 * (Broadcast / Top-Down / Inspection): preserves the user's current zoom multiplier
 * instead of snapping back to 1.0x.
 */
export function resolvePresetSwitchOrthoZoom(params: {
  nextPresetZoom: number;
  userZoomMultiplier: number;
  userModified: boolean;
  minZoom?: number;
  maxZoom?: number;
}): number {
  const minZoom = params.minZoom ?? ORTHO_MIN_ZOOM;
  const maxZoom = params.maxZoom ?? ORTHO_MAX_ZOOM;
  const mult = params.userModified ? params.userZoomMultiplier : 1;
  return clamp(params.nextPresetZoom * mult, minZoom, maxZoom);
}
