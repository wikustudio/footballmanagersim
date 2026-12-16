import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type ArticulatedLegPose,
  buildGoalNetGeometryBuffers,
  computeArticulatedLegGait,
  deformGoalNetRipple,
} from './match3DVisualRig';

function blankPose(): ArticulatedLegPose {
  return {
    leftHipX: 0,
    leftKneeX: 0,
    rightHipX: 0,
    rightKneeX: 0,
    leftArmX: 0,
    rightArmX: 0,
    torsoTwistY: 0,
    runBob: 0,
    sprintLean: 0,
  };
}

test('articulated leg gait stays calm at rest and produces natural non-hyperextending knee flexion while sprinting', () => {
  const pose = blankPose();

  // At rest (speed = 0): zero leg/arm/bob movement
  computeArticulatedLegGait(1.23, 0, 0, 0, pose);
  assert.equal(pose.leftHipX, 0);
  assert.equal(pose.leftKneeX, 0);
  assert.equal(pose.rightHipX, 0);
  assert.equal(pose.rightKneeX, 0);
  assert.equal(pose.runBob, 0);

  // Full sprint cycle across 64 phase samples
  let maxLeftKnee = 0;
  let maxRightKnee = 0;
  let minLeftHip = Infinity;
  let maxLeftHip = -Infinity;
  for (let i = 0; i < 64; i++) {
    const phase = (i / 64) * Math.PI * 2;
    computeArticulatedLegGait(phase, 6.2, 0, 0, pose);
    assert.ok(pose.leftKneeX >= 0, `Left knee must never hyperextend forward (got ${pose.leftKneeX})`);
    assert.ok(pose.rightKneeX >= 0, `Right knee must never hyperextend forward (got ${pose.rightKneeX})`);
    maxLeftKnee = Math.max(maxLeftKnee, pose.leftKneeX);
    maxRightKnee = Math.max(maxRightKnee, pose.rightKneeX);
    minLeftHip = Math.min(minLeftHip, pose.leftHipX);
    maxLeftHip = Math.max(maxLeftHip, pose.leftHipX);
  }

  assert.ok(maxLeftKnee > 0.65 && maxRightKnee > 0.65, `Expected realistic running knee bend (L=${maxLeftKnee.toFixed(2)}, R=${maxRightKnee.toFixed(2)})`);
  assert.ok(minLeftHip < -0.6 && maxLeftHip > 0.45, `Expected full athletic hip swing range (${minLeftHip.toFixed(2)}..${maxLeftHip.toFixed(2)})`);
});

test('two-stage football kick cocks the kicking leg back during wind-up then whips forward with straightening knee', () => {
  const windup = computeArticulatedLegGait(0, 3.0, 0.34, 0, blankPose());
  const strike = computeArticulatedLegGait(0, 3.0, 0.20, 0, blankPose());

  assert.ok(windup.rightHipX > 0.25, `Wind-up should pull kicking thigh back (+X), got ${windup.rightHipX}`);
  assert.ok(windup.rightKneeX > 0.75, `Wind-up should deeply cock kicking knee, got ${windup.rightKneeX}`);
  assert.ok(strike.rightHipX < -0.55, `Strike should whip kicking leg forward (-X), got ${strike.rightHipX}`);
  assert.ok(strike.rightKneeX < windup.rightKneeX * 0.45, `Knee should snap straighter at strike (${strike.rightKneeX} vs ${windup.rightKneeX})`);
  assert.ok(strike.leftKneeX > 0.12, `Plant leg should bend for stability during kick (got ${strike.leftKneeX})`);
});

test('open-front goal net geometry keeps frame edges pinned and billows realistically outward on goals', () => {
  for (const xSign of [-1, 1] as const) {
    const net = buildGoalNetGeometryBuffers(3.5, 1.54, 0.94, 1.48, xSign);
    assert.ok(net.vertexCount > 100, 'Goal net should be smoothly subdivided for wave ripples');
    assert.ok(net.indices.length > 300, 'Goal net should contain indexed 4-panel mesh triangles');

    // Every vertex must sit on or behind the goal line (x * xSign >= -0.001)
    let pinnedCount = 0;
    let pocketCount = 0;
    for (let i = 0; i < net.vertexCount; i++) {
      const x = net.basePositions[i * 3];
      const y = net.basePositions[i * 3 + 1];
      const z = net.basePositions[i * 3 + 2];
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
      assert.ok(x * xSign >= -0.01, `Net vertex must stay behind goal line (x=${x}, xSign=${xSign})`);
      if (net.pinWeights[i] <= 0.0001) pinnedCount++;
      if (net.pinWeights[i] >= 0.7) pocketCount++;
    }
    assert.ok(pinnedCount > 20, 'Frame attachment edges must be strictly pinned');
    assert.ok(pocketCount > 20, 'Back net pocket must have responsive ripple weights');

    // Trigger goal impact ripple
    deformGoalNetRipple(net.positions, net.basePositions, net.pinWeights, xSign, 1.25, 0.95, 0.2);
    let maxOutwardBulge = 0;
    for (let i = 0; i < net.vertexCount; i++) {
      const i3 = i * 3;
      const dx = net.positions[i3] - net.basePositions[i3];
      const dy = net.positions[i3 + 1] - net.basePositions[i3 + 1];
      const dz = net.positions[i3 + 2] - net.basePositions[i3 + 2];
      if (net.pinWeights[i] <= 0.0001) {
        assert.equal(dx, 0, 'Pinned frame edge must not detach during ripple');
        assert.equal(dy, 0, 'Pinned frame edge must not detach during ripple');
        assert.equal(dz, 0, 'Pinned frame edge must not detach during ripple');
      } else {
        maxOutwardBulge = Math.max(maxOutwardBulge, dx * xSign);
      }
    }
    assert.ok(maxOutwardBulge > 0.18, `Goal ripple should billow net pocket outward (got ${maxOutwardBulge.toFixed(3)})`);

    // Restore to rest cleanly when intensity = 0
    deformGoalNetRipple(net.positions, net.basePositions, net.pinWeights, xSign, 2.0, 0, 0);
    for (let i = 0; i < net.positions.length; i++) {
      assert.equal(net.positions[i], net.basePositions[i], 'Net vertices must reset identically when ripple ends');
    }
  }
});
