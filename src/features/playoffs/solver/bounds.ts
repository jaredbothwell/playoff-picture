import { HeadToHeadRule } from '../../../domain/league';
import {
  applyResult,
  AWAY,
  cloneRecords,
  HOME,
  NO_LOCK,
  TIE,
  type Problem,
  type Records,
} from './compile';
import { FlowNetwork } from './maxflow';
import { Ranker } from './rank';

export const BoundKind = { Best: 'best', Worst: 'worst' } as const;
export type BoundKind = (typeof BoundKind)[keyof typeof BoundKind];

export const TeamPath = { WinOut: 'win', LoseOut: 'loss' } as const;
export type TeamPath = (typeof TeamPath)[keyof typeof TeamPath];

export interface SeedBound {
  readonly seed: number;
  readonly exact: boolean;
}

const MAX_FLOW_CHECKS = 4000;
const BIG = 1 << 20;

interface PoolGame {
  readonly home: number;
  readonly away: number;
}

interface PoolMedian {
  readonly slots: number;
  readonly eligible: readonly number[];
}

interface Setup {
  readonly rec: Records;
  readonly pool: readonly PoolGame[];
  readonly medians: readonly PoolMedian[];
  readonly maxGain: Int32Array;
  readonly step: number;
  readonly gameUnits: number;
}

type TieWinner = 'x' | 'other' | 'open';

function setup(problem: Problem, x: number, path: TeamPath): Setup {
  const { n } = problem;
  const rec = cloneRecords(problem.base);
  const pool: PoolGame[] = [];
  for (const g of problem.openGames) {
    if (g.home === x || g.away === x) {
      const xWins = path === TeamPath.WinOut;
      applyResult(rec, n, g.home, g.away, (g.home === x) === xWins ? HOME : AWAY);
    } else {
      pool.push({ home: g.home, away: g.away });
    }
  }
  const medians: PoolMedian[] = [];
  for (const mw of problem.medianWeeks) {
    let slots = mw.slots;
    const eligible: number[] = [];
    for (const t of mw.teams) {
      const lock = mw.locks[t];
      if (lock === 1) {
        rec.score2[t] += 2;
        slots--;
      } else if (lock === NO_LOCK) {
        if (t === x) {
          if (path === TeamPath.WinOut) {
            rec.score2[t] += 2;
            slots--;
          }
        } else {
          eligible.push(t);
        }
      }
    }
    medians.push({ slots: Math.max(slots, 0), eligible });
  }
  const maxGain = new Int32Array(n);
  for (const g of pool) {
    maxGain[g.home] += 2;
    maxGain[g.away] += 2;
  }
  for (const m of medians) for (const t of m.eligible) maxGain[t] += 2;
  const step = problem.allowTies ? 1 : 2;
  return { rec, pool, medians, maxGain, step, gameUnits: 2 / step };
}

function tieWinner(problem: Problem, rec: Records, x: number, t: number): TieWinner {
  const { n } = problem;
  if (problem.headToHead !== HeadToHeadRule.None) {
    const games = rec.h2hGames[x * n + t];
    const pts = rec.h2hPts[x * n + t];
    if (games > 0 && pts !== games) return pts > games ? 'x' : 'other';
  }
  if (problem.pfLocked[t * n + x]) return 'other';
  if (problem.pfLocked[x * n + t]) return 'x';
  return 'open';
}

interface Network {
  readonly net: FlowNetwork;
  readonly source: number;
  readonly sink: number;
  readonly gameEdges: readonly [number, number][];
  readonly medianEdges: readonly (readonly [number, number][])[];
  readonly teamEdge: Int32Array;
}

function buildNetwork(problem: Problem, s: Setup, teamCap: (t: number) => number): Network {
  const { n } = problem;
  const G = s.pool.length;
  const M = s.medians.length;
  const source = 0;
  const gameBase = 1;
  const medianBase = gameBase + G;
  const teamBase = medianBase + M;
  const sink = teamBase + n;
  const net = new FlowNetwork(sink + 1);
  const u = s.gameUnits;
  const gameEdges = s.pool.map((g, i): [number, number] => {
    net.addEdge(source, gameBase + i, u);
    return [
      net.addEdge(gameBase + i, teamBase + g.home, u),
      net.addEdge(gameBase + i, teamBase + g.away, u),
    ];
  });
  const medianEdges = s.medians.map((m, i) => {
    net.addEdge(source, medianBase + i, m.slots * u);
    return m.eligible.map((t): [number, number] => [
      t,
      net.addEdge(medianBase + i, teamBase + t, u),
    ]);
  });
  const teamEdge = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    const c = teamCap(t);
    if (c > 0) teamEdge[t] = net.addEdge(teamBase + t, sink, c);
  }
  return { net, source, sink, gameEdges, medianEdges, teamEdge };
}

function* combinations(m: number, k: number): Generator<readonly number[]> {
  const idx = Array.from({ length: k }, (_, i) => i);
  while (true) {
    yield idx;
    let i = k - 1;
    while (i >= 0 && idx[i] === m - k + i) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

function witnessRecords(problem: Problem, s: Setup, network: Network): Records {
  const { n } = problem;
  const rec = cloneRecords(s.rec);
  s.pool.forEach((g, i) => {
    const [homeEdge, awayEdge] = network.gameEdges[i];
    const home = network.net.flowOn(homeEdge);
    const away = network.net.flowOn(awayEdge);
    const code = home > away ? HOME : away > home ? AWAY : home > 0 ? TIE : HOME;
    applyResult(rec, n, g.home, g.away, code);
  });
  s.medians.forEach((m, i) => {
    const winners = new Set<number>();
    const flowed = network.medianEdges[i]
      .map(([t, edge]) => ({ t, flow: network.net.flowOn(edge) }))
      .filter((e) => e.flow > 0)
      .sort((a, b) => b.flow - a.flow);
    for (const { t } of flowed) {
      if (winners.size >= m.slots) break;
      winners.add(t);
    }
    for (const t of m.eligible) {
      if (winners.size >= m.slots) break;
      winners.add(t);
    }
    for (const t of winners) rec.score2[t] += 2;
  });
  return rec;
}

function evaluate(problem: Problem, rec: Records, x: number, favorable: boolean): number {
  const ranker = new Ranker(problem);
  ranker.rank(rec.score2, rec.h2hPts, rec.h2hGames, problem.projPf);
  return favorable ? ranker.best[x] : ranker.worst[x];
}

function approximate(problem: Problem): boolean {
  return (
    problem.headToHead !== HeadToHeadRule.None ||
    problem.divisionWinnersFirst ||
    problem.medianWeeks.length > 0
  );
}

export function bestSeed(
  problem: Problem,
  x: number,
  path: TeamPath = TeamPath.WinOut,
  favorableTies = true,
): SeedBound {
  const { n } = problem;
  const s = setup(problem, x, path);
  const W = s.rec.score2[x];
  const totalSupply = (s.pool.length + s.medians.reduce((a, m) => a + m.slots, 0)) * s.gameUnits;
  let forced = 0;
  const capWins = new Int32Array(n).fill(BIG);
  const candidates: number[] = [];
  for (let t = 0; t < n; t++) {
    if (t === x) continue;
    const tie = tieWinner(problem, s.rec, x, t);
    const xKeepsTie = tie === 'x' || (tie === 'open' && favorableTies);
    const limit = xKeepsTie ? W : W - 1;
    const room = limit - s.rec.score2[t];
    if (room < 0) {
      forced++;
      continue;
    }
    if (s.rec.score2[t] + s.maxGain[t] <= limit) continue;
    capWins[t] = Math.floor(room / s.step);
    candidates.push(t);
  }
  candidates.sort((a, b) => s.rec.score2[b] + s.maxGain[b] - (s.rec.score2[a] + s.maxGain[a]));

  const check = (sacrificed: ReadonlySet<number>): Network | null => {
    const network = buildNetwork(problem, s, (t) =>
      sacrificed.has(t) || capWins[t] === BIG ? BIG : capWins[t],
    );
    return network.net.maxFlow(network.source, network.sink) === totalSupply ? network : null;
  };

  let checks = 0;
  let found: { network: Network; size: number } | null = null;
  let exhaustive = true;
  search: for (let k = 0; k <= candidates.length; k++) {
    for (const combo of combinations(candidates.length, k)) {
      if (++checks > MAX_FLOW_CHECKS) {
        exhaustive = false;
        break search;
      }
      const network = check(new Set(combo.map((i) => candidates[i])));
      if (network) {
        found = { network, size: k };
        break search;
      }
    }
  }
  if (!found) {
    const sacrificed = new Set(candidates);
    for (const t of candidates) {
      sacrificed.delete(t);
      if (!check(sacrificed)) sacrificed.add(t);
    }
    const network = check(sacrificed);
    if (!network) return { seed: forced + candidates.length, exact: false };
    found = { network, size: sacrificed.size };
  }
  const bound = forced + found.size;
  const witness = evaluate(problem, witnessRecords(problem, s, found.network), x, favorableTies);
  return { seed: witness, exact: exhaustive && witness === bound && !approximate(problem) };
}

export function worstSeed(
  problem: Problem,
  x: number,
  path: TeamPath = TeamPath.LoseOut,
): SeedBound {
  const { n } = problem;
  const s = setup(problem, x, path);
  const W = s.rec.score2[x];
  let ahead = 0;
  const need = new Int32Array(n);
  const candidates: number[] = [];
  for (let t = 0; t < n; t++) {
    if (t === x) continue;
    const tie = tieWinner(problem, s.rec, x, t);
    const threshold = tie === 'x' ? W + 1 : W;
    const gap = threshold - s.rec.score2[t];
    if (gap <= 0) {
      ahead++;
      continue;
    }
    if (gap > s.maxGain[t]) continue;
    need[t] = Math.ceil(gap / s.step);
    candidates.push(t);
  }
  candidates.sort((a, b) => need[a] - need[b]);

  const check = (promoted: ReadonlySet<number>): Network | null => {
    const network = buildNetwork(problem, s, (t) => (promoted.has(t) ? need[t] : 0));
    let demand = 0;
    for (const t of promoted) demand += need[t];
    return network.net.maxFlow(network.source, network.sink) === demand ? network : null;
  };

  let checks = 0;
  let found: { network: Network; size: number } | null = null;
  let exhaustive = true;
  search: for (let k = candidates.length; k >= 0; k--) {
    for (const combo of combinations(candidates.length, k)) {
      if (++checks > MAX_FLOW_CHECKS) {
        exhaustive = false;
        break search;
      }
      const network = check(new Set(combo.map((i) => candidates[i])));
      if (network) {
        found = { network, size: k };
        break search;
      }
    }
  }
  if (!found) {
    const promoted = new Set<number>();
    for (const t of candidates) {
      promoted.add(t);
      if (!check(promoted)) promoted.delete(t);
    }
    const network = check(promoted);
    if (!network) return { seed: ahead, exact: false };
    found = { network, size: promoted.size };
  }
  const bound = ahead + found.size;
  const witness = evaluate(problem, witnessRecords(problem, s, found.network), x, false);
  return { seed: witness, exact: exhaustive && witness === bound && !approximate(problem) };
}
