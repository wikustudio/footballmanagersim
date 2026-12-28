import { Club, GameState, TableRow, UniverseMovement } from '../types';
import { isReserveClub, normalizeCountryCode } from '../data/gameConstants';

export type LeagueWireTone = 'amber' | 'emerald' | 'rose' | 'sky' | 'neutral';
export type LeagueWireKind = 'story' | 'movement' | 'surge' | 'exec';

export interface LeagueWireItem {
  id: string;
  tag: string;
  headline: string;
  tone: LeagueWireTone;
  clubName?: string;
  kind?: LeagueWireKind;
}

const MAX_WIRE_ITEMS = 3;

const hashStr = (seed: string): number => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const isSameClub = (
  aName?: string,
  bName?: string,
  aId?: number | string,
  bId?: number | string,
): boolean => {
  if (aId !== undefined && bId !== undefined && String(aId) === String(bId)) return true;
  if (!aName || !bName) return false;
  return aName.trim().toLowerCase() === bName.trim().toLowerCase();
};

const formatSeatStep = (stadium: number, tier: number): number => {
  if (tier >= 5 || stadium < 4000) return 500;
  if (tier >= 3 || stadium < 12000) return 1500;
  if (tier === 2 || stadium < 28000) return 3000;
  return 5000;
};

const ordinal = (n: number): string => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
};

const mapMovementToWireItem = (m: UniverseMovement): LeagueWireItem | null => {
  const club = m.clubName;
  if (!club) return null;
  switch (m.type) {
    case 'insolvency_drop':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Collapse',
        headline: `${club} hit financial turmoil and dropped from ${m.fromLeagueName} to ${m.toLeagueName}.`,
        tone: 'rose',
        clubName: club,
        kind: 'movement',
      };
    case 'title_won':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Champion',
        headline: `${club} enter the season as defending ${m.toLeagueName} champions.`,
        tone: 'amber',
        clubName: club,
        kind: 'movement',
      };
    case 'cup_champion':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Cup Holder',
        headline: `${club} are defending domestic cup holders after last season's triumph.`,
        tone: 'amber',
        clubName: club,
        kind: 'movement',
      };
    case 'cinderella_surge':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Surge',
        headline: `${club} completed a fairytale rise into ${m.toLeagueName}.`,
        tone: 'emerald',
        clubName: club,
        kind: 'movement',
      };
    case 'promotion':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Promoted',
        headline: `${club} earned promotion into ${m.toLeagueName}.`,
        tone: 'emerald',
        clubName: club,
        kind: 'movement',
      };
    case 'coach_carousel':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Boardroom',
        headline: `${club} made a high-profile managerial change over the break.`,
        tone: 'sky',
        clubName: club,
        kind: 'movement',
      };
    case 'transfer_saga':
      return {
        id: `wire_mv_${m.id}`,
        tag: 'Market',
        headline: `${club} headlined the window with a bold recruitment drive.`,
        tone: 'sky',
        clubName: club,
        kind: 'movement',
      };
    default:
      return null;
  }
};

/**
 * Derives multi-season AI narrative arcs strictly from real simulated history
 * (`universeMovements`, `seasonStandingsArchive`, and `currentRival`).
 */
const buildMultiSeasonStorylines = (params: {
  state: Pick<
    GameState,
    'year' | 'club' | 'universeMovements' | 'seasonStandingsArchive' | 'currentRival'
  >;
  userCountry: string;
  userTier: number;
  peers: Club[];
}): LeagueWireItem[] => {
  const { state, userCountry, userTier, peers } = params;
  const stories: LeagueWireItem[] = [];
  const prevYear = state.year - 1;
  const movements = Array.isArray(state.universeMovements) ? state.universeMovements : [];
  const archive = state.seasonStandingsArchive || {};

  const isEligibleAiClub = (name?: string, id?: number | string): boolean => {
    if (!name) return false;
    if (isSameClub(name, state.club.name, id, state.club.id)) return false;
    if (isReserveClub(name)) return false;
    return true;
  };

  // A. Dynasty / consecutive title-holder streak from archive or multi-year movements
  const championByYear = new Map<number, { clubName: string; leagueName?: string; clubId?: number | string }>();
  for (const mv of movements) {
    if (
      mv.type === 'title_won' &&
      normalizeCountryCode(mv.country || userCountry) === userCountry &&
      mv.toTier === userTier &&
      mv.year < state.year
    ) {
      championByYear.set(mv.year, {
        clubName: mv.clubName,
        leagueName: mv.toLeagueName,
        clubId: mv.clubId,
      });
    }
  }
  for (const [yrKey, tiers] of Object.entries(archive)) {
    const yr = Number(yrKey);
    if (!Number.isFinite(yr) || yr >= state.year || championByYear.has(yr)) continue;
    const rows: TableRow[] | undefined = tiers?.[userTier];
    const champ = Array.isArray(rows) ? rows.find((r) => r.pos === 1) : undefined;
    if (champ && !champ.isUser && !champ.isReserve) {
      championByYear.set(yr, { clubName: champ.name, clubId: champ.id });
    }
  }

  const prevChamp = championByYear.get(prevYear);
  if (prevChamp && isEligibleAiClub(prevChamp.clubName, prevChamp.clubId)) {
    let streak = 1;
    for (let y = prevYear - 1; y >= prevYear - 8; y--) {
      const earlier = championByYear.get(y);
      if (earlier && isSameClub(earlier.clubName, prevChamp.clubName, earlier.clubId, prevChamp.clubId)) {
        streak++;
      } else {
        break;
      }
    }
    if (streak >= 2) {
      const nextOrdinal = streak + 1;
      stories.push({
        id: `wire_story_dynasty_${prevChamp.clubName.toLowerCase()}_${state.year}`,
        tag: 'Dynasty',
        headline: `${prevChamp.clubName} hold ${streak} straight titles and chase a ${nextOrdinal}-peat this year.`,
        tone: 'amber',
        clubName: prevChamp.clubName,
        kind: 'story',
      });
    }
  }

  // B. Reigning domestic double or cup force (2+ cups in 4 seasons)
  const cupWinsByClub = new Map<string, { name: string; count: number; wonLastYear: boolean }>();
  for (const mv of movements) {
    if (
      mv.type === 'cup_champion' &&
      normalizeCountryCode(mv.country || userCountry) === userCountry &&
      mv.year >= state.year - 4 &&
      mv.year < state.year &&
      isEligibleAiClub(mv.clubName, mv.clubId)
    ) {
      const key = mv.clubName.trim().toLowerCase();
      const entry = cupWinsByClub.get(key) || { name: mv.clubName, count: 0, wonLastYear: false };
      entry.count++;
      if (mv.year === prevYear) entry.wonLastYear = true;
      cupWinsByClub.set(key, entry);
    }
  }
  if (prevChamp && isEligibleAiClub(prevChamp.clubName, prevChamp.clubId)) {
    const doubleCheck = cupWinsByClub.get(prevChamp.clubName.trim().toLowerCase());
    if (doubleCheck?.wonLastYear) {
      stories.push({
        id: `wire_story_double_${prevChamp.clubName.toLowerCase()}_${state.year}`,
        tag: 'Double',
        headline: `${prevChamp.clubName} open the campaign as defending league and cup double holders.`,
        tone: 'amber',
        clubName: prevChamp.clubName,
        kind: 'story',
      });
    }
  }
  for (const entry of cupWinsByClub.values()) {
    if (entry.count >= 2) {
      stories.push({
        id: `wire_story_cupforce_${entry.name.toLowerCase()}_${state.year}`,
        tag: 'Cup Force',
        headline: `${entry.name} won ${entry.count} domestic cups in the last four seasons.`,
        tone: 'amber',
        clubName: entry.name,
        kind: 'story',
      });
      break;
    }
  }

  // C. Serial climber (2+ promotions/surges in the last 4 seasons)
  const risesByClub = new Map<string, { name: string; count: number; latestLeague?: string; latestTier?: number }>();
  for (const mv of movements) {
    if (
      (mv.type === 'promotion' || mv.type === 'cinderella_surge') &&
      normalizeCountryCode(mv.country || userCountry) === userCountry &&
      mv.year >= state.year - 4 &&
      mv.year < state.year &&
      isEligibleAiClub(mv.clubName, mv.clubId)
    ) {
      const key = mv.clubName.trim().toLowerCase();
      const entry = risesByClub.get(key) || { name: mv.clubName, count: 0 };
      entry.count++;
      if (!entry.latestTier || mv.toTier < entry.latestTier) {
        entry.latestTier = mv.toTier;
        entry.latestLeague = mv.toLeagueName;
      }
      risesByClub.set(key, entry);
    }
  }
  for (const entry of risesByClub.values()) {
    if (entry.count >= 2 && entry.latestTier === userTier) {
      stories.push({
        id: `wire_story_climber_${entry.name.toLowerCase()}_${state.year}`,
        tag: 'Momentum',
        headline: `${entry.name} earned ${entry.count} promotions in 4 seasons to reach ${entry.latestLeague || `Tier ${userTier}`}.`,
        tone: 'emerald',
        clubName: entry.name,
        kind: 'story',
      });
      break;
    }
  }

  // D. Fallen giant rebuilding in a lower tier (former insolvency drop or Tier-1 title winner now in user's tier > 1)
  if (userTier >= 2) {
    const peerNames = new Set(peers.map((p) => p.name.trim().toLowerCase()));
    const fallenMove = movements.find(
      (mv) =>
        normalizeCountryCode(mv.country || userCountry) === userCountry &&
        mv.year < state.year &&
        ((mv.type === 'insolvency_drop' && mv.fromTier === 1) ||
          (mv.type === 'title_won' && mv.toTier === 1)) &&
        peerNames.has(mv.clubName.trim().toLowerCase()) &&
        isEligibleAiClub(mv.clubName, mv.clubId),
    );
    if (fallenMove) {
      const reason =
        fallenMove.type === 'insolvency_drop'
          ? 'after financial collapse from the top flight'
          : 'years after winning the top-flight title';
      stories.push({
        id: `wire_story_fallen_${fallenMove.clubName.toLowerCase()}_${state.year}`,
        tag: 'Rebuild',
        headline: `${fallenMove.clubName} are rebuilding in Tier ${userTier} ${reason}.`,
        tone: 'rose',
        clubName: fallenMove.clubName,
        kind: 'story',
      });
    }
  }

  // E. Arch-rival watch from last season's archived table
  if (state.currentRival?.name && isEligibleAiClub(state.currentRival.name, state.currentRival.id)) {
    const prevRows = archive[prevYear]?.[userTier];
    const rivalRow = Array.isArray(prevRows)
      ? prevRows.find((r) => isSameClub(r.name, state.currentRival?.name, r.id, state.currentRival?.id))
      : undefined;
    if (rivalRow && rivalRow.pos >= 1 && rivalRow.pos <= 4) {
      stories.push({
        id: `wire_story_derby_${rivalRow.name.toLowerCase()}_${state.year}`,
        tag: 'Derby',
        headline: `Rivals ${rivalRow.name} finished ${ordinal(rivalRow.pos)} (${rivalRow.pts} pts) last season.`,
        tone: 'rose',
        clubName: rivalRow.name,
        kind: 'story',
      });
    }
  }

  return stories;
};

/**
 * Builds up to 3 crisp, deterministic macro-world headlines for the Overview League Wire.
 * Combines real multi-season AI narrative arcs (dynasties, doubles, serial climbers, fallen giants,
 * derby rivals), prior-season universeMovements, active rivalSurge, and tier-authentic rival
 * executive pulses (zero save state mutation).
 */
export function buildLeagueWorldPulse(params: {
  state: Pick<
    GameState,
    'year' | 'club' | 'universeMovements' | 'rivalSurge' | 'seasonStandingsArchive' | 'currentRival'
  >;
  clubsDb: Club[];
}): LeagueWireItem[] {
  const { state, clubsDb } = params;
  const userCountry = normalizeCountryCode(state.club.country || 'GER');
  const userTier = state.club.tier || 1;
  const prevYear = state.year - 1;
  const items: LeagueWireItem[] = [];
  const usedClubs = new Set<string>();

  const pushUnique = (item: LeagueWireItem | null) => {
    if (!item || items.length >= MAX_WIRE_ITEMS) return;
    const key = (item.clubName || item.id).trim().toLowerCase();
    if (usedClubs.has(key)) return;
    usedClubs.add(key);
    items.push(item);
  };

  const peers = clubsDb
    .filter(
      (c) =>
        normalizeCountryCode(c.country || 'GER') === userCountry &&
        c.tier === userTier &&
        !isSameClub(c.name, state.club.name, c.id, state.club.id) &&
        !isReserveClub(c.name),
    )
    .sort((a, b) => (a.id || 0) - (b.id || 0));

  // 1. Active Rival Surge context (if matching country & tier)
  if (
    state.rivalSurge &&
    normalizeCountryCode(state.rivalSurge.country || userCountry) === userCountry &&
    state.rivalSurge.tier === userTier &&
    !isSameClub(state.rivalSurge.clubName, state.club.name, state.rivalSurge.clubId, state.club.id)
  ) {
    pushUnique({
      id: `wire_surge_${state.rivalSurge.clubId}_${state.year}`,
      tag: 'Rival Surge',
      headline: `${state.rivalSurge.clubName} (${state.rivalSurge.label}) hold +${state.rivalSurge.ovrBoost} OVR for ${state.rivalSurge.yearsRemaining} more ${state.rivalSurge.yearsRemaining === 1 ? 'season' : 'seasons'}.`,
      tone: 'rose',
      clubName: state.rivalSurge.clubName,
      kind: 'surge',
    });
  }

  // 2. Real prior-season simulation movements in the same country (excluding player's own club)
  const movements = Array.isArray(state.universeMovements) ? state.universeMovements : [];
  const priorityOrder: Record<string, number> = {
    insolvency_drop: 0,
    title_won: 1,
    cup_champion: 2,
    cinderella_surge: 3,
    coach_carousel: 4,
    transfer_saga: 5,
    promotion: 6,
  };
  const relevantMovements = movements
    .filter(
      (m) =>
        m.year === prevYear &&
        normalizeCountryCode(m.country || userCountry) === userCountry &&
        !isSameClub(m.clubName, state.club.name, m.clubId, state.club.id) &&
        !isReserveClub(m.clubName) &&
        (m.toTier === userTier ||
          m.fromTier === userTier ||
          m.type === 'insolvency_drop' ||
          m.type === 'cup_champion'),
    )
    .sort((a, b) => (priorityOrder[a.type] ?? 9) - (priorityOrder[b.type] ?? 9));

  // If we have a multi-season storyline involving the champion/cup holder, prefer the richer arc first!
  const multiSeasonStories = buildMultiSeasonStorylines({
    state,
    userCountry,
    userTier,
    peers,
  });

  // High-urgency prior-season insolvency collapse always leads immediately after surge
  for (const mv of relevantMovements) {
    if (items.length >= 2) break;
    if (mv.type === 'insolvency_drop') {
      pushUnique(mapMovementToWireItem(mv));
    }
  }

  // Next, surface up to 1–2 multi-season arcs (dynasty, double, serial climber, fallen giant, derby watch)
  for (const story of multiSeasonStories) {
    if (items.length >= 2) break;
    pushUnique(story);
  }

  // Then fill up to slot 2 with remaining real prior-season movements
  for (const mv of relevantMovements) {
    if (items.length >= 2) break;
    pushUnique(mapMovementToWireItem(mv));
  }

  // 3. Deterministic rival executive updates (same country & tier) so every season feels alive
  let slot = 0;
  while (items.length < MAX_WIRE_ITEMS && peers.length > 0 && slot < peers.length) {
    const seed = hashStr(`${userCountry}:${userTier}:${state.year}:slot${slot}`);
    const target = peers[seed % peers.length];
    const targetKey = target.name.trim().toLowerCase();
    slot++;
    if (usedClubs.has(targetKey)) continue;

    const templateIdx = hashStr(`${target.id}:${state.year}:${target.name}`) % 6;
    const seatStep = formatSeatStep(target.stadium || 8000, userTier);

    let item: LeagueWireItem;
    switch (templateIdx) {
      case 0:
        item = {
          id: `wire_ai_stad_${target.id}_${state.year}`,
          tag: 'Stadium',
          headline: `${target.name} greenlit a +${seatStep.toLocaleString()}-seat ground expansion plan.`,
          tone: 'sky',
          clubName: target.name,
          kind: 'exec',
        };
        break;
      case 1:
        item = {
          id: `wire_ai_dir_${target.id}_${state.year}`,
          tag: 'Boardroom',
          headline: `${target.name} appointed a new sporting director after board review.`,
          tone: 'neutral',
          clubName: target.name,
          kind: 'exec',
        };
        break;
      case 2:
        item = {
          id: `wire_ai_acad_${target.id}_${state.year}`,
          tag: 'Academy',
          headline: `${target.name} widened their regional youth scouting network.`,
          tone: 'emerald',
          clubName: target.name,
          kind: 'exec',
        };
        break;
      case 3:
        item = {
          id: `wire_ai_comm_${target.id}_${state.year}`,
          tag: 'Commercial',
          headline: `${target.name} signed a fresh multi-year front-of-shirt partnership.`,
          tone: 'sky',
          clubName: target.name,
          kind: 'exec',
        };
        break;
      case 4:
        item = {
          id: `wire_ai_coach_${target.id}_${state.year}`,
          tag: 'Dugout',
          headline: `${target.name} parted ways with their head coach after boardroom talks.`,
          tone: 'rose',
          clubName: target.name,
          kind: 'exec',
        };
        break;
      default:
        item = {
          id: `wire_ai_own_${target.id}_${state.year}`,
          tag: 'Investment',
          headline: `${target.name} secured minority backing to raise operating capacity.`,
          tone: 'amber',
          clubName: target.name,
          kind: 'exec',
        };
        break;
    }
    pushUnique(item);
  }

  return items.slice(0, MAX_WIRE_ITEMS);
}
