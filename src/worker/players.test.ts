import { describe, expect, it } from 'vitest';
import { slimPlayers } from './players';

describe('slimPlayers', () => {
  const raw = {
    '4881': {
      full_name: 'Some Runner',
      team: 'SEA',
      position: 'RB',
      fantasy_positions: ['RB'],
      injury_status: null,
      news_updated: 1,
    },
    '6813': {
      first_name: 'Wide',
      last_name: 'Out',
      team: null,
      position: 'WR',
      fantasy_positions: ['WR', 'RB'],
    },
    LAR: {
      first_name: 'Los Angeles',
      last_name: 'Rams',
      team: 'LAR',
      position: 'DEF',
      fantasy_positions: ['DEF'],
    },
    '9999': { full_name: 'No Position', team: 'NYJ', position: null, fantasy_positions: null },
    '1234': { position: 'QB' },
  };

  it('keeps only the fields the app uses, in a compact shape', () => {
    const slim = slimPlayers(raw, 42);
    expect(slim.updatedAt).toBe(42);
    expect(slim.players['4881']).toEqual(['Some Runner', 'SEA', ['RB']]);
    expect(slim.players['6813']).toEqual(['Wide Out', null, ['WR', 'RB']]);
    expect(slim.players['LAR']).toEqual(['Los Angeles Rams', 'LAR', ['DEF']]);
  });

  it('drops players that have no fantasy position and falls back to the id as a name', () => {
    const slim = slimPlayers(raw, 1);
    expect(slim.players['9999']).toBeUndefined();
    expect(slim.players['1234']).toEqual(['1234', null, ['QB']]);
  });

  it('rejects a response that is not a map of players', () => {
    expect(() => slimPlayers([], 1)).toThrow();
    expect(() => slimPlayers('nope', 1)).toThrow();
  });
});
