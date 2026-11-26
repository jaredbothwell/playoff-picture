import type { Game, League, Team } from '../domain/league';
import { medianKey, MedianOutcome, Outcome, type Scenario } from '../domain/scenario';
import type { GameImpact } from '../solver/types';
import { pct, signedPct } from './format';
import { TeamAvatar } from './TeamAvatar';

interface Props {
  readonly league: League;
  readonly teams: ReadonlyMap<string, Team>;
  readonly order: readonly string[];
  readonly scenario: Scenario;
  readonly impacts: ReadonlyMap<string, GameImpact>;
  readonly focusTeamId: string | null;
  readonly focusIndex: number;
  readonly tiesPossible: boolean;
  readonly onFocus: (teamId: string) => void;
  readonly onLock: (gameId: string, outcome: Outcome | null) => void;
  readonly onMedianLock: (week: number, teamId: string, outcome: MedianOutcome | null) => void;
}

const CellState = { Open: 'open', Win: 'win', Loss: 'loss', Tie: 'tie' } as const;
type CellState = (typeof CellState)[keyof typeof CellState];

function rootingFor(impact: GameImpact | undefined, focusIndex: number): Outcome | null {
  if (!impact || focusIndex < 0) return null;
  const ranked = impact.outcomes
    .filter((o) => o.outcome !== Outcome.Tie)
    .map((o) => ({
      outcome: o.outcome,
      p: o.playoffProb[focusIndex],
      seed: o.expectedSeed[focusIndex],
    }))
    .sort((a, b) => b.p - a.p || a.seed - b.seed);
  const [first, second] = ranked;
  if (!first || !second) return null;
  if (first.p - second.p < 0.0005 && second.seed - first.seed < 0.01) return null;
  return first.outcome;
}

function focusSwing(impact: GameImpact | undefined, focusIndex: number): number {
  if (!impact || focusIndex < 0) return 0;
  const values = impact.outcomes
    .filter((o) => o.outcome !== Outcome.Tie)
    .map((o) => o.playoffProb[focusIndex]);
  return values.length > 1 ? Math.max(...values) - Math.min(...values) : 0;
}

const nextMedian = (current: MedianOutcome | undefined): MedianOutcome | null =>
  current === undefined
    ? MedianOutcome.Win
    : current === MedianOutcome.Win
      ? MedianOutcome.Loss
      : null;

interface CellProps {
  readonly game: Game;
  readonly teamId: string;
  readonly props: Props;
}

function Cell({ game, teamId, props }: CellProps) {
  const { teams, scenario, impacts, focusIndex, onLock, league, onMedianLock } = props;
  const isHome = game.home === teamId;
  const opponentId = isHome ? game.away : game.home;
  const winOutcome = isHome ? Outcome.Home : Outcome.Away;
  const lossOutcome = isHome ? Outcome.Away : Outcome.Home;
  const lock = scenario.gameLocks[game.id];
  const state: CellState =
    lock === winOutcome
      ? CellState.Win
      : lock === lossOutcome
        ? CellState.Loss
        : lock === Outcome.Tie
          ? CellState.Tie
          : CellState.Open;
  const impact = impacts.get(game.id);
  const winProb = impact?.outcomes.find((o) => o.outcome === winOutcome)?.probability ?? null;
  const rootFor = state === CellState.Open && rootingFor(impact, focusIndex) === winOutcome;
  const swing = focusSwing(impact, focusIndex);
  const opponent = teams.get(opponentId);
  const median = scenario.medianLocks[medianKey(game.week, teamId)];

  const next: Readonly<Record<CellState, Outcome | null>> = {
    [CellState.Open]: winOutcome,
    [CellState.Win]: lossOutcome,
    [CellState.Loss]: props.tiesPossible ? Outcome.Tie : null,
    [CellState.Tie]: null,
  };

  const title = [
    `${teams.get(teamId)?.name} vs ${opponent?.name}`,
    winProb !== null ? `Win chance ${pct(winProb)}` : null,
    swing >= 0.001 ? `Swings focused team's odds by ${signedPct(swing).replace('+', '')}%` : null,
    props.tiesPossible
      ? 'Click to cycle: win, loss, tie, clear.'
      : 'Click to cycle: win, loss, clear.',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return (
    <td className={`cell cell-${state}`}>
      <div className="cell-inner">
        <button
          type="button"
          className="cell-btn"
          title={title}
          onClick={() => onLock(game.id, next[state])}
        >
          <span className="cell-mark">
            {state === CellState.Win
              ? 'W'
              : state === CellState.Loss
                ? 'L'
                : state === CellState.Tie
                  ? 'T'
                  : rootFor
                    ? '★'
                    : ''}
          </span>
          <TeamAvatar team={opponent} size={16} />
          <span className="cell-opp">{opponent?.name}</span>
          <span className="cell-prob">
            {state === CellState.Open && winProb !== null ? pct(winProb) : ''}
          </span>
        </button>
        {league.medianGame && (
          <button
            type="button"
            className={`median-btn${median ? ` ${median}` : ''}`}
            title={`Median: ${median ?? 'open'} (click to cycle)`}
            onClick={() => onMedianLock(game.week, teamId, nextMedian(median))}
          >
            M
          </button>
        )}
      </div>
    </td>
  );
}

export function ScheduleGrid(props: Props) {
  const { league, teams, order, focusTeamId, onFocus } = props;
  const weeks: number[] = [];
  for (let w = league.lastFinalWeek + 1; w <= league.lastRegularWeek; w++) weeks.push(w);
  if (weeks.length === 0) return <p className="muted empty">The regular season is complete.</p>;
  const gameFor = (teamId: string, week: number) =>
    league.games.find((g) => g.week === week && (g.home === teamId || g.away === teamId));

  return (
    <div className="table-wrap">
      <table className="schedule">
        <thead>
          <tr>
            <th>Team</th>
            {weeks.map((w) => (
              <th key={w}>Week {w}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {order.map((teamId) => (
            <tr key={teamId} className={teamId === focusTeamId ? 'focused' : ''}>
              <th scope="row">
                <button type="button" className="team-cell" onClick={() => onFocus(teamId)}>
                  <TeamAvatar team={teams.get(teamId)} size={20} />
                  <span className="team-name">{teams.get(teamId)?.name}</span>
                </button>
              </th>
              {weeks.map((week) => {
                const game = gameFor(teamId, week);
                return game ? (
                  <Cell key={week} game={game} teamId={teamId} props={props} />
                ) : (
                  <td key={week} className="cell muted">
                    Bye
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
