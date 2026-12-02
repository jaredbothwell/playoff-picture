import { afterEach, describe, expect, it, vi } from 'vitest';
import fixture from '../../test/fixtures/sleeper-league.json';
import { memoryStore } from '../kv';
import { adaptSleeper } from './adapter';
import { createSleeperProvider, parseCachedRaw } from './provider';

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

describe('sleeper response validation', () => {
  const raw = () => ({
    league: fixture.league,
    rosters: fixture.rosters,
    users: fixture.users,
    matchups: new Map<number, unknown>(
      Object.entries(fixture.matchups).map(([w, m]) => [Number(w), m]),
    ),
  });

  it('names the missing league setting when the response is malformed', () => {
    const settings = { ...fixture.league.settings, playoff_week_start: 'soon' };
    expect(() => adaptSleeper({ ...raw(), league: { ...fixture.league, settings } })).toThrow(
      /playoff_week_start/,
    );
  });

  it('rejects rosters and matchups with the wrong shape', () => {
    expect(() => adaptSleeper({ ...raw(), rosters: { not: 'a list' } })).toThrow(/rosters/);
    const matchups = new Map(raw().matchups);
    matchups.set(1, [{ roster_id: 'one' }]);
    expect(() => adaptSleeper({ ...raw(), matchups })).toThrow(/week 1/);
  });

  it('tolerates a user without a team name or avatar by falling back to the display name', () => {
    const users = fixture.users.map((u) => ({ ...u, metadata: null, avatar: null }));
    const league = adaptSleeper({ ...raw(), users });
    expect(league.teams.every((t) => t.avatarUrl === null)).toBe(true);
    expect(league.teams.some((t) => t.name === t.ownerName)).toBe(true);
  });

  it('refuses a league id that is not all digits before making any request', async () => {
    const fetchMock = stubFetch('complete');
    await expect(createSleeperProvider(memoryStore()).load('abc')).rejects.toThrow(/numbers/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('cached sleeper payloads', () => {
  it('round-trips a stored payload and rejects one with the wrong shape', () => {
    const stored = {
      league: { league_id: '1' },
      rosters: [],
      users: [],
      matchups: [
        [1, []],
        [2, [{ roster_id: 1 }]],
      ],
    };
    const parsed = parseCachedRaw(stored);
    expect([...(parsed?.matchups.keys() ?? [])]).toEqual([1, 2]);
    expect(parseCachedRaw({ ...stored, matchups: 'nope' })).toBeNull();
    expect(parseCachedRaw(null)).toBeNull();
    expect(parseCachedRaw(undefined)).toBeNull();
  });
});
