import type { League } from '../domain/league';
import { emptyScenario, type Scenario, type SolverSettings } from '../domain/scenario';
import { bestSeed, worstSeed } from './bounds';
import { compile } from './compile';
import { Ranker } from './rank';
import { TimelineKind, type Timeline, type TimelinePoint } from './types';

type WeekPoints = readonly TimelinePoint[];

export class PastTimelineCache {
  private key = '';
  private readonly weeks = new Map<number, WeekPoints>();

  scope(league: League, settings: SolverSettings): void {
    const key = JSON.stringify([
      league.id,
      league.teams.map((t) => [t.id, t.divisionId]),
      league.games,
      league.playoff,
      league.medianGame,
      league.lastRegularWeek,
      settings.includeTies,
      settings.pointsMode,
      settings.maxWeeklyScore,
      settings.headToHead,
      settings.probabilityModel,
    ]);
    if (key === this.key) return;
    this.key = key;
    this.weeks.clear();
  }

  get(week: number): WeekPoints | undefined {
    return this.weeks.get(week);
  }

  set(week: number, points: WeekPoints): void {
    this.weeks.set(week, points);
  }
}

function weekPoints(
  league: League,
  scenario: Scenario,
  settings: SolverSettings,
  week: number,
  past: boolean,
): WeekPoints {
  const outlook = compile(
    league,
    settings,
    past
      ? {
          asOfWeek: week,
          horizonWeek: league.lastRegularWeek,
          scenario: emptyScenario,
          buildUnits: false,
        }
      : {
          asOfWeek: league.lastFinalWeek,
          horizonWeek: week,
          scenario,
          buildUnits: false,
        },
  );

  let seeds: Int32Array | null = null;
  const settled = outlook.openGames.length === 0 && outlook.medianWeeks.length === 0;
  if (past || settled) {
    const ranker = new Ranker(outlook);
    const records = past ? outlook.finalOnly : outlook.base;
    ranker.rank(
      records.score2,
      records.h2hPts,
      records.h2hGames,
      past ? outlook.pf : outlook.projPf,
      true,
    );
    seeds = ranker.seed;
  }

  return outlook.teamIds.map((_, t) => ({
    week,
    kind: past ? TimelineKind.Past : TimelineKind.Future,
    seed: seeds ? seeds[t] + 1 : null,
    best: bestSeed(outlook, t).seed + 1,
    worst: worstSeed(outlook, t).seed + 1,
  }));
}

export function computeTimeline(
  league: League,
  scenario: Scenario,
  settings: SolverSettings,
  cache: PastTimelineCache = new PastTimelineCache(),
): Timeline {
  cache.scope(league, settings);
  const teamIds = league.teams.map((t) => t.id);
  const points: Record<string, TimelinePoint[]> = Object.fromEntries(teamIds.map((id) => [id, []]));
  const weeks: number[] = [];

  for (let week = league.firstWeek; week <= league.lastRegularWeek; week++) {
    weeks.push(week);
    const past = week <= league.lastFinalWeek;
    const cached = past ? cache.get(week) : undefined;
    const current = cached ?? weekPoints(league, scenario, settings, week, past);
    if (past && !cached) cache.set(week, current);
    teamIds.forEach((id, t) => points[id].push(current[t]));
  }

  return { teamIds, weeks, points };
}
