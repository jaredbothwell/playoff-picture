import { pairRecord, type PairRecord } from '../../analytics/headToHead';
import type { DisplayTeam } from '../../ui/names';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TeamCell } from '../../ui/TeamCell';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './H2HMatrix.module.css';

interface Props {
  readonly order: readonly string[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly records: ReadonlyMap<string, PairRecord>;
  readonly myTeamId: string | null;
  readonly selected: { readonly a: string; readonly b: string } | null;
  readonly onSelect: (a: string, b: string) => void;
  readonly wrapTeam?: WrapTeam;
}

const text = (r: PairRecord) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

function tone(r: PairRecord): string {
  if (r.wins > r.losses) return styles.up ?? '';
  if (r.wins < r.losses) return styles.down ?? '';
  return styles.even ?? '';
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

export function H2HMatrix({
  order,
  teams,
  records,
  myTeamId,
  selected,
  onSelect,
  wrapTeam = noWrap,
}: Props) {
  const isSelected = (a: string, b: string) =>
    selected !== null &&
    ((selected.a === a && selected.b === b) || (selected.a === b && selected.b === a));
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.corner}>Record vs →</th>
            {order.map((id) => (
              <th key={id} className={styles.colHead} scope="col" title={teams.get(id)?.name}>
                {wrapTeam(id, <TeamAvatar team={teams.get(id)} size={28} />)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {order.map((rowId) => (
            <tr key={rowId} className={rowId === myTeamId ? styles.mine : undefined}>
              <th scope="row" className={styles.rowHead}>
                {wrapTeam(rowId, <TeamCell team={teams.get(rowId)} mine={rowId === myTeamId} />)}
              </th>
              {order.map((colId) => {
                if (rowId === colId) return <td key={colId} className={styles.self} />;
                const r = pairRecord(records, rowId, colId);
                const played = r.wins + r.losses + r.ties > 0;
                const cellClass = played ? tone(r) : '';
                return (
                  <td
                    key={colId}
                    className={`${cellClass}${isSelected(rowId, colId) ? ` ${styles.selected}` : ''}`}
                  >
                    <button
                      type="button"
                      className={styles.cell}
                      title={`${teams.get(rowId)?.name} vs ${teams.get(colId)?.name}`}
                      onClick={() => onSelect(rowId, colId)}
                    >
                      {played ? (
                        <>
                          <span className={styles.record}>{text(r)}</span>
                          <span className={styles.diff}>
                            {signed(r.pointsFor - r.pointsAgainst)}
                          </span>
                        </>
                      ) : (
                        <span className={styles.none}>–</span>
                      )}
                      {r.upcoming > 0 && (
                        <span className={styles.later}>+{r.upcoming} to play</span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
