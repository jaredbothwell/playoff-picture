import { getRouteApi } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { allTimeHeadToHead, buildHistory } from '../../analytics/history';
import { useSeason } from '../../shell/useSeason';
import { useShell } from '../../shell/store';
import { useTeamLink } from '../../shell/useTeamLink';
import { CheckField } from '../../ui/Field';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import { Stat, StatGrid } from '../../ui/StatGrid';
import text from '../../ui/text.module.css';
import type { WrapTeam } from '../../ui/wrapTeam';
import { AllTimeH2H } from './AllTimeH2H';
import { ManagerTable } from './ManagerTable';
import { ownerTeams } from './owners';
import { RecordsGrid } from './RecordsGrid';
import { SeasonTable } from './SeasonTable';

const route = getRouteApi('/$leagueId/$season/history');

export function HistoryPage() {
  const { leagues } = route.useLoaderData();
  const { league, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const nameMode = useShell((s) => s.nameMode);
  const [playoffs, setPlayoffs] = useState(false);

  const history = useMemo(() => buildHistory(leagues), [leagues]);
  const owners = useMemo(() => ownerTeams(history.managers, nameMode), [history, nameMode]);
  const h2h = useMemo(() => allTimeHeadToHead(leagues, playoffs), [leagues, playoffs]);
  const order = useMemo(
    () =>
      history.managers
        .slice()
        .sort((a, b) => b.winPct - a.winPct)
        .map((m) => m.key),
    [history],
  );
  const hasPostseason = leagues.some((l) => l.postseasonGames.length > 0);

  const myOwnerKey = league.teams.find((t) => t.id === myTeamId)?.ownerId ?? null;
  const currentTeam = useMemo(
    () => new Map(league.teams.flatMap((t) => (t.ownerId ? [[t.ownerId, t.id] as const] : []))),
    [league],
  );
  const wrapOwner: WrapTeam = (key, node) => {
    const teamId = currentTeam.get(key);
    return teamId ? wrapTeam(teamId, node) : node;
  };

  const seasons = history.seasons;
  const reigning = seasons.find((s) => s.complete && s.champion)?.champion ?? null;
  const dynasty = history.managers[0];
  const bestPct = history.managers
    .filter((m) => m.seasons.length >= Math.min(2, seasons.length))
    .reduce((best, m) => (m.winPct > (best?.winPct ?? -1) ? m : best), history.managers[0]);
  const high = history.records.highScore;
  const name = (key: string) => owners.get(key)?.name ?? key;
  const years = seasons.map((s) => s.season);
  const first = years.at(-1);
  const last = years.at(0);

  if (seasons.length === 0) {
    return (
      <Page title="History">
        <p className={`${text.muted} ${text.empty}`}>No past seasons found for this league.</p>
      </Page>
    );
  }

  return (
    <Page title="History" hint={first === last ? first : `${first}–${last}`}>
      <Section title="League at a glance">
        <StatGrid>
          <Stat label="Seasons" value={String(seasons.length)} />
          <Stat label="Managers" value={String(history.managers.length)} />
          {reigning && (
            <Stat
              label="Reigning champion"
              value={name(reigning.ownerKey)}
              detail={reigning.teamName}
            />
          )}
          {dynasty && dynasty.titles > 0 && (
            <Stat
              label="Most titles"
              value={name(dynasty.key)}
              detail={`${dynasty.titles} ${dynasty.titles === 1 ? 'title' : 'titles'}`}
            />
          )}
          {bestPct && (
            <Stat
              label="Best win %"
              value={name(bestPct.key)}
              detail={`${(bestPct.winPct * 100).toFixed(1)}% over ${bestPct.games} games`}
            />
          )}
          {high && (
            <Stat
              label="High score"
              value={high.value.toFixed(2)}
              detail={`${name(high.ownerKey)} · ${high.season}`}
            />
          )}
        </StatGrid>
      </Section>
      <Section title="Season by season">
        <SeasonTable
          seasons={seasons}
          owners={owners}
          myOwnerKey={myOwnerKey}
          wrapOwner={wrapOwner}
        />
      </Section>
      <Section title="All-time standings">
        <ManagerTable
          managers={history.managers}
          owners={owners}
          myOwnerKey={myOwnerKey}
          wrapOwner={wrapOwner}
        />
      </Section>
      <Section title="Records">
        <RecordsGrid
          records={history.records}
          owners={owners}
          myOwnerKey={myOwnerKey}
          wrapOwner={wrapOwner}
        />
      </Section>
      <Section
        title="All-time head to head"
        actions={
          hasPostseason ? (
            <CheckField checked={playoffs} onChange={setPlayoffs}>
              Include playoffs
            </CheckField>
          ) : undefined
        }
      >
        <AllTimeH2H
          order={order}
          owners={owners}
          records={h2h}
          myOwnerKey={myOwnerKey}
          wrapOwner={wrapOwner}
        />
      </Section>
    </Page>
  );
}
