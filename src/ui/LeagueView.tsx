import { memo } from 'react';
import type { NameMode } from '../app/display';
import type { League } from '../domain/league';
import type { MedianOutcome, Outcome, Scenario, SolverSettings } from '../domain/scenario';
import type { TreeState } from '../app/store';
import { PointsMode, ProbabilityModel } from '../domain/scenario';
import type { SolveResult, Timeline } from '../solver/types';
import { BiggestGames } from './BiggestGames';
import { ScheduleGrid } from './ScheduleGrid';
import { AllPlayWeeks, ScheduleStrength } from './ScheduleStrength';
import { StandingsTable } from './StandingsTable';
import { TeamPanel } from './TeamPanel';
import { Toolbar } from './Toolbar';
import { displayTeam } from './names';

interface Props {
  readonly league: League;
  readonly scenario: Scenario;
  readonly settings: SolverSettings;
  readonly result: SolveResult | null;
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
  readonly liveWeek: number | null;
  readonly liveScores: boolean;
  readonly onLiveScores: (on: boolean) => void;
  readonly nameMode: NameMode;
  readonly onNameMode: (mode: NameMode) => void;
}

export const LeagueView = memo(function LeagueView(props: Props) {
  const { league, scenario, settings, result, focusTeamId, myTeamId } = props;
  const displayed = league.teams.map((t) => displayTeam(t, props.nameMode));
  const teams = new Map(displayed.map((t) => [t.id, t]));
  const games = new Map(league.games.map((g) => [g.id, g]));
  const impacts = new Map((result?.games ?? []).map((g) => [g.gameId, g]));
  const focusIndex = result && focusTeamId ? result.teamIds.indexOf(focusTeamId) : -1;
  const summary = result?.teams.find((t) => t.teamId === focusTeamId) ?? null;
  const order = result
    ? result.teams
        .slice()
        .sort((a, b) => a.actualSeed - b.actualSeed)
        .map((t) => t.teamId)
    : league.teams.map((t) => t.id);
  const lockCount =
    Object.keys(scenario.gameLocks).length + Object.keys(scenario.medianLocks).length;

  return (
    <>
      <Toolbar
        settings={settings}
        teams={displayed}
        nameMode={props.nameMode}
        onNameMode={props.onNameMode}
        myTeamId={myTeamId}
        onSettings={props.onSettings}
        onMyTeam={props.onMyTeam}
        liveWeek={props.liveWeek}
        liveScores={props.liveScores}
        onLiveScores={props.onLiveScores}
      />
      {result && result.notes.length > 0 && (
        <ul className="notes">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <div className="workspace">
        <main className="main-pane">
          <section className="pane-section">
            <div className="section-head">
              <h2>Standings</h2>
              <span className="hint">
                Top {league.playoff.teams} make it
                {league.playoff.byes > 0 ? `, top ${league.playoff.byes} get byes` : ''}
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
              <p className="muted empty">Calculating…</p>
            )}
          </section>
          <section className="pane-section">
            <div className="section-head">
              <h2>Remaining schedule</h2>
              <span className="hint">
                Click a game to cycle win, loss, {settings.includeTies ? 'tie, ' : ''}clear.{' '}
                {settings.probabilityModel === ProbabilityModel.CoinFlip
                  ? 'Percents are win chances, 50% for every game.'
                  : "Percents are win chances from each team's scoring this season."}
                <span className="desktop-only"> ★ marks who to root for.</span>
              </span>
              <button
                type="button"
                className="clear-locks"
                hidden={lockCount === 0}
                onClick={props.onClearLocks}
              >
                Clear {lockCount} locked
              </button>
            </div>
            <ScheduleGrid
              league={league}
              teams={teams}
              order={order}
              scenario={scenario}
              impacts={impacts}
              focusTeamId={focusTeamId}
              focusIndex={focusIndex}
              tiesPossible={settings.includeTies}
              onFocus={props.onFocus}
              onLock={props.onLock}
              onMedianLock={props.onMedianLock}
            />
          </section>
          <section className="pane-section">
            <div className="section-head">
              <h2>Strength of schedule</h2>
              <span className="hint">
                SOS is opponents' average points per game. Lower Left SOS means an easier path.
                Click a column to sort.
              </span>
            </div>
            <ScheduleStrength
              league={league}
              teams={teams}
              order={order}
              focusTeamId={focusTeamId}
              coinFlip={settings.probabilityModel === ProbabilityModel.CoinFlip}
              onFocus={props.onFocus}
            />
          </section>
          {result && (
            <section className="pane-section">
              <BiggestGames
                result={result}
                teams={teams}
                focusTeamId={focusTeamId}
                playoffTeams={league.playoff.teams}
                byes={league.playoff.byes}
              />
            </section>
          )}
          <section className="pane-section">
            <div className="section-head">
              <h2>All-play by week</h2>
              <span className="hint">
                Each week's record if a team had played every other team that week.
              </span>
            </div>
            <AllPlayWeeks
              league={league}
              teams={teams}
              order={order}
              focusTeamId={focusTeamId}
              coinFlip={settings.probabilityModel === ProbabilityModel.CoinFlip}
              onFocus={props.onFocus}
            />
          </section>
        </main>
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
});
