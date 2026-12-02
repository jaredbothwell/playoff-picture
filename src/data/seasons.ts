import type { League, LeagueSeason } from '../domain/league';
import { sleeperProvider } from './sleeper/provider';

const TTL_MS = 60_000;

interface Entry<T> {
  readonly at: number;
  readonly value: Promise<T>;
}

function cached<T>(cache: Map<string, Entry<T>>, key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => {
    if (cache.get(key)?.value === value) cache.delete(key);
  });
  return value;
}

const leagues = new Map<string, Entry<League>>();
const seasons = new Map<string, Entry<LeagueSeason[]>>();

export function loadLeague(leagueId: string): Promise<League> {
  return cached(leagues, leagueId, () => sleeperProvider.load(leagueId));
}

export function loadSeasons(leagueId: string): Promise<LeagueSeason[]> {
  return cached(seasons, leagueId, () => sleeperProvider.seasons(leagueId));
}
