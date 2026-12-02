import type { GameHighlight, WeekRecap as Recap } from '../../analytics/scoreboard';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import text from '../../ui/text.module.css';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './WeekRecap.module.css';

interface Props {
  readonly recap: Recap;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly medianGame: boolean;
  readonly wrapTeam?: WrapTeam;
}

const name = (teams: Props['teams'], id: string) => teams.get(id)?.name ?? id;

function Tile({
  label,
  value,
  detail,
}: {
  readonly label: string;
  readonly value: string;
  readonly detail: string;
}) {
  return (
    <div className={styles.tile}>
      <span className={styles.tileLabel}>{label}</span>
      <span className={styles.tileValue}>{value}</span>
      <span className={`${styles.tileDetail} ${text.muted}`}>{detail}</span>
    </div>
  );
}

function phrase(h: GameHighlight, teams: Props['teams']): string {
  const verb = h.tie ? 'tied' : h.points > h.opponentPoints ? 'beat' : 'lost to';
  const score = `${h.points.toFixed(2)}–${h.opponentPoints.toFixed(2)}`;
  return `${name(teams, h.teamId)} ${verb} ${name(teams, h.opponentId)}, ${score}`;
}

export function Highlights({ recap, teams }: Omit<Props, 'myTeamId' | 'medianGame'>) {
  const { highest, lowest, highestLoss, lowestWin, closest, blowout } = recap;
  if (!highest || !lowest || !closest || !blowout) {
    return <p className={`${text.muted} ${text.empty}`}>No scores yet this week.</p>;
  }
  const points = (h: GameHighlight | null) => (h ? h.points.toFixed(2) : '–');
  const margin = (h: GameHighlight) => Math.abs(h.points - h.opponentPoints).toFixed(2);
  const detail = (h: GameHighlight | null) => (h ? phrase(h, teams) : 'None this week');
  return (
    <div className={styles.tiles}>
      <Tile label="Top score" value={points(highest)} detail={detail(highest)} />
      <Tile label="Lowest score" value={points(lowest)} detail={detail(lowest)} />
      <Tile
        label="Highest score in a loss"
        value={points(highestLoss)}
        detail={detail(highestLoss)}
      />
      <Tile label="Lowest score in a win" value={points(lowestWin)} detail={detail(lowestWin)} />
      <Tile label="Closest game" value={margin(closest)} detail={detail(closest)} />
      <Tile label="Biggest blowout" value={margin(blowout)} detail={detail(blowout)} />
    </div>
  );
}

export function WeekRanking({ recap, teams, myTeamId, medianGame, wrapTeam = noWrap }: Props) {
  const { scores, median } = recap;
  if (scores.length === 0) return null;
  const teamCount = scores.length;
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            <th className={styles.teamCol}>Team</th>
            <th className={styles.num}>Points</th>
            <th className={styles.num}>Beat</th>
            {medianGame && median !== null && <th className={styles.num}>Median</th>}
          </tr>
        </thead>
        <tbody>
          {scores.map((s) => (
            <tr key={s.teamId} className={s.teamId === myTeamId ? styles.mine : undefined}>
              <td className={`${styles.num} ${text.muted}`}>{s.rank}</td>
              <td className={styles.teamCol}>
                {wrapTeam(
                  s.teamId,
                  <TeamCell team={teams.get(s.teamId)} mine={s.teamId === myTeamId} />,
                )}
              </td>
              <td className={styles.num}>{s.points.toFixed(2)}</td>
              <td className={`${styles.num} ${text.muted}`}>
                {teamCount - s.rank} of {teamCount - 1}
              </td>
              {medianGame && median !== null && (
                <td className={`${styles.num} ${s.points > median ? styles.above : styles.below}`}>
                  {s.points > median ? 'Above' : 'Below'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
