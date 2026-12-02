import type { DisplayTeam } from '../../../ui/names';
import { TeamCell } from '../../../ui/TeamCell';
import type { WrapTeam } from '../../../ui/wrapTeam';
import styles from './Podium.module.css';

export interface PodiumPlace {
  readonly label: string;
  readonly teamId: string | null;
  readonly emphasis: boolean;
}

interface Props {
  readonly places: readonly PodiumPlace[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}

export function Podium({ places, teams, myTeamId, wrapTeam }: Props) {
  const decided = places.flatMap((p) => (p.teamId ? [{ ...p, teamId: p.teamId }] : []));
  if (decided.length === 0) return null;
  return (
    <div className={styles.podium}>
      {decided.map((p) => (
        <div key={p.label} className={styles.place}>
          <span className={styles.label}>{p.label}</span>
          <span className={p.emphasis ? styles.champion : undefined}>
            {wrapTeam(
              p.teamId,
              <TeamCell
                team={teams.get(p.teamId)}
                size={p.emphasis ? 32 : 26}
                mine={p.teamId === myTeamId}
              />,
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
