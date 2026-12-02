import type { DraftData } from '../../domain/draft';
import type { League } from '../../domain/league';
import type { Transaction } from '../../domain/transactions';
import { indexedDbStore, type KeyValueStore } from '../kv';
import { adaptDraft, adaptDrafts, adaptTradedPicks, adaptTransactions } from './activity';

const BASE = 'https://api.sleeper.app/v1';
const MAX_ROUND = 18;
const CACHE_VERSION = 1;

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Sleeper request failed (${res.status}) for ${path}`);
  return res.json();
}

const orEmpty = (path: string) => getJson(path).catch(() => []);

export function createActivityLoaders(store: KeyValueStore) {
  return {
    async transactions(league: League): Promise<Transaction[]> {
      const key = `sleeper:tx:v${CACHE_VERSION}:${league.id}`;
      const cached = await store.get(key);
      if (Array.isArray(cached)) return adaptTransactions(cached);
      const rounds = await Promise.all(
        Array.from({ length: MAX_ROUND }, (_, i) =>
          orEmpty(`/league/${league.id}/transactions/${i + 1}`),
        ),
      );
      const transactions = adaptTransactions(rounds);
      if (league.complete) await store.set(key, rounds);
      return transactions;
    },
    async draftData(league: League): Promise<DraftData> {
      const [rawDrafts, future] = await Promise.all([
        orEmpty(`/league/${league.id}/drafts`),
        orEmpty(`/league/${league.id}/traded_picks`),
      ]);
      const drafts = await Promise.all(
        adaptDrafts(rawDrafts).map(async (draft) => {
          const [picks, traded] = await Promise.all([
            orEmpty(`/draft/${draft.draft_id}/picks`),
            orEmpty(`/draft/${draft.draft_id}/traded_picks`),
          ]);
          return adaptDraft(draft, picks, traded, league);
        }),
      );
      return { drafts, futurePicks: adaptTradedPicks(future) };
    },
  };
}

export const activityLoaders = createActivityLoaders(indexedDbStore());
