import { describe, expect, it } from 'vitest';
import type { Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { headToHead, pairRecord } from './headToHead';

const final = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}-${away}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

function league(games: Game[], postseasonGames: Game[] = []): League {
  return { ...sleeperFixture(), games, postseasonGames };
}

describe('headToHead', () => {
  const games = [
    final(1, 'a', 'b', 100, 90),
    final(4, 'b', 'a', 120, 110),
    final(5, 'a', 'b', 80, 80),
    final(2, 'a', 'c', 70, 95),
    { id: '9-a-b', week: 9, home: 'a', away: 'b', status: { kind: 'scheduled' } } as const,
  ];

  it('totals each team’s results against a specific opponent', () => {
    const records = headToHead(league(games), false);
    const ab = pairRecord(records, 'a', 'b');
    expect(ab).toMatchObject({
      wins: 1,
      losses: 1,
      ties: 1,
      pointsFor: 100 + 110 + 80,
      pointsAgainst: 90 + 120 + 80,
      upcoming: 1,
    });
    expect(ab.games.map((g) => g.week)).toEqual([1, 4, 5]);
  });

  it('mirrors the record from the other team’s side', () => {
    const records = headToHead(league(games), false);
    const ba = pairRecord(records, 'b', 'a');
    expect(ba).toMatchObject({ wins: 1, losses: 1, ties: 1, pointsFor: 290, pointsAgainst: 290 });
    expect(pairRecord(records, 'c', 'a')).toMatchObject({ wins: 1, losses: 0 });
  });

  it('has an empty record for teams that never meet', () => {
    const records = headToHead(league(games), false);
    expect(pairRecord(records, 'b', 'c')).toMatchObject({
      wins: 0,
      losses: 0,
      upcoming: 0,
      games: [],
    });
  });

  it('only counts postseason meetings when asked', () => {
    const playoff = [final(15, 'a', 'b', 130, 100)];
    expect(pairRecord(headToHead(league(games, playoff), false), 'a', 'b').wins).toBe(1);
    const included = pairRecord(headToHead(league(games, playoff), true), 'a', 'b');
    expect(included.wins).toBe(2);
    expect(included.games.at(-1)?.postseason).toBe(true);
  });
});
