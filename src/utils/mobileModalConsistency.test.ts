import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'vitest';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

test('CupRunModal uses consistent "% Win" / "???" odds badges across all tactic and gameplan buttons', () => {
  const src = read('src/components/CupRunModal.tsx');
  assert.ok(!src.includes("???% Odds"), 'CupRunModal must not contain inconsistent "???% Odds"');

  const expectedLabels = [
    "getRpsWinProb('Gegenpressing')}% Win",
    "getRpsWinProb('Direct Counter')}% Win",
    "getRpsWinProb('Catenaccio')}% Win",
    "getRpsWinProb('Tiki-Taka')}% Win",
    "getRpsWinProb('Total Football')}% Win",
    '${netSafe}% Win',
    '${netPress}% Win',
    '${netAttack}% Win',
    '${netBus}% Win',
    '${setPiecePct}% Win',
    '${calcCupAdvanceProb(12)}% Win',
  ];

  for (const label of expectedLabels) {
    assert.ok(src.includes(label), `Missing consistent odds label: ${label}`);
  }
});

test('DecisionDayModal stacks odds badges responsively on mobile and uses consistent "???" locked label', () => {
  const src = read('src/components/DecisionDayModal.tsx');
  assert.ok(!src.includes("'???% Odds'"), 'DecisionDayModal must not contain "???% Odds"');
  assert.ok(
    src.includes('flex-col sm:flex-row sm:items-center sm:justify-between'),
    'DecisionDayModal tactic cards should stack odds badges cleanly below copy on mobile'
  );
  assert.ok(
    src.includes('self-start sm:self-center ml-[38px] sm:ml-0'),
    'DecisionDayModal odds badges should align cleanly under text on mobile'
  );
  assert.ok(
    src.includes('hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-white/65 leading-none truncate'),
    'DecisionDayModal Stage 2 league name should hide below sm where the logo already identifies the competition'
  );
  assert.ok(
    src.includes('leading-snug sm:leading-tight sm:truncate'),
    'DecisionDayModal Stage 2/3 headlines should wrap cleanly on mobile instead of truncating'
  );
});

test('ClubLiveMatchArena and CupRunModal show crisp logo without truncated trophy name on mobile', () => {
  const arena = read('src/components/ClubLiveMatchArena.tsx');
  assert.ok(
    arena.includes('className="hidden sm:inline text-xs font-extrabold text-white truncate max-w-[240px] tracking-tight"'),
    'ClubLiveMatchArena should hide competition name text below sm and keep CompetitionLogo visible'
  );

  const cup = read('src/components/CupRunModal.tsx');
  assert.ok(
    cup.includes('<span className="hidden sm:inline font-bold text-white truncate">{displayNameEn}</span>'),
    'CupRunModal Full-Time header should hide displayNameEn below sm and keep CompetitionLogo visible'
  );
});

test('SupercupModal, TransferSagaModal, and Header More menu use consistent labels and mobile overflow guards', () => {
  const supercup = read('src/components/SupercupModal.tsx');
  assert.ok(supercup.includes('{supercupOdds.winProbPct}% Win'));
  assert.ok(!supercup.includes('Win Odds:'));
  assert.ok(!supercup.includes('font-extrabold whitespace-nowrap">{opt.title}'));

  const saga = read('src/components/TransferSagaModal.tsx');
  assert.ok(saga.includes('% Success'));
  assert.ok(!saga.includes('% Success Odds'));

  const header = read('src/components/Header.tsx');
  assert.ok(
    header.includes('fixed left-3 right-3 top-14 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 max-h-[calc(100svh-5rem)] overflow-y-auto overflow-x-hidden'),
    'Header More menu should pin safely within mobile viewport edges with overflow-x-hidden'
  );
});

test('CupRunModal Stage 3 Full-Time result card prevents team-name collisions and keeps crests/logos legible on dark heroes', () => {
  const cup = read('src/components/CupRunModal.tsx');
  assert.ok(
    cup.includes('grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-5'),
    'CupRunModal Stage 3 scoreboard should use balanced 3-column grid to prevent team-name collisions'
  );
  assert.ok(
    cup.includes('Eliminated by ${opponent.name}'),
    'CupRunModal Stage 3 loss headline should use natural wording'
  );
  assert.ok(
    !cup.includes('${opponent.name} Takes Victory'),
    'CupRunModal Stage 3 must not use awkward "Takes Victory" headline'
  );
  assert.ok(
    cup.includes('bg-white/95 p-1.5 sm:p-2 shadow-[0_8px_20px_rgba(0,0,0,0.3)] ring-1 ring-white/30'),
    'CupRunModal Stage 3 crests should sit in high-contrast white rounded frames'
  );
  assert.ok(
    cup.includes('fa-location-dot') && cup.includes('fa-users'),
    'CupRunModal Stage 3 match report card should separate venue and attendance metadata'
  );

  const arena = read('src/components/ClubLiveMatchArena.tsx');
  assert.ok(
    arena.includes('bg-white/95 p-0.5 shadow-sm ring-1 ring-white/25'),
    'ClubLiveMatchArena should back competition logo with light surface'
  );

  const dd = read('src/components/DecisionDayModal.tsx');
  assert.ok(
    dd.includes('bg-white/95 p-1 shadow-sm ring-1 ring-white/25') &&
      dd.includes('bg-white/95 p-1.5 shadow-sm ring-1 ring-white/25'),
    'DecisionDayModal should back competition logos with light surfaces across stages'
  );
});

test('Live Match Arena, Supercup, Decision Day, and Cup Run matchup cards use balanced 3-column grids and crisp crest/logo framing', () => {
  const arena = read('src/components/ClubLiveMatchArena.tsx');
  const whiteCrestMatches = arena.match(/rounded-xl bg-white\/95 p-1 sm:p-1\.5 shadow-\[0_6px_16px_rgba\(0,0,0,0\.3\)\] ring-1 ring-white\/30/g) || [];
  assert.equal(whiteCrestMatches.length, 2, 'ClubLiveMatchArena must frame both club crests on dark header');

  const supercup = read('src/components/SupercupModal.tsx');
  assert.ok(
    supercup.includes('w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/95 p-1.5 shadow-sm ring-1 ring-white/25'),
    'SupercupModal header should frame CompetitionLogo on a light surface'
  );
  assert.ok(
    supercup.includes('grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4'),
    'SupercupModal matchup card should use balanced 3-column grid'
  );
  assert.ok(
    supercup.includes('fa-trophy') && supercup.includes('fa-coins'),
    'SupercupModal result card should separate trophy/fan and prize metadata'
  );

  const cup = read('src/components/CupRunModal.tsx');
  assert.ok(!cup.includes('grid-cols-7'), 'CupRunModal must not contain legacy grid-cols-7 matchup grids');

  const dd = read('src/components/DecisionDayModal.tsx');
  assert.ok(!dd.includes('grid-cols-7'), 'DecisionDayModal must not contain legacy grid-cols-7 matchup grids');
});

test('YouthChampionshipModal and InternationalTournamentModal use consistent Pens (X–Y) formatting, balanced 3-column grids, and clean buttons', () => {
  const youth = read('src/components/YouthChampionshipModal.tsx');
  assert.ok(
    youth.includes('grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4 w-full'),
    'YouthChampionshipModal featured match should use balanced 3-column grid'
  );
  assert.ok(
    youth.includes('Pens ({playerMatch.t1PenScore}–{playerMatch.t2PenScore})'),
    'YouthChampionshipModal should format penalties as Pens (X–Y)'
  );
  assert.ok(
    !youth.includes('{playerMatch.t1PenScore} - {playerMatch.t2PenScore} Pens'),
    'YouthChampionshipModal must not use legacy X - Y Pens format'
  );

  const intl = read('src/components/InternationalTournamentModal.tsx');
  assert.ok(
    !intl.includes('grid-cols-[1fr_auto_1fr]'),
    'InternationalTournamentModal matchup grids should use minmax(0,1fr) to prevent crowding'
  );
  assert.ok(
    intl.includes('Pens ({currentMatch.teamPenGoals}–{currentMatch.oppPenGoals})'),
    'InternationalTournamentModal should format penalties as Pens (X–Y)'
  );
  assert.ok(
    !intl.includes('Penalties)'),
    'InternationalTournamentModal must not use legacy (X : Y Penalties) format'
  );
  assert.ok(
    !intl.includes('Semi-Final ⚽') && !intl.includes('Grand Final 🏆'),
    'InternationalTournamentModal buttons should use clean text and icon arrows without trailing emojis'
  );

  assert.ok(
    youth.includes('wins · Pens ({m.t1PenScore}–{m.t2PenScore})'),
    'YouthChampionshipModal secondary fixtures should use consistent Pens (X–Y) format'
  );

  const wcArena = read('src/components/WorldCupLiveMatchArena.tsx');
  assert.ok(
    wcArena.includes('grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-3'),
    'WorldCupLiveMatchArena scoreboard should use balanced minmax(0,1fr) grid'
  );
  assert.ok(
    wcArena.includes('line-clamp-2 sm:truncate leading-tight'),
    'WorldCupLiveMatchArena country names should wrap cleanly on mobile'
  );
});




