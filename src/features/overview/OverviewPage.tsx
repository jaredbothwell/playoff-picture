import { useMemo } from 'react';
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
  const mine = rows.find((r) => r.teamId === myTeamId);
  const next = useMemo(
    () => (myTeamId ? nextGame(league, myTeamId, false) : null),
    [league, myTeamId],
  );

  return (
    <Page>
      <Section title="Your team" hint={mine ? undefined : 'Pick My team in the sidebar.'}>
        {mine ? (
          <TeamSnapshot
            row={mine}
            teamCount={league.teams.length}
            schedule={schedule.get(mine.teamId)}
            next={next}
            teams={teams}
          />
        ) : (
          <p className={`${text.muted} ${styles.prompt}`}>
            Choose your team in the sidebar to see your standing, streak and next opponent here.
          </p>
        )}
      </Section>
      <Section
        title={source.liveWeek ? `Week ${week} · live` : `Week ${week}`}
        hint={
          source.liveWeek ? 'Scores are live and still changing.' : 'Matchups for the current week.'
        }
      >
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
              />
            ))}
          </MatchupList>
        )}
      </Section>
      <Section
        title="Standings"
        hint={`Top ${league.playoff.teams} make the playoffs. Ties broken by points for.`}
      >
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
