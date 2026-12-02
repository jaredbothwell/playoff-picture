import type { TeamId } from './league';

export const TransactionType = {
  Trade: 'trade',
  Waiver: 'waiver',
  FreeAgent: 'freeAgent',
  Commissioner: 'commissioner',
} as const;
export type TransactionType = (typeof TransactionType)[keyof typeof TransactionType];

export const TransactionStatus = { Complete: 'complete', Failed: 'failed' } as const;
export type TransactionStatus = (typeof TransactionStatus)[keyof typeof TransactionStatus];

export interface PlayerMove {
  readonly playerId: string;
  readonly teamId: TeamId;
}

export interface PickMove {
  readonly season: string;
  readonly round: number;
  readonly originalTeamId: TeamId;
  readonly fromTeamId: TeamId;
  readonly toTeamId: TeamId;
}

export interface BudgetMove {
  readonly fromTeamId: TeamId;
  readonly toTeamId: TeamId;
  readonly amount: number;
}

export interface Transaction {
  readonly id: string;
  readonly type: TransactionType;
  readonly status: TransactionStatus;
  readonly week: number;
  readonly createdAt: number;
  readonly teamIds: readonly TeamId[];
  readonly adds: readonly PlayerMove[];
  readonly drops: readonly PlayerMove[];
  readonly picks: readonly PickMove[];
  readonly budget: readonly BudgetMove[];
  readonly bid: number | null;
  readonly note: string | null;
}
