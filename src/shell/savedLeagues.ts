import type { LeagueSeason } from '../domain/league';
import type { SavedLeague } from './persistence';

interface LoadedLeague {
  readonly id: string;
  readonly name: string;
  readonly season: string;
}

export function findSaved(
  saved: readonly SavedLeague[],
  leagueId: string,
): SavedLeague | undefined {
  return saved.find((s) => s.id === leagueId || s.seasons.some((x) => x.id === leagueId));
}

export function rememberLeague(
  saved: readonly SavedLeague[],
  league: LoadedLeague,
): readonly SavedLeague[] {
  const existing = findSaved(saved, league.id);
  if (!existing) {
    return [
      ...saved,
      { id: league.id, name: league.name, seasons: [{ id: league.id, season: league.season }] },
    ];
  }
  if (existing.id !== league.id || existing.name === league.name) return saved;
  return saved.map((s) => (s === existing ? { ...s, name: league.name } : s));
}

export function withSeasons(
  saved: readonly SavedLeague[],
  headId: string,
  seasons: readonly LeagueSeason[],
): readonly SavedLeague[] {
  const olderIds = new Set(seasons.map((s) => s.id).filter((id) => id !== headId));
  return saved
    .filter((s) => !olderIds.has(s.id))
    .map((s) => (s.id === headId ? { ...s, seasons } : s));
}

export function forgetLeague(saved: readonly SavedLeague[], id: string): readonly SavedLeague[] {
  return saved.filter((s) => s.id !== id);
}
