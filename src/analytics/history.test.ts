import { describe, expect, it } from 'vitest';
import type { BracketMatch, Game, League } from '../domain/league';
import { randomLeague } from '../test/leagues';
import { allTimeHeadToHead, buildHistory } from './history';

const game = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}${away}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

const final = (champion: string, runnerUp: string): BracketMatch => ({
  round: 1,
  match: 1,
  placement: 1,
  slots: [
    { kind: 'team', teamId: champion },
    { kind: 'team', teamId: runnerUp },
  ],
  winner: champion,
  loser: runnerUp,
});

function season(year: string, games: Game[], champion: string, runnerUp: string): League {
  const base = randomLeague(1, 4, 0, 0);
  return {
    ...base,
    id: year,
    season: year,
    games,
    complete: true,
    firstWeek: 1,
    lastRegularWeek: 3,
    lastFinalWeek: 3,
    brackets: { winners: [final(champion, runnerUp)], consolation: [] },
  };
}

const s2024 = season(
  '2024',
  [
    game(1, '1', '2', 150, 100),
    game(1, '3', '4', 90, 95),
    game(2, '1', '3', 120, 110),
    game(2, '2', '4', 80, 130),
    game(3, '1', '4', 140, 141),
    game(3, '2', '3', 60, 100),
  ],
  '1',
  '4',
);
const s2025 = season(
  '2025',
  [
    game(1, '1', '2', 100, 101),
    game(1, '3', '4', 111, 105),
    game(2, '1', '3', 99, 98),
    game(2, '2', '4', 70, 72),
    game(3, '1', '4', 130, 100),
    game(3, '2', '3', 50, 60),
  ],
  '3',
  '1',
);

describe('buildHistory', () => {
  const history = buildHistory([s2025, s2024]);

  it('lists seasons newest first with champions and runners-up', () => {
    expect(history.seasons.map((s) => s.season)).toEqual(['2025', '2024']);
    expect(history.seasons[0]?.champion?.ownerKey).toBe('3');
    expect(history.seasons[1]?.champion?.ownerKey).toBe('1');
    expect(history.seasons[1]?.runnerUp?.ownerKey).toBe('4');
  });

  it('names the regular season leader and last place', () => {
    expect(history.seasons[1]?.leader?.ownerKey).toBe('4');
    expect(history.seasons[1]?.lastPlace?.ownerKey).toBe('2');
  });

  it('adds up each manager across seasons', () => {
    const one = history.managers.find((m) => m.key === '1');
    expect(one).toMatchObject({ wins: 4, losses: 2, titles: 1, runnerUps: 1, games: 6 });
    expect(one?.seasons).toHaveLength(2);
    expect(history.managers[0]?.titles).toBe(1);
  });

  it('finds single-game records', () => {
    expect(history.records.highScore).toMatchObject({ ownerKey: '1', value: 150, season: '2024' });
    expect(history.records.lowScore).toMatchObject({ ownerKey: '2', value: 50 });
    expect(history.records.biggestWin).toMatchObject({ ownerKey: '1', value: 50 });
    expect(history.records.closestWin).toMatchObject({ value: 1 });
    expect(history.records.highestLoss).toMatchObject({ ownerKey: '1', value: 140 });
    expect(history.records.lowestWin).toMatchObject({ value: 60 });
  });

  it('finds season and streak records', () => {
    expect(history.records.winStreak).toMatchObject({ ownerKey: '4', value: 3, season: '2024' });
    expect(history.records.mostPoints).toMatchObject({ ownerKey: '1', value: 410, season: '2024' });
    expect(history.records.bestSeason).toMatchObject({ ownerKey: '4', value: 1 });
  });
});

describe('allTimeHeadToHead', () => {
  it('combines meetings across seasons', () => {
    const records = allTimeHeadToHead([s2024, s2025], false);
    const oneVsTwo = records.get('1|2');
    expect(oneVsTwo).toMatchObject({ wins: 1, losses: 1, pointsFor: 250, pointsAgainst: 201 });
    expect(oneVsTwo?.games.map((g) => g.season)).toEqual(['2024', '2025']);
    expect(records.get('2|1')).toMatchObject({ wins: 1, losses: 1 });
  });
});
