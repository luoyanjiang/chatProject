import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  hydrateSnapshotWithBackendResources,
  loadBackendResourceHydrationInput,
} from './backendResourceHydration';
import { materializeChannelWorkArtifactsForTemplate } from './channelWorkArtifacts';
import { serializeChannelCanvasCommentRef } from './channelCanvasSourceRefMigration';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from './selectors';
import type {
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendResourceRow,
  CognitiveOsBackendResourceTableName,
} from './backendApi';

describe('backend resource hydration', () => {
  it('merges resource API responses into the snapshot compatibility model', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const nextChannelSections = [
      {
        id: 'section-sales-focus',
        workspaceId: 'default',
        title: 'Sales focus',
        kind: 'channel_collection' as const,
        channelIds: ['channel-sales'],
        collapsedByUserIds: [],
        order: 1,
      },
    ];
    const nextChannelThreads = [
      {
        id: 'thread-message-sales-1',
        channelId: 'channel-sales',
        rootMessageId: 'message-sales-1',
        participantIds: ['user-sales'],
        followerIds: ['user-sales'],
        replyCount: 0,
        unreadByUserIds: [],
        status: 'active' as const,
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-21T12:02:00.000Z',
        updatedAt: '2026-05-21T12:02:00.000Z',
      },
    ];
    const nextChannelDiscussions = [
      {
        id: 'discussion-channel-sales-channel-message-message-sales-1',
        parentChannelId: 'channel-sales',
        sourceRefs: ['channel:message:message-sales-1'],
        title: 'ROI proof thread',
        topic: '预算审批 ROI 证明',
        sensitivity: 'internal' as const,
        participantIds: ['user-sales'],
        status: 'open' as const,
        outcome: 'none' as const,
        linkedSignalIds: [],
        linkedOpportunityIds: [],
        linkedIdeaIds: [],
        createdBy: 'user-sales',
        createdAt: '2026-05-21T12:03:00.000Z',
      },
    ];
    const nextChannelPinnedItems = [
      {
        id: 'pin-channel-sales-channel-message-message-sales-1',
        channelId: 'channel-sales',
        sourceRef: 'channel:message:message-sales-1',
        label: 'ROI proof message',
        kind: 'message' as const,
        pinnedBy: 'user-sales',
        pinnedAt: '2026-05-21T12:04:00.000Z',
      },
    ];
    const nextWorkArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'user-sales',
      channelId: 'channel-sales',
      now: '2026-05-21T12:04:30.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const nextChannels = snapshot.channels.map((channel) =>
      channel.id === 'channel-sales'
        ? {
            ...channel,
            summary: '从真实资源 API 刷新的频道摘要。',
          }
        : channel,
    );
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const connectorRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'generic'),
    );
    const connectorJob = buildProjectManagementConnectorJob(connectorRequest);
    const resourceMutationReceipt = {
      id: 'resource-batch-receipt-hydrated',
      idempotencyKey: 'resource-batch:hydrated',
      operation: 'startup hydration batch',
      status: 'succeeded' as const,
      startedAt: '2026-05-21T12:04:00.000Z',
      completedAt: '2026-05-21T12:04:01.000Z',
      succeededCount: 1,
      failedCount: 0,
      skippedCount: 0,
      steps: [
        {
          id: 'patch-channel',
          operation: 'patch' as const,
          tableName: 'channels' as const,
          resourceId: 'channel-sales',
          status: 'succeeded' as const,
          completedAt: '2026-05-21T12:04:01.000Z',
        },
      ],
    };
    const nextMessages = [
      {
        ...snapshot.channelMessages[0],
        id: 'message-resource-api',
        content: '资源 API 已经成为前端读取频道消息的来源。',
      },
    ];
    const nextAuditEvents = [
      {
        ...snapshot.auditEvents[0],
        id: 'audit-resource-api',
        summary: '资源 API 刷新了 worker 可见的审计事件。',
      },
    ];

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      channelMessages: nextMessages,
      channelMembers: snapshot.channelMembers.slice(0, 2),
      actions: snapshot.actions.slice(0, 1),
      auditEvents: nextAuditEvents,
      connectorConfigs: [
        {
          ...snapshot.connectorConfigs.generic,
          mode: 'live',
          lastValidatedAt: '2026-05-21T12:05:00.000Z',
        },
      ],
      connectorRequests: [connectorRequest],
      channels: nextChannels,
      channelSections: nextChannelSections,
      channelThreads: nextChannelThreads,
      channelDiscussions: nextChannelDiscussions,
      channelPinnedItems: nextChannelPinnedItems,
      channelCanvases: nextWorkArtifacts.canvases,
      channelCanvasBlocks: nextWorkArtifacts.canvasBlocks,
      channelLists: nextWorkArtifacts.lists,
      channelListItems: nextWorkArtifacts.listItems,
      ideas: snapshot.ideas.slice(0, 1),
      knowledgeCandidates: snapshot.knowledgeCandidates.slice(0, 1),
      workerOperations: {
        auditEvents: nextAuditEvents,
        backendWorkerCycles: [
          {
            id: 'cycle-resource-api',
            triggeredBy: 'resource-api',
            startedAt: '2026-05-21T12:05:00.000Z',
            completedAt: '2026-05-21T12:05:00.000Z',
            workspaceCount: 1,
            outboxProcessedCount: 2,
            connectorProcessedCount: 1,
            connectorSucceededCount: 1,
            connectorFailedCount: 0,
            workspaceResults: [],
          },
        ],
        connectorJobs: [connectorJob],
        productionWorkOrders: Object.values(snapshot.workOrderOverrides),
        workflowOutboxItems: [],
        workflowOutboxWorkerRuns: [],
        agentRuntimeRuns: [
          {
            id: 'agent-run-resource-api',
            taskKind: 'daily_summary',
            actor: 'AI 讨论主持',
            status: 'succeeded',
            startedAt: '2026-05-21T12:05:00.000Z',
            completedAt: '2026-05-21T12:05:00.000Z',
            channelId: 'channel-sales',
            inputRefs: ['channel:channel-sales'],
            outputRefs: ['message-resource-api'],
            riskLevel: 'L1',
            approvalStatus: 'not_required',
          },
        ],
        backendResourceMutationReceipts: [resourceMutationReceipt],
      },
    });

    expect(hydrated.channels.find((channel) => channel.id === 'channel-sales')?.summary).toBe(
      '从真实资源 API 刷新的频道摘要。',
    );
    expect(hydrated.channelSections).toEqual(nextChannelSections);
    expect(hydrated.channelThreads).toEqual(nextChannelThreads);
    expect(hydrated.channelDiscussions).toEqual(nextChannelDiscussions);
    expect(hydrated.channelPinnedItems).toEqual(nextChannelPinnedItems);
    expect(hydrated.channelCanvases).toEqual(nextWorkArtifacts.canvases);
    expect(hydrated.channelCanvasBlocks).toEqual(nextWorkArtifacts.canvasBlocks);
    expect(hydrated.channelLists).toEqual(nextWorkArtifacts.lists);
    expect(hydrated.channelListItems).toEqual(nextWorkArtifacts.listItems);
    expect(hydrated.channelMessages).toEqual(nextMessages);
    expect(hydrated.channelMembers).toHaveLength(2);
    expect(hydrated.actions).toHaveLength(1);
    expect(hydrated.auditEvents).toEqual(nextAuditEvents);
    expect(hydrated.ideas).toHaveLength(1);
    expect(hydrated.knowledgeCandidates).toHaveLength(1);
    expect(hydrated.connectorConfigs.generic).toMatchObject({
      mode: 'live',
      lastValidatedAt: '2026-05-21T12:05:00.000Z',
    });
    expect(hydrated.connectorRequests['idea-roi:generic']).toMatchObject({
      id: connectorRequest.id,
    });
    expect(hydrated.backendWorkerCycles[0].id).toBe('cycle-resource-api');
    expect(hydrated.connectorJobs['idea-roi:generic']).toMatchObject({
      id: connectorJob.id,
      status: 'queued',
    });
    expect(hydrated.agentRuntimeRuns[0]).toMatchObject({
      id: 'agent-run-resource-api',
      taskKind: 'daily_summary',
    });
    expect(hydrated.backendResourceMutationReceipts).toEqual([resourceMutationReceipt]);
  });

  it('migrates legacy canvas-hosted source refs returned by the backend resource API', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const legacyCommentRef = serializeChannelCanvasCommentRef({
      createdAt: '2026-05-23T09:00:00.000Z',
      id: 'comment-backend',
      status: 'open',
      scope: 'document',
      text: '后端存量评论',
    });

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      channelCanvases: [
        {
          id: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          purpose: 'custom',
          sourceRefs: ['channel:channel-sales', legacyCommentRef],
          status: 'active',
          title: '后端旧文档',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
      channelCanvasBlocks: [
        {
          id: 'canvas-block-backend-legacy',
          body: '<p>正文</p>',
          canvasId: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: ['channel:channel-sales', legacyCommentRef],
          title: '目标用户',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
    });

    expect(hydrated.channelCanvases[0]?.sourceRefs).toEqual(['channel:channel-sales']);
    expect(hydrated.channelCanvases[0]?.comments?.map((comment) => comment.id)).toEqual(['comment-backend']);
    expect(hydrated.channelCanvasBlocks[0]?.sourceRefs).toEqual(['channel:channel-sales']);
  });

  it('stamps explicit note formats onto legacy todo and table blocks returned by the backend resource API', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-03T12:00:00.000Z');

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      channelCanvases: [
        {
          id: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          purpose: 'custom',
          sourceRefs: ['channel:channel-sales'],
          status: 'active',
          title: '后端旧文档',
          updatedAt: '2026-07-03T09:00:00.000Z',
          versionSnapshots: [
            {
              blocks: [{ body: '- [ ] 版本里的待办', kind: 'note', order: 1, title: '待办事项' }],
              createdAt: '2026-07-03T08:30:00.000Z',
              id: 'version-backend',
              label: '版本 1',
              title: '后端旧文档',
            },
          ],
        },
      ],
      channelCanvasBlocks: [
        {
          id: 'canvas-block-backend-todo',
          body: '- [ ] 跟进预算委员会访谈',
          canvasId: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: ['channel:channel-sales'],
          title: '待办事项',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
        {
          id: 'canvas-block-backend-table',
          body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |',
          canvasId: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 2,
          sourceRefs: ['channel:channel-sales'],
          title: '表格',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
        {
          id: 'canvas-block-backend-rich-text',
          body: '<p>正文</p>',
          canvasId: 'canvas-backend-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 3,
          sourceRefs: ['channel:channel-sales'],
          title: '',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
      ],
    });

    expect(hydrated.channelCanvasBlocks.map((block) => block.noteFormat)).toEqual(['todo', 'table', undefined]);
    expect(hydrated.channelCanvases[0]?.versionSnapshots?.[0]?.blocks[0]?.noteFormat).toBe('todo');
  });

  it('hydrates external scanner resources returned by the backend resource API', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const nextSources = snapshot.externalInformationSources.map((source) =>
      source.id === 'source-budget-report'
        ? {
            ...source,
            lastScannedAt: '2026-05-21T13:00:00.000Z',
          }
        : source,
    );
    const nextJobs = [
      {
        ...snapshot.externalScannerJobs[0],
        id: 'external-scan-job-from-backend',
        status: 'accepted' as const,
      },
    ];
    const nextRuns = [
      {
        ...snapshot.externalInformationScanRuns[0],
        id: 'scan-run-from-webhook',
        receivedAt: '2026-05-21T13:05:00.000Z',
      },
    ];

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      externalInformationScanRuns: nextRuns,
      externalInformationSources: nextSources,
      externalScannerJobs: nextJobs,
    });

    expect(hydrated.externalInformationSources.find((source) => source.id === 'source-budget-report')?.lastScannedAt).toBe(
      '2026-05-21T13:00:00.000Z',
    );
    expect(hydrated.externalScannerJobs).toEqual(nextJobs);
    expect(hydrated.externalInformationScanRuns).toEqual(nextRuns);
  });

  it('loads normalized backend resources for startup hydration through resource APIs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const resourceMutationReceipt = {
      id: 'resource-batch-receipt-startup',
      idempotencyKey: 'resource-batch:startup',
      operation: 'startup resource table load',
      status: 'partial' as const,
      startedAt: '2026-05-21T12:01:00.000Z',
      completedAt: '2026-05-21T12:01:01.000Z',
      succeededCount: 1,
      failedCount: 1,
      skippedCount: 0,
      steps: [
        {
          id: 'upsert-channel',
          operation: 'upsert' as const,
          tableName: 'channels' as const,
          resourceId: 'channel-sales',
          status: 'succeeded' as const,
          completedAt: '2026-05-21T12:01:00.500Z',
        },
        {
          id: 'patch-missing',
          operation: 'patch' as const,
          tableName: 'ideas' as const,
          resourceId: 'idea-missing',
          status: 'failed' as const,
          completedAt: '2026-05-21T12:01:01.000Z',
          errorMessage: 'Resource not found.',
        },
      ],
    };
    snapshot.channelHuddleNotes = [
      {
        id: 'huddle-note-channel-sales-roi-sync',
        actionRecommendations: ['补充 champion 复述材料，并确认负责人、截止时间和所需材料。'],
        agenda: ['确认 ROI 材料口径'],
        attendeeNames: ['销售负责人', '产品经理'],
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:30:00.000Z',
        createdBy: 'member-sales-owner',
        decisions: ['先补一页预算委员会叙事'],
        generatedListItemIds: [],
        generatedOpportunityIds: [],
        opportunityLeads: ['预算审批叙事复用机会'],
        risks: ['缺少可复述材料'],
        sourceRefs: ['channel:channel-sales'],
        status: 'ready' as const,
        summary: 'AI 总结：本次 Huddle 已确认 ROI 材料口径，并沉淀后续补证动作。',
        title: '客户 ROI 对齐会',
        todos: ['补充 champion 复述材料'],
        updatedAt: '2026-05-24T08:30:00.000Z',
      },
    ];
    snapshot.notificationDeliveryIntents = [
      {
        id: 'notification-delivery-intent-inbox-thread-support',
        channelId: 'channel-support',
        createdAt: '2026-05-21T12:02:00.000Z',
        deliveryItemId: 'notification-delivery-inbox-thread-support',
        deliveryMode: 'digest',
        idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
        inboxItemId: 'inbox-thread-support',
        scheduledFor: '2026-05-21T13:00:00.000Z',
        sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
        status: 'scheduled',
        title: 'Thread has a new reply',
      },
    ];
    snapshot.notificationDeliveryReceipts = [
      {
        id: 'notification-delivery-receipt-inbox-thread-support',
        channelId: 'channel-support',
        deliveryItemId: 'notification-delivery-inbox-thread-support',
        deliveryMode: 'digest',
        idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
        inboxItemId: 'inbox-thread-support',
        intentId: 'notification-delivery-intent-inbox-thread-support',
        recordedAt: '2026-05-21T12:02:00.000Z',
        sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
        status: 'scheduled',
      },
    ];
    const requestedTables: CognitiveOsBackendResourceTableName[] = [];
    const api: Pick<CognitiveOsBackendResourceApi, 'listResources' | 'listInnovationOperations' | 'listWorkerOperations'> = {
      listResources: async <TableName extends CognitiveOsBackendResourceTableName>(tableName: TableName) => {
        requestedTables.push(tableName);
        const resourcesByTable: Partial<Record<CognitiveOsBackendResourceTableName, unknown[]>> = {
          actions: snapshot.actions,
          channel_sections: snapshot.channelSections,
          channel_threads: snapshot.channelThreads,
          channel_discussions: snapshot.channelDiscussions,
          channel_pinned_items: snapshot.channelPinnedItems,
          channel_canvases: snapshot.channelCanvases,
          channel_canvas_blocks: snapshot.channelCanvasBlocks,
          channel_lists: snapshot.channelLists,
          channel_list_items: snapshot.channelListItems,
          channel_huddle_notes: snapshot.channelHuddleNotes,
          channel_members: snapshot.channelMembers,
          channel_messages: snapshot.channelMessages,
          channels: snapshot.channels,
          cognitive_diffs: snapshot.cognitiveDiffs,
          connector_configs: Object.values(snapshot.connectorConfigs),
          connector_requests: Object.values(snapshot.connectorRequests),
          agent_model_providers: snapshot.agentModelProviders,
          agent_model_routes: snapshot.agentModelRoutes,
          managed_agents: snapshot.managedAgents,
          service_credentials: snapshot.serviceCredentials,
          backend_resource_mutation_receipts: [resourceMutationReceipt],
          notification_delivery_intents: snapshot.notificationDeliveryIntents,
          notification_delivery_receipts: snapshot.notificationDeliveryReceipts,
          external_information_scan_runs: snapshot.externalInformationScanRuns,
          external_information_sources: snapshot.externalInformationSources,
          external_scanner_jobs: snapshot.externalScannerJobs,
          ideas: snapshot.ideas,
          knowledge_interaction_records: snapshot.knowledgeInteractionRecords,
          knowledge_candidates: snapshot.knowledgeCandidates,
          opportunities: snapshot.opportunities,
          signals: snapshot.signals,
        };

        return (resourcesByTable[tableName] ?? []) as Array<CognitiveOsBackendResourceRow<TableName>>;
      },
      listWorkerOperations: async () => ({
        agentRuntimeRuns: snapshot.agentRuntimeRuns,
        auditEvents: snapshot.auditEvents,
        backendWorkerCycles: snapshot.backendWorkerCycles,
        connectorJobs: Object.values(snapshot.connectorJobs),
        productionWorkOrders: Object.values(snapshot.workOrderOverrides),
        workflowOutboxItems: snapshot.workflowOutboxItems,
        workflowOutboxWorkerRuns: snapshot.workflowOutboxWorkerRuns,
        backendResourceMutationReceipts: [resourceMutationReceipt],
      }),
      listInnovationOperations: async () => ({
        failureSignals: [
          {
            affectedObjectLabel: 'ROI 证明机会',
            id: 'knowledge-interaction-failed',
            label: 'knowledge platform · failed',
            ownerRole: '知识库联络人',
            reason: '知识平台本体冲突回调处理失败',
            retryable: true,
            severity: 'critical',
            source: 'knowledge_platform',
          },
        ],
        summary: {
          agentTraces: {
            approvalRequired: 0,
            highRisk: 0,
            total: 0,
          },
          knowledgeInteractions: {
            failed: 1,
            pending: 0,
            synced: 0,
            total: 1,
          },
          opportunities: {
            archivedOrDismissed: 0,
            inProject: 0,
            readyForProject: 0,
            reviewing: 1,
            total: 1,
          },
          signals: {
            highHeat: 1,
            pendingHumanReview: 1,
            restricted: 1,
            total: snapshot.signals.length,
          },
        },
      }),
    };

    const resources = await loadBackendResourceHydrationInput(api);

    expect(resources.channels).toEqual(snapshot.channels);
    expect(resources.channelSections).toEqual(snapshot.channelSections);
    expect(resources.channelThreads).toEqual(snapshot.channelThreads);
    expect(resources.channelDiscussions).toEqual(snapshot.channelDiscussions);
    expect(resources.channelPinnedItems).toEqual(snapshot.channelPinnedItems);
    expect(resources.channelCanvases).toEqual(snapshot.channelCanvases);
    expect(resources.channelCanvasBlocks).toEqual(snapshot.channelCanvasBlocks);
    expect(resources.channelLists).toEqual(snapshot.channelLists);
    expect(resources.channelListItems).toEqual(snapshot.channelListItems);
    expect(resources.channelHuddleNotes).toEqual(snapshot.channelHuddleNotes);
    expect(resources.channelMembers).toEqual(snapshot.channelMembers);
    expect(resources.cognitiveDiffs).toEqual(snapshot.cognitiveDiffs);
    expect(resources.actions).toEqual(snapshot.actions);
    expect(resources.signals).toEqual(snapshot.signals);
    expect(resources.opportunities).toEqual(snapshot.opportunities);
    expect(resources.knowledgeInteractionRecords).toEqual(snapshot.knowledgeInteractionRecords);
    expect(resources.knowledgeCandidates).toEqual(snapshot.knowledgeCandidates);
    expect(resources.connectorConfigs).toEqual(Object.values(snapshot.connectorConfigs));
    expect(resources.agentModelProviders).toEqual(snapshot.agentModelProviders);
    expect(resources.agentModelRoutes).toEqual(snapshot.agentModelRoutes);
    expect(resources.agentSkills).toEqual(snapshot.agentSkills);
    expect(resources.agentMemories).toEqual(snapshot.agentMemories);
    expect(resources.managedAgents).toEqual(snapshot.managedAgents);
    expect(resources.serviceCredentials).toEqual(snapshot.serviceCredentials);
    expect(
      (resources as { backendResourceMutationReceipts?: unknown[] }).backendResourceMutationReceipts,
    ).toEqual([resourceMutationReceipt]);
    expect(resources.notificationDeliveryIntents).toEqual(snapshot.notificationDeliveryIntents);
    expect(resources.notificationDeliveryReceipts).toEqual(snapshot.notificationDeliveryReceipts);
    expect(resources.innovationOperations?.failureSignals[0]).toMatchObject({
      id: 'knowledge-interaction-failed',
      ownerRole: '知识库联络人',
    });
    expect(resources.innovationOperations?.summary.signals.total).toBe(snapshot.signals.length);
    expect(requestedTables).toEqual([
      'channels',
      'channel_sections',
      'channel_threads',
      'channel_discussions',
      'channel_pinned_items',
      'channel_canvases',
      'channel_canvas_blocks',
      'channel_lists',
      'channel_list_items',
      'channel_huddle_notes',
      'channel_members',
      'channel_messages',
      'cognitive_diffs',
      'signals',
      'opportunities',
      'ideas',
      'actions',
      'knowledge_interaction_records',
      'knowledge_candidates',
      'external_information_sources',
      'external_scanner_jobs',
      'external_information_scan_runs',
      'connector_configs',
      'connector_requests',
      'connector_remediation_records',
      'agent_model_providers',
      'agent_model_routes',
      'agent_skills',
      'agent_memories',
      'managed_agents',
      'service_credentials',
      'role_bindings',
      'backend_resource_mutation_receipts',
      'notification_delivery_intents',
      'notification_delivery_receipts',
    ]);
  });
});
