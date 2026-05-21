import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import type {
  AuditEvent,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
} from '../src/domain/types';

export const makeConnectorJobAuditEvent = (
  job: ProjectManagementConnectorJob,
  receipt: ProjectManagementConnectorReceipt,
  actor: string,
  now: string,
): AuditEvent => ({
  id: `audit-${job.id}-${receipt.status}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
  action: receipt.status === 'accepted' ? 'connector.job_succeeded' : 'connector.job_failed',
  actor,
  targetId: job.id,
  targetType: 'ProjectManagementConnectorJob',
  summary:
    receipt.status === 'accepted'
      ? `${actor}通过真实 ${receipt.targetSystem} connector 完成项目交接：${receipt.externalProjectId}`
      : `${actor}运行真实 ${receipt.targetSystem} connector 失败：${receipt.errorMessage ?? receipt.errorCode ?? '未知错误'}`,
  createdAt: now,
});

export const applyReceiptToConnectorJob = (
  job: ProjectManagementConnectorJob,
  receipt: ProjectManagementConnectorReceipt,
  now: string,
): ProjectManagementConnectorJob => {
  const retryable = receipt.status === 'failed' && job.attempt < job.maxAttempts;

  return {
    ...job,
    status: receipt.status === 'accepted' ? 'succeeded' : receipt.status === 'blocked' ? 'blocked' : 'failed',
    updatedAt: now,
    nextRunAt: retryable ? new Date(Date.parse(now) + (receipt.retryAfterSeconds ?? 300) * 1000).toISOString() : undefined,
    retryable,
    receipt,
    lastErrorCode: receipt.errorCode,
    lastErrorMessage: receipt.errorMessage,
  };
};

export const findConnectorJobEntry = (
  connectorJobs: Record<string, ProjectManagementConnectorJob>,
  jobId: string,
) => Object.entries(connectorJobs).find(([, job]) => job.id === jobId);

export const isConnectorJobDue = (job: ProjectManagementConnectorJob, now: string) => {
  if (job.status === 'queued') {
    return !job.nextRunAt || Date.parse(job.nextRunAt) <= Date.parse(now);
  }

  return job.status === 'failed' && job.retryable && !!job.nextRunAt && Date.parse(job.nextRunAt) <= Date.parse(now);
};

export const prepareConnectorJobForRun = (
  job: ProjectManagementConnectorJob,
  now: string,
): ProjectManagementConnectorJob => {
  if (job.status === 'failed' && job.retryable && job.attempt < job.maxAttempts) {
    return {
      ...job,
      status: 'queued',
      attempt: job.attempt + 1,
      retryable: false,
      nextRunAt: undefined,
      updatedAt: now,
    };
  }

  return job;
};

export const applyConnectorJobResultToSnapshot = ({
  actor,
  job,
  jobKey,
  now,
  receipt,
  snapshot,
}: {
  actor: string;
  job: ProjectManagementConnectorJob;
  jobKey: string;
  now: string;
  receipt: ProjectManagementConnectorReceipt;
  snapshot: CognitiveOsSnapshot;
}) => {
  const updatedJob = applyReceiptToConnectorJob(job, receipt, now);
  const auditEvent = makeConnectorJobAuditEvent(updatedJob, receipt, actor, now);

  return {
    auditEvent,
    job: updatedJob,
    snapshot: {
      ...snapshot,
      connectorJobs: {
        ...snapshot.connectorJobs,
        [jobKey]: updatedJob,
      },
      handoffStatuses:
        receipt.status === 'accepted'
          ? {
              ...snapshot.handoffStatuses,
              [jobKey]: 'sent' as const,
            }
          : snapshot.handoffStatuses,
      auditEvents: [auditEvent, ...snapshot.auditEvents].slice(0, 50),
    },
  };
};
