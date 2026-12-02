import type { BracketMatch, BracketSlot, League } from '../domain/league';
import { ConsolationMode, PlayoffRoundType } from '../domain/league';

export { ConsolationMode } from '../domain/league';

export type BracketSide =
  | { readonly kind: 'team'; readonly teamId: string; readonly points: number | null }
  | { readonly kind: 'pending'; readonly label: string };

export type BracketFeedView =
  | { readonly kind: 'winnerOf' | 'loserOf'; readonly match: number }
  | { readonly kind: 'bye'; readonly teamId: string }
  | null;

export interface BracketMatchView {
  readonly round: number;
  readonly match: number;
  readonly placement: number | null;
  readonly title: string | null;
  readonly sides: readonly [BracketSide, BracketSide];
  readonly winnerId: string | null;
  readonly advancingId: string | null;
  readonly gameId: string | null;
  readonly feeds: readonly [BracketFeedView, BracketFeedView];
}

export interface BracketRound {
  readonly round: number;
  readonly label: string;
  readonly matches: readonly BracketMatchView[];
}

export interface Podium {
  readonly champion: string | null;
  readonly runnerUp: string | null;
  readonly third: string | null;
}

function roundLabel(round: number, rounds: number): string {
  const fromEnd = rounds - round;
  if (fromEnd === 0) return 'Final';
  if (fromEnd === 1) return 'Semifinals';
  if (fromEnd === 2) return 'Quarterfinals';
  return `Round ${round}`;
}

function placementTitle(placement: number | null): string | null {
  if (placement === null) return null;
  if (placement === 1) return 'Championship';
  const suffix = placement === 2 ? 'nd' : placement === 3 ? 'rd' : 'th';
  return `${placement}${suffix} place`;
}

function weekWidth(type: League['playoff']['roundType'], round: number, rounds: number): number {
  if (type === PlayoffRoundType.TwoWeekRounds) return 2;
  return type === PlayoffRoundType.TwoWeekFinal && round === rounds ? 2 : 1;
}

function pendingLabel(slot: BracketSlot): string {
  if (slot.kind === 'winnerOf') return `Winner of match ${slot.match}`;
  if (slot.kind === 'loserOf') return `Loser of match ${slot.match}`;
  return 'TBD';
}

export function bracketRounds(
  league: League,
  matches: readonly BracketMatch[],
  options: { readonly consolation?: boolean; readonly mode?: ConsolationMode } = {},
): BracketRound[] {
  const consolation = options.consolation === true;
  const lowerWins = consolation && options.mode === ConsolationMode.ToiletBowl;
  const rounds = matches.reduce((max, m) => Math.max(max, m.round), 0);
  const games = [...league.postseasonGames];
  const firstWeek = league.lastRegularWeek + 1;
  const weekStart = new Map<number, number>();
  let week = firstWeek;
  for (let round = 1; round <= rounds; round++) {
    weekStart.set(round, week);
    week += weekWidth(league.playoff.roundType, round, rounds);
  }

  const seenBefore = (round: number) =>
    new Set(
      matches
        .filter((m) => m.round < round)
        .flatMap((m) => m.slots.flatMap((s) => (s.kind === 'team' ? [s.teamId] : []))),
    );
  const feedOf = (m: BracketMatch, slot: BracketSlot): BracketFeedView => {
    if (slot.kind === 'winnerOf' || slot.kind === 'loserOf') return slot;
    if (slot.kind === 'tbd') return null;
    if (slot.from) return slot.from;
    return m.round > 1 && !seenBefore(m.round).has(slot.teamId)
      ? { kind: 'bye', teamId: slot.teamId }
      : null;
  };

  const view = (m: BracketMatch): BracketMatchView => {
    const start = weekStart.get(m.round) ?? firstWeek;
    const end = start + weekWidth(league.playoff.roundType, m.round, rounds) - 1;
    const [a, b] = m.slots;
    const teams = [a, b].map((slot) => (slot.kind === 'team' ? slot.teamId : null));
    const [teamA, teamB] = teams;
    const played =
      teamA && teamB
        ? games.filter(
            (g) =>
              g.week >= start &&
              g.week <= end &&
              ((g.home === teamA && g.away === teamB) || (g.home === teamB && g.away === teamA)),
          )
        : [];
    const total = (teamId: string): number | null => {
      const finals = played.flatMap((g) => {
        if (g.status.kind !== 'final') return [];
        return [g.home === teamId ? g.status.homePoints : g.status.awayPoints];
      });
      return finals.length === 0 ? null : finals.reduce((x, y) => x + y, 0);
    };
    const side = (slot: BracketSlot): BracketSide =>
      slot.kind === 'team'
        ? { kind: 'team', teamId: slot.teamId, points: total(slot.teamId) }
        : { kind: 'pending', label: pendingLabel(slot) };
    const sides: [BracketSide, BracketSide] = [side(a), side(b)];
    const [first, second] = sides;
    const scored =
      first.kind === 'team' &&
      second.kind === 'team' &&
      first.points !== null &&
      second.points !== null &&
      first.points !== second.points;
    const decider =
      first.kind === 'team' && second.kind === 'team'
        ? (first.points ?? 0) > (second.points ?? 0) !== lowerWins
          ? first.teamId
          : second.teamId
        : null;
    return {
      round: m.round,
      match: m.match,
      placement: m.placement,
      title: consolation ? null : placementTitle(m.placement),
      sides,
      winnerId: scored ? decider : m.winner,
      advancingId: m.winner,
      gameId: played[0]?.id ?? null,
      feeds: [feedOf(m, a), feedOf(m, b)],
    };
  };

  return Array.from({ length: rounds }, (_, i) => i + 1).map((round) => ({
    round,
    label: roundLabel(round, rounds),
    matches: matches.filter((m) => m.round === round).map(view),
  }));
}

export function podium(matches: readonly BracketMatch[]): Podium {
  const decided = (placement: number) => matches.find((m) => m.placement === placement);
  const final = decided(1);
  const third = decided(3);
  return {
    champion: final?.winner ?? null,
    runnerUp: final?.loser ?? null,
    third: third?.winner ?? null,
  };
}

export function detectConsolationMode(league: League): ConsolationMode | null {
  const rounds = bracketRounds(league, league.brackets.consolation, { consolation: true });
  let consolation = 0;
  let toiletBowl = 0;
  for (const match of rounds.flatMap((r) => r.matches)) {
    const [a, b] = match.sides;
    if (
      match.advancingId === null ||
      a.kind !== 'team' ||
      b.kind !== 'team' ||
      a.points === null ||
      b.points === null ||
      a.points === b.points
    ) {
      continue;
    }
    const advancing = match.advancingId === a.teamId ? a.points : b.points;
    const other = match.advancingId === a.teamId ? b.points : a.points;
    if (advancing > other) consolation++;
    else toiletBowl++;
  }
  if (consolation === toiletBowl) return null;
  return toiletBowl > consolation ? ConsolationMode.ToiletBowl : ConsolationMode.Consolation;
}

export function biggestLoser(rounds: readonly BracketRound[]): string | null {
  const last = rounds[rounds.length - 1];
  return last?.matches.find((m) => m.placement === 1)?.winnerId ?? null;
}

export function resolveConsolationMode(league: League): ConsolationMode {
  return (
    detectConsolationMode(league) ?? league.playoff.consolationMode ?? ConsolationMode.Consolation
  );
}
