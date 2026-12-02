import type { WorkerRequest, WorkerResponse } from './protocol';
import { solve } from './solve';
import { computeTimeline, PastTimelineCache } from './timeline';
import { buildClinchTree, leafOutcomeTable, type TreeContext } from './tree';

interface TreeState {
  readonly context: TreeContext;
  readonly teamIds: readonly string[];
  table: readonly Int8Array[] | null;
}

let treeState: TreeState | null = null;
const timelineCache = new PastTimelineCache();

function post(message: WorkerResponse): void {
  self.postMessage(message);
}

function buildTree(teamId: string) {
  if (!treeState) return null;
  const index = treeState.teamIds.indexOf(teamId);
  if (index < 0) return null;
  treeState.table ??= leafOutcomeTable(treeState.context);
  return buildClinchTree(treeState.context, index, treeState.table);
}

function handle(request: WorkerRequest): void {
  const { id } = request;
  switch (request.type) {
    case 'solve': {
      treeState = null;
      const onProgress = (fraction: number) => post({ type: 'progress', id, fraction });
      const output = solve(request.league, request.scenario, request.settings, onProgress);
      treeState = output.tree
        ? { context: output.tree, teamIds: output.result.teamIds, table: null }
        : null;
      post({ type: 'solved', id, result: output.result });
      return;
    }
    case 'timeline': {
      const timeline = computeTimeline(
        request.league,
        request.scenario,
        request.settings,
        timelineCache,
      );
      post({ type: 'timeline', id, timeline });
      return;
    }
    case 'tree': {
      post({ type: 'tree', id, tree: buildTree(request.teamId) });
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
