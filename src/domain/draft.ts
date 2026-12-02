import type { TeamId } from './league';

export const DraftType = { Snake: 'snake', Linear: 'linear', Auction: 'auction' } as const;
export type DraftType = (typeof DraftType)[keyof typeof DraftType];

export const DraftStatus = {
  PreDraft: 'preDraft',
  Drafting: 'drafting',
  Complete: 'complete',
} as const;
export type DraftStatus = (typeof DraftStatus)[keyof typeof DraftStatus];

export interface DraftPick {
  readonly pickNo: number;
  readonly round: number;
  readonly slot: number;
  readonly teamId: TeamId;
  readonly playerId: string;
  readonly keeper: boolean;
  readonly name: string;
  readonly position: string;
  readonly nflTeam: string | null;
  readonly amount: number | null;
}

export interface PickTrade {
  readonly season: string;
  readonly round: number;
  readonly originalTeamId: TeamId;
  readonly ownerTeamId: TeamId;
  readonly previousOwnerTeamId: TeamId;
}

export interface Draft {
  readonly id: string;
  readonly season: string;
  readonly type: DraftType;
  readonly status: DraftStatus;
  readonly rounds: number;
  readonly teamCount: number;
  readonly slotTeams: readonly (TeamId | null)[];
  readonly startTime: number | null;
  readonly picks: readonly DraftPick[];
  readonly trades: readonly PickTrade[];
}

export interface DraftData {
  readonly drafts: readonly Draft[];
  readonly futurePicks: readonly PickTrade[];
}
