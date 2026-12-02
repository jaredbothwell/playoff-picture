import type { Game, League, Lineup, LineupPlayer, RosterLineup } from '../domain/league';
import { buildScoreModels, winProbability } from './scoring';

export const MatchupStatus = { Final: 'final', Live: 'live', Upcoming: 'upcoming' } as const;
export type MatchupStatus = (typeof MatchupStatus)[keyof typeof MatchupStatus];

export interface MatchupDetail {
  readonly game: Game;
  readonly postseason: boolean;
  readonly status: MatchupStatus;
  readonly homePoints: number | null;
  readonly awayPoints: number | null;
  readonly home: Lineup | null;
  readonly away: Lineup | null;
  readonly homeCurrent: boolean;
  readonly awayCurrent: boolean;
  readonly homeWinProbability: number | null;
}

const zero = (ids: readonly string[]) => ids.map((playerId) => ({ playerId, points: 0 }));

function fromRoster(roster: RosterLineup, week: number): Lineup {
  return {
    week,
    teamId: roster.teamId,
    starters: zero(roster.starters),
    bench: zero(roster.bench),
    reserve: zero(roster.reserve),
    taxi: zero(roster.taxi),
  };
}

function withRosterSlots(
  lineup: Lineup,
  roster: RosterLineup | undefined,
  scoredZeroOnly: boolean,
): Lineup {
  if (!roster) return lineup;
  const reserve = new Set(roster.reserve);
  const taxi = new Set(roster.taxi);
  const matches = (ids: ReadonlySet<string>) => (p: LineupPlayer) =>
    ids.has(p.playerId) && (!scoredZeroOnly || p.points === 0);
  const onReserve = matches(reserve);
  const onTaxi = matches(taxi);
  return {
    ...lineup,
    bench: lineup.bench.filter((p) => !onReserve(p) && !onTaxi(p)),
    reserve: lineup.bench.filter(onReserve),
    taxi: lineup.bench.filter(onTaxi),
  };
}

export function findMatchup(league: League, gameId: string): MatchupDetail | null {
  const regular = league.games.find((g) => g.id === gameId);
  const game = regular ?? league.postseasonGames.find((g) => g.id === gameId);
  if (!game) return null;
  const live = league.liveWeek?.week === game.week ? league.liveWeek.scores[game.id] : undefined;
  const status =
    game.status.kind === 'final'
      ? MatchupStatus.Final
      : live
        ? MatchupStatus.Live
        : MatchupStatus.Upcoming;
  const points =
    game.status.kind === 'final'
      ? { home: game.status.homePoints, away: game.status.awayPoints }
      : live
        ? { home: live.homePoints, away: live.awayPoints }
        : null;
  let homeWinProbability: number | null = null;
  if (status !== MatchupStatus.Final) {
    const models = buildScoreModels(league, false);
    const index = (id: string) => league.teams.findIndex((t) => t.id === id);
    const home = models.teams[index(game.home)] ?? models.league;
    const away = models.teams[index(game.away)] ?? models.league;
    homeWinProbability = winProbability(home, away);
  }
  const resolve = (teamId: string): { lineup: Lineup | null; current: boolean } => {
    const scored = league.lineups.find((l) => l.week === game.week && l.teamId === teamId);
    const roster = league.rosters.find((r) => r.teamId === teamId);
    if (scored) {
      return {
        lineup: withRosterSlots(scored, roster, status === MatchupStatus.Final),
        current: false,
      };
    }
    return status === MatchupStatus.Final || !roster
      ? { lineup: null, current: false }
      : { lineup: fromRoster(roster, game.week), current: true };
  };
  const home = resolve(game.home);
  const away = resolve(game.away);
  return {
    game,
    postseason: regular === undefined,
    status,
    homePoints: points?.home ?? null,
    awayPoints: points?.away ?? null,
    home: home.lineup,
    away: away.lineup,
    homeCurrent: home.current,
    awayCurrent: away.current,
    homeWinProbability,
  };
}
