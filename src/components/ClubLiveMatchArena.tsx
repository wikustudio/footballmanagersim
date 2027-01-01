import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Club,
  GameState,
  MatchdayOutcome,
  StadiumArchitectureStyle,
  WorldCupShootoutKick,
} from '../types';
import { StadiumBowl3D } from './StadiumBowl3D';
import { ClubLogo } from './ClubLogo';
import { BroadcastBadge } from './BroadcastBadge';
import { CompetitionLogo } from './CompetitionLogo';
import { ShootoutChoreographyState } from '../engine/liveSimVisualEngine';
import {
  ClubLiveEvent,
  abbreviateClubCode,
  computeClubLiveTelemetry,
  resolveClubLiveSponsorName,
  resolveClubMatchVenueConfig,
} from '../engine/clubLiveArenaHelpers';
import {
  BroadcastMotifKind,
  resolveCompetitionBroadcastBrand,
} from '../engine/competitionBroadcastBrand';
import { CompetitionKind } from '../utils/competitionLogos';

const BroadcastMotifBackdrop: React.FC<{
  motif: BroadcastMotifKind;
  accentHex: string;
  accentLightHex: string;
}> = ({ motif, accentHex, accentLightHex }) => {
  if (motif === 'starball') {
    // Iconic Champions League geometric starball constellation motif
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 640 120"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.18]"
      >
        <defs>
          <radialGradient id="clStarGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.65" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="640" height="120" fill="url(#clStarGlow)" />
        {/* Left & Right Starball geometric rings */}
        <g stroke={accentLightHex} fill="none" strokeWidth="1.2" opacity="0.75">
          <circle cx="86" cy="60" r="46" />
          <circle cx="86" cy="60" r="26" strokeDasharray="4 4" />
          <circle cx="554" cy="60" r="46" />
          <circle cx="554" cy="60" r="26" strokeDasharray="4 4" />
          <path d="M132 60 L248 60 M392 60 L508 60" opacity="0.35" />
        </g>
        {/* Crisp 5-pointed starball stars */}
        {[
          { cx: 86, cy: 60, s: 1.15 },
          { cx: 52, cy: 36, s: 0.65 },
          { cx: 118, cy: 38, s: 0.6 },
          { cx: 56, cy: 86, s: 0.6 },
          { cx: 120, cy: 84, s: 0.65 },
          { cx: 554, cy: 60, s: 1.15 },
          { cx: 522, cy: 38, s: 0.6 },
          { cx: 588, cy: 36, s: 0.65 },
          { cx: 520, cy: 84, s: 0.65 },
          { cx: 584, cy: 86, s: 0.6 },
        ].map((st, idx) => (
          <polygon
            key={idx}
            points="0,-10 2.9,-3.2 10,-3.2 4.2,1.2 6.4,8.4 0,4.1 -6.4,8.4 -4.2,1.2 -10,-3.2 -2.9,-3.2"
            transform={`translate(${st.cx},${st.cy}) scale(${st.s})`}
            fill={idx === 0 || idx === 5 ? '#FFFFFF' : accentLightHex}
            opacity={idx === 0 || idx === 5 ? 0.85 : 0.65}
          />
        ))}
      </svg>
    );
  }

  if (motif === 'europa_waves') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 640 120"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.18]"
      >
        <g fill="none" stroke={accentHex} strokeWidth="2.4">
          <path d="M-20 96 C 95 28, 175 112, 290 42" />
          <path d="M-20 112 C 110 44, 190 120, 315 54" stroke={accentLightHex} strokeWidth="1.4" />
          <path d="M350 42 C 465 112, 545 28, 660 96" />
          <path d="M325 54 C 450 120, 530 44, 660 112" stroke={accentLightHex} strokeWidth="1.4" />
        </g>
        <polygon points="0,0 138,0 96,120 0,120" fill={accentHex} opacity="0.22" />
        <polygon points="640,0 502,0 544,120 640,120" fill={accentHex} opacity="0.22" />
      </svg>
    );
  }

  if (motif === 'conference_rays') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 640 120"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.18]"
      >
        <g stroke={accentHex} strokeWidth="3" opacity="0.7">
          <line x1="20" y1="120" x2="115" y2="0" />
          <line x1="46" y1="120" x2="141" y2="0" stroke={accentLightHex} strokeWidth="1.5" />
          <line x1="74" y1="120" x2="169" y2="0" />
          <line x1="620" y1="120" x2="525" y2="0" />
          <line x1="594" y1="120" x2="499" y2="0" stroke={accentLightHex} strokeWidth="1.5" />
          <line x1="566" y1="120" x2="471" y2="0" />
        </g>
      </svg>
    );
  }

  if (motif === 'global_meridian') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 640 120"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.16]"
      >
        <g fill="none" stroke={accentLightHex} strokeWidth="1.3">
          <circle cx="320" cy="60" r="88" />
          <ellipse cx="320" cy="60" rx="44" ry="88" />
          <ellipse cx="320" cy="60" rx="145" ry="52" stroke={accentHex} />
          <line x1="80" y1="60" x2="560" y2="60" opacity="0.45" />
        </g>
      </svg>
    );
  }

  if (motif === 'cup_heritage') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 640 120"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.15]"
      >
        <g fill="none" stroke={accentLightHex} strokeWidth="1.6">
          <path d="M54 102 C 30 74, 34 38, 66 16" />
          <path d="M74 106 C 52 78, 56 44, 86 24" stroke={accentHex} />
          <path d="M586 102 C 610 74, 606 38, 574 16" />
          <path d="M566 106 C 588 78, 584 44, 554 24" stroke={accentHex} />
          <circle cx="320" cy="60" r="56" strokeDasharray="3 5" opacity="0.6" />
        </g>
      </svg>
    );
  }

  // league_lines — Crisp domestic league broadcast chevrons
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 120"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.16]"
    >
      <g fill="none" stroke={accentHex} strokeWidth="2.4">
        <polyline points="26,18 66,60 26,102" />
        <polyline points="54,18 94,60 54,102" stroke={accentLightHex} strokeWidth="1.4" />
        <polyline points="614,18 574,60 614,102" />
        <polyline points="586,18 546,60 586,102" stroke={accentLightHex} strokeWidth="1.4" />
      </g>
      <line x1="115" y1="60" x2="245" y2="60" stroke={accentLightHex} strokeWidth="1" opacity="0.35" />
      <line x1="395" y1="60" x2="525" y2="60" stroke={accentLightHex} strokeWidth="1" opacity="0.35" />
    </svg>
  );
};

export interface ClubLiveArenaTeam {
  id?: number;
  name: string;
  ovr: number;
  color?: string;
  logo?: string;
  fallbackLogo?: string;
  country?: string;
  tier?: number;
  stadium?: number;
  stadiumName?: string;
  stadiumStyle?: StadiumArchitectureStyle;
  isReserve?: boolean;
}

interface ClubLiveMatchArenaProps {
  competitionName: string;
  competitionId: string;
  competitionKind?: CompetitionKind;
  stageLabel: string;
  country: string;
  tier: number;
  broadcastCompetitionId: string;
  gameState: GameState;
  homeClub: ClubLiveArenaTeam;
  awayClub: ClubLiveArenaTeam;
  isHomeMatch: boolean;
  isFinal?: boolean;
  isDecisionDay?: boolean;
  ddType?: 'title' | 'relegation' | 'promotion_playoff';
  isCrossTierPlayoff?: boolean;
  isDerby?: boolean;
  isModActive?: boolean;
  activeSponsorName?: string;
  stadiumOverride?: { name: string; capacity: number } | null;
  minute: number;
  endMinute?: number;
  userGoals: number;
  oppGoals: number;
  phase: 'match' | 'halftime' | 'extra_time_banner' | 'shootout' | 'finished';
  appliedDirective?: string;
  events: ClubLiveEvent[];
  shootoutSequence?: WorldCupShootoutKick[];
  shootoutKickIndex?: number;
  aggregateLabel?: string | null;
  simultaneousRivalLabel?: string | null;
  speedMultiplier: 1 | 3;
  onSpeedChange: (speed: 1 | 3) => void;
  onSkip: () => void;
  halftimeSlot?: React.ReactNode;
  testIdPrefix?: string;
}

export const ClubLiveMatchArena: React.FC<ClubLiveMatchArenaProps> = ({
  competitionName,
  competitionId,
  competitionKind = 'cup' as CompetitionKind,
  stageLabel,
  country,
  tier,
  broadcastCompetitionId,
  gameState,
  homeClub,
  awayClub,
  isHomeMatch,
  isFinal = false,
  isDecisionDay = false,
  ddType,
  isCrossTierPlayoff = false,
  isDerby = false,
  isModActive = false,
  activeSponsorName,
  stadiumOverride = null,
  minute,
  endMinute = 90,
  userGoals,
  oppGoals,
  phase,
  appliedDirective = '',
  events,
  shootoutSequence = [],
  shootoutKickIndex = 0,
  aggregateLabel = null,
  simultaneousRivalLabel = null,
  speedMultiplier,
  onSpeedChange,
  onSkip,
  halftimeSlot = null,
  testIdPrefix = 'club-live',
}) => {
  const [goalBanner, setGoalBanner] = useState<{
    teamName: string;
    minute: number;
    forUser: boolean;
  } | null>(null);
  const lastGoalKeyRef = useRef<string>('');
  const feedRef = useRef<HTMLDivElement | null>(null);

  const brand = useMemo(
    () =>
      resolveCompetitionBroadcastBrand({
        competitionKind,
        competitionId,
        competitionName,
        country,
        tier,
        ddType,
        isCrossTierPlayoff,
        isFinal,
      }),
    [
      competitionKind,
      competitionId,
      competitionName,
      country,
      tier,
      ddType,
      isCrossTierPlayoff,
      isFinal,
    ]
  );

  const homeCode = useMemo(() => abbreviateClubCode(homeClub.name), [homeClub.name]);
  const awayCode = useMemo(() => abbreviateClubCode(awayClub.name), [awayClub.name]);

  const isAwayHostVenue = !isHomeMatch && !isFinal;

  // Always order displayed clubs/scores host-first so the left (first) team matches the active home 3D stadium.
  const leftClub = isAwayHostVenue ? awayClub : homeClub;
  const rightClub = isAwayHostVenue ? homeClub : awayClub;
  const leftCode = isAwayHostVenue ? awayCode : homeCode;
  const rightCode = isAwayHostVenue ? homeCode : awayCode;
  const leftGoals = isAwayHostVenue ? oppGoals : userGoals;
  const rightGoals = isAwayHostVenue ? userGoals : oppGoals;
  const leftGoalsTestId = `${testIdPrefix}-${isAwayHostVenue ? 'opp' : 'user'}-goals`;
  const rightGoalsTestId = `${testIdPrefix}-${isAwayHostVenue ? 'user' : 'opp'}-goals`;

  const awayHostClubInfo = useMemo<Partial<Club> | null>(() => {
    if (!isAwayHostVenue) return null;
    return {
      id: awayClub.id ?? -1,
      name: awayClub.name,
      tier: awayClub.tier ?? tier,
      baseOvr: Math.max(1, awayClub.ovr || 72),
      color: awayClub.color || '#DC2626',
      stadium: awayClub.stadium || stadiumOverride?.capacity || 22000,
      country: awayClub.country || country,
      stadiumName: awayClub.stadiumName,
      stadiumStyle: awayClub.stadiumStyle,
      isReserve: awayClub.isReserve,
      logo: awayClub.logo,
      fallbackLogo: awayClub.fallbackLogo,
    };
  }, [isAwayHostVenue, awayClub, tier, country, stadiumOverride?.capacity]);

  // Resolve authentic 3D stadium configuration (uses player's own stadium at home, host opponent ground away, iconic neutral grounds for finals)
  const venue = useMemo(
    () =>
      resolveClubMatchVenueConfig({
        club: gameState.club,
        gameState,
        opponentName: awayClub.name,
        hostClub: awayHostClubInfo,
        isHomeMatch,
        isFinal,
        competitionId,
        stadiumOverride,
        isDecisionDay,
        isDerby,
      }),
    [
      gameState,
      awayClub.name,
      awayHostClubInfo,
      isHomeMatch,
      isFinal,
      competitionId,
      stadiumOverride,
      isDecisionDay,
      isDerby,
    ]
  );

  // Memoized Club object for StadiumBowl3D so WebGL geometry stays cached across clock ticks.
  // - Home match (useClubIdentity): preserve gameState.club's exact identity 1:1 with Overview & Venue.
  // - Away match (e.g. Playoff Leg 1): use the host opponent's real club identity, colors & iconic stadium.
  // - Neutral Final: use the neutral venue's name/architecture while keeping user colors on the home bench.
  const stadiumClub = useMemo<Club>(() => {
    if (venue.useClubIdentity) {
      return {
        ...gameState.club,
        name: homeClub.name,
        baseOvr: Math.max(1, homeClub.ovr || gameState.club.baseOvr || 70),
        color: homeClub.color || gameState.club.color || '#2563EB',
        stadium: venue.capacity,
      };
    }
    if (isAwayHostVenue) {
      return {
        id: awayClub.id ?? -1,
        name: awayClub.name,
        tier: awayClub.tier ?? tier,
        baseOvr: Math.max(1, awayClub.ovr || 72),
        color: awayClub.color || '#DC2626',
        stadium: venue.capacity,
        stadiumName: awayClub.stadiumName || venue.name,
        stadiumStyle: awayClub.stadiumStyle,
        country: awayClub.country || country,
        fanBase: venue.capacity,
        isReserve: awayClub.isReserve,
        logo: awayClub.logo,
        fallbackLogo: awayClub.fallbackLogo,
      };
    }
    return {
      ...gameState.club,
      id: -1,
      name: homeClub.name,
      baseOvr: Math.max(1, homeClub.ovr || gameState.club.baseOvr || 70),
      color: homeClub.color || gameState.club.color || '#2563EB',
      stadium: venue.capacity,
      stadiumName: venue.name,
      stadiumStyle: venue.stadiumStyle,
      stadiumBlueprintId: undefined,
      country,
      fanBase: venue.capacity,
    };
  }, [
    venue.useClubIdentity,
    isAwayHostVenue,
    gameState.club,
    homeClub.name,
    homeClub.ovr,
    homeClub.color,
    awayClub,
    venue.capacity,
    venue.name,
    venue.stadiumStyle,
    country,
    tier,
  ]);

  // Always pass visiting club metadata so Away Curva scaling and real/mod 3D kits work across
  // Home matches, Neutral Finals, Supercups, AND Away Playoff ties (compactMode prevents away-venue flipping).
  const awayOpponentPreview = useMemo(() => {
    if (isAwayHostVenue) {
      return {
        id: homeClub.id ?? gameState.club.id,
        name: homeClub.name,
        color: homeClub.color || gameState.club.color || '#2563EB',
        logo: homeClub.logo || gameState.club.logo,
        fallbackLogo: homeClub.fallbackLogo || gameState.club.fallbackLogo,
        country: gameState.club.country || country,
        tier: gameState.club.tier ?? tier,
        baseOvr: homeClub.ovr,
        stadium: gameState.club.stadium,
        stadiumName: gameState.club.stadiumName,
        stadiumStyle: gameState.club.stadiumStyle,
        isReserve: gameState.club.isReserve,
      };
    }
    return {
      id: awayClub.id,
      name: awayClub.name,
      color: awayClub.color,
      logo: awayClub.logo,
      fallbackLogo: awayClub.fallbackLogo,
      country: awayClub.country || country,
      tier: awayClub.tier ?? tier,
      baseOvr: awayClub.ovr,
      stadium: awayClub.stadium,
      stadiumName: awayClub.stadiumName,
      stadiumStyle: awayClub.stadiumStyle,
      isReserve: awayClub.isReserve,
    };
  }, [isAwayHostVenue, homeClub, gameState.club, awayClub, country, tier]);

  // Detect newly revealed goal events and flash the World Cup-style Goal Banner
  useEffect(() => {
    const latestGoal = [...events].reverse().find((ev) => ev.isGoal);
    if (!latestGoal) return;
    const key = `${latestGoal.minute}:${latestGoal.forUser ? 'u' : 'o'}:${latestGoal.text}`;
    if (key === lastGoalKeyRef.current) return;
    lastGoalKeyRef.current = key;
    setGoalBanner({
      teamName: latestGoal.forUser ? homeClub.name : awayClub.name,
      minute: latestGoal.minute,
      forUser: Boolean(latestGoal.forUser),
    });
  }, [events, homeClub.name, awayClub.name]);

  useEffect(() => {
    if (!goalBanner) return;
    const timer = window.setTimeout(
      () => setGoalBanner(null),
      speedMultiplier === 3 ? 650 : 1250
    );
    return () => window.clearTimeout(timer);
  }, [goalBanner, speedMultiplier]);

  // Reset goal key when a fresh match kicks off
  useEffect(() => {
    if (minute <= 1 && events.length <= 1) {
      lastGoalKeyRef.current = '';
      setGoalBanner(null);
    }
  }, [minute, events.length]);

  // Auto-scroll commentary feed cleanly to newest event
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [events.length]);

  const matchTelemetry = useMemo(
    () =>
      computeClubLiveTelemetry({
        minute,
        endMinute,
        userOvr: homeClub.ovr,
        oppOvr: awayClub.ovr,
        userGoals,
        oppGoals,
        appliedDirective,
        events,
        phase,
        goalBannerActive: Boolean(goalBanner),
      }),
    [
      minute,
      endMinute,
      homeClub.ovr,
      awayClub.ovr,
      userGoals,
      oppGoals,
      appliedDirective,
      events,
      phase,
      goalBanner,
    ]
  );

  const liveOutcome = useMemo<MatchdayOutcome>(() => {
    const pitchHostGoals = isAwayHostVenue ? oppGoals : userGoals;
    const pitchVisitorGoals = isAwayHostVenue ? userGoals : oppGoals;
    const result: 'W' | 'D' | 'L' =
      pitchHostGoals > pitchVisitorGoals ? 'W' : pitchHostGoals < pitchVisitorGoals ? 'L' : 'D';
    return {
      matchday: isDecisionDay ? 34 : 1,
      opponentId: (isAwayHostVenue ? homeClub.id ?? gameState.club.id : awayClub.id) ?? 99999,
      opponentName: isAwayHostVenue ? homeClub.name : awayClub.name,
      opponentColor: isAwayHostVenue
        ? homeClub.color || gameState.club.color || '#2563EB'
        : awayClub.color || '#DC2626',
      opponentOvr: (isAwayHostVenue ? homeClub.ovr : awayClub.ovr) || 75,
      isHome: true,
      userGoals: pitchHostGoals,
      oppGoals: pitchVisitorGoals,
      result,
      ptsEarned: result === 'W' ? 3 : result === 'D' ? 1 : 0,
      runningPts: 0,
      runningPoints: 0,
      runningWins: result === 'W' ? 1 : 0,
      runningW: result === 'W' ? 1 : 0,
      runningDraws: result === 'D' ? 1 : 0,
      runningD: result === 'D' ? 1 : 0,
      runningLosses: result === 'L' ? 1 : 0,
      runningL: result === 'L' ? 1 : 0,
      runningGf: pitchHostGoals,
      runningGa: pitchVisitorGoals,
      runningGd: pitchHostGoals - pitchVisitorGoals,
      runningPos: 1,
      runningPosition: 1,
      attendance: venue.attendance,
      isDerby,
    };
  }, [
    isAwayHostVenue,
    isDecisionDay,
    homeClub.id,
    homeClub.name,
    homeClub.color,
    homeClub.ovr,
    gameState.club.id,
    gameState.club.color,
    awayClub.id,
    awayClub.name,
    awayClub.color,
    awayClub.ovr,
    userGoals,
    oppGoals,
    venue.attendance,
    isDerby,
  ]);

  // Shootout view state & 3D penalty choreography state
  const shootoutViewState = useMemo(() => {
    const taken = shootoutSequence.slice(0, shootoutKickIndex);
    const userKicks = taken.filter((k) => k.taker === 'user');
    const oppKicks = taken.filter((k) => k.taker === 'opp');
    const currentKick =
      shootoutKickIndex > 0 ? shootoutSequence[shootoutKickIndex - 1] : null;
    const nextKick = shootoutSequence[shootoutKickIndex] ?? currentKick;
    const activeRound = currentKick?.round ?? nextKick?.round ?? 1;
    return {
      userKicks,
      oppKicks,
      userScore: userKicks.filter((k) => k.scored).length,
      oppScore: oppKicks.filter((k) => k.scored).length,
      currentKick,
      activeRound,
    };
  }, [shootoutSequence, shootoutKickIndex]);

  const shootoutChoreoState = useMemo<ShootoutChoreographyState | null>(() => {
    if (phase !== 'shootout') return null;
    const activeKick = shootoutViewState.currentKick;
    const upcomingKick = shootoutSequence[shootoutKickIndex];
    const userSide: 'home' | 'away' = isAwayHostVenue ? 'away' : 'home';
    const oppSide: 'home' | 'away' = isAwayHostVenue ? 'home' : 'away';
    const takerSide: 'home' | 'away' = activeKick
      ? activeKick.taker === 'opp'
        ? oppSide
        : userSide
      : upcomingKick?.taker === 'opp'
      ? oppSide
      : userSide;
    return {
      active: true,
      taker: takerSide,
      scored: activeKick ? activeKick.scored : null,
      round: shootoutViewState.activeRound,
      kickIndex: shootoutKickIndex,
    };
  }, [
    phase,
    isAwayHostVenue,
    shootoutViewState.currentKick,
    shootoutViewState.activeRound,
    shootoutSequence,
    shootoutKickIndex,
  ]);

  const statusText = useMemo(() => {
    if (phase === 'shootout') return 'PENALTY SHOOTOUT';
    if (phase === 'extra_time_banner') return "EXTRA TIME (91'–120')";
    if (phase === 'halftime') return "45' HALF-TIME";
    if (phase === 'finished') return `${minute}' FULL-TIME`;
    return minute > 90 ? `ET ${minute}'` : `${minute}' LIVE`;
  }, [phase, minute]);

  // Floodlights switch on automatically in Extra Time or Penalty Shootout
  const stadiumTimeOfDay =
    phase === 'shootout' || phase === 'extra_time_banner' || minute > 90
      ? 'night'
      : venue.timeOfDay;

  const isShootoutVisible =
    phase === 'shootout' || (shootoutSequence.length > 0 && phase === 'finished');

  return (
    <div className="w-full space-y-2.5 sm:space-y-3">
      <div
        data-testid={`${testIdPrefix}-arena`}
        data-arena-phase={phase}
        data-arena-minute={minute}
        data-arena-venue={venue.name}
        data-competition-brand={brand.id}
        className="rounded-3xl text-white border shadow-[0_18px_42px_rgba(15,23,42,0.38)] overflow-hidden"
        style={{
          backgroundColor: brand.shellBgHex,
          borderColor: brand.borderHex,
        }}
      >
        {/* Signature Competition Brand Top Hairline */}
        <div
          className="h-[3px] w-full"
          style={{ background: brand.topStripeGradient }}
        />

        {/* Broadcast Top Bar (Competition-Branded World Cup Format) */}
        <div
          className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: brand.topBarBgHex,
            borderColor: brand.borderHex,
          }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest whitespace-nowrap ${
                phase === 'shootout' || phase === 'extra_time_banner' || minute > 90
                  ? brand.statusAccentClass
                  : phase === 'halftime'
                  ? 'text-sky-300'
                  : 'text-emerald-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  phase === 'finished' || phase === 'halftime'
                    ? 'bg-slate-400'
                    : 'bg-rose-500 animate-pulse'
                }`}
              />
              <span className="tabular-nums">{statusText}</span>
            </span>

            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>

            <div className="w-6 h-6 rounded-md bg-white/95 p-0.5 shadow-sm ring-1 ring-white/25 flex items-center justify-center shrink-0">
              <CompetitionLogo
                kind={competitionKind}
                competitionId={competitionId}
                country={country}
                tier={tier}
                isModActive={isModActive}
                alt={competitionName}
                showTierBadgeFallback={true}
                className="w-full h-full object-contain"
                data-testid={`${testIdPrefix}-comp-logo`}
              />
            </div>

            <span
              className="hidden sm:inline text-xs font-extrabold text-white truncate max-w-[240px] tracking-tight"
              data-testid={`${testIdPrefix}-venue-label`}
            >
              {competitionName}
            </span>
            <span
              className="text-[11px] font-semibold truncate hidden sm:inline"
              style={{ color: brand.accentLightHex }}
            >
              · {stageLabel}
            </span>

            {isModActive && (
              <div className="bg-black/45 border border-white/15 rounded-lg px-1.5 py-0.5 inline-flex items-center shrink-0">
                <BroadcastBadge
                  country={country}
                  competitionId={broadcastCompetitionId}
                  isModActive={isModActive}
                  tier={tier}
                />
              </div>
            )}
          </div>

          {/* 1x / 3x / Skip Broadcast Controls */}
          {phase !== 'finished' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onSpeedChange(1)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  speedMultiplier === 1
                    ? brand.activeSpeedClass
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                1x
              </button>
              <button
                type="button"
                onClick={() => onSpeedChange(3)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  speedMultiplier === 3
                    ? brand.activeSpeedClass
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                3x
              </button>
              <button
                type="button"
                onClick={onSkip}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 text-[11px] font-bold transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <span>Skip</span>
                <i className="fas fa-forward-step text-[9px]" />
              </button>
            </div>
          )}
        </div>

        {/* Broadcast Scoreboard Strip with Competition Motif Backdrop */}
        <div
          className="relative px-2.5 sm:px-4 py-2.5 sm:py-3 border-b grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-3 overflow-hidden"
          style={{
            backgroundColor: brand.scoreboardBgHex,
            borderColor: brand.borderHex,
          }}
        >
          <BroadcastMotifBackdrop
            motif={brand.motif}
            accentHex={brand.accentHex}
            accentLightHex={brand.accentLightHex}
          />

          {/* Host / Left Club (Always matches the active home 3D stadium) */}
          <div className="relative z-10 flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0">
            <div className="text-right min-w-0">
              <div className="text-[11px] sm:text-sm font-black text-white line-clamp-2 sm:truncate leading-tight">
                {leftClub.name}
              </div>
              <div
                className="text-[9px] sm:text-[10px] font-mono tabular-nums mt-0.5"
                style={{ color: brand.accentLightHex }}
              >
                {leftClub.ovr} OVR
              </div>
            </div>
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white/95 p-1 sm:p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.3)] ring-1 ring-white/30 flex items-center justify-center shrink-0">
              <ClubLogo
                name={leftClub.name}
                id={leftClub.id}
                color={leftClub.color}
                logo={leftClub.logo}
                fallbackLogo={leftClub.fallbackLogo}
                isModActive={isModActive}
                className="w-full h-full object-contain"
                fallbackClassName="w-7 h-7 sm:w-8 sm:h-8 text-[10px] sm:text-xs rounded-full flex items-center justify-center font-bold text-white shrink-0"
              />
            </div>
          </div>

          {/* Center Competition-Branded Scorebug */}
          <div className="relative z-10 flex flex-col items-center shrink-0">
            <div
              className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-xl bg-black/55 border font-mono font-black text-lg sm:text-2xl text-white tabular-nums whitespace-nowrap flex items-center gap-1.5 sm:gap-2.5 shadow-inner"
              style={{
                borderColor: brand.scorebugBorderHex,
                boxShadow: `0 0 18px -4px ${brand.accentHex}55`,
              }}
            >
              <span data-testid={leftGoalsTestId}>{leftGoals}</span>
              <span className="text-slate-400 text-sm sm:text-base">–</span>
              <span data-testid={rightGoalsTestId}>{rightGoals}</span>
            </div>
            <div
              className="mt-1 text-[8.5px] sm:text-[9px] font-bold uppercase tracking-[0.12em] whitespace-nowrap"
              style={{ color: brand.accentLightHex }}
            >
              {aggregateLabel
                ? aggregateLabel
                : isShootoutVisible
                ? `Pens ${isAwayHostVenue ? shootoutViewState.oppScore : shootoutViewState.userScore}–${isAwayHostVenue ? shootoutViewState.userScore : shootoutViewState.oppScore}`
                : brand.tagline}
            </div>
          </div>

          {/* Visitor / Right Club */}
          <div className="relative z-10 flex items-center justify-start gap-1.5 sm:gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white/95 p-1 sm:p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.3)] ring-1 ring-white/30 flex items-center justify-center shrink-0">
              <ClubLogo
                name={rightClub.name}
                id={rightClub.id}
                color={rightClub.color}
                logo={rightClub.logo}
                fallbackLogo={rightClub.fallbackLogo}
                isModActive={isModActive}
                className="w-full h-full object-contain"
                fallbackClassName="w-7 h-7 sm:w-8 sm:h-8 text-[10px] sm:text-xs rounded-full flex items-center justify-center font-bold text-white shrink-0"
              />
            </div>
            <div className="text-left min-w-0">
              <div className="text-[11px] sm:text-sm font-black text-white line-clamp-2 sm:truncate leading-tight">
                {rightClub.name}
              </div>
              <div className="text-[9px] sm:text-[10px] font-mono text-slate-400 tabular-nums mt-0.5">
                {rightClub.ovr} OVR
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Isometric 3D Stadium Engine (Open Play, Extra Time & Penalty Shootout) */}
        <div className="relative w-full bg-[#0B1424] overflow-hidden select-none">
          <StadiumBowl3D
            club={stadiumClub}
            namingRights={venue.useClubIdentity ? gameState.stadiumNamingRights : undefined}
            pitchDesignId={venue.useClubIdentity ? gameState.pitchDesign : venue.pitchDesignId}
            stadiumStyle={
              isAwayHostVenue
                ? awayClub.stadiumStyle
                : venue.useClubIdentity
                ? venue.explicitStadiumStyle
                : venue.stadiumStyle
            }
            stadiumBlueprintId={venue.useClubIdentity ? venue.stadiumBlueprintId : undefined}
            roofType={venue.roofType}
            roofMaterial={venue.roofMaterial}
            floodlightType={venue.floodlightType}
            scoreboardType={venue.scoreboardType}
            stadiumColor={venue.useClubIdentity || isFinal ? venue.stadiumColor : undefined}
            stadiumSecondaryColor={venue.useClubIdentity || isFinal ? venue.stadiumSecondaryColor : undefined}
            stadiumSeatPattern={venue.useClubIdentity ? venue.stadiumSeatPattern : isFinal ? 'classic' : undefined}
            ultrasStandingSection={venue.useClubIdentity ? venue.ultrasStandingSection : undefined}
            awaySectionAllocationPct={venue.useClubIdentity && !isFinal ? gameState.awaySectionAllocationPct : undefined}
            ultrasSectionAllocationPct={venue.useClubIdentity && !isFinal ? gameState.ultrasSectionAllocationPct : undefined}
            stadiumPolicy={venue.stadiumPolicy}
            vipHospitalityActive={venue.vipHospitalityActive}
            attendance={venue.attendance}
            capacity={venue.capacity}
            isLive={phase === 'match' || phase === 'shootout'}
            currentOutcome={liveOutcome}
            currentMatchday={isDecisionDay ? 34 : 1}
            totalMatchdays={34}
            subTick={phase === 'shootout' ? shootoutKickIndex : Math.floor(minute / 5)}
            opponentName={isAwayHostVenue ? homeClub.name : awayClub.name}
            opponentColor={
              isAwayHostVenue
                ? homeClub.color || gameState.club.color || '#2563EB'
                : awayClub.color || '#DC2626'
            }
            opponentClub={awayOpponentPreview}
            userOvr={isAwayHostVenue ? awayClub.ovr : homeClub.ovr}
            userGoals={isAwayHostVenue ? oppGoals : userGoals}
            oppGoals={isAwayHostVenue ? userGoals : oppGoals}
            tacticLabel={
              appliedDirective && !/hold\s*shape/i.test(appliedDirective)
                ? appliedDirective
                : gameState.tactic || 'Total Football'
            }
            tacticalTempo={gameState.tacticalTempo}
            tacticalPressing={gameState.tacticalPressing}
            userSideOnPitch={isAwayHostVenue ? 'away' : 'home'}
            isModActive={isModActive}
            activeSponsorName={
              venue.useClubIdentity
                ? resolveClubLiveSponsorName(gameState, activeSponsorName)
                : undefined
            }
            activeRareStadiumEvent={venue.useClubIdentity ? gameState.activeRareStadiumEvent : null}
            compactMode={true}
            hideTopHud={true}
            initialTimeOfDay={stadiumTimeOfDay}
            forcedMatchPhase={
              phase === 'shootout'
                ? shootoutViewState.currentKick?.scored
                  ? 'goal'
                  : 'setpiece'
                : matchTelemetry.stadiumPhase
            }
            forcedGoalSide={
              phase === 'shootout'
                ? shootoutViewState.currentKick?.scored
                  ? shootoutViewState.currentKick.taker === 'user'
                    ? isAwayHostVenue
                      ? 'away'
                      : 'home'
                    : isAwayHostVenue
                    ? 'home'
                    : 'away'
                  : null
                : goalBanner
                ? goalBanner.forUser
                  ? isAwayHostVenue
                    ? 'away'
                    : 'home'
                  : isAwayHostVenue
                  ? 'home'
                  : 'away'
                : matchTelemetry.activeGoal
                ? matchTelemetry.activeGoal.forUser
                  ? isAwayHostVenue
                    ? 'away'
                    : 'home'
                  : isAwayHostVenue
                  ? 'home'
                  : 'away'
                : null
            }
            shootoutState={shootoutChoreoState}
            customTopBoardText={
              phase === 'shootout'
                ? `${competitionName.toUpperCase()} · PENALTY SHOOTOUT · RD ${shootoutViewState.activeRound}`
                : `${competitionName.toUpperCase()} · ${stageLabel.toUpperCase()}`
            }
            customBottomBoardText={
              venue.attendance === 0 &&
              venue.useClubIdentity &&
              (gameState.activeRareStadiumEvent?.type === 'stadium_ban' ||
                gameState.activeRareStadiumEvent?.emptyAllStands)
                ? `${venue.name} · BEHIND CLOSED DOORS`
                : `${venue.name} · ${venue.attendance.toLocaleString()} FANS`
            }
            customHomeBoardText={
              isAwayHostVenue
                ? `${awayClub.name.toUpperCase()} · ${awayCode}`
                : `${homeClub.name.toUpperCase()} · ${homeCode}`
            }
            customAwayBoardText={
              isAwayHostVenue
                ? `${homeClub.name.toUpperCase()} · ${homeCode}`
                : `${awayClub.name.toUpperCase()} · ${awayCode}`
            }
            worldCupMode={{
              active: false,
              stageLabel,
              isFinal,
              competitionLed: {
                title: brand.ledBoardTitle,
                subtitle: brand.ledBoardSubtitle,
                bg: brand.ledBoardBg,
                secondaryBg: brand.ledBoardSecondaryBg,
                accent: brand.ledBoardAccent,
                text: brand.ledBoardText,
              },
            }}
            containerClassName="h-[260px] sm:h-[320px] rounded-none border-0 shadow-none"
          />

          {/* Authentic Venue Architectural Tag (Top-Left Floating Overlay) */}
          <div className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 z-10 max-w-[68%] sm:max-w-[62%]">
            <div
              className="bg-slate-950/90 border rounded-xl px-2 py-1 sm:px-2.5 sm:py-1.5 shadow-md"
              style={{ borderColor: brand.scorebugBorderHex }}
            >
              <div className="text-[10.5px] sm:text-[11px] font-extrabold text-white truncate leading-tight">
                {venue.name}
              </div>
              <div
                className="text-[9px] sm:text-[9.5px] font-semibold truncate leading-tight mt-0.5"
                style={{ color: brand.accentLightHex }}
              >
                {venue.subtitle}
              </div>
            </div>
          </div>

          {/* Top-Right Compact Context Overlay (Simultaneous Rival on Decision Day OR Active Directive) */}
          {(simultaneousRivalLabel || appliedDirective) && (
            <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 hidden sm:flex flex-col items-end gap-1 max-w-[40%]">
              {simultaneousRivalLabel && (
                <div className="bg-slate-950/90 border border-sky-400/35 rounded-xl px-2.5 py-1 shadow-md text-[10px] font-bold text-sky-200 tabular-nums truncate max-w-full">
                  {simultaneousRivalLabel}
                </div>
              )}
              {appliedDirective && (
                <div className="bg-slate-950/85 border border-slate-700/80 rounded-xl px-2.5 py-1 shadow-md text-[10px] font-semibold text-slate-200 truncate max-w-full">
                  {appliedDirective}
                </div>
              )}
            </div>
          )}

          {/* Live 3D Shootout Kick Callout Banner */}
          {phase === 'shootout' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-16 sm:bottom-14 flex justify-center px-3 sm:px-4 z-20">
              {shootoutViewState.currentKick ? (
                <div
                  data-testid={`${testIdPrefix}-shootout-kick-banner`}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-xl border shadow-lg flex items-center gap-2 text-[11px] sm:text-xs font-black uppercase tracking-wider ${
                    shootoutViewState.currentKick.scored
                      ? shootoutViewState.currentKick.taker === 'user'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                        : 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-900/95 text-amber-300 border-amber-400/50'
                  }`}
                >
                  <span>
                    RD {shootoutViewState.currentKick.round} ·{' '}
                    {shootoutViewState.currentKick.taker === 'user' ? homeCode : awayCode}{' '}
                    {shootoutViewState.currentKick.scored ? 'SCORES!' : 'SAVED / MISSED!'} (
                    {shootoutViewState.userScore}–{shootoutViewState.oppScore})
                  </span>
                </div>
              ) : (
                <div
                  data-testid={`${testIdPrefix}-shootout-kick-banner`}
                  className="px-3 sm:px-3.5 py-1.5 rounded-xl border border-amber-400/50 bg-slate-950/90 text-amber-300 shadow-lg text-[11px] sm:text-xs font-black uppercase tracking-wider"
                >
                  PENALTY SHOOTOUT · STEPPING UP TO THE SPOT
                </div>
              )}
            </div>
          )}

          {/* Goal Flash Banner Overlay */}
          {goalBanner && phase === 'match' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-16 sm:bottom-14 flex justify-center px-3 sm:px-4 z-20">
              <div
                className={`px-3.5 sm:px-4 py-1.5 rounded-xl border shadow-lg flex items-center gap-2 text-[11px] sm:text-xs font-black uppercase tracking-wider ${
                  goalBanner.forUser
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-rose-600 text-white border-rose-300'
                }`}
              >
                <i className="fas fa-futbol text-[11px]" />
                <span>
                  GOAL · {goalBanner.teamName} ({goalBanner.minute}')
                </span>
              </div>
            </div>
          )}

          {/* Extra Time Floodlight Transition Banner */}
          {phase === 'extra_time_banner' && (
            <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center p-4 text-center z-20">
              <div
                className="text-[11px] font-bold uppercase tracking-widest mb-1"
                style={{ color: brand.accentLightHex }}
              >
                Deadlock After 90 Minutes · Floodlights On at {venue.name}
              </div>
              <div className="text-xl sm:text-2xl font-black text-white tracking-tight">
                EXTRA TIME · 91'–120'
              </div>
            </div>
          )}
        </div>

        {/* Footer: Penalty Shootout Kick Tracker OR Live Match Analytics */}
        {isShootoutVisible ? (
          <div
            className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-t space-y-2 text-xs"
            style={{
              backgroundColor: brand.footerBgHex,
              borderColor: brand.borderHex,
            }}
          >
            <div
              className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider"
              style={{ color: brand.accentLightHex }}
            >
              <span>Penalty Shootout · {venue.name}</span>
              <span className="font-mono tabular-nums">
                {leftCode} {isAwayHostVenue ? shootoutViewState.oppScore : shootoutViewState.userScore} : {isAwayHostVenue ? shootoutViewState.userScore : shootoutViewState.oppScore} {rightCode}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(isAwayHostVenue
                ? [
                    { code: awayCode, name: awayClub.name, kicks: shootoutViewState.oppKicks },
                    { code: homeCode, name: homeClub.name, kicks: shootoutViewState.userKicks },
                  ]
                : [
                    { code: homeCode, name: homeClub.name, kicks: shootoutViewState.userKicks },
                    { code: awayCode, name: awayClub.name, kicks: shootoutViewState.oppKicks },
                  ]
              ).map((side) => (
                <div
                  key={side.code + side.name}
                  className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-xl px-3 py-1.5"
                >
                  <span className="font-bold text-slate-200 truncate text-[11px]">
                    {side.code}{' '}
                    <span className="font-normal text-slate-400 hidden sm:inline">
                      · {side.name}
                    </span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {Array.from({ length: Math.max(5, side.kicks.length) }).map((_, i) => {
                      const kick = side.kicks[i];
                      if (!kick) {
                        return (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-sm border border-slate-700 bg-slate-800/70 inline-flex items-center justify-center text-[9px] text-slate-500"
                          >
                            ·
                          </span>
                        );
                      }
                      return (
                        <span
                          key={i}
                          className={`w-4 h-4 rounded-sm inline-flex items-center justify-center text-[10px] font-black ${
                            kick.scored
                              ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                              : 'bg-rose-500/20 border border-rose-400 text-rose-300'
                          }`}
                        >
                          {kick.scored ? '✓' : '✗'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            className="px-2.5 sm:px-4 py-2 border-t grid grid-cols-3 sm:flex sm:items-center sm:justify-between gap-1 sm:gap-2 text-[10.5px] sm:text-[11px] font-mono tabular-nums text-slate-300 text-center sm:text-left"
            style={{
              backgroundColor: brand.footerBgHex,
              borderColor: brand.borderHex,
            }}
          >
            <span className="truncate">
              <span className="sm:hidden">Poss</span>
              <span className="hidden sm:inline">Possession</span>{' '}
              <strong className="text-white">
                {isAwayHostVenue ? matchTelemetry.oppPossession : matchTelemetry.userPossession}%
              </strong>
              –{isAwayHostVenue ? matchTelemetry.userPossession : matchTelemetry.oppPossession}%
            </span>
            <span aria-hidden="true" className="text-slate-500 hidden sm:inline">
              ·
            </span>
            <span className="truncate">
              xG{' '}
              <strong style={{ color: brand.accentLightHex }}>
                {isAwayHostVenue ? matchTelemetry.oppXg : matchTelemetry.userXg}
              </strong>
              –{isAwayHostVenue ? matchTelemetry.userXg : matchTelemetry.oppXg}
            </span>
            <span aria-hidden="true" className="text-slate-500 hidden sm:inline">
              ·
            </span>
            <span className="truncate">
              Shots{' '}
              <strong className="text-white">
                {isAwayHostVenue ? matchTelemetry.oppShots : matchTelemetry.userShots}
              </strong>
              –{isAwayHostVenue ? matchTelemetry.userShots : matchTelemetry.oppShots}
            </span>
          </div>
        )}
      </div>

      {/* Halftime Touchline Call Slot (Full-Width Flush Above Commentary Feed) */}
      {halftimeSlot && <div className="w-full">{halftimeSlot}</div>}

      {/* Competition-Branded Live Commentary Feed */}
      <div
        data-competition-brand={brand.id}
        className="rounded-2xl border overflow-hidden shadow-md text-left"
        style={{
          backgroundColor: brand.topBarBgHex,
          borderColor: brand.borderHex,
        }}
      >
        <div
          className="h-[2px] w-full opacity-85"
          style={{ background: brand.topStripeGradient }}
        />
        <div
          ref={feedRef}
          data-testid={`${testIdPrefix}-commentary-feed`}
          className="p-2.5 sm:p-3 space-y-1.5 max-h-28 overflow-y-auto custom-scrollbar text-left"
        >
          {events.length === 0 ? (
            <div className="text-xs text-slate-300/85 px-2 py-0.5 flex items-center gap-2">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse"
                style={{ backgroundColor: brand.accentHex }}
              />
              <span>Kickoff at {venue.name} · Waiting for key match highlights...</span>
            </div>
          ) : (
            events.map((evt, idx) => (
              <div
                key={`${evt.minute}-${idx}`}
                className={`text-xs px-2.5 py-1.5 rounded-xl flex items-center gap-2 border ${
                  evt.isGoal
                    ? evt.forUser
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100 font-bold'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-100 font-bold'
                    : evt.isRivalUpdate
                    ? 'bg-sky-500/15 border-sky-400/35 text-sky-100 font-medium'
                    : 'bg-black/30 border-white/10 text-slate-200'
                }`}
              >
                <span
                  className="font-mono font-black tabular-nums shrink-0"
                  style={{
                    color: evt.isGoal
                      ? evt.forUser
                        ? '#6EE7B7'
                        : '#FDA4AF'
                      : evt.isRivalUpdate
                      ? '#7DD3FC'
                      : brand.accentLightHex,
                  }}
                >
                  {evt.minute}'
                </span>
                <span className="leading-snug">{evt.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
