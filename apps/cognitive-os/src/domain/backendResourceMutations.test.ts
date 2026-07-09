import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { createChannelFromManagement, createProjectChannelFromDomain } from './channelCreation';
import { archiveChannel, archiveInactiveChannels, restoreChannel } from './channelLifecycle';
import {
  createChannelExternalInformationSource,
  queueExternalScanJob,
} from './externalSourceGovernance';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from './selectors';
import {
  captureSerializableBackendResourceMutationBatch,
  persistActionPromotionResources,
  persistChannelCanvasBlockCreationResources,
  persistChannelCreationResources,
  persistChannelListItemCreationResources,
  persistChannelLifecycleMutationResources,
  persistConnectorConfigResource,
  persistConnectorJobQueueResources,
  persistExternalInformationSourceResources,
  persistExternalScanJobResources,
  persistInactiveChannelArchiveResources,
  persistProjectInitiationReviewVoteResources,
  persistSignalHubNotificationDeliveryBatchResources,
  runBackendResourceMutationBatch,
  runSerializedBackendResourceMutationBatch,
  type BackendResourceMutationApi,
} from './backendResourceMutations';
import {
  createChannelCanvasBlockFromDiscussion,
  createChannelListItemFromMessage,
  materializeChannelWorkArtifactsForTemplate,
} from './channelWorkArtifacts';
import { createActionApprovalOutboxItem } from './workflowOutbox';
import type {
  CognitiveOsBackendResourceMutationBatchRequest,
  CognitiveOsBackendResourceTableName,
} from './backendApi';
import type { ActionItem, AuditEvent, ChannelDiscussion, ChannelMessage } from './types';

const createRecordingApi = () => {
  const calls: Array<{
    method: 'delete' | 'patch' | 'upsert';
    resourceId?: string;
    row?: unknown;
    tableName: CognitiveOsBackendResourceTableName;
  }> = [];
  const api: BackendResourceMutationApi = {
    deleteResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, resourceId: string) => {
      calls.push({ method: 'delete', tableName, resourceId });
      return { id: resourceId } as Row;
    },
    patchResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, resourceId: string, patch: Partial<Row>) => {
      calls.push({ method: 'patch', tableName, resourceId, row: patch });
      return {
        id: resourceId,
        ...patch,
      } as Row;
    },
    upsertResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, row: Row, resourceId?: string) => {
      calls.push({ method: 'upsert', tableName, resourceId, row });
      return row;
    },
  };

  return { api, calls };
};

const createBatchEndpointRecordingApi = () => {
  const fallbackCalls: Array<{
    method: 'delete' | 'patch' | 'upsert';
    resourceId?: string;
    row?: unknown;
    tableName: CognitiveOsBackendResourceTableName;
  }> = [];
  const batchRequests: CognitiveOsBackendResourceMutationBatchRequest[] = [];
  const api: BackendResourceMutationApi = {
    deleteResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, resourceId: string) => {
      fallbackCalls.push({ method: 'delete', tableName, resourceId });
      return { id: resourceId } as Row;
    },
    patchResource: async <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      resourceId: string,
      patch: Partial<Row>,
    ) => {
      fallbackCalls.push({ method: 'patch', tableName, resourceId, row: patch });
      return { id: resourceId, ...patch } as Row;
    },
    upsertResource: async <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      row: Row,
      resourceId?: string,
    ) => {
      fallbackCalls.push({ method: 'upsert', tableName, resourceId, row });
      return row;
    },
    runResourceMutationBatch: async (request) => {
      batchRequests.push(request);
      return {
        id: request.id,
        idempotencyKey: request.idempotencyKey,
        operation: request.operation,
        status: 'succeeded',
        startedAt: request.startedAt ?? '2026-05-21T12:10:00.000Z',
        completedAt: request.startedAt ?? '2026-05-21T12:10:00.000Z',
        succeededCount: request.steps.length,
        failedCount: 0,
        skippedCount: 0,
        steps: request.steps.map((step) => ({
          id: step.id,
          operation: step.operation,
          resourceId: step.resourceId,
          tableName: step.tableName,
          status: 'succeeded',
          completedAt: request.startedAt ?? '2026-05-21T12:10:00.000Z',
        })),
      };
    },
  };

  return { api, batchRequests, fallbackCalls };
};

describe('backend resource mutations', () => {
  it('returns an auditable receipt for successful resource mutation batches', async () => {
    const { api, calls } = createRecordingApi();

    const receipt = await runBackendResourceMutationBatch(api, {
      id: 'resource-batch-channel-create',
      idempotencyKey: 'resource-batch:channel-create:channel-growth',
      operation: '创建频道资源包',
      startedAt: '2026-05-21T12:10:00.000Z',
      steps: [
        {
          id: 'upsert-channel',
          operation: 'upsert',
          resourceId: 'channel-growth',
          row: { id: 'channel-growth' },
          tableName: 'channels',
          run: (resourceApi) => resourceApi.upsertResource('channels', { id: 'channel-growth' }, 'channel-growth'),
        },
        {
          id: 'upsert-audit',
          operation: 'upsert',
          resourceId: 'audit-channel-growth',
          row: { id: 'audit-channel-growth' },
          tableName: 'audit_events',
          run: (resourceApi) =>
            resourceApi.upsertResource('audit_events', { id: 'audit-channel-growth' }, 'audit-channel-growth'),
        },
      ],
    });

    expect(receipt).toEqual({
      id: 'resource-batch-channel-create',
      idempotencyKey: 'resource-batch:channel-create:channel-growth',
      operation: '创建频道资源包',
      status: 'succeeded',
      startedAt: '2026-05-21T12:10:00.000Z',
      completedAt: '2026-05-21T12:10:00.000Z',
      succeededCount: 2,
      failedCount: 0,
      skippedCount: 0,
      steps: [
        {
          id: 'upsert-channel',
          operation: 'upsert',
          resourceId: 'channel-growth',
          tableName: 'channels',
          status: 'succeeded',
          completedAt: '2026-05-21T12:10:00.000Z',
        },
        {
          id: 'upsert-audit',
          operation: 'upsert',
          resourceId: 'audit-channel-growth',
          tableName: 'audit_events',
          status: 'succeeded',
          completedAt: '2026-05-21T12:10:00.000Z',
        },
      ],
    });
    expect(calls.map((call) => call.tableName)).toEqual(['channels', 'audit_events']);
  });

  it('throws a typed error with a partial receipt when a resource mutation batch fails', async () => {
    const { api, calls } = createRecordingApi();

    await expect(
      runBackendResourceMutationBatch(api, {
        id: 'resource-batch-channel-create',
        idempotencyKey: 'resource-batch:channel-create:channel-growth',
        operation: '创建频道资源包',
        startedAt: '2026-05-21T12:10:00.000Z',
        steps: [
          {
            id: 'upsert-channel',
            operation: 'upsert',
            resourceId: 'channel-growth',
            row: { id: 'channel-growth' },
            tableName: 'channels',
            run: (resourceApi) => resourceApi.upsertResource('channels', { id: 'channel-growth' }, 'channel-growth'),
          },
          {
            id: 'upsert-member',
            operation: 'upsert',
            resourceId: 'member-growth-admin',
            row: { id: 'member-growth-admin' },
            tableName: 'channel_members',
            run: async () => {
              throw new Error('HTTP 409');
            },
          },
          {
            id: 'upsert-message',
            operation: 'upsert',
            resourceId: 'message-growth-created',
            row: { id: 'message-growth-created' },
            tableName: 'channel_messages',
            run: (resourceApi) =>
              resourceApi.upsertResource('channel_messages', { id: 'message-growth-created' }, 'message-growth-created'),
          },
        ],
      }),
    ).rejects.toMatchObject({
      name: 'BackendResourceMutationBatchError',
      receipt: {
        id: 'resource-batch-channel-create',
        status: 'partial',
        succeededCount: 1,
        failedCount: 1,
        skippedCount: 1,
        steps: [
          expect.objectContaining({ id: 'upsert-channel', status: 'succeeded' }),
          expect.objectContaining({
            errorMessage: 'HTTP 409',
            id: 'upsert-member',
            status: 'failed',
          }),
          expect.objectContaining({ id: 'upsert-message', status: 'skipped' }),
        ],
      },
    });
    expect(calls.map((call) => call.tableName)).toEqual(['channels']);
  });

  it('runs delete steps inside auditable resource mutation batches', async () => {
    const { api, calls } = createRecordingApi();

    const receipt = await runBackendResourceMutationBatch(api, {
      id: 'resource-batch-member-removal',
      idempotencyKey: 'resource-batch:member-removal:member-product',
      operation: '移出频道成员',
      startedAt: '2026-05-21T12:10:00.000Z',
      steps: [
        {
          id: 'delete-member',
          operation: 'delete',
          resourceId: 'member-product',
          tableName: 'channel_members',
          run: (resourceApi) => resourceApi.deleteResource('channel_members', 'member-product'),
        },
      ],
    });

    expect(calls).toEqual([
      {
        method: 'delete',
        resourceId: 'member-product',
        tableName: 'channel_members',
      },
    ]);
    expect(receipt).toMatchObject({
      id: 'resource-batch-member-removal',
      status: 'succeeded',
      succeededCount: 1,
      steps: [
        expect.objectContaining({
          id: 'delete-member',
          operation: 'delete',
          resourceId: 'member-product',
          status: 'succeeded',
          tableName: 'channel_members',
        }),
      ],
    });
  });

  it('persists channel creation output as normalized resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const result = createChannelFromManagement({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      group: 'domain',
      name: '增长实验',
      now: '2026-05-21T12:10:00.000Z',
    });
    const { api, calls } = createRecordingApi();

    const receipt = await persistChannelCreationResources(api, result, {
      startedAt: '2026-05-21T12:10:00.000Z',
    });

    expect(calls.map((call) => call.tableName)).toEqual([
      'channels',
      'channel_members',
      'channel_messages',
      'audit_events',
    ]);
    expect(calls[0]).toMatchObject({ method: 'upsert', row: result.channel });
    expect(calls[1]).toMatchObject({ method: 'upsert', row: result.adminMember });
    expect(calls[2]).toMatchObject({ method: 'upsert', row: result.message });
    expect(calls[3]).toMatchObject({ method: 'upsert', row: result.auditEvent });
    expect(receipt).toMatchObject({
      id: `resource-batch-channel-creation-${result.channel.id}`,
      idempotencyKey: `resource-batch:channel-creation:${result.channel.id}`,
      operation: '创建频道资源包',
      status: 'succeeded',
      succeededCount: 4,
      failedCount: 0,
      skippedCount: 0,
    });
    expect(receipt.steps.map((step) => `${step.operation}:${step.tableName}:${step.resourceId}`)).toEqual([
      `upsert:channels:${result.channel.id}`,
      `upsert:channel_members:${result.adminMember.id}`,
      `upsert:channel_messages:${result.message.id}`,
      `upsert:audit_events:${result.auditEvent.id}`,
    ]);
  });

  it('persists project channel creation output with the default BRD canvas resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-24T10:00:00.000Z');
    const result = createProjectChannelFromDomain({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      name: '自营收车',
      now: '2026-06-24T10:15:00.000Z',
      parentDomainChannelId: 'channel-owned',
    });
    const { api, calls } = createRecordingApi();

    const receipt = await persistChannelCreationResources(api, result, {
      startedAt: '2026-06-24T10:15:00.000Z',
    });

    expect(calls[0]).toMatchObject({ tableName: 'channels', row: result.channel });
    expect(calls.find((call) => call.tableName === 'channel_canvases')).toMatchObject({
      method: 'upsert',
      row: result.defaultCanvas,
    });
    expect(calls.find((call) => call.tableName === 'channel_pinned_items')).toMatchObject({
      method: 'upsert',
      row: result.defaultPinnedItem,
    });
    expect(calls.filter((call) => call.tableName === 'channel_canvas_blocks')).toHaveLength(
      result.defaultCanvasBlocks?.length ?? 0,
    );
    expect(receipt.succeededCount).toBe(6 + (result.defaultCanvasBlocks?.length ?? 0));
  });

  it('uses the backend resource mutation batch endpoint when the API supports it', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const result = createChannelFromManagement({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      group: 'domain',
      name: '增长实验',
      now: '2026-05-21T12:10:00.000Z',
    });
    const { api, batchRequests, fallbackCalls } = createBatchEndpointRecordingApi();

    const receipt = await persistChannelCreationResources(api, result, {
      startedAt: '2026-05-21T12:10:00.000Z',
    });

    expect(fallbackCalls).toEqual([]);
    expect(receipt).toMatchObject({
      id: `resource-batch-channel-creation-${result.channel.id}`,
      status: 'succeeded',
      succeededCount: 4,
    });
    expect(batchRequests).toEqual([
      {
        id: `resource-batch-channel-creation-${result.channel.id}`,
        idempotencyKey: `resource-batch:channel-creation:${result.channel.id}`,
        operation: '创建频道资源包',
        startedAt: '2026-05-21T12:10:00.000Z',
        steps: [
          {
            id: `upsert-channel-${result.channel.id}`,
            operation: 'upsert',
            resourceId: result.channel.id,
            row: result.channel,
            tableName: 'channels',
          },
          {
            id: `upsert-channel-member-${result.adminMember.id}`,
            operation: 'upsert',
            resourceId: result.adminMember.id,
            row: result.adminMember,
            tableName: 'channel_members',
          },
          {
            id: `upsert-channel-message-${result.message.id}`,
            operation: 'upsert',
            resourceId: result.message.id,
            row: result.message,
            tableName: 'channel_messages',
          },
          {
            id: `upsert-audit-event-${result.auditEvent.id}`,
            operation: 'upsert',
            resourceId: result.auditEvent.id,
            row: result.auditEvent,
            tableName: 'audit_events',
          },
        ],
      },
    ]);
  });

  it('persists SignalHub notification delivery intents and receipts through one resource mutation batch', async () => {
    const intent = {
      id: 'notification-delivery-intent-inbox-thread-support',
      channelId: 'channel-support',
      createdAt: '2026-06-14T15:10:00.000Z',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest' as const,
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      scheduledFor: '2026-06-14T16:00:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled' as const,
      title: 'Thread has a new reply',
    };
    const receipt = {
      id: 'notification-delivery-receipt-inbox-thread-support',
      channelId: 'channel-support',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest' as const,
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      intentId: intent.id,
      recordedAt: '2026-06-14T15:10:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled' as const,
    };
    const { api, batchRequests, fallbackCalls } = createBatchEndpointRecordingApi();

    const batchReceipt = await persistSignalHubNotificationDeliveryBatchResources(
      api,
      {
        intents: [intent],
        receipts: [receipt],
      },
      {
        startedAt: '2026-06-14T15:10:00.000Z',
      },
    );

    expect(fallbackCalls).toEqual([]);
    expect(batchReceipt).toMatchObject({
      id: 'resource-batch-notification-delivery-notification-delivery-intent-inbox-thread-support',
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(batchRequests).toEqual([
      {
        id: 'resource-batch-notification-delivery-notification-delivery-intent-inbox-thread-support',
        idempotencyKey:
          'resource-batch:notification-delivery:signalhub-notification-delivery:digest:inbox-thread-support',
        operation: '持久化 SignalHub 通知投递批次',
        startedAt: '2026-06-14T15:10:00.000Z',
        steps: [
          {
            id: `upsert-notification-delivery-intent-${intent.id}`,
            operation: 'upsert',
            resourceId: intent.id,
            row: intent,
            tableName: 'notification_delivery_intents',
          },
          {
            id: `upsert-notification-delivery-receipt-${receipt.id}`,
            operation: 'upsert',
            resourceId: receipt.id,
            row: receipt,
            tableName: 'notification_delivery_receipts',
          },
        ],
      },
    ]);
  });

  it('persists message-to-list output as a channel list item resource batch', async () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-21T12:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const experimentList = artifacts.lists.find((list) => list.kind === 'experiment_tracker') ?? artifacts.lists[0];
    const message: ChannelMessage = {
      id: 'message-roi-proof',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '验证 ROI 材料是否能推动预算审批。',
      createdAt: '2026-05-21T12:05:00.000Z',
      kind: 'message',
    };
    const result = createChannelListItemFromMessage({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingItems: [],
      list: experimentList,
      message,
      now: '2026-05-21T12:06:00.000Z',
    });
    const { api, batchRequests, fallbackCalls } = createBatchEndpointRecordingApi();

    const receipt = await persistChannelListItemCreationResources(api, result, {
      startedAt: '2026-05-21T12:06:00.000Z',
    });

    expect(fallbackCalls).toEqual([]);
    expect(receipt).toMatchObject({
      id: `resource-batch-channel-list-item-${result.item.id}`,
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(batchRequests).toEqual([
      {
        id: `resource-batch-channel-list-item-${result.item.id}`,
        idempotencyKey: `resource-batch:channel-list-item:${result.item.id}`,
        operation: '创建频道工作表条目',
        startedAt: '2026-05-21T12:06:00.000Z',
        steps: [
          {
            id: `upsert-channel-list-item-${result.item.id}`,
            operation: 'upsert',
            resourceId: result.item.id,
            row: result.item,
            tableName: 'channel_list_items',
          },
          {
            id: `upsert-audit-event-${result.auditEvent?.id}`,
            operation: 'upsert',
            resourceId: result.auditEvent?.id,
            row: result.auditEvent,
            tableName: 'audit_events',
          },
        ],
      },
    ]);
  });

  it('persists discussion-to-Canvas output as a channel Canvas block resource batch', async () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-21T12:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const discussion: ChannelDiscussion = {
      id: 'discussion-channel-sales-message-roi-decision',
      closedAt: '2026-05-21T12:05:00.000Z',
      createdAt: '2026-05-21T12:03:00.000Z',
      createdBy: 'member-sales-owner',
      linkedIdeaIds: ['idea-roi'],
      linkedOpportunityIds: [],
      linkedSignalIds: [],
      outcome: 'decision_record',
      parentChannelId: 'channel-sales',
      participantIds: ['member-sales-owner'],
      sensitivity: 'internal',
      sourceRefs: ['message:message-roi-proof'],
      status: 'closed',
      title: '预算委员会 ROI 材料推进决策',
      topic: '确认先用一页 ROI 材料测试预算委员会复述和审批推进。',
    };
    const result = createChannelCanvasBlockFromDiscussion({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      canvas: artifacts.canvases[0],
      discussion,
      existingBlocks: artifacts.canvasBlocks,
      now: '2026-05-21T12:06:00.000Z',
    });
    const { api, batchRequests, fallbackCalls } = createBatchEndpointRecordingApi();

    const receipt = await persistChannelCanvasBlockCreationResources(api, result, {
      startedAt: '2026-05-21T12:06:00.000Z',
    });

    expect(fallbackCalls).toEqual([]);
    expect(receipt).toMatchObject({
      id: `resource-batch-channel-canvas-block-${result.block.id}`,
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(batchRequests).toEqual([
      {
        id: `resource-batch-channel-canvas-block-${result.block.id}`,
        idempotencyKey: `resource-batch:channel-canvas-block:${result.block.id}`,
        operation: '创建频道文档内容块',
        startedAt: '2026-05-21T12:06:00.000Z',
        steps: [
          {
            id: `upsert-channel-canvas-block-${result.block.id}`,
            operation: 'upsert',
            resourceId: result.block.id,
            row: result.block,
            tableName: 'channel_canvas_blocks',
          },
          {
            id: `upsert-audit-event-${result.auditEvent?.id}`,
            operation: 'upsert',
            resourceId: result.auditEvent?.id,
            row: result.auditEvent,
            tableName: 'audit_events',
          },
        ],
      },
    ]);
  });

  it('persists channel lifecycle mutations and inactive archive batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const archived = archiveChannel({
      actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
      channel,
      members: snapshot.channelMembers,
      now: '2026-05-21T12:20:00.000Z',
    });
    const restored = restoreChannel({
      actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
      channel: archived.channel,
      members: snapshot.channelMembers,
      now: '2026-05-21T12:30:00.000Z',
    });
    const inactiveArchive = archiveInactiveChannels({
      auditEvents: [],
      channels: snapshot.channels,
      messages: [],
      now: '2026-09-01T12:00:00.000Z',
    });
    const { api, calls } = createRecordingApi();

    await persistChannelLifecycleMutationResources(api, archived);
    await persistChannelLifecycleMutationResources(api, restored);
    await persistInactiveChannelArchiveResources(api, inactiveArchive);

    expect(calls[0]).toMatchObject({
      method: 'patch',
      tableName: 'channels',
      resourceId: channel.id,
      row: { status: 'Archived' },
    });
    expect(calls[1]).toMatchObject({
      method: 'upsert',
      tableName: 'audit_events',
      row: archived.auditEvent,
    });
    expect(calls[2]).toMatchObject({
      method: 'patch',
      tableName: 'channels',
      resourceId: channel.id,
      row: { status: 'Active' },
    });
    expect(calls.filter((call) => call.tableName === 'audit_events')).toHaveLength(
      2 + inactiveArchive.auditEvents.length,
    );
  });

  it('persists external source governance mutations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const sourceResult = createChannelExternalInformationSource({
      actorName: '销售负责人',
      channel,
      existingSources: snapshot.externalInformationSources,
      now: '2026-05-21T12:40:00.000Z',
    });
    const jobResult = queueExternalScanJob({
      actorName: '销售负责人',
      existingJobs: snapshot.externalScannerJobs,
      now: '2026-05-21T12:45:00.000Z',
      source: sourceResult.source,
    });
    const { api, calls } = createRecordingApi();

    await persistExternalInformationSourceResources(api, sourceResult);
    await persistExternalScanJobResources(api, jobResult);

    expect(calls.map((call) => call.tableName)).toEqual([
      'external_information_sources',
      'audit_events',
      'external_scanner_jobs',
      'audit_events',
    ]);
    expect(calls[0]).toMatchObject({ row: sourceResult.source });
    expect(calls[2]).toMatchObject({ row: jobResult.job });
  });

  it('persists action promotion with approval outbox when provided', async () => {
    const action: ActionItem = {
      id: 'action-diff-channel-sales-high-risk',
      priority: 'P1',
      riskLevel: 'L2',
      status: 'NeedsHuman',
      title: '确认 Daily Diff：预算委员会阻塞信号显著升温',
    };
    const auditEvent: AuditEvent = {
      id: 'audit-action-diff-channel-sales-high-risk',
      action: 'cognitive_diff.action_promoted',
      actor: '销售负责人',
      createdAt: '2026-05-24T08:00:00.000Z',
      summary: '销售负责人将 Daily Diff 建议转入行动队列',
      targetId: action.id,
      targetType: 'ActionItem',
    };
    const approvalOutboxItem = createActionApprovalOutboxItem(action, '销售负责人', 'approve', '2026-05-24T08:00:00.000Z');
    const { api, calls } = createRecordingApi();

    await persistActionPromotionResources(api, {
      action,
      auditEvent,
      outboxItems: [approvalOutboxItem],
    });

    expect(calls.map((call) => call.tableName)).toEqual(['actions', 'workflow_outbox_items', 'audit_events']);
    expect(calls[0]).toMatchObject({ row: action });
    expect(calls[1]).toMatchObject({ row: approvalOutboxItem });
    expect(calls[2]).toMatchObject({ row: auditEvent });
  });

  it('persists an initiation review vote by patching the message poll and double-writing the audit event', async () => {
    const reviewMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: 'PMO',
      authorRole: 'PMO',
      channelId: 'channel-project-management',
      content: '<p>立项评审：自营收车</p>',
      createdAt: '2026-06-24T10:00:00.000Z',
      id: 'message-review-root',
      kind: 'message',
      poll: {
        id: 'poll-review',
        options: [
          { id: 'poll-review-option-0', label: '通过', voterIds: ['member-pmo', 'member-tech-lead'] },
          { id: 'poll-review-option-1', label: '有条件通过', voterIds: [] },
          { id: 'poll-review-option-2', label: '退回修改', voterIds: [] },
          { id: 'poll-review-option-3', label: '不通过', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '立项评审投票',
      },
      sourceRefs: ['project-initiation:initiation-owned-cars-v1'],
    };
    const auditEvent: AuditEvent = {
      id: 'audit-initiation-review-vote-message-review-root-member-tech-lead',
      action: 'initiation_review.vote_cast',
      actor: '技术负责人',
      createdAt: '2026-06-24T12:00:00.000Z',
      summary: '技术负责人 在「自营收车」立项评审投票：通过',
      targetId: 'message-review-root',
      targetType: 'ChannelMessage',
    };
    const { api, calls } = createRecordingApi();

    await persistProjectInitiationReviewVoteResources(api, { auditEvent, message: reviewMessage });

    expect(calls.map((call) => call.tableName)).toEqual(['channel_messages', 'audit_events']);
    expect(calls[0]).toMatchObject({
      method: 'patch',
      resourceId: 'message-review-root',
      row: { poll: reviewMessage.poll },
    });
    expect(calls[1]).toMatchObject({ method: 'upsert', row: auditEvent });
  });

  it('persists connector configs and queued connector job resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const { api, calls } = createRecordingApi();

    await persistConnectorConfigResource(api, {
      ...snapshot.connectorConfigs.generic,
      lastValidatedAt: '2026-05-21T12:50:00.000Z',
      mode: 'live',
    });
    await persistConnectorJobQueueResources(api, { job, request });

    expect(calls.map((call) => call.tableName)).toEqual([
      'connector_configs',
      'connector_requests',
      'connector_jobs',
    ]);
    expect(calls[0]).toMatchObject({
      method: 'upsert',
      resourceId: 'generic',
    });
    expect(calls[1]).toMatchObject({
      method: 'upsert',
      row: request,
    });
    expect(calls[2]).toMatchObject({
      method: 'upsert',
      row: job,
    });
  });
});

describe('serializable offline mutation capture and replay', () => {
  const fallback = {
    id: 'offline-mutation-channel_list_item.create-item-roi',
    idempotencyKey: 'offline-mutation:channel_list_item.create:item-roi',
    operation: 'channel_list_item.create',
  };

  it('captures a batch-producing closure as a run-free serializable request', () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-21T12:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const experimentList = artifacts.lists.find((list) => list.kind === 'experiment_tracker') ?? artifacts.lists[0];
    const message: ChannelMessage = {
      id: 'message-roi-proof',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '验证 ROI 材料是否能推动预算审批。',
      createdAt: '2026-05-21T12:05:00.000Z',
      kind: 'message',
    };
    const result = createChannelListItemFromMessage({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingItems: [],
      list: experimentList,
      message,
      now: '2026-05-21T12:06:00.000Z',
    });

    const request = captureSerializableBackendResourceMutationBatch(
      (api) => persistChannelListItemCreationResources(api, result, { startedAt: '2026-05-21T12:06:00.000Z' }),
      fallback,
    );

    expect(request).toEqual({
      id: `resource-batch-channel-list-item-${result.item.id}`,
      idempotencyKey: `resource-batch:channel-list-item:${result.item.id}`,
      operation: '创建频道工作表条目',
      startedAt: '2026-05-21T12:06:00.000Z',
      steps: [
        {
          id: `upsert-channel-list-item-${result.item.id}`,
          operation: 'upsert',
          resourceId: result.item.id,
          row: result.item,
          tableName: 'channel_list_items',
        },
        {
          id: `upsert-audit-event-${result.auditEvent?.id}`,
          operation: 'upsert',
          resourceId: result.auditEvent?.id,
          row: result.auditEvent,
          tableName: 'audit_events',
        },
      ],
    });
    // 捕获出的 step 是纯数据（不含闭包 run），可 JSON 往返。
    request?.steps.forEach((step) => expect('run' in step).toBe(false));
    expect(JSON.parse(JSON.stringify(request))).toEqual(request);
  });

  it('captures a raw upsert closure as a synthesized single-step request using the fallback descriptor', () => {
    const auditEvent: AuditEvent = {
      id: 'audit-action-promoted-1',
      action: 'cognitive_diff.action_promoted',
      actor: '销售负责人',
      createdAt: '2026-07-05T10:00:00.000Z',
      summary: '销售负责人将 Daily Diff 建议转入行动队列',
      targetId: 'action-1',
      targetType: 'ActionItem',
    };

    const request = captureSerializableBackendResourceMutationBatch(
      (api) => api.upsertResource('audit_events', auditEvent, auditEvent.id),
      {
        id: 'offline-mutation-cognitive_diff.action_promoted-audit-action-promoted-1',
        idempotencyKey: 'offline-mutation:cognitive_diff.action_promoted:audit-action-promoted-1',
        operation: 'cognitive_diff.action_promoted',
      },
    );

    expect(request).toEqual({
      id: 'offline-mutation-cognitive_diff.action_promoted-audit-action-promoted-1',
      idempotencyKey: 'offline-mutation:cognitive_diff.action_promoted:audit-action-promoted-1',
      operation: 'cognitive_diff.action_promoted',
      steps: [
        {
          id: 'offline-mutation-cognitive_diff.action_promoted-audit-action-promoted-1-step-0',
          operation: 'upsert',
          resourceId: auditEvent.id,
          row: auditEvent,
          tableName: 'audit_events',
        },
      ],
    });
  });

  it('captures raw patch and delete closures with the correct discriminated step shape', () => {
    const patchRequest = captureSerializableBackendResourceMutationBatch(
      (api) => api.patchResource('channel_list_items', 'item-1', { fieldValues: { status: 'done' } }),
      { id: 'fb', idempotencyKey: 'fb-key', operation: 'channel_list_item.update' },
    );
    expect(patchRequest?.steps[0]).toEqual({
      id: 'fb-step-0',
      operation: 'patch',
      patch: { fieldValues: { status: 'done' } },
      resourceId: 'item-1',
      tableName: 'channel_list_items',
    });

    const deleteRequest = captureSerializableBackendResourceMutationBatch(
      (api) => api.deleteResource('channel_list_items', 'item-1'),
      { id: 'fb', idempotencyKey: 'fb-key', operation: 'channel_list_item.delete' },
    );
    expect(deleteRequest?.steps[0]).toEqual({
      id: 'fb-step-0',
      operation: 'delete',
      resourceId: 'item-1',
      tableName: 'channel_list_items',
    });
  });

  it('replays a serialized request through the batch endpoint when available', async () => {
    const { api, batchRequests, fallbackCalls } = createBatchEndpointRecordingApi();
    const request: CognitiveOsBackendResourceMutationBatchRequest = {
      id: 'offline-mutation-replay',
      idempotencyKey: 'offline-mutation:replay',
      operation: 'channel_canvas_block.update',
      steps: [
        {
          id: 'step-0',
          operation: 'upsert',
          resourceId: 'block-1',
          row: { id: 'block-1', body: '更新内容' },
          tableName: 'channel_canvas_blocks',
        },
      ],
    };

    await runSerializedBackendResourceMutationBatch(api, request);

    expect(batchRequests).toEqual([request]);
    expect(fallbackCalls).toEqual([]);
  });

  it('replays a serialized request step-by-step in order when no batch endpoint exists', async () => {
    const { api, calls } = createRecordingApi();
    const request: CognitiveOsBackendResourceMutationBatchRequest = {
      id: 'offline-mutation-replay',
      idempotencyKey: 'offline-mutation:replay',
      operation: 'channel_lifecycle',
      steps: [
        { id: 's0', operation: 'upsert', resourceId: 'channel-1', row: { id: 'channel-1' }, tableName: 'channels' },
        { id: 's1', operation: 'patch', patch: { status: 'Archived' }, resourceId: 'channel-1', tableName: 'channels' },
        { id: 's2', operation: 'delete', resourceId: 'member-1', tableName: 'channel_members' },
      ],
    };

    await runSerializedBackendResourceMutationBatch(api, request);

    expect(calls).toEqual([
      { method: 'upsert', tableName: 'channels', resourceId: 'channel-1', row: { id: 'channel-1' } },
      { method: 'patch', tableName: 'channels', resourceId: 'channel-1', row: { status: 'Archived' } },
      { method: 'delete', tableName: 'channel_members', resourceId: 'member-1' },
    ]);
  });
});
