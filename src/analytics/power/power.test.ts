import { describe, expect, it } from 'vitest';
import type { Game, League } from '../../domain/league';
import { sleeperFixture } from '../../test/leagues';
import { PowerMethod, powerRankings } from './index';

const final = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

const open = (week: number, home: string, away: string): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'scheduled' },
});

function league(games: Game[], lastFinalWeek: number): League {
  const base = sleeperFixture();
  const teams = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    name: id,
    ownerId: id,
    ownerName: id,
    avatarUrl: null,
    divisionId: null,
  }));
  return {
    ...base,
    teams,
    games,
    firstWeek: 1,
    lastRegularWeek: 6,
    lastFinalWeek,
    medianGame: false,
  };
}

const season = [
  final(1, 'a', 'b', 130, 100),
  final(1, 'c', 'd', 90, 80),
  final(2, 'a', 'c', 125, 95),
  final(2, 'b', 'd', 105, 85),
  final(3, 'a', 'd', 140, 70),
  final(3, 'b', 'c', 100, 98),
];

const methods = Object.values(PowerMethod);

describe.each(methods)('%s rankings', (method) => {
  it('puts the dominant team first and the lowest scorer last', () => {
    const { rows } = powerRankings(league(season, 3), method);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
    expect(rows[0]?.teamId).toBe('a');
    expect(rows[3]?.teamId).toBe('d');
  });

  it('has no previous ranking until a second week is complete', () => {
    const { rows } = powerRankings(league(season.slice(0, 2), 1), method);
    expect(rows.every((r) => r.previousRank === null)).toBe(true);
  });

  it('gives every team a finite rating before the season starts', () => {
    const { rows } = powerRankings(league([], 0), method);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => Number.isFinite(r.rating) && r.bar >= 0 && r.bar <= 100)).toBe(true);
  });

  it('measures movement against the ranking as it stood one week earlier', () => {
    const now = powerRankings(league(season, 3), method).rows;
    const before = powerRankings(
      league([...season.slice(0, 4), open(3, 'a', 'd'), open(3, 'b', 'c')], 2),
      method,
    ).rows;
    for (const row of now) {
      expect(row.previousRank).toBe(before.find((r) => r.teamId === row.teamId)?.rank);
    }
  });
});

describe('method specifics', () => {
  it('fits and reports the Pythagorean exponent, with ratings that are win shares', () => {
    const result = powerRankings(league(season, 3), PowerMethod.Pythagorean);
    expect(result.note).toMatch(/Exponent fitted/);
    expect(result.rows.every((r) => r.rating > 0 && r.rating < 1)).toBe(true);
  });

  it('keeps Elo zero-sum around the starting rating', () => {
    const total = powerRankings(league(season, 3), PowerMethod.Elo).rows.reduce(
      (a, r) => a + r.rating,
      0,
    );
    expect(total).toBeCloseTo(4 * 1500, 6);
  });

  it('centers SRS ratings on zero', () => {
    const total = powerRankings(league(season, 3), PowerMethod.Srs).rows.reduce(
      (a, r) => a + r.rating,
      0,
    );
    expect(total).toBeCloseTo(0, 6);
  });

  it('projects every remaining game as exactly one win spread across both teams', () => {
    const games = [...season, open(4, 'a', 'd'), open(4, 'b', 'c')];
    const total = powerRankings(league(games, 3), PowerMethod.Projected).rows.reduce(
      (a, r) => a + r.rating,
      0,
    );
    expect(total).toBeCloseTo(6 + 2, 6);
  });

  it('reports scoring and all-play context alongside every rating', () => {
    const a = powerRankings(league(season, 3), PowerMethod.Blend).rows.find(
      (r) => r.teamId === 'a',
    );
    expect(a?.pointsPerGame).toBeCloseTo((130 + 125 + 140) / 3, 6);
    expect(a?.allPlayShare).toBe(1);
  });
});
