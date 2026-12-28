import { describe, it, expect } from 'vitest';
import { ALL_CLUBS, GERMANY_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import {
  getBaseModClubs,
  getSafeDefaultClubs,
  normalizeAndValidateCustomDb,
  REAL_CLUB_ALIASES,
} from '../engine/moddingEngine';
import {
  autoRepairClubsDb,
  autoRepairSingleClub,
  findCanonicalDefaultClub,
  mergeClubsDbSafeguards,
  resolveHistoryClubDisplay,
} from './modSafeguards';
import { getEffectiveStadiumName, resolveClubStadiumStyle } from '../engine/liveSimVisualEngine';
import { getClubHistoricContext } from '../data/gameConstants';
import { getClubCatchment } from '../engine/catchmentEngine';
import { safeStorageRemove, safeStorageSet } from './safeStoragePolyfill';

describe('BSG Stahl Brandenburg / FC Brandenburg swap (ID 183) & database integrity', () => {
  it('replaces Kraichgau Eppingen with FC Brandenburg in base non-mod database without breaking GER tier counts', () => {
    const baseClub = ALL_CLUBS.find((c) => c.id === 183);
    expect(baseClub).toBeDefined();
    expect(baseClub?.name).toBe('FC Brandenburg');
    expect(baseClub?.tier).toBe(11);
    expect(baseClub?.country).toBe('GER');
    expect(baseClub?.stadium).toBe(15500);
    expect(baseClub?.color).toBe('244e9c');
    expect(baseClub?.fanBase).toBe(11250);

    // No Eppingen remnants in non-mod DB
    expect(ALL_CLUBS.some((c) => c.name.toLowerCase().includes('eppingen'))).toBe(false);

    // Every German tier 1..11 has strictly 18 clubs and no duplicate IDs
    const gerIds = new Set(GERMANY_CLUBS.map((c) => c.id));
    expect(gerIds.size).toBe(GERMANY_CLUBS.length);
    for (let tier = 1; tier <= 11; tier++) {
      const count = GERMANY_CLUBS.filter((c) => c.tier === tier).length;
      expect(count, `GER Tier ${tier} club count`).toBe(18);
    }

    // getSafeDefaultClubs strips mod logo and historicContext cleanly
    const safeDefaults = getSafeDefaultClubs();
    const safeClub = safeDefaults.find((c) => c.id === 183);
    expect(safeClub?.name).toBe('FC Brandenburg');
    expect(safeClub?.logo).toBeUndefined();
    expect(safeClub?.historicContext).toBeUndefined();
    expect(safeClub?.stadium).toBe(15500);
  });

  it('replaces VfB Eppingen with BSG Stahl Brandenburg in mod database with authentic crest, stadium, and context', () => {
    const modTeam = TEAMS.find((t) => t.id === 183);
    expect(modTeam).toBeDefined();
    expect(modTeam?.name).toBe('BSG Stahl Brandenburg');
    expect(modTeam?.tier).toBe(11);
    expect(modTeam?.country).toBe('GER');
    expect(modTeam?.stadium).toBe(15500);
    expect(modTeam?.color).toBe('244e9c');
    expect(modTeam?.logo).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/3/3f/BSG_Stahl_Brandenburg_Logo_2022.svg'
    );
    expect(modTeam?.historicContext).toContain('Stadion am Quenz');
    expect(modTeam?.historicContext).toContain('DDR-Oberliga');

    // No Eppingen remnants in mod DB
    expect(TEAMS.some((t) => t.name.toLowerCase().includes('eppingen'))).toBe(false);

    // getBaseModClubs merges TEAMS cleanly with zero phantom duplicates and keeps Brandenburger SC Süd 05 (ID 122) separate
    const modClubs = getBaseModClubs();
    const stahl = modClubs.find((c) => c.id === 183);
    const bscSud = modClubs.find((c) => c.id === 122);

    expect(stahl?.name).toBe('BSG Stahl Brandenburg');
    expect(stahl?.logo).toContain('BSG_Stahl_Brandenburg_Logo_2022.svg');
    expect(stahl?.stadium).toBe(15500);

    expect(bscSud?.name).toBe('Brandenburger SC Süd 05');
    expect(bscSud?.id).toBe(122);
    expect(bscSud?.logo).not.toContain('Stahl_Brandenburg');

    // Confirm all 11 GER tiers remain strictly 18 clubs in mod DB
    const modGer = modClubs.filter((c) => (c.country || 'GER') === 'GER');
    for (let tier = 1; tier <= 11; tier++) {
      expect(modGer.filter((c) => c.tier === tier).length, `Mod GER Tier ${tier}`).toBe(18);
    }
  });

  it('round-trips mod <-> non-mod swaps and custom JSON imports cleanly without colliding with Brandenburger SC Süd 05 (ID 122)', () => {
    expect(REAL_CLUB_ALIASES['bsg stahl brandenburg']).toBe(183);
    expect(REAL_CLUB_ALIASES['stahl brandenburg']).toBe(183);
    expect(REAL_CLUB_ALIASES['fc brandenburg']).toBe(183);
    expect(REAL_CLUB_ALIASES['brandenburger sc süd 05']).toBe(122);
    expect(REAL_CLUB_ALIASES['havel brandenburg']).toBe(122);

    // Custom JSON import without IDs resolves both Brandenburg clubs to their exact canonical IDs
    const customRes = normalizeAndValidateCustomDb([
      { name: 'BSG Stahl Brandenburg', country: 'GER', tier: 11, stadium: 15500 },
      { name: 'Brandenburger SC Süd 05', country: 'GER', tier: 8, stadium: 15500 },
    ]);
    expect(customRes.valid).toBe(true);
    expect(customRes.customClubsAdded).toBe(0);
    expect(customRes.clubs?.find((c) => c.id === 183)?.name).toBe('BSG Stahl Brandenburg');
    expect(customRes.clubs?.find((c) => c.id === 122)?.name).toBe('Brandenburger SC Süd 05');

    // Canonical default lookups
    expect(findCanonicalDefaultClub(183, 'BSG Stahl Brandenburg', 'GER')?.name).toBe('FC Brandenburg');
    expect(findCanonicalDefaultClub(undefined, 'BSG Stahl Brandenburg', 'GER')?.id).toBe(183);
    expect(findCanonicalDefaultClub(undefined, 'FC Brandenburg', 'GER')?.id).toBe(183);
    expect(findCanonicalDefaultClub(undefined, 'Brandenburger SC Süd 05', 'GER')?.id).toBe(122);
    expect(findCanonicalDefaultClub(undefined, 'Havel Brandenburg', 'GER')?.id).toBe(122);

    // Auto-repair upgrades non-mod FC Brandenburg -> BSG Stahl Brandenburg when mod is enabled
    const baseClub = getSafeDefaultClubs().find((c) => c.id === 183)!;
    const upgraded = autoRepairSingleClub(baseClub, true);
    expect(upgraded.name).toBe('BSG Stahl Brandenburg');
    expect(upgraded.logo).toContain('BSG_Stahl_Brandenburg_Logo_2022.svg');

    // History display switches cleanly between mod ON and mod OFF
    const modClubs = getBaseModClubs();
    const safeClubs = getSafeDefaultClubs();
    const displayOff = resolveHistoryClubDisplay(
      {
        id: 183,
        name: 'BSG Stahl Brandenburg',
        country: 'GER',
        logo: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/BSG_Stahl_Brandenburg_Logo_2022.svg',
      },
      false,
      safeClubs
    );
    expect(displayOff.name).toBe('FC Brandenburg');
    expect(displayOff.logo).toBeUndefined();

    const displayOn = resolveHistoryClubDisplay(
      { id: 183, name: 'FC Brandenburg', country: 'GER' },
      true,
      modClubs
    );
    expect(displayOn.name).toBe('BSG Stahl Brandenburg');
    expect(displayOn.logo).toContain('BSG_Stahl_Brandenburg_Logo_2022.svg');

    // mergeClubsDbSafeguards deduplicates and upgrades legacy Eppingen saves at ID 183 without duplicating Tier 11
    const legacyExisting = getSafeDefaultClubs().map((c) =>
      c.id === 183 ? { ...c, name: 'Kraichgau Eppingen', stadium: 2000, fanBase: 1460 } : c
    );
    const mergedMod = autoRepairClubsDb(mergeClubsDbSafeguards(modClubs, legacyExisting, null), true, null);
    const mergedClub183 = mergedMod.find((c) => c.id === 183);
    expect(mergedClub183?.name).toBe('BSG Stahl Brandenburg');
    expect(mergedClub183?.stadium).toBe(15500);
    expect(mergedClub183?.fanBase).toBe(11250);
    expect(mergedMod.filter((c) => (c.country || 'GER') === 'GER' && c.tier === 11).length).toBe(18);
  });

  it('resolves Stadion am Quenz, historic context, and Brandenburg catchment for both mod and non-mod names', () => {
    const modClub = getBaseModClubs().find((c) => c.id === 183)!;
    const baseClub = getSafeDefaultClubs().find((c) => c.id === 183)!;
    const bscSud = getBaseModClubs().find((c) => c.id === 122)!;

    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      expect(getEffectiveStadiumName(modClub)).toBe('Stadion am Quenz');
      expect(getEffectiveStadiumName(baseClub)).toBe('Stadion am Quenz');
      expect(getEffectiveStadiumName(bscSud)).not.toBe('Stadion am Quenz');
    } finally {
      safeStorageRemove('local', 'fms_real_mod_active');
    }
    expect(resolveClubStadiumStyle(modClub)).toBe('olympic_track');
    expect(resolveClubStadiumStyle(baseClub)).toBe('olympic_track');

    expect(getClubHistoricContext('BSG Stahl Brandenburg', 11, false, 'GER')).toContain('Stadion am Quenz');
    expect(getClubHistoricContext('FC Brandenburg', 11, false, 'GER')).toContain('Stadion am Quenz');
    expect(getClubHistoricContext('Brandenburger SC Süd 05', 8, false, 'GER')).not.toContain('Stadion am Quenz');

    const catchment = getClubCatchment(modClub);
    expect(catchment.city).toBe('Brandenburg an der Havel');
    expect(catchment.population).toBeGreaterThanOrEqual(70000);
  });
});
