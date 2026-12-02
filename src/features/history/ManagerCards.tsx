import { useState } from 'react';
import type { Manager } from '../../analytics/history';
import { Icon } from '../../ui/Icon';
import type { DisplayTeam } from '../../ui/names';
import { Segmented } from '../../ui/Segmented';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './ManagerCards.module.css';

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

const sortOptions: readonly { value: SortKey; label: string }[] = [
  { value: SortKey.Titles, label: 'Titles' },
  { value: SortKey.WinPct, label: 'Win %' },
  { value: SortKey.Wins, label: 'Wins' },
  { value: SortKey.Points, label: 'Points' },
  { value: SortKey.Rank, label: 'Finish' },
];

const record = (m: Manager) =>
  m.ties > 0 ? `${m.wins}-${m.losses}-${m.ties}` : `${m.wins}-${m.losses}`;
const count = (n: number) => (n > 0 ? String(n) : '–');

function Figure({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className={styles.figure}>
      <span className={styles.value}>{value}</span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}

export function ManagerCards({ managers, owners, myOwnerKey, wrapOwner }: Props) {
  const [sort, setSort] = useState<SortKey>(SortKey.Titles);
  const rows = managers.slice().sort((a, b) => {
    if (sort === SortKey.Rank) return a.averageRank - b.averageRank;
    return b[sort] - a[sort] || b.winPct - a.winPct;
  });

  return (
    <div>
      <div className={styles.toolbar}>
        <Segmented label="Sort managers by" options={sortOptions} value={sort} onChange={setSort} />
      </div>
      <div className={styles.grid}>
        {rows.map((m, i) => (
          <article
            key={m.key}
            className={`${styles.card}${m.key === myOwnerKey ? ` ${styles.mine}` : ''}`}
          >
            <header className={styles.head}>
              <span className={styles.rank}>{i + 1}</span>
              <div className={styles.team}>
                {wrapOwner(
                  m.key,
                  <TeamCell
                    team={owners.get(m.key)}
                    size={28}
                    layout={TeamCellLayout.Wide}
                    mine={m.key === myOwnerKey}
                  />,
                )}
              </div>
              {m.titles > 0 && (
                <span className={styles.titles}>
                  <Icon name="trophy" size={16} />
                  {m.titles}
                </span>
              )}
            </header>
            <div className={styles.figures}>
              <Figure label="Record" value={record(m)} />
              <Figure label="Win %" value={(m.winPct * 100).toFixed(1)} />
              <Figure label="Points for" value={m.pointsFor.toFixed(0)} />
              <Figure label="Avg finish" value={m.averageRank.toFixed(1)} />
            </div>
            <footer className={styles.foot}>
              <span>{m.seasons.length === 1 ? '1 season' : `${m.seasons.length} seasons`}</span>
              <span>Runner-up {count(m.runnerUps)}</span>
              <span>Playoffs {count(m.playoffs)}</span>
              <span>Last {count(m.lastPlaces)}</span>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
