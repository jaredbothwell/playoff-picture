import { useSyncExternalStore } from 'react';
import type { League } from '../domain/league';
import {
  emptyScenario,
  medianKey,
  PointsMode,
  ProbabilityModel,
  type MedianOutcome,
  type Outcome,
  type Scenario,
  type SolverSettings,
} from '../domain/scenario';
import { sleeperProvider } from '../providers/sleeper/provider';
import { SolverClient, SupersededError } from '../solver/client';
import { defaultWeeklyCap } from '../solver/model';
import type { ClinchNode, SolveResult, Timeline } from '../solver/types';
import type { NameMode } from '../ui/names';
import { applyTheme, type ThemeMode } from '../ui/theme';
import {
  lastLeagueId,
  loadNameMode,
  loadPrefs,
  loadThemeMode,
  saveNameMode,
  savePrefs,
  saveThemeMode,
} from './persistence';

export type LoadState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading'; readonly leagueId: string }
  | { readonly kind: 'error'; readonly leagueId: string; readonly message: string }
  | { readonly kind: 'ready'; readonly league: League };

export type SolveState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running'; readonly progress: number }
  | { readonly kind: 'error'; readonly message: string };

export type TreeState =
  | { readonly kind: 'none' }
  | { readonly kind: 'loading'; readonly teamId: string }
  | { readonly kind: 'ready'; readonly teamId: string; readonly node: ClinchNode | null };

export interface AppState {
  readonly load: LoadState;
  readonly scenario: Scenario;
  readonly settings: SolverSettings | null;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly result: SolveResult | null;
  readonly solve: SolveState;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
  readonly nameMode: NameMode;
  readonly themeMode: ThemeMode;
}

const initialState: AppState = {
  load: { kind: 'idle' },
  scenario: emptyScenario,
  settings: null,
  myTeamId: null,
  focusTeamId: null,
  result: null,
  solve: { kind: 'idle' },
  timeline: null,
  timelineRunning: false,
  tree: { kind: 'none' },
  nameMode: loadNameMode(),
  themeMode: loadThemeMode(),
};

let state = initialState;
const listeners = new Set<() => void>();
const client = new SolverClient();
let loadController: AbortController | null = null;

function setState(patch: Partial<AppState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, () => state);
}

function defaultSettings(league: League): SolverSettings {
  return {
    exactLimit: 1 << 20,
    sampleCount: 50000,
    probabilityModel: ProbabilityModel.Scoring,
    includeTies: false,
    pointsMode: PointsMode.Bounded,
    maxWeeklyScore: defaultWeeklyCap(league),
    headToHead: league.headToHead,
  };
}

function currentLeague(): League | null {
  return state.load.kind === 'ready' ? state.load.league : null;
}

function persist(): void {
  const league = currentLeague();
  if (!league || !state.settings) return;
  savePrefs(league.id, {
    scenario: state.scenario,
    settings: state.settings,
    myTeamId: state.myTeamId,
  });
}

function withKey<T>(
  source: Readonly<Record<string, T>>,
  key: string,
  value: T | null,
): Record<string, T> {
  const rest = Object.fromEntries(Object.entries(source).filter(([k]) => k !== key));
  return value === null ? rest : { ...rest, [key]: value };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function requestTree(teamId: string | null): void {
  if (!teamId || !state.result?.clinchTreeAvailable) {
    setState({ tree: { kind: 'none' } });
    return;
  }
  setState({ tree: { kind: 'loading', teamId } });
  client.tree(teamId).then(
    (node) => {
      if (state.tree.kind === 'loading' && state.tree.teamId === teamId) {
        setState({ tree: { kind: 'ready', teamId, node } });
      }
    },
    (error: unknown) => {
      if (!(error instanceof SupersededError)) setState({ tree: { kind: 'none' } });
    },
  );
}

function recompute(options: { timeline: boolean }): void {
  const league = currentLeague();
  const { settings, scenario } = state;
  if (!league || !settings) return;
  const input = { league, scenario, settings };
  setState({ solve: { kind: 'running', progress: 0 }, tree: { kind: 'none' } });
  client
    .solve(input, (progress) => setState({ solve: { kind: 'running', progress } }))
    .then(
      (result) => {
        setState({ result, solve: { kind: 'idle' } });
        requestTree(state.focusTeamId);
      },
      (error: unknown) => {
        if (error instanceof SupersededError) return;
        setState({ solve: { kind: 'error', message: messageOf(error) } });
      },
    );
  if (!options.timeline) return;
  setState({ timelineRunning: true });
  client.timeline(input).then(
    (timeline) => setState({ timeline, timelineRunning: false }),
    (error: unknown) => {
      if (!(error instanceof SupersededError)) setState({ timelineRunning: false });
    },
  );
}

export const actions = {
  loadLeague(leagueId: string): void {
    const id = leagueId.trim();
    if (!id) return;
    loadController?.abort();
    const controller = new AbortController();
    loadController = controller;
    setState({
      ...initialState,
      nameMode: state.nameMode,
      themeMode: state.themeMode,
      load: { kind: 'loading', leagueId: id },
    });
    const url = new URL(window.location.href);
    url.searchParams.set('league', id);
    window.history.replaceState(null, '', url);
    sleeperProvider.load(id, controller.signal).then(
      (league) => {
        if (controller.signal.aborted) return;
        const prefs = loadPrefs(league.id);
        const myTeamId =
          prefs?.myTeamId && league.teams.some((t) => t.id === prefs.myTeamId)
            ? prefs.myTeamId
            : null;
        setState({
          load: { kind: 'ready', league },
          scenario: prefs?.scenario ?? emptyScenario,
          settings: { ...defaultSettings(league), ...prefs?.settings },
          myTeamId,
          focusTeamId: myTeamId ?? league.teams[0]?.id ?? null,
        });
        persist();
        recompute({ timeline: true });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ load: { kind: 'error', leagueId: id, message: messageOf(error) } });
      },
    );
  },

  setGameLock(gameId: string, outcome: Outcome | null): void {
    const gameLocks = withKey(state.scenario.gameLocks, gameId, outcome);
    setState({ scenario: { ...state.scenario, gameLocks } });
    persist();
    recompute({ timeline: true });
  },

  setMedianLock(week: number, teamId: string, outcome: MedianOutcome | null): void {
    const medianLocks = withKey(state.scenario.medianLocks, medianKey(week, teamId), outcome);
    setState({ scenario: { ...state.scenario, medianLocks } });
    persist();
    recompute({ timeline: true });
  },

  clearLocks(): void {
    setState({ scenario: emptyScenario });
    persist();
    recompute({ timeline: true });
  },

  updateSettings(patch: Partial<SolverSettings>): void {
    if (!state.settings) return;
    setState({ settings: { ...state.settings, ...patch } });
    persist();
    recompute({ timeline: true });
  },

  setMyTeam(teamId: string | null): void {
    setState({ myTeamId: teamId, focusTeamId: teamId ?? state.focusTeamId });
    persist();
    requestTree(state.focusTeamId);
  },

  setThemeMode(themeMode: ThemeMode): void {
    setState({ themeMode });
    applyTheme(themeMode);
    saveThemeMode(themeMode);
  },

  setNameMode(nameMode: NameMode): void {
    setState({ nameMode });
    saveNameMode(nameMode);
  },

  setFocus(teamId: string): void {
    if (state.focusTeamId === teamId) return;
    setState({ focusTeamId: teamId });
    requestTree(teamId);
  },
};

applyTheme(state.themeMode);

const startupLeague = new URLSearchParams(window.location.search).get('league') ?? lastLeagueId();
if (startupLeague) actions.loadLeague(startupLeague);
