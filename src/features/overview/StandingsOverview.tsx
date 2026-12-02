import type { TeamSchedule } from '../../analytics/schedule';
import { StreakKind, type StandingRow } from '../../analytics/standings';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './StandingsOverview.module.css';

interface Props {
  readonly rows: readonly StandingRow[];
  readonly schedule: ReadonlyMap<string, TeamSchedule>;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly playoffTeams: number;
  readonly wrapTeam?: WrapTeam;
}

const record = (r: { wins: number; losses: number; ties: number }) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

export function StandingsOverview({
  rows,
  schedule,
  teams,
  myTeamId,
  playoffTeams,
  wrapTeam = noWrap,
}: Props) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            <th className={styles.teamCol}>Team</th>
            <th className={styles.num}>Record</th>
            <th className={styles.num}>PF</th>
            <th className={join(styles.num, styles.hideOnPhone)}>PA</th>
            <th className={styles.num}>Streak</th>
            <th className={join(styles.num, styles.hideOnPhone)}>All-play</th>
            <th className={join(styles.num, styles.hideOnPhone)}>Luck</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = schedule.get(r.teamId);
            return (
              <tr
                key={r.teamId}
                className={join(
                  r.teamId === myTeamId && styles.mine,
                  r.rank === playoffTeams && styles.cutoff,
                )}
              >
                <td className={join(styles.num, styles.muted)}>{r.rank}</td>
                <td className={styles.teamCol}>
                  {wrapTeam(
                    r.teamId,
                    <TeamCell team={teams.get(r.teamId)} mine={r.teamId === myTeamId} />,
                  )}
                </td>
                <td className={styles.num}>{record(r)}</td>
                <td className={styles.num}>{r.pointsFor.toFixed(1)}</td>
                <td className={join(styles.num, styles.muted, styles.hideOnPhone)}>
                  {r.pointsAgainst.toFixed(1)}
                </td>
                <td
                  className={join(
                    styles.num,
                    r.streak?.kind === StreakKind.Win && styles.good,
                    r.streak?.kind === StreakKind.Loss && styles.bad,
                  )}
                >
                  {r.streak ? `${r.streak.kind}${r.streak.length}` : '–'}
                </td>
                <td className={join(styles.num, styles.hideOnPhone)}>
                  {s ? record(s.allPlay) : '–'}
                </td>
                <td
                  className={join(
                    styles.num,
                    styles.hideOnPhone,
                    s && s.luck >= 0.5 && styles.good,
                    s && s.luck <= -0.5 && styles.bad,
                  )}
                >
                  {s
                    ? `${s.luck > 0 ? '+' : s.luck < 0 ? '−' : ''}${Math.abs(s.luck).toFixed(1)}`
                    : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
