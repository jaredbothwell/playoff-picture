import type { League, LeagueSeason } from '../../domain/league';
import type { LeagueProvider } from '../provider';
import { num, optStr, record, str } from '../guards';
import { adaptSleeper } from './adapter';

const BASE = 'https://api.sleeper.app/v1';
const MAX_SEASONS = 30;

async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, { signal: signal ?? null });
  if (!res.ok) throw new Error(`Sleeper request failed (${res.status}) for ${path}`);
  const body: unknown = await res.json();
  if (body === null) throw new Error(`League not found (${path})`);
  return body;
}

export const sleeperProvider: LeagueProvider = {
  id: 'sleeper',
  label: 'Sleeper',
  async load(leagueId: string, signal?: AbortSignal): Promise<League> {
    const id = leagueId.trim();
    if (!/^\d+$/.test(id)) throw new Error('Sleeper league IDs are numbers');
    const [league, rosters, users] = await Promise.all([
      getJson(`/league/${id}`, signal),
      getJson(`/league/${id}/rosters`, signal),
      getJson(`/league/${id}/users`, signal),
    ]);
    const settings = record(record(league, 'league')['settings'], 'league.settings');
    const firstWeek = typeof settings['start_week'] === 'number' ? settings['start_week'] : 1;
    const lastWeek = num(settings['playoff_week_start'], 'playoff_week_start') - 1;
    const weeks = Array.from({ length: lastWeek - firstWeek + 1 }, (_, i) => firstWeek + i);
    const matchupLists = await Promise.all(
      weeks.map((w) => getJson(`/league/${id}/matchups/${w}`, signal)),
    );
    const matchups = new Map(weeks.map((w, i) => [w, matchupLists[i]]));
    return adaptSleeper({ league, rosters, users, matchups });
  },
  async seasons(leagueId: string, signal?: AbortSignal): Promise<LeagueSeason[]> {
    const seasons: LeagueSeason[] = [];
    let id: string | null = leagueId.trim();
    while (id && id !== '0' && seasons.length < MAX_SEASONS) {
      const league = record(await getJson(`/league/${id}`, signal), 'league');
      seasons.push({ id, season: str(league['season'], 'league.season') });
      id = optStr(league['previous_league_id']);
    }
    return seasons;
  },
};
