import { startingSlots } from '../../analytics/lineups';
import { playerStats, type PlayerStats } from '../../analytics/playerStats';
import { useMemo } from 'react';
import type { League } from '../../domain/league';
import type { PlayerDirectory } from '../../domain/player';
import { LineupTable, type LineupRow } from '../../ui/LineupTable';
import text from '../../ui/text.module.css';
import styles from './Roster.module.css';

interface Props {
  readonly league: League;
  readonly teamId: string;
  readonly players: PlayerDirectory | null;
}

const HEADERS = ['Rank', 'Avg', 'Total', 'Gms'];

const extra = (stats: PlayerStats | undefined): string[] =>
  stats
    ? [
        `${stats.position}${stats.rank}`,
        stats.average.toFixed(1),
        stats.total.toFixed(1),
        String(stats.games),
      ]
    : ['', '', '', ''];

function Group({
  title,
  slot,
  ids,
  players,
  stats,
}: {
  readonly title: string;
  readonly slot: (index: number) => string;
  readonly ids: readonly string[];
  readonly players: PlayerDirectory;
  readonly stats: ReadonlyMap<string, PlayerStats>;
}) {
  if (ids.length === 0) return null;
  const list: LineupRow[] = ids.map((playerId, i) => ({
    slot: slot(i),
    playerId,
    points: 0,
    extra: extra(stats.get(playerId)),
  }));
  return (
    <div className={styles.group}>
      <div className={styles.head}>
        {title} · {list.length}
      </div>
      <LineupTable rows={list} players={players} showPoints={false} extraHeaders={HEADERS} />
    </div>
  );
}

export function Roster({ league, teamId, players }: Props) {
  const stats = useMemo(
    () => (players ? playerStats(league, players) : new Map<string, PlayerStats>()),
    [league, players],
  );
  const roster = league.rosters.find((r) => r.teamId === teamId);
  if (!roster) return <p className={`${text.muted} ${text.empty}`}>No roster available.</p>;
  if (!players) {
    return (
      <p className={`${text.muted} ${text.empty}`}>
        Player names couldn't be loaded, so the roster can't be shown.
      </p>
    );
  }
  const slots = startingSlots(league.rosterPositions);
  return (
    <div className={styles.columns}>
      <Group
        title="Starters"
        slot={(i) => slots[i] ?? ''}
        ids={roster.starters}
        players={players}
        stats={stats}
      />
      <div className={styles.column}>
        <Group title="Bench" slot={() => 'BN'} ids={roster.bench} players={players} stats={stats} />
        <Group
          title="Injured reserve"
          slot={() => 'IR'}
          ids={roster.reserve}
          players={players}
          stats={stats}
        />
        <Group
          title="Taxi squad"
          slot={() => 'TAXI'}
          ids={roster.taxi}
          players={players}
          stats={stats}
        />
      </div>
    </div>
  );
}
