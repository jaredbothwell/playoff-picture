import type { WinLoss } from '../../analytics/schedule';
import type { NextGame } from '../../analytics/nextGame';
import { StreakKind, type StandingRow } from '../../analytics/standings';
import type { TeamSchedule } from '../../analytics/schedule';
import { pct } from '../../ui/format';
import { Stat, StatGrid } from '../../ui/StatGrid';
import { StatTone } from '../../ui/statTone';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import text from '../../ui/text.module.css';
import styles from './TeamSnapshot.module.css';

interface Props {
  readonly row: StandingRow;
  readonly teamCount: number;
  readonly schedule: TeamSchedule | undefined;
  readonly next: NextGame | null;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
}

const recordText = (r: WinLoss) =>
  r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;

export function TeamSnapshot({ row, teamCount, schedule, next, teams }: Props) {
  const luck = schedule?.luck ?? 0;
  const streakTone =
    row.streak?.kind === StreakKind.Win ? StatTone.Good : row.streak ? StatTone.Bad : undefined;
  return (
    <>
      <StatGrid>
        <Stat label="Standing" value={`${row.rank} of ${teamCount}`} />
        <Stat label="Record" value={recordText(row)} />
        <Stat label="Points for" value={row.pointsFor.toFixed(1)} />
        <Stat label="Points against" value={row.pointsAgainst.toFixed(1)} />
        <Stat
          label="Streak"
          value={row.streak ? `${row.streak.kind}${row.streak.length}` : '–'}
          tone={streakTone}
        />
        {schedule && <Stat label="All-play" value={recordText(schedule.allPlay)} />}
        {schedule && (
          <Stat
            label="Luck"
            value={`${luck > 0 ? '+' : luck < 0 ? '−' : ''}${Math.abs(luck).toFixed(1)}`}
            tone={luck >= 0.5 ? StatTone.Good : luck <= -0.5 ? StatTone.Bad : undefined}
          />
        )}
      </StatGrid>
      {next && (
        <div className={styles.next}>
          <span className={text.muted}>Next, week {next.game.week}</span>
          <span>{next.game.home === row.teamId ? 'vs' : '@'}</span>
          <TeamCell team={teams.get(next.opponentId)} />
          <span className={text.muted}>{pct(next.winProbability)} to win</span>
        </div>
      )}
    </>
  );
}
