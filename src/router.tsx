import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { loadLeague, loadSeasons } from './data/seasons';
import { liveScoresByDefault } from './domain/league';
import { PlayoffsPage } from './features/playoffs/PlayoffsPage';
import { SchedulePage } from './features/schedule/SchedulePage';
import { RootLayout, WelcomePage } from './shell/RootLayout';
import { Failed, Pending } from './shell/RouteStates';
import { findSaved } from './shell/savedLeagues';
import { lastLeagueId } from './shell/persistence';
import { shellActions, useShell } from './shell/store';

function parseSearch(search: Record<string, unknown>): { team?: string } {
  return typeof search['team'] === 'string' ? { team: search['team'] } : {};
}

function savedHead(leagueId: string): string {
  return findSaved(useShell.getState().savedLeagues, leagueId)?.id ?? leagueId;
}

const rootRoute = createRootRoute({ component: RootLayout });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>): { league?: string } =>
    typeof search['league'] === 'string' ? { league: search['league'] } : {},
  beforeLoad: ({ search }) => {
    const target =
      search.league ?? lastLeagueId() ?? useShell.getState().savedLeagues[0]?.id ?? null;
    if (target) throw redirect({ to: '/$leagueId', params: { leagueId: savedHead(target) } });
  },
  component: WelcomePage,
});

const leagueRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$leagueId',
  pendingComponent: Pending,
  errorComponent: Failed,
});

const leagueIndexRoute = createRoute({
  getParentRoute: () => leagueRoute,
  path: '/',
  beforeLoad: async ({ params }) => {
    const seasons = await loadSeasons(params.leagueId);
    const latest = seasons[0];
    if (!latest) throw new Error('No seasons found for this league');
    throw redirect({
      to: '/$leagueId/$season',
      params: { leagueId: params.leagueId, season: latest.season },
    });
  },
});

const seasonRoute = createRoute({
  getParentRoute: () => leagueRoute,
  path: '$season',
  validateSearch: parseSearch,
  loader: async ({ params }) => {
    const seasons = await loadSeasons(params.leagueId);
    const entry = seasons.find((s) => s.season === params.season);
    if (!entry) throw new Error(`No ${params.season} season for this league`);
    const source = await loadLeague(entry.id);
    shellActions.rememberVisit(params.leagueId, source, seasons);
    shellActions.adoptLegacyTeam(params.leagueId, source);
    return { seasons, source, liveByDefault: liveScoresByDefault(source, new Date()) };
  },
});

const seasonIndexRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: '/',
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/$leagueId/$season/playoffs', params, search: (prev) => prev });
  },
});

const playoffsRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'playoffs',
  component: PlayoffsPage,
});

const scheduleRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'schedule',
  component: SchedulePage,
});

const routeTree = rootRoute.addChildren([
  homeRoute,
  leagueRoute.addChildren([
    leagueIndexRoute,
    seasonRoute.addChildren([seasonIndexRoute, playoffsRoute, scheduleRoute]),
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPendingMs: 200,
  defaultPreload: 'intent',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
