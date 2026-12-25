import { Club, GameState, MatchdayOutcome, PendingSeasonState } from '../types';
import {
  getLeagueInfo,
  getLeagueStadiumRequirement,
  getLeagueScaledVal,
  formatMoney,
  isTacticalSynergy,
  isReserveClub,
  calculateExpectedAttendance,
  TACTICS,
  rand,
} from '../data/gameConstants';
import { ALL_CLUBS } from '../data/clubsData';
import { getBaseModClubs } from './moddingEngine';
import {
  buildSeasonArchetypeCurve,
  healSyntheticScheduleOpponents,
  resolveDivisionClubs,
  syncScheduleRunningPositions,
} from './standingsEngine';
import {
  arrangeDivisionFixtureOrder,
  computeDerbyAttendanceBoost,
  isFixtureAgainstRival,
  resolveDerbyName,
} from './rivalryEngine';
import {
  getRareStadiumEventOvrModifier,
  shouldSuppressUltrasHomeEdge,
} from './rareStadiumEventEngine';
import {
  computeSmartCoachTenureMod,
  evaluateFixtureCongestion,
  evaluateSquadAgeProfile,
} from './macroRealismEngine';

export interface VeteranRingerProfile {
  name: string;
  age: number;
  position: 'ST' | 'CAM' | 'CM' | 'CB' | 'RW' | 'GK';
  nationality: string;
  accoladeEn: string;
  accoladeDe: string;
}

export const VETERAN_RINGER_POOL: Record<string, VeteranRingerProfile[]> = {
  GER: [
    { name: 'Claudio Pizarro (39)', age: 39, position: 'ST', nationality: 'PER', accoladeEn: 'Bundesliga Legend · UEFA Champions League Winner', accoladeDe: 'Bundesliga-Ikone · Champions-League-Sieger' },
    { name: 'Miroslav Klose (38)', age: 38, position: 'ST', nationality: 'GER', accoladeEn: 'World Cup All-Time Top Scorer · Golden Boot', accoladeDe: 'WM-Rekordtorschütze · Goldener Schuh' },
    { name: 'Zé Roberto (39)', age: 39, position: 'CM', nationality: 'BRA', accoladeEn: '4x Bundesliga Champion · Iron Midfield Engine', accoladeDe: '4x Deutscher Meister · Unverwüstlicher Antreiber' },
    { name: 'Lukas Podolski (38)', age: 38, position: 'ST', nationality: 'GER', accoladeEn: 'World Cup Winner · 130 International Caps', accoladeDe: 'Weltmeister 2014 · 130 Länderspiele' },
    { name: 'Mario Gómez (37)', age: 37, position: 'ST', nationality: 'GER', accoladeEn: 'Bundesliga Torjägerkanone · Champions League Winner', accoladeDe: 'Torschützenkönig · Champions-League-Sieger' },
  ],
  ENG: [
    { name: 'Jamie Vardy (38)', age: 38, position: 'ST', nationality: 'ENG', accoladeEn: 'Premier League Champion · Golden Boot Winner', accoladeDe: 'Premier-League-Meister · Torschützenkönig' },
    { name: 'Teddy Sheringham (39)', age: 39, position: 'ST', nationality: 'ENG', accoladeEn: 'Treble Winner · Premier League Hall of Fame', accoladeDe: 'Triple-Sieger · Premier League Hall of Fame' },
    { name: 'James Milner (38)', age: 38, position: 'CM', nationality: 'ENG', accoladeEn: '3x Premier League & Champions League Winner', accoladeDe: '3x Englischer Meister & Champions-League-Sieger' },
    { name: 'Didier Drogba (38)', age: 38, position: 'ST', nationality: 'CIV', accoladeEn: '4x Premier League · Champions League Final Hero', accoladeDe: '4x Premier League · Champions-League-Finalheld' },
  ],
  ESP: [
    { name: 'Joaquín Sánchez (39)', age: 39, position: 'RW', nationality: 'ESP', accoladeEn: '600+ La Liga Appearances · 2x Copa del Rey Winner', accoladeDe: 'Über 600 La-Liga-Spiele · 2x Pokalsieger' },
    { name: 'Santi Cazorla (38)', age: 38, position: 'CAM', nationality: 'ESP', accoladeEn: '2x European Champion · Midfield Magician', accoladeDe: '2x Europameister · Mittelfeld-Magier' },
    { name: 'Aritz Aduriz (38)', age: 38, position: 'ST', nationality: 'ESP', accoladeEn: 'La Liga Zarra Trophy · Basque Aerial Legend', accoladeDe: 'Zarra-Trophäe · Baskische Sturm-Legende' },
    { name: 'David Villa (37)', age: 37, position: 'ST', nationality: 'ESP', accoladeEn: 'World Cup & Champions League Winner', accoladeDe: 'Weltmeister & Champions-League-Sieger' },
  ],
  ITA: [
    { name: 'Fabio Quagliarella (39)', age: 39, position: 'ST', nationality: 'ITA', accoladeEn: 'Serie A Capocannoniere · 3x Scudetto Winner', accoladeDe: 'Serie-A-Torschützenkönig · 3x Scudetto' },
    { name: 'Luca Toni (38)', age: 38, position: 'ST', nationality: 'ITA', accoladeEn: 'World Cup Winner · European Golden Shoe', accoladeDe: 'Weltmeister · Goldener Schuh Europas' },
    { name: 'Gianluigi Buffon (39)', age: 39, position: 'GK', nationality: 'ITA', accoladeEn: 'World Cup Winner · 10x Serie A Champion', accoladeDe: 'Weltmeister · 10x Italienischer Meister' },
    { name: 'Antonio Di Natale (38)', age: 38, position: 'ST', nationality: 'ITA', accoladeEn: '2x Serie A Capocannoniere · 200+ Serie A Goals', accoladeDe: '2x Torschützenkönig · Über 200 Serie-A-Tore' },
  ],
  FRA: [
    { name: 'Franck Ribéry (38)', age: 38, position: 'RW', nationality: 'FRA', accoladeEn: 'UEFA Best Player in Europe · Treble Winner', accoladeDe: 'Europas Fußballer des Jahres · Triple-Sieger' },
    { name: 'Olivier Giroud (38)', age: 38, position: 'ST', nationality: 'FRA', accoladeEn: 'France All-Time Top Scorer · World Cup Winner', accoladeDe: 'Frankreichs Rekordtorschütze · Weltmeister' },
    { name: 'Vitorino Hilton (39)', age: 39, position: 'CB', nationality: 'BRA', accoladeEn: '2x Ligue 1 Champion · 500+ Top-Flight Matches', accoladeDe: '2x Französischer Meister · 500+ Erstligaspiele' },
  ],
  POR: [
    { name: 'Pepe (39)', age: 39, position: 'CB', nationality: 'POR', accoladeEn: 'European Champion · 3x Champions League Winner', accoladeDe: 'Europameister · 3x Champions-League-Sieger' },
    { name: 'Ricardo Quaresma (38)', age: 38, position: 'RW', nationality: 'POR', accoladeEn: 'European Champion · Trivela King', accoladeDe: 'Europameister · König des Außenrists' },
    { name: 'Nani (37)', age: 37, position: 'RW', nationality: 'POR', accoladeEn: 'European Champion · Champions League Winner', accoladeDe: 'Europameister · Champions-League-Sieger' },
  ],
  INTL: [
    { name: 'Luka Modrić (39)', age: 39, position: 'CM', nationality: 'CRO', accoladeEn: 'Ballon d’Or Winner · 6x Champions League Winner', accoladeDe: 'Ballon-d’Or-Sieger · 6x Champions-League-Sieger' },
    { name: 'Zlatan Ibrahimović (39)', age: 39, position: 'ST', nationality: 'SWE', accoladeEn: '12x League Champion · 500+ Career Goals', accoladeDe: '12x Meister · Über 500 Karrieretore' },
    { name: 'Roque Santa Cruz (39)', age: 39, position: 'ST', nationality: 'PAR', accoladeEn: 'Champions League Winner · South American Icon', accoladeDe: 'Champions-League-Sieger · Südamerika-Ikone' },
    { name: 'Dani Alves (38)', age: 38, position: 'RW', nationality: 'BRA', accoladeEn: '3x Champions League · 2x Copa América Winner', accoladeDe: '3x Champions League · 2x Copa-América-Sieger' },
    { name: 'Henrik Larsson (37)', age: 37, position: 'ST', nationality: 'SWE', accoladeEn: 'European Golden Shoe · Champions League Hero', accoladeDe: 'Goldener Schuh · Champions-League-Held' },
  ],
};

export function pickVeteranRinger(country: string = 'GER', seedYear: number = 2026, clubId: number = 0): VeteranRingerProfile {
  const countryPool = VETERAN_RINGER_POOL[country] || [];
  const pool = countryPool.length > 0 ? [...countryPool, ...VETERAN_RINGER_POOL.INTL] : [...VETERAN_RINGER_POOL.INTL];
  if (pool.length === 0) {
    return VETERAN_RINGER_POOL.INTL[0];
  }
  const countryHash = (country || 'GER').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const seed = Math.abs((seedYear * 31) + (clubId * 17) + countryHash);
  const idx = seed % pool.length;
  return pool[idx] || pool[0];
}

export function getVeteranRingerEconomics(state: GameState): {
  signingFeeK: number;
  annualWageBurdenK: number;
  isEligibleTier: boolean;
  isBlockedByDebtVeto: boolean;
  alreadySigned: boolean;
} {
  const tier = state.club.tier || 3;
  const country = state.club.country || 'GER';
  const league = getLeagueInfo(tier, country);
  const feeFloorK = tier <= 4 ? 25 : tier <= 6 ? 8 : tier <= 8 ? 3 : 1;
  const wageFloorK = tier <= 4 ? 40 : tier <= 6 ? 12 : tier <= 8 ? 4 : 1;
  const signingFeeK = Math.max(feeFloorK, Math.round(getLeagueScaledVal(tier, 28000, country)));
  const annualWageBurdenK = Math.max(wageFloorK, Math.round((league.wages || 200) * 0.30));
  const isEligibleTier = tier >= 3 && tier <= 11;
  const isBlockedByDebtVeto =
    (state.seasonsInDebt || 0) >= 2 ||
    state.boardVision?.type === 'financial_restructure' ||
    state.budget < -Math.round(getLeagueScaledVal(tier, 35000, country));
  const alreadySigned = !!state.veteranRingerSignedThisSeason;

  return {
    signingFeeK,
    annualWageBurdenK,
    isEligibleTier,
    isBlockedByDebtVeto,
    alreadySigned,
  };
}

export interface ManagerialDilemmaOption {
  labelEn: string;
  labelDe: string;
  subEn: string;
  subDe: string;
  budgetDeltaK: number;
  ovrDelta: number;
  moraleDelta: number;
  badgeEn: string;
  badgeDe: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
}

export interface ManagerialDilemma {
  id: string;
  titleEn: string;
  titleDe: string;
  categoryEn: string;
  categoryDe: string;
  descEn: string;
  descDe: string;
  icon: string;
  optionA: ManagerialDilemmaOption;
  optionB: ManagerialDilemmaOption;
}

export function getManagerialDilemmas(state: GameState): ManagerialDilemma[] {
  const medLvl = state.club.medicalLevel || 1;
  const tier = state.club.tier || 1;
  const country = state.club.country || 'GER';
  // Scale dilemma financial stakes by division tier (preserving Tier 4 grassroots baseline while scaling up for Tier 1-3)
  const baseRehabK = getLeagueScaledVal(tier, [0, 800, 300, 100, 40], country);
  // Level 5 Medical Center: Preventative Screening (€0 cost, 0 OVR loss, +3 Morale)
  // Level 2+ Medical Center: Halves mid-season injury rehab costs
  const rehabMinDiscount = tier <= 5 ? 5 : 1;
  const rehabMinFull = tier <= 5 ? 10 : tier <= 7 ? 3 : 1;
  const buyoutMin = tier <= 5 ? 25 : tier <= 7 ? 6 : 2;
  const bonusMin = tier <= 5 ? 10 : tier <= 7 ? 3 : 1;
  const analystMin = tier <= 5 ? 5 : tier <= 7 ? 2 : 1;
  const strikerRehabCostK = medLvl >= 5 ? 0 : medLvl >= 2 ? Math.max(rehabMinDiscount, Math.round(baseRehabK * 0.5)) : Math.max(rehabMinFull, baseRehabK);
  const playmakerBuyoutK = Math.max(buyoutMin, getLeagueScaledVal(tier, [0, 3800, 1200, 350, 100], country));
  const bonusPoolK = Math.max(bonusMin, getLeagueScaledVal(tier, [0, 600, 200, 75, 25], country));
  const analystCostK = Math.max(analystMin, getLeagueScaledVal(tier, [0, 400, 140, 50, 20], country));

  const fmtRehab = formatMoney(strikerRehabCostK, country);
  const fmtBuyout = formatMoney(playmakerBuyoutK, country);
  const fmtBonus = formatMoney(bonusPoolK, country);
  const fmtAnalyst = formatMoney(analystCostK, country);

  const strikerOptionALabelEn =
    medLvl >= 5
      ? 'Preventative Screening Protocol (Medical Lvl 5)'
      : medLvl >= 2
      ? 'Cryo Specialist Rehab (50% Medical Lvl 2+ Discount)'
      : 'Authorize Private Specialist Rehab';
  const strikerOptionALabelDe =
    medLvl >= 5
      ? 'Präventiv-Screening Protokoll (Medizin Lvl 5)'
      : medLvl >= 2
      ? 'Kryo-Spezial-Reha (50% Rabatt ab Medizin Lvl 2)'
      : 'Private Spezialisten-Reha finanzieren';

  return [
    {
      id: 'striker_tear',
      categoryEn: 'MEDICAL EMERGENCY · SPORTS SCIENCE',
      categoryDe: 'MEDIZINISCHER NOTFALL · SPORTMEDIZIN',
      titleEn: 'Star Striker Hamstring & Cruciate Scare',
      titleDe: 'Top-Torjäger mit Muskelbündelriss-Verdacht',
      descEn:
        'Your leading goalscorer limped off in agony during high-intensity training. Without immediate specialist intervention, your attack will suffer a severe rating drop for the run-in.',
      descDe:
        'Dein bester Torschütze musste das Abschlusstraining verletzt abbrechen. Ohne sofortige Spezialbehandlung droht ein empfindlicher Qualitätsverlust im Sturm.',
      icon: 'fa-kit-medical',
      optionA: {
        labelEn: strikerOptionALabelEn,
        labelDe: strikerOptionALabelDe,
        subEn:
          medLvl >= 5
            ? 'Longevity Institute catches tear early — full recovery at zero cost!'
            : 'Fly in renowned sports surgeon to guarantee full matchday fitness.',
        subDe:
          medLvl >= 5
            ? 'Longevity-Institut erkennt Mikroverletzung frühzeitig — kostenlose Heilung!'
            : 'Spezialklinik sichert sofortige Rückkehr ohne Stärkeverlust.',
        budgetDeltaK: -strikerRehabCostK,
        ovrDelta: 0,
        moraleDelta: medLvl >= 5 ? 3 : 0,
        badgeEn:
          strikerRehabCostK === 0
            ? 'FREE (LVL 5 MED) · 0 OVR LOSS · +3 MORALE'
            : `-${fmtRehab} · 0 OVR LOSS`,
        badgeDe:
          strikerRehabCostK === 0
            ? 'GRATIS (LVL 5 MED) · 0 GES-VERLUST · +3 MORAL'
            : `-${fmtRehab} · 0 GES-VERLUST`,
        tone: 'emerald',
      },
      optionB: {
        labelEn: 'Rely on Standard Club Physios',
        labelDe: 'Standard-Vereinsphysios nutzen',
        subEn: 'Save treasury cash, but the striker misses key fixtures.',
        subDe: 'Schont die Vereinskasse, aber der Torjäger fällt wochenlang aus.',
        budgetDeltaK: 0,
        ovrDelta: -2,
        moraleDelta: 0,
        badgeEn: 'FREE · -2 OVR DEFICIT',
        badgeDe: 'GRATIS · -2 GES DEFIZIT',
        tone: 'rose',
      },
    },
    {
      id: 'playmaker_tapped_up',
      categoryEn: 'TRANSFER CRISIS · DRESSING ROOM',
      categoryDe: 'TRANSFER-KRISE · KABINENUNRUHE',
      titleEn: tier === 1 ? 'Continental Giant Tapping Up Playmaker' : 'Higher-Tier Club Tapping Up Playmaker',
      titleDe: tier === 1 ? 'Top-Klub wirbt Spielmacher ab' : 'Höherklassiger Klub wirbt Spielmacher ab',
      descEn:
        tier === 1
          ? `Scouts from a wealthy continental suitor have privately turned your star No. 10’s head mid-campaign, tabling an immediate ${fmtBuyout} buyout.`
          : `Scouts from a wealthy higher-division suitor have privately turned your star No. 10’s head mid-campaign, tabling an immediate ${fmtBuyout} buyout.`,
      descDe:
        tier === 1
          ? `Ein finanzkräftiger Top-Klub hat deinem Spielmacher den Kopf verdreht und bietet sofort ${fmtBuyout} Ablöse mitten in der Saison.`
          : `Ein finanzkräftiger Klub aus einer höheren Liga hat deinem Spielmacher den Kopf verdreht und bietet sofort ${fmtBuyout} Ablöse mitten in der Saison.`,
      icon: 'fa-money-bill-transfer',
      optionA: {
        labelEn: `Cash In Mid-Season (+${fmtBuyout})`,
        labelDe: `Sofort verkaufen (+${fmtBuyout})`,
        subEn: 'Sanction the transfer for an immediate treasury windfall, sacrificing midfield creativity.',
        subDe: 'Nimm das Geld für die Vereinskasse, aber verliere Kreativität im Mittelfeld.',
        budgetDeltaK: playmakerBuyoutK,
        ovrDelta: -2,
        moraleDelta: 0,
        badgeEn: `+${fmtBuyout} WINDFALL · -2 OVR`,
        badgeDe: `+${fmtBuyout} EINNAHME · -2 GES`,
        tone: 'amber',
      },
      optionB: {
        labelEn: 'Block Move & Enforce Contract',
        labelDe: 'Wechsel verbieten & Vertrag durchsetzen',
        subEn: 'Keep your star playmaker on the pitch, triggering dressing room friction.',
        subDe: 'Halte den Spielmacher im Kader, riskiere aber Unruhe in der Kabine.',
        budgetDeltaK: 0,
        ovrDelta: 0,
        moraleDelta: -15,
        badgeEn: '0 OVR LOSS · -15 MORALE',
        badgeDe: '0 GES-VERLUST · -15 MORAL',
        tone: 'sky',
      },
    },
    {
      id: 'bonus_ultimatum',
      categoryEn: 'CAPTAINS COUNCIL · WIN BONUS ULTIMATUM',
      categoryDe: 'SPIELERRAT · PRÄMIEN-ULTIMATUM',
      titleEn: 'Dressing Room Promotion & Win Bonus Ultimatum',
      titleDe: `Mannschaftsrat fordert ${fmtBonus} Siegprämien-Pool`,
      descEn:
        `Senior squad captains have entered your office demanding an extra ${fmtBonus} win-bonus pool to supercharge motivation for the decisive fixtures.`,
      descDe:
        `Die Kapitäne fordern vor den entscheidenden Wochen einen Sonder-Prämientopf über ${fmtBonus} für zusätzliche Motivation.`,
      icon: 'fa-coins',
      optionA: {
        labelEn: `Authorize ${fmtBonus} Bonus Pool`,
        labelDe: `${fmtBonus} Prämientopf genehmigen`,
        subEn: 'Electrify the locker room and unite the players behind the campaign.',
        subDe: 'Elektrisiere die Kabine und sorge für maximalen Teamgeist.',
        budgetDeltaK: -bonusPoolK,
        ovrDelta: 0,
        moraleDelta: 15,
        badgeEn: `-${fmtBonus} · +15 MORALE SURGE`,
        badgeDe: `-${fmtBonus} · +15 MORAL-SCHUB`,
        tone: 'emerald',
      },
      optionB: {
        labelEn: 'Reject Demands & Enforce Wage Cap',
        labelDe: 'Forderung ablehnen & Gehaltsdisziplin wahren',
        subEn: 'Protect club finances at the cost of dressing room grumbling.',
        subDe: 'Schütze das Vereinsbudget auf Kosten der Stimmung in der Kabine.',
        budgetDeltaK: 0,
        ovrDelta: 0,
        moraleDelta: -10,
        badgeEn: '-10 MORALE',
        badgeDe: '-10 MORAL',
        tone: 'rose',
      },
    },
    {
      id: 'leaked_signals',
      categoryEn: 'TACTICAL ESPIONAGE · MATCH PREP',
      categoryDe: 'TAKTIK-LEAK · SPIELVORBEREITUNG',
      titleEn: 'Leaked Set-Piece & Pressing Signals',
      titleDe: 'Taktische Standards & Pressing-Codes geleakt',
      descEn:
        'Division rivals have decoded your set-piece routines and pressing triggers after training footage leaked online.',
      descDe:
        'Ligakonkurrenten haben deine Standard-Varianten und Pressing-Signale nach einem Video-Leak entschlüsselt.',
      icon: 'fa-chess-board',
      optionA: {
        labelEn: 'Hire Specialist Tactical Analyst',
        labelDe: 'Spezial-Taktikanalysten verpflichten',
        subEn: 'Overhaul set-piece playbook and install unpredictable counter-triggers.',
        subDe: 'Entwickle völlig neue Standard-Routinen und überrasche die Gegner.',
        budgetDeltaK: -analystCostK,
        ovrDelta: 1,
        moraleDelta: 0,
        badgeEn: `-${fmtAnalyst} · +1 OVR BOOST`,
        badgeDe: `-${fmtAnalyst} · +1 GES-BOOST`,
        tone: 'emerald',
      },
      optionB: {
        labelEn: 'Stick to Existing Routines',
        labelDe: 'An bisherigen Abläufen festhalten',
        subEn: 'Refuse extra expenditure and accept predictable tactical drag.',
        subDe: 'Keine Zusatzkosten, aber Gegner sind auf deine Standards eingestellt.',
        budgetDeltaK: 0,
        ovrDelta: -1,
        moraleDelta: 0,
        badgeEn: '-1 OVR STALENESS DRAG',
        badgeDe: '-1 GES ABNUTZUNG',
        tone: 'rose',
      },
    },
  ];
}

export interface FacilityMilestoneInfo {
  level: number;
  titleEn: string;
  titleDe: string;
  badgeEn: string;
  badgeDe: string;
  perkEn: string;
  perkDe: string;
  descEn: string;
  descDe: string;
  icon: string;
}

export const ACADEMY_MILESTONES: FacilityMilestoneInfo[] = [
  {
    level: 1,
    titleEn: 'Local Grassroots',
    titleDe: 'Lokale Basis',
    badgeEn: '1 Scout & 1 Call-Up / yr',
    badgeDe: '1 Scout & 1 Berufung / Jahr',
    perkEn: '1 Scout & 1 Call-Up / Season (6 incubator slots)',
    perkDe: '1 Scout & 1 Berufung / Saison (6 Internatsplätze)',
    descEn: '1 youth scout mission & 1 senior graduation call-up per season (6 incubator slots).',
    descDe: '1 Jugend-Scouting & 1 Kader-Beförderung pro Saison (6 Internatsplätze).',
    icon: 'fa-seedling',
  },
  {
    level: 2,
    titleEn: 'Regional Hub',
    titleDe: 'Regionales Zentrum',
    badgeEn: '2 Scouts & Poach Shield 🛡️',
    badgeDe: '2 Scouts & Abwerbe-Schutz 🛡️',
    perkEn: '2 Scouts / Season (8 incubator slots) + Poach Shield (50% fewer poaches)',
    perkDe: '2 Scouts / Saison (8 Internatsplätze) + Abwerbe-Schutz (-50% Abwerbungen)',
    descEn: 'Unlocks 2 youth scouts per season (8 incubator slots) + Poach Shield.',
    descDe: 'Schaltet 2 Jugend-Scoutings pro Saison frei (8 Internatsplätze) + Abwerbe-Schutz.',
    icon: 'fa-compass',
  },
  {
    level: 3,
    titleEn: 'National Academy (NLZ)',
    titleDe: 'Leistungszentrum (NLZ)',
    badgeEn: '4 Scouts & +1 OVR Incubation 🌱',
    badgeDe: '4 Scouts & +1 GES Reifung 🌱',
    perkEn: '4 Scouts & 2 Call-Ups / Season (10 slots) + +1 OVR Incubation Bonus on call-up',
    perkDe: '4 Scouts & 2 Berufungen / Saison (10 Plätze) + +1 GES Reifungs-Bonus bei Beförderung',
    descEn: 'Unlocks 4 youth scouts & 2 call-ups/yr (10 incubator slots) + +1 OVR Incubation Bonus.',
    descDe: 'Schaltet 4 Scouts & 2 Beförderungen/Jahr frei (10 Internatsplätze) + +1 GES Reifungs-Bonus.',
    icon: 'fa-shield-halved',
  },
  {
    level: 4,
    titleEn: 'Elite Continental Hub',
    titleDe: 'Kontinentales Elite-Zentrum',
    badgeEn: '6 Scouts & 15% Golden Boy 🌟',
    badgeDe: '6 Scouts & 15% Golden Boy 🌟',
    perkEn: '6 Scouts & 2 Call-Ups / Season (11 slots) + 15% Golden Boy Wonderkid Roll (+3 OVR)',
    perkDe: '6 Scouts & 2 Berufungen / Saison (11 Plätze) + 15% Golden-Boy-Chance (+3 GES)',
    descEn: 'Unlocks 6 youth scouts/yr (11 incubator slots) + 15% Golden Boy Wonderkid Roll (+3 OVR).',
    descDe: 'Schaltet 6 Scouts/Jahr (11 Internatsplätze) + 15% Golden-Boy-Chance (+3 GES) frei.',
    icon: 'fa-earth-americas',
  },
  {
    level: 5,
    titleEn: 'World-Class La Masia Complex',
    titleDe: 'Weltklasse La-Masia-Komplex',
    badgeEn: '10 Scouts & Solidarity Dividend 👑',
    badgeDe: '10 Scouts & Solidaritätsdividende 👑',
    perkEn: '10 Scouts & 3 Call-Ups / Season (12 slots) + Annual Solidarity Dividend & Poach Immunity',
    perkDe: '10 Scouts & 3 Berufungen / Saison (12 Plätze) + Jährliche Solidaritätsdividende & Immunität',
    descEn: 'Unlocks 10 youth scouts & 3 call-ups/yr (12 slots), an Annual Solidarity Dividend scaled to your league, and full poach immunity.',
    descDe: 'Schaltet 10 Scouts & 3 Beförderungen/Jahr (12 Plätze), eine ligaskalierte Solidaritätsdividende und Abwerbe-Immunität frei.',
    icon: 'fa-crown',
  },
];

export const MEDICAL_MILESTONES: FacilityMilestoneInfo[] = [
  {
    level: 1,
    titleEn: 'Basic Physio Room',
    titleDe: 'Basis-Physioraum',
    badgeEn: 'Baseline Care',
    badgeDe: 'Basis-Betreuung',
    perkEn: 'Standard seasonal squad wear-and-tear and baseline injury exposure',
    perkDe: 'Standardmäßiger saisonaler Verschleiß und normale Verletzungsanfälligkeit',
    descEn: 'Standard seasonal squad wear-and-tear and baseline injury exposure.',
    descDe: 'Standardmäßiger saisonaler Verschleiß und normale Verletzungsanfälligkeit.',
    icon: 'fa-briefcase-medical',
  },
  {
    level: 2,
    titleEn: 'Sports Rehab Clinic',
    titleDe: 'Sport-Rehaklinik',
    badgeEn: '-50% Rehab Costs ❄️',
    badgeDe: '-50% Reha-Kosten ❄️',
    perkEn: 'Halves mid-season injury rehab costs (-50%) and reduces minor fatigue decay',
    perkDe: 'Halbiert Reha-Kosten bei Saison-Dilemmas (-50%) und senkt Ermüdung',
    descEn: 'Reduces seasonal aging/fatigue OVR decay odds and halves mid-season injury rehab costs.',
    descDe: 'Senkt Altersverfall-Risiko und halbiert Reha-Kosten bei Saison-Dilemmas um 50%.',
    icon: 'fa-snowflake',
  },
  {
    level: 3,
    titleEn: 'Cryo & Biomechanics Lab',
    titleDe: 'Kryo- & Biomechanik-Labor',
    badgeEn: 'Wear-and-Tear Shield 🧬',
    badgeDe: 'Verschleiß-Schutzschild 🧬',
    perkEn: 'Shields squad from severe unbonded wear-and-tear (dramaticDecay = 0)',
    perkDe: 'Schützt vor schwerem Kaderverfall (dramaticDecay = 0) & halbiert Altersabzug',
    descEn: 'Shields squad from severe unbonded decay (dramaticDecay = 0) and reduces aging/retirement OVR penalties by 50%.',
    descDe: 'Schützt vor schwerem Kaderverfall und reduziert Alters-/Karriereende-Abzüge um 50%.',
    icon: 'fa-dna',
  },
  {
    level: 4,
    titleEn: 'High-Performance Performance Hub',
    titleDe: 'Hochleistungs-Performance-Hub',
    badgeEn: '80% Decay Negation ⚡',
    badgeDe: '80% Verfalls-Schutz ⚡',
    perkEn: '80% probability to negate natural OVR decay for veteran squads + +5 Morale/yr',
    perkDe: '80% Chance, natürlichen Altersverfall komplett zu verhindern + +5 Moral/Jahr',
    descEn: 'High probability (80%) to negate natural OVR decay for veteran squads (85+ OVR) and +5 baseline squad morale each season.',
    descDe: '80% Chance, natürlichen Altersverfall bei Top-Kadern (85+ GES) komplett zu verhindern + 5 Basis-Moral pro Saison.',
    icon: 'fa-bolt',
  },
  {
    level: 5,
    titleEn: 'World-Class Sports Science & Longevity Institute',
    titleDe: 'Weltklasse Sportwissenschafts- & Longevity-Institut',
    badgeEn: '100% Wear Immunity 🏆',
    badgeDe: '100% Verschleiß-Immunität 🏆',
    perkEn: '100% immunity to off-season wear-and-tear OVR loss + Free Injury Screening',
    perkDe: '100% Immunität gegen Saisonende-Verschleiß + Gratis Präventiv-Screening',
    descEn: '100% immunity to off-season wear-and-tear OVR loss, co-immunity from "Target on the Back" fatigue tax, and free Preventative Screening.',
    descDe: '100% Immunität gegen Saisonende-Verschleiß, Schutz vor Meister-Ermüdung und kostenloses Präventiv-Screening.',
    icon: 'fa-heart-pulse',
  },
];

export const YOUTH_ACADEMY_MILESTONES = ACADEMY_MILESTONES;
export const MEDICAL_CENTER_MILESTONES = MEDICAL_MILESTONES;

export function rollGrassrootsTvCupDraw(
  tier: number,
  country: string = 'GER',
  clubsDb: Club[] = [],
  isModActive: boolean = false,
  clubName?: string
): {
  triggered: boolean;
  drawn: boolean;
  opponentName?: string;
  opponentLogo?: string;
  opponentColor?: string;
  opponentOvr?: number;
} {
  // Reserve teams (II / U23 / U21 / B-teams) are barred from domestic cup competitions and do not receive the Magic Cup Draw influx
  if (clubName && isReserveClub(clubName)) {
    return { triggered: false, drawn: false };
  }
  if (tier < 3 || tier > 11) {
    return { triggered: false, drawn: false };
  }
  // 25% random chance at start of season for Tiers 3-11
  if (Math.random() > 0.25) {
    return { triggered: false, drawn: false };
  }
  const giant = pickTier1CupGiant(country, clubsDb, undefined, isModActive);
  return {
    triggered: true,
    drawn: true,
    opponentName: giant.name,
    opponentLogo: isModActive ? giant.logo : giant.fallbackLogo || giant.logo,
    opponentColor: giant.color || 'f59e0b',
    opponentOvr: giant.baseOvr || 86,
  };
}

export const FOREIGN_IMPORT_NATIONS: { code: string; name: string; flag: string; firstNames: string[]; lastNames: string[] }[] = [
  { code: 'BRA', name: 'Brazil', flag: '🇧🇷', firstNames: ['Endrick', 'Estevão', 'Vitor', 'Savinho', 'Gabriel', 'Vinicius', 'Rodrygo', 'João', 'Kauã'], lastNames: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Roque', 'Moreira', 'Guimarães', 'Paquetá'] },
  { code: 'ARG', name: 'Argentina', flag: '🇦🇷', firstNames: ['Claudio', 'Franco', 'Valentín', 'Alejandro', 'Thiago', 'Enzo', 'Julián', 'Lautaro', 'Nico'], lastNames: ['Echeverri', 'Mastantuono', 'Barco', 'Garnacho', 'Almada', 'Paz', 'Romero', 'Álvarez'] },
  { code: 'FRA', name: 'France', flag: '🇫🇷', firstNames: ['Warren', 'Leny', 'Désiré', 'Mathys', 'Rayan', 'Bradley', 'Eduardo', 'Kylian'], lastNames: ['Zaïre-Emery', 'Yoro', 'Doué', 'Tel', 'Cherki', 'Barcola', 'Camavinga', 'Saliba'] },
  { code: 'ESP', name: 'Spain', flag: '🇪🇸', firstNames: ['Lamine', 'Pau', 'Gavi', 'Pedri', 'Fermín', 'Nico', 'Alejandro', 'Samu'], lastNames: ['Yamal', 'Cubarsí', 'López', 'Williams', 'Balde', 'Baena', 'Pino', 'Omorodion'] },
  { code: 'ENG', name: 'England', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', firstNames: ['Kobbie', 'Ethan', 'Jude', 'Cole', 'Bukayo', 'Archie', 'Rico', 'Myles'], lastNames: ['Mainoo', 'Nwaneri', 'Bellingham', 'Palmer', 'Gray', 'Lewis', 'Lewis-Skelly', 'Wharton'] },
  { code: 'GER', name: 'Germany', flag: '🇩🇪', firstNames: ['Jamal', 'Florian', 'Aleksandar', 'Paul', 'Paris', 'Assan', 'Maxi', 'Tom'], lastNames: ['Musiala', 'Wirtz', 'Pavlović', 'Wanner', 'Brunner', 'Ouédraogo', 'Beier', 'Bischof'] },
  { code: 'POR', name: 'Portugal', flag: '🇵🇹', firstNames: ['João', 'Geovany', 'Rodrigo', 'António', 'Gonçalo', 'Vitinha', 'Nuno', 'Francisco'], lastNames: ['Neves', 'Quenda', 'Mora', 'Silva', 'Inácio', 'Conceição', 'Mendes', 'Araújo'] },
  { code: 'NED', name: 'Netherlands', flag: '🇳🇱', firstNames: ['Xavi', 'Jorrel', 'Ryan', 'Jeremie', 'Micky', 'Brian', 'Tijjani', 'Quinten'], lastNames: ['Simons', 'Hato', 'Gravenberch', 'Frimpong', 'van de Ven', 'Brobbey', 'Reijnders', 'Timber'] },
  { code: 'CRO', name: 'Croatia', flag: '🇭🇷', firstNames: ['Martin', 'Joško', 'Luka', 'Lovro', 'Petar', 'Gabriel', 'Anton', 'Roko'], lastNames: ['Baturina', 'Gvardiol', 'Sučić', 'Majer', 'Vidović', 'Matković', 'Šimić', 'Kovačić'] },
];

export function pickTier1CupGiant(country: string = 'GER', clubsDb: Club[] = [], userClubId?: number, isModActive: boolean = false): Club {
  const safeDb =
    Array.isArray(clubsDb) && clubsDb.length > 0
      ? clubsDb
      : isModActive
      ? getBaseModClubs()
      : ALL_CLUBS;
  let domesticTier1 = safeDb
    .filter((c) => (c.country || 'GER') === country && c.tier === 1 && c.id !== userClubId)
    .sort((a, b) => (b.baseOvr || 80) - (a.baseOvr || 80));

  if (domesticTier1.length === 0 && isModActive) {
    domesticTier1 = getBaseModClubs()
      .filter((c) => (c.country || 'GER') === country && c.tier === 1 && c.id !== userClubId)
      .sort((a, b) => (b.baseOvr || 80) - (a.baseOvr || 80));
  }

  if (domesticTier1.length > 0) {
    const topPool = domesticTier1.slice(0, Math.min(5, domesticTier1.length));
    return topPool[Math.floor(Math.random() * topPool.length)] || topPool[0];
  }

  const anyTier1 = safeDb
    .filter((c) => c.tier === 1 && c.id !== userClubId)
    .sort((a, b) => (b.baseOvr || 80) - (a.baseOvr || 80));
  if (anyTier1.length > 0) {
    return anyTier1[0];
  }

  return (
    safeDb[0] || {
      id: 999001,
      name: 'Capital Giants FC',
      tier: 1,
      baseOvr: 88,
      color: 'dc052d',
      stadium: 65000,
      country,
    }
  );
}

/**
 * Generates realistic matchday-by-matchday attendance fluctuations driven by
 * opponent strength, derbies, season phase (opener / winter midweek / run-in),
 * and running form, balanced so the arithmetic mean across the fixtures equals
 * the target season average attendance (`targetAvgAtt`) whenever `targetAvgAtt <= stadiumCapacity`.
 */
export function buildFluctuatingMatchdayAttendances(params: {
  fixtures: Array<{
    matchday: number;
    opponentId: number;
    opponentOvr: number;
    isHome?: boolean;
    result?: 'W' | 'D' | 'L';
    runningWins?: number;
    runningLosses?: number;
    isUpsetWin?: boolean;
  }>;
  targetAvgAtt: number;
  stadiumCapacity: number;
  leagueAvgOvr: number;
  rivalClubId?: number;
  seedYear?: number;
}): number[] {
  const {
    fixtures,
    targetAvgAtt,
    stadiumCapacity,
    leagueAvgOvr,
    rivalClubId,
    seedYear = 2026,
  } = params;
  const n = fixtures.length;
  if (n === 0) return [];
  if (targetAvgAtt <= 0) {
    return fixtures.map(() => 0);
  }

  const maxCap = Math.max(25, Math.round(stadiumCapacity || 10000));
  const clampedTarget = Math.max(15, Math.min(maxCap, Math.round(targetAvgAtt || maxCap * 0.7)));

  // If the target season average equals 100% stadium capacity, every matchday is a sellout
  if (clampedTarget >= maxCap) {
    return fixtures.map(() => maxCap);
  }

  const minFloor = Math.min(
    clampedTarget - 1,
    Math.max(15, Math.round(clampedTarget * 0.52))
  );
  const upHeadroomRatio = (maxCap - clampedTarget) / Math.max(1, clampedTarget);
  const downHeadroomRatio = (clampedTarget - minFloor) / Math.max(1, clampedTarget);

  // Authentic asymmetric fixture swings whenever stadium is NOT 100% sold out:
  // - Big matches (derbies, top rivals, opener, run-in) surge strongly toward/up to capacity sellouts.
  // - Cold midweek/winter or lower-table fixtures dip noticeably below season average so attendance
  //   visibly breathes across matchdays even for high-fill (88%-98%) clubs, while keeping exact mean parity.
  const upSwing = Math.min(0.32, Math.max(0.06, upHeadroomRatio * 1.45 + 0.04));
  const downSwing = Math.min(
    0.34,
    Math.max(0.11, Math.min(downHeadroomRatio * 0.78, Math.max(upHeadroomRatio * 2.2, 0.14)))
  );

  const rawSignals = fixtures.map((m, idx) => {
    const md = m.matchday || idx + 1;
    let signal = 0;

    // 1. Derby / arch-rival surge
    if (rivalClubId != null && m.opponentId === rivalClubId) {
      signal += 1.05;
    }

    // 2. Visiting club stature & star power
    const oppDelta = (m.opponentOvr || leagueAvgOvr) - leagueAvgOvr;
    signal += Math.max(-0.72, Math.min(0.85, oppDelta * 0.095));

    // 3. Calendar rhythm: Opening fortnight, title/survival run-in vs winter/midweek troughs
    if (md === 1 || md === 2) {
      signal += 0.48;
    } else if (md >= 31) {
      signal += 0.54;
    } else if (md >= 11 && md <= 15) {
      signal -= 0.52; // Cold late-autumn / winter trough
    }
    if (md % 5 === 3) {
      signal -= 0.46; // Midweek floodlit fixture dip
    } else if (md % 4 === 0) {
      signal += 0.34; // Prime weekend slot
    }

    // 4. Running momentum & upset buzz
    const netWins = (m.runningWins || 0) - (m.runningLosses || 0);
    signal += Math.max(-0.38, Math.min(0.42, netWins * 0.035));
    if (m.isUpsetWin) {
      signal += 0.28;
    }

    // 5. Deterministic per-fixture weather / matchday buzz so consecutive fixtures always vary naturally
    const hash = Math.sin((seedYear * 37 + md * 131 + (m.opponentId || 7) * 17) * 0.173);
    const wave = Math.cos((md * 2.17 + seedYear * 0.71) * 1.13);
    signal += hash * 0.34 + wave * 0.24;

    return signal;
  });

  // Zero-center and normalize by standard deviation (not max outlier) so EVERY fixture fluctuates vividly
  const meanSignal = rawSignals.reduce((acc, s) => acc + s, 0) / n;
  const variance =
    rawSignals.reduce((acc, s) => acc + (s - meanSignal) * (s - meanSignal), 0) / Math.max(1, n);
  const stdSignal = Math.max(0.28, Math.sqrt(variance));

  const attendances = rawSignals.map((s) => {
    const z = Math.max(-1.45, Math.min(1.45, (s - meanSignal) / (stdSignal * 1.35)));
    const mult = z >= 0 ? 1 + z * upSwing : 1 + z * downSwing;
    const rawAtt = Math.round(clampedTarget * mult);
    return Math.max(minFloor, Math.min(maxCap, rawAtt));
  });

  // Exact integer mean reconciliation: adjust unpinned matchdays so round(sum / n) === clampedTarget
  const targetSum = clampedTarget * n;
  let currentSum = attendances.reduce((acc, v) => acc + v, 0);
  let guard = 0;

  while (currentSum !== targetSum && guard < 400) {
    guard++;
    const diff = targetSum - currentSum;
    const adjustableIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      if (diff > 0 && attendances[i] < maxCap) adjustableIndices.push(i);
      else if (diff < 0 && attendances[i] > minFloor) adjustableIndices.push(i);
    }
    if (adjustableIndices.length === 0) break;

    const stepSign = diff > 0 ? 1 : -1;
    const stepMag = Math.max(1, Math.floor(Math.abs(diff) / adjustableIndices.length));
    for (const idx of adjustableIndices) {
      if (currentSum === targetSum) break;
      const remaining = Math.abs(targetSum - currentSum);
      const room = stepSign > 0 ? maxCap - attendances[idx] : attendances[idx] - minFloor;
      const delta = Math.min(room, stepMag, remaining);
      if (delta > 0) {
        attendances[idx] += stepSign * delta;
        currentSum += stepSign * delta;
      }
    }
  }

  return attendances;
}

/**
 * Orders a fixed W/D/L matchday pool with authentic football form momentum (winning streaks,
 * brief rough patches, early-season pacing waves) and gentle opponent-strength / home-advantage
 * correlation while strictly preserving the exact total W, D, and L counts.
 */
export function orderMatchdayOutcomesRealistically(
  outcomesPool: ('W' | 'D' | 'L')[],
  opponents: Club[],
  userOvr: number,
  startMd: number = 1,
  rng: () => number = Math.random
): ('W' | 'D' | 'L')[] {
  const n = outcomesPool.length;
  if (n <= 1) return [...outcomesPool];

  let remW = 0;
  let remD = 0;
  let remL = 0;
  for (let i = 0; i < n; i++) {
    if (outcomesPool[i] === 'W') remW += 1;
    else if (outcomesPool[i] === 'D') remD += 1;
    else remL += 1;
  }

  // Give each season/half a natural pacing wave (hot start, slow start, boom-bust, or neutral)
  const waveRoll = rng();
  const waveMode: 'hot_start' | 'slow_start' | 'boom_bust' | 'neutral' =
    waveRoll < 0.25 ? 'hot_start' : waveRoll < 0.50 ? 'slow_start' : waveRoll < 0.70 ? 'boom_bust' : 'neutral';

  const ordered: ('W' | 'D' | 'L')[] = [];
  let prev: 'W' | 'D' | 'L' | null = null;
  let streakLen = 0;

  for (let i = 0; i < n; i++) {
    const md = startMd + i;
    const isHome = md % 2 === 1;
    const opp = opponents[i];
    const oppOvr = opp?.baseOvr ?? userOvr;
    // Positive edge => easier match; negative edge => tougher match
    const edge = Math.max(-12, Math.min(12, userOvr - oppOvr + (isHome ? 2.2 : -1.4)));
    const winOppMult = Math.max(0.55, Math.min(1.65, 1 + edge * 0.045));
    const lossOppMult = Math.max(0.55, Math.min(1.65, 1 - edge * 0.045));

    const progress = n > 1 ? i / (n - 1) : 0.5;
    let waveWMult = 1;
    let waveLMult = 1;
    if (waveMode === 'hot_start') {
      waveWMult = progress < 0.40 ? 1.52 : progress > 0.70 ? 0.76 : 1.0;
      waveLMult = progress < 0.40 ? 0.66 : progress > 0.70 ? 1.28 : 1.0;
    } else if (waveMode === 'slow_start') {
      waveWMult = progress < 0.35 ? 0.68 : progress > 0.55 ? 1.42 : 1.0;
      waveLMult = progress < 0.35 ? 1.45 : progress > 0.55 ? 0.72 : 1.0;
    } else if (waveMode === 'boom_bust') {
      const midPhase = progress >= 0.30 && progress <= 0.65;
      waveWMult = midPhase ? 0.72 : 1.32;
      waveLMult = midPhase ? 1.38 : 0.76;
    }

    let wWeight = remW * winOppMult * waveWMult;
    let dWeight = remD * 1.0;
    let lWeight = remL * lossOppMult * waveLMult;

    // Streak momentum (up to 5-game runs feel vivid and authentic)
    if (prev && streakLen < 5) {
      if (prev === 'W' && remW > 0) wWeight *= 1.52;
      else if (prev === 'L' && remL > 0) lWeight *= 1.52;
      else if (prev === 'D' && remD > 0 && streakLen < 2) dWeight *= 1.22;
    }

    const totalW = wWeight + dWeight + lWeight;
    let pick: 'W' | 'D' | 'L' = 'D';
    if (totalW <= 0) {
      pick = remW > 0 ? 'W' : remL > 0 ? 'L' : 'D';
    } else {
      const r = rng() * totalW;
      if (r < wWeight && remW > 0) pick = 'W';
      else if (r < wWeight + dWeight && remD > 0) pick = 'D';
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
    ordered.push(pick);
  }

  return ordered;
}

/**
 * Generates authentic football scorelines for a given sequence of 'W' | 'D' | 'L' outcomes
 * that sum up 100% to targetGf and targetGa.
 */
function buildExactFootballScorelines(
  outcomes: ('W' | 'D' | 'L')[],
  targetGf: number,
  targetGa: number,
  ovrDiff: number = 0,
  tactic: string = 'Balanced'
): { userGoals: number; oppGoals: number }[] {
  const n = outcomes.length;
  if (n === 0) return [];

  // Initialize each match with a valid baseline football scoreline
  const scores = outcomes.map((res) => {
    if (res === 'W') {
      const baseClose = Math.random() < 0.45 ? { u: 1, o: 0 } : Math.random() < 0.7 ? { u: 2, o: 1 } : { u: 2, o: 0 };
      return baseClose;
    }
    if (res === 'D') {
      const drawRoll = Math.random();
      if (drawRoll < 0.35) return { u: 0, o: 0 };
      if (drawRoll < 0.82) return { u: 1, o: 1 };
      return { u: 2, o: 2 };
    }
    // Loss
    const lossRoll = Math.random();
    if (lossRoll < 0.45) return { u: 0, o: 1 };
    if (lossRoll < 0.75) return { u: 1, o: 2 };
    return { u: 0, o: 2 };
  });

  // Note: To preserve W (u > o), D (u == o), L (u < o), any single-side adjustment on a match must keep the inequality valid.
  // Even simpler:
  // Let's write a clean two-step exact balancer:
  // Every match i has a base pair:
  //   W: u_i = o_i + m_i (where margin m_i >= 1)
  //   D: u_i = o_i       (margin m_i = 0)
  //   L: o_i = u_i + m_i (where margin m_i >= 1)
  // Notice that:
  //   targetGf - targetGa = sum(W margins) - sum(L margins)!
  const winIndices: number[] = [];
  const drawIndices: number[] = [];
  const lossIndices: number[] = [];
  outcomes.forEach((r, idx) => {
    if (r === 'W') winIndices.push(idx);
    else if (r === 'D') drawIndices.push(idx);
    else lossIndices.push(idx);
  });

  const rollWinMargin = (): number => {
    const r = Math.random();
    if (ovrDiff >= 12) {
      if (r < 0.28) return 1;
      if (r < 0.56) return 2;
      if (r < 0.80) return 3;
      if (r < 0.94) return 4;
      return 5;
    }
    if (ovrDiff >= 6) {
      if (r < 0.38) return 1;
      if (r < 0.68) return 2;
      if (r < 0.88) return 3;
      return 4;
    }
    if (r < 0.52) return 1;
    if (r < 0.80) return 2;
    if (r < 0.94) return 3;
    return 4;
  };
  const rollLossMargin = (): number => {
    const r = Math.random();
    if (ovrDiff <= -12) {
      if (r < 0.28) return 1;
      if (r < 0.56) return 2;
      if (r < 0.80) return 3;
      if (r < 0.94) return 4;
      return 5;
    }
    if (ovrDiff <= -6) {
      if (r < 0.38) return 1;
      if (r < 0.68) return 2;
      if (r < 0.88) return 3;
      return 4;
    }
    if (r < 0.52) return 1;
    if (r < 0.80) return 2;
    if (r < 0.94) return 3;
    return 4;
  };
  const winMargins = winIndices.map(rollWinMargin);
  const lossMargins = lossIndices.map(rollLossMargin);

  const maxWinMargin =
    ovrDiff >= 12 || targetGf - targetGa > winIndices.length * 2.4 ? 6 : ovrDiff >= 6 ? 5 : 4;
  const maxLossMargin =
    ovrDiff <= -12 || targetGa - targetGf > lossIndices.length * 2.4 ? 6 : ovrDiff <= -6 ? 5 : 4;
  // Ensure targetGf and targetGa are feasible with at least +1 margin per Win and -1 margin per Loss
  const minGd = winIndices.length * 1 - lossIndices.length * maxLossMargin;
  const maxGd = winIndices.length * maxWinMargin - lossIndices.length * 1;
  const clampedGd = Math.max(minGd, Math.min(maxGd, targetGf - targetGa));
  const effectiveGa = Math.max(lossIndices.length, targetGa);
  const effectiveGf = Math.max(winIndices.length, effectiveGa + clampedGd);

  let currentGd =
    winMargins.reduce((a, b) => a + b, 0) - lossMargins.reduce((a, b) => a + b, 0);
  const desiredGd = effectiveGf - effectiveGa;

  let guard = 0;
  while (currentGd !== desiredGd && guard < 600) {
    guard++;
    if (currentGd < desiredGd) {
      // Need higher GD: increase a win margin (up to maxWinMargin) or decrease a loss margin (down to 1)
      const canIncWin = winMargins.some((m) => m < maxWinMargin);
      const canDecLoss = lossMargins.some((m) => m > 1);
      if (canIncWin && (!canDecLoss || Math.random() < 0.65)) {
        const cap = winMargins.some((m) => m < 4) ? 4 : maxWinMargin;
        const candidates: number[] = [];
        winMargins.forEach((m, i) => {
          if (m < cap) candidates.push(i);
        });
        if (candidates.length > 0) {
          const idx = candidates[Math.floor(Math.random() * candidates.length)];
          winMargins[idx]++;
          currentGd++;
        }
      } else if (canDecLoss) {
        const candidates: number[] = [];
        lossMargins.forEach((m, i) => {
          if (m > 1) candidates.push(i);
        });
        if (candidates.length > 0) {
          const idx = candidates[Math.floor(Math.random() * candidates.length)];
          lossMargins[idx]--;
          currentGd++;
        }
      } else {
        break;
      }
    } else {
      // Need lower GD: decrease a win margin (down to 1) or increase a loss margin (up to maxLossMargin)
      const canDecWin = winMargins.some((m) => m > 1);
      const canIncLoss = lossMargins.some((m) => m < maxLossMargin);
      if (canDecWin && (!canIncLoss || Math.random() < 0.6)) {
        const candidates: number[] = [];
        winMargins.forEach((m, i) => {
          if (m > 1) candidates.push(i);
        });
        if (candidates.length > 0) {
          const idx = candidates[Math.floor(Math.random() * candidates.length)];
          winMargins[idx]--;
          currentGd--;
        }
      } else if (canIncLoss) {
        const cap = lossMargins.some((m) => m < 4) ? 4 : maxLossMargin;
        const candidates: number[] = [];
        lossMargins.forEach((m, i) => {
          if (m < cap) candidates.push(i);
        });
        if (candidates.length > 0) {
          const idx = candidates[Math.floor(Math.random() * candidates.length)];
          lossMargins[idx]++;
          currentGd--;
        }
      } else {
        break;
      }
    }
  }

  // Set base goals from margins (loser/draw goals = 0 initially):
  const finalScores = outcomes.map(() => ({ userGoals: 0, oppGoals: 0 }));
  winIndices.forEach((mIdx, i) => {
    finalScores[mIdx].userGoals = winMargins[i];
    finalScores[mIdx].oppGoals = 0;
  });
  lossIndices.forEach((mIdx, i) => {
    finalScores[mIdx].userGoals = 0;
    finalScores[mIdx].oppGoals = lossMargins[i];
  });

  // Now sum(oppGoals) = sum(lossMargins). Every time we add +1 to BOTH userGoals and oppGoals on any match,
  // GD stays identical and both GF and GA increase by +1!
  // Distribute across a shuffled round-robin so extra goals never cluster on Matchday 1.
  const isDefStyle =
    tactic === 'Defensive' || tactic === 'Catenaccio' || tactic === 'Park the Bus';
  const isAttackingStyle = tactic === 'Gegenpressing' || tactic === 'Total Football';
  const softCap = isDefStyle ? 2 : isAttackingStyle ? 3 : 2;
  const midCap = isDefStyle ? 3 : isAttackingStyle ? 4 : 3;
  const highCap = isAttackingStyle ? 5 : 4;

  const shuffledIndices = Array.from({ length: n }, (_, i) => i);
  for (let i = shuffledIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = shuffledIndices[i];
    shuffledIndices[i] = shuffledIndices[j];
    shuffledIndices[j] = tmp;
  }

  let currentGa = finalScores.reduce((acc, s) => acc + s.oppGoals, 0);
  let sharedToAdd = Math.max(0, effectiveGa - currentGa);
  const addPass = (cap: number) => {
    let addedInPass = true;
    while (sharedToAdd > 0 && addedInPass) {
      addedInPass = false;
      for (const idx of shuffledIndices) {
        if (sharedToAdd <= 0) break;
        const s = finalScores[idx];
        // Slight natural bias for defensive teams to preserve 0-0 / 1-0 clean sheets
        if (isDefStyle && s.oppGoals === 0 && cap <= softCap && Math.random() < 0.35) {
          continue;
        }
        if (s.userGoals < cap && s.oppGoals < cap) {
          s.userGoals += 1;
          s.oppGoals += 1;
          sharedToAdd -= 1;
          addedInPass = true;
        }
      }
    }
  };
  addPass(softCap);
  addPass(midCap);
  addPass(highCap);
  let cursor = 0;
  while (sharedToAdd > 0 && cursor < 600) {
    const idx = shuffledIndices[cursor % n];
    finalScores[idx].userGoals += 1;
    finalScores[idx].oppGoals += 1;
    sharedToAdd -= 1;
    cursor++;
  }

  return finalScores;
}

/**
 * Pre-calculates the probabilistic season outcome and match-by-match schedule
 * with 100% mathematical parity to the core simulation engine.
 */
export function calculateProbabilisticSeason(
  state: GameState,
  clubsDb: Club[] = [],
  isModActive: boolean = false,
  options?: {
    lockFirstHalfFrom?: PendingSeasonState;
    dilemmaChoice?: 'A' | 'B';
    predictedPointsDeducted?: number;
  }
): PendingSeasonState {
  const seasonLeague = state.club?.tier || 1;
  const clubCountry = state.club?.country || 'GER';
  const year = state.year || 2026;
  const currentMorale = state.club?.morale ?? 100;
  const currentOvr = state.club?.baseOvr || 65;
  const currentTactic = state.tactic || 'Total Football';
  const currentCoachId = state.currentCoach?.id || 'none';
  const currentCoachStyle = state.currentCoach?.style || 'none';
  const currentHasBounce = Boolean(state.hasNewManagerBounce);
  const currentSkillsKey = (state.managerSkills || []).slice().sort().join(',');
  const currentStadium = state.club?.stadium || 0;
  const currentStadiumPolicy = state.stadiumPolicy || 'balanced';
  const currentRareEventId = state.activeRareStadiumEvent?.id || 'none';
  const currentPressureBoost = state.pressureBoostOvr || 0;
  const currentMediaPressure = state.mediaPressure ?? 0;
  const predictedDeduction = options?.predictedPointsDeducted ?? 0;
  const isCursed = Boolean(state.glassCeilingCursed);

  // If we already have a valid pendingSeasonState for this exact year/tier and full state signature hasn't changed, return it
  const existing = options?.lockFirstHalfFrom || state.pendingSeasonState;
  const dilemmaMatches =
    !options?.lockFirstHalfFrom || existing?.dilemmaChoice === options?.dilemmaChoice;
  if (
    existing &&
    dilemmaMatches &&
    existing.year === year &&
    existing.tier === seasonLeague &&
    existing.country === clubCountry &&
    existing.schedule?.length === 34 &&
    existing._meta?.ovrAtCalculation === currentOvr &&
    existing._meta?.moraleAtCalculation === currentMorale &&
    existing._meta?.tacticAtCalculation === currentTactic &&
    (existing._meta?.coachIdAtCalculation ?? currentCoachId) === currentCoachId &&
    (existing._meta?.coachStyleAtCalculation ?? currentCoachStyle) === currentCoachStyle &&
    (existing._meta?.hasBounceAtCalculation ?? currentHasBounce) === currentHasBounce &&
    (existing._meta?.skillsKeyAtCalculation ?? currentSkillsKey) === currentSkillsKey &&
    (existing._meta?.stadiumAtCalculation ?? currentStadium) === currentStadium &&
    (existing._meta?.stadiumPolicyAtCalculation ?? currentStadiumPolicy) === currentStadiumPolicy &&
    (existing._meta?.rareStadiumEventIdAtCalculation ?? 'none') === currentRareEventId &&
    (existing._meta?.pressureBoostAtCalculation ?? currentPressureBoost) === currentPressureBoost &&
    (existing._meta?.mediaPressureAtCalculation ?? currentMediaPressure) === currentMediaPressure &&
    (existing._meta?.predictedPointsDeducted ?? predictedDeduction) === predictedDeduction
  ) {
    return existing;
  }

  // Build canonical 17 division opponents via single shared roster resolver so league avgOvr
  // reflects the actual active division (vanilla, mod, or custom DB) instead of a stale static table.
  const safeDb =
    Array.isArray(clubsDb) && clubsDb.length > 0
      ? clubsDb
      : isModActive
      ? getBaseModClubs()
      : ALL_CLUBS;
  const rawDivisionOpponents = resolveDivisionClubs({
    clubsDb: safeDb,
    country: clubCountry,
    tier: seasonLeague,
    year,
    userClub: state.club,
    excludeUserClub: true,
    isModActive,
    rivalClub: state.currentRival,
  });
  const baseLeague = getLeagueInfo(seasonLeague, clubCountry);
  const divisionOvrSum =
    rawDivisionOpponents.reduce((sum, opp) => sum + (opp.baseOvr || baseLeague.avgOvr), 0) +
    currentOvr;
  const divisionClubCount = rawDivisionOpponents.length + 1;
  const realAvgOvr =
    rawDivisionOpponents.length >= 6
      ? Math.round((divisionOvrSum / divisionClubCount) * 10) / 10
      : baseLeague.avgOvr;
  const league = { ...baseLeague, avgOvr: realAvgOvr };
  const tacticInfo = TACTICS[currentTactic] || TACTICS['Total Football'];

  // 1. Philosophy, Coach, Synergy, and Tactical Wheel Modifiers (100% Engine Parity)
  let philosophyOvrBonus = 0;
  const hasChessboardMaestro =
    state.currentCoach?.strength === 'Tactical Chessboard Maestro' ||
    (state.currentCoach as any)?.archetype === 'chessboard_maestro';
  if ((state.managerSkills || []).includes('tactical_mastermind') || hasChessboardMaestro) {
    philosophyOvrBonus += 2;
  }

  if (state.currentCoach) {
    if (isTacticalSynergy(state.currentCoach.style, currentTactic)) {
      const synergyGain =
        state.clubIdentity === 'moneyball'
          ? 4
          : state.currentCoach.weakness === 'Tactical Rigidity'
          ? 3
          : 2;
      philosophyOvrBonus += synergyGain;
    } else if (state.currentCoach.weakness === 'Tactical Rigidity') {
      philosophyOvrBonus -= 5;
    }

    if (state.currentCoach.hiddenAttributes) {
      const { tacticalFlexibility, motivationalDrive, discipline } =
        state.currentCoach.hiddenAttributes;
      if (tacticalFlexibility >= 16) {
        philosophyOvrBonus += tacticalFlexibility >= 18 ? 1.5 : 1.0;
      }
      if (motivationalDrive >= 16 && currentOvr < league.avgOvr) {
        philosophyOvrBonus += 1.5;
      }
      if (discipline >= 16) {
        philosophyOvrBonus += 0.5;
      }
    }

    if (state.hasNewManagerBounce) {
      philosophyOvrBonus += 2;
    }
    const isCurrentTacticStale = Boolean(state.staleTactic && currentTactic === state.staleTactic);
    philosophyOvrBonus += computeSmartCoachTenureMod({
      coachTenure: state.coachTenure,
      coachStrength: state.currentCoach?.strength,
      morale: currentMorale,
      trophyDrought: (state as any).trophyDrought,
      isStaleTactic: isCurrentTacticStale,
      squadAvgAge: state.squadAvgAge,
      freshSigningsCount:
        (state.regTransfersThisSeason || 0) +
        (state.keyTransfersThisSeason || 0) +
        (state.academyCallUpsThisSeason || 0),
    });
  } else {
    philosophyOvrBonus -= 4;
  }

  // Morale modifier on on-pitch performance
  if (currentMorale >= 85) philosophyOvrBonus += 1.0;
  else if (currentMorale < 45) philosophyOvrBonus -= 1.5;

  // Media pressure & siege mentality modifier
  if (currentPressureBoost !== 0) {
    philosophyOvrBonus += currentPressureBoost;
  }
  if (currentMediaPressure >= 80 && !state.pressureChoiceThisSeason) {
    philosophyOvrBonus -= 1.0;
  }

  const getLeagueAdvantage = (myTac: string, metaTac: string) => {
    const normalizeRps = (t: string) => (t === 'Catenaccio' || t === 'Defensive' ? 'Park the Bus' : t);
    const p = normalizeRps(myTac);
    const m = normalizeRps(metaTac);
    if (p === 'Tiki-Taka' && m === 'Park the Bus') return 1;
    if (p === 'Tiki-Taka' && m === 'Gegenpressing') return -1;
    if (p === 'Park the Bus' && m === 'Direct Counter') return 1;
    if (p === 'Park the Bus' && m === 'Tiki-Taka') return -1;
    if (p === 'Direct Counter' && m === 'Gegenpressing') return 1;
    if (p === 'Direct Counter' && m === 'Park the Bus') return -1;
    if (p === 'Gegenpressing' && m === 'Tiki-Taka') return 1;
    if (p === 'Gegenpressing' && m === 'Direct Counter') return -1;
    return 0;
  };

  const leagueMetaAdv = getLeagueAdvantage(
    currentTactic,
    (state as any).leagueMetaTactic || 'Total Football'
  );
  if (leagueMetaAdv === 1) philosophyOvrBonus += 2;
  if (leagueMetaAdv === -1) philosophyOvrBonus -= 2;

  if (tacticInfo.ovrBonusType === 'underdog' && currentOvr < league.avgOvr) {
    philosophyOvrBonus += 3;
  } else if (tacticInfo.ovrBonusType === 'dominance') {
    if (currentOvr > league.avgOvr) philosophyOvrBonus += 2;
    else if (currentOvr < 60) philosophyOvrBonus -= 1;
  } else if (tacticInfo.ovrBonusType === 'home') {
    philosophyOvrBonus += 1.5;
  } else if (tacticInfo.ovrBonusType === 'away') {
    philosophyOvrBonus += 1.5;
  }

  if (state.staleTactic && currentTactic === state.staleTactic) {
    const hasFacilityImmunity = (state.club?.medicalLevel || 1) >= 5 && (state.club?.academyLevel || 1) >= 5;
    philosophyOvrBonus -= hasFacilityImmunity ? 2 : 4;
  }

  // Rare 1-season stadium events: Ultra Strike neutralizes Ultras First +1 OVR; Legend Testimonial lifts +1 OVR
  philosophyOvrBonus += getRareStadiumEventOvrModifier(state);

  // Squad Age Cycle & Multi-Front Fixture Congestion (1:1 parity with computeMatchdayOvrBreakdown)
  if (typeof state.squadAvgAge === 'number') {
    philosophyOvrBonus += evaluateSquadAgeProfile(state.squadAvgAge).matchdayOvrMod;
    const activeFronts = 2 + (state.euroStatus ? 1 : 0);
    philosophyOvrBonus += evaluateFixtureCongestion({
      activeFronts,
      tactic: currentTactic,
      squadSize: state.club?.squadSize ?? 24,
      medicalLevel: state.club?.medicalLevel ?? 1,
      squadAvgAge: state.squadAvgAge,
      cmoLevel: state.executiveStaff?.cmoLevel ?? 0,
    }).ovrPenalty;
  }

  const effectiveOvrForSim = Math.min(100, currentOvr + philosophyOvrBonus);
  const ovrDiff = effectiveOvrForSim - league.avgOvr;

  // Dynamic Facility Milestone Level 5: Youth Academy Level 5 OR Medical Center Level 5
  // cushions/grants immunity from the "Target on the Back" consecutive-title complacency/fatigue penalty!
  const consecutiveTitles = state.consecutiveTitles || 0;
  const hasLevel5DynastyImmunity =
    (state.club?.academyLevel || 1) >= 5 || (state.club?.medicalLevel || 1) >= 5;
  const championTargetPenalty = hasLevel5DynastyImmunity
    ? 0
    : Math.min(2.0, consecutiveTitles * 0.35);

  const reqCap = getLeagueStadiumRequirement(seasonLeague, clubCountry);
  const userCap = state.club?.stadium || 2000;
  let stadiumPosImpact = 0;
  if (seasonLeague <= 3) {
    if (userCap < reqCap) {
      const deficitRatio = (reqCap - userCap) / reqCap;
      stadiumPosImpact =
        clubCountry === 'GER'
          ? deficitRatio * 3.8
          : clubCountry === 'ESP' || clubCountry === 'ITA' || clubCountry === 'FRA'
          ? deficitRatio * 2.8
          : clubCountry === 'POR'
          ? deficitRatio * 1.5
          : deficitRatio * 2.0;
    } else {
      const surplusRatio = Math.min(1.0, (userCap - reqCap) / reqCap);
      stadiumPosImpact =
        clubCountry === 'GER'
          ? -surplusRatio * 1.2
          : clubCountry === 'ESP' || clubCountry === 'ITA' || clubCountry === 'FRA'
          ? -surplusRatio * 0.8
          : clubCountry === 'POR'
          ? -surplusRatio * 0.4
          : -surplusRatio * 0.6;
    }
  }

  const randFloat = (min: number, max: number): number => min + Math.random() * (max - min);
  let variance =
    effectiveOvrForSim < 75 ? randFloat(-4.8, 4.8) : randFloat(-4.0, 4.0);
  if (currentOvr >= 90) {
    variance = randFloat(-1.5, 2.6);
  } else if (currentOvr >= 85) {
    variance = randFloat(-2.6, 3.4);
    if (Math.random() < 0.10) {
      variance += Math.random() < 0.5 ? -randFloat(1.0, 2.2) : randFloat(1.0, 2.2);
    }
  } else {
    // Occasional football breakout or slump season (surprise promotion push or injury-hit dip)
    const swingChance = effectiveOvrForSim < 75 ? 0.16 : 0.14;
    if (Math.random() < swingChance) {
      const mag = effectiveOvrForSim < 75 ? randFloat(2.0, 3.8) : randFloat(1.8, 3.2);
      variance += Math.random() < 0.5 ? -mag : mag;
    }
  }

  const coachStrength = state.currentCoach?.strength;
  const coachWeakness = state.currentCoach?.weakness;
  let coachPosModifier = 0;
  if (coachStrength === 'Cursed') coachPosModifier += 0.9;
  if (coachWeakness === 'Late Match Heartbreak') coachPosModifier += 1.2;
  if (coachWeakness === 'Fan Alienation') coachPosModifier += 0.6;
  const stadiumPolicyModifier =
    state.stadiumPolicy === 'ultras' && !shouldSuppressUltrasHomeEdge(state) ? -0.35 : 0;

  let rawPos =
    9.5 -
    ovrDiff * 0.46 +
    championTargetPenalty +
    stadiumPosImpact +
    variance +
    coachPosModifier +
    stadiumPolicyModifier;
  if (tacticInfo.ovrBonusType === 'catenaccio' && rawPos > 12) {
    rawPos -= 1.5;
  }

  if (predictedDeduction > 0) {
    rawPos += Math.floor(predictedDeduction / 2.5);
  }
  let approxPos = Math.max(1, Math.min(18, Math.round(rawPos)));
  if (clubCountry === 'POR' && seasonLeague === 1) {
    const isBigThree = ['Sporting', 'Benfica', 'Porto'].includes(state.club?.name || '');
    if (!isBigThree && currentOvr < 95 && approxPos === 1 && Math.random() < 0.90) {
      approxPos = 2;
    }
  }
  if (currentOvr >= 96 && Math.random() < 0.7) approxPos = 1;
  if (isCursed && currentOvr < 96) {
    if (seasonLeague === 1 && approxPos === 1 && Math.random() < 0.65) {
      approxPos = rand(2, 3);
    } else if (seasonLeague >= 2 && approxPos <= 2 && Math.random() < 0.65) {
      approxPos = 3;
    }
  }

  const { curve: seasonCurve } = buildSeasonArchetypeCurve(year, clubCountry, seasonLeague);
  const archetypeBasePts = seasonCurve[approxPos] ?? 45;
  const targetPts = Math.max(10, Math.min(94, archetypeBasePts + rand(-3, 3)));
  let totalWins = Math.min(34, Math.max(1, Math.floor(targetPts / 3)));
  let totalDraws = targetPts - totalWins * 3;
  if (totalDraws < 5 && totalWins > 2) {
    const convertWins = Math.max(0, Math.min(2, Math.floor((34 - (totalWins + totalDraws)) / 2)));
    totalWins -= convertWins;
    totalDraws += convertWins * 3;
  }
  if (totalWins + totalDraws > 34) {
    totalDraws = Math.max(0, 34 - totalWins);
  }
  let totalLosses = Math.max(0, 34 - totalWins - totalDraws);

  const isDefTactic =
    currentTactic === 'Defensive' ||
    currentTactic === 'Catenaccio' ||
    currentTactic === 'Park the Bus';
  const isAttackingTactic =
    currentTactic === 'Gegenpressing' || currentTactic === 'Total Football';

  // Align W/D/L profile with tactical identity while keeping points anchored to season performance:
  // - Defensive / Catenaccio grinds out more draws (0-0 / 1-1 / 1-0)
  // - Gegenpressing / Total Football plays more open, decisive end-to-end matches
  if (isDefTactic && totalWins >= 2 && totalLosses >= 2 && totalDraws <= 11) {
    const grindPairs = Math.min(2, Math.random() < 0.65 ? 2 : 1, Math.floor((totalWins - 1) / 2), Math.floor((totalLosses - 1) / 2));
    if (grindPairs > 0) {
      totalWins -= grindPairs;
      totalLosses -= grindPairs;
      totalDraws += grindPairs * 2;
    }
  } else if (isAttackingTactic && totalDraws >= 6) {
    const swingPairs = Math.min(1, Math.random() < 0.6 ? 1 : 0);
    if (swingPairs > 0) {
      totalDraws -= swingPairs * 2;
      totalWins += swingPairs;
      totalLosses += swingPairs;
    }
  }

  const baseGf = Math.round(
    74 - (approxPos - 1) * 2.55 + Math.max(-6, Math.min(28, ovrDiff * 0.78)) + rand(-6, 7)
  );
  const gfStyleMultiplier =
    currentTactic === 'Gegenpressing'
      ? 1.20
      : currentTactic === 'Total Football'
      ? 1.16
      : currentTactic === 'Direct Counter'
      ? 1.05
      : currentTactic === 'Tiki-Taka'
      ? 0.97
      : isDefTactic
      ? 0.78
      : 1.01;

  let gf = Math.round(baseGf * gfStyleMultiplier);
  // Allow rare 100+ GF landmark seasons when a dominant squad + attacking philosophy all click
  if (isAttackingTactic && approxPos <= 2 && ovrDiff >= 10 && Math.random() < 0.50) {
    gf += rand(5, 11);
  } else if (currentTactic === 'Tiki-Taka' && approxPos === 1 && ovrDiff >= 14 && Math.random() < 0.25) {
    gf += rand(4, 8);
  }
  if (coachStrength === 'Chaos Magnet') {
    gf += rand(3, 6);
  }
  const seasonGfCap = isAttackingTactic ? 128 : 122;
  gf = Math.max(isDefTactic ? 20 : 24, Math.min(seasonGfCap, gf));

  // Realistic Goals Against (34 matches): anchored to losses, draws, league position, squad dominance & tactic
  const rawGa =
    11 +
    (approxPos - 1) * 1.15 +
    totalLosses * 1.55 +
    totalDraws * 0.72 +
    totalWins * 0.35 -
    Math.max(-5, Math.min(6, ovrDiff * 0.4)) +
    rand(-4, 4);
  const gaStyleMultiplier = isDefTactic
    ? 0.70
    : currentTactic === 'Tiki-Taka'
    ? 0.84
    : currentTactic === 'Direct Counter'
    ? 0.92
    : currentTactic === 'Total Football'
    ? 1.05
    : currentTactic === 'Gegenpressing'
    ? 1.12
    : 1.01;
  let ga = Math.max(15, Math.min(88, Math.round(rawGa * gaStyleMultiplier)));

  // Dominant title contenders (e.g. 90+ OVR top-flight giants finishing top 2-4) maintain elite defensive numbers
  if (effectiveOvrForSim >= league.avgOvr + 6) {
    if (approxPos === 1) {
      ga = Math.min(ga, 32);
    } else if (approxPos === 2) {
      ga = Math.min(ga, 35);
    } else if (approxPos <= 4) {
      ga = Math.min(ga, 38);
    }
    ga = Math.max(15, totalLosses, ga);
  }

  // Enforce coherent goal difference relative to win/loss record and table position
  if (approxPos <= 4 && totalWins > totalLosses) {
    const minTopGd =
      approxPos <= 2 && effectiveOvrForSim >= league.avgOvr + 6
        ? Math.max(32, Math.round((totalWins - totalLosses) * 1.45))
        : Math.max(8, Math.round((totalWins - totalLosses) * 1.45));
    if (gf - ga < minTopGd) {
      if (effectiveOvrForSim >= league.avgOvr + 6) {
        const neededGf = Math.min(seasonGfCap, ga + minTopGd);
        gf = Math.max(gf, neededGf);
        if (gf - ga < minTopGd) {
          ga = Math.max(15, totalLosses, gf - minTopGd);
        }
      } else {
        ga = Math.max(15, gf - minTopGd);
      }
    }
  } else if (approxPos >= 14 && totalLosses > totalWins) {
    const minBottomDeficit = Math.max(6, Math.round((totalLosses - totalWins) * 1.25));
    if (ga - gf < minBottomDeficit) {
      ga = Math.min(ovrDiff <= -12 ? 105 : 88, gf + minBottomDeficit);
    }
  }
  const winMarginCap = ovrDiff >= 12 ? 6 : ovrDiff >= 6 ? 5 : 4;
  const lossMarginCap = ovrDiff <= -12 ? 6 : ovrDiff <= -6 ? 5 : 4;
  const minFeasibleGd = totalWins * 1 - totalLosses * lossMarginCap;
  const maxFeasibleGd = totalWins * winMarginCap - totalLosses * 1;
  if (gf - ga > maxFeasibleGd) {
    if (approxPos <= 2 && effectiveOvrForSim >= league.avgOvr + 6) {
      gf = Math.max(totalWins + totalDraws, Math.min(seasonGfCap, ga + maxFeasibleGd));
    } else {
      ga = Math.max(15, gf - maxFeasibleGd);
    }
  } else if (gf - ga < minFeasibleGd) {
    gf = Math.min(seasonGfCap, ga + minFeasibleGd);
  }

  // Arrange canonical 17 division opponents deterministically per season so derbies land cleanly mid-half (MD 4–14 & 21–31)
  const divisionOpponents = arrangeDivisionFixtureOrder(
    rawDivisionOpponents,
    state.club.name,
    clubCountry,
    state.currentRival,
    year
  );

  // Check if 1st Half outcomes (MD 1-17) are locked in existing state
  const candidateFirstHalf =
    existing?._meta?.firstHalfOutcomes && existing._meta.firstHalfOutcomes.length === 17
      ? existing._meta.firstHalfOutcomes
      : existing?.matchdaySchedule && existing.matchdaySchedule.length >= 17
      ? existing.matchdaySchedule.slice(0, 17)
      : existing?.schedule && existing.schedule.length >= 17
      ? existing.schedule.slice(0, 17)
      : undefined;
  const rawLockedFirstHalf =
    existing &&
    existing.year === year &&
    existing.tier === seasonLeague &&
    candidateFirstHalf &&
    candidateFirstHalf.length === 17
      ? candidateFirstHalf
      : undefined;
  const lockedFirstHalf = rawLockedFirstHalf
    ? healSyntheticScheduleOpponents(rawLockedFirstHalf, {
        clubsDb: safeDb,
        country: clubCountry,
        tier: seasonLeague,
        year,
        userClub: state.club,
        isModActive,
        rivalClub: state.currentRival,
      }).schedule
    : undefined;

  let schedule: MatchdayOutcome[] = [];

  if (lockedFirstHalf) {
    // Keep 1st Half (MD 1-17) 100% intact and dynamically compute 2nd Half (MD 18-34)
    const fhWins = lockedFirstHalf.filter((m) => m.result === 'W').length;
    const fhDraws = lockedFirstHalf.filter((m) => m.result === 'D').length;
    const fhLosses = lockedFirstHalf.filter((m) => m.result === 'L').length;
    const fhGf = lockedFirstHalf.reduce((s, m) => s + m.userGoals, 0);
    const fhGa = lockedFirstHalf.reduce((s, m) => s + m.oppGoals, 0);

    // Second half targets scaled from current OVR/morale/tactic with realistic swing
    const shTargetPts = Math.max(4, Math.min(51, Math.round(targetPts / 2) + rand(-3, 3)));
    let shWins = Math.min(17, Math.max(0, Math.floor(shTargetPts / 3)));
    let shDraws = shTargetPts - shWins * 3;
    if (shDraws < 2 && shWins > 1) {
      shWins -= 1;
      shDraws += 3;
    }
    if (shWins + shDraws > 17) shDraws = Math.max(0, 17 - shWins);
    const shLosses = Math.max(0, 17 - shWins - shDraws);

    const projectedFinalPts = lockedFirstHalf[16].runningPts + shWins * 3 + shDraws;

    let shGf = Math.max(shWins + shDraws, Math.round(gf / 2 + rand(-4, 4)));
    let shGa = Math.max(shLosses + Math.floor(shDraws * 0.5), Math.round(ga / 2 + rand(-4, 4)));

    // Keep combined (1st half + 2nd half) defensive & GD numbers realistic for dominant top-2 contenders
    const shMinGd = shWins * 1 - shLosses * lossMarginCap;
    const shMaxGd = shWins * winMarginCap - shLosses * 1;
    if (projectedFinalPts >= 68 && effectiveOvrForSim >= league.avgOvr + 6) {
      const eliteTotalGaCap = projectedFinalPts >= 76 ? 34 : 37;
      const maxAllowedShGa = Math.max(shLosses, eliteTotalGaCap - fhGa);
      shGa = Math.min(shGa, maxAllowedShGa);

      const eliteMinTotalGd = projectedFinalPts >= 76 ? 34 : 30;
      const neededShGf = (fhGa + shGa + eliteMinTotalGd) - fhGf;
      shGf = Math.max(shGf, neededShGf);
      shGf = Math.min(shGf, Math.min(isAttackingTactic && ovrDiff >= 12 ? 80 : 74, shGa + shMaxGd));
    }

    if (shGf - shGa > shMaxGd) {
      if (projectedFinalPts >= 68 && effectiveOvrForSim >= league.avgOvr + 6) {
        shGf = Math.max(shWins + shDraws, shGa + shMaxGd);
      } else {
        shGa = Math.max(shLosses, shGf - shMaxGd);
      }
    } else if (shGf - shGa < shMinGd) {
      shGf = Math.max(shWins, shGa + shMinGd);
    }

    const shOpponents = Array.from(
      { length: 17 },
      (_, idx) => divisionOpponents[idx % divisionOpponents.length] || divisionOpponents[0]
    );
    const shOutcomesPool = orderMatchdayOutcomesRealistically(
      [
        ...Array(shWins).fill('W'),
        ...Array(shDraws).fill('D'),
        ...Array(shLosses).fill('L'),
      ],
      shOpponents,
      effectiveOvrForSim,
      18
    );

    const shScores = buildExactFootballScorelines(shOutcomesPool, shGf, shGa, ovrDiff, currentTactic);

    let rPts = fhWins * 3 + fhDraws;
    let rW = fhWins;
    let rD = fhDraws;
    let rL = fhLosses;
    let rGf = fhGf;
    let rGa = fhGa;

    const secondHalfSchedule: MatchdayOutcome[] = shOutcomesPool.map((res, idx) => {
      const md = 18 + idx;
      const opp = divisionOpponents[idx % divisionOpponents.length] || divisionOpponents[0];
      const sc = shScores[idx] || { userGoals: 1, oppGoals: 1 };
      const ptsEarned: 3 | 1 | 0 = res === 'W' ? 3 : res === 'D' ? 1 : 0;
      rPts += ptsEarned;
      if (res === 'W') rW++;
      else if (res === 'D') rD++;
      else rL++;
      rGf += sc.userGoals;
      rGa += sc.oppGoals;

      const runningGd = rGf - rGa;
      const expectedPtsAtMd = (targetPts / 34) * md;
      const ptsDelta = rPts - expectedPtsAtMd;
      const runningPos =
        md === 34
          ? approxPos
          : Math.max(1, Math.min(18, Math.round(approxPos - ptsDelta * 0.45)));

      return {
        matchday: md,
        opponentId: opp.id,
        opponentName: opp.name,
        opponentLogo: isModActive ? opp.logo : undefined,
        opponentFallbackLogo: opp.fallbackLogo,
        opponentColor: opp.color || '38bdf8',
        opponentOvr: opp.baseOvr || league.avgOvr,
        isHome: md % 2 === 1,
        userGoals: sc.userGoals,
        oppGoals: sc.oppGoals,
        result: res,
        ptsEarned,
        runningPts: rPts,
        runningPoints: rPts,
        runningWins: rW,
        runningW: rW,
        runningDraws: rD,
        runningD: rD,
        runningLosses: rL,
        runningL: rL,
        runningGf: rGf,
        runningGa: rGa,
        runningGd,
        runningPos,
        runningPosition: runningPos,
        isUpsetWin: res === 'W' && (opp.baseOvr || league.avgOvr) > currentOvr + 1,
      };
    });

    schedule = [...lockedFirstHalf, ...secondHalfSchedule];
    totalWins = rW;
    totalDraws = rD;
    totalLosses = rL;
    gf = rGf;
    ga = rGa;
  } else {
    // Full 34-matchday schedule generation with authentic form waves & opponent-difficulty correlation
    const fullOpponents = Array.from(
      { length: 34 },
      (_, idx) => divisionOpponents[idx % divisionOpponents.length] || divisionOpponents[0]
    );
    const outcomesPool = orderMatchdayOutcomesRealistically(
      [
        ...Array(totalWins).fill('W'),
        ...Array(totalDraws).fill('D'),
        ...Array(totalLosses).fill('L'),
      ],
      fullOpponents,
      effectiveOvrForSim,
      1
    );

    const allScores = buildExactFootballScorelines(outcomesPool, gf, ga, ovrDiff, currentTactic);

    let rPts = 0;
    let rW = 0;
    let rD = 0;
    let rL = 0;
    let rGf = 0;
    let rGa = 0;

    schedule = outcomesPool.map((res, idx) => {
      const md = idx + 1;
      const opp = divisionOpponents[idx % divisionOpponents.length] || divisionOpponents[0];
      const sc = allScores[idx] || { userGoals: 1, oppGoals: 1 };
      const ptsEarned: 3 | 1 | 0 = res === 'W' ? 3 : res === 'D' ? 1 : 0;
      rPts += ptsEarned;
      if (res === 'W') rW++;
      else if (res === 'D') rD++;
      else rL++;
      rGf += sc.userGoals;
      rGa += sc.oppGoals;
      const runningGd = rGf - rGa;
      const expectedPtsAtMd = (targetPts / 34) * md;
      const ptsDelta = rPts - expectedPtsAtMd;
      const runningPos =
        md === 34
          ? approxPos
          : Math.max(1, Math.min(18, Math.round(approxPos - ptsDelta * 0.45)));

      return {
        matchday: md,
        opponentId: opp.id,
        opponentName: opp.name,
        opponentLogo: isModActive ? opp.logo : undefined,
        opponentFallbackLogo: opp.fallbackLogo,
        opponentColor: opp.color || '38bdf8',
        opponentOvr: opp.baseOvr || league.avgOvr,
        isHome: md % 2 === 1,
        userGoals: sc.userGoals,
        oppGoals: sc.oppGoals,
        result: res,
        ptsEarned,
        runningPts: rPts,
        runningPoints: rPts,
        runningWins: rW,
        runningW: rW,
        runningDraws: rD,
        runningD: rD,
        runningLosses: rL,
        runningL: rL,
        runningGf: rGf,
        runningGa: rGa,
        runningGd,
        runningPos,
        runningPosition: runningPos,
        isUpsetWin: res === 'W' && (opp.baseOvr || league.avgOvr) > currentOvr + 1,
      };
    });
    gf = rGf;
    ga = rGa;
  }

  const finalPts = totalWins * 3 + totalDraws;
  const netFinalPts = Math.max(0, finalPts - predictedDeduction);
  const finalGd = gf - ga;
  // Re-harmonize approxPos with netFinalPts using the division's active season archetype curve
  if (lockedFirstHalf) {
    approxPos = 18;
    for (let p = 1; p <= 18; p++) {
      if (netFinalPts >= (seasonCurve[p] ?? 16)) {
        approxPos = p;
        break;
      }
    }
    if (isCursed && currentOvr < 96) {
      if (seasonLeague === 1 && approxPos === 1 && Math.random() < 0.65) {
        approxPos = rand(2, 3);
      } else if (seasonLeague >= 2 && approxPos <= 2 && Math.random() < 0.65) {
        approxPos = 3;
      }
    }
    if (schedule.length > 0) {
      schedule[schedule.length - 1].runningPos = approxPos;
      schedule[schedule.length - 1].runningPosition = approxPos;
    }
  }

  const expectedSeasonAtt = calculateExpectedAttendance({
    club: state.club,
    tier: seasonLeague,
    year,
    ownership: state.ownership,
    stadiumPolicy: state.stadiumPolicy,
    activeRareStadiumEvent: state.activeRareStadiumEvent,
  });

  const applyDerbyAnnotation = (m: MatchdayOutcome, rawAttendance: number): MatchdayOutcome => {
    const isArchRival = isFixtureAgainstRival(m, state.currentRival);
    if (!isArchRival) {
      return { ...m, attendance: rawAttendance, isDerby: false, derbyName: undefined, derbyAttendanceBoostPct: undefined };
    }
    const derbyName =
      m.derbyName ||
      resolveDerbyName(
        state.club.name,
        m.opponentName,
        clubCountry,
        state.currentRival?.derbyName
      );
    if (rawAttendance <= 0 || state.activeRareStadiumEvent?.emptyAllStands) {
      return {
        ...m,
        attendance: 0,
        isDerby: true,
        derbyName,
        derbyAttendanceBoostPct: 0,
      };
    }
    const { boostedAttendance, boostPct } = computeDerbyAttendanceBoost({
      tier: seasonLeague,
      baseAttendance: rawAttendance,
      stadiumCapacity: currentStadium || 10000,
    });
    return {
      ...m,
      attendance: boostedAttendance,
      isDerby: true,
      derbyName,
      derbyAttendanceBoostPct: boostPct,
    };
  };

  if (lockedFirstHalf) {
    // Preserve locked 1st-half matchday attendances (backfilling if absent on legacy saves; preserve 0 during Stadium Ban)
    const isClosedDoors = Boolean(state.activeRareStadiumEvent?.emptyAllStands);
    const fhMissingAtt =
      !isClosedDoors &&
      lockedFirstHalf.some((m) => typeof m.attendance !== 'number' || m.attendance <= 0);
    const fhAttendances = fhMissingAtt
      ? buildFluctuatingMatchdayAttendances({
          fixtures: lockedFirstHalf,
          targetAvgAtt: existing?.expectedSeasonAtt || expectedSeasonAtt,
          stadiumCapacity: currentStadium || 10000,
          leagueAvgOvr: league.avgOvr,
          rivalClubId: state.currentRival?.id,
          seedYear: year,
        })
      : lockedFirstHalf.map((m) => m.attendance as number);

    const shSlice = schedule.slice(17);
    const shAttendances = buildFluctuatingMatchdayAttendances({
      fixtures: shSlice,
      targetAvgAtt: expectedSeasonAtt,
      stadiumCapacity: currentStadium || 10000,
      leagueAvgOvr: league.avgOvr,
      rivalClubId: state.currentRival?.id,
      seedYear: year + 100,
    });

    schedule = schedule.map((m, idx) => {
      if (idx < 17) {
        const isArchRival = isFixtureAgainstRival(m, state.currentRival);
        return {
          ...m,
          attendance: fhAttendances[idx],
          ...(isArchRival
            ? {
                isDerby: true,
                derbyName:
                  m.derbyName ||
                  resolveDerbyName(
                    state.club.name,
                    m.opponentName,
                    clubCountry,
                    state.currentRival?.derbyName
                  ),
                derbyAttendanceBoostPct: m.derbyAttendanceBoostPct,
              }
            : { isDerby: false, derbyName: undefined, derbyAttendanceBoostPct: undefined }),
        };
      }
      return applyDerbyAnnotation(m, shAttendances[idx - 17]);
    });
  } else {
    const fullAttendances = buildFluctuatingMatchdayAttendances({
      fixtures: schedule,
      targetAvgAtt: expectedSeasonAtt,
      stadiumCapacity: currentStadium || 10000,
      leagueAvgOvr: league.avgOvr,
      rivalClubId: state.currentRival?.id,
      seedYear: year,
    });
    schedule = schedule.map((m, idx) => applyDerbyAnnotation(m, fullAttendances[idx]));
  }

  const lockedFirstHalfAnchorPos =
    lockedFirstHalf && options?.lockFirstHalfFrom
      ? options.lockFirstHalfFrom._meta?.lockedFirstHalfAnchorPos ??
        options.lockFirstHalfFrom.pos ??
        options.lockFirstHalfFrom.approxPos
      : undefined;
  const lockedFirstHalfAnchorPts =
    lockedFirstHalf && options?.lockFirstHalfFrom
      ? options.lockFirstHalfFrom._meta?.lockedFirstHalfAnchorPts ?? options.lockFirstHalfFrom.pts
      : undefined;
  const lockedFirstHalfAnchorGd =
    lockedFirstHalf && options?.lockFirstHalfFrom
      ? options.lockFirstHalfFrom._meta?.lockedFirstHalfAnchorGd ?? options.lockFirstHalfFrom.gd
      : undefined;

  const draftPending: PendingSeasonState = {
    year,
    tier: seasonLeague,
    country: clubCountry,
    totalMatchdays: 34,
    dilemmaMatchday: 17,
    dilemmaChoice: options?.dilemmaChoice,
    approxPos,
    pos: approxPos,
    wins: totalWins,
    draws: totalDraws,
    losses: totalLosses,
    pts: finalPts,
    gf,
    ga,
    gd: finalGd,
    effectiveOvr: Math.round(effectiveOvrForSim),
    leagueAvgOvr: league.avgOvr,
    expectedSeasonAtt,
    schedule,
    matchdaySchedule: schedule,
    _meta: {
      ovrAtCalculation: currentOvr,
      moraleAtCalculation: currentMorale,
      tacticAtCalculation: currentTactic,
      lockedFirstHalfAnchorPos,
      lockedFirstHalfAnchorPts,
      lockedFirstHalfAnchorGd,
    },
  };

  // Single Source of Truth: stamp exact real-table runningPos/runningPosition for MD 1..34
  let synced = syncScheduleRunningPositions({
    year,
    country: clubCountry,
    tier: seasonLeague,
    totalMatchdays: 34,
    userClub: state.club,
    peers: divisionOpponents,
    pendingSeasonState: draftPending,
    rivalClub: state.currentRival,
    userPointsDeducted: predictedDeduction,
    isModActive,
  });

  // Reconcile draftPending.pos/approxPos with the true MD 34 table rank (critical when locked
  // 1st-half peer records cap how many points chasing peers can reach in the 2nd half)
  const syncedFinalPos =
    synced.schedule[synced.schedule.length - 1]?.runningPos ?? draftPending.pos;
  if (syncedFinalPos !== draftPending.pos) {
    draftPending.pos = syncedFinalPos;
    draftPending.approxPos = syncedFinalPos;
    synced = syncScheduleRunningPositions({
      year,
      country: clubCountry,
      tier: seasonLeague,
      totalMatchdays: 34,
      userClub: state.club,
      peers: divisionOpponents,
      pendingSeasonState: draftPending,
      rivalClub: state.currentRival,
      userPointsDeducted: predictedDeduction,
      isModActive,
    });
  }

  schedule = synced.schedule;
  const resolvedFinalPos =
    schedule[schedule.length - 1]?.runningPos ?? draftPending.pos;
  const firstHalfSlice = schedule.slice(0, 17);

  return {
    ...draftPending,
    pos: resolvedFinalPos,
    approxPos: resolvedFinalPos,
    schedule,
    matchdaySchedule: schedule,
    _meta: {
      firstHalfOutcomes: firstHalfSlice,
      firstHalfWins: firstHalfSlice.filter((m) => m.result === 'W').length,
      firstHalfDraws: firstHalfSlice.filter((m) => m.result === 'D').length,
      firstHalfLosses: firstHalfSlice.filter((m) => m.result === 'L').length,
      firstHalfPts: firstHalfSlice[16]?.runningPts || 0,
      firstHalfGf: firstHalfSlice[16]?.runningGf || 0,
      firstHalfGa: firstHalfSlice[16]?.runningGa || 0,
      ovrAtCalculation: currentOvr,
      moraleAtCalculation: currentMorale,
      tacticAtCalculation: currentTactic,
      coachIdAtCalculation: currentCoachId,
      coachStyleAtCalculation: currentCoachStyle,
      hasBounceAtCalculation: currentHasBounce,
      skillsKeyAtCalculation: currentSkillsKey,
      stadiumAtCalculation: currentStadium,
      stadiumPolicyAtCalculation: currentStadiumPolicy,
      rareStadiumEventIdAtCalculation: currentRareEventId,
      pressureBoostAtCalculation: currentPressureBoost,
      mediaPressureAtCalculation: currentMediaPressure,
      predictedPointsDeducted: predictedDeduction,
      cursedAtCalculation: isCursed,
      midPos: synced.midPos,
      midPts: synced.midPts,
      lockedFirstHalfAnchorPos,
      lockedFirstHalfAnchorPts,
      lockedFirstHalfAnchorGd,
    },
  };
}
