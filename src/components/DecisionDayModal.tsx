import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { GameState, Club } from '../types';
import { PrestigeTrophy } from './PrestigeTrophy';
import { getCompetitionTheme } from '../utils/prestigeTheme';
import { ClubLogo } from './ClubLogo';
import { BroadcastBadge } from './BroadcastBadge';
import { TEAMS } from '../mod-data/teams';
import { ALL_CLUBS as CLUBS } from '../data/clubsData';
import { getBaseModClubs } from '../engine/moddingEngine';
import { getLeagueInfo } from '../data/gameConstants';
import { safeVibrate } from '../utils/haptics';
import {
  DecisionDayType,
  getDecisionDayStakesSummary,
  isDirectHeadToHeadMatch,
  resolveDecisionDayOutcome,
} from '../engine/decisionDayEngine';
import {
  getTacticalAdvantage,
  getTacticalStyleOffset,
  computeThreeWayOdds,
  computeSetPieceThreeWayOdds,
  computeMatchdayReadinessModifier,
  generateRealisticMatchScoreline,
  ThreeWayOdds,
} from '../engine/matchOddsEngine';
import {
  HalftimeTacticId,
  resolveSecondHalfAfterHalftimeCall,
  shouldPauseForHalftimeCall,
  simulateFirstHalf,
} from '../engine/halftimeTacticsEngine';
import { HalftimeTacticalBar } from './HalftimeTacticalBar';
import { ClubLiveMatchArena } from './ClubLiveMatchArena';
import { CompetitionLogo } from './CompetitionLogo';
import { ClubLiveEvent, buildClubShootoutSequence, resolveSupercupNeutralVenue } from '../engine/clubLiveArenaHelpers';
import { resolveCompetitionBroadcastBrand } from '../engine/competitionBroadcastBrand';
import { getEffectiveStadiumName } from '../engine/liveSimVisualEngine';
import { WorldCupShootoutKick } from '../types';

interface DecisionDayModalProps {
  resolve: (result: {
    won: boolean;
    draw?: boolean;
    choice?: number;
    userRank?: number;
    finalPts?: number;
    finalGd?: number;
    score?: string;
  }) => void;
  gameState: GameState;
  rivalName: string;
  userPts: number;
  userGd: number;
  rivalPts: number;
  rivalGd: number;
  opponentName?: string;
  opponentOvr?: number;
  ddType?: DecisionDayType;
  isBottomTier?: boolean;
  isCrossTierPlayoff?: boolean;
  pointsDeducted?: number;
  winProb?: number;
  clubsDb?: Club[];
  isModActive?: boolean;
  userPos?: number;
  standings?: any[];
  recentSponsorName?: string;
}

const DecisionDayModal: React.FC<DecisionDayModalProps> = ({
  resolve,
  gameState,
  rivalName,
  userPts,
  userGd,
  rivalPts,
  rivalGd,
  opponentName,
  opponentOvr,
  ddType = 'title',
  isBottomTier = false,
  isCrossTierPlayoff = false,
  pointsDeducted,
  winProb,
  clubsDb = [],
  isModActive = false,
  userPos = 4,
  standings,
  recentSponsorName,
}) => {
  const normalizedDdType: DecisionDayType =
    ddType === 'relegation' || ddType === 'promotion_playoff' ? ddType : 'title';
  const theme = useMemo(() => getCompetitionTheme(normalizedDdType, gameState.club.country, normalizedDdType), [normalizedDdType, gameState.club.country]);
  
  const isPlayoff = normalizedDdType === 'promotion_playoff';
  const isRelegation = normalizedDdType === 'relegation';
  const isTwoLegged = isCrossTierPlayoff || isPlayoff;

  // Matchday 34 League Table · Title Duel
  // Matchday 34 Relegation Survival Duel
  // Demarcation: !isRelegation && !isPlayoff && gameState.club.tier > 1 && idx === 1
  const allClubs = clubsDb.length > 0 ? clubsDb : (isModActive ? getBaseModClubs() : CLUBS);
  const tier = gameState.club.tier;
  const country = gameState.club.country || 'GER';
  const totalLeagueTeams = allClubs.filter(c => c.tier === tier && (c.country || 'GER') === country).length || 18;
  const baseRankOffset = isRelegation ? Math.max(1, totalLeagueTeams - 3) : (isPlayoff ? 3 : 1);
  const decisionTable = useMemo(() => [], []);
  const renderStandingsTable = () => null;

  // Stages: 'choice' (tactical directive) -> 'match' (game unfolds) -> 'leg1_summary' (halftime between legs) -> 'result' (final whistle & presentation)
  const [stage, setStage] = useState<'choice' | 'match' | 'leg1_summary' | 'result'>('choice');
  const [currentLeg, setCurrentLeg] = useState<1 | 2>(1);
  const [leg1Result, setLeg1Result] = useState<{ me: number; opp: number; score: string; tactic: string } | null>(null);
  const [leg2Result, setLeg2Result] = useState<{ me: number; opp: number; score: string; tactic: string } | null>(null);
  const [penaltyResult, setPenaltyResult] = useState<{ mePen: number; oppPen: number; won: boolean } | null>(null);
  const [appliedDirective, setAppliedDirective] = useState<string>('');
  const [simultaneousRivalScore, setSimultaneousRivalScore] = useState<string>('0-0');
  
  const intervalRef = useRef<any>(null);
  const timeoutRef = useRef<any>(null);
  const pendingFinishRef = useRef<(() => void) | null>(null);
  const isResolvedRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const matchScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    if (matchScrollRef.current) matchScrollRef.current.scrollTop = 0;
  }, [stage]);

  const handleResolve = (arg: {
    won: boolean;
    draw?: boolean;
    choice?: number;
    userRank?: number;
    finalPts?: number;
    finalGd?: number;
    score?: string;
  }) => {
    if (isResolvedRef.current) return;
    isResolvedRef.current = true;
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    try { confetti.reset(); } catch { /* ignore */ }
    resolve(arg);
  };

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      try { confetti.reset(); } catch { /* ignore */ }
      delete (window as any)._decisionChoice;
    };
  }, []);

  const [decisionChoice, setDecisionChoice] = useState<number | undefined>(undefined);
  const [matchResult, setMatchResult] = useState<{ won: boolean; draw?: boolean; isComeback?: boolean; oppComeback?: boolean; score: string; description: string } | null>(null);
  const [matchMinute, setMatchMinute] = useState(0);
  const [liveScore, setLiveScore] = useState({ me: 0, opp: 0 });
  const [localOpponentOvr, setOpponentOvr] = useState(80);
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
  const [halftimeContext, setHalftimeContext] = useState<{
    firstHalfMe: number;
    firstHalfOpp: number;
  } | null>(null);

  // Tactical Duel logic
  const [isTacticalDuel] = useState<boolean>(() => Math.random() > 0.5);
  const [oppTacticInfo, setOppTacticInfo] = useState(() => {
    const tactics = [
      { en: 'Gegenpressing', de: 'Gegenpressing' },
      { en: 'Direct Counter', de: 'Direktes Konterspiel' },
      { en: 'Park the Bus', de: 'Catenaccio' },
      { en: 'Tiki-Taka', de: 'Tiki-Taka' }
    ];
    return tactics[Math.floor(Math.random() * tactics.length)];
  });

  const hasTacticalGeniusPerk = Boolean(
    gameState.managerSkills?.includes('tactical_mastermind') ||
    gameState.managerSkills?.includes('tactical_genius')
  );
  const isTacticalMasterCoach = gameState.currentCoach?.strength === 'Tactical Chessboard Maestro';
  const coachUnderstandsOpponent = useMemo(() => {
    if (!isTacticalMasterCoach) return false;
    const key = `${opponentName || 'Rival'}_${currentLeg}_${gameState.year || 2026}_${gameState.currentCoach?.id || gameState.currentCoach?.name || ''}`;
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
    }
    // Tactical Master coaches only fully understand and reveal odds against some opponents (~30%)
    return (Math.abs(hash) % 10) < 3;
  }, [isTacticalMasterCoach, opponentName, currentLeg, gameState.year, gameState.currentCoach?.id, gameState.currentCoach?.name]);

  const canSeeOdds = hasTacticalGeniusPerk || coachUnderstandsOpponent;
  // PATCH: Hard cap the displayed and simulated player OVR
  const playerOvr = Math.min(100, gameState.club.baseOvr + (hasTacticalGeniusPerk ? 2 : 0));

  // Resolve user club info
  const userClub = useMemo(() => {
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

  // Resolve opponent club info
  const oppClub = useMemo(() => {
    const effectiveName = opponentName || 'League Opponent';
    const dbSource = clubsDb.length > 0 ? clubsDb : (isModActive ? getBaseModClubs() : CLUBS);
    const match = dbSource.find(c => c.name.toLowerCase() === effectiveName.toLowerCase());
    const modTeam = isModActive ? TEAMS.find(t => 
      (match && (t.id === match.id || String(t.id) === String(match.id))) ||
      t.name.toLowerCase().trim() === effectiveName.toLowerCase().trim()
    ) : undefined;

    return {
      name: (isModActive && (dbTeamName(modTeam, match) || modTeam?.name)) || match?.name || effectiveName,
      id: modTeam?.id ?? match?.id,
      logo: isModActive ? (modTeam?.logo || match?.logo) : match?.logo,
      fallbackLogo: isModActive ? (modTeam?.fallbackLogo || match?.fallbackLogo) : match?.fallbackLogo,
      color: modTeam?.color || match?.color,
      country: match?.country || gameState.club.country,
      tier: match?.tier ?? gameState.club.tier,
      stadium: match?.stadium,
      stadiumName: match?.stadiumName,
      stadiumStyle: match?.stadiumStyle,
      isReserve: match?.isReserve,
    };
  }, [clubsDb, opponentName, isModActive, gameState.club.country, gameState.club.tier]);

  function dbTeamName(m?: any, c?: any) {
    return m?.name || c?.name;
  }

  const isDirectHeadToHead = isDirectHeadToHeadMatch(
    normalizedDdType,
    isCrossTierPlayoff,
    rivalName,
    oppClub.name
  );

  const isSingleLegPlayoffFinal = isPlayoff && !isTwoLegged;
  const ddLeagueName = useMemo(
    () => getLeagueInfo(gameState.club.tier, gameState.club.country)?.name || theme.badgeLabel.en,
    [gameState.club.tier, gameState.club.country, theme.badgeLabel.en]
  );
  const ddBrand = useMemo(
    () =>
      resolveCompetitionBroadcastBrand({
        competitionKind: 'league',
        competitionId: normalizedDdType,
        competitionName: ddLeagueName,
        country: gameState.club.country || 'GER',
        tier: gameState.club.tier,
        ddType: normalizedDdType,
        isCrossTierPlayoff: Boolean(isCrossTierPlayoff),
        isFinal: isSingleLegPlayoffFinal,
      }),
    [normalizedDdType, ddLeagueName, gameState.club.country, gameState.club.tier, isCrossTierPlayoff, isSingleLegPlayoffFinal]
  );

  // Match Stakes Consequence Matrix panel dynamically framing the 90 or 180 minute stakes
  const renderMatchStakes = (isLive: boolean = false) => {
    const higherLeague = getLeagueInfo(Math.max(1, gameState.club.tier - 1), gameState.club.country);
    const currentLeague = getLeagueInfo(gameState.club.tier, gameState.club.country);
    const lowerLeague = getLeagueInfo(gameState.club.tier + 1, gameState.club.country);
    const isRelegation = ddType === 'relegation';
    const isPlayoff = ddType === 'promotion_playoff';

    let stakesHeader = '';
    let stakesSubtitle = '';
    let winTitle = '';
    let winDesc = '';
    let drawTitle = '';
    let drawDesc = '';
    let lossTitle = '';
    let lossDesc = '';
    let lossBadgeColor = 'border-rose-200 bg-rose-50 text-rose-800';

    if (ddType === 'title') {
      const isTopFlight = gameState.club.tier === 1;
      stakesHeader = isTopFlight ? 'Matchday 34 · Title Decider Stakes' : 'Championship & Promotion Stakes';
      stakesSubtitle = isTopFlight
        ? `90 minutes to decide the national championship. You face ${oppClub.name} in the finale while direct rival ${rivalName} contests the crown.`
        : `Top 2 automatic promotion spots are locked. Today's duel determines who lifts the ${currentLeague?.name || 'League'} Championship Trophy.`;

      winTitle = isTopFlight ? 'League Champions' : 'Champions & Auto-Promotion';
      winDesc = isTopFlight
        ? `Finish 1st · Lift the ${currentLeague?.name || 'League'} Trophy · Gold Silverware & Continental Seed.`
        : `Finish 1st · Crowned Champions with Silverware · Direct promotion to ${higherLeague?.name || 'higher division'}.`;

      drawTitle = isTopFlight ? 'Title on GD / Runner-Up' : 'Promoted as Runner-Up';
      drawDesc = isTopFlight
        ? `Title decided by goal difference tiebreak vs ${rivalName}.`
        : `Finish 2nd · Automatic promotion to ${higherLeague?.name || 'higher division'} locked as Runner-Up!`;

      lossTitle = isTopFlight ? 'League Runner-Up' : 'Promoted as Runner-Up';
      lossDesc = isTopFlight
        ? `${rivalName} claims the title. You finish as official League Runner-Up.`
        : `Finish 2nd behind ${rivalName} · Automatic promotion to ${higherLeague?.name || 'higher division'} guaranteed!`;
      lossBadgeColor = isTopFlight ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900';
    } else if (isPlayoff) {
      stakesHeader = isTwoLegged ? 'Two-Legged Promotion Playoff Stakes' : 'Promotion Playoff Final Stakes';
      stakesSubtitle = `Winner takes the promotion ticket to ${higherLeague?.name || 'higher division'}. Loser remains in ${currentLeague?.name || 'current league'}.`;

      winTitle = `Promoted to ${higherLeague?.name || 'Higher Division'}`;
      winDesc = `Playoff Winners! Elevates ${userClub.name} into ${higherLeague?.name || 'the higher league'} for next season.`;

      drawTitle = isTwoLegged && currentLeg === 1 ? 'Level Heading to Leg 2' : 'Shootout Decider';
      drawDesc =
        isTwoLegged && currentLeg === 1
          ? 'Tie remains all square heading into the decisive home return leg (penalties only if level after 180\').'
          : isTwoLegged
          ? 'Aggregate deadlock after 180 minutes leads directly to a sudden-death penalty shootout.'
          : 'Deadlock after regulation leads directly to a sudden-death penalty shootout.';

      lossTitle = 'Playoff Finalist';
      lossDesc = `Remain in ${currentLeague?.name || 'current tier'} as playoff finalist for the upcoming campaign.`;
      lossBadgeColor = 'border-[#E6E3DC] bg-[#F6F5F1] text-[#18191F]';
    } else if (isRelegation) {
      if (isBottomTier) {
        stakesHeader = 'Pyramid Floor Sporting Survival Stakes';
        stakesSubtitle = `No lower division exists below ${currentLeague?.name || 'current league'}. Relegation here triggers immediate board dismissal.`;

        winTitle = 'Sporting Survival Secured';
        winDesc = 'Avoid the bottom dismissal zone · Retain managerial contract and board backing.';

        drawTitle = 'Survival on GD / Tiebreak';
        drawDesc = `Stay above ${rivalName} on points or goal difference to avoid the sacking line.`;

        lossTitle = 'Sacking Risk · Board Dismissal';
        lossDesc = `Finish in the bottom dismissal zone · The Board will immediately terminate your managerial contract for sporting failure.`;
        lossBadgeColor = 'border-rose-200 bg-rose-50 text-rose-900';
      } else if (isCrossTierPlayoff) {
        stakesHeader = isPlayoff ? 'Cross-Tier Promotion Playoff Stakes' : 'Cross-Tier Promotion Playoff · Relegation Decider Stakes';
        stakesSubtitle = isPlayoff
          ? `Two-legged playoff (2 Legs): You enter as the Challenger against Defender ${oppClub.name} to earn promotion to ${higherLeague?.name || 'the higher tier'}!`
          : `Two-legged survival playoff (2 Legs): You enter as the Defender to protect your place in ${currentLeague?.name || 'current tier'} against Challenger ${oppClub.name}.`;

        winTitle = isPlayoff ? `Promotion to ${higherLeague?.name || 'Higher Tier'}` : 'Survival Defended';
        winDesc = isPlayoff
          ? `Playoff victory as Challenger! Elevates ${userClub.name} into ${higherLeague?.name || 'the higher league'}.`
          : `Defeat Challenger ${oppClub.name} over 2 Legs · Maintain membership in ${currentLeague?.name || 'current tier'}.`;

        drawTitle = 'Penalties on Aggregate Tie';
        drawDesc = 'Aggregate deadlock resolved via sudden-death penalty shootout.';

        lossTitle = isPlayoff ? 'Promotion Denied' : `Relegation to ${lowerLeague?.name || 'Lower Tier'}`;
        lossDesc = isPlayoff
          ? `Playoff defeat as Challenger · Remain in ${currentLeague?.name || 'current tier'}.`
          : `Playoff defeat as Defender · Drop below the line into ${lowerLeague?.name || `Tier ${gameState.club.tier + 1}`}.`;
        lossBadgeColor = isPlayoff ? 'border-[#E6E3DC] bg-[#F6F5F1] text-[#18191F]' : 'border-rose-200 bg-rose-50 text-rose-900';
      } else {
        stakesHeader = 'Matchday 34 Survival Stakes';
        stakesSubtitle = `Direct duel against ${oppClub.name} with ${rivalName} battling simultaneously in the survival scrap.`;

        winTitle = 'Survival Secured';
        winDesc = `Defeat ${oppClub.name} · Stay above the relegation line in ${currentLeague?.name || 'current league'}.`;

        drawTitle = 'Survival on GD';
        drawDesc = `Maintain point or goal difference advantage over ${rivalName} to stay up.`;

        lossTitle = `Relegated to ${lowerLeague?.name || 'Lower Tier'}`;
        lossDesc = `Drop into the relegation zone · Relegated to ${lowerLeague?.name || `Tier ${gameState.club.tier + 1}`}.`;
        lossBadgeColor = 'border-rose-200 bg-rose-50 text-rose-900';
      }
    }

    // Determine live active card if isLive is true (include Leg 1 in 2-legged ties)
    let activeCard: 'win' | 'draw' | 'loss' | null = null;
    if (isLive) {
      const effectiveMe = isTwoLegged && currentLeg === 2 && leg1Result ? leg1Result.me + liveScore.me : liveScore.me;
      const effectiveOpp = isTwoLegged && currentLeg === 2 && leg1Result ? leg1Result.opp + liveScore.opp : liveScore.opp;
      if (effectiveMe > effectiveOpp) activeCard = 'win';
      else if (effectiveMe === effectiveOpp) activeCard = 'draw';
      else activeCard = 'loss';
    }

    if (isLive) {
      return (
        <div
          className="rounded-2xl border p-3 sm:p-3.5 space-y-2 w-full text-white"
          style={{
            backgroundColor: ddBrand.topBarBgHex,
            borderColor: ddBrand.borderHex,
          }}
        >
          {/* Dark Broadcast Stakes Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-6 h-6 rounded-lg border flex items-center justify-center text-[11px] shrink-0"
                style={{
                  backgroundColor: `${ddBrand.accentHex}1F`,
                  borderColor: `${ddBrand.accentHex}45`,
                  color: ddBrand.accentLightHex,
                }}
              >
                <i className="fa-solid fa-scale-balanced" />
              </div>
              <div className="min-w-0">
                <div className={`text-[9px] font-bold uppercase tracking-widest leading-none ${ddBrand.badgeTextClass}`}>
                  Match Stakes · Direct Duel Matrix
                </div>
                <h3 className="text-xs font-bold text-white mt-0.5 leading-snug truncate">
                  {stakesHeader}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 tabular-nums shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span>As It Stands ({matchMinute}')</span>
            </div>
          </div>

          <p className="text-[11px] text-white/65 font-normal leading-snug">
            {stakesSubtitle}
          </p>

          {/* 3 Dark Consequence Tiles: WIN | DRAW | LOSS */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* WIN */}
            <div
              className={`rounded-xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-300 border ${
                activeCard === 'win'
                  ? 'bg-emerald-500/15 border-emerald-400/75 shadow-[0_0_20px_rgba(16,185,129,0.14)]'
                  : 'bg-white/[0.03] border-white/10 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${activeCard === 'win' ? 'text-emerald-300' : 'text-emerald-400/80'}`}>
                    Victory
                  </span>
                  <i className={`fa-solid fa-trophy text-[11px] ${activeCard === 'win' ? 'text-emerald-300' : 'text-white/40'}`} />
                </div>
                <div className="text-xs font-bold text-white leading-snug">
                  {winTitle}
                </div>
              </div>
              <p className="text-[10px] text-white/65 mt-1.5 leading-normal font-normal">
                {winDesc}
              </p>
            </div>

            {/* DRAW */}
            <div
              className={`rounded-xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-300 border ${
                activeCard === 'draw'
                  ? 'bg-sky-500/15 border-sky-400/75 shadow-[0_0_20px_rgba(56,189,248,0.14)]'
                  : 'bg-white/[0.03] border-white/10 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${activeCard === 'draw' ? 'text-sky-300' : 'text-sky-400/80'}`}>
                    Draw
                  </span>
                  <i className={`fa-solid fa-handshake text-[11px] ${activeCard === 'draw' ? 'text-sky-300' : 'text-white/40'}`} />
                </div>
                <div className="text-xs font-bold text-white leading-snug">
                  {drawTitle}
                </div>
              </div>
              <p className="text-[10px] text-white/65 mt-1.5 leading-normal font-normal">
                {drawDesc}
              </p>
            </div>

            {/* LOSS */}
            <div
              className={`rounded-xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-300 border ${
                activeCard === 'loss'
                  ? 'bg-rose-500/15 border-rose-400/75 shadow-[0_0_20px_rgba(244,63,94,0.14)]'
                  : 'bg-white/[0.03] border-white/10 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${activeCard === 'loss' ? 'text-rose-300' : 'text-rose-400/80'}`}>
                    Defeat
                  </span>
                  <i className={`fa-solid fa-arrow-trend-down text-[11px] ${activeCard === 'loss' ? 'text-rose-300' : 'text-white/40'}`} />
                </div>
                <div className="text-xs font-bold text-white leading-snug">
                  {lossTitle}
                </div>
              </div>
              <p className="text-[10px] text-white/65 mt-1.5 leading-normal font-normal">
                {lossDesc}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 w-full">
        {/* Header with Icon */}
        <div className="flex items-center justify-between border-b border-[#E6E3DC] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 text-xs shrink-0">
              <i className="fa-solid fa-scale-balanced" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-sky-700 uppercase tracking-widest leading-none">
                Match Stakes · Direct Duel Matrix
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#18191F] mt-0.5 leading-snug truncate">
                {stakesHeader}
              </h3>
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] hidden sm:inline shrink-0">
            {isTwoLegged ? '180 Minutes' : '90 Minutes'}
          </span>
        </div>

        {/* Subtitle / Framing */}
        <p className="text-[11px] sm:text-xs text-[#4B5563] font-normal leading-relaxed">
          {stakesSubtitle}
        </p>

        {/* 3 Consequence Cards: WIN | DRAW | LOSS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="rounded-xl p-3 flex flex-col justify-between bg-emerald-50/70 border border-emerald-200">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Victory</span>
                <i className="fa-solid fa-trophy text-[11px] text-emerald-700" />
              </div>
              <div className="text-xs font-bold text-emerald-950 leading-snug">{winTitle}</div>
            </div>
            <p className="text-[10px] text-emerald-800 mt-1.5 leading-normal font-normal">{winDesc}</p>
          </div>

          <div className="rounded-xl p-3 flex flex-col justify-between bg-white border border-[#E6E3DC]">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800">Draw</span>
                <i className="fa-solid fa-handshake text-[11px] text-sky-700" />
              </div>
              <div className="text-xs font-bold text-[#18191F] leading-snug">{drawTitle}</div>
            </div>
            <p className="text-[10px] text-[#4B5563] mt-1.5 leading-normal font-normal">{drawDesc}</p>
          </div>

          <div className={`rounded-xl p-3 flex flex-col justify-between border ${lossBadgeColor}`}>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">Defeat</span>
                <i className="fa-solid fa-arrow-trend-down text-[11px] text-rose-700" />
              </div>
              <div className="text-xs font-bold leading-snug text-[#18191F]">{lossTitle}</div>
            </div>
            <p className="text-[10px] text-[#4B5563] mt-1.5 leading-normal font-normal">{lossDesc}</p>
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (opponentOvr) {
      setOpponentOvr(Math.min(99, Math.max(15, opponentOvr)));
    } else {
      setOpponentOvr(Math.min(99, Math.max(15, playerOvr - 5 + Math.floor(Math.random() * 8))));
    }
  }, [opponentOvr, playerOvr]);

  const executeMatch = (
    myEffectiveOvr: number,
    explicitOdds: ThreeWayOdds | null,
    directiveText: string,
    specialDesc: string
  ) => {
    setAppliedDirective(directiveText);

    const ovrDelta = myEffectiveOvr - localOpponentOvr;
    const odds =
      explicitOdds ||
      computeThreeWayOdds(ovrDelta, isRelegationSpecialistBoost ? 10 : 0);

    const matchOutcomeRoll = Math.random();
    let outcome: 'win' | 'draw' | 'loss';
    if (matchOutcomeRoll < odds.win) {
      outcome = 'win';
    } else if (matchOutcomeRoll < odds.win + odds.draw) {
      outcome = 'draw';
    } else {
      outcome = 'loss';
    }

    const isWin = outcome === 'win';
    const scoreline = generateRealisticMatchScoreline(outcome, ovrDelta, Math.random, gameState.tactic);
    const finalScoreMe = scoreline.me;
    const finalScoreOpp = scoreline.opp;

    const isDraw = finalScoreMe === finalScoreOpp;
    const isComeback = isWin && finalScoreOpp > 0 && Math.random() > 0.58;
    const oppComeback = !isWin && !isDraw && finalScoreMe > 0 && Math.random() > 0.58;

    const eventTimeline: { min: number, isMe: boolean, text: string }[] = [];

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
      let min = getUniqueMin(1, 89);
      if (isComeback) min = getUniqueMin(58, 90);
      else if (oppComeback) min = getUniqueMin(5, 45);
      eventTimeline.push({ min, isMe: true, text: `GOAL! ${userClub.name} scores!` });
    }
    for (let i = 0; i < finalScoreOpp; i++) {
      let min = getUniqueMin(1, 89);
      if (isComeback) min = getUniqueMin(5, 45);
      else if (oppComeback) min = getUniqueMin(58, 90);
      eventTimeline.push({ min, isMe: false, text: `GOAL! ${oppClub.name} scores.` });
    }
    eventTimeline.sort((a, b) => a.min - b.min);

    // Build description narrative
    let desc = specialDesc;
    if (isComeback) {
      desc = `Dramatic comeback victory! Down early, your squad rallied heroically under intense pressure!`;
    } else if (oppComeback) {
      desc = `Total second-half collapse. An early advantage slipped away in heartbreaking fashion.`;
    } else if (finalScoreMe >= 4 && finalScoreOpp <= 1) {
      desc = `Total masterclass! A breathtaking demolition on the biggest stage!`;
    } else if (finalScoreOpp >= 4 && finalScoreMe <= 1) {
      desc = `A chastening, heavy defeat. Completely outpowered across the pitch.`;
    } else if (finalScoreMe + finalScoreOpp >= 6) {
      desc = `An instant, breathless classic! An incredible high-scoring slugfest!`;
    }

    const useHalftimeCall = shouldPauseForHalftimeCall({
      kind: 'decision_day',
      isTwoLegged,
      currentLeg,
    });

    const finalizeWithScore = (
      finalMeVal: number,
      finalOppVal: number,
      finalNarrDesc: string,
      isComebackVal: boolean,
      oppComebackVal: boolean,
      allowLiveShootout = false
    ) => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      intervalRef.current = null;
      timeoutRef.current = null;
      pendingFinishRef.current = null;
      (pendingFinishRef as any)._resumeHalftime = null;
      setHalftimeContext(null);
      setMatchMinute(90);
      setLiveScore({ me: finalMeVal, opp: finalOppVal });

      if (isTwoLegged && currentLeg === 1) {
        setLiveArenaPhase('finished');
        const scoreStr = `${finalMeVal}-${finalOppVal}`;
        setLeg1Result({
          me: finalMeVal,
          opp: finalOppVal,
          score: scoreStr,
          tactic: directiveText || 'Directive',
        });
        setStage('leg1_summary');
        return;
      }

      const commitFinalResult = (
        wonActual: boolean,
        drawActual: boolean,
        scoreStr: string,
        finalDesc: string
      ) => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        intervalRef.current = null;
        timeoutRef.current = null;
        pendingFinishRef.current = null;
        setLiveArenaPhase('finished');
        setMatchResult({
          won: wonActual,
          draw: drawActual,
          isComeback: isComebackVal,
          oppComeback: oppComebackVal,
          score: scoreStr,
          description: finalDesc,
        });
        setStage('result');

        const confettiOutcome = resolveDecisionDayOutcome({
          ddType: normalizedDdType,
          isCrossTierPlayoff,
          isBottomTier,
          userPreGamePts: userPts,
          userPreGameGd: userGd,
          rivalPreGamePts: rivalPts,
          rivalPreGameGd: rivalGd,
          rivalName,
          opponentName: oppClub.name,
          wonMatch: wonActual,
          drawMatch: drawActual,
          userGoals: finalMeVal,
          oppGoals: finalOppVal,
          isShootout: Boolean(scoreStr && scoreStr.includes('pens')),
          regularSeasonPos: userPos,
        });
        const shouldCelebrateConfetti =
          confettiOutcome.userWonDuel || (normalizedDdType === 'title' && gameState.club.tier > 1);

        if (shouldCelebrateConfetti) {
          const duration = 4 * 1000;
          const animationEnd = Date.now() + duration;
          const defaults = { startVelocity: 40, spread: 360, ticks: 80, zIndex: 110 };
          confetti({
            particleCount: 200,
            spread: 120,
            origin: { y: 0.6 },
            colors: [theme.accentHex, '#ffffff', '#38BDF8'],
            zIndex: 110,
          });
          const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = setInterval(function () {
            const timeLeft = animationEnd - Date.now();
            if (timeLeft <= 0) {
              return clearInterval(intervalRef.current);
            }
            const particleCount = 70 * (timeLeft / duration);
            confetti(
              Object.assign({}, defaults, {
                particleCount,
                origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
              })
            );
            confetti(
              Object.assign({}, defaults, {
                particleCount,
                origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
              })
            );
          }, 250);
        }
      };

      let wonActual = finalMeVal > finalOppVal;
      let drawActual = finalMeVal === finalOppVal;
      let scoreStr = `${finalMeVal}-${finalOppVal}`;
      let finalDesc = finalNarrDesc;

      if (isTwoLegged && currentLeg === 2) {
        setLeg2Result({
          me: finalMeVal,
          opp: finalOppVal,
          score: scoreStr,
          tactic: directiveText || 'Directive',
        });

        const totalMe = (leg1Result?.me || 0) + finalMeVal;
        const totalOpp = (leg1Result?.opp || 0) + finalOppVal;

        if (totalMe === totalOpp) {
          const penAdv = Math.max(-0.08, Math.min(0.08, (matchdayPlayerOvr - localOpponentOvr) * 0.005));
          const wonPens = Math.random() < 0.5 + penAdv;
          const stdPairs = [
            [5, 4],
            [5, 3],
            [4, 3],
            [4, 2],
            [3, 2],
          ];
          const chosenPair = stdPairs[Math.floor(Math.random() * stdPairs.length)];
          const mePen = wonPens ? chosenPair[0] : chosenPair[1];
          const oppPen = wonPens ? chosenPair[1] : chosenPair[0];
          const pens = { mePen, oppPen, won: wonPens };
          wonActual = wonPens;
          drawActual = false;
          setPenaltyResult(pens);
          scoreStr = `${totalMe}-${totalOpp} (${mePen}-${oppPen} pens)`;
          finalDesc = wonPens
            ? `Tied ${totalMe}-${totalOpp} on aggregate! Your squad held their nerve to win ${mePen}-${oppPen} in the penalty shootout!`
            : `Heartbreak! Tied ${totalMe}-${totalOpp} on aggregate, but fell ${mePen}-${oppPen} in the penalty shootout.`;

          if (allowLiveShootout) {
            const seq = buildClubShootoutSequence(mePen, oppPen);
            setShootoutSequence(seq);
            setShootoutKickIndex(0);
            setLiveArenaPhase('shootout');
            setLiveEvents((prev) => [
              ...prev,
              { minute: 90, text: `Aggregate level at ${totalMe}–${totalOpp} — Sudden-death Penalty Shootout!` },
            ]);
            pendingFinishRef.current = () => commitFinalResult(wonActual, drawActual, scoreStr, finalDesc);

            let idx = 0;
            const stepKick = () => {
              if (idx >= seq.length) {
                safeVibrate([50, 50, 100]);
                timeoutRef.current = setTimeout(() => {
                  commitFinalResult(wonActual, drawActual, scoreStr, finalDesc);
                }, speedMultiplierRef.current === 3 ? 280 : 650);
                return;
              }
              const kick = seq[idx];
              idx += 1;
              setShootoutKickIndex(idx);
              const takerName = kick.taker === 'user' ? userClub.name : oppClub.name;
              const msg = kick.scored
                ? `Penalty Rd ${kick.round}: ${takerName} scores from the spot!`
                : `Penalty Rd ${kick.round}: ${takerName} denied from 12 yards!`;
              setRecentEvent(msg);
              setLiveEvents((prev) => [
                ...prev,
                { minute: 90, text: msg, isGoal: false, forUser: kick.taker === 'user' },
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
            return;
          }
        } else {
          wonActual = totalMe > totalOpp;
          drawActual = false;
          scoreStr = `${totalMe}-${totalOpp} agg.`;
          finalDesc = wonActual
            ? `Two-legged playoff triumph! ${totalMe}-${totalOpp} aggregate victory!`
            : `Playoff heartbreak. Defeated ${totalMe}-${totalOpp} on aggregate.`;
        }
      }

      commitFinalResult(wonActual, drawActual, scoreStr, finalDesc);
    };

    if (useHalftimeCall) {
      const fh = simulateFirstHalf({
        ovrDiff: ovrDelta,
        userClubName: userClub.name,
        oppClubName: oppClub.name,
      });

      let halftimeResolved = false;
      const resumeFromHalftime = (call: HalftimeTacticId, skipTicker: boolean) => {
        if (halftimeResolved) return;
        halftimeResolved = true;
        (pendingFinishRef as any)._resumeHalftime = null;
        setHalftimeContext(null);
        const sh = resolveSecondHalfAfterHalftimeCall({
          firstHalfMe: fh.meGoals,
          firstHalfOpp: fh.oppGoals,
          ovrDiff: ovrDelta,
          call,
          isKnockout: false,
          userClubName: userClub.name,
          oppClubName: oppClub.name,
          isRelegationSpecialistBoost,
        });

        const htIsWin = sh.finalMe > sh.finalOpp;
        const htIsDraw = sh.finalMe === sh.finalOpp;
        const htComeback = htIsWin && fh.meGoals < fh.oppGoals;
        const htOppComeback = !htIsWin && !htIsDraw && fh.meGoals > fh.oppGoals;
        const combinedDesc = [specialDesc, sh.tacticSummary].filter(Boolean).join(' ');

        const finalizeSh = (allowLiveShootout = false) => {
          if (!isTwoLegged && !isDirectHeadToHead) {
            setSimultaneousRivalScore(htIsWin ? '1-2' : htIsDraw ? '1-1' : '2-1');
          }
          finalizeWithScore(sh.finalMe, sh.finalOpp, combinedDesc, htComeback, htOppComeback, allowLiveShootout);
        };

        if (skipTicker) {
          finalizeSh(false);
          return;
        }

        pendingFinishRef.current = () => finalizeSh(false);
        const callLabel =
          call === 'push_higher' ? 'HT: Push Higher' : call === 'lock_down' ? 'HT: Lock Down' : 'HT: Hold Shape';
        setAppliedDirective(callLabel);
        setLiveArenaPhase('match');
        setRecentEvent(`46' - ${sh.tacticSummary}`);
        setLiveEvents((prev) => [...prev, { minute: 46, text: sh.tacticSummary }]);

        let currentMin = 45;
        let currentMe = fh.meGoals;
        let currentOpp = fh.oppGoals;
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(() => {
          const prevMin = currentMin;
          const step = speedMultiplierRef.current;
          currentMin = Math.min(90, currentMin + step);
          setMatchMinute(currentMin);

          if (!isTwoLegged && !isDirectHeadToHead) {
            if (prevMin < 52 && currentMin >= 52) {
              setSimultaneousRivalScore('1-1');
              const msg = `Simultaneous Rival: ${rivalName} level at 1-1!`;
              setRecentEvent(`52' - ${msg}`);
              setLiveEvents((prev) => [...prev, { minute: 52, text: msg, isRivalUpdate: true }]);
            }
            if (prevMin < 78 && currentMin >= 78) {
              const rivalFinal = htIsWin ? '1-2' : htIsDraw ? '1-1' : '2-1';
              setSimultaneousRivalScore(rivalFinal);
              const msg = `Simultaneous Rival: Late goal in ${rivalName} match (${rivalFinal})!`;
              setRecentEvent(`78' - ${msg}`);
              setLiveEvents((prev) => [...prev, { minute: 78, text: msg, isRivalUpdate: true }]);
            }
          }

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
          }

          if (currentMin >= 90) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            safeVibrate([50, 50, 100]);
            timeoutRef.current = setTimeout(() => {
              finalizeSh(true);
            }, speedMultiplierRef.current === 3 ? 280 : 650);
          }
        }, 45);
      };

      pendingFinishRef.current = () => resumeFromHalftime('hold_shape', true);
      (pendingFinishRef as any)._resumeHalftime = (call: HalftimeTacticId) =>
        resumeFromHalftime(call, false);

      setStage('match');
      setMatchMinute(1);
      setLiveScore({ me: 0, opp: 0 });
      setSimultaneousRivalScore('0-0');
      setShootoutSequence([]);
      setShootoutKickIndex(0);
      setLiveArenaPhase('match');
      setHalftimeContext(null);
      setRecentEvent('Kickoff whistle blown. Decision Day is underway!');
      setLiveEvents([{ minute: 1, text: 'Kickoff whistle blown — Decision Day is underway!' }]);

      let currentMin = 1;
      let currentMe = 0;
      let currentOpp = 0;
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        const prevMin = currentMin;
        const step = speedMultiplierRef.current;
        currentMin = Math.min(45, currentMin + step);
        setMatchMinute(currentMin);

        if (!isTwoLegged && !isDirectHeadToHead && prevMin < 24 && currentMin >= 24) {
          setSimultaneousRivalScore('0-1');
          const msg = `Simultaneous Rival: ${rivalName} trail 0-1!`;
          setRecentEvent(`24' - ${msg}`);
          setLiveEvents((prev) => [...prev, { minute: 24, text: msg, isRivalUpdate: true }]);
        }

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
        }

        if (currentMin >= 45) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setMatchMinute(45);
          setLiveScore({ me: fh.meGoals, opp: fh.oppGoals });
          setLiveArenaPhase('halftime');
          setRecentEvent(`45' HT — Halftime on Decision Day. Choose your second-half adjustment!`);
          setLiveEvents((prev) => [
            ...prev,
            { minute: 45, text: 'Half-Time whistle — Choose your second-half adjustment!' },
          ]);
          setHalftimeContext({ firstHalfMe: fh.meGoals, firstHalfOpp: fh.oppGoals });
        }
      }, 45);
      return;
    }

    // Begin match unfolding (Leg 1 of 2-legged playoff — World Cup 3D broadcast flow)
    setStage('match');
    setMatchMinute(1);
    setLiveScore({ me: 0, opp: 0 });
    setSimultaneousRivalScore('0-0');
    setShootoutSequence([]);
    setShootoutKickIndex(0);
    setLiveArenaPhase('match');
    setRecentEvent('Kickoff whistle blown. Decision Day is underway!');
    setLiveEvents([{ minute: 1, text: `Kickoff — Playoff First Leg away at ${oppClub.name}!` }]);

    let currentMin = 1;
    let currentMe = 0;
    let currentOpp = 0;

    const finalizeCurrentLeg = () =>
      finalizeWithScore(finalScoreMe, finalScoreOpp, desc, isComeback, oppComeback, false);

    pendingFinishRef.current = finalizeCurrentLeg;

    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      const prevMin = currentMin;
      const step = speedMultiplierRef.current;
      currentMin = Math.min(90, currentMin + step);
      setMatchMinute(currentMin);

      if (!isTwoLegged && !isDirectHeadToHead) {
        if (prevMin < 24 && currentMin >= 24) {
          setSimultaneousRivalScore('0-1');
          const msg = `Simultaneous Rival: ${rivalName} trail 0-1!`;
          setRecentEvent(`24' - ${msg}`);
          setLiveEvents((prev) => [...prev, { minute: 24, text: msg, isRivalUpdate: true }]);
        }
        if (prevMin < 52 && currentMin >= 52) {
          setSimultaneousRivalScore('1-1');
          const msg = `Simultaneous Rival: ${rivalName} level at 1-1!`;
          setRecentEvent(`52' - ${msg}`);
          setLiveEvents((prev) => [...prev, { minute: 52, text: msg, isRivalUpdate: true }]);
        }
        if (prevMin < 78 && currentMin >= 78) {
          const rivalFinal = isWin ? '1-2' : isDraw ? '1-1' : '2-1';
          setSimultaneousRivalScore(rivalFinal);
          const msg = `Simultaneous Rival: Late goal in ${rivalName} match (${rivalFinal})!`;
          setRecentEvent(`78' - ${msg}`);
          setLiveEvents((prev) => [...prev, { minute: 78, text: msg, isRivalUpdate: true }]);
        }
      }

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
      }

      if (currentMin >= 90) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        safeVibrate([50, 50, 100]);
        timeoutRef.current = setTimeout(() => {
          finalizeCurrentLeg();
        }, speedMultiplierRef.current === 3 ? 280 : 650);
      }
    }, 45);
  };

  const handleSkipBroadcast = () => {
    const finish = pendingFinishRef.current;
    if (finish) {
      pendingFinishRef.current = null;
      finish();
    }
  };

  const isRelegationSpecialistBoost = ddType === 'relegation' && gameState.currentCoach?.strength === 'Relegation Specialist';

  const readiness = useMemo(
    () =>
      computeMatchdayReadinessModifier({
        morale: gameState.club.morale,
        hasCoach: Boolean(gameState.currentCoach),
        hasNewManagerBounce: Boolean(gameState.hasNewManagerBounce),
        isUnderdog: playerOvr < localOpponentOvr,
        hiddenAttributes: gameState.currentCoach?.hiddenAttributes,
      }),
    [
      gameState.club.morale,
      gameState.currentCoach,
      gameState.hasNewManagerBounce,
      playerOvr,
      localOpponentOvr,
    ]
  );

  const matchdayPlayerOvr = Math.min(100, Math.max(10, playerOvr + readiness.totalOvrMod));

  const getStyleOffset = (choice: string) =>
    getTacticalStyleOffset(choice, gameState.tactic, gameState.currentCoach?.style);

  const calcThreeWay = (ovrMod: number): ThreeWayOdds =>
    computeThreeWayOdds(
      matchdayPlayerOvr + ovrMod - localOpponentOvr,
      isRelegationSpecialistBoost ? 10 : 0
    );

  const getRpsOdds = (choice: string): ThreeWayOdds => {
    const adv = getTacticalAdvantage(choice, oppTacticInfo.en);
    const mod = getStyleOffset(choice) + adv * 6.0;
    return calcThreeWay(mod);
  };

  const formatThreeWayLabel = (odds: ThreeWayOdds) =>
    `${odds.winPct}% Win · ${odds.drawPct}% Draw`;

  const getRpsColor = (choice: string) => {
    if (!canSeeOdds) return 'text-[#6B7280]';
    const prob = getRpsOdds(choice).winPct;
    if (prob >= 48) return 'text-emerald-700';
    if (prob <= 28) return 'text-rose-700';
    return 'text-sky-700';
  };

  const handleProceedToLeg2 = () => {
    setCurrentLeg(2);
    setMatchMinute(0);
    setLiveScore({ me: 0, opp: 0 });
    setSimultaneousRivalScore('0-0');
    setRecentEvent(null);
    const tactics = [
      { en: 'Gegenpressing', de: 'Gegenpressing' },
      { en: 'Direct Counter', de: 'Direktes Konterspiel' },
      { en: 'Park the Bus', de: 'Catenaccio' },
      { en: 'Tiki-Taka', de: 'Tiki-Taka' }
    ];
    setOppTacticInfo(tactics[Math.floor(Math.random() * tactics.length)]);
    setStage('choice');
  };

  const handleTacticalDuelChoice = (choice: string) => {
    setDecisionChoice(99);
    const styleOffset = getStyleOffset(choice);
    const adv = getTacticalAdvantage(choice, oppTacticInfo.en);
    const myEffectiveOvr = matchdayPlayerOvr + styleOffset + adv * 6.0;
    let specialDesc = '';

    if (adv === 1 && styleOffset >= 2) {
      specialDesc = `Tactical Masterclass! Your squad & coach executed ${choice} flawlessly and dismantled their ${oppTacticInfo.en}!`;
    } else if (adv === 1 && styleOffset <= -2) {
      specialDesc = `Bold Tactical Counter! Your ${choice} neutralized their ${oppTacticInfo.en} despite an unfamiliar system!`;
    } else if (adv === 1) {
      specialDesc = `Tactical Masterclass! Your ${choice} dismantled their ${oppTacticInfo.en}!`;
    } else if (adv === -1 && styleOffset <= -2) {
      specialDesc = `Total Tactical Collapse! Ordering ${choice} clashed with your club & coach philosophy and walked right into their ${oppTacticInfo.en}!`;
    } else if (adv === -1) {
      specialDesc = `Tactical Disaster! Their ${oppTacticInfo.en} countered your ${choice}!`;
    } else if (styleOffset <= -3) {
      specialDesc = `System Mismatch! Your squad & coach looked disjointed playing ${choice} against their ${oppTacticInfo.en}.`;
    } else if (styleOffset >= 3) {
      specialDesc = `Fluid Identity! Your squad & coach were in complete harmony executing ${choice}.`;
    } else {
      specialDesc = `A gritty, evenly matched tactical battle.`;
    }

    executeMatch(myEffectiveOvr, null, `Directive: ${choice}`, specialDesc);
  };

  const getDynamicMods = (pOvr: number, oOvr: number, oName: string, oppTac: string) => {
    const diff = pOvr - oOvr;
    const seed = (oName.charCodeAt(0) + pOvr) % 3;

    const routineFit = getStyleOffset(gameState.tactic) + getTacticalAdvantage(gameState.tactic, oppTac) * 4.5;
    const kloppFit = getStyleOffset('Gegenpressing') + getTacticalAdvantage('Gegenpressing', oppTac) * 4.5;
    const pepFit = getStyleOffset('Tiki-Taka') + getTacticalAdvantage('Tiki-Taka', oppTac) * 4.5;
    const mourinhoFit =
      Math.max(getStyleOffset('Park the Bus'), getStyleOffset('Direct Counter')) +
      getTacticalAdvantage('Park the Bus', oppTac) * 4.5;

    let safeGood = Number((routineFit + 1.5 + seed * 0.3).toFixed(1));
    let safeBad = Number((routineFit - 2.0 - seed * 0.3).toFixed(1));
    let emoGood = Number((kloppFit + 4.0 + seed * 0.5).toFixed(1));
    let emoBad = Number((kloppFit - 4.0 - seed * 0.5).toFixed(1));
    let tacGood = Number((pepFit + 6.0 + seed * 0.5).toFixed(1));
    let tacBad = Number((pepFit - 4.5 - seed * 0.5).toFixed(1));
    let rattleGood = Number((mourinhoFit + 2.5 + seed * 0.4).toFixed(1));
    let rattleBad = Number((mourinhoFit - 3.0 - seed * 0.4).toFixed(1));

    if (diff < -4) { emoGood += 1.5; tacGood += 2.0; }
    return { safeGood, safeBad, emoGood, emoBad, tacGood, tacBad, rattleGood, rattleBad };
  };

  const mods = getDynamicMods(matchdayPlayerOvr, localOpponentOvr, opponentName || 'Rival', oppTacticInfo.en);

  const blendThreeWay = (probGood: number, goodMod: number, badMod: number): ThreeWayOdds => {
    const g = calcThreeWay(goodMod);
    const b = calcThreeWay(badMod);
    const win = probGood * g.win + (1 - probGood) * b.win;
    const draw = probGood * g.draw + (1 - probGood) * b.draw;
    const loss = Math.max(0, 1 - win - draw);
    const winPct = Math.round(win * 100);
    const drawPct = Math.round(draw * 100);
    return { win, draw, loss, winPct, drawPct, lossPct: Math.max(0, 100 - winPct - drawPct) };
  };

  const netSafeOdds = blendThreeWay(0.75, mods.safeGood, mods.safeBad);
  const netEmoOdds = blendThreeWay(0.55, mods.emoGood, mods.emoBad);
  const netTacOdds = blendThreeWay(0.38, mods.tacGood, mods.tacBad);
  const netRattleOdds = blendThreeWay(0.62, mods.rattleGood, mods.rattleBad);
  const setPieceOdds = computeSetPieceThreeWayOdds(matchdayPlayerOvr - localOpponentOvr);

  const handleChoice = (choiceIndex: number) => {
    setDecisionChoice(choiceIndex);
    let myEffectiveOvr = matchdayPlayerOvr;
    let resultDesc = '';
    let explicitOdds: ThreeWayOdds | null = null;
    let dirName = '';

    const rand = Math.random();

    switch (choiceIndex) {
      case 6: // MP Boost
        if ((gameState.skillPoints || 0) < 5) return;
        myEffectiveOvr += 12;
        dirName = 'Directive: Masterclass Blueprint (+12 OVR)';
        resultDesc = 'Masterclass tactical plan executed flawlessly (+12 OVR).';
        break;

      case 1: // Trust the Routine
        dirName = 'Directive: Trust the Routine';
        if (rand < 0.75) {
          myEffectiveOvr += mods.safeGood;
          resultDesc = `The squad stayed composed and executed their club identity (${mods.safeGood >= 0 ? '+' : ''}${mods.safeGood} OVR).`;
        } else {
          myEffectiveOvr += mods.safeBad;
          resultDesc = `The squad struggled to impose their routine against the opposition (${mods.safeBad >= 0 ? '+' : ''}${mods.safeBad} OVR).`;
        }
        break;

      case 2: // Emotional Speech
        dirName = 'Directive: High-Intensity Speech';
        if (rand < 0.55) {
          myEffectiveOvr += mods.emoGood;
          resultDesc = `Relentless pressing energy (${mods.emoGood >= 0 ? '+' : ''}${mods.emoGood} OVR).`;
        } else {
          myEffectiveOvr += mods.emoBad;
          resultDesc = `Over-emotional pressing left gaps in transition (${mods.emoBad >= 0 ? '+' : ''}${mods.emoBad} OVR).`;
        }
        break;

      case 3: // Tactical Shift
        dirName = 'Directive: Last-Minute Tactical Shift';
        if (rand < 0.38) {
          myEffectiveOvr += mods.tacGood;
          resultDesc = `Positional masterstroke confounded the opponent (${mods.tacGood >= 0 ? '+' : ''}${mods.tacGood} OVR).`;
        } else {
          myEffectiveOvr += mods.tacBad;
          resultDesc = `Overthought the system — confusion in transition (${mods.tacBad >= 0 ? '+' : ''}${mods.tacBad} OVR).`;
        }
        break;

      case 4: // Mind Games
        dirName = 'Directive: Press Mind Games';
        if (rand < 0.62) {
          myEffectiveOvr += mods.rattleGood;
          resultDesc = `Pragmatic siege mentality rattled the opposition (${mods.rattleGood >= 0 ? '+' : ''}${mods.rattleGood} OVR).`;
        } else {
          myEffectiveOvr += mods.rattleBad;
          resultDesc = `Public comments backfired and disrupted squad rhythm (${mods.rattleBad >= 0 ? '+' : ''}${mods.rattleBad} OVR).`;
        }
        break;

      case 5: // Set-pieces
        dirName = 'Directive: Set-Piece Chaos Focus';
        explicitOdds = setPieceOdds;
        resultDesc = 'Dedicated preparation on dead-ball deliveries all week.';
        break;
    }

    executeMatch(myEffectiveOvr, explicitOdds, dirName, resultDesc);
  };

  // Single source of truth for resolving Decision Day outcomes (shared with App.tsx)
  const resolvedOutcome = useMemo(() => {
    if (!matchResult) return null;
    const isShootout = Boolean(matchResult.score && matchResult.score.includes('pens'));
    return resolveDecisionDayOutcome({
      ddType: normalizedDdType,
      isCrossTierPlayoff,
      isBottomTier,
      userPreGamePts: userPts,
      userPreGameGd: userGd,
      rivalPreGamePts: rivalPts,
      rivalPreGameGd: rivalGd,
      rivalName,
      opponentName: oppClub.name,
      wonMatch: Boolean(matchResult.won),
      drawMatch: Boolean(matchResult.draw),
      userGoals: liveScore.me,
      oppGoals: liveScore.opp,
      isShootout,
      regularSeasonPos: userPos,
    });
  }, [
    matchResult,
    ddType,
    isCrossTierPlayoff,
    isBottomTier,
    userPts,
    userGd,
    rivalPts,
    rivalGd,
    rivalName,
    oppClub.name,
    liveScore.me,
    liveScore.opp,
    userPos,
  ]);
  const didWinDuel = Boolean(resolvedOutcome?.userWonDuel);


  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: 'linear' }}
      className="fixed inset-0 bg-[#18191F]/72 z-[60] flex flex-col items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto overscroll-contain"
     role="dialog" aria-modal="true">
      <motion.div
        initial={{ scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full ${
          stage === 'match'
            ? 'max-w-3xl shadow-[0_28px_80px_rgba(0,0,0,0.62)]'
            : 'max-w-2xl bg-white border-[#E6E3DC] shadow-[0_24px_70px_rgba(24,25,31,0.18)]'
        } rounded-[22px] sm:rounded-[30px] border relative flex flex-col h-[92vh] sm:h-auto max-h-[92vh] sm:max-h-[90vh] min-h-0 my-auto overflow-hidden text-left shrink-0`}
        style={
          stage === 'match'
            ? {
                backgroundColor: ddBrand.shellBgHex,
                borderColor: ddBrand.borderHex,
              }
            : undefined
        }
      >
        {/* Competition Brand Top Signature Hairline */}
        <div
          className="absolute top-0 inset-x-0 h-1 z-30"
          style={{ background: ddBrand.topStripeGradient }}
        />

        {/* ========================================================================= */}
        {/* STAGE 1: TACTICAL RECOMMENDATIONS FOR HEAD COACH                          */}
        {/* ========================================================================= */}
        {stage === 'choice' && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden" data-competition-brand={ddBrand.id}>
            {/* Header: Competition-Branded Decision Day Stakes */}
            <div
              className="shrink-0 relative z-20 border-b px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-3 text-left text-white overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${ddBrand.topBarBgHex} 0%, ${ddBrand.shellBgHex} 64%, ${ddBrand.accentDarkHex} 100%)`,
                borderColor: ddBrand.borderHex,
              }}
            >
              <div
                className="absolute -right-12 -top-12 w-44 h-44 rounded-full blur-2xl pointer-events-none opacity-25"
                style={{ background: ddBrand.accentHex }}
              />
              <div className="relative z-10 flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                <div className="relative shrink-0 hidden sm:block">
                  {ddType === 'title' ? (
                    <PrestigeTrophy
                      type={ddType}
                      size={Math.min(theme.trophyHeight, 44)}
                      className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                    />
                  ) : isPlayoff ? (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-300 text-lg">
                      <i className="fa-solid fa-arrow-trend-up" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-rose-300 text-lg">
                      <i className="fa-solid fa-shield-halved" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 flex-wrap text-[10px] font-semibold uppercase tracking-wider text-white/75">
                    <span className={`font-bold ${ddBrand.badgeTextClass}`}>
                      {ddBrand.tagline}
                    </span>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <span className="text-white/90">
                      {isTwoLegged
                        ? currentLeg === 1
                          ? 'Leg 1 of 2 (Away)'
                          : 'Leg 2 of 2 (Home)'
                        : isPlayoff
                        ? 'Post-Season Knockout Tie'
                        : 'Matchday 34 · Final'}
                    </span>
                    {isModActive && (
                      <div
                        className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center shrink-0"
                        title="Official Broadcast"
                        aria-label="Official Broadcast"
                      >
                        <BroadcastBadge country={gameState.club.country} competitionId={ddType} isModActive={isModActive} tier={gameState.club.tier} />
                      </div>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white tracking-tight leading-snug sm:leading-tight flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-white/25 inline-flex items-center justify-center shrink-0">
                      <CompetitionLogo
                        kind="league"
                        country={gameState.club.country || 'GER'}
                        tier={gameState.club.tier}
                        isModActive={Boolean(isModActive)}
                        alt={ddLeagueName}
                        showTierBadgeFallback={true}
                        className="w-full h-full object-contain"
                        data-testid="dd-stage1-comp-logo"
                      />
                    </span>
                    <span className="sm:truncate">
                      {isTwoLegged
                        ? ddType === 'relegation'
                          ? currentLeg === 1
                            ? 'Relegation Playoff · First Leg'
                            : 'Relegation Playoff · Second Leg Decider'
                          : currentLeg === 1
                          ? 'Promotion Playoff · First Leg'
                          : 'Promotion Playoff · Second Leg Decider'
                        : isPlayoff
                        ? 'Promotion Playoff Final'
                        : ddType === 'relegation'
                        ? isBottomTier
                          ? 'Pyramid Floor Survival Duel'
                          : isCrossTierPlayoff
                          ? 'Relegation Playoff Decider'
                          : 'Board Survival Battle'
                        : 'Championship Decider'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-white/75 mt-0.5 font-normal leading-snug">
                    <strong className="text-white/95 font-semibold">{ddLeagueName}</strong> ·{' '}
                    {isTwoLegged
                      ? currentLeg === 1
                        ? `First leg away at ${oppClub.name}. Set your gameplan before returning home.`
                        : `Decisive second leg at home. Aggregate score determines promotion or survival.`
                      : isPlayoff
                      ? `Winner takes the promotion ticket to the higher league.`
                      : ddType === 'relegation'
                      ? isBottomTier
                        ? `Pyramid floor: Avoid the bottom-three dismissal zone to preserve your contract.`
                        : isCrossTierPlayoff
                        ? `Two-legged playoff decider against ${oppClub.name} to retain your league status.`
                        : `High-stakes survival duel to escape the relegation zone on Matchday 34.`
                      : `Final 90 minutes to decide the league championship.`}
                  </p>
                </div>
              </div>

              {/* Head Coach Readout (Desktop) */}
              <div className="relative z-10 hidden sm:block bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-right shrink-0">
                <div className="text-[9px] text-white/60 uppercase tracking-wider font-semibold">Head Coach</div>
                <div className="text-xs font-bold text-white truncate max-w-[145px] mt-0.5">
                  {gameState.currentCoach?.name || 'Head Coach'}
                </div>
                <div className="text-[10px] text-white/65 truncate max-w-[145px]">
                  {gameState.currentCoach?.role || 'Tactical Lead'}
                </div>
              </div>
            </div>

            {/* Scrollable Body Container */}
            <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 custom-scrollbar relative z-10 text-left">
              {/* First Leg Aggregate Status Banner for Leg 2 */}
              {isTwoLegged && currentLeg === 2 && leg1Result && (
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-sky-700 font-bold text-[11px] sm:text-xs shrink-0">
                      Leg 2
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#18191F] uppercase tracking-wider">
                        Second Leg (Home Decider)
                      </div>
                      <div className="text-[11px] text-[#4B5563] mt-0.5">
                        First Leg: <strong className="text-[#18191F]">{oppClub.name} {leg1Result.opp} – {leg1Result.me} {userClub.name}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] uppercase font-bold text-[#6B7280] tracking-wider">Agg</span>
                    <span className="text-xs sm:text-sm font-black text-amber-800 font-mono tabular-nums bg-white px-2.5 py-1 rounded-xl border border-amber-200 whitespace-nowrap">
                      {leg1Result.me} – {leg1Result.opp}
                    </span>
                  </div>
                </div>
              )}

              {/* Matchup Card */}
              <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4">
                  {(() => {
                    const isAwayLeg1 = isTwoLegged && currentLeg === 1;
                    const first = isAwayLeg1
                      ? { club: oppClub, ovr: localOpponentOvr, isUser: false }
                      : { club: userClub, ovr: playerOvr, isUser: true };
                    const second = isAwayLeg1
                      ? { club: userClub, ovr: playerOvr, isUser: true }
                      : { club: oppClub, ovr: localOpponentOvr, isUser: false };
                    return (
                      <>
                        <div className="flex flex-col items-center text-center min-w-0">
                          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                            <ClubLogo
                              name={first.club.name}
                              id={first.club.id}
                              color={first.club.color}
                              logo={first.club.logo}
                              fallbackLogo={first.club.fallbackLogo}
                              isModActive={isModActive}
                              className="w-full h-full object-contain"
                              fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                            />
                          </div>
                          <div className={`text-lg sm:text-2xl font-extrabold tabular-nums leading-none ${first.isUser ? 'text-emerald-700' : 'text-[#4B5563]'}`}>
                            {first.ovr} <span className={`text-[11px] font-bold uppercase tracking-wider ${first.isUser ? 'text-emerald-700/75' : 'text-[#6B7280]'}`}>OVR</span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words mt-1">{first.club.name}</div>
                        </div>

                        <div className="flex flex-col items-center justify-center shrink-0">
                          <span className="text-[11px] font-black text-[#6B7280] uppercase tracking-widest bg-white border border-[#E6E3DC] rounded-lg px-2.5 py-1 shadow-2xs whitespace-nowrap">
                            VS
                          </span>
                        </div>

                        <div className="flex flex-col items-center text-center min-w-0">
                          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                            <ClubLogo
                              name={second.club.name}
                              id={second.club.id}
                              color={second.club.color}
                              logo={second.club.logo}
                              fallbackLogo={second.club.fallbackLogo}
                              isModActive={isModActive}
                              className="w-full h-full object-contain"
                              fallbackClassName="w-10 h-10 sm:w-12 sm:h-12 text-xs sm:text-sm rounded-full flex items-center justify-center font-bold text-white shrink-0"
                            />
                          </div>
                          <div className={`text-lg sm:text-2xl font-extrabold tabular-nums leading-none ${second.isUser ? 'text-emerald-700' : 'text-[#4B5563]'}`}>
                            {second.ovr} <span className={`text-[11px] font-bold uppercase tracking-wider ${second.isUser ? 'text-emerald-700/75' : 'text-[#6B7280]'}`}>OVR</span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words mt-1">{second.club.name}</div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Pre-Match Table Context & Stakes Banner inside Matchup Card */}
                <div className="pt-2.5 border-t border-[#E6E3DC] flex flex-col items-center justify-center text-center gap-1.5">
                  <div
                    data-testid="dd-prematch-standings"
                    className="text-[11px] font-semibold text-[#4B5563] tabular-nums flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5"
                  >
                    {!isTwoLegged ? (
                      <>
                        <span className="uppercase tracking-wider text-[10px] font-bold text-[#6B7280]">After MD 33</span>
                        <span className="text-[#D1CEC7]">·</span>
                        <span>
                          <strong className="text-[#18191F]">{userClub.name}</strong> {userPts} pts ({userGd >= 0 ? `+${userGd}` : userGd} GD)
                        </span>
                        <span className="text-[#D1CEC7]">vs</span>
                        <span>
                          <strong className="text-[#18191F]">{rivalName}</strong> {rivalPts} pts ({rivalGd >= 0 ? `+${rivalGd}` : rivalGd} GD)
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="uppercase tracking-wider text-[10px] font-bold text-[#6B7280]">After 34 Matchdays</span>
                        <span className="text-[#D1CEC7]">·</span>
                        <span>
                          <strong className="text-[#18191F]">{userClub.name}</strong> #{userPos} · {userPts} pts ({userGd >= 0 ? `+${userGd}` : userGd} GD)
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-amber-900 flex items-center justify-center text-center gap-1.5 px-3 py-1 bg-amber-50/90 border border-amber-200/90 rounded-xl">
                    <i
                      className={`fa-solid ${
                        ddType === 'title'
                          ? 'fa-trophy text-amber-600'
                          : ddType === 'promotion_playoff'
                          ? 'fa-arrow-trend-up text-emerald-600'
                          : 'fa-shield-halved text-rose-600'
                      } text-[11px]`}
                    />
                    <span>
                      {getDecisionDayStakesSummary({
                        ddType: normalizedDdType,
                        tier: gameState.club.tier,
                        isBottomTier,
                        isCrossTierPlayoff,
                        userPts,
                        userGd,
                        rivalPts,
                        rivalGd,
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tactical Directives / Recommendation Choice */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs px-0.5">
                  <span className="font-bold text-[#18191F] flex items-center gap-1.5 min-w-0">
                    <i className="fa-solid fa-clipboard-check text-sky-600 text-xs shrink-0" />
                    <span className="leading-tight">Tactical Recommendation for Head Coach</span>
                  </span>
                  <span className="text-[#6B7280] text-[10px] font-semibold uppercase tracking-wider shrink-0">
                    {isTacticalDuel ? 'Counter System' : 'Strategic Directive'}
                  </span>
                </div>

                {/* Scout Insight & Identity Alignment Bar */}
                <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-xl px-3 py-2 text-[11px] flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#4B5563] flex items-center gap-1.5 flex-wrap">
                      <i className="fa-solid fa-compass text-sky-600 text-[11px]" />
                      <span>Philosophy: <strong className="text-[#18191F] font-semibold">{gameState.tactic || 'Total Football'}</strong></span>
                      <span className="text-[#D1CEC7]">·</span>
                      <span>Coach: <strong className="text-sky-700 font-semibold">{gameState.currentCoach?.style || 'Interim'}</strong></span>
                    </span>
                    {hasTacticalGeniusPerk ? (
                      <span className="font-semibold text-[#18191F]">
                        <i className="fa-solid fa-chess-knight text-amber-600 text-[10px] mr-1" />
                        Tactical Genius: Opponent plays <strong className="text-amber-700 font-semibold">{oppTacticInfo.en}</strong>
                      </span>
                    ) : coachUnderstandsOpponent ? (
                      <span className="font-semibold text-sky-800">
                        <i className="fa-solid fa-chess text-sky-600 text-[10px] mr-1" />
                        Tactical Master Coach decoded <strong className="text-amber-700 font-semibold">{oppTacticInfo.en}</strong>
                      </span>
                    ) : isTacticalMasterCoach ? (
                      <span className="text-[#6B7280] italic">
                        <i className="fa-solid fa-lock text-[10px] mr-1" />
                        Coach couldn't decode {oppClub.name} · Activate 'Tactical Genius' perk for all odds
                      </span>
                    ) : (
                      <span className="text-[#6B7280] italic">
                        <i className="fa-solid fa-lock text-[10px] mr-1" />
                        Activate 'Tactical Genius' manager perk to reveal opponent system &amp; odds
                      </span>
                    )}
                  </div>
                  {readiness.breakdown.length > 0 && (
                    <div className="pt-1.5 border-t border-[#E6E3DC]/80 flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
                      <span className="text-[#6B7280] font-medium">
                        Matchday Readiness:{' '}
                        <strong className={readiness.totalOvrMod >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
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

                {/* Tactical Selections: Crisp 2-Column Executive Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {isTacticalDuel ? (
                    <>
                      {[
                        {
                          id: 'Gegenpressing' as const,
                          label: 'Gegenpressing',
                          desc: 'Beats Tiki-Taka · Vulnerable to Counter',
                          icon: 'fa-bolt',
                          iconCls: 'bg-amber-50 text-amber-700 border-amber-200',
                          spanFull: false,
                        },
                        {
                          id: 'Direct Counter' as const,
                          label: 'Direct Counter',
                          desc: 'Beats Gegenpress · Vulnerable to Catenaccio',
                          icon: 'fa-crosshairs',
                          iconCls: 'bg-rose-50 text-rose-700 border-rose-200',
                          spanFull: false,
                        },
                        {
                          id: 'Catenaccio' as const,
                          label: 'Catenaccio (Park the Bus)',
                          desc: 'Beats Direct Counter · Vulnerable to Tiki-Taka',
                          icon: 'fa-shield-halved',
                          iconCls: 'bg-slate-100 text-slate-700 border-slate-200',
                          spanFull: false,
                        },
                        {
                          id: 'Tiki-Taka' as const,
                          label: 'Tiki-Taka',
                          desc: 'Beats Catenaccio · Vulnerable to Gegenpress',
                          icon: 'fa-diagram-project',
                          iconCls: 'bg-sky-50 text-sky-700 border-sky-200',
                          spanFull: false,
                        },
                        {
                          id: 'Total Football' as const,
                          label: 'Total Football',
                          desc: 'Fluid positional play · Dependent on philosophy & coach',
                          icon: 'fa-scale-balanced',
                          iconCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                          spanFull: true,
                        },
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleTacticalDuelChoice(item.id)}
                          className={`${item.spanFull ? 'sm:col-span-2' : ''} w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/30 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 group cursor-pointer active:scale-[0.99]`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[11px] shrink-0 ${item.iconCls}`}>
                              <i className={`fa-solid ${item.icon}`} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors leading-tight sm:truncate">
                                {item.label}
                              </div>
                              <div className="text-[10.5px] sm:text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                                {item.desc}
                              </div>
                            </div>
                          </div>
                          <div className={`text-[11px] tabular-nums font-bold px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-[#E6E3DC] whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0 ${getRpsColor(item.id)}`}>
                            {canSeeOdds ? formatThreeWayLabel(getRpsOdds(item.id)) : '???'}
                          </div>
                        </button>
                      ))}
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleChoice(1)}
                        className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/30 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-compass" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#18191F] text-xs group-hover:text-emerald-700 transition-colors leading-tight sm:truncate">
                              Trust the Routine ({gameState.tactic || 'Club Identity'})
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                              Ancelotti calm · Philosophy &amp; coach synergy
                            </div>
                          </div>
                        </div>
                        <div className={`text-[11px] tabular-nums font-bold px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-[#E6E3DC] whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0 ${canSeeOdds ? 'text-emerald-700' : 'text-[#6B7280]'}`}>
                          {canSeeOdds ? formatThreeWayLabel(netSafeOdds) : '???'}
                        </div>
                      </button>

                      <button
                        onClick={() => handleChoice(2)}
                        className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/30 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-fire" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#18191F] text-xs group-hover:text-amber-700 transition-colors leading-tight sm:truncate">
                              Emotional War Cry (Gegenpress)
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                              Klopp intensity · Clashes with Low Block
                            </div>
                          </div>
                        </div>
                        <div className={`text-[11px] tabular-nums font-bold px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-[#E6E3DC] whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0 ${canSeeOdds ? 'text-amber-700' : 'text-[#6B7280]'}`}>
                          {canSeeOdds ? formatThreeWayLabel(netEmoOdds) : '???'}
                        </div>
                      </button>

                      <button
                        onClick={() => handleChoice(3)}
                        className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/30 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-diagram-project" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#18191F] text-xs group-hover:text-sky-700 transition-colors leading-tight sm:truncate">
                              System Overhaul (Tiki-Taka)
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                              Pep overload · Clashes with Counter &amp; Low Block
                            </div>
                          </div>
                        </div>
                        <div className={`text-[11px] tabular-nums font-bold px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-[#E6E3DC] whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0 ${canSeeOdds ? 'text-amber-700' : 'text-[#6B7280]'}`}>
                          {canSeeOdds ? formatThreeWayLabel(netTacOdds) : '???'}
                        </div>
                      </button>

                      <button
                        onClick={() => handleChoice(4)}
                        className="w-full bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#E6E3DC] hover:border-[#18191F]/30 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 group cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-shield-halved" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#18191F] text-xs group-hover:text-sky-700 transition-colors leading-tight sm:truncate">
                              Press Mind Games (Low Block)
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-[#6B7280] mt-0.5 leading-snug">
                              Mourinho siege · Clashes with Press &amp; Tiki-Taka
                            </div>
                          </div>
                        </div>
                        <div className={`text-[11px] tabular-nums font-bold px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-[#E6E3DC] whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0 ${canSeeOdds ? 'text-sky-700' : 'text-[#6B7280]'}`}>
                          {canSeeOdds ? formatThreeWayLabel(netRattleOdds) : '???'}
                        </div>
                      </button>

                      <button
                        onClick={() => handleChoice(5)}
                        className="w-full bg-emerald-50/75 hover:bg-emerald-100/70 border border-emerald-200 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-bullseye" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-emerald-950 text-xs leading-tight sm:truncate">
                              Set-Pieces &amp; Marginal Gains
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-emerald-800 mt-0.5 leading-snug">
                              Risk everything on dead-ball efficiency
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] tabular-nums font-bold text-emerald-800 px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-emerald-200 whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0">
                          {canSeeOdds ? formatThreeWayLabel(setPieceOdds) : '???'}
                        </div>
                      </button>

                      <button
                        onClick={() => handleChoice(6)}
                        disabled={(gameState.skillPoints || 0) < 5}
                        className={`w-full ${(gameState.skillPoints || 0) >= 5 ? 'bg-amber-50 hover:bg-amber-100/75 border border-amber-200 cursor-pointer' : 'bg-[#FAF9F6] border border-[#E6E3DC] opacity-50 cursor-not-allowed'} p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-left transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5 active:scale-[0.99]`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-white border border-amber-300 text-amber-700 flex items-center justify-center text-[11px] shrink-0">
                            <i className="fa-solid fa-crown" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-amber-950 text-xs flex flex-wrap items-center gap-1.5 leading-tight">
                              <span>Masterclass Directive</span>
                              <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded-md border border-amber-300 tabular-nums whitespace-nowrap shrink-0 leading-none">-5 DP</span>
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-amber-800 mt-0.5 leading-snug">
                              +12 OVR decisive tactical blueprint
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] tabular-nums font-bold text-amber-900 px-2 py-0.5 sm:py-1 rounded-lg bg-white border border-amber-200 whitespace-nowrap shrink-0 self-start sm:self-center ml-[38px] sm:ml-0">
                          {canSeeOdds ? formatThreeWayLabel(calcThreeWay(12)) : '???'}
                        </div>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE 2: THE GAME UNFOLDS (UNIFIED DARK COMPETITION BROADCAST SHELL)      */}
        {/* ========================================================================= */}
        {stage === 'match' && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden" data-competition-brand={ddBrand.id}>
            {/* Sleek Ultra-Compact Pinned Competition Ribbon */}
            <div
              className="shrink-0 relative z-20 border-b px-3.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-3 text-left text-white"
              style={{
                background: `linear-gradient(90deg, ${ddBrand.topBarBgHex} 0%, ${ddBrand.shellBgHex} 65%, ${ddBrand.accentDarkHex} 100%)`,
                borderColor: ddBrand.borderHex,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-white/25 flex items-center justify-center shrink-0">
                  <CompetitionLogo
                    kind="league"
                    country={gameState.club.country || 'GER'}
                    tier={gameState.club.tier}
                    isModActive={Boolean(isModActive)}
                    alt={ddLeagueName}
                    showTierBadgeFallback={true}
                    className="w-full h-full object-contain"
                    data-testid="dd-stage2-comp-logo"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5 flex-wrap leading-none">
                    <span className={`font-bold ${ddBrand.badgeTextClass}`}>{ddBrand.tagline}</span>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <span>{isTwoLegged ? `Leg ${currentLeg} of 2` : isPlayoff ? 'Playoff Tie' : 'Matchday 34'}</span>
                  </div>
                  <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight leading-snug sm:leading-tight sm:truncate mt-0.5">
                    {isTwoLegged
                      ? ddType === 'relegation'
                        ? currentLeg === 1
                          ? 'Relegation Playoff · First Leg'
                          : 'Relegation Playoff · Second Leg Decider'
                        : currentLeg === 1
                        ? 'Promotion Playoff · First Leg'
                        : 'Promotion Playoff · Second Leg Decider'
                      : isPlayoff
                      ? 'Promotion Playoff Final'
                      : ddType === 'relegation'
                      ? isBottomTier
                        ? 'Pyramid Floor Survival Duel'
                        : isCrossTierPlayoff
                        ? 'Relegation Playoff Decider'
                        : 'Board Survival Battle'
                      : 'Championship Decider'}
                  </h2>
                </div>
              </div>

              <div className="text-right shrink-0 sm:max-w-[190px]">
                <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-white/65 leading-none truncate">
                  {ddLeagueName}
                </div>
                <div className={`text-xs sm:text-sm font-black font-mono tabular-nums mt-0.5 ${ddBrand.statusAccentClass}`}>
                  {liveArenaPhase === 'shootout' ? 'SHOOTOUT' : `${matchMinute}'`}
                </div>
              </div>
            </div>

            {/* Scrollable Stage 2 Body */}
            <div ref={matchScrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 sm:p-4 custom-scrollbar relative z-10 flex flex-col items-center justify-start gap-2.5 sm:gap-3">
              <ClubLiveMatchArena
                competitionName={ddLeagueName}
                competitionId={normalizedDdType}
                competitionKind="league"
                stageLabel={
                  isTwoLegged
                    ? `Playoff · Leg ${currentLeg} of 2`
                    : isPlayoff
                    ? 'Promotion Playoff Final'
                    : 'Matchday 34 · Decision Day'
                }
                country={gameState.club.country || 'GER'}
                tier={gameState.club.tier}
                broadcastCompetitionId={ddType}
                ddType={normalizedDdType}
                isCrossTierPlayoff={Boolean(isCrossTierPlayoff)}
                gameState={gameState}
                homeClub={{
                  id: userClub.id,
                  name: userClub.name,
                  ovr: playerOvr,
                  color: userClub.color,
                  logo: userClub.logo,
                  fallbackLogo: userClub.fallbackLogo,
                }}
                awayClub={{
                  id: oppClub.id,
                  name: oppClub.name,
                  ovr: localOpponentOvr,
                  color: oppClub.color,
                  logo: oppClub.logo,
                  fallbackLogo: oppClub.fallbackLogo,
                  country: oppClub.country,
                  tier: oppClub.tier,
                  stadium: oppClub.stadium,
                  stadiumName: oppClub.stadiumName,
                  stadiumStyle: oppClub.stadiumStyle,
                  isReserve: oppClub.isReserve,
                }}
                isHomeMatch={!isSingleLegPlayoffFinal && (!isTwoLegged || currentLeg === 2)}
                isFinal={isSingleLegPlayoffFinal}
                isDecisionDay={true}
                isDerby={isDirectHeadToHead}
                isModActive={Boolean(isModActive)}
                activeSponsorName={recentSponsorName}
                stadiumOverride={
                  isSingleLegPlayoffFinal
                    ? resolveSupercupNeutralVenue(gameState.club.country || 'GER')
                    : isTwoLegged && currentLeg === 1
                    ? {
                        name: getEffectiveStadiumName(oppClub, null),
                        capacity:
                          oppClub.stadium ||
                          clubsDb.find((c) => c.id === oppClub.id || c.name === oppClub.name)?.stadium ||
                          Math.max(8000, gameState.club.stadium || 25000),
                      }
                    : null
                }
                minute={matchMinute}
                endMinute={90}
                userGoals={liveScore.me}
                oppGoals={liveScore.opp}
                phase={liveArenaPhase}
                appliedDirective={appliedDirective}
                events={liveEvents}
                shootoutSequence={shootoutSequence}
                shootoutKickIndex={shootoutKickIndex}
                aggregateLabel={
                  isTwoLegged && currentLeg === 2 && leg1Result
                    ? `Agg ${(leg1Result.me || 0) + liveScore.me}–${(leg1Result.opp || 0) + liveScore.opp}`
                    : null
                }
                simultaneousRivalLabel={
                  !isTwoLegged && !isDirectHeadToHead
                    ? `Rival ${rivalName}: ${simultaneousRivalScore}`
                    : null
                }
                speedMultiplier={speedMultiplier}
                onSpeedChange={handleSpeedChange}
                onSkip={handleSkipBroadcast}
                halftimeSlot={
                  halftimeContext ? (
                    <HalftimeTacticalBar
                      scoreMe={halftimeContext.firstHalfMe}
                      scoreOpp={halftimeContext.firstHalfOpp}
                      isKnockout={isPlayoff || isCrossTierPlayoff}
                      brand={ddBrand}
                      onSelect={(call) => {
                        const resume = (pendingFinishRef as any)._resumeHalftime;
                        if (typeof resume === 'function') resume(call);
                      }}
                    />
                  ) : null
                }
                testIdPrefix="dd-live"
              />

              {/* Match Stakes Panel: Streamlined dark live strip on mobile, full dark matrix on desktop */}
              <div className="w-full shrink-0">
                <div
                  className="sm:hidden px-3.5 py-2.5 rounded-xl border text-center"
                  style={{
                    backgroundColor: ddBrand.topBarBgHex,
                    borderColor: ddBrand.borderHex,
                  }}
                >
                  <div className={`text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${ddBrand.statusAccentClass}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span>
                      {(() => {
                        const aggMe = isTwoLegged && currentLeg === 2 ? (leg1Result?.me || 0) + liveScore.me : liveScore.me;
                        const aggOpp = isTwoLegged && currentLeg === 2 ? (leg1Result?.opp || 0) + liveScore.opp : liveScore.opp;
                        const drawWins = userPts > rivalPts || (userPts === rivalPts && userGd >= rivalGd);
                        if (ddType === 'title') {
                          if (liveScore.me > liveScore.opp) return 'LIVE STANDING: #1 (CHAMPIONS)';
                          if (liveScore.me === liveScore.opp) return drawWins ? 'LIVE STANDING: #1 ON TIEBREAK' : 'LIVE STANDING: #2 (NEED GOAL)';
                          return 'LIVE STANDING: #2 (RUNNER-UP)';
                        }
                        if (isPlayoff) {
                          if (aggMe > aggOpp) return 'LIVE STATUS: PROMOTED (AGGREGATE LEAD)';
                          if (aggMe === aggOpp) return 'LIVE STATUS: LEVEL ON AGGREGATE';
                          return 'LIVE STATUS: TRAILING ON AGGREGATE';
                        }
                        if (isTwoLegged) {
                          if (aggMe > aggOpp) return 'LIVE STATUS: SURVIVAL DEFENDED (AGG LEAD)';
                          if (aggMe === aggOpp) return 'LIVE STATUS: LEVEL ON AGGREGATE';
                          return 'LIVE STATUS: TRAILING ON AGGREGATE';
                        }
                        if (liveScore.me > liveScore.opp || (liveScore.me === liveScore.opp && drawWins)) {
                          return 'LIVE STATUS: SURVIVAL SECURED (SAFE)';
                        }
                        if (liveScore.me === liveScore.opp) return 'LIVE STATUS: SURVIVAL ON THE WIRE';
                        return 'LIVE STATUS: RELEGATION DANGER ZONE';
                      })()}
                    </span>
                  </div>
                </div>
                <div className="hidden sm:block">
                  {renderMatchStakes(true)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE: LEG 1 SUMMARY / HALFTIME BETWEEN LEGS                              */}
        {/* ========================================================================= */}
        {stage === 'leg1_summary' && leg1Result && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden" data-competition-brand={ddBrand.id}>
            {/* Competition-Branded Dark Broadcast Header */}
            <div
              className="shrink-0 relative z-20 border-b px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 text-left text-white overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${ddBrand.topBarBgHex} 0%, ${ddBrand.shellBgHex} 65%, ${ddBrand.accentDarkHex} 100%)`,
                borderColor: ddBrand.borderHex,
              }}
            >
              <div
                className="absolute -right-12 -top-12 w-40 h-40 rounded-full blur-2xl pointer-events-none opacity-20"
                style={{ background: ddBrand.accentHex }}
              />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/95 p-1.5 shadow-sm ring-1 ring-white/25 flex items-center justify-center shrink-0">
                  <CompetitionLogo
                    kind="league"
                    country={gameState.club.country || 'GER'}
                    tier={gameState.club.tier}
                    isModActive={Boolean(isModActive)}
                    alt={ddLeagueName}
                    showTierBadgeFallback={true}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap text-[10px] font-semibold uppercase tracking-wider text-white/75">
                    <span className={`font-bold ${ddBrand.badgeTextClass}`}>{ddBrand.tagline}</span>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <span className="text-white/90">Leg 1 of 2 Complete</span>
                    {isModActive && (
                      <div className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center shrink-0">
                        <BroadcastBadge country={gameState.club.country} competitionId={ddType} isModActive={isModActive} tier={gameState.club.tier} />
                      </div>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white tracking-tight leading-tight">
                    Playoff · First Leg Whistle
                  </h2>
                  <p className="text-[11px] text-white/75 mt-0.5">
                    Halfway through the tie. Review the road result and set your tactics for the home return leg.
                  </p>
                </div>
              </div>
              <div
                className="relative z-10 rounded-xl border px-3 py-1.5 text-center shrink-0"
                style={{
                  backgroundColor: 'rgba(0,0,0,0.35)',
                  borderColor: ddBrand.borderHex,
                }}
              >
                <div className="text-[9px] text-white/60 uppercase tracking-wider font-semibold">Leg 1 Score</div>
                <div className="text-sm sm:text-base font-black text-amber-300 font-mono tabular-nums">
                  {leg1Result.opp} – {leg1Result.me}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 custom-scrollbar relative z-10 flex flex-col items-center justify-start text-center space-y-4">
              <div className="w-full max-w-md my-auto shrink-0 bg-[#F6F5F1] border border-[#E6E3DC] rounded-3xl p-5 sm:p-6 shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#6B7280] mb-4">
                  First Leg Result · Away at {oppClub.name}
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4 mb-5">
                  <div className="flex flex-col items-center text-center min-w-0">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                      <ClubLogo
                        name={oppClub.name}
                        id={oppClub.id}
                        color={oppClub.color}
                        logo={oppClub.logo}
                        fallbackLogo={oppClub.fallbackLogo}
                        isModActive={isModActive}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">{oppClub.name}</div>
                  </div>

                  <div className="flex flex-col items-center justify-center shrink-0">
                    <div
                      className="text-2xl sm:text-3xl font-black text-amber-300 font-mono tabular-nums px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl border whitespace-nowrap shadow-sm"
                      style={{
                        backgroundColor: ddBrand.topBarBgHex,
                        borderColor: ddBrand.borderHex,
                      }}
                    >
                      {leg1Result.opp} – {leg1Result.me}
                    </div>
                  </div>

                  <div className="flex flex-col items-center text-center min-w-0">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-[#E6E3DC] p-1.5 sm:p-2 shadow-xs flex items-center justify-center mb-2">
                      <ClubLogo
                        name={userClub.name}
                        id={userClub.id}
                        color={userClub.color}
                        logo={userClub.logo}
                        fallbackLogo={userClub.fallbackLogo}
                        isModActive={isModActive}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#18191F] leading-tight line-clamp-2 min-h-[2.25em] flex items-center justify-center w-full break-words">{userClub.name}</div>
                  </div>
                </div>

                {/* Aggregate Status Box */}
                <div className="bg-white border border-[#E6E3DC] rounded-2xl p-3.5 mb-5 text-center">
                  <div className="text-[10px] text-[#6B7280] uppercase tracking-wider font-semibold">
                    Current Aggregate Status
                  </div>
                  <div
                    className={`text-base sm:text-lg font-bold mt-0.5 ${
                      leg1Result.me > leg1Result.opp
                        ? 'text-emerald-700'
                        : leg1Result.me === leg1Result.opp
                        ? 'text-sky-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {leg1Result.me > leg1Result.opp
                      ? `Advantage ${userClub.name} (+${leg1Result.me - leg1Result.opp} Agg)`
                      : leg1Result.me === leg1Result.opp
                      ? `All Square on Aggregate (${leg1Result.me}–${leg1Result.opp})`
                      : `Deficit to Overturn (-${leg1Result.opp - leg1Result.me} Agg)`}
                  </div>
                  <div className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                    {leg1Result.me > leg1Result.opp
                      ? `Crucial road advantage! A home victory or draw in Leg 2 seals ${ddType === 'relegation' ? 'survival' : 'promotion'}.`
                      : leg1Result.me === leg1Result.opp
                      ? `Honors even heading to your home ground. Winner of Leg 2 takes all (penalties if drawn on aggregate).`
                      : `You must overturn the deficit in front of home supporters in Leg 2.`}
                  </div>
                </div>

                {/* Next Step CTA */}
                <button
                  onClick={handleProceedToLeg2}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] text-white font-bold text-sm tracking-wide transition-all shadow-sm active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Proceed to Leg 2 · Set Tactics</span>
                  <i className="fa-solid fa-arrow-right" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STAGE 3: RESULT & TROPHY PRESENTATION / WRAP-UP                           */}
        {/* ========================================================================= */}
        {stage === 'result' && matchResult && (
          <div className="flex flex-col h-full min-h-0 overflow-hidden" data-competition-brand={ddBrand.id}>
            {/* Competition-Branded Full-Time Broadcast Header */}
            <div
              className="shrink-0 relative z-20 border-b px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 text-left text-white overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${ddBrand.topBarBgHex} 0%, ${ddBrand.shellBgHex} 65%, ${ddBrand.accentDarkHex} 100%)`,
                borderColor: ddBrand.borderHex,
              }}
            >
              <div
                className="absolute -right-12 -top-12 w-44 h-44 rounded-full blur-2xl pointer-events-none opacity-25"
                style={{ background: ddBrand.accentHex }}
              />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/95 p-1.5 shadow-sm ring-1 ring-white/25 flex items-center justify-center shrink-0">
                  <CompetitionLogo
                    kind="league"
                    country={gameState.club.country || 'GER'}
                    tier={gameState.club.tier}
                    isModActive={Boolean(isModActive)}
                    alt={ddLeagueName}
                    showTierBadgeFallback={true}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap text-[10px] font-semibold uppercase tracking-wider text-white/75">
                    <span className={`font-bold ${ddBrand.badgeTextClass}`}>{ddBrand.tagline}</span>
                    <span className="text-white/30" aria-hidden="true">·</span>
                    <span className="text-white/90">Full Time · Season Finale</span>
                    <div className="bg-black/45 border border-white/15 rounded-md px-1.5 py-0.5 inline-flex items-center shrink-0">
                      <BroadcastBadge country={gameState.club.country} competitionId={ddType} isModActive={isModActive} tier={gameState.club.tier} />
                    </div>
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white tracking-tight leading-snug sm:leading-tight sm:truncate">
                    {didWinDuel
                      ? ddType === 'title'
                        ? 'Champions of the League!'
                        : ddType === 'relegation'
                        ? isCrossTierPlayoff
                          ? 'Survival Secured (Playoff Winner)!'
                          : 'Board Survival Secured!'
                        : 'Promotion Playoff Winners!'
                      : ddType === 'title' && gameState.club.tier > 1
                      ? 'Promoted as Runner-Up!'
                      : ddType === 'relegation'
                      ? isBottomTier
                        ? 'Dismissal Zone Confirmed (Sacked)'
                        : 'Relegation Confirmed'
                      : matchResult.draw
                      ? 'Final Day Draw'
                      : 'Final Day Heartbreak'}
                  </h2>
                </div>
              </div>

              {/* Final Score Badge */}
              <div
                className="relative z-10 rounded-xl sm:rounded-2xl border px-3 py-1.5 sm:px-4 sm:py-2 text-center shrink-0"
                style={{
                  backgroundColor: 'rgba(0,0,0,0.35)',
                  borderColor: ddBrand.borderHex,
                }}
              >
                <div className="text-[9px] sm:text-[10px] text-white/60 uppercase tracking-wider font-semibold">Final Score</div>
                <div className="text-sm sm:text-base font-black text-amber-300 font-mono tabular-nums">
                  {(matchResult?.score || '0-0').replace('-', ' – ')}
                </div>
              </div>
            </div>

            {/* Scrollable Stage 3 Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 custom-scrollbar relative z-10 flex flex-col items-center justify-start text-center">
              <div className="my-auto shrink-0 w-full max-w-lg flex flex-col items-center justify-center">
                {/* Grand Emblem Presentation */}
                <div className="relative mb-3 flex flex-col items-center">
                  {didWinDuel && (
                    <div
                      className="absolute -inset-6 rounded-full blur-2xl opacity-20 pointer-events-none"
                      style={{ background: ddBrand.accentHex }}
                    />
                  )}
                  {ddType === 'title' ? (
                    <div className="relative z-10 mb-1">
                      <PrestigeTrophy
                        type={!didWinDuel && gameState.club.tier > 1 ? 'promotion' : ddType}
                        size={Math.round(theme.trophyHeight * 1.1)}
                        className="drop-shadow-[0_10px_22px_rgba(24,25,31,0.18)]"
                      />
                    </div>
                  ) : isPlayoff ? (
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border flex items-center justify-center text-3xl sm:text-4xl shadow-sm ${
                          didWinDuel
                            ? 'bg-sky-50 border-sky-200 text-sky-700'
                            : 'bg-[#F6F5F1] border-[#E6E3DC] text-[#6B7280]'
                        }`}
                      >
                        <i className={`fa-solid ${didWinDuel ? 'fa-arrow-trend-up' : 'fa-xmark'}`} />
                      </div>
                      <div className="mt-2.5 text-[11px] font-bold uppercase tracking-widest text-sky-700">
                        {didWinDuel
                          ? !userPos || userPos === 3
                            ? 'Direct Promotion Secured · #3 Playoff Winner'
                            : `Direct Promotion Secured · #${userPos} Playoff Winner`
                          : 'Promotion Playoff Finalist'}
                      </div>
                    </div>
                  ) : (
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border flex items-center justify-center text-3xl sm:text-4xl shadow-sm ${
                          didWinDuel
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        <i className={`fa-solid ${didWinDuel ? 'fa-shield-halved' : 'fa-arrow-trend-down'}`} />
                      </div>
                      <div className="mt-2.5 text-[11px] font-bold uppercase tracking-widest text-[#4B5563]">
                        {didWinDuel
                          ? 'Survival Secured'
                          : isBottomTier
                          ? 'Dismissal Zone Confirmed'
                          : 'Relegation Confirmed'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Crisp Scoreline Ribbon */}
                <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-[#F6F5F1] border border-[#E6E3DC] text-xs font-bold text-[#18191F] mb-3 tabular-nums">
                  <span className="truncate max-w-[120px] sm:max-w-[160px]">{userClub.name}</span>
                  <span className="font-mono text-sm font-black px-2 py-0.5 rounded-md bg-[#18191F] text-amber-300">
                    {(matchResult?.score || '0-0').replace('-', ' – ')}
                  </span>
                  <span className="truncate max-w-[120px] sm:max-w-[160px]">{oppClub.name}</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-[#18191F] uppercase tracking-tight mb-2 leading-tight">
                  {didWinDuel
                    ? ddType === 'title'
                      ? 'CHAMPIONS OF THE LEAGUE!'
                      : ddType === 'relegation'
                      ? isCrossTierPlayoff
                        ? 'SURVIVAL SECURED (PLAYOFF WINNER)!'
                        : 'BOARD SURVIVAL SECURED!'
                      : 'PROMOTION ACHIEVED (PLAYOFF WINNER)!'
                    : ddType === 'title' && gameState.club.tier > 1
                    ? 'PROMOTED AS RUNNER-UP!'
                    : ddType === 'relegation'
                    ? isBottomTier
                      ? 'DISMISSAL ZONE CONFIRMED (SACKED)'
                      : 'RELEGATION CONFIRMED'
                    : matchResult?.draw
                    ? 'FINAL DAY DRAW'
                    : 'FINAL DAY HEARTBREAK'}
                </h2>

                <p className="text-sm text-[#4B5563] max-w-md mb-5 font-normal leading-relaxed">
                  {didWinDuel
                    ? ddType === 'title'
                      ? matchResult?.draw
                        ? `Clinched on the final whistle! A hard-fought draw on Decision Day keeps ${userClub.name} ahead of ${rivalName} to capture the championship trophy!`
                        : `Victory! ${userClub.name} finishes on top of the table and captures the coveted championship trophy!`
                      : ddType === 'relegation'
                      ? isBottomTier
                        ? `Survival secured! The squad holds firm on Decision Day, avoiding the bottom-3 sacking zone to keep the manager in charge!`
                        : isCrossTierPlayoff
                        ? `Playoff victory! ${userClub.name} triumphs in the Relegation Playoff against ${oppClub.name} and defends their place in ${ddLeagueName}!`
                        : `Defiant survival! The club holds firm on the final matchday and maintains league status.`
                      : `Promotion locked! ${userClub.name} triumphs on Decision Day as Playoff Winners${isCrossTierPlayoff ? ` against ${oppClub.name}` : ''} and punches their ticket to ${
                          gameState.club.tier > 1
                            ? getLeagueInfo(Math.max(1, gameState.club.tier - 1), gameState.club.country)?.name || 'higher division'
                            : 'the higher division'
                        }!`
                    : ddType === 'title' && gameState.club.tier > 1
                    ? `Although the title was claimed by ${rivalName}, finishing as 2nd-place Runner-Up secures direct promotion to the higher division! A landmark campaign!`
                    : matchResult?.draw
                    ? ddType === 'relegation'
                      ? `A tense draw on Decision Day was not enough to overtake ${rivalName}. The club drops below the survival line.`
                      : `A tense draw on Decision Day leaves ${userClub.name} just behind ${rivalName} in the final table.`
                    : ddType === 'title'
                    ? matchResult?.won
                      ? `Despite winning on the final day, ${rivalName} holds on by goal difference to finish ahead.`
                      : `A slip-up on the final matchday costs the title. ${rivalName} takes advantage to finish ahead.`
                    : ddType === 'relegation'
                    ? isBottomTier
                      ? matchResult?.won
                        ? `Despite a final-day victory, goal difference leaves the club in the sporting relegation zone. As this is the pyramid floor, ${userClub.name} remains in ${ddLeagueName}, but the Board of Directors has immediately sacked you for sporting failure!`
                        : `Heartbreaking final matchday defeat. The club finishes in the sporting relegation zone. As this is the pyramid floor, ${userClub.name} remains in ${ddLeagueName}, but the Board of Directors has immediately sacked you for sporting failure!`
                      : isCrossTierPlayoff
                      ? `Heartbreaking playoff defeat. The club drops below the line and is relegated to the lower division.`
                      : matchResult?.won
                      ? `Despite winning on the final matchday, goal difference leaves the club below the survival line into relegation.`
                      : `Heartbreaking final matchday defeat. The club drops below the line into relegation.`
                    : `Promotion playoff falls short (${matchResult?.score || `${liveScore.me}-${liveScore.opp}`}). ${userClub.name} finishes ${userPos || 4}${userPos === 1 ? 'st' : userPos === 2 ? 'nd' : userPos === 3 ? 'rd' : 'th'} in the regular season standings. The squad will remain in ${getLeagueInfo(gameState.club.tier, gameState.club.country)?.name || 'current division'} for the upcoming campaign.`}
                </p>

                <div className="pt-1 pb-2 shrink-0 w-full flex justify-center">
                  <button
                    onClick={() => {
                      const fallbackOutcome = resolveDecisionDayOutcome({
                        ddType: normalizedDdType,
                        isCrossTierPlayoff,
                        isBottomTier,
                        userPreGamePts: userPts,
                        userPreGameGd: userGd,
                        rivalPreGamePts: rivalPts,
                        rivalPreGameGd: rivalGd,
                        rivalName,
                        opponentName: oppClub.name,
                        wonMatch: Boolean(matchResult?.won),
                        drawMatch: Boolean(matchResult?.draw),
                        userGoals: liveScore.me,
                        oppGoals: liveScore.opp,
                        isShootout: Boolean(matchResult?.score && matchResult.score.includes('pens')),
                        regularSeasonPos: userPos,
                      });
                      const out = resolvedOutcome || fallbackOutcome;
                      handleResolve({
                        won: isTwoLegged ? out.userWonDuel : Boolean(matchResult?.won),
                        draw: Boolean(matchResult?.draw),
                        userRank: out.finalUserRank,
                        finalPts: out.userFinalPts,
                        finalGd: out.userFinalGd,
                        score: matchResult?.score || `${liveScore.me}-${liveScore.opp}`,
                        choice: decisionChoice,
                      });
                    }}
                    className={`px-8 sm:px-10 py-3 sm:py-3.5 rounded-2xl font-semibold text-sm uppercase tracking-wider transition-all cursor-pointer shadow-sm ${theme.primaryBtnClass}`}
                  >
                    Complete Season
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default DecisionDayModal;
