import type { PlayerDirectory } from '../domain/player';
import { PlayerAvatar } from './PlayerAvatar';
import { playerLabel, positionLabel, shortName } from './playerLabel';
import styles from './PlayerCell.module.css';

interface Props {
  readonly playerId: string;
  readonly players: PlayerDirectory;
  readonly size?: number;
  readonly mirror?: boolean;
}

export function PlayerCell({ playerId, players, size = 30, mirror = false }: Props) {
  const name = playerLabel(playerId, players);
  const team = players.get(playerId)?.team;
  const position = positionLabel(playerId, players);
  const meta = [position, team].filter(Boolean).join(' · ');
  return (
    <span className={`${styles.cell}${mirror ? ` ${styles.mirror}` : ''}`}>
      <PlayerAvatar playerId={playerId} name={name} size={size} />
      <span className={styles.text}>
        <span className={styles.name}>
          <span className={styles.full}>{name}</span>
          <span className={styles.short}>{shortName(name, position)}</span>
        </span>
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
    </span>
  );
}
