import type {
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendResourceMutationBatchRequest,
  CognitiveOsBackendResourceTableName,
} from './backendApi';
import type { ChannelCreationResult } from './channelCreation';
import type {
  ChannelLifecycleMutationResult,
  InactiveChannelArchiveResult,
} from './channelLifecycle';
import type {
  CreateChannelExternalInformationSourceResult,
  QueueExternalScanJobResult,
} from './externalSourceGovernance';
import type {
  ActionItem,
  AuditEvent,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from './types';
import type { ChannelCanvasBlockCreationResult, ChannelListItemCreationResult } from './channelWorkArtifacts';
import type { WorkflowOutboxItem } from './workflowOutbox';

export type BackendResourceMutationApi = Pick<CognitiveOsBackendResourceApi, 'deleteResource' | 'patchResource' | 'upsertResource'> &
  Partial<Pick<CognitiveOsBackendResourceApi, 'runResourceMutationBatch'>>;

export type BackendResourceMutationStepOperation = 'delete' | 'patch' | 'upsert';
export type BackendResourceMutationStepStatus = 'succeeded' | 'failed' | 'skipped';
export type BackendResourceMutationBatchStatus = 'succeeded' | 'failed' | 'partial';

export type BackendResourceMutationStep =
  | {
      id: string;
      operation: 'delete';
      resourceId: string;
      tableName: CognitiveOsBackendResourceTableName;
      run: (api: BackendResourceMutationApi) => Promise<unknown>;
    }
  | {
      id: string;
      operation: 'patch';
      patch: unknown;
      resourceId: string;
      tableName: CognitiveOsBackendResourceTableName;
      run: (api: BackendResourceMutationApi) => Promise<unknown>;
    }
  | {
      id: string;
      operation: 'upsert';
      resourceId?: string;
      row: unknown;
      tableName: CognitiveOsBackendResourceTableName;
      run: (api: BackendResourceMutationApi) => Promise<unknown>;
    };

export interface BackendResourceMutationStepReceipt {
  id: string;
  operation: BackendResourceMutationStepOperation;
  resourceId?: string;
  tableName: CognitiveOsBackendResourceTableName;
  status: BackendResourceMutationStepStatus;
  completedAt: string;
  errorMessage?: string;
}

export interface BackendResourceMutationBatchReceipt {
  id: string;
  idempotencyKey: string;
  operation: string;
  status: BackendResourceMutationBatchStatus;
  startedAt: string;
  completedAt: string;
  replayCount?: number;
  lastReplayedAt?: string;
  lastReplayBatchId?: string;
  replayedBatchIds?: string[];
  succeededCount: number;
  failedCount: number;
  skippedCount: number;
  steps: BackendResourceMutationStepReceipt[];
}

export interface BackendResourceMutationBatchInput {
  id: string;
  idempotencyKey: string;
  operation: string;
  startedAt?: string;
  steps: BackendResourceMutationStep[];
}

export interface BackendResourceMutationOptions {
  startedAt?: string;
}

const summarizeMutationError = (error: unknown) => {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  return '未知错误';
};

export class BackendResourceMutationBatchError extends Error {
  receipt: BackendResourceMutationBatchReceipt;

  constructor(receipt: BackendResourceMutationBatchReceipt) {
    const failedStep = receipt.steps.find((step) => step.status === 'failed');
    super(
      `后端资源批次写入失败：${receipt.operation}${failedStep ? `，失败步骤 ${failedStep.id}: ${failedStep.errorMessage}` : ''}`,
    );
    this.name = 'BackendResourceMutationBatchError';
    this.receipt = receipt;
  }
}

const serializeBackendResourceMutationBatch = (
  input: BackendResourceMutationBatchInput,
): CognitiveOsBackendResourceMutationBatchRequest => ({
  id: input.id,
  idempotencyKey: input.idempotencyKey,
  operation: input.operation,
  startedAt: input.startedAt,
  steps: input.steps.map((step) =>
    step.operation === 'delete'
      ? {
          id: step.id,
          operation: step.operation,
          resourceId: step.resourceId,
          tableName: step.tableName,
        }
      : step.operation === 'patch'
      ? {
          id: step.id,
          operation: step.operation,
          patch: step.patch as Record<string, unknown>,
          resourceId: step.resourceId,
          tableName: step.tableName,
        }
      : {
          id: step.id,
          operation: step.operation,
          resourceId: step.resourceId,
          row: step.row as Record<string, unknown>,
          tableName: step.tableName,
        },
  ),
});

export async function runBackendResourceMutationBatch(
  api: BackendResourceMutationApi,
  input: BackendResourceMutationBatchInput,
): Promise<BackendResourceMutationBatchReceipt> {
  if (api.runResourceMutationBatch) {
    return api.runResourceMutationBatch(serializeBackendResourceMutationBatch(input));
  }

  const startedAt = input.startedAt ?? new Date().toISOString();
  const stepReceipts: BackendResourceMutationStepReceipt[] = [];
  let shouldSkipRemainingSteps = false;

  for (const step of input.steps) {
    if (shouldSkipRemainingSteps) {
      stepReceipts.push({
        id: step.id,
        operation: step.operation,
        resourceId: step.resourceId,
        tableName: step.tableName,
        status: 'skipped',
        completedAt: startedAt,
      });
      continue;
    }

    try {
      await step.run(api);
      stepReceipts.push({
        id: step.id,
        operation: step.operation,
        resourceId: step.resourceId,
        tableName: step.tableName,
        status: 'succeeded',
        completedAt: startedAt,
      });
    } catch (error) {
      stepReceipts.push({
        id: step.id,
        operation: step.operation,
        resourceId: step.resourceId,
        tableName: step.tableName,
        status: 'failed',
        completedAt: startedAt,
        errorMessage: summarizeMutationError(error),
      });
      shouldSkipRemainingSteps = true;
    }
  }

  const succeededCount = stepReceipts.filter((step) => step.status === 'succeeded').length;
  const failedCount = stepReceipts.filter((step) => step.status === 'failed').length;
  const skippedCount = stepReceipts.filter((step) => step.status === 'skipped').length;
  const receipt: BackendResourceMutationBatchReceipt = {
    id: input.id,
    idempotencyKey: input.idempotencyKey,
    operation: input.operation,
    status: failedCount > 0 ? (succeededCount > 0 ? 'partial' : 'failed') : 'succeeded',
    startedAt,
    completedAt: startedAt,
    succeededCount,
    failedCount,
    skippedCount,
    steps: stepReceipts,
  };

  if (failedCount > 0) {
    throw new BackendResourceMutationBatchError(receipt);
  }

  return receipt;
}

const createUpsertResourceStep = <Row>(
  id: string,
  tableName: CognitiveOsBackendResourceTableName,
  row: Row,
  resourceId?: string,
): BackendResourceMutationStep => ({
  id,
  operation: 'upsert',
  resourceId,
  row,
  tableName,
  run: (api) => api.upsertResource(tableName, row, resourceId),
});

export const createDeleteResourceStep = (
  id: string,
  tableName: CognitiveOsBackendResourceTableName,
  resourceId: string,
): BackendResourceMutationStep => ({
  id,
  operation: 'delete',
  resourceId,
  tableName,
  run: (api) => api.deleteResource(tableName, resourceId),
});

const createPatchResourceStep = <Row>(
  id: string,
  tableName: CognitiveOsBackendResourceTableName,
  resourceId: string,
  patch: Partial<Row>,
): BackendResourceMutationStep => ({
  id,
  operation: 'patch',
  patch,
  resourceId,
  tableName,
  run: (api) => api.patchResource(tableName, resourceId, patch),
});

const createAuditEventStep = (event: AuditEvent) =>
  createUpsertResourceStep(`upsert-audit-event-${event.id}`, 'audit_events', event, event.id);

export async function persistChannelCreationResources(
  api: BackendResourceMutationApi,
  result: ChannelCreationResult,
  options: BackendResourceMutationOptions = {},
) {
  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-channel-creation-${result.channel.id}`,
    idempotencyKey: `resource-batch:channel-creation:${result.channel.id}`,
    operation: '创建频道资源包',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(`upsert-channel-${result.channel.id}`, 'channels', result.channel, result.channel.id),
      ...(result.defaultCanvas
        ? [
            createUpsertResourceStep(
              `upsert-channel-canvas-${result.defaultCanvas.id}`,
              'channel_canvases',
              result.defaultCanvas,
              result.defaultCanvas.id,
            ),
          ]
        : []),
      ...(result.defaultCanvasBlocks ?? []).map((block) =>
        createUpsertResourceStep(`upsert-channel-canvas-block-${block.id}`, 'channel_canvas_blocks', block, block.id),
      ),
      ...(result.defaultPinnedItem
        ? [
            createUpsertResourceStep(
              `upsert-channel-pinned-item-${result.defaultPinnedItem.id}`,
              'channel_pinned_items',
              result.defaultPinnedItem,
              result.defaultPinnedItem.id,
            ),
          ]
        : []),
      createUpsertResourceStep(
        `upsert-channel-member-${result.adminMember.id}`,
        'channel_members',
        result.adminMember,
        result.adminMember.id,
      ),
      createUpsertResourceStep(
        `upsert-channel-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createAuditEventStep(result.auditEvent),
    ],
  });
}

export async function persistChannelLifecycleMutationResources(
  api: BackendResourceMutationApi,
  result: ChannelLifecycleMutationResult,
  options: BackendResourceMutationOptions = {},
) {
  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-channel-lifecycle-${result.channel.id}-${result.channel.status}`,
    idempotencyKey: `resource-batch:channel-lifecycle:${result.channel.id}:${result.channel.status}`,
    operation: '更新频道生命周期',
    startedAt: options.startedAt,
    steps: [
      createPatchResourceStep('patch-channel-status', 'channels', result.channel.id, {
        status: result.channel.status,
      }),
      createAuditEventStep(result.auditEvent),
    ],
  });
}

export async function persistInactiveChannelArchiveResources(
  api: BackendResourceMutationApi,
  result: InactiveChannelArchiveResult,
  options: BackendResourceMutationOptions = {},
) {
  const archivedChannelIds = new Set(result.archivedChannelIds);
  const archivedChannels = result.channels.filter((channel) => archivedChannelIds.has(channel.id));

  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-inactive-channel-archive-${result.archivedChannelIds.join('-')}`,
    idempotencyKey: `resource-batch:inactive-channel-archive:${result.archivedChannelIds.join(',')}`,
    operation: '自动归档不活跃频道',
    startedAt: options.startedAt,
    steps: [
      ...archivedChannels.map((channel) =>
        createPatchResourceStep(`patch-channel-status-${channel.id}`, 'channels', channel.id, {
          status: channel.status,
        }),
      ),
      ...result.auditEvents.map(createAuditEventStep),
    ],
  });
}

export async function persistChannelListItemCreationResources(
  api: BackendResourceMutationApi,
  result: ChannelListItemCreationResult,
  options: BackendResourceMutationOptions = {},
) {
  const steps = [
    createUpsertResourceStep(
      `upsert-channel-list-item-${result.item.id}`,
      'channel_list_items',
      result.item,
      result.item.id,
    ),
    ...(result.auditEvent ? [createAuditEventStep(result.auditEvent)] : []),
  ];

  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-channel-list-item-${result.item.id}`,
    idempotencyKey: `resource-batch:channel-list-item:${result.item.id}`,
    operation: '创建频道工作表条目',
    startedAt: options.startedAt,
    steps,
  });
}

export async function persistChannelCanvasBlockCreationResources(
  api: BackendResourceMutationApi,
  result: ChannelCanvasBlockCreationResult,
  options: BackendResourceMutationOptions = {},
) {
  const steps = [
    createUpsertResourceStep(
      `upsert-channel-canvas-block-${result.block.id}`,
      'channel_canvas_blocks',
      result.block,
      result.block.id,
    ),
    ...(result.auditEvent ? [createAuditEventStep(result.auditEvent)] : []),
  ];

  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-channel-canvas-block-${result.block.id}`,
    idempotencyKey: `resource-batch:channel-canvas-block:${result.block.id}`,
    operation: '创建频道文档内容块',
    startedAt: options.startedAt,
    steps,
  });
}

export async function persistExternalInformationSourceResources(
  api: BackendResourceMutationApi,
  result: CreateChannelExternalInformationSourceResult,
  options: BackendResourceMutationOptions = {},
) {
  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-external-source-${result.source.id}`,
    idempotencyKey: `resource-batch:external-source:${result.source.id}`,
    operation: '创建外部信息源',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(
        `upsert-external-source-${result.source.id}`,
        'external_information_sources',
        result.source,
        result.source.id,
      ),
      createAuditEventStep(result.auditEvent),
    ],
  });
}

export async function persistExternalScanJobResources(
  api: BackendResourceMutationApi,
  result: QueueExternalScanJobResult,
  options: BackendResourceMutationOptions = {},
) {
  if (!result.job) {
    const operation = result.wasLegalReviewRequired ? '暂停外部扫描任务等待法务复核' : '阻止外部扫描任务';

    return runBackendResourceMutationBatch(api, {
      id: `resource-batch-external-scan-job-blocked-${result.auditEvent.targetId}`,
      idempotencyKey: `resource-batch:external-scan-job-blocked:${result.auditEvent.id}`,
      operation,
      startedAt: options.startedAt,
      steps: [createAuditEventStep(result.auditEvent)],
    });
  }

  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-external-scan-job-${result.job.id}`,
    idempotencyKey: `resource-batch:external-scan-job:${result.job.idempotencyKey}`,
    operation: '派发外部扫描任务',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(
        `upsert-external-scan-job-${result.job.id}`,
        'external_scanner_jobs',
        result.job,
        result.job.id,
      ),
      createAuditEventStep(result.auditEvent),
    ],
  });
}

export interface SignalHubNotificationDeliveryBatchResources {
  intents: SignalHubNotificationDeliveryIntent[];
  receipts: SignalHubNotificationDeliveryReceipt[];
}

export interface SignalHubNotificationDeliveryBatchResourceOptions extends BackendResourceMutationOptions {
  batchId?: string;
  idempotencyKey?: string;
}

export async function persistSignalHubNotificationDeliveryBatchResources(
  api: BackendResourceMutationApi,
  batch: SignalHubNotificationDeliveryBatchResources,
  options: SignalHubNotificationDeliveryBatchResourceOptions = {},
) {
  const rows = [...batch.intents, ...batch.receipts];
  const primaryId = batch.intents[0]?.id ?? batch.receipts[0]?.id ?? 'empty';
  const idempotencyKeys = [...new Set(rows.map((row) => row.idempotencyKey))].sort();

  return runBackendResourceMutationBatch(api, {
    id: options.batchId ?? `resource-batch-notification-delivery-${primaryId}`,
    idempotencyKey:
      options.idempotencyKey ??
      `resource-batch:notification-delivery:${idempotencyKeys.length > 0 ? idempotencyKeys.join('|') : primaryId}`,
    operation: '持久化 SignalHub 通知投递批次',
    startedAt: options.startedAt,
    steps: [
      ...batch.intents.map((intent) =>
        createUpsertResourceStep(
          `upsert-notification-delivery-intent-${intent.id}`,
          'notification_delivery_intents',
          intent,
          intent.id,
        ),
      ),
      ...batch.receipts.map((receipt) =>
        createUpsertResourceStep(
          `upsert-notification-delivery-receipt-${receipt.id}`,
          'notification_delivery_receipts',
          receipt,
          receipt.id,
        ),
      ),
    ],
  });
}

export async function persistActionPromotionResources(
  api: BackendResourceMutationApi,
  result: {
    action: ActionItem;
    auditEvent: AuditEvent;
    outboxItems?: WorkflowOutboxItem[];
  },
  options: BackendResourceMutationOptions = {},
) {
  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-action-promotion-${result.action.id}`,
    idempotencyKey: `resource-batch:action-promotion:${result.action.id}`,
    operation: '推进建议到行动队列',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(`upsert-action-${result.action.id}`, 'actions', result.action, result.action.id),
      ...(result.outboxItems ?? []).map((item) =>
        createUpsertResourceStep(`upsert-outbox-item-${item.id}`, 'workflow_outbox_items', item, item.id),
      ),
      createAuditEventStep(result.auditEvent),
    ],
  });
}

export const persistConnectorConfigResource = (
  api: BackendResourceMutationApi,
  config: ProjectManagementConnectorConfig,
  options: BackendResourceMutationOptions = {},
) =>
  runBackendResourceMutationBatch(api, {
    id: `resource-batch-connector-config-${config.targetSystem}`,
    idempotencyKey: `resource-batch:connector-config:${config.targetSystem}`,
    operation: '更新 Connector 配置',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(
        `upsert-connector-config-${config.targetSystem}`,
        'connector_configs',
        config,
        config.targetSystem,
      ),
    ],
  });

export async function persistConnectorJobQueueResources(
  api: BackendResourceMutationApi,
  {
    job,
    request,
  }: {
    job: ProjectManagementConnectorJob;
    request: ProjectManagementConnectorRequest;
  },
  options: BackendResourceMutationOptions = {},
) {
  return runBackendResourceMutationBatch(api, {
    id: `resource-batch-connector-job-${job.id}`,
    idempotencyKey: `resource-batch:connector-job:${request.id}:${job.id}`,
    operation: '创建项目管理 Connector Job',
    startedAt: options.startedAt,
    steps: [
      createUpsertResourceStep(`upsert-connector-request-${request.id}`, 'connector_requests', request, request.id),
      createUpsertResourceStep(`upsert-connector-job-${job.id}`, 'connector_jobs', job, job.id),
    ],
  });
}
