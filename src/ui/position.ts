import styles from './position.module.css';

const tones: Readonly<Record<string, string>> = {
  QB: styles.qb ?? '',
  RB: styles.rb ?? '',
  WR: styles.wr ?? '',
  TE: styles.te ?? '',
  K: styles.k ?? '',
  DEF: styles.def ?? '',
};

export const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'] as const;

export function positionTone(position: string): string {
  return tones[position] ?? styles.other ?? '';
}
