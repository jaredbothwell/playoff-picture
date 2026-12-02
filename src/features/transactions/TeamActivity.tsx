import type { TeamActivity as Row } from '../../analytics/transactions';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './TeamActivity.module.css';

interface Props {
  readonly rows: readonly Row[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
  readonly showFaab: boolean;
}

export function TeamActivity({ rows, teams, myTeamId, wrapTeam, showFaab }: Props) {
  const peak = Math.max(1, ...rows.map((r) => r.adds + r.trades));
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Team</th>
          <th className={styles.bar}>Activity</th>
          <th className={styles.num}>Adds</th>
          <th className={styles.num}>Drops</th>
          <th className={styles.num}>Trades</th>
          <th className={styles.num}>Claims</th>
          {showFaab && <th className={`${styles.num} ${styles.faab}`}>FAAB spent</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.teamId}>
            <td>
              {wrapTeam(
                r.teamId,
                <TeamCell
                  team={teams.get(r.teamId)}
                  layout={TeamCellLayout.Wide}
                  mine={r.teamId === myTeamId}
                />,
              )}
            </td>
            <td className={styles.bar}>
              <div className={styles.track}>
                <div
                  className={styles.fill}
                  style={{ width: `${((r.adds + r.trades) / peak) * 100}%` }}
                />
              </div>
            </td>
            <td className={styles.num}>{r.adds}</td>
            <td className={styles.num}>{r.drops}</td>
            <td className={styles.num}>{r.trades}</td>
            <td className={styles.num}>{r.claims}</td>
            {showFaab && <td className={styles.num}>{r.spent > 0 ? `$${r.spent}` : '–'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
