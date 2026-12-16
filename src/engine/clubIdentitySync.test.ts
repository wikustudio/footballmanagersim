import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Club } from '../types';
import {
  applyCustomClubIdentity,
  isClubDatabaseSyncNeeded,
  isLocalUploadedLogo,
  resolveScopedRecentSponsorName,
  syncClubWithDatabasePreservingCustom,
} from './clubIdentitySync';
import { autoRepairSingleClub, resolveHistoryClubDisplay } from '../utils/modSafeguards';

const BASE_DB_CLUB: Club = {
  id: 1,
  name: 'Bavaria München',
  tier: 1,
  baseOvr: 86,
  ovr: 87,
  color: '#dc2626',
  stadium: 75000,
  country: 'GER',
  academyLevel: 4,
  medicalLevel: 4,
  narrative: 'Default narrative',
};

const MOD_DB_CLUB: Club = {
  ...BASE_DB_CLUB,
  name: 'FC Bayern München',
  logo: 'https://example.com/bayern.png',
  fallbackLogo: 'https://example.com/bayern-fallback.png',
  narrative: 'Real-name mod narrative',
  historicContext: 'Record German champions',
};

test('applyCustomClubIdentity preserves custom name, URL logo, color, and narrative across reloads and mod toggles', () => {
  const customized = applyCustomClubIdentity(
    BASE_DB_CLUB,
    {
      name: 'FC Audit Verified',
      color: '#0f766e',
      logo: 'https://cdn.example.com/my-custom-crest.png',
      narrative: 'Built from scratch in our club takeover.',
    },
    BASE_DB_CLUB
  );

  assert.equal(customized.hasCustomName, true);
  assert.equal(customized.hasCustomLogo, true);
  assert.equal(customized.hasCustomColor, true);
  assert.equal(customized.hasCustomNarrative, true);

  // Toggling Real-Name Mod ON keeps custom name, URL logo, color, and narrative
  const syncedModOn = syncClubWithDatabasePreservingCustom(customized, MOD_DB_CLUB, true, {
    name: 'FC Bayern München',
    logo: 'https://example.com/bayern.png',
    historicContext: 'Record German champions',
  });
  assert.equal(syncedModOn.name, 'FC Audit Verified');
  assert.equal(syncedModOn.logo, 'https://cdn.example.com/my-custom-crest.png');
  assert.equal(syncedModOn.color, '#0f766e');
  assert.equal(syncedModOn.narrative, 'Built from scratch in our club takeover.');

  // Toggling Real-Name Mod OFF keeps custom identity intact
  const syncedModOff = syncClubWithDatabasePreservingCustom(syncedModOn, BASE_DB_CLUB, false);
  assert.equal(syncedModOff.name, 'FC Audit Verified');
  assert.equal(syncedModOff.logo, 'https://cdn.example.com/my-custom-crest.png');
  assert.equal(syncedModOff.color, '#0f766e');
  assert.equal(syncedModOff.narrative, 'Built from scratch in our club takeover.');
  assert.equal(isClubDatabaseSyncNeeded(syncedModOff, BASE_DB_CLUB, false), false);

  // Startup hydration and modSafeguards also honor custom flags in both mod states
  const repairedModOn = autoRepairSingleClub(customized, true);
  assert.equal(repairedModOn.name, 'FC Audit Verified');
  assert.equal(repairedModOn.logo, 'https://cdn.example.com/my-custom-crest.png');
  assert.equal(repairedModOn.color, '#0f766e');

  const resolvedModOff = resolveHistoryClubDisplay(customized, false);
  assert.equal(resolvedModOff.name, 'FC Audit Verified');
  assert.equal(resolvedModOff.logo, 'https://cdn.example.com/my-custom-crest.png');
  assert.equal(resolvedModOff.color, '#0f766e');

  const resolvedModOn = resolveHistoryClubDisplay(customized, true, [MOD_DB_CLUB]);
  assert.equal(resolvedModOn.name, 'FC Audit Verified');
  assert.equal(resolvedModOn.logo, 'https://cdn.example.com/my-custom-crest.png');
  assert.equal(resolvedModOn.color, '#0f766e');
});

test('non-customized club and kit-only edits still toggle cleanly between default and Real-Name Mod', () => {
  const kitOnlyEdited = applyCustomClubIdentity(
    BASE_DB_CLUB,
    {
      name: BASE_DB_CLUB.name,
      color: BASE_DB_CLUB.color,
      logo: '',
      narrative: BASE_DB_CLUB.narrative || '',
      customKit: {
        home: {
          pattern: 'vertical_stripes',
          primaryColor: '#dc2626',
          secondaryColor: '#ffffff',
          trimColor: '#111827',
          shortsColor: '#dc2626',
          socksColor: '#ffffff',
          collar: 'crew',
          showCrest: true,
          showSponsor: true,
        },
        away: {
          pattern: 'solid',
          primaryColor: '#ffffff',
          secondaryColor: '#111827',
          trimColor: '#dc2626',
          shortsColor: '#111827',
          socksColor: '#ffffff',
          collar: 'crew',
          showCrest: true,
          showSponsor: true,
        },
      },
    },
    BASE_DB_CLUB
  );

  assert.equal(kitOnlyEdited.hasCustomName, false);
  assert.equal(kitOnlyEdited.hasCustomLogo, false);
  assert.equal(kitOnlyEdited.hasCustomColor, false);

  const syncedToMod = syncClubWithDatabasePreservingCustom(kitOnlyEdited, MOD_DB_CLUB, true);
  assert.equal(syncedToMod.name, 'FC Bayern München');
  assert.equal(syncedToMod.logo, 'https://example.com/bayern.png');
  assert.equal(syncedToMod.customKit?.home.pattern, 'vertical_stripes');

  const syncedBackToDefault = syncClubWithDatabasePreservingCustom(syncedToMod, BASE_DB_CLUB, false);
  assert.equal(syncedBackToDefault.name, 'Bavaria München');
  assert.equal(syncedBackToDefault.logo, undefined);
});

test('isLocalUploadedLogo detects data URI and blob uploads only', () => {
  assert.equal(isLocalUploadedLogo('data:image/png;base64,abc'), true);
  assert.equal(isLocalUploadedLogo('blob:http://localhost:3000/123'), true);
  assert.equal(isLocalUploadedLogo('https://example.com/logo.png'), false);
  assert.equal(isLocalUploadedLogo(undefined), false);
});

test('resolveScopedRecentSponsorName isolates naming-rights sponsor to active club and active contract', () => {
  const activeDealState = {
    club: { id: 10 },
    stadiumNamingRights: {
      partnerName: 'Nordic Air',
      stadiumDisplayName: 'Nordic Air Arena',
      tagline: 'Fly Higher',
      tier: 'global' as const,
      annualPayoutK: 5000,
      signingBonusK: 2000,
      totalYears: 5,
      yearsLeft: 5,
      signedYear: 2026,
      accentColor: '#38bdf8',
    },
  };

  assert.equal(
    resolveScopedRecentSponsorName({ clubId: 10, partnerName: 'Nordic Air' }, activeDealState),
    'Nordic Air'
  );
  // Switching to another club clears sponsor leakage
  assert.equal(
    resolveScopedRecentSponsorName(
      { clubId: 10, partnerName: 'Nordic Air' },
      { ...activeDealState, club: { id: 22 } }
    ),
    undefined
  );
  // Terminated / expired deal clears sponsor leakage
  assert.equal(
    resolveScopedRecentSponsorName(
      { clubId: 10, partnerName: 'Nordic Air' },
      { club: { id: 10 }, stadiumNamingRights: null }
    ),
    undefined
  );
  // Different active sponsor on a loaded save clears stale session sponsor
  assert.equal(
    resolveScopedRecentSponsorName(
      { clubId: 10, partnerName: 'Nordic Air' },
      {
        club: { id: 10 },
        stadiumNamingRights: {
          ...activeDealState.stadiumNamingRights,
          partnerName: 'Other Bank',
        },
      }
    ),
    undefined
  );
});

test('3D match arenas wire userSideOnPitch, displayForcedGoalSide, and active club OVR cleanly', () => {
  const clubArenaSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ClubLiveMatchArena.tsx'),
    'utf8'
  );
  const stadiumBowlSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/StadiumBowl3D.tsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/WorkspaceTabs.tsx'),
    'utf8'
  );

  assert.ok(clubArenaSrc.includes("userSideOnPitch={isAwayHostVenue ? 'away' : 'home'}"));
  assert.ok(stadiumBowlSrc.includes("userSideOnPitch?: 'home' | 'away'"));
  assert.ok(stadiumBowlSrc.includes("userSideOnPitch ?? (isViewingAwayStadium ? 'away' : 'home')"));
  assert.ok(!stadiumBowlSrc.includes('forcedGoalSide: forcedGoalSide'));
  assert.ok(workspaceSrc.includes('userOvr={state.club.ovr ?? state.club.baseOvr}'));
  assert.ok(!workspaceSrc.includes('userOvr={state.ovr}'));
});
