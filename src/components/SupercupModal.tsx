import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameState, SupercupResult, WorldCupShootoutKick } from '../types';
import {
  SupercupEligibility,
  computeSupercupWinOdds,
  resolveSupercupMatch,
} from '../engine/liveSimVisualEngine';
import { formatMoney, formatNum } from '../data/gameConstants';
import { ClubLogo } from './ClubLogo';
import { BroadcastBadge } from './BroadcastBadge';
import { CompetitionLogo } from './CompetitionLogo';
import { ClubLiveMatchArena } from './ClubLiveMatchArena';
import {
  ClubLiveEvent,
  buildClubShootoutSequence,
  resolveSupercupNeutralVenue,
} from '../engine/clubLiveArenaHelpers';
import { resolveCompetitionBroadcastBrand } from '../engine/competitionBroadcastBrand';

interface SupercupModalProps {
  isOpen: boolean;
  gameState: GameState;
  eligibility: SupercupEligibility | null;
  isModActive: boolean;
  onComplete: (result: SupercupResult) => void;
  onClose: () => void;
}

type SupercupStage = 'prematch' | 'live' | 'result';

interface ScheduledSupercupEvent {
  minute: number;
  text: string;
  isGoal?: boolean;
  forUser?: boolean;
}

function buildSupercupTimeline(
  userClubName: string,
  oppClubName: string,
  cupName: string,
  res: SupercupResult
): ScheduledSupercupEvent[] {
  const goalMinutes = new Set<number>();
  const pickMin = (minLow: number, minHigh: number) => {
    for (let attempt = 0; attempt < 25; attempt++) {
      const m = minLow + Math.floor(Math.random() * Math.max(1, minHigh - minLow + 1));
      if (!goalMinutes.has(m)) {
        goalMinutes.add(m);
        return m;
      }
    }
    return minLow;
  };

  const timeline: ScheduledSupercupEvent[] = [
    { minute: 1, text: `Kickoff in the ${cupName} — season curtain raiser underway!` },
  ];

  for (let i = 0; i < res.ourScore; i++) {
    const m = pickMin(8, 88);
    timeline.push({
      minute: m,
      text: `GOAL! ${userClubName} strike in the ${cupName}!`,
      isGoal: true,
      forUser: true,
    });
  }
  for (let i = 0; i < res.oppScore; i++) {
    const m = pickMin(8, 88);
    timeline.push({
      minute: m,
      text: `GOAL! ${oppClubName} level the momentum with a clinical finish!`,
      isGoal: true,
      forUser: false,
    });
  }

  // Add 2 atmospheric non-goal moments if low-scoring
  if (res.ourScore + res.oppScore < 2) {
    timeline.push({
      minute: 37,
      text: `Fierce midfield duel — both champions testing each other under the floodlights.`,
    });
    timeline.push({
      minute: 72,
      text: `Huge save from close range keeps the ${cupName} on a knife-edge!`,
    });
  }

  return timeline.sort((a, b) => a.minute - b.minute);
}

export const SupercupModal: React.FC<SupercupModalProps> = ({
  isOpen,
  gameState,
  eligibility,
  isModActive,
  onComplete,
  onClose,
}) => {
  const [stance, setStance] = useState<'high_press' | 'balanced' | 'counter'>('high_press');
  const [stage, setStage] = useState<SupercupStage>('prematch');
  const [result, setResult] = useState<SupercupResult | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);

  // Live broadcast state
  const [matchMinute, setMatchMinute] = useState(0);
  const [liveScore, setLiveScore] = useState({ me: 0, opp: 0 });
  const [liveEvents, setLiveEvents] = useState<ClubLiveEvent[]>([]);
  const [livePhase, setLivePhase] = useState<'match' | 'shootout' | 'finished'>('match');
  const [shootoutSequence, setShootoutSequence] = useState<WorldCupShootoutKick[]>([]);
  const [shootoutKickIndex, setShootoutKickIndex] = useState(-1);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 3>(1);

  const hasKickedOffRef = useRef(false);
  const isCompletingRef = useRef(false);
  const speedRef = useRef<1 | 3>(1);
  const timerRef = useRef<number | null>(null);
  const shootoutTimersRef = useRef<number[]>([]);
  const scheduledEventsRef = useRef<ScheduledSupercupEvent[]>([]);
  const revealedIdxRef = useRef<number>(0);

  const clearBroadcastTimers = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    shootoutTimersRef.current.forEach((t) => window.clearTimeout(t));
    shootoutTimersRef.current = [];
  };

  // Reset modal state cleanly whenever opened or eligibility changes across seasons
  useEffect(() => {
    clearBroadcastTimers();
    if (isOpen) {
      setStance('high_press');
      setStage('prematch');
      setResult(null);
      setIsCompleting(false);
      setMatchMinute(0);
      setLiveScore({ me: 0, opp: 0 });
      setLiveEvents([]);
      setLivePhase('match');
      setShootoutSequence([]);
      setShootoutKickIndex(-1);
      setSpeedMultiplier(1);
      speedRef.current = 1;
      hasKickedOffRef.current = false;
      isCompletingRef.current = false;
      scheduledEventsRef.current = [];
      revealedIdxRef.current = 0;
    }
    return () => clearBroadcastTimers();
  }, [isOpen, eligibility?.cupName, eligibility?.opponent?.id, gameState.year]);

  // Prevent Escape-key dismissal once match has kicked off or result is decided (prevents save-scum replay)
  useEffect(() => {
    if (!isOpen || (!result && stage === 'prematch')) return;
    const blockEscapeAfterResult = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', blockEscapeAfterResult, true);
    return () => window.removeEventListener('keydown', blockEscapeAfterResult, true);
  }, [isOpen, result, stage]);

  const effectiveCountry = gameState.club.country || 'GER';

  const supercupBrand = useMemo(
    () =>
      resolveCompetitionBroadcastBrand({
        competitionKind: 'supercup',
        competitionId: 'supercup',
        competitionName: eligibility?.cupName || 'Supercup',
        country: effectiveCountry,
        tier: 1,
        isFinal: true,
      }),
    [eligibility?.cupName, effectiveCountry]
  );

  if (!isOpen || !eligibility) return null;

  const supercupOdds = computeSupercupWinOdds(gameState, eligibility, stance);

  const finishToResult = (res: SupercupResult) => {
    clearBroadcastTimers();
    setMatchMinute(90);
    setLiveScore({ me: res.ourScore, opp: res.oppScore });
    setLivePhase('finished');
    setStage('result');
  };

  const runShootoutBroadcast = (res: SupercupResult) => {
    clearBroadcastTimers();
    const seq = buildClubShootoutSequence(
      res.ourPenScore ?? (res.won ? 5 : 4),
      res.oppPenScore ?? (res.won ? 4 : 5)
    );
    setShootoutSequence(seq);
    setShootoutKickIndex(0);
    setLivePhase('shootout');
    setLiveEvents((prev) => [
      ...prev,
      { minute: 90, text: `Level after 90 minutes — the ${eligibility.cupName} goes to penalties!` },
    ]);

    const stepMs = speedRef.current === 3 ? 340 : 760;
    seq.forEach((kick, idx) => {
      const tid = window.setTimeout(() => {
        setShootoutKickIndex(idx + 1);
        setLiveEvents((prev) => [
          ...prev,
          {
            minute: 90,
            text: `${kick.taker === 'user' ? gameState.club.name : eligibility.opponent.name} — ${
              kick.scored ? 'SCORES from the spot!' : 'SAVED / MISSED!'
            }`,
            isGoal: kick.scored,
            forUser: kick.taker === 'user',
          },
        ]);
      }, (idx + 1) * stepMs);
      shootoutTimersRef.current.push(tid);
    });

    const endTid = window.setTimeout(() => {
      finishToResult(res);
    }, (seq.length + 1) * stepMs + 420);
    shootoutTimersRef.current.push(endTid);
  };

  const handleSpeedChange = (nextSpeed: 1 | 3) => {
    speedRef.current = nextSpeed;
    setSpeedMultiplier(nextSpeed);
  };

  const handleSkipBroadcast = () => {
    if (!result) return;
    finishToResult(result);
  };

  const handleKickoff = () => {
    if (hasKickedOffRef.current || result) return;
    hasKickedOffRef.current = true;
    const res = resolveSupercupMatch(gameState, eligibility, stance);
    setResult(res);

    const timeline = buildSupercupTimeline(
      gameState.club.name,
      eligibility.opponent.name,
      eligibility.cupName,
      res
    );
    scheduledEventsRef.current = timeline;
    revealedIdxRef.current = 0;

    setMatchMinute(1);
    setLiveScore({ me: 0, opp: 0 });
    setLiveEvents([]);
    setLivePhase('match');
    setStage('live');

    let curMin = 0;
    let curMe = 0;
    let curOpp = 0;

    const tick = () => {
      const step = speedRef.current === 3 ? 3 : 1;
      curMin = Math.min(90, curMin + step);
      setMatchMinute(curMin);

      const newlyRevealed: ClubLiveEvent[] = [];
      while (
        revealedIdxRef.current < scheduledEventsRef.current.length &&
        scheduledEventsRef.current[revealedIdxRef.current].minute <= curMin
      ) {
        const ev = scheduledEventsRef.current[revealedIdxRef.current];
        revealedIdxRef.current += 1;
        if (ev.isGoal) {
          if (ev.forUser) curMe += 1;
          else curOpp += 1;
        }
        newlyRevealed.push(ev);
      }

      if (newlyRevealed.length > 0) {
        setLiveScore({ me: curMe, opp: curOpp });
        setLiveEvents((prev) => [...prev, ...newlyRevealed]);
      }

      if (curMin >= 90) {
        clearBroadcastTimers();
        if (res.decidedOnPens) {
          runShootoutBroadcast(res);
        } else {
          const endTid = window.setTimeout(() => {
            finishToResult(res);
          }, speedRef.current === 3 ? 350 : 700);
          shootoutTimersRef.current.push(endTid);
        }
      }
    };

    timerRef.current = window.setInterval(tick, 90);
  };

  const handleComplete = () => {
    if (!result || isCompletingRef.current) return;
    isCompletingRef.current = true;
    setIsCompleting(true);
    onComplete(result);
  };

  const stanceLabel =
    stance === 'high_press'
      ? 'High Press'
      : stance === 'balanced'
      ? 'Balanced Control'
      : 'Counter Block';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070B14]/82 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={eligibility.cupName}
    >
      <div
        data-competition-brand={supercupBrand.id}
        className={`w-full ${
          stage === 'live' ? 'max-w-3xl p-2 sm:p-3' : 'max-w-xl bg-white border-[#E6E3DC]'
        } rounded-[24px] sm:rounded-[32px] border shadow-[0_24px_64px_rgba(24,25,31,0.28)] overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh] min-h-0 my-auto shrink-0 relative`}
        style={
          stage === 'live'
            ? {
                backgroundColor: supercupBrand.shellBgHex,
                borderColor: supercupBrand.borderHex,
                boxShadow: `0 24px 64px rgba(0, 0, 0, 0.55), 0 0 0 1px ${supercupBrand.borderHex}`,
              }
            : undefined
        }
      >
        {/* Top Competition Signature Hairline */}
        {stage !== 'live' && (
          <div
            className="h-1.5 w-full shrink-0"
            style={{ background: supercupBrand.topStripeGradient }}
          />
        )}

        {/* STAGE: LIVE 3D STADIUM SUPERCUP BROADCAST */}
        {stage === 'live' ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">
            <ClubLiveMatchArena
              competitionName={eligibility.cupName}
              competitionId="supercup"
              competitionKind="supercup"
              stageLabel="Season Curtain Raiser"
              country={effectiveCountry}
              tier={1}
              broadcastCompetitionId="supercup"
              gameState={gameState}
              homeClub={{
                id: gameState.club.id,
                name: gameState.club.name,
                ovr: gameState.club.baseOvr,
                color: gameState.club.color,
                logo: gameState.club.logo,
                fallbackLogo: gameState.club.fallbackLogo,
              }}
              awayClub={{
                id: eligibility.opponent.id,
                name: eligibility.opponent.name,
                ovr: eligibility.opponent.baseOvr,
                color: eligibility.opponent.color,
                logo: eligibility.opponent.logo,
                fallbackLogo: eligibility.opponent.fallbackLogo,
                country: eligibility.opponent.country || effectiveCountry,
                tier: eligibility.opponent.tier ?? 1,
                stadium: eligibility.opponent.stadium,
                stadiumName: eligibility.opponent.stadiumName,
                stadiumStyle: eligibility.opponent.stadiumStyle,
                isReserve: eligibility.opponent.isReserve,
              }}
              isHomeMatch={false}
              isFinal={true}
              isModActive={isModActive}
              stadiumOverride={resolveSupercupNeutralVenue(effectiveCountry)}
              minute={matchMinute}
              endMinute={90}
              userGoals={liveScore.me}
              oppGoals={liveScore.opp}
              phase={livePhase}
              appliedDirective={stanceLabel}
              events={liveEvents}
              shootoutSequence={shootoutSequence}
              shootoutKickIndex={shootoutKickIndex}
              speedMultiplier={speedMultiplier}
              onSpeedChange={handleSpeedChange}
              onSkip={handleSkipBroadcast}
              testIdPrefix="supercup-live"
            />
          </div>
        ) : (
          <>
            {/* Competition-Branded Supercup Broadcast Header */}
            <div
              className="relative overflow-hidden px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-center justify-between gap-3 shrink-0 text-white"
              style={{
                background: `linear-gradient(135deg, ${supercupBrand.topBarBgHex} 0%, ${supercupBrand.shellBgHex} 62%, ${supercupBrand.accentDarkHex} 100%)`,
                borderColor: supercupBrand.borderHex,
              }}
            >
              <div
                className="absolute -right-10 -top-10 w-40 h-40 rounded-full blur-2xl pointer-events-none opacity-30"
                style={{ background: supercupBrand.accentHex }}
              />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <CompetitionLogo
                  kind="supercup"
                  country={effectiveCountry}
                  isModActive={isModActive}
                  alt={eligibility.cupName}
                  className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
                  data-testid="supercup-comp-logo"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                    <span
                      className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${supercupBrand.badgeBgClass} ${supercupBrand.badgeTextClass}`}
                    >
                      {supercupBrand.tagline}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-white/90 bg-white/12 border border-white/20 px-2 py-0.5 rounded-full">
                      Pre-Season Curtain Raiser
                    </span>
                    {isModActive && (
                      <div className="bg-black/45 border border-white/15 rounded-lg px-2 py-0.5 inline-flex items-center shrink-0">
                        <BroadcastBadge
                          country={effectiveCountry}
                          competitionId="supercup"
                          isModActive={isModActive}
                          tier={1}
                        />
                      </div>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white tracking-tight leading-tight break-words">
                    {eligibility.cupName}
                  </h2>
                </div>
              </div>
              {!result && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close supercup showcase"
                  className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/85 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <i className="fa-solid fa-xmark text-xs" />
                </button>
              )}
            </div>

            <div className="p-4 sm:p-6 space-y-5 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">
              {/* Matchup Crest Header */}
              <div className="bg-[#F6F5F1] border border-[#E6E3DC] rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex flex-col items-center text-center flex-1 min-w-0">
                  <ClubLogo
                    club={gameState.club}
                    size={52}
                    isModActive={isModActive}
                    className="w-12 h-12 sm:w-14 sm:h-14"
                  />
                  <div className="text-xs sm:text-sm font-extrabold text-[#18191F] mt-2 break-words">
                    {gameState.club.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    {gameState.club.baseOvr} OVR
                  </div>
                  {eligibility.userQualificationLabel && (
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                      {eligibility.userQualificationLabel}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center px-3 shrink-0">
                  {result ? (
                    <div className="text-center">
                      <div
                        className="px-4 py-1.5 rounded-2xl border text-2xl sm:text-3xl font-black text-white tabular-nums shadow-sm"
                        style={{
                          backgroundColor: supercupBrand.scoreboardBgHex,
                          borderColor: supercupBrand.scorebugBorderHex,
                        }}
                      >
                        {result.ourScore} – {result.oppScore}
                      </div>
                      {result.decidedOnPens && (
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 mt-1.5">
                          Pens ({result.ourPenScore}–{result.oppPenScore})
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      className="px-3.5 py-1 rounded-full text-white text-xs font-black tracking-wider border shadow-sm"
                      style={{
                        backgroundColor: supercupBrand.topBarBgHex,
                        borderColor: supercupBrand.scorebugBorderHex,
                      }}
                    >
                      VS
                    </div>
                  )}
                  {!result && (
                    <div className="text-[10px] font-bold text-emerald-700 mt-1.5 tabular-nums">
                      Win Odds: {supercupOdds.winProbPct}%
                    </div>
                  )}
                  <div className="text-[10px] font-semibold text-[#6B7280] mt-1 tabular-nums">
                    Prize Pool: {formatMoney(eligibility.prizeK)}
                  </div>
                </div>

                <div className="flex flex-col items-center text-center flex-1 min-w-0">
                  <ClubLogo
                    club={eligibility.opponent}
                    size={52}
                    isModActive={isModActive}
                    className="w-12 h-12 sm:w-14 sm:h-14"
                  />
                  <div className="text-xs sm:text-sm font-extrabold text-[#18191F] mt-2 break-words">
                    {eligibility.opponent.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    {eligibility.opponent.baseOvr} OVR
                  </div>
                  {eligibility.opponentQualificationLabel && (
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#4B5563] bg-white border border-[#E6E3DC] px-2 py-0.5 rounded-md">
                      {eligibility.opponentQualificationLabel}
                    </div>
                  )}
                </div>
              </div>

              {!result ? (
                <>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280] mb-2">
                      Select Matchday Tactical Stance
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-stretch">
                      {[
                        {
                          id: 'high_press' as const,
                          title: 'High Press',
                          desc: '+Attacking tempo & early overload',
                        },
                        {
                          id: 'balanced' as const,
                          title: 'Balanced Control',
                          desc: 'Controlled midfield shape',
                        },
                        {
                          id: 'counter' as const,
                          title: 'Counter Block',
                          desc: 'Compact low block + fast transitions',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStance(opt.id)}
                          className={`h-full min-h-[44px] p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-start ${
                            stance === opt.id
                              ? 'text-white shadow-sm'
                              : 'bg-[#F6F5F1] text-[#18191F] border-[#E6E3DC] hover:border-[#18191F]'
                          }`}
                          style={
                            stance === opt.id
                              ? {
                                  backgroundColor: supercupBrand.topBarBgHex,
                                  borderColor: supercupBrand.scorebugBorderHex,
                                }
                              : undefined
                          }
                        >
                          <div className="text-xs font-extrabold whitespace-nowrap">{opt.title}</div>
                          <div
                            className={`text-[10.5px] leading-snug mt-1 ${
                              stance === opt.id ? 'text-white/80' : 'text-[#6B7280]'
                            }`}
                          >
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleKickoff}
                    className="w-full py-3 rounded-2xl text-white text-sm font-extrabold transition cursor-pointer shadow-md hover:brightness-110"
                    style={{
                      background: `linear-gradient(90deg, ${supercupBrand.topBarBgHex} 0%, ${supercupBrand.accentDarkHex} 100%)`,
                      border: `1px solid ${supercupBrand.scorebugBorderHex}`,
                    }}
                  >
                    Kick Off {eligibility.cupName} →
                  </button>
                </>
              ) : (
                <div className="space-y-4">
                  <div
                    className={`rounded-2xl p-4 border text-center ${
                      result.won
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="text-sm font-black uppercase tracking-wider">
                      {result.won
                        ? `${eligibility.cupName} Champions!`
                        : `Runners-Up · ${eligibility.cupName}`}
                    </div>
                    <div className="text-xs font-semibold mt-1 tabular-nums">
                      {result.won
                        ? `Silverware lifted in front of ${formatNum(
                            Math.round((gameState.club.stadium || 40000) * 0.94)
                          )} supporters · +${formatMoney(result.prizeK)} trophy bonus awarded`
                        : `Appearance purse +${formatMoney(result.prizeK)} credited to Treasury.`}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isCompleting}
                    onClick={handleComplete}
                    className="w-full py-3 rounded-2xl bg-[#18191F] hover:bg-[#2A2C35] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-extrabold transition cursor-pointer"
                  >
                    {result.won
                      ? 'Collect Silverware & Start Season →'
                      : 'Continue to Season Kickoff →'}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
