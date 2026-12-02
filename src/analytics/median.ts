export function medianWinners<T>(scores: readonly { team: T; points: number }[]): T[] {
  const sorted = scores.slice().sort((a, b) => b.points - a.points);
  return sorted.slice(0, Math.floor(sorted.length / 2)).map((s) => s.team);
}
