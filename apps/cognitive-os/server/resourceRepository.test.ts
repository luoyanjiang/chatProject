import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from '../src/domain/selectors';
import { materializeChannelWorkArtifactsForTemplate } from '../src/domain/channelWorkArtifacts';
import { MemoryWorkspaceStore } from './workspaceStore';
import {
  SnapshotResourceRepository,
  buildResourceDatabaseFromSnapshot,
  resourceTableNames,
} from './resourceRepository';
import type {
  AgentRuntimeRun,
  ChannelHuddleNote,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from '../src/domain/types';
import type { EnterpriseRoleBinding } from '../src/domain/enterpriseAccess';

describe('resource repository', () => {
  it('projects a workspace snapshot into normalized backend resource tables', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const database = buildResourceDatabaseFromSnapshot({
      snapshot,
      workspaceId: 'ws-resources',
      now: '2026-05-21T12:05:00.000Z',
    });

    expect(database.schemaVersion).toBe('cognitive-os.resource-db.v1');
    expect(database.workspaceId).toBe('ws-resources');
    expect(database.tables.channels.order).toContain('channel-sales');
    expect(resourceTableNames).toEqual(
      expect.arrayContaining([
        'channel_sections',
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
      ]),
    );
    expect(Object.keys(database.tables)).toEqual(expect.arrayContaining([...resourceTableNames]));
    expect(database.tables.ideas.order).toContain('idea-roi');
    expect(database.tables.project_initiation_packages.order).toContain('pip-idea-roi');
    expect(database.tables.external_information_sources.order).toContain('source-budget-report');
    expect(database.tables.agent_runtime_runs.order).toEqual([]);
    expect(database.tables.agent_traces.order).toEqual([]);
    expect(database.tables.connector_configs.order).toEqual(['generic', 'plane', 'linear', 'jira', 'feishu']);
    expect(database.tables.workflow_outbox_items.order).toEqual([]);
    expect(database.tables.notification_delivery_intents.order).toEqual([]);
    expect(database.tables.notification_delivery_receipts.order).toEqual([]);
    expect(database.tables.role_bindings.order).toEqual([]);
  });

  it('persists SignalHub notification delivery intents and receipts as mutable backend resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-notification-delivery': snapshot,
      },
      now: () => '2026-05-21T12:07:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:07:00.000Z',
    });
    const intent: SignalHubNotificationDeliveryIntent = {
      id: 'notification-delivery-intent-inbox-thread-support',
      channelId: 'channel-support',
      createdAt: '2026-05-21T12:07:00.000Z',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest',
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      scheduledFor: '2026-05-21T13:00:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled',
      title: 'Thread has a new reply',
    };
    const receipt: SignalHubNotificationDeliveryReceipt = {
      id: 'notification-delivery-receipt-inbox-thread-support',
      channelId: 'channel-support',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest',
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      intentId: intent.id,
      recordedAt: '2026-05-21T12:07:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled',
    };

    await repository.upsert('ws-notification-delivery', 'notification_delivery_intents', intent);
    await repository.upsert('ws-notification-delivery', 'notification_delivery_receipts', receipt);

    const database = await repository.loadDatabase('ws-notification-delivery');
    const reloaded = await store.getSnapshot('ws-notification-delivery');

    expect(database.tables.notification_delivery_intents.order).toEqual([intent.id]);
    expect(database.tables.notification_delivery_receipts.order).toEqual([receipt.id]);
    expect(await repository.list('ws-notification-delivery', 'notification_delivery_intents')).toEqual([intent]);
    expect(await repository.list('ws-notification-delivery', 'notification_delivery_receipts')).toEqual([receipt]);
    expect(reloaded.notificationDeliveryIntents).toEqual([intent]);
    expect(reloaded.notificationDeliveryReceipts).toEqual([receipt]);
  });

  it('projects agent runtime runs into read-only agent trace tables', () => {
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-daily_summary-channel-sales-2026-05-21T12-10-00-000Z',
      actor: 'AI 讨论主持',
      approvalStatus: 'not_required',
      auditEventId: 'audit-agent-run-daily-summary',
      channelId: 'channel-sales',
      completedAt: '2026-05-21T12:10:15.000Z',
      inputRefs: ['channel:channel-sales'],
      outputRefs: ['message:summary-card'],
      riskLevel: 'L1',
      startedAt: '2026-05-21T12:10:00.000Z',
      status: 'succeeded',
      taskKind: 'daily_summary',
    };
    const snapshot = {
      ...createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      agentRuntimeRuns: [agentRun],
    };

    const database = buildResourceDatabaseFromSnapshot({
      snapshot,
      workspaceId: 'ws-agent-traces',
      now: '2026-05-21T12:11:00.000Z',
    });

    expect(database.tables.agent_traces.order).toEqual([`trace-${agentRun.id}`]);
    expect(database.tables.agent_traces.rows[`trace-${agentRun.id}`]).toMatchObject({
      runId: agentRun.id,
      triggerType: 'daily_summary',
      policy: {
        requiresApproval: false,
      },
    });
  });

  it('reads and upserts native mutable resources through the store-backed repository', async () => {
    const mutableResourceSnapshot = {
      ...createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      channelCanvases: [],
      channelCanvasBlocks: [],
      channelLists: [],
      channelListItems: [],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resources': mutableResourceSnapshot,
      },
      now: () => '2026-05-21T12:06:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:06:00.000Z',
    });

    const channels = await repository.list('ws-resources', 'channels');
    const updated = await repository.upsert('ws-resources', 'channels', {
      ...channels[0],
      summary: '已升级为真实资源集合的频道。',
    });
    const deletedMember = await repository.delete('ws-resources', 'channel_members', 'member-product');
    const detail = await repository.get('ws-resources', 'channels', channels[0].id);
    const snapshot = await store.getSnapshot('ws-resources');
    const roleBinding: EnterpriseRoleBinding = {
      id: 'rb-workspace-admin',
      allowedActions: ['channel.manage'],
      principalId: 'user-admin',
      principalType: 'user',
      role: 'workspace_admin',
      scope: {
        id: 'ws-resources',
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-resources',
    };
    const channelSection = {
      id: 'section-sales-focus',
      workspaceId: 'ws-resources',
      title: 'Sales focus',
      kind: 'channel_collection' as const,
      channelIds: ['channel-sales'],
      collapsedByUserIds: [],
      order: 1,
    };
    const workArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'user-admin',
      channelId: 'channel-sales',
      now: '2026-05-21T12:06:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const canvas = workArtifacts.canvases[0];
    const canvasBlock = workArtifacts.canvasBlocks[0];
    const channelList = workArtifacts.lists[0];
    const channelListItem = {
      id: 'list-item-channel-sales-experiment-1',
      listId: channelList.id,
      channelId: 'channel-sales',
      title: '验证 ROI 指标',
      fieldValues: {
        hypothesis: '审批人会接受有量化 ROI 的预算申请。',
        metric: '审批通过率',
        owner: 'user-admin',
        status: 'planned',
      },
      sourceRefs: ['idea:idea-roi'],
      linkedSignalIds: [],
      linkedIdeaIds: ['idea-roi'],
      createdBy: 'user-admin',
      createdAt: '2026-05-21T12:06:00.000Z',
      updatedAt: '2026-05-21T12:06:00.000Z',
      status: 'open' as const,
      order: 1,
    };
    const huddleNote: ChannelHuddleNote = {
      id: 'huddle-note-channel-sales-roi-sync',
      actionRecommendations: ['补充 champion 复述材料，并确认负责人、截止时间和所需材料。'],
      agenda: ['确认 ROI 材料口径'],
      attendeeNames: ['销售负责人', '产品经理'],
      channelId: 'channel-sales',
      createdAt: '2026-05-21T12:06:00.000Z',
      createdBy: 'user-admin',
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
      updatedAt: '2026-05-21T12:06:00.000Z',
    };
    const upsertedRoleBinding = await repository.upsert('ws-resources', 'role_bindings', roleBinding);
    const upsertedChannelSection = await repository.upsert('ws-resources', 'channel_sections', channelSection);
    const upsertedCanvas = await repository.upsert('ws-resources', 'channel_canvases', canvas);
    const upsertedCanvasBlock = await repository.upsert('ws-resources', 'channel_canvas_blocks', canvasBlock);
    const upsertedChannelList = await repository.upsert('ws-resources', 'channel_lists', channelList);
    const upsertedChannelListItem = await repository.upsert('ws-resources', 'channel_list_items', channelListItem);
    const upsertedHuddleNote = await repository.upsert('ws-resources', 'channel_huddle_notes', huddleNote);
    const roleBindings = await repository.list('ws-resources', 'role_bindings');
    const channelSections = await repository.list('ws-resources', 'channel_sections');
    const canvases = await repository.list('ws-resources', 'channel_canvases');
    const canvasBlocks = await repository.list('ws-resources', 'channel_canvas_blocks');
    const channelLists = await repository.list('ws-resources', 'channel_lists');
    const channelListItems = await repository.list('ws-resources', 'channel_list_items');
    const huddleNotes = await repository.list('ws-resources', 'channel_huddle_notes');
    const snapshotAfterRoleBinding = await store.getSnapshot('ws-resources');

    expect(updated).toMatchObject({
      id: channels[0].id,
      summary: '已升级为真实资源集合的频道。',
    });
    expect(deletedMember).toMatchObject({ id: 'member-product' });
    expect(detail).toMatchObject(updated);
    expect(snapshot.channels[0].summary).toBe('已升级为真实资源集合的频道。');
    expect(snapshot.channelMembers.some((member) => member.id === 'member-product')).toBe(false);
    expect(upsertedRoleBinding).toEqual(roleBinding);
    expect(upsertedChannelSection).toEqual(channelSection);
    expect(upsertedCanvas).toEqual(canvas);
    expect(upsertedCanvasBlock).toEqual(canvasBlock);
    expect(upsertedChannelList).toEqual(channelList);
    expect(upsertedChannelListItem).toEqual(channelListItem);
    expect(upsertedHuddleNote).toEqual(huddleNote);
    expect(roleBindings).toEqual([roleBinding]);
    expect(channelSections).toEqual([channelSection]);
    expect(canvases).toEqual([canvas]);
    expect(canvasBlocks).toEqual([canvasBlock]);
    expect(channelLists).toEqual([channelList]);
    expect(channelListItems).toEqual([channelListItem]);
    expect(huddleNotes).toEqual([huddleNote]);
    expect(snapshotAfterRoleBinding.roleBindings).toEqual([roleBinding]);
    expect(snapshotAfterRoleBinding.channelSections).toEqual([channelSection]);
    expect(snapshotAfterRoleBinding.channelCanvases).toEqual([canvas]);
    expect(snapshotAfterRoleBinding.channelCanvasBlocks).toEqual([canvasBlock]);
    expect(snapshotAfterRoleBinding.channelLists).toEqual([channelList]);
    expect(snapshotAfterRoleBinding.channelListItems).toEqual([channelListItem]);
    expect(snapshotAfterRoleBinding.channelHuddleNotes).toEqual([huddleNote]);
  });

  it('upserts connector runtime resources while keeping generated read models read-only', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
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
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-connectors': snapshot,
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:08:00.000Z',
    });

    await repository.upsert('ws-connectors', 'connector_configs', {
      ...snapshot.connectorConfigs.generic,
      lastValidatedAt: '2026-05-21T12:08:00.000Z',
      mode: 'live',
    });
    await repository.upsert('ws-connectors', 'connector_requests', connectorRequest);
    await repository.upsert('ws-connectors', 'connector_jobs', connectorJob);
    await expect(
      repository.upsert('ws-connectors', 'project_handoff_payloads', handoff),
    ).rejects.toThrow('read-only');

    const reloaded = await store.getSnapshot('ws-connectors');

    expect(reloaded.connectorConfigs.generic).toMatchObject({
      mode: 'live',
      lastValidatedAt: '2026-05-21T12:08:00.000Z',
    });
    expect(reloaded.connectorRequests['idea-roi:generic']).toMatchObject({
      id: connectorRequest.id,
      sourceHandoffId: handoff.id,
    });
    expect(reloaded.connectorJobs['idea-roi:generic']).toMatchObject({
      id: connectorJob.id,
      requestId: connectorRequest.id,
      status: 'queued',
    });
    await expect(repository.get('ws-connectors', 'connector_jobs', connectorJob.id)).resolves.toMatchObject({
      id: connectorJob.id,
    });
  });
});
