import { describe, expect, it } from 'vitest';
import {
  createMatch3DSimState,
  resolveTacticalPhilosophyProfile,
  stepMatch3DSimulation,
} from '../engine/match3DSimEngine';
import {
  WEATHER_CYCLE_ORDER,
  getWeatherMeta,
  resolveMatchdayWeather,
} from '../engine/stadiumWeatherEngine';
import { resolveBoardroomMood } from '../engine/boardroomWebGLBuilder';
import {
  getBoardroomTierLabel,
  resolveBoardroomTierStyle,
  resolvePracticeFieldFanCount,
} from '../engine/boardroomMood';

describe('Tactical Philosophy 3D Match Engine, Weather & Boardroom Logic', () => {
  it('maps all 5 tactical philosophies to distinct profiles, anchors, presser counts, and pass tempos', () => {
    const total = resolveTacticalPhilosophyProfile('Total Football');
    const gegen = resolveTacticalPhilosophyProfile('Gegenpressing');
    const tiki = resolveTacticalPhilosophyProfile('Tiki-Taka');
    const counter = resolveTacticalPhilosophyProfile('Direct Counter');
    const lowBlock = resolveTacticalPhilosophyProfile('Low Block & Counter');

    expect(total.key).toBe('total_football');
    expect(gegen.key).toBe('gegenpress');
    expect(tiki.key).toBe('tiki_taka');
    expect(counter.key).toBe('direct_counter');
    expect(lowBlock.key).toBe('low_block');

    expect(gegen.pressersCount).toBe(3);
    expect(lowBlock.pressersCount).toBe(1);
    expect(gegen.pressLineX).toBeGreaterThan(lowBlock.pressLineX);
    expect(tiki.passTempoMult).toBeLessThan(lowBlock.passTempoMult);
    expect(counter.counterBreakBias).toBeGreaterThan(tiki.counterBreakBias);

    // Every profile provides 11 normalized home anchors
    for (const p of [total, gegen, tiki, counter, lowBlock]) {
      expect(p.homeAnchors.length).toBe(11);
      expect(p.accentHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('produces distinctly higher average pitch centroid under Gegenpress vs Low Block over 120 simulation frames', () => {
    const runCentroid = (tacticLabel: string): number => {
      const state = createMatch3DSimState();
      let sumX = 0;
      let samples = 0;
      for (let f = 0; f < 120; f++) {
        stepMatch3DSimulation(state, {
          dt: 1 / 30,
          elapsedSec: f / 30,
          pitchHalfX: 24,
          pitchHalfZ: 15,
          tacticLabel,
          matchPhase: 'buildup',
          subTick: Math.floor(f / 20),
          isLive: true,
        });
        if (f >= 45) {
          let frameAvg = 0;
          for (let i = 1; i < 11; i++) {
            frameAvg += state.home[i].x;
          }
          sumX += frameAvg / 10;
          samples++;
        }
      }
      return sumX / samples;
    };

    const gegenCentroid = runCentroid('Gegenpress');
    const lowBlockCentroid = runCentroid('Low Block');
    expect(gegenCentroid).toBeGreaterThan(lowBlockCentroid + 2.5);
  });

  it('deterministically resolves matchday weather including snow, rain, floodlight haze, and clear emptyBowl override', () => {
    expect(
      resolveMatchdayWeather({
        matchday: 16,
        totalMatchdays: 34,
        country: 'Germany',
        isDaytime: false,
        emptyBowl: true,
        seed: 7,
      })
    ).toBe('clear');

    // Deterministic repeat call
    const w1 = resolveMatchdayWeather({
      matchday: 17,
      totalMatchdays: 34,
      country: 'Germany',
      isDaytime: true,
      seed: 12,
    });
    const w2 = resolveMatchdayWeather({
      matchday: 17,
      totalMatchdays: 34,
      country: 'Germany',
      isDaytime: true,
      seed: 12,
    });
    expect(w1).toBe(w2);

    // Across winter matchdays in Germany, both snow and rain occur
    const seen = new Set<string>();
    for (let md = 13; md <= 22; md++) {
      for (let seed = 0; seed < 8; seed++) {
        seen.add(
          resolveMatchdayWeather({
            matchday: md,
            totalMatchdays: 34,
            country: 'Germany',
            isDaytime: false,
            isDerby: md === 15,
            seed,
          })
        );
      }
    }
    expect(seen.has('snow')).toBe(true);
    expect(seen.has('rain')).toBe(true);
    expect(seen.has('floodlight_haze')).toBe(true);

    // Every weather cycle entry has readable metadata
    for (const w of WEATHER_CYCLE_ORDER) {
      const meta = getWeatherMeta(w);
      expect(meta.label.length).toBeGreaterThan(3);
      expect(meta.shortLabel.length).toBeGreaterThan(2);
    }
  });

  it('resolves 3D Boardroom mood accurately from board confidence, ultimatums, and supporter unrest', () => {
    expect(resolveBoardroomMood({ boardConfidence: 78 })).toBe('confident');
    expect(resolveBoardroomMood({ boardConfidence: 55 })).toBe('neutral');
    expect(resolveBoardroomMood({ boardConfidence: 35 })).toBe('tense');
    expect(resolveBoardroomMood({ boardConfidence: 82, hasUltimatum: true })).toBe('tense');
    expect(
      resolveBoardroomMood({ boardConfidence: 80, rareEventType: 'ultra_strike' })
    ).toBe('tense');
    expect(
      resolveBoardroomMood({ boardConfidence: 80, rareEventType: 'stadium_ban' })
    ).toBe('tense');
    expect(
      resolveBoardroomMood({ boardConfidence: 75, rareEventType: 'corporate_sponsor_summit' })
    ).toBe('confident');
  });

  it('supports 3-letter FIFA/ISO country codes (GER, ENG, CAN, BRA) in winter snow & rain weather resolution', () => {
    const winterGer = new Set<string>();
    for (let md = 13; md <= 22; md++) {
      for (let seed = 0; seed < 8; seed++) {
        winterGer.add(
          resolveMatchdayWeather({
            matchday: md,
            totalMatchdays: 34,
            country: 'GER',
            isDaytime: true,
            seed,
          })
        );
      }
    }
    expect(winterGer.has('snow')).toBe(true);
    expect(winterGer.has('rain')).toBe(true);

    // Warm countries like ESP should never snow even in mid-winter
    for (let md = 13; md <= 22; md++) {
      for (let seed = 0; seed < 12; seed++) {
        expect(
          resolveMatchdayWeather({
            matchday: md,
            totalMatchdays: 34,
            country: 'ESP',
            isDaytime: true,
            seed,
          })
        ).not.toBe('snow');
      }
    }
  });

  it('maps legacy, halftime, and Supercup tactic aliases cleanly and stays NaN-free across 300 frames', () => {
    expect(resolveTacticalPhilosophyProfile('Wing Play').key).toBe('direct_counter');
    expect(resolveTacticalPhilosophyProfile('Catenaccio').key).toBe('low_block');
    expect(resolveTacticalPhilosophyProfile('Park the Bus').key).toBe('low_block');
    expect(resolveTacticalPhilosophyProfile('Possession').key).toBe('tiki_taka');
    expect(resolveTacticalPhilosophyProfile('HT: Push Higher').key).toBe('gegenpress');
    expect(resolveTacticalPhilosophyProfile('HT: Lock Down').key).toBe('low_block');
    expect(resolveTacticalPhilosophyProfile('All Out Attack').key).toBe('gegenpress');
    expect(resolveTacticalPhilosophyProfile('High Press').key).toBe('gegenpress');
    expect(resolveTacticalPhilosophyProfile('Balanced Control').key).toBe('tiki_taka');
    expect(resolveTacticalPhilosophyProfile('Counter Block').key).toBe('direct_counter');
    expect(resolveTacticalPhilosophyProfile(undefined).key).toBe('total_football');

    const tactics = ['Total Football', 'Gegenpressing', 'Tiki-Taka', 'Direct Counter', 'Defensive'];
    for (const tactic of tactics) {
      const sim = createMatch3DSimState();
      for (let f = 0; f < 300; f++) {
        stepMatch3DSimulation(sim, {
          dt: 1 / 30,
          elapsedSec: f / 30,
          pitchHalfX: 24,
          pitchHalfZ: 15,
          tacticLabel: tactic,
          matchPhase: f % 90 === 45 ? 'goal' : f % 40 === 20 ? 'shot' : 'buildup',
          subTick: Math.floor(f / 15),
          isLive: true,
        });
      }
      expect(Number.isFinite(sim.ball.x)).toBe(true);
      expect(Number.isFinite(sim.ball.y)).toBe(true);
      expect(Number.isFinite(sim.ball.z)).toBe(true);
      for (const p of [...sim.home, ...sim.away, sim.referee]) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.z)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(28);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(19);
      }
    }
  });

  it('resolves boardroom tier styles, labels, and Tier 1 practice-field fan counts consistently', () => {
    expect(resolveBoardroomTierStyle(1)).toBe('executive');
    expect(resolveBoardroomTierStyle(undefined)).toBe('executive');
    expect(resolveBoardroomTierStyle(Number.NaN)).toBe('executive');
    expect(resolveBoardroomTierStyle(2)).toBe('modern');
    expect(resolveBoardroomTierStyle(3)).toBe('modern');
    expect(resolveBoardroomTierStyle(4)).toBe('simple');
    expect(resolveBoardroomTierStyle(5)).toBe('simple');
    expect(resolveBoardroomTierStyle(11)).toBe('simple');

    expect(getBoardroomTierLabel('executive')).toBe('Executive Boardroom');
    expect(getBoardroomTierLabel('modern')).toBe('Modern Meeting Room');
    expect(getBoardroomTierLabel('simple')).toBe('Simple Club Office');

    for (const lowerTier of [2, 3, 4, 5, 6, 8, 11]) {
      expect(resolvePracticeFieldFanCount(lowerTier, 1)).toBe(0);
      expect(resolvePracticeFieldFanCount(lowerTier, 5)).toBe(0);
    }

    expect(resolvePracticeFieldFanCount(1, 1)).toBe(10);
    expect(resolvePracticeFieldFanCount(1, 2)).toBe(11);
    expect(resolvePracticeFieldFanCount(1, 3)).toBe(12);
    expect(resolvePracticeFieldFanCount(1, 4)).toBe(13);
    expect(resolvePracticeFieldFanCount(1, 5)).toBe(14);
    expect(resolvePracticeFieldFanCount(1, 99)).toBe(14);
    expect(resolvePracticeFieldFanCount(1, 0)).toBe(10);
  });
});

