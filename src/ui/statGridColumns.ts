export function balancedColumns(count: number, max: number): number {
  const limit = Math.max(1, Math.min(count, max));
  let best = limit;
  let bestScore = Infinity;
  for (let cols = limit; cols >= 1; cols--) {
    const rows = Math.ceil(count / cols);
    const empty = rows * cols - count;
    const score = empty * 2 + rows;
    if (score < bestScore) {
      best = cols;
      bestScore = score;
    }
  }
  return best;
}
