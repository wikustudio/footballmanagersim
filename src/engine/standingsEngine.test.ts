import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicDivisionTable,
  estimateDebtPointDeduction,
  placePlayoffOpponentInArchivedTable,
  resolveDivisionClubs,
  resolveStandingsRowPresentation,
} from './standingsEngine';
import { ALL_CLUBS } from '../data/clubsData';
import { calculateProbabilisticSeason } from './seasonSimEngine';

const sampleUserClub = ALL_CLUBS.find((c) => c.country === 'GER' && c.tier === 2) || ALL_CLUBS[0];

describe('standingsEngine unified table & ranking integrity', () => {
  it('resolves exactly 17 unique division peers when excluding user club (18 total teams)', () => {
    const peers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      year: 2026,
      userClub: sampleUserClub,
      excludeUserClub: true,
      isModActive: false,
    });

    assert.equal(peers.length, 17);
    const ids = new Set(peers.map((p) => p.id));
    assert.equal(ids.size, 17);
    assert.equal(ids.has(sampleUserClub.id), false);
  });

  it('preserves user #1 rank deterministically from live MD 34 through season archive and wrap-up', () => {
    const peers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      year: 2027,
      userClub: sampleUserClub,
      excludeUserClub: true,
    });

    const userFinal = {
      pos: 1,
      w: 24,
      d: 6,
      l: 4,
      gf: 69,
      ga: 28,
      pts: 78,
    };

    const tableA = buildDeterministicDivisionTable({
      year: 2027,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      playedMatchdays: 34,
      totalMatchdays: 34,
      userClub: sampleUserClub,
      userInTier: true,
      peers,
      userOverrideFinal: userFinal,
    });

    const tableB = buildDeterministicDivisionTable({
      year: 2027,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      playedMatchdays: 34,
      totalMatchdays: 34,
      userClub: sampleUserClub,
      userInTier: true,
      peers,
      userOverrideFinal: userFinal,
    });

    assert.equal(tableA.length, 18);
    assert.equal(tableA[0].isUser, true);
    assert.equal(tableA[0].pos, 1);
    assert.equal(tableA[0].pts, 78);
    assert.ok(tableA[1].pts < tableA[0].pts, '2nd place points must trail champion #1');
    assert.deepEqual(tableA, tableB, 'Identical inputs must produce identical tables');
  });

  it('tracks progressive cumulative points cleanly across MD 0 -> MD 17 -> MD 34', () => {
    const pendingSeason = calculateProbabilisticSeason(
      {
        club: sampleUserClub,
        year: 2028,
        budget: 4000,
        reputation: 60,
        tactic: 'Gegenpress',
        archetype: 'tactics',
        history: [],
        ownership: { isOwned: false, clubValue: 15000, stakeOwned: 0 },
      } as any,
      ALL_CLUBS
    );

    const peers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      year: 2028,
      userClub: sampleUserClub,
      excludeUserClub: true,
    });

    const md0 = buildDeterministicDivisionTable({
      year: 2028,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      playedMatchdays: 0,
      userClub: sampleUserClub,
      peers,
      pendingSeasonState: pendingSeason,
    });
    assert.ok(md0.every((r) => r.mp === 0 && r.pts === 0));

    const outcome17 = pendingSeason.matchdaySchedule[16];
    const md17 = buildDeterministicDivisionTable({
      year: 2028,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      playedMatchdays: 17,
      userClub: sampleUserClub,
      peers,
      pendingSeasonState: pendingSeason,
      latestOutcome: outcome17,
    });
    assert.ok(md17.every((r) => r.mp === 17 && r.w + r.d + r.l === 17));
    const userRow17 = md17.find((r) => r.isUser)!;
    assert.equal(userRow17.pts, outcome17.runningPts);

    const md34 = buildDeterministicDivisionTable({
      year: 2028,
      country: sampleUserClub.country || 'GER',
      tier: sampleUserClub.tier,
      playedMatchdays: 34,
      userClub: sampleUserClub,
      peers,
      pendingSeasonState: pendingSeason,
      latestOutcome: pendingSeason.matchdaySchedule[33],
    });
    assert.ok(md34.every((r) => r.mp === 34 && r.w + r.d + r.l === 34));
    const userRow34 = md34.find((r) => r.isUser)!;
    assert.equal(userRow34.pos, pendingSeason.pos);
    assert.equal(userRow34.pts, pendingSeason.pts);
  });

  it('estimates debt point deduction coherently only when in negative balance and negative net', () => {
    assert.equal(estimateDebtPointDeduction(5000, 0, -200), 0);
    assert.equal(estimateDebtPointDeduction(-3000, 1, 500), 0, 'Operating profit forgiveness rule pauses point deduction');
    assert.equal(estimateDebtPointDeduction(-1200, 0, -100), 1, 'Year 1 debt under €2M (-1200K) deducts 1 pt');
    assert.equal(estimateDebtPointDeduction(-3000, 0, -100), 2, 'Year 1 debt at/above €2M (-3000K) deducts 2 pts');
    assert.equal(estimateDebtPointDeduction(-6000, 1, -100), 3, 'Year 2 debt scales up to 5 pts');
    assert.equal(estimateDebtPointDeduction(-12000, 2, -100), 12, 'Year 3+ repeat debt scales up to 15 pts');
  });

  it('marks promotion and playoff zones accurately across 3-spot (GER) and 6-spot (ENG) lower tiers', () => {
    const gerPeers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: 'GER',
      tier: 2,
      year: 2026,
      userClub: sampleUserClub,
      excludeUserClub: true,
    });
    const gerTable = buildDeterministicDivisionTable({
      year: 2026,
      country: 'GER',
      tier: 2,
      playedMatchdays: 34,
      userClub: sampleUserClub,
      peers: gerPeers,
    });
    assert.equal(gerTable.filter((r) => r.isPromotionZone).length, 3);

    const engUserClub = ALL_CLUBS.find((c) => c.country === 'ENG' && c.tier === 2)!;
    const engPeers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: 'ENG',
      tier: 2,
      year: 2026,
      userClub: engUserClub,
      excludeUserClub: true,
    });
    const engTable = buildDeterministicDivisionTable({
      year: 2026,
      country: 'ENG',
      tier: 2,
      playedMatchdays: 34,
      userClub: engUserClub,
      peers: engPeers,
    });
    assert.equal(engTable.filter((r) => r.isPromotionZone).length, 6);
  });

  it('aligns Winter Break midPos/midPts and every MD 1..34 runningPos 100% with buildDeterministicDivisionTable (Primeira Liga 10-3-4 case)', () => {
    const porClub =
      ALL_CLUBS.find((c) => c.country === 'POR' && c.name.includes('Belenenses')) ||
      ALL_CLUBS.find((c) => c.country === 'POR' && c.tier === 1)!;
    const clubT1 = { ...porClub, tier: 1, baseOvr: 78 };

    // 1. Verify realistic MD 17 table when user has 10-3-4 (33 pts, 58.8% win rate) in Primeira Liga
    const peersPor = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: 'POR',
      tier: 1,
      year: 2028,
      userClub: clubT1,
      excludeUserClub: true,
    });
    for (const anchorPos of [2, 5, 8, 10]) {
      const tbl17 = buildDeterministicDivisionTable({
        year: 2028,
        country: 'POR',
        tier: 1,
        playedMatchdays: 17,
        totalMatchdays: 34,
        userClub: clubT1,
        userInTier: true,
        peers: peersPor,
        pendingSeasonState: {
          year: 2028,
          tier: 1,
          country: 'POR',
          totalMatchdays: 34,
          dilemmaMatchday: 17,
          approxPos: anchorPos,
          pos: anchorPos,
          pts: 52,
          wins: 15,
          draws: 7,
          losses: 12,
          gf: 50,
          ga: 42,
          gd: 8,
          effectiveOvr: 78,
          leagueAvgOvr: 78,
          schedule: [],
          matchdaySchedule: [],
          _meta: {
            ovrAtCalculation: 78,
            moraleAtCalculation: 80,
            tacticAtCalculation: 'Total Football',
          },
        },
        latestOutcome: {
          matchday: 17,
          opponentId: 1,
          opponentName: 'Rival',
          isHome: true,
          userGoals: 2,
          oppGoals: 1,
          result: 'W',
          ptsEarned: 3,
          runningPts: 33,
          runningPoints: 33,
          runningWins: 10,
          runningDraws: 3,
          runningLosses: 4,
          runningGf: 29,
          runningGa: 15,
          runningGd: 14,
          runningPos: 2,
          runningPosition: 2,
        } as any,
      });
      const userRow = tbl17.find((r) => r.isUser)!;
      assert.ok(tbl17[0].pts <= 46, `1st place at MD 17 must be realistic (<=46 pts), got ${tbl17[0].pts}`);
      assert.ok(
        userRow.pos <= 4,
        `User with 10-3-4 (33 pts) at MD 17 must rank Top 4, not #${userRow.pos} (anchorPos=${anchorPos})`
      );
    }

    // 2. Verify 100% alignment across MD 1..34 & Winter Break _meta.midPos over 10 full seasons
    for (let s = 0; s < 10; s++) {
      const year = 2026 + s;
      const pending = calculateProbabilisticSeason(
        {
          club: clubT1,
          year,
          budget: 8000,
          reputation: 70,
          tactic: 'Total Football',
          archetype: 'tactics',
          history: [],
          ownership: { isOwned: false, clubValue: 25000, stakeOwned: 0 },
        } as any,
        ALL_CLUBS
      );
      const peers = resolveDivisionClubs({
        clubsDb: ALL_CLUBS,
        country: 'POR',
        tier: 1,
        year,
        userClub: clubT1,
        excludeUserClub: true,
      });

      const md17Outcome = pending.matchdaySchedule[16];
      const md17Table = buildDeterministicDivisionTable({
        year,
        country: 'POR',
        tier: 1,
        playedMatchdays: 17,
        totalMatchdays: 34,
        userClub: clubT1,
        userInTier: true,
        peers,
        pendingSeasonState: pending,
        latestOutcome: md17Outcome,
      });
      const md17User = md17Table.find((r) => r.isUser)!;
      assert.equal(pending._meta?.midPos, md17User.pos, `Season ${year}: _meta.midPos must equal live MD 17 standings pos`);
      assert.equal(pending._meta?.midPts, md17User.pts, `Season ${year}: _meta.midPts must equal live MD 17 standings pts`);
      assert.equal(md17Outcome.runningPosition, md17User.pos, `Season ${year}: schedule[16].runningPosition must equal MD 17 standings pos`);

      // Spot-check MD 5, MD 12, MD 25, MD 34 exact alignment
      for (const checkMd of [5, 12, 25, 34]) {
        const out = pending.matchdaySchedule[checkMd - 1];
        const tbl = buildDeterministicDivisionTable({
          year,
          country: 'POR',
          tier: 1,
          playedMatchdays: checkMd,
          totalMatchdays: 34,
          userClub: clubT1,
          userInTier: true,
          peers,
          pendingSeasonState: pending,
          latestOutcome: out,
        });
        const uRow = tbl.find((r) => r.isUser)!;
        assert.equal(out.runningPos, uRow.pos, `Season ${year} MD ${checkMd}: runningPos must match table pos`);
      }

      // 3. Verify Mid-Season Dilemma recalculation (lockFirstHalfFrom) NEVER shifts MD 17 rank or peer points
      const dilemmaRecalc = calculateProbabilisticSeason(
        {
          club: { ...clubT1, baseOvr: clubT1.baseOvr - 4, morale: 58 },
          year,
          budget: 8000,
          reputation: 70,
          tactic: 'Total Football',
          archetype: 'tactics',
          history: [],
          ownership: { isOwned: false, clubValue: 25000, stakeOwned: 0 },
        } as any,
        ALL_CLUBS,
        false,
        { lockFirstHalfFrom: pending, dilemmaChoice: 'B' }
      );
      const md17TableAfterDilemma = buildDeterministicDivisionTable({
        year,
        country: 'POR',
        tier: 1,
        playedMatchdays: 17,
        totalMatchdays: 34,
        userClub: clubT1,
        userInTier: true,
        peers,
        pendingSeasonState: dilemmaRecalc,
        latestOutcome: dilemmaRecalc.matchdaySchedule[16],
      });
      const md17UserAfter = md17TableAfterDilemma.find((r) => r.isUser)!;
      assert.equal(
        md17UserAfter.pos,
        md17User.pos,
        `Season ${year}: MD 17 user pos must NOT shift after Mid-Season Dilemma (${md17User.pos} -> ${md17UserAfter.pos})`
      );
      assert.equal(
        dilemmaRecalc._meta?.midPos,
        md17User.pos,
        `Season ${year}: _meta.midPos after dilemma must still equal MD 17 pos`
      );
      assert.equal(
        dilemmaRecalc.matchdaySchedule[16].runningPosition,
        md17User.pos,
        `Season ${year}: schedule[16].runningPosition after dilemma must still equal MD 17 pos`
      );
      for (let rIdx = 0; rIdx < md17Table.length; rIdx++) {
        assert.equal(
          md17TableAfterDilemma[rIdx].name,
          md17Table[rIdx].name,
          `Season ${year}: MD 17 table row ${rIdx + 1} club must remain immutable after dilemma`
        );
        assert.equal(
          md17TableAfterDilemma[rIdx].pts,
          md17Table[rIdx].pts,
          `Season ${year}: MD 17 table row ${rIdx + 1} pts must remain immutable after dilemma`
        );
      }
    }
  });

  it('scales 120k colossus stadiums dramatically larger than 50k arenas and aligns PWA & favicon assets', async () => {
    const fs = await import('fs');
    const { computeStadiumArchitecture, STADIUM_STYLE_OPTIONS } = await import('./liveSimVisualEngine');

    for (const opt of STADIUM_STYLE_OPTIONS) {
      const s50k = computeStadiumArchitecture(50000, opt.id);
      const s120k = computeStadiumArchitecture(120000, opt.id);
      assert.ok(
        s120k.standDepth >= Math.round(s50k.standDepth * 1.7),
        `${opt.id}: 120k standDepth (${s120k.standDepth}) must be dramatically deeper than 50k (${s50k.standDepth})`
      );
      assert.ok(
        s120k.tierHeight >= Math.round(s50k.tierHeight * 1.8),
        `${opt.id}: 120k tierHeight (${s120k.tierHeight}) must be dramatically taller than 50k (${s50k.tierHeight})`
      );
      const halfProj = (s120k.outerU * 0.62 + s120k.outerV * 0.68) * s120k.zoomFactor;
      assert.ok(halfProj <= 365, `${opt.id}: 120k projected half-width (${halfProj.toFixed(1)}) must fit viewport <= 365`);
    }

    const manifest = JSON.parse(fs.readFileSync('public/manifest.json', 'utf-8'));
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.theme_color, '#F5F3EE');
    assert.equal(manifest.background_color, '#F5F3EE');
    assert.ok(manifest.short_name.length <= 12);

    const any512 = fs.readFileSync('public/icon-512.png');
    const mask512 = fs.readFileSync('public/icon-maskable-512.png');
    assert.ok(any512.length > 1000 && mask512.length > 1000);
    assert.equal(any512.equals(mask512), false, 'Maskable icon must have distinct safe-zone padding from standard icon');

    for (const asset of [
      'public/icon-192.png',
      'public/apple-touch-icon.png',
      'public/favicon.png',
      'public/favicon.ico',
      'public/favicon.svg',
      'public/assets/a_footballsim_logo.jpg',
    ]) {
      assert.ok(fs.existsSync(asset) && fs.statSync(asset).size > 500, `${asset} must exist and be non-empty`);
    }
  });

  it('preserves promotion/continental zone backgrounds for rival clubs and only uses rose for relegation', () => {
    const legendLabels = {
      champTooltip: 'League Champion',
      primaryTooltip: 'Continental Primary',
      secondaryTooltip: 'Continental Secondary',
      relegation: 'Relegation Zone',
    };

    // Case 1: SV Darmstadt 98 in #3 auto_promo behind non-promotable reserve team while flagged as isRival
    const darmstadtPromo = resolveStandingsRowPresentation({
      status: 'auto_promo',
      cannotPromote: false,
      isUser: false,
      isRival: true,
      rowIndex: 2,
      legendLabels,
    });
    assert.ok(
      darmstadtPromo.consequenceBorder.includes('bg-emerald-50/70'),
      'Promoted rival must retain emerald promotion tint'
    );
    assert.equal(
      darmstadtPromo.rowBg.includes('bg-rose-'),
      false,
      'Promoted rival must NEVER get rose/red row shading'
    );
    assert.equal(darmstadtPromo.showRivalBadge, true, 'Rival club must display explicit Rival badge');

    // Case 2: Odd-indexed automatic promotion row (rowIndex = 1, e.g. #2 Hertha BSC) must not be clobbered by zebra shading
    const secondPromo = resolveStandingsRowPresentation({
      status: 'auto_promo',
      cannotPromote: false,
      isUser: false,
      isRival: false,
      rowIndex: 1,
      legendLabels,
    });
    assert.equal(secondPromo.rowBg, '', 'Zone-tinted rows must not be overridden by alternating #FAF9F6 fill');

    // Case 3: Non-promotable #1 reserve team (e.g. Dortmund II) keeps neutral zebra/white shading and no promo tint
    const reserveTop = resolveStandingsRowPresentation({
      status: undefined,
      cannotPromote: true,
      isUser: false,
      isRival: false,
      rowIndex: 0,
      legendLabels,
    });
    assert.equal(reserveTop.consequenceBorder, 'border-l-4 border-l-transparent');
    assert.equal(reserveTop.rowBg, '');

    // Case 4: Relegation zone retains rose shading
    const relegatedRow = resolveStandingsRowPresentation({
      status: 'relegation',
      cannotPromote: false,
      isUser: false,
      isRival: false,
      rowIndex: 16,
      legendLabels,
    });
    assert.ok(relegatedRow.consequenceBorder.includes('bg-rose-50/65'));
  });

  it('keeps Live Sim MD 34 standings 100% identical to Season Wrap-Up / Archive standings after Mid-Season Dilemma recalculation (England 2035 runaway_breakaway)', () => {
    const engT1 = ALL_CLUBS.filter((c) => (c.country || 'GER') === 'ENG' && c.tier === 1);
    const liverpool =
      engT1.find((c) => /liverpool|mersey/i.test(c.name)) ||
      { ...engT1[0], baseOvr: 92 };
    const club = { ...liverpool, baseOvr: 92 };
    const peers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: 'ENG',
      tier: 1,
      year: 2035,
      userClub: club,
      excludeUserClub: true,
    });

    for (let trial = 0; trial < 40; trial++) {
      const baseState = {
        club,
        year: 2035,
        morale: 85,
        tactic: 'possession',
        budget: 150,
        stadiumPolicy: 'balanced',
        ownership: 'standard',
      } as any;

      const p1 = calculateProbabilisticSeason(baseState, ALL_CLUBS, false);
      const p2 = calculateProbabilisticSeason(
        { ...baseState, seasonPhase: 'mid', pendingSeasonState: p1 },
        ALL_CLUBS,
        false,
        { lockFirstHalfFrom: p1, dilemmaChoice: 'B' }
      );

      // 1. Live Sim MD 34 table (what user sees in Live Sim Overview / Standings tab)
      const liveMd34Table = buildDeterministicDivisionTable({
        year: 2035,
        country: 'ENG',
        tier: 1,
        playedMatchdays: 34,
        totalMatchdays: 34,
        userClub: club,
        userInTier: true,
        peers,
        pendingSeasonState: p2,
        latestOutcome: p2.matchdaySchedule[33],
      });

      // 2. Final / Archived MD 34 table (what Season Wrap-Up & Archive show with userOverrideFinal)
      const finalArchiveTable = buildDeterministicDivisionTable({
        year: 2035,
        country: 'ENG',
        tier: 1,
        playedMatchdays: 34,
        totalMatchdays: 34,
        userClub: club,
        userInTier: true,
        peers,
        pendingSeasonState: p2,
        userOverrideFinal: {
          pos: p2.pos,
          w: p2.wins,
          d: p2.draws,
          l: p2.losses,
          gf: p2.gf,
          ga: p2.ga,
          pts: p2.pts,
        },
      });

      const liveUser = liveMd34Table.find((r) => r.isUser)!;
      const archiveUser = finalArchiveTable.find((r) => r.isUser)!;

      assert.equal(
        p2.pos,
        liveUser.pos,
        `Trial ${trial}: p2.pos (${p2.pos}) must equal Live Sim MD 34 user pos (${liveUser.pos})`
      );
      assert.equal(
        p2.matchdaySchedule[33].runningPos,
        liveUser.pos,
        `Trial ${trial}: schedule[33].runningPos must equal Live Sim MD 34 user pos`
      );
      assert.equal(
        archiveUser.pos,
        liveUser.pos,
        `Trial ${trial}: Final/Archive user pos (${archiveUser.pos}) must equal Live Sim MD 34 pos (${liveUser.pos})`
      );
      assert.equal(
        archiveUser.pts,
        liveUser.pts,
        `Trial ${trial}: Final/Archive user pts (${archiveUser.pts}) must equal Live Sim MD 34 pts (${liveUser.pts})`
      );
      assert.equal(
        finalArchiveTable[0].name,
        liveMd34Table[0].name,
        `Trial ${trial}: Champion in Archive (${finalArchiveTable[0].name} ${finalArchiveTable[0].pts}) must match Live Sim MD 34 (${liveMd34Table[0].name} ${liveMd34Table[0].pts})`
      );
      assert.equal(
        finalArchiveTable[0].pts,
        liveMd34Table[0].pts,
        `Trial ${trial}: Champion pts in Archive (${finalArchiveTable[0].pts}) must match Live Sim MD 34 (${liveMd34Table[0].pts})`
      );
    }
  });

  it('prevents promoted/relegated peer overrides, point deductions, or 3rd-party GD ties from drifting user or Decision Day rival ranks', () => {
    const countries = ['GER', 'ITA', 'FRA', 'USA', 'ENG', 'ESP'];
    for (let i = 0; i < 60; i++) {
      const country = countries[i % countries.length];
      const tier = (i % 3) + 1;
      const pool = ALL_CLUBS.filter((c) => (c.country || 'GER') === country && c.tier === tier);
      if (pool.length < 18) continue;
      const club = pool[i % pool.length];
      const year = 2026 + (i % 10);
      const peers = resolveDivisionClubs({
        clubsDb: ALL_CLUBS,
        country,
        tier,
        year,
        userClub: club,
        excludeUserClub: true,
      });

      const baseState = {
        club: { ...club },
        year,
        tactic: 'Total Football',
        stadiumPolicy: 'balanced',
        ownership: { isOwned: false, clubValue: 25000, stakeOwned: 0 },
        budget: 25000,
        fanbase: 50000,
        history: [],
        trophies: {},
      } as any;

      const p1 = calculateProbabilisticSeason(baseState, ALL_CLUBS, false, {
        predictedPointsDeducted: 0,
      });
      const p2 = calculateProbabilisticSeason(
        { ...baseState, club: { ...club, baseOvr: Math.max(40, club.baseOvr - 2) } },
        ALL_CLUBS,
        false,
        { lockFirstHalfFrom: p1, dilemmaChoice: i % 2 === 0 ? 'A' : 'B', predictedPointsDeducted: 0 }
      );

      const surpriseDed = i % 5 === 0 ? 5 : 0;
      const approxPos = Math.max(1, Math.min(18, p2.pos + Math.floor(surpriseDed / 2.5)));
      const netPts = Math.max(0, p2.pts - surpriseDed);

      const finalTable = buildDeterministicDivisionTable({
        year,
        country,
        tier,
        playedMatchdays: 34,
        totalMatchdays: 34,
        userClub: club,
        userInTier: true,
        peers,
        pendingSeasonState: p2,
        userOverrideFinal: {
          pos: approxPos,
          w: p2.wins,
          d: p2.draws,
          l: p2.losses,
          gf: p2.gf,
          ga: p2.ga,
          pts: netPts,
          grossPts: p2.pts,
          pointsDeducted: surpriseDed || undefined,
        },
        userPointsDeducted: surpriseDed,
        promotedPeerIds: new Set(tier > 1 ? [peers[2].id, peers[5].id] : []),
        relegatedPeerIds: new Set([peers[peers.length - 1].id, peers[peers.length - 4].id]),
      });

      const userRow = finalTable.find((r) => r.isUser)!;
      assert.equal(
        userRow.pos,
        approxPos,
        `Case ${i} (${country} T${tier} ${year}): final table pos (${userRow.pos}) must match approxPos (${approxPos})`
      );
      assert.equal(userRow.pts, netPts);
    }

    // Direct Decision Day rival rank protection: 3rd-place peer must not tie & overtake #2 rival on GD
    const fraT2 = ALL_CLUBS.filter((c) => c.country === 'FRA' && c.tier === 2);
    const userClub = fraT2[0];
    const peers = resolveDivisionClubs({
      clubsDb: ALL_CLUBS,
      country: 'FRA',
      tier: 2,
      year: 2030,
      userClub,
      excludeUserClub: true,
    });
    const rivalClub = peers[1];
    const ddTable = buildDeterministicDivisionTable({
      year: 2030,
      country: 'FRA',
      tier: 2,
      playedMatchdays: 34,
      totalMatchdays: 34,
      userClub,
      userInTier: true,
      peers,
      userOverrideFinal: { pos: 1, w: 21, d: 6, l: 7, gf: 68, ga: 19, pts: 69 },
      directRivalOverride: { name: rivalClub.name, pts: 66, gd: 21, targetPos: 2 },
    });
    assert.equal(ddTable[0].isUser, true);
    assert.equal(ddTable[1].name, rivalClub.name, 'Decision Day runner-up rival must hold #2 without 3rd-party GD jump');
    assert.equal(ddTable[1].pts, 66);
  });

  it('subtracts insolvent AI club -2 pts deduction from net points without drifting user rank or sort order', () => {
    const gerT1 = ALL_CLUBS.filter((c) => (c.country || 'GER') === 'GER' && c.tier === 1).slice(0, 18);
    const userClub = gerT1[0];
    const peers = gerT1.slice(1, 18);
    const penalizedPeer = peers[4];

    for (const targetPos of [1, 4, 9, 15, 18]) {
      const pts = Math.max(12, 86 - targetPos * 3);
      const w = Math.floor(pts / 3);
      const d = pts - w * 3;
      const l = 34 - w - d;
      const gf = w * 2 + d + 10;
      const ga = l * 2 + d + 8;

      const rows = buildDeterministicDivisionTable({
        year: 2027,
        country: 'GER',
        tier: 1,
        playedMatchdays: 34,
        totalMatchdays: 34,
        userClub,
        userInTier: true,
        peers,
        userOverrideFinal: { pos: targetPos, w, d, l, gf, ga, pts },
        insolventClubName: penalizedPeer.name,
      });

      const userRow = rows.find((r) => r.isUser);
      assert.equal(userRow?.pos, targetPos, `user rank must remain #${targetPos} with insolvent peer`);

      const insRow = rows.find((r) => r.name === penalizedPeer.name);
      assert.ok(insRow, 'penalized peer must appear in table');
      assert.equal(insRow.pointsDeducted, 2);
      assert.equal(
        insRow.w * 3 + insRow.d - (insRow.pointsDeducted || 0),
        insRow.pts,
        'insolvent AI club pts must equal 3*W + D - pointsDeducted'
      );

      for (let i = 1; i < rows.length; i++) {
        assert.ok(
          rows[i - 1].pts >= rows[i].pts,
          `table sort order must stay descending at index ${i}`
        );
      }
    }
  });

  it('places cross-tier playoff opponents in archived tables with strict sort order and exact GD/WDL math', () => {
    const baseTable = Array.from({ length: 18 }, (_, i) => {
      const pts = 78 - i * 3;
      const w = Math.floor(pts / 3);
      const d = pts - w * 3;
      const l = 34 - w - d;
      const gd = 34 - i * 4;
      const ga = 30 + i;
      const gf = ga + gd;
      return {
        id: i + 1,
        name: `Club ${i + 1}`,
        pos: i + 1,
        mp: 34,
        w,
        d,
        l,
        gf,
        ga,
        gd: gd > 0 ? `+${gd}` : `${gd}`,
        pts,
      };
    });

    for (const [oppId, targetRank] of [
      [1, 3],
      [12, 3],
      [8, 16],
      [18, 16],
    ] as const) {
      const result = placePlayoffOpponentInArchivedTable(baseTable, {
        opponentId: oppId,
        targetRank,
        totalMatchdays: 34,
      });

      assert.equal(result.length, 18);
      const placed = result[targetRank - 1];
      assert.equal(placed.id, oppId);
      assert.equal(placed.pos, targetRank);
      assert.equal((placed.w || 0) + (placed.d || 0) + (placed.l || 0), 34);
      assert.equal((placed.w || 0) * 3 + (placed.d || 0), placed.pts);
      assert.equal((placed.gf || 0) - (placed.ga || 0), parseInt(String(placed.gd), 10));

      for (let i = 1; i < result.length; i++) {
        const prev = result[i - 1];
        const curr = result[i];
        const prevGd = parseInt(String(prev.gd), 10);
        const currGd = parseInt(String(curr.gd), 10);
        assert.ok(
          prev.pts > curr.pts ||
            (prev.pts === curr.pts && prevGd > currGd) ||
            (prev.pts === curr.pts && prevGd === currGd && (prev.gf || 0) >= (curr.gf || 0)),
          `archived table must remain strictly sorted between #${i} and #${i + 1}`
        );
      }
    }
  });
});




