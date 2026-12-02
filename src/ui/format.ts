import type { Team } from '../domain/league';

export function pct(p: number): string {
  if (p <= 0) return '0%';
  if (p >= 1) return '100%';
  if (p < 0.001) return '<0.1%';
  if (p > 0.999) return '>99.9%';
  return `${(p * 100).toFixed(1)}%`;
}

export function signedPct(p: number): string {
  const sign = p > 0 ? '+' : p < 0 ? '−' : '';
  return `${sign}${(Math.abs(p) * 100).toFixed(1)}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function compactCount(n: number): string {
  return n.toLocaleString('en-US');
}

export function teamName(teams: ReadonlyMap<string, Team>, id: string): string {
  return teams.get(id)?.name ?? `Team ${id}`;
}
