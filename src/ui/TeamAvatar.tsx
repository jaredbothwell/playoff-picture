import type { Team } from '../domain/league';
import styles from './TeamAvatar.module.css';

interface Props {
  readonly team: Team | undefined;
  readonly size?: number;
}

export function TeamAvatar({ team, size = 24 }: Props) {
  const initials = (team?.name ?? '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();
  return team?.avatarUrl ? (
    <img className={styles.avatar} src={team.avatarUrl} alt="" width={size} height={size} />
  ) : (
    <span className={`${styles.avatar} ${styles.fallback}`} style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}
