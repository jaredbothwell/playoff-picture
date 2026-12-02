import { useState } from 'react';
import type { Team } from '../../domain/league';
import type { TeamSchedule, WinLoss } from '../../analytics/schedule';
import { ordinal } from '../../ui/format';
import { TeamCell } from '../../ui/TeamCell';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import text from '../../ui/text.module.css';
import styles from './ScheduleStrength.module.css';

interface TableProps {
  readonly rows: readonly TeamSchedule[];
  readonly teams: ReadonlyMap<string, Team>;
  readonly order: readonly string[];
  readonly focusTeamId: string | null;
  readonly onFocus: (teamId: string) => void;
  readonly wrapTeam?: WrapTeam;
}

const SortKey = {
  Standings: 'standings',
  Record: 'record',
  AllPlay: 'allPlay',
  Luck: 'luck',
  Past: 'past',
  Remaining: 'remaining',
  WinsLeft: 'winsLeft',
} as const;
type SortKey = (typeof SortKey)[keyof typeof SortKey];

const winPct = (r: WinLoss) => {
  const games = r.wins + r.losses + r.ties;
  return games > 0 ? (r.wins + r.ties / 2) / games : 0;
};

const recordText = (r: WinLoss) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

const fixed = (n: number | null, digits = 1) => (n === null ? '–' : n.toFixed(digits));

const toneClass = (tone: string) =>
  tone === 'good' ? (styles.good ?? '') : tone === 'bad' ? (styles.bad ?? '') : '';

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

function sortValue(row: TeamSchedule, key: SortKey, rank: number): number {
  if (key === SortKey.Record) return -winPct(row.record);
  if (key === SortKey.AllPlay) return -winPct(row.allPlay);
  if (key === SortKey.Luck) return -row.luck;
  if (key === SortKey.Past) return -(row.pastOpponentPpg ?? 0);
  if (key === SortKey.Remaining) return row.remainingOpponentPpg ?? Infinity;
  if (key === SortKey.WinsLeft) return -row.expectedWinsLeft;
  return rank;
}

function tercile(value: number | null, values: readonly number[], highIsGood: boolean): string {
  if (value === null || values.length < 3) return '';
  const sorted = values.slice().sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length / 3)] ?? value;
  const high = sorted[Math.ceil((sorted.length * 2) / 3) - 1] ?? value;
  if (value <= low) return highIsGood ? 'bad' : 'good';
  if (value >= high) return highIsGood ? 'good' : 'bad';
  return '';
}

function SortHeader({
  label,
  title,
  sortKey,
  active,
  onSort,
}: {
  readonly label: string;
  readonly title: string;
  readonly sortKey: SortKey;
  readonly active: SortKey;
  readonly onSort: (key: SortKey) => void;
}) {
  return (
    <th className={styles.num} aria-sort={active === sortKey ? 'descending' : undefined}>
      <button
        type="button"
        className={`${styles.sort}${active === sortKey ? ` ${styles.active}` : ''}`}
        title={title}
        onClick={() => onSort(active === sortKey ? SortKey.Standings : sortKey)}
      >
        {label}
      </button>
    </th>
  );
}

export function ScheduleStrength({
  rows,
  teams,
  order,
  focusTeamId,
  onFocus,
  wrapTeam = noWrap,
}: TableProps) {
  const [sortKey, setSortKey] = useState<SortKey>(SortKey.Standings);
  const rank = new Map(order.map((id, i) => [id, i]));
  const sorted = rows
    .slice()
    .sort(
      (a, b) =>
        sortValue(a, sortKey, rank.get(a.teamId) ?? 0) -
        sortValue(b, sortKey, rank.get(b.teamId) ?? 0),
    );
  const pastValues = rows.flatMap((r) => (r.pastOpponentPpg === null ? [] : [r.pastOpponentPpg]));
  const remainingValues = rows.flatMap((r) =>
    r.remainingOpponentPpg === null ? [] : [r.remainingOpponentPpg],
  );
  const header = { active: sortKey, onSort: setSortKey };

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Team</th>
            <SortHeader
              label="Record"
              title="Head-to-head record, best first"
              sortKey={SortKey.Record}
              {...header}
            />
            <SortHeader
              label="All-play"
              title="Record if you played every team every week"
              sortKey={SortKey.AllPlay}
              {...header}
            />
            <SortHeader
              label="Luck"
              title="Actual wins minus the wins your all-play rate would earn"
              sortKey={SortKey.Luck}
              {...header}
            />
            <SortHeader
              label="Past SOS"
              title="Average points per game of opponents already played (higher is harder)"
              sortKey={SortKey.Past}
              {...header}
            />
            <SortHeader
              label="Left SOS"
              title="Average points per game of remaining opponents (lower is easier)"
              sortKey={SortKey.Remaining}
              {...header}
            />
            <SortHeader
              label="Exp. wins left"
              title="Expected wins in remaining games from the odds model"
              sortKey={SortKey.WinsLeft}
              {...header}
            />
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={row.teamId}
              className={row.teamId === focusTeamId ? styles.focused : undefined}
              onClick={() => onFocus(row.teamId)}
            >
              <td>{wrapTeam(row.teamId, <TeamCell team={teams.get(row.teamId)} />)}</td>
              <td className={styles.num}>{recordText(row.record)}</td>
              <td
                className={styles.num}
                title={`${(winPct(row.allPlay) * 100).toFixed(1)}% all-play`}
              >
                {recordText(row.allPlay)}
              </td>
              <td
                className={`${styles.num} ${row.luck >= 0.5 ? styles.good : row.luck <= -0.5 ? styles.bad : ''}`}
                title={`Expected ${row.expectedWins.toFixed(1)} wins from all-play`}
              >
                {signed(row.luck)}
              </td>
              <td
                className={`${styles.num} ${toneClass(tercile(row.pastOpponentPpg, pastValues, false))}`}
              >
                {fixed(row.pastOpponentPpg)}
              </td>
              <td
                className={`${styles.num} ${styles.strong} ${toneClass(tercile(row.remainingOpponentPpg, remainingValues, false))}`}
                title={`${row.remainingGames} ${row.remainingGames === 1 ? 'game' : 'games'} left`}
              >
                {fixed(row.remainingOpponentPpg)}
              </td>
              <td className={styles.num}>
                {row.remainingGames > 0
                  ? `${row.expectedWinsLeft.toFixed(1)} of ${row.remainingGames}`
                  : '–'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AllPlayWeeks({
  rows,
  teamCount,
  teams,
  order,
  focusTeamId,
  onFocus,
  wrapTeam = noWrap,
}: TableProps & { readonly teamCount: number }) {
  const byId = new Map(rows.map((r) => [r.teamId, r]));
  const weeks = [...new Set(rows.flatMap((r) => r.weeks.map((w) => w.week)))].sort((a, b) => a - b);
  if (weeks.length === 0)
    return <p className={`${text.muted} ${text.empty}`}>No games played yet.</p>;
  const opponents = Math.max(teamCount - 1, 1);

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Team</th>
            {weeks.map((w) => (
              <th key={w} className={styles.num}>
                {w}
              </th>
            ))}
            <th className={styles.num}>Total</th>
          </tr>
        </thead>
        <tbody>
          {order.map((teamId) => {
            const row = byId.get(teamId);
            if (!row) return null;
            const byWeek = new Map(row.weeks.map((w) => [w.week, w]));
            return (
              <tr
                key={teamId}
                className={teamId === focusTeamId ? styles.focused : undefined}
                onClick={() => onFocus(teamId)}
              >
                <td>{wrapTeam(teamId, <TeamCell team={teams.get(teamId)} />)}</td>
                {weeks.map((week) => {
                  const w = byWeek.get(week);
                  if (!w) return <td key={week} className={`${styles.num} ${styles.muted}`} />;
                  const share = (w.wins + w.ties / 2) / opponents;
                  return (
                    <td
                      key={week}
                      className={`${styles.num} ${styles.heat}`}
                      style={{
                        background: `color-mix(in srgb, var(--bye) ${Math.round(share * 45)}%, transparent)`,
                      }}
                      title={`Week ${week}: ${w.points.toFixed(1)} pts, ${ordinal(w.rank)} of ${opponents + 1}, ${recordText(w)} vs everyone`}
                    >
                      {recordText(w)}
                    </td>
                  );
                })}
                <td
                  className={`${styles.num} ${styles.strong}`}
                  title={`${(winPct(row.allPlay) * 100).toFixed(1)}%`}
                >
                  {recordText(row.allPlay)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
