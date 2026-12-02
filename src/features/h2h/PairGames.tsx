import { pairRecord, type PairRecord } from '../../analytics/headToHead';
import { GameResult } from '../../analytics/matrix';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import text from '../../ui/text.module.css';
import { noMatchupLink, noWrap, type MatchupLink, type WrapTeam } from '../../ui/wrapTeam';
import styles from './PairGames.module.css';

interface Props {
  readonly a: string;
  readonly b: string;
  readonly records: ReadonlyMap<string, PairRecord>;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly wrapTeam?: WrapTeam;
  readonly matchupLink?: MatchupLink;
}

const resultClass: Readonly<Record<GameResult, string>> = {
  [GameResult.Win]: styles.win ?? '',
  [GameResult.Loss]: styles.loss ?? '',
  [GameResult.Tie]: styles.tie ?? '',
};

const verdict: Readonly<Record<GameResult, string>> = {
  [GameResult.Win]: 'Won',
  [GameResult.Loss]: 'Lost',
  [GameResult.Tie]: 'Tied',
};

const tally = (r: PairRecord) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

export function PairGames({
  a,
  b,
  records,
  teams,
  wrapTeam = noWrap,
  matchupLink = noMatchupLink,
}: Props) {
  const record = pairRecord(records, a, b);
  const nameA = teams.get(a)?.name ?? a;
  return (
    <>
      <div className={styles.head}>
        <div className={styles.side}>{wrapTeam(a, <TeamCell team={teams.get(a)} size={28} />)}</div>
        <div className={styles.score}>{tally(record)}</div>
        <div className={styles.side}>
          {wrapTeam(b, <TeamCell team={teams.get(b)} size={28} mirror />)}
        </div>
      </div>
      {record.games.length === 0 ? (
        <p className={`${text.muted} ${styles.empty}`}>
          {record.upcoming > 0
            ? `They haven't played yet this season. ${record.upcoming} game${record.upcoming === 1 ? '' : 's'} to come.`
            : "They don't meet this season."}
        </p>
      ) : (
        <div className={styles.wrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Week</th>
                <th>Result for {nameA}</th>
                <th className={styles.num}>Score</th>
                <th className={styles.num}>Margin</th>
                <th className={styles.num}>Lineups</th>
              </tr>
            </thead>
            <tbody>
              {record.games.map((g) => (
                <tr key={g.gameId}>
                  <td>
                    {g.week}
                    {g.postseason ? ' · playoffs' : ''}
                  </td>
                  <td className={resultClass[g.result]}>{verdict[g.result]}</td>
                  <td className={styles.num}>
                    {g.points.toFixed(2)}–{g.opponentPoints.toFixed(2)}
                  </td>
                  <td className={styles.num}>{Math.abs(g.points - g.opponentPoints).toFixed(2)}</td>
                  <td className={styles.num}>{matchupLink(g.gameId, 'View ›', styles.view)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
