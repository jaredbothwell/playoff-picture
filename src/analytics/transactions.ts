import type { PlayerDirectory } from '../domain/player';
import { TransactionStatus, TransactionType, type Transaction } from '../domain/transactions';
import { playerLabel } from '../ui/playerLabel';

export interface TransactionFilters {
  readonly type: TransactionType | null;
  readonly teamId: string | null;
  readonly query: string;
  readonly includeFailed: boolean;
}

export const noFilters: TransactionFilters = {
  type: null,
  teamId: null,
  query: '',
  includeFailed: false,
};

const involvedPlayers = (t: Transaction) => [...t.adds, ...t.drops].map((m) => m.playerId);

export function filterTransactions(
  transactions: readonly Transaction[],
  filters: TransactionFilters,
  players: PlayerDirectory | null,
): Transaction[] {
  const query = filters.query.trim().toLowerCase();
  return transactions.filter((t) => {
    if (!filters.includeFailed && t.status === TransactionStatus.Failed) return false;
    if (filters.type && t.type !== filters.type) return false;
    if (filters.teamId && !t.teamIds.includes(filters.teamId)) return false;
    if (!query) return true;
    return involvedPlayers(t).some((id) =>
      playerLabel(id, players ?? new Map())
        .toLowerCase()
        .includes(query),
    );
  });
}

export interface WeekGroup {
  readonly week: number;
  readonly items: readonly Transaction[];
}

export function groupByWeek(transactions: readonly Transaction[]): WeekGroup[] {
  const groups = new Map<number, Transaction[]>();
  for (const t of transactions) groups.set(t.week, [...(groups.get(t.week) ?? []), t]);
  return [...groups]
    .sort(([a], [b]) => b - a)
    .map(([week, items]) => ({ week, items: items.sort((a, b) => b.createdAt - a.createdAt) }));
}

export type TypeCounts = Readonly<Record<TransactionType, number>>;

export function typeCounts(transactions: readonly Transaction[], includeFailed: boolean) {
  const counts: Record<TransactionType, number> = {
    [TransactionType.Trade]: 0,
    [TransactionType.Waiver]: 0,
    [TransactionType.FreeAgent]: 0,
    [TransactionType.Commissioner]: 0,
  };
  for (const t of transactions) {
    if (includeFailed || t.status === TransactionStatus.Complete) counts[t.type] += 1;
  }
  return counts;
}

export interface TeamActivity {
  readonly teamId: string;
  readonly adds: number;
  readonly drops: number;
  readonly trades: number;
  readonly claims: number;
  readonly spent: number;
}

export function teamActivity(
  transactions: readonly Transaction[],
  teamIds: readonly string[],
): TeamActivity[] {
  const rows = new Map(
    teamIds.map((teamId) => [
      teamId,
      { teamId, adds: 0, drops: 0, trades: 0, claims: 0, spent: 0 },
    ]),
  );
  for (const t of transactions) {
    if (t.status !== TransactionStatus.Complete) continue;
    for (const m of t.adds) {
      const row = rows.get(m.teamId);
      if (!row) continue;
      row.adds += t.type === TransactionType.Trade ? 0 : 1;
      if (t.type === TransactionType.Waiver) {
        row.claims += 1;
        row.spent += t.bid ?? 0;
      }
    }
    for (const m of t.drops) {
      const row = rows.get(m.teamId);
      if (row && t.type !== TransactionType.Trade) row.drops += 1;
    }
    if (t.type === TransactionType.Trade) {
      for (const id of t.teamIds) {
        const row = rows.get(id);
        if (row) row.trades += 1;
      }
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.adds + b.trades - (a.adds + a.trades) || b.spent - a.spent,
  );
}
