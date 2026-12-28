/**
 * Club-specific Curva / Ultra section scale resolver.
 *
 * Models authentic real-world supporter-block proportions so clubs from smaller
 * towns, commuter suburbs, villages, or reserve squads (e.g. SpVgg Unterhaching,
 * TSG Hoffenheim, SV Elversberg, SV Sandhausen, SC Verl, Bruk-Bet Nieciecza,
 * Forest Green Rovers, AS Cittadella, EA Guingamp, SD Eibar, II/B/U23 teams)
 * display realistically compact ultra sections rather than giant full-end walls,
 * while historic city clubs (e.g. MSV Duisburg, 1860 München, Dynamo Dresden,
 * Borussia Dortmund) keep their full tier-scaled Curva.
 *
 * Keyed strictly by `${COUNTRY}:${CLUB_ID}` so base mode and Real-Name Mod mode
 * resolve identically with zero cross-club or alias collisions.
 */

export type ClubCurvaCategory = 'reserve' | 'micro' | 'small_town' | 'standard';

import { getAwayCityTurnoutScale } from './catchmentEngine';
import { computeRegionalAwayProximity } from './awayTravelProximity';

export interface ClubCurvaScaleContext {
  id?: number;
  name?: string;
  country?: string;
  tier?: number;
  stadium?: number;
  effectiveCapacity?: number;
  isReserve?: boolean;
  ultrasSectionAllocationPct?: number;
}

export interface ClubCurvaScaleProfile {
  category: ClubCurvaCategory;
  /** Multiplier applied to HomeCurva horizontal spanFrac behind the goal. */
  spanMult: number;
  /** Multiplier applied to HomeCurva vertical row depthFrac. */
  depthMult: number;
  /** Multiplier applied to flags, two-stick banners, pyro count, and capo scale. */
  propMult: number;
}

const STANDARD_PROFILE: ClubCurvaScaleProfile = {
  category: 'standard',
  spanMult: 1.0,
  depthMult: 1.0,
  propMult: 1.0,
};

/**
 * Villages, tiny commuter suburbs, and small-population clubs known for very
 * compact active ultra pockets even when competing in higher divisions.
 */
export const MICRO_CURVA_CLUB_KEYS: ReadonlySet<string> = new Set([
  // Germany — Munich suburbs, villages & small towns
  'GER:56',  // SpVgg Unterhaching (Unterhaching, pop. ~25k Munich suburb)
  'GER:8',   // TSG 1899 Hoffenheim (Sinsheim/Hoffenheim village, pop. 3.3k)
  'GER:29',  // SV Elversberg (Spiesen-Elversberg, pop. ~13k)
  'GER:49',  // SV Sandhausen (Sandhausen, pop. ~15k)
  'GER:53',  // SC Verl (Verl, pop. ~25k)
  'GER:82',  // SV Rödinghausen (Rödinghausen, pop. ~10k)
  'GER:180', // SG Sonnenhof Großaspach (Aspach village, pop. ~8k)
  'GER:59',  // TSV Steinbach Haiger (Haiger, pop. ~19k)
  'GER:80',  // DJK Vilzing (Vilzing village, pop. ~1k)
  'GER:101', // SV Drochtersen/Assel (Drochtersen village, pop. ~11k)
  'GER:110', // FC-Astoria Walldorf (Walldorf, pop. ~15k)
  'GER:118', // TSV Aubstadt (Aubstadt village, pop. ~700)
  'GER:119', // TSV Buchbach (Buchbach village, pop. ~3.2k)
  'GER:89',  // SSV Jeddeloh II (Jeddeloh II village, pop. ~1.5k)
  'GER:187', // FC Pipinsried (Pipinsried village, pop. ~600)
  'GER:188', // VfB Eichstätt (Eichstätt, pop. ~13k)
  'GER:71',  // FV Illertissen (Illertissen, pop. ~18k)
  'GER:73',  // SGV Freiberg (Freiberg am Neckar, pop. ~16k)
  'GER:87',  // TuS Blau-Weiß Lohne (Lohne, pop. ~27k)
  'GER:84',  // Greifswalder FC
  'GER:85',  // VSG Altglienicke (Berlin commuter district club)
  'GER:58',  // 1. FC Bocholt
  'GER:83',  // 1. FC Düren
  'GER:86',  // FC Eilenburg
  'GER:97',  // ZFC Meuselwitz (pop. ~10k)
  'GER:98',  // FSV 63 Luckenwalde (pop. ~20k)
  'GER:103', // FC Eintracht Norderstedt 03
  'GER:104', // SC Wiedenbrück
  'GER:147', // FC Kilia Kiel
  'GER:153', // Lupo Martini Wolfsburg

  // England — small-town / village / modern community clubs
  'ENG:797', // Forest Green Rovers (Nailsworth, pop. ~5.8k)
  'ENG:770', // Salford City
  'ENG:765', // Burton Albion
  'ENG:767', // Crawley Town
  'ENG:784', // Harrogate Town
  'ENG:788', // Accrington Stanley
  'ENG:791', // Fleetwood Town
  'ENG:799', // Solihull Moors
  'ENG:803', // Eastleigh FC

  // Poland — village & tiny-town clubs
  'POL:1523', // Bruk-Bet Termalica Nieciecza (Nieciecza village, pop. 750)
  'POL:1537', // Wieczysta Kraków
  'POL:1548', // Pogoń Grodzisk Mazowiecki
  'POL:1550', // Rekord Bielsko-Biała
  'POL:1553', // Radunia Stężyca (village, pop. ~2k)
  'POL:1554', // Puszcza Niepołomice (pop. ~16k)

  // Italy — small-town / provincial clubs
  'ITA:921',  // US Sassuolo Calcio (Sassuolo, pop. ~41k)
  'ITA:940',  // AS Cittadella (Cittadella, pop. ~20k)
  'ITA:938',  // FC Südtirol
  'ITA:958',  // UC AlbinoLeffe
  'ITA:972',  // AS Giana Erminio (Gorgonzola, pop. ~21k)
  'ITA:975',  // FC Arzignano Valchiampo
  'ITA:998',  // Ghiviborgo VDS
  'ITA:1107', // AC Gozzano
  'ITA:1108', // AC Bra

  // Spain — small-town / valley / commuter clubs (note: Eibar & Andorra use swapped IDs between base & mod and are matched via country+name below)
  'ESP:564', // CD Arenteiro / Amorebieta (pop. ~14k)
  'ESP:565', // SD Tarazona / Irún (pop. ~10k)
  'ESP:566', // CF Intercity / Algeciras
  'ESP:571', // CF Rayo Majadahonda
  'ESP:605', // CD Guijuelo (pop. ~5.5k)

  // France — small towns & villages
  'FRA:423', // EA Guingamp (Guingamp, pop. ~7k)
  'FRA:429', // Rodez AF (pop. ~24k)
  'FRA:432', // Pau FC
  'FRA:445', // US Concarneau (pop. ~20k)
  'FRA:462', // FC Chambly Oise (pop. ~10k)
  'FRA:464', // Vendée Les Herbiers (pop. ~16k)
  'FRA:466', // GOAL FC
  'FRA:477', // ASC Biesheim (pop. ~2.5k)
  'FRA:490', // GFA Rumilly-Vallières (pop. ~15k)

  // Portugal — parish / small-town top- & second-flight clubs
  'POR:206', // Moreirense F.C. (Moreira de Cónegos, pop. ~5k)
  'POR:207', // F.C. Famalicão
  'POR:210', // F.C. Arouca (Arouca, pop. ~5k)
  'POR:211', // Casa Pia A.C.
  'POR:213', // G.D. Estoril Praia
  'POR:220', // F.C. Vizela
  'POR:225', // S.C.U. Torreense
  'POR:227', // C.D. Mafra

  // Scotland, Austria, Switzerland, Nordics — small-town clubs
  'SCO:1221', // Arbroath FC
  'SCO:1225', // Cove Rangers FC
  'SCO:1229', // Kelty Hearts FC (Kelty, pop. ~6k)
  'SCO:1230', // Annan Athletic FC (Annan, pop. ~8.5k)
  'AUT:1606', // Wolfsberger AC (Wolfsberg, pop. ~25k)
  'AUT:1608', // TSV Hartberg (Hartberg, pop. ~6.7k)
  'AUT:1609', // SC Rheindorf Altach (Altach, pop. ~6.9k)
  'AUT:1611', // WSG Tirol / Wattens (Wattens, pop. ~8k)
  'SUI:1709', // Yverdon-Sport FC
  'NOR:2611', // FK Haugesund
  'NOR:2612', // Sandefjord Fotball
  'NOR:2619', // Sogndal Fotball (pop. ~4k)
  'NOR:2625', // Bryne FK (pop. ~13k)
  'NOR:2635', // Vard Haugesund
  'SWE:2714', // Degerfors IF (pop. ~7k)
]);

/**
 * Modest-population towns, corporate-town sides, and smaller-fanbase clubs
 * relative to their division (compact but clearly visible Curva).
 */
export const SMALL_TOWN_CURVA_CLUB_KEYS: ReadonlySet<string> = new Set([
  'GER:9',   // 1. FC Heidenheim (pop. ~50k)
  'GER:12',  // VfL Wolfsburg
  'GER:25',  // SC Paderborn 07
  'GER:42',  // SV Wehen Wiesbaden
  'GER:51',  // FC Ingolstadt 04
  'GER:67',  // FC Gütersloh
  'GER:75',  // FC 08 Homburg
  'GER:114', // 1. FC Schweinfurt 05
  'ENG:713', // Brentford FC
  'ENG:716', // AFC Bournemouth
  'ENG:772', // Milton Keynes Dons
  'ESP:506', // Villarreal CF (Vila-real, pop. ~51k)
  'ESP:515', // Getafe CF
  'FRA:404', // AS Monaco FC (pop. ~38k)
  'DEN:2506', // Silkeborg IF
  'DEN:2508', // Viborg FF
  'NOR:2602', // Molde FK
  'SWE:2705', // BK Häcken
]);

const RESERVE_NAME_RE =
  /(?:\s+(?:II|III|B|U23|U21|U19|Reserves?)$|\bCastilla\b|\bAtl[eè]tic\b|\bJong\s+)/i;

export function isReserveTeamForCurva(club?: ClubCurvaScaleContext | null): boolean {
  if (!club) return false;
  if (club.isReserve) return true;
  const name = String(club.name || '').trim();
  if (!name) return false;
  // Guard against real non-reserve clubs whose names contain "Athletic" or "Atletico"
  if (/\bAtletico\b|\bAtlético\b|\bAthletic\b/i.test(name) && !/\b(?:II|III|B|U23|U21)\b/i.test(name)) {
    return false;
  }
  return RESERVE_NAME_RE.test(name);
}

/**
 * Resolves the club-specific Curva / Ultra section scale multiplier.
 *
 * - Reserve teams always have tiny active fan pockets (never full end-stand walls).
 * - Curated village / suburb / small-population clubs (Unterhaching, Hoffenheim,
 *   Elversberg, Sandhausen, Verl, Nieciecza, Forest Green, etc.) start with a
 *   realistically very small Curva.
 * - Uncurated clubs with very small stadiums globally receive gentle capacity-based
 *   damping so lower-tier village clubs everywhere feel authentic.
 * - Road-to-Glory progression: if a manager dramatically expands a small-town
 *   stadium far above its original capacity (e.g. expanding Unterhaching from 15k
 *   to 45k+ across a multi-season career), the Curva organically grows with the
 *   club's expanded stature rather than staying frozen forever.
 */
export function resolveClubCurvaScaleProfile(
  club?: ClubCurvaScaleContext | null
): ClubCurvaScaleProfile {
  if (!club) return STANDARD_PROFILE;

  if (isReserveTeamForCurva(club)) {
    return {
      category: 'reserve',
      spanMult: 0.28,
      depthMult: 0.44,
      propMult: 0.30,
    };
  }

  const country = String(club.country || '').trim().toUpperCase();
  const key = country && typeof club.id === 'number' ? `${country}:${club.id}` : '';
  const baseCap = Math.max(500, Number.isFinite(club.stadium) ? Number(club.stadium) : 12000);
  const effCap = Math.max(
    500,
    Number.isFinite(club.effectiveCapacity) ? Number(club.effectiveCapacity) : baseCap
  );
  const tier = Math.max(1, Math.min(11, Math.round(typeof club.tier === 'number' ? club.tier : 3)));

  // Road-to-Glory organic growth when the player expands a small-town stadium substantially
  const expansionRatio = effCap / Math.max(2500, baseCap);
  const growthBlend =
    expansionRatio > 1.15
      ? Math.min(0.65, ((expansionRatio - 1.15) / 1.65) * 0.65)
      : effCap >= 45000 && baseCap < 20000
      ? 0.5
      : 0;

  const lerpToFull = (baseVal: number) =>
    Number((baseVal + (1.0 - baseVal) * growthBlend).toFixed(3));

  const isSwappedSpanishMicroClub =
    country === 'ESP' && /\b(?:eibar|andorra)\b/i.test(String(club.name || ''));

  if ((key && MICRO_CURVA_CLUB_KEYS.has(key)) || isSwappedSpanishMicroClub) {
    return {
      category: 'micro',
      spanMult: lerpToFull(0.36),
      depthMult: lerpToFull(0.50),
      propMult: lerpToFull(0.38),
    };
  }

  if (key && SMALL_TOWN_CURVA_CLUB_KEYS.has(key)) {
    return {
      category: 'small_town',
      spanMult: lerpToFull(0.56),
      depthMult: lerpToFull(0.68),
      propMult: lerpToFull(0.58),
    };
  }

  // Generic automatic damping for uncurated small-capacity / small-town clubs globally
  if (effCap <= 3500) {
    return {
      category: 'micro',
      spanMult: 0.52,
      depthMult: 0.62,
      propMult: 0.50,
    };
  }
  if (effCap <= 6500 && tier >= 2) {
    return {
      category: 'small_town',
      spanMult: 0.68,
      depthMult: 0.76,
      propMult: 0.66,
    };
  }
  if (effCap <= 9500 && tier >= 3) {
    return {
      category: 'small_town',
      spanMult: 0.82,
      depthMult: 0.86,
      propMult: 0.80,
    };
  }

  return STANDARD_PROFILE;
}

export type AwayCurvaCulture =
  | 'strong_curva'
  | 'organized_no_pyro'
  | 'moderate_curva'
  | 'british_away'
  | 'no_away_curva';

export type AwayCurvaSizeTier = 'none' | 'tiny' | 'small' | 'medium' | 'big';

export interface AwayCurvaProfileInput {
  /** Host stadium country ISO-3 code (e.g. 'GER', 'ENG', 'ITA', 'USA', 'ARG') */
  hostCountry?: string | null;
  /** Optional host club context for regional travel proximity (e.g. Toronto <-> Montreal / New York) */
  homeClub?: ClubCurvaScaleContext | null;
  /** Visiting club context (country, id, name, tier, stadium, isReserve, effectiveCapacity) */
  awayClub?: ClubCurvaScaleContext | null;
  /** Match league tier (1 = top flight .. 11 = grassroots amateur) */
  tier?: number;
  /** Optional visiting club's fan strategy (active when user plays away at opponent stadium) */
  awayStadiumPolicy?: string;
  /** Whether fixture is a local derby / high-rivalry clash */
  isDerby?: boolean;
  /** Whether World Cup neutral-venue 50/50 split is active */
  worldCupActive?: boolean;
  /** Current dynamic matchday away-end fill ratio (0..1) */
  awayEndFill?: number;
}

export interface AwayCurvaProfile {
  culture: AwayCurvaCulture;
  sizeTier: AwayCurvaSizeTier;
  /** True when an organized away curva (standing core / flags / ultra atmosphere) applies */
  hasAwayCurva: boolean;
  /** True when shoulder-to-shoulder standing extras pack the away curva core */
  allowAwayStanding: boolean;
  /** Organic away curva horizontal span fraction within the away sector (0.20..1.00) */
  spanFrac: number;
  /** Organic away curva vertical row depth fraction within the away sector (0.24..1.00) */
  depthFrac: number;
  /** Turnout multiplier applied to domestic away fill (e.g. 0.14 in ARG domestic ban, 0.28 in MLS/AUS) */
  turnoutScale: number;
  /** Maximum waving away flags (0..5) */
  maxAwayFlags: number;
  /** Maximum GPU-instanced away two-stick banners ("Doppelhalter") (0..6) */
  maxAwayTwoSticks: number;
  /** Whether front-rail away group banners hang in front of the away block */
  showFrontBanners: boolean;
  /** Horizontal width scale of front-rail away banners (0.36..1.00) */
  bannerWidthScale: number;
  /** Maximum away pyro emitters allowed (0..3) */
  maxAwayPyro: number;
  /** Away crowd chant energy multiplier (0.25 = calm seated away pocket .. 1.00 = roaring European away curva) */
  ultraChantIntensity: number;
}

/**
 * Countries with iconic, organized European-style traveling Away Curvas
 * (Gästeblock / Settore Ospiti / Parcage Visiteurs / Sektor Gości) featuring
 * dense standing clusters, big flags, front-rail banners, two-sticks, and pyro.
 */
export const STRONG_AWAY_CURVA_COUNTRIES: ReadonlySet<string> = new Set([
  'GER', 'AUT', 'SUI', 'POL', 'ITA', 'FRA', 'TUR', 'GRE',
  'SWE', 'NOR', 'DEN', 'NED', 'BEL',
  'CZE', 'SVK', 'HUN', 'CRO', 'SRB', 'SVN', 'BIH',
  'ROU', 'BUL', 'UKR', 'RUS', 'ALB', 'MKD', 'MNE', 'KOS',
]);

/**
 * Countries with tightly organized, vocal away ultra curvas (drums, flags,
 * banners, dense jumping) without pyrotechnics.
 */
export const ORGANIZED_NO_PYRO_AWAY_COUNTRIES: ReadonlySet<string> = new Set([
  'JPN', 'KOR',
]);

/**
 * Countries with vocal traveling Away Ends (scarves, chanting, packed derby
 * ends) but traditionally without European two-stick banners or pyro.
 */
export const BRITISH_AWAY_END_COUNTRIES: ReadonlySet<string> = new Set([
  'ENG', 'WAL',
]);

/**
 * Countries with segregated moderate away pockets (smaller typical allocations
 * outside major derbies and giant clubs).
 */
export const MODERATE_AWAY_CURVA_COUNTRIES: ReadonlySet<string> = new Set([
  'ESP', 'POR', 'SCO', 'BRA', 'COL', 'ECU', 'MEX', 'CHI', 'URU', 'PER',
  'IDN', 'IND', 'BOL', 'PAR',
]);

/**
 * Countries where domestic league fixtures do NOT feature a traditional away curva
 * (Argentina's domestic "sin público visitante" ban; USA/Canada/Australia's vast
 * continental travel distances leaving tiny seated visitor pockets).
 */
export const NO_AWAY_CURVA_COUNTRIES: ReadonlySet<string> = new Set([
  'ARG', 'USA', 'CAN', 'AUS',
]);

export function resolveAwayCurvaCulture(
  hostCountry?: string | null,
  awayCountry?: string | null,
  worldCupActive?: boolean
): AwayCurvaCulture {
  if (worldCupActive) return 'strong_curva';

  const host = String(hostCountry || '').trim().toUpperCase();
  const away = String(awayCountry || '').trim().toUpperCase();

  // Cross-border / continental competitions (e.g. Champions League / Copa Libertadores away trips)
  // bring an active traveling block even when visiting a domestic-restricted league (like ARG).
  const isInternationalClubTrip = Boolean(host && away && host !== away);
  if (isInternationalClubTrip) {
    if (STRONG_AWAY_CURVA_COUNTRIES.has(away)) return 'strong_curva';
    if (ORGANIZED_NO_PYRO_AWAY_COUNTRIES.has(away)) return 'organized_no_pyro';
    if (BRITISH_AWAY_END_COUNTRIES.has(away)) return 'british_away';
    return 'moderate_curva';
  }

  const effective = host || away;
  if (!effective) return 'strong_curva';
  if (STRONG_AWAY_CURVA_COUNTRIES.has(effective)) return 'strong_curva';
  if (ORGANIZED_NO_PYRO_AWAY_COUNTRIES.has(effective)) return 'organized_no_pyro';
  if (BRITISH_AWAY_END_COUNTRIES.has(effective)) return 'british_away';
  if (MODERATE_AWAY_CURVA_COUNTRIES.has(effective)) return 'moderate_curva';
  if (NO_AWAY_CURVA_COUNTRIES.has(effective)) return 'no_away_curva';
  return 'moderate_curva';
}

/**
 * Computes the authentic Away Curva profile for the visiting team on matchday,
 * combining country football culture, league tier (1..11), visiting club stature
 * (big city club vs small-town/village vs reserve squad), derby intensity, and
 * matchday turnout.
 */
export function computeAwayCurvaProfile(
  input: AwayCurvaProfileInput
): AwayCurvaProfile {
  const isWC = Boolean(input.worldCupActive);
  if (isWC) {
    return {
      culture: 'strong_curva',
      sizeTier: 'big',
      hasAwayCurva: true,
      allowAwayStanding: true,
      spanFrac: 1.0,
      depthFrac: 1.0,
      turnoutScale: 1.0,
      maxAwayFlags: 5,
      maxAwayTwoSticks: 6,
      showFrontBanners: true,
      bannerWidthScale: 1.0,
      maxAwayPyro: 3,
      ultraChantIntensity: 1.0,
    };
  }

  const hostCode = String(input.hostCountry || '').trim().toUpperCase();
  const awayCode = String(input.awayClub?.country || '').trim().toUpperCase();
  const culture = resolveAwayCurvaCulture(hostCode, awayCode, false);

  const resolvedTier = Math.max(
    1,
    Math.min(
      11,
      Math.round(
        typeof input.tier === 'number' && Number.isFinite(input.tier)
          ? input.tier
          : typeof input.awayClub?.tier === 'number' && Number.isFinite(input.awayClub.tier)
          ? input.awayClub.tier
          : 3
      )
    )
  );
  const isDerby = Boolean(input.isDerby);
  const awayFill = Math.max(0, Math.min(1, input.awayEndFill ?? 0.65));

  // Resolve visiting club scale (reserve -> tiny, village/micro -> small, small_town -> compact, big city -> full)
  const awayClubScale = input.awayClub
    ? resolveClubCurvaScaleProfile({
        ...input.awayClub,
        country: awayCode || hostCode || input.awayClub.country,
        tier: input.awayClub.tier ?? resolvedTier,
      })
    : STANDARD_PROFILE;

  // 1. Countries without traditional domestic away curvas (ARG ban, USA/CAN/AUS continental travel)
  if (culture === 'no_away_curva') {
    const isArgDomestic = hostCode === 'ARG';
    // Argentine domestic matches have virtually no away fans; MLS/CAN/AUS use a compact corner guest pocket
    // whose turnout scales authentically with regional closeness (e.g. Toronto<->Montreal, Toronto<->New York, Cascadia)
    const prox = !isArgDomestic
      ? computeRegionalAwayProximity(
          input.homeClub
            ? { ...input.homeClub, country: input.homeClub.country || hostCode }
            : null,
          input.awayClub
            ? { ...input.awayClub, country: input.awayClub.country || awayCode || hostCode }
            : null
        )
      : null;
    const isRegionalLively = Boolean(
      !isArgDomestic && (isDerby || prox?.isRegionalClose || prox?.isPassionateCorridor)
    );
    const turnoutScale = isArgDomestic
      ? 0.10
      : prox?.known
      ? Number(
          Math.max(
            isDerby ? 0.88 : 0,
            prox.curvaDensityScale
          ).toFixed(2)
        )
      : isDerby
      ? 0.72
      : 0.42;
    return {
      culture,
      sizeTier: isArgDomestic ? 'none' : isRegionalLively ? 'small' : 'tiny',
      hasAwayCurva: false,
      allowAwayStanding: false,
      spanFrac: isArgDomestic ? 0.22 : isRegionalLively ? 0.96 : 0.42,
      depthFrac: isArgDomestic ? 0.26 : isRegionalLively ? 0.96 : 0.44,
      turnoutScale,
      maxAwayFlags: !isArgDomestic && (isDerby || prox?.isPassionateCorridor) ? 1 : 0,
      maxAwayTwoSticks: 0,
      showFrontBanners: isRegionalLively,
      bannerWidthScale: isRegionalLively ? 0.54 : 0.38,
      maxAwayPyro: 0,
      ultraChantIntensity: isArgDomestic ? 0.18 : isRegionalLively ? 0.56 : 0.28,
    };
  }

  // 2. Reserve / II / U23 / B visiting squads never bring an organized away ultra curva
  if (awayClubScale.category === 'reserve') {
    return {
      culture,
      sizeTier: 'tiny',
      hasAwayCurva: false,
      allowAwayStanding: false,
      spanFrac: 0.28,
      depthFrac: 0.34,
      turnoutScale: 0.28,
      maxAwayFlags: 0,
      maxAwayTwoSticks: 0,
      showFrontBanners: false,
      bannerWidthScale: 0.36,
      maxAwayPyro: 0,
      ultraChantIntensity: 0.30,
    };
  }

  // 3. Tier baseline for traveling away curva footprint (Tier 1 = full big curva -> Tier 11 = tiny grassroots pocket)
  const TIER_AWAY_BASE: Record<
    number,
    { span: number; depth: number; flags: number; twoSticks: number; pyro: number }
  > = {
    1:  { span: 0.96, depth: 0.94, flags: 5, twoSticks: 6, pyro: 3 },
    2:  { span: 0.90, depth: 0.88, flags: 4, twoSticks: 5, pyro: 2 },
    3:  { span: 0.78, depth: 0.78, flags: 3, twoSticks: 4, pyro: 2 },
    4:  { span: 0.66, depth: 0.68, flags: 3, twoSticks: 3, pyro: 1 },
    5:  { span: 0.56, depth: 0.58, flags: 2, twoSticks: 2, pyro: 1 },
    6:  { span: 0.48, depth: 0.52, flags: 2, twoSticks: 1, pyro: 0 },
    7:  { span: 0.42, depth: 0.46, flags: 1, twoSticks: 1, pyro: 0 },
    8:  { span: 0.36, depth: 0.42, flags: 1, twoSticks: 0, pyro: 0 },
    9:  { span: 0.32, depth: 0.38, flags: 1, twoSticks: 0, pyro: 0 },
    10: { span: 0.28, depth: 0.35, flags: 0, twoSticks: 0, pyro: 0 },
    11: { span: 0.24, depth: 0.32, flags: 0, twoSticks: 0, pyro: 0 },
  };
  const base = TIER_AWAY_BASE[resolvedTier];

  // Culture modifiers (Tier 1 top flights reliably fill their away allocations outside no_away_curva domestic bans)
  const cultureSpanMult =
    culture === 'strong_curva'
      ? 1.0
      : culture === 'organized_no_pyro'
      ? 0.96
      : culture === 'british_away'
      ? resolvedTier === 1
        ? 0.96
        : 0.92
      : resolvedTier === 1
      ? 0.86
      : 0.72; // moderate_curva (ESP/POR/SCO/LatAm)
  const cultureDepthMult =
    culture === 'strong_curva'
      ? 1.0
      : culture === 'organized_no_pyro'
      ? 0.95
      : culture === 'british_away'
      ? resolvedTier === 1
        ? 0.96
        : 0.92
      : resolvedTier === 1
      ? 0.88
      : 0.76;
  const cultureTurnoutMult =
    culture === 'strong_curva'
      ? 1.0
      : culture === 'organized_no_pyro'
      ? resolvedTier === 1
        ? 0.97
        : 0.92
      : culture === 'british_away'
      ? resolvedTier === 1
        ? 0.99
        : 0.95
      : resolvedTier === 1
      ? 0.92
      : 0.74;

  // Visiting club stature modifier (small-town / village clubs travel with compact pockets)
  const clubSpanMult =
    awayClubScale.category === 'micro'
      ? resolvedTier === 1
        ? 0.66
        : 0.48
      : awayClubScale.category === 'small_town'
      ? resolvedTier === 1
        ? 0.84
        : 0.72
      : 1.0;
  const clubDepthMult =
    awayClubScale.category === 'micro'
      ? resolvedTier === 1
        ? 0.72
        : 0.56
      : awayClubScale.category === 'small_town'
      ? resolvedTier === 1
        ? 0.88
        : 0.78
      : 1.0;
  const clubPropMult =
    awayClubScale.category === 'micro'
      ? 0.40
      : awayClubScale.category === 'small_town'
      ? 0.68
      : 1.0;

  // Visiting city population scale (catchmentEngine): bigger away cities bring visibly larger away blocks
  const cityScale = input.awayClub
    ? getAwayCityTurnoutScale({
        ...input.awayClub,
        country: awayCode || hostCode || input.awayClub.country,
        tier: input.awayClub.tier ?? resolvedTier,
      })
    : 1.0;
  const citySpanMult = Math.max(0.84, Math.min(1.10, 0.84 + (cityScale - 0.76) * 0.68));
  const cityDepthMult = Math.max(0.86, Math.min(1.08, 0.86 + (cityScale - 0.76) * 0.58));

  // Visiting club policy boost (noticeable when user plays AWAY with Ultras First!)
  const policyBoost =
    input.awayStadiumPolicy === 'ultras'
      ? 1.14
      : input.awayStadiumPolicy === 'commercial'
      ? 0.84
      : 1.0;

  // Derby surge (rivalries pack the away terrace!)
  const derbySpanBoost = isDerby ? 1.22 : 1.0;
  const derbyDepthBoost = isDerby ? 1.18 : 1.0;

  // Subtle boost for Scottish away ends (passionate Old Firm / Edinburgh / Aberdeen traveling blocks)
  const isScotland = hostCode === 'SCO' || awayCode === 'SCO';
  const scotlandBoost = isScotland ? 1.16 : 1.0;

  const spanFrac = Number(
    Math.max(
      0.22,
      Math.min(1.0, base.span * cultureSpanMult * clubSpanMult * citySpanMult * policyBoost * derbySpanBoost * scotlandBoost)
    ).toFixed(2)
  );
  const depthFrac = Number(
    Math.max(
      0.28,
      Math.min(1.0, base.depth * cultureDepthMult * clubDepthMult * cityDepthMult * policyBoost * derbyDepthBoost * scotlandBoost)
    ).toFixed(2)
  );

  // Size classification for clear semantic/visual scaling & telemetry
  const areaScore = spanFrac * depthFrac;
  let sizeTier: AwayCurvaSizeTier;
  if (areaScore >= 0.66) sizeTier = 'big';
  else if (areaScore >= 0.38) sizeTier = 'medium';
  else if (areaScore >= 0.16) sizeTier = 'small';
  else sizeTier = 'tiny';

  // Organized away curva applies when culture supports it and the traveling group isn't tiny
  const hasAwayCurva =
    (culture === 'strong_curva' || culture === 'organized_no_pyro')
      ? sizeTier !== 'tiny' || isDerby
      : culture === 'moderate_curva'
      ? sizeTier === 'big' || sizeTier === 'medium' || isDerby
      : culture === 'british_away'
      ? sizeTier === 'big' || sizeTier === 'medium' || isDerby
      : false;

  // Shoulder-to-shoulder standing away terrace:
  // - Countries with permanent standing away terraces (Germany, Austria, Switzerland, Poland,
  //   Benelux, Nordics, Central/Eastern Europe, Turkey, France) ALWAYS stand in the Gästeblock
  // - Strong European/Balkan/Turkish away curvas & JPN organized away curves stand tightly whenever present
  // - Moderate (SCO/LatAm/POR) stands on big/medium trips or derbies
  // - British away ends stand tightly in lower tiers (Tier 3+) or big derbies (top-flight PL is mostly seated/safe-standing mix)
  const hostAlwaysStandingAway = isAwaySectionAlwaysStanding(hostCode);
  const allowAwayStanding = hostAlwaysStandingAway
    ? awayFill > 0.01
    : culture === 'strong_curva' || culture === 'organized_no_pyro'
    ? awayFill >= 0.14 && (sizeTier !== 'tiny' || isDerby)
    : culture === 'moderate_curva'
    ? awayFill >= 0.24 && (sizeTier === 'big' || isDerby || (isScotland && sizeTier === 'medium'))
    : culture === 'british_away'
    ? awayFill >= 0.28 && (isDerby || resolvedTier >= 3)
    : false;

  // Away waving flags (0..5)
  let rawFlags = base.flags * clubPropMult * (input.awayStadiumPolicy === 'ultras' ? 1.2 : 1.0) + (isDerby ? 1 : 0);
  if (culture === 'british_away') rawFlags *= 0.42;
  else if (culture === 'moderate_curva') rawFlags *= 0.68;
  const maxAwayFlags = Math.max(
    hasAwayCurva && awayClubScale.category === 'standard' && resolvedTier <= 6 ? 1 : 0,
    Math.min(5, Math.round(rawFlags))
  );

  // Away two-stick banners ("Doppelhalter", 0..6): authentic to European strong_curva & JPN
  let maxAwayTwoSticks = 0;
  if (culture === 'strong_curva' || culture === 'organized_no_pyro') {
    const rawTwo =
      base.twoSticks * clubPropMult * (input.awayStadiumPolicy === 'ultras' ? 1.2 : 1.0) +
      (isDerby ? 1 : 0);
    maxAwayTwoSticks = Math.max(0, Math.min(6, Math.round(rawTwo)));
  } else if (culture === 'moderate_curva' && (isDerby || sizeTier === 'big')) {
    maxAwayTwoSticks = Math.max(0, Math.min(2, Math.round(base.twoSticks * 0.35 * clubPropMult)));
  }

  // Away pyro (0..3): strictly forbidden in JPN, ENG, WAL; scaled by tier, club size & derby elsewhere
  let maxAwayPyro = 0;
  if (culture === 'strong_curva') {
    const rawPyro = base.pyro * clubPropMult + (isDerby && resolvedTier <= 6 ? 1 : 0);
    maxAwayPyro = awayClubScale.category === 'micro' && !isDerby
      ? 0
      : Math.max(0, Math.min(3, Math.round(rawPyro)));
  } else if (culture === 'moderate_curva') {
    const rawPyro = (base.pyro * 0.55) * clubPropMult + (isDerby && resolvedTier <= 4 ? 1 : 0);
    maxAwayPyro = awayClubScale.category === 'standard' && (resolvedTier <= 2 || isDerby)
      ? Math.max(0, Math.min(2, Math.round(rawPyro)))
      : 0;
  }

  const showFrontBanners =
    hasAwayCurva || maxAwayFlags > 0 || (sizeTier !== 'tiny' && awayFill >= 0.16);
  const bannerWidthScale = Number(
    Math.max(0.38, Math.min(1.0, 0.26 + spanFrac * 0.74)).toFixed(2)
  );

  const turnoutScale = Number(
    Math.max(
      resolvedTier === 1 ? 0.76 : 0.32,
      Math.min(
        1.0,
        cultureTurnoutMult *
          (awayClubScale.category === 'micro'
            ? resolvedTier === 1
              ? 0.84
              : 0.68
            : awayClubScale.category === 'small_town'
            ? resolvedTier === 1
              ? 0.93
              : 0.86
            : 1.0) *
          Math.max(0.82, Math.min(1.12, cityScale)) *
          (isDerby ? 1.18 : 1.0)
      )
    ).toFixed(2)
  );

  const ultraChantIntensity = Number(
    Math.max(
      0.35,
      Math.min(
        1.0,
        (culture === 'strong_curva'
          ? 0.92
          : culture === 'organized_no_pyro'
          ? 0.88
          : culture === 'british_away'
          ? 0.78
          : 0.70) *
          (sizeTier === 'big' ? 1.08 : sizeTier === 'medium' ? 0.96 : sizeTier === 'small' ? 0.82 : 0.62) *
          (isDerby ? 1.12 : 1.0)
      )
    ).toFixed(2)
  );

  return {
    culture,
    sizeTier,
    hasAwayCurva,
    allowAwayStanding,
    spanFrac,
    depthFrac,
    turnoutScale,
    maxAwayFlags,
    maxAwayTwoSticks,
    showFrontBanners,
    bannerWidthScale,
    maxAwayPyro,
    ultraChantIntensity,
  };
}

/**
 * Countries where domestic league fixtures do NOT feature a configurable 5%-15%
 * visiting away section (Argentina's domestic away-fan ban; USA/Canada/Australia
 * continental travel leagues without European-style segregated away blocks).
 */
export const NO_AWAY_ALLOCATION_COUNTRIES: ReadonlySet<string> = new Set([
  'ARG',
  'USA',
  'CAN',
  'AUS',
]);

/**
 * Countries where the visiting Away Section (Gästeblock / Stehplatz) is
 * architecturally safe-standing terracing by default (no plastic bucket seats,
 * stepped concrete risers & steel crush-barrier rails regardless of Home Curva mode).
 */
export const AWAY_ALWAYS_STANDING_COUNTRIES: ReadonlySet<string> = new Set([
  'GER',
  'AUT',
  'SUI',
  'NED',
  'BEL',
  'FRA',
  'POL',
  'SWE',
  'NOR',
  'DEN',
  'CZE',
  'SVK',
  'HUN',
  'CRO',
  'SRB',
  'SVN',
  'BIH',
  'ROU',
  'BUL',
  'GRE',
  'TUR',
  'UKR',
  'RUS',
  'ALB',
  'MKD',
  'MNE',
  'KOS',
]);

export function isAwaySectionAlwaysStanding(country?: string | null): boolean {
  const code = String(country || '').trim().toUpperCase();
  if (!code) return false;
  return AWAY_ALWAYS_STANDING_COUNTRIES.has(code);
}

/**
 * Countries with iconic massive Ultras/Curva terraces (up to 30% of stadium capacity,
 * e.g. Dortmund Südtribüne, Boca La 12, Serie A Curvas, Turkish/Greek/Balkan/Polish ends).
 */
export const HIGH_CAP_ULTRAS_COUNTRIES: ReadonlySet<string> = new Set([
  'GER',
  'ARG',
  'TUR',
  'GRE',
  'POL',
  'ITA',
  'SRB',
  'CRO',
  'AUT',
  'SWE',
]);

/**
 * Countries with active organized Ultras / Torcida / Barra / J-League curving cultures
 * (up to 25% of stadium capacity).
 */
export const STANDARD_CAP_ULTRAS_COUNTRIES: ReadonlySet<string> = new Set([
  'FRA',
  'SUI',
  'NED',
  'BEL',
  'NOR',
  'DEN',
  'CZE',
  'SVK',
  'HUN',
  'ROU',
  'BUL',
  'SVN',
  'BIH',
  'UKR',
  'RUS',
  'ALB',
  'MKD',
  'MNE',
  'BLR',
  'MDA',
  'LTU',
  'LVA',
  'EST',
  'KOS',
  'BRA',
  'MEX',
  'COL',
  'CHI',
  'URU',
  'PER',
  'ECU',
  'BOL',
  'PAR',
  'JPN',
  'KOR',
  'IDN',
  'IND',
]);

/**
 * Countries with regulated Grada de Animación / singing-end ultras blocks (up to 20%).
 */
export const MODERATE_CAP_ULTRAS_COUNTRIES: ReadonlySet<string> = new Set([
  'ESP',
  'POR',
  'SCO',
]);

export interface StadiumFanAllocationPolicy {
  country: string;
  awaySectionAllowed: boolean;
  awayAlwaysStanding: boolean;
  awayMinPct: number;
  awayMaxPct: number;
  awayDefaultPct: number;
  ultrasAllocationAllowed: boolean;
  ultrasMinPct: number;
  ultrasMaxPct: number;
  ultrasDefaultPct: number;
  awayCultureNote: string;
  ultrasCultureNote: string;
}

export function getStadiumFanAllocationPolicy(
  country?: string | null
): StadiumFanAllocationPolicy {
  const code = String(country || 'GER').trim().toUpperCase() || 'GER';

  const awaySectionAllowed = !NO_AWAY_ALLOCATION_COUNTRIES.has(code);
  const awayAlwaysStanding = awaySectionAllowed && isAwaySectionAlwaysStanding(code);
  const awayDefaultPct = !awaySectionAllowed
    ? code === 'ARG'
      ? 2
      : 3
    : code === 'ESP' ||
      code === 'POR' ||
      code === 'BRA' ||
      code === 'MEX' ||
      code === 'COL' ||
      code === 'CHI' ||
      code === 'URU' ||
      code === 'PER' ||
      code === 'ECU' ||
      code === 'BOL' ||
      code === 'PAR' ||
      code === 'JPN' ||
      code === 'KOR' ||
      code === 'IDN' ||
      code === 'IND'
    ? 8
    : 10;

  let ultrasAllocationAllowed = false;
  let ultrasMaxPct = 20;
  let ultrasDefaultPct = 12;

  if (HIGH_CAP_ULTRAS_COUNTRIES.has(code)) {
    ultrasAllocationAllowed = true;
    ultrasMaxPct = 30;
    ultrasDefaultPct = 18;
  } else if (STANDARD_CAP_ULTRAS_COUNTRIES.has(code)) {
    ultrasAllocationAllowed = true;
    ultrasMaxPct = 25;
    ultrasDefaultPct = 15;
  } else if (MODERATE_CAP_ULTRAS_COUNTRIES.has(code)) {
    ultrasAllocationAllowed = true;
    ultrasMaxPct = 20;
    ultrasDefaultPct = 12;
  }

  const awayCultureNote = !awaySectionAllowed
    ? code === 'ARG'
      ? 'Domestic away allocations are restricted in Argentina.'
      : 'Compact guest pocket for traveling supporters; home fans fill the rest of the stand.'
    : awayAlwaysStanding
    ? 'Safe-standing away terrace (5%–15% of bowl capacity).'
    : 'Dictate how much of the bowl goes to visiting supporters (5%–15%).';

  const ultrasCultureNote = !ultrasAllocationAllowed
    ? code === 'ENG' || code === 'WAL'
      ? 'Traditional British all-seater / singing-end culture (no continental ultras terrace scaler).'
      : 'Continental ultras end allocation is not applicable in this country.'
    : `Scale the dedicated Home Curva ultras block up to ${ultrasMaxPct}% of capacity.`;

  return {
    country: code,
    awaySectionAllowed,
    awayAlwaysStanding,
    awayMinPct: 5,
    awayMaxPct: 15,
    awayDefaultPct,
    ultrasAllocationAllowed,
    ultrasMinPct: 5,
    ultrasMaxPct,
    ultrasDefaultPct,
    awayCultureNote,
    ultrasCultureNote,
  };
}

export function resolveAwaySectionAllocationPct(
  explicitPct: number | undefined | null,
  country?: string | null
): number {
  const policy = getStadiumFanAllocationPolicy(country);
  if (!policy.awaySectionAllowed) return policy.awayDefaultPct;
  if (typeof explicitPct !== 'number' || !Number.isFinite(explicitPct)) {
    return policy.awayDefaultPct;
  }
  return Math.max(policy.awayMinPct, Math.min(policy.awayMaxPct, Math.round(explicitPct)));
}

export function resolveUltrasSectionAllocationPct(
  explicitPct: number | undefined | null,
  country?: string | null
): number {
  const policy = getStadiumFanAllocationPolicy(country);
  if (!policy.ultrasAllocationAllowed) return policy.ultrasDefaultPct;
  if (typeof explicitPct !== 'number' || !Number.isFinite(explicitPct)) {
    return policy.ultrasDefaultPct;
  }
  return Math.max(policy.ultrasMinPct, Math.min(policy.ultrasMaxPct, Math.round(explicitPct)));
}

export interface AwaySectionGeometryScale {
  /** Normalized 0..1 slider fraction across 5%..15% */
  norm: number;
  /** Rectangular East Goal Stand corner cf upper bound (0.09 at 1.5% .. 0.154 at 3% .. 0.24 at 5% .. 0.38 at 10% .. 0.52 at 15%) */
  endEndCf: number;
  /** Rectangular North stand cf threshold where AwayEnd begins (0.90 at 5% .. 0.80 at 10% .. 0.62 at 15%) */
  sidelineStartCf: number;
  /** Oval bowl away-sector half cosine width (0.11 at 5% .. 0.21 at 10% .. 0.32 at 15%) */
  ovalHalfCos: number;
  /** Oval bowl sinT ceiling for away sector (-0.60 at 5% .. -0.50 at 10% .. -0.32 at 15%) */
  ovalSinLimit: number;
  /** True for compact 5%-7% allocations: occupies lower tier only on multi-tier bowls */
  isLowerTierOnly: boolean;
  /** Front-rail away banner width multiplier (0.72..1.30) */
  bannerWidthMult: number;
  /** Away curva span multiplier (0.78..1.24) */
  spanMult: number;
}

export function computeAwaySectionGeometryScale(
  awayPct?: number | null
): AwaySectionGeometryScale {
  const pct =
    typeof awayPct === 'number' && Number.isFinite(awayPct)
      ? Math.max(1.5, Math.min(15, awayPct))
      : 10;
  const norm = Math.max(0, Math.min(1, (pct - 5) / 10));
  const compactT = pct < 5 ? Math.max(0, Math.min(1, (pct - 1.5) / 3.5)) : 1;

  const endEndCf =
    pct < 5
      ? 0.09 + compactT * 0.15
      : Math.max(0.22, Math.min(0.56, 0.24 + norm * 0.28));
  const sidelineStartCf =
    pct < 5
      ? 0.955 - compactT * 0.055
      : pct <= 10
      ? 0.90 - ((pct - 5) / 5) * 0.10
      : 0.80 - ((pct - 10) / 5) * 0.18;
  const ovalHalfCos =
    pct < 5
      ? 0.045 + compactT * 0.065
      : pct <= 10
      ? 0.11 + ((pct - 5) / 5) * 0.10
      : 0.21 + ((pct - 10) / 5) * 0.11;
  const ovalSinLimit =
    pct < 5
      ? -0.66 + compactT * 0.06
      : pct <= 10
      ? -0.60 + ((pct - 5) / 5) * 0.10
      : -0.50 + ((pct - 10) / 5) * 0.18;
  const isLowerTierOnly = pct <= 7;
  const bannerWidthMult =
    pct < 5
      ? Number((0.46 + compactT * 0.26).toFixed(3))
      : Number((0.72 + norm * 0.58).toFixed(3));
  const spanMult =
    pct < 5
      ? Number((0.48 + compactT * 0.30).toFixed(3))
      : Number((0.78 + norm * 0.46).toFixed(3));
  return {
    norm,
    endEndCf: Number(endEndCf.toFixed(4)),
    sidelineStartCf: Number(sidelineStartCf.toFixed(4)),
    ovalHalfCos: Number(ovalHalfCos.toFixed(4)),
    ovalSinLimit: Number(ovalSinLimit.toFixed(4)),
    isLowerTierOnly,
    bannerWidthMult,
    spanMult,
  };
}

export interface UltrasAllocationScaleMultiplier {
  spanMult: number;
  depthMult: number;
  propMult: number;
  isMaxWall: boolean;
}

export function computeUltrasAllocationScaleMultiplier(
  ultrasPct?: number | null,
  country?: string | null
): UltrasAllocationScaleMultiplier {
  if (typeof ultrasPct !== 'number' || !Number.isFinite(ultrasPct)) {
    return { spanMult: 1, depthMult: 1, propMult: 1, isMaxWall: false };
  }
  const policy = getStadiumFanAllocationPolicy(country);
  if (!policy.ultrasAllocationAllowed) {
    return { spanMult: 1, depthMult: 1, propMult: 1, isMaxWall: false };
  }
  const clamped = Math.max(policy.ultrasMinPct, Math.min(policy.ultrasMaxPct, ultrasPct));
  const range = Math.max(1, policy.ultrasMaxPct - policy.ultrasMinPct);
  const norm = (clamped - policy.ultrasMinPct) / range;
  const defNorm = (policy.ultrasDefaultPct - policy.ultrasMinPct) / range;

  let spanMult: number;
  let depthMult: number;
  let propMult: number;
  if (norm <= defNorm) {
    const t = defNorm > 0 ? norm / defNorm : 1;
    spanMult = 0.40 + t * 0.60;
    depthMult = 0.50 + t * 0.50;
    propMult = 0.45 + t * 0.55;
  } else {
    const t = 1 - defNorm > 0 ? (norm - defNorm) / (1 - defNorm) : 0;
    spanMult = 1.0 + t * 0.48;
    depthMult = 1.0 + t * 0.36;
    propMult = 1.0 + t * 0.35;
  }
  return {
    spanMult: Number(spanMult.toFixed(3)),
    depthMult: Number(depthMult.toFixed(3)),
    propMult: Number(propMult.toFixed(3)),
    isMaxWall: norm >= 0.88,
  };
}

export function describeAwayAllocationEffect(awayPct: number): {
  badge: string;
  effectText: string;
} {
  if (awayPct <= 6) {
    return {
      badge: 'Tight Cage',
      effectText: 'Max home-crowd share · minimal visiting support',
    };
  }
  if (awayPct >= 13) {
    return {
      badge: 'Expanded End',
      effectText: 'Electric derby noise · higher visiting ticket demand',
    };
  }
  return {
    badge: 'League Standard',
    effectText: 'Balanced home advantage & visiting-fan allocation',
  };
}

export function describeUltrasAllocationEffect(
  ultrasPct: number,
  maxPct: number
): {
  badge: string;
  effectText: string;
} {
  const ratio = maxPct > 5 ? (ultrasPct - 5) / (maxPct - 5) : 0.5;
  if (ratio <= 0.25) {
    return {
      badge: 'Compact Core',
      effectText: 'More premium seated blocks · quieter home end',
    };
  }
  if (ratio >= 0.8) {
    return {
      badge: 'Full Wall',
      effectText: 'Peak home-end roar, flags & banners · lower seat yield',
    };
  }
  return {
    badge: 'Balanced Curva',
    effectText: 'Authentic home atmosphere without crowding out seated fans',
  };
}

/**
 * US and Canada stadiums disperse crowds organically across the bowl rather than
 * packing midfield center lines + behind-the-goal ultras first.
 */
export const NORTH_AMERICA_DISPERSED_CROWD_COUNTRIES: ReadonlySet<string> = new Set([
  'USA',
  'CAN',
]);

export function isNorthAmericaDispersedCrowdCountry(country?: string | null): boolean {
  const code = String(country || '').trim().toUpperCase();
  return NORTH_AMERICA_DISPERSED_CROWD_COUNTRIES.has(code);
}

/**
 * Global mega-stadium super clubs (top-flight giants) run open/stewarded away
 * allocations without hard floor-to-roof glass cages, letting visiting fans
 * disperse organically with slight boundary overage.
 */
export function isBiggerSuperClubForOpenAway(params: {
  tier?: number | null;
  capacity?: number | null;
  ovr?: number | null;
}): boolean {
  const tier = Number(params.tier ?? 3);
  if (tier > 1) return false;
  const capacity = Number(params.capacity ?? 0);
  const ovr = Number(params.ovr ?? 0);
  return capacity >= 58000 || ovr >= 88;
}

/**
 * Away sectors are always fully boxed in with glass sides when domestic away
 * allocations apply, except for neutral World Cup fixtures and bigger super clubs.
 */
export function hasGlassBoxedAwaySection(params: {
  country?: string | null;
  tier?: number | null;
  capacity?: number | null;
  ovr?: number | null;
  worldCupActive?: boolean;
  awaySectionAllowed?: boolean;
}): boolean {
  if (params.worldCupActive) return false;
  const allowed =
    params.awaySectionAllowed !== undefined
      ? params.awaySectionAllowed
      : getStadiumFanAllocationPolicy(params.country).awaySectionAllowed;
  if (!allowed) return false;
  if (isBiggerSuperClubForOpenAway(params)) return false;
  return true;
}
