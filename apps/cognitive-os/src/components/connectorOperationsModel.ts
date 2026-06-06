import type { BackendResourceMutationBatchReceipt } from '../domain/backendResourceMutations';
import type { ExternalScannerOperationsOverview } from '../domain/externalScannerOperations';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type {
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorRequest,
} from '../domain/types';

export interface ConnectorJobRecord {
  key: string;
  job: ProjectManagementConnectorJob;
  request?: ProjectManagementConnectorRequest;
}

export const connectorJobStatusOptions: Array<{ key: ProjectManagementConnectorJobStatus | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'queued', label: '排队' },
  { key: 'failed', label: '失败' },
  { key: 'succeeded', label: '完成' },
  { key: 'blocked', label: '阻塞' },
  { key: 'dead_letter', label: '死信' },
];

export const connectorJobTone: Record<ProjectManagementConnectorJobStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  queued: 'accent',
  running: 'accent',
  succeeded: 'positive',
  failed: 'warn',
  blocked: 'warn',
  dead_letter: 'warn',
};

export const externalScannerHealthTone: Record<ExternalScannerOperationsOverview['health'], 'positive' | 'accent' | 'warn'> = {
  attention: 'accent',
  critical: 'warn',
  healthy: 'positive',
};

export const resourceMutationReceiptTone: Record<BackendResourceMutationBatchReceipt['status'], 'positive' | 'accent' | 'warn'> =
  {
    failed: 'warn',
    partial: 'warn',
    succeeded: 'positive',
  };

export const projectStatusReadinessTone: Record<
  WorkerOperationsOverview['projectStatusProjects'][number]['readiness'],
  'neutral' | 'accent' | 'positive' | 'warn'
> = {
  blocked: 'warn',
  failed: 'warn',
  in_progress: 'accent',
  ready_for_review: 'positive',
  waiting_for_callback: 'neutral',
};

export const workflowPayloadString = (value: unknown) =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

export const getWorkflowOutboxActionId = (item?: WorkflowOutboxItem) =>
  item ? workflowPayloadString(item.payload.actionId) ?? item.sourceId : undefined;

export const findRelatedActionAgentRun = (items: WorkflowOutboxItem[], approvalItem?: WorkflowOutboxItem) => {
  if (!approvalItem || approvalItem.kind !== 'human_approval' || approvalItem.sourceType !== 'ActionItem') {
    return undefined;
  }

  const actionId = getWorkflowOutboxActionId(approvalItem);

  return items.find(
    (item) =>
      item.kind === 'agent_run' &&
      item.sourceType === 'ActionItem' &&
      getWorkflowOutboxActionId(item) === actionId,
  );
};
