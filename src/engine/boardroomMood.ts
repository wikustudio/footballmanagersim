export type BoardroomMood = 'confident' | 'neutral' | 'tense';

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
