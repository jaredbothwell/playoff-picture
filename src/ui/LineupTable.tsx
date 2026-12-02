import type { PlayerDirectory } from '../domain/player';
import { EMPTY_SLOT } from '../domain/league';
import styles from './LineupTable.module.css';
import type { LineupTone } from './lineupTone';
import { PlayerCell } from './PlayerCell';

export interface LineupRow {
  readonly slot: string;
  readonly playerId: string | null;
  readonly points: number;
  readonly tone?: LineupTone | undefined;
  readonly extra?: readonly string[];
}

interface Props {
  readonly rows: readonly LineupRow[];
  readonly players: PlayerDirectory;
  readonly showPoints?: boolean;
  readonly mirror?: boolean;
  readonly extraHeaders?: readonly string[];
}

export function LineupTable({
  rows,
  players,
  showPoints = true,
  mirror = false,
  extraHeaders = [],
}: Props) {
  return (
    <table className={`${styles.table}${mirror ? ` ${styles.mirror}` : ''}`}>
      <thead>
        <tr>
          <th>Slot</th>
          <th>Player</th>
          {showPoints && <th className={styles.num}>Pts</th>}
          {extraHeaders.map((h) => (
            <th key={h} className={styles.num}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={`${row.slot}-${i}`} className={row.tone ? styles[row.tone] : undefined}>
            <td className={styles.slot}>{row.slot}</td>
            <td className={styles.player}>
              {row.playerId && row.playerId !== EMPTY_SLOT ? (
                <PlayerCell playerId={row.playerId} players={players} mirror={mirror} />
              ) : (
                <span className={styles.empty}>Empty</span>
              )}
            </td>
            {showPoints && <td className={styles.num}>{row.points.toFixed(1)}</td>}
            {extraHeaders.map((h, j) => (
              <td key={h} className={styles.num}>
                {row.extra?.[j] ?? ''}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
