import {
  Club,
  GameState,
  MatchPhase,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumPolicy,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
  WorldCupShootoutKick,
} from '../types';
import { MatchTimeOfDay } from './liveSimVisualEngine';
import { formatStadiumStyleLabel, resolveWorldCupVenueHardware } from './worldCupStadiums';

export interface ClubLiveEvent {
  minute: number;
  text: string;
  isGoal?: boolean;
  forUser?: boolean;
  isRivalUpdate?: boolean;
}

export interface ClubMatchVenueConfig {
  name: string;
  subtitle: string;
  capacity: number;
  attendance: number;
  stadiumStyle: StadiumArchitectureStyle;
  pitchDesignId: PitchDesignId;
  roofType: StadiumRoofType;
  floodlightType: StadiumFloodlightType;
  scoreboardType: StadiumScoreboardType;
  timeOfDay: MatchTimeOfDay;
  atmosphereTag: string;
  stadiumBlueprintId?: string;
  stadiumSeatPattern?: StadiumSeatPattern;
  ultrasStandingSection?: boolean;
  stadiumPolicy: StadiumPolicy;
  vipHospitalityActive: boolean;
  useClubIdentity: boolean;
}

const PREFIX_TOKENS = new Set([
  'fc',
  'sc',
  'sv',
  'cf',
  'cd',
  'ac',
  'as',
  'us',
  'rc',
  'rb',
  'vfb',
  'vfl',
  'tsg',
  'fsv',
  'sg',
  'tsv',
  'ssv',
  'bsc',
  'afc',
  'fk',
  'nk',
  'sk',
  'bk',
  'if',
  'ik',
  'ca',
  'cd',
  'sd',
  'csd',
  'club',
  'real',
  'sporting',
  'atletico',
  'atlético',
  'deportivo',
  '1.',
  '1',
]);

/**
 * Generates a crisp 3-letter broadcast ticker abbreviation for any club name.
 */
export function abbreviateClubCode(name: string): string {
  const cleaned = (name || 'CLB')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim();

  const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
  const meaningful = tokens.filter((t) => !PREFIX_TOKENS.has(t.toLowerCase()));
  const primary = meaningful.length > 0 ? meaningful : tokens;

  if (primary.length === 0) return 'CLB';
  if (primary[0].length >= 3) {
    return primary[0].slice(0, 3).toUpperCase();
  }
  const joined = primary.join('');
  return (joined.slice(0, 3) || 'CLB').toUpperCase().padEnd(3, 'X');
}

function inferStyleFromVenueName(name: string, capacity: number): StadiumArchitectureStyle {
  const n = (name || '').toLowerCase();
  if (
    n.includes('olympiastadion') ||
    n.includes('olimpico') ||
    n.includes('olímpico') ||
    n.includes('atatürk') ||
    n.includes('ataturk') ||
    n.includes('centenario') ||
    n.includes('azadi') ||
    n.includes('luzhniki')
  ) {
    return 'olympic_track';
  }
  if (
    n.includes('wembley') ||
    n.includes('anfield') ||
    n.includes('old trafford') ||
    n.includes('stamford bridge') ||
    n.includes('signal iduna') ||
    n.includes('tottenham') ||
    n.includes('san mam') ||
    n.includes('ibrox') ||
    n.includes('celtic') ||
    n.includes('hampden')
  ) {
    return 'english_box';
  }
  if (capacity < 9000) {
    return 'open_terrace';
  }
  if (capacity < 24000) {
    return 'english_box';
  }
  return 'continental_bowl';
}

function splitVenueNameAndCity(rawName: string): { venueName: string; city: string } {
  const trimmed = (rawName || 'Matchday Stadium').trim();
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx > 0) {
    return {
      venueName: trimmed.slice(0, commaIdx).trim(),
      city: trimmed.slice(commaIdx + 1).trim(),
    };
  }
  return { venueName: trimmed, city: '' };
}

/**
 * Deterministically picks a realistic kickoff lighting slot ('day' vs 'night')
 * for Decision Day 3D matches so final-day league deciders and two-legged
 * playoffs aren't locked to night floodlights.
 * - Final-day league deciders (MD 34): ~78% classic afternoon daylight (~65% for
 *   marquee head-to-head derbies), ~22%–35% floodlit evening.
 * - Two-legged playoff ties: ~55% afternoon daylight / ~45% floodlit evening.
 */
export function resolveDecisionDayTimeOfDay(params: {
  year?: number;
  clubId?: string | number;
  opponentName?: string;
  isPlayoffLeg?: boolean;
  isDerby?: boolean;
}): MatchTimeOfDay {
  const {
    year = 2026,
    clubId = '',
    opponentName = '',
    isPlayoffLeg = false,
    isDerby = false,
  } = params;

  const seedKey = `${year}|${clubId}|${opponentName}|${isPlayoffLeg ? 'playoff' : 'md34'}`;
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (hash >>> 0) % 100;
  const dayThreshold = isPlayoffLeg ? 55 : isDerby ? 65 : 78;
  return bucket < dayThreshold ? 'day' : 'night';
}

/**
 * Resolves the authentic 3D stadium hardware, lighting, and atmosphere for
 * Cup Run ties (quarter-final, semi-final, neutral grand final) and Decision Day
 * matches (home league decider or two-legged playoff away/home).
 */
export function resolveClubMatchVenueConfig(params: {
  club: Club;
  gameState: GameState;
  opponentName: string;
  isHomeMatch: boolean;
  isFinal?: boolean;
  competitionId?: string;
  stadiumOverride?: { name: string; capacity: number } | null;
  isDecisionDay?: boolean;
  isDerby?: boolean;
}): ClubMatchVenueConfig {
  const {
    club,
    gameState,
    opponentName,
    isHomeMatch,
    isFinal = false,
    competitionId = 'league',
    stadiumOverride,
    isDecisionDay = false,
    isDerby = false,
  } = params;

  const isContinental = ['cl', 'el', 'ecl', 'cwc'].includes(competitionId);
  const isLowerCup = competitionId === 'reg' || competitionId === 'lower';

  // Home match (Decision Day MD 34 / Leg 2 at home): use the player's own upgraded 3D stadium!
  if (isHomeMatch && !isFinal) {
    const capacity = Math.max(1500, club.stadium || 15000);
    const fillRate = isDecisionDay || isDerby ? 0.99 : 0.94;
    const attendance = Math.min(capacity, Math.round(capacity * fillRate));
    const stadiumName =
      gameState.stadiumNamingRights?.stadiumDisplayName ||
      club.stadiumName ||
      `${club.name} Stadium`;
    const stadiumStyle: StadiumArchitectureStyle =
      (gameState.stadiumStyle as StadiumArchitectureStyle) ||
      (club.stadiumStyle as StadiumArchitectureStyle) ||
      inferStyleFromVenueName(stadiumName, capacity);

    const fallbackHw = resolveWorldCupVenueHardware(stadiumName, stadiumStyle, capacity);
    const roofType: StadiumRoofType =
      gameState.stadiumRoofType || fallbackHw.roofType;
    const floodlightType: StadiumFloodlightType =
      gameState.stadiumFloodlightType || fallbackHw.floodlightType;
    const scoreboardType: StadiumScoreboardType =
      gameState.stadiumScoreboardType || fallbackHw.scoreboardType;
    const pitchDesignId: PitchDesignId =
      gameState.pitchDesign ||
      (club.tier === 1 ? 'emerald_stripe' : 'classic_cut');

    const timeOfDay: MatchTimeOfDay = isDecisionDay
      ? resolveDecisionDayTimeOfDay({
          year: gameState.year,
          clubId: club.id,
          opponentName,
          isPlayoffLeg: false,
          isDerby,
        })
      : isContinental || isDerby
      ? 'night'
      : 'night';

    return {
      name: stadiumName,
      subtitle: `${formatStadiumStyleLabel(stadiumStyle)} · ${attendance.toLocaleString()} fans`,
      capacity,
      attendance,
      stadiumStyle,
      pitchDesignId,
      roofType,
      floodlightType,
      scoreboardType,
      timeOfDay,
      atmosphereTag: isDecisionDay ? 'Home Fortress · Sold Out' : 'Home Cup Night',
      stadiumBlueprintId: gameState.stadiumBlueprintId,
      stadiumSeatPattern: gameState.stadiumSeatPattern as StadiumSeatPattern | undefined,
      ultrasStandingSection: Boolean(gameState.ultrasStandingSection),
      stadiumPolicy: (gameState.stadiumPolicy as StadiumPolicy) || (isDecisionDay ? 'ultras' : 'balanced'),
      vipHospitalityActive: Boolean(gameState.vipHospitality || club.tier === 1),
      useClubIdentity: true,
    };
  }

  // Neutral Final or Away Cup / Playoff Leg 1 Venue
  const rawName = stadiumOverride?.name || `${opponentName} Stadium`;
  const { venueName, city } = splitVenueNameAndCity(rawName);
  const capacity = Math.max(
    1200,
    stadiumOverride?.capacity || (isFinal ? 72000 : isLowerCup ? 8500 : 38000)
  );
  const fillRate = isFinal ? 0.995 : isContinental ? 0.97 : 0.93;
  const attendance = Math.min(capacity, Math.round(capacity * fillRate));
  const stadiumStyle = inferStyleFromVenueName(venueName, capacity);
  const hw = resolveWorldCupVenueHardware(venueName, stadiumStyle, capacity);
  const pitchDesignId: PitchDesignId =
    isFinal || isContinental
      ? 'continental_carpet'
      : capacity >= 25000
      ? 'emerald_stripe'
      : 'classic_cut';

  const timeOfDay: MatchTimeOfDay = isFinal
    ? 'night'
    : isLowerCup
    ? 'day'
    : isDecisionDay
    ? resolveDecisionDayTimeOfDay({
        year: gameState.year,
        clubId: club.id,
        opponentName,
        isPlayoffLeg: true,
        isDerby,
      })
    : 'night';

  const countryCode = (club.country || 'GER').toUpperCase();
  const isConmebol = ['BRA', 'ARG', 'COL', 'ECU', 'PER', 'BOL', 'PAR', 'CHI'].includes(countryCode);
  const isConcacaf = ['USA', 'CAN', 'MEX'].includes(countryCode);
  const isAfc = ['JPN', 'KOR', 'AUS', 'KSA', 'IND', 'IDN'].includes(countryCode);
  const continentalNightLabel =
    competitionId === 'cwc'
      ? 'World Club Night'
      : isConmebol
      ? 'Copa Night'
      : isConcacaf
      ? 'Continental Night'
      : isAfc
      ? 'Asian Champions Night'
      : 'European Night';

  const atmosphereTag = isFinal
    ? isContinental
      ? 'Continental Showpiece'
      : competitionId === 'supercup'
      ? 'Supercup Curtain Raiser'
      : 'Cup Final Cauldron'
    : isContinental
    ? continentalNightLabel
    : isDecisionDay
    ? 'Decision Day Playoff'
    : isDerby
    ? 'Fierce Derby'
    : 'Knockout Tie';

  return {
    name: venueName,
    subtitle: [city, atmosphereTag, formatStadiumStyleLabel(stadiumStyle)].filter(Boolean).join(' · '),
    capacity,
    attendance,
    stadiumStyle,
    pitchDesignId,
    roofType: hw.roofType,
    floodlightType: hw.floodlightType,
    scoreboardType: hw.scoreboardType,
    timeOfDay,
    atmosphereTag,
    stadiumPolicy: isFinal || isDerby ? 'ultras' : 'balanced',
    vipHospitalityActive: isFinal || isContinental || capacity >= 35000,
    useClubIdentity: false,
  };
}

const SUPERCUP_NEUTRAL_VENUES: Record<string, { name: string; capacity: number }> = {
  ENG: { name: 'Wembley Stadium, London', capacity: 90000 },
  GER: { name: 'Olympiastadion, Berlin', capacity: 74475 },
  ESP: { name: 'Estadio La Cartuja, Seville', capacity: 60000 },
  ITA: { name: 'Stadio Olimpico, Rome', capacity: 70634 },
  FRA: { name: 'Stade de France, Paris', capacity: 80698 },
  POR: { name: 'Estádio Nacional, Lisbon', capacity: 37593 },
  NED: { name: 'Johan Cruyff Arena, Amsterdam', capacity: 55865 },
  BEL: { name: 'King Baudouin Stadium, Brussels', capacity: 50093 },
  SCO: { name: 'Hampden Park, Glasgow', capacity: 51866 },
  WAL: { name: 'Principality Stadium, Cardiff', capacity: 73931 },
  TUR: { name: 'Atatürk Olympic Stadium, Istanbul', capacity: 74753 },
  POL: { name: 'PGE Narodowy, Warsaw', capacity: 58580 },
  AUT: { name: 'Ernst-Happel-Stadion, Vienna', capacity: 50865 },
  SUI: { name: 'St. Jakob-Park, Basel', capacity: 38512 },
  DEN: { name: 'Parken Stadium, Copenhagen', capacity: 38065 },
  NOR: { name: 'Ullevaal Stadion, Oslo', capacity: 27200 },
  SWE: { name: 'National Arena, Stockholm', capacity: 50653 },
  SVK: { name: 'Tehelné pole, Bratislava', capacity: 22500 },
  CRO: { name: 'Stadion Maksimir, Zagreb', capacity: 35123 },
  GRE: { name: 'Athens Olympic Stadium, Athens', capacity: 69618 },
  BRA: { name: 'Estádio Mané Garrincha, Brasília', capacity: 72788 },
  ARG: { name: 'Estadio Mario Alberto Kempes, Córdoba', capacity: 57000 },
  COL: { name: 'Estadio El Campín, Bogotá', capacity: 36343 },
  ECU: { name: 'Estadio Olímpico Atahualpa, Quito', capacity: 35258 },
  PER: { name: 'Estadio Nacional, Lima', capacity: 43086 },
  BOL: { name: 'Estadio Hernando Siles, La Paz', capacity: 41143 },
  PAR: { name: 'Estadio Defensores del Chaco, Asunción', capacity: 42354 },
  CHI: { name: 'Estadio Nacional, Santiago', capacity: 48665 },
  USA: { name: 'Rose Bowl, Pasadena', capacity: 89702 },
  CAN: { name: 'BMO Field, Toronto', capacity: 30000 },
  MEX: { name: 'Estadio Azteca, Mexico City', capacity: 87523 },
  JPN: { name: 'National Stadium, Tokyo', capacity: 68000 },
  KOR: { name: 'Seoul World Cup Stadium, Seoul', capacity: 66704 },
  AUS: { name: 'Stadium Australia, Sydney', capacity: 82000 },
  KSA: { name: 'King Fahd Sports City, Riyadh', capacity: 68752 },
  IND: { name: 'Salt Lake Stadium, Kolkata', capacity: 85000 },
  IDN: { name: 'Gelora Bung Karno, Jakarta', capacity: 77193 },
};

/**
 * Returns the authentic neutral national stadium for any country's Supercup curtain raiser.
 */
export function resolveSupercupNeutralVenue(country?: string): { name: string; capacity: number } {
  const code = (country || 'GER').toUpperCase();
  return SUPERCUP_NEUTRAL_VENUES[code] || { name: 'National Stadium', capacity: 65000 };
}

/**
 * Builds a realistic alternating FIFA penalty shootout kick sequence whose
 * final converted totals match `userPenGoals` and `oppPenGoals` exactly.
 * Works for standard 5-round shootouts (e.g. 5-4, 4-3, 4-2, 3-2) as well as
 * marathon sudden-death shootouts (e.g. 7-6, 9-8, 10-9).
 */
export function buildClubShootoutSequence(
  userPenGoals: number,
  oppPenGoals: number
): WorldCupShootoutKick[] {
  const safeUser = Math.max(0, Math.round(userPenGoals));
  const safeOpp = Math.max(0, Math.round(oppPenGoals));
  const maxScored = Math.max(safeUser, safeOpp);
  const rounds = Math.max(5, maxScored);
  const userWon = safeUser >= safeOpp;

  // Decide which rounds each side misses so the climax lands late in the shootout
  const userMissesNeeded = Math.max(0, rounds - safeUser);
  const oppMissesNeeded = Math.max(0, rounds - safeOpp);

  const pickMissRounds = (totalRounds: number, misses: number, placeLastRoundMiss: boolean): Set<number> => {
    const missSet = new Set<number>();
    if (misses <= 0) return missSet;
    if (placeLastRoundMiss && totalRounds >= 1) {
      missSet.add(totalRounds);
    }
    // Distribute remaining misses cleanly across earlier rounds (preferring rounds 3, 2, 4, 1...)
    const candidateOrder: number[] = [];
    if (totalRounds >= 3) candidateOrder.push(3);
    if (totalRounds >= 2) candidateOrder.push(2);
    if (totalRounds >= 4) candidateOrder.push(4);
    for (let r = totalRounds - 1; r >= 1; r--) {
      if (!candidateOrder.includes(r)) candidateOrder.push(r);
    }
    if (!candidateOrder.includes(totalRounds)) candidateOrder.push(totalRounds);

    for (const r of candidateOrder) {
      if (missSet.size >= misses) break;
      missSet.add(r);
    }
    return missSet;
  };

  // For sudden-death (rounds > 5), both sides stay tied through round rounds-1 and the loser misses the final kick
  const userMissRounds =
    rounds > 5
      ? pickMissRounds(rounds, userMissesNeeded, !userWon)
      : pickMissRounds(rounds, userMissesNeeded, !userWon && userMissesNeeded > 0);
  const oppMissRounds =
    rounds > 5
      ? pickMissRounds(rounds, oppMissesNeeded, userWon)
      : pickMissRounds(rounds, oppMissesNeeded, userWon && oppMissesNeeded > 0);

  const seq: WorldCupShootoutKick[] = [];
  let uScored = 0;
  let oScored = 0;
  for (let r = 1; r <= rounds; r++) {
    const uGoal = !userMissRounds.has(r);
    if (uGoal) uScored++;
    seq.push({ round: r, taker: 'user', scored: uGoal });

    // Early mathematical clinch check in standard 5-round shootouts only if exact target reached
    const oGoal = !oppMissRounds.has(r);
    if (oGoal) oScored++;
    seq.push({ round: r, taker: 'opp', scored: oGoal });
  }

  // Safety guarantee: verify totals match exactly
  if (uScored !== safeUser || oScored !== safeOpp) {
    const fallback: WorldCupShootoutKick[] = [];
    for (let r = 1; r <= rounds; r++) {
      fallback.push({ round: r, taker: 'user', scored: r <= safeUser });
      fallback.push({ round: r, taker: 'opp', scored: r <= safeOpp });
    }
    return fallback;
  }

  return seq;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes live match telemetry (possession, xG, shots) and 3D StadiumBowl3D
 * animation phase from the current live clock, ratings, directive, and events.
 */
export function computeClubLiveTelemetry(params: {
  minute: number;
  endMinute: number;
  userOvr: number;
  oppOvr: number;
  userGoals: number;
  oppGoals: number;
  appliedDirective?: string;
  events: ClubLiveEvent[];
  phase: 'match' | 'halftime' | 'extra_time_banner' | 'shootout' | 'finished';
  goalBannerActive: boolean;
}): {
  activeGoal: ClubLiveEvent | undefined;
  stadiumPhase: MatchPhase;
  userPossession: number;
  oppPossession: number;
  userXg: string;
  oppXg: string;
  userShots: number;
  oppShots: number;
} {
  const {
    minute,
    endMinute,
    userOvr,
    oppOvr,
    userGoals,
    oppGoals,
    appliedDirective = '',
    events,
    phase,
    goalBannerActive,
  } = params;

  const activeGoal = events.find((ev) => ev.isGoal && Math.abs(ev.minute - minute) <= 2);
  const activeEvent = events.find((ev) => !ev.isGoal && Math.abs(ev.minute - minute) <= 2);

  const dirLower = appliedDirective.toLowerCase();
  const dirPossShift =
    dirLower.includes('tiki') || dirLower.includes('attack') || dirLower.includes('push higher')
      ? 6
      : dirLower.includes('bus') || dirLower.includes('catenaccio') || dirLower.includes('lock down') || dirLower.includes('counter')
      ? -7
      : dirLower.includes('press')
      ? 3
      : 0;

  const safeUserOvr = Math.max(1, userOvr || 70);
  const safeOppOvr = Math.max(1, oppOvr || 70);
  const userPossession = clamp(
    Math.round(50 + (safeUserOvr - safeOppOvr) * 1.1 + dirPossShift),
    33,
    69
  );

  const progressRatio = clamp(minute / Math.max(1, endMinute), 0.04, 1.33);
  const userXg = (userGoals * 0.72 + progressRatio * (safeUserOvr / safeOppOvr) * 0.92).toFixed(2);
  const oppXg = (oppGoals * 0.72 + progressRatio * (safeOppOvr / safeUserOvr) * 0.84).toFixed(2);
  const userShots = Math.max(userGoals, Math.round(progressRatio * 11 * (safeUserOvr / safeOppOvr)));
  const oppShots = Math.max(oppGoals, Math.round(progressRatio * 10 * (safeOppOvr / safeUserOvr)));

  let stadiumPhase: MatchPhase = 'buildup';
  if (phase === 'finished' || phase === 'halftime') {
    stadiumPhase = 'idle';
  } else if (goalBannerActive || activeGoal) {
    stadiumPhase = 'goal';
  } else if (phase === 'extra_time_banner') {
    stadiumPhase = 'setpiece';
  } else if (activeEvent) {
    stadiumPhase = 'shot';
  } else {
    const cycle = Math.floor(minute / 6) % 4;
    stadiumPhase =
      cycle === 0
        ? 'buildup'
        : cycle === 1
        ? 'counter'
        : cycle === 2
        ? 'shot'
        : 'setpiece';
  }

  return {
    activeGoal,
    stadiumPhase,
    userPossession,
    oppPossession: 100 - userPossession,
    userXg,
    oppXg,
    userShots,
    oppShots,
  };
}
