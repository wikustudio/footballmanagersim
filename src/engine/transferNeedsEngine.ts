import { TacticalPressing, TacticalTempo, TransferTargetProfileId } from '../types';
import {
  normalizeTacticalPressing,
  normalizeTacticalTempo,
  resolveTacticalArchetype,
  TacticalArchetypeKey,
} from './seasonPerformanceStats';

export type TransferFitGrade = 'aligned' | 'complementary' | 'clash';
export type TransferNeedUrgency = 'red' | 'yellow' | 'green';

export const MAX_LOANS_PER_SEASON = 4;

export interface TransferTargetProfileSpec {
  id: TransferTargetProfileId;
  label: string;
  shortLabel: string;
  icon: string;
  idealArchetypes: TacticalArchetypeKey[];
  clashArchetypes: TacticalArchetypeKey[];
  statHook: string;
  // Per effective unit (capped at 3.0 total per profile)
  possPerUnit: number;
  passAccPerUnit: number;
  ppdaCutPerUnit: number;
  xgPerUnit: number;
  xgaCutPerUnit: number;
  feePremiumMult: number; // demand-side transfer market scarcity multiplier
  wagePctPerUnit: number; // recurring payroll premium per retained unit
}

export const TRANSFER_TARGET_ORDER: TransferTargetProfileId[] = [
  'ball_handlers',
  'pressing_engines',
  'fluid_creators',
  'direct_finishers',
  'box_defenders',
];

export const TRANSFER_TARGET_PROFILES: Record<TransferTargetProfileId, TransferTargetProfileSpec> = {
  ball_handlers: {
    id: 'ball_handlers',
    label: 'Ball Handlers',
    shortLabel: 'Ball Handlers',
    icon: 'fa-futbol',
    idealArchetypes: ['tiki_taka', 'total_football'],
    clashArchetypes: ['defensive'],
    statHook: '+Poss & Pass Acc',
    possPerUnit: 1.0,
    passAccPerUnit: 0.75,
    ppdaCutPerUnit: 0.1,
    xgPerUnit: 0.02,
    xgaCutPerUnit: 0.02,
    feePremiumMult: 1.12,
    wagePctPerUnit: 1.5,
  },
  pressing_engines: {
    id: 'pressing_engines',
    label: 'Pressing Engines',
    shortLabel: 'Press Engines',
    icon: 'fa-bolt',
    idealArchetypes: ['gegenpressing'],
    clashArchetypes: ['defensive'],
    statHook: 'Sharper PPDA & xG',
    possPerUnit: 0.45,
    passAccPerUnit: 0.1,
    ppdaCutPerUnit: 0.42,
    xgPerUnit: 0.045,
    xgaCutPerUnit: 0.015,
    feePremiumMult: 1.04,
    wagePctPerUnit: 0.8,
  },
  fluid_creators: {
    id: 'fluid_creators',
    label: 'Fluid Creators',
    shortLabel: 'Creators',
    icon: 'fa-wand-magic-sparkles',
    idealArchetypes: ['total_football', 'tiki_taka'],
    clashArchetypes: [],
    statHook: '+xG & Control',
    possPerUnit: 0.5,
    passAccPerUnit: 0.4,
    ppdaCutPerUnit: 0.12,
    xgPerUnit: 0.055,
    xgaCutPerUnit: 0.01,
    feePremiumMult: 1.1,
    wagePctPerUnit: 1.2,
  },
  direct_finishers: {
    id: 'direct_finishers',
    label: 'Direct Finishers',
    shortLabel: 'Finishers',
    icon: 'fa-crosshairs',
    idealArchetypes: ['direct_counter', 'gegenpressing'],
    clashArchetypes: [],
    statHook: 'Sharper xG & Goals',
    possPerUnit: -0.25,
    passAccPerUnit: -0.1,
    ppdaCutPerUnit: 0.05,
    xgPerUnit: 0.075,
    xgaCutPerUnit: 0.0,
    feePremiumMult: 1.18,
    wagePctPerUnit: 2.0,
  },
  box_defenders: {
    id: 'box_defenders',
    label: 'Box Defenders',
    shortLabel: 'Box Defenders',
    icon: 'fa-shield-halved',
    idealArchetypes: ['defensive', 'direct_counter'],
    clashArchetypes: ['tiki_taka'],
    statHook: 'Lower xGA & Clean Sheets',
    possPerUnit: -0.35,
    passAccPerUnit: 0.05,
    ppdaCutPerUnit: -0.15,
    xgPerUnit: 0.0,
    xgaCutPerUnit: 0.075,
    feePremiumMult: 1.0,
    wagePctPerUnit: 0.0,
  },
};

export interface TransferProfileFitResult {
  profileId: TransferTargetProfileId;
  fit: TransferFitGrade;
  label: 'System Fit' | 'Gap Fill' | 'System Clash';
  shortTag: 'Ideal' | 'Fix' | 'Clash';
  urgency: TransferNeedUrgency;
  urgencyLabel: 'Deeply Needed' | 'Could Be Better' | 'Good';
  urgencyShort: 'Needed' | 'Improve' | 'Good';
  flopRiskDelta: number; // negative reduces flop risk
  upsideBonusDelta: number; // positive increases upside chance
  summary: string;
}

export interface TeamTransferNeedInput {
  tactic?: string;
  tacticalTempo?: TacticalTempo;
  tacticalPressing?: TacticalPressing;
  squadAvgAge?: number;
  squadProfileBonus?: Partial<Record<TransferTargetProfileId, number>>;
  recentStats?: {
    xgDelta?: number;
    xgaDelta?: number;
    avgPossessionPct?: number;
    goalsForPerGame?: number;
    leagueAvgGfPerGame?: number;
    goalsAgainstPerGame?: number;
    leagueAvgGaPerGame?: number;
    ppda?: number;
  } | null;
}

export interface TeamTransferNeedSummary {
  recommendedId: TransferTargetProfileId;
  reason: string;
  secondaryId: TransferTargetProfileId | null;
  archetype: TacticalArchetypeKey;
  fitByProfile: Record<TransferTargetProfileId, TransferProfileFitResult>;
}

const ARCHETYPE_DEFAULT_PROFILE: Record<TacticalArchetypeKey, TransferTargetProfileId> = {
  tiki_taka: 'ball_handlers',
  gegenpressing: 'pressing_engines',
  total_football: 'fluid_creators',
  direct_counter: 'direct_finishers',
  defensive: 'box_defenders',
};

const ARCHETYPE_FIT_REASON: Record<TacticalArchetypeKey, string> = {
  tiki_taka: 'Tiki-Taka needs press-resistant Ball Handlers to keep control.',
  gegenpressing: 'Gegenpressing thrives on high-workrate Pressing Engines.',
  total_football: 'Total Football rewards versatile Fluid Creators across zones.',
  direct_counter: 'Direct Counter sharpens fastest with lethal Direct Finishers.',
  defensive: 'Low-block systems rely on disciplined Box Defenders.',
};

export function normalizeTransferTargetProfile(
  val?: string | null,
  fallbackTactic?: string
): TransferTargetProfileId {
  if (val && val in TRANSFER_TARGET_PROFILES) {
    return val as TransferTargetProfileId;
  }
  const arch = resolveTacticalArchetype(fallbackTactic);
  return ARCHETYPE_DEFAULT_PROFILE[arch];
}

function resolveProfileUrgency(
  profileId: TransferTargetProfileId,
  fit: TransferFitGrade,
  units: number,
  recommendedId?: TransferTargetProfileId,
  secondaryId?: TransferTargetProfileId | null
): {
  urgency: TransferNeedUrgency;
  urgencyLabel: 'Deeply Needed' | 'Could Be Better' | 'Good';
  urgencyShort: 'Needed' | 'Improve' | 'Good';
} {
  // Already well stocked -> Good (green)
  if (units >= 2.0) {
    return { urgency: 'green', urgencyLabel: 'Good', urgencyShort: 'Good' };
  }
  // Primary recommended gap / core tactical deficiency with sparse coverage -> Deeply Needed (red)
  if (recommendedId === profileId && units < 1.25) {
    return { urgency: 'red', urgencyLabel: 'Deeply Needed', urgencyShort: 'Needed' };
  }
  if (fit === 'aligned' && units < 0.75) {
    return { urgency: 'red', urgencyLabel: 'Deeply Needed', urgencyShort: 'Needed' };
  }
  // Secondary need, partially filled recommendation, or aligned/complementary with room to grow -> Could Be Better (yellow)
  if (
    recommendedId === profileId ||
    secondaryId === profileId ||
    (fit === 'aligned' && units < 2.0) ||
    (fit === 'complementary' && units < 1.25)
  ) {
    return { urgency: 'yellow', urgencyLabel: 'Could Be Better', urgencyShort: 'Improve' };
  }
  // Everything else (already covered or clash profile not requested by performance stats) -> Good (green)
  return { urgency: 'green', urgencyLabel: 'Good', urgencyShort: 'Good' };
}

export function evaluateTransferProfileFit(
  profileId: TransferTargetProfileId,
  tactic?: string,
  tacticalTempo?: TacticalTempo,
  tacticalPressing?: TacticalPressing,
  options?: {
    units?: number;
    recommendedId?: TransferTargetProfileId;
    secondaryId?: TransferTargetProfileId | null;
  }
): TransferProfileFitResult {
  const spec = TRANSFER_TARGET_PROFILES[profileId] || TRANSFER_TARGET_PROFILES.fluid_creators;
  const arch = resolveTacticalArchetype(tactic);
  const tempo = normalizeTacticalTempo(tacticalTempo);
  const pressing = normalizeTacticalPressing(tacticalPressing);

  const isIdealByArch = spec.idealArchetypes.includes(arch);
  const isIdealByDial =
    (profileId === 'pressing_engines' && (pressing === 'high' || tempo === 'aggressive')) ||
    (profileId === 'box_defenders' && pressing === 'low') ||
    (profileId === 'ball_handlers' && tempo === 'cautious' && arch !== 'defensive');

  const isClashByArch = spec.clashArchetypes.includes(arch);
  const isClashByDial =
    (profileId === 'box_defenders' && pressing === 'high' && arch === 'gegenpressing') ||
    (profileId === 'ball_handlers' && arch === 'defensive' && pressing === 'low');

  const units = typeof options?.units === 'number' ? Math.max(0, options.units) : 0;

  if (isIdealByArch || (isIdealByDial && !isClashByArch)) {
    const urg = resolveProfileUrgency(profileId, 'aligned', units, options?.recommendedId, options?.secondaryId);
    return {
      profileId: spec.id,
      fit: 'aligned',
      label: 'System Fit',
      shortTag: 'Ideal',
      ...urg,
      flopRiskDelta: -0.08,
      upsideBonusDelta: 0.16,
      summary: `${spec.statHook} · -8% flop risk (aligned with ${tactic || 'your system'}).`,
    };
  }

  if (isClashByArch || isClashByDial) {
    const urg = resolveProfileUrgency(profileId, 'clash', units, options?.recommendedId, options?.secondaryId);
    return {
      profileId: spec.id,
      fit: 'clash',
      label: 'System Clash',
      shortTag: 'Clash',
      ...urg,
      flopRiskDelta: 0.1,
      upsideBonusDelta: -0.06,
      summary: `${spec.statHook} · +10% flop risk (clashes with ${tactic || 'current'} DNA).`,
    };
  }

  const urg = resolveProfileUrgency(profileId, 'complementary', units, options?.recommendedId, options?.secondaryId);
  return {
    profileId: spec.id,
    fit: 'complementary',
    label: 'Gap Fill',
    shortTag: 'Fix',
    ...urg,
    flopRiskDelta: 0,
    upsideBonusDelta: 0.04,
    summary: `${spec.statHook} · Neutral risk (balances squad weaknesses).`,
  };
}

export function resolveTeamTransferNeed(input: TeamTransferNeedInput): TeamTransferNeedSummary {
  const arch = resolveTacticalArchetype(input.tactic);
  const defaultId = ARCHETYPE_DEFAULT_PROFILE[arch];
  let recommendedId: TransferTargetProfileId = defaultId;
  let secondaryId: TransferTargetProfileId | null = null;
  let reason = ARCHETYPE_FIT_REASON[arch];

  const stats = input.recentStats;
  if (stats) {
    const xgaLeak = typeof stats.xgaDelta === 'number' && stats.xgaDelta <= -2.2;
    const gaHigh =
      typeof stats.goalsAgainstPerGame === 'number' &&
      typeof stats.leagueAvgGaPerGame === 'number' &&
      stats.goalsAgainstPerGame > stats.leagueAvgGaPerGame + 0.25;
    const xgWaste = typeof stats.xgDelta === 'number' && stats.xgDelta <= -2.2;
    const gfLow =
      typeof stats.goalsForPerGame === 'number' &&
      typeof stats.leagueAvgGfPerGame === 'number' &&
      stats.goalsForPerGame < stats.leagueAvgGfPerGame - 0.22;
    const pressFlat =
      input.tacticalPressing === 'high' && typeof stats.ppda === 'number' && stats.ppda > 9.5;
    const lowPossControl =
      arch === 'tiki_taka' && typeof stats.avgPossessionPct === 'number' && stats.avgPossessionPct < 60;

    if (xgaLeak || gaHigh) {
      recommendedId = 'box_defenders';
      secondaryId = defaultId !== 'box_defenders' ? defaultId : null;
      reason = 'Conceding too much (high xGA) — Box Defenders stabilize the back line.';
    } else if (xgWaste || (gfLow && arch !== 'defensive')) {
      recommendedId = 'direct_finishers';
      secondaryId = defaultId !== 'direct_finishers' ? defaultId : null;
      reason = 'Finishing below xG — target Direct Finishers to convert chances.';
    } else if (pressFlat) {
      recommendedId = 'pressing_engines';
      secondaryId = defaultId !== 'pressing_engines' ? defaultId : null;
      reason = 'High press looks flat (PPDA) — add Pressing Engines with stamina.';
    } else if (lowPossControl) {
      recommendedId = 'ball_handlers';
      secondaryId = 'fluid_creators';
      reason = 'Possession slipping under Tiki-Taka — prioritize Ball Handlers.';
    }
  } else if (
    input.tacticalPressing === 'high' &&
    arch !== 'gegenpressing'
  ) {
    secondaryId = 'pressing_engines';
  }

  if (typeof input.squadAvgAge === 'number' && input.squadAvgAge >= 28.0 && recommendedId === defaultId) {
    reason = `${reason} (Aging squad: favor fresh legs.)`;
  }

  const fitByProfile = TRANSFER_TARGET_ORDER.reduce((acc, id) => {
    acc[id] = evaluateTransferProfileFit(id, input.tactic, input.tacticalTempo, input.tacticalPressing, {
      units: input.squadProfileBonus?.[id] || 0,
      recommendedId,
      secondaryId,
    });
    return acc;
  }, {} as Record<TransferTargetProfileId, TransferProfileFitResult>);

  return {
    recommendedId,
    reason,
    secondaryId,
    archetype: arch,
    fitByProfile,
  };
}

export interface SquadProfileStatModifiers {
  possDelta: number;
  passAccDelta: number;
  ppdaDelta: number;
  xgDelta: number;
  xgaDelta: number;
}

const MAX_UNITS_PER_PROFILE = 3;

export function incrementSquadProfileBonus(
  prev: Partial<Record<TransferTargetProfileId, number>> | undefined,
  profileId: TransferTargetProfileId,
  weight: number = 1
): Partial<Record<TransferTargetProfileId, number>> {
  const next: Partial<Record<TransferTargetProfileId, number>> = { ...(prev || {}) };
  const current = typeof next[profileId] === 'number' ? next[profileId]! : 0;
  next[profileId] = Math.round(Math.min(MAX_UNITS_PER_PROFILE, Math.max(0, current + weight)) * 100) / 100;
  return next;
}

/**
 * Computes bounded stat modifiers earned from signing targeted squad profiles.
 * Capped strictly so recruitment moves the needle realistically without breaking tactic identity.
 */
export function computeSquadProfileStatModifiers(
  bonus?: Partial<Record<TransferTargetProfileId, number>>
): SquadProfileStatModifiers {
  if (!bonus) {
    return { possDelta: 0, passAccDelta: 0, ppdaDelta: 0, xgDelta: 0, xgaDelta: 0 };
  }
  let poss = 0;
  let passAcc = 0;
  let ppda = 0;
  let xg = 0;
  let xga = 0;

  for (const id of TRANSFER_TARGET_ORDER) {
    const rawUnits = bonus[id];
    if (typeof rawUnits !== 'number' || rawUnits <= 0) continue;
    const units = Math.min(MAX_UNITS_PER_PROFILE, rawUnits);
    const spec = TRANSFER_TARGET_PROFILES[id];
    poss += spec.possPerUnit * units;
    passAcc += spec.passAccPerUnit * units;
    ppda -= spec.ppdaCutPerUnit * units; // negative ppda = sharper pressing
    xg += spec.xgPerUnit * units;
    xga -= spec.xgaCutPerUnit * units; // negative xga = tighter defence
  }

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const round2 = (v: number) => Math.round(v * 100) / 100;

  return {
    possDelta: round2(clamp(poss, -1.8, 3.8)),
    passAccDelta: round2(clamp(passAcc, -0.8, 2.8)),
    ppdaDelta: round2(clamp(ppda, -1.5, 0.8)),
    xgDelta: round2(clamp(xg, -0.05, 0.25)),
    xgaDelta: round2(clamp(xga, -0.25, 0.05)),
  };
}

/**
 * Returns the demand-side transfer fee multiplier for a target profile.
 */
export function getTransferProfileFeeMult(profileId?: TransferTargetProfileId | null): number {
  if (!profileId || !(profileId in TRANSFER_TARGET_PROFILES)) return 1.0;
  return TRANSFER_TARGET_PROFILES[profileId].feePremiumMult;
}

/**
 * Computes recurring squad payroll premium (%) from hoarding scarce high-demand profiles.
 * Capped at 12% so payroll pressure bites without breaking club economics.
 */
export function computeSquadProfileWageInflationPct(
  bonus?: Partial<Record<TransferTargetProfileId, number>>
): number {
  if (!bonus) return 0;
  let pct = 0;
  for (const id of TRANSFER_TARGET_ORDER) {
    const rawUnits = bonus[id];
    if (typeof rawUnits !== 'number' || rawUnits <= 0) continue;
    const units = Math.min(MAX_UNITS_PER_PROFILE, rawUnits);
    pct += units * TRANSFER_TARGET_PROFILES[id].wagePctPerUnit;
  }
  return Math.round(Math.min(12, Math.max(0, pct)) * 10) / 10;
}
