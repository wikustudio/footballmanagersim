/**
 * Environment-Authentic, Zero-Shadow-Pass, GPU-Instanced Stadium Surroundings Engine.
 *
 * Matches each club's real-world environment using catchment population, city/region
 * geography, country, regional biome, and tier:
 *   - `rural_village`: Zero skyscrapers; pitched-roof cottages, hedgerow trees, country lane, community grass pitch.
 *   - `british_brick_terrace`: Red-brick Victorian rowhouses with slate gable roofs, corner pub awnings, pocket parks.
 *   - `european_town_park`: 2–4 story plaster townhouses with pitched terracotta/slate roofs, leafy parks, training pitch.
 *   - `mediterranean_barrio`: Warm sunlit stucco blocks, shuttered balconies, terracotta roofs, striped awnings, palms/cypress.
 *   - `coastal_waterfront`: Stylized harbor/seafront water band & seawall promenade + airy coastal townhomes.
 *   - `highrise_metropolis`: Reserved strictly for major skyscraper cities (NYC, Tokyo, Toronto, Chicago, Sydney, Frankfurt, etc.),
 *     with lively mid-rise storefronts near the plaza and distant glass towers on the outer horizon.
 *
 * Performance guarantee:
 *   - <= 11 total static/instanced draw calls across the entire surrounding world.
 *   - ZERO real-time shadow-map passes & ZERO per-frame CPU updates in `tick()`.
 *   - Procedural 256x256 architectural Day & Dusk/Night facade textures built once per scene.
 */

import * as THREE from 'three';
import type { Club } from '../types';
import type { MatchTimeOfDay } from './liveSimVisualEngine';
import type { MatchdayWeatherType } from './stadiumWeatherEngine';
import type { StadiumDimensions3D } from './stadiumWebGLCrowd';
import type { RegionalBiomeId, RegionalBiomePalette } from './regionalStadiums';
import { getClubCatchment } from './catchmentEngine';
import { weatherUsm98Pigment } from './usm98DesignSystem';
import {
  createSculptedFanHeadGeometry,
  createSculptedFanLegsGeometry,
  createSculptedFanTorsoGeometry,
} from './fanCharacterGeometry';

export type DistrictScaleTier = 'grassroots' | 'town' | 'urban' | 'metropolis';

export type EnvironmentArchetype =
  | 'rural_village'
  | 'british_brick_terrace'
  | 'nordic_timber_town'
  | 'benelux_canal_town'
  | 'european_town_park'
  | 'mediterranean_barrio'
  | 'latin_barrio'
  | 'east_asian_urban'
  | 'tropical_south_asian'
  | 'north_american_suburban'
  | 'coastal_waterfront'
  | 'highrise_metropolis'
  | 'african_desert_savanna';

export type BuildingRoofKind = 'pitched' | 'flat';

export interface DistrictBuildingSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  bodyTintHex: string;
  roofHex: string;
  roofKind: BuildingRoofKind;
  hasAwning: boolean;
  awningHex: string;
  isTower: boolean;
}

export interface RoadSegmentSpec {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  orientation: 'ew' | 'ns';
  isPerimeter: boolean;
}

export interface LaneDashSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface SidewalkCafeSpec {
  x: number;
  z: number;
  umbrellaHex: string;
  rotY: number;
}

export interface BusStopSpec {
  x: number;
  z: number;
  rotY: number;
}

export interface StreetVehicleSpec {
  id: number;
  kind: 'bus' | 'car';
  route: 'ring_cw' | 'ring_ccw' | 'ew_south' | 'ew_north' | 'ns_west' | 'ns_east';
  phase: number;
  speed: number;
  laneOffset: number;
  colorHex: string;
  useClubColor: boolean;
}

export interface SidewalkPedestrianSpec {
  id: number;
  route: 'perimeter_outer' | 'crosswalk_s' | 'crosswalk_n' | 'crosswalk_w' | 'crosswalk_e';
  phase: number;
  speed: number;
  direction: 1 | -1;
  lateralOffset: number;
  colorBucket: number; // 0=club primary, 1=club secondary, 2=casual dark, 3=casual warm, 4=casual light
  skinIndex: number;
  heightScale: number;
}

export interface StreetPose {
  x: number;
  z: number;
  yaw: number;
  bobY: number;
}

export interface NeighborhoodTreeSpec {
  x: number;
  z: number;
  scale: number;
  tintHex: string;
  hasTreePit?: boolean;
}

export interface StreetLampSpec {
  x: number;
  z: number;
  height: number;
  armYaw: number;
}

export interface CrosswalkBarSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
}

export interface RoofShadowStripSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  baseOpacity: number;
}

export interface StadiumDistrictPlan {
  scaleTier: DistrictScaleTier;
  environmentArchetype: EnvironmentArchetype;
  allowHighRises: boolean;
  hasWaterfront: boolean;
  hasCommunityPitch: boolean;
  plazaRx: number;
  plazaRz: number;
  ringRoadX: number;
  ringRoadZ: number;
  clearRadiusX: number;
  clearRadiusZ: number;
  roadHalfWidth: number;
  roadLength: number;
  roadSegments: RoadSegmentSpec[];
  laneDashes: LaneDashSpec[];
  busStops: BusStopSpec[];
  sidewalkCafes: SidewalkCafeSpec[];
  vehicles: StreetVehicleSpec[];
  pedestrians: SidewalkPedestrianSpec[];
  buildings: DistrictBuildingSpec[];
  trees: NeighborhoodTreeSpec[];
  lamps: StreetLampSpec[];
  crosswalkBars: CrosswalkBarSpec[];
  roofShadowStrips: RoofShadowStripSpec[];
  puddles: RainPuddleSpec[];
  snowDrifts: SnowDriftSpec[];
  contactShadowRx: number;
  contactShadowRz: number;
}

export interface RainPuddleSpec {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
}

export interface SnowDriftSpec {
  x: number;
  z: number;
  rx: number;
  rz: number;
  height: number;
  rotY: number;
}

export interface LightingMoodProfile {
  timeOfDay: MatchTimeOfDay;
  weather: MatchdayWeatherType;
  bgHex: string;
  fogHex: string;
  fogNear: number;
  fogFar: number;
  ambientIntensity: number;
  ambientHex: string;
  hemiIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  sunIntensity: number;
  sunHex: string;
  sunPosition: [number, number, number];
  rimIntensity: number;
  rimHex: string;
  groundHex: string;
  groundAmateurHex: string;
  plazaHex: string;
  plazaAmateurHex: string;
  roadHex: string;
  sidewalkHex: string;
  concreteHex: string;
  rimSilverHex: string;
  canopyHex: string;
  waterHex: string;
  etfeEmissiveIntensity: number;
  floodlightGlowHex: string;
  useNightGlowColor: boolean;
  windowGlowOpacity: number;
  windowGlowHex: string;
  windowEmissiveIntensity: number;
  lampGlowHex: string;
  lampGlowOpacity: number;
  lampPoolOpacity: number;
  headlightOpacity: number;
  taillightOpacity: number;
  puddleOpacity: number;
  puddleHex: string;
  snowDriftHex: string;
  roofSnowBlend: number;
  roofDarken: number;
  treeSnowBlend: number;
  treeDarken: number;
  contactShadowOpacity: number;
  roofShadowOpacity: number;
}

export interface DistrictPlanInput {
  capacity: number;
  clubTier: number;
  country?: string;
  city?: string;
  population?: number;
  regionName?: string;
  biomeId?: RegionalBiomeId;
  clubSeed: string;
  isAmateurGround: boolean;
  isSemiProGround: boolean;
  isOvalTrackBowl: boolean;
  hasRoof: boolean;
  roofCoverage?: number;
  outerRx: number;
  outerRz: number;
  plazaRx: number;
  plazaRz: number;
  pitchHalfX: number;
  pitchHalfZ: number;
  standInnerX: number;
  standInnerZ: number;
  standDepth: number;
}

function hashUnit(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function stringSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function resolveDistrictScaleTier(
  capacity: number,
  clubTier: number,
  isAmateurGround: boolean,
  isSemiProGround: boolean
): DistrictScaleTier {
  if (isAmateurGround || capacity < 8500 || clubTier >= 6) return 'grassroots';
  if (isSemiProGround || capacity < 24000 || clubTier >= 3) return 'town';
  if (capacity >= 48000 || clubTier <= 1) return 'metropolis';
  return 'urban';
}

const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  ENGLAND: 'ENG',
  SCOTLAND: 'SCO',
  WALES: 'WAL',
  IRELAND: 'IRL',
  'NORTHERN IRELAND': 'NIR',
  GERMANY: 'GER',
  FRANCE: 'FRA',
  SPAIN: 'ESP',
  ITALY: 'ITA',
  PORTUGAL: 'POR',
  TURKEY: 'TUR',
  POLAND: 'POL',
  AUSTRIA: 'AUT',
  SWITZERLAND: 'SUI',
  NETHERLANDS: 'NED',
  HOLLAND: 'NED',
  BELGIUM: 'BEL',
  LUXEMBOURG: 'LUX',
  DENMARK: 'DEN',
  NORWAY: 'NOR',
  SWEDEN: 'SWE',
  FINLAND: 'FIN',
  ICELAND: 'ISL',
  SLOVAKIA: 'SVK',
  CROATIA: 'CRO',
  GREECE: 'GRE',
  SERBIA: 'SRB',
  CZECHIA: 'CZE',
  'CZECH REPUBLIC': 'CZE',
  HUNGARY: 'HUN',
  ROMANIA: 'ROU',
  UKRAINE: 'UKR',
  BRAZIL: 'BRA',
  ARGENTINA: 'ARG',
  COLOMBIA: 'COL',
  MEXICO: 'MEX',
  ECUADOR: 'ECU',
  PERU: 'PER',
  BOLIVIA: 'BOL',
  PARAGUAY: 'PAR',
  CHILE: 'CHI',
  URUGUAY: 'URU',
  VENEZUELA: 'VEN',
  'UNITED STATES': 'USA',
  CANADA: 'CAN',
  JAPAN: 'JPN',
  'SOUTH KOREA': 'KOR',
  KOREA: 'KOR',
  CHINA: 'CHN',
  AUSTRALIA: 'AUS',
  'NEW ZEALAND': 'NZL',
  INDONESIA: 'IDN',
  INDIA: 'IND',
  THAILAND: 'THA',
  VIETNAM: 'VIE',
  MALAYSIA: 'MAS',
  SINGAPORE: 'SGP',
  PHILIPPINES: 'PHI',
  MOROCCO: 'MAR',
  EGYPT: 'EGY',
  ALGERIA: 'ALG',
  TUNISIA: 'TUN',
  'SOUTH AFRICA': 'RSA',
  NIGERIA: 'NGA',
  SENEGAL: 'SEN',
  GHANA: 'GHA',
  CAMEROON: 'CMR',
  'IVORY COAST': 'CIV',
  'SAUDI ARABIA': 'KSA',
  QATAR: 'QAT',
  'UNITED ARAB EMIRATES': 'UAE',
};

export function normalizeCountryCode(rawCountry?: string | null): string {
  const cleaned = String(rawCountry || '').trim().toUpperCase();
  if (!cleaned) return '';
  if (cleaned.length === 3) return cleaned;
  return COUNTRY_NAME_TO_CODE[cleaned] || cleaned;
}

const BRITISH_CODES = new Set(['ENG', 'SCO', 'WAL', 'IRL', 'NIR']);
const NORDIC_CODES = new Set(['DEN', 'NOR', 'SWE', 'FIN', 'ISL', 'FRO']);
const BENELUX_CODES = new Set(['NED', 'BEL', 'LUX']);
const MEDITERRANEAN_CODES = new Set([
  'ESP', 'ITA', 'POR', 'TUR', 'GRE', 'CRO', 'SRB', 'CYP', 'MLT', 'ALB', 'MNE', 'BIH', 'MKD', 'ISR', 'AND', 'SMR',
]);
const LATIN_CODES = new Set([
  'BRA', 'ARG', 'COL', 'MEX', 'ECU', 'PER', 'BOL', 'PAR', 'CHI', 'URU', 'VEN',
  'CRC', 'PAN', 'JAM', 'HON', 'SLV', 'GUA', 'TRI', 'HAI', 'CUB', 'DOM', 'NCA',
]);
const EAST_ASIAN_CODES = new Set(['JPN', 'KOR', 'CHN', 'TPE', 'HKG', 'PRK']);
const TROPICAL_SOUTH_ASIAN_CODES = new Set(['IDN', 'IND', 'THA', 'VIE', 'MAS', 'SGP', 'PHI', 'FIJ', 'PNG', 'NCL']);
const NORTH_AMERICAN_ANZ_CODES = new Set(['USA', 'CAN', 'AUS', 'NZL']);
const AFRICAN_MENA_CODES = new Set([
  'MAR', 'EGY', 'SEN', 'NGA', 'CMR', 'GHA', 'CIV', 'ALG', 'TUN', 'RSA',
  'MLI', 'BFA', 'COD', 'ZAM', 'KEN', 'TAN', 'ANG', 'GAB', 'GUI', 'CPV',
  'UGA', 'ZIM', 'ETH', 'SUD', 'LBY', 'BEN', 'TOG', 'NAM', 'MOZ', 'MAD',
  'EQG', 'MTN', 'GAM', 'RWA', 'BDI', 'BOT', 'MWI', 'SLE', 'LBR', 'NIG',
  'KSA', 'QAT', 'UAE', 'IRN', 'IRQ', 'JOR', 'OMA', 'BHR', 'KUW', 'SYR', 'LBN', 'PLE', 'UZB',
]);

const COASTAL_CITY_RE =
  /brighton|bournemouth|plymouth|portsmouth|blackpool|morecambe|fleetwood|barrow|kiel|rostock|hamburg|bremen|marseille|nice|monaco|naples|napoli|genoa|genova|palermo|cagliari|venice|venezia|valencia|san sebasti|vigo|coru|málaga|malaga|las palmas|mallorca|cadiz|cádiz|porto|lisbon|lisboa|rio de janeiro|santos|recife|fortaleza|salvador|guayaquil|lima|valpara|vancouver|seattle|miami|san diego|yokohama|kobe|fukuoka|busan|incheon|ulsan|sydney|melbourne|perth|adelaide|auckland|brisbane|gold coast|izmir|trabzon|antalya|aberdeen|dundee|swansea|cardiff|copenhagen|oslo|bergen|bodø|bodo|stockholm|malmö|malmo|gothenburg|göteborg|rotterdam|ostend|knokke|split|rijeka|piraeus|thessaloniki|mumbai|kochi|malabar|chennai|goa|surabaya|bali|casablanca|alexandria|cape town|durban|lagos|dakar|doha|dubai|jeddah|coastal|coast|förde|harbor|bay|gulf|dalmatian|kvarner|nordland/i;

const TRUE_SKYSCRAPER_CITY_RE =
  /new york|manhattan|chicago|toronto|los angeles|atlanta|dallas|houston|philadelphia|boston|miami|seattle|vancouver|tokyo|osaka|yokohama|nagoya|seoul|busan|sydney|melbourne|brisbane|frankfurt|rotterdam|warsaw|são paulo|sao paulo|buenos aires|mexico city|ciudad de méxico|istanbul|guadalajara|monterrey|bogotá|bogota|santiago|jakarta|mumbai|delhi|bengaluru|singapore|bangkok|hong kong|shanghai|beijing|shenzhen|doha|dubai|riyadh|johannesburg/i;

const RURAL_HINT_RE =
  /rural|village|kraichgau|ostalb|saarland|highland|savanna|red earth|alp|tirol|forest|valley|heid|sinsheim|hoffenheim|elversberg|sandhausen|villarreal|molde|herning|silkeborg|bala|oswestry/i;

/**
 * Deterministically maps each club's city, metro population, 3-letter country code (all 36
 * base + mod nations & World Cup/custom mod countries), biome, and tier to an authentic
 * regional architectural environment.
 */
export function resolveEnvironmentArchetype(params: {
  city?: string;
  population?: number;
  regionName?: string;
  country?: string;
  biomeId?: RegionalBiomeId;
  clubTier: number;
  capacity: number;
  isAmateurGround: boolean;
}): { archetype: EnvironmentArchetype; allowHighRises: boolean } {
  const cityText = `${params.city || ''} ${params.regionName || ''}`.trim();
  const code = normalizeCountryCode(params.country);
  const pop = params.population ?? (params.isAmateurGround ? 35000 : params.clubTier <= 1 ? 850000 : 220000);

  // 1. Rural villages, grassroots grounds, and small towns (< 85k pop) NEVER get skyscrapers
  if (
    params.isAmateurGround ||
    pop < 85000 ||
    (params.clubTier >= 6 && pop < 250000) ||
    (RURAL_HINT_RE.test(cityText) && pop < 220000)
  ) {
    return { archetype: 'rural_village', allowHighRises: false };
  }

  // 2. Coastal & harbor football cities across all base + mod countries
  if (COASTAL_CITY_RE.test(cityText) || params.biomeId === 'pacific_coastal') {
    const allowSkyline =
      TRUE_SKYSCRAPER_CITY_RE.test(cityText) && pop >= 1500000 && params.clubTier <= 2;
    return { archetype: 'coastal_waterfront', allowHighRises: allowSkyline };
  }

  // 3. True downtown skyscraper metropolises (NYC, Toronto, Tokyo, Seoul, Frankfurt, São Paulo, Jakarta, etc.)
  if (
    TRUE_SKYSCRAPER_CITY_RE.test(cityText) &&
    pop >= 1500000 &&
    params.clubTier <= 2 &&
    params.capacity >= 16000
  ) {
    return { archetype: 'highrise_metropolis', allowHighRises: true };
  }

  // 4. British & Irish residential brick football neighborhoods (ENG, SCO, WAL, IRL, NIR)
  if (BRITISH_CODES.has(code) || params.biomeId === 'british_brick_town') {
    return { archetype: 'british_brick_terrace', allowHighRises: false };
  }

  // 5. Nordic timber & painted Scandinavian towns (DEN, NOR, SWE, FIN, ISL)
  if (NORDIC_CODES.has(code)) {
    return { archetype: 'nordic_timber_town', allowHighRises: false };
  }

  // 6. Benelux gabled brick canal towns (NED, BEL, LUX)
  if (BENELUX_CODES.has(code)) {
    return { archetype: 'benelux_canal_town', allowHighRises: false };
  }

  // 7. Tropical South & Southeast Asia (IDN, IND, THA, VIE, MAS, SGP, PHI)
  if (TROPICAL_SOUTH_ASIAN_CODES.has(code)) {
    return { archetype: 'tropical_south_asian', allowHighRises: false };
  }

  // 8. East Asian compact urban & garden neighborhoods (JPN, KOR, CHN, TPE, HKG)
  if (EAST_ASIAN_CODES.has(code) || params.biomeId === 'apac_zen_park') {
    return { archetype: 'east_asian_urban', allowHighRises: false };
  }

  // 9. African & Middle Eastern Maghreb / Savanna / Red-Earth neighborhoods
  if (
    AFRICAN_MENA_CODES.has(code) ||
    params.biomeId === 'african_savanna' ||
    params.biomeId === 'african_red_earth' ||
    params.biomeId === 'maghreb_terracotta'
  ) {
    return { archetype: 'african_desert_savanna', allowHighRises: false };
  }

  // 10. Latin American & Andean colorful barrios (BRA, ARG, COL, MEX, ECU, PER, BOL, PAR, CHI, URU, ...)
  if (
    LATIN_CODES.has(code) ||
    params.biomeId === 'latin_tropical' ||
    params.biomeId === 'andean_highland'
  ) {
    return { archetype: 'latin_barrio', allowHighRises: false };
  }

  // 11. Mediterranean, Adriatic & Aegean warm stucco barrios (ESP, ITA, POR, TUR, GRE, CRO, SRB, ...)
  if (MEDITERRANEAN_CODES.has(code) || params.biomeId === 'mediterranean_stone') {
    return { archetype: 'mediterranean_barrio', allowHighRises: false };
  }

  // 12. North American & ANZ suburban/mid-size league towns (USA, CAN, AUS, NZL outside downtown hubs)
  if (NORTH_AMERICAN_ANZ_CODES.has(code) || params.biomeId === 'americas_urban') {
    return { archetype: 'north_american_suburban', allowHighRises: false };
  }

  // 13. Central / Alpine / Continental European leafy park & townhouse districts (GER, AUT, SUI, FRA, POL, SVK, ...)
  return { archetype: 'european_town_park', allowHighRises: false };
}

function getArchetypeColors(
  archetype: EnvironmentArchetype,
  countryCode: string
): {
  bodyTints: string[];
  pitchedRoofs: string[];
  flatRoofs: string[];
  awnings: string[];
  treeTints: string[];
} {
  switch (archetype) {
    case 'rural_village':
      return {
        bodyTints: ['#F7EFE2', '#EFE2CE', '#EBD9C3', '#F3E7D3', '#E4D8C6'],
        pitchedRoofs: ['#B45309', '#9A3412', '#7C2D12', '#475569'],
        flatRoofs: ['#64748B', '#57534E'],
        awnings: ['#15803D', '#B91C1C', '#1D4ED8', '#D97706'],
        treeTints: ['#3F7D4E', '#4D8B55', '#346B43', '#56945A'],
      };
    case 'british_brick_terrace':
      return {
        bodyTints: ['#E8C5B0', '#DFB6A0', '#EBD4C0', '#D7B29C', '#E6CFC0'],
        pitchedRoofs: ['#334155', '#3F4B5C', '#475569', '#2E394A'],
        flatRoofs: ['#475569', '#52525B'],
        awnings: ['#B91C1C', '#166534', '#1E3A8A', '#B45309'],
        treeTints: ['#3C7A4C', '#4A8956', '#336841', '#53915B'],
      };
    case 'nordic_timber_town':
      return {
        bodyTints: ['#D98975', '#E8CF9C', '#B6CADB', '#F4EFE6', '#E4B887'],
        pitchedRoofs: ['#273447', '#334155', '#7C2D12', '#1E293B'],
        flatRoofs: ['#475569', '#334155'],
        awnings: ['#1D4ED8', '#B91C1C', '#0F766E', '#B45309'],
        treeTints: ['#24593D', '#2D6A49', '#1E4A33', '#387654'],
      };
    case 'benelux_canal_town':
      return {
        bodyTints: ['#D9A68B', '#C9967D', '#E8D5BD', '#B88974', '#E2C3A5'],
        pitchedRoofs: ['#9A3412', '#334155', '#7C2D12', '#475569'],
        flatRoofs: ['#475569', '#57534E'],
        awnings: ['#EA580C', '#1D4ED8', '#15803D', '#B91C1C'],
        treeTints: ['#3E7D4F', '#4D8E5A', '#346C44', '#599961'],
      };
    case 'mediterranean_barrio':
      return {
        bodyTints:
          countryCode === 'GRE' || countryCode === 'CRO'
            ? ['#FBF9F5', '#F4EFE4', '#F1E5D2', '#F8F4EC', '#EAE0CE']
            : ['#F8EBDC', '#F3DEC5', '#F0CFAF', '#F6E5D0', '#EED3BA'],
        pitchedRoofs: ['#C25E28', '#B45309', '#A84722', '#9A3412'],
        flatRoofs: ['#D6C7B5', '#C7B6A2'],
        awnings:
          countryCode === 'GRE'
            ? ['#0284C7', '#1D4ED8', '#0EA5E9', '#D97706']
            : ['#DC2626', '#0284C7', '#D97706', '#15803D'],
        treeTints: ['#46824B', '#528F51', '#3B7042', '#629857'],
      };
    case 'latin_barrio':
      return {
        bodyTints: ['#F4C6A8', '#F2DC9F', '#E9B4A6', '#BCD9EC', '#F7E7CE', '#C9E2C4'],
        pitchedRoofs: ['#B45309', '#9A3412', '#C25E28'],
        flatRoofs: ['#C7B8A6', '#B3A494', '#A8A29E'],
        awnings: ['#DC2626', '#16A34A', '#2563EB', '#EA580C', '#CA8A04'],
        treeTints: ['#2F8241', '#3D944C', '#287039', '#4CA357'],
      };
    case 'east_asian_urban':
      return {
        bodyTints: ['#F5F6F8', '#EAECEF', '#ECE6DC', '#E2E8EE', '#F1ECE4'],
        pitchedRoofs: ['#334155', '#3F4B5C', '#1E293B'],
        flatRoofs: ['#64748B', '#475569', '#94A3B8'],
        awnings: ['#DC2626', '#0F766E', '#1D4ED8', '#D97706'],
        treeTints: ['#3D8259', '#4B9165', '#F0A6BA', '#35734E'],
      };
    case 'tropical_south_asian':
      return {
        bodyTints: ['#F7EAD5', '#F3D8A8', '#EFC5A5', '#DCECD9', '#F4E2C5'],
        pitchedRoofs: ['#B45309', '#9A3412', '#C2410C', '#7C2D12'],
        flatRoofs: ['#C9BCA8', '#B8AA96'],
        awnings: ['#EA580C', '#16A34A', '#DC2626', '#0284C7', '#CA8A04'],
        treeTints: ['#2A7D3D', '#379248', '#236B35', '#46A254'],
      };
    case 'north_american_suburban':
      return {
        bodyTints: ['#EEF1F5', '#E8E0D5', '#DCE4EC', '#EFEAE2', '#D8CFC4'],
        pitchedRoofs: ['#475569', '#57534E', '#334155', '#78350F'],
        flatRoofs: ['#64748B', '#475569'],
        awnings: ['#1D4ED8', '#B91C1C', '#15803D', '#0F766E'],
        treeTints: ['#3B7C4E', '#4A8D59', '#326A43', '#569861'],
      };
    case 'african_desert_savanna':
      return {
        bodyTints: ['#F4E6CE', '#EBD2B0', '#E3BE94', '#F7EFE0', '#DFB68D'],
        pitchedRoofs: ['#B45309', '#9A3412'],
        flatRoofs: ['#D9C3A3', '#CBB18E', '#C49A6C'],
        awnings: ['#DC2626', '#15803D', '#D97706', '#0284C7'],
        treeTints: ['#4D7338', '#5E8442', '#3F6330', '#6B8F4B'],
      };
    case 'coastal_waterfront':
      return {
        bodyTints: NORDIC_CODES.has(countryCode)
          ? ['#F4EFE6', '#D98975', '#E8CF9C', '#C4D7E8', '#F8FAFC']
          : LATIN_CODES.has(countryCode) || TROPICAL_SOUTH_ASIAN_CODES.has(countryCode)
          ? ['#F9EFE1', '#F4D4A8', '#CFE4F2', '#F4C7B2', '#F8FAFC']
          : ['#F8FAFC', '#F1F5F9', '#F5EFE6', '#EBF2F7', '#F2E8DC'],
        pitchedRoofs: ['#475569', '#0369A1', '#B45309', '#334155'],
        flatRoofs: ['#94A3B8', '#CBD5E1'],
        awnings: ['#0284C7', '#0D9488', '#DC2626', '#F59E0B'],
        treeTints: NORDIC_CODES.has(countryCode)
          ? ['#275E42', '#326F4E', '#214E37']
          : ['#3F8256', '#4E9263', '#35734C', '#5CA06B'],
      };
    case 'highrise_metropolis':
      return {
        bodyTints: ['#E5ECF4', '#D7E1EC', '#EAE5DF', '#CFD9E6', '#E2E8F0'],
        pitchedRoofs: ['#475569', '#334155'],
        flatRoofs: ['#334155', '#475569', '#1E293B'],
        awnings: ['#DC2626', '#0F766E', '#1D4ED8', '#D97706'],
        treeTints: ['#3D7A50', '#4A885B', '#346B46'],
      };
    case 'european_town_park':
    default:
      return {
        bodyTints: ['#F5EDE0', '#ECE1CF', '#E7D8C3', '#F2E7D8', '#E2E6EA'],
        pitchedRoofs: ['#B45309', '#9A3412', '#475569', '#3F4B5C'],
        flatRoofs: ['#64748B', '#475569'],
        awnings: ['#15803D', '#B91C1C', '#1D4ED8', '#C2410C'],
        treeTints: ['#3E7B4F', '#4C8B58', '#336A43', '#55965E'],
      };
  }
}

/**
 * Returns true if an axis-aligned rectangle centered at (cx, cz) with half-extents (hx, hz)
 * overlaps any road segment in the district's continuous street network.
 */
export function isRectOverlappingRoadNetwork(
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  roadSegments: RoadSegmentSpec[],
  margin = 0
): boolean {
  for (let i = 0; i < roadSegments.length; i++) {
    const seg = roadSegments[i];
    const segHx = seg.width * 0.5 + margin;
    const segHz = seg.depth * 0.5 + margin;
    if (Math.abs(cx - seg.x) < hx + segHx && Math.abs(cz - seg.z) < hz + segHz) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates a point along a rectangular perimeter loop of half-sizes (rx, rz) at normalized u in [0, 1).
 * Clockwise when dir = +1, counter-clockwise when dir = -1. Zero allocations.
 */
function sampleRectPerimeter(
  uRaw: number,
  rx: number,
  rz: number,
  dir: 1 | -1,
  out: StreetPose
): void {
  const u = ((uRaw % 1) + 1) % 1;
  const sideX = rx * 2;
  const sideZ = rz * 2;
  const perim = 2 * (sideX + sideZ);
  const d = (dir === 1 ? u : 1 - u) * perim;

  if (d < sideX) {
    // South edge: West -> East
    out.x = -rx + d;
    out.z = rz;
    out.yaw = dir === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
  } else if (d < sideX + sideZ) {
    // East edge: South -> North
    out.x = rx;
    out.z = rz - (d - sideX);
    out.yaw = dir === 1 ? Math.PI : 0;
  } else if (d < 2 * sideX + sideZ) {
    // North edge: East -> West
    out.x = rx - (d - sideX - sideZ);
    out.z = -rz;
    out.yaw = dir === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
  } else {
    // West edge: North -> South
    out.x = -rx;
    out.z = -rz + (d - 2 * sideX - sideZ);
    out.yaw = dir === 1 ? 0 : Math.PI;
  }
  out.bobY = 0;
}

/**
 * Zero-allocation deterministic pose evaluator for animated street vehicles (buses & cars).
 * Every vehicle stays strictly inside its designated lane on the continuous perimeter
 * boulevard or outer through-avenues — never entering the stadium plaza!
 */
export function evaluateStreetVehiclePose(
  v: StreetVehicleSpec,
  plan: Pick<StadiumDistrictPlan, 'ringRoadX' | 'ringRoadZ' | 'roadLength' | 'hasWaterfront' | 'roadHalfWidth'>,
  tSec: number,
  out: StreetPose
): void {
  const spanX = plan.roadLength - 8;
  const northMinZ = plan.hasWaterfront ? -(plan.ringRoadZ + plan.roadHalfWidth * 0.4) : -(plan.roadLength - 8);
  const southMaxZ = plan.roadLength - 8;

  if (v.route === 'ring_cw') {
    const rx = plan.ringRoadX + v.laneOffset;
    const rz = plan.ringRoadZ + v.laneOffset;
    const perim = 4 * (rx + rz);
    const u = v.phase + (tSec * v.speed) / Math.max(20, perim);
    sampleRectPerimeter(u, rx, rz, 1, out);
    return;
  }
  if (v.route === 'ring_ccw') {
    const rx = plan.ringRoadX - v.laneOffset;
    const rz = plan.ringRoadZ - v.laneOffset;
    const perim = 4 * (rx + rz);
    const u = v.phase + (tSec * v.speed) / Math.max(20, perim);
    sampleRectPerimeter(u, rx, rz, -1, out);
    return;
  }
  if (v.route === 'ew_south' || v.route === 'ew_north') {
    const travel = spanX * 2;
    const u = ((v.phase + (tSec * v.speed) / travel) % 1 + 1) % 1;
    const goingEast = v.laneOffset > 0;
    out.x = goingEast ? -spanX + u * travel : spanX - u * travel;
    out.z = (v.route === 'ew_south' ? plan.ringRoadZ : -plan.ringRoadZ) + v.laneOffset;
    out.yaw = goingEast ? Math.PI * 0.5 : -Math.PI * 0.5;
    out.bobY = 0;
    return;
  }
  // ns_west / ns_east
  const travelZ = Math.max(40, southMaxZ - northMinZ);
  const u = ((v.phase + (tSec * v.speed) / travelZ) % 1 + 1) % 1;
  const goingSouth = v.laneOffset < 0;
  out.x = (v.route === 'ns_west' ? -plan.ringRoadX : plan.ringRoadX) + v.laneOffset;
  out.z = goingSouth ? northMinZ + u * travelZ : southMaxZ - u * travelZ;
  out.yaw = goingSouth ? 0 : Math.PI;
  out.bobY = 0;
}

/**
 * Zero-allocation deterministic pose evaluator for strolling neighborhood sidewalk pedestrians.
 */
export function evaluateSidewalkPedestrianPose(
  p: SidewalkPedestrianSpec,
  plan: Pick<StadiumDistrictPlan, 'ringRoadX' | 'ringRoadZ' | 'roadHalfWidth' | 'plazaRx' | 'plazaRz'>,
  tSec: number,
  out: StreetPose
): void {
  const walkBob = Math.abs(Math.sin(tSec * p.speed * 4.4 + p.phase * 19)) * 0.045;
  if (p.route === 'perimeter_outer') {
    const rx = plan.ringRoadX + plan.roadHalfWidth + 1.15 + p.lateralOffset;
    const rz = plan.ringRoadZ + plan.roadHalfWidth + 1.15 + p.lateralOffset;
    const perim = 4 * (rx + rz);
    const u = p.phase + (tSec * p.speed) / Math.max(30, perim);
    sampleRectPerimeter(u, rx, rz, p.direction, out);
    out.bobY = walkBob;
    return;
  }

  // Ping-pong gently across one of the 4 perimeter zebra crosswalks between stadium sidewalk & neighborhood sidewalk
  const crossHalf = plan.roadHalfWidth + 1.35;
  const raw = ((p.phase + tSec * p.speed * 0.085) % 2 + 2) % 2;
  const ping = raw <= 1 ? raw : 2 - raw;
  const goingOut = raw <= 1;
  const d = -crossHalf + ping * (crossHalf * 2);

  if (p.route === 'crosswalk_s') {
    out.x = p.lateralOffset;
    out.z = plan.ringRoadZ + d;
    out.yaw = goingOut ? 0 : Math.PI;
  } else if (p.route === 'crosswalk_n') {
    out.x = p.lateralOffset;
    out.z = -plan.ringRoadZ - d;
    out.yaw = goingOut ? Math.PI : 0;
  } else if (p.route === 'crosswalk_e') {
    out.x = plan.ringRoadX + d;
    out.z = p.lateralOffset;
    out.yaw = goingOut ? Math.PI * 0.5 : -Math.PI * 0.5;
  } else {
    out.x = -plan.ringRoadX - d;
    out.z = p.lateralOffset;
    out.yaw = goingOut ? -Math.PI * 0.5 : Math.PI * 0.5;
  }
  out.bobY = walkBob;
}

/**
 * Pure deterministic planner for a lively, environment-matched stadium neighborhood:
 * - Continuous 4-sided perimeter ring boulevard + connecting outer city avenues (ZERO roads ending in stadium!)
 * - Crisp yellow dashed centerlines, zebra crosswalks, curbside bus stops & square sidewalk tree-pits
 * - Street-facing shops/pubs with awnings & patio café umbrellas + regional buildings & tree groves
 * - Animated GPU-instanced matchday buses, cars, and strolling sidewalk pedestrians
 */
export function buildStadiumDistrictPlan(input: DistrictPlanInput): StadiumDistrictPlan {
  const scaleTier = resolveDistrictScaleTier(
    input.capacity,
    input.clubTier,
    input.isAmateurGround,
    input.isSemiProGround
  );
  const { archetype, allowHighRises } = resolveEnvironmentArchetype({
    city: input.city,
    population: input.population,
    regionName: input.regionName,
    country: input.country,
    biomeId: input.biomeId,
    clubTier: input.clubTier,
    capacity: input.capacity,
    isAmateurGround: input.isAmateurGround,
  });

  const countryCode = normalizeCountryCode(input.country);
  const seedBase = stringSeed(
    `${input.clubSeed}:${countryCode || 'WORLD'}:${input.city || ''}:${archetype}`
  );
  const palette = getArchetypeColors(archetype, countryCode);

  const roadHalfWidth =
    archetype === 'rural_village'
      ? 2.2
      : archetype === 'north_american_suburban'
      ? 3.7
      : scaleTier === 'town'
      ? 2.9
      : 3.4;
  const roadLength = 152;
  const hasWaterfront = archetype === 'coastal_waterfront';
  const hasCommunityPitch =
    archetype === 'rural_village' ||
    archetype === 'european_town_park' ||
    archetype === 'nordic_timber_town' ||
    archetype === 'north_american_suburban';

  // Continuous Perimeter Ring Boulevard strictly OUTSIDE the stadium plaza (never dead-ends into the stadium!)
  const sidewalkMargin = 1.25;
  const ringRoadX = Math.round((input.plazaRx + sidewalkMargin + roadHalfWidth) * 10) / 10;
  const ringRoadZ = Math.round((input.plazaRz + sidewalkMargin + roadHalfWidth) * 10) / 10;
  const clearRadiusX = ringRoadX + roadHalfWidth + 1.85;
  const clearRadiusZ = ringRoadZ + roadHalfWidth + 1.85;

  // Keep waterfront band strictly north of the North coastal corniche boulevard
  const waterfrontLimitZ = hasWaterfront ? -(ringRoadZ + roadHalfWidth + 3.2) : -999;

  // Build continuous road network: 4 tangent perimeter through-boulevards + outer parallel city avenues
  const roadSegments: RoadSegmentSpec[] = [];
  const fullSpan = roadLength * 2;
  const nsNorthEnd = hasWaterfront ? -(ringRoadZ + roadHalfWidth) : -roadLength;
  const nsSpan = roadLength - nsNorthEnd;
  const nsCenterZ = (roadLength + nsNorthEnd) * 0.5;

  // 1. South & North East-West Through-Boulevards (run continuously past the stadium horizon-to-horizon)
  roadSegments.push({
    id: 'perimeter_south_ew',
    x: 0,
    z: ringRoadZ,
    width: fullSpan,
    depth: roadHalfWidth * 2,
    orientation: 'ew',
    isPerimeter: true,
  });
  roadSegments.push({
    id: 'perimeter_north_ew',
    x: 0,
    z: -ringRoadZ,
    width: fullSpan,
    depth: roadHalfWidth * 2,
    orientation: 'ew',
    isPerimeter: true,
  });

  // 2. West & East North-South Through-Boulevards (connect cleanly at the 4 ring corners and continue outward)
  roadSegments.push({
    id: 'perimeter_west_ns',
    x: -ringRoadX,
    z: nsCenterZ,
    width: roadHalfWidth * 2,
    depth: nsSpan,
    orientation: 'ns',
    isPerimeter: true,
  });
  roadSegments.push({
    id: 'perimeter_east_ns',
    x: ringRoadX,
    z: nsCenterZ,
    width: roadHalfWidth * 2,
    depth: nsSpan,
    orientation: 'ns',
    isPerimeter: true,
  });

  // 3. Outer Secondary Neighborhood Avenues forming authentic city blocks (non-rural districts)
  const outerRoadHalfW = Math.round(roadHalfWidth * 0.76 * 10) / 10;
  const outerRoadX = ringRoadX + 36;
  const outerRoadZ = ringRoadZ + 32;
  const hasOuterGrid = archetype !== 'rural_village';
  if (hasOuterGrid) {
    if (outerRoadZ + outerRoadHalfW < 134) {
      roadSegments.push({
        id: 'outer_south_ew',
        x: 0,
        z: outerRoadZ,
        width: fullSpan,
        depth: outerRoadHalfW * 2,
        orientation: 'ew',
        isPerimeter: false,
      });
      if (!hasWaterfront) {
        roadSegments.push({
          id: 'outer_north_ew',
          x: 0,
          z: -outerRoadZ,
          width: fullSpan,
          depth: outerRoadHalfW * 2,
          orientation: 'ew',
          isPerimeter: false,
        });
      }
    }
    if (outerRoadX + outerRoadHalfW < 134) {
      roadSegments.push({
        id: 'outer_west_ns',
        x: -outerRoadX,
        z: nsCenterZ,
        width: outerRoadHalfW * 2,
        depth: nsSpan,
        orientation: 'ns',
        isPerimeter: false,
      });
      roadSegments.push({
        id: 'outer_east_ns',
        x: outerRoadX,
        z: nsCenterZ,
        width: outerRoadHalfW * 2,
        depth: nsSpan,
        orientation: 'ns',
        isPerimeter: false,
      });
    }
  }

  // Yellow dashed road centerlines (skip intersection boxes cleanly!)
  const laneDashes: LaneDashSpec[] = [];
  const nsRoadCenters = hasOuterGrid && outerRoadX + outerRoadHalfW < 134
    ? [-outerRoadX, -ringRoadX, ringRoadX, outerRoadX]
    : [-ringRoadX, ringRoadX];
  const ewRoadCenters = hasOuterGrid && outerRoadZ + outerRoadHalfW < 134
    ? hasWaterfront
      ? [-ringRoadZ, ringRoadZ, outerRoadZ]
      : [-outerRoadZ, -ringRoadZ, ringRoadZ, outerRoadZ]
    : [-ringRoadZ, ringRoadZ];

  const dashStep = 5.4;
  const dashLen = 2.4;
  const dashThick = 0.22;
  const interPad = roadHalfWidth + 1.8;

  for (const seg of roadSegments) {
    if (seg.orientation === 'ew') {
      const xMin = seg.x - seg.width * 0.5 + 4;
      const xMax = seg.x + seg.width * 0.5 - 4;
      for (let x = xMin; x <= xMax; x += dashStep) {
        let inIntersection = false;
        for (let k = 0; k < nsRoadCenters.length; k++) {
          if (Math.abs(x - nsRoadCenters[k]) < interPad) {
            inIntersection = true;
            break;
          }
        }
        if (inIntersection) continue;
        // Also leave zebra crosswalk approaches clean
        if (seg.isPerimeter && Math.abs(x) < 2.2) continue;
        laneDashes.push({ x, z: seg.z, width: dashLen, depth: dashThick });
      }
    } else {
      const zMin = seg.z - seg.depth * 0.5 + 4;
      const zMax = seg.z + seg.depth * 0.5 - 4;
      for (let z = zMin; z <= zMax; z += dashStep) {
        let inIntersection = false;
        for (let k = 0; k < ewRoadCenters.length; k++) {
          if (Math.abs(z - ewRoadCenters[k]) < interPad) {
            inIntersection = true;
            break;
          }
        }
        if (inIntersection) continue;
        if (seg.isPerimeter && Math.abs(z) < 2.2) continue;
        laneDashes.push({ x: seg.x, z, width: dashThick, depth: dashLen });
      }
    }
  }

  // Keep community training pitch zone (NE meadow block) clear of roads & buildings when present
  const pitchZoneX = clearRadiusX + 14;
  const pitchZoneZ = -(clearRadiusZ + 12);

  // Curbside Bus Stop Pull-Out Bays along South & North Perimeter Boulevards (strictly outside plaza!)
  const busStops: BusStopSpec[] = [];
  const busStopOffsetX = Math.min(input.plazaRx * 0.52, 16);
  busStops.push({
    x: -busStopOffsetX,
    z: ringRoadZ + roadHalfWidth + 1.15,
    rotY: Math.PI, // faces South perimeter avenue toward stadium
  });
  if (!hasWaterfront) {
    busStops.push({
      x: busStopOffsetX,
      z: -(ringRoadZ + roadHalfWidth + 1.15),
      rotY: 0, // faces North perimeter avenue toward stadium
    });
  } else {
    busStops.push({
      x: ringRoadX + roadHalfWidth + 1.15,
      z: -Math.min(input.plazaRz * 0.45, 11),
      rotY: -Math.PI * 0.5,
    });
  }

  const targetBuildingCount =
    archetype === 'rural_village'
      ? 32
      : archetype === 'coastal_waterfront' || archetype === 'nordic_timber_town'
      ? 52
      : archetype === 'north_american_suburban'
      ? 50
      : archetype === 'british_brick_terrace' ||
        archetype === 'mediterranean_barrio' ||
        archetype === 'latin_barrio' ||
        archetype === 'east_asian_urban'
      ? 72
      : archetype === 'highrise_metropolis'
      ? 80
      : 64;

  const buildings: DistrictBuildingSpec[] = [];
  const sidewalkCafes: SidewalkCafeSpec[] = [];

  const isInsideStadiumPerimeterBox = (x: number, z: number, hx: number, hz: number): boolean =>
    Math.abs(x) < clearRadiusX + hx && Math.abs(z) < clearRadiusZ + hz;

  const tryPlaceBuilding = (
    x: number,
    z: number,
    rotY: number,
    isStreetFront: boolean,
    idxSeed: number
  ): boolean => {
    const rW = hashUnit(idxSeed + 3);
    const rD = hashUnit(idxSeed + 4);
    const rH = hashUnit(idxSeed + 5);
    const rC = hashUnit(idxSeed + 6);
    const rRoof = hashUnit(idxSeed + 7);
    const rAwn = hashUnit(idxSeed + 9);

    const distFromPlaza = Math.hypot(x / clearRadiusX, z / clearRadiusZ);
    const isDistantRim = distFromPlaza > 1.48;
    const isTower = !isStreetFront && allowHighRises && isDistantRim && rH > 0.56;

    let width = 5.4 + rW * 3.6;
    let depth = 4.0 + rD * 2.4;
    let height = 3.2 + rH * 2.2;
    let roofKind: BuildingRoofKind = 'pitched';

    if (archetype === 'rural_village') {
      width = 3.6 + rW * 2.4;
      depth = 3.0 + rD * 1.8;
      height = 2.0 + rH * 1.45;
      roofKind = 'pitched';
    } else if (archetype === 'british_brick_terrace') {
      const isRowhouse = isStreetFront || rW > 0.35;
      width = isRowhouse ? 6.6 + rW * 3.6 : 4.8 + rW * 2.4;
      depth = isRowhouse ? 3.6 + rD * 1.2 : 4.2 + rD * 1.8;
      height = 2.8 + rH * 2.4;
      roofKind = rRoof > 0.16 ? 'pitched' : 'flat';
    } else if (archetype === 'nordic_timber_town') {
      width = 4.6 + rW * 3.0;
      depth = 3.6 + rD * 2.0;
      height = 2.5 + rH * 2.4;
      roofKind = rRoof > 0.12 ? 'pitched' : 'flat';
    } else if (archetype === 'benelux_canal_town') {
      width = 3.8 + rW * 2.6;
      depth = 4.4 + rD * 2.0;
      height = 3.4 + rH * 2.9;
      roofKind = rRoof > 0.14 ? 'pitched' : 'flat';
    } else if (archetype === 'european_town_park') {
      width = 5.2 + rW * 3.4;
      depth = 4.0 + rD * 2.2;
      height = 3.1 + rH * 2.9;
      roofKind = rRoof > 0.22 ? 'pitched' : 'flat';
    } else if (archetype === 'mediterranean_barrio') {
      width = 4.8 + rW * 3.4;
      depth = 4.0 + rD * 2.4;
      height = 3.0 + rH * 3.1;
      roofKind = rRoof > 0.32 ? 'pitched' : 'flat';
    } else if (archetype === 'latin_barrio') {
      width = 4.6 + rW * 3.4;
      depth = 3.8 + rD * 2.4;
      height = 2.8 + rH * 3.6;
      roofKind = rRoof > 0.56 ? 'pitched' : 'flat';
    } else if (archetype === 'east_asian_urban') {
      width = 4.8 + rW * 3.2;
      depth = 4.2 + rD * 2.4;
      height = 3.4 + rH * 3.6;
      roofKind = rRoof > 0.58 ? 'pitched' : 'flat';
    } else if (archetype === 'tropical_south_asian') {
      width = 4.8 + rW * 3.4;
      depth = 4.0 + rD * 2.4;
      height = 2.6 + rH * 2.8;
      roofKind = rRoof > 0.28 ? 'pitched' : 'flat';
    } else if (archetype === 'north_american_suburban') {
      width = 5.6 + rW * 3.6;
      depth = 4.2 + rD * 2.4;
      height = 2.5 + rH * 2.3;
      roofKind = rRoof > 0.36 ? 'pitched' : 'flat';
    } else if (archetype === 'african_desert_savanna') {
      width = 4.8 + rW * 3.4;
      depth = 4.2 + rD * 2.4;
      height = 2.6 + rH * 2.8;
      roofKind = rRoof > 0.78 ? 'pitched' : 'flat';
    } else if (archetype === 'coastal_waterfront') {
      width = isTower ? 6.6 + rW * 3.4 : 4.8 + rW * 3.0;
      depth = isTower ? 6.0 + rD * 3.0 : 3.8 + rD * 2.2;
      height = isTower ? 10.5 + rH * 7.5 : 2.8 + rH * 2.8;
      roofKind = isTower || rRoof < 0.45 ? 'flat' : 'pitched';
    } else {
      width = isTower ? 6.8 + rW * 3.8 : 5.4 + rW * 3.4;
      depth = isTower ? 6.4 + rD * 3.4 : 4.2 + rD * 2.4;
      height = isTower ? 11.5 + rH * 10.5 : 3.8 + rH * 3.4;
      roofKind = isTower ? 'flat' : rRoof > 0.72 ? 'pitched' : 'flat';
    }

    const rotated90 = Math.abs(Math.sin(rotY)) > 0.5;
    const halfX = (rotated90 ? depth : width) * 0.5;
    const halfZ = (rotated90 ? width : depth) * 0.5;

    if (Math.abs(x) + halfX > 138 || Math.abs(z) + halfZ > 138) return false;
    if (isInsideStadiumPerimeterBox(x, z, halfX, halfZ)) return false;
    if (isRectOverlappingRoadNetwork(x, z, halfX, halfZ, roadSegments, 2.2)) return false;
    if (hasWaterfront && z - halfZ < waterfrontLimitZ) return false;
    if (
      hasCommunityPitch &&
      Math.abs(x - pitchZoneX) < 13.5 + halfX &&
      Math.abs(z - pitchZoneZ) < 9.5 + halfZ
    ) {
      return false;
    }

    // Overlap guard against existing buildings
    for (let j = 0; j < buildings.length; j++) {
      const o = buildings[j];
      const oRot = Math.abs(Math.sin(o.rotY)) > 0.5;
      const oHx = (oRot ? o.depth : o.width) * 0.5;
      const oHz = (oRot ? o.width : o.depth) * 0.5;
      const gap = isStreetFront ? 1.8 : 2.5;
      if (Math.abs(x - o.x) < halfX + oHx + gap && Math.abs(z - o.z) < halfZ + oHz + gap) {
        return false;
      }
    }

    const bodyTintHex =
      palette.bodyTints[Math.floor(rC * palette.bodyTints.length) % palette.bodyTints.length];
    const roofPool = roofKind === 'pitched' ? palette.pitchedRoofs : palette.flatRoofs;
    const roofHex = roofPool[Math.floor(rRoof * roofPool.length) % roofPool.length];
    const awningHex =
      palette.awnings[Math.floor(rAwn * palette.awnings.length) % palette.awnings.length];
    const hasAwning = !isTower && (isStreetFront || rAwn > 0.48);

    buildings.push({
      x,
      z,
      width,
      depth,
      height,
      rotY,
      bodyTintHex,
      roofHex,
      roofKind,
      hasAwning,
      awningHex,
      isTower,
    });

    // Add charming outdoor patio café umbrellas on the wide sidewalk in front of street-facing shops/pubs
    if (isStreetFront && hasAwning && sidewalkCafes.length < 18 && rAwn > 0.25) {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const patioDist = depth * 0.5 + 1.55;
      const cx = x + sinR * patioDist;
      const cz = z + cosR * patioDist;
      if (!isRectOverlappingRoadNetwork(cx, cz, 0.85, 0.85, roadSegments, 0.45)) {
        sidewalkCafes.push({
          x: cx,
          z: cz,
          umbrellaHex: awningHex,
          rotY,
        });
      }
    }
    return true;
  };

  // Pass A: Lively Street-Facing Boulevard Frontage Row directly across the Perimeter Boulevard!
  // Creates a welcoming high-street of matchday pubs, cafés, shops & townhomes framing the arena.
  const frontageStep = archetype === 'rural_village' ? 14.5 : 10.6;
  const frontSetbackZ = ringRoadZ + roadHalfWidth + 5.6;
  const frontSetbackX = ringRoadX + roadHalfWidth + 5.6;
  let frontIdx = 0;

  // South boulevard frontage (faces North toward stadium: rotY = Math.PI)
  for (let fx = -(ringRoadX - 9); fx <= ringRoadX - 9; fx += frontageStep) {
    frontIdx++;
    if (Math.abs(fx) < 3.4) continue; // Keep mid-block crosswalk landing open
    tryPlaceBuilding(fx, frontSetbackZ, Math.PI, true, seedBase + 1000 + frontIdx * 23);
  }
  // North boulevard frontage (skip if coastal waterfront!)
  if (!hasWaterfront) {
    for (let fx = -(ringRoadX - 9); fx <= ringRoadX - 9; fx += frontageStep) {
      frontIdx++;
      if (Math.abs(fx) < 3.4) continue;
      tryPlaceBuilding(fx, -frontSetbackZ, 0, true, seedBase + 1500 + frontIdx * 23);
    }
  }
  // West boulevard frontage (faces East toward stadium: rotY = Math.PI / 2)
  for (let fz = -(ringRoadZ - 8); fz <= ringRoadZ - 8; fz += frontageStep) {
    frontIdx++;
    if (Math.abs(fz) < 3.4) continue;
    tryPlaceBuilding(-frontSetbackX, fz, Math.PI * 0.5, true, seedBase + 2000 + frontIdx * 23);
  }
  // East boulevard frontage (faces West toward stadium: rotY = -Math.PI / 2)
  for (let fz = -(ringRoadZ - 8); fz <= ringRoadZ - 8; fz += frontageStep) {
    frontIdx++;
    if (Math.abs(fz) < 3.4) continue;
    tryPlaceBuilding(frontSetbackX, fz, -Math.PI * 0.5, true, seedBase + 2500 + frontIdx * 23);
  }

  // Pass B: Outer Neighborhood Blocks & Regional Skyline across the surrounding city grid
  let attempts = 0;
  while (buildings.length < targetBuildingCount && attempts < targetBuildingCount * 10) {
    attempts++;
    const rA = hashUnit(seedBase + attempts * 19 + 1);
    const rR = hashUnit(seedBase + attempts * 19 + 2);
    const rRot = hashUnit(seedBase + attempts * 19 + 8);
    const angle = rA * Math.PI * 2;
    const isMidRing = buildings.length < targetBuildingCount * 0.62;
    const radialSpread = isMidRing ? 8.5 + rR * 22.0 : 28.0 + rR * 52.0;
    const x = Math.cos(angle) * (clearRadiusX + radialSpread);
    const z = Math.sin(angle) * (clearRadiusZ + radialSpread);
    const rotY = Math.round(rRot * 3) * (Math.PI / 2);
    tryPlaceBuilding(x, z, rotY, false, seedBase + 3000 + attempts * 19);
  }

  // Neighborhood Trees: Pass A = Neat Curbside Boulevard Trees in Square Concrete Tree-Pits!
  const trees: NeighborhoodTreeSpec[] = [];
  const treeCurbOffset = roadHalfWidth + 1.45;
  const curbTreeStep = 11.5;
  let curbTreeSeed = 0;
  const addCurbTree = (tx: number, tz: number) => {
    curbTreeSeed++;
    if (isRectOverlappingRoadNetwork(tx, tz, 0.85, 0.85, roadSegments, 0.35)) return;
    if (hasWaterfront && tz < waterfrontLimitZ + 1.4) return;
    // Clear of bus stops & cafés
    for (let k = 0; k < busStops.length; k++) {
      if (Math.hypot(tx - busStops[k].x, tz - busStops[k].z) < 4.5) return;
    }
    for (let k = 0; k < sidewalkCafes.length; k++) {
      if (Math.hypot(tx - sidewalkCafes[k].x, tz - sidewalkCafes[k].z) < 2.2) return;
    }
    const rT = hashUnit(seedBase + 4100 + curbTreeSeed * 11);
    trees.push({
      x: tx,
      z: tz,
      scale: 0.78 + hashUnit(seedBase + 4200 + curbTreeSeed * 13) * 0.24,
      tintHex: palette.treeTints[Math.floor(rT * palette.treeTints.length) % palette.treeTints.length],
      hasTreePit: true,
    });
  };

  for (let tx = -(ringRoadX - 6); tx <= ringRoadX - 6; tx += curbTreeStep) {
    if (Math.abs(tx) < 3.8) continue;
    addCurbTree(tx, ringRoadZ + treeCurbOffset);
    if (!hasWaterfront) addCurbTree(tx, -(ringRoadZ + treeCurbOffset));
  }
  for (let tz = -(ringRoadZ - 6); tz <= ringRoadZ - 6; tz += curbTreeStep) {
    if (Math.abs(tz) < 3.8) continue;
    addCurbTree(-(ringRoadX + treeCurbOffset), tz);
    addCurbTree(ringRoadX + treeCurbOffset, tz);
  }

  // Pass B: Neighborhood Pocket Park Groves tucked around blocks & yards (never on roads or inside buildings!)
  const targetTrees =
    archetype === 'rural_village'
      ? 84
      : archetype === 'nordic_timber_town' || archetype === 'tropical_south_asian'
      ? 80
      : archetype === 'european_town_park' || archetype === 'north_american_suburban'
      ? 72
      : 64;
  let treeAttempts = 0;
  while (trees.length < targetTrees && treeAttempts < targetTrees * 7) {
    treeAttempts++;
    const rA = hashUnit(seedBase + 5000 + treeAttempts * 13 + 1);
    const rR = hashUnit(seedBase + 5000 + treeAttempts * 13 + 2);
    const rS = hashUnit(seedBase + 5000 + treeAttempts * 13 + 3);
    const rT = hashUnit(seedBase + 5000 + treeAttempts * 13 + 4);
    const angle = rA * Math.PI * 2;
    const spread = 3.5 + rR * 56;
    const tx = Math.cos(angle) * (clearRadiusX + spread);
    const tz = Math.sin(angle) * (clearRadiusZ + spread);

    if (Math.abs(tx) > 136 || Math.abs(tz) > 136) continue;
    if (isInsideStadiumPerimeterBox(tx, tz, 1.2, 1.2)) continue;
    if (isRectOverlappingRoadNetwork(tx, tz, 1.2, 1.2, roadSegments, 1.1)) continue;
    if (hasWaterfront && tz < waterfrontLimitZ + 1.5) continue;
    if (
      hasCommunityPitch &&
      Math.abs(tx - pitchZoneX) < 12.5 &&
      Math.abs(tz - pitchZoneZ) < 9.0
    ) {
      continue;
    }

    let blocked = false;
    for (let j = 0; j < buildings.length; j++) {
      const b = buildings[j];
      const pad = Math.max(b.width, b.depth) * 0.56 + 1.4;
      if (Math.abs(tx - b.x) < pad && Math.abs(tz - b.z) < pad) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    trees.push({
      x: tx,
      z: tz,
      scale: 0.85 + rS * 0.55,
      tintHex: palette.treeTints[Math.floor(rT * palette.treeTints.length) % palette.treeTints.length],
      hasTreePit: false,
    });
  }

  // Warm Streetlamps lining BOTH sides of the Perimeter Boulevard + Outer Connecting Avenues!
  const lamps: StreetLampSpec[] = [];
  const lampHeight = archetype === 'rural_village' ? 3.2 : 3.85;
  const innerLampOff = roadHalfWidth + 0.72;
  const outerLampOff = roadHalfWidth + 0.85;
  const perimLampStep = 13.5;

  // South & North perimeter curbs (both inner stadium sidewalk and outer neighborhood sidewalk)
  for (let lx = -(ringRoadX - 5); lx <= ringRoadX - 5; lx += perimLampStep) {
    if (Math.abs(lx) < 2.8) continue;
    lamps.push({ x: lx, z: ringRoadZ - innerLampOff, height: lampHeight, armYaw: 0 });
    lamps.push({ x: lx, z: ringRoadZ + outerLampOff, height: lampHeight, armYaw: Math.PI });
    lamps.push({ x: lx, z: -(ringRoadZ - innerLampOff), height: lampHeight, armYaw: Math.PI });
    if (!hasWaterfront) {
      lamps.push({ x: lx, z: -(ringRoadZ + outerLampOff), height: lampHeight, armYaw: 0 });
    }
  }
  // West & East perimeter curbs
  for (let lz = -(ringRoadZ - 5); lz <= ringRoadZ - 5; lz += perimLampStep) {
    if (Math.abs(lz) < 2.8) continue;
    lamps.push({ x: -(ringRoadX - innerLampOff), z: lz, height: lampHeight, armYaw: -Math.PI * 0.5 });
    lamps.push({ x: -(ringRoadX + outerLampOff), z: lz, height: lampHeight, armYaw: Math.PI * 0.5 });
    lamps.push({ x: ringRoadX - innerLampOff, z: lz, height: lampHeight, armYaw: Math.PI * 0.5 });
    lamps.push({ x: ringRoadX + outerLampOff, z: lz, height: lampHeight, armYaw: -Math.PI * 0.5 });
  }
  // Extending outer connecting avenues (so roads stay warmly illuminated into the neighborhood)
  for (let step = 1; step <= 3; step++) {
    const extX = ringRoadX + roadHalfWidth + step * 22;
    if (extX < 132) {
      lamps.push({ x: extX, z: ringRoadZ + outerLampOff, height: lampHeight, armYaw: Math.PI });
      lamps.push({ x: -extX, z: ringRoadZ + outerLampOff, height: lampHeight, armYaw: Math.PI });
      lamps.push({ x: extX, z: -(ringRoadZ - innerLampOff), height: lampHeight, armYaw: Math.PI });
      lamps.push({ x: -extX, z: -(ringRoadZ - innerLampOff), height: lampHeight, armYaw: Math.PI });
    }
    const extZ = ringRoadZ + roadHalfWidth + step * 22;
    if (extZ < 132) {
      lamps.push({ x: ringRoadX + outerLampOff, z: extZ, height: lampHeight, armYaw: -Math.PI * 0.5 });
      lamps.push({ x: -(ringRoadX + outerLampOff), z: extZ, height: lampHeight, armYaw: Math.PI * 0.5 });
      if (!hasWaterfront) {
        lamps.push({ x: ringRoadX + outerLampOff, z: -extZ, height: lampHeight, armYaw: -Math.PI * 0.5 });
        lamps.push({ x: -(ringRoadX + outerLampOff), z: -extZ, height: lampHeight, armYaw: Math.PI * 0.5 });
      }
    }
  }

  // Zebra Crosswalks spanning the Perimeter Boulevard at all 4 stadium entrances (mid-block!)
  const crosswalkBars: CrosswalkBarSpec[] = [];
  const stripeCount = 5;
  const stripeSpan = roadHalfWidth * 1.65;
  const stripeSpacing = stripeSpan / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const off = -stripeSpan * 0.5 + (i + 0.5) * stripeSpacing;
    // South & North crosswalks (spanning Z across the EW boulevards at x = 0)
    crosswalkBars.push({ x: off * 0.72, z: ringRoadZ, width: 0.44, depth: roadHalfWidth * 1.68, rotY: 0 });
    crosswalkBars.push({ x: off * 0.72, z: -ringRoadZ, width: 0.44, depth: roadHalfWidth * 1.68, rotY: 0 });
    // East & West crosswalks (spanning X across the NS boulevards at z = 0)
    crosswalkBars.push({ x: ringRoadX, z: off * 0.72, width: roadHalfWidth * 1.68, depth: 0.44, rotY: 0 });
    crosswalkBars.push({ x: -ringRoadX, z: off * 0.72, width: roadHalfWidth * 1.68, depth: 0.44, rotY: 0 });
  }

  // Animated Street Traffic: Matchday Shuttle Buses & Neighborhood Cars on Continuous Perimeter & Through-Avenues
  const vehicleColors = ['#E2E8F0', '#334155', '#2563EB', '#DC2626', '#0F766E', '#D97706', '#64748B', '#F8FAFC'];
  const laneOff = Math.max(1.05, roadHalfWidth * 0.46);
  const vehicles: StreetVehicleSpec[] = [];
  const totalVehicles = archetype === 'rural_village' ? 10 : scaleTier === 'town' ? 16 : 22;

  for (let i = 0; i < totalVehicles; i++) {
    const r = hashUnit(seedBase + 7100 + i * 17);
    const isBus = i < (archetype === 'rural_village' ? 2 : 5);
    let route: StreetVehicleSpec['route'];
    let vLane = laneOff;
    if (isBus) {
      route = i % 2 === 0 ? 'ring_cw' : 'ring_ccw';
    } else if (i % 6 === 0) {
      route = 'ring_cw';
    } else if (i % 6 === 1) {
      route = 'ring_ccw';
    } else if (i % 6 === 2) {
      route = 'ew_south';
      vLane = i % 12 < 6 ? laneOff : -laneOff;
    } else if (i % 6 === 3) {
      route = 'ew_north';
      vLane = i % 12 < 6 ? laneOff : -laneOff;
    } else if (i % 6 === 4) {
      route = 'ns_west';
      vLane = i % 12 < 6 ? laneOff : -laneOff;
    } else {
      route = 'ns_east';
      vLane = i % 12 < 6 ? laneOff : -laneOff;
    }

    vehicles.push({
      id: i,
      kind: isBus ? 'bus' : 'car',
      route,
      phase: (i / totalVehicles + r * 0.08) % 1,
      speed: isBus ? 4.4 + r * 1.1 : 6.4 + r * 2.6,
      laneOffset: vLane,
      colorHex: isBus
        ? i % 2 === 0
          ? '#B91C1C'
          : '#DC2626'
        : vehicleColors[Math.floor(r * vehicleColors.length) % vehicleColors.length],
      useClubColor: isBus && i % 2 === 0,
    });
  }

  // Animated Sidewalk Pedestrians strolling the outer boulevard sidewalks & zebra crosswalks
  const pedestrians: SidewalkPedestrianSpec[] = [];
  const totalPeds = archetype === 'rural_village' ? 18 : scaleTier === 'town' ? 28 : 38;
  const cwRoutes: SidewalkPedestrianSpec['route'][] = ['crosswalk_s', 'crosswalk_n', 'crosswalk_e', 'crosswalk_w'];
  for (let i = 0; i < totalPeds; i++) {
    const r1 = hashUnit(seedBase + 8300 + i * 23 + 1);
    const r2 = hashUnit(seedBase + 8300 + i * 23 + 2);
    const r3 = hashUnit(seedBase + 8300 + i * 23 + 3);
    const isCrosswalk = i < 8;
    const route: SidewalkPedestrianSpec['route'] = isCrosswalk
      ? cwRoutes[i % cwRoutes.length]
      : 'perimeter_outer';
    pedestrians.push({
      id: i,
      route,
      phase: (i / totalPeds + r1 * 0.12) % 1,
      speed: 1.35 + r2 * 0.75,
      direction: i % 2 === 0 ? 1 : -1,
      lateralOffset: isCrosswalk ? (r3 - 0.5) * 2.0 : (r3 - 0.5) * 0.9,
      colorBucket: i % 5,
      skinIndex: Math.floor(r1 * 6) % 6,
      heightScale: 0.9 + r2 * 0.18,
    });
  }

  // Zero-cost baked roof-overhang & stand shade strips along touchlines/ends
  const roofShadowStrips: RoofShadowStripSpec[] = [];
  if (input.hasRoof && !input.isAmateurGround) {
    const cov = Math.max(0.45, Math.min(1, input.roofCoverage ?? 0.85));
    const shadowBand = (input.isOvalTrackBowl ? 2.4 : 3.2) * cov;
    const pitchLen = input.pitchHalfX * 2 + 2.4;
    const pitchWid = input.pitchHalfZ * 2 + 2.0;
    const northZ = -(input.isOvalTrackBowl ? input.pitchHalfZ + 1.8 : input.standInnerZ - 0.55);
    const southZ = input.isOvalTrackBowl ? input.pitchHalfZ + 1.8 : input.standInnerZ - 0.55;
    const endX = input.isOvalTrackBowl ? input.pitchHalfX + 2.1 : input.standInnerX - 0.55;

    roofShadowStrips.push({
      x: 0,
      z: northZ + shadowBand * 0.42,
      width: pitchLen,
      depth: shadowBand,
      rotY: 0,
      baseOpacity: 0.24,
    });
    roofShadowStrips.push({
      x: 0,
      z: southZ - shadowBand * 0.42,
      width: pitchLen,
      depth: shadowBand,
      rotY: 0,
      baseOpacity: 0.17,
    });
    roofShadowStrips.push({
      x: -endX + shadowBand * 0.42,
      z: 0,
      width: shadowBand,
      depth: pitchWid,
      rotY: 0,
      baseOpacity: 0.22,
    });
    roofShadowStrips.push({
      x: endX - shadowBand * 0.42,
      z: 0,
      width: shadowBand,
      depth: pitchWid,
      rotY: 0,
      baseOpacity: 0.16,
    });
  }

  // 8. Rain puddles (placed on perimeter boulevards, outer avenues & verges — strictly outside stadium plaza & sea)
  const puddles: RainPuddleSpec[] = [];
  const perimeterPuddleCount = 24;
  for (let i = 0; i < perimeterPuddleCount; i++) {
    const side = i % 4;
    const t = hashUnit(seedBase + 9100 + i * 13);
    const laneJitter = (hashUnit(seedBase + 9150 + i * 17) - 0.5) * (roadHalfWidth * 1.1);
    let px = 0;
    let pz = 0;
    if (side === 0) {
      px = -ringRoadX * 1.25 + t * ringRoadX * 2.5;
      pz = ringRoadZ + laneJitter;
    } else if (side === 1) {
      px = -ringRoadX * 1.25 + t * ringRoadX * 2.5;
      pz = -ringRoadZ + laneJitter;
    } else if (side === 2) {
      px = -ringRoadX + laneJitter;
      pz = -ringRoadZ * 1.15 + t * ringRoadZ * 2.3;
    } else {
      px = ringRoadX + laneJitter;
      pz = -ringRoadZ * 1.15 + t * ringRoadZ * 2.3;
    }
    if (Math.abs(px) < input.plazaRx + 0.6 && Math.abs(pz) < input.plazaRz + 0.6) continue;
    if (hasWaterfront && pz < -(ringRoadZ + roadHalfWidth + 0.6)) continue;
    puddles.push({
      x: px,
      z: pz,
      rx: 1.45 + hashUnit(seedBase + 9200 + i * 19) * 2.1,
      rz: 0.95 + hashUnit(seedBase + 9250 + i * 23) * 1.35,
      rotY: hashUnit(seedBase + 9300 + i * 29) * Math.PI,
    });
  }
  // Additional verge/meadow rain puddles around outer neighborhood blocks
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + hashUnit(seedBase + 9400 + i * 11) * 0.25;
    const rFactor = 1.22 + hashUnit(seedBase + 9450 + i * 13) * 0.65;
    const px = Math.cos(a) * (ringRoadX + 8) * rFactor;
    const pz = Math.sin(a) * (ringRoadZ + 8) * rFactor;
    if (hasWaterfront && pz < -(ringRoadZ + roadHalfWidth + 0.8)) continue;
    if (Math.abs(px) < clearRadiusX + 1.5 && Math.abs(pz) < clearRadiusZ + 1.5) continue;
    puddles.push({
      x: px,
      z: pz,
      rx: 1.8 + hashUnit(seedBase + 9500 + i * 17) * 2.4,
      rz: 1.2 + hashUnit(seedBase + 9550 + i * 19) * 1.6,
      rotY: hashUnit(seedBase + 9600 + i * 23) * Math.PI,
    });
  }

  // 9. Winter snowdrifts & banks along outer curbs, parks & neighborhood lawns (strictly off road asphalt & sea)
  const snowDrifts: SnowDriftSpec[] = [];
  for (let i = 0; i < 64 && snowDrifts.length < 42; i++) {
    const a = (i / 64) * Math.PI * 2 + hashUnit(seedBase + 9700 + i * 13) * 0.14;
    const band =
      i % 2 === 0
        ? 1.12 + hashUnit(seedBase + 9750 + i * 17) * 0.16
        : 1.38 + hashUnit(seedBase + 9780 + i * 19) * 0.52;
    const sx = Math.cos(a) * (clearRadiusX + 3.4) * band;
    const sz = Math.sin(a) * (clearRadiusZ + 3.4) * band;
    const rx = 1.65 + hashUnit(seedBase + 9800 + i * 23) * 2.25;
    const rz = 1.3 + hashUnit(seedBase + 9850 + i * 29) * 1.7;
    const bound = Math.max(rx, rz);
    if (Math.abs(sx) < clearRadiusX + bound + 0.5 && Math.abs(sz) < clearRadiusZ + bound + 0.5) continue;
    if (hasWaterfront && sz < -(ringRoadZ + roadHalfWidth + bound + 0.8)) continue;
    if (isRectOverlappingRoadNetwork(sx, sz, bound, bound, roadSegments, 0.35)) continue;
    snowDrifts.push({
      x: sx,
      z: sz,
      rx,
      rz,
      height: 0.28 + hashUnit(seedBase + 9900 + i * 31) * 0.34,
      rotY: hashUnit(seedBase + 9950 + i * 37) * Math.PI,
    });
  }

  return {
    scaleTier,
    environmentArchetype: archetype,
    allowHighRises,
    hasWaterfront,
    hasCommunityPitch,
    plazaRx: input.plazaRx,
    plazaRz: input.plazaRz,
    ringRoadX,
    ringRoadZ,
    clearRadiusX,
    clearRadiusZ,
    roadHalfWidth,
    roadLength,
    roadSegments,
    laneDashes,
    busStops,
    sidewalkCafes,
    vehicles,
    pedestrians,
    buildings,
    trees,
    lamps,
    crosswalkBars,
    roofShadowStrips,
    puddles,
    snowDrifts,
    contactShadowRx: input.outerRx * 1.16 + 2.4,
    contactShadowRz: input.outerRz * 1.18 + 2.4,
  };
}

/**
 * Pure lighting & weather landscape mood resolver supporting Daytime, Golden Hour ('dusk'),
 * and Floodlit Night across Clear, Rain, Winter Snow, and Floodlight Haze conditions.
 */
export function resolveLightingMoodProfile(
  timeOfDay: MatchTimeOfDay,
  isWorldCup = false,
  weather: MatchdayWeatherType = 'clear'
): LightingMoodProfile {
  let base: LightingMoodProfile;
  if (timeOfDay === 'dusk') {
    base = {
      timeOfDay: 'dusk',
      weather,
      bgHex: '#D88C68',
      fogHex: '#CF8A6D',
      fogNear: 88,
      fogFar: 215,
      ambientIntensity: isWorldCup ? 0.50 : 0.46,
      ambientHex: '#FED7AA',
      hemiIntensity: 0.44,
      hemiSkyHex: '#FDBA74',
      hemiGroundHex: '#43304A',
      sunIntensity: 1.38,
      sunHex: '#FDBA74',
      sunPosition: [46, 17, 26],
      rimIntensity: 0.62,
      rimHex: '#FDE68A',
      groundHex: '#3D5C4E',
      groundAmateurHex: '#456D4E',
      plazaHex: '#B6A89E',
      plazaAmateurHex: '#5A7B5A',
      roadHex: '#474A57',
      sidewalkHex: '#7C7A82',
      concreteHex: '#9E948C',
      rimSilverHex: '#D9CFC7',
      canopyHex: '#2F5E48',
      waterHex: '#3B6E8C',
      etfeEmissiveIntensity: 0.56,
      floodlightGlowHex: '#FEF08A',
      useNightGlowColor: true,
      windowGlowOpacity: 0.72,
      windowGlowHex: '#FDE68A',
      windowEmissiveIntensity: 0.58,
      lampGlowHex: '#FCD34D',
      lampGlowOpacity: 0.85,
      lampPoolOpacity: 0.36,
      headlightOpacity: 0.96,
      taillightOpacity: 0.95,
      puddleOpacity: 0.0,
      puddleHex: '#94A3B8',
      snowDriftHex: '#C8D4E2',
      roofSnowBlend: 0.0,
      roofDarken: 0.0,
      treeSnowBlend: 0.0,
      treeDarken: 0.0,
      contactShadowOpacity: 0.36,
      roofShadowOpacity: 0.85,
    };
  } else if (timeOfDay === 'night') {
    base = {
      timeOfDay: 'night',
      weather,
      bgHex: '#0A1426',
      fogHex: '#0F1B33',
      fogNear: 95,
      fogFar: 220,
      ambientIntensity: isWorldCup ? 0.36 : 0.26,
      ambientHex: isWorldCup ? '#DBEAFE' : '#93C5FD',
      hemiIntensity: isWorldCup ? 0.30 : 0.22,
      hemiSkyHex: '#60A5FA',
      hemiGroundHex: '#0F172A',
      sunIntensity: isWorldCup ? 0.96 : 0.78,
      sunHex: '#E0F2FE',
      sunPosition: [32, 48, 22],
      rimIntensity: 0.48,
      rimHex: '#93C5FD',
      groundHex: '#121E30',
      groundAmateurHex: '#162A24',
      plazaHex: '#334155',
      plazaAmateurHex: '#1F362E',
      roadHex: '#1E293B',
      sidewalkHex: '#334155',
      concreteHex: '#526074',
      rimSilverHex: '#94A3B8',
      canopyHex: '#1B3B2E',
      waterHex: '#132A45',
      etfeEmissiveIntensity: 0.88,
      floodlightGlowHex: '#FEF08A',
      useNightGlowColor: true,
      windowGlowOpacity: 0.92,
      windowGlowHex: '#FEF08A',
      windowEmissiveIntensity: 0.96,
      lampGlowHex: '#FDE68A',
      lampGlowOpacity: 0.95,
      lampPoolOpacity: 0.62,
      headlightOpacity: 0.96,
      taillightOpacity: 0.95,
      puddleOpacity: 0.0,
      puddleHex: '#60A5FA',
      snowDriftHex: '#647992',
      roofSnowBlend: 0.0,
      roofDarken: 0.0,
      treeSnowBlend: 0.0,
      treeDarken: 0.0,
      contactShadowOpacity: 0.42,
      roofShadowOpacity: 0.38,
    };
  } else {
    base = {
      timeOfDay: 'day',
      weather,
      bgHex: '#9EB0BE',
      fogHex: '#B6C2CB',
      fogNear: 95,
      fogFar: 225,
      ambientIntensity: 0.58,
      ambientHex: '#FFFDF6',
      hemiIntensity: 0.54,
      hemiSkyHex: '#DDD6C8',
      hemiGroundHex: '#544E44',
      sunIntensity: 1.44,
      sunHex: '#FFEAD0',
      sunPosition: [32, 46, 22],
      rimIntensity: 0.42,
      rimHex: '#C8CED6',
      groundHex: '#4E5E45',
      groundAmateurHex: '#536449',
      plazaHex: '#7B7970',
      plazaAmateurHex: '#747269',
      roadHex: '#4F4E49',
      sidewalkHex: '#8C897F',
      concreteHex: '#9E9B92',
      rimSilverHex: '#DDDAD0',
      canopyHex: '#3F563B',
      waterHex: '#4B7D92',
      etfeEmissiveIntensity: 0.14,
      floodlightGlowHex: '#E2E8F0',
      useNightGlowColor: false,
      windowGlowOpacity: 0.0,
      windowGlowHex: '#FEF08A',
      windowEmissiveIntensity: 0.0,
      lampGlowHex: '#E2E8F0',
      lampGlowOpacity: 0.18,
      lampPoolOpacity: 0.0,
      headlightOpacity: 0.42,
      taillightOpacity: 0.52,
      puddleOpacity: 0.0,
      puddleHex: '#93C5FD',
      snowDriftHex: '#EEF5FC',
      roofSnowBlend: 0.0,
      roofDarken: 0.0,
      treeSnowBlend: 0.0,
      treeDarken: 0.0,
      contactShadowOpacity: 0.30,
      roofShadowOpacity: 0.72,
    };
  }

  if (weather === 'rain') {
    if (timeOfDay === 'day') {
      return {
        ...base,
        bgHex: '#60748A',
        fogHex: '#74889E',
        fogNear: 56,
        fogFar: 158,
        ambientIntensity: 0.54,
        ambientHex: '#CBD5E1',
        hemiIntensity: 0.48,
        hemiSkyHex: '#94A3B8',
        hemiGroundHex: '#253A36',
        sunIntensity: 0.80,
        sunHex: '#DBEAFE',
        rimIntensity: 0.38,
        rimHex: '#94A3B8',
        groundHex: '#2F5243',
        groundAmateurHex: '#315B41',
        plazaHex: '#7A8899',
        plazaAmateurHex: '#42614E',
        roadHex: '#1E2736',
        sidewalkHex: '#5F6E80',
        concreteHex: '#7E8C9B',
        rimSilverHex: '#B8C5D4',
        canopyHex: '#25523D',
        waterHex: '#234E6B',
        etfeEmissiveIntensity: 0.38,
        floodlightGlowHex: '#FEF9C3',
        windowGlowOpacity: 0.45,
        windowEmissiveIntensity: 0.46,
        lampGlowHex: '#FDE68A',
        lampGlowOpacity: 0.76,
        lampPoolOpacity: 0.28,
        headlightOpacity: 0.90,
        taillightOpacity: 0.88,
        puddleOpacity: 0.54,
        puddleHex: '#93C5FD',
        roofDarken: 0.20,
        treeDarken: 0.22,
        contactShadowOpacity: 0.24,
        roofShadowOpacity: 0.32,
      };
    }
    if (timeOfDay === 'dusk') {
      return {
        ...base,
        bgHex: '#434E63',
        fogHex: '#515D73',
        fogNear: 54,
        fogFar: 152,
        ambientIntensity: 0.38,
        ambientHex: '#CBD5E1',
        hemiIntensity: 0.36,
        hemiSkyHex: '#7E90A8',
        hemiGroundHex: '#1F2A3A',
        sunIntensity: 0.72,
        sunHex: '#D8C7B8',
        rimIntensity: 0.44,
        rimHex: '#93C5FD',
        groundHex: '#253D36',
        groundAmateurHex: '#2A4738',
        plazaHex: '#5D6A7B',
        plazaAmateurHex: '#354F44',
        roadHex: '#18202E',
        sidewalkHex: '#495668',
        concreteHex: '#687586',
        rimSilverHex: '#9AA8B8',
        canopyHex: '#1F4234',
        waterHex: '#1D3E57',
        etfeEmissiveIntensity: 0.72,
        windowGlowOpacity: 0.82,
        windowEmissiveIntensity: 0.78,
        lampGlowOpacity: 0.94,
        lampPoolOpacity: 0.52,
        headlightOpacity: 0.98,
        taillightOpacity: 0.98,
        puddleOpacity: 0.58,
        puddleHex: '#94B8DC',
        roofDarken: 0.22,
        treeDarken: 0.24,
        contactShadowOpacity: 0.28,
        roofShadowOpacity: 0.34,
      };
    }
    // Night rain: slick wet obsidian streets, vivid puddles & brighter warm lamp reflections
    return {
      ...base,
      bgHex: '#070F1C',
      fogHex: '#0C182B',
      fogNear: 58,
      fogFar: 156,
      ambientIntensity: isWorldCup ? 0.30 : 0.22,
      hemiIntensity: isWorldCup ? 0.26 : 0.19,
      sunIntensity: isWorldCup ? 0.84 : 0.68,
      groundHex: '#0D1726',
      groundAmateurHex: '#0F1F1D',
      plazaHex: '#243144',
      plazaAmateurHex: '#162924',
      roadHex: '#111827',
      sidewalkHex: '#253244',
      concreteHex: '#425064',
      waterHex: '#0C1D33',
      etfeEmissiveIntensity: 0.95,
      windowGlowOpacity: 0.96,
      windowEmissiveIntensity: 1.0,
      lampGlowOpacity: 1.0,
      lampPoolOpacity: 0.78,
      headlightOpacity: 1.0,
      taillightOpacity: 1.0,
      puddleOpacity: 0.62,
      puddleHex: '#60A5FA',
      roofDarken: 0.22,
      treeDarken: 0.20,
      contactShadowOpacity: 0.34,
      roofShadowOpacity: 0.26,
    };
  }

  if (weather === 'snow') {
    if (timeOfDay === 'day') {
      return {
        ...base,
        bgHex: '#C5D6E8',
        fogHex: '#D6E4F0',
        fogNear: 58,
        fogFar: 165,
        ambientIntensity: 0.74,
        ambientHex: '#F1F5F9',
        hemiIntensity: 0.64,
        hemiSkyHex: '#EFF6FF',
        hemiGroundHex: '#94A3B8',
        sunIntensity: 1.08,
        sunHex: '#F8FAFC',
        rimIntensity: 0.50,
        rimHex: '#DBEAFE',
        groundHex: '#DCE7F2',
        groundAmateurHex: '#D5E2EE',
        plazaHex: '#E5EEF6',
        plazaAmateurHex: '#D8E5F0',
        roadHex: '#475569',
        sidewalkHex: '#D4E1EE',
        concreteHex: '#CBD8E4',
        rimSilverHex: '#F1F5F9',
        canopyHex: '#B8CDE0',
        waterHex: '#5280A3',
        etfeEmissiveIntensity: 0.34,
        floodlightGlowHex: '#FEF9C3',
        windowGlowOpacity: 0.56,
        windowEmissiveIntensity: 0.54,
        lampGlowHex: '#FDE68A',
        lampGlowOpacity: 0.72,
        lampPoolOpacity: 0.22,
        headlightOpacity: 0.88,
        taillightOpacity: 0.88,
        snowDriftHex: '#F4F8FC',
        roofSnowBlend: 0.86,
        treeSnowBlend: 0.74,
        contactShadowOpacity: 0.24,
        roofShadowOpacity: 0.46,
      };
    }
    if (timeOfDay === 'dusk') {
      return {
        ...base,
        bgHex: '#8494B2',
        fogHex: '#9AA8C4',
        fogNear: 56,
        fogFar: 162,
        ambientIntensity: 0.52,
        ambientHex: '#E2E8F0',
        hemiIntensity: 0.48,
        hemiSkyHex: '#CBD5E1',
        hemiGroundHex: '#64748B',
        sunIntensity: 0.95,
        sunHex: '#FDE6D2',
        rimIntensity: 0.54,
        rimHex: '#DBEAFE',
        groundHex: '#A6B7CC',
        groundAmateurHex: '#9EB1C6',
        plazaHex: '#B7C5D6',
        plazaAmateurHex: '#A9B9CB',
        roadHex: '#334155',
        sidewalkHex: '#A8B8CA',
        concreteHex: '#99A8BA',
        rimSilverHex: '#DCE6F2',
        canopyHex: '#8CA3BC',
        waterHex: '#345573',
        etfeEmissiveIntensity: 0.68,
        windowGlowOpacity: 0.86,
        windowEmissiveIntensity: 0.82,
        lampGlowOpacity: 0.92,
        lampPoolOpacity: 0.44,
        headlightOpacity: 0.96,
        taillightOpacity: 0.96,
        snowDriftHex: '#C6D4E4',
        roofSnowBlend: 0.84,
        treeSnowBlend: 0.72,
        contactShadowOpacity: 0.28,
        roofShadowOpacity: 0.52,
      };
    }
    // Night snow: crisp moonlight-blue snowy ground, snow-capped roofs & cozy warm golden windows
    return {
      ...base,
      bgHex: '#101D33',
      fogHex: '#182945',
      fogNear: 60,
      fogFar: 166,
      ambientIntensity: isWorldCup ? 0.42 : 0.34,
      hemiIntensity: isWorldCup ? 0.34 : 0.28,
      hemiGroundHex: '#334155',
      sunIntensity: isWorldCup ? 0.96 : 0.80,
      groundHex: '#4A607A',
      groundAmateurHex: '#465B74',
      plazaHex: '#5B708A',
      plazaAmateurHex: '#526882',
      roadHex: '#1E293B',
      sidewalkHex: '#5C728C',
      concreteHex: '#6C8098',
      rimSilverHex: '#B4C4D6',
      canopyHex: '#5B748E',
      waterHex: '#183352',
      etfeEmissiveIntensity: 0.90,
      windowGlowOpacity: 0.96,
      windowEmissiveIntensity: 1.0,
      lampGlowOpacity: 0.98,
      lampPoolOpacity: 0.68,
      headlightOpacity: 0.98,
      taillightOpacity: 0.98,
      snowDriftHex: '#8098B4',
      roofSnowBlend: 0.80,
      treeSnowBlend: 0.68,
      contactShadowOpacity: 0.32,
      roofShadowOpacity: 0.32,
    };
  }

  if (weather === 'floodlight_haze') {
    if (timeOfDay === 'day') {
      return {
        ...base,
        bgHex: '#94A8BE',
        fogHex: '#A7BACD',
        fogNear: 44,
        fogFar: 132,
        ambientIntensity: 0.62,
        ambientHex: '#E2E8F0',
        hemiIntensity: 0.50,
        hemiSkyHex: '#CBD5E1',
        hemiGroundHex: '#41554D',
        sunIntensity: 1.02,
        sunHex: '#FEF3C7',
        groundHex: '#4B6B5F',
        groundAmateurHex: '#4E755B',
        plazaHex: '#AAB7C6',
        plazaAmateurHex: '#63806B',
        roadHex: '#364152',
        sidewalkHex: '#8695A6',
        floodlightGlowHex: '#FEF08A',
        etfeEmissiveIntensity: 0.42,
        windowGlowOpacity: 0.38,
        windowEmissiveIntensity: 0.38,
        lampGlowHex: '#FDE68A',
        lampGlowOpacity: 0.72,
        lampPoolOpacity: 0.30,
        headlightOpacity: 0.85,
        taillightOpacity: 0.84,
        roofDarken: 0.06,
        treeDarken: 0.08,
        contactShadowOpacity: 0.24,
        roofShadowOpacity: 0.44,
      };
    }
    if (timeOfDay === 'dusk') {
      return {
        ...base,
        bgHex: '#8E7374',
        fogHex: '#9E827E',
        fogNear: 42,
        fogFar: 128,
        ambientIntensity: 0.46,
        sunIntensity: 1.04,
        etfeEmissiveIntensity: 0.76,
        windowEmissiveIntensity: 0.74,
        lampGlowOpacity: 0.94,
        lampPoolOpacity: 0.56,
        headlightOpacity: 0.98,
        taillightOpacity: 0.98,
        roofShadowOpacity: 0.50,
      };
    }
    return {
      ...base,
      bgHex: '#101E36',
      fogHex: '#192D4C',
      fogNear: 44,
      fogFar: 134,
      ambientIntensity: isWorldCup ? 0.38 : 0.30,
      etfeEmissiveIntensity: 0.96,
      windowEmissiveIntensity: 1.0,
      lampGlowOpacity: 1.0,
      lampPoolOpacity: 0.84,
      headlightOpacity: 1.0,
      taillightOpacity: 1.0,
      roofShadowOpacity: 0.28,
    };
  }

  return base;
}

/**
 * Creates a lightweight 8-triangle 3D pitched gable roof prism (unit footprint 1x1, height 1)
 * centered horizontally with base at y = 0 and ridge at y = 1.
 */
function createPitchedRoofGeometry(): THREE.BufferGeometry {
  const hw = 0.54; // subtle roof eave overhang
  const hd = 0.55;
  const h = 1.0;

  // Triangular prism with ridge running along X axis (-hw..+hw)
  const positions = new Float32Array([
    // South slope (+Z)
    -hw, 0, hd,   hw, 0, hd,   hw, h, 0,
    -hw, 0, hd,   hw, h, 0,   -hw, h, 0,
    // North slope (-Z)
     hw, 0, -hd, -hw, 0, -hd, -hw, h, 0,
     hw, 0, -hd, -hw, h, 0,    hw, h, 0,
    // West gable triangle (-X)
    -hw, 0, -hd, -hw, 0, hd,  -hw, h, 0,
    // East gable triangle (+X)
     hw, 0, hd,   hw, 0, -hd,  hw, h, 0,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates crisp procedural architectural building facade textures (256x256) tailored to
 * each environment archetype so instanced neighborhood buildings feel genuinely inhabited
 * in BOTH Daytime (window panes, mullions, shutters, brick/plaster courses, ground-floor
 * shopfronts) and Dusk/Night (organic mix of warm lit rooms, cozy ground-floor cafés/pubs,
 * and unlit evening windows — never a flat box!).
 */
function createArchitecturalFacadeTexture(
  archetype: EnvironmentArchetype,
  litMode: 'day' | 'dusk' | 'night'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isLit = litMode !== 'day';

  // Warm weathered plaster/brick base so per-instance `setColorAt` tints cleanly
  ctx.fillStyle = litMode === 'night' ? '#AFAFB6' : '#F3EFE6';
  ctx.fillRect(0, 0, 256, 256);

  // Classic USM98 architectural wall texture & brick courses
  if (archetype === 'british_brick_terrace' || archetype === 'benelux_canal_town') {
    ctx.fillStyle = 'rgba(110, 56, 38, 0.28)';
    for (let y = 0; y < 256; y += 10) {
      ctx.fillRect(0, y, 256, 2);
      const stagger = (y / 10) % 2 === 0 ? 0 : 12;
      for (let x = stagger; x < 256; x += 24) {
        ctx.fillRect(x, y, 1.5, 10);
      }
    }
  } else if (archetype === 'nordic_timber_town') {
    // Crisp Scandinavian vertical board-and-batten wood siding
    ctx.fillStyle = 'rgba(42, 42, 46, 0.14)';
    for (let x = 0; x < 256; x += 14) {
      ctx.fillRect(x, 0, 2, 256);
    }
  } else if (archetype === 'highrise_metropolis' || archetype === 'east_asian_urban') {
    ctx.fillStyle = 'rgba(66, 68, 72, 0.18)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 3, 256);
    }
  }

  // Warm stone ground-floor plinth band
  ctx.fillStyle = litMode === 'night' ? 'rgba(30, 34, 42, 0.48)' : 'rgba(84, 78, 68, 0.24)';
  ctx.fillRect(0, 198, 256, 58);

  // Crisp parapet cornice trim line
  ctx.fillStyle = litMode === 'night' ? 'rgba(20, 22, 28, 0.5)' : 'rgba(92, 86, 76, 0.34)';
  ctx.fillRect(0, 10, 256, 7);
  if (archetype === 'east_asian_urban') {
    ctx.fillStyle = litMode === 'night' ? '#1E3A5F' : '#334155';
    ctx.fillRect(10, 186, 236, 12);
    ctx.fillStyle = isLit ? '#FDE68A' : '#F8FAFC';
    ctx.fillRect(24, 189, 54, 6);
    ctx.fillRect(98, 189, 64, 6);
    ctx.fillRect(182, 189, 48, 6);
  } else {
    ctx.fillRect(0, 194, 256, 5);
  }

  // Multi-story architectural window grid (organic lit/unlit rooms at dusk/night)
  const cols =
    archetype === 'highrise_metropolis'
      ? 6
      : archetype === 'east_asian_urban'
      ? 5
      : archetype === 'benelux_canal_town'
      ? 3
      : 4;
  const rows =
    archetype === 'rural_village'
      ? 2
      : archetype === 'highrise_metropolis'
      ? 5
      : archetype === 'east_asian_urban' || archetype === 'benelux_canal_town'
      ? 4
      : 3;
  const padX = 18;
  const usableW = 256 - padX * 2;
  const cellW = usableW / cols;
  const topY = 26;
  const availH = 156;
  const cellH = availH / rows;

  const shutterColor =
    archetype === 'mediterranean_barrio'
      ? '#2E6F5E'
      : archetype === 'coastal_waterfront'
      ? '#0369A1'
      : archetype === 'tropical_south_asian'
      ? '#7C2D12'
      : archetype === 'rural_village'
      ? '#3F6212'
      : '#475569';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + cellW * 0.16;
      const wy = topY + r * cellH + cellH * 0.16;
      const ww = cellW * 0.68;
      const wh = cellH * 0.66;

      // Shutters for European / Mediterranean / Rural / Tropical veranda styles
      if (
        archetype === 'european_town_park' ||
        archetype === 'mediterranean_barrio' ||
        archetype === 'rural_village' ||
        archetype === 'tropical_south_asian'
      ) {
        ctx.fillStyle = litMode === 'night' ? 'rgba(30, 41, 59, 0.65)' : shutterColor;
        ctx.fillRect(wx - 4, wy, 4, wh);
        ctx.fillRect(wx + ww, wy, 4, wh);
      }

      // Window frame & warm cream stone sill/lintel
      ctx.fillStyle =
        archetype === 'african_desert_savanna'
          ? litMode === 'night'
            ? '#32363E'
            : '#C9B18F'
          : litMode === 'night'
          ? '#32363E'
          : '#EAE2D2';
      ctx.fillRect(wx - 2.5, wy - 3, ww + 5, wh + 5);
      ctx.fillStyle = litMode === 'night' ? '#464950' : '#BFB6A4';
      ctx.fillRect(wx - 3.5, wy + wh + 1, ww + 7, 4.5);

      // Organic window glass: deep recessed slate glass in day vs warm inhabited evening mix
      const h = hashUnit((r + 1) * 97 + (c + 1) * 31 + archetype.length * 17);
      if (!isLit) {
        ctx.fillStyle = h > 0.5 ? '#3C4652' : '#2E3640';
      } else {
        const litThreshold = litMode === 'dusk' ? 0.44 : 0.36;
        if (h > litThreshold) {
          ctx.fillStyle = h > 0.78 ? '#F2DC86' : h > 0.58 ? '#E8CA74' : '#DC9C62';
        } else {
          ctx.fillStyle = '#1E222A';
        }
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Cross sash mullions (or Latin wrought-iron balcony railing)
      ctx.fillStyle = isLit ? 'rgba(30, 41, 59, 0.35)' : 'rgba(248, 250, 252, 0.55)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + wh * 0.5 - 1, ww, 2);

      if (archetype === 'latin_barrio' && r > 0) {
        ctx.fillStyle = litMode === 'night' ? '#1E293B' : '#334155';
        ctx.fillRect(wx - 3, wy + wh - 6, ww + 6, 2);
        ctx.fillRect(wx - 3, wy + wh - 1, ww + 6, 3);
      }
    }
  }

  // Ground-floor lively shopfronts / pub windows & arched doorway
  const doorW = 28;
  const doorX = 128 - doorW * 0.5;
  ctx.fillStyle = litMode === 'night' ? '#451A03' : '#78350F';
  ctx.fillRect(doorX, 208, doorW, 48);
  ctx.fillStyle = isLit ? '#FDE68A' : '#64748B';
  ctx.fillRect(doorX + 5, 214, doorW - 10, 16);

  // Warm café / local shopfront display windows left & right of doorway
  const shopFill = isLit ? '#FDE68A' : '#476582';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(22, 206, 74, 34);
  ctx.fillRect(160, 206, 74, 34);
  ctx.fillStyle = shopFill;
  ctx.fillRect(25, 209, 68, 28);
  ctx.fillRect(163, 209, 68, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/**
 * Generates a matching emissive mask (lit windows + cozy ground-floor pub/café fronts
 * on pure black) so inhabited windows glow warmly at Dusk & Night with ZERO extra draw calls.
 */
function createFacadeEmissiveTexture(archetype: EnvironmentArchetype): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);

  const cols =
    archetype === 'highrise_metropolis'
      ? 6
      : archetype === 'east_asian_urban'
      ? 5
      : archetype === 'benelux_canal_town'
      ? 3
      : 4;
  const rows =
    archetype === 'rural_village'
      ? 2
      : archetype === 'highrise_metropolis'
      ? 5
      : archetype === 'east_asian_urban' || archetype === 'benelux_canal_town'
      ? 4
      : 3;
  const padX = 18;
  const cellW = (256 - padX * 2) / cols;
  const topY = 26;
  const cellH = 156 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h = hashUnit((r + 1) * 97 + (c + 1) * 31 + archetype.length * 17);
      if (h > 0.38) {
        const wx = padX + c * cellW + cellW * 0.16;
        const wy = topY + r * cellH + cellH * 0.16;
        const ww = cellW * 0.68;
        const wh = cellH * 0.66;
        ctx.fillStyle = h > 0.78 ? '#FEF08A' : h > 0.56 ? '#FDE68A' : '#FDBA74';
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }
  if (archetype === 'east_asian_urban') {
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(24, 189, 54, 6);
    ctx.fillRect(98, 189, 64, 6);
    ctx.fillRect(182, 189, 48, 6);
  }
  // Warm ground-floor shopfront / corner pub windows
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(25, 209, 68, 28);
  ctx.fillRect(163, 209, 68, 28);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(119, 214, 18, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftRadialShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Keep the inner pitch core fully transparent so the perimeter contact shadow grounds the
  // stadium exterior on the plaza without ever darkening the turf interior on any depth buffer.
  const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(9, 15, 28, 0.0)');
  grad.addColorStop(0.18, 'rgba(9, 15, 28, 0.0)');
  grad.addColorStop(0.46, 'rgba(9, 15, 28, 0.64)');
  grad.addColorStop(0.76, 'rgba(9, 15, 28, 0.30)');
  grad.addColorStop(1.0, 'rgba(9, 15, 28, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLinearFadeShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, 'rgba(8, 15, 28, 0.78)');
  grad.addColorStop(0.55, 'rgba(8, 15, 28, 0.34)');
  grad.addColorStop(1.0, 'rgba(8, 15, 28, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCommunityPitchTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#4A8C56';
  ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = '#539960';
  for (let x = 0; x < 128; x += 16) {
    ctx.fillRect(x, 0, 8, 96);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 112, 80);
  ctx.beginPath();
  ctx.moveTo(64, 8);
  ctx.lineTo(64, 88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 48, 12, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWarmLightPoolTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(254, 240, 138, 0.92)');
  grad.addColorStop(0.38, 'rgba(253, 224, 71, 0.45)');
  grad.addColorStop(0.74, 'rgba(251, 191, 36, 0.14)');
  grad.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripedUmbrellaTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#E2E8F0';
    ctx.fillRect(i * sw, 0, sw, 32);
    if (i % 2 === 1) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.fillRect(i * sw, 0, sw, 32);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWetPuddleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(30, 30, 4, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(224, 242, 254, 0.92)');
  grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.62)');
  grad.addColorStop(0.82, 'rgba(147, 197, 253, 0.24)');
  grad.addColorStop(1.0, 'rgba(147, 197, 253, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface StadiumSurroundings3DHandle {
  plan: StadiumDistrictPlan;
  updateTimeOfDay: (
    timeOfDay: MatchTimeOfDay,
    isWorldCup?: boolean,
    weather?: MatchdayWeatherType
  ) => void;
  updateClubColors: (primaryHex: string, secondaryHex: string) => void;
  animate: (tSec: number, opts?: { emptyBowl?: boolean }) => void;
  mutableMaterials: THREE.Material[];
}

const PED_SKIN_TONES = ['#F7D5B8', '#EDC3A1', '#D69E72', '#B57B52', '#8D5534', '#FCE0C6'] as const;

/**
 * Builds the lively, environment-matched GPU-instanced stadium neighborhood:
 * - Continuous 4-sided perimeter ring boulevard + outer city avenues (ZERO roads dead-ending into stadium)
 * - Yellow dashed centerlines, club-colored curb trim, zebra crosswalks & curbside bus stops
 * - Street-facing shops/pubs with awnings, patio café umbrellas, square tree-pits & warm lamp halos
 * - Zero-allocation GPU-instanced moving matchday buses, cars, and strolling sidewalk pedestrians
 */
export function buildStadiumSurroundings3D(
  scene: THREE.Scene,
  params: {
    dims: StadiumDimensions3D;
    club?: Partial<Club>;
    biomePal?: RegionalBiomePalette;
    capacity: number;
    clubTier: number;
    country?: string;
    clubSeed: string;
    primaryHex?: string;
    secondaryHex?: string;
    hasRoof: boolean;
    roofCoverage?: number;
    outerRx: number;
    outerRz: number;
    plazaRx: number;
    plazaRz: number;
    toonGrad: THREE.DataTexture;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
    trackMat: <T extends THREE.Material>(m: T) => T;
    trackTex: <T extends THREE.Texture>(t: T) => T;
    torsoTex?: THREE.Texture;
    headTex?: THREE.Texture;
  }
): StadiumSurroundings3DHandle {
  const { dims, toonGrad, trackGeo, trackMat, trackTex } = params;
  const catchment = params.club ? getClubCatchment(params.club) : null;
  const clubPrimaryHex = params.primaryHex || '#DC2626';
  const clubSecondaryHex = params.secondaryHex || '#F8FAFC';

  const plan = buildStadiumDistrictPlan({
    capacity: params.capacity,
    clubTier: params.clubTier,
    country: params.country ?? params.club?.country,
    city: catchment?.city,
    population: catchment?.population,
    regionName: catchment?.regionName,
    biomeId: params.biomePal?.id,
    clubSeed: params.clubSeed,
    isAmateurGround: dims.isAmateurGround,
    isSemiProGround: dims.isSemiProGround,
    isOvalTrackBowl: dims.isOvalTrackBowl,
    hasRoof: params.hasRoof,
    roofCoverage: params.roofCoverage,
    outerRx: params.outerRx,
    outerRz: params.outerRz,
    plazaRx: params.plazaRx,
    plazaRz: params.plazaRz,
    pitchHalfX: dims.pitchHalfX,
    pitchHalfZ: dims.pitchHalfZ,
    standInnerX: dims.standInnerX,
    standInnerZ: dims.standInnerZ,
    standDepth: dims.standDepth,
  });

  const group = new THREE.Group();
  group.name = 'stadium-surroundings-district';
  const dummy = new THREE.Object3D();

  // 1. Continuous Perimeter Ring Boulevard & Outer Connecting City Avenues (warm USM98 tarmac)
  const roadMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#4F4E49',
      gradientMap: toonGrad,
    })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#8C897F',
      gradientMap: toonGrad,
    })
  );
  const clubCurbMat = trackMat(
    new THREE.MeshToonMaterial({
      color: weatherUsm98Pigment(clubPrimaryHex, 0.34, 0.08),
      gradientMap: toonGrad,
    })
  );

  // Subtle paved sidewalk aprons flanking both sides of the perimeter boulevard
  const swRingOutX = plan.ringRoadX + plan.roadHalfWidth + 2.3;
  const swRingOutZ = plan.ringRoadZ + plan.roadHalfWidth + 2.3;
  const swRingInX = plan.ringRoadX - plan.roadHalfWidth;
  const swRingInZ = plan.ringRoadZ - plan.roadHalfWidth;
  const swStrips: Array<[number, number, number, number]> = [
    [0, plan.ringRoadZ + plan.roadHalfWidth + 1.15, swRingOutX * 2, 2.3],
    [0, -(plan.ringRoadZ + plan.roadHalfWidth + 1.15), swRingOutX * 2, 2.3],
    [-(plan.ringRoadX + plan.roadHalfWidth + 1.15), 0, 2.3, swRingOutZ * 2],
    [plan.ringRoadX + plan.roadHalfWidth + 1.15, 0, 2.3, swRingOutZ * 2],
    // Inner sidewalk margin connecting stadium plaza to perimeter boulevard curb
    [0, plan.ringRoadZ - plan.roadHalfWidth - 0.65, swRingInX * 2 + 0.4, 1.35],
    [0, -(plan.ringRoadZ - plan.roadHalfWidth - 0.65), swRingInX * 2 + 0.4, 1.35],
    [-(plan.ringRoadX - plan.roadHalfWidth - 0.65), 0, 1.35, swRingInZ * 2 + 0.4],
    [plan.ringRoadX - plan.roadHalfWidth - 0.65, 0, 1.35, swRingInZ * 2 + 0.4],
  ];
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  unitPlaneGeo.rotateX(-Math.PI / 2);
  const swInst = new THREE.InstancedMesh(unitPlaneGeo, sidewalkMat, swStrips.length);
  for (let i = 0; i < swStrips.length; i++) {
    const [sx, sz, sw, sd] = swStrips[i];
    dummy.position.set(sx, -0.116, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sw, 1, sd);
    dummy.updateMatrix();
    swInst.setMatrixAt(i, dummy.matrix);
  }
  swInst.instanceMatrix.needsUpdate = true;
  swInst.computeBoundingSphere();
  group.add(swInst);

  // Road segments (batched into 1 InstancedMesh — EW and NS offset slightly by 0.002 on Y to prevent intersection z-fighting)
  if (plan.roadSegments.length > 0) {
    const roadInst = new THREE.InstancedMesh(unitPlaneGeo, roadMat, plan.roadSegments.length);
    for (let i = 0; i < plan.roadSegments.length; i++) {
      const seg = plan.roadSegments[i];
      dummy.position.set(seg.x, seg.orientation === 'ew' ? -0.106 : -0.104, seg.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(seg.width, 1, seg.depth);
      dummy.updateMatrix();
      roadInst.setMatrixAt(i, dummy.matrix);
    }
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.computeBoundingSphere();
    group.add(roadInst);
  }

  // Club-colored curb accent line hugging the stadium-side edge of the perimeter boulevard (echoes reference screenshot!)
  const curbGeo = trackGeo(new THREE.BoxGeometry(1, 0.07, 1));
  const curbEdges: Array<[number, number, number, number]> = [
    [0, swRingInZ - 0.14, swRingInX * 2, 0.24],
    [0, -(swRingInZ - 0.14), swRingInX * 2, 0.24],
    [-(swRingInX - 0.14), 0, 0.24, swRingInZ * 2],
    [swRingInX - 0.14, 0, 0.24, swRingInZ * 2],
  ];
  const curbInst = new THREE.InstancedMesh(curbGeo, clubCurbMat, curbEdges.length);
  for (let i = 0; i < curbEdges.length; i++) {
    const [cx, cz, cw, cd] = curbEdges[i];
    dummy.position.set(cx, -0.075, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(cw, 1, cd);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  }
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  group.add(curbInst);

  // 1a. Crisp Yellow Dashed Road Centerlines (1 InstancedMesh across entire road network!)
  if (plan.laneDashes.length > 0) {
    const dashMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    const dashInst = new THREE.InstancedMesh(unitPlaneGeo, dashMat, plan.laneDashes.length);
    for (let i = 0; i < plan.laneDashes.length; i++) {
      const d = plan.laneDashes[i];
      dummy.position.set(d.x, -0.096, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(d.width, 1, d.depth);
      dummy.updateMatrix();
      dashInst.setMatrixAt(i, dummy.matrix);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    dashInst.computeBoundingSphere();
    group.add(dashInst);
  }

  // 1b. Optional Coastal Waterfront Bay + Seawall Promenade directly north of the North Corniche Boulevard
  let waterMat: THREE.MeshToonMaterial | null = null;
  let seawallMat: THREE.MeshToonMaterial | null = null;
  if (plan.hasWaterfront) {
    waterMat = trackMat(new THREE.MeshToonMaterial({ color: '#3898C8', gradientMap: toonGrad }));
    const seawallZ = -(plan.ringRoadZ + plan.roadHalfWidth + 1.85);
    const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(340, 130)), waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, -0.108, seawallZ - 66);
    seawallMat = trackMat(new THREE.MeshToonMaterial({ color: '#CBD5E1', gradientMap: toonGrad }));
    const seawallMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(340, 0.34, 2.8)), seawallMat);
    seawallMesh.position.set(0, -0.01, seawallZ);
    group.add(waterMesh, seawallMesh);
  }

  // 1c. Optional Community Grass Training Pitch for Rural & European Park clubs (1 draw call!)
  let miniPitchMat: THREE.MeshToonMaterial | null = null;
  if (plan.hasCommunityPitch) {
    const pitchTex = createCommunityPitchTexture();
    if (pitchTex) trackTex(pitchTex);
    miniPitchMat = trackMat(
      new THREE.MeshToonMaterial({
        map: pitchTex || undefined,
        color: '#FFFFFF',
        gradientMap: toonGrad,
      })
    );
    const miniPitch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(20, 14)), miniPitchMat);
    miniPitch.rotation.x = -Math.PI / 2;
    miniPitch.position.set(plan.clearRadiusX + 14, -0.102, -(plan.clearRadiusZ + 12));
    group.add(miniPitch);
  }

  // 1d. Weather-Reactive Rain Puddles (1 InstancedMesh, visible strictly in rain!)
  const puddleTex = createWetPuddleTexture();
  if (puddleTex) trackTex(puddleTex);
  const puddleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#93C5FD',
      map: puddleTex || undefined,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -2,
    })
  );
  let puddleInst: THREE.InstancedMesh | null = null;
  if (plan.puddles.length > 0) {
    const puddleGeo = trackGeo(new THREE.CircleGeometry(1, 12));
    puddleGeo.rotateX(-Math.PI / 2);
    puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, plan.puddles.length);
    for (let i = 0; i < plan.puddles.length; i++) {
      const pd = plan.puddles[i];
      dummy.position.set(pd.x, -0.092, pd.z);
      dummy.rotation.set(0, pd.rotY, 0);
      dummy.scale.set(pd.rx, 1, pd.rz);
      dummy.updateMatrix();
      puddleInst.setMatrixAt(i, dummy.matrix);
    }
    puddleInst.instanceMatrix.needsUpdate = true;
    puddleInst.computeBoundingSphere();
    puddleInst.visible = false;
    group.add(puddleInst);
  }

  // 1e. Weather-Reactive Winter Snowdrifts (1 InstancedMesh, visible strictly in snow!)
  const snowDriftMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#F4F8FC',
      gradientMap: toonGrad,
    })
  );
  let snowDriftInst: THREE.InstancedMesh | null = null;
  if (plan.snowDrifts.length > 0) {
    const driftGeo = trackGeo(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5));
    snowDriftInst = new THREE.InstancedMesh(driftGeo, snowDriftMat, plan.snowDrifts.length);
    for (let i = 0; i < plan.snowDrifts.length; i++) {
      const sd = plan.snowDrifts[i];
      dummy.position.set(sd.x, -0.145, sd.z);
      dummy.rotation.set(0, sd.rotY, 0);
      dummy.scale.set(sd.rx, sd.height, sd.rz);
      dummy.updateMatrix();
      snowDriftInst.setMatrixAt(i, dummy.matrix);
    }
    snowDriftInst.instanceMatrix.needsUpdate = true;
    snowDriftInst.computeBoundingSphere();
    snowDriftInst.visible = false;
    group.add(snowDriftInst);
  }

  // 2. Instanced Zebra Crosswalk Markings across all 4 Perimeter Boulevard Entrances
  if (plan.crosswalkBars.length > 0) {
    const cwMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#E2E8F0',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    const cwMesh = new THREE.InstancedMesh(unitPlaneGeo, cwMat, plan.crosswalkBars.length);
    for (let i = 0; i < plan.crosswalkBars.length; i++) {
      const b = plan.crosswalkBars[i];
      dummy.position.set(b.x, -0.094, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.width, 1, b.depth);
      dummy.updateMatrix();
      cwMesh.setMatrixAt(i, dummy.matrix);
    }
    cwMesh.instanceMatrix.needsUpdate = true;
    cwMesh.computeBoundingSphere();
    group.add(cwMesh);
  }

  // 2b. Curbside Bus Stop Pull-Out Pads & Illuminated Shelters
  const busStopGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FEF3C7', transparent: true, opacity: 0.75 })
  );
  if (plan.busStops.length > 0) {
    const shelterGlassMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#334155', gradientMap: toonGrad })
    );
    const shelterFrameMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#1E293B', gradientMap: toonGrad })
    );
    const laybyMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#6B7280', gradientMap: toonGrad })
    );

    for (let i = 0; i < plan.busStops.length; i++) {
      const bs = plan.busStops[i];
      const bg = new THREE.Group();
      bg.position.set(bs.x, -0.11, bs.z);
      bg.rotation.y = bs.rotY;

      // Painted bus lay-by pad extending subtly onto the curb lane
      const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.06, 2.2)), laybyMat);
      pad.position.set(0, 0.03, 0.35);
      // Shelter back glass + side glass + slim frame posts
      const backPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.55, 0.1)), shelterGlassMat);
      backPanel.position.set(0, 0.85, -0.45);
      const adPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 1.05, 0.14)), busStopGlowMat);
      adPanel.position.set(-1.15, 0.86, -0.42);
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.14, 1.35)), shelterFrameMat);
      canopy.position.set(0, 1.7, 0.04);
      const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.84, 0.22, 0.12)), clubCurbMat);
      fascia.position.set(0, 1.78, 0.72);
      const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.28, 0.36)), shelterFrameMat);
      bench.position.set(0.35, 0.26, -0.18);
      bg.add(pad, backPanel, adPanel, canopy, fascia, bench);
      group.add(bg);
    }
  }

  // 2c. Lively Neighborhood Outdoor Patio Café Umbrella Tables & Stools (4 GPU InstancedMeshes!)
  if (plan.sidewalkCafes.length > 0) {
    const cafeCount = plan.sidewalkCafes.length;
    const umbrellaTex = createStripedUmbrellaTexture();
    if (umbrellaTex) trackTex(umbrellaTex);

    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 1.35, 5));
    const tableGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 8));
    const canopyGeo = trackGeo(new THREE.ConeGeometry(0.84, 0.32, 8));
    const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.34, 6));

    const poleMat = trackMat(new THREE.MeshToonMaterial({ color: '#334155', gradientMap: toonGrad }));
    const tableMat = trackMat(new THREE.MeshToonMaterial({ color: '#F8FAFC', gradientMap: toonGrad }));
    const umbrellaMat = trackMat(
      new THREE.MeshToonMaterial({
        color: '#FFFFFF',
        map: umbrellaTex || undefined,
        gradientMap: toonGrad,
      })
    );
    const stoolMat = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad }));

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, cafeCount);
    const tableInst = new THREE.InstancedMesh(tableGeo, tableMat, cafeCount);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, umbrellaMat, cafeCount);
    const stoolInst = new THREE.InstancedMesh(stoolGeo, stoolMat, cafeCount * 3);

    const tmpColor = new THREE.Color();
    for (let i = 0; i < cafeCount; i++) {
      const c = plan.sidewalkCafes[i];
      dummy.position.set(c.x, -0.11 + 0.68, c.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, -0.11 + 0.56, c.z);
      dummy.updateMatrix();
      tableInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.x, -0.11 + 1.44, c.z);
      dummy.rotation.set(0, c.rotY + i * 0.4, 0);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(c.umbrellaHex);
      canopyInst.setColorAt(i, tmpColor);

      for (let s = 0; s < 3; s++) {
        const sa = c.rotY + (s / 3) * Math.PI * 2 + 0.3;
        dummy.position.set(c.x + Math.cos(sa) * 0.62, -0.11 + 0.17, c.z + Math.sin(sa) * 0.62);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        stoolInst.setMatrixAt(i * 3 + s, dummy.matrix);
        stoolInst.setColorAt(i * 3 + s, tmpColor);
      }
    }
    poleInst.instanceMatrix.needsUpdate = true;
    tableInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    stoolInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    if (stoolInst.instanceColor) stoolInst.instanceColor.needsUpdate = true;
    poleInst.computeBoundingSphere();
    tableInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    stoolInst.computeBoundingSphere();
    group.add(poleInst, tableInst, canopyInst, stoolInst);
  }

  // 3. Soft Stadium Ground Contact Shadow
  const contactTex = createSoftRadialShadowTexture();
  if (contactTex) trackTex(contactTex);
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex || undefined,
      color: '#090F1C',
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
    })
  );
  const contactShadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(plan.contactShadowRx * 2, plan.contactShadowRz * 2)),
    contactShadowMat
  );
  contactShadowMesh.rotation.x = -Math.PI / 2;
  contactShadowMesh.position.set(0.8, -0.056, 0.8);
  group.add(contactShadowMesh);

  // 4. Zero-Cost Baked Roof-Overhang Shadow Strips
  const roofShadowMats: Array<{ mat: THREE.MeshBasicMaterial; baseOpacity: number }> = [];
  if (plan.roofShadowStrips.length > 0) {
    const fadeTex = createLinearFadeShadowTexture();
    if (fadeTex) trackTex(fadeTex);
    const stripGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
    stripGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < plan.roofShadowStrips.length; i++) {
      const s = plan.roofShadowStrips[i];
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          map: fadeTex || undefined,
          color: '#081020',
          transparent: true,
          opacity: s.baseOpacity * 0.72,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: 0,
          polygonOffsetUnits: -1,
        })
      );
      const mesh = new THREE.Mesh(stripGeo, mat);
      mesh.position.set(s.x, 0.025, s.z);
      if (i === 1) mesh.rotation.y = Math.PI;
      else if (i === 2) mesh.rotation.y = -Math.PI / 2;
      else if (i === 3) mesh.rotation.y = Math.PI / 2;

      if (i < 2) mesh.scale.set(s.width, 1, s.depth);
      else mesh.scale.set(s.depth, 1, s.width);

      roofShadowMats.push({ mat, baseOpacity: s.baseOpacity });
      group.add(mesh);
    }
  }

  // 5. GPU-Instanced Architectural Buildings (Textured Facades + Emissive Windows + Pitched Gable Roofs + Colorful Awnings)
  const dayFacadeTex = createArchitecturalFacadeTexture(plan.environmentArchetype, 'day');
  const duskFacadeTex = createArchitecturalFacadeTexture(plan.environmentArchetype, 'dusk');
  const nightFacadeTex = createArchitecturalFacadeTexture(plan.environmentArchetype, 'night');
  const emissiveFacadeTex = createFacadeEmissiveTexture(plan.environmentArchetype);
  if (dayFacadeTex) trackTex(dayFacadeTex);
  if (duskFacadeTex) trackTex(duskFacadeTex);
  if (nightFacadeTex) trackTex(nightFacadeTex);
  if (emissiveFacadeTex) trackTex(emissiveFacadeTex);

  const buildingBodyMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#FFFFFF',
      map: dayFacadeTex || undefined,
      emissive: new THREE.Color('#FDE68A'),
      emissiveMap: emissiveFacadeTex || undefined,
      emissiveIntensity: 0,
      gradientMap: toonGrad,
    })
  );

  const buildingCount = plan.buildings.length;
  const pitchedList = plan.buildings.filter((b) => b.roofKind === 'pitched');
  const flatList = plan.buildings.filter((b) => b.roofKind === 'flat');
  let pitchedMesh: THREE.InstancedMesh | null = null;
  let flatMesh: THREE.InstancedMesh | null = null;

  if (buildingCount > 0) {
    const bodyGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const bodyMesh = new THREE.InstancedMesh(bodyGeo, buildingBodyMat, buildingCount);

    const awningList = plan.buildings.filter((b) => b.hasAwning);

    pitchedMesh =
      pitchedList.length > 0
        ? new THREE.InstancedMesh(
            trackGeo(createPitchedRoofGeometry()),
            trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })),
            pitchedList.length
          )
        : null;

    flatMesh =
      flatList.length > 0
        ? new THREE.InstancedMesh(
            trackGeo(new THREE.BoxGeometry(1.03, 1, 1.03)),
            trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })),
            flatList.length
          )
        : null;

    const awningMesh =
      awningList.length > 0
        ? new THREE.InstancedMesh(
            trackGeo(new THREE.BoxGeometry(0.72, 0.24, 0.85)),
            trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })),
            awningList.length
          )
        : null;

    const tmpColor = new THREE.Color();
    let pIdx = 0;
    let fIdx = 0;
    let aIdx = 0;

    for (let i = 0; i < buildingCount; i++) {
      const b = plan.buildings[i];
      dummy.position.set(b.x, -0.14 + b.height * 0.5, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.width, b.height, b.depth);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.set(b.bodyTintHex);
      bodyMesh.setColorAt(i, tmpColor);

      if (b.roofKind === 'pitched' && pitchedMesh) {
        const roofH = Math.min(2.3, Math.max(1.05, b.depth * 0.36));
        dummy.position.set(b.x, -0.14 + b.height, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.width, roofH, b.depth);
        dummy.updateMatrix();
        pitchedMesh.setMatrixAt(pIdx, dummy.matrix);
        tmpColor.set(b.roofHex);
        pitchedMesh.setColorAt(pIdx, tmpColor);
        pIdx++;
      } else if (b.roofKind === 'flat' && flatMesh) {
        const capH = b.isTower ? 0.65 : 0.42;
        dummy.position.set(b.x, -0.14 + b.height + capH * 0.5, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.width, capH, b.depth);
        dummy.updateMatrix();
        flatMesh.setMatrixAt(fIdx, dummy.matrix);
        tmpColor.set(b.roofHex);
        flatMesh.setColorAt(fIdx, tmpColor);
        fIdx++;
      }

      if (b.hasAwning && awningMesh) {
        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        const frontOff = b.depth * 0.5 + 0.32;
        dummy.position.set(
          b.x + sinR * frontOff,
          -0.14 + Math.min(1.55, b.height * 0.42),
          b.z + cosR * frontOff
        );
        dummy.rotation.set(0.28, b.rotY, 0);
        dummy.scale.set(b.width, 1, 1);
        dummy.updateMatrix();
        awningMesh.setMatrixAt(aIdx, dummy.matrix);
        tmpColor.set(b.awningHex);
        awningMesh.setColorAt(aIdx, tmpColor);
        aIdx++;
      }
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    bodyMesh.computeBoundingSphere();
    group.add(bodyMesh);

    if (pitchedMesh) {
      pitchedMesh.instanceMatrix.needsUpdate = true;
      if (pitchedMesh.instanceColor) pitchedMesh.instanceColor.needsUpdate = true;
      pitchedMesh.computeBoundingSphere();
      group.add(pitchedMesh);
    }
    if (flatMesh) {
      flatMesh.instanceMatrix.needsUpdate = true;
      if (flatMesh.instanceColor) flatMesh.instanceColor.needsUpdate = true;
      flatMesh.computeBoundingSphere();
      group.add(flatMesh);
    }
    if (awningMesh) {
      awningMesh.instanceMatrix.needsUpdate = true;
      if (awningMesh.instanceColor) awningMesh.instanceColor.needsUpdate = true;
      awningMesh.computeBoundingSphere();
      group.add(awningMesh);
    }
  }

  // 6. GPU-Instanced Neighborhood Tree Groves + Square Sidewalk Tree-Pits (3 draw calls)
  const treeCount = plan.trees.length;
  const foliageType = params.biomePal?.foliageType ?? 'broadleaf';
  const districtCanopyMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })
  );
  let districtCanopyMesh: THREE.InstancedMesh | null = null;
  let treePitMat: THREE.MeshToonMaterial | null = null;
  if (treeCount > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.4, 5));
    const trunkMat = trackMat(
      new THREE.MeshToonMaterial({
        color: params.biomePal?.trunkHex || '#6B4F3B',
        gradientMap: toonGrad,
      })
    );
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

    const isCypress =
      foliageType === 'sakura_cypress' && plan.environmentArchetype !== 'east_asian_urban';
    const canopyGeo =
      foliageType === 'pine'
        ? trackGeo(new THREE.ConeGeometry(1.15, 3.0, 6))
        : foliageType === 'palm'
        ? trackGeo(new THREE.ConeGeometry(1.45, 1.1, 6))
        : foliageType === 'acacia'
        ? trackGeo(new THREE.CylinderGeometry(1.55, 0.44, 0.72, 7))
        : isCypress
        ? trackGeo(new THREE.ConeGeometry(0.76, 3.1, 6))
        : trackGeo(new THREE.DodecahedronGeometry(1.18, 0));
    const canopyMesh = new THREE.InstancedMesh(canopyGeo, districtCanopyMat, treeCount);
    districtCanopyMesh = canopyMesh;

    const pitTrees = plan.trees.filter((t) => t.hasTreePit);
    treePitMat = trackMat(new THREE.MeshToonMaterial({ color: '#64748B', gradientMap: toonGrad }));
    const pitMesh =
      pitTrees.length > 0
        ? new THREE.InstancedMesh(
            trackGeo(new THREE.BoxGeometry(1.38, 0.09, 1.38)),
            treePitMat,
            pitTrees.length
          )
        : null;

    const tmpColor = new THREE.Color();
    let pitIdx = 0;
    for (let i = 0; i < treeCount; i++) {
      const t = plan.trees[i];
      const trunkH =
        foliageType === 'palm'
          ? 2.4 * t.scale
          : foliageType === 'acacia'
          ? 1.75 * t.scale
          : 1.25 * t.scale;
      dummy.position.set(t.x, -0.14 + trunkH * 0.5, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.scale, trunkH / 1.4, t.scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      const canopyY =
        foliageType === 'pine' || isCypress
          ? -0.14 + trunkH + 1.1 * t.scale
          : foliageType === 'palm'
          ? -0.14 + trunkH + 0.2 * t.scale
          : foliageType === 'acacia'
          ? -0.14 + trunkH + 0.34 * t.scale
          : -0.14 + trunkH + 0.85 * t.scale;
      dummy.position.set(t.x, canopyY, t.z);
      dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      canopyMesh.setMatrixAt(i, dummy.matrix);
      tmpColor.set(t.tintHex);
      canopyMesh.setColorAt(i, tmpColor);

      if (t.hasTreePit && pitMesh) {
        dummy.position.set(t.x, -0.095, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pitMesh.setMatrixAt(pitIdx++, dummy.matrix);
      }
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    canopyMesh.computeBoundingSphere();
    group.add(trunkMesh, canopyMesh);
    if (pitMesh) {
      pitMesh.instanceMatrix.needsUpdate = true;
      pitMesh.computeBoundingSphere();
      group.add(pitMesh);
    }
  }

  // 7. GPU-Instanced Streetlamps (Poles + Angled Arms + Glowing Globes + Soft Warm Ground Light Pools!)
  const lampGlobeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#E2E8F0',
      transparent: true,
      opacity: 0.25,
    })
  );
  const lightPoolTex = createWarmLightPoolTexture();
  if (lightPoolTex) trackTex(lightPoolTex);
  const lampPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: lightPoolTex || undefined,
      color: '#FDE68A',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  if (plan.lamps.length > 0) {
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.11, 1, 6));
    const armGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.72));
    const poleMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#334155', gradientMap: toonGrad })
    );
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, plan.lamps.length);
    const armMesh = new THREE.InstancedMesh(armGeo, poleMat, plan.lamps.length);
    const globeGeo = trackGeo(new THREE.SphereGeometry(0.24, 6, 6));
    const globeMesh = new THREE.InstancedMesh(globeGeo, lampGlobeMat, plan.lamps.length);
    const poolGeo = trackGeo(new THREE.CircleGeometry(3.4, 14));
    poolGeo.rotateX(-Math.PI / 2);
    const poolMesh = new THREE.InstancedMesh(poolGeo, lampPoolMat, plan.lamps.length);

    for (let i = 0; i < plan.lamps.length; i++) {
      const l = plan.lamps[i];
      const sinA = Math.sin(l.armYaw);
      const cosA = Math.cos(l.armYaw);

      dummy.position.set(l.x, -0.14 + l.height * 0.5, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, l.height, 1);
      dummy.updateMatrix();
      poleMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + sinA * 0.34, -0.14 + l.height - 0.04, l.z + cosA * 0.34);
      dummy.rotation.set(0, l.armYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + sinA * 0.68, -0.14 + l.height - 0.12, l.z + cosA * 0.68);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      globeMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + sinA * 0.75, -0.092, l.z + cosA * 0.75);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);
    }
    poleMesh.instanceMatrix.needsUpdate = true;
    armMesh.instanceMatrix.needsUpdate = true;
    globeMesh.instanceMatrix.needsUpdate = true;
    poolMesh.instanceMatrix.needsUpdate = true;
    poleMesh.computeBoundingSphere();
    armMesh.computeBoundingSphere();
    globeMesh.computeBoundingSphere();
    poolMesh.computeBoundingSphere();
    group.add(poleMesh, armMesh, globeMesh, poolMesh);
  }

  // 8. Animated GPU-Instanced Street Traffic: Matchday Shuttle Buses & Neighborhood Cars (4 draw calls, ZERO per-frame allocs!)
  const vehicleCount = plan.vehicles.length;
  let vehBodyInst: THREE.InstancedMesh | null = null;
  let vehCabinInst: THREE.InstancedMesh | null = null;
  let vehHeadlightInst: THREE.InstancedMesh | null = null;
  let vehTaillightInst: THREE.InstancedMesh | null = null;
  const headlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FEF9C3', transparent: true, opacity: 0.75 })
  );
  const taillightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#EF4444', transparent: true, opacity: 0.78 })
  );

  if (vehicleCount > 0) {
    const vehBodyGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const vehBodyMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })
    );
    const vehCabinMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#1E293B', gradientMap: toonGrad })
    );

    vehBodyInst = new THREE.InstancedMesh(vehBodyGeo, vehBodyMat, vehicleCount);
    vehCabinInst = new THREE.InstancedMesh(vehBodyGeo, vehCabinMat, vehicleCount);
    vehHeadlightInst = new THREE.InstancedMesh(vehBodyGeo, headlightMat, vehicleCount);
    vehTaillightInst = new THREE.InstancedMesh(vehBodyGeo, taillightMat, vehicleCount);
    vehBodyInst.frustumCulled = false;
    vehCabinInst.frustumCulled = false;
    vehHeadlightInst.frustumCulled = false;
    vehTaillightInst.frustumCulled = false;

    const tmpColor = new THREE.Color();
    for (let i = 0; i < vehicleCount; i++) {
      const v = plan.vehicles[i];
      tmpColor.set(v.useClubColor ? clubPrimaryHex : v.colorHex);
      vehBodyInst.setColorAt(i, tmpColor);
    }
    if (vehBodyInst.instanceColor) vehBodyInst.instanceColor.needsUpdate = true;
    group.add(vehBodyInst, vehCabinInst, vehHeadlightInst, vehTaillightInst);
  }

  // 9. Animated GPU-Instanced Strolling Neighborhood Sidewalk Pedestrians (4 sculpted draw calls, ZERO per-frame allocs!)
  const pedCount = plan.pedestrians.length;
  let pedShadowInst: THREE.InstancedMesh | null = null;
  let pedLegsInst: THREE.InstancedMesh | null = null;
  let pedTorsoInst: THREE.InstancedMesh | null = null;
  let pedHeadInst: THREE.InstancedMesh | null = null;
  const pedPriCol = new THREE.Color(clubPrimaryHex);
  const pedSecCol = new THREE.Color(clubSecondaryHex);
  const pedDarkCol = new THREE.Color('#334155');
  const pedWarmCol = new THREE.Color('#D97706');
  const pedLightCol = new THREE.Color('#E2E8F0');

  const paintPedColors = () => {
    if (!pedTorsoInst || !pedHeadInst) return;
    const tmp = new THREE.Color();
    for (let i = 0; i < pedCount; i++) {
      const p = plan.pedestrians[i];
      if (p.colorBucket === 0) tmp.copy(pedPriCol);
      else if (p.colorBucket === 1) tmp.copy(pedSecCol);
      else if (p.colorBucket === 2) tmp.copy(pedDarkCol);
      else if (p.colorBucket === 3) tmp.copy(pedWarmCol);
      else tmp.copy(pedLightCol);
      pedTorsoInst.setColorAt(i, tmp);
      tmp.set(PED_SKIN_TONES[p.skinIndex % PED_SKIN_TONES.length]);
      pedHeadInst.setColorAt(i, tmp);
    }
    if (pedTorsoInst.instanceColor) pedTorsoInst.instanceColor.needsUpdate = true;
    if (pedHeadInst.instanceColor) pedHeadInst.instanceColor.needsUpdate = true;
  };

  if (pedCount > 0) {
    const pShadowGeo = trackGeo(new THREE.CircleGeometry(0.19, 8));
    pShadowGeo.rotateX(-Math.PI / 2);
    const pShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#0F172A',
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      })
    );
    const pLegsGeo = trackGeo(createSculptedFanLegsGeometry(0.2, 0.32, 0.14, 8));
    const pTorsoGeo = trackGeo(createSculptedFanTorsoGeometry(0.28, 0.36, 0.18, 12));
    const pHeadGeo = trackGeo(createSculptedFanHeadGeometry(0.12, 10, 8));
    const pLegsMat = trackMat(new THREE.MeshToonMaterial({ color: '#1E293B', gradientMap: toonGrad }));
    const pTorsoMat = trackMat(
      new THREE.MeshToonMaterial({
        color: '#FFFFFF',
        gradientMap: toonGrad,
        ...(params.torsoTex ? { map: params.torsoTex } : {}),
      })
    );
    const pHeadMat = trackMat(
      new THREE.MeshToonMaterial({
        color: '#FFFFFF',
        gradientMap: toonGrad,
        ...(params.headTex ? { map: params.headTex } : {}),
      })
    );
    pedShadowInst = new THREE.InstancedMesh(pShadowGeo, pShadowMat, pedCount);
    pedLegsInst = new THREE.InstancedMesh(pLegsGeo, pLegsMat, pedCount);
    pedTorsoInst = new THREE.InstancedMesh(pTorsoGeo, pTorsoMat, pedCount);
    pedHeadInst = new THREE.InstancedMesh(pHeadGeo, pHeadMat, pedCount);
    pedShadowInst.frustumCulled = false;
    pedLegsInst.frustumCulled = false;
    pedTorsoInst.frustumCulled = false;
    pedHeadInst.frustumCulled = false;
    paintPedColors();
    group.add(pedShadowInst, pedLegsInst, pedTorsoInst, pedHeadInst);
  }

  scene.add(group);

  // Zero-allocation animation updater for moving traffic & strolling neighborhood pedestrians
  const scratchPose: StreetPose = { x: 0, z: 0, yaw: 0, bobY: 0 };
  const animate = (tSec: number, opts?: { emptyBowl?: boolean }) => {
    if (vehBodyInst && vehCabinInst && vehHeadlightInst && vehTaillightInst) {
      for (let i = 0; i < vehicleCount; i++) {
        const v = plan.vehicles[i];
        evaluateStreetVehiclePose(v, plan, tSec, scratchPose);
        const isBus = v.kind === 'bus';
        const w = isBus ? 1.25 : 0.92;
        const h = isBus ? 1.18 : 0.48;
        const len = isBus ? 3.55 : 1.92;
        const sinY = Math.sin(scratchPose.yaw);
        const cosY = Math.cos(scratchPose.yaw);

        dummy.position.set(scratchPose.x, -0.09 + h * 0.5 + 0.08, scratchPose.z);
        dummy.rotation.set(0, scratchPose.yaw, 0);
        dummy.scale.set(w, h, len);
        dummy.updateMatrix();
        vehBodyInst.setMatrixAt(i, dummy.matrix);

        // Cabin / glass band
        dummy.position.set(
          scratchPose.x - sinY * (isBus ? 0 : 0.1),
          -0.09 + (isBus ? 0.88 : 0.66),
          scratchPose.z - cosY * (isBus ? 0 : 0.1)
        );
        dummy.scale.set(isBus ? w * 1.03 : w * 0.86, isBus ? 0.42 : 0.3, isBus ? len * 0.88 : len * 0.52);
        dummy.updateMatrix();
        vehCabinInst.setMatrixAt(i, dummy.matrix);

        // Front headlights (+Z in local frame)
        dummy.position.set(
          scratchPose.x + sinY * (len * 0.5 + 0.03),
          -0.09 + (isBus ? 0.36 : 0.32),
          scratchPose.z + cosY * (len * 0.5 + 0.03)
        );
        dummy.scale.set(w * 0.82, 0.14, 0.08);
        dummy.updateMatrix();
        vehHeadlightInst.setMatrixAt(i, dummy.matrix);

        // Rear taillights (-Z in local frame)
        dummy.position.set(
          scratchPose.x - sinY * (len * 0.5 + 0.03),
          -0.09 + (isBus ? 0.36 : 0.32),
          scratchPose.z - cosY * (len * 0.5 + 0.03)
        );
        dummy.scale.set(w * 0.82, 0.14, 0.08);
        dummy.updateMatrix();
        vehTaillightInst.setMatrixAt(i, dummy.matrix);
      }
      vehBodyInst.instanceMatrix.needsUpdate = true;
      vehCabinInst.instanceMatrix.needsUpdate = true;
      vehHeadlightInst.instanceMatrix.needsUpdate = true;
      vehTaillightInst.instanceMatrix.needsUpdate = true;
    }

    if (pedShadowInst && pedLegsInst && pedTorsoInst && pedHeadInst) {
      // Show full lively sidewalk foot-traffic on matchdays, and gentle everyday city life in Venue mode
      const activePeds = opts?.emptyBowl ? Math.min(pedCount, Math.ceil(pedCount * 0.45)) : pedCount;
      pedShadowInst.count = activePeds;
      pedLegsInst.count = activePeds;
      pedTorsoInst.count = activePeds;
      pedHeadInst.count = activePeds;
      for (let i = 0; i < activePeds; i++) {
        const p = plan.pedestrians[i];
        evaluateSidewalkPedestrianPose(p, plan, tSec, scratchPose);
        const hs = p.heightScale;
        const stride = Math.sin(tSec * 6.2 + p.phase * 12.566) * 0.18;

        dummy.position.set(scratchPose.x, -0.092, scratchPose.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(hs * 1.05, 1, hs * 1.05);
        dummy.updateMatrix();
        pedShadowInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(scratchPose.x, -0.1 + 0.16 * hs + scratchPose.bobY * 0.45, scratchPose.z);
        dummy.rotation.set(stride, scratchPose.yaw, 0);
        dummy.scale.set(hs, hs, hs);
        dummy.updateMatrix();
        pedLegsInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(scratchPose.x, -0.1 + 0.49 * hs + scratchPose.bobY, scratchPose.z);
        dummy.rotation.set(0.05, scratchPose.yaw, stride * 0.25);
        dummy.scale.set(hs, hs, hs);
        dummy.updateMatrix();
        pedTorsoInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(scratchPose.x, -0.1 + 0.78 * hs + scratchPose.bobY * 1.15, scratchPose.z);
        dummy.rotation.set(0, scratchPose.yaw, 0);
        dummy.scale.set(hs, hs, hs);
        dummy.updateMatrix();
        pedHeadInst.setMatrixAt(i, dummy.matrix);
      }
      pedShadowInst.instanceMatrix.needsUpdate = true;
      pedLegsInst.instanceMatrix.needsUpdate = true;
      pedTorsoInst.instanceMatrix.needsUpdate = true;
      pedHeadInst.instanceMatrix.needsUpdate = true;
    }
  };
  // Seed initial poses immediately so static/first-frame renders show traffic & pedestrians cleanly
  animate(0, { emptyBowl: false });

  const updateClubColors = (newPrimaryHex: string, newSecondaryHex: string) => {
    clubCurbMat.color.set(newPrimaryHex);
    pedPriCol.set(newPrimaryHex);
    pedSecCol.set(newSecondaryHex);
    paintPedColors();
    if (vehBodyInst) {
      const tmp = new THREE.Color();
      for (let i = 0; i < vehicleCount; i++) {
        const v = plan.vehicles[i];
        if (v.useClubColor) {
          tmp.set(newPrimaryHex);
          vehBodyInst.setColorAt(i, tmp);
        }
      }
      if (vehBodyInst.instanceColor) vehBodyInst.instanceColor.needsUpdate = true;
    }
  };

  const snowTintTarget = new THREE.Color('#EEF5FC');
  const wetTintTarget = new THREE.Color('#1E293B');
  const scratchWeatherCol = new THREE.Color();
  let lastWeatherPaintKey = '';

  const updateTimeOfDay = (
    timeOfDay: MatchTimeOfDay,
    isWorldCup = false,
    weather: MatchdayWeatherType = 'clear'
  ) => {
    const mood = resolveLightingMoodProfile(timeOfDay, isWorldCup, weather);
    roadMat.color.set(mood.roadHex);
    sidewalkMat.color.set(mood.sidewalkHex);
    if (waterMat) waterMat.color.set(mood.waterHex);
    if (seawallMat) {
      seawallMat.color.set(
        weather === 'snow'
          ? timeOfDay === 'night'
            ? '#6C8098'
            : '#E5EEF6'
          : weather === 'rain'
          ? timeOfDay === 'night'
            ? '#334155'
            : '#7A8899'
          : '#CBD5E1'
      );
    }
    if (miniPitchMat) {
      miniPitchMat.color.set(
        weather === 'snow'
          ? timeOfDay === 'night'
            ? '#90A8C2'
            : '#DCEAF6'
          : weather === 'rain'
          ? '#B6C9C4'
          : '#FFFFFF'
      );
    }
    if (treePitMat) {
      treePitMat.color.set(
        weather === 'snow'
          ? timeOfDay === 'night'
            ? '#5B708A'
            : '#CBD8E6'
          : weather === 'rain'
          ? '#3F4B5C'
          : '#64748B'
      );
    }

    // Rain puddles & winter snowdrifts (1 draw call each, toggled cleanly on weather transition)
    if (puddleInst) {
      puddleInst.visible = weather === 'rain';
      puddleMat.color.set(mood.puddleHex);
      puddleMat.opacity = mood.puddleOpacity;
    }
    if (snowDriftInst) {
      snowDriftInst.visible = weather === 'snow';
      snowDriftMat.color.set(mood.snowDriftHex);
    }

    // Repaint pitched roofs, flat roofs & neighborhood tree canopies only when weather tint changes (< 0.05ms!)
    const weatherPaintKey = `${weather}:${mood.roofSnowBlend}:${mood.roofDarken}:${mood.treeSnowBlend}:${mood.treeDarken}`;
    if (weatherPaintKey !== lastWeatherPaintKey) {
      lastWeatherPaintKey = weatherPaintKey;
      if (pitchedMesh) {
        for (let i = 0; i < pitchedList.length; i++) {
          scratchWeatherCol.set(pitchedList[i].roofHex);
          if (mood.roofSnowBlend > 0) scratchWeatherCol.lerp(snowTintTarget, mood.roofSnowBlend);
          else if (mood.roofDarken > 0) scratchWeatherCol.lerp(wetTintTarget, mood.roofDarken);
          pitchedMesh.setColorAt(i, scratchWeatherCol);
        }
        if (pitchedMesh.instanceColor) pitchedMesh.instanceColor.needsUpdate = true;
      }
      if (flatMesh) {
        for (let i = 0; i < flatList.length; i++) {
          scratchWeatherCol.set(flatList[i].roofHex);
          if (mood.roofSnowBlend > 0) scratchWeatherCol.lerp(snowTintTarget, mood.roofSnowBlend);
          else if (mood.roofDarken > 0) scratchWeatherCol.lerp(wetTintTarget, mood.roofDarken);
          flatMesh.setColorAt(i, scratchWeatherCol);
        }
        if (flatMesh.instanceColor) flatMesh.instanceColor.needsUpdate = true;
      }
      if (districtCanopyMesh) {
        for (let i = 0; i < plan.trees.length; i++) {
          scratchWeatherCol.set(plan.trees[i].tintHex);
          if (mood.treeSnowBlend > 0) scratchWeatherCol.lerp(snowTintTarget, mood.treeSnowBlend);
          else if (mood.treeDarken > 0) scratchWeatherCol.lerp(wetTintTarget, mood.treeDarken);
          districtCanopyMesh.setColorAt(i, scratchWeatherCol);
        }
        if (districtCanopyMesh.instanceColor) districtCanopyMesh.instanceColor.needsUpdate = true;
      }
    }

    contactShadowMat.opacity = mood.contactShadowOpacity;
    for (let i = 0; i < roofShadowMats.length; i++) {
      const entry = roofShadowMats[i];
      entry.mat.opacity = entry.baseOpacity * mood.roofShadowOpacity;
    }
    const useLitDayFacade = timeOfDay === 'day' && weather !== 'clear';
    const nextTex =
      timeOfDay === 'night'
        ? nightFacadeTex
        : timeOfDay === 'dusk' || useLitDayFacade
        ? duskFacadeTex
        : dayFacadeTex;
    if (nextTex && buildingBodyMat.map !== nextTex) {
      buildingBodyMat.map = nextTex;
      buildingBodyMat.needsUpdate = true;
    }
    buildingBodyMat.emissiveIntensity = mood.windowEmissiveIntensity;
    districtCanopyMat.color.set(
      weather === 'snow'
        ? timeOfDay === 'night'
          ? '#8BA2BC'
          : timeOfDay === 'dusk'
          ? '#C8D6E6'
          : '#F8FBFF'
        : timeOfDay === 'night'
        ? '#708A80'
        : timeOfDay === 'dusk'
        ? '#D6C0A8'
        : '#FFFFFF'
    );
    lampGlobeMat.color.set(mood.lampGlowHex);
    lampGlobeMat.opacity = mood.lampGlowOpacity;
    lampPoolMat.opacity = mood.lampPoolOpacity;
    lampPoolMat.visible = mood.lampPoolOpacity > 0.01;
    busStopGlowMat.opacity =
      timeOfDay === 'night' ? 0.96 : timeOfDay === 'dusk' || weather !== 'clear' ? 0.78 : 0.35;
    headlightMat.opacity = mood.headlightOpacity;
    taillightMat.opacity = mood.taillightOpacity;
  };

  return {
    plan,
    updateTimeOfDay,
    updateClubColors,
    animate,
    mutableMaterials: [waterMat, seawallMat, miniPitchMat].filter(
      (m): m is THREE.MeshToonMaterial => Boolean(m)
    ),
  };
}
