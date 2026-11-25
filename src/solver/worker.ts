import type { WorkerRequest, WorkerResponse } from './protocol';
import { solve } from './solve';
import { computeTimeline } from './timeline';
import { buildClinchTree, type TreeContext } from './tree';

let treeContext: { context: TreeContext; teamIds: readonly string[] } | null = null;

function post(message: WorkerResponse): void {
  self.postMessage(message);
}

function handle(request: WorkerRequest): void {
  const { id } = request;
  const onProgress = (fraction: number) => post({ type: 'progress', id, fraction });
  switch (request.type) {
    case 'solve': {
      const output = solve(request.league, request.scenario, request.settings, onProgress);
      treeContext = output.tree ? { context: output.tree, teamIds: output.result.teamIds } : null;
      post({ type: 'solved', id, result: output.result });
      return;
    }
    case 'timeline': {
      const timeline = computeTimeline(
        request.league,
        request.scenario,
        request.settings,
        onProgress,
      );
      post({ type: 'timeline', id, timeline });
      return;
    }
    case 'tree': {
      const index = treeContext ? treeContext.teamIds.indexOf(request.teamId) : -1;
      const tree = treeContext && index >= 0 ? buildClinchTree(treeContext.context, index) : null;
      post({ type: 'tree', id, tree });
      return;
    }
  }
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  try {
    handle(event.data);
  } catch (error) {
    post({
      type: 'error',
      id: event.data.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
