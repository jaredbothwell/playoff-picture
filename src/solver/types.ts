import type { Outcome } from '../domain/scenario';

export const TeamStatus = {
  ClinchedFirst: 'clinchedFirst',
  ClinchedBye: 'clinchedBye',
  Clinched: 'clinched',
  Alive: 'alive',
  AliveViaPoints: 'aliveViaPoints',
  Eliminated: 'eliminated',
} as const;
export type TeamStatus = (typeof TeamStatus)[keyof typeof TeamStatus];

export const SolveMethod = { Exact: 'exact', Sampled: 'sampled' } as const;
export type SolveMethod = (typeof SolveMethod)[keyof typeof SolveMethod];

export interface SeedRange {
  readonly best: number;
  readonly worst: number;
  readonly exact: boolean;
}

export interface RoundOneOpponent {
  readonly teamId: string;
  readonly probability: number;
}

export interface TeamRecord {
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
}

export interface TeamSummary {
  readonly teamId: string;
  readonly record: TeamRecord;
  readonly lockedResults: number;
  readonly currentSeed: number;
  readonly actualSeed: number;
  readonly remainingGames: number;
  readonly seedProbabilities: readonly number[];
  readonly playoffProb: number;
  readonly byeProb: number;
  readonly firstProb: number;
  readonly lastProb: number;
  readonly expectedSeed: number;
  readonly range: SeedRange;
  readonly status: TeamStatus;
  readonly winOut: SeedRange | null;
  readonly loseOut: SeedRange | null;
  readonly roundOne: readonly RoundOneOpponent[];
}

export interface OutcomeImpact {
  readonly outcome: Outcome;
  readonly probability: number;
  readonly playoffProb: readonly number[];
  readonly expectedSeed: readonly number[];
  readonly seedRange: readonly SeedRange[];
}

export interface GameImpact {
  readonly gameId: string;
  readonly week: number;
  readonly home: string;
  readonly away: string;
  readonly outcomes: readonly OutcomeImpact[];
  readonly leverage: number;
}

export interface SolveResult {
  readonly method: SolveMethod;
  readonly scenarios: number;
  readonly spaceLog2: number;
  readonly elapsedMs: number;
  readonly teamIds: readonly string[];
  readonly teams: readonly TeamSummary[];
  readonly games: readonly GameImpact[];
  readonly clinchTreeAvailable: boolean;
  readonly notes: readonly string[];
}

export const ClinchStatus = {
  In: 'in',
  Out: 'out',
  Points: 'points',
  Mixed: 'mixed',
} as const;
export type ClinchStatus = (typeof ClinchStatus)[keyof typeof ClinchStatus];

export type ClinchNode =
  | {
      readonly kind: 'leaf';
      readonly status: ClinchStatus;
      readonly share: number;
      readonly inShare: number;
    }
  | {
      readonly kind: 'split';
      readonly gameId: string;
      readonly share: number;
      readonly branches: readonly ClinchBranch[];
    };

export interface ClinchBranch {
  readonly outcomes: readonly Outcome[];
  readonly node: ClinchNode;
}

export const TimelineKind = { Past: 'past', Future: 'future' } as const;
export type TimelineKind = (typeof TimelineKind)[keyof typeof TimelineKind];

export interface TimelinePoint {
  readonly week: number;
  readonly kind: TimelineKind;
  readonly seed: number | null;
  readonly best: number;
  readonly worst: number;
}

export interface Timeline {
  readonly teamIds: readonly string[];
  readonly weeks: readonly number[];
  readonly points: Readonly<Record<string, readonly TimelinePoint[]>>;
}
