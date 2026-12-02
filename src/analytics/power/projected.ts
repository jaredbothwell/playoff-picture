import type { League } from '../../domain/league';
import { buildScoreModels, winProbability } from '../scoring';
import { standings } from '../standings';
import type { Ratings } from './types';

export function rateProjected(league: League): Ratings {
  const models = buildScoreModels(league, false);
  const index = new Map(league.teams.map((t, i) => [t.id, i]));
  const modelFor = (id: string) => models.teams[index.get(id) ?? -1] ?? models.league;
  const values = new Map(standings(league).map((row) => [row.teamId, row.wins + row.ties / 2]));
  for (const g of league.games) {
    if (g.status.kind !== 'scheduled') continue;
    const home = modelFor(g.home);
    const away = modelFor(g.away);
    const pHome = winProbability(home, away);
    values.set(g.home, (values.get(g.home) ?? 0) + pHome + (league.medianGame ? 0.5 : 0));
    values.set(g.away, (values.get(g.away) ?? 0) + (1 - pHome) + (league.medianGame ? 0.5 : 0));
  }
  return {
    values,
    note: league.medianGame
      ? 'Wins so far plus win chances in remaining games, with half a win per week for the median game.'
      : 'Wins so far plus win chances in remaining games.',
  };
}
