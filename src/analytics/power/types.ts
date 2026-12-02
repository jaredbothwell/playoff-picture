import type { League } from '../../domain/league';

export const PowerMethod = {
  Blend: 'blend',
  Points: 'points',
  Pythagorean: 'pythagorean',
  Elo: 'elo',
  Srs: 'srs',
  Projected: 'projected',
} as const;
export type PowerMethod = (typeof PowerMethod)[keyof typeof PowerMethod];

export interface Ratings {
  readonly values: ReadonlyMap<string, number>;
  readonly note: string | null;
}

export interface MethodInfo {
  readonly label: string;
  readonly summary: string;
  readonly steps: readonly string[];
  readonly ratingLabel: string;
  readonly format: (value: number) => string;
  readonly rate: (league: League) => Ratings;
}

export interface PowerRow {
  readonly teamId: string;
  readonly rank: number;
  readonly previousRank: number | null;
  readonly rating: number;
  readonly bar: number;
  readonly pointsPerGame: number | null;
  readonly allPlayShare: number | null;
}

export interface PowerResult {
  readonly rows: readonly PowerRow[];
  readonly note: string | null;
}
