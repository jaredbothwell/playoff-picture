import type { League, LeagueSeason } from '../domain/league';

export interface LeagueProvider {
  readonly id: League['provider'];
  readonly label: string;
  load(leagueId: string, signal?: AbortSignal): Promise<League>;
  seasons(leagueId: string, signal?: AbortSignal): Promise<LeagueSeason[]>;
}
