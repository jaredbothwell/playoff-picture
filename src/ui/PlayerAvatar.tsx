import { useState } from 'react';
import { initialsOf, playerImage } from './playerImage';
import styles from './PlayerAvatar.module.css';

interface Props {
  readonly playerId: string;
  readonly name: string;
  readonly size?: number;
}

function Image({ playerId, name, size }: Required<Props>) {
  const [failed, setFailed] = useState(false);
  const image = playerImage(playerId);
  if (failed) {
    return (
      <span className={`${styles.avatar} ${styles.fallback}`} style={{ width: size, height: size }}>
        {initialsOf(name)}
      </span>
    );
  }
  return (
    <img
      className={`${styles.avatar}${image.logo ? ` ${styles.logo}` : ''}`}
      src={image.url}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function PlayerAvatar({ playerId, name, size = 28 }: Props) {
  return <Image key={playerId} playerId={playerId} name={name} size={size} />;
}
