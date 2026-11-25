import type { League } from '../domain/league';
import { emptyScenario, type Scenario, type SolverSettings } from '../domain/scenario';
import { bestSeed, worstSeed } from './bounds';
import { compile } from './compile';
import { Ranker } from './rank';
import { simulate } from './simulate';
import { TimelineKind, type Timeline, type TimelinePoint } from './types';

const HISTORY_SAMPLES = 1500;

export function computeTimeline(
  league: League,
  scenario: Scenario,
  settings: SolverSettings,
  onProgress?: (fraction: number) => void,
): Timeline {
  const teamIds = league.teams.map((t) => t.id);
  const points: Record<string, TimelinePoint[]> = Object.fromEntries(teamIds.map((id) => [id, []]));
  const weeks: number[] = [];
  const total = league.lastRegularWeek - league.firstWeek + 1;

  for (let week = league.firstWeek; week <= league.lastRegularWeek; week++) {
    weeks.push(week);
    const past = week <= league.lastFinalWeek;
    const actual = past
      ? compile(league, settings, {
          asOfWeek: week,
          horizonWeek: week,
          scenario: emptyScenario,
          buildUnits: false,
        })
      : null;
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
    if (actual) {
      const ranker = new Ranker(actual);
      const { score2, h2hPts, h2hGames } = actual.finalOnly;
      ranker.rank(score2, h2hPts, h2hGames, actual.pf, true);
      seeds = ranker.seed.slice();
    } else if (outlook.openGames.length === 0 && outlook.medianWeeks.length === 0) {
      const ranker = new Ranker(outlook);
      const { score2, h2hPts, h2hGames } = outlook.base;
      ranker.rank(score2, h2hPts, h2hGames, outlook.projPf, true);
      seeds = ranker.seed.slice();
    }

    const odds =
      past && outlook.scheduled.length > 0 ? simulate(outlook, HISTORY_SAMPLES, week) : null;

    teamIds.forEach((id, t) => {
      const best = bestSeed(outlook, t).seed;
      const worst = worstSeed(outlook, t).seed;
      let playoffProb: number | null = null;
      if (odds) {
        let inW = 0;
        for (let s = 0; s < outlook.playoffTeams; s++) inW += odds.seedW[t * outlook.n + s];
        playoffProb = inW / odds.total;
      }
      points[id].push({
        week,
        kind: past ? TimelineKind.Past : TimelineKind.Future,
        seed: seeds ? seeds[t] + 1 : null,
        best: best + 1,
        worst: worst + 1,
        playoffProb,
      });
    });
    onProgress?.(weeks.length / total);
  }

  return { teamIds, weeks, points };
}
