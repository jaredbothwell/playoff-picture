import type { League } from '../domain/league';

export interface ScoreModel {
  readonly mean: number;
  readonly sd: number;
}

const MIN_SD = 12;
const FALLBACK: ScoreModel = { mean: 110, sd: 25 };

function meanSd(values: readonly number[]): ScoreModel | null {
  if (values.length === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.length > 1
      ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1)
      : FALLBACK.sd ** 2;
  return { mean, sd: Math.max(Math.sqrt(variance), MIN_SD) };
}

export function teamScores(league: League): Map<string, number[]> {
  const scores = new Map<string, number[]>(league.teams.map((t) => [t.id, []]));
  for (const g of league.games) {
    if (g.status.kind !== 'final') continue;
    scores.get(g.home)?.push(g.status.homePoints);
    scores.get(g.away)?.push(g.status.awayPoints);
  }
  return scores;
}

export function buildScoreModels(
  league: League,
  coinFlip: boolean,
): { teams: ScoreModel[]; league: ScoreModel } {
  const scores = teamScores(league);
  const all = [...scores.values()].flat();
  const leagueModel = meanSd(all) ?? FALLBACK;
  const teams = league.teams.map((t) =>
    coinFlip ? leagueModel : (meanSd(scores.get(t.id) ?? []) ?? leagueModel),
  );
  return { teams, league: leagueModel };
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

export function winProbability(a: ScoreModel, b: ScoreModel): number {
  const spread = Math.sqrt(a.sd ** 2 + b.sd ** 2);
  return 0.5 * (1 + erf((a.mean - b.mean) / (spread * Math.SQRT2)));
}

export function maxObservedScore(league: League): number {
  let max = 0;
  for (const g of league.games) {
    if (g.status.kind !== 'final') continue;
    max = Math.max(max, g.status.homePoints, g.status.awayPoints);
  }
  return max;
}

export function defaultWeeklyCap(league: League): number {
  const max = maxObservedScore(league);
  return max > 0 ? Math.ceil((max * 1.2) / 10) * 10 : 250;
}
