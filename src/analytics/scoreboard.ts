import type { Game } from '../domain/league';

export interface ScoredGame {
  readonly id: string;
  readonly home: string;
  readonly away: string;
  readonly homePoints: number | null;
  readonly awayPoints: number | null;
  readonly winner: string | 'tie' | null;
}

export interface TeamWeekScore {
  readonly teamId: string;
  readonly points: number;
  readonly rank: number;
}

export interface GameHighlight {
  readonly gameId: string;
  readonly teamId: string;
  readonly opponentId: string;
  readonly points: number;
  readonly opponentPoints: number;
  readonly tie: boolean;
}

export interface WeekRecap {
  readonly week: number;
  readonly games: readonly ScoredGame[];
  readonly scores: readonly TeamWeekScore[];
  readonly highest: GameHighlight | null;
  readonly lowest: GameHighlight | null;
  readonly highestLoss: GameHighlight | null;
  readonly lowestWin: GameHighlight | null;
  readonly closest: GameHighlight | null;
  readonly blowout: GameHighlight | null;
  readonly median: number | null;
}

function scoreGame(game: Game): ScoredGame {
  if (game.status.kind === 'scheduled') {
    return {
      id: game.id,
      home: game.home,
      away: game.away,
      homePoints: null,
      awayPoints: null,
      winner: null,
    };
  }
  const { homePoints, awayPoints } = game.status;
  const winner = homePoints > awayPoints ? game.home : awayPoints > homePoints ? game.away : 'tie';
  return { id: game.id, home: game.home, away: game.away, homePoints, awayPoints, winner };
}

function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] ?? 0;
  const lower = sorted[mid - 1] ?? upper;
  return sorted.length % 2 === 1 ? upper : (lower + upper) / 2;
}

function sides(game: ScoredGame): GameHighlight[] {
  const { homePoints, awayPoints } = game;
  if (homePoints === null || awayPoints === null) return [];
  const tie = homePoints === awayPoints;
  return [
    {
      gameId: game.id,
      teamId: game.home,
      opponentId: game.away,
      points: homePoints,
      opponentPoints: awayPoints,
      tie,
    },
    {
      gameId: game.id,
      teamId: game.away,
      opponentId: game.home,
      points: awayPoints,
      opponentPoints: homePoints,
      tie,
    },
  ];
}

const margin = (h: GameHighlight) => Math.abs(h.points - h.opponentPoints);

function first(
  items: readonly GameHighlight[],
  compare: (a: GameHighlight, b: GameHighlight) => number,
): GameHighlight | null {
  return items.slice().sort(compare)[0] ?? null;
}

export function weekRecap(allGames: readonly Game[], week: number): WeekRecap {
  const games = allGames.filter((g) => g.week === week).map(scoreGame);
  const all = games.flatMap(sides);
  const scores = all
    .map((h) => ({ teamId: h.teamId, points: h.points }))
    .sort((a, b) => b.points - a.points)
    .map((entry, _, sorted) => ({
      ...entry,
      rank: sorted.findIndex((other) => other.points === entry.points) + 1,
    }));
  const decided = all.filter((h) => !h.tie);
  const winners = decided.filter((h) => h.points > h.opponentPoints);
  const losers = decided.filter((h) => h.points < h.opponentPoints);
  const decidedGames = games.flatMap((g) => {
    const [home, away] = sides(g);
    const winnerSide = g.winner === g.away ? away : home;
    return winnerSide ? [winnerSide] : [];
  });
  return {
    week,
    games,
    scores,
    highest: first(all, (a, b) => b.points - a.points),
    lowest: first(all, (a, b) => a.points - b.points),
    highestLoss: first(losers, (a, b) => b.points - a.points),
    lowestWin: first(winners, (a, b) => a.points - b.points),
    closest: first(decidedGames, (a, b) => margin(a) - margin(b)),
    blowout: first(decidedGames, (a, b) => margin(b) - margin(a)),
    median: medianOf(scores.map((s) => s.points)),
  };
}

export function weeksWithGames(games: readonly Game[]): number[] {
  return [...new Set(games.map((g) => g.week))].sort((a, b) => a - b);
}
