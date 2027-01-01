import {
  Club,
  GameState,
  MatchdayOutcome,
  MatchPhase,
  PitchDesignId,
  ShotEvent,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumNamingRightsDeal,
  StadiumPolicy,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  SupercupResult,
  TableRow,
} from '../types';
import {
  getLeagueInfo,
  getLeagueScaledVal,
  getCountryMult,
  isReserveClub,
  isCanadianMLSClub,
  calculateClubFinancials,
  MANAGER_SKILLS,
} from '../data/gameConstants';
import { computeRegionalAwayProximity } from './awayTravelProximity';
import {
  buildDeterministicDivisionTable,
  LiveStandingsRow,
  resolveDivisionClubs,
} from './standingsEngine';
import { resolveCuratedTier1StadiumStyle } from './tier1StadiumDesigns';
import {
  resolveAuthenticFallbackStadiumStyle,
  resolveCuratedExtendedStadiumStyle,
} from './clubStadiumDesigns';
import { resolveIconicClubStadium } from './iconicClubStadiums';
import { resolveModTier2RealStadium } from './modTier2RealStadiums';
import { resolveModTier3RealStadium } from './modTier3RealStadiums';
import { resolveBaseModeStadiumName } from './baseModeStadiumNames';
import {
  computeCupTieOdds,
  computeMatchdayReadinessModifier,
  getTacticalStyleOffset,
} from './matchOddsEngine';
import { getAwayCityTurnoutScale } from './catchmentEngine';
import { getNonMatchdayArenaEvents } from './macroRealismEngine';
import { isRealModActiveFlag } from '../utils/safeStoragePolyfill';

export type { LiveStandingsRow };

export interface PitchDesignConfig {
  id: PitchDesignId;
  name: string;
  desc: string;
  turfPrimary: string;
  turfStripe: string;
  apronColor: string;
  lineColor: string;
  standBg: string;
  swatchA: string;
  swatchB: string;
}

export const PITCH_DESIGNS: PitchDesignConfig[] = [
  {
    id: 'emerald_stripe',
    name: 'Mowed Matchday Stripes',
    desc: 'Crisp sunlit emerald cross-mowed natural turf with clean chalk lines & bright slate apron',
    turfPrimary: '#2E9656',
    turfStripe: '#268249',
    apronColor: '#2B3E54',
    lineColor: 'rgba(255,255,255,0.94)',
    standBg: '#27364B',
    swatchA: '#2E9656',
    swatchB: '#2B3E54',
  },
  {
    id: 'club_heritage',
    name: 'Club Heritage Surround',
    desc: 'Full club-colored touchline apron, LED fascia & bright championship turf contrast',
    turfPrimary: '#2A8D50',
    turfStripe: '#227A43',
    apronColor: 'CLUB_PRIMARY',
    lineColor: 'rgba(255,255,255,0.95)',
    standBg: '#2A384E',
    swatchA: 'CLUB_PRIMARY',
    swatchB: 'CLUB_SECONDARY',
  },
  {
    id: 'continental_carpet',
    name: 'Continental Velvet Carpet',
    desc: 'Illuminated European broadcast emerald grass with royal-cobalt perimeter apron',
    turfPrimary: '#268854',
    turfStripe: '#1F7547',
    apronColor: '#1E467A',
    lineColor: 'rgba(255,255,255,0.94)',
    standBg: '#23344D',
    swatchA: '#1E467A',
    swatchB: '#268854',
  },
  {
    id: 'classic_cut',
    name: 'British Checkerboard Turf',
    desc: 'Rich sunlit meadow grass with traditional terracotta track surround & bright trim',
    turfPrimary: '#359B56',
    turfStripe: '#2C8749',
    apronColor: '#A24B3A',
    lineColor: 'rgba(255,255,255,0.92)',
    standBg: '#2D3748',
    swatchA: '#A24B3A',
    swatchB: '#359B56',
  },
];

export const getPitchDesign = (id?: PitchDesignId): PitchDesignConfig => {
  return PITCH_DESIGNS.find((p) => p.id === id) || PITCH_DESIGNS[0];
};

const normalizeHex = (raw?: string, fallback = '#1D4ED8'): string => {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
};

const getHexLuma = (hex: string): number => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 0;
  const b = parseInt(h.slice(4, 6), 16) || 0;
  return (r * 299 + g * 587 + b * 114) / 1000;
};

export interface ClubCampusPalette {
  primary: string;
  secondary: string;
  accent: string;
  textOnPrimary: string;
}

export const getClubCampusColors = (club?: Partial<Club> | null): ClubCampusPalette => {
  const primary = normalizeHex(club?.color, '#1D4ED8');
  const luma = getHexLuma(primary);
  const nameLower = (club?.name || '').toLowerCase();

  let secondary = luma >= 195 ? '#18191F' : '#FFFFFF';
  let accent = luma >= 195 ? '#D97706' : '#F59E0B';

  const country = (club?.country || '').toUpperCase();
  const isEsp = !country || country === 'ESP';
  const isGer = !country || country === 'GER';
  const isIta = !country || country === 'ITA';
  const isSco = !country || country === 'SCO';
  const isPor = !country || country === 'POR';

  if (isEsp && (nameLower === 'barcelona' || nameLower === 'fc barcelona' || nameLower.includes('catalunya'))) {
    secondary = '#A50044';
    accent = '#FBBF24';
  } else if (isEsp && (nameLower.includes('real madrid') || nameLower.includes('madrid white') || nameLower.includes('madrid blancos'))) {
    secondary = '#00529F';
    accent = '#F59E0B';
  } else if (isEsp && (nameLower.includes('athletic bilbao') || nameLower.includes('athletic club') || nameLower.includes('bilbao'))) {
    secondary = '#FFFFFF';
    accent = '#18191F';
  } else if (isGer && (nameLower.includes('borussia dortmund') || nameLower.includes('prussia dortmund') || nameLower === 'dortmund')) {
    secondary = '#18191F';
    accent = '#FDE100';
  } else if (isIta && (nameLower === 'inter' || nameLower.includes('inter milan') || nameLower.includes('internazionale') || nameLower.includes('milano nerazzurro') || nameLower.includes('milan (b)'))) {
    secondary = '#0F172A';
    accent = '#FBBF24';
  } else if (isIta && (nameLower.includes('ac milan') || nameLower.includes('milano rossonero') || nameLower.includes('milan (r)'))) {
    secondary = '#111827';
    accent = '#EF4444';
  } else if (
    (isSco && (nameLower === 'celtic' || nameLower === 'celtic fc' || nameLower.includes('glasgow green'))) ||
    (isPor && (nameLower.includes('sporting cp') || nameLower.includes('sporting clube de portugal') || nameLower.includes('lisboa verde'))) ||
    (isGer && (nameLower.includes('elbe magdeburg') || /^1\.\s*fc\s*magdeburg(\s+ii)?$/i.test(nameLower)))
  ) {
    secondary = '#FFFFFF';
    accent = '#F59E0B';
  }

  return {
    primary,
    secondary,
    accent,
    textOnPrimary: luma >= 165 ? '#18191F' : '#FFFFFF',
  };
};

const KNOWN_RESERVE_GROUNDS: Record<string, string> = {
  'fc bayern münchen ii': 'Grünwalder Stadion',
  'fc bayern munich ii': 'Grünwalder Stadion',
  'borussia dortmund ii': 'Stadion Rote Erde',
  'vfb stuttgart ii': 'Gazi-Stadion auf der Waldau',
  'sc freiburg ii': 'Dreisamstadion',
  'real madrid castilla': 'Estadio Alfredo Di Stéfano',
  'fc barcelona atlètic': 'Estadi Johan Cruyff',
  'barcelona b': 'Estadi Johan Cruyff',
  'manchester city u21': 'Joie Stadium',
  'arsenal u21': 'Meadow Park',
  'chelsea u21': 'Kingsmeadow',
  'ajax ii': 'Sportpark De Toekomst',
  'jong ajax': 'Sportpark De Toekomst',
  'psv ii': 'De Herdgang',
  'jong psv': 'De Herdgang',
  '1. fc magdeburg ii': 'Avnet Arena',
  'fc elbe magdeburg ii': 'Elbe Magdeburg Sportpark',
  'hannover 96 ii': 'Eilenriedestadion',
  'tsv 1860 münchen ii': 'Grünwalder Stadion',
  'tsv 1860 munich ii': 'Grünwalder Stadion',
  'vfb lübeck ii': 'Stadion an der Lohmühle',
  'vfb lubeck ii': 'Stadion an der Lohmühle',
  '1. fsv mainz 05 ii': 'Bruchwegstadion',
  'eintracht frankfurt ii': 'Ahorn Camp Sportpark',
  'hertha bsc ii': 'Stadion auf dem Wurfplatz',
  '1. fc köln ii': 'Franz-Kremer-Stadion',
  '1. fc koln ii': 'Franz-Kremer-Stadion',
  'borussia mönchengladbach ii': 'Grenzlandstadion',
  'borussia monchengladbach ii': 'Grenzlandstadion',
  'fc schalke 04 ii': 'Parkstadion',
  'fortuna düsseldorf ii': 'Paul-Janes-Stadion',
  'fortuna dusseldorf ii': 'Paul-Janes-Stadion',
  'sc paderborn 07 ii': 'Home Deluxe Arena',
  '1. fc nürnberg ii': 'Max-Morlock-Platz',
  '1. fc nurnberg ii': 'Max-Morlock-Platz',
  'fc augsburg ii': 'Rosenaustadion',
  'sc preußen münster ii': 'Sportanlage Sentruper Höhe',
  'sc preussen munster ii': 'Sportanlage Sentruper Höhe',
  'benfica b': 'Benfica Campus',
  'porto b': 'Estádio Luís Filipe Menezes',
};

interface KnownClubStadiumRule {
  match: string;
  stadium: string;
  country?: string;
  exclude?: string[];
  wordBoundary?: boolean;
  maxTier?: number;
}

const KNOWN_CLUB_STADIUMS: KnownClubStadiumRule[] = [
  { match: 'belenenses', stadium: 'Estádio do Restelo', country: 'POR', wordBoundary: true },
  { match: 'benfica', stadium: 'Estádio da Luz', country: 'POR', wordBoundary: true, maxTier: 2, exclude: ['arronches', 'abrantes', 'castelo branco'] },
  { match: 'fc porto', stadium: 'Estádio do Dragão', country: 'POR', maxTier: 2 },
  { match: 'sporting cp', stadium: 'Estádio José Alvalade', country: 'POR', maxTier: 2 },
  { match: 'sporting lisbon', stadium: 'Estádio José Alvalade', country: 'POR', maxTier: 2 },
  { match: 'sc braga', stadium: 'Estádio Municipal de Braga', country: 'POR', maxTier: 2 },
  { match: 'vitória sc', stadium: 'Estádio D. Afonso Henriques', country: 'POR', maxTier: 2 },
  { match: 'vitoria sc', stadium: 'Estádio D. Afonso Henriques', country: 'POR', maxTier: 2 },
  { match: 'boavista', stadium: 'Estádio do Bessa', country: 'POR', wordBoundary: true, maxTier: 3 },
  { match: 'aucas', stadium: 'Estadio Gonzalo Pozo Ripalda', country: 'ECU', wordBoundary: true },
  { match: 'barcelona sc', stadium: 'Estadio Monumental Banco Pichincha', country: 'ECU' },
  { match: 'guayaquil amarilla', stadium: 'Estadio Monumental Banco Pichincha', country: 'ECU' },
  { match: 'ldu quito', stadium: 'Estadio Rodrigo Paz Delgado', country: 'ECU' },
  { match: 'quito blanca', stadium: 'Estadio Rodrigo Paz Delgado', country: 'ECU' },
  { match: 'emelec', stadium: 'Estadio George Capwell', country: 'ECU', wordBoundary: true },
  { match: 'bayern', stadium: 'Allianz Arena', country: 'GER', wordBoundary: true, maxTier: 2, exclude: ['hof', 'alzenau'] },
  { match: 'dortmund', stadium: 'Westfalenstadion', country: 'GER', wordBoundary: true, maxTier: 2, exclude: ['asc 09', 'west 08', 'türkspor', 'turkspor'] },
  { match: 'schalke', stadium: 'Veltins-Arena', country: 'GER', wordBoundary: true, maxTier: 3 },
  { match: 'hertha', stadium: 'Olympiastadion Berlin', country: 'GER', wordBoundary: true, maxTier: 3, exclude: ['06', 'zehlendorf', 'wiesbach'] },
  { match: 'st. pauli', stadium: 'Millerntor-Stadion', country: 'GER', maxTier: 3 },
  { match: 'union berlin', stadium: 'An der Alten Försterei', country: 'GER', maxTier: 3 },
  { match: 'hamburger sv', stadium: 'Volksparkstadion', country: 'GER', maxTier: 3 },
  { match: 'werder bremen', stadium: 'Weserstadion', country: 'GER', maxTier: 3 },
  { match: 'eintracht frankfurt', stadium: 'Waldstadion', country: 'GER', maxTier: 3 },
  { match: '1. fc köln', stadium: 'RheinEnergieStadion', country: 'GER', maxTier: 3 },
  { match: '1. fc koln', stadium: 'RheinEnergieStadion', country: 'GER', maxTier: 3 },
  { match: 'stahl brandenburg', stadium: 'Stadion am Quenz', country: 'GER' },
  { match: 'fc brandenburg', stadium: 'Stadion am Quenz', country: 'GER' },
  // Germany Tier 2 completion
  { match: '1. fc heidenheim', stadium: 'Voith-Arena', country: 'GER', maxTier: 4 },
  { match: 'holstein kiel', stadium: 'Holstein-Stadion', country: 'GER', maxTier: 4 },
  { match: 'greuther fürth', stadium: 'Sportpark Ronhof Thomas Sommer', country: 'GER', maxTier: 4 },
  { match: 'greuther furth', stadium: 'Sportpark Ronhof Thomas Sommer', country: 'GER', maxTier: 4 },
  { match: 'darmstadt 98', stadium: 'Merck-Stadion am Böllenfalltor', country: 'GER', maxTier: 4 },
  { match: 'sv elversberg', stadium: 'Ursapharm-Arena an der Kaiserlinde', country: 'GER', maxTier: 4 },
  { match: 'energie cottbus', stadium: 'LEAG Energie Stadion', country: 'GER', maxTier: 5 },
  // Germany Tier 3 (3. Liga)
  { match: 'preußen münster', stadium: 'Preußenstadion', country: 'GER', maxTier: 5 },
  { match: 'jahn regensburg', stadium: 'Jahnstadion Regensburg', country: 'GER', maxTier: 5 },
  { match: 'wehen wiesbaden', stadium: 'BRITA-Arena', country: 'GER', maxTier: 5 },
  { match: 'fc ingolstadt 04', stadium: 'Audi Sportpark', country: 'GER', maxTier: 5 },
  { match: 'waldhof mannheim', stadium: 'Carl-Benz-Stadion', country: 'GER', maxTier: 5 },
  { match: 'sc verl', stadium: 'Sportclub Arena', country: 'GER', maxTier: 6 },
  { match: 'viktoria köln', stadium: 'Sportpark Höhenberg', country: 'GER', maxTier: 6 },
  { match: 'fortuna köln', stadium: 'Südstadion', country: 'GER', maxTier: 6 },
  { match: 'carl zeiss jena', stadium: 'Ernst-Abbe-Sportfeld', country: 'GER', maxTier: 6 },
  { match: 'fsv frankfurt', stadium: 'PSD Bank Arena', country: 'GER', maxTier: 6 },
  // Germany Tier 4 (Regionalliga)
  { match: 'sv sandhausen', stadium: 'GP Stadion am Hardtwald', country: 'GER', maxTier: 6 },
  { match: 'erzgebirge aue', stadium: 'Erzgebirgsstadion', country: 'GER', maxTier: 6 },
  { match: 'wuppertaler sv', stadium: 'Stadion am Zoo', country: 'GER', maxTier: 7 },
  { match: 'lokomotive leipzig', stadium: 'Bruno-Plache-Stadion', country: 'GER', maxTier: 7 },
  { match: 'rot-weiß oberhausen', stadium: 'Stadion Niederrhein', country: 'GER', maxTier: 7 },
  { match: 'fc 08 homburg', stadium: 'Waldstadion Homburg', country: 'GER', maxTier: 7 },
  { match: 'spvgg bayreuth', stadium: 'Hans-Walter-Wild-Stadion', country: 'GER', maxTier: 7 },
  { match: 'greifswalder fc', stadium: 'Volksstadion Greifswald', country: 'GER', maxTier: 7 },
  { match: 'vsg altglienicke', stadium: 'Friedrich-Ludwig-Jahn-Sportpark', country: 'GER', maxTier: 7 },
  { match: 'hallescher fc', stadium: 'Leuna-Chemie-Stadion', country: 'GER', maxTier: 7 },
  { match: 'vfb lübeck', stadium: 'Stadion an der Lohmühle', country: 'GER', maxTier: 7 },
  { match: 'würzburger kickers', stadium: 'AKON Arena', country: 'GER', maxTier: 7 },
  // Germany Tier 5 (Oberliga / Regionalliga)
  { match: '1. fc bocholt', stadium: 'Stadion am Hünting', country: 'GER' },
  { match: 'steinbach haiger', stadium: 'SIBRE-Sportzentrum Haarwasen Haiger', country: 'GER' },
  { match: 'fsv zwickau', stadium: 'GGZ-Arena', country: 'GER' },
  { match: 'sv babelsberg 03', stadium: 'Karl-Liebknecht-Stadion', country: 'GER' },
  { match: 'sv meppen', stadium: 'Hänsch-Arena', country: 'GER' },
  { match: 'bfc dynamo', stadium: 'Sportforum Hohenschönhausen', country: 'GER' },
  { match: 'vfr aalen', stadium: 'Centus Arena', country: 'GER' },
  { match: 'wacker burghausen', stadium: 'Wacker-Arena', country: 'GER' },
  { match: 'djk vilzing', stadium: 'Manfred-Zollner-Stadion', country: 'GER' },
  { match: 'sv rödinghausen', stadium: 'Häcker Wiehenstadion', country: 'GER' },
  { match: 'chemie leipzig', stadium: 'Alfred-Kunze-Sportpark', country: 'GER' },
  { match: 'schweinfurt 05', stadium: 'Sachs-Stadion', country: 'GER' },
  // Germany Tier 6
  { match: 'fc gütersloh', stadium: 'Heidewaldstadion', country: 'GER' },
  { match: 'fv illertissen', stadium: 'Vöhlinstadion', country: 'GER' },
  { match: 'sgv freiberg', stadium: 'Wasenstadion', country: 'GER' },
  { match: '1. fc düren', stadium: 'Westkampfbahn', country: 'GER' },
  { match: 'blau-weiß lohne', stadium: 'Heinz-Dettmer-Stadion', country: 'GER' },
  { match: 'weiche flensburg', stadium: 'Manfred-Werner-Stadion', country: 'GER' },
  { match: 'viktoria 1889 berlin', stadium: 'Stadion Lichterfelde', country: 'GER' },
  { match: 'drochtersen/assel', stadium: 'Kehdinger Stadion', country: 'GER' },
  { match: 'teutonia 05 ottensen', stadium: 'Stadion Hoheluft', country: 'GER' },
  { match: 'barockstadt fulda', stadium: 'Stadion der Stadt Fulda im Sportpark Johannisau', country: 'GER' },
  // Germany Tier 7
  { match: 'bremer sv', stadium: 'Stadion am Panzenberg', country: 'GER' },
  { match: 'fc eilenburg', stadium: 'Ilburg-Stadion', country: 'GER' },
  { match: 'ssv jeddeloh', stadium: '53acht-Arena', country: 'GER' },
  { match: 'zfc meuselwitz', stadium: 'bluechip-Arena', country: 'GER' },
  { match: 'luckenwalde', stadium: 'Werner-Seelenbinder-Stadion', country: 'GER' },
  { match: 'eintracht norderstedt', stadium: 'Edmund-Plambeck-Stadion', country: 'GER' },
  { match: 'sc wiedenbrück', stadium: 'Jahnstadion', country: 'GER' },
  { match: 'astoria walldorf', stadium: 'Dietmar-Hopp-Sportpark', country: 'GER' },
  { match: 'tsv aubstadt', stadium: 'NGN-Arena', country: 'GER' },
  { match: 'tsv buchbach', stadium: 'SMR-Arena', country: 'GER' },
  { match: 'eintracht bamberg', stadium: 'Fuchs-Park-Stadion', country: 'GER' },
  { match: 'spvgg ansbach', stadium: 'Xaver-Bertsch-Sportpark', country: 'GER' },
  { match: 'stuttgarter kickers', stadium: 'Gazi-Stadion auf der Waldau', country: 'GER' },
  { match: 'atlas delmenhorst', stadium: 'Städtisches Stadion an der Düsternortstraße', country: 'GER' },
  { match: 'vfv 06 hildesheim', stadium: 'Friedrich-Ebert-Stadion', country: 'GER' },
  { match: 'sc düsseldorf-west', stadium: 'Sportanlage Schorlemerstraße', country: 'GER' },
  { match: 'sonnenhof großaspach', stadium: 'WIRmachenDRUCK Arena', country: 'GER' },
  // Germany Tier 8
  { match: 'brandenburger sc süd', stadium: 'Werner-Seelenbinder-Sportplatz', country: 'GER' },
  { match: 'lok stendal', stadium: 'Stadion am Hölzchen', country: 'GER' },
  { match: 'altona 93', stadium: 'Adolf-Jäger-Kampfbahn', country: 'GER' },
  { match: 'tus koblenz', stadium: 'Stadion Oberwerth', country: 'GER' },
  { match: 'bonner sc', stadium: 'Sportpark Nord', country: 'GER' },
  { match: 'eintracht trier', stadium: 'Moselstadion', country: 'GER' },
  { match: 'vfc plauen', stadium: 'Vogtlandstadion', country: 'GER' },
  { match: 'lichtenberg 47', stadium: 'HOWOGE-Arena Hans Zoschke', country: 'GER' },
  { match: 'tus bersenbrück', stadium: 'Hasestadion', country: 'GER' },
  { match: 'eimsbütteler tv', stadium: 'Stadion Hoheluft', country: 'GER' },
  { match: 'fk pirmasens', stadium: 'Framas Stadion', country: 'GER' },
  { match: 'sv gonsenheim', stadium: 'Sportplatz am Wildpark', country: 'GER' },
  { match: 'bayern alzenau', stadium: 'Städtisches Stadion am Prischoß', country: 'GER' },
  { match: 'göppinger sv', stadium: 'Stadion an der Hohenstaufenstraße', country: 'GER' },
  { match: 'cfr pforzheim', stadium: 'Holzhofstadion', country: 'GER' },
  { match: 'schwaben augsburg', stadium: 'Ernst-Lehner-Stadion', country: 'GER' },
  { match: 'vfb eichstätt', stadium: 'Liqui-Moly-Stadion', country: 'GER' },
  // Germany Tier 9
  { match: 'vfr mannheim', stadium: 'Rhein-Neckar-Stadion', country: 'GER' },
  { match: 'fc nöttingen', stadium: 'Kleiner Arena', country: 'GER' },
  { match: 'wormatia worms', stadium: 'EWR-Arena', country: 'GER' },
  { match: 'borussia neunkirchen', stadium: 'Ellenfeldstadion', country: 'GER' },
  { match: 'germania halberstadt', stadium: 'Friedensstadion', country: 'GER' },
  { match: 'optik rathenow', stadium: 'Stadion Vogelgesang', country: 'GER' },
  { match: 'vfb auerbach', stadium: 'VfB-Stadion', country: 'GER' },
  { match: 'budissa bautzen', stadium: 'Stadion Müllerwiese', country: 'GER' },
  { match: 'bischofswerdaer fv', stadium: 'Wesenitzsportpark', country: 'GER' },
  { match: 'kilia kiel', stadium: 'Kilia-Stadion', country: 'GER' },
  { match: 'tsb flensburg', stadium: 'Eckener-Platz', country: 'GER' },
  { match: 'heeslinger sc', stadium: 'Waldstadion Heeslingen', country: 'GER' },
  { match: 'lupo martini', stadium: 'Lupo-Stadion', country: 'GER' },
  { match: 'arminia hannover', stadium: 'Rudolf-Kalweit-Stadion', country: 'GER' },
  { match: 'niendorfer tsv', stadium: 'Sportplatz Sachsenweg', country: 'GER' },
  { match: 'asc 09 dortmund', stadium: 'Waldstadion Aplerbeck', country: 'GER' },
  { match: 'ksv baunatal', stadium: 'Parkstadion Baunatal', country: 'GER' },
  { match: 'fc pipinsried', stadium: 'Küchenstadel Arena', country: 'GER' },
  // Germany Tier 10
  { match: 'wattenscheid 09', stadium: 'Lohrheidestadion', country: 'GER' },
  { match: 'schwarz-weiß essen', stadium: 'Stadion Uhlenkrug', country: 'GER' },
  { match: 'berliner ak 07', stadium: 'Poststadion', country: 'GER' },
  { match: 'vfl halle 96', stadium: 'HWG-Stadion am Zoo', country: 'GER' },
  { match: 'osc bremerhaven', stadium: 'Nordsee-Stadion', country: 'GER' },
  { match: 'aumund-vegesack', stadium: 'Stadion Vegesack', country: 'GER' },
  { match: 'buchholz 08', stadium: 'Otto-Koch-Kampfbahn', country: 'GER' },
  { match: 'ratingen 04/19', stadium: 'Stadion Ratingen', country: 'GER' },
  { match: 'spvg schonnebeck', stadium: 'Schetters Busch', country: 'GER' },
  { match: 'vfb 03 hilden', stadium: 'Sportplatz Hoffeldstraße', country: 'GER' },
  { match: 'sportfreunde baumberg', stadium: 'MEGA-Stadion', country: 'GER' },
  { match: 'sv schermbeck', stadium: 'Volksbank-Arena', country: 'GER' },
  { match: 'finnentrop/bamenohl', stadium: 'H&R Arena', country: 'GER' },
  { match: 'sportfreunde siegen', stadium: 'Leimbachstadion', country: 'GER' },
  { match: 'tennis borussia berlin', stadium: 'Mommsenstadion', country: 'GER' },
  { match: 'offenburger fv', stadium: 'Karl-Heitz-Stadion', country: 'GER' },
  { match: 'wacker 90 nordhausen', stadium: 'Albert-Kuntz-Sportpark', country: 'GER' },
  // Germany Tier 11
  { match: 'cfc hertha 06', stadium: 'Sportplatz Brahestraße', country: 'GER' },
  { match: 'ssv reutlingen', stadium: 'Stadion an der Kreuzeiche', country: 'GER' },
  { match: 'fv engers', stadium: 'Stadion am Wasserturm', country: 'GER' },
  { match: 'tus mechtersheim', stadium: 'Stadion an der Kirschenallee', country: 'GER' },
  { match: 'fsv jägersburg', stadium: 'Alois-Omlor-Sportpark', country: 'GER' },
  { match: 'sc waldgirmes', stadium: 'Stadion in den Lahnauen', country: 'GER' },
  { match: 'fc eddersheim', stadium: 'Sportplatz an der Staustufe', country: 'GER' },
  { match: 'fsv fernwald', stadium: 'Sportplatz Oppenröder Straße', country: 'GER' },
  { match: 'tsv landsberg', stadium: '3C-Sportpark', country: 'GER' },
  { match: 'tsv 1874 kottern', stadium: 'ABT-Arena', country: 'GER' },
  { match: 'atsv erlangen', stadium: 'Sportanlage am Büchenbacher Damm', country: 'GER' },
  { match: 'sv dessau 05', stadium: 'Paul-Greifzu-Stadion', country: 'GER' },
  { match: 'einheit wernigerode', stadium: 'Sportplatz Mannsbergstraße', country: 'GER' },
  { match: 'vestenbergsgreuth', stadium: 'Sportplatz Vestenbergsgreuth', country: 'GER' },
  { match: 'suhler sv', stadium: 'Stadion der Freundschaft', country: 'GER' },
  { match: 'arminia magdeburg', stadium: 'Sportplatz am Gübser Weg', country: 'GER' },
  { match: 'fc memmingen', stadium: 'Memminger Arena', country: 'GER' },
  { match: 'arsenal', stadium: 'Emirates Stadium', country: 'ENG', wordBoundary: true, maxTier: 2 },
  { match: 'liverpool blue', stadium: 'Goodison Park', country: 'ENG', maxTier: 2 },
  { match: 'liverpool', stadium: 'Anfield', country: 'ENG', wordBoundary: true, maxTier: 2, exclude: ['blue', 'everton'] },
  { match: 'chelsea', stadium: 'Stamford Bridge', country: 'ENG', wordBoundary: true, maxTier: 2 },
  { match: 'manchester united', stadium: 'Old Trafford', country: 'ENG', maxTier: 2, exclude: ['fc united', 'united red'] },
  { match: 'manchester city', stadium: 'Etihad Stadium', country: 'ENG', maxTier: 2 },
  { match: 'tottenham', stadium: 'Tottenham Hotspur Stadium', country: 'ENG', wordBoundary: true, maxTier: 2 },
  { match: 'newcastle', stadium: "St James' Park", country: 'ENG', wordBoundary: true, maxTier: 2, exclude: ['jets', 'hunter'] },
  { match: 'aston villa', stadium: 'Villa Park', country: 'ENG', maxTier: 2 },
  { match: 'everton', stadium: 'Goodison Park', country: 'ENG', wordBoundary: true, maxTier: 2 },
  { match: 'fc barcelona', stadium: 'Camp Nou', country: 'ESP', maxTier: 2 },
  { match: 'real madrid', stadium: 'Santiago Bernabéu', country: 'ESP', maxTier: 2 },
  { match: 'atlético madrid', stadium: 'Metropolitano', country: 'ESP', maxTier: 2 },
  { match: 'atletico madrid', stadium: 'Metropolitano', country: 'ESP', maxTier: 2 },
  { match: 'athletic club', stadium: 'San Mamés', country: 'ESP', maxTier: 2 },
  { match: 'athletic bilbao', stadium: 'San Mamés', country: 'ESP', maxTier: 2 },
  { match: 'sevilla verde', stadium: 'Benito Villamarín', country: 'ESP', maxTier: 2 },
  { match: 'sevilla', stadium: 'Ramón Sánchez-Pizjuán', country: 'ESP', wordBoundary: true, maxTier: 2, exclude: ['verde', 'betis'] },
  { match: 'real betis', stadium: 'Benito Villamarín', country: 'ESP', maxTier: 2 },
  { match: 'valencia', stadium: 'Mestalla', country: 'ESP', wordBoundary: true, maxTier: 2 },
  { match: 'ac milan', stadium: 'San Siro', country: 'ITA', maxTier: 2 },
  { match: 'inter milan', stadium: 'San Siro', country: 'ITA', maxTier: 2 },
  { match: 'internazionale', stadium: 'San Siro', country: 'ITA', maxTier: 2 },
  { match: 'juventus', stadium: 'Allianz Stadium', country: 'ITA', wordBoundary: true, maxTier: 2 },
  { match: 'as roma', stadium: 'Stadio Olimpico', country: 'ITA', maxTier: 2 },
  { match: 'lazio', stadium: 'Stadio Olimpico', country: 'ITA', wordBoundary: true, maxTier: 2 },
  { match: 'napoli', stadium: 'Stadio Diego Armando Maradona', country: 'ITA', wordBoundary: true, maxTier: 2 },
  { match: 'paris saint-germain', stadium: 'Parc des Princes', country: 'FRA', maxTier: 2 },
  { match: 'marseille', stadium: 'Stade Vélodrome', country: 'FRA', wordBoundary: true, maxTier: 2, exclude: ['nord', 'marignane', 'consulat', 'athlético'] },
  { match: 'ajax', stadium: 'Johan Cruijff ArenA', country: 'NED', wordBoundary: true, maxTier: 2, exclude: ['jong'] },
  { match: 'feyenoord', stadium: 'De Kuip', country: 'NED', wordBoundary: true, maxTier: 2 },
  { match: 'psv', stadium: 'Philips Stadion', country: 'NED', wordBoundary: true, maxTier: 2, exclude: ['jong'] },
  { match: 'az alkmaar', stadium: 'AFAS Stadion', country: 'NED', maxTier: 2, exclude: ['jong'] },
  { match: 'fc twente', stadium: 'De Grolsch Veste', country: 'NED', maxTier: 2 },
  { match: 'fc utrecht', stadium: 'Stadion Galgenwaard', country: 'NED', maxTier: 2, exclude: ['jong'] },
  { match: 'nec nijmegen', stadium: 'Stadion de Goffert', country: 'NED', maxTier: 2 },
  { match: 'go ahead eagles', stadium: 'De Adelaarshorst', country: 'NED', maxTier: 2 },
  { match: 'sc heerenveen', stadium: 'Abe Lenstra Stadion', country: 'NED', maxTier: 2 },
  { match: 'sparta rotterdam', stadium: 'Het Kasteel', country: 'NED', maxTier: 2, exclude: ['jong'] },
  { match: 'fc groningen', stadium: 'Euroborg', country: 'NED', maxTier: 2 },
  { match: 'nac breda', stadium: 'Rat Verlegh Stadion', country: 'NED', maxTier: 2 },
  { match: 'willem ii', stadium: 'Koning Willem II Stadion', country: 'NED', maxTier: 2 },
  { match: 'vitesse', stadium: 'GelreDome', country: 'NED', wordBoundary: true, maxTier: 3 },
  { match: 'de graafschap', stadium: 'De Vijverberg', country: 'NED', maxTier: 3 },
  { match: 'club brugge', stadium: 'Jan Breydelstadion', country: 'BEL', maxTier: 2, exclude: ['nxt'] },
  { match: 'cercle brugge', stadium: 'Jan Breydelstadion', country: 'BEL', maxTier: 2 },
  { match: 'anderlecht', stadium: 'Lotto Park', country: 'BEL', wordBoundary: true, maxTier: 2, exclude: ['futures'] },
  { match: 'union saint-gilloise', stadium: 'Stade Joseph Marien', country: 'BEL', maxTier: 2 },
  { match: 'krc genk', stadium: 'Cegeka Arena', country: 'BEL', maxTier: 2, exclude: ['jong'] },
  { match: 'royal antwerp', stadium: 'Bosuilstadion', country: 'BEL', maxTier: 2, exclude: ['young'] },
  { match: 'kaa gent', stadium: 'Planet Group Arena', country: 'BEL', maxTier: 2, exclude: ['jong'] },
  { match: 'standard liège', stadium: 'Stade Maurice Dufrasne', country: 'BEL', maxTier: 2 },
  { match: 'standard liege', stadium: 'Stade Maurice Dufrasne', country: 'BEL', maxTier: 2 },
  { match: 'kv mechelen', stadium: 'Achter de Kazerne', country: 'BEL', maxTier: 2 },
  { match: 'beerschot', stadium: 'Olympisch Stadion Het Kiel', country: 'BEL', wordBoundary: true, maxTier: 2 },
  { match: 'celtic', stadium: 'Celtic Park', country: 'SCO', wordBoundary: true, maxTier: 2 },
  { match: 'rangers', stadium: 'Ibrox Stadium', country: 'SCO', wordBoundary: true, maxTier: 2, exclude: ['cove', 'queens park', 'berwick'] },
  { match: 'boca juniors', stadium: 'La Bombonera', country: 'ARG', maxTier: 2 },
  { match: 'la boca', stadium: 'La Bombonera', country: 'ARG', maxTier: 2 },
  { match: 'river plate', stadium: 'El Monumental', country: 'ARG', maxTier: 2 },
  { match: 'flamengo', stadium: 'Maracanã', country: 'BRA', wordBoundary: true, maxTier: 2 },
  { match: 'fluminense', stadium: 'Maracanã', country: 'BRA', wordBoundary: true, maxTier: 2 },
  { match: 'roma biancoceleste', stadium: 'Stadio Olimpico', country: 'ITA', maxTier: 2 },
  { match: 'roma giallorosso', stadium: 'Stadio Olimpico', country: 'ITA', maxTier: 2 },
  // Ecuador T1 completion
  { match: 'independiente del valle', stadium: 'Estadio Banco Guayaquil', country: 'ECU', maxTier: 2 },
  { match: 'el nacional', stadium: 'Estadio Olímpico Atahualpa', country: 'ECU', maxTier: 2 },
  { match: 'universidad católica', stadium: 'Estadio Olímpico Atahualpa', country: 'ECU', maxTier: 2 },
  { match: 'universidad catolica', stadium: 'Estadio Olímpico Atahualpa', country: 'ECU', maxTier: 2 },
  { match: 'deportivo cuenca', stadium: 'Estadio Alejandro Serrano Aguilar', country: 'ECU', maxTier: 2 },
  { match: 'macará', stadium: 'Estadio Bellavista', country: 'ECU', maxTier: 2 },
  { match: 'técnico universitario', stadium: 'Estadio Bellavista', country: 'ECU', maxTier: 2 },
  { match: 'delfín', stadium: 'Estadio Jocay', country: 'ECU', maxTier: 2 },
  // Chile (CHI)
  { match: 'colo-colo', stadium: 'Estadio Monumental David Arellano', country: 'CHI', maxTier: 2 },
  { match: 'universidad de chile', stadium: 'Estadio Nacional Julio Martínez Prádanos', country: 'CHI', maxTier: 2 },
  { match: 'universidad católica', stadium: 'Estadio San Carlos de Apoquindo', country: 'CHI', maxTier: 2 },
  { match: 'unión española', stadium: 'Estadio Santa Laura', country: 'CHI', maxTier: 2 },
  { match: 'cobreloa', stadium: 'Estadio Zorros del Desierto', country: 'CHI', maxTier: 2 },
  { match: 'palestino', stadium: 'Estadio Municipal de La Cisterna', country: 'CHI', maxTier: 2 },
  { match: 'huachipato', stadium: 'Estadio CAP Acero', country: 'CHI', maxTier: 2 },
  { match: 'audax italiano', stadium: 'Estadio Bicentenario de La Florida', country: 'CHI', maxTier: 2 },
  { match: 'everton de viña del mar', stadium: 'Estadio Sausalito', country: 'CHI', maxTier: 2 },
  { match: 'coquimbo unido', stadium: 'Estadio Francisco Sánchez Rumoroso', country: 'CHI', maxTier: 2 },
  { match: "o'higgins", stadium: 'Estadio El Teniente', country: 'CHI', maxTier: 2 },
  { match: 'cobresal', stadium: 'Estadio El Cobre', country: 'CHI', maxTier: 2 },
  { match: 'deportes iquique', stadium: 'Estadio Tierra de Campeones', country: 'CHI', maxTier: 2 },
  { match: 'santiago wanderers', stadium: 'Estadio Elías Figueroa Brander', country: 'CHI', maxTier: 2 },
  { match: 'deportes antofagasta', stadium: 'Estadio Calvo y Bascuñán', country: 'CHI', maxTier: 2 },
  { match: 'ñublense', stadium: 'Estadio Nelson Oyarzún', country: 'CHI', maxTier: 2 },
  // Bolivia (BOL)
  { match: 'club bolívar', stadium: 'Estadio Hernando Siles', country: 'BOL', maxTier: 2 },
  { match: 'the strongest', stadium: 'Estadio Hernando Siles', country: 'BOL', maxTier: 2 },
  { match: 'always ready', stadium: 'Estadio Municipal de El Alto', country: 'BOL', maxTier: 2 },
  { match: 'jorge wilstermann', stadium: 'Estadio Félix Capriles', country: 'BOL', maxTier: 2 },
  { match: 'club aurora', stadium: 'Estadio Félix Capriles', country: 'BOL', maxTier: 2 },
  { match: 'oriente petrolero', stadium: 'Estadio Ramón Tahuichi Aguilera', country: 'BOL', maxTier: 2 },
  { match: 'club blooming', stadium: 'Estadio Ramón Tahuichi Aguilera', country: 'BOL', maxTier: 2 },
  { match: 'royal pari', stadium: 'Estadio Ramón Tahuichi Aguilera', country: 'BOL', maxTier: 2 },
  { match: 'guabirá', stadium: 'Estadio Gilberto Parada', country: 'BOL', maxTier: 2 },
  { match: 'nacional potosí', stadium: 'Estadio Víctor Agustín Ugarte', country: 'BOL', maxTier: 2 },
  { match: 'real potosí', stadium: 'Estadio Víctor Agustín Ugarte', country: 'BOL', maxTier: 2 },
  { match: 'independiente petrolero', stadium: 'Estadio Patria', country: 'BOL', maxTier: 2 },
  { match: 'san josé', stadium: 'Estadio Jesús Bermúdez', country: 'BOL', maxTier: 2 },
  // Peru (PER)
  { match: 'universitario de deportes', stadium: 'Estadio Monumental U', country: 'PER', maxTier: 2 },
  { match: 'alianza lima', stadium: 'Estadio Alejandro Villanueva', country: 'PER', maxTier: 2 },
  { match: 'sporting cristal', stadium: 'Estadio Alberto Gallardo', country: 'PER', maxTier: 2 },
  { match: 'fbc melgar', stadium: 'Estadio Monumental UNSA', country: 'PER', maxTier: 2 },
  { match: 'cienciano', stadium: 'Estadio Inca Garcilaso de la Vega', country: 'PER', maxTier: 2 },
  { match: 'cusco fc', stadium: 'Estadio Inca Garcilaso de la Vega', country: 'PER', maxTier: 2 },
  { match: 'deportivo garcilaso', stadium: 'Estadio Inca Garcilaso de la Vega', country: 'PER', maxTier: 2 },
  { match: 'sport boys', stadium: 'Estadio Miguel Grau', country: 'PER', maxTier: 2 },
  { match: 'universidad césar vallejo', stadium: 'Estadio Mansiche', country: 'PER', maxTier: 2 },
  { match: 'carlos a. mannucci', stadium: 'Estadio Mansiche', country: 'PER', maxTier: 2 },
  { match: 'sport huancayo', stadium: 'Estadio Huancayo', country: 'PER', maxTier: 2 },
  // Paraguay (PAR)
  { match: 'club olimpia', stadium: 'Estadio Tigo Manuel Ferreira', country: 'PAR', maxTier: 2 },
  { match: 'cerro porteño', stadium: 'Estadio General Pablo Rojas', country: 'PAR', maxTier: 2 },
  { match: 'club libertad', stadium: 'Estadio Tigo La Huerta', country: 'PAR', maxTier: 2 },
  { match: 'club guaraní', stadium: 'Estadio Rogelio Livieres', country: 'PAR', maxTier: 2 },
  { match: 'club nacional asunción', stadium: 'Estadio Arsenio Erico', country: 'PAR', maxTier: 2 },
  { match: 'sportivo luqueño', stadium: 'Estadio Feliciano Cáceres', country: 'PAR', maxTier: 2 },
  { match: 'sol de américa', stadium: 'Estadio Luis Alfonso Giagni', country: 'PAR', maxTier: 2 },
  { match: 'sportivo 2 de mayo', stadium: 'Estadio Río Parapití', country: 'PAR', maxTier: 2 },
  // Croatia (CRO)
  { match: 'dinamo zagreb', stadium: 'Stadion Maksimir', country: 'CRO', maxTier: 2 },
  { match: 'hajduk split', stadium: 'Stadion Poljud', country: 'CRO', maxTier: 2 },
  { match: 'hnk rijeka', stadium: 'Stadion Rujevica', country: 'CRO', maxTier: 2 },
  { match: 'nk osijek', stadium: 'Opus Arena', country: 'CRO', maxTier: 2 },
  { match: 'lokomotiva zagreb', stadium: 'Stadion Kranjčevićeva', country: 'CRO', maxTier: 2 },
  { match: 'nk varaždin', stadium: 'Stadion Varteks', country: 'CRO', maxTier: 2 },
  { match: 'istra 1961', stadium: 'Stadion Aldo Drosina', country: 'CRO', maxTier: 2 },
  { match: 'hnk gorica', stadium: 'Stadion Radnik', country: 'CRO', maxTier: 2 },
  { match: 'slaven belupo', stadium: 'Stadion Ivan Kušek-Apaš', country: 'CRO', maxTier: 2 },
  { match: 'hnk šibenik', stadium: 'Stadion Šubićevac', country: 'CRO', maxTier: 2 },
  // Denmark (DEN)
  { match: 'fc copenhagen', stadium: 'Parken Stadium', country: 'DEN', maxTier: 2 },
  { match: 'fc midtjylland', stadium: 'MCH Arena', country: 'DEN', maxTier: 2 },
  { match: 'brøndby', stadium: 'Brøndby Stadion', country: 'DEN', maxTier: 2 },
  { match: 'fc nordsjælland', stadium: 'Right to Dream Park', country: 'DEN', maxTier: 2 },
  { match: 'agf aarhus', stadium: 'Ceres Park', country: 'DEN', maxTier: 2 },
  { match: 'silkeborg', stadium: 'JYSK Park', country: 'DEN', maxTier: 2 },
  { match: 'randers fc', stadium: 'Cepheus Park Randers', country: 'DEN', maxTier: 2 },
  { match: 'viborg ff', stadium: 'Energi Viborg Arena', country: 'DEN', maxTier: 2 },
  { match: 'aab aalborg', stadium: 'Aalborg Portland Park', country: 'DEN', maxTier: 2 },
  { match: 'odense boldklub', stadium: 'Nature Energy Park', country: 'DEN', maxTier: 2 },
  { match: 'esbjerg', stadium: 'Blue Water Arena', country: 'DEN', maxTier: 2 },
  { match: 'lyngby', stadium: 'Lyngby Stadion', country: 'DEN', maxTier: 2 },
  // Greece (GRE)
  { match: 'olympiacos', stadium: 'Karaiskakis Stadium', country: 'GRE', maxTier: 2, exclude: ['volou', 'volos'] },
  { match: 'panathinaikos', stadium: 'Apostolos Nikolaidis Stadium', country: 'GRE', maxTier: 2 },
  { match: 'aek athens', stadium: 'Agia Sophia Stadium', country: 'GRE', maxTier: 2 },
  { match: 'paok', stadium: 'Toumba Stadium', country: 'GRE', maxTier: 2, wordBoundary: true },
  { match: 'aris thessaloniki', stadium: 'Kleanthis Vikelidis Stadium', country: 'GRE', maxTier: 2 },
  { match: 'ofi crete', stadium: 'Theodoros Vardinogiannis Stadium', country: 'GRE', maxTier: 2 },
  { match: 'asteras tripolis', stadium: 'Theodoros Kolokotronis Stadium', country: 'GRE', maxTier: 2 },
  { match: 'atromitos', stadium: 'Peristeri Stadium', country: 'GRE', maxTier: 2 },
  { match: 'iraklis thessaloniki', stadium: 'Kaftanzoglio Stadium', country: 'GRE', maxTier: 2 },
  { match: 'ael larissa', stadium: 'AEL FC Arena', country: 'GRE', maxTier: 2 },
  { match: 'volos fc', stadium: 'Panthessaliko Stadium', country: 'GRE', maxTier: 2, exclude: ['niki'] },
  // Indonesia (IDN)
  { match: 'persib bandung', stadium: 'Gelora Bandung Lautan Api', country: 'IDN', maxTier: 2 },
  { match: 'persija jakarta', stadium: 'Gelora Bung Karno Stadium', country: 'IDN', maxTier: 2 },
  { match: 'bali united', stadium: 'Kapten I Wayan Dipta Stadium', country: 'IDN', maxTier: 2 },
  { match: 'persebaya surabaya', stadium: 'Gelora Bung Tomo Stadium', country: 'IDN', maxTier: 2 },
  { match: 'arema fc', stadium: 'Kanjuruhan Stadium', country: 'IDN', maxTier: 2 },
  { match: 'psm makassar', stadium: 'Gelora B. J. Habibie Stadium', country: 'IDN', maxTier: 2 },
  { match: 'borneo fc', stadium: 'Segiri Stadium', country: 'IDN', maxTier: 2 },
  { match: 'persis solo', stadium: 'Manahan Stadium', country: 'IDN', maxTier: 2 },
  { match: 'pss sleman', stadium: 'Maguwoharjo Stadium', country: 'IDN', maxTier: 2 },
  { match: 'psis semarang', stadium: 'Jatidiri Stadium', country: 'IDN', maxTier: 2 },
  // India (IND)
  { match: 'mohun bagan', stadium: 'Vivekananda Yuba Bharati Krirangan', country: 'IND', maxTier: 2 },
  { match: 'east bengal', stadium: 'Vivekananda Yuba Bharati Krirangan', country: 'IND', maxTier: 2 },
  { match: 'mohammedan sc', stadium: 'Kishore Bharati Krirangan', country: 'IND', maxTier: 2 },
  { match: 'mumbai city', stadium: 'Mumbai Football Arena', country: 'IND', maxTier: 2 },
  { match: 'kerala blasters', stadium: 'Jawaharlal Nehru Stadium Kochi', country: 'IND', maxTier: 2 },
  { match: 'bengaluru fc', stadium: 'Sree Kanteerava Stadium', country: 'IND', maxTier: 2 },
  { match: 'fc goa', stadium: 'Fatorda Stadium', country: 'IND', maxTier: 2 },
  { match: 'churchill brothers', stadium: 'Fatorda Stadium', country: 'IND', maxTier: 2 },
  { match: 'chennaiyin', stadium: 'Jawaharlal Nehru Stadium Chennai', country: 'IND', maxTier: 2 },
  { match: 'jamshedpur', stadium: 'JRD Tata Sports Complex', country: 'IND', maxTier: 2 },
  { match: 'odisha fc', stadium: 'Kalinga Stadium', country: 'IND', maxTier: 2 },
  { match: 'northeast united', stadium: 'Indira Gandhi Athletic Stadium', country: 'IND', maxTier: 2 },
  // Slovakia (SVK)
  { match: 'slovan bratislava', stadium: 'Tehelné pole', country: 'SVK', maxTier: 2 },
  { match: 'spartak trnava', stadium: 'Štadión Antona Malatinského', country: 'SVK', maxTier: 2 },
  { match: 'dunajská streda', stadium: 'MOL Aréna', country: 'SVK', maxTier: 2 },
  { match: 'mšk žilina', stadium: 'Štadión pod Dubňom', country: 'SVK', maxTier: 2 },
  { match: 'fc košice', stadium: 'Košická futbalová aréna', country: 'SVK', maxTier: 2 },
  { match: 'as trenčín', stadium: 'Štadión na Sihoti', country: 'SVK', maxTier: 2 },
  { match: 'ružomberok', stadium: 'Štadión pod Čebraťom', country: 'SVK', maxTier: 2 },
  { match: 'dukla banská bystrica', stadium: 'Štadión SNP Štiavničky', country: 'SVK', maxTier: 2 },
  { match: 'podbrezová', stadium: 'ZELPO Aréna', country: 'SVK', maxTier: 2 },
  // Norway (NOR)
  { match: 'bodø/glimt', stadium: 'Aspmyra Stadion', country: 'NOR', maxTier: 2 },
  { match: 'molde fk', stadium: 'Aker Stadion', country: 'NOR', maxTier: 2 },
  { match: 'sk brann', stadium: 'Brann Stadion', country: 'NOR', maxTier: 2 },
  { match: 'rosenborg', stadium: 'Lerkendal Stadion', country: 'NOR', maxTier: 2 },
  { match: 'viking fk', stadium: 'SR-Bank Arena', country: 'NOR', maxTier: 2 },
  { match: 'tromsø il', stadium: 'Romssa Arena', country: 'NOR', maxTier: 2 },
  { match: 'lillestrøm', stadium: 'Åråsen Stadion', country: 'NOR', maxTier: 2 },
  { match: 'vålerenga', stadium: 'Intility Arena', country: 'NOR', maxTier: 2 },
  { match: 'sarpsborg 08', stadium: 'Sarpsborg Stadion', country: 'NOR', maxTier: 2 },
  { match: 'strømsgodset', stadium: 'Marienlyst Stadion', country: 'NOR', maxTier: 2 },
  { match: 'fredrikstad', stadium: 'Fredrikstad Stadion', country: 'NOR', maxTier: 2 },
  { match: 'odds bk', stadium: 'Skagerak Arena', country: 'NOR', maxTier: 2 },
  // Sweden (SWE)
  { match: 'malmö ff', stadium: 'Eleda Stadion', country: 'SWE', maxTier: 2 },
  { match: 'aik solna', stadium: 'Strawberry Arena', country: 'SWE', maxTier: 2 },
  { match: 'djurgårdens', stadium: '3Arena', country: 'SWE', maxTier: 2 },
  { match: 'hammarby', stadium: '3Arena', country: 'SWE', maxTier: 2 },
  { match: 'bk häcken', stadium: 'Bravida Arena', country: 'SWE', maxTier: 2 },
  { match: 'if elfsborg', stadium: 'Borås Arena', country: 'SWE', maxTier: 2 },
  { match: 'ifk göteborg', stadium: 'Gamla Ullevi', country: 'SWE', maxTier: 2 },
  { match: 'gais göteborg', stadium: 'Gamla Ullevi', country: 'SWE', maxTier: 2 },
  { match: 'ifk norrköping', stadium: 'PlatinumCars Arena', country: 'SWE', maxTier: 2 },
  { match: 'kalmar ff', stadium: 'Guldfågeln Arena', country: 'SWE', maxTier: 2 },
  { match: 'ik sirius', stadium: 'Studenternas IP', country: 'SWE', maxTier: 2 },
  { match: 'helsingborgs if', stadium: 'Olympia', country: 'SWE', maxTier: 2 },
  { match: 'örebro sk', stadium: 'Behrn Arena', country: 'SWE', maxTier: 2 },
  // South Korea (KOR)
  { match: 'ulsan hd', stadium: 'Ulsan Munsu Football Stadium', country: 'KOR', maxTier: 2 },
  { match: 'jeonbuk hyundai', stadium: 'Jeonju World Cup Stadium', country: 'KOR', maxTier: 2 },
  { match: 'fc seoul', stadium: 'Seoul World Cup Stadium', country: 'KOR', maxTier: 2 },
  { match: 'pohang steelers', stadium: 'Pohang Steel Yard', country: 'KOR', maxTier: 2 },
  { match: 'suwon samsung', stadium: 'Suwon World Cup Stadium', country: 'KOR', maxTier: 2 },
  { match: 'suwon fc', stadium: 'Suwon Sports Complex', country: 'KOR', maxTier: 2 },
  { match: 'daejeon hana', stadium: 'Daejeon World Cup Stadium', country: 'KOR', maxTier: 2 },
  { match: 'incheon united', stadium: 'Incheon Football Stadium', country: 'KOR', maxTier: 2 },
  { match: 'jeju sk', stadium: 'Jeju World Cup Stadium', country: 'KOR', maxTier: 2 },
  { match: 'daegu fc', stadium: 'DGB Daegu Bank Park', country: 'KOR', maxTier: 2 },
  { match: 'busan ipark', stadium: 'Busan Asiad Main Stadium', country: 'KOR', maxTier: 2 },
  { match: 'gwangju fc', stadium: 'Gwangju Football Stadium', country: 'KOR', maxTier: 2 },
  { match: 'fc anyang', stadium: 'Anyang Stadium', country: 'KOR', maxTier: 2 },
  // Wales (WAL)
  { match: 'the new saints', stadium: 'Park Hall', country: 'WAL', maxTier: 2 },
  { match: "connah's quay", stadium: 'Deeside Stadium', country: 'WAL', maxTier: 2 },
  { match: 'bala town', stadium: 'Maes Tegid', country: 'WAL', maxTier: 2 },
  { match: 'penybont', stadium: 'Bryntirion Park', country: 'WAL', maxTier: 2 },
  { match: 'newtown afc', stadium: 'Latham Park', country: 'WAL', maxTier: 2 },
  { match: 'caernarfon town', stadium: 'The Oval', country: 'WAL', maxTier: 2 },
  { match: 'haverfordwest', stadium: 'Bridge Meadow Stadium', country: 'WAL', maxTier: 2 },
  { match: 'barry town', stadium: 'Jenner Park', country: 'WAL', maxTier: 2 },
  { match: 'aberystwyth', stadium: 'Park Avenue', country: 'WAL', maxTier: 2 },
  { match: 'colwyn bay', stadium: 'Llanelian Road', country: 'WAL', maxTier: 2 },
  { match: 'merthyr town', stadium: 'Penydarren Park', country: 'WAL', maxTier: 2 },
  // Canada CPL (CAN)
  { match: 'forge fc', stadium: 'Tim Hortons Field', country: 'CAN', maxTier: 2 },
  { match: 'atlético ottawa', stadium: 'TD Place Stadium', country: 'CAN', maxTier: 2 },
  { match: 'cavalry fc', stadium: 'ATCO Field', country: 'CAN', maxTier: 2 },
  { match: 'hfx wanderers', stadium: 'Wanderers Grounds', country: 'CAN', maxTier: 2 },
  { match: 'pacific fc', stadium: 'Starlight Stadium', country: 'CAN', maxTier: 2 },
  { match: 'valour fc', stadium: 'Princess Auto Stadium', country: 'CAN', maxTier: 2 },
  { match: 'vancouver fc', stadium: 'Willoughby Community Park', country: 'CAN', maxTier: 2 },
  { match: 'york united', stadium: 'York Lions Stadium', country: 'CAN', maxTier: 2 },
  { match: 'fc edmonton', stadium: 'Clarke Stadium', country: 'CAN', maxTier: 2 },
  { match: 'simcoe county rovers', stadium: 'J.C. Massie Field', country: 'CAN', maxTier: 2 },
  { match: 'cs saint-laurent', stadium: 'Complexe sportif Claude-Robillard', country: 'CAN', maxTier: 2 },
  { match: 'vaughan azzuri', stadium: 'North Maple Regional Park', country: 'CAN', maxTier: 2 },
  { match: 'vaughan azzurri', stadium: 'North Maple Regional Park', country: 'CAN', maxTier: 2 },
  { match: 'as laval', stadium: 'Parc de Lausanne', country: 'CAN', maxTier: 2 },
  { match: 'tss rovers', stadium: 'Swangard Stadium', country: 'CAN', maxTier: 2 },
  { match: 'victoria highlanders', stadium: 'Centennial Stadium', country: 'CAN', maxTier: 2 },
  { match: 'guelph united', stadium: 'Centennial Bowl', country: 'CAN', maxTier: 2 },
  { match: 'fc london', stadium: 'Tricar Field', country: 'CAN', maxTier: 2 },
  { match: 'rivers fc', stadium: 'Hillside Stadium', country: 'CAN', maxTier: 2 },
  // Global T1 completion — ARG, BRA, MEX, COL, CHI, BOL, PAR, PER, ECU
  { match: 'defensa y justicia', stadium: 'Estadio Norberto Tomaghello', country: 'ARG', maxTier: 2 },
  { match: 'gimnasia y esgrima la plata', stadium: 'Estadio Juan Carmelo Zerillo', country: 'ARG', maxTier: 2 },
  { match: 'club atlético tucumán', stadium: 'Estadio Monumental José Fierro', country: 'ARG', maxTier: 2 },
  { match: 'ca banfield', stadium: 'Estadio Florencio Sola', country: 'ARG', maxTier: 2 },
  { match: 'red bull bragantino', stadium: 'Estádio Nabi Abi Chedid', country: 'BRA', maxTier: 2 },
  { match: 'club necaxa', stadium: 'Estadio Victoria', country: 'MEX', maxTier: 2 },
  { match: 'querétaro fc', stadium: 'Estadio Corregidora', country: 'MEX', maxTier: 2 },
  { match: 'atlético de san luis', stadium: 'Estadio Alfonso Lastras', country: 'MEX', maxTier: 2 },
  { match: 'mazatlán fc', stadium: 'Estadio El Encanto', country: 'MEX', maxTier: 2 },
  { match: 'fc juárez', stadium: 'Estadio Olímpico Benito Juárez', country: 'MEX', maxTier: 2 },
  { match: 'la equidad', stadium: 'Estadio Metropolitano de Techo', country: 'COL', maxTier: 2 },
  { match: 'deportes tolima', stadium: 'Estadio Manuel Murillo Toro', country: 'COL', maxTier: 2 },
  { match: 'once caldas', stadium: 'Estadio Palogrande', country: 'COL', maxTier: 2 },
  { match: 'atlético bucaramanga', stadium: 'Estadio Américo Montanini', country: 'COL', maxTier: 2 },
  { match: 'deportivo pereira', stadium: 'Estadio Hernán Ramírez Villegas', country: 'COL', maxTier: 2 },
  { match: 'águilas doradas', stadium: 'Estadio Alberto Grisales', country: 'COL', maxTier: 2 },
  { match: 'deportivo pasto', stadium: 'Estadio Departamental Libertad', country: 'COL', maxTier: 2 },
  { match: 'envigado fc', stadium: 'Estadio Polideportivo Sur', country: 'COL', maxTier: 2 },
  { match: 'alianza fc', stadium: 'Estadio Armando Maestre Pavajeau', country: 'COL', maxTier: 2 },
  { match: 'boyacá chicó', stadium: 'Estadio La Independencia', country: 'COL', maxTier: 2 },
  { match: 'patriotas boyacá', stadium: 'Estadio La Independencia', country: 'COL', maxTier: 2 },
  { match: 'unión la calera', stadium: 'Estadio Nicolás Chahuán Nazar', country: 'CHI', maxTier: 2 },
  { match: 'curicó unido', stadium: 'Estadio La Granja', country: 'CHI', maxTier: 2 },
  { match: 'real tomayapo', stadium: 'Estadio IV Centenario', country: 'BOL', maxTier: 2 },
  { match: 'universitario de vinto', stadium: 'Estadio Félix Capriles', country: 'BOL', maxTier: 2 },
  { match: 'san antonio bulo bulo', stadium: 'Estadio Dr. Carlos Villegas', country: 'BOL', maxTier: 2 },
  { match: 'real santa cruz', stadium: 'Estadio Juan Carlos Durán', country: 'BOL', maxTier: 2 },
  { match: 'orense sc', stadium: 'Estadio 9 de Mayo', country: 'ECU', maxTier: 2 },
  { match: 'manta fc', stadium: 'Estadio Jocay', country: 'ECU', maxTier: 2 },
  { match: 'libertad fc', stadium: 'Estadio Reina del Cisne', country: 'ECU', maxTier: 2 },
  { match: 'mushuc runa', stadium: 'Estadio Cooperativa Mushuc Runa', country: 'ECU', maxTier: 2 },
  { match: 'guayaquil city', stadium: 'Estadio Christian Benítez Betancourt', country: 'ECU', maxTier: 2 },
  { match: 'gualaceo sc', stadium: 'Estadio Gerardo León Pozo', country: 'ECU', maxTier: 2 },
  { match: 'tacuary fbc', stadium: 'Estadio Toribio Vargas', country: 'PAR', maxTier: 2 },
  { match: 'sportivo ameliano', stadium: 'Estadio José Tomás Silva', country: 'PAR', maxTier: 2 },
  { match: 'general caballero jlm', stadium: 'Estadio Ka\'arendy', country: 'PAR', maxTier: 2 },
  { match: 'sportivo trinidense', stadium: 'Estadio Martín Torres', country: 'PAR', maxTier: 2 },
  { match: 'guaireña fc', stadium: 'Estadio Parque del Guairá', country: 'PAR', maxTier: 2 },
  { match: 'resistencia sc', stadium: 'Estadio Tomás Beggan Correa', country: 'PAR', maxTier: 2 },
  { match: 'club river plate asunción', stadium: 'Estadio Jardines del Kelito', country: 'PAR', maxTier: 2 },
  { match: '12 de octubre', stadium: 'Estadio Luis Alberto Salinas', country: 'PAR', maxTier: 2 },
  { match: 'club rubio ñu', stadium: 'Estadio La Arboleda', country: 'PAR', maxTier: 2 },
  { match: 'deportivo capiatá', stadium: 'Estadio Erico Galeano', country: 'PAR', maxTier: 2 },
  { match: 'deportivo municipal', stadium: 'Estadio Iván Elías Moreno', country: 'PER', maxTier: 2 },
  { match: 'adt tarma', stadium: 'Estadio Unión Tarma', country: 'PER', maxTier: 2 },
  { match: 'utc cajamarca', stadium: 'Estadio Héroes de San Ramón', country: 'PER', maxTier: 2 },
  { match: 'atlético grau', stadium: 'Estadio Campeones del 36', country: 'PER', maxTier: 2 },
  { match: 'los chankas', stadium: 'Estadio Municipal Los Chankas', country: 'PER', maxTier: 2 },
  { match: 'comerciantes unidos', stadium: 'Estadio Juan Maldonado Gamarra', country: 'PER', maxTier: 2 },
  { match: 'alianza atlético sullana', stadium: 'Estadio Campeones del 36', country: 'PER', maxTier: 2 },
  // Global T1 completion — POL, AUT, SUI, SCO, TUR, POR, BEL, NED, FRA
  { match: 'raków częstochowa', stadium: 'Miejski Stadion Piłkarski Raków', country: 'POL', maxTier: 2 },
  { match: 'pogoń szczecin', stadium: 'Stadion Miejski im. Floriana Krygiera', country: 'POL', maxTier: 2 },
  { match: 'jagiellonia białystok', stadium: 'Chorten Arena', country: 'POL', maxTier: 2 },
  { match: 'górnik zabrze', stadium: 'Stadion im. Ernesta Pohla', country: 'POL', maxTier: 2 },
  { match: 'widzew łódź', stadium: 'Stadion Widzewa', country: 'POL', maxTier: 2 },
  { match: 'radomiak radom', stadium: 'Stadion im. Braci Czachorów', country: 'POL', maxTier: 2 },
  { match: 'zagłębie lubin', stadium: 'KGHM Zagłębie Arena', country: 'POL', maxTier: 2 },
  { match: 'piast gliwice', stadium: 'Stadion Miejski im. Piotra Wieczorka', country: 'POL', maxTier: 2 },
  { match: 'ks cracovia', stadium: 'Stadion Cracovii im. Józefa Piłsudskiego', country: 'POL', maxTier: 2 },
  { match: 'stal mielec', stadium: 'Stadion Stali Mielec', country: 'POL', maxTier: 2 },
  { match: 'korona kielce', stadium: 'Exbud Arena', country: 'POL', maxTier: 2 },
  { match: 'warta poznań', stadium: 'Stadion Dyskobolii', country: 'POL', maxTier: 2 },
  { match: 'ruch chorzów', stadium: 'Stadion Śląski', country: 'POL', maxTier: 2 },
  { match: 'łks łódź', stadium: 'Stadion Miejski im. Władysława Króla', country: 'POL', maxTier: 2 },
  { match: 'wolfsberger ac', stadium: 'Lavanttal-Arena', country: 'AUT', maxTier: 2 },
  { match: 'sk austria klagenfurt', stadium: 'Wörthersee Stadion', country: 'AUT', maxTier: 2 },
  { match: 'tsv hartberg', stadium: 'Profertil Arena Hartberg', country: 'AUT', maxTier: 2 },
  { match: 'sc rheindorf altach', stadium: 'Cashpoint Arena', country: 'AUT', maxTier: 2 },
  { match: 'sc austria lustenau', stadium: 'Reichshofstadion', country: 'AUT', maxTier: 2 },
  { match: 'wsg tirol', stadium: 'Tivoli Stadion Tirol', country: 'AUT', maxTier: 2 },
  { match: 'fc blau-weiß linz', stadium: 'Hofmann Personal Stadion', country: 'AUT', maxTier: 2 },
  { match: 'sv ried', stadium: 'Innviertel Arena', country: 'AUT', maxTier: 2 },
  { match: 'skn st. pölten', stadium: 'NV Arena', country: 'AUT', maxTier: 2 },
  { match: 'schwarz-weiß bregenz', stadium: 'ImmoAgentur Stadion', country: 'AUT', maxTier: 2 },
  { match: 'fc admira wacker', stadium: 'Datenpol Arena', country: 'AUT', maxTier: 2 },
  { match: 'sv horn', stadium: 'Sparkasse Horn Arena', country: 'AUT', maxTier: 2 },
  { match: 'dsv leoben', stadium: 'KAIF Arena', country: 'AUT', maxTier: 2 },
  { match: 'fc lugano', stadium: 'Stadio di Cornaredo', country: 'SUI', maxTier: 2 },
  { match: 'fc st. gallen', stadium: 'Kybunpark', country: 'SUI', maxTier: 2 },
  { match: 'fc luzern', stadium: 'Swissporarena', country: 'SUI', maxTier: 2 },
  { match: 'fc winterthur', stadium: 'Stadion Schützenwiese', country: 'SUI', maxTier: 2 },
  { match: 'yverdon-sport', stadium: 'Stade Municipal d\'Yverdon', country: 'SUI', maxTier: 2 },
  { match: 'fc lausanne-sport', stadium: 'Stade de la Tuilière', country: 'SUI', maxTier: 2 },
  { match: 'fc sion', stadium: 'Stade de Tourbillon', country: 'SUI', maxTier: 2 },
  { match: 'fc thun', stadium: 'Stockhorn Arena', country: 'SUI', maxTier: 2 },
  { match: 'fc aarau', stadium: 'Stadion Brügglifeld', country: 'SUI', maxTier: 2 },
  { match: 'fc vaduz', stadium: 'Rheinpark Stadion', country: 'SUI', maxTier: 2 },
  { match: 'fc schaffhausen', stadium: 'Berformance Arena', country: 'SUI', maxTier: 2 },
  { match: 'ac bellinzona', stadium: 'Stadio Comunale Bellinzona', country: 'SUI', maxTier: 2 },
  { match: 'neuchâtel xamax', stadium: 'Stade de la Maladière', country: 'SUI', maxTier: 2 },
  { match: 'kilmarnock fc', stadium: 'Rugby Park', country: 'SCO', maxTier: 2 },
  { match: 'st mirren fc', stadium: 'SMiSA Stadium', country: 'SCO', maxTier: 2 },
  { match: 'motherwell fc', stadium: 'Fir Park', country: 'SCO', maxTier: 2 },
  { match: 'dundee united', stadium: 'Tannadice Park', country: 'SCO', maxTier: 2 },
  { match: 'dundee fc', stadium: 'Dens Park', country: 'SCO', maxTier: 2 },
  { match: 'st johnstone', stadium: 'McDiarmid Park', country: 'SCO', maxTier: 2 },
  { match: 'ross county', stadium: 'Victoria Park', country: 'SCO', maxTier: 2 },
  { match: 'livingston fc', stadium: 'Home of the Set Fare Arena', country: 'SCO', maxTier: 2 },
  { match: 'partick thistle', stadium: 'Firhill Stadium', country: 'SCO', maxTier: 2 },
  { match: 'dunfermline athletic', stadium: 'East End Park', country: 'SCO', maxTier: 2 },
  { match: 'raith rovers', stadium: 'Stark\'s Park', country: 'SCO', maxTier: 2 },
  { match: 'ayr united', stadium: 'Somerset Park', country: 'SCO', maxTier: 2 },
  { match: 'falkirk fc', stadium: 'Falkirk Stadium', country: 'SCO', maxTier: 2 },
  { match: 'istanbul başakşehir', stadium: 'Başakşehir Fatih Terim Stadium', country: 'TUR', maxTier: 2 },
  { match: 'i̇stanbul başakşehir', stadium: 'Başakşehir Fatih Terim Stadium', country: 'TUR', maxTier: 2 },
  { match: 'samsunspor', stadium: 'Samsun 19 Mayıs Stadium', country: 'TUR', maxTier: 2 },
  { match: 'göztepe sk', stadium: 'Gürsel Aksel Stadium', country: 'TUR', maxTier: 2 },
  { match: 'kasımpaşa sk', stadium: 'Recep Tayyip Erdoğan Stadium', country: 'TUR', maxTier: 2 },
  { match: 'adana demirspor', stadium: 'New Adana Stadium', country: 'TUR', maxTier: 2 },
  { match: 'antalyaspor', stadium: 'Corendon Airlines Park', country: 'TUR', maxTier: 2 },
  { match: 'çaykur rizespor', stadium: 'Çaykur Didi Stadium', country: 'TUR', maxTier: 2 },
  { match: 'eyüpspor', stadium: 'Eyüp Stadium', country: 'TUR', maxTier: 2 },
  { match: 'alanyaspor', stadium: 'GAİN Park Stadium', country: 'TUR', maxTier: 2 },
  { match: 'bodrum fk', stadium: 'Bodrum District Stadium', country: 'TUR', maxTier: 2 },
  { match: 'kayserispor', stadium: 'Kadir Has Stadium', country: 'TUR', maxTier: 2 },
  { match: 'gaziantep fk', stadium: 'Kalyon Stadium', country: 'TUR', maxTier: 2 },
  { match: 'sivasspor', stadium: 'New Sivas 4 Eylül Stadium', country: 'TUR', maxTier: 2 },
  { match: 'moreirense f.c.', stadium: 'Parque de Jogos Comendador Joaquim de Almeida Freitas', country: 'POR', maxTier: 2 },
  { match: 'f.c. famalicão', stadium: 'Estádio Municipal de Famalicão', country: 'POR', maxTier: 2 },
  { match: 'c.d. santa clara', stadium: 'Estádio de São Miguel', country: 'POR', maxTier: 2 },
  { match: 'rio ave f.c.', stadium: 'Estádio dos Arcos', country: 'POR', maxTier: 2 },
  { match: 'f.c. arouca', stadium: 'Estádio Municipal de Arouca', country: 'POR', maxTier: 2 },
  { match: 'casa pia a.c.', stadium: 'Estádio Municipal de Rio Maior', country: 'POR', maxTier: 2 },
  { match: 'gil vicente f.c.', stadium: 'Estádio Cidade de Barcelos', country: 'POR', maxTier: 2 },
  { match: 'g.d. estoril praia', stadium: 'Estádio António Coimbra da Mota', country: 'POR', maxTier: 2 },
  { match: 'c.f. estrela da amadora', stadium: 'Estádio José Gomes', country: 'POR', maxTier: 2 },
  { match: 'c.d. nacional', stadium: 'Estádio da Madeira', country: 'POR', maxTier: 2 },
  { match: 'avs futebol sad', stadium: 'Estádio do Clube Desportivo das Aves', country: 'POR', maxTier: 2 },
  { match: 'c.s. marítimo', stadium: 'Estádio do Marítimo', country: 'POR', maxTier: 2 },
  { match: 'sporting charleroi', stadium: 'Stade du Pays de Charleroi', country: 'BEL', maxTier: 2 },
  { match: 'kvc westerlo', stadium: 'Het Kuipje', country: 'BEL', maxTier: 2 },
  { match: 'sint-truidense vv', stadium: 'Stayen', country: 'BEL', maxTier: 2 },
  { match: 'oud-heverlee leuven', stadium: 'Den Dreef', country: 'BEL', maxTier: 2 },
  { match: 'kv kortrijk', stadium: 'Guldensporenstadion', country: 'BEL', maxTier: 2 },
  { match: 'fcv dender eh', stadium: 'Dender Football Complex', country: 'BEL', maxTier: 2 },
  { match: 'sv zulte waregem', stadium: 'Elindus Arena', country: 'BEL', maxTier: 2 },
  { match: 'rwd molenbeek', stadium: 'Edmond Machtens Stadium', country: 'BEL', maxTier: 2 },
  { match: 'fortuna sittard', stadium: 'Fortuna Sittard Stadion', country: 'NED', maxTier: 2 },
  { match: 'pec zwolle', stadium: 'MAC³PARK Stadion', country: 'NED', maxTier: 2 },
  { match: 'heracles almelo', stadium: 'Asito Stadion', country: 'NED', maxTier: 2 },
  { match: 'rkc waalwijk', stadium: 'Mandemakers Stadion', country: 'NED', maxTier: 2 },
  { match: 'almere city fc', stadium: 'Yanmar Stadion', country: 'NED', maxTier: 2 },
  { match: 'stade brestois 29', stadium: 'Stade Francis-Le Blé', country: 'FRA', maxTier: 2 },
  { match: 'angers sco', stadium: 'Stade Raymond Kopa', country: 'FRA', maxTier: 2 },
  { match: 'paris fc', stadium: 'Stade Charléty', country: 'FRA', maxTier: 2 },
  // Global T1 completion — CRO, DEN, GRE, NOR, SWE, SVK, WAL
  { match: 'nk rudeš', stadium: 'ŠC Rudeš', country: 'CRO', maxTier: 2 },
  { match: 'hnk vukovar 1991', stadium: 'Stadion u Borovom Naselju', country: 'CRO', maxTier: 2 },
  { match: 'nk dubrava', stadium: 'ŠRC Grana-Klaka', country: 'CRO', maxTier: 2 },
  { match: 'hnk cibalia vinkovci', stadium: 'Stadion HNK Cibalia', country: 'CRO', maxTier: 2 },
  { match: 'nk bsk bijelo brdo', stadium: 'Stadion BSK', country: 'CRO', maxTier: 2 },
  { match: 'nk croatia zmijavci', stadium: 'ŠRC Marijan Šuto Mrma', country: 'CRO', maxTier: 2 },
  { match: 'nk sesvete', stadium: 'Stadion Sveti Josip Radnik', country: 'CRO', maxTier: 2 },
  { match: 'hnk orijent 1919', stadium: 'Stadion Krimeja', country: 'CRO', maxTier: 2 },
  { match: 'vejle boldklub', stadium: 'Vejle Stadion', country: 'DEN', maxTier: 2 },
  { match: 'sønderjyske fodbold', stadium: 'Sydbank Park', country: 'DEN', maxTier: 2 },
  { match: 'hvidovre if', stadium: 'Pro Ventilation Arena', country: 'DEN', maxTier: 2 },
  { match: 'ac horsens', stadium: 'Nordstern Arena Horsens', country: 'DEN', maxTier: 2 },
  { match: 'fc fredericia', stadium: 'Monjasa Park', country: 'DEN', maxTier: 2 },
  { match: 'kolding if', stadium: 'Autocentralen Park', country: 'DEN', maxTier: 2 },
  { match: 'pas giannina', stadium: 'Zosimades Stadium', country: 'GRE', maxTier: 2 },
  { match: 'pas lamia 1964', stadium: 'Lamia Municipal Stadium', country: 'GRE', maxTier: 2 },
  { match: 'panetolikos fc', stadium: 'Panetolikos Stadium', country: 'GRE', maxTier: 2 },
  { match: 'panserraikos', stadium: 'Serres Municipal Stadium', country: 'GRE', maxTier: 2 },
  { match: 'athens kallithea fc', stadium: 'Grigoris Lambrakis Stadium', country: 'GRE', maxTier: 2 },
  { match: 'levadiakos fc', stadium: 'Levadia Municipal Stadium', country: 'GRE', maxTier: 2 },
  { match: 'ionikos fc', stadium: 'Neapoli Stadium', country: 'GRE', maxTier: 2 },
  { match: 'fk haugesund', stadium: 'Haugesund Sparebank Arena', country: 'NOR', maxTier: 2 },
  { match: 'sandefjord fotball', stadium: 'Jotun Arena', country: 'NOR', maxTier: 2 },
  { match: 'hamkam', stadium: 'Briskeby Arena', country: 'NOR', maxTier: 2 },
  { match: 'kfum oslo', stadium: 'KFUM Arena', country: 'NOR', maxTier: 2 },
  { match: 'kristiansund bk', stadium: 'Nordmøre Stadion', country: 'NOR', maxTier: 2 },
  { match: 'aalesunds fk', stadium: 'Color Line Stadion', country: 'NOR', maxTier: 2 },
  { match: 'mjällby aif', stadium: 'Strandvallen', country: 'SWE', maxTier: 2 },
  { match: 'halmstads bk', stadium: 'Örjans Vall', country: 'SWE', maxTier: 2 },
  { match: 'ifk värnamo', stadium: 'Finnvedsvallen', country: 'SWE', maxTier: 2 },
  { match: 'degerfors if', stadium: 'Stora Valla', country: 'SWE', maxTier: 2 },
  { match: 'västerås sk', stadium: 'Hitachi Energy Arena', country: 'SWE', maxTier: 2 },
  { match: 'mfk zemplín michalovce', stadium: 'Mestský futbalový štadión Michalovce', country: 'SVK', maxTier: 2 },
  { match: 'mfk skalica', stadium: 'Mestský štadión Skalica', country: 'SVK', maxTier: 2 },
  { match: 'kfc komárno', stadium: 'Štadión KFC Komárno', country: 'SVK', maxTier: 2 },
  { match: 'fc vion zlaté moravce', stadium: 'Štadión FC ViOn', country: 'SVK', maxTier: 2 },
  { match: '1. fc tatran prešov', stadium: 'Futbal Tatran Aréna', country: 'SVK', maxTier: 2 },
  { match: 'fc petržalka', stadium: 'Štadión FC Petržalka', country: 'SVK', maxTier: 2 },
  { match: 'fk senica', stadium: 'OMS Arena', country: 'SVK', maxTier: 2 },
  { match: 'inter bratislava', stadium: 'Štadión Pasienky', country: 'SVK', maxTier: 2 },
  { match: 'fc nitra', stadium: 'Štadión pod Zoborom', country: 'SVK', maxTier: 2 },
  { match: 'cardiff metropolitan university', stadium: 'Cyncoed Campus Stadium', country: 'WAL', maxTier: 2 },
  { match: 'pontypridd united', stadium: 'USW Sport Park', country: 'WAL', maxTier: 2 },
  { match: 'briton ferry llansawel', stadium: 'Old Road', country: 'WAL', maxTier: 2 },
  { match: 'flint town united', stadium: 'Cae-y-Castell', country: 'WAL', maxTier: 2 },
  { match: 'carmarthen town', stadium: 'Richmond Park', country: 'WAL', maxTier: 2 },
  { match: 'afan lido', stadium: 'Lido Ground', country: 'WAL', maxTier: 2 },
  { match: 'airbus uk broughton', stadium: 'The Airfield', country: 'WAL', maxTier: 2 },
  // APAC T1 + T2 FULL COMPLETION — AUS, IND, IDN, JPN, KOR
  { match: 'macarthur fc', stadium: 'Campbelltown Sports Stadium', country: 'AUS', maxTier: 2 },
  { match: 'western united fc', stadium: 'Ironbark Fields', country: 'AUS', maxTier: 2 },
  { match: 'south melbourne fc', stadium: 'Lakeside Stadium', country: 'AUS', maxTier: 2 },
  { match: 'sydney olympic fc', stadium: 'Belmore Sports Ground', country: 'AUS', maxTier: 2 },
  { match: 'apia leichhardt fc', stadium: 'Lambert Park', country: 'AUS', maxTier: 2 },
  { match: 'marconi stallions fc', stadium: 'Marconi Stadium', country: 'AUS', maxTier: 2 },
  { match: 'preston lions fc', stadium: 'B.T. Connor Reserve', country: 'AUS', maxTier: 2 },
  { match: 'hyderabad fc', stadium: 'G. M. C. Balayogi Athletic Stadium', country: 'IND', maxTier: 2 },
  { match: 'punjab fc', stadium: 'Jawaharlal Nehru Stadium Delhi', country: 'IND', maxTier: 2 },
  { match: 'gokulam kerala fc', stadium: 'EMS Stadium Kozhikode', country: 'IND', maxTier: 2 },
  { match: 'aizawl fc', stadium: 'Rajiv Gandhi Stadium Aizawl', country: 'IND', maxTier: 2 },
  { match: 'real kashmir fc', stadium: 'TRC Turf Ground', country: 'IND', maxTier: 2 },
  { match: 'shillong lajong fc', stadium: 'Jawaharlal Nehru Stadium Shillong', country: 'IND', maxTier: 2 },
  { match: 'madura united fc', stadium: 'Gelora Ratu Pamelingan Stadium', country: 'IDN', maxTier: 2 },
  { match: 'persik kediri', stadium: 'Brawijaya Stadium', country: 'IDN', maxTier: 2 },
  { match: 'dewa united fc', stadium: 'Indomilk Arena', country: 'IDN', maxTier: 2 },
  { match: 'persita tangerang', stadium: 'Indomilk Arena', country: 'IDN', maxTier: 2 },
  { match: 'barito putera', stadium: 'Demang Lehman Stadium', country: 'IDN', maxTier: 2 },
  { match: 'semen padang fc', stadium: 'Haji Agus Salim Stadium', country: 'IDN', maxTier: 2 },
  { match: 'malut united fc', stadium: 'Gelora Kie Raha Stadium', country: 'IDN', maxTier: 2 },
  { match: 'psbs biak', stadium: 'Cendrawasih Stadium', country: 'IDN', maxTier: 2 },
  { match: 'fc machida zelvia', stadium: 'Machida GION Stadium', country: 'JPN', maxTier: 2 },
  { match: 'kyoto sanga fc', stadium: 'Sanga Stadium by Kyocera', country: 'JPN', maxTier: 2 },
  { match: 'kashiwa reysol', stadium: 'Sankyo Frontier Kashiwa Stadium', country: 'JPN', maxTier: 2 },
  { match: 'avispa fukuoka', stadium: 'Best Denki Stadium', country: 'JPN', maxTier: 2 },
  { match: 'shonan bellmare', stadium: 'Lemon Gas Stadium Hiratsuka', country: 'JPN', maxTier: 2 },
  { match: 'sagan tosu', stadium: 'Ekimae Real Estate Stadium', country: 'JPN', maxTier: 2 },
  { match: 'júbilo iwata', stadium: 'Yamaha Stadium', country: 'JPN', maxTier: 2 },
  { match: 'shimizu s-pulse', stadium: 'IAI Stadium Nihondaira', country: 'JPN', maxTier: 2 },
  { match: 'yokohama fc', stadium: 'NHK Spring Mitsuzawa Football Stadium', country: 'JPN', maxTier: 2 },
  { match: 'v-varen nagasaki', stadium: 'PEACE STADIUM Connected by SoftBank', country: 'JPN', maxTier: 2 },
  { match: 'fagiano okayama', stadium: 'City Light Stadium', country: 'JPN', maxTier: 2 },
  { match: 'jef united chiba', stadium: 'Fukuda Denshi Arena', country: 'JPN', maxTier: 2 },
  { match: 'montedio yamagata', stadium: 'ND Soft Stadium Yamagata', country: 'JPN', maxTier: 2 },
  { match: 'ventforet kofu', stadium: 'JIT Recycle Ink Stadium', country: 'JPN', maxTier: 2 },
  { match: 'blaublitz akita', stadium: 'Soyu Stadium', country: 'JPN', maxTier: 2 },
  { match: 'renofa yamaguchi fc', stadium: 'Ishin Me-Life Stadium', country: 'JPN', maxTier: 2 },
  { match: 'tokushima vortis', stadium: 'Pocarisweat Stadium', country: 'JPN', maxTier: 2 },
  { match: 'mito hollyhock', stadium: 'K\'s denki Stadium Mito', country: 'JPN', maxTier: 2 },
  { match: 'tochigi sc', stadium: 'Kanseki Stadium Tochigi', country: 'JPN', maxTier: 2 },
  { match: 'roasso kumamoto', stadium: 'Egao Kenko Stadium', country: 'JPN', maxTier: 2 },
  { match: 'ehime fc', stadium: 'Ningineer Stadium', country: 'JPN', maxTier: 2 },
  { match: 'gangwon fc', stadium: 'Chuncheon Songam Sports Town', country: 'KOR', maxTier: 2 },
  { match: 'gimcheon sangmu fc', stadium: 'Gimcheon Stadium', country: 'KOR', maxTier: 2 },
  { match: 'seongnam fc', stadium: 'Tancheon Stadium', country: 'KOR', maxTier: 2 },
  { match: 'jeonnam dragons', stadium: 'Gwangyang Football Stadium', country: 'KOR', maxTier: 2 },
  { match: 'gyeongnam fc', stadium: 'Changwon Football Center', country: 'KOR', maxTier: 2 },
  { match: 'seoul e-land fc', stadium: 'Mokdong Stadium', country: 'KOR', maxTier: 2 },
  { match: 'chungnam asan fc', stadium: 'Yi Sun-sin Stadium', country: 'KOR', maxTier: 2 },
  { match: 'gimpo fc', stadium: 'Gimpo Solteo Football Stadium', country: 'KOR', maxTier: 2 },
  { match: 'chungbuk cheongju fc', stadium: 'Cheongju Sports Complex', country: 'KOR', maxTier: 2 },
  { match: 'cheonan city fc', stadium: 'Cheonan Stadium', country: 'KOR', maxTier: 2 },
  { match: 'hwaseong fc', stadium: 'Hwaseong Stadium', country: 'KOR', maxTier: 2 },
  { match: 'siheung citizen fc', stadium: 'Jeongwang Stadium', country: 'KOR', maxTier: 2 },
  { match: 'gimhae fc', stadium: 'Gimhae Stadium', country: 'KOR', maxTier: 2 },
  { match: 'daejeon korail fc', stadium: 'Daejeon Hanbat Sports Complex', country: 'KOR', maxTier: 2 },
  { match: 'gangneung citizen fc', stadium: 'Gangneung Stadium', country: 'KOR', maxTier: 2 },
  { match: 'gyeongju khnp', stadium: 'Gyeongju Civic Stadium', country: 'KOR', maxTier: 2 },
  { match: 'paju citizen fc', stadium: 'Paju Stadium', country: 'KOR', maxTier: 2 },
  { match: 'changwon city fc', stadium: 'Changwon Sports Park', country: 'KOR', maxTier: 2 },
  { match: 'ulsan citizen fc', stadium: 'Ulsan Stadium', country: 'KOR', maxTier: 2 },
  { match: 'fc mokpo', stadium: 'Mokpo International Football Center', country: 'KOR', maxTier: 2 },
  { match: 'yangpyeong fc', stadium: 'Mulmalgeun Yangpyeong Sports Complex', country: 'KOR', maxTier: 2 },
];

const escapeRegExp = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesKnownClubStadiumRule = (
  lowerName: string,
  club: Partial<Club>,
  rule: KnownClubStadiumRule
): boolean => {
  if (rule.country && club.country && club.country.toUpperCase() !== rule.country) {
    return false;
  }
  if (rule.maxTier != null && typeof club.tier === 'number' && club.tier > rule.maxTier) {
    return false;
  }
  if (rule.exclude && rule.exclude.some((ex) => lowerName.includes(ex))) {
    return false;
  }
  if (rule.wordBoundary) {
    const regex = new RegExp(`(^|[^a-z0-9])${escapeRegExp(rule.match)}($|[^a-z0-9])`, 'i');
    return regex.test(lowerName);
  }
  return lowerName.includes(rule.match);
};

export const getEffectiveStadiumName = (
  club?: Partial<Club> | null,
  namingRights?: StadiumNamingRightsDeal | null,
  overrideModActive?: boolean
): string => {
  if (!club) return 'Municipal Stadium';
  const name = (club.name || 'Club').trim();
  const isRes = Boolean(club.isReserve) || isReserveClub(name);

  if (isRes) {
    const lower = name.toLowerCase();
    if (KNOWN_RESERVE_GROUNDS[lower]) {
      return KNOWN_RESERVE_GROUNDS[lower];
    }
    const cleanBase = name
      .replace(/\s+II$/i, '')
      .replace(/\s+\(?B\)?$/i, '')
      .replace(/\s+U21$/i, '')
      .replace(/\s+U23$/i, '')
      .replace(/\s+Res\.?$/i, '')
      .replace(/\s+Reserve$/i, '')
      .trim();
    return `${cleanBase} Academy Ground`;
  }

  if (namingRights && (namingRights.yearsLeft ?? 0) > 0 && namingRights.stadiumDisplayName) {
    return namingRights.stadiumDisplayName;
  }

  if (club.stadiumName && club.stadiumName.trim().length > 0) {
    return club.stadiumName.trim();
  }

  const modActive = overrideModActive !== undefined ? overrideModActive : isRealModActiveFlag();
  if (modActive) {
    const lowerName = name.toLowerCase();
    const known = KNOWN_CLUB_STADIUMS.find((entry) => matchesKnownClubStadiumRule(lowerName, club, entry));
    if (known) {
      return known.stadium;
    }

    const iconic = resolveIconicClubStadium(club);
    if (iconic?.displayLandmarkName) {
      return iconic.displayLandmarkName;
    }

    const modTier2 = resolveModTier2RealStadium(club.id, club.country);
    if (modTier2) {
      return modTier2;
    }

    const modTier3 = resolveModTier3RealStadium(club.id, club.country);
    if (modTier3) {
      return modTier3;
    }
  }

  if ((club.tier || 1) >= 2) {
    return resolveBaseModeStadiumName({
      clubId: club.id,
      clubName: name,
      country: club.country,
      tier: club.tier,
    });
  }

  const cityWord = name
    .replace(/^(FC|1\. FC|SC|SV|VfB|TSG|RB|Borussia|Eintracht|Real|AC|AS|Olympique|Sporting|C\.F\. Os|CF Os|SD|CD)\s+/i, '')
    .trim();
  return `${cityWord || name} Arena`;
};

export type StadiumScaleBand = 'small' | 'medium' | 'large' | 'massive';
export type StadiumCapacityTier = 'village' | 'regional' | 'twin' | 'arena' | 'colossus';

export const STADIUM_STYLE_OPTIONS: Array<{
  id: StadiumArchitectureStyle;
  name: string;
  shortName: string;
  desc: string;
}> = [
  {
    id: 'english_box',
    name: 'English Tight Box',
    shortName: 'English Box',
    desc: 'Steep touchline-hugging stands, boxy corners & cantilevered gantry roofs',
  },
  {
    id: 'olympic_track',
    name: 'Olympic Running Track Bowl',
    shortName: 'Running Track',
    desc: 'Rounded elliptical bowl around a multi-lane athletics oval & curved ends',
  },
  {
    id: 'continental_bowl',
    name: 'Classic German Rounded Bowl',
    shortName: 'Rounded Bowl',
    desc: 'Old-school German concrete oval with sweeping Kurven, lattice floodlight masts & steel-truss roof',
  },
  {
    id: 'open_terrace',
    name: 'Classic Open Terrace',
    shortName: 'Open Terrace',
    desc: 'Intimate municipal ground with open corners & floodlight towers',
  },
];

export const getStadiumStyleMeta = (style?: StadiumArchitectureStyle) =>
  STADIUM_STYLE_OPTIONS.find((s) => s.id === style) || STADIUM_STYLE_OPTIONS[2];

export interface VenueFeatureOption<T extends string> {
  id: T;
  name: string;
  shortName: string;
  desc: string;
}

export const STADIUM_ROOF_OPTIONS: Array<VenueFeatureOption<StadiumRoofType>> = [
  {
    id: 'auto',
    name: 'Club Default Roof',
    shortName: 'Auto',
    desc: 'Follows your stadium architecture and heritage blueprint',
  },
  {
    id: 'open_air',
    name: 'Open-Air Cauldron',
    shortName: 'Open Sky',
    desc: 'Pure uncovered bowl with crisp club-trimmed upper parapets',
  },
  {
    id: 'truss_canopy',
    name: 'Steel Lattice Trusses',
    shortName: 'Steel Truss',
    desc: 'Industrial Warren steel roof girders with warm underside downlights',
  },
  {
    id: 'floating_ring',
    name: 'Modern Floating Halo',
    shortName: 'Halo Ring',
    desc: 'Sleek hovering architectural ring deck with glowing club fascia',
  },
  {
    id: 'cable_tension',
    name: 'Cable-Stayed Masts',
    shortName: 'Stay Masts',
    desc: 'Towering exterior steel masts suspending the roof with taut cables',
  },
  {
    id: 'arch_crown',
    name: 'Signature Sky Arch',
    shortName: 'Sky Arch',
    desc: 'Monumental illuminated parabolic arch soaring above the main stand',
  },
];

export const STADIUM_ROOF_MATERIAL_OPTIONS: Array<VenueFeatureOption<StadiumRoofMaterial>> = [
  {
    id: 'auto',
    name: 'Club Default Finish',
    shortName: 'Auto',
    desc: 'Matches roof finish automatically to your stadium style',
  },
  {
    id: 'white_membrane',
    name: 'White Membrane',
    shortName: 'White',
    desc: 'Bright matte tensioned PTFE roof panels with crisp seams',
  },
  {
    id: 'aluminium',
    name: 'Brushed Aluminium',
    shortName: 'Aluminium',
    desc: 'Cool standing-seam silver steel sheeting with metallic sheen',
  },
  {
    id: 'glass',
    name: 'Architectural Glass',
    shortName: 'Glass',
    desc: 'Translucent sky-tinted glazing framed in dark steel mullions',
  },
];

export const STADIUM_FLOODLIGHT_OPTIONS: Array<VenueFeatureOption<StadiumFloodlightType>> = [
  {
    id: 'auto',
    name: 'Club Default Lights',
    shortName: 'Auto',
    desc: 'Standard lighting setup matched to your arena tier',
  },
  {
    id: 'classic_pylons',
    name: 'Classic 4-Corner Pylons',
    shortName: '4 Pylons',
    desc: 'Tapered 4-leg open steel lattice masts with hooded lamp banks',
  },
  {
    id: 'modern_ring',
    name: 'Integrated Roof LEDs',
    shortName: 'Roof LEDs',
    desc: 'Clean pole-free LED light strips built along the upper bowl rim',
  },
  {
    id: 'twin_towers',
    name: 'Twin-Mast H-Towers',
    shortName: 'H-Towers',
    desc: 'Four heavy twin-column steel portal towers with dual splayed lamp wings',
  },
  {
    id: 'halo_paddles',
    name: 'Olympic Light Paddles',
    shortName: 'Halo Paddles',
    desc: 'Twelve inward-tilted triangular steel floodlight paddles around the rim',
  },
  {
    id: 'led_gantries',
    name: 'Sideline Light Gantries',
    shortName: 'LED Gantries',
    desc: 'Elevated broadcast steel light bridges spanning both sidelines',
  },
];

export const STADIUM_SCOREBOARD_OPTIONS: Array<VenueFeatureOption<StadiumScoreboardType>> = [
  {
    id: 'auto',
    name: 'Club Default Board',
    shortName: 'Auto',
    desc: 'Classic elevated corner LED jumbotron',
  },
  {
    id: 'classic_corner',
    name: 'Corner Jumbotron',
    shortName: 'Corner LED',
    desc: 'Elevated high-contrast broadcast screen in the north-east corner',
  },
  {
    id: 'dual_jumbotron',
    name: 'Dual End-Zone Screens',
    shortName: 'Dual Screens',
    desc: 'Paired giant LED video boards facing both home and away ends',
  },
  {
    id: 'center_halo',
    name: '360° Suspended Cube',
    shortName: 'Center Cube',
    desc: 'Cable-suspended four-sided arena video cube hovering over midfield',
  },
  {
    id: 'retro_clock',
    name: 'Heritage Clock Tower',
    shortName: 'Retro Clock',
    desc: 'Classic pediment clock face paired with a vintage club scoreboard',
  },
  {
    id: 'ribbon_wall',
    name: 'Panoramic LED Wall',
    shortName: 'Wide Wall',
    desc: 'Extra-wide panoramic cinema screen framing the North stand',
  },
];

export const getStadiumRoofMeta = (id?: StadiumRoofType) =>
  STADIUM_ROOF_OPTIONS.find((o) => o.id === id) || STADIUM_ROOF_OPTIONS[0];

export const getStadiumRoofMaterialMeta = (id?: StadiumRoofMaterial) =>
  STADIUM_ROOF_MATERIAL_OPTIONS.find((o) => o.id === id) || STADIUM_ROOF_MATERIAL_OPTIONS[0];

export const getStadiumFloodlightMeta = (id?: StadiumFloodlightType) =>
  STADIUM_FLOODLIGHT_OPTIONS.find((o) => o.id === id) || STADIUM_FLOODLIGHT_OPTIONS[0];

export const getStadiumScoreboardMeta = (id?: StadiumScoreboardType) =>
  STADIUM_SCOREBOARD_OPTIONS.find((o) => o.id === id) || STADIUM_SCOREBOARD_OPTIONS[0];

export interface StadiumColorPreset {
  id: string;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
}

export const STADIUM_COLOR_PRESETS: StadiumColorPreset[] = [
  { id: 'crimson_arena', name: 'Crimson Arena', shortName: 'Crimson', primary: '#DC2626', secondary: '#991B1B' },
  { id: 'royal_cobalt', name: 'Royal Cobalt', shortName: 'Cobalt', primary: '#2563EB', secondary: '#1E3A8A' },
  { id: 'emerald_park', name: 'Emerald Park', shortName: 'Emerald', primary: '#059669', secondary: '#065F46' },
  { id: 'obsidian_gold', name: 'Obsidian & Gold', shortName: 'Obsidian', primary: '#1E293B', secondary: '#D97706' },
  { id: 'amber_terraces', name: 'Amber Terraces', shortName: 'Amber', primary: '#D97706', secondary: '#92400E' },
  { id: 'arctic_silver', name: 'Arctic Silver', shortName: 'Silver', primary: '#64748B', secondary: '#334155' },
  { id: 'burgundy_heritage', name: 'Burgundy Heritage', shortName: 'Burgundy', primary: '#881337', secondary: '#4C0519' },
  { id: 'violet_night', name: 'Violet Night', shortName: 'Violet', primary: '#7C3AED', secondary: '#4C1D95' },
  { id: 'teal_modern', name: 'Teal Modern', shortName: 'Teal', primary: '#0D9488', secondary: '#115E59' },
  { id: 'classic_sandstone', name: 'Classic Sandstone', shortName: 'Sandstone', primary: '#A16207', secondary: '#713F12' },
  { id: 'terracotta_bowl', name: 'Terracotta Bowl', shortName: 'Terracotta', primary: '#C2410C', secondary: '#7C2D12' },
];

export const getStadiumColorMeta = (
  primary?: string | null
): { name: string; shortName: string; isCustom: boolean } => {
  if (!primary || !/^#[0-9A-Fa-f]{6}$/.test(primary.trim())) {
    return { name: 'Club Default', shortName: 'Club', isCustom: false };
  }
  const normalized = primary.trim().toUpperCase();
  const preset = STADIUM_COLOR_PRESETS.find((p) => p.primary.toUpperCase() === normalized);
  if (preset) {
    return { name: preset.name, shortName: preset.shortName, isCustom: true };
  }
  return { name: `Custom ${normalized}`, shortName: normalized, isCustom: true };
};

/**
 * Deterministically assigns authentic architectural variety across clubs/countries/tiers
 * while respecting any explicit override or saved club preference.
 */
export const resolveClubStadiumStyle = (
  club?: Partial<Club> | null,
  overrideStyle?: StadiumArchitectureStyle | null
): StadiumArchitectureStyle => {
  if (
    overrideStyle === 'english_box' ||
    overrideStyle === 'olympic_track' ||
    overrideStyle === 'continental_bowl' ||
    overrideStyle === 'open_terrace'
  ) {
    return overrideStyle;
  }
  if (
    club?.stadiumStyle === 'english_box' ||
    club?.stadiumStyle === 'olympic_track' ||
    club?.stadiumStyle === 'continental_bowl' ||
    club?.stadiumStyle === 'open_terrace'
  ) {
    return club.stadiumStyle;
  }

  const iconicBlueprint = resolveIconicClubStadium(club);
  if (iconicBlueprint) {
    return iconicBlueprint.baseStyle;
  }

  const curatedTier1Style = resolveCuratedTier1StadiumStyle(club);
  if (curatedTier1Style) {
    return curatedTier1Style;
  }

  const curatedExtendedStyle = resolveCuratedExtendedStadiumStyle(club);
  if (curatedExtendedStyle) {
    return curatedExtendedStyle;
  }

  const nameLower = (club?.name || '').toLowerCase();
  const stadLower = (club?.stadiumName || '').toLowerCase();

  // Explicit heritage cues (Olympic bowls, Athletics parks, tight UK/German football cauldrons)
  if (
    /olymp|olimpico|stade de france|vogtland|rosenau|hertha|nürnberg|nuremberg|plauen|lazio|roma|napoli|bari|stahl brandenburg|fc brandenburg|quenz|rote erde|marschweg|donaustadion|am zoo/i.test(
      `${nameLower} ${stadLower}`
    )
  ) {
    return 'olympic_track';
  }
  if (/dortmund|anfield|trafford|stamford|highbury|goodison|villa park|celtic|rangers|ibrox|st\. pauli|millerntor|union berlin|alte försterei|magdeburg|wildpark|bieberer berg|gellertstra/i.test(`${nameLower} ${stadLower}`)) {
    return 'english_box';
  }

  return resolveAuthenticFallbackStadiumStyle(club);
};

export type StadiumStandLayout =
  | 'single_main'
  | 'two_sided'
  | 'four_open'
  | 'enclosed_bowl'
  | 'mega_arena';

export interface StadiumArchitectureProfile {
  style: StadiumArchitectureStyle;
  styleName: string;
  hasRunningTrack: boolean;
  isRoundedBowl: boolean;
  standGapU: number;
  standGapV: number;
  clampedCapacity: number;
  scaleT: number; // 0.0 (1,000 seats) -> 1.0 (150,000 seats)
  scaleBand: StadiumScaleBand;
  capacityTier: StadiumCapacityTier;
  standLayout: StadiumStandLayout;
  isAmateurGround: boolean;
  isSemiProGround: boolean;
  isMegaArena: boolean;
  hasTopStand: boolean;
  hasBottomStand: boolean;
  hasHomeEndStand: boolean;
  hasAwayEndStand: boolean;
  deckCount: 1 | 2 | 3 | 4;
  facadeHeight: number;
  hasMainStandShedRoof: boolean;
  hasCantileverRoof: boolean;
  hasFacadeRibs: boolean;
  tierLabel: string;
  standDepth: number;
  tierHeight: number;
  outerU: number;
  outerV: number;
  sideCols: number;
  sideRows: number;
  endCols: number;
  endRows: number;
  cornerCols: number;
  cornerRows: number;
  hasCorners: boolean;
  hasUpperRing: boolean;
  hasThirdTier: boolean;
  hasRoofCanopy: boolean;
  hasFullRoofWrap: boolean;
  hasFloodlightPylons: boolean;
  zoomFactor: number;
}

/**
 * Computes continuous & multi-bracket stadium architecture from 1,000 seats to 150,000 seats
 * across all architectural varieties (English Box, Running Track Oval, Continental Bowl, Open Terrace),
 * progressing authentically from 1-stand amateur pitches (<5k) and 2-stand semi-pro grounds (5k-10k)
 * up to monumental 60,000+ multi-deck mega-arenas and 100,000+ world colossi.
 */
export interface StadiumArchitectureOptions {
  filledCorners?: boolean;
}

export const computeStadiumArchitecture = (
  capacity: number,
  style: StadiumArchitectureStyle = 'continental_bowl',
  options?: StadiumArchitectureOptions
): StadiumArchitectureProfile => {
  const clampedCapacity = Math.max(1000, Math.min(150000, Math.round(capacity || 5000)));
  const scaleT = Math.max(
    0,
    Math.min(1, Math.log10(clampedCapacity / 1000) / Math.log10(150000 / 1000))
  );

  const scaleBand: StadiumScaleBand =
    clampedCapacity >= 55000
      ? 'massive'
      : clampedCapacity >= 25000
      ? 'large'
      : clampedCapacity >= 8000
      ? 'medium'
      : 'small';

  const capacityTier: StadiumCapacityTier =
    clampedCapacity >= 90000
      ? 'colossus'
      : clampedCapacity >= 45000
      ? 'arena'
      : clampedCapacity >= 15000
      ? 'twin'
      : clampedCapacity >= 5000
      ? 'regional'
      : 'village';

  const isAmateurGround = clampedCapacity < 5000;
  const isSemiProGround = clampedCapacity >= 5000 && clampedCapacity < 10000;
  const isMegaArena = clampedCapacity >= 60000;

  const hasTopStand = true;
  const hasHomeEndStand = clampedCapacity >= 5000;
  const hasBottomStand = clampedCapacity >= 10000;
  const hasAwayEndStand = clampedCapacity >= 10000;

  const baseTierLabel =
    capacityTier === 'colossus'
      ? '100k+ Mega-Colossus'
      : isMegaArena
      ? '60k+ Continental Mega-Arena'
      : capacityTier === 'arena'
      ? '3-Tier Championship'
      : capacityTier === 'twin'
      ? 'Twin-Tier Broadcast'
      : capacityTier === 'regional'
      ? 'Local Semi-Pro Ground'
      : 'Amateur Community Pitch';

  const styleMeta = getStadiumStyleMeta(style);
  const hasRunningTrack = style === 'olympic_track';
  const isRoundedBowl =
    !isAmateurGround &&
    !isSemiProGround &&
    (style === 'olympic_track' || style === 'continental_bowl');

  // Pitch apron gap before first stand row: tight British walls vs wide multi-lane Olympic oval
  const standGapU =
    style === 'olympic_track'
      ? 48
      : style === 'english_box'
      ? 4
      : style === 'continental_bowl'
      ? 13
      : 8;
  const standGapV =
    style === 'olympic_track'
      ? 34
      : style === 'english_box'
      ? 4
      : style === 'continental_bowl'
      ? 12
      : 8;

  // Continuous scaling across 1,000 -> 150,000 seats tailored per architectural variety
  const depthScale =
    style === 'olympic_track'
      ? 0.88
      : style === 'open_terrace'
      ? 0.82
      : style === 'english_box'
      ? 0.96
      : 1.0;
  const heightMult =
    style === 'english_box'
      ? 1.16
      : style === 'open_terrace'
      ? 0.78
      : style === 'olympic_track'
      ? 0.92
      : 1.02;

  // Distinct scale surge at 60,000+ mega-arenas and 90,000+ colossi so major arenas visibly dwarf mid-tier grounds
  const arenaBoostT = Math.max(0, Math.min(1, (clampedCapacity - 54000) / 14000));
  const megaT = Math.max(0, Math.min(1, (clampedCapacity - 50000) / (150000 - 50000)));
  const colossusT = Math.max(0, Math.min(1, (clampedCapacity - 82000) / (150000 - 82000)));

  const standDepth = Math.round(
    (14 +
      scaleT * 52 +
      arenaBoostT * 24 +
      Math.pow(megaT, 1.02) * 52 +
      Math.pow(colossusT, 1.02) * 26) *
      depthScale
  );
  const tierHeight = Math.round(
    (8 +
      scaleT * 34 +
      arenaBoostT * 22 +
      Math.pow(megaT, 1.02) * 38 +
      Math.pow(colossusT, 1.02) * 24) *
      heightMult
  );
  const outerU = Math.round(228 + standGapU + standDepth + 6);
  const outerV = Math.round(153 + standGapV + standDepth + 6);

  // High-density spectator grid counts so filled stands look packed shoulder-to-shoulder across 1-4 tiers
  const sideCols = Math.round(44 + scaleT * 32 + megaT * 10); // 44 -> 86 columns along touchline
  const sideRows = Math.round(7 + scaleT * 10 + arenaBoostT * 2 + megaT * 5); // 7 -> 24 rows deep on sidelines
  const endCols = Math.round(6 + scaleT * 8 + megaT * 5); // 6 -> 19 rows deep behind goals
  const endRows = Math.round(28 + scaleT * 16 + megaT * 6); // 28 -> 50 columns across goal line
  const cornerCols = isRoundedBowl
    ? Math.round(28 + scaleT * 22 + megaT * 6)
    : Math.max(7, Math.round(7 + scaleT * 6 + megaT * 4));
  const cornerRows = isRoundedBowl
    ? Math.round(8 + scaleT * 8 + megaT * 4)
    : Math.max(6, Math.round(6 + scaleT * 6 + megaT * 4));

  const hasCorners =
    hasBottomStand &&
    hasAwayEndStand &&
    (typeof options?.filledCorners === 'boolean'
      ? options.filledCorners
      : isRoundedBowl
      ? true
      : style === 'english_box'
      ? clampedCapacity >= 55000
      : clampedCapacity >= 24000);
  const hasUpperRing = clampedCapacity >= 15000;
  const hasThirdTier = clampedCapacity >= 45000;
  const deckCount: 1 | 2 | 3 | 4 =
    clampedCapacity >= 90000
      ? 4
      : clampedCapacity >= 45000
      ? 3
      : clampedCapacity >= 15000
      ? 2
      : 1;
  const hasMainStandShedRoof = isAmateurGround && clampedCapacity >= 1800;
  const hasRoofCanopy =
    isMegaArena ||
    (style === 'english_box'
      ? clampedCapacity >= 12000
      : style === 'open_terrace'
      ? clampedCapacity >= 45000
      : clampedCapacity >= 28000);
  const hasFullRoofWrap = clampedCapacity >= 60000;
  const hasCantileverRoof = isMegaArena || (hasRoofCanopy && clampedCapacity >= 30000);
  const hasFacadeRibs = clampedCapacity >= 30000;
  const facadeHeight = isAmateurGround
    ? 0
    : isSemiProGround
    ? 8
    : isMegaArena
    ? Math.round(30 + megaT * 22 + colossusT * 10)
    : Math.round(12 + scaleT * 12);
  const hasFloodlightPylons =
    isMegaArena
      ? false
      : isAmateurGround
      ? clampedCapacity >= 1800
      : style === 'open_terrace'
      ? clampedCapacity < 60000
      : style === 'english_box'
      ? clampedCapacity < 22000
      : clampedCapacity < 45000;

  const standLayout: StadiumStandLayout = isAmateurGround
    ? 'single_main'
    : isSemiProGround
    ? 'two_sided'
    : isMegaArena
    ? 'mega_arena'
    : hasCorners
    ? 'enclosed_bowl'
    : 'four_open';

  // Dynamic viewport fit guarantees every style (including 150k Colossus + Olympic track) fills the frame dramatically without clipping
  const maxIsoHalfWidth = outerU * 0.62 + outerV * 0.68;
  const zoomFactor = Number(Math.min(1.06, Math.max(0.58, 356 / maxIsoHalfWidth)).toFixed(3));

  return {
    style,
    styleName: styleMeta.shortName,
    hasRunningTrack,
    isRoundedBowl,
    standGapU,
    standGapV,
    clampedCapacity,
    scaleT: Number(scaleT.toFixed(4)),
    scaleBand,
    capacityTier,
    standLayout,
    isAmateurGround,
    isSemiProGround,
    isMegaArena,
    hasTopStand,
    hasBottomStand,
    hasHomeEndStand,
    hasAwayEndStand,
    deckCount,
    facadeHeight,
    hasMainStandShedRoof,
    hasCantileverRoof,
    hasFacadeRibs,
    tierLabel: isAmateurGround
      ? `${baseTierLabel} · 1-Stand`
      : isSemiProGround
      ? `${baseTierLabel} · 2-Stand`
      : `${baseTierLabel} · ${styleMeta.shortName}`,
    standDepth,
    tierHeight,
    outerU,
    outerV,
    sideCols,
    sideRows,
    endCols,
    endRows,
    cornerCols,
    cornerRows,
    hasCorners,
    hasUpperRing,
    hasThirdTier,
    hasRoofCanopy,
    hasFullRoofWrap,
    hasFloodlightPylons,
    zoomFactor,
  };
};

export interface SeatOccupancyProfile {
  totalRatio: number;
  mainMidfieldFill: number;
  mainWingFill: number;
  oppositeMidfieldFill: number;
  oppositeWingFill: number;
  upperTierFill: number;
  cornerFill: number;
  homeEndFill: number;
  awayEndFill: number;
  tierCount: 1 | 2 | 3;
  vipBoxesCount: number;
}

export interface SeatOccupancyProfileOptions {
  matchdaySeed?: number;
  awayTurnoutFactor?: number;
  isWorldCup?: boolean;
  /** Host match league tier (1 = top flight where away sections stay nearly full) */
  tier?: number;
}

export interface MatchdayAwayTurnoutOptions {
  /** Match league tier (1 = top flight, 2 = second tier, 3+ = lower divisions) */
  tier?: number;
  /** Host club object used for geographic travel proximity (e.g. Toronto <-> Montreal / New York) */
  homeClub?: Partial<Club> | null;
  /** Visiting club object used to resolve metropolitan city population scale */
  awayClub?: Partial<Club> | null;
  /** Host league country code (for domestic no-away-curva leagues like ARG/USA/CAN/AUS) */
  hostCountry?: string;
  /** Explicit reserve/B-team flag */
  isReserve?: boolean;
}

const DOMESTIC_NO_AWAY_CURVA_COUNTRIES = new Set(['ARG', 'USA', 'CAN', 'AUS']);

/**
 * Deterministic realistic away-fan turnout multiplier per fixture.
 * - When `options` is supplied with tier & visiting club context:
 *   - Scales monotonically with the visiting club's city population (`getAwayCityTurnoutScale`).
 *   - In Tier 1 (outside domestic away-ban / continental-distance leagues & reserve teams),
 *     the away allocation is almost always full (~0.78 for small towns up to ~1.00–1.12 for major/mega cities).
 *   - In Tier 2+, bigger visiting cities bring significantly more traveling fans than small towns.
 * - Preserves legacy 3-argument behavior when `options` is omitted.
 */
export const computeMatchdayAwayTurnoutFactor = (
  matchday: number,
  opponentName: string = '',
  isWorldCup: boolean = false,
  options?: MatchdayAwayTurnoutOptions
): number => {
  if (isWorldCup) return 0.98;
  let strHash = 2166136261;
  const key = `${Math.max(0, Math.floor(matchday))}:${(opponentName || '').trim().toLowerCase()}`;
  for (let i = 0; i < key.length; i++) {
    strHash ^= key.charCodeAt(i);
    strHash = Math.imul(strHash, 16777619);
  }
  const u1 = ((strHash >>> 0) % 10000) / 10000;
  const u2 = (((Math.imul(strHash ^ 0x9e3779b9, 2654435761)) >>> 0) % 10000) / 10000;

  // Big-following club name heuristic nudges away turnout upward subtly
  const lower = opponentName.toLowerCase();
  const isBigTravelingClub =
    lower.includes('bayern') ||
    lower.includes('dortmund') ||
    lower.includes('schalke') ||
    lower.includes('frankfurt') ||
    lower.includes('köln') ||
    lower.includes('koln') ||
    lower.includes('hamburg') ||
    lower.includes('liverpool') ||
    lower.includes('united') ||
    lower.includes('arsenal') ||
    lower.includes('chelsea') ||
    lower.includes('real madrid') ||
    lower.includes('barcelona') ||
    lower.includes('milan') ||
    lower.includes('inter') ||
    lower.includes('juventus') ||
    lower.includes('ajax') ||
    lower.includes('feyenoord') ||
    lower.includes('psv') ||
    lower.includes('anderlecht') ||
    lower.includes('brugge') ||
    lower.includes('boca') ||
    lower.includes('river') ||
    lower.includes('celtic') ||
    lower.includes('rangers');

  if (options) {
    const resolvedTier = Math.max(
      1,
      Math.round(
        typeof options.tier === 'number' && Number.isFinite(options.tier)
          ? options.tier
          : typeof options.awayClub?.tier === 'number' && Number.isFinite(options.awayClub.tier)
          ? options.awayClub.tier
          : 2
      )
    );
    const awayName = options.awayClub?.name || opponentName;
    const isRes = Boolean(options.isReserve || options.awayClub?.isReserve || isReserveClub(awayName));
    if (isRes) {
      return Number((0.18 + u2 * 0.16).toFixed(3));
    }

    const hostCode = String(options.hostCountry || '').trim().toUpperCase();
    const awayCode = String(options.awayClub?.country || hostCode).trim().toUpperCase();
    const isDomesticNoAwayCurva =
      Boolean(hostCode) && hostCode === awayCode && DOMESTIC_NO_AWAY_CURVA_COUNTRIES.has(hostCode);

    const cityScale = getAwayCityTurnoutScale(
      options.awayClub
        ? { ...options.awayClub, country: awayCode || options.awayClub.country, tier: options.awayClub.tier ?? resolvedTier }
        : awayName
        ? { name: awayName, country: awayCode || undefined, tier: resolvedTier }
        : null
    );

    const prox = computeRegionalAwayProximity(
      options.homeClub
        ? { ...options.homeClub, country: options.homeClub.country || hostCode }
        : null,
      options.awayClub
        ? { ...options.awayClub, country: awayCode || options.awayClub.country }
        : awayName
        ? { name: awayName, country: awayCode || hostCode || undefined }
        : null
    );

    if (isDomesticNoAwayCurva) {
      if (hostCode === 'ARG') {
        return Number(Math.max(0.12, Math.min(0.24, 0.14 * cityScale)).toFixed(3));
      }
      if (prox.known) {
        const variance = (u2 - 0.5) * 0.12;
        const cityNudge = (cityScale - 0.94) * 0.22;
        const val = prox.continentalTurnoutTarget + cityNudge + variance;
        return Number(Math.max(0.28, Math.min(1.02, val)).toFixed(3));
      }
      const domBase = 0.34 + u2 * 0.14;
      return Number(Math.max(0.24, Math.min(0.62, domBase * cityScale)).toFixed(3));
    }

    if (resolvedTier === 1) {
      // Tier 1 top flight: away section is almost always packed, scaled monotonically by away city size
      // Small town (~35k-55k -> cityScale ~0.79-0.82): ~0.81–0.89
      // Mid-size city (~250k-500k -> cityScale ~0.92-0.98): ~0.90–0.99
      // Major/Mega city (~800k-9M+ -> cityScale ~1.01-1.15): ~0.97–1.12 (virtually always sold-out!)
      const cityCurve = 0.85 + (cityScale - 0.76) * 0.68;
      const baseT1 = 0.90 + u2 * 0.09 + (isBigTravelingClub ? 0.05 : 0);
      return Number(Math.max(0.78, Math.min(1.12, baseT1 * cityCurve)).toFixed(3));
    }

    if (resolvedTier === 2) {
      // Tier 2: solid-to-packed away ends strongly lifted by city population and regional proximity
      const baseT2 = (0.56 + u1 * 0.28 + u2 * 0.10 + (isBigTravelingClub ? 0.12 : 0)) * prox.regionalBoostMult;
      return Number(Math.max(0.36, Math.min(1.08, baseT2 * cityScale)).toFixed(3));
    }

    // Tier 3+: authentic lower-league away spread where big-city clubs & regional neighbors travel far heavier than tiny towns
    const tierDecay = Math.max(0.68, 1.0 - (resolvedTier - 3) * 0.06);
    const baseLower =
      (0.28 + u1 * 0.44 + u2 * 0.14 + (isBigTravelingClub ? 0.16 : 0)) * tierDecay * prox.regionalBoostMult;
    return Number(Math.max(0.16, Math.min(1.04, baseLower * cityScale)).toFixed(3));
  }

  const roll = Math.min(0.999, u1 + (isBigTravelingClub ? 0.18 : 0));
  if (roll >= 0.78) {
    // Packed away sector (86%–104%)
    return Number((0.86 + u2 * 0.18).toFixed(3));
  }
  if (roll >= 0.30) {
    // Moderate/solid traveling support (46%–80%)
    return Number((0.46 + u2 * 0.34).toFixed(3));
  }
  // Quiet / distant away trip (16%–42%)
  return Number((0.16 + u2 * 0.26).toFixed(3));
};

export const computeSeatOccupancyProfile = (
  attendance: number,
  capacity: number,
  isMatchday: boolean = true,
  options?: SeatOccupancyProfileOptions
): SeatOccupancyProfile => {
  const safeCap = Math.max(500, capacity || 5000);
  const rawAtt =
    attendance !== undefined && attendance !== null && Number.isFinite(attendance)
      ? attendance
      : Math.round(safeCap * 0.72);
  const safeAtt = isMatchday ? Math.max(0, Math.min(safeCap, rawAtt)) : 0;
  const totalRatio = isMatchday && safeAtt > 0 ? Math.max(0.02, Math.min(1, safeAtt / safeCap)) : 0;

  // Authentic section fill hierarchy with natural arena-wide organic spread:
  // 1. Behind-the-goal Home Fan Section (homeEndFill) ALWAYS fills first.
  // 2. Halfway / Center-line midfield sections (mainMidfieldFill, oppositeMidfieldFill) fill next.
  // 3. Touchline outer wings & corners get realistic organic fan pockets even at moderate attendance.
  // 4. Away End fluctuates independently per fixture via awayTurnoutFactor (packed Tier 1 & big-city away trips vs quiet lower-tier trips).
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const isWorldCup = Boolean(options?.isWorldCup);

  // Above 80% attendance, wings, corners, and upper tiers smoothly pack in so a 95% matchday
  // renders with almost no available seats (only sparse ~2-4% vacancies), while <=80% remains unchanged.
  const highOccT = isMatchday && totalRatio > 0.80 ? clamp01((totalRatio - 0.80) / 0.16) : 0;
  const highOccCurve = highOccT * highOccT * (3 - 2 * highOccT);
  const highOccTarget = clamp01(totalRatio + 0.015);
  const surgeHighOcc = (baseFill: number, weight: number = 1) =>
    highOccCurve > 0
      ? clamp01(baseFill + Math.max(0, highOccTarget - baseFill) * highOccCurve * weight)
      : clamp01(baseFill);

  const homeEndFill = isMatchday && totalRatio > 0
    ? isWorldCup
      ? clamp01(0.90 + totalRatio * 0.10)
      : surgeHighOcc(0.06 + Math.pow(totalRatio, 0.85) * 0.94, 1.0)
    : 0;
  const mainMidfieldFill = isMatchday && totalRatio > 0
    ? isWorldCup
      ? clamp01(0.88 + totalRatio * 0.12)
      : surgeHighOcc(0.05 + Math.pow(totalRatio, 0.96) * 0.95, 1.0)
    : 0;
  const oppositeMidfieldFill = isMatchday && totalRatio > 0
    ? isWorldCup
      ? clamp01(0.88 + totalRatio * 0.12)
      : surgeHighOcc(0.04 + Math.pow(totalRatio, 1.00) * 0.96, 1.0)
    : 0;
  const mainWingFill = isMatchday && totalRatio > 0
    ? isWorldCup
      ? clamp01(0.86 + totalRatio * 0.14)
      : surgeHighOcc(Math.max(totalRatio * 0.44, Math.pow(Math.max(0, (totalRatio - 0.16) / 0.84), 1.32)), 0.96)
    : 0;
  const oppositeWingFill = isMatchday && totalRatio > 0
    ? isWorldCup
      ? clamp01(0.86 + totalRatio * 0.14)
      : surgeHighOcc(Math.max(totalRatio * 0.42, Math.pow(Math.max(0, (totalRatio - 0.18) / 0.82), 1.35)), 0.96)
    : 0;

  let awayEndFill = 0;
  if (isMatchday && totalRatio > 0) {
    if (isWorldCup) {
      awayEndFill = clamp01(0.90 + totalRatio * 0.10);
    } else if (typeof options?.awayTurnoutFactor === 'number' && Number.isFinite(options.awayTurnoutFactor)) {
      const f = Math.max(0.12, Math.min(1.15, options.awayTurnoutFactor));
      if (options.tier === 1) {
        // Tier 1 visiting allocations stay packed (~82–100%) even if home ends have moderate vacancies
        awayEndFill = clamp01(f * (0.90 + totalRatio * 0.12));
      } else {
        // Allows sparse ~14–32% away sections AND packed ~90–100% away allocations regardless of small home fluctuations
        awayEndFill = clamp01(f * (0.58 + totalRatio * 0.46) + (totalRatio > 0.95 ? (totalRatio - 0.95) * 1.4 : 0));
      }
    } else {
      awayEndFill = surgeHighOcc(
        0.05 + Math.pow(totalRatio, 1.08) * 0.91 + (totalRatio > 0.90 ? (totalRatio - 0.90) * 0.40 : 0),
        0.92
      );
    }
  }

  const cornerFill =
    isMatchday && totalRatio > 0
      ? isWorldCup
        ? clamp01(0.84 + totalRatio * 0.16)
        : surgeHighOcc(Math.max(totalRatio * 0.34, Math.pow(Math.max(0, (totalRatio - 0.20) / 0.80), 1.40)), 0.94)
      : 0;
  const upperTierFill =
    isMatchday && totalRatio > 0
      ? isWorldCup
        ? clamp01(0.86 + totalRatio * 0.14)
        : surgeHighOcc(Math.pow(Math.max(0, (totalRatio - 0.24) / 0.76), 1.16), 0.94)
      : 0;

  const tierCount: 1 | 2 | 3 = safeCap >= 45000 ? 3 : safeCap >= 15000 ? 2 : 1;
  const vipBoxesCount =
    safeCap >= 90000 ? 10 : safeCap >= 55000 ? 8 : safeCap >= 30000 ? 6 : safeCap >= 15000 ? 4 : safeCap >= 7000 ? 2 : 0;

  return {
    totalRatio,
    mainMidfieldFill,
    mainWingFill,
    oppositeMidfieldFill,
    oppositeWingFill,
    upperTierFill,
    cornerFill,
    homeEndFill,
    awayEndFill,
    tierCount,
    vipBoxesCount,
  };
};

/**
 * Estimates realistic matchday attendance at an opponent's home ground when the user
 * toggles the 3D simulation camera to the Away Stadium view.
 */
export const estimateAwayVenueAttendance = (
  hostClub: Partial<Club> | null | undefined,
  hostCapacity: number,
  options?: { isDerby?: boolean; matchdaySeed?: number; emptyBowl?: boolean }
): number => {
  if (options?.emptyBowl) return 0;
  const safeCap = Math.max(500, Math.round(hostCapacity || hostClub?.stadium || 15000));
  const tier = Math.max(1, Math.min(11, hostClub?.tier ?? 2));
  const tierBaseFill =
    tier === 1
      ? 0.86
      : tier === 2
      ? 0.76
      : tier === 3
      ? 0.62
      : tier === 4
      ? 0.44
      : tier === 5
      ? 0.30
      : 0.18;
  const seed = (options?.matchdaySeed ?? 1) * 31 + (Number(hostClub?.id) || 7) * 17;
  const wave = Math.sin(seed * 1.37) * 0.08;
  const isRes = Boolean(hostClub?.isReserve) || isReserveClub(hostClub?.name || '');
  const reserveFactor = isRes ? 0.35 : 1.0;
  const derbyFloor = options?.isDerby ? 0.94 : 0;
  const fillRatio = Math.max(
    0.05,
    Math.min(0.99, Math.max(derbyFloor, (tierBaseFill + wave) * reserveFactor))
  );
  return Math.max(150, Math.min(safeCap, Math.round(safeCap * fillRatio)));
};

export interface SeatOccupancyEvalParams {
  isMatchdayActive: boolean;
  isCorner: boolean;
  isGoalEnd: boolean;
  centerOut: boolean;
  uNorm: number; // 0 at center line, 1 at outer touchline wing
  vNorm: number; // 0 directly behind goalposts, 1 at outer goal-stand edge
  frontBackRatio: number; // 0 at pitchside row, 1 at top back row
  cornerAngT: number; // 0 at sideline seam, 1 at goal-end seam
  fillRatio: number;
  wingFillRatio?: number;
  fillStart?: number;
  fillEnd?: number;
  ui: number;
  vi: number;
}

export const evaluateStadiumSeatOccupancy = (
  params: SeatOccupancyEvalParams
): { isOccupied: boolean; localFillRatio: number; rawThreshold: number } => {
  const {
    isMatchdayActive,
    isCorner,
    isGoalEnd,
    centerOut,
    uNorm,
    vNorm,
    frontBackRatio,
    cornerAngT,
    fillRatio,
    wingFillRatio,
    fillStart,
    fillEnd,
    ui,
    vi,
  } = params;

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const safeUNorm = clamp01(uNorm);
  const safeVNorm = clamp01(vNorm);
  const safeFB = clamp01(frontBackRatio);
  const safeAng = clamp01(cornerAngT);

  let localFillRatio = clamp01(fillRatio);
  if (isCorner && fillStart !== undefined && fillEnd !== undefined) {
    localFillRatio = clamp01(fillStart + (fillEnd - fillStart) * safeAng);
  } else if (!isCorner && !isGoalEnd && centerOut && wingFillRatio !== undefined) {
    // Taper sideline target fill from Center Line (uNorm = 0) outward to Wings (uNorm = 1)
    localFillRatio = clamp01(fillRatio * (1 - safeUNorm * 0.72) + wingFillRatio * (safeUNorm * 0.72));
  }

  const rawJitter = (((ui * 13 + vi * 7) % 11) - 5) * 0.012;
  // Attenuate jitter near 100% sellout so full-capacity games leave zero stray empty seats
  const jitterScale = localFillRatio >= 0.985 ? 0 : localFillRatio >= 0.92 ? (0.985 - localFillRatio) / 0.065 : 1;
  const seatJitter = rawJitter * jitterScale;

  let baseThreshold: number;
  if (isCorner) {
    // Corners fill from lower rows and stand seams inward, leaving upper-diagonal corner rows last
    const wedgeCenterDist = 1 - Math.abs(safeAng * 2 - 1);
    baseThreshold = safeFB * 0.68 + wedgeCenterDist * 0.30;
  } else if (centerOut) {
    if (isGoalEnd) {
      // Behind-the-goal fan section fills from behind the goalposts (vNorm = 0) & lower/mid terrace outward
      baseThreshold = safeVNorm * 0.46 + safeFB * 0.52;
    } else {
      // Sidelines fill strongly from the Center Line (uNorm = 0) and lower rows outward toward the wings
      baseThreshold = safeUNorm * 0.64 + safeFB * 0.34;
    }
  } else {
    baseThreshold = Math.abs(safeUNorm - 0.5) * 0.28 + safeFB * 0.70;
  }

  const rawThreshold = Math.max(0.005, Math.min(0.995, baseThreshold + seatJitter));
  const isOccupied =
    isMatchdayActive &&
    localFillRatio > 0.01 &&
    (localFillRatio >= 0.995 || rawThreshold <= localFillRatio);

  return { isOccupied, localFillRatio, rawThreshold };
};

/**
 * Pure audit helper replicating the 3D bowl seat grid across Home End, Away End,
 * Sideline Center, Sideline Wings, and Corners to verify exact visual fill rates in unit tests.
 */
export const auditBowlSeatOccupancy = (
  attendance: number,
  capacity: number,
  stadiumPolicy: StadiumPolicy = 'balanced'
): {
  overallFill: number;
  homeEndFill: number;
  awayEndFill: number;
  sidelineCenterFill: number;
  sidelineWingFill: number;
  cornerFill: number;
  totalSeatsSampled: number;
  occupiedSeatsSampled: number;
} => {
  const geom = computeStadiumArchitecture(capacity);
  const profile = computeSeatOccupancyProfile(attendance, capacity, true);
  const homeCurvaEffectiveFill =
    stadiumPolicy === 'ultras'
      ? Math.min(1, profile.homeEndFill * 1.12 + 0.05)
      : stadiumPolicy === 'commercial'
      ? Math.max(0.18, profile.homeEndFill * 0.74)
      : profile.homeEndFill;

  let homeTotal = 0, homeOcc = 0;
  let awayTotal = 0, awayOcc = 0;
  let centerTotal = 0, centerOcc = 0;
  let wingTotal = 0, wingOcc = 0;
  let cornerTotal = 0, cornerOcc = 0;

  // 1. Home & Away Ends
  const endU = Math.min(geom.endCols, 12);
  const endV = Math.min(geom.endRows, 32);
  for (let ui = 0; ui < endU; ui++) {
    for (let vi = 0; vi < endV; vi++) {
      const fbHome = 1 - (endU > 1 ? ui / (endU - 1) : 0.5);
      const fbAway = endU > 1 ? ui / (endU - 1) : 0.5;
      const vNorm = Math.abs(((vi + 0.5) / endV) * 2 - 1);
      homeTotal++;
      if (
        evaluateStadiumSeatOccupancy({
          isMatchdayActive: true,
          isCorner: false,
          isGoalEnd: true,
          centerOut: true,
          uNorm: 0,
          vNorm,
          frontBackRatio: fbHome,
          cornerAngT: 0.5,
          fillRatio: homeCurvaEffectiveFill,
          ui,
          vi,
        }).isOccupied
      ) {
        homeOcc++;
      }
      awayTotal++;
      if (
        evaluateStadiumSeatOccupancy({
          isMatchdayActive: true,
          isCorner: false,
          isGoalEnd: true,
          centerOut: true,
          uNorm: 0,
          vNorm,
          frontBackRatio: fbAway,
          cornerAngT: 0.5,
          fillRatio: profile.awayEndFill,
          ui,
          vi,
        }).isOccupied
      ) {
        awayOcc++;
      }
    }
  }

  // 2. Top & Bottom Sidelines
  const sideU = Math.min(geom.sideCols, 58);
  const sideV = Math.min(geom.sideRows, 12);
  for (const stand of [
    { mid: profile.oppositeMidfieldFill, wing: profile.oppositeWingFill, invFB: true },
    { mid: profile.mainMidfieldFill, wing: profile.mainWingFill, invFB: false },
  ]) {
    for (let ui = 0; ui < sideU; ui++) {
      for (let vi = 0; vi < sideV; vi++) {
        const uNorm = Math.abs(((ui + 0.5) / sideU) * 2 - 1);
        const vFrac = sideV > 1 ? vi / (sideV - 1) : 0.5;
        const fb = stand.invFB ? 1 - vFrac : vFrac;
        const occ = evaluateStadiumSeatOccupancy({
          isMatchdayActive: true,
          isCorner: false,
          isGoalEnd: false,
          centerOut: true,
          uNorm,
          vNorm: 0,
          frontBackRatio: fb,
          cornerAngT: 0.5,
          fillRatio: stand.mid,
          wingFillRatio: stand.wing,
          ui,
          vi,
        }).isOccupied;
        if (uNorm <= 0.42) {
          centerTotal++;
          if (occ) centerOcc++;
        } else {
          wingTotal++;
          if (occ) wingOcc++;
        }
      }
    }
  }

  // 3. 4 Corners (if stadium has corners)
  if (geom.hasCorners) {
    const cU = geom.isRoundedBowl ? 34 : Math.min(geom.cornerCols, 16);
    const cV = geom.isRoundedBowl ? 11 : Math.min(geom.cornerRows, 12);
    const cornerConfigs = [
      {
        start: Math.min(1, profile.cornerFill * 0.90 + profile.oppositeWingFill * 0.10),
        end: Math.min(1, profile.cornerFill * 0.78 + homeCurvaEffectiveFill * 0.22),
      },
      {
        start: Math.min(1, profile.cornerFill * 0.92 + profile.oppositeWingFill * 0.08),
        end: Math.min(1, profile.cornerFill * 0.88 + profile.awayEndFill * 0.12),
      },
      {
        start: Math.min(1, profile.cornerFill * 0.90 + profile.mainWingFill * 0.10),
        end: Math.min(1, profile.cornerFill * 0.78 + homeCurvaEffectiveFill * 0.22),
      },
      {
        start: Math.min(1, profile.cornerFill * 0.92 + profile.mainWingFill * 0.08),
        end: Math.min(1, profile.cornerFill * 0.88 + profile.awayEndFill * 0.12),
      },
    ];
    for (const cfg of cornerConfigs) {
      for (let ui = 0; ui < cU; ui++) {
        for (let vi = 0; vi < cV; vi++) {
          const angT = (ui + 0.5) / cU;
          const fb = (vi + 0.5) / cV;
          cornerTotal++;
          if (
            evaluateStadiumSeatOccupancy({
              isMatchdayActive: true,
              isCorner: true,
              isGoalEnd: false,
              centerOut: false,
              uNorm: angT,
              vNorm: fb,
              frontBackRatio: fb,
              cornerAngT: angT,
              fillRatio: profile.cornerFill,
              fillStart: cfg.start,
              fillEnd: cfg.end,
              ui,
              vi,
            }).isOccupied
          ) {
            cornerOcc++;
          }
        }
      }
    }
  }

  const totalSeatsSampled = homeTotal + awayTotal + centerTotal + wingTotal + cornerTotal;
  const occupiedSeatsSampled = homeOcc + awayOcc + centerOcc + wingOcc + cornerOcc;

  return {
    overallFill: totalSeatsSampled > 0 ? occupiedSeatsSampled / totalSeatsSampled : 0,
    homeEndFill: homeTotal > 0 ? homeOcc / homeTotal : 0,
    awayEndFill: awayTotal > 0 ? awayOcc / awayTotal : 0,
    sidelineCenterFill: centerTotal > 0 ? centerOcc / centerTotal : 0,
    sidelineWingFill: wingTotal > 0 ? wingOcc / wingTotal : 0,
    cornerFill: cornerTotal > 0 ? cornerOcc / cornerTotal : 0,
    totalSeatsSampled,
    occupiedSeatsSampled,
  };
};

export type TacticalSystemKey =
  | 'Total Football'
  | 'Gegenpressing'
  | 'Tiki-Taka'
  | 'Direct Counter'
  | 'Defensive';

export const TACTICAL_SYSTEMS: Array<{
  key: TacticalSystemKey;
  shortLabel: string;
  formation: string;
  badge: string;
}> = [
  { key: 'Total Football', shortLabel: 'Total Football', formation: '3-2-4-1 Fluid', badge: 'Overload' },
  { key: 'Gegenpressing', shortLabel: 'Gegenpressing', formation: '4-2-3-1 High Press', badge: 'High Press' },
  { key: 'Tiki-Taka', shortLabel: 'Tiki-Taka', formation: '4-3-3 Triangles', badge: 'Possession' },
  { key: 'Direct Counter', shortLabel: 'Direct Counter', formation: '4-4-2 Wing Break', badge: 'Fast Break' },
  { key: 'Defensive', shortLabel: 'Defensive', formation: '5-4-1 Low Block', badge: 'Fortress' },
];

export const normalizeTacticalSystem = (
  raw?: string | { key?: string }
): TacticalSystemKey => {
  const str =
    typeof raw === 'string'
      ? raw
      : raw && typeof raw === 'object' && typeof raw.key === 'string'
      ? raw.key
      : 'Total Football';
  const s = str.trim().toLowerCase();
  if (s.includes('gegenpress') || s.includes('press')) return 'Gegenpressing';
  if (s.includes('tiki') || s.includes('possession')) return 'Tiki-Taka';
  if (s.includes('counter') || s.includes('direct') || s.includes('wing')) return 'Direct Counter';
  if (s.includes('defens') || s.includes('catenaccio') || s.includes('bus')) return 'Defensive';
  return 'Total Football';
};

export const getMatchPhaseForOutcome = (
  outcome: MatchdayOutcome | undefined,
  subTick: number,
  isLive: boolean
): MatchPhase => {
  if (!isLive) {
    // Smooth ambient matchday showcase cycle: Tactical Build-Up -> Counter/Press -> Shot on Goal -> Goal & Crowd Celebration
    const cycle = ((subTick % 12) + 12) % 12;
    if (cycle <= 3) return 'buildup';
    if (cycle <= 6) return 'counter';
    if (cycle <= 8) return 'shot';
    if (cycle <= 10) return 'goal';
    return 'setpiece';
  }
  if (!outcome) {
    const step = subTick % 4;
    return step === 0 ? 'buildup' : step === 1 ? 'counter' : step === 2 ? 'shot' : 'goal';
  }
  const totalGoals = Math.max(0, outcome.userGoals ?? 0) + Math.max(0, outcome.oppGoals ?? 0);
  if (totalGoals > 0) {
    const step = subTick % 4;
    if (step === 0) return 'buildup';
    if (step === 1) return 'counter';
    if (step === 2) return 'shot';
    return 'goal';
  }
  if (outcome.result === 'W') {
    return subTick % 3 === 0 ? 'buildup' : subTick % 3 === 1 ? 'shot' : 'goal';
  }
  if (outcome.result === 'D') {
    return subTick % 3 === 0 ? 'buildup' : subTick % 3 === 1 ? 'shot' : 'setpiece';
  }
  return subTick % 3 === 0 ? 'counter' : subTick % 3 === 1 ? 'shot' : 'setpiece';
};

export interface PitchPlayerNode {
  u: number;
  v: number;
  z: number;
  gk?: boolean;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  pose: 'normal' | 'arms_up' | 'shooting' | 'diving' | 'sprinting' | 'tackling';
  hasSpotlight?: boolean;
  celebratingWithCrowd?: boolean;
}

export interface PitchDuelRing {
  u: number;
  v: number;
  kind: '1v1' | 'save' | 'tackle' | 'penalty';
  label: string;
}

export interface ShotTrajectoryArc {
  fromU: number;
  fromV: number;
  fromZ: number;
  ctrlU: number;
  ctrlV: number;
  ctrlZ: number;
  toU: number;
  toV: number;
  toZ: number;
  speedKmh: number;
  xg: number;
  isGoal: boolean;
  label: string;
}

export interface TacticalPitchLink {
  fromU: number;
  fromV: number;
  toU: number;
  toV: number;
  kind: 'pass' | 'press' | 'run';
}

export type MatchTimeOfDay = 'day' | 'dusk' | 'night';

/** Cycles user lighting preset smoothly: Day -> Golden Hour (Dusk) -> Floodlit Night -> Day */
export const getNextMatchTimeOfDay = (current: MatchTimeOfDay): MatchTimeOfDay => {
  if (current === 'day') return 'dusk';
  if (current === 'dusk') return 'night';
  return 'day';
};

/**
 * Deterministically assigns 70% Daytime ('day') and 30% Nighttime ('night')
 * across matchdays and fixtures.
 */
export const computeMatchTimeOfDay = (
  matchday: number = 0,
  clubId: number | string = 1,
  oppId: number | string = 2
): MatchTimeOfDay => {
  const md = Math.max(0, Math.round(matchday || 0));
  const numClub =
    typeof clubId === 'number'
      ? clubId
      : String(clubId)
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const numOpp =
    typeof oppId === 'number'
      ? oppId
      : String(oppId)
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  // 10-slot deterministic schedule: slots 0..6 (70%) = 'day', slots 7..9 (30%) = 'night'
  // gcd(3, 10) = 1 guarantees every 10 consecutive matchdays have 7 daytime and 3 nighttime games
  const offset = md === 0 ? Math.abs(numClub + numOpp) % 5 : Math.abs(numClub) % 5;
  const bucket = Math.abs(md * 3 + offset) % 10;
  return bucket < 7 ? 'day' : 'night';
};

/**
 * Computes an irregular, non-periodic Day/Night schedule for live matchday simulation.
 * Mostly daytime with occasional floodlit night stretches (3–5 matchdays separated by
 * uneven 7–15 matchday intervals) so lighting transitions naturally every once in a while
 * rather than alternating on a rigid regular beat.
 */
export const computeLiveSimTimeOfDay = (
  matchday: number = 0,
  clubId: number | string = 1,
  seed: number | string = 1
): MatchTimeOfDay => {
  const md = Math.max(0, Math.round(matchday || 0));
  const numClub =
    typeof clubId === 'number'
      ? clubId
      : String(clubId)
          .split('')
          .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7);
  const numSeed =
    typeof seed === 'number'
      ? seed
      : String(seed)
          .split('')
          .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 13);

  const mix = (n: number): number => {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  };

  const baseSeed = ((Math.imul(numClub, 2654435761) ^ Math.imul(numSeed, 2246822519)) >>> 0);
  let cursor = 0;
  let isNight = false;
  for (let segIdx = 0; segIdx < 48; segIdx++) {
    const r = mix((baseSeed + Math.imul(segIdx, 1013904223)) >>> 0);
    const segLen = isNight
      ? 3 + Math.floor(r * 3) // 3..5 matchdays of floodlit night football
      : segIdx === 0
      ? 4 + Math.floor(r * 8) // initial daytime stretch: 4..11 matchdays
      : 7 + Math.floor(r * 9); // uneven daytime gaps: 7..15 matchdays
    if (md < cursor + segLen) {
      return isNight ? 'night' : 'day';
    }
    cursor += segLen;
    isNight = !isNight;
  }
  return 'day';
};

export interface LiveMatchChoreography {
  tacticKey: TacticalSystemKey;
  formationCode: string;
  phase: MatchPhase;
  phaseLabel: string;
  playPattern: string;
  headlineCallout: string;
  scoringSide: 'home' | 'away';
  homePlayers: PitchPlayerNode[];
  awayPlayers: PitchPlayerNode[];
  ball: { u: number; v: number; z: number; inNet?: boolean };
  shotTrajectory: ShotTrajectoryArc | null;
  tacticalLinks: TacticalPitchLink[];
  duelRing: PitchDuelRing | null;
  crowdCelebration: {
    level: 'normal' | 'excited' | 'goal_eruption';
    armsUpRatio: number;
    scarfUpRatio: number;
    focusEnd: 'home' | 'away' | 'both';
  };
}

const FORMATION_TEMPLATES: Record<
  TacticalSystemKey,
  {
    formationCode: string;
    home: Array<{ u: number; v: number; role: 'GK' | 'DEF' | 'MID' | 'FWD' }>;
    away: Array<{ u: number; v: number; role: 'GK' | 'DEF' | 'MID' | 'FWD' }>;
  }
> = {
  'Total Football': {
    formationCode: '3-2-4-1 Fluid Overload',
    home: [
      { u: -195, v: 0, role: 'GK' },
      { u: -136, v: -66, role: 'DEF' },
      { u: -146, v: 0, role: 'DEF' },
      { u: -136, v: 66, role: 'DEF' },
      { u: -64, v: -36, role: 'MID' },
      { u: -64, v: 36, role: 'MID' },
      { u: 24, v: -94, role: 'FWD' },
      { u: 34, v: -32, role: 'MID' },
      { u: 34, v: 32, role: 'MID' },
      { u: 24, v: 94, role: 'FWD' },
      { u: 96, v: 0, role: 'FWD' },
    ],
    away: [
      { u: 195, v: 0, role: 'GK' },
      { u: 146, v: -80, role: 'DEF' },
      { u: 156, v: -28, role: 'DEF' },
      { u: 156, v: 28, role: 'DEF' },
      { u: 146, v: 80, role: 'DEF' },
      { u: 84, v: -56, role: 'MID' },
      { u: 92, v: 0, role: 'MID' },
      { u: 84, v: 56, role: 'MID' },
      { u: 12, v: -66, role: 'FWD' },
      { u: -8, v: 0, role: 'FWD' },
      { u: 12, v: 66, role: 'FWD' },
    ],
  },
  Gegenpressing: {
    formationCode: '4-2-3-1 High Press',
    home: [
      { u: -192, v: 0, role: 'GK' },
      { u: -94, v: -92, role: 'DEF' },
      { u: -108, v: -32, role: 'DEF' },
      { u: -108, v: 32, role: 'DEF' },
      { u: -94, v: 92, role: 'DEF' },
      { u: -24, v: -40, role: 'MID' },
      { u: -24, v: 40, role: 'MID' },
      { u: 58, v: -84, role: 'FWD' },
      { u: 68, v: 0, role: 'MID' },
      { u: 58, v: 84, role: 'FWD' },
      { u: 124, v: 8, role: 'FWD' },
    ],
    away: [
      { u: 195, v: 0, role: 'GK' },
      { u: 152, v: -84, role: 'DEF' },
      { u: 162, v: -30, role: 'DEF' },
      { u: 162, v: 30, role: 'DEF' },
      { u: 152, v: 84, role: 'DEF' },
      { u: 104, v: -52, role: 'MID' },
      { u: 112, v: 0, role: 'MID' },
      { u: 104, v: 52, role: 'MID' },
      { u: 38, v: -64, role: 'FWD' },
      { u: 22, v: 0, role: 'FWD' },
      { u: 38, v: 64, role: 'FWD' },
    ],
  },
  'Tiki-Taka': {
    formationCode: '4-3-3 Possession Triangles',
    home: [
      { u: -194, v: 0, role: 'GK' },
      { u: -118, v: -78, role: 'DEF' },
      { u: -132, v: -26, role: 'DEF' },
      { u: -132, v: 26, role: 'DEF' },
      { u: -118, v: 78, role: 'DEF' },
      { u: -48, v: 0, role: 'MID' },
      { u: 4, v: -44, role: 'MID' },
      { u: 4, v: 44, role: 'MID' },
      { u: 62, v: -68, role: 'FWD' },
      { u: 54, v: 0, role: 'FWD' },
      { u: 62, v: 68, role: 'FWD' },
    ],
    away: [
      { u: 195, v: 0, role: 'GK' },
      { u: 140, v: -74, role: 'DEF' },
      { u: 148, v: -24, role: 'DEF' },
      { u: 148, v: 24, role: 'DEF' },
      { u: 140, v: 74, role: 'DEF' },
      { u: 78, v: -48, role: 'MID' },
      { u: 84, v: 0, role: 'MID' },
      { u: 78, v: 48, role: 'MID' },
      { u: 16, v: -56, role: 'FWD' },
      { u: 6, v: 0, role: 'FWD' },
      { u: 16, v: 56, role: 'FWD' },
    ],
  },
  'Direct Counter': {
    formationCode: '4-4-2 Wing Transition',
    home: [
      { u: -195, v: 0, role: 'GK' },
      { u: -154, v: -84, role: 'DEF' },
      { u: -162, v: -28, role: 'DEF' },
      { u: -162, v: 28, role: 'DEF' },
      { u: -154, v: 84, role: 'DEF' },
      { u: -42, v: -104, role: 'MID' },
      { u: -92, v: -30, role: 'MID' },
      { u: -92, v: 30, role: 'MID' },
      { u: -42, v: 104, role: 'MID' },
      { u: 74, v: -38, role: 'FWD' },
      { u: 82, v: 38, role: 'FWD' },
    ],
    away: [
      { u: 195, v: 0, role: 'GK' },
      { u: 118, v: -82, role: 'DEF' },
      { u: 128, v: -26, role: 'DEF' },
      { u: 128, v: 26, role: 'DEF' },
      { u: 118, v: 82, role: 'DEF' },
      { u: 34, v: -62, role: 'MID' },
      { u: 42, v: 0, role: 'MID' },
      { u: 34, v: 62, role: 'MID' },
      { u: -46, v: -66, role: 'FWD' },
      { u: -58, v: 0, role: 'FWD' },
      { u: -46, v: 66, role: 'FWD' },
    ],
  },
  Defensive: {
    formationCode: '5-4-1 Low-Block Fortress',
    home: [
      { u: -196, v: 0, role: 'GK' },
      { u: -162, v: -96, role: 'DEF' },
      { u: -172, v: -48, role: 'DEF' },
      { u: -176, v: 0, role: 'DEF' },
      { u: -172, v: 48, role: 'DEF' },
      { u: -162, v: 96, role: 'DEF' },
      { u: -112, v: -76, role: 'MID' },
      { u: -120, v: -24, role: 'MID' },
      { u: -120, v: 24, role: 'MID' },
      { u: -112, v: 76, role: 'MID' },
      { u: -12, v: 0, role: 'FWD' },
    ],
    away: [
      { u: 195, v: 0, role: 'GK' },
      { u: 96, v: -84, role: 'DEF' },
      { u: 108, v: -28, role: 'DEF' },
      { u: 108, v: 28, role: 'DEF' },
      { u: 96, v: 84, role: 'DEF' },
      { u: -14, v: -64, role: 'MID' },
      { u: -8, v: 0, role: 'MID' },
      { u: -14, v: 64, role: 'MID' },
      { u: -94, v: -58, role: 'FWD' },
      { u: -108, v: 0, role: 'FWD' },
      { u: -94, v: 58, role: 'FWD' },
    ],
  },
};

export interface ShootoutChoreographyState {
  active: boolean;
  taker: 'home' | 'away';
  scored: boolean | null;
  round: number;
  kickIndex: number;
}

/**
 * Pure choreography engine computing 11v11 tactical formations, diverse on-pitch play sequences
 * (Rondo triangles, Wing overlaps, Diagonal switches, Through-balls, High-press traps,
 * Corner & Free-kick routines, Driven/Curled shots, Penalty Shootouts, and Calm crowd + player celebrations).
 */
export const computeLiveMatchChoreography = (params: {
  tactic?: string;
  phase: MatchPhase;
  tick: number;
  isLive?: boolean;
  outcome?: MatchdayOutcome;
  shootout?: ShootoutChoreographyState | null;
}): LiveMatchChoreography => {
  const tacticKey = normalizeTacticalSystem(params.tactic);
  const tpl = FORMATION_TEMPLATES[tacticKey];
  const t = ((params.tick % 24) + 24) % 24;
  const mdShift = params.outcome?.matchday ? params.outcome.matchday % 3 : 0;
  const subPattern = t % 4;
  const cycleBlock = Math.floor(t / 4) % 6;
  // Smooth continuous sinusoidal team-block progression & lateral ball-side shift
  const angle = (t / 24) * Math.PI * 2;
  const waveU = Math.sin(angle) * 14;
  const waveV = Math.cos(angle) * 10;

  const scoringSide: 'home' | 'away' =
    params.outcome && params.outcome.userGoals === 0 && params.outcome.oppGoals > 0 ? 'away' : 'home';

  const effectivePhase: MatchPhase = params.phase === 'idle' ? 'buildup' : params.phase;

  // Dedicated 3D Penalty Shootout choreography inside the live stadium bowl
  if (params.shootout?.active) {
    const so = params.shootout;
    const isHomeTaker = so.taker === 'home';
    const cornerSign = (so.round + so.kickIndex) % 2 === 0 ? -1 : 1;
    const targetV = cornerSign * 14;
    const keeperDiveV = so.scored === null ? 0 : so.scored ? -cornerSign * 12 : targetV;

    // Outfield players line up shoulder-to-shoulder across the halfway line (authentic FIFA shootout formation)
    const homePlayers: PitchPlayerNode[] = tpl.home.map((p, idx) => {
      if (p.role === 'GK') {
        if (!isHomeTaker) {
          return {
            u: 196,
            v: keeperDiveV,
            z: so.scored === null ? 0 : 1.4,
            gk: true,
            role: 'GK',
            pose: so.scored === null ? 'normal' : 'diving',
            hasSpotlight: so.scored === false,
          };
        }
        return { u: 126, v: -56, z: 0, gk: true, role: 'GK', pose: 'normal' };
      }
      if (isHomeTaker && idx === 10) {
        return {
          u: 160,
          v: 0,
          z: so.scored ? 0.8 : 0.3,
          role: 'FWD',
          pose: so.scored ? 'arms_up' : so.scored === false ? 'normal' : 'shooting',
          hasSpotlight: true,
          celebratingWithCrowd: so.scored === true,
        };
      }
      const lineIdx = idx - 1;
      return {
        u: -10 + (lineIdx % 2) * 4,
        v: -62 + lineIdx * 13.5,
        z: 0,
        role: p.role,
        pose: so.scored === true && isHomeTaker ? 'arms_up' : 'normal',
      };
    });

    const awayPlayers: PitchPlayerNode[] = tpl.away.map((p, idx) => {
      if (p.role === 'GK') {
        if (isHomeTaker) {
          return {
            u: 196,
            v: keeperDiveV,
            z: so.scored === null ? 0 : 1.4,
            gk: true,
            role: 'GK',
            pose: so.scored === null ? 'normal' : 'diving',
            hasSpotlight: so.scored === false,
          };
        }
        return { u: 126, v: 56, z: 0, gk: true, role: 'GK', pose: 'normal' };
      }
      if (!isHomeTaker && idx === 10) {
        return {
          u: 160,
          v: 0,
          z: so.scored ? 0.8 : 0.3,
          role: 'FWD',
          pose: so.scored ? 'arms_up' : so.scored === false ? 'normal' : 'shooting',
          hasSpotlight: true,
          celebratingWithCrowd: so.scored === true,
        };
      }
      const lineIdx = idx - 1;
      return {
        u: 10 - (lineIdx % 2) * 4,
        v: -62 + lineIdx * 13.5,
        z: 0,
        role: p.role,
        pose: so.scored === true && !isHomeTaker ? 'arms_up' : 'normal',
      };
    });

    const ball =
      so.scored === null
        ? { u: 163, v: 0, z: 0.6, inNet: false }
        : so.scored
        ? { u: 201, v: targetV, z: 3.6, inNet: true }
        : { u: 193, v: targetV, z: 2.2, inNet: false };

    const shotTrajectory: ShotTrajectoryArc | null =
      so.scored === null
        ? null
        : {
            fromU: 160,
            fromV: 0,
            fromZ: 0.7,
            ctrlU: 180,
            ctrlV: targetV * 0.55,
            ctrlZ: so.scored ? 5.2 : 3.4,
            toU: so.scored ? 201 : 194,
            toV: targetV,
            toZ: so.scored ? 4.4 : 2.6,
            speedKmh: so.scored ? 109 : 96,
            xg: 0.76,
            isGoal: so.scored,
            label: so.scored ? 'PENALTY SCORED!' : 'SAVED!',
          };

    const duelRing: PitchDuelRing =
      so.scored === false
        ? { u: 194, v: targetV, kind: 'save', label: 'GK Shootout Save' }
        : { u: 178, v: 0, kind: 'penalty', label: `Round ${so.round} · Spot Kick` };

    return {
      tacticKey,
      formationCode: tpl.formationCode,
      phase: so.scored ? 'goal' : 'setpiece',
      phaseLabel: `Penalty Shootout · Round ${so.round}`,
      playPattern: 'FIFA Penalty Shootout',
      headlineCallout:
        so.scored === null
          ? `Round ${so.round} · Taker steps up to the 12-yard spot`
          : so.scored
          ? `Round ${so.round} · Clinical finish from the spot!`
          : `Round ${so.round} · Goalkeeper denies the spot kick!`,
      scoringSide: isHomeTaker ? 'home' : 'away',
      homePlayers,
      awayPlayers,
      ball,
      shotTrajectory,
      tacticalLinks: [],
      duelRing,
      crowdCelebration: so.scored
        ? {
            level: 'goal_eruption',
            armsUpRatio: 0.76,
            scarfUpRatio: 0.6,
            focusEnd: isHomeTaker ? 'home' : 'away',
          }
        : {
            level: 'excited',
            armsUpRatio: 0.56,
            scarfUpRatio: 0.45,
            focusEnd: 'both',
          },
    };
  }

  // Cohesive team-block longitudinal shift so lines move together realistically
  const phaseShift =
    effectivePhase === 'goal'
      ? 28
      : effectivePhase === 'shot'
      ? 22
      : effectivePhase === 'setpiece'
      ? 24
      : effectivePhase === 'counter'
      ? 18
      : waveU;

  const homePlayers: PitchPlayerNode[] = tpl.home.map((p, idx) => {
    if (p.role === 'GK') {
      const gkSwayV = Math.sin(angle + 0.5) * 4;
      const gkStepU = effectivePhase === 'buildup' ? 6 : 2;
      return {
        u: p.u + gkStepU,
        v: p.v + gkSwayV,
        z: 0,
        gk: true,
        role: 'GK',
        pose: effectivePhase === 'goal' && scoringSide === 'home' ? 'arms_up' : 'normal',
      };
    }
    const roleMult = p.role === 'DEF' ? 0.42 : p.role === 'MID' ? 0.72 : 0.95;
    const strideU = Math.sin(angle + idx * 0.65) * 6.5;
    const strideV = Math.cos(angle + idx * 0.85) * 5.2;
    return {
      u: Math.max(-188, Math.min(186, p.u + phaseShift * roleMult + strideU)),
      v: Math.max(-120, Math.min(120, p.v + waveV * 0.45 + strideV)),
      z: 0,
      role: p.role,
      pose: effectivePhase === 'counter' && p.role === 'FWD' ? 'sprinting' : 'normal',
    };
  });

  const awayPlayers: PitchPlayerNode[] = tpl.away.map((p, idx) => {
    if (p.role === 'GK') {
      const gkSwayV = Math.cos(angle) * 4.5;
      return {
        u: p.u - 2,
        v: p.v + gkSwayV,
        z: 0,
        gk: true,
        role: 'GK',
        pose: 'normal',
      };
    }
    const roleMult = p.role === 'DEF' ? 0.38 : p.role === 'MID' ? 0.64 : 0.82;
    const strideU = Math.cos(angle + idx * 0.7) * 5.5;
    const strideV = Math.sin(angle + idx * 0.8) * 4.8;
    return {
      u: Math.max(-186, Math.min(188, p.u + phaseShift * 0.5 * roleMult + strideU)),
      v: Math.max(-120, Math.min(120, p.v + waveV * 0.38 + strideV)),
      z: 0,
      role: p.role,
      pose: 'normal',
    };
  });

  let ball = { u: homePlayers[7].u + 5, v: homePlayers[7].v, z: 1.2, inNet: false };
  let shotTrajectory: ShotTrajectoryArc | null = null;
  const tacticalLinks: TacticalPitchLink[] = [];
  let duelRing: PitchDuelRing | null = null;
  let phaseLabel = 'Tactical Build-Up';
  let playPattern = 'Midfield Rondo';
  let headlineCallout = `${tacticKey} (${tpl.formationCode}) · Fluid positional progression`;

  if (effectivePhase === 'buildup') {
    const buildupMode = (subPattern + (cycleBlock >= 3 ? 4 : 0)) % 8;
    if (buildupMode === 0) {
      playPattern = 'Midfield Rondo';
      phaseLabel = `${tacticKey} · Midfield Rondo`;
      headlineCallout = `${tacticKey} · Central midfield rondo & third-man circulation`;
      const cIdx = 5;
      const tA = 7;
      const tB = 8;
      homePlayers[cIdx].hasSpotlight = true;
      homePlayers[tA].hasSpotlight = true;
      homePlayers[tB].hasSpotlight = true;
      ball = {
        u: homePlayers[cIdx].u * 0.4 + homePlayers[tA].u * 0.6,
        v: homePlayers[cIdx].v * 0.4 + homePlayers[tA].v * 0.6,
        z: 1.2,
        inNet: false,
      };
      tacticalLinks.push(
        { fromU: homePlayers[cIdx].u, fromV: homePlayers[cIdx].v, toU: homePlayers[tA].u, toV: homePlayers[tA].v, kind: 'pass' },
        { fromU: homePlayers[tA].u, fromV: homePlayers[tA].v, toU: homePlayers[tB].u, toV: homePlayers[tB].v, kind: 'pass' }
      );
    } else if (buildupMode === 1) {
      playPattern = 'Wing 1v1 Isolation';
      phaseLabel = 'Wing 1v1 Isolation';
      headlineCallout = `${tacticKey} · Winger isolates the full-back 1v1 down the left touchline`;
      homePlayers[1] = {
        ...homePlayers[1],
        u: Math.min(148, homePlayers[1].u + 24),
        v: Math.max(-116, homePlayers[1].v - 14),
        pose: 'sprinting',
      };
      homePlayers[6] = {
        ...homePlayers[6],
        u: 126,
        v: -98,
        z: 0,
        pose: 'sprinting',
        hasSpotlight: true,
      };
      awayPlayers[1] = {
        ...awayPlayers[1],
        u: 138,
        v: -92,
        z: 0,
        pose: 'sprinting',
        hasSpotlight: true,
      };
      ball = { u: 130, v: -96, z: 1.2, inNet: false };
      duelRing = { u: 132, v: -95, kind: '1v1', label: '1v1 · Wing Duel' };
      tacticalLinks.push(
        { fromU: homePlayers[7].u, fromV: homePlayers[7].v, toU: homePlayers[6].u, toV: homePlayers[6].v, kind: 'pass' },
        { fromU: homePlayers[6].u, fromV: homePlayers[6].v, toU: homePlayers[10].u + 16, toV: homePlayers[10].v - 6, kind: 'run' }
      );
    } else if (buildupMode === 2) {
      playPattern = 'Diagonal Switch';
      phaseLabel = 'Diagonal Switch';
      headlineCallout = `${tacticKey} · Sweeping cross-field switch into the right channel`;
      homePlayers[8] = {
        ...homePlayers[8],
        u: Math.min(165, homePlayers[8].u + 12),
        hasSpotlight: true,
      };
      homePlayers[9] = {
        ...homePlayers[9],
        u: Math.min(172, homePlayers[9].u + 22),
        v: Math.min(116, homePlayers[9].v + 8),
        pose: 'sprinting',
        hasSpotlight: true,
      };
      ball = {
        u: (homePlayers[8].u + homePlayers[9].u) * 0.5,
        v: (homePlayers[8].v + homePlayers[9].v) * 0.5,
        z: 3.4,
        inNet: false,
      };
      tacticalLinks.push(
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: homePlayers[9].u, toV: homePlayers[9].v, kind: 'pass' },
        { fromU: homePlayers[9].u, fromV: homePlayers[9].v, toU: homePlayers[10].u, toV: homePlayers[10].v, kind: 'run' }
      );
    } else if (buildupMode === 3) {
      playPattern = 'Through-Ball Split';
      phaseLabel = 'Through-Ball Split';
      headlineCallout = `${tacticKey} · Incisive pass splits the centre-backs into the box`;
      homePlayers[8] = {
        ...homePlayers[8],
        u: Math.min(144, homePlayers[8].u + 16),
        hasSpotlight: true,
      };
      homePlayers[10] = {
        ...homePlayers[10],
        u: Math.min(168, homePlayers[10].u + 28),
        pose: 'sprinting',
        hasSpotlight: true,
      };
      ball = {
        u: homePlayers[8].u * 0.35 + homePlayers[10].u * 0.65,
        v: homePlayers[8].v * 0.35 + homePlayers[10].v * 0.65,
        z: 1.2,
        inNet: false,
      };
      tacticalLinks.push(
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: homePlayers[10].u, toV: homePlayers[10].v, kind: 'pass' }
      );
    } else if (buildupMode === 4) {
      playPattern = '1v1 Breakaway vs Keeper';
      phaseLabel = '1v1 Breakaway';
      headlineCallout = `${tacticKey} · Striker springs the offside trap 1v1 against the goalkeeper!`;
      homePlayers[10] = { ...homePlayers[10], u: 158, v: -8, z: 0, pose: 'sprinting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 179, v: -5, z: 0, gk: true, role: 'GK', pose: 'sprinting', hasSpotlight: true };
      awayPlayers[2] = { ...awayPlayers[2], u: 132, v: -20, z: 0, pose: 'sprinting' };
      awayPlayers[3] = { ...awayPlayers[3], u: 128, v: 18, z: 0, pose: 'sprinting' };
      ball = { u: 164, v: -7, z: 1.2, inNet: false };
      duelRing = { u: 169, v: -6, kind: '1v1', label: '1v1 · Striker vs GK' };
      tacticalLinks.push(
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: 158, toV: -8, kind: 'pass' },
        { fromU: 158, fromV: -8, toU: 192, toV: -4, kind: 'run' }
      );
    } else if (buildupMode === 5) {
      playPattern = '1v1 Recovery Tackle';
      phaseLabel = '1v1 Recovery Tackle';
      headlineCallout = `Opponent pushes forward — centre-back times a sliding 1v1 tackle!`;
      awayPlayers[9] = { ...awayPlayers[9], u: -112, v: 14, z: 0, pose: 'sprinting', hasSpotlight: true };
      homePlayers[2] = { ...homePlayers[2], u: -120, v: 10, z: 0, pose: 'tackling', hasSpotlight: true };
      homePlayers[0] = { ...homePlayers[0], u: -190, v: 6, z: 0, gk: true, role: 'GK', pose: 'normal' };
      ball = { u: -116, v: 12, z: 1.4, inNet: false };
      duelRing = { u: -116, v: 12, kind: 'tackle', label: '1v1 · Sliding Tackle' };
      tacticalLinks.push(
        { fromU: awayPlayers[6].u, fromV: awayPlayers[6].v, toU: -112, toV: 14, kind: 'pass' },
        { fromU: -120, fromV: 10, toU: -112, toV: 14, kind: 'press' }
      );
    } else if (buildupMode === 6) {
      playPattern = 'Byline Cutback';
      phaseLabel = 'Byline Cutback';
      headlineCallout = `${tacticKey} · Right winger beats the marker & squares a cutback to the penalty spot`;
      homePlayers[9] = { ...homePlayers[9], u: 178, v: 82, z: 0, pose: 'sprinting', hasSpotlight: true };
      awayPlayers[4] = { ...awayPlayers[4], u: 172, v: 92, z: 0, pose: 'tackling' };
      homePlayers[10] = { ...homePlayers[10], u: 162, v: 6, z: 0, pose: 'sprinting', hasSpotlight: true };
      ball = { u: 171, v: 46, z: 1.2, inNet: false };
      duelRing = { u: 175, v: 86, kind: '1v1', label: '1v1 · Byline Beat' };
      tacticalLinks.push(
        { fromU: 178, fromV: 82, toU: 162, toV: 6, kind: 'pass' },
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: 154, toV: -14, kind: 'run' }
      );
    } else {
      playPattern = 'Midfield 1v1 Dribble';
      phaseLabel = 'Central 1v1 Dribble';
      headlineCallout = `${tacticKey} · Playmaker glides past a press challenge in midfield`;
      homePlayers[8] = { ...homePlayers[8], u: 44, v: 14, z: 0, pose: 'sprinting', hasSpotlight: true };
      awayPlayers[6] = { ...awayPlayers[6], u: 52, v: 18, z: 0, pose: 'tackling', hasSpotlight: true };
      ball = { u: 48, v: 15, z: 1.2, inNet: false };
      duelRing = { u: 48, v: 16, kind: '1v1', label: '1v1 · Midfield Duel' };
      tacticalLinks.push(
        { fromU: 44, fromV: 14, toU: homePlayers[10].u, toV: homePlayers[10].v, kind: 'run' }
      );
    }
  } else if (effectivePhase === 'counter') {
    const counterMode = (subPattern + mdShift) % 4;
    if (counterMode === 0) {
      playPattern = '1v1 Breakaway vs Keeper';
      phaseLabel = '1v1 Breakaway';
      headlineCallout = `${tacticKey} · Lightning counter sends the striker 1v1 with the goalkeeper!`;
      homePlayers[10] = { ...homePlayers[10], u: 156, v: 8, z: 0, pose: 'sprinting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 181, v: 5, z: 0, gk: true, role: 'GK', pose: 'sprinting', hasSpotlight: true };
      awayPlayers[2] = { ...awayPlayers[2], u: 130, v: -12, z: 0, pose: 'sprinting' };
      ball = { u: 163, v: 7, z: 1.2, inNet: false };
      duelRing = { u: 169, v: 6, kind: '1v1', label: '1v1 · Striker vs GK' };
      tacticalLinks.push(
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: 156, toV: 8, kind: 'pass' },
        { fromU: 156, fromV: 8, toU: 192, toV: 4, kind: 'run' }
      );
    } else if (counterMode === 1) {
      playPattern = 'Wing 1v1 & Cutback';
      phaseLabel = 'Wing 1v1 Counter';
      headlineCallout = `${tacticKey} · Rapid wing 1v1 isolation racing toward the byline`;
      homePlayers[9] = { ...homePlayers[9], u: 168, v: 84, z: 0, pose: 'sprinting', hasSpotlight: true };
      awayPlayers[4] = { ...awayPlayers[4], u: 176, v: 78, z: 0, pose: 'sprinting', hasSpotlight: true };
      homePlayers[10] = { ...homePlayers[10], u: 160, v: 10, z: 0, pose: 'sprinting', hasSpotlight: true };
      ball = { u: 171, v: 80, z: 1.2, inNet: false };
      duelRing = { u: 172, v: 81, kind: '1v1', label: '1v1 · Flank Sprint' };
      tacticalLinks.push(
        { fromU: 168, fromV: 84, toU: 160, toV: 10, kind: 'pass' }
      );
    } else if (counterMode === 2) {
      playPattern = 'Away 1v1 Counter & Tackle';
      phaseLabel = 'Last-Ditch 1v1 Tackle';
      headlineCallout = `Away counter-attack! Defender slides in for a crucial 1v1 recovery challenge`;
      awayPlayers[9] = { ...awayPlayers[9], u: -134, v: -14, z: 0, pose: 'sprinting', hasSpotlight: true };
      homePlayers[2] = { ...homePlayers[2], u: -142, v: -10, z: 0, pose: 'tackling', hasSpotlight: true };
      homePlayers[0] = { ...homePlayers[0], u: -184, v: -8, z: 0, gk: true, role: 'GK', pose: 'sprinting' };
      ball = { u: -138, v: -12, z: 1.5, inNet: false };
      duelRing = { u: -138, v: -12, kind: 'tackle', label: '1v1 · Last-Ditch Tackle' };
      tacticalLinks.push(
        { fromU: awayPlayers[8].u, fromV: awayPlayers[8].v, toU: -134, toV: -14, kind: 'pass' },
        { fromU: -142, fromV: -10, toU: -134, toV: -14, kind: 'press' }
      );
    } else {
      playPattern = 'High-Press Trap';
      phaseLabel = tacticKey === 'Gegenpressing' ? 'Gegenpress Trap' : 'High-Press Turnover';
      headlineCallout = `${tacticKey} · Coordinated press wins possession in the attacking half`;
      homePlayers[10] = { ...homePlayers[10], u: Math.min(172, homePlayers[10].u + 18), pose: 'sprinting', hasSpotlight: true };
      homePlayers[8] = { ...homePlayers[8], u: Math.min(158, homePlayers[8].u + 16), pose: 'sprinting', hasSpotlight: true };
      homePlayers[6] = { ...homePlayers[6], u: Math.min(162, homePlayers[6].u + 16), pose: 'sprinting', hasSpotlight: true };
      ball = { u: homePlayers[8].u + 8, v: homePlayers[8].v - 4, z: 1.2, inNet: false };
      tacticalLinks.push(
        { fromU: homePlayers[6].u, fromV: homePlayers[6].v, toU: homePlayers[8].u + 8, toV: homePlayers[8].v - 4, kind: 'press' },
        { fromU: homePlayers[8].u, fromV: homePlayers[8].v, toU: homePlayers[10].u, toV: homePlayers[10].v, kind: 'pass' }
      );
    }
  } else if (effectivePhase === 'setpiece') {
    const setpieceMode = t % 3;
    if (setpieceMode === 0) {
      playPattern = 'Corner Kick Overload';
      phaseLabel = 'Corner Kick Delivery';
      headlineCallout = `${tacticKey} · Inswinging corner delivery into the crowded 6-yard box`;
      homePlayers[6] = { ...homePlayers[6], u: 198, v: -122, z: 0, hasSpotlight: true };
      homePlayers[10] = { ...homePlayers[10], u: 176, v: -6, z: 1.8, hasSpotlight: true };
      homePlayers[9] = { ...homePlayers[9], u: 170, v: 20, z: 1.2, hasSpotlight: true };
      homePlayers[2] = { ...homePlayers[2], u: 174, v: -20, z: 1.2 };
      ball = { u: 184, v: -42, z: 8, inNet: false };
      shotTrajectory = {
        fromU: 198,
        fromV: -122,
        fromZ: 0.5,
        ctrlU: 192,
        ctrlV: -54,
        ctrlZ: 14,
        toU: 178,
        toV: -4,
        toZ: 5.5,
        speedKmh: 92,
        xg: 0.36,
        isGoal: false,
        label: 'CORNER · 92 km/h',
      };
    } else if (setpieceMode === 1) {
      playPattern = 'Direct Free-Kick & Wall';
      phaseLabel = 'Direct Free-Kick';
      headlineCallout = `${tacticKey} · Curled free-kick whipped over a 3-man defensive wall`;
      homePlayers[8] = { ...homePlayers[8], u: 132, v: -22, z: 0.5, pose: 'shooting', hasSpotlight: true };
      homePlayers[10] = { ...homePlayers[10], u: 164, v: 20, z: 0.5, hasSpotlight: true };
      // 3-man defensive wall lined up between taker and goal
      awayPlayers[5] = { ...awayPlayers[5], u: 158, v: -22, z: 0.4, pose: 'normal' };
      awayPlayers[6] = { ...awayPlayers[6], u: 158, v: -14, z: 0.4, pose: 'normal' };
      awayPlayers[7] = { ...awayPlayers[7], u: 158, v: -6, z: 0.4, pose: 'normal' };
      awayPlayers[0] = { ...awayPlayers[0], u: 195, v: -10, z: 1.5, gk: true, role: 'GK', pose: 'diving' };
      ball = { u: 166, v: -16, z: 7.5, inNet: false };
      shotTrajectory = {
        fromU: 132,
        fromV: -22,
        fromZ: 1.0,
        ctrlU: 164,
        ctrlV: -18,
        ctrlZ: 12,
        toU: 196,
        toV: -12,
        toZ: 5.5,
        speedKmh: 102,
        xg: 0.29,
        isGoal: false,
        label: 'FREE-KICK · 102 km/h',
      };
    } else {
      playPattern = '1v1 Penalty Kick';
      phaseLabel = '1v1 Penalty Showdown';
      headlineCallout = `Penalty awarded! Striker steps up 1v1 from 12 yards against the goalkeeper`;
      // Arrange players outside the penalty arc (u <= 132) while taker stands on the spot (u=162, v=0)
      homePlayers.forEach((hp, idx) => {
        if (idx !== 0 && idx !== 10) {
          hp.u = Math.min(130, Math.max(88, hp.u));
        }
      });
      awayPlayers.forEach((ap, idx) => {
        if (idx !== 0) {
          ap.u = Math.min(132, Math.max(114, ap.u - 24));
        }
      });
      homePlayers[10] = { ...homePlayers[10], u: 160, v: 0, z: 0.4, pose: 'shooting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 196, v: 4, z: 1.2, gk: true, role: 'GK', pose: 'diving', hasSpotlight: true };
      ball = { u: 184, v: -9, z: 3.5, inNet: false };
      duelRing = { u: 178, v: 0, kind: 'penalty', label: '1v1 · Penalty Kick' };
      shotTrajectory = {
        fromU: 160,
        fromV: 0,
        fromZ: 0.8,
        ctrlU: 178,
        ctrlV: -6,
        ctrlZ: 4.5,
        toU: 196,
        toV: -12,
        toZ: 3.8,
        speedKmh: 106,
        xg: 0.78,
        isGoal: false,
        label: 'PENALTY · 106 km/h',
      };
    }
  } else if (effectivePhase === 'shot') {
    const shotMode = (subPattern + mdShift) % 4;
    if (shotMode === 0) {
      playPattern = '1v1 Chip vs Keeper';
      phaseLabel = '1v1 Chip Finish';
      headlineCallout = `${tacticKey} · Clean 1v1 breakaway — dinked chip lofted over the rushing keeper!`;
      homePlayers[10] = { ...homePlayers[10], u: 162, v: -6, z: 0.6, pose: 'shooting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 182, v: -4, z: 1.5, gk: true, role: 'GK', pose: 'diving', hasSpotlight: true };
      ball = { u: 186, v: -2, z: 9.5, inNet: false };
      duelRing = { u: 173, v: -5, kind: '1v1', label: '1v1 · Chip vs GK' };
      shotTrajectory = {
        fromU: 162,
        fromV: -6,
        fromZ: 1.0,
        ctrlU: 180,
        ctrlV: -4,
        ctrlZ: 14.5,
        toU: 196,
        toV: 2,
        toZ: 4.2,
        speedKmh: 76,
        xg: 0.58,
        isGoal: false,
        label: '1v1 CHIP · 76 km/h',
      };
    } else if (shotMode === 1) {
      playPattern = 'Curled Finesse Shot';
      phaseLabel = 'Curled Finesse Shot';
      headlineCallout = `${tacticKey} · Curled strike whipped toward the far top corner`;
      homePlayers[10] = { ...homePlayers[10], u: 142, v: -24, z: 0.5, pose: 'shooting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 195, v: 10, z: 2.0, gk: true, role: 'GK', pose: 'diving' };
      ball = { u: 190, v: 14, z: 5.0, inNet: false };
      shotTrajectory = {
        fromU: 142,
        fromV: -24,
        fromZ: 1.2,
        ctrlU: 170,
        ctrlV: -14,
        ctrlZ: 11,
        toU: 196,
        toV: 14,
        toZ: 5.2,
        speedKmh: 98,
        xg: 0.44,
        isGoal: false,
        label: 'FINESSE · 98 km/h',
      };
    } else if (shotMode === 2) {
      playPattern = 'Driven Strike & Save';
      phaseLabel = 'Driven Shot · GK Save';
      headlineCallout = `${tacticKey} · Ferocious low strike parried at full stretch by the keeper!`;
      homePlayers[10] = { ...homePlayers[10], u: 152, v: 14, z: 0.5, pose: 'shooting', hasSpotlight: true };
      awayPlayers[0] = { ...awayPlayers[0], u: 195, v: -10, z: 2.0, gk: true, role: 'GK', pose: 'diving', hasSpotlight: true };
      ball = { u: 191, v: -13, z: 3.8, inNet: false };
      duelRing = { u: 193, v: -11, kind: 'save', label: 'GK Diving Save' };
      shotTrajectory = {
        fromU: 152,
        fromV: 14,
        fromZ: 1.2,
        ctrlU: 174,
        ctrlV: 1,
        ctrlZ: 7.5,
        toU: 196,
        toV: -13,
        toZ: 4.0,
        speedKmh: 111,
        xg: 0.48,
        isGoal: false,
        label: 'SHOT · 111 km/h',
      };
    } else {
      playPattern = 'Away 1v1 & Home GK Save';
      phaseLabel = '1v1 Home GK Save!';
      headlineCallout = `Opponent breaks 1v1 — your goalkeeper dives full stretch to deny them!`;
      awayPlayers[9] = { ...awayPlayers[9], u: -158, v: 10, z: 0.5, pose: 'shooting', hasSpotlight: true };
      homePlayers[0] = { ...homePlayers[0], u: -188, v: -7, z: 2.0, gk: true, role: 'GK', pose: 'diving', hasSpotlight: true };
      ball = { u: -190, v: -10, z: 4.0, inNet: false };
      duelRing = { u: -188, v: -8, kind: 'save', label: '1v1 · Big GK Save' };
      shotTrajectory = {
        fromU: -158,
        fromV: 10,
        fromZ: 1.1,
        ctrlU: -176,
        ctrlV: 0,
        ctrlZ: 7.5,
        toU: -195,
        toV: -11,
        toZ: 4.2,
        speedKmh: 104,
        xg: 0.51,
        isGoal: false,
        label: 'SAVE · 104 km/h',
      };
    }
  } else if (effectivePhase === 'goal') {
    playPattern = 'Goal Celebration';
    const goalStyle = (t + mdShift) % 3;
    phaseLabel =
      goalStyle === 0
        ? '1v1 Breakaway GOAL!'
        : goalStyle === 1
        ? 'Top-Corner GOAL!'
        : 'Far-Post Header GOAL!';
    if (scoringSide === 'home') {
      headlineCallout =
        goalStyle === 0
          ? `GOAL! Striker rounds the keeper 1v1 and slots it home!`
          : goalStyle === 1
          ? `GOAL! Unstoppable ${tacticKey} curler into the top corner!`
          : `GOAL! Towering far-post header sparks wild celebrations!`;
      ball = { u: 203, v: goalStyle === 1 ? 10 : -8, z: 1.5, inNet: true };
      shotTrajectory = {
        fromU: goalStyle === 0 ? 166 : goalStyle === 1 ? 146 : 176,
        fromV: goalStyle === 0 ? -4 : goalStyle === 1 ? -16 : 22,
        fromZ: goalStyle === 2 ? 4.2 : 1.2,
        ctrlU: goalStyle === 0 ? 186 : 178,
        ctrlV: goalStyle === 1 ? -2 : 2,
        ctrlZ: goalStyle === 2 ? 7.5 : 8.5,
        toU: 203,
        toV: goalStyle === 1 ? 10 : -8,
        toZ: 2.0,
        speedKmh: goalStyle === 2 ? 84 : 110,
        xg: 0.68,
        isGoal: true,
        label: 'GOAL!',
      };
      homePlayers[10] = {
        ...homePlayers[10],
        u: 168,
        v: 46,
        z: 1.0,
        pose: 'arms_up',
        hasSpotlight: true,
        celebratingWithCrowd: true,
      };
      homePlayers[9] = {
        ...homePlayers[9],
        u: 154,
        v: 58,
        z: 1.0,
        pose: 'arms_up',
        hasSpotlight: true,
        celebratingWithCrowd: true,
      };
      homePlayers[8] = {
        ...homePlayers[8],
        u: 146,
        v: 32,
        z: 0.8,
        pose: 'arms_up',
        hasSpotlight: true,
        celebratingWithCrowd: true,
      };
      homePlayers[6] = {
        ...homePlayers[6],
        u: 140,
        v: 18,
        z: 0.8,
        pose: 'arms_up',
        hasSpotlight: true,
        celebratingWithCrowd: true,
      };
      homePlayers[7] = {
        ...homePlayers[7],
        pose: 'arms_up',
      };
    } else {
      headlineCallout = `AWAY GOAL! Clinical counter-attack finds the net!`;
      ball = { u: -203, v: 8, z: 1.5, inNet: true };
      shotTrajectory = {
        fromU: -150,
        fromV: -12,
        fromZ: 1.2,
        ctrlU: -178,
        ctrlV: -2,
        ctrlZ: 8,
        toU: -203,
        toV: 8,
        toZ: 2.0,
        speedKmh: 106,
        xg: 0.52,
        isGoal: true,
        label: 'AWAY GOAL!',
      };
      awayPlayers[9] = { ...awayPlayers[9], u: -164, v: -48, z: 1.0, pose: 'arms_up', hasSpotlight: true, celebratingWithCrowd: true };
      awayPlayers[10] = { ...awayPlayers[10], u: -150, v: -60, z: 1.0, pose: 'arms_up', hasSpotlight: true, celebratingWithCrowd: true };
    }
  }

  const crowdCelebration =
    effectivePhase === 'goal'
      ? {
          level: 'goal_eruption' as const,
          armsUpRatio: 0.72,
          scarfUpRatio: 0.56,
          focusEnd: scoringSide,
        }
      : effectivePhase === 'shot' || effectivePhase === 'setpiece' || duelRing !== null
      ? {
          level: 'excited' as const,
          armsUpRatio: 0.48,
          scarfUpRatio: 0.40,
          focusEnd: 'both' as const,
        }
      : {
          level: 'normal' as const,
          armsUpRatio: 0.28,
          scarfUpRatio: 0.26,
          focusEnd: 'both' as const,
        };

  return {
    tacticKey,
    formationCode: tpl.formationCode,
    phase: effectivePhase,
    phaseLabel,
    playPattern,
    headlineCallout,
    scoringSide,
    homePlayers,
    awayPlayers,
    ball,
    shotTrajectory,
    tacticalLinks,
    duelRing,
    crowdCelebration,
  };
};

const deterministicHash = (seed: string): number => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
};

/**
 * Computes deterministic, live-updating division standings for any matchday progress step.
 * Delegates to the single unified `standingsEngine` so MD 0, MD 17, and MD 34 match
 * `pendingSeasonState`, `LeagueTableModal`, `seasonStandingsArchive`, and `SeasonFinishModal` 100%.
 */
export const buildLiveStandingsSnapshot = (
  state: GameState,
  clubsDb: Club[],
  playedMatchdays: number,
  latestOutcome?: MatchdayOutcome
): LiveStandingsRow[] => {
  const country = state.club.country || 'GER';
  const tier = state.club.tier || 1;
  const totalMds = state.pendingSeasonState?.totalMatchdays || 34;
  const effectiveMd = Math.max(0, Math.min(totalMds, playedMatchdays));
  const isModActive = Boolean(state.club.logo);

  const peers = resolveDivisionClubs({
    clubsDb: clubsDb || [],
    country,
    tier,
    year: state.year || 2026,
    userClub: state.club,
    excludeUserClub: true,
    isModActive,
    rivalClub: state.currentRival,
  });

  const predictedDeduction = state.pendingSeasonState?._meta?.predictedPointsDeducted ?? 0;

  return buildDeterministicDivisionTable({
    year: state.year || 2026,
    country,
    tier,
    playedMatchdays: effectiveMd,
    totalMatchdays: totalMds,
    userClub: state.club,
    userInTier: true,
    peers,
    pendingSeasonState: state.pendingSeasonState,
    latestOutcome,
    rivalClub: state.currentRival,
    userPointsDeducted: predictedDeduction,
    isModActive,
  });
};

export interface ShotAnalyticsSummary {
  events: ShotEvent[];
  totalShots: number;
  madeShots: number;
  boxPct: number;
  boxCounts: string;
  rangePct: number;
  rangeCounts: string;
  flanksPct: number;
  flanksCounts: string;
}

/**
 * Generates deterministic football pitch shot-location telemetry up to the current matchday.
 * Right attacking half normalized coordinates (x: 42..97, y: 12..88).
 */
export const buildLiveShotEvents = (
  schedule: MatchdayOutcome[],
  upToIdx: number,
  clubOvr: number = 70
): ShotAnalyticsSummary => {
  const safeSlice = (schedule || []).slice(0, Math.max(0, upToIdx + 1));
  const events: ShotEvent[] = [];

  // Pre-season baseline sample when 0 matchdays have been played so scouting telemetry is informative immediately
  if (safeSlice.length === 0) {
    const baselineSample: Array<{ zone: 'box' | 'range' | 'flanks'; x: number; y: number; made: boolean }> = [
      { zone: 'box', x: 88, y: 47, made: true },
      { zone: 'box', x: 84, y: 54, made: true },
      { zone: 'box', x: 89, y: 41, made: true },
      { zone: 'box', x: 83, y: 49, made: false },
      { zone: 'box', x: 86, y: 58, made: true },
      { zone: 'range', x: 70, y: 45, made: false },
      { zone: 'range', x: 67, y: 56, made: true },
      { zone: 'range', x: 73, y: 38, made: false },
      { zone: 'range', x: 64, y: 51, made: false },
      { zone: 'flanks', x: 79, y: 18, made: true },
      { zone: 'flanks', x: 81, y: 81, made: false },
      { zone: 'flanks', x: 76, y: 23, made: false },
    ];
    baselineSample.forEach((s, i) => {
      events.push({
        id: `pre-${i}`,
        matchday: 0,
        zone: s.zone,
        x: s.x,
        y: s.y,
        made: s.made,
        minute: 12 + i * 7,
      });
    });
  } else {
    safeSlice.forEach((m, mdIdx) => {
      const goals = Math.max(0, Math.min(6, Number(m.userGoals) || 0));
      const baseAttempts = goals + 2 + (Math.round(deterministicHash(`att-${m.matchday}-${m.opponentId}`) * 2));
      for (let sIdx = 0; sIdx < baseAttempts; sIdx++) {
        const seed = `shot-${m.matchday}-${m.opponentId}-${sIdx}-${clubOvr}`;
        const rZone = deterministicHash(seed + '-z');
        const rX = deterministicHash(seed + '-x');
        const rY = deterministicHash(seed + '-y');
        const made = sIdx < goals;

        let zone: 'box' | 'range' | 'flanks' = 'box';
        if (rZone > 0.78) zone = 'flanks';
        else if (rZone > 0.54) zone = 'range';

        let x = 86;
        let y = 50;
        if (zone === 'box') {
          x = 80 + rX * 14;
          y = 33 + rY * 34;
        } else if (zone === 'range') {
          x = 58 + rX * 20;
          y = 26 + rY * 48;
        } else {
          x = 72 + rX * 20;
          y = rY > 0.5 ? 11 + (rY - 0.5) * 30 : 88 - rY * 30;
        }

        events.push({
          id: `${m.matchday}-${sIdx}`,
          matchday: m.matchday || mdIdx + 1,
          zone,
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
          made,
          minute: Math.min(90, 5 + sIdx * 15 + ((m.matchday * 7) % 13)),
        });
      }
    });
  }

  const calcZone = (z: 'box' | 'range' | 'flanks') => {
    const items = events.filter((e) => e.zone === z);
    const made = items.filter((e) => e.made).length;
    const total = items.length;
    const pct = total > 0 ? Math.round((made / total) * 100) : 0;
    return { pct, label: `${made}/${total}` };
  };

  const box = calcZone('box');
  const range = calcZone('range');
  const flanks = calcZone('flanks');

  return {
    events: events.slice(-48),
    totalShots: events.length,
    madeShots: events.filter((e) => e.made).length,
    boxPct: box.pct,
    boxCounts: box.label,
    rangePct: range.pct,
    rangeCounts: range.label,
    flanksPct: flanks.pct,
    flanksCounts: flanks.label,
  };
};

export interface TacticalHeatmapZone {
  id: string;
  col: number; // 0 (Own Box) -> 5 (Opp Box)
  row: number; // 0 (Left Flank) -> 3 (Right Flank)
  x: number;
  y: number;
  intensity: number; // 0.08..1.0
  zoneType: 'defensive' | 'midfield' | 'attack';
}

export interface TacticalMatchupContext {
  opponentName?: string;
  opponentOvr?: number;
  opponentTactic?: string;
  isHome?: boolean;
  isLive?: boolean;
  liveGoalDiff?: number;
}

export interface TacticalOutcomeSummary {
  tacticKey: string;
  displayName: string;
  styleTag: string;
  summary: string;
  heatTint: string;
  heatGlow: string;
  zones: TacticalHeatmapZone[]; // 6x4 = 24 zones
  attackIndex: number;
  pressIntensity: number;
  controlIndex: number;
  winProb: number;
  drawProb: number;
  lossProb: number;
  expectedGoalDiff: string;
  formationLabel: string;
  defensiveLinePct: number;
  defensiveLineLabel: string;
  primaryChannelLabel: string;
  thirdShares: {
    defPct: number;
    midPct: number;
    attPct: number;
  };
  matchupNote: string;
  opponentName?: string;
  isHome?: boolean;
}

const TACTIC_BASE_GRIDS: Record<string, number[][]> = {
  // 4 rows (Left Flank, Left Half-Space/Center, Right Half-Space/Center, Right Flank) x 6 cols (Def Third -> Mid Third -> Final Third)
  Gegenpressing: [
    [0.10, 0.20, 0.54, 0.84, 0.92, 0.74],
    [0.14, 0.28, 0.68, 0.94, 0.98, 0.88],
    [0.14, 0.28, 0.68, 0.92, 0.96, 0.88],
    [0.10, 0.20, 0.52, 0.82, 0.90, 0.72],
  ],
  'Tiki-Taka': [
    [0.20, 0.36, 0.62, 0.64, 0.42, 0.24],
    [0.32, 0.66, 0.95, 0.96, 0.76, 0.48],
    [0.32, 0.66, 0.96, 0.94, 0.76, 0.48],
    [0.20, 0.36, 0.60, 0.62, 0.42, 0.24],
  ],
  'Direct Counter': [
    [0.44, 0.58, 0.56, 0.84, 0.95, 0.82],
    [0.64, 0.70, 0.32, 0.30, 0.52, 0.70],
    [0.64, 0.70, 0.32, 0.30, 0.52, 0.70],
    [0.44, 0.58, 0.56, 0.84, 0.95, 0.82],
  ],
  Defensive: [
    [0.56, 0.50, 0.26, 0.14, 0.09, 0.08],
    [0.82, 0.74, 0.40, 0.18, 0.10, 0.08],
    [0.82, 0.74, 0.40, 0.18, 0.10, 0.08],
    [0.56, 0.50, 0.26, 0.14, 0.09, 0.08],
  ],
  'Total Football': [
    [0.24, 0.46, 0.76, 0.88, 0.90, 0.76],
    [0.34, 0.56, 0.82, 0.88, 0.84, 0.78],
    [0.34, 0.56, 0.82, 0.88, 0.84, 0.78],
    [0.24, 0.46, 0.76, 0.88, 0.90, 0.76],
  ],
};

const normalizeHeatmapTactic = (raw?: string): keyof typeof TACTIC_BASE_GRIDS => {
  const s = (raw || 'Total Football').trim().toLowerCase();
  if (s.includes('gegenpress') || s.includes('press')) return 'Gegenpressing';
  if (s.includes('tiki') || s.includes('possession')) return 'Tiki-Taka';
  if (s.includes('counter') || s.includes('direct') || s.includes('wing')) return 'Direct Counter';
  if (s.includes('defens') || s.includes('catenaccio') || s.includes('bus') || s.includes('low block')) return 'Defensive';
  return 'Total Football';
};

/**
 * Computes a tactic-sensitive, fixture-aware, match-fluctuating spatial pitch heatmap & outcome projection.
 * Distinct spatial signatures update when tactical philosophy, opponent matchup, or match ticks/results change.
 */
export const buildTacticalOutcomeHeatmap = (
  tactic: string = 'Total Football',
  clubOvr: number = 70,
  schedule: MatchdayOutcome[] = [],
  upToIdx: number = -1,
  subTick: number = 0,
  divisionAvgOvr?: number,
  matchup?: TacticalMatchupContext
): TacticalOutcomeSummary => {
  const key = normalizeHeatmapTactic(tactic);
  const grid = TACTIC_BASE_GRIDS[key] || TACTIC_BASE_GRIDS['Total Football'];
  const safeSlice = (schedule || []).slice(0, Math.max(0, upToIdx + 1));

  // Form momentum from live played matches (-0.12 to +0.12 shift)
  const recent = safeSlice.slice(-5);
  const recentPts = recent.reduce((sum, m) => sum + (m.result === 'W' ? 3 : m.result === 'D' ? 1 : 0), 0);
  const formDelta = recent.length > 0 ? (recentPts / (recent.length * 3) - 0.5) * 0.16 : 0;
  const liveDiff = matchup?.isLive && typeof matchup.liveGoalDiff === 'number' ? matchup.liveGoalDiff : 0;
  const livePush = liveDiff < 0 ? 0.08 : liveDiff > 0 ? -0.06 : 0;
  const phaseWave = subTick * 0.45;
  const waveAmp = key === 'Defensive' ? 0.04 : 0.075;

  const zones: TacticalHeatmapZone[] = [];
  let defSum = 0;
  let midSum = 0;
  let attSum = 0;

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      const base = grid[r][c];
      const wave =
        Math.sin(phaseWave + c * 0.9 + r * 1.15 + key.length * 0.4) * waveAmp +
        Math.cos(phaseWave * 0.7 - r * 0.8 + c * 0.5) * (waveAmp * 0.45);
      const momentumShift =
        key === 'Defensive'
          ? c <= 1
            ? Math.abs(formDelta) * 0.25 - livePush * 0.5
            : -Math.abs(formDelta) * 0.2 + livePush * 0.65
          : c >= 3
          ? formDelta + livePush
          : -formDelta * 0.35 - livePush * 0.45;
      const intensity = Math.max(0.08, Math.min(1, Number((base + wave + momentumShift).toFixed(3))));
      const zoneType = c <= 1 ? 'defensive' : c <= 3 ? 'midfield' : 'attack';
      if (zoneType === 'defensive') defSum += intensity;
      else if (zoneType === 'midfield') midSum += intensity;
      else attSum += intensity;

      zones.push({
        id: `${key}-${r}-${c}`,
        col: c,
        row: r,
        x: 6 + (c + 0.5) * (88 / 6),
        y: 10 + (r + 0.5) * (80 / 4),
        intensity,
        zoneType,
      });
    }
  }

  const totalZoneSum = Math.max(0.001, defSum + midSum + attSum);
  const defPct = Math.round((defSum / totalZoneSum) * 100);
  const attPct = Math.round((attSum / totalZoneSum) * 100);
  const midPct = Math.max(0, 100 - defPct - attPct);

  const divBenchmark =
    typeof divisionAvgOvr === 'number' && Number.isFinite(divisionAvgOvr) && divisionAvgOvr > 0
      ? divisionAvgOvr
      : 68;
  const hasOppOvr =
    typeof matchup?.opponentOvr === 'number' &&
    Number.isFinite(matchup.opponentOvr) &&
    matchup.opponentOvr > 0;
  // Blend actual fixture opponent strength (75%) with division baseline (25%) when opponent context is provided
  const effectiveBenchmark = hasOppOvr
    ? matchup!.opponentOvr! * 0.75 + divBenchmark * 0.25
    : divBenchmark;
  const venueOvrBonus =
    matchup?.isHome === true ? 2.8 : matchup?.isHome === false ? -2.2 : 0;

  let tacticMatchupBonus = 0;
  if (matchup?.opponentTactic) {
    const oppKey = normalizeHeatmapTactic(matchup.opponentTactic);
    if (
      (key === 'Gegenpressing' && oppKey === 'Tiki-Taka') ||
      (key === 'Direct Counter' && oppKey === 'Gegenpressing') ||
      (key === 'Tiki-Taka' && oppKey === 'Defensive') ||
      (key === 'Defensive' && oppKey === 'Direct Counter')
    ) {
      tacticMatchupBonus = 3;
    } else if (
      (oppKey === 'Gegenpressing' && key === 'Tiki-Taka') ||
      (oppKey === 'Direct Counter' && key === 'Gegenpressing') ||
      (oppKey === 'Tiki-Taka' && key === 'Defensive') ||
      (oppKey === 'Defensive' && key === 'Direct Counter')
    ) {
      tacticMatchupBonus = -3;
    }
  }

  const ovrEdge = Math.max(-16, Math.min(18, (clubOvr - effectiveBenchmark + venueOvrBonus) * 0.88));
  const lastMatch = safeSlice.length > 0 ? safeSlice[safeSlice.length - 1] : undefined;
  const tickJitter = Math.round(Math.sin(phaseWave * 0.85) * 2);

  let baseWin =
    42 +
    Math.round(ovrEdge * 1.1) +
    Math.round(formDelta * 45) +
    tacticMatchupBonus +
    Math.max(-12, Math.min(14, liveDiff * 9)) +
    tickJitter;
  const baseDraw = key === 'Defensive' ? 34 : key === 'Tiki-Taka' ? 27 : 23;
  if (key === 'Gegenpressing') baseWin += 3;
  if (key === 'Total Football') baseWin += 2;
  if (lastMatch?.result === 'W') baseWin += 3;
  if (lastMatch?.result === 'L') baseWin -= 3;

  const drawProb = Math.max(14, Math.min(38, baseDraw));
  const maxWinProb = Math.min(78, 100 - drawProb - 8);
  const winProb = Math.max(16, Math.min(maxWinProb, baseWin));
  const lossProb = 100 - winProb - drawProb;

  const attackBase =
    key === 'Gegenpressing' ? 84 : key === 'Total Football' ? 88 : key === 'Direct Counter' ? 76 : key === 'Tiki-Taka' ? 74 : 38;
  const pressBase =
    key === 'Gegenpressing' ? 93 : key === 'Total Football' ? 79 : key === 'Tiki-Taka' ? 72 : key === 'Direct Counter' ? 56 : 32;
  const controlBase =
    key === 'Tiki-Taka' ? 92 : key === 'Defensive' ? 84 : key === 'Total Football' ? 80 : key === 'Gegenpressing' ? 66 : 62;

  const attackIndex = Math.max(24, Math.min(99, Math.round(attackBase + (attSum / 8 - 0.5) * 14)));
  const pressIntensity = Math.max(22, Math.min(99, Math.round(pressBase + (midSum / 8 - 0.5) * 12)));
  const controlIndex = Math.max(30, Math.min(99, Math.round(controlBase + (defSum / 8 - 0.5) * 12)));

  const probEdge = (winProb - lossProb) / 100;
  const tempoSlope =
    key === 'Total Football'
      ? 2.2
      : key === 'Gegenpressing'
      ? 2.1
      : key === 'Tiki-Taka'
      ? 1.85
      : key === 'Direct Counter'
      ? 1.75
      : 1.45;
  let adjXg = probEdge * tempoSlope + formDelta * 0.45 + Math.sin(phaseWave) * 0.04;
  if (winProb > lossProb && adjXg < 0.02) adjXg = 0.02;
  if (lossProb > winProb && adjXg > -0.02) adjXg = -0.02;
  const expectedGoalDiff = `${adjXg >= 0 ? '+' : ''}${adjXg.toFixed(2)}`;

  const meta: Record<
    string,
    {
      styleTag: string;
      summary: string;
      heatTint: string;
      heatGlow: string;
      formationLabel: string;
      defensiveLinePct: number;
      defensiveLineLabel: string;
      primaryChannelLabel: string;
    }
  > = {
    Gegenpressing: {
      styleTag: 'High-Press Counter-Traps',
      summary: '6-second counter-pressing traps swarm the high half-spaces & final third.',
      heatTint: '#EF4444',
      heatGlow: '#F97316',
      formationLabel: '4-2-3-1',
      defensiveLinePct: 48,
      defensiveLineLabel: 'High Line',
      primaryChannelLabel: 'Half-Spaces',
    },
    'Tiki-Taka': {
      styleTag: 'Positional Rest-Defense',
      summary: 'Tight central diamond triangles overload Zone 14 & control tempo.',
      heatTint: '#0EA5E9',
      heatGlow: '#10B981',
      formationLabel: '4-3-3 DM',
      defensiveLinePct: 42,
      defensiveLineLabel: 'High-Mid',
      primaryChannelLabel: 'Zone 14 Core',
    },
    'Direct Counter': {
      styleTag: 'Vertical Touchline Breaks',
      summary: 'Compact midfield block springs rapid vertical transitions down both flanks.',
      heatTint: '#06B6D4',
      heatGlow: '#F59E0B',
      formationLabel: '4-4-2',
      defensiveLinePct: 30,
      defensiveLineLabel: 'Mid Block',
      primaryChannelLabel: 'Wide Flanks',
    },
    Defensive: {
      styleTag: 'Relaxed Low-Block Shell',
      summary: 'Calm, disciplined low block relaxes high-press intensity & shields the penalty box.',
      heatTint: '#38BDF8',
      heatGlow: '#10B981',
      formationLabel: '5-3-2',
      defensiveLinePct: 23,
      defensiveLineLabel: 'Low Block',
      primaryChannelLabel: 'Box Shield',
    },
    'Total Football': {
      styleTag: 'Fluid Positional Rotations',
      summary: 'Synchronized full-pitch rotations create balanced overloads across all 5 lanes.',
      heatTint: '#F97316',
      heatGlow: '#FACC15',
      formationLabel: '4-3-3',
      defensiveLinePct: 44,
      defensiveLineLabel: 'High-Mid',
      primaryChannelLabel: 'All 5 Lanes',
    },
  };

  const info = meta[key];
  const dynamicLinePct = Math.max(
    18,
    Math.min(58, Math.round(info.defensiveLinePct + livePush * 65 + formDelta * 18))
  );
  const venuePrefix = matchup?.isHome === true ? 'Home' : matchup?.isHome === false ? 'Away' : '';
  const matchupNote = matchup?.opponentName
    ? `${venuePrefix ? `${venuePrefix} · ` : ''}vs ${matchup.opponentName}`
    : `${info.defensiveLineLabel} · ${info.primaryChannelLabel}`;

  return {
    tacticKey: key,
    displayName: tactic || key,
    styleTag: info.styleTag,
    summary: info.summary,
    heatTint: info.heatTint,
    heatGlow: info.heatGlow,
    zones,
    attackIndex,
    pressIntensity,
    controlIndex,
    winProb,
    drawProb,
    lossProb,
    expectedGoalDiff,
    formationLabel: info.formationLabel,
    defensiveLinePct: dynamicLinePct,
    defensiveLineLabel: info.defensiveLineLabel,
    primaryChannelLabel: info.primaryChannelLabel,
    thirdShares: {
      defPct,
      midPct,
      attPct,
    },
    matchupNote,
    opponentName: matchup?.opponentName,
    isHome: matchup?.isHome,
  };
};

export interface NamingRightsOffer {
  id: string;
  partnerName: string;
  stadiumDisplayName: string;
  tagline: string;
  tier: 'regional' | 'national' | 'global';
  signingBonusK: number;
  annualPayoutK: number;
  totalYears: number;
  repRequired: number;
  accentColor: string;
}

export const getNamingRightsOffers = (
  club: Club,
  reputation: number = 50,
  stadiumCap: number = 15000
): NamingRightsOffer[] => {
  const tier = club.tier || 3;
  const country = club.country || 'GER';
  const minAnnualFloor = tier <= 2 ? 45 : tier === 3 ? 20 : 1;
  const stadFactor =
    tier <= 3
      ? Math.max(0.75, Math.min(2.2, stadiumCap / 25000))
      : Math.max(0.75, Math.min(1.45, stadiumCap / Math.max(2500, 14000 / Math.max(1, tier - 3))));
  const baseAnnual = Math.max(
    minAnnualFloor,
    Math.round(getLeagueScaledVal(tier, 2200, country) * stadFactor)
  );
  const cMult = getCountryMult(country);
  const globalBonusMult = Math.max(0.9, Math.min(1.4, cMult));
  const rawCity = (club.name || 'Club')
    .replace(/^(1\.\s*FC|F\.C\.|C\.F\.|S\.C\.|S\.D\.|A\.C\.|A\.S\.|FC|CF|CD|UD|SC|SD|SV|VfB|VfL|TSG|RB|Borussia|Eintracht|Real|Sporting|Club|AC|AS)\s+/i, '')
    .replace(/^(Os|De|La|El|Le|Les|Los|Las)\s+/i, '')
    .trim();
  const cityToken = (rawCity.split(/\s+/)[0] || 'City').replace(/[,.;:]+$/, '');

  return [
    // Regional Partners (5)
    {
      id: 'regional_sparkasse',
      partnerName: `${cityToken} Spark Energy`,
      stadiumDisplayName: `${cityToken} Spark Park`,
      tagline: 'Regional Civic & Clean Utilities Partner',
      tier: 'regional',
      signingBonusK: Math.round(baseAnnual * 0.45),
      annualPayoutK: baseAnnual,
      totalYears: 4,
      repRequired: 0,
      accentColor: '#0EA5E9',
    },
    {
      id: 'regional_metro_credit',
      partnerName: `${cityToken} Metro Credit Union`,
      stadiumDisplayName: `${cityToken} Metro Field`,
      tagline: 'Local Cooperative Banking & Community Trust',
      tier: 'regional',
      signingBonusK: Math.round(baseAnnual * 0.55),
      annualPayoutK: Math.round(baseAnnual * 1.08),
      totalYears: 3,
      repRequired: 12,
      accentColor: '#0284C7',
    },
    {
      id: 'regional_crown_hops',
      partnerName: 'Crown & Hops Brewing Co.',
      stadiumDisplayName: 'Crown & Hops Ground',
      tagline: 'Heritage Matchday Hospitality & Craft Brewery',
      tier: 'regional',
      signingBonusK: Math.round(baseAnnual * 0.5),
      annualPayoutK: Math.round(baseAnnual * 1.14),
      totalYears: 4,
      repRequired: 18,
      accentColor: '#D97706',
    },
    {
      id: 'regional_fibernet',
      partnerName: `${cityToken} FiberNet`,
      stadiumDisplayName: `${cityToken} FiberNet Arena`,
      tagline: 'High-Speed Broadband & Municipal Digital Grid',
      tier: 'regional',
      signingBonusK: Math.round(baseAnnual * 0.42),
      annualPayoutK: Math.round(baseAnnual * 1.18),
      totalYears: 5,
      repRequired: 22,
      accentColor: '#2563EB',
    },
    {
      id: 'regional_harborline',
      partnerName: 'Harborline Motors',
      stadiumDisplayName: 'Harborline Pavilion',
      tagline: 'Regional EV Dealership & Mobility Network',
      tier: 'regional',
      signingBonusK: Math.round(baseAnnual * 0.62),
      annualPayoutK: Math.round(baseAnnual * 1.24),
      totalYears: 4,
      repRequired: 26,
      accentColor: '#0F766E',
    },

    // National Partners (5)
    {
      id: 'national_bancorp',
      partnerName: 'Nordstern Financial Group',
      stadiumDisplayName: 'Nordstern Arena',
      tagline: 'National Retail Banking & Commercial Alliance',
      tier: 'national',
      signingBonusK: Math.round(baseAnnual * 0.8),
      annualPayoutK: Math.round(baseAnnual * 1.45),
      totalYears: 5,
      repRequired: tier <= 2 ? 36 : 25,
      accentColor: '#10B981',
    },
    {
      id: 'national_veridian',
      partnerName: 'Veridian Telecom',
      stadiumDisplayName: 'Veridian Park',
      tagline: 'Nationwide 5G Connectivity & Smart-Stadium Partner',
      tier: 'national',
      signingBonusK: Math.round(baseAnnual * 0.85),
      annualPayoutK: Math.round(baseAnnual * 1.54),
      totalYears: 5,
      repRequired: tier <= 2 ? 42 : 32,
      accentColor: '#059669',
    },
    {
      id: 'national_ironbridge',
      partnerName: 'Ironbridge Assurance',
      stadiumDisplayName: 'Ironbridge Stadium',
      tagline: 'National Insurance & Institutional Wealth Sponsor',
      tier: 'national',
      signingBonusK: Math.round(baseAnnual * 0.9),
      annualPayoutK: Math.round(baseAnnual * 1.62),
      totalYears: 6,
      repRequired: tier <= 2 ? 48 : 38,
      accentColor: '#4F46E5',
    },
    {
      id: 'national_meridian',
      partnerName: 'Meridian Rail & Freight',
      stadiumDisplayName: 'Meridian Bowl',
      tagline: 'Intercity Express Logistics & Matchday Transit Partner',
      tier: 'national',
      signingBonusK: Math.round(baseAnnual * 0.96),
      annualPayoutK: Math.round(baseAnnual * 1.7),
      totalYears: 5,
      repRequired: tier <= 2 ? 52 : 44,
      accentColor: '#7C3AED',
    },
    {
      id: 'national_kinetix',
      partnerName: 'Kinetix Athletic Labs',
      stadiumDisplayName: 'Kinetix Performance Center',
      tagline: 'National Performance Apparel & Sports Science Group',
      tier: 'national',
      signingBonusK: Math.round(baseAnnual * 1.05),
      annualPayoutK: Math.round(baseAnnual * 1.78),
      totalYears: 4,
      repRequired: tier <= 2 ? 56 : 48,
      accentColor: '#E11D48',
    },

    // Global Flagship Partners (5)
    {
      id: 'global_aerotech',
      partnerName: 'Apex Global Aviation',
      stadiumDisplayName: 'Apex AirDome',
      tagline: 'Flagship Continental Naming Rights & Lounge Package',
      tier: 'global',
      signingBonusK: Math.round(baseAnnual * 1.35 * globalBonusMult),
      annualPayoutK: Math.round(baseAnnual * 2.15),
      totalYears: 6,
      repRequired: tier === 1 ? Math.min(72, Math.max(55, reputation)) : 65,
      accentColor: '#18191F',
    },
    {
      id: 'global_solstice',
      partnerName: 'Solstice Silicon',
      stadiumDisplayName: 'Solstice Coliseum',
      tagline: 'Global Semiconductor & Broadcast Computing Leader',
      tier: 'global',
      signingBonusK: Math.round(baseAnnual * 1.45 * globalBonusMult),
      annualPayoutK: Math.round(baseAnnual * 2.28),
      totalYears: 6,
      repRequired: tier === 1 ? 66 : 72,
      accentColor: '#0F172A',
    },
    {
      id: 'global_aurelia',
      partnerName: 'Aurelia Airways',
      stadiumDisplayName: 'Aurelia Sky Dome',
      tagline: 'Intercontinental Luxury Carrier & VIP Concourse Partner',
      tier: 'global',
      signingBonusK: Math.round(baseAnnual * 1.6 * globalBonusMult),
      annualPayoutK: Math.round(baseAnnual * 2.42),
      totalYears: 7,
      repRequired: tier === 1 ? 74 : 78,
      accentColor: '#B45309',
    },
    {
      id: 'global_valkyrie',
      partnerName: 'Valkyrie EV Motors',
      stadiumDisplayName: 'Valkyrie Arena',
      tagline: 'Worldwide Electric Performance Automotive Flagship',
      tier: 'global',
      signingBonusK: Math.round(baseAnnual * 1.72 * globalBonusMult),
      annualPayoutK: Math.round(baseAnnual * 2.55),
      totalYears: 6,
      repRequired: tier === 1 ? 80 : 84,
      accentColor: '#991B1B',
    },
    {
      id: 'global_helios',
      partnerName: 'Helios Quantum Energy',
      stadiumDisplayName: 'Helios Grand Stadium',
      tagline: 'Global Clean-Grid Conglomerate & Landmark Title Deal',
      tier: 'global',
      signingBonusK: Math.round(baseAnnual * 1.95 * globalBonusMult),
      annualPayoutK: Math.round(baseAnnual * 2.75),
      totalYears: 8,
      repRequired: tier === 1 ? 86 : 90,
      accentColor: '#1E1B4B',
    },
  ];
};

export interface SupercupEligibility {
  eligible: boolean;
  cupName: string;
  opponent: Club;
  prizeK: number;
  userQualificationLabel?: string;
  opponentQualificationLabel?: string;
}

const SUPERCUP_NAMES: Record<string, string> = {
  GER: 'DFL-Supercup',
  ENG: 'FA Community Shield',
  ESP: 'Supercopa de España',
  ITA: 'Supercoppa Italiana',
  FRA: 'Trophée des Champions',
  POR: 'Supertaça Cândido de Oliveira',
  NED: 'Johan Cruyff Shield',
  BEL: 'Belgian Super Cup',
  TUR: 'TFF Süper Kupa',
  SCO: 'Scottish Charity Shield',
  WAL: 'Welsh Super Cup',
  BRA: 'Supercopa do Brasil',
  ARG: 'Supercopa Argentina',
  POL: 'Superpuchar Polski',
  AUT: 'Austrian Supercup',
  SUI: 'Swiss Supercup',
  AUS: 'Australian Charity Shield',
  ECU: 'Supercopa Ecuador',
  COL: 'Superliga Colombiana',
  MEX: 'Campeón de Campeones',
  USA: 'US Super Cup',
  CAN: 'Canadian Super Cup',
  JPN: 'Japanese Super Cup',
  KOR: 'Korean Super Cup',
  DEN: 'Danish Super Cup',
  NOR: 'Norwegian Super Cup',
  SWE: 'Swedish Super Cup',
  CRO: 'Croatian Super Cup',
  GRE: 'Greek Super Cup',
  SVK: 'Slovak Super Cup',
  IND: 'Indian Super Cup Shield',
  IDN: 'Indonesian Charity Shield',
  PER: 'Supercopa Peruana',
  PAR: 'Supercopa Paraguay',
  BOL: 'Supercopa de Bolivia',
  CHI: 'Supercopa de Chile',
  URU: 'Supercopa Uruguaya',
};

const NON_PRIMARY_DOMESTIC_CUP_REGEX =
  /libertadores|sudamericana|champions|euro cup|europa|conference|concacaf|leagues|afc|global|world|landespokal|efl trophy|english league cup|regional|supercup|supercopa|supercoppa|community shield|trophée des champions|supertaça|johan cruyff|süper kupa|charity shield/i;

const normalizeClubKey = (name?: string): string => (name || '').trim().toLowerCase();

const isSameClubRef = (
  club: Club,
  refId?: number | string,
  refName?: string
): boolean => {
  if (refId != null && club.id != null && Number(refId) === Number(club.id)) return true;
  if (refName && normalizeClubKey(refName) === normalizeClubKey(club.name)) return true;
  return false;
};

const resolveSupercupCandidate = (
  clubsDb: Club[],
  country: string,
  userClub: Club,
  ref: {
    id?: number | string;
    name?: string;
    color?: string;
    logo?: string;
    fallbackLogo?: string;
    ovr?: number;
  }
): Club | null => {
  if (isSameClubRef(userClub, ref.id, ref.name)) return null;
  if (ref.name && isReserveClub(ref.name)) return null;

  const validCountryClubs = (clubsDb || []).filter(
    (c) =>
      (c.country || 'GER') === country &&
      !c.isReserve &&
      !isReserveClub(c.name) &&
      !isSameClubRef(userClub, c.id, c.name)
  );

  if (ref.id != null) {
    const byId = validCountryClubs.find((c) => Number(c.id) === Number(ref.id));
    if (byId) return byId;
  }
  if (ref.name) {
    const targetName = normalizeClubKey(ref.name);
    const byName = validCountryClubs.find((c) => normalizeClubKey(c.name) === targetName);
    if (byName) return byName;
  }

  if (ref.name && ref.name.trim()) {
    return {
      id: typeof ref.id === 'number' && Number.isFinite(ref.id) ? ref.id : 99991,
      name: ref.name.trim(),
      tier: 1,
      baseOvr: typeof ref.ovr === 'number' && Number.isFinite(ref.ovr)
        ? Math.max(45, Math.round(ref.ovr))
        : Math.max(45, (userClub.baseOvr || 68) - 1),
      color: ref.color || '#334155',
      logo: ref.logo,
      fallbackLogo: ref.fallbackLogo,
      stadium: 45000,
      country,
    };
  }
  return null;
};

const findTier1TableSupercupCandidate = (
  state: GameState,
  clubsDb: Club[],
  country: string,
  lastYear: number,
  targetPos: 1 | 2
): Club | null => {
  // 1. Exact finalized Tier 1 standings snapshot from completed season
  const archivedTier1 = state.seasonStandingsArchive?.[lastYear]?.[1];
  if (Array.isArray(archivedTier1) && archivedTier1.length > 0) {
    const sorted = [...archivedTier1].sort((a, b) => (a.pos || 99) - (b.pos || 99));
    if (targetPos === 1) {
      const topRow = sorted.find((r) => r.pos === 1) || sorted[0];
      if (topRow) {
        const resolved = resolveSupercupCandidate(clubsDb, country, state.club, {
          id: topRow.id,
          name: topRow.name,
          color: topRow.color,
          logo: topRow.logo,
        });
        if (resolved) return resolved;
      }
    } else {
      const exactSecond = sorted.find((r) => r.pos === 2);
      const runnerUpRow =
        (exactSecond && !isSameClubRef(state.club, exactSecond.id, exactSecond.name)
          ? exactSecond
          : sorted.find((r) => !isSameClubRef(state.club, r.id, r.name))) || null;
      if (runnerUpRow) {
        const resolved = resolveSupercupCandidate(clubsDb, country, state.club, {
          id: runnerUpRow.id,
          name: runnerUpRow.name,
          color: runnerUpRow.color,
          logo: runnerUpRow.logo,
        });
        if (resolved) return resolved;
      }
    }
  }

  // 2. Universe movements recorded for that country & year (Tier 1 title_won)
  if (targetPos === 1 && Array.isArray(state.universeMovements)) {
    const champMove = state.universeMovements.find(
      (m) =>
        Number(m.year) === lastYear &&
        (m.country || 'GER') === country &&
        Number(m.fromTier) === 1 &&
        (m.type === 'title_won' || (m.type === 'promotion' && m.pos === 1)) &&
        !isSameClubRef(state.club, m.clubId, m.clubName)
    );
    if (champMove) {
      const resolved = resolveSupercupCandidate(clubsDb, country, state.club, {
        id: champMove.clubId,
        name: champMove.clubName,
        color: champMove.clubColor,
        logo: champMove.clubLogo,
      });
      if (resolved) return resolved;
    }
  }

  // 3. Club leagueHistory entries recorded for that year & tier 1 position
  const histMatch = (clubsDb || []).find(
    (c) =>
      (c.country || 'GER') === country &&
      !c.isReserve &&
      !isReserveClub(c.name) &&
      !isSameClubRef(state.club, c.id, c.name) &&
      Array.isArray(c.leagueHistory) &&
      c.leagueHistory.some((h) => h.year === lastYear && h.tier === 1 && h.position === targetPos)
  );
  if (histMatch) return histMatch;

  return null;
};

const findDomesticCupWinnerSupercupCandidate = (
  state: GameState,
  clubsDb: Club[],
  country: string,
  lastYear: number
): Club | null => {
  if (!Array.isArray(state.universeMovements)) return null;
  const cupMove = state.universeMovements.find(
    (m) =>
      Number(m.year) === lastYear &&
      (m.country || 'GER') === country &&
      m.type === 'cup_champion' &&
      !NON_PRIMARY_DOMESTIC_CUP_REGEX.test(m.fromLeagueName || '') &&
      !(
        country === 'USA' &&
        (/voyageurs|canadian/i.test(m.fromLeagueName || '') ||
          isCanadianMLSClub(
            m.clubName,
            typeof m.clubId === 'number' ? m.clubId : Number(m.clubId) || undefined,
            m.country
          ))
      ) &&
      !isSameClubRef(state.club, m.clubId, m.clubName) &&
      !isReserveClub(m.clubName)
  );
  if (!cupMove) return null;
  return resolveSupercupCandidate(clubsDb, country, state.club, {
    id: cupMove.clubId,
    name: cupMove.clubName,
    color: cupMove.clubColor,
    logo: cupMove.clubLogo,
  });
};

export const checkSupercupEligibility = (
  state: GameState,
  clubsDb: Club[]
): SupercupEligibility | null => {
  if (!state || !state.club || state.seasonPhase === 'mid') return null;
  if (state.supercupPlayedYear === state.year) return null;
  const lastHist = state.history && state.history.length > 0 ? state.history[state.history.length - 1] : null;
  if (!lastHist) return null;

  // Do not carry Supercup eligibility over if the manager switched to a different club
  if (
    lastHist.clubId != null &&
    state.club.id != null &&
    Number(lastHist.clubId) !== Number(state.club.id)
  ) {
    return null;
  }

  const lastTier = typeof lastHist.tier === 'number' ? lastHist.tier : state.club.tier;
  const country = state.club.country || 'GER';
  const isRes = Boolean(state.club.isReserve) || isReserveClub(state.club.name);
  if (isRes) return null;

  // Canadian clubs in the US pyramid (Toronto, Montreal, Vancouver) compete in Canada's Voyageurs Cup,
  // not the U.S. Open Cup — winning the Voyageurs Cup must never qualify them for the US Super Cup.
  const isCanadianInUsaLeague =
    country === 'USA' && isCanadianMLSClub(state.club.name, state.club.id, country);

  const userWonLeague = Boolean(
    lastHist.trophiesThisYear?.bl || (lastTier === 1 && lastHist.pos === 1)
  );
  const userWonCountryDomesticCup = Boolean(lastHist.trophiesThisYear?.dfb) && !isCanadianInUsaLeague;
  if (!userWonLeague && !userWonCountryDomesticCup) return null;

  const lastYear = typeof lastHist.year === 'number' ? lastHist.year : state.year - 1;
  const divPeers = (clubsDb || [])
    .filter(
      (c) =>
        (c.country || 'GER') === country &&
        c.tier === 1 &&
        !c.isReserve &&
        !isReserveClub(c.name) &&
        !isSameClubRef(state.club, c.id, c.name)
    )
    .sort((a, b) => (b.baseOvr || 70) - (a.baseOvr || 70));

  let resolvedOpponent: Club | null = null;
  let userQualificationLabel: string;
  let opponentQualificationLabel: string;

  if (userWonLeague && userWonCountryDomesticCup) {
    // Domestic Double winner faces the Tier 1 League Runner-Up
    userQualificationLabel = 'Double Winner';
    opponentQualificationLabel = 'League Runner-Up';
    resolvedOpponent = findTier1TableSupercupCandidate(state, clubsDb, country, lastYear, 2);
  } else if (userWonCountryDomesticCup) {
    // Domestic Cup winner faces the actual Tier 1 League Champion
    userQualificationLabel = 'Cup Winner';
    opponentQualificationLabel = 'League Champion';
    resolvedOpponent = findTier1TableSupercupCandidate(state, clubsDb, country, lastYear, 1);
  } else {
    // Tier 1 League Champion faces the Domestic Cup Winner (or League Runner-Up if cup winner wasn't distinct/recorded)
    userQualificationLabel = 'League Champion';
    const cupWinner = findDomesticCupWinnerSupercupCandidate(state, clubsDb, country, lastYear);
    if (cupWinner) {
      resolvedOpponent = cupWinner;
      opponentQualificationLabel = 'Cup Winner';
    } else {
      const runnerUp = findTier1TableSupercupCandidate(state, clubsDb, country, lastYear, 2);
      if (runnerUp) {
        resolvedOpponent = runnerUp;
        opponentQualificationLabel = 'League Runner-Up';
      } else {
        opponentQualificationLabel = 'Cup Winner';
      }
    }
  }

  const opponent: Club = resolvedOpponent || divPeers[0] || {
    id: 99990,
    name: `${country} Cup Runners-Up`,
    tier: 1,
    baseOvr: Math.max(45, (state.club.baseOvr || 68) - 2),
    color: '#334155',
    stadium: 45000,
    country,
  };

  const cupName = SUPERCUP_NAMES[country] || `${country} Supercup`;
  const prizeK = getLeagueScaledVal(1, 2500, country);

  return {
    eligible: true,
    cupName,
    opponent,
    prizeK,
    userQualificationLabel,
    opponentQualificationLabel,
  };
};

export const computeSupercupWinOdds = (
  state: GameState,
  eligibility: SupercupEligibility,
  stance: 'high_press' | 'balanced' | 'counter'
): { winProbPct: number; effectiveDiff: number; readinessMod: number } => {
  const userBase = state.club.baseOvr || 75;
  const oppBase = eligibility.opponent.baseOvr || 75;
  const rawDiff = userBase - oppBase;
  const stanceChoice =
    stance === 'high_press'
      ? 'Gegenpressing'
      : stance === 'counter'
      ? 'Direct Counter'
      : 'Total Football';
  const styleOffset = getTacticalStyleOffset(stanceChoice, state.tactic, state.currentCoach?.style);
  const readiness = computeMatchdayReadinessModifier({
    morale: state.club.morale,
    hasCoach: Boolean(state.currentCoach),
    hasNewManagerBounce: Boolean(state.hasNewManagerBounce),
    isUnderdog: rawDiff <= -3,
    hiddenAttributes: state.currentCoach?.hiddenAttributes,
  });
  const underdogCounterBoost = stance === 'counter' && rawDiff <= -2 ? 1.2 : 0;
  const effectiveDiff = rawDiff + styleOffset * 0.65 + readiness.totalOvrMod + underdogCounterBoost;
  const odds = computeCupTieOdds(effectiveDiff, { isParkTheBus: stance === 'counter' });
  return {
    winProbPct: odds.advancePct,
    effectiveDiff,
    readinessMod: readiness.totalOvrMod,
  };
};

export const resolveSupercupMatch = (
  state: GameState,
  eligibility: SupercupEligibility,
  stance: 'high_press' | 'balanced' | 'counter'
): SupercupResult => {
  const { effectiveDiff } = computeSupercupWinOdds(state, eligibility, stance);
  const odds = computeCupTieOdds(effectiveDiff, { isParkTheBus: stance === 'counter' });

  const outcomeRoll = deterministicHash(`sc-outcome-${state.year}-${state.club.id}-${eligibility.opponent.id}-${stance}`);
  const scoreRoll = deterministicHash(`sc-score-${state.year}-${state.club.id}-${eligibility.opponent.id}-${stance}`);
  const penRoll = deterministicHash(`sc-pen-${state.year}-${state.club.id}-${eligibility.opponent.id}-${stance}`);

  let ourScore = 1;
  let oppScore = 1;
  let won = false;
  let decidedOnPens = false;
  let ourPenScore: number | undefined;
  let oppPenScore: number | undefined;

  if (outcomeRoll < odds.penDrawProb) {
    // Regulation / ET draw -> decided on penalties using calibrated penWinProb
    decidedOnPens = true;
    won = penRoll < odds.penWinProb;
    const drawScores = stance === 'high_press' ? [1, 2, 2, 3] : stance === 'counter' ? [0, 0, 1, 1] : [0, 1, 1, 2];
    const drawGoals = drawScores[Math.floor(scoreRoll * drawScores.length) % drawScores.length];
    ourScore = drawGoals;
    oppScore = drawGoals;

    const penPairs: Array<[number, number]> = [
      [5, 4],
      [4, 3],
      [5, 3],
      [4, 2],
      [6, 5],
      [7, 6],
    ];
    const pairIdx = Math.floor(
      deterministicHash(`sc-pen-score-${state.year}-${state.club.id}-${eligibility.opponent.id}-${stance}`) * penPairs.length
    ) % penPairs.length;
    const [wPen, lPen] = penPairs[pairIdx];
    ourPenScore = won ? wPen : lPen;
    oppPenScore = won ? lPen : wPen;
  } else {
    // Settled in 90/120 minutes: exact conditional win probability matches odds.win90Prob / (1 - odds.penDrawProb)
    const regRoll = (outcomeRoll - odds.penDrawProb) / Math.max(0.0001, 1 - odds.penDrawProb);
    const condWinProb = odds.win90Prob / Math.max(0.0001, 1 - odds.penDrawProb);
    won = regRoll < condWinProb;

    const marginWeights =
      Math.abs(effectiveDiff) >= 10
        ? [1, 2, 2, 3]
        : stance === 'counter'
        ? [1, 1, 1, 2]
        : [1, 1, 2, 2];
    const margin = marginWeights[Math.floor(scoreRoll * marginWeights.length) % marginWeights.length];
    const loserBasePool = stance === 'high_press' ? [0, 1, 1, 2] : stance === 'counter' ? [0, 0, 1] : [0, 1, 1];
    const loserRoll = deterministicHash(`sc-loser-${state.year}-${state.club.id}-${eligibility.opponent.id}-${stance}`);
    const loserGoals = loserBasePool[Math.floor(loserRoll * loserBasePool.length) % loserBasePool.length];
    const winnerGoals = Math.min(5, loserGoals + margin);

    ourScore = won ? winnerGoals : loserGoals;
    oppScore = won ? loserGoals : winnerGoals;
  }

  return {
    year: state.year,
    cupName: eligibility.cupName,
    opponentName: eligibility.opponent.name,
    opponentId: eligibility.opponent.id,
    opponentColor: eligibility.opponent.color,
    opponentLogo: eligibility.opponent.logo,
    opponentOvr: eligibility.opponent.baseOvr || 75,
    ourScore,
    oppScore,
    won,
    prizeK: won ? eligibility.prizeK : Math.round(eligibility.prizeK * 0.35),
    decidedOnPens,
    ourPenScore,
    oppPenScore,
  };
};

export type DashboardNotificationActionId =
  | 'media_heat'
  | 'ledger'
  | 'naming_rights'
  | 'youth_academy'
  | 'coach_market'
  | 'coach_renew'
  | 'season_wrapup'
  | 'intl_tournament'
  | 'transfer_saga'
  | 'squad_roster'
  | 'bank_loan'
  | 'board_impact'
  | 'supercup'
  | 'commercial_desk'
  | 'commercial_sponsors'
  | 'manager_skills'
  | 'arena_events'
  | 'pending_event';

export interface DashboardNotification {
  id: string;
  title: string;
  detail: string;
  tone: 'amber' | 'rose' | 'emerald' | 'sky';
  actionTab?: 'overview' | 'commercial' | 'squad' | 'infrastructure' | 'board';
  actionId?: DashboardNotificationActionId;
  category?: 'urgent' | 'decision' | 'opportunity';
  ctaLabel?: string;
  icon?: string;
  signature?: string;
  dismissOnClick?: boolean;
}

export interface NotificationRuntimeContext {
  supercupEligible?: boolean;
  supercupTitle?: string;
  hasPendingEvent?: boolean;
}

const getNextManagerSkillCost = (unlockedCount: number): number => {
  if (unlockedCount === 0) return 10;
  if (unlockedCount === 1) return 15;
  if (unlockedCount === 2) return 25;
  if (unlockedCount === 3) return 50;
  return 100;
};

const TONE_PRIORITY: Record<DashboardNotification['tone'], number> = {
  rose: 0,
  amber: 1,
  emerald: 2,
  sky: 3,
};

export const buildActiveNotifications = (
  state: GameState,
  financials: { net: number; wages: number; estRevenue: number },
  context?: NotificationRuntimeContext
): DashboardNotification[] => {
  const list: DashboardNotification[] = [];
  const year = state.year ?? 2026;
  const isReserve = Boolean(state.club?.isReserve || isReserveClub(state.club?.name || ''));

  // 1. Pending End-of-Season Wrap-Up (blocking decision)
  if (state.pendingSeasonFinishData && !state.isCareerOver) {
    list.push({
      id: 'season_wrapup_pending',
      title: 'Season Wrap-Up Awaiting Review',
      detail: 'Confirm final standings, trophy honors, and boardroom review to start next season.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Review',
      icon: 'fa-trophy',
      signature: `y${year}:wrapup`,
      dismissOnClick: false,
      actionTab: 'overview',
      actionId: 'season_wrapup',
    });
  }

  // 2. Active Boardroom / Narrative Event on Overview
  if (context?.hasPendingEvent) {
    const forcedId = state.pendingForcedEvent?.id || 'event';
    list.push({
      id: 'pending_event',
      title: 'Boardroom Decision Pending',
      detail: 'An active club dilemma is waiting for your executive call on Overview.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Decide',
      icon: 'fa-gavel',
      signature: `y${year}:event:${forcedId}`,
      dismissOnClick: false,
      actionTab: 'overview',
      actionId: 'pending_event',
    });
  }

  // 3. International Tournament Invitation
  if (
    state.pendingInternationalTournament &&
    Array.isArray(state.pendingInternationalTournament.offeredTeams) &&
    state.pendingInternationalTournament.offeredTeams.length > 0
  ) {
    const tourneyYear = state.pendingInternationalTournament.year ?? year;
    list.push({
      id: 'intl_tournament_invite',
      title: 'International Tournament Call-Up',
      detail: 'National federations invited you to take charge for the upcoming tournament.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'View Offers',
      icon: 'fa-globe',
      signature: `y${tourneyYear}:intl:${state.pendingInternationalTournament.offeredTeams.length}`,
      dismissOnClick: false,
      actionTab: 'overview',
      actionId: 'intl_tournament',
    });
  }

  // 4. Active Transfer Saga Decision
  if (state.activeTransferSaga) {
    list.push({
      id: 'active_transfer_saga',
      title: 'Transfer Saga Awaiting Call',
      detail: `Final boardroom response required for ${state.activeTransferSaga.playerName || 'transfer target'}.`,
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Respond',
      icon: 'fa-right-left',
      signature: `y${year}:saga:${state.activeTransferSaga.id || state.activeTransferSaga.playerName || 'active'}`,
      dismissOnClick: false,
      actionTab: 'squad',
      actionId: 'transfer_saga',
    });
  }

  // 5. Head Coach Vacancy or Expiring Contract
  if (!state.currentCoach) {
    list.push({
      id: 'coach_vacant',
      title: 'Head Coach Vacant (-4 OVR)',
      detail: 'Interim caretaker staff is active. Appoint a head coach to restore full squad OVR.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Appoint',
      icon: 'fa-user-tie',
      signature: `y${year}:coach:vacant`,
      dismissOnClick: false,
      actionTab: 'squad',
      actionId: 'coach_market',
    });
  } else if (typeof state.currentCoach.contractYearsLeft === 'number' && state.currentCoach.contractYearsLeft <= 1) {
    list.push({
      id: 'coach_contract_expiring',
      title: 'Head Coach Contract Expiring',
      detail: `${state.currentCoach.name} is in the final year of their contract. Renew or scout replacements.`,
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Renew',
      icon: 'fa-file-signature',
      signature: `y${year}:coach:${state.currentCoach.id || state.currentCoach.name}:expiring`,
      dismissOnClick: true,
      actionTab: 'squad',
      actionId: 'coach_renew',
    });
  }

  // 6. Squad Roster Compliance (min 18 / max 50)
  const squadSize = typeof state.club?.squadSize === 'number' ? state.club.squadSize : 24;
  if (squadSize < 18) {
    list.push({
      id: 'squad_roster_crisis',
      title: `Squad Below Minimum (${squadSize}/18)`,
      detail: 'Thin squad depth risks fatigue and registration penalties. Reinforce via Transfers or Academy.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Fix Roster',
      icon: 'fa-users',
      signature: `y${year}:squad:under:${squadSize}`,
      dismissOnClick: false,
      actionTab: 'squad',
      actionId: 'squad_roster',
    });
  } else if (squadSize > 50) {
    list.push({
      id: 'squad_roster_crisis',
      title: `Squad Over Limit (${squadSize}/50)`,
      detail: 'Oversized roster exceeds registration limits. Trim surplus players in Transfers.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Trim Squad',
      icon: 'fa-users',
      signature: `y${year}:squad:over:${squadSize}`,
      dismissOnClick: false,
      actionTab: 'squad',
      actionId: 'squad_roster',
    });
  }

  // 7. Board Ultimatum / Confidence Warning
  if (state.boardUltimatum) {
    list.push({
      id: 'board_confidence_critical',
      title: 'Board Ultimatum Active',
      detail: 'Your job is on the line. Review the board mandate and deliver results immediately.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Mandate',
      icon: 'fa-shield-halved',
      signature: `y${year}:board:ultimatum`,
      dismissOnClick: true,
      actionTab: 'board',
      actionId: 'board_impact',
    });
  } else if (state.boardWarning) {
    list.push({
      id: 'board_confidence_critical',
      title: 'Board Confidence Warning',
      detail: 'Boardroom patience is wearing thin. Review club mandate and stabilize form.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Mandate',
      icon: 'fa-shield-halved',
      signature: `y${year}:board:warning`,
      dismissOnClick: true,
      actionTab: 'board',
      actionId: 'board_impact',
    });
  }

  // 8. Media Heat Crisis OR Unresolved Press Briefing (auto-clears once this season's briefing is resolved)
  const pScore = state.mediaPressure ?? 15;
  const briefingResolvedThisYear = state.pressureMomentResolvedYear === year;
  if (pScore >= 60 && !briefingResolvedThisYear) {
    list.push({
      id: 'media_heat',
      title: `Media Heat Rising (${pScore}/100)`,
      detail: 'Press scrutiny is intensifying around tactical choices & standings.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Press Room',
      icon: 'fa-microphone-lines',
      signature: `y${year}:media:crisis`,
      dismissOnClick: true,
      actionTab: 'board',
      actionId: 'media_heat',
    });
  } else if (pScore >= 45 && !briefingResolvedThisYear) {
    list.push({
      id: 'pressure_moment_ready',
      title: `Press Room Briefing Ready (${pScore}/100)`,
      detail: 'Step up to the microphones to defuse growing media scrutiny.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Briefing',
      icon: 'fa-microphone-lines',
      signature: `y${year}:media:briefing`,
      dismissOnClick: true,
      actionTab: 'board',
      actionId: 'media_heat',
    });
  }

  // 9. Treasury Deficit, Bank Loan Liquidity Risk, or Projected Season Loss
  if (state.budget < 0) {
    list.push({
      id: 'budget_deficit',
      title: 'Treasury Operating in Deficit',
      detail: 'Secure sponsor deals, naming rights, or sell surplus squad players.',
      tone: 'rose',
      category: 'urgent',
      ctaLabel: 'Ledger',
      icon: 'fa-triangle-exclamation',
      signature: `y${year}:budget:deficit`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'ledger',
    });
  } else if (
    state.bankLoan &&
    state.bankLoan.yearsLeft > 0 &&
    state.bankLoan.principal > 0 &&
    state.budget < state.bankLoan.annualPayment
  ) {
    list.push({
      id: 'loan_repayment_risk',
      title: 'Bank Loan Installment Alert',
      detail: 'Available cash is below your next annual loan payment. Review club credit facility.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Credit',
      icon: 'fa-building-columns',
      signature: `y${year}:loan:risk:${state.bankLoan.yearsLeft}`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'bank_loan',
    });
  }
  if (financials.net < 0 && state.budget >= 0) {
    list.push({
      id: 'proj_loss',
      title: 'Projected Season Deficit',
      detail: 'Annual expenses currently outpace projected commercial & ticket income.',
      tone: 'amber',
      category: 'decision',
      ctaLabel: 'Ledger',
      icon: 'fa-chart-line',
      signature: `y${year}:proj:loss`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'ledger',
    });
  }

  // 10. Pre-Season Supercup Fixture Available
  if (context?.supercupEligible) {
    list.push({
      id: 'supercup_available',
      title: context.supercupTitle ? `${context.supercupTitle} Ready` : 'Supercup Fixture Ready',
      detail: 'Play your pre-season silverware clash before kicking off the league campaign.',
      tone: 'emerald',
      category: 'opportunity',
      ctaLabel: 'Play Match',
      icon: 'fa-trophy',
      signature: `y${year}:supercup`,
      dismissOnClick: true,
      actionTab: 'overview',
      actionId: 'supercup',
    });
  }

  // 11. Unclaimed TV Cup Jackpot
  if (state.tvCupJackpotAvailable && !state.tvCupJackpotClaimed && !isReserve) {
    list.push({
      id: 'tv_cup_jackpot',
      title: 'TV Cup Jackpot Unclaimed',
      detail: 'A televised cup broadcast bonus is waiting to be collected in Commercial.',
      tone: 'emerald',
      category: 'opportunity',
      ctaLabel: 'Claim',
      icon: 'fa-tv',
      signature: `y${year}:tvjackpot`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'commercial_desk',
    });
  }

  // 12. Ready Academy Graduates
  const readyYouth = (state.youthPipeline || []).filter(
    (y) => (y.status === 'ready' || (typeof y.timer === 'number' && y.timer <= 0)) && y.status !== 'loaned'
  ).length;
  if (readyYouth > 0) {
    list.push({
      id: 'youth_ready',
      title: `${readyYouth} Academy Prospect${readyYouth > 1 ? 's' : ''} Ready`,
      detail: 'Graduates are ready for first-team call-up in Squad & Youth.',
      tone: 'emerald',
      category: 'opportunity',
      ctaLabel: 'Academy',
      icon: 'fa-seedling',
      signature: `y${year}:youth:${readyYouth}`,
      dismissOnClick: true,
      actionTab: 'squad',
      actionId: 'youth_academy',
    });
  }

  // 13. Unspent Director Skill Points Ready to Unlock a Perk
  const unlockedSkillsCount = (state.managerSkills || []).length;
  const totalSkillsCount = Object.keys(MANAGER_SKILLS).length;
  const nextSkillCost = getNextManagerSkillCost(unlockedSkillsCount);
  const availableDP = state.skillPoints || 0;
  if (unlockedSkillsCount < totalSkillsCount && availableDP >= nextSkillCost) {
    list.push({
      id: 'skill_points_unspent',
      title: `Director Perk Ready (${availableDP} DP)`,
      detail: `You have enough Director Points (${nextSkillCost} DP needed) to unlock a permanent perk.`,
      tone: 'emerald',
      category: 'opportunity',
      ctaLabel: 'Unlock',
      icon: 'fa-bolt',
      signature: `y${year}:skills:${unlockedSkillsCount}:${nextSkillCost}`,
      dismissOnClick: true,
      actionTab: 'board',
      actionId: 'manager_skills',
    });
  }

  // 14. Stadium Naming Rights Opportunity
  if (!state.stadiumNamingRights && !isReserve && state.namingRightsSignedYear !== year) {
    list.push({
      id: 'naming_rights',
      title: 'Stadium Naming Rights Available',
      detail: 'Monetize your ground with a multi-year corporate naming partner.',
      tone: 'emerald',
      category: 'opportunity',
      ctaLabel: 'Explore',
      icon: 'fa-signature',
      signature: `y${year}:naming_rights`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'naming_rights',
    });
  }

  // 15. 365-Day Non-Matchday Arena Event Slot (Concert / NFL Showcase / Esports Finals)
  const stadiumCap = state.club?.stadium || 0;
  if (!isReserve && state.arenaEventBookedYear !== year && stadiumCap >= 15000) {
    const unlockedArenaEvents = getNonMatchdayArenaEvents({
      stadiumCap,
      country: state.club?.country || 'GER',
      tier: state.club?.tier || 1,
      isReserve,
      clubName: state.club?.name,
    }).filter((e) => e.unlocked);
    if (unlockedArenaEvents.length > 0) {
      list.push({
        id: 'arena_event_slot',
        title: 'Non-Matchday Arena Event Open',
        detail: `${unlockedArenaEvents.length} stadium showcase option${unlockedArenaEvents.length > 1 ? 's' : ''} ready to book in Venue.`,
        tone: 'sky',
        category: 'opportunity',
        ctaLabel: 'Book',
        icon: 'fa-calendar-check',
        signature: `y${year}:arena:${unlockedArenaEvents.length}`,
        dismissOnClick: true,
        actionTab: 'infrastructure',
        actionId: 'arena_events',
      });
    }
  }

  // 16. Seasonal Sponsor Pitch Slots
  const remainingPitches = 3 - (state.sponsorsPitchedThisSeason || 0);
  if (remainingPitches > 0) {
    list.push({
      id: 'sponsor_slots',
      title: `${remainingPitches} Sponsor Pitch${remainingPitches > 1 ? 'es' : ''} Remaining`,
      detail: 'Visit the Commercial desk to pitch upfront and bonus deals.',
      tone: 'sky',
      category: 'opportunity',
      ctaLabel: 'Pitch',
      icon: 'fa-handshake',
      signature: `y${year}:sponsors:${remainingPitches}`,
      dismissOnClick: true,
      actionTab: 'commercial',
      actionId: 'commercial_sponsors',
    });
  }

  return list.sort((a, b) => TONE_PRIORITY[a.tone] - TONE_PRIORITY[b.tone]);
};

export type StadiumVenueMode = 'auto' | 'home' | 'away';

/**
 * Resolves whether the 3D stadium viewport should render the user's Home venue
 * or the opponent's Away venue.
 * - In `'auto'` mode (default), active simulated fixtures automatically switch back and forth
 *   between Home (`isHome: true`) and Away (`isHome: false`) stadiums on every matchday.
 * - Pre-kickoff / non-matchday views default to `'home'` unless manually toggled to `'away'`.
 * - Empty showcase bowls, World Cup neutral arenas, and missing opponents always lock to `'home'`.
 */
export function resolveActiveStadiumVenueView(params: {
  venueMode: StadiumVenueMode;
  canToggleAwayVenue: boolean;
  currentOutcome?: Pick<MatchdayOutcome, 'isHome'> | null;
}): 'home' | 'away' {
  const { venueMode, canToggleAwayVenue, currentOutcome } = params;
  if (!canToggleAwayVenue) return 'home';
  if (venueMode === 'home') return 'home';
  if (venueMode === 'away') return 'away';
  if (currentOutcome && currentOutcome.isHome === false) {
    return 'away';
  }
  return 'home';
}

export interface MatchdayFanColorAssignment {
  userHomeColor: string;
  opponentHomeColor: string;
  homeFanColor: string;
  awayFanColor: string;
}

/**
 * Guarantees exact 1:1 Home <-> Away fan section color symmetry whenever the stadium switches:
 * - At Home (`isViewingAwayStadium === false`):
 *     Home stands = user's club home color, Away fan section = opponent's club home color.
 * - At Away (`isViewingAwayStadium === true`):
 *     Home stands = opponent's club home color, Away fan section = user's club home color.
 * Honors custom club kit primary color when the user customized their club kit.
 */
export function resolveMatchdayHomeAndAwayFanColors(params: {
  userClub: Partial<Club>;
  opponentClub?: Partial<Club> | { name?: string; color?: string } | null;
  fallbackOpponentColor?: string;
  isViewingAwayStadium: boolean;
}): MatchdayFanColorAssignment {
  const { userClub, opponentClub, fallbackOpponentColor, isViewingAwayStadium } = params;
  const customKitPrimary = userClub.customKit?.home?.primaryColor;
  const baseUserHex = getClubCampusColors(userClub).primary;
  const userHomeColor = (
    customKitPrimary && /^#?[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$/.test(customKitPrimary.trim())
      ? normalizeHex(customKitPrimary, baseUserHex)
      : baseUserHex
  ).toUpperCase();
  const opponentHomeColor = getClubCampusColors({
    name: opponentClub?.name,
    color: opponentClub?.color || fallbackOpponentColor || '#DC2626',
  }).primary.toUpperCase();

  return {
    userHomeColor,
    opponentHomeColor,
    homeFanColor: isViewingAwayStadium ? opponentHomeColor : userHomeColor,
    awayFanColor: isViewingAwayStadium ? userHomeColor : opponentHomeColor,
  };
}



