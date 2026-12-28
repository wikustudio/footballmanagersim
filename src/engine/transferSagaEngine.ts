import { Club, CorePlayer, TransferSaga, TransferSagaOption } from '../types';
import { getLeagueScaledVal } from '../data/gameConstants';

const FIRST_NAMES = ['Mateo', 'Lucas', 'Julian', 'Marco', 'Stefan', 'Victor', 'Leo', 'Gabriel', 'Alexander', 'Kylian', 'Enzo', 'Florian'];
const LAST_NAMES = ['Silva', 'Moreno', 'Mendoza', 'Kovacic', 'Vargas', 'Santos', 'Bauer', 'Novak', 'Alvarez', 'Diallo', 'Gomez', 'Richter'];
const POSITIONS: ('GK' | 'DEF' | 'MID' | 'FWD')[] = ['FWD', 'MID', 'DEF', 'GK'];

export const generateTransferSaga = (
  club: Club,
  rivalName?: string,
  corePlayers?: CorePlayer[]
): TransferSaga => {
  const types: TransferSaga['type'][] = ['release_clause', 'rival_bidding_war', 'star_ultimatum'];
  const sagaType = types[Math.floor(Math.random() * types.length)];
  const rival = rivalName || 'Arch-Rivals';

  const eligibleCore = Array.isArray(corePlayers) && corePlayers.length > 0 ? corePlayers : [];
  const chosenCore =
    eligibleCore.length > 0 && sagaType !== 'rival_bidding_war'
      ? eligibleCore[Math.floor(Math.random() * eligibleCore.length)]
      : null;

  const fName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const lName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const playerName = chosenCore ? chosenCore.name : `${fName} ${lName}`;
  const pos: TransferSaga['playerPos'] = chosenCore
    ? chosenCore.pos
    : POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
  const playerOvr = chosenCore
    ? chosenCore.ovr
    : Math.min(96, club.baseOvr + Math.floor(Math.random() * 5) + 2);
  const isCoreIcon = Boolean(chosenCore);
  const playerAge = chosenCore?.age;

  if (sagaType === 'release_clause') {
    const baseWindfall = getLeagueScaledVal(club.tier, 36000, club.country || 'GER');
    // Slight market variance so outcomes aren't memorized EV spreadsheets
    const varianceMult = 0.85 + Math.random() * 0.35;
    const windfallK = Math.round(baseWindfall * varianceMult);
    const retainCostK = Math.round(windfallK * (0.38 + Math.random() * 0.14));
    const hardballHoldPct = chosenCore ? Math.max(0.42, Math.min(0.78, chosenCore.loyalty / 115)) : 0.55;

    const options: TransferSagaOption[] = [
      {
        title: 'Cash In on Clause',
        desc: `Take the fee and replace ${playerName} with a hungry successor (-2 OVR).`,
        icon: 'fa-money-bill-wave',
        budgetChange: windfallK,
        ovrChange: -2,
        moraleChange: isCoreIcon ? -9 : -5,
        reputationChange: -2,
        riskTag: 'Core Exit',
        replacesCoreName: isCoreIcon ? playerName : undefined,
      },
      {
        title: 'Offer Loyalty Renewal',
        desc: `Heavy wage-package counter to lock ${playerName} in for the long haul.`,
        icon: 'fa-signature',
        budgetChange: -retainCostK,
        ovrChange: 0,
        moraleChange: isCoreIcon ? 14 : 10,
        reputationChange: 8,
        riskTag: 'Cash Bite',
      },
      {
        title: 'Call Their Bluff',
        desc: `Refuse talks publicly. ${Math.round(hardballHoldPct * 100)}% chance ${playerName} stays; otherwise dressing-room fallout.`,
        icon: 'fa-shield-halved',
        budgetChange: 0,
        ovrChange: 0,
        moraleChange: -14,
        reputationChange: 4,
        successRate: Number(hardballHoldPct.toFixed(2)),
        riskTag: 'Volatile',
      },
    ];

    return {
      id: `saga_${Date.now()}`,
      title: isCoreIcon ? `Club Icon Clause Triggered` : 'Release Clause Triggered',
      type: 'release_clause',
      playerName,
      playerPos: pos,
      playerOvr,
      playerAge,
      isCoreIcon,
      suitorClub: 'Continental Powerhouse',
      narrative: isCoreIcon
        ? `A foreign giant has activated the release clause for your ${pos} cornerstone ${playerName} (${playerAge}y, ${playerOvr} OVR). The dressing room is watching your move.`
        : `A continental powerhouse submitted formal notice to trigger ${playerName}'s (${playerOvr} OVR) release clause.`,
      options,
    };
  } else if (sagaType === 'rival_bidding_war') {
    const feeK = Math.round(getLeagueScaledVal(club.tier, 24000, club.country || 'GER') * (0.9 + Math.random() * 0.3));
    const hijackChance = 0.78;
    const projectChance = 0.52 + Math.random() * 0.14;

    const options: TransferSagaOption[] = [
      {
        title: `Hijack With Record Bid`,
        desc: `Outmuscle ${rival} with top money (+3 OVR). High odds, steep fee.`,
        icon: 'fa-bolt',
        budgetChange: -feeK,
        ovrChange: 3,
        moraleChange: 16,
        reputationChange: 12,
        successRate: hijackChance,
        riskTag: 'Premium Fee',
      },
      {
        title: `Bait ${rival} & Walk`,
        desc: `Inflate the price to strain ${rival}'s finances, then pull out cleanly.`,
        icon: 'fa-chess-knight',
        budgetChange: 0,
        ovrChange: 0,
        moraleChange: 6,
        reputationChange: 4,
        riskTag: 'Safe Play',
      },
      {
        title: `Sell the Sporting Project`,
        desc: `Promise a starting spine role at half fee (+2 OVR if won).`,
        icon: 'fa-handshake',
        budgetChange: -Math.round(feeK * 0.52),
        ovrChange: 2,
        moraleChange: 10,
        reputationChange: 8,
        successRate: Number(projectChance.toFixed(2)),
        riskTag: '50/50 Gamble',
      },
    ];

    return {
      id: `saga_${Date.now()}`,
      title: `Derby Bidding War vs ${rival}`,
      type: 'rival_bidding_war',
      playerName,
      playerPos: pos,
      playerOvr,
      suitorClub: rival,
      narrative: `Rising ${pos} talent ${playerName} (${playerOvr} OVR) is between you and ${rival}. Both boards are weighing how far to push the fee.`,
      options,
    };
  } else {
    const raiseCostK = Math.round(getLeagueScaledVal(club.tier, 11000, club.country || 'GER') * (0.9 + Math.random() * 0.35));
    const saleIncomeK = Math.round(getLeagueScaledVal(club.tier, 23000, club.country || 'GER') * (0.85 + Math.random() * 0.3));

    const options: TransferSagaOption[] = [
      {
        title: 'Meet Wage Demands',
        desc: `Pay ${playerName}'s camp immediately to restore calm before fixtures tighten.`,
        icon: 'fa-money-check-dollar',
        budgetChange: -raiseCostK,
        ovrChange: 0,
        moraleChange: 10,
        reputationChange: -2,
        riskTag: 'Wage Creep',
      },
      {
        title: 'Offload & Reset Spine',
        desc: `Move ${playerName} on, bank the fee, and promote a younger core replacement.`,
        icon: 'fa-right-from-bracket',
        budgetChange: saleIncomeK,
        ovrChange: -2,
        moraleChange: -6,
        reputationChange: 6,
        riskTag: 'Core Exit',
        replacesCoreName: isCoreIcon ? playerName : undefined,
      },
      {
        title: 'Freeze Out in Reserves',
        desc: `Set a hard precedent. ${isCoreIcon ? 'Deep locker-room rift likely.' : 'Morale dips sharply.'}`,
        icon: 'fa-gavel',
        budgetChange: 0,
        ovrChange: -1,
        moraleChange: isCoreIcon ? -18 : -12,
        reputationChange: 10,
        successRate: 0.65,
        riskTag: 'Mutiny Risk',
      },
    ];

    return {
      id: `saga_${Date.now()}`,
      title: isCoreIcon ? `Core Star Ultimatum` : `Star Contract Holdout`,
      type: 'star_ultimatum',
      playerName,
      playerPos: pos,
      playerOvr,
      playerAge,
      isCoreIcon,
      suitorClub: `${rival} / Agent Camp`,
      narrative: isCoreIcon
        ? `${playerName} (${playerAge}y, ${playerOvr} OVR) skipped recovery demanding top-earner status. ${rival} is circling quietly.`
        : `Your star ${pos} ${playerName} is threatening to run down their deal unless wages rise.`,
      options,
    };
  }
};
