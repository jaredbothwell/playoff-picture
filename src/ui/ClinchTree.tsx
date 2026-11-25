import type { Game, Team } from '../domain/league';
import type { Outcome } from '../domain/scenario';
import { ClinchStatus, type ClinchNode } from '../solver/types';
import { outcomeText, pct } from './format';

interface Props {
  readonly node: ClinchNode;
  readonly teams: ReadonlyMap<string, Team>;
  readonly games: ReadonlyMap<string, Game>;
}

interface Requirement {
  readonly gameId: string;
  readonly outcomes: readonly Outcome[];
}

function isOut(node: ClinchNode): boolean {
  return node.kind === 'leaf' && node.status === ClinchStatus.Out;
}

function peelRequirements(start: ClinchNode): { requirements: Requirement[]; rest: ClinchNode } {
  const requirements: Requirement[] = [];
  let node = start;
  while (node.kind === 'split') {
    const live = node.branches.filter((b) => !isOut(b.node));
    if (live.length !== 1 || node.branches.length < 2) break;
    requirements.push({ gameId: node.gameId, outcomes: live[0].outcomes });
    node = live[0].node;
  }
  return { requirements, rest: node };
}

const leafText: Readonly<Record<ClinchStatus, string>> = {
  [ClinchStatus.In]: 'In the playoffs',
  [ClinchStatus.Out]: 'Eliminated',
  [ClinchStatus.Points]: 'Comes down to the points-for tiebreak',
  [ClinchStatus.Mixed]: 'Depends on further results',
};

function Leaf({ node }: { readonly node: Extract<ClinchNode, { kind: 'leaf' }> }) {
  return (
    <span className={`clinch-leaf leaf-${node.status}`}>
      {leafText[node.status]}
      {node.status === ClinchStatus.Mixed && ` (${pct(node.inShare)} in)`}
    </span>
  );
}

function Describe({
  props,
  gameId,
  outcomes,
}: {
  readonly props: Props;
  readonly gameId: string;
  readonly outcomes: readonly Outcome[];
}) {
  const game = props.games.get(gameId);
  if (!game) return <>{gameId}</>;
  return (
    <>
      <span className="muted">Wk {game.week}</span>{' '}
      {outcomes.map((o) => outcomeText(props.teams, game, o)).join(' or ')}
    </>
  );
}

function NodeView({ node, props }: { readonly node: ClinchNode; readonly props: Props }) {
  const { requirements, rest } = peelRequirements(node);
  return (
    <div className="clinch-node">
      {requirements.length > 0 && (
        <div className="requirements">
          <span className="req-label">Needs all of</span>
          <ul>
            {requirements.map((r) => (
              <li key={r.gameId}>
                <Describe props={props} gameId={r.gameId} outcomes={r.outcomes} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {rest.kind === 'leaf' ? (
        <div className="then">
          {requirements.length > 0 && <span className="req-label">Then</span>}
          <Leaf node={rest} />
        </div>
      ) : (
        <ul className="branches">
          {rest.branches.map((b) => (
            <li key={b.outcomes.join('|')}>
              <div className="branch-head">
                If <Describe props={props} gameId={rest.gameId} outcomes={b.outcomes} />
                <span className="share">{pct(b.node.share)} of scenarios</span>
              </div>
              {b.node.kind === 'leaf' ? (
                <div className="then">
                  <Leaf node={b.node} />
                </div>
              ) : (
                <NodeView node={b.node} props={props} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ClinchTree(props: Props) {
  return <NodeView node={props.node} props={props} />;
}
