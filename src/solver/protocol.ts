import type { League } from '../domain/league';
import type { Scenario, SolverSettings } from '../domain/scenario';
import type { ClinchNode, SolveResult, Timeline } from './types';

export interface SolveInput {
  readonly league: League;
  readonly scenario: Scenario;
  readonly settings: SolverSettings;
}

export type WorkerRequest =
  | ({ readonly type: 'solve'; readonly id: number } & SolveInput)
  | ({ readonly type: 'timeline'; readonly id: number } & SolveInput)
  | { readonly type: 'tree'; readonly id: number; readonly teamId: string };

export type WorkerResponse =
  | { readonly type: 'progress'; readonly id: number; readonly fraction: number }
  | { readonly type: 'solved'; readonly id: number; readonly result: SolveResult }
  | { readonly type: 'timeline'; readonly id: number; readonly timeline: Timeline }
  | { readonly type: 'tree'; readonly id: number; readonly tree: ClinchNode | null }
  | { readonly type: 'error'; readonly id: number; readonly message: string };
