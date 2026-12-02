import type { WeekLineupStats } from '../../analytics/lineups';
import type { PlayerDirectory } from '../../domain/player';
import text from '../../ui/text.module.css';
import { LineupTable, type LineupRow } from '../../ui/LineupTable';
import { LineupTone } from '../../ui/lineupTone';
import styles from './LineupViewer.module.css';

interface Props {
  readonly stats: WeekLineupStats | null;
  readonly slots: readonly string[];
  readonly players: PlayerDirectory;
}

export function LineupViewer({ stats, slots, players }: Props) {
  if (!stats) {
    return (
      <p className={`${text.muted} ${styles.empty}`}>No lineup recorded for that team and week.</p>
    );
  }
  const optimalIds = new Set(stats.optimal.picks.flatMap((p) => (p.playerId ? [p.playerId] : [])));
  const startedIds = new Set(stats.lineup.starters.map((p) => p.playerId));
  const started: LineupRow[] = stats.lineup.starters.map((p, i) => ({
    slot: slots[i] ?? '',
    playerId: p.playerId,
    points: p.points,
    tone: optimalIds.has(p.playerId) ? undefined : LineupTone.Out,
  }));
  const optimal: LineupRow[] = stats.optimal.picks.map((p) => ({
    slot: p.slot,
    playerId: p.playerId,
    points: p.points,
    tone: p.playerId && !startedIds.has(p.playerId) ? LineupTone.In : undefined,
  }));
  const bench = stats.lineup.bench.slice().sort((a, b) => b.points - a.points);
  return (
    <>
      <div className={styles.columns}>
        <div className={styles.column}>
          <div className={styles.heading}>
            <span>Started</span>
            <span className={styles.total}>{stats.actual.toFixed(1)}</span>
          </div>
          <LineupTable rows={started} players={players} />
        </div>
        <div className={styles.column}>
          <div className={styles.heading}>
            <span>Best possible</span>
            <span className={styles.total}>{stats.optimal.total.toFixed(1)}</span>
          </div>
          <LineupTable rows={optimal} players={players} />
        </div>
      </div>
      <div className={styles.benchHead}>Bench</div>
      <LineupTable
        rows={bench.map((p) => ({
          slot: 'BN',
          playerId: p.playerId,
          points: p.points,
          tone: optimalIds.has(p.playerId) ? LineupTone.In : undefined,
        }))}
        players={players}
      />
    </>
  );
}
