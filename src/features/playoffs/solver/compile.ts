import type { League } from '../../../domain/league';
import {
  emptyScenario,
  medianKey,
  Outcome,
  PointsMode,
  ProbabilityModel,
  type Scenario,
  type SolverSettings,
} from '../scenario';
import { buildScoreModels, winProbability, type ScoreModel } from '../../../analytics/scoring';

export const HOME = 0;
export const AWAY = 1;
export const TIE = 2;
export const NO_LOCK = -1;

const TIE_WEIGHT = 0.01;

export const outcomeCodes: Readonly<Record<Outcome, number>> = {
  [Outcome.Home]: HOME,
  [Outcome.Away]: AWAY,
  [Outcome.Tie]: TIE,
};
export const codeOutcomes: readonly Outcome[] = [Outcome.Home, Outcome.Away, Outcome.Tie];

export interface ScheduledGame {
  readonly id: string;
  readonly week: number;
  readonly home: number;
  readonly away: number;
  readonly lock: number;
  readonly openIndex: number;
}

export interface OpenGame {
  readonly id: string;
  readonly week: number;
  readonly home: number;
  readonly away: number;
  readonly allowed: readonly number[];
  readonly probs: readonly [number, number, number];
}

export interface MedianWeek {
  readonly week: number;
  readonly teams: readonly number[];
  readonly slots: number;
  readonly locks: Int8Array;
}

export interface UnitOption {
  readonly weight: number;
  readonly teams: Int32Array;
  readonly deltas: Int32Array;
  readonly outcomes: Int8Array;
}

export interface Unit {
  readonly games: Int32Array;
  readonly options: readonly UnitOption[];
}

export interface Records {
  readonly score2: Int32Array;
  readonly h2hPts: Int16Array;
  readonly h2hGames: Int16Array;
}

export type SolvePlan =
  { readonly kind: 'exact'; readonly units: readonly Unit[] } | { readonly kind: 'sampled' };

export interface Problem {
  readonly n: number;
  readonly teamIds: readonly string[];
  readonly playoffTeams: number;
  readonly byes: number;
  readonly headToHead: SolverSettings['headToHead'];
  readonly allowTies: boolean;
  readonly division: Int32Array;
  readonly divisionCount: number;
  readonly divisionWinnersFirst: boolean;
  readonly base: Records;
  readonly finalOnly: Records;
  readonly pf: Float64Array;
  readonly projPf: Float64Array;
  readonly scheduledCount: Int32Array;
  readonly pfLocked: Uint8Array;
  readonly openGames: readonly OpenGame[];
  readonly scheduled: readonly ScheduledGame[];
  readonly medianWeeks: readonly MedianWeek[];
  readonly models: readonly ScoreModel[];
  readonly plan: SolvePlan;
  readonly spaceLog2: number;
  readonly horizonWeek: number;
}

export interface CompileOptions {
  readonly asOfWeek: number;
  readonly horizonWeek: number;
  readonly scenario: Scenario;
  readonly buildUnits: boolean;
}

export function defaultCompileOptions(league: League, scenario: Scenario): CompileOptions {
  return {
    asOfWeek: league.lastFinalWeek,
    horizonWeek: league.lastRegularWeek,
    scenario,
    buildUnits: true,
  };
}

function emptyRecords(n: number): Records {
  return {
    score2: new Int32Array(n),
    h2hPts: new Int16Array(n * n),
    h2hGames: new Int16Array(n * n),
  };
}

export function cloneRecords(r: Records): Records {
  return {
    score2: r.score2.slice(),
    h2hPts: r.h2hPts.slice(),
    h2hGames: r.h2hGames.slice(),
  };
}

export function applyResult(r: Records, n: number, home: number, away: number, code: number): void {
  const hi = home * n + away;
  const ai = away * n + home;
  r.h2hGames[hi] = r.h2hGames[hi] + 1;
  r.h2hGames[ai] = r.h2hGames[ai] + 1;
  if (code === HOME) {
    r.score2[home] = r.score2[home] + 2;
    r.h2hPts[hi] = r.h2hPts[hi] + 2;
  } else if (code === AWAY) {
    r.score2[away] = r.score2[away] + 2;
    r.h2hPts[ai] = r.h2hPts[ai] + 2;
  } else {
    r.score2[home] = r.score2[home] + 1;
    r.score2[away] = r.score2[away] + 1;
    r.h2hPts[hi] = r.h2hPts[hi] + 1;
    r.h2hPts[ai] = r.h2hPts[ai] + 1;
  }
}

function outcomeProbs(
  home: ScoreModel,
  away: ScoreModel,
  allowed: readonly number[],
): [number, number, number] {
  const pHome = winProbability(home, away);
  const raw: [number, number, number] = [pHome, 1 - pHome, allowed.includes(TIE) ? TIE_WEIGHT : 0];
  const total = allowed.reduce((sum, code) => sum + raw[code], 0);
  return [
    allowed.includes(HOME) ? raw[0] / total : 0,
    allowed.includes(AWAY) ? raw[1] / total : 0,
    allowed.includes(TIE) ? raw[2] / total : 0,
  ];
}

export function resultCode(homePoints: number, awayPoints: number): number {
  return homePoints > awayPoints ? HOME : homePoints < awayPoints ? AWAY : TIE;
}

export function medianWinners<T>(scores: readonly { team: T; points: number }[]): T[] {
  const sorted = scores.slice().sort((a, b) => b.points - a.points);
  return sorted.slice(0, Math.floor(sorted.length / 2)).map((s) => s.team);
}

function binomial(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

function popcount(x: number): number {
  let c = 0;
  let v = x;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

interface WeekGame {
  readonly home: number;
  readonly away: number;
  readonly lock: number;
  readonly openIndex: number;
}

function buildMedianUnit(
  weekGames: readonly WeekGame[],
  medianWeek: MedianWeek,
  openGames: readonly OpenGame[],
  limit: number,
): Unit | null {
  const playing = medianWeek.teams;
  const local = new Map(playing.map((t, i) => [t, i]));
  const k = playing.length;
  const openInWeek = weekGames.filter((g) => g.openIndex >= 0);
  const choices = openInWeek.map((g) => openGames[g.openIndex].allowed);
  const options: UnitOption[] = [];
  const assignment = new Array<number>(openInWeek.length).fill(0);

  const visit = (depth: number, prob: number): boolean => {
    if (depth < openInWeek.length) {
      const g = openInWeek[depth];
      const og = openGames[g.openIndex];
      for (const code of choices[depth]) {
        assignment[depth] = code;
        if (!visit(depth + 1, prob * og.probs[code])) return false;
      }
      return true;
    }
    let openPos = 0;
    const results = weekGames.map((g) => {
      const code = g.openIndex >= 0 ? assignment[openPos++] : g.lock;
      return { home: local.get(g.home) ?? 0, away: local.get(g.away) ?? 0, code };
    });
    const valid: number[] = [];
    for (let mask = 0; mask < 1 << k; mask++) {
      if (popcount(mask) !== medianWeek.slots) continue;
      let ok = true;
      for (let i = 0; i < k && ok; i++) {
        const lock = medianWeek.locks[playing[i]];
        const inSet = (mask >> i) & 1;
        if (lock !== NO_LOCK && lock !== inSet) ok = false;
      }
      for (const r of results) {
        if (!ok) break;
        const h = (mask >> r.home) & 1;
        const a = (mask >> r.away) & 1;
        if (r.code === HOME && a && !h) ok = false;
        else if (r.code === AWAY && h && !a) ok = false;
        else if (r.code === TIE && h !== a) ok = false;
      }
      if (ok) valid.push(mask);
    }
    if (options.length + valid.length > limit) return false;
    for (const mask of valid) {
      const deltas = new Map<number, number>();
      const add = (t: number, d: number) => deltas.set(t, (deltas.get(t) ?? 0) + d);
      openPos = 0;
      for (const g of weekGames) {
        if (g.openIndex < 0) continue;
        const code = assignment[openPos++];
        if (code === HOME) add(g.home, 2);
        else if (code === AWAY) add(g.away, 2);
        else {
          add(g.home, 1);
          add(g.away, 1);
        }
      }
      for (let i = 0; i < k; i++) if ((mask >> i) & 1) add(playing[i], 2);
      options.push({
        weight: prob / valid.length,
        teams: Int32Array.from(deltas.keys()),
        deltas: Int32Array.from(deltas.values()),
        outcomes: Int8Array.from(assignment),
      });
    }
    return true;
  };

  if (!visit(0, 1)) return null;
  return {
    games: Int32Array.from(openInWeek.map((g) => g.openIndex)),
    options,
  };
}

export function compile(
  league: League,
  settings: SolverSettings,
  options: CompileOptions = defaultCompileOptions(league, emptyScenario),
): Problem {
  const n = league.teams.length;
  const teamIds = league.teams.map((t) => t.id);
  const index = new Map(teamIds.map((id, i) => [id, i]));
  const idx = (id: string): number => {
    const i = index.get(id);
    if (i === undefined) throw new Error(`Unknown team ${id}`);
    return i;
  };
  const { scenario } = options;
  const models = buildScoreModels(league, settings.probabilityModel === ProbabilityModel.CoinFlip);

  const finalOnly = emptyRecords(n);
  const pf = new Float64Array(n);
  const scheduledCount = new Int32Array(n);
  const scheduled: ScheduledGame[] = [];
  const openGames: OpenGame[] = [];
  const weekScores = new Map<number, { team: number; points: number }[]>();

  const games = league.games
    .filter((g) => g.week <= options.horizonWeek)
    .sort((a, b) => a.week - b.week);

  for (const g of games) {
    const home = idx(g.home);
    const away = idx(g.away);
    if (g.status.kind === 'final' && g.week <= options.asOfWeek) {
      const { homePoints, awayPoints } = g.status;
      applyResult(finalOnly, n, home, away, resultCode(homePoints, awayPoints));
      pf[home] = pf[home] + homePoints;
      pf[away] = pf[away] + awayPoints;
      const list = weekScores.get(g.week) ?? [];
      list.push({ team: home, points: homePoints }, { team: away, points: awayPoints });
      weekScores.set(g.week, list);
      continue;
    }
    scheduledCount[home] = scheduledCount[home] + 1;
    scheduledCount[away] = scheduledCount[away] + 1;
    const lockOutcome = scenario.gameLocks[g.id];
    const lock = lockOutcome ? outcomeCodes[lockOutcome] : NO_LOCK;
    const allowed = settings.includeTies ? [HOME, AWAY, TIE] : [HOME, AWAY];
    let openIndex = -1;
    if (lock === NO_LOCK) {
      openIndex = openGames.length;
      openGames.push({
        id: g.id,
        week: g.week,
        home,
        away,
        allowed,
        probs: outcomeProbs(models.teams[home], models.teams[away], allowed),
      });
    }
    scheduled.push({ id: g.id, week: g.week, home, away, lock, openIndex });
  }

  if (league.medianGame) {
    for (const scores of weekScores.values()) {
      for (const t of medianWinners(scores)) finalOnly.score2[t] = finalOnly.score2[t] + 2;
    }
  }

  const base = cloneRecords(finalOnly);
  const medianWeeks: MedianWeek[] = [];
  const scheduledWeeks = [...new Set(scheduled.map((g) => g.week))];

  if (league.medianGame) {
    for (const week of scheduledWeeks) {
      const teams = [
        ...new Set(scheduled.filter((g) => g.week === week).flatMap((g) => [g.home, g.away])),
      ];
      const locks = new Int8Array(n).fill(NO_LOCK);
      for (const t of teams) {
        const m = scenario.medianLocks[medianKey(week, teamIds[t])];
        if (m) locks[t] = m === 'win' ? 1 : 0;
      }
      medianWeeks.push({ week, teams, slots: Math.floor(teams.length / 2), locks });
    }
  }

  for (const g of scheduled) {
    if (g.lock !== NO_LOCK) applyResult(base, n, g.home, g.away, g.lock);
  }

  let units: Unit[] | null = null;
  let spaceLog2 = 0;
  if (league.medianGame) {
    const built: Unit[] = [];
    let feasible = options.buildUnits;
    for (const mw of medianWeeks) {
      const weekGames = scheduled.filter((g) => g.week === mw.week);
      const unit = feasible ? buildMedianUnit(weekGames, mw, openGames, settings.exactLimit) : null;
      if (unit) {
        built.push(unit);
        spaceLog2 += Math.log2(Math.max(unit.options.length, 1));
      } else {
        feasible = false;
        const openCount = weekGames.filter((g) => g.openIndex >= 0).length;
        spaceLog2 +=
          openCount * Math.log2(settings.includeTies ? 3 : 2) +
          Math.log2(Math.max(binomial(mw.teams.length, mw.slots), 1));
      }
      if (spaceLog2 > Math.log2(settings.exactLimit)) feasible = false;
    }
    units = feasible ? built : null;
  } else {
    spaceLog2 = openGames.reduce((s, g) => s + Math.log2(g.allowed.length), 0);
    if (options.buildUnits && spaceLog2 <= Math.log2(settings.exactLimit) + 1e-9) {
      units = openGames.map((g, i) => ({
        games: Int32Array.of(i),
        options: g.allowed.map((code) => ({
          weight: g.probs[code],
          teams:
            code === TIE
              ? Int32Array.of(g.home, g.away)
              : Int32Array.of(code === HOME ? g.home : g.away),
          deltas: code === TIE ? Int32Array.of(1, 1) : Int32Array.of(2),
          outcomes: Int8Array.of(code),
        })),
      }));
    }
  }

  const projPf = new Float64Array(n);
  const pfLocked = new Uint8Array(n * n);
  const weeklyCap = settings.pointsMode === PointsMode.Bounded ? settings.maxWeeklyScore : Infinity;
  for (let a = 0; a < n; a++) {
    projPf[a] = pf[a] + models.teams[a].mean * scheduledCount[a];
    for (let b = 0; b < n; b++) {
      const reach = scheduledCount[b] === 0 ? 0 : weeklyCap * scheduledCount[b];
      if (a !== b && pf[a] > pf[b] + reach) pfLocked[a * n + b] = 1;
    }
  }

  const divisionIds = [...new Set(league.teams.map((t) => t.divisionId).filter((d) => d !== null))];
  const division = Int32Array.from(league.teams, (t) =>
    t.divisionId === null ? -1 : divisionIds.indexOf(t.divisionId),
  );

  return {
    n,
    teamIds,
    playoffTeams: Math.min(league.playoff.teams, n),
    byes: league.playoff.byes,
    headToHead: settings.headToHead,
    allowTies: settings.includeTies,
    division,
    divisionCount: divisionIds.length,
    divisionWinnersFirst: league.playoff.divisionWinnersFirst && divisionIds.length > 1,
    base,
    finalOnly,
    pf,
    projPf,
    scheduledCount,
    pfLocked,
    openGames,
    scheduled,
    medianWeeks,
    models: models.teams,
    plan: units ? { kind: 'exact', units } : { kind: 'sampled' },
    spaceLog2,
    horizonWeek: options.horizonWeek,
  };
}
