import type { League } from '../domain/league';
import { medianWinners } from './median';

export const StreakKind = { Win: 'W', Loss: 'L', Tie: 'T' } as const;
export type StreakKind = (typeof StreakKind)[keyof typeof StreakKind];

export interface Streak {
  readonly kind: StreakKind;
  readonly length: number;
}

export interface StandingRow {
  readonly teamId: string;
  readonly rank: number;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly streak: Streak | null;
}

interface Tally {
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  results: StreakKind[];
}

function resultKind(mine: number, theirs: number): StreakKind {
  return mine > theirs ? StreakKind.Win : mine < theirs ? StreakKind.Loss : StreakKind.Tie;
}

function streakOf(results: readonly StreakKind[]): Streak | null {
  const last = results[results.length - 1];
  if (!last) return null;
  let length = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) length++;
  return { kind: last, length };
}

const winShare = (t: Pick<Tally, 'wins' | 'losses' | 'ties'>) => {
  const games = t.wins + t.losses + t.ties;
  return games > 0 ? (t.wins + t.ties / 2) / games : 0;
};

export function standings(league: League): StandingRow[] {
  const tallies = new Map<string, Tally>(
    league.teams.map((t) => [
      t.id,
      { wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, results: [] },
    ]),
  );
  const weeks = [...new Set(league.games.map((g) => g.week))].sort((a, b) => a - b);
  for (const week of weeks) {
    const scores: { team: string; points: number }[] = [];
    for (const g of league.games) {
      if (g.week !== week || g.status.kind !== 'final') continue;
      const home = tallies.get(g.home);
      const away = tallies.get(g.away);
      if (!home || !away) continue;
      const { homePoints, awayPoints } = g.status;
      home.pointsFor += homePoints;
      home.pointsAgainst += awayPoints;
      away.pointsFor += awayPoints;
      away.pointsAgainst += homePoints;
      for (const [tally, mine, theirs] of [
        [home, homePoints, awayPoints],
        [away, awayPoints, homePoints],
      ] as const) {
        const kind = resultKind(mine, theirs);
        tally.results.push(kind);
        if (kind === StreakKind.Win) tally.wins++;
        else if (kind === StreakKind.Loss) tally.losses++;
        else tally.ties++;
      }
      scores.push({ team: g.home, points: homePoints }, { team: g.away, points: awayPoints });
    }
    if (league.medianGame && scores.length > 0) {
      const winners = new Set(medianWinners(scores));
      for (const { team } of scores) {
        const tally = tallies.get(team);
        if (!tally) continue;
        if (winners.has(team)) tally.wins++;
        else tally.losses++;
      }
    }
  }
  return [...tallies]
    .sort(([, a], [, b]) => winShare(b) - winShare(a) || b.pointsFor - a.pointsFor)
    .map(([teamId, t], i) => ({
      teamId,
      rank: i + 1,
      wins: t.wins,
      losses: t.losses,
      ties: t.ties,
      pointsFor: t.pointsFor,
      pointsAgainst: t.pointsAgainst,
      streak: streakOf(t.results),
    }));
}
