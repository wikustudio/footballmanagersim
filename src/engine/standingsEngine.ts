import { Club, GameState, MatchdayOutcome, PendingSeasonState, TableRow } from '../types';
import {
  COUNTRIES,
  getCreditLimit,
  getLeagueInfo,
  getMaxTier,
  getMinAllowedTierForReserve,
  isReserveClub,
} from '../data/gameConstants';
import { ALL_CLUBS } from '../data/clubsData';
import { getBaseModClubs, REAL_CLUB_ALIASES, simplifyClubName } from './moddingEngine';
import { evaluateSeasonDebtSanctions } from './financialHealthEngine';
import { getRegion, getRegionalQualificationLegend } from '../utils/regionHelpers';
import { isClosedTopFlight, isPromotionBlockedIntoClosedTopFlight } from './macroRealismEngine';

export interface LiveStandingsRow extends TableRow {
  isPromotionZone?: boolean;
  isRelegationZone?: boolean;
}

export type SeasonArchetype =
  | 'tight_title_race'
  | 'two_horse_duel'
  | 'runaway_breakaway'
  | 'chaotic_parity'
  | 'balanced_classic';

export type PeerPacingProfile =
  | 'early_breakaway'
  | 'slow_starter_surge'
  | 'streaky_rollercoaster'
  | 'steady_pace';

const ARCHETYPE_BASE_CURVES: Record<SeasonArchetype, Record<number, number>> = {
  tight_title_race: {
    1: 77, 2: 76, 3: 74, 4: 68, 5: 61, 6: 56,
    7: 51, 8: 47, 9: 44, 10: 41, 11: 39, 12: 37,
    13: 34, 14: 32, 15: 30, 16: 28, 17: 24, 18: 18,
  },
  two_horse_duel: {
    1: 85, 2: 83, 3: 68, 4: 62, 5: 56, 6: 52,
    7: 48, 8: 45, 9: 42, 10: 40, 11: 37, 12: 35,
    13: 32, 14: 29, 15: 27, 16: 24, 17: 20, 18: 15,
  },
  runaway_breakaway: {
    1: 88, 2: 74, 3: 68, 4: 62, 5: 56, 6: 51,
    7: 47, 8: 44, 9: 41, 10: 38, 11: 36, 12: 34,
    13: 31, 14: 28, 15: 25, 16: 22, 17: 18, 18: 13,
  },
  chaotic_parity: {
    1: 70, 2: 68, 3: 66, 4: 64, 5: 60, 6: 57,
    7: 53, 8: 50, 9: 47, 10: 45, 11: 42, 12: 40,
    13: 38, 14: 35, 15: 33, 16: 31, 17: 27, 18: 22,
  },
  balanced_classic: {
    1: 80, 2: 74, 3: 66, 4: 60, 5: 54, 6: 50,
    7: 46, 8: 43, 9: 41, 10: 39, 11: 36, 12: 34,
    13: 31, 14: 29, 15: 27, 16: 24, 17: 20, 18: 16,
  },
};

const DEFAULT_MD34_CURVE: Record<number, number> = ARCHETYPE_BASE_CURVES.balanced_classic;

/**
 * Deterministically assigns an authentic football season narrative archetype per (year, country, tier)
 * so every division organically varies between photo-finish title races, two-horse duels,
 * runaway champions, chaotic parity promotion scraps, and classic balanced campaigns.
 */
export const getSeasonArchetype = (
  year: number,
  country: string,
  tier: number
): SeasonArchetype => {
  const roll = deterministicHash(`season-archetype-${year}-${country}-${tier}`);
  if (tier === 1) {
    if (roll < 0.25) return 'tight_title_race';
    if (roll < 0.48) return 'two_horse_duel';
    if (roll < 0.68) return 'runaway_breakaway';
    if (roll < 0.84) return 'chaotic_parity';
    return 'balanced_classic';
  }
  // Lower tiers naturally lean slightly more toward chaotic parity & multi-club promotion scrambles
  if (roll < 0.30) return 'chaotic_parity';
  if (roll < 0.56) return 'tight_title_race';
  if (roll < 0.72) return 'two_horse_duel';
  if (roll < 0.86) return 'runaway_breakaway';
  return 'balanced_classic';
};

/**
 * Builds a deterministic 18-position MD 34 points curve for a specific season, country, and tier.
 * Allows natural point ties (GD tiebreakers) and varied relegation battles / runaway leads.
 */
export const buildSeasonArchetypeCurve = (
  year: number,
  country: string,
  tier: number,
  forcedArchetype?: SeasonArchetype
): { archetype: SeasonArchetype; curve: Record<number, number> } => {
  const archetype = forcedArchetype ?? getSeasonArchetype(year, country, tier);
  const base = ARCHETYPE_BASE_CURVES[archetype] || DEFAULT_MD34_CURVE;
  const curve: Record<number, number> = {};

  const relegScrapRoll = deterministicHash(`rel-profile-${year}-${country}-${tier}`);
  const isFierceRelegScrap = relegScrapRoll < 0.28;
  const isCellarCollapse = relegScrapRoll > 0.80;

  // Pick 1-3 deterministic positions where a natural point tie (GD tiebreaker) can occur
  const tieSlotA = seededInt(`tie-a-${year}-${country}-${tier}`, 4, 9);
  const tieSlotB = seededInt(`tie-b-${year}-${country}-${tier}`, 10, 15);
  const topTieRoll = deterministicHash(`tie-top-${year}-${country}-${tier}`);
  const hasTopTie = (archetype === 'tight_title_race' || archetype === 'chaotic_parity') && topTieRoll < 0.22;

  for (let pos = 1; pos <= 18; pos++) {
    const jitterBound = pos <= 3 || pos >= 16 ? 2 : 1;
    let pts = (base[pos] ?? Math.max(12, 34 - pos)) + seededInt(`arch-pts-${year}-${country}-${tier}-${pos}`, -jitterBound, jitterBound);
    if (isFierceRelegScrap && pos >= 14 && pos <= 17) {
      pts += seededInt(`rel-lift-${year}-${country}-${tier}-${pos}`, 2, 4);
    } else if (isCellarCollapse && pos === 18) {
      pts -= seededInt(`cellar-drop-${year}-${country}-${tier}`, 3, 5);
    }
    curve[pos] = Math.max(9, Math.min(95, pts));
  }

  // Enforce archetype-authentic top-2 separation
  if (archetype === 'runaway_breakaway') {
    const minLead = seededInt(`runaway-lead-${year}-${country}-${tier}`, 10, 14);
    curve[1] = Math.min(94, Math.max(curve[1], curve[2] + minLead));
  } else if (archetype === 'tight_title_race') {
    const maxLead = hasTopTie ? 0 : seededInt(`tight-lead-${year}-${country}-${tier}`, 1, 3);
    curve[2] = Math.max(curve[1] - maxLead, Math.min(curve[1], curve[2]));
    curve[3] = Math.max(curve[2] - seededInt(`tight-3rd-${year}-${country}-${tier}`, 1, 3), Math.min(curve[2], curve[3]));
  } else if (archetype === 'two_horse_duel') {
    const duelLead = seededInt(`duel-lead-${year}-${country}-${tier}`, 1, 3);
    curve[2] = Math.min(curve[1] - 1, Math.max(curve[2], curve[1] - duelLead));
    curve[3] = Math.min(curve[2] - 8, curve[3]);
  } else if (archetype === 'chaotic_parity') {
    const parityLead = hasTopTie ? 0 : seededInt(`parity-lead-${year}-${country}-${tier}`, 1, 3);
    curve[2] = Math.max(curve[1] - parityLead, Math.min(curve[1], curve[2]));
  }

  // Enforce non-increasing order while preserving natural point ties (GD tiebreakers)
  for (let pos = 2; pos <= 18; pos++) {
    if (pos === tieSlotA || pos === tieSlotB) {
      // Allow a realistic GD tiebreaker if within 3 points of the team above
      if (curve[pos - 1] - curve[pos] <= 3 && (pos <= 2 || curve[pos - 1] < curve[pos - 2])) {
        curve[pos] = curve[pos - 1];
      }
    }
    if (curve[pos] > curve[pos - 1]) {
      curve[pos] = curve[pos - 1];
    }
    // Prevent 3+ consecutive clubs from tying on the exact same points
    if (pos >= 3 && curve[pos] === curve[pos - 1] && curve[pos - 1] === curve[pos - 2]) {
      curve[pos] = Math.max(8, curve[pos] - 1);
    }
  }

  return { archetype, curve };
};

const COUNTRY_FALLBACK_NAMES: Record<string, { top: string[]; lower: string[] }> = {
  ENG: {
    top: ['Leeds United', 'Leicester City', 'Southampton', 'Norwich City', 'West Bromwich Albion', 'Middlesbrough', 'Coventry City', 'Sunderland', 'Watford', 'Stoke City'],
    lower: ['Scunthorpe United', 'Torquay United', 'Yeovil Town', 'Rochdale', 'Oldham Athletic', 'Southend United', 'Maidstone United', 'Kidderminster Harriers', 'Dorking Wanderers', 'York City'],
  },
  GER: {
    top: ['FC Schalke 04', 'Hertha BSC', '1. FC Nürnberg', 'Hannover 96', 'Fortuna Düsseldorf', 'Hamburger SV', 'SpVgg Greuther Fürth', 'SC Paderborn 07', '1. FC Magdeburg', 'Eintracht Braunschweig'],
    lower: ['VfR Aalen', 'Kickers Offenbach', 'Wuppertaler SV', 'FC Homburg', 'Chemnitzer FC', 'Carl Zeiss Jena', 'SV Meppen', 'FSV Zwickau', 'Fortuna Köln', 'Alemannia Aachen'],
  },
  ESP: {
    top: ['RCD Espanyol', 'Real Valladolid', 'Levante UD', 'Sporting Gijón', 'Real Oviedo', 'Real Zaragoza', 'Elche CF', 'CD Tenerife', 'SD Eibar', 'Albacete Balompié'],
    lower: ['CE Europa', 'UE Sant Andreu', 'Marbella FC', 'SD Logroñés', 'Real Avilés Industrial', 'CD Guadalajara', 'Yeclano Deportivo', 'CD Tudelano', 'CF Talavera', 'CF Badalona'],
  },
  ITA: {
    top: ['Parma Calcio', 'Palermo', 'Sampdoria', 'Bari', 'Brescia', 'Venezia', 'Spezia', 'Cremonese', 'Modena', 'Catanzaro'],
    lower: ['Virtus Entella', 'Pro Vercelli', 'Triestina', 'Vicenza Calcio', 'Lucchese', 'Pescara', 'Foggia', 'SPAL', 'Novara', 'Ancona'],
  },
  FRA: {
    top: ['Girondins de Bordeaux', 'AS Saint-Étienne', 'AJ Auxerre', 'Angers SCO', 'SM Caen', 'EA Guingamp', 'Paris FC', 'Grenoble Foot', 'Rodez AF', 'Pau FC'],
    lower: ['Le Mans FC', 'FC Villefranche', 'LB Châteauroux', 'SAS Épinal', 'GOAL FC', 'FC Rouen', 'Red Star FC', 'US Avranches', 'SO Cholet', 'Nîmes Olympique'],
  },
  POR: {
    top: ['SC Lusitânia', 'União de Leiria', 'CD Mafra', 'Varzim SC', 'FC Felgueiras', 'Atlético CP', 'AD Sanjoanense', 'SG Sacavenense', 'Belém OS', 'Sertanense FC'],
    lower: ['SC Lusitânia', 'União de Leiria', 'CD Mafra', 'Varzim SC', 'FC Felgueiras', 'Atlético CP', 'AD Sanjoanense', 'SG Sacavenense', 'Belém OS', 'Sertanense FC'],
  },
  ECU: {
    top: ['Guayaquil City', 'Gualaceo SC', '9 de Octubre', 'Cumbayá FC', 'Imbabura SC', 'Independiente Juniors', 'Chacaritas FC', 'Leones del Norte', 'San Antonio FC', 'Vargas Torres'],
    lower: ['Guayaquil City', 'Gualaceo SC', '9 de Octubre', 'Cumbayá FC', 'Imbabura SC', 'Independiente Juniors', 'Chacaritas FC', 'Leones del Norte', 'San Antonio FC', 'Vargas Torres'],
  },
  USA: {
    top: ['Tulsa City FC', 'Austin United', 'Miami Coast FC', 'Denver Peak FC', 'Phoenix Rising Stars', 'Seattle Sound SC', 'Boston Breakers SC', 'Chicago Athletic', 'Dallas Pioneers', 'Atlanta Metro FC', 'San Antonio Rovers', 'Nashville Sound FC', 'Detroit City FC', 'Memphis 901', 'Tampa Bay Sun'],
    lower: ['Tulsa City FC', 'Austin United', 'Miami Coast FC', 'Denver Peak FC', 'Phoenix Rising Stars', 'Seattle Sound SC', 'Boston Breakers SC', 'Chicago Athletic', 'Dallas Pioneers', 'Atlanta Metro FC', 'San Antonio Rovers', 'Nashville Sound FC', 'Detroit City FC', 'Memphis 901', 'Tampa Bay Sun'],
  },
  SCO: {
    top: ['Airdrieonians', 'Queen of the South', 'Alloa Athletic', 'Montrose FC', 'Kelty Hearts', 'Cove Rangers', 'Falkirk FC', 'Hamilton Academical', 'Stirling Albion', 'Peterhead FC'],
    lower: ['Airdrieonians', 'Queen of the South', 'Alloa Athletic', 'Montrose FC', 'Kelty Hearts', 'Cove Rangers', 'Falkirk FC', 'Hamilton Academical', 'Stirling Albion', 'Peterhead FC'],
  },
  BRA: {
    top: ['América Mineiro', 'Coritiba FC', 'Goiás EC', 'Chapecoense', 'Ponte Preta', 'Vila Nova', 'Avaí FC', 'CRB', 'Operário Ferroviário', 'Paysandu'],
    lower: ['América Mineiro', 'Coritiba FC', 'Goiás EC', 'Chapecoense', 'Ponte Preta', 'Vila Nova', 'Avaí FC', 'CRB', 'Operário Ferroviário', 'Paysandu'],
  },
  ARG: {
    top: ['Chacarita Juniors', 'Quilmes AC', 'Ferro Carril Oeste', 'San Martín de Tucumán', 'Colón de Santa Fe', 'All Boys', 'Nueva Chicago', 'Defensores de Belgrano', 'Gimnasia y Esgrima', 'Temperley'],
    lower: ['Chacarita Juniors', 'Quilmes AC', 'Ferro Carril Oeste', 'San Martín de Tucumán', 'Colón de Santa Fe', 'All Boys', 'Nueva Chicago', 'Defensores de Belgrano', 'Gimnasia y Esgrima', 'Temperley'],
  },
  COL: {
    top: ['Deportes Quindío', 'Cúcuta Deportivo', 'Cortuluá', 'Real Cartagena', 'Valledupar FC', 'Bogotá FC', 'Leones FC', 'Barranquilla FC', 'Tigres FC', 'Atlético Huila'],
    lower: ['Deportes Quindío', 'Cúcuta Deportivo', 'Cortuluá', 'Real Cartagena', 'Valledupar FC', 'Bogotá FC', 'Leones FC', 'Barranquilla FC', 'Tigres FC', 'Atlético Huila'],
  },
  JPN: {
    top: ['Oita Trinita', 'Roasso Kumamoto', 'Ventforet Kofu', 'Renofa Yamaguchi', 'Tochigi SC', 'Mito HollyHock', 'Blaublitz Akita', 'Iwaki FC', 'Thespakusatsu Gunma', 'Fujieda MYFC'],
    lower: ['Oita Trinita', 'Roasso Kumamoto', 'Ventforet Kofu', 'Renofa Yamaguchi', 'Tochigi SC', 'Mito HollyHock', 'Blaublitz Akita', 'Iwaki FC', 'Thespakusatsu Gunma', 'Fujieda MYFC'],
  },
  MEX: {
    top: ['Atlante FC', 'Celaya FC', 'Venados FC', 'Leones Negros', 'Cimarrones de Sonora', 'Cancún FC', 'Alebrijes de Oaxaca', 'Mineros de Zacatecas', 'Tepatitlán FC', 'Correcaminos UAT'],
    lower: ['Atlante FC', 'Celaya FC', 'Venados FC', 'Leones Negros', 'Cimarrones de Sonora', 'Cancún FC', 'Alebrijes de Oaxaca', 'Mineros de Zacatecas', 'Tepatitlán FC', 'Correcaminos UAT'],
  },
  CAN: {
    top: ['Victoria Highlanders', 'Calgary Foothills', 'FC Manitoba', 'Thunder Bay Chill', 'Simcoe County Rovers', 'Guelph United', 'Blue Devils FC', 'Vaughan Azzurri', 'TFC Academy', 'FC Laval'],
    lower: ['Victoria Highlanders', 'Calgary Foothills', 'FC Manitoba', 'Thunder Bay Chill', 'Simcoe County Rovers', 'Guelph United', 'Blue Devils FC', 'Vaughan Azzurri', 'TFC Academy', 'FC Laval'],
  },
  TUR: {
    top: ['Bursaspor', 'Eskişehirspor', 'Altay SK', 'Giresunspor', 'Menemenspor', 'Tuzlaspor', 'Boluspor', 'Adanaspor', 'Bandırmaspor', 'Keçiörengücü'],
    lower: ['Bursaspor', 'Eskişehirspor', 'Altay SK', 'Giresunspor', 'Menemenspor', 'Tuzlaspor', 'Boluspor', 'Adanaspor', 'Bandırmaspor', 'Keçiörengücü'],
  },
  POL: {
    top: ['Odra Opole', 'Chrobry Głogów', 'GKS Tychy', 'Znicz Pruszków', 'Polonia Warszawa', 'Stal Rzeszów', 'Górnik Łęczna', 'Resovia Rzeszów', 'Sandecja Nowy Sącz', 'Podbeskidzie Bielsko-Biała', 'Pogoń Siedlce', 'Kotwica Kołobrzeg', 'Stomil Olsztyn', 'Garbarnia Kraków', 'Olimpia Elbląg', 'Błękitni Stargard', 'Wigry Suwałki', 'Bytovia Bytów'],
    lower: ['Odra Opole', 'Chrobry Głogów', 'Znicz Pruszków', 'Stal Rzeszów', 'Resovia Rzeszów', 'Sandecja Nowy Sącz', 'Stomil Olsztyn', 'Garbarnia Kraków', 'Błękitni Stargard', 'Wigry Suwałki', 'Bytovia Bytów', 'Siarka Tarnobrzeg', 'Sokół Ostróda', 'Pogoń Grodzisk', 'Radunia Stężyca', 'Ślęza Wrocław', 'Avia Świdnik', 'Chełmianka Chełm'],
  },
  AUT: {
    top: ['SV Ried', 'Admira Wacker', 'First Vienna FC', 'SKN St. Pölten', 'Kapfenberger SV', 'FAC Wien', 'SV Lafnitz', 'SKU Amstetten', 'SV Horn', 'SC Austria Lustenau'],
    lower: ['SV Stripfing', 'SW Bregenz', 'ASK Voitsberg', 'DSV Leoben', 'FC Dornbirn', 'SC Wiener Neustadt', 'Kremser SC', 'SV Oberwart', 'USV St. Anna', 'Union Gurten'],
  },
  SUI: {
    top: ['FC Aarau', 'FC Thun', 'Neuchâtel Xamax', 'FC Vaduz', 'AC Bellinzona', 'FC Wil', 'Stade Nyonnais', 'FC Schaffhausen', 'Étoile Carouge', 'Stade Lausanne Ouchy'],
    lower: ['SC Kriens', 'FC Rapperswil-Jona', 'FC Biel-Bienne', 'SC Cham', 'FC Breitenrain', 'SC Brühl', 'FC Bavois', 'SR Delémont', 'FC Baden', 'FC Paradiso'],
  },
  WAL: {
    top: ['Airbus UK Broughton', 'Llanelli Town', 'Carmarthen Town', 'Colwyn Bay', 'Pontypridd United', 'Aberystwyth Town', 'Bangor 1876', 'Holywell Town', 'Cambrian United', 'Ammanford AFC'],
    lower: ['Prestatyn Town', 'Ruthin Town', 'Gresford Athletic', 'Denbigh Town', 'Buckley Town', 'Llandudno FC', 'Taffs Well', 'Afan Lido', 'Goytre United', 'Trefelin BGC'],
  },
  AUS: {
    top: ['South Melbourne FC', 'Sydney Olympic', 'Marconi Stallions', 'APIA Leichhardt', 'Avondale FC', 'Heidelberg United', 'Oakleigh Cannons', 'Wollongong Wolves', 'Preston Lions', 'Gold Coast Knights'],
    lower: ['Bentleigh Greens', 'Hume City FC', 'Rockdale Ilinden', 'Blacktown City', 'Olympic FC', 'Lions FC', 'Adelaide City', 'Campbelltown City', 'Perth SC', 'Bayswater City'],
  },
  BOL: {
    top: ['San José de Oruro', 'Real Potosí', 'Sport Boys Warnes', 'Universitario de Sucre', 'Destroyers SC', 'Ciclon de Tarija', 'Petrolero Yacuiba', 'Guabirá Montero', 'Vaca Díez', 'Libertad Gran Mamoré'],
    lower: ['Stormers San Lorenzo', 'Fatic La Paz', 'Torre Fuerte', 'Ciudad Nueva Santa Cruz', 'Sur-Car Oruro', 'Deportivo FATIC', 'Empresa Minera Huanuni', 'García Ágreda', 'ABB La Paz', 'Real Oruro'],
  },
  CHI: {
    top: ['Santiago Wanderers', 'Deportes Temuco', 'Rangers de Talca', 'San Luis de Quillota', 'Deportes Antofagasta', 'San Marcos de Arica', 'Universidad de Concepción', 'Deportes Santa Cruz', 'Magallanes', 'Barnechea'],
    lower: ['Deportes Recoleta', 'Santiago Morning', 'Deportes Puerto Montt', 'Fernández Vial', 'Deportes Concepción', 'Provincial Osorno', 'Deportes Melipilla', 'San Antonio Unido', 'General Velásquez', 'Trasandino'],
  },
  CRO: {
    top: ['NK Rudeš', 'HNK Cibalia', 'NK Dugopolje', 'NK Solin', 'BSK Bijelo Brdo', 'NK Croatia Zmijavci', 'NK Jarun', 'NK Dubrava', 'NK Sesvete', 'HNK Orijent'],
    lower: ['NK Zrinski Osječko', 'NK Bjelovar', 'NK Kustošija', 'NK Karlovac 1919', 'NK Mladost Ždralovi', 'NK Radnik Križevci', 'NK Marsonia', 'NK Jadran Poreč', 'NK Hrvace', 'NK Uljanik'],
  },
  DEN: {
    top: ['AC Horsens', 'Esbjerg fB', 'HB Køge', 'Hobro IK', 'Kolding IF', 'B.93 København', 'Hillerød Fodbold', 'FC Roskilde', 'Næstved BK', 'Fremad Amager'],
    lower: ['AB Gladsaxe', 'Skive IK', 'Aarhus Fremad', 'Middelfart BK', 'Thisted FC', 'Nykøbing FC', 'BK Frem', 'Ishøj IF', 'Hellerup IK', 'Brabrand IF'],
  },
  GRE: {
    top: ['AE Larissa', 'Iraklis Thessaloniki', 'PAS Giannina', 'Panionios', 'Kalamata FC', 'AO Chania', 'Niki Volos', 'Apollon Smyrnis', 'Ionikos Nikeas', 'Makedonikos'],
    lower: ['Egaleo FC', 'Diagoras Rodos', 'Ilioupoli FC', 'Panachaiki', 'Anagennisi Karditsas', 'Kampaniakos', 'Kavala FC', 'Ethnikos Neo Keramidi', 'Kifisia FC', 'Chania Kissamikos'],
  },
  IDN: {
    top: ['PSMS Medan', 'Sriwijaya FC', 'Persela Lamongan', 'PSIM Yogyakarta', 'Persiraja Banda Aceh', 'Persijap Jepara', 'Bekasi City FC', 'Deltras Sidoarjo', 'Persipal Palu', 'Persipura Jayapura'],
    lower: ['PSKC Cimahi', 'Persekat Tegal', 'Nusantara United', 'Persikas Subang', 'PSPS Pekanbaru', 'Persikabo 1973', 'Bhayangkara FC', 'Persikab Bandung', 'Persewar Waropen', 'Persiba Balikpapan'],
  },
  IND: {
    top: ['Churchill Brothers', 'Gokulam Kerala', 'Sreenidi Deccan', 'Real Kashmir', 'Aizawl FC', 'Shillong Lajong', 'Rajasthan United', 'Namdhari FC', 'Inter Kashi', 'Dempo SC'],
    lower: ['Sporting Clube de Goa', 'Kenkre FC', 'Delhi FC', 'Bengaluru United', 'TRAU FC', 'NEROCA FC', 'Sudeva Delhi', 'Chanmari FC', 'United SC Kolkata', 'Bhawanipore FC'],
  },
  KOR: {
    top: ['Busan IPark', 'Seongnam FC', 'Seoul E-Land', 'Bucheon FC 1995', 'Jeonnam Dragons', 'Chungnam Asan', 'Gyeongnam FC', 'Ansan Greeners', 'Cheongju FC', 'Cheonan City'],
    lower: ['Gimpo FC', 'Hwaseong FC', 'Siheung Citizen', 'Gyeongju KHNP', 'Changwon City', 'Paju Citizen', 'Mokpo City', 'Ulsan Citizen', 'Yangpyeong FC', 'Pocheon Citizen'],
  },
  NOR: {
    top: ['Stabæk Fotball', 'Start Kristiansand', 'Aalesunds FK', 'Sogndal Fotball', 'Kongsvinger IL', 'Ranheim Fotball', 'Åsane Fotball', 'Mjøndalen IF', 'Raufoss IL', 'Moss FK'],
    lower: ['IL Hødd', 'Skeid Fotball', 'Sandnes Ulf', 'Levanger FK', 'Egersunds IK', 'Lyn 1896', 'Arendal Fotball', 'Jerv Grimstad', 'Kjelsås Fotball', 'Strømmen IF'],
  },
  PAR: {
    top: ['Deportivo Recoleta', 'Atlético Tembetary', 'Sportivo Carapeguá', 'San Lorenzo PY', 'Deportivo Santaní', 'Fernando de la Mora', 'Independiente CG', 'Resistencia SC', 'Rubio Ñu', 'Guaireña FC'],
    lower: ['Encarnación FC', 'Pastoreo FC', 'Martín Ledesma', '12 de Junio VH', 'Atlético Colegiales', 'River Plate Asunción', '3 de Febrero CDE', 'Sportivo Iteño', 'Atyrá FC', 'Cristóbal Colón'],
  },
  PER: {
    top: ['Juan Aurich', 'Deportivo Municipal', 'Carlos Stein', 'Unión Huaral', 'Alianza Universidad', 'Santos de Nasca', 'Deportivo Llacuabamba', 'Comerciantes FC', 'Cantolao', 'San Martín'],
    lower: ['Pirata FC', 'Deportivo Coopsol', 'Juan Pablo II College', 'FC San Marcos', 'UCV Moquegua', 'Binacional', 'Ayacucho FC', 'ADA Jaén', 'Carlos A. Mannucci', 'Universidad César Vallejo'],
  },
  SVK: {
    top: ['FC Petržalka', 'Tatran Prešov', 'MŠK Považská Bystrica', 'MFK Tatran Liptovský Mikuláš', 'FK Pohronie', 'FC ViOn Zlaté Moravce', 'MŠK Púchov', 'FK Humenné', 'FC ŠTK 1914 Šamorín', 'OFK Malženice'],
    lower: ['Slavoj Trebišov', 'MFK Dolný Kubín', 'Spartak Myjava', 'FK Rača', 'Inter Bratislava', 'MŠK Rimavská Sobota', 'FK Spišská Nová Ves', 'Partizán Bardejov', 'TJ Baník Kalinovo', 'FK Slovan Duslo Šaľa'],
  },
  SWE: {
    top: ['Helsingborgs IF', 'Örebro SK', 'GIF Sundsvall', 'Östersunds FK', 'Landskrona BoIS', 'Trelleborgs FF', 'Varbergs BoIS', 'IK Brage', 'Sandvikens IF', 'Skövde AIK'],
    lower: ['Utsiktens BK', 'IK Oddevold', 'Gefle IF', 'Falkenbergs FF', 'Umeå FC', 'FC Stockholm Internazionale', 'Norrby IF', 'Jönköpings Södra', 'AFC Eskilstuna', 'Vasalunds IF'],
  },
  NED: {
    top: ['SC Cambuur', 'ADO Den Haag', 'De Graafschap', 'Roda JC Kerkrade', 'FC Volendam', 'SBV Excelsior', 'VVV-Venlo', 'FC Emmen', 'FC Dordrecht', 'MVV Maastricht'],
    lower: ['SV Spakenburg', 'VV Katwijk', 'HHC Hardenberg', 'Quick Boys', 'Koninklijke HFC', 'Rijnsburgse Boys', 'De Treffers', 'AFC Amsterdam', 'GVVV Veenendaal', 'RKAV Volendam'],
  },
  BEL: {
    top: ['SV Zulte Waregem', 'RWD Molenbeek', 'SK Beveren', 'Lommel SK', 'RAAL La Louvière', 'KMSK Deinze', 'Patro Eisden Maasmechelen', 'RFC Liège', 'Lierse SK', 'KAS Eupen'],
    lower: ['KSC Lokeren-Temse', 'KFC Dessel Sport', 'KVK Tienen', 'KVV Thes Sport', 'Royal Knokke FC', 'KSK Heist', 'ROC Charleroi', 'RAEC Mons', 'Union Namur', 'RC Hades Hasselt'],
  },
};

const REGIONAL_SYNTH_PREFIXES = [
  'FC', 'SC', 'SK', 'AC', 'SV', 'KS', 'FK', 'CF', 'CD', 'NK', 'IF', 'BK',
  'Sporting', 'Athletic', 'Union', 'Victoria', 'Concordia', 'Olympia',
];

const REGIONAL_SYNTH_CITIES = [
  'Nord', 'Süd', 'Ost', 'West', 'Zentrum', 'Hafen', 'Berg', 'Tal',
  'Stadt', 'Krone', 'Stern', 'Adler', 'Vanguard', 'Metropol', 'Harbour', 'Valley', 'Crest', 'Park',
];

export const getCountryFallbackClubNames = (country: string, tier: number): string[] => {
  const entry = COUNTRY_FALLBACK_NAMES[country];
  if (!entry) return [];
  return tier === 1 ? entry.top : entry.lower;
};

export const buildNeutralFallbackClubName = (country: string, tier: number, idx: number): string => {
  const prefix = REGIONAL_SYNTH_PREFIXES[(idx + tier) % REGIONAL_SYNTH_PREFIXES.length];
  const city = REGIONAL_SYNTH_CITIES[(idx * 3 + tier * 5 + country.charCodeAt(0)) % REGIONAL_SYNTH_CITIES.length];
  return `${prefix} ${city} ${idx + 1}`;
};

export const isSyntheticPlaceholderOpponent = (name?: string, id?: number | string, country?: string): boolean => {
  if (typeof id === 'number' && id >= 99000) return true;
  const trimmed = (name || '').trim();
  if (!trimmed) return true;
  if (/\bClub\s+\d+$/i.test(trimmed)) return true;
  if (trimmed === 'League Rival') return true;
  if (country) {
    const countryName = COUNTRIES[country]?.name;
    if (countryName && trimmed.toLowerCase() === countryName.toLowerCase()) return true;
  }
  return false;
};

export const deterministicHash = (seed: string): number => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Murmur3 fmix32 avalanche finalizer so adjacent seeds (e.g. -shuf-33 vs -shuf-32) are completely uncorrelated
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
};

const seededInt = (seed: string, min: number, max: number): number => {
  const h = deterministicHash(seed);
  return Math.floor(h * (max - min + 1)) + min;
};

const isReserveTeam = (name: string): boolean => {
  if (!name) return false;
  if (name === 'SSV Jeddeloh II' || name.toLowerCase().includes('jeddeloh ii')) return false;
  return isReserveClub(name);
};

const getCanonicalDedupeKey = (clubName: string): string => {
  const lower = clubName.toLowerCase().trim();
  if (REAL_CLUB_ALIASES[lower] != null) {
    return `alias_${REAL_CLUB_ALIASES[lower]}`;
  }
  const lowerNoRes = lower.replace(/\s+res\.?$/i, '').replace(/\s+reserve$/i, '').trim();
  if (REAL_CLUB_ALIASES[lowerNoRes] != null) {
    return `alias_${REAL_CLUB_ALIASES[lowerNoRes]}`;
  }
  const isRes = isReserveTeam(clubName);
  const cleanParent = clubName
    .replace(/\s+Res\.?$/i, '')
    .replace(/\s+Reserve$/i, '')
    .replace(/\s+II$/, '')
    .replace(/\s+\(?B\)?$/, '')
    .replace(/\s+Castilla$/, '')
    .replace(/\s+B$/, '')
    .replace(/\s+2$/, '')
    .trim()
    .toLowerCase();
  const parentAlias = REAL_CLUB_ALIASES[cleanParent];
  if (parentAlias != null) {
    return `parent_${parentAlias}_${isRes}`;
  }
  return `simp_${simplifyClubName(cleanParent)}_${isRes}`;
};

/**
 * Resolves the canonical, isolated 17 or 18 division peer clubs for a given country & tier.
 * Used identically by Season Pre-Calculation, Live Standings, League Table Modal, and Season Archive.
 */
export const resolveDivisionClubs = (params: {
  clubsDb: Club[];
  country: string;
  tier: number;
  year: number;
  userClub?: Club | null;
  excludeUserClub?: boolean;
  isModActive?: boolean;
  rivalClub?: { id?: number | string; name?: string } | null;
}): Club[] => {
  const {
    clubsDb,
    country,
    tier,
    year,
    userClub,
    excludeUserClub = true,
    isModActive = false,
    rivalClub,
  } = params;

  const safeDb =
    Array.isArray(clubsDb) && clubsDb.length > 0
      ? clubsDb
      : isModActive
      ? getBaseModClubs()
      : ALL_CLUBS;
  const leagueInfo = getLeagueInfo(tier, country);
  const minReserveTier = getMinAllowedTierForReserve(country);
  const isMajorPyramid = ['GER', 'ENG', 'ESP', 'ITA', 'FRA'].includes(country);
  const userInThisTier =
    Boolean(userClub) &&
    (userClub!.country || 'GER') === country &&
    userClub!.tier === tier;
  const shouldExcludeUser = Boolean(excludeUserClub && userInThisTier && userClub);
  const targetCount = shouldExcludeUser ? 17 : 18;

  let divisionPeers = safeDb
    .filter(
      (c) =>
        (c.country || 'GER') === country &&
        c.tier === tier &&
        (!shouldExcludeUser || (c.id !== userClub?.id && c.name.toLowerCase().trim() !== userClub?.name.toLowerCase().trim())) &&
        !(tier < minReserveTier && isReserveTeam(c.name))
    )
    .map((c) => ({ ...c }));

  if (isModActive) {
    divisionPeers.sort((a, b) => {
      const aLower = a.name.toLowerCase().trim();
      const bLower = b.name.toLowerCase().trim();
      const aIsFallback = aLower.startsWith('prussia') || aLower.startsWith('bavaria') || aLower.startsWith('baden');
      const bIsFallback = bLower.startsWith('prussia') || bLower.startsWith('bavaria') || bLower.startsWith('baden');
      if (!aIsFallback && bIsFallback) return -1;
      if (aIsFallback && !bIsFallback) return 1;
      return 0;
    });
  }

  const seenIdentities = new Set<string>();
  const seenClubIds = new Set<number | string>();
  if (shouldExcludeUser && userClub) {
    seenIdentities.add(getCanonicalDedupeKey(userClub.name));
    if (userClub.id != null) seenClubIds.add(userClub.id);
  }

  divisionPeers = divisionPeers.filter((c) => {
    if (c.id != null && seenClubIds.has(c.id)) return false;
    const key = isMajorPyramid ? getCanonicalDedupeKey(c.name) : c.name.toLowerCase().trim();
    if (seenIdentities.has(key)) return false;
    seenIdentities.add(key);
    if (c.id != null) seenClubIds.add(c.id);
    return true;
  });

  if (divisionPeers.length > targetCount) {
    divisionPeers = divisionPeers.slice(0, targetCount);
  }

  // If Real-Name Mod is active and clubsDb is missing peers for a mod-expanded country/tier
  // (e.g. legacy cached custom_db lacking Poland T2-T5 or mod-only nations), supplement from canonical getBaseModClubs().
  if (isModActive && divisionPeers.length < targetCount) {
    const baseModSameTier = getBaseModClubs()
      .filter(
        (c) =>
          (c.country || 'GER') === country &&
          c.tier === tier &&
          !seenClubIds.has(c.id) &&
          (!shouldExcludeUser || (c.id !== userClub?.id && c.name.toLowerCase().trim() !== userClub?.name.toLowerCase().trim())) &&
          !(tier < minReserveTier && isReserveTeam(c.name))
      )
      .map((c) => ({ ...c }));

    for (const c of baseModSameTier) {
      if (divisionPeers.length >= targetCount) break;
      const key = isMajorPyramid ? getCanonicalDedupeKey(c.name) : c.name.toLowerCase().trim();
      if (seenIdentities.has(key)) continue;
      seenIdentities.add(key);
      if (c.id != null) seenClubIds.add(c.id);
      divisionPeers.push(c);
    }
  }

  if (divisionPeers.length < targetCount) {
    const rivalNameLower = (rivalClub?.name || '').toLowerCase().trim();
    const candidates = safeDb
      .filter(
        (c) =>
          (c.country || 'GER') === country &&
          !seenClubIds.has(c.id) &&
          (!shouldExcludeUser || c.name.toLowerCase().trim() !== userClub?.name.toLowerCase().trim()) &&
          c.id !== rivalClub?.id &&
          (!rivalNameLower || c.name.toLowerCase().trim() !== rivalNameLower) &&
          c.tier === tier + 1 &&
          (tier < minReserveTier ? !isReserveTeam(c.name) : true) &&
          (tier === 1 ? c.baseOvr >= 70 : true)
      )
      .sort((a, b) => b.baseOvr - a.baseOvr);

    for (const c of candidates) {
      if (divisionPeers.length >= targetCount) break;
      const key = isMajorPyramid ? getCanonicalDedupeKey(c.name) : c.name.toLowerCase().trim();
      if (seenIdentities.has(key)) continue;
      seenIdentities.add(key);
      if (c.id != null) seenClubIds.add(c.id);
      divisionPeers.push({ ...c, tier });
    }
  }

  if (divisionPeers.length < targetCount) {
    const fallbackList = getCountryFallbackClubNames(country, tier);
    const allKnownDbNames = new Set([
      ...safeDb.map((c) => c.name.toLowerCase().trim()),
      ...(userClub ? [userClub.name.toLowerCase().trim()] : []),
      ...(rivalClub?.name ? [rivalClub.name.toLowerCase().trim()] : []),
    ]);

    let idx = 0;
    while (divisionPeers.length < targetCount) {
      const existingNames = new Set([
        ...allKnownDbNames,
        ...divisionPeers.map((c) => c.name.toLowerCase().trim()),
      ]);
      const availableFallback =
        fallbackList.find((n) => !existingNames.has(n.toLowerCase().trim())) ||
        buildNeutralFallbackClubName(country, tier, idx);
      const synthColor =
        '#' +
        Math.floor(deterministicHash(`col-${country}-${tier}-${idx}`) * 16777215)
          .toString(16)
          .padStart(6, '0');
      divisionPeers.push({
        id: 99000 + tier * 100 + idx,
        name: availableFallback,
        tier,
        baseOvr: leagueInfo.avgOvr + seededInt(`ovr-${year}-${country}-${tier}-${idx}`, -4, 4),
        color: synthColor,
        stadium: 15000,
        country,
      });
      idx += 1;
    }
  }

  return divisionPeers.slice(0, targetCount);
};

/**
 * Auto-heals any saved pendingSeasonState matchdaySchedule that previously recorded synthetic
 * placeholder opponents (e.g. "Poland Club 1" or id >= 99000) by mapping them cleanly onto real
 * division peers from resolveDivisionClubs while preserving scores, results, and running points.
 */
export const healSyntheticScheduleOpponents = (
  schedule: MatchdayOutcome[] | undefined,
  params: {
    clubsDb: Club[];
    country: string;
    tier: number;
    year: number;
    userClub?: Club | null;
    isModActive?: boolean;
    rivalClub?: { id?: number | string; name?: string } | null;
  }
): { schedule: MatchdayOutcome[]; healed: boolean } => {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return { schedule: schedule || [], healed: false };
  }
  const hasSynthetic = schedule.some((m) =>
    isSyntheticPlaceholderOpponent(m.opponentName, m.opponentId, params.country)
  );
  if (!hasSynthetic) {
    return { schedule, healed: false };
  }

  const realPeers = resolveDivisionClubs({
    clubsDb: params.clubsDb,
    country: params.country,
    tier: params.tier,
    year: params.year,
    userClub: params.userClub,
    excludeUserClub: true,
    isModActive: params.isModActive,
    rivalClub: params.rivalClub,
  });
  if (realPeers.length === 0) {
    return { schedule, healed: false };
  }

  const syntheticToReal = new Map<string, Club>();
  const usedRealIds = new Set<number>();
  for (const m of schedule) {
    if (!isSyntheticPlaceholderOpponent(m.opponentName, m.opponentId, params.country) && typeof m.opponentId === 'number') {
      usedRealIds.add(m.opponentId);
    }
  }
  const availablePeers = realPeers.filter((p) => !usedRealIds.has(p.id));
  const peerPool = availablePeers.length > 0 ? availablePeers : realPeers;
  let nextPeerIdx = 0;

  const healedSchedule = schedule.map((m, idx) => {
    if (!isSyntheticPlaceholderOpponent(m.opponentName, m.opponentId, params.country)) {
      return m;
    }
    const synthKey = `${m.opponentId ?? ''}:${(m.opponentName || '').trim().toLowerCase()}`;
    let replacement = syntheticToReal.get(synthKey);
    if (!replacement) {
      replacement = peerPool[nextPeerIdx % peerPool.length] || realPeers[idx % realPeers.length];
      nextPeerIdx += 1;
      syntheticToReal.set(synthKey, replacement);
    }
    return {
      ...m,
      opponentId: replacement.id,
      opponentName: replacement.name,
      opponentColor: replacement.color || m.opponentColor,
      opponentLogo: params.isModActive ? replacement.logo : undefined,
      opponentFallbackLogo: replacement.fallbackLogo,
      opponentOvr: replacement.baseOvr || m.opponentOvr,
    };
  });

  return { schedule: healedSchedule, healed: true };
};

interface TargetRecord34 {
  pts: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
}

export const deriveWdLFromPts = (pts: number, totalGames: number = 34): { w: number; d: number; l: number } => {
  const clampedPts = Math.max(0, Math.min(totalGames * 3, pts));
  let w = Math.min(totalGames, Math.floor(clampedPts / 3));
  let d = Math.max(0, clampedPts - w * 3);
  while (d < 4 && w > 2 && w + d + 2 <= totalGames) {
    w -= 1;
    d += 3;
  }
  if (w + d > totalGames) {
    d = Math.max(0, totalGames - w);
  }
  const l = Math.max(0, totalGames - w - d);
  return { w, d, l };
};

interface PeerMatchResult {
  res: 'W' | 'D' | 'L';
  gf: number;
  ga: number;
}

/**
 * Assigns an authentic season trajectory profile to each club slot so leagues feature
 * genuine early breakaways, surprise autumn pacemakers, slow-starting contenders that surge
 * in the spring, and streaky mid-table rollercoasters.
 */
const resolvePeerPacingProfile = (
  year: number,
  country: string,
  tier: number,
  targetPos34: number,
  archetype: SeasonArchetype
): PeerPacingProfile => {
  if (archetype === 'runaway_breakaway' && targetPos34 === 1) {
    return 'early_breakaway';
  }
  // Pick 1-2 surprise early pacemakers from ranks 4..9 who storm out of the gate in MD 1..11
  const pacemakerPosA = seededInt(`pacemaker-a-${year}-${country}-${tier}`, 4, 8);
  const pacemakerPosB =
    archetype === 'chaotic_parity' || archetype === 'tight_title_race'
      ? seededInt(`pacemaker-b-${year}-${country}-${tier}`, 5, 10)
      : -1;
  if (targetPos34 === pacemakerPosA || (pacemakerPosB !== -1 && targetPos34 === pacemakerPosB)) {
    return 'early_breakaway';
  }

  // Pick 1-2 slow-starting contenders from top 4 who sit 6th-11th early then surge after MD 12
  const slowTopSlot = seededInt(`slow-top-${year}-${country}-${tier}`, 1, 3);
  const slowTopSlot2 =
    archetype === 'tight_title_race' || archetype === 'chaotic_parity'
      ? seededInt(`slow-top2-${year}-${country}-${tier}`, 2, 4)
      : -1;
  if (
    (targetPos34 === slowTopSlot && !(archetype === 'runaway_breakaway' && targetPos34 === 1)) ||
    (slowTopSlot2 !== -1 && targetPos34 === slowTopSlot2)
  ) {
    return 'slow_starter_surge';
  }

  const roll = deterministicHash(`pace-prof-${year}-${country}-${tier}-${targetPos34}`);
  if (roll < 0.58) return 'streaky_rollercoaster';
  return 'steady_pace';
};

/**
 * Arranges a fixed pool of W/D/L outcomes with authentic football form momentum
 * (streaks, hot starts, slow starts, and slumps) while keeping exact counts 100% invariant.
 */
const arrangeHalfPoolWithMomentum = (
  seedPrefix: string,
  wCount: number,
  dCount: number,
  lCount: number,
  length: number,
  mode: 'front_load_wins' | 'back_load_wins' | 'streaky' | 'steady'
): ('W' | 'D' | 'L')[] => {
  let remW = Math.max(0, wCount);
  let remD = Math.max(0, dCount);
  let remL = Math.max(0, lCount);
  while (remW + remD + remL < length) remD += 1;

  const out: ('W' | 'D' | 'L')[] = [];
  let prev: 'W' | 'D' | 'L' | null = null;
  let streakLen = 0;

  for (let i = 0; i < length; i++) {
    const progress = length > 1 ? i / (length - 1) : 0.5;
    let weightW = remW;
    let weightD = remD;
    let weightL = remL;

    if (mode === 'front_load_wins') {
      // Strong opening burst in first 60% of the half, cooling slightly later
      const earlyBoost = progress < 0.62 ? 2.55 : 0.48;
      weightW *= earlyBoost;
      weightL *= progress < 0.55 ? 0.35 : 1.95;
    } else if (mode === 'back_load_wins') {
      // Sluggish start in opening 55%, building into a ferocious winning run
      const lateBoost = progress < 0.52 ? 0.42 : 2.5;
      weightW *= lateBoost;
      weightL *= progress < 0.52 ? 2.0 : 0.38;
    }

    // Streak inertia (caps around 4-5 games so streaks feel human, not infinite)
    const streakFactor = mode === 'streaky' ? 2.05 : mode === 'steady' ? 1.08 : 1.45;
    if (prev && streakLen < 4) {
      if (prev === 'W' && remW > 0) weightW *= streakFactor;
      else if (prev === 'L' && remL > 0) weightL *= streakFactor;
      else if (prev === 'D' && remD > 0 && streakLen < 2) weightD *= 1.25;
    }

    const totalWeight = weightW + weightD + weightL;
    let pick: 'W' | 'D' | 'L' = 'D';
    if (totalWeight <= 0) {
      pick = remW > 0 ? 'W' : remL > 0 ? 'L' : 'D';
    } else {
      const r = deterministicHash(`${seedPrefix}-mom-${i}`) * totalWeight;
      if (r < weightW && remW > 0) pick = 'W';
      else if (r < weightW + weightD && remD > 0) pick = 'D';
      else if (remL > 0) pick = 'L';
      else pick = remW > 0 ? 'W' : 'D';
    }

    if (pick === 'W') remW -= 1;
    else if (pick === 'D') remD -= 1;
    else remL -= 1;

    if (pick === prev) streakLen += 1;
    else {
      prev = pick;
      streakLen = 1;
    }
    out.push(pick);
  }

  return out;
};

const buildDeterministicPeerSchedule = (
  seedPrefix: string,
  target: TargetRecord34,
  totalMds: number,
  pacingProfile: PeerPacingProfile = 'steady_pace',
  targetPos34: number = 9
): PeerMatchResult[] => {
  const halfMds = Math.floor(totalMds / 2);
  const secondHalfMds = totalMds - halfMds;

  // Dynamic half-season splits tailored to each club's pacing profile while strictly preserving
  // exact MD 34 totals AND realistic MD 17 point ceilings (<= 44 pts for runaway leaders, <= 32 for mid-table pacemakers).
  let winSwing = seededInt(`${seedPrefix}-hswing-w`, -1, 1);
  let drawSwing = seededInt(`${seedPrefix}-hswing-d`, -1, 1);

  if (pacingProfile === 'early_breakaway') {
    winSwing = targetPos34 === 1 ? seededInt(`${seedPrefix}-eb-w`, 1, 3) : seededInt(`${seedPrefix}-eb-w`, 2, 3);
    drawSwing = seededInt(`${seedPrefix}-eb-d`, -1, 1);
  } else if (pacingProfile === 'slow_starter_surge') {
    winSwing = -seededInt(`${seedPrefix}-ss-w`, 2, 3);
    drawSwing = seededInt(`${seedPrefix}-ss-d`, -1, 1);
  } else if (pacingProfile === 'streaky_rollercoaster') {
    winSwing = seededInt(`${seedPrefix}-sr-w`, -2, 2);
  }

  const baseFirstW = Math.round((target.w * halfMds) / Math.max(1, totalMds));
  const minFirstW = Math.max(0, target.w - secondHalfMds);
  const maxFirstW = Math.min(target.w, halfMds);
  let firstW = Math.max(minFirstW, Math.min(maxFirstW, baseFirstW + winSwing));

  const baseFirstD = Math.round((target.d * halfMds) / Math.max(1, totalMds));
  const minFirstD = Math.max(0, target.d - (secondHalfMds - (target.w - firstW)));
  const maxFirstD = Math.min(target.d, halfMds - firstW);
  let firstD = Math.max(minFirstD, Math.min(maxFirstD, baseFirstD + drawSwing));

  // Realism guard on MD 17 totals: cap #1 at <= 44 pts (14W-2D-1L) and surprise mid-table pacemakers (pos >= 4) at <= 32 pts
  // so hot starters genuinely lead around MD 6-12 and begin feeling pressure by Winter Break.
  const md17PtsCap = targetPos34 === 1 ? 44 : targetPos34 <= 3 ? 40 : 32;
  while (firstW * 3 + firstD > md17PtsCap && firstW > minFirstW) {
    firstW -= 1;
    // Re-clamp firstD so second half remains feasible
    const nextMinFirstD = Math.max(0, target.d - (secondHalfMds - (target.w - firstW)));
    const nextMaxFirstD = Math.min(target.d, halfMds - firstW);
    firstD = Math.max(nextMinFirstD, Math.min(nextMaxFirstD, firstD));
  }
  while (firstW * 3 + firstD > md17PtsCap && firstD > Math.max(0, target.d - (secondHalfMds - (target.w - firstW)))) {
    firstD -= 1;
  }

  const firstL = Math.max(0, halfMds - firstW - firstD);
  const secondW = Math.max(0, target.w - firstW);
  const secondD = Math.max(0, target.d - firstD);
  const secondL = Math.max(0, secondHalfMds - secondW - secondD);

  const firstHalfMode: 'front_load_wins' | 'back_load_wins' | 'streaky' | 'steady' =
    pacingProfile === 'early_breakaway'
      ? 'front_load_wins'
      : pacingProfile === 'slow_starter_surge'
      ? 'back_load_wins'
      : pacingProfile === 'streaky_rollercoaster'
      ? 'streaky'
      : 'steady';

  const secondHalfMode: 'front_load_wins' | 'back_load_wins' | 'streaky' | 'steady' =
    pacingProfile === 'early_breakaway' && targetPos34 >= 4
      ? 'back_load_wins' // Mid-table surprise pacemaker fades after winter break then steadies late
      : pacingProfile === 'slow_starter_surge'
      ? 'front_load_wins' // Contender explodes out of winter break
      : pacingProfile === 'streaky_rollercoaster'
      ? 'streaky'
      : 'steady';

  const firstHalfPool = arrangeHalfPoolWithMomentum(
    `${seedPrefix}-fh`,
    firstW,
    firstD,
    firstL,
    halfMds,
    firstHalfMode
  );
  const secondHalfPool = arrangeHalfPoolWithMomentum(
    `${seedPrefix}-sh`,
    secondW,
    secondD,
    secondL,
    secondHalfMds,
    secondHalfMode
  );

  const sliced = [...firstHalfPool.slice(0, halfMds), ...secondHalfPool.slice(0, secondHalfMds)];

  const gfGoals = new Array<number>(sliced.length).fill(0);
  const gaGoals = new Array<number>(sliced.length).fill(0);

  let usedGf = 0;
  let usedGa = 0;
  const winIndices: number[] = [];
  const lossIndices: number[] = [];

  sliced.forEach((r, idx) => {
    if (r === 'W') {
      gfGoals[idx] = 1;
      usedGf += 1;
      winIndices.push(idx);
    } else if (r === 'L') {
      gaGoals[idx] = 1;
      usedGa += 1;
      lossIndices.push(idx);
    }
  });

  // Ensure D draws have symmetric base goals when goal budget allows
  for (let idx = 0; idx < sliced.length; idx++) {
    if (sliced[idx] === 'D' && usedGf < target.gf && usedGa < target.ga) {
      gfGoals[idx] += 1;
      gaGoals[idx] += 1;
      usedGf += 1;
      usedGa += 1;
    }
  }

  // Add paired goals (+1/+1) evenly across seeded matches until min remaining equals 0
  let safety = 0;
  while (usedGf < target.gf && usedGa < target.ga && safety < 200) {
    const idx = Math.floor(deterministicHash(`${seedPrefix}-pair-${safety}`) * sliced.length);
    gfGoals[idx] += 1;
    gaGoals[idx] += 1;
    usedGf += 1;
    usedGa += 1;
    safety += 1;
  }

  // Add remaining surplus goals strictly preserving W (gf > ga) and L (ga > gf)
  let gfSafety = 0;
  while (usedGf < target.gf && winIndices.length > 0 && gfSafety < 200) {
    const wi = winIndices[Math.floor(deterministicHash(`${seedPrefix}-gf-${gfSafety}`) * winIndices.length)];
    gfGoals[wi] += 1;
    usedGf += 1;
    gfSafety += 1;
  }

  let gaSafety = 0;
  while (usedGa < target.ga && lossIndices.length > 0 && gaSafety < 200) {
    const li = lossIndices[Math.floor(deterministicHash(`${seedPrefix}-ga-${gaSafety}`) * lossIndices.length)];
    gaGoals[li] += 1;
    usedGa += 1;
    gaSafety += 1;
  }

  return sliced.map((res, idx) => ({
    res,
    gf: gfGoals[idx],
    ga: gaGoals[idx],
  }));
};

const buildHalfPeerMatchList = (
  seedPrefix: string,
  w: number,
  d: number,
  l: number,
  targetGf: number,
  targetGa: number
): PeerMatchResult[] => {
  const pool: ('W' | 'D' | 'L')[] = [
    ...Array(Math.max(0, w)).fill('W'),
    ...Array(Math.max(0, d)).fill('D'),
    ...Array(Math.max(0, l)).fill('L'),
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(deterministicHash(`${seedPrefix}-shuf-${i}`) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const gfGoals = new Array<number>(pool.length).fill(0);
  const gaGoals = new Array<number>(pool.length).fill(0);
  let usedGf = 0;
  let usedGa = 0;
  const winIndices: number[] = [];
  const lossIndices: number[] = [];

  pool.forEach((r, idx) => {
    if (r === 'W') {
      gfGoals[idx] = 1;
      usedGf += 1;
      winIndices.push(idx);
    } else if (r === 'L') {
      gaGoals[idx] = 1;
      usedGa += 1;
      lossIndices.push(idx);
    }
  });

  for (let idx = 0; idx < pool.length; idx++) {
    if (pool[idx] === 'D' && usedGf < targetGf && usedGa < targetGa) {
      gfGoals[idx] += 1;
      gaGoals[idx] += 1;
      usedGf += 1;
      usedGa += 1;
    }
  }

  let safety = 0;
  while (usedGf < targetGf && usedGa < targetGa && safety < 160 && pool.length > 0) {
    const idx = Math.floor(deterministicHash(`${seedPrefix}-pair-${safety}`) * pool.length);
    gfGoals[idx] += 1;
    gaGoals[idx] += 1;
    usedGf += 1;
    usedGa += 1;
    safety += 1;
  }

  let gfSafety = 0;
  while (usedGf < targetGf && winIndices.length > 0 && gfSafety < 160) {
    const wi = winIndices[Math.floor(deterministicHash(`${seedPrefix}-gf-${gfSafety}`) * winIndices.length)];
    gfGoals[wi] += 1;
    usedGf += 1;
    gfSafety += 1;
  }

  let gaSafety = 0;
  while (usedGa < targetGa && lossIndices.length > 0 && gaSafety < 160) {
    const li = lossIndices[Math.floor(deterministicHash(`${seedPrefix}-ga-${gaSafety}`) * lossIndices.length)];
    gaGoals[li] += 1;
    usedGa += 1;
    gaSafety += 1;
  }

  return pool.map((res, idx) => ({
    res,
    gf: gfGoals[idx],
    ga: gaGoals[idx],
  }));
};

const computePeerTargetPoints = (params: {
  year: number;
  country: string;
  tier: number;
  userInTier: boolean;
  anchorPos: number;
  anchorFinalNetPts: number;
  peersAbove: Club[];
  peersBelow: Club[];
  directRivalOverride?: {
    id?: number | string;
    name: string;
    pts: number;
    gd: number;
    targetPos?: number;
  } | null;
}): {
  archetype: SeasonArchetype;
  curve: Record<number, number>;
  aboveTargetPts: number[];
  belowTargetPts: number[];
} => {
  const {
    year,
    country,
    tier,
    userInTier,
    anchorPos,
    anchorFinalNetPts,
    peersAbove,
    peersBelow,
    directRivalOverride,
  } = params;

  const { archetype, curve } = buildSeasonArchetypeCurve(year, country, tier);

  const aboveTargetPts: number[] = new Array(peersAbove.length).fill(0);
  if (peersAbove.length > 0) {
    let minAllowedPts = anchorFinalNetPts + 1;
    for (let i = peersAbove.length - 1; i >= 0; i--) {
      const posNum = i + 1;
      const peer = peersAbove[i];
      const isDirectRival =
        directRivalOverride &&
        peer.name.toLowerCase().trim() === directRivalOverride.name.toLowerCase().trim();
      if (isDirectRival && directRivalOverride.pts >= anchorFinalNetPts) {
        aboveTargetPts[i] = Math.min(98, Math.max(anchorFinalNetPts, directRivalOverride.pts));
      } else {
        const baseCurvePts = curve[posNum] ?? DEFAULT_MD34_CURVE[posNum] ?? 50;
        aboveTargetPts[i] = Math.min(98, Math.max(minAllowedPts, baseCurvePts));
      }
      // Allow natural point ties (GD tiebreakers) between adjacent AI clubs when curve lands equal,
      // except never let an adjacent AI peer tie/overtake a Decision Day direct rival.
      const curveTiedWithAbove = !isDirectRival && i > 0 && curve[posNum] === curve[posNum - 1];
      minAllowedPts = curveTiedWithAbove ? aboveTargetPts[i] : aboveTargetPts[i] + 1;
    }
  }

  const belowTargetPts: number[] = new Array(peersBelow.length).fill(0);
  if (peersBelow.length > 0) {
    let maxAllowedPts = userInTier ? Math.max(6, anchorFinalNetPts - 1) : 95;
    for (let i = 0; i < peersBelow.length; i++) {
      const posNum = userInTier ? anchorPos + 1 + i : i + 1;
      const peer = peersBelow[i];
      const isDirectRival =
        directRivalOverride &&
        peer.name.toLowerCase().trim() === directRivalOverride.name.toLowerCase().trim();
      if (isDirectRival && directRivalOverride.pts <= anchorFinalNetPts) {
        belowTargetPts[i] = Math.max(6, Math.min(anchorFinalNetPts, directRivalOverride.pts));
      } else {
        const baseCurvePts = curve[posNum] ?? DEFAULT_MD34_CURVE[posNum] ?? Math.max(10, 30 - i * 2);
        if (userInTier && i === 0 && anchorPos === 1 && !directRivalOverride) {
          // Archetype-responsive runner-up gap behind a #1 user champion:
          // tight race/two-horse duel => 1-3 pts, runaway => 8-14 pts, classic => 3-7 pts
          const gapMin =
            archetype === 'runaway_breakaway' ? 8 : archetype === 'tight_title_race' || archetype === 'two_horse_duel' ? 1 : 3;
          const gapMax =
            archetype === 'runaway_breakaway' ? 14 : archetype === 'tight_title_race' || archetype === 'two_horse_duel' ? 3 : 7;
          const desiredGap = seededInt(`gap-${year}-${country}-${tier}`, gapMin, gapMax);
          const desiredSecond = Math.min(maxAllowedPts, Math.max(baseCurvePts, anchorFinalNetPts - desiredGap));
          belowTargetPts[i] = Math.max(6, Math.min(maxAllowedPts, archetype === 'runaway_breakaway' ? Math.min(baseCurvePts, anchorFinalNetPts - gapMin) : desiredSecond));
        } else {
          belowTargetPts[i] = Math.max(6, Math.min(maxAllowedPts, baseCurvePts));
        }
      }
      const nextPosNum = posNum + 1;
      const curveTiedWithNext = !isDirectRival && nextPosNum <= 18 && curve[nextPosNum] === curve[posNum];
      maxAllowedPts = curveTiedWithNext ? belowTargetPts[i] : Math.max(6, belowTargetPts[i] - 1);
    }
  }

  return { archetype, curve, aboveTargetPts, belowTargetPts };
};

const buildLockedFirstHalfPeerMap = (params: {
  orderedPeers: Club[];
  year: number;
  country: string;
  tier: number;
  totalMatchdays: number;
  halfMds: number;
  lockedAnchorPos: number;
  lockedAnchorNetPts: number;
  lockedAnchorGd: number;
}): Map<string, PeerMatchResult[]> => {
  const {
    orderedPeers,
    year,
    country,
    tier,
    totalMatchdays,
    halfMds,
    lockedAnchorPos,
    lockedAnchorNetPts,
    lockedAnchorGd,
  } = params;

  const clampedPos = Math.max(1, Math.min(18, lockedAnchorPos));
  const peerList = orderedPeers.slice(0, 17);
  const aboveCount = Math.max(0, Math.min(peerList.length, clampedPos - 1));
  const peersAbove = peerList.slice(0, aboveCount);
  const peersBelow = peerList.slice(aboveCount);

  const { archetype, aboveTargetPts, belowTargetPts } = computePeerTargetPoints({
    year,
    country,
    tier,
    userInTier: true,
    anchorPos: clampedPos,
    anchorFinalNetPts: lockedAnchorNetPts,
    peersAbove,
    peersBelow,
  });

  const map = new Map<string, PeerMatchResult[]>();
  const addPeer = (
    club: Club,
    targetPos34: number,
    targetPts34: number,
    mustBeatGd: boolean,
    mustTrailGd: boolean
  ) => {
    const { w: w34, d: d34, l: l34 } = deriveWdLFromPts(targetPts34, totalMatchdays);
    let gf34 = Math.max(
      w34 + 6,
      Math.round(w34 * 2.08 + d34 * 1.05 + l34 * 0.45 + (targetPos34 <= 3 ? (4 - targetPos34) * 3 : 2))
    );
    let ga34 = Math.max(
      l34 + 6,
      Math.round(l34 * 1.78 + d34 * 0.95 + w34 * 0.42 + (targetPos34 - 1) * 0.42 + 3)
    );
    if (mustBeatGd && gf34 - ga34 <= lockedAnchorGd) {
      gf34 = Math.max(w34 + d34, ga34 + lockedAnchorGd + 1);
    } else if (mustTrailGd && gf34 - ga34 >= lockedAnchorGd) {
      ga34 = Math.max(l34 + d34, gf34 - (lockedAnchorGd - 1));
    }
    const pacingProfile = resolvePeerPacingProfile(year, country, tier, targetPos34, archetype);
    const sched = buildDeterministicPeerSchedule(
      `${year}-${country}-${tier}-${club.id}-${club.name}`,
      { pts: targetPts34, w: w34, d: d34, l: l34, gf: gf34, ga: ga34 },
      totalMatchdays,
      pacingProfile,
      targetPos34
    );
    map.set(`${club.id}-${club.name}`, sched.slice(0, halfMds));
  };

  peersAbove.forEach((club, idx) =>
    addPeer(club, idx + 1, aboveTargetPts[idx], aboveTargetPts[idx] === lockedAnchorNetPts, false)
  );
  peersBelow.forEach((club, idx) =>
    addPeer(club, clampedPos + 1 + idx, belowTargetPts[idx], false, belowTargetPts[idx] === lockedAnchorNetPts)
  );

  return map;
};

const composePeerScheduleWithLockedFirstHalf = (
  seedPrefix: string,
  target: TargetRecord34,
  totalMds: number,
  lockedFirstHalf?: PeerMatchResult[],
  pacingProfile: PeerPacingProfile = 'steady_pace',
  targetPos34: number = 9
): PeerMatchResult[] => {
  if (!lockedFirstHalf || lockedFirstHalf.length === 0 || lockedFirstHalf.length >= totalMds) {
    return buildDeterministicPeerSchedule(seedPrefix, target, totalMds, pacingProfile, targetPos34);
  }
  const fhW = lockedFirstHalf.filter((m) => m.res === 'W').length;
  const fhD = lockedFirstHalf.filter((m) => m.res === 'D').length;
  const fhGf = lockedFirstHalf.reduce((s, m) => s + m.gf, 0);
  const fhGa = lockedFirstHalf.reduce((s, m) => s + m.ga, 0);
  const fhPts = fhW * 3 + fhD;

  const shGames = totalMds - lockedFirstHalf.length;
  // If a peer was reassigned to a different zone (e.g. promoted/relegated peer override or
  // surprise point deduction) such that its MD 1-17 points cannot mathematically reach target.pts
  // in the remaining games, fall back to a clean full-season schedule targeting exact target.pts
  // so it never overshoots and displaces the user's canonical rank.
  if (target.pts < fhPts || target.pts > fhPts + shGames * 3) {
    return buildDeterministicPeerSchedule(seedPrefix, target, totalMds, pacingProfile, targetPos34);
  }
  const remPts = target.pts - fhPts;
  const { w: shW, d: shD, l: shL } = deriveWdLFromPts(remPts, shGames);
  const shGf = Math.max(shW, target.gf - fhGf);
  const shGa = Math.max(shL, target.ga - fhGa);

  const secondHalf = buildHalfPeerMatchList(`${seedPrefix}-shlock`, shW, shD, shL, shGf, shGa);
  return [...lockedFirstHalf, ...secondHalf];
};

export interface UserFinalStandingsOverride {
  pos: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number; // net pts
  grossPts?: number;
  pointsDeducted?: number;
}

export interface DeterministicDivisionTableParams {
  year: number;
  country: string;
  tier: number;
  playedMatchdays: number;
  totalMatchdays?: number;
  userClub?: Club | null;
  userInTier?: boolean;
  peers: Club[];
  pendingSeasonState?: PendingSeasonState | null;
  latestOutcome?: MatchdayOutcome | null;
  userOverrideFinal?: UserFinalStandingsOverride | null;
  directRivalOverride?: {
    id?: number | string;
    name: string;
    pts: number;
    gd: number;
    targetPos?: number;
  } | null;
  rivalClub?: { id?: number | string; name?: string } | null;
  insolventClubName?: string | null;
  userPointsDeducted?: number;
  promotedPeerIds?: Set<number | string>;
  promotedPeerNames?: Set<string>;
  relegatedPeerIds?: Set<number | string>;
  relegatedPeerNames?: Set<string>;
  isModActive?: boolean;
  maxCountryTier?: number;
}

const getSeasonalPeerStrengthScore = (
  club: Club,
  year: number,
  country: string,
  tier: number
): number => {
  const rawOvr = club.baseOvr || 65;
  // Dampen extreme Tier 1 OVR gap above 86 so an initial 95-96 giant doesn't lock peer slot #1 100% of seasons
  const base =
    tier === 1 && rawOvr > 86 ? 86 + (rawOvr - 86) * 0.42 : rawOvr;
  const formSwing = seededInt(`str-${year}-${country}-${tier}-${club.id}-${club.name}`, -7, 7);
  let arcDelta = 0;

  if (!club.isInsolventGiant) {
    const arcRoll = deterministicHash(`arc-${year}-${country}-${tier}-${club.id}-${club.name}`);
    if (tier === 1) {
      if (rawOvr >= 83 && arcRoll < 0.12) {
        // Transitional slump / injury wave (-8 to -14)
        arcDelta = -seededInt(`slump-${year}-${club.id}`, 8, 14);
      } else if (rawOvr >= 78 && arcRoll >= 0.78) {
        // Title challenger breakthrough (+5 to +11)
        arcDelta = seededInt(`surge-${year}-${club.id}`, 5, 11);
      } else if (rawOvr >= 72 && rawOvr < 80 && arcRoll >= 0.64 && arcRoll < 0.78) {
        // Dark-horse European push (+7 to +12)
        arcDelta = seededInt(`dark-${year}-${club.id}`, 7, 12);
      }
    } else {
      // Lower tiers (T2-T5): authentic promotion dark-horses and relegation-threatened favourites
      if (arcRoll < 0.10) {
        arcDelta = -seededInt(`lt-slump-${year}-${club.id}`, 5, 9);
      } else if (arcRoll >= 0.86) {
        arcDelta = seededInt(`lt-surge-${year}-${club.id}`, 5, 9);
      }
    }
  }

  return base + formSwing + arcDelta;
};

/**
 * Single deterministic standings engine producing identical 18-club tables across:
 * - Pre-season (MD 0)
 * - Match-by-match Live Simulation (MD 1..34)
 * - Mid-Season Table (MD 17)
 * - Season Finish Archive & Wrap-Up Modal (MD 34)
 */
export const buildDeterministicDivisionTable = (
  params: DeterministicDivisionTableParams
): LiveStandingsRow[] => {
  const {
    year,
    country,
    tier,
    playedMatchdays,
    totalMatchdays = 34,
    userClub,
    userInTier = Boolean(userClub),
    peers,
    pendingSeasonState,
    latestOutcome,
    userOverrideFinal,
    directRivalOverride,
    rivalClub,
    insolventClubName,
    userPointsDeducted = 0,
    promotedPeerIds,
    promotedPeerNames,
    relegatedPeerIds,
    relegatedPeerNames,
    isModActive = false,
    maxCountryTier: explicitMaxCountryTier,
  } = params;

  const effectiveMd = Math.max(0, Math.min(totalMatchdays, playedMatchdays));
  const rivalNameLower = (rivalClub?.name || '').toLowerCase().trim();
  const isPeerRival = (c: Club) =>
    Boolean(
      rivalClub &&
        ((c.id != null && rivalClub.id != null && String(c.id) === String(rivalClub.id)) ||
          (rivalNameLower && c.name.toLowerCase().trim() === rivalNameLower))
    );

  // Pure seasonal strength ordering (identical between live simulation MD 1..34 and final archive)
  const strengthOrderedPeers = [...peers].sort((a, b) => {
    const bScore = getSeasonalPeerStrengthScore(b, year, country, tier);
    const aScore = getSeasonalPeerStrengthScore(a, year, country, tier);
    if (bScore !== aScore) return bScore - aScore;
    return a.name.localeCompare(b.name);
  });

  // Order peers deterministically by season strength & promotion/relegation coherence
  const orderedPeers = [...peers].sort((a, b) => {
    if (promotedPeerIds || promotedPeerNames) {
      const aProm = Boolean(promotedPeerIds?.has(a.id) || promotedPeerNames?.has(a.name.toLowerCase().trim()));
      const bProm = Boolean(promotedPeerIds?.has(b.id) || promotedPeerNames?.has(b.name.toLowerCase().trim()));
      if (aProm && !bProm) return -1;
      if (!aProm && bProm) return 1;
    }
    if (relegatedPeerIds || relegatedPeerNames) {
      const aRel = Boolean(relegatedPeerIds?.has(a.id) || relegatedPeerNames?.has(a.name.toLowerCase().trim()));
      const bRel = Boolean(relegatedPeerIds?.has(b.id) || relegatedPeerNames?.has(b.name.toLowerCase().trim()));
      if (aRel && !bRel) return 1;
      if (!aRel && bRel) return -1;
    }
    const bScore = getSeasonalPeerStrengthScore(b, year, country, tier);
    const aScore = getSeasonalPeerStrengthScore(a, year, country, tier);
    if (bScore !== aScore) return bScore - aScore;
    return a.name.localeCompare(b.name);
  });

  // Pre-season MD 0: exact deterministic seeded OVR ranking with 0 matches played
  if (effectiveMd === 0) {
    const allPreSeason = [
      ...(userInTier && userClub ? [{ club: userClub, isUser: true }] : []),
      ...orderedPeers.map((c) => ({ club: c, isUser: false })),
    ].slice(0, 18);

    allPreSeason.sort((a, b) => {
      const bEff = (b.club.baseOvr || 65) + seededInt(`pre-${year}-${country}-${tier}-${b.club.id}`, -4, 4);
      const aEff = (a.club.baseOvr || 65) + seededInt(`pre-${year}-${country}-${tier}-${a.club.id}`, -4, 4);
      if (bEff !== aEff) return bEff - aEff;
      return a.club.name.localeCompare(b.club.name);
    });

    return allPreSeason.map((item, idx) => ({
      pos: idx + 1,
      id: item.club.id,
      name: item.club.name,
      color: item.club.color,
      logo: isModActive ? item.club.logo : undefined,
      mp: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      pts: 0,
      gd: '0',
      isUser: item.isUser,
      isReserve: Boolean(item.club.isReserve) || isReserveTeam(item.club.name),
      isRival: !item.isUser && isPeerRival(item.club),
      pointsDeducted: item.isUser
        ? userPointsDeducted > 0
          ? userPointsDeducted
          : undefined
        : insolventClubName && item.club.name === insolventClubName
        ? 2
        : undefined,
      form: [],
      isPromotionZone: tier > 1 ? idx < 2 : idx < 4,
      isRelegationZone: idx >= allPreSeason.length - 3,
    }));
  }

  // Anchor final 34-matchday standings around user's pending or overridden outcome
  const schedule = pendingSeasonState?.matchdaySchedule || pendingSeasonState?.schedule || [];
  const lastScheduled = schedule.length > 0 ? schedule[schedule.length - 1] : undefined;

  const anchorPos = userInTier
    ? Math.max(
        1,
        Math.min(
          18,
          userOverrideFinal?.pos ??
            pendingSeasonState?.pos ??
            pendingSeasonState?.approxPos ??
            lastScheduled?.runningPos ??
            9
        )
      )
    : 0;

  const anchorFinalNetPts = userInTier
    ? userOverrideFinal?.pts ??
      Math.max(
        0,
        (pendingSeasonState?.pts ?? lastScheduled?.runningPts ?? DEFAULT_MD34_CURVE[anchorPos] ?? 42) -
          userPointsDeducted
      )
    : 0;

  const anchorFinalGd = userInTier
    ? userOverrideFinal
      ? userOverrideFinal.gf - userOverrideFinal.ga
      : pendingSeasonState?.gd ??
        ((pendingSeasonState?.gf ?? 52) - (pendingSeasonState?.ga ?? 42))
    : 0;

  // Partition 17 peers cleanly around anchorPos
  const peerListForTable = orderedPeers.slice(0, userInTier ? 17 : 18);
  if (userInTier && directRivalOverride && peerListForTable.length > 0) {
    const rivalIdx = peerListForTable.findIndex(
      (c) =>
        (directRivalOverride.id != null && String(c.id) === String(directRivalOverride.id)) ||
        c.name.toLowerCase().trim() === directRivalOverride.name.toLowerCase().trim()
    );
    if (rivalIdx !== -1) {
      const [riv] = peerListForTable.splice(rivalIdx, 1);
      const desiredPeerSlot =
        directRivalOverride.targetPos && directRivalOverride.targetPos !== anchorPos
          ? directRivalOverride.targetPos > anchorPos
            ? directRivalOverride.targetPos - 2
            : directRivalOverride.targetPos - 1
          : anchorPos <= 2
          ? anchorPos === 1
            ? 0
            : 0
          : Math.max(0, Math.min(peerListForTable.length, anchorPos - 2));
      peerListForTable.splice(Math.max(0, Math.min(peerListForTable.length, desiredPeerSlot)), 0, riv);
    }
  }

  const aboveCount = userInTier ? Math.max(0, Math.min(peerListForTable.length, anchorPos - 1)) : 0;
  const peersAbove = userInTier ? peerListForTable.slice(0, aboveCount) : [];
  const peersBelow = userInTier ? peerListForTable.slice(aboveCount) : peerListForTable;

  // Assign full-season MD 34 target points via season archetype curve (allowing natural GD tiebreakers)
  const { archetype, aboveTargetPts, belowTargetPts } = computePeerTargetPoints({
    year,
    country,
    tier,
    userInTier,
    anchorPos,
    anchorFinalNetPts,
    peersAbove,
    peersBelow,
    directRivalOverride,
  });

  const lockedFhAnchorPos = pendingSeasonState?._meta?.lockedFirstHalfAnchorPos;
  const lockedFhHalfMds = pendingSeasonState?.dilemmaMatchday || Math.floor(totalMatchdays / 2);
  const lockedFirstHalfPeerMap =
    userInTier && lockedFhAnchorPos != null
      ? buildLockedFirstHalfPeerMap({
          orderedPeers: strengthOrderedPeers,
          year,
          country,
          tier,
          totalMatchdays,
          halfMds: lockedFhHalfMds,
          lockedAnchorPos: lockedFhAnchorPos,
          lockedAnchorNetPts: Math.max(
            0,
            (pendingSeasonState?._meta?.lockedFirstHalfAnchorPts ?? DEFAULT_MD34_CURVE[lockedFhAnchorPos] ?? 42) -
              userPointsDeducted
          ),
          lockedAnchorGd: pendingSeasonState?._meta?.lockedFirstHalfAnchorGd ?? anchorFinalGd,
        })
      : null;

  const buildPeerRowAtMd = (
    club: Club,
    targetPos34: number,
    targetPts34: number,
    mustBeatUserGd: boolean,
    mustTrailUserGd: boolean,
    overrideGd34?: number,
    bypassLockedFirstHalf?: boolean
  ): LiveStandingsRow => {
    const isDebtPenalized = Boolean(insolventClubName && club.name === insolventClubName);
    const grossTargetPts34 = isDebtPenalized
      ? Math.min(totalMatchdays * 3, targetPts34 + 2)
      : targetPts34;
    const { w: w34, d: d34, l: l34 } = deriveWdLFromPts(grossTargetPts34, totalMatchdays);
    let gf34 = Math.max(
      w34 + 6,
      Math.round(w34 * 2.08 + d34 * 1.05 + l34 * 0.45 + (targetPos34 <= 3 ? (4 - targetPos34) * 3 : 2))
    );
    let ga34 = Math.max(
      l34 + 6,
      Math.round(l34 * 1.78 + d34 * 0.95 + w34 * 0.42 + (targetPos34 - 1) * 0.42 + 3)
    );

    if (overrideGd34 !== undefined) {
      if (overrideGd34 >= 0) {
        gf34 = Math.max(w34 + d34, l34 + d34 + overrideGd34, ga34 + overrideGd34);
        ga34 = gf34 - overrideGd34;
      } else {
        ga34 = Math.max(l34 + d34, w34 + d34 - overrideGd34, gf34 - overrideGd34);
        gf34 = ga34 + overrideGd34;
      }
    } else if (mustBeatUserGd && gf34 - ga34 <= anchorFinalGd) {
      gf34 = Math.max(w34 + d34, ga34 + anchorFinalGd + 1);
    } else if (mustTrailUserGd && gf34 - ga34 >= anchorFinalGd) {
      ga34 = Math.max(l34 + d34, gf34 - (anchorFinalGd - 1));
    }

    const pacingProfile = resolvePeerPacingProfile(year, country, tier, targetPos34, archetype);
    const peerSched = composePeerScheduleWithLockedFirstHalf(
      `${year}-${country}-${tier}-${club.id}-${club.name}`,
      { pts: grossTargetPts34, w: w34, d: d34, l: l34, gf: gf34, ga: ga34 },
      totalMatchdays,
      bypassLockedFirstHalf ? undefined : lockedFirstHalfPeerMap?.get(`${club.id}-${club.name}`),
      pacingProfile,
      targetPos34
    );

    const slice = peerSched.slice(0, effectiveMd);
    const w = slice.filter((m) => m.res === 'W').length;
    const d = slice.filter((m) => m.res === 'D').length;
    const l = slice.filter((m) => m.res === 'L').length;
    const gf = slice.reduce((s, m) => s + m.gf, 0);
    const ga = slice.reduce((s, m) => s + m.ga, 0);
    const rawPts = w * 3 + d;
    const appliedDeduction = isDebtPenalized && effectiveMd > 0 ? Math.min(2, rawPts) : 0;
    const pts = rawPts - appliedDeduction;
    const gdNum = gf - ga;

    return {
      pos: targetPos34,
      id: club.id,
      name: club.name,
      color: club.color,
      logo: isModActive ? club.logo : undefined,
      mp: effectiveMd,
      w,
      d,
      l,
      gf,
      ga,
      pts,
      gd: gdNum > 0 ? `+${gdNum}` : `${gdNum}`,
      isUser: false,
      isReserve: Boolean(club.isReserve) || isReserveTeam(club.name),
      isRival: isPeerRival(club),
      pointsDeducted: appliedDeduction > 0 ? appliedDeduction : undefined,
      relegationCrisisYears:
        typeof club.relegationCrisisYears === 'number' && club.relegationCrisisYears > 0
          ? club.relegationCrisisYears
          : undefined,
      form: slice.slice(-5).map((m) => m.res),
    };
  };

  const rows: LiveStandingsRow[] = [];

  peersAbove.forEach((club, idx) => {
    const pos34 = idx + 1;
    const pts34 = aboveTargetPts[idx];
    const isRival = Boolean(
      directRivalOverride && club.name.toLowerCase().trim() === directRivalOverride.name.toLowerCase().trim()
    );
    rows.push(
      buildPeerRowAtMd(
        club,
        pos34,
        pts34,
        pts34 === anchorFinalNetPts,
        false,
        isRival ? directRivalOverride?.gd : undefined,
        isRival
      )
    );
  });

  if (userInTier && userClub) {
    let w = 0;
    let d = 0;
    let l = 0;
    let gf = 0;
    let ga = 0;
    let pts = 0;
    let form: ('W' | 'D' | 'L')[] = [];

    if (effectiveMd >= totalMatchdays && userOverrideFinal) {
      w = userOverrideFinal.w;
      d = userOverrideFinal.d;
      l = userOverrideFinal.l;
      gf = userOverrideFinal.gf;
      ga = userOverrideFinal.ga;
      pts = userOverrideFinal.pts;
      form = schedule.slice(0, totalMatchdays - 1).slice(-4).map((m) => m.result);
      const lastRes: 'W' | 'D' | 'L' =
        w > (schedule[totalMatchdays - 2]?.runningWins ?? 0)
          ? 'W'
          : d > (schedule[totalMatchdays - 2]?.runningDraws ?? 0)
          ? 'D'
          : 'L';
      form.push(lastRes);
    } else if (latestOutcome) {
      w = latestOutcome.runningWins ?? latestOutcome.runningW ?? 0;
      d = latestOutcome.runningDraws ?? latestOutcome.runningD ?? 0;
      l = latestOutcome.runningLosses ?? latestOutcome.runningL ?? Math.max(0, effectiveMd - w - d);
      gf = latestOutcome.runningGf ?? w * 2;
      ga = latestOutcome.runningGa ?? l * 2;
      const rawPts = latestOutcome.runningPoints ?? latestOutcome.runningPts ?? w * 3 + d;
      pts =
        effectiveMd >= totalMatchdays && userPointsDeducted > 0
          ? Math.max(0, rawPts - userPointsDeducted)
          : rawPts;
      form = schedule.slice(0, effectiveMd).slice(-5).map((m) => m.result);
    } else if (schedule.length >= effectiveMd && effectiveMd > 0) {
      const slice = schedule.slice(0, effectiveMd);
      const outcomeAtMd = slice[slice.length - 1];
      w = outcomeAtMd.runningWins ?? slice.filter((m) => m.result === 'W').length;
      d = outcomeAtMd.runningDraws ?? slice.filter((m) => m.result === 'D').length;
      l = outcomeAtMd.runningLosses ?? slice.filter((m) => m.result === 'L').length;
      gf = outcomeAtMd.runningGf ?? slice.reduce((s, m) => s + m.userGoals, 0);
      ga = outcomeAtMd.runningGa ?? slice.reduce((s, m) => s + m.oppGoals, 0);
      const rawPts = outcomeAtMd.runningPts ?? w * 3 + d;
      pts =
        effectiveMd >= totalMatchdays && userPointsDeducted > 0
          ? Math.max(0, rawPts - userPointsDeducted)
          : rawPts;
      form = slice.slice(-5).map((m) => m.result);
    } else {
      const derived = deriveWdLFromPts(anchorFinalNetPts, totalMatchdays);
      w = Math.round((derived.w * effectiveMd) / totalMatchdays);
      d = Math.min(effectiveMd - w, Math.round((derived.d * effectiveMd) / totalMatchdays));
      l = Math.max(0, effectiveMd - w - d);
      gf = Math.round(w * 2 + d);
      ga = Math.round(l * 1.8 + d);
      pts = w * 3 + d;
    }

    const userGdNum = gf - ga;
    rows.push({
      pos: anchorPos,
      id: userClub.id,
      name: userClub.name,
      color: userClub.color,
      logo: isModActive ? userClub.logo : undefined,
      mp: effectiveMd,
      w,
      d,
      l,
      gf,
      ga,
      pts,
      gd: userGdNum > 0 ? `+${userGdNum}` : `${userGdNum}`,
      isUser: true,
      isReserve: Boolean(userClub.isReserve) || isReserveTeam(userClub.name),
      isRival: false,
      pointsDeducted: userPointsDeducted > 0 ? userPointsDeducted : undefined,
      relegationCrisisYears:
        typeof userClub.relegationCrisisYears === 'number' && userClub.relegationCrisisYears > 0
          ? userClub.relegationCrisisYears
          : undefined,
      form,
    });
  }

  peersBelow.forEach((club, idx) => {
    const pos34 = userInTier ? anchorPos + 1 + idx : idx + 1;
    const pts34 = belowTargetPts[idx];
    const isRival = Boolean(
      directRivalOverride && club.name.toLowerCase().trim() === directRivalOverride.name.toLowerCase().trim()
    );
    rows.push(
      buildPeerRowAtMd(
        club,
        pos34,
        pts34,
        false,
        pts34 === anchorFinalNetPts,
        isRival ? directRivalOverride?.gd : undefined,
        isRival
      )
    );
  });

  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdDiff = parseInt(String(b.gd || 0), 10) - parseInt(String(a.gd || 0), 10);
    if (gdDiff !== 0) return gdDiff;
    if (b.gf !== a.gf) return b.gf - a.gf;
    if (b.w !== a.w) return b.w - a.w;
    if (a.isUser !== b.isUser) return a.isUser ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const maxPlayoffRank = ['ENG', 'ESP', 'ITA', 'USA', 'FRA', 'SCO'].includes(country) ? 6 : 3;
  const maxCountryTier = explicitMaxCountryTier ?? Math.max(getMaxTier(country), tier);
  rows.forEach((r, idx) => {
    r.pos = idx + 1;
    r.isPromotionZone = tier > 1 ? idx < Math.max(2, maxPlayoffRank) : idx < 4;
    r.isRelegationZone = tier < maxCountryTier && idx >= rows.length - 3;
  });

  return rows;
};

/**
 * Stamps every matchday outcome (MD 1..totalMatchdays) with the exact user league position
 * produced by `buildDeterministicDivisionTable` so live ticker, Mid-Season Dilemma, Winter Break,
 * Standings preview, and Full League Table share one 100% consistent source of truth.
 */
export const syncScheduleRunningPositions = (params: {
  year: number;
  country: string;
  tier: number;
  totalMatchdays?: number;
  userClub: Club;
  peers: Club[];
  pendingSeasonState: PendingSeasonState;
  rivalClub?: { id?: number | string; name?: string } | null;
  userPointsDeducted?: number;
  isModActive?: boolean;
}): { schedule: MatchdayOutcome[]; midPos: number; midPts: number } => {
  const {
    year,
    country,
    tier,
    totalMatchdays = 34,
    userClub,
    peers,
    pendingSeasonState,
    rivalClub,
    userPointsDeducted = 0,
    isModActive = false,
  } = params;

  const schedule = (pendingSeasonState.matchdaySchedule || pendingSeasonState.schedule || []).map((m) => ({ ...m }));
  if (schedule.length === 0) {
    return {
      schedule,
      midPos: pendingSeasonState.pos || pendingSeasonState.approxPos || 9,
      midPts: Math.round((pendingSeasonState.pts || 40) / 2),
    };
  }

  const orderedPeers = [...peers].sort((a, b) => {
    const bScore = getSeasonalPeerStrengthScore(b, year, country, tier);
    const aScore = getSeasonalPeerStrengthScore(a, year, country, tier);
    if (bScore !== aScore) return bScore - aScore;
    return a.name.localeCompare(b.name);
  });

  const lastScheduled = schedule[schedule.length - 1];
  const anchorPos = Math.max(
    1,
    Math.min(18, pendingSeasonState.pos ?? pendingSeasonState.approxPos ?? lastScheduled?.runningPos ?? 9)
  );
  const anchorFinalNetPts = Math.max(
    0,
    (pendingSeasonState.pts ?? lastScheduled?.runningPts ?? DEFAULT_MD34_CURVE[anchorPos] ?? 42) - userPointsDeducted
  );
  const anchorFinalGd =
    pendingSeasonState.gd ?? ((pendingSeasonState.gf ?? 52) - (pendingSeasonState.ga ?? 42));

  const peerListForTable = orderedPeers.slice(0, 17);
  const aboveCount = Math.max(0, Math.min(peerListForTable.length, anchorPos - 1));
  const peersAbove = peerListForTable.slice(0, aboveCount);
  const peersBelow = peerListForTable.slice(aboveCount);

  const { archetype, aboveTargetPts, belowTargetPts } = computePeerTargetPoints({
    year,
    country,
    tier,
    userInTier: true,
    anchorPos,
    anchorFinalNetPts,
    peersAbove,
    peersBelow,
  });

  // Pre-build cumulative MD stats for all 17 peers ONCE (O(17 * 34) -> < 0.2ms total)
  interface PeerCumStats {
    name: string;
    pts: number[];
    gd: number[];
    gf: number[];
    w: number[];
  }

  const lockedSyncAnchorPos = pendingSeasonState._meta?.lockedFirstHalfAnchorPos;
  const lockedSyncHalfMds = pendingSeasonState.dilemmaMatchday || Math.floor(totalMatchdays / 2);
  const lockedSyncPeerMap =
    lockedSyncAnchorPos != null
      ? buildLockedFirstHalfPeerMap({
          orderedPeers,
          year,
          country,
          tier,
          totalMatchdays,
          halfMds: lockedSyncHalfMds,
          lockedAnchorPos: lockedSyncAnchorPos,
          lockedAnchorNetPts: Math.max(
            0,
            (pendingSeasonState._meta?.lockedFirstHalfAnchorPts ?? DEFAULT_MD34_CURVE[lockedSyncAnchorPos] ?? 42) -
              userPointsDeducted
          ),
          lockedAnchorGd: pendingSeasonState._meta?.lockedFirstHalfAnchorGd ?? anchorFinalGd,
        })
      : null;

  const buildPeerCum = (
    club: Club,
    targetPos34: number,
    targetPts34: number,
    mustBeatUserGd: boolean,
    mustTrailUserGd: boolean
  ): PeerCumStats => {
    const { w: w34, d: d34, l: l34 } = deriveWdLFromPts(targetPts34, totalMatchdays);
    let gf34 = Math.max(
      w34 + 6,
      Math.round(w34 * 2.08 + d34 * 1.05 + l34 * 0.45 + (targetPos34 <= 3 ? (4 - targetPos34) * 3 : 2))
    );
    let ga34 = Math.max(
      l34 + 6,
      Math.round(l34 * 1.78 + d34 * 0.95 + w34 * 0.42 + (targetPos34 - 1) * 0.42 + 3)
    );
    if (mustBeatUserGd && gf34 - ga34 <= anchorFinalGd) {
      gf34 = Math.max(w34 + d34, ga34 + anchorFinalGd + 1);
    } else if (mustTrailUserGd && gf34 - ga34 >= anchorFinalGd) {
      ga34 = Math.max(l34 + d34, gf34 - (anchorFinalGd - 1));
    }

    const pacingProfile = resolvePeerPacingProfile(year, country, tier, targetPos34, archetype);
    const peerSched = composePeerScheduleWithLockedFirstHalf(
      `${year}-${country}-${tier}-${club.id}-${club.name}`,
      { pts: targetPts34, w: w34, d: d34, l: l34, gf: gf34, ga: ga34 },
      totalMatchdays,
      lockedSyncPeerMap?.get(`${club.id}-${club.name}`),
      pacingProfile,
      targetPos34
    );

    const ptsArr = new Array<number>(totalMatchdays);
    const gdArr = new Array<number>(totalMatchdays);
    const gfArr = new Array<number>(totalMatchdays);
    const wArr = new Array<number>(totalMatchdays);

    let cw = 0;
    let cd = 0;
    let cgf = 0;
    let cga = 0;
    for (let i = 0; i < totalMatchdays; i++) {
      const m = peerSched[i];
      if (m) {
        if (m.res === 'W') cw += 1;
        else if (m.res === 'D') cd += 1;
        cgf += m.gf;
        cga += m.ga;
      }
      ptsArr[i] = cw * 3 + cd;
      gdArr[i] = cgf - cga;
      gfArr[i] = cgf;
      wArr[i] = cw;
    }

    return { name: club.name, pts: ptsArr, gd: gdArr, gf: gfArr, w: wArr };
  };

  const peerCums: PeerCumStats[] = [
    ...peersAbove.map((club, idx) =>
      buildPeerCum(club, idx + 1, aboveTargetPts[idx], aboveTargetPts[idx] === anchorFinalNetPts, false)
    ),
    ...peersBelow.map((club, idx) =>
      buildPeerCum(club, anchorPos + 1 + idx, belowTargetPts[idx], false, belowTargetPts[idx] === anchorFinalNetPts)
    ),
  ];

  // Rank user against all 17 peers at every matchday using the exact comparator from buildDeterministicDivisionTable
  for (let idx = 0; idx < schedule.length; idx++) {
    const md = idx + 1;
    const outcome = schedule[idx];
    const uW = outcome.runningWins ?? outcome.runningW ?? 0;
    const uD = outcome.runningDraws ?? outcome.runningD ?? 0;
    const uGf = outcome.runningGf ?? uW * 2;
    const uGa = outcome.runningGa ?? Math.max(0, md - uW - uD) * 2;
    const uGd = uGf - uGa;
    const rawUPts = outcome.runningPoints ?? outcome.runningPts ?? uW * 3 + uD;
    const uPts = md >= totalMatchdays && userPointsDeducted > 0 ? Math.max(0, rawUPts - userPointsDeducted) : rawUPts;

    let aheadCount = 0;
    for (let p = 0; p < peerCums.length; p++) {
      const peer = peerCums[p];
      const pPts = peer.pts[idx] ?? 0;
      const pGd = peer.gd[idx] ?? 0;
      const pGf = peer.gf[idx] ?? 0;
      const pW = peer.w[idx] ?? 0;
      // Same tiebreak order as buildDeterministicDivisionTable (note: on full tie user sorts ahead)
      if (
        pPts > uPts ||
        (pPts === uPts && pGd > uGd) ||
        (pPts === uPts && pGd === uGd && pGf > uGf) ||
        (pPts === uPts && pGd === uGd && pGf === uGf && pW > uW)
      ) {
        aheadCount += 1;
      }
    }

    const exactPos = aheadCount + 1;
    outcome.runningPos = exactPos;
    outcome.runningPosition = exactPos;
  }

  const halfwayIdx = Math.min(schedule.length - 1, Math.max(0, (pendingSeasonState.dilemmaMatchday || 17) - 1));
  const midRow = buildDeterministicDivisionTable({
    year,
    country,
    tier,
    playedMatchdays: halfwayIdx + 1,
    totalMatchdays,
    userClub,
    userInTier: true,
    peers,
    pendingSeasonState: { ...pendingSeasonState, schedule, matchdaySchedule: schedule },
    latestOutcome: schedule[halfwayIdx],
    rivalClub,
    userPointsDeducted,
    isModActive,
  }).find((r) => r.isUser);

  const midPos = midRow?.pos ?? schedule[halfwayIdx]?.runningPos ?? anchorPos;
  const midPts = midRow?.pts ?? schedule[halfwayIdx]?.runningPts ?? 24;
  if (schedule[halfwayIdx]) {
    schedule[halfwayIdx].runningPos = midPos;
    schedule[halfwayIdx].runningPosition = midPos;
  }

  return { schedule, midPos, midPts };
};

/**
 * Estimates annual financial-audit point deduction coherently across pre-sim & end-of-season.
 */
export const estimateDebtPointDeduction = (
  budget: number,
  seasonsInDebt: number = 0,
  projectedNet: number = 0,
  tier: number = 1,
  country: string = 'GER'
): number => {
  return evaluateSeasonDebtSanctions({
    budget,
    creditLimit: getCreditLimit(tier, country),
    net: projectedNet,
    seasonsInDebt,
    tier,
  }).pointsDeducted;
};

export type StandingsZoneStatus =
  | 'champion'
  | 'champions_league'
  | 'euro_quali'
  | 'auto_promo'
  | 'playoff'
  | 'relegation'
  | undefined;

export interface StandingsRowPresentation {
  consequenceBorder: string;
  consequenceTitle: string;
  rowBg: string;
  showRivalBadge: boolean;
}

export const isExtendedPlayoffCountry = (country: string): boolean =>
  ['ENG', 'USA', 'SCO', 'ESP', 'ITA', 'FRA'].includes(country);

export const getTier1ContinentalCutoffs = (country: string): { clCutoff: number; euroCutoff: number } => {
  const region = getRegion(country);
  const isTop5Uefa = ['GER', 'ENG', 'ESP', 'ITA', 'FRA'].includes(country);
  const clCutoff =
    region === 'CONMEBOL' ? 4 : region === 'AFC' ? 2 : region === 'CONCACAF' ? 4 : isTop5Uefa ? 4 : 1;
  const euroCutoff =
    region === 'CONMEBOL' ? 8 : region === 'AFC' ? 6 : region === 'CONCACAF' ? 7 : isTop5Uefa ? 7 : 6;
  return { clCutoff, euroCutoff };
};

export const isReserveTeamName = (name: string): boolean => {
  if (name === 'SSV Jeddeloh II' || name.toLowerCase().includes('jeddeloh ii')) return false;
  return isReserveClub(name);
};

export const canReservePromoteInDivision = (params: {
  clubName: string;
  tier: number;
  country: string;
  clubsDb?: Club[];
  projectedOffset?: number;
}): boolean => {
  const { clubName, tier, country, clubsDb = [], projectedOffset = 0 } = params;
  const targetTier = tier - 1;
  if (targetTier < 1) return false;
  if (!isReserveTeamName(clubName)) return true;

  const minAllowedTier = getMinAllowedTierForReserve(country);
  if (targetTier < minAllowedTier) return false;

  // Enforce separation from senior parent club if parent club exists in clubsDb
  if (clubsDb.length > 0) {
    const cleanBase = clubName
      .replace(/\s+Res\.?$/i, '')
      .replace(/\s+Reserve$/i, '')
      .replace(/\s+II$/, '')
      .replace(/\s+\(?B\)?$/, '')
      .replace(/\s+Castilla$/, '')
      .replace(/\s+B$/, '')
      .replace(/\s+2$/, '')
      .trim()
      .toLowerCase();
    const parent = clubsDb.find(
      (c) =>
        (c.country || 'GER') === country &&
        !isReserveTeamName(c.name) &&
        c.name.toLowerCase().trim() === cleanBase
    );
    if (parent && targetTier <= parent.tier) return false;

    const reservesInTargetTier = clubsDb.filter(
      (c) => (c.country || 'GER') === country && c.tier === targetTier && isReserveTeamName(c.name)
    ).length;
    if (reservesInTargetTier + projectedOffset >= 4) return false;
  }

  return true;
};

export interface StandingsZoneMapParams {
  rows: Array<{ name: string; isReserve?: boolean }>;
  tier: number;
  country: string;
  maxTier: number;
  clubsDb?: Club[];
  canPromoteReserve?: (clubName: string) => boolean;
  hasExtraClSpot?: boolean;
}

/**
 * Computes table zone status for every row index (0-based) in a division table:
 * - Tier 1: Champion (1st), Primary Intl. Comp (CL/Libertadores/etc., +1 when nation holds Top-2 coeff bonus),
 *   Secondary Intl. Comps, and Relegation (only where tier < maxTier and not a closed league like MLS).
 * - Tier 2+: Automatic Promotion (top 2 eligible), Promotion Playoff (next 1 or 4 eligible) — omitted for USL Tier 2
 *   below closed MLS — and Relegation (only where tier < maxTier).
 */
export const computeStandingsZoneMap = ({
  rows,
  tier,
  country,
  maxTier,
  clubsDb,
  canPromoteReserve,
  hasExtraClSpot = false,
}: StandingsZoneMapParams): Map<number, StandingsZoneStatus> => {
  const map = new Map<number, StandingsZoneStatus>();
  if (!rows || rows.length === 0) return map;

  const effectiveMaxTier = Math.max(1, maxTier);
  const closedTopFlight = isClosedTopFlight(country, tier);
  const promoBlocked = isPromotionBlockedIntoClosedTopFlight(country, tier);
  const hasRelegation = tier < effectiveMaxTier && !closedTopFlight;

  if (tier === 1) {
    const { clCutoff, euroCutoff } = getTier1ContinentalCutoffs(country);
    const effectiveClCutoff =
      hasExtraClSpot && clCutoff >= 2
        ? Math.min(Math.max(clCutoff, rows.length - 4), clCutoff + 1)
        : clCutoff;
    const effectiveEuroCutoff = Math.max(euroCutoff, effectiveClCutoff + (euroCutoff > clCutoff ? 2 : 0));
    rows.forEach((_, idx) => {
      if (idx === 0) map.set(idx, 'champion');
      else if (idx < effectiveClCutoff) map.set(idx, 'champions_league');
      else if (idx < effectiveEuroCutoff) map.set(idx, 'euro_quali');
    });
  } else if (promoBlocked) {
    if (rows.length > 0) {
      map.set(0, 'champion');
    }
  } else {
    const targetAutoPromos = 2;
    const targetPlayoffs = isExtendedPlayoffCountry(country) ? 4 : 1;
    let autoPromoCount = 0;
    let playoffCount = 0;

    rows.forEach((row, idx) => {
      const reserve = row.isReserve ?? isReserveTeamName(row.name);
      if (reserve) {
        const eligible = canPromoteReserve
          ? canPromoteReserve(row.name)
          : canReservePromoteInDivision({ clubName: row.name, tier, country, clubsDb });
        if (!eligible) return;
      }
      if (autoPromoCount < targetAutoPromos) {
        map.set(idx, 'auto_promo');
        autoPromoCount++;
      } else if (playoffCount < targetPlayoffs) {
        map.set(idx, 'playoff');
        playoffCount++;
      }
    });
  }

  if (hasRelegation) {
    const numRelegationSpots = country === 'TUR' && tier === 3 ? 2 : 3;
    const startIdx = Math.max(0, rows.length - numRelegationSpots);
    for (let idx = startIdx; idx < rows.length; idx++) {
      map.set(idx, 'relegation');
    }
  }

  return map;
};

export interface StandingsZoneLegendItem {
  key: 'champion' | 'champions_league' | 'euro_quali' | 'auto_promo' | 'playoff' | 'relegation';
  label: string;
  dotClass: string;
}

export const getStandingsZoneLegendItems = (params: {
  tier: number;
  country: string;
  maxTier: number;
  compact?: boolean;
  hasExtraClSpot?: boolean;
}): StandingsZoneLegendItem[] => {
  const { tier, country, maxTier, compact = false, hasExtraClSpot = false } = params;
  const effectiveMaxTier = Math.max(1, maxTier);
  const closedTopFlight = isClosedTopFlight(country, tier);
  const promoBlocked = isPromotionBlockedIntoClosedTopFlight(country, tier);
  const hasRelegation = tier < effectiveMaxTier && !closedTopFlight;
  const items: StandingsZoneLegendItem[] = [];

  if (tier === 1) {
    const region = getRegion(country);
    const { clCutoff } = getTier1ContinentalCutoffs(country);
    const regionalLegend = getRegionalQualificationLegend(country);
    const compactPrimary =
      region === 'CONMEBOL'
        ? 'Libertadores'
        : region === 'CONCACAF'
        ? 'CONCACAF'
        : region === 'AFC'
        ? 'AFC CL'
        : 'CL';
    const compactSecondary =
      region === 'CONMEBOL'
        ? 'Sudamericana'
        : region === 'CONCACAF'
        ? 'Leagues Cup'
        : region === 'AFC'
        ? 'AFC Cup'
        : 'Europe';

    if (clCutoff > 1) {
      items.push({
        key: 'champion',
        label: compact ? 'Champion' : 'Champion',
        dotClass: 'bg-amber-500',
      });
      items.push({
        key: 'champions_league',
        label: compact
          ? `${compactPrimary}${hasExtraClSpot ? ' (+1)' : ''}`
          : `${regionalLegend.primaryShort}${hasExtraClSpot ? ' (+1 Coeff Spot)' : ''}`,
        dotClass: 'bg-blue-600',
      });
    } else {
      items.push({
        key: 'champion',
        label: compact ? `Champ & ${compactPrimary}` : `Champion & ${regionalLegend.primaryShort}`,
        dotClass: 'bg-amber-500',
      });
    }

    items.push({
      key: 'euro_quali',
      label: compact ? compactSecondary : regionalLegend.secondaryShort,
      dotClass: 'bg-sky-500',
    });

    if (hasRelegation) {
      items.push({
        key: 'relegation',
        label: compact ? 'Relegation' : 'Relegation Zone',
        dotClass: 'bg-rose-500',
      });
    }
  } else if (promoBlocked) {
    items.push({
      key: 'champion',
      label: compact ? 'Champion' : 'Division Champion (Closed Top Flight)',
      dotClass: 'bg-amber-500',
    });
    if (hasRelegation) {
      items.push({
        key: 'relegation',
        label: compact ? 'Relegation' : 'Relegation Zone',
        dotClass: 'bg-rose-500',
      });
    }
  } else {
    items.push({
      key: 'auto_promo',
      label: compact ? 'Promotion' : 'Automatic Promotion',
      dotClass: 'bg-emerald-500',
    });
    items.push({
      key: 'playoff',
      label: compact ? 'Playoff' : 'Promotion Playoff',
      dotClass: 'bg-sky-500',
    });
    if (hasRelegation) {
      items.push({
        key: 'relegation',
        label: compact ? 'Relegation' : 'Relegation Zone',
        dotClass: 'bg-rose-500',
      });
    }
  }

  return items;
};

export interface OverviewStandingsRowZoneStyle {
  rowClass: string;
  rankClass: string;
  title: string;
  zoneKey: string;
}

export const resolveOverviewStandingsRowZoneStyle = (params: {
  status: StandingsZoneStatus;
  isUser: boolean;
  country: string;
}): OverviewStandingsRowZoneStyle => {
  const { status, isUser, country } = params;
  const legend = getRegionalQualificationLegend(country);

  const titleByStatus: Record<Exclude<StandingsZoneStatus, undefined>, string> = {
    champion: legend.champTooltip,
    champions_league: legend.primaryTooltip,
    euro_quali: legend.secondaryTooltip,
    auto_promo: 'Automatic Promotion',
    playoff: 'Promotion Playoff',
    relegation: 'Relegation Zone',
  };

  const title = status ? titleByStatus[status] : '';
  const zoneKey = status || 'neutral';

  if (isUser) {
    const userBorder =
      status === 'champion'
        ? 'border-l-[3px] border-l-amber-400'
        : status === 'champions_league'
        ? 'border-l-[3px] border-l-blue-400'
        : status === 'euro_quali'
        ? 'border-l-[3px] border-l-sky-400'
        : status === 'auto_promo'
        ? 'border-l-[3px] border-l-emerald-400'
        : status === 'playoff'
        ? 'border-l-[3px] border-l-sky-400'
        : status === 'relegation'
        ? 'border-l-[3px] border-l-rose-400'
        : 'border-l-[3px] border-l-transparent';

    return {
      rowClass: `bg-[#18191F] text-white font-bold shadow-xs ${userBorder}`,
      rankClass: 'text-white',
      title,
      zoneKey,
    };
  }

  if (status === 'champion') {
    return {
      rowClass: 'border-l-[3px] border-l-amber-500 bg-amber-50/85 hover:bg-amber-100/70 text-[#18191F]',
      rankClass: 'text-amber-800',
      title,
      zoneKey,
    };
  }
  if (status === 'champions_league') {
    return {
      rowClass: 'border-l-[3px] border-l-blue-600 bg-blue-50/65 hover:bg-blue-100/60 text-[#18191F]',
      rankClass: 'text-blue-700',
      title,
      zoneKey,
    };
  }
  if (status === 'euro_quali') {
    return {
      rowClass: 'border-l-[3px] border-l-sky-500 bg-sky-50/55 hover:bg-sky-100/55 text-[#18191F]',
      rankClass: 'text-sky-700',
      title,
      zoneKey,
    };
  }
  if (status === 'auto_promo') {
    return {
      rowClass: 'border-l-[3px] border-l-emerald-500 bg-emerald-50/70 hover:bg-emerald-100/60 text-[#18191F]',
      rankClass: 'text-emerald-700',
      title,
      zoneKey,
    };
  }
  if (status === 'playoff') {
    return {
      rowClass: 'border-l-[3px] border-l-sky-500 bg-sky-50/55 hover:bg-sky-100/55 text-[#18191F]',
      rankClass: 'text-sky-700',
      title,
      zoneKey,
    };
  }
  if (status === 'relegation') {
    return {
      rowClass: 'border-l-[3px] border-l-rose-500 bg-rose-50/65 hover:bg-rose-100/60 text-[#18191F]',
      rankClass: 'text-rose-700',
      title,
      zoneKey,
    };
  }

  return {
    rowClass: 'border-l-[3px] border-l-transparent text-[#18191F] hover:bg-[#F6F5F1]',
    rankClass: 'text-[#6B7280]',
    title,
    zoneKey,
  };
};

export const resolveStandingsRowPresentation = (params: {
  status: StandingsZoneStatus;
  cannotPromote: boolean;
  isUser?: boolean;
  isRival?: boolean;
  rowIndex: number;
  legendLabels: {
    champTooltip: string;
    primaryTooltip: string;
    secondaryTooltip: string;
    relegation: string;
  };
}): StandingsRowPresentation => {
  const { status, cannotPromote, isUser, isRival, rowIndex, legendLabels } = params;
  let consequenceBorder = 'border-l-4 border-l-transparent';
  let consequenceTitle = '';
  let hasZoneTint = false;

  if (!cannotPromote) {
    if (status === 'champion') {
      consequenceBorder = 'border-l-4 border-l-amber-500 bg-amber-50/85';
      consequenceTitle = legendLabels.champTooltip;
      hasZoneTint = true;
    } else if (status === 'champions_league') {
      consequenceBorder = 'border-l-4 border-l-blue-600 bg-blue-50/65';
      consequenceTitle = legendLabels.primaryTooltip;
      hasZoneTint = true;
    } else if (status === 'auto_promo') {
      consequenceBorder = 'border-l-4 border-l-emerald-500 bg-emerald-50/70';
      consequenceTitle = 'Automatic Promotion';
      hasZoneTint = true;
    } else if (status === 'euro_quali') {
      consequenceBorder = 'border-l-4 border-l-sky-500 bg-sky-50/55';
      consequenceTitle = legendLabels.secondaryTooltip;
      hasZoneTint = true;
    } else if (status === 'playoff') {
      consequenceBorder = 'border-l-4 border-l-sky-500 bg-sky-50/55';
      consequenceTitle = 'Promotion Playoff';
      hasZoneTint = true;
    }
  }

  if (status === 'relegation') {
    consequenceBorder = 'border-l-4 border-l-rose-500 bg-rose-50/65';
    consequenceTitle = legendLabels.relegation;
    hasZoneTint = true;
  }

  const rowBg = isUser
    ? 'bg-sky-50 ring-1 ring-inset ring-sky-300 relative z-10'
    : hasZoneTint
    ? ''
    : rowIndex % 2 === 0
    ? ''
    : 'bg-[#FAF9F6]';

  return {
    consequenceBorder,
    consequenceTitle,
    rowBg,
    showRivalBadge: Boolean(isRival && !isUser),
  };
};

/**
 * Places a cross-tier playoff opponent at their exact playoff rank (e.g. 3rd or 16th)
 * inside an archived division table while preserving strict mathematical validity:
 * - W + D + L === totalMatchdays (34)
 * - 3*W + D === pts
 * - GF - GA === GD
 * - Strict descending sort order relative to BOTH neighbors (above >= opp >= below).
 */
export const placePlayoffOpponentInArchivedTable = <
  T extends {
    id?: number | string;
    name: string;
    pos?: number;
    pts: number;
    w?: number;
    d?: number;
    l?: number;
    gf?: number;
    ga?: number;
    gd: string | number;
    mp?: number;
  }
>(
  table: T[],
  params: {
    opponentId?: number | string | null;
    opponentName?: string | null;
    targetRank: number;
    totalMatchdays?: number;
  }
): T[] => {
  const { opponentId, opponentName, targetRank, totalMatchdays = 34 } = params;
  if (!Array.isArray(table) || table.length === 0) return table;

  const oppTable = table.map((row) => ({ ...row }));
  const normalizedOppName = opponentName?.toLowerCase().trim() || '';
  const oppIdx = oppTable.findIndex(
    (r) =>
      (opponentId != null && r.id != null && String(r.id) === String(opponentId)) ||
      (normalizedOppName && r.name?.toLowerCase().trim() === normalizedOppName)
  );
  const targetIdx = Math.max(0, Math.min(oppTable.length - 1, targetRank - 1));
  if (oppIdx === -1 || oppIdx === targetIdx) {
    return oppTable.map((r, idx) => ({ ...r, pos: idx + 1 }));
  }

  const [oppRow] = oppTable.splice(oppIdx, 1);
  const above = targetIdx > 0 ? oppTable[targetIdx - 1] : null;
  const below = targetIdx < oppTable.length ? oppTable[targetIdx] : null;

  const abovePts = above ? Number(above.pts) : null;
  const belowPts = below ? Number(below.pts) : null;
  let targetPts: number;
  if (abovePts != null && belowPts != null) {
    const hi = Math.max(abovePts, belowPts);
    const lo = Math.min(abovePts, belowPts);
    targetPts = Math.max(lo, Math.min(hi, Math.round((hi + lo) / 2)));
  } else if (abovePts != null) {
    targetPts = Math.max(0, abovePts - 1);
  } else if (belowPts != null) {
    targetPts = Math.min(totalMatchdays * 3, belowPts + 1);
  } else {
    targetPts = targetRank <= 6 ? 62 : 26;
  }

  const { w, d, l } = deriveWdLFromPts(targetPts, totalMatchdays);
  const aboveGd = above ? parseInt(String(above.gd), 10) || 0 : null;
  const belowGd = below ? parseInt(String(below.gd), 10) || 0 : null;

  let desiredGd = belowGd != null ? belowGd + 1 : aboveGd != null ? aboveGd - 1 : targetRank <= 6 ? 16 : -14;
  if (abovePts != null && targetPts === abovePts && aboveGd != null) {
    desiredGd = Math.min(desiredGd, aboveGd);
  }
  if (belowPts != null && targetPts === belowPts && belowGd != null) {
    desiredGd = Math.max(desiredGd, belowGd);
  }
  // If tied on points with above and below has strictly lower GD, stay strictly below above's GD when room exists
  if (
    abovePts != null &&
    targetPts === abovePts &&
    aboveGd != null &&
    (belowPts == null || targetPts > belowPts || (belowGd != null && aboveGd - 1 >= belowGd))
  ) {
    desiredGd = Math.min(desiredGd, aboveGd - 1);
  }

  let oppGf = Math.max(20, Math.round(w * 1.85 + d * 1.0));
  let oppGa = oppGf - desiredGd;
  if (oppGa < 15) {
    oppGa = 15;
    oppGf = oppGa + desiredGd;
  }
  if (oppGf < 15) {
    oppGf = 15;
    oppGa = oppGf - desiredGd;
  }

  // Respect GF tie-breaker when tied on BOTH pts and GD with an adjacent row
  if (
    above &&
    abovePts === targetPts &&
    aboveGd === desiredGd &&
    typeof above.gf === 'number' &&
    oppGf > above.gf
  ) {
    const delta = oppGf - above.gf;
    if (oppGa - delta >= 0) {
      oppGf -= delta;
      oppGa -= delta;
    }
  }
  if (
    below &&
    belowPts === targetPts &&
    belowGd === desiredGd &&
    typeof below.gf === 'number' &&
    oppGf < below.gf
  ) {
    const delta = below.gf - oppGf;
    oppGf += delta;
    oppGa += delta;
  }

  oppRow.pts = targetPts;
  oppRow.mp = totalMatchdays;
  oppRow.w = w;
  oppRow.d = d;
  oppRow.l = l;
  oppRow.gf = oppGf;
  oppRow.ga = oppGa;
  const finalGd = oppGf - oppGa;
  oppRow.gd = finalGd > 0 ? `+${finalGd}` : `${finalGd}`;

  oppTable.splice(targetIdx, 0, oppRow);
  oppTable.forEach((r, idx) => {
    r.pos = idx + 1;
  });
  return oppTable;
};
