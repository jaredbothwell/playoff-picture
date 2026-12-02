import { z } from 'zod';
import { ConsolationMode } from '../analytics/bracket';
import { lenientArray, lenientRecord } from '../data/validate';
import type { LeagueSeason } from '../domain/league';
import { NameMode } from '../ui/names';
import { keysWithPrefix, PREFIX, read, remove, write } from './storage';
import { ThemeMode } from './theme';

const LAST_LEAGUE = `${PREFIX}:last-league`;
const NAME_MODE = `${PREFIX}:name-display`;
const THEME_MODE = `${PREFIX}:theme`;
const SAVED_LEAGUES = `${PREFIX}:leagues`;
const MY_OWNERS = `${PREFIX}:my-owners`;
const CONSOLATION_MODES = `${PREFIX}:consolation-modes`;
const SIDEBAR = `${PREFIX}:sidebar-collapsed`;
const LEGACY_PREFS = `${PREFIX}:league:`;
const LEGACY_MY_TEAMS = `${PREFIX}:my-teams`;

export interface SavedLeague {
  readonly id: string;
  readonly name: string;
  readonly seasons: readonly LeagueSeason[];
}

const savedSeason = z.object({ id: z.string(), season: z.string() });

const savedLeague = z.object({
  id: z.string(),
  name: z.string(),
  seasons: lenientArray(savedSeason).catch([]),
});

const savedLeagues = lenientArray(savedLeague).catch([]);
const nameMode = z.enum(NameMode).catch(NameMode.Owner);
const themeMode = z.enum(ThemeMode).catch(ThemeMode.Auto);
const lastLeague = z.string().nullable().catch(null);
const sidebarCollapsed = z.boolean().catch(false);
const stringRecord = lenientRecord(z.string()).catch({});
const consolationModes = lenientRecord(z.enum(ConsolationMode)).catch({});
const legacyPrefs = z.looseObject({ myTeamId: z.string() });

export const parseSavedLeagues = (value: unknown): SavedLeague[] => savedLeagues.parse(value);
export const parseNameMode = (value: unknown): NameMode => nameMode.parse(value);
export const parseThemeMode = (value: unknown): ThemeMode => themeMode.parse(value);
export const parseLastLeague = (value: unknown): string | null => lastLeague.parse(value);
export const parseConsolationModes = (value: unknown): Record<string, ConsolationMode> =>
  consolationModes.parse(value);
export const parseSidebarCollapsed = (value: unknown): boolean => sidebarCollapsed.parse(value);
export const parseStringRecord = (value: unknown): Record<string, string> =>
  stringRecord.parse(value);

export function parseLegacyTeams(
  prefsByLeague: Readonly<Record<string, unknown>>,
  myTeams: unknown,
): Record<string, string> {
  const fromPrefs = Object.fromEntries(
    Object.entries(prefsByLeague).flatMap(([leagueId, prefs]) => {
      const parsed = legacyPrefs.safeParse(prefs);
      return parsed.success ? [[leagueId, parsed.data.myTeamId] as const] : [];
    }),
  );
  return { ...fromPrefs, ...parseStringRecord(myTeams) };
}

export const lastLeagueId = (): string | null => parseLastLeague(read(LAST_LEAGUE));
export const saveLastLeague = (leagueId: string): void => write(LAST_LEAGUE, leagueId);
export const clearLastLeague = (): void => remove(LAST_LEAGUE);

export const loadSavedLeagues = (): SavedLeague[] => parseSavedLeagues(read(SAVED_LEAGUES));
export const saveSavedLeagues = (leagues: readonly SavedLeague[]): void =>
  write(SAVED_LEAGUES, leagues);

export const loadNameMode = (): NameMode => parseNameMode(read(NAME_MODE));
export const saveNameMode = (mode: NameMode): void => write(NAME_MODE, mode);

export const loadThemeMode = (): ThemeMode => parseThemeMode(read(THEME_MODE));
export const saveThemeMode = (mode: ThemeMode): void => write(THEME_MODE, mode);

export const loadMyOwners = (): Record<string, string> => parseStringRecord(read(MY_OWNERS));
export const saveMyOwners = (owners: Readonly<Record<string, string>>): void =>
  write(MY_OWNERS, owners);

export const loadSidebarCollapsed = (): boolean => parseSidebarCollapsed(read(SIDEBAR));
export const saveSidebarCollapsed = (collapsed: boolean): void => write(SIDEBAR, collapsed);

export function loadLegacyTeams(): Record<string, string> {
  const prefs = Object.fromEntries(
    keysWithPrefix(LEGACY_PREFS).map((key) => [key.slice(LEGACY_PREFS.length), read(key)] as const),
  );
  return parseLegacyTeams(prefs, read(LEGACY_MY_TEAMS));
}

export const loadConsolationModes = (): Record<string, ConsolationMode> =>
  parseConsolationModes(read(CONSOLATION_MODES));
export const saveConsolationModes = (modes: Readonly<Record<string, ConsolationMode>>): void =>
  write(CONSOLATION_MODES, modes);
