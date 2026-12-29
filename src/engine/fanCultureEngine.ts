import { FanCultureIncident, StadiumPolicy } from '../types';
import { formatMoney, getLeagueScaledVal } from '../data/gameConstants';

export type CountryFanCultureType = 'high_pyro' | 'strict_ban' | 'choreo_tifo';

export interface CountryFanCultureProfile {
  country: string;
  culture: CountryFanCultureType;
  allowsPyroVisuals: boolean;
  allowsPyroFines: boolean;
  authorityName: string;
  derbyFlavorLabel: string;
}

const HIGH_PYRO_COUNTRIES: Record<string, { authorityName: string; derbyFlavorLabel: string }> = {
  GER: { authorityName: 'DFB Sports Court', derbyFlavorLabel: 'Ultras Pyro & Curva Choreo' },
  ITA: { authorityName: 'Giudice Sportivo', derbyFlavorLabel: 'Curva Pyro & Smoke Cauldron' },
  ARG: { authorityName: 'AFA Disciplinary Tribunal', derbyFlavorLabel: 'Barra Brava Flares & Papelitos' },
  BRA: { authorityName: 'STJD Sports Tribunal', derbyFlavorLabel: 'Torcida Flares & Drums' },
  ECU: { authorityName: 'LigaPro Disciplinary Committee', derbyFlavorLabel: 'Barra Flares & Confetti Rain' },
  COL: { authorityName: 'Dimayor Disciplinary Panel', derbyFlavorLabel: 'Barra Popular Pyro Night' },
  URU: { authorityName: 'AUF Disciplinary Tribunal', derbyFlavorLabel: 'Tribuna Flares & Smoke' },
  CHI: { authorityName: 'ANFP Disciplinary Tribunal', derbyFlavorLabel: 'Hinchada Pyro Atmosphere' },
  POL: { authorityName: 'PZPN Disciplinary Panel', derbyFlavorLabel: 'Oprawa & Massive Pyro Display' },
  TUR: { authorityName: 'TFF Disciplinary Board', derbyFlavorLabel: 'Bosphorus Cauldron Flares' },
  GRE: { authorityName: 'EPO Disciplinary Committee', derbyFlavorLabel: 'Gate Pyro & Flare Wall' },
  SRB: { authorityName: 'FSS Disciplinary Committee', derbyFlavorLabel: 'Terrace Flare Inferno' },
  CRO: { authorityName: 'HNS Disciplinary Judge', derbyFlavorLabel: 'Torcida Pyro & Banners' },
  NED: { authorityName: 'KNVB Disciplinary Board', derbyFlavorLabel: 'Sfeeractie & Flare Smoke' },
  FRA: { authorityName: 'LFP Disciplinary Commission', derbyFlavorLabel: 'Virage Pyro & Tifo' },
  AUT: { authorityName: 'ÖFB Senate 1', derbyFlavorLabel: 'Fankurve Pyro Display' },
  SUI: { authorityName: 'SFL Disciplinary Commission', derbyFlavorLabel: 'Muttenzerkurve Pyro Show' },
  BEL: { authorityName: 'RBFA Disciplinary Panel', derbyFlavorLabel: 'Terrace Pyro & Flags' },
  POR: { authorityName: 'FPF Disciplinary Council', derbyFlavorLabel: 'Claque Flares & Scarves' },
  MEX: { authorityName: 'FMF Disciplinary Commission', derbyFlavorLabel: 'Porra Smoke & Drums' },
  CZE: { authorityName: 'FAČR Disciplinary Commission', derbyFlavorLabel: 'Kotel Pyro & Banners' },
  NOR: { authorityName: 'NFF Disciplinary Panel', derbyFlavorLabel: 'Eliteserien Bluss & Tifo' },
  SWE: { authorityName: 'SvFF Disciplinary Board', derbyFlavorLabel: 'Ståplats Bengal Flares & Tifo' },
  DEN: { authorityName: 'DBU Disciplinary Panel', derbyFlavorLabel: 'Curva Pyro & Smoke Wall' },
  SVK: { authorityName: 'SFZ Disciplinary Commission', derbyFlavorLabel: 'Ultras Pyro & Banners' },
  IDN: { authorityName: 'PSSI Disciplinary Committee', derbyFlavorLabel: 'Supporter Flares & Giant Tifo' },
  PER: { authorityName: 'FPF Disciplinary Commission', derbyFlavorLabel: 'Barra Popular Flares & Smoke' },
  BOL: { authorityName: 'FBF Disciplinary Tribunal', derbyFlavorLabel: 'High-Altitude Flare & Drum Wall' },
  PAR: { authorityName: 'APF Disciplinary Tribunal', derbyFlavorLabel: 'Barra Brava Pyro & Confetti' },
};

const STRICT_BAN_COUNTRIES: Record<string, { authorityName: string; derbyFlavorLabel: string }> = {
  ENG: { authorityName: 'FA Matchday Operations', derbyFlavorLabel: 'Packed Away End & High-Security Kick-Off' },
  SCO: { authorityName: 'SPFL Matchday Operations', derbyFlavorLabel: 'Deafening Away Allocation & Police Escort' },
  WAL: { authorityName: 'FAW Matchday Operations', derbyFlavorLabel: 'Electric Welsh Derby Terraces' },
  IRL: { authorityName: 'FAI Matchday Operations', derbyFlavorLabel: 'Packed Terrace Banter & Flags' },
  AUS: { authorityName: 'APL Matchday Operations', derbyFlavorLabel: 'Active End Chants & Scarf Wall' },
};

const CHOREO_TIFO_COUNTRIES: Record<string, { authorityName: string; derbyFlavorLabel: string }> = {
  USA: { authorityName: 'MLS League Office', derbyFlavorLabel: 'Towering Supporters Tifo & Capos' },
  CAN: { authorityName: 'Canada Soccer Operations', derbyFlavorLabel: 'Supporters Tifo & 401 Derby Buzz' },
  JPN: { authorityName: 'J.League Match Operations', derbyFlavorLabel: 'Synchronized Card Display & Chants' },
  KOR: { authorityName: 'K League Match Operations', derbyFlavorLabel: 'Card Mosaic & Drum Wall' },
  ESP: { authorityName: 'LaLiga Security Commission', derbyFlavorLabel: 'Giant Mosaico & High-Risk Security' },
};

export function getCountryFanCulture(countryCode?: string): CountryFanCultureProfile {
  const code = (countryCode || 'GER').toUpperCase().trim();

  if (HIGH_PYRO_COUNTRIES[code]) {
    return {
      country: code,
      culture: 'high_pyro',
      allowsPyroVisuals: true,
      allowsPyroFines: true,
      authorityName: HIGH_PYRO_COUNTRIES[code].authorityName,
      derbyFlavorLabel: HIGH_PYRO_COUNTRIES[code].derbyFlavorLabel,
    };
  }

  if (STRICT_BAN_COUNTRIES[code]) {
    return {
      country: code,
      culture: 'strict_ban',
      allowsPyroVisuals: false,
      allowsPyroFines: false,
      authorityName: STRICT_BAN_COUNTRIES[code].authorityName,
      derbyFlavorLabel: STRICT_BAN_COUNTRIES[code].derbyFlavorLabel,
    };
  }

  if (CHOREO_TIFO_COUNTRIES[code]) {
    return {
      country: code,
      culture: 'choreo_tifo',
      allowsPyroVisuals: false,
      allowsPyroFines: false,
      authorityName: CHOREO_TIFO_COUNTRIES[code].authorityName,
      derbyFlavorLabel: CHOREO_TIFO_COUNTRIES[code].derbyFlavorLabel,
    };
  }

  // Default fallback for other countries: moderate choreo/tifo without unsolicited pyro fines
  return {
    country: code || 'INT',
    culture: 'choreo_tifo',
    allowsPyroVisuals: false,
    allowsPyroFines: false,
    authorityName: 'League Disciplinary Panel',
    derbyFlavorLabel: 'Packed Derby Atmosphere',
  };
}

/**
 * Gates 3D stadium pyro visual bursts based on real-world national fan culture,
 * stadium policy (Ultras First), and match occasion (derby / big match).
 */
export function shouldShow3DPyro(params: {
  country?: string;
  stadiumPolicy?: StadiumPolicy;
  isDerby?: boolean;
  isFinal?: boolean;
  occPct?: number;
  homeEndFill?: number;
  isMatchdayActive?: boolean;
  isWorldCup?: boolean;
}): boolean {
  if (!params.isMatchdayActive || params.isWorldCup) return false;
  if (params.stadiumPolicy === 'commercial' || params.stadiumPolicy === 'family') return false;

  const profile = getCountryFanCulture(params.country);
  if (!profile.allowsPyroVisuals) return false;

  if (params.isDerby || params.isFinal) return true;
  if (params.stadiumPolicy === 'ultras') return true;
  return (params.occPct || 0) >= 62 || (params.homeEndFill || 0) >= 0.68;
}

/**
 * Evaluates whether an authentic country-specific fan culture / disciplinary incident
 * occurs during a season (e.g. after a derby or Ultras First stretch).
 * Guarantees strict-ban nations like England, USA, Canada, Japan, and Australia
 * NEVER receive unrealistic pyro fines.
 */
export function evaluateSeasonFanCultureIncident(params: {
  country?: string;
  tier: number;
  year: number;
  stadiumPolicy?: StadiumPolicy;
  hadDerbyThisSeason: boolean;
  derbyName?: string;
  rivalName?: string;
  clubName: string;
  reachedFinal?: boolean;
  rng?: () => number;
}): FanCultureIncident | null {
  const {
    country = 'GER',
    tier,
    year,
    stadiumPolicy = 'balanced',
    hadDerbyThisSeason,
    derbyName,
    rivalName,
    clubName,
    reachedFinal = false,
    rng = Math.random,
  } = params;

  const profile = getCountryFanCulture(country);
  const roll = rng();

  // 1. High-pyro ultras nations: realistic federation pyro fine tied to Ultras First & big nights
  if (profile.allowsPyroFines) {
    let triggerChance = 0;
    if (stadiumPolicy === 'ultras') {
      triggerChance = hadDerbyThisSeason || reachedFinal ? 0.58 : 0.34;
    } else if (stadiumPolicy === 'balanced' && (hadDerbyThisSeason || reachedFinal)) {
      triggerChance = 0.22;
    } else {
      return null;
    }

    if (roll >= triggerChance) return null;

    // Modest, realistic tier-scaled fine (meaningful flavor without bankrupting clubs)
    const rawScale = getLeagueScaledVal(tier, [0, 48, 22, 9, 4, 2], country);
    const policyMult = stadiumPolicy === 'ultras' ? 1.25 : 0.85;
    const fineK = Math.max(2, Math.round(rawScale * policyMult * (0.85 + rng() * 0.35)));
    const fineLabel = formatMoney(fineK, country);
    const matchContext = derbyName && rivalName
      ? `during the ${derbyName} against ${rivalName}`
      : reachedFinal
      ? 'under the floodlights on cup final night'
      : 'in the home curva this campaign';

    return {
      id: `pyro_${year}_${profile.country}_${fineK}`,
      year,
      type: 'pyro_fine',
      country: profile.country,
      culture: profile.culture,
      authorityName: profile.authorityName,
      fineK,
      moraleDelta: stadiumPolicy === 'ultras' ? 2 : 1,
      isPyroFine: true,
      headline: `${profile.authorityName}: ${fineLabel} Pyro Fine`,
      summary: `${clubName} were fined ${fineLabel} after supporters lit flares and smoke canisters ${matchContext}. The curva atmosphere lifted squad energy.`,
    };
  }

  // 2. Strict-ban nations (England, Scotland, Wales, Ireland, Australia): NO pyro fines—authentic derby security/banter moments
  if (profile.culture === 'strict_ban') {
    if (!hadDerbyThisSeason && !reachedFinal) return null;
    const triggerChance = stadiumPolicy === 'ultras' ? 0.42 : 0.26;
    if (roll >= triggerChance) return null;

    const isPoliceSurcharge = rng() < 0.45 && hadDerbyThisSeason;
    const rawSecurityK = isPoliceSurcharge
      ? Math.max(2, Math.round(getLeagueScaledVal(tier, [0, 28, 12, 5, 2, 1], country)))
      : 0;
    const costLabel = rawSecurityK > 0 ? formatMoney(rawSecurityK, country) : '';

    if (isPoliceSurcharge && rawSecurityK > 0) {
      return {
        id: `security_${year}_${profile.country}_${rawSecurityK}`,
        year,
        type: 'derby_security_notice',
        country: profile.country,
        culture: profile.culture,
        authorityName: profile.authorityName,
        fineK: rawSecurityK,
        moraleDelta: 2,
        isPyroFine: false,
        headline: `${profile.authorityName}: High-Risk Derby Escort (${costLabel})`,
        summary: `Police moved the ${derbyName || 'derby'} vs ${rivalName || 'rivals'} to an early 12:30 kick-off with extra stewarding (${costLabel}), creating a crackling away-end atmosphere.`,
      };
    }

    return {
      id: `atmosphere_${year}_${profile.country}`,
      year,
      type: 'tifo_showcase',
      country: profile.country,
      culture: profile.culture,
      authorityName: profile.authorityName,
      fineK: 0,
      moraleDelta: 2,
      isPyroFine: false,
      headline: `${derbyName || 'Derby Day'} Roar Echoes Across the Ground`,
      summary: `Supporters packed both ends against ${rivalName || 'rivals'} with wall-to-wall chants and flags—praised by pundits for electric matchday atmosphere.`,
    };
  }

  // 3. Choreographed tifo & civic nations (USA, Canada, Japan, Spain, Nordics): tifo showcases & high-risk security
  if (!hadDerbyThisSeason && stadiumPolicy !== 'ultras') return null;
  const triggerChance = hadDerbyThisSeason ? 0.34 : 0.20;
  if (roll >= triggerChance) return null;

  const isSpainSecurity = profile.country === 'ESP' && hadDerbyThisSeason && rng() < 0.4;
  const fineK = isSpainSecurity
    ? Math.max(3, Math.round(getLeagueScaledVal(tier, [0, 30, 12, 5, 2], country)))
    : 0;

  if (isSpainSecurity && fineK > 0) {
    const costLabel = formatMoney(fineK, country);
    return {
      id: `esp_sec_${year}_${fineK}`,
      year,
      type: 'derby_security_notice',
      country: profile.country,
      culture: profile.culture,
      authorityName: profile.authorityName,
      fineK,
      moraleDelta: 2,
      isPyroFine: false,
      headline: `${profile.authorityName}: High-Risk Fixture Surcharge (${costLabel})`,
      summary: `Declared a High-Risk Derby vs ${rivalName || 'rivals'}, ${clubName} covered ${costLabel} in added perimeter security as fans unveiled a stadium-wide mosaico.`,
    };
  }

  return {
    id: `tifo_${year}_${profile.country}`,
    year,
    type: 'tifo_showcase',
    country: profile.country,
    culture: profile.culture,
    authorityName: profile.authorityName,
    fineK: 0,
    moraleDelta: 2,
    isPyroFine: false,
    headline: `${derbyName || 'Matchday'} Supporters Tifo Goes Viral`,
    summary: `${clubName} supporters unveiled a stunning full-stand tifo display against ${rivalName || 'rivals'}, driving huge local buzz and lifting squad morale.`,
  };
}

export interface FanStrategySeasonOutlook {
  strategyLabel: string;
  attendanceCue: string;
  riskLabel: string;
  riskLevel: 'low' | 'moderate' | 'elevated';
  summary: string;
}

/**
 * Computes a concise ambient pre-season cue connecting active Fan Strategy
 * and national fan culture directly to next-season attendance/protest/fine risk.
 */
export function getFanStrategySeasonOutlook(params: {
  stadiumPolicy?: StadiumPolicy;
  country?: string;
  hasRivalDerby?: boolean;
}): FanStrategySeasonOutlook {
  const policy = params.stadiumPolicy || 'balanced';
  const profile = getCountryFanCulture(params.country);
  const derby = Boolean(params.hasRivalDerby);

  if (policy === 'ultras') {
    if (profile.allowsPyroFines) {
      const finePct = derby ? 58 : 34;
      return {
        strategyLabel: 'Ultras First',
        attendanceCue: 'Loud bowl · +1 OVR lift',
        riskLabel: `${finePct}% pyro fine risk`,
        riskLevel: 'elevated',
        summary: `Electric curva lifts home edge, with a ${finePct}% ${profile.authorityName} pyro-fine chance next season.`,
      };
    }
    if (profile.culture === 'strict_ban') {
      const secPct = derby ? 42 : 0;
      return {
        strategyLabel: 'Ultras First',
        attendanceCue: 'Loud bowl · +1 OVR lift',
        riskLabel: secPct > 0 ? `${secPct}% stewarding risk` : 'Elevated noise · Low fine',
        riskLevel: secPct > 0 ? 'moderate' : 'low',
        summary: derby
          ? `Strict-ban league avoids pyro fines, though derby nights carry a ${secPct}% stewarding/atmosphere event chance.`
          : 'Electric matchday edge with low disciplinary risk outside derby weeks.',
      };
    }
    return {
      strategyLabel: 'Ultras First',
      attendanceCue: 'Loud bowl · +1 OVR lift',
      riskLabel: 'Moderate incident risk',
      riskLevel: 'moderate',
      summary: 'High energy lifts home support and squad morale with occasional matchday discipline moments.',
    };
  }

  if (policy === 'commercial') {
    return {
      strategyLabel: 'Executive Hospitality',
      attendanceCue: '+18% gate yield',
      riskLabel: 'Elevated boycott risk',
      riskLevel: 'elevated',
      summary: 'Premium pricing boosts matchday revenue (+18%), while compressing the curva and raising fan-protest risk.',
    };
  }

  if (policy === 'family') {
    return {
      strategyLabel: 'Grassroots & Family',
      attendanceCue: '+25% fan growth',
      riskLabel: 'Low protest risk',
      riskLevel: 'low',
      summary: 'Affordable tickets grow future crowds (+25%) and academy ties while keeping supporter unrest rare.',
    };
  }

  if (profile.allowsPyroFines && derby) {
    return {
      strategyLabel: 'Balanced Tradition',
      attendanceCue: 'Steady renewals',
      riskLabel: '22% derby fine risk',
      riskLevel: 'moderate',
      summary: `Balanced seating keeps crowds steady, with a 22% ${profile.authorityName} derby pyro-fine chance.`,
    };
  }

  return {
    strategyLabel: 'Balanced Tradition',
    attendanceCue: 'Steady renewals',
    riskLabel: 'Low protest risk',
    riskLevel: 'low',
    summary: 'Stable turnstile renewals, neutral ticket pricing, and low chance of fan unrest next season.',
  };
}
