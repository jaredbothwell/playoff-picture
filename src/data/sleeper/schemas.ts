import { z } from 'zod';

const text = z
  .string()
  .nullish()
  .transform((value) => (value ? value : null));

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? null);

export const LeagueId = z.string().regex(/^\d+$/, 'Sleeper league IDs are numbers');

export const SleeperLeague = z.looseObject({
  league_id: z.string(),
  name: text,
  season: text,
  status: text,
  previous_league_id: text,
  metadata: z.record(z.string(), z.unknown()).nullish(),
  settings: z.looseObject({
    playoff_week_start: z.number(),
    playoff_teams: z.number(),
    start_week: optionalNumber,
    last_scored_leg: optionalNumber,
    divisions: optionalNumber,
    league_average_match: optionalNumber,
  }),
});
export type SleeperLeague = z.output<typeof SleeperLeague>;

export const SleeperSeasonLink = z.looseObject({
  season: z.string(),
  previous_league_id: text,
});

export const SleeperRoster = z.looseObject({
  roster_id: z.number(),
  owner_id: text,
  settings: z.looseObject({ division: optionalNumber }).nullish(),
});

export const SleeperUser = z.looseObject({
  user_id: z.string(),
  display_name: text,
  avatar: text,
  metadata: z.looseObject({ team_name: text }).nullish(),
});

export const SleeperMatchup = z.looseObject({
  roster_id: z.number(),
  matchup_id: optionalNumber,
  points: optionalNumber,
  custom_points: optionalNumber,
});

export const SleeperRosters = z.array(SleeperRoster);
export const SleeperUsers = z.array(SleeperUser);
export const SleeperMatchups = z.array(SleeperMatchup);

export const CachedRaw = z.object({
  league: z.unknown(),
  rosters: z.unknown(),
  users: z.unknown(),
  matchups: z.array(z.tuple([z.number(), z.unknown()])),
});

export function metadataText(
  metadata: Readonly<Record<string, unknown>> | null | undefined,
  key: string,
): string | null {
  const result = z.string().min(1).safeParse(metadata?.[key]);
  return result.success ? result.data : null;
}
