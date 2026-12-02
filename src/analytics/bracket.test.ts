import { describe, expect, it } from 'vitest';
import type { BracketMatch, Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import {
  bracketRounds,
  biggestLoser,
  detectConsolationMode,
  podium,
  resolveConsolationMode,
} from './bracket';

const team = (teamId: string) => ({ kind: 'team', teamId }) as const;

const matches: BracketMatch[] = [
  { round: 1, match: 1, placement: null, slots: [team('1'), team('4')], winner: '1', loser: '4' },
  { round: 1, match: 2, placement: null, slots: [team('2'), team('3')], winner: '3', loser: '2' },
  {
    round: 2,
    match: 3,
    placement: 1,
    slots: [
      { kind: 'winnerOf', match: 1 },
      { kind: 'winnerOf', match: 2 },
    ],
    winner: null,
    loser: null,
  },
  {
    round: 2,
    match: 4,
    placement: 3,
    slots: [
      { kind: 'loserOf', match: 1 },
      { kind: 'loserOf', match: 2 },
    ],
    winner: null,
    loser: null,
  },
];

const game = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

function league(
  postseasonGames: Game[],
  roundType: League['playoff']['roundType'] = 'oneWeek',
): League {
  const base = sleeperFixture();
  return {
    ...base,
    lastRegularWeek: 14,
    postseasonGames,
    playoff: { ...base.playoff, roundType },
  };
}

describe('bracketRounds', () => {
  const rounds = bracketRounds(
    league([game(15, '1', '4', 120, 100), game(15, '3', '2', 110, 90)]),
    matches,
  );

  it('labels rounds from the final backwards and titles placement games', () => {
    expect(rounds.map((r) => r.label)).toEqual(['Semifinals', 'Final']);
    expect(rounds[1]?.matches.map((m) => m.title)).toEqual(['Championship', '3rd place']);
    expect(rounds[0]?.matches.map((m) => m.title)).toEqual([null, null]);
  });

  it('attaches each team’s score and the game to open, and marks the winner', () => {
    const first = rounds[0]?.matches[0];
    expect(first?.sides).toEqual([
      { kind: 'team', teamId: '1', points: 120 },
      { kind: 'team', teamId: '4', points: 100 },
    ]);
    expect(first?.gameId).toBe('15-1');
    expect(first?.winnerId).toBe('1');
  });

  it('describes teams still to be decided by the match that feeds them', () => {
    const final = rounds[1]?.matches[0];
    expect(final?.sides).toEqual([
      { kind: 'pending', label: 'Winner of match 1' },
      { kind: 'pending', label: 'Winner of match 2' },
    ]);
    expect(rounds[1]?.matches[1]?.sides[0]).toEqual({ kind: 'pending', label: 'Loser of match 1' });
    expect(final?.gameId).toBeNull();
  });

  it('adds both weeks together when a round is played over two weeks', () => {
    const two = bracketRounds(
      league(
        [game(15, '1', '4', 120, 100), game(16, '4', '1', 90, 95), game(15, '3', '2', 110, 90)],
        'twoWeekRounds',
      ),
      matches,
    );
    expect(two[0]?.matches[0]?.sides[0]).toMatchObject({ points: 215 });
    expect(two[0]?.matches[0]?.sides[1]).toMatchObject({ points: 190 });
  });

  it('shows no score before the game has been played', () => {
    const none = bracketRounds(league([]), matches);
    expect(none[0]?.matches[0]?.sides[0]).toMatchObject({ points: null });
  });

  it('returns nothing for an empty bracket', () => {
    expect(bracketRounds(league([]), [])).toEqual([]);
  });
});

describe('consolation and toilet bowl brackets', () => {
  const lowerAdvances: BracketMatch[] = [
    { round: 1, match: 1, placement: 1, slots: [team('5'), team('6')], winner: '5', loser: '6' },
  ];
  const higherAdvances: BracketMatch[] = [
    { round: 1, match: 1, placement: 1, slots: [team('5'), team('6')], winner: '6', loser: '5' },
  ];
  const played = league([game(15, '5', '6', 90, 130)]);

  it('treats the higher score as the winner in a standard consolation bracket', () => {
    const [round] = bracketRounds(played, higherAdvances, { consolation: true });
    expect(round?.matches[0]?.winnerId).toBe('6');
    expect(round?.matches[0]?.title).toBeNull();
  });

  it('treats the lower score as the one who advances in a toilet bowl', () => {
    const [round] = bracketRounds(played, lowerAdvances, {
      consolation: true,
      mode: 'toiletBowl',
    });
    expect(round?.matches[0]?.winnerId).toBe('5');
    expect(
      biggestLoser(bracketRounds(played, lowerAdvances, { consolation: true, mode: 'toiletBowl' })),
    ).toBe('5');
  });

  it('falls back to Sleeper’s recorded winner before the game is played', () => {
    const [round] = bracketRounds(league([]), lowerAdvances, { consolation: true });
    expect(round?.matches[0]?.winnerId).toBe('5');
  });

  it('detects which kind of bracket a league plays from how its decided games went', () => {
    const toilet = { ...played, brackets: { winners: [], consolation: lowerAdvances } };
    const standard = { ...played, brackets: { winners: [], consolation: higherAdvances } };
    expect(detectConsolationMode(toilet)).toBe('toiletBowl');
    expect(detectConsolationMode(standard)).toBe('consolation');
  });

  it('cannot tell before any consolation game has been played', () => {
    const none = { ...league([]), brackets: { winners: [], consolation: lowerAdvances } };
    expect(detectConsolationMode(none)).toBeNull();
  });
});

describe('resolveConsolationMode', () => {
  const lowerAdvances: BracketMatch[] = [
    { round: 1, match: 1, placement: 1, slots: [team('5'), team('6')], winner: '5', loser: '6' },
  ];
  const withSetting = (mode: 'consolation' | 'toiletBowl' | null, games: Game[]): League => {
    const base = league(games);
    return {
      ...base,
      playoff: { ...base.playoff, consolationMode: mode },
      brackets: { winners: [], consolation: lowerAdvances },
    };
  };

  it('uses the league’s own setting when no consolation game has been played', () => {
    expect(resolveConsolationMode(withSetting('toiletBowl', []))).toBe('toiletBowl');
    expect(resolveConsolationMode(withSetting('consolation', []))).toBe('consolation');
  });

  it('trusts what actually happened over the setting', () => {
    const played = [game(15, '5', '6', 90, 130)];
    expect(resolveConsolationMode(withSetting('consolation', played))).toBe('toiletBowl');
  });

  it('defaults to a standard consolation bracket when nothing is known', () => {
    expect(resolveConsolationMode(withSetting(null, []))).toBe('consolation');
  });
});

describe('podium', () => {
  it('reads the champion, runner-up and third place from placement games', () => {
    const decided: BracketMatch[] = matches.map((m) =>
      m.match === 3
        ? { ...m, winner: '1', loser: '3' }
        : m.match === 4
          ? { ...m, winner: '2', loser: '4' }
          : m,
    );
    expect(podium(decided)).toEqual({ champion: '1', runnerUp: '3', third: '2' });
  });

  it('is empty until the games are decided', () => {
    expect(podium(matches)).toEqual({ champion: null, runnerUp: null, third: null });
  });
});
