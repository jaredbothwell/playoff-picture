import type { z } from 'zod';
import type { League } from '../../domain/league';
import type {
  scenarioSchema,
  settingsOverridesSchema,
  solverSettingsSchema,
} from './scenarioSchemas';

export const Outcome = {
  Home: 'home',
  Away: 'away',
  Tie: 'tie',
} as const;
export type Outcome = (typeof Outcome)[keyof typeof Outcome];

export const MedianOutcome = {
  Win: 'win',
  Loss: 'loss',
} as const;
export type MedianOutcome = (typeof MedianOutcome)[keyof typeof MedianOutcome];

export type Scenario = z.output<typeof scenarioSchema>;

export const emptyScenario: Scenario = { gameLocks: {}, medianLocks: {} };

export function medianKey(week: number, teamId: string): string {
  return `${week}:${teamId}`;
}

export function liveScenario(league: League, scenario: Scenario): Scenario {
  const open = league.games.filter((g) => g.status.kind === 'scheduled');
  const gameIds = new Set(open.map((g) => g.id));
  const medianKeys = new Set(
    open.flatMap((g) => [medianKey(g.week, g.home), medianKey(g.week, g.away)]),
  );
  return {
    gameLocks: Object.fromEntries(
      Object.entries(scenario.gameLocks).filter(([id]) => gameIds.has(id)),
    ),
    medianLocks: Object.fromEntries(
      Object.entries(scenario.medianLocks).filter(([key]) => medianKeys.has(key)),
    ),
  };
}

export const ProbabilityModel = {
  CoinFlip: 'coinflip',
  Scoring: 'scoring',
} as const;
export type ProbabilityModel = (typeof ProbabilityModel)[keyof typeof ProbabilityModel];

export const PointsMode = {
  Open: 'open',
  Bounded: 'bounded',
} as const;
export type PointsMode = (typeof PointsMode)[keyof typeof PointsMode];

export type SolverSettings = z.output<typeof solverSettingsSchema>;
export type SettingsOverrides = z.output<typeof settingsOverridesSchema>;

export function resolveSettings(
  base: SolverSettings,
  overrides: SettingsOverrides,
): SolverSettings {
  return {
    exactLimit: overrides.exactLimit ?? base.exactLimit,
    sampleCount: overrides.sampleCount ?? base.sampleCount,
    probabilityModel: overrides.probabilityModel ?? base.probabilityModel,
    includeTies: overrides.includeTies ?? base.includeTies,
    pointsMode: overrides.pointsMode ?? base.pointsMode,
    maxWeeklyScore: overrides.maxWeeklyScore ?? base.maxWeeklyScore,
    headToHead: overrides.headToHead ?? base.headToHead,
  };
}
