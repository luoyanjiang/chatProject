import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import type { ConnectorWorkerRun, ProjectManagementConnectorJob } from './types';
import type {
  ConnectorWorkerDeploymentSummary,
  WorkerOperationsHealth,
  WorkflowWorkerDeploymentSummary,
} from './workerOperations';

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

export const buildWorkflowWorkerDeploymentSummary = ({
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

export const buildConnectorWorkerDeploymentSummary = ({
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
