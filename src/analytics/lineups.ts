import { EMPTY_SLOT, type League, type Lineup, type LineupPlayer } from '../domain/league';
import type { PlayerDirectory } from '../domain/player';
import { maximizeAssignment } from './assignment';

export const FLEX_SLOTS: Readonly<Record<string, readonly string[]>> = {
  QB: ['QB'],
  RB: ['RB'],
  WR: ['WR'],
  TE: ['TE'],
  K: ['K'],
  DEF: ['DEF'],
  DL: ['DL'],
  LB: ['LB'],
  DB: ['DB'],
  FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
  REC_FLEX: ['WR', 'TE'],
  WRRB_FLEX: ['WR', 'RB'],
  IDP_FLEX: ['DL', 'LB', 'DB'],
};

const NON_STARTING = new Set(['BN', 'IR', 'TAXI']);

export function startingSlots(rosterPositions: readonly string[]): string[] {
  return rosterPositions.filter((slot) => !NON_STARTING.has(slot));
}

export function slotAccepts(slot: string, positions: readonly string[]): boolean {
  const accepted = FLEX_SLOTS[slot] ?? [slot];
  return positions.some((p) => accepted.includes(p));
}

function positionsOf(
  playerId: string,
  players: PlayerDirectory | null,
  slot: string | undefined,
): readonly string[] | null {
  const known = players?.get(playerId)?.positions;
  if (known && known.length > 0) return known;
  if (!/^\d+$/.test(playerId)) return ['DEF'];
  return slot ? (FLEX_SLOTS[slot] ?? [slot]) : null;
}

export interface SlotPick {
  readonly slot: string;
  readonly playerId: string | null;
  readonly points: number;
}

export interface OptimalLineup {
  readonly total: number;
  readonly picks: readonly SlotPick[];
}

export function optimalLineup(
  slots: readonly string[],
  starters: readonly LineupPlayer[],
  bench: readonly LineupPlayer[],
  players: PlayerDirectory | null,
): OptimalLineup {
  const pool = [
    ...starters.flatMap((p, i) => {
      const positions = positionsOf(p.playerId, players, slots[i]);
      return p.playerId === EMPTY_SLOT || !positions ? [] : [{ ...p, positions }];
    }),
    ...bench.flatMap((p) => {
      const positions = positionsOf(p.playerId, players, undefined);
      return positions ? [{ ...p, positions }] : [];
    }),
  ];
  const assignment = maximizeAssignment(slots.length, pool.length, (s, p) => {
    const player = pool[p];
    const slot = slots[s];
    return player && slot && slotAccepts(slot, player.positions) ? player.points : null;
  });
  const picks = slots.map((slot, s): SlotPick => {
    const index = assignment[s];
    const player = index === null || index === undefined ? undefined : pool[index];
    return { slot, playerId: player?.playerId ?? null, points: player?.points ?? 0 };
  });
  return { total: picks.reduce((sum, p) => sum + p.points, 0), picks };
}

export interface WeekLineupStats {
  readonly week: number;
  readonly teamId: string;
  readonly actual: number;
  readonly optimal: OptimalLineup;
  readonly benchPoints: number;
  readonly pointsLeft: number;
  readonly efficiency: number;
  readonly lineup: Lineup;
  readonly opponentActual: number | null;
}

export interface TeamLineupSummary {
  readonly teamId: string;
  readonly weeks: number;
  readonly actual: number;
  readonly optimal: number;
  readonly pointsLeft: number;
  readonly benchPoints: number;
  readonly efficiency: number;
  readonly winsLost: number;
  readonly worst: WeekLineupStats | null;
}

export interface LineupReport {
  readonly slots: readonly string[];
  readonly weeks: readonly WeekLineupStats[];
  readonly teams: readonly TeamLineupSummary[];
}

function opponentPoints(league: League, week: number, teamId: string): number | null {
  const game = league.games.find(
    (g) => g.week === week && (g.home === teamId || g.away === teamId),
  );
  if (!game || game.status.kind !== 'final') return null;
  return game.home === teamId ? game.status.awayPoints : game.status.homePoints;
}

const sum = (players: readonly LineupPlayer[]) => players.reduce((a, p) => a + p.points, 0);

export function lineupReport(league: League, players: PlayerDirectory | null): LineupReport {
  const slots = startingSlots(league.rosterPositions);
  const weeks =
    slots.length === 0
      ? []
      : league.lineups
          .filter((l) => l.week <= league.lastFinalWeek && l.week <= league.lastRegularWeek)
          .map((lineup): WeekLineupStats => {
            const actual = sum(lineup.starters);
            const optimal = optimalLineup(slots, lineup.starters, lineup.bench, players);
            const best = Math.max(optimal.total, actual);
            return {
              week: lineup.week,
              teamId: lineup.teamId,
              actual,
              optimal: { ...optimal, total: best },
              benchPoints: sum(lineup.bench),
              pointsLeft: best - actual,
              efficiency: best > 0 ? actual / best : 1,
              lineup,
              opponentActual: opponentPoints(league, lineup.week, lineup.teamId),
            };
          });
  const teams = league.teams.map((team): TeamLineupSummary => {
    const mine = weeks.filter((w) => w.teamId === team.id);
    const actual = mine.reduce((a, w) => a + w.actual, 0);
    const optimal = mine.reduce((a, w) => a + w.optimal.total, 0);
    const worst = mine.slice().sort((a, b) => b.pointsLeft - a.pointsLeft)[0] ?? null;
    return {
      teamId: team.id,
      weeks: mine.length,
      actual,
      optimal,
      pointsLeft: optimal - actual,
      benchPoints: mine.reduce((a, w) => a + w.benchPoints, 0),
      efficiency: optimal > 0 ? actual / optimal : 1,
      winsLost: mine.filter(
        (w) =>
          w.opponentActual !== null &&
          w.actual < w.opponentActual &&
          w.optimal.total > w.opponentActual,
      ).length,
      worst: worst && worst.pointsLeft > 0 ? worst : null,
    };
  });
  return { slots, weeks, teams };
}

export interface Swap {
  readonly start: LineupPlayer;
  readonly bench: LineupPlayer;
}

export function lineupSwaps(stats: WeekLineupStats): Swap[] {
  const optimalIds = new Set(stats.optimal.picks.flatMap((p) => (p.playerId ? [p.playerId] : [])));
  const startedIds = new Set(stats.lineup.starters.map((p) => p.playerId));
  const additions = stats.lineup.bench
    .filter((p) => optimalIds.has(p.playerId))
    .sort((a, b) => b.points - a.points);
  const removals = stats.lineup.starters
    .filter((p) => startedIds.has(p.playerId) && !optimalIds.has(p.playerId))
    .sort((a, b) => a.points - b.points);
  return additions.flatMap((start, i) => {
    const bench = removals[i];
    return bench ? [{ start, bench }] : [];
  });
}

export function maxPossible(
  slots: readonly string[],
  lineup: Lineup,
  players: PlayerDirectory | null,
): number {
  const actual = sum(lineup.starters);
  return Math.max(actual, optimalLineup(slots, lineup.starters, lineup.bench, players).total);
}
