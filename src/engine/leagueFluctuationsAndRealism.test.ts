import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicDivisionTable,
  buildSeasonArchetypeCurve,
  getSeasonArchetype,
  resolveDivisionClubs,
} from './standingsEngine';
import { simulateAiLeagues } from './simulateAiLeagues';
import { calculateProbabilisticSeason, orderMatchdayOutcomesRealistically } from './seasonSimEngine';
import { ALL_CLUBS } from '../data/clubsData';
import { getBaseModClubs } from './moddingEngine';
import type { Club } from '../types';

describe('League standings realism: fluctuations, title races, early breakaways & AI league dynamics', () => {
  const modClubs = getBaseModClubs();

  it('produces diverse season archetypes, varied champion/relegation thresholds, tight races, runaways, and GD tiebreakers across leagues', () => {
    const divisions = [
      { country: 'ENG', tier: 1 },
      { country: 'GER', tier: 1 },
      { country: 'GER', tier: 2 },
      { country: 'POL', tier: 3 },
      { country: 'DEN', tier: 1 },
    ];

    for (const { country, tier } of divisions) {
      const archetypes = new Set<string>();
      const champPts: number[] = [];
      const topGaps: number[] = [];
      const rel16Pts: number[] = [];
      let totalTies = 0;

      for (let yr = 2026; yr < 2046; yr++) {
        archetypes.add(getSeasonArchetype(yr, country, tier));
        const peers = resolveDivisionClubs({
          clubsDb: modClubs,
          country,
          tier,
          year: yr,
          excludeUserClub: false,
          isModActive: true,
        });
        const md34 = buildDeterministicDivisionTable({
          year: yr,
          country,
          tier,
          playedMatchdays: 34,
          userInTier: false,
          peers,
          isModActive: true,
        });

        assert.equal(md34.length, 18);
        assert.ok(md34.every((r) => r.mp === 34 && r.w + r.d + r.l === 34));
        champPts.push(md34[0].pts);
        topGaps.push(md34[0].pts - md34[1].pts);
        rel16Pts.push(md34[15].pts);

        for (let i = 0; i < md34.length - 1; i++) {
          assert.ok(md34[i].pts >= md34[i + 1].pts, `${country} T${tier} ${yr}: table must be descending by pts`);
          if (md34[i].pts === md34[i + 1].pts) totalTies++;
        }
      }

      assert.ok(archetypes.size >= 4, `${country} T${tier}: expected >= 4 season archetypes, got ${archetypes.size}`);
      assert.ok(Math.min(...champPts) <= 73, `${country} T${tier}: expected at least one tight/parity champion <= 73 pts, got min ${Math.min(...champPts)}`);
      assert.ok(Math.max(...champPts) >= 85, `${country} T${tier}: expected at least one runaway/duel champion >= 85 pts, got max ${Math.max(...champPts)}`);
      assert.ok(Math.min(...topGaps) <= 2, `${country} T${tier}: expected photo-finish title races <= 2 pt gap, got min ${Math.min(...topGaps)}`);
      assert.ok(Math.max(...topGaps) >= 10, `${country} T${tier}: expected runaway breakaways >= 10 pt gap, got max ${Math.max(...topGaps)}`);
      assert.ok(Math.max(...rel16Pts) - Math.min(...rel16Pts) >= 6, `${country} T${tier}: expected varied relegation thresholds`);
      assert.ok(totalTies >= 15, `${country} T${tier}: expected natural GD tiebreakers across 20 seasons, got ${totalTies}`);
    }
  });

  it('produces early-season surprise pacemakers, slow-starting contenders, and realistic MD 1..34 fluctuations without breaking MD 17 caps', () => {
    let surprisePacemakers = 0;
    let slowStartingContenders = 0;
    let totalLeaderChanges = 0;
    const seasons = 16;

    for (let s = 0; s < seasons; s++) {
      const yr = 2026 + s;
      const peers = resolveDivisionClubs({
        clubsDb: modClubs,
        country: 'GER',
        tier: 1,
        year: yr,
        excludeUserClub: false,
        isModActive: true,
      });

      let prevLeader = '';
      let md10: ReturnType<typeof buildDeterministicDivisionTable> = [];
      let md17: ReturnType<typeof buildDeterministicDivisionTable> = [];
      let md34: ReturnType<typeof buildDeterministicDivisionTable> = [];

      for (let md = 3; md <= 34; md++) {
        const tbl = buildDeterministicDivisionTable({
          year: yr,
          country: 'GER',
          tier: 1,
          playedMatchdays: md,
          userInTier: false,
          peers,
          isModActive: true,
        });
        if (prevLeader && tbl[0].name !== prevLeader) totalLeaderChanges++;
        prevLeader = tbl[0].name;
        if (md === 10) md10 = tbl;
        if (md === 17) md17 = tbl;
        if (md === 34) md34 = tbl;
      }

      // MD 17 realism cap: leader never exceeds 45 pts at halfway
      assert.ok(md17[0].pts <= 45, `Season ${yr}: MD 17 leader (${md17[0].pts} pts) exceeded realistic cap`);

      // Check if MD 10 top-2 includes a surprise club that finishes outside top 3
      const md10Top2 = md10.slice(0, 2);
      if (md10Top2.some((r) => (md34.find((f) => f.name === r.name)?.pos ?? 1) >= 4)) {
        surprisePacemakers++;
      }

      // Check if MD 34 top-2 includes a club sitting 5th or lower at MD 10
      const md34Top2 = md34.slice(0, 2);
      if (md34Top2.some((f) => (md10.find((r) => r.name === f.name)?.pos ?? 1) >= 5)) {
        slowStartingContenders++;
      }
    }

    assert.ok(surprisePacemakers >= 4, `Expected >= 4 seasons with early surprise pacemakers in top 2 at MD 10, got ${surprisePacemakers}`);
    assert.ok(slowStartingContenders >= 4, `Expected >= 4 seasons with slow-starting contenders surging from 5th+ at MD 10 into top 2, got ${slowStartingContenders}`);
    assert.ok(totalLeaderChanges / seasons >= 2.5, `Expected realistic lead changes across MD 3..34, got avg ${(totalLeaderChanges / seasons).toFixed(1)}`);
  });

  it('simulateAiLeagues produces dynamic point spreads, tight races, runaways, GD tiebreakers, and 5-match form streaks', () => {
    let clubs = modClubs.map((c) => ({ ...c }));
    const userClub = clubs.find((c) => c.country === 'ENG' && c.tier === 3)!;
    const gaps12: number[] = [];
    const champPts: number[] = [];
    let totalTies = 0;

    for (let yr = 2026; yr < 2046; yr++) {
      const sim = simulateAiLeagues(clubs, userClub.id, yr, []);
      const archive = (sim as any).standingsArchive || {};

      for (const tierNum of [1, 2]) {
        const tbl = archive[tierNum] || [];
        assert.equal(tbl.length, 18, `ENG T${tierNum} ${yr}: must maintain 18 clubs`);
        for (let i = 0; i < tbl.length; i++) {
          assert.equal(tbl[i].pos, i + 1);
          assert.equal(tbl[i].w + tbl[i].d + tbl[i].l, 34);
          assert.equal(tbl[i].pts, tbl[i].w * 3 + tbl[i].d);
          assert.ok(Array.isArray(tbl[i].form) && tbl[i].form.length === 5, 'AI table rows must include 5-match finishing form');
          if (i > 0) {
            assert.ok(tbl[i - 1].pts >= tbl[i].pts, `ENG T${tierNum} ${yr}: AI standings must be sorted descending`);
            if (tbl[i - 1].pts === tbl[i].pts) totalTies++;
          }
        }
        if (tierNum === 1) {
          champPts.push(tbl[0].pts);
          gaps12.push(tbl[0].pts - tbl[1].pts);
        }
      }
      clubs = sim.map((c: Club) => ({ ...c }));
    }

    assert.ok(Math.min(...gaps12) <= 3, `AI Tier 1 should produce tight <=3 pt title races, got min ${Math.min(...gaps12)}`);
    assert.ok(Math.max(...gaps12) >= 10, `AI Tier 1 should produce runaway >=10 pt title campaigns, got max ${Math.max(...gaps12)}`);
    assert.ok(Math.max(...champPts) - Math.min(...champPts) >= 8, `AI Tier 1 champion points should vary across seasons (${Math.min(...champPts)}..${Math.max(...champPts)})`);
    assert.ok(totalTies >= 20, `Expected natural GD tiebreakers across AI leagues, got ${totalTies}`);
  });

  it('orderMatchdayOutcomesRealistically preserves exact W/D/L totals while correlating with opponent OVR and home edge', () => {
    const basePool: ('W' | 'D' | 'L')[] = [
      ...Array(16).fill('W'),
      ...Array(8).fill('D'),
      ...Array(10).fill('L'),
    ];
    const opponents: Club[] = Array.from({ length: 34 }, (_, i) => ({
      id: 1000 + i,
      name: `Opponent ${i + 1}`,
      tier: 1,
      baseOvr: i % 2 === 0 ? 64 : 84, // alternating weak vs strong opponents
      color: '2563eb',
      stadium: 20000,
      country: 'GER',
    }));

    let weakWins = 0;
    let strongWins = 0;
    const trials = 120;
    for (let t = 0; t < trials; t++) {
      let seed = (t + 1) * 2654435761;
      const rng = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const ordered = orderMatchdayOutcomesRealistically(basePool, opponents, 74, 1, rng);
      assert.equal(ordered.length, 34);
      assert.equal(ordered.filter((x) => x === 'W').length, 16);
      assert.equal(ordered.filter((x) => x === 'D').length, 8);
      assert.equal(ordered.filter((x) => x === 'L').length, 10);

      ordered.forEach((res, idx) => {
        if (res === 'W') {
          if (opponents[idx].baseOvr === 64) weakWins++;
          else strongWins++;
        }
      });
    }

    assert.ok(
      weakWins > strongWins * 1.25,
      `Expected significantly more wins against 64 OVR home opponents (${weakWins}) than 84 OVR away opponents (${strongWins})`
    );
  });

  it('calculateProbabilisticSeason stays 100% synced with buildDeterministicDivisionTable across archetypes & Mid-Season Dilemma', () => {
    const club = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2)!;
    for (let yr = 2026; yr <= 2031; yr++) {
      const { curve } = buildSeasonArchetypeCurve(yr, 'GER', 2);
      assert.ok(curve[1] >= 65 && curve[1] <= 95);
      const pending = calculateProbabilisticSeason(
        {
          club,
          year: yr,
          budget: 5000,
          reputation: 55,
          tactic: 'Total Football',
          archetype: 'tactics',
          history: [],
          ownership: { isOwned: false, clubValue: 18000, stakeOwned: 0 },
        } as any,
        ALL_CLUBS
      );
      const peers = resolveDivisionClubs({
        clubsDb: ALL_CLUBS,
        country: 'GER',
        tier: 2,
        year: yr,
        userClub: club,
        excludeUserClub: true,
      });
      const md34 = buildDeterministicDivisionTable({
        year: yr,
        country: 'GER',
        tier: 2,
        playedMatchdays: 34,
        userClub: club,
        userInTier: true,
        peers,
        pendingSeasonState: pending,
        latestOutcome: pending.matchdaySchedule[33],
      });
      const uRow = md34.find((r) => r.isUser)!;
      assert.equal(uRow.pos, pending.pos);
      assert.equal(uRow.pts, pending.pts);
    }
  });

  it('produces lively season-to-season variance in finish position, points, and scoreline margins', () => {
    const club = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2)!;
    const positions: number[] = [];
    const points: number[] = [];
    let bigMarginGames = 0;

    for (let i = 0; i < 80; i++) {
      const sim = calculateProbabilisticSeason(
        {
          club,
          year: 2028,
          budget: 5000,
          reputation: 55,
          tactic: 'Total Football',
          archetype: 'tactics',
          history: [],
          ownership: { isOwned: false, clubValue: 18000, stakeOwned: 0 },
        } as any,
        ALL_CLUBS
      );
      positions.push(sim.pos);
      points.push(sim.pts);
      for (const m of sim.matchdaySchedule) {
        if (Math.abs(m.userGoals - m.oppGoals) >= 3) bigMarginGames++;
      }
    }

    const posSpread = Math.max(...positions) - Math.min(...positions);
    const ptsSpread = Math.max(...points) - Math.min(...points);
    assert.ok(posSpread >= 8, `Expected finish position spread >= 8, got ${posSpread} (${Math.min(...positions)}..${Math.max(...positions)})`);
    assert.ok(ptsSpread >= 22, `Expected points spread >= 22, got ${ptsSpread} (${Math.min(...points)}..${Math.max(...points)})`);
    assert.ok(bigMarginGames >= 20, `Expected varied 3+ goal football margins across 80 seasons, got ${bigMarginGames}`);
  });

  it('produces higher-scoring campaigns and 4+ goal wins for squads far above league average OVR', () => {
    const baseClub = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2)!;
    const avgClub = { ...baseClub, baseOvr: 70 };
    const powerhouse = { ...baseClub, baseOvr: 92 };
    let avgGfSum = 0;
    let powerGfSum = 0;
    let powerRoutWins = 0;

    for (let i = 0; i < 40; i++) {
      const avgSim = calculateProbabilisticSeason(
        { club: avgClub, year: 2028, budget: 5000, reputation: 55, tactic: 'Total Football', archetype: 'tactics', history: [], ownership: { isOwned: false, clubValue: 18000, stakeOwned: 0 } } as any,
        ALL_CLUBS
      );
      const powerSim = calculateProbabilisticSeason(
        { club: powerhouse, year: 2028, budget: 50000, reputation: 90, tactic: 'Gegenpressing', archetype: 'tactics', history: [], ownership: { isOwned: false, clubValue: 200000, stakeOwned: 0 } } as any,
        ALL_CLUBS
      );
      avgGfSum += avgSim.gf;
      powerGfSum += powerSim.gf;
      powerRoutWins += powerSim.matchdaySchedule.filter((m) => m.userGoals - m.oppGoals >= 4).length;
    }

    assert.ok(
      powerGfSum / 40 >= avgGfSum / 40 + 20,
      `Expected powerhouse GF avg (${(powerGfSum / 40).toFixed(1)}) to exceed average squad GF (${(avgGfSum / 40).toFixed(1)}) by >= 20`
    );
    assert.ok(
      powerRoutWins >= 40,
      `Expected dominant +20 OVR squad to record 4+ goal wins regularly across 40 seasons, got ${powerRoutWins}`
    );
  });

  it('produces higher GA and 4+ goal defeats for heavily outmatched squads far below league average OVR', () => {
    const baseClub = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2)!;
    const avgClub = { ...baseClub, baseOvr: 70 };
    const minnow = { ...baseClub, baseOvr: 50 };
    let avgGaSum = 0;
    let minnowGaSum = 0;
    let minnowHeavyLosses = 0;
    const origRandom = Math.random;
    let seed = 0x51a7c3e9;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    try {
      for (let i = 0; i < 60; i++) {
        const avgSim = calculateProbabilisticSeason(
          { club: avgClub, year: 2028, budget: 5000, reputation: 55, tactic: 'Balanced', archetype: 'tactics', history: [], ownership: { isOwned: false, clubValue: 18000, stakeOwned: 0 } } as any,
          ALL_CLUBS
        );
        const minnowSim = calculateProbabilisticSeason(
          { club: minnow, year: 2028, budget: 1000, reputation: 30, tactic: 'Balanced', archetype: 'tactics', history: [], ownership: { isOwned: false, clubValue: 5000, stakeOwned: 0 } } as any,
          ALL_CLUBS
        );
        avgGaSum += avgSim.ga;
        minnowGaSum += minnowSim.ga;
        minnowHeavyLosses += minnowSim.matchdaySchedule.filter((m) => m.oppGoals - m.userGoals >= 4).length;
      }
    } finally {
      Math.random = origRandom;
    }

    assert.ok(
      minnowGaSum / 60 >= avgGaSum / 60 + 18,
      `Expected outmatched GA avg (${(minnowGaSum / 60).toFixed(1)}) to exceed average squad GA (${(avgGaSum / 60).toFixed(1)}) by >= 18`
    );
    assert.ok(
      minnowHeavyLosses >= 45,
      `Expected heavily outmatched -20 OVR squad to suffer 4+ goal losses regularly across 60 seasons, got ${minnowHeavyLosses}`
    );
  });

  it('differentiates GF, GA, and draw profiles by tactical philosophy and supports 100+ GF powerhouse seasons without early clustering', () => {
    const baseClub = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2)!;
    const sample = (ovr: number, tactic: string, n = 40) => {
      let gf = 0, ga = 0, draws = 0, centurionCount = 0, earlyGoals = 0, lateGoals = 0;
      const club = { ...baseClub, baseOvr: ovr };
      for (let i = 0; i < n; i++) {
        const sim = calculateProbabilisticSeason(
          { club, year: 2028, budget: 25000, reputation: 70, tactic, archetype: 'tactics', history: [], ownership: { isOwned: false, clubValue: 80000, stakeOwned: 0 } } as any,
          ALL_CLUBS
        );
        const sched = sim.matchdaySchedule;
        assert.equal(sched.reduce((s, m) => s + m.userGoals, 0), sim.gf);
        assert.equal(sched.reduce((s, m) => s + m.oppGoals, 0), sim.ga);
        assert.equal(sim.gf - sim.ga, sim.gd);
        gf += sim.gf;
        ga += sim.ga;
        draws += sched.filter((m) => m.result === 'D').length;
        if (sim.gf >= 100) centurionCount++;
        earlyGoals += sched.slice(0, 6).reduce((s, m) => s + m.userGoals + m.oppGoals, 0);
        lateGoals += sched.slice(28, 34).reduce((s, m) => s + m.userGoals + m.oppGoals, 0);
      }
      return { avgGf: gf / n, avgGa: ga / n, avgDraws: draws / n, centurionCount, earlyAvg: earlyGoals / (n * 6), lateAvg: lateGoals / (n * 6) };
    };

    const ggMid = sample(72, 'Gegenpressing');
    const tkMid = sample(72, 'Tiki-Taka');
    const defMid = sample(72, 'Defensive');
    const ggPower = sample(92, 'Gegenpressing', 60);

    assert.ok(ggMid.avgGf > defMid.avgGf + 14, `Gegenpressing GF (${ggMid.avgGf.toFixed(1)}) should dwarf Defensive (${defMid.avgGf.toFixed(1)})`);
    assert.ok(ggMid.avgGa > defMid.avgGa + 12, `Gegenpressing GA (${ggMid.avgGa.toFixed(1)}) should exceed Defensive (${defMid.avgGa.toFixed(1)})`);
    assert.ok(tkMid.avgGa < ggMid.avgGa - 6, `Tiki-Taka GA (${tkMid.avgGa.toFixed(1)}) should concede less than Gegenpressing (${ggMid.avgGa.toFixed(1)})`);
    assert.ok(defMid.avgDraws > ggMid.avgDraws + 1.0, `Defensive draws (${defMid.avgDraws.toFixed(1)}) should exceed Gegenpressing (${ggMid.avgDraws.toFixed(1)})`);
    assert.ok(ggPower.centurionCount >= 10, `Expected dominant 92 OVR Gegenpressing to hit 100+ GF regularly, got ${ggPower.centurionCount}/60`);
    assert.ok(Math.abs(ggMid.earlyAvg - ggMid.lateAvg) < 0.8, `Expected even goal distribution across season, got early=${ggMid.earlyAvg.toFixed(2)} late=${ggMid.lateAvg.toFixed(2)}`);
  });
});
