import type { TeamLineupSummary } from '../../analytics/lineups';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './EfficiencyTable.module.css';

interface Props {
  readonly teams: readonly TeamLineupSummary[];
  readonly names: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
}

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

export function EfficiencyTable({ teams, names, myTeamId, wrapTeam = noWrap }: Props) {
  const rows = teams.slice().sort((a, b) => b.efficiency - a.efficiency);
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            <th className={styles.teamCol}>Team</th>
            <th>Efficiency</th>
            <th className={`${styles.num} ${styles.hideOnNarrow}`}>Scored</th>
            <th className={`${styles.num} ${styles.hideOnNarrow}`}>Best possible</th>
            <th className={styles.num}>Left on bench</th>
            <th className={styles.num} title="Losses a better lineup would have turned into wins">
              Wins lost
            </th>
            <th className={`${styles.num} ${styles.hideOnNarrow}`}>Worst week</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={t.teamId} className={t.teamId === myTeamId ? styles.mine : undefined}>
              <td className={`${styles.num} ${styles.rank}`}>{i + 1}</td>
              <td className={styles.teamCol}>
                {wrapTeam(
                  t.teamId,
                  <TeamCell team={names.get(t.teamId)} mine={t.teamId === myTeamId} />,
                )}
              </td>
              <td>
                <div className={styles.effCell}>
                  <div className={styles.bar}>
                    <div className={styles.fill} style={{ width: `${t.efficiency * 100}%` }} />
                  </div>
                  <span className={styles.effValue}>{percent(t.efficiency)}</span>
                </div>
              </td>
              <td className={`${styles.num} ${styles.hideOnNarrow}`}>{t.actual.toFixed(1)}</td>
              <td className={`${styles.num} ${styles.hideOnNarrow} ${styles.muted}`}>
                {t.optimal.toFixed(1)}
              </td>
              <td className={styles.num}>{t.pointsLeft.toFixed(1)}</td>
              <td className={`${styles.num} ${t.winsLost > 0 ? styles.bad : styles.muted}`}>
                {t.winsLost}
              </td>
              <td className={`${styles.num} ${styles.hideOnNarrow} ${styles.muted}`}>
                {t.worst ? `Wk ${t.worst.week} · −${t.worst.pointsLeft.toFixed(1)}` : '–'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
