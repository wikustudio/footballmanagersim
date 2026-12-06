/**
 * Pure deterministic matchday weather & stadium atmosphere resolver.
 * Drives lightweight 3D rain streaks, winter snow flurries, wet-turf sheen,
 * and volumetric floodlight beams without any runtime randomness flicker.
 */

export type MatchdayWeatherType = 'clear' | 'rain' | 'snow' | 'floodlight_haze';

export interface ResolveMatchdayWeatherParams {
  matchday: number;
  totalMatchdays?: number;
  country?: string;
  isDaytime: boolean;
  isDerby?: boolean;
  isContinental?: boolean;
  emptyBowl?: boolean;
  seed?: number;
}

const COLD_WINTER_COUNTRIES = new Set([
  'ger', 'germany',
  'eng', 'england',
  'sco', 'scotland',
  'ned', 'netherlands',
  'bel', 'belgium',
  'fra', 'france',
  'aut', 'austria',
  'sui', 'switzerland',
  'pol', 'poland',
  'rus', 'russia',
  'swe', 'sweden',
  'nor', 'norway',
  'den', 'denmark',
  'ukr', 'ukraine',
  'cze', 'czech republic', 'czechia',
  'can', 'canada',
  'usa', 'united states',
  'jpn', 'japan',
  'kor', 'south korea', 'korea',
  'tur', 'turkey',
  'ita', 'italy',
]);

const RAIN_PRONE_COUNTRIES = new Set([
  'eng', 'england',
  'sco', 'scotland',
  'irl', 'ireland',
  'ned', 'netherlands',
  'bel', 'belgium',
  'ger', 'germany',
  'fra', 'france',
  'jpn', 'japan',
  'bra', 'brazil',
  'col', 'colombia',
  'nor', 'norway',
  'den', 'denmark',
  'swe', 'sweden',
  'can', 'canada',
]);

function detWeatherHash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function resolveMatchdayWeather(
  params: ResolveMatchdayWeatherParams
): MatchdayWeatherType {
  if (params.emptyBowl) return 'clear';

  const md = Math.max(1, Math.round(params.matchday || 1));
  const total = Math.max(18, Math.round(params.totalMatchdays || 34));
  const seasonFrac = md / total;
  const countryKey = (params.country || '').trim().toLowerCase();
  const isWinterWindow = seasonFrac >= 0.36 && seasonFrac <= 0.64;

  const h = detWeatherHash(md * 17.3 + (params.seed ?? 0) * 5.7 + countryKey.length * 11.1);
  const h2 = detWeatherHash(md * 31.7 + (params.seed ?? 0) * 13.3 + 4.2);

  if (isWinterWindow && COLD_WINTER_COUNTRIES.has(countryKey) && h < 0.24) {
    return 'snow';
  }

  const rainThreshold = RAIN_PRONE_COUNTRIES.has(countryKey)
    ? isWinterWindow
      ? 0.34
      : 0.24
    : isWinterWindow
    ? 0.20
    : 0.12;

  if (h2 < rainThreshold) {
    return 'rain';
  }

  if (!params.isDaytime && (params.isDerby || params.isContinental || h > 0.38)) {
    return 'floodlight_haze';
  }

  return 'clear';
}

export const WEATHER_CYCLE_ORDER: ReadonlyArray<MatchdayWeatherType> = [
  'clear',
  'rain',
  'snow',
  'floodlight_haze',
];

export function getWeatherMeta(weather: MatchdayWeatherType): {
  label: string;
  shortLabel: string;
  iconClass: string;
} {
  switch (weather) {
    case 'rain':
      return { label: 'Matchday Rain', shortLabel: 'Rain', iconClass: 'fa-cloud-showers-heavy' };
    case 'snow':
      return { label: 'Winter Snow', shortLabel: 'Snow', iconClass: 'fa-snowflake' };
    case 'floodlight_haze':
      return { label: 'Floodlight Haze', shortLabel: 'Haze', iconClass: 'fa-smog' };
    default:
      return { label: 'Clear Skies', shortLabel: 'Clear', iconClass: 'fa-cloud-sun' };
  }
}
