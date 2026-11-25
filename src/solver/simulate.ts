import { applyResult, AWAY, HOME, NO_LOCK, TIE, type Problem, type ScheduledGame } from './compile';
import { Ranker } from './rank';
import { Stats } from './stats';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

const MAX_MEDIAN_RETRIES = 40;

export function simulate(
  problem: Problem,
  samples: number,
  seed = 1,
  onProgress?: (fraction: number) => void,
): Stats {
  const { n, openGames, models, finalOnly } = problem;
  const rng = mulberry32(seed);
  const ranker = new Ranker(problem);
  const stats = new Stats(n, openGames.length, problem.playoffTeams, problem.byes);
  const rec = {
    score2: new Int32Array(n),
    h2hPts: new Int16Array(n * n),
    h2hGames: new Int16Array(n * n),
  };
  const pf = new Float64Array(n);
  const outcomes = new Int8Array(openGames.length);
  const weekPoints = new Float64Array(n);

  const weeks = [...new Set(problem.scheduled.map((g) => g.week))].map((week) => ({
    games: problem.scheduled.filter((g) => g.week === week),
    median: problem.medianWeeks.find((m) => m.week === week) ?? null,
  }));
  const homeScores = new Float64Array(problem.scheduled.length);
  const awayScores = new Float64Array(problem.scheduled.length);

  const sampleGame = (g: ScheduledGame, k: number): void => {
    const hm = models[g.home];
    const am = models[g.away];
    let h = hm.mean + hm.sd * normal(rng);
    let a = am.mean + am.sd * normal(rng);
    if ((g.lock === HOME && h < a) || (g.lock === AWAY && a < h)) [h, a] = [a, h];
    if (g.lock === TIE) {
      const avg = (h + a) / 2;
      h = avg;
      a = avg;
    }
    homeScores[k] = Math.max(h, 0);
    awayScores[k] = Math.max(a, 0);
  };

  const reportEvery = 4096;
  for (let s = 0; s < samples; s++) {
    rec.score2.set(finalOnly.score2);
    rec.h2hPts.set(finalOnly.h2hPts);
    rec.h2hGames.set(finalOnly.h2hGames);
    pf.set(problem.pf);
    outcomes.fill(-1);
    let consistent = true;

    for (const week of weeks) {
      let medianWinners: number[] = [];
      for (let attempt = 0; ; attempt++) {
        week.games.forEach(sampleGame);
        if (!week.median) break;
        week.games.forEach((g, k) => {
          weekPoints[g.home] = homeScores[k];
          weekPoints[g.away] = awayScores[k];
        });
        const sorted = week.median.teams.slice().sort((x, y) => weekPoints[y] - weekPoints[x]);
        medianWinners = sorted.slice(0, week.median.slots);
        const locks = week.median.locks;
        const violates = week.median.teams.some(
          (t) => locks[t] !== NO_LOCK && (locks[t] === 1) !== medianWinners.includes(t),
        );
        if (!violates) break;
        if (attempt >= MAX_MEDIAN_RETRIES) {
          consistent = false;
          break;
        }
      }
      if (!consistent) break;
      week.games.forEach((g, k) => {
        const h = homeScores[k];
        const a = awayScores[k];
        const code = g.lock !== NO_LOCK ? g.lock : h > a ? HOME : h < a ? AWAY : TIE;
        applyResult(rec, n, g.home, g.away, code);
        pf[g.home] += h;
        pf[g.away] += a;
        if (g.openIndex >= 0) outcomes[g.openIndex] = code;
      });
      for (const t of medianWinners) rec.score2[t] += 2;
    }

    if (consistent) {
      ranker.rank(rec.score2, rec.h2hPts, rec.h2hGames, pf, true);
      stats.add(1, ranker, outcomes, null);
    }
    if (onProgress && (s + 1) % reportEvery === 0) onProgress((s + 1) / samples);
  }
  return stats;
}
