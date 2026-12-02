import { useState } from 'react';
import type { Manager } from '../../analytics/history';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './ManagerTable.module.css';
import tables from './Tables.module.css';

interface Props {
  readonly managers: readonly Manager[];
  readonly owners: ReadonlyMap<string, DisplayTeam>;
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
}

const SortKey = {
  Titles: 'titles',
  WinPct: 'winPct',
  Wins: 'wins',
  Points: 'pointsFor',
  Rank: 'averageRank',
} as const;
type SortKey = (typeof SortKey)[keyof typeof SortKey];

const columns: readonly { key: SortKey; label: string }[] = [
  { key: SortKey.Titles, label: 'Titles' },
  { key: SortKey.Wins, label: 'Wins' },
  { key: SortKey.WinPct, label: 'Win %' },
  { key: SortKey.Points, label: 'Points for' },
  { key: SortKey.Rank, label: 'Avg finish' },
];

const record = (m: Manager) =>
  m.ties > 0 ? `${m.wins}-${m.losses}-${m.ties}` : `${m.wins}-${m.losses}`;

export function ManagerTable({ managers, owners, myOwnerKey, wrapOwner }: Props) {
  const [sort, setSort] = useState<SortKey>(SortKey.Titles);
  const rows = managers.slice().sort((a, b) => {
    if (sort === SortKey.Rank) return a.averageRank - b.averageRank;
    return b[sort] - a[sort] || b.winPct - a.winPct;
  });

  return (
    <div className={tables.wrap}>
      <table className={tables.table}>
        <thead>
          <tr>
            <th>#</th>
            <th>Manager</th>
            <th className={tables.num}>Seasons</th>
            <th className={tables.num}>Record</th>
            {columns.map((c) => (
              <th
                key={c.key}
                className={tables.num}
                aria-sort={sort === c.key ? 'descending' : undefined}
              >
                <button
                  type="button"
                  className={`${styles.sort}${sort === c.key ? ` ${styles.active}` : ''}`}
                  onClick={() => setSort(c.key)}
                >
                  {c.label}
                </button>
              </th>
            ))}
            <th className={tables.num}>Runner-ups</th>
            <th className={tables.num}>Playoffs</th>
            <th className={tables.num}>Last place</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m, i) => (
            <tr key={m.key} className={m.key === myOwnerKey ? tables.mine : undefined}>
              <td className={tables.dim}>{i + 1}</td>
              <td>
                {wrapOwner(
                  m.key,
                  <TeamCell
                    team={owners.get(m.key)}
                    layout={TeamCellLayout.Wide}
                    mine={m.key === myOwnerKey}
                  />,
                )}
              </td>
              <td className={tables.num}>{m.seasons.length}</td>
              <td className={tables.num}>{record(m)}</td>
              <td className={`${tables.num} ${tables.strong}`}>{m.titles || '–'}</td>
              <td className={tables.num}>{m.wins}</td>
              <td className={tables.num}>{(m.winPct * 100).toFixed(1)}</td>
              <td className={tables.num}>{m.pointsFor.toFixed(0)}</td>
              <td className={tables.num}>{m.averageRank.toFixed(1)}</td>
              <td className={tables.num}>{m.runnerUps || '–'}</td>
              <td className={tables.num}>{m.playoffs || '–'}</td>
              <td className={tables.num}>{m.lastPlaces || '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
