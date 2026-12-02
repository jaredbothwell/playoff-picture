import { describe, expect, it } from 'vitest';
import type { BracketMatch, Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { bracketRounds } from './bracket';
import { bracketLayout } from './bracketLayout';

const team = (teamId: string, from?: { kind: 'winnerOf' | 'loserOf'; match: number }) =>
  from ? ({ kind: 'team', teamId, from } as const) : ({ kind: 'team', teamId } as const);

const sixTeam: BracketMatch[] = [
  { round: 1, match: 1, placement: null, slots: [team('3'), team('6')], winner: null, loser: null },
  { round: 1, match: 2, placement: null, slots: [team('4'), team('5')], winner: null, loser: null },
  {
    round: 2,
    match: 3,
    placement: null,
    slots: [team('1'), { kind: 'winnerOf', match: 1 }],
    winner: null,
    loser: null,
  },
  {
    round: 2,
    match: 4,
    placement: null,
    slots: [team('2'), { kind: 'winnerOf', match: 2 }],
    winner: null,
    loser: null,
  },
  {
    round: 2,
    match: 5,
    placement: 5,
    slots: [
      { kind: 'loserOf', match: 1 },
      { kind: 'loserOf', match: 2 },
    ],
    winner: null,
    loser: null,
  },
  {
    round: 3,
    match: 6,
    placement: 1,
    slots: [
      { kind: 'winnerOf', match: 3 },
      { kind: 'winnerOf', match: 4 },
    ],
    winner: null,
    loser: null,
  },
  {
    round: 3,
    match: 7,
    placement: 3,
    slots: [
      { kind: 'loserOf', match: 3 },
      { kind: 'loserOf', match: 4 },
    ],
    winner: null,
    loser: null,
  },
];

const league = (games: Game[] = []): League => ({
  ...sleeperFixture(),
  lastRegularWeek: 14,
  postseasonGames: games,
});

const layout = bracketLayout(bracketRounds(league(), sixTeam));
const at = (key: string) => layout.nodes.find((n) => n.key === key);

describe('bracketLayout', () => {
  it('adds a bye entry in the first round for each team that skips it', () => {
    const byes = layout.nodes.filter((n) => n.kind === 'bye');
    expect(byes.map((n) => n.teamId)).toEqual(['1', '2']);
    expect(byes.every((n) => n.column === 1)).toBe(true);
  });

  it('spaces the four first-round entries evenly and centers each later match between its feeders', () => {
    const firstRound = layout.nodes
      .filter((n) => n.column === 1)
      .map((n) => n.y)
      .sort((a, b) => a - b);
    expect(firstRound).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(at('match-3')?.y).toBe(1);
    expect(at('match-4')?.y).toBe(3);
    expect(at('match-6')?.y).toBe(2);
  });

  it('offsets both first-round games from their second-round game by the same distance', () => {
    const distance = (from: string, to: string) => Math.abs((at(to)?.y ?? 0) - (at(from)?.y ?? 0));
    expect(distance('match-1', 'match-3')).toBe(distance('match-2', 'match-4'));
  });

  it('connects each feeder to the match it feeds, including byes', () => {
    const links = layout.links.map((l) => `${l.from}>${l.to}`);
    expect(links).toContain('match-1>match-3');
    expect(links).toContain('match-2>match-4');
    expect(links).toContain('match-3>match-6');
    expect(links).toContain('match-4>match-6');
    expect(links).toContain('bye-3-1>match-3');
    expect(links).toContain('bye-4-2>match-4');
    expect(layout.links).toHaveLength(6);
  });

  it('puts third and fifth place games below every other match, in their own rounds', () => {
    const treeBottom = Math.max(
      ...layout.nodes.filter((n) => !['match-5', 'match-7'].includes(n.key)).map((n) => n.y),
    );
    expect(at('match-5')?.y).toBeGreaterThan(treeBottom);
    expect(at('match-7')?.y).toBeGreaterThan(treeBottom);
    expect(at('match-5')?.column).toBe(2);
    expect(at('match-7')?.column).toBe(3);
    expect(layout.rows).toBe(5);
  });

  it('keeps links from the placement games out of the tree', () => {
    expect(layout.links.some((l) => l.to === 'match-5' || l.to === 'match-7')).toBe(false);
  });

  it('is empty for an empty bracket', () => {
    expect(bracketLayout([])).toEqual({ columns: 0, rows: 0, nodes: [], links: [] });
  });
});

describe('bracket feeds from decided brackets', () => {
  it('still links a later-round team to the match it came from when Sleeper fills in the team id', () => {
    const decided: BracketMatch[] = [
      {
        round: 1,
        match: 1,
        placement: null,
        slots: [team('3'), team('6')],
        winner: '3',
        loser: '6',
      },
      {
        round: 1,
        match: 2,
        placement: null,
        slots: [team('4'), team('5')],
        winner: '4',
        loser: '5',
      },
      {
        round: 2,
        match: 3,
        placement: 1,
        slots: [
          team('3', { kind: 'winnerOf', match: 1 }),
          team('4', { kind: 'winnerOf', match: 2 }),
        ],
        winner: '3',
        loser: '4',
      },
    ];
    const result = bracketLayout(bracketRounds(league(), decided));
    expect(result.nodes.filter((n) => n.kind === 'bye')).toEqual([]);
    expect(result.links.map((l) => `${l.from}>${l.to}`).sort()).toEqual([
      'match-1>match-3',
      'match-2>match-3',
    ]);
  });
});
