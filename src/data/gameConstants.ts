import { LeagueInfo, PhilosophyInfo, Club, ActiveRareStadiumEvent } from '../types';
import { formatMoneyWithCountry, getCountryCurrency, setGlobalCurrencyCountry, getGlobalCurrencyCountry, registerCustomModCurrencies } from '../utils/currencyHelpers';
import { REAL_INTL_CUP_URLS, REAL_DOMESTIC_CUP_URLS, REAL_SUPERCUP_URLS } from '../utils/competitionLogos';
import { isRealModActiveFlag } from '../utils/safeStoragePolyfill';
import { getCatchmentAttendanceModifier } from '../engine/catchmentEngine';
import {
  calculateOverdraftInterest,
  calculateTreasuryYieldK,
  computeShareholderDividendK,
  getCorporateTaxRatePct,
  getPublicFloatRatio,
} from '../engine/financialHealthEngine';
import { getCampusUpgradeEffects } from '../engine/campusUpgrades';
import { applyRareStadiumEventAttendance, getRareStadiumEventGateMultiplier } from '../engine/rareStadiumEventEngine';
import {
  type FanCultureInvestmentLevel,
  getFanCultureInvestmentCostK,
  getFanCultureInvestmentProfile,
} from '../engine/fanCultureInvestment';
import { getScrLimitPct } from '../utils/regionHelpers';

export { getCountryCurrency, setGlobalCurrencyCountry, getGlobalCurrencyCountry, registerCustomModCurrencies };

export const MAX_SEASONS = 35;


export const COUNTRY_LEAGUES: Record<string, Record<number, LeagueInfo>> = {
  GER: {
    1: { name: "1. Bundesliga", tag: "GER 1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 81, ticket: 44, tvPrize: 14000, wages: 39500, attBase: 38000, stadBase: 89000 },
    2: { name: "2. Bundesliga", tag: "GER 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 71, ticket: 22, tvPrize: 3500, wages: 12000, attBase: 20000, stadBase: 40000 },
    3: { name: "3. Liga", tag: "3. LIGA", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 62, ticket: 18, tvPrize: 800, wages: 4150, attBase: 8500, stadBase: 27000 },
    4: { name: "Regionalliga", tag: "REG", css: "bg-orange-500/20 text-orange-400 border border-orange-500/30", avgOvr: 54, ticket: 12, tvPrize: 120, wages: 820, attBase: 2200, stadBase: 13000 },
    5: { name: "Oberliga", tag: "OBER", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 46, ticket: 9, tvPrize: 20, wages: 240, attBase: 800, stadBase: 3200 },
    6: { name: "Verbandsliga", tag: "VERB", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 39, ticket: 7, tvPrize: 8, wages: 120, attBase: 500, stadBase: 1800 },
    7: { name: "Landesliga", tag: "LAND", css: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30", avgOvr: 32, ticket: 6, tvPrize: 4, wages: 70, attBase: 350, stadBase: 1200 },
    8: { name: "Landesklasse", tag: "L-KLA", css: "bg-yellow-600/20 text-yellow-500 border border-yellow-600/30", avgOvr: 25, ticket: 5, tvPrize: 2, wages: 40, attBase: 200, stadBase: 800 },
    9: { name: "Bezirksliga", tag: "BEZ", css: "bg-yellow-700/20 text-yellow-600 border border-yellow-700/30", avgOvr: 19, ticket: 4, tvPrize: 1, wages: 20, attBase: 120, stadBase: 500 },
    10: { name: "Kreisliga", tag: "KREIS", css: "bg-yellow-800/20 text-yellow-700 border border-yellow-800/30", avgOvr: 12, ticket: 3, tvPrize: 0, wages: 8, attBase: 70, stadBase: 250 },
    11: { name: "Kreisliga A", tag: "KREIS A", css: "bg-yellow-900/20 text-yellow-800 border border-yellow-900/30", avgOvr: 6, ticket: 2, tvPrize: 0, wages: 3, attBase: 30, stadBase: 100 }
  },
  POR: {
    1: { name: "Primeira Liga", tag: "LIGA PT", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 77, ticket: 35, tvPrize: 12000, wages: 24000, attBase: 11000, stadBase: 50000 },
    2: { name: "Liga Portugal 2", tag: "LIGA 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 66, ticket: 18, tvPrize: 2800, wages: 4800, attBase: 2800, stadBase: 12000 },
    3: { name: "Liga 3", tag: "LIGA 3", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 52, ticket: 12, tvPrize: 700, wages: 1150, attBase: 1500, stadBase: 6000 },
    4: { name: "Campeonato de Portugal", tag: "CdP", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 36, ticket: 10, tvPrize: 100, wages: 380, attBase: 900, stadBase: 4000 },
    5: { name: "Ligas Distritais (1)", tag: "DIST", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 20, ticket: 7, tvPrize: 25, wages: 120, attBase: 500, stadBase: 2000 },
    6: { name: "Ligas Distritais (2)", tag: "INATEL", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 12, ticket: 5, tvPrize: 10, wages: 80, attBase: 300, stadBase: 1500 }
  },
  ESP: {
    1: { name: "La Liga", tag: "LA LIGA", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 81, ticket: 45, tvPrize: 14000, wages: 30000, attBase: 28000, stadBase: 70000 },
    2: { name: "Segunda División", tag: "LIGA 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 69, ticket: 22, tvPrize: 3200, wages: 8100, attBase: 12000, stadBase: 25000 },
    3: { name: "Primera Federación", tag: "1. FED", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 60, ticket: 15, tvPrize: 750, wages: 2100, attBase: 4500, stadBase: 12000 },
    4: { name: "Segunda Federación", tag: "2. FED", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 48, ticket: 12, tvPrize: 110, wages: 780, attBase: 1800, stadBase: 6000 },
    5: { name: "Tercera Federación", tag: "3. FED", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 36, ticket: 8, tvPrize: 28, wages: 230, attBase: 800, stadBase: 3000 },
    6: { name: "Divisiones Regionales", tag: "REG", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 24, ticket: 5, tvPrize: 15, wages: 100, attBase: 400, stadBase: 1500 }
  },
  ENG: {
    1: { name: "English Premier Div", tag: "PL", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 82, ticket: 78, tvPrize: 28600, wages: 72000, attBase: 38000, stadBase: 85000 },
    2: { name: "English Championship", tag: "CHAMP", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 72, ticket: 34, tvPrize: 6400, wages: 23500, attBase: 21000, stadBase: 42000 },
    3: { name: "English League One", tag: "L1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 62, ticket: 20, tvPrize: 1850, wages: 7400, attBase: 9200, stadBase: 25000 },
    4: { name: "English League Two", tag: "L2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 51, ticket: 21, tvPrize: 585, wages: 2080, attBase: 4200, stadBase: 12000 },
    5: { name: "National Premier", tag: "NAT L", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 40, ticket: 18, tvPrize: 195, wages: 910, attBase: 2200, stadBase: 8000 },
    6: { name: "National North/South", tag: "NAT N/S", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 30, ticket: 12, tvPrize: 80, wages: 400, attBase: 1000, stadBase: 4000 },
    7: { name: "Regional Premier", tag: "REG PREM", css: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30", avgOvr: 20, ticket: 8, tvPrize: 30, wages: 200, attBase: 500, stadBase: 2000 }
  },
  ITA: {
    1: { name: "Serie A", tag: "SERIE A", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 81, ticket: 45, tvPrize: 14000, wages: 37500, attBase: 27000, stadBase: 65000 },
    2: { name: "Serie B", tag: "SERIE B", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 69, ticket: 22, tvPrize: 3200, wages: 8000, attBase: 11000, stadBase: 22000 },
    3: { name: "Serie C", tag: "SERIE C", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 60, ticket: 15, tvPrize: 750, wages: 2650, attBase: 4200, stadBase: 10000 },
    4: { name: "Serie D", tag: "SERIE D", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 48, ticket: 12, tvPrize: 110, wages: 780, attBase: 1800, stadBase: 5000 },
    5: { name: "Eccellenza", tag: "ECC", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 36, ticket: 8, tvPrize: 28, wages: 170, attBase: 750, stadBase: 2500 },
    6: { name: "Promozione", tag: "PROM", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 24, ticket: 5, tvPrize: 10, wages: 100, attBase: 350, stadBase: 1500 }
  },
  FRA: {
    1: { name: "Ligue 1", tag: "LIGUE 1", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 80, ticket: 42, tvPrize: 13000, wages: 28000, attBase: 26000, stadBase: 50000 },
    2: { name: "Ligue 2", tag: "LIGUE 2", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 71, ticket: 20, tvPrize: 3000, wages: 5500, attBase: 9500, stadBase: 18000 },
    3: { name: "National 1", tag: "NAT", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 59, ticket: 14, tvPrize: 700, wages: 1800, attBase: 3500, stadBase: 8000 },
    4: { name: "National 2", tag: "NAT 2", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 45, ticket: 10, tvPrize: 100, wages: 520, attBase: 1200, stadBase: 4000 },
    5: { name: "National 3", tag: "NAT 3", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 30, ticket: 7, tvPrize: 25, wages: 155, attBase: 500, stadBase: 2000 }
  },
  ECU: {
    1: { name: "Liga Pro Serie A", tag: "ECU 1", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 71, ticket: 12, tvPrize: 2500, wages: 4400, attBase: 9500, stadBase: 35000 },
    2: { name: "Liga Pro Serie B", tag: "ECU 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 64, ticket: 6, tvPrize: 400, wages: 1200, attBase: 2200, stadBase: 12000 }
  },
  USA: {
    1: { name: "Major League Soccer", tag: "MLS", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 73, ticket: 45, tvPrize: 10500, wages: 23500, attBase: 22000, stadBase: 45000 },
    2: { name: "USL Championship", tag: "USLC", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 64, ticket: 22, tvPrize: 2400, wages: 4800, attBase: 5600, stadBase: 15000 },
    3: { name: "USL League One", tag: "USL1", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 53, ticket: 15, tvPrize: 700, wages: 1750, attBase: 2800, stadBase: 8000 },
    4: { name: "USL League Two", tag: "USL2", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 42, ticket: 10, tvPrize: 0, wages: 120, attBase: 1200, stadBase: 5000 },
    5: { name: "NPSL", tag: "NPSL", css: "bg-pink-500/20 text-pink-400 border border-pink-500/30", avgOvr: 30, ticket: 5, tvPrize: 0, wages: 30, attBase: 500, stadBase: 2500 }
  },
  SCO: {
    1: { name: "Scottish Premiership", tag: "PREM", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 69, ticket: 25, tvPrize: 5000, wages: 9200, attBase: 15000, stadBase: 35000 },
    2: { name: "Scottish Championship", tag: "CHAMP", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 60, ticket: 12, tvPrize: 1000, wages: 1800, attBase: 4000, stadBase: 10000 }
  },
  WAL: {
    1: { name: "Cymru Premier", tag: "CYM", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 55, ticket: 10, tvPrize: 560, wages: 560, attBase: 900, stadBase: 3500 },
    2: { name: "Cymru North / South", tag: "CYM 2", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 50, ticket: 6, tvPrize: 90, wages: 180, attBase: 320, stadBase: 1800 }
  },
  BRA: {
    1: { name: "Brasileirão Série A", tag: "SERIE A", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 76, ticket: 15, tvPrize: 8000, wages: 18000, attBase: 26000, stadBase: 60000 },
    2: { name: "Brasileirão Série B", tag: "SERIE B", css: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30", avgOvr: 68, ticket: 8, tvPrize: 2000, wages: 5000, attBase: 8500, stadBase: 25000 }
  },
  POL: {
    1: { name: "Ekstraklasa", tag: "POL1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 68, ticket: 15, tvPrize: 3000, wages: 6200, attBase: 10000, stadBase: 25000 },
    2: { name: "I Liga", tag: "POL2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 58, ticket: 10, tvPrize: 800, wages: 1500, attBase: 4500, stadBase: 12000 },
    3: { name: "II Liga", tag: "POL3", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 46, ticket: 7, tvPrize: 250, wages: 600, attBase: 2000, stadBase: 6000 },
    4: { name: "III Liga", tag: "POL4", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 33, ticket: 5, tvPrize: 60, wages: 200, attBase: 900, stadBase: 3000 },
    5: { name: "IV Liga", tag: "POL5", css: "bg-purple-500/20 text-purple-400 border border-purple-500/30", avgOvr: 20, ticket: 4, tvPrize: 15, wages: 55, attBase: 400, stadBase: 1500 }
  },
  AUT: {
    1: { name: "Austrian Bundesliga", tag: "BUND", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 70, ticket: 20, tvPrize: 4000, wages: 8000, attBase: 12000, stadBase: 25000 },
    2: { name: "2. Liga", tag: "2. LIGA", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 61, ticket: 11, tvPrize: 750, wages: 1450, attBase: 2800, stadBase: 10000 }
  },
  SUI: {
    1: { name: "Swiss Super League", tag: "SUPER", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 70, ticket: 25, tvPrize: 5000, wages: 11200, attBase: 15000, stadBase: 30000 },
    2: { name: "Challenge League", tag: "CHALL", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 61, ticket: 13, tvPrize: 900, wages: 1650, attBase: 3400, stadBase: 12000 }
  },
  AUS: {
    1: { name: "A-League", tag: "A-L", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 66, ticket: 20, tvPrize: 3000, wages: 4600, attBase: 9200, stadBase: 25000 },
    2: { name: "Australian Championship", tag: "AUS 2", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 59, ticket: 11, tvPrize: 500, wages: 1050, attBase: 2200, stadBase: 10000 }
  },
  ARG: {
    1: { name: "Primera División", tag: "PRIM", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 75, ticket: 12, tvPrize: 6000, wages: 14000, attBase: 25000, stadBase: 65000 },
    2: { name: "Primera Nacional", tag: "PRIM N", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 67, ticket: 5, tvPrize: 1000, wages: 1900, attBase: 6800, stadBase: 20000 }
  },
  JPN: {
    1: { name: "J1 League", tag: "J1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 72, ticket: 22, tvPrize: 6000, wages: 13800, attBase: 19500, stadBase: 40000 },
    2: { name: "J2 League", tag: "J2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 64, ticket: 10, tvPrize: 1500, wages: 4000, attBase: 6400, stadBase: 20000 }
  },
  COL: {
    1: { name: "Categoría Primera A", tag: "LIGA", css: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30", avgOvr: 71, ticket: 10, tvPrize: 3000, wages: 6000, attBase: 14000, stadBase: 40000 },
    2: { name: "Categoría Primera B", tag: "PRI B", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 62, ticket: 6, tvPrize: 520, wages: 1050, attBase: 3200, stadBase: 14000 }
  },
  MEX: {
    1: { name: "Liga MX", tag: "MEX1", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 73, ticket: 18, tvPrize: 7000, wages: 15000, attBase: 22500, stadBase: 50000 },
    2: { name: "Liga de Expansión MX", tag: "MEX2", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 65, ticket: 9, tvPrize: 1300, wages: 2800, attBase: 5600, stadBase: 20000 }
  },
  CAN: {
    1: { name: "Canadian Premier League", tag: "CPL", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 60, ticket: 12, tvPrize: 1000, wages: 1800, attBase: 5000, stadBase: 15000 },
    2: { name: "League1 Canada", tag: "L1CA", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 55, ticket: 7, tvPrize: 180, wages: 340, attBase: 1400, stadBase: 6000 }
  },
  TUR: {
    1: { name: "Süper Lig", tag: "SÜPER", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 74, ticket: 24, tvPrize: 4500, wages: 12200, attBase: 13000, stadBase: 35000 },
    2: { name: "1. Lig", tag: "1. LIG", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 66, ticket: 12, tvPrize: 600, wages: 1950, attBase: 3500, stadBase: 15000 },
    3: { name: "2. Lig", tag: "2. LIG", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 57, ticket: 6, tvPrize: 80, wages: 640, attBase: 1300, stadBase: 6000 }
  },
  IND: {
    1: { name: "Indian Super League", tag: "ISL", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 61, ticket: 10, tvPrize: 1200, wages: 2500, attBase: 9500, stadBase: 35000 },
    2: { name: "I-League", tag: "I-LIG", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 54, ticket: 5, tvPrize: 200, wages: 350, attBase: 2400, stadBase: 12000 }
  },
  SVK: {
    1: { name: "Niké Liga", tag: "SVK 1", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 66, ticket: 14, tvPrize: 2200, wages: 4200, attBase: 6500, stadBase: 18000 },
    2: { name: "2. Liga", tag: "SVK 2", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 58, ticket: 8, tvPrize: 400, wages: 650, attBase: 1800, stadBase: 6000 }
  },
  PER: {
    1: { name: "Liga 1 Perú", tag: "PER 1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 68, ticket: 12, tvPrize: 2600, wages: 4500, attBase: 10500, stadBase: 35000 },
    2: { name: "Liga 2 Perú", tag: "PER 2", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 60, ticket: 6, tvPrize: 450, wages: 850, attBase: 2200, stadBase: 12000 }
  },
  DEN: {
    1: { name: "Superligaen", tag: "SUPER", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 70, ticket: 22, tvPrize: 4000, wages: 8500, attBase: 11000, stadBase: 26000 },
    2: { name: "1. Division", tag: "1. DIV", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 61, ticket: 12, tvPrize: 800, wages: 1500, attBase: 3500, stadBase: 10000 }
  },
  NOR: {
    1: { name: "Eliteserien", tag: "ELITE", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 69, ticket: 20, tvPrize: 3800, wages: 7500, attBase: 9500, stadBase: 22000 },
    2: { name: "1. Divisjon", tag: "1. DIV", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 61, ticket: 11, tvPrize: 700, wages: 1300, attBase: 2500, stadBase: 8000 }
  },
  SWE: {
    1: { name: "Allsvenskan", tag: "ALLSV", css: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30", avgOvr: 68, ticket: 20, tvPrize: 3800, wages: 7500, attBase: 12000, stadBase: 30000 },
    2: { name: "Superettan", tag: "SUPER", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 60, ticket: 11, tvPrize: 700, wages: 1300, attBase: 3000, stadBase: 9000 }
  },
  IDN: {
    1: { name: "Liga 1 Indonesia", tag: "LIGA 1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 63, ticket: 8, tvPrize: 1000, wages: 2200, attBase: 10000, stadBase: 35000 },
    2: { name: "Liga 2 Indonesia", tag: "LIGA 2", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 55, ticket: 4, tvPrize: 180, wages: 420, attBase: 3100, stadBase: 12000 }
  },
  KOR: {
    1: { name: "K League 1", tag: "K1", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 71, ticket: 18, tvPrize: 4500, wages: 9000, attBase: 11000, stadBase: 40000 },
    2: { name: "K League 2", tag: "K2", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 63, ticket: 10, tvPrize: 900, wages: 1600, attBase: 3400, stadBase: 18000 }
  },
  BOL: {
    1: { name: "División Profesional", tag: "BOL 1", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 66, ticket: 8, tvPrize: 1500, wages: 2800, attBase: 8500, stadBase: 25000 },
    2: { name: "Copa Simón Bolívar", tag: "BOL 2", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 56, ticket: 4, tvPrize: 240, wages: 520, attBase: 2100, stadBase: 10000 }
  },
  PAR: {
    1: { name: "Primera División de Paraguay", tag: "PAR 1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 69, ticket: 10, tvPrize: 2200, wages: 4000, attBase: 8000, stadBase: 30000 },
    2: { name: "División Intermedia", tag: "PAR 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 59, ticket: 5, tvPrize: 360, wages: 750, attBase: 2000, stadBase: 10000 }
  },
  CHI: {
    1: { name: "Primera División de Chile", tag: "CHI 1", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 70, ticket: 14, tvPrize: 3200, wages: 6000, attBase: 9500, stadBase: 35000 },
    2: { name: "Primera B de Chile", tag: "CHI 2", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 61, ticket: 7, tvPrize: 500, wages: 950, attBase: 2500, stadBase: 12000 }
  },
  CRO: {
    1: { name: "SuperSport HNL", tag: "HNL", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 69, ticket: 16, tvPrize: 3000, wages: 6000, attBase: 8500, stadBase: 25000 },
    2: { name: "Prva NL", tag: "1. NL", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 59, ticket: 8, tvPrize: 450, wages: 800, attBase: 1800, stadBase: 8000 }
  },
  GRE: {
    1: { name: "Super League Greece", tag: "SLG", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 70, ticket: 20, tvPrize: 4200, wages: 8500, attBase: 12000, stadBase: 32000 },
    2: { name: "Super League 2", tag: "SL2", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 60, ticket: 9, tvPrize: 600, wages: 1100, attBase: 2500, stadBase: 10000 }
  },
  NED: {
    1: { name: "Eredivisie", tag: "ERE", css: "bg-orange-500/20 text-orange-400 border border-orange-500/30", avgOvr: 76, ticket: 28, tvPrize: 7500, wages: 18500, attBase: 19500, stadBase: 48000 },
    2: { name: "Keuken Kampioen Divisie", tag: "KKD", css: "bg-blue-500/20 text-blue-400 border border-blue-500/30", avgOvr: 67, ticket: 11, tvPrize: 650, wages: 2100, attBase: 5500, stadBase: 14000 },
    3: { name: "Tweede Divisie", tag: "2E DIV", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 59, ticket: 8, tvPrize: 110, wages: 500, attBase: 1800, stadBase: 5000 }
  },
  BEL: {
    1: { name: "Jupiler Pro League", tag: "JPL", css: "bg-red-500/20 text-red-400 border border-red-500/30", avgOvr: 75, ticket: 26, tvPrize: 6500, wages: 14500, attBase: 14000, stadBase: 30000 },
    2: { name: "Challenger Pro League", tag: "CPL", css: "bg-amber-500/20 text-amber-400 border border-amber-500/30", avgOvr: 66, ticket: 10, tvPrize: 500, wages: 1650, attBase: 4200, stadBase: 12000 },
    3: { name: "1ste Nationale", tag: "1E NAT", css: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", avgOvr: 58, ticket: 7, tvPrize: 90, wages: 420, attBase: 1400, stadBase: 4500 }
  }
};

export const LEAGUES: Record<number, LeagueInfo> = COUNTRY_LEAGUES.GER;

export const normalizeCountryCode = (country?: string): string => {
  if (!country) return 'GER';
  const c = country.trim().toUpperCase();
  const map: Record<string, string> = {
    'JAPAN': 'JPN',
    'GERMANY': 'GER',
    'DEUTSCHLAND': 'GER',
    'ENGLAND': 'ENG',
    'UNITED KINGDOM': 'ENG',
    'UK': 'ENG',
    'SPAIN': 'ESP',
    'ESPANA': 'ESP',
    'ESPAÑA': 'ESP',
    'ITALY': 'ITA',
    'ITALIA': 'ITA',
    'FRANCE': 'FRA',
    'PORTUGAL': 'POR',
    'SCOTLAND': 'SCO',
    'WALES': 'WAL',
    'BRAZIL': 'BRA',
    'BRASIL': 'BRA',
    'POLAND': 'POL',
    'POLSKA': 'POL',
    'AUSTRIA': 'AUT',
    'ÖSTERREICH': 'AUT',
    'OESTERREICH': 'AUT',
    'SWITZERLAND': 'SUI',
    'SCHWEIZ': 'SUI',
    'SUISSE': 'SUI',
    'SVIZZERA': 'SUI',
    'AUSTRALIA': 'AUS',
    'ARGENTINA': 'ARG',
    'COLOMBIA': 'COL',
    'MEXICO': 'MEX',
    'MÉXICO': 'MEX',
    'CANADA': 'CAN',
    'TURKEY': 'TUR',
    'TÜRKIYE': 'TUR',
    'TURKIYE': 'TUR',
    'ECUADOR': 'ECU',
    'UNITED STATES': 'USA',
    'UNITED STATES OF AMERICA': 'USA',
    'US': 'USA',
    'INDIA': 'IND',
    'BHARAT': 'IND',
    'SLOVAKIA': 'SVK',
    'SLOVAK REPUBLIC': 'SVK',
    'SLOVENSKO': 'SVK',
    'PERU': 'PER',
    'PERÚ': 'PER',
    'SOUTH KOREA': 'KOR',
    'KOREA': 'KOR',
    'KOREA REPUBLIC': 'KOR',
    'REPUBLIC OF KOREA': 'KOR',
    'KOREA, SOUTH': 'KOR',
    'SOUTH-KOREA': 'KOR',
    'BOLIVIA': 'BOL',
    'PARAGUAY': 'PAR',
    'CHILE': 'CHI',
    'CROATIA': 'CRO',
    'HRVATSKA': 'CRO',
    'GREECE': 'GRE',
    'HELLAS': 'GRE',
    'HELLENIC REPUBLIC': 'GRE',
    'DENMARK': 'DEN',
    'DANMARK': 'DEN',
    'NORWAY': 'NOR',
    'NORGE': 'NOR',
    'SWEDEN': 'SWE',
    'SVERIGE': 'SWE',
    'INDONESIA': 'IDN',
    'NETHERLANDS': 'NED',
    'THE NETHERLANDS': 'NED',
    'HOLLAND': 'NED',
    'NEDERLAND': 'NED',
    'BELGIUM': 'BEL',
    'BELGIE': 'BEL',
    'BELGIË': 'BEL',
    'BELGIQUE': 'BEL',
  };
  return map[c] || c;
};

const BASE_MAX_TIERS: Record<string, number> = {
  GER: 11,
  ENG: 7,
  ESP: 6,
  ITA: 6,
  FRA: 5,
  POR: 6,
  USA: 5,
  ECU: 2,
  SCO: 2,
  WAL: 1,
  BRA: 2,
  POL: 5,
  AUT: 1,
  SUI: 1,
  AUS: 1,
  ARG: 2,
  JPN: 2,
  COL: 1,
  MEX: 1,
  CAN: 1,
  TUR: 3,
  DEN: 2,
  NOR: 2,
  SWE: 2,
  IDN: 1,
  IND: 1,
  SVK: 1,
  PER: 1,
  KOR: 2,
  BOL: 1,
  PAR: 1,
  CHI: 1,
  CRO: 1,
  GRE: 1,
  NED: 3,
  BEL: 3
};

export const getMaxTier = (country: string = 'GER', customOrClubs?: number | Club[] | { tier?: number; country?: string }[]): number => {
  const code = normalizeCountryCode(country);
  if (typeof customOrClubs === 'number') {
    return Math.max(1, customOrClubs);
  }
  if (Array.isArray(customOrClubs)) {
    let maxFound = 0;
    for (let i = 0; i < customOrClubs.length; i++) {
      const c = customOrClubs[i];
      if (normalizeCountryCode(c.country || 'GER') === code) {
        const t = Number(c.tier) || 1;
        if (t > maxFound) maxFound = t;
      }
    }
    if (maxFound > 0) return maxFound;
  }
  if (code === 'POL') {
    return isRealModActiveFlag() ? 5 : 1;
  }
  if (code === 'AUT' || code === 'SUI' || code === 'CRO' || code === 'SVK' || code === 'GRE') {
    return isRealModActiveFlag() ? 2 : 1;
  }
  return BASE_MAX_TIERS[code] || 1;
};

export const REAL_LEAGUE_NAMES: Record<string, Record<number, string>> = {
  ENG: {
    1: 'Premier League',
    2: 'EFL Championship',
    3: 'EFL League One',
    4: 'EFL League Two',
    5: 'National League',
    6: 'National League North/South',
    7: 'Regional Premier Divisions',
  },
  ESP: {
    1: 'LaLiga',
    2: 'LaLiga Hypermotion',
  },
  GER: {
    1: 'Bundesliga',
  },
  POR: {
    1: 'Liga Portugal',
  },
  ECU: {
    1: 'LigaPro Serie A',
    2: 'LigaPro Serie B',
  },
  ARG: {
    1: 'Liga Profesional',
  },
  AUS: {
    1: 'A-League Men',
  },
};

const REAL_LEAGUE_TEXT_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bEnglish Premier Div\b/gi, 'Premier League'],
  [/\bEnglish Championship\b/gi, 'EFL Championship'],
  [/\bEnglish League One\b/gi, 'EFL League One'],
  [/\bEnglish League Two\b/gi, 'EFL League Two'],
  [/\bNational North\/South\b/gi, 'National League North/South'],
  [/\bNational Premier\b/gi, 'National League'],
  [/\bRegional Premier\b(?!\s+Divisions)/gi, 'Regional Premier Divisions'],
  [/\b1\. Bundesliga\b/gi, 'Bundesliga'],
  [/\bPrimeira Liga\b/gi, 'Liga Portugal'],
  [/\bLa Liga\b/gi, 'LaLiga'],
  [/\bSegunda Divisi[oó]n\b/gi, 'LaLiga Hypermotion'],
  [/\bLiga Pro Serie A\b/gi, 'LigaPro Serie A'],
  [/\bLiga Pro Serie B\b/gi, 'LigaPro Serie B'],
  [/\bPrimera Divisi[oó]n\b(?!\s+de\s+(?:Paraguay|Chile))/gi, 'Liga Profesional'],
  [/\bA-League\b(?!\s+Men)/gi, 'A-League Men'],
];

/**
 * Remaps persisted generic/unlicensed league names (e.g. from saved history or trophy entries)
 * to authentic real-world names when the Real-Name Mod is active.
 */
export const localizeLeagueNameForMod = (
  rawName?: string,
  isModActive: boolean = isRealModActiveFlag()
): string => {
  if (!rawName) return '';
  if (!isModActive) return rawName;
  let result = rawName;
  for (const [pattern, replacement] of REAL_LEAGUE_TEXT_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
};

export const getLeagueInfo = (
  tier: number,
  country: string = 'GER',
  customName?: string,
  isModActive: boolean = isRealModActiveFlag()
): LeagueInfo => {
  const code = normalizeCountryCode(country);
  const safeCustomName = typeof customName === 'string' && customName.trim().length > 0 ? customName : undefined;
  // Strictly prevent phantom tiers in countries with static pyramids (e.g. Japan only has Tier 1 and 2)
  if (code === 'JPN' && tier > 2) {
    return COUNTRY_LEAGUES.JPN[2];
  }
  const countryLeagues = COUNTRY_LEAGUES[code];
  const modLeagueName = isModActive ? REAL_LEAGUE_NAMES[code]?.[tier] : undefined;
  
  // 1. If explicit league exists in static dictionary, return it (applying Real-Name Mod override when active)
  if (countryLeagues && countryLeagues[tier]) {
    const baseInfo = countryLeagues[tier];
    const resolvedName = safeCustomName
      ? localizeLeagueNameForMod(safeCustomName, isModActive)
      : (modLeagueName || baseInfo.name);
    if (resolvedName === baseInfo.name) return baseInfo;
    return {
      ...baseInfo,
      name: resolvedName
    };
  }

  // Pyramid attendance & stadium decay curve for custom/mod tiers beyond static definitions
  const attTierCurve = [1, 1, 0.34, 0.14, 0.06, 0.025, 0.014, 0.009, 0.0055, 0.0032, 0.0018, 0.001];
  const attCurveMult = attTierCurve[Math.min(Math.max(1, tier), attTierCurve.length - 1)] ?? Math.pow(0.55, Math.max(0, tier - 1));
  const minFallbackAtt = tier >= 9 ? 30 : tier >= 7 ? 120 : 200;
  const minFallbackStad = tier >= 9 ? 250 : tier >= 7 ? 800 : 1000;

  // 2. If country has static dictionary but tier is beyond defined tiers (e.g. community mod added Tier 2+ for a 1-tier nation)
  if (countryLeagues && countryLeagues[1]) {
    const topLeague = countryLeagues[1];
    const tvTierCurve = [1, 1, 0.20, 0.055, 0.015, 0.005, 0.002, 0.001, 0.0005, 0.0002, 0, 0];
    const wageTierCurve = [1, 1, 0.19, 0.065, 0.022, 0.008, 0.004, 0.002, 0.001, 0.0005, 0.0002, 0.0001];
    const ticketTierCurve = [1, 1, 0.54, 0.36, 0.25, 0.18, 0.14, 0.12, 0.10, 0.08, 0.06, 0.05];
    const idx = Math.min(Math.max(1, tier), tvTierCurve.length - 1);
    const tvMult = tvTierCurve[idx] ?? Math.pow(0.25, Math.max(0, tier - 1));
    const wageMult = wageTierCurve[idx] ?? Math.pow(0.28, Math.max(0, tier - 1));
    const ticketMult = ticketTierCurve[idx] ?? Math.pow(0.55, Math.max(0, tier - 1));
    const countryObj = COUNTRIES[code] || COUNTRIES[country];
    const countryName = countryObj?.name || code;
    return {
      ...topLeague,
      name: safeCustomName || `${countryName} Division ${tier}`,
      tag: `D${tier}`,
      avgOvr: Math.max(50, Math.floor(topLeague.avgOvr - (tier - 1) * 5)),
      ticket: Math.max(4, Math.floor(topLeague.ticket * ticketMult)),
      tvPrize: tier >= 10 ? 0 : Math.max(tier >= 6 ? 1 : 5, Math.floor(topLeague.tvPrize * tvMult)),
      wages: Math.max(10, Math.floor(topLeague.wages * wageMult)),
      attBase: Math.max(minFallbackAtt, Math.floor(topLeague.attBase * attCurveMult)),
      stadBase: Math.max(minFallbackStad, Math.floor(topLeague.stadBase * Math.max(attCurveMult * 1.4, 0.02)))
    };
  }
  
  // 3. Dynamic fallback for countries without explicit league structures defined
  const countryNames: Record<string, string> = {
    SCO: 'Scottish', WAL: 'Welsh', BRA: 'Brazilian', POL: 'Polish',
    AUT: 'Austrian', SUI: 'Swiss', AUS: 'Australian', ARG: 'Argentine',
    JPN: 'Japanese', COL: 'Colombian', MEX: 'Mexican', CAN: 'Canadian',
    IND: 'Indian', SVK: 'Slovak', PER: 'Peruvian', KOR: 'Korean',
    BOL: 'Bolivian', PAR: 'Paraguayan', CHI: 'Chilean', CRO: 'Croatian', GRE: 'Greek',
    DEN: 'Danish', NOR: 'Norwegian', SWE: 'Swedish', IDN: 'Indonesian',
    NED: 'Dutch', BEL: 'Belgian'
  };
  const adjective = countryNames[code] || COUNTRIES[code]?.name || code;
  const baseLeagueInfo = COUNTRY_LEAGUES['GER']?.[tier] || COUNTRY_LEAGUES['GER']?.[4] || COUNTRY_LEAGUES['GER'][1];
  const divisor = Math.max(1, Math.pow(1.5, tier - 1));
  const usedExactGerTier = Boolean(COUNTRY_LEAGUES['GER']?.[tier]);
  // Align custom/community mod country economics with getCountryMult(code) (e.g. 0.50x mid-market baseline)
  const fallbackMult = getCountryMult(code);
  const ticketScale = Math.max(0.25, Math.min(1.5, Math.sqrt(fallbackMult)));
  
  return {
    ...baseLeagueInfo,
    name: safeCustomName || `${adjective} League ${tier}`,
    tag: `L${tier}`,
    avgOvr: Math.max(50, Math.floor(baseLeagueInfo.avgOvr - (usedExactGerTier ? 0 : (tier - 1) * 5))),
    ticket: Math.max(5, Math.floor((baseLeagueInfo.ticket / (usedExactGerTier ? 1 : divisor)) * ticketScale)),
    tvPrize: Math.max(5, Math.floor((baseLeagueInfo.tvPrize / (usedExactGerTier ? 1 : divisor)) * fallbackMult)),
    wages: Math.max(10, Math.floor((baseLeagueInfo.wages / (usedExactGerTier ? 1 : divisor)) * fallbackMult)),
    attBase: usedExactGerTier
      ? Math.max(minFallbackAtt, Math.floor(baseLeagueInfo.attBase * Math.max(0.35, Math.min(1.2, Math.sqrt(fallbackMult)))))
      : Math.max(minFallbackAtt, Math.floor(baseLeagueInfo.attBase * attCurveMult)),
    stadBase: usedExactGerTier
      ? Math.max(minFallbackStad, Math.floor(baseLeagueInfo.stadBase * Math.max(0.4, Math.min(1.2, Math.sqrt(fallbackMult)))))
      : Math.max(minFallbackStad, Math.floor(baseLeagueInfo.stadBase * Math.max(attCurveMult * 1.4, 0.02)))
  };
};

export const CANADIAN_MLS_CLUBS = [
  'Vancouver Whitecaps FC',
  'Vancouver Whitecaps',
  'Vancouver White',
  'Vancouver Blue',
  'Vancouver',
  'Toronto FC',
  'Toronto',
  'Toronto Red',
  'CF Montréal',
  'CF Montreal',
  'Montréal',
  'Montreal',
  'Montreal CF',
  'Montreal Blue',
  'Vancouver FC',
  'Pacific FC'
];

export const CANADIAN_MLS_CLUB_IDS = [1008, 1015, 1030];

export const isCanadianMLSClub = (name?: string, id?: number, country?: string): boolean => {
  if (country === 'CAN') return true;
  if (id && (CANADIAN_MLS_CLUB_IDS.includes(id) || CANADIAN_MLS_CLUB_IDS.includes(Number(id)))) return true;
  if (!name) return false;
  const trimmed = name.trim().toLowerCase();
  return (
    CANADIAN_MLS_CLUBS.some(c => c.toLowerCase() === trimmed) ||
    trimmed.includes('toronto fc') ||
    trimmed.includes('toronto red') ||
    trimmed.includes('cf montréal') ||
    trimmed.includes('cf montreal') ||
    trimmed.includes('montreal cf') ||
    trimmed.includes('montreal blue') ||
    trimmed.includes('vancouver whitecaps') ||
    trimmed.includes('vancouver white') ||
    trimmed.startsWith('toronto') ||
    trimmed.startsWith('montreal') ||
    trimmed.startsWith('montréal') ||
    trimmed.startsWith('vancouver') ||
    trimmed.includes('victoria highlanders') ||
    trimmed.includes('calgary foothills') ||
    trimmed.includes('simcoe county') ||
    trimmed.includes('vaughan azzurri')
  );
};

export const getClubFlag = (club?: { name?: string; id?: number; country?: string }): string => {
  if (!club) return '🏳️';
  if (isCanadianMLSClub(club.name, club.id, club.country)) return '🇨🇦';
  return COUNTRIES[club.country || 'GER']?.flag || '🏳️';
};

/**
 * Calculates the maximum allowed youth academy prospects that can be
 * promoted directly to the senior squad per season, scaled by facility level (Lv1-2: 1, Lv3-4: 2, Lv5: 3).
 */
export const getAcademyCallUpCap = (academyLevel: number = 1): number => {
  const safeLvl = Math.max(1, Math.min(5, Math.floor(academyLevel || 1)));
  return [0, 1, 1, 2, 2, 3][safeLvl] || 1;
};

/**
 * Calculates the maximum allowed youth scouting missions per season,
 * scaled by Youth Academy facility level (Lv1: 1, Lv2: 2, Lv3: 4, Lv4: 6, Lv5: 10).
 */
export const getAcademyScoutCap = (academyLevel: number = 1): number => {
  const safeLvl = Math.max(1, Math.min(5, Math.floor(academyLevel || 1)));
  return [0, 1, 2, 4, 6, 10][safeLvl] || 1;
};

export const getDomesticCupInfo = (country: string = 'GER', tier: number = 1, clubName?: string, clubId?: number) => {
  const normCountry = normalizeCountryCode(country);
  const isRegional = tier >= 4;
  let name = isRegional ? 'Regional Cup' : 'National Cup';
  let logo = '';
  
  const isCanadian = isCanadianMLSClub(clubName, clubId, normCountry);
  const effectiveCountry = isCanadian ? 'CAN' : normCountry;

  if (!isRegional) {
    if (effectiveCountry === 'ENG') { name = 'FA Cup'; logo = ''; }
    else if (effectiveCountry === 'ESP') { name = 'Copa del Rey'; logo = ''; }
    else if (effectiveCountry === 'ITA') { name = 'Coppa Italia'; logo = ''; }
    else if (effectiveCountry === 'FRA') { name = 'Coupe de France'; logo = ''; }
    else if (effectiveCountry === 'POR') { name = 'Taça de Portugal'; logo = ''; }
    else if (effectiveCountry === 'USA') { name = 'U.S. Open Cup'; logo = ''; }
    else if (effectiveCountry === 'CAN') { name = 'Voyageurs Cup'; logo = '🇨🇦'; }
    else if (effectiveCountry === 'ECU') { name = 'Copa Ecuador'; logo = ''; }
    else if (effectiveCountry === 'GER') { name = 'DFB-Pokal'; }
    else if (effectiveCountry === 'BRA') { name = 'Copa do Brasil'; logo = ''; }
    else if (effectiveCountry === 'ARG') { name = 'Copa Argentina'; logo = ''; }
    else if (effectiveCountry === 'MEX') { name = 'Copa MX'; logo = ''; }
    else if (effectiveCountry === 'COL') { name = 'Copa Colombia'; logo = ''; }
    else if (effectiveCountry === 'SCO') { name = 'Scottish Cup'; logo = ''; }
    else if (effectiveCountry === 'AUT') { name = 'Austrian Cup'; logo = ''; }
    else if (effectiveCountry === 'SUI') { name = 'Swiss Cup'; logo = ''; }
    else if (effectiveCountry === 'POL') { name = 'Polish Cup'; logo = ''; }
    else if (effectiveCountry === 'JPN') { name = "Emperor's Cup"; logo = ''; }
    else if (effectiveCountry === 'AUS') { name = 'Australia Cup'; logo = ''; }
    else if (effectiveCountry === 'WAL') { name = 'Welsh Cup'; logo = ''; }
    else if (effectiveCountry === 'TUR') { name = 'Türkiye Kupası'; logo = '🇹🇷'; }
    else if (effectiveCountry === 'DEN') { name = 'DBU Pokalen'; logo = '🇩🇰'; }
    else if (effectiveCountry === 'NOR') { name = 'NM Cupen'; logo = '🇳🇴'; }
    else if (effectiveCountry === 'SWE') { name = 'Svenska Cupen'; logo = '🇸🇪'; }
    else if (effectiveCountry === 'IDN') { name = 'Piala Indonesia'; logo = '🇮🇩'; }
    else if (effectiveCountry === 'IND') { name = 'Indian Super Cup'; logo = '🇮🇳'; }
    else if (effectiveCountry === 'SVK') { name = 'Slovnaft Cup'; logo = '🇸🇰'; }
    else if (effectiveCountry === 'PER') { name = 'Copa Bicentenario'; logo = '🇵🇪'; }
    else if (effectiveCountry === 'KOR') { name = 'Korea Cup'; logo = '🇰🇷'; }
    else if (effectiveCountry === 'BOL') { name = 'Copa Bolivia'; logo = '🇧🇴'; }
    else if (effectiveCountry === 'PAR') { name = 'Copa Paraguay'; logo = '🇵🇾'; }
    else if (effectiveCountry === 'CHI') { name = 'Copa Chile'; logo = '🇨🇱'; }
    else if (effectiveCountry === 'CRO') { name = 'Hrvatski kup'; logo = '🇭🇷'; }
    else if (effectiveCountry === 'GRE') { name = 'Kypello Elladas'; logo = '🇬🇷'; }
    else if (effectiveCountry === 'NED') { name = 'KNVB Beker'; logo = '🇳🇱'; }
    else if (effectiveCountry === 'BEL') { name = 'Croky Cup'; logo = '🇧🇪'; }
  }

  return {
    name,
    logo,
    tag: isRegional ? 'REGIONAL' : 'CUP',
  };
};
export const getFAInfo = (country: string = 'GER') => {
  const code = normalizeCountryCode(country);
  if (code === 'TUR') {
    return {
      name: 'TFF',
      full: 'Türkiye Futbol Federasyonu',
      cup: 'Türkiye Kupası',
      cupLogo: '🇹🇷',
      stadiumFinal: 'Atatürk Olympic Stadium, Istanbul',
    };
  }
  if (code === 'POR') {
    return {
      name: 'FPF',
      full: 'Federação Portuguesa de Futebol',
      cup: 'Taça de Portugal',
      cupLogo: '🇵🇹',
      stadiumFinal: 'Estádio Nacional, Jamor',
    };
  }
  if (code === 'ESP') {
    return {
      name: 'RFEF',
      full: 'Real Federación Española de Fútbol',
      cup: 'Copa del Rey',
      cupLogo: '🇪🇸',
      stadiumFinal: 'La Cartuja, Sevilla',
    };
  }
  if (code === 'ENG') {
    return {
      name: 'The FA',
      full: 'The Football Association',
      cup: 'FA Cup',
      cupLogo: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      stadiumFinal: 'Wembley Stadium, London',
    };
  }
  if (code === 'SCO') {
    return {
      name: 'SFA',
      full: 'Scottish Football Association',
      cup: 'Scottish Cup',
      cupLogo: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
      stadiumFinal: 'Hampden Park, Glasgow',
    };
  }
  if (code === 'WAL') {
    return {
      name: 'FAW',
      full: 'Football Association of Wales',
      cup: 'Welsh Cup',
      cupLogo: '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
      stadiumFinal: 'Rodney Parade, Newport',
    };
  }
  if (code === 'ITA') {
    return {
      name: 'FIGC',
      full: 'Federazione Italiana Giuoco Calcio',
      cup: 'Coppa Italia',
      cupLogo: '🇮🇹',
      stadiumFinal: 'Stadio Olimpico, Rome',
    };
  }
  if (code === 'FRA') {
    return {
      name: 'FFF',
      full: 'Fédération Française de Football',
      cup: 'Coupe de France',
      cupLogo: '🇫🇷',
      stadiumFinal: 'Stade de France, Paris',
    };
  }
  if (code === 'BRA') {
    return {
      name: 'CBF',
      full: 'Confederação Brasileira de Futebol',
      cup: 'Copa do Brasil',
      cupLogo: '🇧🇷',
      stadiumFinal: 'Estádio do Maracanã, Rio de Janeiro',
    };
  }
  if (code === 'ARG') {
    return {
      name: 'AFA',
      full: 'Asociación del Fútbol Argentino',
      cup: 'Copa Argentina',
      cupLogo: '🇦🇷',
      stadiumFinal: 'Estadio Malvinas Argentinas, Mendoza',
    };
  }
  if (code === 'COL') {
    return {
      name: 'FCF',
      full: 'Federación Colombiana de Fútbol',
      cup: 'Copa Colombia',
      cupLogo: '🇨🇴',
      stadiumFinal: 'Estadio El Campín, Bogotá',
    };
  }
  if (code === 'MEX') {
    return {
      name: 'FMF',
      full: 'Federación Mexicana de Fútbol',
      cup: 'Copa MX',
      cupLogo: '🇲🇽',
      stadiumFinal: 'Estadio Azteca, Mexico City',
    };
  }
  if (code === 'CAN') {
    return {
      name: 'Canada Soccer',
      full: 'Canadian Soccer Association',
      cup: 'Voyageurs Cup',
      cupLogo: '🇨🇦',
      stadiumFinal: 'BMO Field, Toronto',
    };
  }
  if (code === 'POL') {
    return {
      name: 'PZPN',
      full: 'Polski Związek Piłki Nożnej',
      cup: 'Polish Cup',
      cupLogo: '🇵🇱',
      stadiumFinal: 'PGE Narodowy, Warsaw',
    };
  }
  if (code === 'AUT') {
    return {
      name: 'ÖFB',
      full: 'Österreichischer Fußball-Bund',
      cup: 'Austrian Cup',
      cupLogo: '🇦🇹',
      stadiumFinal: 'Wörthersee Stadion, Klagenfurt',
    };
  }
  if (code === 'SUI') {
    return {
      name: 'SFV',
      full: 'Schweizerischer Fussballverband',
      cup: 'Swiss Cup',
      cupLogo: '🇨🇭',
      stadiumFinal: 'Stadion Wankdorf, Bern',
    };
  }
  if (code === 'AUS') {
    return {
      name: 'Football Australia',
      full: 'Football Australia',
      cup: 'Australia Cup',
      cupLogo: '🇦🇺',
      stadiumFinal: 'AAMI Park, Melbourne',
    };
  }
  if (code === 'JPN') {
    return {
      name: 'JFA',
      full: 'Japan Football Association',
      cup: "Emperor's Cup",
      cupLogo: '🇯🇵',
      stadiumFinal: 'Japan National Stadium, Tokyo',
    };
  }
  if (code === 'ECU') {
    return {
      name: 'FEF',
      full: 'Federación Ecuatoriana de Fútbol',
      cup: 'Copa Ecuador',
      cupLogo: '🇪🇨',
      stadiumFinal: 'Estadio Rodrigo Paz Delgado, Quito',
    };
  }
  if (code === 'USA') {
    return {
      name: 'U.S. Soccer',
      full: 'United States Soccer Federation',
      cup: 'U.S. Open Cup',
      cupLogo: '🇺🇸',
      stadiumFinal: 'Subaru Park, Philadelphia',
    };
  }
  if (code === 'DEN') {
    return {
      name: 'DBU',
      full: 'Dansk Boldspil-Union',
      cup: 'DBU Pokalen',
      cupLogo: '🇩🇰',
      stadiumFinal: 'Parken Stadium, Copenhagen',
    };
  }
  if (code === 'NOR') {
    return {
      name: 'NFF',
      full: 'Norges Fotballforbund',
      cup: 'NM Cupen',
      cupLogo: '🇳🇴',
      stadiumFinal: 'Ullevaal Stadion, Oslo',
    };
  }
  if (code === 'SWE') {
    return {
      name: 'SvFF',
      full: 'Svenska Fotbollförbundet',
      cup: 'Svenska Cupen',
      cupLogo: '🇸🇪',
      stadiumFinal: 'Strawberry Arena, Stockholm',
    };
  }
  if (code === 'KOR') {
    return {
      name: 'KFA',
      full: 'Korea Football Association',
      cup: 'Korea Cup',
      cupLogo: '🇰🇷',
      stadiumFinal: 'Seoul World Cup Stadium, Seoul',
    };
  }
  if (code === 'BOL') {
    return {
      name: 'FBF',
      full: 'Federación Boliviana de Fútbol',
      cup: 'Copa Bolivia',
      cupLogo: '🇧🇴',
      stadiumFinal: 'Estadio Hernando Siles, La Paz',
    };
  }
  if (code === 'PER') {
    return {
      name: 'FPF',
      full: 'Federación Peruana de Fútbol',
      cup: 'Copa Bicentenario',
      cupLogo: '🇵🇪',
      stadiumFinal: 'Estadio Nacional, Lima',
    };
  }
  if (code === 'PAR') {
    return {
      name: 'APF',
      full: 'Asociación Paraguaya de Fútbol',
      cup: 'Copa Paraguay',
      cupLogo: '🇵🇾',
      stadiumFinal: 'Estadio Defensores del Chaco, Asunción',
    };
  }
  if (code === 'CHI') {
    return {
      name: 'FFCh',
      full: 'Federación de Fútbol de Chile',
      cup: 'Copa Chile',
      cupLogo: '🇨🇱',
      stadiumFinal: 'Estadio Nacional Julio Martínez Prádanos, Santiago',
    };
  }
  if (code === 'CRO') {
    return {
      name: 'HNS',
      full: 'Hrvatski nogometni savez',
      cup: 'Hrvatski kup',
      cupLogo: '🇭🇷',
      stadiumFinal: 'Stadion Maksimir, Zagreb',
    };
  }
  if (code === 'GRE') {
    return {
      name: 'EPO',
      full: 'Hellenic Football Federation',
      cup: 'Kypello Elladas',
      cupLogo: '🇬🇷',
      stadiumFinal: 'Olympic Stadium, Athens',
    };
  }
  if (code === 'IDN') {
    return {
      name: 'PSSI',
      full: 'Persatuan Sepakbola Seluruh Indonesia',
      cup: 'Piala Indonesia',
      cupLogo: '🇮🇩',
      stadiumFinal: 'Gelora Bung Karno Stadium, Jakarta',
    };
  }
  if (code === 'IND') {
    return {
      name: 'AIFF',
      full: 'All India Football Federation',
      cup: 'Indian Super Cup',
      cupLogo: '🇮🇳',
      stadiumFinal: 'Salt Lake Stadium, Kolkata',
    };
  }
  if (code === 'SVK') {
    return {
      name: 'SFZ',
      full: 'Slovenský futbalový zväz',
      cup: 'Slovnaft Cup',
      cupLogo: '🇸🇰',
      stadiumFinal: 'Tehelné pole, Bratislava',
    };
  }
  if (code === 'NED') {
    return {
      name: 'KNVB',
      full: 'Koninklijke Nederlandse Voetbalbond',
      cup: 'KNVB Beker',
      cupLogo: '🇳🇱',
      stadiumFinal: 'De Kuip, Rotterdam',
    };
  }
  if (code === 'BEL') {
    return {
      name: 'RBFA',
      full: 'Royal Belgian Football Association',
      cup: 'Croky Cup',
      cupLogo: '🇧🇪',
      stadiumFinal: 'King Baudouin Stadium, Brussels',
    };
  }
  return {
    name: 'DFB',
    full: 'Deutscher Fußball-Bund',
    cup: 'DFB-Pokal',
    cupLogo: '🇩🇪',
    stadiumFinal: 'Olympiastadion, Berlin',
  };
};

export const TOURNAMENT_LOGOS: Record<string, string> = {
  dfbPokal: REAL_DOMESTIC_CUP_URLS.GER,
  supercup: REAL_SUPERCUP_URLS.UEFA,
  cl: REAL_INTL_CUP_URLS.cl,
  el: REAL_INTL_CUP_URLS.el,
  ecl: REAL_INTL_CUP_URLS.ecl,
  dfbTeam: REAL_INTL_CUP_URLS.wc,
  tacaDePortugal: REAL_DOMESTIC_CUP_URLS.POR,
  copaDelRey: REAL_DOMESTIC_CUP_URLS.ESP,
  faCup: REAL_DOMESTIC_CUP_URLS.ENG,
  concacaf: REAL_INTL_CUP_URLS.concacaf,
  copaLibertadores: REAL_INTL_CUP_URLS.copaLibertadores,
  copaSudamericana: REAL_INTL_CUP_URLS.copaSudamericana,
  leaguesCup: REAL_INTL_CUP_URLS.leaguesCup,
  campeonesCup: REAL_INTL_CUP_URLS.campeonesCup,
  recopaSudamericana: REAL_INTL_CUP_URLS.recopaSudamericana,
  afcChampionsLeague: REAL_INTL_CUP_URLS.afcChampionsLeague,
  afcCup: REAL_INTL_CUP_URLS.afcCup,
  afcChallengeLeague: REAL_INTL_CUP_URLS.afcChallengeLeague,
  coppaItalia: REAL_DOMESTIC_CUP_URLS.ITA,
  coupeDeFrance: REAL_DOMESTIC_CUP_URLS.FRA,
  copaEcuador: REAL_DOMESTIC_CUP_URLS.ECU,
  usOpenCup: REAL_DOMESTIC_CUP_URLS.USA,
  cwc: REAL_INTL_CUP_URLS.cwc,
};

export const COUNTRIES: Record<string, { name: string; flag: string; active: boolean }> = {
  'GER': { name: 'Germany', flag: '🇩🇪', active: true },
  'ENG': { name: 'England', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', active: true },
  'ITA': { name: 'Italy', flag: '🇮🇹', active: true },
  'FRA': { name: 'France', flag: '🇫🇷', active: true },
  'POR': { name: 'Portugal', flag: '🇵🇹', active: true },
  'ESP': { name: 'Spain', flag: '🇪🇸', active: true },
  'ECU': { name: 'Ecuador', flag: '🇪🇨', active: true },
  'USA': { name: 'USA', flag: '🇺🇸', active: true },
  'SCO': { name: 'Scotland', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', active: true },
  'WAL': { name: 'Wales', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', active: true },
  'BRA': { name: 'Brazil', flag: '🇧🇷', active: true },
  'POL': { name: 'Poland', flag: '🇵🇱', active: true },
  'AUT': { name: 'Austria', flag: '🇦🇹', active: true },
  'SUI': { name: 'Switzerland', flag: '🇨🇭', active: true },
  'AUS': { name: 'Australia', flag: '🇦🇺', active: true },
  'ARG': { name: 'Argentina', flag: '🇦🇷', active: true },
  'JPN': { name: 'Japan', flag: '🇯🇵', active: true },
  'COL': { name: 'Colombia', flag: '🇨🇴', active: true },
  'MEX': { name: 'Mexico', flag: '🇲🇽', active: true },
  'CAN': { name: 'Canada', flag: '🇨🇦', active: true },
  'TUR': { name: 'Turkey', flag: '🇹🇷', active: true },
  'DEN': { name: 'Denmark', flag: '🇩🇰', active: true },
  'NOR': { name: 'Norway', flag: '🇳🇴', active: true },
  'SWE': { name: 'Sweden', flag: '🇸🇪', active: true },
  'IDN': { name: 'Indonesia', flag: '🇮🇩', active: true },
  'IND': { name: 'India', flag: '🇮🇳', active: true },
  'SVK': { name: 'Slovakia', flag: '🇸🇰', active: true },
  'PER': { name: 'Peru', flag: '🇵🇪', active: true },
  'KOR': { name: 'South Korea', flag: '🇰🇷', active: true },
  'BOL': { name: 'Bolivia', flag: '🇧🇴', active: true },
  'PAR': { name: 'Paraguay', flag: '🇵🇾', active: true },
  'CHI': { name: 'Chile', flag: '🇨🇱', active: true },
  'CRO': { name: 'Croatia', flag: '🇭🇷', active: true },
  'GRE': { name: 'Greece', flag: '🇬🇷', active: true },
  'NED': { name: 'Netherlands', flag: '🇳🇱', active: true },
  'BEL': { name: 'Belgium', flag: '🇧🇪', active: true },
};

export const BASE_GAME_COUNTRIES: string[] = [
  'GER', 'ENG', 'ITA', 'FRA', 'POR', 'ESP', 'ECU', 'USA', 'SCO', 'WAL', 'BRA',
  'POL', 'AUT', 'SUI', 'AUS', 'ARG', 'JPN', 'COL', 'MEX', 'CAN', 'TUR'
];

export const MOD_ONLY_COUNTRIES: string[] = [
  'DEN', 'NOR', 'SWE', 'IDN', 'IND', 'SVK', 'PER', 'KOR', 'BOL', 'PAR', 'CHI', 'CRO', 'GRE', 'NED', 'BEL'
];

export interface SponsorBrand {
  name: string;
  fullName: string;
  tag: string;
  logo: string;
  countries?: string[];
}

export const SPONSOR_BRANDS: SponsorBrand[] = [
  // Global / Multinational (available everywhere)
  { name: 'Google', fullName: 'Google Cloud & AI Tech', tag: 'CLOUD & AI TECH', logo: '🌐' },
  { name: 'Spotify', fullName: 'Spotify Audio Streaming', tag: 'ENTERTAINMENT', logo: '🎧' },
  { name: 'Emirates', fullName: 'Fly Emirates', tag: 'AIRLINE', logo: '✈️' },
  { name: 'Red Bull', fullName: 'Red Bull Energy', tag: 'ENERGY DRINK', logo: '🐂' },
  { name: 'Puma', fullName: 'Puma Performance', tag: 'SPORTSWEAR', logo: '🐾' },
  { name: 'UNEQ', fullName: 'UNEQ Consulting', tag: 'MANAGEMENT CONSULTING', logo: '💼' },
  { name: 'HYROX', fullName: 'HYROX Fitness Racing', tag: 'GLOBAL FITNESS RACING', logo: '🏃' },

  // Germany (GER)
  { name: 'Telekom', fullName: 'Deutsche Telekom', tag: 'TELECOM GERMANY', logo: '📶', countries: ['GER'] },
  { name: 'Allianz', fullName: 'Allianz Insurance Group', tag: 'FINANCIAL SERVICES', logo: '🛡️', countries: ['GER'] },
  { name: 'SAP', fullName: 'SAP Enterprise Software', tag: 'TECH & ANALYTICS', logo: '💻', countries: ['GER'] },
  { name: 'ESN', fullName: 'ESN Sports Nutrition', tag: 'SPORTS NUTRITION', logo: '⚡', countries: ['GER'] },
  { name: 'Postbank', fullName: 'Postbank Deutschland', tag: 'BANKING GERMANY', logo: '🏦', countries: ['GER'] },

  // Ecuador (ECU)
  { name: 'Banco Pichincha', fullName: 'Banco Pichincha Ecuador', tag: 'BANKING ECUADOR', logo: '🏛️', countries: ['ECU'] },
  { name: 'Banco Guayaquil', fullName: 'Banco Guayaquil', tag: 'FINANCE ECUADOR', logo: '💳', countries: ['ECU'] },
  { name: 'CNT', fullName: 'Corporación Nacional de Telecomunicaciones', tag: 'TELECOM ECUADOR', logo: '📡', countries: ['ECU'] },
  { name: 'Pilsener', fullName: 'Cervecería Nacional Pilsener', tag: 'BEVERAGE ECUADOR', logo: '🍺', countries: ['ECU'] },
  { name: 'Marathon', fullName: 'Marathon Sports Ecuador', tag: 'SPORTSWEAR ECUADOR', logo: '👟', countries: ['ECU'] },

  // USA (USA)
  { name: 'AT&T', fullName: 'AT&T Communications', tag: 'TELECOM USA', logo: '🌐', countries: ['USA'] },
  { name: 'Verizon', fullName: 'Verizon Wireless USA', tag: 'TELECOM USA', logo: '📱', countries: ['USA'] },
  { name: 'Chase Bank', fullName: 'JPMorgan Chase USA', tag: 'BANKING USA', logo: '🏦', countries: ['USA'] },
  { name: 'Capital One', fullName: 'Capital One Financial', tag: 'FINANCE USA', logo: '💳', countries: ['USA'] },
  { name: 'Ford Motors', fullName: 'Ford Motor Company', tag: 'AUTOMOTIVE USA', logo: '🚘', countries: ['USA'] },

  // England (ENG)
  { name: 'O2', fullName: 'O2 Telefónica UK', tag: 'TELECOM UK', logo: '🔵', countries: ['ENG'] },
  { name: 'Barclays', fullName: 'Barclays Bank UK', tag: 'BANKING UK', logo: '🏦', countries: ['ENG'] },
  { name: 'Vodafone', fullName: 'Vodafone UK', tag: 'TELECOM UK', logo: '🔴', countries: ['ENG'] },
  { name: 'Standard Chartered', fullName: 'Standard Chartered UK', tag: 'BANKING UK', logo: '📈', countries: ['ENG'] },

  // Italy (ITA)
  { name: 'TIM', fullName: 'TIM Telecom Italia', tag: 'TELECOM ITALY', logo: '📞', countries: ['ITA'] },
  { name: 'Pirelli', fullName: 'Pirelli Tyres Italia', tag: 'AUTOMOTIVE ITALY', logo: '🛞', countries: ['ITA'] },
  { name: 'Jeep', fullName: 'Jeep Automotive Italia', tag: 'AUTOMOTIVE ITALY', logo: '🚙', countries: ['ITA'] },
  { name: 'Enel', fullName: 'Enel Energy Italia', tag: 'ENERGY ITALY', logo: '💡', countries: ['ITA'] },

  // France (FRA)
  { name: 'Orange', fullName: 'Orange Telecom France', tag: 'TELECOM FRANCE', logo: '🍊', countries: ['FRA'] },
  { name: 'Accor ALL', fullName: 'ALL Accor Hospitality', tag: 'HOTELS & TRAVEL', logo: '🏨', countries: ['FRA'] },
  { name: 'TotalEnergies', fullName: 'TotalEnergies France', tag: 'ENERGY FRANCE', logo: '⚡', countries: ['FRA'] },
  { name: 'Crédit Agricole', fullName: 'Crédit Agricole France', tag: 'BANKING FRANCE', logo: '🏦', countries: ['FRA'] },

    // Spain (ESP)
  { name: 'Santander', fullName: 'Banco Santander', tag: 'BANKING SPAIN', logo: '🏦', countries: ['ESP'] },
  { name: 'Movistar', fullName: 'Movistar Telecom', tag: 'TELECOM SPAIN', logo: '📱', countries: ['ESP'] },
  { name: 'CaixaBank', fullName: 'CaixaBank Spain', tag: 'BANKING SPAIN', logo: '💳', countries: ['ESP'] },
  { name: 'Repsol', fullName: 'Repsol Energy Spain', tag: 'ENERGY SPAIN', logo: '⛽', countries: ['ESP'] },
  // Portugal (POR)
  { name: 'MEO', fullName: 'MEO Telecom Portugal', tag: 'TELECOM PORTUGAL', logo: '📡', countries: ['POR'] },
  { name: 'Betano', fullName: 'Betano Sports Betting', tag: 'BETTING PORTUGAL', logo: '🎲', countries: ['POR'] },
  { name: 'NOS', fullName: 'NOS Telecom Portugal', tag: 'TELECOM PORTUGAL', logo: '📺', countries: ['POR'] },
  { name: 'Sagres', fullName: 'Sagres Brewery Portugal', tag: 'BEVERAGE PORTUGAL', logo: '🍺', countries: ['POR'] },
  // Scotland (SCO)
  { name: 'Tennent\'s', fullName: 'Tennent\'s Lager', tag: 'BEVERAGE SCOTLAND', logo: '🍺', countries: ['SCO'] },
  { name: 'Arnold Clark', fullName: 'Arnold Clark Automobiles', tag: 'AUTOMOTIVE SCOTLAND', logo: '🚗', countries: ['SCO'] },
  // Wales (WAL)
  { name: 'Cazoo', fullName: 'Cazoo UK', tag: 'AUTOMOTIVE WALES', logo: '🚘', countries: ['WAL'] },
  { name: 'GoCompare', fullName: 'GoCompare Financial', tag: 'FINANCE WALES', logo: '💷', countries: ['WAL'] },
  // Brazil (BRA)
  { name: 'Itaú', fullName: 'Itaú Unibanco', tag: 'BANKING BRAZIL', logo: '🏦', countries: ['BRA'] },
  { name: 'Petrobras', fullName: 'Petrobras Energy', tag: 'ENERGY BRAZIL', logo: '🛢️', countries: ['BRA'] },
  { name: 'Vivo', fullName: 'Vivo Telecom', tag: 'TELECOM BRAZIL', logo: '📱', countries: ['BRA'] },
  // Poland (POL)
  { name: 'Orlen', fullName: 'PKN Orlen', tag: 'ENERGY POLAND', logo: '⛽', countries: ['POL'] },
  { name: 'PKO Bank', fullName: 'PKO Bank Polski', tag: 'BANKING POLAND', logo: '🏦', countries: ['POL'] },
  // Austria (AUT)
  { name: 'Raiffeisen', fullName: 'Raiffeisen Bank', tag: 'BANKING AUSTRIA', logo: '🏦', countries: ['AUT'] },
  { name: 'OMV', fullName: 'OMV Energy', tag: 'ENERGY AUSTRIA', logo: '⛽', countries: ['AUT'] },
  // Switzerland (SUI)
  { name: 'Credit Suisse', fullName: 'Credit Suisse', tag: 'BANKING SWITZERLAND', logo: '🏦', countries: ['SUI'] },
  { name: 'Novartis', fullName: 'Novartis Pharma', tag: 'HEALTHCARE SWITZERLAND', logo: '💊', countries: ['SUI'] },
  // Australia (AUS)
  { name: 'Qantas', fullName: 'Qantas Airways', tag: 'AIRLINE AUSTRALIA', logo: '✈️', countries: ['AUS'] },
  { name: 'CommBank', fullName: 'Commonwealth Bank', tag: 'BANKING AUSTRALIA', logo: '🏦', countries: ['AUS'] },
  // Argentina (ARG)
  { name: 'YPF', fullName: 'YPF Energy', tag: 'ENERGY ARGENTINA', logo: '⛽', countries: ['ARG'] },
  { name: 'Quilmes', fullName: 'Cerveza Quilmes', tag: 'BEVERAGE ARGENTINA', logo: '🍺', countries: ['ARG'] },
  // Japan (JPN)
  { name: 'Toyota', fullName: 'Toyota Motor Corp', tag: 'AUTOMOTIVE JAPAN', logo: '🚗', countries: ['JPN'] },
  { name: 'Sony', fullName: 'Sony Corporation', tag: 'TECH JAPAN', logo: '📺', countries: ['JPN'] },
  { name: 'Nintendo', fullName: 'Nintendo Gaming', tag: 'GAMING JAPAN', logo: '🎮', countries: ['JPN'] },
  // Colombia (COL)
  { name: 'Bavaria', fullName: 'Cervecería Bavaria', tag: 'BEVERAGE COLOMBIA', logo: '🍺', countries: ['COL'] },
  { name: 'Bancolombia', fullName: 'Bancolombia', tag: 'BANKING COLOMBIA', logo: '🏦', countries: ['COL'] },
  // Mexico (MEX)
  { name: 'Tecate', fullName: 'Cerveza Tecate', tag: 'BEVERAGE MEXICO', logo: '🍺', countries: ['MEX'] },
  { name: 'Telcel', fullName: 'Telcel Telecom', tag: 'TELECOM MEXICO', logo: '📱', countries: ['MEX'] },
  // Canada (CAN)
  { name: 'RBC', fullName: 'Royal Bank of Canada', tag: 'BANKING CANADA', logo: '🏦', countries: ['CAN'] },
  { name: 'Air Canada', fullName: 'Air Canada', tag: 'AIRLINE CANADA', logo: '✈️', countries: ['CAN'] },
  // Turkey (TUR)
  { name: 'Turkish Airlines', fullName: 'Türk Hava Yolları', tag: 'AIRLINE TURKEY', logo: '✈️', countries: ['TUR'] },
  { name: 'Beko', fullName: 'Beko Global Electronics', tag: 'ELECTRONICS TURKEY', logo: '📺', countries: ['TUR'] },
  { name: 'İddaa', fullName: 'İddaa Spor Toto', tag: 'SPORTS BETTING', logo: '🎯', countries: ['TUR'] },
  { name: 'Garanti BBVA', fullName: 'Garanti BBVA Bankası', tag: 'BANKING TURKEY', logo: '🏦', countries: ['TUR'] },
  // Netherlands (NED)
  { name: 'Philips', fullName: 'Koninklijke Philips N.V.', tag: 'TECH NETHERLANDS', logo: '💡', countries: ['NED'] },
  { name: 'Heineken', fullName: 'Heineken International', tag: 'BEVERAGE NETHERLANDS', logo: '🍺', countries: ['NED'] },
  { name: 'ING', fullName: 'ING Group Netherlands', tag: 'BANKING NETHERLANDS', logo: '🦁', countries: ['NED'] },
  { name: 'KLM', fullName: 'KLM Royal Dutch Airlines', tag: 'AIRLINE NETHERLANDS', logo: '✈️', countries: ['NED'] },
  { name: 'ABN AMRO', fullName: 'ABN AMRO Bank N.V.', tag: 'FINANCE NETHERLANDS', logo: '🏦', countries: ['NED'] },
  // Belgium (BEL)
  { name: 'Jupiler', fullName: 'AB InBev Jupiler', tag: 'BEVERAGE BELGIUM', logo: '🍺', countries: ['BEL'] },
  { name: 'KBC Bank', fullName: 'KBC Group Belgium', tag: 'BANKING BELGIUM', logo: '🏦', countries: ['BEL'] },
  { name: 'Proximus', fullName: 'Proximus Telecom Belgium', tag: 'TELECOM BELGIUM', logo: '📡', countries: ['BEL'] },
  { name: 'Belfius', fullName: 'Belfius Bank & Insurance', tag: 'FINANCE BELGIUM', logo: '💳', countries: ['BEL'] }
];

export interface ManagerSkillInfo {
  id: string;
  nameEn: string;
  nameDe: string;
  icon: string;
  descEn: string;
  descDe: string;
  effectEn: string;
  effectDe: string;
  cost: number;
}

export const MANAGER_SKILLS: Record<string, ManagerSkillInfo> = {
  'mutual_consent': {
    id: 'mutual_consent',
    nameEn: "Mutual Consent",
    nameDe: "Beidseitiges Einvernehmen",
    icon: "fa-handshake",
    descEn: "Persuade the head coach to tear up their contract when fired, avoiding all legacy severance expenses.",
    descDe: "Überzeuge den Trainer bei Entlassung auf Abfindung zu verzichten.",
    effectEn: "Sacking a coach incurs 0 severance pay",
    effectDe: "Trainer-Entlassung kostet 0 Abfindung",
    cost: 8
  },
  'vorstandsliebling': {
    id: 'vorstandsliebling',
    nameEn: "Board Favorite",
    nameDe: "Vorstandsliebling",
    icon: "fa-user-tie",
    descEn: "Builds deep trust with directors and cushions dynamic press heat and media pressure, giving you a higher tolerance floor during crisis periods.",
    descDe: "Erwirbt tiefes Vertrauen der Klubfuehrung und federt Medien- & Pressedruck bei Durststrecken ab.",
    effectEn: "+15 Board Satisfaction Floor, calmer press heat & delays warnings by 1 season",
    effectDe: "+15 Vorstands-Toleranz, gedämpfter Pressedruck & verzögert Abmahnungen um 1 Saison",
    cost: 15
  },
  'talentscout': {
    id: 'talentscout',
    nameEn: "Talent Scout",
    nameDe: "Talentscout",
    icon: "fa-binoculars",
    descEn: "Sharp eye for emerging prodigies — boosts academy breakthrough odds alongside your Youth Scouting Intensity dial and halves talent poaching.",
    descDe: "Schärft den Blick für Ausnahmetalente — erhöht Akademie-Durchbruchschancen zusammen mit dem Jugend-Scouting-Regler und halbiert Abwerbungen.",
    effectEn: "+25% academy grad chance, boosts Youth Intensity dial, +1 OVR youth events & -50% poaching",
    effectDe: "+25% Akademie-Erfolg, stärkt Jugend-Scouting-Regler, +1 GES bei Talent-Events & -50% Abwerbung",
    cost: 15
  },
  'ultraliebling': {
    id: 'ultraliebling',
    nameEn: "Fan Icon",
    nameDe: "Ultraliebling",
    icon: "fa-bullhorn",
    descEn: "Inspirational relationship with supporters, driving electric home atmosphere, higher matchday turnout, and loyalty revenue.",
    descDe: "Hautnahe Bindung zu den Fans, sorgt für kochende Stadien und höhere Auslastung.",
    effectEn: "+15% stadium attendance & boosted fan loyalty income",
    effectDe: "+15% höhere Zuschauerzahlen & gesteigerte Treue-Einnahmen",
    cost: 15
  },
  'salesmaster': {
    id: 'salesmaster',
    nameEn: "Commercial Negotiator",
    nameDe: "Chef-Unterhaendler",
    icon: "fa-briefcase",
    descEn: "Master commercial negotiator who extracts maximum value from every capped seasonal sponsor pitch and attracts Mega-Deals.",
    descDe: "Verhandlungsgeschick auf Spitzenniveau — maximiert jede begrenzte Sponsoren-Anfrage pro Saison.",
    effectEn: "+20% base sponsor income, +10% pitch payouts & 55% Mega-Deal odds",
    effectDe: "+20% Basis-Sponsoreneinnahmen, +10% Pitch-Bonus & 55% Mega-Deal-Chance",
    cost: 15
  },
  'rosinenpicker': {
    id: 'rosinenpicker',
    nameEn: "Bargain Hunter",
    nameDe: "Rosinenpicker",
    icon: "fa-tags",
    descEn: "Unrivaled market acumen — trims transfer fees across Red/Yellow/Green squad-need profiles in the uncapped market and boosts Key signing impact.",
    descDe: "Meisterhafte Transferverhandlungen — senkt Ablösen über alle Rot/Gelb/Grün-Zielprofile im unbegrenzten Markt und stärkt Schlüsselspieler-Transfers.",
    effectEn: "-20% fees on uncapped Red/Yellow/Green targets, +1 OVR on Key signings",
    effectDe: "-20% Kosten auf unbegrenzte Rot/Gelb/Grün-Ziele, +1 GES bei Key-Transfers",
    cost: 15
  },
  'untouchable': {
    id: 'untouchable',
    nameEn: "Board Darling",
    nameDe: "Unkuendbar",
    icon: "fa-shield-halved",
    descEn: "Board expectations are heavily relaxed. You won't be fired for missing targets, letting you survive rebuilds and relegation battles.",
    descDe: "Die Erwartungen des Vorstands sind stark gelockert — du kannst auch bei verfehlten Zielen oder Abstieg weiter aufbauen.",
    effectEn: "Immune to Board sackings (WHYDFML protocol bypass).",
    effectDe: "Immun gegen Entlassungen durch den Vorstand (WHYDFML-Schutz).",
    cost: 8
  },
  'star_magnet': {
    id: 'star_magnet',
    nameEn: "Star Magnet",
    nameDe: "Star-Magnet",
    icon: "fa-star",
    descEn: "Your elite reputation pulls top-tier talent in an uncapped market — slashing flop risk on Key signings and keeping multi-signing disruption in check.",
    descDe: "Dein exzellenter Ruf zieht Top-Talente im unbegrenzten Transfermarkt an und senkt das Flop-Risiko bei Mehrfach-Transfers.",
    effectEn: "-15% Key flop risk, +1 OVR on Key signings & caps multi-deal risk at +10%",
    effectDe: "-15% Flop-Risiko & +1 GES bei Key-Transfers (max. +10% Mehrfach-Risiko)",
    cost: 15
  },
  'tactical_mastermind': {
    id: 'tactical_mastermind',
    nameEn: "Tactical Genius",
    nameDe: "Spielstil-Meister",
    icon: "fa-chess-knight",
    descEn: "Sharpens match simulations with a tactical edge and unlocks full opponent system & odds scouting during Cup and Decision Day ties.",
    descDe: "Perfektioniert die Taktik in der Simulation und entschleiert Gegner-Taktik sowie Quoten in Pokal- & Entscheidungsspielen.",
    effectEn: "+2 OVR tactical bonus & reveals Cup / Decision Day tactics & odds",
    effectDe: "+2 GES taktischer Bonus & entschleiert Pokal-/Entscheidungsspiel-Taktik",
    cost: 15
  }
};

export const calculateInitialReputation = (baseOvr: number): number => {
  // Worst club by OVR (40) = 1, Best club by OVR (92+) = 100
  return Math.min(100, Math.max(1, Math.round(1 + ((baseOvr - 40) / 52) * 99)));
};

export const calculateClubReputation = (baseOvr: number, tier: number = 1): number => {
  // Worst club by OVR (35, League 5) = 1, Best club by OVR (92+, League 1) = 100
  const ovrFactor = Math.max(0, (baseOvr - 35) / 57) * 78;
  const tierBonus = (6 - Math.min(5, Math.max(1, tier))) * 4.4;
  return Math.min(100, Math.max(1, Math.round(ovrFactor + tierBonus)));
};

export const getMaxReputationForTier = (tier: number = 1): number => {
  if (tier <= 1) return 100;
  if (tier === 2) return 75;
  if (tier === 3) return 60;
  if (tier === 4) return 50;
  return 42; // Tier 5 and below: amateur/grassroots leagues
};

export interface ManagerStandingInfo {
  title: string;
  shortTitle: string;
  badge: string;
  color: string;
  icon: string;
  desc: string;
}

export const getManagerStandingTier = (
  score: number,
  tier: number = 1,
  isDe: boolean = false
): ManagerStandingInfo => {
  const normTier = Math.max(1, tier || 1);

  // TIER 1: The Only Tier Where Global Elite & Continental Status Can Exist
  if (normTier === 1) {
    if (score >= 85) {
      return {
        title: isDe ? 'Weltklasse-Direktor' : 'Global Elite Director',
        shortTitle: isDe ? 'Weltklasse' : 'Global Elite',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-[0_0_20px_rgba(245,158,11,0.25)]',
        color: 'text-amber-400',
        icon: 'fa-crown',
        desc: isDe
          ? 'Weltweite Verehrung im Spitzenfußball. Die renommiertesten Weltvereine werben aktiv um Ihre Unterschrift.'
          : "Commands universal reverence in world football. The planet's most prestigious superclubs will actively court your signature."
      };
    }
    if (score >= 70) {
      return {
        title: isDe ? 'Kontinentales Schwergewicht' : 'Continental Heavyweight',
        shortTitle: isDe ? 'Kontinental' : 'Continental',
        badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-[0_0_20px_rgba(56,189,248,0.25)]',
        color: 'text-sky-400',
        icon: 'fa-globe',
        desc: isDe
          ? 'Nachgewiesene kontinentale Klasse. Geachtet von Spitzenklubs und Titelanwärtern der europäischen Top-Ligen.'
          : 'Proven European & continental pedigree. Respected by top-flight boards and ambitious title contenders across major leagues.'
      };
    }
    if (score >= 50) {
      return {
        title: isDe ? 'Etablierter Erstliga-Direktor' : 'Established Director',
        shortTitle: isDe ? 'Etabliert' : 'Established',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 shadow-[0_0_20px_rgba(16,185,129,0.25)]',
        color: 'text-emerald-400',
        icon: 'fa-award',
        desc: isDe
          ? 'Solide Erstliga-Erfolgsbilanz. Das Vertrauen des Vorstands in Budgetdisziplin und sportliche Stabilität ist gesichert.'
          : 'Solid top-flight track record. Trusted to build sustainable squads, manage budgets cleanly, and compete in the first division.'
      };
    }
    if (score >= 35) {
      return {
        title: isDe ? 'Aufstrebender Erstliga-Direktor' : 'Developing Director',
        shortTitle: isDe ? 'Aufstrebend' : 'Developing',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-arrow-trend-up',
        desc: isDe
          ? 'Baut taktische Autorität im Oberhaus auf. Eine starke Saison oder Pokallauf festigt den Status nachhaltig.'
          : 'Building tactical authority and market stature in the top flight. A breakout season or cup run will propel you into contention.'
      };
    }
    return {
      title: isDe ? 'Unter Druck' : 'Precarious Standing',
      shortTitle: isDe ? 'Unter Druck' : 'Under Pressure',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      color: 'text-rose-400',
      icon: 'fa-triangle-exclamation',
      desc: isDe
        ? 'Autorität angezählt. Unter scharfer Medienbeobachtung – braucht dringend Siege für den Klassenerhalt.'
        : 'Managerial authority is strained. Under media scrutiny—urgently needs positive results to restore industry respect.'
    };
  }

  // TIER 2: Second Division (Global Elite & Continental Impossible)
  if (normTier === 2) {
    if (score >= 65) {
      return {
        title: isDe ? 'Aufstiegs-Favorit' : 'National Contender',
        shortTitle: isDe ? 'Aufstiegs-Favorit' : 'National Contender',
        badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-[0_0_20px_rgba(56,189,248,0.25)]',
        color: 'text-sky-400',
        icon: 'fa-shield-halved',
        desc: isDe
          ? 'Herausragender Zweitliga-Stratege auf dem Sprung ins Oberhaus. (Erstliga-Zugehörigkeit erforderlich für Kontinental & Weltklasse).'
          : 'Top-tier second division pedigree poised for top-flight promotion. (Tier 1 is required for Continental & Global Elite standing).'
      };
    }
    if (score >= 48) {
      return {
        title: isDe ? 'Etablierter Zweitliga-Direktor' : 'Established D2 Director',
        shortTitle: isDe ? 'Etabliert Liga 2' : 'Established D2',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
        color: 'text-emerald-400',
        icon: 'fa-award',
        desc: isDe
          ? 'Erfahrener Zweitliga-Baumeister. Kompetent bei Kaderplanung und ausgeglichenen Finanzen.'
          : 'Reliable second division operator trusted to manage budgets and challenge for top-flight promotion.'
      };
    }
    if (score >= 32) {
      return {
        title: isDe ? 'Aufstrebend Liga 2' : 'Developing Director',
        shortTitle: isDe ? 'Aufstrebend' : 'Developing',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-arrow-trend-up',
        desc: isDe
          ? 'Kämpft um Etablierung in der zweiten Liga. Ein starkes Jahr eröffnet neue Perspektiven.'
          : 'Establishing tactical authority in the second tier. Working towards top-flight promotion.'
      };
    }
    return {
      title: isDe ? 'Unter Druck' : 'Precarious Standing',
      shortTitle: isDe ? 'Unter Druck' : 'Under Pressure',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      color: 'text-rose-400',
      icon: 'fa-triangle-exclamation',
      desc: isDe
        ? 'Abstiegssorgen in Liga 2. Das Vertrauen der Vereinsführung wankt.'
        : 'Second division relegation peril. Board confidence is shaky.'
    };
  }

  // TIER 3: Professional Third Tier
  if (normTier === 3) {
    if (score >= 52) {
      return {
        title: isDe ? 'Drittliga-Größe' : 'Pro Division Standout',
        shortTitle: isDe ? 'Drittliga-Elite' : 'Pro Standout',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
        color: 'text-emerald-400',
        icon: 'fa-award',
        desc: isDe
          ? 'Respektierter Profi-Trainer der 3. Liga mit Aufstiegsambitionen. (Weltklasse ist nur in Liga 1 möglich).'
          : 'Proven 3rd division tactician with strong promotion credentials. (Global Elite is strictly exclusive to Tier 1).'
      };
    }
    if (score >= 38) {
      return {
        title: isDe ? 'Etablierter Drittliga-Direktor' : 'Established D3 Director',
        shortTitle: isDe ? 'Etabliert Liga 3' : 'Established D3',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-circle-check',
        desc: isDe
          ? 'Verlässlicher Profi-Trainer für das operative Drittliga-Geschäft.'
          : 'Trusted operator in professional lower leagues under tight budgets.'
      };
    }
    if (score >= 25) {
      return {
        title: isDe ? 'Aufstrebend Liga 3' : 'Developing Director',
        shortTitle: isDe ? 'Aufstrebend' : 'Developing',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-arrow-trend-up',
        desc: isDe ? 'Kämpft um Konstanz in der 3. Liga.' : 'Working to consolidate pro standing in the 3rd tier.'
      };
    }
    return {
      title: isDe ? 'Unter Druck' : 'Precarious Standing',
      shortTitle: isDe ? 'Unter Druck' : 'Under Pressure',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      color: 'text-rose-400',
      icon: 'fa-triangle-exclamation',
      desc: isDe ? 'Drohender Abstieg in den Amateurbereich.' : 'Facing drop to regional semi-pro divisions.'
    };
  }

  // TIER 4: Regional / Semi-Pro Tier
  if (normTier === 4) {
    if (score >= 42) {
      return {
        title: isDe ? 'Regionalliga-Größe' : 'Regional Standout',
        shortTitle: isDe ? 'Regional-Elite' : 'Regional Standout',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
        color: 'text-emerald-400',
        icon: 'fa-location-dot',
        desc: isDe
          ? 'Prägende Persönlichkeit der Regionalliga. (Erstliga-Aufstieg nötig für höhere nationale Weihen).'
          : 'Dominant figure in regional semi-pro football. (Must climb to higher tiers for national prestige).'
      };
    }
    if (score >= 28) {
      return {
        title: isDe ? 'Etablierter Regionalliga-Direktor' : 'Established Semi-Pro',
        shortTitle: isDe ? 'Etabliert Semi-Pro' : 'Established Semi-Pro',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-circle-check',
        desc: isDe ? 'Solider Trainer für semi-professionellen Ligafußball.' : 'Solid manager for semi-pro competition.'
      };
    }
    if (score >= 18) {
      return {
        title: isDe ? 'Aufstrebend Semi-Pro' : 'Developing Director',
        shortTitle: isDe ? 'Aufstrebend' : 'Developing',
        badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
        color: 'text-zinc-300',
        icon: 'fa-arrow-trend-up',
        desc: isDe ? 'Sammelt Erfahrung in der 4. Liga.' : 'Building foundation in the 4th tier.'
      };
    }
    return {
      title: isDe ? 'Unter Druck' : 'Precarious Standing',
      shortTitle: isDe ? 'Unter Druck' : 'Under Pressure',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      color: 'text-rose-400',
      icon: 'fa-triangle-exclamation',
      desc: isDe ? 'Gefahr des Abstiegs in die Oberliga.' : 'Risk of dropping to local amateur tiers.'
    };
  }

  // TIER 5+: Grassroots & Amateur Leagues (Oberliga, 5th Tier & below)
  // GLOBAL ELITE & CONTINENTAL ARE STRICTLY IMPOSSIBLE HERE
  if (score >= 32) {
    return {
      title: isDe ? 'Amateur-Größe' : 'Grassroots Stalwart',
      shortTitle: isDe ? 'Amateur-Größe' : 'Grassroots Stalwart',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 shadow-[0_0_15px_rgba(16,185,129,0.2)]',
      color: 'text-emerald-400',
      icon: 'fa-seedling',
      desc: isDe
        ? 'Geachtete Persönlichkeit im regionalen Amateurfußball. (Weltklasse-Status ist ausschließlich in Liga 1 erreichbar).'
        : 'Respected grassroots director commanding local authority in amateur football. (Global Elite is strictly exclusive to Tier 1).'
    };
  }
  if (score >= 22) {
    return {
      title: isDe ? 'Etablierter Amateur-Direktor' : 'Established Grassroots Director',
      shortTitle: isDe ? 'Etabliert Amateur' : 'Established Amateur',
      badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
      color: 'text-zinc-300',
      icon: 'fa-circle-check',
      desc: isDe
        ? 'Solides Ansehen im lokalen Vereinsfußball. Verlässlicher Amateur-Übungsleiter.'
        : 'Solid local standing in grassroots football. Trusted by amateur boards.'
    };
  }
  if (score >= 14) {
    return {
      title: isDe ? 'Aufstrebend Amateur' : 'Developing Amateur Director',
      shortTitle: isDe ? 'Aufstrebend' : 'Developing',
      badge: 'bg-zinc-500/20 text-zinc-300 border-zinc-400/40',
      color: 'text-zinc-400',
      icon: 'fa-arrow-trend-up',
      desc: isDe ? 'Erste Schritte auf der Trainerbank der 5. Liga.' : 'Starting out in the lower tiers of the football pyramid.'
    };
  }
  return {
    title: isDe ? 'Unter Druck' : 'Precarious Standing',
    shortTitle: isDe ? 'Unter Druck' : 'Under Pressure',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    color: 'text-rose-400',
    icon: 'fa-triangle-exclamation',
    desc: isDe ? 'Erfolglose Amateursaison. Der Vorstand berät über Konsequenzen.' : 'Struggling in amateur tier. Board considering replacement.'
  };
};

export const getManagerStandingShortTitle = (
  rep: number,
  tier: number = 1,
  isDe: boolean = false
): string => {
  return getManagerStandingTier(rep, tier, isDe).shortTitle;
};


export const STARTING_BUDGETS: Record<number, number> = { 1: 30000, 2: 8000, 3: 2500, 4: 800, 5: 250, 6: 120, 7: 60, 8: 40, 9: 30, 10: 20, 11: 10 };

export const getStartingBudget = (tier: number, country: string = 'GER'): number => {
  const base = STARTING_BUDGETS[tier] || 10;
  const cMult = getCountryMult(country);
  return Math.max(1, Math.round(base * cMult));
};

export const getCreditLimit = (tier: number, country: string = 'GER'): number => {
  const limits = [0, 180000, 55000, 18000, 7000, 3000, 1400, 800, 450, 250, 140, 75];
  const baseLimit = limits[tier] || 75;
  const cMult = getCountryMult(country);
  return Math.round(baseLimit * cMult);
};

export const getClubMaxBankLoan = (
  clubOrTier: number | { tier: number; country?: string; stadium?: number; baseOvr?: number; fanBase?: number },
  countryOrBudget?: string | number,
  reputation: number = 50
): number => {
  const isObj = typeof clubOrTier === 'object' && clubOrTier !== null;
  const tier: number = isObj ? (clubOrTier.tier || 1) : (typeof clubOrTier === 'number' ? clubOrTier : 1);
  const country: string = isObj ? (clubOrTier.country || 'GER') : (typeof countryOrBudget === 'string' ? countryOrBudget : 'GER');
  const currentBudget: number = isObj && typeof countryOrBudget === 'number' ? countryOrBudget : 0;
  const cMult = getCountryMult(country);
  const league = getLeagueInfo(tier, country);

  // 1. Division Baseline Borrowing Capacity
  const baseBudgets: Record<number, number> = {
    1: 30000, // €30M base for mid-table Tier 1
    2: 9000,  // €9.0M base for Tier 2
    3: 3000,  // €3.0M base for Tier 3
    4: 1000,  // €1.0M base for Tier 4
    5: 350,   // €350K base for Tier 5
    6: 150,   // €150K base for Tier 6
    7: 80,    // €80K base for Tier 7
    8: 50,
    9: 30,
    10: 20,
    11: 10,
  };
  const divisionBase = (baseBudgets[tier] || 20) * cMult;

  // If passed only tier and country (e.g. legacy/simple callers), return division base
  if (!isObj) {
    return Math.max(10, Math.round(divisionBase));
  }

  // 2. Dynamic Club Stature Scaling (Grows dynamically as player expands stadium, signs stars, and builds reputation)
  const stadBase = league.attBase || 30000;
  const avgOvr = league.avgOvr || (tier === 1 ? 80 : 70);

  // Stadium Scale: Ratio of club's stadium capacity vs division benchmark (e.g. 85,000 / 35,000 = 2.43x)
  const userStadium = clubOrTier.stadium || stadBase;
  const stadiumRatio = Math.max(0.6, Math.min(3.0, userStadium / stadBase));

  // Squad Quality Scale: Ratio of squad OVR vs division benchmark
  const userOvr = clubOrTier.baseOvr || avgOvr;
  const ovrRatio = Math.max(0.7, Math.min(1.4, userOvr / avgOvr));

  // Reputation Factor: 0.8 at low rep, up to 1.5 at 100 reputation
  const repFactor = 0.8 + (Math.max(0, Math.min(100, reputation)) / 100) * 0.7;

  // Fanbase Scale: Ratio of club's fanbase vs division global fanbase benchmark (global commercial brand collateral)
  const fanBenchmark = tier === 1 ? 800000 : tier === 2 ? 200000 : tier === 3 ? 60000 : (league.attBase || 5000) * 2;
  const rawFanRatio = (clubOrTier.fanBase || fanBenchmark) / fanBenchmark;
  const fanMultiplier = Math.max(0.85, Math.min(1.65, Math.pow(Math.max(0.5, rawFanRatio), 0.25)));

  // Combined Dynamic Stature Multiplier (e.g. Real Madrid / Superclub scales to ~3.5x - 6.0x)
  const statureMultiplier = stadiumRatio * Math.pow(ovrRatio, 2.0) * repFactor * fanMultiplier;
  let maxFacility = Math.round(divisionBase * statureMultiplier);

  // 3. Dynamic Debt Coverage ("Once-in-a-Lifetime Debt Escape")
  // If the club is in severe debt, the bank structures the loan to clear the entire debt plus an operational working capital buffer!
  if (currentBudget < 0) {
    const debtAbs = Math.abs(currentBudget);
    // Buffer scaled to club size: larger clubs have higher payrolls, so they need a larger operational cushion
    const operatingBuffer = Math.round(Math.max(divisionBase * 0.25, debtAbs * 0.15));
    const debtRescueAmount = debtAbs + operatingBuffer;

    // Facility expands to cover the debt rescue amount
    maxFacility = Math.max(maxFacility, debtRescueAmount);
  }

  // Absolute division credit cap to protect realism
  const creditCap = getCreditLimit(tier, country);
  return Math.min(creditCap, Math.max(10, maxFacility));
};

export interface LoanTermOption {
  years: 10 | 15 | 25;
  annualRatePct: number;
  totalInterestPct: number;
  annualPayment: number;
  totalRepayment: number;
  taglineEn: string;
  taglineDe: string;
  descEn: string;
  descDe: string;
}

export const getLoanOptions = (
  principal: number,
  creditRateMultiplier: number = 1.0
): LoanTermOption[] => {
  const safeMult = Number.isFinite(creditRateMultiplier)
    ? Math.max(0.75, Math.min(1.6, creditRateMultiplier))
    : 1.0;

  const buildTerm = (
    years: 10 | 15 | 25,
    baseInterestFraction: number,
    taglineEn: string,
    taglineDe: string,
    descEn: string,
    descDe: string
  ): LoanTermOption => {
    const adjustedInterestFraction = baseInterestFraction * safeMult;
    const totalRepayment = Math.round(principal * (1 + adjustedInterestFraction));
    const annualPayment = Math.max(1, Math.round(totalRepayment / years));
    const totalInterestPct = Math.round(adjustedInterestFraction * 1000) / 10;
    const annualRatePct = Math.round(((1 + adjustedInterestFraction) / years) * 1000) / 10;
    return {
      years,
      annualRatePct,
      totalInterestPct,
      annualPayment,
      totalRepayment,
      taglineEn,
      taglineDe,
      descEn,
      descDe,
    };
  };

  return [
    buildTerm(
      10,
      0.25,
      'Fast Amortization',
      'Schnelle Tilgung',
      'Heavier annual operating burden, but clears the debt liability in a decade.',
      'Höhere jährliche Belastung, befreit den Verein aber nach 10 Jahren komplett von Schulden.'
    ),
    buildTerm(
      15,
      0.425,
      'Balanced Standard',
      'Ausgewogener Standard',
      'Industry standard commercial facility. Sustainable annual impact for established clubs.',
      'Klassischer Standardkredit. Ausgewogene Jahresrate für gesunden Spielbetrieb.'
    ),
    buildTerm(
      25,
      0.75,
      'Long-Term Bond',
      'Langläufer-Anleihe',
      'Lowest annual cash flow drain, but commits the balance sheet to a quarter-century obligation.',
      'Geringste jährliche Belastung, bindet die Bilanz jedoch über 25 Spielzeiten.'
    ),
  ];
};
export const YOUTH_GRAD_ODDS: Record<number, number> = { 1: 0.40, 2: 0.60, 3: 0.75, 4: 0.88, 5: 0.95, 6: 0.98, 7: 1.0, 8: 1.0, 9: 1.0, 10: 1.0, 11: 1.0 };

export const PHILOSOPHIES: Record<string, PhilosophyInfo> = {
  'Total Football': {
    icon: 'fa-fire',
    color: 'text-orange-500',
    en: 'Fluid Attack & High Entertainment',
    de: 'Offensivspektakel & Ballzauber',
    gfMod: 1.18,
    gaMod: 1.10,
    perkEn: '+12% Fanbase Growth & +1 Home OVR Boost',
    perkDe: '+12% Fanwachstum & +1 Heim-GES-Bonus',
    effectDescEn: 'Thrills supporters and fills stadiums with high-scoring attacking play.',
    effectDescDe: 'Begeistert Fans und fuellt das Stadion durch torreiche Offensiv-Action.',
    ovrBonusType: 'home'
  },
  'Gegenpressing': {
    icon: 'fa-bolt',
    color: 'text-yellow-400',
    en: 'High-Intensity Chaos & Pressing',
    de: 'Gegenpressing & Chaos-Umschaltspiel',
    gfMod: 1.28,
    gaMod: 1.22,
    perkEn: '+3 OVR Giant-Killer Boost vs Stronger Teams & Cup Matches',
    perkDe: '+3 GES Underdog-Bonus gegen staerkere Klubs & im Pokal',
    effectDescEn: 'Overwhelms superior opponents in cup ties and derby clashes with frantic intensity.',
    effectDescDe: 'Ueberrumpelt staerkere Gegner im Pokal und in Derbys durch extremes Tempo.',
    ovrBonusType: 'underdog'
  },
  'Tiki-Taka': {
    icon: 'fa-diagram-project',
    color: 'text-blue-500',
    en: 'Positional Control & Possession',
    de: 'Dominanter Ballbesitz & Spielkontrolle',
    gfMod: 0.88,
    gaMod: 0.72,
    perkEn: '+15% Sponsor Income & +2 OVR vs Weaker Opponents (Req. 60+ OVR)',
    perkDe: '+15% Sponsoreneinnahmen & +2 GES gegen schwaechere Klubs (Ab GES 60)',
    effectDescEn: 'Dictates game rhythm to reliably beat weaker teams and attract prestige sponsors.',
    effectDescDe: 'Diktierte den Rhythmus, vermeidet Ausrutscher und lockt Edel-Sponsoren an.',
    ovrBonusType: 'dominance'
  },
  'Defensive': {
    icon: 'fa-shield-halved',
    color: 'text-emerald-400',
    en: 'Catenaccio & Relegation Fortress',
    de: 'Bollwerk & Ergebnis-Sicherung',
    gfMod: 0.62,
    gaMod: 0.52,
    perkEn: '-40% Goal Difference Damage & +1 Season Grace in Debt/Relegation',
    perkDe: '-40% Tordifferenz-Schaden & +1 Saison Schonfrist bei Abstiegssorgen',
    effectDescEn: 'Locks down matches to secure crucial 1-0 or 0-0 draws when fighting for survival.',
    effectDescDe: 'Vernagelt das Tor und erkaempft dreckige 1:0 Siege im Abstiegskampf.',
    ovrBonusType: 'catenaccio'
  },
  'Direct Counter': {
    icon: 'fa-gauge-high',
    color: 'text-cyan-400',
    en: 'Vertical Counter-Attack & Speed',
    de: 'Umschaltspiel & Vertikal-Konter',
    gfMod: 1.05,
    gaMod: 0.88,
    perkEn: '+2 OVR Away Match Master & -10% Squad Upgrade Costs in Lower Leagues',
    perkDe: '+2 GES Auswaerts-Bonus & -10% Upgrade-Kosten in tiefen Ligen',
    effectDescEn: 'Punishes high-line teams away from home and optimizes budget in lower leagues.',
    effectDescDe: 'Bestraft hoch stehende Gegner auswaerts und schont das Transferbudget.',
    ovrBonusType: 'away'
  },
  'Catenaccio': {
    icon: 'fa-shield-halved',
    color: 'text-emerald-400',
    en: 'Catenaccio & Relegation Fortress',
    de: 'Bollwerk & Ergebnis-Sicherung',
    gfMod: 0.62,
    gaMod: 0.52,
    perkEn: '-40% Goal Difference Damage & +1 Season Grace in Debt/Relegation',
    perkDe: '-40% Tordifferenz-Schaden & +1 Saison Schonfrist bei Abstiegssorgen',
    effectDescEn: 'Locks down matches to secure crucial 1-0 or 0-0 draws when fighting for survival.',
    effectDescDe: 'Vernagelt das Tor und erkaempft dreckige 1:0 Siege im Abstiegskampf.',
    ovrBonusType: 'catenaccio'
  },
  'Park the Bus': {
    icon: 'fa-shield-halved',
    color: 'text-emerald-400',
    en: 'Catenaccio & Relegation Fortress',
    de: 'Bollwerk & Ergebnis-Sicherung',
    gfMod: 0.62,
    gaMod: 0.52,
    perkEn: '-40% Goal Difference Damage & +1 Season Grace in Debt/Relegation',
    perkDe: '-40% Tordifferenz-Schaden & +1 Saison Schonfrist bei Abstiegssorgen',
    effectDescEn: 'Locks down matches to secure crucial 1-0 or 0-0 draws when fighting for survival.',
    effectDescDe: 'Vernagelt das Tor und erkaempft dreckige 1:0 Siege im Abstiegskampf.',
    ovrBonusType: 'catenaccio'
  }
};

export const normalizeTactic = (style?: string): string => {
  if (!style) return 'Total Football';
  const s = style.trim().toLowerCase();
  if (s === 'catenaccio' || s === 'park the bus' || s === 'defensive') return 'Defensive';
  if (s === 'tiki-taka' || s === 'possession') return 'Tiki-Taka';
  if (s === 'gegenpressing' || s === 'gegenpress' || s === 'pressing') return 'Gegenpressing';
  if (s === 'direct counter' || s === 'counter' || s === 'counter-attack' || s === 'wing play') return 'Direct Counter';
  if (s === 'total football' || s === 'attacking') return 'Total Football';
  return style;
};

export const isTacticalSynergy = (coachStyle?: string, clubTactic?: string): boolean => {
  if (!coachStyle || !clubTactic) return false;
  if (coachStyle.trim().toLowerCase() === clubTactic.trim().toLowerCase()) return true;
  return normalizeTactic(coachStyle) === normalizeTactic(clubTactic);
};

export const TACTICS = PHILOSOPHIES;

export const rand = (min: number, max: number): number => Math.floor(Math.random() * (max - min + 1)) + min;




export const formatMoney = (val: number | string, country?: string): string => {
  return formatMoneyWithCountry(val, country);
};

export type ClubAttendanceProfile = 'giant' | 'challenger' | 'standard';

// National & Continental Giants (both real names and non-mod aliases)
const GIANT_BY_COUNTRY: Record<string, string[]> = {
  GER: [
    'bayern munchen', 'bayern munich', 'bavaria', 'munich red',
    'borussia dortmund', 'bvb', 'westfalen dortmund', 'borussia west', 'schalke', 'gelsenkirchen',
    'hamburger sv', 'hamburg sv', 'hamburg blue', 'eintracht frankfurt', 'concordia frankfurt', 'frankfurt eagles',
    'vfb stuttgart', 'vfl stuttgart', 'stuttgart red', 'cannstatt', '1. fc koln', 'fc koln', 'domstadt koln', 'cologne',
    'monchengladbach', 'gladbach', 'werder bremen', 'weser bremen', 'kaiserslautern',
    'hertha bsc', 'hertha berlin', 'spree berlin west', 'berlin blue', 'nurnberg', 'nuernberg',
    'hannover 96', 'fortuna dusseldorf', 'fortuna duesseldorf', 'rhein dusseldorf'
  ],
  ENG: [
    'manchester united', 'man utd', 'manchester red', 'man red', 'liverpool', 'merseyside red',
    'arsenal', 'north london red', 'manchester city', 'man city', 'manchester blue', 'man blue',
    'chelsea', 'london blue', 'west london blue', 'tottenham', 'london white', 'north london white',
    'newcastle', 'tyneside', 'aston villa', 'birmingham claret', 'west ham', 'east london', 'everton', 'merseyside blue',
    'sunderland', 'leeds', 'nottingham forest', 'leicester', 'sheffield wednesday',
    'sheffield united', 'derby county', 'southampton', 'wolverhampton', 'wolves'
  ],
  ESP: [
    'real madrid', 'madrid fc', 'madrid white', 'madrid blanco', 'fc barcelona', 'catalonia', 'catalunya',
    'atletico de madrid', 'atletico madrid', 'madrid red', 'madrid rojo', 'athletic club', 'bilbao',
    'real betis', 'betis', 'sevilla', 'valencia'
  ],
  ITA: [
    'inter', 'internazionale', 'milan blue', 'milano blue', 'milano nerazzurro',
    'ac milan', 'milan red', 'milano red', 'milano rossonero',
    'juventus', 'piemonte calcio', 'torino b-w', 'torino bianconero',
    'napoli', 'naples', 'as roma', 'roma giallorosso', 'rome yellow', 'lazio', 'rome blue'
  ],
  FRA: [
    'paris saint-germain', 'paris sg', 'psg', 'olympique de marseille', 'olympique marseille',
    'olympique lyonnais', 'olympique lyon', 'rc lens', 'lens', 'lille',
    'saint-etienne', 'saint etienne', 'bordeaux', 'girondins', 'nantes'
  ],
  POR: ['sl benfica', 'lisboa red', 'lisboa vermelho', 'fc porto', 'porto azul', 'sporting cp', 'sporting lisbon', 'lisboa green', 'lisboa verde'],
  SCO: ['celtic', 'glasgow green', 'rangers', 'glasgow blue'],
  NED: ['ajax', 'feyenoord', 'psv', 'fc twente', 'twente'],
  BEL: ['club brugge', 'anderlecht', 'standard liege', 'standard liège', 'krc genk', 'royal antwerp', 'kaa gent', 'union saint-gilloise'],
  TUR: ['galatasaray', 'galata', 'fenerbahce', 'kadikoy', 'besiktas', 'kartal bogazici', 'trabzonspor', 'karadeniz trabzon'],
  GRE: ['olympiacos', 'piraeus', 'panathinaikos', 'aek athens', 'paok'],
  CRO: ['hajduk split', 'hajduk', 'dinamo zagreb'],
  BRA: ['flamengo', 'corinthians', 'palmeiras', 'sao paulo', 'gremio', 'internacional', 'cruzeiro', 'atletico mineiro', 'bahia', 'vasco', 'santos', 'botafogo', 'fluminense', 'fortaleza', 'athletico paranaense'],
  ARG: ['river plate', 'boca juniors', 'racing club', 'ca independiente', 'club atletico independiente', 'san lorenzo', 'rosario central', 'newell', 'talleres'],
  MEX: ['club america', 'cf america', 'guadalajara', 'chivas', 'tigres', 'monterrey', 'cruz azul', 'pumas'],
  USA: ['atlanta united', 'seattle sounders', 'inter miami', 'la galaxy', 'lafc', 'los angeles fc', 'charlotte fc', 'fc cincinnati', 'cincinnati', 'portland timbers', 'nashville'],
  JPN: ['urawa', 'yokohama f. marinos', 'yokohama marinos', 'fc tokyo', 'gamba osaka', 'nagoya', 'albirex'],
  KOR: ['fc seoul', 'ulsan hd', 'ulsan hyundai', 'jeonbuk', 'suwon samsung'],
  COL: ['atletico nacional', 'millonarios', 'america de cali', 'junior', 'santa fe', 'independiente medellin'],
  PER: ['universitario', 'alianza lima', 'sporting cristal'],
  CHI: ['colo-colo', 'colo colo', 'universidad de chile', 'universidad catolica'],
  ECU: ['barcelona sc', 'liga de quito', 'ldu quito', 'emelec'],
  IDN: ['persija', 'persib', 'persebaya'],
  IND: ['mohun bagan', 'east bengal', 'kerala blasters'],
  POL: ['legia', 'lech poznan'],
  AUT: ['rapid wien', 'sturm graz', 'salzburg'],
  SUI: ['young boys', 'fc basel', 'basel'],
  DEN: ['kobenhavn', 'copenhagen', 'brondby'],
  SWE: ['aik', 'hammarby', 'malmo', 'djurgarden'],
  NOR: ['rosenborg', 'brann']
};

// Strong Secondary Challengers & Cult Lower-League Sleeping Giants
const CHALLENGER_BY_COUNTRY: Record<string, string[]> = {
  POR: [
    'sc braga', 'braga vermelho', 'vitoria sc', 'vitoria de guimaraes', 'vitoria fc', 'vitoria de setubal',
    'guimaraes', 'boavista', 'porto xadrez', 'maritimo', 'funchal verde',
    'belenenses', 'belem', 'academica', 'coimbra', 'setubal', 'leiria', 'beira-mar', 'beira mar',
    'farense', 'rio ave', 'pacos de ferreira', 'estrela da amadora'
  ],
  SCO: [
    'heart of midlothian', 'edinburgh maroon', 'hibernian', 'edinburgh green', 'aberdeen',
    'dundee united', 'dundee fc', 'motherwell', 'kilmarnock', 'partick thistle',
    'dunfermline', 'falkirk', 'st mirren', 'st johnstone'
  ],
  NED: [
    'az alkmaar', 'utrecht', 'heerenveen', 'groningen', 'vitesse', 'nac breda',
    'ado den haag', 'de graafschap', 'willem ii', 'roda jc', 'cambuur',
    'sparta rotterdam', 'nec nijmegen', 'pec zwolle', 'heracles'
  ],
  BEL: [
    'cercle brugge', 'kv mechelen', 'charleroi', 'beerschot', 'zulte waregem',
    'sint-truiden', 'stvv', 'beveren', 'lokeren', 'lierse', 'kortrijk', 'westerlo', 'oh leuven'
  ],
  TUR: [
    'bursaspor', 'yesil bursa', 'eskisehirspor', 'anadolu eskisehir', 'kocaelispor', 'korfez kocaeli',
    'amed', 'diyar amed', 'samsunspor', 'samsun 19', 'goztepe', 'izmir goztepe',
    'sakaryaspor', 'adana demirspor', 'ankaragucu', 'konyaspor', 'antalyaspor',
    'altay', 'gaziantep', 'kayserispor', 'sivasspor', 'denizlispor', 'boluspor', 'elazigspor'
  ],
  GRE: ['aris', 'ofi', 'larissa', 'iraklis'],
  CRO: ['rijeka', 'osijek'],
  POL: ['wisla krakow', 'widzew', 'gornik zabrze', 'slask wroclaw', 'jagiellonia', 'pogon szczecin', 'ruch chorzow', 'motor lublin', 'arka gdynia', 'cracovia', 'lechia gdansk', 'lks lodz'],
  AUT: ['austria wien', 'lask', 'gak', 'grazer ak', 'wacker innsbruck', 'admira'],
  SUI: ['zurich', 'st. gallen', 'st gallen', 'luzern', 'servette', 'grasshopper', 'sion', 'lausanne'],
  DEN: ['midtjylland', 'agf', 'aalborg', 'odense', 'esbjerg'],
  SWE: ['ifk goteborg', 'goteborg', 'elfsborg', 'norrkoping', 'helsingborg', 'orebro'],
  NOR: ['viking', 'valerenga', 'bodo', 'molde', 'fredrikstad', 'lillestrom', 'start'],
  SVK: ['slovan bratislava', 'spartak trnava', 'dac ', 'dunajska streda', 'zilina', 'kosice'],
  GER: [
    'dynamo dresden', 'dresden', 'alemannia aachen', 'aachen', '1860 munchen', 'munchen sechzig', 'munich lions',
    'hansa rostock', 'rostock', 'rot-weiss essen', 'rot weiss essen', 'r-w essen', 'msv duisburg', 'duisburg',
    'energie cottbus', 'cottbus', 'erzgebirge aue', 'osnabruck', 'waldhof mannheim', 'mannheim',
    'kickers offenbach', 'offenbach', 'hallescher', 'chemie halle', 'carl zeiss jena', 'kernberge jena',
    'lokomotive leipzig', 'dampflok leipzig', 'chemie leipzig', 'leutzsch-leipzig',
    'meppen', 'lubeck', 'zwickau', 'chemnitzer', 'himmelblau chemnitz',
    '1. fc magdeburg', 'fc magdeburg', 'elbe magdeburg', 'braunschweig',
    'karlsruher', 'karlsruhe', 'st. pauli', 'st pauli', 'bochum', 'bielefeld', 'preussen munster',
    'stuttgarter kickers', 'blau stuttgart', 'saarbrucken', 'ssv ulm', 'munsterstadt ulm',
    'wuppertaler', 'bergisch wuppertal', 'rot-weiss oberhausen', 'oberhausen',
    'fortuna koln', 'sudstadt koln', 'kfc uerdingen', 'uerdingen', 'grotenburg krefeld', 'wattenscheid',
    'borussia neunkirchen', 'ellerbach neunkirchen', 'eintracht trier', 'mosel trier',
    'bfc dynamo', 'weinrot hoh', 'hessen kassel', 'spvgg bayreuth', 'altstadt bayreuth',
    'vfb oldenburg', 'fsv frankfurt', 'frankfurt bornheim', 'tennis borussia', 'poststadion moabit',
    'babelsberg', 'sportfreunde siegen', 'leimbach siegen', 'stahl brandenburg', 'fc brandenburg',
    'unterhaching', 'sv sandhausen', 'hardtwald sandhausen', 'reutlingen',
    'greuther furth', 'kleeblatt furth', 'paderborn', 'heidenheim',
    'holstein kiel', 'forde kiel', 'union berlin', 'eisern kopenick',
    '1. fsv mainz', 'fsv mainz', 'mainz 05', 'karneval mainz', 'freiburg',
    'fc augsburg', 'fugger augsburg', 'vfl wolfsburg', 'autostadt wolfsburg'
  ],
  ENG: [
    'bradford', 'bolton', 'derby', 'portsmouth', 'charlton', 'barnsley', 'sheffield', 'birmingham',
    'wrexham', 'notts county', 'nottingham black-white', 'stockport', 'chesterfield', 'southend', 'oldham', 'ipswich', 'norwich',
    'middlesbrough', 'coventry', 'west brom', 'stoke', 'blackburn', 'preston', 'bristol city', 'bristol red',
    'swansea', 'cardiff', 'millwall', 'south bermondsey', 'queens park rangers', 'qpr', 'west london hoops', 'plymouth', 'hull city',
    'burnley', 'watford', 'huddersfield', 'blackpool', 'wigan', 'reading', 'luton',
    'carlisle', 'tranmere', 'birkenhead white', 'bury', 'york city', 'scunthorpe', 'torquay', 'hartlepool',
    'grimsby', 'swindon', 'port vale', 'burslem white', 'bristol rovers', 'wimbledon', 'crystal palace',
    'brighton', 'fulham', 'brentford', 'bournemouth'
  ],
  FRA: [
    'stade rennais', 'rennes', 'ogc nice', 'nice', 'strasbourg', 'toulouse', 'fc metz', 'metz',
    'auxerre', 'sochaux', 'nancy', 'bastia', 'sm caen', 'caen', 'valenciennes', 'le havre',
    'le mans', 'red star', 'saint-ouen', 'lorient', 'guingamp', 'troyes', 'grenoble', 'montpellier', 'reims',
    'angers', 'brest', 'clermont', 'monaco'
  ],
  ESP: [
    'deportivo de la coruna', 'deportivo la coruna', 'coruna', 'malaga', 'zaragoza',
    'sporting de gijon', 'sporting gijon', 'gijon', 'real oviedo', 'oviedo',
    'racing de santander', 'racing santander', 'cordoba', 'real murcia', 'las palmas',
    'cadiz', 'granada', 'valladolid', 'osasuna', 'pamplona', 'real sociedad', 'san sebastian',
    'villarreal', 'celta', 'vigo', 'espanyol', 'barcelona azul y blanco', 'rayo vallecano', 'vallecas',
    'tenerife', 'mallorca', 'elche', 'levante', 'hercules', 'recreativo', 'numancia',
    'gimnastic de tarragona', 'castellon', 'albacete', 'burgos', 'huesca', 'logrones'
  ],
  ITA: [
    'palermo', 'bari', 'sampdoria', 'genoa', 'catania', 'cesena', 'salernitana', 'modena',
    'reggiana', 'vicenza', 'foggia', 'pescara', 'avellino', 'parma', 'cagliari', 'bologna',
    'fiorentina', 'atalanta', 'torino', 'lecce', 'hellas verona', 'verona gialloblu', 'udinese', 'brescia', 'pisa',
    'padova', 'perugia', 'triestina', 'livorno', 'reggina', 'reggio calabria', 'messina',
    'spal', 'ternana', 'benevento', 'cosenza', 'crotone', 'piacenza', 'novara', 'siena',
    'ascoli', 'venezia', 'como', 'cremonese', 'empoli', 'frosinone', 'spezia', 'chievo'
  ],
  BRA: [
    'coritiba', 'ceara', 'goias', 'sport recife', 'ec vitoria', 'santa cruz', 'remo',
    'paysandu', 'nautico', 'parana', 'juventude', 'america mineiro', 'guarani',
    'ponte preta', 'figueirense', 'avai', 'criciuma', 'vila nova'
  ],
  ARG: [
    'estudiantes', 'gimnasia', 'velez', 'huracan', 'belgrano', 'colon', 'union de santa fe',
    'lanus', 'banfield', 'argentinos juniors', 'atletico tucuman', 'chacarita', 'ferro carril',
    'quilmes', 'instituto', 'san martin'
  ]
};

const CLUB_ATTENDANCE_PROFILE_CACHE = new Map<string, ClubAttendanceProfile>();

export const getClubAttendanceProfile = (clubName: string = '', country: string = 'GER'): ClubAttendanceProfile => {
  const code = normalizeCountryCode(country);
  const cacheKey = `${code}|${clubName}`;
  const cached = CLUB_ATTENDANCE_PROFILE_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  const rawLower = (clubName || '').toLowerCase().trim();
  if (!rawLower) return 'standard';
  const norm = /[^\x00-\x7F]/.test(rawLower)
    ? rawLower.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    : rawLower;

  // Explicit false-positive exclusions for regional/neighborhood namesake clubs
  const isExcludedFromGiant =
    (code === 'ENG' && (norm.includes('fc united') || norm.includes('united red'))) ||
    (code === 'SCO' && norm.includes('cove')) ||
    (code === 'BRA' && norm.includes('novorizontino')) ||
    (code === 'ARG' && norm.includes('rivadavia'));
  const isExcludedFromChallenger =
    (code === 'SCO' && (norm.includes('cove') || norm.includes('kelty'))) ||
    (code === 'ESP' && norm.includes('de los reyes'));

  let result: ClubAttendanceProfile = 'standard';
  const giants = GIANT_BY_COUNTRY[code];
  if (!isExcludedFromGiant && giants && giants.some((p) => norm === p || norm.includes(p))) {
    result = 'giant';
  } else if (
    (norm === 'paris' && code === 'FRA') ||
    (norm === 'marseille' && code === 'FRA') ||
    (norm === 'lyon' && code === 'FRA') ||
    (norm === 'roma' && code === 'ITA') ||
    (norm === 'porto' && code === 'POR') ||
    (norm === 'benfica' && code === 'POR') ||
    (norm === 'barcelona' && code === 'ESP') ||
    (norm === 'hamburg' && code === 'GER') ||
    (norm === 'fc bayern' && code === 'GER')
  ) {
    result = 'giant';
  } else if (code === 'SCO' && norm.includes('hearts') && !norm.includes('kelty')) {
    result = 'challenger';
  } else if ((norm === 'braga' && code === 'POR') || (norm === 'hull' && code === 'ENG')) {
    result = 'challenger';
  } else if (!isExcludedFromChallenger) {
    const challengers = CHALLENGER_BY_COUNTRY[code];
    if (challengers && challengers.some((p) => norm === p || norm.includes(p))) {
      result = 'challenger';
    }
  }

  if (CLUB_ATTENDANCE_PROFILE_CACHE.size > 4000) {
    CLUB_ATTENDANCE_PROFILE_CACHE.clear();
  }
  CLUB_ATTENDANCE_PROFILE_CACHE.set(cacheKey, result);
  return result;
};

export const getLeagueMaxAttendance = (tier: number, isReserve: boolean, country: string = 'GER', clubName: string = ''): number => {
  const code = normalizeCountryCode(country);
  if (isReserve || isReserveClub(clubName)) {
    return tier <= 2 ? 2200 : tier === 3 ? 1350 : tier === 4 ? 750 : tier === 5 ? 420 : 250;
  }

  const profile = getClubAttendanceProfile(clubName, code);
  const league = getLeagueInfo(tier, code);

  if (tier === 1) {
    if (code === 'WAL') return 2400;
    if (code === 'CAN') {
      const lower = (clubName || '').toLowerCase();
      if (lower.includes('toronto') || lower.includes('whitecaps') || lower.includes('montr')) return 35000;
      return 14000;
    }
    if (profile === 'giant') return 150000;
    if (['ENG', 'GER', 'ESP', 'ITA', 'FRA', 'BRA', 'ARG', 'MEX', 'USA'].includes(code)) {
      return 150000;
    }
    if (profile === 'challenger') {
      return Math.max(45000, Math.round(league.attBase * 3.5));
    }
    return Math.max(35000, Math.round(league.attBase * 3.2));
  }

  if (tier === 2) {
    if (code === 'GER') return profile === 'giant' ? 70000 : profile === 'challenger' ? 62000 : 50000;
    if (code === 'ENG') return profile === 'giant' ? 58000 : profile === 'challenger' ? 49000 : 40000;
    if (['ESP', 'ITA', 'FRA', 'BRA', 'ARG'].includes(code)) {
      if (profile === 'giant') return Math.max(48000, Math.round(league.attBase * 4.2));
      if (profile === 'challenger') return Math.max(36000, Math.round(league.attBase * 3.4));
      return Math.round(league.attBase * 2.8);
    }
    if (profile === 'giant') return Math.max(38000, Math.round(league.attBase * 4.2));
    if (profile === 'challenger') return Math.max(24000, Math.round(league.attBase * 3.4));
    return Math.round(league.attBase * 2.35);
  }

  if (tier === 3) {
    if (code === 'GER') return profile === 'giant' ? 46000 : profile === 'challenger' ? 35000 : 24000;
    if (code === 'ENG') return profile === 'giant' ? 42000 : profile === 'challenger' ? 32000 : 22000;
    if (['ESP', 'ITA', 'FRA', 'TUR', 'BRA', 'ARG'].includes(code)) {
      if (profile === 'giant') return Math.max(32000, Math.round(league.attBase * 4.2));
      if (profile === 'challenger') return Math.max(24000, Math.round(league.attBase * 3.4));
      return Math.round(league.attBase * 2.5);
    }
    if (profile === 'giant') return Math.max(24000, Math.round(league.attBase * 4.2));
    if (profile === 'challenger') return Math.max(15000, Math.round(league.attBase * 3.4));
    return Math.round(league.attBase * 2.4);
  }

  if (tier === 4) {
    if (code === 'GER') return profile === 'giant' ? 32000 : profile === 'challenger' ? 21500 : 8200;
    if (code === 'ENG') return profile === 'giant' ? 30000 : profile === 'challenger' ? 22000 : 11500;
    if (profile === 'giant') return Math.max(22000, Math.round(league.attBase * 4.5));
    if (profile === 'challenger') return Math.max(14000, Math.round(league.attBase * 3.6));
    return Math.round(league.attBase * 2.35);
  }

  if (tier === 5) {
    if (code === 'ENG') return profile === 'giant' ? 18500 : profile === 'challenger' ? 13500 : 6200;
    if (code === 'GER') return profile === 'giant' ? 11500 : profile === 'challenger' ? 8200 : 2100;
    if (profile === 'giant') return Math.max(9200, Math.round(league.attBase * 4.6));
    if (profile === 'challenger') return Math.max(6400, Math.round(league.attBase * 3.8));
    return Math.round(league.attBase * 2.3);
  }

  if (tier === 6) {
    if (code === 'ENG') return profile === 'giant' ? 11000 : profile === 'challenger' ? 8000 : 2600;
    if (code === 'GER') return profile === 'giant' ? 6800 : profile === 'challenger' ? 4600 : 1150;
    if (profile === 'giant') return Math.max(5800, Math.round(league.attBase * 4.5));
    if (profile === 'challenger') return Math.max(4000, Math.round(league.attBase * 3.6));
    return Math.round(league.attBase * 2.2);
  }

  if (tier === 7) {
    if (code === 'ENG') return profile === 'giant' ? 6200 : profile === 'challenger' ? 4400 : 1250;
    if (code === 'GER') return profile === 'giant' ? 4500 : profile === 'challenger' ? 3200 : 760;
    if (profile === 'giant') return Math.max(4000, Math.round(league.attBase * 4.2));
    if (profile === 'challenger') return Math.max(2800, Math.round(league.attBase * 3.4));
    return Math.round(league.attBase * 2.15);
  }

  if (tier === 8) {
    if (code === 'GER') return profile === 'giant' ? 2800 : profile === 'challenger' ? 1950 : 420;
    if (profile === 'giant') return Math.max(2400, Math.round(league.attBase * 4.2));
    if (profile === 'challenger') return Math.max(1650, Math.round(league.attBase * 3.4));
    return Math.round(league.attBase * 2.05);
  }

  if (tier === 9) {
    if (profile === 'giant') return Math.max(1850, Math.round(league.attBase * 4.5));
    if (profile === 'challenger') return Math.max(1250, Math.round(league.attBase * 3.6));
    return Math.max(120, Math.round(league.attBase * 2.0));
  }

  if (tier === 10) {
    if (profile === 'giant') return Math.max(1400, Math.round(league.attBase * 4.8));
    if (profile === 'challenger') return Math.max(950, Math.round(league.attBase * 3.8));
    return Math.max(70, Math.round(league.attBase * 2.0));
  }

  // Tier 11+ deep amateur village football (fallen giants retain loyal cult crowds; standard clubs stay realistic)
  if (profile === 'giant') return Math.max(1050, Math.round(league.attBase * 5.0));
  if (profile === 'challenger') return Math.max(750, Math.round(league.attBase * 4.0));
  return Math.max(45, Math.round(league.attBase * 2.0));
};

export const computeDynastyWageInflationPct = (params: {
  tier: number;
  consecutiveTitles: number;
  squadOvr: number;
  isReserve?: boolean;
}): number => {
  const { tier, consecutiveTitles, squadOvr, isReserve } = params;
  if (isReserve || tier !== 1 || consecutiveTitles < 2) return 0;
  let pct = Math.min(15, (consecutiveTitles - 1) * 2.0);
  if (squadOvr > 89) {
    pct += Math.min(6, squadOvr - 89);
  }
  return Math.round(Math.max(0, Math.min(26, pct)) * 10) / 10;
};

export const getStadiumConditionUpkeepMultiplier = (condition?: number): number => {
  if (typeof condition !== 'number' || !Number.isFinite(condition)) return 1.0;
  const c = Math.max(10, Math.min(100, condition));
  if (c >= 85) return 1.0;
  if (c >= 40) {
    return Math.round((1 + ((85 - c) / 45) * 0.35) * 1000) / 1000;
  }
  // Severe wear below 40% climbs smoothly from 1.35x (at 40) to 1.60x (at 10).
  return Math.round((1.35 + ((40 - c) / 30) * 0.25) * 1000) / 1000;
};

export const getStadiumConditionAttendanceMultiplier = (condition?: number): number => {
  if (typeof condition !== 'number' || !Number.isFinite(condition)) return 1.0;
  const c = Math.max(10, Math.min(100, condition));
  if (c >= 70) return 1.0;
  if (c >= 40) {
    return Math.round((1 - ((70 - c) / 30) * 0.10) * 1000) / 1000;
  }
  // Below 40% (and especially <30% closed sections), attendance drops smoothly from 0.90 to 0.65 at 10%.
  return Math.round((0.90 - ((40 - c) / 30) * 0.25) * 1000) / 1000;
};

export interface ExpectedAttendanceParams {
  club: {
    id?: number | string;
    name: string;
    country?: string;
    tier?: number;
    stadium: number;
    baseOvr: number;
    fanBase?: number;
  };
  tier?: number;
  year?: number;
  ownership?: string;
  stadiumPolicy?: string;
  fanCultureInvestment?: FanCultureInvestmentLevel;
  catchmentMod?: number;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  stadiumCondition?: number;
}

const MULTI_PURPOSE_BOWL_NATIONS = new Set([
  'IND', 'IDN', 'JPN', 'KOR', 'MEX', 'ECU', 'PER', 'COL', 'CHI', 'BOL', 'AUS', 'PAR'
]);
const POLARIZED_TOP_FLIGHT_NATIONS = new Set([
  'POR', 'SCO', 'TUR', 'GRE', 'CRO', 'IND', 'IDN', 'PER', 'ECU', 'CHI', 'PAR', 'BOL', 'COL', 'SVK'
]);
const POLARIZED_LOWER_SHARE_NATIONS = new Set([
  'IND', 'IDN', 'PER', 'ECU', 'CHI', 'PAR', 'BOL'
]);
const SMALL_MARKET_CORE_NATIONS = new Set([
  'POR', 'BEL', 'SCO', 'GRE', 'CRO', 'SVK', 'NOR', 'DEN', 'AUT', 'SUI'
]);

export const calculateExpectedAttendance = ({
  club,
  tier: explicitTier,
  year,
  ownership,
  stadiumPolicy,
  fanCultureInvestment,
  catchmentMod,
  activeRareStadiumEvent,
  stadiumCondition,
}: ExpectedAttendanceParams): number => {
  const code = normalizeCountryCode(club.country || 'GER');
  const effTier = Math.max(1, explicitTier ?? club.tier ?? 1);
  const clubName = club.name || '';
  const isReserve = isReserveClub(clubName);
  const league = getLeagueInfo(effTier, code);
  const stadium = Math.max(100, club.stadium || league.stadBase || 5000);
  const baseOvr = club.baseOvr || league.avgOvr || 60;
  let leagueMaxAtt = getLeagueMaxAttendance(effTier, isReserve, code, clubName);

  // Player-built Champions League dynasties in any top flight can fill expanded mega-arenas
  if (!isReserve && effTier === 1 && code !== 'WAL' && baseOvr >= 84) {
    leagueMaxAtt = Math.max(leagueMaxAtt, 150000);
  }

  const sCount = year || 2026;
  const pseudoRandom = Math.abs(Math.sin(sCount * 12.9898 + effTier * 7.13 + ((Number(club.id) || 0) % 17) * 0.37)) % 1;

  if (isReserve) {
    const reserveBase = effTier <= 2 ? 850 : effTier === 3 ? 650 : effTier === 4 ? 380 : 210;
    const resVar = 0.88 + pseudoRandom * 0.24;
    const resRaw = Math.round(reserveBase * resVar);
    return Math.max(25, Math.min(stadium, leagueMaxAtt, resRaw));
  }

  const profile = getClubAttendanceProfile(clubName, code);
  let fanBaseTemp =
    club.fanBase ?? (profile !== 'standard' ? Math.max(league.attBase, leagueMaxAtt) : league.attBase);
  if (ownership === 'fan_trust') {
    fanBaseTemp = Math.floor(fanBaseTemp * 1.20);
  }

  const ovrDiff = baseOvr - (league.avgOvr || 60);
  const clampVal = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  const isMultiPurposeBowlNation = MULTI_PURPOSE_BOWL_NATIONS.has(code);

  const computeGiantBowlDemand = (rawFill: number): number => {
    // In Asia, Latin America (outside River/Boca/Flamengo/Corinthians), & Australia, clubs often rent 55k-85k
    // multi-purpose World Cup / athletics / cricket bowls rather than selling out 80k every regular matchday
    if (isMultiPurposeBowlNation && stadium > 34000 && baseOvr < 86) {
      return 34000 * (rawFill * 0.86) + (stadium - 34000) * 0.24;
    }
    return stadium * rawFill;
  };

  const computeTierTurnstileDemand = (targetTier: number): number => {
    const tLeague = getLeagueInfo(targetTier, code);
    const tOvrDiff = baseOvr - (tLeague.avgOvr || 60);
    const tIsHighFillTopTwo = (code === 'GER' || code === 'ENG') && targetTier <= 2;
    const tIsPolarizedTopFlight =
      targetTier === 1 && POLARIZED_TOP_FLIGHT_NATIONS.has(code);

    const expectedRegionalFans = Math.max(tLeague.attBase * 8, 25000);
    const fanMomentum =
      fanBaseTemp > expectedRegionalFans
        ? Math.min(1.32, 1 + Math.log10(fanBaseTemp / expectedRegionalFans) * 0.24)
        : 1.0;

    if (tIsHighFillTopTwo) {
      const fillRatio =
        profile === 'giant'
          ? 0.96
          : profile === 'challenger'
          ? 0.93
          : (targetTier === 1 ? 0.90 : 0.85) + clampVal(tOvrDiff * 0.012, -0.08, 0.07);

      if (targetTier === 2 && stadium > 36000 && profile === 'standard') {
        return Math.min(tLeague.attBase * 1.45, 32000 * fillRatio + (stadium - 32000) * 0.14);
      }
      if (targetTier === 2 && stadium > 48000 && profile !== 'giant') {
        return 45000 * fillRatio + (stadium - 45000) * 0.38;
      }
      return stadium * clampVal(fillRatio, 0.72, 0.98);
    }

    if (tIsPolarizedTopFlight) {
      if (profile === 'giant' || baseOvr >= 83) {
        const giantFill = 0.89 + clampVal(tOvrDiff * 0.008, -0.04, 0.07);
        return computeGiantBowlDemand(giantFill);
      }
      if (profile === 'challenger' || baseOvr >= (tLeague.avgOvr || 72) + 2) {
        const challengerTarget =
          tLeague.attBase * (1.16 + clampVal(tOvrDiff * 0.032, -0.22, 0.35)) * Math.min(1.18, fanMomentum);
        return Math.min(
          stadium * 0.86,
          Math.max(challengerTarget, Math.min(stadium * 0.56, tLeague.attBase * 0.95))
        );
      }
      const nonGiantShare =
        code === 'POR'
          ? 0.42
          : code === 'SCO'
          ? 0.40
          : code === 'TUR'
          ? 0.52
          : POLARIZED_LOWER_SHARE_NATIONS.has(code)
          ? 0.46
          : 0.48;
      const nonGiantBase = tLeague.attBase * nonGiantShare;
      const ovrMult = 1 + clampVal(tOvrDiff * 0.04, -0.26, 0.50);
      const stadFactor = 0.86 + 0.28 * clampVal(stadium / Math.max(8000, tLeague.stadBase * 0.45), 0.35, 1.45);
      return Math.min(stadium * 0.82, nonGiantBase * ovrMult * stadFactor * fanMomentum);
    }

    if (targetTier === 1) {
      if (code === 'WAL') {
        const ovrMult = 1 + clampVal(tOvrDiff * 0.04, -0.28, 0.50);
        const stadFactor = 0.85 + 0.25 * clampVal(stadium / 3000, 0.4, 1.5);
        return Math.min(stadium * 0.74, tLeague.attBase * ovrMult * stadFactor * Math.min(1.18, fanMomentum));
      }
      if (profile === 'giant' || baseOvr >= (tLeague.avgOvr || 75) + 6) {
        const giantFill = 0.90 + clampVal(tOvrDiff * 0.008, -0.03, 0.07);
        return computeGiantBowlDemand(giantFill);
      }
      if (profile === 'challenger' || baseOvr >= (tLeague.avgOvr || 75) + 2) {
        if (isMultiPurposeBowlNation) {
          const ovrMult = 1 + clampVal(tOvrDiff * 0.04, -0.10, 0.35);
          const bowlCap = Math.min(stadium, 35000) * 0.62;
          return Math.min(
            stadium * 0.82,
            Math.max(
              tLeague.attBase * 1.12,
              Math.min(bowlCap, tLeague.attBase * 1.38 * ovrMult * Math.min(1.22, fanMomentum))
            )
          );
        }
        return Math.min(
          stadium * 0.86,
          Math.max(tLeague.attBase * 1.12, stadium * 0.76)
        );
      }
      const isSouthAmericaSpread = code === 'ARG' || code === 'BRA';
      const ovrMult = 1 + clampVal(tOvrDiff * (isSouthAmericaSpread ? 0.05 : 0.035), isSouthAmericaSpread ? -0.40 : -0.24, 0.36);
      const leagueFactor = isSouthAmericaSpread ? 0.72 : 0.86;
      const targetFromLeague = tLeague.attBase * leagueFactor * ovrMult * Math.min(1.22, fanMomentum);
      const compactCap = tLeague.attBase * 1.12;
      const compactFill =
        stadium <= compactCap
          ? stadium * (0.80 + clampVal(tOvrDiff * 0.015, -0.12, 0.10))
          : compactCap * 0.78 + (stadium - compactCap) * (isMultiPurposeBowlNation || isSouthAmericaSpread ? 0.14 : 0.22);
      return Math.min(stadium * 0.88, targetFromLeague * 0.65 + compactFill * 0.35);
    }

    // Lower Divisions (Tiers 3-11 globally, plus Tier 2 outside ENG/GER)
    const maxOvrAttBoost = targetTier === 2 && SMALL_MARKET_CORE_NATIONS.has(code) ? 0.12 : 0.35;
    const ovrMult = 1 + clampVal(tOvrDiff * 0.03, -0.25, maxOvrAttBoost);
    const expectedNormalGround = Math.max(tLeague.attBase * 2.5, 1000);
    const groundRatio = stadium / expectedNormalGround;
    const heritageBoost =
      groundRatio > 1
        ? Math.min(0.74, Math.log10(groundRatio) * 0.62)
        : clampVal((groundRatio - 1) * 0.32, -0.25, 0);
    let statureMult = (1 + heritageBoost) * ovrMult;

    if (profile === 'giant') {
      statureMult *= targetTier === 2 && SMALL_MARKET_CORE_NATIONS.has(code) ? 1.95 : 2.75;
    } else if (profile === 'challenger') {
      statureMult *= targetTier === 2 && SMALL_MARKET_CORE_NATIONS.has(code) ? 1.50 : 2.05;
    }

    // Organic fanbase growth momentum (rewards long-term club building & marketing)
    statureMult *= targetTier === 2 && SMALL_MARKET_CORE_NATIONS.has(code) ? Math.min(1.15, fanMomentum) : fanMomentum;

    let demand = tLeague.attBase * statureMult;

    // Loyal Core Supporter Floor for Bigger-Name Clubs in Lower Leagues:
    // Historic national giants and sleeping-giant challengers retain a strong turnstile floor
    // anchored to their ground even when playing in lower divisions (e.g., Duisburg, 1860, Bradford,
    // Bordeaux, Oldham, Southend, Bursaspor, Académica, Palermo, Stuttgarter Kickers, Uerdingen).
    if (profile !== 'standard') {
      const effectiveBowl = Math.min(stadium, isMultiPurposeBowlNation ? 36000 : 58000);
      const isCompactHistoricGround = stadium <= 22000;
      const isEngNonLeague = code === 'ENG' && targetTier >= 5 && targetTier <= 6;
      const giantTierFill =
        targetTier === 2
          ? 0.80
          : targetTier === 3
          ? 0.68
          : targetTier === 4
          ? 0.60
          : targetTier === 5
          ? isEngNonLeague
            ? 0.44
            : 0.38
          : targetTier === 6
          ? isEngNonLeague
            ? 0.34
            : 0.27
          : targetTier === 7
          ? 0.22
          : targetTier === 8
          ? 0.15
          : targetTier === 9
          ? 0.11
          : targetTier === 10
          ? 0.08
          : 0.06;
      const challengerTierFill =
        targetTier === 2
          ? isCompactHistoricGround
            ? 0.72
            : 0.64
          : targetTier === 3
          ? isCompactHistoricGround
            ? 0.60
            : 0.52
          : targetTier === 4
          ? isCompactHistoricGround
            ? 0.54
            : 0.48
          : targetTier === 5
          ? isEngNonLeague
            ? 0.38
            : isCompactHistoricGround
            ? 0.34
            : 0.30
          : targetTier === 6
          ? isEngNonLeague
            ? 0.30
            : 0.23
          : targetTier === 7
          ? 0.19
          : targetTier === 8
          ? 0.125
          : targetTier === 9
          ? 0.085
          : targetTier === 10
          ? 0.06
          : 0.045;

      // Smaller domestic attendance markets scale core floor proportionally while keeping big names well ahead of small peers
      const marketCoreScale = SMALL_MARKET_CORE_NATIONS.has(code) ? 0.58 : 1.0;

      const coreFill = (profile === 'giant' ? giantTierFill : challengerTierFill) * marketCoreScale;
      const coreDemand = effectiveBowl * coreFill * clampVal(ovrMult, 0.88, 1.14);
      demand = Math.max(demand, coreDemand);
    }

    return demand;
  };

  // Monotonic Promotion Floor: moving up a division must never collapse a club's home attendance
  // below what the exact same squad, fanbase, and stadium would draw one tier lower.
  const maxTierInCountry = getMaxTier(code);
  const resolveMonotonicDemand = (targetTier: number, depth: number = 0): number => {
    const raw = computeTierTurnstileDemand(targetTier);
    if (raw >= stadium * 0.92 || targetTier >= maxTierInCountry || depth >= 2) {
      return raw;
    }
    const lowerTierMax = getLeagueMaxAttendance(targetTier + 1, false, code, clubName);
    const lowerTierDemand = Math.min(
      resolveMonotonicDemand(targetTier + 1, depth + 1),
      lowerTierMax,
      stadium
    );
    const promotionLiftFloor = Math.min(stadium * 0.92, lowerTierDemand * 1.18);
    return Math.max(raw, promotionLiftFloor);
  };

  let turnstileDemand = resolveMonotonicDemand(effTier);

  if (stadiumPolicy === 'family') {
    turnstileDemand *= 1.06;
  }
  if (fanCultureInvestment) {
    const cultureLift = getFanCultureInvestmentProfile(fanCultureInvestment).attendanceLiftPct;
    if (cultureLift !== 0) {
      turnstileDemand *= 1 + cultureLift / 100;
    }
  }

  const baseExpectedAtt = Math.min(
    Math.round(turnstileDemand),
    fanBaseTemp,
    stadium,
    leagueMaxAtt
  );

  const seasonalVariance =
    effTier === 1 && baseOvr >= 85
      ? 0.95 + pseudoRandom * 0.09
      : 0.92 + pseudoRandom * 0.16;
  const rawAttendance = Math.round(baseExpectedAtt * seasonalVariance);
  const nonRoundOffset = Math.round((pseudoRandom - 0.5) * Math.min(38, Math.max(6, baseExpectedAtt * 0.08)));
  let expectedAtt = Math.min(stadium, leagueMaxAtt, Math.max(15, rawAttendance + nonRoundOffset));

  if (expectedAtt === stadium && effTier > 2) {
    const noShows = Math.floor(pseudoRandom * (stadium * 0.03)) + 3;
    expectedAtt = Math.max(15, expectedAtt - noShows);
  }

  const effectiveCatchmentMod =
    typeof catchmentMod === 'number' ? catchmentMod : getCatchmentAttendanceModifier(club);
  if (effectiveCatchmentMod < 1.0) {
    expectedAtt = Math.max(15, Math.round(expectedAtt * effectiveCatchmentMod));
  }

  const agingAttMult = getStadiumConditionAttendanceMultiplier(stadiumCondition);
  if (agingAttMult < 1.0) {
    expectedAtt = Math.max(15, Math.round(expectedAtt * agingAttMult));
  }

  if (activeRareStadiumEvent) {
    return applyRareStadiumEventAttendance(expectedAtt, stadium, activeRareStadiumEvent);
  }

  return expectedAtt;
};

export const calculateInitialFanBase = (stadium: number, tier: number, isReserve: boolean, country: string = 'GER', clubName: string = ''): number => {
  if (isReserve || isReserveClub(clubName)) return Math.min(900, Math.max(200, Math.floor(stadium * 0.15)));

  const rawName = (clubName || '').trim();
  const norm = rawName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Deterministic per-club blend (0..1) so repeated calls (e.g. in sanitizeGameState) stay stable
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash * 31 + norm.charCodeAt(i)) >>> 0;
  }
  const detRatio = norm.length > 0 ? (hash % 1000) / 1000 : 0.5;
  const scaleBand = (min: number, max: number, minStad: number, maxStad: number) => {
    const stadRatio = Math.max(0, Math.min(1, (stadium - minStad) / Math.max(1, maxStad - minStad)));
    const blend = stadRatio * 0.65 + detRatio * 0.35;
    return Math.round((min + (max - min) * blend) / 1000) * 1000;
  };

  // 1. Global Mega-Giants (2.5M – 6.0M starting fans)
  const isMegaGiant =
    norm === 'paris' ||
    norm === 'psg' ||
    norm === 'inter' ||
    norm === 'barcelona' ||
    norm === 'real madrid' ||
    norm === 'liverpool' ||
    norm === 'arsenal' ||
    norm === 'chelsea' ||
    norm === 'juventus' ||
    norm === 'flamengo' ||
    norm === 'corinthians' ||
    norm === 'chivas' ||
    [
      'real madrid', 'madrid white', 'madrid fc',
      'fc barcelona', 'catalunya', 'catalonia fc',
      'liverpool fc', 'merseyside red',
      'manchester united', 'man utd', 'man red', 'manchester red',
      'manchester city', 'man city', 'man blue', 'manchester blue',
      'arsenal fc', 'north london red',
      'chelsea fc', 'west london blue', 'london blue',
      'bayern munich', 'bayern munchen', 'fc bayern', 'munich red', 'fc bavaria',
      'borussia dortmund', 'dortmund yellow', 'borussia west',
      'paris saint-germain', 'paris sg',
      'torino b-w', 'piemonte calcio',
      'ac milan', 'milano red', 'milan red',
      'inter milan', 'internazionale', 'milano blue', 'milan blue',
      'cr flamengo', 'sc corinthians',
      'boca juniors', 'river plate',
      'club america', 'cf america',
      'cd guadalajara',
      'al-hilal', 'al hilal',
      'al-nassr', 'al nassr',
    ].some((pattern) => norm.includes(pattern)) ||
    (norm === 'north london' && country === 'ENG');

  if (isMegaGiant) {
    return scaleBand(2500000, 6000000, 40000, 90000);
  }

  // 2. Continental & National Heavyweights (650k – 2.2M starting fans)
  const isContinentalHeavyweight =
    norm === 'roma' ||
    norm === 'lazio' ||
    norm === 'napoli' ||
    norm === 'marseille' ||
    norm === 'lyon' ||
    norm === 'monaco' ||
    norm === 'benfica' ||
    norm === 'porto' ||
    norm === 'sporting' ||
    norm === 'ajax' ||
    norm === 'psv' ||
    norm === 'feyenoord' ||
    norm === 'celtic' ||
    norm === 'rangers' ||
    norm === 'galatasaray' ||
    norm === 'fenerbahce' ||
    norm === 'besiktas' ||
    norm === 'palmeiras' ||
    norm === 'santos' ||
    norm === 'gremio' ||
    norm === 'nacional' ||
    norm === 'penarol' ||
    [
      'atletico madrid', 'atletico m.', 'madrid red',
      'tottenham', 'london white', 'north london white',
      'newcastle', 'aston villa',
      'bayer leverkusen', 'leverkusen red-black', 'bayer 04',
      'rb leipzig', 'leipzig rasen', 'rasenballsport leipzig',
      'schalke 04', 'fc schalke',
      'hamburger sv', 'eintracht frankfurt',
      '1. fc koln', '1. fc koeln', 'fc koln',
      'vfb stuttgart',
      'ssc napoli', 'naples fc',
      'as roma', 'rome yellow',
      'ss lazio', 'rome blue',
      'olympique marseille', 'olympique lyon', 'as monaco',
      'sl benfica', 'fc porto', 'sporting cp', 'sporting lisbon',
      'afc ajax', 'psv eindhoven',
      'galata', 'kadikoy', 'bogazici',
      'se palmeiras', 'sao paulo', 'santos fc', 'fbpa gremio',
      'club nacional', 'ca penarol', 'colo-colo', 'colo colo',
      'la galaxy', 'inter miami', 'seattle sounders', 'atlanta united',
      'urawa reds', 'urawa red diamonds',
      'kaizer chiefs', 'orlando pirates',
      'al ahly', 'al-ahly',
    ].some((pattern) => norm.includes(pattern));

  if (isContinentalHeavyweight) {
    return scaleBand(650000, 2200000, 25000, 75000);
  }

  // 3. Dynamic Stadium & Tier Fallback for all other clubs (including custom modded clubs)
  if (tier === 1) {
    if (stadium >= 50000) return scaleBand(1200000, 3000000, 50000, 85000);
    if (stadium >= 35000) return scaleBand(400000, 1100000, 35000, 50000);
    if (stadium >= 20000) return scaleBand(150000, 380000, 20000, 35000);
  } else if (tier === 2) {
    if (stadium >= 40000) return scaleBand(350000, 850000, 40000, 65000);
    if (stadium >= 25000) return scaleBand(120000, 300000, 25000, 40000);
  } else if (tier === 3) {
    if (stadium >= 25000) return scaleBand(100000, 250000, 25000, 50000);
  }

  // 4. Grassroots / Regional & Smaller Clubs Supporter Reach Formula
  // Represents total regional sympathizers (turnstile attendance is governed by calculateExpectedAttendance)
  const league = getLeagueInfo(tier, country);
  const maxAtt = getLeagueMaxAttendance(tier, false, country, clubName);
  const regionalPool = Math.round(Math.max(league.attBase * 3.2, stadium * 1.6, maxAtt * 1.8));
  return Math.max(Math.floor(league.attBase * 1.5), Math.min(180000, regionalPool));
};

export const getLeagueStadiumRequirement = (tier: number, country: string = 'GER'): number => {
  if (country === 'GER') {
    if (tier === 1) return 25000;
    if (tier === 2) return 15000;
    if (tier === 3) return 10000;
    if (tier === 4) return 3000;
    return 1000;
  }
  if (country === 'ESP') {
    if (tier === 1) return 20000;
    if (tier === 2) return 12000;
    if (tier === 3) return 6000;
    if (tier === 4) return 2500;
    return 1000;
  }
  if (country === 'ITA') {
    if (tier === 1) return 20000;
    if (tier === 2) return 10000;
    if (tier === 3) return 5000;
    if (tier === 4) return 2000;
    return 1000;
  }
  if (country === 'FRA') {
    if (tier === 1) return 18000;
    if (tier === 2) return 10000;
    if (tier === 3) return 5000;
    if (tier === 4) return 2000;
    return 1000;
  }
  if (country === 'POR') {
    if (tier === 1) return 12000;
    if (tier === 2) return 6000;
    if (tier === 3) return 3000;
    if (tier === 4) return 1500;
    return 800;
  }
  if (country === 'ENG') {
    if (tier === 1) return 25000;
    if (tier === 2) return 15000;
    if (tier === 3) return 8000;
    if (tier === 4) return 4000;
    return 2000;
  }
  if (country === 'USA') {
    if (tier === 1) return 18000;
    if (tier === 2) return 8000;
    if (tier === 3) return 4000;
    if (tier === 4) return 2000;
    return 1000;
  }
  if (country === 'BRA') {
    if (tier === 1) return 20000;
    if (tier === 2) return 10000;
    return 2000;
  }
  if (country === 'ARG') {
    if (tier === 1) return 16000;
    if (tier === 2) return 8000;
    return 2000;
  }
  if (country === 'MEX') {
    if (tier === 1) return 20000;
    if (tier === 2) return 10000;
    return 2000;
  }
  if (country === 'COL' || country === 'ECU') {
    if (tier === 1) return 10000;
    if (tier === 2) return 4000;
    return 1000;
  }
  if (country === 'JPN') {
    if (tier === 1) return 15000;
    if (tier === 2) return 8000;
    return 2000;
  }
  if (country === 'SCO') {
    if (tier === 1) return 10000;
    if (tier === 2) return 4000;
    return 1000;
  }
  if (country === 'WAL') {
    if (tier === 1) return 1500;
    return 500;
  }
  if (country === 'AUT' || country === 'SUI') {
    if (tier === 1) return 8000;
    return 2000;
  }
  if (country === 'POL') {
    if (tier === 1) return 10000;
    if (tier === 2) return 3000;
    if (tier === 3) return 1200;
    if (tier === 4) return 500;
    return 200;
  }
  if (country === 'AUS') {
    if (tier === 1) return 10000;
    return 2000;
  }
  if (country === 'CAN') {
    if (tier === 1) return 5000;
    return 1000;
  }
  if (country === 'TUR') {
    if (tier === 1) return 15000;
    if (tier === 2) return 6000;
    return 2000;
  }
  // Mod countries calibrated to authentic domestic venue capacities
  if (country === 'CRO' || country === 'SVK') {
    if (tier === 1) return 4000;
    if (tier === 2) return 2000;
    return 1000;
  }
  if (country === 'NOR' || country === 'PAR') {
    if (tier === 1) return 6000;
    if (tier === 2) return 2500;
    return 1000;
  }
  if (country === 'DEN' || country === 'SWE' || country === 'GRE' || country === 'BOL') {
    if (tier === 1) return 8000;
    if (tier === 2) return 3000;
    return 1000;
  }
  if (country === 'CHI' || country === 'PER' || country === 'IDN' || country === 'IND') {
    if (tier === 1) return 10000;
    if (tier === 2) return 4000;
    return 1500;
  }
  if (country === 'KOR') {
    if (tier === 1) return 12000;
    if (tier === 2) return 5000;
    return 1500;
  }
  if (country === 'NED') {
    if (tier === 1) return 15000;
    if (tier === 2) return 6000;
    return 2500;
  }
  if (country === 'BEL') {
    if (tier === 1) return 12000;
    if (tier === 2) return 5000;
    return 2000;
  }
  // Default Association fallback scaled to custom/community mod country economy
  const fallbackScale = Math.max(0.35, Math.min(1.0, getCountryMult(country) * 1.4));
  if (tier === 1) return Math.round((15000 * fallbackScale) / 500) * 500;
  if (tier === 2) return Math.round((6000 * fallbackScale) / 500) * 500;
  if (tier === 3) return Math.round((3000 * fallbackScale) / 500) * 500;
  return 1000;
};

export const getLeagueScaledFans = (tier: number, baseLeague1Fans: number, country: string = 'GER', originalStartTier?: number): number => {
  // If the club started in tier 7 (like Dessau) and climbed up to tier 4, their fanbase doesn't magically become 10,000 instantly.
  // We heavily penalize tier 4 and tier 5 fan growth if they originated from the deep abyss (tier 6/7)
  const effectiveStartTier = originalStartTier ?? tier;
  let mult = tier === 1 ? 1.0 : tier === 2 ? 0.35 : tier === 3 ? 0.12 : tier === 4 ? 0.04 : tier === 5 ? 0.015 : tier === 6 ? 0.005 : 0.002;
  
  if (country === 'GER' && effectiveStartTier >= 6) {
    if (tier === 4) mult = 0.01; // Severely crippled tier 4 fanbase for amateur clubs climbing up
    if (tier === 5) mult = 0.005; // League 5 is barely better than League 6
  }
  const cMult = getCountryMult(country);
  const scaled = Math.round(baseLeague1Fans * mult * cMult);
  if (scaled >= 1000) return Math.round(scaled / 100) * 100;
  if (scaled >= 100) return Math.round(scaled / 50) * 50;
  return Math.max(10, Math.round(scaled / 10) * 10);
};


export const getCountryMult = (country: string): number => {
  const code = normalizeCountryCode(country);
  switch (code) {
    case 'ENG': return 1.60;
    case 'ESP': return 1.00;
    case 'GER': return 1.00;
    case 'ITA': return 0.85;
    case 'FRA': return 0.75;
    case 'USA': return 0.50; // MLS has good money but not Top 5 Europe
    case 'BRA': return 0.40;
    case 'MEX': return 0.30;
    case 'NED': return 0.30;
    case 'POR': return 0.25;
    case 'BEL': return 0.24;
    case 'ARG': return 0.25;
    case 'TUR': return 0.15;
    case 'JPN': return 0.15;
    case 'DEN': return 0.13;
    case 'NOR': return 0.12;
    case 'SWE': return 0.12;
    case 'SCO': return 0.12;
    case 'AUT': return 0.12;
    case 'SUI': return 0.12;
    case 'GRE': return 0.12;
    case 'CRO': return 0.11;
    case 'KOR': return 0.11;
    case 'ECU': return 0.10;
    case 'CHI': return 0.10;
    case 'PER': return 0.09;
    case 'PAR': return 0.08;
    case 'COL': return 0.08;
    case 'POL': return 0.08;
    case 'BOL': return 0.06;
    case 'SVK': return 0.06;
    case 'AUS': return 0.06;
    case 'IDN': return 0.05;
    case 'IND': return 0.05;
    case 'CAN': return 0.03; // Canadian Premier League is a smaller market
    case 'WAL': return 0.015; // Cymru Premier is largely semi-pro
    default: return 0.50; // Global mid-market baseline fallback for custom/community mod countries with no explicit data
  }
};

let currentGlobalYear = 2024;
export const setGlobalYear = (y: number) => { currentGlobalYear = y; };

export const getLeagueScaledVal = (tier: number, baseLeague1K: number | number[], country: string = 'GER'): number => {
  const mults = [0, 1.0, 0.28, 0.08, 0.03, 0.015, 0.007, 0.0035, 0.0018, 0.0009, 0.0005, 0.0003];
  const mult = mults[tier] || 0.000025;
  let scaled: number;
  if (Array.isArray(baseLeague1K)) {
    const safeTier = Math.max(1, Math.floor(tier || 1));
    if (safeTier < baseLeague1K.length && typeof baseLeague1K[safeTier] === 'number') {
      scaled = baseLeague1K[safeTier];
    } else {
      const fallbackBase = baseLeague1K[1] ?? baseLeague1K[0] ?? 100;
      scaled = fallbackBase * mult;
    }
  } else {
    scaled = (Number(baseLeague1K) || 0) * mult;
  }
  
  const countryMult = getCountryMult(country);
  const yearsPassed = Math.max(0, currentGlobalYear - 2024);
  const inflation = 1.0; // Inflation disabled to prevent runaway economy scaling
  scaled *= (countryMult * inflation);

  let result = scaled;
  if (scaled >= 1000) result = Math.round(scaled / 250) * 250;
  else if (scaled >= 100) result = Math.round(scaled / 25) * 25;
  else if (scaled >= 10) result = Math.round(scaled / 5) * 5;
  
  return Math.max(1, Math.floor(result));
};

export const getAcademySolidarityDividendK = (country: string = 'GER', tier: number = 1): number => {
  const safeTier = Math.max(1, Math.floor(tier || 1));
  if (safeTier > 1) {
    return getLeagueScaledVal(safeTier, 1500, country);
  }
  const cMult = getCountryMult(country);
  return Math.max(15, Math.round(1500 * cMult));
};

export const getPrestigeCosts = (country: string = 'GER') => {
  const scale = Math.max(0.05, getCountryMult(country));
  const roundClean = (base: number) => {
    const raw = base * scale;
    if (raw >= 50000) return Math.round(raw / 5000) * 5000;
    if (raw >= 10000) return Math.round(raw / 1000) * 1000;
    return Math.max(1000, Math.round(raw / 500) * 500);
  };
  return {
    unlockThreshold: roundClean(100000),
    statue: roundClean(100000),
    stadium: roundClean(250000),
    feeder: roundClean(500000),
    immortality: roundClean(500000),
  };
};

/**
 * Country-scaled progressive FFP Luxury Tax thresholds (in thousands).
 * GER/ESP benchmark: €60M / €150M / €300M; ENG: £96M / £240M / £480M; smaller nations scale down to 5% floor.
 */
export const getLuxuryTaxThresholds = (country: string = 'GER'): { t1: number; t2: number; t3: number } => {
  const cMult = getCountryMult(country);
  const normCountry = normalizeCountryCode(country);
  const t1Wages = COUNTRY_LEAGUES[normCountry]?.[1]?.wages || 0;
  // In non-Top-5 markets where cMult lags actual payroll scale, anchor Luxury Tax
  // to league wage scale (~1.88x T1 wages, matching GER €60M/€32M) so normal Day-1 clubs aren't falsely taxed.
  const wageFloorScale = cMult < 0.45 && t1Wages > 0 ? t1Wages / 32000 : 0;
  const taxScale = Math.max(0.05, cMult, wageFloorScale);
  return {
    t1: Math.round(60000 * taxScale),
    t2: Math.round(150000 * taxScale),
    t3: Math.round(300000 * taxScale),
  };
};

export const calculateClubFinancials = (state: {
  club: { name: string; tier: number; baseOvr: number; stadium: number; fanBase?: number; country?: string; squadSize?: number; academyLevel?: number; medicalLevel?: number; };
  budget: number;
  isManaged?: boolean;
  tactic?: string;
  euroStatus?: 'CL' | 'EL' | 'ECL' | null;
  sponsorIncome?: number;
  managerSkills?: string[];
  keyTransfersThisSeason?: number;
  galacticosThisSeason?: number;
  failedSponsorTargetNextSeason?: boolean;
  seasonCount?: number;
  startYear?: number;
  year?: number;
  severances?: { amount: number, yearsLeft: number }[];
  bankLoan?: { principal: number; annualPayment: number; totalYears: number; yearsLeft: number };
  archetype?: string;
  ownership?: string;
  stadiumPolicy?: string;
  fanCultureInvestment?: FanCultureInvestmentLevel;
  vipHospitality?: boolean;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  youthPipeline?: any[];
  academyCallUpsThisSeason?: number;
  academyOvrGainThisSeason?: number;
  isPublic?: boolean;
  stockPrice?: number;
  ipoPrice?: number;
  clubIdentity?: string;
  currentCoach?: { appliedOvrBoost?: number; ovrBoost?: number } | null;
  projectedPos?: number;
  parachutePayments?: { annualK: number; yearsLeft: number; sourceTier?: number } | null;
  multiYearSponsor?: { partnerName: string; annualK: number; yearsLeft: number; totalYears: number } | null;
  transferAmortization?: { label: string; annualK: number; yearsLeft: number }[];
  executiveStaff?: { ccoLevel?: number; recruitmentLevel?: number; cmoLevel?: number };
}) => {
  const tier = state.club.tier || 5;
  const country = state.club.country || 'GER';
  const cMult = getCountryMult(country);
  const league = getLeagueInfo(tier, country);
  const isReserve = isReserveClub(state.club.name);

  // Separate underlying player squad OVR from both head coach tactical boosts and
  // newly promoted homegrown academy breakthroughs (rookie contracts phase in over
  // subsequent seasons rather than instantly re-pricing all 24 senior squad wages).
  const coachTacticalBoost = Math.max(0, Number(state.currentCoach?.appliedOvrBoost) || 0);
  const rawAcademyOvrGain = isReserve
    ? 0
    : Math.min(12, Math.max(0, Number(state.academyOvrGainThisSeason) || 0));
  const academyRookieOvrDiscount = rawAcademyOvrGain * 0.75;
  const squadOvrForWages = Math.max(1, state.club.baseOvr - coachTacticalBoost - academyRookieOvrDiscount);

// 1. OVR Wage Scaling anchored to league average OVR
  const leagueAvgOvr = league.avgOvr || (tier === 1 ? 80 : tier === 2 ? 69 : tier === 3 ? 62 : tier === 4 ? 54 : 45);
  const ovrRatio = squadOvrForWages / leagueAvgOvr;
  
  // Base wage multiplier anchored around 1.0 at league average OVR
  let exponent = 2.2;
  if (tier >= 7) exponent = 1.0;
  else if (tier === 6) exponent = 1.3;
  else if (tier === 5) exponent = 1.6;
  
  // Keep lower-tier wages realistic (no artificial 60% discount printing amateur surpluses;
  // baselineCap = 85% of revenue protects small-crowd clubs cleanly from structural insolvency)
  let baseWageDiscount = 1.0;
  if (tier >= 6) baseWageDiscount = 0.85;
  
  let wageMultiplier = Math.pow(ovrRatio, exponent);

  // Relegation & Lower-tier Star Player Wage Surcharge (Leagues 2-5):
  // Relegated Tier 1 squads carrying high OVR into Tier 2 retain legacy contract burdens (~35-45% relegation cut, not 70%),
  // and lower-tier clubs carrying star talent above division average face predictable wage inflation.
  let overDivisionWageExtra = 0;
  if (tier === 2 && squadOvrForWages > leagueAvgOvr + 2) {
    const legacyExtra = squadOvrForWages - (leagueAvgOvr + 2);
    overDivisionWageExtra = legacyExtra * 0.14;
    wageMultiplier += overDivisionWageExtra;
  } else if (tier >= 3 && squadOvrForWages > leagueAvgOvr) {
    const starExtra = squadOvrForWages - leagueAvgOvr;
    const tierFactor = tier === 3 ? 0.04 : tier === 4 ? 0.05 : 0.06;
    overDivisionWageExtra = starExtra * tierFactor;
    wageMultiplier += overDivisionWageExtra;
  }

  // Direct Star Player Signing Wage Demand Surcharge (for active key transfers)
  const keyTrans = state.keyTransfersThisSeason || 0;
  if (keyTrans > 0) {
    const keyTransferWageMultiplier = tier === 1 ? 0.06 : tier === 2 ? 0.08 : 0.10;
    wageMultiplier += keyTrans * keyTransferWageMultiplier;
  }

  // Veteran Ringer High-Risk Promotion Gamble (Tiers 3-11): Exorbitant 1-Season Wage Burden handled via veteranRingerWageK surcharge below

  // Top-flight Superstar Wage Scaling: OVR above 82 in League 1 triggers progressive wage increases
  if (tier === 1 && squadOvrForWages > 82) {
    const starExtra = squadOvrForWages - 82;
    wageMultiplier += Math.pow(starExtra, 1.25) * 0.015;
  }

  // Smaller Tier 1 League Superstar Wage Premium: Outstripping division standard triggers retention wage inflation
  if (tier === 1 && squadOvrForWages > leagueAvgOvr + 5) {
    const leagueOutstrip = squadOvrForWages - (leagueAvgOvr + 5);
    wageMultiplier += leagueOutstrip * 0.04;
  }

  // Stadium Operational & Facility Maintenance (scaled per seat and adjusted dynamically for local country economy)
  const countrySeatCostMult = Math.max(0.10, Math.min(1.5, cMult));
  const perSeatCost = (tier === 1 ? 20 : tier === 2 ? 12 : tier === 3 ? 6 : tier === 4 ? 3 : tier === 5 ? 1 : tier === 6 ? 0.5 : tier === 7 ? 0.2 : 0.1) * countrySeatCostMult;
  let stadiumMaintenance = isReserve ? 0 : Math.floor((state.club.stadium * perSeatCost) / 1000);
  if (state.club.stadium > 120000 && !isReserve) {
    // Mega Stadium operating surcharge (exponentially more expensive)
    stadiumMaintenance = Math.floor(stadiumMaintenance * 2.5);
  }

  // Venue Lease & Compliance Fee if Stadium is below League Standard (League 3+)
  const requiredCap = getLeagueStadiumRequirement(tier, country);
  const userCap = state.club.stadium || 2000;
  let venueRentFee = 0;
  if (!isReserve && tier <= 3 && userCap < requiredCap) {
    const deficitRatio = (requiredCap - userCap) / requiredCap;
    const baseRentCost = tier === 1 ? 3200 : tier === 2 ? 1200 : 450;
    const localRentMult = Math.max(0.08, Math.min(1.0, cMult));
    venueRentFee = Math.floor(baseRentCost * localRentMult * deficitRatio);
  }

  // Luxury / UEFA FFP Tax: progressive brackets scaled to national football economy (GER/ESP = €60M / €150M / €300M)
  // Exempt clubs with an active billionaire / sovereign wealth / sugar daddy takeover windfall
  let luxuryTax = 0;
  const isTakeoverExempt = Boolean(
    (state as any).billionaireTakeoverYear ||
    state.ownership === 'billionaire' ||
    (state as any).sugarDaddyBoost
  );
  if (!isTakeoverExempt) {
    const { t1: tier1Thresh, t2: tier2Thresh, t3: tier3Thresh } = getLuxuryTaxThresholds(country);
    const bracket1Span = tier2Thresh - tier1Thresh;
    const bracket2Span = tier3Thresh - tier2Thresh;
    if (state.budget > tier3Thresh) {
      luxuryTax = Math.floor((state.budget - tier3Thresh) * 0.40) + Math.floor(bracket2Span * 0.25) + Math.floor(bracket1Span * 0.10);
    } else if (state.budget > tier2Thresh) {
      luxuryTax = Math.floor((state.budget - tier2Thresh) * 0.25) + Math.floor(bracket1Span * 0.10);
    } else if (state.budget > tier1Thresh) {
      luxuryTax = Math.floor((state.budget - tier1Thresh) * 0.10);
    }
  }

  const pipeline = Array.isArray((state as any).youthPipeline) ? (state as any).youthPipeline : [];
  let baseYouthCoaching = tier === 1 ? 1200 : tier === 2 ? 500 : tier === 3 ? 200 : tier === 4 ? 80 : tier === 5 ? 30 : tier === 6 ? 10 : tier === 7 ? 5 : tier === 8 ? 2 : 1;
  let perProspectCost = tier === 1 ? 200 : tier === 2 ? 100 : tier === 3 ? 50 : tier === 4 ? 25 : tier === 5 ? 10 : tier === 6 ? 5 : tier === 7 ? 2 : 1;
  
  // Scale youth coaching costs proportionally to country economy
  const youthCostMult = Math.max(0.08, Math.min(1.5, cMult));
  baseYouthCoaching = Math.floor(baseYouthCoaching * youthCostMult);
  perProspectCost = Math.floor(perProspectCost * youthCostMult);

  const activeYouthCost = pipeline.reduce((sum: number, p: any) => {
    if (!p || typeof p !== 'object') return sum;
    const typeMult = p.type === 'generational' ? 1.8 : p.type === 'top_prospect' ? 1.4 : 1.0;
    return sum + Math.floor(perProspectCost * typeMult);
  }, 0);

  let youthMaintenance = isReserve ? 0 : baseYouthCoaching + activeYouthCost;

  const rawSquadSize = state.club.squadSize || 24;
  // Newly promoted academy call-ups earn rookie wages (~25% of a senior slot)
  // rather than multiplying the entire senior payroll by 1/24 per extra youth player.
  const rookieSlots = isReserve
    ? 0
    : Math.min(Math.max(0, rawSquadSize - 24), Math.max(0, state.academyCallUpsThisSeason || 0));
  const effectiveSquadSize = rawSquadSize - rookieSlots * 0.75;
  const squadSizeModifier = effectiveSquadSize / 24;
  let pureWages = Math.floor(league.wages * wageMultiplier * squadSizeModifier * (typeof baseWageDiscount !== 'undefined' ? baseWageDiscount : 1.0));
  pureWages = Math.floor(pureWages * (0.7 + 0.3 * Math.min(1.2, Math.max(0.75, (state.club.stadium || league.stadBase) / league.stadBase))));
  if (isReserve) {
    pureWages = Math.floor(pureWages * 0.50);
  }

  // Exponential Super-Team Wage Surcharge at 95+ OVR:
  // Fielding 11 global superstars commands exponential wage gravity to prevent effortless cash hoarding
  let superstarSurcharge = 0;
  if (squadOvrForWages >= 95) {
    const eliteExtra = squadOvrForWages - 94;
    const superstarWageMultiplier = Math.pow(1.25, eliteExtra);
    const unscaledPureWages = pureWages;
    pureWages = Math.floor(pureWages * superstarWageMultiplier);
    superstarSurcharge = pureWages - unscaledPureWages;
  }
  
  const academyLevel = state.club.academyLevel || 1;
  const medicalLevel = state.club.medicalLevel || 1;
  
  // Upkeep scales strongly by tier and country.
  const tierUpkeepMultiplier = tier === 1 ? 1.0 : tier === 2 ? 0.6 : tier === 3 ? 0.3 : tier === 4 ? 0.15 : tier === 5 ? 0.08 : tier === 6 ? 0.03 : tier === 7 ? 0.015 : tier === 8 ? 0.008 : tier === 9 ? 0.004 : 0.002;
  
  const baseFacilityCost = 300; // Base cost at tier 1 for Germany/Spain (values are in thousands, so 300 = €300K)
  const acadInvMult =
    (state as any).academyInvestment === 'ambitious' ? 1.28 : (state as any).academyInvestment === 'lean' ? 0.82 : 1.0;
  const medInvMult =
    (state as any).medicalInvestment === 'ambitious' ? 1.28 : (state as any).medicalInvestment === 'lean' ? 0.82 : 1.0;
  let academyUpkeep = Math.floor((baseFacilityCost * tierUpkeepMultiplier * cMult) * Math.pow(1.5, academyLevel - 1) * acadInvMult);
  let medicalUpkeep = Math.floor((baseFacilityCost * tierUpkeepMultiplier * cMult) * Math.pow(1.5, medicalLevel - 1) * medInvMult);

  let severanceTotal = 0;
  if (state.severances) {
    severanceTotal = state.severances.reduce((acc, curr) => acc + curr.amount, 0);
  }

  const veteranRingerWageSurcharge =
    (state as any).veteranRingerActive || (state as any).veteranRingerSignedThisSeason
      ? (state as any).veteranRingerWageK || Math.floor(league.wages * 0.25)
      : 0;

  let totalWages = pureWages + veteranRingerWageSurcharge + stadiumMaintenance + venueRentFee + luxuryTax + youthMaintenance + academyUpkeep + medicalUpkeep + severanceTotal;

  // 2. Revenue Calculations (computed before lower-tier club-scale payroll & matchday ops adjustment)
  const expectedAtt = calculateExpectedAttendance({
    club: state.club,
    tier,
    year: state.year || 2024,
    ownership: state.ownership,
    stadiumPolicy: state.stadiumPolicy,
    fanCultureInvestment: state.fanCultureInvestment,
    activeRareStadiumEvent: state.activeRareStadiumEvent,
    stadiumCondition: (state as any).stadiumCondition,
  });

  // Lower-league club-scale professionalization & matchday operating costs (Tiers 4-11):
  // Big-crowd clubs in lower divisions (e.g. fallen giants drawing 3x-6x league average) carry
  // proportional semi-pro/pro squad wage expectations and matchday stewarding/policing/utilities costs,
  // keeping operating margins authentic instead of printing multi-million profits in Tier 4-6.
  if (!isReserve && tier >= 4 && league.attBase > 0) {
    const crowdScaleRatio = expectedAtt / league.attBase;
    if (crowdScaleRatio > 1.25) {
      const statureWageBoost = Math.min(2.65, 1 + Math.pow(crowdScaleRatio - 1.0, 0.78) * 0.52);
      pureWages = Math.floor(pureWages * statureWageBoost);
    }
    // Variable matchday stewarding, policing, ticketing & turnstile staffing per attendee across 17 home games
    const matchdayCostPerFan =
      tier === 4 ? 3.2 : tier === 5 ? 2.4 : tier === 6 ? 1.8 : tier === 7 ? 1.4 : tier === 8 ? 1.0 : 0.75;
    const matchdayStewardingK = Math.floor((expectedAtt * matchdayCostPerFan * 17 * countrySeatCostMult) / 1000);
    stadiumMaintenance += matchdayStewardingK;
    totalWages =
      pureWages +
      veteranRingerWageSurcharge +
      stadiumMaintenance +
      venueRentFee +
      luxuryTax +
      youthMaintenance +
      academyUpkeep +
      medicalUpkeep +
      severanceTotal;
  }

  // Pro-tier big-crowd squad wage expectations (Tiers 1-3, non-superclubs):
  // High-drawing clubs (1.5x-6.8x division average across Europe, Americas & APAC) face
  // proportionally higher squad wage demands instead of converting massive crowds to pure profit.
  // Skip clubs already paying over-division superstar wage premiums (squadOvr > leagueAvgOvr + 5).
  if (!isReserve && tier <= 3 && league.attBase > 0 && squadOvrForWages <= leagueAvgOvr + 5) {
    const crowdScaleRatio = expectedAtt / league.attBase;
    if (crowdScaleRatio > 1.5) {
      const statureWageBoost = Math.min(1.28, 1 + Math.pow(crowdScaleRatio - 1.35, 0.72) * 0.13);
      pureWages = Math.floor(pureWages * statureWageBoost);
      totalWages =
        pureWages +
        veteranRingerWageSurcharge +
        stadiumMaintenance +
        venueRentFee +
        luxuryTax +
        youthMaintenance +
        academyUpkeep +
        medicalUpkeep +
        severanceTotal;
    }
  }

  const hasUltraliebling = (state.managerSkills || []).includes('ultraliebling');
  const hasSalesmaster = (state.managerSkills || []).includes('salesmaster');

  let matchdayMult = hasUltraliebling ? 1.15 : 1.0;
  if (state.vipHospitality || state.stadiumPolicy === 'commercial') {
    matchdayMult *= 1.18; // VIP hospitality & corporate suites yield
  }
  if (state.stadiumPolicy === 'ultras') {
    matchdayMult *= 0.95; // Capped affordable standing terrace ticket prices for active fans
  }
  matchdayMult *= getRareStadiumEventGateMultiplier(state.activeRareStadiumEvent);
  const matchdayIncomeK = Math.floor(((expectedAtt * league.ticket * 17) / 1000) * matchdayMult);

  // Variable matchday policing, stewarding, ticketing & turnstile staffing in Tiers 1-3
  // (~12-14% of gate receipts in Americas, APAC, and Europe so packed 40K-85K venues carry authentic operating costs)
  if (!isReserve && tier <= 3 && matchdayIncomeK > 0) {
    const matchdayOpsShare = tier === 1 ? 0.12 : tier === 2 ? 0.13 : 0.14;
    const matchdayOpsK = Math.floor(matchdayIncomeK * matchdayOpsShare);
    stadiumMaintenance += matchdayOpsK;
    totalWages += matchdayOpsK;
  }

  const basePosPrizeK =
    tier === 1 ? 5000
    : tier === 2 ? 1500
    : tier === 3 ? 250
    : tier === 4 ? 50
    : tier === 5 ? 12
    : tier === 6 ? 4
    : tier === 7 ? 2
    : 1;
  const meritMultiplier =
    typeof state.projectedPos === 'number' && Number.isFinite(state.projectedPos)
      ? Number((0.45 + Math.pow((18 - Math.max(1, Math.min(18, Math.round(state.projectedPos)))) / 17, 1.15) * 1.30).toFixed(2))
      : 1.0;
  const posPrizeK = Math.floor(basePosPrizeK * cMult * meritMultiplier);

  // Centralized confederation-authentic continental prize distribution:
  // Real UEFA participation fees are largely equal across nations regardless of domestic market size
  // (e.g. Celtic/Rangers/Benfica/Dinamo earn transformative CL payouts), while CONMEBOL Libertadores,
  // AFC Champions League Elite, CONCACAF Champions Cup, and Tier-4 UEFA minnows (WAL) scale authentically.
  const CONMEBOL_COUNTRIES = new Set(['BRA', 'ARG', 'COL', 'ECU', 'CHI', 'PAR', 'PER', 'BOL']);
  const AFC_COUNTRIES = new Set(['JPN', 'KOR', 'AUS', 'IDN', 'IND']);
  const CONCACAF_COUNTRIES = new Set(['MEX', 'USA', 'CAN']);
  const confederationPrizeScale =
    country === 'WAL'
      ? 0.38
      : CONMEBOL_COUNTRIES.has(country)
      ? 0.42
      : AFC_COUNTRIES.has(country)
      ? 0.32
      : CONCACAF_COUNTRIES.has(country)
      ? 0.28
      : 1.0;
  const euroPrizeScale = (cMult > 1.0 ? cMult : Math.max(0.55, 0.55 + cMult * 0.45)) * confederationPrizeScale;
  const euroRev = isReserve
    ? 0
    : state.euroStatus === 'CL'
    ? Math.floor(25000 * euroPrizeScale)
    : state.euroStatus === 'EL'
    ? Math.floor(12000 * euroPrizeScale)
    : state.euroStatus === 'ECL'
    ? Math.floor(6000 * euroPrizeScale)
    : 0;

  // Guaranteed Baseline Primary Sponsor Income + Global Megabrand Commercial Partnerships
  // Lower tiers (Leagues 3, 4, 5) get minimal auto sponsor revenue, requiring active management via sponsors & player sales.
  // Global Tier 1 superclubs (93+ OVR & 2M+ global fanbase) unlock Deloitte-scale commercial partners,
  // with ~38% tied to Champions League participation (so missing CL triggers a real Sporting Director FFP squeeze).
  const autoSponsorRate = tier === 1 ? 0.25 : tier === 2 ? 0.25 : tier === 3 ? 0.22 : tier === 4 ? 0.16 : tier === 5 ? 0.12 : 0.08;
  let baseAutoSponsor = isReserve
    ? 0
    : Math.floor(league.wages * autoSponsorRate * Math.pow(squadOvrForWages / leagueAvgOvr, 1.1));

  const clubFans = state.club.fanBase || 0;
  if (!isReserve && tier === 1 && squadOvrForWages >= 93 && clubFans >= 2000000) {
    const eliteTierSteps = Math.min(6, squadOvrForWages - 92); // Caps at 98 OVR so 99-102 dynasties still hit wage gravity
    const fanGlobalFactor = Math.min(1.30, Math.max(0.75, Math.log10(clubFans / 500000)));
    const marketScale = Math.max(0.70, Math.min(1.45, cMult));
    const baseGlobalPartnerK = Math.floor(7500 * Math.pow(eliteTierSteps, 1.18) * fanGlobalFactor * marketScale);
    const clCommercialClauseK = state.euroStatus === 'CL' ? Math.floor(baseGlobalPartnerK * 0.55) : 0;
    baseAutoSponsor += baseGlobalPartnerK + clCommercialClauseK;
  }

  const extraSponsorInc = state.sponsorIncome || 0;
  const sponsorPenaltyMult = state.failedSponsorTargetNextSeason ? 0.60 : 1.0;
  const tikiTakaSponsorMult = state.tactic === 'Tiki-Taka' ? 1.15 : 1.0;
  const financeGuruSponsorMult = state.archetype === 'finance' ? 1.20 : 1.0;
  const autoSponsorFinal = Math.floor(
    baseAutoSponsor *
      (hasSalesmaster ? 1.20 : 1.0) *
      tikiTakaSponsorMult *
      financeGuruSponsorMult *
      sponsorPenaltyMult
  );
  const sponsorInc = autoSponsorFinal; // FIX: Only report auto sponsor in operations projection

  // Regional Association & Operational Support Stipend (scaled proportionally to national economy & tier)
  const rawRegionalGrant = isReserve
    ? tier === 3
      ? 600
      : tier === 4
      ? 260
      : tier === 5
      ? 80
      : tier === 6
      ? 32
      : tier === 7
      ? 14
      : tier === 8
      ? 6
      : tier === 9
      ? 3
      : 2
    : tier === 3
    ? 100
    : tier === 4
    ? 50
    : tier === 5
    ? (country === 'POR' ? 28 : 20)
    : tier === 6
    ? (country === 'POR' ? 10 : 0)
    : 0;
  const regionalGrant =
    country === 'POR' && (tier === 5 || tier === 6)
      ? rawRegionalGrant
      : rawRegionalGrant > 0
      ? Math.max(1, Math.round(rawRegionalGrant * cMult))
      : 0;

  // Level 5 Youth Academy Solidarity Dividend (scaled to both country economy and division tier)
  const academyDividend = !isReserve && (state.club.academyLevel || 1) >= 5 ? getAcademySolidarityDividendK(country, tier) : 0;

  const namingRightsIncome = !isReserve && (state as any).stadiumNamingRights && ((state as any).stadiumNamingRights.yearsLeft || 0) > 0
    ? Math.max(0, Math.round(Number((state as any).stadiumNamingRights.annualPayoutK) || 0))
    : 0;

  const parachuteIncome = !isReserve && state.parachutePayments && (state.parachutePayments.yearsLeft || 0) > 0
    ? Math.max(0, Math.round(Number(state.parachutePayments.annualK) || 0))
    : 0;

  const multiYearSponsorIncome = !isReserve && state.multiYearSponsor && (state.multiYearSponsor.yearsLeft || 0) > 0
    ? Math.max(0, Math.round(Number(state.multiYearSponsor.annualK) || 0))
    : 0;

  // Prudent Treasury Reserve Yield (4% p.a. on positive reserves up to tier & country FFP cap)
  const creditLimitForFin = getCreditLimit(tier, country);
  const treasuryYield = calculateTreasuryYieldK(state.budget, creditLimitForFin, getLuxuryTaxThresholds(country).t1);

  // Late-game Campus Infrastructure revenue boosts (Solar ESG sponsor bonus + Heritage Museum Plaza)
  const campusEffects = getCampusUpgradeEffects((state as any).campusUpgrades);
  const campusSponsorBonusK =
    !isReserve && campusEffects.sponsorBonusPct > 0
      ? Math.round((Math.max(0, autoSponsorFinal) * campusEffects.sponsorBonusPct) / 100)
      : 0;
  const heritagePlazaIncomeK =
    !isReserve && campusEffects.commercialRevenueBonusPct > 0
      ? Math.round(
          ((matchdayIncomeK + Math.max(0, autoSponsorFinal) + multiYearSponsorIncome) *
            campusEffects.commercialRevenueBonusPct) /
            100
        )
      : 0;

  // FIX: Do NOT include extraSponsorInc in estRevenue to prevent double-counting upfront cash
  let boardSubsidy = 0;
  let estRevenue = Math.floor(
    matchdayIncomeK +
      league.tvPrize +
      posPrizeK +
      euroRev +
      autoSponsorFinal +
      regionalGrant +
      academyDividend +
      namingRightsIncome +
      parachuteIncome +
      multiYearSponsorIncome +
      treasuryYield +
      campusSponsorBonusK +
      heritagePlazaIncomeK
  );
  
  // Ensure starting ops margin is net zero or slightly positive strictly at the inaugural season
  const startYr = state.startYear || 2026;
  const isFirstSeason = state.seasonCount !== undefined
    ? state.seasonCount <= 1
    : (state.year === startYr);
  if (isFirstSeason) {
    if (estRevenue < totalWages) {
      const subsidyFloorK = tier <= 4 ? 10 : tier <= 6 ? 3 : 1;
      boardSubsidy = totalWages - estRevenue + Math.max(subsidyFloorK, Math.floor(totalWages * 0.05));
      estRevenue += boardSubsidy;
    }
  }
  
  const academyLvl = state.club.academyLevel || 1;
  const medicalLvl = state.club.medicalLevel || 1;
  let totalExpenses = totalWages;

  // 1. Isolate Baseline vs. Player-Driven Expenses
  // Standard default squad is 24 players at league-normal OVR and Level 1 facilities.
  // Player-driven ambition (squad size > 24, active key transfers, over-division OVR premium above +6,
  // Level 2-5 facility upgrade deltas, and 95+ OVR superstar surcharges) remains uncapped so
  // overextending without Europe/promotion creates genuine Sporting Director operating pressure.
  const isManagedClub = Boolean(state.isManaged || (state.managerSkills && state.managerSkills.length > 0) || state.archetype);
  const regularWages = isManagedClub ? Math.max(0, pureWages - superstarSurcharge) : pureWages;

  // Compute player-driven star/over-division wage premium above normal club range (baseOvr > leagueAvgOvr + 6 or active key transfers)
  let ambitionWageShare = 0;
  if (isManagedClub && wageMultiplier > 0) {
    const keyTransSurchargeMult = keyTrans > 0 ? keyTrans * (tier === 1 ? 0.06 : tier === 2 ? 0.08 : 0.10) : 0;
    const overStretchThreshold = tier >= 8 ? leagueAvgOvr + 18 : leagueAvgOvr + 6;
    const overStretchOvr = Math.max(0, squadOvrForWages - overStretchThreshold);
    const overStretchMult = overStretchOvr > 0 ? Math.min(wageMultiplier * 0.45, overStretchOvr * (tier === 1 ? 0.09 : 0.11)) : 0;
    ambitionWageShare = Math.min(0.48, (keyTransSurchargeMult + overStretchMult) / wageMultiplier);
  }

  const baseScaleRegularWages = Math.floor(regularWages * (1 - ambitionWageShare));
  const ambitionRegularWages = Math.max(0, regularWages - baseScaleRegularWages);

  // Only squad bloat ABOVE 24 players counts as uncapped excess; lean squads (<= 24) stay 100% baseline
  let baselinePureWages =
    squadSizeModifier > 1.0
      ? Math.min(baseScaleRegularWages, Math.floor(baseScaleRegularWages / squadSizeModifier))
      : baseScaleRegularWages;
  let extraPureWages = (isManagedClub
    ? (baseScaleRegularWages - baselinePureWages) + ambitionRegularWages + superstarSurcharge
    : (pureWages - baselinePureWages)) + veteranRingerWageSurcharge;

  let baselineExpenses = baselinePureWages + stadiumMaintenance + venueRentFee;

  // 2. Universal baseline solvency cap across ALL countries and ALL tiers:
  // Baseline unavoidable squad & stadium commitments must never exceed 85% of operating revenue.
  const baselineCap = Math.floor(estRevenue * 0.85);
  if (baselineExpenses > baselineCap && baselineExpenses > 0) {
    const ratio = baselineCap / baselineExpenses;
    baselinePureWages = Math.floor(baselinePureWages * ratio);
    stadiumMaintenance = Math.floor(stadiumMaintenance * ratio);
    venueRentFee = Math.floor(venueRentFee * ratio);
    baselineExpenses = baselinePureWages + stadiumMaintenance + venueRentFee;
  }

  // Isolate Level 1 baseline facility upkeep vs player-upgraded Level 2-5 facility upkeep deltas.
  // Only Level 1 baseline upkeep is cushioned by the 94% structural solvency floor; upgrading to L4/L5 in lower tiers carries real upkeep!
  const l1FacilityBase = Math.floor(baseFacilityCost * tierUpkeepMultiplier * cMult);
  let baseAcademyUpkeep = isManagedClub ? Math.min(academyUpkeep, l1FacilityBase) : academyUpkeep;
  let baseMedicalUpkeep = isManagedClub ? Math.min(medicalUpkeep, l1FacilityBase) : medicalUpkeep;
  const extraAcademyUpkeep = Math.max(0, academyUpkeep - baseAcademyUpkeep);
  const extraMedicalUpkeep = Math.max(0, medicalUpkeep - baseMedicalUpkeep);

  const nonExtraExpenses = baselineExpenses + baseAcademyUpkeep + baseMedicalUpkeep + youthMaintenance;
  const totalBaselineCap = Math.floor(estRevenue * 0.94);
  if (nonExtraExpenses > totalBaselineCap && nonExtraExpenses > 0) {
    const diff = nonExtraExpenses - totalBaselineCap;
    const totalFacilityUpkeep = Math.max(1, baseAcademyUpkeep + baseMedicalUpkeep + youthMaintenance);
    const facilityRatio = Math.max(0.15, (totalFacilityUpkeep - diff) / totalFacilityUpkeep);
    baseAcademyUpkeep = Math.floor(baseAcademyUpkeep * facilityRatio);
    baseMedicalUpkeep = Math.floor(baseMedicalUpkeep * facilityRatio);
    youthMaintenance = Math.floor(youthMaintenance * facilityRatio);
  }
  academyUpkeep = baseAcademyUpkeep + extraAcademyUpkeep;
  medicalUpkeep = baseMedicalUpkeep + extraMedicalUpkeep;

  let baseAcademyOp = youthMaintenance + academyUpkeep;
  const scoutingDialPct = isReserve ? 0 : Math.max(0, Math.min(50, (state as any).academyScoutingDial ?? 0));
  let scoutingDialExtraK = scoutingDialPct > 0
    ? Math.max(1, Math.round(baseAcademyOp * (scoutingDialPct / 100)))
    : 0;

  // 3. Enforce Uncapped Consequences (Recombine)
  pureWages = baselinePureWages + extraPureWages;

  // Apply Club Identity 'heritage' operational efficiency (-20% on club wages & facility operations)
  // directly to component line items so Ledger income/expense rows sum 100% identically to net margin
  if (state.clubIdentity === 'heritage') {
    pureWages = Math.round(pureWages * 0.8);
    stadiumMaintenance = Math.round(stadiumMaintenance * 0.8);
    venueRentFee = Math.round(venueRentFee * 0.8);
    medicalUpkeep = Math.round(medicalUpkeep * 0.8);
    youthMaintenance = Math.round(youthMaintenance * 0.8);
    academyUpkeep = Math.round(academyUpkeep * 0.8);
    baseAcademyOp = youthMaintenance + academyUpkeep;
    scoutingDialExtraK = scoutingDialPct > 0
      ? Math.max(1, Math.round(baseAcademyOp * (scoutingDialPct / 100)))
      : 0;
  }

  const overdraftCalc = calculateOverdraftInterest(state.budget, creditLimitForFin);
  const debtInterest = overdraftCalc.interestK;
  const debtInterestRatePct = overdraftCalc.ratePct;
  const overdraftTierLabel = overdraftCalc.tierLabel;
  let bankLoanDebtService = 0;
  if (state.bankLoan && (state.bankLoan.yearsLeft === undefined || state.bankLoan.yearsLeft > 0)) {
    bankLoanDebtService = state.bankLoan.annualPayment;
  }

  const stadiumOp = stadiumMaintenance + venueRentFee;
  const medicalOp = medicalUpkeep;
  const academyOp = baseAcademyOp + scoutingDialExtraK;

  // C-Suite Executive Department Head annual salaries (0 if none hired)
  const ccoLvl = Math.max(0, Math.min(3, state.executiveStaff?.ccoLevel || 0));
  const recLvl = Math.max(0, Math.min(3, state.executiveStaff?.recruitmentLevel || 0));
  const cmoLvl = Math.max(0, Math.min(3, state.executiveStaff?.cmoLevel || 0));
  const cSuiteSalary =
    (ccoLvl > 0 ? Math.max(5, Math.round(getLeagueScaledVal(tier, 650, country) * ccoLvl)) : 0) +
    (recLvl > 0 ? Math.max(5, Math.round(getLeagueScaledVal(tier, 600, country) * recLvl)) : 0) +
    (cmoLvl > 0 ? Math.max(5, Math.round(getLeagueScaledVal(tier, 500, country) * cmoLvl)) : 0);

  const fanCultureCostK = getFanCultureInvestmentCostK(
    state.fanCultureInvestment,
    tier,
    country,
    isReserve,
    cMult
  );

  // Late-game transparent cost sinks (0 for lower tiers, mid-table, and fresh arenas)
  const dynastyWageInflationPct = computeDynastyWageInflationPct({
    tier,
    consecutiveTitles: (state as any).consecutiveTitles || 0,
    squadOvr: squadOvrForWages,
    isReserve,
  });
  const dynastyWageInflationK =
    !isReserve && dynastyWageInflationPct > 0
      ? Math.round((pureWages * dynastyWageInflationPct) / 100)
      : 0;

  const stadiumConditionVal =
    typeof (state as any).stadiumCondition === 'number' && Number.isFinite((state as any).stadiumCondition)
      ? (state as any).stadiumCondition
      : 100;
  const stadiumConditionUpkeepMult = getStadiumConditionUpkeepMultiplier(stadiumConditionVal);
  const stadiumAgingUpkeepK =
    !isReserve && stadiumConditionUpkeepMult > 1.0
      ? Math.round(stadiumMaintenance * (stadiumConditionUpkeepMult - 1.0))
      : 0;

  // Demand-side payroll premium from stacking scarce profiles (Finishers, Ball Handlers, Creators)
  const bonusMap = (state as any).squadProfileBonus as Record<string, number> | undefined;
  let profileWagePct = 0;
  if (bonusMap && !isReserve) {
    const weights: Record<string, number> = {
      direct_finishers: 2.0,
      ball_handlers: 1.5,
      fluid_creators: 1.2,
      pressing_engines: 0.8,
      box_defenders: 0,
    };
    for (const [k, w] of Object.entries(weights)) {
      const units = bonusMap[k];
      if (typeof units === 'number' && units > 0) {
        profileWagePct += Math.min(3, units) * w;
      }
    }
    profileWagePct = Math.min(12, Math.round(profileWagePct * 10) / 10);
  }
  const profileWagePremiumK =
    !isReserve && profileWagePct > 0 ? Math.round((pureWages * profileWagePct) / 100) : 0;

  const campusUpkeepSavingsK =
    !isReserve && campusEffects.upkeepReductionPct > 0
      ? Math.round(((stadiumOp + stadiumAgingUpkeepK) * campusEffects.upkeepReductionPct) / 100)
      : 0;

  const operatingExpensesBeforeTaxAndDividend = Math.max(
    0,
    pureWages +
      dynastyWageInflationK +
      profileWagePremiumK +
      stadiumOp +
      stadiumAgingUpkeepK +
      fanCultureCostK +
      medicalOp +
      academyOp +
      cSuiteSalary +
      luxuryTax +
      severanceTotal +
      debtInterest +
      bankLoanDebtService -
      campusUpkeepSavingsK
  );

  // Corporate Income Tax: charged strictly on POSITIVE pre-tax operating profit.
  // Tier 5+ pays 0%, Tiers 3–4 pay 10%, Tier 1–2 pays country corporate rate (18%–25%).
  const preTaxProfit = estRevenue - operatingExpensesBeforeTaxAndDividend;
  const corporateTaxRatePct = isReserve ? 0 : getCorporateTaxRatePct(country, tier);
  const corporateTax =
    preTaxProfit > 0 ? Math.floor((preTaxProfit * corporateTaxRatePct) / 100) : 0;
  const afterTaxProfit = preTaxProfit - corporateTax;

  // Public Shareholder Dividend: paid out of AFTER-TAX profit and scaled by active public float
  // (so buying back shares directly reduces the annual dividend outflow!)
  const publicFloatPct = Math.round(
    getPublicFloatRatio((state as any).sharesOutstanding) * 100
  );
  const shareholderDividend = computeShareholderDividendK({
    isPublic: state.isPublic,
    afterTaxProfitK: afterTaxProfit,
    stockPrice: state.stockPrice,
    ipoPrice: state.ipoPrice,
    sharesOutstanding: (state as any).sharesOutstanding,
  });
  totalExpenses = operatingExpensesBeforeTaxAndDividend + corporateTax + shareholderDividend;

  // Accounting Transfer Amortization (included in UEFA 70% / Domestic 85% Squad Cost Ratio, not double-charged in cash)
  let transferAmortizationK = 0;
  if (Array.isArray(state.transferAmortization)) {
    for (let i = 0; i < state.transferAmortization.length; i++) {
      const entry = state.transferAmortization[i];
      if (entry && entry.yearsLeft > 0 && Number.isFinite(entry.annualK)) {
        transferAmortizationK += Math.max(0, Math.round(entry.annualK));
      }
    }
  }
  const scrLimitPct = getScrLimitPct(state.euroStatus, country);
  const scrSafeRev = Math.max(1, estRevenue);
  const scrTotalCostK = pureWages + transferAmortizationK;
  const scrPct = Math.round((scrTotalCostK / scrSafeRev) * 100);
  const scrAllowedK = Math.floor(scrSafeRev * (scrLimitPct / 100));
  const scrExcessK = Math.max(0, scrTotalCostK - scrAllowedK);
  const scrStatus: 'compliant' | 'watchlist' | 'breach' =
    scrPct > scrLimitPct ? 'breach' : scrPct >= scrLimitPct - 7 ? 'watchlist' : 'compliant';
  const scrFineK = scrStatus === 'breach' ? Math.round(scrExcessK * 0.18) : 0;

  const net = estRevenue - totalExpenses;

  return {
    wages: totalExpenses,
    pureWages,
    stadiumOp,
    fanCultureCostK,
    medicalOp,
    academyOp,
    baseAcademyOp,
    scoutingDialExtraK,
    scoutingDialPct,
    cSuiteSalary,
    severanceOp: severanceTotal,
    luxuryTax,
    estRevenue,
    net,
    sponsorInc, extraSponsorInc,
    parentClubGrant: regionalGrant,
    matchdayIncomeK,
    expectedAtt,
    avgAtt: expectedAtt,
    tvPrize: league.tvPrize,
    posPrizeK,
    meritMultiplier,
    euroRev,
    youthMaintenance,
    venueRentFee,
    requiredCap,
    debtInterest,
    debtInterestRatePct,
    overdraftTierLabel,
    treasuryYield,
    bankLoanDebtService,
    corporateTax,
    corporateTaxRatePct,
    preTaxProfit,
    afterTaxProfit,
    publicFloatPct,
    shareholderDividend,
    campusSponsorBonusK,
    heritagePlazaIncomeK,
    campusUpkeepSavingsK,
    boardSubsidy,
    academyDividend,
    namingRightsIncome,
    parachuteIncome,
    multiYearSponsorIncome,
    transferAmortizationK,
    scr: {
      scrPct,
      limitPct: scrLimitPct,
      status: scrStatus,
      excessK: scrExcessK,
      fineK: scrFineK,
    },
    veteranRingerWageSurcharge,
    dynastyWageInflationK,
    dynastyWageInflationPct,
    stadiumAgingUpkeepK,
    stadiumCondition: stadiumConditionVal,
  };
};

export interface HistoricalManager {
  id: string;
  name: string;
  trophies: number;
  score: number;
}

export const HISTORICAL_DIRECTORS: HistoricalManager[] = [
  { id: 'nagelsmann', name: 'Julian Bagelsmann', trophies: 3, score: 35000 },
  { id: 'ranieri', name: 'Claudio Ravioli', trophies: 5, score: 50000 },
  { id: 'tuchel', name: 'Thomas Tacheles', trophies: 11, score: 95000 },
  { id: 'heynckes', name: 'Jupp Pancakes', trophies: 15, score: 140000 },
  { id: 'klopp', name: 'Juergen Flop', trophies: 17, score: 180000 },
  { id: 'wenger', name: 'Arsène Winger', trophies: 21, score: 230000 },
  { id: 'mourinho', name: 'José More-or-less', trophies: 26, score: 290000 },
  { id: 'ancelotti', name: 'Carlo Lancelotti', trophies: 30, score: 350000 },
  { id: 'guardiola', name: 'Pep Raviola', trophies: 39, score: 450000 },
  { id: 'ferguson', name: 'Sir Alan Forgeson', trophies: 49, score: 600000 },
];

export const formatNum = (num?: number | null): string =>
  (typeof num === 'number' && Number.isFinite(num) ? num : 0).toLocaleString();

export const getMinAllowedTierForReserve = (country?: string): number => {
  const code = normalizeCountryCode(country);
  return ['POR', 'ESP', 'ECU', 'USA', 'NED', 'BEL'].includes(code) ? 2 : 3;
};

const IS_RESERVE_CACHE = new Map<string, boolean>();

export const isReserveClub = (clubName: string): boolean => {
  if (!clubName) return false;
  const cached = IS_RESERVE_CACHE.get(clubName);
  if (cached !== undefined) return cached;

  const trimmed = clubName.trim();
  const lower = trimmed.toLowerCase();
  let result = false;

  // EXCEPTIONS: Independent first teams with Roman numeral "II" in their club name
  if (
    trimmed === 'SSV Jeddeloh II' ||
    lower === 'ssv jeddeloh ii' ||
    lower.includes('jeddeloh ii') ||
    lower === 'willem ii' ||
    lower === 'willem ii tilburg' ||
    lower.startsWith('willem ii ')
  ) {
    result = false;
  } else if (
    lower.endsWith(' ii') ||
    lower.includes(' ii ') ||
    lower.endsWith(' 2') ||
    lower.includes('reserve') ||
    lower.includes(' u21') ||
    lower.includes(' u23') ||
    lower.includes('castilla') ||
    lower.endsWith(' atlètic') ||
    lower.includes('barça atlètic') ||
    lower.includes('barcelona atlètic') ||
    lower.endsWith(' atletico b') ||
    lower.endsWith(' atlético b') ||
    lower.endsWith(' athletic b') ||
    lower.includes('filial') ||
    lower.startsWith('jong ') ||
    lower.includes(' jong ') ||
    lower === 'club nxt' ||
    lower === 'rsca futures' ||
    lower === 'sl16 fc' ||
    lower === 'young reds antwerp' ||
    lower === 'independiente juniors' ||
    lower === 'deportivo aragón' ||
    lower === 'deportivo aragon' ||
    lower === 'celta fortuna' ||
    lower === 'rc celta fortuna'
  ) {
    result = true;
  } else if (
    // ' b' suffix (e.g. 'Athletic Club B', 'Real Sociedad B', 'Borussia Dortmund B')
    // but avoid false positives on generic test or division titles like 'Tier 2 Club B'
    lower.endsWith(' b') &&
    !lower.startsWith('tier ') &&
    !lower.startsWith('league ') &&
    !lower.startsWith('division ') &&
    !lower.startsWith('group ')
  ) {
    result = true;
  }

  if (IS_RESERVE_CACHE.size > 4000) {
    IS_RESERVE_CACHE.clear();
  }
  IS_RESERVE_CACHE.set(clubName, result);
  return result;
};

export const getInitials = (name: string): string => {
  const parts = name.split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const getMonogramHex = (name: string): string => {
  const hash = Array.from(name).reduce((acc, char) => char.charCodeAt(0) + ((acc << 5) - acc), 0);
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 70%, 50%)`;
};

export const getOvrColor = (ovr: number): string => {
  if (ovr >= 90) return 'text-fuchsia-400';
  if (ovr >= 85) return 'text-amber-400';
  if (ovr >= 80) return 'text-emerald-400';
  if (ovr >= 75) return 'text-lime-400';
  if (ovr >= 70) return 'text-yellow-400';
  if (ovr >= 65) return 'text-orange-400';
  return 'text-red-400';
};

export const getClubHistoricContext = (clubName: string, tier: number, isDe: boolean, country: string) => {
  if (isReserveClub(clubName)) {
    return 'A club reserve side focused on bridging academy prospects into senior football.';
  }

  const historyDb: Record<string, { en: string; de: string; country?: string }> = {
    // Germany
    "FC Bayern München": {
      en: "The undisputed record champions of Germany, steeped in European glory and domestic dominance.",
      de: "Der unumstrittene deutsche Rekordmeister, geprägt von europäischen Triumphen und nationaler Dominanz.",
      country: 'GER'
    },
    "Bavaria München": {
      en: "The undisputed record champions of Germany, steeped in European glory and domestic dominance.",
      de: "Der unumstrittene deutsche Rekordmeister, geprägt von europäischen Triumphen und nationaler Dominanz.",
      country: 'GER'
    },
    "Borussia Dortmund": {
      en: "Famed for their passionate 'Yellow Wall' and thrilling, high-intensity football.",
      de: "Berühmt für die leidenschaftliche 'Gelbe Wand' und packenden, hochintensiven Fußball.",
      country: 'GER'
    },
    "Prussia Dortmund": {
      en: "Famed for their passionate 'Yellow Wall' and thrilling, high-intensity football.",
      de: "Berühmt für die leidenschaftliche 'Gelbe Wand' und packenden, hochintensiven Fußball.",
      country: 'GER'
    },
    "FC Schalke 04": {
      en: "A working-class giant from the Ruhr valley with a massive, fiercely loyal fanbase.",
      de: "Ein Traditionsverein aus dem Ruhrpott mit einer riesigen, treuen Fanbasis.",
      country: 'GER'
    },
    "Knappen Gelsenkirchen": {
      en: "A working-class giant from the Ruhr valley with a massive, fiercely loyal fanbase.",
      de: "Ein Traditionsverein aus dem Ruhrpott mit einer riesigen, treuen Fanbasis.",
      country: 'GER'
    },
    "St. Pauli": {
      en: "A global cult club defined by its punk-rock ethos, pirate skull flag, and left-wing activism.",
      de: "Ein weltweiter Kult-Klub, geprägt von Punk-Rock-Ethos, Totenkopf-Flagge und linkem Aktivismus.",
      country: 'GER'
    },
    "Hamburger SV": {
      en: "A founding member of the Bundesliga with a rich history of 1980s European triumphs.",
      de: "Ein Bundesliga-Gründungsmitglied mit einer reichen Historie und europäischen Triumphen in den 80ern.",
      country: 'GER'
    },
    "Hanseat Hamburg": {
      en: "A founding member of the Bundesliga with a rich history of 1980s European triumphs.",
      de: "Ein Bundesliga-Gründungsmitglied mit einer reichen Historie und europäischen Triumphen in den 80ern.",
      country: 'GER'
    },
    "SV Werder Bremen": {
      en: "Known for their attacking flair, 'Weser-Stadion' miracles, and dramatic cup runs.",
      de: "Bekannt für Offensivspektakel, 'Weser-Stadion'-Wunder und dramatische Pokalläufe.",
      country: 'GER'
    },
    "Weser Bremen": {
      en: "Known for their attacking flair, 'Weser-Stadion' miracles, and dramatic cup runs.",
      de: "Bekannt für Offensivspektakel, 'Weser-Stadion'-Wunder und dramatische Pokalläufe.",
      country: 'GER'
    },
    "1. FC Magdeburg": {
      en: "The only East German club to win a European trophy (1974 European Cup Winners' Cup).",
      de: "Der einzige DDR-Club, der je einen Europapokal gewann (Europapokal der Pokalsieger 1974).",
      country: 'GER'
    },
    "FC Elbe Magdeburg": {
      en: "The only East German club to win a European trophy (1974 European Cup Winners' Cup).",
      de: "Der einzige DDR-Club, der je einen Europapokal gewann (Europapokal der Pokalsieger 1974).",
      country: 'GER'
    },
    "Dresden": {
      en: "An East German powerhouse with one of the most vociferous and intimidating fanbases.",
      de: "Ein ostdeutsches Schwergewicht mit einer der lautstärksten und einschüchterndsten Fanszenen.",
      country: 'GER'
    },
    "Rostock": {
      en: "The last champions of East Germany, fighting to reclaim their spot on the big stage.",
      de: "Der letzte DDR-Meister, der unermüdlich um die Rückkehr auf die große Bühne kämpft.",
      country: 'GER'
    },
    "Kaiserslautern": {
      en: "The 'Red Devils' of the Betzenberg, famous for winning the title as a promoted team in 1998.",
      de: "Die 'Roten Teufel' vom Betzenberg, berühmt für die Sensations-Meisterschaft als Aufsteiger 1998.",
      country: 'GER'
    },
    "1. FC Union Berlin": {
      en: "The 'Eisern' cult club from the capital, where fans literally bled to save and build their stadium.",
      de: "Der 'Eiserne' Kult-Klub der Hauptstadt, dessen Fans buchstäblich für ihr Stadion bluteten.",
      country: 'GER'
    },
    "Köpenick": {
      en: "The 'Eisern' cult club from the capital, where fans literally bled to save and build their stadium.",
      de: "Der 'Eiserne' Kult-Klub der Hauptstadt, dessen Fans buchstäblich für ihr Stadion bluteten.",
      country: 'GER'
    },
    "VfB Stuttgart": {
      en: "The Swabian giants known for their fierce youth academy and multiple dramatic championship runs.",
      de: "Die schwäbischen Giganten, bekannt für ihre starke Jugendakademie und dramatische Meisterschaften.",
      country: 'GER'
    },
    "VfL Stuttgart": {
      en: "The Swabian giants known for their fierce youth academy and multiple dramatic championship runs.",
      de: "Die schwäbischen Giganten, bekannt für ihre starke Jugendakademie und dramatische Meisterschaften.",
      country: 'GER'
    },
    "Eintracht Frankfurt": {
      en: "The 'Eagles', renowned for their massive traveling support and magical European cup nights.",
      de: "Die 'Adler', berühmt für ihre gewaltigen Auswärtsfans und magischen Europapokal-Nächte.",
      country: 'GER'
    },
    "Concordia Frankfurt": {
      en: "The 'Eagles', renowned for their massive traveling support and magical European cup nights.",
      de: "Die 'Adler', berühmt für ihre gewaltigen Auswärtsfans und magischen Europapokal-Nächte.",
      country: 'GER'
    },
    "1. FC Nürnberg": {
      en: "Once the undisputed record champions of Germany, now fighting to restore their former glory.",
      de: "Einst der unumstrittene deutsche Rekordmeister, heute auf der Suche nach altem Glanz.",
      country: 'GER'
    },
    "Franken Nürnberg": {
      en: "Once the undisputed record champions of Germany, now fighting to restore their former glory.",
      de: "Einst der unumstrittene deutsche Rekordmeister, heute auf der Suche nach altem Glanz.",
      country: 'GER'
    },
    "TSV 1860 München": {
      en: "The 'Lions', a proud traditional club from Munich battling financial chaos to return to the top.",
      de: "Die 'Löwen', ein stolzer Münchner Traditionsverein im Kampf gegen das finanzielle Chaos.",
      country: 'GER'
    },
    "München Sechzig": {
      en: "The 'Lions', a proud traditional club from Munich battling financial chaos to return to the top.",
      de: "Die 'Löwen', ein stolzer Münchner Traditionsverein im Kampf gegen das finanzielle Chaos.",
      country: 'GER'
    },
    "Mönchengladbach": {
      en: "The legendary 'Foals' of the 70s, playing dynamic, attacking football steeped in tradition.",
      de: "Die legendäre 'Fohlenelf' der 70er, die für dynamischen, offensiven Traditionsfußball steht.",
      country: 'GER'
    },
    "SC Preußen Münster": {
      en: "A founding member of the Bundesliga from Westphalia with a deeply passionate local following.",
      de: "Ein Bundesliga-Gründungsmitglied aus Westfalen mit einer tief verwurzelten lokalen Anhängerschaft.",
      country: 'GER'
    },
    "Prussia Münster": {
      en: "A founding member of the Bundesliga from Westphalia with a deeply passionate local following.",
      de: "Ein Bundesliga-Gründungsmitglied aus Westfalen mit einer tief verwurzelten lokalen Anhängerschaft.",
      country: 'GER'
    },
    "Aachen": {
      en: "Famed for their intense 'Tivoli' atmosphere and dramatic cup runs in the early 2000s.",
      de: "Berühmt für die hitzige 'Tivoli'-Atmosphäre und dramatische Pokalläufe in den frühen 2000ern.",
      country: 'GER'
    },
    "Rot-Weiss Essen": {
      en: "A sleeping giant from the Ruhr with a massive stadium and a fiercely loyal, working-class fanbase.",
      de: "Ein schlafender Riese aus dem Ruhrgebiet mit gewaltigem Stadion und treuer Arbeiterklasse-Fanbasis.",
      country: 'GER'
    },
    "R-W Essen": {
      en: "A sleeping giant from the Ruhr with a massive stadium and a fiercely loyal, working-class fanbase.",
      de: "Ein schlafender Riese aus dem Ruhrgebiet mit gewaltigem Stadion und treuer Arbeiterklasse-Fanbasis.",
      country: 'GER'
    },
    "Cottbus": {
      en: "A gritty East German club famous for surviving against all odds in the Bundesliga in the 2000s.",
      de: "Ein ostdeutscher Kultclub, der sich in den 2000ern allen Widerständen in der Bundesliga trotzte.",
      country: 'GER'
    },
    "BSG Stahl Brandenburg": {
      en: "The blue-and-white steelworkers of Stadion am Quenz, famed for reaching the 1986–87 UEFA Cup from the DDR-Oberliga and featuring in the 2. Bundesliga after reunification.",
      de: "The blue-and-white steelworkers of Stadion am Quenz, famed for reaching the 1986–87 UEFA Cup from the DDR-Oberliga and featuring in the 2. Bundesliga after reunification.",
      country: 'GER'
    },
    "FC Brandenburg": {
      en: "The blue-and-white steelworkers of Stadion am Quenz, carrying a proud industrial football heritage from the Havel city back up the German pyramid.",
      de: "The blue-and-white steelworkers of Stadion am Quenz, carrying a proud industrial football heritage from the Havel city back up the German pyramid.",
      country: 'GER'
    },
    
    // England
    "Man United": {
      en: "A global behemoth with a legendary history of dramatic late goals and historic trebles.",
      de: "Ein globaler Gigant mit einer legendären Historie voller dramatischer später Tore.",
      country: 'ENG'
    },
    "Manchester Red": {
      en: "A global behemoth with a legendary history of dramatic late goals and historic trebles.",
      de: "Ein globaler Gigant mit einer legendären Historie voller dramatischer später Tore.",
      country: 'ENG'
    },
    "Liverpool Blue": {
      en: "One of English football's founding fathers, proud custodians of a historic Merseyside ground and fierce local derby.",
      de: "One of English football's founding fathers, proud custodians of a historic Merseyside ground and fierce local derby.",
      country: 'ENG'
    },
    "Everton": {
      en: "One of English football's founding fathers, proud custodians of Goodison Park and the fierce Merseyside Derby.",
      de: "One of English football's founding fathers, proud custodians of Goodison Park and the fierce Merseyside Derby.",
      country: 'ENG'
    },
    "Liverpool Red": {
      en: "Six-time European champions, famous for the magical, roaring atmosphere of Merseyside European nights.",
      de: "Sechsmaliger Europapokalsieger, berühmt für die magische Atmosphäre europäischer Nächte am Mersey.",
      country: 'ENG'
    },
    "Liverpool FC": {
      en: "Six-time European champions, famous for the magical, roaring atmosphere of Anfield nights.",
      de: "Sechsmaliger Europapokalsieger, berühmt für die magische Atmosphäre der Anfield-Nächte.",
      country: 'ENG'
    },
    "Arsenal": {
      en: "The 'Invincibles', renowned for playing beautiful, technically flawless passing football.",
      de: "Die 'Invincibles', bekannt für wunderschönen, technisch makellosen Passfußball.",
      country: 'ENG'
    },
    "North London Red": {
      en: "The 'Invincibles', renowned for playing beautiful, technically flawless passing football.",
      de: "Die 'Invincibles', bekannt für wunderschönen, technisch makellosen Passfußball.",
      country: 'ENG'
    },
    "Wrexham": {
      en: "A historic Welsh club thrust into the global spotlight by Hollywood ownership and a fierce revival.",
      de: "Ein historischer walisischer Club, der durch Hollywood-Besitzer weltweit ins Rampenlicht rückte.",
      country: 'ENG'
    },
    "Portsmouth": {
      en: "A proud south-coast club with a fiercely loyal fanbase, rebuilding from total financial collapse.",
      de: "Ein stolzer Südküsten-Club, der sich nach dem totalen finanziellen Kollaps neu aufbaut.",
      country: 'ENG'
    },

    // Turkey
    "Galatasaray": {
      en: "The Lions of Istanbul, Turkey's most decorated European champions.",
      de: "Die Löwen aus Istanbul, der erfolgreichste Klub der Türkei auf europäischer Bühne.",
      country: 'TUR'
    },
    "Galata SK": {
      en: "The Lions of Istanbul, Turkey's most decorated European champions.",
      de: "Die Löwen aus Istanbul, der erfolgreichste Klub der Türkei auf europäischer Bühne.",
      country: 'TUR'
    },
    "Fenerbahçe": {
      en: "The Yellow Canaries of Kadıköy, backed by one of the fiercest fanbases in world football.",
      de: "Die Gelben Kanarienvögel aus Kadıköy, angetrieben von einer der heißesten Fanbasen weltweit.",
      country: 'TUR'
    },
    "Kadıköy FK": {
      en: "The Yellow Canaries of Kadıköy, backed by one of the fiercest fanbases in world football.",
      de: "Die Gelben Kanarienvögel aus Kadıköy, angetrieben von einer der heißesten Fanbasen weltweit.",
      country: 'TUR'
    },
    "Beşiktaş": {
      en: "The Black Eagles of the Bosphorus, famous for deafening stadium acoustics and passionate Ultras.",
      de: "Die Schwarzen Adler vom Bosporus, berühmt für die ohrenbetäubende Stadionatmosphäre.",
      country: 'TUR'
    },
    "Boğaziçi Beşiktaş": {
      en: "The Black Eagles of the Bosphorus, famous for deafening stadium acoustics and passionate Ultras.",
      de: "Die Schwarzen Adler vom Bosporus, berühmt für die ohrenbetäubende Stadionatmosphäre.",
      country: 'TUR'
    },
    "Trabzonspor": {
      en: "The Storm of the Black Sea, breaking the Istanbul monopoly with relentless grit.",
      de: "Der Sturm vom Schwarzen Meer, der das Monopol der Istanbuler Klubs brach.",
      country: 'TUR'
    },
    "Karadeniz Trabzon": {
      en: "The Storm of the Black Sea, breaking the Istanbul monopoly with relentless grit.",
      de: "Der Sturm vom Schwarzen Meer, der das Monopol der Istanbuler Klubs brach.",
      country: 'TUR'
    },
    "Bursaspor": {
      en: "The Green Crocodiles, historic former Süper Lig champions fighting to rise back through the divisions.",
      de: "Die Grünen Krokodile, ehemaliger Meister im heroischen Kampf um die Rückkehr in den Profifußball.",
      country: 'TUR'
    },
    "Yeşil Bursa": {
      en: "The Green Crocodiles, historic former Süper Lig champions fighting to rise back through the divisions.",
      de: "Die Grünen Krokodile, ehemaliger Meister im heroischen Kampf um die Rückkehr in den Profifußball.",
      country: 'TUR'
    },
    "Eskişehirspor": {
      en: "A legendary Anatolian giant with an iconic marching band and unconditional supporters.",
      de: "Ein legendärer anatolischer Riese mit treuen Fans und großer Tradition.",
      country: 'TUR'
    },
    "Anadolu Eskişehir": {
      en: "A legendary Anatolian giant with an iconic marching band and unconditional supporters.",
      de: "Ein legendärer anatolischer Riese mit treuen Fans und großer Tradition.",
      country: 'TUR'
    },
    "Kocaelispor": {
      en: "A traditional powerhouse from the Marmara region roaring with intense local pride.",
      de: "Ein traditionsreicher Großklub aus der Marmara-Region mit enormem Fan-Rückhalt.",
      country: 'TUR'
    },
    "Körfez Kocaeli": {
      en: "A traditional powerhouse from the Marmara region roaring with intense local pride.",
      de: "Ein traditionsreicher Großklub aus der Marmara-Region mit enormem Fan-Rückhalt.",
      country: 'TUR'
    },
    "Amed SK": {
      en: "A resilient club backed by passionate regional devotion and vibrant stadium crowds.",
      de: "Ein leidenschaftlicher Klub mit gewaltiger regionaler Identität.",
      country: 'TUR'
    },
    "Diyar Amed": {
      en: "A resilient club backed by passionate regional devotion and vibrant stadium crowds.",
      de: "Ein leidenschaftlicher Klub mit gewaltiger regionaler Identität.",
      country: 'TUR'
    },
    "Göztepe": {
      en: "The fiery jewel of İzmir, whose spectacular pyro displays and loyal fanbase are renowned across Europe.",
      de: "Das Herz von İzmir mit legendären Pyro-Shows und leidenschaftlicher Fankultur.",
      country: 'TUR'
    },
    "İzmir Göztepe": {
      en: "The fiery jewel of İzmir, whose spectacular pyro displays and loyal fanbase are renowned across Europe.",
      de: "Das Herz von İzmir mit legendären Pyro-Shows und leidenschaftlicher Fankultur.",
      country: 'TUR'
    },
    "Samsunspor": {
      en: "The Red Lightning from the north coast, playing in a fortress packed with passionate fans.",
      de: "Der Rote Blitz von der Schwarzmeerküste, getragen von enthusiastischen Fans.",
      country: 'TUR'
    },
    "Samsun 19 Mayıs": {
      en: "The Red Lightning from the north coast, playing in a fortress packed with passionate fans.",
      de: "Der Rote Blitz von der Schwarzmeerküste, getragen von enthusiastischen Fans.",
      country: 'TUR'
    }
  };

  for (const [key, val] of Object.entries(historyDb)) {
    const requiredCountry = (val as { en: string; de: string; country?: string }).country;
    if (requiredCountry && country && country.toUpperCase() !== requiredCountry) {
      continue;
    }
    if (clubName.includes(key)) {
      return val.en;
    }
  }

  // Fallbacks based on region/tier if no specific history exists
  if (country === 'GER') {
    if (tier === 1) return 'An established top-flight club competing on the biggest stage.';
    if (tier === 2) return 'An ambitious second division side dreaming of top-flight promotion.';
    if (tier === 3) return 'A hard-fought third-tier club with a strong local fanbase.';
    if (tier === 4) return 'A traditional regional club, deeply rooted in its local community.';
    return 'A regional club deeply embedded in the local football culture.';
  } else if (country === 'ENG') {
    if (tier === 1) return 'A Premier League club playing in the global spotlight.';
    if (tier === 2) return 'A gritty Championship club fighting for the richest prize in football.';
    if (tier === 3) return 'A proud League One club with deep roots in the local community.';
    if (tier === 4) return 'A League Two side living the dream of the English Football League.';
    return 'A traditional English non-league club.';
  } else if (country === 'TUR') {
    if (tier === 1) return 'A passionate Süper Lig club competing under immense fan pressure.';
    if (tier === 2) return 'A gritty 1. Lig club fighting for top-flight promotion.';
    return 'A proud TFF 2. Lig side deeply rooted in its local community.';
  }

  return 'A proud local club with ambitious goals.';
};

/**
 * Surgically corrects truncated and corrupted player names (e.g. "ngel Di Mara" -> "Angel Di Maria")
 * and standardizes international diacritics into clean Latin characters.
 */
export const sanitizePlayerName = (rawName?: string): string => {
  if (!rawName || typeof rawName !== 'string') return '';

  let name = rawName;

  const specificFixes: [RegExp, string][] = [
    [/\bÁngel\b/gu, 'Angel'],
    [/(?:^|(?<=\s))ngel\b/gu, 'Angel'],
    [/\bDi María\b/gu, 'Di Maria'],
    [/\bDi Mara\b/gu, 'Di Maria'],
    [/\bJulián\b/gu, 'Julian'],
    [/(?:^|(?<=\s))Julin\b/gu, 'Julian'],
    [/\bNicolás\b/gu, 'Nicolas'],
    [/(?:^|(?<=\s))Nicols\b/gu, 'Nicolas'],
    [/\bÁlvarez\b/gu, 'Alvarez'],
    [/(?:^|(?<=\s))lvarez\b/gu, 'Alvarez'],
    [/\bMartínez\b/gu, 'Martinez'],
    [/(?:^|(?<=\s))Martnez\b/gu, 'Martinez'],
    [/\bFernández\b/gu, 'Fernandez'],
    [/(?:^|(?<=\s))Fernndez\b/gu, 'Fernandez'],
    [/\bGarcía\b/gu, 'Garcia'],
    [/(?:^|(?<=\s))Garca\b/gu, 'Garcia'],
    [/\bRodríguez\b/gu, 'Rodriguez'],
    [/(?:^|(?<=\s))Rodrguez\b/gu, 'Rodriguez'],
    [/\bGonzález\b/gu, 'Gonzalez'],
    [/(?:^|(?<=\s))Gonzlez\b/gu, 'Gonzalez'],
    [/\bLópez\b/gu, 'Lopez'],
    [/(?:^|(?<=\s))Lpez\b/gu, 'Lopez'],
    [/\bSánchez\b/gu, 'Sanchez'],
    [/(?:^|(?<=\s))Snchez\b/gu, 'Sanchez'],
    [/\bPérez\b/gu, 'Perez'],
    [/(?:^|(?<=\s))Prez\b/gu, 'Perez'],
    [/\bGómez\b/gu, 'Gomez'],
    [/(?:^|(?<=\s))Gmez\b/gu, 'Gomez'],
    [/\bMartín\b/gu, 'Martin'],
    [/(?:^|(?<=\s))Martn\b/gu, 'Martin'],
    [/\bJiménez\b/gu, 'Jimenez'],
    [/(?:^|(?<=\s))Jimnez\b/gu, 'Jimenez'],
    [/\bHernández\b/gu, 'Hernandez'],
    [/(?:^|(?<=\s))Hernndez\b/gu, 'Hernandez'],
    [/\bDíaz\b/gu, 'Diaz'],
    [/(?:^|(?<=\s))Daz\b/gu, 'Diaz'],
    [/\bMoisés\b/gu, 'Moises'],
    [/(?:^|(?<=\s))Moiss\b/gu, 'Moises'],
    [/\bFélix\b/gu, 'Felix'],
    [/(?:^|(?<=\s))Flix\b/gu, 'Felix'],
    [/\bHincapié\b/gu, 'Hincapie'],
    [/(?:^|(?<=\s))Hincapi\b/gu, 'Hincapie'],
    [/\bEstupiñán\b/gu, 'Estupinan'],
    [/(?:^|(?<=\s))Estupin\b/gu, 'Estupinan'],
    [/\bPáez\b/gu, 'Paez'],
    [/(?:^|(?<=\s))Pez\b/gu, 'Paez'],
    [/\bMéndez\b/gu, 'Mendez'],
    [/(?:^|(?<=\s))Mndez\b/gu, 'Mendez'],
    [/\bAurélien\b/gu, 'Aurelien'],
    [/(?:^|(?<=\s))Aurlien\b/gu, 'Aurelien'],
    [/\bTchouaméni\b/gu, 'Tchouameni'],
    [/(?:^|(?<=\s))Tchouamni\b/gu, 'Tchouameni'],
    [/\bKonaté\b/gu, 'Konate'],
    [/(?:^|(?<=\s))Konat\b/gu, 'Konate'],
    [/\bKoundé\b/gu, 'Kounde'],
    [/(?:^|(?<=\s))Kound\b/gu, 'Kounde'],
    [/\bZaïre-Emery\b/gu, 'Zaire-Emery'],
    [/(?:^|(?<=\s))Zare-Emery\b/gu, 'Zaire-Emery'],
    [/\bVinícius\b/gu, 'Vinicius'],
    [/(?:^|(?<=\s))Vincius\b/gu, 'Vinicius'],
    [/\bJúnior\b/gu, 'Junior'],
    [/(?:^|(?<=\s))Jnior\b/gu, 'Junior'],
    [/\bMichał\b/gu, 'Michal'],
    [/(?:^|(?<=\s))Micha\b/gu, 'Michal'],
    [/\bZieliński\b/gu, 'Zielinski'],
    [/(?:^|(?<=\s))Zieliski\b/gu, 'Zielinski'],
    [/\bSzczęsny\b/gu, 'Szczesny'],
    [/(?:^|(?<=\s))Szczsny\b/gu, 'Szczesny'],
    [/\bWiśniewski\b/gu, 'Wisniewski'],
    [/(?:^|(?<=\s))Winiewski\b/gu, 'Wisniewski'],
    [/\bDąbrowski\b/gu, 'Dabrowski'],
    [/(?:^|(?<=\s))Dbrowski\b/gu, 'Dabrowski'],
    [/\bKamiński\b/gu, 'Kaminski'],
    [/(?:^|(?<=\s))Kamiski\b/gu, 'Kaminski'],
    [/\bSzymański\b/gu, 'Szymanski'],
    [/(?:^|(?<=\s))Szymaski\b/gu, 'Szymanski'],
    [/\bWójtowicz\b/gu, 'Wojtowicz'],
    [/(?:^|(?<=\s))Wjtowicz\b/gu, 'Wojtowicz'],
    [/\bKozłowski\b/gu, 'Kozlowski'],
    [/(?:^|(?<=\s))Kozowski\b/gu, 'Kozlowski'],
    [/\bWöber\b/gu, 'Woeber'],
    [/(?:^|(?<=\s))Wber\b/gu, 'Woeber'],
    [/\bSchär\b/gu, 'Schar'],
    [/(?:^|(?<=\s))Schr\b/gu, 'Schar'],
    [/\bSchäfer\b/gu, 'Schaefer'],
    [/(?:^|(?<=\s))Schfer\b/gu, 'Schaefer'],
    [/\bSchröder\b/gu, 'Schroeder'],
    [/(?:^|(?<=\s))Schrder\b/gu, 'Schroeder'],
    [/\bKrüger\b/gu, 'Krueger'],
    [/(?:^|(?<=\s))Krger\b/gu, 'Krueger'],
    [/\bKühne\b/gu, 'Kuehne'],
    [/(?:^|(?<=\s))Khne\b/gu, 'Kuehne'],
    [/\bRaúl\b/gu, 'Raul'],
    [/(?:^|(?<=\s))Ral\b/gu, 'Raul'],
    [/\bCésar\b/gu, 'Cesar'],
    [/(?:^|(?<=\s))Csar\b/gu, 'Cesar'],
    [/\bOrbelín\b/gu, 'Orbelin'],
    [/(?:^|(?<=\s))Orbeln\b/gu, 'Orbelin'],
    [/\bVásquez\b/gu, 'Vasquez'],
    [/(?:^|(?<=\s))Vsquez\b/gu, 'Vasquez'],
    [/\bQuiñones\b/gu, 'Quinones'],
    [/(?:^|(?<=\s))Quiones\b/gu, 'Quinones'],
    [/\bChávez\b/gu, 'Chavez'],
    [/(?:^|(?<=\s))Chvez\b/gu, 'Chavez'],
    [/\bIsmaël\b/gu, 'Ismael'],
    [/(?:^|(?<=\s))Ismal\b/gu, 'Ismael'],
    [/\bEustáquio\b/gu, 'Eustaquio'],
    [/(?:^|(?<=\s))Eustquio\b/gu, 'Eustaquio'],
    [/\bKoné\b/gu, 'Kone'],
    [/(?:^|(?<=\s))Kon\b/gu, 'Kone'],
    [/\bJoão\b/gu, 'Joao'],
    [/(?:^|(?<=\s))Joo\b/gu, 'Joao'],
    [/\bTomás\b/gu, 'Tomas'],
    [/(?:^|(?<=\s))Toms\b/gu, 'Tomas'],
    [/\bGonçalo\b/gu, 'Goncalo'],
    [/(?:^|(?<=\s))Gonalo\b/gu, 'Goncalo'],
    [/\bÁlvaro\b/gu, 'Alvaro'],
    [/(?:^|(?<=\s))lvaro\b/gu, 'Alvaro'],
    [/\bAdrián\b/gu, 'Adrian'],
    [/(?:^|(?<=\s))Adrin\b/gu, 'Adrian'],
    [/\bSantos Borré\b/gu, 'Santos Borre'],
    [/\bSantos Borr\b/gu, 'Santos Borre'],
    [/\bDurán\b/gu, 'Duran'],
    [/(?:^|(?<=\s))Durn\b/gu, 'Duran'],
    [/\bMüller\b/gu, 'Mueller'],
    [/(?:^|(?<=\s))Mller\b/gu, 'Mueller'],
    [/\bJörg\b/gu, 'Joerg'],
    [/(?:^|(?<=\s))Jrg\b/gu, 'Joerg'],
    [/\bJürgen\b/gu, 'Juergen'],
    [/(?:^|(?<=\s))Jrgen\b/gu, 'Juergen'],
    [/\bBäcker\b/gu, 'Baecker'],
    [/(?:^|(?<=\s))Bcker\b/gu, 'Baecker'],
    [/\bJäger\b/gu, 'Jaeger'],
    [/(?:^|(?<=\s))Jger\b/gu, 'Jaeger'],
  ];

  for (const [pattern, replacement] of specificFixes) {
    name = name.replace(pattern, replacement);
  }

  // Standard German umlaut transliteration into standard Latin (ae, oe, ue, ss)
  name = name
    .replace(/ä/g, 'ae')
    .replace(/Ä/g, 'Ae')
    .replace(/ö/g, 'oe')
    .replace(/Ö/g, 'Oe')
    .replace(/ü/g, 'ue')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss');

  // Normalize any remaining unicode diacritics and special characters into standard Latin
  name = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[łŁ]/g, 'l');

  return name;
};

/**
 * Standardizes German umlauts and corrupted German strings across events and notifications
 * to standard ASCII transliterations (ae, oe, ue, ss).
 */
export const sanitizeGermanText = (rawText?: string): string => {
  if (!rawText || typeof rawText !== 'string') return '';
  let str = rawText;
  const germanFixes: [RegExp, string][] = [
    [/([a-zäöüß]*)Prfer\b/g, '$1Pruefer'],
    [/([a-zäöüß]*)prfer\b/g, '$1pruefer'],
    [/([a-zäöüß]*)Prf([a-zäöüß]*)\b/g, '$1Pruef$2'],
    [/([a-zäöüß]*)prf([a-zäöüß]*)\b/g, '$1pruef$2'],
    [/([a-zäöüß]*)Mngel([a-zäöüß]*)\b/g, '$1Maengel$2'],
    [/([a-zäöüß]*)mngel([a-zäöüß]*)\b/g, '$1maengel$2'],
    [/([a-zäöüß]*)Mngeln\b/g, '$1Maengeln'],
    [/([a-zäöüß]*)mngeln\b/g, '$1maengeln'],
    [/([a-zäöüß]*)Mngelt\b/g, '$1Maengelt'],
    [/([a-zäöüß]*)mngelt\b/g, '$1maengelt'],
    [/([a-zäöüß]*)Wrstchen\b/g, '$1Wuerstchen'],
    [/([a-zäöüß]*)wrstchen\b/g, '$1wuerstchen'],
    [/\bZhe\b/g, 'Zaehe'],
    [/\bzhe\b/g, 'zaehe'],
    [/\bMilliardr\b/gi, 'Milliardaer'],
    [/\berhltst\b/gi, 'erhaeltst'],
    [/\bhinterlsst\b/gi, 'hinterlaesst'],
    [/\bgelhmt\b/gi, 'gelaehmt'],
    [/\bNDERN\b/g, 'AENDERN'],
    [/\bberholt\b/gi, 'ueberholt'],
    [/\bgehrst\b/gi, 'gehoerst'],
    [/\bSchlieung\b/gi, 'Schliessung'],
    [/\bSchlieen\b/gi, 'Schliessen'],
    [/\bschlieen\b/gi, 'schliessen'],
    [/\bWeiterkmpfen\b/gi, 'Weiterkaempfen'],
    [/\bKapazitt\b/gi, 'Kapazitaet'],
    [/\baufrsten\b/gi, 'aufruesten'],
    [/\bErgnzungsspieler\b/gi, 'Ergaenzungsspieler'],
    [/\bHaupttribne\b/gi, 'Haupttribuene'],
    [/\bTribne\b/gi, 'Tribuene'],
    [/\bvorbergehend\b/gi, 'voruebergehend'],
    [/\bEiweishakes\b/gi, 'Eiweiss-Shakes'],
    [/\bEiwei\b/gi, 'Eiweiss'],
    [/\bzurckgestuft\b/gi, 'zurueckgestuft'],
    [/\bzurck\b/gi, 'zurueck'],
    [/\bVerhltnis\b/gi, 'Verhaeltnis'],
    [/\bbefrdert\b/gi, 'befoerdert'],
    [/\bnachgerckt\b/gi, 'nachgerueckt'],
    [/\bKhne\b/gi, 'Kuehne'],
    [/\bSchfer\b/gi, 'Schaefer'],
    [/\bSchrder\b/gi, 'Schroeder'],
    [/\bKrger\b/gi, 'Krueger'],
  ];
  for (const [pattern, replacement] of germanFixes) {
    str = str.replace(pattern, replacement);
  }
  str = str
    .replace(/ä/g, 'ae')
    .replace(/Ä/g, 'Ae')
    .replace(/ö/g, 'oe')
    .replace(/Ö/g, 'Oe')
    .replace(/ü/g, 'ue')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss');
  return str;
};

