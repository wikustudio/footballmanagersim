export type BoardroomMood = 'confident' | 'neutral' | 'tense';
export type BoardroomTierStyle = 'simple' | 'modern' | 'executive';

export function resolveBoardroomMood(params: {
  boardConfidence: number;
  hasUltimatum?: boolean;
  rareEventType?: string | null;
}): BoardroomMood {
  if (
    params.hasUltimatum ||
    params.boardConfidence < 42 ||
    params.rareEventType === 'ultra_strike' ||
    params.rareEventType === 'stadium_ban'
  ) {
    return 'tense';
  }
  if (params.boardConfidence >= 68) {
    return 'confident';
  }
  return 'neutral';
}

/**
 * Maps club league tier to the 3D Boardroom architectural style:
 * - Tier 1: Executive Boardroom
 * - Tier 2–3: Modern Meeting Room
 * - Tier 4 and below: Simple Club Office table
 */
export function resolveBoardroomTierStyle(tier?: number): BoardroomTierStyle {
  const safeTier =
    typeof tier === 'number' && Number.isFinite(tier) ? Math.max(1, Math.round(tier)) : 1;
  if (safeTier === 1) return 'executive';
  if (safeTier <= 3) return 'modern';
  return 'simple';
}

export function getBoardroomTierLabel(style: BoardroomTierStyle): string {
  switch (style) {
    case 'executive':
      return 'Executive Boardroom';
    case 'modern':
      return 'Modern Meeting Room';
    case 'simple':
      return 'Simple Club Office';
  }
}

/**
 * Returns the number of spectators watching an open training session at the practice field.
 * Only top-flight (Tier 1) clubs attract touchline supporters to watch training drills.
 * Building the Level 2 Training Complex Covered Fan Stand adds +6 spectators.
 */
export function resolvePracticeFieldFanCount(
  tier?: number,
  academyLevel?: number,
  trainingComplexLevel?: number
): number {
  const safeTier =
    typeof tier === 'number' && Number.isFinite(tier) ? Math.max(1, Math.round(tier)) : 1;
  if (safeTier !== 1) return 0;
  const acad =
    typeof academyLevel === 'number' && Number.isFinite(academyLevel)
      ? Math.max(1, Math.min(5, Math.round(academyLevel)))
      : 1;
  const standBonus =
    typeof trainingComplexLevel === 'number' && Number.isFinite(trainingComplexLevel) && trainingComplexLevel >= 2
      ? 6
      : 0;
  return 10 + (acad - 1) + standBonus;
}

