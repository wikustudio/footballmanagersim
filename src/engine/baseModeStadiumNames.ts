/**
 * Deterministic, trademark-free regional & tier-flavored generic stadium naming resolver
 * used when Real-Name Mod is OFF (or when a club has no specific real-world venue entry).
 *
 * Strict guarantees:
 * - Zero real-world stadium names or sponsor trademarks.
 * - Deterministic per `(club.id, club.country, club.tier)` so the same club always displays
 *   the same authentic lower-league venue name across matches, 3D views, and cards.
 * - Tier-authentic flavor: lower tiers sound municipal/local (Recreation Ground, Sportplatz,
 *   Campo Municipal, Stade Municipal, Community Park), while higher tiers sound grander.
 */

interface RegionalTemplates {
  top: readonly string[];
  mid: readonly string[];
  lower: readonly string[];
}

const REGIONAL_STADIUM_TEMPLATES: Readonly<Record<string, RegionalTemplates>> = {
  GER: {
    top: ['{city} Arena', '{city} Stadion', '{city} Park'],
    mid: ['Stadion {city}', '{city} Sportpark', 'Arena am {city}'],
    lower: ['Sportplatz {city}', 'Bezirkssportanlage {city}', 'Waldstadion {city}', 'Gemeindesportplatz {city}'],
  },
  ENG: {
    top: ['{city} Stadium', '{city} Arena', '{city} Ground'],
    mid: ['{city} Road', '{city} Park', 'New {city} Ground'],
    lower: ['{city} Recreation Ground', '{city} Lane', 'Old {city} Meadow', '{city} Community Ground'],
  },
  ITA: {
    top: ['Stadio {city}', 'Arena {city}', 'Stadio Città di {city}'],
    mid: ['Stadio Comunale {city}', 'Stadio dei {city}', 'Nuovo Stadio {city}'],
    lower: ['Campo Sportivo {city}', 'Stadio Comunale di {city}', 'Impianto Comunale {city}'],
  },
  ESP: {
    top: ['Estadio {city}', 'Estadio Ciudad de {city}', 'Nuevo Estadio {city}'],
    mid: ['Estadio Municipal {city}', 'Nuevo {city}', 'Campo Municipal de {city}'],
    lower: ['Campo de Fútbol {city}', 'Polideportivo {city}', 'Municipal de {city}'],
  },
  FRA: {
    top: ['Stade de {city}', 'Grand Stade {city}', '{city} Métropole Arena'],
    mid: ['Stade Municipal de {city}', 'Parc des Sports {city}', 'Stade {city}'],
    lower: ['Complexe Sportif {city}', 'Stade de la Commune de {city}', 'Terrain Honneur {city}'],
  },
  POR: {
    top: ['Estádio de {city}', 'Estádio Cidade de {city}', 'Arena de {city}'],
    mid: ['Estádio Municipal de {city}', 'Estádio Dr. {city}', 'Complexo Desportivo {city}'],
    lower: ['Campo de Jogos de {city}', 'Parque Desportivo {city}', 'Estádio da Vila de {city}'],
  },
  USA: {
    top: ['{city} Stadium', '{city} Soccer Park', '{city} Arena'],
    mid: ['{city} Field', '{city} Athletic Complex', '{city} Commons'],
    lower: ['{city} Community Park', '{city} Memorial Field', '{city} Municipal Stadium', '{city} Sports Complex'],
  },
  TUR: {
    top: ['{city} Stadyumu', '{city} Arena', 'Yeni {city} Stadyumu'],
    mid: ['{city} Şehir Stadyumu', '{city} İlçe Stadyumu', '{city} Spor Kompleksi'],
    lower: ['{city} Belediye Stadyumu', '{city} Sentetik Sahası', '{city} Stadı'],
  },
  NED: {
    top: ['{city} Stadion', '{city} Arena', 'Nieuw {city}'],
    mid: ['Sportpark {city}', 'Gemeentelijk Stadion {city}', '{city} Park'],
    lower: ['Sportpark De {city}', 'Sportcomplex {city}', 'Gemeentelijk Sportpark {city}'],
  },
  BEL: {
    top: ['{city} Stadion', 'Stade de {city}', 'Arena {city}'],
    mid: ['Gemeentelijk Stadion {city}', 'Stade Communal {city}', 'Sportcentrum {city}'],
    lower: ['Sportcomplex {city}', 'Terrein {city}', 'Stade de la Ville de {city}'],
  },
  SCO: {
    top: ['{city} Park', '{city} Stadium', 'New {city} Park'],
    mid: ['{city} Recreation Park', 'Old {city} Ground', '{city} Town Park'],
    lower: ['{city} Public Park', '{city} Links Ground', '{city} Community Park'],
  },
  AUT: {
    top: ['{city} Arena', '{city} Stadion', 'Stadion {city}'],
    mid: ['Sportzentrum {city}', 'Waldstadion {city}', 'Alpenstadion {city}'],
    lower: ['Sportplatz {city}', 'Gemeindesportplatz {city}', 'Arena {city}'],
  },
  SUI: {
    top: ['{city} Arena', 'Stade de {city}', 'Stadion {city}'],
    mid: ['Sportanlage {city}', 'Parc des Sports {city}', 'Stadio {city}'],
    lower: ['Sportplatz {city}', 'Terrain Municipal {city}', 'Gemeindeplatz {city}'],
  },
  POL: {
    top: ['Stadion {city}', 'Arena {city}', 'Stadion Miejski {city}'],
    mid: ['Stadion Miejski w {city}', 'Obiekt Sportowy {city}', 'Ośrodek Sportu {city}'],
    lower: ['Boisko Miejskie {city}', 'Stadion Gminny {city}', 'Kompleks Sportowy {city}'],
  },
  BRA: {
    top: ['Estádio {city}', 'Arena {city}', 'Estádio Municipal {city}'],
    mid: ['Estádio Estadual {city}', 'Vila de {city}', 'Arena da Cidade {city}'],
    lower: ['Estádio do Bairro {city}', 'Campo Municipal {city}', 'Praça de Esportes {city}'],
  },
  ARG: {
    top: ['Estadio {city}', 'Estadio Ciudad de {city}', 'Estadio Nuevo {city}'],
    mid: ['Estadio Municipal {city}', 'Coliseo de {city}', 'Estadio del Club {city}'],
    lower: ['Cancha de {city}', 'Predio Deportivo {city}', 'Estadio Vecinal {city}'],
  },
  MEX: {
    top: ['Estadio {city}', 'Estadio Ciudad {city}', 'Arena {city}'],
    mid: ['Estadio Olímpico {city}', 'Estadio Municipal {city}', 'Estadio Metropolitano {city}'],
    lower: ['Unidad Deportiva {city}', 'Campo Municipal {city}', 'Estadio Local {city}'],
  },
  JPN: {
    top: ['{city} Stadium', '{city} Dome', '{city} Football Arena'],
    mid: ['{city} Athletic Stadium', '{city} Municipal Stadium', '{city} Park Stadium'],
    lower: ['{city} Ground', '{city} Sports Field', '{city} Prefectural Field'],
  },
  KOR: {
    top: ['{city} Stadium', '{city} World Cup Ground', '{city} Arena'],
    mid: ['{city} Civic Stadium', '{city} Complex Stadium', '{city} Football Park'],
    lower: ['{city} Public Field', '{city} Sports Park', '{city} Municipal Ground'],
  },
  AUS: {
    top: ['{city} Stadium', '{city} Rectangular Ground', '{city} Arena'],
    mid: ['{city} Sportsground', '{city} Oval', '{city} Showground'],
    lower: ['{city} Recreation Reserve', '{city} Memorial Park', '{city} District Ground'],
  },
  CAN: {
    top: ['{city} Stadium', '{city} Place', '{city} Soccer Field'],
    mid: ['{city} Civic Field', '{city} Athletic Park', '{city} Centre'],
    lower: ['{city} Community Field', '{city} Park', '{city} Municipal Turf'],
  },
};

const FALLBACK_TEMPLATES: RegionalTemplates = {
  top: ['{city} Arena', '{city} Stadium'],
  mid: ['{city} City Ground', '{city} Municipal Stadium'],
  lower: ['{city} Municipal Ground', '{city} Sports Park'],
};

function cleanBaseCityLabel(rawName: string): string {
  const cleaned = rawName
    .replace(
      /^(FC|1\.\s*FC|SC|SV|VfB|VfL|TSG|RB|SG|TuS|SSV|FSV|BV|BSV|Borussia|Eintracht|Fortuna|SpVgg|Real|Club|CF|CD|CDU|UD|SD|AD|UE|CE|CA|RC|AC|AS|SS|US|USD|SSD|ASD|ACR|SEF|UC|LR|Olympique|Stade|Sporting|C\.F\.\s*Os|CF\s*Os|S\.C\.|F\.C\.|C\.D\.|A\.D\.|U\.D\.|S\.U\.|G\.D\.|G\.C\.|G\.S\.|A\.C\.|C\.R\.C\.|K\.|KVK|KVV|KSK|KFC|R\.|RCS|RUS|URSL|VV|AFC|HHC|RKAV|ACV|ADO|FCN|FCSR|SR|ASC|IC|SAS|GOAL|SK|FK)\s+/i,
      ''
    )
    .replace(/\s+(FC|SC|SV|CF|CD|UD|SD|AD|AFC|AC|SC|SK|FK|United|City|Town|Athletic|Rovers|Wanderers|County|Albion|Borough|Calcio|Sport|Club|Football|Soccer|19\d\d|18\d\d|20\d\d|01|04|05|07|09|18|43)$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || rawName.trim() || 'Municipal';
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Generates a deterministic, trademark-free, regionally flavored stadium name
 * scaled to the club's country and league tier.
 */
export function resolveBaseModeStadiumName(params: {
  clubId?: number;
  clubName: string;
  country?: string;
  tier?: number;
}): string {
  const cc = (params.country || 'GER').toUpperCase();
  const tier = Math.max(1, params.tier || 1);
  const templates = REGIONAL_STADIUM_TEMPLATES[cc] || FALLBACK_TEMPLATES;
  const bucket = tier <= 1 ? templates.top : tier === 2 ? templates.mid : templates.lower;
  const idx = deterministicHash(`${cc}:${params.clubId ?? params.clubName}:${tier}`) % bucket.length;
  const city = cleanBaseCityLabel(params.clubName);
  return bucket[idx].replace('{city}', city);
}
