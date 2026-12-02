import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

function fakeCaches() {
  const store = new Map<string, Response>();
  return {
    open: () =>
      Promise.resolve({
        match: (request: Request) => Promise.resolve(store.get(request.url)?.clone()),
        put: (request: Request, response: Response) => {
          store.set(request.url, response);
          return Promise.resolve();
        },
      }),
  };
}

const upstream = {
  '4881': { full_name: 'Some Runner', team: 'SEA', position: 'RB', fantasy_positions: ['RB'] },
};

function setup(upstreamResponse: () => Response) {
  const fetchMock = vi.fn(() => Promise.resolve(upstreamResponse()));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('caches', fakeCaches());
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p) };
  const call = (path: string, method = 'GET') =>
    worker.fetch(new Request(`https://app.test${path}`, { method }), undefined, ctx);
  return { fetchMock, call, settle: () => Promise.all(pending) };
}

afterEach(() => vi.unstubAllGlobals());

describe('players endpoint', () => {
  it('returns trimmed players with a day-long cache header', async () => {
    const { call } = setup(() => Response.json(upstream));
    const res = await call('/api/players');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('max-age=86400');
    const body: { players: Record<string, unknown> } = await res.json();
    expect(body.players['4881']).toEqual(['Some Runner', 'SEA', ['RB']]);
  });

  it('asks Sleeper only once and serves later requests from its cache', async () => {
    const { call, fetchMock, settle } = setup(() => Response.json(upstream));
    await call('/api/players');
    await settle();
    const again = await call('/api/players');
    expect(again.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports a bad gateway when Sleeper fails or sends something unexpected', async () => {
    expect(
      (await setup(() => new Response('no', { status: 500 })).call('/api/players')).status,
    ).toBe(502);
    expect((await setup(() => Response.json([1, 2])).call('/api/players')).status).toBe(502);
  });

  it('only answers GET requests for the players path', async () => {
    const { call } = setup(() => Response.json(upstream));
    expect((await call('/api/other')).status).toBe(404);
    expect((await call('/api/players', 'POST')).status).toBe(405);
  });
});
