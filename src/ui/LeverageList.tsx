import type { Game, Team } from '../domain/league';
import type { GameImpact } from '../solver/types';
import { teamName } from './format';

interface Props {
  readonly impacts: readonly GameImpact[];
  readonly teams: ReadonlyMap<string, Team>;
  readonly games: ReadonlyMap<string, Game>;
}

export function LeverageList({ impacts, teams, games }: Props) {
  const ranked = impacts
    .filter((g) => g.leverage >= 0.005)
    .slice()
    .sort((a, b) => b.leverage - a.leverage)
    .slice(0, 8);
  if (ranked.length === 0) {
    return <p className="muted">No remaining game changes anyone’s playoff odds.</p>;
  }
  const peak = ranked[0].leverage;
  return (
    <ol className="leverage-list">
      {ranked.map((impact) => (
        <li key={impact.gameId}>
          <span className="muted">Wk {games.get(impact.gameId)?.week}</span>
          <span className="lev-teams">
            {teamName(teams, impact.home)} vs {teamName(teams, impact.away)}
          </span>
          <span className="lev-bar">
            <span style={{ width: `${(impact.leverage / peak) * 100}%` }} />
          </span>
          <span className="num">{impact.leverage.toFixed(2)}</span>
        </li>
      ))}
    </ol>
  );
}
