import type { ReactNode } from 'react';
import type { TeamStanding } from '../analytics/matchupContext';
import type { ScoredGame } from '../analytics/scoreboard';
import { ordinal, pct } from './format';
import styles from './MatchupCard.module.css';
import type { DisplayTeam } from './names';
import { TeamCell } from './TeamCell';
import { TeamCellLayout } from './teamCellLayout';
import text from './text.module.css';
import { noMatchupLink, noWrap, type MatchupLink, type WrapTeam } from './wrapTeam';

interface Props {
  readonly game: ScoredGame;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
  readonly matchupLink?: MatchupLink;
  readonly standing?: ReadonlyMap<string, TeamStanding> | undefined;
  readonly homeWinProbability?: number | null | undefined;
  readonly live?: boolean;
}

const score = (points: number) => points.toFixed(2);

export function MatchupList({ children }: { readonly children: ReactNode }) {
  return <div className={styles.list}>{children}</div>;
}

function middle(game: ScoredGame, homeWinProbability: number | null, live: boolean): ReactNode {
  const { homePoints, awayPoints } = game;
  if (homePoints !== null && awayPoints !== null) {
    if (live) return <span className={styles.note}>Live</span>;
    if (game.winner === 'tie') return <span className={styles.note}>Tie</span>;
    return (
      <span className={styles.note}>Won by {Math.abs(homePoints - awayPoints).toFixed(2)}</span>
    );
  }
  if (homeWinProbability === null) return null;
  return (
    <div
      className={styles.bar}
      role="img"
      aria-label={`Home ${pct(homeWinProbability)} to win, away ${pct(1 - homeWinProbability)}`}
    >
      <div className={styles.fill} style={{ width: `${homeWinProbability * 100}%` }} />
    </div>
  );
}

export function MatchupCard({
  game,
  teams,
  myTeamId,
  wrapTeam = noWrap,
  matchupLink = noMatchupLink,
  standing,
  homeWinProbability = null,
  live = false,
}: Props) {
  const involvesMe = myTeamId !== null && (game.home === myTeamId || game.away === myTeamId);
  const homeWon = game.winner === game.home;
  const awayWon = game.winner === game.away;
  const hasScores = game.homePoints !== null && game.awayPoints !== null;
  const favorite =
    homeWinProbability === null ? null : homeWinProbability >= 0.5 ? game.home : game.away;

  const side = (teamId: string, mirror: boolean) => {
    const info = standing?.get(teamId);
    return (
      <>
        {wrapTeam(
          teamId,
          <TeamCell
            team={teams.get(teamId)}
            layout={TeamCellLayout.Wide}
            mine={teamId === myTeamId}
            mirror={mirror}
          />,
        )}
        {info && (
          <span className={styles.sub}>
            {info.record} · {ordinal(info.rank)}
          </span>
        )}
      </>
    );
  };

  const value = (points: number | null, chance: number | null, emphasize: boolean, cls: string) => {
    const content = points !== null ? score(points) : chance !== null ? pct(chance) : null;
    return content === null ? null : (
      <span className={`${styles.value} ${cls}${emphasize ? ` ${styles.won}` : ''}`}>
        {content}
      </span>
    );
  };

  return (
    <article className={`${styles.row}${involvesMe ? ` ${styles.mine}` : ''}`}>
      {matchupLink(game.id, <span className={text.srOnly}>Open matchup</span>, styles.hit)}
      <div className={`${styles.team} ${styles.home}${homeWon ? ` ${styles.won}` : ''}`}>
        {side(game.home, false)}
      </div>
      {value(
        game.homePoints,
        homeWinProbability,
        hasScores ? homeWon : favorite === game.home,
        styles.homeValue ?? '',
      )}
      <div className={styles.middle}>{middle(game, homeWinProbability, live)}</div>
      {value(
        game.awayPoints,
        homeWinProbability === null ? null : 1 - homeWinProbability,
        hasScores ? awayWon : favorite === game.away,
        styles.awayValue ?? '',
      )}
      <div className={`${styles.team} ${styles.away}${awayWon ? ` ${styles.won}` : ''}`}>
        {side(game.away, true)}
      </div>
    </article>
  );
}
