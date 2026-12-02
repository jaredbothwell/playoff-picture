import { describe, expect, it } from 'vitest';
import type { Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { matchupContext } from './matchupContext';

const final = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

function league(games: Game[]): League {
  const base = sleeperFixture();
  const teams = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    name: id,
    ownerId: id,
    ownerName: id,
    avatarUrl: null,
    divisionId: null,
  }));
  return { ...base, teams, games, medianGame: false };
}

describe('matchupContext', () => {
  const games: Game[] = [
    final(1, 'a', 'b', 130, 90),
    final(1, 'c', 'd', 100, 100),
    { id: '2-a', week: 2, home: 'a', away: 'c', status: { kind: 'scheduled' } },
    { id: '2-b', week: 2, home: 'b', away: 'd', status: { kind: 'scheduled' } },
  ];
  const context = matchupContext(league(games));

  it('gives each team its current record, with ties, and standing', () => {
    expect(context.standing.get('a')).toEqual({ record: '1-0', rank: 1 });
    expect(context.standing.get('b')).toEqual({ record: '0-1', rank: 4 });
    expect(context.standing.get('c')?.record).toBe('0-0-1');
  });

  it('gives a home win chance for every open game and none for played ones', () => {
    expect([...context.homeWinProbability.keys()].sort()).toEqual(['2-a', '2-b']);
    for (const p of context.homeWinProbability.values()) {
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThan(1);
    }
    expect(context.homeWinProbability.get('2-a')).toBeGreaterThan(0.5);
  });
});
