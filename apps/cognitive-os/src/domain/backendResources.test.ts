import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildBackendApiContract,
  buildBackendResourceCatalog,
  projectBackendResources,
} from './backendResources';
import { buildChannelObjectIndexes } from './channelObjects';
import {
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectInitiationPackage,
  buildWorkOrderLearningEntries,
} from './selectors';
import type { AgentRuntimeRun, ConnectorWorkerRun } from './types';
import { buildChannelThread } from './channelThreads';
import { buildChannelDiscussion } from './channelDiscussions';
import { buildChannelPinnedItem } from './channelPins';
import { materializeChannelWorkArtifactsForTemplate } from './channelWorkArtifacts';
import { createActionApprovalOutboxItem, runWorkflowOutboxWorkerBatch } from './workflowOutbox';

describe('backend resource boundary', () => {
  const buildDerivedResources = () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const workspace = buildChannelWorkspace(
      channel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
    );
    const packet = buildChannelKnowledgePacket(
      workspace,
      buildChannelSummarySnapshot(workspace, snapshot.ideas, snapshot.knowledgeCandidates),
      snapshot.ideas,
      snapshot.knowledgeCandidates,
    );
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const workOrders = buildProductionWorkOrders(
      buildProductionPipeline({
        ...buildProjectInitiationPackage(idea),
        status: 'approved',
      }),
    );
    const learningEntries = buildWorkOrderLearningEntries(workOrders);
    const channelObjectIndexes = buildChannelObjectIndexes(snapshot, 'generic');
    const approvalOutboxItem = createActionApprovalOutboxItem(
      snapshot.actions.find((action) => action.id === 'action-3') ?? snapshot.actions[0],
      'channel-admin',
      'approve',
      '2026-05-21T08:00:00.000Z',
    );
    const workerBatch = runWorkflowOutboxWorkerBatch([approvalOutboxItem], {
      now: '2026-05-21T08:05:00.000Z',
    });

    const agentRuntimeRun: AgentRuntimeRun = {
      id: 'agent-run-daily-summary-channel-sales',
      actor: 'AI 讨论主持',
      approvalStatus: 'not_required',
      auditEventId: 'audit-agent-run-daily-summary-channel-sales',
      channelId: 'channel-sales',
      completedAt: '2026-05-21T08:07:00.000Z',
      inputRefs: ['channel:channel-sales'],
      outputRefs: ['message-channel-sales-agent-summary'],
      riskLevel: 'L1',
      startedAt: '2026-05-21T08:07:00.000Z',
      status: 'succeeded',
      taskKind: 'daily_summary',
    };
    const rootMessage =
      snapshot.channelMessages.find((message) => message.id === 'message-sales-1') ?? snapshot.channelMessages[0];
    const channelThread = buildChannelThread({
      actorId: 'user-sales',
      now: '2026-05-21T08:09:00.000Z',
      rootMessage,
    });
    const channelDiscussion = buildChannelDiscussion({
      actorId: 'user-sales',
      channelId: 'channel-sales',
      now: '2026-05-21T08:10:00.000Z',
      sourceRefs: ['channel:message:message-sales-1'],
      title: 'ROI proof thread',
      topic: '预算审批 ROI 证明',
    });
    const channelPinnedItem = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'channel:message:message-sales-1',
      label: 'ROI proof message',
      kind: 'message',
      pinnedBy: 'user-sales',
      pinnedAt: '2026-05-21T08:11:00.000Z',
    });
    const workArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'user-sales',
      channelId: 'channel-sales',
      now: '2026-05-21T08:12:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const connectorWorkerRun: ConnectorWorkerRun = {
      id: 'connector-worker-run-2026-05-21T08-06-00-000Z',
      blockedCount: 0,
      claimedCount: 1,
      completedAt: '2026-05-21T08:06:00.000Z',
      deadLetterCount: 0,
      failedCount: 0,
      heartbeatAt: '2026-05-21T08:06:00.000Z',
      jobResults: [],
      leaseExpiresAt: '2026-05-21T08:11:00.000Z',
      processedCount: 1,
      startedAt: '2026-05-21T08:06:00.000Z',
      status: 'completed',
      succeededCount: 1,
      workerId: 'connector-worker-pg',
    };

    return {
      snapshot: {
        ...snapshot,
        channelSections: [
          {
            id: 'section-sales-focus',
            workspaceId: 'default',
            title: 'Sales focus',
            kind: 'channel_collection' as const,
            channelIds: ['channel-sales'],
            collapsedByUserIds: [],
            order: 1,
          },
        ],
        channelThreads: [channelThread],
        channelDiscussions: [channelDiscussion],
        channelPinnedItems: [channelPinnedItem],
        channelCanvases: workArtifacts.canvases,
        channelCanvasBlocks: workArtifacts.canvasBlocks,
        channelLists: workArtifacts.lists,
        channelListItems: workArtifacts.listItems,
        agentRuntimeRuns: [agentRuntimeRun],
        connectorWorkerRuns: [connectorWorkerRun],
        backendWorkerCycles: [
          {
            id: 'backend-worker-cycle-2026-05-21T08-05-00-000Z',
            triggeredBy: 'ops-scheduler',
            startedAt: '2026-05-21T08:05:00.000Z',
            completedAt: '2026-05-21T08:05:00.000Z',
            workspaceCount: 1,
            outboxProcessedCount: 1,
            connectorProcessedCount: 0,
            connectorSucceededCount: 0,
            connectorFailedCount: 0,
            workspaceResults: [
              {
                workspaceId: 'default',
                outboxProcessedCount: 1,
                connectorProcessedCount: 0,
                connectorSucceededCount: 0,
                connectorFailedCount: 0,
              },
            ],
          },
        ],
        workflowOutboxItems: workerBatch.items,
        workflowOutboxWorkerRuns: [workerBatch.run],
        backendResourceMutationReceipts: [
          {
            id: 'resource-batch-channel-update',
            idempotencyKey: 'resource-batch:channel-update:channel-sales',
            operation: '更新频道摘要',
            status: 'succeeded' as const,
            startedAt: '2026-05-21T08:08:00.000Z',
            completedAt: '2026-05-21T08:08:00.000Z',
            succeededCount: 2,
            failedCount: 0,
            skippedCount: 0,
            steps: [
              {
                id: 'patch-channel-summary',
                operation: 'patch' as const,
                resourceId: 'channel-sales',
                tableName: 'channels' as const,
                status: 'succeeded' as const,
                completedAt: '2026-05-21T08:08:00.000Z',
              },
            ],
          },
        ],
        notificationDeliveryIntents: [
          {
            id: 'notification-delivery-intent-inbox-thread-support',
            channelId: 'channel-support',
            createdAt: '2026-05-21T08:13:00.000Z',
            deliveryItemId: 'notification-delivery-inbox-thread-support',
            deliveryMode: 'digest' as const,
            idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
            inboxItemId: 'inbox-thread-support',
            scheduledFor: '2026-05-21T09:00:00.000Z',
            sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
            status: 'scheduled' as const,
            title: 'Thread has a new reply',
          },
        ],
        notificationDeliveryReceipts: [
          {
            id: 'notification-delivery-receipt-inbox-thread-support',
            channelId: 'channel-support',
            deliveryItemId: 'notification-delivery-inbox-thread-support',
            deliveryMode: 'digest' as const,
            idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
            inboxItemId: 'inbox-thread-support',
            intentId: 'notification-delivery-intent-inbox-thread-support',
            recordedAt: '2026-05-21T08:13:00.000Z',
            sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
            status: 'scheduled' as const,
          },
        ],
      },
      packet,
      channelObjectIndexes,
      learningEntries,
      workOrders,
    };
  };

  it('projects snapshot and derived objects into backend collections', () => {
    const { snapshot, packet, channelObjectIndexes, learningEntries, workOrders } = buildDerivedResources();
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
        status: 'ready',
        summary: 'AI 总结：本次 Huddle 已确认 ROI 材料口径，并沉淀后续补证动作。',
        title: '客户 ROI 对齐会',
        todos: ['补充 champion 复述材料'],
        updatedAt: '2026-05-24T08:30:00.000Z',
      },
    ];

    const resources = projectBackendResources(snapshot, {
      channelKnowledgePackets: [packet],
      channelObjectIndexes,
      workOrderLearningEntries: learningEntries,
      productionWorkOrders: workOrders,
    });

    expect(resources.channels).toHaveLength(snapshot.channels.length);
    expect(resources.channelSections).toHaveLength(1);
    expect(resources.channel_sections.rows['section-sales-focus']).toMatchObject({
      channelIds: ['channel-sales'],
      title: 'Sales focus',
    });
    expect(resources.channel_threads.rows['thread-message-sales-1']).toMatchObject({
      channelId: 'channel-sales',
      rootMessageId: 'message-sales-1',
    });
    expect(resources.channel_discussions.rows['discussion-channel-sales-channel-message-message-sales-1']).toBeDefined();
    expect(Object.values(resources.channel_pinned_items.rows)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          channelId: 'channel-sales',
          sourceRef: 'channel:message:message-sales-1',
        }),
      ]),
    );
    expect(resources.channel_canvases.rows['canvas-channel-sales-idea_validation']).toMatchObject({
      channelId: 'channel-sales',
      purpose: 'idea_validation',
    });
    expect(resources.channel_canvas_blocks.order).toEqual([
      'canvas-block-canvas-channel-sales-idea_validation-1',
      'canvas-block-canvas-channel-sales-idea_validation-2',
    ]);
    expect(resources.channel_lists.rows['list-channel-sales-experiment_tracker']).toMatchObject({
      channelId: 'channel-sales',
      kind: 'experiment_tracker',
    });
    expect(resources.channel_list_items.order).toEqual([]);
    expect(resources.channel_huddle_notes.rows['huddle-note-channel-sales-roi-sync']).toMatchObject({
      actionRecommendations: ['补充 champion 复述材料，并确认负责人、截止时间和所需材料。'],
      channelId: 'channel-sales',
      summary: 'AI 总结：本次 Huddle 已确认 ROI 材料口径，并沉淀后续补证动作。',
      title: '客户 ROI 对齐会',
      todos: ['补充 champion 复述材料'],
    });
    expect(resources.ideas).toHaveLength(snapshot.ideas.length);
    expect(resources.projectInitiationPackages.map((item) => item.packageId)).toContain('pip-idea-roi');
    expect(resources.projectHandoffPayloads.map((item) => item.id)).toContain('handoff-pipeline-pip-idea-roi');
    expect(resources.postLaunchReviewSessions.map((item) => item.id)).toContain('review-session-pip-idea-roi');
    expect(resources.channelMessages).toHaveLength(snapshot.channelMessages.length);
    expect(resources.cognitiveDiffs).toEqual(snapshot.cognitiveDiffs);
    expect(resources.signals).toEqual(snapshot.signals);
    expect(resources.opportunities).toEqual(snapshot.opportunities);
    expect(resources.externalInformationSources).toHaveLength(snapshot.externalInformationSources.length);
    expect(resources.externalScannerJobs).toHaveLength(snapshot.externalScannerJobs.length);
    expect(resources.externalInformationScanRuns).toHaveLength(snapshot.externalInformationScanRuns.length);
    expect(resources.actions.map((action) => action.id)).toContain('action-3');
    expect(resources.knowledgeInteractionRecords).toEqual(snapshot.knowledgeInteractionRecords);
    expect(resources.channelKnowledgePackets).toEqual([packet]);
    expect(resources.productionWorkOrders).toEqual(workOrders);
    expect(resources.workOrderLearningEntries).toEqual(learningEntries);
    expect(resources.workflowOutboxItems[0]).toMatchObject({
      kind: 'human_approval',
      status: 'succeeded',
    });
    expect(resources.workflowOutboxWorkerRuns[0]).toMatchObject({
      processedCount: 1,
      succeededCount: 1,
    });
    expect(resources.connectorWorkerRuns[0]).toMatchObject({
      processedCount: 1,
      workerId: 'connector-worker-pg',
    });
    expect(resources.backendWorkerCycles[0]).toMatchObject({
      triggeredBy: 'ops-scheduler',
      outboxProcessedCount: 1,
    });
    expect(resources.agentRuntimeRuns[0]).toMatchObject({
      id: 'agent-run-daily-summary-channel-sales',
      taskKind: 'daily_summary',
    });
    expect(resources.agentTraces[0]).toMatchObject({
      runId: 'agent-run-daily-summary-channel-sales',
      triggerType: 'daily_summary',
    });
    expect(resources.backendResourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-channel-update',
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(resources.notificationDeliveryIntents[0]).toMatchObject({
      id: 'notification-delivery-intent-inbox-thread-support',
      status: 'scheduled',
    });
    expect(resources.notificationDeliveryReceipts[0]).toMatchObject({
      id: 'notification-delivery-receipt-inbox-thread-support',
      status: 'scheduled',
    });
    expect(resources.auditEvents).toEqual(snapshot.auditEvents);
  });

  it('describes REST resource endpoints and counts for backend replacement', () => {
    const { snapshot, packet, channelObjectIndexes, learningEntries, workOrders } = buildDerivedResources();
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
        status: 'ready',
        summary: 'AI 总结：本次 Huddle 已确认 ROI 材料口径，并沉淀后续补证动作。',
        title: '客户 ROI 对齐会',
        todos: ['补充 champion 复述材料'],
        updatedAt: '2026-05-24T08:30:00.000Z',
      },
    ];

    const catalog = buildBackendResourceCatalog(snapshot, {
      channelKnowledgePackets: [packet],
      channelObjectIndexes,
      workOrderLearningEntries: learningEntries,
      productionWorkOrders: workOrders,
    });
    const byKey = new Map(catalog.map((resource) => [resource.key, resource]));

    expect(byKey.get('channels')).toMatchObject({
      aggregateRoot: 'Channel',
      collectionName: 'channels',
      count: snapshot.channels.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels',
        detail: '/api/workspaces/:workspaceId/channels/:channelId',
      },
    });
    expect(byKey.get('channel_messages')).toMatchObject({
      aggregateRoot: 'ChannelMessage',
      parentKey: 'channels',
      collectionName: 'channel_messages',
      count: snapshot.channelMessages.length,
    });
    expect(byKey.get('channel_threads')).toMatchObject({
      aggregateRoot: 'ChannelThread',
      parentKey: 'channels',
      collectionName: 'channel_threads',
      count: snapshot.channelThreads.length,
    });
    expect(byKey.get('channel_canvases')).toMatchObject({
      aggregateRoot: 'ChannelCanvas',
      parentKey: 'channels',
      collectionName: 'channel_canvases',
      count: snapshot.channelCanvases.length,
    });
    expect(byKey.get('channel_canvas_blocks')).toMatchObject({
      aggregateRoot: 'ChannelCanvasBlock',
      parentKey: 'channel_canvases',
      collectionName: 'channel_canvas_blocks',
      count: snapshot.channelCanvasBlocks.length,
    });
    expect(byKey.get('channel_lists')).toMatchObject({
      aggregateRoot: 'ChannelList',
      parentKey: 'channels',
      collectionName: 'channel_lists',
      count: snapshot.channelLists.length,
    });
    expect(byKey.get('channel_list_items')).toMatchObject({
      aggregateRoot: 'ChannelListItem',
      parentKey: 'channel_lists',
      collectionName: 'channel_list_items',
      count: snapshot.channelListItems.length,
    });
    expect(byKey.get('channel_huddle_notes')).toMatchObject({
      aggregateRoot: 'ChannelHuddleNote',
      parentKey: 'channels',
      collectionName: 'channel_huddle_notes',
      count: snapshot.channelHuddleNotes.length,
      writeModel: 'command_controlled',
    });
    expect(byKey.get('cognitive_diffs')).toMatchObject({
      aggregateRoot: 'CognitiveDiff',
      parentKey: 'channels',
      collectionName: 'cognitive_diffs',
      count: snapshot.cognitiveDiffs.length,
      writeModel: 'command_controlled',
    });
    expect(byKey.get('ideas')).toMatchObject({
      aggregateRoot: 'IdeaRecord',
      parentKey: 'channels',
      collectionName: 'ideas',
      count: snapshot.ideas.length,
    });
    expect(byKey.get('signals')).toMatchObject({
      aggregateRoot: 'Signal',
      parentKey: 'channels',
      collectionName: 'signals',
      count: snapshot.signals.length,
      writeModel: 'command_controlled',
    });
    expect(byKey.get('opportunities')).toMatchObject({
      aggregateRoot: 'Opportunity',
      parentKey: 'signals',
      collectionName: 'opportunities',
      count: snapshot.opportunities.length,
      writeModel: 'approval_required',
    });
    expect(byKey.get('project_initiation_packages')).toMatchObject({
      aggregateRoot: 'ProjectInitiationPackage',
      parentKey: 'ideas',
      collectionName: 'project_initiation_packages',
      writeModel: 'approval_required',
    });
    expect(byKey.get('idea_research_dossiers')).toMatchObject({
      aggregateRoot: 'IdeaResearchDossier',
      parentKey: 'ideas',
      collectionName: 'idea_research_dossiers',
      count: snapshot.ideas.length,
      writeModel: 'approval_required',
    });
    expect(byKey.get('project_handoff_payloads')).toMatchObject({
      aggregateRoot: 'ProjectHandoffPayload',
      parentKey: 'project_initiation_packages',
      collectionName: 'project_handoff_payloads',
      writeModel: 'outbox_worker',
    });
    expect(byKey.get('post_launch_review_sessions')).toMatchObject({
      aggregateRoot: 'PostLaunchReviewSession',
      parentKey: 'project_initiation_packages',
      collectionName: 'post_launch_review_sessions',
      writeModel: 'command_controlled',
    });
    expect(byKey.get('knowledge_interaction_records')).toMatchObject({
      aggregateRoot: 'KnowledgeInteractionRecord',
      collectionName: 'knowledge_interaction_records',
      count: snapshot.knowledgeInteractionRecords.length,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('channel_knowledge_packets')).toMatchObject({
      aggregateRoot: 'ChannelKnowledgePacket',
      parentKey: 'channels',
      count: 1,
      writeModel: 'approval_required',
    });
    expect(byKey.get('external_information_sources')).toMatchObject({
      aggregateRoot: 'ExternalInformationSource',
      parentKey: 'channels',
      count: snapshot.externalInformationSources.length,
      writeModel: 'approval_required',
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/external-sources',
      },
    });
    expect(byKey.get('external_scanner_jobs')).toMatchObject({
      aggregateRoot: 'ExternalScannerJob',
      parentKey: 'external_information_sources',
      count: snapshot.externalScannerJobs.length,
      writeModel: 'outbox_worker',
      endpoints: {
        create: '/api/external-scanner/jobs',
      },
    });
    expect(byKey.get('external_information_scan_runs')).toMatchObject({
      aggregateRoot: 'ExternalInformationScanRun',
      parentKey: 'external_information_sources',
      count: snapshot.externalInformationScanRuns.length,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('production_work_orders')).toMatchObject({
      aggregateRoot: 'ProductionWorkOrder',
      parentKey: 'production_pipelines',
      count: workOrders.length,
    });
    expect(byKey.get('work_order_learning_entries')).toMatchObject({
      aggregateRoot: 'WorkOrderLearningEntry',
      parentKey: 'production_work_orders',
      count: learningEntries.length,
      writeModel: 'command_controlled',
    });
    expect(byKey.get('workflow_outbox_items')).toMatchObject({
      aggregateRoot: 'WorkflowOutboxItem',
      collectionName: 'workflow_outbox_items',
      writeModel: 'outbox_worker',
    });
    expect(byKey.get('workflow_outbox_worker_runs')).toMatchObject({
      aggregateRoot: 'WorkflowOutboxWorkerRun',
      collectionName: 'workflow_outbox_worker_runs',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('connector_worker_runs')).toMatchObject({
      aggregateRoot: 'ConnectorWorkerRun',
      collectionName: 'connector_worker_runs',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('backend_worker_cycles')).toMatchObject({
      aggregateRoot: 'BackendWorkerCycleRun',
      collectionName: 'backend_worker_cycles',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('agent_runtime_runs')).toMatchObject({
      aggregateRoot: 'AgentRuntimeRun',
      collectionName: 'agent_runtime_runs',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('agent_skills')).toMatchObject({
      aggregateRoot: 'AgentSkillDefinition',
      collectionName: 'agent_skills',
      writeModel: 'command_controlled',
    });
    expect(byKey.get('agent_memories')).toMatchObject({
      aggregateRoot: 'AgentMemoryRecord',
      collectionName: 'agent_memories',
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('agent_traces')).toMatchObject({
      aggregateRoot: 'AgentTrace',
      collectionName: 'agent_traces',
      count: 1,
      parentKey: 'agent_runtime_runs',
      writeModel: 'read_model',
    });
    expect(byKey.get('backend_resource_mutation_receipts')).toMatchObject({
      aggregateRoot: 'BackendResourceMutationBatchReceipt',
      collectionName: 'backend_resource_mutation_receipts',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('notification_delivery_intents')).toMatchObject({
      aggregateRoot: 'SignalHubNotificationDeliveryIntent',
      collectionName: 'notification_delivery_intents',
      count: 1,
      writeModel: 'outbox_worker',
    });
    expect(byKey.get('notification_delivery_receipts')).toMatchObject({
      aggregateRoot: 'SignalHubNotificationDeliveryReceipt',
      collectionName: 'notification_delivery_receipts',
      count: 1,
      writeModel: 'append_only_audit',
    });
    expect(byKey.get('role_bindings')).toMatchObject({
      aggregateRoot: 'EnterpriseRoleBinding',
      collectionName: 'role_bindings',
      count: snapshot.roleBindings.length,
      writeModel: 'approval_required',
    });
  });

  it('groups backend API contract endpoints by product capability', () => {
    const contract = buildBackendApiContract();

    expect(contract).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          capability: 'channels',
          resources: [
            'channels',
            'channel_sections',
            'channel_members',
            'channel_messages',
            'channel_threads',
            'channel_discussions',
            'channel_pinned_items',
            'channel_canvases',
            'channel_canvas_blocks',
            'channel_lists',
            'channel_list_items',
            'channel_huddle_notes',
            'notification_delivery_intents',
            'notification_delivery_receipts',
            'cognitive_diffs',
          ],
          endpoints: expect.arrayContaining([
            'GET /api/workspaces/:workspaceId/channels',
            'POST /api/workspaces/:workspaceId/channels/:channelId/messages',
            'POST /api/workspaces/:workspaceId/channels/:channelId/threads',
            'POST /api/workspaces/:workspaceId/channels/:channelId/discussions',
            'POST /api/workspaces/:workspaceId/channels/:channelId/pins',
            'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes',
            'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/list-items',
            'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/opportunity-drafts',
            'GET /api/workspaces/:workspaceId/resources/channel_canvases',
            'PATCH /api/workspaces/:workspaceId/resources/channel_canvases/:canvasId',
            'GET /api/workspaces/:workspaceId/resources/channel_canvas_blocks',
            'POST /api/workspaces/:workspaceId/resources/channel_canvas_blocks',
            'GET /api/workspaces/:workspaceId/resources/channel_lists',
            'PATCH /api/workspaces/:workspaceId/resources/channel_lists/:listId',
            'GET /api/workspaces/:workspaceId/resources/channel_list_items',
            'POST /api/workspaces/:workspaceId/resources/channel_list_items',
            'GET /api/workspaces/:workspaceId/resources/channel_huddle_notes',
            'POST /api/workspaces/:workspaceId/resources/channel_huddle_notes',
            'GET /api/workspaces/:workspaceId/resources/notification_delivery_intents',
            'GET /api/workspaces/:workspaceId/resources/notification_delivery_receipts',
            'POST /api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
          ]),
        }),
        expect.objectContaining({
          capability: 'opportunity-lifecycle',
          resources: [
            'signals',
            'opportunities',
            'ideas',
            'idea_research_dossiers',
            'project_initiation_packages',
            'project_handoff_payloads',
            'post_launch_review_sessions',
          ],
          endpoints: expect.arrayContaining([
            'GET /api/workspaces/:workspaceId/channels/:channelId/signals',
            'GET /api/workspaces/:workspaceId/channels/:channelId/opportunities',
            'GET /api/workspaces/:workspaceId/channels/:channelId/ideas',
            'POST /api/workspaces/:workspaceId/commands/approved-action-idea-promotion',
            'POST /api/workspaces/:workspaceId/commands/idea-owner-assignment',
            'POST /api/workspaces/:workspaceId/commands/project-approve',
            'POST /api/workspaces/:workspaceId/commands/learning-impact',
          ]),
        }),
        expect.objectContaining({
          capability: 'external-scanner',
          resources: ['external_information_sources', 'external_scanner_jobs', 'external_information_scan_runs'],
          endpoints: expect.arrayContaining([
            'GET /api/workspaces/:workspaceId/channels/:channelId/external-sources',
            'POST /api/external-scanner/jobs',
            'POST /api/external-scanner/webhooks/results',
          ]),
        }),
        expect.objectContaining({
          capability: 'workflow-outbox',
          endpoints: expect.arrayContaining([
            'POST /api/backend-worker/run-cycle',
            'GET /api/backend-worker/cycles',
            'GET /api/workspaces/:workspaceId/operations/innovation',
            'GET /api/workspaces/:workspaceId/worker-health',
            'GET /api/workspaces/:workspaceId/metrics',
            'POST /api/workflow-outbox/run-batch',
            'GET /api/workflow-outbox/worker-runs',
          ]),
        }),
        expect.objectContaining({
          capability: 'agent-runtime',
          resources: [
            'agent_runtime_runs',
            'agent_traces',
            'agent_skills',
            'agent_memories',
            'managed_agents',
            'channel_messages',
            'audit_events',
          ],
          endpoints: expect.arrayContaining([
            'POST /api/workspaces/:workspaceId/agent-runtime/run',
            'GET /api/workspaces/:workspaceId/resources/agent_runtime_runs',
            'GET /api/workspaces/:workspaceId/resources/agent_traces',
            'GET /api/workspaces/:workspaceId/resources/agent_skills',
            'GET /api/workspaces/:workspaceId/resources/agent_memories',
          ]),
        }),
        expect.objectContaining({
          capability: 'governance',
          resources: ['channel_members', 'actions', 'role_bindings', 'audit_events'],
          endpoints: expect.arrayContaining([
            'GET /api/workspaces/:workspaceId/channels/:channelId/governance-policy',
            'POST /api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision',
          ]),
        }),
      ]),
    );
  });
});
