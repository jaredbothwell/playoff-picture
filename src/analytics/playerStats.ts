import type { League } from '../domain/league';
import type { PlayerDirectory } from '../domain/player';
import { positionLabel } from '../ui/playerLabel';

export interface PlayerStats {
  readonly games: number;
  readonly total: number;
  readonly average: number;
  readonly best: number;
  readonly position: string;
  readonly rank: number;
  readonly ranked: number;
}

export interface SeasonTotals {
  games: number;
  total: number;
  best: number;
}

export function seasonTotals(league: League): Map<string, SeasonTotals> {
  const totals = new Map<string, SeasonTotals>();
  for (const lineup of league.lineups) {
    for (const p of [...lineup.starters, ...lineup.bench]) {
      if (p.points === 0) continue;
      const entry = totals.get(p.playerId) ?? { games: 0, total: 0, best: -Infinity };
      entry.games += 1;
      entry.total += p.points;
      entry.best = Math.max(entry.best, p.points);
      totals.set(p.playerId, entry);
    }
  }
  return totals;
}

export function weeklyScores(league: League): Map<number, Map<string, number>> {
  const weeks = new Map<number, Map<string, number>>();
  for (const lineup of league.lineups) {
    const scores = weeks.get(lineup.week) ?? new Map<string, number>();
    for (const p of [...lineup.starters, ...lineup.bench]) {
      if (p.points !== 0) scores.set(p.playerId, (scores.get(p.playerId) ?? 0) + p.points);
    }
    weeks.set(lineup.week, scores);
  }
  return weeks;
}

export function playerStats(
  league: League,
  players: PlayerDirectory,
): ReadonlyMap<string, PlayerStats> {
  const totals = seasonTotals(league);

  const byPosition = new Map<string, string[]>();
  for (const id of totals.keys()) {
    const position = positionLabel(id, players);
    byPosition.set(position, [...(byPosition.get(position) ?? []), id]);
  }

  const result = new Map<string, PlayerStats>();
  for (const [position, ids] of byPosition) {
    const ordered = ids
      .slice()
      .sort((a, b) => (totals.get(b)?.total ?? 0) - (totals.get(a)?.total ?? 0));
    ordered.forEach((id, index) => {
      const t = totals.get(id);
      if (!t) return;
      result.set(id, {
        games: t.games,
        total: t.total,
        average: t.total / t.games,
        best: t.best,
        position,
        rank: index + 1,
        ranked: ordered.length,
      });
    });
  }
  return result;
}
