import type { Game, League } from '../../domain/league';

export interface PlayedGame {
  readonly week: number;
  readonly teamId: string;
  readonly opponentId: string;
  readonly points: number;
  readonly opponentPoints: number;
}

export function asOf(league: League, throughWeek: number): League {
  const games: Game[] = league.games.map((g) =>
    g.week > throughWeek ? { ...g, status: { kind: 'scheduled' } } : g,
  );
  return { ...league, games, lastFinalWeek: Math.min(league.lastFinalWeek, throughWeek) };
}

export function playedGames(league: League): PlayedGame[] {
  return league.games.flatMap((g) =>
    g.status.kind === 'final'
      ? [
          {
            week: g.week,
            teamId: g.home,
            opponentId: g.away,
            points: g.status.homePoints,
            opponentPoints: g.status.awayPoints,
          },
          {
            week: g.week,
            teamId: g.away,
            opponentId: g.home,
            points: g.status.awayPoints,
            opponentPoints: g.status.homePoints,
          },
        ]
      : [],
  );
}

export function byTeam(games: readonly PlayedGame[]): Map<string, PlayedGame[]> {
  const map = new Map<string, PlayedGame[]>();
  for (const g of games) {
    const list = map.get(g.teamId) ?? [];
    list.push(g);
    map.set(g.teamId, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.week - b.week);
  return map;
}

export function byWeek(games: readonly PlayedGame[]): Map<number, PlayedGame[]> {
  const map = new Map<number, PlayedGame[]>();
  for (const g of games) {
    const list = map.get(g.week) ?? [];
    list.push(g);
    map.set(g.week, list);
  }
  return map;
}

export const mean = (values: readonly number[]): number =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export function stdDev(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1));
}

export function neutral(league: League, value: number): Map<string, number> {
  return new Map(league.teams.map((t) => [t.id, value]));
}
