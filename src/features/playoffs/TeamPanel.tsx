import type { Game, League } from '../../domain/league';
import { ordinal, pct, signedPct, teamName } from '../../ui/format';
import { Badge } from '../../ui/Badge';
import { MineTag } from '../../ui/TeamCell';
import { TeamAvatar } from '../../ui/TeamAvatar';
import type { DisplayTeam } from '../../ui/names';
import text from '../../ui/text.module.css';
import { ClinchTree } from './ClinchTree';
import {
  lockedNote,
  outcomeText,
  recordText,
  seedOdds,
  seedShare,
  seedSpan,
  statusLabel,
  statusTone,
} from './format';
import { Outcome } from './scenario';
import type { SeedRange, SolveResult, Timeline, TeamSummary } from './solver/types';
import type { TreeState } from './store';
import styles from './TeamPanel.module.css';
import { TimelineChart } from './TimelineChart';

interface Props {
  readonly league: League;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly games: ReadonlyMap<string, Game>;
  readonly result: SolveResult;
  readonly summary: TeamSummary;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
  readonly maxWeeklyScore: number | null;
  readonly isMine: boolean;
}

function pathText(range: SeedRange | null, playoffTeams: number, remaining: number): string {
  if (!range) return remaining > 0 ? 'Remaining games are locked' : 'No games left';
  const where =
    range.worst <= playoffTeams
      ? 'clinches a spot'
      : range.best > playoffTeams
        ? 'still eliminated'
        : 'still needs help';
  return `${seedSpan(range.best, range.worst)}, ${where}`;
}

function Section({
  title,
  hint,
  children,
}: {
  readonly title: string;
  readonly hint?: string | undefined;
  readonly children: React.ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h3>
        {title}
        {hint && <span className={text.hint}>{hint}</span>}
      </h3>
      {children}
    </section>
  );
}

function SeedDistribution({
  summary,
  league,
}: {
  readonly summary: TeamSummary;
  readonly league: League;
}) {
  const peak = Math.max(...summary.seedProbabilities, 0.0001);
  return (
    <div className={styles.dist}>
      {summary.seedProbabilities.map((p, i) => {
        const seed = i + 1;
        const zone =
          seed <= league.playoff.byes ? 'bye' : seed <= league.playoff.teams ? 'in' : 'out';
        const possible = seed >= summary.range.best && seed <= summary.range.worst;
        return (
          <div
            key={seed}
            className={`${styles.distCol}${possible ? '' : ` ${styles.impossible}`}`}
            title={`${ordinal(seed)}: ${seedOdds(p, summary.range, seed, seed)}`}
          >
            <span className={styles.distValue}>
              {p >= 0.005 ? seedShare(p, summary.range, seed) : possible ? '·' : ''}
            </span>
            <span className={styles.distTrack}>
              <span
                className={`${styles.distBar} ${styles[zone]}`}
                style={{ height: `${(p / peak) * 100}%` }}
              />
            </span>
            <span className={styles.distSeed}>{seed}</span>
          </div>
        );
      })}
    </div>
  );
}

interface RootingRow {
  readonly gameId: string;
  readonly outcome: Outcome;
  readonly delta: number;
  readonly seedDelta: number;
}

function rootingRows({ result, summary }: Props): RootingRow[] {
  const index = result.teamIds.indexOf(summary.teamId);
  const nextWeek = Math.min(...result.games.map((g) => g.week));
  return result.games
    .filter((g) => g.week === nextWeek)
    .flatMap((g) => {
      const options = g.outcomes
        .filter((o) => o.outcome !== Outcome.Tie)
        .flatMap((o) => {
          const p = o.playoffProb[index];
          const seed = o.expectedSeed[index];
          return p === undefined || seed === undefined ? [] : [{ outcome: o.outcome, p, seed }];
        })
        .sort((a, b) => b.p - a.p || a.seed - b.seed);
      const best = options[0];
      const worst = options[options.length - 1];
      if (!best || !worst) return [];
      const delta = best.p - worst.p;
      const seedDelta = worst.seed - best.seed;
      if (delta < 0.0005 && seedDelta < 0.01) return [];
      return [{ gameId: g.gameId, outcome: best.outcome, delta, seedDelta }];
    })
    .sort((a, b) => b.delta - a.delta || b.seedDelta - a.seedDelta);
}

function RootingGuide({
  rows,
  props,
}: {
  readonly rows: readonly RootingRow[];
  readonly props: Props;
}) {
  return (
    <ul className={styles.rooting}>
      {rows.map(({ gameId, outcome, delta, seedDelta }) => {
        const game = props.games.get(gameId);
        return (
          <li key={gameId}>
            <span>{game ? outcomeText(props.teams, game, outcome) : gameId}</span>
            <span className={styles.rootingDelta}>
              <strong>{signedPct(delta)}%</strong>
              <span className={text.muted}> odds, {seedDelta.toFixed(2)} seeds</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function PointsRace({ props }: { readonly props: Props }) {
  const { result, summary, teams, maxWeeklyScore, league } = props;
  const myWins = summary.record.wins + summary.record.ties / 2;
  const reach = summary.remainingGames * (league.medianGame ? 2 : 1);
  const rivals = result.teams
    .filter((t) => t.teamId !== summary.teamId)
    .filter((t) => Math.abs(t.record.wins + t.record.ties / 2 - myWins) <= reach)
    .map((t) => ({ team: t, gap: t.record.pointsFor - summary.record.pointsFor }))
    .sort((a, b) => b.gap - a.gap);
  if (rivals.length === 0) return <p className={text.muted}>No teams within reach on record.</p>;
  return (
    <table className={styles.mini}>
      <thead>
        <tr>
          <th>Rival</th>
          <th className={styles.num}>Record</th>
          <th className={styles.num}>PF gap</th>
          <th className={styles.num}>Per week</th>
        </tr>
      </thead>
      <tbody>
        {rivals.map(({ team, gap }) => {
          const perWeek = summary.remainingGames > 0 ? gap / summary.remainingGames : 0;
          const unreachable =
            gap > 0 && maxWeeklyScore !== null && gap > maxWeeklyScore * summary.remainingGames;
          return (
            <tr key={team.teamId}>
              <td>{teamName(teams, team.teamId)}</td>
              <td className={styles.num}>{recordText(team.record)}</td>
              <td className={`${styles.num} ${gap > 0 ? styles.neg : styles.pos}`}>
                {gap > 0 ? `−${gap.toFixed(1)}` : `+${(-gap).toFixed(1)}`}
              </td>
              <td className={`${styles.num} ${text.muted}`}>
                {unreachable ? 'out of reach' : gap > 0 ? `+${perWeek.toFixed(1)}/wk` : 'ahead'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function RoundOne({ props }: { readonly props: Props }) {
  const { summary, teams, league } = props;
  const top = summary.roundOne.slice(0, 5);
  return (
    <div className={styles.roundOne}>
      <p>
        First-round bye:{' '}
        <strong>{seedOdds(summary.byeProb, summary.range, 1, league.playoff.byes)}</strong>
      </p>
      {top.length > 0 ? (
        <ul>
          {top.map((o) => (
            <li key={o.teamId}>
              <TeamAvatar team={teams.get(o.teamId)} size={18} />
              <span>{teamName(teams, o.teamId)}</span>
              <span className={text.muted}>{pct(o.probability)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={text.muted}>
          No wild-card matchup possible{league.playoff.byes > 0 ? ' outside a bye' : ''}.
        </p>
      )}
    </div>
  );
}

export function TeamPanel(props: Props) {
  const { summary, league, teams, timeline, timelineRunning, tree, result, games, isMine } = props;
  const team = teams.get(summary.teamId);
  const points = timeline?.points[summary.teamId] ?? [];
  const rooting = rootingRows(props);
  return (
    <aside className={styles.panel}>
      <header className={styles.head}>
        <TeamAvatar team={team} size={44} />
        <div className={styles.headText}>
          <h2>
            {team?.name}
            {isMine && <MineTag />}
          </h2>
          <p className={text.muted}>{team?.altName}</p>
          <p className={styles.meta}>
            <span
              className={summary.lockedResults > 0 ? styles.lockedRecord : undefined}
              title={lockedNote(summary.lockedResults)}
            >
              {recordText(summary.record)}
            </span>
            <span>{summary.record.pointsFor.toFixed(1)} PF</span>
            <span>{ordinal(summary.currentSeed)} in standings now</span>
          </p>
        </div>
        <Badge tone={statusTone[summary.status]}>{statusLabel[summary.status]}</Badge>
      </header>

      <div className={styles.kpis}>
        <div>
          <span className={styles.kpiValue}>
            {seedOdds(summary.playoffProb, summary.range, 1, league.playoff.teams)}
          </span>
          <span className={styles.kpiLabel}>Playoffs</span>
        </div>
        <div>
          <span className={styles.kpiValue}>
            {seedOdds(summary.byeProb, summary.range, 1, league.playoff.byes)}
          </span>
          <span className={styles.kpiLabel}>Bye</span>
        </div>
        <div>
          <span className={styles.kpiValue}>{summary.expectedSeed.toFixed(2)}</span>
          <span className={styles.kpiLabel}>Avg seed</span>
        </div>
        <div>
          <span className={styles.kpiValue}>
            {seedSpan(summary.range.best, summary.range.worst)}
            {!summary.range.exact && '*'}
          </span>
          <span className={styles.kpiLabel}>Possible</span>
        </div>
      </div>

      <Section title="Seed odds" hint="% by final seed">
        <SeedDistribution summary={summary} league={league} />
      </Section>

      <Section title="Paths">
        <dl className={styles.paths}>
          <dt>Wins out</dt>
          <dd>{pathText(summary.winOut, league.playoff.teams, summary.remainingGames)}</dd>
          <dt>Loses out</dt>
          <dd>{pathText(summary.loseOut, league.playoff.teams, summary.remainingGames)}</dd>
        </dl>
      </Section>

      <Section title="Season timeline" hint={timelineRunning ? 'updating…' : undefined}>
        <TimelineChart
          points={points}
          teamCount={league.teams.length}
          playoffTeams={league.playoff.teams}
          byes={league.playoff.byes}
        />
      </Section>

      {rooting.length > 0 && (
        <Section title="Rooting guide" hint="Next week, biggest swing first">
          <RootingGuide rows={rooting} props={props} />
        </Section>
      )}

      <Section title="Clinching scenarios">
        {result.clinchTreeAvailable ? (
          tree.kind === 'ready' && tree.teamId === summary.teamId && tree.node ? (
            <ClinchTree
              key={summary.teamId}
              node={tree.node}
              teamId={summary.teamId}
              teams={teams}
              games={games}
            />
          ) : (
            <p className={text.muted}>Calculating scenarios…</p>
          )
        ) : (
          <p className={text.muted}>
            Too many open games to list exact scenarios; lock some games to see them.
          </p>
        )}
      </Section>

      <Section title="Points race" hint="teams within reach on record">
        <PointsRace props={props} />
      </Section>

      <Section title="Likely first-round opponent">
        <RoundOne props={props} />
      </Section>
    </aside>
  );
}
