import { slimPlayers } from './players';

const UPSTREAM = 'https://api.sleeper.app/v1/players/nfl';
const CACHE_NAME = 'sleeper-players';
const MAX_AGE_SECONDS = 86400;

interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

async function players(request: Request, ctx: Context): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const key = new Request(new URL('/api/players', request.url));
  const hit = await cache.match(key);
  if (hit) return hit;

  const upstream = await fetch(UPSTREAM);
  if (!upstream.ok) return new Response('Sleeper players request failed', { status: 502 });
  const body = JSON.stringify(slimPlayers(await upstream.json(), Date.now()));
  const response = new Response(body, {
    headers: {
      'content-type': 'application/json',
      'cache-control': `public, max-age=${MAX_AGE_SECONDS}`,
    },
  });
  ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}

export default {
  async fetch(request: Request, _env: unknown, ctx: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== '/api/players') return new Response('Not found', { status: 404 });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    try {
      return await players(request, ctx);
    } catch {
      return new Response('Could not load players', { status: 502 });
    }
  },
};
