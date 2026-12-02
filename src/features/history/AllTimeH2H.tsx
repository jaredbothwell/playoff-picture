import { useState } from 'react';
import { pairKey } from '../../analytics/headToHead';
import type { HistoryPairRecord } from '../../analytics/history';
import { GameResult } from '../../analytics/matrix';
import { Badge } from '../../ui/Badge';
import { BadgeTone } from '../../ui/badgeTone';
import type { DisplayTeam } from '../../ui/names';
import type { WrapTeam } from '../../ui/wrapTeam';
import { H2HMatrix } from '../h2h/H2HMatrix';
import styles from './AllTimeH2H.module.css';

interface Props {
  readonly order: readonly string[];
  readonly owners: ReadonlyMap<string, DisplayTeam>;
  readonly records: ReadonlyMap<string, HistoryPairRecord>;
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

const resultTone = {
  [GameResult.Win]: BadgeTone.Good,
  [GameResult.Loss]: BadgeTone.Warn,
  [GameResult.Tie]: BadgeTone.Neutral,
} as const;

export function AllTimeH2H({ order, owners, records, myOwnerKey, wrapOwner }: Props) {
  const [chosen, setSelected] = useState<{ a: string; b: string } | null>(null);
  const [first, second] = order;
  const selected = chosen ?? (first && second ? { a: first, b: second } : null);
  const record = selected ? records.get(pairKey(selected.a, selected.b)) : undefined;
  const name = (key: string) => owners.get(key)?.name ?? key;

  return (
    <div>
      <H2HMatrix
        order={order}
        teams={owners}
        records={records}
        myTeamId={myOwnerKey}
        selected={selected}
        onSelect={(a, b) => setSelected({ a, b })}
        wrapTeam={wrapOwner}
      />
      {selected && (
        <div className={styles.detail}>
          <header className={styles.head}>
            <h3>
              {name(selected.a)} vs {name(selected.b)}
            </h3>
            {record && (
              <span className={styles.summary}>
                {record.wins}-{record.losses}
                {record.ties > 0 ? `-${record.ties}` : ''} all-time ·{' '}
                {signed(record.pointsFor - record.pointsAgainst)} points
              </span>
            )}
          </header>
          {record && record.games.length > 0 ? (
            <ul className={styles.games}>
              {record.games
                .slice()
                .reverse()
                .map((g) => (
                  <li key={g.gameId} className={styles.game}>
                    <span className={styles.when}>
                      {g.season}
                      <span>{g.postseason ? 'Playoffs' : `Week ${g.week}`}</span>
                    </span>
                    <span
                      className={`${styles.score} ${g.result === GameResult.Win ? styles.won : ''}`}
                    >
                      {g.points.toFixed(2)}
                    </span>
                    <span className={styles.dash}>–</span>
                    <span
                      className={`${styles.score} ${g.result === GameResult.Loss ? styles.won : ''}`}
                    >
                      {g.opponentPoints.toFixed(2)}
                    </span>
                    <Badge tone={resultTone[g.result]}>
                      {g.result === GameResult.Win
                        ? `${name(selected.a)} won`
                        : g.result === GameResult.Loss
                          ? `${name(selected.b)} won`
                          : 'Tie'}
                    </Badge>
                  </li>
                ))}
            </ul>
          ) : (
            <p className={styles.none}>These managers haven't met.</p>
          )}
        </div>
      )}
    </div>
  );
}
