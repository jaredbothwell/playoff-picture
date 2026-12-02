import type { PlayerDirectory } from '../domain/player';

export function playerLabel(playerId: string, players: PlayerDirectory): string {
  return players.get(playerId)?.name ?? (/^\d+$/.test(playerId) ? `Player ${playerId}` : playerId);
}

export function positionLabel(playerId: string, players: PlayerDirectory): string {
  return players.get(playerId)?.positions[0] ?? (/^\d+$/.test(playerId) ? '' : 'DEF');
}
