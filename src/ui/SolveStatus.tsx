import type { SolveState } from '../app/store';
import { SolveMethod, type SolveResult } from '../solver/types';
import { compactCount, scientific } from './format';

interface Props {
  readonly result: SolveResult | null;
  readonly solve: SolveState;
}

export function SolveStatus({ result, solve }: Props) {
  if (solve.kind === 'running') {
    return (
      <span className="solve-status running">Solving {Math.round(solve.progress * 100)}%</span>
    );
  }
  if (solve.kind === 'error') return <span className="solve-status error">{solve.message}</span>;
  if (!result) return null;
  const ms = `${Math.round(result.elapsedMs)} ms`;
  return result.method === SolveMethod.Exact ? (
    <span
      className="solve-status exact"
      title="Every combination of remaining results was evaluated"
    >
      <strong>Exact</strong> {compactCount(result.scenarios)} scenarios in {ms}
    </span>
  ) : (
    <span
      className="solve-status sampled"
      title="Ranges come from exact max-flow bounds; odds come from simulation"
    >
      <strong>Simulated</strong> {compactCount(result.scenarios)} runs over{' '}
      {scientific(result.spaceLog2)} scenarios in {ms}
    </span>
  );
}
