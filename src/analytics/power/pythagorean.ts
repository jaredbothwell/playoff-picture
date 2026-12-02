import type { League } from '../../domain/league';
import { byTeam, mean, neutral, playedGames } from './context';
import type { Ratings } from './types';

const DEFAULT_EXPONENT = 2.37;
const MIN_EXPONENT = 1;
const MAX_EXPONENT = 20;
const STEP = 0.25;

const expected = (pointsFor: number, pointsAgainst: number, k: number) =>
  pointsFor <= 0 && pointsAgainst <= 0
    ? 0.5
    : 1 / (1 + (pointsAgainst / Math.max(pointsFor, 1e-9)) ** k);

interface Totals {
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly winShare: number;
}

function fitExponent(totals: readonly Totals[]): number {
  if (totals.length < 2) return DEFAULT_EXPONENT;
  let best = DEFAULT_EXPONENT;
  let bestError = Infinity;
  for (let k = MIN_EXPONENT; k <= MAX_EXPONENT; k += STEP) {
    const error = totals.reduce(
      (sum, t) => sum + (expected(t.pointsFor, t.pointsAgainst, k) - t.winShare) ** 2,
      0,
    );
    if (error < bestError) {
      best = k;
      bestError = error;
    }
  }
  return best;
}

export function ratePythagorean(league: League): Ratings {
  const grouped = byTeam(playedGames(league));
  const totals = new Map<string, Totals>();
  for (const [teamId, games] of grouped) {
    const results = games.map((g) =>
      g.points > g.opponentPoints ? 1 : g.points < g.opponentPoints ? 0 : 0.5,
    );
    totals.set(teamId, {
      pointsFor: games.reduce((a, g) => a + g.points, 0),
      pointsAgainst: games.reduce((a, g) => a + g.opponentPoints, 0),
      winShare: mean(results),
    });
  }
  const k = fitExponent([...totals.values()]);
  const values = neutral(league, 0.5);
  for (const [teamId, t] of totals) values.set(teamId, expected(t.pointsFor, t.pointsAgainst, k));
  return {
    values,
    note: totals.size > 1 ? `Exponent fitted to this league's results: ${k.toFixed(2)}.` : null,
  };
}
