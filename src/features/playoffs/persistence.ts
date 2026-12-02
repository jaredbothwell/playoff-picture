import { z } from 'zod';
import { PREFIX, read, write } from '../../shell/storage';
import { emptyScenario, type Scenario, type SettingsOverrides } from './scenario';
import {
  legacySettingsOverridesSchema,
  scenarioSchema,
  settingsOverridesSchema,
} from './scenarioSchemas';

const PREFS_VERSION = 2;

export interface PlayoffPrefs {
  readonly scenario: Scenario;
  readonly overrides: SettingsOverrides;
}

const Envelope = z.looseObject({
  version: z.number().optional().catch(undefined),
  scenario: z.unknown().optional(),
  overrides: z.unknown().optional(),
  settings: z.unknown().optional(),
});

export function parsePlayoffPrefs(value: unknown): PlayoffPrefs | null {
  const envelope = Envelope.safeParse(value);
  if (!envelope.success) return null;
  const { version, scenario, overrides, settings } = envelope.data;
  const schema =
    version === PREFS_VERSION ? settingsOverridesSchema : legacySettingsOverridesSchema;
  return {
    scenario: scenarioSchema.catch(emptyScenario).parse(scenario),
    overrides: schema.catch({}).parse(overrides ?? settings ?? {}),
  };
}

export function loadPrefs(leagueId: string): PlayoffPrefs | null {
  return parsePlayoffPrefs(read(`${PREFIX}:league:${leagueId}`));
}

export function savePrefs(leagueId: string, prefs: PlayoffPrefs): void {
  write(`${PREFIX}:league:${leagueId}`, { version: PREFS_VERSION, ...prefs });
}
