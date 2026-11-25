import type { Team } from '../domain/league';
import { Outcome } from '../domain/scenario';
import type { GameImpact, OutcomeImpact, SolveResult } from '../solver/types';
import { pct, signedPct, teamName } from './format';
import { TeamAvatar } from './TeamAvatar';

interface Props {
  readonly result: SolveResult;
  readonly teams: ReadonlyMap<string, Team>;
  readonly focusTeamId: string | null;
}

const MAX_TEAMS = 5;
const MIN_LEVERAGE = 0.005;
const MIN_CHANGE = 0.005;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

const points = (p: number) => (p * 100).toFixed(1);
const position = (p: number) => `${Math.min(Math.max(p, 0), 1) * 100}%`;

interface Row {
  readonly teamId: string;
  readonly now: number;
  readonly ifHome: number;
  readonly ifAway: number;
  readonly swing: number;
}

function rowsFor(
  impact: GameImpact,
  home: OutcomeImpact,
  away: OutcomeImpact,
  result: SolveResult,
): Row[] {
  return result.teams
    .map((team, t) => ({
      teamId: team.teamId,
      now: team.playoffProb,
      ifHome: home.playoffProb[t],
      ifAway: away.playoffProb[t],
      swing: Math.abs(home.playoffProb[t] - away.playoffProb[t]),
    }))
    .filter(
      (row) => row.swing >= MIN_CHANGE || row.teamId === impact.home || row.teamId === impact.away,
    )
    .sort((a, b) => b.swing - a.swing)
    .slice(0, MAX_TEAMS);
}

function GameChart({ impact, props }: { readonly impact: GameImpact; readonly props: Props }) {
  const { result, teams, focusTeamId } = props;
  const home = impact.outcomes.find((o) => o.outcome === Outcome.Home);
  const away = impact.outcomes.find((o) => o.outcome === Outcome.Away);
  if (!home || !away) return null;
  const homeName = teamName(teams, impact.home);
  const awayName = teamName(teams, impact.away);
  const rows = rowsFor(impact, home, away, result);

  return (
    <article className="impact">
      <header className="impact-head">
        <div className="impact-title">
          <h3>
            {homeName} <span className="muted">vs</span> {awayName}
          </h3>
        </div>
        <span className="impact-total" title="Every team's swing between the two results, added up">
          <strong>{points(impact.leverage * 2)}</strong> pts total swing
        </span>
      </header>

      <div className="impact-legend">
        <span>
          <i className="dot dot-home" /> If {homeName} wins
        </span>
        <span>
          <i className="dot dot-away" /> If {awayName} wins
        </span>
        <span>
          <i className="now-key" /> Now
        </span>
      </div>

      <div className="impact-grid">
        <div className="impact-row impact-axis" aria-hidden>
          <span />
          <div className="track">
            {TICKS.map((t) => (
              <span key={t} className="tick-label" style={{ left: position(t) }}>
                {Math.round(t * 100)}%
              </span>
            ))}
          </div>
          <span className="impact-swing">Swing</span>
        </div>
        {rows.map((row) => {
          const lo = Math.min(row.ifHome, row.ifAway);
          const hi = Math.max(row.ifHome, row.ifAway);
          const label = `${teamName(teams, row.teamId)} playoff odds: now ${pct(row.now)}; if ${homeName} wins ${pct(row.ifHome)} (${signedPct(row.ifHome - row.now)}); if ${awayName} wins ${pct(row.ifAway)} (${signedPct(row.ifAway - row.now)})`;
          return (
            <div
              key={row.teamId}
              className={`impact-row${row.teamId === focusTeamId ? ' focused' : ''}`}
              title={label}
            >
              <span className="impact-team">
                <TeamAvatar team={teams.get(row.teamId)} size={18} />
                <span className="team-name">{teamName(teams, row.teamId)}</span>
              </span>
              <div className="track" role="img" aria-label={label}>
                {TICKS.map((t) => (
                  <span key={t} className="gridline" style={{ left: position(t) }} />
                ))}
                <span
                  className="connector"
                  style={{ left: position(lo), width: `${(hi - lo) * 100}%` }}
                />
                <span className="now-mark" style={{ left: position(row.now) }} />
                <span className="dot dot-away" style={{ left: position(row.ifAway) }} />
                <span className="dot dot-home" style={{ left: position(row.ifHome) }} />
              </div>
              <span className="impact-swing">{points(row.swing)}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function BiggestGames(props: Props) {
  const weeks = [...new Set(props.result.games.map((g) => g.week))].sort((a, b) => a - b);
  const groups = weeks
    .map((week) => ({
      week,
      games: props.result.games
        .filter((g) => g.week === week && g.leverage >= MIN_LEVERAGE)
        .sort((a, b) => b.leverage - a.leverage),
    }))
    .filter((group) => group.games.length > 0);
  if (groups.length === 0) {
    return <p className="muted empty">No remaining game changes anyone’s playoff odds.</p>;
  }
  return (
    <div className="impact-weeks">
      {groups.map((group, i) => (
        <details key={group.week} className="impact-week" open={i === 0}>
          <summary>
            <h3>Week {group.week}</h3>
            <span className="hint">
              {i === 0 ? 'Up next · ' : ''}
              {group.games.length} {group.games.length === 1 ? 'game matters' : 'games matter'}
            </span>
          </summary>
          <div className="impacts">
            {group.games.map((impact) => (
              <GameChart key={impact.gameId} impact={impact} props={props} />
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
