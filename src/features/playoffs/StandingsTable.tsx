import type { Team } from '../../domain/league';
import { Badge } from '../../ui/Badge';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { TeamCell } from '../../ui/TeamCell';
import {
  lockedNote,
  recordText,
  seedOdds,
  seedSpan,
  statusLabel,
  statusShortLabel,
  statusTone,
} from './format';
import { SeedRangeBar } from './SeedRangeBar';
import type { SolveResult } from './solver/types';
import styles from './StandingsTable.module.css';

interface Props {
  readonly result: SolveResult;
  readonly teams: ReadonlyMap<string, Team>;
  readonly playoffTeams: number;
  readonly byes: number;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly onFocus: (teamId: string) => void;
}

const join = (...names: (string | false)[]) => names.filter(Boolean).join(' ');

export function StandingsTable({
  result,
  teams,
  playoffTeams,
  byes,
  myTeamId,
  focusTeamId,
  onFocus,
}: Props) {
  const rows = result.teams.slice().sort((a, b) => a.currentSeed - b.currentSeed);
  return (
    <div className={styles.wrap}>
      <table className={styles.standings}>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            <th>Team</th>
            <th className={styles.num}>Record</th>
            <th className={styles.num}>PF</th>
            <th>Possible seeds</th>
            <th className={styles.num}>Playoffs</th>
            <th className={styles.num}>Bye</th>
            <th className={styles.num}>#1</th>
            <th className={styles.num}>Last</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const team = teams.get(t.teamId);
            return (
              <tr
                key={t.teamId}
                className={join(
                  t.teamId === focusTeamId && styles.focused,
                  t.currentSeed === playoffTeams && styles.cutoff,
                )}
                onClick={() => onFocus(t.teamId)}
              >
                <td className={join(styles.num, styles.muted)}>
                  <span className={styles.rankCell}>
                    <span className={styles.rank}>{t.currentSeed}</span>
                    <span className={styles.rankAvatar}>
                      <TeamAvatar team={team} size={28} />
                    </span>
                  </span>
                </td>
                <td>
                  <TeamCell team={team} mine={t.teamId === myTeamId} hideAvatarOnPhone asButton />
                </td>
                <td
                  className={join(styles.num, t.lockedResults > 0 && styles.lockedRecord)}
                  title={lockedNote(t.lockedResults)}
                >
                  {recordText(t.record)}
                </td>
                <td className={join(styles.num, styles.muted)}>{t.record.pointsFor.toFixed(1)}</td>
                <td>
                  <div className={styles.rangeCell}>
                    <SeedRangeBar team={t} playoffTeams={playoffTeams} byes={byes} />
                    <span className={styles.rangeText}>
                      {seedSpan(t.range.best, t.range.worst)}
                      {!t.range.exact && <span title="Approximate bound">*</span>}
                    </span>
                  </div>
                </td>
                <td className={join(styles.num, styles.strong)}>
                  {seedOdds(t.playoffProb, t.range, 1, playoffTeams)}
                </td>
                <td className={styles.num}>{seedOdds(t.byeProb, t.range, 1, byes)}</td>
                <td className={styles.num}>{seedOdds(t.firstProb, t.range, 1, 1)}</td>
                <td className={join(styles.num, styles.muted)}>
                  {seedOdds(t.lastProb, t.range, rows.length, rows.length)}
                </td>
                <td>
                  <Badge tone={statusTone[t.status]}>
                    <span className={styles.labelLong}>{statusLabel[t.status]}</span>
                    <span className={styles.labelShort}>{statusShortLabel[t.status]}</span>
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
