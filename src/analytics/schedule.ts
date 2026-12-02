import type { League } from '../domain/league';
import { buildScoreModels, winProbability } from './scoring';

export interface WinLoss {
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
}

export interface WeekAllPlay extends WinLoss {
  readonly week: number;
  readonly points: number;
  readonly rank: number;
}

export interface TeamSchedule {
  readonly teamId: string;
  readonly record: WinLoss;
  readonly allPlay: WinLoss;
  readonly expectedWins: number;
  readonly luck: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly gamesPlayed: number;
  readonly pastOpponentPpg: number | null;
  readonly remainingOpponentPpg: number | null;
  readonly remainingGames: number;
  readonly expectedWinsLeft: number;
  readonly weeks: readonly WeekAllPlay[];
}

interface Tally {
  wins: number;
  losses: number;
  ties: number;
}

const emptyTally = (): Tally => ({ wins: 0, losses: 0, ties: 0 });

function addResult(tally: Tally, mine: number, theirs: number): void {
  if (mine > theirs) tally.wins++;
  else if (mine < theirs) tally.losses++;
  else tally.ties++;
}

const mean = (values: readonly number[]) =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function scheduleStrength(league: League, coinFlip: boolean): TeamSchedule[] {
  const ids = league.teams.map((t) => t.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const models = buildScoreModels(league, coinFlip);
  const scores = new Map<string, number[]>(ids.map((id) => [id, []]));
  const weekScores = new Map<number, Map<string, number>>();
  for (const g of league.games) {
    if (g.status.kind !== 'final') continue;
    scores.get(g.home)?.push(g.status.homePoints);
    scores.get(g.away)?.push(g.status.awayPoints);
    const week = weekScores.get(g.week) ?? new Map<string, number>();
    week.set(g.home, g.status.homePoints);
    week.set(g.away, g.status.awayPoints);
    weekScores.set(g.week, week);
  }
  const ppg = new Map(ids.map((id) => [id, mean(scores.get(id) ?? []) ?? 0]));
  const weeks = [...weekScores.keys()].sort((a, b) => a - b);

  return ids.map((teamId) => {
    const record = emptyTally();
    const allPlay = emptyTally();
    let pointsFor = 0;
    let pointsAgainst = 0;
    const pastOpponents: number[] = [];
    const remainingOpponents: number[] = [];
    let expectedWinsLeft = 0;
    for (const g of league.games) {
      if (g.home !== teamId && g.away !== teamId) continue;
      const opponent = g.home === teamId ? g.away : g.home;
      if (g.status.kind === 'final') {
        const mine = g.home === teamId ? g.status.homePoints : g.status.awayPoints;
        const theirs = g.home === teamId ? g.status.awayPoints : g.status.homePoints;
        addResult(record, mine, theirs);
        pointsFor += mine;
        pointsAgainst += theirs;
        pastOpponents.push(ppg.get(opponent) ?? 0);
      } else {
        remainingOpponents.push(ppg.get(opponent) ?? 0);
        const me = models.teams[index.get(teamId) ?? -1] ?? models.league;
        const them = models.teams[index.get(opponent) ?? -1] ?? models.league;
        expectedWinsLeft += winProbability(me, them);
      }
    }
    const weekly = weeks.flatMap((week) => {
      const scoresThisWeek = weekScores.get(week);
      const mine = scoresThisWeek?.get(teamId);
      if (!scoresThisWeek || mine === undefined) return [];
      const tally = emptyTally();
      for (const [other, points] of scoresThisWeek) {
        if (other !== teamId) addResult(tally, mine, points);
      }
      allPlay.wins += tally.wins;
      allPlay.losses += tally.losses;
      allPlay.ties += tally.ties;
      return [{ week, points: mine, rank: tally.losses + 1, ...tally }];
    });
    const gamesPlayed = record.wins + record.losses + record.ties;
    const allPlayGames = allPlay.wins + allPlay.losses + allPlay.ties;
    const expectedWins =
      allPlayGames > 0 ? ((allPlay.wins + allPlay.ties / 2) / allPlayGames) * gamesPlayed : 0;
    return {
      teamId,
      record,
      allPlay,
      expectedWins,
      luck: record.wins + record.ties / 2 - expectedWins,
      pointsFor,
      pointsAgainst,
      gamesPlayed,
      pastOpponentPpg: mean(pastOpponents),
      remainingOpponentPpg: mean(remainingOpponents),
      remainingGames: remainingOpponents.length,
      expectedWinsLeft,
      weeks: weekly,
    };
  });
}

const winShare = (r: WinLoss) => {
  const games = r.wins + r.losses + r.ties;
  return games > 0 ? (r.wins + r.ties / 2) / games : 0;
};

export function standingsOrder(rows: readonly TeamSchedule[]): string[] {
  return rows
    .slice()
    .sort((a, b) => winShare(b.record) - winShare(a.record) || b.pointsFor - a.pointsFor)
    .map((r) => r.teamId);
}
