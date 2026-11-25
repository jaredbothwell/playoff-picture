import type { Game, League, Team } from '../domain/league';
import { medianKey, MedianOutcome, Outcome, type Scenario } from '../domain/scenario';
import type { GameImpact } from '../solver/types';
import { pct, signedPct } from './format';
import { TeamAvatar } from './TeamAvatar';

interface Props {
  readonly league: League;
  readonly teams: ReadonlyMap<string, Team>;
  readonly scenario: Scenario;
  readonly impacts: ReadonlyMap<string, GameImpact>;
  readonly focusIndex: number;
  readonly includeTies: boolean;
  readonly onLock: (gameId: string, outcome: Outcome | null) => void;
  readonly onMedianLock: (week: number, teamId: string, outcome: MedianOutcome | null) => void;
}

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

function swing(impact: GameImpact | undefined, focusIndex: number): number | null {
  if (!impact || focusIndex < 0) return null;
  const values = impact.outcomes
    .filter((o) => o.outcome !== Outcome.Tie)
    .map((o) => o.playoffProb[focusIndex]);
  return values.length > 1 ? Math.max(...values) - Math.min(...values) : null;
}

interface SideProps {
  readonly team: Team | undefined;
  readonly probability: number | null;
  readonly locked: boolean;
  readonly dimmed: boolean;
  readonly rooting: boolean;
  readonly onClick: () => void;
}

function Side({ team, probability, locked, dimmed, rooting, onClick }: SideProps) {
  return (
    <button
      type="button"
      className={`side${locked ? ' locked' : ''}${dimmed ? ' dimmed' : ''}`}
      onClick={onClick}
      aria-pressed={locked}
      title={locked ? 'Click to unlock' : `Lock a ${team?.name ?? ''} win`}
    >
      <TeamAvatar team={team} size={20} />
      <span className="side-name">{team?.name}</span>
      {rooting && (
        <span className="root-flag" title="Root for this result">
          ★
        </span>
      )}
      <span className="side-prob">
        {locked ? 'W' : probability !== null ? pct(probability) : ''}
      </span>
    </button>
  );
}

function GameCard({ game, props }: { readonly game: Game; readonly props: Props }) {
  const { teams, scenario, impacts, focusIndex, includeTies, onLock } = props;
  const lock = scenario.gameLocks[game.id] ?? null;
  const impact = impacts.get(game.id);
  const probOf = (o: Outcome) => impact?.outcomes.find((x) => x.outcome === o)?.probability ?? null;
  const rooting = lock ? null : rootingFor(impact, focusIndex);
  const focusSwing = lock ? null : swing(impact, focusIndex);
  const toggle = (o: Outcome) => onLock(game.id, lock === o ? null : o);
  return (
    <div className={`game-card${lock ? ' is-locked' : ''}`}>
      <Side
        team={teams.get(game.home)}
        probability={probOf(Outcome.Home)}
        locked={lock === Outcome.Home}
        dimmed={lock !== null && lock !== Outcome.Home}
        rooting={rooting === Outcome.Home}
        onClick={() => toggle(Outcome.Home)}
      />
      <Side
        team={teams.get(game.away)}
        probability={probOf(Outcome.Away)}
        locked={lock === Outcome.Away}
        dimmed={lock !== null && lock !== Outcome.Away}
        rooting={rooting === Outcome.Away}
        onClick={() => toggle(Outcome.Away)}
      />
      <div className="game-foot">
        <button
          type="button"
          className={`tie-btn${lock === Outcome.Tie ? ' active' : ''}`}
          onClick={() => toggle(Outcome.Tie)}
          title={includeTies ? 'Lock a tie' : 'Lock a tie (ties are otherwise ignored)'}
        >
          Tie
        </button>
        {impact && (
          <span className="leverage" title="League-wide swing in playoff spots">
            <span className="leverage-bar">
              <span style={{ width: `${Math.min(impact.leverage, 1) * 100}%` }} />
            </span>
            {impact.leverage.toFixed(2)}
          </span>
        )}
        {focusSwing !== null && focusSwing >= 0.001 && (
          <span className="focus-swing" title="Swing in focused team's playoff odds">
            ±{signedPct(focusSwing).replace('+', '')}
          </span>
        )}
      </div>
    </div>
  );
}

function MedianRow({ week, props }: { readonly week: number; readonly props: Props }) {
  const { league, teams, scenario, onMedianLock } = props;
  const playing = [
    ...new Set(league.games.filter((g) => g.week === week).flatMap((g) => [g.home, g.away])),
  ];
  const next = (current: MedianOutcome | undefined): MedianOutcome | null =>
    current === undefined
      ? MedianOutcome.Win
      : current === MedianOutcome.Win
        ? MedianOutcome.Loss
        : null;
  return (
    <div className="median-row">
      <span className="median-label">Median</span>
      {playing.map((id) => {
        const current = scenario.medianLocks[medianKey(week, id)];
        return (
          <button
            key={id}
            type="button"
            className={`median-chip${current ? ` ${current}` : ''}`}
            onClick={() => onMedianLock(week, id, next(current))}
            title={`${teams.get(id)?.name}: ${current ?? 'open'}`}
          >
            <TeamAvatar team={teams.get(id)} size={16} />
            {current === MedianOutcome.Win ? 'W' : current === MedianOutcome.Loss ? 'L' : '·'}
          </button>
        );
      })}
    </div>
  );
}

export function MatchupBoard(props: Props) {
  const { league } = props;
  const weeks: number[] = [];
  for (let w = league.lastFinalWeek + 1; w <= league.lastRegularWeek; w++) weeks.push(w);
  if (weeks.length === 0) {
    return <p className="muted">The regular season is complete.</p>;
  }
  return (
    <div className="board">
      {weeks.map((week) => (
        <div className="board-week" key={week}>
          <h3>Week {week}</h3>
          {league.games
            .filter((g) => g.week === week)
            .map((g) => (
              <GameCard key={g.id} game={g} props={props} />
            ))}
          {league.medianGame && <MedianRow week={week} props={props} />}
        </div>
      ))}
    </div>
  );
}
