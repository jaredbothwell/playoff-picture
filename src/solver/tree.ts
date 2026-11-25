import { codeOutcomes, type OpenGame, type Unit } from './compile';
import { LeafStatus } from './exact';
import { ClinchStatus, type ClinchBranch, type ClinchNode } from './types';

export const TREE_LEAF_LIMIT = 1 << 18;
const MAX_DEPTH = 16;
const MAX_NODES = 600;

export interface TreeContext {
  readonly n: number;
  readonly leaves: number;
  readonly units: readonly Unit[];
  readonly openGames: readonly OpenGame[];
  readonly leafStatus: Uint8Array;
}

export function leafOutcomeTable(ctx: TreeContext): Int8Array[] {
  const { units, leaves, openGames } = ctx;
  const strides = new Array<number>(units.length);
  let stride = 1;
  for (let u = units.length - 1; u >= 0; u--) {
    strides[u] = stride;
    stride *= units[u].options.length;
  }
  const table = openGames.map(() => new Int8Array(leaves).fill(-1));
  units.forEach((unit, u) => {
    const radix = unit.options.length;
    unit.games.forEach((g, pos) => {
      const column = table[g];
      for (let leaf = 0; leaf < leaves; leaf++) {
        column[leaf] = unit.options[Math.floor(leaf / strides[u]) % radix].outcomes[pos];
      }
    });
  });
  return table;
}

function entropy(counts: readonly number[], total: number): number {
  let h = 0;
  for (const c of counts) if (c > 0) h -= (c / total) * Math.log2(c / total);
  return h;
}

function statusOf(counts: readonly number[]): ClinchStatus | null {
  const [out, points, inn] = counts;
  const total = out + points + inn;
  if (inn === total) return ClinchStatus.In;
  if (out === total) return ClinchStatus.Out;
  if (points === total) return ClinchStatus.Points;
  return null;
}

function nodeKey(node: ClinchNode): string {
  return node.kind === 'leaf'
    ? `L:${node.status}:${node.status === ClinchStatus.Mixed ? node.share : ''}`
    : `S:${node.gameId}[${node.branches.map((b) => `${b.outcomes.join('|')}=${nodeKey(b.node)}`).join(',')}]`;
}

export function buildClinchTree(
  ctx: TreeContext,
  team: number,
  table: readonly Int8Array[] = leafOutcomeTable(ctx),
): ClinchNode {
  const { n, leaves, leafStatus, openGames } = ctx;
  let nodes = 0;
  const all = new Int32Array(leaves);
  for (let i = 0; i < leaves; i++) all[i] = i;

  const statusCounts = (subset: Int32Array): number[] => {
    const counts = [0, 0, 0];
    for (const leaf of subset) counts[leafStatus[leaf * n + team]]++;
    return counts;
  };

  const build = (subset: Int32Array, depth: number, used: ReadonlySet<number>): ClinchNode => {
    nodes++;
    const counts = statusCounts(subset);
    const share = subset.length / leaves;
    const inShare = subset.length ? counts[LeafStatus.In] / subset.length : 0;
    const pure = statusOf(counts);
    if (pure) return { kind: 'leaf', status: pure, share, inShare };
    if (depth >= MAX_DEPTH || nodes >= MAX_NODES) {
      return { kind: 'leaf', status: ClinchStatus.Mixed, share, inShare };
    }

    let bestGame = -1;
    let bestScore = Infinity;
    for (let g = 0; g < openGames.length; g++) {
      if (used.has(g)) continue;
      const column = table[g];
      const split = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
      for (const leaf of subset) split[column[leaf]][leafStatus[leaf * n + team]]++;
      const present = split.filter((row) => row[0] + row[1] + row[2] > 0);
      if (present.length < 2) continue;
      let score = 0;
      for (const row of present) {
        const size = row[0] + row[1] + row[2];
        score += (size / subset.length) * entropy(row, size);
      }
      const game = openGames[g];
      const involves = game.home === team || game.away === team;
      score += involves ? 0 : 1e-6;
      score += game.week * 1e-8;
      if (score < bestScore) {
        bestScore = score;
        bestGame = g;
      }
    }
    if (bestGame < 0) return { kind: 'leaf', status: ClinchStatus.Mixed, share, inShare };

    const column = table[bestGame];
    const parts: number[][] = [[], [], []];
    for (const leaf of subset) parts[column[leaf]].push(leaf);
    const nextUsed = new Set(used).add(bestGame);
    const grouped = new Map<string, { codes: number[]; node: ClinchNode }>();
    parts.forEach((part, code) => {
      if (part.length === 0) return;
      const node = build(Int32Array.from(part), depth + 1, nextUsed);
      const key = nodeKey(node);
      const existing = grouped.get(key);
      if (existing) existing.codes.push(code);
      else grouped.set(key, { codes: [code], node });
    });
    const merged = [...grouped.values()];
    if (merged.length === 1) return merged[0].node;
    const branches: ClinchBranch[] = merged.map(({ codes, node }) => ({
      outcomes: codes.map((c) => codeOutcomes[c]),
      node:
        codes.length === 1
          ? node
          : { ...node, share: codes.reduce((sum, c) => sum + parts[c].length, 0) / leaves },
    }));
    return { kind: 'split', gameId: openGames[bestGame].id, share, branches };
  };

  return build(all, 0, new Set());
}
