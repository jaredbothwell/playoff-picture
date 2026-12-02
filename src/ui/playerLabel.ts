import type { PlayerDirectory } from '../domain/player';

export function playerLabel(playerId: string, players: PlayerDirectory): string {
  return players.get(playerId)?.name ?? (/^\d+$/.test(playerId) ? `Player ${playerId}` : playerId);
}

export function positionLabel(playerId: string, players: PlayerDirectory): string {
  return players.get(playerId)?.positions[0] ?? (/^\d+$/.test(playerId) ? '' : 'DEF');
}

export function shortName(name: string, position: string): string {
  if (position === 'DEF') return name.split(' ').at(-1) ?? name;
  const [first, ...rest] = name.split(' ');
  if (!first || rest.length === 0) return name;
  return `${first.charAt(0)}. ${rest.join(' ')}`;
}
