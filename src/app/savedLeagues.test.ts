import { describe, expect, it } from 'vitest';
import { findSaved, forgetLeague, rememberLeague, withSeasons } from './savedLeagues';

const current = { id: '300', name: 'Dynasty', season: '2026' };
const seasons = [
  { id: '300', season: '2026' },
  { id: '200', season: '2025' },
  { id: '100', season: '2024' },
];

describe('saved leagues', () => {
  it('saves a newly loaded league under its name and season', () => {
    expect(rememberLeague([], current)).toEqual([
      { id: '300', name: 'Dynasty', seasons: [{ id: '300', season: '2026' }] },
    ]);
  });

  it('picks up a rename when the latest season loads again', () => {
    const saved = rememberLeague([], current);
    expect(rememberLeague(saved, { ...current, name: 'Dynasty II' })[0]?.name).toBe('Dynasty II');
  });

  it('does not save a past season as a separate league', () => {
    const saved = withSeasons(rememberLeague([], current), '300', seasons);
    const after = rememberLeague(saved, { id: '200', name: 'Old name', season: '2025' });
    expect(after).toEqual(saved);
    expect(findSaved(after, '200')?.id).toBe('300');
  });

  it('merges an older saved season into the newer league once its history loads', () => {
    const older = rememberLeague([], { id: '200', name: 'Dynasty', season: '2025' });
    const both = rememberLeague(older, current);
    expect(both).toHaveLength(2);
    const merged = withSeasons(both, '300', seasons);
    expect(merged.map((s) => s.id)).toEqual(['300']);
    expect(merged[0]?.seasons).toEqual(seasons);
  });

  it('forgets only the removed league', () => {
    const saved = rememberLeague(rememberLeague([], current), {
      id: '900',
      name: 'Work league',
      season: '2026',
    });
    expect(forgetLeague(saved, '300').map((s) => s.name)).toEqual(['Work league']);
  });
});
