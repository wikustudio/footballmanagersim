import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSculptedFanTorsoGeometry,
  createSculptedFanHeadGeometry,
  createSculptedFanLegsGeometry,
  createSculptedFanScarfGeometry,
} from './fanCharacterGeometry';
import { FAN_3D_METRICS } from './stadiumWebGLCrowd';

test('sculpted fan torso is smooth, rounded, UV-mapped into 2x2 atlas, and stays within FAN_3D_METRICS bounds', () => {
  const geo = createSculptedFanTorsoGeometry(
    FAN_3D_METRICS.torsoWidth,
    FAN_3D_METRICS.torsoHeight,
    FAN_3D_METRICS.torsoDepth
  );
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sizeW = bb.max.x - bb.min.x;
  const sizeH = bb.max.y - bb.min.y;
  const sizeD = bb.max.z - bb.min.z;

  // Must have significantly more vertices than a 24-vertex Minecraft cube
  assert.ok(geo.attributes.position.count >= 80, 'Torso should be smoothly sculpted, not a 24-vertex box');
  assert.ok(Math.abs(sizeW - FAN_3D_METRICS.torsoWidth) < 0.03, `Width mismatch: ${sizeW}`);
  assert.ok(Math.abs(sizeH - FAN_3D_METRICS.torsoHeight) < 0.01, `Height mismatch: ${sizeH}`);
  assert.ok(Math.abs(sizeD - FAN_3D_METRICS.torsoDepth) < 0.03, `Depth mismatch: ${sizeD}`);

  const uv = geo.attributes.uv;
  assert.ok(uv, 'Torso must include UV attribute for crowdTextures.torsoTex');
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    assert.ok(u >= 0 && u <= 1 && v >= 0.5 && v <= 1, `UV (${u}, ${v}) out of torso atlas top half`);
  }

  const norm = geo.attributes.normal;
  assert.ok(norm, 'Torso must compute smooth vertex normals');
  for (let i = 0; i < norm.count; i++) {
    const len = Math.hypot(norm.getX(i), norm.getY(i), norm.getZ(i));
    assert.ok(Number.isFinite(len) && len > 0.5, 'Normal must be finite and non-zero');
  }
  geo.dispose();
});

test('sculpted fan head has smooth ovoid curvature and higher detail than 6-segment low-poly sphere', () => {
  const geo = createSculptedFanHeadGeometry(FAN_3D_METRICS.headRadius);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sizeW = bb.max.x - bb.min.x;
  const sizeH = bb.max.y - bb.min.y;

  assert.ok(geo.attributes.position.count >= 120, 'Head should be smoothly rounded');
  assert.ok(sizeH > sizeW, 'Ovoid human head should be slightly taller than wide');
  assert.ok(sizeH <= FAN_3D_METRICS.headRadius * 2.16, 'Head height must stay calibrated to FAN_3D_METRICS');
  geo.dispose();
});

test('sculpted fan legs merge paired rounded legs + hips + shoes into one BufferGeometry', () => {
  const geo = createSculptedFanLegsGeometry(0.21, 0.34, 0.15);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sizeH = bb.max.y - bb.min.y;

  assert.ok(geo.attributes.position.count >= 100, 'Legs should be sculpted paired cylinders, not a single box');
  assert.ok(sizeH > 0.28 && sizeH < 0.42, `Legs height should stay calibrated, got ${sizeH}`);
  geo.dispose();
});

test('sculpted fan scarf arches softly instead of remaining a flat rigid plank', () => {
  const geo = createSculptedFanScarfGeometry(
    FAN_3D_METRICS.scarfWidth,
    FAN_3D_METRICS.scarfHeight,
    FAN_3D_METRICS.scarfDepth
  );
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  assert.ok(bb.max.y > FAN_3D_METRICS.scarfHeight * 0.65, 'Scarf center should arch softly upward');
  geo.dispose();
});
