import { useState, type ReactNode } from 'react';
import type { Team } from '../domain/league';
import { Outcome } from '../domain/scenario';
import type { GameImpact, OutcomeImpact, SeedRange, SolveResult } from '../solver/types';
import { pct, seedSpan, signedPct, teamName } from './format';
import { TeamAvatar } from './TeamAvatar';

const ImpactView = { Odds: 'odds', Seeds: 'seeds' } as const;
type ImpactView = (typeof ImpactView)[keyof typeof ImpactView];

const views: readonly { readonly value: ImpactView; readonly label: string }[] = [
  { value: ImpactView.Odds, label: 'Playoff odds' },
  { value: ImpactView.Seeds, label: 'Seed range' },
];

interface Props {
  readonly result: SolveResult;
  readonly teams: ReadonlyMap<string, Team>;
  readonly focusTeamId: string | null;
  readonly playoffTeams: number;
  readonly byes: number;
}

interface Matchup {
  readonly impact: GameImpact;
  readonly home: OutcomeImpact;
  readonly away: OutcomeImpact;
  readonly homeName: string;
  readonly awayName: string;
}

const ROUNDS_TO_ZERO = 0.0005;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

const points = (p: number) => (p * 100).toFixed(1);
const position = (p: number) => `${Math.min(Math.max(p, 0), 1) * 100}%`;
const sameRange = (a: SeedRange, b: SeedRange) => a.best === b.best && a.worst === b.worst;

function matchupFor(impact: GameImpact, teams: ReadonlyMap<string, Team>): Matchup | null {
  const home = impact.outcomes.find((o) => o.outcome === Outcome.Home);
  const away = impact.outcomes.find((o) => o.outcome === Outcome.Away);
  if (!home || !away) return null;
  return {
    impact,
    home,
    away,
    homeName: teamName(teams, impact.home),
    awayName: teamName(teams, impact.away),
  };
}

function TeamLabel({ teams, teamId }: { readonly teams: Props['teams']; readonly teamId: string }) {
  return (
    <span className="impact-team">
      <TeamAvatar team={teams.get(teamId)} size={18} />
      <span className="team-name">{teamName(teams, teamId)}</span>
    </span>
  );
}

function Unchanged({
  rows,
  teams,
  focusTeamId,
}: {
  readonly rows: readonly { readonly teamId: string; readonly label: string }[];
  readonly teams: Props['teams'];
  readonly focusTeamId: string | null;
}) {
  if (rows.length === 0) return null;
  return (
    <section className="impact-unchanged">
      <h4>No change</h4>
      <ul>
        {rows.map((row) => (
          <li
            key={row.teamId}
            className={row.teamId === focusTeamId ? 'focused' : undefined}
            title={`${teamName(teams, row.teamId)}: ${row.label}`}
          >
            <TeamAvatar team={teams.get(row.teamId)} size={14} />
            <span className="team-name">{teamName(teams, row.teamId)}</span>
            <span className="impact-unchanged-value">{row.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Legend({ matchup, nowKey }: { readonly matchup: Matchup; readonly nowKey: string }) {
  return (
    <div className="impact-legend">
      <span>
        <i className="dot dot-home" /> If {matchup.homeName} wins
      </span>
      <span>
        <i className="dot dot-away" /> If {matchup.awayName} wins
      </span>
      <span>
        <i className={nowKey} /> Now
      </span>
    </div>
  );
}

function OddsChart({ matchup, props }: { readonly matchup: Matchup; readonly props: Props }) {
  const { result, teams, focusTeamId } = props;
  const { home, away, homeName, awayName } = matchup;
  const rows = result.teams
    .map((team, t) => ({
      teamId: team.teamId,
      now: team.playoffProb,
      ifHome: home.playoffProb[t],
      ifAway: away.playoffProb[t],
    }))
    .sort((a, b) => Math.abs(b.ifHome - b.ifAway) - Math.abs(a.ifHome - a.ifAway));
  const moves = (row: (typeof rows)[number]) =>
    Math.abs(row.ifHome - row.now) >= ROUNDS_TO_ZERO ||
    Math.abs(row.ifAway - row.now) >= ROUNDS_TO_ZERO;
  const changed = rows.filter(moves);
  const unchanged = rows
    .filter((row) => !moves(row))
    .sort((a, b) => b.now - a.now)
    .map((row) => ({ teamId: row.teamId, label: pct(row.now) }));

  return (
    <>
      {changed.length > 0 && (
        <>
          <Legend matchup={matchup} nowKey="now-key" />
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
            </div>
            {changed.map((row) => {
              const lo = Math.min(row.ifHome, row.ifAway);
              const hi = Math.max(row.ifHome, row.ifAway);
              const label = `${teamName(teams, row.teamId)} playoff odds: now ${pct(row.now)}; if ${homeName} wins ${pct(row.ifHome)} (${signedPct(row.ifHome - row.now)}); if ${awayName} wins ${pct(row.ifAway)} (${signedPct(row.ifAway - row.now)})`;
              return (
                <div
                  key={row.teamId}
                  className={`impact-row${row.teamId === focusTeamId ? ' focused' : ''}`}
                  title={label}
                >
                  <TeamLabel teams={teams} teamId={row.teamId} />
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
                </div>
              );
            })}
          </div>
        </>
      )}
      <Unchanged rows={unchanged} teams={teams} focusTeamId={focusTeamId} />
    </>
  );
}

function SeedBar({
  range,
  n,
  className,
}: {
  readonly range: SeedRange;
  readonly n: number;
  readonly className: string;
}) {
  return (
    <span
      className={className}
      style={{
        left: `${((range.best - 1) / n) * 100}%`,
        width: `${((range.worst - range.best + 1) / n) * 100}%`,
      }}
    />
  );
}

function SeedChart({ matchup, props }: { readonly matchup: Matchup; readonly props: Props }) {
  const { result, teams, focusTeamId, playoffTeams, byes } = props;
  const { home, away, homeName, awayName } = matchup;
  const n = result.teams.length;
  const seeds = Array.from({ length: n }, (_, i) => i + 1);
  const rows = result.teams
    .map((team, t) => ({
      teamId: team.teamId,
      now: team.range,
      ifHome: home.seedRange[t],
      ifAway: away.seedRange[t],
    }))
    .sort(
      (a, b) =>
        Math.abs(b.ifHome.best - b.ifAway.best) +
          Math.abs(b.ifHome.worst - b.ifAway.worst) -
          (Math.abs(a.ifHome.best - a.ifAway.best) + Math.abs(a.ifHome.worst - a.ifAway.worst)) ||
        a.now.best + a.now.worst - (b.now.best + b.now.worst),
    );
  const moves = (row: (typeof rows)[number]) =>
    !sameRange(row.ifHome, row.now) || !sameRange(row.ifAway, row.now);
  const changed = rows.filter(moves);
  const unchanged = rows
    .filter((row) => !moves(row))
    .map((row) => ({ teamId: row.teamId, label: seedSpan(row.now.best, row.now.worst) }));
  const zones = (
    <>
      {byes > 0 && (
        <span className="seed-zone zone-bye" style={{ width: `${(byes / n) * 100}%` }} />
      )}
      <span
        className="seed-zone zone-in"
        style={{
          left: `${(byes / n) * 100}%`,
          width: `${((playoffTeams - byes) / n) * 100}%`,
        }}
      />
    </>
  );

  return (
    <>
      {changed.length > 0 && (
        <>
          <Legend matchup={matchup} nowKey="now-range-key" />
          <div className="impact-grid seeds">
            <div className="impact-row impact-axis" aria-hidden>
              <span />
              <div className="track">
                {seeds.map((s) => (
                  <span
                    key={s}
                    className="tick-label"
                    style={{ left: `${((s - 0.5) / n) * 100}%` }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
            {changed.map((row) => {
              const label = `${teamName(teams, row.teamId)} possible seeds: now ${seedSpan(row.now.best, row.now.worst)}; if ${homeName} wins ${seedSpan(row.ifHome.best, row.ifHome.worst)}; if ${awayName} wins ${seedSpan(row.ifAway.best, row.ifAway.worst)}`;
              return (
                <div
                  key={row.teamId}
                  className={`impact-row${row.teamId === focusTeamId ? ' focused' : ''}`}
                  title={label}
                >
                  <TeamLabel teams={teams} teamId={row.teamId} />
                  <div className="track seed-track" role="img" aria-label={label}>
                    {zones}
                    <SeedBar range={row.now} n={n} className="seed-now" />
                    <SeedBar range={row.ifHome} n={n} className="seed-range seed-home" />
                    <SeedBar range={row.ifAway} n={n} className="seed-range seed-away" />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      <Unchanged rows={unchanged} teams={teams} focusTeamId={focusTeamId} />
    </>
  );
}

function GameCard({
  matchup,
  children,
}: {
  readonly matchup: Matchup;
  readonly children: ReactNode;
}) {
  return (
    <article className="impact">
      <header className="impact-head">
        <div className="impact-title">
          <h3>
            {matchup.homeName} <span className="muted">vs</span> {matchup.awayName}
          </h3>
        </div>
        <span className="impact-total" title="Every team's swing between the two results, added up">
          <strong>{points(matchup.impact.leverage * 2)}</strong> pts total swing
        </span>
      </header>
      {children}
    </article>
  );
}

function hintFor(view: ImpactView, result: SolveResult): string {
  if (view === ImpactView.Odds) {
    return 'Next week first. Change in every team’s playoff odds for each result, in percentage points.';
  }
  const sampled = result.games.some((g) =>
    g.outcomes.some((o) => o.seedRange.some((r) => !r.exact)),
  );
  return `Next week first. Every team’s possible final seeds for each result${sampled ? ', from sampled scenarios, so extreme seeds may be missing' : ''}.`;
}

export function BiggestGames(props: Props) {
  const [view, setView] = useState<ImpactView>(ImpactView.Odds);
  const { result, teams } = props;
  const weeks = [...new Set(result.games.map((g) => g.week))].sort((a, b) => a - b);

  return (
    <>
      <div className="section-head">
        <h2>Game impacts</h2>
        <span className="hint">{hintFor(view, result)}</span>
        <div className="segmented impact-view" role="group" aria-label="Show game impact on">
          {views.map((v) => (
            <button
              key={v.value}
              type="button"
              aria-pressed={view === v.value}
              onClick={() => setView(v.value)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {weeks.length === 0 ? (
        <p className="muted empty">No games left to play.</p>
      ) : (
        <div className="impact-weeks">
          {weeks.map((week, i) => {
            const matchups = result.games
              .filter((g) => g.week === week)
              .sort((a, b) => b.leverage - a.leverage)
              .map((g) => matchupFor(g, teams))
              .filter((m) => m !== null);
            return (
              <details key={week} className="impact-week" open={i === 0}>
                <summary>
                  <h3>Week {week}</h3>
                  <span className="hint">
                    {i === 0 ? 'Up next · ' : ''}
                    {matchups.length} {matchups.length === 1 ? 'game' : 'games'}
                  </span>
                </summary>
                <div className="impacts">
                  {matchups.map((m) => (
                    <GameCard key={m.impact.gameId} matchup={m}>
                      {view === ImpactView.Odds ? (
                        <OddsChart matchup={m} props={props} />
                      ) : (
                        <SeedChart matchup={m} props={props} />
                      )}
                    </GameCard>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </>
  );
}
