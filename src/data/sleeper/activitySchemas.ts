import { z } from 'zod';
import { lenientArray } from '../validate';

const text = z
  .string()
  .nullish()
  .transform((value) => (value ? value : null));

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? null);

const rosterMap = z.record(z.string(), z.number()).nullish();

const SleeperTradedPick = z.looseObject({
  season: z.string(),
  round: z.number(),
  roster_id: z.number(),
  owner_id: z.number(),
  previous_owner_id: z.number(),
});

export const SleeperTradedPicks = lenientArray(SleeperTradedPick);

const SleeperBudgetMove = z.looseObject({
  sender: z.number(),
  receiver: z.number(),
  amount: z.number(),
});

export const SleeperTransaction = z.looseObject({
  transaction_id: z.string(),
  type: z.string(),
  status: z.string(),
  leg: optionalNumber,
  created: optionalNumber,
  status_updated: optionalNumber,
  adds: rosterMap,
  drops: rosterMap,
  roster_ids: z.array(z.number()).nullish(),
  draft_picks: SleeperTradedPicks.nullish(),
  waiver_budget: lenientArray(SleeperBudgetMove).nullish(),
  settings: z.looseObject({ waiver_bid: optionalNumber }).nullish(),
  metadata: z.looseObject({ notes: text }).nullish(),
});
export type SleeperTransaction = z.output<typeof SleeperTransaction>;

export const SleeperTransactions = lenientArray(SleeperTransaction);

export const SleeperDraft = z.looseObject({
  draft_id: z.string(),
  season: z.string(),
  type: text,
  status: text,
  start_time: optionalNumber,
  settings: z.looseObject({ rounds: optionalNumber, teams: optionalNumber }).nullish(),
  draft_order: z.record(z.string(), z.number()).nullish(),
  slot_to_roster_id: z.record(z.string(), z.number()).nullish(),
});
export type SleeperDraft = z.output<typeof SleeperDraft>;

export const SleeperDrafts = lenientArray(SleeperDraft);

const pickMetadata = z
  .looseObject({
    first_name: text,
    last_name: text,
    position: text,
    team: text,
    amount: z.union([z.string(), z.number()]).nullish(),
  })
  .nullish();

export const SleeperDraftPick = z.looseObject({
  pick_no: z.number(),
  round: z.number(),
  draft_slot: z.number(),
  roster_id: optionalNumber,
  player_id: text,
  is_keeper: z.boolean().nullish(),
  metadata: pickMetadata,
});

export type SleeperDraftPick = z.output<typeof SleeperDraftPick>;

export const SleeperDraftPicks = lenientArray(SleeperDraftPick);
