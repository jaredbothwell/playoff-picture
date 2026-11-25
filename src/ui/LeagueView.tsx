import type { League } from '../domain/league';
import type { MedianOutcome, Outcome, Scenario, SolverSettings } from '../domain/scenario';
import type { SolveState, TreeState } from '../app/store';
import { PointsMode } from '../domain/scenario';
import type { SolveResult, Timeline } from '../solver/types';
import { LeverageList } from './LeverageList';
import { MatchupBoard } from './MatchupBoard';
import { StandingsTable } from './StandingsTable';
import { TeamPanel } from './TeamPanel';
import { Toolbar } from './Toolbar';
import { displayTeam, type NameMode } from './names';

interface Props {
  readonly league: League;
  readonly scenario: Scenario;
  readonly settings: SolverSettings;
  readonly result: SolveResult | null;
  readonly solve: SolveState;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly onFocus: (teamId: string) => void;
  readonly onMyTeam: (teamId: string | null) => void;
  readonly onSettings: (patch: Partial<SolverSettings>) => void;
  readonly onLock: (gameId: string, outcome: Outcome | null) => void;
  readonly onMedianLock: (week: number, teamId: string, outcome: MedianOutcome | null) => void;
  readonly onClearLocks: () => void;
  readonly nameMode: NameMode;
  readonly onNameMode: (mode: NameMode) => void;
}

export function LeagueView(props: Props) {
  const { league, scenario, settings, result, focusTeamId, myTeamId } = props;
  const displayed = league.teams.map((t) => displayTeam(t, props.nameMode));
  const teams = new Map(displayed.map((t) => [t.id, t]));
  const games = new Map(league.games.map((g) => [g.id, g]));
  const impacts = new Map((result?.games ?? []).map((g) => [g.gameId, g]));
  const focusIndex = result && focusTeamId ? result.teamIds.indexOf(focusTeamId) : -1;
  const summary = result?.teams.find((t) => t.teamId === focusTeamId) ?? null;
  const lockCount =
    Object.keys(scenario.gameLocks).length + Object.keys(scenario.medianLocks).length;
  const stale = props.solve.kind === 'running';

  return (
    <>
      <Toolbar
        settings={settings}
        result={result}
        solve={props.solve}
        teams={displayed}
        nameMode={props.nameMode}
        onNameMode={props.onNameMode}
        myTeamId={myTeamId}
        lockCount={lockCount}
        onSettings={props.onSettings}
        onMyTeam={props.onMyTeam}
        onClearLocks={props.onClearLocks}
      />
      {result && result.notes.length > 0 && (
        <ul className="notes">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <div className={`layout${stale ? ' stale' : ''}`}>
        <div className="main-col">
          <section className="card">
            <div className="card-head">
              <h2>Standings &amp; outlook</h2>
              <span className="hint">
                Top {league.playoff.teams} make it
                {league.playoff.byes > 0 ? `, top ${league.playoff.byes} get byes` : ''}. Click a
                team to focus.
              </span>
            </div>
            {result ? (
              <StandingsTable
                result={result}
                teams={teams}
                playoffTeams={league.playoff.teams}
                byes={league.playoff.byes}
                myTeamId={myTeamId}
                focusTeamId={focusTeamId}
                onFocus={props.onFocus}
              />
            ) : (
              <p className="muted pad">Solving…</p>
            )}
          </section>
          <section className="card">
            <div className="card-head">
              <h2>Remaining schedule</h2>
              <span className="hint">
                Click a team to lock a win; click again to unlock. ★ = root for this, given your
                focused team.
              </span>
            </div>
            <MatchupBoard
              league={league}
              teams={teams}
              scenario={scenario}
              impacts={impacts}
              focusIndex={focusIndex}
              includeTies={settings.includeTies}
              onLock={props.onLock}
              onMedianLock={props.onMedianLock}
            />
          </section>
          {result && (
            <section className="card">
              <div className="card-head">
                <h2>Biggest games</h2>
                <span className="hint">Expected playoff spots that change hands</span>
              </div>
              <LeverageList impacts={result.games} teams={teams} games={games} />
            </section>
          )}
        </div>
        {result && summary && (
          <TeamPanel
            league={league}
            teams={teams}
            games={games}
            result={result}
            summary={summary}
            timeline={props.timeline}
            timelineRunning={props.timelineRunning}
            tree={props.tree}
            maxWeeklyScore={
              settings.pointsMode === PointsMode.Bounded ? settings.maxWeeklyScore : null
            }
            isMine={summary.teamId === myTeamId}
          />
        )}
      </div>
    </>
  );
}
