import { HeadToHeadRule } from '../../../domain/league';
import type { Problem } from './compile';

type RankConfig = Pick<
  Problem,
  'n' | 'headToHead' | 'pfLocked' | 'division' | 'divisionCount' | 'divisionWinnersFirst'
>;

export class Ranker {
  readonly n: number;
  readonly order: Int32Array;
  readonly seed: Int32Array;
  readonly best: Int32Array;
  readonly worst: Int32Array;
  readonly tieStart: Int32Array;
  readonly tieSize: Int32Array;
  private readonly groupStart: Int32Array;
  private readonly groupEnd: Int32Array;
  private readonly config: RankConfig;
  private score2: Int32Array = new Int32Array(0);
  private h2hPts: Int16Array = new Int16Array(0);
  private h2hGames: Int16Array = new Int16Array(0);
  private pf: Float64Array = new Float64Array(0);

  constructor(config: RankConfig) {
    this.config = config;
    this.n = config.n;
    this.order = new Int32Array(this.n);
    this.seed = new Int32Array(this.n);
    this.best = new Int32Array(this.n);
    this.worst = new Int32Array(this.n);
    this.tieStart = new Int32Array(this.n);
    this.tieSize = new Int32Array(this.n);
    this.groupStart = new Int32Array(this.n);
    this.groupEnd = new Int32Array(this.n);
  }

  rank(
    score2: Int32Array,
    h2hPts: Int16Array,
    h2hGames: Int16Array,
    pf: Float64Array,
    pointsResolved = false,
  ): void {
    this.score2 = score2;
    this.h2hPts = h2hPts;
    this.h2hGames = h2hGames;
    this.pf = pf;
    const { n, order } = this;
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = 1; i < n; i++) {
      const t = order[i];
      let j = i - 1;
      while (j >= 0 && this.ahead(t, order[j])) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = t;
    }

    let s = 0;
    while (s < n) {
      let e = s;
      while (e + 1 < n && score2[order[e + 1]] === score2[order[s]]) e++;
      if (e > s && this.config.headToHead !== HeadToHeadRule.None) {
        const block = Array.from(order.subarray(s, e + 1));
        let pos = s;
        for (const group of this.resolveHeadToHead(block)) {
          group.sort((a, b) => pf[b] - pf[a]);
          const start = pos;
          for (const t of group) order[pos++] = t;
          this.markGroup(start, pos - 1);
        }
      } else {
        this.markGroup(s, e);
      }
      s = e + 1;
    }

    if (this.config.divisionWinnersFirst) {
      this.applyDivisions();
      return;
    }

    const locked = this.config.pfLocked;
    for (let pos = 0; pos < n; pos++) {
      const x = order[pos];
      this.seed[x] = pos;
      if (pointsResolved) {
        this.best[x] = pos;
        this.worst[x] = pos;
        this.tieStart[x] = pos;
        this.tieSize[x] = 1;
        continue;
      }
      const gs = this.groupStart[pos];
      const ge = this.groupEnd[pos];
      this.tieStart[x] = gs;
      this.tieSize[x] = ge - gs + 1;
      let ahead = 0;
      let behind = 0;
      for (let q = gs; q <= ge; q++) {
        const y = order[q];
        if (y === x) continue;
        ahead += locked[y * n + x];
        behind += locked[x * n + y];
      }
      this.best[x] = gs + ahead;
      this.worst[x] = ge - behind;
    }
  }

  private ahead(a: number, b: number): boolean {
    const sa = this.score2[a];
    const sb = this.score2[b];
    return sa > sb || (sa === sb && this.pf[a] > this.pf[b]);
  }

  private markGroup(start: number, end: number): void {
    for (let p = start; p <= end; p++) {
      this.groupStart[p] = start;
      this.groupEnd[p] = end;
    }
  }

  private applyDivisions(): void {
    const { n, order, config } = this;
    const winners: number[] = [];
    const rest: number[] = [];
    const seen = new Set<number>();
    for (let pos = 0; pos < n; pos++) {
      const t = order[pos];
      const d = config.division[t];
      if (d >= 0 && !seen.has(d)) {
        seen.add(d);
        winners.push(t);
      } else {
        rest.push(t);
      }
    }
    let pos = 0;
    for (const t of [...winners, ...rest]) {
      order[pos] = t;
      this.seed[t] = pos;
      this.best[t] = pos;
      this.worst[t] = pos;
      this.tieStart[t] = pos;
      this.tieSize[t] = 1;
      pos++;
    }
  }

  private resolveHeadToHead(group: number[]): number[][] {
    if (group.length < 2) return [group];
    return this.config.headToHead === HeadToHeadRule.Sweep ? this.sweep(group) : this.winPct(group);
  }

  private winPct(group: number[]): number[][] {
    if (group.length < 2) return [group];
    const { n } = this;
    const pct = new Map<number, number>();
    for (const t of group) {
      let pts = 0;
      let games = 0;
      for (const u of group) {
        if (u === t) continue;
        pts += this.h2hPts[t * n + u];
        games += this.h2hGames[t * n + u];
      }
      if (games === 0) return [group];
      pct.set(t, pts / (2 * games));
    }
    const sorted = group.slice().sort((a, b) => (pct.get(b) ?? 0) - (pct.get(a) ?? 0));
    const tiers: number[][] = [];
    for (const t of sorted) {
      const last = tiers[tiers.length - 1];
      if (last && pct.get(last[0]) === pct.get(t)) last.push(t);
      else tiers.push([t]);
    }
    if (tiers.length === 1) return [group];
    return tiers.flatMap((tier) => this.winPct(tier));
  }

  private sweep(group: number[]): number[][] {
    if (group.length < 2) return [group];
    const { n } = this;
    const beatsAll = (t: number, sign: 1 | -1) =>
      group.every((u) => {
        if (u === t) return true;
        const games = this.h2hGames[t * n + u];
        const pts = this.h2hPts[t * n + u];
        return games > 0 && Math.sign(pts - games) === sign;
      });
    const top = group.find((t) => beatsAll(t, 1));
    if (top !== undefined) return [[top], ...this.sweep(group.filter((t) => t !== top))];
    const bottom = group.find((t) => beatsAll(t, -1));
    if (bottom !== undefined) {
      return [...this.sweep(group.filter((t) => t !== bottom)), [bottom]];
    }
    return [group];
  }
}
