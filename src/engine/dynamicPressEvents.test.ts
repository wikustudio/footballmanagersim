import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDynamicPressClippings, pickDynamicMidSeasonEvent } from './dynamicPressEvents';
import { ensureClubCore } from './squadCoreEngine';

const baseClub = {
  id: 7,
  name: 'Albion City',
  country: 'ENG',
  tier: 1,
  baseOvr: 87,
  stadium: 54000,
  morale: 62,
} as any;

function makeState(overrides: any = {}): any {
  const club = { ...baseClub, ...(overrides.club || {}) };
  return {
    managerName: 'Jordan Cole',
    year: 2029,
    tactic: 'Park the Bus',
    tacticalPressing: 'high',
    tacticalTempo: 'aggressive',
    mediaPressure: 58,
    consecutiveTitles: 3,
    club,
    clubCore: ensureClubCore(undefined, club, 2029),
    squadProfileBonus: { direct_finishers: 2.5 },
    transferTargetProfile: 'direct_finishers',
    academyIntakeCycle: 'golden_generation',
    currentRival: 'Portmouth FC',
    ...overrides,
  };
}

test('buildDynamicPressClippings reacts to active tactic, Club Core Trio names, and scarce payroll', () => {
  const state = makeState();
  const coreNames = state.clubCore.map((p: any) => p.name);
  const clips = buildDynamicPressClippings({
    clubName: 'Albion City',
    coachName: 'Samir Patel',
    managerName: 'Jordan Cole',
    leagueName: 'Premier League',
    actualRank: 6,
    expectedRank: 2,
    ptsGap: 9,
    scenario: 'title_collapse',
    pressureScore: 68,
    state,
  });

  assert.equal(clips.length, 3);
  const combined = clips.map((c) => c.headline).join(' | ');
  assert.ok(coreNames.some((n: string) => combined.includes(n)), 'Expected a named Club Core player in press clippings');
  assert.ok(combined.includes('payroll') || combined.includes('Finishers'), 'Expected scarce-profile wage scrutiny clipping');
});

test('pickDynamicMidSeasonEvent generates diverse, state-aware mid-season events across rolls', () => {
  const state = makeState({ stadiumCondition: 74 });
  const seenTypes = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const evt = pickDynamicMidSeasonEvent(state, i / 40);
    assert.ok(evt);
    seenTypes.add(evt.type);
    assert.ok(evt.title.en.length > 3, `Short title for ${evt.type}`);
    assert.ok(evt.desc.en.length > 10, `Short desc for ${evt.type}`);
    assert.ok(evt.opt1?.title.en.length > 2, `Missing opt1 for ${evt.type}`);
    assert.ok(evt.opt2?.title.en.length > 2, `Missing opt2 for ${evt.type}`);
    if (evt.extraData?.opt1Cost && evt.extraData.opt1Cost > 0) {
      assert.ok(!evt.extraData.opt2Cost, `Potential deadlock in ${evt.type}: both options cost money`);
    }
  }
  assert.ok(seenTypes.size >= 14, `Expected >= 14 unique dynamic event types, got ${seenTypes.size}: ${[...seenTypes].join(', ')}`);
  assert.ok(seenTypes.has('core_icon_interview'));
  assert.ok(seenTypes.has('medical_load_alert'));
  assert.ok(seenTypes.has('scr_audit_warning'));
  assert.ok(seenTypes.has('academy_wonderkid_buzz'));
  assert.ok(seenTypes.has('captain_speech_rally'));
  assert.ok(seenTypes.has('set_piece_specialist_pitch'));
  assert.ok(seenTypes.has('tactical_video_revolt'));
  assert.ok(seenTypes.has('goalkeeper_form_dip'));
  assert.ok(seenTypes.has('pundit_feud_viral'));
  assert.ok(seenTypes.has('ultras_tifo_ban_appeal'));
  assert.ok(seenTypes.has('podcast_expose'));
  assert.ok(seenTypes.has('regional_sponsor_bidding'));
  assert.ok(seenTypes.has('stadium_pitch_drainage'));
});

test('pickDynamicMidSeasonEvent avoids repeating the specified event type', () => {
  const state = makeState({ stadiumCondition: 74 });
  for (let i = 0; i < 30; i++) {
    const evt = pickDynamicMidSeasonEvent(state, i / 30, 'core_icon_interview');
    assert.ok(evt);
    assert.notEqual(evt.type, 'core_icon_interview');
  }
});
