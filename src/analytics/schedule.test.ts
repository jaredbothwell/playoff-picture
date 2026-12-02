import { describe, expect, it } from 'vitest';
import type { Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { scheduleStrength } from './schedule';

const final = (
  id: string,
  week: number,
  home: string,
  away: string,
  h: number,
  a: number,
): Game => ({
  id,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: h, awayPoints: a },
});

const scheduled = (id: string, week: number, home: string, away: string): Game => ({
  id,
  week,
  home,
  away,
  status: { kind: 'scheduled' },
});

function tinyLeague(): League {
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
    games: [
      final('1-1', 1, 'a', 'b', 150, 140),
      final('1-2', 1, 'c', 'd', 100, 90),
      final('2-1', 2, 'a', 'c', 80, 160),
      final('2-2', 2, 'b', 'd', 120, 110),
      scheduled('3-1', 3, 'a', 'd'),
      scheduled('3-2', 3, 'b', 'c'),
    ],
    firstWeek: 1,
    lastFinalWeek: 2,
    lastRegularWeek: 3,
    liveWeek: null,
  };
}

describe('scheduleStrength', () => {
  const rows = new Map(scheduleStrength(tinyLeague(), false).map((r) => [r.teamId, r]));

  it('records every team against every other team each week', () => {
    expect(rows.get('a')?.weeks.map((w) => [w.wins, w.losses, w.rank])).toEqual([
      [3, 0, 1],
      [0, 3, 4],
    ]);
    expect(rows.get('a')?.allPlay).toEqual({ wins: 3, losses: 3, ties: 0 });
  });

  it('measures luck as actual wins minus all-play expected wins', () => {
    const d = rows.get('d');
    expect(d?.record).toEqual({ wins: 0, losses: 2, ties: 0 });
    expect(d?.allPlay).toEqual({ wins: 1, losses: 5, ties: 0 });
    expect(d?.expectedWins).toBeCloseTo(2 / 6);
    expect(d?.luck).toBeCloseTo(-2 / 6);
  });

  it('rates past and remaining schedules by opponent scoring average', () => {
    const a = rows.get('a');
    expect(a?.pastOpponentPpg).toBeCloseTo((130 + 130) / 2);
    expect(a?.remainingOpponentPpg).toBeCloseTo(100);
    expect(a?.remainingGames).toBe(1);
  });

  it('expects more remaining wins against weaker opponents', () => {
    const a = rows.get('a');
    expect(a?.expectedWinsLeft).toBeGreaterThan(0.5);
    expect(rows.get('d')?.expectedWinsLeft).toBeLessThan(0.5);
  });

  it('works on a real league', () => {
    const real = scheduleStrength(sleeperFixture(), false);
    expect(real).toHaveLength(10);
    for (const r of real) expect(r.allPlay.wins + r.allPlay.losses + r.allPlay.ties).toBe(99);
  });
});
