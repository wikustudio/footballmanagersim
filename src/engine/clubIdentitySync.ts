import type { Club, ClubKitConfig, GameState } from '../types';

export interface ScopedRecentSponsor {
  clubId: string | number;
  partnerName: string;
}

export interface CustomClubIdentityInput {
  name: string;
  color: string;
  logo: string;
  narrative: string;
  customKit?: ClubKitConfig;
}

export interface ModTeamMetadata {
  name?: string;
  logo?: string;
  fallbackLogo?: string;
  historicContext?: string;
}

export function isLocalUploadedLogo(logo?: string): boolean {
  if (!logo) return false;
  return logo.startsWith('data:image/') || logo.startsWith('blob:');
}

/**
 * Applies user edits from Customize Club while explicitly tracking which fields
 * were customized so startup DB hydration and Real-Name Mod toggles preserve them.
 */
export function applyCustomClubIdentity(
  prevClub: Club,
  input: CustomClubIdentityInput,
  dbBaselineClub?: Pick<Club, 'name' | 'color' | 'logo' | 'narrative'> | null
): Club {
  const nextName = input.name.trim() || prevClub.name;
  const nextColor = input.color || prevClub.color;
  const nextLogo = input.logo;
  const nextNarrative = input.narrative;

  const nameChanged = nextName !== prevClub.name;
  const hasCustomName = nameChanged
    ? dbBaselineClub
      ? nextName !== dbBaselineClub.name
      : true
    : Boolean(prevClub.hasCustomName);

  const logoChanged = (nextLogo || '') !== (prevClub.logo || '');
  const hasCustomLogo = isLocalUploadedLogo(nextLogo)
    ? true
    : logoChanged
    ? Boolean(nextLogo && nextLogo.trim() && nextLogo !== (dbBaselineClub?.logo || ''))
    : Boolean(prevClub.hasCustomLogo || isLocalUploadedLogo(prevClub.logo));

  const colorChanged = (nextColor || '').toLowerCase() !== (prevClub.color || '').toLowerCase();
  const hasCustomColor = colorChanged
    ? dbBaselineClub
      ? nextColor.toLowerCase() !== (dbBaselineClub.color || '').toLowerCase()
      : true
    : Boolean(prevClub.hasCustomColor);

  const narrativeChanged = (nextNarrative || '') !== (prevClub.narrative || '');
  const hasCustomNarrative = narrativeChanged
    ? Boolean(nextNarrative && nextNarrative.trim() && nextNarrative !== (dbBaselineClub?.narrative || ''))
    : Boolean(prevClub.hasCustomNarrative);

  return {
    ...prevClub,
    name: nextName,
    color: nextColor,
    logo: nextLogo || undefined,
    narrative: nextNarrative,
    ...(input.customKit !== undefined ? { customKit: input.customKit } : {}),
    hasCustomName,
    hasCustomLogo,
    hasCustomColor,
    hasCustomNarrative,
  };
}

/**
 * Computes the merged club state when syncing with `clubsDb` or toggling the
 * Real-Name Mod, preserving any player-customized name, uploaded/custom logo,
 * custom color, or custom narrative.
 */
export function syncClubWithDatabasePreservingCustom(
  prevClub: Club,
  dbClub: Club,
  isModActive: boolean,
  modTeam?: ModTeamMetadata,
  options?: { allowUpgradeFacilities?: boolean }
): Club {
  const preserveName = Boolean(prevClub.hasCustomName);
  const preserveLogo = Boolean(prevClub.hasCustomLogo || isLocalUploadedLogo(prevClub.logo));
  const preserveFallbackLogo = Boolean(
    prevClub.hasCustomLogo || isLocalUploadedLogo(prevClub.fallbackLogo)
  );
  const preserveColor = Boolean(prevClub.hasCustomColor);
  const preserveNarrative = Boolean(prevClub.hasCustomNarrative);

  const expectedName = preserveName
    ? prevClub.name
    : isModActive
    ? dbClub.name || modTeam?.name || prevClub.name
    : dbClub.name;

  const expectedLogo = preserveLogo
    ? prevClub.logo
    : isModActive
    ? dbClub.logo || modTeam?.logo
    : undefined;

  const expectedFallbackLogo = preserveFallbackLogo
    ? prevClub.fallbackLogo
    : isModActive
    ? dbClub.fallbackLogo || modTeam?.fallbackLogo
    : undefined;

  const expectedColor = preserveColor
    ? prevClub.color
    : prevClub.color || dbClub.color;

  const expectedNarrative = preserveNarrative
    ? prevClub.narrative
    : prevClub.narrative || (isModActive ? dbClub.narrative || modTeam?.historicContext : undefined);

  const expectedHistoricContext = isModActive
    ? dbClub.historicContext || modTeam?.historicContext
    : undefined;

  return {
    ...prevClub,
    name: expectedName,
    logo: expectedLogo,
    fallbackLogo: expectedFallbackLogo,
    color: expectedColor,
    country: dbClub.country || prevClub.country,
    stadium: Math.max(prevClub.stadium || 0, dbClub.stadium || 0),
    ...(options?.allowUpgradeFacilities
      ? {
          academyLevel: Math.max(prevClub.academyLevel || 1, dbClub.academyLevel || 1),
          medicalLevel: Math.max(prevClub.medicalLevel || 1, dbClub.medicalLevel || 1),
        }
      : {}),
    narrative: expectedNarrative,
    historicContext: expectedHistoricContext,
  };
}

/**
 * Checks whether syncing `prevClub` against `dbClub` would actually modify any
 * field, avoiding needless React state updates inside sync effects.
 */
export function isClubDatabaseSyncNeeded(
  prevClub: Club,
  dbClub: Club | undefined,
  isModActive: boolean,
  modTeam?: ModTeamMetadata
): boolean {
  if (!dbClub) return false;
  const merged = syncClubWithDatabasePreservingCustom(prevClub, dbClub, isModActive, modTeam);
  return (
    merged.name !== prevClub.name ||
    merged.logo !== prevClub.logo ||
    merged.fallbackLogo !== prevClub.fallbackLogo ||
    merged.color !== prevClub.color ||
    merged.country !== prevClub.country ||
    merged.stadium !== prevClub.stadium ||
    merged.narrative !== prevClub.narrative ||
    merged.historicContext !== prevClub.historicContext
  );
}

/**
 * Resolves the session-scoped recently signed sponsor name ONLY when it belongs
 * to the currently active club AND matches an active naming-rights deal.
 * Prevents sponsor leakage across club switches, resignations, new careers,
 * loaded saves, or terminated/expired naming-rights contracts.
 */
export function resolveScopedRecentSponsorName(
  scopedSponsor: ScopedRecentSponsor | null | undefined,
  gameState: Pick<GameState, 'stadiumNamingRights'> & { club?: Pick<Club, 'id'> } | null | undefined
): string | undefined {
  if (!scopedSponsor || !gameState?.club) return undefined;
  const partnerName = scopedSponsor.partnerName?.trim();
  if (!partnerName) return undefined;
  if (String(scopedSponsor.clubId) !== String(gameState.club.id)) return undefined;
  if (gameState.stadiumNamingRights?.partnerName?.trim() !== partnerName) return undefined;
  return partnerName;
}
