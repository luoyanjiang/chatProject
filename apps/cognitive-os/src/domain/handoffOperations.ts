import type {
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementTargetSystem,
} from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';

export type ProjectHandoffOperationStepKey = 'approval' | 'outbox' | 'connector' | 'receipt';
export type ProjectHandoffOperationStepStatus = 'done' | 'active' | 'blocked' | 'pending';
export type ProjectHandoffOperationHealth = 'healthy' | 'attention' | 'blocked';

export interface ProjectHandoffOperationStep {
  key: ProjectHandoffOperationStepKey;
  label: string;
  status: ProjectHandoffOperationStepStatus;
  detail: string;
  evidence: string;
}

export interface ProjectHandoffOperationTimeline {
  health: ProjectHandoffOperationHealth;
  completedCount: number;
  totalCount: number;
  currentStepLabel: string;
  externalProjectId?: string;
  blocker?: string;
  steps: ProjectHandoffOperationStep[];
}

export interface BuildProjectHandoffOperationTimelineInput {
  connectorJob?: ProjectManagementConnectorJob;
  handoffPayload: ProjectHandoffPayload;
  projectPackage: ProjectInitiationPackage;
  targetSystem: ProjectManagementTargetSystem;
  workflowOutboxItems: WorkflowOutboxItem[];
}

const statusLabel = {
  done: '已完成',
  active: '进行中',
  blocked: '阻塞',
  pending: '等待中',
} satisfies Record<ProjectHandoffOperationStepStatus, string>;

const mapOutboxStatus = (item?: WorkflowOutboxItem): ProjectHandoffOperationStepStatus => {
  if (!item) {
    return 'pending';
  }

  if (item.status === 'succeeded') {
    return 'done';
  }

  if (item.status === 'queued' || item.status === 'running') {
    return 'active';
  }

  return 'blocked';
};

const mapConnectorStatus = (job?: ProjectManagementConnectorJob): ProjectHandoffOperationStepStatus => {
  if (!job) {
    return 'pending';
  }

  if (job.status === 'succeeded') {
    return 'done';
  }

  if (job.status === 'queued' || job.status === 'running') {
    return 'active';
  }

  return 'blocked';
};

const mapReceiptStatus = (
  handoffPayload: ProjectHandoffPayload,
  job?: ProjectManagementConnectorJob,
): ProjectHandoffOperationStepStatus => {
  if (handoffPayload.status === 'sent' || job?.receipt?.status === 'accepted') {
    return 'done';
  }

  if (job?.receipt?.status === 'failed' || job?.receipt?.status === 'blocked') {
    return 'blocked';
  }

  return 'pending';
};

const findProjectHandoffOutboxItem = (
  workflowOutboxItems: WorkflowOutboxItem[],
  projectPackage: ProjectInitiationPackage,
  targetSystem: ProjectManagementTargetSystem,
) =>
  workflowOutboxItems.find(
    (item) =>
      item.kind === 'project_handoff' &&
      item.sourceId === projectPackage.packageId &&
      item.payload.targetSystem === targetSystem,
  );

const resolveCurrentStepLabel = (steps: ProjectHandoffOperationStep[]) => {
  const blocked = steps.find((step) => step.status === 'blocked');
  if (blocked) {
    return `${blocked.label}阻塞`;
  }

  const active = steps.find((step) => step.status === 'active');
  if (active) {
    return `${active.label}进行中`;
  }

  const pending = steps.find((step) => step.status === 'pending');
  if (pending) {
    return `等待${pending.label}`;
  }

  return '外部系统已回执';
};

export function buildProjectHandoffOperationTimeline({
  connectorJob,
  handoffPayload,
  projectPackage,
  targetSystem,
  workflowOutboxItems,
}: BuildProjectHandoffOperationTimelineInput): ProjectHandoffOperationTimeline {
  const outboxItem = findProjectHandoffOutboxItem(workflowOutboxItems, projectPackage, targetSystem);
  const approvalStatus: ProjectHandoffOperationStepStatus =
    projectPackage.status === 'approved' ? 'done' : projectPackage.status === 'rejected' ? 'blocked' : 'pending';
  const outboxStatus = mapOutboxStatus(outboxItem);
  const connectorStatus = mapConnectorStatus(connectorJob);
  const receiptStatus = mapReceiptStatus(handoffPayload, connectorJob);
  const blocker =
    outboxItem?.lastErrorMessage ??
    outboxItem?.blockedReason?.message ??
    connectorJob?.lastErrorMessage ??
    connectorJob?.receipt?.errorMessage ??
    handoffPayload.blockedReason;

  const steps: ProjectHandoffOperationStep[] = [
    {
      key: 'approval',
      label: '立项审批',
      status: approvalStatus,
      detail: projectPackage.status,
      evidence: projectPackage.packageId,
    },
    {
      key: 'outbox',
      label: 'Outbox 调度',
      status: outboxStatus,
      detail: outboxItem ? `${outboxItem.status} · ${outboxItem.attempts}/${outboxItem.maxAttempts}` : '尚未创建',
      evidence: outboxItem?.idempotencyKey ?? `project_handoff:${projectPackage.packageId}:${targetSystem}`,
    },
    {
      key: 'connector',
      label: '连接器作业',
      status: connectorStatus,
      detail: connectorJob ? `${connectorJob.status} · ${connectorJob.attempt}/${connectorJob.maxAttempts}` : '等待 worker 物化',
      evidence: connectorJob?.idempotencyKey ?? `${projectPackage.ideaId}:${targetSystem}`,
    },
    {
      key: 'receipt',
      label: '外部回执',
      status: receiptStatus,
      detail: connectorJob?.receipt?.status ?? handoffPayload.status,
      evidence: connectorJob?.receipt?.externalProjectId ?? '等待外部项目 ID',
    },
  ];
  const completedCount = steps.filter((step) => step.status === 'done').length;
  const health: ProjectHandoffOperationHealth = steps.some((step) => step.status === 'blocked')
    ? 'blocked'
    : completedCount === steps.length
      ? 'healthy'
      : 'attention';

  return {
    health,
    completedCount,
    totalCount: steps.length,
    currentStepLabel: resolveCurrentStepLabel(steps),
    externalProjectId: connectorJob?.receipt?.externalProjectId,
    blocker: health === 'blocked' ? blocker : undefined,
    steps,
  };
}

export const formatProjectHandoffOperationStepStatus = (status: ProjectHandoffOperationStepStatus) =>
  statusLabel[status];
