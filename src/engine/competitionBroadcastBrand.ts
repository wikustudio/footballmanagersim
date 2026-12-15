import { CompetitionKind } from '../utils/competitionLogos';
import { getRegion } from '../utils/regionHelpers';

export type BroadcastMotifKind =
  | 'starball'
  | 'europa_waves'
  | 'conference_rays'
  | 'global_meridian'
  | 'cup_heritage'
  | 'league_lines';

export interface CompetitionBroadcastBrand {
  id: string;
  tagline: string;
  motif: BroadcastMotifKind;
  /** Hex palette for CSS gradients, borders, SVG motif, and 3D stadium LED boards */
  accentHex: string;
  accentLightHex: string;
  accentDarkHex: string;
  shellBgHex: string;
  topBarBgHex: string;
  scoreboardBgHex: string;
  footerBgHex: string;
  borderHex: string;
  topStripeGradient: string;
  scorebugBorderHex: string;
  /** Tailwind classes for interactive/text tokens */
  activeSpeedClass: string;
  statusAccentClass: string;
  badgeTextClass: string;
  badgeBgClass: string;
  highlightMinuteClass: string;
  /** 3D Stadium LED Perimeter Board branding */
  ledBoardBg: string;
  ledBoardSecondaryBg: string;
  ledBoardAccent: string;
  ledBoardText: string;
  ledBoardTitle: string;
  ledBoardSubtitle: string;
}

export interface ResolveCompetitionBrandParams {
  competitionKind: CompetitionKind;
  competitionId?: string;
  competitionName?: string;
  country?: string;
  tier?: number;
  ddType?: 'title' | 'relegation' | 'promotion_playoff';
  isCrossTierPlayoff?: boolean;
  isFinal?: boolean;
}

interface CountryPalette {
  accent: string;
  accentLight: string;
  accentDark: string;
  shellBg: string;
  topBarBg: string;
  scoreboardBg: string;
  footerBg: string;
  stripeEnd: string;
  ledSecondary: string;
  ledAccent: string;
  activeSpeed: string;
  statusAccent: string;
  badgeText: string;
  badgeBg: string;
  minuteClass: string;
  leagueTagline?: string;
  cupSubtitle?: string;
  supercupSubtitle?: string;
}

/**
 * Country-authentic broadcast palettes covering all 34+ playable countries
 * across UEFA, CONMEBOL, CONCACAF, and AFC.
 */
const COUNTRY_BROADCAST_PALETTES: Record<string, CountryPalette> = {
  // === EUROPE (UEFA) ===
  POR: {
    accent: '#10B981',
    accentLight: '#6EE7B7',
    accentDark: '#065F46',
    shellBg: '#07140E',
    topBarBg: '#0C2117',
    scoreboardBg: '#040D09',
    footerBg: '#0A1B13',
    stripeEnd: '#EF4444',
    ledSecondary: '#047857',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-emerald-400 text-slate-950',
    statusAccent: 'text-emerald-300',
    badgeText: 'text-emerald-200',
    badgeBg: 'bg-emerald-950/85 border-emerald-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Jornada Final',
    cupSubtitle: 'TAÇA FINALE',
    supercupSubtitle: 'SUPERTAÇA FINAL',
  },
  NED: {
    accent: '#F97316',
    accentLight: '#FDBA74',
    accentDark: '#9A3412',
    shellBg: '#120C07',
    topBarBg: '#1D130B',
    scoreboardBg: '#0B0704',
    footerBg: '#171009',
    stripeEnd: '#3B82F6',
    ledSecondary: '#EA580C',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-orange-400 text-slate-950',
    statusAccent: 'text-orange-300',
    badgeText: 'text-orange-200',
    badgeBg: 'bg-orange-950/85 border-orange-400/45',
    minuteClass: 'text-orange-700',
    leagueTagline: 'Final Speelronde',
    cupSubtitle: 'BEKER FINALE',
  },
  BEL: {
    accent: '#F59E0B',
    accentLight: '#FDE68A',
    accentDark: '#78350F',
    shellBg: '#140C07',
    topBarBg: '#20130B',
    scoreboardBg: '#0D0804',
    footerBg: '#1A1009',
    stripeEnd: '#EF4444',
    ledSecondary: '#B91C1C',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-400 text-slate-950',
    statusAccent: 'text-amber-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-amber-950/85 border-amber-400/45',
    minuteClass: 'text-amber-700',
    leagueTagline: 'Championship Playoff',
  },
  SCO: {
    accent: '#3B82F6',
    accentLight: '#93C5FD',
    accentDark: '#1E3A8A',
    shellBg: '#060F24',
    topBarBg: '#0B1A3B',
    scoreboardBg: '#040A1A',
    footerBg: '#091530',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-sky-300 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-blue-100',
    badgeBg: 'bg-blue-950/85 border-blue-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Final Day Live',
    cupSubtitle: 'HAMPDEN FINAL',
  },
  WAL: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#7F1D1D',
    shellBg: '#14080A',
    topBarBg: '#1F0D10',
    scoreboardBg: '#0D0506',
    footerBg: '#190A0D',
    stripeEnd: '#22C55E',
    ledSecondary: '#B91C1C',
    ledAccent: '#86EFAC',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Cymru Final Day',
  },
  TUR: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#180709',
    topBarBg: '#240B0E',
    scoreboardBg: '#110406',
    footerBg: '#1E090C',
    stripeEnd: '#FACC15',
    ledSecondary: '#DC2626',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-red-500 text-white',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Final Haftası',
    supercupSubtitle: 'SÜPER KUPA',
  },
  POL: {
    accent: '#F43F5E',
    accentLight: '#FDA4AF',
    accentDark: '#881337',
    shellBg: '#16080C',
    topBarBg: '#220C12',
    scoreboardBg: '#0F0508',
    footerBg: '#1C0A0F',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#BE123C',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-rose-400 text-slate-950',
    statusAccent: 'text-rose-300',
    badgeText: 'text-rose-200',
    badgeBg: 'bg-rose-950/85 border-rose-400/45',
    minuteClass: 'text-rose-700',
    leagueTagline: 'Final Kolejka',
  },
  AUT: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#160809',
    topBarBg: '#210D0F',
    scoreboardBg: '#0E0506',
    footerBg: '#1B0A0C',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Finalrunde Live',
  },
  SUI: {
    accent: '#E11D48',
    accentLight: '#FDA4AF',
    accentDark: '#881337',
    shellBg: '#17070B',
    topBarBg: '#240B11',
    scoreboardBg: '#100407',
    footerBg: '#1D090E',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#BE123C',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-rose-400 text-slate-950',
    statusAccent: 'text-rose-300',
    badgeText: 'text-rose-200',
    badgeBg: 'bg-rose-950/85 border-rose-400/45',
    minuteClass: 'text-rose-700',
    leagueTagline: 'Final Day Live',
  },
  DEN: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#17080A',
    topBarBg: '#230D10',
    scoreboardBg: '#100506',
    footerBg: '#1C0A0C',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Superliga Finale',
  },
  NOR: {
    accent: '#3B82F6',
    accentLight: '#93C5FD',
    accentDark: '#1E3A8A',
    shellBg: '#091024',
    topBarBg: '#101B3B',
    scoreboardBg: '#060B19',
    footerBg: '#0D1630',
    stripeEnd: '#EF4444',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FCA5A5',
    activeSpeed: 'bg-sky-400 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-blue-200',
    badgeBg: 'bg-blue-950/85 border-blue-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Final Round Live',
  },
  SWE: {
    accent: '#FACC15',
    accentLight: '#FEF08A',
    accentDark: '#1E3A8A',
    shellBg: '#071124',
    topBarBg: '#0D1C3A',
    scoreboardBg: '#050B18',
    footerBg: '#0A1730',
    stripeEnd: '#38BDF8',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-300 text-slate-950',
    statusAccent: 'text-amber-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-blue-950/85 border-amber-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Final Round Live',
  },
  SVK: {
    accent: '#3B82F6',
    accentLight: '#93C5FD',
    accentDark: '#1E3A8A',
    shellBg: '#071024',
    topBarBg: '#0D1A3B',
    scoreboardBg: '#050A18',
    footerBg: '#0A1530',
    stripeEnd: '#EF4444',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-sky-400 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-blue-200',
    badgeBg: 'bg-blue-950/85 border-blue-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Final Matchday',
  },
  CRO: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#1E3A8A',
    shellBg: '#120A18',
    topBarBg: '#1C1026',
    scoreboardBg: '#0B0610',
    footerBg: '#170D1F',
    stripeEnd: '#3B82F6',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Final Round Live',
  },
  GRE: {
    accent: '#0EA5E9',
    accentLight: '#7DD3FC',
    accentDark: '#0369A1',
    shellBg: '#061426',
    topBarBg: '#0A203D',
    scoreboardBg: '#040D1A',
    footerBg: '#081A32',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#0284C7',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-sky-400 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-sky-200',
    badgeBg: 'bg-sky-950/85 border-sky-400/45',
    minuteClass: 'text-sky-700',
    leagueTagline: 'Playoff Finale',
  },

  // === SOUTH AMERICA (CONMEBOL) ===
  BRA: {
    accent: '#10B981',
    accentLight: '#FDE047',
    accentDark: '#065F46',
    shellBg: '#06150E',
    topBarBg: '#0B2318',
    scoreboardBg: '#040E09',
    footerBg: '#081C13',
    stripeEnd: '#FACC15',
    ledSecondary: '#059669',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-400 text-slate-950',
    statusAccent: 'text-emerald-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-emerald-950/85 border-amber-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Rodada Final',
    cupSubtitle: 'COPA DO BRASIL',
    supercupSubtitle: 'SUPERCOPA REI',
  },
  ARG: {
    accent: '#38BDF8',
    accentLight: '#BAE6FD',
    accentDark: '#0369A1',
    shellBg: '#061322',
    topBarBg: '#0B1F38',
    scoreboardBg: '#040D18',
    footerBg: '#08192E',
    stripeEnd: '#FACC15',
    ledSecondary: '#0284C7',
    ledAccent: '#FDE047',
    activeSpeed: 'bg-sky-300 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-sky-100',
    badgeBg: 'bg-sky-950/85 border-sky-400/45',
    minuteClass: 'text-sky-700',
    leagueTagline: 'Fecha Final',
    cupSubtitle: 'COPA ARGENTINA',
    supercupSubtitle: 'SUPERCOPA FINAL',
  },
  COL: {
    accent: '#FACC15',
    accentLight: '#FEF08A',
    accentDark: '#1E3A8A',
    shellBg: '#121007',
    topBarBg: '#1E1A0C',
    scoreboardBg: '#0C0A04',
    footerBg: '#181509',
    stripeEnd: '#EF4444',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-400 text-slate-950',
    statusAccent: 'text-amber-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-amber-950/85 border-amber-400/45',
    minuteClass: 'text-amber-700',
    leagueTagline: 'Fecha Final',
  },
  ECU: {
    accent: '#F59E0B',
    accentLight: '#FDE68A',
    accentDark: '#1E3A8A',
    shellBg: '#121008',
    topBarBg: '#1D190C',
    scoreboardBg: '#0B0905',
    footerBg: '#17140A',
    stripeEnd: '#3B82F6',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-400 text-slate-950',
    statusAccent: 'text-amber-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-amber-950/85 border-amber-400/45',
    minuteClass: 'text-amber-700',
    leagueTagline: 'Fecha Decisiva',
  },
  PER: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#17080A',
    topBarBg: '#230D10',
    scoreboardBg: '#0F0506',
    footerBg: '#1D0A0C',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Fecha Final',
  },
  BOL: {
    accent: '#22C55E',
    accentLight: '#86EFAC',
    accentDark: '#166534',
    shellBg: '#08140C',
    topBarBg: '#0E2114',
    scoreboardBg: '#050D08',
    footerBg: '#0B1B10',
    stripeEnd: '#FACC15',
    ledSecondary: '#15803D',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-emerald-400 text-slate-950',
    statusAccent: 'text-emerald-300',
    badgeText: 'text-emerald-200',
    badgeBg: 'bg-emerald-950/85 border-emerald-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Fecha Final',
  },
  PAR: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#1E3A8A',
    shellBg: '#14090E',
    topBarBg: '#1F0E16',
    scoreboardBg: '#0D0609',
    footerBg: '#190B12',
    stripeEnd: '#3B82F6',
    ledSecondary: '#DC2626',
    ledAccent: '#93C5FD',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Fecha Final',
  },
  CHI: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#1E3A8A',
    shellBg: '#120912',
    topBarBg: '#1D0E1D',
    scoreboardBg: '#0B060C',
    footerBg: '#170B17',
    stripeEnd: '#38BDF8',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Fecha Final',
  },

  // === NORTH AMERICA (CONCACAF) ===
  USA: {
    accent: '#3B82F6',
    accentLight: '#93C5FD',
    accentDark: '#1E3A8A',
    shellBg: '#081022',
    topBarBg: '#0E1B38',
    scoreboardBg: '#050A18',
    footerBg: '#0B162E',
    stripeEnd: '#EF4444',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FCA5A5',
    activeSpeed: 'bg-sky-400 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-blue-100',
    badgeBg: 'bg-blue-950/85 border-blue-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Decision Day',
    cupSubtitle: 'OPEN CUP TIE',
  },
  CAN: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#17080A',
    topBarBg: '#230C0F',
    scoreboardBg: '#100506',
    footerBg: '#1D0A0D',
    stripeEnd: '#FFFFFF',
    ledSecondary: '#DC2626',
    ledAccent: '#FFFFFF',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Final Matchday',
  },
  MEX: {
    accent: '#10B981',
    accentLight: '#6EE7B7',
    accentDark: '#065F46',
    shellBg: '#07140E',
    topBarBg: '#0C2117',
    scoreboardBg: '#040D09',
    footerBg: '#0A1B13',
    stripeEnd: '#EF4444',
    ledSecondary: '#059669',
    ledAccent: '#FCA5A5',
    activeSpeed: 'bg-emerald-400 text-slate-950',
    statusAccent: 'text-emerald-300',
    badgeText: 'text-emerald-200',
    badgeBg: 'bg-emerald-950/85 border-emerald-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Liguilla Final',
  },

  // === ASIA / OCEANIA (AFC) ===
  JPN: {
    accent: '#3B82F6',
    accentLight: '#93C5FD',
    accentDark: '#1E3A8A',
    shellBg: '#070F22',
    topBarBg: '#0C1A38',
    scoreboardBg: '#040A17',
    footerBg: '#0A152E',
    stripeEnd: '#EF4444',
    ledSecondary: '#1D4ED8',
    ledAccent: '#FCA5A5',
    activeSpeed: 'bg-sky-400 text-slate-950',
    statusAccent: 'text-sky-300',
    badgeText: 'text-blue-100',
    badgeBg: 'bg-blue-950/85 border-blue-400/45',
    minuteClass: 'text-blue-700',
    leagueTagline: 'Final Matchweek',
    cupSubtitle: "EMPEROR'S CUP",
  },
  KOR: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#1E3A8A',
    shellBg: '#120A16',
    topBarBg: '#1C1023',
    scoreboardBg: '#0B060E',
    footerBg: '#170D1D',
    stripeEnd: '#3B82F6',
    ledSecondary: '#DC2626',
    ledAccent: '#93C5FD',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Final Round Live',
  },
  AUS: {
    accent: '#F59E0B',
    accentLight: '#FDE68A',
    accentDark: '#065F46',
    shellBg: '#081410',
    topBarBg: '#0E211A',
    scoreboardBg: '#050E0B',
    footerBg: '#0B1B15',
    stripeEnd: '#10B981',
    ledSecondary: '#047857',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-amber-400 text-slate-950',
    statusAccent: 'text-amber-300',
    badgeText: 'text-amber-200',
    badgeBg: 'bg-emerald-950/85 border-amber-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Finals Series',
  },
  KSA: {
    accent: '#10B981',
    accentLight: '#6EE7B7',
    accentDark: '#065F46',
    shellBg: '#06150E',
    topBarBg: '#0A2217',
    scoreboardBg: '#040E09',
    footerBg: '#081C13',
    stripeEnd: '#FACC15',
    ledSecondary: '#059669',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-emerald-400 text-slate-950',
    statusAccent: 'text-emerald-300',
    badgeText: 'text-emerald-200',
    badgeBg: 'bg-emerald-950/85 border-emerald-400/45',
    minuteClass: 'text-emerald-700',
    leagueTagline: 'Final Round Live',
  },
  IND: {
    accent: '#F97316',
    accentLight: '#FDBA74',
    accentDark: '#1E3A8A',
    shellBg: '#0D1020',
    topBarBg: '#151A33',
    scoreboardBg: '#080A16',
    footerBg: '#11152A',
    stripeEnd: '#22C55E',
    ledSecondary: '#EA580C',
    ledAccent: '#86EFAC',
    activeSpeed: 'bg-orange-400 text-slate-950',
    statusAccent: 'text-orange-300',
    badgeText: 'text-orange-200',
    badgeBg: 'bg-orange-950/85 border-orange-400/45',
    minuteClass: 'text-orange-700',
    leagueTagline: 'Final Matchday',
  },
  IDN: {
    accent: '#EF4444',
    accentLight: '#FCA5A5',
    accentDark: '#991B1B',
    shellBg: '#170709',
    topBarBg: '#240C0F',
    scoreboardBg: '#100406',
    footerBg: '#1D090C',
    stripeEnd: '#FACC15',
    ledSecondary: '#DC2626',
    ledAccent: '#FACC15',
    activeSpeed: 'bg-red-400 text-slate-950',
    statusAccent: 'text-red-300',
    badgeText: 'text-red-200',
    badgeBg: 'bg-red-950/85 border-red-400/45',
    minuteClass: 'text-red-700',
    leagueTagline: 'Pekan Terakhir',
  },
};

export function resolveCompetitionBroadcastBrand(
  params: ResolveCompetitionBrandParams
): CompetitionBroadcastBrand {
  const {
    competitionKind,
    competitionId = 'league',
    competitionName = '',
    country = 'GER',
    tier = 1,
    ddType,
    isCrossTierPlayoff = false,
    isFinal = false,
  } = params;

  const comp = (competitionId || '').toLowerCase();
  const ctry = (country || 'GER').toUpperCase();
  const region = getRegion(ctry);
  const countryPal = COUNTRY_BROADCAST_PALETTES[ctry];

  // =========================================================================
  // 0. SUPERCUP CURTAIN RAISERS (All 34 Countries — Sovereign Gold & National Identity)
  // =========================================================================
  if (competitionKind === 'supercup' || comp === 'supercup') {
    if (ctry === 'ENG') {
      return {
        id: 'supercup_eng',
        tagline: 'Community Shield',
        motif: 'cup_heritage',
        accentHex: '#E11D48',
        accentLightHex: '#FDE047',
        accentDarkHex: '#881337',
        shellBgHex: '#18070D',
        topBarBgHex: '#250B15',
        scoreboardBgHex: '#110409',
        footerBgHex: '#1E0911',
        borderHex: 'rgba(250, 204, 21, 0.42)',
        topStripeGradient: 'linear-gradient(90deg, #9F1239 0%, #E11D48 52%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-amber-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: 'bg-rose-950/85 border-amber-400/45',
        highlightMinuteClass: 'text-rose-700',
        ledBoardBg: '#1C0810',
        ledBoardSecondaryBg: '#BE123C',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'COMMUNITY SHIELD').toUpperCase().slice(0, 18),
        ledBoardSubtitle: 'WEMBLEY CURTAIN RAISER',
      };
    }

    if (ctry === 'GER') {
      return {
        id: 'supercup_ger',
        tagline: 'Supercup Final',
        motif: 'cup_heritage',
        accentHex: '#EF4444',
        accentLightHex: '#FDE047',
        accentDarkHex: '#991B1B',
        shellBgHex: '#140808',
        topBarBgHex: '#200C0D',
        scoreboardBgHex: '#0D0505',
        footerBgHex: '#19090A',
        borderHex: 'rgba(250, 204, 21, 0.42)',
        topStripeGradient: 'linear-gradient(90deg, #991B1B 0%, #EF4444 50%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-amber-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: 'bg-red-950/85 border-amber-400/45',
        highlightMinuteClass: 'text-red-700',
        ledBoardBg: '#19080A',
        ledBoardSecondaryBg: '#DC2626',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'SUPERCUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: 'SUPERCUP FINALE',
      };
    }

    if (ctry === 'ESP' || ctry === 'ITA' || ctry === 'FRA') {
      const isEsp = ctry === 'ESP';
      const isIta = ctry === 'ITA';
      return {
        id: `supercup_${ctry.toLowerCase()}`,
        tagline: isEsp ? 'Supercopa Final' : isIta ? 'Supercoppa Final' : 'Champions Trophy',
        motif: 'cup_heritage',
        accentHex: isEsp ? '#EF4444' : isIta ? '#38BDF8' : '#6366F1',
        accentLightHex: '#FDE047',
        accentDarkHex: isEsp ? '#9F1239' : isIta ? '#075985' : '#312E81',
        shellBgHex: isEsp ? '#16080B' : isIta ? '#061326' : '#090D24',
        topBarBgHex: isEsp ? '#220C11' : isIta ? '#0B1F3D' : '#10173B',
        scoreboardBgHex: isEsp ? '#0E0507' : isIta ? '#040C1A' : '#06091B',
        footerBgHex: isEsp ? '#1B090E' : isIta ? '#091A33' : '#0C1230',
        borderHex: 'rgba(250, 204, 21, 0.42)',
        topStripeGradient: isEsp
          ? 'linear-gradient(90deg, #9F1239 0%, #EF4444 50%, #FACC15 100%)'
          : isIta
          ? 'linear-gradient(90deg, #0284C7 0%, #38BDF8 50%, #FACC15 100%)'
          : 'linear-gradient(90deg, #3730A3 0%, #6366F1 50%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-amber-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: isEsp
          ? 'bg-rose-950/85 border-amber-400/45'
          : isIta
          ? 'bg-sky-950/85 border-amber-400/45'
          : 'bg-indigo-950/85 border-amber-400/45',
        highlightMinuteClass: isEsp ? 'text-rose-700' : isIta ? 'text-sky-700' : 'text-indigo-700',
        ledBoardBg: isEsp ? '#1B0A0F' : isIta ? '#071B36' : '#0A1130',
        ledBoardSecondaryBg: isEsp ? '#BE123C' : isIta ? '#0284C7' : '#4338CA',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'SUPERCUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isEsp ? 'SUPERCOPA FINAL' : isIta ? 'SUPERCOPPA FINALE' : 'TROPHÉE FINAL',
      };
    }

    if (countryPal) {
      return {
        id: `supercup_${ctry.toLowerCase()}`,
        tagline: 'Supercup Final',
        motif: 'cup_heritage',
        accentHex: countryPal.accent,
        accentLightHex: '#FDE047',
        accentDarkHex: countryPal.accentDark,
        shellBgHex: countryPal.shellBg,
        topBarBgHex: countryPal.topBarBg,
        scoreboardBgHex: countryPal.scoreboardBg,
        footerBgHex: countryPal.footerBg,
        borderHex: 'rgba(250, 204, 21, 0.42)',
        topStripeGradient: `linear-gradient(90deg, ${countryPal.accentDark} 0%, ${countryPal.accent} 50%, #FACC15 100%)`,
        scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-amber-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: countryPal.badgeBg,
        highlightMinuteClass: countryPal.minuteClass,
        ledBoardBg: countryPal.topBarBg,
        ledBoardSecondaryBg: countryPal.ledSecondary,
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'SUPERCUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: countryPal.supercupSubtitle || 'SUPERCUP FINAL',
      };
    }

    // Sovereign Championship Indigo & Gold Supercup Default
    return {
      id: `supercup_${ctry.toLowerCase()}`,
      tagline: 'Supercup Final',
      motif: 'cup_heritage',
      accentHex: '#8B5CF6',
      accentLightHex: '#FDE047',
      accentDarkHex: '#4C1D95',
      shellBgHex: '#0E0A1F',
      topBarBgHex: '#171033',
      scoreboardBgHex: '#090614',
      footerBgHex: '#130D2B',
      borderHex: 'rgba(250, 204, 21, 0.42)',
      topStripeGradient: 'linear-gradient(90deg, #4C1D95 0%, #8B5CF6 50%, #FACC15 100%)',
      scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
      activeSpeedClass: 'bg-amber-400 text-slate-950',
      statusAccentClass: 'text-amber-300',
      badgeTextClass: 'text-amber-200',
      badgeBgClass: 'bg-violet-950/85 border-amber-400/45',
      highlightMinuteClass: 'text-violet-700',
      ledBoardBg: '#120C29',
      ledBoardSecondaryBg: '#6D28D9',
      ledBoardAccent: '#FACC15',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'SUPERCUP').toUpperCase().slice(0, 18),
      ledBoardSubtitle: 'CURTAIN RAISER',
    };
  }

  // =========================================================================
  // 1. CONTINENTAL FLAGSHIP — CL / LIBERTADORES / CONCACAF / AFC ELITE
  // =========================================================================
  if (comp === 'cl') {
    if (region === 'CONMEBOL') {
      return {
        id: 'cl_conmebol',
        tagline: isFinal ? 'Copa Final' : 'Copa Night',
        motif: 'cup_heritage',
        accentHex: '#F59E0B',
        accentLightHex: '#FDE68A',
        accentDarkHex: '#78350F',
        shellBgHex: '#120E06',
        topBarBgHex: '#1A1308',
        scoreboardBgHex: '#0E0A04',
        footerBgHex: '#181107',
        borderHex: 'rgba(245, 158, 11, 0.34)',
        topStripeGradient: 'linear-gradient(90deg, #92400E 0%, #F59E0B 48%, #FDE68A 100%)',
        scorebugBorderHex: 'rgba(251, 191, 36, 0.5)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-amber-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: 'bg-amber-950/80 border-amber-400/40',
        highlightMinuteClass: 'text-amber-700',
        ledBoardBg: '#1C1406',
        ledBoardSecondaryBg: '#92400E',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FEF3C7',
        ledBoardTitle: (competitionName || 'COPA LIBERTADORES').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'FINAL ETERNA' : 'GLORIA ETERNA',
      };
    }

    if (region === 'CONCACAF') {
      return {
        id: 'cl_concacaf',
        tagline: isFinal ? 'Champions Final' : 'Champions Cup',
        motif: 'starball',
        accentHex: '#0EA5E9',
        accentLightHex: '#7DD3FC',
        accentDarkHex: '#0C4A6E',
        shellBgHex: '#051226',
        topBarBgHex: '#081B36',
        scoreboardBgHex: '#040D1E',
        footerBgHex: '#071830',
        borderHex: 'rgba(56, 189, 248, 0.34)',
        topStripeGradient: 'linear-gradient(90deg, #0369A1 0%, #0EA5E9 52%, #BAE6FD 100%)',
        scorebugBorderHex: 'rgba(56, 189, 248, 0.52)',
        activeSpeedClass: 'bg-sky-400 text-slate-950',
        statusAccentClass: 'text-sky-300',
        badgeTextClass: 'text-sky-200',
        badgeBgClass: 'bg-sky-950/80 border-sky-400/40',
        highlightMinuteClass: 'text-sky-700',
        ledBoardBg: '#061A3A',
        ledBoardSecondaryBg: '#0369A1',
        ledBoardAccent: '#7DD3FC',
        ledBoardText: '#F0F9FF',
        ledBoardTitle: (competitionName || 'CHAMPIONS CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'CHAMPIONS FINAL' : 'CONCACAF NIGHT',
      };
    }

    if (region === 'AFC') {
      return {
        id: 'cl_afc',
        tagline: isFinal ? 'Asian Final' : 'Asian Elite',
        motif: 'starball',
        accentHex: '#14B8A6',
        accentLightHex: '#99F6E4',
        accentDarkHex: '#115E59',
        shellBgHex: '#06161B',
        topBarBgHex: '#0A222A',
        scoreboardBgHex: '#040E12',
        footerBgHex: '#081C23',
        borderHex: 'rgba(45, 212, 191, 0.36)',
        topStripeGradient: 'linear-gradient(90deg, #0F766E 0%, #14B8A6 52%, #FDE047 100%)',
        scorebugBorderHex: 'rgba(45, 212, 191, 0.54)',
        activeSpeedClass: 'bg-teal-400 text-slate-950',
        statusAccentClass: 'text-teal-300',
        badgeTextClass: 'text-teal-200',
        badgeBgClass: 'bg-teal-950/85 border-teal-400/40',
        highlightMinuteClass: 'text-teal-700',
        ledBoardBg: '#061C22',
        ledBoardSecondaryBg: '#0F766E',
        ledBoardAccent: '#FDE047',
        ledBoardText: '#F0FDFA',
        ledBoardTitle: (competitionName || 'ASIAN CHAMPIONS').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'ASIAN FINAL' : 'ASIAN CHAMPIONS',
      };
    }

    // Iconic UEFA Champions League Starball Midnight Navy & Electric Royal Indigo
    return {
      id: 'cl_uefa',
      tagline: isFinal ? 'European Final' : 'Champions Night',
      motif: 'starball',
      accentHex: '#3B82F6',
      accentLightHex: '#93C5FD',
      accentDarkHex: '#1E3A8A',
      shellBgHex: '#040B26',
      topBarBgHex: '#07123B',
      scoreboardBgHex: '#030820',
      footerBgHex: '#061033',
      borderHex: 'rgba(96, 165, 250, 0.36)',
      topStripeGradient: 'linear-gradient(90deg, #1D4ED8 0%, #3B82F6 45%, #E0F2FE 75%, #60A5FA 100%)',
      scorebugBorderHex: 'rgba(147, 197, 253, 0.55)',
      activeSpeedClass: 'bg-sky-300 text-[#040B26]',
      statusAccentClass: 'text-sky-300',
      badgeTextClass: 'text-blue-100',
      badgeBgClass: 'bg-blue-950/85 border-blue-400/45',
      highlightMinuteClass: 'text-blue-700',
      ledBoardBg: '#050F38',
      ledBoardSecondaryBg: '#1D4ED8',
      ledBoardAccent: '#E0F2FE',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'CHAMPIONS LEAGUE').toUpperCase().slice(0, 18),
      ledBoardSubtitle: isFinal ? 'ROAD TO GLORY' : 'CHAMPIONS NIGHT',
    };
  }

  // =========================================================================
  // 2. SECONDARY CONTINENTAL — EUROPA / SUDAMERICANA / LEAGUES CUP / AFC CUP
  // =========================================================================
  if (comp === 'el') {
    if (region === 'CONMEBOL') {
      return {
        id: 'el_conmebol',
        tagline: isFinal ? 'Sudamericana Final' : 'Sudamericana',
        motif: 'europa_waves',
        accentHex: '#3B82F6',
        accentLightHex: '#93C5FD',
        accentDarkHex: '#1E3A8A',
        shellBgHex: '#071024',
        topBarBgHex: '#0C1A38',
        scoreboardBgHex: '#040A18',
        footerBgHex: '#0A152E',
        borderHex: 'rgba(59, 130, 246, 0.38)',
        topStripeGradient: 'linear-gradient(90deg, #1D4ED8 0%, #38BDF8 55%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(96, 165, 250, 0.55)',
        activeSpeedClass: 'bg-sky-400 text-slate-950',
        statusAccentClass: 'text-sky-300',
        badgeTextClass: 'text-sky-200',
        badgeBgClass: 'bg-blue-950/85 border-sky-400/45',
        highlightMinuteClass: 'text-blue-700',
        ledBoardBg: '#081633',
        ledBoardSecondaryBg: '#1D4ED8',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'COPA SUDAMERICANA').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'GRAN FINAL' : 'SUDAMERICANA',
      };
    }

    if (region === 'CONCACAF') {
      return {
        id: 'el_concacaf',
        tagline: isFinal ? 'Leagues Final' : 'Leagues Cup',
        motif: 'europa_waves',
        accentHex: '#F97316',
        accentLightHex: '#FDBA74',
        accentDarkHex: '#075985',
        shellBgHex: '#09111F',
        topBarBgHex: '#101C32',
        scoreboardBgHex: '#060B14',
        footerBgHex: '#0D1729',
        borderHex: 'rgba(249, 115, 22, 0.38)',
        topStripeGradient: 'linear-gradient(90deg, #0284C7 0%, #F97316 60%, #FDE68A 100%)',
        scorebugBorderHex: 'rgba(251, 146, 60, 0.55)',
        activeSpeedClass: 'bg-orange-400 text-slate-950',
        statusAccentClass: 'text-orange-300',
        badgeTextClass: 'text-orange-200',
        badgeBgClass: 'bg-orange-950/80 border-orange-400/45',
        highlightMinuteClass: 'text-orange-700',
        ledBoardBg: '#0B162B',
        ledBoardSecondaryBg: '#EA580C',
        ledBoardAccent: '#7DD3FC',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'LEAGUES CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'LEAGUES FINAL' : 'LEAGUES KNOCKOUT',
      };
    }

    if (region === 'AFC') {
      return {
        id: 'el_afc',
        tagline: isFinal ? 'AFC Cup Final' : 'AFC Cup Night',
        motif: 'europa_waves',
        accentHex: '#0EA5E9',
        accentLightHex: '#7DD3FC',
        accentDarkHex: '#075985',
        shellBgHex: '#071322',
        topBarBgHex: '#0C1E36',
        scoreboardBgHex: '#050C18',
        footerBgHex: '#0A192E',
        borderHex: 'rgba(14, 165, 233, 0.38)',
        topStripeGradient: 'linear-gradient(90deg, #0369A1 0%, #0EA5E9 55%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(56, 189, 248, 0.55)',
        activeSpeedClass: 'bg-sky-400 text-slate-950',
        statusAccentClass: 'text-sky-300',
        badgeTextClass: 'text-sky-200',
        badgeBgClass: 'bg-sky-950/85 border-sky-400/45',
        highlightMinuteClass: 'text-sky-700',
        ledBoardBg: '#08182E',
        ledBoardSecondaryBg: '#0284C7',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'ASIAN CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'AFC CUP FINAL' : 'AFC KNOCKOUT',
      };
    }

    // UEFA Europa League — Obsidian Black & Vibrant Europa Tangerine
    return {
      id: 'el',
      tagline: isFinal ? 'Europa Final' : 'Europa Night',
      motif: 'europa_waves',
      accentHex: '#F97316',
      accentLightHex: '#FDBA74',
      accentDarkHex: '#9A3412',
      shellBgHex: '#0E0B09',
      topBarBgHex: '#17120E',
      scoreboardBgHex: '#090706',
      footerBgHex: '#140F0C',
      borderHex: 'rgba(249, 115, 22, 0.38)',
      topStripeGradient: 'linear-gradient(90deg, #C2410C 0%, #F97316 55%, #FDE047 100%)',
      scorebugBorderHex: 'rgba(251, 146, 60, 0.55)',
      activeSpeedClass: 'bg-orange-400 text-slate-950',
      statusAccentClass: 'text-orange-300',
      badgeTextClass: 'text-orange-200',
      badgeBgClass: 'bg-orange-950/80 border-orange-400/45',
      highlightMinuteClass: 'text-orange-700',
      ledBoardBg: '#120D0A',
      ledBoardSecondaryBg: '#EA580C',
      ledBoardAccent: '#FDBA74',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'EUROPA LEAGUE').toUpperCase().slice(0, 18),
      ledBoardSubtitle: isFinal ? 'EUROPA FINAL' : 'EUROPA KNOCKOUT',
    };
  }

  // =========================================================================
  // 3. THIRD CONTINENTAL — CONFERENCE / RECOPA / CONCACAF & AFC CHALLENGE
  // =========================================================================
  if (comp === 'ecl') {
    if (region === 'CONMEBOL') {
      return {
        id: 'ecl_conmebol',
        tagline: isFinal ? 'Recopa Final' : 'Recopa Night',
        motif: 'conference_rays',
        accentHex: '#8B5CF6',
        accentLightHex: '#DDD6FE',
        accentDarkHex: '#4C1D95',
        shellBgHex: '#0E091E',
        topBarBgHex: '#170F30',
        scoreboardBgHex: '#090614',
        footerBgHex: '#130C28',
        borderHex: 'rgba(139, 92, 246, 0.38)',
        topStripeGradient: 'linear-gradient(90deg, #5B21B6 0%, #8B5CF6 55%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(167, 139, 250, 0.55)',
        activeSpeedClass: 'bg-violet-400 text-slate-950',
        statusAccentClass: 'text-violet-300',
        badgeTextClass: 'text-violet-200',
        badgeBgClass: 'bg-violet-950/85 border-violet-400/45',
        highlightMinuteClass: 'text-violet-700',
        ledBoardBg: '#120B26',
        ledBoardSecondaryBg: '#6D28D9',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'RECOPA').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'RECOPA FINAL' : 'RECOPA NIGHT',
      };
    }

    if (region === 'CONCACAF' || region === 'AFC') {
      return {
        id: region === 'CONCACAF' ? 'ecl_concacaf' : 'ecl_afc',
        tagline: isFinal ? 'Challenge Final' : 'Challenge Cup',
        motif: 'conference_rays',
        accentHex: '#10B981',
        accentLightHex: '#6EE7B7',
        accentDarkHex: '#065F46',
        shellBgHex: '#06120D',
        topBarBgHex: '#0A1C15',
        scoreboardBgHex: '#040C09',
        footerBgHex: '#081811',
        borderHex: 'rgba(16, 185, 129, 0.38)',
        topStripeGradient: 'linear-gradient(90deg, #047857 0%, #10B981 55%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(52, 211, 153, 0.55)',
        activeSpeedClass: 'bg-emerald-400 text-slate-950',
        statusAccentClass: 'text-emerald-300',
        badgeTextClass: 'text-emerald-200',
        badgeBgClass: 'bg-emerald-950/80 border-emerald-400/45',
        highlightMinuteClass: 'text-emerald-700',
        ledBoardBg: '#061710',
        ledBoardSecondaryBg: '#059669',
        ledBoardAccent: '#FDE047',
        ledBoardText: '#ECFDF5',
        ledBoardTitle: (competitionName || 'CHALLENGE CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'CHALLENGE FINAL' : 'CONTINENTAL TIE',
      };
    }

    // UEFA Conference League — Charcoal Obsidian & Vivid Conference Emerald
    return {
      id: 'ecl',
      tagline: isFinal ? 'Conference Final' : 'Conference Night',
      motif: 'conference_rays',
      accentHex: '#10B981',
      accentLightHex: '#6EE7B7',
      accentDarkHex: '#065F46',
      shellBgHex: '#06120D',
      topBarBgHex: '#0A1C15',
      scoreboardBgHex: '#040C09',
      footerBgHex: '#081811',
      borderHex: 'rgba(16, 185, 129, 0.38)',
      topStripeGradient: 'linear-gradient(90deg, #047857 0%, #10B981 55%, #A7F3D0 100%)',
      scorebugBorderHex: 'rgba(52, 211, 153, 0.55)',
      activeSpeedClass: 'bg-emerald-400 text-slate-950',
      statusAccentClass: 'text-emerald-300',
      badgeTextClass: 'text-emerald-200',
      badgeBgClass: 'bg-emerald-950/80 border-emerald-400/45',
      highlightMinuteClass: 'text-emerald-700',
      ledBoardBg: '#061710',
      ledBoardSecondaryBg: '#059669',
      ledBoardAccent: '#6EE7B7',
      ledBoardText: '#ECFDF5',
      ledBoardTitle: (competitionName || 'CONFERENCE CUP').toUpperCase().slice(0, 18),
      ledBoardSubtitle: isFinal ? 'EUROPEAN FINAL' : 'CONTINENTAL TIE',
    };
  }

  // =========================================================================
  // 4. GLOBAL CLUB CUP / CLUB WORLD CUP — Imperial Navy & Championship Gold
  // =========================================================================
  if (comp === 'cwc') {
    return {
      id: 'cwc',
      tagline: 'World Club Cup',
      motif: 'global_meridian',
      accentHex: '#EAB308',
      accentLightHex: '#FEF08A',
      accentDarkHex: '#854D0E',
      shellBgHex: '#0A1021',
      topBarBgHex: '#111A33',
      scoreboardBgHex: '#070C1A',
      footerBgHex: '#0F172E',
      borderHex: 'rgba(234, 179, 8, 0.42)',
      topStripeGradient: 'linear-gradient(90deg, #A16207 0%, #EAB308 50%, #FEF08A 100%)',
      scorebugBorderHex: 'rgba(250, 204, 21, 0.58)',
      activeSpeedClass: 'bg-amber-400 text-slate-950',
      statusAccentClass: 'text-amber-300',
      badgeTextClass: 'text-amber-200',
      badgeBgClass: 'bg-amber-950/80 border-amber-400/45',
      highlightMinuteClass: 'text-amber-700',
      ledBoardBg: '#0B132B',
      ledBoardSecondaryBg: '#B45309',
      ledBoardAccent: '#FACC15',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'CLUB WORLD CUP').toUpperCase().slice(0, 18),
      ledBoardSubtitle: 'WORLD CHAMPIONS',
    };
  }

  // =========================================================================
  // 5. DOMESTIC NATIONAL, LEAGUE & REGIONAL CUPS (All 34 Countries & All Tiers)
  // =========================================================================
  if (
    competitionKind === 'cup' ||
    comp === 'dfb' ||
    comp === 'cup' ||
    comp === 'efl' ||
    comp === 'reg' ||
    comp === 'lower'
  ) {
    if (comp === 'reg' || comp === 'lower' || (tier >= 4 && comp !== 'dfb' && comp !== 'cup' && comp !== 'efl')) {
      return {
        id: 'regional_cup',
        tagline: isFinal ? 'Regional Final' : 'Regional Cup',
        motif: 'cup_heritage',
        accentHex: '#22C55E',
        accentLightHex: '#86EFAC',
        accentDarkHex: '#166534',
        shellBgHex: '#0A1510',
        topBarBgHex: '#102119',
        scoreboardBgHex: '#07100C',
        footerBgHex: '#0E1C16',
        borderHex: 'rgba(34, 197, 94, 0.34)',
        topStripeGradient: 'linear-gradient(90deg, #15803D 0%, #22C55E 60%, #BBF7D0 100%)',
        scorebugBorderHex: 'rgba(74, 222, 128, 0.48)',
        activeSpeedClass: 'bg-emerald-400 text-slate-950',
        statusAccentClass: 'text-emerald-300',
        badgeTextClass: 'text-emerald-200',
        badgeBgClass: 'bg-emerald-950/80 border-emerald-400/40',
        highlightMinuteClass: 'text-emerald-700',
        ledBoardBg: '#0D1E16',
        ledBoardSecondaryBg: '#166534',
        ledBoardAccent: '#86EFAC',
        ledBoardText: '#F0FDF4',
        ledBoardTitle: (competitionName || 'REGIONAL CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'CUP FINAL' : 'KNOCKOUT TIE',
      };
    }

    // Germany DFB-Pokal — Signature Deep Forest Emerald & Pokal Gold
    if (ctry === 'GER') {
      return {
        id: 'cup_ger',
        tagline: isFinal ? 'Berlin Final' : 'Cup Knockout',
        motif: 'cup_heritage',
        accentHex: '#10B981',
        accentLightHex: '#FDE047',
        accentDarkHex: '#064E3B',
        shellBgHex: '#07140F',
        topBarBgHex: '#0B2018',
        scoreboardBgHex: '#050E0B',
        footerBgHex: '#091A13',
        borderHex: 'rgba(250, 204, 21, 0.34)',
        topStripeGradient: 'linear-gradient(90deg, #065F46 0%, #10B981 55%, #FACC15 100%)',
        scorebugBorderHex: 'rgba(250, 204, 21, 0.5)',
        activeSpeedClass: 'bg-amber-400 text-slate-950',
        statusAccentClass: 'text-emerald-300',
        badgeTextClass: 'text-amber-200',
        badgeBgClass: 'bg-emerald-950/85 border-amber-400/40',
        highlightMinuteClass: 'text-emerald-700',
        ledBoardBg: '#061D14',
        ledBoardSecondaryBg: '#047857',
        ledBoardAccent: '#FACC15',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'GERMAN CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'BERLIN FINALE' : 'ROAD TO BERLIN',
      };
    }

    // England FA Cup / EFL Cup — Heritage Crimson & Silver or League Cup Sky
    if (ctry === 'ENG') {
      const isLeagueCup = comp === 'efl';
      return {
        id: isLeagueCup ? 'cup_eng_efl' : 'cup_eng_fa',
        tagline: isFinal ? 'Wembley Final' : isLeagueCup ? 'League Cup' : 'Cup Knockout',
        motif: 'cup_heritage',
        accentHex: isLeagueCup ? '#0EA5E9' : '#E11D48',
        accentLightHex: isLeagueCup ? '#BAE6FD' : '#FDA4AF',
        accentDarkHex: isLeagueCup ? '#075985' : '#881337',
        shellBgHex: isLeagueCup ? '#071321' : '#18080E',
        topBarBgHex: isLeagueCup ? '#0C1E33' : '#240C15',
        scoreboardBgHex: isLeagueCup ? '#050D18' : '#12050A',
        footerBgHex: isLeagueCup ? '#0A1A2D' : '#1E0A12',
        borderHex: isLeagueCup ? 'rgba(56, 189, 248, 0.38)' : 'rgba(244, 63, 94, 0.38)',
        topStripeGradient: isLeagueCup
          ? 'linear-gradient(90deg, #0369A1 0%, #38BDF8 55%, #E0F2FE 100%)'
          : 'linear-gradient(90deg, #9F1239 0%, #E11D48 55%, #F8FAFC 100%)',
        scorebugBorderHex: isLeagueCup ? 'rgba(56, 189, 248, 0.55)' : 'rgba(251, 113, 133, 0.55)',
        activeSpeedClass: isLeagueCup ? 'bg-sky-400 text-slate-950' : 'bg-rose-400 text-slate-950',
        statusAccentClass: isLeagueCup ? 'text-sky-300' : 'text-rose-300',
        badgeTextClass: isLeagueCup ? 'text-sky-200' : 'text-rose-200',
        badgeBgClass: isLeagueCup
          ? 'bg-sky-950/80 border-sky-400/40'
          : 'bg-rose-950/80 border-rose-400/40',
        highlightMinuteClass: isLeagueCup ? 'text-sky-700' : 'text-rose-700',
        ledBoardBg: isLeagueCup ? '#081C30' : '#1E0810',
        ledBoardSecondaryBg: isLeagueCup ? '#0284C7' : '#BE123C',
        ledBoardAccent: '#F8FAFC',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'NATIONAL CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? 'WEMBLEY FINAL' : 'ROAD TO WEMBLEY',
      };
    }

    // Spain / Italy / France Dedicated National Cup Identities
    if (ctry === 'ESP' || ctry === 'ITA' || ctry === 'FRA') {
      const isEsp = ctry === 'ESP';
      const isIta = ctry === 'ITA';
      return {
        id: `cup_${ctry.toLowerCase()}`,
        tagline: isFinal ? 'Cup Final' : 'Cup Knockout',
        motif: 'cup_heritage',
        accentHex: isEsp ? '#EF4444' : isIta ? '#38BDF8' : '#3B82F6',
        accentLightHex: isEsp ? '#FDE047' : '#E0F2FE',
        accentDarkHex: isEsp ? '#991B1B' : isIta ? '#075985' : '#1E3A8A',
        shellBgHex: isEsp ? '#16080A' : isIta ? '#061326' : '#070F24',
        topBarBgHex: isEsp ? '#220C10' : isIta ? '#0B1F3D' : '#0C1A3B',
        scoreboardBgHex: isEsp ? '#0E0507' : isIta ? '#040C1A' : '#050A18',
        footerBgHex: isEsp ? '#1B0A0D' : isIta ? '#091A33' : '#0A1530',
        borderHex: isEsp ? 'rgba(248, 113, 113, 0.38)' : 'rgba(96, 165, 250, 0.38)',
        topStripeGradient: isEsp
          ? 'linear-gradient(90deg, #991B1B 0%, #EF4444 55%, #FACC15 100%)'
          : isIta
          ? 'linear-gradient(90deg, #0284C7 0%, #38BDF8 55%, #22C55E 100%)'
          : 'linear-gradient(90deg, #1D4ED8 0%, #3B82F6 55%, #EF4444 100%)',
        scorebugBorderHex: isEsp ? 'rgba(250, 204, 21, 0.52)' : 'rgba(147, 197, 253, 0.52)',
        activeSpeedClass: isEsp ? 'bg-amber-400 text-slate-950' : 'bg-sky-300 text-slate-950',
        statusAccentClass: isEsp ? 'text-amber-300' : 'text-sky-300',
        badgeTextClass: isEsp ? 'text-amber-200' : 'text-sky-200',
        badgeBgClass: isEsp
          ? 'bg-red-950/85 border-amber-400/40'
          : 'bg-blue-950/85 border-sky-400/40',
        highlightMinuteClass: isEsp ? 'text-red-700' : 'text-blue-700',
        ledBoardBg: isEsp ? '#1B090C' : isIta ? '#071B36' : '#081533',
        ledBoardSecondaryBg: isEsp ? '#DC2626' : isIta ? '#0284C7' : '#1D4ED8',
        ledBoardAccent: isEsp ? '#FACC15' : '#FFFFFF',
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'NATIONAL CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal
          ? isEsp
            ? 'COPA FINAL'
            : isIta
            ? 'COPPA FINALE'
            : 'COUPE FINALE'
          : 'KNOCKOUT NIGHT',
      };
    }

    // All Remaining 29+ Countries — National-Color-Authentic Domestic Cup
    if (countryPal) {
      return {
        id: `cup_${ctry.toLowerCase()}`,
        tagline: isFinal ? 'Cup Final' : 'Cup Knockout',
        motif: 'cup_heritage',
        accentHex: countryPal.accent,
        accentLightHex: countryPal.accentLight,
        accentDarkHex: countryPal.accentDark,
        shellBgHex: countryPal.shellBg,
        topBarBgHex: countryPal.topBarBg,
        scoreboardBgHex: countryPal.scoreboardBg,
        footerBgHex: countryPal.footerBg,
        borderHex: `${countryPal.accent}60`,
        topStripeGradient: `linear-gradient(90deg, ${countryPal.accentDark} 0%, ${countryPal.accent} 55%, ${countryPal.stripeEnd} 100%)`,
        scorebugBorderHex: `${countryPal.accentLight}88`,
        activeSpeedClass: countryPal.activeSpeed,
        statusAccentClass: countryPal.statusAccent,
        badgeTextClass: countryPal.badgeText,
        badgeBgClass: countryPal.badgeBg,
        highlightMinuteClass: countryPal.minuteClass,
        ledBoardBg: countryPal.topBarBg,
        ledBoardSecondaryBg: countryPal.ledSecondary,
        ledBoardAccent: countryPal.ledAccent,
        ledBoardText: '#FFFFFF',
        ledBoardTitle: (competitionName || 'NATIONAL CUP').toUpperCase().slice(0, 18),
        ledBoardSubtitle: isFinal ? countryPal.cupSubtitle || 'CUP FINAL' : 'KNOCKOUT NIGHT',
      };
    }

    // Default Domestic National Cup — Prestige Crimson & Gold
    return {
      id: 'cup_national',
      tagline: isFinal ? 'Cup Final' : 'Cup Knockout',
      motif: 'cup_heritage',
      accentHex: '#F59E0B',
      accentLightHex: '#FDE68A',
      accentDarkHex: '#92400E',
      shellBgHex: '#150B10',
      topBarBgHex: '#201018',
      scoreboardBgHex: '#0F070B',
      footerBgHex: '#1B0D14',
      borderHex: 'rgba(245, 158, 11, 0.36)',
      topStripeGradient: 'linear-gradient(90deg, #9F1239 0%, #D97706 55%, #FDE047 100%)',
      scorebugBorderHex: 'rgba(251, 191, 36, 0.5)',
      activeSpeedClass: 'bg-amber-400 text-slate-950',
      statusAccentClass: 'text-amber-300',
      badgeTextClass: 'text-amber-200',
      badgeBgClass: 'bg-amber-950/80 border-amber-400/40',
      highlightMinuteClass: 'text-amber-700',
      ledBoardBg: '#1B0B12',
      ledBoardSecondaryBg: '#B45309',
      ledBoardAccent: '#FDE047',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'NATIONAL CUP').toUpperCase().slice(0, 18),
      ledBoardSubtitle: isFinal ? 'CUP FINAL' : 'KNOCKOUT NIGHT',
    };
  }

  // =========================================================================
  // 6. DECISION DAY — PLAYOFFS, LOWER TIERS (2–7), & ALL 34 TIER 1 LEAGUES
  // =========================================================================
  if (ddType === 'promotion_playoff') {
    return {
      id: 'dd_promotion_playoff',
      tagline: 'Promotion Playoff',
      motif: 'league_lines',
      accentHex: '#10B981',
      accentLightHex: '#6EE7B7',
      accentDarkHex: '#065F46',
      shellBgHex: '#061510',
      topBarBgHex: '#0A2018',
      scoreboardBgHex: '#040E0B',
      footerBgHex: '#081B14',
      borderHex: 'rgba(16, 185, 129, 0.42)',
      topStripeGradient: 'linear-gradient(90deg, #059669 0%, #10B981 52%, #FACC15 100%)',
      scorebugBorderHex: 'rgba(52, 211, 153, 0.55)',
      activeSpeedClass: 'bg-emerald-400 text-slate-950',
      statusAccentClass: 'text-emerald-300',
      badgeTextClass: 'text-emerald-200',
      badgeBgClass: 'bg-emerald-950/85 border-emerald-400/45',
      highlightMinuteClass: 'text-emerald-700',
      ledBoardBg: '#061D15',
      ledBoardSecondaryBg: '#047857',
      ledBoardAccent: '#FACC15',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'PROMOTION PLAYOFF').toUpperCase().slice(0, 18),
      ledBoardSubtitle: 'PROMOTION DECIDER',
    };
  }

  if (ddType === 'relegation' && isCrossTierPlayoff) {
    return {
      id: 'dd_relegation_playoff',
      tagline: 'Survival Playoff',
      motif: 'league_lines',
      accentHex: '#F43F5E',
      accentLightHex: '#FDA4AF',
      accentDarkHex: '#881337',
      shellBgHex: '#18080C',
      topBarBgHex: '#240C12',
      scoreboardBgHex: '#110508',
      footerBgHex: '#1D0A0F',
      borderHex: 'rgba(244, 63, 94, 0.42)',
      topStripeGradient: 'linear-gradient(90deg, #9F1239 0%, #F43F5E 55%, #F59E0B 100%)',
      scorebugBorderHex: 'rgba(251, 113, 133, 0.55)',
      activeSpeedClass: 'bg-rose-400 text-slate-950',
      statusAccentClass: 'text-rose-300',
      badgeTextClass: 'text-rose-200',
      badgeBgClass: 'bg-rose-950/85 border-rose-400/45',
      highlightMinuteClass: 'text-rose-700',
      ledBoardBg: '#1F080E',
      ledBoardSecondaryBg: '#BE123C',
      ledBoardAccent: '#FBBF24',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'SURVIVAL PLAYOFF').toUpperCase().slice(0, 18),
      ledBoardSubtitle: 'STAY UP OR DROP',
    };
  }

  // Tier-Authentic Lower-League Broadcast Themes (Tiers 2–7 never inherit Tier 1 top-flight chrome!)
  if (tier >= 4) {
    const isRel = ddType === 'relegation';
    return {
      id: `league_${ctry.toLowerCase()}_t${tier}`,
      tagline: isRel ? 'Pyramid Survival' : 'Regional Finale',
      motif: 'league_lines',
      accentHex: isRel ? '#F43F5E' : '#22C55E',
      accentLightHex: isRel ? '#FDA4AF' : '#86EFAC',
      accentDarkHex: isRel ? '#881337' : '#166534',
      shellBgHex: isRel ? '#16090C' : '#09140E',
      topBarBgHex: isRel ? '#210E13' : '#0F2118',
      scoreboardBgHex: isRel ? '#0F0608' : '#060E0A',
      footerBgHex: isRel ? '#1B0B0F' : '#0C1B13',
      borderHex: isRel ? 'rgba(244, 63, 94, 0.38)' : 'rgba(34, 197, 94, 0.36)',
      topStripeGradient: isRel
        ? 'linear-gradient(90deg, #9F1239 0%, #F43F5E 60%, #F59E0B 100%)'
        : 'linear-gradient(90deg, #166534 0%, #22C55E 55%, #FACC15 100%)',
      scorebugBorderHex: isRel ? 'rgba(251, 113, 133, 0.5)' : 'rgba(74, 222, 128, 0.5)',
      activeSpeedClass: isRel ? 'bg-rose-400 text-slate-950' : 'bg-emerald-400 text-slate-950',
      statusAccentClass: isRel ? 'text-rose-300' : 'text-emerald-300',
      badgeTextClass: isRel ? 'text-rose-200' : 'text-emerald-200',
      badgeBgClass: isRel
        ? 'bg-rose-950/85 border-rose-400/40'
        : 'bg-emerald-950/85 border-emerald-400/40',
      highlightMinuteClass: isRel ? 'text-rose-700' : 'text-emerald-700',
      ledBoardBg: isRel ? '#1D090E' : '#0B1D14',
      ledBoardSecondaryBg: isRel ? '#BE123C' : '#15803D',
      ledBoardAccent: '#FACC15',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || `TIER ${tier} FINALE`).toUpperCase().slice(0, 18),
      ledBoardSubtitle: isRel ? 'SURVIVAL FINALE' : 'REGIONAL DECIDER',
    };
  }

  if (tier === 2 || tier === 3) {
    const isRel = ddType === 'relegation';
    const isT2 = tier === 2;
    return {
      id: `league_${ctry.toLowerCase()}_t${tier}`,
      tagline: isRel ? `Tier ${tier} Survival` : isT2 ? 'Division 2 Finale' : 'Division 3 Finale',
      motif: 'league_lines',
      accentHex: isRel ? '#F43F5E' : isT2 ? '#38BDF8' : '#F59E0B',
      accentLightHex: isRel ? '#FDA4AF' : isT2 ? '#BAE6FD' : '#FDE68A',
      accentDarkHex: isRel ? '#881337' : isT2 ? '#075985' : '#78350F',
      shellBgHex: isRel ? '#16080C' : '#0A1220',
      topBarBgHex: isRel ? '#210D13' : '#101D33',
      scoreboardBgHex: isRel ? '#0F0508' : '#070D18',
      footerBgHex: isRel ? '#1B0A0F' : '#0D182B',
      borderHex: isRel
        ? 'rgba(244, 63, 94, 0.38)'
        : isT2
        ? 'rgba(56, 189, 248, 0.38)'
        : 'rgba(245, 158, 11, 0.36)',
      topStripeGradient: isRel
        ? 'linear-gradient(90deg, #9F1239 0%, #F43F5E 60%, #F59E0B 100%)'
        : isT2
        ? 'linear-gradient(90deg, #0369A1 0%, #38BDF8 55%, #FACC15 100%)'
        : 'linear-gradient(90deg, #1E3A8A 0%, #F59E0B 55%, #FEF08A 100%)',
      scorebugBorderHex: isRel
        ? 'rgba(251, 113, 133, 0.5)'
        : isT2
        ? 'rgba(56, 189, 248, 0.5)'
        : 'rgba(251, 191, 36, 0.5)',
      activeSpeedClass: isRel
        ? 'bg-rose-400 text-slate-950'
        : isT2
        ? 'bg-sky-400 text-slate-950'
        : 'bg-amber-400 text-slate-950',
      statusAccentClass: isRel ? 'text-rose-300' : isT2 ? 'text-sky-300' : 'text-amber-300',
      badgeTextClass: isRel ? 'text-rose-200' : isT2 ? 'text-sky-200' : 'text-amber-200',
      badgeBgClass: isRel
        ? 'bg-rose-950/85 border-rose-400/40'
        : isT2
        ? 'bg-sky-950/85 border-sky-400/40'
        : 'bg-amber-950/85 border-amber-400/40',
      highlightMinuteClass: isRel ? 'text-rose-700' : isT2 ? 'text-sky-700' : 'text-amber-700',
      ledBoardBg: isRel ? '#1D080E' : '#0B1629',
      ledBoardSecondaryBg: isRel ? '#BE123C' : isT2 ? '#0284C7' : '#B45309',
      ledBoardAccent: '#FACC15',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || `TIER ${tier} LIVE`).toUpperCase().slice(0, 18),
      ledBoardSubtitle: isRel ? 'SURVIVAL BATTLE' : 'TITLE & PROMOTION',
    };
  }

  // === TIER 1 TOP-FLIGHT BROADCAST IDENTITIES (Big 5 + All 29 Other Countries) ===
  if (ctry === 'ENG') {
    // Premier League Imperial Purple & Electric Magenta / Mint
    return {
      id: `league_eng_t${tier}`,
      tagline: ddType === 'relegation' ? 'Survival Sunday' : 'Final Day Live',
      motif: 'league_lines',
      accentHex: '#D946EF',
      accentLightHex: '#F0ABFC',
      accentDarkHex: '#581C87',
      shellBgHex: '#190624',
      topBarBgHex: '#250936',
      scoreboardBgHex: '#12041B',
      footerBgHex: '#1F072E',
      borderHex: 'rgba(217, 70, 239, 0.4)',
      topStripeGradient: 'linear-gradient(90deg, #581C87 0%, #D946EF 50%, #34D399 100%)',
      scorebugBorderHex: 'rgba(232, 121, 249, 0.55)',
      activeSpeedClass: 'bg-fuchsia-400 text-slate-950',
      statusAccentClass: 'text-fuchsia-300',
      badgeTextClass: 'text-fuchsia-200',
      badgeBgClass: 'bg-fuchsia-950/85 border-fuchsia-400/45',
      highlightMinuteClass: 'text-fuchsia-700',
      ledBoardBg: '#220733',
      ledBoardSecondaryBg: '#86198F',
      ledBoardAccent: '#34D399',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'PREMIER DECIDER').toUpperCase().slice(0, 18),
      ledBoardSubtitle: ddType === 'relegation' ? 'SURVIVAL SUNDAY' : 'DECISION DAY LIVE',
    };
  }

  if (ctry === 'GER') {
    // Bundesliga Carbon & Crimson Red
    return {
      id: `league_ger_t${tier}`,
      tagline: ddType === 'relegation' ? 'Matchday 34 Survival' : 'Matchday 34 Finale',
      motif: 'league_lines',
      accentHex: '#EF4444',
      accentLightHex: '#FCA5A5',
      accentDarkHex: '#991B1B',
      shellBgHex: '#14080A',
      topBarBgHex: '#1F0D10',
      scoreboardBgHex: '#0D0506',
      footerBgHex: '#190A0D',
      borderHex: 'rgba(239, 68, 68, 0.4)',
      topStripeGradient: 'linear-gradient(90deg, #991B1B 0%, #EF4444 55%, #FFFFFF 100%)',
      scorebugBorderHex: 'rgba(248, 113, 113, 0.55)',
      activeSpeedClass: 'bg-red-500 text-white',
      statusAccentClass: 'text-red-300',
      badgeTextClass: 'text-red-200',
      badgeBgClass: 'bg-red-950/85 border-red-400/45',
      highlightMinuteClass: 'text-red-700',
      ledBoardBg: '#19080B',
      ledBoardSecondaryBg: '#DC2626',
      ledBoardAccent: '#FFFFFF',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'BUNDESLIGA LIVE').toUpperCase().slice(0, 18),
      ledBoardSubtitle: ddType === 'relegation' ? 'SURVIVAL DECIDER' : 'MATCHDAY 34 FINALE',
    };
  }

  if (ctry === 'ESP') {
    // La Liga Deep Navy & Vibrant Coral Red
    return {
      id: `league_esp_t${tier}`,
      tagline: ddType === 'relegation' ? 'Final Jornada' : 'Jornada Decisiva',
      motif: 'league_lines',
      accentHex: '#FF4B44',
      accentLightHex: '#FDA4AF',
      accentDarkHex: '#9F1239',
      shellBgHex: '#130A0F',
      topBarBgHex: '#1E1017',
      scoreboardBgHex: '#0D070A',
      footerBgHex: '#180D13',
      borderHex: 'rgba(255, 75, 68, 0.4)',
      topStripeGradient: 'linear-gradient(90deg, #BE123C 0%, #FF4B44 55%, #FDE047 100%)',
      scorebugBorderHex: 'rgba(251, 113, 133, 0.55)',
      activeSpeedClass: 'bg-rose-400 text-slate-950',
      statusAccentClass: 'text-rose-300',
      badgeTextClass: 'text-rose-200',
      badgeBgClass: 'bg-rose-950/85 border-rose-400/45',
      highlightMinuteClass: 'text-rose-700',
      ledBoardBg: '#1B0C13',
      ledBoardSecondaryBg: '#E11D48',
      ledBoardAccent: '#FDE047',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'LIGA FINALE').toUpperCase().slice(0, 18),
      ledBoardSubtitle: 'JORNADA DECISIVA',
    };
  }

  if (ctry === 'ITA' || ctry === 'FRA') {
    // Serie A Azzurro / Ligue 1 Electric Cobalt
    const isItaly = ctry === 'ITA';
    return {
      id: `league_${ctry.toLowerCase()}_t${tier}`,
      tagline: isItaly ? 'Final Giornata' : 'Final Journée',
      motif: 'league_lines',
      accentHex: isItaly ? '#38BDF8' : '#6366F1',
      accentLightHex: isItaly ? '#BAE6FD' : '#A5B4FC',
      accentDarkHex: isItaly ? '#075985' : '#312E81',
      shellBgHex: isItaly ? '#061326' : '#080D24',
      topBarBgHex: isItaly ? '#0B1F3D' : '#0F173B',
      scoreboardBgHex: isItaly ? '#040C1A' : '#060A1C',
      footerBgHex: isItaly ? '#091A33' : '#0C1330',
      borderHex: isItaly ? 'rgba(56, 189, 248, 0.4)' : 'rgba(99, 102, 241, 0.4)',
      topStripeGradient: isItaly
        ? 'linear-gradient(90deg, #0284C7 0%, #38BDF8 55%, #FFFFFF 100%)'
        : 'linear-gradient(90deg, #3730A3 0%, #6366F1 55%, #38BDF8 100%)',
      scorebugBorderHex: isItaly ? 'rgba(56, 189, 248, 0.55)' : 'rgba(129, 140, 248, 0.55)',
      activeSpeedClass: isItaly ? 'bg-sky-400 text-slate-950' : 'bg-indigo-400 text-slate-950',
      statusAccentClass: isItaly ? 'text-sky-300' : 'text-indigo-300',
      badgeTextClass: isItaly ? 'text-sky-200' : 'text-indigo-200',
      badgeBgClass: isItaly
        ? 'bg-sky-950/85 border-sky-400/45'
        : 'bg-indigo-950/85 border-indigo-400/45',
      highlightMinuteClass: isItaly ? 'text-sky-700' : 'text-indigo-700',
      ledBoardBg: isItaly ? '#071B36' : '#0A1130',
      ledBoardSecondaryBg: isItaly ? '#0284C7' : '#4338CA',
      ledBoardAccent: '#E0F2FE',
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || (isItaly ? 'SERIE A LIVE' : 'LIGUE 1 LIVE')).toUpperCase().slice(0, 18),
      ledBoardSubtitle: ddType === 'relegation' ? 'SURVIVAL DECIDER' : 'DECISION DAY',
    };
  }

  // All Other 29+ Countries — Authentic National Tier 1 Broadcast Theme
  if (countryPal) {
    return {
      id: `league_${ctry.toLowerCase()}_t${tier}`,
      tagline: ddType === 'relegation' ? 'Survival Finale' : countryPal.leagueTagline || 'Final Day Live',
      motif: 'league_lines',
      accentHex: countryPal.accent,
      accentLightHex: countryPal.accentLight,
      accentDarkHex: countryPal.accentDark,
      shellBgHex: countryPal.shellBg,
      topBarBgHex: countryPal.topBarBg,
      scoreboardBgHex: countryPal.scoreboardBg,
      footerBgHex: countryPal.footerBg,
      borderHex: `${countryPal.accent}60`,
      topStripeGradient: `linear-gradient(90deg, ${countryPal.accentDark} 0%, ${countryPal.accent} 55%, ${countryPal.stripeEnd} 100%)`,
      scorebugBorderHex: `${countryPal.accentLight}88`,
      activeSpeedClass: countryPal.activeSpeed,
      statusAccentClass: countryPal.statusAccent,
      badgeTextClass: countryPal.badgeText,
      badgeBgClass: countryPal.badgeBg,
      highlightMinuteClass: countryPal.minuteClass,
      ledBoardBg: countryPal.topBarBg,
      ledBoardSecondaryBg: countryPal.ledSecondary,
      ledBoardAccent: countryPal.ledAccent,
      ledBoardText: '#FFFFFF',
      ledBoardTitle: (competitionName || 'DECISION DAY').toUpperCase().slice(0, 18),
      ledBoardSubtitle: ddType === 'relegation' ? 'SURVIVAL DECIDER' : 'TITLE DECIDER',
    };
  }

  // Default League Decision Day (Gold-accented Championship Broadcast)
  return {
    id: `league_${ctry.toLowerCase()}_t${tier}`,
    tagline: ddType === 'relegation' ? 'Survival Finale' : 'Decision Day',
    motif: 'league_lines',
    accentHex: ddType === 'relegation' ? '#F43F5E' : '#F59E0B',
    accentLightHex: ddType === 'relegation' ? '#FDA4AF' : '#FDE68A',
    accentDarkHex: ddType === 'relegation' ? '#9F1239' : '#92400E',
    shellBgHex: '#0F172A',
    topBarBgHex: '#111827',
    scoreboardBgHex: '#0B1120',
    footerBgHex: '#111827',
    borderHex: ddType === 'relegation' ? 'rgba(244, 63, 94, 0.38)' : 'rgba(245, 158, 11, 0.36)',
    topStripeGradient:
      ddType === 'relegation'
        ? 'linear-gradient(90deg, #9F1239 0%, #F43F5E 60%, #F59E0B 100%)'
        : 'linear-gradient(90deg, #1E3A8A 0%, #F59E0B 55%, #FEF08A 100%)',
    scorebugBorderHex: ddType === 'relegation' ? 'rgba(251, 113, 133, 0.5)' : 'rgba(251, 191, 36, 0.5)',
    activeSpeedClass: ddType === 'relegation' ? 'bg-rose-400 text-slate-950' : 'bg-amber-400 text-slate-950',
    statusAccentClass: ddType === 'relegation' ? 'text-rose-300' : 'text-amber-300',
    badgeTextClass: ddType === 'relegation' ? 'text-rose-200' : 'text-amber-200',
    badgeBgClass:
      ddType === 'relegation'
        ? 'bg-rose-950/80 border-rose-400/40'
        : 'bg-amber-950/80 border-amber-400/40',
    highlightMinuteClass: ddType === 'relegation' ? 'text-rose-700' : 'text-amber-700',
    ledBoardBg: '#0F172A',
    ledBoardSecondaryBg: ddType === 'relegation' ? '#BE123C' : '#B45309',
    ledBoardAccent: ddType === 'relegation' ? '#FDA4AF' : '#FACC15',
    ledBoardText: '#FFFFFF',
    ledBoardTitle: (competitionName || 'DECISION DAY').toUpperCase().slice(0, 18),
    ledBoardSubtitle: ddType === 'relegation' ? 'SURVIVAL FINALE' : 'TITLE DECIDER',
  };
}
