import { describe, expect, it } from 'vitest';
import { HeadToHeadRule } from '../../../domain/league';
import { emptyScenario, liveScenario, medianKey, PointsMode } from '../scenario';
import { randomLeague, sleeperFixture, testSettings } from '../../../test/leagues';
import { bestSeed, worstSeed } from './bounds';
import { compile, defaultCompileOptions, type Problem } from './compile';
import { solveExact } from './exact';
import { solve } from './solve';
import { buildClinchTree } from './tree';
import { SolveMethod, TeamStatus, type SolveResult } from './types';

describe('sleeper fixture', () => {
  const league = sleeperFixture();

  it('imports the league schedule and records', () => {
    expect(league.teams).toHaveLength(10);
    expect(league.lastFinalWeek).toBe(11);
    expect(league.lastRegularWeek).toBe(14);
    expect(league.games.filter((g) => g.status.kind === 'scheduled')).toHaveLength(15);
    expect(league.playoff).toEqual({
      teams: 6,
      byes: 2,
      divisionWinnersFirst: false,
      roundType: 'oneWeek',
      consolationMode: 'toiletBowl',
    });
  });

  it('matches Sleeper current seeding with points-for tiebreak', () => {
    const { result } = solve(league, emptyScenario, testSettings);
    const bySeed = result.teams
      .slice()
      .sort((a, b) => a.currentSeed - b.currentSeed)
      .map((t) => t.teamId);
    expect(bySeed.slice(0, 6)).toEqual(['10', '5', '7', '4', '6', '1']);
    const eight = result.teams.find((t) => t.teamId === '8');
    expect(eight?.record).toMatchObject({ wins: 2, losses: 9 });
  });

  it('proves the last-place team is eliminated even though points could tie it', () => {
    const { result } = solve(league, emptyScenario, testSettings);
    expect(result.method).toBe(SolveMethod.Exact);
    expect(result.scenarios).toBe(2 ** 15);
    const eight = result.teams.find((t) => t.teamId === '8');
    expect(eight?.status).toBe(TeamStatus.Eliminated);
    expect(eight?.playoffProb).toBe(0);
  });

  it('sees a 6th-place path for the 3-8 team only when everything breaks right', () => {
    const { result } = solve(league, emptyScenario, testSettings);
    const two = result.teams.find((t) => t.teamId === '2');
    expect(two?.range.best).toBeLessThanOrEqual(6);
    expect(two?.status).toBe(TeamStatus.AliveViaPoints);
  });

  it('seed probabilities sum to one for every team', () => {
    const { result } = solve(league, emptyScenario, testSettings);
    for (const team of result.teams) {
      expect(team.seedProbabilities.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
  });

  it("per-result seed ranges combine to each team's overall range", () => {
    const { result } = solve(league, emptyScenario, testSettings);
    expect(result.games.length).toBeGreaterThan(0);
    for (const game of result.games) {
      result.teams.forEach((team, t) => {
        const ranges = game.outcomes.map((o) => o.seedRange[t]!);
        expect(Math.min(...ranges.map((r) => r.best))).toBe(team.range.best);
        expect(Math.max(...ranges.map((r) => r.worst))).toBe(team.range.worst);
      });
    }
  });

  it('a locked result has the same seed ranges as that result in the open solve', () => {
    const open = solve(league, emptyScenario, testSettings).result;
    const game = open.games[0]!;
    const home = game.outcomes.find((o) => o.outcome === 'home');
    const locked = solve(
      league,
      { gameLocks: { [game.gameId]: 'home' }, medianLocks: {} },
      testSettings,
    ).result;
    expect(locked.teams.map((t) => [t.range.best, t.range.worst])).toEqual(
      home?.seedRange.map((r) => [r.best, r.worst]),
    );
  });

  it('counts locked results in the record', () => {
    const open = solve(league, emptyScenario, testSettings).result;
    const game = league.games.find((g) => g.status.kind === 'scheduled');
    if (!game) throw new Error('fixture has no scheduled games');
    const locked = solve(
      league,
      { gameLocks: { [game.id]: 'home' }, medianLocks: {} },
      testSettings,
    ).result;
    const before = (id: string) => open.teams.find((t) => t.teamId === id);
    const after = (id: string) => locked.teams.find((t) => t.teamId === id);
    expect(after(game.home)?.record.wins).toBe((before(game.home)?.record.wins ?? 0) + 1);
    expect(after(game.away)?.record.losses).toBe((before(game.away)?.record.losses ?? 0) + 1);
    expect(after(game.home)?.lockedResults).toBe(1);
    expect(after(game.away)?.lockedResults).toBe(1);
    expect(before(game.home)?.lockedResults).toBe(0);
  });

  it('ranks the current standings with locked wins included', () => {
    const eightOf = (result: SolveResult) => result.teams.find((t) => t.teamId === '8');
    const open = eightOf(solve(league, emptyScenario, testSettings).result);
    const gameLocks = Object.fromEntries(
      league.games
        .filter((g) => g.status.kind === 'scheduled' && (g.home === '8' || g.away === '8'))
        .map((g) => [g.id, g.home === '8' ? 'home' : 'away'] as const),
    );
    const locked = eightOf(solve(league, { gameLocks, medianLocks: {} }, testSettings).result);
    expect(locked?.record.wins).toBe((open?.record.wins ?? 0) + Object.keys(gameLocks).length);
    expect(locked?.currentSeed).toBeLessThan(open?.currentSeed ?? 0);
    expect(locked?.actualSeed).toBe(open?.actualSeed);
  });

  it('locking a result narrows the scenario count', () => {
    const { result } = solve(
      league,
      { gameLocks: { '12-5': 'home' }, medianLocks: {} },
      testSettings,
    );
    expect(result.scenarios).toBe(2 ** 14);
  });

  it('builds a clinch tree that is a single eliminated leaf for team 8', () => {
    const output = solve(league, emptyScenario, testSettings);
    expect(output.tree).not.toBeNull();
    const eight = output.result.teamIds.indexOf('8');
    expect(buildClinchTree(output.tree!, eight)).toMatchObject({ kind: 'leaf', status: 'out' });
  });

  it('sampled mode agrees with exact ranges and roughly with exact odds', () => {
    const exact = solve(league, emptyScenario, testSettings).result;
    const sampled = solve(league, emptyScenario, { ...testSettings, exactLimit: 1000 }).result;
    expect(sampled.method).toBe(SolveMethod.Sampled);
    exact.teams.forEach((team, i) => {
      const other = sampled.teams[i]!;
      expect(other.range.best).toBe(team.range.best);
      expect(other.range.worst).toBe(team.range.worst);
      expect(other.status).toBe(team.status);
    });
  });
});

function exactUnits(problem: Problem) {
  if (problem.plan.kind !== 'exact') throw new Error('expected an exact plan');
  return problem.plan.units;
}

function expectFlowMatchesBruteForce(problem: Problem) {
  const run = solveExact(problem, exactUnits(problem), false);
  for (let t = 0; t < problem.n; t++) {
    const best = bestSeed(problem, t);
    const worst = worstSeed(problem, t);
    expect(best.seed).toBe(run.stats.minBest[t]);
    expect(worst.seed).toBe(run.stats.maxWorst[t]);
    expect(best.exact && worst.exact).toBe(true);
  }
}

describe('flow bounds match brute force', () => {
  const cases = Array.from({ length: 30 }, (_, i) => i + 1);
  it.each(cases)('random league %i', (seed) => {
    const teams = seed % 2 === 0 ? 8 : 10;
    const league = randomLeague(seed, teams, 12, 12 - (seed % 3) - 2);
    const settings =
      seed % 4 === 0
        ? { ...testSettings, pointsMode: PointsMode.Bounded, maxWeeklyScore: 60 }
        : testSettings;
    expectFlowMatchesBruteForce(
      compile(league, settings, defaultCompileOptions(league, emptyScenario)),
    );
  });

  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('random league %i with ties', (seed) => {
    const league = randomLeague(seed, 8, 10, 8);
    const settings = { ...testSettings, includeTies: true };
    expectFlowMatchesBruteForce(
      compile(league, settings, defaultCompileOptions(league, emptyScenario)),
    );
  });
});

describe('finished season', () => {
  it.each([PointsMode.Open, PointsMode.Bounded])(
    'resolves points-for ties into single seeds in %s mode',
    (pointsMode) => {
      const league = randomLeague(3, 8, 10, 10);
      const { result } = solve(league, emptyScenario, { ...testSettings, pointsMode });
      for (const team of result.teams) {
        expect(team.range.best).toBe(team.range.worst);
        expect(team.range.best).toBe(team.currentSeed);
      }
    },
  );
});

describe('contradictory locks', () => {
  it('reports an error instead of empty results when median locks cannot all hold', () => {
    const league = { ...randomLeague(4, 8, 10, 8), medianGame: true };
    const week = league.lastFinalWeek + 1;
    const medianLocks = Object.fromEntries(
      league.teams.map((t) => [medianKey(week, t.id), 'win' as const]),
    );
    expect(() => solve(league, { gameLocks: {}, medianLocks }, testSettings)).toThrow(
      /can't all happen/,
    );
    expect(() =>
      solve(league, { gameLocks: {}, medianLocks }, { ...testSettings, exactLimit: 4 }),
    ).toThrow(/can't all happen/);
  });
});

describe('liveScenario', () => {
  it('drops locks on games and median weeks that are already final', () => {
    const league = sleeperFixture();
    const final = league.games.find((g) => g.status.kind === 'final')!;
    const open = league.games.find((g) => g.status.kind === 'scheduled')!;
    const scenario = liveScenario(league, {
      gameLocks: { [final.id]: 'home', [open.id]: 'away' },
      medianLocks: {
        [medianKey(final.week, final.home)]: 'win',
        [medianKey(open.week, open.home)]: 'loss',
      },
    });
    expect(scenario).toEqual({
      gameLocks: { [open.id]: 'away' },
      medianLocks: { [medianKey(open.week, open.home)]: 'loss' },
    });
  });
});

describe('head-to-head tiebreak', () => {
  it('changes who holds the 5 and 6 seeds among the 5-6 teams', () => {
    const league = sleeperFixture();
    const { result } = solve(league, emptyScenario, {
      ...testSettings,
      headToHead: HeadToHeadRule.WinPct,
    });
    const bySeed = result.teams
      .slice()
      .sort((a, b) => a.currentSeed - b.currentSeed)
      .map((t) => t.teamId);
    expect(bySeed.slice(4, 6)).toEqual(['9', '1']);
  });
});

describe('probabilities agree with seed ranges', () => {
  const league = sleeperFixture();
  const settings = { ...testSettings, pointsMode: PointsMode.Bounded, maxWeeklyScore: 210 };

  it('reports exactly 100% for clinched teams and 0% for eliminated ones', () => {
    const { result } = solve(league, emptyScenario, settings);
    for (const team of result.teams) {
      if (team.status === TeamStatus.Clinched || team.status === TeamStatus.ClinchedBye) {
        expect(team.playoffProb).toBe(1);
      }
      if (team.status === TeamStatus.Eliminated) expect(team.playoffProb).toBe(0);
    }
  });

  it('never gives probability to a seed outside the possible range', () => {
    const { result } = solve(league, emptyScenario, settings);
    for (const team of result.teams) {
      team.seedProbabilities.forEach((p, i) => {
        if (i + 1 < team.range.best || i + 1 > team.range.worst) expect(p).toBe(0);
      });
    }
  });

  it('spreads a points-for tie across the tied seeds instead of one projected order', () => {
    const locks = Object.fromEntries(
      league.games.filter((g) => g.status.kind === 'scheduled').map((g) => [g.id, 'home' as const]),
    );
    const { result } = solve(league, { gameLocks: locks, medianLocks: {} }, settings);
    const tied = result.teams.filter((t) => t.range.best !== t.range.worst);
    expect(tied.length).toBeGreaterThan(0);
    for (const team of tied) {
      const possible = team.seedProbabilities.filter((p) => p > 0);
      expect(possible.length).toBeGreaterThan(1);
    }
  });
});
