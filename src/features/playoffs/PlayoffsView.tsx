import { memo, useMemo } from 'react';
import { biggestLoser, bracketRounds, ConsolationMode, podium } from '../../analytics/bracket';
import type { League } from '../../domain/league';
import { Section, SectionBody } from '../../ui/Section';
import type { DisplayTeam } from '../../ui/names';
import { Segmented } from '../../ui/Segmented';
import type { MatchupLink, WrapTeam } from '../../ui/wrapTeam';
import text from '../../ui/text.module.css';
import { BiggestGames } from './BiggestGames';
import { BracketTree } from './bracket/BracketTree';
import { Podium } from './bracket/Podium';
import {
  PointsMode,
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
  readonly wrapTeam: WrapTeam;
  readonly matchupLink: MatchupLink;
  readonly consolationMode: ConsolationMode;
  readonly onConsolationMode: (mode: ConsolationMode) => void;
}

const consolationModes: readonly { value: ConsolationMode; label: string }[] = [
  { value: ConsolationMode.Consolation, label: 'Consolation' },
  { value: ConsolationMode.ToiletBowl, label: 'Toilet bowl' },
];

export const PlayoffsView = memo(function PlayoffsView(props: Props) {
  const { league, teams, scenario, settings, result, focusTeamId, myTeamId } = props;
  const { winners, consolation } = league.brackets;
  const winnerRounds = useMemo(() => bracketRounds(league, winners), [league, winners]);
  const consolationRounds = useMemo(
    () => bracketRounds(league, consolation, { consolation: true, mode: props.consolationMode }),
    [league, consolation, props.consolationMode],
  );
  const results = useMemo(() => podium(winners), [winners]);
  const toiletBowl = props.consolationMode === ConsolationMode.ToiletBowl;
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
          <Section title="Standings">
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
          {winnerRounds.length > 0 && (
            <Section title="Playoff bracket">
              <Podium
                places={[
                  { label: 'Champion', teamId: results.champion, emphasis: true },
                  { label: 'Runner-up', teamId: results.runnerUp, emphasis: false },
                  { label: 'Third place', teamId: results.third, emphasis: false },
                ]}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={props.wrapTeam}
              />
              <BracketTree
                rounds={winnerRounds}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={props.wrapTeam}
                matchupLink={props.matchupLink}
              />
            </Section>
          )}
          {consolationRounds.length > 0 && (
            <Section
              title={toiletBowl ? 'Toilet bowl' : 'Consolation bracket'}
              actions={
                <Segmented
                  label="Consolation format"
                  options={consolationModes}
                  value={props.consolationMode}
                  onChange={props.onConsolationMode}
                />
              }
            >
              {toiletBowl && (
                <Podium
                  places={[
                    {
                      label: 'Biggest loser',
                      teamId: biggestLoser(consolationRounds),
                      emphasis: true,
                    },
                  ]}
                  teams={teams}
                  myTeamId={myTeamId}
                  wrapTeam={props.wrapTeam}
                />
              )}
              <BracketTree
                rounds={consolationRounds}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={props.wrapTeam}
                matchupLink={props.matchupLink}
              />
            </Section>
          )}
          <Section
            title="Remaining schedule"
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
