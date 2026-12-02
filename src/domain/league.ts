export type TeamId = string;

export const UNCLAIMED_OWNER = 'Unclaimed';

export interface Team {
  readonly id: TeamId;
  readonly name: string;
  readonly ownerId: string | null;
  readonly ownerName: string;
  readonly avatarUrl: string | null;
  readonly divisionId: string | null;
}

export type GameStatus =
  | { readonly kind: 'final'; readonly homePoints: number; readonly awayPoints: number }
  | { readonly kind: 'scheduled' };

export interface Game {
  readonly id: string;
  readonly week: number;
  readonly home: TeamId;
  readonly away: TeamId;
  readonly status: GameStatus;
}

export const HeadToHeadRule = {
  None: 'none',
  WinPct: 'winPct',
  Sweep: 'sweep',
} as const;
export type HeadToHeadRule = (typeof HeadToHeadRule)[keyof typeof HeadToHeadRule];

export interface Division {
  readonly id: string;
  readonly name: string;
}

export const PlayoffRoundType = {
  OneWeek: 'oneWeek',
  TwoWeekFinal: 'twoWeekFinal',
  TwoWeekRounds: 'twoWeekRounds',
} as const;
export type PlayoffRoundType = (typeof PlayoffRoundType)[keyof typeof PlayoffRoundType];

export const ConsolationMode = { Consolation: 'consolation', ToiletBowl: 'toiletBowl' } as const;
export type ConsolationMode = (typeof ConsolationMode)[keyof typeof ConsolationMode];

export interface PlayoffFormat {
  readonly teams: number;
  readonly byes: number;
  readonly divisionWinnersFirst: boolean;
  readonly roundType: PlayoffRoundType;
  readonly consolationMode: ConsolationMode | null;
}

export interface LineupPlayer {
  readonly playerId: string;
  readonly points: number;
}

export interface Lineup {
  readonly week: number;
  readonly teamId: TeamId;
  readonly starters: readonly LineupPlayer[];
  readonly bench: readonly LineupPlayer[];
  readonly reserve?: readonly LineupPlayer[];
  readonly taxi?: readonly LineupPlayer[];
}

export interface RosterLineup {
  readonly teamId: TeamId;
  readonly starters: readonly string[];
  readonly bench: readonly string[];
  readonly reserve: readonly string[];
  readonly taxi: readonly string[];
}

export const EMPTY_SLOT = '0';

export interface BracketFeed {
  readonly kind: 'winnerOf' | 'loserOf';
  readonly match: number;
}

export type BracketSlot =
  | { readonly kind: 'team'; readonly teamId: TeamId; readonly from?: BracketFeed }
  | { readonly kind: 'winnerOf'; readonly match: number }
  | { readonly kind: 'loserOf'; readonly match: number }
  | { readonly kind: 'tbd' };

export interface BracketMatch {
  readonly round: number;
  readonly match: number;
  readonly placement: number | null;
  readonly slots: readonly [BracketSlot, BracketSlot];
  readonly winner: TeamId | null;
  readonly loser: TeamId | null;
}

export interface Brackets {
  readonly winners: readonly BracketMatch[];
  readonly consolation: readonly BracketMatch[];
}

export interface LiveScore {
  readonly homePoints: number;
  readonly awayPoints: number;
}

export interface LiveWeek {
  readonly week: number;
  readonly scores: Readonly<Record<string, LiveScore>>;
}

export interface League {
  readonly provider: 'sleeper';
  readonly id: string;
  readonly name: string;
  readonly season: string;
  readonly teams: readonly Team[];
  readonly games: readonly Game[];
  readonly postseasonGames: readonly Game[];
  readonly rosterPositions: readonly string[];
  readonly lineups: readonly Lineup[];
  readonly rosters: readonly RosterLineup[];
  readonly brackets: Brackets;
  readonly complete: boolean;
  readonly firstWeek: number;
  readonly lastRegularWeek: number;
  readonly lastFinalWeek: number;
  readonly playoff: PlayoffFormat;
  readonly headToHead: HeadToHeadRule;
  readonly medianGame: boolean;
  readonly divisions: readonly Division[];
  readonly liveWeek: LiveWeek | null;
}

const SCORES_SETTLED_DAYS = new Set([1, 2, 3]);

export function liveScoresByDefault(league: League, now: Date): boolean {
  return league.liveWeek !== null && SCORES_SETTLED_DAYS.has(now.getDay());
}

export function withLiveWeek(league: League): League {
  const { liveWeek } = league;
  if (!liveWeek) return league;
  return {
    ...league,
    lastFinalWeek: liveWeek.week,
    liveWeek: null,
    games: league.games.map((g) => {
      const score = g.week === liveWeek.week ? liveWeek.scores[g.id] : undefined;
      return score ? { ...g, status: { kind: 'final', ...score } } : g;
    }),
  };
}

export interface LeagueSeason {
  readonly id: string;
  readonly season: string;
}

export function byesFor(playoffTeams: number): number {
  const bracket = 2 ** Math.ceil(Math.log2(Math.max(playoffTeams, 1)));
  return bracket - playoffTeams;
}
