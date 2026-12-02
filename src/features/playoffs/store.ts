import { create } from 'zustand';
import type { League } from '../../domain/league';
import { defaultWeeklyCap } from '../../analytics/scoring';
import { loadPrefs, savePrefs } from './persistence';
import {
  emptyScenario,
  liveScenario,
  medianKey,
  Outcome,
  PointsMode,
  ProbabilityModel,
  type MedianOutcome,
  type Scenario,
  resolveSettings,
  type SettingsOverrides,
  type SolverSettings,
} from './scenario';
import { SolverClient, SupersededError } from './solver/client';
import type { ClinchNode, SolveResult, Timeline } from './solver/types';

export type SolveState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running'; readonly progress: number }
  | { readonly kind: 'error'; readonly message: string };

export type TreeState =
  | { readonly kind: 'none' }
  | { readonly kind: 'loading'; readonly teamId: string }
  | { readonly kind: 'ready'; readonly teamId: string; readonly node: ClinchNode | null };

interface PlayoffsState {
  readonly league: League | null;
  readonly focusTeamId: string | null;
  readonly scenario: Scenario;
  readonly settings: SolverSettings | null;
  readonly overrides: SettingsOverrides;
  readonly result: SolveResult | null;
  readonly solve: SolveState;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
}

const initialState: PlayoffsState = {
  league: null,
  focusTeamId: null,
  scenario: emptyScenario,
  settings: null,
  overrides: {},
  result: null,
  solve: { kind: 'idle' },
  timeline: null,
  timelineRunning: false,
  tree: { kind: 'none' },
};

export const usePlayoffs = create<PlayoffsState>(() => initialState);

const client = new SolverClient();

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

function persist(): void {
  const { league, scenario, overrides } = usePlayoffs.getState();
  if (league) savePrefs(league.id, { scenario, overrides });
}

function requestTree(teamId: string | null): void {
  const { result } = usePlayoffs.getState();
  if (!teamId || !result?.clinchTreeAvailable) {
    usePlayoffs.setState({ tree: { kind: 'none' } });
    return;
  }
  usePlayoffs.setState({ tree: { kind: 'loading', teamId } });
  client.tree(teamId).then(
    (node) => {
      const { tree } = usePlayoffs.getState();
      if (tree.kind === 'loading' && tree.teamId === teamId) {
        usePlayoffs.setState({ tree: { kind: 'ready', teamId, node } });
      }
    },
    (error: unknown) => {
      if (!(error instanceof SupersededError)) usePlayoffs.setState({ tree: { kind: 'none' } });
    },
  );
}

function recompute(): void {
  const { league, settings, scenario } = usePlayoffs.getState();
  if (!league || !settings) return;
  const input = { league, scenario, settings };
  usePlayoffs.setState({
    solve: { kind: 'running', progress: 0 },
    tree: { kind: 'none' },
    timelineRunning: true,
  });
  client
    .solve(input, (progress) => usePlayoffs.setState({ solve: { kind: 'running', progress } }))
    .then(
      (result) => {
        usePlayoffs.setState({ result, solve: { kind: 'idle' } });
        requestTree(usePlayoffs.getState().focusTeamId);
      },
      (error: unknown) => {
        if (error instanceof SupersededError) return;
        usePlayoffs.setState({ solve: { kind: 'error', message: messageOf(error) } });
      },
    );
  client.timeline(input).then(
    (timeline) => usePlayoffs.setState({ timeline, timelineRunning: false }),
    (error: unknown) => {
      if (!(error instanceof SupersededError)) usePlayoffs.setState({ timelineRunning: false });
    },
  );
}

function updateScenario(scenario: Scenario): void {
  usePlayoffs.setState({ scenario });
  persist();
  recompute();
}

export const playoffsActions = {
  sync(league: League, focusTeamId: string | null): void {
    const current = usePlayoffs.getState();
    if (current.league === league) {
      if (current.focusTeamId !== focusTeamId) {
        usePlayoffs.setState({ focusTeamId });
        requestTree(focusTeamId);
      }
      return;
    }
    if (current.league?.id === league.id) {
      usePlayoffs.setState({
        league,
        focusTeamId,
        scenario: liveScenario(league, current.scenario),
      });
    } else {
      const prefs = loadPrefs(league.id);
      const overrides = prefs?.overrides ?? {};
      usePlayoffs.setState({
        ...initialState,
        league,
        focusTeamId,
        scenario: liveScenario(league, prefs?.scenario ?? emptyScenario),
        settings: resolveSettings(defaultSettings(league), overrides),
        overrides,
      });
    }
    persist();
    recompute();
  },

  stop(): void {
    client.cancel();
    usePlayoffs.setState(initialState);
  },

  setGameLock(gameId: string, outcome: Outcome | null): void {
    const { scenario } = usePlayoffs.getState();
    updateScenario({ ...scenario, gameLocks: withKey(scenario.gameLocks, gameId, outcome) });
  },

  setMedianLock(week: number, teamId: string, outcome: MedianOutcome | null): void {
    const { scenario } = usePlayoffs.getState();
    const medianLocks = withKey(scenario.medianLocks, medianKey(week, teamId), outcome);
    updateScenario({ ...scenario, medianLocks });
  },

  clearLocks(): void {
    updateScenario(emptyScenario);
  },

  updateSettings(patch: Partial<SolverSettings>): void {
    const { settings, scenario, overrides } = usePlayoffs.getState();
    if (!settings) return;
    const gameLocks =
      patch.includeTies === false
        ? Object.fromEntries(
            Object.entries(scenario.gameLocks).filter(([, o]) => o !== Outcome.Tie),
          )
        : scenario.gameLocks;
    usePlayoffs.setState({
      settings: { ...settings, ...patch },
      overrides: { ...overrides, ...patch },
      scenario: { ...scenario, gameLocks },
    });
    persist();
    recompute();
  },
};
