import { getRouteApi, Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import styles from './TeamLink.module.css';

const seasonRoute = getRouteApi('/$leagueId/$season');

export function TeamCard({
  teamId,
  children,
}: {
  readonly teamId: string;
  readonly children: ReactNode;
}) {
  const { leagueId, season } = seasonRoute.useParams();
  return (
    <Link
      to="/$leagueId/$season/teams/$teamId"
      params={{ leagueId, season, teamId }}
      className={`${styles.link} ${styles.block}`}
    >
      {children}
    </Link>
  );
}
