import { PlayersWire } from '../shared/playersWire';
import type { PlayerDirectory, PlayerInfo } from '../domain/player';

let pending: Promise<PlayerDirectory | null> | null = null;

export function toDirectory(wire: PlayersWire): PlayerDirectory {
  return new Map(
    Object.entries(wire.players).map(([id, [name, team, positions]]): [string, PlayerInfo] => [
      id,
      { id, name, team, positions },
    ]),
  );
}

async function fetchPlayers(): Promise<PlayerDirectory | null> {
  try {
    const res = await fetch('/api/players');
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return null;
    const parsed = PlayersWire.safeParse(await res.json());
    return parsed.success ? toDirectory(parsed.data) : null;
  } catch {
    return null;
  }
}

export function loadPlayers(): Promise<PlayerDirectory | null> {
  const request = (pending ??= fetchPlayers());
  void request.then((directory) => {
    if (directory === null && pending === request) pending = null;
  });
  return request;
}
