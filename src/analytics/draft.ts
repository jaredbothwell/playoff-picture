import type { Draft, DraftPick, PickTrade } from '../domain/draft';
import { DraftStatus, DraftType } from '../domain/draft';
import type { League } from '../domain/league';
import { FLEX_SLOTS, startingSlots } from './lineups';
import type { PlayerDirectory } from '../domain/player';
import { positionLabel } from '../ui/playerLabel';
import { seasonTotals, weeklyScores } from './playerStats';

export const PickVerdict = {
  Steal: 'steal',
  Reach: 'reach',
  Fair: 'fair',
  Keeper: 'keeper',
  Ungraded: 'ungraded',
} as const;
export type PickVerdict = (typeof PickVerdict)[keyof typeof PickVerdict];

export const isScored = (verdict: PickVerdict) =>
  verdict !== PickVerdict.Keeper && verdict !== PickVerdict.Ungraded;

const isGradable = (pick: DraftPick) => !pick.keeper && !UNGRADED_POSITIONS.has(pick.position);

export interface GradedPick {
  readonly pick: DraftPick;
  readonly games: number;
  readonly points: number;
  readonly vorp: number;
  readonly expected: number;
  readonly value: number;
  readonly finish: number | null;
  readonly verdict: PickVerdict;
}

export interface TeamDraftGrade {
  readonly teamId: string;
  readonly picks: readonly GradedPick[];
  readonly points: number;
  readonly vorp: number;
  readonly value: number;
  readonly z: number;
  readonly grade: string;
  readonly rank: number;
  readonly best: GradedPick | null;
  readonly worst: GradedPick | null;
}

export interface DraftAnalysis {
  readonly picks: ReadonlyMap<number, GradedPick>;
  readonly teams: readonly TeamDraftGrade[];
  readonly weeksPlayed: number;
  readonly ready: boolean;
}

const UNGRADED_POSITIONS: ReadonlySet<string> = new Set(['K', 'DEF']);
const STEAL_Z = 1;
const MIN_WEEKS = 3;

const GRADES: readonly (readonly [number, string])[] = [
  [1.5, 'A+'],
  [1.0, 'A'],
  [0.6, 'A-'],
  [0.3, 'B+'],
  [0, 'B'],
  [-0.3, 'B-'],
  [-0.6, 'C+'],
  [-1.0, 'C'],
  [-1.4, 'C-'],
  [-1.8, 'D'],
];

export function letterGrade(z: number): string {
  return GRADES.find(([floor]) => z >= floor)?.[1] ?? 'F';
}

export function startersPerPosition(rosterPositions: readonly string[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const slot of startingSlots(rosterPositions)) {
    const accepted = FLEX_SLOTS[slot] ?? [slot];
    for (const position of accepted) {
      result.set(position, (result.get(position) ?? 0) + 1 / accepted.length);
    }
  }
  return result;
}

export function valueOverReplacement(
  weeks: ReadonlyMap<number, ReadonlyMap<string, number>>,
  positionOf: (playerId: string) => string,
  starters: ReadonlyMap<string, number>,
  teamCount: number,
): Map<string, number> {
  const result = new Map<string, number>();
  for (const scores of weeks.values()) {
    const pools = new Map<string, number[]>();
    for (const [id, points] of scores) {
      const position = positionOf(id);
      pools.set(position, [...(pools.get(position) ?? []), points]);
    }
    const baseline = new Map<string, number>();
    for (const [position, points] of pools) {
      const slots = starters.get(position);
      const rank = Math.max(1, Math.round(teamCount * (slots ?? 0)));
      const sorted = points.sort((a, b) => b - a);
      baseline.set(position, slots === undefined ? 0 : (sorted[rank - 1] ?? sorted.at(-1) ?? 0));
    }
    for (const [id, points] of scores) {
      const above = points - (baseline.get(positionOf(id)) ?? 0);
      if (above > 0) result.set(id, (result.get(id) ?? 0) + above);
    }
  }
  return result;
}

export function nonIncreasingFit(values: readonly number[]): number[] {
  const blocks: { sum: number; count: number }[] = [];
  for (const value of values) {
    blocks.push({ sum: value, count: 1 });
    for (;;) {
      const last = blocks.at(-1);
      const before = blocks.at(-2);
      if (!last || !before || before.sum / before.count >= last.sum / last.count) break;
      blocks.splice(-2, 2, { sum: before.sum + last.sum, count: before.count + last.count });
    }
  }
  return blocks.flatMap((b) => Array.from({ length: b.count }, () => b.sum / b.count));
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const deviation = (xs: readonly number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

export function analyzeDraft(
  draft: Draft,
  league: League,
  players: PlayerDirectory | null = null,
): DraftAnalysis {
  const weeksPlayed = Math.max(0, league.lastFinalWeek - league.firstWeek + 1);
  const ready = draft.status === DraftStatus.Complete && weeksPlayed >= MIN_WEEKS;
  const totals = seasonTotals(league);
  const drafted = new Map(draft.picks.map((p) => [p.playerId, p.position]));
  const directory = players ?? new Map();
  const vor = valueOverReplacement(
    weeklyScores(league),
    (id) => drafted.get(id) ?? positionLabel(id, directory),
    startersPerPosition(league.rosterPositions),
    draft.teamCount,
  );

  const graded = draft.picks.map((pick) => {
    const t = totals.get(pick.playerId);
    const vorp = isGradable(pick) ? (vor.get(pick.playerId) ?? 0) : 0;
    return { pick, games: t?.games ?? 0, points: t?.total ?? 0, vorp };
  });
  const open = graded.filter((g) => isGradable(g.pick));
  const fit = nonIncreasingFit(open.map((g) => g.vorp));
  const finish = new Map(
    open
      .slice()
      .sort((a, b) => b.vorp - a.vorp || b.points - a.points)
      .map((g, i) => [g.pick.pickNo, i + 1]),
  );
  const expected = new Map(open.map((g, i) => [g.pick.pickNo, fit[i] ?? 0]));
  const spread = deviation(open.map((g) => g.vorp - (expected.get(g.pick.pickNo) ?? 0)));

  const picks = new Map<number, GradedPick>();
  for (const g of graded) {
    const exp = expected.get(g.pick.pickNo) ?? 0;
    const value = isGradable(g.pick) ? g.vorp - exp : 0;
    const z = spread > 0 ? value / spread : 0;
    picks.set(g.pick.pickNo, {
      ...g,
      expected: exp,
      value,
      finish: finish.get(g.pick.pickNo) ?? null,
      verdict: g.pick.keeper
        ? PickVerdict.Keeper
        : !isGradable(g.pick)
          ? PickVerdict.Ungraded
          : z >= STEAL_Z
            ? PickVerdict.Steal
            : z <= -STEAL_Z
              ? PickVerdict.Reach
              : PickVerdict.Fair,
    });
  }

  const teamIds = [...new Set(draft.picks.map((p) => p.teamId))];
  const rows = teamIds.map((teamId) => {
    const own = [...picks.values()].filter((g) => g.pick.teamId === teamId);
    const counted = own.filter((g) => isScored(g.verdict));
    const byValue = counted.slice().sort((a, b) => b.value - a.value);
    return {
      teamId,
      picks: own,
      points: own.reduce((a, g) => a + g.points, 0),
      vorp: counted.reduce((a, g) => a + g.vorp, 0),
      value: counted.reduce((a, g) => a + g.value, 0),
      best: byValue[0] ?? null,
      worst: byValue.at(-1) ?? null,
    };
  });
  const mu = mean(rows.map((r) => r.value));
  const sd = deviation(rows.map((r) => r.value));
  const teams = rows
    .map((r) => {
      const z = sd > 0 ? (r.value - mu) / sd : 0;
      return { ...r, z, grade: letterGrade(z), rank: 0 };
    })
    .sort((a, b) => b.value - a.value)
    .map((r, i) => ({ ...r, rank: i + 1 }));

  return { picks, teams, weeksPlayed, ready };
}

export interface BoardCell {
  readonly round: number;
  readonly slot: number;
  readonly pickNo: number;
  readonly pick: DraftPick | null;
  readonly slotTeamId: string | null;
  readonly ownerTeamId: string | null;
}

export function overallPick(draft: Draft, round: number, slot: number): number {
  const reversed = draft.type === DraftType.Snake && round % 2 === 0;
  return (round - 1) * draft.teamCount + (reversed ? draft.teamCount - slot + 1 : slot);
}

export function draftBoard(draft: Draft): BoardCell[][] {
  const bySlot = new Map(draft.picks.map((p) => [`${p.round}|${p.slot}`, p]));
  const owners = new Map(
    draft.trades.map((t) => [`${t.round}|${t.originalTeamId}`, t.ownerTeamId]),
  );
  return Array.from({ length: draft.rounds }, (_, r) =>
    Array.from({ length: draft.teamCount }, (_, s) => {
      const round = r + 1;
      const slot = s + 1;
      const slotTeamId = draft.slotTeams[s] ?? null;
      const pick = bySlot.get(`${round}|${slot}`) ?? null;
      const traded = slotTeamId ? owners.get(`${round}|${slotTeamId}`) : undefined;
      return {
        round,
        slot,
        pickNo: overallPick(draft, round, slot),
        pick,
        slotTeamId,
        ownerTeamId: pick?.teamId || traded || slotTeamId,
      };
    }),
  );
}

export interface OwnedPick {
  readonly round: number;
  readonly originalTeamId: string;
  readonly acquired: boolean;
}

export interface TeamCapital {
  readonly teamId: string;
  readonly owned: readonly OwnedPick[];
  readonly tradedAway: readonly { readonly round: number; readonly toTeamId: string }[];
}

export function draftCapital(
  season: string,
  rounds: number,
  teamIds: readonly string[],
  trades: readonly PickTrade[],
): TeamCapital[] {
  const owner = new Map(
    trades
      .filter((t) => t.season === season)
      .map((t) => [`${t.round}|${t.originalTeamId}`, t.ownerTeamId]),
  );
  const roundList = Array.from({ length: rounds }, (_, i) => i + 1);
  return teamIds.map((teamId) => {
    const owned: OwnedPick[] = [];
    const tradedAway: { round: number; toTeamId: string }[] = [];
    for (const round of roundList) {
      for (const originalTeamId of teamIds) {
        const holder = owner.get(`${round}|${originalTeamId}`) ?? originalTeamId;
        if (holder === teamId) {
          owned.push({ round, originalTeamId, acquired: originalTeamId !== teamId });
        } else if (originalTeamId === teamId) {
          tradedAway.push({ round, toTeamId: holder });
        }
      }
    }
    return { teamId, owned, tradedAway };
  });
}
