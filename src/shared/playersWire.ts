import { z } from 'zod';

export const PlayersWire = z.object({
  updatedAt: z.number(),
  players: z.record(z.string(), z.tuple([z.string(), z.string().nullable(), z.array(z.string())])),
});
export type PlayersWire = z.output<typeof PlayersWire>;
