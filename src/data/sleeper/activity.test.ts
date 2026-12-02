import { describe, expect, it } from 'vitest';
import { DraftStatus, DraftType } from '../../domain/draft';
import { TransactionStatus, TransactionType } from '../../domain/transactions';
import { sleeperFixture } from '../../test/leagues';
import { adaptDraft, adaptDrafts, adaptTradedPicks, adaptTransactions } from './activity';

const trade = {
  transaction_id: 't1',
  type: 'trade',
  status: 'complete',
  leg: 4,
  created: 2000,
  adds: { '7523': 4 },
  drops: { '7523': 1 },
  roster_ids: [1, 4],
  draft_picks: [{ season: '2027', round: 3, roster_id: 4, owner_id: 1, previous_owner_id: 4 }],
  waiver_budget: [{ sender: 1, receiver: 4, amount: 12 }],
};
const waiver = {
  transaction_id: 'w1',
  type: 'waiver',
  status: 'failed',
  leg: 1,
  created: 3000,
  adds: { '99': 2 },
  drops: null,
  roster_ids: [2],
  settings: { waiver_bid: 7 },
  metadata: { notes: 'Claimed by another owner.' },
};

describe('adaptTransactions', () => {
  const result = adaptTransactions([
    [trade],
    [waiver, trade, { ...waiver, transaction_id: 'x', type: 'weird' }],
  ]);

  it('keeps known types, drops duplicates, and sorts newest first', () => {
    expect(result.map((t) => t.id)).toEqual(['w1', 't1']);
  });

  it('adapts trades with players, picks and budget', () => {
    const t = result.find((r) => r.id === 't1');
    expect(t).toMatchObject({
      type: TransactionType.Trade,
      week: 4,
      teamIds: ['1', '4'],
      adds: [{ playerId: '7523', teamId: '4' }],
      drops: [{ playerId: '7523', teamId: '1' }],
      picks: [{ season: '2027', round: 3, originalTeamId: '4', fromTeamId: '4', toTeamId: '1' }],
      budget: [{ fromTeamId: '1', toTeamId: '4', amount: 12 }],
    });
  });

  it('keeps the bid, note and failed status of waiver claims', () => {
    expect(result[0]).toMatchObject({
      type: TransactionType.Waiver,
      status: TransactionStatus.Failed,
      bid: 7,
      note: 'Claimed by another owner.',
    });
  });

  it('tolerates malformed entries', () => {
    expect(adaptTransactions([[{ nope: true }, waiver]])).toHaveLength(1);
  });
});

describe('adaptDraft', () => {
  const league = sleeperFixture();
  const [first, second] = league.teams;
  const rawDraft = adaptDrafts([
    {
      draft_id: 'd1',
      season: '2026',
      type: 'snake',
      status: 'complete',
      settings: { rounds: 2, teams: 2 },
      draft_order: { [first?.ownerId ?? '']: 2, [second?.ownerId ?? '']: 1 },
    },
  ])[0];

  it('orders slots by the draft order and adapts picks', () => {
    if (!rawDraft) throw new Error('draft missing');
    const draft = adaptDraft(
      rawDraft,
      [
        {
          pick_no: 2,
          round: 1,
          draft_slot: 2,
          roster_id: Number(first?.id),
          player_id: '2',
          metadata: { first_name: 'B', last_name: 'Back', position: 'WR', team: 'KC' },
        },
        {
          pick_no: 1,
          round: 1,
          draft_slot: 1,
          roster_id: Number(second?.id),
          player_id: '1',
          is_keeper: true,
          metadata: {
            first_name: 'A',
            last_name: 'Ace',
            position: 'QB',
            team: 'BUF',
            amount: '12',
          },
        },
      ],
      [{ season: '2026', round: 1, roster_id: 1, owner_id: 2, previous_owner_id: 1 }],
      league,
    );
    expect(draft).toMatchObject({
      type: DraftType.Snake,
      status: DraftStatus.Complete,
      rounds: 2,
      slotTeams: [second?.id, first?.id],
    });
    expect(draft.picks.map((p) => p.name)).toEqual(['A Ace', 'B Back']);
    expect(draft.picks[0]).toMatchObject({ keeper: true, amount: 12, position: 'QB' });
    expect(draft.trades).toEqual([
      { season: '2026', round: 1, originalTeamId: '1', ownerTeamId: '2', previousOwnerTeamId: '1' },
    ]);
  });

  it('adapts traded picks leniently', () => {
    expect(adaptTradedPicks([{ bad: 1 }])).toEqual([]);
  });
});
