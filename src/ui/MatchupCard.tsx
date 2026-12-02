import type { ReactNode } from 'react';
import type { ScoredGame } from '../analytics/scoreboard';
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
}

const score = (points: number | null) => (points === null ? '–' : points.toFixed(2));

function footer(game: ScoredGame): string {
  if (game.homePoints === null || game.awayPoints === null) return 'Upcoming';
  if (game.winner === 'tie') return 'Tie';
  return `Won by ${Math.abs(game.homePoints - game.awayPoints).toFixed(2)}`;
}

export function MatchupList({ children }: { readonly children: ReactNode }) {
  return <div className={styles.list}>{children}</div>;
}

export function MatchupCard({
  game,
  teams,
  myTeamId,
  wrapTeam = noWrap,
  matchupLink = noMatchupLink,
}: Props) {
  const involvesMe = myTeamId !== null && (game.home === myTeamId || game.away === myTeamId);
  const side = (teamId: string, mirror = false) =>
    wrapTeam(
      teamId,
      <TeamCell
        team={teams.get(teamId)}
        layout={TeamCellLayout.Wide}
        mine={teamId === myTeamId}
        mirror={mirror}
      />,
    );
  const homeWon = game.winner === game.home;
  const awayWon = game.winner === game.away;
  return (
    <article className={`${styles.row}${involvesMe ? ` ${styles.mine}` : ''}`}>
      {matchupLink(game.id, <span className={text.srOnly}>Open matchup</span>, styles.hit)}
      <div className={`${styles.home}${homeWon ? ` ${styles.won}` : ''}`}>{side(game.home)}</div>
      <span className={`${styles.score} ${styles.homeScore}${homeWon ? ` ${styles.won}` : ''}`}>
        {score(game.homePoints)}
      </span>
      <span className={styles.dash}>–</span>
      <span className={`${styles.score} ${styles.awayScore}${awayWon ? ` ${styles.won}` : ''}`}>
        {score(game.awayPoints)}
      </span>
      <div className={`${styles.away}${awayWon ? ` ${styles.won}` : ''}`}>
        {side(game.away, true)}
      </div>
      <span className={styles.foot}>{footer(game)}</span>
    </article>
  );
}
