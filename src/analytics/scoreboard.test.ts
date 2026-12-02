import { describe, expect, it } from 'vitest';
import type { Game } from '../domain/league';
import { weekRecap, weeksWithGames } from './scoreboard';

const final = (
  id: string,
  week: number,
  home: string,
  away: string,
  hp: number,
  ap: number,
): Game => ({
  id,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

const games: Game[] = [
  final('1-1', 1, 'a', 'b', 120, 100),
  final('1-2', 1, 'c', 'd', 90, 91),
  final('2-1', 2, 'a', 'c', 80, 80),
  { id: '3-1', week: 3, home: 'a', away: 'b', status: { kind: 'scheduled' } },
];

describe('weekRecap', () => {
  const recap = weekRecap(games, 1);

  it('ranks every score and finds the median', () => {
    expect(recap.scores.map((s) => s.teamId)).toEqual(['a', 'b', 'd', 'c']);
    expect(recap.median).toBe(95.5);
  });

  it('says who earned the top and bottom scores and who they played', () => {
    expect(recap.highest).toMatchObject({
      teamId: 'a',
      opponentId: 'b',
      points: 120,
      opponentPoints: 100,
    });
    expect(recap.lowest).toMatchObject({
      teamId: 'c',
      opponentId: 'd',
      points: 90,
      opponentPoints: 91,
    });
  });

  it('finds the highest score in a loss and the lowest score in a win', () => {
    expect(recap.highestLoss).toMatchObject({ teamId: 'b', opponentId: 'a', points: 100 });
    expect(recap.lowestWin).toMatchObject({ teamId: 'd', opponentId: 'c', points: 91 });
  });

  it('credits closest game and blowout to the winner against the loser', () => {
    expect(recap.closest).toMatchObject({
      gameId: '1-2',
      teamId: 'd',
      opponentId: 'c',
      points: 91,
      opponentPoints: 90,
    });
    expect(recap.blowout).toMatchObject({
      gameId: '1-1',
      teamId: 'a',
      opponentId: 'b',
      points: 120,
      opponentPoints: 100,
    });
  });

  it('names winners and calls equal scores a tie', () => {
    expect(weekRecap(games, 1).games.map((g) => g.winner)).toEqual(['a', 'd']);
    expect(weekRecap(games, 2).games[0]?.winner).toBe('tie');
    expect(weekRecap(games, 2).highestLoss).toBeNull();
    expect(weekRecap(games, 2).closest).toMatchObject({ tie: true });
  });

  it('shares a rank between teams on the same score', () => {
    expect(weekRecap(games, 2).scores.map((s) => s.rank)).toEqual([1, 1]);
  });

  it('has no scores for a week that has not been played', () => {
    const recap = weekRecap(games, 3);
    expect(recap.games).toHaveLength(1);
    expect(recap.scores).toEqual([]);
    expect(recap.highest).toBeNull();
    expect(recap.highestLoss).toBeNull();
    expect(recap.lowestWin).toBeNull();
    expect(recap.closest).toBeNull();
    expect(recap.median).toBeNull();
  });
});

describe('weeksWithGames', () => {
  it('lists each week once in order', () => {
    expect(weeksWithGames(games)).toEqual([1, 2, 3]);
  });
});
