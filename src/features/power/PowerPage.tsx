import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { POWER_METHODS, PowerMethod, powerRankings } from '../../analytics/power';
import { standings } from '../../analytics/standings';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { Field } from '../../ui/Field';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import styles from './PowerPage.module.css';
import { PowerTable } from './PowerTable';

const route = getRouteApi('/$leagueId/$season/power');

export function PowerPage() {
  const { league, teams, myTeamId } = useSeason();
  const { method: requested } = route.useSearch();
  const navigate = route.useNavigate();
  const wrapTeam = useTeamLink();
  const method = requested ?? PowerMethod.Blend;
  const info = POWER_METHODS[method];
  const result = useMemo(() => powerRankings(league, method), [league, method]);
  const records = useMemo(() => new Map(standings(league).map((r) => [r.teamId, r])), [league]);
  const started = league.lastFinalWeek >= league.firstWeek;

  return (
    <Page>
      <Section
        title="Power rankings"
        hint={
          started
            ? `After week ${league.lastFinalWeek}. Movement is versus the week before.`
            : 'Rankings start once a week has been played.'
        }
        actions={
          <div className={styles.picker}>
            <Field label="Method">
              <select
                value={method}
                onChange={(e) => {
                  const next = Object.values(PowerMethod).find((m) => m === e.target.value);
                  if (next)
                    void navigate({ search: (prev) => ({ ...prev, method: next }), replace: true });
                }}
              >
                {Object.values(PowerMethod).map((m) => (
                  <option key={m} value={m}>
                    {POWER_METHODS[m].label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        }
      >
        <div className={styles.about}>
          <span>{info.summary}</span>
          {result.note && <span className={styles.note}>{result.note}</span>}
        </div>
        {started ? (
          <PowerTable
            rows={result.rows}
            method={info}
            records={records}
            teams={teams}
            myTeamId={myTeamId}
            wrapTeam={wrapTeam}
          />
        ) : (
          <p className={`${text.muted} ${text.empty}`}>No games played yet.</p>
        )}
        <details className={styles.method}>
          <summary>How the {info.label} rating works</summary>
          <ul>
            {info.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </details>
      </Section>
    </Page>
  );
}
