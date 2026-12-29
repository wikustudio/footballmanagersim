import type { GameState } from '../types';
import {
  computeStadiumArchitecture,
  getEffectiveStadiumName,
  resolveClubStadiumStyle,
} from './liveSimVisualEngine';
import { resolveIconicClubStadium } from './iconicClubStadiums';
import {
  getRegionalStadiumById,
  isRegionalStadiumAllowedForRegion,
  resolveClubRegionalStadium,
  resolveClubStadiumRegion,
} from './regionalStadiums';

/**
 * Resolves the exact same stadium blueprint, iconic landmark, architectural style,
 * corner-fill geometry, VIP suite flag, trophies count, condition, and standing-section map
 * used by StadiumBowl3D / StadiumWebGL3D so non-matchday showcases (NFL, concert, esports)
 * ALWAYS render the club's exact home venue.
 */
export function resolveArenaEventStadiumSpec(
  state: Pick<
    GameState,
    | 'club'
    | 'stadiumStyle'
    | 'stadiumBlueprintId'
    | 'stadiumNamingRights'
    | 'stadiumSectionSeating'
    | 'stadiumPolicy'
    | 'vipHospitality'
    | 'stadiumCondition'
    | 'totals'
    | 'trophyHistory'
  >,
  isModActive = false
) {
  const club = state.club;
  const capacity = club.stadium || 25000;
  const homeRegion = resolveClubStadiumRegion(club.country);
  const candidateBlueprintId = state.stadiumBlueprintId ?? club.stadiumBlueprintId;
  const validExplicitBlueprintId =
    candidateBlueprintId && isRegionalStadiumAllowedForRegion(candidateBlueprintId, homeRegion)
      ? candidateBlueprintId
      : undefined;

  const explicitBlueprint = validExplicitBlueprintId
    ? getRegionalStadiumById(validExplicitBlueprintId)
    : null;

  const iconicStadium = validExplicitBlueprintId
    ? null
    : resolveIconicClubStadium(club, state.stadiumStyle, capacity);

  const effectiveStyle = explicitBlueprint
    ? explicitBlueprint.baseStyle
    : resolveClubStadiumStyle(club, state.stadiumStyle);

  const regionalStadium = explicitBlueprint
    ? explicitBlueprint
    : resolveClubRegionalStadium(
        { ...club, stadiumBlueprintId: undefined },
        capacity,
        null,
        effectiveStyle
      );

  const arch = computeStadiumArchitecture(capacity, effectiveStyle, {
    filledCorners: iconicStadium?.filledCorners,
  });

  const stadiumName = getEffectiveStadiumName(club, state.stadiumNamingRights, isModActive);
  const vipHospitalityActive = Boolean(
    state.vipHospitality || state.stadiumPolicy === 'commercial'
  );
  const trophiesWon = Math.max(
    0,
    state.totals?.trophies ?? state.trophyHistory?.length ?? 0
  );
  const stadiumCondition = state.stadiumCondition ?? 100;

  return {
    capacity,
    stadiumName,
    effectiveStyle,
    iconicStadium,
    regionalStadium,
    arch,
    vipHospitalityActive,
    stadiumSectionSeating: state.stadiumSectionSeating,
    trophiesWon,
    stadiumCondition,
  };
}
