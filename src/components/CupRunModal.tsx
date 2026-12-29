import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { Club, GameState } from '../types';
import { ALL_CLUBS as CLUBS } from '../data/clubsData';
import { TEAMS } from '../mod-data/teams';
import { getRegion, UEFA_COUNTRIES, CONMEBOL_COUNTRIES, CONCACAF_COUNTRIES, AFC_COUNTRIES } from '../utils/regionHelpers';
import { ClubLogo } from './ClubLogo';
import { getBaseModClubs, simplifyClubName } from '../engine/moddingEngine';
import { PrestigeTrophy } from './PrestigeTrophy';
import { getCompetitionTheme } from '../utils/prestigeTheme';
import { BroadcastBadge } from './BroadcastBadge';
import { isCanadianMLSClub, isReserveClub, rand } from '../data/gameConstants';
import { getCompetitionLogo } from '../utils/competitionLogos';
import { CompetitionLogo } from './CompetitionLogo';
import { safeVibrate } from '../utils/haptics';
import {
  normalizeTacticKey,
  getTacticalAdvantage,
  getTacticalStyleOffset,
  computeCupTieOdds,
  computeSetPieceCupProb,
  computeMatchdayReadinessModifier,
  generateRealisticMatchScoreline,
} from '../engine/matchOddsEngine';
import {
  HalftimeTacticId,
  resolveSecondHalfAfterHalftimeCall,
  shouldPauseForHalftimeCall,
  simulateFirstHalf,
} from '../engine/halftimeTacticsEngine';
import { HalftimeTacticalBar } from './HalftimeTacticalBar';
import { ClubLiveMatchArena } from './ClubLiveMatchArena';
import { ClubLiveEvent, buildClubShootoutSequence } from '../engine/clubLiveArenaHelpers';
import { resolveCompetitionBroadcastBrand } from '../engine/competitionBroadcastBrand';
import { getEffectiveStadiumName } from '../engine/liveSimVisualEngine';
import { getCupOpponentOvrCeiling } from '../engine/globalLeaguePower';
import { WorldCupShootoutKick } from '../types';

interface CupRunModalProps {
  clubsDb?: Club[];
  isModActive?: boolean;
  cupRun: { id: string; nameEn: string; nameDe: string; startRound?: 'quarter' | 'semi' | 'final'; endRound?: 'quarter' | 'semi' | 'final'; initialPlayedOpponents?: string[] };
  gameState: GameState;
  isDe: boolean;
  onComplete: (result: {won: boolean, exitRound: string, choice?: string, rivalStats?: {w:number, l:number, d:number}, playedOpponents?: string[], winnerId?: number, winnerName?: string, mpSpent?: number}) => void;
  archRivalName?: string;
  recentSponsorName?: string;
}

type Round = 'quarter' | 'semi' | 'final';
type Stage = 'tactics' | 'match' | 'result' | 'celebration' | 'eliminated';

const FAMOUS_STADIUMS: Record<string, {name: string, capacity: number}> = {
  'Madrid Blancos': { name: 'Santiago Bernabéu', capacity: 83186 },
  'Catalunya FC': { name: 'Camp Nou', capacity: 99354 },
  'Manchester Blue': { name: 'Etihad Stadium', capacity: 53400 },
  'Munich Red': { name: 'Allianz Arena', capacity: 75024 },
  'Paris Blue': { name: 'Parc des Princes', capacity: 47929 },
  'Merseyside Red': { name: 'Anfield', capacity: 61276 },
  'North London Red': { name: 'Emirates Stadium', capacity: 60704 },
  'Lombardia Blue-Black': { name: 'San Siro', capacity: 75923 },
  'Piemonte Black-White': { name: 'Allianz Stadium', capacity: 41507 },
  'Rhine Red-Black': { name: 'BayArena', capacity: 30210 },
  'Madrid Rojiblanco': { name: 'Cívitas Metropolitano', capacity: 70460 },
  'Westphalia Yellow': { name: 'Signal Iduna Park', capacity: 81365 },
  'Campania Blue': { name: 'Stadio Diego Armando Maradona', capacity: 54726 },
  'West London Blue': { name: 'Stamford Bridge', capacity: 40341 },
  'Lisbon Red': { name: 'Estádio da Luz', capacity: 64642 },
  'Douro Blue': { name: 'Estádio do Dragão', capacity: 50033 },
  'Manchester Red': { name: 'Old Trafford', capacity: 74310 },
  'Capitale Red-Yellow': { name: 'Stadio Olimpico', capacity: 70634 },
  'Lombardia Red-Black': { name: 'San Siro', capacity: 75923 },
  'Sevilla Rojiblanco': { name: 'Ramón Sánchez-Pizjuán', capacity: 43883 },
  'North East London': { name: 'Tottenham Hotspur Stadium', capacity: 62850 },
  'Ajax': { name: 'Johan Cruyff Arena', capacity: 55600 },
  'Lisbon Green': { name: 'Estádio José Alvalade', capacity: 50095 },
  'Marseille Sky-Blue': { name: 'Stade Vélodrome', capacity: 67394 },
  'Club América': { name: 'Estadio Azteca', capacity: 87523 },
  'Buenos Aires Red-White': { name: 'Estadio Monumental', capacity: 84567 },
  'Buenos Aires Blue-Gold': { name: 'La Bombonera', capacity: 54000 },
  'Rio Red-Black': { name: 'Maracanã', capacity: 78838 },
  'SoCal Black-Gold': { name: 'BMO Stadium', capacity: 22000 },
  // Ecuador
  'Barcelona SC': { name: 'Estadio Monumental Banco Pichincha', capacity: 59283 },
  'Guayaquil Amarilla': { name: 'Estadio Monumental Banco Pichincha', capacity: 59283 },
  'LDU Quito': { name: 'Estadio Rodrigo Paz Delgado', capacity: 41575 },
  'Quito Blanca': { name: 'Estadio Rodrigo Paz Delgado', capacity: 41575 },
  'CS Emelec': { name: 'Estadio George Capwell', capacity: 40020 },
  'Guayaquil Azul': { name: 'Estadio George Capwell', capacity: 40020 },
  'Independiente del Valle': { name: 'Estadio Banco Guayaquil', capacity: 12000 },
  'Valle Negra': { name: 'Estadio Banco Guayaquil', capacity: 12000 },
  'CD El Nacional': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Quito Roja': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'CD Universidad Católica': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Quito Celeste': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'SD Aucas': { name: 'Estadio Gonzalo Pozo Ripalda', capacity: 18799 },
  'Quito Oro': { name: 'Estadio Gonzalo Pozo Ripalda', capacity: 18799 },
  'Deportivo Cuenca': { name: 'Estadio Alejandro Serrano Aguilar', capacity: 16500 },
  'Cuenca Roja': { name: 'Estadio Alejandro Serrano Aguilar', capacity: 16500 },
  'Orense SC': { name: 'Estadio 9 de Mayo', capacity: 16500 },
  'Machala Verde': { name: 'Estadio 9 de Mayo', capacity: 16500 },
  'CSD Macará': { name: 'Estadio Bellavista', capacity: 16467 },
  'Ambato Celeste': { name: 'Estadio Bellavista', capacity: 16467 },
  'CD Técnico Universitario': { name: 'Estadio Bellavista', capacity: 16467 },
  'Ambato Roja': { name: 'Estadio Bellavista', capacity: 16467 },
  'Delfín SC': { name: 'Estadio Jocay', capacity: 14000 },
  'Manta Amarilla': { name: 'Estadio Jocay', capacity: 14000 },
  'Manta FC': { name: 'Estadio Jocay', capacity: 14000 },
  'Manta Celeste': { name: 'Estadio Jocay', capacity: 14000 },
  'SD Quito': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Quito Chulla': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Libertad FC': { name: 'Estadio Reina del Cisne', capacity: 10000 },
  'Loja Blanca': { name: 'Estadio Reina del Cisne', capacity: 10000 },
  'Mushuc Runa SC': { name: 'Estadio Mushuc Runa COAC', capacity: 8200 },
  'Echaleche Verde': { name: 'Estadio Mushuc Runa COAC', capacity: 8200 },
  'Guayaquil City FC': { name: 'Estadio Christian Benítez', capacity: 10152 },
  'Guayaquil Celeste': { name: 'Estadio Christian Benítez', capacity: 10152 },
  'Gualaceo SC': { name: 'Estadio Gerardo León Pozo', capacity: 2791 },
  'Gualaceo Amarilla': { name: 'Estadio Gerardo León Pozo', capacity: 2791 },
  'Cumbayá': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Cumbayá FC': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Imbabura SC': { name: 'Estadio Olímpico de Ibarra', capacity: 18600 },
  'Ibarra': { name: 'Estadio Olímpico de Ibarra', capacity: 18600 },
  'Ibarra Roja': { name: 'Estadio Olímpico de Ibarra', capacity: 18600 },
  'Leones del Norte': { name: 'Estadio Olímpico de Ibarra', capacity: 18600 },
  'San Antonio FC': { name: 'Estadio Olímpico de Ibarra', capacity: 18600 },
  'Chacaritas FC': { name: 'Estadio Ciudad de Pelileo', capacity: 8000 },
  'Pelileo': { name: 'Estadio Ciudad de Pelileo', capacity: 8000 },
  '9 de Octubre FC': { name: 'Estadio Los Chirijos', capacity: 15000 },
  'Guayaquil Patria': { name: 'Estadio Los Chirijos', capacity: 15000 },
  'Vargas Torres': { name: 'Estadio Folke Anderson', capacity: 14000 },
  'Esmeraldas': { name: 'Estadio Folke Anderson', capacity: 14000 },
  'Independiente Juniors': { name: 'Estadio Banco Guayaquil', capacity: 12000 },
  'Valle Negra B': { name: 'Estadio Banco Guayaquil', capacity: 12000 },
  'Guayaquil Everest': { name: 'Estadio Christian Benítez', capacity: 10152 },
  'Atuntaqui': { name: 'Estadio Jaime Terán', capacity: 10000 },
  'Quito Policial': { name: 'Estadio Olímpico Atahualpa', capacity: 35258 },
  'Portoviejo': { name: 'Estadio Reales Tamarindos', capacity: 18000 },
  'Riobamba': { name: 'Estadio Olímpico de Riobamba', capacity: 18000 },
  'Machala Amarilla': { name: 'Estadio 9 de Mayo', capacity: 16500 },
  'Vinces': { name: 'Estadio 14 de Junio', capacity: 5000 },
  'Quevedo': { name: 'Estadio 7 de Octubre', capacity: 15000 },
  'Guayaquil Rocafuerte': { name: 'Estadio Holcim Arena', capacity: 10000 }
};

export const GLOBAL_CLUB_CUP_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'MetLife Stadium, New York / New Jersey', capacity: 82500, tenantKeywords: ['new york'] },
  { name: 'Lusail Iconic Stadium, Qatar', capacity: 88966 },
  { name: 'Maracanã, Rio de Janeiro', capacity: 78838, tenantKeywords: ['flamengo', 'fluminense', 'rio'] },
  { name: 'Santiago Bernabéu, Madrid', capacity: 83186, tenantKeywords: ['madrid', 'real madrid', 'blancos'] },
  { name: 'Wembley Stadium, London', capacity: 90000 },
  { name: 'King Fahd International Stadium, Riyadh', capacity: 68752, tenantKeywords: ['al hilal', 'al nassr', 'riyadh'] },
  { name: 'Japan National Stadium, Tokyo', capacity: 68000, tenantKeywords: ['tokyo'] }
];

export const UEFA_CL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Wembley Stadium, London', capacity: 90000 },
  { name: 'Allianz Arena, Munich', capacity: 75024, tenantKeywords: ['bayern', 'munich'] },
  { name: 'Santiago Bernabéu, Madrid', capacity: 83186, tenantKeywords: ['madrid', 'real madrid', 'blancos'] },
  { name: 'Stade de France, Saint-Denis / Paris', capacity: 81338 },
  { name: 'San Siro, Milan', capacity: 75923, tenantKeywords: ['milan', 'inter', 'lombardia'] },
  { name: 'Stadio Olimpico, Rome', capacity: 70634, tenantKeywords: ['roma', 'lazio', 'capitale'] },
  { name: 'Atatürk Olympic Stadium, Istanbul', capacity: 74753 }
];

export const CONCACAF_CL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Estadio Azteca, Mexico City', capacity: 87523, tenantKeywords: ['américa', 'america', 'cruz azul'] },
  { name: 'SoFi Stadium, Los Angeles', capacity: 70240, tenantKeywords: ['los angeles', 'lafc', 'galaxy'] },
  { name: 'MetLife Stadium, New York / New Jersey', capacity: 82500, tenantKeywords: ['new york'] },
  { name: 'Mercedes-Benz Stadium, Atlanta', capacity: 71000, tenantKeywords: ['atlanta'] },
  { name: 'Estadio BBVA, Monterrey', capacity: 53500, tenantKeywords: ['monterrey', 'rayados'] },
  { name: 'BC Place, Vancouver', capacity: 54500, tenantKeywords: ['vancouver', 'whitecaps'] },
  { name: 'Hard Rock Stadium, Miami', capacity: 65326, tenantKeywords: ['miami'] }
];

export const CONMEBOL_CL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Maracanã, Rio de Janeiro', capacity: 78838, tenantKeywords: ['flamengo', 'fluminense', 'rio'] },
  { name: 'Estadio Monumental, Buenos Aires', capacity: 84567, tenantKeywords: ['river', 'river plate', 'buenos aires'] },
  { name: 'Estadio Centenario, Montevideo', capacity: 60235, tenantKeywords: ['montevideo', 'nacional', 'peñarol'] },
  { name: 'Estadio Nacional, Santiago', capacity: 48665, tenantKeywords: ['santiago', 'chile'] },
  { name: 'Estadio Monumental Banco Pichincha, Guayaquil', capacity: 59283, tenantKeywords: ['barcelona', 'guayaquil'] },
  { name: 'Estadio Metropolitano Roberto Meléndez, Barranquilla', capacity: 46692, tenantKeywords: ['junior', 'barranquilla'] },
  { name: 'Estadio Monumental "U", Lima', capacity: 80093, tenantKeywords: ['universitario', 'lima'] }
];

export const AFC_CL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'King Fahd International Stadium, Riyadh', capacity: 68752, tenantKeywords: ['al hilal', 'al nassr', 'riyadh'] },
  { name: 'Saitama Stadium 2002, Saitama / Tokyo', capacity: 63700, tenantKeywords: ['urawa', 'saitama'] },
  { name: 'Azadi Stadium, Tehran', capacity: 78116, tenantKeywords: ['persepolis', 'esteghlal', 'tehran'] },
  { name: 'Seoul World Cup Stadium, Seoul', capacity: 66704, tenantKeywords: ['fc seoul', 'seoul'] },
  { name: 'Khalifa International Stadium, Doha', capacity: 45857, tenantKeywords: ['doha', 'qatar'] },
  { name: 'Tianhe Stadium, Guangzhou', capacity: 54856, tenantKeywords: ['guangzhou'] },
  { name: 'Hazza bin Zayed Stadium, Al Ain', capacity: 25053, tenantKeywords: ['al ain'] }
];

export const EUROPA_LEAGUE_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'San Mamés, Bilbao', capacity: 53289, tenantKeywords: ['athletic', 'bilbao'] },
  { name: 'Ramón Sánchez-Pizjuán, Seville', capacity: 43883, tenantKeywords: ['sevilla'] },
  { name: 'Johan Cruyff Arena, Amsterdam', capacity: 55600, tenantKeywords: ['ajax', 'amsterdam'] },
  { name: 'Aviva Stadium, Dublin', capacity: 51700 },
  { name: 'Puskás Aréna, Budapest', capacity: 67215 },
  { name: 'Deutsche Bank Park, Frankfurt', capacity: 58000, tenantKeywords: ['frankfurt', 'eintracht'] },
  { name: 'Stadio Diego Armando Maradona, Naples', capacity: 54726, tenantKeywords: ['napoli', 'naples', 'campania'] }
];

export const CONFERENCE_LEAGUE_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Stamford Bridge, London', capacity: 40341, tenantKeywords: ['chelsea', 'west london blue'] },
  { name: 'OPAP Arena, Athens', capacity: 32500, tenantKeywords: ['aek', 'athens'] },
  { name: 'Fortuna Arena, Prague', capacity: 19370, tenantKeywords: ['slavia', 'prague'] },
  { name: 'Wrocław Stadium, Wrocław', capacity: 45105, tenantKeywords: ['wrocław', 'slask'] },
  { name: 'Red Bull Arena, Leipzig', capacity: 47069, tenantKeywords: ['leipzig', 'rasen'] },
  { name: 'Stade Pierre-Mauroy, Lille', capacity: 50186, tenantKeywords: ['lille'] },
  { name: 'Estadio Benito Villamarín, Seville', capacity: 60721, tenantKeywords: ['betis', 'seville'] }
];

export const CONCACAF_EL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'GEODIS Park, Nashville', capacity: 30000, tenantKeywords: ['nashville'] },
  { name: 'Q2 Stadium, Austin', capacity: 20738, tenantKeywords: ['austin'] },
  { name: 'Lower.com Field, Columbus', capacity: 20371, tenantKeywords: ['columbus', 'crew'] },
  { name: 'Lumen Field, Seattle', capacity: 68740, tenantKeywords: ['seattle', 'sounders'] },
  { name: 'Estadio Akron, Guadalajara', capacity: 49850, tenantKeywords: ['guadalajara', 'chivas'] },
  { name: 'Estadio Universitario, Monterrey', capacity: 41886, tenantKeywords: ['tigres', 'uanl', 'monterrey'] },
  { name: 'BMO Field, Toronto', capacity: 30991, tenantKeywords: ['toronto'] }
];

export const CONCACAF_ECL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Inter&Co Stadium, Orlando', capacity: 25500, tenantKeywords: ['orlando'] },
  { name: 'TQL Stadium, Cincinnati', capacity: 26000, tenantKeywords: ['cincinnati'] },
  { name: 'Red Bull Arena, Harrison', capacity: 25000, tenantKeywords: ['new york', 'red bulls'] },
  { name: 'Shell Energy Stadium, Houston', capacity: 22039, tenantKeywords: ['houston', 'dynamo'] },
  { name: 'Estadio Hidalgo, Pachuca', capacity: 30000, tenantKeywords: ['pachuca'] },
  { name: 'Estadio Nemesio Díez, Toluca', capacity: 30000, tenantKeywords: ['toluca'] },
  { name: 'Stade Saputo, Montréal', capacity: 19619, tenantKeywords: ['montreal', 'montréal'] }
];

export const CONMEBOL_EL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Estadio Mario Alberto Kempes, Córdoba', capacity: 57000, tenantKeywords: ['talleres', 'belgrano', 'córdoba', 'cordoba'] },
  { name: 'Estadio Defensores del Chaco, Asunción', capacity: 42354, tenantKeywords: ['olimpia', 'cerro', 'asunción', 'asuncion'] },
  { name: 'Estadio Centenario, Montevideo', capacity: 60235, tenantKeywords: ['montevideo', 'nacional', 'peñarol'] },
  { name: 'Estadio Mané Garrincha, Brasília', capacity: 72788, tenantKeywords: ['brasília', 'brasilia'] },
  { name: 'Estadio Rodrigo Paz Delgado, Quito', capacity: 41575, tenantKeywords: ['ldu', 'quito'] },
  { name: 'Estadio Malvinas Argentinas, Mendoza', capacity: 42500, tenantKeywords: ['godoy', 'mendoza'] },
  { name: 'Estadio Nacional, Lima', capacity: 43086, tenantKeywords: ['lima', 'alianza', 'cristal'] }
];

export const CONMEBOL_ECL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Estadio Gran Parque Central, Montevideo', capacity: 34000, tenantKeywords: ['nacional', 'montevideo'] },
  { name: 'Estadio El Campín, Bogotá', capacity: 36343, tenantKeywords: ['millonarios', 'santa fe', 'bogotá', 'bogota'] },
  { name: 'Estadio Nacional, Santiago', capacity: 48665, tenantKeywords: ['universidad de chile', 'colo', 'santiago'] },
  { name: 'Estadio Olímpico Atahualpa, Quito', capacity: 35258, tenantKeywords: ['quito', 'el nacional'] },
  { name: 'Estadio Beira-Rio, Porto Alegre', capacity: 50842, tenantKeywords: ['internacional', 'porto alegre'] },
  { name: 'Estadio Presidente Perón, Avellaneda', capacity: 51389, tenantKeywords: ['racing', 'avellaneda'] },
  { name: 'Estadio General Pablo Rojas, Asunción', capacity: 45000, tenantKeywords: ['cerro porteño', 'asunción', 'asuncion'] }
];

export const AFC_EL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'National Stadium, Singapore', capacity: 55000, tenantKeywords: ['singapore'] },
  { name: 'Bukit Jalil National Stadium, Kuala Lumpur', capacity: 87411, tenantKeywords: ['kuala lumpur', 'selangor'] },
  { name: 'Gelora Bung Karno Stadium, Jakarta', capacity: 77193, tenantKeywords: ['persija', 'jakarta'] },
  { name: 'Rajamangala Stadium, Bangkok', capacity: 51552, tenantKeywords: ['bangkok'] },
  { name: 'AAMI Park, Melbourne', capacity: 30050, tenantKeywords: ['melbourne'] },
  { name: 'Panasonic Stadium Suita, Osaka', capacity: 39694, tenantKeywords: ['gamba', 'osaka'] },
  { name: 'Jassim bin Hamad Stadium, Doha', capacity: 15000, tenantKeywords: ['al sadd', 'doha'] }
];

export const AFC_ECL_STADIUMS: { name: string; capacity: number; tenantKeywords?: string[] }[] = [
  { name: 'Salt Lake Stadium, Kolkata', capacity: 85000, tenantKeywords: ['mohun bagan', 'east bengal', 'kolkata'] },
  { name: 'Suncorp Stadium, Brisbane', capacity: 52500, tenantKeywords: ['brisbane', 'roar'] },
  { name: 'Busan Asiad Main Stadium, Busan', capacity: 53769, tenantKeywords: ['busan'] },
  { name: 'Ajinomoto Stadium, Tokyo', capacity: 49970, tenantKeywords: ['fc tokyo', 'verdy', 'tokyo'] },
  { name: 'Al-Maktoum Stadium, Dubai', capacity: 15058, tenantKeywords: ['al nasr', 'dubai'] },
  { name: 'Mỹ Đình National Stadium, Hanoi', capacity: 40192, tenantKeywords: ['hanoi'] },
  { name: 'Shah Alam / Sultan Ibrahim Stadium, Johor', capacity: 40000, tenantKeywords: ['johor'] }
];

export const DOMESTIC_CUP_FINAL_STADIUMS: Record<string, { name: string; capacity: number }> = {
  GER: { name: 'Olympiastadion Berlin', capacity: 74475 },
  ENG: { name: 'Wembley Stadium', capacity: 90000 },
  FRA: { name: 'Stade de France', capacity: 81338 },
  ITA: { name: 'Stadio Olimpico', capacity: 70634 },
  ESP: { name: 'Estadio de La Cartuja', capacity: 57619 },
  POR: { name: 'Estádio Nacional do Jamor, Oeiras', capacity: 37593 },
  NED: { name: 'De Kuip, Rotterdam', capacity: 51117 },
  BEL: { name: 'King Baudouin Stadium, Brussels', capacity: 50093 },
  SCO: { name: 'Hampden Park, Glasgow', capacity: 51866 },
  WAL: { name: 'Principality Stadium, Cardiff', capacity: 73931 },
  TUR: { name: 'Atatürk Olympic Stadium, Istanbul', capacity: 74753 },
  POL: { name: 'PGE Narodowy, Warsaw', capacity: 58580 },
  AUT: { name: 'Wörthersee Stadion, Klagenfurt', capacity: 30000 },
  SUI: { name: 'Stadion Wankdorf, Bern', capacity: 31500 },
  DEN: { name: 'Parken Stadium, Copenhagen', capacity: 38065 },
  NOR: { name: 'Ullevaal Stadion, Oslo', capacity: 27200 },
  SWE: { name: 'Strawberry Arena, Stockholm', capacity: 50653 },
  SVK: { name: 'Tehelné pole, Bratislava', capacity: 22500 },
  CRO: { name: 'Stadion Maksimir, Zagreb', capacity: 35123 },
  GRE: { name: 'Olympic Stadium, Athens', capacity: 69618 },
  USA: { name: 'Rose Bowl', capacity: 92542 },
  MEX: { name: 'Estadio Azteca, Mexico City', capacity: 87523 },
  BRA: { name: 'Maracanã', capacity: 78838 },
  ARG: { name: 'Estadio Monumental', capacity: 84567 },
  ECU: { name: 'Estadio Olímpico Atahualpa, Quito', capacity: 35258 },
  COL: { name: 'Estadio Nemesio Camacho El Campín, Bogotá', capacity: 36343 },
  PER: { name: 'Estadio Nacional, Lima', capacity: 43086 },
  BOL: { name: 'Estadio Hernando Siles, La Paz', capacity: 41143 },
  PAR: { name: 'Estadio Defensores del Chaco, Asunción', capacity: 42354 },
  CHI: { name: 'Estadio Nacional, Santiago', capacity: 48665 },
  URU: { name: 'Estadio Centenario, Montevideo', capacity: 60235 },
  JPN: { name: 'Japan National Stadium, Tokyo', capacity: 68000 },
  KOR: { name: 'Seoul World Cup Stadium, Seoul', capacity: 66704 },
  AUS: { name: 'AAMI Park, Melbourne', capacity: 30050 },
  IND: { name: 'Salt Lake Stadium, Kolkata', capacity: 85000 },
  IDN: { name: 'Gelora Bung Karno Stadium, Jakarta', capacity: 77193 },
  KSA: { name: 'King Fahd Sports City, Riyadh', capacity: 68752 },
};

export const pickNeutralStadium = (
  pool: { name: string; capacity: number; tenantKeywords?: string[] }[],
  opponentName?: string,
  userClubName?: string,
  overrideModActive?: boolean
): { name: string; capacity: number } => {
  const oppLower = (opponentName || '').toLowerCase();
  const userLower = (userClubName || '').toLowerCase();
  const neutrals = pool.filter(s => {
    if (!s.tenantKeywords || s.tenantKeywords.length === 0) return true;
    return !s.tenantKeywords.some(kw => oppLower.includes(kw) || (userLower.length > 0 && userLower.includes(kw)));
  });
  const candidates = neutrals.length > 0 ? neutrals : pool;
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const modActive =
    overrideModActive !== undefined
      ? overrideModActive
      : typeof window === 'undefined'
        ? true
        : window.localStorage?.getItem('fms_real_mod_active') === 'true';
  if (!modActive) {
    const parts = picked.name.split(',');
    const city = parts.length > 1 ? parts[parts.length - 1].trim().split('/')[0].trim() : '';
    return { name: city ? `${city} National Arena` : 'Continental Final Arena', capacity: picked.capacity };
  }
  return { name: picked.name, capacity: picked.capacity };
};

export const getStadiumInfo = (
  opponentName: string,
  round: string,
  isDe: boolean,
  cupId: string,
  country: string,
  dbSource: Club[] = [],
  userClubName?: string
) => {
  const normCountry = (country || 'GER').toUpperCase();
  if (round === 'final') {
    if (cupId === 'cwc') {
      return pickNeutralStadium(GLOBAL_CLUB_CUP_STADIUMS, opponentName, userClubName);
    }
    if (cupId === 'cl') {
      if (CONCACAF_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONCACAF_CL_STADIUMS, opponentName, userClubName);
      if (CONMEBOL_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONMEBOL_CL_STADIUMS, opponentName, userClubName);
      if (AFC_COUNTRIES.includes(normCountry)) return pickNeutralStadium(AFC_CL_STADIUMS, opponentName, userClubName);
      return pickNeutralStadium(UEFA_CL_STADIUMS, opponentName, userClubName);
    }
    if (cupId === 'el') {
      if (CONCACAF_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONCACAF_EL_STADIUMS, opponentName, userClubName);
      if (CONMEBOL_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONMEBOL_EL_STADIUMS, opponentName, userClubName);
      if (AFC_COUNTRIES.includes(normCountry)) return pickNeutralStadium(AFC_EL_STADIUMS, opponentName, userClubName);
      return pickNeutralStadium(EUROPA_LEAGUE_STADIUMS, opponentName, userClubName);
    }
    if (cupId === 'ecl') {
      if (CONCACAF_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONCACAF_ECL_STADIUMS, opponentName, userClubName);
      if (CONMEBOL_COUNTRIES.includes(normCountry)) return pickNeutralStadium(CONMEBOL_ECL_STADIUMS, opponentName, userClubName);
      if (AFC_COUNTRIES.includes(normCountry)) return pickNeutralStadium(AFC_ECL_STADIUMS, opponentName, userClubName);
      return pickNeutralStadium(CONFERENCE_LEAGUE_STADIUMS, opponentName, userClubName);
    }
    if (cupId === 'dfb' || cupId === 'efl') {
      if (normCountry === 'CAN') {
        const lowOpp = (opponentName || '').toLowerCase();
        if (lowOpp.includes('vancouver') || lowOpp.includes('whitecaps')) return { name: 'BC Place, Vancouver', capacity: 54500 };
        if (lowOpp.includes('montreal') || lowOpp.includes('montréal')) return { name: 'Stade Saputo, Montréal', capacity: 19619 };
        if (lowOpp.includes('hamilton') || lowOpp.includes('forge')) return { name: 'Tim Hortons Field, Hamilton', capacity: 23218 };
        if (lowOpp.includes('toronto')) return { name: 'BMO Field, Toronto', capacity: 30991 };
        const canadianFinalGrounds = [
          { name: 'BMO Field, Toronto', capacity: 30991 },
          { name: 'BC Place, Vancouver', capacity: 54500 },
          { name: 'Stade Saputo, Montréal', capacity: 19619 },
          { name: 'Tim Hortons Field, Hamilton', capacity: 23218 }
        ];
        return canadianFinalGrounds[Math.floor(Math.random() * canadianFinalGrounds.length)];
      }
      if (DOMESTIC_CUP_FINAL_STADIUMS[normCountry]) {
        return DOMESTIC_CUP_FINAL_STADIUMS[normCountry];
      }
      return { name: 'National Cup Stadium', capacity: 45000 };
    }
    if (cupId === 'lower') {
      if (normCountry === 'ENG') return { name: 'Wembley Stadium', capacity: 90000 };
      return { name: 'Municipal Stadium (Final)', capacity: Math.floor(Math.random() * 10000) + 15000 };
    }
    if (cupId === 'reg') {
      return { name: 'Regional Final Ground', capacity: Math.floor(Math.random() * 3000) + 5000 };
    }
    return pickNeutralStadium(GLOBAL_CLUB_CUP_STADIUMS, opponentName, userClubName);
  }

  // Check known authentic stadiums (only when Real-Name Mod is ON to avoid trademark leaks in Standard mode)
  const modActive = typeof window !== 'undefined' && window.localStorage?.getItem('fms_real_mod_active') === 'true';
  if (modActive) {
    const famous = FAMOUS_STADIUMS[opponentName] || Object.entries(FAMOUS_STADIUMS).find(([k]) => k.toLowerCase() === opponentName.toLowerCase())?.[1];
    if (famous) return famous;
  }

  const match = dbSource.find(c => c.name === opponentName || c.name.toLowerCase() === opponentName.toLowerCase()) || CLUBS.find(c => c.name === opponentName);
  if (match) {
    const cityName = opponentName.replace(/\s+(Red|Blue|Yellow|Green|White|Black|Rasen|Lok|Chemie|Eagle|Timbers|Legion|Amateur|City|United|Red-White|Red-Black|Blue-Black|White-Red|Red-Blue|B|II|2).*$/i, '').trim();
    return { name: match.stadium ? `${match.name} Stadium` : `${cityName} Stadium`, capacity: match.stadium || 40000 };
  }
  
  if (cupId === 'reg') return { name: 'Local Ground', capacity: Math.floor(Math.random() * 2000) + 1000 };
  if (cupId === 'lower') return { name: 'Away Stadium', capacity: Math.floor(Math.random() * 10000) + 5000 };
  
  return { name: 'Away Stadium', capacity: Math.floor(Math.random() * 30000) + 20000 };
};

export const CupRunModal: React.FC<CupRunModalProps> = ({ cupRun, gameState, isDe, onComplete, clubsDb = [], archRivalName, isModActive, recentSponsorName }) => {
  const isCanadian = isCanadianMLSClub(gameState.club.name, gameState.club.id, gameState.club.country);
  const isDomesticCupRun = cupRun.id === 'dfb' || cupRun.nameEn?.toLowerCase().includes('canadian') || cupRun.nameEn?.toLowerCase().includes('voyageurs') || cupRun.nameEn?.toLowerCase().includes('open cup');
  const effectiveCountry = (isCanadian && isDomesticCupRun) ? 'CAN' : (gameState.club.country || 'GER');
  const displayNameEn = (isCanadian && isDomesticCupRun) ? 'Voyageurs Cup' : cupRun.nameEn;
  const broadcastComp = (isCanadian && isDomesticCupRun) ? 'Voyageurs Cup' : `${cupRun.id} ${cupRun.nameEn || ''}`;
  const theme = useMemo(() => getCompetitionTheme(cupRun.id, effectiveCountry, displayNameEn), [cupRun.id, effectiveCountry, displayNameEn]);
  
  const [round, setRound] = useState<Round>(cupRun.startRound || 'semi');
  const [stage, setStage] = useState<Stage>('tactics');
  const [appliedDirective, setAppliedDirective] = useState<string>('');
  const [currentStadium, setCurrentStadium] = useState<{ name: string; capacity: number } | null>(null);

  // Responsive mobile detection (Pixel 10 and mobile viewports)
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 640;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const responsiveTrophyHeight = isMobile ? 64 : theme.trophyHeight;
  const responsiveCelebrationTrophyHeight = isMobile ? 96 : Math.round(theme.trophyHeight * 1.15);
  
  const intervalRef = useRef<any>(null);
  const penIntervalRef = useRef<any>(null);
  const timeoutRef = useRef<any>(null);
  const isResolvedRef = useRef(false);

  const clearAllTimers = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (penIntervalRef.current) clearInterval(penIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    intervalRef.current = null;
    penIntervalRef.current = null;
    timeoutRef.current = null;
  };
  
  const handleComplete = (result: {won: boolean, exitRound: string, choice?: string, winnerId?: number, winnerName?: string}) => {
    if (isResolvedRef.current) return;
    isResolvedRef.current = true;
    clearAllTimers();
    try { confetti.reset(); } catch { /* ignore */ }
    onComplete({ ...result, mpSpent: mpBoostCount * 5, rivalStats, playedOpponents: playedOpponentsRef.current });
    delete (window as any)._cupChoice;
  };

  useEffect(() => {
    return () => {
      clearAllTimers();
      try { confetti.reset(); } catch { /* ignore */ }
      delete (window as any)._cupChoice;
    };
  }, []);

  const [rivalStats, setRivalStats] = useState<{w:number, l:number, d:number}>({w:0, l:0, d:0});
  const [selectedCupChoice, setSelectedCupChoice] = useState<string | undefined>(undefined);
  const [mpBoostCount, setMpBoostCount] = useState<number>(0);
  const availableMp = Math.max(0, (gameState.skillPoints || 0) - mpBoostCount * 5);
  const [opponent, setOpponent] = useState<{
    id?: number;
    name: string;
    ovr: number;
    color?: string;
    logo?: string;
    fallbackLogo?: string;
    country?: string;
    tier?: number;
    stadium?: number;
    isReserve?: boolean;
    tactic: string;
    tacticDe: string;
    isDerby?: boolean;
  } | null>(null);

  const [playedOpponents, setPlayedOpponents] = useState<string[]>(cupRun.initialPlayedOpponents || []);
  const playedOpponentsRef = useRef<string[]>(cupRun.initialPlayedOpponents || []);
  const [matchResult, setMatchResult] = useState<{won: boolean, score: string, description: string} | null>(null);
  const [matchMinute, setMatchMinute] = useState(0);
  const [liveEndMinute, setLiveEndMinute] = useState(90);
  const [liveScore, setLiveScore] = useState({ me: 0, opp: 0 });
  const [isShootout, setIsShootout] = useState(false);   
  const [regularScore, setRegularScore] = useState<{ me: number; opp: number } | null>(null);
  const [recentEvent, setRecentEvent] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<ClubLiveEvent[]>([]);
  const [liveArenaPhase, setLiveArenaPhase] = useState<'match' | 'halftime' | 'extra_time_banner' | 'shootout' | 'finished'>('match');
  const [shootoutSequence, setShootoutSequence] = useState<WorldCupShootoutKick[]>([]);
  const [shootoutKickIndex, setShootoutKickIndex] = useState<number>(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 3>(1);
  const speedMultiplierRef = useRef<1 | 3>(1);
  const handleSpeedChange = (speed: 1 | 3) => {
    speedMultiplierRef.current = speed;
    setSpeedMultiplier(speed);
  };
  const pendingMatchFinishRef = useRef<(() => void) | null>(null);
  const [halftimeContext, setHalftimeContext] = useState<{
    firstHalfMe: number;
    firstHalfOpp: number;
    diff: number;
    specialDesc: string;
    magicText: string;
  } | null>(null);

  const liveClub = useMemo(() => {
    const dbClub = clubsDb?.find(c => 
      c.id === gameState.club.id || 
      String(c.id) === String(gameState.club.id) ||
      c.name.toLowerCase().trim() === gameState.club.name.toLowerCase().trim()
    );
    const modTeam = isModActive ? TEAMS.find(t => 
      t.id === gameState.club.id || 
      String(t.id) === String(gameState.club.id) || 
      t.name.toLowerCase().trim() === gameState.club.name.toLowerCase().trim()
    ) : undefined;

    return {
      ...gameState.club,
      name: (isModActive && (dbClub?.name || modTeam?.name)) || gameState.club.name,
      id: dbClub?.id ?? modTeam?.id ?? gameState.club.id,
      logo: isModActive ? (dbClub?.logo || modTeam?.logo || gameState.club.logo) : gameState.club.logo,
      fallbackLogo: isModActive ? (dbClub?.fallbackLogo || modTeam?.fallbackLogo || gameState.club.fallbackLogo) : gameState.club.fallbackLogo,
      color: dbClub?.color || modTeam?.color || gameState.club.color,
    };
  }, [clubsDb, gameState.club, isModActive]);

  const club = liveClub;
  const userHomeStadium = useMemo(
    () => ({
      name: getEffectiveStadiumName(liveClub, gameState.stadiumNamingRights),
      capacity: Math.max(100, gameState.club.stadium || liveClub.stadium || 10000),
    }),
    [liveClub, gameState.stadiumNamingRights, gameState.club.stadium]
  );
  const hasTacticalGeniusPerk = Boolean(
    gameState.managerSkills?.includes('tactical_mastermind') ||
    gameState.managerSkills?.includes('tactical_genius')
  );
  const isTacticalMasterCoach = gameState.currentCoach?.strength === 'Tactical Chessboard Maestro';
  const coachUnderstandsOpponent = useMemo(() => {
    if (!isTacticalMasterCoach || !opponent) return false;
    const key = `${opponent.name || ''}_${round}_${gameState.year || 2026}_${gameState.currentCoach?.id || gameState.currentCoach?.name || ''}`;
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
    }
    // Tactical Master coaches only fully understand and reveal odds against some opponents (~30%)
    return (Math.abs(hash) % 10) < 3;
  }, [isTacticalMasterCoach, opponent, round, gameState.year, gameState.currentCoach?.id, gameState.currentCoach?.name]);

  const canSeeOdds = hasTacticalGeniusPerk || coachUnderstandsOpponent;
  const playerOvr = Math.min(100, club.baseOvr + (hasTacticalGeniusPerk ? 2 : 0));

  const generateOpponent = (r: Round) => {
    const isReserveTeam = (name: string, cObj?: Partial<Club>) => {
      if (cObj?.isReserve) return true;
      return isReserveClub(name);
    };
    
    let selectedName = 'FC Opponent';
    let selectedOvr = 80;

    const isCanadianClub = (cName: string, cCountry?: string, cId?: number) => cCountry === 'CAN' || isCanadianMLSClub(cName, cId, cCountry);
    const baseCountry = gameState.club.country || 'GER';
    const country = isCanadian && isDomesticCupRun ? 'CAN' : baseCountry;
    
    const rawDbSource = clubsDb.length > 0 ? clubsDb : (isModActive ? getBaseModClubs() : CLUBS);
    const hasDomesticInRaw = rawDbSource.some((c) => (c.country || 'GER') === country && c.id !== gameState.club.id);
    const dbSource =
      isModActive && !hasDomesticInRaw
        ? [...rawDbSource, ...getBaseModClubs().filter((b) => (b.country || 'GER') === country)]
        : rawDbSource;

    const isCONCACAF = CONCACAF_COUNTRIES.includes(country);
    const isCONMEBOL = CONMEBOL_COUNTRIES.includes(country);
    const isAFC = AFC_COUNTRIES.includes(country);

    const isSameContinent = (cCountry: string) => {
      if (isCONCACAF) return CONCACAF_COUNTRIES.includes(cCountry);
      if (isCONMEBOL) return CONMEBOL_COUNTRIES.includes(cCountry);
      if (isAFC) return AFC_COUNTRIES.includes(cCountry);
      return UEFA_COUNTRIES.includes(cCountry) || (!CONCACAF_COUNTRIES.includes(cCountry) && !CONMEBOL_COUNTRIES.includes(cCountry) && !AFC_COUNTRIES.includes(cCountry));
    };

    let pickedClub: Club | null = null;

    const allPlayed = new Set([
      ...playedOpponentsRef.current.map(n => n.toLowerCase().trim()),
      ...playedOpponents.map(n => n.toLowerCase().trim())
    ]);

    const isCandidatePlayed = (c: Club) => {
      if (allPlayed.has(c.name.toLowerCase().trim())) return true;
      const modT = TEAMS.find(t => t.id === c.id || t.name.toLowerCase().trim() === c.name.toLowerCase().trim());
      if (modT && allPlayed.has(modT.name.toLowerCase().trim())) return true;
      return false;
    };

    const isClubEligibleForCup = (c: Club): boolean => {
      if (c.id === gameState.club.id || isReserveTeam(c.name, c)) return false;
      const cCountry = c.country || 'GER';
      if (cupRun.id === 'dfb') {
        if (country === 'CAN') {
          return cCountry === 'CAN' || isCanadianClub(c.name, cCountry, c.id);
        }
        if (country === 'USA') {
          return cCountry === 'USA' && !isCanadianClub(c.name, cCountry, c.id);
        }
        return cCountry === country;
      }
      if (cupRun.id === 'efl') {
        return cCountry === country && c.tier <= 4;
      }
      if (cupRun.id === 'reg' || cupRun.id === 'lower') {
        return cCountry === country && Number(c.tier) >= 3;
      }
      if (['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id)) {
        const isForeign = cCountry !== country;
        const sameCont = isSameContinent(cCountry);
        if (cupRun.id === 'cwc') return isForeign && c.tier === 1 && !sameCont;
        return c.tier === 1 && sameCont;
      }
      return cCountry === country;
    };

    if (cupRun.id === 'dfb' || cupRun.id === 'efl') {
      // 1. Gather all eligible clubs for this competition (correct country, not reserve, not user club)
      let eligible = dbSource.filter(c => isClubEligibleForCup(c));
      
      // 2. Sort all eligible clubs by baseOvr descending
      eligible.sort((a, b) => b.baseOvr - a.baseOvr);
      const highestOvr = eligible[0]?.baseOvr || 85;

      // 3. Separate into unplayed clubs in this tournament run vs already played
      const unplayedEligible = eligible.filter(c => !isCandidatePlayed(c));
      const usableEligible = unplayedEligible.length > 0 ? unplayedEligible : eligible;

      // 4. Check for authentic Cinderella underdog miracle
      // Under 5% in Semi-Finals, under 1% in Finals
      const isCinderellaRoll = (r === 'semi' && Math.random() < 0.04) || (r === 'final' && Math.random() < 0.006);
      const cinderellaPool = usableEligible.filter(c => c.baseOvr <= highestOvr - 8 || c.tier >= 3);

      if (isCinderellaRoll && cinderellaPool.length > 0) {
        // A miraculous underdog run!
        const underdog = cinderellaPool[Math.floor(Math.random() * cinderellaPool.length)];
        pickedClub = underdog;
        selectedName = underdog.name;
        selectedOvr = Math.min(99, Math.max(40, underdog.baseOvr + (r === 'final' ? 2 : 0)));
      } else {
        // 5. Standard Competitive Selection: OVR-WEIGHTED HIERARCHY
        // Regardless of tier, higher OVR clubs go deep.
        // Provides broad pool diversity across contenders while preserving elite caliber
        let poolSize = 16;
        if (r === 'final') {
          poolSize = Math.min(8, usableEligible.length);
        } else if (r === 'semi') {
          poolSize = Math.min(12, usableEligible.length);
        } else {
          poolSize = Math.min(16, usableEligible.length);
        }

        const topCandidates = usableEligible.slice(0, Math.max(1, poolSize));

        const fallbackOpponent: Club = dbSource.find(c => c.id !== gameState.club.id && !isReserveTeam(c.name))
          || dbSource.find(c => c.id !== gameState.club.id)
          || CLUBS.find(c => c.id !== gameState.club.id)
          || { id: 9999, name: country === 'GER' ? 'Traditionsklub FC' : 'Metropolitan FC', baseOvr: 78, color: '#3b82f6', tier: 1 };

        if (topCandidates.length === 0) {
          pickedClub = fallbackOpponent;
          selectedName = fallbackOpponent.name;
          selectedOvr = Math.min(99, Math.max(40, (fallbackOpponent.baseOvr || 75) + (r === 'final' ? 2 : (r === 'quarter' ? -2 : 0))));
        } else {
          const isRivalClub = (c: Club) => !!(
            archRivalName && (
              c.name.toLowerCase().trim() === archRivalName.toLowerCase().trim() ||
              simplifyClubName(c.name) === simplifyClubName(archRivalName)
            )
          );

          // Weight selection by OVR with rival fatigue mitigation:
          // Prevents drawing the arch-rival in almost every domestic cup campaign,
          // allowing other domestic contenders (e.g. Leverkusen, Leipzig, Frankfurt, Stuttgart, Bilbao, Chelsea)
          // to legitimately reach the later stages while keeping derbies a special, authentic occasion.
          const minOvrInPool = Math.min(...topCandidates.map(c => c.baseOvr ?? 75));
          const weights = topCandidates.map(c => {
            let baseWeight = Math.pow(Math.max(1, (c.baseOvr ?? 75) - minOvrInPool + 4), 2.2);
            if (isRivalClub(c)) {
              baseWeight *= 0.35;
            }
            return baseWeight;
          });
          const totalWeight = weights.reduce((sum, w) => sum + w, 0);

          let randomWeight = Math.random() * (totalWeight || 1);
          let chosenClub = topCandidates[0] || fallbackOpponent;
          for (let i = 0; i < topCandidates.length; i++) {
            randomWeight -= weights[i];
            if (randomWeight <= 0) {
              chosenClub = topCandidates[i];
              break;
            }
          }

          pickedClub = chosenClub;
          selectedName = chosenClub.name;
          selectedOvr = Math.min(99, Math.max(40, (chosenClub.baseOvr ?? 75) + (r === 'final' ? 2 : (r === 'quarter' ? -2 : 0))));
        }
      }
    } else if (cupRun.id === 'reg' || cupRun.id === 'lower') {
      let candidates = dbSource.filter(c => isClubEligibleForCup(c));
      candidates.sort((a, b) => b.baseOvr - a.baseOvr);
      
      const unplayed = candidates.filter(c => !isCandidatePlayed(c));
      const pool = unplayed.length > 0 ? unplayed : candidates;

      let poolSize = 16;
      if (r === 'final') {
        poolSize = Math.min(4, pool.length);
      } else if (r === 'semi') {
        poolSize = Math.min(8, pool.length);
      } else {
        poolSize = Math.min(16, pool.length);
      }

      const topRegional = pool.slice(0, Math.max(1, poolSize));
      const c = topRegional.length > 0 ? topRegional[Math.floor(Math.random() * topRegional.length)] : undefined;
      if (c) {
        pickedClub = c;
        selectedName = c.name;
        selectedOvr = Math.min(99, Math.max(40, (c.baseOvr ?? 70) + (r === 'final' ? 2 : (r === 'quarter' ? -2 : 0))));
      } else {
        const tier3FallbackSameCountry = dbSource.find(
          (cl) => cl.id !== gameState.club.id && !isReserveTeam(cl.name, cl) && (cl.country || 'GER') === country && Number(cl.tier) >= 3
        );
        const tier3FallbackAnyCountry = dbSource.find(
          (cl) => cl.id !== gameState.club.id && !isReserveTeam(cl.name, cl) && Number(cl.tier) >= 3
        );
        const fallback: Club = tier3FallbackSameCountry
          || tier3FallbackAnyCountry
          || { id: 9999, name: country === 'GER' ? 'Regional SC' : 'District FC', baseOvr: Math.max(45, Math.min(72, (gameState.club.baseOvr || 62) - 2)), color: '#3b82f6', tier: 3, country };
        pickedClub = fallback;
        selectedName = fallback.name;
        selectedOvr = Math.min(99, Math.max(40, fallback.baseOvr ?? 64));
      }
    } else if (['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id)) {
      const allPlayed = new Set([...playedOpponentsRef.current, ...playedOpponents]);
      const candidates = dbSource.filter(c => {
        if (c.id === gameState.club.id || isReserveTeam(c.name)) return false;
        const cCountry = c.country || 'GER';
        const isForeign = cCountry !== country;
        const sameCont = isSameContinent(cCountry);
        
        if (cupRun.id === 'cwc') {
          return isForeign && c.tier === 1 && !sameCont;
        } else {
          return c.tier === 1 && sameCont;
        }
      });
      
      let ovrMin = 75; let ovrMax = 99;
      if (cupRun.id === 'cl') { ovrMin = (isCONCACAF || isCONMEBOL || isAFC) ? 70 : 85; }
      else if (cupRun.id === 'el') { ovrMin = (isCONCACAF || isCONMEBOL || isAFC) ? 65 : 80; ovrMax = 89; }
      else if (cupRun.id === 'ecl') { ovrMin = (isCONCACAF || isCONMEBOL || isAFC) ? 60 : 75; ovrMax = 83; }
      else if (cupRun.id === 'cwc') { ovrMin = 85; }
      
      let validCandidates = candidates.filter(c => c.baseOvr >= ovrMin && c.baseOvr <= ovrMax);
      if (validCandidates.length === 0) validCandidates = candidates;

      const pool = validCandidates.filter(c => !isCandidatePlayed(c));
      const fallbackUnplayed = candidates.filter(c => !isCandidatePlayed(c));
      const continentUnplayed = dbSource.filter(c => {
        if (c.id === gameState.club.id || isReserveTeam(c.name)) return false;
        const cCountry = c.country || 'GER';
        return isSameContinent(cCountry) && !isCandidatePlayed(c);
      });
      const rawFinalPool = pool.length > 0 ? pool : (fallbackUnplayed.length > 0 ? fallbackUnplayed : (continentUnplayed.length > 0 ? continentUnplayed : []));
      
      if (rawFinalPool.length > 0) {
        // Sort by OVR descending so Semi-Finals and Finals draw true continental heavyweights
        const sortedPool = [...rawFinalPool].sort((a, b) => (b.baseOvr ?? 80) - (a.baseOvr ?? 80));
        const roundSliceCap = r === 'final' ? Math.min(4, sortedPool.length) : r === 'semi' ? Math.min(8, sortedPool.length) : Math.min(14, sortedPool.length);
        const seededPool = sortedPool.slice(0, Math.max(1, roundSliceCap));
        const c = seededPool[Math.floor(Math.random() * seededPool.length)];
        pickedClub = c;
        selectedName = c.name;
        const oppCeiling = getCupOpponentOvrCeiling(c.country, c.tier, r === 'final');
        let computedOppOvr = Math.min(oppCeiling, Math.max(40, (c.baseOvr ?? 80) + (r === 'final' ? 2 : (r === 'quarter' ? -2 : 0))));
        // Late-Game Heavyweight Final Parity: If the user is a 92+ OVR Dynasty in the Champions Cup or CWC Final,
        // boost opposing titans up to their league's realistic ceiling (never turning smaller/APAC clubs into 96–99 monsters).
        if ((cupRun.id === 'cl' || cupRun.id === 'cwc') && r === 'final' && playerOvr >= 92) {
          computedOppOvr = Math.max(computedOppOvr, Math.min(oppCeiling, playerOvr - rand(2, 4)));
        }
        selectedOvr = computedOppOvr;
      } else {
        const foreignCandidates = dbSource.filter(c => c.id !== gameState.club.id && !isReserveTeam(c.name) && (c.country || 'GER') !== country);
        const c = (foreignCandidates.length > 0 ? foreignCandidates : dbSource.filter(c => c.id !== gameState.club.id && !isReserveTeam(c.name)))[0];
        if (c) {
          pickedClub = c;
          selectedName = c.name;
          selectedOvr = Math.min(getCupOpponentOvrCeiling(c.country, c.tier, r === 'final'), Math.max(40, (c.baseOvr ?? 80) + (r === 'final' ? 2 : 0)));
        } else {
          const fallbackClub: Club = CLUBS.find(cl => (cl.country || 'GER') !== country) || {
            id: 9998,
            name: gameState.club.country === 'USA' ? 'Mexico Elite' : 'Continental Elite',
            baseOvr: 85,
            color: '#1e40af',
            tier: 1,
            stadium: 45000
          };
          pickedClub = fallbackClub;
          selectedName = fallbackClub.name;
          selectedOvr = fallbackClub.baseOvr;
        }
      }
    }

    if (!pickedClub) {
      pickedClub = {
        id: 9998,
        name: 'Intercontinental Champion',
        baseOvr: Math.min(getCupOpponentOvrCeiling('BRA', 1, r === 'final'), Math.max(78, playerOvr + rand(-2, 4))),
        color: '#1e40af',
        tier: 1,
        stadium: 65000,
        country: 'BRA'
      };
      selectedName = pickedClub.name;
      selectedOvr = pickedClub.baseOvr;
    }

    const tacs = [
      { id: 'Tiki-Taka', de: 'Tiki-Taka' },
      { id: 'Gegenpressing', de: 'Gegenpressing' },
      { id: 'Direct Counter', de: 'Direct Counter' },
      { id: 'Park the Bus', de: 'Catenaccio' }
    ];
    
    const selectedTac = tacs[Math.floor(Math.random() * tacs.length)];

    let modOpponent = undefined;
    if (isModActive && pickedClub) {
      modOpponent = TEAMS.find(t => t.id === pickedClub.id || String(t.id) === String(pickedClub.id));
      if (!modOpponent) modOpponent = TEAMS.find(t => t.name.toLowerCase().trim() === pickedClub.name.toLowerCase().trim());
      if (!modOpponent) modOpponent = TEAMS.find(t => t.country === pickedClub.country && simplifyClubName(t.name) === simplifyClubName(pickedClub.name));
      if (!modOpponent) modOpponent = TEAMS.find(t => simplifyClubName(t.name) === simplifyClubName(pickedClub.name) || (selectedName && simplifyClubName(t.name) === simplifyClubName(selectedName)));
    }

    const finalOpponentName = (isModActive && modOpponent?.name) || selectedName;
    const finalOpponentId = modOpponent?.id ?? pickedClub?.id;
    const finalOpponentLogo = isModActive ? (modOpponent?.logo || pickedClub?.logo) : pickedClub?.logo;
    const finalOpponentFallback = isModActive ? (modOpponent?.fallbackLogo || pickedClub?.fallbackLogo) : pickedClub?.fallbackLogo;
    const finalOpponentColor = modOpponent?.color || pickedClub?.color;

    const isDerbyMatch = !!(
      archRivalName && (
        simplifyClubName(finalOpponentName) === simplifyClubName(archRivalName) ||
        (pickedClub && simplifyClubName(pickedClub.name) === simplifyClubName(archRivalName))
      )
    );

    setOpponent({ 
      id: finalOpponentId,
      name: finalOpponentName, 
      ovr: Math.min(99, Math.max(35, selectedOvr)), 
      color: finalOpponentColor,
      logo: finalOpponentLogo,
      fallbackLogo: finalOpponentFallback,
      country: pickedClub?.country,
      tier: pickedClub?.tier,
      stadium: pickedClub?.stadium,
      isReserve: pickedClub?.isReserve,
      tactic: selectedTac.id, 
      tacticDe: selectedTac.de,
      isDerby: isDerbyMatch
    });
    const roundStadium =
      r === 'final'
        ? getStadiumInfo(finalOpponentName, r, isDe, cupRun.id, effectiveCountry, clubsDb, club.name)
        : userHomeStadium;
    setCurrentStadium(roundStadium);
    const namesToAdd = Array.from(new Set([finalOpponentName, selectedName, pickedClub?.name].filter(Boolean))) as string[];
    playedOpponentsRef.current = [...playedOpponentsRef.current, ...namesToAdd];
    setPlayedOpponents(prev => [...prev, ...namesToAdd]);
  };

  useEffect(() => {
    setRound(cupRun.startRound || 'semi');
    setStage('tactics');
    setMatchResult(null);
    setMatchMinute(0);
    setLiveEndMinute(90);
    setLiveScore({ me: 0, opp: 0 });
    setIsShootout(false);
    setRegularScore(null);
    setRecentEvent(null);
    setLiveEvents([]);
    setLiveArenaPhase('match');
    setShootoutSequence([]);
    setShootoutKickIndex(0);
    setAppliedDirective('');
    setHalftimeContext(null);
    isResolvedRef.current = false;
    generateOpponent(cupRun.startRound || 'semi');
  }, [cupRun.id, cupRun.startRound]);

  useEffect(() => {
    if (stage === 'celebration') {
      const duration = 4 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 45, spread: 360, ticks: 100, zIndex: 1000 };

      const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(intervalRef.current);
        }

        const particleCount = 70 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
      }, 250);

      return () => {
        clearInterval(intervalRef.current);
        try { confetti.reset(); } catch { /* ignore */ }
      };
    }
  }, [stage]);

  const isContinentalLegend = gameState.currentCoach?.strength === 'Continental Legend' && ['cl', 'el', 'ecl'].includes(cupRun.id);
  const isCupSpecialist = gameState.currentCoach?.strength === 'Cup Specialist' && ['dfb', 'reg'].includes(cupRun.id);
  const coachCupBonusOvr = isContinentalLegend || isCupSpecialist ? 3 : 0;

  const readiness = useMemo(
    () =>
      computeMatchdayReadinessModifier({
        morale: gameState.club.morale,
        hasCoach: Boolean(gameState.currentCoach),
        hasNewManagerBounce: Boolean(gameState.hasNewManagerBounce),
        isUnderdog: Boolean(opponent && playerOvr < opponent.ovr),
        hiddenAttributes: gameState.currentCoach?.hiddenAttributes,
      }),
    [
      gameState.club.morale,
      gameState.currentCoach,
      gameState.hasNewManagerBounce,
      opponent,
      playerOvr,
    ]
  );

  const matchdayPlayerOvr = Math.min(100, Math.max(10, playerOvr + coachCupBonusOvr + readiness.totalOvrMod));

  // --- TACTICAL DUEL & PHILOSOPHY/COACH SYNERGY LOGIC (CALIBRATED VIA matchOddsEngine) ---
  const [isTacticalDuel] = useState<boolean>(() => Math.random() > 0.5);

  const getStyleOffset = (choice: string) =>
    getTacticalStyleOffset(choice, gameState.tactic, gameState.currentCoach?.style);

  const calcCupAdvanceProb = (ovrMod: number, isParkTheBus = false) =>
    computeCupTieOdds(matchdayPlayerOvr + ovrMod - (opponent?.ovr || playerOvr), { isParkTheBus }).advancePct;

  const getDynamicMods = (pOvr: number, oOvr: number, oName: string, oppTac: string) => {
    const diff = pOvr - oOvr;
    const seed = (oName.charCodeAt(0) + pOvr) % 3;

    const strengthsFit = getStyleOffset(gameState.tactic) + getTacticalAdvantage(gameState.tactic, oppTac) * 4.5;
    const pressFit = getStyleOffset('Gegenpressing') + getTacticalAdvantage('Gegenpressing', oppTac) * 4.5;
    const attackBaseTac = normalizeTacticKey(gameState.tactic) === 'Tiki-Taka' ? 'Tiki-Taka' : 'Total Football';
    const attackFit =
      Math.max(getStyleOffset('Tiki-Taka'), getStyleOffset('Total Football')) +
      getTacticalAdvantage(attackBaseTac, oppTac) * 4.5;
    const busFit = getStyleOffset('Park the Bus') + getTacticalAdvantage('Park the Bus', oppTac) * 4.5;

    let safeGood = Number((strengthsFit + (seed === 0 ? 0.5 : 0)).toFixed(1));
    let pressGood = Number((pressFit + 4.0 + seed * 0.5).toFixed(1));
    let pressBad = Number((pressFit - 4.5 - seed * 0.5).toFixed(1));
    let attackGood = Number((attackFit + 1.0 + seed * 0.5).toFixed(1));
    let busMod = Number((busFit - 0.5).toFixed(1));

    if (diff < -4) {
      pressGood += 1.5;
      attackGood += 1.0;
    }

    return { safeGood, pressGood, pressBad, attackGood, busBad: busMod };
  };

  const mods = opponent
    ? getDynamicMods(matchdayPlayerOvr, opponent.ovr, opponent.name, opponent.tactic)
    : { safeGood: 1, pressGood: 5, pressBad: -4, attackGood: 2, busBad: -1 };

  const netSafe = calcCupAdvanceProb(mods.safeGood, false);
  const netPress = Math.round(0.55 * calcCupAdvanceProb(mods.pressGood, false) + 0.45 * calcCupAdvanceProb(mods.pressBad, false));
  const netAttack = calcCupAdvanceProb(mods.attackGood, false);
  const netBus = calcCupAdvanceProb(mods.busBad, true);
  const setPiecePct = Math.round(
    computeSetPieceCupProb(matchdayPlayerOvr - (opponent?.ovr || playerOvr)) * 100
  );

  const getRpsWinProb = (choice: string) => {
    if (!opponent) return 50;
    const adv = getTacticalAdvantage(choice, opponent.tactic);
    const effDiff = matchdayPlayerOvr + getStyleOffset(choice) + adv * 6.0 - opponent.ovr;
    return computeCupTieOdds(effDiff, { isParkTheBus: normalizeTacticKey(choice) === 'Park the Bus' }).advancePct;
  };

  const getRpsColor = (choice: string) => {
    if (!opponent || !canSeeOdds) return 'text-[#6B7280]';
    const prob = getRpsWinProb(choice);
    if (prob >= 58) return 'text-emerald-700';
    if (prob <= 42) return 'text-rose-700';
    return 'text-sky-700';
  };

  const handleTacticalDuelChoice = (choice: string, instant = false) => {
    if (!opponent) return;
    setAppliedDirective(`Directive: ${choice}`);
    const styleOffset = getStyleOffset(choice);
    const adv = getTacticalAdvantage(choice, opponent.tactic);
    const myEffectiveOvr = matchdayPlayerOvr + styleOffset + adv * 6.0;
    let specialDesc = '';

    if (adv === 1 && styleOffset >= 2) {
      specialDesc = `Tactical Masterclass! Your squad & coach executed ${choice} to perfection and dismantled their ${opponent.tactic}!`;
    } else if (adv === 1 && styleOffset <= -2) {
      specialDesc = `Bold Tactical Counter! Your ${choice} neutralized their ${opponent.tactic} despite an unfamiliar system!`;
    } else if (adv === 1) {
      specialDesc = `Tactical Masterclass! Your ${choice} completely dismantled their ${opponent.tactic}!`;
    } else if (adv === -1 && styleOffset <= -2) {
      specialDesc = `Total Tactical Collapse! Ordering ${choice} clashed with your club & coach philosophy and walked right into their ${opponent.tactic}!`;
    } else if (adv === -1) {
      specialDesc = `Tactical Disaster! Their ${opponent.tactic} countered your ${choice}!`;
    } else if (styleOffset <= -3) {
      specialDesc = `System Mismatch! Your squad & coach looked disjointed playing ${choice} against their ${opponent.tactic}.`;
    } else if (styleOffset >= 3) {
      specialDesc = `Fluid Identity! Your squad & coach were in complete harmony executing ${choice}.`;
    } else {
      specialDesc = `A gritty, evenly matched tactical battle.`;
    }

    const diff = myEffectiveOvr - opponent.ovr;
    const isBus = normalizeTacticKey(choice) === 'Park the Bus';
    executeMatch(diff, specialDesc, false, isBus, instant);
  };

  const handleTacticChoice = (choice: 'strengths' | 'bus' | 'attack' | 'high_press' | 'set_pieces' | 'mp_boost', instant = false) => {
    if (!opponent) return;
    if (choice === 'mp_boost' && availableMp < 5) return;
    if (choice === 'mp_boost') {
      setSelectedCupChoice('mp_boost');
      setMpBoostCount(prev => prev + 1);
    }

    let myEffectiveOvr = matchdayPlayerOvr;
    let specialDesc = '';

    if (choice === 'mp_boost') {
      myEffectiveOvr += 12;
      setAppliedDirective('Directive: Masterclass Plan (+12 OVR)');
      specialDesc = 'Masterclass tactic executed to perfection!';
    } else if (choice === 'strengths') {
      myEffectiveOvr += mods.safeGood;
      setAppliedDirective('Directive: Play to Strengths');
    } else if (choice === 'bus') {
      myEffectiveOvr += mods.busBad;
      setAppliedDirective('Directive: Park the Bus');
    } else if (choice === 'attack') {
      myEffectiveOvr += mods.attackGood;
      setAppliedDirective('Directive: All Out Attack');
    } else if (choice === 'high_press') {
      setAppliedDirective('Directive: Aggressive High Press');
      if (Math.random() < 0.55) {
        myEffectiveOvr += mods.pressGood;
        specialDesc = 'Opponent completely overwhelmed by intense pressing!';
      } else {
        myEffectiveOvr += mods.pressBad;
        specialDesc = 'Team gassed after relentless pressing and caught out.';
      }
    } else if (choice === 'set_pieces') {
      setAppliedDirective('Directive: Set-Piece Chaos');
    }

    const diff = myEffectiveOvr - opponent.ovr;
    executeMatch(diff, specialDesc, choice === 'set_pieces', choice === 'bus', instant);
  };

  const handleQuickSimRound = () => {
    if (!opponent || round === 'final') return;
    if (isTacticalDuel) {
      if (canSeeOdds) {
        const duelOptions = ['Gegenpressing', 'Direct Counter', 'Catenaccio', 'Tiki-Taka', 'Total Football'];
        const bestChoice = duelOptions.reduce((best, cur) =>
          getRpsWinProb(cur) > getRpsWinProb(best) ? cur : best
        , duelOptions[0]);
        handleTacticalDuelChoice(bestChoice, true);
      } else {
        const clubStyle = normalizeTacticKey(gameState.tactic);
        handleTacticalDuelChoice(clubStyle === 'Park the Bus' ? 'Catenaccio' : clubStyle, true);
      }
    } else {
      if (canSeeOdds) {
        const gameplanOptions: Array<{ key: 'strengths' | 'high_press' | 'attack' | 'bus' | 'set_pieces'; pct: number }> = [
          { key: 'strengths', pct: netSafe },
          { key: 'high_press', pct: netPress },
          { key: 'attack', pct: netAttack },
          { key: 'bus', pct: netBus },
          { key: 'set_pieces', pct: setPiecePct },
        ];
        const best = gameplanOptions.reduce((a, b) => (b.pct > a.pct ? b : a), gameplanOptions[0]);
        handleTacticChoice(best.key, true);
      } else {
        handleTacticChoice('strengths', true);
      }
    }
  };

  const handleSkipBroadcast = () => {
    const finish = pendingMatchFinishRef.current;
    if (finish) {
      pendingMatchFinishRef.current = null;
      finish();
    }
  };

  const executeMatch = (diff: number, specialDesc: string, isSetPiece: boolean, isParkTheBus: boolean = false, instant: boolean = false) => {
    if (!opponent) return;

    const tieOdds = computeCupTieOdds(diff, { isParkTheBus });
    const setPieceWinProb = computeSetPieceCupProb(diff);
    const roll = Math.random();
    let isWin = false;
    let finalScoreMe = 0;
    let finalScoreOpp = 0;
    let desc = '';
    let hasPenalties = false;
    let penScoreMe = 0;
    let penScoreOpp = 0;
    let scoreStr = '';

    const stadium =
      round === 'final'
        ? currentStadium || getStadiumInfo(opponent.name, round, isDe, cupRun.id, effectiveCountry, clubsDb, club.name)
        : userHomeStadium;
    const stadiumCapStr = (stadium?.capacity ?? 15000).toLocaleString();
    const magicText = round === 'final'
      ? `A magical cup final at ${stadium.name} in front of ${stadiumCapStr} roaring supporters!`
      : `Electric cup tie at ${stadium.name} with ${stadiumCapStr} fans in attendance.`;

    if (isSetPiece) {
      isWin = roll < setPieceWinProb;
      if (isWin) {
        finalScoreOpp = Math.random() > 0.72 ? 1 : 0;
        finalScoreMe = Math.max(finalScoreOpp + 1, Math.random() > 0.78 ? 2 : 1);
        desc = finalScoreMe > 1 ? 'Late set-piece chaos secures the glory!' : '92nd minute towering header from a corner kick!';
      } else {
        const lossLine = generateRealisticMatchScoreline('loss', diff, Math.random, gameState.tactic);
        finalScoreMe = lossLine.me;
        finalScoreOpp = lossLine.opp;
        desc = 'Set-pieces neutralized. Left exposed on the counter.';
      }
    } else if (roll < tieOdds.win90Prob) {
      isWin = true;
      const line = generateRealisticMatchScoreline('win', diff, Math.random, gameState.tactic);
      finalScoreMe = line.me;
      finalScoreOpp = line.opp;
      if (line.category === 'gritty') {
        desc = specialDesc ? `${specialDesc} Gritty defensive triumph!` : 'Masterclass in defensive discipline. Resolute low-block and a clinical finish secure the tie!';
      } else if (line.category === 'balanced') {
        desc = specialDesc ? `${specialDesc} Solid cup victory!` : 'Tactical blueprint executed with composure and clinical finishing!';
      } else if (line.category === 'high_scoring') {
        desc = specialDesc ? `${specialDesc} Electric end-to-end clash!` : 'Thrilling attacking football! Both sides trade punches before a sensational finish!';
      } else if (line.category === 'thriller') {
        desc = specialDesc ? `${specialDesc} Unbelievable goal fest!` : 'What an instant classic! An unhinged, heart-stopping cup thriller ending in joyous ecstasy!';
      } else {
        desc = specialDesc ? `${specialDesc} Total demolition!` : 'Absolute footballing masterclass! A breathtaking demolition that will live long in cup folklore!';
      }
    } else if (roll >= tieOdds.win90Prob + tieOdds.penDrawProb) {
      isWin = false;
      const line = generateRealisticMatchScoreline('loss', diff, Math.random, gameState.tactic);
      finalScoreMe = line.me;
      finalScoreOpp = line.opp;
      if (line.category === 'gritty') {
        desc = specialDesc ? `${specialDesc} Agonizing 1-goal margin.` : 'Frustration in a tight tactical chess match. A solitary defensive lapse proved fatal.';
      } else if (line.category === 'balanced') {
        desc = specialDesc ? `${specialDesc} Bitter defeat.` : `${opponent.name} found the decisive breakthrough in a well-matched contest.`;
      } else if (line.category === 'high_scoring') {
        desc = specialDesc ? `${specialDesc} Fell short in open battle.` : 'High-octane cup duel. The squad threw everything forward but were caught out in transition.';
      } else if (line.category === 'thriller') {
        desc = specialDesc ? `${specialDesc} Heartbreak in a wild shootout!` : 'Heartbreak in an all-time cup classic. Left everything on the pitch in an unbelievable slugfest.';
      } else {
        desc = specialDesc ? `${specialDesc} Heavy cup defeat.` : 'A chastening, brutal cup exit. Completely dismantled by a ruthless opponent.';
      }
    } else {
      // Draw after 120 minutes -> Penalty Shootout!
      isWin = Math.random() < tieOdds.penWinProb;
      const drawLine = generateRealisticMatchScoreline('draw', diff, Math.random, gameState.tactic);
      finalScoreMe = drawLine.me;
      finalScoreOpp = drawLine.opp;
      hasPenalties = true;

      // Realistic 14% chance for Sudden-Death Marathon Shootout (6-5 to 10-9)
      const isMarathonShootout = Math.random() < 0.14;
      if (isMarathonShootout) {
        const suddenDeathRounds = [6, 6, 7, 7, 8, 9, 10];
        const winKicks = suddenDeathRounds[Math.floor(Math.random() * suddenDeathRounds.length)];
        penScoreMe = isWin ? winKicks : winKicks - 1;
        penScoreOpp = isWin ? winKicks - 1 : winKicks;

        const marathonWinCommentary = [
          `Nerve-shredding sudden-death shootout marathon! After ${penScoreMe + penScoreOpp} penalties, your goalkeeper makes the historic match-winning save (${penScoreMe}-${penScoreOpp} on pens)!`,
          `Unbelievable drama from 12 yards! Deep into sudden death, the stadium explodes as your penalty ripples the net (${penScoreMe}-${penScoreOpp})!`,
          `Pure nerves of steel! An unforgettable ${penScoreMe + penScoreOpp}-penalty duel settled by a diving stop at full stretch (${penScoreMe}-${penScoreOpp} pens)!`
        ];
        const marathonLossCommentary = [
          `Cruel marathon sudden-death shootout exit! After ${penScoreMe + penScoreOpp} exhausting spot-kicks, the decisive kick was tipped wide (${penScoreMe}-${penScoreOpp} on penalties).`,
          `Agony in sudden death from 12 yards. After ${penScoreMe + penScoreOpp} penalties, the opponent keeper produces a fingertip miracle (${penScoreMe}-${penScoreOpp}).`,
          `Heartbreak after a legendary shootout duel! Both sides pushed deep into sudden death before the dream ended (${penScoreMe}-${penScoreOpp} on pens).`
        ];
        desc = specialDesc ? `${specialDesc}\n${isWin ? marathonWinCommentary[Math.floor(Math.random()*marathonWinCommentary.length)] : marathonLossCommentary[Math.floor(Math.random()*marathonLossCommentary.length)]}` : (isWin ? marathonWinCommentary[Math.floor(Math.random()*marathonWinCommentary.length)] : marathonLossCommentary[Math.floor(Math.random()*marathonLossCommentary.length)]);
      } else {
        // Standard 5-Round Shootout (4-2, 4-3, 5-3, 5-4, 3-2)
        const stdPairs = [[5, 4], [5, 3], [4, 3], [4, 2], [3, 2]];
        const chosenPair = stdPairs[Math.floor(Math.random() * stdPairs.length)];
        penScoreMe = isWin ? chosenPair[0] : chosenPair[1];
        penScoreOpp = isWin ? chosenPair[1] : chosenPair[0];

        const winPens = [
          `Nerve-shredding penalty shootout! Your goalkeeper produces a heroic save (${penScoreMe}-${penScoreOpp} on pens)!`,
          `Dramatic shootout triumph as the stadium erupts (${penScoreMe}-${penScoreOpp} on penalties)!`,
          `Ice in their veins! Your players execute penalties under immense pressure (${penScoreMe}-${penScoreOpp})!`
        ];
        const lossPens = [
          `Agony from 12 yards. The decisive penalty clatters the woodwork (${penScoreMe}-${penScoreOpp} on penalties).`,
          `Cruel penalty shootout exit after 120 grueling minutes (${penScoreMe}-${penScoreOpp}).`,
          `Heartbreak from the spot. The goalkeeper guessed right (${penScoreMe}-${penScoreOpp}).`
        ];
        desc = specialDesc ? `${specialDesc}\n${isWin ? winPens[Math.floor(Math.random()*winPens.length)] : lossPens[Math.floor(Math.random()*lossPens.length)]}` : (isWin ? winPens[Math.floor(Math.random()*winPens.length)] : lossPens[Math.floor(Math.random()*lossPens.length)]);
      }
    }

    if (hasPenalties) {
      scoreStr = `${finalScoreMe}-${finalScoreOpp} AET (${penScoreMe}-${penScoreOpp} pens)`;
    } else {
      scoreStr = `${finalScoreMe}-${finalScoreOpp}`;
    }

    // Timeline Generation
    const eventTimeline: { min: number, isMe: boolean, text: string }[] = [];
    const isComeback = isWin && finalScoreOpp > 0 && !hasPenalties && Math.random() > 0.5;
    const oppComeback = !isWin && finalScoreMe > 0 && !hasPenalties && Math.random() > 0.5;

    if (isComeback && finalScoreOpp >= 2) {
      desc = `Incredible comeback! Trailing ${finalScoreOpp}-0 early, the squad mounts a heroic fightback to win ${finalScoreMe}-${finalScoreOpp}!`;
    } else if (isComeback) {
      desc = `A dramatic late comeback seals the ${finalScoreMe}-${finalScoreOpp} victory!`;
    } else if (oppComeback && finalScoreMe >= 2) {
      desc = `Total collapse! The team squanders a ${finalScoreMe}-0 lead and bows out ${finalScoreMe}-${finalScoreOpp}.`;
    }

    const usedMins = new Set<number>();
    const getUniqueMin = (start: number, end: number) => {
      let m = Math.floor(Math.random() * (end - start + 1)) + start;
      let tries = 0;
      while (usedMins.has(m) && tries < 30) {
        m = Math.floor(Math.random() * (end - start + 1)) + start;
        tries++;
      }
      usedMins.add(m);
      return m;
    };

    for (let i = 0; i < finalScoreMe; i++) {
      let min = getUniqueMin(1, hasPenalties ? 118 : 89);
      if (isComeback) min = getUniqueMin(58, 90);
      else if (oppComeback) min = getUniqueMin(5, 45);
      eventTimeline.push({ min, isMe: true, text: `GOAL! ${club.name} finds the net!` });
    }
    for (let i = 0; i < finalScoreOpp; i++) {
      let min = getUniqueMin(1, hasPenalties ? 118 : 89);
      if (isComeback) min = getUniqueMin(5, 45);
      else if (oppComeback) min = getUniqueMin(58, 90);
      eventTimeline.push({ min, isMe: false, text: `GOAL! ${opponent.name} scores.` });
    }
    
    eventTimeline.sort((a, b) => a.min - b.min);

    const runShootoutSequence = (
      penMeTarget: number,
      penOppTarget: number,
      regMe: number,
      regOpp: number,
      onDone: () => void
    ) => {
      const seq = buildClubShootoutSequence(penMeTarget, penOppTarget);
      setMatchMinute(120);
      setIsShootout(true);
      setRegularScore({ me: regMe, opp: regOpp });
      setLiveScore({ me: regMe, opp: regOpp });
      setShootoutSequence(seq);
      setShootoutKickIndex(0);
      setLiveArenaPhase('shootout');
      setRecentEvent('Full Time (AET). Penalty shootout commences!');
      setLiveEvents((prev) => [
        ...prev,
        { minute: 120, text: '120 minutes played — Penalty Shootout underway!' },
      ]);

      let idx = 0;
      const stepKick = () => {
        if (idx >= seq.length) {
          safeVibrate([50, 50, 100]);
          timeoutRef.current = setTimeout(() => {
            setLiveArenaPhase('finished');
            onDone();
          }, speedMultiplierRef.current === 3 ? 280 : 650);
          return;
        }
        const kick = seq[idx];
        idx += 1;
        setShootoutKickIndex(idx);
        const takerName = kick.taker === 'user' ? club.name : opponent.name;
        const msg = kick.scored
          ? `Penalty Rd ${kick.round}: ${takerName} converts from the spot!`
          : `Penalty Rd ${kick.round}: ${takerName} denied from 12 yards!`;
        setRecentEvent(msg);
        setLiveEvents((prev) => [
          ...prev,
          { minute: 120, text: msg, isGoal: false, forUser: kick.taker === 'user' },
        ]);
        safeVibrate([30, 50, 30]);
        timeoutRef.current = setTimeout(
          stepKick,
          speedMultiplierRef.current === 3 ? 250 : 580
        );
      };

      timeoutRef.current = setTimeout(
        stepKick,
        speedMultiplierRef.current === 3 ? 260 : 580
      );
    };

    const useHalftimeCall = !instant && shouldPauseForHalftimeCall({ kind: 'cup', round });

    if (useHalftimeCall) {
      const fh = simulateFirstHalf({
        ovrDiff: diff,
        userClubName: club.name,
        oppClubName: opponent.name,
        isParkTheBus,
      });

      let halftimeResolved = false;
      const resolveAndFinalizeFromHalftime = (call: HalftimeTacticId, skipTicker: boolean) => {
        if (!opponent || halftimeResolved) return;
        halftimeResolved = true;
        (pendingMatchFinishRef as any)._resumeHalftime = null;
        setHalftimeContext(null);
        const sh = resolveSecondHalfAfterHalftimeCall({
          firstHalfMe: fh.meGoals,
          firstHalfOpp: fh.oppGoals,
          ovrDiff: diff,
          call,
          isKnockout: true,
          userClubName: club.name,
          oppClubName: opponent.name,
        });

        const finalScoreMeHt = sh.finalMe;
        const finalScoreOppHt = sh.finalOpp;
        const hasPenHt = sh.hasPenalties;
        const penScoreMeHt = sh.penMe;
        const penScoreOppHt = sh.penOpp;
        const isWinHt = sh.won;
        const scoreStrHt = hasPenHt
          ? `${finalScoreMeHt}-${finalScoreOppHt} AET (${penScoreMeHt}-${penScoreOppHt} pens)`
          : `${finalScoreMeHt}-${finalScoreOppHt}`;
        const descHt = [specialDesc, sh.tacticSummary].filter(Boolean).join('\n');

        if (opponent.isDerby) {
          setRivalStats((prev) => ({
            w: prev.w + (isWinHt && !hasPenHt ? 1 : 0),
            l: prev.l + (!isWinHt && !hasPenHt ? 1 : 0),
            d: prev.d + (hasPenHt ? 1 : 0),
          }));
        }

        const finishFinalImmediately = () => {
          clearAllTimers();
          pendingMatchFinishRef.current = null;
          (pendingMatchFinishRef as any)._resumeHalftime = null;
          setHalftimeContext(null);
          setMatchMinute(hasPenHt ? 120 : 90);
          setIsShootout(hasPenHt);
          setRegularScore(hasPenHt ? { me: finalScoreMeHt, opp: finalScoreOppHt } : null);
          setLiveScore({ me: finalScoreMeHt, opp: finalScoreOppHt });
          setLiveArenaPhase('finished');
          setMatchResult({ won: isWinHt, score: scoreStrHt, description: magicText + '\n' + descHt });
          setStage('result');
        };

        if (skipTicker) {
          finishFinalImmediately();
          return;
        }

        pendingMatchFinishRef.current = finishFinalImmediately;
        const callLabel =
          call === 'push_higher' ? 'HT: Push Higher' : call === 'lock_down' ? 'HT: Lock Down' : 'HT: Hold Shape';
        setAppliedDirective(callLabel);
        setLiveEndMinute(hasPenHt ? 120 : 90);
        setLiveArenaPhase('match');
        setRecentEvent(`46' - ${sh.tacticSummary}`);
        setLiveEvents((prev) => [...prev, { minute: 46, text: sh.tacticSummary }]);

        const targetMinuteHt = hasPenHt ? 120 : 90;
        let currentMin = 45;
        let currentMe = fh.meGoals;
        let currentOpp = fh.oppGoals;
        let etTriggered = false;
        clearAllTimers();

        const startSecondHalfLoop = () => {
          intervalRef.current = setInterval(() => {
            const prevMin = currentMin;
            const step = speedMultiplierRef.current;
            currentMin = Math.min(targetMinuteHt, currentMin + step);
            setMatchMinute(currentMin);

            const eventsThisStep = sh.events.filter((e) => e.min > prevMin && e.min <= currentMin);
            if (eventsThisStep.length > 0) {
              eventsThisStep.forEach((e) => {
                if (e.isMe) currentMe++;
                else currentOpp++;
                setRecentEvent(`${e.min}' - ${e.text}`);
              });
              setLiveEvents((prev) => [
                ...prev,
                ...eventsThisStep.map((e) => ({
                  minute: e.min,
                  text: e.text,
                  isGoal: true,
                  forUser: e.isMe,
                })),
              ]);
              setLiveScore({ me: currentMe, opp: currentOpp });
              safeVibrate(20);
            } else {
              const scoreMargin = Math.abs(currentMe - currentOpp);
              const shAmbient: Array<{ min: number; text: string }> = [
                { min: 53, text: `High tempo after the restart — ${club.name} pressing aggressively down the flank.` },
                { min: 64, text: `Dangerous corner whipped in; ${opponent.name} clears at the near post.` },
                {
                  min: 76,
                  text:
                    scoreMargin <= 1
                      ? `Fingertip save from close range keeps the Final locked in a tense battle!`
                      : `Sharp close-range stop prevents the scoreline from stretching even further!`,
                },
                {
                  min: 85,
                  text:
                    scoreMargin <= 1
                      ? `Roaring crowd lifts both sides as late tension rises inside the box.`
                      : `Final minutes tick away with supporters echoing chants around the ground.`,
                },
                { min: 98, text: `Fresh legs push forward in Extra Time with heavy fatigue showing.` },
                { min: 112, text: `Heroic last-ditch block inside the penalty area saves the tie!` },
              ];
              const hit = shAmbient.find((a) => a.min > prevMin && a.min <= currentMin);
              if (hit) {
                setRecentEvent(`${hit.min}' - ${hit.text}`);
                setLiveEvents((prev) => [...prev, { minute: hit.min, text: hit.text }]);
              }
            }

            if (hasPenHt && !etTriggered && prevMin < 90 && currentMin >= 90) {
              etTriggered = true;
              currentMin = 90;
              setMatchMinute(90);
              if (intervalRef.current) clearInterval(intervalRef.current);
              intervalRef.current = null;
              setLiveArenaPhase('extra_time_banner');
              setLiveEvents((prev) => [
                ...prev,
                { minute: 90, text: 'Deadlock after 90 minutes — Extra Time under the floodlights!' },
              ]);
              timeoutRef.current = setTimeout(() => {
                setLiveArenaPhase('match');
                startSecondHalfLoop();
              }, speedMultiplierRef.current === 3 ? 400 : 900);
              return;
            }

            if (currentMin >= targetMinuteHt) {
              if (intervalRef.current) clearInterval(intervalRef.current);
              intervalRef.current = null;

              if (hasPenHt) {
                runShootoutSequence(
                  penScoreMeHt,
                  penScoreOppHt,
                  finalScoreMeHt,
                  finalScoreOppHt,
                  finishFinalImmediately
                );
              } else {
                safeVibrate([50, 50, 100]);
                setLiveArenaPhase('finished');
                timeoutRef.current = setTimeout(() => {
                  finishFinalImmediately();
                }, speedMultiplierRef.current === 3 ? 280 : 650);
              }
            }
          }, 72);
        };

        startSecondHalfLoop();
      };

      // Wire Skip escape hatch during 1st half or halftime pause
      pendingMatchFinishRef.current = () => resolveAndFinalizeFromHalftime('hold_shape', true);
      (pendingMatchFinishRef as any)._resumeHalftime = (call: HalftimeTacticId) =>
        resolveAndFinalizeFromHalftime(call, false);

      setStage('match');
      setMatchMinute(1);
      setLiveEndMinute(90);
      setLiveScore({ me: 0, opp: 0 });
      setIsShootout(false);
      setRegularScore(null);
      setShootoutSequence([]);
      setShootoutKickIndex(0);
      setLiveArenaPhase('match');
      setHalftimeContext(null);
      setRecentEvent('Kickoff whistle blown. The Final is underway!');
      setLiveEvents([{ minute: 1, text: `Kickoff at ${stadium.name} — The Final is underway!` }]);

      let currentMin = 1;
      let currentMe = 0;
      let currentOpp = 0;
      clearAllTimers();
      intervalRef.current = setInterval(() => {
        const prevMin = currentMin;
        const step = speedMultiplierRef.current;
        currentMin = Math.min(45, currentMin + step);
        setMatchMinute(currentMin);

        const eventsThisStep = fh.events.filter((e) => e.min > prevMin && e.min <= currentMin);
        if (eventsThisStep.length > 0) {
          eventsThisStep.forEach((e) => {
            if (e.isMe) currentMe++;
            else currentOpp++;
            setRecentEvent(`${e.min}' - ${e.text}`);
          });
          setLiveEvents((prev) => [
            ...prev,
            ...eventsThisStep.map((e) => ({
              minute: e.min,
              text: e.text,
              isGoal: true,
              forUser: e.isMe,
            })),
          ]);
          setLiveScore({ me: currentMe, opp: currentOpp });
          safeVibrate(20);
        } else {
          const fhAmbient: Array<{ min: number; text: string }> = [
            { min: 11, text: `Bright opening spell as ${club.name} probes for space between the lines.` },
            { min: 23, text: `Crisp strike from the edge of the box forced wide for a corner.` },
            { min: 35, text: `Midfield battle intensifies — fierce challenge wins the crowd's roar.` },
          ];
          const hit = fhAmbient.find((a) => a.min > prevMin && a.min <= currentMin);
          if (hit) {
            setRecentEvent(`${hit.min}' - ${hit.text}`);
            setLiveEvents((prev) => [...prev, { minute: hit.min, text: hit.text }]);
          }
        }

        if (currentMin >= 45) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setMatchMinute(45);
          setLiveScore({ me: fh.meGoals, opp: fh.oppGoals });
          setLiveArenaPhase('halftime');
          setRecentEvent(`45' HT — Halftime in the Final. Make your touchline call!`);
          setLiveEvents((prev) => [
            ...prev,
            { minute: 45, text: 'Half-Time whistle — Choose your touchline adjustment!' },
          ]);
          setHalftimeContext({
            firstHalfMe: fh.meGoals,
            firstHalfOpp: fh.oppGoals,
            diff,
            specialDesc,
            magicText,
          });
        }
      }, 72);
      return;
    }

    if (opponent.isDerby) {
      setRivalStats(prev => ({
        w: prev.w + (isWin && !hasPenalties ? 1 : 0),
        l: prev.l + (!isWin && !hasPenalties ? 1 : 0),
        d: prev.d + (hasPenalties ? 1 : 0)
      }));
    }

    const finalizeMatchImmediately = () => {
      clearAllTimers();
      pendingMatchFinishRef.current = null;
      setMatchMinute(hasPenalties ? 120 : 90);
      setIsShootout(hasPenalties);
      setRegularScore(hasPenalties ? { me: finalScoreMe, opp: finalScoreOpp } : null);
      setLiveScore({ me: finalScoreMe, opp: finalScoreOpp });
      setLiveArenaPhase('finished');
      setMatchResult({ won: isWin, score: scoreStr, description: magicText + '\n' + desc });
      setStage('result');
    };

    if (instant) {
      finalizeMatchImmediately();
      return;
    }

    pendingMatchFinishRef.current = finalizeMatchImmediately;

    // Begin match unfolding in World Cup-style 3D Stadium Broadcast Arena
    const targetMinute = hasPenalties ? 120 : 90;
    setStage('match');
    setMatchMinute(1);
    setLiveEndMinute(targetMinute);
    setLiveScore({ me: 0, opp: 0 });
    setIsShootout(false);
    setRegularScore(null);
    setShootoutSequence([]);
    setShootoutKickIndex(0);
    setLiveArenaPhase('match');
    setRecentEvent('Kickoff whistle blown. Game underway!');
    setLiveEvents([{ minute: 1, text: `Kickoff at ${stadium.name} — Cup tie underway!` }]);

    let currentMin = 1;
    let currentMe = 0;
    let currentOpp = 0;
    let etTriggered = false;

    clearAllTimers();
    const startMainLoop = () => {
      intervalRef.current = setInterval(() => {
        const prevMin = currentMin;
        const step = speedMultiplierRef.current;
        currentMin = Math.min(targetMinute, currentMin + step);
        setMatchMinute(currentMin);

        const eventsThisStep = eventTimeline.filter(e => e.min > prevMin && e.min <= currentMin);
        if (eventsThisStep.length > 0) {
          eventsThisStep.forEach(e => {
            if (e.isMe) currentMe++;
            else currentOpp++;
            setRecentEvent(`${e.min}' - ${e.text}`);
          });
          setLiveEvents((prev) => [
            ...prev,
            ...eventsThisStep.map((e) => ({
              minute: e.min,
              text: e.text,
              isGoal: true,
              forUser: e.isMe,
            })),
          ]);
          setLiveScore({ me: currentMe, opp: currentOpp });
          safeVibrate(20);
        } else {
          const totalGoals = currentMe + currentOpp;
          const tieAmbient: Array<{ min: number; text: string }> = [
            { min: 12, text: `Measured opening exchange as ${club.name} looks to dictate tempo.` },
            { min: 25, text: `Low driven effort deflected wide — threatening corner swung into the box.` },
            {
              min: 38,
              text:
                totalGoals === 0
                  ? `Smart fingertip stop denies an opener just before the break.`
                  : `Smart fingertip stop denies another goal just before the break.`,
            },
            { min: 54, text: `Tactical duel tightens in midfield with both sides snapping into tackles.` },
            {
              min: 68,
              text:
                totalGoals === 0
                  ? `Cutback flashes right across the six-yard box — inches from the opener!`
                  : `Cutback flashes right across the six-yard box — inches from finding the net!`,
            },
            { min: 82, text: `End-to-end cup drama! Goalkeeper claims bravely through a crowded area.` },
            { min: 99, text: `Fatigue creeps into Extra Time as space opens down the touchlines.` },
            { min: 112, text: `Goal-line scramble cleared at the last second — crowd on its feet!` },
          ];
          const hit = tieAmbient.find((a) => a.min > prevMin && a.min <= currentMin);
          if (hit) {
            setRecentEvent(`${hit.min}' - ${hit.text}`);
            setLiveEvents((prev) => [...prev, { minute: hit.min, text: hit.text }]);
          }
        }

        if (hasPenalties && !etTriggered && prevMin < 90 && currentMin >= 90) {
          etTriggered = true;
          currentMin = 90;
          setMatchMinute(90);
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setLiveArenaPhase('extra_time_banner');
          setLiveEvents((prev) => [
            ...prev,
            { minute: 90, text: 'Level after 90 minutes — Extra Time under the floodlights!' },
          ]);
          timeoutRef.current = setTimeout(() => {
            setLiveArenaPhase('match');
            startMainLoop();
          }, speedMultiplierRef.current === 3 ? 400 : 900);
          return;
        }

        if (currentMin >= targetMinute) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;

          if (hasPenalties) {
            runShootoutSequence(
              penScoreMe,
              penScoreOpp,
              finalScoreMe,
              finalScoreOpp,
              finalizeMatchImmediately
            );
          } else {
            safeVibrate([50, 50, 100]);
            setLiveArenaPhase('finished');
            timeoutRef.current = setTimeout(() => {
              pendingMatchFinishRef.current = null;
              setMatchResult({ won: isWin, score: scoreStr, description: magicText + '\n' + desc });
              setStage('result');
            }, speedMultiplierRef.current === 3 ? 280 : 650);
          }
        }
      }, 72);
    };

    startMainLoop();
  };

  const handleNext = () => {
    if (stage === 'result' && matchResult) {
      if (matchResult.won) {
        if (round === 'quarter') {
          if (cupRun.endRound === 'quarter') {
            handleComplete({ won: true, exitRound: 'quarter', choice: selectedCupChoice });
            return;
          }
          setRound('semi');
          generateOpponent('semi');
          setStage('tactics');
        } else if (round === 'semi') {
          if (cupRun.endRound === 'semi') {
            handleComplete({ won: true, exitRound: 'semi', choice: selectedCupChoice });
            return;
          }
          setRound('final');
          generateOpponent('final');
          setStage('tactics');
        } else {
          setStage('celebration');
        }
      } else {
        setStage('eliminated');
      }
    } else if (stage === 'celebration') {
      handleComplete({ won: true, exitRound: 'final', choice: selectedCupChoice });
    } else if (stage === 'eliminated') {
      handleComplete({ 
        won: false, 
        exitRound: round, 
        choice: selectedCupChoice,
        winnerId: round === 'final' && opponent ? opponent.id : undefined,
        winnerName: round === 'final' && opponent ? opponent.name : undefined
      });
    }
  };

  const stadium =
    round === 'final'
      ? currentStadium || (opponent ? getStadiumInfo(opponent.name, round, isDe, cupRun.id, effectiveCountry, clubsDb, club.name) : { name: 'Stadium', capacity: 45000 })
      : userHomeStadium;

  const liveBrand = useMemo(
    () =>
      resolveCompetitionBroadcastBrand({
        competitionKind: ['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id) ? 'continental' : 'cup',
        competitionId: cupRun.id,
        competitionName: displayNameEn || cupRun.nameEn,
        country: effectiveCountry,
        tier: gameState.club.tier,
        isFinal: round === 'final',
      }),
    [cupRun.id, cupRun.nameEn, displayNameEn, effectiveCountry, gameState.club.tier, round]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-start sm:justify-center p-2.5 sm:p-4 pt-3.5 sm:pt-4 pb-6 bg-[#070B14]/82 overflow-y-auto overscroll-contain"
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        data-competition-brand={liveBrand.id}
        className={`w-full ${stage === 'match' ? 'max-w-3xl p-2 sm:p-3' : stage === 'result' ? 'max-w-xl bg-white border-[#E6E3DC] p-3.5 sm:p-5 max-h-[92vh] overflow-y-auto overscroll-contain' : 'max-w-2xl bg-white border-[#E6E3DC] p-3.5 sm:p-5 max-h-[92vh] overflow-y-auto overscroll-contain'} rounded-[20px] sm:rounded-[32px] border my-auto shadow-[0_24px_64px_rgba(24,25,31,0.22)] relative text-left shrink-0`}
        style={
          stage === 'match'
            ? {
                backgroundColor: liveBrand.shellBgHex,
                borderColor: liveBrand.borderHex,
                boxShadow: `0 24px 64px rgba(0, 0, 0, 0.55), 0 0 0 1px ${liveBrand.borderHex}`,
              }
            : undefined
        }
      >
        {/* Competition Brand Top Signature Hairline */}
        {stage !== 'match' && (
          <div
            className="absolute top-0 inset-x-0 h-1.5 z-20"
            style={{ background: liveBrand.topStripeGradient }}
          />
        )}

        {/* Subtle Ambient Competition Accent Tint */}
        <div
          className="absolute -top-28 -right-28 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-15"
          style={{ background: liveBrand.accentHex }}
        />

        {/* ========================================================================= */}
        {/* STAGE 1: TACTICAL RECOMMENDATIONS FOR HEAD COACH                          */}
        {/* ========================================================================= */}
        {stage === 'tactics' && opponent && (
          <div className="flex flex-col gap-3 sm:gap-3.5 relative z-10 animate-in fade-in duration-300">
            {/* Competition-Branded Broadcast Header */}
            <div
              className="relative overflow-hidden rounded-2xl border px-3.5 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-white shadow-md"
              style={{
                background: `linear-gradient(135deg, ${liveBrand.topBarBgHex} 0%, ${liveBrand.shellBgHex} 62%, ${liveBrand.accentDarkHex} 100%)`,
                borderColor: liveBrand.borderHex,
              }}
            >
              {/* Subtle Competition Geometric Accent Glow */}
              <div
                className="absolute -right-12 -top-12 w-48 h-48 rounded-full blur-2xl pointer-events-none opacity-30"
                style={{ background: liveBrand.accentHex }}
              />
              <div className="relative z-10 flex items-center gap-3 text-center sm:text-left min-w-0">
                {/* Prestige Trophy Sized by Prestige Level */}
                <div className="relative shrink-0 flex items-center justify-center">
                  <PrestigeTrophy
                    type={cupRun.id}
                    size={responsiveTrophyHeight}
                    className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] [&_svg]:h-14 sm:[&_svg]:h-[68px] [&_svg]:w-auto"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center justify-center sm:justify-start gap-2 mb-1 flex-wrap text-[11px] font-semibold tracking-wide">
                    <span style={{ color: liveBrand.accentLightHex }} className="font-bold">
                      {liveBrand.tagline.toLowerCase().trim() === (displayNameEn || '').toLowerCase().trim()
                        ? 'Knockout Cup'
                        : liveBrand.tagline}
                    </span>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <span className="text-white/90">
                      {round === 'quarter' ? 'Quarter-Final' : round === 'semi' ? 'Semi-Final' : 'Grand Final'}
                    </span>
                    {isModActive && (
                      <>
                        <span className="text-white/30" aria-hidden="true">·</span>
                        <div className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center shrink-0">
                          <BroadcastBadge country={effectiveCountry} competitionId={broadcastComp} isModActive={isModActive} tier={gameState.club.tier} />
                        </div>
                      </>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-tight flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-white/25 inline-flex items-center justify-center shrink-0">
                      <CompetitionLogo
                        kind={['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id) ? 'continental' : 'cup'}
                        competitionId={cupRun.id}
                        country={effectiveCountry}
                        tier={gameState.club.tier}
                        isModActive={isModActive}
                        alt={displayNameEn}
                        showTierBadgeFallback={true}
                        className="w-full h-full object-contain"
                        data-testid="cup-run-comp-logo"
                      />
                    </span>
                    <span className="break-words">{displayNameEn}</span>
                  </h2>
                  <p className="text-xs text-white/75 flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-0.5 mt-0.5 font-normal">
                    <i className="fa-solid fa-location-dot text-[10px] shrink-0" style={{ color: liveBrand.accentLightHex }} />
                    <span className="truncate max-w-[190px] sm:max-w-none">{stadium.name}</span>
                    <span className="text-white/35" aria-hidden="true">·</span>
                    <span className="tabular-nums text-white/90 font-medium whitespace-nowrap">{(stadium?.capacity ?? 15000).toLocaleString()} capacity</span>
                    {round === 'final' && (
                      <>
                        <span className="text-white/35" aria-hidden="true">·</span>
                        <span className="text-amber-200 font-semibold">50/50 Neutral</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Head Coach Context */}
              <div className="relative z-10 bg-black/25 border border-white/15 rounded-xl px-3 py-1.5 text-right shrink-0 hidden sm:block">
                <div className="text-[10px] text-white/60 font-medium">Head Coach</div>
                <div className="text-xs font-bold text-white truncate max-w-[130px] mt-0.5">
                  {gameState.currentCoach?.name || 'Head Coach'}
                </div>
                <div className="text-[10px] text-white/75 truncate max-w-[130px]">
                  {gameState.currentCoach?.role || 'Staff Lead'}
                </div>
              </div>
            </div>

            {/* Arch Rival Derby Alert */}
            {opponent.isDerby && (
              <div className="w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3.5 py-1.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-semibold text-xs text-center">
                <i className="fas fa-fire text-rose-600 text-xs shrink-0" aria-hidden="true" />
                <span>Arch Rival Derby</span>
                <span className="text-rose-300 hidden sm:inline" aria-hidden="true">·</span>
                <span className="text-rose-700 font-medium">Heightened matchday intensity &amp; atmosphere</span>
              </div>
            )}

            {/* Matchup Card */}
            <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-3 sm:p-5 shadow-sm space-y-2 sm:space-y-3 relative overflow-hidden">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4 relative z-10">
                {/* User Team */}
                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                    <ClubLogo
                      name={club.name}
                      id={club.id}
                      color={club.color}
                      logo={club.logo}
                      fallbackLogo={club.fallbackLogo}
                      isModActive={isModActive}
                      className="w-full h-full object-contain"
                      fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                    />
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">{club.name}</div>
                  <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-xs mt-0.5">
                    <span className="font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">{playerOvr} OVR</span>
                    <span className="text-[#C7C4BC] hidden sm:inline" aria-hidden="true">·</span>
                    <span className="text-[11px] text-[#6B7280] font-medium truncate max-w-[110px]">{gameState.tactic}</span>
                  </div>
                  {hasTacticalGeniusPerk && (
                    <span className="text-[10px] font-semibold text-amber-800 mt-0.5">
                      +2 Tactical Genius
                    </span>
                  )}
                </div>

                {/* VS Centerpiece */}
                <div className="flex flex-col items-center justify-center shrink-0">
                  <div className="w-9 h-9 rounded-full bg-white border border-[#E6E3DC] flex items-center justify-center text-[11px] font-black text-[#4B5563] shadow-2xs">
                    VS
                  </div>
                  <span className="text-[10px] tabular-nums text-[#6B7280] font-medium mt-1 whitespace-nowrap">
                    {round === 'final' ? 'Final' : "90' K.O."}
                  </span>
                </div>

                {/* Opponent Team */}
                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                    <ClubLogo
                      name={opponent.name}
                      id={opponent.id}
                      color={opponent.color}
                      logo={opponent.logo}
                      fallbackLogo={opponent.fallbackLogo}
                      isModActive={isModActive}
                      className="w-full h-full object-contain"
                      fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                    />
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">{opponent.name}</div>
                  <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-xs mt-0.5">
                    <span className="font-extrabold text-rose-700 tabular-nums whitespace-nowrap">{opponent.ovr} OVR</span>
                    <span className="text-[#C7C4BC] hidden sm:inline" aria-hidden="true">·</span>
                    <span className="text-[11px] text-[#6B7280] font-medium truncate max-w-[110px]">
                      {canSeeOdds ? opponent.tactic : 'Scout Locked'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Compact Scout & Readiness Footer inside Matchup Card */}
              <div className="pt-2.5 border-t border-[#E6E3DC] flex flex-col gap-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-[#4B5563] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                    <span>Identity: <strong className="text-[#18191F] font-semibold">{gameState.tactic || 'Total Football'}</strong></span>
                    <span className="text-[#C7C4BC]" aria-hidden="true">·</span>
                    <span>Coach: <strong className="text-sky-700 font-semibold">{gameState.currentCoach?.style || 'Interim'}</strong></span>
                  </span>
                  {hasTacticalGeniusPerk ? (
                    <span className="font-semibold text-[#18191F] text-[11px]">
                      Opponent plays <strong className="text-amber-700 font-semibold">{opponent.tactic}</strong>
                    </span>
                  ) : coachUnderstandsOpponent ? (
                    <span className="font-semibold text-sky-800 text-[11px]">
                      Coach decoded <strong className="text-amber-700 font-semibold">{opponent.tactic}</strong>
                    </span>
                  ) : isTacticalMasterCoach ? (
                    <span className="text-[#6B7280] text-[11px]">
                      Could not decode {opponent.name} · Unlock Tactical Genius for odds
                    </span>
                  ) : (
                    <span className="text-[#6B7280] text-[11px]">
                      Unlock Tactical Genius perk to reveal opponent system &amp; odds
                    </span>
                  )}
                </div>
                {readiness.breakdown.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                    <span className="text-[#6B7280] font-medium">
                      Matchday Readiness:{' '}
                      <strong className={`tabular-nums ${readiness.totalOvrMod >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {readiness.totalOvrMod >= 0 ? `+${readiness.totalOvrMod}` : readiness.totalOvrMod} OVR
                      </strong>
                    </span>
                    <span className="text-[#4B5563] tabular-nums">
                      {readiness.breakdown
                        .map(b => `${b.label} (${b.delta > 0 ? '+' : ''}${b.delta})`)
                        .join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Tactical Directives / Recommendations Panel */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs px-0.5 gap-2 flex-wrap">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span className="font-bold text-[#18191F]">
                    Director Tactical Directive
                  </span>
                  <span className="text-[#C7C4BC] hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-[#6B7280] text-[11px] font-medium">
                    {isTacticalDuel ? 'Counter System' : 'Gameplan Approach'}
                  </span>
                </div>
                {round !== 'final' && (
                  <button
                    type="button"
                    onClick={handleQuickSimRound}
                    className="px-3 py-1 rounded-lg bg-[#18191F] hover:bg-[#2A2C35] text-white text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
                    title="Auto-select best tactic and jump straight to full-time"
                  >
                    <i className="fa-solid fa-forward-fast text-[10px]" aria-hidden="true" />
                    <span>Quick Sim {round === 'quarter' ? 'QF' : 'SF'}</span>
                  </button>
                )}
              </div>

              {/* 2-Column Executive Tactical Directive Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {isTacticalDuel ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleTacticalDuelChoice('Gegenpressing')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 group cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors flex items-center gap-1.5">
                          <i className="fa-solid fa-bolt text-[11px] text-amber-600" aria-hidden="true" />
                          <span>Gegenpressing</span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Beats Tiki-Taka · Vulnerable to Counter</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${getRpsColor('Gegenpressing')}`}>
                        {canSeeOdds ? `${getRpsWinProb('Gegenpressing')}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticalDuelChoice('Direct Counter')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 group cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors flex items-center gap-1.5">
                          <i className="fa-solid fa-crosshairs text-[11px] text-sky-600" aria-hidden="true" />
                          <span>Direct Counter</span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Beats Gegenpress · Vulnerable to Catenaccio</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${getRpsColor('Direct Counter')}`}>
                        {canSeeOdds ? `${getRpsWinProb('Direct Counter')}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticalDuelChoice('Catenaccio')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 group cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors flex items-center gap-1.5">
                          <i className="fa-solid fa-shield-halved text-[11px] text-slate-600" aria-hidden="true" />
                          <span>Catenaccio</span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Beats Direct Counter · Vulnerable to Tiki-Taka</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${getRpsColor('Catenaccio')}`}>
                        {canSeeOdds ? `${getRpsWinProb('Catenaccio')}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticalDuelChoice('Tiki-Taka')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 group cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors flex items-center gap-1.5">
                          <i className="fa-solid fa-diagram-project text-[11px] text-indigo-600" aria-hidden="true" />
                          <span>Tiki-Taka</span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Beats Catenaccio · Vulnerable to Gegenpress</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${getRpsColor('Tiki-Taka')}`}>
                        {canSeeOdds ? `${getRpsWinProb('Tiki-Taka')}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticalDuelChoice('Total Football')}
                      className="sm:col-span-2 w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 group cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs group-hover:text-sky-700 transition-colors flex items-center gap-1.5">
                          <i className="fa-solid fa-arrows-spin text-[11px] text-emerald-600" aria-hidden="true" />
                          <span>Total Football</span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Fluid positional play · Scales with club philosophy &amp; coach synergy</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${getRpsColor('Total Football')}`}>
                        {canSeeOdds ? `${getRpsWinProb('Total Football')}% Win` : '???'}
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleTacticChoice('strengths')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs truncate">Play to Squad Strengths</div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">{gameState.tactic || 'Club Identity'} &amp; coach synergy</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${canSeeOdds ? 'text-emerald-700' : 'text-[#6B7280]'}`}>
                        {canSeeOdds ? `${netSafe}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticChoice('high_press')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs truncate">High Press Gamble</div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Gegenpressing line · Clashes with Low Block</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${canSeeOdds ? 'text-amber-700' : 'text-[#6B7280]'}`}>
                        {canSeeOdds ? `${netPress}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticChoice('attack')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs truncate">All Out Attack</div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Offensive overload · Possession &amp; Total setups</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${canSeeOdds ? 'text-emerald-700' : 'text-[#6B7280]'}`}>
                        {canSeeOdds ? `${netAttack}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticChoice('bus')}
                      className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/35 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#18191F] text-xs truncate">Park the Bus</div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">Catenaccio block · Clashes with High Press</div>
                      </div>
                      <div className={`text-xs tabular-nums font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E6E3DC] shrink-0 whitespace-nowrap ${canSeeOdds ? 'text-sky-700' : 'text-[#6B7280]'}`}>
                        {canSeeOdds ? `${netBus}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticChoice('set_pieces')}
                      className="w-full bg-emerald-50/80 hover:bg-emerald-100/70 border border-emerald-200 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-900 text-xs truncate">Set-Piece Focus</div>
                        <div className="text-[11px] text-emerald-700 mt-0.5 leading-snug">Underdog edge on corners &amp; free-kicks</div>
                      </div>
                      <div className="text-xs tabular-nums font-bold text-emerald-800 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 shrink-0 whitespace-nowrap">
                        {canSeeOdds ? `${setPiecePct}% Win` : '???'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTacticChoice('mp_boost')}
                      disabled={availableMp < 5}
                      className={`w-full ${availableMp >= 5 ? 'bg-amber-50 hover:bg-amber-100/70 border border-amber-200 cursor-pointer' : 'bg-[#FAF9F6] border border-[#E6E3DC] opacity-50 cursor-not-allowed'} p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex items-center justify-between gap-2.5 active:scale-[0.99]`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-amber-900 text-xs flex items-center gap-1.5">
                          <span className="truncate">Masterclass Directive</span>
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded-md border border-amber-300 tabular-nums whitespace-nowrap shrink-0">-5 DP</span>
                        </div>
                        <div className="text-[11px] text-amber-800 mt-0.5 leading-snug">+12 OVR tactical blueprint boost</div>
                      </div>
                      <div className="text-xs tabular-nums font-bold text-amber-900 px-2.5 py-1 rounded-lg bg-white border border-amber-200 whitespace-nowrap shrink-0">
                        {canSeeOdds ? `${calcCupAdvanceProb(12)}% Win` : '???'}
                      </div>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE 2: THE GAME UNFOLDS (WORLD CUP 3D STADIUM BROADCAST FORMAT)         */}
        {/* ========================================================================= */}
        {stage === 'match' && opponent && (
          <div className="flex flex-col gap-3 animate-in fade-in duration-300 relative z-10 w-full">
            <ClubLiveMatchArena
              competitionName={displayNameEn || cupRun.nameEn}
              competitionId={cupRun.id}
              competitionKind={['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id) ? 'continental' : 'cup'}
              stageLabel={round === 'quarter' ? 'Quarter-Final' : round === 'semi' ? 'Semi-Final' : 'Grand Final'}
              country={effectiveCountry}
              tier={gameState.club.tier}
              broadcastCompetitionId={broadcastComp}
              gameState={gameState}
              homeClub={{
                id: club.id,
                name: club.name,
                ovr: playerOvr,
                color: club.color,
                logo: club.logo,
                fallbackLogo: club.fallbackLogo,
              }}
              awayClub={{
                id: opponent.id,
                name: opponent.name,
                ovr: opponent.ovr,
                color: opponent.color,
                logo: opponent.logo,
                fallbackLogo: opponent.fallbackLogo,
                country: opponent.country,
                tier: opponent.tier,
                stadium: opponent.stadium,
                isReserve: opponent.isReserve,
              }}
              isHomeMatch={round !== 'final'}
              isFinal={round === 'final'}
              isDerby={Boolean(opponent.isDerby)}
              isModActive={Boolean(isModActive)}
              activeSponsorName={round === 'final' ? undefined : recentSponsorName}
              stadiumOverride={round === 'final' ? stadium : null}
              minute={matchMinute}
              endMinute={liveEndMinute}
              userGoals={isShootout && regularScore ? regularScore.me : liveScore.me}
              oppGoals={isShootout && regularScore ? regularScore.opp : liveScore.opp}
              phase={liveArenaPhase}
              appliedDirective={appliedDirective}
              events={liveEvents}
              shootoutSequence={shootoutSequence}
              shootoutKickIndex={shootoutKickIndex}
              speedMultiplier={speedMultiplier}
              onSpeedChange={handleSpeedChange}
              onSkip={handleSkipBroadcast}
              halftimeSlot={
                halftimeContext ? (
                  <HalftimeTacticalBar
                    scoreMe={halftimeContext.firstHalfMe}
                    scoreOpp={halftimeContext.firstHalfOpp}
                    isKnockout={true}
                    brand={liveBrand}
                    onSelect={(call) => {
                      const resume = (pendingMatchFinishRef as any)._resumeHalftime;
                      if (typeof resume === 'function') resume(call);
                    }}
                  />
                ) : null
              }
              testIdPrefix="cup-live"
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE 3: RESULT SUMMARY                                                   */}
        {/* ========================================================================= */}
        {stage === 'result' && matchResult && opponent && (() => {
          const descLines = matchResult.description.split('\n').map(s => s.trim()).filter(Boolean);
          const matchNarrative = descLines.length > 1 ? descLines.slice(1).join(' ') : descLines[0] || '';
          const scoreMain = matchResult.score.includes(' ')
            ? matchResult.score.split(' ')[0].replace('-', ' – ')
            : matchResult.score.replace('-', ' – ');
          const scoreExtra = matchResult.score.includes(' ')
            ? matchResult.score.substring(matchResult.score.indexOf(' ') + 1)
            : '';

          return (
          <div className="flex flex-col gap-3.5 sm:gap-4 animate-in zoom-in duration-300 relative z-10">
            {/* Competition-Branded Full-Time Broadcast Hero */}
            <div
              className="relative overflow-hidden rounded-2xl border px-3.5 py-3.5 sm:px-6 sm:py-5 text-white shadow-md"
              style={{
                background: `linear-gradient(135deg, ${liveBrand.topBarBgHex} 0%, ${liveBrand.shellBgHex} 62%, ${liveBrand.accentDarkHex} 100%)`,
                borderColor: liveBrand.borderHex,
              }}
            >
              <div
                className="absolute -right-12 -top-12 w-44 h-44 rounded-full blur-2xl pointer-events-none opacity-30"
                style={{ background: liveBrand.accentHex }}
              />
              {/* Top Broadcast Meta Strip */}
              <div className="relative z-10 flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-white/12 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-white/25 flex items-center justify-center shrink-0">
                    <CompetitionLogo
                      kind={['cl', 'el', 'ecl', 'cwc'].includes(cupRun.id) ? 'continental' : 'cup'}
                      competitionId={cupRun.id}
                      country={effectiveCountry}
                      tier={gameState.club.tier}
                      isModActive={isModActive}
                      alt={displayNameEn}
                      showTierBadgeFallback={true}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="hidden sm:inline font-bold text-white truncate">{displayNameEn}</span>
                  <span className="hidden sm:inline text-white/35" aria-hidden="true">·</span>
                  <span className="text-white/90 font-semibold whitespace-nowrap">
                    {round === 'quarter' ? 'Quarter-Final' : round === 'semi' ? 'Semi-Final' : 'Grand Final'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {isModActive && (
                    <div className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center">
                      <BroadcastBadge country={effectiveCountry} competitionId={broadcastComp} isModActive={isModActive} tier={gameState.club.tier} />
                    </div>
                  )}
                  <span
                    className="font-mono font-bold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded-md bg-white/12 border border-white/15 whitespace-nowrap"
                    style={{ color: liveBrand.accentLightHex }}
                  >
                    Full-Time
                  </span>
                </div>
              </div>

              {/* Balanced 3-Column Scoreboard (zero name collisions on mobile & desktop) */}
              <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-5">
                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/95 p-1.5 sm:p-2 shadow-[0_8px_20px_rgba(0,0,0,0.3)] ring-1 ring-white/30 flex items-center justify-center mb-2">
                    <ClubLogo
                      name={club.name}
                      id={club.id}
                      color={club.color}
                      logo={club.logo}
                      fallbackLogo={club.fallbackLogo}
                      isModActive={isModActive}
                      className="w-full h-full object-contain"
                      fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                    />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-white leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">
                    {club.name}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center shrink-0">
                  <div
                    className="border rounded-2xl px-3.5 sm:px-5 py-2 sm:py-2.5 text-2xl sm:text-3xl font-black tabular-nums text-white tracking-wider whitespace-nowrap shadow-md"
                    style={{
                      backgroundColor: liveBrand.scoreboardBgHex,
                      borderColor: liveBrand.scorebugBorderHex,
                    }}
                  >
                    {scoreMain}
                  </div>
                  {scoreExtra && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/85 mt-1.5 whitespace-nowrap">
                      {scoreExtra}
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/95 p-1.5 sm:p-2 shadow-[0_8px_20px_rgba(0,0,0,0.3)] ring-1 ring-white/30 flex items-center justify-center mb-2">
                    <ClubLogo
                      name={opponent.name}
                      id={opponent.id}
                      color={opponent.color}
                      logo={opponent.logo}
                      fallbackLogo={opponent.fallbackLogo}
                      isModActive={isModActive}
                      className="w-full h-full object-contain"
                      fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                    />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-white leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">
                    {opponent.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Structured Result Verdict & Match Summary */}
            <div className="flex flex-col items-center text-center gap-3 sm:gap-3.5 px-0.5 sm:px-1 pb-0.5">
              <div>
                <div
                  className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest mb-1 ${
                    matchResult.won ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  <i className={`fa-solid ${matchResult.won ? 'fa-circle-check' : 'fa-circle-xmark'} text-[11px]`} aria-hidden="true" />
                  <span>{matchResult.won ? 'Tie Won · Advancing' : 'Knockout Exit'}</span>
                </div>
                <h3 className="text-lg sm:text-2xl font-extrabold text-[#18191F] tracking-tight leading-snug">
                  {matchResult.won
                    ? (round === 'quarter' && cupRun.endRound === 'quarter'
                        ? (isDe ? `${club.name} bucht das Halbfinal-Ticket!` : `${club.name} Books Semi-Final Ticket`)
                        : (isDe ? `${club.name} triumphiert!` : `${club.name} Advances!`))
                    : (isDe ? `Aus gegen ${opponent.name}` : `Eliminated by ${opponent.name}`)}
                </h3>
              </div>

              {matchResult.won && round === 'quarter' && cupRun.endRound === 'quarter' && (
                <div className="w-full bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2 text-xs text-sky-900 flex items-center justify-center gap-2">
                  <i className="fa-solid fa-calendar-check text-sky-600 shrink-0" aria-hidden="true"></i>
                  <span className="leading-snug">{isDe ? 'Viertelfinale gewonnen! Das Halbfinale wird nach der zweiten Saisonhälfte ausgetragen.' : 'Quarter-Final won! The Semi-Final will be played after the second half of the season.'}</span>
                </div>
              )}

              {/* Structured Match Report Card */}
              <div className="w-full bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-3.5 sm:p-4 text-center space-y-2.5">
                {matchNarrative && (
                  <p className="text-xs sm:text-sm font-medium leading-relaxed text-[#18191F]">
                    {matchNarrative}
                  </p>
                )}
                <div className="pt-2.5 border-t border-[#E6E3DC] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#6B7280]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <i className="fa-solid fa-location-dot text-[10px] text-[#9A9890] shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[220px] sm:max-w-[280px]">{stadium?.name || 'Stadium'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap">
                    <i className="fa-solid fa-users text-[10px] text-[#9A9890] shrink-0" aria-hidden="true" />
                    <span>{(() => {
                      const cap = Math.max(100, stadium?.capacity ?? 15000);
                      const isClosedDoors =
                        round !== 'final' &&
                        Boolean(
                          gameState.activeRareStadiumEvent?.type === 'stadium_ban' ||
                            gameState.activeRareStadiumEvent?.emptyAllStands
                        );
                      if (isClosedDoors) return '0 fans (closed doors)';
                      const isLowerCup = cupRun.id === 'reg' || cupRun.id === 'lower';
                      const fillRate = round === 'final' ? 0.995 : opponent.isDerby ? (isLowerCup ? 0.85 : 0.99) : isLowerCup ? 0.72 : 0.94;
                      return `${Math.min(cap, Math.round(cap * fillRate)).toLocaleString()} fans`;
                    })()}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className={`w-full sm:w-auto sm:min-w-[220px] px-8 py-3 sm:py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm shrink-0 active:scale-[0.98] ${theme.primaryBtnClass}`}
              >
                {matchResult.won
                  ? (round === 'quarter'
                      ? (cupRun.endRound === 'quarter'
                          ? (isDe ? 'Ins Halbfinale eingezogen · Zur Winterpause' : 'Advance to Semi-Finals · To Winter Break')
                          : (isDe ? 'Nächste Runde · Einzug ins Halbfinale' : 'Advance to Semi-Final →'))
                      : round === 'semi'
                      ? (isDe ? 'Einzug ins große Finale' : 'Advance to Grand Final →')
                      : (isDe ? 'Trophäe in die Höhe stemmen' : 'Lift the Trophy →'))
                  : (isDe ? 'Weiter' : 'Continue')}
              </button>
            </div>
          </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* STAGE 4: CELEBRATION (CHAMPIONSHIP / TROPHY PRESENTATION)                  */}
        {/* ========================================================================= */}
        {stage === 'celebration' && (
          <div className="flex flex-col items-center text-center animate-in zoom-in duration-400 relative z-10 gap-4">
            {/* Competition-Branded Trophy Stage */}
            <div
              className="w-full relative overflow-hidden rounded-2xl border px-5 py-6 sm:py-7 text-white shadow-md flex flex-col items-center"
              style={{
                background: `linear-gradient(155deg, ${liveBrand.topBarBgHex} 0%, ${liveBrand.shellBgHex} 58%, ${liveBrand.accentDarkHex} 100%)`,
                borderColor: liveBrand.borderHex,
              }}
            >
              <div
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-56 h-56 rounded-full blur-3xl pointer-events-none opacity-35"
                style={{ background: liveBrand.accentHex }}
              />
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-semibold mb-3 text-center">
                <span style={{ color: liveBrand.accentLightHex }} className="uppercase tracking-widest font-bold leading-snug">
                  {displayNameEn} Champions
                </span>
                {isModActive && (
                  <>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <div className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center">
                      <BroadcastBadge country={effectiveCountry} competitionId={broadcastComp} isModActive={isModActive} tier={gameState.club.tier} />
                    </div>
                  </>
                )}
              </div>

              <div className="relative z-10 mb-3">
                <PrestigeTrophy
                  type={cupRun.id}
                  size={responsiveCelebrationTrophyHeight}
                  className="drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)] max-h-24 sm:max-h-none w-auto"
                />
              </div>

              <h2 className="relative z-10 text-2xl sm:text-3xl font-black text-white tracking-tight">
                {club.name} Lift the Trophy
              </h2>
              <p className="relative z-10 text-xs sm:text-sm text-white/80 max-w-sm mt-1.5 leading-relaxed">
                A historic triumph! {club.name} are crowned {displayNameEn} winners at {stadium?.name || 'Stadium'}.
              </p>
            </div>

            {cupRun.id === 'reg' && round === 'final' && (
              <div className="bg-emerald-50 text-emerald-800 font-semibold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-2 border border-emerald-200">
                <i className="fas fa-ticket-alt text-emerald-600 text-xs" aria-hidden="true" />
                <span>Qualified for the Domestic National Cup next season</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleNext}
              className={`px-10 py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all cursor-pointer shadow-sm active:scale-[0.98] ${theme.primaryBtnClass}`}
            >
              {cupRun.endRound === 'quarter' ? 'Continue to Winter Break' : 'Complete Season'}
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE 5: ELIMINATED                                                       */}
        {/* ========================================================================= */}
        {stage === 'eliminated' && (
          <div className="flex flex-col items-center text-center animate-in zoom-in duration-300 relative z-10 gap-4">
            <div
              className="w-full relative overflow-hidden rounded-2xl border px-5 py-5 text-white shadow-md flex flex-col items-center"
              style={{
                background: `linear-gradient(135deg, ${liveBrand.topBarBgHex} 0%, ${liveBrand.shellBgHex} 100%)`,
                borderColor: liveBrand.borderHex,
              }}
            >
              <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white/80 text-lg mb-3">
                <i className="fas fa-flag-checkered" aria-hidden="true" />
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: liveBrand.accentLightHex }}>
                {displayNameEn} · {round === 'quarter' ? 'Quarter-Final' : round === 'semi' ? 'Semi-Final' : 'Final'}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Cup Run Concluded
              </h2>
            </div>

            <div className="w-full bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-3.5 sm:p-4 text-center">
              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                Your campaign in the {displayNameEn} ends at the {round === 'quarter' ? 'Quarter-Final' : round === 'semi' ? 'Semi-Final' : 'Final'} stage. Your supporters will remember the fight.
              </p>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="w-full sm:w-auto sm:min-w-[220px] bg-[#18191F] hover:bg-[#2A2C35] text-white px-8 py-3 rounded-xl font-bold text-xs tracking-wide transition cursor-pointer shadow-sm active:scale-[0.98]"
            >
              {cupRun.endRound === 'quarter' ? 'Continue to Winter Break' : 'Complete Season'}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
