import {
  byesFor,
  HeadToHeadRule,
  UNCLAIMED_OWNER,
  type Game,
  type League,
  type Lineup,
  type RosterLineup,
  type Team,
} from '../../domain/league';
import type { z } from 'zod';
import { parse } from '../validate';
import {
  metadataText,
  SleeperLeague,
  SleeperMatchup,
  SleeperMatchups,
  SleeperRosters,
  SleeperUsers,
} from './schemas';

export interface SleeperRaw {
  readonly league: unknown;
  readonly rosters: unknown;
  readonly users: unknown;
  readonly matchups: ReadonlyMap<number, unknown>;
}

interface MatchupEntry {
  readonly rosterId: number;
  readonly matchupId: number;
  readonly points: number;
  readonly lineup: Omit<Lineup, 'week' | 'teamId'> | null;
}

function lineupOf(entry: z.output<typeof SleeperMatchup>): MatchupEntry['lineup'] {
  const { starters, players, players_points: pointsById, starters_points: startersPoints } = entry;
  if (!starters || !pointsById) return null;
  const starterIds = new Set(starters);
  const bench = (players ?? Object.keys(pointsById))
    .filter((id) => !starterIds.has(id))
    .map((id) => ({ playerId: id, points: pointsById[id] ?? 0 }));
  return {
    starters: starters.map((id, i) => ({
      playerId: id,
      points: pointsById[id] ?? startersPoints?.[i] ?? 0,
    })),
    bench,
  };
}

function parseMatchups(raw: unknown, week: number): MatchupEntry[] {
  return parse(SleeperMatchups, raw, `matchups for week ${week}`).flatMap((entry) =>
    entry.matchup_id === null
      ? []
      : [
          {
            rosterId: entry.roster_id,
            matchupId: entry.matchup_id,
            points: entry.custom_points ?? entry.points ?? 0,
            lineup: lineupOf(entry),
          },
        ],
  );
}

export function adaptSleeper(raw: SleeperRaw): League {
  const league = parse(SleeperLeague, raw.league, 'Sleeper league');
  const { settings } = league;
  const rosters = parse(SleeperRosters, raw.rosters, 'Sleeper rosters');
  const users = new Map(parse(SleeperUsers, raw.users, 'Sleeper users').map((u) => [u.user_id, u]));

  const divisionCount = settings.divisions ?? 0;
  const teams: Team[] = rosters.map((roster) => {
    const user = roster.owner_id ? users.get(roster.owner_id) : undefined;
    const division = roster.settings?.division ?? null;
    return {
      id: String(roster.roster_id),
      name: user?.metadata?.team_name ?? user?.display_name ?? `Team ${roster.roster_id}`,
      ownerId: roster.owner_id,
      ownerName: user?.display_name ?? UNCLAIMED_OWNER,
      avatarUrl: user?.avatar ? `https://sleepercdn.com/avatars/thumbs/${user.avatar}` : null,
      divisionId: divisionCount > 1 && division !== null ? String(division) : null,
    };
  });

  const playoffWeekStart = settings.playoff_week_start;
  const firstWeek = settings.start_week ?? 1;
  const lastRegularWeek = playoffWeekStart - 1;
  const lastScored = settings.last_scored_leg ?? firstWeek - 1;
  const lastFinalWeek = Math.min(lastScored, lastRegularWeek);

  const liveScores: Record<string, { homePoints: number; awayPoints: number }> = {};
  const liveWeekNumber = lastFinalWeek + 1;

  const parsedWeeks = new Map<number, MatchupEntry[]>();
  const entriesOf = (week: number): MatchupEntry[] => {
    const cached = parsedWeeks.get(week);
    if (cached) return cached;
    const parsed = parseMatchups(raw.matchups.get(week) ?? [], week);
    parsedWeeks.set(week, parsed);
    return parsed;
  };

  const gamesForWeek = (week: number, isFinal: boolean): Game[] => {
    const byMatchup = new Map<number, MatchupEntry[]>();
    for (const entry of entriesOf(week)) {
      const list = byMatchup.get(entry.matchupId) ?? [];
      list.push(entry);
      byMatchup.set(entry.matchupId, list);
    }
    return [...byMatchup]
      .sort(([a], [b]) => a - b)
      .flatMap(([matchupId, entries]) => {
        const [home, away] = entries;
        if (!home || !away || entries.length !== 2) return [];
        const id = `${week}-${matchupId}`;
        if (week === liveWeekNumber) {
          liveScores[id] = { homePoints: home.points, awayPoints: away.points };
        }
        return [
          {
            id,
            week,
            home: String(home.rosterId),
            away: String(away.rosterId),
            status: isFinal
              ? ({ kind: 'final', homePoints: home.points, awayPoints: away.points } as const)
              : ({ kind: 'scheduled' } as const),
          },
        ];
      });
  };

  const games: Game[] = [];
  for (let week = firstWeek; week <= lastRegularWeek; week++) {
    games.push(...gamesForWeek(week, week <= lastFinalWeek));
  }
  const postseasonGames = [...raw.matchups.keys()]
    .filter((week) => week > lastRegularWeek)
    .sort((a, b) => a - b)
    .flatMap((week) => gamesForWeek(week, week <= lastScored));

  const liveWeek =
    liveWeekNumber <= lastRegularWeek &&
    Object.values(liveScores).some((s) => s.homePoints > 0 || s.awayPoints > 0)
      ? { week: liveWeekNumber, scores: liveScores }
      : null;
  const lineups: Lineup[] = [...raw.matchups.keys()]
    .filter((week) => week >= firstWeek && (week <= lastScored || week === liveWeek?.week))
    .sort((a, b) => a - b)
    .flatMap((week) =>
      entriesOf(week).flatMap((entry) =>
        entry.lineup ? [{ week, teamId: String(entry.rosterId), ...entry.lineup }] : [],
      ),
    );

  const rosterLineups: RosterLineup[] = rosters.map((roster) => {
    const starters = roster.starters ?? [];
    const unavailable = new Set([...starters, ...(roster.reserve ?? []), ...(roster.taxi ?? [])]);
    return {
      teamId: String(roster.roster_id),
      starters,
      bench: (roster.players ?? []).filter((id) => !unavailable.has(id)),
      reserve: roster.reserve ?? [],
      taxi: roster.taxi ?? [],
    };
  });

  const playoffTeams = settings.playoff_teams;
  const divisions = Array.from({ length: divisionCount > 1 ? divisionCount : 0 }, (_, i) => ({
    id: String(i + 1),
    name: metadataText(league.metadata, `division_${i + 1}`) ?? `Division ${i + 1}`,
  }));

  return {
    provider: 'sleeper',
    id: league.league_id,
    name: league.name ?? 'Sleeper League',
    season: league.season ?? '',
    teams,
    games,
    postseasonGames,
    rosterPositions: league.roster_positions ?? [],
    lineups,
    rosters: rosterLineups,
    complete: league.status === 'complete',
    firstWeek,
    lastRegularWeek,
    lastFinalWeek,
    playoff: {
      teams: playoffTeams,
      byes: byesFor(playoffTeams),
      divisionWinnersFirst: divisions.length > 1,
    },
    headToHead: HeadToHeadRule.None,
    medianGame: settings.league_average_match === 1,
    divisions,
    liveWeek,
  };
}
