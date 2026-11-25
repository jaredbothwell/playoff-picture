import type { Team } from '../domain/league';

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
    <img className="avatar" src={team.avatarUrl} alt="" width={size} height={size} />
  ) : (
    <span className="avatar avatar-fallback" style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}
