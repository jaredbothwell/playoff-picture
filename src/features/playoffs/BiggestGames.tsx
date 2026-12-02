import { useState, type ReactNode } from 'react';
import type { Team } from '../../domain/league';
import { ordinal, signedPct, teamName } from '../../ui/format';
import { SectionHead } from '../../ui/Section';
import { Segmented } from '../../ui/Segmented';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import text from '../../ui/text.module.css';
import styles from './BiggestGames.module.css';
import { seedOdds, seedSpan } from './format';
import { Outcome } from './scenario';
import type { GameImpact, OutcomeImpact, SeedRange, SolveResult } from './solver/types';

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
  return <TeamCell team={teams.get(teamId)} size={18} layout={TeamCellLayout.Wide} />;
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
    <section className={styles.unchanged}>
      <h4>No change</h4>
      <ul>
        {rows.map((row) => (
          <li
            key={row.teamId}
            className={row.teamId === focusTeamId ? styles.focused : undefined}
            title={`${teamName(teams, row.teamId)}: ${row.label}`}
          >
            <TeamAvatar team={teams.get(row.teamId)} size={14} />
            <span className={styles.unchangedName}>{teamName(teams, row.teamId)}</span>
            <span className={styles.unchangedValue}>{row.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Legend({ matchup }: { readonly matchup: Matchup }) {
  return (
    <div className={styles.legend}>
      <span>
        <i className={`${styles.dot} ${styles.dotHome}`} /> If {matchup.homeName} wins
      </span>
      <span>
        <i className={`${styles.dot} ${styles.dotAway}`} /> If {matchup.awayName} wins
      </span>
      <span>
        <i className={styles.nowKey} /> Now
      </span>
    </div>
  );
}

function OddsChart({ matchup, props }: { readonly matchup: Matchup; readonly props: Props }) {
  const { result, teams, focusTeamId, playoffTeams } = props;
  const { home, away, homeName, awayName } = matchup;
  const rows = result.teams
    .map((team, t) => {
      const ifHome = home.playoffProb[t] ?? team.playoffProb;
      const ifAway = away.playoffProb[t] ?? team.playoffProb;
      return {
        teamId: team.teamId,
        now: team.playoffProb,
        ifHome,
        ifAway,
        nowText: seedOdds(team.playoffProb, team.range, 1, playoffTeams),
        homeText: seedOdds(ifHome, home.seedRange[t] ?? team.range, 1, playoffTeams),
        awayText: seedOdds(ifAway, away.seedRange[t] ?? team.range, 1, playoffTeams),
      };
    })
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
          <div>
            <div className={`${styles.row} ${styles.axis}`} aria-hidden>
              <span />
              <div className={styles.track}>
                {TICKS.map((t) => (
                  <span key={t} className={styles.tickLabel} style={{ left: position(t) }}>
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
                  className={`${styles.row}${row.teamId === focusTeamId ? ` ${styles.focused}` : ''}`}
                  title={label}
                >
                  <TeamLabel teams={teams} teamId={row.teamId} />
                  <div className={styles.track} role="img" aria-label={label}>
                    {TICKS.map((t) => (
                      <span key={t} className={styles.gridline} style={{ left: position(t) }} />
                    ))}
                    <span
                      className={styles.connector}
                      style={{ left: position(lo), width: `${(hi - lo) * 100}%` }}
                    />
                    <span className={styles.nowMark} style={{ left: position(row.now) }} />
                    <span
                      className={`${styles.dot} ${styles.dotAway}`}
                      style={{ left: position(row.ifAway) }}
                    />
                    <span
                      className={`${styles.dot} ${styles.dotHome}`}
                      style={{ left: position(row.ifHome) }}
                    />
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

function zoneClass(seed: number, playoffTeams: number, byes: number): string {
  if (seed <= byes) return styles.zoneBye ?? '';
  return seed <= playoffTeams ? (styles.zoneIn ?? '') : '';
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
      ifHome: home.seedRange[t] ?? team.range,
      ifAway: away.seedRange[t] ?? team.range,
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
  const cutoff = (seed: number) => (seed === playoffTeams + 1 ? ` ${styles.cutoff}` : '');

  return (
    <>
      {changed.length > 0 && (
        <>
          <div className={styles.legend}>
            <span>
              <i className={`${styles.swatch} ${styles.either}`} /> Either result
            </span>
            <span>
              <i className={`${styles.swatch} ${styles.home}`} /> Only if {homeName} wins
            </span>
            <span>
              <i className={`${styles.swatch} ${styles.away}`} /> Only if {awayName} wins
            </span>
          </div>
          <div>
            <div className={`${styles.row} ${styles.axis}`} aria-hidden>
              <span />
              <div className={styles.seedStrip}>
                {seeds.map((seed) => (
                  <span
                    key={seed}
                    className={`${styles.seedLabel} ${zoneClass(seed, playoffTeams, byes)}${cutoff(seed)}`}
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
                  className={`${styles.row}${row.teamId === focusTeamId ? ` ${styles.focused}` : ''}`}
                >
                  <TeamLabel teams={teams} teamId={row.teamId} />
                  <div className={styles.seedStrip} role="img" aria-label={label}>
                    {seeds.map((seed) => {
                      const cell = seedCell(seed, row.ifHome, row.ifAway);
                      return (
                        <span
                          key={seed}
                          className={`${styles.seedSlot} ${styles[cell]}${cutoff(seed)}`}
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
    <article className={styles.card}>
      <header className={styles.cardHead}>
        <h3 className={styles.cardTitle}>
          {matchup.homeName} <span className={styles.vs}>vs</span> {matchup.awayName}
        </h3>
        <span
          className={styles.total}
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
      <SectionHead
        title="Game impacts"
        hint={hintFor(view, result)}
        actions={
          <Segmented label="Show game impact on" options={views} value={view} onChange={setView} />
        }
      />
      {weeks.length === 0 ? (
        <p className={`${text.muted} ${text.empty}`}>No games left to play.</p>
      ) : (
        <div>
          {weeks.map((week, i) => {
            const matchups = result.games
              .filter((g) => g.week === week)
              .sort((a, b) => b.leverage - a.leverage)
              .map((g) => matchupFor(g, teams))
              .filter((m) => m !== null);
            return (
              <details key={week} className={styles.week} open={i === 0}>
                <summary>
                  <h3>Week {week}</h3>
                  <span className={text.hint}>
                    {i === 0 ? 'Up next · ' : ''}
                    {matchups.length} {matchups.length === 1 ? 'game' : 'games'}
                  </span>
                </summary>
                <div className={styles.impacts}>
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
