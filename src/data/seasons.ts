import type { DraftData } from '../domain/draft';
import type { League, LeagueSeason } from '../domain/league';
import type { Transaction } from '../domain/transactions';
import { cached, type Entry } from './memo';
import { activityLoaders } from './sleeper/activityFetch';
import { sleeperProvider } from './sleeper/provider';

const leagues = new Map<string, Entry<League>>();
const seasons = new Map<string, Entry<LeagueSeason[]>>();
const transactions = new Map<string, Entry<Transaction[]>>();
const drafts = new Map<string, Entry<DraftData>>();

export function loadLeague(leagueId: string): Promise<League> {
  return cached(leagues, leagueId, () => sleeperProvider.load(leagueId));
}

export function loadSeasons(leagueId: string): Promise<LeagueSeason[]> {
  return cached(seasons, leagueId, () => sleeperProvider.seasons(leagueId));
}

export function loadTransactions(league: League): Promise<Transaction[]> {
  return cached(transactions, league.id, () => activityLoaders.transactions(league));
}

export function loadDraftData(league: League): Promise<DraftData> {
  return cached(drafts, league.id, () => activityLoaders.draftData(league));
}
