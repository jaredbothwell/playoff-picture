import type { League } from '../domain/league';
import { GameResult, seasonMatrix, type MatrixCell } from './matrix';

export interface WeeklyPoint {
  readonly week: number;
  readonly points: number;
  readonly leagueAverage: number;
  readonly rank: number;
  readonly teamsScored: number;
  readonly result: GameResult;
}

export interface Extreme {
  readonly week: number;
  readonly points: number;
}

export interface TeamSeason {
  readonly teamId: string;
  readonly games: readonly MatrixCell[];
  readonly weekly: readonly WeeklyPoint[];
  readonly pointsPerGame: number | null;
  readonly stdDev: number | null;
  readonly best: Extreme | null;
  readonly worst: Extreme | null;
}

function weekScores(league: League): Map<number, number[]> {
  const byWeek = new Map<number, number[]>();
  for (const g of league.games) {
    if (g.status.kind !== 'final') continue;
    const list = byWeek.get(g.week) ?? [];
    list.push(g.status.homePoints, g.status.awayPoints);
    byWeek.set(g.week, list);
  }
  return byWeek;
}

export function teamSeason(league: League, teamId: string, coinFlip: boolean): TeamSeason | null {
  const row = seasonMatrix(league, coinFlip).rows.find((r) => r.teamId === teamId);
  if (!row) return null;
  const games = row.cells.filter((c) => c !== null);
  const scores = weekScores(league);
  const weekly = games.flatMap((cell): WeeklyPoint[] => {
    if (cell.points === null || cell.result === null) return [];
    const all = scores.get(cell.week) ?? [];
    const average = all.reduce((a, b) => a + b, 0) / Math.max(all.length, 1);
    return [
      {
        week: cell.week,
        points: cell.points,
        leagueAverage: average,
        rank: 1 + all.filter((p) => p > (cell.points ?? 0)).length,
        teamsScored: all.length,
        result: cell.result,
      },
    ];
  });
  const points = weekly.map((w) => w.points);
  const mean = points.length > 0 ? points.reduce((a, b) => a + b, 0) / points.length : null;
  const stdDev =
    mean !== null && points.length > 1
      ? Math.sqrt(points.reduce((a, p) => a + (p - mean) ** 2, 0) / (points.length - 1))
      : null;
  const sorted = weekly.slice().sort((a, b) => b.points - a.points);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return {
    teamId,
    games,
    weekly,
    pointsPerGame: mean,
    stdDev,
    best: best ? { week: best.week, points: best.points } : null,
    worst: worst ? { week: worst.week, points: worst.points } : null,
  };
}
