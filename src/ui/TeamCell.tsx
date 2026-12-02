import type { Team } from '../domain/league';
import { TeamAvatar } from './TeamAvatar';
import styles from './TeamCell.module.css';
import { TeamCellLayout } from './teamCellLayout';

interface Props {
  readonly team: Team | undefined;
  readonly size?: number;
  readonly layout?: TeamCellLayout;
  readonly mine?: boolean;
  readonly hideAvatarOnPhone?: boolean;
  readonly mirror?: boolean;
  readonly asButton?: boolean;
  readonly onClick?: () => void;
}

const layoutClass: Readonly<Record<TeamCellLayout, string>> = {
  [TeamCellLayout.Truncate]: '',
  [TeamCellLayout.Wide]: styles.wide,
  [TeamCellLayout.Wrap]: styles.fill,
};

export function MineTag() {
  return <span className={styles.mine}>you</span>;
}

export function TeamCell({
  team,
  size = 22,
  layout = TeamCellLayout.Truncate,
  mine = false,
  hideAvatarOnPhone = false,
  mirror = false,
  asButton = false,
  onClick,
}: Props) {
  const className = `${styles.cell} ${layoutClass[layout]}${mirror ? ` ${styles.mirror}` : ''}`;
  const content = (
    <>
      <span className={hideAvatarOnPhone ? styles.phoneHidden : styles.avatar}>
        <TeamAvatar team={team} size={size} />
      </span>
      <span className={styles.name}>{team?.name}</span>
      {mine && <MineTag />}
    </>
  );
  return asButton || onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  );
}
