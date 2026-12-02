import { medianWinners } from '../../../analytics/median';
import { HeadToHeadRule, type League } from '../../../domain/league';
import type { Scenario, SolverSettings } from '../scenario';
import { bestSeed, TeamPath, worstSeed } from './bounds';
import {
  AWAY,
  cloneRecords,
  codeOutcomes,
  compile,
  defaultCompileOptions,
  HOME,
  NO_LOCK,
  resultCode,
  type Problem,
} from './compile';
import { leafCount, openCounts, solveExact } from './exact';
import { Ranker } from './rank';
import { simulate } from './simulate';
import type { Stats } from './stats';
import { TREE_LEAF_LIMIT, type TreeContext } from './tree';
import {
  SolveMethod,
  TeamStatus,
  type GameImpact,
  type SeedRange,
  type SolveResult,
  type TeamRecord,
  type TeamSummary,
} from './types';

export interface SolveOutput {
  readonly result: SolveResult;
  readonly tree: TreeContext | null;
}

export function teamRecords(league: League): Map<string, TeamRecord> {
  const records = new Map(
    league.teams.map((t) => [t.id, { wins: 0, losses: 0, ties: 0, pointsFor: 0 }]),
  );
  const weekScores = new Map<number, { team: string; points: number }[]>();
  for (const g of league.games) {
    if (g.status.kind !== 'final') continue;
    const home = records.get(g.home);
    const away = records.get(g.away);
    if (!home || !away) continue;
    const { homePoints, awayPoints } = g.status;
    home.pointsFor += homePoints;
    away.pointsFor += awayPoints;
    const code = resultCode(homePoints, awayPoints);
    if (code === HOME) {
      home.wins++;
      away.losses++;
    } else if (code === AWAY) {
      away.wins++;
      home.losses++;
    } else {
      home.ties++;
      away.ties++;
    }
    const list = weekScores.get(g.week) ?? [];
    list.push({ team: g.home, points: homePoints }, { team: g.away, points: awayPoints });
    weekScores.set(g.week, list);
  }
  if (league.medianGame) {
    for (const scores of weekScores.values()) {
      const winners = new Set(medianWinners(scores));
      for (const { team } of scores) {
        const r = records.get(team);
        if (!r) continue;
        if (winners.has(team)) r.wins++;
        else r.losses++;
      }
    }
  }
  return records;
}

const EPSILON = 1e-9;
const CONTRADICTION = "The locked results can't all happen. Clear some locks.";

function snap(p: number): number {
  if (p < EPSILON) return 0;
  if (p > 1 - EPSILON) return 1;
  return p;
}

function actualSeeds(problem: Problem): Int32Array {
  const ranker = new Ranker(problem);
  const { score2, h2hPts, h2hGames } = problem.finalOnly;
  ranker.rank(score2, h2hPts, h2hGames, problem.pf, true);
  return ranker.seed.slice();
}

function currentSeeds(problem: Problem): Int32Array {
  const ranker = new Ranker(problem);
  const { score2, h2hPts, h2hGames } = cloneRecords(problem.base);
  for (const mw of problem.medianWeeks) {
    for (const t of mw.teams) {
      if (mw.locks[t] === 1) score2[t] += 2;
    }
  }
  ranker.rank(score2, h2hPts, h2hGames, problem.pf, true);
  return ranker.seed.slice();
}

function addLockedResults(
  problem: Problem,
  records: Map<string, TeamRecord>,
): Map<string, { record: TeamRecord; locked: number }> {
  const { teamIds } = problem;
  const tally = new Map(
    teamIds.map((id) => [
      id,
      {
        record: { ...(records.get(id) ?? { wins: 0, losses: 0, ties: 0, pointsFor: 0 }) },
        locked: 0,
      },
    ]),
  );
  const add = (t: number, result: 'wins' | 'losses' | 'ties') => {
    const entry = tally.get(teamIds[t]);
    if (!entry) return;
    entry.record[result]++;
    entry.locked++;
  };
  for (const g of problem.scheduled) {
    if (g.lock === NO_LOCK) continue;
    if (g.lock === HOME) {
      add(g.home, 'wins');
      add(g.away, 'losses');
    } else if (g.lock === AWAY) {
      add(g.away, 'wins');
      add(g.home, 'losses');
    } else {
      add(g.home, 'ties');
      add(g.away, 'ties');
    }
  }
  for (const mw of problem.medianWeeks) {
    for (const t of mw.teams) {
      if (mw.locks[t] !== NO_LOCK) add(t, mw.locks[t] === 1 ? 'wins' : 'losses');
    }
  }
  return tally;
}

function statusFor(
  best: number,
  worst: number,
  problem: Problem,
  needsPointsHelp: boolean,
): TeamStatus {
  const { playoffTeams: p, byes } = problem;
  if (worst === 0) return TeamStatus.ClinchedFirst;
  if (worst < byes) return TeamStatus.ClinchedBye;
  if (worst < p) return TeamStatus.Clinched;
  if (best >= p) return TeamStatus.Eliminated;
  return needsPointsHelp ? TeamStatus.AliveViaPoints : TeamStatus.Alive;
}

function range(best: number, worst: number, exact: boolean): SeedRange {
  return { best: best + 1, worst: worst + 1, exact };
}

function gameImpacts(problem: Problem, stats: Stats, exactRanges: boolean): GameImpact[] {
  const { n, openGames, teamIds } = problem;
  return openGames.map((g, gi) => {
    const outcomes = g.allowed
      .map((code) => {
        const slot = gi * 3 + code;
        const w = stats.gameW[slot];
        const playoffProb = Array.from({ length: n }, (_, t) =>
          snap(w > 0 ? stats.gamePlayoffW[slot * n + t] / w : 0),
        );
        const expectedSeed = Array.from({ length: n }, (_, t) =>
          w > 0 ? stats.gameSeedW[slot * n + t] / w + 1 : 0,
        );
        const seedRange = Array.from({ length: n }, (_, t) =>
          range(stats.gameBest[slot * n + t], stats.gameWorst[slot * n + t], exactRanges),
        );
        return {
          outcome: codeOutcomes[code],
          probability: stats.total > 0 ? w / stats.total : 0,
          playoffProb,
          expectedSeed,
          seedRange,
        };
      })
      .filter((o) => o.probability > 0);
    const relevant = outcomes.filter((o) => o.probability >= 0.02);
    let leverage = 0;
    for (let t = 0; t < n; t++) {
      const values = relevant.map((o) => o.playoffProb[t]);
      if (values.length > 1) leverage += Math.max(...values) - Math.min(...values);
    }
    return {
      gameId: g.id,
      week: g.week,
      home: teamIds[g.home],
      away: teamIds[g.away],
      outcomes,
      leverage: leverage / 2,
    };
  });
}

function summarize(
  league: League,
  problem: Problem,
  stats: Stats,
  ranges: (t: number) => {
    range: SeedRange;
    status: TeamStatus;
    winOut: SeedRange | null;
    loseOut: SeedRange | null;
  },
): TeamSummary[] {
  const { n, teamIds, playoffTeams: p, byes } = problem;
  const records = addLockedResults(problem, teamRecords(league));
  const seeds = currentSeeds(problem);
  const actual = actualSeeds(problem);
  const remaining = openCounts(problem);
  for (const g of problem.scheduled) {
    if (g.openIndex < 0) {
      remaining[g.home]++;
      remaining[g.away]++;
    }
  }
  return teamIds.map((teamId, t) => {
    const seedProbabilities = Array.from({ length: n }, (_, s) =>
      snap(stats.total > 0 ? stats.seedW[t * n + s] / stats.total : 0),
    );
    const sumTo = (k: number) => snap(seedProbabilities.slice(0, k).reduce((a, b) => a + b, 0));
    const roundOne = teamIds
      .map((opp, o) => {
        const w = stats.oppW[t * n + o];
        return { teamId: opp, probability: stats.total > 0 ? w / stats.total : 0 };
      })
      .filter((r) => r.probability > 0)
      .sort((a, b) => b.probability - a.probability);
    return {
      teamId,
      record: records.get(teamId)?.record ?? { wins: 0, losses: 0, ties: 0, pointsFor: 0 },
      lockedResults: records.get(teamId)?.locked ?? 0,
      currentSeed: seeds[t] + 1,
      actualSeed: actual[t] + 1,
      remainingGames: remaining[t],
      seedProbabilities,
      playoffProb: sumTo(p),
      byeProb: sumTo(byes),
      firstProb: seedProbabilities[0],
      lastProb: seedProbabilities[n - 1],
      expectedSeed: seedProbabilities.reduce((acc, prob, s) => acc + prob * (s + 1), 0),
      roundOne,
      ...ranges(t),
    };
  });
}

function notesFor(league: League, problem: Problem, method: SolveMethod): string[] {
  const notes: string[] = [];
  if (method === SolveMethod.Sampled) {
    notes.push(
      'Too many open games to check every outcome, so seed ranges and clinch status come from a max-flow search and odds come from simulated scores. Lock some results to switch to exact mode.',
    );
  }
  if (problem.headToHead !== HeadToHeadRule.None && method === SolveMethod.Sampled) {
    notes.push(
      "Seed ranges treat multi-team head-to-head ties as a series of two-team tiebreaks, so they're approximate.",
    );
  }
  if (league.medianGame) {
    notes.push('Odds give equal weight to every median-game result a week allows.');
  }
  if (problem.divisionWinnersFirst) {
    notes.push('Division winners are seeded first; point-tiebreak ranges use projected points.');
  }
  return notes;
}

export function solve(
  league: League,
  scenario: Scenario,
  settings: SolverSettings,
  onProgress?: (fraction: number) => void,
): SolveOutput {
  const started = performance.now();
  const problem = compile(league, settings, defaultCompileOptions(league, scenario));
  const p = problem.playoffTeams;

  if (problem.plan.kind === 'exact') {
    const { units } = problem.plan;
    const leaves = leafCount(units);
    if (leaves === 0) throw new Error(CONTRADICTION);
    const keepLeaves = leaves <= TREE_LEAF_LIMIT && problem.openGames.length > 0;
    const run = solveExact(problem, units, keepLeaves, onProgress);
    const { stats } = run;
    const exact = !problem.divisionWinnersFirst;
    const teams = summarize(league, problem, stats, (t) => {
      const best = stats.minBest[t];
      const worst = stats.maxWorst[t];
      const hasGames = stats.winOutWorst[t] >= 0 || stats.loseOutWorst[t] >= 0;
      return {
        range: range(best, worst, exact),
        status: statusFor(best, worst, problem, stats.inW[t] === 0 && best < p),
        winOut: hasGames ? range(stats.winOutBest[t], stats.winOutWorst[t], exact) : null,
        loseOut: hasGames ? range(stats.loseOutBest[t], stats.loseOutWorst[t], exact) : null,
      };
    });
    return {
      result: {
        method: SolveMethod.Exact,
        scenarios: run.leaves,
        spaceLog2: problem.spaceLog2,
        elapsedMs: performance.now() - started,
        teamIds: problem.teamIds,
        teams,
        games: gameImpacts(problem, stats, exact),
        clinchTreeAvailable: keepLeaves,
        notes: notesFor(league, problem, SolveMethod.Exact),
      },
      tree: run.leafStatus
        ? {
            n: problem.n,
            leaves: run.leaves,
            units,
            openGames: problem.openGames,
            leafStatus: run.leafStatus,
          }
        : null,
    };
  }

  const stats = simulate(problem, settings.sampleCount, 7, onProgress);
  if (stats.count === 0) throw new Error(CONTRADICTION);
  const remaining = openCounts(problem);
  const teams = summarize(league, problem, stats, (t) => {
    const flowBest = bestSeed(problem, t);
    const flowWorst = worstSeed(problem, t);
    const best = Math.min(flowBest.seed, stats.minBest[t]);
    const worst = Math.max(flowWorst.seed, stats.maxWorst[t]);
    const exact =
      flowBest.exact && flowWorst.exact && best === flowBest.seed && worst === flowWorst.seed;
    const bestUnfavorable = bestSeed(problem, t, TeamPath.WinOut, false);
    const hasGames = remaining[t] > 0;
    const winOutWorst = hasGames ? worstSeed(problem, t, TeamPath.WinOut) : null;
    const loseOutBest = hasGames ? bestSeed(problem, t, TeamPath.LoseOut) : null;
    return {
      range: range(best, worst, exact),
      status: statusFor(best, worst, problem, bestUnfavorable.seed >= p),
      winOut: winOutWorst
        ? range(flowBest.seed, winOutWorst.seed, flowBest.exact && winOutWorst.exact)
        : null,
      loseOut: loseOutBest
        ? range(loseOutBest.seed, flowWorst.seed, loseOutBest.exact && flowWorst.exact)
        : null,
    };
  });
  return {
    result: {
      method: SolveMethod.Sampled,
      scenarios: stats.count,
      spaceLog2: problem.spaceLog2,
      elapsedMs: performance.now() - started,
      teamIds: problem.teamIds,
      teams,
      games: gameImpacts(problem, stats, false),
      clinchTreeAvailable: false,
      notes: notesFor(league, problem, SolveMethod.Sampled),
    },
    tree: null,
  };
}
