import { z } from 'zod';
import type { League, LeagueSeason } from '../../domain/league';
import { indexedDbStore, type KeyValueStore } from '../kv';
import type { LeagueProvider } from '../provider';
import { parse } from '../validate';
import { adaptSleeper, type SleeperRaw } from './adapter';
import { CachedRaw, LeagueId, SleeperLeague, SleeperSeasonLink } from './schemas';

const BASE = 'https://api.sleeper.app/v1';
const MAX_SEASONS = 30;
const MAX_NFL_WEEK = 18;
const POSTSEASON_WEEKS = 4;
const CACHE_VERSION = 2;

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

export function parseCachedRaw(value: unknown): SleeperRaw | null {
  const result = CachedRaw.safeParse(value);
  if (!result.success) return null;
  return {
    ...result.data,
    winnersBracket: result.data.winnersBracket ?? [],
    losersBracket: result.data.losersBracket ?? [],
    matchups: new Map(result.data.matchups),
  };
}

async function fetchRaw(id: string, signal?: AbortSignal): Promise<SleeperRaw> {
  const [league, rosters, users, winnersBracket, losersBracket] = await Promise.all([
    getJson(`/league/${id}`, signal),
    getJson(`/league/${id}/rosters`, signal),
    getJson(`/league/${id}/users`, signal),
    getJson(`/league/${id}/winners_bracket`, signal).catch(() => []),
    getJson(`/league/${id}/losers_bracket`, signal).catch(() => []),
  ]);
  const { settings } = parse(SleeperLeague, league, 'Sleeper league');
  const firstWeek = settings.start_week ?? 1;
  const lastRegular = settings.playoff_week_start - 1;
  const lastWeek = Math.min(lastRegular + POSTSEASON_WEEKS, MAX_NFL_WEEK);
  const weeks = Array.from({ length: lastWeek - firstWeek + 1 }, (_, i) => firstWeek + i);
  const matchupLists = await Promise.all(
    weeks.map((w) => getJson(`/league/${id}/matchups/${w}`, signal).catch(() => [])),
  );
  return {
    league,
    rosters,
    users,
    winnersBracket,
    losersBracket,
    matchups: new Map(weeks.map((w, i) => [w, matchupLists[i]])),
  };
}

export function createSleeperProvider(store: KeyValueStore): LeagueProvider {
  return {
    id: 'sleeper',
    label: 'Sleeper',
    async load(leagueId: string, signal?: AbortSignal): Promise<League> {
      const id = parse(LeagueId, leagueId.trim(), 'league id');
      const cached = parseCachedRaw(await store.get(cacheKey(id)));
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
        const link: z.output<typeof SleeperSeasonLink> = parse(
          SleeperSeasonLink,
          await getJson(`/league/${id}`, signal),
          'Sleeper league',
        );
        seasons.push({ id, season: link.season });
        id = link.previous_league_id;
      }
      return seasons;
    },
  };
}

export const sleeperProvider = createSleeperProvider(indexedDbStore());
