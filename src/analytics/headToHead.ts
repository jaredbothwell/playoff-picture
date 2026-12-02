import type { Game, League } from '../domain/league';
import { GameResult } from './matrix';

export interface PairGame {
  readonly gameId: string;
  readonly week: number;
  readonly points: number;
  readonly opponentPoints: number;
  readonly result: GameResult;
  readonly postseason: boolean;
}

export interface PairRecord {
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly upcoming: number;
  readonly games: readonly PairGame[];
}

export const pairKey = (teamId: string, opponentId: string) => `${teamId}|${opponentId}`;

const empty: PairRecord = {
  wins: 0,
  losses: 0,
  ties: 0,
  pointsFor: 0,
  pointsAgainst: 0,
  upcoming: 0,
  games: [],
};

export function pairRecord(
  records: ReadonlyMap<string, PairRecord>,
  teamId: string,
  opponentId: string,
): PairRecord {
  return records.get(pairKey(teamId, opponentId)) ?? empty;
}

function resultOf(mine: number, theirs: number): GameResult {
  return mine > theirs ? GameResult.Win : mine < theirs ? GameResult.Loss : GameResult.Tie;
}

function add(
  records: Map<string, PairRecord>,
  teamId: string,
  opponentId: string,
  game: Game,
  postseason: boolean,
): void {
  const key = pairKey(teamId, opponentId);
  const current = records.get(key) ?? empty;
  if (game.status.kind === 'scheduled') {
    if (!postseason) records.set(key, { ...current, upcoming: current.upcoming + 1 });
    return;
  }
  const isHome = game.home === teamId;
  const points = isHome ? game.status.homePoints : game.status.awayPoints;
  const opponentPoints = isHome ? game.status.awayPoints : game.status.homePoints;
  const result = resultOf(points, opponentPoints);
  records.set(key, {
    wins: current.wins + (result === GameResult.Win ? 1 : 0),
    losses: current.losses + (result === GameResult.Loss ? 1 : 0),
    ties: current.ties + (result === GameResult.Tie ? 1 : 0),
    pointsFor: current.pointsFor + points,
    pointsAgainst: current.pointsAgainst + opponentPoints,
    upcoming: current.upcoming,
    games: [
      ...current.games,
      { gameId: game.id, week: game.week, points, opponentPoints, result, postseason },
    ],
  });
}

export function headToHead(league: League, includePostseason: boolean): Map<string, PairRecord> {
  const records = new Map<string, PairRecord>();
  const games: [Game, boolean][] = [
    ...league.games.map((g): [Game, boolean] => [g, false]),
    ...(includePostseason ? league.postseasonGames.map((g): [Game, boolean] => [g, true]) : []),
  ];
  for (const [game, postseason] of games) {
    add(records, game.home, game.away, game, postseason);
    add(records, game.away, game.home, game, postseason);
  }
  return records;
}
