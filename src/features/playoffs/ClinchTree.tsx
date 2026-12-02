import { useState } from 'react';
import type { Game, Team } from '../../domain/league';
import { pct, teamName } from '../../ui/format';
import text from '../../ui/text.module.css';
import { Outcome } from './scenario';
import { ClinchStatus, type ClinchNode } from './solver/types';
import styles from './ClinchTree.module.css';

interface Props {
  readonly node: ClinchNode;
  readonly teamId: string;
  readonly teams: ReadonlyMap<string, Team>;
  readonly games: ReadonlyMap<string, Game>;
}

interface Condition {
  readonly gameId: string;
  readonly outcomes: readonly Outcome[];
}

interface Path {
  readonly status: ClinchStatus;
  readonly share: number;
  readonly inShare: number;
  readonly conditions: readonly Condition[];
}

const PREVIEW = 5;

function collectPaths(node: ClinchNode, conditions: readonly Condition[] = []): Path[] {
  if (node.kind === 'leaf') {
    return [{ status: node.status, share: node.share, inShare: node.inShare, conditions }];
  }
  return node.branches.flatMap((b) =>
    collectPaths(b.node, [...conditions, { gameId: node.gameId, outcomes: b.outcomes }]),
  );
}

const conditionKey = (c: Condition) => `${c.gameId}=${c.outcomes.join('|')}`;

function sharedConditions(paths: readonly Path[]): Set<string> {
  const [first, ...rest] = paths;
  if (!first) return new Set();
  return new Set(
    first.conditions
      .map(conditionKey)
      .filter((key) => rest.every((p) => p.conditions.some((c) => conditionKey(c) === key))),
  );
}

function describe(c: Condition, props: Props): string {
  const game = props.games.get(c.gameId);
  if (!game) return c.gameId;
  const { teams, teamId } = props;
  const involved = game.home === teamId || game.away === teamId;
  const opponent = teamName(teams, game.home === teamId ? game.away : game.home);
  const winner = (o: Outcome) => (o === Outcome.Home ? game.home : game.away);
  const phrase = (o: Outcome): string => {
    if (o === Outcome.Tie) {
      return involved
        ? `tie ${opponent}`
        : `${teamName(teams, game.home)} and ${teamName(teams, game.away)} tie`;
    }
    if (involved) return winner(o) === teamId ? `beat ${opponent}` : `lose to ${opponent}`;
    const loser = o === Outcome.Home ? game.away : game.home;
    return `${teamName(teams, winner(o))} beats ${teamName(teams, loser)}`;
  };
  const text = c.outcomes.map(phrase).join(' or ');
  const sentence = involved ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
  return `Wk ${game.week}: ${sentence}`;
}

function sortedConditions(conditions: readonly Condition[], props: Props): Condition[] {
  const week = (c: Condition) => props.games.get(c.gameId)?.week ?? 0;
  const own = (c: Condition) => {
    const g = props.games.get(c.gameId);
    return g && (g.home === props.teamId || g.away === props.teamId) ? 0 : 1;
  };
  return conditions.slice().sort((a, b) => week(a) - week(b) || own(a) - own(b));
}

function PathGroup({
  title,
  paths,
  exclude,
  props,
}: {
  readonly title: string;
  readonly paths: readonly Path[];
  readonly exclude: ReadonlySet<string>;
  readonly props: Props;
}) {
  const [expanded, setExpanded] = useState(false);
  if (paths.length === 0) return null;
  const sorted = paths.slice().sort((a, b) => b.share - a.share);
  const visible = expanded ? sorted : sorted.slice(0, PREVIEW);
  return (
    <div className={styles.group}>
      <h4>
        {title}
        <span className={text.hint}>
          {paths.length} {paths.length === 1 ? 'path' : 'paths'}
        </span>
      </h4>
      <ol className={styles.paths}>
        {visible.map((path, i) => {
          const rest = sortedConditions(
            path.conditions.filter((c) => !exclude.has(conditionKey(c))),
            props,
          );
          return (
            <li key={i}>
              <span className={styles.share}>{pct(path.share)}</span>
              {rest.length === 0 ? (
                <span className={text.muted}>Nothing else needed</span>
              ) : (
                <ul>
                  {rest.map((c) => (
                    <li key={conditionKey(c)}>{describe(c, props)}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      {sorted.length > PREVIEW && (
        <button type="button" className={text.textButton} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer' : `Show all ${sorted.length}`}
        </button>
      )}
    </div>
  );
}

export function ClinchTree(props: Props) {
  const paths = collectPaths(props.node);
  const total = (status: ClinchStatus) =>
    paths.filter((p) => p.status === status).reduce((s, p) => s + p.share, 0);
  const inPaths = paths.filter((p) => p.status === ClinchStatus.In);
  const pointsPaths = paths.filter((p) => p.status === ClinchStatus.Points);
  const mixedPaths = paths.filter((p) => p.status === ClinchStatus.Mixed);
  const alive = [...inPaths, ...pointsPaths, ...mixedPaths];

  if (alive.length === 0) return <p className={text.muted}>No path to the playoffs remains.</p>;
  if (total(ClinchStatus.In) >= 0.99999) {
    return <p>In the playoffs in every scenario.</p>;
  }

  const shared = sharedConditions(alive);
  const sharedList = sortedConditions(
    (alive[0]?.conditions ?? []).filter((c) => shared.has(conditionKey(c))),
    props,
  );

  return (
    <div className={styles.clinch}>
      <p>
        In outright in <strong>{pct(total(ClinchStatus.In))}</strong> of scenarios
        {pointsPaths.length > 0 && (
          <>
            , down to points in <strong>{pct(total(ClinchStatus.Points))}</strong>
          </>
        )}
        .
      </p>
      {sharedList.length > 0 && (
        <div className={styles.group}>
          <h4>Required in every path</h4>
          <ul className={styles.required}>
            {sharedList.map((c) => (
              <li key={conditionKey(c)}>{describe(c, props)}</li>
            ))}
          </ul>
        </div>
      )}
      <PathGroup title="Ways in" paths={inPaths} exclude={shared} props={props} />
      <PathGroup
        title="Comes down to points-for"
        paths={pointsPaths}
        exclude={shared}
        props={props}
      />
      <PathGroup title="Still uncertain" paths={mixedPaths} exclude={shared} props={props} />
    </div>
  );
}
