import { describe, expect, it } from 'vitest';
import type { Game, League, Lineup } from '../domain/league';
import type { PlayerDirectory } from '../domain/player';
import { sleeperFixture } from '../test/leagues';
import {
  lineupReport,
  lineupSwaps,
  maxPossible,
  optimalLineup,
  slotAccepts,
  startingSlots,
} from './lineups';

const directory: PlayerDirectory = new Map(
  [
    ['q1', 'QB'],
    ['q2', 'QB'],
    ['r1', 'RB'],
    ['r2', 'RB'],
    ['w1', 'WR'],
    ['t1', 'TE'],
  ].map(([id, pos]) => [
    id ?? '',
    { id: id ?? '', name: id ?? '', team: null, positions: [pos ?? ''] },
  ]),
);

const player = (playerId: string, points: number) => ({ playerId, points });

describe('slots', () => {
  it('ignores bench, reserve and taxi positions', () => {
    expect(startingSlots(['QB', 'RB', 'FLEX', 'BN', 'BN', 'IR', 'TAXI'])).toEqual([
      'QB',
      'RB',
      'FLEX',
    ]);
  });

  it('knows which positions each slot accepts', () => {
    expect(slotAccepts('FLEX', ['WR'])).toBe(true);
    expect(slotAccepts('FLEX', ['QB'])).toBe(false);
    expect(slotAccepts('SUPER_FLEX', ['QB'])).toBe(true);
    expect(slotAccepts('REC_FLEX', ['RB'])).toBe(false);
  });
});

describe('optimalLineup', () => {
  it('starts the best eligible players, using the flex for the best leftover', () => {
    const result = optimalLineup(
      ['QB', 'RB', 'FLEX'],
      [player('q1', 10), player('r1', 5), player('w1', 8)],
      [player('q2', 30), player('r2', 12), player('t1', 9)],
      directory,
    );
    expect(result.picks.map((p) => p.playerId)).toEqual(['q2', 'r2', 't1']);
    expect(result.total).toBe(30 + 12 + 9);
  });

  it('gives a team defense a slot even though it has no entry in the player list', () => {
    const result = optimalLineup(['DEF'], [player('LAR', 4)], [player('SEA', 15)], directory);
    expect(result.picks[0]).toMatchObject({ playerId: 'SEA', points: 15 });
  });

  it('keeps a starter whose position is unknown in the slot they played', () => {
    const result = optimalLineup(
      ['QB', 'RB'],
      [player('9001', 20), player('r1', 5)],
      [],
      directory,
    );
    expect(result.picks.map((p) => p.playerId)).toEqual(['9001', 'r1']);
  });

  it('cannot start a bench player whose position is unknown and ignores empty slots', () => {
    const result = optimalLineup(
      ['QB', 'RB'],
      [player('0', 0), player('r1', 5)],
      [player('9002', 40)],
      directory,
    );
    expect(result.picks.map((p) => p.playerId)).toEqual([null, 'r1']);
  });
});

function leagueWith(lineups: Lineup[], games: Game[]): League {
  const base = sleeperFixture();
  const teams = ['a', 'b'].map((id) => ({
    id,
    name: id,
    ownerId: id,
    ownerName: id,
    avatarUrl: null,
    divisionId: null,
  }));
  return { ...base, teams, games, lineups, rosterPositions: ['QB', 'RB', 'BN', 'BN'] };
}

describe('lineupReport', () => {
  const lineups: Lineup[] = [
    {
      week: 1,
      teamId: 'a',
      starters: [player('q1', 10), player('r1', 5)],
      bench: [player('q2', 25), player('r2', 2)],
    },
    {
      week: 1,
      teamId: 'b',
      starters: [player('q1', 12), player('r1', 6)],
      bench: [player('r2', 1)],
    },
  ];
  const games: Game[] = [
    {
      id: '1-1',
      week: 1,
      home: 'a',
      away: 'b',
      status: { kind: 'final', homePoints: 15, awayPoints: 18 },
    },
  ];
  const report = lineupReport(leagueWith(lineups, games), directory);

  it('compares what was started with the best possible lineup', () => {
    const a = report.weeks.find((w) => w.teamId === 'a');
    expect(a).toMatchObject({ actual: 15, benchPoints: 27, pointsLeft: 15 });
    expect(a?.optimal.total).toBe(25 + 5);
    expect(a?.efficiency).toBeCloseTo(15 / 30, 6);
  });

  it('summarizes efficiency and the worst week per team', () => {
    const a = report.teams.find((t) => t.teamId === 'a');
    expect(a).toMatchObject({ weeks: 1, actual: 15, optimal: 30, pointsLeft: 15 });
    expect(a?.worst?.week).toBe(1);
    const b = report.teams.find((t) => t.teamId === 'b');
    expect(b?.efficiency).toBe(1);
    expect(b?.worst).toBeNull();
  });

  it('counts a loss that a better lineup would have turned into a win', () => {
    expect(report.teams.find((t) => t.teamId === 'a')?.winsLost).toBe(1);
    expect(report.teams.find((t) => t.teamId === 'b')?.winsLost).toBe(0);
  });

  it('reports nothing when the league has no starting slots', () => {
    const empty = lineupReport({ ...leagueWith(lineups, games), rosterPositions: [] }, directory);
    expect(empty.weeks).toEqual([]);
  });
});

describe('lineupSwaps', () => {
  it('pairs each bench player who should have started with the starter they should have replaced', () => {
    const lineup: Lineup = {
      week: 1,
      teamId: 'a',
      starters: [player('q1', 10), player('r1', 5)],
      bench: [player('q2', 25), player('r2', 2)],
    };
    const league = leagueWith([lineup], []);
    const stats = lineupReport(league, directory).weeks[0];
    expect(stats && lineupSwaps(stats)).toEqual([
      { start: player('q2', 25), bench: player('q1', 10) },
    ]);
  });

  it('suggests nothing when the lineup was already optimal', () => {
    const lineup: Lineup = {
      week: 1,
      teamId: 'a',
      starters: [player('q2', 25), player('r1', 5)],
      bench: [player('q1', 10)],
    };
    const stats = lineupReport(leagueWith([lineup], []), directory).weeks[0];
    expect(stats && lineupSwaps(stats)).toEqual([]);
  });
});

describe('maxPossible', () => {
  it('is the best lineup total, and never less than what was actually scored', () => {
    const slots = ['QB', 'RB'];
    const missed: Lineup = {
      week: 1,
      teamId: 'a',
      starters: [player('q1', 10), player('r1', 5)],
      bench: [player('q2', 25)],
    };
    expect(maxPossible(slots, missed, directory)).toBe(30);
    const perfect: Lineup = { ...missed, starters: [player('q2', 25), player('r1', 5)], bench: [] };
    expect(maxPossible(slots, perfect, directory)).toBe(30);
  });
});
