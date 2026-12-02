import { lineupSwaps, type WeekLineupStats } from '../../analytics/lineups';
import type { PlayerDirectory } from '../../domain/player';
import type { DisplayTeam } from '../../ui/names';
import { playerLabel } from '../../ui/playerLabel';
import { TeamCell } from '../../ui/TeamCell';
import text from '../../ui/text.module.css';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './Misses.module.css';

interface Props {
  readonly weeks: readonly WeekLineupStats[];
  readonly names: ReadonlyMap<string, DisplayTeam>;
  readonly players: PlayerDirectory;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
}

const LIMIT = 8;

export function Misses({ weeks, names, players, myTeamId, wrapTeam = noWrap }: Props) {
  const worst = weeks
    .filter((w) => w.pointsLeft > 0)
    .sort((a, b) => b.pointsLeft - a.pointsLeft)
    .slice(0, LIMIT);
  if (worst.length === 0) {
    return <p className={`${text.muted} ${styles.empty}`}>No lineup mistakes yet.</p>;
  }
  return (
    <ol className={styles.list}>
      {worst.map((w) => (
        <li key={`${w.week}-${w.teamId}`} className={styles.item}>
          {wrapTeam(w.teamId, <TeamCell team={names.get(w.teamId)} mine={w.teamId === myTeamId} />)}
          <span className={styles.lost}>
            −{w.pointsLeft.toFixed(1)}
            <span className={styles.week}>Week {w.week}</span>
          </span>
          <span className={styles.swaps}>
            {lineupSwaps(w)
              .slice(0, 2)
              .map((s) => (
                <span key={`${s.start.playerId}-${s.bench.playerId}`}>
                  Start <strong>{playerLabel(s.start.playerId, players)}</strong> (
                  {s.start.points.toFixed(1)}) over {playerLabel(s.bench.playerId, players)} (
                  {s.bench.points.toFixed(1)})
                </span>
              ))}
          </span>
        </li>
      ))}
    </ol>
  );
}
