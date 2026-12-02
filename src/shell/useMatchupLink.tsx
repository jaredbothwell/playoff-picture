import { getRouteApi, Link } from '@tanstack/react-router';
import type { MatchupLink } from '../ui/wrapTeam';

const seasonRoute = getRouteApi('/$leagueId/$season');

export function useMatchupLink(): MatchupLink {
  const { leagueId, season } = seasonRoute.useParams();
  return (gameId, content, className) => (
    <Link
      to="/$leagueId/$season/matchups/$gameId"
      params={{ leagueId, season, gameId }}
      className={className}
    >
      {content}
    </Link>
  );
}
