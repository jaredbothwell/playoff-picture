import { UNCLAIMED_OWNER, type Team } from '../domain/league';

export const NameMode = { Team: 'team', Owner: 'owner' } as const;
export type NameMode = (typeof NameMode)[keyof typeof NameMode];

export interface DisplayTeam extends Team {
  readonly altName: string;
}

export function displayTeam(team: Team, mode: NameMode): DisplayTeam {
  const owner = team.ownerName === UNCLAIMED_OWNER ? team.name : team.ownerName;
  return mode === NameMode.Owner
    ? { ...team, name: owner, altName: team.name }
    : { ...team, altName: team.ownerName };
}
