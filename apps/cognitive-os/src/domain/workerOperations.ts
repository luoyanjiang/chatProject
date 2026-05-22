import { summarizeProjectManagementConnectorJobs } from './selectors';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import { isWorkflowOutboxItemRetryable, summarizeWorkflowOutboxItems } from './workflowOutbox';
import type {
  AuditEvent,
  AgentRuntimeRun,
  BackendWorkerCycleRun,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobSummary,
} from './types';

export type WorkerOperationsHealth = 'healthy' | 'attention' | 'critical';

export interface WorkerOperationsFailureSignal {
  id: string;
  label: string;
  source: 'workflow_outbox' | 'connector_job' | 'agent_runtime';
  reason: string;
  nextRetryAt?: string;
}

export interface AgentRuntimeOperationsSummary {
  total: number;
  succeeded: number;
  failed: number;
  blocked: number;
  running: number;
  latestRunId?: string;
}

export interface WorkerOperationsOverview {
  health: WorkerOperationsHealth;
  pendingAutomationCount: number;
  dueRetryCount: number;
  deadLetterCount: number;
  manualInterventionCount: number;
  nextRetryAt?: string;
  approvalQueue: WorkerOperationsApprovalRequest[];
  latestBackendCycle?: BackendWorkerCycleRun;
  latestOutboxRun?: WorkflowOutboxWorkerRun;
  connectorSummary: ProjectManagementConnectorJobSummary;
  agentRuntimeSummary: AgentRuntimeOperationsSummary;
  outboxSummary: ReturnType<typeof summarizeWorkflowOutboxItems>;
  failureSignals: WorkerOperationsFailureSignal[];
  governanceSummary: WorkerOperationsGovernanceSummary;
}

export interface WorkerOperationsAuditTrace {
  id: string;
  action: AuditEvent['action'];
  actor: string;
  targetLabel: string;
  summary: string;
  createdAt: string;
  relatedRisk: 'normal' | 'high';
}

export interface WorkerOperationsGovernanceSummary {
  approvalRequiredCount: number;
  auditTraceCount: number;
  protectedResources: string[];
  recentAuditTraces: WorkerOperationsAuditTrace[];
}

export interface WorkerOperationsApprovalRequest {
  id: string;
  createdAt: string;
  operation: string;
  requestedBy: string;
  requiredRole: string;
  sourceType: WorkflowOutboxItem['sourceType'];
  status: WorkflowOutboxItem['status'];
  summary: string;
  reason?: string;
}

const isPastOrNow = (isoString: string | undefined, now: string) =>
  !!isoString && Date.parse(isoString) <= Date.parse(now);

const minIso = (values: Array<string | undefined>) =>
  values.filter((value): value is string => typeof value === 'string').sort()[0];

const isOutboxRetryDue = (item: WorkflowOutboxItem, now: string) =>
  isWorkflowOutboxItemRetryable(item) && isPastOrNow(item.nextAttemptAt, now);

const isConnectorRetryDue = (job: ProjectManagementConnectorJob, now: string) =>
  job.status === 'failed' && job.retryable && isPastOrNow(job.nextRunAt, now);

const buildFailureSignals = (
  workflowOutboxItems: WorkflowOutboxItem[],
  connectorJobs: ProjectManagementConnectorJob[],
  agentRuntimeRuns: AgentRuntimeRun[],
): WorkerOperationsFailureSignal[] => {
  const outboxSignals = workflowOutboxItems
    .filter((item) => item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter')
    .map((item) => ({
      id: item.id,
      label: `${item.kind} · ${item.status}`,
      source: 'workflow_outbox' as const,
      reason: item.blockedReason?.message ?? item.lastErrorMessage ?? '等待人工排查',
      nextRetryAt: item.nextAttemptAt,
    }));
  const connectorSignals = connectorJobs
    .filter((job) => job.status === 'failed' || job.status === 'blocked')
    .map((job) => ({
      id: job.id,
      label: `${job.targetSystem} · ${job.status}`,
      source: 'connector_job' as const,
      reason: job.lastErrorMessage ?? job.lastErrorCode ?? '等待 connector 回执',
      nextRetryAt: job.nextRunAt,
    }));
  const agentSignals = agentRuntimeRuns
    .filter((run) => run.status === 'failed' || run.status === 'blocked')
    .map((run) => ({
      id: run.id,
      label: `${run.taskKind} · ${run.status}`,
      source: 'agent_runtime' as const,
      reason: run.error ?? '等待 Agent Runtime 排查',
    }));

  return [...outboxSignals, ...connectorSignals, ...agentSignals].slice(0, 8);
};

const summarizeAgentRuntimeRuns = (runs: AgentRuntimeRun[]): AgentRuntimeOperationsSummary => {
  const latestRun = [...runs].sort((left, right) =>
    (right.completedAt ?? right.startedAt).localeCompare(left.completedAt ?? left.startedAt),
  )[0];

  return {
    total: runs.length,
    succeeded: runs.filter((run) => run.status === 'succeeded').length,
    failed: runs.filter((run) => run.status === 'failed').length,
    blocked: runs.filter((run) => run.status === 'blocked').length,
    running: runs.filter((run) => run.status === 'running' || run.status === 'queued').length,
    latestRunId: latestRun?.id,
  };
};

const highRiskAuditActions = new Set<AuditEvent['action']>([
  'action.approved',
  'project.approved',
  'handoff.sent',
  'connector.accepted',
  'governance.approval_approved',
  'governance.approval_rejected',
  'work_order.started',
  'learning.synced',
]);

const buildGovernanceSummary = (
  workflowOutboxItems: WorkflowOutboxItem[],
  auditEvents: AuditEvent[],
): WorkerOperationsGovernanceSummary => ({
  approvalRequiredCount: workflowOutboxItems.filter(
    (item) => item.kind === 'human_approval' && item.status !== 'succeeded',
  ).length,
  auditTraceCount: auditEvents.length,
  protectedResources: ['channel_members', 'actions', 'knowledge_candidates', 'workflow_outbox_items', 'audit_events'],
  recentAuditTraces: auditEvents.slice(0, 6).map((event) => ({
    id: event.id,
    action: event.action,
    actor: event.actor,
    targetLabel: `${event.targetType}:${event.targetId}`,
    summary: event.summary,
    createdAt: event.createdAt,
    relatedRisk: highRiskAuditActions.has(event.action) ? 'high' : 'normal',
  })),
});

const payloadText = (payload: Record<string, unknown>, key: string, fallback: string) =>
  typeof payload[key] === 'string' ? payload[key] : fallback;

const buildApprovalQueue = (workflowOutboxItems: WorkflowOutboxItem[]): WorkerOperationsApprovalRequest[] =>
  workflowOutboxItems
    .filter((item) => item.kind === 'human_approval' && item.status !== 'succeeded')
    .map((item) => ({
      id: item.id,
      createdAt: item.createdAt,
      operation: payloadText(item.payload, 'operation', payloadText(item.payload, 'decision', item.kind)),
      requestedBy: payloadText(item.payload, 'actor', payloadText(item.payload, 'approver', 'unknown')),
      requiredRole: payloadText(item.payload, 'requiredRole', 'approval_operator'),
      sourceType: item.sourceType,
      status: item.status,
      summary: item.summary,
      reason: payloadText(item.payload, 'reason', item.blockedReason?.message ?? item.lastErrorMessage ?? ''),
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 8);

export function buildWorkerOperationsOverview({
  auditEvents = [],
  agentRuntimeRuns = [],
  backendWorkerCycles,
  connectorJobs,
  now,
  workflowOutboxItems,
  workflowOutboxWorkerRuns,
}: {
  auditEvents?: AuditEvent[];
  agentRuntimeRuns?: AgentRuntimeRun[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  connectorJobs: ProjectManagementConnectorJob[];
  now: string;
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
}): WorkerOperationsOverview {
  const outboxSummary = summarizeWorkflowOutboxItems(workflowOutboxItems);
  const connectorSummary = summarizeProjectManagementConnectorJobs(connectorJobs);
  const agentRuntimeSummary = summarizeAgentRuntimeRuns(agentRuntimeRuns);
  const dueOutboxRetryCount = workflowOutboxItems.filter((item) => isOutboxRetryDue(item, now)).length;
  const dueConnectorRetryCount = connectorJobs.filter((job) => isConnectorRetryDue(job, now)).length;
  const manualInterventionCount = outboxSummary.blocked + outboxSummary.deadLetter + connectorSummary.blocked;
  const dueRetryCount = dueOutboxRetryCount + dueConnectorRetryCount;
  const hasFailedWork =
    outboxSummary.failed > 0 ||
    connectorSummary.failed > 0 ||
    connectorSummary.retryable > 0 ||
    agentRuntimeSummary.failed > 0;
  const health: WorkerOperationsHealth =
    manualInterventionCount > 0
      ? 'critical'
      : hasFailedWork || dueRetryCount > 0
        ? 'attention'
        : 'healthy';

  return {
    health,
    pendingAutomationCount: outboxSummary.queued + connectorSummary.queued,
    dueRetryCount,
    deadLetterCount: outboxSummary.deadLetter,
    manualInterventionCount,
    nextRetryAt: minIso([
      ...workflowOutboxItems.map((item) => item.nextAttemptAt),
      ...connectorJobs.map((job) => job.nextRunAt),
    ]),
    approvalQueue: buildApprovalQueue(workflowOutboxItems),
    latestBackendCycle: backendWorkerCycles[0],
    latestOutboxRun: workflowOutboxWorkerRuns[0],
    connectorSummary,
    agentRuntimeSummary,
    outboxSummary,
    failureSignals: buildFailureSignals(workflowOutboxItems, connectorJobs, agentRuntimeRuns),
    governanceSummary: buildGovernanceSummary(workflowOutboxItems, auditEvents),
  };
}
