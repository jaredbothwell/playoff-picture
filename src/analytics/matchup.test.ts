import { describe, expect, it } from 'vitest';
import type { Game, League, Lineup } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { findMatchup, MatchupStatus } from './matchup';

const lineup = (week: number, teamId: string): Lineup => ({
  week,
  teamId,
  starters: [{ playerId: '1', points: 10 }],
  bench: [],
});

const games: Game[] = [
  {
    id: '1-1',
    week: 1,
    home: 'a',
    away: 'b',
    status: { kind: 'final', homePoints: 100, awayPoints: 90 },
  },
  { id: '2-1', week: 2, home: 'a', away: 'b', status: { kind: 'scheduled' } },
  { id: '3-1', week: 3, home: 'a', away: 'b', status: { kind: 'scheduled' } },
];
const postseason: Game[] = [
  {
    id: '15-1',
    week: 15,
    home: 'a',
    away: 'b',
    status: { kind: 'final', homePoints: 120, awayPoints: 110 },
  },
];

function league(overrides: Partial<League> = {}): League {
  return {
    ...sleeperFixture(),
    games,
    postseasonGames: postseason,
    lineups: [lineup(1, 'a'), lineup(1, 'b'), lineup(2, 'a')],
    rosters: [
      { teamId: 'a', starters: ['10', '11'], bench: ['12'], reserve: ['13'], taxi: [] },
      { teamId: 'b', starters: ['20'], bench: ['21', '22'], reserve: [], taxi: ['23'] },
    ],
    liveWeek: { week: 2, scores: { '2-1': { homePoints: 40, awayPoints: 35 } } },
    ...overrides,
  };
}

describe('findMatchup', () => {
  it('returns the final score and both teams’ lineups for a finished game', () => {
    const detail = findMatchup(league(), '1-1');
    expect(detail).toMatchObject({
      status: MatchupStatus.Final,
      homePoints: 100,
      awayPoints: 90,
      postseason: false,
      homeWinProbability: null,
    });
    expect(detail?.home?.teamId).toBe('a');
    expect(detail?.away?.teamId).toBe('b');
  });

  it('shows live scores and a win chance for the game in progress, filling a missing lineup from the roster', () => {
    const detail = findMatchup(league(), '2-1');
    expect(detail).toMatchObject({ status: MatchupStatus.Live, homePoints: 40, awayPoints: 35 });
    expect(detail).toMatchObject({ homeCurrent: false, awayCurrent: true });
    expect(detail?.home?.starters).toHaveLength(1);
    expect(detail?.away?.starters.map((p) => p.playerId)).toEqual(['20']);
    expect(detail?.homeWinProbability).toBeGreaterThan(0);
    expect(detail?.homeWinProbability).toBeLessThan(1);
  });

  it('treats a future game as upcoming with no scores and shows each team’s current starters and bench', () => {
    const detail = findMatchup(league(), '3-1');
    expect(detail).toMatchObject({
      status: MatchupStatus.Upcoming,
      homePoints: null,
      awayPoints: null,
      homeCurrent: true,
      awayCurrent: true,
    });
    expect(detail?.home?.starters.map((p) => p.playerId)).toEqual(['10', '11']);
    expect(detail?.away?.bench.map((p) => p.playerId)).toEqual(['21', '22']);
    expect(detail?.home?.reserve?.map((p) => p.playerId)).toEqual(['13']);
    expect(detail?.away?.taxi?.map((p) => p.playerId)).toEqual(['23']);
  });

  it('moves players the roster has on IR out of the bench for the game in progress', () => {
    const week2: Lineup = {
      week: 2,
      teamId: 'a',
      starters: [{ playerId: '10', points: 5 }],
      bench: [
        { playerId: '12', points: 3 },
        { playerId: '13', points: 0 },
      ],
    };
    const detail = findMatchup(league({ lineups: [week2] }), '2-1');
    expect(detail?.home?.bench.map((p) => p.playerId)).toEqual(['12']);
    expect(detail?.home?.reserve?.map((p) => p.playerId)).toEqual(['13']);
  });

  it('has no lineup for a finished game that predates saved lineups, rather than showing today’s roster', () => {
    const detail = findMatchup(league({ lineups: [] }), '1-1');
    expect(detail).toMatchObject({ home: null, away: null, homeCurrent: false });
  });

  it('shows a finished game’s zero-scoring players who are on IR now under IR, but keeps scorers on the bench', () => {
    const week1: Lineup = {
      week: 1,
      teamId: 'a',
      starters: [{ playerId: '10', points: 5 }],
      bench: [
        { playerId: '12', points: 3 },
        { playerId: '13', points: 0 },
      ],
    };
    const quiet = findMatchup(league({ lineups: [week1] }), '1-1');
    expect(quiet?.home?.bench.map((p) => p.playerId)).toEqual(['12']);
    expect(quiet?.home?.reserve?.map((p) => p.playerId)).toEqual(['13']);
    const scored: Lineup = {
      ...week1,
      bench: [
        { playerId: '12', points: 3 },
        { playerId: '13', points: 7 },
      ],
    };
    const active = findMatchup(league({ lineups: [scored] }), '1-1');
    expect(active?.home?.bench.map((p) => p.playerId)).toEqual(['12', '13']);
    expect(active?.home?.reserve).toEqual([]);
  });

  it('finds playoff games and flags them as postseason', () => {
    expect(findMatchup(league(), '15-1')).toMatchObject({
      postseason: true,
      status: MatchupStatus.Final,
    });
  });

  it('returns null for an unknown game', () => {
    expect(findMatchup(league(), 'nope')).toBeNull();
  });
});
