import type { Game, Team } from '../domain/league';
import { Outcome } from '../domain/scenario';
import { TeamStatus, type TeamRecord } from '../solver/types';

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

export function recordText(r: TeamRecord): string {
  return r.ties > 0 ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function seedSpan(best: number, worst: number): string {
  return best === worst ? ordinal(best) : `${ordinal(best)}–${ordinal(worst)}`;
}

export function compactCount(n: number): string {
  return n.toLocaleString('en-US');
}

export function scientific(log2: number): string {
  const log10 = log2 * Math.LOG10E * Math.LN2;
  if (log10 < 6) return Math.round(2 ** log2).toLocaleString('en-US');
  return `~10^${Math.round(log10)}`;
}

export const statusLabel: Readonly<Record<TeamStatus, string>> = {
  [TeamStatus.ClinchedFirst]: 'Clinched #1',
  [TeamStatus.ClinchedBye]: 'Clinched bye',
  [TeamStatus.Clinched]: 'Clinched',
  [TeamStatus.Alive]: 'Alive',
  [TeamStatus.AliveViaPoints]: 'Needs points help',
  [TeamStatus.Eliminated]: 'Eliminated',
};

export function teamName(teams: ReadonlyMap<string, Team>, id: string): string {
  return teams.get(id)?.name ?? `Team ${id}`;
}

export function outcomeText(
  teams: ReadonlyMap<string, Team>,
  game: Pick<Game, 'home' | 'away'>,
  outcome: Outcome,
): string {
  const home = teamName(teams, game.home);
  const away = teamName(teams, game.away);
  if (outcome === Outcome.Home) return `${home} beats ${away}`;
  if (outcome === Outcome.Away) return `${away} beats ${home}`;
  return `${home} and ${away} tie`;
}

export const statusShortLabel: Readonly<Record<TeamStatus, string>> = {
  [TeamStatus.ClinchedFirst]: 'Clinched #1',
  [TeamStatus.ClinchedBye]: 'Clinched bye',
  [TeamStatus.Clinched]: 'Clinched',
  [TeamStatus.Alive]: 'Alive',
  [TeamStatus.AliveViaPoints]: 'Needs PF',
  [TeamStatus.Eliminated]: 'Eliminated',
};

export const statusClass: Readonly<Record<TeamStatus, string>> = {
  [TeamStatus.ClinchedFirst]: 'status-clinched',
  [TeamStatus.ClinchedBye]: 'status-clinched',
  [TeamStatus.Clinched]: 'status-clinched',
  [TeamStatus.Alive]: 'status-alive',
  [TeamStatus.AliveViaPoints]: 'status-points',
  [TeamStatus.Eliminated]: 'status-eliminated',
};
