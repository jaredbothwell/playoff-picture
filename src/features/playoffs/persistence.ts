import { HeadToHeadRule } from '../../domain/league';
import { isRecord } from '../../data/guards';
import { PREFIX, read, write } from '../../shell/storage';
import {
  MedianOutcome,
  Outcome,
  PointsMode,
  ProbabilityModel,
  type Scenario,
  type SolverSettings,
} from './scenario';

const PREFS_VERSION = 2;

export interface PlayoffPrefs {
  readonly scenario: Scenario;
  readonly overrides: Partial<SolverSettings>;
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
  const exactLimit = num('exactLimit');
  if (exactLimit !== undefined) out.exactLimit = exactLimit;
  const sampleCount = num('sampleCount');
  if (sampleCount !== undefined) out.sampleCount = sampleCount;
  const maxWeeklyScore = num('maxWeeklyScore');
  if (!legacy && maxWeeklyScore !== undefined) out.maxWeeklyScore = maxWeeklyScore;
  if (typeof value['includeTies'] === 'boolean') out.includeTies = value['includeTies'];
  const model = value['probabilityModel'];
  if (includes(Object.values(ProbabilityModel), model)) out.probabilityModel = model;
  const points = value['pointsMode'];
  if (includes(Object.values(PointsMode), points)) out.pointsMode = points;
  const h2h = value['headToHead'];
  if (includes(Object.values(HeadToHeadRule), h2h)) out.headToHead = h2h;
  return out;
}

export function loadPrefs(leagueId: string): PlayoffPrefs | null {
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
  };
}

export function savePrefs(leagueId: string, prefs: PlayoffPrefs): void {
  write(`${PREFIX}:league:${leagueId}`, { version: PREFS_VERSION, ...prefs });
}
