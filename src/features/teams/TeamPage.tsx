import { getRouteApi, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { scheduleStrength } from '../../analytics/schedule';
import { StreakKind, standings } from '../../analytics/standings';
import { teamSeason } from '../../analytics/teamSeason';
import { useSeason } from '../../shell/useSeason';
import { useMatchupLink } from '../../shell/useMatchupLink';
import { useTeamLink } from '../../shell/useTeamLink';
import { Page } from '../../ui/Page';
import { Section, SectionBody } from '../../ui/Section';
import { Stat, StatGrid } from '../../ui/StatGrid';
import { StatTone } from '../../ui/statTone';
import { MineTag } from '../../ui/TeamCell';
import { TeamAvatar } from '../../ui/TeamAvatar';
import text from '../../ui/text.module.css';
import { GameLog } from './GameLog';
import { Roster } from './Roster';
import { ScoreChart } from './ScoreChart';
import styles from './TeamPage.module.css';

const route = getRouteApi('/$leagueId/$season/teams/$teamId');

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;
const record = (r: { wins: number; losses: number; ties: number }) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

export function TeamPage() {
  const { leagueId, season, teamId } = route.useParams();
  const players = route.useLoaderData();
  const { league, teams, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const matchupLink = useMatchupLink();
  const team = teams.get(teamId);
  const row = useMemo(() => standings(league).find((r) => r.teamId === teamId), [league, teamId]);
  const schedule = useMemo(
    () => scheduleStrength(league, false).find((s) => s.teamId === teamId),
    [league, teamId],
  );
  const detail = useMemo(() => teamSeason(league, teamId, false), [league, teamId]);

  if (!team || !row || !detail) {
    return (
      <Page key={teamId} title="Team">
        <p className={`${text.muted} ${text.empty}`}>That team isn't in this season.</p>
      </Page>
    );
  }
  const gamesPlayed = detail.weekly.length;
  const luck = schedule?.luck ?? 0;

  return (
    <Page
      key={teamId}
      title="Team"
      actions={
        <Link className={styles.back} to="/$leagueId/$season/teams" params={{ leagueId, season }}>
          ‹ All teams
        </Link>
      }
    >
      <SectionBody>
        <div className={styles.identity}>
          <TeamAvatar team={team} size={48} />
          <div className={styles.names}>
            <h2>
              {team.name}
              {teamId === myTeamId && <MineTag />}
            </h2>
            <p>{team.altName}</p>
          </div>
        </div>
        <StatGrid>
          <Stat label="Standing" value={`${row.rank} of ${league.teams.length}`} />
          <Stat label="Record" value={record(row)} />
          <Stat
            label="Points for"
            value={row.pointsFor.toFixed(1)}
            detail={
              detail.pointsPerGame === null
                ? undefined
                : `${detail.pointsPerGame.toFixed(1)} per game`
            }
          />
          <Stat
            label="Points against"
            value={row.pointsAgainst.toFixed(1)}
            detail={
              gamesPlayed > 0
                ? `${(row.pointsAgainst / gamesPlayed).toFixed(1)} per game`
                : undefined
            }
          />
          <Stat
            label="Streak"
            value={row.streak ? `${row.streak.kind}${row.streak.length}` : '–'}
            tone={
              row.streak?.kind === StreakKind.Win
                ? StatTone.Good
                : row.streak
                  ? StatTone.Bad
                  : undefined
            }
          />
          {schedule && <Stat label="All-play" value={record(schedule.allPlay)} />}
          {schedule && (
            <Stat
              label="Luck"
              value={signed(luck)}
              detail="Wins above all-play"
              tone={luck >= 0.5 ? StatTone.Good : luck <= -0.5 ? StatTone.Bad : undefined}
            />
          )}
          {detail.stdDev !== null && (
            <Stat
              label="Consistency"
              value={`±${detail.stdDev.toFixed(1)}`}
              detail="Std dev of scores"
            />
          )}
          {detail.best && (
            <Stat
              label="Best week"
              value={detail.best.points.toFixed(1)}
              detail={`Week ${detail.best.week}`}
            />
          )}
          {detail.worst && (
            <Stat
              label="Worst week"
              value={detail.worst.points.toFixed(1)}
              detail={`Week ${detail.worst.week}`}
            />
          )}
        </StatGrid>
      </SectionBody>
      <Section title="Roster">
        <Roster league={league} teamId={teamId} players={players} />
      </Section>
      <Section title="Points by week">
        {detail.weekly.length > 0 ? (
          <ScoreChart points={detail.weekly} />
        ) : (
          <p className={`${text.muted} ${text.empty}`}>No games played yet.</p>
        )}
      </Section>
      <Section title="Game log">
        <GameLog
          games={detail.games}
          weekly={detail.weekly}
          teams={teams}
          wrapTeam={wrapTeam}
          matchupLink={matchupLink}
        />
      </Section>
    </Page>
  );
}
