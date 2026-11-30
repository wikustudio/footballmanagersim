import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMatch3DSimState,
  stepMatch3DSimulation,
} from './match3DSimEngine';

test('continuous 3D match simulation produces fluid passing, player movement, facing rotation, and zero NaNs', () => {
  const sim = createMatch3DSimState();
  const actionsSeen = new Set<string>();
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;

  let totalBallTravel = 0;
  let prevBallX = 0;
  let prevBallZ = 0;
  let maxBallY = 0;
  let maxPlayerSpeed = 0;
  let facingChanges = 0;
  let prevHomeFacing = 0;

  for (let step = 0; step < 320; step++) {
    const dt = 0.033;
    const elapsedSec = step * dt;
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec,
      pitchHalfX,
      pitchHalfZ,
      tacticLabel: 'Gegenpress',
      matchPhase: step > 180 && step < 210 ? 'shot' : 'buildup',
      subTick: Math.floor(step / 12),
      isLive: true,
    });
    actionsSeen.add(sim.actionKind);

    if (step > 1) {
      totalBallTravel += Math.hypot(sim.ball.x - prevBallX, sim.ball.z - prevBallZ);
      if (Math.abs(sim.home[7].facing - prevHomeFacing) > 0.02) {
        facingChanges++;
      }
    }
    prevBallX = sim.ball.x;
    prevBallZ = sim.ball.z;
    prevHomeFacing = sim.home[7].facing;
    maxBallY = Math.max(maxBallY, sim.ball.y);

    assert.ok(Number.isFinite(sim.ball.x) && Number.isFinite(sim.ball.y) && Number.isFinite(sim.ball.z));
    for (let i = 0; i < 11; i++) {
      const hp = sim.home[i];
      const ap = sim.away[i];
      assert.ok(Number.isFinite(hp.x) && Number.isFinite(hp.z) && Number.isFinite(hp.facing));
      assert.ok(Number.isFinite(ap.x) && Number.isFinite(ap.z) && Number.isFinite(ap.facing));
      assert.ok(Math.abs(hp.x) <= pitchHalfX + 1.5, 'Home player stays inside pitch bounds');
      assert.ok(Math.abs(ap.x) <= pitchHalfX + 1.5, 'Away player stays inside pitch bounds');
      maxPlayerSpeed = Math.max(maxPlayerSpeed, hp.speed, ap.speed);
    }
    assert.ok(Number.isFinite(sim.referee.x) && Number.isFinite(sim.referee.z));
  }

  assert.ok(totalBallTravel > 35, `Expected lively ball circulation across pitch (got ${totalBallTravel.toFixed(1)})`);
  assert.ok(maxBallY > 0.45, `Expected lofted passes/crosses/shots off the turf (maxY=${maxBallY.toFixed(2)})`);
  assert.ok(maxPlayerSpeed > 2.0, `Expected players sprinting dynamically (maxSpeed=${maxPlayerSpeed.toFixed(2)})`);
  assert.ok(facingChanges > 15, `Expected players turning toward play/velocity (facingChanges=${facingChanges})`);
  assert.ok(actionsSeen.size >= 2, `Expected varied football play actions (saw: ${Array.from(actionsSeen).join(', ')})`);
});

test('live goal event triggers shot on goal, net ripple, goalkeeper dive, and goal celebration', () => {
  const sim = createMatch3DSimState();
  let sawShot = false;
  let sawDive = false;
  let sawNetRipple = false;
  let sawCelebration = false;

  for (let step = 0; step < 160; step++) {
    const dt = 0.033;
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec: step * dt,
      pitchHalfX: 14.0,
      pitchHalfZ: 9.2,
      tacticLabel: 'Total Football',
      matchPhase: step >= 10 && step <= 30 ? 'goal' : 'buildup',
      subTick: step >= 10 ? 5 : 1,
      isLive: true,
      outcome: {
        matchday: 4,
        opponentId: 2,
        opponentName: 'Rival FC',
        result: 'W',
        userGoals: 2,
        oppGoals: 1,
        isHome: true,
      } as Parameters<typeof stepMatch3DSimulation>[1]['outcome'],
    });
    if (sim.actionKind === 'shot_on_goal') sawShot = true;
    if (sim.away[0].diveBlend > 0.2 || sim.home[0].diveBlend > 0.2) sawDive = true;
    if (sim.goalNetRippleTimer > 0) sawNetRipple = true;
    if (sim.celebrationTimer > 0 && sim.home[sim.scorerIndex].armsUp > 0.3) sawCelebration = true;
  }

  assert.ok(sawShot, 'Goal trigger must launch a shot on goal');
  assert.ok(sawDive, 'Defending goalkeeper must dive on goal shot');
  assert.ok(sawNetRipple, 'Goal impact must ripple the goal net');
  assert.ok(sawCelebration, 'Scorer must celebrate with arms raised after scoring');
});

test('extended 3D live simulation produces rich football play diversity including transitions and set pieces', () => {
  const sim = createMatch3DSimState();
  const actionsSeen = new Set<string>();
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;

  for (let step = 0; step < 1800; step++) {
    const dt = 0.033;
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec: step * dt,
      pitchHalfX,
      pitchHalfZ,
      tacticLabel: step % 600 < 300 ? 'Tiki-Taka' : 'Counter-Attack',
      matchPhase: step % 240 > 210 ? 'shot' : 'buildup',
      subTick: Math.floor(step / 14),
      isLive: true,
    });
    actionsSeen.add(sim.actionKind);
    assert.ok(Number.isFinite(sim.ball.x) && Number.isFinite(sim.ball.y) && Number.isFinite(sim.ball.z));
    for (let i = 0; i < 11; i++) {
      assert.ok(Math.abs(sim.home[i].x) <= pitchHalfX + 1.5, 'Home player stays inside pitch bounds');
      assert.ok(Math.abs(sim.away[i].x) <= pitchHalfX + 1.5, 'Away player stays inside pitch bounds');
    }
  }

  assert.ok(
    actionsSeen.size >= 6,
    `Expected >= 6 diverse football play types over live match, saw ${actionsSeen.size}: ${Array.from(actionsSeen).join(', ')}`
  );
  const hasAdvancedPlay =
    actionsSeen.has('counter_attack') ||
    actionsSeen.has('long_switch') ||
    actionsSeen.has('one_two_pass') ||
    actionsSeen.has('corner_kick') ||
    actionsSeen.has('free_kick') ||
    actionsSeen.has('cutback_cross') ||
    actionsSeen.has('long_shot');
  assert.ok(
    hasAdvancedPlay,
    `Expected advanced play diversity (counters, switches, 1-2s, set pieces, cutbacks), saw: ${Array.from(actionsSeen).join(', ')}`
  );
});

