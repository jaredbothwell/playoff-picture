import type { Finisher, SeasonSummary } from '../../analytics/history';
import { Icon } from '../../ui/Icon';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './SeasonTable.module.css';
import tables from './Tables.module.css';

interface Props {
  readonly seasons: readonly SeasonSummary[];
  readonly owners: ReadonlyMap<string, DisplayTeam>;
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
}

function Cell({
  finisher,
  owners,
  myOwnerKey,
  wrapOwner,
  note,
  champion = false,
}: {
  readonly finisher: Finisher | null;
  readonly owners: Props['owners'];
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
  readonly note?: string | undefined;
  readonly champion?: boolean;
}) {
  if (!finisher) return <span className={tables.dim}>–</span>;
  return (
    <div className={styles.cell}>
      <div className={styles.who}>
        {champion && (
          <span className={styles.trophy}>
            <Icon name="trophy" size={16} />
          </span>
        )}
        {wrapOwner(
          finisher.ownerKey,
          <TeamCell
            team={owners.get(finisher.ownerKey)}
            layout={TeamCellLayout.Wide}
            mine={finisher.ownerKey === myOwnerKey}
          />,
        )}
      </div>
      <span className={tables.sub}>{note ?? finisher.record}</span>
    </div>
  );
}

export function SeasonTable({ seasons, owners, myOwnerKey, wrapOwner }: Props) {
  const shared = { owners, myOwnerKey, wrapOwner };
  return (
    <div className={tables.wrap}>
      <table className={tables.table}>
        <thead>
          <tr>
            <th>Season</th>
            <th>Champion</th>
            <th>Runner-up</th>
            <th>Third place</th>
            <th>Regular season</th>
            <th>Top scorer</th>
            <th>Last place</th>
          </tr>
        </thead>
        <tbody>
          {seasons.map((s) => (
            <tr key={s.leagueId}>
              <td className={tables.strong}>
                {s.season}
                {!s.complete && <div className={tables.sub}>In progress</div>}
              </td>
              <td>
                {s.complete ? (
                  <Cell finisher={s.champion} champion {...shared} />
                ) : (
                  <span className={tables.dim}>–</span>
                )}
              </td>
              <td>{s.complete ? <Cell finisher={s.runnerUp} {...shared} /> : null}</td>
              <td>{s.complete ? <Cell finisher={s.third} {...shared} /> : null}</td>
              <td>
                <Cell finisher={s.leader} {...shared} />
              </td>
              <td>
                <Cell
                  finisher={s.topScorer}
                  note={s.topScorer ? `${s.topScorer.points.toFixed(1)} PF` : undefined}
                  {...shared}
                />
              </td>
              <td>{s.complete ? <Cell finisher={s.lastPlace} {...shared} /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
