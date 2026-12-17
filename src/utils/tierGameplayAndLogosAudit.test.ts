import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TEAMS } from '../mod-data/teams';
import { getBaseModClubs } from '../engine/moddingEngine';
import { resolveModLogoEntry, buildClubLogoSources } from './clubLogoResolver';
import { getLeagueScaledVal, getStartingBudget, getMaxTier } from '../data/gameConstants';
import { generateMidSeasonEvent } from '../engine/midSeasonEngine';
import { generateCoachMarket } from '../engine/coachEngine';
import { generateBoardVision } from '../engine/boardVisionEngine';
import { applyPressureMomentResolution } from '../engine/pressureEngine';
import { checkSupercupEligibility } from '../engine/liveSimVisualEngine';
import type { GameState } from '../types';

describe('Club Logo Integrity (All 34 Countries, All Tiers 1-11, Strict Mod Gate)', () => {
  const modClubs = getBaseModClubs();

  it('strictly blocks ALL real crests and local mod crests when Real-Name Mod is OFF', () => {
    for (const sampleId of [1, 6, 248, 401, 521, 1526, 2516, 3501, 3601, 3727]) {
      const club = modClubs.find((c) => c.id === sampleId);
      assert.ok(club, `Expected club id ${sampleId} to exist`);
      const sources = buildClubLogoSources({
        isModActive: false,
        id: club.id,
        name: club.name,
        country: club.country,
        logo: club.logo,
        fallbackLogo: club.fallbackLogo,
        cachedWorkingUrl: 'https://upload.wikimedia.org/wikipedia/commons/example.svg'
      });
      assert.deepEqual(sources, [], `Club ${club.name} must return zero real logos when mod is OFF`);
    }

    // Manual custom user upload (data:image/) is still permitted when mod is OFF
    const customUpload = 'data:image/png;base64,iVBORw0KGgo=';
    assert.deepEqual(
      buildClubLogoSources({ isModActive: false, id: 1, name: 'Bavaria München', logo: customUpload }),
      [customUpload]
    );
  });

  it('gives every single club in TEAMS and getBaseModClubs() a valid, non-legacy, non-TIFF crest when mod is ON', () => {
    assert.equal(TEAMS.length, 1692);
    assert.equal(modClubs.length, 1692);

    const modOnlyCountries = ['BEL', 'BOL', 'CHI', 'CRO', 'DEN', 'GRE', 'IDN', 'IND', 'KOR', 'NED', 'NOR', 'PAR', 'PER', 'SVK', 'SWE'];
    for (const country of modOnlyCountries) {
      const count = modClubs.filter((c) => c.country === country).length;
      assert.ok(count > 0, `Expected mod-only country ${country} to have clubs`);
    }

    for (const club of modClubs) {
      const resolved = resolveModLogoEntry(club.id, club.name, club.country);
      assert.ok(resolved, `Club ${club.id} (${club.name}, ${club.country} T${club.tier}) failed to resolve`);
      assert.equal(
        resolved.id,
        club.id,
        `Club ${club.id} (${club.name}) was hijacked by club ${resolved.id} (${resolved.name})!`
      );

      const sources = buildClubLogoSources({
        isModActive: true,
        id: club.id,
        name: club.name,
        country: club.country,
        logo: club.logo,
        fallbackLogo: club.fallbackLogo
      });
      assert.ok(
        sources.length > 0,
        `Club ${club.id} (${club.name}, ${club.country} T${club.tier}) has ZERO usable logo sources`
      );

      for (const s of sources) {
        assert.ok(!s.includes('/assets/logos/'), `Club ${club.id} still references dead /assets/logos/: ${s}`);
        assert.ok(!/\.tiff?(\?|$)/i.test(s), `Club ${club.id} references non-browser TIFF: ${s}`);
        if (s.startsWith('/assets/club-crests/')) {
          const diskPath = path.resolve('public', s.replace(/^\//, ''));
          assert.ok(fs.existsSync(diskPath), `Missing bundled SVG crest on disk: ${diskPath}`);
        }
      }
    }
  });

  it('prevents crest hijacking between similarly named clubs across countries and within leagues', () => {
    const pairs: Array<[number, number, string]> = [
      [401, 418, 'Paris Saint-Germain vs Paris FC'],
      [6, 74, 'Eintracht Frankfurt vs FSV Frankfurt'],
      [52, 129, 'SV Waldhof Mannheim vs VfR Mannheim'],
      [521, 526, 'Real Sporting de Gijón vs Granada CF'],
      [255, 205, 'Vitória F.C. vs Vitória S.C.'],
      [578, 2204, 'CD Guadalajara (ESP) vs CD Guadalajara Chivas (MEX)'],
      [855, 3003, 'CD Universidad Católica (ECU) vs Universidad Católica (CHI)']
    ];

    for (const [idA, idB, label] of pairs) {
      const a = modClubs.find((c) => c.id === idA)!;
      const b = modClubs.find((c) => c.id === idB)!;
      assert.ok(a && b, `Missing club pair for ${label}`);

      const resA = resolveModLogoEntry(a.id, a.name, a.country);
      const resB = resolveModLogoEntry(b.id, b.name, b.country);
      assert.equal(resA?.id, idA, `${label}: Club A resolved to wrong ID`);
      assert.equal(resB?.id, idB, `${label}: Club B resolved to wrong ID`);
      assert.notEqual(resA?.logo, resB?.logo, `${label}: Both clubs must have distinct crests`);
    }
  });

  it('rejects match photos, city coats of arms, paintings, and mismatched crests across all 1,584 clubs', () => {
    const bannedPatterns: Array<[RegExp, string]> = [
      [/\d{4}-\d{2}-\d{2}/, 'dated match/event photograph'],
      [/_COA\./i, 'city coat of arms instead of club crest'],
      [/Herb_Che/i, 'city coat of arms instead of club crest'],
      [/Zawisza_Czarny/i, 'historical painting instead of club crest'],
      [/Swid3\.jpg/i, 'city photograph instead of club crest'],
    ];

    for (const club of TEAMS) {
      const urls = [
        ...(Array.isArray(club.logo) ? club.logo : club.logo ? [club.logo] : []),
        ...(club.fallbackLogo ? [club.fallbackLogo] : []),
      ];
      for (const url of urls) {
        for (const [pattern, reason] of bannedPatterns) {
          assert.ok(
            !pattern.test(url),
            `Club ${club.id} (${club.name}, ${club.country}) has ${reason}: ${url}`
          );
        }
      }
    }

    // Verify all 9 specifically fixed clubs resolve to authentic crests with Real-Name Mod ON
    const fixedChecks: Array<[number, string, RegExp]> = [
      [1554, 'Puszcza Niepołomice', /Puszcza/i],
      [1555, 'Zawisza Bydgoszcz', /Zawisza_Logo/i],
      [1557, 'Bałtyk Gdynia', /Baltyk_Gdynia/i],
      [1560, 'Avia Świdnik', /Avia/i],
      [1561, 'Chełmianka Chełm', /Chelmianka/i],
      [1562, 'Unia Tarnów', /Unia_Tarn/i],
      [67, 'FC Gütersloh', /Gutersloh_logo/i],
      [868, 'CS Patria', /Patria_icon/i],
      [2817, 'Malut United FC', /Malut_United/i],
    ];
    for (const [id, name, expectedPattern] of fixedChecks) {
      const club = modClubs.find((c) => c.id === id);
      assert.ok(club, `Expected fixed club ${id} (${name}) to exist`);
      const sources = buildClubLogoSources({
        isModActive: true,
        id: club.id,
        name: club.name,
        country: club.country,
        logo: club.logo,
        fallbackLogo: club.fallbackLogo,
      });
      assert.ok(
        sources.length > 0 && expectedPattern.test(sources[0]),
        `Club ${id} (${name}) primary logo "${sources[0]}" did not match ${expectedPattern}`
      );
    }
  });
});

describe('Tier 6, Tier 4, and Tier 3 Gameplay Regression Fixes', () => {
  it('scales Financial Hazard coach weakness proportionately without bankrupting Tier 4-11 clubs', () => {
    const t4GerFee = Math.max(1, Math.round(getLeagueScaledVal(4, 3000, 'GER')));
    const t6EngFee = Math.max(1, Math.round(getLeagueScaledVal(6, 3000, 'ENG')));
    const t7EngFee = Math.max(1, Math.round(getLeagueScaledVal(7, 3000, 'ENG')));

    // Previously T4 GER charged €1,050K (5x starting budget) and T6/T7 hit a hardcoded 300K floor!
    assert.ok(t4GerFee <= 150, `Expected Tier 4 GER Financial Hazard fee <= 150K, got ${t4GerFee}K`);
    assert.ok(t6EngFee <= 60, `Expected Tier 6 ENG Financial Hazard fee <= 60K, got ${t6EngFee}K`);
    assert.ok(t7EngFee < t6EngFee, `Expected Tier 7 fee (${t7EngFee}K) < Tier 6 fee (${t6EngFee}K)`);
  });

  it('scales SPONSOR ULTIMATUM (relegation_sponsors) realistically in Tier 5/6 ENG and Tier 2/3 ESP', () => {
    for (const [tier, country] of [[5, 'ENG'], [6, 'ENG'], [4, 'GER'], [3, 'ESP'], [2, 'ESP']] as const) {
      const mockState = {
        club: {
          id: 999,
          name: 'Test Club',
          tier,
          country,
          baseOvr: 10, // force relegation battle condition
          color: '1d4ed8',
          stadium: 5000,
          rep: 30,
          fanBase: 2000,
          currentBudget: getStartingBudget(tier, country)
        },
        year: 2026
      } as unknown as GameState;

      let ev: ReturnType<typeof generateMidSeasonEvent> = null;
      for (let i = 0; i < 80 && !ev; i++) {
        const candidate = generateMidSeasonEvent(mockState);
        if (candidate?.type === 'relegation_sponsors') ev = candidate;
      }
      assert.ok(ev, `Failed to roll relegation_sponsors for ${country} T${tier}`);
      const startingBudget = getStartingBudget(tier, country);
      const prCost = ev.extraData?.opt1Cost as number;
      const ignorePenalty = Math.abs((ev.extraData?.opt2Good?.budget as number) || 0);

      assert.ok(prCost > 0, `opt1Cost must be positive for ${country} T${tier}`);
      assert.ok(
        prCost <= startingBudget * 0.85,
        `PR cost (${prCost}K) should not exceed 85% of ${country} T${tier} starting budget (${startingBudget}K)`
      );
      assert.ok(
        ignorePenalty > prCost && ignorePenalty <= startingBudget * 2.5,
        `Ignore penalty (${ignorePenalty}K) out of balanced range for ${country} T${tier} (budget ${startingBudget}K)`
      );
    }
  });

  it('never spawns Tier-1 world-class manager legends in Tier 3, Tier 4, or Tier 6', () => {
    const eliteNames = new Set([
      'Diego Simeone',
      'Pep Guardiola',
      'Jürgen Klopp',
      'Carlo Ancelotti',
      'José Mourinho',
      'Mikel Arteta',
      'Xabi Alonso',
      'Unai Emery',
      'Julian Nagelsmann',
      'Thomas Tuchel',
      'Zinedine Zidane',
      'Didier Deschamps',
      'Antonio Conte',
      'Simone Inzaghi'
    ]);

    for (const [tier, country, rep] of [[3, 'ESP', 55], [4, 'GER', 42], [6, 'ENG', 28]] as const) {
      for (let run = 0; run < 20; run++) {
        const coaches = generateCoachMarket(tier, country, rep, 0);
        for (const c of coaches) {
          assert.ok(
            !eliteNames.has(c.name),
            `Elite Tier-1 coach "${c.name}" (archetype: ${c.archetype}) should not spawn in ${country} T${tier}`
          );
        }
      }
    }
  });
});

describe('Tier 4, Tier 5, and Smaller Tier 1 Nation Regression Fixes', () => {
  it('declares accurate maxTier=1 for single-tier small countries with no Tier 2 clubs', () => {
    for (const cc of ['IND', 'SVK', 'PER', 'CHI', 'CRO', 'GRE', 'WAL', 'AUS', 'CAN', 'BOL', 'PAR', 'IDN', 'AUT', 'SUI']) {
      assert.equal(getMaxTier(cc), 1, `Expected single-tier country ${cc} to have maxTier=1`);
    }
    for (const cc of ['DEN', 'NOR', 'SWE', 'KOR', 'JPN', 'SCO', 'ARG', 'BRA', 'ECU']) {
      assert.equal(getMaxTier(cc), 2, `Expected 2-tier country ${cc} to keep maxTier=2`);
    }
  });

  it('normalizes raw club.currentBudget in generateBoardVision and avoids bogus relegation goals in single-tier/bottom-tier leagues', () => {
    const walesClub = {
      id: 1305,
      name: 'Newtown AFC',
      tier: 1,
      baseOvr: 57,
      color: 'ff0000',
      stadium: 5000,
      country: 'WAL',
      rep: 57,
      fanBase: 12000,
      currentBudget: 220000, // raw £220,000 -> must normalize to 220K, NOT 220,000K!
    };

    for (let i = 0; i < 30; i++) {
      const v = generateBoardVision(walesClub as any, 2026);
      const text = `${v.title} ${v.description} ${v.penalty.desc} ${v.objectives.map((o) => o.desc).join(' ')}`;
      assert.ok(!/relegat/i.test(text), `Single-tier WAL T1 vision should not mention relegation: "${text}"`);
      const cashObj = v.objectives.find((o) => o.type === 'hoard_cash');
      if (cashObj) {
        assert.ok(
          cashObj.currentValue <= 300,
          `Expected normalized WAL currentBudget (~220K), got ${cashObj.currentValue}K`
        );
      }
    }

    // Single-tier India T1 club must also never mention relegation (including in transitional_rebuild penalty text)
    const indClub = {
      id: 3504,
      name: 'Kerala Blasters FC',
      tier: 1,
      baseOvr: 62,
      color: 'facc15',
      stadium: 35000,
      country: 'IND',
      rep: 62,
      fanBase: 400000,
      currentBudget: 1200000,
    };
    for (let i = 0; i < 30; i++) {
      const v = generateBoardVision(indClub as any, 2026);
      const text = `${v.title} ${v.description} ${v.penalty.desc} ${v.objectives.map((o) => o.desc).join(' ')}`;
      assert.ok(!/relegat/i.test(text), `Single-tier IND T1 vision should not mention relegation: "${text}"`);
    }

    // Bottom-tier France T5 club must also not receive "Avoid Relegation" objectives or penalties
    const fraT5Club = {
      id: 475,
      name: 'Saint-Maur',
      tier: 5,
      baseOvr: 44,
      color: '0000ff',
      stadium: 3000,
      country: 'FRA',
      rep: 36,
      fanBase: 4000,
      currentBudget: 25000,
    };
    for (let i = 0; i < 20; i++) {
      const v = generateBoardVision(fraT5Club as any, 2026);
      const text = `${v.title} ${v.description} ${v.penalty.desc} ${v.objectives.map((o) => o.desc).join(' ')}`;
      assert.ok(!/relegat/i.test(text), `Bottom-tier FRA T5 vision should not mention relegation: "${text}"`);
    }
  });

  it('prevents foreign global legends in small Tier 1 nations and keeps T4/T5/small-T1 coach wages proportional', () => {
    const foreignSuperstars = new Set([
      'José Mourinho',
      'Carlo Ancelotti',
      'Unai Emery',
      'Diego Simeone',
      'Rúben Amorim',
      'Pep Guardiröla',
      'Zinedine Zidane',
      'Antonio Conte',
      'Simone Inzaghi',
    ]);

    for (const country of ['IND', 'IDN', 'BOL', 'WAL', 'CAN', 'SVK', 'PER']) {
      for (let i = 0; i < 25; i++) {
        const market = generateCoachMarket(1, country, 58, 0, 'start', undefined, { isModActive: true });
        for (const c of market) {
          assert.ok(
            !foreignSuperstars.has(c.name),
            `Foreign superstar "${c.name}" should not spawn in small Tier 1 nation ${country}`
          );
        }
      }
    }

    // Verify Tier 4, Tier 5, and WAL T1 coach costs stay well below previous 3x-7x budget blowups
    // and Reserve / Desperate Interim fallback options stay genuinely cheaper than regular coaches
    const checks: Array<[number, string, number, number]> = [
      [5, 'FRA', 85, 20],
      [5, 'ESP', 100, 20],
      [4, 'FRA', 150, 55],
      [4, 'ESP', 200, 55],
      [1, 'WAL', 180, 65],
    ];
    for (const [tier, country, maxExpectedK, maxFallbackK] of checks) {
      for (let i = 0; i < 15; i++) {
        const market = generateCoachMarket(tier, country, 50, 0, 'start', undefined, { isModActive: true });
        for (const c of market) {
          assert.ok(
            c.cost <= maxExpectedK,
            `${country} T${tier} coach "${c.name}" cost ${c.cost}K exceeded cap ${maxExpectedK}K`
          );
          if (c.isReserveCoach || c.id === 'coach_fallback') {
            assert.ok(
              c.cost <= maxFallbackK,
              `${country} T${tier} fallback coach "${c.name}" cost ${c.cost}K exceeded fallback cap ${maxFallbackK}K`
            );
          }
        }
      }
    }
  });

  it('removes 100K severance floor in pressureEngine and aligns morale copy when morale is already capped', () => {
    const lowTierState = {
      year: 2026,
      budget: 50,
      clubImpactScore: 60,
      mediaPressure: 70,
      managerName: 'Test Director',
      severances: [],
      club: {
        id: 460,
        name: 'US Avranches',
        tier: 4,
        country: 'FRA',
        baseOvr: 53,
        ovr: 53,
        morale: 100,
        stadium: 4000,
        fanBase: 8000,
      },
      currentCoach: {
        id: 'coach_1',
        name: 'Luc Martin',
        cost: 12,
        ovrBoost: 1,
        appliedOvrBoost: 1,
        contractYearsLeft: 2,
        style: 'Total Football',
      },
    } as unknown as GameState;

    const assessment = {
      pressureScore: 70,
      level: 'intense',
      expectedRank: 12,
      actualRank: 17,
      evaluatedPhase: 'mid',
      triggerMoment: true,
      headlines: [],
    } as any;

    // 1. Backing coach when morale is already 100 must not contradict moraleDelta=0 with "+8 Morale"
    const backed = applyPressureMomentResolution(lowTierState, 'back_coach', assessment);
    assert.equal(backed.moraleDelta, 0);
    assert.ok(!/\+8 Morale/.test(backed.summary), `Summary contradicted moraleDelta=0: "${backed.summary}"`);
    assert.ok(/Peak Morale Held/.test(backed.summary), `Expected Peak Morale Held note: "${backed.summary}"`);

    // 2. Firing a 12K/yr coach must NOT slap a 100K/yr severance floor
    const fired = applyPressureMomentResolution(lowTierState, 'demand_coach_change', assessment);
    assert.equal(fired.coachDismissed, true);
    const sev = fired.updatedState.severances?.[0];
    assert.ok(sev && sev.amount <= 20, `Expected low-tier annual severance <= 20K, got ${sev?.amount}K`);
  });

  it('provides authentic Supercup names for all 36 countries and scaled fallback opponent OVR', () => {
    const all36 = [
      'ARG','AUS','AUT','BEL','BOL','BRA','CAN','CHI','COL','CRO','DEN','ECU','ENG','ESP','FRA','GER','GRE',
      'IDN','IND','ITA','JPN','KOR','MEX','NED','NOR','PAR','PER','POL','POR','SCO','SUI','SVK','SWE','TUR','USA','WAL'
    ];
    for (const cc of all36) {
      const mockState = {
        year: 2027,
        seasonPhase: 'start',
        club: { id: 99999, name: 'Champ FC', tier: 1, baseOvr: 58, country: cc, stadium: 5000 },
        history: [{ year: 2026, clubId: 99999, tier: 1, pos: 1, trophiesThisYear: { bl: true } }],
        universeMovements: [],
      } as unknown as GameState;
      const sc = checkSupercupEligibility(mockState, []);
      assert.ok(sc, `Expected Supercup eligibility for ${cc}`);
      assert.ok(
        !sc.cupName.startsWith(`${cc} `),
        `Country ${cc} fell back to raw Supercup name "${sc.cupName}"`
      );
      assert.ok(
        sc.opponent.baseOvr <= 60,
        `Fallback Supercup opponent OVR (${sc.opponent.baseOvr}) should scale near 58 OVR club in ${cc}`
      );
    }
  });
});

