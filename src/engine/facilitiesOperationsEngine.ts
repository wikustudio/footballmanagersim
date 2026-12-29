import {
  FacilityInvestmentLevel,
  TacticalPressing,
  TacticalTempo,
  YouthIntakeCycle,
} from '../types';
import { evaluateFixtureCongestion } from './macroRealismEngine';

export interface FacilityTierMeta {
  tier: number;
  label: string;
  shortLabel: string;
  desc: string;
}

export const ACADEMY_TIER_LABELS: Record<number, FacilityTierMeta> = {
  1: {
    tier: 1,
    label: 'Basic Pitches',
    shortLabel: 'Basic Pitches',
    desc: 'Local trials and minimal coaching contact hours.',
  },
  2: {
    tier: 2,
    label: 'Youth Wing',
    shortLabel: 'Youth Wing',
    desc: 'Dedicated age-group squads and basic contract protection.',
  },
  3: {
    tier: 3,
    label: 'Regional Hub',
    shortLabel: 'Regional Hub',
    desc: 'Structured pathway with video review and regional scouting.',
  },
  4: {
    tier: 4,
    label: 'National Centre',
    shortLabel: 'National Centre',
    desc: 'Residential campus attracting top domestic prospects.',
  },
  5: {
    tier: 5,
    label: 'Global Benchmark',
    shortLabel: 'Global Benchmark',
    desc: 'World-renowned academy pipeline with solidarity revenue and full retention.',
  },
};

export const MEDICAL_TIER_LABELS: Record<number, FacilityTierMeta> = {
  1: {
    tier: 1,
    label: 'Matchday Physio',
    shortLabel: 'Matchday Physio',
    desc: 'Part-time treatment room handling routine knocks.',
  },
  2: {
    tier: 2,
    label: 'Club Clinic',
    shortLabel: 'Club Clinic',
    desc: 'Dedicated physio team cutting emergency rehab costs in half.',
  },
  3: {
    tier: 3,
    label: 'Sports Science Lab',
    shortLabel: 'Sports Science Lab',
    desc: 'GPS load tracking and cryo recovery preventing major wear.',
  },
  4: {
    tier: 4,
    label: 'Performance Centre',
    shortLabel: 'Performance Centre',
    desc: 'Integrated conditioning hub buffering veteran fatigue and soft-tissue risk.',
  },
  5: {
    tier: 5,
    label: 'Elite Biomechanics Hub',
    shortLabel: 'Biomechanics Hub',
    desc: 'Cutting-edge injury analytics with preventative screening and peak longevity.',
  },
};

export interface InvestmentProfile {
  key: FacilityInvestmentLevel;
  label: string;
  upkeepMultiplier: number;
  summary: string;
}

export const FACILITY_INVESTMENT_PROFILES: Record<FacilityInvestmentLevel, InvestmentProfile> = {
  lean: {
    key: 'lean',
    label: 'Lean',
    upkeepMultiplier: 0.82,
    summary: 'Saves 18% on annual upkeep with tighter staffing and slower turnaround.',
  },
  standard: {
    key: 'standard',
    label: 'Standard',
    upkeepMultiplier: 1.0,
    summary: 'Balanced operating budget matched to your facility infrastructure.',
  },
  ambitious: {
    key: 'ambitious',
    label: 'Ambitious',
    upkeepMultiplier: 1.28,
    summary: '+28% operating spend for sharper scouting/recovery staffing.',
  },
};

export const FACILITY_INVESTMENT_ORDER: FacilityInvestmentLevel[] = ['lean', 'standard', 'ambitious'];

export function normalizeFacilityInvestment(val?: string | null): FacilityInvestmentLevel {
  if (val === 'lean' || val === 'ambitious' || val === 'standard') return val;
  return 'standard';
}

export function getFacilityInvestmentMultiplier(level?: FacilityInvestmentLevel | null): number {
  return FACILITY_INVESTMENT_PROFILES[normalizeFacilityInvestment(level)].upkeepMultiplier;
}

export function getAcademyTierMeta(level: number = 1): FacilityTierMeta {
  const safe = Math.max(1, Math.min(5, Math.round(level || 1)));
  return ACADEMY_TIER_LABELS[safe];
}

export function getMedicalTierMeta(level: number = 1): FacilityTierMeta {
  const safe = Math.max(1, Math.min(5, Math.round(level || 1)));
  return MEDICAL_TIER_LABELS[safe];
}

export interface YouthIntakeCycleMeta {
  cycle: YouthIntakeCycle;
  label: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
  starMult: number;
  topMult: number;
  desc: string;
}

const INTAKE_CYCLE_META: Record<YouthIntakeCycle, YouthIntakeCycleMeta> = {
  dry_spell: {
    cycle: 'dry_spell',
    label: 'Dry Spell',
    tone: 'rose',
    starMult: 0.45,
    topMult: 0.68,
    desc: 'Thin local age group this year — rely on patience or target scouting.',
  },
  steady_crop: {
    cycle: 'steady_crop',
    label: 'Steady Crop',
    tone: 'sky',
    starMult: 0.9,
    topMult: 0.95,
    desc: 'Normal annual cohort with dependable squad-depth profiles.',
  },
  promising_class: {
    cycle: 'promising_class',
    label: 'Promising Class',
    tone: 'emerald',
    starMult: 1.35,
    topMult: 1.25,
    desc: 'Strong regional intake with multiple first-team-ready prospects.',
  },
  golden_generation: {
    cycle: 'golden_generation',
    label: 'Golden Generation',
    tone: 'amber',
    starMult: 1.9,
    topMult: 1.45,
    desc: 'Rare banner year — elevated odds for a breakthrough wonderkid.',
  },
};

export function getYouthIntakeCycleMeta(cycle?: YouthIntakeCycle | null): YouthIntakeCycleMeta {
  return INTAKE_CYCLE_META[cycle || 'steady_crop'];
}

function deterministicUnit(seed: number): number {
  let h = seed | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Deterministic annual Youth Intake Cycle tied to club + year + infrastructure.
 * Even a Global Benchmark academy experiences Dry Spells and Golden Generations
 * instead of guaranteeing top wonderkids every single click.
 */
export function resolveAnnualYouthIntakeCycle(params: {
  year: number;
  clubId?: number | string;
  academyLevel?: number;
  investment?: FacilityInvestmentLevel;
  existingYear?: number;
  existingCycle?: YouthIntakeCycle;
}): YouthIntakeCycle {
  if (
    params.existingYear === params.year &&
    params.existingCycle &&
    params.existingCycle in INTAKE_CYCLE_META
  ) {
    return params.existingCycle;
  }

  const lvl = Math.max(1, Math.min(5, Math.round(params.academyLevel || 1)));
  const inv = normalizeFacilityInvestment(params.investment);
  const clubSeed = String(params.clubId ?? 0)
    .split('')
    .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const roll = deterministicUnit(params.year * 977 + clubSeed * 31 + lvl * 13);

  // Subtle shift by investment & infrastructure — Dry Spells still exist even at top tier!
  const invBonus = inv === 'ambitious' ? 0.06 : inv === 'lean' ? -0.07 : 0;
  const lvlBonus = (lvl - 1) * 0.02;
  const adjusted = Math.max(0, Math.min(0.999, roll + invBonus + lvlBonus));

  if (adjusted < 0.22) return 'dry_spell';
  if (adjusted < 0.64) return 'steady_crop';
  if (adjusted < 0.89) return 'promising_class';
  return 'golden_generation';
}

export interface AcademyOperationsSummary {
  level: number;
  tierLabel: string;
  nextTierLabel: string | null;
  tierDesc: string;
  investment: FacilityInvestmentLevel;
  investmentLabel: string;
  upkeepMultiplier: number;
  intakeCycle: YouthIntakeCycle;
  intakeLabel: string;
  intakeTone: 'emerald' | 'sky' | 'amber' | 'rose';
  intakeDesc: string;
  pathwayScore: number; // 0..100 operational effectiveness
  starChancePct: number; // Realistic diminishing-returns generational probability
  topChancePct: number; // Top prospect probability
  coachSynergyNote: string;
  operationalSummary: string;
}

export function resolveAcademyOperations(params: {
  academyLevel?: number;
  investment?: FacilityInvestmentLevel;
  scoutingDialPct?: number;
  year?: number;
  clubId?: number | string;
  existingIntakeYear?: number;
  existingIntakeCycle?: YouthIntakeCycle;
  coach?: any;
  clubIdentity?: string;
  hasTalentscoutSkill?: boolean;
}): AcademyOperationsSummary {
  const level = Math.max(1, Math.min(5, Math.round(params.academyLevel || 1)));
  const tierMeta = getAcademyTierMeta(level);
  const nextTierLabel = level < 5 ? getAcademyTierMeta(level + 1).label : null;
  const investment = normalizeFacilityInvestment(params.investment);
  const invProfile = FACILITY_INVESTMENT_PROFILES[investment];

  const intakeCycle = resolveAnnualYouthIntakeCycle({
    year: params.year || 2026,
    clubId: params.clubId,
    academyLevel: level,
    investment,
    existingYear: params.existingIntakeYear,
    existingCycle: params.existingIntakeCycle,
  });
  const intakeMeta = getYouthIntakeCycleMeta(intakeCycle);

  // Diminishing-returns curve for infrastructure tiers (prevents linear runaway at top end)
  const infraStarCurve = [0, 0.03, 0.055, 0.078, 0.098, 0.115][level];
  const infraTopCurve = [0, 0.14, 0.21, 0.27, 0.32, 0.36][level];

  const dialBonus = Math.max(0, Math.min(50, params.scoutingDialPct || 0)) / 100;
  const invStarMult = investment === 'ambitious' ? 1.18 : investment === 'lean' ? 0.78 : 1.0;
  const invTopMult = investment === 'ambitious' ? 1.12 : investment === 'lean' ? 0.85 : 1.0;

  let coachStarDelta = 0;
  let coachTopDelta = 0;
  let coachPathwayDelta = 0;
  let coachSynergyNote = 'No head coach guiding the pathway';

  if (params.coach) {
    const rawNurturing = params.coach.hiddenAttributes?.youthNurturing;
    const nurturing =
      typeof rawNurturing === 'number' && Number.isFinite(rawNurturing)
        ? rawNurturing
        : (() => {
            const cSeed = String(params.coach.id || params.coach.name || 'hc')
              .split('')
              .reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 13);
            return Math.round(8 + deterministicUnit(cSeed * 19 + 7) * 7);
          })();
    const isWhisperer =
      params.coach.strength === 'Youth Whisperer' ||
      params.coach.strength === 'Youth Focus' ||
      params.coach.coachArchetype === 'youth_visionary';
    const hasApathy = params.coach.weakness === 'Youth Apathy';

    coachPathwayDelta = (nurturing - 10) * 2.2 + (isWhisperer ? 10 : 0) - (hasApathy ? 14 : 0);
    coachStarDelta = isWhisperer ? 0.045 : hasApathy ? -0.03 : (nurturing - 11) * 0.004;
    coachTopDelta = isWhisperer ? 0.08 : hasApathy ? -0.06 : (nurturing - 11) * 0.007;

    if (hasApathy) {
      coachSynergyNote = `${params.coach.name} neglects U19 integration — slower breakthroughs.`;
    } else if (isWhisperer || nurturing >= 15) {
      coachSynergyNote = `${params.coach.name} actively champions youth minutes & faster maturation.`;
    } else {
      coachSynergyNote = `${params.coach.name} offers steady, selective academy integration.`;
    }
  }

  const identityStar = params.clubIdentity === 'wonderkid' ? 0.04 : 0;
  const identityTop = params.clubIdentity === 'wonderkid' ? 0.06 : 0;
  const skillStar = params.hasTalentscoutSkill ? 0.035 : 0;
  const skillTop = params.hasTalentscoutSkill ? 0.06 : 0;

  // Hard realistic ceiling so even peak setup never guarantees nonstop wonderkids
  const starProb = Math.max(
    0.01,
    Math.min(
      0.34,
      (infraStarCurve + dialBonus * 0.05 + identityStar + skillStar + coachStarDelta) *
        invStarMult *
        intakeMeta.starMult
    )
  );
  const topProb = Math.max(
    0.08,
    Math.min(
      0.56,
      (infraTopCurve + dialBonus * 0.1 + identityTop + skillTop + coachTopDelta) *
        invTopMult *
        intakeMeta.topMult
    )
  );

  // Operational Pathway Score (0..100)
  const infraPathway = [0, 26, 42, 58, 72, 82][level];
  const invPathway = investment === 'ambitious' ? 8 : investment === 'lean' ? -9 : 0;
  const cyclePathway =
    intakeCycle === 'golden_generation'
      ? 10
      : intakeCycle === 'promising_class'
      ? 5
      : intakeCycle === 'dry_spell'
      ? -8
      : 0;
  const pathwayScore = Math.max(
    12,
    Math.min(98, Math.round(infraPathway + invPathway + cyclePathway + coachPathwayDelta + dialBonus * 10))
  );

  const starChancePct = Math.round(starProb * 1000) / 10;
  const topChancePct = Math.round(topProb * 1000) / 10;

  const operationalSummary = `${tierMeta.label} · ${intakeMeta.label} intake · ${starChancePct}% breakthrough odds.`;

  const dialPct = Math.max(0, Math.min(50, Math.round(params.scoutingDialPct || 0)));
  const displayInvestmentLabel =
    dialPct >= 35
      ? `Peak (+${dialPct}%)`
      : dialPct > 0
      ? `Boosted (+${dialPct}%)`
      : invProfile.label;

  return {
    level,
    tierLabel: tierMeta.label,
    nextTierLabel,
    tierDesc: tierMeta.desc,
    investment,
    investmentLabel: displayInvestmentLabel,
    upkeepMultiplier: invProfile.upkeepMultiplier,
    intakeCycle,
    intakeLabel: intakeMeta.label,
    intakeTone: intakeMeta.tone,
    intakeDesc: intakeMeta.desc,
    pathwayScore,
    starChancePct,
    topChancePct,
    coachSynergyNote,
    operationalSummary,
  };
}

export interface MedicalOperationsSummary {
  level: number;
  tierLabel: string;
  nextTierLabel: string | null;
  tierDesc: string;
  investment: FacilityInvestmentLevel;
  investmentLabel: string;
  upkeepMultiplier: number;
  recoverySpeedPct: number; // +X% faster recovery
  injuryRiskReductionPct: number; // -X% soft tissue / match load injury risk
  reinjuryPreventionPct: number; // % chance to prevent setback/re-injury
  loadStatus: 'Fresh' | 'Managed' | 'Stretched' | 'Overloaded';
  loadTone: 'emerald' | 'sky' | 'amber' | 'rose';
  loadScore: number; // 0..100
  intensityNote: string;
  operationalSummary: string;
}

export function resolveMedicalOperations(params: {
  medicalLevel?: number;
  investment?: FacilityInvestmentLevel;
  tactic?: string;
  tacticalTempo?: TacticalTempo;
  tacticalPressing?: TacticalPressing;
  activeFronts?: number;
  squadSize?: number;
  squadAvgAge?: number;
  cmoLevel?: number;
  trainingComplexLevel?: number;
}): MedicalOperationsSummary {
  const level = Math.max(1, Math.min(5, Math.round(params.medicalLevel || 1)));
  const tierMeta = getMedicalTierMeta(level);
  const nextTierLabel = level < 5 ? getMedicalTierMeta(level + 1).label : null;
  const investment = normalizeFacilityInvestment(params.investment);
  const invProfile = FACILITY_INVESTMENT_PROFILES[investment];

  // Diminishing returns operational percentages (never 100% injury immunity!)
  const baseRecovery = [0, 8, 22, 36, 48, 56][level];
  const baseRiskCut = [0, 6, 18, 30, 41, 49][level];
  const baseReinjury = [0, 12, 28, 44, 58, 68][level];

  const invDelta = investment === 'ambitious' ? 9 : investment === 'lean' ? -10 : 0;
  const cmoBonus = Math.max(0, Math.min(3, params.cmoLevel || 0)) * 5;

  const recoverySpeedPct = Math.max(4, Math.min(72, baseRecovery + invDelta + cmoBonus));
  const injuryRiskReductionPct = Math.max(3, Math.min(64, baseRiskCut + Math.round(invDelta * 0.85) + cmoBonus));
  const reinjuryPreventionPct = Math.max(8, Math.min(82, baseReinjury + Math.round(invDelta * 0.9) + cmoBonus));

  const cong = evaluateFixtureCongestion({
    activeFronts: params.activeFronts ?? 2,
    tactic: params.tactic || 'Total Football',
    tacticalTempo: params.tacticalTempo,
    tacticalPressing: params.tacticalPressing,
    squadSize: params.squadSize ?? 24,
    medicalLevel: level,
    medicalInvestment: investment,
    squadAvgAge: params.squadAvgAge ?? 25.8,
    cmoLevel: params.cmoLevel ?? 0,
    trainingComplexLevel: params.trainingComplexLevel ?? 0,
  });

  const loadStatus: MedicalOperationsSummary['loadStatus'] =
    cong.status === 'overloaded'
      ? 'Overloaded'
      : cong.status === 'strained'
      ? 'Stretched'
      : cong.status === 'managed'
      ? 'Managed'
      : 'Fresh';

  const loadTone: MedicalOperationsSummary['loadTone'] =
    loadStatus === 'Overloaded'
      ? 'rose'
      : loadStatus === 'Stretched'
      ? 'amber'
      : loadStatus === 'Managed'
      ? 'sky'
      : 'emerald';

  const isHighDemand =
    params.tactic === 'Gegenpressing' ||
    params.tacticalTempo === 'aggressive' ||
    params.tacticalPressing === 'high';

  const intensityNote =
    loadStatus === 'Overloaded'
      ? 'Heavy press/fixture demand is outpacing recovery — dial back tempo or deepen the squad.'
      : loadStatus === 'Stretched'
      ? isHighDemand
        ? 'Aggressive tactical demands are testing department capacity across multiple fronts.'
        : 'Busy calendar requires careful rotation and monitoring.'
      : loadStatus === 'Managed'
      ? 'Workload is within sustainable limits for your current clinic capacity.'
      : 'Players are recovering cleanly with low soft-tissue strain.';

  const operationalSummary = `${tierMeta.label} · ${loadStatus} load (${cong.loadScore}/100) · -${injuryRiskReductionPct}% injury risk.`;

  return {
    level,
    tierLabel: tierMeta.label,
    nextTierLabel,
    tierDesc: tierMeta.desc,
    investment,
    investmentLabel: invProfile.label,
    upkeepMultiplier: invProfile.upkeepMultiplier,
    recoverySpeedPct,
    injuryRiskReductionPct,
    reinjuryPreventionPct,
    loadStatus,
    loadTone,
    loadScore: cong.loadScore,
    intensityNote,
    operationalSummary,
  };
}
