import {
  DraftStatus,
  DraftType,
  type Draft,
  type DraftPick,
  type PickTrade,
} from '../../domain/draft';
import type { League } from '../../domain/league';
import { TransactionStatus, TransactionType, type Transaction } from '../../domain/transactions';
import { parse } from '../validate';
import {
  SleeperDrafts,
  SleeperDraftPicks,
  SleeperTradedPicks,
  SleeperTransactions,
  type SleeperDraft,
  type SleeperDraftPick,
  type SleeperTransaction,
} from './activitySchemas';

const transactionTypes: Readonly<Record<string, TransactionType>> = {
  trade: TransactionType.Trade,
  waiver: TransactionType.Waiver,
  free_agent: TransactionType.FreeAgent,
  commissioner: TransactionType.Commissioner,
};

const draftTypes: Readonly<Record<string, DraftType>> = {
  snake: DraftType.Snake,
  linear: DraftType.Linear,
  auction: DraftType.Auction,
};

const draftStatuses: Readonly<Record<string, DraftStatus>> = {
  pre_draft: DraftStatus.PreDraft,
  drafting: DraftStatus.Drafting,
  paused: DraftStatus.Drafting,
  complete: DraftStatus.Complete,
};

const entries = (record: Readonly<Record<string, number>> | null | undefined) =>
  Object.entries(record ?? {}).map(([playerId, rosterId]) => ({
    playerId,
    teamId: String(rosterId),
  }));

function adaptTransaction(raw: SleeperTransaction): Transaction | null {
  const type = transactionTypes[raw.type];
  if (!type) return null;
  const created = raw.created ?? raw.status_updated ?? 0;
  return {
    id: raw.transaction_id,
    type,
    status: raw.status === 'failed' ? TransactionStatus.Failed : TransactionStatus.Complete,
    week: raw.leg ?? 0,
    createdAt: created,
    teamIds: (raw.roster_ids ?? []).map(String),
    adds: entries(raw.adds),
    drops: entries(raw.drops),
    picks: (raw.draft_picks ?? []).map((p) => ({
      season: p.season,
      round: p.round,
      originalTeamId: String(p.roster_id),
      fromTeamId: String(p.previous_owner_id),
      toTeamId: String(p.owner_id),
    })),
    budget: (raw.waiver_budget ?? []).map((b) => ({
      fromTeamId: String(b.sender),
      toTeamId: String(b.receiver),
      amount: b.amount,
    })),
    bid: raw.settings?.waiver_bid ?? null,
    note: raw.metadata?.notes ?? null,
  };
}

export function adaptTransactions(rounds: readonly unknown[]): Transaction[] {
  const seen = new Set<string>();
  return rounds
    .flatMap((round) => parse(SleeperTransactions, round, 'Sleeper transactions'))
    .flatMap((raw) => {
      if (seen.has(raw.transaction_id)) return [];
      seen.add(raw.transaction_id);
      const adapted = adaptTransaction(raw);
      return adapted ? [adapted] : [];
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function adaptTradedPicks(raw: unknown): PickTrade[] {
  return parse(SleeperTradedPicks, raw, 'Sleeper traded picks').map((p) => ({
    season: p.season,
    round: p.round,
    originalTeamId: String(p.roster_id),
    ownerTeamId: String(p.owner_id),
    previousOwnerTeamId: String(p.previous_owner_id),
  }));
}

function slotTeams(draft: SleeperDraft, league: League, picks: readonly DraftPick[]) {
  const count = draft.settings?.teams ?? league.teams.length;
  const slots: (string | null)[] = Array.from({ length: count }, () => null);
  for (const [slot, rosterId] of Object.entries(draft.slot_to_roster_id ?? {})) {
    slots[Number(slot) - 1] = String(rosterId);
  }
  const byOwner = new Map(league.teams.flatMap((t) => (t.ownerId ? [[t.ownerId, t.id]] : [])));
  for (const [userId, slot] of Object.entries(draft.draft_order ?? {})) {
    const teamId = byOwner.get(userId);
    if (teamId && slots[slot - 1] === null) slots[slot - 1] = teamId;
  }
  for (const pick of picks.filter((p) => p.round === 1)) {
    if (slots[pick.slot - 1] === null) slots[pick.slot - 1] = pick.teamId;
  }
  return slots;
}

function adaptPick(raw: SleeperDraftPick): DraftPick | null {
  if (!raw.player_id) return null;
  const meta = raw.metadata;
  const name = [meta?.first_name, meta?.last_name].filter(Boolean).join(' ');
  const amount = meta?.amount === undefined || meta.amount === null ? null : Number(meta.amount);
  return {
    pickNo: raw.pick_no,
    round: raw.round,
    slot: raw.draft_slot,
    teamId: String(raw.roster_id ?? ''),
    playerId: raw.player_id,
    keeper: raw.is_keeper === true,
    name: name || raw.player_id,
    position: meta?.position ?? '',
    nflTeam: meta?.team ?? null,
    amount: amount !== null && Number.isFinite(amount) ? amount : null,
  };
}

export function adaptDraft(
  rawDraft: SleeperDraft,
  rawPicks: unknown,
  rawTraded: unknown,
  league: League,
): Draft {
  const picks = parse(SleeperDraftPicks, rawPicks, 'Sleeper draft picks')
    .flatMap((p) => {
      const adapted = adaptPick(p);
      return adapted ? [adapted] : [];
    })
    .sort((a, b) => a.pickNo - b.pickNo);
  return {
    id: rawDraft.draft_id,
    season: rawDraft.season,
    type: draftTypes[rawDraft.type ?? ''] ?? DraftType.Snake,
    status: draftStatuses[rawDraft.status ?? ''] ?? DraftStatus.PreDraft,
    rounds: rawDraft.settings?.rounds ?? Math.max(0, ...picks.map((p) => p.round)),
    teamCount: rawDraft.settings?.teams ?? league.teams.length,
    slotTeams: slotTeams(rawDraft, league, picks),
    startTime: rawDraft.start_time ?? null,
    picks,
    trades: adaptTradedPicks(rawTraded),
  };
}

export function adaptDrafts(raw: unknown): SleeperDraft[] {
  return parse(SleeperDrafts, raw, 'Sleeper drafts');
}
