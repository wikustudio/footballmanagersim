import React, { useRef, useState, useEffect } from 'react';
import { exportElementToPngBlob } from '../utils/exportCardImage';
import confetti from 'canvas-confetti';
import { isRealModActiveFlag } from '../utils/safeStoragePolyfill';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Club, GameState, Language, WorldCupCampaignHistoryRecord } from '../types';
import { NATIONAL_TEAMS } from '../engine/internationalEngine';
import {
  getContinentalCupNames,
  getClubWorldCupName,
  getLeagueCupName,
  getSupercupDisplayName,
} from '../utils/regionHelpers';
import { getTrophyImage, getTrophyFilter } from '../utils/trophyHelpers';
import { 
  MAX_SEASONS,
  formatNum,
  getInitials,
  getMonogramHex,
  getOvrColor,
  getLeagueInfo,
  getDomesticCupInfo,
  calculateClubReputation,
  HISTORICAL_DIRECTORS,
  TOURNAMENT_LOGOS, 
  getMaxTier 
} from '../data/gameConstants';
import { ALL_CLUBS } from '../data/clubsData';
import { ClubLogo } from './ClubLogo';
import { CompetitionLogo } from './CompetitionLogo';
import { t as tr } from '../data/translations';
import { resolveHistoryClubDisplay } from '../utils/modSafeguards';
import {
  buildCareerTrophyAttribution,
  formatTrophyOriginTooltip,
} from '../utils/careerCardAttribution';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface CareerSummaryProps {
  state: GameState;
  lang: Language;
  clubsDb?: Club[];
  onReset: () => void;
  onContinueEndless?: () => void;
  onShowToast: (msg: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  onClose?: () => void;
  onShowLeaderboard?: () => void;
  globalHighscores?: { directorName?: string; managerName?: string; score: number }[];
  isModActive?: boolean;
  onOpenWorldCupHistory?: () => void;
}

type SummaryTab = 'card' | 'chart' | 'clubs' | 'leaderboard';

export const CareerSummary: React.FC<CareerSummaryProps> = ({
  globalHighscores,
  state,
  lang,
  clubsDb,
  onReset,
  onShowToast,
  onClose,
  onContinueEndless,
  onShowLeaderboard,
  isModActive,
  onOpenWorldCupHistory,
}) => {
  const t = (en: string, de?: string, _ignoredEs?: string) => tr(lang, en, de);
  const effectiveModActive = isModActive !== undefined
    ? isModActive
    : isRealModActiveFlag();
  const activeClubsDb = clubsDb && clubsDb.length > 0 ? clubsDb : ALL_CLUBS;
  const resolveCareerClub = (h: { clubId?: number; clubName?: string; country?: string; color?: string; logo?: string; fallbackLogo?: string }) =>
    resolveHistoryClubDisplay(
      {
        id: h.clubId,
        name: h.clubName || state.club.name || 'Club',
        country: h.country || state.club?.country,
        color: h.color,
        logo: h.logo,
        fallbackLogo: h.fallbackLogo,
      },
      effectiveModActive,
      clubsDb
    );
  const resolvedCurrentClub = resolveHistoryClubDisplay(
    {
      id: state.club.id,
      name: state.club.name,
      country: state.club.country,
      color: state.club.color,
      logo: state.club.logo,
      fallbackLogo: state.club.fallbackLogo,
    },
    effectiveModActive,
    clubsDb
  );
  const history = state.history || [];
  const attribution = buildCareerTrophyAttribution({
    history,
    supercupHistory: state.supercupHistory,
    trophyHistory: state.trophyHistory,
    currentClub: {
      id: state.club.id,
      name: state.club.name,
      country: state.club.country,
      tier: state.club.tier,
      baseOvr: state.club.baseOvr,
      color: state.club.color,
      logo: state.club.logo,
      fallbackLogo: state.club.fallbackLogo,
    },
    resolvedCurrentClub,
    resolveHistoryClub: resolveCareerClub,
  });
  const {
    clubStats,
    totalTrophyCounts,
    trophyOrigins,
    trophyWinningClubs,
    cardHeroClub,
    departedClubName,
    tierJourneyLabel,
    ovrJourneyLabel,
    clubsCount,
    verdictClubName,
    isMultiClubTrophies,
  } = attribution;
  const [activeTab, setActiveTab] = useState<SummaryTab>('card');
  const [cardFormat, setCardFormat] = useState<'feed' | 'story'>('feed');
  const [isDownloading, setIsDownloading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(true);
  const [aiError, setAiError] = useState<string | null>(null);

  // Top 3 Celebration Confetti
  useEffect(() => {
    if (globalHighscores && globalHighscores.length > 0) {
      const myScore = state.careerScore || 0;
      const allScores = [...globalHighscores.map(g => g.score), myScore].sort((a, b) => b - a);
      const myRank = allScores.indexOf(myScore) + 1;

      if (myRank <= 3) {
        const duration = 5 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 35, spread: 360, ticks: 80, zIndex: 999999 };
        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval = setInterval(function() {
          const timeLeft = animationEnd - Date.now();
          if (timeLeft <= 0) {
            return clearInterval(interval);
          }
          const particleCount = 70 * (timeLeft / duration);
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
          confetti({ ...defaults, particleCount, origin: { x: 0.5, y: 0.35 } });
        }, 300);
        
        return () => {
          clearInterval(interval);
          try { confetti.reset(); } catch { /* ignore */ }
        };
      }
    }
  }, [globalHighscores, state.careerScore]);

  // Fetch AI Career Summary or client-side fallback
  useEffect(() => {
    let isMounted = true;
    const fetchSummary = async () => {
      const resolvedManagerName = state.managerName || (lang === 'de' ? 'Der Manager' : 'The Manager');
      const uniqueHistoryClubs = Array.from(new Set((state.history?.map(h => resolveCareerClub(h).name) || []).filter(Boolean)));
      const safeManagedClubs = uniqueHistoryClubs.length > 0 ? uniqueHistoryClubs : [resolvedCurrentClub.name];
      try {
        const response = await fetch('/api/generate-career-summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            managerName: resolvedManagerName,
            directorName: resolvedManagerName,
            clubName: verdictClubName,
            managedClubs: safeManagedClubs,
            seasons: state.history?.length || 0,
            matches: state.totals?.matches || 0,
            wins: state.totals?.wins || 0,
            winPct: state.totals?.matches > 0 ? Math.round((state.totals.wins / state.totals.matches) * 100) : 0,
            trophies: state.totals?.trophies || 0,
            clTrophies: state.history?.reduce((acc, h) => acc + (h.trophiesThisYear?.cl || 0), 0) || 0,
            managerRep: Math.min(100, Math.max(0, Math.round(state.reputation || 50))),
            clubRep: Math.min(100, Math.max(1, calculateClubReputation(cardHeroClub.baseOvr, cardHeroClub.tier))),
            morale: Math.min(100, Math.max(0, state.club.morale ?? 100))
          })
        });
        
        const data = await response.json();
        if (!response.ok) {
           if (data.error === "GEMINI_API_KEY not configured") {
              throw new Error("KEY_MISSING");
           }
           throw new Error('API failed');
        }
        
        if (isMounted && data.text) {
          setAiSummary(data.text);
        }
      } catch (err: any) {
        if (isMounted) {
          const seasons = state.history?.length || 0;
          const trophies = state.totals?.trophies || 0;
          const matches = state.totals?.matches || 0;
          const wins = state.totals?.wins || 0;
          const winPct = matches > 0 ? Math.round((wins / matches) * 100) : 0;
          const clWon = state.history?.reduce((acc, h) => acc + (h.trophiesThisYear?.cl || 0), 0) || 0;
          const seasonWord = seasons === 1 ? 'season' : 'seasons';
          const trophyWord = trophies === 1 ? 'trophy' : 'trophies';
          const clWord = clWon === 1 ? 'European Cup' : 'European Cups';
          const clubsSnippet = safeManagedClubs.slice(0, 3).join(', ');
          const trophyClubLabel = isMultiClubTrophies
            ? trophyWinningClubs.slice(0, 3).map((c) => c.name).join(', ')
            : verdictClubName;

          let verdict = '';
          if (clWon >= 3 && winPct >= 58) {
            verdict = `${resolvedManagerName} built a generational dynasty: ${trophies} ${trophyWord}, ${clWon} ${clWord}, and a ${winPct}% win rate across ${seasons} ${seasonWord} with ${trophyClubLabel}.`;
          } else if (trophies >= 10 && winPct >= 58) {
            verdict = `${seasons === 1 ? 'One whirlwind season' : `${seasons} ruthless ${seasonWord}`}, ${trophies} ${trophyWord}, and a ${winPct}% win rate with ${trophyClubLabel}.`;
          } else if (seasons <= 3 && trophies === 0 && winPct < 45) {
            verdict = `${seasons} ${seasonWord}, zero silverware, and a rough ${winPct}% win rate at ${verdictClubName}. The board thanked ${resolvedManagerName} for the memories and changed the locks.`;
          } else if (seasons <= 3 && winPct >= 55) {
            verdict = `Short spell, sharp impact: ${seasons} ${seasonWord}, a ${winPct}% win rate, and ${trophies} ${trophyWord} with ${trophyClubLabel}. Left fans wanting an encore.`;
          } else if (trophies >= 8) {
            verdict = `Silverware followed ${resolvedManagerName} everywhere — ${trophies} ${trophyWord} across ${seasons} ${seasonWord} and ${clubsSnippet}.`;
          } else if (winPct >= 52) {
            verdict = `Sharp and consistent over ${seasons} ${seasonWord}: ${wins} wins (${winPct}%) and ${trophies} ${trophyWord} with ${trophyClubLabel}.`;
          } else if (trophies === 0) {
            verdict = `${seasons} ${seasonWord} across ${clubsSnippet} with pure touchline drama, a ${winPct}% win rate, and an empty cabinet.`;
          } else {
            verdict = `A hard-fought ${seasons}-season run through ${clubsSnippet}, with ${trophies} ${trophyWord} and a ${winPct}% win rate.`;
          }

          setAiSummary(verdict);
          setAiError(null);
        }
      } finally {
        if (isMounted) setIsAiLoading(false);
      }
    };
    
    fetchSummary();
    
    return () => {
      isMounted = false;
    };
  }, []);

  const cardRef = useRef<HTMLDivElement>(null);

  const matches = state.totals?.matches || 0;
  const wins = state.totals?.wins || 0;
  const winPct = matches > 0 ? Math.round((wins / matches) * 100) : 0;
  const totalTrophies = state.totals?.trophies || 0;

  const managerReputation = Math.min(100, Math.max(0, Math.round(state.reputation || 50)));
  const clubReputation = Math.min(100, Math.max(1, calculateClubReputation(cardHeroClub.baseOvr, cardHeroClub.tier)));

  const finalCountry = cardHeroClub.country || state.club.country || 'GER';
  const clCountry = trophyOrigins.cl.primaryCountry || finalCountry;
  const elCountry = trophyOrigins.el.primaryCountry || finalCountry;
  const eclCountry = trophyOrigins.ecl.primaryCountry || finalCountry;
  const blCountry = trophyOrigins.bl.primaryCountry || finalCountry;
  const dfbCountry = trophyOrigins.dfb.primaryCountry || finalCountry;
  const eflCountry = trophyOrigins.efl.primaryCountry || finalCountry;
  const supercupCountry = trophyOrigins.supercup.primaryCountry || finalCountry;
  const regCountry = trophyOrigins.reg.primaryCountry || finalCountry;
  const clTitle = getContinentalCupNames(clCountry, effectiveModActive).cl;
  const elTitle = getContinentalCupNames(elCountry, effectiveModActive).el;
  const eclTitle = getContinentalCupNames(eclCountry, effectiveModActive).ecl;
  const wcTitle = effectiveModActive ? 'FIFA World Cup Champion' : 'World Cup Champion';
  const cwcTitle = getClubWorldCupName(effectiveModActive);
  const finalLeagueTitle = getLeagueInfo(1, blCountry).name || t('League Titles', 'Liga-Titel');
  const dfbOriginClub = trophyOrigins.dfb.clubs[0];
  const finalCupTitle =
    getDomesticCupInfo(dfbCountry, 1, dfbOriginClub?.name || cardHeroClub.name, dfbOriginClub?.clubId ?? cardHeroClub.id).name ||
    t('Domestic Trophies', 'Nationale Pokale');
  const finalLeagueCupTitle = getLeagueCupName(eflCountry, effectiveModActive);
  const finalSupercupTitle = getSupercupDisplayName(supercupCountry, effectiveModActive);
  const regOriginClub = trophyOrigins.reg.clubs[0];
  const finalRegTitle =
    getDomesticCupInfo(regCountry, 4, regOriginClub?.name || cardHeroClub.name, regOriginClub?.clubId ?? cardHeroClub.id).name ||
    'Regional Cup';

  // Aggregate National Team (World Cup) participation stats
  interface NationalTeamTenureStats {
    name: string;
    code?: string;
    flag: string;
    color: string;
    years: number[];
    matches: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    trophiesCount: number;
    bestFinish: string;
    campaigns: WorldCupCampaignHistoryRecord[];
  }

  const nationalStats: Record<string, NationalTeamTenureStats> = {};
  const rawCampaigns: WorldCupCampaignHistoryRecord[] = Array.isArray(state.worldCupCampaigns) ? state.worldCupCampaigns : [];

  rawCampaigns.forEach((camp) => {
    const teamName = camp.teamName || 'National Team';
    const ntMeta = NATIONAL_TEAMS.find(
      (nt) => nt.name.toLowerCase() === teamName.toLowerCase() || nt.code === teamName
    );
    const resolvedName = ntMeta?.name || teamName;

    if (!nationalStats[resolvedName]) {
      nationalStats[resolvedName] = {
        name: resolvedName,
        code: ntMeta?.code,
        flag: camp.teamFlag || ntMeta?.flag || '🌍',
        color: ntMeta?.color || '#3b82f6',
        years: [],
        matches: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        trophiesCount: 0,
        bestFinish: camp.bestFinish || 'Participant',
        campaigns: []
      };
    }

    const stat = nationalStats[resolvedName];
    stat.campaigns.push(camp);
    if (!stat.years.includes(camp.year)) stat.years.push(camp.year);
    stat.matches += camp.matchesPlayed || 0;
    stat.wins += camp.matchesWon || 0;
    stat.draws += camp.matchesDrawn || 0;
    stat.losses += camp.matchesLost || 0;
    stat.goalsFor += camp.goalsFor || 0;
    stat.goalsAgainst += camp.goalsAgainst || 0;
    if (camp.wonTrophy || (camp.bestFinish && camp.bestFinish.toLowerCase().includes('champ'))) {
      stat.trophiesCount += 1;
    }

    const finishRank = (f: string): number => {
      const lower = (f || '').toLowerCase();
      if (lower.includes('champ') || lower.includes('winner') || lower.includes('meister')) return 6;
      if (lower.includes('final') && !lower.includes('semi') && !lower.includes('quarter')) return 5;
      if (lower.includes('semi')) return 4;
      if (lower.includes('quarter')) return 3;
      if (lower.includes('16') || lower.includes('achtel')) return 2;
      return 1;
    };

    if (finishRank(camp.bestFinish) > finishRank(stat.bestFinish)) {
      stat.bestFinish = camp.bestFinish;
    }
  });

  if (
    Object.keys(nationalStats).length === 0 &&
    ((state.worldCupMatchesPlayed || 0) > 0 ||
      (state.worldCupTournamentsPlayed || 0) > 0 ||
      (state.worldCupTrophies || 0) > 0 ||
      (state.internationalTrophies || 0) > 0 ||
      (totalTrophyCounts.wc || 0) > 0)
  ) {
    const teamName =
      state.worldCupLastTeam ||
      (state.club?.country ? (NATIONAL_TEAMS.find((nt) => nt.code === state.club.country)?.name || 'National Team') : 'National Team');
    const ntMeta = NATIONAL_TEAMS.find(
      (nt) => nt.name.toLowerCase() === teamName.toLowerCase() || nt.code === teamName
    );
    const resolvedName = ntMeta?.name || teamName;
    const won =
      (state.worldCupTrophies || 0) > 0 ||
      (state.internationalTrophies || 0) > 0 ||
      (totalTrophyCounts.wc || 0) > 0;
    nationalStats[resolvedName] = {
      name: resolvedName,
      code: ntMeta?.code,
      flag: ntMeta?.flag || '🌍',
      color: ntMeta?.color || '#3b82f6',
      years: [2026],
      matches: state.worldCupMatchesPlayed || (won ? 7 : 4),
      wins: state.worldCupMatchesWon || (won ? 6 : 2),
      draws: state.worldCupMatchesDrawn || 0,
      losses: state.worldCupMatchesLost || (won ? 1 : 2),
      goalsFor: state.worldCupGoalsFor || (won ? 14 : 6),
      goalsAgainst: state.worldCupGoalsAgainst || (won ? 5 : 5),
      trophiesCount: Math.max(state.worldCupTrophies || 0, state.internationalTrophies || 0, totalTrophyCounts.wc || 0, won ? 1 : 0),
      bestFinish: state.worldCupBestFinish || (won ? 'Champion' : 'World Cup Participant'),
      campaigns: []
    };
  }

  const sortedYears = history.map((h) => h.year).filter((y): y is number => typeof y === 'number' && y > 0).sort((a, b) => a - b);
  const careerSpanLabel =
    sortedYears.length >= 2 && sortedYears[0] !== sortedYears[sortedYears.length - 1]
      ? `${sortedYears[0]}–${sortedYears[sortedYears.length - 1]}`
      : sortedYears.length === 1
      ? `${sortedYears[0]}`
      : `${state.year || 2026}`;
  const startTier = history.length > 0 ? (history[0]?.tier || cardHeroClub.tier) : cardHeroClub.tier;
  const endTier = departedClubName ? (history[history.length - 1]?.tier || cardHeroClub.tier) : state.club.tier;
  const hasWorldCup = totalTrophyCounts.wc > 0 || (state.internationalTrophies || 0) > 0;

  const careerArchetype = (() => {
    if (totalTrophyCounts.cl >= 3 && winPct >= 58) return { label: 'Dynasty Builder', icon: 'fa-crown', tone: 'text-amber-300 border-amber-400/40 bg-amber-500/15' };
    if (hasWorldCup) return { label: 'World Champion', icon: 'fa-earth-americas', tone: 'text-amber-300 border-amber-400/40 bg-amber-500/15' };
    if (startTier >= 3 && endTier === 1) return { label: 'Lower-League Alchemist', icon: 'fa-arrow-trend-up', tone: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' };
    if (totalTrophies >= 10) return { label: 'Trophy Magnet', icon: 'fa-trophy', tone: 'text-amber-300 border-amber-400/40 bg-amber-500/15' };
    if (clubsCount >= 4) return { label: 'Journeyman Boss', icon: 'fa-compass', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' };
    if (history.length >= 10 && clubsCount === 1) return { label: 'Club Icon', icon: 'fa-shield-halved', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' };
    if (winPct >= 60) return { label: 'The Tactician', icon: 'fa-chess-king', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' };
    if (winPct < 42 && totalTrophies === 0) return { label: 'Touchline Survivor', icon: 'fa-fire', tone: 'text-rose-300 border-rose-400/40 bg-rose-500/15' };
    if (history.length <= 3) return { label: 'Rising Director', icon: 'fa-bolt', tone: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' };
    return { label: 'Sporting Director', icon: 'fa-star', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' };
  })();

  const buildShareCaption = () => {
    const sWord = history.length === 1 ? 'season' : 'seasons';
    const tWord = totalTrophies === 1 ? 'trophy' : 'trophies';
    const scoreStr = (state.careerScore || 0).toLocaleString();
    const journeyPart = startTier !== endTier ? ` (${tierJourneyLabel})` : '';
    const clubLabel = isMultiClubTrophies
      ? trophyWinningClubs.slice(0, 3).map((c) => c.name).join(', ')
      : verdictClubName;
    const prep = isMultiClubTrophies ? 'across' : 'at';
    return `${careerArchetype.label} ${prep} ${clubLabel}${journeyPart}: ${totalTrophies} ${tWord}, ${winPct}% win rate across ${history.length} ${sWord} — Score: ${scoreStr}. Can you beat it? https://footballmanagersim.com`;
  };

  const copyShareCaption = async () => {
    const caption = buildShareCaption();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(caption);
      } else {
        const ta = document.createElement('textarea');
        ta.value = caption;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onShowToast(t('Share caption copied!', 'Teilen-Text kopiert!'), 'success');
    } catch {
      onShowToast(t('Could not copy caption', 'Text konnte nicht kopiert werden'), 'error');
    }
  };

  const shareCard = async () => {
    if (!cardRef.current || isDownloading) return;
    setIsDownloading(true);
    
    try {
      const blob = await exportElementToPngBlob(cardRef.current, {
        backgroundColor: '#111318',
      });
      if (!blob) throw new Error('Failed to create image blob');
      
      const slug = cardHeroClub.name.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'club';
      const filename = `football-manager-sim-${slug}-${cardFormat}.png`;
      const file = new File([blob], filename, { type: 'image/png' });
      const text = buildShareCaption();
      
      const fallbackDownload = () => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 100);
        onShowToast(t('Director card downloaded!', 'Direktor-Karte heruntergeladen!'), 'success');
      };

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: `${cardHeroClub.name} — Football Manager Sim`,
            text: text,
            files: [file]
          });
        } catch (shareErr) {
          console.warn('Share API failed, falling back to download', shareErr);
          fallbackDownload();
        }
      } else {
        fallbackDownload();
      }
    } catch (err: any) {
      if (err.name !== 'AbortError' && !err?.message?.toLowerCase().includes('cancel')) {
        console.warn('Share failed', err);
        onShowToast(t('Failed to export image', 'Bildexport fehlgeschlagen'), 'error');
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const countriesUsed = React.useMemo(() => {
    const set = new Set<string>();
    history.forEach((h) => {
      if (h.country) set.add(h.country);
    });
    if (state.club?.country) set.add(state.club.country);
    return Array.from(set);
  }, [history, state.club?.country]);

  const hasChangedCountry = countriesUsed.length > 1;
  const singleCountry = countriesUsed[0] || state.club?.country || 'GER';

  const historyTiers = history.map((h: any) => h.tier || 1);
  const minHistoryTier = historyTiers.length > 0 ? Math.min(...historyTiers) : 1;
  const maxHistoryTier = historyTiers.length > 0 ? Math.max(...historyTiers) : 1;
  const totalTierSpan = Math.max(1, maxHistoryTier - minHistoryTier + 1);

  // Stratified positional hierarchy:
  // Tier 1: ranks 1..20
  // Tier 2: ranks 21..40 (21 = 1st in Tier 2)
  // Tier 3: ranks 41..60 (41 = 1st in Tier 3)
  const getStratifiedPos = (h: any) => {
    const tier = Math.max(1, h.tier || 1);
    const pos = Math.max(1, Math.min(20, h.pos || 1));
    return ((tier - 1) * 20) + pos;
  };

  const chartData = {
    labels: history.map((h) => h.year),
    datasets: [
      {
        label: t('Position', 'Platzierung'),
        data: history.map((h) => getStratifiedPos(h)),
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.08)',
        borderWidth: 2.5,
        fill: true,
        tension: 0.25,
        pointBackgroundColor: history.map((h) => {
          if (h.pos === 1) return '#d97706'; // Gold star for champions
          if ((h.tier || 1) === 1) return '#0284c7'; // Sky blue for top flight
          if ((h.tier || 1) === 2) return '#059669'; // Emerald for tier 2
          return '#9333ea'; // Purple for tier 3+
        }),
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: history.map((h) => (h.pos === 1 ? 6 : 4.5)),
        pointHoverRadius: 7,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#18191F',
        titleColor: '#ffffff',
        bodyColor: '#e5e7eb',
        borderColor: '#2A2C35',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
        callbacks: {
          title: (items: any) => {
            const h = history[items[0].dataIndex];
            return h ? `${h.year} Season · ${resolveCareerClub(h).name}` : '';
          },
          label: (context: any) => {
            const h = history[context.dataIndex];
            if (!h) return '';
            const tier = h.tier || 1;
            const country = h.country || singleCountry;
            const leagueInfo = getLeagueInfo(tier, country);
            const leagueName = leagueInfo?.name || `Tier ${tier}`;
            let statusSuffix = '';
            if (h.pos === 1) {
              statusSuffix = tier === 1 ? ' · League Champions 🏆' : ' · Tier Champions & Promoted 🏆';
            } else if (tier > 1 && h.pos <= 2) {
              statusSuffix = ' · Promoted ⬆';
            } else if (tier === 1 && h.pos <= 4) {
              statusSuffix = ' · Continental Cup Qualified ★';
            }
            return [
              `Division: ${leagueName} (Tier ${tier})`,
              `Finish: ${h.pos}. Place${statusSuffix}`,
              h.gf !== undefined && h.ga !== undefined ? `Record: ${h.gf} GF · ${h.ga} GA` : ''
            ].filter(Boolean);
          },
        },
      },
    },
    scales: {
      y: {
        type: 'linear' as const,
        position: 'left' as const,
        display: true,
        reverse: true,
        min: Math.max(1, ((minHistoryTier - 1) * 20) + 1),
        max: Math.max(maxHistoryTier * 20, 20),
        afterBuildTicks: (axis: any) => {
          axis.ticks = [];
          for (let t = minHistoryTier; t <= maxHistoryTier; t++) {
             axis.ticks.push({ value: (t - 1) * 20 + 1 }); // 1st place mark
             if (totalTierSpan <= 5) {
               axis.ticks.push({ value: (t - 1) * 20 + 10 }); // 10th place mark
             }
             if (totalTierSpan <= 3) {
               axis.ticks.push({ value: (t - 1) * 20 + 20 }); // 20th place mark
             }
          }
        },
        ticks: {
          color: '#4B5563',
          font: { weight: 600 as const, size: 10 },
          callback: (value: any) => {
            const val = Number(value);
            const tier = Math.floor((val - 1) / 20) + 1;
            const posInTier = ((val - 1) % 20) + 1;
            const leagueInfo = getLeagueInfo(tier, singleCountry);
            const tierTag = hasChangedCountry ? `T${tier}` : (leagueInfo?.tag || `T${tier}`);
            
            if (posInTier === 1) return `${tierTag}: 1st 🏆`;
            if (posInTier === 10) return `${tierTag}: 10th`;
            if (posInTier === 20) return `${tierTag}: 20th`;
            return null;
          },
        },
        grid: {
          color: (context: any) => {
            if (!context.tick) return 'rgba(24, 25, 31, 0.06)';
            const val = context.tick.value;
            if (val === 1 || val % 20 === 1) return 'rgba(217, 119, 6, 0.25)'; // Gold line for 1st
            if (val % 20 === 0) return 'rgba(225, 29, 72, 0.20)'; // Red line for bottom
            return 'rgba(24, 25, 31, 0.06)';
          },
        },
      },
      yRight: {
        type: 'linear' as const,
        position: 'right' as const,
        display: true,
        reverse: true,
        min: Math.max(1, ((minHistoryTier - 1) * 20) + 1),
        max: Math.max(maxHistoryTier * 20, 20),
        afterBuildTicks: (axis: any) => {
          axis.ticks = [];
          for (let t = minHistoryTier; t <= maxHistoryTier; t++) {
             // Center label explicitly in the middle of each tier's bracket
             axis.ticks.push({ value: (t - 1) * 20 + 10 }); 
          }
        },
        ticks: {
          color: '#6B7280',
          font: { weight: 600 as const, size: 10 },
          callback: (value: any) => {
            const val = Number(value);
            const tier = Math.floor((val - 1) / 20) + 1;
            const posInTier = ((val - 1) % 20) + 1;
            if (posInTier === 10) return `Tier ${tier}`;
            return null;
          },
        },
        grid: {
          drawOnChartArea: false, // Prevent duplicate horizontal grid lines across the chart
        }
      },
      x: {
        ticks: { color: '#6B7280', font: { size: 10 } },
        grid: { color: 'rgba(24, 25, 31, 0.06)' },
      },
    },
  };

  const bestFinish = React.useMemo(() => {
    if (!history.length) return null;
    let best = history[0];
    for (const h of history) {
      if ((h.tier || 1) < (best.tier || 1) || ((h.tier || 1) === (best.tier || 1) && (h.pos || 99) < (best.pos || 99))) {
        best = h;
      }
    }
    return best;
  }, [history]);

  const stadiumMetrics = React.useMemo(() => {
    if (!history.length) return null;
    let peakAtt = 0;
    let peakAttSeason: any = null;
    let peakCap = state.club.stadium || 0;
    let totalCrowd = 0;
    let totalUtil = 0;

    for (const h of history) {
      const att = h.att || 0;
      totalCrowd += (att * 17);
      totalUtil += (h.util || 0);
      if (att > peakAtt) {
        peakAtt = att;
        peakAttSeason = h;
      }
      const cap = (h as any).stadiumCapacity || 0;
      if (cap > peakCap) {
        peakCap = cap;
      }
    }

    const avgUtil = history.length ? Math.round(totalUtil / history.length) : 0;
    return {
      peakAtt,
      peakAttSeason,
      peakCap,
      totalCrowd: (state.totals?.att && state.totals.att > totalCrowd) ? state.totals.att : totalCrowd,
      avgUtil,
    };
  }, [history, state.totals?.att, state.club.stadium]);

  return (
    <div className={onClose ? "fixed inset-0 z-[60] bg-[#18191F]/45 flex justify-center overflow-y-auto overscroll-contain backdrop-blur-sm p-2.5 sm:p-6 text-[#18191F] animate-in fade-in duration-100" : "w-full text-[#18191F]"} role={onClose ? "dialog" : undefined} aria-modal={onClose ? true : undefined}>
      <div className={`max-w-4xl mx-auto px-3 sm:px-6 pb-14 sm:pb-20 w-full relative ${onClose ? 'mt-2 sm:mt-4 bg-white rounded-[24px] sm:rounded-[32px] border border-[#E6E3DC] shadow-[0_24px_64px_rgba(24,25,31,0.18)] pt-12 sm:pt-8 my-auto' : 'mt-4 px-2 sm:px-4 pb-20'}`}>
        
        {/* Close Button */}
        {onClose && (
          <button 
            aria-label="Close modal" 
            onClick={onClose} 
            className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 bg-[#FAF9F6] hover:bg-[#EFECE4] active:scale-95 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#4B5563] hover:text-[#18191F] border border-[#E6E3DC] z-10 shadow-sm transition cursor-pointer"
          >
            <i className="fas fa-times text-sm"></i>
          </button>
        )}

        {/* Top Header Banner */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-sky-50 border border-sky-200 text-sky-700 text-xs font-semibold px-3 py-1 rounded-lg tracking-wide uppercase mb-3">
            <i className="fas fa-award text-xs text-sky-600"></i>
            <span>{t('Career Completed', 'Karriere Abgeschlossen')}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#18191F] tracking-tight">
            {(state.managerName || (lang === 'de' ? 'Der Manager' : 'The Manager'))}
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-2 font-medium flex items-center justify-center gap-2 flex-wrap">
            <span className="tabular-nums font-semibold text-[#18191F]">{history.length}</span> {t('Seasons as Director', 'Saisons als Direktor')}
            <span className="text-[#C7C4BC]">•</span>
            <span className="tabular-nums font-semibold text-[#18191F]">{wins}</span> {t('Wins', 'Siege')}
            <span className="text-[#C7C4BC]">•</span>
            <span className="tabular-nums font-semibold text-[#18191F]">{totalTrophies}</span> {t('Trophies', 'Titel')}
          </p>
        </div>

        {/* Segmented Control */}
        <div className="flex bg-[#EFECE4] p-1 rounded-2xl border border-[#E6E3DC] mb-8 gap-1 max-w-xl mx-auto shadow-sm overflow-x-auto">
          <button
            onClick={() => setActiveTab('card')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'card'
                ? 'bg-[#18191F] text-white shadow-sm'
                : 'text-[#4B5563] hover:text-[#18191F] hover:bg-white/70'
            }`}
          >
            <i className={`fas fa-id-card text-xs ${activeTab === 'card' ? 'text-sky-300' : 'text-sky-700'}`}></i>
            <span>{t('Director Card', 'Direktor-Karte')}</span>
          </button>
          
          <button
            onClick={() => setActiveTab('chart')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'chart'
                ? 'bg-[#18191F] text-white shadow-sm'
                : 'text-[#4B5563] hover:text-[#18191F] hover:bg-white/70'
            }`}
          >
            <i className={`fas fa-chart-line text-xs ${activeTab === 'chart' ? 'text-sky-300' : 'text-sky-700'}`}></i>
            <span>{t('Progression', 'Verlauf')}</span>
          </button>

          <button
            onClick={() => setActiveTab('clubs')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'clubs'
                ? 'bg-[#18191F] text-white shadow-sm'
                : 'text-[#4B5563] hover:text-[#18191F] hover:bg-white/70'
            }`}
          >
            <i className={`fas fa-shield-halved text-xs ${activeTab === 'clubs' ? 'text-sky-300' : 'text-sky-700'}`}></i>
            <span>{t('Clubs', 'Vereine')}</span>
          </button>

          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'leaderboard'
                ? 'bg-[#18191F] text-white shadow-sm'
                : 'text-[#4B5563] hover:text-[#18191F] hover:bg-white/70'
            }`}
          >
            <i className={`fas fa-crown text-xs ${activeTab === 'leaderboard' ? 'text-amber-300' : 'text-amber-600'}`}></i>
            <span>{t('Hall of Fame', 'Rangliste')}</span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* Tab 1: Director Share Card & Legacy */}
        {/* ========================================================================= */}
        {activeTab === 'card' && (
          <div className="flex flex-col items-center w-full max-w-[460px] mx-auto mb-8 animate-fadeIn">
            {/* Compact Social Format Switcher */}
            <div className="flex items-center gap-1 bg-[#EFECE4] border border-[#E6E3DC] p-1 rounded-xl mb-4">
              <button
                type="button"
                onClick={() => setCardFormat('feed')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  cardFormat === 'feed'
                    ? 'bg-[#18191F] text-white shadow-xs'
                    : 'text-[#4B5563] hover:text-[#18191F]'
                }`}
              >
                <i className="fas fa-square text-[10px]"></i>
                <span>Feed (4:5)</span>
              </button>
              <button
                type="button"
                onClick={() => setCardFormat('story')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  cardFormat === 'story'
                    ? 'bg-[#18191F] text-white shadow-xs'
                    : 'text-[#4B5563] hover:text-[#18191F]'
                }`}
              >
                <i className="fas fa-mobile-screen text-[10px]"></i>
                <span>Story (9:16)</span>
              </button>
            </div>

            <div className="w-full flex flex-col">
              <div
                ref={cardRef}
                id="marketing-share-card"
                className={`bg-gradient-to-b from-[#1A1F2B] via-[#111318] to-[#0B0D11] border border-white/15 rounded-[28px] shadow-[0_24px_60px_rgba(0,0,0,0.35)] flex flex-col justify-between relative overflow-hidden w-full text-white ${
                  cardFormat === 'story'
                    ? 'p-6 sm:p-7 min-h-[720px]'
                    : 'p-5 sm:p-6 min-h-[520px]'
                }`}
              >
                {/* Top Metallic Accent Strip */}
                <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-400 via-sky-400 to-emerald-400" />
                {/* Subtle Editorial Radial Glow */}
                <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full bg-sky-500/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 right-0 w-[260px] h-[180px] rounded-full bg-amber-500/10 blur-3xl" />

                {/* Top Brand Bar */}
                <div className="relative z-10 flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src="/icon-192.png"
                      alt="Football Manager Sim"
                      className="w-6 h-6 rounded-md object-contain bg-white/10 shrink-0"
                    />
                    <span className="text-[10px] font-black tracking-[0.14em] uppercase text-white/90 truncate">
                      Football Manager Sim
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold tracking-wider uppercase text-white/65 tabular-nums">
                      {careerSpanLabel}
                    </span>
                    <span className="text-[9px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded bg-white/10 text-white/85 border border-white/15">
                      {finalCountry}
                    </span>
                  </div>
                </div>

                {/* Hero Identity Block */}
                <div className={`relative z-10 flex flex-col items-center text-center ${cardFormat === 'story' ? 'my-6' : 'my-3.5'}`}>
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-[0.14em] mb-3 ${careerArchetype.tone}`}>
                    <i className={`fas ${careerArchetype.icon} text-[9px]`}></i>
                    <span>{careerArchetype.label}</span>
                  </div>

                  <div className="flex items-center justify-center gap-3.5 w-full max-w-[380px]">
                    <div className={`${cardFormat === 'story' ? 'w-20 h-20' : 'w-16 h-16'} rounded-2xl bg-white border border-white/25 p-2 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center justify-center shrink-0`}>
                      <ClubLogo
                        name={cardHeroClub.name}
                        id={cardHeroClub.id}
                        color={cardHeroClub.color}
                        logo={cardHeroClub.logo}
                        fallbackLogo={cardHeroClub.fallbackLogo}
                        isModActive={effectiveModActive}
                        className="w-full h-full object-contain"
                        fallbackClassName="w-full h-full text-xl rounded-xl flex items-center justify-center font-black text-white shrink-0"
                      />
                    </div>
                    <div className="text-left min-w-0 flex-1">
                      <h2 className={`${cardFormat === 'story' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'} font-black text-white leading-tight tracking-tight truncate`}>
                        {(state.managerName || (lang === 'de' ? 'Der Manager' : 'The Manager'))}
                      </h2>
                      <div className="text-sm font-bold text-white/85 truncate mt-0.5">
                        {cardHeroClub.name}
                      </div>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold text-white/65">
                        <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 text-emerald-300 tabular-nums">
                          {tierJourneyLabel}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 text-sky-300 tabular-nums">
                          {ovrJourneyLabel}
                        </span>
                        {clubsCount > 1 && (
                          <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 text-white/75 tabular-nums">
                            {clubsCount} Clubs
                          </span>
                        )}
                        {departedClubName && (
                          <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 text-amber-200/90 truncate max-w-[190px]" title={`Resigned at ${departedClubName} (0 seasons)`}>
                            {t('Left at', 'Abgang bei')} {departedClubName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* High-Impact 4-Stat Brag Grid */}
                <div className="relative z-10 grid grid-cols-4 gap-2 my-2">
                  <div className="bg-white/[0.06] border border-amber-400/30 rounded-2xl py-2.5 px-1.5 text-center">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-amber-300/85">
                      {t('Trophies', 'Titel')}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-amber-300 tabular-nums leading-tight mt-0.5">
                      {totalTrophies}
                    </div>
                  </div>

                  <div className="bg-white/[0.06] border border-white/12 rounded-2xl py-2.5 px-1.5 text-center">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-white/60">
                      Win %
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-sky-300 tabular-nums leading-tight mt-0.5">
                      {winPct}%
                    </div>
                  </div>

                  <div className="bg-white/[0.06] border border-white/12 rounded-2xl py-2.5 px-1.5 text-center">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-white/60">
                      {t('Seasons', 'Saisons')}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tabular-nums leading-tight mt-0.5">
                      {history.length}
                    </div>
                  </div>

                  <div className="bg-white/[0.06] border border-emerald-400/25 rounded-2xl py-2.5 px-1.5 text-center">
                    <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-emerald-300/85">
                      {t('Score', 'Punkte')}
                    </div>
                    <div className="text-lg sm:text-xl font-black text-emerald-300 tabular-nums leading-tight mt-1">
                      {(state.careerScore || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Trophy Cabinet Showcase (Protected White Plates for Official Emblems) */}
                <div className={`relative z-10 bg-white/[0.05] rounded-2xl border border-white/12 px-3.5 ${cardFormat === 'story' ? 'py-4 my-3' : 'py-3 my-2'} flex flex-col gap-2.5 w-full`}>
                  <div className="flex items-center justify-between text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <i className="fas fa-trophy text-[9px]"></i>
                      <span>{t('Silverware Cabinet', 'Trophäenschrank')}</span>
                    </span>
                    <span className="text-white/65 tabular-nums">{wins}W / {matches}M</span>
                  </div>

                  {totalTrophies === 0 ? (
                    <div className="text-center text-xs text-white/55 italic py-2">{t('No silverware won', 'Keine Titel gewonnen')}</div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {(totalTrophyCounts.wc > 0 || (state.internationalTrophies || 0) > 0) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenWorldCupHistory?.();
                          }}
                          className="relative cursor-pointer group hover:scale-105 transition-transform"
                          title={`${wcTitle} (Click to view World Cup Archive)`}
                        >
                          <div className={`${effectiveModActive ? 'w-16 px-1.5' : 'w-10 p-1'} h-10 rounded-xl bg-white border border-amber-300 flex items-center justify-center shadow-sm z-10`}>
                            <CompetitionLogo
                              kind="world_cup"
                              competitionId="wc"
                              country={finalCountry}
                              isModActive={effectiveModActive}
                              alt={effectiveModActive ? 'FIFA World Cup' : 'World Cup'}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {Math.max(totalTrophyCounts.wc, state.internationalTrophies || 0) > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{Math.max(totalTrophyCounts.wc, state.internationalTrophies || 0)}
                            </span>
                          )}
                        </button>
                      )}

                      {totalTrophyCounts.cl > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(clTitle, trophyOrigins.cl)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-white/30 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="continental"
                              competitionId="cl"
                              country={clCountry}
                              isModActive={effectiveModActive}
                              alt={clTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.cl > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.cl}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.el > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(elTitle, trophyOrigins.el)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-amber-300/70 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="continental"
                              competitionId="el"
                              country={elCountry}
                              isModActive={effectiveModActive}
                              alt={elTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.el > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.el}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.ecl > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(eclTitle, trophyOrigins.ecl)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-emerald-300/70 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="continental"
                              competitionId="ecl"
                              country={eclCountry}
                              isModActive={effectiveModActive}
                              alt={eclTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.ecl > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.ecl}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.cwc > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(cwcTitle, trophyOrigins.cwc)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-sky-300/70 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="continental"
                              competitionId="cwc"
                              country={trophyOrigins.cwc.primaryCountry || finalCountry}
                              isModActive={effectiveModActive}
                              alt={cwcTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.cwc > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.cwc}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.bl > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(finalLeagueTitle, trophyOrigins.bl)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-white/30 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="league"
                              country={blCountry}
                              tier={1}
                              isModActive={effectiveModActive}
                              alt={finalLeagueTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.bl > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.bl}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.dfb > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(finalCupTitle, trophyOrigins.dfb)}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-white/30 flex items-center justify-center shadow-sm z-10 p-1">
                            <CompetitionLogo
                              kind="cup"
                              competitionId="dfb"
                              country={dfbCountry}
                              tier={1}
                              isModActive={effectiveModActive}
                              alt={finalCupTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.dfb > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.dfb}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.efl > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(finalLeagueCupTitle, trophyOrigins.efl)}>
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-center z-10">
                            <i className="fas fa-award text-emerald-700 text-sm"></i>
                          </div>
                          {totalTrophyCounts.efl > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.efl}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.supercup > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(finalSupercupTitle, trophyOrigins.supercup)}>
                          <div className="w-9 h-9 rounded-xl bg-white border border-amber-300 flex items-center justify-center shadow-xs z-10 p-1">
                            <CompetitionLogo
                              kind="supercup"
                              country={supercupCountry}
                              isModActive={effectiveModActive}
                              alt={finalSupercupTitle}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          {totalTrophyCounts.supercup > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.supercup}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.lower > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip('Lower League Title', trophyOrigins.lower)}>
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center z-10">
                            <i className="fas fa-medal text-slate-700 text-sm"></i>
                          </div>
                          {totalTrophyCounts.lower > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.lower}
                            </span>
                          )}
                        </div>
                      )}

                      {totalTrophyCounts.reg > 0 && (
                        <div className="relative" title={formatTrophyOriginTooltip(finalRegTitle, trophyOrigins.reg)}>
                          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-center z-10">
                            <i className="fas fa-shield-halved text-amber-700 text-sm"></i>
                          </div>
                          {totalTrophyCounts.reg > 1 && (
                            <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-[#111318] text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs z-20 tabular-nums">
                              ×{totalTrophyCounts.reg}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {trophyWinningClubs.length > 0 && (isMultiClubTrophies || departedClubName || trophyWinningClubs[0].name !== cardHeroClub.name) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-2 border-t border-white/10 text-[9.5px] font-semibold text-white/75">
                      {isMultiClubTrophies ? (
                        trophyWinningClubs.map((wc) => (
                          <span key={`won-${wc.name}`} className="tabular-nums">
                            {wc.name} <span className="text-amber-300 font-bold">×{wc.totalTrophies}</span>
                          </span>
                        ))
                      ) : (
                        <span>
                          {t('Won with', 'Gewonnen mit')} <span className="text-amber-200 font-bold">{trophyWinningClubs[0].name}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Extra Story Mode Highlight Row */}
                {cardFormat === 'story' && (
                  <div className="relative z-10 grid grid-cols-2 gap-2 my-2">
                    <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-center">
                      <div className="text-[8.5px] font-bold uppercase tracking-wider text-white/55">
                        {t('Director Rep', 'Direktor-Ansehen')}
                      </div>
                      <div className="text-sm font-black text-sky-300 tabular-nums mt-0.5">
                        {managerReputation}/100
                      </div>
                    </div>
                    <div className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-center">
                      <div className="text-[8.5px] font-bold uppercase tracking-wider text-white/55">
                        {t('Club Rep', 'Vereins-Ansehen')}
                      </div>
                      <div className="text-sm font-black text-purple-300 tabular-nums mt-0.5">
                        {clubReputation}/100
                      </div>
                    </div>
                  </div>
                )}

                {/* Punchy Verdict Quote */}
                <div className="relative z-10 w-full bg-white/[0.05] rounded-2xl px-3.5 py-3 my-1.5 border border-white/10 border-l-2 border-l-amber-400">
                  <div className="text-[11.5px] sm:text-xs text-white/90 leading-snug font-medium">
                    {isAiLoading ? (
                      <div className="flex items-center gap-2 text-white/55">
                        <i className="fas fa-circle-notch fa-spin text-[10px] text-amber-300"></i>
                        <span>Writing final verdict...</span>
                      </div>
                    ) : aiError ? (
                      <span>{`${history.length} ${history.length === 1 ? 'season' : 'seasons'}, ${totalTrophies} ${totalTrophies === 1 ? 'trophy' : 'trophies'}, and a ${winPct}% win rate${isMultiClubTrophies ? ` across ${trophyWinningClubs.length} clubs` : ` with ${verdictClubName}`}.`}</span>
                    ) : (
                      aiSummary
                    )}
                  </div>
                </div>

                {/* Branded Growth Footer */}
                <div className="relative z-10 flex items-center justify-between gap-2 pt-3 mt-2 border-t border-white/10">
                  <div className="min-w-0">
                    <div className="text-[11px] font-black tracking-tight text-white">
                      footballmanagersim.com
                    </div>
                    <div className="text-[9px] font-semibold text-white/55">
                      Free to play • Can you beat my legacy?
                    </div>
                  </div>
                  <div className="shrink-0 bg-white/[0.08] border border-white/15 rounded-lg px-2 py-1 text-right">
                    <div className="text-[8px] font-bold uppercase tracking-wider text-white/55 leading-none">
                      REP
                    </div>
                    <div className="text-[11px] font-black text-amber-300 tabular-nums leading-tight">
                      {managerReputation}/100
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Editorial Actions Grid */}
            <div className="flex flex-col gap-3 mt-5 w-full">
              {!onClose && (
                <button 
                  onClick={onShowLeaderboard}
                  className="w-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold py-3 px-6 rounded-2xl shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <i className="fas fa-crown text-base text-amber-600"></i>
                  <span>{t('View Global Leaderboard', 'Globale Rangliste')}</span>
                </button>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 w-full">
                <button
                  onClick={shareCard}
                  disabled={isDownloading}
                  className="w-full sm:flex-1 bg-[#18191F] hover:bg-[#2A2C35] active:scale-[0.99] disabled:opacity-60 text-white font-semibold py-3 px-5 rounded-2xl transition shadow-sm flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {isDownloading ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-share-nodes"></i>}
                  <span>{isDownloading ? t('Exporting...', 'Wird erstellt...') : t('Share / Save PNG', 'Teilen / PNG')}</span>
                </button>

                <button
                  type="button"
                  onClick={copyShareCaption}
                  className="w-full sm:w-auto bg-white hover:bg-[#EFECE4] active:scale-[0.99] text-[#18191F] border border-[#E6E3DC] font-semibold py-3 px-4 rounded-2xl transition shadow-xs flex items-center justify-center gap-2 text-sm cursor-pointer shrink-0"
                >
                  <i className="fas fa-copy text-xs text-[#6B7280]"></i>
                  <span>{t('Copy Caption', 'Text kopieren')}</span>
                </button>
              </div>

              {!onClose && (
                <button
                  onClick={onReset}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold py-3 px-6 rounded-2xl shadow-sm transition flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <i className="fas fa-redo"></i>
                  <span>{t('Start New Career', 'Neue Karriere')}</span>
                </button>
              )}
              
              {!onClose && (
                <button
                  onClick={onContinueEndless ? onContinueEndless : undefined}
                  disabled={!onContinueEndless || history.length < 35 || state.endlessModeActive}
                  className="w-full bg-white hover:bg-[#EFECE4] disabled:bg-[#EFECE4] disabled:text-[#9A9890] text-[#18191F] font-semibold py-3.5 px-6 rounded-2xl transition active:scale-[0.99] flex items-center justify-center gap-2 text-sm border border-[#E6E3DC] disabled:cursor-not-allowed group relative cursor-pointer"
                  title={history.length < 35 ? t('Complete 35 seasons to unlock', 'Absolviere 35 Saisons zum Freischalten') : ''}
                >
                  <i className={`fas fa-infinity ${(history.length < 35 || state.endlessModeActive) ? 'text-[#9A9890]' : 'text-sky-700'}`}></i>
                  <span>{t('Endless Mode', 'Endlosmodus')}</span>
                  {(!onContinueEndless || history.length < 35 || state.endlessModeActive) && (
                    <div className="absolute inset-0 bg-[#18191F]/80 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider">
                        {state.endlessModeActive ? 'Endless Mode Active' : 'Requires 35 Seasons'}
                      </span>
                    </div>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* Tab 2: Career League Progression */}
        {/* ========================================================================= */}
        {activeTab === 'chart' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="bg-white rounded-[28px] p-5 sm:p-7 border border-[#E6E3DC] shadow-[0_8px_24px_rgba(24,25,31,0.06)]">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                    <i className="fas fa-chart-line text-sm"></i>
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#18191F] tracking-tight">
                      {t('Career League Progression', 'Karriere-Ligenverlauf')}
                    </h2>
                    <p className="text-xs text-[#6B7280] font-medium">
                      {t('Division hierarchy and season finish trends over time', 'Entwicklung der Ligapositionen über Zeit')}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-3 py-1 rounded-lg tabular-nums">
                  {history.length} {t('Seasons', 'Saisons')}
                </span>
              </div>

              {/* Tier & Honour Visual Guide */}
              <div className="flex items-center gap-3 sm:gap-4 mb-4 text-[10px] font-semibold text-[#6B7280] flex-wrap border-b border-[#E6E3DC] pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-600 border border-sky-700" />
                  <span>{t('Tier 1 (Top Flight)', '1. Liga (Oberhaus)')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 border border-emerald-700" />
                  <span>{t('Tier 2 (Second Division)', '2. Liga (Unterhaus)')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-600 border border-purple-700" />
                  <span>{t('Tier 3+ (Lower Leagues)', '3.+ Liga (Basis)')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <i className="fa-solid fa-trophy text-amber-600 text-xs" />
                  <span className="text-amber-800 font-bold">{t('Champions / Promoted', 'Meister / Aufstieg')}</span>
                </div>
              </div>

              <div className="h-64 sm:h-72 w-full relative">
                <Line data={chartData} options={chartOptions} />
              </div>
            </div>

            {/* Progressive Disclosure: Career Milestones Bento */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-[#E6E3DC] rounded-2xl p-4 shadow-xs">
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-1">
                  {t('Peak Division Finish', 'Beste Platzierung')}
                </div>
                <div className="text-xl font-extrabold text-[#18191F] tabular-nums">
                  {bestFinish ? `${bestFinish.pos}. Place` : 'N/A'}
                </div>
                <div className="text-xs text-sky-700 font-medium truncate mt-0.5">
                  {bestFinish ? `${resolveCareerClub(bestFinish).name} (${bestFinish.year})` : ''}
                </div>
              </div>

              <div className="bg-white border border-[#E6E3DC] rounded-2xl p-4 shadow-xs">
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-1">
                  {t('Overall Match Record', 'Gesamtbilanz')}
                </div>
                <div className="text-xl font-extrabold text-[#18191F] tabular-nums">
                  {wins} <span className="text-xs text-[#6B7280] font-normal">/ {matches}</span>
                </div>
                <div className="text-xs text-emerald-700 font-medium mt-0.5 tabular-nums">
                  {winPct}% {t('Win Rate', 'Siegquote')}
                </div>
              </div>

              <div className="bg-white border border-[#E6E3DC] rounded-2xl p-4 shadow-xs">
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-1">
                  {t('Silverware Efficiency', 'Titelausbeute')}
                </div>
                <div className="text-xl font-extrabold text-amber-700 tabular-nums">
                  {totalTrophies} <span className="text-xs text-[#6B7280] font-normal">{t('Cups', 'Pokale')}</span>
                </div>
                <div className="text-xs text-[#4B5563] font-medium mt-0.5 tabular-nums">
                  {history.length > 0 ? (totalTrophies / history.length).toFixed(2) : '0.00'} {t('per season', 'pro Saison')}
                </div>
              </div>
            </div>

            {/* Crowd & Stadium Expansion Footprint */}
            {stadiumMetrics && (
              <div className="bg-white border border-[#E6E3DC] rounded-2xl p-4 sm:p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3 border-b border-[#E6E3DC] pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 text-xs">
                      <i className="fas fa-users"></i>
                    </div>
                    <span className="text-xs font-bold text-[#18191F] uppercase tracking-wider">
                      {t('Crowd & Stadium Infrastructure', 'Zuschauer & Stadion-Infrastruktur')}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-[#4B5563] bg-[#EFECE4] px-2 py-0.5 rounded border border-[#E6E3DC] tabular-nums">
                    {t('Avg. Utilization', 'Ø Auslastung')}: {stadiumMetrics.avgUtil}%
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#FAF9F6] rounded-xl p-3 border border-[#E6E3DC]">
                    <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                      {t('Career Spectators', 'Gesamtzuschauer')}
                    </div>
                    <div className="text-lg font-extrabold text-sky-700 tabular-nums">
                      {formatNum(stadiumMetrics.totalCrowd)}
                    </div>
                    <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                      {t('Total home turnstile attendance', 'Heimspiel-Stadionbesucher')}
                    </div>
                  </div>

                  <div className="bg-[#FAF9F6] rounded-xl p-3 border border-[#E6E3DC]">
                    <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                      {t('Peak Season Turnout', 'Rekord-Zuschauerschnitt')}
                    </div>
                    <div className="text-lg font-extrabold text-[#18191F] tabular-nums">
                      {formatNum(stadiumMetrics.peakAtt)}
                    </div>
                    <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                      {stadiumMetrics.peakAttSeason ? `${resolveCareerClub(stadiumMetrics.peakAttSeason).name} ('${String(stadiumMetrics.peakAttSeason.year).slice(-2)})` : '—'}
                    </div>
                  </div>

                  <div className="bg-[#FAF9F6] rounded-xl p-3 border border-[#E6E3DC]">
                    <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                      {t('Peak Arena Capacity', 'Max. Stadionkapazität')}
                    </div>
                    <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                      {formatNum(stadiumMetrics.peakCap)} <span className="text-xs text-[#6B7280] font-normal">{t('Seats', 'Plätze')}</span>
                    </div>
                    <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                      {t('Highest capacity reached', 'Höchster Ausbauzustand')}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Season Journey Breakdown (Chronological Season-by-Season Log) */}
            <div className="bg-white rounded-[28px] p-5 sm:p-7 border border-[#E6E3DC] shadow-[0_8px_24px_rgba(24,25,31,0.06)]">
              <div className="flex items-center justify-between mb-4 border-b border-[#E6E3DC] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 text-xs">
                    <i className="fa-solid fa-list-ol"></i>
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#18191F] tracking-tight">
                      {t('Season-by-Season Division Journey', 'Saison-Verlauf & Platzierungen')}
                    </h3>
                    <p className="text-[11px] text-[#6B7280] font-medium">
                      {t('Exact finishes, promotions, and achievements across every campaign', 'Genaue Platzierungen, Aufstiege und Titel über alle Spielzeiten')}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                  {history.length} {t('Completed Seasons', 'Gespielte Saisons')}
                </span>
              </div>

              <div className="space-y-2">
                {history.map((h: any, idx: number) => {
                  const tier = h.tier || 1;
                  const country = h.country || singleCountry;
                  const leagueInfo = getLeagueInfo(tier, country);
                  const isChamp = h.pos === 1;
                  const nextH = history[idx + 1];
                  const sameClubNext = Boolean(nextH && (
                    (h.clubId != null && nextH.clubId != null && String(nextH.clubId) === String(h.clubId)) ||
                    (nextH.clubName && h.clubName && nextH.clubName.toLowerCase().trim() === h.clubName.toLowerCase().trim())
                  ));
                  const isCurrentClubLast = idx === history.length - 1 && Boolean(
                    (h.clubId != null && state.club?.id != null && String(state.club.id) === String(h.clubId)) ||
                    (state.club?.name && h.clubName && state.club.name.toLowerCase().trim() === h.clubName.toLowerCase().trim())
                  );
                  const hasKnownNextTier = sameClubNext || isCurrentClubLast;
                  const nextTierVal = sameClubNext ? (nextH.tier || tier) : (isCurrentClubLast ? (state.club?.tier || tier) : tier);
                  const maxCountryTier = getMaxTier(country, activeClubsDb);
                  const isPromo = !isChamp && tier > 1 && (
                    h.status === 'P' ||
                    (hasKnownNextTier ? nextTierVal < tier : h.pos <= 2)
                  );
                  const isTop4 = !isChamp && tier === 1 && h.pos <= 4;
                  const isRelegated = !isChamp && tier < maxCountryTier && !h.survived && (
                    h.status === 'R' ||
                    h.financialRelegation ||
                    (hasKnownNextTier ? nextTierVal > tier : h.pos >= 17)
                  );

                  return (
                    <div
                      key={`journey-${h.year}-${idx}`}
                      className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#E6E3DC] transition-all"
                    >
                      {/* Left: Year & Club */}
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-bold text-sky-700 tabular-nums w-10 shrink-0">
                          {h.year}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[#18191F] truncate">
                            {resolveCareerClub(h).name}
                          </div>
                          <div className="text-[10px] text-[#6B7280] flex items-center gap-1.5 flex-wrap">
                            <span className={tier === 1 ? 'text-sky-700 font-semibold' : tier === 2 ? 'text-emerald-700 font-semibold' : 'text-purple-700 font-semibold'}>
                              {leagueInfo?.name || `Tier ${tier}`}
                            </span>
                            <span className="text-[#C7C4BC]">·</span>
                            <span>Tier {tier}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Exact Finish & Status */}
                      <div className="flex items-center gap-3 shrink-0 text-right">
                        <div className="flex flex-col items-end">
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold tabular-nums">
                            {isChamp && <i className="fa-solid fa-trophy text-amber-600 text-xs" />}
                            <span className={isChamp ? 'text-amber-700' : isTop4 ? 'text-sky-700' : isPromo ? 'text-emerald-700' : isRelegated ? 'text-rose-700' : 'text-[#18191F]'}>
                              {h.pos}. Place
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold tracking-wide">
                            {isChamp && (tier === 1 ? (
                              <span className="text-amber-700">{t('League Champions', 'Meister')}</span>
                            ) : (
                              <span className="text-emerald-700">{t('Tier Champions & Promoted', 'Meister & Aufstieg')}</span>
                            ))}
                            {!isChamp && isPromo && (
                              <span className="text-emerald-700">
                                {tier > 2 ? t(`Promoted to Tier ${tier - 1} ⬆`, `Aufstieg in ${tier - 1}. Liga ⬆`) : t('Promoted to Tier 1 ⬆', 'Aufstieg in 1. Liga ⬆')}
                              </span>
                            )}
                            {!isChamp && isTop4 && (
                              <span className="text-sky-700">{t('Continental Qualified ★', 'Kontinental-Quali ★')}</span>
                            )}
                            {isRelegated && (
                              <span className="text-rose-700">{t('Relegated ⬇', 'Abstieg ⬇')}</span>
                            )}
                            {!isChamp && !isPromo && !isTop4 && !isRelegated && (
                              <span className="text-[#6B7280]">{t('Mid-Table', 'Mittelfeld')}</span>
                            )}
                          </div>
                        </div>

                        {/* Optional Goal Record & Attendance */}
                        <div className="hidden sm:flex flex-col items-end pl-3 border-l border-[#E6E3DC] text-[10px] text-[#6B7280] tabular-nums">
                          <span>{h.gf || 0} : {h.ga || 0} {t('Goals', 'Tore')}</span>
                          {h.att ? <span>{formatNum(h.att)} {t('Fans', 'Fans')}</span> : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* Tab 3: Clubs & Silverware History */}
        {/* ========================================================================= */}
        {activeTab === 'clubs' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-[#18191F] tracking-tight flex items-center gap-2.5">
                  <i className="fas fa-trophy text-amber-600"></i>
                  <span>
                    {Object.keys(nationalStats).length > 0
                      ? t('Club & International History & Trophy Cabinet', 'Vereins- & Länderspielhistorie & Titel')
                      : t('Club History & Trophy Cabinet', 'Vereinshistorie & Titel')}
                  </span>
                </h2>
                <p className="text-xs text-[#6B7280] font-medium mt-0.5">
                  {Object.keys(nationalStats).length > 0
                    ? t('Records, match ratios, and trophies won across each club and international tenure', 'Bilanzen und Trophäen nach Verein und Nationalteam')
                    : t('Records, match ratios, and trophies won across each tenure', 'Bilanzen und Trophäen nach Verein')}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#4B5563] bg-white border border-[#E6E3DC] px-3 py-1 rounded-lg tabular-nums">
                {Object.keys(nationalStats).length > 0
                  ? `${Object.keys(clubStats).length} ${t('Clubs', 'Vereine')} · ${Object.keys(nationalStats).length} ${Object.keys(nationalStats).length === 1 ? t('National Team', 'Nationalteam') : t('National Teams', 'Nationalteams')}`
                  : `${Object.keys(clubStats).length} ${t('Clubs Managed', 'Vereine')}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.values(clubStats).map((c) => {
                const domCount =
                  (c.trophyCounts.bl || 0) +
                  (c.trophyCounts.dfb || 0) +
                  (c.trophyCounts.efl || 0) +
                  (c.trophyCounts.supercup || 0) +
                  (c.trophyCounts.lower || 0) +
                  (c.trophyCounts.reg || 0);
                const intlCount =
                  (c.trophyCounts.cl || 0) +
                  (c.trophyCounts.el || 0) +
                  (c.trophyCounts.ecl || 0) + 
                  (c.trophyCounts.cwc || 0);

                const matchClub = activeClubsDb.find(club => club.name === c.name) || ALL_CLUBS.find(club => club.name === c.name);
                const clubCountry = c.country || matchClub?.country || 'GER';
                const clubLeagueTitle = getLeagueInfo(1, clubCountry).name;
                const clubCupTitle = getDomesticCupInfo(clubCountry, 1, c.name, matchClub?.id).name || 'National Cup';
                const { cl: clubClTitle, el: clubElTitle, ecl: clubEclTitle } = getContinentalCupNames(clubCountry, effectiveModActive);
                const clubCwcTitle = getClubWorldCupName(effectiveModActive);
                const clubCwcShort = getClubWorldCupName(effectiveModActive, true);
                const clubLeagueCupTitle = getLeagueCupName(clubCountry, effectiveModActive);
                const clubSupercupTitle = getSupercupDisplayName(clubCountry, effectiveModActive);

                return (
                  <div
                    key={c.name}
                    className="bg-white rounded-[28px] p-5 border border-[#E6E3DC] hover:border-[#D5D1C7] shadow-[0_8px_24px_rgba(24,25,31,0.06)] flex flex-col justify-between relative overflow-hidden transition duration-200"
                  >
                    <div>
                      <div className="flex items-center gap-3.5 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-white border border-[#E6E3DC] p-1 flex items-center justify-center shrink-0 shadow-xs">
                          <ClubLogo
                            name={c.name}
                            id={matchClub?.id}
                            color={c.color}
                            logo={c.logo || matchClub?.logo}
                            fallbackLogo={matchClub?.fallbackLogo}
                            isModActive={effectiveModActive}
                            className="w-full h-full object-contain shrink-0"
                            fallbackClassName="w-full h-full text-lg rounded-lg flex items-center justify-center font-bold text-white shrink-0"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base font-bold text-[#18191F] tracking-tight break-words">{c.name}</h3>
                          <p className="text-xs text-[#6B7280] font-medium">
                            <span className="tabular-nums">{c.seasons}</span> {c.seasons === 1 ? t('Season', 'Saison') : t('Seasons', 'Saisons')}
                          </p>
                        </div>
                      </div>

                      {/* Stats bento */}
                      <div className="grid grid-cols-3 gap-2 bg-[#FAF9F6] p-3 rounded-2xl border border-[#E6E3DC] mb-4 text-center">
                        <div>
                          <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            {t('Wins', 'Siege')}
                          </div>
                          <div className="text-sm font-extrabold text-emerald-700 tabular-nums">{c.wins}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            {t('Matches', 'Spiele')}
                          </div>
                          <div className="text-sm font-extrabold text-[#18191F] tabular-nums">{c.matches}</div>
                        </div>
                        <div>
                          <div className="text-[9px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            Win %
                          </div>
                          <div className="text-sm font-extrabold text-sky-700 tabular-nums">
                            {c.matches > 0 ? Math.round((c.wins / c.matches) * 100) : 0}%
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Trophy Cabinet showcase inside club card */}
                    <div className="bg-[#FAF9F6] rounded-2xl p-3.5 border border-[#E6E3DC] flex flex-col gap-2.5 relative overflow-hidden">
                      <div className="text-[10px] text-amber-800 font-semibold uppercase tracking-widest text-center flex items-center justify-center gap-1.5">
                        <i className="fas fa-trophy text-[9px] text-amber-600"></i>
                        <span>{t('Trophy Cabinet', 'Trophäenschrank')}</span>
                        <span className="text-[#18191F] font-bold tabular-nums">({domCount + intlCount})</span>
                      </div>

                      {(domCount + intlCount) === 0 ? (
                        <div className="text-center text-xs text-[#6B7280] italic py-2">{t('No titles won', 'Keine Titel gewonnen')}</div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                          {c.trophyCounts.cl > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubClTitle}>
                                <CompetitionLogo
                                  kind="continental"
                                  competitionId="cl"
                                  country={clubCountry}
                                  isModActive={effectiveModActive}
                                  alt={clubClTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.cl > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.cl}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubClTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.el > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubElTitle}>
                                <CompetitionLogo
                                  kind="continental"
                                  competitionId="el"
                                  country={clubCountry}
                                  isModActive={effectiveModActive}
                                  alt={clubElTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.el > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.el}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubElTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.ecl > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubEclTitle}>
                                <CompetitionLogo
                                  kind="continental"
                                  competitionId="ecl"
                                  country={clubCountry}
                                  isModActive={effectiveModActive}
                                  alt={clubEclTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.ecl > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.ecl}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubEclTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.cwc > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubCwcTitle}>
                                <CompetitionLogo
                                  kind="continental"
                                  competitionId="cwc"
                                  country={clubCountry}
                                  isModActive={effectiveModActive}
                                  alt={clubCwcTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.cwc > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.cwc}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubCwcShort}</div>
                            </div>
                          )}

                          {c.trophyCounts.bl > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubLeagueTitle}>
                                <CompetitionLogo
                                  kind="league"
                                  country={clubCountry}
                                  tier={1}
                                  isModActive={effectiveModActive}
                                  alt={clubLeagueTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.bl > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.bl}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubLeagueTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.dfb > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-10 h-10 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubCupTitle}>
                                <CompetitionLogo
                                  kind="cup"
                                  competitionId="dfb"
                                  country={clubCountry}
                                  tier={1}
                                  isModActive={effectiveModActive}
                                  alt={clubCupTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.dfb > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.dfb}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubCupTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.efl > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-9 h-9 flex items-center justify-center relative" title={clubLeagueCupTitle}>
                                <i className="fas fa-award text-xl text-emerald-700"></i>
                                {c.trophyCounts.efl > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.efl}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubLeagueCupTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.supercup > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-9 h-9 flex items-center justify-center relative transition-transform group-hover:scale-105" title={clubSupercupTitle}>
                                <CompetitionLogo
                                  kind="supercup"
                                  country={clubCountry}
                                  isModActive={effectiveModActive}
                                  alt={clubSupercupTitle}
                                  className="w-8 h-8 object-contain"
                                />
                                {c.trophyCounts.supercup > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.supercup}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">{clubSupercupTitle}</div>
                            </div>
                          )}

                          {c.trophyCounts.lower > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-9 h-9 flex items-center justify-center relative" title={t("Lower League", "Untere Liga")}>
                                <i className="fas fa-medal text-xl text-[#4B5563]"></i>
                                {c.trophyCounts.lower > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.lower}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">Lower Div</div>
                            </div>
                          )}

                          {c.trophyCounts.reg > 0 && (
                            <div className="relative group flex flex-col items-center">
                              <div className="w-9 h-9 flex items-center justify-center relative" title={getDomesticCupInfo(clubCountry, 4, c.name, matchClub?.id).name || 'Regional Cup'}>
                                <i className="fas fa-shield-halved text-xl text-amber-600"></i>
                                {c.trophyCounts.reg > 1 && (
                                  <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                    x{c.trophyCounts.reg}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#4B5563] text-center mt-1 font-semibold max-w-[78px] truncate">Regional</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* National Team Tenures & World Cup Silverware */}
              {Object.values(nationalStats).map((nat) => {
                const winPct = nat.matches > 0 ? Math.round((nat.wins / nat.matches) * 100) : 0;
                const sortedYears = [...nat.years].sort((a, b) => a - b);
                const yearsLabel = sortedYears.length > 0
                  ? sortedYears.map((y) => `${y} ${t('World Cup', 'WM')}`).join(', ')
                  : t('World Cup Campaign', 'WM-Kampagne');

                return (
                  <div
                    key={`nat-${nat.name}`}
                    onClick={() => onOpenWorldCupHistory?.()}
                    className="bg-white rounded-[28px] p-5 border border-amber-300 hover:border-amber-400 shadow-[0_8px_24px_rgba(24,25,31,0.06)] flex flex-col justify-between relative overflow-hidden transition duration-200 cursor-pointer group"
                    title={t('Click to view World Cup tournament archive', 'Klicken für WM-Archiv')}
                  >
                    {/* Top editorial gold bar */}
                    <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-200 via-amber-500 to-amber-200"></div>

                    <div>
                      <div className="flex items-center gap-3.5 mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-2xl shrink-0 group-hover:scale-105 transition-transform">
                          {nat.flag}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-base font-bold text-[#18191F] tracking-tight break-words">
                              {nat.name}
                            </h3>
                            <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 tracking-wider shrink-0">
                              {t('National Team', 'Nationalelf')}
                            </span>
                          </div>
                          <p className="text-xs text-amber-800 font-medium flex items-center gap-1.5 mt-0.5 truncate">
                            <i className="fa-solid fa-earth-americas text-[10px] shrink-0 text-amber-600"></i>
                            <span className="truncate">{yearsLabel}</span>
                          </p>
                        </div>
                      </div>

                      {/* Stats bento */}
                      <div className="grid grid-cols-3 gap-2 bg-[#FAF9F6] p-3 rounded-2xl border border-[#E6E3DC] mb-4 text-center">
                        <div>
                          <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            {t('Wins', 'Siege')}
                          </div>
                          <div className="text-sm font-extrabold text-emerald-700 tabular-nums">{nat.wins}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            {t('Matches', 'Spiele')}
                          </div>
                          <div className="text-sm font-extrabold text-[#18191F] tabular-nums">{nat.matches}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider mb-0.5">
                            Win %
                          </div>
                          <div className="text-sm font-extrabold text-amber-700 tabular-nums">{winPct}%</div>
                        </div>
                      </div>
                    </div>

                    {/* Trophy Cabinet & Best Finish Showcase */}
                    <div className="bg-amber-50/60 rounded-2xl p-3.5 border border-amber-200 flex flex-col gap-2.5 relative overflow-hidden">
                      <div className="text-[10px] text-amber-800 font-semibold uppercase tracking-widest text-center flex items-center justify-center gap-1.5">
                        <i className="fas fa-trophy text-[9px] text-amber-600"></i>
                        <span>{t('World Cup Silverware', 'WM-Trophäen')}</span>
                        <span className="text-[#18191F] font-bold tabular-nums">({nat.trophiesCount})</span>
                      </div>

                      {nat.trophiesCount === 0 ? (
                        <div className="text-center py-2 flex flex-col items-center justify-center gap-1">
                          <span className="text-xs font-bold text-[#18191F]">
                            {t('Best Finish:', 'Beste Platzierung:')}{' '}
                            <span className="text-amber-800">{nat.bestFinish}</span>
                          </span>
                          <span className="text-[10px] text-[#6B7280] italic">
                            {t('Click to inspect tournament log', 'Klicken für Details')}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1.5 pt-1">
                          <div className="relative group/trophy flex flex-col items-center">
                            <div
                              className={`${effectiveModActive ? 'w-28 h-10' : 'w-11 h-11'} flex items-center justify-center relative transition-transform group-hover/trophy:scale-110`}
                              title={wcTitle}
                            >
                              <CompetitionLogo
                                kind="world_cup"
                                competitionId="wc"
                                country={nat.code || finalCountry}
                                isModActive={effectiveModActive}
                                alt={effectiveModActive ? 'FIFA World Cup' : 'World Cup'}
                                className="w-full h-full object-contain"
                              />
                              {nat.trophiesCount > 1 && (
                                <span className="absolute -bottom-1 -right-1 bg-[#18191F] text-white text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-md shadow-xs tabular-nums">
                                  x{nat.trophiesCount}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-amber-800 text-center mt-1 font-bold">
                              {effectiveModActive ? wcTitle : t('World Cup Champion', 'Weltmeister')}
                            </div>
                          </div>
                          {sortedYears.length > 0 && (
                            <div className="text-[10px] text-[#6B7280] text-center font-medium">
                              {sortedYears.join(', ')}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* Tab 4: Hall of Fame & Global Leaderboard */}
        {/* ========================================================================= */}
        {activeTab === 'leaderboard' && (
          <div className="animate-fadeIn">
            <div className="bg-white rounded-3xl p-5 sm:p-7 border border-[#E6E3DC] shadow-[0_8px_24px_rgba(24,25,31,0.06)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-6 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 text-sm">
                    <i className="fa-solid fa-trophy" />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-sky-700 mb-0.5">
                      {t('Hall of Fame Standards', 'Hall of Fame Vergleich')}
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#18191F] tracking-tight">
                      {t('Global Leaderboard', 'Globale Rangliste')}
                    </h2>
                    <p className="text-xs text-[#6B7280] font-normal">
                      {t('Historical sporting directors and all-time career benchmarks', 'Historische Manager und allzeitige Karriere-Punkte')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Your Score Hero Row */}
              <div className="bg-[#FAF9F6] p-4 sm:p-5 rounded-2xl border border-[#E6E3DC] flex items-center justify-between mb-6 relative z-10">
                <div>
                  <div className="text-[10px] text-sky-700 font-semibold uppercase tracking-wider mb-1">
                    {t('Your Career Score', 'Deine Karriere-Punkte')}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-[#18191F] tracking-tight">
                    {(state.managerName || (lang === 'de' ? 'Der Manager' : 'The Manager'))}
                  </div>
                  <div className="text-xs text-[#6B7280] font-normal mt-0.5 flex items-center gap-1.5">
                    <span>{history.length} {t('Seasons', 'Saisons')}</span>
                    <span className="text-[#C7C4BC]">·</span>
                    <span className="text-amber-700 font-medium">{totalTrophies} {t('Trophies', 'Titel')}</span>
                  </div>
                </div>
                <div className="px-5 py-2.5 rounded-2xl bg-[#18191F] text-white font-mono font-bold text-lg sm:text-xl tabular-nums">
                  {((state.careerScore || 0) / 1000).toFixed(1)}k
                </div>
              </div>

              {/* Hall of Fame List */}
              <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-widest mb-3 pl-1 relative z-10">
                {t('All-Time Benchmarks', 'Allzeit-Vergleich')}
              </div>

              <div className="space-y-2 relative z-10">
                {(globalHighscores && globalHighscores.length > 0 ? globalHighscores : HISTORICAL_DIRECTORS).slice(0, 10).map((mgr, index) => {
                  const score = mgr.score || 0;
                  const name = (mgr as any).managerName || (mgr as any).directorName || (mgr as any).name || 'Director';
                  const hasPassed = (state.careerScore || 0) >= score;
                  const rank = index + 1;

                  return (
                    <div 
                      key={index} 
                      className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                        hasPassed 
                          ? 'bg-amber-50 border-amber-200' 
                          : 'bg-[#FAF9F6] border-[#E6E3DC] hover:bg-[#EFECE4]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center font-bold text-xs tabular-nums shrink-0 ${
                          hasPassed 
                            ? 'bg-white border-amber-300 text-amber-800 shadow-xs' 
                            : 'bg-white border-[#E6E3DC] text-[#4B5563]'
                        }`}>
                          #{rank}
                        </div>
                        <div>
                          <div className={`text-xs sm:text-sm font-bold ${hasPassed ? 'text-[#18191F]' : 'text-[#18191F]'}`}>
                            {name}
                          </div>
                          {(mgr as any).era && (
                            <div className="text-[10px] text-[#6B7280]">{(mgr as any).era}</div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs sm:text-sm font-mono font-bold text-[#18191F] tabular-nums">
                            {formatNum(score)}
                          </div>
                          <div className="text-[9px] text-[#6B7280] uppercase font-semibold">
                            {t('Points', 'Punkte')}
                          </div>
                        </div>

                        {hasPassed ? (
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            <i className="fa-solid fa-check text-[9px]" />
                            <span>{t('Surpassed', 'Übertroffen')}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#6B7280] uppercase tracking-wider hidden sm:inline">
                            Target
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {onShowLeaderboard && (
                <button
                  type="button"
                  onClick={onShowLeaderboard}
                  className="mt-6 w-full py-3 rounded-2xl bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#E6E3DC] text-xs font-semibold text-[#18191F] transition flex items-center justify-center gap-2 cursor-pointer relative z-10"
                >
                  <i className="fa-solid fa-list-ol text-xs text-sky-700" />
                  <span>{t('Open Full Highscores Board', 'Vollständige Bestenliste öffnen')}</span>
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};