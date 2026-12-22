import { WorkspaceTab } from '../types';

export interface MobileSubTabOption {
  id: string;
  label: string;
  icon: string;
}

export type MobileCardGroup =
  // Overview
  | 'overview_match'
  | 'overview_tactics'
  | 'overview_history'
  // Commercial (Finance)
  | 'commercial_treasury'
  | 'commercial_revenue'
  | 'commercial_capital'
  | 'commercial_hq'
  // Squad
  | 'squad_overview'
  | 'squad_transfers'
  | 'squad_youth'
  | 'squad_pitch'
  // Infrastructure (Venue)
  | 'infra_design'
  | 'infra_expand'
  // Board
  | 'board_mandate'
  | 'board_impact'
  | 'board_office'
  | 'board_room';

export const MOBILE_SUBTABS_BY_WORKSPACE: Record<WorkspaceTab, readonly MobileSubTabOption[]> = {
  overview: [
    { id: 'match', label: 'Match', icon: 'fa-ranking-star' },
    { id: 'tactics', label: 'Tactics', icon: 'fa-chess-knight' },
    { id: 'history', label: 'Archive', icon: 'fa-clock-rotate-left' },
  ],
  squad: [
    { id: 'roster', label: 'Squad', icon: 'fa-users' },
    { id: 'youth', label: 'Youth & Camp', icon: 'fa-graduation-cap' },
    { id: 'pitch', label: '3D Pitch', icon: 'fa-futbol' },
  ],
  commercial: [
    { id: 'revenue', label: 'Revenue', icon: 'fa-handshake' },
    { id: 'capital', label: 'Loans & PR', icon: 'fa-building-columns' },
    { id: 'hq', label: '3D HQ', icon: 'fa-city' },
  ],
  infrastructure: [
    { id: 'design', label: 'Venue & Fans', icon: 'fa-sliders' },
    { id: 'expand', label: 'Expand & Campus', icon: 'fa-up-right-and-down-left-from-center' },
  ],
  board: [
    { id: 'mandate', label: 'Mandate', icon: 'fa-compass' },
    { id: 'office', label: 'Office & Staff', icon: 'fa-briefcase' },
    { id: 'room', label: '3D Room', icon: 'fa-chess-king' },
  ],
};

export function getDefaultMobileSubTab(tab: WorkspaceTab): string {
  const options = MOBILE_SUBTABS_BY_WORKSPACE[tab];
  return options?.[0]?.id ?? 'match';
}

export function normalizeMobileSubTab(tab: WorkspaceTab, subTab: string | null | undefined): string {
  const options = MOBILE_SUBTABS_BY_WORKSPACE[tab];
  if (!options || options.length === 0) return 'match';
  if (subTab && options.some((opt) => opt.id === subTab)) {
    return subTab;
  }
  return options[0].id;
}

export function isMobileCardVisible(
  tab: WorkspaceTab,
  subTab: string,
  group: MobileCardGroup
): boolean {
  const active = normalizeMobileSubTab(tab, subTab);
  switch (tab) {
    case 'overview':
      if (group === 'overview_match') return active === 'match';
      if (group === 'overview_tactics') return active === 'tactics';
      if (group === 'overview_history') return active === 'history';
      return true;
    case 'commercial':
      if (group === 'commercial_treasury') return active === 'revenue' || active === 'hq';
      if (group === 'commercial_revenue') return active === 'revenue';
      if (group === 'commercial_capital') return active === 'capital';
      if (group === 'commercial_hq') return active === 'hq';
      return true;
    case 'squad':
      if (group === 'squad_overview') return active === 'roster' || active === 'pitch';
      if (group === 'squad_transfers') return active === 'roster';
      if (group === 'squad_youth') return active === 'youth';
      if (group === 'squad_pitch') return active === 'pitch';
      return true;
    case 'infrastructure':
      if (group === 'infra_design') return active === 'design';
      if (group === 'infra_expand') return active === 'expand';
      return true;
    case 'board':
      if (group === 'board_mandate') return active === 'mandate';
      if (group === 'board_impact') return active === 'mandate' || active === 'room';
      if (group === 'board_office') return active === 'office';
      if (group === 'board_room') return active === 'room';
      return true;
    default:
      return true;
  }
}
