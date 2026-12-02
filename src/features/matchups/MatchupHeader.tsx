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

const AVATAR_SIZE = 48;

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
  points,
  max,
  teams,
  myTeamId,
  wrapTeam,
}: {
  readonly teamId: string;
  readonly away: boolean;
  readonly loser: boolean;
  readonly points: number | null;
  readonly max: number | null;
  readonly teams: Props['teams'];
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}) {
  const team = teams.get(teamId);
  return (
    <div
      className={`${styles.side}${away ? ` ${styles.away}` : ''}${loser ? ` ${styles.loser}` : ''}`}
    >
      <div className={styles.top}>
        {wrapTeam(teamId, <TeamAvatar team={team} size={AVATAR_SIZE} />)}
        <div className={styles.score}>
          <span className={styles.points}>{score(points)}</span>
          {max !== null && <span className={styles.max}>{max.toFixed(1)}</span>}
        </div>
      </div>
      <div className={styles.name}>
        {wrapTeam(teamId, <span>{team?.name ?? teamId}</span>)}
        {teamId === myTeamId && <MineTag />}
      </div>
    </div>
  );
}

export function MatchupHeader({ detail, teams, myTeamId, wrapTeam, maxPoints }: Props) {
  const { homePoints, awayPoints, game } = detail;
  const decided = homePoints !== null && awayPoints !== null && homePoints !== awayPoints;
  const upcoming = upcomingSummary(detail, teams);
  const homeLoses = decided && homePoints < awayPoints;
  const awayLoses = decided && awayPoints < homePoints;
  const shared = { teams, myTeamId, wrapTeam };
  return (
    <>
      <div className={styles.head}>
        <Side
          {...shared}
          teamId={game.home}
          away={false}
          loser={homeLoses}
          points={homePoints}
          max={maxPoints.home}
        />
        <Side
          {...shared}
          teamId={game.away}
          away
          loser={awayLoses}
          points={awayPoints}
          max={maxPoints.away}
        />
      </div>
      {upcoming && <p className={styles.summary}>{upcoming}</p>}
    </>
  );
}
