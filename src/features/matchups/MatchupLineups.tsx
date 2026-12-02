import { optimalLineup } from '../../analytics/lineups';
import { EMPTY_SLOT, type Lineup, type LineupPlayer } from '../../domain/league';
import type { PlayerDirectory } from '../../domain/player';
import { LineupTone } from '../../ui/lineupTone';
import type { DisplayTeam } from '../../ui/names';
import { PlayerAvatar } from '../../ui/PlayerAvatar';
import { playerLabel, positionLabel, shortName } from '../../ui/playerLabel';
import text from '../../ui/text.module.css';
import styles from './MatchupLineups.module.css';

export interface SideLineup {
  readonly teamId: string;
  readonly lineup: Lineup | null;
  readonly current: boolean;
}

interface Props {
  readonly home: SideLineup;
  readonly away: SideLineup;
  readonly slots: readonly string[];
  readonly players: PlayerDirectory;
  readonly playersAvailable: boolean;
  readonly final: boolean;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
}

interface Row {
  readonly playerId: string;
  readonly points: number;
  readonly tone: LineupTone | undefined;
}

interface Built {
  readonly starters: readonly Row[];
  readonly bench: readonly Row[];
  readonly reserve: readonly Row[];
  readonly taxi: readonly Row[];
  readonly benchTotal: number;
}

const plain = (list: readonly LineupPlayer[] | undefined): Row[] =>
  (list ?? []).map((p) => ({ playerId: p.playerId, points: p.points, tone: undefined }));

function build(
  side: SideLineup,
  slots: readonly string[],
  players: PlayerDirectory,
  compare: boolean,
): Built | null {
  const { lineup, current } = side;
  if (!lineup) return null;
  const optimal =
    compare && !current ? optimalLineup(slots, lineup.starters, lineup.bench, players) : null;
  const optimalIds = new Set(optimal?.picks.flatMap((p) => (p.playerId ? [p.playerId] : [])) ?? []);
  const starters = lineup.starters.map((p) => ({
    playerId: p.playerId,
    points: p.points,
    tone: optimal && !optimalIds.has(p.playerId) ? LineupTone.Out : undefined,
  }));
  const bench = lineup.bench
    .slice()
    .sort((a, b) => (current ? 0 : b.points - a.points))
    .map((p) => ({
      playerId: p.playerId,
      points: p.points,
      tone: optimal && optimalIds.has(p.playerId) ? LineupTone.In : undefined,
    }));
  return {
    starters,
    bench,
    reserve: plain(lineup.reserve),
    taxi: plain(lineup.taxi),
    benchTotal: lineup.bench.reduce((a, p) => a + p.points, 0),
  };
}

const AVATAR_SIZE = 28;

const toneClass: Readonly<Record<LineupTone, string>> = {
  [LineupTone.In]: styles.toneIn ?? '',
  [LineupTone.Out]: styles.toneOut ?? '',
};

function Cell({
  row,
  away,
  showPoints,
  players,
}: {
  readonly row: Row | undefined;
  readonly away: boolean;
  readonly showPoints: boolean;
  readonly players: PlayerDirectory;
}) {
  const classes = [styles.cell, away ? styles.away : '', row?.tone ? toneClass[row.tone] : '']
    .filter(Boolean)
    .join(' ');
  if (!row) return <div className={classes} />;
  if (row.playerId === EMPTY_SLOT) {
    return (
      <div className={classes}>
        <span className={styles.emptySlot}>Empty</span>
      </div>
    );
  }
  const name = playerLabel(row.playerId, players);
  const team = players.get(row.playerId)?.team;
  const position = positionLabel(row.playerId, players);
  const meta = [position, team].filter(Boolean).join(' · ');
  return (
    <div className={classes}>
      <span className={styles.avatar}>
        <PlayerAvatar playerId={row.playerId} name={name} size={AVATAR_SIZE} />
      </span>
      <span className={styles.text}>
        <span className={styles.name}>
          <span className={styles.full}>{name}</span>
          <span className={styles.short}>{shortName(name, position)}</span>
        </span>
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {showPoints && <span className={styles.points}>{row.points.toFixed(1)}</span>}
    </div>
  );
}

interface GroupProps {
  readonly label: string;
  readonly title: string | null;
  readonly home: readonly Row[];
  readonly away: readonly Row[];
  readonly homeTotal?: number | undefined;
  readonly awayTotal?: number | undefined;
  readonly labels: readonly string[] | null;
  readonly homePoints: boolean;
  readonly awayPoints: boolean;
  readonly players: PlayerDirectory;
}

function Group({ label, title, home, away, labels, homePoints, awayPoints, ...rest }: GroupProps) {
  const count = Math.max(home.length, away.length);
  if (count === 0) return null;
  return (
    <div className={styles.group}>
      {title && (
        <div className={styles.row}>
          <span className={`${styles.total} ${styles.homeTotal}`}>
            {rest.homeTotal === undefined ? '' : rest.homeTotal.toFixed(1)}
          </span>
          <span className={styles.groupTitle}>{title}</span>
          <span className={`${styles.total} ${styles.awayTotal}`}>
            {rest.awayTotal === undefined ? '' : rest.awayTotal.toFixed(1)}
          </span>
        </div>
      )}
      {Array.from({ length: count }, (_, i) => (
        <div key={`${label}-${i}`} className={styles.row}>
          <Cell row={home[i]} away={false} showPoints={homePoints} players={rest.players} />
          <span className={styles.slot}>{labels?.[i] ?? null}</span>
          <Cell row={away[i]} away showPoints={awayPoints} players={rest.players} />
        </div>
      ))}
    </div>
  );
}

export function MatchupLineups({
  home,
  away,
  slots,
  players,
  playersAvailable,
  final,
  teams,
}: Props) {
  const compare = final && playersAvailable;
  const h = build(home, slots, players, compare);
  const a = build(away, slots, players, compare);
  const missing = [home, away].filter((s) => !s.lineup);
  const shared = {
    players,
    homePoints: !home.current,
    awayPoints: !away.current,
  };
  return (
    <div className={styles.lineups}>
      {missing.map((s) => (
        <p key={s.teamId} className={`${text.muted} ${styles.notice}`}>
          No lineup available for {teams.get(s.teamId)?.name ?? s.teamId} this week.
        </p>
      ))}
      <Group
        {...shared}
        label="Starters"
        title={null}
        labels={slots}
        home={h?.starters ?? []}
        away={a?.starters ?? []}
      />
      <Group
        {...shared}
        label="bench"
        title="Bench"
        labels={null}
        home={h?.bench ?? []}
        away={a?.bench ?? []}
        homeTotal={h && !home.current ? h.benchTotal : undefined}
        awayTotal={a && !away.current ? a.benchTotal : undefined}
      />
      <Group
        {...shared}
        label="reserve"
        title="Injured reserve"
        labels={null}
        home={h?.reserve ?? []}
        away={a?.reserve ?? []}
      />
      <Group
        {...shared}
        label="taxi"
        title="Taxi squad"
        labels={null}
        home={h?.taxi ?? []}
        away={a?.taxi ?? []}
      />
    </div>
  );
}
