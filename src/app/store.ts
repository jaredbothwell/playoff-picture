import { useSyncExternalStore } from 'react';
import { liveScoresByDefault, withLiveWeek, type League } from '../domain/league';
import {
  emptyScenario,
  liveScenario,
  medianKey,
  Outcome,
  PointsMode,
  ProbabilityModel,
  type MedianOutcome,
  type Scenario,
  type SolverSettings,
} from '../domain/scenario';
import { sleeperProvider } from '../providers/sleeper/provider';
import { SolverClient, SupersededError } from '../solver/client';
import { defaultWeeklyCap } from '../solver/model';
import type { ClinchNode, SolveResult, Timeline } from '../solver/types';
import { applyTheme, NameMode, ThemeMode } from './display';
import {
  clearLastLeague,
  lastLeagueId,
  loadNameMode,
  loadPrefs,
  loadSavedLeagues,
  loadThemeMode,
  saveNameMode,
  savePrefs,
  saveSavedLeagues,
  saveThemeMode,
  type SavedLeague,
} from './persistence';
import { findSaved, forgetLeague, rememberLeague, withSeasons } from './savedLeagues';

export type LoadState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading'; readonly leagueId: string }
  | { readonly kind: 'error'; readonly leagueId: string; readonly message: string }
  | { readonly kind: 'ready'; readonly league: League; readonly source: League };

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
  readonly overrides: Partial<SolverSettings>;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly result: SolveResult | null;
  readonly solve: SolveState;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
  readonly nameMode: NameMode;
  readonly themeMode: ThemeMode;
  readonly savedLeagues: readonly SavedLeague[];
  readonly liveScores: boolean;
}

const initialState: AppState = {
  load: { kind: 'idle' },
  scenario: emptyScenario,
  settings: null,
  overrides: {},
  myTeamId: null,
  focusTeamId: null,
  result: null,
  solve: { kind: 'idle' },
  timeline: null,
  timelineRunning: false,
  tree: { kind: 'none' },
  nameMode: NameMode.Owner,
  themeMode: ThemeMode.Auto,
  savedLeagues: [],
  liveScores: false,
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
  if (!league) return;
  savePrefs(league.id, {
    scenario: state.scenario,
    overrides: state.overrides,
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

function recompute(): void {
  const league = currentLeague();
  const { settings, scenario } = state;
  if (!league || !settings) return;
  const input = { league, scenario, settings };
  setState({
    solve: { kind: 'running', progress: 0 },
    tree: { kind: 'none' },
    timelineRunning: true,
  });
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
  client.timeline(input).then(
    (timeline) => setState({ timeline, timelineRunning: false }),
    (error: unknown) => {
      if (!(error instanceof SupersededError)) setState({ timelineRunning: false });
    },
  );
}

function setSavedLeagues(savedLeagues: readonly SavedLeague[]): void {
  if (savedLeagues === state.savedLeagues) return;
  setState({ savedLeagues });
  saveSavedLeagues(savedLeagues);
}

function refreshSeasons(headId: string): void {
  sleeperProvider.seasons(headId).then(
    (seasons) => setSavedLeagues(withSeasons(state.savedLeagues, headId, seasons)),
    () => undefined,
  );
}

function rememberLoaded(league: League): void {
  setSavedLeagues(rememberLeague(state.savedLeagues, league));
  const isHead = state.savedLeagues.some((s) => s.id === league.id);
  if (isHead) refreshSeasons(league.id);
}

function resetToIdle(): void {
  loadController?.abort();
  client.cancel();
  setState({
    ...initialState,
    nameMode: state.nameMode,
    themeMode: state.themeMode,
    savedLeagues: state.savedLeagues,
  });
  const url = new URL(window.location.href);
  url.searchParams.delete('league');
  window.history.replaceState(null, '', url);
  clearLastLeague();
}

function updateScenario(scenario: Scenario): void {
  setState({ scenario });
  persist();
  recompute();
}

export const actions = {
  loadLeague(leagueId: string): void {
    const id = leagueId.trim();
    if (!id) return;
    loadController?.abort();
    client.cancel();
    const controller = new AbortController();
    loadController = controller;
    setState({
      ...initialState,
      nameMode: state.nameMode,
      themeMode: state.themeMode,
      savedLeagues: state.savedLeagues,
      load: { kind: 'loading', leagueId: id },
    });
    const url = new URL(window.location.href);
    url.searchParams.set('league', id);
    window.history.replaceState(null, '', url);
    sleeperProvider.load(id, controller.signal).then(
      (source) => {
        if (controller.signal.aborted) return;
        const liveScores = liveScoresByDefault(source, new Date());
        const league = liveScores ? withLiveWeek(source) : source;
        const prefs = loadPrefs(league.id);
        const overrides = prefs?.overrides ?? {};
        const myTeamId =
          prefs?.myTeamId && league.teams.some((t) => t.id === prefs.myTeamId)
            ? prefs.myTeamId
            : null;
        setState({
          load: { kind: 'ready', league, source },
          liveScores,
          scenario: liveScenario(league, prefs?.scenario ?? emptyScenario),
          settings: { ...defaultSettings(league), ...overrides },
          overrides,
          myTeamId,
          focusTeamId: myTeamId ?? league.teams[0]?.id ?? null,
        });
        persist();
        rememberLoaded(league);
        recompute();
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ load: { kind: 'error', leagueId: id, message: messageOf(error) } });
      },
    );
  },

  setLiveScores(liveScores: boolean): void {
    const { load } = state;
    if (load.kind !== 'ready') return;
    const league = liveScores ? withLiveWeek(load.source) : load.source;
    setState({
      liveScores,
      load: { ...load, league },
      scenario: liveScenario(league, state.scenario),
    });
    persist();
    recompute();
  },

  removeSavedLeague(id: string): void {
    const { load } = state;
    const currentId =
      load.kind === 'ready' ? load.league.id : load.kind === 'idle' ? null : load.leagueId;
    const viewingRemoved =
      currentId !== null && findSaved(state.savedLeagues, currentId)?.id === id;
    const remaining = forgetLeague(state.savedLeagues, id);
    setSavedLeagues(remaining);
    if (!viewingRemoved) return;
    const next = remaining[0];
    if (next) actions.loadLeague(next.id);
    else resetToIdle();
  },

  setGameLock(gameId: string, outcome: Outcome | null): void {
    const gameLocks = withKey(state.scenario.gameLocks, gameId, outcome);
    updateScenario({ ...state.scenario, gameLocks });
  },

  setMedianLock(week: number, teamId: string, outcome: MedianOutcome | null): void {
    const medianLocks = withKey(state.scenario.medianLocks, medianKey(week, teamId), outcome);
    updateScenario({ ...state.scenario, medianLocks });
  },

  clearLocks(): void {
    updateScenario(emptyScenario);
  },

  updateSettings(patch: Partial<SolverSettings>): void {
    if (!state.settings) return;
    const gameLocks =
      patch.includeTies === false
        ? Object.fromEntries(
            Object.entries(state.scenario.gameLocks).filter(([, o]) => o !== Outcome.Tie),
          )
        : state.scenario.gameLocks;
    setState({
      settings: { ...state.settings, ...patch },
      overrides: { ...state.overrides, ...patch },
      scenario: { ...state.scenario, gameLocks },
    });
    persist();
    recompute();
  },

  setMyTeam(teamId: string | null): void {
    const focusTeamId = teamId ?? state.focusTeamId;
    const focusChanged = focusTeamId !== state.focusTeamId;
    setState({ myTeamId: teamId, focusTeamId });
    persist();
    if (focusChanged) requestTree(focusTeamId);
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

export function initApp(): void {
  const themeMode = loadThemeMode();
  const savedLeagues = loadSavedLeagues();
  setState({ nameMode: loadNameMode(), themeMode, savedLeagues });
  applyTheme(themeMode);
  const startupLeague =
    new URLSearchParams(window.location.search).get('league') ??
    lastLeagueId() ??
    savedLeagues[0]?.id;
  if (startupLeague) actions.loadLeague(startupLeague);
}
