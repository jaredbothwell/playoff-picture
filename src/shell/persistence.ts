import type { LeagueSeason } from '../domain/league';
import { isRecord } from '../data/guards';
import { NameMode } from '../ui/names';
import { keysWithPrefix, PREFIX, read, remove, write } from './storage';
import { ThemeMode } from './theme';

const LAST_LEAGUE = `${PREFIX}:last-league`;
const NAME_MODE = `${PREFIX}:name-display`;
const THEME_MODE = `${PREFIX}:theme`;
const SAVED_LEAGUES = `${PREFIX}:leagues`;
const MY_OWNERS = `${PREFIX}:my-owners`;
const SIDEBAR = `${PREFIX}:sidebar-collapsed`;
const LEGACY_PREFS = `${PREFIX}:league:`;
const LEGACY_MY_TEAMS = `${PREFIX}:my-teams`;

export interface SavedLeague {
  readonly id: string;
  readonly name: string;
  readonly seasons: readonly LeagueSeason[];
}

export function lastLeagueId(): string | null {
  const value = read(LAST_LEAGUE);
  return typeof value === 'string' ? value : null;
}

export function saveLastLeague(leagueId: string): void {
  write(LAST_LEAGUE, leagueId);
}

export function clearLastLeague(): void {
  remove(LAST_LEAGUE);
}

function parseSeason(value: unknown): LeagueSeason | null {
  if (!isRecord(value)) return null;
  const { id, season } = value;
  return typeof id === 'string' && typeof season === 'string' ? { id, season } : null;
}

function parseSavedLeague(value: unknown): SavedLeague | null {
  if (!isRecord(value)) return null;
  const { id, name, seasons } = value;
  if (typeof id !== 'string' || typeof name !== 'string') return null;
  return {
    id,
    name,
    seasons: Array.isArray(seasons) ? seasons.map(parseSeason).filter((s) => s !== null) : [],
  };
}

export function loadSavedLeagues(): SavedLeague[] {
  const value = read(SAVED_LEAGUES);
  return Array.isArray(value) ? value.map(parseSavedLeague).filter((l) => l !== null) : [];
}

export function saveSavedLeagues(leagues: readonly SavedLeague[]): void {
  write(SAVED_LEAGUES, leagues);
}

export function loadNameMode(): NameMode {
  const value = read(NAME_MODE);
  return value === NameMode.Team ? NameMode.Team : NameMode.Owner;
}

export function saveNameMode(mode: NameMode): void {
  write(NAME_MODE, mode);
}

export function loadThemeMode(): ThemeMode {
  const value = read(THEME_MODE);
  return value === ThemeMode.Light || value === ThemeMode.Dark ? value : ThemeMode.Auto;
}

export function saveThemeMode(mode: ThemeMode): void {
  write(THEME_MODE, mode);
}

function stringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

export function loadMyOwners(): Record<string, string> {
  return stringRecord(read(MY_OWNERS));
}

export function saveMyOwners(owners: Readonly<Record<string, string>>): void {
  write(MY_OWNERS, owners);
}

export function loadLegacyTeams(): Record<string, string> {
  const fromPrefs = Object.fromEntries(
    keysWithPrefix(LEGACY_PREFS).flatMap((key) => {
      const prefs = read(key);
      const teamId = isRecord(prefs) ? prefs['myTeamId'] : null;
      return typeof teamId === 'string' ? [[key.slice(LEGACY_PREFS.length), teamId]] : [];
    }),
  );
  return { ...fromPrefs, ...stringRecord(read(LEGACY_MY_TEAMS)) };
}

export function loadSidebarCollapsed(): boolean {
  return read(SIDEBAR) === true;
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  write(SIDEBAR, collapsed);
}
