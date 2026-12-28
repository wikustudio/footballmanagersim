import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeRoadToGlorySeasonScore,
  formatStartTierBadge,
  getStartingTierMultiplier,
  LEADERBOARD_SCORING_VERSION,
  LEGACY_SCORING_VERSION,
  resolveLeaderboardScoringVersion,
  sanitizeLeaderboardManagerName,
} from './leaderboardCalibration';
import { pickDynamicMidSeasonEvent } from '../engine/dynamicPressEvents';
import {
  pickVeteranRinger,
  VETERAN_RINGER_POOL,
} from '../engine/seasonSimEngine';
import { calculateInitialFanBase } from '../data/gameConstants';
import { generateCoachMarket } from '../engine/coachEngine';
import type { GameState } from '../types';

function makeMinimalState(overrides: Partial<GameState> = {}): GameState {
  return {
    managerName: 'Test Manager',
    year: 2027,
    startYear: 2026,
    seasonCount: 2,
    tactic: 'Balanced',
    budget: 2000,
    reputation: 66,
    fans: 275000,
    morale: 65,
    club: {
      id: 740,
      name: 'West London Hoops',
      tier: 3,
      originalStartLeague: 3,
      baseOvr: 69,
      color: '0000ff',
      stadium: 18439,
      country: 'ENG',
      rep: 66,
      fanBase: 275000,
      currentBudget: 1700000,
    },
    currentRival: {
      id: 744,
      name: 'South Bermondsey',
      tier: 3,
      baseOvr: 69,
      color: '0000ff',
      stadium: 20146,
      country: 'ENG',
    },
    history: [],
    trophyHistory: [],
    totals: { wins: 0, draws: 0, losses: 0, trophies: 0, gf: 0, ga: 0 },
    ...overrides,
  } as GameState;
}

describe('leaderboardCalibration', () => {
  it('applies exact Road-to-Glory multipliers for tiers 1 through 11', () => {
    const expected: Record<number, number> = {
      1: 1.0,
      2: 1.15,
      3: 1.3,
      4: 1.45,
      5: 1.65,
      6: 1.85,
      7: 2.05,
      8: 2.25,
      9: 2.45,
      10: 2.65,
      11: 2.85,
    };
    for (let tier = 1; tier <= 11; tier++) {
      assert.equal(getStartingTierMultiplier(tier), expected[tier]);
    }
    assert.equal(getStartingTierMultiplier(99), 2.85);
    assert.equal(getStartingTierMultiplier(0), 1.0);
  });

  it('rewards Tier 5 and Tier 11 climbs over starting in Tier 1 for identical top-flight success', () => {
    const t1 = computeRoadToGlorySeasonScore({
      seasonLeague: 1,
      originalStartLeague: 1,
      netPts: 85,
      approxPos: 1,
      nextTier: 1,
      clubCountry: 'ENG',
      trophiesThisYear: { bl: 1, cl: 1 },
    });
    const t5 = computeRoadToGlorySeasonScore({
      seasonLeague: 1,
      originalStartLeague: 5,
      netPts: 85,
      approxPos: 1,
      nextTier: 1,
      clubCountry: 'ENG',
      trophiesThisYear: { bl: 1, cl: 1 },
    });
    const t11 = computeRoadToGlorySeasonScore({
      seasonLeague: 1,
      originalStartLeague: 11,
      netPts: 85,
      approxPos: 1,
      nextTier: 1,
      clubCountry: 'ENG',
      trophiesThisYear: { bl: 1, cl: 1 },
    });

    assert.equal(t1.rtgMultiplier, 1.0);
    assert.equal(t5.rtgMultiplier, 1.65);
    assert.equal(t11.rtgMultiplier, 2.85);
    assert.equal(t5.seasonScore, Math.round(t1.seasonScore * 1.65));
    assert.equal(t11.seasonScore, Math.round(t1.seasonScore * 2.85));
  });

  it('formats starting-tier progression badges cleanly', () => {
    assert.equal(formatStartTierBadge(5, 1), 'T5 → T1');
    assert.equal(formatStartTierBadge(3, 3), 'T3');
    assert.equal(formatStartTierBadge(11), 'T11');
  });

  it('resolves legacy_v1 vs calibrated_v2 entries safely', () => {
    assert.equal(
      resolveLeaderboardScoringVersion({ scoringVersion: LEADERBOARD_SCORING_VERSION }),
      LEADERBOARD_SCORING_VERSION
    );
    assert.equal(
      resolveLeaderboardScoringVersion({ scoringVersion: LEGACY_SCORING_VERSION }),
      LEGACY_SCORING_VERSION
    );
    assert.equal(
      resolveLeaderboardScoringVersion({ date: '2026-06-01T12:00:00.000Z' }),
      LEGACY_SCORING_VERSION
    );
    assert.equal(
      resolveLeaderboardScoringVersion({ date: '2026-12-29T12:00:00.000Z' }),
      LEADERBOARD_SCORING_VERSION
    );
  });

  it('filters profanity and slurs while preserving legitimate manager names', () => {
    assert.ok(!/fuck/i.test(sanitizeLeaderboardManagerName('FUCK THE GLAZER')));
    assert.ok(!/nagger/i.test(sanitizeLeaderboardManagerName('NAGGER')));
    assert.equal(sanitizeLeaderboardManagerName('NAGGER'), 'Manager');
    assert.ok(!/cunt/i.test(sanitizeLeaderboardManagerName('ANTONIO CUNT HEY')));
    assert.ok(!/fuck/i.test(sanitizeLeaderboardManagerName('FUCK YALL')));
    assert.equal(sanitizeLeaderboardManagerName('Alex Ferguson'), 'Alex Ferguson');
    assert.equal(sanitizeLeaderboardManagerName('Scunthorpe Boss'), 'Scunthorpe Boss');
    assert.equal(sanitizeLeaderboardManagerName('Arsenal Director'), 'Arsenal Director');
  });
});

describe('one-pass realism & copyright fixes', () => {
  it('never leaks [object Object] in dynamic derby press events when currentRival is a Club object', () => {
    const state = makeMinimalState();
    for (let yr = 2026; yr <= 2040; yr++) {
      const evt = pickDynamicMidSeasonEvent(
        makeMinimalState({ year: yr }),
        0.1
      );
      if (!evt) continue;
      const titleEn = typeof evt.title === 'string' ? evt.title : evt.title.en;
      const descEn = typeof evt.desc === 'string' ? evt.desc : evt.desc.en;
      assert.ok(!titleEn.includes('[object Object]'), `Unexpected object in title: ${titleEn}`);
      assert.ok(!descEn.includes('[object Object]'), `Unexpected object in desc: ${descEn}`);
    }
    assert.ok(state.currentRival);
  });

  it('never classifies West London Hoops as a Mega-Giant Chelsea fan base', () => {
    const fans = calculateInitialFanBase(18439, 3, false, 'ENG', 'West London Hoops');
    assert.ok(fans < 750000, `Expected Tier 3 West London Hoops fans < 750k, got ${fans}`);
    const chelseaFans = calculateInitialFanBase(40341, 1, false, 'ENG', 'West London Blue');
    assert.ok(chelseaFans >= 2500000, `Expected Chelsea (West London Blue) >= 2.5M fans, got ${chelseaFans}`);
  });

  it('returns fictional/tier-appropriate veteran ringers when mod is OFF or for Tier 3 clubs', () => {
    const realNames = new Set(
      Object.values(VETERAN_RINGER_POOL)
        .flat()
        .map((p) => p.name)
    );
    const modOffTier3 = pickVeteranRinger('ENG', 2026, 740, { isModActive: false, tier: 3, rep: 66 });
    assert.ok(!realNames.has(modOffTier3.name), `Mod-OFF Tier 3 leaked real legend: ${modOffTier3.name}`);

    const modOnTier3 = pickVeteranRinger('ENG', 2026, 740, { isModActive: true, tier: 3, rep: 66 });
    assert.ok(!realNames.has(modOnTier3.name), `Mod-ON Tier 3 leaked global legend: ${modOnTier3.name}`);

    const modOffTier1 = pickVeteranRinger('ENG', 2026, 100, { isModActive: false, tier: 1, rep: 90 });
    assert.ok(!realNames.has(modOffTier1.name), `Mod-OFF Tier 1 leaked real legend: ${modOffTier1.name}`);

    const modOnTier2HighRep = pickVeteranRinger('ENG', 2026, 100, { isModActive: true, tier: 2, rep: 82 });
    assert.ok(realNames.has(modOnTier2HighRep.name), `Mod-ON high-rep Tier 2 should allow legend pool`);
  });

  it('diversifies coach surnames within the same hiring pool', () => {
    const pool = generateCoachMarket(3, 'ENG', 66, 0, 'pre', undefined, { isModActive: false });
    const surnames = pool.map((c) => c.name.trim().split(/\s+/).pop()!.toLowerCase());
    const uniqueSurnames = new Set(surnames);
    assert.ok(uniqueSurnames.size >= pool.length - 1, `Too many duplicate surnames: ${surnames.join(', ')}`);
  });

  it('gates Onboarding random director names, shows coach risk trait, and docks toasts when modals open', () => {
    const onboardingSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Onboarding.tsx'), 'utf8');
    assert.ok(onboardingSrc.includes('FICTIONAL_RANDOM_NAMES'));
    assert.ok(onboardingSrc.includes('isModActive ? RANDOM_NAMES : FICTIONAL_RANDOM_NAMES'));
    assert.ok(onboardingSrc.includes('coach.weakness'));

    const toastSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ToastContainer.tsx'), 'utf8');
    assert.ok(toastSrc.includes('dockBottom'));

    const workspaceSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/WorkspaceTabs.tsx'), 'utf8');
    assert.ok(workspaceSrc.includes('loansThisSeason'));
    assert.ok(workspaceSrc.includes('squadSalesThisSeason'));
  });
});
