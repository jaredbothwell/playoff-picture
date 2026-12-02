import type { BracketMatchView, BracketSide } from '../../../analytics/bracket';
import type { DisplayTeam } from '../../../ui/names';
import { TeamCell } from '../../../ui/TeamCell';
import { TeamCellLayout } from '../../../ui/teamCellLayout';
import text from '../../../ui/text.module.css';
import { noMatchupLink, noWrap, type MatchupLink, type WrapTeam } from '../../../ui/wrapTeam';
import styles from './MatchBox.module.css';

interface Props {
  readonly match: BracketMatchView;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam?: WrapTeam;
  readonly matchupLink?: MatchupLink;
}

function Row({
  side,
  won,
  teams,
  myTeamId,
  wrapTeam,
}: {
  readonly side: BracketSide;
  readonly won: boolean;
  readonly teams: Props['teams'];
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}) {
  if (side.kind === 'pending') {
    return (
      <div className={`${styles.row} ${styles.pending}`}>
        <span>{side.label}</span>
      </div>
    );
  }
  return (
    <div className={`${styles.row}${won ? ` ${styles.won}` : ''}`}>
      {wrapTeam(
        side.teamId,
        <TeamCell
          team={teams.get(side.teamId)}
          size={22}
          layout={TeamCellLayout.Wide}
          mine={side.teamId === myTeamId}
        />,
      )}
      <span className={styles.score}>{side.points === null ? '–' : side.points.toFixed(2)}</span>
    </div>
  );
}

export function MatchBox({
  match,
  teams,
  myTeamId,
  wrapTeam = noWrap,
  matchupLink = noMatchupLink,
}: Props) {
  const mine = match.sides.some((s) => s.kind === 'team' && s.teamId === myTeamId);
  return (
    <article className={`${styles.box}${mine ? ` ${styles.mine}` : ''}`}>
      {match.gameId &&
        matchupLink(match.gameId, <span className={text.srOnly}>Open matchup</span>, styles.hit)}
      {match.title && <div className={styles.title}>{match.title}</div>}
      {match.sides.map((side, i) => (
        <Row
          key={i}
          side={side}
          won={side.kind === 'team' && side.teamId === match.winnerId}
          teams={teams}
          myTeamId={myTeamId}
          wrapTeam={wrapTeam}
        />
      ))}
    </article>
  );
}
