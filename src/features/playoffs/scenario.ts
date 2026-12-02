import type { HeadToHeadRule, League } from '../../domain/league';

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

export interface Scenario {
  readonly gameLocks: Readonly<Record<string, Outcome>>;
  readonly medianLocks: Readonly<Record<string, MedianOutcome>>;
}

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

export interface SolverSettings {
  readonly exactLimit: number;
  readonly sampleCount: number;
  readonly probabilityModel: ProbabilityModel;
  readonly includeTies: boolean;
  readonly pointsMode: PointsMode;
  readonly maxWeeklyScore: number;
  readonly headToHead: HeadToHeadRule;
}
