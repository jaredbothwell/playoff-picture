import type { MatchupDetail } from '../../analytics/matchup';
import { MatchupStatus } from '../../analytics/matchup';
import { pct } from '../../ui/format';
import type { DisplayTeam } from '../../ui/names';
import { MineTag } from '../../ui/TeamCell';
import { TeamAvatar } from '../../ui/TeamAvatar';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './MatchupHeader.module.css';

interface Props {
  readonly detail: MatchupDetail;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
  readonly maxPoints: { readonly home: number | null; readonly away: number | null };
}

const score = (points: number | null) => (points === null ? '–' : points.toFixed(2));

function upcomingSummary(detail: MatchupDetail, teams: Props['teams']): string | null {
  const chance = detail.homeWinProbability;
  if (detail.status !== MatchupStatus.Upcoming || chance === null) return null;
  const name = (id: string) => teams.get(id)?.name ?? id;
  return `${name(detail.game.home)} ${pct(chance)} · ${name(detail.game.away)} ${pct(1 - chance)} to win`;
}

function Side({
  teamId,
  away,
  loser,
  teams,
  myTeamId,
  wrapTeam,
}: {
  readonly teamId: string;
  readonly away: boolean;
  readonly loser: boolean;
  readonly teams: Props['teams'];
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}) {
  const team = teams.get(teamId);
  return (
    <div
      className={`${styles.side}${away ? ` ${styles.away}` : ''}${loser ? ` ${styles.loser}` : ''}`}
    >
      {wrapTeam(teamId, <TeamAvatar team={team} size={44} />)}
      <div className={styles.names}>
        <div className={styles.name}>
          {wrapTeam(teamId, <span>{team?.name ?? teamId}</span>)}
          {teamId === myTeamId && <MineTag />}
        </div>
        <div className={styles.alt}>{team?.altName}</div>
      </div>
    </div>
  );
}

function MaxPoints({ value }: { readonly value: number | null }) {
  return (
    <span className={styles.max}>{value === null ? '\u00a0' : `Max ${value.toFixed(1)}`}</span>
  );
}

export function MatchupHeader({ detail, teams, myTeamId, wrapTeam, maxPoints }: Props) {
  const { homePoints, awayPoints, game } = detail;
  const decided = homePoints !== null && awayPoints !== null && homePoints !== awayPoints;
  const upcoming = upcomingSummary(detail, teams);
  const homeLoses = decided && homePoints < awayPoints;
  const awayLoses = decided && awayPoints < homePoints;
  return (
    <>
      <div className={styles.head}>
        <Side
          teamId={game.home}
          away={false}
          loser={homeLoses}
          teams={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
        <div className={styles.scores}>
          <div className={`${styles.score} ${styles.homeScore}`}>
            <span className={homeLoses ? styles.dim : undefined}>{score(homePoints)}</span>
            <MaxPoints value={maxPoints.home} />
          </div>
          <span className={styles.dash}>–</span>
          <div className={`${styles.score} ${styles.awayScore}`}>
            <span className={awayLoses ? styles.dim : undefined}>{score(awayPoints)}</span>
            <MaxPoints value={maxPoints.away} />
          </div>
        </div>
        <Side
          teamId={game.away}
          away
          loser={awayLoses}
          teams={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      </div>
      {upcoming && <p className={styles.summary}>{upcoming}</p>}
    </>
  );
}
