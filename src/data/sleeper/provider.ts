import type { League, LeagueSeason } from '../../domain/league';
import { isRecord, num, optStr, record, str } from '../guards';
import { indexedDbStore, type KeyValueStore } from '../kv';
import type { LeagueProvider } from '../provider';
import { adaptSleeper, type SleeperRaw } from './adapter';

const BASE = 'https://api.sleeper.app/v1';
const MAX_SEASONS = 30;
const MAX_NFL_WEEK = 18;
const POSTSEASON_WEEKS = 4;
const CACHE_VERSION = 1;

async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, { signal: signal ?? null });
  if (!res.ok) throw new Error(`Sleeper request failed (${res.status}) for ${path}`);
  const body: unknown = await res.json();
  if (body === null) throw new Error(`League not found (${path})`);
  return body;
}

function cacheKey(id: string): string {
  return `sleeper:v${CACHE_VERSION}:${id}`;
}

function parseCached(value: unknown): SleeperRaw | null {
  if (!isRecord(value)) return null;
  const { league, rosters, users, matchups } = value;
  if (!Array.isArray(matchups)) return null;
  const entries = matchups.flatMap((entry): [number, unknown][] =>
    Array.isArray(entry) && typeof entry[0] === 'number' ? [[entry[0], entry[1]]] : [],
  );
  return { league, rosters, users, matchups: new Map(entries) };
}

async function fetchRaw(id: string, signal?: AbortSignal): Promise<SleeperRaw> {
  const [league, rosters, users] = await Promise.all([
    getJson(`/league/${id}`, signal),
    getJson(`/league/${id}/rosters`, signal),
    getJson(`/league/${id}/users`, signal),
  ]);
  const settings = record(record(league, 'league')['settings'], 'league.settings');
  const firstWeek = typeof settings['start_week'] === 'number' ? settings['start_week'] : 1;
  const lastRegular = num(settings['playoff_week_start'], 'playoff_week_start') - 1;
  const lastWeek = Math.min(lastRegular + POSTSEASON_WEEKS, MAX_NFL_WEEK);
  const weeks = Array.from({ length: lastWeek - firstWeek + 1 }, (_, i) => firstWeek + i);
  const matchupLists = await Promise.all(
    weeks.map((w) => getJson(`/league/${id}/matchups/${w}`, signal).catch(() => [])),
  );
  return { league, rosters, users, matchups: new Map(weeks.map((w, i) => [w, matchupLists[i]])) };
}

export function createSleeperProvider(store: KeyValueStore): LeagueProvider {
  return {
    id: 'sleeper',
    label: 'Sleeper',
    async load(leagueId: string, signal?: AbortSignal): Promise<League> {
      const id = leagueId.trim();
      if (!/^\d+$/.test(id)) throw new Error('Sleeper league IDs are numbers');
      const cached = parseCached(await store.get(cacheKey(id)));
      if (cached) return adaptSleeper(cached);
      const raw = await fetchRaw(id, signal);
      const league = adaptSleeper(raw);
      if (league.complete) {
        await store.set(cacheKey(id), { ...raw, matchups: [...raw.matchups] });
      }
      return league;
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
}

export const sleeperProvider = createSleeperProvider(indexedDbStore());
