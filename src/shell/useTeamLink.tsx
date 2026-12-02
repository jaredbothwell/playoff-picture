import { getRouteApi, Link } from '@tanstack/react-router';
import type { WrapTeam } from '../ui/wrapTeam';
import styles from './TeamLink.module.css';

const seasonRoute = getRouteApi('/$leagueId/$season');

export function useTeamLink(): WrapTeam {
  const { leagueId, season } = seasonRoute.useParams();
  return (teamId, node) => (
    <Link
      to="/$leagueId/$season/teams/$teamId"
      params={{ leagueId, season, teamId }}
      className={styles.link}
    >
      {node}
    </Link>
  );
}
