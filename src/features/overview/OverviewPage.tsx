import { useMemo } from 'react';
import { matchupContext } from '../../analytics/matchupContext';
import { nextGame } from '../../analytics/nextGame';
import { scheduleStrength } from '../../analytics/schedule';
import { weekRecap } from '../../analytics/scoreboard';
import { standings } from '../../analytics/standings';
import { withLiveWeek } from '../../domain/league';
import { useSeason } from '../../shell/useSeason';
import { MatchupCard, MatchupList } from '../../ui/MatchupCard';
import { useMatchupLink } from '../../shell/useMatchupLink';
import { useTeamLink } from '../../shell/useTeamLink';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import styles from './OverviewPage.module.css';
import { StandingsOverview } from './StandingsOverview';
import { TeamSnapshot } from './TeamSnapshot';

export function OverviewPage() {
  const { league, source, teams, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const matchupLink = useMatchupLink();
  const rows = useMemo(() => standings(league), [league]);
  const schedule = useMemo(
    () => new Map(scheduleStrength(league, false).map((s) => [s.teamId, s])),
    [league],
  );
  const week = source.liveWeek?.week ?? Math.min(league.lastFinalWeek + 1, league.lastRegularWeek);
  const weekGames = useMemo(
    () => weekRecap(source.liveWeek ? withLiveWeek(source).games : league.games, week).games,
    [source, league, week],
  );
  const context = useMemo(() => matchupContext(league), [league]);
  const weekStatus = source.liveWeek
    ? 'Live'
    : weekGames.length > 0 && weekGames.every((g) => g.homePoints !== null)
      ? 'Final'
      : 'Upcoming';
  const mine = rows.find((r) => r.teamId === myTeamId);
  const next = useMemo(
    () => (myTeamId ? nextGame(league, myTeamId, false) : null),
    [league, myTeamId],
  );

  return (
    <Page title="Overview">
      <Section title="Your team">
        {mine ? (
          <TeamSnapshot
            row={mine}
            teamCount={league.teams.length}
            schedule={schedule.get(mine.teamId)}
            next={next}
            teams={teams}
          />
        ) : (
          <p className={`${text.muted} ${styles.prompt}`}>Choose your team in the sidebar.</p>
        )}
      </Section>
      <Section title={`Week ${week}`} hint={weekStatus}>
        {weekGames.length === 0 ? (
          <p className={`${text.muted} ${text.empty}`}>No games this week.</p>
        ) : (
          <MatchupList>
            {weekGames.map((game) => (
              <MatchupCard
                key={game.id}
                game={game}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={wrapTeam}
                matchupLink={matchupLink}
                standing={context.standing}
                homeWinProbability={context.homeWinProbability.get(game.id)}
                live={source.liveWeek !== null}
              />
            ))}
          </MatchupList>
        )}
      </Section>
      <Section title="Standings">
        <StandingsOverview
          rows={rows}
          schedule={schedule}
          teams={teams}
          myTeamId={myTeamId}
          playoffTeams={league.playoff.teams}
          wrapTeam={wrapTeam}
        />
      </Section>
    </Page>
  );
}
