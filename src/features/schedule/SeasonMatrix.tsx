import { GameResult, type MatrixCell, type SeasonMatrix as Matrix } from '../../analytics/matrix';
import type { MatchupLink, WrapTeam } from '../../ui/wrapTeam';
import { pct } from '../../ui/format';
import type { DisplayTeam } from '../../ui/names';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TeamCell } from '../../ui/TeamCell';
import styles from './SeasonMatrix.module.css';

interface Props {
  readonly matrix: Matrix;
  readonly order: readonly string[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly currentWeek: number;
  readonly wrapTeam: WrapTeam;
  readonly matchupLink: MatchupLink;
}

const resultClass: Readonly<Record<GameResult, string>> = {
  [GameResult.Win]: styles.win ?? '',
  [GameResult.Loss]: styles.loss ?? '',
  [GameResult.Tie]: styles.tie ?? '',
};

function Cell({
  cell,
  teams,
}: {
  readonly cell: MatrixCell;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
}) {
  const opponent = teams.get(cell.opponentId);
  const played = cell.points !== null && cell.opponentPoints !== null;
  const meta = played
    ? `${cell.result} ${cell.points?.toFixed(1)}–${cell.opponentPoints?.toFixed(1)}`
    : cell.winProbability === null
      ? ''
      : pct(cell.winProbability);
  return (
    <div
      className={styles.cell}
      title={`Week ${cell.week} vs ${opponent?.name ?? cell.opponentId}${played ? `: ${meta}` : cell.winProbability === null ? '' : `: ${meta} to win`}`}
    >
      <span className={styles.opponent}>
        <TeamAvatar team={opponent} size={14} />
        <span className={styles.name}>{opponent?.name}</span>
      </span>
      <span className={styles.meta}>{meta}</span>
    </div>
  );
}

export function SeasonMatrix({
  matrix,
  order,
  teams,
  myTeamId,
  currentWeek,
  wrapTeam,
  matchupLink,
}: Props) {
  const rows = new Map(matrix.rows.map((r) => [r.teamId, r]));
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Team</th>
            {matrix.weeks.map((w) => (
              <th key={w} className={w === currentWeek ? styles.current : undefined}>
                Week {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {order.map((teamId) => {
            const row = rows.get(teamId);
            if (!row) return null;
            return (
              <tr key={teamId} className={teamId === myTeamId ? styles.mine : undefined}>
                <td className={styles.teamCell}>
                  {wrapTeam(
                    teamId,
                    <TeamCell team={teams.get(teamId)} mine={teamId === myTeamId} />,
                  )}
                </td>
                {row.cells.map((cell, i) =>
                  cell ? (
                    <td
                      key={matrix.weeks[i]}
                      className={cell.result ? resultClass[cell.result] : styles.upcoming}
                    >
                      {matchupLink(
                        cell.gameId,
                        <Cell cell={cell} teams={teams} />,
                        styles.cellLink,
                      )}
                    </td>
                  ) : (
                    <td key={matrix.weeks[i]} className={styles.bye}>
                      <div className={styles.cell}>Bye</div>
                    </td>
                  ),
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
