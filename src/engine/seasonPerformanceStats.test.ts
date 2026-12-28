import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  computeSeasonPerformanceStats,
  projectTacticalDialPreview,
  summarizeMatchOutcomes,
} from './seasonPerformanceStats';

test('Park the Bus / Catenaccio / Defensive keeps avg possession in realistic low-block range (25%-35%)', () => {
  for (const tactic of ['Park the Bus', 'Catenaccio', 'Defensive']) {
    const mid = computeSeasonPerformanceStats({
      year: 2027,
      tactic,
      played: 17,
      wins: 5,
      draws: 6,
      losses: 6,
      pts: 21,
      gf: 13,
      ga: 16,
      pos: 14,
      totalTeams: 18,
      effectiveOvr: 66,
      leagueAvgOvr: 70,
    });

    assert.ok(
      mid.avgPossessionPct >= 24.5 && mid.avgPossessionPct <= 35.8,
      `${tactic} possession ${mid.avgPossessionPct}% should stay in low-block range`
    );
    assert.ok(mid.ppda >= 14.0, `${tactic} PPDA ${mid.ppda} should reflect deep block`);
    assert.equal(Math.round((mid.avgPossessionPct + mid.oppPossessionPct) * 10) / 10, 100);
  }
});

test('Possession hierarchy matches football tactics: Park the Bus < Direct Counter < Gegenpressing < Total Football < Tiki-Taka', () => {
  const base = {
    year: 2028,
    played: 34,
    wins: 16,
    draws: 9,
    losses: 9,
    pts: 57,
    gf: 48,
    ga: 36,
    pos: 6,
    totalTeams: 18,
    effectiveOvr: 76,
    leagueAvgOvr: 75,
  };

  const bus = computeSeasonPerformanceStats({ ...base, tactic: 'Park the Bus' });
  const counter = computeSeasonPerformanceStats({ ...base, tactic: 'Direct Counter' });
  const gegen = computeSeasonPerformanceStats({ ...base, tactic: 'Gegenpressing' });
  const total = computeSeasonPerformanceStats({ ...base, tactic: 'Total Football' });
  const tiki = computeSeasonPerformanceStats({ ...base, tactic: 'Tiki-Taka' });

  assert.ok(bus.avgPossessionPct < counter.avgPossessionPct);
  assert.ok(counter.avgPossessionPct < gegen.avgPossessionPct);
  assert.ok(gegen.avgPossessionPct < total.avgPossessionPct);
  assert.ok(total.avgPossessionPct < tiki.avgPossessionPct);

  assert.ok(gegen.ppda < total.ppda && total.ppda < bus.ppda);
  assert.ok(tiki.passAccuracyPct > total.passAccuracyPct && total.passAccuracyPct > bus.passAccuracyPct);
});

test('League rankings and benchmarks compute directly from actual table rows and exact match outcomes', () => {
  const outcomes = Array.from({ length: 10 }, (_, i) => ({
    matchday: i + 1,
    opponentId: 100 + i,
    opponentName: i === 2 ? 'FC Rival' : `Club ${i}`,
    opponentColor: '#333333',
    opponentOvr: 72,
    isHome: i % 2 === 0,
    userGoals: i === 2 ? 4 : i < 6 ? 1 : 0,
    oppGoals: i < 5 ? 0 : i === 9 ? 3 : 1,
    result: (i < 5 ? 'W' : i === 5 ? 'D' : 'L') as 'W' | 'D' | 'L',
    ptsEarned: (i < 5 ? 3 : i === 5 ? 1 : 0) as 0 | 1 | 3,
    runningPts: 0,
    runningPoints: 0,
    runningWins: 0,
    runningW: 0,
    runningDraws: 0,
    runningD: 0,
    runningLosses: 0,
    runningL: 0,
    runningGf: 0,
    runningGa: 0,
    runningGd: 0,
    runningPos: 2,
    runningPosition: 2,
  }));

  const summary = summarizeMatchOutcomes(outcomes);
  assert.ok(summary);
  assert.equal(summary.cleanSheets, 5);
  assert.equal(summary.failedToScore, 4);
  assert.equal(summary.biggestWin?.score, '4–0');
  assert.equal(summary.biggestWin?.oppName, 'FC Rival');
  assert.equal(summary.biggestLoss?.score, '0–3');
  assert.equal(summary.homeW + summary.homeD + summary.homeL, 5);
  assert.equal(summary.awayW + summary.awayD + summary.awayL, 5);

  const tableRows = [
    { pos: 1, w: 7, d: 2, l: 1, pts: 23, gf: 20, ga: 8, isUser: false },
    { pos: 2, w: 5, d: 1, l: 4, pts: 16, gf: 9, ga: 7, isUser: true },
    { pos: 3, w: 4, d: 2, l: 4, pts: 14, gf: 12, ga: 12, isUser: false },
    { pos: 4, w: 2, d: 1, l: 7, pts: 7, gf: 7, ga: 21, isUser: false },
  ];

  const stats = computeSeasonPerformanceStats({
    year: 2029,
    tactic: 'Park the Bus',
    played: 10,
    wins: 5,
    draws: 1,
    losses: 4,
    pts: 16,
    gf: 9,
    ga: 7,
    pos: 2,
    tableRows,
    outcomes,
  });

  assert.equal(stats.totalTeams, 4);
  assert.equal(stats.tablePos, 2);
  assert.equal(stats.attackRank, 3, 'Should be #3 Attack (behind 20 and 12 GF)');
  assert.equal(stats.defenseRank, 1, 'Should be #1 Defence (7 GA lowest in table)');
  assert.equal(stats.leagueAvgGfPerGame, Math.round(((20 + 9 + 12 + 7) / 40) * 100) / 100);
  assert.equal(stats.leagueAvgGaPerGame, Math.round(((8 + 7 + 12 + 21) / 40) * 100) / 100);
  assert.equal(stats.leagueAvgPpg, Math.round(((23 + 16 + 14 + 7) / 40) * 100) / 100);
  assert.equal(stats.cleanSheets, 5);
  assert.equal(stats.failedToScore, 4);
  assert.equal(stats.isExactCleanSheets, true);
});

test('Stats engine is deterministic and tightly wired into App.tsx, MidSeasonModal, and SeasonFinishModal', () => {
  const input = {
    year: 2030,
    tactic: 'Tiki-Taka',
    played: 34,
    wins: 24,
    draws: 6,
    losses: 4,
    pts: 78,
    gf: 72,
    ga: 26,
    pos: 1,
    totalTeams: 18,
    effectiveOvr: 86,
    leagueAvgOvr: 77,
  };

  const a = computeSeasonPerformanceStats(input);
  const b = computeSeasonPerformanceStats(input);
  assert.deepEqual(a, b);
  assert.equal(a.xgDelta, Math.round((a.goalsFor - a.xgFor) * 10) / 10);
  assert.equal(a.xgaDelta, Math.round((a.xgAgainst - a.goalsAgainst) * 10) / 10);

  const midModal = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MidSeasonModal.tsx'), 'utf8');
  const finishModal = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SeasonFinishModal.tsx'), 'utf8');
  const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(midModal.includes('tableRows: table'), 'MidSeasonModal must pass live table rows');
  assert.ok(finishModal.includes('tableRows: tableData'), 'SeasonFinishModal must pass full tableData rows');
  assert.ok(finishModal.includes('matchSummary: (seasonData as any).matchSummary'), 'SeasonFinishModal must consume persisted matchSummary');
  assert.ok(app.includes('matchSummary: (() => {'), 'App.tsx must persist exact matchSummary onto finishDataPayload');

  const card = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TacticalPerformanceCard.tsx'), 'utf8');
  assert.ok(card.includes('collapsible = true') && card.includes('defaultExpanded = false'), 'TacticalPerformanceCard should default to collapsed dropdown');
  assert.ok(card.includes('aria-expanded={isExpanded}'), 'TacticalPerformanceCard toggle should expose aria-expanded');
});

test('Tactical tempo and pressing dials meaningfully shift possession, PPDA, fatigue risk, and recommendations', () => {
  const base = {
    year: 2031,
    tactic: 'Total Football',
    played: 34,
    wins: 18,
    draws: 8,
    losses: 8,
    pts: 62,
    gf: 55,
    ga: 38,
    pos: 4,
    totalTeams: 18,
    effectiveOvr: 78,
    leagueAvgOvr: 75,
  };

  const highPress = computeSeasonPerformanceStats({
    ...base,
    tacticalTempo: 'aggressive',
    tacticalPressing: 'high',
  });
  const lowBlock = computeSeasonPerformanceStats({
    ...base,
    tacticalTempo: 'cautious',
    tacticalPressing: 'low',
  });

  assert.ok(highPress.ppda < lowBlock.ppda, 'High pressing + aggressive tempo must lower PPDA vs low block');
  assert.ok(highPress.recommendations.length >= 1, 'Recommendations should provide actionable managerial readouts');

  const previewHigh = projectTacticalDialPreview('Gegenpressing', 'aggressive', 'high');
  const previewLow = projectTacticalDialPreview('Park the Bus', 'cautious', 'low');
  assert.ok(previewHigh.ppdaDelta < previewLow.ppdaDelta);
  assert.equal(previewHigh.fatigueRisk, 'Severe');
  assert.equal(previewLow.fatigueRisk, 'Low');

  const busAggressive = computeSeasonPerformanceStats({
    ...base,
    tactic: 'Park the Bus',
    tacticalTempo: 'aggressive',
    tacticalPressing: 'high',
  });
  assert.ok(
    busAggressive.avgPossessionPct >= 24.5 && busAggressive.avgPossessionPct <= 35.8,
    `Park the Bus with high press (${busAggressive.avgPossessionPct}%) must still stay inside low-block clamp`
  );
});
