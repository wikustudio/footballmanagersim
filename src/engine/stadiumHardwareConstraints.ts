import type {
  StadiumFloodlightType,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
} from '../types';

export const CENTER_CUBE_MIN_CAPACITY = 50000;
export const ARCH_CROWN_MIN_CAPACITY = 35000;
export const CABLE_TENSION_MIN_CAPACITY = 25000;
export const FLOATING_RING_MIN_CAPACITY = 15000;
export const HALO_PADDLES_MIN_CAPACITY = 15000;
export const RIBBON_WALL_MIN_CAPACITY = 15000;
export const DUAL_JUMBOTRON_MIN_CAPACITY = 12000;
export const LED_GANTRIES_MIN_CAPACITY = 10000;
export const TWIN_TOWERS_MIN_CAPACITY = 8000;

export interface HardwareConstraintResult {
  allowed: boolean;
  /** Concise UI lock badge (e.g. "50k+ · Roof", "Roof required") */
  shortBadge?: string;
  /** Human-readable explanation for tooltips / toasts */
  reason?: string;
  /** Safe fallback option when current hardware is structurally invalid */
  fallbackId?: string;
}

export interface StadiumHardwareConstraintContext {
  capacity: number;
  /** Whether the venue currently has a structural roof canopy (false on open_air or unroofed amateur ground) */
  hasRoof: boolean;
  /** Whether all 4 sides of the stadium have stands (required for 4-corner suspended center cube) */
  hasAllFourStands?: boolean;
}

export interface ReconcileStadiumHardwareInput {
  capacity: number;
  /** Whether the venue's base ground/architecture provides a roof when roofType === 'auto' */
  autoHasRoof: boolean;
  hasAllFourStands?: boolean;
  roofType?: StadiumRoofType;
  roofMaterial?: StadiumRoofMaterial;
  floodlightType?: StadiumFloodlightType;
  scoreboardType?: StadiumScoreboardType;
}

export interface ReconcileStadiumHardwareResult {
  roofType: StadiumRoofType;
  roofMaterial: StadiumRoofMaterial;
  floodlightType: StadiumFloodlightType;
  scoreboardType: StadiumScoreboardType;
  effectiveHasRoof: boolean;
  changedKeys: Array<'roofType' | 'roofMaterial' | 'floodlightType' | 'scoreboardType'>;
  reasons: string[];
}

export function resolveEffectiveRoofPresence(
  roofType: StadiumRoofType | undefined,
  autoHasRoof: boolean
): boolean {
  if (roofType === 'open_air') return false;
  if (roofType && roofType !== 'auto') return true;
  return autoHasRoof;
}

export function evaluateRoofOptionConstraint(
  roofId: StadiumRoofType,
  capacity: number
): HardwareConstraintResult {
  const cap = Math.max(0, Math.round(capacity || 0));
  if (roofId === 'floating_ring' && cap < FLOATING_RING_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '15k+ seats',
      reason: 'Modern Floating Halo requires at least 15,000 seats for a full 4-stand bowl.',
      fallbackId: 'truss_canopy',
    };
  }
  if (roofId === 'cable_tension' && cap < CABLE_TENSION_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '25k+ seats',
      reason: 'Cable-Stayed Masts require a stadium capacity of at least 25,000 seats.',
      fallbackId: 'truss_canopy',
    };
  }
  if (roofId === 'arch_crown' && cap < ARCH_CROWN_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '35k+ seats',
      reason: 'Signature Sky Arch requires a major arena of at least 35,000 seats.',
      fallbackId: 'truss_canopy',
    };
  }
  return { allowed: true };
}

export function evaluateRoofMaterialConstraint(
  materialId: StadiumRoofMaterial,
  hasRoof: boolean
): HardwareConstraintResult {
  if (materialId === 'auto') return { allowed: true };
  if (!hasRoof) {
    return {
      allowed: false,
      shortBadge: 'Roof required',
      reason: 'Install a roof canopy first to customize roof material.',
      fallbackId: 'auto',
    };
  }
  return { allowed: true };
}

export function evaluateFloodlightOptionConstraint(
  lightsId: StadiumFloodlightType,
  ctx: StadiumHardwareConstraintContext
): HardwareConstraintResult {
  const cap = Math.max(0, Math.round(ctx.capacity || 0));
  if (lightsId === 'auto' || lightsId === 'classic_pylons') {
    return { allowed: true };
  }
  if (lightsId === 'twin_towers' && cap < TWIN_TOWERS_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '8k+ seats',
      reason: 'Twin-Mast Towers require a stadium of at least 8,000 seats.',
      fallbackId: 'classic_pylons',
    };
  }
  if (lightsId === 'modern_ring' && !ctx.hasRoof) {
    return {
      allowed: false,
      shortBadge: 'Roof required',
      reason: 'Integrated Roof LEDs require a covered stadium roof.',
      fallbackId: 'classic_pylons',
    };
  }
  if (lightsId === 'led_gantries') {
    if (!ctx.hasRoof && cap < LED_GANTRIES_MIN_CAPACITY) {
      return {
        allowed: false,
        shortBadge: '10k+ · Roof',
        reason: 'Sideline Light Gantries require a roof canopy and at least 10,000 seats.',
        fallbackId: 'classic_pylons',
      };
    }
    if (!ctx.hasRoof) {
      return {
        allowed: false,
        shortBadge: 'Roof required',
        reason: 'Sideline Light Gantries bolt onto covered sideline roofs.',
        fallbackId: 'classic_pylons',
      };
    }
    if (cap < LED_GANTRIES_MIN_CAPACITY) {
      return {
        allowed: false,
        shortBadge: '10k+ seats',
        reason: 'Sideline Light Gantries require at least 10,000 seats.',
        fallbackId: 'classic_pylons',
      };
    }
  }
  if (lightsId === 'halo_paddles') {
    if (!ctx.hasRoof && cap < HALO_PADDLES_MIN_CAPACITY) {
      return {
        allowed: false,
        shortBadge: '15k+ · Roof',
        reason: 'Olympic Light Paddles require a covered roof ring and at least 15,000 seats.',
        fallbackId: 'classic_pylons',
      };
    }
    if (!ctx.hasRoof) {
      return {
        allowed: false,
        shortBadge: 'Roof required',
        reason: 'Olympic Light Paddles mount around a covered roof perimeter.',
        fallbackId: 'classic_pylons',
      };
    }
    if (cap < HALO_PADDLES_MIN_CAPACITY) {
      return {
        allowed: false,
        shortBadge: '15k+ seats',
        reason: 'Olympic Light Paddles require at least 15,000 seats.',
        fallbackId: 'classic_pylons',
      };
    }
  }
  return { allowed: true };
}

export function evaluateScoreboardOptionConstraint(
  boardId: StadiumScoreboardType,
  ctx: StadiumHardwareConstraintContext
): HardwareConstraintResult {
  const cap = Math.max(0, Math.round(ctx.capacity || 0));
  const hasAllFour = ctx.hasAllFourStands !== false;
  if (boardId === 'auto' || boardId === 'classic_corner' || boardId === 'retro_clock') {
    return { allowed: true };
  }
  if (boardId === 'dual_jumbotron' && cap < DUAL_JUMBOTRON_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '12k+ seats',
      reason: 'Dual End-Zone Screens require a stadium of at least 12,000 seats.',
      fallbackId: 'classic_corner',
    };
  }
  if (boardId === 'ribbon_wall' && cap < RIBBON_WALL_MIN_CAPACITY) {
    return {
      allowed: false,
      shortBadge: '15k+ seats',
      reason: 'Panoramic LED Wall requires a stadium of at least 15,000 seats.',
      fallbackId: 'classic_corner',
    };
  }
  if (boardId === 'center_halo') {
    const needsCap = cap < CENTER_CUBE_MIN_CAPACITY;
    const needsRoof = !ctx.hasRoof;
    const needsFourStands = !hasAllFour;
    if (needsCap || needsRoof || needsFourStands) {
      const fallback = cap >= DUAL_JUMBOTRON_MIN_CAPACITY ? 'dual_jumbotron' : 'classic_corner';
      if (needsCap && needsRoof) {
        return {
          allowed: false,
          shortBadge: '50k+ · Roof',
          reason:
            '360° Suspended Center Cube requires a covered roof structure and at least 50,000 seats to anchor tension cables.',
          fallbackId: fallback,
        };
      }
      if (needsCap) {
        return {
          allowed: false,
          shortBadge: '50k+ seats',
          reason:
            '360° Suspended Center Cube requires at least 50,000 seats for roof cable span clearance.',
          fallbackId: fallback,
        };
      }
      if (needsRoof) {
        return {
          allowed: false,
          shortBadge: 'Roof required',
          reason:
            '360° Suspended Center Cube requires a covered roof to anchor its tension cables.',
          fallbackId: fallback,
        };
      }
      return {
        allowed: false,
        shortBadge: '4 stands req.',
        reason:
          '360° Suspended Center Cube requires an enclosed 4-stand stadium structure.',
        fallbackId: fallback,
      };
    }
  }
  return { allowed: true };
}

export function reconcileStadiumHardware(
  input: ReconcileStadiumHardwareInput
): ReconcileStadiumHardwareResult {
  const cap = Math.max(0, Math.round(input.capacity || 0));
  const changedKeys: Array<'roofType' | 'roofMaterial' | 'floodlightType' | 'scoreboardType'> = [];
  const reasons: string[] = [];

  let roofType: StadiumRoofType = input.roofType || 'auto';
  const roofCheck = evaluateRoofOptionConstraint(roofType, cap);
  if (!roofCheck.allowed) {
    roofType = (roofCheck.fallbackId as StadiumRoofType) || 'auto';
    changedKeys.push('roofType');
    if (roofCheck.reason) reasons.push(roofCheck.reason);
  }

  const effectiveHasRoof = resolveEffectiveRoofPresence(roofType, input.autoHasRoof);

  let roofMaterial: StadiumRoofMaterial = input.roofMaterial || 'auto';
  const matCheck = evaluateRoofMaterialConstraint(roofMaterial, effectiveHasRoof);
  if (!matCheck.allowed) {
    roofMaterial = 'auto';
    changedKeys.push('roofMaterial');
    if (matCheck.reason) reasons.push(matCheck.reason);
  }

  let floodlightType: StadiumFloodlightType = input.floodlightType || 'auto';
  const lightsCheck = evaluateFloodlightOptionConstraint(floodlightType, {
    capacity: cap,
    hasRoof: effectiveHasRoof,
    hasAllFourStands: input.hasAllFourStands,
  });
  if (!lightsCheck.allowed) {
    floodlightType = (lightsCheck.fallbackId as StadiumFloodlightType) || 'classic_pylons';
    changedKeys.push('floodlightType');
    if (lightsCheck.reason) reasons.push(lightsCheck.reason);
  }

  let scoreboardType: StadiumScoreboardType = input.scoreboardType || 'auto';
  const boardCheck = evaluateScoreboardOptionConstraint(scoreboardType, {
    capacity: cap,
    hasRoof: effectiveHasRoof,
    hasAllFourStands: input.hasAllFourStands,
  });
  if (!boardCheck.allowed) {
    scoreboardType = (boardCheck.fallbackId as StadiumScoreboardType) || 'classic_corner';
    changedKeys.push('scoreboardType');
    if (boardCheck.reason) reasons.push(boardCheck.reason);
  }

  return {
    roofType,
    roofMaterial,
    floodlightType,
    scoreboardType,
    effectiveHasRoof,
    changedKeys,
    reasons,
  };
}
