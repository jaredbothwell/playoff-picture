import type { ReactNode } from 'react';
import {
  TransactionStatus,
  TransactionType,
  type PickMove,
  type Transaction,
} from '../../domain/transactions';
import type { PlayerDirectory } from '../../domain/player';
import { Badge } from '../../ui/Badge';
import { BadgeTone } from '../../ui/badgeTone';
import type { DisplayTeam } from '../../ui/names';
import { PlayerCell } from '../../ui/PlayerCell';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import text from '../../ui/text.module.css';
import { noWrap, type WrapTeam } from '../../ui/wrapTeam';
import styles from './TransactionCard.module.css';

interface Props {
  readonly transaction: Transaction;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly players: PlayerDirectory;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
}

const labels: Readonly<Record<TransactionType, string>> = {
  [TransactionType.Trade]: 'Trade',
  [TransactionType.Waiver]: 'Waiver',
  [TransactionType.FreeAgent]: 'Free agent',
  [TransactionType.Commissioner]: 'Commissioner',
};

const tones: Readonly<Record<TransactionType, BadgeTone>> = {
  [TransactionType.Trade]: BadgeTone.Warn,
  [TransactionType.Waiver]: BadgeTone.Good,
  [TransactionType.FreeAgent]: BadgeTone.Neutral,
  [TransactionType.Commissioner]: BadgeTone.Neutral,
};

const formatTime = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function Move({
  sign,
  playerId,
  players,
}: {
  readonly sign: '+' | '−';
  readonly playerId: string;
  readonly players: PlayerDirectory;
}) {
  return (
    <li className={styles.move}>
      <span className={`${styles.sign} ${sign === '+' ? styles.add : styles.drop}`} aria-hidden>
        {sign}
      </span>
      <span className={text.srOnly}>{sign === '+' ? 'Added' : 'Dropped'}</span>
      <PlayerCell playerId={playerId} players={players} size={28} />
    </li>
  );
}

function Asset({ children }: { readonly children: ReactNode }) {
  return (
    <li className={styles.move}>
      <span className={`${styles.sign} ${styles.add}`} aria-hidden>
        +
      </span>
      <span className={styles.assetLabel}>{children}</span>
    </li>
  );
}

function Team({
  teamId,
  teams,
  myTeamId,
  wrapTeam,
}: {
  readonly teamId: string;
  readonly teams: Props['teams'];
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}) {
  return wrapTeam(
    teamId,
    <TeamCell
      team={teams.get(teamId)}
      size={24}
      layout={TeamCellLayout.Wide}
      mine={teamId === myTeamId}
    />,
  );
}

function pickLabel(pick: PickMove, partyId: string, teams: Props['teams']): string {
  const base = `${pick.season} round ${pick.round}`;
  if (pick.originalTeamId === partyId) return `${base} (own)`;
  return `${base} · ${teams.get(pick.originalTeamId)?.name ?? `Team ${pick.originalTeamId}`}`;
}

function TradeBody({ transaction: t, teams, players, myTeamId, wrapTeam = noWrap }: Props) {
  return (
    <div className={styles.parties}>
      {t.teamIds.map((partyId) => {
        const received = t.adds.filter((m) => m.teamId === partyId);
        const picks = t.picks.filter((p) => p.toTeamId === partyId);
        const budget = t.budget.filter((b) => b.toTeamId === partyId);
        return (
          <div key={partyId} className={styles.party}>
            <div className={styles.partyHead}>
              <Team teamId={partyId} teams={teams} myTeamId={myTeamId} wrapTeam={wrapTeam} />
              <span className={styles.receives}>receives</span>
            </div>
            <ul className={styles.moves}>
              {received.map((m) => (
                <Move key={m.playerId} sign="+" playerId={m.playerId} players={players} />
              ))}
              {picks.map((p) => (
                <Asset key={`${p.season}-${p.round}-${p.originalTeamId}`}>
                  {pickLabel(p, partyId, teams)}
                </Asset>
              ))}
              {budget.map((b) => (
                <Asset key={`${b.fromTeamId}-${b.amount}`}>${b.amount} FAAB</Asset>
              ))}
              {received.length + picks.length + budget.length === 0 && (
                <li className={styles.nothing}>Nothing</li>
              )}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function MoveBody({ transaction: t, teams, players, myTeamId, wrapTeam = noWrap }: Props) {
  const teamId = t.teamIds[0] ?? t.adds[0]?.teamId ?? t.drops[0]?.teamId;
  return (
    <div className={styles.single}>
      {teamId && <Team teamId={teamId} teams={teams} myTeamId={myTeamId} wrapTeam={wrapTeam} />}
      <ul className={styles.moves}>
        {t.adds.map((m) => (
          <Move key={`a-${m.playerId}`} sign="+" playerId={m.playerId} players={players} />
        ))}
        {t.drops.map((m) => (
          <Move key={`d-${m.playerId}`} sign="−" playerId={m.playerId} players={players} />
        ))}
      </ul>
    </div>
  );
}

export function TransactionCard(props: Props) {
  const { transaction: t } = props;
  const failed = t.status === TransactionStatus.Failed;
  const trade = t.type === TransactionType.Trade;
  const classes = [styles.card, failed ? styles.failed : '', trade ? styles.trade : '']
    .filter(Boolean)
    .join(' ');
  return (
    <article className={classes}>
      <header className={styles.meta}>
        <div className={styles.badges}>
          <Badge tone={tones[t.type]}>{labels[t.type]}</Badge>
          {failed && <Badge tone={BadgeTone.Muted}>Failed</Badge>}
          {t.type === TransactionType.Waiver && t.bid !== null && (
            <span className={styles.bid}>${t.bid}</span>
          )}
        </div>
        <time className={styles.time} dateTime={new Date(t.createdAt).toISOString()}>
          {formatTime.format(t.createdAt)}
        </time>
      </header>
      <div className={styles.body}>
        {trade ? <TradeBody {...props} /> : <MoveBody {...props} />}
        {failed && t.note && <p className={styles.note}>{t.note}</p>}
      </div>
    </article>
  );
}
