import { getRouteApi, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { findMatchup, MatchupStatus } from '../../analytics/matchup';
import { maxPossible, startingSlots } from '../../analytics/lineups';
import type { PlayerDirectory } from '../../domain/player';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { MatchupHeader } from './MatchupHeader';
import styles from './MatchupPage.module.css';
import { TeamLineup } from './TeamLineup';

const route = getRouteApi('/$leagueId/$season/matchups/$gameId');
const noPlayers: PlayerDirectory = new Map();

export function MatchupPage() {
  const { leagueId, season, gameId } = route.useParams();
  const loaded = route.useLoaderData();
  const { league, teams, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const detail = useMemo(() => findMatchup(league, gameId), [league, gameId]);
  const slots = useMemo(() => startingSlots(league.rosterPositions), [league]);
  const maxPoints = useMemo(() => {
    const final = detail?.status === MatchupStatus.Final && loaded !== null && slots.length > 0;
    const of = (lineup: NonNullable<typeof detail>['home']) =>
      final && lineup ? maxPossible(slots, lineup, loaded) : null;
    return { home: of(detail?.home ?? null), away: of(detail?.away ?? null) };
  }, [detail, loaded, slots]);

  if (!detail) {
    return (
      <Page>
        <p className={`${text.muted} ${text.empty}`}>That matchup isn't in this season.</p>
      </Page>
    );
  }
  const { game } = detail;
  const title = detail.postseason ? `Playoffs · Week ${game.week}` : `Week ${game.week}`;
  const label =
    detail.status === MatchupStatus.Final
      ? 'Final. Red starters would not be in the best lineup; green players should have started.'
      : detail.status === MatchupStatus.Live
        ? 'Live'
        : 'Upcoming. Showing each team’s current starters.';
  const side = (teamId: string, lineup: typeof detail.home, current: boolean, mirror = false) => (
    <TeamLineup
      teamId={teamId}
      mirror={mirror}
      lineup={lineup}
      current={current}
      slots={slots}
      players={loaded ?? noPlayers}
      playersAvailable={loaded !== null}
      final={detail.status === MatchupStatus.Final}
      teams={teams}
    />
  );

  return (
    <Page>
      <Section
        title={title}
        hint={label}
        actions={
          <Link
            className={styles.back}
            to="/$leagueId/$season/scoreboard"
            params={{ leagueId, season }}
            search={{ week: game.week }}
          >
            ‹ Scoreboard
          </Link>
        }
      >
        <MatchupHeader
          detail={detail}
          teams={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
          maxPoints={maxPoints}
        />
        <div className={styles.columns}>
          {side(game.home, detail.home, detail.homeCurrent)}
          {side(game.away, detail.away, detail.awayCurrent, true)}
        </div>
      </Section>
    </Page>
  );
}
