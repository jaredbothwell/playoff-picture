import { useMemo } from 'react';
import type { BracketRound } from '../../../analytics/bracket';
import { bracketLayout } from '../../../analytics/bracketLayout';
import type { DisplayTeam } from '../../../ui/names';
import { TeamCell } from '../../../ui/TeamCell';
import { TeamCellLayout } from '../../../ui/teamCellLayout';
import type { MatchupLink, WrapTeam } from '../../../ui/wrapTeam';
import styles from './BracketTree.module.css';
import { MatchBox } from './MatchBox';

interface Props {
  readonly rounds: readonly BracketRound[];
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
  readonly matchupLink: MatchupLink;
}

const CARD_WIDTH = 240;
const COLUMN_GAP = 56;
const ROW_HEIGHT = 112;

const left = (column: number) => (column - 1) * (CARD_WIDTH + COLUMN_GAP);

export function BracketTree({ rounds, teams, myTeamId, wrapTeam, matchupLink }: Props) {
  const layout = useMemo(() => bracketLayout(rounds), [rounds]);
  const nodes = new Map(layout.nodes.map((n) => [n.key, n]));
  const width = layout.columns * CARD_WIDTH + (layout.columns - 1) * COLUMN_GAP;
  const height = layout.rows * ROW_HEIGHT;

  return (
    <div className={styles.scroller}>
      <div className={styles.labels} style={{ width, gap: COLUMN_GAP }}>
        {rounds.map((round) => (
          <div key={round.round} className={styles.label} style={{ width: CARD_WIDTH }}>
            {round.label}
          </div>
        ))}
      </div>
      <div className={styles.canvas} style={{ width, height }}>
        <svg className={styles.links} width={width} height={height} aria-hidden>
          {layout.links.map((link) => {
            const from = nodes.get(link.from);
            const to = nodes.get(link.to);
            if (!from || !to) return null;
            const x1 = left(from.column) + CARD_WIDTH;
            const x2 = left(to.column);
            const mid = (x1 + x2) / 2;
            const y1 = from.y * ROW_HEIGHT;
            const y2 = to.y * ROW_HEIGHT;
            return (
              <path
                key={`${link.from}-${link.to}`}
                className={styles.link}
                d={`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`}
              />
            );
          })}
        </svg>
        {layout.nodes.map((node) => (
          <div
            key={node.key}
            className={styles.node}
            style={{ left: left(node.column), top: node.y * ROW_HEIGHT, width: CARD_WIDTH }}
          >
            {node.match ? (
              <MatchBox
                match={node.match}
                teams={teams}
                myTeamId={myTeamId}
                wrapTeam={wrapTeam}
                matchupLink={matchupLink}
              />
            ) : (
              node.teamId && (
                <div
                  className={`${styles.bye}${node.teamId === myTeamId ? ` ${styles.mine}` : ''}`}
                >
                  {wrapTeam(
                    node.teamId,
                    <TeamCell
                      team={teams.get(node.teamId)}
                      size={22}
                      layout={TeamCellLayout.Wide}
                      mine={node.teamId === myTeamId}
                    />,
                  )}
                  <span className={styles.byeLabel}>Bye</span>
                </div>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
