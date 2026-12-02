import { useMemo } from 'react';
import { draftCapital } from '../../analytics/draft';
import type { PickTrade } from '../../domain/draft';
import type { DisplayTeam } from '../../ui/names';
import { balancedColumns } from '../../ui/statGridColumns';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './DraftCapital.module.css';

interface Props {
  readonly season: string;
  readonly rounds: number;
  readonly teamIds: readonly string[];
  readonly trades: readonly PickTrade[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}

const MAX_PER_ROW = 8;

export function DraftCapital({
  season,
  rounds,
  teamIds,
  trades,
  teams,
  myTeamId,
  wrapTeam,
}: Props) {
  const capital = useMemo(
    () => draftCapital(season, rounds, teamIds, trades),
    [season, rounds, teamIds, trades],
  );
  const name = (id: string) => teams.get(id)?.name ?? `Team ${id}`;
  const moved = capital.reduce((n, c) => n + c.tradedAway.length, 0);

  return (
    <div>
      {moved > 0 && (
        <p className={styles.summary}>
          {moved} of {rounds * teamIds.length} {season} picks have changed hands.
        </p>
      )}
      <div className={styles.grid}>
        {capital.map((c) => {
          const acquired = c.owned.filter((p) => p.acquired);
          const total = c.owned.length;
          return (
            <article
              key={c.teamId}
              className={`${styles.card}${c.teamId === myTeamId ? ` ${styles.mine}` : ''}`}
            >
              <header className={styles.head}>
                <div className={styles.team}>
                  {wrapTeam(
                    c.teamId,
                    <TeamCell
                      team={teams.get(c.teamId)}
                      size={26}
                      layout={TeamCellLayout.Wide}
                      mine={c.teamId === myTeamId}
                    />,
                  )}
                </div>
                <span className={styles.count}>
                  {total}
                  <span> picks</span>
                </span>
              </header>
              <ul
                className={styles.picks}
                style={{
                  gridTemplateColumns: `repeat(${balancedColumns(total, MAX_PER_ROW)}, 1fr)`,
                }}
              >
                {c.owned.map((p) => (
                  <li
                    key={`${p.round}-${p.originalTeamId}`}
                    className={`${styles.pick}${p.acquired ? ` ${styles.acquired}` : ''}`}
                    title={
                      p.acquired ? `Round ${p.round} from ${name(p.originalTeamId)}` : undefined
                    }
                  >
                    R{p.round}
                  </li>
                ))}
              </ul>
              {(acquired.length > 0 || c.tradedAway.length > 0) && (
                <ul className={styles.moves}>
                  {acquired.map((p) => (
                    <li key={`in-${p.round}-${p.originalTeamId}`}>
                      <span className={`${styles.sign} ${styles.add}`}>+</span>
                      <span>
                        Round {p.round}
                        <span className={styles.from}> from {name(p.originalTeamId)}</span>
                      </span>
                    </li>
                  ))}
                  {c.tradedAway.map((p) => (
                    <li key={`out-${p.round}`}>
                      <span className={`${styles.sign} ${styles.drop}`}>−</span>
                      <span>
                        Round {p.round}
                        <span className={styles.from}> to {name(p.toTeamId)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
