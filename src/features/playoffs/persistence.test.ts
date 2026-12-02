import { describe, expect, it } from 'vitest';
import { HeadToHeadRule } from '../../domain/league';
import { parsePlayoffPrefs } from './persistence';
import { PointsMode, ProbabilityModel, resolveSettings, type SolverSettings } from './scenario';

const base: SolverSettings = {
  exactLimit: 1024,
  sampleCount: 50000,
  probabilityModel: ProbabilityModel.Scoring,
  includeTies: false,
  pointsMode: PointsMode.Bounded,
  maxWeeklyScore: 200,
  headToHead: HeadToHeadRule.None,
};

describe('parsePlayoffPrefs', () => {
  it('reads current saved locks and settings', () => {
    const prefs = parsePlayoffPrefs({
      version: 2,
      scenario: { gameLocks: { '1-1': 'home' }, medianLocks: { '1:5': 'win' } },
      overrides: { exactLimit: 4096, maxWeeklyScore: 180, includeTies: true },
    });
    expect(prefs?.scenario).toEqual({
      gameLocks: { '1-1': 'home' },
      medianLocks: { '1:5': 'win' },
    });
    expect(prefs?.overrides).toEqual({ exactLimit: 4096, maxWeeklyScore: 180, includeTies: true });
  });

  it('drops locks with unknown outcomes but keeps the valid ones', () => {
    const prefs = parsePlayoffPrefs({
      version: 2,
      scenario: {
        gameLocks: { a: 'home', b: 'sideways', c: 4 },
        medianLocks: { x: 'loss', y: 'maybe' },
      },
    });
    expect(prefs?.scenario.gameLocks).toEqual({ a: 'home' });
    expect(prefs?.scenario.medianLocks).toEqual({ x: 'loss' });
  });

  it('ignores the weekly cap in prefs saved before it was versioned, and reads the old settings key', () => {
    const prefs = parsePlayoffPrefs({
      scenario: {},
      settings: { exactLimit: 2048, maxWeeklyScore: 999 },
    });
    expect(prefs?.overrides).toEqual({ exactLimit: 2048 });
  });

  it('resets invalid settings instead of failing, and rejects non-objects', () => {
    const prefs = parsePlayoffPrefs({
      version: 2,
      scenario: 'garbage',
      overrides: { exactLimit: -5, probabilityModel: 'dice' },
    });
    expect(prefs).toEqual({ scenario: { gameLocks: {}, medianLocks: {} }, overrides: {} });
    expect(parsePlayoffPrefs(null)).toBeNull();
    expect(parsePlayoffPrefs('x')).toBeNull();
  });
});

describe('resolveSettings', () => {
  it('overlays only the settings that were overridden', () => {
    const resolved = resolveSettings(base, { sampleCount: 100000, includeTies: true });
    expect(resolved).toEqual({ ...base, sampleCount: 100000, includeTies: true });
  });

  it('returns the defaults when nothing is overridden', () => {
    expect(resolveSettings(base, {})).toEqual(base);
  });
});
