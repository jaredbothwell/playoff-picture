const INELIGIBLE = 1e6;

export function maximizeAssignment(
  slotCount: number,
  playerCount: number,
  value: (slot: number, player: number) => number | null,
): (number | null)[] {
  const columns = Math.max(slotCount, playerCount);
  const cost = (row: number, col: number): number => {
    const v = col < playerCount ? value(row, col) : null;
    return v === null ? INELIGIBLE : -v;
  };
  const u = new Array<number>(slotCount + 1).fill(0);
  const v = new Array<number>(columns + 1).fill(0);
  const owner = new Array<number>(columns + 1).fill(0);
  const way = new Array<number>(columns + 1).fill(0);

  for (let row = 1; row <= slotCount; row++) {
    owner[0] = row;
    let col0 = 0;
    const minV = new Array<number>(columns + 1).fill(Infinity);
    const used = new Array<boolean>(columns + 1).fill(false);
    do {
      used[col0] = true;
      const row0 = owner[col0];
      let delta = Infinity;
      let col1 = 0;
      for (let col = 1; col <= columns; col++) {
        if (used[col]) continue;
        const reduced = cost(row0 - 1, col - 1) - u[row0] - v[col];
        if (reduced < minV[col]) {
          minV[col] = reduced;
          way[col] = col0;
        }
        if (minV[col] < delta) {
          delta = minV[col];
          col1 = col;
        }
      }
      for (let col = 0; col <= columns; col++) {
        if (used[col]) {
          u[owner[col]] += delta;
          v[col] -= delta;
        } else {
          minV[col] -= delta;
        }
      }
      col0 = col1;
    } while (owner[col0] !== 0);
    do {
      const previous = way[col0];
      owner[col0] = owner[previous];
      col0 = previous;
    } while (col0 !== 0);
  }

  const assignment = new Array<number | null>(slotCount).fill(null);
  for (let col = 1; col <= columns; col++) {
    const row = owner[col];
    if (row > 0 && col <= playerCount && value(row - 1, col - 1) !== null) {
      assignment[row - 1] = col - 1;
    }
  }
  return assignment;
}
