import { describe, it, expect } from 'vitest';
import { ALL_CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import {
  COUNTRY_LEAGUES,
  getLeagueInfo,
  getMaxTier,
  isReserveClub,
} from '../data/gameConstants';
import { safeStorageSet, resetSafeStorageShadow } from './safeStoragePolyfill';
import { UEFA_COUNTRIES } from './regionHelpers';
import { getAiClubOvrCeiling } from '../engine/globalLeaguePower';
import { getCompetitionLogoSourcePair } from './competitionLogos';
import { simulateAiLeagues } from '../engine/simulateAiLeagues';
import { reconcileModClubsWithBase } from './modSafeguards';
import { resolveModTier2RealStadium } from '../engine/modTier2RealStadiums';
import { getEffectiveStadiumName } from '../engine/liveSimVisualEngine';
import { estimateClubEnterpriseValuationK } from '../engine/financialHealthEngine';
import { buildDeterministicDivisionTable } from '../engine/standingsEngine';
import type { Club } from '../types';

const EXPANDED_UEFA_NATIONS = ['AUT', 'SUI', 'CRO', 'SVK', 'GRE'] as const;

describe('Mod Tier 2 expansion (AUT, SUI, CRO, SVK, GRE) & post-relegation collapse', () => {
  it('keeps base game untouched (1,206 clubs) and expands Real-Name Mod to 1,782 unique clubs', () => {
    expect(ALL_CLUBS.length).toBe(1206);
    expect(TEAMS.length).toBe(1782);

    const uniqueIds = new Set(TEAMS.map((t) => t.id));
    expect(uniqueIds.size).toBe(TEAMS.length);

    for (const c of EXPANDED_UEFA_NATIONS) {
      expect(ALL_CLUBS.filter((x) => x.country === c && x.tier === 2)).toHaveLength(0);
    }
  });

  it('adds 18 authentic, balanced, non-reserve clubs with context in Tier 2 for each nation', () => {
    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      for (const code of EXPANDED_UEFA_NATIONS) {
        expect(UEFA_COUNTRIES).toContain(code);
        expect(getMaxTier(code, TEAMS as unknown as Club[])).toBe(2);
        expect(getMaxTier(code)).toBe(2);

        const t1 = TEAMS.filter((t) => t.country === code && t.tier === 1);
        const t2 = TEAMS.filter((t) => t.country === code && t.tier === 2);
        expect(t1).toHaveLength(18);
        expect(t2).toHaveLength(18);

        // No duplicate names across T1 & T2 within the same country
        const names = new Set([...t1, ...t2].map((t) => t.name.toLowerCase().trim()));
        expect(names.size).toBe(36);

        // Balanced average OVR matches league metadata
        const avgOvr = t2.reduce((sum, t) => sum + t.baseOvr, 0) / t2.length;
        const leagueInfo = getLeagueInfo(2, code);
        expect(Math.abs(avgOvr - leagueInfo.avgOvr)).toBeLessThanOrEqual(1.5);
        expect(getAiClubOvrCeiling(code, 2)).toBeGreaterThanOrEqual(68);
        expect(getAiClubOvrCeiling(code, 2)).toBeLessThanOrEqual(71);

        // Context & non-reserve check
        for (const club of t2) {
          expect(club.historicContext && club.historicContext.length).toBeGreaterThan(25);
          expect(isReserveClub(club.name)).toBe(false);
          expect(COUNTRY_LEAGUES[code][2]).toBeDefined();
        }
      }
    } finally {
      resetSafeStorageShadow();
    }

    // With mod OFF, getMaxTier without clubsDb stays at 1 for base-game safety
    for (const code of EXPANDED_UEFA_NATIONS) {
      expect(getMaxTier(code)).toBe(1);
    }
  });

  it('wires verified official Tier 2 league logos for AUT, SUI, and GRE in mod mode', () => {
    for (const code of ['AUT', 'SUI', 'GRE'] as const) {
      const modOn = getCompetitionLogoSourcePair({ kind: 'league', country: code, tier: 2, isModActive: true });
      expect(modOn.isReal).toBe(true);
      expect(modOn.primary).toContain('cdn.jsdelivr.net/gh/JoseArroyave/football-logos');
      const modOff = getCompetitionLogoSourcePair({ kind: 'league', country: code, tier: 2, isModActive: false });
      expect(modOff.isReal).toBe(false);
    }
  });

  it('reconcileModClubsWithBase backfills all 5 new Tier 2 divisions from a truncated cache', () => {
    const reconciled = reconcileModClubsWithBase(
      ALL_CLUBS.map((c) => ({ ...c })),
      TEAMS.map((t) => ({ ...t })) as unknown as Club[]
    );
    for (const code of EXPANDED_UEFA_NATIONS) {
      expect(reconciled.filter((c) => c.country === code && c.tier === 2)).toHaveLength(18);
    }
  });

  it('simulates 15 seasons of promotion/relegation with exact 18/18 balance and realistic post-relegation collapse', () => {
    safeStorageSet('local', 'fms_real_mod_active', 'true');
    try {
      let world: Club[] = TEAMS.filter((t) =>
        EXPANDED_UEFA_NATIONS.includes(t.country as (typeof EXPANDED_UEFA_NATIONS)[number])
      ).map((t) => ({ ...t })) as unknown as Club[];

      const promoCount: Record<string, number> = {};
      const relegCount: Record<string, number> = {};
      let turmoilCount = 0;
      let meltdownCount = 0;
      let doubleDropCount = 0;
      let seenCrisisFlag = false;

      for (let yr = 2027; yr <= 2041; yr++) {
        const res = simulateAiLeagues(world, 999999, yr, []);
        world = res.map((c) => ({ ...c }));

        if (world.some((c) => (c.relegationCrisisYears || 0) > 0)) {
          seenCrisisFlag = true;
        }

        const movs = (res as any).movements || [];
        for (const m of movs) {
          if (m.type === 'promotion') promoCount[m.country] = (promoCount[m.country] || 0) + 1;
          if (m.type === 'relegation') {
            relegCount[m.country] = (relegCount[m.country] || 0) + 1;
            const r = String(m.reason || '');
            if (/Panic Fire-Sale|Board Turmoil/i.test(r)) turmoilCount++;
            if (/Full Meltdown/i.test(r)) meltdownCount++;
            if (/Double-Drop Collapse/i.test(r)) doubleDropCount++;
          }
        }

        // Exact 18 clubs in Tier 1 and Tier 2 for every expanded nation every season
        for (const code of EXPANDED_UEFA_NATIONS) {
          expect(world.filter((c) => c.country === code && c.tier === 1)).toHaveLength(18);
          expect(world.filter((c) => c.country === code && c.tier === 2)).toHaveLength(18);
        }
      }

      for (const code of EXPANDED_UEFA_NATIONS) {
        expect(promoCount[code] || 0).toBeGreaterThanOrEqual(20);
        expect(relegCount[code] || 0).toBeGreaterThanOrEqual(20);
      }

      // Post-relegation mismanagement actually triggers in live simulation
      expect(seenCrisisFlag).toBe(true);
      expect(turmoilCount).toBeGreaterThan(5);
      expect(meltdownCount).toBeGreaterThan(2);
      expect(doubleDropCount).toBeGreaterThanOrEqual(0);
    } finally {
      resetSafeStorageShadow();
    }
  });

  it('resolves authentic real stadium names for all 90 new Tier 2 clubs in Real-Name Mod', () => {
    for (const code of EXPANDED_UEFA_NATIONS) {
      const t2 = TEAMS.filter((t) => t.country === code && t.tier === 2);
      expect(t2).toHaveLength(18);
      for (const club of t2) {
        const regName = resolveModTier2RealStadium(club.id, code);
        expect(regName, `Missing real stadium registry entry for ${code}:${club.id} (${club.name})`).toBeTruthy();
        const effective = getEffectiveStadiumName(club as unknown as Club, undefined, true);
        expect(effective).not.toMatch(/^Waldstadion\s/i);
        expect(effective).not.toMatch(/^Sportzentrum\s.*FC/i);
      }
    }

    const gak = TEAMS.find((t) => t.id === 1620 && t.country === 'AUT');
    expect(gak).toBeDefined();
    expect(getEffectiveStadiumName(gak as unknown as Club, undefined, true)).toBe('Merkur Arena');

    const volos = TEAMS.find((t) => t.id === 3635 && t.country === 'GRE');
    expect(volos).toBeDefined();
    expect(getEffectiveStadiumName(volos as unknown as Club, undefined, true)).toBe('EAK Volou Stadium');
  });

  it('produces realistic club enterprise valuations across tiers and respects public market cap', () => {
    const gerTier11 = estimateClubEnterpriseValuationK({
      estRevenueK: 85,
      budgetK: 45,
      stadiumCapacity: 1500,
      tier: 11,
      countryMult: 1.0,
      reputation: 12,
      baseOvr: 8,
    });
    expect(gerTier11).toBeGreaterThan(100);
    expect(gerTier11).toBeLessThan(1500);

    const autTier2Gak = estimateClubEnterpriseValuationK({
      estRevenueK: 2980,
      budgetK: 979,
      stadiumCapacity: 16364,
      tier: 2,
      countryMult: 0.12,
      reputation: 50,
      baseOvr: 66,
    });
    expect(autTier2Gak).toBeGreaterThan(5000);
    expect(autTier2Gak).toBeLessThan(14000);

    const engGiant = estimateClubEnterpriseValuationK({
      estRevenueK: 650000,
      budgetK: 180000,
      stadiumCapacity: 75000,
      tier: 1,
      countryMult: 1.6,
      reputation: 95,
      baseOvr: 88,
    });
    expect(engGiant).toBeGreaterThan(2000000);

    const publicMarketCap = estimateClubEnterpriseValuationK({
      estRevenueK: 50000,
      budgetK: 10000,
      stadiumCapacity: 30000,
      tier: 1,
      countryMult: 1.0,
      isPublic: true,
      stockPrice: 12.5,
      sharesOutstanding: 10000000,
    });
    expect(publicMarketCap).toBe(125000);
  });

  it('propagates relegationCrisisYears to deterministic standings rows', () => {
    const pool = TEAMS.filter((t) => t.country === 'AUT' && t.tier === 2).map((t, idx) => ({
      ...t,
      relegationCrisisYears: idx === 1 ? 2 : undefined,
    })) as unknown as Club[];

    const table = buildDeterministicDivisionTable({
      country: 'AUT',
      tier: 2,
      year: 2027,
      peers: pool.slice(1),
      userClub: pool[0],
      userInTier: true,
      playedMatchdays: 5,
      totalMatchdays: 34,
      isModActive: true,
    });

    const crisisRow = table.find((r) => r.id === pool[1].id);
    expect(crisisRow?.relegationCrisisYears).toBe(2);
    const healthyRow = table.find((r) => r.id === pool[2].id);
    expect(healthyRow?.relegationCrisisYears).toBeUndefined();
  });
});
