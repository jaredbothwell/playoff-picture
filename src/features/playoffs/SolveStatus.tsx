import { compactCount } from '../../ui/format';
import { scientific } from './format';
import styles from './SolveStatus.module.css';
import type { SolveState } from './store';
import { SolveMethod, type SolveResult } from './solver/types';

interface Props {
  readonly result: SolveResult | null;
  readonly solve: SolveState;
}

export function SolveStatus({ result, solve }: Props) {
  if (solve.kind === 'running') {
    return <span className={styles.status}>Calculating {Math.round(solve.progress * 100)}%</span>;
  }
  if (solve.kind === 'error') {
    return <span className={`${styles.status} ${styles.error}`}>{solve.message}</span>;
  }
  if (!result) return null;
  const ms = `${Math.round(result.elapsedMs)} ms`;
  return result.method === SolveMethod.Exact ? (
    <span
      className={`${styles.status} ${styles.exact}`}
      title="Checked every combination of remaining results"
    >
      <strong>Exact</strong> {compactCount(result.scenarios)} scenarios in {ms}
    </span>
  ) : (
    <span
      className={styles.status}
      title="Ranges come from exact max-flow bounds; odds come from simulation"
    >
      <strong>Simulated</strong> {compactCount(result.scenarios)} runs over{' '}
      {scientific(result.spaceLog2)} scenarios in {ms}
    </span>
  );
}
