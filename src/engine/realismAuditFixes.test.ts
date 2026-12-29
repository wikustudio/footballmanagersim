import { readAppWithHooksSource } from '../testUtils/readAppSource';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { generateCoachMarket } from './coachEngine';
import { buildRareStadiumEvent, generateClubLegendProfile } from './rareStadiumEventEngine';
import { generateCorePlayerName } from './squadCoreEngine';
import { resolveAcademyOperations } from './facilitiesOperationsEngine';
import { getClubGovernanceModel, getMidSeasonCalendarLabels } from './macroRealismEngine';
import { computeMatchdayReadinessModifier, generateRealisticMatchScoreline } from './matchOddsEngine';
import { MAX_LOANS_PER_SEASON } from './transferNeedsEngine';
import { buildExactFootballScorelines } from './seasonSimEngine';
import { getEffectiveStadiumName } from './liveSimVisualEngine';
import { ALL_CLUBS } from '../data/clubsData';
import { MANAGER_SKILLS } from '../data/gameConstants';
import { scaleDynamicEventCost } from './dynamicPressEvents';
import type { GameState } from '../types';

test('coachEngine GER & ENG pools have no parody names and mod-OFF disables real elite coaches', () => {
  const banned = ['Flopp', 'Bagelsmann', 'Klick', 'Rangnix', 'Tucholsky', 'Dose', 'Streichholz', 'MachtDas', 'Guardiröla', 'Arteter', 'Eddie Who', 'Allardicimo', 'Lampart'];
  const realElite = ['Diego Simeone', 'Carlo Ancelotti', 'Zinedine Zidane', 'José Mourinho', 'Antonio Conte', 'Didier Deschamps', 'Massimiliano Allegri', 'Unai Emery', 'Luis Enrique'];

  for (let i = 0; i < 40; i++) {
    const ger = generateCoachMarket(1, 'GER', 92, 0, 'start', undefined, { isModActive: false });
    const eng = generateCoachMarket(1, 'ENG', 92, 0, 'start', undefined, { isModActive: false });
    const esp = generateCoachMarket(1, 'ESP', 92, 0, 'start', undefined, { isModActive: false });
    const ita = generateCoachMarket(1, 'ITA', 92, 0, 'start', undefined, { isModActive: false });
    for (const c of [...ger, ...eng, ...esp, ...ita]) {
      for (const b of banned) {
        assert.ok(!c.name.includes(b), `Banned parody coach name leaked: ${c.name}`);
      }
      for (const real of realElite) {
        assert.notEqual(c.name, real, `Real elite coach leaked in mod-OFF mode: ${c.name}`);
      }
    }
  }
});

test('rareStadiumEventEngine and squadCoreEngine exclude real famous player names and honor clubCore veterans', () => {
  const bannedFamous = ['Kroos', 'Reus', 'Lahm', 'Schweinsteiger', 'Klose', 'Brandt', 'Gerrard', 'Lampard', 'Shearer', 'Iniesta', 'Casillas', 'Puyol', 'Totti', 'Del Piero', 'Maldini', 'Henry', 'Vieira', 'Ribery', 'Bergkamp', 'Robben', 'Modric', 'Solskjaer'];
  for (const country of ['GER', 'ENG', 'ESP', 'ITA', 'FRA', 'NED', 'CRO']) {
    for (let y = 2026; y < 2046; y++) {
      const profile = generateClubLegendProfile(country, 1, 'Test FC', y);
      for (const b of bannedFamous) {
        assert.ok(!profile.name.includes(b), `Famous name leaked in legend pool (${country}): ${profile.name}`);
      }
    }
  }

  for (let i = 0; i < 40; i++) {
    const name = generateCorePlayerName('GER', `seed_${i}`);
    assert.ok(!name.includes('Brandt'), `Found Brandt in GER squad core pool: ${name}`);
  }

  const evt = buildRareStadiumEvent('club_legend_testimonial', {
    year: 2029,
    clubName: 'Test FC',
    clubId: 1,
    country: 'GER',
    triggerReason: 'Club loyalty',
    clubCore: [
      { id: 'c1', role: 'anchor', name: 'Stefan Weber', pos: 'DEF', age: 31, ovr: 82, loyalty: 90, seasonsAtClub: 8, status: 'aging' },
      { id: 'c2', role: 'talisman', name: 'Leon Keller', pos: 'FWD', age: 23, ovr: 84, loyalty: 70, seasonsAtClub: 2, status: 'rising' },
    ],
  });
  assert.equal(evt.legendName, 'Stefan Weber');
  assert.ok(evt.title.includes('Stefan Weber'));
});

test('getEffectiveStadiumName gates Allianz Arena behind Real-Name Mod', () => {
  const bayern = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 1 && /bavaria|munich|münchen/i.test(c.name));
  assert.ok(bayern, 'Expected German Tier 1 Munich club');
  const modOffName = getEffectiveStadiumName(bayern!, null, false);
  assert.ok(!/allianz arena/i.test(modOffName), `Expected generic stadium name when mod OFF, got: ${modOffName}`);
  const modOnName = getEffectiveStadiumName(bayern!, null, true);
  assert.match(modOnName, /allianz arena/i);
});

test('Bundesliga 50+1 governance blocks hostile takeover events', () => {
  const gov = getClubGovernanceModel({ country: 'GER', name: 'Bavaria München' });
  assert.equal(gov.blocksHostileTakeover, true);
});

test('facilitiesOperationsEngine updates investmentLabel when youth scouting dial is raised', () => {
  const base = resolveAcademyOperations({ academyLevel: 4, investment: 'standard', scoutingDialPct: 0 });
  const mid = resolveAcademyOperations({ academyLevel: 4, investment: 'standard', scoutingDialPct: 20 });
  const peak = resolveAcademyOperations({ academyLevel: 4, investment: 'standard', scoutingDialPct: 50 });
  assert.match(base.investmentLabel, /standard/i);
  assert.match(mid.investmentLabel, /boosted|\+20%/i);
  assert.match(peak.investmentLabel, /peak|\+50%/i);
});

test('matchOddsEngine readiness breakdown rounded deltas sum exactly to totalOvrMod', () => {
  const res = computeMatchdayReadinessModifier({
    morale: 73,
    hasCoach: true,
    hasNewManagerBounce: true,
    isUnderdog: true,
    hiddenAttributes: {
      motivationalDrive: 17,
      tacticalFlexibility: 16,
      discipline: 16,
    },
  });
  const sum = Math.round(res.breakdown.reduce((acc, item) => acc + item.delta, 0) * 10) / 10;
  assert.equal(res.totalOvrMod, sum);
});

test('MANAGER_SKILLS contain no stale 2-to-3 cap text and reflect current systems', () => {
  const allText = Object.values(MANAGER_SKILLS).map((s) => `${s.descEn} ${s.effectEn}`).join(' ');
  assert.ok(!/2 to 3/i.test(allText), 'Stale 2-to-3 cap text found in MANAGER_SKILLS');
  assert.match(MANAGER_SKILLS.star_magnet.descEn, /uncapped/i);
  assert.match(MANAGER_SKILLS.talentscout.descEn, /intensity dial/i);
  assert.match(MANAGER_SKILLS.salesmaster.descEn, /capped/i);
  assert.match(MANAGER_SKILLS.vorstandsliebling.descEn, /press heat|media pressure/i);
  assert.match(MANAGER_SKILLS.rosinenpicker.descEn, /red\/yellow\/green/i);
});

test('scaleDynamicEventCost scales meaningfully with Tier 1 budget and respects lower-tier floor', () => {
  const richState = { club: { tier: 1, country: 'GER' }, budget: 200000 } as unknown as GameState;
  const smallState = { club: { tier: 4, country: 'GER' }, budget: 300 } as unknown as GameState;
  const richCost = scaleDynamicEventCost(richState, 400, 0.015);
  const smallCost = scaleDynamicEventCost(smallState, 400, 0.015);
  assert.ok(richCost > 1000, `Expected Tier 1 rich club cost > 1000K, got ${richCost}`);
  assert.ok(smallCost < richCost, `Expected lower-tier cost (${smallCost}) < rich cost (${richCost})`);
});

test('MAX_LOANS_PER_SEASON is 4, mid-season copy reflects it, and Bargain Hunter has no double-plus typo', () => {
  assert.equal(MAX_LOANS_PER_SEASON, 4);
  const std = getMidSeasonCalendarLabels('ENG');
  const spr = getMidSeasonCalendarLabels('USA');
  assert.ok(!/\+2 Regular/i.test(std.windowBanner), std.windowBanner);
  assert.ok(!/\+2 Regular/i.test(spr.windowBanner), spr.windowBanner);
  assert.match(std.windowBanner, /max 4\/season/i);
  assert.ok(!MANAGER_SKILLS.rosinenpicker.effectEn.includes('+ +'), MANAGER_SKILLS.rosinenpicker.effectEn);
  assert.ok(!MANAGER_SKILLS.rosinenpicker.effectDe.includes('+ +'), MANAGER_SKILLS.rosinenpicker.effectDe);
});

test('clamped matchday readiness breakdown sums exactly to totalOvrMod (+4.5 cap)', () => {
  const res = computeMatchdayReadinessModifier({
    morale: 100,
    hasCoach: true,
    hasNewManagerBounce: true,
    isUnderdog: true,
    hiddenAttributes: {
      motivationalDrive: 19,
      tacticalFlexibility: 19,
      discipline: 19,
    },
  });
  assert.equal(res.totalOvrMod, 4.5);
  const sum = Number(res.breakdown.reduce((acc, item) => acc + item.delta, 0).toFixed(1));
  assert.equal(sum, res.totalOvrMod);
});

test('generateRealisticMatchScoreline and buildExactFootballScorelines reflect distinct tactical profiles', () => {
  const makeRng = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  };

  const sampleStats = (tactic: string) => {
    const rng = makeRng(42);
    let totalGoals = 0;
    let cleanSheetWins = 0;
    let clean2or3 = 0;
    let wildGames = 0;
    const n = 500;
    for (let i = 0; i < n; i++) {
      const r = generateRealisticMatchScoreline('win', 4, rng, tactic);
      totalGoals += r.me + r.opp;
      if (r.opp === 0) cleanSheetWins++;
      if ((r.me === 2 && r.opp === 0) || (r.me === 3 && r.opp === 0)) clean2or3++;
      if (r.me + r.opp >= 5) wildGames++;
    }
    return {
      avgGoals: totalGoals / n,
      cleanSheetPct: cleanSheetWins / n,
      clean2or3Pct: clean2or3 / n,
      wildPct: wildGames / n,
    };
  };

  const bus = sampleStats('Park the Bus');
  const counter = sampleStats('Direct Counter');
  const tiki = sampleStats('Tiki-Taka');
  const gegen = sampleStats('Gegenpressing');
  const total = sampleStats('Total Football');

  assert.ok(bus.avgGoals < gegen.avgGoals, `Expected Park the Bus (${bus.avgGoals.toFixed(2)}) < Gegenpressing (${gegen.avgGoals.toFixed(2)})`);
  assert.ok(counter.avgGoals < total.avgGoals, `Expected Direct Counter (${counter.avgGoals.toFixed(2)}) < Total Football (${total.avgGoals.toFixed(2)})`);
  assert.ok(tiki.clean2or3Pct > gegen.clean2or3Pct, `Expected Tiki-Taka 2-0/3-0 rate (${tiki.clean2or3Pct.toFixed(2)}) > Gegenpressing (${gegen.clean2or3Pct.toFixed(2)})`);
  assert.ok(gegen.wildPct > bus.wildPct && total.wildPct > tiki.wildPct, 'Expected high-variance styles to produce more 5+ goal games');

  // Verify buildExactFootballScorelines preserves exact GF/GA across tactics
  const outcomes = Array.from({ length: 34 }, (_, i) => (i < 20 ? 'W' : i < 27 ? 'D' : 'L')) as Array<'W' | 'D' | 'L'>;
  for (const tac of ['Park the Bus', 'Direct Counter', 'Tiki-Taka', 'Gegenpressing', 'Total Football']) {
    const scores = buildExactFootballScorelines(outcomes, 62, 30, 4, tac, makeRng(99));
    const gf = scores.reduce((a, s) => a + s.userGoals, 0);
    const ga = scores.reduce((a, s) => a + s.oppGoals, 0);
    assert.equal(gf, 62, `${tac} GF mismatch`);
    assert.equal(ga, 30, `${tac} GA mismatch`);
  }
});

test('visible ManagerSkillsModal copy, SeasonFinishModal board target, mod club counts, and NO GPS BRA fans stay accurate', () => {
  assert.match(MANAGER_SKILLS.talentscout.effectEn, /youth intensity dial/i);
  assert.match(MANAGER_SKILLS.rosinenpicker.effectEn, /uncapped/i);
  assert.match(MANAGER_SKILLS.rosinenpicker.effectEn, /red\/yellow\/green/i);
  assert.ok(!MANAGER_SKILLS.rosinenpicker.effectEn.includes('+ +'));
  assert.ok(!MANAGER_SKILLS.rosinenpicker.effectDe.includes('+ +'));

  const seasonModalSrc = fs.readFileSync(path.resolve('src/components/SeasonFinishModal.tsx'), 'utf8');
  assert.match(
    seasonModalSrc,
    /buildSeasonCausalInsights\(\{[\s\S]{0,200}targetPos:\s*seasonData\.targetPos\s*\?\?\s*state\.boardTargetFinish/,
    'buildSeasonCausalInsights must use the completed season targetPos, not next-season boardTargetFinish'
  );

  const modModalSrc = fs.readFileSync(path.resolve('src/components/ModModal.tsx'), 'utf8');
  const onboardingSrc = fs.readFileSync(path.resolve('src/components/Onboarding.tsx'), 'utf8');
  assert.ok(!modModalSrc.includes('1,202') && !modModalSrc.includes('1.202'), 'ModModal still has hardcoded 1,202');
  assert.ok(!onboardingSrc.includes('1,202') && !onboardingSrc.includes('1.202'), 'Onboarding still has hardcoded 1,202');

  const eventsSrc = fs.readFileSync(path.resolve('src/data/randomEvents.ts'), 'utf8');
  const noGpsIdx = eventsSrc.indexOf('NO GPS BRA');
  assert.ok(noGpsIdx !== -1, 'Expected NO GPS BRA event in randomEvents.ts');
  const noGpsSlice = eventsSrc.slice(noGpsIdx, noGpsIdx + 900);
  assert.ok(noGpsSlice.includes("he's happy"), 'NO GPS BRA should use "he\'s happy"');
  assert.ok(!noGpsSlice.includes('"+50 Fans"') && !noGpsSlice.includes('+50 Fans'), 'NO GPS BRA should use scaled fans instead of literal +50 Fans');
  assert.match(noGpsSlice, /getLeagueScaledFans\(tier,\s*50/);
});

test('Transfermarkt.com stays open across decisions, uses pop-up toasts, and Fixture Load shows summary tooltip', () => {
  const transferSrc = fs.readFileSync(path.resolve('src/components/TransferModal.tsx'), 'utf8');
  assert.ok(transferSrc.includes('data-testid="inline-sell-options"'));
  assert.ok(transferSrc.includes("'Transfermarkt.com'"));
  assert.ok(!transferSrc.includes('data-testid="transfer-last-deal-banner"'));

  const appSrc = readAppWithHooksSource();
  assert.ok(appSrc.includes('pendingEvent && isValidGameEvent(pendingEvent) && !showTransferModal'));
  assert.ok(appSrc.includes('handleExecuteDirectSale'));
  assert.ok(appSrc.includes('handleGraduateYouth(id, \'promote\', { suppressReveal: true })'));
  assert.ok(appSrc.includes('if (ovrGain >= 4 && !showTransferModal)'));

  const workspaceSrc = fs.readFileSync(path.resolve('src/components/WorkspaceTabs.tsx'), 'utf8');
  const congIdx = workspaceSrc.indexOf('data-testid="squad-congestion-stat"');
  assert.ok(congIdx !== -1);
  assert.ok(workspaceSrc.slice(congIdx, congIdx + 120).includes('title={cong.summary}'));
});

test('all comedy & new variety events use scaled fan text and avoid immediate repeats', async () => {
  const eventsSrc = fs.readFileSync(path.resolve('src/data/randomEvents.ts'), 'utf8');
  const funnyStart = eventsSrc.indexOf('// --- 100 NEW FUNNY EVENTS ---');
  const funnyEnd = eventsSrc.indexOf("type: 'magdeburg_away_invasion'");
  assert.ok(funnyStart !== -1 && funnyEnd > funnyStart);
  const block = eventsSrc.slice(funnyStart, funnyEnd);
  assert.ok(!/(\+|-)\d+\s*Fans/.test(block), 'Found literal unscaled [+-]N Fans string inside funny_/club_ block');
  assert.ok(!eventsSrc.includes("goodTxt: { en: 'Subdued Away End (-500 Fans)'"), 'autobahn bus opt2 should be scaled');

  const { generateRandomEvent } = await import('../data/randomEvents');
  const sampleState = {
    year: 2027,
    club: { id: 1, name: 'Test FC', country: 'ENG', tier: 1, originalStartLeague: 1, baseOvr: 80, ovr: 80, fanBase: 50000, squadSize: 25, morale: 75, academyLevel: 3, medicalLevel: 3 },
    budget: 50000,
    stadiumPolicy: 'balanced',
    tactic: 'Tiki-Taka',
  } as unknown as GameState;
  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const ev = generateRandomEvent(sampleState, false);
    assert.ok(ev && ev.type, 'Expected a valid event');
    assert.ok(!seen.has(ev!.type), `Event repeated within 20 draws: ${ev!.type}`);
    seen.add(ev!.type);
  }
});
