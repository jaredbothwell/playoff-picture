import { describe, expect, it } from 'vitest';
import type { Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { nextGame } from './nextGame';
import { standings } from './standings';

const final = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

function league(games: Game[], medianGame = false): League {
  const base = sleeperFixture();
  const teams = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    name: id,
    ownerId: id,
    ownerName: id,
    avatarUrl: null,
    divisionId: null,
  }));
  return { ...base, teams, games, medianGame };
}

describe('standings', () => {
  const games = [
    final(1, 'a', 'b', 100, 90),
    final(1, 'c', 'd', 80, 70),
    final(2, 'a', 'c', 110, 100),
    final(2, 'b', 'd', 95, 85),
  ];

  it('orders by win share then points for, with streaks and points against', () => {
    const rows = standings(league(games));
    expect(rows.map((r) => r.teamId)).toEqual(['a', 'b', 'c', 'd']);
    expect(rows[0]).toMatchObject({
      rank: 1,
      wins: 2,
      losses: 0,
      pointsFor: 210,
      pointsAgainst: 190,
    });
    expect(rows[0]?.streak).toEqual({ kind: 'W', length: 2 });
    expect(rows[3]?.streak).toEqual({ kind: 'L', length: 2 });
  });

  it('adds a median win or loss per team each week when the league plays median games', () => {
    const rows = standings(league(games, true));
    const a = rows.find((r) => r.teamId === 'a');
    const d = rows.find((r) => r.teamId === 'd');
    expect(a).toMatchObject({ wins: 4, losses: 0 });
    expect(d).toMatchObject({ wins: 0, losses: 4 });
  });

  it('breaks equal records by points for', () => {
    const tied = [final(1, 'a', 'b', 100, 90), final(1, 'c', 'd', 130, 70)];
    const rows = standings(league(tied));
    expect(rows.slice(0, 2).map((r) => r.teamId)).toEqual(['c', 'a']);
  });
});

describe('nextGame', () => {
  it("finds the team's earliest open game and a win chance between 0 and 1", () => {
    const open: Game[] = [
      { id: '3-a', week: 3, home: 'a', away: 'b', status: { kind: 'scheduled' } },
      { id: '4-a', week: 4, home: 'c', away: 'a', status: { kind: 'scheduled' } },
    ];
    const result = nextGame(league(open), 'a', true);
    expect(result?.game.week).toBe(3);
    expect(result?.opponentId).toBe('b');
    expect(result?.winProbability).toBeCloseTo(0.5, 5);
  });

  it('returns null when nothing is left to play', () => {
    expect(nextGame(league([final(1, 'a', 'b', 1, 2)]), 'a', true)).toBeNull();
  });
});
