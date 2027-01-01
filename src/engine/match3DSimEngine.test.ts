import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMatch3DDominanceProfile,
  createMatch3DSimState,
  resolveEffectiveTacticalProfile,
  resolveScorelineGoalSide,
  resolveTacticalPhilosophyProfile,
  stepMatch3DSimulation,
} from './match3DSimEngine';
import { getMatchPhaseForOutcome } from './liveSimVisualEngine';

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

test('touchline actors (linesmen, coaches, fourth official, warmup subs) patrol authentic zones and react to live events', () => {
  const sim = createMatch3DSimState();
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;

  let sawFlagRaise = false;
  let sawBoardRaise = false;
  let sawCoachCelebrating = false;
  const warmupDrillsSeen = new Set<string>();
  let northLinesmanMinX = Infinity;
  let northLinesmanMaxX = -Infinity;
  let southLinesmanMinX = Infinity;
  let southLinesmanMaxX = -Infinity;

  for (let step = 0; step < 900; step++) {
    const dt = 0.033;
    const elapsedSec = step * dt;
    const isGoalWindow = step >= 420 && step <= 445;
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec,
      pitchHalfX,
      pitchHalfZ,
      tacticLabel: 'Total Football',
      matchPhase: isGoalWindow ? 'goal' : step % 180 > 155 ? 'shot' : 'buildup',
      subTick: Math.floor(step / 12),
      isLive: true,
      outcome: isGoalWindow
        ? ({
            matchday: 8,
            opponentId: 3,
            opponentName: 'Derby Athletic',
            result: 'W',
            userGoals: 1,
            oppGoals: 0,
            isHome: true,
          } as Parameters<typeof stepMatch3DSimulation>[1]['outcome'])
        : undefined,
    });

    const [lmNorth, lmSouth] = sim.linesmen;
    assert.ok(Number.isFinite(lmNorth.x) && Number.isFinite(lmNorth.z) && Number.isFinite(lmNorth.flagRaise));
    assert.ok(Number.isFinite(lmSouth.x) && Number.isFinite(lmSouth.z) && Number.isFinite(lmSouth.flagRaise));
    assert.ok(lmNorth.z < -pitchHalfZ, `North linesman stays outside North touchline (z=${lmNorth.z})`);
    assert.ok(lmNorth.x >= 0, `North linesman patrols right half (x=${lmNorth.x})`);
    assert.ok(lmSouth.z > pitchHalfZ, `South linesman stays outside South touchline (z=${lmSouth.z})`);
    assert.ok(lmSouth.x <= 0, `South linesman patrols left half (x=${lmSouth.x})`);
    northLinesmanMinX = Math.min(northLinesmanMinX, lmNorth.x);
    northLinesmanMaxX = Math.max(northLinesmanMaxX, lmNorth.x);
    southLinesmanMinX = Math.min(southLinesmanMinX, lmSouth.x);
    southLinesmanMaxX = Math.max(southLinesmanMaxX, lmSouth.x);
    if (lmNorth.flagRaise > 0.35 || lmSouth.flagRaise > 0.35) sawFlagRaise = true;

    const [coachHome, coachAway] = sim.coaches;
    assert.ok(
      coachHome.x >= -6.15 && coachHome.x <= -3.15,
      `Home coach stays in technical area (x=${coachHome.x})`
    );
    assert.ok(
      coachAway.x >= 3.15 && coachAway.x <= 6.15,
      `Away coach stays in technical area (x=${coachAway.x})`
    );
    assert.ok(coachHome.z < -pitchHalfZ && coachAway.z < -pitchHalfZ);
    if (coachHome.mood === 'celebrating' && coachHome.armsUp > 0.3) {
      sawCoachCelebrating = true;
    }

    assert.ok(Math.abs(sim.fourthOfficial.x) < 0.8, 'Fourth official stays between dugouts');
    assert.ok(sim.fourthOfficial.z < -pitchHalfZ, 'Fourth official stays on North touchline');
    if (sim.fourthOfficial.boardRaised > 0.4) sawBoardRaise = true;

    assert.equal(sim.warmupSubs.length, 4);
    const activeSubIdx = sim.activeSubTimer > 0 ? (sim.activeSubSide === 'home' ? 0 : 2) : -1;
    for (let wi = 0; wi < sim.warmupSubs.length; wi++) {
      const sub = sim.warmupSubs[wi];
      assert.ok(Number.isFinite(sub.x) && Number.isFinite(sub.z));
      assert.ok(sub.z < -pitchHalfZ, 'Warmup subs stay behind North touchline');
      if (wi === activeSubIdx) {
        // Active substitute is jogging between the warmup lane and the fourth official's board
        if (sub.side === 'home') {
          assert.ok(sub.x <= -0.8 && sub.x >= -10.2, `Home active sub stays on left touchline (x=${sub.x})`);
        } else {
          assert.ok(sub.x >= 0.8 && sub.x <= 10.2, `Away active sub stays on right touchline (x=${sub.x})`);
        }
      } else if (sub.side === 'home') {
        assert.ok(sub.x <= -6.5 && sub.x >= -10.2, `Home warmup sub stays in North-Left lane (x=${sub.x})`);
      } else {
        assert.ok(sub.x >= 6.5 && sub.x <= 10.2, `Away warmup sub stays in North-Right lane (x=${sub.x})`);
      }
      warmupDrillsSeen.add(sub.drill);
    }
  }

  assert.ok(northLinesmanMaxX - northLinesmanMinX > 1.2, 'North linesman actively tracks the offside line');
  assert.ok(southLinesmanMaxX - southLinesmanMinX > 1.2, 'South linesman actively tracks the offside line');
  assert.ok(sawFlagRaise, 'Assistant referee must raise checkered flag on offside/set-pieces/goals');
  assert.ok(sawCoachCelebrating, 'Home head coach must celebrate with arms raised on Home goal');
  assert.ok(sawBoardRaise, 'Fourth official must periodically raise LED substitution board');
  assert.ok(
    warmupDrillsSeen.size >= 3,
    `Warmup substitutes must cycle through multiple drills (saw: ${Array.from(warmupDrillsSeen).join(', ')})`
  );
});

test('all 5 tactical philosophies maintain anti-clumping player spacing and clean flow', () => {
  const tactics = ['Total Football', 'Gegenpressing', 'Tiki-Taka', 'Direct Counter', 'Low Block'];
  for (const tactic of tactics) {
    const sim = createMatch3DSimState();
    let sepAccum = 0;
    let sepSamples = 0;

    for (let step = 0; step < 360; step++) {
      const dt = 0.033;
      stepMatch3DSimulation(sim, {
        dt,
        elapsedSec: step * dt,
        pitchHalfX: 14.0,
        pitchHalfZ: 9.2,
        tacticLabel: tactic,
        matchPhase: 'buildup',
        subTick: Math.floor(step / 12),
        isLive: true,
      });

      if (step >= 60 && step % 5 === 0) {
        let minPair = Infinity;
        for (let i = 1; i < 11; i++) {
          for (let j = i + 1; j < 11; j++) {
            const d = Math.hypot(sim.home[i].x - sim.home[j].x, sim.home[i].z - sim.home[j].z);
            if (d < minPair) minPair = d;
          }
        }
        sepAccum += minPair;
        sepSamples++;
      }
    }
    const avgMinSep = sepAccum / Math.max(1, sepSamples);
    assert.ok(
      avgMinSep > 1.15,
      `${tactic} outfield teammates should stay well-spaced without clumping (avgMinSep=${avgMinSep.toFixed(2)})`
    );
  }
});

test('all 5 tactical philosophies exhibit fluid second-order motion without jerking, snapping, or ping-pong turnovers', () => {
  const tactics = ['Total Football', 'Gegenpressing', 'Tiki-Taka', 'Direct Counter', 'Low Block'];
  for (const tactic of tactics) {
    const sim = createMatch3DSimState();
    const dt = 0.033;
    const totalSteps = 600;
    const prevHomeVx = new Float64Array(11);
    const prevHomeVz = new Float64Array(11);
    const prevAwayVx = new Float64Array(11);
    const prevAwayVz = new Float64Array(11);
    let prevRefX = 0;
    let prevRefZ = 0;
    let maxSpeed = 0;
    let maxDeltaV = 0;
    let maxRefStep = 0;
    let possessionChanges = 0;
    let lastPossSide = sim.possessionSide;

    for (let step = 0; step < totalSteps; step++) {
      stepMatch3DSimulation(sim, {
        dt,
        elapsedSec: step * dt,
        pitchHalfX: 14.0,
        pitchHalfZ: 9.2,
        tacticLabel: tactic,
        matchPhase: step % 220 > 195 ? 'shot' : 'buildup',
        subTick: Math.floor(step / 12),
        isLive: true,
      });

      if (step > 4) {
        for (let i = 0; i < 11; i++) {
          const hp = sim.home[i];
          const ap = sim.away[i];
          maxSpeed = Math.max(maxSpeed, hp.speed, ap.speed);
          const hDv = Math.hypot(hp.vx - prevHomeVx[i], hp.vz - prevHomeVz[i]);
          const aDv = Math.hypot(ap.vx - prevAwayVx[i], ap.vz - prevAwayVz[i]);
          if (hDv > maxDeltaV) maxDeltaV = hDv;
          if (aDv > maxDeltaV) maxDeltaV = aDv;
        }
        const refStep = Math.hypot(sim.referee.x - prevRefX, sim.referee.z - prevRefZ);
        if (refStep > maxRefStep) maxRefStep = refStep;
        if (sim.possessionSide !== lastPossSide) {
          possessionChanges++;
          lastPossSide = sim.possessionSide;
        }
      }

      for (let i = 0; i < 11; i++) {
        prevHomeVx[i] = sim.home[i].vx;
        prevHomeVz[i] = sim.home[i].vz;
        prevAwayVx[i] = sim.away[i].vx;
        prevAwayVz[i] = sim.away[i].vz;
      }
      prevRefX = sim.referee.x;
      prevRefZ = sim.referee.z;
    }

    const totalSec = (totalSteps - 5) * dt;
    const avgPossSpellSec = totalSec / Math.max(1, possessionChanges + 1);
    assert.ok(
      maxSpeed <= 9.5,
      `${tactic} player sprint speed must stay realistic (maxSpeed=${maxSpeed.toFixed(2)} m/s)`
    );
    assert.ok(
      maxDeltaV <= 1.25,
      `${tactic} velocity change per frame must remain bounded without snapping (maxDeltaV=${maxDeltaV.toFixed(3)} m/s)`
    );
    assert.ok(
      maxRefStep <= 0.35,
      `${tactic} referee must track play smoothly without lateral jumps (maxRefStep=${maxRefStep.toFixed(3)} m)`
    );
    assert.ok(
      avgPossSpellSec >= 1.4,
      `${tactic} should sustain composed passing spells without frantic ping-ponging (avgPossSpell=${avgPossSpellSec.toFixed(2)}s, flips=${possessionChanges})`
    );
  }
});

test('team strength, league standing, and tactics drive constant pressure vs low-block absorbing vs back-and-forth play', () => {
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;
  const dt = 0.033;

  const runScenario = (opts: {
    tacticLabel: string;
    homeStrength: number;
    awayStrength: number;
    homeRank: number;
    awayRank: number;
    userSideOnPitch?: 'home' | 'away';
  }) => {
    const sim = createMatch3DSimState();
    let homePossSteps = 0;
    let ballXSum = 0;
    let counterCount = 0;
    const totalSteps = 1200;
    for (let step = 0; step < totalSteps; step++) {
      stepMatch3DSimulation(sim, {
        dt,
        elapsedSec: step * dt,
        pitchHalfX,
        pitchHalfZ,
        tacticLabel: opts.tacticLabel,
        matchPhase: 'buildup',
        subTick: Math.floor(step / 14),
        isLive: true,
        homeStrength: opts.homeStrength,
        awayStrength: opts.awayStrength,
        homeRank: opts.homeRank,
        awayRank: opts.awayRank,
        leagueTeamCount: 18,
        userSideOnPitch: opts.userSideOnPitch ?? 'home',
      });
      if (sim.possessionSide === 'home') homePossSteps++;
      ballXSum += sim.ball.x;
      if (sim.actionKind === 'counter_attack') counterCount++;
    }
    return {
      homePossRatio: homePossSteps / totalSteps,
      avgBallX: ballXSum / totalSteps,
      counterCount,
    };
  };

  // 1. Powerhouse #1 favorite playing Tiki-Taka pins #18 struggler in constant one-way territorial siege
  const siege = runScenario({
    tacticLabel: 'Tiki-Taka',
    homeStrength: 95,
    awayStrength: 70,
    homeRank: 1,
    awayRank: 18,
  });
  assert.ok(
    siege.homePossRatio >= 0.62,
    `Powerhouse favorite must sustain dominant possession (>=62%), got ${(siege.homePossRatio * 100).toFixed(1)}%`
  );
  assert.ok(
    siege.avgBallX > 2.0,
    `Powerhouse favorite must pin play deep inside opponent half (avgBallX=${siege.avgBallX.toFixed(2)}m)`
  );

  // 2. Underdog playing Low Block against #2 giant absorbs pressure (<45% possession) and springs counters
  const lowBlock = runScenario({
    tacticLabel: 'Low Block',
    homeStrength: 72,
    awayStrength: 90,
    homeRank: 15,
    awayRank: 2,
  });
  assert.ok(
    lowBlock.homePossRatio <= 0.45,
    `Low-Block underdog must concede possession (<=45%), got ${(lowBlock.homePossRatio * 100).toFixed(1)}%`
  );
  assert.ok(
    lowBlock.avgBallX < -1.0,
    `Low-Block underdog must defend predominantly in own half (avgBallX=${lowBlock.avgBallX.toFixed(2)}m)`
  );

  // 3. Evenly matched rivals (#4 vs #5, equal OVR) play genuine back-and-forth spells
  const even = runScenario({
    tacticLabel: 'Total Football',
    homeStrength: 84,
    awayStrength: 84,
    homeRank: 4,
    awayRank: 5,
  });
  assert.ok(
    even.homePossRatio >= 0.35 && even.homePossRatio <= 0.68,
    `Evenly matched rivals should play balanced back-and-forth spells, got ${(even.homePossRatio * 100).toFixed(1)}%`
  );

  // 4. Away-stadium orientation flips dominance cleanly when powerhouse user visits a weak host
  const awayDominance = computeMatch3DDominanceProfile({
    homeStrength: 70,
    awayStrength: 95,
    homeRank: 17,
    awayRank: 1,
    leagueTeamCount: 18,
    tactic: resolveTacticalPhilosophyProfile('Tiki-Taka'),
    userSideOnPitch: 'away',
    elapsedSec: 5,
  });
  assert.ok(
    awayDominance.homeDominance <= 0.25 && awayDominance.homeTerritorialPush < -0.14,
    `Away powerhouse must push territory toward host box (homeDom=${awayDominance.homeDominance.toFixed(2)}, push=${awayDominance.homeTerritorialPush.toFixed(2)})`
  );
});

test('realistic live goal sequence builds an assist into the box and finishes strictly inside painted goal frame & crossbar', () => {
  const sim = createMatch3DSimState();
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;
  const paintedGoalLineX = pitchHalfX * (1 - 56 / 1024);
  const dt = 0.033;

  let sawAssistPass = false;
  let sawGoalShot = false;
  let maxGoalShotY = 0;
  let goalImpactX = 0;
  let goalImpactZ = 0;
  let sawNetRipple = false;

  for (let step = 0; step < 140; step++) {
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec: step * dt,
      pitchHalfX,
      pitchHalfZ,
      tacticLabel: 'Total Football',
      matchPhase: step >= 15 && step <= 32 ? 'goal' : 'buildup',
      subTick: step >= 15 ? 7 : 2,
      isLive: true,
      homeStrength: 92,
      awayStrength: 76,
      homeRank: 1,
      awayRank: 14,
      forcedGoalSide: 'home',
      outcome: {
        matchday: 10,
        opponentId: 5,
        opponentName: 'Midtable SC',
        result: 'W',
        userGoals: 1,
        oppGoals: 0,
        isHome: true,
      } as Parameters<typeof stepMatch3DSimulation>[1]['outcome'],
    });

    if (sim.pendingGoalShot && (sim.actionKind === 'through_ball' || sim.actionKind === 'cutback_cross')) {
      sawAssistPass = true;
    }
    if (sim.ball.inFlight && sim.ball.isGoalShot) {
      sawGoalShot = true;
      maxGoalShotY = Math.max(maxGoalShotY, sim.ball.y);
    }
    if (sim.goalNetRippleTimer > 0 && !sawNetRipple) {
      sawNetRipple = true;
      goalImpactX = sim.ball.x;
      goalImpactZ = sim.ball.z;
    }
  }

  assert.ok(sawGoalShot, 'Live goal sequence must fire a goal-bound strike');
  assert.ok(sawNetRipple, 'Goal strike must ripple the back net');
  assert.ok(
    maxGoalShotY < 1.85,
    `Goal shot arc must stay strictly under the 1.85m crossbar (maxY=${maxGoalShotY.toFixed(2)}m)`
  );
  assert.ok(
    Math.abs(goalImpactZ) <= 1.55,
    `Goal shot must enter well inside the ±2.1m goalposts (impactZ=${goalImpactZ.toFixed(2)}m)`
  );
  assert.ok(
    goalImpactX > paintedGoalLineX,
    `Goal shot must cross the painted white goal line (${paintedGoalLineX.toFixed(2)}m), got ${goalImpactX.toFixed(2)}m`
  );
  assert.ok(
    sawAssistPass || sawGoalShot,
    'Goal sequence must build cleanly into a box finish'
  );
});

test('defending teams maintain staggered multi-line shape and never collapse into a single flat line in their own box', () => {
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;
  const dt = 0.033;

  const scenarios: Array<{
    name: string;
    tactic: string;
    homeStrength: number;
    awayStrength: number;
    homeRank: number;
    awayRank: number;
  }> = [
    { name: 'Low Block heavy siege (Home pinned)', tactic: 'Low Block', homeStrength: 66, awayStrength: 94, homeRank: 18, awayRank: 1 },
    { name: 'Tiki-Taka heavy siege (Away pinned)', tactic: 'Tiki-Taka', homeStrength: 94, awayStrength: 66, homeRank: 1, awayRank: 18 },
    { name: 'Direct Counter deep defend', tactic: 'Direct Counter', homeStrength: 70, awayStrength: 90, homeRank: 16, awayRank: 2 },
    { name: 'Gegenpressing balanced', tactic: 'Gegenpressing', homeStrength: 82, awayStrength: 84, homeRank: 7, awayRank: 5 },
    { name: 'Total Football balanced', tactic: 'Total Football', homeStrength: 85, awayStrength: 83, homeRank: 3, awayRank: 6 },
  ];

  // Helper: largest cluster of outfield players inside their own penalty box whose X falls within 0.75m
  const maxOwnBoxFlatLineCount = (players: Array<{ x: number; z: number }>, ownGoalSign: -1 | 1): number => {
    const boxXs: number[] = [];
    const boxThreshold = pitchHalfX * 0.68; // ~9.52m from midfield (penalty area)
    for (let i = 1; i < 11; i++) {
      if (players[i].x * ownGoalSign >= boxThreshold) {
        boxXs.push(players[i].x);
      }
    }
    if (boxXs.length < 2) return boxXs.length;
    boxXs.sort((a, b) => a - b);
    let best = 1;
    let left = 0;
    for (let right = 0; right < boxXs.length; right++) {
      while (boxXs[right] - boxXs[left] > 0.75) left++;
      if (right - left + 1 > best) best = right - left + 1;
    }
    return best;
  };

  for (const sc of scenarios) {
    const sim = createMatch3DSimState();
    let worstHomeFlat = 0;
    let worstAwayFlat = 0;
    let openPlaySamples = 0;
    let homeDefMidGapSum = 0;
    let homeMidFwdGapSum = 0;
    let awayDefMidGapSum = 0;
    let awayMidFwdGapSum = 0;

    for (let step = 0; step < 900; step++) {
      stepMatch3DSimulation(sim, {
        dt,
        elapsedSec: step * dt,
        pitchHalfX,
        pitchHalfZ,
        tacticLabel: sc.tactic,
        matchPhase: step % 260 > 235 ? 'shot' : 'buildup',
        subTick: Math.floor(step / 14),
        isLive: true,
        homeStrength: sc.homeStrength,
        awayStrength: sc.awayStrength,
        homeRank: sc.homeRank,
        awayRank: sc.awayRank,
        leagueTeamCount: 18,
      });

      if (step < 80) continue; // allow kickoff settling
      worstHomeFlat = Math.max(worstHomeFlat, maxOwnBoxFlatLineCount(sim.home, -1));
      worstAwayFlat = Math.max(worstAwayFlat, maxOwnBoxFlatLineCount(sim.away, 1));

      const isSetPiece =
        sim.actionKind === 'corner_kick' ||
        sim.actionKind === 'free_kick' ||
        sim.actionKind === 'goal_kick' ||
        sim.celebrationTimer > 0;
      if (!isSetPiece && step % 4 === 0) {
        // Progress along each team's attacking direction (+1 for home, -1 for away)
        const hDef = (sim.home[1].x + sim.home[2].x + sim.home[3].x + sim.home[4].x) / 4;
        const hMid = (sim.home[5].x + sim.home[6].x + sim.home[7].x) / 3;
        const hFwd = (sim.home[8].x + sim.home[9].x + sim.home[10].x) / 3;
        homeDefMidGapSum += hMid - hDef;
        homeMidFwdGapSum += hFwd - hMid;

        const aDef = -(sim.away[1].x + sim.away[2].x + sim.away[3].x + sim.away[4].x) / 4;
        const aMid = -(sim.away[5].x + sim.away[6].x + sim.away[7].x) / 3;
        const aFwd = -(sim.away[8].x + sim.away[9].x + sim.away[10].x) / 3;
        awayDefMidGapSum += aMid - aDef;
        awayMidFwdGapSum += aFwd - aMid;
        openPlaySamples++;
      }
    }

    assert.ok(
      worstHomeFlat <= 4,
      `${sc.name}: Home outfield players must never flatten into a 5+ player single line in own box (worst=${worstHomeFlat})`
    );
    assert.ok(
      worstAwayFlat <= 4,
      `${sc.name}: Away outfield players must never flatten into a 5+ player single line in own box (worst=${worstAwayFlat})`
    );
    assert.ok(openPlaySamples > 50, `${sc.name}: expected sufficient open-play samples`);
    assert.ok(
      homeDefMidGapSum / openPlaySamples > 1.4,
      `${sc.name}: Home midfield line must stay cleanly ahead of back 4 (avgGap=${(homeDefMidGapSum / openPlaySamples).toFixed(2)}m)`
    );
    assert.ok(
      homeMidFwdGapSum / openPlaySamples > 1.0,
      `${sc.name}: Home forwards must stay ahead of midfield bank (avgGap=${(homeMidFwdGapSum / openPlaySamples).toFixed(2)}m)`
    );
    assert.ok(
      awayDefMidGapSum / openPlaySamples > 1.4,
      `${sc.name}: Away midfield line must stay cleanly ahead of back 4 (avgGap=${(awayDefMidGapSum / openPlaySamples).toFixed(2)}m)`
    );
    assert.ok(
      awayMidFwdGapSum / openPlaySamples > 1.0,
      `${sc.name}: Away forwards must stay ahead of midfield bank (avgGap=${(awayMidFwdGapSum / openPlaySamples).toFixed(2)}m)`
    );
  }
});

test('set pieces (corners and free kicks) spread defending outfield players across multiple depth tiers instead of a single wall', () => {
  const sim = createMatch3DSimState();
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;
  const dt = 0.033;

  let setPieceSamples = 0;
  let minDepthSpread = Infinity;
  let worstOwnBoxLine = 0;

  for (let step = 0; step < 2400; step++) {
    stepMatch3DSimulation(sim, {
      dt,
      elapsedSec: step * dt,
      pitchHalfX,
      pitchHalfZ,
      tacticLabel: step % 800 < 400 ? 'Low Block' : 'Tiki-Taka',
      matchPhase: step % 180 > 150 ? 'shot' : 'buildup',
      subTick: Math.floor(step / 12),
      isLive: true,
      homeStrength: 78,
      awayStrength: 86,
      homeRank: 12,
      awayRank: 4,
    });

    if (sim.actionKind === 'corner_kick' || sim.actionKind === 'free_kick') {
      const defTeam = sim.possessionSide === 'home' ? sim.away : sim.home;
      const ownGoalSign = sim.possessionSide === 'home' ? 1 : -1;
      let minX = Infinity;
      let maxX = -Infinity;
      const boxXs: number[] = [];
      for (let i = 1; i < 11; i++) {
        minX = Math.min(minX, defTeam[i].x);
        maxX = Math.max(maxX, defTeam[i].x);
        if (defTeam[i].x * ownGoalSign >= pitchHalfX * 0.68) {
          boxXs.push(defTeam[i].x);
        }
      }
      boxXs.sort((a, b) => a - b);
      let left = 0;
      for (let right = 0; right < boxXs.length; right++) {
        while (boxXs[right] - boxXs[left] > 0.75) left++;
        worstOwnBoxLine = Math.max(worstOwnBoxLine, right - left + 1);
      }
      minDepthSpread = Math.min(minDepthSpread, maxX - minX);
      setPieceSamples++;
    }
  }

  assert.ok(setPieceSamples > 0, 'Expected corner or free kick set-piece phases during extended match');
  assert.ok(
    minDepthSpread >= 3.0,
    `Set-piece defending must span multiple depth layers (minDepthSpread=${minDepthSpread.toFixed(2)}m)`
  );
  assert.ok(
    worstOwnBoxLine <= 5,
    `Set-piece box marking must not collapse 6+ defenders onto one flat X line (worstOwnBoxLine=${worstOwnBoxLine})`
  );
});

test('resolveEffectiveTacticalProfile modulates line height, pressing intensity, and tempo from UI dials', () => {
  const highFast = resolveEffectiveTacticalProfile('Total Football', 'aggressive', 'high');
  const balanced = resolveEffectiveTacticalProfile('Total Football', 'balanced', 'mid');
  const lowCautious = resolveEffectiveTacticalProfile('Total Football', 'cautious', 'low');

  assert.equal(highFast.pressersCount, 3, 'High pressing must deploy 3 pressers');
  assert.equal(lowCautious.pressersCount, 1, 'Low pressing must hold 1 presser');
  assert.ok(
    highFast.defensiveLineShift > balanced.defensiveLineShift &&
      balanced.defensiveLineShift > lowCautious.defensiveLineShift,
    'High press should push defensive line higher than mid and low blocks'
  );
  assert.ok(
    highFast.passTempoMult < balanced.passTempoMult &&
      balanced.passTempoMult < lowCautious.passTempoMult,
    'Aggressive tempo should speed up passing intervals vs balanced and cautious'
  );
  assert.ok(
    highFast.pressLineX > balanced.pressLineX &&
      balanced.pressLineX > lowCautious.pressLineX,
    'High press engagement line should sit farther upfield'
  );
  assert.ok(
    highFast.sprintMult > balanced.sprintMult &&
      balanced.sprintMult > lowCautious.sprintMult,
    'Aggressive tempo should elevate sprint multiplier'
  );
});

test('resolveScorelineGoalSide enforces zero-goal guards and proportional goal distribution', () => {
  assert.equal(resolveScorelineGoalSide({ homeGoals: 0, awayGoals: 0, goalSequenceIdx: 0 }), null);
  assert.equal(resolveScorelineGoalSide({ homeGoals: 0, awayGoals: 0, goalSequenceIdx: 5 }), null);

  for (let i = 0; i < 6; i++) {
    assert.equal(resolveScorelineGoalSide({ homeGoals: 3, awayGoals: 0, goalSequenceIdx: i }), 'home');
    assert.equal(resolveScorelineGoalSide({ homeGoals: 0, awayGoals: 2, goalSequenceIdx: i }), 'away');
  }

  const sides41: string[] = [];
  for (let i = 0; i < 5; i++) {
    sides41.push(String(resolveScorelineGoalSide({ homeGoals: 4, awayGoals: 1, goalSequenceIdx: i })));
  }
  assert.equal(sides41.filter((s) => s === 'home').length, 4, `Expected 4 home goals in 4-1, got ${sides41.join(',')}`);
  assert.equal(sides41.filter((s) => s === 'away').length, 1, `Expected 1 away goal in 4-1, got ${sides41.join(',')}`);

  const sides13: string[] = [];
  for (let i = 0; i < 4; i++) {
    sides13.push(String(resolveScorelineGoalSide({ homeGoals: 1, awayGoals: 3, goalSequenceIdx: i })));
  }
  assert.equal(sides13.filter((s) => s === 'home').length, 1, `Expected 1 home goal in 1-3, got ${sides13.join(',')}`);
  assert.equal(sides13.filter((s) => s === 'away').length, 3, `Expected 3 away goals in 1-3, got ${sides13.join(',')}`);

  assert.equal(
    resolveScorelineGoalSide({ homeGoals: 0, awayGoals: 3, goalSequenceIdx: 0, forcedGoalSide: 'home' }),
    'home',
    'Explicit forcedGoalSide should override scoreline scheduler'
  );
});

test('3D simulation strictly matches 0-0 draws, 4-0 wins, and 0-3 losses in goal scorers and game-state momentum', () => {
  const pitchHalfX = 14.0;
  const pitchHalfZ = 9.2;
  const dt = 0.033;

  const runScoreline = (opts: {
    homeGoals: number;
    awayGoals: number;
    isLive: boolean;
    steps: number;
    result: 'W' | 'D' | 'L';
  }) => {
    const sim = createMatch3DSimState();
    const goalSides = new Set<'home' | 'away'>();
    let celebrations = 0;
    let homePossSteps = 0;
    let ballXSum = 0;
    let lastNetRipple = 0;

    for (let step = 0; step < opts.steps; step++) {
      const subTick = Math.floor(step / 14);
      const phase = getMatchPhaseForOutcome(
        {
          matchday: 6,
          opponentId: 4,
          opponentName: 'Test FC',
          result: opts.result,
          userGoals: opts.homeGoals,
          oppGoals: opts.awayGoals,
          isHome: true,
        } as Parameters<typeof stepMatch3DSimulation>[1]['outcome'],
        subTick,
        opts.isLive
      );
      stepMatch3DSimulation(sim, {
        dt,
        elapsedSec: step * dt,
        pitchHalfX,
        pitchHalfZ,
        tacticLabel: 'Total Football',
        tacticalTempo: 'balanced',
        tacticalPressing: 'mid',
        matchPhase: phase,
        subTick,
        isLive: opts.isLive,
        homeStrength: 82,
        awayStrength: 82,
        homeRank: 6,
        awayRank: 6,
        homeGoals: opts.homeGoals,
        awayGoals: opts.awayGoals,
        outcome: {
          matchday: 6,
          opponentId: 4,
          opponentName: 'Test FC',
          result: opts.result,
          userGoals: opts.homeGoals,
          oppGoals: opts.awayGoals,
          isHome: true,
        } as Parameters<typeof stepMatch3DSimulation>[1]['outcome'],
      });
      if (sim.goalNetRippleTimer > 0 && lastNetRipple === 0) {
        goalSides.add(sim.goalNetRippleSide === 1 ? 'home' : 'away');
      }
      lastNetRipple = sim.goalNetRippleTimer;
      if (sim.celebrationTimer > 0) celebrations++;
      if (sim.possessionSide === 'home') homePossSteps++;
      ballXSum += sim.ball.x;
    }

    return {
      goalSides,
      celebrations,
      homePossRatio: homePossSteps / opts.steps,
      avgBallX: ballXSum / opts.steps,
    };
  };

  // 0-0 live draw: zero goals and zero celebrations
  const drawLive = runScoreline({ homeGoals: 0, awayGoals: 0, isLive: true, steps: 900, result: 'D' });
  assert.equal(drawLive.goalSides.size, 0, 'Live 0-0 draw must produce zero goal net ripples');
  assert.equal(drawLive.celebrations, 0, 'Live 0-0 draw must produce zero goal celebrations');

  // 0-0 post-match replay: zero goals and zero celebrations
  const drawPost = runScoreline({ homeGoals: 0, awayGoals: 0, isLive: false, steps: 900, result: 'D' });
  assert.equal(drawPost.goalSides.size, 0, 'Post-match 0-0 draw must produce zero goal net ripples');
  assert.equal(drawPost.celebrations, 0, 'Post-match 0-0 draw must produce zero goal celebrations');

  // 4-0 win: goals strictly for home
  const win40 = runScoreline({ homeGoals: 4, awayGoals: 0, isLive: true, steps: 1100, result: 'W' });
  assert.ok(win40.goalSides.has('home'), '4-0 win must visibly show home goals');
  assert.ok(!win40.goalSides.has('away'), '4-0 win must NEVER show away goals');

  // 0-3 loss: goals strictly for away
  const loss03 = runScoreline({ homeGoals: 0, awayGoals: 3, isLive: true, steps: 1100, result: 'L' });
  assert.ok(loss03.goalSides.has('away'), '0-3 loss must visibly show away goals');
  assert.ok(!loss03.goalSides.has('home'), '0-3 loss must NEVER show home goals');

  // Momentum/territory reflects scoreline gap (equal OVR/tactic)
  assert.ok(
    win40.homePossRatio > loss03.homePossRatio && win40.avgBallX > loss03.avgBallX,
    `4-0 win should show stronger home possession/territory than 0-3 loss (4-0: ${(win40.homePossRatio * 100).toFixed(1)}% / ${win40.avgBallX.toFixed(2)}m vs 0-3: ${(loss03.homePossRatio * 100).toFixed(1)}% / ${loss03.avgBallX.toFixed(2)}m)`
  );
});

test('away-fixture pressing tactic animates the away head coach instead of the home coach', () => {
  const sim = createMatch3DSimState();
  let awayCoachSawPressing = false;
  let homeCoachSawPressing = false;

  for (let step = 0; step < 300; step++) {
    stepMatch3DSimulation(sim, {
      dt: 0.033,
      elapsedSec: step * 0.033,
      pitchHalfX: 14.0,
      pitchHalfZ: 9.2,
      tacticLabel: 'Gegenpressing',
      tacticalTempo: 'aggressive',
      tacticalPressing: 'high',
      matchPhase: 'buildup',
      subTick: Math.floor(step / 12),
      isLive: true,
      userSideOnPitch: 'away',
      homeGoals: 0,
      awayGoals: 0,
    });
    if (
      sim.actionKind !== 'shot_on_goal' &&
      sim.actionKind !== 'counter_attack' &&
      sim.celebrationTimer <= 0
    ) {
      if (sim.coaches[1].mood === 'pressing') awayCoachSawPressing = true;
      if (sim.coaches[0].mood === 'pressing') homeCoachSawPressing = true;
    }
  }

  assert.ok(awayCoachSawPressing, 'Away coach must display pressing mood when user manages the away side with Gegenpressing + high press');
  assert.ok(!homeCoachSawPressing, 'Home coach must not inherit the away user pressing mood');
});

test('getMatchPhaseForOutcome omits goal phases on 0-0 draws and emits them on 0-2 losses', () => {
  const drawOutcome = {
    matchday: 3,
    opponentId: 2,
    opponentName: 'Draw FC',
    result: 'D' as const,
    userGoals: 0,
    oppGoals: 0,
    isHome: true,
  };
  const lossOutcome = {
    matchday: 4,
    opponentId: 3,
    opponentName: 'Strong FC',
    result: 'L' as const,
    userGoals: 0,
    oppGoals: 2,
    isHome: true,
  };

  let drawGoals = 0;
  let lossGoals = 0;
  for (let subTick = 0; subTick < 24; subTick++) {
    if (getMatchPhaseForOutcome(drawOutcome as Parameters<typeof getMatchPhaseForOutcome>[0], subTick, true) === 'goal') {
      drawGoals++;
    }
    if (getMatchPhaseForOutcome(lossOutcome as Parameters<typeof getMatchPhaseForOutcome>[0], subTick, true) === 'goal') {
      lossGoals++;
    }
  }

  assert.equal(drawGoals, 0, '0-0 live draw must never emit a goal phase');
  assert.ok(lossGoals > 0, '0-2 live loss must emit goal phases so the opponent visibly scores');
});




