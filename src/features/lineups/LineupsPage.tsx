import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { lineupReport } from '../../analytics/lineups';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { Field } from '../../ui/Field';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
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
  const stats = report.weeks.find((w) => w.week === week && w.teamId === focusTeamId) ?? null;

  if (players === null) {
    return (
      <Page>
        <Section title="Lineups">
          <div className={`${text.muted} ${styles.notice}`}>
            <p>Player positions couldn't be loaded, so lineup efficiency can't be calculated.</p>
            <p>
              They come from this app's <code>/api/players</code> endpoint. If you're running the
              dev server, restart it so the Worker route is picked up.
            </p>
          </div>
        </Section>
      </Page>
    );
  }
  if (report.slots.length === 0 || weeks.length === 0) {
    return (
      <Page>
        <Section title="Lineups">
          <p className={`${text.muted} ${text.empty}`}>
            No lineup data yet. Weekly lineups appear once games have been scored.
          </p>
        </Section>
      </Page>
    );
  }

  return (
    <Page>
      <Section
        title="Manager efficiency"
        hint={`Points scored as a share of the best lineup that was on the roster (${report.slots.join(', ')}). IR players are counted, so treat it as a ceiling.`}
      >
        <EfficiencyTable
          teams={report.teams}
          names={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      </Section>
      <Section title="Biggest lineup misses" hint="Weeks with the most points left on the bench.">
        <Misses
          weeks={report.weeks}
          names={teams}
          players={players}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      </Section>
      <Section
        title="Lineup viewer"
        hint="Red starters would not be in the best lineup; green players should have started."
      >
        <div className={styles.controls}>
          <Field label="Team">
            <select value={focusTeamId ?? ''} onChange={(e) => setFocus(e.target.value)}>
              {[...teams.values()].map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Week">
            <select
              value={week ?? ''}
              onChange={(e) =>
                void navigate({
                  search: (prev) => ({ ...prev, week: Number(e.target.value) }),
                  replace: true,
                })
              }
            >
              {weeks.map((w) => (
                <option key={w} value={w}>
                  Week {w}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <LineupViewer stats={stats} slots={report.slots} players={players} />
      </Section>
    </Page>
  );
}
