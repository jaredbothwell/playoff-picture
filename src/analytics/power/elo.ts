import type { League } from '../../domain/league';
import { byWeek, neutral, playedGames } from './context';
import type { Ratings } from './types';

export const ELO_START = 1500;
export const ELO_K = 24;
const MIN_MULTIPLIER = 0.25;
const MAX_MULTIPLIER = 2.5;

function median(values: readonly number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[mid - 1] ?? upper) + upper) / 2;
}

export function rateElo(league: League): Ratings {
  const ratings = neutral(league, ELO_START);
  const weeks = [...byWeek(playedGames(league))].sort(([a], [b]) => a - b);
  for (const [, list] of weeks) {
    const scores = list.map((g) => ({ teamId: g.teamId, points: g.points }));
    if (scores.length < 2) continue;
    const typical = Math.max(
      median(
        scores.flatMap((a, i) => scores.slice(i + 1).map((b) => Math.abs(a.points - b.points))),
      ),
      1,
    );
    const before = new Map(ratings);
    for (const a of scores) {
      let delta = 0;
      for (const b of scores) {
        if (a.teamId === b.teamId) continue;
        const actual = a.points > b.points ? 1 : a.points < b.points ? 0 : 0.5;
        const ra = before.get(a.teamId) ?? ELO_START;
        const rb = before.get(b.teamId) ?? ELO_START;
        const expected = 1 / (1 + 10 ** ((rb - ra) / 400));
        const raw = Math.log(Math.abs(a.points - b.points) + 1) / Math.log(typical + 1);
        const multiplier = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, raw));
        delta += (actual - expected) * multiplier;
      }
      ratings.set(
        a.teamId,
        (ratings.get(a.teamId) ?? ELO_START) + (ELO_K * delta) / (scores.length - 1),
      );
    }
  }
  return {
    values: ratings,
    note: `Every team plays every other team each week. Starts at ${ELO_START}, K = ${ELO_K}, scaled by margin.`,
  };
}
