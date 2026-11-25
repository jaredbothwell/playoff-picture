import type { Problem } from './compile';
import { mulberry32 } from './simulate';

const DRAWS = 4000;

type OddsConfig = Pick<Problem, 'n' | 'projPf' | 'models' | 'scheduledCount' | 'pfLocked'>;

/**
 * Probability of each finishing order for teams tied on record, decided by points-for.
 * Each team's final points are modeled as its projection plus normal noise for the games
 * it has left. Results are cached per set of tied teams, so enumeration stays fast.
 */
export class PointsTieOdds {
  private readonly config: OddsConfig;
  private readonly cache = new Map<number, Float64Array>();
  private readonly spread: Float64Array;

  constructor(config: OddsConfig) {
    this.config = config;
    this.spread = Float64Array.from(
      { length: config.n },
      (_, t) => config.models[t].sd * Math.sqrt(config.scheduledCount[t]),
    );
  }

  distribution(order: Int32Array, start: number, size: number): Float64Array {
    let key = 0;
    for (let j = 0; j < size; j++) key += 2 ** order[start + j];
    const cached = this.cache.get(key);
    if (cached) return cached;
    const members = Array.from(order.subarray(start, start + size));
    const result = this.compute(members, key);
    this.cache.set(key, result);
    return result;
  }

  private compute(members: number[], key: number): Float64Array {
    const { n, projPf, pfLocked } = this.config;
    const k = members.length;
    const result = new Float64Array(n * k);
    const rng = mulberry32(key % 2147483647);
    const value = new Float64Array(n);
    const ranked = members.slice();
    for (let draw = 0; draw < DRAWS; draw++) {
      for (const m of members) {
        const u = Math.max(rng(), 1e-12);
        const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
        value[m] = projPf[m] + this.spread[m] * z;
      }
      ranked.sort((a, b) => value[b] - value[a]);
      for (let swapped = true; swapped;) {
        swapped = false;
        for (let i = 0; i + 1 < k; i++) {
          if (pfLocked[ranked[i + 1] * n + ranked[i]]) {
            [ranked[i], ranked[i + 1]] = [ranked[i + 1], ranked[i]];
            swapped = true;
          }
        }
      }
      ranked.forEach((m, j) => {
        result[m * k + j] += 1 / DRAWS;
      });
    }
    return result;
  }
}
