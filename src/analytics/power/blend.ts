import type { League } from '../../domain/league';
import { scheduleStrength, type TeamSchedule } from '../schedule';
import { standings } from '../standings';
import type { Ratings } from './types';

export const POWER_WEIGHTS = {
  allPlay: 0.4,
  recent: 0.3,
  record: 0.2,
  schedule: 0.1,
} as const;

export const RECENT_WEEKS = 3;

export interface PowerComponents {
  readonly allPlay: number;
  readonly recent: number;
  readonly record: number;
  readonly schedule: number;
}

interface Scored {
  readonly teamId: string;
  readonly score: number;
  readonly pointsFor: number;
  readonly components: PowerComponents;
}

const share = (wins: number, ties: number, games: number) =>
  games > 0 ? (wins + ties / 2) / games : 0.5;

function recentShare(row: TeamSchedule): number {
  const recent = row.weeks.slice(-RECENT_WEEKS);
  const games = recent.reduce((a, w) => a + w.wins + w.losses + w.ties, 0);
  const wins = recent.reduce((a, w) => a + w.wins, 0);
  const ties = recent.reduce((a, w) => a + w.ties, 0);
  return share(wins, ties, games);
}

function scoreTeams(league: League): Scored[] {
  const rows = scheduleStrength(league, true);
  const records = new Map(standings(league).map((r) => [r.teamId, r]));
  const remaining = rows.flatMap((r) =>
    r.remainingOpponentPpg === null ? [] : [r.remainingOpponentPpg],
  );
  const low = Math.min(...remaining);
  const high = Math.max(...remaining);
  return rows.map((row) => {
    const record = records.get(row.teamId);
    const allPlayGames = row.allPlay.wins + row.allPlay.losses + row.allPlay.ties;
    const schedule =
      row.remainingOpponentPpg === null || high === low
        ? 0.5
        : 1 - (row.remainingOpponentPpg - low) / (high - low);
    const components: PowerComponents = {
      allPlay: share(row.allPlay.wins, row.allPlay.ties, allPlayGames),
      recent: recentShare(row),
      record: record
        ? share(record.wins, record.ties, record.wins + record.losses + record.ties)
        : 0.5,
      schedule,
    };
    const score =
      100 *
      (POWER_WEIGHTS.allPlay * components.allPlay +
        POWER_WEIGHTS.recent * components.recent +
        POWER_WEIGHTS.record * components.record +
        POWER_WEIGHTS.schedule * components.schedule);
    return { teamId: row.teamId, score, pointsFor: row.pointsFor, components };
  });
}

export function rateBlend(league: League): Ratings {
  return {
    values: new Map(scoreTeams(league).map((s) => [s.teamId, s.score])),
    note: null,
  };
}
