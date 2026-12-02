import { getRouteApi } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import {
  filterTransactions,
  groupByWeek,
  noFilters,
  teamActivity,
  typeCounts,
  type TransactionFilters,
} from '../../analytics/transactions';
import { TransactionType } from '../../domain/transactions';
import type { PlayerDirectory } from '../../domain/player';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { CheckField } from '../../ui/Field';
import { Dropdown } from '../../ui/Dropdown';
import { Page } from '../../ui/Page';
import { Section, SectionBody } from '../../ui/Section';
import { Segmented } from '../../ui/Segmented';
import { Stat, StatGrid } from '../../ui/StatGrid';
import text from '../../ui/text.module.css';
import { TeamActivity } from './TeamActivity';
import { TransactionCard } from './TransactionCard';
import styles from './TransactionsPage.module.css';

const route = getRouteApi('/$leagueId/$season/transactions');
const noPlayers: PlayerDirectory = new Map();

const ALL = 'all';
type TypeFilter = typeof ALL | TransactionType;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function TransactionsPage() {
  const { transactions, players } = route.useLoaderData();
  const { league, teams, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const [filters, setFilters] = useState<TransactionFilters>(noFilters);

  const counts = useMemo(() => typeCounts(transactions, false), [transactions]);
  const total = counts.trade + counts.waiver + counts.freeAgent + counts.commissioner;
  const visible = useMemo(
    () => filterTransactions(transactions, filters, players),
    [transactions, filters, players],
  );
  const groups = useMemo(() => groupByWeek(visible), [visible]);
  const activity = useMemo(
    () =>
      teamActivity(
        transactions,
        league.teams.map((t) => t.id),
      ),
    [transactions, league],
  );
  const faab = activity.reduce((sum, r) => sum + r.spent, 0);
  const busiest = activity[0];
  const failedCount = transactions.length - total;

  const typeOptions: readonly { value: TypeFilter; label: string }[] = [
    { value: ALL, label: 'All' },
    { value: TransactionType.Trade, label: `Trades ${counts.trade}` },
    { value: TransactionType.Waiver, label: `Waivers ${counts.waiver}` },
    { value: TransactionType.FreeAgent, label: `Free agents ${counts.freeAgent}` },
  ];
  const teamOptions = [
    { value: ALL, label: 'All teams' },
    ...[...teams.values()].map((t) => ({ value: t.id, label: t.name })),
  ];

  if (transactions.length === 0) {
    return (
      <Page title="Transactions">
        <p className={`${text.muted} ${text.empty}`}>No transactions yet this season.</p>
      </Page>
    );
  }

  return (
    <Page title="Transactions" hint={`${plural(total, 'move')} this season`}>
      <SectionBody>
        <StatGrid>
          <Stat label="Trades" value={String(counts.trade)} />
          <Stat label="Waiver claims" value={String(counts.waiver)} />
          <Stat label="Free agent pickups" value={String(counts.freeAgent)} />
          {faab > 0 && <Stat label="FAAB spent" value={`$${faab}`} />}
          {busiest && (
            <Stat
              label="Most active"
              value={teams.get(busiest.teamId)?.name ?? busiest.teamId}
              detail={plural(busiest.adds + busiest.trades, 'move')}
            />
          )}
        </StatGrid>
      </SectionBody>
      <Section title="Activity" hint={`${visible.length} of ${total}`}>
        <div className={styles.toolbar}>
          <Segmented
            label="Transaction type"
            options={typeOptions}
            value={filters.type ?? ALL}
            onChange={(value) => setFilters({ ...filters, type: value === ALL ? null : value })}
          />
          <div className={styles.team}>
            <Dropdown
              label="Team"
              value={filters.teamId ?? ALL}
              options={teamOptions}
              onChange={(value) => setFilters({ ...filters, teamId: value === ALL ? null : value })}
            />
          </div>
          <input
            type="search"
            className={styles.search}
            placeholder="Search players"
            aria-label="Search players"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          />
          {failedCount > 0 && (
            <CheckField
              checked={filters.includeFailed}
              onChange={(includeFailed) => setFilters({ ...filters, includeFailed })}
            >
              Show {failedCount} failed
            </CheckField>
          )}
        </div>
        {groups.length === 0 ? (
          <p className={`${text.muted} ${text.empty}`}>No transactions match these filters.</p>
        ) : (
          groups.map((group) => (
            <div key={group.week}>
              <div className={styles.week}>
                <h3>Week {group.week}</h3>
                <span>{plural(group.items.length, 'move')}</span>
              </div>
              <div className={styles.feed}>
                {group.items.map((t) => (
                  <TransactionCard
                    key={t.id}
                    transaction={t}
                    teams={teams}
                    players={players ?? noPlayers}
                    myTeamId={myTeamId}
                    wrapTeam={wrapTeam}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </Section>
      <Section title="Team activity">
        <TeamActivity
          rows={activity}
          teams={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
          showFaab={faab > 0}
        />
      </Section>
    </Page>
  );
}
