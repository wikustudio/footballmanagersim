/**
 * Geographic regional proximity model for realistic visiting supporter turnout.
 *
 * Particularly important in continental-distance leagues (MLS/USA, Canada, Australia)
 * where cross-country flights yield small hardy road pockets, while regional corridors
 * and neighboring rivalries (e.g. Toronto–Montréal, Toronto–New York, Montréal–New York,
 * Seattle–Portland–Vancouver, LA–LA, Columbus–Cincinnati, NY–Philadelphia, Sydney–Western Sydney)
 * bring lively traveling contingents that pack the compact guest pocket.
 *
 * All city matchers are strictly country-scoped so homonymous cities never collide
 * across nations (e.g. London Ontario vs London UK, Perth AUS vs Perth SCO).
 */

export interface TravelClubRef {
  id?: number | string;
  name?: string | null;
  country?: string | null;
  tier?: number | null;
}

export type AwayTravelProximityBand =
  | 'same_metro'
  | 'short_drive'
  | 'regional_corridor'
  | 'mid_distance'
  | 'long_haul'
  | 'unknown';

export interface RegionalAwayProximityResult {
  known: boolean;
  distanceKm: number | null;
  band: AwayTravelProximityBand;
  /** Target fill multiplier inside a compact continental-league guest pocket (0.34..1.00) */
  continentalTurnoutTarget: number;
  /** Secondary turnout multiplier for away curva prop/fill density (0.58..1.00) */
  curvaDensityScale: number;
  /** Extra turnout boost for regional trips in non-continental leagues (1.0..1.18) */
  regionalBoostMult: number;
  /** True for same-metro, short-drive, or regional-corridor trips (<= 650 km) */
  isRegionalClose: boolean;
  /** True for high-passion cross-border / regional away corridors (e.g. Toronto <-> Montreal) */
  isPassionateCorridor: boolean;
}

interface GeoCityPoint {
  lat: number;
  lon: number;
  regionKey: string;
}

const NORTH_AMERICA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  // Canadian MLS + CPL major hubs
  { keywords: ['toronto', 'york ontario', 'york united', 'vaughan', 'barrie', 'guelph'], point: { lat: 43.6532, lon: -79.3832, regionKey: 'toronto' } },
  { keywords: ['hamilton', 'forge'], point: { lat: 43.2557, lon: -79.8711, regionKey: 'hamilton' } },
  { keywords: ['london ontario', 'london'], point: { lat: 42.9849, lon: -81.2453, regionKey: 'london_on' } },
  { keywords: ['montreal', 'montréal', 'cf montreal', 'cf montréal', 'laval', 'saint-laurent'], point: { lat: 45.5017, lon: -73.5673, regionKey: 'montreal' } },
  { keywords: ['ottawa', 'atletico ottawa', 'atlético ottawa'], point: { lat: 45.4215, lon: -75.6972, regionKey: 'ottawa' } },
  { keywords: ['halifax', 'hfx'], point: { lat: 44.6488, lon: -63.5752, regionKey: 'halifax' } },
  { keywords: ['winnipeg', 'valour'], point: { lat: 49.8951, lon: -97.1384, regionKey: 'winnipeg' } },
  { keywords: ['calgary', 'cavalry'], point: { lat: 51.0447, lon: -114.0719, regionKey: 'calgary' } },
  { keywords: ['edmonton'], point: { lat: 53.5461, lon: -113.4938, regionKey: 'edmonton' } },
  { keywords: ['vancouver', 'burnaby', 'langley'], point: { lat: 49.2827, lon: -123.1207, regionKey: 'vancouver' } },
  { keywords: ['victoria', 'langford', 'pacific fc'], point: { lat: 48.4284, lon: -123.3656, regionKey: 'victoria' } },
  { keywords: ['kamloops'], point: { lat: 50.6745, lon: -120.3273, regionKey: 'kamloops' } },

  // US Northeast & Mid-Atlantic
  { keywords: ['new york', 'nycfc', 'nyrb', 'red bulls', 'brooklyn', 'westchester'], point: { lat: 40.7128, lon: -74.0060, regionKey: 'new_york' } },
  { keywords: ['new england', 'boston', 'foxborough', 'pawtucket'], point: { lat: 42.3601, lon: -71.0589, regionKey: 'boston' } },
  { keywords: ['hartford'], point: { lat: 41.7658, lon: -72.6734, regionKey: 'hartford' } },
  { keywords: ['burlington'], point: { lat: 44.4759, lon: -73.2121, regionKey: 'burlington' } },
  { keywords: ['philadelphia'], point: { lat: 39.9526, lon: -75.1652, regionKey: 'philadelphia' } },
  { keywords: ['lancaster'], point: { lat: 40.0379, lon: -76.3055, regionKey: 'lancaster' } },
  { keywords: ['washington', 'd.c. united', 'dc united', 'loudoun', 'annapolis'], point: { lat: 38.9072, lon: -77.0369, regionKey: 'washington' } },
  { keywords: ['richmond', 'newport news'], point: { lat: 37.5407, lon: -77.4360, regionKey: 'richmond' } },
  { keywords: ['pittsburgh'], point: { lat: 40.4406, lon: -79.9959, regionKey: 'pittsburgh' } },

  // US Midwest & Great Lakes
  { keywords: ['columbus'], point: { lat: 39.9612, lon: -82.9988, regionKey: 'columbus' } },
  { keywords: ['cincinnati'], point: { lat: 39.1031, lon: -84.5120, regionKey: 'cincinnati' } },
  { keywords: ['detroit', 'flint'], point: { lat: 42.3314, lon: -83.0458, regionKey: 'detroit' } },
  { keywords: ['chicago'], point: { lat: 41.8781, lon: -87.6298, regionKey: 'chicago' } },
  { keywords: ['indianapolis', 'fort wayne'], point: { lat: 39.7684, lon: -86.1581, regionKey: 'indianapolis' } },
  { keywords: ['louisville', 'lexington'], point: { lat: 38.2527, lon: -85.7585, regionKey: 'louisville' } },
  { keywords: ['madison'], point: { lat: 43.0731, lon: -89.4012, regionKey: 'madison' } },
  { keywords: ['peoria'], point: { lat: 40.6936, lon: -89.5890, regionKey: 'peoria' } },
  { keywords: ['minnesota', 'minneapolis', 'st. paul'], point: { lat: 44.9778, lon: -93.2650, regionKey: 'minnesota' } },
  { keywords: ['des moines'], point: { lat: 41.5868, lon: -93.6250, regionKey: 'des_moines' } },
  { keywords: ['omaha'], point: { lat: 41.2565, lon: -95.9345, regionKey: 'omaha' } },
  { keywords: ['st. louis', 'saint louis'], point: { lat: 38.6270, lon: -90.1994, regionKey: 'st_louis' } },
  { keywords: ['kansas'], point: { lat: 39.0997, lon: -94.5786, regionKey: 'kansas_city' } },

  // US Southeast & Florida
  { keywords: ['atlanta'], point: { lat: 33.7490, lon: -84.3880, regionKey: 'atlanta' } },
  { keywords: ['charlotte'], point: { lat: 35.2271, lon: -80.8431, regionKey: 'charlotte' } },
  { keywords: ['greenville', 'charleston'], point: { lat: 34.8526, lon: -82.3940, regionKey: 'carolinas' } },
  { keywords: ['nashville'], point: { lat: 36.1627, lon: -86.7816, regionKey: 'nashville' } },
  { keywords: ['knoxville', 'chattanooga'], point: { lat: 35.9606, lon: -83.9207, regionKey: 'east_tennessee' } },
  { keywords: ['birmingham'], point: { lat: 33.5186, lon: -86.8104, regionKey: 'birmingham_al' } },
  { keywords: ['orlando'], point: { lat: 28.5383, lon: -81.3792, regionKey: 'orlando' } },
  { keywords: ['tampa', 'sarasota'], point: { lat: 27.9506, lon: -82.4572, regionKey: 'tampa' } },
  { keywords: ['jacksonville'], point: { lat: 30.3322, lon: -81.6557, regionKey: 'jacksonville' } },
  { keywords: ['miami', 'fort lauderdale', 'naples'], point: { lat: 25.7617, lon: -80.1918, regionKey: 'miami' } },

  // US Texas & Mountain West
  { keywords: ['austin'], point: { lat: 30.2672, lon: -97.7431, regionKey: 'austin' } },
  { keywords: ['houston'], point: { lat: 29.7604, lon: -95.3698, regionKey: 'houston' } },
  { keywords: ['dallas'], point: { lat: 32.7767, lon: -96.7970, regionKey: 'dallas' } },
  { keywords: ['corpus christi'], point: { lat: 27.8006, lon: -97.3964, regionKey: 'corpus_christi' } },
  { keywords: ['el paso'], point: { lat: 31.7619, lon: -106.4850, regionKey: 'el_paso' } },
  { keywords: ['colorado springs'], point: { lat: 38.8339, lon: -104.8214, regionKey: 'colorado_springs' } },
  { keywords: ['colorado', 'denver'], point: { lat: 39.7392, lon: -104.9903, regionKey: 'denver' } },
  { keywords: ['salt lake'], point: { lat: 40.7608, lon: -111.8910, regionKey: 'salt_lake' } },
  { keywords: ['boise'], point: { lat: 43.6150, lon: -116.2023, regionKey: 'boise' } },
  { keywords: ['las vegas'], point: { lat: 36.1699, lon: -115.1398, regionKey: 'las_vegas' } },
  { keywords: ['tucson', 'phoenix'], point: { lat: 32.2226, lon: -110.9747, regionKey: 'arizona' } },

  // US West Coast & Cascadia
  { keywords: ['seattle', 'sounders'], point: { lat: 47.6062, lon: -122.3321, regionKey: 'seattle' } },
  { keywords: ['spokane'], point: { lat: 47.6588, lon: -117.4260, regionKey: 'spokane' } },
  { keywords: ['portland', 'timbers'], point: { lat: 45.5152, lon: -122.6784, regionKey: 'portland' } },
  { keywords: ['los angeles', 'lafc', 'la galaxy', 'galaxy', 'socal'], point: { lat: 34.0522, lon: -118.2437, regionKey: 'los_angeles' } },
  { keywords: ['san diego'], point: { lat: 32.7157, lon: -117.1611, regionKey: 'san_diego' } },
  { keywords: ['san jose', 'monterey'], point: { lat: 37.3382, lon: -121.8863, regionKey: 'san_jose' } },
  { keywords: ['sacramento'], point: { lat: 38.5816, lon: -121.4944, regionKey: 'sacramento' } },
];

const AUSTRALIA_NZ_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['sydney', 'moore park', 'parramatta', 'campbelltown', 'belmore', 'leichhardt', 'bossley'], point: { lat: -33.8688, lon: 151.2093, regionKey: 'sydney' } },
  { keywords: ['gosford', 'central coast'], point: { lat: -33.4269, lon: 151.3417, regionKey: 'gosford' } },
  { keywords: ['newcastle'], point: { lat: -32.9283, lon: 151.7817, regionKey: 'newcastle_au' } },
  { keywords: ['melbourne', 'bundoora', 'olympic park', 'tarneit', 'albert park', 'preston'], point: { lat: -37.8136, lon: 144.9631, regionKey: 'melbourne' } },
  { keywords: ['brisbane', 'milton'], point: { lat: -27.4705, lon: 153.0260, regionKey: 'brisbane' } },
  { keywords: ['adelaide', 'hindmarsh'], point: { lat: -34.9285, lon: 138.6007, regionKey: 'adelaide' } },
  { keywords: ['perth', 'swan river'], point: { lat: -31.9505, lon: 115.8605, regionKey: 'perth_au' } },
  { keywords: ['wellington', 'nix'], point: { lat: -41.2865, lon: 174.7762, regionKey: 'wellington' } },
  { keywords: ['auckland', 'mount smart'], point: { lat: -36.8485, lon: 174.7633, regionKey: 'auckland' } },
];

/**
 * High-passion regional away travel corridors where supporters travel in much stronger
 * numbers than raw mileage alone suggests (e.g. Toronto <-> Montreal 401 Derby / Canadian Classique,
 * Cascadia Cup triangle, Northeast I-95 corridor, Hell is Real Ohio derby, Texas & Florida derbies).
 */
const PASSIONATE_CORRIDOR_PAIRS: ReadonlySet<string> = new Set([
  'montreal|toronto',
  'montreal|new_york',
  'montreal|boston',
  'montreal|ottawa',
  'new_york|toronto',
  'new_york|philadelphia',
  'new_york|boston',
  'new_york|washington',
  'philadelphia|washington',
  'portland|seattle',
  'seattle|vancouver',
  'portland|vancouver',
  'cincinnati|columbus',
  'miami|orlando',
  'austin|houston',
  'austin|dallas',
  'dallas|houston',
  'atlanta|charlotte',
  'atlanta|nashville',
  'los_angeles|san_diego',
  'los_angeles|san_jose',
  'chicago|st_louis',
  'kansas_city|st_louis',
  'calgary|edmonton',
  'hamilton|toronto',
  'gosford|sydney',
  'newcastle_au|sydney',
  'auckland|wellington',
]);

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function normalizeName(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function resolveClubTravelCoordinates(club?: TravelClubRef | null): GeoCityPoint | null {
  if (!club) return null;
  const country = String(club.country || '').trim().toUpperCase();
  const name = normalizeName(club.name);
  if (!name) return null;

  if (country === 'USA' || country === 'CAN') {
    for (const entry of NORTH_AMERICA_CITIES) {
      for (const kw of entry.keywords) {
        const normKw = normalizeName(kw);
        if (name.includes(normKw)) {
          return entry.point;
        }
      }
    }
    return null;
  }

  if (country === 'AUS' || country === 'NZL') {
    for (const entry of AUSTRALIA_NZ_CITIES) {
      for (const kw of entry.keywords) {
        const normKw = normalizeName(kw);
        if (name.includes(normKw)) {
          return entry.point;
        }
      }
    }
    return null;
  }

  return null;
}

export function haversineDistanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/**
 * Computes deterministic geographic travel proximity and away-turnout targets
 * for a host vs visiting club matchup.
 */
export function computeRegionalAwayProximity(
  homeClub?: TravelClubRef | null,
  awayClub?: TravelClubRef | null
): RegionalAwayProximityResult {
  const homePt = resolveClubTravelCoordinates(homeClub);
  const awayPt = resolveClubTravelCoordinates(awayClub);

  if (!homePt || !awayPt) {
    return {
      known: false,
      distanceKm: null,
      band: 'unknown',
      continentalTurnoutTarget: 0.44,
      curvaDensityScale: 0.64,
      regionalBoostMult: 1.0,
      isRegionalClose: false,
      isPassionateCorridor: false,
    };
  }

  const distKm = haversineDistanceKm(homePt, awayPt);
  const sameMetro = homePt.regionKey === awayPt.regionKey || distKm <= 80;
  const pairKey = makePairKey(homePt.regionKey, awayPt.regionKey);
  const isPassionateCorridor = sameMetro || PASSIONATE_CORRIDOR_PAIRS.has(pairKey);

  // Special marquee Canadian 401 Derby boost (Montréal <-> Toronto): famously heavy away travel
  const isCanadianClassique = pairKey === 'montreal|toronto';

  if (sameMetro) {
    return {
      known: true,
      distanceKm: distKm,
      band: 'same_metro',
      continentalTurnoutTarget: 0.98,
      curvaDensityScale: 0.96,
      regionalBoostMult: 1.18,
      isRegionalClose: true,
      isPassionateCorridor: true,
    };
  }

  if (distKm <= 380) {
    const t = Math.max(0, Math.min(1, (distKm - 80) / 300));
    const baseTarget = 0.92 - t * 0.14 + (isPassionateCorridor ? 0.06 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'short_drive',
      continentalTurnoutTarget: Number(Math.min(0.98, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.min(0.95, 0.88 - t * 0.08 + (isPassionateCorridor ? 0.05 : 0)).toFixed(3)),
      regionalBoostMult: 1.14,
      isRegionalClose: true,
      isPassionateCorridor,
    };
  }

  if (distKm <= 650) {
    const t = Math.max(0, Math.min(1, (distKm - 380) / 270));
    const corridorBonus = isCanadianClassique ? 0.22 : isPassionateCorridor ? 0.10 : 0;
    const baseTarget = 0.74 - t * 0.14 + corridorBonus;
    const baseDensity = 0.78 - t * 0.08 + (isCanadianClassique ? 0.16 : isPassionateCorridor ? 0.08 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'regional_corridor',
      continentalTurnoutTarget: Number(Math.min(0.96, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.min(0.94, baseDensity).toFixed(3)),
      regionalBoostMult: isCanadianClassique ? 1.16 : 1.09,
      isRegionalClose: true,
      isPassionateCorridor,
    };
  }

  if (distKm <= 1250) {
    const t = Math.max(0, Math.min(1, (distKm - 650) / 600));
    const baseTarget = 0.58 - t * 0.14 + (isPassionateCorridor ? 0.06 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'mid_distance',
      continentalTurnoutTarget: Number(Math.max(0.42, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.max(0.62, 0.72 - t * 0.08).toFixed(3)),
      regionalBoostMult: 1.03,
      isRegionalClose: false,
      isPassionateCorridor,
    };
  }

  // Long-haul cross-continental flight (> 1,250 km): compact hardy away pocket
  const longT = Math.max(0, Math.min(1, (distKm - 1250) / 2800));
  return {
    known: true,
    distanceKm: distKm,
    band: 'long_haul',
    continentalTurnoutTarget: Number((0.44 - longT * 0.10).toFixed(3)),
    curvaDensityScale: Number((0.62 - longT * 0.06).toFixed(3)),
    regionalBoostMult: 1.0,
    isRegionalClose: false,
    isPassionateCorridor: false,
  };
}
