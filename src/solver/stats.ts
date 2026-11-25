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
  readonly gameBest: Int32Array;
  readonly gameWorst: Int32Array;
  readonly winOutBest: Int32Array;
  readonly winOutWorst: Int32Array;
  readonly loseOutBest: Int32Array;
  readonly loseOutWorst: Int32Array;
  readonly inProb: Float64Array;
  readonly meanSeed: Float64Array;
  private readonly occTeam: Int32Array;
  private readonly occProb: Float64Array;
  private readonly occCount: Int32Array;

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
    this.gameBest = new Int32Array(nGames * 3 * n).fill(n);
    this.gameWorst = new Int32Array(nGames * 3 * n).fill(-1);
    this.winOutBest = new Int32Array(n).fill(n);
    this.winOutWorst = new Int32Array(n).fill(-1);
    this.loseOutBest = new Int32Array(n).fill(n);
    this.loseOutWorst = new Int32Array(n).fill(-1);
    this.inProb = new Float64Array(n);
    this.meanSeed = new Float64Array(n);
    this.occTeam = new Int32Array(n * n);
    this.occProb = new Float64Array(n * n);
    this.occCount = new Int32Array(n);
  }

  /**
   * Records one scenario. When `outcomes` is null the caller is responsible for the
   * per-game totals (see `addOutcome`), which lets exact enumeration aggregate them per subtree.
   */
  add(
    w: number,
    ranker: Ranker,
    outcomes: Int8Array | null,
    progress: TeamProgress | null,
    tieOdds: PointsTieOdds | null = null,
  ): void {
    const { n, playoffTeams: p, inProb, meanSeed } = this;
    const { best, worst } = ranker;
    this.total += w;
    this.count++;
    this.fillOccupants(ranker, tieOdds);
    this.accumulateSeeds(w);
    this.accumulateOpponents(w);
    for (let t = 0; t < n; t++) {
      if (best[t] < this.minBest[t]) this.minBest[t] = best[t];
      if (worst[t] > this.maxWorst[t]) this.maxWorst[t] = worst[t];
      if (worst[t] < p) this.inW[t] += w;
      else if (best[t] >= p) this.outW[t] += w;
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
    if (!outcomes) return;
    for (let g = 0; g < this.nGames; g++) {
      const o = outcomes[g];
      if (o < 0) continue;
      const slot = g * 3 + o;
      this.gameW[slot] += w;
      const offset = slot * n;
      for (let t = 0; t < n; t++) {
        this.gamePlayoffW[offset + t] += w * inProb[t];
        this.gameSeedW[offset + t] += w * meanSeed[t];
        if (best[t] < this.gameBest[offset + t]) this.gameBest[offset + t] = best[t];
        if (worst[t] > this.gameWorst[offset + t]) this.gameWorst[offset + t] = worst[t];
      }
    }
  }

  addOutcome(
    game: number,
    code: number,
    w: number,
    playoffSums: Float64Array,
    seedSums: Float64Array,
    bestSeeds: Int32Array,
    worstSeeds: Int32Array,
    offset: number,
  ): void {
    const { n } = this;
    const slot = game * 3 + code;
    this.gameW[slot] += w;
    const base = slot * n;
    for (let t = 0; t < n; t++) {
      this.gamePlayoffW[base + t] += playoffSums[offset + t];
      this.gameSeedW[base + t] += seedSums[offset + t];
      if (bestSeeds[offset + t] < this.gameBest[base + t]) {
        this.gameBest[base + t] = bestSeeds[offset + t];
      }
      if (worstSeeds[offset + t] > this.gameWorst[base + t]) {
        this.gameWorst[base + t] = worstSeeds[offset + t];
      }
    }
  }

  private fillOccupants(ranker: Ranker, tieOdds: PointsTieOdds | null): void {
    const { n, occTeam, occProb, occCount } = this;
    const { order, tieSize } = ranker;
    let pos = 0;
    while (pos < n) {
      const k = tieOdds ? tieSize[order[pos]] : 1;
      if (k > 1 && tieOdds) {
        const dist = tieOdds.distribution(order, pos, k);
        occCount.fill(0, pos, pos + k);
        for (let i = 0; i < k; i++) {
          const m = order[pos + i];
          for (let j = 0; j < k; j++) {
            const q = dist[m * k + j];
            if (q === 0) continue;
            const at = (pos + j) * n + occCount[pos + j]++;
            occTeam[at] = m;
            occProb[at] = q;
          }
        }
        pos += k;
      } else {
        occCount[pos] = 1;
        occTeam[pos * n] = order[pos];
        occProb[pos * n] = 1;
        pos++;
      }
    }
  }

  private accumulateSeeds(w: number): void {
    const { n, playoffTeams: p, inProb, meanSeed, occTeam, occProb, occCount } = this;
    inProb.fill(0);
    meanSeed.fill(0);
    for (let pos = 0; pos < n; pos++) {
      for (let c = 0; c < occCount[pos]; c++) {
        const t = occTeam[pos * n + c];
        const q = occProb[pos * n + c];
        this.seedW[t * n + pos] += w * q;
        if (pos < p) inProb[t] += q;
        meanSeed[t] += q * pos;
      }
    }
  }

  private accumulateOpponents(w: number): void {
    const { n, playoffTeams: p, byes, occTeam, occProb, occCount } = this;
    for (let pos = byes; pos < p; pos++) {
      const opp = byes + p - 1 - pos;
      if (opp === pos) continue;
      for (let c = 0; c < occCount[pos]; c++) {
        const t = occTeam[pos * n + c];
        const q = occProb[pos * n + c];
        let others = 0;
        for (let d = 0; d < occCount[opp]; d++) {
          if (occTeam[opp * n + d] !== t) others += occProb[opp * n + d];
        }
        if (others === 0) continue;
        for (let d = 0; d < occCount[opp]; d++) {
          const o = occTeam[opp * n + d];
          if (o !== t) this.oppW[t * n + o] += (w * q * occProb[opp * n + d]) / others;
        }
      }
    }
  }
}
