import type { Club, CorePlayer, CorePlayerRole } from '../types';

const FIRST_NAMES_BY_REGION: Record<string, string[]> = {
  ENG: ['Harry', 'Jack', 'Declan', 'Ben', 'Mason', 'Oliver', 'Liam', 'Callum', 'Jude', 'Ethan', 'Luke', 'Sam'],
  GER: ['Jonas', 'Lukas', 'Florian', 'Niklas', 'Leon', 'Tim', 'Julian', 'Kai', 'Max', 'Felix', 'Bastian', 'Finn'],
  ESP: ['Pablo', 'Diego', 'Sergio', 'Iker', 'Alejandro', 'Gavi', 'Mikel', 'Carlos', 'Hugo', 'Alvaro', 'Marc', 'Daniel'],
  ITA: ['Marco', 'Lorenzo', 'Nicolo', 'Matteo', 'Federico', 'Alessandro', 'Giacomo', 'Davide', 'Simone', 'Andrea', 'Luca'],
  FRA: ['Theo', 'Kylian', 'Antoine', 'Lucas', 'Hugo', 'Adrien', 'Aurélien', 'Jules', 'Romain', 'Rayan', 'Matthis'],
  POR: ['Diogo', 'Bruno', 'Rafael', 'Joao', 'Pedro', 'Bernardo', 'Ruben', 'Nuno', 'Goncalo', 'Tiago', 'Vitinha'],
  LATAM: ['Mateo', 'Enzo', 'Julian', 'Lautaro', 'Gabriel', 'Moises', 'Piero', 'Lucas', 'Rodrigo', 'Nicolas', 'Thiago'],
  DEFAULT: ['Alex', 'Daniel', 'Noah', 'Leo', 'Samuel', 'Marcus', 'Victor', 'Stefan', 'David', 'Martin', 'Ivan', 'Tomas'],
};

const LAST_NAMES_BY_REGION: Record<string, string[]> = {
  ENG: ['Ward', 'Brooks', 'Clarke', 'Foster', 'Turner', 'Hayes', 'Grant', 'Bennett', 'Palmer', 'Shaw', 'Fletcher', 'Reid'],
  GER: ['Weber', 'Keller', 'Bauer', 'Hoffmann', 'Richter', 'Schulz', 'Kramer', 'Wagner', 'Seidel', 'Braun', 'Vogel', 'Hartmann'],
  ESP: ['Navarro', 'Torres', 'Morales', 'Castro', 'Ortega', 'Molina', 'Ruiz', 'Serrano', 'Vargas', 'Prieto', 'Ramos', 'Gil'],
  ITA: ['Conti', 'Moretti', 'Esposito', 'Ricci', 'Greco', 'Rinaldi', 'Marino', 'Lombardi', 'Gallo', 'Ferrara', 'Serra'],
  FRA: ['Bernard', 'Laurent', 'Dubois', 'Mercier', 'Lefevre', 'Girard', 'Morel', 'Dupont', 'Roux', 'Chevalier', 'Garnier'],
  POR: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Mendes', 'Almeida', 'Ribeiro', 'Nunes', 'Lopes'],
  LATAM: ['Mendoza', 'Acosta', 'Salazar', 'Romero', 'Cardozo', 'Vega', 'Quintero', 'Paredes', 'Alvarez', 'Herrera', 'Soto'],
  DEFAULT: ['Novak', 'Kovacic', 'Lindqvist', 'Bakker', 'Hansen', 'Kowalski', 'Petrov', 'Sorensen', 'Sato', 'Kante', 'Berg'],
};

function resolveRegionPool(country?: string): string {
  const c = (country || '').toUpperCase();
  if (['ENG', 'SCO', 'WAL', 'NIR', 'IRL', 'AUS', 'USA', 'CAN'].includes(c)) return 'ENG';
  if (['GER', 'AUT', 'SUI'].includes(c)) return 'GER';
  if (['ESP'].includes(c)) return 'ESP';
  if (['ITA'].includes(c)) return 'ITA';
  if (['FRA', 'BEL'].includes(c)) return 'FRA';
  if (['POR'].includes(c)) return 'POR';
  if (['ARG', 'BRA', 'ECU', 'COL', 'URU', 'CHI', 'PER', 'MEX', 'PAR', 'BOL'].includes(c)) return 'LATAM';
  return 'DEFAULT';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function resolveCoreStatus(age: number): CorePlayer['status'] {
  if (age <= 23) return 'rising';
  if (age <= 29) return 'prime';
  if (age <= 32) return 'aging';
  return 'decline';
}

const ROLE_META: Record<
  CorePlayerRole,
  { pos: CorePlayer['pos']; shortRole: string; defaultAge: number; ovrOffset: number }
> = {
  anchor: { pos: 'DEF', shortRole: 'CPT', defaultAge: 28, ovrOffset: 1 },
  engine: { pos: 'MID', shortRole: 'MID', defaultAge: 25, ovrOffset: 0 },
  talisman: { pos: 'FWD', shortRole: 'ST', defaultAge: 24, ovrOffset: 2 },
};

export const CORE_ROLE_ORDER: CorePlayerRole[] = ['anchor', 'engine', 'talisman'];

export function getCoreRoleBadge(role: CorePlayerRole): string {
  return ROLE_META[role]?.shortRole || 'KEY';
}

export function generateCorePlayerName(country: string | undefined, seedKey: string, avoidNames: Set<string> = new Set()): string {
  const pool = resolveRegionPool(country);
  const firsts = FIRST_NAMES_BY_REGION[pool] || FIRST_NAMES_BY_REGION.DEFAULT;
  const lasts = LAST_NAMES_BY_REGION[pool] || LAST_NAMES_BY_REGION.DEFAULT;

  for (let attempt = 0; attempt < 8; attempt++) {
    const h = hashSeed(`${seedKey}:${attempt}`);
    const first = firsts[h % firsts.length];
    const last = lasts[(h >>> 8) % lasts.length];
    const candidate = `${first} ${last}`;
    if (!avoidNames.has(candidate)) return candidate;
  }
  return `${firsts[0]} ${lasts[hashSeed(seedKey) % lasts.length]}`;
}

export function buildCorePlayer(params: {
  role: CorePlayerRole;
  club: Pick<Club, 'id' | 'name' | 'country' | 'baseOvr'>;
  year: number;
  seedSalt?: string;
  age?: number;
  isHomegrown?: boolean;
  isMarquee?: boolean;
  avoidNames?: Set<string>;
}): CorePlayer {
  const meta = ROLE_META[params.role];
  const seed = `${params.club.id || params.club.name}:${params.role}:${params.year}:${params.seedSalt || 'init'}`;
  const h = hashSeed(seed);
  const name = generateCorePlayerName(params.club.country, seed, params.avoidNames);
  const age = clamp(
    params.age ?? (meta.defaultAge + ((h % 5) - 2)),
    19,
    34
  );
  const base = params.club.baseOvr || 68;
  const ovr = clamp(base + meta.ovrOffset + ((h >>> 4) % 3) - 1, 45, 97);

  return {
    id: `core_${params.role}_${params.year}_${h % 100000}`,
    role: params.role,
    name,
    pos: meta.pos,
    age,
    ovr,
    loyalty: params.isHomegrown ? 84 : clamp(58 + ((h >>> 6) % 28), 45, 90),
    seasonsAtClub: params.isHomegrown ? 3 : 1 + ((h >>> 10) % 3),
    status: resolveCoreStatus(age),
    isHomegrown: params.isHomegrown,
    isMarquee: params.isMarquee,
  };
}

/**
 * Ensures any club (new or legacy save) has a coherent 3-player iconic Core Trio.
 */
export function ensureClubCore(
  existing: CorePlayer[] | undefined,
  club: Pick<Club, 'id' | 'name' | 'country' | 'baseOvr'>,
  year: number
): CorePlayer[] {
  if (Array.isArray(existing) && existing.length === 3 && existing.every((p) => p && p.name && p.role)) {
    return existing.map((p) => ({
      ...p,
      status: resolveCoreStatus(p.age),
    }));
  }
  const used = new Set<string>();
  return CORE_ROLE_ORDER.map((role) => {
    const p = buildCorePlayer({
      role,
      club,
      year,
      seedSalt: 'base',
      avoidNames: used,
      isHomegrown: role === 'anchor',
    });
    used.add(p.name);
    return p;
  });
}

export interface CoreSeasonAdvanceResult {
  nextCore: CorePlayer[];
  retirements: string[];
  agingCount: number;
  declineCount: number;
  coreAvgAge: number;
}

/**
 * Advances the Club Core Trio by one season: aging, status shifts, natural loyalty growth,
 * and organic retirement/succession when veterans reach 35+ (or decline at 34+).
 */
export function advanceClubCoreSeason(
  existing: CorePlayer[] | undefined,
  club: Pick<Club, 'id' | 'name' | 'country' | 'baseOvr'>,
  year: number,
  wonTrophy: boolean = false
): CoreSeasonAdvanceResult {
  const current = ensureClubCore(existing, club, year);
  const retirements: string[] = [];
  const used = new Set<string>(current.map((p) => p.name));

  const nextCore = current.map((player) => {
    const nextAge = player.age + 1;
    const h = hashSeed(`${player.id}:${year}`);
    const shouldRetire = nextAge >= 36 || (nextAge >= 34 && (h % 3 === 0));

    if (shouldRetire) {
      retirements.push(player.name);
      const successor = buildCorePlayer({
        role: player.role,
        club,
        year,
        seedSalt: `regen_${year}`,
        age: 20 + (h % 4),
        isHomegrown: h % 2 === 0,
        avoidNames: used,
      });
      used.add(successor.name);
      return successor;
    }

    const nextStatus = resolveCoreStatus(nextAge);
    const ovrDrift =
      nextStatus === 'rising' ? 1 :
      nextStatus === 'decline' ? -1 :
      (wonTrophy && nextStatus === 'prime' && h % 2 === 0 ? 1 : 0);
    const loyaltyDelta = wonTrophy ? 4 : 1;

    return {
      ...player,
      age: nextAge,
      ovr: clamp(player.ovr + ovrDrift, 45, 97),
      loyalty: clamp(player.loyalty + loyaltyDelta, 25, 100),
      seasonsAtClub: player.seasonsAtClub + 1,
      status: nextStatus,
    };
  });

  const agingCount = nextCore.filter((p) => p.age >= 31).length;
  const declineCount = nextCore.filter((p) => p.status === 'decline').length;
  const coreAvgAge = Math.round((nextCore.reduce((s, p) => s + p.age, 0) / nextCore.length) * 10) / 10;

  return {
    nextCore,
    retirements,
    agingCount,
    declineCount,
    coreAvgAge,
  };
}

/**
 * Replaces the appropriate Core Trio slot when a Director signs a Key Player or Galactico.
 */
export function replaceCoreSlotForSigning(params: {
  existing: CorePlayer[] | undefined;
  club: Pick<Club, 'id' | 'name' | 'country' | 'baseOvr'>;
  year: number;
  targetProfileId?: string;
  isMarquee?: boolean;
  ovrBoost?: number;
}): { nextCore: CorePlayer[]; signedPlayer: CorePlayer } {
  const current = ensureClubCore(params.existing, params.club, params.year);
  const role: CorePlayerRole =
    params.targetProfileId === 'box_defenders' ? 'anchor' :
    params.targetProfileId === 'direct_finishers' ? 'talisman' :
    'engine';

  const used = new Set<string>(current.map((p) => p.name));
  const h = hashSeed(`sign:${params.club.id}:${params.year}:${params.targetProfileId || role}:${current.map((c) => c.id).join(',')}`);
  const age = params.isMarquee ? 24 + (h % 4) : 22 + (h % 6);

  const signedPlayer = buildCorePlayer({
    role,
    club: {
      ...params.club,
      baseOvr: clamp((params.club.baseOvr || 70) + (params.ovrBoost || 1), 48, 97),
    },
    year: params.year,
    seedSalt: `signing_${Date.now()}_${h % 997}`,
    age,
    isMarquee: params.isMarquee,
    avoidNames: used,
  });

  const nextCore = current.map((p) => (p.role === role ? signedPlayer : p));
  return { nextCore, signedPlayer };
}

/**
 * Refreshes aging Core Trio slots during an aging-cliff reset or mutiny purge.
 */
export function refreshOldestCoreSlot(
  existing: CorePlayer[] | undefined,
  club: Pick<Club, 'id' | 'name' | 'country' | 'baseOvr'>,
  year: number,
  targetName?: string
): { nextCore: CorePlayer[]; departedName: string; arrivalName: string } {
  const current = ensureClubCore(existing, club, year);
  let targetIdx = targetName ? current.findIndex((p) => p.name === targetName) : -1;
  if (targetIdx < 0) {
    targetIdx = current.reduce((bestIdx, p, idx) => (p.age > current[bestIdx].age ? idx : bestIdx), 0);
  }
  const departing = current[targetIdx];
  const used = new Set<string>(current.map((p) => p.name));
  const arrival = buildCorePlayer({
    role: departing.role,
    club,
    year,
    seedSalt: `refresh_${year}_${departing.id}`,
    age: 21 + (hashSeed(departing.id + year) % 3),
    isHomegrown: true,
    avoidNames: used,
  });
  const nextCore = current.map((p, idx) => (idx === targetIdx ? arrival : p));
  return { nextCore, departedName: departing.name, arrivalName: arrival.name };
}

export interface CoreCliffSummary {
  isAtCliff: boolean;
  agingCount: number;
  agingNames: string[];
  avgAge: number;
}

export function getCoreCliffRisk(core?: CorePlayer[]): CoreCliffSummary {
  if (!Array.isArray(core) || core.length === 0) {
    return { isAtCliff: false, agingCount: 0, agingNames: [], avgAge: 25.5 };
  }
  const agingPlayers = core.filter((p) => p.age >= 31 || p.status === 'decline');
  const avgAge = Math.round((core.reduce((s, p) => s + p.age, 0) / core.length) * 10) / 10;
  return {
    isAtCliff: agingPlayers.length >= 2 || core.some((p) => p.age >= 33),
    agingCount: agingPlayers.length,
    agingNames: agingPlayers.map((p) => p.name),
    avgAge,
  };
}
