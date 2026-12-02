import { afterEach, describe, expect, it, vi } from 'vitest';
import fixture from '../../test/fixtures/sleeper-league.json';
import { memoryStore } from '../kv';
import { adaptSleeper } from './adapter';
import { createSleeperProvider } from './provider';

const LEAGUE_ID = '1312169252534353920';

function respond(status: string): (url: string) => Response {
  return (url) => {
    const path = new URL(url).pathname.replace('/v1', '');
    const matchup = /\/matchups\/(\d+)$/.exec(path);
    const body = matchup
      ? ((fixture.matchups as Record<string, unknown>)[matchup[1] ?? ''] ?? [])
      : path.endsWith('/rosters')
        ? fixture.rosters
        : path.endsWith('/users')
          ? fixture.users
          : { ...fixture.league, status };
    return Response.json(body);
  };
}

function stubFetch(status: string) {
  const handler = respond(status);
  const fetchMock = vi.fn((url: string) => Promise.resolve(handler(url)));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('sleeper provider cache', () => {
  it('serves a finished season from the store without refetching', async () => {
    const fetchMock = stubFetch('complete');
    const store = memoryStore();
    const provider = createSleeperProvider(store);
    const first = await provider.load(LEAGUE_ID);
    const calls = fetchMock.mock.calls.length;
    const second = await provider.load(LEAGUE_ID);
    expect(calls).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.length).toBe(calls);
    expect(second.teams.map((t) => t.id)).toEqual(first.teams.map((t) => t.id));
    expect(second.games.length).toBe(first.games.length);
  });

  it('refetches a season that is still in progress', async () => {
    const fetchMock = stubFetch('in_season');
    const store = memoryStore();
    const provider = createSleeperProvider(store);
    await provider.load(LEAGUE_ID);
    const calls = fetchMock.mock.calls.length;
    await provider.load(LEAGUE_ID);
    expect(fetchMock.mock.calls.length).toBe(calls * 2);
    expect(store.size).toBe(0);
  });
});

describe('sleeper adapter', () => {
  const raw = () => ({
    league: fixture.league,
    rosters: fixture.rosters,
    users: fixture.users,
    matchups: new Map(Object.entries(fixture.matchups).map(([w, m]) => [Number(w), m])),
  });

  it('keeps each roster owner id so teams can be matched across seasons', () => {
    const league = adaptSleeper(raw());
    const owners = league.teams.map((t) => t.ownerId).filter((id) => id !== null);
    expect(owners.length).toBeGreaterThan(0);
    expect(new Set(owners).size).toBe(owners.length);
  });

  it('adapts playoff-week matchups separately from the regular season', () => {
    const base = raw();
    const matchups = new Map(base.matchups);
    matchups.set(15, matchups.get(1) ?? []);
    const league = adaptSleeper({ ...base, matchups });
    expect(league.postseasonGames.length).toBeGreaterThan(0);
    expect(league.postseasonGames.every((g) => g.week === 15)).toBe(true);
    expect(league.games.every((g) => g.week <= league.lastRegularWeek)).toBe(true);
  });
});
