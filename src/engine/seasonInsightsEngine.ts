import { StadiumPolicy } from '../types';
import { formatMoney, formatNum } from '../data/gameConstants';

export type CausalTone = 'positive' | 'negative' | 'neutral' | 'warning';

export interface CausalInsightItem {
  id: string;
  category: 'Squad' | 'Crowd' | 'Finance' | 'Board';
  headline: string;
  cause: string;
  tone: CausalTone;
  icon: string;
}

export interface SeasonCausalInput {
  country?: string;
  pos: number;
  targetPos: number;
  isPromoted?: boolean;
  isRelegated?: boolean;
  isChampion?: boolean;
  ovrDelta: number;
  endOvr: number;
  graduatedYouthsCount: number;
  transfersIn: number;
  transfersOut: number;
  coachName?: string;
  coachBoost?: number;
  decayReasons?: string[];
  avgAttendance: number;
  prevAttendance?: number;
  stadiumCapacity: number;
  fillPct: number;
  stadiumPolicy?: StadiumPolicy;
  isClosedDoors?: boolean;
  netProfitK: number;
  revenueK: number;
  wagesK: number;
  matchdayIncomeK?: number;
  endBudgetK: number;
  boardTrustAfter: number;
  trustDelta?: number;
  pointsDeducted?: number;
}

export interface AttendanceDriverItem {
  id: string;
  label: string;
  detail: string;
  tone: CausalTone;
  icon: string;
}

export interface AttendanceDriversResult {
  yoyDelta: number | null;
  yoyDeltaPct: number | null;
  summary: string;
  drivers: AttendanceDriverItem[];
}

const POLICY_LABELS: Record<StadiumPolicy, { name: string; effect: string }> = {
  balanced: {
    name: 'Balanced Tradition',
    effect: 'Steady supporter renewals and neutral ticket pricing.',
  },
  ultras: {
    name: 'Ultras First',
    effect: 'Loud matchday atmosphere (+1 OVR lift) with higher protest variance.',
  },
  commercial: {
    name: 'Executive Hospitality',
    effect: 'Higher yield per seat (+18% gate revenue) with tighter fan patience.',
  },
  family: {
    name: 'Grassroots & Family',
    effect: 'Affordable seats accelerate fanbase growth (+25%) and academy ties.',
  },
};

const joinClauses = (parts: string[]): string => {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
};

/**
 * Generates crisp "Signal -> Cause" takeaways for the Season Finish debrief
 * so a zoomed-out Sporting Director sim always explains *why* numbers moved.
 */
export function buildSeasonCausalInsights(input: SeasonCausalInput): CausalInsightItem[] {
  const insights: CausalInsightItem[] = [];
  const country = input.country || 'GER';

  // 1. Squad OVR movement
  const ovrDrivers: string[] = [];
  if (typeof input.coachBoost === 'number' && input.coachBoost > 0 && input.coachName) {
    ovrDrivers.push(`${input.coachName}'s +${input.coachBoost} tactical lift`);
  } else if (typeof input.coachBoost === 'number' && input.coachBoost < 0 && input.coachName) {
    ovrDrivers.push(`${input.coachName}'s system friction (${input.coachBoost})`);
  }
  if (input.graduatedYouthsCount > 0) {
    ovrDrivers.push(
      `${input.graduatedYouthsCount} academy graduate${input.graduatedYouthsCount === 1 ? '' : 's'}`
    );
  }
  if (input.transfersIn > 0) {
    ovrDrivers.push(`${input.transfersIn} signing${input.transfersIn === 1 ? '' : 's'}`);
  }
  if (input.decayReasons && input.decayReasons.length > 0) {
    const firstDecay = input.decayReasons[0].replace(/\.$/, '');
    ovrDrivers.push(firstDecay.charAt(0).toLowerCase() + firstDecay.slice(1));
  } else if (input.transfersOut > 0 && input.ovrDelta < 0) {
    ovrDrivers.push(`${input.transfersOut} key departure${input.transfersOut === 1 ? '' : 's'}`);
  }

  const ovrSign = input.ovrDelta > 0 ? '+' : '';
  const ovrHeadline =
    input.ovrDelta === 0
      ? `Squad held steady at ${input.endOvr} OVR`
      : `Squad ${ovrSign}${input.ovrDelta} OVR (now ${input.endOvr})`;
  const ovrCause =
    ovrDrivers.length > 0
      ? `Driven by ${joinClauses(ovrDrivers.slice(0, 3))}.`
      : input.ovrDelta > 0
      ? 'Training cohesion and steady minutes lifted overall quality.'
      : input.ovrDelta < 0
      ? 'Aging legs and attrition slightly outweighed incoming talent.'
      : 'Gains from training and deals cancelled out natural squad turnover.';

  insights.push({
    id: 'squad',
    category: 'Squad',
    headline: ovrHeadline,
    cause: ovrCause,
    tone: input.ovrDelta > 0 ? 'positive' : input.ovrDelta < 0 ? 'negative' : 'neutral',
    icon: input.ovrDelta >= 0 ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down',
  });

  // 2. Crowd / Attendance demand
  const hasPrevAtt = typeof input.prevAttendance === 'number' && input.prevAttendance > 0;
  const attDiff = hasPrevAtt ? Math.round(input.avgAttendance - (input.prevAttendance as number)) : 0;
  const attPct = hasPrevAtt ? Math.round((attDiff / (input.prevAttendance as number)) * 100) : 0;
  const policyInfo = input.stadiumPolicy ? POLICY_LABELS[input.stadiumPolicy] : POLICY_LABELS.balanced;

  let crowdHeadline = `Crowd averaged ${formatNum(input.avgAttendance)} (${input.fillPct}% full)`;
  let crowdCause = '';
  let crowdTone: CausalTone = 'neutral';

  if (input.isClosedDoors || input.avgAttendance <= 0) {
    crowdHeadline = 'Empty stands under closed-doors sanction';
    crowdCause = 'Federation punishment blocked home turnstiles for the entire campaign.';
    crowdTone = 'negative';
  } else {
    const crowdReasons: string[] = [];
    if (input.isChampion) crowdReasons.push('a title-winning surge');
    else if (input.isPromoted) crowdReasons.push('promotion buzz');
    else if (input.isRelegated) crowdReasons.push('relegation disappointment');
    else if (input.pos <= input.targetPos) crowdReasons.push(`outperforming your ${input.targetPos === 1 ? 'title' : `Top ${input.targetPos}`} brief`);
    else if (input.pos > input.targetPos + 3) crowdReasons.push('results slipping behind expectations');

    if (input.fillPct >= 92) {
      crowdReasons.push('near-sellout demand against the seating ceiling');
    } else if (input.stadiumPolicy && input.stadiumPolicy !== 'balanced') {
      crowdReasons.push(`${policyInfo.name} ticketing`);
    }

    if (hasPrevAtt && Math.abs(attPct) >= 3) {
      crowdHeadline = `Crowd ${attPct > 0 ? '+' : ''}${attPct}% YoY (${formatNum(input.avgAttendance)} avg)`;
      crowdTone = attPct > 0 ? 'positive' : 'warning';
    } else {
      crowdTone = input.fillPct >= 75 ? 'positive' : 'neutral';
    }

    crowdCause =
      crowdReasons.length > 0
        ? `Shaped by ${joinClauses(crowdReasons.slice(0, 2))}.`
        : input.fillPct >= 90
        ? 'Expanding stands will immediately turn pent-up demand into gate income.'
        : `Steady ${input.fillPct}% fill rate with room to grow through wins and promotions.`;
  }

  insights.push({
    id: 'crowd',
    category: 'Crowd',
    headline: crowdHeadline,
    cause: crowdCause,
    tone: crowdTone,
    icon: crowdTone === 'negative' ? 'fa-ban' : 'fa-users',
  });

  // 3. Financial result
  const netLabel = `${input.netProfitK >= 0 ? '+' : ''}${formatMoney(input.netProfitK, country)}`;
  const wageRatio = input.revenueK > 0 ? Math.round((input.wagesK / input.revenueK) * 100) : 0;
  let finHeadline = `Net ${netLabel} on the balance sheet`;
  let finCause = '';
  let finTone: CausalTone = input.netProfitK >= 0 ? 'positive' : input.endBudgetK < 0 ? 'negative' : 'warning';

  const gateShare =
    input.matchdayIncomeK && input.revenueK > 0
      ? Math.round((input.matchdayIncomeK / input.revenueK) * 100)
      : 0;

  if (input.endBudgetK < 0) {
    finHeadline = `Treasury slipped to ${formatMoney(input.endBudgetK, country)}`;
    finCause = `Payroll absorbed ${wageRatio}% of revenue — trim wages or raise gate income before borrowing costs bite.`;
  } else if (input.netProfitK >= 0) {
    finCause =
      gateShare >= 25
        ? `Matchday gates (${gateShare}% of income) and disciplined payroll (${wageRatio}%) left a healthy surplus.`
        : `Total income (${formatMoney(input.revenueK, country)}) comfortably covered wages (${wageRatio}% of revenue).`;
  } else {
    finCause = `Wages consumed ${wageRatio}% of revenue; promotions, sponsor deals, or higher fill rates will close the gap.`;
  }

  insights.push({
    id: 'finance',
    category: 'Finance',
    headline: finHeadline,
    cause: finCause,
    tone: finTone,
    icon: finTone === 'positive' ? 'fa-coins' : 'fa-scale-unbalanced',
  });

  // 4. Board trust / expectations
  const gap = input.targetPos - input.pos;
  const trustDelta = typeof input.trustDelta === 'number' ? input.trustDelta : 0;
  const deltaSuffix = trustDelta !== 0 ? ` (${trustDelta > 0 ? '+' : ''}${trustDelta})` : '';
  let boardHeadline = `Board trust at ${input.boardTrustAfter}/100${deltaSuffix}`;
  let boardCause = '';
  let boardTone: CausalTone = 'neutral';

  const targetLabel = input.targetPos === 1 ? 'title' : `Top ${input.targetPos}`;
  if (input.pointsDeducted && input.pointsDeducted > 0) {
    boardCause = `A ${input.pointsDeducted}-point deduction weighed heavily on the table finish (#${input.pos} vs ${targetLabel}).`;
    boardTone = 'warning';
  } else if (input.isChampion) {
    boardCause = `Winning the league crushed the ${targetLabel} brief and earned maximum goodwill.`;
    boardTone = 'positive';
  } else if (input.isPromoted) {
    boardCause = `Promotion ahead of schedule locked in strong boardroom backing for the step up.`;
    boardTone = 'positive';
  } else if (input.isRelegated) {
    boardCause = `Drop from the division fell sharply short of the board's ${targetLabel} expectation.`;
    boardTone = 'negative';
  } else if (gap >= 3) {
    boardCause = `Finishing #${input.pos} beat your ${targetLabel} brief by ${gap} places.`;
    boardTone = 'positive';
  } else if (gap >= 0) {
    boardCause = `Finishing #${input.pos} met the ${targetLabel} mandate and kept board patience steady.`;
    boardTone = 'positive';
  } else {
    boardCause = `Finishing #${input.pos} missed your ${targetLabel} target by ${Math.abs(gap)} place${Math.abs(gap) === 1 ? '' : 's'}.`;
    boardTone = input.boardTrustAfter < 40 ? 'negative' : 'warning';
  }

  insights.push({
    id: 'board',
    category: 'Board',
    headline: boardHeadline,
    cause: boardCause,
    tone: boardTone,
    icon: boardTone === 'positive' ? 'fa-shield-halved' : boardTone === 'negative' ? 'fa-triangle-exclamation' : 'fa-landmark',
  });

  return insights;
}

export interface AttendanceDriversInput {
  currentAvgAtt: number;
  previousAvgAtt?: number;
  capacity: number;
  policy: StadiumPolicy;
  lastStatus?: 'C' | 'P' | 'R' | string;
  tier: number;
  totalSupporters: number;
}

/**
 * Generates crisp year-over-year crowd delta and cause-and-effect drivers
 * for the 5-Year Attendance Analytics modal.
 */
export function buildAttendanceDrivers(input: AttendanceDriversInput): AttendanceDriversResult {
  const safeCap = Math.max(1, input.capacity || 1000);
  const utilPct = Math.min(100, Math.round((input.currentAvgAtt / safeCap) * 100));
  const hasPrev = typeof input.previousAvgAtt === 'number' && input.previousAvgAtt > 0;
  const yoyDelta = hasPrev ? Math.round(input.currentAvgAtt - (input.previousAvgAtt as number)) : null;
  const yoyDeltaPct = hasPrev
    ? Math.round((((input.currentAvgAtt - (input.previousAvgAtt as number)) / (input.previousAvgAtt as number)) * 100))
    : null;

  const drivers: AttendanceDriverItem[] = [];

  if (input.currentAvgAtt <= 0) {
    return {
      yoyDelta,
      yoyDeltaPct,
      summary: 'Closed-doors federation sanction kept turnstiles shut this season.',
      drivers: [
        {
          id: 'sanction',
          label: 'Closed-Doors Ban',
          detail: 'Normal crowds automatically resume next season once the ban expires.',
          tone: 'negative',
          icon: 'fa-ban',
        },
      ],
    };
  }

  // YoY movement driver
  if (yoyDelta !== null && yoyDeltaPct !== null) {
    if (yoyDeltaPct >= 4) {
      drivers.push({
        id: 'momentum',
        label: `Up ${formatNum(yoyDelta)} fans (+${yoyDeltaPct}%) vs last season`,
        detail:
          input.lastStatus === 'C'
            ? 'Title triumph sparked surging home ticket demand.'
            : input.lastStatus === 'P'
            ? 'Promotion into a higher tier pulled fresh supporters through the gates.'
            : 'Strong sporting momentum and growing fanbase lifted average turnouts.',
        tone: 'positive',
        icon: 'fa-arrow-trend-up',
      });
    } else if (yoyDeltaPct <= -4) {
      drivers.push({
        id: 'momentum',
        label: `Down ${formatNum(Math.abs(yoyDelta))} fans (${yoyDeltaPct}%) vs last season`,
        detail:
          input.lastStatus === 'R'
            ? 'Relegation dampened season-ticket renewals and casual walk-ups.'
            : 'Results or atmosphere dipped below last season, softening home crowds.',
        tone: 'warning',
        icon: 'fa-arrow-trend-down',
      });
    } else {
      drivers.push({
        id: 'momentum',
        label: 'Flat year-over-year demand',
        detail: 'Matchday turnout is tracking closely with last season’s baseline.',
        tone: 'neutral',
        icon: 'fa-minus',
      });
    }
  }

  // Capacity pressure vs headroom
  if (utilPct >= 92) {
    drivers.push({
      id: 'capacity',
      label: `Capacity bottleneck (${utilPct}% full)`,
      detail: 'Near-sellout crowds mean expanding seats converts pent-up demand directly into gate cash.',
      tone: 'positive',
      icon: 'fa-expand',
    });
  } else if (utilPct <= 35) {
    const gapSeats = Math.max(0, safeCap - input.currentAvgAtt);
    drivers.push({
      id: 'capacity',
      label: `${formatNum(gapSeats)} empty seats per home game`,
      detail: 'Hold off on stadium expansion — promotions, wins, and Grassroots ticketing unlock more cash right now.',
      tone: 'neutral',
      icon: 'fa-chair',
    });
  } else {
    drivers.push({
      id: 'capacity',
      label: `Healthy headroom (${utilPct}% full)`,
      detail: `${formatNum(safeCap - input.currentAvgAtt)} spare seats absorb promotion surges without rushing construction.`,
      tone: 'neutral',
      icon: 'fa-building-columns',
    });
  }

  // Policy driver
  const policyInfo = POLICY_LABELS[input.policy] || POLICY_LABELS.balanced;
  drivers.push({
    id: 'policy',
    label: `Strategy: ${policyInfo.name}`,
    detail: policyInfo.effect,
    tone: input.policy === 'family' || input.policy === 'ultras' ? 'positive' : 'neutral',
    icon: 'fa-people-group',
  });

  const summary =
    utilPct >= 92
      ? 'Sellout pressure detected — adding seats now pays back quickly.'
      : yoyDeltaPct !== null && yoyDeltaPct >= 5
      ? `Demand is rising (+${yoyDeltaPct}% YoY) across ${formatNum(input.totalSupporters)} supporters.`
      : yoyDeltaPct !== null && yoyDeltaPct <= -5
      ? `Turnout slipped (${yoyDeltaPct}% YoY) — results and atmosphere are the fastest lever.`
      : `${utilPct}% bowl utilization across ${formatNum(input.totalSupporters)} supporters.`;

  return { yoyDelta, yoyDeltaPct, summary, drivers };
}
