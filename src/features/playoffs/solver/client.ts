import type { SolveInput, WorkerRequest, WorkerResponse } from './protocol';
import type { ClinchNode, SolveResult, Timeline } from './types';

export class SupersededError extends Error {
  constructor() {
    super('Superseded by a newer request');
    this.name = 'SupersededError';
  }
}

interface Pending {
  readonly resolve: (response: WorkerResponse) => void;
  readonly reject: (error: Error) => void;
  readonly onProgress?: ((fraction: number) => void) | undefined;
}

class WorkerLane {
  private worker: Worker | null = null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;

  get busy(): boolean {
    return this.pending.size > 0;
  }

  get alive(): boolean {
    return this.worker !== null;
  }

  cancel(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) p.reject(new SupersededError());
    this.pending.clear();
  }

  send(
    build: (id: number) => WorkerRequest,
    onProgress?: (fraction: number) => void,
  ): Promise<WorkerResponse> {
    const worker = this.ensure();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      worker.postMessage(build(id));
    });
  }

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      const entry = this.pending.get(message.id);
      if (!entry) return;
      if (message.type === 'progress') {
        entry.onProgress?.(message.fraction);
        return;
      }
      this.pending.delete(message.id);
      if (message.type === 'error') entry.reject(new Error(message.message));
      else entry.resolve(message);
    });
    worker.addEventListener('error', (event) => {
      for (const p of this.pending.values()) p.reject(new Error(event.message));
      this.pending.clear();
    });
    this.worker = worker;
    return worker;
  }
}

export class SolverClient {
  private readonly solveLane = new WorkerLane();
  private readonly timelineLane = new WorkerLane();

  cancel(): void {
    this.solveLane.cancel();
    this.timelineLane.cancel();
  }

  async solve(input: SolveInput, onProgress?: (fraction: number) => void): Promise<SolveResult> {
    if (this.solveLane.busy) this.solveLane.cancel();
    const response = await this.solveLane.send(
      (id) => ({ type: 'solve', id, ...input }),
      onProgress,
    );
    if (response.type !== 'solved') throw new Error(`Unexpected response ${response.type}`);
    return response.result;
  }

  async tree(teamId: string): Promise<ClinchNode | null> {
    if (!this.solveLane.alive) return null;
    const response = await this.solveLane.send((id) => ({ type: 'tree', id, teamId }));
    if (response.type !== 'tree') throw new Error(`Unexpected response ${response.type}`);
    return response.tree;
  }

  async timeline(input: SolveInput): Promise<Timeline> {
    if (this.timelineLane.busy) this.timelineLane.cancel();
    const response = await this.timelineLane.send((id) => ({ type: 'timeline', id, ...input }));
    if (response.type !== 'timeline') throw new Error(`Unexpected response ${response.type}`);
    return response.timeline;
  }
}
