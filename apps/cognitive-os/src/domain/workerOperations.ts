import { summarizeProjectManagementConnectorJobs } from './selectors';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import { isWorkflowOutboxItemRetryable, summarizeWorkflowOutboxItems } from './workflowOutbox';
import type {
  AuditEvent,
  ActionItem,
  AgentTraceProjection,
  AgentRuntimeRun,
  BackendWorkerCycleRun,
  ConnectorWorkerRun,
  KnowledgeInteractionRecord,
  Opportunity,
  ProductionWorkOrder,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobSummary,
  Signal,
} from './types';

export type WorkerOperationsHealth = 'healthy' | 'attention' | 'critical';
export type WorkerOperationsRemediationKind =
  | 'fix_configuration'
  | 'fix_auth'
  | 'wait_rate_limit'
  | 'repair_data'
  | 'manual_reconcile'
  | 'retry_external'
  | 'human_review';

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
  remediationKind?: WorkerOperationsRemediationKind;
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
  agentRuntimeSummary: AgentRuntimeOperationsSummary;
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

const opportunityLabelById = (opportunities: Opportunity[]) =>
  new Map(opportunities.map((opportunity) => [opportunity.id, opportunity.title]));

const projectStatusCallbackEvents = (auditEvents: AuditEvent[]) =>
  auditEvents.filter((event) => event.action === 'project_management.status_callback_received');

const projectStatusPollingRunEvents = (auditEvents: AuditEvent[]) =>
  auditEvents.filter((event) => event.action === 'project_management.status_polling_run');

const hasProjectStatusReceipt = (job: ProjectManagementConnectorJob) =>
  job.receipt?.errorCode?.startsWith('PROJECT_STATUS_') ?? false;

const isAcceptedExternalProjectJob = (job: ProjectManagementConnectorJob) =>
  job.receipt?.status === 'accepted' && typeof job.receipt.externalProjectId === 'string';

const projectStatusCallbackSlaMs = 24 * 60 * 60 * 1000;

const isProjectStatusOperationsJob = (
  job: ProjectManagementConnectorJob,
  projectStatusJobIds: Set<string>,
) => projectStatusJobIds.has(job.id) || hasProjectStatusReceipt(job) || isAcceptedExternalProjectJob(job);

const isProjectStatusCallbackOverdue = (
  job: ProjectManagementConnectorJob,
  projectStatusJobIds: Set<string>,
  now: string,
) =>
  isAcceptedExternalProjectJob(job) &&
  !projectStatusJobIds.has(job.id) &&
  Date.parse(job.updatedAt) <= Date.parse(now) - projectStatusCallbackSlaMs;

const projectStatusExpectedDocumentCount = 3;

const pipelineIdFromProjectStatusJob = (job: ProjectManagementConnectorJob) =>
  job.adapterPayloadId.match(/handoff-(pipeline-.+)$/)?.[1];

const projectPackageIdFromPipelineId = (pipelineId: string | undefined) =>
  pipelineId?.replace(/^pipeline-/, '');

const ideaIdFromProjectPackageId = (projectPackageId: string | undefined) =>
  projectPackageId?.replace(/^pip-/, '');

const projectStatusWorkOrdersForJob = (
  job: ProjectManagementConnectorJob,
  productionWorkOrders: ProductionWorkOrder[],
) => {
  const pipelineId = pipelineIdFromProjectStatusJob(job);
  const externalItemKeys = new Set((job.receipt?.externalItemIds ?? []).map((item) => item.externalKey));

  return productionWorkOrders.filter(
    (workOrder) =>
      (pipelineId && workOrder.pipelineId === pipelineId) ||
      externalItemKeys.has(workOrder.taskId) ||
      externalItemKeys.has(workOrder.id),
  );
};

const isProjectStatusReadyForReview = (
  job: ProjectManagementConnectorJob,
  productionWorkOrders: ProductionWorkOrder[],
) => {
  const workOrders = projectStatusWorkOrdersForJob(job, productionWorkOrders);
  const documentsSynced = (job.receipt?.externalDocumentIds.length ?? 0) >= projectStatusExpectedDocumentCount;

  return workOrders.length > 0 && workOrders.every((workOrder) => workOrder.status === 'completed') && documentsSynced;
};

const documentSyncRateForProjectStatusJob = (job: ProjectManagementConnectorJob) =>
  Math.min(100, Math.round(((job.receipt?.externalDocumentIds.length ?? 0) / projectStatusExpectedDocumentCount) * 100));

const latestCallbackAtByProjectStatusJobId = (auditEvents: AuditEvent[]) => {
  const latestByJobId = new Map<string, string>();

  for (const event of projectStatusCallbackEvents(auditEvents)) {
    const current = latestByJobId.get(event.targetId);
    if (!current || event.createdAt > current) {
      latestByJobId.set(event.targetId, event.createdAt);
    }
  }

  return latestByJobId;
};

const projectStatusReadiness = (
  job: ProjectManagementConnectorJob,
  productionWorkOrders: ProductionWorkOrder[],
  hasStatusCallback: boolean,
): ProjectStatusOperationsEntry['readiness'] => {
  const status = job.receipt?.status ?? job.status;

  if (status === 'blocked') return 'blocked';
  if (status === 'failed') return 'failed';
  if (status === 'accepted' && !hasStatusCallback) return 'waiting_for_callback';
  if (isProjectStatusReadyForReview(job, productionWorkOrders)) return 'ready_for_review';
  if (status === 'accepted' || job.status === 'succeeded') return 'in_progress';
  return 'waiting_for_callback';
};

const projectStatusNextAction = (
  readiness: ProjectStatusOperationsEntry['readiness'],
  job: ProjectManagementConnectorJob,
  completedWorkOrders: number,
  totalWorkOrders: number,
  hasStatusCallback: boolean,
): string => {
  if (readiness === 'ready_for_review') return '生成复盘分析并邀请项目成员';
  if (readiness === 'blocked') return '排查外部项目阻塞原因';
  if (readiness === 'failed') return job.retryable ? '等待重试或手动重跑回写' : '人工排查项目状态回写失败';
  if (isAcceptedExternalProjectJob(job) && !hasStatusCallback) return '催办项目管理系统状态回写';
  if (completedWorkOrders < totalWorkOrders) return '等待生产工单完成';
  if ((job.receipt?.externalDocumentIds.length ?? 0) < projectStatusExpectedDocumentCount) return '补齐外部项目文档回写';
  return '等待项目管理系统下一次状态回写';
};

const buildProjectStatusOperationsEntries = ({
  auditEvents,
  connectorJobs,
  productionWorkOrders,
}: {
  auditEvents: AuditEvent[];
  connectorJobs: ProjectManagementConnectorJob[];
  productionWorkOrders: ProductionWorkOrder[];
}): ProjectStatusOperationsEntry[] => {
  const projectStatusJobIds = new Set(projectStatusCallbackEvents(auditEvents).map((event) => event.targetId));
  const latestCallbackByJobId = latestCallbackAtByProjectStatusJobId(auditEvents);

  return connectorJobs
    .filter((job) => isProjectStatusOperationsJob(job, projectStatusJobIds))
    .map((job) => {
      const pipelineId = pipelineIdFromProjectStatusJob(job);
      const projectPackageId = projectPackageIdFromPipelineId(pipelineId);
      const hasStatusCallback = projectStatusJobIds.has(job.id);
      const workOrders = projectStatusWorkOrdersForJob(job, productionWorkOrders);
      const completedWorkOrders = workOrders.filter((workOrder) => workOrder.status === 'completed').length;
      const documentSyncRate = documentSyncRateForProjectStatusJob(job);
      const readiness = projectStatusReadiness(job, productionWorkOrders, hasStatusCallback);

      return {
        id: job.id,
        ideaId: ideaIdFromProjectPackageId(projectPackageId),
        pipelineId,
        projectPackageId,
        targetSystem: job.targetSystem,
        status: job.receipt?.status ?? job.status,
        readiness,
        externalProjectId: job.receipt?.externalProjectId,
        completedWorkOrders,
        totalWorkOrders: workOrders.length,
        documentSyncRate,
        latestCallbackAt: latestCallbackByJobId.get(job.id),
        blockedReason: job.receipt?.errorMessage ?? job.lastErrorMessage,
        nextAction: projectStatusNextAction(readiness, job, completedWorkOrders, workOrders.length, hasStatusCallback),
      };
    })
    .sort((left, right) => (right.latestCallbackAt ?? '').localeCompare(left.latestCallbackAt ?? ''))
    .slice(0, 8);
};

const summarizeProjectStatusOperations = ({
  auditEvents,
  connectorJobs,
  now,
  productionWorkOrders,
}: {
  auditEvents: AuditEvent[];
  connectorJobs: ProjectManagementConnectorJob[];
  now: string;
  productionWorkOrders: ProductionWorkOrder[];
}): ProjectStatusOperationsSummary => {
  const callbackEvents = projectStatusCallbackEvents(auditEvents);
  const pollingRunEvents = projectStatusPollingRunEvents(auditEvents);
  const projectStatusJobIds = new Set(callbackEvents.map((event) => event.targetId));
  const projectStatusJobs = connectorJobs.filter((job) => isProjectStatusOperationsJob(job, projectStatusJobIds));
  const syncedJobs = projectStatusJobs.filter(
    (job) => job.receipt?.status === 'accepted' && typeof job.receipt.externalProjectId === 'string',
  );
  const completedWorkOrders = productionWorkOrders.filter((workOrder) => workOrder.status === 'completed').length;
  const totalExpectedDocuments = syncedJobs.length * projectStatusExpectedDocumentCount;
  const syncedDocumentCount = syncedJobs.reduce(
    (sum, job) => sum + Math.min(job.receipt?.externalDocumentIds.length ?? 0, projectStatusExpectedDocumentCount),
    0,
  );
  const documentSyncRate =
    totalExpectedDocuments === 0 ? 0 : Math.min(100, Math.round((syncedDocumentCount / totalExpectedDocuments) * 100));
  const readyForReview = syncedJobs.filter((job) => isProjectStatusReadyForReview(job, productionWorkOrders)).length;
  const waitingForCallback = syncedJobs.filter((job) => !projectStatusJobIds.has(job.id)).length;
  const callbackOverdue = syncedJobs.filter((job) =>
    isProjectStatusCallbackOverdue(job, projectStatusJobIds, now),
  ).length;

  return {
    callbacksReceived: callbackEvents.length,
    syncedProjects: syncedJobs.length,
    readyForReview,
    blockedOrFailed: projectStatusJobs.filter((job) =>
      ['blocked', 'failed'].includes(job.receipt?.status ?? job.status),
    ).length,
    waitingForCallback,
    callbackOverdue,
    pollingRuns: pollingRunEvents.length,
    pollingFailures: pollingRunEvents.filter((event) => {
      const failedCount = event.metadata?.failedCount;

      return typeof failedCount === 'number' && failedCount > 0;
    }).length,
    totalWorkOrders: productionWorkOrders.length,
    completedWorkOrders,
    documentSyncRate,
    latestCallbackAt: callbackEvents.map((event) => event.createdAt).sort().at(-1),
    latestPollingRunAt: pollingRunEvents.map((event) => event.createdAt).sort().at(-1),
  };
};

const buildFailureSignals = (
  workflowOutboxItems: WorkflowOutboxItem[],
  connectorJobs: ProjectManagementConnectorJob[],
  agentRuntimeRuns: AgentRuntimeRun[],
  auditEvents: AuditEvent[],
  backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[],
  knowledgeInteractions: KnowledgeInteractionRecord[],
  opportunities: Opportunity[],
  signals: Signal[],
  now: string,
): WorkerOperationsFailureSignal[] => {
  const opportunityLabels = opportunityLabelById(opportunities);
  const classifyConnectorFailure = (job: ProjectManagementConnectorJob) => {
    const errorCode = job.receipt?.errorCode ?? job.lastErrorCode;
    const normalized = (errorCode ?? job.lastErrorMessage ?? job.receipt?.errorMessage ?? '').toUpperCase();

    if (
      normalized.includes('FIELD_MAPPING') ||
      normalized.includes('CREATEMETA') ||
      normalized.includes('REQUIRED_FIELD') ||
      normalized.includes('CONFIG')
    ) {
      return {
        errorClassLabel: '配置错误',
        ownerRole: '集成管理员',
        remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
        remediationKind: 'fix_configuration' as const,
        remediationLabel: '修字段映射',
      };
    }

    if (
      normalized.includes('AUTH') ||
      normalized.includes('FORBIDDEN') ||
      normalized.includes('UNAUTHORIZED') ||
      normalized.includes('401') ||
      normalized.includes('403')
    ) {
      return {
        errorClassLabel: '认证权限',
        ownerRole: '集成管理员',
        remediationDetail: '检查 Jira 凭证、项目权限、API scope 和服务账号授权，修复后执行 connector job 重放。',
        remediationKind: 'fix_auth' as const,
        remediationLabel: '修认证权限',
      };
    }

    if (normalized.includes('RATE_LIMIT') || normalized.includes('429')) {
      return {
        errorClassLabel: '限流',
        ownerRole: '项目交接管理员',
        remediationDetail: '尊重 retry-after / nextRunAt，必要时降低批量并发后重试。',
        remediationKind: 'wait_rate_limit' as const,
        remediationLabel: '等待限流恢复',
      };
    }

    if (normalized.includes('NOT_FOUND') || normalized.includes('404')) {
      return {
        errorClassLabel: '数据缺失',
        ownerRole: '平台管理员',
        remediationDetail: '检查 connector request、handoff payload 和外部项目配置是否仍存在，修复资源后重放。',
        remediationKind: 'repair_data' as const,
        remediationLabel: '修复请求资源',
      };
    }

    if (normalized.includes('IDEMPOTENCY') || normalized.includes('CONFLICT') || normalized.includes('409')) {
      return {
        errorClassLabel: '幂等冲突',
        ownerRole: '项目交接管理员',
        remediationDetail: '核对外部 receipt 和已创建 issue，确认无重复后从保存的 external ids 继续。',
        remediationKind: 'manual_reconcile' as const,
        remediationLabel: '核对外部回执',
      };
    }

    if (normalized.includes('5XX') || normalized.includes('500') || normalized.includes('502') || normalized.includes('503')) {
      return {
        errorClassLabel: '外部暂态',
        ownerRole: '项目交接管理员',
        remediationDetail: '观察外部项目系统健康度，保留 receipt 并重试 connector job。',
        remediationKind: 'retry_external' as const,
        remediationLabel: '重试外部系统',
      };
    }

    return {
      errorClassLabel: '待诊断',
      ownerRole: '项目交接管理员',
      remediationDetail: '查看 connector receipt、外部请求和审计链，确认后选择重试、重放或人工处理。',
      remediationKind: 'human_review' as const,
      remediationLabel: '人工诊断',
    };
  };
  const outboxSignals = workflowOutboxItems
    .filter((item) => item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter')
    .map((item) => ({
      id: item.id,
      label: `${item.kind} · ${item.status}`,
      affectedObjectLabel: `${item.sourceType}:${item.sourceId}`,
      ownerRole: item.sourceType === 'GovernanceDecision' ? '系统管理员' : '频道管理员',
      retryable: isWorkflowOutboxItemRetryable(item),
      severity: item.status === 'dead_letter' || item.status === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'workflow_outbox' as const,
      reason: item.blockedReason?.message ?? item.lastErrorMessage ?? '等待人工排查',
      nextRetryAt: item.nextAttemptAt,
    }));
  const connectorSignals = connectorJobs
    .filter((job) => job.status === 'failed' || job.status === 'blocked' || job.status === 'dead_letter')
    .map((job) => {
      const classification = classifyConnectorFailure(job);

      return {
        id: job.id,
        label: `${job.targetSystem} · ${job.status}`,
        affectedObjectLabel: job.adapterPayloadId,
        ownerRole: classification.ownerRole,
        retryable: job.status === 'failed' && job.retryable,
        severity: job.status === 'blocked' || job.status === 'dead_letter' ? 'critical' as const : 'attention' as const,
        source: 'connector_job' as const,
        reason: job.blockedReason?.message ?? job.lastErrorMessage ?? job.lastErrorCode ?? '等待 connector 回执',
        nextRetryAt: job.nextRunAt,
        errorCode: job.receipt?.errorCode ?? job.lastErrorCode,
        errorClassLabel: classification.errorClassLabel,
        remediationKind: classification.remediationKind,
        remediationLabel: classification.remediationLabel,
        remediationDetail: classification.remediationDetail,
      };
    });
  const projectStatusJobIds = new Set(projectStatusCallbackEvents(auditEvents).map((event) => event.targetId));
  const projectStatusSignals = connectorJobs
    .filter((job) => isProjectStatusOperationsJob(job, projectStatusJobIds))
    .filter((job) => ['blocked', 'failed'].includes(job.receipt?.status ?? job.status))
    .map((job) => ({
      id: `project-status-${job.id}`,
      label: `project status · ${job.receipt?.status ?? job.status}`,
      affectedObjectLabel: job.receipt?.externalProjectId ?? job.adapterPayloadId,
      ownerRole: '项目交接管理员',
      retryable: job.receipt?.status === 'failed' && job.retryable,
      severity: (job.receipt?.status ?? job.status) === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'project_status' as const,
      reason: job.receipt?.errorMessage ?? job.lastErrorMessage ?? '生产系统状态回写需要人工排查',
      nextRetryAt: job.nextRunAt,
    }));
  const overdueProjectStatusSignals = connectorJobs
    .filter((job) => isProjectStatusCallbackOverdue(job, projectStatusJobIds, now))
    .map((job) => ({
      id: `project-status-overdue-${job.id}`,
      label: 'project status · callback overdue',
      affectedObjectLabel: job.receipt?.externalProjectId ?? job.adapterPayloadId,
      ownerRole: '项目交接管理员',
      retryable: false,
      severity: 'attention' as const,
      source: 'project_status' as const,
      reason: '外部项目已同步超过 24 小时但未收到状态回写',
    }));
  const agentSignals = agentRuntimeRuns
    .filter((run) => run.status === 'failed' || run.status === 'blocked')
    .map((run) => ({
      id: run.id,
      label: `${run.taskKind} · ${run.status}`,
      affectedObjectLabel: run.ideaId ?? run.channelId ?? run.id,
      ownerRole: 'Agent Runtime 管理员',
      retryable: run.status === 'failed',
      severity: run.status === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'agent_runtime' as const,
      reason: run.error ?? '等待 Agent Runtime 排查',
    }));
  const backendResourceSignals = auditEvents
    .filter((event) => event.action === 'backend_resource.mutation_failed')
    .map((event) => ({
      id: event.id,
      label: 'backend resource · mutation failed',
      affectedObjectLabel: `${event.targetType}:${event.targetId}`,
      ownerRole: '平台管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'backend_resource' as const,
      reason: event.summary,
    }));
  const backendResourceReceiptSignals = backendResourceMutationReceipts
    .filter((receipt) => receipt.status === 'partial' || receipt.status === 'failed')
    .map((receipt) => {
      const firstFailedStep = receipt.steps.find((step) => step.status === 'failed');
      const firstFailedStepLabel = firstFailedStep
        ? `；首个失败步骤 ${firstFailedStep.id}（${firstFailedStep.tableName}:${firstFailedStep.resourceId ?? 'unknown'}）- ${
            firstFailedStep.errorMessage ?? '未知错误'
          }`
        : '';

      return {
        id: receipt.id,
        label: `${receipt.operation} · ${receipt.status}`,
        affectedObjectLabel: firstFailedStep
          ? `${firstFailedStep.tableName}:${firstFailedStep.resourceId ?? 'unknown'}`
          : receipt.operation,
        ownerRole: '平台管理员',
        retryable: receipt.status === 'failed' || receipt.status === 'partial',
        severity: receipt.status === 'failed' ? 'critical' as const : 'attention' as const,
        source: 'backend_resource' as const,
        reason: `失败 ${receipt.failedCount}，跳过 ${receipt.skippedCount}${firstFailedStepLabel}`,
      };
    });
  const knowledgePlatformSignals = knowledgeInteractions
    .filter((interaction) => interaction.status === 'failed')
    .map((interaction) => ({
      id: interaction.id,
      label: 'knowledge platform · failed',
      affectedObjectLabel:
        (interaction.opportunityId ? opportunityLabels.get(interaction.opportunityId) : undefined) ??
        interaction.knowledgeBaseRef ??
        interaction.id,
      ownerRole: '知识库联络人',
      retryable: true,
      severity: 'critical' as const,
      source: 'knowledge_platform' as const,
      reason: interaction.summary,
    }));
  const staleKnowledgePlatformSignals = knowledgeInteractions
    .filter(
      (interaction) =>
        ['received', 'proposed'].includes(interaction.status) &&
        Date.parse(interaction.updatedAt) <= Date.parse(now) - 24 * 60 * 60 * 1000,
    )
    .map((interaction) => ({
      id: `stale-${interaction.id}`,
      label: 'knowledge platform · pending review overdue',
      affectedObjectLabel:
        (interaction.opportunityId ? opportunityLabels.get(interaction.opportunityId) : undefined) ??
        interaction.knowledgeBaseRef ??
        interaction.id,
      ownerRole: '频道管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'knowledge_platform' as const,
      reason: `知识回调超过 24 小时未完成审批：${interaction.summary}`,
    }));
  const restrictedInnovationSignals = signals
    .filter(
      (signal) =>
        signal.sensitivity === 'restricted' &&
        signal.heat >= 80 &&
        signal.recommendedAction === 'request_human_review',
    )
    .map((signal) => ({
      id: signal.id,
      label: `restricted signal · ${signal.recommendedAction}`,
      affectedObjectLabel: signal.title,
      ownerRole: '频道管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'innovation_signal' as const,
      reason: signal.title,
    }));

  return [
    ...outboxSignals,
    ...connectorSignals,
    ...projectStatusSignals,
    ...overdueProjectStatusSignals,
    ...agentSignals,
    ...backendResourceSignals,
    ...backendResourceReceiptSignals,
    ...knowledgePlatformSignals,
    ...staleKnowledgePlatformSignals,
    ...restrictedInnovationSignals,
  ].slice(0, 8);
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

const sortResourceMutationReceipts = (receipts: BackendResourceMutationBatchReceipt[]) =>
  [...receipts].sort((left, right) => right.completedAt.localeCompare(left.completedAt));

const summarizeResourceMutationReceipts = (
  receipts: BackendResourceMutationBatchReceipt[],
): ResourceMutationOperationsSummary => {
  const latestReceipt = sortResourceMutationReceipts(receipts)[0];

  return {
    total: receipts.length,
    succeeded: receipts.filter((receipt) => receipt.status === 'succeeded').length,
    partial: receipts.filter((receipt) => receipt.status === 'partial').length,
    failed: receipts.filter((receipt) => receipt.status === 'failed').length,
    idempotentReplays: receipts.reduce((sum, receipt) => sum + (receipt.replayCount ?? 0), 0),
    latestReceiptId: latestReceipt?.id,
  };
};

const summarizeActionsByOriginType = (
  actions: ActionItem[],
  originType: NonNullable<ActionItem['origin']>['type'],
): ActionOperationsSummary => {
  const filteredActions = actions.filter((action) => action.origin?.type === originType);

  return {
    total: filteredActions.length,
    suggested: filteredActions.filter((action) => action.status === 'Suggested').length,
    needsHuman: filteredActions.filter((action) => action.status === 'NeedsHuman').length,
    running: filteredActions.filter((action) => action.status === 'Approved' || action.status === 'Running').length,
    blocked: filteredActions.filter((action) => action.status === 'Blocked').length,
    completed: filteredActions.filter((action) => action.status === 'Completed').length,
  };
};

const formatResourceMutationStep = (
  step: BackendResourceMutationBatchReceipt['steps'][number] | undefined,
) =>
  step
    ? `${step.id} · ${step.tableName}:${step.resourceId ?? 'unknown'}${step.errorMessage ? ` · ${step.errorMessage}` : ''}`
    : undefined;

const buildResourceMutationAuditTrail = (
  receipts: BackendResourceMutationBatchReceipt[],
): ResourceMutationAuditTrailEntry[] =>
  sortResourceMutationReceipts(receipts)
    .slice(0, 6)
    .map((receipt) => {
      const affectedTables = [...new Set(receipt.steps.map((step) => step.tableName))];
      const affectedResources = receipt.steps.map(
        (step) => `${step.tableName}:${step.resourceId ?? step.id}`,
      );
      const failedStep = receipt.steps.find((step) => step.status === 'failed');
      const replayCount = receipt.replayCount ?? 0;

      return {
        id: receipt.id,
        operation: receipt.operation,
        status: receipt.status,
        completedAt: receipt.completedAt,
        health: receipt.status === 'succeeded' ? 'healthy' : 'critical',
        affectedTables,
        affectedResources,
        affectedResourceCount: receipt.steps.length,
        succeededCount: receipt.succeededCount,
        failedCount: receipt.failedCount,
        skippedCount: receipt.skippedCount,
        replayCount,
        replayLabel:
          replayCount > 0
            ? `重复命中 ${replayCount} 次${receipt.lastReplayBatchId ? `，最近 ${receipt.lastReplayBatchId}` : ''}`
            : '无重复命中',
        failedStepLabel: formatResourceMutationStep(failedStep),
        skippedStepIds: receipt.steps.filter((step) => step.status === 'skipped').map((step) => step.id),
        idempotencyKey: receipt.idempotencyKey,
      };
    });

const highRiskAuditActions = new Set<AuditEvent['action']>([
  'action.approved',
  'project.approved',
  'handoff.sent',
  'backend_resource.mutation_failed',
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

const payloadOptionalText = (payload: Record<string, unknown>, key: string) =>
  typeof payload[key] === 'string' ? payload[key] : undefined;

const buildApprovalBase = (item: WorkflowOutboxItem): WorkerOperationsApprovalRequest => ({
  id: item.id,
  channelId: payloadOptionalText(item.payload, 'channelId'),
  createdAt: item.createdAt,
  operation: payloadText(item.payload, 'operation', payloadText(item.payload, 'decision', item.kind)),
  requestedBy: payloadText(item.payload, 'actor', payloadText(item.payload, 'approver', 'unknown')),
  requestedActionLabel: payloadText(item.payload, 'requestedActionLabel', item.summary),
  requiredRole: payloadText(item.payload, 'requiredRole', 'approval_operator'),
  sourceType: item.sourceType,
  status: item.status,
  summary: item.summary,
  targetId: payloadOptionalText(item.payload, 'targetId'),
  targetType: payloadOptionalText(item.payload, 'targetType'),
  reason: payloadText(item.payload, 'reason', item.blockedReason?.message ?? item.lastErrorMessage ?? ''),
});

const buildApprovalQueue = (workflowOutboxItems: WorkflowOutboxItem[]): WorkerOperationsApprovalRequest[] =>
  workflowOutboxItems
    .filter((item) => item.kind === 'human_approval' && item.status !== 'succeeded')
    .map(buildApprovalBase)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 8);

const buildApprovalHistory = (workflowOutboxItems: WorkflowOutboxItem[]): WorkerOperationsApprovalHistoryEntry[] =>
  workflowOutboxItems
    .filter((item) => {
      const decision = payloadOptionalText(item.payload, 'approvalDecision');
      return item.kind === 'human_approval' && item.status === 'succeeded' && (decision === 'approved' || decision === 'rejected');
    })
    .map((item) => {
      const decision: WorkerOperationsApprovalHistoryEntry['decision'] =
        payloadText(item.payload, 'approvalDecision', 'approved') === 'rejected' ? 'rejected' : 'approved';

      return {
        ...buildApprovalBase(item),
        decision,
        reviewedAt: payloadText(item.payload, 'reviewedAt', item.completedAt ?? item.updatedAt),
        reviewedBy: payloadText(item.payload, 'reviewedBy', 'unknown'),
        reviewedById: payloadOptionalText(item.payload, 'reviewedById'),
        rejectionReason: payloadOptionalText(item.payload, 'rejectionReason'),
      };
    })
    .sort((left, right) => right.reviewedAt.localeCompare(left.reviewedAt))
    .slice(0, 8);

const buildInnovationSummary = ({
  agentTraceProjection,
  knowledgeInteractions,
  opportunities,
  signals,
}: {
  agentTraceProjection?: AgentTraceProjection;
  knowledgeInteractions: KnowledgeInteractionRecord[];
  opportunities: Opportunity[];
  signals: Signal[];
}): InnovationOperationsSummary => ({
  signals: {
    total: signals.length,
    restricted: signals.filter((signal) => signal.sensitivity === 'restricted').length,
    highHeat: signals.filter((signal) => signal.heat >= 80).length,
    pendingHumanReview: signals.filter((signal) => signal.recommendedAction === 'request_human_review').length,
  },
  opportunities: {
    total: opportunities.length,
    readyForProject: opportunities.filter((opportunity) => opportunity.status === 'ready_for_project').length,
    inProject: opportunities.filter((opportunity) => opportunity.status === 'in_project').length,
    reviewing: opportunities.filter((opportunity) => opportunity.status === 'reviewing').length,
    archivedOrDismissed: opportunities.filter((opportunity) =>
      ['archived', 'dismissed'].includes(opportunity.status),
    ).length,
  },
  knowledgeInteractions: {
    total: knowledgeInteractions.length,
    failed: knowledgeInteractions.filter((interaction) => interaction.status === 'failed').length,
    pending: knowledgeInteractions.filter((interaction) => ['received', 'proposed'].includes(interaction.status)).length,
    synced: knowledgeInteractions.filter((interaction) => interaction.status === 'synced').length,
  },
  agentTraces: {
    total: agentTraceProjection?.total ?? 0,
    highRisk: agentTraceProjection?.highRiskCount ?? 0,
    approvalRequired: agentTraceProjection?.approvalRequiredCount ?? 0,
  },
});

const workerHeartbeatStaleAfterMs = 10 * 60 * 1000;

const latestWorkflowWorkerRun = (runs: WorkflowOutboxWorkerRun[]) =>
  [...runs].sort((left, right) => {
    const leftTime = left.heartbeatAt ?? left.completedAt ?? left.startedAt;
    const rightTime = right.heartbeatAt ?? right.completedAt ?? right.startedAt;

    return rightTime.localeCompare(leftTime);
  })[0];

const latestConnectorWorkerRun = (runs: ConnectorWorkerRun[]) =>
  [...runs].sort((left, right) => {
    const leftTime = left.heartbeatAt ?? left.completedAt ?? left.startedAt;
    const rightTime = right.heartbeatAt ?? right.completedAt ?? right.startedAt;

    return rightTime.localeCompare(leftTime);
  })[0];

const buildWorkflowWorkerDeploymentSummary = ({
  deadLetterCount,
  health,
  now,
  retryCount,
  workflowOutboxItems,
  workflowOutboxWorkerRuns,
}: {
  deadLetterCount: number;
  health: WorkerOperationsHealth;
  now: string;
  retryCount: number;
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
}): WorkflowWorkerDeploymentSummary => {
  const latestRun = latestWorkflowWorkerRun(workflowOutboxWorkerRuns);
  const latestHeartbeatAt = latestRun?.heartbeatAt ?? latestRun?.completedAt ?? latestRun?.startedAt;
  const staleWorkerCount = workflowOutboxWorkerRuns.filter((run) => {
    const heartbeatAt = run.heartbeatAt ?? run.completedAt ?? run.startedAt;

    return Date.parse(heartbeatAt) <= Date.parse(now) - workerHeartbeatStaleAfterMs;
  }).length;
  const activeLeaseCount = workflowOutboxWorkerRuns.filter(
    (run) => !!run.leaseExpiresAt && Date.parse(run.leaseExpiresAt) > Date.parse(now),
  ).length;
  const failedRunCount = workflowOutboxWorkerRuns.filter(
    (run) =>
      run.status === 'completed_with_errors' ||
      run.status === 'blocked' ||
      run.failedCount > 0 ||
      run.blockedCount > 0 ||
      (run.deadLetterCount ?? 0) > 0,
  ).length;
  const retryScheduledCount = workflowOutboxWorkerRuns.reduce((sum, run) => sum + (run.retryScheduledCount ?? 0), 0);
  const queueDepth = workflowOutboxItems.filter((item) => item.status !== 'succeeded').length;

  return {
    activeLeaseCount,
    deadLetterCount,
    failedRunCount,
    health: staleWorkerCount > 0 && health === 'healthy' ? 'attention' : health,
    latestHeartbeatAt,
    latestWorkerId: latestRun?.workerId ?? latestRun?.triggeredBy,
    queueDepth,
    retryCount,
    retryScheduledCount,
    staleWorkerCount,
  };
};

const buildConnectorWorkerDeploymentSummary = ({
  connectorJobs,
  connectorWorkerRuns,
  deadLetterCount,
  health,
  now,
  retryCount,
}: {
  connectorJobs: ProjectManagementConnectorJob[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  deadLetterCount: number;
  health: WorkerOperationsHealth;
  now: string;
  retryCount: number;
}): ConnectorWorkerDeploymentSummary => {
  const latestRun = latestConnectorWorkerRun(connectorWorkerRuns);
  const latestHeartbeatAt = latestRun?.heartbeatAt ?? latestRun?.completedAt ?? latestRun?.startedAt;
  const staleWorkerCount = connectorWorkerRuns.filter((run) => {
    const heartbeatAt = run.heartbeatAt ?? run.completedAt ?? run.startedAt;

    return Date.parse(heartbeatAt) <= Date.parse(now) - workerHeartbeatStaleAfterMs;
  }).length;
  const activeLeaseCount = connectorWorkerRuns.filter(
    (run) => !!run.leaseExpiresAt && Date.parse(run.leaseExpiresAt) > Date.parse(now),
  ).length;
  const failedRunCount = connectorWorkerRuns.filter((run) =>
    run.status === 'completed_with_errors' || run.failedCount > 0 || run.blockedCount > 0 || run.deadLetterCount > 0,
  ).length;
  const retryScheduledCount = connectorWorkerRuns.reduce((sum, run) => sum + (run.retryScheduledCount ?? 0), 0);
  const queueDepth = connectorJobs.filter((job) => !['succeeded', 'dead_letter'].includes(job.status)).length;

  return {
    activeLeaseCount,
    deadLetterCount,
    failedRunCount,
    health: staleWorkerCount > 0 && health === 'healthy' ? 'attention' : health,
    latestHeartbeatAt,
    latestWorkerId: latestRun?.workerId,
    queueDepth,
    retryCount,
    retryScheduledCount,
    staleWorkerCount,
  };
};

export function buildWorkerOperationsOverview({
  actions = [],
  auditEvents = [],
  agentTraceProjection,
  agentRuntimeRuns = [],
  backendResourceMutationReceipts = [],
  backendWorkerCycles,
  connectorJobs,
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
  connectorJobs: ProjectManagementConnectorJob[];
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
  const agentRuntimeSummary = summarizeAgentRuntimeRuns(agentRuntimeRuns);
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
    agentRuntimeSummary,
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
