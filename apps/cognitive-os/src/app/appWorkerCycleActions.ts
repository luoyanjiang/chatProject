import type {
  CognitiveOsApiMode,
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendInnovationOperations,
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import {
  hydrateSnapshotWithBackendResources,
  loadBackendResourceHydrationInput,
} from '../domain/backendResourceHydration';
import type { CognitiveOsMockApi, CognitiveOsSnapshot } from '../domain/mockApi';
import type { BackendWorkerCycleRun } from '../domain/types';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import {
  runWorkflowOutboxWorkerBatch,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
  type WorkflowOutboxTransition,
  type WorkflowOutboxWorkerRun,
} from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateWorkerCycleActionsOptions {
  api: CognitiveOsMockApi;
  apiMode: CognitiveOsApiMode;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  commandApi?: CognitiveOsBackendCommandApi;
  resourceApi?: CognitiveOsBackendResourceApi;
  setBackendInnovationOperations: (value: CognitiveOsBackendInnovationOperations | undefined) => void;
  setBackendWorkerCycles: StateSetter<BackendWorkerCycleRun[]>;
  setBackendWorkerOperationsOverview: (value: WorkerOperationsOverview | undefined) => void;
  setWorkflowOutboxItems: StateSetter<WorkflowOutboxItem[]>;
  setWorkflowOutboxWorkerRuns: StateSetter<WorkflowOutboxWorkerRun[]>;
  workflowOutboxItems: WorkflowOutboxItem[];
}

export function createWorkerCycleActions({
  api,
  apiMode,
  applySnapshotToState,
  commandApi,
  resourceApi,
  setBackendInnovationOperations,
  setBackendWorkerCycles,
  setBackendWorkerOperationsOverview,
  setWorkflowOutboxItems,
  setWorkflowOutboxWorkerRuns,
  workflowOutboxItems,
}: CreateWorkerCycleActionsOptions) {
  const refreshBackendOperationsFromResources = async () => {
    let snapshot = await api.loadSnapshot();

    if (resourceApi) {
      try {
        const backendResources = await loadBackendResourceHydrationInput(resourceApi);
        snapshot = hydrateSnapshotWithBackendResources(snapshot, backendResources);
        setBackendInnovationOperations(backendResources.innovationOperations);
        setBackendWorkerOperationsOverview(backendResources.workerOperations?.overview);
      } catch {
        setBackendInnovationOperations(undefined);
        setBackendWorkerOperationsOverview(undefined);
      }
    }

    applySnapshotToState(snapshot);
  };

  const handleOutboxTransition = (
    itemId: string,
    transition: WorkflowOutboxTransition,
    errorMessage?: string,
  ) => {
    setWorkflowOutboxItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? transitionWorkflowOutboxItem(item, transition, new Date().toISOString(), errorMessage)
          : item,
      ),
    );
  };

  const handleRunOutboxWorkerBatch = () => {
    const result = runWorkflowOutboxWorkerBatch(workflowOutboxItems, {
      now: new Date().toISOString(),
    });

    setWorkflowOutboxItems(result.items);
    setWorkflowOutboxWorkerRuns((current) => [result.run, ...current].slice(0, 8));
  };

  const appendBackendWorkerCycle = (cycle: BackendWorkerCycleRun) => {
    setBackendWorkerCycles((current) => [cycle, ...current.filter((item) => item.id !== cycle.id)].slice(0, 12));
  };

  const handleRunBackendWorkerCycle = () => {
    const now = new Date().toISOString();
    const triggeredBy = commandApi ? 'worker-console' : 'local-worker-console';

    if (commandApi && apiMode.mode === 'backend') {
      void commandApi
        .runBackendWorkerCycle({
          triggeredBy,
          workspaceIds: [apiMode.workspaceId],
        })
        .then(async (cycle) => {
          await refreshBackendOperationsFromResources();
          appendBackendWorkerCycle(cycle);
        })
        .catch(() => undefined);
      return;
    }

    const outboxResult = runWorkflowOutboxWorkerBatch(workflowOutboxItems, {
      now,
      triggeredBy,
    });
    const cycle: BackendWorkerCycleRun = {
      id: `local-backend-worker-cycle-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      triggeredBy,
      startedAt: now,
      completedAt: now,
      workspaceCount: 1,
      outboxProcessedCount: outboxResult.processedCount,
      connectorProcessedCount: 0,
      connectorSucceededCount: 0,
      connectorFailedCount: 0,
      workspaceResults: [
        {
          workspaceId: apiMode.workspaceId,
          outboxProcessedCount: outboxResult.processedCount,
          connectorProcessedCount: 0,
          connectorSucceededCount: 0,
          connectorFailedCount: 0,
        },
      ],
    };

    setWorkflowOutboxItems(outboxResult.items);
    setWorkflowOutboxWorkerRuns((current) => [outboxResult.run, ...current].slice(0, 8));
    appendBackendWorkerCycle(cycle);
  };

  const handleReplayWorkflowOutboxItem = (itemId: string, reason: string) => {
    if (commandApi && apiMode.mode === 'backend') {
      void commandApi
        .retryWorkflowOutboxItem(itemId, {
          reason,
          triggeredBy: 'worker-console',
        })
        .then(async (response) => {
          setWorkflowOutboxItems((current) => [
            response.item,
            ...current.filter((candidate) => candidate.id !== response.item.id),
          ]);
          await refreshBackendOperationsFromResources();
        })
        .catch(() => undefined);
      return;
    }

    handleOutboxTransition(itemId, 'retry', reason);
  };

  return {
    handleOutboxTransition,
    handleReplayWorkflowOutboxItem,
    handleRunBackendWorkerCycle,
    handleRunOutboxWorkerBatch,
  };
}
