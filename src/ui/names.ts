import { NameMode } from '../app/display';
import { UNCLAIMED_OWNER, type Team } from '../domain/league';

export interface DisplayTeam extends Team {
  readonly altName: string;
}

export function displayTeam(team: Team, mode: NameMode): DisplayTeam {
  const owner = team.ownerName === UNCLAIMED_OWNER ? team.name : team.ownerName;
  return mode === NameMode.Owner
    ? { ...team, name: owner, altName: team.name }
    : { ...team, altName: team.ownerName };
}
