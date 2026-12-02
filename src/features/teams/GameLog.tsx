import { GameResult, type MatrixCell } from '../../analytics/matrix';
import type { WeeklyPoint } from '../../analytics/teamSeason';
import { ordinal, pct } from '../../ui/format';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './GameLog.module.css';

interface Props {
  readonly games: readonly MatrixCell[];
  readonly weekly: readonly WeeklyPoint[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly wrapTeam: WrapTeam;
}

const resultClass: Readonly<Record<GameResult, string>> = {
  [GameResult.Win]: styles.win ?? '',
  [GameResult.Loss]: styles.loss ?? '',
  [GameResult.Tie]: styles.tie ?? '',
};

export function GameLog({ games, weekly, teams, wrapTeam }: Props) {
  const byWeek = new Map(weekly.map((w) => [w.week, w]));
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Week</th>
            <th>Opponent</th>
            <th>Result</th>
            <th className={styles.num}>Score</th>
            <th className={styles.num}>Margin</th>
            <th className={styles.num}>Week rank</th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const rank = byWeek.get(g.week);
            const played = g.points !== null && g.opponentPoints !== null;
            return (
              <tr key={g.gameId} className={played ? undefined : styles.upcoming}>
                <td>{g.week}</td>
                <td>{wrapTeam(g.opponentId, <TeamCell team={teams.get(g.opponentId)} />)}</td>
                <td className={g.result ? resultClass[g.result] : undefined}>
                  {g.result ??
                    (g.winProbability === null ? '–' : `${pct(g.winProbability)} to win`)}
                </td>
                <td className={styles.num}>
                  {played ? `${g.points?.toFixed(2)}–${g.opponentPoints?.toFixed(2)}` : '–'}
                </td>
                <td className={styles.num}>
                  {played ? Math.abs((g.points ?? 0) - (g.opponentPoints ?? 0)).toFixed(2) : '–'}
                </td>
                <td className={styles.num}>
                  {rank ? `${ordinal(rank.rank)} of ${rank.teamsScored}` : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
