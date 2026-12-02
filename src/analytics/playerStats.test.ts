import { describe, expect, it } from 'vitest';
import type { League, Lineup } from '../domain/league';
import type { PlayerDirectory } from '../domain/player';
import { sleeperFixture } from '../test/leagues';
import { playerStats } from './playerStats';

const directory: PlayerDirectory = new Map(
  [
    ['a', 'RB'],
    ['b', 'RB'],
    ['c', 'WR'],
  ].map(([id, pos]) => [
    id ?? '',
    { id: id ?? '', name: id ?? '', team: null, positions: [pos ?? ''] },
  ]),
);

const p = (playerId: string, points: number) => ({ playerId, points });

function leagueWith(lineups: readonly Lineup[]): League {
  return { ...sleeperFixture(), lineups };
}

describe('playerStats', () => {
  const league = leagueWith([
    { week: 1, teamId: 't1', starters: [p('a', 20), p('c', 10)], bench: [p('b', 5)] },
    { week: 2, teamId: 't1', starters: [p('a', 10), p('c', 0)], bench: [p('b', 15)] },
  ]);
  const stats = playerStats(league, directory);

  it('averages points over weeks with scoring', () => {
    expect(stats.get('a')).toMatchObject({ games: 2, total: 30, average: 15, best: 20 });
    expect(stats.get('c')).toMatchObject({ games: 1, total: 10, average: 10 });
  });

  it('ranks players against others at the same position by total points', () => {
    expect(stats.get('a')).toMatchObject({ position: 'RB', rank: 1, ranked: 2 });
    expect(stats.get('b')).toMatchObject({ position: 'RB', rank: 2, ranked: 2 });
    expect(stats.get('c')).toMatchObject({ position: 'WR', rank: 1, ranked: 1 });
  });
});
