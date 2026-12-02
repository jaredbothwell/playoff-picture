import {
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  stringifySearchWith,
} from '@tanstack/react-router';
import { loadPlayers } from './data/players';
import { loadDraftData, loadLeague, loadSeasons, loadTransactions } from './data/seasons';
import { liveScoresByDefault } from './domain/league';
import { MatchupPage } from './features/matchups/MatchupPage';
import { LineupsPage } from './features/lineups/LineupsPage';
import { HeadToHeadPage } from './features/h2h/HeadToHeadPage';
import { PowerPage } from './features/power/PowerPage';
import { TeamPage } from './features/teams/TeamPage';
import { TeamsPage } from './features/teams/TeamsPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { PlayoffsPage } from './features/playoffs/PlayoffsPage';
import { ScoreboardPage } from './features/scoreboard/ScoreboardPage';
import { SchedulePage } from './features/schedule/SchedulePage';
import { HistoryPage } from './features/history/HistoryPage';
import { DraftPage } from './features/draft/DraftPage';
import { TransactionsPage } from './features/transactions/TransactionsPage';
import {
  h2hSearchSchema,
  homeSearchSchema,
  powerSearchSchema,
  scoreboardSearchSchema,
  seasonSearchSchema,
} from './searchParams';
import { RootLayout, WelcomePage } from './shell/RootLayout';
import { Failed, Pending } from './shell/RouteStates';
import { findSaved } from './shell/savedLeagues';
import { lastLeagueId } from './shell/persistence';
import { shellActions, useShell } from './shell/store';

function savedHead(leagueId: string): string {
  return findSaved(useShell.getState().savedLeagues, leagueId)?.id ?? leagueId;
}

function rejectParse(): never {
  throw new Error('Keep search values as plain text');
}

const rootRoute = createRootRoute({ component: RootLayout });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search) => homeSearchSchema.parse(search),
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
  validateSearch: (search) => seasonSearchSchema.parse(search),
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
  validateSearch: (search) => h2hSearchSchema.parse(search),
  component: HeadToHeadPage,
});

const lineupsRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'lineups',
  validateSearch: (search) => scoreboardSearchSchema.parse(search),
  loader: () => loadPlayers(),
  component: LineupsPage,
});

const matchupRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'matchups/$gameId',
  loader: () => loadPlayers(),
  component: MatchupPage,
});

const powerRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'power',
  validateSearch: (search) => powerSearchSchema.parse(search),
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
  loader: () => loadPlayers(),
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

const transactionsRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'transactions',
  loader: async ({ parentMatchPromise }) => {
    const parent = await parentMatchPromise;
    const source = parent.loaderData?.source;
    if (!source) throw new Error('League is not loaded');
    const [transactions, players] = await Promise.all([loadTransactions(source), loadPlayers()]);
    return { transactions, players };
  },
  component: TransactionsPage,
});

const draftRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'draft',
  loader: async ({ parentMatchPromise }) => {
    const parent = await parentMatchPromise;
    const source = parent.loaderData?.source;
    if (!source) throw new Error('League is not loaded');
    const [data, players] = await Promise.all([loadDraftData(source), loadPlayers()]);
    return { data, players };
  },
  component: DraftPage,
});

const historyRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'history',
  loader: async ({ parentMatchPromise }) => {
    const parent = await parentMatchPromise;
    const seasons = parent.loaderData?.seasons;
    if (!seasons) throw new Error('League is not loaded');
    return { leagues: await Promise.all(seasons.map((s) => loadLeague(s.id))) };
  },
  component: HistoryPage,
});

const scoreboardRoute = createRoute({
  getParentRoute: () => seasonRoute,
  path: 'scoreboard',
  validateSearch: (search) => scoreboardSearchSchema.parse(search),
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
      lineupsRoute,
      matchupRoute,
      teamsRoute.addChildren([teamsIndexRoute, teamRoute]),
      playoffsRoute,
      scheduleRoute,
      transactionsRoute,
      draftRoute,
      historyRoute,
    ]),
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPendingMs: 200,
  stringifySearch: stringifySearchWith(JSON.stringify, rejectParse),
  defaultPreload: 'intent',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
