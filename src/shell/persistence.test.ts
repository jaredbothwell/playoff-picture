import { describe, expect, it } from 'vitest';
import {
  parseLastLeague,
  parseLegacyTeams,
  parseNameMode,
  parseSavedLeagues,
  parseSidebarCollapsed,
  parseStringRecord,
  parseThemeMode,
} from './persistence';

describe('saved leagues', () => {
  it('keeps valid leagues and drops malformed leagues and seasons individually', () => {
    const parsed = parseSavedLeagues([
      {
        id: '1',
        name: 'Dynasty',
        seasons: [{ id: '1', season: '2026' }, { id: 2 }, { season: '2024' }, null],
      },
      { id: '2' },
      'nope',
      { id: '3', name: 'No seasons' },
    ]);
    expect(parsed).toEqual([
      { id: '1', name: 'Dynasty', seasons: [{ id: '1', season: '2026' }] },
      { id: '3', name: 'No seasons', seasons: [] },
    ]);
  });

  it('returns an empty list for anything that is not a list', () => {
    for (const bad of [null, undefined, {}, 'x', 4]) expect(parseSavedLeagues(bad)).toEqual([]);
  });
});

describe('display preferences', () => {
  it('falls back to username names and automatic theme for unknown values', () => {
    expect(parseNameMode('team')).toBe('team');
    expect(parseNameMode('nonsense')).toBe('owner');
    expect(parseNameMode(null)).toBe('owner');
    expect(parseThemeMode('dark')).toBe('dark');
    expect(parseThemeMode('purple')).toBe('auto');
  });

  it('treats only a real boolean as the collapsed sidebar and only a string as the last league', () => {
    expect(parseSidebarCollapsed(true)).toBe(true);
    expect(parseSidebarCollapsed('true')).toBe(false);
    expect(parseLastLeague('123')).toBe('123');
    expect(parseLastLeague(123)).toBeNull();
  });
});

describe('string records', () => {
  it('keeps string values and drops the rest', () => {
    expect(parseStringRecord({ a: 'x', b: 2, c: null, d: 'y' })).toEqual({ a: 'x', d: 'y' });
    expect(parseStringRecord([1, 2])).toEqual({});
    expect(parseStringRecord(null)).toEqual({});
  });
});

describe('legacy my-team migration', () => {
  it('combines the old per-league prefs with the old my-teams map, preferring the map', () => {
    const result = parseLegacyTeams(
      { '100': { myTeamId: '3', scenario: {} }, '200': { myTeamId: 7 }, '300': 'junk' },
      { '100': '5', '400': '1' },
    );
    expect(result).toEqual({ '100': '5', '400': '1' });
    expect(parseLegacyTeams({ '100': { myTeamId: '3' } }, null)).toEqual({ '100': '3' });
  });
});
