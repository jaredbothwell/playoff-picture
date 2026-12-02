import { useMemo } from 'react';
import { draftBoard, PickVerdict, type DraftAnalysis } from '../../analytics/draft';
import { DraftStatus, type Draft } from '../../domain/draft';
import type { DisplayTeam } from '../../ui/names';
import { POSITIONS, positionTone } from '../../ui/position';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './DraftBoard.module.css';

interface Props {
  readonly draft: Draft;
  readonly analysis: DraftAnalysis;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}

const pickLabel = (round: number, slot: number) => `${round}.${String(slot).padStart(2, '0')}`;

function Legend() {
  return (
    <div className={styles.legend}>
      {POSITIONS.map((position) => (
        <span key={position} className={`${styles.chip} ${positionTone(position)}`}>
          {position}
        </span>
      ))}
      <span className={styles.key}>
        <span className={`${styles.mark} ${styles.steal}`}>▲</span> Steal
      </span>
      <span className={styles.key}>
        <span className={`${styles.mark} ${styles.reach}`}>▼</span> Reach
      </span>
      <span className={styles.key}>
        <span className={styles.keeper}>K</span> Keeper
      </span>
    </div>
  );
}

export function DraftBoard({ draft, analysis, teams, myTeamId, wrapTeam }: Props) {
  const board = useMemo(() => draftBoard(draft), [draft]);
  const upcoming = draft.status !== DraftStatus.Complete && draft.picks.length === 0;
  const columns = {
    gridTemplateColumns: `var(--round-w) repeat(${draft.teamCount}, minmax(150px, 1fr))`,
  };
  const name = (id: string | null) => (id ? (teams.get(id)?.name ?? `Team ${id}`) : null);

  return (
    <div>
      <Legend />
      <div className={styles.scroller}>
        <div className={styles.grid} style={columns}>
          <div className={`${styles.head} ${styles.corner}`} />
          {draft.slotTeams.map((teamId, i) => (
            <div key={i} className={styles.head}>
              {teamId ? (
                wrapTeam(
                  teamId,
                  <TeamCell
                    team={teams.get(teamId)}
                    layout={TeamCellLayout.Wrap}
                    mine={teamId === myTeamId}
                  />,
                )
              ) : (
                <span className={styles.slotLabel}>Slot {i + 1}</span>
              )}
            </div>
          ))}
          {board.map((row) => (
            <div key={row[0]?.round} className={styles.row}>
              <div className={styles.round}>R{row[0]?.round}</div>
              {row.map((cell) => {
                const graded = cell.pick ? analysis.picks.get(cell.pick.pickNo) : undefined;
                const moved = cell.ownerTeamId !== cell.slotTeamId;
                const mine = cell.ownerTeamId !== null && cell.ownerTeamId === myTeamId;
                if (!cell.pick) {
                  return (
                    <div
                      key={cell.slot}
                      className={`${styles.cell} ${styles.empty}${moved ? ` ${styles.moved}` : ''}${mine ? ` ${styles.mine}` : ''}`}
                    >
                      <span className={styles.number}>{pickLabel(cell.round, cell.slot)}</span>
                      {moved && upcoming && (
                        <span className={styles.owner}>{name(cell.ownerTeamId)}</span>
                      )}
                    </div>
                  );
                }
                const { pick } = cell;
                return (
                  <div
                    key={cell.slot}
                    className={`${styles.cell} ${positionTone(pick.position)}${moved ? ` ${styles.traded}` : ''}${mine ? ` ${styles.mine}` : ''}`}
                    title={`Pick ${pick.pickNo} · ${pick.name}`}
                  >
                    <div className={styles.top}>
                      <span className={styles.number}>{pickLabel(cell.round, cell.slot)}</span>
                      {pick.keeper && <span className={styles.keeper}>K</span>}
                      {graded?.verdict === PickVerdict.Steal && analysis.ready && (
                        <span className={`${styles.mark} ${styles.steal}`}>▲</span>
                      )}
                      {graded?.verdict === PickVerdict.Reach && analysis.ready && (
                        <span className={`${styles.mark} ${styles.reach}`}>▼</span>
                      )}
                    </div>
                    <span className={styles.player}>{pick.name}</span>
                    <span className={styles.meta}>
                      {[pick.position, pick.nflTeam].filter(Boolean).join(' · ')}
                    </span>
                    {moved && cell.ownerTeamId && (
                      <span className={styles.via}>Drafted by {name(cell.ownerTeamId)}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
