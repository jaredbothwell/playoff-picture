import type { Extreme, HistoryRecords } from '../../analytics/history';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './RecordsGrid.module.css';

interface Props {
  readonly records: HistoryRecords;
  readonly owners: ReadonlyMap<string, DisplayTeam>;
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
}

interface Card {
  readonly label: string;
  readonly entry: Extreme | null;
  readonly format: (e: Extreme) => string;
  readonly note: (e: Extreme, owners: Props['owners']) => string;
}

const points = (e: Extreme) => e.value.toFixed(2);
const margin = (e: Extreme) => e.value.toFixed(2);
const games = (e: Extreme) => `${e.value} games`;
const percent = (e: Extreme) => `${(e.value * 100).toFixed(1)}%`;

const vs = (e: Extreme, owners: Props['owners']) => {
  const opponent = e.opponentKey ? owners.get(e.opponentKey)?.name : null;
  const when = `${e.season}${e.week ? ` · Week ${e.week}` : ''}`;
  return opponent ? `${when} · vs ${opponent}` : when;
};
const season = (e: Extreme) => [e.season, e.detail].filter(Boolean).join(' · ');
const streakNote = (e: Extreme) => `Ending ${e.season} week ${e.week}`;

export function RecordsGrid({ records, owners, myOwnerKey, wrapOwner }: Props) {
  const cards: readonly Card[] = [
    { label: 'Highest score', entry: records.highScore, format: points, note: vs },
    { label: 'Lowest score', entry: records.lowScore, format: points, note: vs },
    { label: 'Biggest blowout', entry: records.biggestWin, format: margin, note: vs },
    { label: 'Closest win', entry: records.closestWin, format: margin, note: vs },
    { label: 'Most points in a loss', entry: records.highestLoss, format: points, note: vs },
    { label: 'Fewest points in a win', entry: records.lowestWin, format: points, note: vs },
    { label: 'Best season', entry: records.bestSeason, format: percent, note: (e) => season(e) },
    { label: 'Worst season', entry: records.worstSeason, format: percent, note: (e) => season(e) },
    {
      label: 'Most points in a season',
      entry: records.mostPoints,
      format: (e) => e.value.toFixed(1),
      note: (e) => season(e),
    },
    {
      label: 'Fewest points in a season',
      entry: records.fewestPoints,
      format: (e) => e.value.toFixed(1),
      note: (e) => season(e),
    },
    {
      label: 'Longest win streak',
      entry: records.winStreak,
      format: games,
      note: (e) => streakNote(e),
    },
    {
      label: 'Longest losing streak',
      entry: records.lossStreak,
      format: games,
      note: (e) => streakNote(e),
    },
  ];

  return (
    <div className={styles.grid}>
      {cards
        .filter((c) => c.entry !== null)
        .map((c) => {
          const e = c.entry;
          if (!e) return null;
          return (
            <article key={c.label} className={styles.card}>
              <span className={styles.label}>{c.label}</span>
              <span className={styles.value}>{c.format(e)}</span>
              <div className={styles.who}>
                {wrapOwner(
                  e.ownerKey,
                  <TeamCell
                    team={owners.get(e.ownerKey)}
                    layout={TeamCellLayout.Wide}
                    mine={e.ownerKey === myOwnerKey}
                  />,
                )}
              </div>
              <span className={styles.note}>{c.note(e, owners)}</span>
            </article>
          );
        })}
    </div>
  );
}
