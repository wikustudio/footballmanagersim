/**
 * Late-Game Visible Campus Infrastructure Upgrades (Pure, Dependency-Free Engine)
 *
 * Designed as high-impact, visually unmistakable 3D capital investments for healthy,
 * cash-rich clubs seeking to reinvest excess reserves out of FFP Luxury Tax brackets:
 *  - trainingComplex  (Training Pitch 3D): L1 Second Floodlit Mini-Pitch | L2 Covered Fan Stand & Recovery Dome
 *  - greenSolarCampus (Commercial HQ 3D):  L1 Rooftop Solar Array & EV Bays | L2 Microgrid Wind Turbine & Pergola
 *  - heritagePlaza    (Commercial HQ 3D):  L1 Club Museum Pavilion | L2 Golden Monument Promenade & Fountain
 */

import type { CampusUpgradeId, CampusUpgrades, CapitalHistoryEntry } from '../types';

export type CampusUpgradeLevel = 0 | 1 | 2;

export interface CampusUpgradeTierSpec {
  level: 1 | 2;
  title: string;
  summary: string;
  baseCostK: number; // GER/ESP Tier 1 benchmark in thousands (K)
  effectTag: string;
}

export interface CampusUpgradeSpec {
  id: CampusUpgradeId;
  name: string;
  scene: 'training' | 'hq';
  icon: string;
  shortDesc: string;
  tiers: [CampusUpgradeTierSpec, CampusUpgradeTierSpec];
}

export const CAMPUS_UPGRADE_SPECS: readonly CampusUpgradeSpec[] = [
  {
    id: 'trainingComplex',
    name: 'Training Complex Expansion',
    scene: 'training',
    icon: 'fa-futbol',
    shortDesc: 'Expands your 3D training ground with extra pitches, recovery domes, and fan seating.',
    tiers: [
      {
        level: 1,
        title: 'Floodlit Mini-Pitch & Rebound Wing',
        summary: 'Adds a second lit turf pitch beside the main session field to ease congestion.',
        baseCostK: 22000,
        effectTag: '-8% injury wear',
      },
      {
        level: 2,
        title: 'Indoor Recovery Dome & Fan Stand',
        summary: 'Adds a geodesic indoor dome and covered viewing stand (+6 Tier 1 training fans).',
        baseCostK: 48000,
        effectTag: '-14% injury wear · +6 T1 fans',
      },
    ],
  },
  {
    id: 'greenSolarCampus',
    name: 'Solar Canopy & ESG Microgrid',
    scene: 'hq',
    icon: 'fa-solar-panel',
    shortDesc: 'Visible solar arrays, EV bays, and wind turbine cutting long-term upkeep costs.',
    tiers: [
      {
        level: 1,
        title: 'Rooftop Solar Array & EV Plaza',
        summary: 'Installs angled photovoltaic roof arrays on HQ wings and plaza EV charging bays.',
        baseCostK: 28000,
        effectTag: '-12% upkeep · +4% ESG sponsor',
      },
      {
        level: 2,
        title: 'Zero-Carbon Wind Mast & Pergola',
        summary: 'Adds a rotating HQ wind turbine and solar canopy cutting energy overhead further.',
        baseCostK: 58000,
        effectTag: '-22% upkeep · +8% ESG sponsor',
      },
    ],
  },
  {
    id: 'heritagePlaza',
    name: 'Heritage Museum & Fan Plaza',
    scene: 'hq',
    icon: 'fa-landmark',
    shortDesc: 'Turns your HQ grounds into a global tourist landmark driving permanent commercial yield.',
    tiers: [
      {
        level: 1,
        title: 'Club Museum Pavilion',
        summary: 'Constructs a glass-and-bronze heritage pavilion celebrating trophies on the HQ plinth.',
        baseCostK: 32000,
        effectTag: '+6% matchday & commercial rev',
      },
      {
        level: 2,
        title: 'Golden Statue Promenade & Fountain',
        summary: 'Unlocks a monument plaza, twin fountains, and media archway boosting global reach.',
        baseCostK: 68000,
        effectTag: '+12% matchday & commercial rev',
      },
    ],
  },
] as const;

export const getCampusUpgradeSpec = (id: CampusUpgradeId): CampusUpgradeSpec =>
  CAMPUS_UPGRADE_SPECS.find((s) => s.id === id) || CAMPUS_UPGRADE_SPECS[0];

export const normalizeCampusUpgrades = (raw?: Partial<CampusUpgrades> | null): Required<CampusUpgrades> => {
  const clamp = (v: unknown): CampusUpgradeLevel => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0;
    if (n >= 2) return 2;
    if (n === 1) return 1;
    return 0;
  };
  return {
    trainingComplex: clamp(raw?.trainingComplex),
    greenSolarCampus: clamp(raw?.greenSolarCampus),
    heritagePlaza: clamp(raw?.heritagePlaza),
  };
};

/**
 * Scales campus CapEx proportionally to country economy (`countryMult`), keeping
 * lower-economy Tier 1 clubs balanced while staying a true late-game sink in Europe.
 */
export const getCampusUpgradeCostK = (
  id: CampusUpgradeId,
  targetLevel: 1 | 2,
  countryMult: number = 1.0
): number => {
  const spec = getCampusUpgradeSpec(id);
  const tierSpec = spec.tiers[targetLevel - 1];
  const safeMult = Number.isFinite(countryMult) ? Math.max(0.18, Math.min(1.6, countryMult)) : 1.0;
  return Math.max(500, Math.round((tierSpec.baseCostK * safeMult) / 100) * 100);
};

export interface CampusUpgradeEffects {
  upkeepReductionPct: number;        // 0 | 12 | 22
  sponsorBonusPct: number;           // 0 | 4 | 8
  commercialRevenueBonusPct: number; // 0 | 6 | 12
  injuryReductionPct: number;        // 0 | 8 | 14
  extraTrainingFans: number;         // 0 | 6 (Tier 1 only)
}

export const getCampusUpgradeEffects = (raw?: Partial<CampusUpgrades> | null): CampusUpgradeEffects => {
  const u = normalizeCampusUpgrades(raw);
  return {
    upkeepReductionPct: u.greenSolarCampus === 2 ? 22 : u.greenSolarCampus === 1 ? 12 : 0,
    sponsorBonusPct: u.greenSolarCampus === 2 ? 8 : u.greenSolarCampus === 1 ? 4 : 0,
    commercialRevenueBonusPct: u.heritagePlaza === 2 ? 12 : u.heritagePlaza === 1 ? 6 : 0,
    injuryReductionPct: u.trainingComplex === 2 ? 14 : u.trainingComplex === 1 ? 8 : 0,
    extraTrainingFans: u.trainingComplex === 2 ? 6 : 0,
  };
};

export const getTotalCampusCapExK = (
  capitalHistory?: readonly CapitalHistoryEntry[] | null
): number => {
  if (!Array.isArray(capitalHistory)) return 0;
  let total = 0;
  for (let i = 0; i < capitalHistory.length; i++) {
    const entry = capitalHistory[i];
    if (entry && entry.type === 'campus_upgrade' && Number.isFinite(entry.amountK)) {
      total += Math.abs(Math.round(entry.amountK));
    }
  }
  return total;
};

export interface CampusUpgradeEvaluation {
  id: CampusUpgradeId;
  currentLevel: CampusUpgradeLevel;
  nextLevel: 1 | 2 | null;
  costK: number;
  allowed: boolean;
  reason?: string;
  spec: CampusUpgradeSpec;
  tierSpec: CampusUpgradeTierSpec | null;
}

export const evaluateCampusUpgradePurchase = (params: {
  id: CampusUpgradeId;
  campusUpgrades?: Partial<CampusUpgrades> | null;
  budgetK: number;
  clubTier: number;
  countryMult: number;
}): CampusUpgradeEvaluation => {
  const spec = getCampusUpgradeSpec(params.id);
  const normalized = normalizeCampusUpgrades(params.campusUpgrades);
  const currentLevel = normalized[params.id];
  if (currentLevel >= 2) {
    return {
      id: params.id,
      currentLevel,
      nextLevel: null,
      costK: 0,
      allowed: false,
      reason: 'Max level built',
      spec,
      tierSpec: null,
    };
  }
  const nextLevel: 1 | 2 = currentLevel === 0 ? 1 : 2;
  const tierSpec = spec.tiers[nextLevel - 1];
  const costK = getCampusUpgradeCostK(params.id, nextLevel, params.countryMult);

  if (params.clubTier > 3) {
    return {
      id: params.id,
      currentLevel,
      nextLevel,
      costK,
      allowed: false,
      reason: 'Requires Tier 3 or higher',
      spec,
      tierSpec,
    };
  }
  if (!Number.isFinite(params.budgetK) || params.budgetK < costK) {
    return {
      id: params.id,
      currentLevel,
      nextLevel,
      costK,
      allowed: false,
      reason: 'Insufficient cash reserves (cannot borrow for campus CapEx)',
      spec,
      tierSpec,
    };
  }
  return {
    id: params.id,
    currentLevel,
    nextLevel,
    costK,
    allowed: true,
    spec,
    tierSpec,
  };
};
