import type { BracketMatchView, BracketRound } from './bracket';

export interface LayoutNode {
  readonly key: string;
  readonly column: number;
  readonly y: number;
  readonly kind: 'match' | 'bye';
  readonly match: BracketMatchView | null;
  readonly teamId: string | null;
}

export interface LayoutLink {
  readonly from: string;
  readonly to: string;
}

export interface BracketLayout {
  readonly columns: number;
  readonly rows: number;
  readonly nodes: readonly LayoutNode[];
  readonly links: readonly LayoutLink[];
}

const matchKey = (match: number) => `match-${match}`;

export function bracketLayout(rounds: readonly BracketRound[]): BracketLayout {
  const matches = rounds.flatMap((r) => r.matches);
  const columns = rounds.length;
  const byNumber = new Map(matches.map((m) => [m.match, m]));
  const last = rounds[columns - 1]?.matches ?? [];
  const root = last.find((m) => m.placement === 1) ?? last[0];
  if (!root) return { columns: 0, rows: 0, nodes: [], links: [] };

  const nodes: LayoutNode[] = [];
  const links: LayoutLink[] = [];
  const placed = new Set<number>();
  let leaves = 0;

  const place = (match: BracketMatchView): number => {
    placed.add(match.match);
    const centers: number[] = [];
    for (const feed of match.feeds) {
      if (feed?.kind === 'winnerOf') {
        const child = byNumber.get(feed.match);
        if (child && !placed.has(child.match)) {
          centers.push(place(child));
          links.push({ from: matchKey(child.match), to: matchKey(match.match) });
        }
      } else if (feed?.kind === 'bye') {
        const y = leaves + 0.5;
        leaves += 1;
        const key = `bye-${match.match}-${feed.teamId}`;
        nodes.push({
          key,
          column: Math.max(match.round - 1, 1),
          y,
          kind: 'bye',
          match: null,
          teamId: feed.teamId,
        });
        links.push({ from: key, to: matchKey(match.match) });
        centers.push(y);
      }
    }
    let y: number;
    if (centers.length === 0) {
      y = leaves + 0.5;
      leaves += 1;
    } else {
      y = centers.reduce((a, b) => a + b, 0) / centers.length;
    }
    nodes.push({
      key: matchKey(match.match),
      column: match.round,
      y,
      kind: 'match',
      match,
      teamId: null,
    });
    return y;
  };
  place(root);

  const treeRows = leaves;
  const stacked = new Map<number, number>();
  let rows = treeRows;
  for (const match of matches) {
    if (placed.has(match.match)) continue;
    const used = stacked.get(match.round) ?? 0;
    stacked.set(match.round, used + 1);
    nodes.push({
      key: matchKey(match.match),
      column: match.round,
      y: treeRows + used + 0.5,
      kind: 'match',
      match,
      teamId: null,
    });
    rows = Math.max(rows, treeRows + used + 1);
  }
  return { columns, rows, nodes, links };
}
