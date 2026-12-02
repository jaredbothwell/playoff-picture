import { describe, expect, it } from 'vitest';
import { TransactionStatus, TransactionType, type Transaction } from '../domain/transactions';
import type { PlayerDirectory } from '../domain/player';
import {
  filterTransactions,
  groupByWeek,
  noFilters,
  teamActivity,
  typeCounts,
} from './transactions';

const make = (over: Partial<Transaction> & { id: string }): Transaction => ({
  type: TransactionType.FreeAgent,
  status: TransactionStatus.Complete,
  week: 1,
  createdAt: 1,
  teamIds: ['1'],
  adds: [],
  drops: [],
  picks: [],
  budget: [],
  bid: null,
  note: null,
  ...over,
});

const players: PlayerDirectory = new Map([
  ['p1', { id: 'p1', name: 'Alpha Back', team: null, positions: ['RB'] }],
  ['p2', { id: 'p2', name: 'Beta Wide', team: null, positions: ['WR'] }],
]);

const all = [
  make({ id: 'a', adds: [{ playerId: 'p1', teamId: '1' }], createdAt: 10 }),
  make({
    id: 'b',
    type: TransactionType.Waiver,
    week: 2,
    teamIds: ['2'],
    adds: [{ playerId: 'p2', teamId: '2' }],
    drops: [{ playerId: 'p1', teamId: '2' }],
    bid: 5,
    createdAt: 20,
  }),
  make({
    id: 'c',
    type: TransactionType.Waiver,
    status: TransactionStatus.Failed,
    week: 2,
    teamIds: ['1'],
    adds: [{ playerId: 'p2', teamId: '1' }],
    bid: 9,
    createdAt: 15,
  }),
  make({
    id: 'd',
    type: TransactionType.Trade,
    week: 3,
    teamIds: ['1', '2'],
    adds: [{ playerId: 'p1', teamId: '2' }],
    createdAt: 30,
  }),
];

describe('filterTransactions', () => {
  it('hides failed claims unless asked', () => {
    expect(filterTransactions(all, noFilters, players).map((t) => t.id)).toEqual(['a', 'b', 'd']);
    expect(
      filterTransactions(all, { ...noFilters, includeFailed: true }, players).map((t) => t.id),
    ).toEqual(['a', 'b', 'c', 'd']);
  });

  it('filters by type, team and player name', () => {
    expect(
      filterTransactions(all, { ...noFilters, type: TransactionType.Waiver }, players),
    ).toHaveLength(1);
    expect(filterTransactions(all, { ...noFilters, teamId: '2' }, players)).toHaveLength(2);
    expect(
      filterTransactions(all, { ...noFilters, query: 'beta' }, players).map((t) => t.id),
    ).toEqual(['b']);
  });
});

describe('groupByWeek', () => {
  it('orders weeks and moves newest first', () => {
    const groups = groupByWeek(all);
    expect(groups.map((g) => g.week)).toEqual([3, 2, 1]);
    expect(groups[1]?.items.map((t) => t.id)).toEqual(['b', 'c']);
  });
});

describe('typeCounts', () => {
  it('counts completed moves by type', () => {
    expect(typeCounts(all, false)).toMatchObject({ waiver: 1, freeAgent: 1, trade: 1 });
    expect(typeCounts(all, true).waiver).toBe(2);
  });
});

describe('teamActivity', () => {
  it('totals adds, drops, trades and FAAB spent per team', () => {
    const rows = teamActivity(all, ['1', '2']);
    const two = rows.find((r) => r.teamId === '2');
    expect(two).toMatchObject({ adds: 1, drops: 1, trades: 1, claims: 1, spent: 5 });
    const one = rows.find((r) => r.teamId === '1');
    expect(one).toMatchObject({ adds: 1, trades: 1, claims: 0, spent: 0 });
  });
});
