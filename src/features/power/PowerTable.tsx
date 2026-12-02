import type { MethodInfo, PowerRow } from '../../analytics/power';
import type { StandingRow } from '../../analytics/standings';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './PowerTable.module.css';

interface Props {
  readonly rows: readonly PowerRow[];
  readonly method: MethodInfo;
  readonly records: ReadonlyMap<string, StandingRow>;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function Movement({ row }: { readonly row: PowerRow }) {
  if (row.previousRank === null) return <span className={`${styles.move} ${styles.flat}`}>–</span>;
  const delta = row.previousRank - row.rank;
  if (delta === 0) return <span className={`${styles.move} ${styles.flat}`}>–</span>;
  return (
    <span className={`${styles.move} ${delta > 0 ? styles.up : styles.down}`}>
      {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}
    </span>
  );
}

export function PowerTable({ rows, method, records, teams, myTeamId, wrapTeam = noWrap }: Props) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            <th>Move</th>
            <th className={styles.teamCol}>Team</th>
            <th>{method.ratingLabel}</th>
            <th className={styles.num}>Record</th>
            <th className={`${styles.num} ${styles.hideOnNarrow}`} title="Points per game">
              PPG
            </th>
            <th className={`${styles.num} ${styles.hideOnNarrow}`} title="Season all-play win rate">
              All-play
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const record = records.get(r.teamId);
            return (
              <tr key={r.teamId} className={r.teamId === myTeamId ? styles.mine : undefined}>
                <td className={`${styles.num} ${styles.rank}`}>{r.rank}</td>
                <td>
                  <Movement row={r} />
                </td>
                <td className={styles.teamCol}>
                  {wrapTeam(
                    r.teamId,
                    <TeamCell team={teams.get(r.teamId)} mine={r.teamId === myTeamId} />,
                  )}
                </td>
                <td>
                  <div className={styles.scoreCell}>
                    <div className={styles.bar}>
                      <div className={styles.fill} style={{ width: `${r.bar}%` }} />
                    </div>
                    <span className={styles.scoreValue}>{method.format(r.rating)}</span>
                  </div>
                </td>
                <td className={styles.num}>
                  {record
                    ? `${record.wins}-${record.losses}${record.ties > 0 ? `-${record.ties}` : ''}`
                    : '–'}
                </td>
                <td className={`${styles.num} ${styles.hideOnNarrow}`}>
                  {r.pointsPerGame === null ? '–' : r.pointsPerGame.toFixed(1)}
                </td>
                <td className={`${styles.num} ${styles.hideOnNarrow}`}>
                  {r.allPlayShare === null ? '–' : percent(r.allPlayShare)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
