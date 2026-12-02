import { describe, expect, it } from 'vitest';
import { sleeperFixture, testSettings } from '../../test/leagues';
import { solve } from './solver/solve';
import { emptyScenario } from './scenario';
import { liveScoresByDefault, withLiveWeek, type League } from '../../domain/league';

function withScores(league: League): League {
  const week = league.lastFinalWeek + 1;
  const games = league.games.filter((g) => g.week === week);
  return {
    ...league,
    liveWeek: {
      week,
      scores: Object.fromEntries(games.map((g) => [g.id, { homePoints: 130, awayPoints: 90 }])),
    },
  };
}

describe('live week scores', () => {
  const league = withScores(sleeperFixture());
  const week = league.lastFinalWeek + 1;

  it('treats the live week as final', () => {
    const live = withLiveWeek(league);
    expect(live.lastFinalWeek).toBe(week);
    expect(live.liveWeek).toBeNull();
    expect(live.games.filter((g) => g.week === week).every((g) => g.status.kind === 'final')).toBe(
      true,
    );
  });

  it('counts live results in the standings', () => {
    const game = league.games.find((g) => g.week === week);
    if (!game) throw new Error('fixture has no live-week games');
    const wins = (l: League, id: string) =>
      solve(l, emptyScenario, testSettings).result.teams.find((t) => t.teamId === id)?.record
        .wins ?? 0;
    expect(wins(withLiveWeek(league), game.home)).toBe(wins(league, game.home) + 1);
    expect(wins(withLiveWeek(league), game.away)).toBe(wins(league, game.away));
  });

  it('counts live scores by default only Monday through Wednesday', () => {
    const monday = new Date(2026, 10, 30, 23);
    const thursday = new Date(2026, 11, 3, 12);
    expect(liveScoresByDefault(league, monday)).toBe(true);
    expect(liveScoresByDefault(league, thursday)).toBe(false);
    expect(liveScoresByDefault({ ...league, liveWeek: null }, monday)).toBe(false);
  });
});
