import type { PointsTieOdds } from './pointsOdds';
import type { Ranker } from './rank';

export interface TeamProgress {
  readonly openWins: Int32Array;
  readonly openLosses: Int32Array;
  readonly openCount: Int32Array;
}

export class Stats {
  readonly n: number;
  readonly nGames: number;
  readonly playoffTeams: number;
  readonly byes: number;
  total = 0;
  count = 0;
  readonly seedW: Float64Array;
  readonly minBest: Int32Array;
  readonly maxWorst: Int32Array;
  readonly inW: Float64Array;
  readonly outW: Float64Array;
  readonly oppW: Float64Array;
  readonly gameW: Float64Array;
  readonly gamePlayoffW: Float64Array;
  readonly gameSeedW: Float64Array;
  readonly winOutBest: Int32Array;
  readonly winOutWorst: Int32Array;
  readonly loseOutBest: Int32Array;
  readonly loseOutWorst: Int32Array;
  private readonly inProb: Float64Array;
  private readonly meanSeed: Float64Array;

  constructor(n: number, nGames: number, playoffTeams: number, byes: number) {
    this.n = n;
    this.nGames = nGames;
    this.playoffTeams = playoffTeams;
    this.byes = byes;
    this.seedW = new Float64Array(n * n);
    this.minBest = new Int32Array(n).fill(n);
    this.maxWorst = new Int32Array(n).fill(-1);
    this.inW = new Float64Array(n);
    this.outW = new Float64Array(n);
    this.oppW = new Float64Array(n * n);
    this.gameW = new Float64Array(nGames * 3);
    this.gamePlayoffW = new Float64Array(nGames * 3 * n);
    this.gameSeedW = new Float64Array(nGames * 3 * n);
    this.winOutBest = new Int32Array(n).fill(n);
    this.winOutWorst = new Int32Array(n).fill(-1);
    this.loseOutBest = new Int32Array(n).fill(n);
    this.loseOutWorst = new Int32Array(n).fill(-1);
    this.inProb = new Float64Array(n);
    this.meanSeed = new Float64Array(n);
  }

  add(
    w: number,
    ranker: Ranker,
    outcomes: Int8Array,
    progress: TeamProgress | null,
    tieOdds: PointsTieOdds | null = null,
  ): void {
    const { n, playoffTeams: p, byes, inProb, meanSeed } = this;
    const { seed, best, worst, order, tieStart, tieSize } = ranker;
    this.total += w;
    this.count++;
    for (let t = 0; t < n; t++) {
      const s = seed[t];
      const k = tieSize[t];
      if (k > 1 && tieOdds) {
        const gs = tieStart[t];
        const dist = tieOdds.distribution(order, gs, k);
        let pin = 0;
        let mean = 0;
        for (let j = 0; j < k; j++) {
          const q = dist[t * k + j];
          if (q === 0) continue;
          this.seedW[t * n + gs + j] += w * q;
          if (gs + j < p) pin += q;
          mean += q * (gs + j);
        }
        inProb[t] = pin;
        meanSeed[t] = mean;
      } else {
        this.seedW[t * n + s] += w;
        inProb[t] = s < p ? 1 : 0;
        meanSeed[t] = s;
      }
      if (best[t] < this.minBest[t]) this.minBest[t] = best[t];
      if (worst[t] > this.maxWorst[t]) this.maxWorst[t] = worst[t];
      if (worst[t] < p) this.inW[t] += w;
      else if (best[t] >= p) this.outW[t] += w;
      if (s >= byes && s < p) this.oppW[t * n + order[byes + p - 1 - s]] += w;
      if (progress && progress.openCount[t] > 0) {
        if (progress.openWins[t] === progress.openCount[t]) {
          if (best[t] < this.winOutBest[t]) this.winOutBest[t] = best[t];
          if (worst[t] > this.winOutWorst[t]) this.winOutWorst[t] = worst[t];
        }
        if (progress.openLosses[t] === progress.openCount[t]) {
          if (best[t] < this.loseOutBest[t]) this.loseOutBest[t] = best[t];
          if (worst[t] > this.loseOutWorst[t]) this.loseOutWorst[t] = worst[t];
        }
      }
    }
    for (let g = 0; g < this.nGames; g++) {
      const o = outcomes[g];
      if (o < 0) continue;
      const slot = g * 3 + o;
      this.gameW[slot] += w;
      const offset = slot * n;
      for (let t = 0; t < n; t++) {
        this.gamePlayoffW[offset + t] += w * inProb[t];
        this.gameSeedW[offset + t] += w * meanSeed[t];
      }
    }
  }
}
