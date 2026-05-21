import {
  runWorkflowOutboxWorkerBatch,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
} from '../src/domain/workflowOutbox';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import type {
  BackendWorkerCycleRun,
  BackendWorkerWorkspaceResult,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from '../src/domain/types';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  transitionProductionWorkOrder,
} from '../src/domain/selectors';
import { runGenericProjectManagementAdapter, type GenericProjectManagementAdapterConfig } from './connectors/genericProjectManagementAdapter';
import { runPlaneProjectManagementAdapter, type PlaneProjectManagementAdapterConfig } from './connectors/planeProjectManagementAdapter';
import {
  applyConnectorJobResultToSnapshot,
  isConnectorJobDue,
  prepareConnectorJobForRun,
} from './backendConnectorJobs';
import type { WorkspaceStore } from './workspaceStore';

export interface CognitiveOsBackendWorkerCycleOptions {
  store: WorkspaceStore;
  genericConnector?: Omit<GenericProjectManagementAdapterConfig, 'now'>;
  planeConnector?: Omit<PlaneProjectManagementAdapterConfig, 'now'>;
  now?: () => string;
  triggeredBy?: string;
  workspaceIds?: string[];
}

export type CognitiveOsBackendWorkerWorkspaceResult = BackendWorkerWorkspaceResult;
export type CognitiveOsBackendWorkerCycleResult = BackendWorkerCycleRun;

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const isRetryableWorkflowOutboxFailureDue = (item: WorkflowOutboxItem, now: string) =>
  item.status === 'failed' && !!item.nextAttemptAt && Date.parse(item.nextAttemptAt) <= Date.parse(now);

const prepareWorkflowOutboxItemsForRun = (items: WorkflowOutboxItem[], now: string) =>
  items.map((item) =>
    isRetryableWorkflowOutboxFailureDue(item, now) ? transitionWorkflowOutboxItem(item, 'retry', now) : item,
  );

const hasDueWorkflowOutboxItems = (items: WorkflowOutboxItem[], now: string) =>
  items.some((item) => item.status === 'queued' || isRetryableWorkflowOutboxFailureDue(item, now));

const projectManagementTargetSystems: ProjectManagementTargetSystem[] = ['generic', 'plane', 'linear', 'jira', 'feishu'];

const isProjectManagementTargetSystem = (value: unknown): value is ProjectManagementTargetSystem =>
  typeof value === 'string' && projectManagementTargetSystems.includes(value as ProjectManagementTargetSystem);

const materializeProjectHandoffConnectorJobs = (snapshot: CognitiveOsSnapshot) => {
  let connectorJobs = snapshot.connectorJobs;
  let connectorRequests = snapshot.connectorRequests;
  let handoffStatuses = snapshot.handoffStatuses;
  let materializedCount = 0;

  for (const item of snapshot.workflowOutboxItems) {
    if (item.kind !== 'project_handoff' || item.status !== 'succeeded') {
      continue;
    }

    const ideaId = typeof item.payload.ideaId === 'string' ? item.payload.ideaId : undefined;
    const targetSystem = item.payload.targetSystem;

    if (!ideaId || !isProjectManagementTargetSystem(targetSystem)) {
      continue;
    }

    const jobKey = `${ideaId}:${targetSystem}`;
    if (connectorJobs[jobKey] || connectorRequests[jobKey]) {
      continue;
    }

    const idea = snapshot.ideas.find((candidate) => candidate.id === ideaId);
    if (!idea) {
      continue;
    }

    const draftProjectPackage = buildProjectInitiationPackage(idea);
    const projectPackage = {
      ...draftProjectPackage,
      status: snapshot.projectStatuses[idea.id] ?? draftProjectPackage.status,
    };

    if (projectPackage.status !== 'approved') {
      continue;
    }

    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, targetSystem);
    const connectorRequest = buildProjectManagementConnectorRequest(adapterPayload);
    const connectorJob = buildProjectManagementConnectorJob(connectorRequest);

    connectorRequests = {
      ...connectorRequests,
      [jobKey]: connectorRequest,
    };
    connectorJobs = {
      ...connectorJobs,
      [jobKey]: connectorJob,
    };
    handoffStatuses = {
      ...handoffStatuses,
      [jobKey]: handoff.status,
    };
    materializedCount += 1;
  }

  return {
    materializedCount,
    snapshot:
      materializedCount > 0
        ? {
            ...snapshot,
            connectorJobs,
            connectorRequests,
            handoffStatuses,
          }
        : snapshot,
  };
};

const applyAgentRunOutboxSideEffects = ({
  now,
  outboxResult,
  snapshot,
  triggeredBy,
}: {
  now: string;
  outboxResult: ReturnType<typeof runWorkflowOutboxWorkerBatch>;
  snapshot: CognitiveOsSnapshot;
  triggeredBy: string;
}): CognitiveOsSnapshot => {
  let workOrderOverrides = snapshot.workOrderOverrides;
  let auditEvents = snapshot.auditEvents;

  for (const itemResult of outboxResult.run.itemResults) {
    if (itemResult.kind !== 'agent_run' || itemResult.status !== 'succeeded') {
      continue;
    }

    const outboxItem = outboxResult.items.find((item) => item.id === itemResult.outboxItemId);
    const workOrderId = typeof outboxItem?.payload.workOrderId === 'string' ? outboxItem.payload.workOrderId : undefined;
    const workOrder = workOrderId ? workOrderOverrides[workOrderId] : undefined;

    if (!workOrder || workOrder.status !== 'running') {
      continue;
    }

    const transition = transitionProductionWorkOrder(workOrder, 'complete', triggeredBy);
    const completedWorkOrder = {
      ...transition.item,
      completedAt: now,
      updatedAt: now,
    };
    const auditEvent = {
      ...transition.auditEvent,
      actor: triggeredBy,
      createdAt: now,
    };

    workOrderOverrides = {
      ...workOrderOverrides,
      [completedWorkOrder.id]: completedWorkOrder,
    };
    auditEvents = [auditEvent, ...auditEvents.filter((event) => event.id !== auditEvent.id)].slice(0, 50);
  }

  return workOrderOverrides === snapshot.workOrderOverrides
    ? snapshot
    : {
        ...snapshot,
        auditEvents,
        workOrderOverrides,
      };
};

const runProjectManagementConnectorRequest = (
  request: ProjectManagementConnectorRequest,
  options: CognitiveOsBackendWorkerCycleOptions,
  now: string,
) => {
  if (request.targetSystem === 'generic') {
    return runGenericProjectManagementAdapter(request, {
      ...options.genericConnector,
      now: () => now,
    });
  }

  if (request.targetSystem === 'plane') {
    return runPlaneProjectManagementAdapter(request, {
      ...options.planeConnector,
      now: () => now,
    });
  }

  return undefined;
};

export async function runCognitiveOsBackendWorkerCycle(
  options: CognitiveOsBackendWorkerCycleOptions,
): Promise<CognitiveOsBackendWorkerCycleResult> {
  const now = options.now?.() ?? new Date().toISOString();
  const triggeredBy = options.triggeredBy ?? 'backend-automation-worker';
  const workspaceIds = options.workspaceIds ?? (await options.store.listWorkspaceIds());
  const workspaceResults: CognitiveOsBackendWorkerWorkspaceResult[] = [];
  const snapshotsToPersist: Array<{ workspaceId: string; snapshot: CognitiveOsSnapshot }> = [];

  for (const workspaceId of workspaceIds) {
    let snapshot = await options.store.getSnapshot(workspaceId);
    let outboxProcessedCount = 0;
    let connectorProcessedCount = 0;
    let connectorSucceededCount = 0;
    let connectorFailedCount = 0;

    if (hasDueWorkflowOutboxItems(snapshot.workflowOutboxItems, now)) {
      const outboxResult = runWorkflowOutboxWorkerBatch(prepareWorkflowOutboxItemsForRun(snapshot.workflowOutboxItems, now), {
        now,
        triggeredBy,
      });
      outboxProcessedCount = outboxResult.processedCount;
      snapshot = applyAgentRunOutboxSideEffects({
        now,
        outboxResult,
        snapshot: {
          ...snapshot,
          workflowOutboxItems: outboxResult.items,
          workflowOutboxWorkerRuns: [outboxResult.run, ...snapshot.workflowOutboxWorkerRuns].slice(0, 50),
        },
        triggeredBy,
      });
    }

    const materialized = materializeProjectHandoffConnectorJobs(snapshot);
    const materializedConnectorCount = materialized.materializedCount;
    snapshot = materialized.snapshot;

    for (const [jobKey, job] of Object.entries(snapshot.connectorJobs)) {
      if (!isConnectorJobDue(job, now)) {
        continue;
      }

      const connectorRequest = snapshot.connectorRequests[jobKey];
      if (!connectorRequest) {
        continue;
      }

      const runnableJob = prepareConnectorJobForRun(job, now);
      const receipt = await runProjectManagementConnectorRequest(
        {
          ...connectorRequest,
          attempt: runnableJob.attempt,
        },
        options,
        now,
      );

      if (!receipt) {
        continue;
      }

      const connectorResult = applyConnectorJobResultToSnapshot({
        actor: triggeredBy,
        job: runnableJob,
        jobKey,
        now,
        receipt,
        snapshot,
      });

      snapshot = connectorResult.snapshot;
      connectorProcessedCount += 1;
      connectorSucceededCount += connectorResult.job.status === 'succeeded' ? 1 : 0;
      connectorFailedCount += connectorResult.job.status === 'failed' || connectorResult.job.status === 'blocked' ? 1 : 0;
    }

    if (outboxProcessedCount > 0 || connectorProcessedCount > 0 || materializedConnectorCount > 0) {
      snapshotsToPersist.push({ workspaceId, snapshot });
    }

    workspaceResults.push({
      workspaceId,
      outboxProcessedCount,
      connectorProcessedCount,
      connectorSucceededCount,
      connectorFailedCount,
    });
  }

  const result: CognitiveOsBackendWorkerCycleResult = {
    id: `backend-worker-cycle-${compactId(now)}`,
    triggeredBy,
    startedAt: now,
    completedAt: now,
    workspaceCount: workspaceIds.length,
    outboxProcessedCount: workspaceResults.reduce((sum, item) => sum + item.outboxProcessedCount, 0),
    connectorProcessedCount: workspaceResults.reduce((sum, item) => sum + item.connectorProcessedCount, 0),
    connectorSucceededCount: workspaceResults.reduce((sum, item) => sum + item.connectorSucceededCount, 0),
    connectorFailedCount: workspaceResults.reduce((sum, item) => sum + item.connectorFailedCount, 0),
    workspaceResults,
  };

  await Promise.all(
    snapshotsToPersist.map(({ snapshot, workspaceId }) =>
      options.store.putSnapshot(workspaceId, {
        ...snapshot,
        backendWorkerCycles: [result, ...snapshot.backendWorkerCycles].slice(0, 50),
      }),
    ),
  );

  return result;
}
