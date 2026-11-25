import { useState, type ReactNode } from 'react';
import type { Team } from '../domain/league';
import { Outcome } from '../domain/scenario';
import type { GameImpact, OutcomeImpact, SeedRange, SolveResult } from '../solver/types';
import { ordinal, seedOdds, seedSpan, signedPct, teamName } from './format';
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

function Legend({ matchup }: { readonly matchup: Matchup }) {
  return (
    <div className="impact-legend">
      <span>
        <i className="dot dot-home" /> If {matchup.homeName} wins
      </span>
      <span>
        <i className="dot dot-away" /> If {matchup.awayName} wins
      </span>
      <span>
        <i className="now-key" /> Now
      </span>
    </div>
  );
}

function OddsChart({ matchup, props }: { readonly matchup: Matchup; readonly props: Props }) {
  const { result, teams, focusTeamId, playoffTeams } = props;
  const { home, away, homeName, awayName } = matchup;
  const rows = result.teams
    .map((team, t) => ({
      teamId: team.teamId,
      now: team.playoffProb,
      ifHome: home.playoffProb[t],
      ifAway: away.playoffProb[t],
      nowText: seedOdds(team.playoffProb, team.range, 1, playoffTeams),
      homeText: seedOdds(home.playoffProb[t], home.seedRange[t], 1, playoffTeams),
      awayText: seedOdds(away.playoffProb[t], away.seedRange[t], 1, playoffTeams),
    }))
    .sort((a, b) => Math.abs(b.ifHome - b.ifAway) - Math.abs(a.ifHome - a.ifAway));
  const moves = (row: (typeof rows)[number]) =>
    Math.abs(row.ifHome - row.now) >= ROUNDS_TO_ZERO ||
    Math.abs(row.ifAway - row.now) >= ROUNDS_TO_ZERO;
  const changed = rows.filter(moves);
  const unchanged = rows
    .filter((row) => !moves(row))
    .sort((a, b) => b.now - a.now)
    .map((row) => ({ teamId: row.teamId, label: row.nowText }));

  return (
    <>
      {changed.length > 0 && (
        <>
          <Legend matchup={matchup} />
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
              const label = `${teamName(teams, row.teamId)} playoff odds: now ${row.nowText}; if ${homeName} wins ${row.homeText} (${signedPct(row.ifHome - row.now)}); if ${awayName} wins ${row.awayText} (${signedPct(row.ifAway - row.now)})`;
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

const SeedCell = { Either: 'either', Home: 'home', Away: 'away', None: 'none' } as const;
type SeedCell = (typeof SeedCell)[keyof typeof SeedCell];

const inRange = (seed: number, range: SeedRange) => seed >= range.best && seed <= range.worst;

function seedCell(seed: number, ifHome: SeedRange, ifAway: SeedRange): SeedCell {
  const home = inRange(seed, ifHome);
  const away = inRange(seed, ifAway);
  if (home && away) return SeedCell.Either;
  if (home) return SeedCell.Home;
  if (away) return SeedCell.Away;
  return SeedCell.None;
}

function zoneOf(seed: number, playoffTeams: number, byes: number): string {
  if (seed <= byes) return 'zone-bye';
  return seed <= playoffTeams ? 'zone-in' : 'zone-out';
}

function SeedChart({ matchup, props }: { readonly matchup: Matchup; readonly props: Props }) {
  const { result, teams, focusTeamId, playoffTeams, byes } = props;
  const { home, away, homeName, awayName } = matchup;
  const n = result.teams.length;
  const seeds = Array.from({ length: n }, (_, i) => i + 1);
  const cellText: Readonly<Record<SeedCell, string>> = {
    [SeedCell.Either]: 'possible either way',
    [SeedCell.Home]: `only if ${homeName} wins`,
    [SeedCell.Away]: `only if ${awayName} wins`,
    [SeedCell.None]: 'not possible',
  };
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
  const changed = rows.filter((row) => !sameRange(row.ifHome, row.ifAway));
  const unchanged = rows
    .filter((row) => sameRange(row.ifHome, row.ifAway))
    .map((row) => ({ teamId: row.teamId, label: seedSpan(row.now.best, row.now.worst) }));
  const cutoff = (seed: number) => (seed === playoffTeams + 1 ? ' cutoff' : '');

  return (
    <>
      {changed.length > 0 && (
        <>
          <div className="impact-legend">
            <span>
              <i className="seed-swatch either" /> Either result
            </span>
            <span>
              <i className="seed-swatch home" /> Only if {homeName} wins
            </span>
            <span>
              <i className="seed-swatch away" /> Only if {awayName} wins
            </span>
          </div>
          <div className="impact-grid">
            <div className="impact-row impact-axis" aria-hidden>
              <span />
              <div className="seed-strip">
                {seeds.map((seed) => (
                  <span
                    key={seed}
                    className={`seed-label ${zoneOf(seed, playoffTeams, byes)}${cutoff(seed)}`}
                  >
                    {seed}
                  </span>
                ))}
              </div>
            </div>
            {changed.map((row) => {
              const label = `${teamName(teams, row.teamId)} possible seeds: if ${homeName} wins ${seedSpan(row.ifHome.best, row.ifHome.worst)}; if ${awayName} wins ${seedSpan(row.ifAway.best, row.ifAway.worst)}`;
              return (
                <div
                  key={row.teamId}
                  className={`impact-row${row.teamId === focusTeamId ? ' focused' : ''}`}
                >
                  <TeamLabel teams={teams} teamId={row.teamId} />
                  <div className="seed-strip" role="img" aria-label={label}>
                    {seeds.map((seed) => {
                      const cell = seedCell(seed, row.ifHome, row.ifAway);
                      return (
                        <span
                          key={seed}
                          className={`seed-slot ${cell}${cutoff(seed)}`}
                          title={`${teamName(teams, row.teamId)} ${ordinal(seed)}: ${cellText[cell]}`}
                        />
                      );
                    })}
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
        <span
          className="impact-total"
          title="Sum of every team's odds swing between the two results"
        >
          <strong>{points(matchup.impact.leverage * 2)}</strong> pts total swing
        </span>
      </header>
      {children}
    </article>
  );
}

function hintFor(view: ImpactView, result: SolveResult): string {
  if (view === ImpactView.Odds) {
    return "How each result moves every team's playoff odds.";
  }
  const sampled = result.games.some((g) =>
    g.outcomes.some((o) => o.seedRange.some((r) => !r.exact)),
  );
  return `Every team's possible final seeds after each result${sampled ? ' (sampled, so rare seeds may be missing)' : ''}.`;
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
