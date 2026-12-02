import { describe, expect, it } from 'vitest';
import type { Game, League } from '../domain/league';
import { sleeperFixture } from '../test/leagues';
import { seasonMatrix } from './matrix';
import { teamSeason } from './teamSeason';

const final = (week: number, home: string, away: string, hp: number, ap: number): Game => ({
  id: `${week}-${home}`,
  week,
  home,
  away,
  status: { kind: 'final', homePoints: hp, awayPoints: ap },
});

function tiny(): League {
  const base = sleeperFixture();
  const teams = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    name: id,
    ownerId: id,
    ownerName: id,
    avatarUrl: null,
    divisionId: null,
  }));
  const games: Game[] = [
    final(1, 'a', 'b', 100, 90),
    final(1, 'c', 'd', 80, 120),
    final(2, 'a', 'c', 70, 110),
    final(2, 'b', 'd', 95, 85),
    { id: '3-a', week: 3, home: 'a', away: 'd', status: { kind: 'scheduled' } },
    { id: '3-b', week: 3, home: 'b', away: 'c', status: { kind: 'scheduled' } },
  ];
  return { ...base, teams, games, firstWeek: 1, lastRegularWeek: 3, lastFinalWeek: 2 };
}

describe('seasonMatrix', () => {
  it('lines each team up against its opponent every week with results and odds', () => {
    const matrix = seasonMatrix(tiny(), true);
    expect(matrix.weeks).toEqual([1, 2, 3]);
    const a = matrix.rows.find((r) => r.teamId === 'a');
    expect(a?.cells.map((c) => c?.opponentId)).toEqual(['b', 'c', 'd']);
    expect(a?.cells.map((c) => c?.result)).toEqual(['W', 'L', null]);
    expect(a?.cells[2]?.winProbability).toBeCloseTo(0.5, 5);
    expect(a?.cells[0]?.winProbability).toBeNull();
  });

  it('marks a week with no game for a team as a bye', () => {
    const league = tiny();
    const matrix = seasonMatrix({ ...league, lastRegularWeek: 4 }, true);
    expect(matrix.rows[0]?.cells[3]).toBeNull();
  });
});

describe('teamSeason', () => {
  it('ranks weekly scores against the league and summarizes the season', () => {
    const season = teamSeason(tiny(), 'a', true);
    expect(season?.weekly.map((w) => w.rank)).toEqual([2, 4]);
    expect(season?.weekly[0]?.leagueAverage).toBe(97.5);
    expect(season?.pointsPerGame).toBe(85);
    expect(season?.best).toEqual({ week: 1, points: 100 });
    expect(season?.worst).toEqual({ week: 2, points: 70 });
    expect(season?.stdDev).toBeCloseTo(21.213, 2);
    expect(season?.games).toHaveLength(3);
  });

  it('returns null for an unknown team', () => {
    expect(teamSeason(tiny(), 'zzz', true)).toBeNull();
  });
});
