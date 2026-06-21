import { summarizeProjectManagementConnectorJobs } from './selectors';
import {
  buildProjectStatusOperationsEntries,
  isProjectStatusCallbackOverdue,
  projectStatusCallbackEvents,
  summarizeProjectStatusOperations,
} from './projectStatusOperations';
import { buildFailureSignals } from './workerFailureSignals';
import {
  buildApprovalHistory,
  buildApprovalQueue,
  buildGovernanceSummary,
} from './workerGovernanceOperations';
import {
  buildConnectorWorkerDeploymentSummary,
  buildWorkflowWorkerDeploymentSummary,
} from './workerDeploymentOperations';
import {
  buildInnovationSummary,
  buildResourceMutationAuditTrail,
  sortResourceMutationReceipts,
  summarizeActionsByOriginType,
  summarizeAgentRuntimeRuns,
  summarizeChannelWorkflowRuns,
  summarizeConnectorRemediationRecords,
  summarizeResourceMutationReceipts,
} from './workerOperationsSummaries';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import { isWorkflowOutboxItemRetryable, summarizeWorkflowOutboxItems } from './workflowOutbox';
import type {
  AuditEvent,
  ActionItem,
  AgentTraceProjection,
  AgentRuntimeRun,
  BackendWorkerCycleRun,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ConnectorRemediationKind,
  ConnectorRemediationRecord,
  ConnectorRemediationStatus,
  ConnectorWorkerRun,
  KnowledgeInteractionRecord,
  Opportunity,
  ProductionWorkOrder,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobSummary,
  ProjectManagementTargetSystem,
  Signal,
} from './types';

export type WorkerOperationsHealth = 'healthy' | 'attention' | 'critical';

export interface WorkerOperationsFailureSignal {
  id: string;
  label: string;
  affectedObjectLabel: string;
  ownerRole: string;
  retryable: boolean;
  severity: 'attention' | 'critical';
  source:
    | 'workflow_outbox'
    | 'connector_job'
    | 'agent_runtime'
    | 'backend_resource'
    | 'knowledge_platform'
    | 'innovation_signal'
    | 'project_status';
  reason: string;
  nextRetryAt?: string;
  errorCode?: string;
  errorClassLabel?: string;
  remediationKind?: ConnectorRemediationKind;
  remediationLabel?: string;
  remediationDetail?: string;
}

export interface AgentRuntimeOperationsSummary {
  total: number;
  succeeded: number;
  failed: number;
  blocked: number;
  running: number;
  latestRunId?: string;
}

export interface ResourceMutationOperationsSummary {
  total: number;
  succeeded: number;
  partial: number;
  failed: number;
  idempotentReplays: number;
  latestReceiptId?: string;
}

export interface ResourceMutationAuditTrailEntry {
  id: string;
  operation: string;
  status: BackendResourceMutationBatchReceipt['status'];
  completedAt: string;
  health: WorkerOperationsHealth;
  affectedTables: string[];
  affectedResources: string[];
  affectedResourceCount: number;
  succeededCount: number;
  failedCount: number;
  skippedCount: number;
  replayCount: number;
  replayLabel: string;
  failedStepLabel?: string;
  skippedStepIds: string[];
  idempotencyKey: string;
}

export interface ActionOperationsSummary {
  total: number;
  suggested: number;
  needsHuman: number;
  running: number;
  blocked: number;
  completed: number;
}

export type ValidationExperimentActionOperationsSummary = ActionOperationsSummary;

export interface ProjectStatusOperationsSummary {
  callbacksReceived: number;
  syncedProjects: number;
  readyForReview: number;
  blockedOrFailed: number;
  waitingForCallback: number;
  callbackOverdue: number;
  pollingRuns: number;
  pollingFailures: number;
  totalWorkOrders: number;
  completedWorkOrders: number;
  documentSyncRate: number;
  latestCallbackAt?: string;
  latestPollingRunAt?: string;
}

export interface ProjectStatusOperationsEntry {
  id: string;
  ideaId?: string;
  pipelineId?: string;
  projectPackageId?: string;
  targetSystem: ProjectManagementConnectorJob['targetSystem'];
  status: ProjectManagementConnectorJob['status'] | NonNullable<ProjectManagementConnectorJob['receipt']>['status'];
  readiness: 'ready_for_review' | 'in_progress' | 'blocked' | 'failed' | 'waiting_for_callback';
  externalProjectId?: string;
  completedWorkOrders: number;
  totalWorkOrders: number;
  documentSyncRate: number;
  latestCallbackAt?: string;
  blockedReason?: string;
  nextAction: string;
}

export interface WorkflowWorkerDeploymentSummary {
  activeLeaseCount: number;
  deadLetterCount: number;
  failedRunCount: number;
  health: WorkerOperationsHealth;
  latestHeartbeatAt?: string;
  latestWorkerId?: string;
  queueDepth: number;
  retryCount: number;
  retryScheduledCount: number;
  staleWorkerCount: number;
}

export interface ConnectorWorkerDeploymentSummary {
  activeLeaseCount: number;
  deadLetterCount: number;
  failedRunCount: number;
  health: WorkerOperationsHealth;
  latestHeartbeatAt?: string;
  latestWorkerId?: string;
  queueDepth: number;
  retryCount: number;
  retryScheduledCount: number;
  staleWorkerCount: number;
}

export interface ConnectorRemediationOperationsSummary {
  byKind: Partial<Record<ConnectorRemediationKind, number>>;
  byStatus: Record<ConnectorRemediationStatus, number>;
  byTargetSystem: Partial<Record<ProjectManagementTargetSystem, number>>;
  recentRecords: ConnectorRemediationRecord[];
  replayQueuedCount: number;
  replayTriggeredCount: number;
  total: number;
  unresolvedCount: number;
  unresolvedRecords: ConnectorRemediationRecord[];
}

export type WorkflowRunOperatorAction =
  | 'collect_user_input'
  | 'inspect_failure'
  | 'monitor'
  | 'none'
  | 'record_external_receipt'
  | 'retry_run';

export interface WorkflowRunOperationsEntry {
  id: string;
  channelId: string;
  completedAt?: string;
  draftId: string;
  failedStepCount: number;
  failureReason?: string;
  nextOperatorAction: WorkflowRunOperatorAction;
  retryAvailable: boolean;
  retryCount: number;
  sourceRefs: string[];
  startedAt: string;
  status: ChannelWorkflowRunStatus;
  title: string;
  trigger: string;
  waitingStepCount: number;
}

export interface WorkflowRunOperationsSummary {
  attentionRuns: WorkflowRunOperationsEntry[];
  byStatus: Record<ChannelWorkflowRunStatus, number>;
  operatorAttentionCount: number;
  recentRuns: WorkflowRunOperationsEntry[];
  retryable: number;
  total: number;
  waitingExternalReceipt: number;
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
  workflowWorkerDeployment: WorkflowWorkerDeploymentSummary;
  connectorWorkerDeployment: ConnectorWorkerDeploymentSummary;
  connectorSummary: ProjectManagementConnectorJobSummary;
  connectorRemediationSummary: ConnectorRemediationOperationsSummary;
  agentRuntimeSummary: AgentRuntimeOperationsSummary;
  workflowRunSummary: WorkflowRunOperationsSummary;
  resourceMutationSummary: ResourceMutationOperationsSummary;
  validationExperimentSummary: ValidationExperimentActionOperationsSummary;
  researchPlaybookTaskSummary: ActionOperationsSummary;
  recentResourceMutationReceipts: BackendResourceMutationBatchReceipt[];
  resourceMutationAuditTrail: ResourceMutationAuditTrailEntry[];
  outboxSummary: ReturnType<typeof summarizeWorkflowOutboxItems>;
  failureSignals: WorkerOperationsFailureSignal[];
  governanceSummary: WorkerOperationsGovernanceSummary;
  approvalHistory: WorkerOperationsApprovalHistoryEntry[];
  innovationSummary: InnovationOperationsSummary;
  projectStatusSummary: ProjectStatusOperationsSummary;
  projectStatusProjects: ProjectStatusOperationsEntry[];
}

export type WorkerHealthProbeStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface WorkerHealthProbeComponent {
  status: WorkerHealthProbeStatus;
  activeLeaseCount?: number;
  callbackOverdue?: number;
  deadLetterCount?: number;
  failedRunCount?: number;
  latestHeartbeatAt?: string;
  pollingFailures?: number;
  queueDepth?: number;
  retryCount?: number;
  staleWorkerCount?: number;
  waitingForCallback?: number;
}

export interface WorkerHealthProbe {
  checkedAt: string;
  ok: boolean;
  status: WorkerHealthProbeStatus;
  workspaceId: string;
  components: {
    approvals: WorkerHealthProbeComponent & { queueDepth: number };
    connectorWorker: WorkerHealthProbeComponent & {
      deadLetterCount: number;
      failedRunCount: number;
      queueDepth: number;
    };
    projectStatus: WorkerHealthProbeComponent & {
      callbackOverdue: number;
      pollingFailures: number;
      waitingForCallback: number;
    };
    workflowOutbox: WorkerHealthProbeComponent & {
      deadLetterCount: number;
      failedRunCount: number;
      queueDepth: number;
    };
  };
  failureSignals: Array<Pick<WorkerOperationsFailureSignal, 'id' | 'label' | 'ownerRole' | 'reason' | 'severity'>>;
  summary: {
    deadLetterCount: number;
    dueRetryCount: number;
    manualInterventionCount: number;
    pendingAutomationCount: number;
  };
}

export interface InnovationOperationsSummary {
  signals: {
    total: number;
    restricted: number;
    highHeat: number;
    pendingHumanReview: number;
  };
  opportunities: {
    total: number;
    readyForProject: number;
    inProject: number;
    reviewing: number;
    archivedOrDismissed: number;
  };
  knowledgeInteractions: {
    total: number;
    failed: number;
    pending: number;
    synced: number;
  };
  agentTraces: {
    total: number;
    highRisk: number;
    approvalRequired: number;
  };
}

export interface InnovationOperationsReadModel {
  failureSignals: WorkerOperationsFailureSignal[];
  summary: InnovationOperationsSummary;
}

export interface WorkerOperationsAuditTrace {
  id: string;
  action: AuditEvent['action'];
  actor: string;
  channelId?: string;
  metadata?: Record<string, unknown>;
  permissionScope?: string[];
  result?: string;
  sessionId?: string;
  sourceRefs?: string[];
  targetId: string;
  targetLabel: string;
  targetType: AuditEvent['targetType'];
  summary: string;
  createdAt: string;
  timestamp: string;
  relatedRisk: 'normal' | 'high';
}

export interface WorkerOperationsSearchAnswerTraceEntry {
  id: string;
  actor: string;
  createdAt: string;
  filteredCandidateCount: number;
  filteredPermissionScope: string[];
  permissionTraceAvailable: boolean;
  query: string;
  selectedCitationCount: number;
  sourceRefs?: string[];
  summary: string;
  targetId: string;
  visibleCandidateCount: number;
  visiblePermissionScope: string[];
}

export interface WorkerOperationsSearchAnswerTraceSummary {
  filteredCandidateCount: number;
  filteredPermissionScope: string[];
  permissionTraceAvailableCount: number;
  recentAnswers: WorkerOperationsSearchAnswerTraceEntry[];
  selectedCitationCount: number;
  total: number;
  visibleCandidateCount: number;
}

export interface WorkerOperationsGovernanceSummary {
  approvalRequiredCount: number;
  auditTraceCount: number;
  protectedResources: string[];
  recentAuditTraces: WorkerOperationsAuditTrace[];
  searchAnswerTrace: WorkerOperationsSearchAnswerTraceSummary;
  workArtifactDiscovery: WorkerOperationsWorkArtifactGovernanceSummary;
}

export interface WorkerOperationsWorkArtifactGovernanceFinding {
  id: string;
  actor: string;
  artifactType: 'canvas_block' | 'list_item' | 'unknown';
  channelId?: string;
  createdAt: string;
  evidencePreview?: string;
  exportEligibility: 'blocked' | 'eligible' | 'review_required';
  hook: 'discovery' | 'dlp';
  legalHoldRecommended: boolean;
  policyId: string;
  recommendedAction: 'preserve_evidence' | 'restrict_export' | 'review_before_share' | 'unknown';
  retentionCategory: 'evidence' | 'regulated' | 'standard';
  severity: 'info' | 'restricted' | 'review';
  sourceRefs?: string[];
  summary: string;
  targetId: string;
  targetType: AuditEvent['targetType'];
}

export interface WorkerOperationsWorkArtifactGovernanceSummary {
  byExportEligibility: Record<'blocked' | 'eligible' | 'review_required', number>;
  byHook: Record<'discovery' | 'dlp', number>;
  byRecommendedAction: Record<'preserve_evidence' | 'restrict_export' | 'review_before_share' | 'unknown', number>;
  byRetentionCategory: Record<'evidence' | 'regulated' | 'standard', number>;
  bySeverity: Record<'info' | 'restricted' | 'review', number>;
  legalHoldRecommendedCount: number;
  operatorAttentionCount: number;
  recentFindings: WorkerOperationsWorkArtifactGovernanceFinding[];
  total: number;
}

export interface WorkerOperationsApprovalRequest {
  id: string;
  channelId?: string;
  createdAt: string;
  operation: string;
  requestedBy: string;
  requestedActionLabel: string;
  requiredRole: string;
  sourceType: WorkflowOutboxItem['sourceType'];
  status: WorkflowOutboxItem['status'];
  summary: string;
  targetId?: string;
  targetType?: string;
  reason?: string;
}

export interface WorkerOperationsApprovalHistoryEntry extends WorkerOperationsApprovalRequest {
  decision: 'approved' | 'rejected';
  reviewedAt: string;
  reviewedBy: string;
  reviewedById?: string;
  rejectionReason?: string;
}

const isPastOrNow = (isoString: string | undefined, now: string) =>
  !!isoString && Date.parse(isoString) <= Date.parse(now);

const degradeStatus = (...statuses: WorkerHealthProbeStatus[]): WorkerHealthProbeStatus => {
  if (statuses.includes('unhealthy')) {
    return 'unhealthy';
  }

  if (statuses.includes('degraded')) {
    return 'degraded';
  }

  return 'healthy';
};

const statusFromOperationsHealth = (health: WorkerOperationsHealth): WorkerHealthProbeStatus =>
  health === 'critical' ? 'unhealthy' : health === 'attention' ? 'degraded' : 'healthy';

const statusFromOperationalCounts = ({
  criticalCount = 0,
  degradedCount = 0,
}: {
  criticalCount?: number;
  degradedCount?: number;
}): WorkerHealthProbeStatus => (criticalCount > 0 ? 'unhealthy' : degradedCount > 0 ? 'degraded' : 'healthy');

const minIso = (values: Array<string | undefined>) =>
  values.filter((value): value is string => typeof value === 'string').sort()[0];

const isOutboxRetryDue = (item: WorkflowOutboxItem, now: string) =>
  isWorkflowOutboxItemRetryable(item) && isPastOrNow(item.nextAttemptAt, now);

const isConnectorRetryDue = (job: ProjectManagementConnectorJob, now: string) =>
  job.status === 'failed' && job.retryable && isPastOrNow(job.nextRunAt, now);





export function buildWorkerOperationsOverview({
  actions = [],
  auditEvents = [],
  agentTraceProjection,
  agentRuntimeRuns = [],
  backendResourceMutationReceipts = [],
  backendWorkerCycles,
  channelWorkflowRuns = [],
  connectorJobs,
  connectorRemediationRecords = [],
  connectorWorkerRuns = [],
  knowledgeInteractions = [],
  now,
  opportunities = [],
  productionWorkOrders = [],
  signals = [],
  workflowOutboxItems,
  workflowOutboxWorkerRuns,
}: {
  actions?: ActionItem[];
  auditEvents?: AuditEvent[];
  agentTraceProjection?: AgentTraceProjection;
  agentRuntimeRuns?: AgentRuntimeRun[];
  backendResourceMutationReceipts?: BackendResourceMutationBatchReceipt[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  channelWorkflowRuns?: ChannelWorkflowRun[];
  connectorJobs: ProjectManagementConnectorJob[];
  connectorRemediationRecords?: ConnectorRemediationRecord[];
  connectorWorkerRuns?: ConnectorWorkerRun[];
  knowledgeInteractions?: KnowledgeInteractionRecord[];
  now: string;
  opportunities?: Opportunity[];
  productionWorkOrders?: ProductionWorkOrder[];
  signals?: Signal[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
}): WorkerOperationsOverview {
  const outboxSummary = summarizeWorkflowOutboxItems(workflowOutboxItems);
  const connectorSummary = summarizeProjectManagementConnectorJobs(connectorJobs);
  const connectorRemediationSummary = summarizeConnectorRemediationRecords(connectorRemediationRecords);
  const agentRuntimeSummary = summarizeAgentRuntimeRuns(agentRuntimeRuns);
  const workflowRunSummary = summarizeChannelWorkflowRuns(channelWorkflowRuns);
  const resourceMutationSummary = summarizeResourceMutationReceipts(backendResourceMutationReceipts);
  const validationExperimentSummary = summarizeActionsByOriginType(actions, 'ValidationExperiment');
  const researchPlaybookTaskSummary = summarizeActionsByOriginType(actions, 'ResearchPlaybookTask');
  const projectStatusSummary = summarizeProjectStatusOperations({
    auditEvents,
    connectorJobs,
    now,
    productionWorkOrders,
  });
  const projectStatusProjects = buildProjectStatusOperationsEntries({
    auditEvents,
    connectorJobs,
    productionWorkOrders,
  });
  const projectStatusJobIds = new Set(projectStatusCallbackEvents(auditEvents).map((event) => event.targetId));
  const overdueProjectStatusCount = connectorJobs.filter((job) =>
    isProjectStatusCallbackOverdue(job, projectStatusJobIds, now),
  ).length;
  const recentResourceMutationReceipts = sortResourceMutationReceipts(backendResourceMutationReceipts).slice(0, 6);
  const resourceMutationAuditTrail = buildResourceMutationAuditTrail(backendResourceMutationReceipts);
  const dueOutboxRetryCount = workflowOutboxItems.filter((item) => isOutboxRetryDue(item, now)).length;
  const dueConnectorRetryCount = connectorJobs.filter((job) => isConnectorRetryDue(job, now)).length;
  const backendResourceFailureCount = auditEvents.filter((event) => event.action === 'backend_resource.mutation_failed').length;
  const failedResourceMutationReceiptCount = resourceMutationSummary.partial + resourceMutationSummary.failed;
  const manualInterventionCount =
    outboxSummary.blocked + outboxSummary.deadLetter + connectorSummary.blocked + connectorSummary.deadLetter;
  const dueRetryCount = dueOutboxRetryCount + dueConnectorRetryCount;
  const hasFailedWork =
    outboxSummary.failed > 0 ||
    connectorSummary.failed > 0 ||
    connectorSummary.retryable > 0 ||
    agentRuntimeSummary.failed > 0 ||
    backendResourceFailureCount > 0 ||
    failedResourceMutationReceiptCount > 0 ||
    overdueProjectStatusCount > 0;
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
    deadLetterCount: outboxSummary.deadLetter + connectorSummary.deadLetter,
    manualInterventionCount,
    nextRetryAt: minIso([
      ...workflowOutboxItems.map((item) => item.nextAttemptAt),
      ...connectorJobs.map((job) => job.nextRunAt),
    ]),
    approvalQueue: buildApprovalQueue(workflowOutboxItems),
    latestBackendCycle: backendWorkerCycles[0],
    latestOutboxRun: workflowOutboxWorkerRuns[0],
    workflowWorkerDeployment: buildWorkflowWorkerDeploymentSummary({
      deadLetterCount: outboxSummary.deadLetter,
      health,
      now,
      retryCount: dueOutboxRetryCount,
      workflowOutboxItems,
      workflowOutboxWorkerRuns,
    }),
    connectorWorkerDeployment: buildConnectorWorkerDeploymentSummary({
      connectorJobs,
      connectorWorkerRuns,
      deadLetterCount: connectorSummary.deadLetter,
      health,
      now,
      retryCount: dueConnectorRetryCount,
    }),
    connectorSummary,
    connectorRemediationSummary,
    agentRuntimeSummary,
    workflowRunSummary,
    resourceMutationSummary,
    validationExperimentSummary,
    researchPlaybookTaskSummary,
    recentResourceMutationReceipts,
    resourceMutationAuditTrail,
    outboxSummary,
    failureSignals: buildFailureSignals(
      workflowOutboxItems,
      connectorJobs,
      agentRuntimeRuns,
      auditEvents,
      backendResourceMutationReceipts,
      knowledgeInteractions,
      opportunities,
      signals,
      now,
    ),
    governanceSummary: buildGovernanceSummary(workflowOutboxItems, auditEvents),
    approvalHistory: buildApprovalHistory(workflowOutboxItems),
    innovationSummary: buildInnovationSummary({
      agentTraceProjection,
      knowledgeInteractions,
      opportunities,
      signals,
    }),
    projectStatusSummary,
    projectStatusProjects,
  };
}

export function buildWorkerHealthProbe(
  overview: WorkerOperationsOverview,
  {
    checkedAt,
    workspaceId,
  }: {
    checkedAt: string;
    workspaceId: string;
  },
): WorkerHealthProbe {
  const workflowOutboxStatus = statusFromOperationalCounts({
    criticalCount:
      overview.workflowWorkerDeployment.deadLetterCount + overview.workflowWorkerDeployment.failedRunCount,
    degradedCount:
      overview.workflowWorkerDeployment.retryCount +
      overview.workflowWorkerDeployment.staleWorkerCount +
      overview.workflowWorkerDeployment.activeLeaseCount,
  });
  const connectorWorkerStatus = statusFromOperationalCounts({
    criticalCount:
      overview.connectorWorkerDeployment.deadLetterCount + overview.connectorWorkerDeployment.failedRunCount,
    degradedCount:
      overview.connectorWorkerDeployment.retryCount +
      overview.connectorWorkerDeployment.staleWorkerCount +
      overview.connectorWorkerDeployment.activeLeaseCount,
  });
  const projectStatusStatus = statusFromOperationalCounts({
    criticalCount: overview.projectStatusSummary.blockedOrFailed + overview.projectStatusSummary.pollingFailures,
    degradedCount: overview.projectStatusSummary.waitingForCallback + overview.projectStatusSummary.callbackOverdue,
  });
  const approvalsStatus = statusFromOperationalCounts({
    degradedCount: overview.approvalQueue.length,
  });
  const status = degradeStatus(
    statusFromOperationsHealth(overview.health),
    workflowOutboxStatus,
    connectorWorkerStatus,
    projectStatusStatus,
    approvalsStatus,
  );

  return {
    checkedAt,
    components: {
      approvals: {
        queueDepth: overview.approvalQueue.length,
        status: approvalsStatus,
      },
      connectorWorker: {
        activeLeaseCount: overview.connectorWorkerDeployment.activeLeaseCount,
        deadLetterCount: overview.connectorWorkerDeployment.deadLetterCount,
        failedRunCount: overview.connectorWorkerDeployment.failedRunCount,
        latestHeartbeatAt: overview.connectorWorkerDeployment.latestHeartbeatAt,
        queueDepth: overview.connectorWorkerDeployment.queueDepth,
        retryCount: overview.connectorWorkerDeployment.retryCount,
        staleWorkerCount: overview.connectorWorkerDeployment.staleWorkerCount,
        status: connectorWorkerStatus,
      },
      projectStatus: {
        callbackOverdue: overview.projectStatusSummary.callbackOverdue,
        pollingFailures: overview.projectStatusSummary.pollingFailures,
        status: projectStatusStatus,
        waitingForCallback: overview.projectStatusSummary.waitingForCallback,
      },
      workflowOutbox: {
        activeLeaseCount: overview.workflowWorkerDeployment.activeLeaseCount,
        deadLetterCount: overview.workflowWorkerDeployment.deadLetterCount,
        failedRunCount: overview.workflowWorkerDeployment.failedRunCount,
        latestHeartbeatAt: overview.workflowWorkerDeployment.latestHeartbeatAt,
        queueDepth: overview.workflowWorkerDeployment.queueDepth,
        retryCount: overview.workflowWorkerDeployment.retryCount,
        staleWorkerCount: overview.workflowWorkerDeployment.staleWorkerCount,
        status: workflowOutboxStatus,
      },
    },
    failureSignals: overview.failureSignals.slice(0, 5).map((signal) => ({
      id: signal.id,
      label: signal.label,
      ownerRole: signal.ownerRole,
      reason: signal.reason,
      severity: signal.severity,
    })),
    ok: status !== 'unhealthy',
    status,
    summary: {
      deadLetterCount: overview.deadLetterCount,
      dueRetryCount: overview.dueRetryCount,
      manualInterventionCount: overview.manualInterventionCount,
      pendingAutomationCount: overview.pendingAutomationCount,
    },
    workspaceId,
  };
}

const innovationFailureSignalSources = new Set<WorkerOperationsFailureSignal['source']>([
  'innovation_signal',
  'knowledge_platform',
]);

export function mergeInnovationOperationsReadModel(
  overview: WorkerOperationsOverview,
  readModel?: InnovationOperationsReadModel,
): WorkerOperationsOverview {
  if (!readModel) {
    return overview;
  }

  return {
    ...overview,
    failureSignals: [
      ...overview.failureSignals.filter((signal) => !innovationFailureSignalSources.has(signal.source)),
      ...readModel.failureSignals,
    ],
    innovationSummary: readModel.summary,
  };
}

export function resolveEffectiveWorkerOperationsOverview({
  backendInnovationOperations,
  backendWorkerOperationsOverview,
  localOverview,
}: {
  backendInnovationOperations?: InnovationOperationsReadModel;
  backendWorkerOperationsOverview?: WorkerOperationsOverview;
  localOverview: WorkerOperationsOverview;
}): WorkerOperationsOverview {
  return mergeInnovationOperationsReadModel(
    backendWorkerOperationsOverview ?? localOverview,
    backendInnovationOperations,
  );
}
