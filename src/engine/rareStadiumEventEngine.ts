import type {
  ActiveRareStadiumEvent,
  CorePlayer,
  FanCultureIncident,
  GameState,
  RareStadiumEventType,
  StadiumPolicy,
} from '../types';

export interface RareStadiumEventRollParams {
  stadiumPolicy: StadiumPolicy | undefined;
  year: number;
  seasonCount: number;
  yearsAtCurrentClub: number;
  country: string;
  clubName: string;
  clubId?: number | string;
  tier: number;
  finishedPos: number;
  boardTargetFinish: number;
  wasRelegated: boolean;
  wasPromoted: boolean;
  wonTrophy: boolean;
  morale: number;
  mediaPressure: number;
  derbyLossesThisSeason: number;
  derbyMatchesThisSeason: number;
  hasNamingRightsSold: boolean;
  isPublic: boolean;
  fanCultureIncident?: FanCultureIncident | null;
  lastRareStadiumEventYear?: number;
  clubCore?: CorePlayer[];
  rng?: () => number;
}

const RARE_EVENT_COOLDOWN_SEASONS = 4;

const LEGEND_FIRST_NAMES: Record<string, string[]> = {
  GER: ['Markus', 'Stefan', 'Tobias', 'Christian', 'Martin', 'Daniel', 'Florian'],
  AUT: ['Andreas', 'Michael', 'Philipp', 'Christoph', 'Matthias', 'Patrick'],
  SUI: ['Fabian', 'Reto', 'Roman', 'Nicolas', 'Pascal', 'Cedric'],
  ENG: ['Liam', 'Callum', 'Nathan', 'Ben', 'Owen', 'Jack', 'Harry', 'Sam'],
  SCO: ['Callum', 'Fraser', 'Gordon', 'Craig', 'Rory', 'Euan'],
  WAL: ['Rhys', 'Gareth', 'Owain', 'Dylan', 'Tomos', 'Iwan'],
  ESP: ['Sergio', 'Javier', 'Pablo', 'Raul', 'Alvaro', 'Carlos', 'Mario', 'Adrian'],
  ITA: ['Marco', 'Matteo', 'Lorenzo', 'Davide', 'Simone', 'Andrea', 'Filippo'],
  FRA: ['Antoine', 'Julien', 'Mathieu', 'Nicolas', 'Romain', 'Sebastien', 'Thomas'],
  POR: ['Joao', 'Bruno', 'Diogo', 'Pedro', 'Miguel', 'Ricardo', 'Tiago'],
  NED: ['Daan', 'Bram', 'Jeroen', 'Sander', 'Tim', 'Pieter', 'Bas'],
  BEL: ['Wouter', 'Bram', 'Joris', 'Pieter', 'Maarten', 'Stijn'],
  BRA: ['Marcos', 'Gabriel', 'Lucas', 'Thiago', 'Rafael', 'Diego', 'Danilo'],
  ARG: ['Javier', 'Diego', 'Pablo', 'Esteban', 'Hernan', 'Gabriel', 'Juan'],
  MEX: ['Rafael', 'Andres', 'Carlos', 'Guillermo', 'Javier', 'Luis'],
  USA: ['Michael', 'Christian', 'Brian', 'Ryan', 'Kevin', 'Tyler'],
  JPN: ['Daichi', 'Haruto', 'Kaito', 'Ren', 'Sota', 'Yuto'],
  KOR: ['Min-jae', 'Ji-hoon', 'Hyun-woo', 'Seung-ho', 'Do-hyun'],
  TUR: ['Burak', 'Emre', 'Kerem', 'Yusuf', 'Mert', 'Ozan'],
  GRE: ['Giorgos', 'Kostas', 'Vasilis', 'Nikos', 'Petros', 'Spyros'],
  CRO: ['Luka', 'Ivan', 'Marko', 'Josip', 'Mateo', 'Filip'],
  POL: ['Jakub', 'Lukasz', 'Kamil', 'Piotr', 'Tomasz', 'Michal'],
  SWE: ['Anders', 'Emil', 'Henrik', 'Johan', 'Erik', 'Oscar'],
  NOR: ['Anders', 'Morten', 'Steffen', 'Hakon', 'Jonas', 'Eirik'],
  DEN: ['Christian', 'Daniel', 'Thomas', 'Kasper', 'Rasmus', 'Mikkel'],
  AUS: ['Lachlan', 'Callum', 'Mitchell', 'Bailey', 'Cameron', 'Liam'],
};

const LEGEND_LAST_NAMES: Record<string, string[]> = {
  GER: ['Weber', 'Keller', 'Bauer', 'Hoffmann', 'Richter', 'Schulz', 'Kramer', 'Seidel'],
  AUT: ['Hofer', 'Gruber', 'Huber', 'Wagner', 'Steiner', 'Moser'],
  SUI: ['Meyer', 'Schmid', 'Keller', 'Baumann', 'Suter', 'Gerber'],
  ENG: ['Turner', 'Bennett', 'Parker', 'Carter', 'Mitchell', 'Foster', 'Brooks', 'Reid'],
  SCO: ['Campbell', 'Stewart', 'Morrison', 'Fraser', 'Mackay', 'Hamilton'],
  WAL: ['Evans', 'Morgan', 'Hughes', 'Price', 'Griffiths', 'Owen'],
  ESP: ['Navarro', 'Romero', 'Serrano', 'Molina', 'Castro', 'Ortega', 'Morales', 'Delgado'],
  ITA: ['Romano', 'Ricci', 'Marino', 'Greco', 'Conti', 'Gallo', 'Lombardi'],
  FRA: ['Laurent', 'Bernard', 'Moreau', 'Simon', 'Leroy', 'Roux', 'Girard'],
  POR: ['Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Martins', 'Sousa', 'Ribeiro'],
  NED: ['Bakker', 'Jansen', 'Visser', 'Smit', 'Mulder', 'Bos', 'Peters'],
  BEL: ['Peeters', 'Janssens', 'Maes', 'Jacobs', 'Mertens', 'Claes'],
  BRA: ['Silva', 'Pereira', 'Oliveira', 'Santos', 'Costa', 'Mendes', 'Teixeira'],
  ARG: ['Fernandez', 'Lopez', 'Diaz', 'Romero', 'Ruiz', 'Torres', 'Herrera'],
  MEX: ['Ramirez', 'Flores', 'Vargas', 'Castillo', 'Mendoza', 'Cruz'],
  USA: ['Miller', 'Davis', 'Wilson', 'Clark', 'Lewis', 'Walker'],
  JPN: ['Sato', 'Takahashi', 'Watanabe', 'Ito', 'Kobayashi', 'Kato'],
  KOR: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang'],
  TUR: ['Kaya', 'Demir', 'Celik', 'Yildiz', 'Aydin', 'Ozturk'],
  GRE: ['Papadopoulos', 'Georgiou', 'Petridis', 'Nikolaou', 'Vasilakis', 'Karalis'],
  CRO: ['Horvat', 'Kovacic', 'Babic', 'Maric', 'Juric', 'Novak'],
  POL: ['Nowak', 'Kowalski', 'Wisniewski', 'Wojcik', 'Kowalczyk', 'Kaminski'],
  SWE: ['Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Lindholm'],
  NOR: ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Andersen', 'Nilsen'],
  DEN: ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Madsen'],
  AUS: ['Thompson', 'Anderson', 'Harris', 'Martin', 'Roberts', 'Clarke'],
};

const FALLBACK_FIRST = ['Marco', 'Lukas', 'Carlos', 'Mateo', 'Daniel', 'Tomas', 'Henrik', 'David'];
const FALLBACK_LAST = ['Vargas', 'Novak', 'Silveira', 'Kovac', 'Mendes', 'Bauer', 'Moretti', 'Lindholm'];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateClubLegendProfile(
  country: string,
  clubId: number | string | undefined,
  clubName: string,
  year: number
): { name: string; shortSurname: string; shirtNumber: number; appearances: number } {
  const code = (country || 'GER').trim().toUpperCase();
  const firstPool = LEGEND_FIRST_NAMES[code] || FALLBACK_FIRST;
  const lastPool = LEGEND_LAST_NAMES[code] || FALLBACK_LAST;
  const h = deterministicHash(`${code}|${clubId ?? ''}|${clubName}|${year}`);
  const first = firstPool[h % firstPool.length];
  const last = lastPool[(h >>> 5) % lastPool.length];
  const shirtChoices = [10, 7, 8, 9, 6, 4, 11];
  const shirtNumber = shirtChoices[(h >>> 11) % shirtChoices.length];
  const appearances = 340 + ((h >>> 16) % 240); // 340..579 club appearances
  return {
    name: `${first} ${last}`,
    shortSurname: last.toUpperCase(),
    shirtNumber,
    appearances,
  };
}

export function buildRareStadiumEvent(
  type: RareStadiumEventType,
  params: {
    year: number;
    clubName: string;
    clubId?: number | string;
    country: string;
    triggerReason: string;
    stadiumPolicy?: StadiumPolicy;
    clubCore?: CorePlayer[];
  }
): ActiveRareStadiumEvent {
  const { year, clubName, clubId, country, triggerReason, stadiumPolicy, clubCore } = params;

  if (type === 'ultra_strike') {
    const isCommercialBacklash = stadiumPolicy === 'commercial';
    return {
      id: `rare_ultra_strike_${year}`,
      type: 'ultra_strike',
      year,
      title: 'Ultra Strike — Curva Boycott',
      badge: 'CURVA BOYCOTT · 1 SEASON',
      bannerText: isCommercialBacklash
        ? 'AGAINST MODERN FOOTBALL · CURVA BOYCOTT'
        : 'CURVA BOYCOTT · DIRECTOR OUT',
      summary: isCommercialBacklash
        ? `Organized supporter groups at ${clubName} have declared a full-season boycott of the Home Curva in protest against Executive Hospitality commercialization. The terrace sits completely empty and home attendance drops by 22% for the entire campaign.`
        : `Organized supporter groups at ${clubName} have declared a full-season boycott of the Home Curva. The terrace sits completely empty, home attendance drops by 22%, and the Ultras First +1 Squad OVR bonus is suspended for the entire campaign.`,
      triggerReason,
      tone: 'crisis',
      blocksUltrasOvrBonus: true,
      emptyCurvaOnly: true,
      emptyAllStands: false,
      forceSellout: false,
      attendanceMultiplier: 0.78,
      gateRevenueMultiplier: 1.0,
      ovrModifier: -1,
      moraleDelta: -6,
    };
  }

  if (type === 'stadium_ban') {
    return {
      id: `rare_stadium_ban_${year}`,
      type: 'stadium_ban',
      year,
      title: 'Stadium Ban — Behind Closed Doors',
      badge: 'CLOSED DOORS · 1 SEASON',
      bannerText: 'CLOSED DOORS · STADIUM BAN',
      summary: `Following repeated terrace flashpoints, the federation has handed ${clubName} a rare full-season behind-closed-doors sanction. Every stand remains locked and empty on matchdays, wiping out gate receipts and silencing the home-crowd edge.`,
      triggerReason,
      tone: 'ban',
      blocksUltrasOvrBonus: false,
      emptyCurvaOnly: false,
      emptyAllStands: true,
      forceSellout: false,
      attendanceMultiplier: 0,
      gateRevenueMultiplier: 0,
      ovrModifier: 0,
      moraleDelta: -4,
    };
  }

  if (type === 'corporate_sponsor_summit') {
    return {
      id: `rare_corporate_summit_${year}`,
      type: 'corporate_sponsor_summit',
      year,
      title: 'Global Sponsor Summit — VIP Gala',
      badge: 'VIP GALA · 1 SEASON',
      bannerText: 'GLOBAL SPONSOR SUMMIT · VIP GALA',
      summary: `International hospitality partners have chosen ${clubName} for a season-long executive showcase. Luxury suites and corporate boxes sell out at record yield (+22% gate & hospitality revenue, +8% matchday attendance, +4 Morale) while VIP delegations pack the Commercial HQ plaza.`,
      triggerReason,
      tone: 'vip',
      blocksUltrasOvrBonus: false,
      emptyCurvaOnly: false,
      emptyAllStands: false,
      forceSellout: false,
      attendanceMultiplier: 1.08,
      gateRevenueMultiplier: 1.22,
      ovrModifier: 0,
      moraleDelta: 4,
    };
  }

  const coreVeteran = Array.isArray(clubCore) && clubCore.length > 0
    ? [...clubCore]
        .filter((p) => p && typeof p.name === 'string' && p.name.trim().length > 0)
        .sort((a, b) => ((b.seasonsAtClub || 0) - (a.seasonsAtClub || 0)) || ((b.age || 0) - (a.age || 0)) || ((b.loyalty || 0) - (a.loyalty || 0)))[0]
    : undefined;
  const fallbackLegend = generateClubLegendProfile(country, clubId, clubName, year);
  const legend = coreVeteran
    ? {
        name: coreVeteran.name.trim(),
        shortSurname: coreVeteran.name.trim().split(/\s+/).slice(-1)[0].toUpperCase(),
        shirtNumber: coreVeteran.role === 'talisman' ? 9 : coreVeteran.role === 'engine' ? 8 : 4,
        appearances: Math.max(220, (coreVeteran.seasonsAtClub || 6) * 42),
      }
    : fallbackLegend;
  return {
    id: `rare_legend_testimonial_${year}`,
    type: 'club_legend_testimonial',
    year,
    title: `Club Legend Testimonial — ${legend.name}`,
    badge: `LEGEND FAREWELL · #${legend.shirtNumber}`,
    bannerText: `THANK YOU · ${legend.shortSurname} #${legend.shirtNumber}`,
    summary: `After ${legend.appearances} appearances for ${clubName}, beloved icon ${legend.name} (#${legend.shirtNumber}) announces a farewell testimonial season. Supporters rally in a sea of gold scarves (+35% attendance up to sellout, +12% gate income, +1 Matchday OVR, +6 Morale).`,
    triggerReason,
    legendName: legend.name,
    legendShirtNumber: legend.shirtNumber,
    legendAppearances: legend.appearances,
    tone: 'legend',
    blocksUltrasOvrBonus: false,
    emptyCurvaOnly: false,
    emptyAllStands: false,
    forceSellout: false,
    attendanceMultiplier: 1.35,
    gateRevenueMultiplier: 1.12,
    ovrModifier: 1,
    moraleDelta: 6,
  };
}

/**
 * Normalizes legacy policy aliases ('atmosphere' -> 'balanced') to the 4 canonical policies.
 */
export function normalizeStadiumPolicy(policy?: StadiumPolicy | string): 'balanced' | 'ultras' | 'family' | 'commercial' {
  if (policy === 'ultras') return 'ultras';
  if (policy === 'family') return 'family';
  if (policy === 'commercial') return 'commercial';
  return 'balanced';
}

/**
 * Evaluates whether a rare, 1-season visual stadium event triggers at the start of a new season.
 *
 * Strict Fan Strategy Gating:
 * - `stadium_ban`: ONLY possible when `stadiumPolicy === 'ultras'`. NEVER triggers under balanced, family, or commercial.
 * - `ultra_strike`: ONLY possible when `stadiumPolicy === 'ultras'` and supporter tension/crisis conditions are present.
 * - `club_legend_testimonial`: ONLY possible when `stadiumPolicy === 'balanced' || stadiumPolicy === 'family'`. NEVER triggers under ultras or commercial.
 * - `corporate_sponsor_summit`: ONLY possible when `stadiumPolicy === 'commercial'` (Executive Hospitality). NEVER triggers under ultras, balanced, or family.
 */
export function evaluateRareStadiumEventForNewSeason(
  params: RareStadiumEventRollParams
): ActiveRareStadiumEvent | null {
  const rng = params.rng ?? Math.random;
  const policy = normalizeStadiumPolicy(params.stadiumPolicy);

  // Never fire on opening season or within cooldown window
  if (params.seasonCount < 2) return null;
  if (
    typeof params.lastRareStadiumEventYear === 'number' &&
    params.year - params.lastRareStadiumEventYear < RARE_EVENT_COOLDOWN_SEASONS
  ) {
    return null;
  }

  // 1. ULTRAS FIRST: Stadium Ban (exclusive) OR Ultra Strike
  if (policy === 'ultras') {
    const hadPyroFine = Boolean(params.fanCultureIncident?.isPyroFine);
    const hadSecurityIncident = Boolean(
      params.fanCultureIncident && params.fanCultureIncident.fineK > 0
    );

    // 1A. Stadium Ban (Ultra-rare disciplinary sanction — ONLY possible under Ultras First)
    let banChance = 0.015; // 1.5% baseline rare risk under Ultras First
    const banCatalysts: string[] = [];
    if (hadPyroFine) {
      banChance += 0.055;
      banCatalysts.push('repeated pyrotechnic violations in the Home Curva');
    } else if (hadSecurityIncident) {
      banChance += 0.03;
      banCatalysts.push('escalated matchday security infractions');
    }
    if (params.derbyMatchesThisSeason > 0 && params.mediaPressure >= 55) {
      banChance += 0.025;
      banCatalysts.push('volatile derby flashpoints under intense media scrutiny');
    }
    if (params.wasRelegated) {
      banChance += 0.025;
      banCatalysts.push('post-relegation terrace unrest');
    }
    banChance = Math.min(0.11, banChance);

    if (rng() < banChance) {
      const reason =
        banCatalysts.length > 0
          ? `Triggered by ${banCatalysts[0]} under Ultras First.`
          : 'Triggered by escalating terrace pyrotechnics under Ultras First.';
      return buildRareStadiumEvent('stadium_ban', {
        year: params.year,
        clubName: params.clubName,
        clubId: params.clubId,
        country: params.country,
        triggerReason: reason,
      });
    }

    // 1B. Ultra Strike (Requires at least one concrete supporter grievance / tension catalyst;
    // NEVER triggers immediately after a promotion triumph!)
    if (!params.wasPromoted) {
      const strikeReasons: string[] = [];
      let strikeChance = 0;

      if (params.wasRelegated) {
        strikeChance += 0.095;
        strikeReasons.push('anger over relegation and board direction');
      } else if (params.finishedPos >= params.boardTargetFinish + 3) {
        strikeChance += 0.055;
        strikeReasons.push(`finishing #${params.finishedPos} far below board expectations`);
      }
      if (params.derbyLossesThisSeason > 0) {
        strikeChance += 0.045;
        strikeReasons.push('humiliating derby defeat to arch rivals');
      }
      if (params.hasNamingRightsSold || params.isPublic) {
        strikeChance += 0.045;
        strikeReasons.push(
          params.isPublic
            ? 'furor over commercial IPO and modern-football sellout'
            : 'backlash against selling historic stadium naming rights'
        );
      }
      if (params.morale < 60) {
        strikeChance += 0.04;
        strikeReasons.push('fractured dressing-room and supporter morale');
      }
      if (params.mediaPressure >= 65) {
        strikeChance += 0.03;
        strikeReasons.push('relentless press heat targeting your leadership');
      }

      if (strikeReasons.length > 0) {
        strikeChance = Math.min(0.15, strikeChance);
        if (rng() < strikeChance) {
          return buildRareStadiumEvent('ultra_strike', {
            year: params.year,
            clubName: params.clubName,
            clubId: params.clubId,
            country: params.country,
            triggerReason: `Sparked by ${strikeReasons[0]}.`,
          });
        }
      }
    }

    return null;
  }

  // 2. BALANCED TRADITION & GRASSROOTS/FAMILY: Club Legend Testimonial (Exclusive to these two)
  if (policy === 'balanced' || policy === 'family') {
    // Needs genuine club roots (either 2+ years at current club or at least season 3 overall)
    if (params.yearsAtCurrentClub < 2 && params.seasonCount < 3) {
      return null;
    }
    // Never celebrate a testimonial right after relegation or mutinous morale
    if (params.wasRelegated || params.morale < 55) {
      return null;
    }

    let legendChance = policy === 'family' ? 0.075 : 0.06;
    const legendReasons: string[] = [];

    if (params.wonTrophy) {
      legendChance += 0.045;
      legendReasons.push('a memorable silverware campaign');
    } else if (params.wasPromoted) {
      legendChance += 0.04;
      legendReasons.push('a joyous promotion triumph');
    } else if (params.finishedPos <= Math.max(6, params.boardTargetFinish)) {
      legendChance += 0.025;
      legendReasons.push('strong club unity and a proud league campaign');
    }
    if (params.yearsAtCurrentClub >= 4) {
      legendChance += 0.025;
      legendReasons.push('years of shared loyalty in the stands');
    }
    legendChance = Math.min(0.14, legendChance);

    if (rng() < legendChance) {
      const reason =
        legendReasons.length > 0
          ? `Celebrated after ${legendReasons[0]} under ${
              policy === 'family' ? 'Grassroots & Family' : 'Balanced Tradition'
            }.`
          : `Celebrated under ${
              policy === 'family' ? 'Grassroots & Family' : 'Balanced Tradition'
            } club culture.`;
      return buildRareStadiumEvent('club_legend_testimonial', {
        year: params.year,
        clubName: params.clubName,
        clubId: params.clubId,
        country: params.country,
        triggerReason: reason,
        clubCore: params.clubCore,
      });
    }

    return null;
  }

  // 3. EXECUTIVE HOSPITALITY ('commercial'):
  //    - High-frequency Curva Boycott ('ultra_strike') backlash against corporate commercialization
  //      (significantly more frequent than under Ultras First, even without a relegation crisis).
  //    - Exclusive Global Sponsor Summit — VIP Gala ('corporate_sponsor_summit') in stable/thriving seasons.
  if (policy === 'commercial') {
    const boycottCatalysts: string[] = [];
    // Never launch an Ultra Strike / Curva Boycott immediately after winning promotion!
    let commercialBoycottChance = params.wasPromoted ? 0 : 0.09; // Persistent baseline friction under Executive Hospitality

    if (!params.wasPromoted) {
      if (params.hasNamingRightsSold) {
        commercialBoycottChance += 0.03;
        boycottCatalysts.push('stadium naming-rights commercialization angering active terraces');
      }
      if (params.isPublic) {
        commercialBoycottChance += 0.03;
        boycottCatalysts.push('investor-first PLC governance clashing with supporter traditions');
      }
      if (params.wasRelegated) {
        commercialBoycottChance += 0.07;
        boycottCatalysts.push('relegation paired with steep corporate ticket pricing');
      }
      if (params.morale < 45) {
        commercialBoycottChance += 0.05;
        boycottCatalysts.push('collapsing terrace morale under hospitality-first policies');
      } else if (params.morale < 60) {
        commercialBoycottChance += 0.04;
        boycottCatalysts.push('simmering supporter frustration over VIP box expansion');
      }
      if (params.finishedPos > params.boardTargetFinish + 2) {
        commercialBoycottChance += 0.04;
        boycottCatalysts.push('a disappointing league finish fueling anti-commercialization protests');
      }
      if (params.derbyLossesThisSeason >= 1) {
        commercialBoycottChance += 0.03;
        boycottCatalysts.push('a bitter derby loss amid a shrunk corporate-era terrace');
      }
      if (params.fanCultureIncident) {
        commercialBoycottChance += 0.05;
        boycottCatalysts.push('unresolved terrace flashpoints over corporate seating conversions');
      }
      commercialBoycottChance = Math.min(0.26, commercialBoycottChance);
    }

    const canHostSummit = !params.wasRelegated && params.morale >= 45;
    const commercialCatalysts: string[] = [];
    let summitChance = 0;

    if (canHostSummit) {
      summitChance = 0.055;
      if (params.isPublic) {
        summitChance += 0.03;
        commercialCatalysts.push('PLC market prestige and institutional investor interest');
      }
      if (params.hasNamingRightsSold) {
        summitChance += 0.025;
        commercialCatalysts.push('headline stadium naming-rights partnership momentum');
      }
      if (params.wonTrophy) {
        summitChance += 0.03;
        commercialCatalysts.push('a trophy-winning campaign attracting global luxury brands');
      } else if (params.wasPromoted || params.tier <= 2) {
        summitChance += 0.02;
        commercialCatalysts.push('high-profile broadcast exposure in the upper divisions');
      }
      summitChance = Math.min(0.13, summitChance);
    }

    const roll = rng();
    const isEuphoricTrophySeason =
      canHostSummit &&
      params.wonTrophy &&
      params.morale >= 75 &&
      params.finishedPos <= params.boardTargetFinish;

    const makeBoycottEvent = () => {
      const reason =
        boycottCatalysts.length > 0
          ? `Triggered by ${boycottCatalysts[0]} under Executive Hospitality.`
          : 'Triggered by supporter backlash against Executive Hospitality ticket & suite expansion.';
      return buildRareStadiumEvent('ultra_strike', {
        year: params.year,
        clubName: params.clubName,
        clubId: params.clubId,
        country: params.country,
        triggerReason: reason,
        stadiumPolicy: 'commercial',
      });
    };

    const makeSummitEvent = () => {
      const reason =
        commercialCatalysts.length > 0
          ? `Secured via ${commercialCatalysts[0]} under Executive Hospitality.`
          : 'Secured via premier luxury suite demand under Executive Hospitality.';
      return buildRareStadiumEvent('corporate_sponsor_summit', {
        year: params.year,
        clubName: params.clubName,
        clubId: params.clubId,
        country: params.country,
        triggerReason: reason,
        stadiumPolicy: 'commercial',
      });
    };

    if (isEuphoricTrophySeason) {
      if (roll < summitChance) {
        return makeSummitEvent();
      }
      if (!params.wasPromoted && roll < summitChance + commercialBoycottChance) {
        return makeBoycottEvent();
      }
    } else {
      if (!params.wasPromoted && roll < commercialBoycottChance) {
        return makeBoycottEvent();
      }
      if (canHostSummit && roll < commercialBoycottChance + summitChance) {
        return makeSummitEvent();
      }
    }
  }

  return null;
}

/**
 * Computes the net matchday OVR modifier contributed by an active rare stadium event.
 * - Ultra Strike: returns `-1` when `stadiumPolicy === 'ultras'` so it cleanly neutralizes
 *   the `+1` Ultras First bonus stored in `club.baseOvr` without mutating `club.baseOvr`.
 * - Club Legend Testimonial: returns `+1` matchday emotional lift.
 * - Stadium Ban: returns `0` OVR directly (its sporting penalty is suppressing the Ultras crowd modifier).
 */
export function getRareStadiumEventOvrModifier(
  state: Pick<GameState, 'activeRareStadiumEvent' | 'stadiumPolicy'>
): number {
  const evt = state.activeRareStadiumEvent;
  if (!evt) return 0;
  if (evt.type === 'ultra_strike') {
    return state.stadiumPolicy === 'ultras' ? -1 : 0;
  }
  if (evt.type === 'club_legend_testimonial') {
    return evt.ovrModifier || 1;
  }
  return 0;
}

/**
 * Returns true when an active rare stadium event suppresses the Ultras First `-0.35`
 * home-crowd table-position advantage (during Ultra Strike or Behind Closed Doors Stadium Ban).
 */
export function shouldSuppressUltrasHomeEdge(
  state: Pick<GameState, 'activeRareStadiumEvent' | 'stadiumPolicy'>
): boolean {
  const evt = state.activeRareStadiumEvent;
  if (!evt) return false;
  return evt.type === 'ultra_strike' || evt.type === 'stadium_ban';
}

/**
 * Applies the active rare stadium event to expected turnstile attendance.
 */
export function applyRareStadiumEventAttendance(
  baseAttendance: number,
  stadiumCapacity: number,
  event?: ActiveRareStadiumEvent | null
): number {
  if (!event) return baseAttendance;
  const safeCap = Math.max(25, Math.round(stadiumCapacity || 10000));
  if (event.type === 'stadium_ban' || event.emptyAllStands) {
    return 0;
  }
  if (event.type === 'club_legend_testimonial') {
    const surgeMult =
      event.attendanceMultiplier && event.attendanceMultiplier > 1
        ? event.attendanceMultiplier
        : 1.35;
    return Math.min(safeCap, Math.max(baseAttendance, Math.round(baseAttendance * surgeMult)));
  }
  if (event.forceSellout) {
    return safeCap;
  }
  if (event.type === 'ultra_strike') {
    return Math.max(15, Math.min(safeCap, Math.round(baseAttendance * (event.attendanceMultiplier || 0.78))));
  }
  if (event.type === 'corporate_sponsor_summit') {
    return Math.min(safeCap, Math.round(baseAttendance * (event.attendanceMultiplier || 1.08)));
  }
  return baseAttendance;
}

/**
 * Matchday gate revenue multiplier for active rare stadium events.
 */
export function getRareStadiumEventGateMultiplier(
  event?: ActiveRareStadiumEvent | null
): number {
  if (!event) return 1.0;
  if (event.type === 'stadium_ban' || event.emptyAllStands) return 0;
  if (event.type === 'club_legend_testimonial') return event.gateRevenueMultiplier || 1.12;
  if (event.type === 'corporate_sponsor_summit') return event.gateRevenueMultiplier || 1.22;
  return event.gateRevenueMultiplier ?? 1.0;
}
