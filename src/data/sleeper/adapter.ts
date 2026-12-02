import {
  byesFor,
  HeadToHeadRule,
  UNCLAIMED_OWNER,
  type Game,
  type League,
  type Team,
} from '../../domain/league';
import { array, isRecord, num, optNum, optStr, record, str, type JsonRecord } from '../guards';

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
}

function parseMatchups(raw: unknown, week: number): MatchupEntry[] {
  return array(raw, `matchups week ${week}`).flatMap((entry) => {
    const e = record(entry, `matchup entry week ${week}`);
    const matchupId = optNum(e['matchup_id']);
    if (matchupId === null) return [];
    const custom = optNum(e['custom_points']);
    return [
      {
        rosterId: num(e['roster_id'], 'matchup roster_id'),
        matchupId,
        points: custom ?? optNum(e['points']) ?? 0,
      },
    ];
  });
}

function teamName(user: JsonRecord | undefined, rosterId: number): string {
  if (!user) return `Team ${rosterId}`;
  const metadata = isRecord(user['metadata']) ? user['metadata'] : {};
  return optStr(metadata['team_name']) ?? optStr(user['display_name']) ?? `Team ${rosterId}`;
}

export function adaptSleeper(raw: SleeperRaw): League {
  const league = record(raw.league, 'league');
  const settings = record(league['settings'], 'league.settings');
  const metadata = isRecord(league['metadata']) ? league['metadata'] : {};

  const users = new Map<string, JsonRecord>();
  for (const u of array(raw.users, 'users')) {
    const user = record(u, 'user');
    users.set(str(user['user_id'], 'user_id'), user);
  }

  const divisionCount = optNum(settings['divisions']) ?? 0;
  const teams: Team[] = array(raw.rosters, 'rosters').map((r) => {
    const roster = record(r, 'roster');
    const rosterId = num(roster['roster_id'], 'roster_id');
    const ownerId = optStr(roster['owner_id']);
    const user = ownerId ? users.get(ownerId) : undefined;
    const rosterSettings = isRecord(roster['settings']) ? roster['settings'] : {};
    const division = optNum(rosterSettings['division']);
    const avatar = user ? optStr(user['avatar']) : null;
    return {
      id: String(rosterId),
      name: teamName(user, rosterId),
      ownerId,
      ownerName: (user && optStr(user['display_name'])) ?? UNCLAIMED_OWNER,
      avatarUrl: avatar ? `https://sleepercdn.com/avatars/thumbs/${avatar}` : null,
      divisionId: divisionCount > 1 && division !== null ? String(division) : null,
    };
  });

  const playoffWeekStart = num(settings['playoff_week_start'], 'playoff_week_start');
  const firstWeek = optNum(settings['start_week']) ?? 1;
  const lastRegularWeek = playoffWeekStart - 1;
  const lastScored = optNum(settings['last_scored_leg']) ?? firstWeek - 1;
  const lastFinalWeek = Math.min(lastScored, lastRegularWeek);

  const liveScores: Record<string, { homePoints: number; awayPoints: number }> = {};
  const liveWeekNumber = lastFinalWeek + 1;

  const gamesForWeek = (week: number, isFinal: boolean): Game[] => {
    const byMatchup = new Map<number, MatchupEntry[]>();
    for (const entry of parseMatchups(raw.matchups.get(week) ?? [], week)) {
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

  const playoffTeams = num(settings['playoff_teams'], 'playoff_teams');
  const divisions = Array.from({ length: divisionCount > 1 ? divisionCount : 0 }, (_, i) => ({
    id: String(i + 1),
    name: optStr(metadata[`division_${i + 1}`]) ?? `Division ${i + 1}`,
  }));

  return {
    provider: 'sleeper',
    id: str(league['league_id'], 'league_id'),
    name: optStr(league['name']) ?? 'Sleeper League',
    season: optStr(league['season']) ?? '',
    teams,
    games,
    postseasonGames,
    complete: optStr(league['status']) === 'complete',
    firstWeek,
    lastRegularWeek,
    lastFinalWeek,
    playoff: {
      teams: playoffTeams,
      byes: byesFor(playoffTeams),
      divisionWinnersFirst: divisions.length > 1,
    },
    headToHead: HeadToHeadRule.None,
    medianGame: optNum(settings['league_average_match']) === 1,
    divisions,
    liveWeek:
      liveWeekNumber <= lastRegularWeek &&
      Object.values(liveScores).some((s) => s.homePoints > 0 || s.awayPoints > 0)
        ? { week: liveWeekNumber, scores: liveScores }
        : null,
  };
}
