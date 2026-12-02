import type { League } from '../../domain/league';
import { byTeam, byWeek, mean, neutral, playedGames, stdDev } from './context';
import type { Ratings } from './types';

export const POINTS_CAP = 2;
export const EWMA_ALPHA = 0.3;

export function ratePoints(league: League): Ratings {
  const games = playedGames(league);
  const zByTeamWeek = new Map<string, Map<number, number>>();
  for (const [week, list] of byWeek(games)) {
    const scores = list.map((g) => g.points);
    const m = mean(scores);
    const sd = stdDev(scores);
    for (const g of list) {
      const z = sd > 0 ? (g.points - m) / sd : 0;
      const capped = Math.max(-POINTS_CAP, Math.min(POINTS_CAP, z));
      const weeks = zByTeamWeek.get(g.teamId) ?? new Map<number, number>();
      weeks.set(week, capped);
      zByTeamWeek.set(g.teamId, weeks);
    }
  }
  const values = neutral(league, 0);
  for (const [teamId, games_] of byTeam(games)) {
    const zs = games_.map((g) => zByTeamWeek.get(teamId)?.get(g.week) ?? 0);
    const season = mean(zs);
    const recent = zs.reduce(
      (acc, z, i) => (i === 0 ? z : EWMA_ALPHA * z + (1 - EWMA_ALPHA) * acc),
      0,
    );
    values.set(teamId, 0.5 * season + 0.5 * recent);
  }
  return { values, note: null };
}
