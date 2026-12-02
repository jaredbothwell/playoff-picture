import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { loadLeague, loadSeasons } from './data/seasons';
import { liveScoresByDefault } from './domain/league';
import { HeadToHeadPage } from './features/h2h/HeadToHeadPage';
import { PowerMethod } from './analytics/power';
import { PowerPage } from './features/power/PowerPage';
import { TeamPage } from './features/teams/TeamPage';
import { TeamsPage } from './features/teams/TeamsPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { PlayoffsPage } from './features/playoffs/PlayoffsPage';
import { ScoreboardPage } from './features/scoreboard/ScoreboardPage';
import { SchedulePage } from './features/schedule/SchedulePage';
import { RootLayout, WelcomePage } from './shell/RootLayout';
import { Failed, Pending } from './shell/RouteStates';
import { findSaved } from './shell/savedLeagues';
import { lastLeagueId } from './shell/persistence';
import { shellActions, useShell } from './shell/store';

function asId(value: unknown): string | undefined {
  if (typeof value === 'string' && value !== '') return value;
  return typeof value === 'number' ? String(value) : undefined;
}

function parseSearch(search: Record<string, unknown>): { team?: string } {
  const team = asId(search['team']);
  return team === undefined ? {} : { team };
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
    throw redirect({ to: '/$leagueId/$season/overview', params, search: (prev) => prev });
  },
});

const overviewRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'overview',
  component: OverviewPage,
});

const h2hRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'h2h',
  validateSearch: (
    search: Record<string, unknown>,
  ): { a?: string; b?: string; playoffs?: boolean | undefined } => {
    const a = asId(search['a']);
    const b = asId(search['b']);
    return {
      ...(a === undefined ? {} : { a }),
      ...(b === undefined ? {} : { b }),
      ...(search['playoffs'] === true || search['playoffs'] === 'true' ? { playoffs: true } : {}),
    };
  },
  component: HeadToHeadPage,
});

const powerRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'power',
  validateSearch: (search: Record<string, unknown>): { method?: PowerMethod } => {
    const method = Object.values(PowerMethod).find((m) => m === search['method']);
    return method ? { method } : {};
  },
  component: PowerPage,
});

const teamsRoute = createRoute({ getParentRoute: () => seasonRoute, path: 'teams' });

const teamsIndexRoute = createRoute({
  getParentRoute: () => teamsRoute,
  path: '/',
  component: TeamsPage,
});

const teamRoute = createRoute({
  getParentRoute: () => teamsRoute,
  path: '$teamId',
  component: TeamPage,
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

const scoreboardRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'scoreboard',
  validateSearch: (search: Record<string, unknown>): { week?: number } => {
    const week = Number(search['week']);
    return Number.isInteger(week) && week > 0 ? { week } : {};
  },
  component: ScoreboardPage,
});

const routeTree = rootRoute.addChildren([
  homeRoute,
  leagueRoute.addChildren([
    leagueIndexRoute,
    seasonRoute.addChildren([
      seasonIndexRoute,
      overviewRoute,
      scoreboardRoute,
      powerRoute,
      h2hRoute,
      teamsRoute.addChildren([teamsIndexRoute, teamRoute]),
      playoffsRoute,
      scheduleRoute,
    ]),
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
