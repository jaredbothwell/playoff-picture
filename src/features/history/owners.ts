import type { Manager } from '../../analytics/history';
import { UNCLAIMED_OWNER } from '../../domain/league';
import { displayTeam, type DisplayTeam, type NameMode } from '../../ui/names';

export function ownerTeams(managers: readonly Manager[], mode: NameMode): Map<string, DisplayTeam> {
  return new Map(
    managers.map((m) => [
      m.key,
      displayTeam(
        {
          id: m.key,
          name: m.teamName,
          ownerId: m.key,
          ownerName: m.ownerName || UNCLAIMED_OWNER,
          avatarUrl: m.avatarUrl,
          divisionId: null,
        },
        mode,
      ),
    ]),
  );
}
