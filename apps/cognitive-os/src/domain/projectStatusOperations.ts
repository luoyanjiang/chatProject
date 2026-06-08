import type { AuditEvent, ProductionWorkOrder, ProjectManagementConnectorJob } from './types';
import type { ProjectStatusOperationsEntry, ProjectStatusOperationsSummary } from './workerOperations';

export const projectStatusCallbackEvents = (auditEvents: AuditEvent[]) =>
  auditEvents.filter((event) => event.action === 'project_management.status_callback_received');

const projectStatusPollingRunEvents = (auditEvents: AuditEvent[]) =>
  auditEvents.filter((event) => event.action === 'project_management.status_polling_run');

const hasProjectStatusReceipt = (job: ProjectManagementConnectorJob) =>
  job.receipt?.errorCode?.startsWith('PROJECT_STATUS_') ?? false;

const isAcceptedExternalProjectJob = (job: ProjectManagementConnectorJob) =>
  job.receipt?.status === 'accepted' && typeof job.receipt.externalProjectId === 'string';

const projectStatusCallbackSlaMs = 24 * 60 * 60 * 1000;

export const isProjectStatusOperationsJob = (
  job: ProjectManagementConnectorJob,
  projectStatusJobIds: Set<string>,
) => projectStatusJobIds.has(job.id) || hasProjectStatusReceipt(job) || isAcceptedExternalProjectJob(job);

export const isProjectStatusCallbackOverdue = (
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

export const buildProjectStatusOperationsEntries = ({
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

export const summarizeProjectStatusOperations = ({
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
