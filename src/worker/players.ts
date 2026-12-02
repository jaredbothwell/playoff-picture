import { z } from 'zod';
import type { PlayersWire } from '../shared/playersWire';

const SleeperPlayers = z.record(
  z.string(),
  z.looseObject({
    full_name: z.string().nullish(),
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
    team: z.string().nullish(),
    position: z.string().nullish(),
    fantasy_positions: z.array(z.string()).nullish(),
  }),
);

export function slimPlayers(raw: unknown, now: number): PlayersWire {
  const players: PlayersWire['players'] = {};
  for (const [id, p] of Object.entries(SleeperPlayers.parse(raw))) {
    const positions = p.fantasy_positions?.length
      ? p.fantasy_positions
      : p.position
        ? [p.position]
        : [];
    if (positions.length === 0) continue;
    const name = p.full_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || id;
    players[id] = [name, p.team ?? null, positions];
  }
  return { updatedAt: now, players };
}
