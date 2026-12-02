import type { League } from '../../domain/league';
import { scheduleStrength } from '../schedule';
import { POWER_WEIGHTS, RECENT_WEEKS, rateBlend } from './blend';
import { asOf } from './context';
import { ELO_K, ELO_START, rateElo } from './elo';
import { EWMA_ALPHA, POINTS_CAP, ratePoints } from './points';
import { ratePythagorean } from './pythagorean';
import { rateProjected } from './projected';
import { rateSrs } from './srs';
import {
  PowerMethod,
  type MethodInfo,
  type PowerResult,
  type PowerRow,
  type Ratings,
} from './types';

export { PowerMethod, type MethodInfo, type PowerResult, type PowerRow } from './types';

const percent = (n: number) => `${Math.round(n * 100)}%`;
const signed = (n: number, digits: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`;
const weight = (w: number) => `${Math.round(w * 100)}%`;

export const POWER_METHODS: Readonly<Record<PowerMethod, MethodInfo>> = {
  [PowerMethod.Blend]: {
    label: 'Blend',
    summary: 'A weighted mix of all-play, recent form, record and remaining schedule.',
    steps: [
      `${weight(POWER_WEIGHTS.allPlay)} season all-play: the share of teams you would have beaten each week.`,
      `${weight(POWER_WEIGHTS.recent)} recent form: the same all-play rate over the last ${RECENT_WEEKS} weeks.`,
      `${weight(POWER_WEIGHTS.record)} record: your actual win rate, including median games.`,
      `${weight(POWER_WEIGHTS.schedule)} schedule: how weak your remaining opponents score.`,
    ],
    ratingLabel: 'Power score',
    format: (v) => v.toFixed(1),
    rate: rateBlend,
  },
  [PowerMethod.Points]: {
    label: 'Points',
    summary: 'How far above the league average you score, weighting recent weeks more.',
    steps: [
      'Each week, your score becomes a z-score against that week’s league scoring.',
      `Weeks are capped at ±${POINTS_CAP} so one huge or terrible week cannot dominate.`,
      `Half the rating is your season average z-score, half is a recency-weighted average (α = ${EWMA_ALPHA}).`,
      'Because every week is judged against that week’s league, scoring environment does not matter.',
    ],
    ratingLabel: 'Scoring z',
    format: (v) => signed(v, 2),
    rate: ratePoints,
  },
  [PowerMethod.Pythagorean]: {
    label: 'Pythagorean',
    summary: 'The win rate your points scored and allowed say you deserve.',
    steps: [
      'Expected win % = PF^k / (PF^k + PA^k), using season totals.',
      'The exponent k is fitted to your league’s actual results instead of using the NFL value.',
      'Points allowed make this reflect how lucky or unlucky your schedule was.',
    ],
    ratingLabel: 'Expected win %',
    format: percent,
    rate: ratePythagorean,
  },
  [PowerMethod.Elo]: {
    label: 'Elo',
    summary: 'A rating that moves each week based on who you outscored and by how much.',
    steps: [
      `Every team starts at ${ELO_START}. Each week you play every other team, so luck of the draw is removed.`,
      'Beating a higher-rated team gains more than beating a lower-rated one.',
      `Updates are scaled by margin and by K = ${ELO_K}, so recent results matter most.`,
    ],
    ratingLabel: 'Elo',
    format: (v) => Math.round(v).toString(),
    rate: rateElo,
  },
  [PowerMethod.Srs]: {
    label: 'SRS',
    summary: 'Average margin of victory, adjusted for how strong your opponents were.',
    steps: [
      'Rating = your average scoring margin + the average rating of the teams you played.',
      'Ratings are solved together until they settle, then centered at zero.',
      'A positive number means you beat an average team by that many points.',
    ],
    ratingLabel: 'Rating (pts)',
    format: (v) => signed(v, 1),
    rate: rateSrs,
  },
  [PowerMethod.Projected]: {
    label: 'Projected wins',
    summary: 'Where your win total is headed, from wins so far plus win chances ahead.',
    steps: [
      'Wins and half-wins so far, including median games.',
      'Plus the win probability of each remaining game from both teams’ scoring.',
      'Looks forward, so an easy remaining schedule helps and a tough one hurts.',
    ],
    ratingLabel: 'Projected wins',
    format: (v) => v.toFixed(1),
    rate: rateProjected,
  },
};

function order(ratings: Ratings, pointsFor: ReadonlyMap<string, number>): [string, number][] {
  return [...ratings.values].sort(
    ([a, ra], [b, rb]) => rb - ra || (pointsFor.get(b) ?? 0) - (pointsFor.get(a) ?? 0),
  );
}

export function powerRankings(league: League, method: PowerMethod): PowerResult {
  const info = POWER_METHODS[method];
  const schedule = scheduleStrength(league, true);
  const pointsFor = new Map(schedule.map((s) => [s.teamId, s.pointsFor]));
  const current = info.rate(league);
  const ordered = order(current, pointsFor);
  const previousWeek = league.lastFinalWeek - 1;
  const previous =
    previousWeek >= league.firstWeek
      ? new Map(
          order(info.rate(asOf(league, previousWeek)), pointsFor).map(([id], i) => [id, i + 1]),
        )
      : null;
  const ratings = ordered.map(([, r]) => r);
  const low = Math.min(...ratings);
  const high = Math.max(...ratings);
  const bySchedule = new Map(schedule.map((s) => [s.teamId, s]));
  const rows: PowerRow[] = ordered.map(([teamId, rating], i) => {
    const s = bySchedule.get(teamId);
    const allPlayGames = s ? s.allPlay.wins + s.allPlay.losses + s.allPlay.ties : 0;
    return {
      teamId,
      rank: i + 1,
      previousRank: previous?.get(teamId) ?? null,
      rating,
      bar: high === low ? 50 : 6 + (94 * (rating - low)) / (high - low),
      pointsPerGame: s && s.gamesPlayed > 0 ? s.pointsFor / s.gamesPlayed : null,
      allPlayShare:
        s && allPlayGames > 0 ? (s.allPlay.wins + s.allPlay.ties / 2) / allPlayGames : null,
    };
  });
  return { rows, note: current.note };
}
