import { AWAY, cloneRecords, HOME, type Problem, type Unit, type UnitOption } from './compile';
import { PointsTieOdds } from './pointsOdds';
import { Ranker } from './rank';
import { Stats, type TeamProgress } from './stats';

export const LeafStatus = { Out: 0, Points: 1, In: 2 } as const;

export interface ExactRun {
  readonly stats: Stats;
  readonly leafStatus: Uint8Array | null;
  readonly leaves: number;
}

export function leafCount(units: readonly Unit[]): number {
  return units.reduce((product, u) => product * u.options.length, 1);
}

export function openCounts(problem: Problem): Int32Array {
  const counts = new Int32Array(problem.n);
  for (const g of problem.openGames) {
    counts[g.home]++;
    counts[g.away]++;
  }
  return counts;
}

export function solveExact(
  problem: Problem,
  units: readonly Unit[],
  keepLeaves: boolean,
  onProgress?: (fraction: number) => void,
): ExactRun {
  const { n, playoffTeams: p, openGames, projPf } = problem;
  const total = leafCount(units);
  const ranker = new Ranker(problem);
  const tieOdds = new PointsTieOdds(problem);
  const stats = new Stats(n, openGames.length, p, problem.byes);
  const rec = cloneRecords(problem.base);
  const { score2, h2hPts, h2hGames } = rec;
  const outcomes = new Int8Array(openGames.length).fill(-1);
  const progress: TeamProgress = {
    openWins: new Int32Array(n),
    openLosses: new Int32Array(n),
    openCount: openCounts(problem),
  };
  const leafStatus = keepLeaves ? new Uint8Array(total * n) : null;
  const reportEvery = 1 << 16;
  let leaf = 0;

  const apply = (unit: Unit, opt: UnitOption, sign: 1 | -1): void => {
    for (let i = 0; i < opt.teams.length; i++) score2[opt.teams[i]] += sign * opt.deltas[i];
    for (let k = 0; k < unit.games.length; k++) {
      const gi = unit.games[k];
      const g = openGames[gi];
      const code = opt.outcomes[k];
      const hi = g.home * n + g.away;
      const ai = g.away * n + g.home;
      h2hGames[hi] += sign;
      h2hGames[ai] += sign;
      if (code === HOME) {
        h2hPts[hi] += 2 * sign;
        progress.openWins[g.home] += sign;
        progress.openLosses[g.away] += sign;
      } else if (code === AWAY) {
        h2hPts[ai] += 2 * sign;
        progress.openWins[g.away] += sign;
        progress.openLosses[g.home] += sign;
      } else {
        h2hPts[hi] += sign;
        h2hPts[ai] += sign;
      }
      outcomes[gi] = sign > 0 ? code : -1;
    }
  };

  const visit = (u: number, weight: number): void => {
    if (u === units.length) {
      ranker.rank(score2, h2hPts, h2hGames, projPf);
      stats.add(weight, ranker, outcomes, progress, tieOdds);
      if (leafStatus) {
        const offset = leaf * n;
        for (let t = 0; t < n; t++) {
          leafStatus[offset + t] =
            ranker.worst[t] < p
              ? LeafStatus.In
              : ranker.best[t] >= p
                ? LeafStatus.Out
                : LeafStatus.Points;
        }
      }
      leaf++;
      if (onProgress && leaf % reportEvery === 0) onProgress(leaf / total);
      return;
    }
    const unit = units[u];
    for (const opt of unit.options) {
      apply(unit, opt, 1);
      visit(u + 1, weight * opt.weight);
      apply(unit, opt, -1);
    }
  };

  visit(0, 1);
  return { stats, leafStatus, leaves: leaf };
}
