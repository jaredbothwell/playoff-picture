import type { Game, League } from '../domain/league';
import { buildScoreModels, winProbability } from './scoring';

export interface NextGame {
  readonly game: Game;
  readonly opponentId: string;
  readonly winProbability: number;
}

export function nextGame(league: League, teamId: string, coinFlip: boolean): NextGame | null {
  const upcoming = league.games
    .filter((g) => g.status.kind === 'scheduled' && (g.home === teamId || g.away === teamId))
    .sort((a, b) => a.week - b.week)[0];
  if (!upcoming) return null;
  const opponentId = upcoming.home === teamId ? upcoming.away : upcoming.home;
  const models = buildScoreModels(league, coinFlip);
  const index = (id: string) => league.teams.findIndex((t) => t.id === id);
  const me = models.teams[index(teamId)] ?? models.league;
  const them = models.teams[index(opponentId)] ?? models.league;
  return { game: upcoming, opponentId, winProbability: winProbability(me, them) };
}
