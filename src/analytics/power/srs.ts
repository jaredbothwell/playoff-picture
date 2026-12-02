import type { League } from '../../domain/league';
import { byTeam, mean, neutral, playedGames } from './context';
import type { Ratings } from './types';

const ITERATIONS = 500;

export function rateSrs(league: League): Ratings {
  const grouped = byTeam(playedGames(league));
  const margins = new Map(
    [...grouped].map(([teamId, games]) => [
      teamId,
      mean(games.map((g) => g.points - g.opponentPoints)),
    ]),
  );
  let ratings = new Map(margins);
  for (let i = 0; i < ITERATIONS; i++) {
    const next = new Map<string, number>();
    for (const [teamId, games] of grouped) {
      const opponents = games.map((g) => ratings.get(g.opponentId) ?? 0);
      next.set(teamId, (margins.get(teamId) ?? 0) + mean(opponents));
    }
    const center = mean([...next.values()]);
    ratings = new Map([...next].map(([id, r]) => [id, r - center]));
  }
  const values = neutral(league, 0);
  for (const [teamId, r] of ratings) values.set(teamId, r);
  return {
    values,
    note: 'Average margin of victory, adjusted for the strength of each team you have played.',
  };
}
