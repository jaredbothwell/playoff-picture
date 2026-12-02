import { describe, expect, it } from 'vitest';
import { DraftStatus, DraftType, type Draft, type DraftPick } from '../domain/draft';
import type { League, Lineup } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import {
  analyzeDraft,
  draftBoard,
  draftCapital,
  letterGrade,
  nonIncreasingFit,
  overallPick,
  PickVerdict,
  valueOverReplacement,
  startersPerPosition,
} from './draft';

const pick = (pickNo: number, over: Partial<DraftPick> = {}): DraftPick => ({
  pickNo,
  round: Math.ceil(pickNo / 2),
  slot: pickNo % 2 === 1 ? 1 : 2,
  teamId: pickNo % 2 === 1 ? '1' : '2',
  playerId: `p${pickNo}`,
  keeper: false,
  name: `Player ${pickNo}`,
  position: 'RB',
  nflTeam: null,
  amount: null,
  ...over,
});

const baseDraft: Draft = {
  id: 'd',
  season: '2026',
  type: DraftType.Linear,
  status: DraftStatus.Complete,
  rounds: 2,
  teamCount: 2,
  slotTeams: ['1', '2'],
  startTime: null,
  picks: [],
  trades: [],
};

describe('helpers', () => {
  it('fits a non-increasing curve', () => {
    expect(nonIncreasingFit([10, 5, 8, 2])).toEqual([10, 6.5, 6.5, 2]);
    expect(nonIncreasingFit([])).toEqual([]);
  });

  it('assigns letter grades by standard deviations from the average', () => {
    expect(letterGrade(2)).toBe('A+');
    expect(letterGrade(0.1)).toBe('B');
    expect(letterGrade(-0.7)).toBe('C');
    expect(letterGrade(-3)).toBe('F');
  });

  it('spreads flex slots over the positions they accept', () => {
    const starters = startersPerPosition(['QB', 'RB', 'RB', 'FLEX', 'BN']);
    expect(starters.get('QB')).toBe(1);
    expect(starters.get('RB')).toBeCloseTo(2 + 1 / 3);
    expect(starters.get('TE')).toBeCloseTo(1 / 3);
  });

  it('credits only the weekly points above the last starter at each position', () => {
    const week = (scores: Record<string, number>) => new Map(Object.entries(scores));
    const weeks = new Map([
      [1, week({ a: 30, b: 20, c: 10, d: 4 })],
      [2, week({ a: 5, b: 20, c: 25 })],
    ]);
    const vor = valueOverReplacement(weeks, () => 'RB', new Map([['RB', 1]]), 2);
    expect(vor.get('a')).toBe(10);
    expect(vor.get('b')).toBeUndefined();
    expect(vor.get('c')).toBe(5);
  });
});

describe('analyzeDraft', () => {
  const league: League = (() => {
    const fixture = sleeperFixture();
    const lineups: Lineup[] = [1, 2, 3, 4].map((week) => ({
      week,
      teamId: '1',
      starters: [
        { playerId: 'p1', points: 5 },
        { playerId: 'p2', points: 30 },
        { playerId: 'p3', points: 20 },
        { playerId: 'p4', points: 2 },
      ],
      bench: [],
    }));
    return {
      ...fixture,
      rosterPositions: ['RB', 'BN'],
      firstWeek: 1,
      lastFinalWeek: 4,
      lineups,
    };
  })();
  const draft: Draft = {
    ...baseDraft,
    teamCount: 2,
    picks: [pick(1), pick(2), pick(3), pick(4, { keeper: true })],
  };
  const analysis = analyzeDraft(draft, league);

  it('needs enough weeks played before grading', () => {
    expect(analysis.ready).toBe(true);
    expect(analyzeDraft(draft, { ...league, lastFinalWeek: 1 }).ready).toBe(false);
  });

  it('flags late picks that outproduce early ones as steals and the reverse as reaches', () => {
    expect(analysis.picks.get(2)?.value).toBeGreaterThan(0);
    expect(analysis.picks.get(1)?.value).toBeLessThan(0);
    expect(analysis.picks.get(4)?.verdict).toBe(PickVerdict.Keeper);
  });

  it('leaves kickers and defenses out of the grading', () => {
    const withKicker: Draft = {
      ...draft,
      picks: [pick(1), pick(2), pick(3), pick(4, { position: 'K' })],
    };
    const graded = analyzeDraft(withKicker, league).picks.get(4);
    expect(graded?.verdict).toBe(PickVerdict.Ungraded);
    expect(graded?.value).toBe(0);
  });

  it('ranks drafted players by production above replacement', () => {
    expect(analysis.picks.get(2)?.finish).toBe(1);
    expect(analysis.picks.get(1)?.finish).toBe(3);
  });

  it('grades each team on the curve', () => {
    expect(analysis.teams).toHaveLength(2);
    expect(analysis.teams[0]?.rank).toBe(1);
    expect(analysis.teams[0]?.value).toBeGreaterThanOrEqual(analysis.teams[1]?.value ?? 0);
  });
});

describe('draftBoard', () => {
  it('numbers snake picks by reversing even rounds', () => {
    const snake = { ...baseDraft, type: DraftType.Snake, teamCount: 3, rounds: 2 };
    expect(overallPick(snake, 1, 1)).toBe(1);
    expect(overallPick(snake, 2, 1)).toBe(6);
    expect(overallPick(snake, 2, 3)).toBe(4);
    expect(overallPick({ ...snake, type: DraftType.Linear }, 2, 1)).toBe(4);
  });

  it('shows who owns traded picks before the draft happens', () => {
    const draft: Draft = {
      ...baseDraft,
      status: DraftStatus.PreDraft,
      trades: [
        {
          season: '2026',
          round: 1,
          originalTeamId: '1',
          ownerTeamId: '2',
          previousOwnerTeamId: '1',
        },
      ],
    };
    const board = draftBoard(draft);
    expect(board[0]?.[0]).toMatchObject({ slotTeamId: '1', ownerTeamId: '2', pick: null });
    expect(board[1]?.[0]).toMatchObject({ slotTeamId: '1', ownerTeamId: '1' });
  });
});

describe('draftCapital', () => {
  it('moves traded picks to their new owner', () => {
    const capital = draftCapital(
      '2027',
      2,
      ['1', '2'],
      [
        {
          season: '2027',
          round: 1,
          originalTeamId: '1',
          ownerTeamId: '2',
          previousOwnerTeamId: '1',
        },
        {
          season: '2028',
          round: 2,
          originalTeamId: '2',
          ownerTeamId: '1',
          previousOwnerTeamId: '2',
        },
      ],
    );
    const one = capital.find((c) => c.teamId === '1');
    const two = capital.find((c) => c.teamId === '2');
    expect(one?.owned).toEqual([{ round: 2, originalTeamId: '1', acquired: false }]);
    expect(one?.tradedAway).toEqual([{ round: 1, toTeamId: '2' }]);
    expect(two?.owned).toContainEqual({ round: 1, originalTeamId: '1', acquired: true });
    expect(two?.owned).toHaveLength(3);
  });
});
