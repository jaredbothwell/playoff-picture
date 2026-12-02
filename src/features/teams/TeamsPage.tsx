import { useMemo } from 'react';
import { standings } from '../../analytics/standings';
import { TeamCard } from '../../shell/TeamLink';
import { useSeason } from '../../shell/useSeason';
import { Page } from '../../ui/Page';
import { SectionBody } from '../../ui/Section';
import { TeamAvatar } from '../../ui/TeamAvatar';
import styles from './TeamsPage.module.css';

export function TeamsPage() {
  const { league, teams, myTeamId } = useSeason();
  const rows = useMemo(() => standings(league), [league]);
  return (
    <Page title="Teams">
      <SectionBody>
        <div className={styles.grid}>
          {rows.map((r) => {
            const team = teams.get(r.teamId);
            return (
              <TeamCard key={r.teamId} teamId={r.teamId}>
                <div className={`${styles.card}${r.teamId === myTeamId ? ` ${styles.mine}` : ''}`}>
                  <TeamAvatar team={team} size={40} />
                  <div className={styles.text}>
                    <span className={styles.name}>{team?.name}</span>
                    <span className={styles.meta}>
                      {r.wins}-{r.losses}
                      {r.ties > 0 ? `-${r.ties}` : ''} · {r.pointsFor.toFixed(0)} PF ·{' '}
                      {team?.altName}
                    </span>
                  </div>
                  <span className={styles.rank}>{r.rank}</span>
                </div>
              </TeamCard>
            );
          })}
        </div>
      </SectionBody>
    </Page>
  );
}
