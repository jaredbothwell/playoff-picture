import fixture from './fixtures/sleeper-league.json';
import { HeadToHeadRule, type Game, type League } from '../domain/league';
import { PointsMode, ProbabilityModel, type SolverSettings } from '../features/playoffs/scenario';
import { adaptSleeper } from '../data/sleeper/adapter';
import { mulberry32 } from '../features/playoffs/solver/simulate';

export function sleeperFixture(): League {
  return adaptSleeper({
    league: fixture.league,
    rosters: fixture.rosters,
    users: fixture.users,
    matchups: new Map(Object.entries(fixture.matchups).map(([w, m]) => [Number(w), m])),
  });
}

export const testSettings: SolverSettings = {
  exactLimit: 1 << 20,
  sampleCount: 20000,
  probabilityModel: ProbabilityModel.CoinFlip,
  includeTies: false,
  pointsMode: PointsMode.Open,
  maxWeeklyScore: 220,
  headToHead: HeadToHeadRule.None,
};

export function randomLeague(seed: number, teams: number, weeks: number, played: number): League {
  const rng = mulberry32(seed);
  const ids = Array.from({ length: teams }, (_, i) => String(i + 1));
  const games: Game[] = [];
  for (let week = 1; week <= weeks; week++) {
    const order = ids.slice().sort(() => rng() - 0.5);
    for (let i = 0; i < teams; i += 2) {
      const home = order[i];
      const away = order[i + 1];
      if (home === undefined || away === undefined) continue;
      games.push({
        id: `${week}-${i}`,
        week,
        home,
        away,
        status:
          week <= played
            ? {
                kind: 'final',
                homePoints: Math.round(80 + rng() * 80),
                awayPoints: Math.round(80 + rng() * 80),
              }
            : { kind: 'scheduled' },
      });
    }
  }
  return {
    provider: 'sleeper',
    id: `random-${seed}`,
    name: 'Random',
    season: '2026',
    teams: ids.map((id) => ({
      id,
      name: `Team ${id}`,
      ownerId: id,
      ownerName: id,
      avatarUrl: null,
      divisionId: null,
    })),
    games,
    postseasonGames: [],
    rosterPositions: [],
    lineups: [],
    rosters: [],
    brackets: { winners: [], consolation: [] },
    complete: false,
    firstWeek: 1,
    lastRegularWeek: weeks,
    lastFinalWeek: played,
    playoff: {
      teams: Math.floor(teams / 2),
      byes: 0,
      divisionWinnersFirst: false,
      roundType: 'oneWeek',
      consolationMode: null,
    },
    headToHead: HeadToHeadRule.None,
    medianGame: false,
    divisions: [],
    liveWeek: null,
  };
}
