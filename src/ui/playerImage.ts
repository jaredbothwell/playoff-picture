export interface PlayerImage {
  readonly url: string;
  readonly logo: boolean;
}

export function isTeamDefense(playerId: string): boolean {
  return !/^\d+$/.test(playerId);
}

export function playerImage(playerId: string): PlayerImage {
  return isTeamDefense(playerId)
    ? {
        url: `https://sleepercdn.com/images/team_logos/nfl/${playerId.toLowerCase()}.png`,
        logo: true,
      }
    : { url: `https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`, logo: false };
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();
}
