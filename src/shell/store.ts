import { create } from 'zustand';
import { loadLeague, loadSeasons } from '../data/seasons';
import type { League, LeagueSeason } from '../domain/league';
import { NameMode } from '../ui/names';
import {
  loadMyTeams,
  loadNameMode,
  loadSavedLeagues,
  loadSidebarCollapsed,
  loadThemeMode,
  saveLastLeague,
  saveMyTeams,
  saveNameMode,
  saveSavedLeagues,
  saveSidebarCollapsed,
  saveThemeMode,
  type SavedLeague,
} from './persistence';
import { findSaved, forgetLeague, rememberLeague, withSeasons } from './savedLeagues';
import { applyTheme, ThemeMode } from './theme';

export interface AddedLeague {
  readonly leagueId: string;
  readonly season: string;
}

interface ShellState {
  readonly themeMode: ThemeMode;
  readonly sidebarCollapsed: boolean;
  readonly nameMode: NameMode;
  readonly savedLeagues: readonly SavedLeague[];
  readonly myTeams: Readonly<Record<string, string>>;
  readonly liveScores: Readonly<Record<string, boolean>>;
}

export const useShell = create<ShellState>(() => ({
  themeMode: loadThemeMode(),
  sidebarCollapsed: loadSidebarCollapsed(),
  nameMode: loadNameMode(),
  savedLeagues: loadSavedLeagues(),
  myTeams: loadMyTeams(),
  liveScores: {},
}));

function setSavedLeagues(savedLeagues: readonly SavedLeague[]): void {
  if (savedLeagues === useShell.getState().savedLeagues) return;
  useShell.setState({ savedLeagues });
  saveSavedLeagues(savedLeagues);
}

export const shellActions = {
  setThemeMode(themeMode: ThemeMode): void {
    useShell.setState({ themeMode });
    applyTheme(themeMode);
    saveThemeMode(themeMode);
  },

  setSidebarCollapsed(sidebarCollapsed: boolean): void {
    useShell.setState({ sidebarCollapsed });
    saveSidebarCollapsed(sidebarCollapsed);
  },

  setNameMode(nameMode: NameMode): void {
    useShell.setState({ nameMode });
    saveNameMode(nameMode);
  },

  setMyTeam(leagueId: string, teamId: string | null): void {
    const rest = Object.fromEntries(
      Object.entries(useShell.getState().myTeams).filter(([id]) => id !== leagueId),
    );
    const myTeams = teamId === null ? rest : { ...rest, [leagueId]: teamId };
    useShell.setState({ myTeams });
    saveMyTeams(myTeams);
  },

  setLiveScores(leagueId: string, on: boolean): void {
    useShell.setState((s) => ({ liveScores: { ...s.liveScores, [leagueId]: on } }));
  },

  async addLeague(leagueId: string): Promise<AddedLeague> {
    const id = leagueId.trim();
    const [league, seasons] = await Promise.all([loadLeague(id), loadSeasons(id)]);
    const known = findSaved(useShell.getState().savedLeagues, id);
    if (known) return { leagueId: known.id, season: league.season };
    const remembered = rememberLeague(useShell.getState().savedLeagues, league);
    setSavedLeagues(withSeasons(remembered, id, seasons));
    return { leagueId: id, season: league.season };
  },

  rememberVisit(headId: string, league: League, seasons: readonly LeagueSeason[]): void {
    saveLastLeague(headId);
    const saved = useShell.getState().savedLeagues;
    if (league.id !== headId && !findSaved(saved, headId)) return;
    setSavedLeagues(withSeasons(rememberLeague(saved, league), headId, seasons));
  },

  removeLeague(leagueId: string): readonly SavedLeague[] {
    const remaining = forgetLeague(useShell.getState().savedLeagues, leagueId);
    setSavedLeagues(remaining);
    return remaining;
  },
};

export function initShell(): void {
  applyTheme(useShell.getState().themeMode);
  saveMyTeams(useShell.getState().myTeams);
}
