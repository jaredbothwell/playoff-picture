import type { League } from '../domain/league';
import { buildScoreModels, winProbability } from './scoring';
import { standings } from './standings';

export interface TeamStanding {
  readonly record: string;
  readonly rank: number;
}

export interface MatchupContext {
  readonly standing: ReadonlyMap<string, TeamStanding>;
  readonly homeWinProbability: ReadonlyMap<string, number>;
}

export function matchupContext(league: League): MatchupContext {
  const standing = new Map(
    standings(league).map((row): [string, TeamStanding] => [
      row.teamId,
      {
        record: `${row.wins}-${row.losses}${row.ties > 0 ? `-${row.ties}` : ''}`,
        rank: row.rank,
      },
    ]),
  );
  const models = buildScoreModels(league, false);
  const index = new Map(league.teams.map((t, i) => [t.id, i]));
  const modelFor = (id: string) => models.teams[index.get(id) ?? -1] ?? models.league;
  const homeWinProbability = new Map(
    league.games
      .filter((g) => g.status.kind === 'scheduled')
      .map((g): [string, number] => [g.id, winProbability(modelFor(g.home), modelFor(g.away))]),
  );
  return { standing, homeWinProbability };
}
