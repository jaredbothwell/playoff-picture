import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { withLiveWeek, type League } from '../domain/league';
import { displayTeam, type DisplayTeam } from '../ui/names';
import { shellActions, useShell } from './store';

const seasonRoute = getRouteApi('/$leagueId/$season');

export interface SeasonView {
  readonly leagueId: string;
  readonly season: string;
  readonly source: League;
  readonly league: League;
  readonly liveScores: boolean;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly setLiveScores: (on: boolean) => void;
  readonly setMyTeam: (teamId: string | null) => void;
  readonly setFocus: (teamId: string) => void;
}

export function useSeason(): SeasonView {
  const { leagueId, season } = seasonRoute.useParams();
  const { source, liveByDefault } = seasonRoute.useLoaderData();
  const { team } = seasonRoute.useSearch();
  const navigate = seasonRoute.useNavigate();
  const nameMode = useShell((s) => s.nameMode);
  const liveOverride = useShell((s) => s.liveScores[source.id]);
  const myOwnerId = useShell((s) => s.myOwners[leagueId]);

  const liveScores = liveOverride ?? liveByDefault;
  const league = useMemo(() => (liveScores ? withLiveWeek(source) : source), [source, liveScores]);
  const teams = useMemo(
    () => new Map(league.teams.map((t) => [t.id, displayTeam(t, nameMode)])),
    [league, nameMode],
  );
  const exists = (id: string | undefined) => (id !== undefined && teams.has(id) ? id : null);
  const myTeamId = league.teams.find((t) => t.ownerId === myOwnerId)?.id ?? null;
  const focusTeamId = exists(team) ?? myTeamId ?? league.teams[0]?.id ?? null;

  return {
    leagueId,
    season,
    source,
    league,
    liveScores,
    teams,
    myTeamId,
    focusTeamId,
    setLiveScores: (on) => shellActions.setLiveScores(source.id, on),
    setMyTeam: (teamId) =>
      shellActions.setMyOwner(leagueId, league.teams.find((t) => t.id === teamId)?.ownerId ?? null),
    setFocus: (teamId) => {
      void navigate({ search: (prev) => ({ ...prev, team: teamId }), replace: true });
    },
  };
}
