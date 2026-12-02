import { optimalLineup } from '../../analytics/lineups';
import type { Lineup, LineupPlayer } from '../../domain/league';
import type { PlayerDirectory } from '../../domain/player';
import { LineupTable, type LineupRow } from '../../ui/LineupTable';
import { LineupTone } from '../../ui/lineupTone';
import type { DisplayTeam } from '../../ui/names';
import text from '../../ui/text.module.css';
import styles from './TeamLineup.module.css';

interface Props {
  readonly teamId: string;
  readonly lineup: Lineup | null;
  readonly mirror?: boolean;
  readonly current: boolean;
  readonly slots: readonly string[];
  readonly players: PlayerDirectory;
  readonly playersAvailable: boolean;
  readonly final: boolean;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
}

const sum = (points: readonly { points: number }[]) => points.reduce((a, p) => a + p.points, 0);

export function TeamLineup({
  teamId,
  lineup,
  mirror = false,
  current,
  slots,
  players,
  playersAvailable,
  final,
  teams,
}: Props) {
  if (!lineup) {
    return (
      <div className={styles.panel}>
        <p className={`${text.muted} ${styles.empty}`}>
          No lineup available for {teams.get(teamId)?.name ?? teamId} this week.
        </p>
      </div>
    );
  }
  const compare = final && playersAvailable && !current;
  const optimal = compare ? optimalLineup(slots, lineup.starters, lineup.bench, players) : null;
  const optimalIds = new Set(optimal?.picks.flatMap((p) => (p.playerId ? [p.playerId] : [])) ?? []);
  const starters: LineupRow[] = lineup.starters.map((p, i) => ({
    slot: slots[i] ?? '',
    playerId: p.playerId,
    points: p.points,
    tone: compare && !optimalIds.has(p.playerId) ? LineupTone.Out : undefined,
  }));
  const bench: LineupRow[] = lineup.bench
    .slice()
    .sort((a, b) => (current ? 0 : b.points - a.points))
    .map((p) => ({
      slot: 'BN',
      playerId: p.playerId,
      points: p.points,
      tone: compare && optimalIds.has(p.playerId) ? LineupTone.In : undefined,
    }));
  const extra = (slot: string, list: readonly LineupPlayer[] | undefined): LineupRow[] =>
    (list ?? []).map((p) => ({ slot, playerId: p.playerId, points: p.points }));
  const reserve = extra('IR', lineup.reserve);
  const taxi = extra('TAXI', lineup.taxi);
  return (
    <div className={styles.panel}>
      <LineupTable rows={starters} players={players} showPoints={!current} mirror={mirror} />
      {bench.length > 0 && (
        <>
          <div className={`${styles.benchHead}${mirror ? ` ${styles.mirror}` : ''}`}>
            Bench{current ? '' : ` · ${sum(lineup.bench).toFixed(1)}`}
          </div>
          <LineupTable rows={bench} players={players} showPoints={!current} mirror={mirror} />
        </>
      )}
      {reserve.length > 0 && (
        <>
          <div className={`${styles.benchHead}${mirror ? ` ${styles.mirror}` : ''}`}>
            {final ? 'Injured reserve · as of now' : 'Injured reserve'}
          </div>
          <LineupTable rows={reserve} players={players} showPoints={!current} mirror={mirror} />
        </>
      )}
      {taxi.length > 0 && (
        <>
          <div className={`${styles.benchHead}${mirror ? ` ${styles.mirror}` : ''}`}>
            {final ? 'Taxi squad · as of now' : 'Taxi squad'}
          </div>
          <LineupTable rows={taxi} players={players} showPoints={!current} mirror={mirror} />
        </>
      )}
    </div>
  );
}
