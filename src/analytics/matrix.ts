import type { League } from '../domain/league';
import { buildScoreModels, winProbability } from './scoring';

export const GameResult = { Win: 'W', Loss: 'L', Tie: 'T' } as const;
export type GameResult = (typeof GameResult)[keyof typeof GameResult];

export interface MatrixCell {
  readonly week: number;
  readonly gameId: string;
  readonly opponentId: string;
  readonly points: number | null;
  readonly opponentPoints: number | null;
  readonly result: GameResult | null;
  readonly winProbability: number | null;
}

export interface MatrixRow {
  readonly teamId: string;
  readonly cells: readonly (MatrixCell | null)[];
}

export interface SeasonMatrix {
  readonly weeks: readonly number[];
  readonly rows: readonly MatrixRow[];
}

function resultOf(mine: number, theirs: number): GameResult {
  return mine > theirs ? GameResult.Win : mine < theirs ? GameResult.Loss : GameResult.Tie;
}

export function seasonMatrix(league: League, coinFlip: boolean): SeasonMatrix {
  const weeks = Array.from(
    { length: Math.max(league.lastRegularWeek - league.firstWeek + 1, 0) },
    (_, i) => league.firstWeek + i,
  );
  const models = buildScoreModels(league, coinFlip);
  const index = new Map(league.teams.map((t, i) => [t.id, i]));
  const modelFor = (id: string) => models.teams[index.get(id) ?? -1] ?? models.league;

  const rows = league.teams.map((team) => {
    const cells = weeks.map((week): MatrixCell | null => {
      const game = league.games.find(
        (g) => g.week === week && (g.home === team.id || g.away === team.id),
      );
      if (!game) return null;
      const isHome = game.home === team.id;
      const opponentId = isHome ? game.away : game.home;
      if (game.status.kind === 'final') {
        const points = isHome ? game.status.homePoints : game.status.awayPoints;
        const opponentPoints = isHome ? game.status.awayPoints : game.status.homePoints;
        return {
          week,
          gameId: game.id,
          opponentId,
          points,
          opponentPoints,
          result: resultOf(points, opponentPoints),
          winProbability: null,
        };
      }
      return {
        week,
        gameId: game.id,
        opponentId,
        points: null,
        opponentPoints: null,
        result: null,
        winProbability: winProbability(modelFor(team.id), modelFor(opponentId)),
      };
    });
    return { teamId: team.id, cells };
  });
  return { weeks, rows };
}
