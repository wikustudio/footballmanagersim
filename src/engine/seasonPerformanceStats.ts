import { normalizeTactic } from '../data/gameConstants';
import { MatchdayOutcome, TacticalPressing, TacticalTempo, TransferTargetProfileId } from '../types';

export type TacticalArchetypeKey =
  | 'defensive'
  | 'direct_counter'
  | 'gegenpressing'
  | 'total_football'
  | 'tiki_taka';

export interface LeagueTableRowLite {
  pos?: number;
  w?: number;
  d?: number;
  l?: number;
  pts: number;
  gf: number;
  ga: number;
  isUser?: boolean;
}

export interface CompactMatchSplitSummary {
  played: number;
  cleanSheets: number;
  failedToScore: number;
  homeW: number;
  homeD: number;
  homeL: number;
  awayW: number;
  awayD: number;
  awayL: number;
  bttsCount: number;
  over25Count: number;
  biggestWin?: { score: string; oppName: string; margin: number; gf: number } | null;
  biggestLoss?: { score: string; oppName: string; margin: number; ga: number } | null;
  totalGf?: number;
  totalGa?: number;
}

export interface TacticalRecommendation {
  id: string;
  title: string;
  actionHint: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
}

export interface TacticalDialPreview {
  possDelta: number;
  ppdaDelta: number;
  xgDelta: number;
  xgaDelta: number;
  fatigueRisk: 'Low' | 'Moderate' | 'High' | 'Severe';
  fatigueTone: 'emerald' | 'sky' | 'amber' | 'rose';
  summary: string;
}

export interface SeasonPerformanceInput {
  year: number;
  tactic?: string;
  tacticalTempo?: TacticalTempo;
  tacticalPressing?: TacticalPressing;
  squadProfileBonus?: Partial<Record<TransferTargetProfileId, number>>;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  pts: number;
  gf: number;
  ga: number;
  pos?: number;
  totalTeams?: number;
  effectiveOvr?: number;
  leagueAvgOvr?: number;
  outcomes?: MatchdayOutcome[];
  matchSummary?: CompactMatchSplitSummary | null;
  tableRows?: LeagueTableRowLite[];
  phaseLabel?: 'mid' | 'full';
}

export interface SeasonPerformanceStats {
  tacticLabel: string;
  displayTacticName: string;
  tacticalTempo: TacticalTempo;
  tacticalPressing: TacticalPressing;
  archetype: TacticalArchetypeKey;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  pts: number;
  // Exact standings-derived rates
  pointsPerGame: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsForPerGame: number;
  goalsAgainstPerGame: number;
  goalDiffPerGame: number;
  winRatePct: number;
  drawRatePct: number;
  lossRatePct: number;
  // Real league-table benchmarks & rankings
  totalTeams: number;
  tablePos: number;
  attackRank: number;
  defenseRank: number;
  leagueAvgGfPerGame: number;
  leagueAvgGaPerGame: number;
  leagueAvgPpg: number;
  leagueMaxGfPerGame: number;
  leagueMaxGaPerGame: number;
  leagueMaxPpg: number;
  // Core tactical performance averages
  avgPossessionPct: number;
  oppPossessionPct: number;
  xgFor: number;
  xgAgainst: number;
  xgForPerGame: number;
  xgAgainstPerGame: number;
  xgDelta: number; // gf - xgFor (positive = clinical finishing)
  xgaDelta: number; // xgAgainst - ga (positive = prevented goals / strong defence)
  shotsPerGame: number;
  shotsOnTargetPerGame: number;
  shotsAgainstPerGame: number;
  shotConversionPct: number;
  passAccuracyPct: number;
  cleanSheets: number;
  cleanSheetPct: number;
  failedToScore: number;
  failedToScorePct: number;
  ppda: number; // lower = more aggressive pressing
  isExactMatchData: boolean;
  isExactCleanSheets: boolean;
  matchSummary: CompactMatchSplitSummary | null;
  styleTagline: string;
  verdictLabel: string;
  verdictTone: 'emerald' | 'sky' | 'amber' | 'rose';
  fatigueRiskLabel: 'Low' | 'Moderate' | 'High' | 'Severe';
  recommendations: TacticalRecommendation[];
}

interface ArchetypeParams {
  possBase: number;
  possMin: number;
  possMax: number;
  possShiftScale: number;
  xgPerShot: number;
  oppXgPerShot: number;
  shotOnTargetRate: number;
  passAccBase: number;
  ppdaBase: number;
  xgAttackNoiseBias: number;
  xgDefenseNoiseBias: number;
  cleanSheetFactor: number;
  tagline: string;
}

const ARCHETYPE_PARAMS: Record<TacticalArchetypeKey, ArchetypeParams> = {
  defensive: {
    possBase: 29.8,
    possMin: 24.5,
    possMax: 35.8,
    possShiftScale: 0.42,
    xgPerShot: 0.115,
    oppXgPerShot: 0.082,
    shotOnTargetRate: 0.34,
    passAccBase: 73.5,
    ppdaBase: 16.4,
    xgAttackNoiseBias: 0.96,
    xgDefenseNoiseBias: 1.07,
    cleanSheetFactor: 1.18,
    tagline: 'Low-block fortress · absorbs pressure & limits big chances',
  },
  direct_counter: {
    possBase: 41.2,
    possMin: 34.0,
    possMax: 47.8,
    possShiftScale: 0.72,
    xgPerShot: 0.132,
    oppXgPerShot: 0.098,
    shotOnTargetRate: 0.38,
    passAccBase: 78.2,
    ppdaBase: 12.6,
    xgAttackNoiseBias: 0.95,
    xgDefenseNoiseBias: 1.02,
    cleanSheetFactor: 1.06,
    tagline: 'Vertical transitions · fewer passes, high-quality breaks',
  },
  gegenpressing: {
    possBase: 52.4,
    possMin: 44.5,
    possMax: 60.5,
    possShiftScale: 0.9,
    xgPerShot: 0.118,
    oppXgPerShot: 0.122,
    shotOnTargetRate: 0.37,
    passAccBase: 81.4,
    ppdaBase: 7.4,
    xgAttackNoiseBias: 1.03,
    xgDefenseNoiseBias: 0.98,
    cleanSheetFactor: 0.96,
    tagline: 'High-tempo press · high turnovers & aggressive shot volume',
  },
  total_football: {
    possBase: 58.2,
    possMin: 49.0,
    possMax: 67.0,
    possShiftScale: 0.95,
    xgPerShot: 0.121,
    oppXgPerShot: 0.114,
    shotOnTargetRate: 0.39,
    passAccBase: 85.6,
    ppdaBase: 9.1,
    xgAttackNoiseBias: 1.02,
    xgDefenseNoiseBias: 1.0,
    cleanSheetFactor: 0.98,
    tagline: 'Fluid attacking rotations · balanced territorial dominance',
  },
  tiki_taka: {
    possBase: 64.6,
    possMin: 56.0,
    possMax: 73.5,
    possShiftScale: 0.95,
    xgPerShot: 0.128,
    oppXgPerShot: 0.104,
    shotOnTargetRate: 0.41,
    passAccBase: 89.2,
    ppdaBase: 8.6,
    xgAttackNoiseBias: 1.01,
    xgDefenseNoiseBias: 1.03,
    cleanSheetFactor: 1.1,
    tagline: 'Positional control · sustained ball retention & crisp passing',
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function seededUnit(seed: number): number {
  let h = seed | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (((h >>> 0) % 10000) / 10000) * 2 - 1;
}

export function summarizeMatchOutcomes(
  outcomes?: MatchdayOutcome[] | null,
  maxMatches?: number
): CompactMatchSplitSummary | null {
  if (!Array.isArray(outcomes) || outcomes.length === 0) return null;
  const slice = typeof maxMatches === 'number' && maxMatches > 0 ? outcomes.slice(0, maxMatches) : outcomes;
  const valid = slice.filter(
    (m) => m && typeof m.userGoals === 'number' && typeof m.oppGoals === 'number'
  );
  if (valid.length === 0) return null;

  let cleanSheets = 0;
  let failedToScore = 0;
  let homeW = 0;
  let homeD = 0;
  let homeL = 0;
  let awayW = 0;
  let awayD = 0;
  let awayL = 0;
  let bttsCount = 0;
  let over25Count = 0;
  let totalGf = 0;
  let totalGa = 0;
  let biggestWin: CompactMatchSplitSummary['biggestWin'] = null;
  let biggestLoss: CompactMatchSplitSummary['biggestLoss'] = null;

  for (const m of valid) {
    const gf = Math.max(0, Math.round(m.userGoals));
    const ga = Math.max(0, Math.round(m.oppGoals));
    totalGf += gf;
    totalGa += ga;
    if (ga === 0) cleanSheets++;
    if (gf === 0) failedToScore++;
    if (gf > 0 && ga > 0) bttsCount++;
    if (gf + ga >= 3) over25Count++;

    if (m.isHome) {
      if (gf > ga) homeW++;
      else if (gf === ga) homeD++;
      else homeL++;
    } else {
      if (gf > ga) awayW++;
      else if (gf === ga) awayD++;
      else awayL++;
    }

    const diff = gf - ga;
    if (diff > 0) {
      if (
        !biggestWin ||
        diff > biggestWin.margin ||
        (diff === biggestWin.margin && gf > biggestWin.gf)
      ) {
        biggestWin = {
          score: `${gf}–${ga}`,
          oppName: m.opponentName || 'Opponent',
          margin: diff,
          gf,
        };
      }
    } else if (diff < 0) {
      const lossMargin = -diff;
      if (
        !biggestLoss ||
        lossMargin > biggestLoss.margin ||
        (lossMargin === biggestLoss.margin && ga > biggestLoss.ga)
      ) {
        biggestLoss = {
          score: `${gf}–${ga}`,
          oppName: m.opponentName || 'Opponent',
          margin: lossMargin,
          ga,
        };
      }
    }
  }

  return {
    played: valid.length,
    cleanSheets,
    failedToScore,
    homeW,
    homeD,
    homeL,
    awayW,
    awayD,
    awayL,
    bttsCount,
    over25Count,
    biggestWin,
    biggestLoss,
    totalGf,
    totalGa,
  };
}

export function resolveTacticalArchetype(tactic?: string): TacticalArchetypeKey {
  const raw = (tactic || '').trim().toLowerCase();
  const norm = normalizeTactic(tactic).trim().toLowerCase();
  if (/park|bus|catenaccio|defens|low\s*block|lock\s*down/.test(raw) || norm === 'defensive') {
    return 'defensive';
  }
  if (/counter|direct|vertical|wing/.test(raw) || norm === 'direct counter') {
    return 'direct_counter';
  }
  if (/gegen|press|chaos/.test(raw) || norm === 'gegenpressing') {
    return 'gegenpressing';
  }
  if (/tiki|possess|control/.test(raw) || norm === 'tiki-taka') {
    return 'tiki_taka';
  }
  return 'total_football';
}

export function normalizeTacticalTempo(val?: string | null): TacticalTempo {
  if (val === 'cautious' || val === 'aggressive' || val === 'balanced') return val;
  return 'balanced';
}

export function normalizeTacticalPressing(val?: string | null): TacticalPressing {
  if (val === 'low' || val === 'high' || val === 'mid') return val;
  return 'mid';
}

export function projectTacticalDialPreview(
  tactic?: string,
  tacticalTempo?: TacticalTempo,
  tacticalPressing?: TacticalPressing
): TacticalDialPreview {
  const arch = resolveTacticalArchetype(tactic);
  const tempo = normalizeTacticalTempo(tacticalTempo);
  const pressing = normalizeTacticalPressing(tacticalPressing);

  const tempoPoss = tempo === 'cautious' ? 1.8 : tempo === 'aggressive' ? -1.4 : 0;
  const pressPoss = pressing === 'high' ? 2.4 : pressing === 'low' ? -2.2 : 0;
  const possDelta = round1(tempoPoss + pressPoss);

  const tempoPpda = tempo === 'aggressive' ? -0.9 : tempo === 'cautious' ? 0.7 : 0;
  const pressPpda = pressing === 'high' ? -2.6 : pressing === 'low' ? 2.9 : 0;
  const ppdaDelta = round1(tempoPpda + pressPpda);

  const xgDelta = round2(
    (tempo === 'aggressive' ? 0.14 : tempo === 'cautious' ? -0.1 : 0) +
      (pressing === 'high' ? 0.1 : pressing === 'low' ? -0.08 : 0)
  );
  const xgaDelta = round2(
    (tempo === 'aggressive' ? 0.1 : tempo === 'cautious' ? -0.09 : 0) +
      (pressing === 'high' ? 0.09 : pressing === 'low' ? -0.11 : 0)
  );

  let load =
    arch === 'gegenpressing'
      ? 3
      : arch === 'total_football'
      ? 2
      : arch === 'tiki_taka'
      ? 1.5
      : 1;
  if (tempo === 'aggressive') load += 1.2;
  if (tempo === 'cautious') load -= 0.7;
  if (pressing === 'high') load += 1.4;
  if (pressing === 'low') load -= 0.8;

  let fatigueRisk: TacticalDialPreview['fatigueRisk'] = 'Low';
  let fatigueTone: TacticalDialPreview['fatigueTone'] = 'emerald';
  if (load >= 4.4) {
    fatigueRisk = 'Severe';
    fatigueTone = 'rose';
  } else if (load >= 3.2) {
    fatigueRisk = 'High';
    fatigueTone = 'amber';
  } else if (load >= 2.0) {
    fatigueRisk = 'Moderate';
    fatigueTone = 'sky';
  }

  const parts: string[] = [];
  if (tempo === 'cautious') parts.push('patient build-up');
  else if (tempo === 'aggressive') parts.push('faster vertical transitions');
  if (pressing === 'high') parts.push('high counter-press');
  else if (pressing === 'low') parts.push('compact mid/low block');
  const summary =
    parts.length > 0
      ? `Shifting toward ${parts.join(' + ')} (${fatigueRisk.toLowerCase()} fatigue strain).`
      : 'Balanced tempo and block height matched to your club identity.';

  return { possDelta, ppdaDelta, xgDelta, xgaDelta, fatigueRisk, fatigueTone, summary };
}

export function computeSeasonPerformanceStats(input: SeasonPerformanceInput): SeasonPerformanceStats {
  const rawWins = Math.max(0, Math.round(input.wins || 0));
  const rawDraws = Math.max(0, Math.round(input.draws || 0));
  const rawLosses = Math.max(0, Math.round(input.losses || 0));
  const played = Math.max(1, Math.round(input.played || rawWins + rawDraws + rawLosses || 1));
  const gf = Math.max(0, Math.round(input.gf || 0));
  const ga = Math.max(0, Math.round(input.ga || 0));
  const pts = Math.max(0, Math.round(input.pts || 0));
  const rawTactic = (input.tactic || 'Total Football').trim() || 'Total Football';
  const tacticalTempo = normalizeTacticalTempo(input.tacticalTempo);
  const tacticalPressing = normalizeTacticalPressing(input.tacticalPressing);
  const archetype = resolveTacticalArchetype(rawTactic);
  const params = ARCHETYPE_PARAMS[archetype];
  const dialPreview = projectTacticalDialPreview(rawTactic, tacticalTempo, tacticalPressing);

  const validTableRows = Array.isArray(input.tableRows)
    ? input.tableRows.filter((r) => r && Number.isFinite(r.gf) && Number.isFinite(r.ga))
    : [];
  const totalTeams = Math.max(2, validTableRows.length > 0 ? validTableRows.length : input.totalTeams ?? 18);
  const tablePos =
    input.pos && input.pos >= 1
      ? Math.min(totalTeams, input.pos)
      : clamp(Math.round(totalTeams - (pts / (played * 2.2)) * (totalTeams - 1)), 1, totalTeams);

  // Real league-table averages & Attack/Defence rankings directly from table rows when available
  let attackRank = tablePos;
  let defenseRank = tablePos;
  let leagueAvgGfPerGame = 1.38;
  let leagueAvgGaPerGame = 1.38;
  let leagueAvgPpg = 1.36;
  let leagueMaxGfPerGame = Math.max(2.2, gf / played + 0.35);
  let leagueMaxGaPerGame = Math.max(2.2, ga / played + 0.35);
  let leagueMaxPpg = Math.max(2.4, pts / played + 0.3);

  if (validTableRows.length >= 2) {
    let sumGfPg = 0;
    let sumGaPg = 0;
    let sumPpg = 0;
    let maxGfPg = 0.5;
    let maxGaPg = 0.5;
    let maxPpg = 0.5;
    let betterAttack = 0;
    let betterDefense = 0;

    for (const r of validTableRows) {
      const rPlayed = Math.max(1, (r.w ?? 0) + (r.d ?? 0) + (r.l ?? 0) || played);
      const rGfPg = r.gf / rPlayed;
      const rGaPg = r.ga / rPlayed;
      const rPpg = r.pts / rPlayed;
      sumGfPg += rGfPg;
      sumGaPg += rGaPg;
      sumPpg += rPpg;
      if (rGfPg > maxGfPg) maxGfPg = rGfPg;
      if (rGaPg > maxGaPg) maxGaPg = rGaPg;
      if (rPpg > maxPpg) maxPpg = rPpg;

      if (!r.isUser) {
        if (r.gf > gf) betterAttack++;
        if (r.ga < ga) betterDefense++;
      }
    }

    const n = validTableRows.length;
    leagueAvgGfPerGame = round2(sumGfPg / n);
    leagueAvgGaPerGame = round2(sumGaPg / n);
    leagueAvgPpg = round2(sumPpg / n);
    leagueMaxGfPerGame = round2(Math.max(maxGfPg, gf / played, leagueAvgGfPerGame + 0.25));
    leagueMaxGaPerGame = round2(Math.max(maxGaPg, ga / played, leagueAvgGaPerGame + 0.25));
    leagueMaxPpg = round2(Math.max(maxPpg, pts / played, leagueAvgPpg + 0.25));
    attackRank = clamp(betterAttack + 1, 1, n);
    defenseRank = clamp(betterDefense + 1, 1, n);
  }

  const dominanceNorm = clamp((totalTeams - tablePos) / Math.max(1, totalTeams - 1) - 0.5, -0.5, 0.5);

  const goalsForPerGame = gf / played;
  const goalsAgainstPerGame = ga / played;
  const goalDiffPerGame = (gf - ga) / played;
  const pointsPerGame = pts / played;
  const winRatePct = (rawWins / played) * 100;
  const drawRatePct = (rawDraws / played) * 100;
  const lossRatePct = (rawLosses / played) * 100;

  const ovrShift =
    typeof input.effectiveOvr === 'number' && typeof input.leagueAvgOvr === 'number'
      ? clamp((input.effectiveOvr - input.leagueAvgOvr) * 0.24, -4.5, 4.5)
      : 0;

  const baseSeed =
    input.year * 131 +
    played * 37 +
    gf * 17 +
    ga * 19 +
    pts * 23 +
    tablePos * 29 +
    archetype.length * 41;

  // Bounded squad recruitment profile modifiers (tiki-taka ball handlers, box defenders, etc.)
  const profileBonus = input.squadProfileBonus;
  const clampB = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const pbBall = clampB(profileBonus?.ball_handlers || 0, 0, 3);
  const pbPress = clampB(profileBonus?.pressing_engines || 0, 0, 3);
  const pbCreate = clampB(profileBonus?.fluid_creators || 0, 0, 3);
  const pbFinish = clampB(profileBonus?.direct_finishers || 0, 0, 3);
  const pbDef = clampB(profileBonus?.box_defenders || 0, 0, 3);
  const profilePossDelta = clampB(pbBall * 1.0 + pbPress * 0.45 + pbCreate * 0.5 - pbFinish * 0.25 - pbDef * 0.35, -1.8, 3.8);
  const profilePassDelta = clampB(pbBall * 0.75 + pbPress * 0.1 + pbCreate * 0.4 - pbFinish * 0.1 + pbDef * 0.05, -0.8, 2.8);
  const profilePpdaDelta = clampB(-(pbBall * 0.1 + pbPress * 0.42 + pbCreate * 0.12 + pbFinish * 0.05 - pbDef * 0.15), -1.5, 0.8);
  const profileXgDelta = clampB(pbBall * 0.02 + pbPress * 0.045 + pbCreate * 0.055 + pbFinish * 0.075, 0, 0.25);
  const profileXgaDelta = clampB(-(pbBall * 0.02 + pbPress * 0.015 + pbCreate * 0.01 + pbDef * 0.075), -0.25, 0);

  // 1. Average Possession % — strictly shaped by tactic + tempo/pressing dials + recruitment profile, nudged by real league dominance
  const rawPossShift =
    dominanceNorm * 9.5 +
    clamp(goalDiffPerGame * 2.4, -3.5, 3.5) +
    ovrShift * 0.75 +
    seededUnit(baseSeed + 7) * 1.4;
  const dialPossShift = (dialPreview.possDelta + profilePossDelta) * (archetype === 'defensive' ? 0.55 : 1.0);
  const avgPossessionPct = round1(
    clamp(params.possBase + rawPossShift * params.possShiftScale + dialPossShift, params.possMin, params.possMax)
  );
  const oppPossessionPct = round1(100 - avgPossessionPct);

  // 2. Expected Goals (xG / xGA) — anchored directly to actual GF/GA, league avg, dial risk profile, and squad profile signings
  const regressionWeight = clamp(0.14 + Math.max(0, 18 - played) * 0.004, 0.14, 0.22);
  const attackBaselinePg = clamp(leagueAvgGfPerGame + dominanceNorm * 0.55, 0.7, 2.3);
  const defenseBaselinePg = clamp(leagueAvgGaPerGame - dominanceNorm * 0.55, 0.65, 2.2);

  const xgForNoise = 1 + seededUnit(baseSeed + 13) * 0.09;
  const xgAgainstNoise = 1 + seededUnit(baseSeed + 19) * 0.09;

  const rawXgForPg =
    (goalsForPerGame * (1 - regressionWeight) + attackBaselinePg * regressionWeight) *
      params.xgAttackNoiseBias *
      xgForNoise +
    dialPreview.xgDelta * 0.35 +
    profileXgDelta * 0.65;
  const rawXgAgainstPg =
    (goalsAgainstPerGame * (1 - regressionWeight) + defenseBaselinePg * regressionWeight) *
      params.xgDefenseNoiseBias *
      xgAgainstNoise +
    dialPreview.xgaDelta * 0.35 +
    profileXgaDelta * 0.65;

  const xgForPerGame = round2(clamp(rawXgForPg, 0.35, 3.6));
  const xgAgainstPerGame = round2(clamp(rawXgAgainstPg, 0.35, 3.6));
  const xgFor = round1(xgForPerGame * played);
  const xgAgainst = round1(xgAgainstPerGame * played);
  const xgDelta = round1(gf - xgFor);
  const xgaDelta = round1(xgAgainst - ga);

  // 3. Shot Volume & Conversion (derived from xG & tactic shot profile)
  const shotsPerGame = round1(
    clamp(
      xgForPerGame / params.xgPerShot +
        (tacticalTempo === 'aggressive' ? 0.9 : tacticalTempo === 'cautious' ? -0.6 : 0) +
        seededUnit(baseSeed + 23) * 0.6,
      5.5,
      24.5
    )
  );
  const shotsOnTargetPerGame = round1(clamp(shotsPerGame * params.shotOnTargetRate, 1.8, shotsPerGame * 0.62));
  const shotsAgainstPerGame = round1(
    clamp(xgAgainstPerGame / params.oppXgPerShot + seededUnit(baseSeed + 31) * 0.7, 5.5, 23.5)
  );
  const totalShots = Math.max(1, shotsPerGame * played);
  const shotConversionPct = round1(clamp((gf / totalShots) * 100, 3.5, 26.0));

  // 4. Pass Accuracy & PPDA
  const passAccuracyPct = round1(
    clamp(
      params.passAccBase +
        dominanceNorm * 4.2 +
        ovrShift * 0.35 +
        (tacticalTempo === 'cautious' ? 1.5 : tacticalTempo === 'aggressive' ? -1.4 : 0) +
        profilePassDelta +
        seededUnit(baseSeed + 37) * 1.1,
      66.0,
      93.5
    )
  );
  const ppda = round1(
    clamp(params.ppdaBase + dialPreview.ppdaDelta + profilePpdaDelta - dominanceNorm * 1.8 + seededUnit(baseSeed + 43) * 0.7, 5.2, 22.0)
  );

  // 5. Real Match Results Breakdown (prefer persisted matchSummary or live outcomes!)
  const derivedSummary =
    input.matchSummary && input.matchSummary.played > 0
      ? input.matchSummary
      : summarizeMatchOutcomes(input.outcomes, played);
  const matchesExact = Boolean(
    derivedSummary &&
      derivedSummary.played >= Math.max(1, Math.min(played, 8)) &&
      (derivedSummary.totalGf === undefined || derivedSummary.totalGf === gf) &&
      (derivedSummary.totalGa === undefined || derivedSummary.totalGa === ga)
  );
  const useSummary = Boolean(
    derivedSummary && derivedSummary.played >= Math.max(1, Math.min(played, 8))
  );

  let cleanSheets = 0;
  let failedToScore = 0;
  let isExactCleanSheets = false;

  if (useSummary && derivedSummary) {
    const scale = derivedSummary.played > 0 ? played / derivedSummary.played : 1;
    cleanSheets = Math.min(played, Math.max(0, Math.round(derivedSummary.cleanSheets * (matchesExact ? 1 : scale))));
    failedToScore = Math.min(played, Math.max(0, Math.round(derivedSummary.failedToScore * (matchesExact ? 1 : scale))));
    isExactCleanSheets = matchesExact || derivedSummary.played === played;
  } else {
    const expectedCsRate = clamp(Math.exp(-Math.max(0.25, goalsAgainstPerGame)) * params.cleanSheetFactor, 0.05, 0.72);
    const expectedFtsRate = clamp(Math.exp(-Math.max(0.25, goalsForPerGame)) * (archetype === 'defensive' ? 1.08 : 0.96), 0.04, 0.65);
    cleanSheets = Math.min(played, Math.max(0, Math.round(expectedCsRate * played)));
    failedToScore = Math.min(played, Math.max(0, Math.round(expectedFtsRate * played)));
  }

  const cleanSheetPct = round1((cleanSheets / played) * 100);
  const failedToScorePct = round1((failedToScore / played) * 100);

  // 6. Plain-language tactical verdict combining finishing vs xG & league output
  let verdictLabel = 'True to System';
  let verdictTone: SeasonPerformanceStats['verdictTone'] = 'sky';
  if (xgDelta >= 4.0 || (xgDelta >= 2.2 && played <= 20)) {
    verdictLabel = 'Clinical Finishing';
    verdictTone = 'emerald';
  } else if (xgaDelta >= 4.0 || (xgaDelta >= 2.2 && played <= 20)) {
    verdictLabel = 'Brick-Wall Defence';
    verdictTone = 'emerald';
  } else if (xgDelta <= -4.0 || (xgDelta <= -2.2 && played <= 20)) {
    verdictLabel = 'Wasteful Finishing';
    verdictTone = 'rose';
  } else if (xgaDelta <= -4.0 || (xgaDelta <= -2.2 && played <= 20)) {
    verdictLabel = 'Conceding Soft Goals';
    verdictTone = 'amber';
  } else if (archetype === 'defensive' && cleanSheetPct >= 38) {
    verdictLabel = 'Fortress Mentality';
    verdictTone = 'emerald';
  } else if (archetype === 'tiki_taka' && avgPossessionPct >= 62) {
    verdictLabel = 'Total Ball Control';
    verdictTone = 'sky';
  } else if (archetype === 'gegenpressing' && ppda <= 8.2) {
    verdictLabel = 'Relentless Pressing';
    verdictTone = 'amber';
  }

  // 7. Actionable Managerial Readouts (1-2 signals tied directly to data)
  const recommendations: TacticalRecommendation[] = [];
  if (xgDelta <= -3.0 || (played <= 20 && xgDelta <= -1.8)) {
    recommendations.push({
      id: 'finishing_gap',
      title: 'Underperforming xG',
      actionHint: `Scoring ${Math.abs(xgDelta).toFixed(1)} below expected. Lower tempo to Cautious for cleaner shots or add a clinical forward.`,
      tone: 'rose',
    });
  } else if (goalsForPerGame < leagueAvgGfPerGame - 0.2 && archetype !== 'defensive') {
    recommendations.push({
      id: 'attack_blunt',
      title: 'Chance Creation Below Avg',
      actionHint: `Averaging ${goalsForPerGame.toFixed(2)} GF/G (league ${leagueAvgGfPerGame.toFixed(2)}). Shift Tempo to Aggressive or raise pressing to win higher turnovers.`,
      tone: 'amber',
    });
  }

  if (xgaDelta <= -3.0 || (played <= 20 && xgaDelta <= -1.8)) {
    recommendations.push({
      id: 'soft_goals',
      title: 'Leaking Past xGA',
      actionHint: `Conceding ${Math.abs(xgaDelta).toFixed(1)} more than expected. Drop Pressing to Mid/Low or invest in the Medical/Defensive spine.`,
      tone: 'rose',
    });
  } else if (dialPreview.fatigueRisk === 'Severe' || (ppda <= 7.8 && goalsAgainstPerGame > leagueAvgGaPerGame)) {
    recommendations.push({
      id: 'press_fatigue',
      title: 'Pressing Strain Detected',
      actionHint: `PPDA ${ppda.toFixed(1)} with ${dialPreview.fatigueRisk.toLowerCase()} fatigue load. Trim Pressing to Mid or strengthen Medical staffing to stay fresh.`,
      tone: 'amber',
    });
  }

  if (recommendations.length < 2) {
    if (xgDelta >= 3.5 && xgaDelta >= 2.0) {
      recommendations.push({
        id: 'balanced_dominance',
        title: 'Peak Tactical Execution',
        actionHint: 'Outperforming both xG and xGA. Keep your dials steady and protect squad depth for the run-in.',
        tone: 'emerald',
      });
    } else if (avgPossessionPct >= 60 && goalsForPerGame <= leagueAvgGfPerGame) {
      recommendations.push({
        id: 'sterile_possession',
        title: 'Sterile Possession',
        actionHint: `Holding ${avgPossessionPct.toFixed(1)}% ball without enough goals. Push Tempo to Aggressive to turn passes into chances.`,
        tone: 'sky',
      });
    } else if (archetype === 'defensive' && cleanSheetPct >= 36) {
      recommendations.push({
        id: 'fortress_working',
        title: 'Defensive Block Working',
        actionHint: `${cleanSheetPct.toFixed(0)}% clean sheets on ${avgPossessionPct.toFixed(1)}% possession. Stay disciplined against top-half sides.`,
        tone: 'emerald',
      });
    } else if (recommendations.length === 0) {
      recommendations.push({
        id: 'steady_system',
        title: 'Balanced Readout',
        actionHint: `System tracks close to league norms (${goalsForPerGame.toFixed(2)} GF / ${goalsAgainstPerGame.toFixed(2)} GA). Adjust Tempo or Pressing to tilt matches.`,
        tone: 'sky',
      });
    }
  }

  return {
    tacticLabel: rawTactic,
    displayTacticName: rawTactic,
    tacticalTempo,
    tacticalPressing,
    archetype,
    played,
    wins: rawWins,
    draws: rawDraws,
    losses: rawLosses,
    pts,
    pointsPerGame: round2(pointsPerGame),
    goalsFor: gf,
    goalsAgainst: ga,
    goalsForPerGame: round2(goalsForPerGame),
    goalsAgainstPerGame: round2(goalsAgainstPerGame),
    goalDiffPerGame: round2(goalDiffPerGame),
    winRatePct: round1(winRatePct),
    drawRatePct: round1(drawRatePct),
    lossRatePct: round1(lossRatePct),
    totalTeams,
    tablePos,
    attackRank,
    defenseRank,
    leagueAvgGfPerGame,
    leagueAvgGaPerGame,
    leagueAvgPpg,
    leagueMaxGfPerGame,
    leagueMaxGaPerGame,
    leagueMaxPpg,
    avgPossessionPct,
    oppPossessionPct,
    xgFor,
    xgAgainst,
    xgForPerGame,
    xgAgainstPerGame,
    xgDelta,
    xgaDelta,
    shotsPerGame,
    shotsOnTargetPerGame,
    shotsAgainstPerGame,
    shotConversionPct,
    passAccuracyPct,
    cleanSheets,
    cleanSheetPct,
    failedToScore,
    failedToScorePct,
    ppda,
    isExactMatchData: isExactCleanSheets,
    isExactCleanSheets,
    matchSummary: useSummary && derivedSummary ? derivedSummary : null,
    styleTagline: params.tagline,
    verdictLabel,
    verdictTone,
    fatigueRiskLabel: dialPreview.fatigueRisk,
    recommendations: recommendations.slice(0, 2),
  };
}
