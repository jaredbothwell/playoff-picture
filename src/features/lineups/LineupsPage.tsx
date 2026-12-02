import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { lineupReport } from '../../analytics/lineups';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { Dropdown } from '../../ui/Dropdown';
import { FieldGroup } from '../../ui/Field';
import { Page } from '../../ui/Page';
import { Section, SectionBody } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { EfficiencyTable } from './EfficiencyTable';
import { LineupViewer } from './LineupViewer';
import styles from './LineupsPage.module.css';
import { Misses } from './Misses';

const route = getRouteApi('/$leagueId/$season/lineups');

export function LineupsPage() {
  const { league, teams, myTeamId, focusTeamId, setFocus } = useSeason();
  const players = route.useLoaderData();
  const { week: requested } = route.useSearch();
  const navigate = route.useNavigate();
  const wrapTeam = useTeamLink();
  const report = useMemo(() => lineupReport(league, players), [league, players]);
  const weeks = useMemo(
    () => [...new Set(report.weeks.map((w) => w.week))].sort((a, b) => a - b),
    [report],
  );
  const week =
    requested !== undefined && weeks.includes(requested) ? requested : weeks[weeks.length - 1];
  const teamOptions = [...teams.values()].map((t) => ({ value: t.id, label: t.name }));
  const weekOptions = weeks.map((w) => ({ value: w, label: `Week ${w}` }));
  const stats = report.weeks.find((w) => w.week === week && w.teamId === focusTeamId) ?? null;

  if (players === null) {
    return (
      <Page title="Lineups">
        <SectionBody>
          <div className={`${text.muted} ${styles.notice}`}>
            <p>Player positions couldn't be loaded, so lineup efficiency can't be calculated.</p>
            <p>
              They come from this app's <code>/api/players</code> endpoint. If you're running the
              dev server, restart it so the Worker route is picked up.
            </p>
          </div>
        </SectionBody>
      </Page>
    );
  }
  if (report.slots.length === 0 || weeks.length === 0) {
    return (
      <Page title="Lineups">
        <SectionBody>
          <p className={`${text.muted} ${text.empty}`}>
            No lineup data yet. Weekly lineups appear once games have been scored.
          </p>
        </SectionBody>
      </Page>
    );
  }

  return (
    <Page title="Lineups">
      <Section title="Manager efficiency">
        <EfficiencyTable
          teams={report.teams}
          names={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      </Section>
      <Section title="Biggest lineup misses">
        <Misses
          weeks={report.weeks}
          names={teams}
          players={players}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      </Section>
      <Section title="Lineup viewer">
        <div className={styles.controls}>
          <FieldGroup label="Team">
            <Dropdown
              label="Team"
              value={focusTeamId ?? ''}
              options={teamOptions}
              onChange={setFocus}
            />
          </FieldGroup>
          <FieldGroup label="Week">
            <Dropdown
              label="Week"
              value={week ?? 0}
              options={weekOptions}
              onChange={(next) =>
                void navigate({ search: (prev) => ({ ...prev, week: next }), replace: true })
              }
            />
          </FieldGroup>
        </div>
        <LineupViewer stats={stats} slots={report.slots} players={players} />
      </Section>
    </Page>
  );
}
