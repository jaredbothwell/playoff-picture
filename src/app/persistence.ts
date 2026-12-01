import { HeadToHeadRule, type LeagueSeason } from '../domain/league';
import {
  MedianOutcome,
  Outcome,
  PointsMode,
  ProbabilityModel,
  type Scenario,
  type SolverSettings,
} from '../domain/scenario';
import { isRecord } from '../providers/guards';
import { NameMode, ThemeMode } from './display';

const PREFIX = 'playoff-picture';
const LAST_LEAGUE = `${PREFIX}:last-league`;
const NAME_MODE = `${PREFIX}:name-display`;
const THEME_MODE = `${PREFIX}:theme`;
const SAVED_LEAGUES = `${PREFIX}:leagues`;
const PREFS_VERSION = 2;

export interface SavedLeague {
  readonly id: string;
  readonly name: string;
  readonly seasons: readonly LeagueSeason[];
}

export interface LeaguePrefs {
  readonly scenario: Scenario;
  readonly overrides: Partial<SolverSettings>;
  readonly myTeamId: string | null;
}

function includes<T extends string>(values: readonly T[], value: unknown): value is T {
  return values.some((v) => v === value);
}

function parseLocks<T extends string>(value: unknown, allowed: readonly T[]): Record<string, T> {
  if (!isRecord(value)) return {};
  const out: Record<string, T> = {};
  for (const [key, v] of Object.entries(value)) if (includes(allowed, v)) out[key] = v;
  return out;
}

function parseSettings(value: unknown, legacy: boolean): Partial<SolverSettings> {
  if (!isRecord(value)) return {};
  const out: { -readonly [K in keyof SolverSettings]?: SolverSettings[K] } = {};
  const num = (k: string) => (typeof value[k] === 'number' ? value[k] : undefined);
  out.exactLimit = num('exactLimit');
  out.sampleCount = num('sampleCount');
  if (!legacy) out.maxWeeklyScore = num('maxWeeklyScore');
  if (typeof value['includeTies'] === 'boolean') out.includeTies = value['includeTies'];
  const model = value['probabilityModel'];
  if (includes(Object.values(ProbabilityModel), model)) out.probabilityModel = model;
  const points = value['pointsMode'];
  if (includes(Object.values(PointsMode), points)) out.pointsMode = points;
  const h2h = value['headToHead'];
  if (includes(Object.values(HeadToHeadRule), h2h)) out.headToHead = h2h;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function loadPrefs(leagueId: string): LeaguePrefs | null {
  const value = read(`${PREFIX}:league:${leagueId}`);
  if (!isRecord(value)) return null;
  const scenario = isRecord(value['scenario']) ? value['scenario'] : {};
  return {
    scenario: {
      gameLocks: parseLocks(scenario['gameLocks'], Object.values(Outcome)),
      medianLocks: parseLocks(scenario['medianLocks'], Object.values(MedianOutcome)),
    },
    overrides: parseSettings(
      value['overrides'] ?? value['settings'],
      value['version'] !== PREFS_VERSION,
    ),
    myTeamId: typeof value['myTeamId'] === 'string' ? value['myTeamId'] : null,
  };
}

export function savePrefs(leagueId: string, prefs: LeaguePrefs): void {
  write(`${PREFIX}:league:${leagueId}`, { version: PREFS_VERSION, ...prefs });
  write(LAST_LEAGUE, leagueId);
}

export function lastLeagueId(): string | null {
  const value = read(LAST_LEAGUE);
  return typeof value === 'string' ? value : null;
}

export function clearLastLeague(): void {
  try {
    localStorage.removeItem(LAST_LEAGUE);
  } catch {
    return;
  }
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
