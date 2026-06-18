import {
  runWorkflowOutboxWorkerBatch,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
  type WorkflowOutboxWorkerBatchResult,
  type WorkflowOutboxWorkerOutcome,
} from '../src/domain/workflowOutbox';
import { hydrateSnapshotWithBackendResources } from '../src/domain/backendResourceHydration';
import {
  BackendResourceMutationBatchError,
  runBackendResourceMutationBatch,
  type BackendResourceMutationApi,
  type BackendResourceMutationStep,
} from '../src/domain/backendResourceMutations';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import type {
  ActionItem,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  AuditEvent,
  BackendWorkerCycleRun,
  BackendWorkerWorkspaceResult,
  ProjectManagementConnectorReceipt,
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
import {
  runJiraProjectManagementAdapter,
  type JiraProjectManagementAdapterConfig,
} from './connectors/jiraProjectManagementAdapter';
import { runPlaneProjectManagementAdapter, type PlaneProjectManagementAdapterConfig } from './connectors/planeProjectManagementAdapter';
import {
  applyConnectorJobResultToSnapshot,
  isConnectorJobDue,
  prepareConnectorJobForRun,
} from './backendConnectorJobs';
import type {
  CognitiveOsResourceRepository,
  ResourceRowByTable,
  ResourceTableName,
} from './resourceRepository';
import type { WorkspaceStore } from './workspaceStore';

export interface CognitiveOsBackendWorkerCycleOptions {
  store: WorkspaceStore;
  resourceRepository?: CognitiveOsResourceRepository;
  agentHub?: {
    baseUrl?: string;
    serviceJwt?: string;
    fetchFn?: typeof fetch;
  };
  genericConnector?: Omit<GenericProjectManagementAdapterConfig, 'now'>;
  jiraConnector?: Omit<JiraProjectManagementAdapterConfig, 'now'>;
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

const payloadString = (value: unknown) => (typeof value === 'string' ? value : undefined);

const payloadStringArray = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const uniqueStrings = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readRemoteJsonBody = async (response: Response) => {
  try {
    return await response.json() as unknown;
  } catch {
    return undefined;
  }
};

interface AgentHubOutboxDispatchResult {
  agentRunId: string;
  blockedReason?: WorkflowOutboxItem['blockedReason'];
  errorMessage?: string;
  executionId?: string;
  forceDeadLetter?: boolean;
  itemId: string;
  outcome: WorkflowOutboxWorkerOutcome;
  responseBody?: unknown;
  responseStatus?: number;
  retryable?: boolean;
}

const isAgentHubOutboxItem = (item: WorkflowOutboxItem) =>
  item.kind === 'agent_run' && item.targetSystem === 'agenthub' && item.sourceType === 'AgentRuntimeRun';

const dispatchAgentHubOutboxItems = async ({
  items,
  options,
}: {
  items: WorkflowOutboxItem[];
  options: CognitiveOsBackendWorkerCycleOptions;
}): Promise<AgentHubOutboxDispatchResult[]> => {
  const dispatchedIdempotencyKeys = new Set<string>();
  const agentHubItems = items.filter((item) => {
    if (item.status !== 'queued' || !isAgentHubOutboxItem(item) || dispatchedIdempotencyKeys.has(item.idempotencyKey)) {
      return false;
    }

    dispatchedIdempotencyKeys.add(item.idempotencyKey);
    return true;
  });
  if (agentHubItems.length === 0) {
    return [];
  }

  const baseUrl = options.agentHub?.baseUrl?.trim().replace(/\/+$/, '');
  const serviceJwt = options.agentHub?.serviceJwt?.trim();
  const fetchFn = options.agentHub?.fetchFn ?? fetch;

  if (!baseUrl || !serviceJwt) {
    return agentHubItems.map((item) => ({
      agentRunId: item.sourceId,
      blockedReason: {
        code: 'external_dependency',
        message: 'AgentHub worker dispatch requires AGENTHUB_URL and AGENTHUB_SERVICE_JWT.',
        operatorAction: 'Configure AgentHub service URL and JWT, then replay this outbox item.',
      },
      errorMessage: 'AgentHub worker dispatch is not configured.',
      itemId: item.id,
      outcome: 'block',
    }));
  }

  const results: AgentHubOutboxDispatchResult[] = [];

  for (const item of agentHubItems) {
    const requestBody = item.payload.agentHubRequest;
    if (!isRecord(requestBody)) {
      results.push({
        agentRunId: item.sourceId,
        blockedReason: {
          code: 'external_dependency',
          message: 'AgentHub outbox item is missing a serialized execution request.',
          operatorAction: 'Replay the originating webhook or repair the outbox payload before retrying.',
        },
        errorMessage: 'AgentHub outbox item is missing agentHubRequest payload.',
        forceDeadLetter: true,
        itemId: item.id,
        outcome: 'fail',
        retryable: false,
      });
      continue;
    }

    try {
      const response = await fetchFn(`${baseUrl}/api/executions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${serviceJwt}`,
          'content-type': 'application/json',
          'idempotency-key': item.idempotencyKey,
        },
        body: JSON.stringify(requestBody),
      });
      const responseBody = await readRemoteJsonBody(response);

      if (!response.ok) {
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        results.push({
          agentRunId: item.sourceId,
          blockedReason: retryable
            ? undefined
            : {
                code: 'max_attempts_exceeded',
                message: `AgentHub execution request failed with HTTP ${response.status}.`,
                operatorAction: 'Repair AgentHub credentials or permissions, then replay this outbox item.',
              },
          errorMessage: `AgentHub execution request failed with HTTP ${response.status}.`,
          forceDeadLetter: !retryable,
          itemId: item.id,
          outcome: 'fail',
          responseBody,
          responseStatus: response.status,
          retryable,
        });
        continue;
      }

      const executionId = isRecord(responseBody)
        ? payloadString(responseBody.executionId) ?? payloadString(responseBody.id)
        : undefined;
      if (!executionId) {
        results.push({
          agentRunId: item.sourceId,
          blockedReason: {
            code: 'external_dependency',
            message: 'AgentHub execution response is missing executionId.',
            operatorAction: 'Confirm AgentHub implements the CreateExecution contract, then replay this outbox item.',
          },
          errorMessage: 'AgentHub execution response is missing executionId.',
          forceDeadLetter: true,
          itemId: item.id,
          outcome: 'fail',
          responseBody,
          responseStatus: response.status,
          retryable: false,
        });
        continue;
      }

      results.push({
        agentRunId: item.sourceId,
        executionId,
        itemId: item.id,
        outcome: 'success',
        responseBody,
        responseStatus: response.status,
      });
    } catch (error) {
      results.push({
        agentRunId: item.sourceId,
        errorMessage: error instanceof Error ? error.message : 'AgentHub execution request failed.',
        itemId: item.id,
        outcome: 'fail',
        retryable: true,
      });
    }
  }

  return results;
};

const prepareAgentHubOutboxItemsForWorker = (
  items: WorkflowOutboxItem[],
  dispatchResults: AgentHubOutboxDispatchResult[],
) => {
  const byItemId = new Map(dispatchResults.map((result) => [result.itemId, result]));

  return items.map((item) => {
    const result = byItemId.get(item.id);
    if (!result?.forceDeadLetter) {
      return item;
    }

    return {
      ...item,
      maxAttempts: item.attempts + 1,
    };
  });
};

const mergeAgentHubDispatchResultsIntoOutboxResult = (
  result: WorkflowOutboxWorkerBatchResult,
  dispatchResults: AgentHubOutboxDispatchResult[],
): WorkflowOutboxWorkerBatchResult => {
  if (dispatchResults.length === 0) {
    return result;
  }

  const byItemId = new Map(dispatchResults.map((item) => [item.itemId, item]));
  const nextItems = result.items.map((item) => {
    const dispatch = byItemId.get(item.id);
    if (!dispatch) {
      return item;
    }

    return {
      ...item,
      ...(dispatch.errorMessage ? { lastErrorMessage: dispatch.errorMessage } : {}),
      ...(dispatch.blockedReason ? { blockedReason: dispatch.blockedReason } : {}),
      payload: {
        ...item.payload,
        ...(dispatch.executionId ? { agentHubExecutionId: dispatch.executionId } : {}),
        ...(dispatch.responseBody !== undefined ? { agentHubResponse: dispatch.responseBody } : {}),
        ...(dispatch.responseStatus !== undefined ? { responseStatus: dispatch.responseStatus } : {}),
        ...(dispatch.retryable !== undefined ? { retryable: dispatch.retryable } : {}),
      },
    };
  });
  const nextItemResults = result.run.itemResults.map((itemResult) => {
    const dispatch = byItemId.get(itemResult.outboxItemId);
    if (!dispatch) {
      return itemResult;
    }

    return {
      ...itemResult,
      ...(dispatch.errorMessage ? { errorMessage: dispatch.errorMessage } : {}),
      ...(dispatch.blockedReason?.code ? { reasonCode: dispatch.blockedReason.code } : {}),
    };
  });

  return {
    ...result,
    items: nextItems,
    summary: result.summary,
    run: {
      ...result.run,
      itemResults: nextItemResults,
      auditTrail: result.run.auditTrail.map((entry) => {
        if (!entry.outboxItemId) {
          return entry;
        }

        const dispatch = byItemId.get(entry.outboxItemId);
        if (!dispatch?.errorMessage || entry.eventType === 'batch_started' || entry.eventType === 'batch_completed') {
          return entry;
        }

        return {
          ...entry,
          message: dispatch.errorMessage,
        };
      }),
    },
  };
};

const applyAgentHubOutboxDispatchSideEffects = ({
  dispatchResults,
  now,
  snapshot,
}: {
  dispatchResults: AgentHubOutboxDispatchResult[];
  now: string;
  snapshot: CognitiveOsSnapshot;
}): CognitiveOsSnapshot => {
  if (dispatchResults.length === 0) {
    return snapshot;
  }

  const dispatchByRunId = new Map(dispatchResults.map((result) => [result.agentRunId, result]));
  const agentRuntimeRuns = snapshot.agentRuntimeRuns.map((run) => {
    const dispatch = dispatchByRunId.get(run.id);
    if (!dispatch) {
      return run;
    }

    if (dispatch.executionId) {
      return {
        ...run,
        error: undefined,
        inputRefs: uniqueStrings([...run.inputRefs, `agenthub-execution:${dispatch.executionId}`]),
        status: 'queued' as const,
      };
    }

    return {
      ...run,
      ...(dispatch.forceDeadLetter ? { completedAt: now } : {}),
      ...(dispatch.errorMessage ? { error: dispatch.errorMessage } : {}),
      inputRefs: uniqueStrings([
        ...run.inputRefs,
        ...(dispatch.responseStatus !== undefined ? [`agenthub-http-status:${dispatch.responseStatus}`] : []),
        ...(dispatch.retryable !== undefined ? [`agenthub-retryable:${dispatch.retryable ? 'true' : 'false'}`] : []),
        ...(dispatch.retryable === true && dispatch.responseStatus === undefined ? ['agenthub-network-error'] : []),
      ]),
      status: dispatch.outcome === 'block' ? ('blocked' as const) : dispatch.forceDeadLetter ? ('failed' as const) : ('queued' as const),
    };
  });

  return {
    ...snapshot,
    agentRuntimeRuns,
  };
};

const boundedConfidence = (sourceRefs: string[], acceptanceCriteria: string[]) =>
  Math.min(0.92, Math.max(0.48, 0.56 + sourceRefs.length * 0.035 + acceptanceCriteria.length * 0.025));

const buildResearchPlaybookTaskArtifact = ({
  now,
  outboxItem,
  researchTaskId,
}: {
  now: string;
  outboxItem: WorkflowOutboxItem;
  researchTaskId: string;
}): AgentRuntimeResearchArtifact => {
  const sourceRefs = uniqueStrings(payloadStringArray(outboxItem.payload.sourceRefs));
  const acceptanceCriteria = payloadStringArray(outboxItem.payload.acceptanceCriteria);
  const sourceRoutes = Array.isArray(outboxItem.payload.sourceRoutes) ? outboxItem.payload.sourceRoutes : [];
  const playbookId = payloadString(outboxItem.payload.playbookId);
  const skillId = payloadString(outboxItem.payload.skillId);
  const skillName = payloadString(outboxItem.payload.skillName) ?? skillId ?? 'Playbook 调研任务';
  const title = payloadString(outboxItem.payload.actionTitle)?.replace(/^执行调研任务：/, '') ?? skillName;
  const riskLevel = payloadString(outboxItem.payload.riskLevel) ?? 'L1';
  const requiresHumanApproval = outboxItem.payload.requiresHumanApproval === true;

  return {
    id: `research-artifact-${compactId(researchTaskId)}-${compactId(now)}`,
    taskId: researchTaskId,
    playbookId,
    skillId,
    title,
    summary: `已完成${title}，整合 ${sourceRefs.length} 个来源引用与 ${acceptanceCriteria.length} 条验收标准。`,
    findings: [
      `${title}已形成可复核的结构化结论。`,
      sourceRefs.length > 0
        ? `证据覆盖：${sourceRefs.slice(0, 4).join('、')}${sourceRefs.length > 4 ? ' 等' : ''}。`
        : '证据覆盖仍需补充来源引用。',
      acceptanceCriteria.length > 0
        ? `验收标准：${acceptanceCriteria.slice(0, 3).join('、')}。`
        : '验收标准待频道管理员补充。',
    ],
    evidenceRefs: sourceRefs,
    riskSignals: [
      `风险等级 ${riskLevel}`,
      requiresHumanApproval ? '该调研任务需要人工审批后继续推进。' : '该调研任务为低风险自动执行，仍建议抽样复核。',
      sourceRoutes.length === 0 ? '尚未配置来源路由。' : `来源路由 ${sourceRoutes.length} 条。`,
    ],
    nextActions: [
      '人工复核调研结论与证据引用。',
      requiresHumanApproval ? '完成审批后再进入立项包判断。' : '如无异议，可合并到 Idea 可行性评估。',
    ],
    confidence: Number(boundedConfidence(sourceRefs, acceptanceCriteria).toFixed(2)),
  };
};

const completeResearchPlaybookTaskAction = ({
  action,
  now,
  outboxItem,
  triggeredBy,
}: {
  action: ActionItem;
  now: string;
  outboxItem: WorkflowOutboxItem;
  triggeredBy: string;
}): { action: ActionItem; auditEvent: AuditEvent } => {
  const researchTaskId = payloadString(outboxItem.payload.researchTaskId) ?? action.origin?.researchTaskId ?? action.id;
  const skillName = payloadString(outboxItem.payload.skillName) ?? action.origin?.skillId ?? 'Playbook 调研任务';
  const completedAction: ActionItem = {
    ...action,
    status: 'Completed',
  };

  return {
    action: completedAction,
    auditEvent: {
      id: `audit-research-playbook-task-action-completed-${compactId(action.id)}-${compactId(now)}`,
      action: 'research_playbook_task.action_completed',
      actor: triggeredBy,
      createdAt: now,
      summary: `${triggeredBy} 完成 Playbook 调研任务：${skillName}（${researchTaskId}）`,
      targetId: action.id,
      targetType: 'ActionItem',
    },
  };
};

const buildResearchPlaybookTaskAgentRuntimeRun = ({
  now,
  outboxItem,
  triggeredBy,
}: {
  now: string;
  outboxItem: WorkflowOutboxItem;
  triggeredBy: string;
}): AgentRuntimeRun | undefined => {
  const researchTaskId = payloadString(outboxItem.payload.researchTaskId);

  if (outboxItem.sourceType !== 'ActionItem' || !researchTaskId) {
    return undefined;
  }

  const sourceRefs = payloadStringArray(outboxItem.payload.sourceRefs);
  const outputRefs = payloadStringArray(outboxItem.payload.outputRefs);
  const riskLevel = payloadString(outboxItem.payload.riskLevel);
  const artifact = buildResearchPlaybookTaskArtifact({ now, outboxItem, researchTaskId });

  return {
    id: `agent-run-research-playbook-task-${compactId(researchTaskId)}-${compactId(now)}`,
    taskKind: 'idea_research',
    actor: payloadString(outboxItem.payload.agentRole) ?? triggeredBy,
    status: 'succeeded',
    startedAt: now,
    completedAt: now,
    channelId: payloadString(outboxItem.payload.channelId),
    ideaId: payloadString(outboxItem.payload.ideaId),
    inputRefs: uniqueStrings([...sourceRefs, `research-task:${researchTaskId}`]),
    outputRefs: outputRefs.length > 0 ? outputRefs : [`research-output:${researchTaskId}`],
    outputSummary: artifact.summary,
    researchArtifacts: [artifact],
    riskLevel:
      riskLevel === 'L0' || riskLevel === 'L1' || riskLevel === 'L2' || riskLevel === 'L3' || riskLevel === 'L4'
        ? riskLevel
        : 'L1',
    approvalStatus: outboxItem.payload.requiresHumanApproval === true ? 'pending' : 'not_required',
  };
};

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
  let agentRuntimeRuns = snapshot.agentRuntimeRuns;
  let actions = snapshot.actions;

  for (const itemResult of outboxResult.run.itemResults) {
    if (itemResult.kind !== 'agent_run' || itemResult.status !== 'succeeded') {
      continue;
    }

    const outboxItem = outboxResult.items.find((item) => item.id === itemResult.outboxItemId);
    const researchRun = outboxItem
      ? buildResearchPlaybookTaskAgentRuntimeRun({
          now,
          outboxItem,
          triggeredBy,
        })
      : undefined;

    if (researchRun && outboxItem) {
      const action = actions.find((item) => item.id === outboxItem?.sourceId);
      if (action) {
        const completed = completeResearchPlaybookTaskAction({
          action,
          now,
          outboxItem,
          triggeredBy,
        });
        actions = [
          completed.action,
          ...actions.filter((item) => item.id !== completed.action.id),
        ];
        auditEvents = [
          completed.auditEvent,
          ...auditEvents.filter((event) => event.id !== completed.auditEvent.id),
        ].slice(0, 50);
      }
      agentRuntimeRuns = [
        researchRun,
        ...agentRuntimeRuns.filter((run) => run.id !== researchRun.id),
      ].slice(0, 100);
      continue;
    }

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

  return workOrderOverrides === snapshot.workOrderOverrides &&
    agentRuntimeRuns === snapshot.agentRuntimeRuns &&
    actions === snapshot.actions
    ? snapshot
    : {
        ...snapshot,
        actions,
        agentRuntimeRuns,
        auditEvents,
        workOrderOverrides,
      };
};

const runProjectManagementConnectorRequest = (
  request: ProjectManagementConnectorRequest,
  options: CognitiveOsBackendWorkerCycleOptions,
  now: string,
  resumeReceipt?: ProjectManagementConnectorReceipt,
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

  if (request.targetSystem === 'jira') {
    return runJiraProjectManagementAdapter(request, {
      ...options.jiraConnector,
      now: () => now,
      resumeReceipt,
    });
  }

  return undefined;
};

const traceWorkerConnectorReceipt = (
  receipt: ProjectManagementConnectorReceipt,
  triggeredBy: string,
): ProjectManagementConnectorReceipt => ({
  ...receipt,
  requestedBy: triggeredBy,
});

const loadWorkerSnapshot = async ({
  resourceRepository,
  snapshot,
  workspaceId,
}: {
  resourceRepository?: CognitiveOsResourceRepository;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  if (!resourceRepository) {
    return snapshot;
  }

  const [
    actions,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    connectorConfigs,
    connectorJobs,
    connectorRequests,
    ideas,
    knowledgeCandidates,
    productionWorkOrders,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
    backendWorkerCycles,
    agentRuntimeRuns,
    backendResourceMutationReceipts,
  ] = await Promise.all([
    resourceRepository.list(workspaceId, 'actions'),
    resourceRepository.list(workspaceId, 'audit_events'),
    resourceRepository.list(workspaceId, 'channel_members'),
    resourceRepository.list(workspaceId, 'channel_messages'),
    resourceRepository.list(workspaceId, 'channels'),
    resourceRepository.list(workspaceId, 'connector_configs'),
    resourceRepository.list(workspaceId, 'connector_jobs'),
    resourceRepository.list(workspaceId, 'connector_requests'),
    resourceRepository.list(workspaceId, 'ideas'),
    resourceRepository.list(workspaceId, 'knowledge_candidates'),
    resourceRepository.list(workspaceId, 'production_work_orders'),
    resourceRepository.list(workspaceId, 'workflow_outbox_items'),
    resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'),
    resourceRepository.list(workspaceId, 'backend_worker_cycles'),
    resourceRepository.list(workspaceId, 'agent_runtime_runs'),
    resourceRepository.list(workspaceId, 'backend_resource_mutation_receipts'),
  ]);

  return hydrateSnapshotWithBackendResources(snapshot, {
    actions,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    connectorConfigs,
    connectorRequests,
    ideas,
    knowledgeCandidates,
    backendResourceMutationReceipts,
    workerOperations: {
      agentRuntimeRuns,
      auditEvents,
      backendResourceMutationReceipts,
      backendWorkerCycles,
      connectorJobs,
      productionWorkOrders,
      workflowOutboxItems,
      workflowOutboxWorkerRuns,
    },
  });
};

const buildResourceMutationApi = (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
): BackendResourceMutationApi => ({
  deleteResource: async <Row = unknown>(tableName: ResourceTableName, resourceId: string) =>
    repository.delete(workspaceId, tableName, resourceId) as Promise<Row | undefined>,
  patchResource: async <Row = unknown>(tableName: ResourceTableName, resourceId: string, patch: Partial<Row>) => {
    const existing = await repository.get(workspaceId, tableName, resourceId);

    if (!existing) {
      throw new Error(`${resourceId} was not found.`);
    }

    return repository.upsert(workspaceId, tableName, {
      ...(existing as object),
      ...(patch as object),
    } as ResourceRowByTable[typeof tableName]) as Promise<Row>;
  },
  upsertResource: async <Row = unknown>(tableName: ResourceTableName, row: Row) =>
    repository.upsert(
      workspaceId,
      tableName,
      row as ResourceRowByTable[typeof tableName],
    ) as Promise<Row>,
});

const createWorkerUpsertStep = <TableName extends ResourceTableName>(
  id: string,
  tableName: TableName,
  row: ResourceRowByTable[TableName],
  resourceId: string,
): BackendResourceMutationStep => ({
  id,
  operation: 'upsert',
  resourceId,
  row,
  tableName,
  run: (api) => api.upsertResource(tableName, row, resourceId),
});

const buildWorkerResourceMutationSteps = (
  snapshot: CognitiveOsSnapshot,
  result: CognitiveOsBackendWorkerCycleResult,
): BackendResourceMutationStep[] => [
  ...snapshot.workflowOutboxItems.map((item) =>
    createWorkerUpsertStep(`upsert-workflow-outbox-item-${item.id}`, 'workflow_outbox_items', item, item.id),
  ),
  ...snapshot.workflowOutboxWorkerRuns.map((run) =>
    createWorkerUpsertStep(`upsert-workflow-outbox-worker-run-${run.id}`, 'workflow_outbox_worker_runs', run, run.id),
  ),
  ...snapshot.agentRuntimeRuns.map((run) =>
    createWorkerUpsertStep(`upsert-agent-runtime-run-${run.id}`, 'agent_runtime_runs', run, run.id),
  ),
  ...snapshot.actions.map((action) =>
    createWorkerUpsertStep(`upsert-action-${action.id}`, 'actions', action, action.id),
  ),
  ...Object.values(snapshot.connectorRequests).map((request) =>
    createWorkerUpsertStep(`upsert-connector-request-${request.id}`, 'connector_requests', request, request.id),
  ),
  ...Object.values(snapshot.connectorJobs).map((job) =>
    createWorkerUpsertStep(`upsert-connector-job-${job.id}`, 'connector_jobs', job, job.id),
  ),
  ...snapshot.ideas.map((idea) => createWorkerUpsertStep(`upsert-idea-${idea.id}`, 'ideas', idea, idea.id)),
  ...snapshot.auditEvents.map((event) =>
    createWorkerUpsertStep(`upsert-audit-event-${event.id}`, 'audit_events', event, event.id),
  ),
  createWorkerUpsertStep(`upsert-backend-worker-cycle-${result.id}`, 'backend_worker_cycles', result, result.id),
];

const persistWorkerSnapshotToResourceRepository = async ({
  now,
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  now: string;
  repository: CognitiveOsResourceRepository;
  result: CognitiveOsBackendWorkerCycleResult;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const id = `resource-batch-worker-cycle-${result.id}-${workspaceId}`;

  try {
    const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
      id,
      idempotencyKey: `resource-batch:worker-cycle:${workspaceId}:${result.id}`,
      operation: '运行后台 worker cycle',
      startedAt: now,
      steps: buildWorkerResourceMutationSteps(snapshot, result),
    });

    await repository.upsert(workspaceId, 'backend_resource_mutation_receipts', receipt);
  } catch (error) {
    if (error instanceof BackendResourceMutationBatchError) {
      await repository.upsert(workspaceId, 'backend_resource_mutation_receipts', error.receipt);
    }

    throw error;
  }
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
    let snapshot = await loadWorkerSnapshot({
      resourceRepository: options.resourceRepository,
      snapshot: await options.store.getSnapshot(workspaceId),
      workspaceId,
    });
    let outboxProcessedCount = 0;
    let connectorProcessedCount = 0;
    let connectorSucceededCount = 0;
    let connectorFailedCount = 0;

    if (hasDueWorkflowOutboxItems(snapshot.workflowOutboxItems, now)) {
      const preparedOutboxItems = prepareWorkflowOutboxItemsForRun(snapshot.workflowOutboxItems, now);
      const agentHubDispatchResults = await dispatchAgentHubOutboxItems({
        items: preparedOutboxItems,
        options,
      });
      const agentHubOutcomesByIdempotencyKey = Object.fromEntries(
        agentHubDispatchResults.map((result) => {
          const item = preparedOutboxItems.find((candidate) => candidate.id === result.itemId);

          return [item?.idempotencyKey ?? result.itemId, result.outcome];
        }),
      );
      const outboxResult = mergeAgentHubDispatchResultsIntoOutboxResult(
        runWorkflowOutboxWorkerBatch(prepareAgentHubOutboxItemsForWorker(preparedOutboxItems, agentHubDispatchResults), {
          now,
          ...(agentHubDispatchResults.length > 0 ? { outcomesByIdempotencyKey: agentHubOutcomesByIdempotencyKey } : {}),
          triggeredBy,
        }),
        agentHubDispatchResults,
      );
      const snapshotWithAgentHubDispatch = applyAgentHubOutboxDispatchSideEffects({
        dispatchResults: agentHubDispatchResults,
        now,
        snapshot: {
          ...snapshot,
          workflowOutboxItems: outboxResult.items,
          workflowOutboxWorkerRuns: [outboxResult.run, ...snapshot.workflowOutboxWorkerRuns].slice(0, 50),
        },
      });
      outboxProcessedCount = outboxResult.processedCount;
      snapshot = applyAgentRunOutboxSideEffects({
        now,
        outboxResult,
        snapshot: snapshotWithAgentHubDispatch,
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
        runnableJob.receipt,
      );

      if (!receipt) {
        continue;
      }

      const tracedReceipt = traceWorkerConnectorReceipt(receipt, triggeredBy);
      const connectorResult = applyConnectorJobResultToSnapshot({
        actor: triggeredBy,
        job: runnableJob,
        jobKey,
        now,
        receipt: tracedReceipt,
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

  if (options.resourceRepository) {
    await Promise.all(
      snapshotsToPersist.map(({ snapshot, workspaceId }) =>
        persistWorkerSnapshotToResourceRepository({
          now,
          repository: options.resourceRepository as CognitiveOsResourceRepository,
          result,
          snapshot,
          workspaceId,
        }),
      ),
    );
  } else {
    await Promise.all(
      snapshotsToPersist.map(({ snapshot, workspaceId }) =>
        options.store.putSnapshot(workspaceId, {
          ...snapshot,
          backendWorkerCycles: [result, ...snapshot.backendWorkerCycles].slice(0, 50),
        }),
      ),
    );
  }

  return result;
}
