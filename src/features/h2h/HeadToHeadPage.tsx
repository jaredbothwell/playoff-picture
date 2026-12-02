import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { headToHead } from '../../analytics/headToHead';
import { standings } from '../../analytics/standings';
import { useSeason } from '../../shell/useSeason';
import { useMatchupLink } from '../../shell/useMatchupLink';
import { useTeamLink } from '../../shell/useTeamLink';
import { Page } from '../../ui/Page';
import { Section, SectionBody } from '../../ui/Section';
import { H2HMatrix } from './H2HMatrix';
import styles from './HeadToHeadPage.module.css';
import { PairGames } from './PairGames';

const route = getRouteApi('/$leagueId/$season/h2h');

export function HeadToHeadPage() {
  const { league, teams, myTeamId } = useSeason();
  const { a, b, playoffs } = route.useSearch();
  const navigate = route.useNavigate();
  const wrapTeam = useTeamLink();
  const matchupLink = useMatchupLink();
  const includePlayoffs = playoffs === true && league.postseasonGames.length > 0;
  const records = useMemo(() => headToHead(league, includePlayoffs), [league, includePlayoffs]);
  const order = useMemo(() => standings(league).map((r) => r.teamId), [league]);
  const [first, second] = order;
  const chosen = a && b && teams.has(a) && teams.has(b) ? { a, b } : null;
  const selected = chosen ?? (first && second ? { a: first, b: second } : null);

  return (
    <Page
      title="Head to head"
      actions={
        league.postseasonGames.length > 0 ? (
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={includePlayoffs}
              onChange={(e) =>
                void navigate({
                  search: (prev) => ({ ...prev, playoffs: e.target.checked ? true : undefined }),
                  replace: true,
                })
              }
            />
            Include playoffs
          </label>
        ) : undefined
      }
    >
      <SectionBody>
        <H2HMatrix
          order={order}
          teams={teams}
          records={records}
          myTeamId={myTeamId}
          selected={selected}
          onSelect={(x, y) =>
            void navigate({ search: (prev) => ({ ...prev, a: x, b: y }), replace: true })
          }
          wrapTeam={wrapTeam}
        />
      </SectionBody>
      {selected && (
        <Section title="Matchup">
          <PairGames
            a={selected.a}
            b={selected.b}
            records={records}
            teams={teams}
            wrapTeam={wrapTeam}
            matchupLink={matchupLink}
          />
        </Section>
      )}
    </Page>
  );
}
