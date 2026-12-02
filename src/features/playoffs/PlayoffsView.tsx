import { memo } from 'react';
import type { League } from '../../domain/league';
import { Section, SectionBody } from '../../ui/Section';
import type { DisplayTeam } from '../../ui/names';
import text from '../../ui/text.module.css';
import { BiggestGames } from './BiggestGames';
import {
  PointsMode,
  ProbabilityModel,
  type MedianOutcome,
  type Outcome,
  type Scenario,
  type SolverSettings,
} from './scenario';
import { ScheduleGrid } from './ScheduleGrid';
import { StandingsTable } from './StandingsTable';
import type { SolveResult, Timeline } from './solver/types';
import type { TreeState } from './store';
import { TeamPanel } from './TeamPanel';
import styles from './PlayoffsView.module.css';

interface Props {
  readonly league: League;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly scenario: Scenario;
  readonly settings: SolverSettings;
  readonly result: SolveResult | null;
  readonly timeline: Timeline | null;
  readonly timelineRunning: boolean;
  readonly tree: TreeState;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly onFocus: (teamId: string) => void;
  readonly onLock: (gameId: string, outcome: Outcome | null) => void;
  readonly onMedianLock: (week: number, teamId: string, outcome: MedianOutcome | null) => void;
  readonly onClearLocks: () => void;
}

export const PlayoffsView = memo(function PlayoffsView(props: Props) {
  const { league, teams, scenario, settings, result, focusTeamId, myTeamId } = props;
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
      {result && result.notes.length > 0 && (
        <ul className={styles.notes}>
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <div className={styles.workspace}>
        <main className={styles.main}>
          <Section
            title="Standings"
            hint={`Top ${league.playoff.teams} make it${
              league.playoff.byes > 0 ? `, top ${league.playoff.byes} get byes` : ''
            }`}
          >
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
              <p className={`${text.muted} ${text.empty}`}>Calculating…</p>
            )}
          </Section>
          <Section
            title="Remaining schedule"
            hint={
              <>
                Click a game to cycle win, loss, {settings.includeTies ? 'tie, ' : ''}clear.{' '}
                {settings.probabilityModel === ProbabilityModel.CoinFlip
                  ? 'Percents are win chances, 50% for every game.'
                  : "Percents are win chances from each team's scoring this season."}
                <span className={text.desktopOnly}> ★ marks who to root for.</span>
              </>
            }
            actions={
              <button
                type="button"
                className={styles.clearLocks}
                hidden={lockCount === 0}
                onClick={props.onClearLocks}
              >
                Clear {lockCount} locked
              </button>
            }
          >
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
          </Section>
          {result && (
            <SectionBody>
              <BiggestGames
                result={result}
                teams={teams}
                focusTeamId={focusTeamId}
                playoffTeams={league.playoff.teams}
                byes={league.playoff.byes}
              />
            </SectionBody>
          )}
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
