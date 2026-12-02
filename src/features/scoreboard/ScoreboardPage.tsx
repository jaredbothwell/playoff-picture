import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';
import { matchupContext } from '../../analytics/matchupContext';
import { weekRecap, weeksWithGames } from '../../analytics/scoreboard';
import { withLiveWeek } from '../../domain/league';
import { useSeason } from '../../shell/useSeason';
import { MatchupCard, MatchupList } from '../../ui/MatchupCard';
import { useMatchupLink } from '../../shell/useMatchupLink';
import { useTeamLink } from '../../shell/useTeamLink';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import text from '../../ui/text.module.css';
import { WeekPicker } from './WeekPicker';
import { Highlights, WeekRanking } from './WeekRecap';

const route = getRouteApi('/$leagueId/$season/scoreboard');

export function ScoreboardPage() {
  const { league, source, liveScores, teams, myTeamId } = useSeason();
  const { week: requested } = route.useSearch();
  const navigate = route.useNavigate();
  const wrapTeam = useTeamLink();
  const matchupLink = useMatchupLink();

  const games = useMemo(() => {
    const view = source.liveWeek ? withLiveWeek(source) : league;
    return [...view.games, ...view.postseasonGames];
  }, [source, league]);
  const weeks = useMemo(() => weeksWithGames(games), [games]);
  const current = source.liveWeek?.week ?? league.lastFinalWeek;
  const fallback = weeks.includes(current) ? current : (weeks[0] ?? league.firstWeek);
  const week = requested !== undefined && weeks.includes(requested) ? requested : fallback;
  const recap = useMemo(() => weekRecap(games, week), [games, week]);
  const context = useMemo(() => matchupContext(league), [league]);
  const live = source.liveWeek?.week === week && !liveScores;

  return (
    <Page>
      <Section
        title="Scoreboard"
        hint={live ? 'Live' : undefined}
        actions={
          <WeekPicker
            weeks={weeks}
            week={week}
            lastRegularWeek={league.lastRegularWeek}
            onChange={(next) =>
              void navigate({ search: (prev) => ({ ...prev, week: next }), replace: true })
            }
          />
        }
      >
        {recap.games.length === 0 ? (
          <p className={`${text.muted} ${text.empty}`}>No games this week.</p>
        ) : (
          <MatchupList>
            {recap.games.map((game) => (
              <MatchupCard
                key={game.id}
                game={game}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={wrapTeam}
                matchupLink={matchupLink}
                standing={game.homePoints === null ? context.standing : undefined}
                homeWinProbability={context.homeWinProbability.get(game.id)}
                live={live}
              />
            ))}
          </MatchupList>
        )}
      </Section>
      <Section title="Week highlights">
        <Highlights recap={recap} teams={teams} />
      </Section>
      <Section title="Week ranking">
        <WeekRanking
          recap={recap}
          teams={teams}
          myTeamId={myTeamId}
          medianGame={league.medianGame}
          wrapTeam={wrapTeam}
        />
      </Section>
    </Page>
  );
}
