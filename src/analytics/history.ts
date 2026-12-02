import { ConsolationMode, type League, type Team } from '../domain/league';
import { biggestLoser, bracketRounds, podium, resolveConsolationMode } from './bracket';
import { pairKey, type PairGame, type PairRecord } from './headToHead';
import { GameResult } from './matrix';
import { standings } from './standings';

export const ownerKey = (league: League, team: Team): string =>
  team.ownerId ?? `${league.season}:${team.id}`;

export interface Finisher {
  readonly ownerKey: string;
  readonly teamId: string;
  readonly teamName: string;
  readonly record: string;
}

export interface SeasonSummary {
  readonly season: string;
  readonly leagueId: string;
  readonly complete: boolean;
  readonly champion: Finisher | null;
  readonly runnerUp: Finisher | null;
  readonly third: Finisher | null;
  readonly leader: Finisher | null;
  readonly lastPlace: Finisher | null;
  readonly topScorer: (Finisher & { readonly points: number }) | null;
}

export interface ManagerSeason {
  readonly season: string;
  readonly rank: number;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly finish: number | null;
  readonly playoffs: boolean;
  readonly teamName: string;
}

export interface Manager {
  readonly key: string;
  readonly ownerName: string;
  readonly teamName: string;
  readonly avatarUrl: string | null;
  readonly seasons: readonly ManagerSeason[];
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly games: number;
  readonly winPct: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly titles: number;
  readonly runnerUps: number;
  readonly thirds: number;
  readonly playoffs: number;
  readonly lastPlaces: number;
  readonly averageRank: number;
  readonly bestRank: number;
}

export interface Extreme {
  readonly ownerKey: string;
  readonly opponentKey: string | null;
  readonly season: string;
  readonly week: number | null;
  readonly value: number;
  readonly detail: string | null;
}

export interface HistoryRecords {
  readonly highScore: Extreme | null;
  readonly lowScore: Extreme | null;
  readonly biggestWin: Extreme | null;
  readonly closestWin: Extreme | null;
  readonly highestLoss: Extreme | null;
  readonly lowestWin: Extreme | null;
  readonly bestSeason: Extreme | null;
  readonly worstSeason: Extreme | null;
  readonly mostPoints: Extreme | null;
  readonly fewestPoints: Extreme | null;
  readonly winStreak: Extreme | null;
  readonly lossStreak: Extreme | null;
}

export interface History {
  readonly seasons: readonly SeasonSummary[];
  readonly managers: readonly Manager[];
  readonly records: HistoryRecords;
}

const recordText = (r: { wins: number; losses: number; ties: number }) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

const share = (r: { wins: number; losses: number; ties: number }) => {
  const games = r.wins + r.losses + r.ties;
  return games > 0 ? (r.wins + r.ties / 2) / games : 0;
};

function playoffTeams(league: League): Set<string> {
  return new Set(
    league.brackets.winners.flatMap((m) =>
      m.slots.flatMap((s) => (s.kind === 'team' ? [s.teamId] : [])),
    ),
  );
}

function lastPlaceId(league: League, ranked: readonly { teamId: string }[]): string | null {
  const mode = resolveConsolationMode(league);
  if (mode === ConsolationMode.ToiletBowl) {
    const rounds = bracketRounds(league, league.brackets.consolation, { consolation: true, mode });
    const loser = biggestLoser(rounds);
    if (loser) return loser;
  }
  return ranked.at(-1)?.teamId ?? null;
}

interface Tally {
  key: string;
  ownerName: string;
  teamName: string;
  avatarUrl: string | null;
  seasons: ManagerSeason[];
  pointsAgainst: number;
  titles: number;
  runnerUps: number;
  thirds: number;
  lastPlaces: number;
}

interface GameLine {
  readonly ownerKey: string;
  readonly opponentKey: string;
  readonly season: string;
  readonly week: number;
  readonly points: number;
  readonly opponentPoints: number;
}

const bestOf = (
  list: readonly Extreme[],
  better: (a: Extreme, b: Extreme) => boolean,
): Extreme | null =>
  list.reduce<Extreme | null>((best, e) => (!best || better(e, best) ? e : best), null);

export function buildHistory(leagues: readonly League[]): History {
  const ordered = leagues.slice().sort((a, b) => a.season.localeCompare(b.season));
  const tallies = new Map<string, Tally>();
  const summaries: SeasonSummary[] = [];
  const lines: GameLine[] = [];
  const seasonExtremes: Extreme[] = [];
  const streaks: { win: Extreme[]; loss: Extreme[] } = { win: [], loss: [] };

  for (const league of ordered) {
    const teams = new Map(league.teams.map((t) => [t.id, t]));
    const rows = standings(league);
    const inPlayoffs = playoffTeams(league);
    const pod = league.complete ? podium(league.brackets.winners) : null;
    const row = new Map(rows.map((r) => [r.teamId, r]));
    const finisher = (teamId: string | null | undefined): Finisher | null => {
      const team = teamId ? teams.get(teamId) : undefined;
      const standing = teamId ? row.get(teamId) : undefined;
      return team && standing
        ? {
            ownerKey: ownerKey(league, team),
            teamId: team.id,
            teamName: team.name,
            record: recordText(standing),
          }
        : null;
    };

    const lastId = league.complete ? lastPlaceId(league, rows) : null;
    const top = rows.reduce<(typeof rows)[number] | null>(
      (best, r) => (!best || r.pointsFor > best.pointsFor ? r : best),
      null,
    );
    const topFinisher = finisher(top?.teamId);
    summaries.push({
      season: league.season,
      leagueId: league.id,
      complete: league.complete,
      champion: finisher(pod?.champion),
      runnerUp: finisher(pod?.runnerUp),
      third: finisher(pod?.third),
      leader: finisher(rows[0]?.teamId),
      lastPlace: finisher(lastId),
      topScorer: topFinisher && top ? { ...topFinisher, points: top.pointsFor } : null,
    });

    for (const r of rows) {
      const team = teams.get(r.teamId);
      if (!team) continue;
      const key = ownerKey(league, team);
      const tally = tallies.get(key) ?? {
        key,
        ownerName: team.ownerName,
        teamName: team.name,
        avatarUrl: team.avatarUrl,
        seasons: [],
        pointsAgainst: 0,
        titles: 0,
        runnerUps: 0,
        thirds: 0,
        lastPlaces: 0,
      };
      tally.ownerName = team.ownerName;
      tally.teamName = team.name;
      tally.avatarUrl = team.avatarUrl ?? tally.avatarUrl;
      tally.pointsAgainst += r.pointsAgainst;
      const finish =
        pod?.champion === r.teamId
          ? 1
          : pod?.runnerUp === r.teamId
            ? 2
            : pod?.third === r.teamId
              ? 3
              : null;
      if (finish === 1) tally.titles += 1;
      if (finish === 2) tally.runnerUps += 1;
      if (finish === 3) tally.thirds += 1;
      if (lastId === r.teamId) tally.lastPlaces += 1;
      tally.seasons.push({
        season: league.season,
        rank: r.rank,
        wins: r.wins,
        losses: r.losses,
        ties: r.ties,
        pointsFor: r.pointsFor,
        finish,
        playoffs: inPlayoffs.has(r.teamId),
        teamName: team.name,
      });
      tallies.set(key, tally);

      const games = r.wins + r.losses + r.ties;
      if (games > 0 && (league.complete || games >= 4)) {
        const detail = recordText(r);
        const base = {
          ownerKey: key,
          opponentKey: null,
          season: league.season,
          week: null,
          detail,
        };
        seasonExtremes.push({ ...base, value: share(r) });
      }
    }

    const results = new Map<string, { kind: 'W' | 'L' | 'T'; week: number }[]>();
    const games = league.games
      .filter((g) => g.status.kind === 'final')
      .sort((a, b) => a.week - b.week);
    for (const g of games) {
      if (g.status.kind !== 'final') continue;
      const home = teams.get(g.home);
      const away = teams.get(g.away);
      if (!home || !away) continue;
      const hk = ownerKey(league, home);
      const ak = ownerKey(league, away);
      const { homePoints, awayPoints } = g.status;
      lines.push(
        {
          ownerKey: hk,
          opponentKey: ak,
          season: league.season,
          week: g.week,
          points: homePoints,
          opponentPoints: awayPoints,
        },
        {
          ownerKey: ak,
          opponentKey: hk,
          season: league.season,
          week: g.week,
          points: awayPoints,
          opponentPoints: homePoints,
        },
      );
      for (const [id, mine, theirs] of [
        [g.home, homePoints, awayPoints],
        [g.away, awayPoints, homePoints],
      ] as const) {
        const list = results.get(id) ?? [];
        list.push({ kind: mine > theirs ? 'W' : mine < theirs ? 'L' : 'T', week: g.week });
        results.set(id, list);
      }
    }
    for (const [teamId, list] of results) {
      const team = teams.get(teamId);
      if (!team) continue;
      for (const kind of ['W', 'L'] as const) {
        let run = 0;
        let best = 0;
        let end = 0;
        for (const r of list) {
          run = r.kind === kind ? run + 1 : 0;
          if (run > best) {
            best = run;
            end = r.week;
          }
        }
        if (best > 0) {
          streaks[kind === 'W' ? 'win' : 'loss'].push({
            ownerKey: ownerKey(league, team),
            opponentKey: null,
            season: league.season,
            week: end,
            value: best,
            detail: null,
          });
        }
      }
    }
  }

  const managers: Manager[] = [...tallies.values()].map((t) => {
    const wins = t.seasons.reduce((a, s) => a + s.wins, 0);
    const losses = t.seasons.reduce((a, s) => a + s.losses, 0);
    const ties = t.seasons.reduce((a, s) => a + s.ties, 0);
    const ranks = t.seasons.map((s) => s.rank);
    return {
      key: t.key,
      ownerName: t.ownerName,
      teamName: t.teamName,
      avatarUrl: t.avatarUrl,
      seasons: t.seasons,
      wins,
      losses,
      ties,
      games: wins + losses + ties,
      winPct: share({ wins, losses, ties }),
      pointsFor: t.seasons.reduce((a, s) => a + s.pointsFor, 0),
      pointsAgainst: t.pointsAgainst,
      titles: t.titles,
      runnerUps: t.runnerUps,
      thirds: t.thirds,
      playoffs: t.seasons.filter((s) => s.playoffs).length,
      lastPlaces: t.lastPlaces,
      averageRank: ranks.reduce((a, b) => a + b, 0) / (ranks.length || 1),
      bestRank: Math.min(...ranks),
    };
  });
  managers.sort((a, b) => b.titles - a.titles || b.winPct - a.winPct || b.pointsFor - a.pointsFor);

  const game = (
    pick: (l: GameLine) => number,
    where: (l: GameLine) => boolean,
    better: (a: number, b: number) => boolean,
  ): Extreme | null =>
    bestOf(
      lines.filter(where).map((l) => ({
        ownerKey: l.ownerKey,
        opponentKey: l.opponentKey,
        season: l.season,
        week: l.week,
        value: pick(l),
        detail: `${l.points.toFixed(2)}–${l.opponentPoints.toFixed(2)}`,
      })),
      (a, b) => better(a.value, b.value),
    );
  const higher = (a: number, b: number) => a > b;
  const lower = (a: number, b: number) => a < b;
  const complete = new Set(ordered.filter((l) => l.complete).map((l) => l.season));
  const seasonPoints = managers.flatMap((m) =>
    m.seasons
      .filter((s) => complete.has(s.season))
      .map((s) => ({
        ownerKey: m.key,
        opponentKey: null,
        season: s.season,
        week: null,
        value: s.pointsFor,
        detail: recordText(s),
      })),
  );
  const finishedSeasons = seasonExtremes.filter((e) => complete.has(e.season));

  const records: HistoryRecords = {
    highScore: game(
      (l) => l.points,
      () => true,
      higher,
    ),
    lowScore: game(
      (l) => l.points,
      () => true,
      lower,
    ),
    biggestWin: game(
      (l) => l.points - l.opponentPoints,
      (l) => l.points > l.opponentPoints,
      higher,
    ),
    closestWin: game(
      (l) => l.points - l.opponentPoints,
      (l) => l.points > l.opponentPoints,
      lower,
    ),
    highestLoss: game(
      (l) => l.points,
      (l) => l.points < l.opponentPoints,
      higher,
    ),
    lowestWin: game(
      (l) => l.points,
      (l) => l.points > l.opponentPoints,
      lower,
    ),
    bestSeason: bestOf(finishedSeasons, (a, b) => a.value > b.value),
    worstSeason: bestOf(finishedSeasons, (a, b) => a.value < b.value),
    mostPoints: bestOf(seasonPoints, (a, b) => a.value > b.value),
    fewestPoints: bestOf(seasonPoints, (a, b) => a.value < b.value),
    winStreak: bestOf(streaks.win, (a, b) => a.value > b.value),
    lossStreak: bestOf(streaks.loss, (a, b) => a.value > b.value),
  };

  return { seasons: summaries.reverse(), managers, records };
}

export interface HistoryGame extends PairGame {
  readonly season: string;
}

export interface HistoryPairRecord extends PairRecord {
  readonly games: readonly HistoryGame[];
}

const blank: HistoryPairRecord = {
  wins: 0,
  losses: 0,
  ties: 0,
  pointsFor: 0,
  pointsAgainst: 0,
  upcoming: 0,
  games: [],
};

export function allTimeHeadToHead(
  leagues: readonly League[],
  includePostseason: boolean,
): Map<string, HistoryPairRecord> {
  const records = new Map<string, HistoryPairRecord>();
  const ordered = leagues.slice().sort((a, b) => a.season.localeCompare(b.season));
  for (const league of ordered) {
    const teams = new Map(league.teams.map((t) => [t.id, t]));
    const all = [
      ...league.games.map((g) => ({ g, post: false })),
      ...(includePostseason ? league.postseasonGames.map((g) => ({ g, post: true })) : []),
    ];
    for (const { g, post } of all) {
      if (g.status.kind !== 'final') continue;
      const home = teams.get(g.home);
      const away = teams.get(g.away);
      if (!home || !away) continue;
      const { homePoints, awayPoints } = g.status;
      for (const [me, them, mine, theirs] of [
        [home, away, homePoints, awayPoints],
        [away, home, awayPoints, homePoints],
      ] as const) {
        const key = pairKey(ownerKey(league, me), ownerKey(league, them));
        const current = records.get(key) ?? blank;
        const result =
          mine > theirs ? GameResult.Win : mine < theirs ? GameResult.Loss : GameResult.Tie;
        records.set(key, {
          ...current,
          wins: current.wins + (result === GameResult.Win ? 1 : 0),
          losses: current.losses + (result === GameResult.Loss ? 1 : 0),
          ties: current.ties + (result === GameResult.Tie ? 1 : 0),
          pointsFor: current.pointsFor + mine,
          pointsAgainst: current.pointsAgainst + theirs,
          games: [
            ...current.games,
            {
              gameId: `${league.season}:${g.id}`,
              season: league.season,
              week: g.week,
              points: mine,
              opponentPoints: theirs,
              result,
              postseason: post,
            },
          ],
        });
      }
    }
  }
  return records;
}
