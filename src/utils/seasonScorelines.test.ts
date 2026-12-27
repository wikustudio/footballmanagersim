import { describe, expect, it } from 'vitest';
import { buildExactFootballScorelines } from '../engine/seasonSimEngine';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('buildExactFootballScorelines variety & exact totals', () => {
  it('preserves exact outcomes and GF/GA totals across balanced, dominant, and underdog seasons', () => {
    const scenarios = [
      {
        label: 'dominant',
        outcomes: Array.from({ length: 34 }, (_, i) => (i < 24 ? 'W' : i < 30 ? 'D' : 'L')) as ('W' | 'D' | 'L')[],
        gf: 84,
        ga: 30,
        ovrDiff: 14,
        tactic: 'Total Football',
      },
      {
        label: 'balanced',
        outcomes: Array.from({ length: 34 }, (_, i) => (i < 13 ? 'W' : i < 22 ? 'D' : 'L')) as ('W' | 'D' | 'L')[],
        gf: 50,
        ga: 48,
        ovrDiff: 0,
        tactic: 'Balanced',
      },
      {
        label: 'underdog',
        outcomes: Array.from({ length: 34 }, (_, i) => (i < 6 ? 'W' : i < 12 ? 'D' : 'L')) as ('W' | 'D' | 'L')[],
        gf: 28,
        ga: 76,
        ovrDiff: -14,
        tactic: 'Direct Counter',
      },
    ];

    for (const sc of scenarios) {
      const rng = createSeededRng(sc.label.length * 1009 + 7);
      const scores = buildExactFootballScorelines(sc.outcomes, sc.gf, sc.ga, sc.ovrDiff, sc.tactic, rng);
      expect(scores).toHaveLength(sc.outcomes.length);
      let sumGf = 0;
      let sumGa = 0;
      for (let i = 0; i < sc.outcomes.length; i++) {
        const { userGoals: u, oppGoals: o } = scores[i];
        sumGf += u;
        sumGa += o;
        expect(u).toBeGreaterThanOrEqual(0);
        expect(o).toBeGreaterThanOrEqual(0);
        if (sc.outcomes[i] === 'W') expect(u).toBeGreaterThan(o);
        else if (sc.outcomes[i] === 'D') expect(u).toBe(o);
        else expect(u).toBeLessThan(o);
      }
      expect(sumGf).toBe(sc.gf);
      expect(sumGa).toBe(sc.ga);
    }
  });

  it('produces rich football variety including 3:3, 4:3, 5:2, 6:1, and 1:6 instead of only 4:0 / 2:2', () => {
    const rng = createSeededRng(424242);
    const counts = new Map<string, number>();
    const record = (u: number, o: number) => {
      const key = `${u}:${o}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    };

    // 100 dominant attacking seasons
    const domOutcomes = Array.from({ length: 34 }, (_, i) => (i < 22 ? 'W' : i < 28 ? 'D' : 'L')) as ('W' | 'D' | 'L')[];
    for (let s = 0; s < 100; s++) {
      for (const m of buildExactFootballScorelines(domOutcomes, 80, 34, 12, 'Gegenpressing', rng)) {
        record(m.userGoals, m.oppGoals);
      }
    }
    // 100 balanced seasons
    const balOutcomes = Array.from({ length: 34 }, (_, i) => (i < 12 ? 'W' : i < 22 ? 'D' : 'L')) as ('W' | 'D' | 'L')[];
    for (let s = 0; s < 100; s++) {
      for (const m of buildExactFootballScorelines(balOutcomes, 52, 50, 0, 'Total Football', rng)) {
        record(m.userGoals, m.oppGoals);
      }
    }
    // 100 underdog seasons
    const undOutcomes = Array.from({ length: 34 }, (_, i) => (i < 6 ? 'W' : i < 12 ? 'D' : 'L')) as ('W' | 'D' | 'L')[];
    for (let s = 0; s < 100; s++) {
      for (const m of buildExactFootballScorelines(undOutcomes, 34, 78, -12, 'Balanced', rng)) {
        record(m.userGoals, m.oppGoals);
      }
    }

    // Core scores remain healthy
    expect(counts.get('0:0') || 0).toBeGreaterThan(80);
    expect(counts.get('1:0') || 0).toBeGreaterThan(150);
    expect(counts.get('1:1') || 0).toBeGreaterThan(250);
    expect(counts.get('2:1') || 0).toBeGreaterThan(250);
    expect(counts.get('2:2') || 0).toBeGreaterThan(150);

    // Thrillers & lopsided high-scoring games now actually appear!
    expect(counts.get('3:3') || 0).toBeGreaterThan(40);
    expect(counts.get('5:2') || 0).toBeGreaterThan(15);
    expect(counts.get('6:1') || 0).toBeGreaterThan(8);
    expect(counts.get('1:6') || 0).toBeGreaterThan(8);
    expect(counts.get('4:3') || 0).toBeGreaterThan(10);

    // Print distribution snapshot only if debugging manually (sanity check max score is football-realistic)
    let maxScore = 0;
    for (const key of counts.keys()) {
      const [u, o] = key.split(':').map(Number);
      maxScore = Math.max(maxScore, u, o);
    }
    expect(maxScore).toBeLessThanOrEqual(8);
  });

  it('keeps more clean sheets under Defensive tactics than Gegenpressing', () => {
    const outcomes = Array.from({ length: 34 }, (_, i) => (i < 13 ? 'W' : i < 22 ? 'D' : 'L')) as ('W' | 'D' | 'L')[];
    let defCleanSheets = 0;
    let attCleanSheets = 0;
    const rngDef = createSeededRng(777);
    const rngAtt = createSeededRng(777);
    for (let s = 0; s < 60; s++) {
      for (const m of buildExactFootballScorelines(outcomes, 44, 42, 0, 'Catenaccio', rngDef)) {
        if (m.userGoals === 0 || m.oppGoals === 0) defCleanSheets++;
      }
      for (const m of buildExactFootballScorelines(outcomes, 44, 42, 0, 'Gegenpressing', rngAtt)) {
        if (m.userGoals === 0 || m.oppGoals === 0) attCleanSheets++;
      }
    }
    expect(defCleanSheets).toBeGreaterThan(attCleanSheets);
  });
});
