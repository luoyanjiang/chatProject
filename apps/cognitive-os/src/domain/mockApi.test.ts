import { describe, expect, it } from 'vitest';
import {
  COGNITIVE_OS_SNAPSHOT_VERSION,
  createCognitiveOsMockApi,
  createInitialCognitiveOsSnapshot,
  createMemorySnapshotStorage,
  normalizeCognitiveOsSnapshot,
} from './mockApi';
import { getChannelDefaultCanvasSourceRef } from './channelDefaultCanvas';
import {
  serializeChannelCanvasCommentRef,
  serializeChannelCanvasVersionRef,
} from './channelCanvasSourceRefMigration';

describe('cognitive os mock api', () => {
  it('creates a versioned snapshot with all aggregate roots needed by the end-to-end loop', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');

    expect(snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(snapshot.persistedAt).toBe('2026-05-21T00:00:00.000Z');
    expect(snapshot.channels.map((channel) => channel.id)).toContain('channel-sales');
    expect(snapshot.channelMessages.length).toBeGreaterThan(0);
    expect(snapshot.signals.map((signal) => signal.sourceRef.id)).toContain('message-sales-1');
    expect(snapshot.opportunities.map((opportunity) => opportunity.id)).toContain('opp-budget-roi');
    expect(snapshot.ideas.map((idea) => idea.id)).toContain('idea-roi');
    expect(snapshot.knowledgeInteractionRecords).toEqual([]);
    expect(snapshot.knowledgeCandidates.some((candidate) => candidate.id === 'kc-idea-roi')).toBe(true);
    expect(snapshot.uiState).toMatchObject({
      activeView: 'channels',
      selectedChannelId: 'channel-sales',
      selectedIdeaId: 'idea-roi',
      activeChannelTab: 'summary',
    });
    expect(snapshot.projectStatuses).toEqual({});
    expect(snapshot.channelIdeaCandidateFeedbackCounts).toEqual({});
    expect(snapshot.backendWorkerCycles).toEqual([]);
    expect(snapshot.workflowOutboxItems).toEqual([]);
    expect(snapshot.workflowOutboxWorkerRuns).toEqual([]);
    expect(snapshot.savedSearchSubscriptions).toEqual([]);
    expect(snapshot.auditEvents).toEqual([]);
  });

  it('backfills newly supported model providers into legacy local snapshots', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-26T00:00:00.000Z');
    const legacyProviderIds = ['openai', 'anthropic', 'google-gemini', 'deepseek', 'qwen', 'ollama', 'lm-studio', 'vllm'];
    const legacyProviders = snapshot.agentModelProviders.filter((provider) => legacyProviderIds.includes(provider.id));
    const legacyCredentials = snapshot.serviceCredentials
      .filter((credential) => legacyProviderIds.includes(credential.providerId))
      .map((credential) =>
        credential.providerId === 'openai'
          ? {
              ...credential,
              secretRef: 'secret://llm/prod-openai-key',
              status: 'configured' as const,
            }
          : credential,
      );

    const normalized = normalizeCognitiveOsSnapshot({
      ...snapshot,
      agentModelProviders: legacyProviders,
      serviceCredentials: legacyCredentials,
    });

    expect(normalized.agentModelProviders.map((provider) => provider.id)).toContain('azure-openai');
    expect(normalized.agentModelProviders.map((provider) => provider.id)).toContain('openai-compatible-custom');
    expect(normalized.agentModelProviders.map((provider) => provider.id)).toContain('aws-bedrock');
    expect(normalized.serviceCredentials.map((credential) => credential.providerId)).toContain('azure-openai');
    expect(normalized.serviceCredentials.find((credential) => credential.providerId === 'openai')).toMatchObject({
      secretRef: 'secret://llm/prod-openai-key',
      status: 'configured',
    });
  });

  it('persists project-initiation snapshots as durable workspace snapshot data', () => {
    const initiation = {
      id: 'initiation-owned-car',
      projectChannelId: 'channel-owned-car',
      projectTitle: '自营收车',
      status: 'submitted',
      submittedAt: '2026-07-12T09:00:00.000Z',
      submittedBy: 'member-pmo',
    };
    const normalized = normalizeCognitiveOsSnapshot({
      projectInitiationSnapshots: [initiation],
    });
    // Round-trips through normalization (survives a refresh from the mirror).
    expect(normalized.projectInitiationSnapshots).toEqual([initiation]);

    // Legacy snapshots without the field default to an empty list (no crash).
    const legacy = normalizeCognitiveOsSnapshot({});
    expect(legacy.projectInitiationSnapshots).toEqual([]);
    expect(createInitialCognitiveOsSnapshot('2026-07-12T00:00:00.000Z').projectInitiationSnapshots).toEqual([]);
  });

  it('normalizes saved search subscriptions as durable workspace snapshot data', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      savedSearchSubscriptions: [
        {
          createdAt: '2026-06-15T09:00:00.000Z',
          id: 'search-subscription-roi',
          lastSeenResultCount: 1,
          lastSeenSourceRefs: ['message:message-sales-2'],
          query: 'ROI',
          title: 'ROI',
        },
      ],
    });

    expect(normalized.savedSearchSubscriptions).toEqual([
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI',
      },
    ]);
  });

  it('creates channel collaboration suite defaults in the initial snapshot', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-28T00:00:00.000Z');

    expect(snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(snapshot.channelSections).toEqual([]);
    expect(snapshot.channelThreads).toEqual([]);
    expect(snapshot.channelDiscussions).toEqual([]);
    expect(snapshot.channelPinnedItems.map((item) => item.label)).toContain('项目业务需求文档');
    expect(
      snapshot.channelCanvases
        .filter((canvas) => canvas.title === 'Idea 验证文档')
        .map((canvas) => canvas.channelId),
    ).toEqual(['channel-sales', 'channel-owned', 'channel-c2b']);
    expect(snapshot.channelCanvases.map((canvas) => canvas.id)).toEqual([
      'canvas-channel-sales-idea_validation',
      'canvas-channel-owned-idea_validation',
      'canvas-channel-c2b-idea_validation',
      'canvas-channel-project-owned-cars-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-project-category-motion-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-project-dcn-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-store-sales-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-franchise-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-dealer-model-custom-2026-05-28T00-00-00-000Z',
      'canvas-channel-project-c2c-custom-2026-05-28T00-00-00-000Z',
    ]);
    expect(snapshot.channelCanvasBlocks.map((block) => block.kind).slice(0, 2)).toEqual(['assumption', 'experiment']);
    const projectBrdCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === 'channel-project-owned-cars');
    expect(projectBrdCanvas?.title).toBe('项目业务需求文档');
    expect(projectBrdCanvas?.sourceRefs).toContain('template:channel_canvas:project_brd');
    expect(projectBrdCanvas?.sourceRefs).toContain(getChannelDefaultCanvasSourceRef('channel-project-owned-cars'));
    expect(snapshot.channelPinnedItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          channelId: 'channel-project-owned-cars',
          kind: 'canvas',
          label: '项目业务需求文档',
          sourceRef: `canvas:${projectBrdCanvas?.id}`,
        }),
      ]),
    );
    expect(snapshot.channelLists.map((list) => `${list.channelId}:${list.kind}`)).toEqual([
      'channel-sales:experiment_tracker',
      'channel-sales:decision_tracker',
      'channel-owned:experiment_tracker',
      'channel-owned:decision_tracker',
      'channel-c2b:experiment_tracker',
      'channel-c2b:decision_tracker',
    ]);
    expect(snapshot.channelListItems).toEqual([]);
    expect(snapshot.channels[0]).toMatchObject({
      visibility: 'public',
      roomMode: 'standard',
      aiMemoryMode: 'standard',
    });
  });

  it('renames legacy template List titles to user-owned table names during normalization', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      channelLists: [
        {
          id: 'list-channel-sales-experiment_tracker',
          channelId: 'channel-sales',
          title: '验证实验表',
          kind: 'experiment_tracker',
          fields: [],
          status: 'active',
          sourceRefs: [],
          createdBy: 'member-sales-owner',
          createdAt: '2026-05-28T00:00:00.000Z',
          updatedAt: '2026-05-28T00:00:00.000Z',
        },
        {
          id: 'list-channel-sales-decision_tracker',
          channelId: 'channel-sales',
          title: '验证决策表',
          kind: 'decision_tracker',
          fields: [],
          status: 'active',
          sourceRefs: [],
          createdBy: 'member-sales-owner',
          createdAt: '2026-05-28T00:00:00.000Z',
          updatedAt: '2026-05-28T00:00:00.000Z',
        },
      ],
    });

    expect(normalized.channelLists.map((list) => list.title)).toEqual(['项目任务表', '决策记录表']);
  });

  it('normalizes legacy snapshots into channel collaboration suite v5', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      schemaVersion: 'cognitive-os.snapshot.v2',
      channels: [
        {
          id: 'channel-legacy',
          name: '旧频道',
          type: '领域型',
          status: 'Active',
          aiMode: '协作',
          members: 2,
          summary: '旧频道摘要',
        },
      ],
    });

    expect(normalized.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(normalized.uiState.activeChannelTab).toBe('summary');
    expect(normalized.channelSections).toEqual([]);
    expect(normalized.channelThreads).toEqual([]);
    expect(normalized.channelDiscussions).toEqual([]);
    expect(normalized.channelPinnedItems).toEqual([]);
    expect(normalized.channelCanvases).toEqual([]);
    expect(normalized.channelCanvasBlocks).toEqual([]);
    expect(normalized.channelLists).toEqual([]);
    expect(normalized.channelListItems).toEqual([]);
    expect(normalized.channels[0]).toMatchObject({
      visibility: 'public',
      roomMode: 'standard',
      templateKind: 'domain_knowledge',
      aiMemoryMode: 'standard',
    });
  });

  it('preserves persisted channel workspace tabs that do not map to smart links', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      uiState: {
        activeView: 'channels',
        activeChannelTab: 'lists',
      },
    });

    expect(normalized.uiState.activeChannelTab).toBe('lists');
  });

  it('migrates persisted lifecycle tabs into the split lifecycle stage state', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      uiState: {
        activeView: 'channels',
        activeChannelTab: 'package',
      },
    });

    expect(normalized.uiState.activeChannelTab).toBe('package');
    expect(normalized.uiState.activeChannelLifecycleStage).toBe('package');
  });

  it('normalizes persisted idea candidate feedback counts', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      channelIdeaCandidateFeedbackCounts: {
        'cic-channel-sales-2026-05-21': {
          downvote: 1,
          evidence: 2,
          question: 3,
          request_research: 4,
          upvote: 5,
        },
      },
    });

    expect(normalized.channelIdeaCandidateFeedbackCounts['cic-channel-sales-2026-05-21']).toEqual({
      downvote: 1,
      evidence: 2,
      question: 3,
      request_research: 4,
      upvote: 5,
    });
  });

  it('normalizes partial or stale snapshots without dropping persisted user workflow state', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      schemaVersion: 'legacy',
      ideas: [
        {
          id: 'idea-new',
          title: '预算委员会价值转译助手',
          status: 'Researching',
          summary: '帮助 champion 转译预算语言。',
          sourceChannelId: 'channel-sales',
          relatedTopicIds: ['topic-roi-proof'],
          evidence: [{ id: 'ev-new', label: '频道讨论形成共识', strength: 0.72 }],
          assumptions: [{ id: 'asm-new', label: 'champion 会使用材料', status: 'supported' }],
          successMetrics: ['预算审批阶段推进率'],
          risks: ['行业差异可能放大'],
          knowledgeLinks: ['ckp-channel-sales-2026-05-21'],
          productType: 'AI Agent/自动化型',
        },
      ],
      signals: [
        {
          id: 'signal-new',
          title: '预算审批阻塞',
          summary: 'champion 无法说服预算委员会。',
          signalType: 'customer_pain',
          sourceRef: {
            type: 'channel_message',
            id: 'message-sales-1',
          },
          channelIds: ['channel-sales'],
          evidenceRefs: ['message:message-sales-1'],
          ontologyRefs: ['topic-budget-approval'],
          confidence: 0.78,
          heat: 0.78,
          status: 'new',
          recommendedAction: 'promote_opportunity',
          sensitivity: 'internal',
          permission: {
            visibility: 'channel_members',
            sourceChannelId: 'channel-sales',
            requiresSourceChannelAdminConfirmation: true,
            requiresTargetChannelAdminConfirmation: true,
          },
          tags: ['customer_pain'],
          relatedIdeaIds: [],
          createdAt: '2026-05-21T10:00:00.000Z',
          updatedAt: '2026-05-21T10:00:00.000Z',
        },
      ],
      opportunities: [
        {
          id: 'opp-new',
          title: '预算审批材料机会',
          summary: '由频道消息和外部扫描共同形成。',
          status: 'emerging',
          channelIds: ['channel-sales'],
          signalIds: ['signal-new'],
          sourceRefs: [
            {
              type: 'channel_message',
              id: 'message-sales-1',
            },
          ],
          evidenceRefs: ['message:message-sales-1'],
          ontologyRefs: ['topic-budget-approval'],
          relatedIdeaIds: ['idea-new'],
          hypothesisIds: [],
          knowledgeInteractionIds: ['knowledge-sync-new'],
          heatScore: 0.82,
          evidenceStrength: 0.78,
          knowledgeSupport: 0.2,
          businessImpact: 0.8,
          riskLevel: 'L1',
          createdAt: '2026-05-21T10:00:00.000Z',
          updatedAt: '2026-05-21T10:00:00.000Z',
        },
      ],
      knowledgeInteractionRecords: [
        {
          id: 'knowledge-sync-new',
          direction: 'knowledge_to_cognitive_os',
          status: 'received',
          summary: '知识库返回预算审批本体引用。',
          channelId: 'channel-sales',
          opportunityId: 'opp-new',
          knowledgeBaseRef: 'ontology:budget-approval',
          ontologyRefs: ['topic-budget-approval'],
          sourceRefs: ['message:message-sales-1'],
          createdAt: '2026-05-21T10:00:00.000Z',
          updatedAt: '2026-05-21T10:00:00.000Z',
        },
      ],
      projectStatuses: {
        'idea-new': 'pending_approval',
      },
      workflowOutboxItems: [
        {
          id: 'outbox-project_handoff-pip-idea-new-generic',
          kind: 'project_handoff',
          sourceId: 'pip-idea-new',
          sourceType: 'ProjectInitiationPackage',
          targetSystem: 'project-management-system',
          status: 'queued',
          summary: '交接立项包',
          payload: { packageId: 'pip-idea-new' },
          idempotencyKey: 'project_handoff:pip-idea-new:generic',
          attempts: 0,
          maxAttempts: 3,
          createdAt: '2026-05-21T10:00:00.000Z',
          updatedAt: '2026-05-21T10:00:00.000Z',
        },
      ],
      backendWorkerCycles: [
        {
          id: 'backend-worker-cycle-2026-05-21T10-06-00-000Z',
          triggeredBy: 'ops-scheduler',
          startedAt: '2026-05-21T10:06:00.000Z',
          completedAt: '2026-05-21T10:06:00.000Z',
          workspaceCount: 1,
          outboxProcessedCount: 1,
          connectorProcessedCount: 0,
          connectorSucceededCount: 0,
          connectorFailedCount: 0,
          workspaceResults: [
            {
              workspaceId: 'ws-1',
              outboxProcessedCount: 1,
              connectorProcessedCount: 0,
              connectorSucceededCount: 0,
              connectorFailedCount: 0,
            },
          ],
        },
      ],
      workflowOutboxWorkerRuns: [
        {
          id: 'worker-run-2026-05-21T10-05-00-000Z',
          status: 'completed',
          triggeredBy: 'operator',
          startedAt: '2026-05-21T10:05:00.000Z',
          completedAt: '2026-05-21T10:05:00.000Z',
          processedCount: 1,
          succeededCount: 1,
          failedCount: 0,
          blockedCount: 0,
          itemResults: [
            {
              outboxItemId: 'outbox-project_handoff-pip-idea-new-generic',
              idempotencyKey: 'project_handoff:pip-idea-new:generic',
              kind: 'project_handoff',
              sourceType: 'ProjectInitiationPackage',
              status: 'succeeded',
            },
          ],
        },
      ],
      uiState: {
        activeView: 'pipeline',
        selectedIdeaId: 'idea-new',
      },
      auditEvents: [
        {
          id: 'audit-idea-new',
          action: 'idea_research.completed',
          actor: '产品负责人',
          targetId: 'ird-idea-new',
          targetType: 'IdeaResearchDossier',
          summary: '确认调研论证',
          createdAt: '2026-05-21T10:00:00.000Z',
        },
      ],
    });

    expect(normalized.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(normalized.signals.map((signal) => signal.id)).toEqual(['signal-new']);
    expect(normalized.opportunities.map((opportunity) => opportunity.id)).toEqual(['opp-new']);
    expect(normalized.knowledgeInteractionRecords.map((record) => record.id)).toEqual(['knowledge-sync-new']);
    expect(normalized.ideas.map((idea) => idea.id)).toEqual(['idea-new']);
    expect(normalized.projectStatuses).toEqual({ 'idea-new': 'pending_approval' });
    expect(normalized.workflowOutboxItems).toHaveLength(1);
    expect(normalized.workflowOutboxItems[0]).toMatchObject({
      kind: 'project_handoff',
      idempotencyKey: 'project_handoff:pip-idea-new:generic',
    });
    expect(normalized.workflowOutboxWorkerRuns).toHaveLength(1);
    expect(normalized.backendWorkerCycles).toHaveLength(1);
    expect(normalized.backendWorkerCycles[0]).toMatchObject({
      id: 'backend-worker-cycle-2026-05-21T10-06-00-000Z',
      triggeredBy: 'ops-scheduler',
      outboxProcessedCount: 1,
    });
    expect(normalized.workflowOutboxWorkerRuns[0]).toMatchObject({
      id: 'worker-run-2026-05-21T10-05-00-000Z',
      status: 'completed',
      processedCount: 1,
    });
    expect(normalized.uiState).toMatchObject({
      activeView: 'pipeline',
      selectedChannelId: 'channel-sales',
      selectedIdeaId: 'idea-new',
    });
    expect(normalized.auditEvents).toHaveLength(1);
    expect(normalized.channels.length).toBeGreaterThan(0);
    expect(normalized.knowledgeCandidates.length).toBeGreaterThan(0);
  });

  it('normalizes legacy connector receipts so idea pages can render old local snapshots', () => {
    const normalized = normalizeCognitiveOsSnapshot({
      connectorJobs: {
        'idea-roi:generic': {
          id: 'connector-job-legacy',
          requestId: 'connector-request-legacy',
          adapterPayloadId: 'adapter-payload-legacy',
          targetSystem: 'generic',
          status: 'succeeded',
          attempt: 1,
          maxAttempts: 3,
          idempotencyKey: 'legacy-key',
          queuedAt: '2026-05-21T00:00:00.000Z',
          updatedAt: '2026-05-21T00:00:00.000Z',
          retryable: false,
          receipt: {
            id: 'receipt-legacy',
            requestId: 'connector-request-legacy',
            adapterPayloadId: 'adapter-payload-legacy',
            targetSystem: 'generic',
            status: 'accepted',
            idempotencyKey: 'legacy-key',
            attempt: 1,
            submittedAt: '2026-05-21T00:00:00.000Z',
            externalProjectId: 'generic-project-legacy',
          },
        },
      },
    });

    const receipt = normalized.connectorJobs['idea-roi:generic']?.receipt;

    expect(receipt?.externalItemIds).toEqual([]);
    expect(receipt?.externalDocumentIds).toEqual([]);
  });

  it('promotes canvas-hosted comments, versions and discussion refs out of sourceRefs during normalization', () => {
    const commentRef = serializeChannelCanvasCommentRef({
      createdAt: '2026-05-23T09:00:00.000Z',
      id: 'comment-1',
      status: 'open',
      scope: 'document',
      text: '需要补充证据',
    });
    const versionRef = serializeChannelCanvasVersionRef({
      blocks: [{ body: '<p>旧版</p>', kind: 'note', order: 1, title: '段落' }],
      createdAt: '2026-05-23T09:10:00.000Z',
      id: 'version-1',
      label: '版本 1',
      title: '旧文档',
    });
    const legacySnapshot = {
      schemaVersion: 'cognitive-os.snapshot.v6',
      channelCanvases: [
        {
          id: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          purpose: 'custom',
          sourceRefs: ['channel:channel-sales', commentRef, versionRef],
          status: 'active',
          title: '旧文档',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
      channelCanvasBlocks: [
        {
          id: 'canvas-block-legacy',
          body: '<p>正文</p>',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: ['channel:channel-sales', commentRef],
          title: '目标用户',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
    };

    const normalized = normalizeCognitiveOsSnapshot(legacySnapshot);

    expect(normalized.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(normalized.channelCanvases[0]?.sourceRefs).toEqual(['channel:channel-sales']);
    expect(normalized.channelCanvases[0]?.comments?.map((comment) => comment.id)).toEqual(['comment-1']);
    expect(normalized.channelCanvases[0]?.versionSnapshots?.map((version) => version.id)).toEqual(['version-1']);
    expect(normalized.channelCanvasBlocks[0]?.sourceRefs).toEqual(['channel:channel-sales']);

    const renormalized = normalizeCognitiveOsSnapshot(normalized);
    expect(renormalized).toEqual(normalized);
  });

  it('migrates v6 local storage snapshots in place instead of rebuilding demo data', async () => {
    const storage = createMemorySnapshotStorage(
      JSON.stringify({
        schemaVersion: 'cognitive-os.snapshot.v6',
        channelCanvases: [
          {
            id: 'canvas-user-data',
            channelId: 'channel-sales',
            createdAt: '2026-05-23T08:00:00.000Z',
            createdBy: 'member-1',
            purpose: 'custom',
            sourceRefs: [
              'channel:channel-sales',
              serializeChannelCanvasCommentRef({
                createdAt: '2026-05-23T09:00:00.000Z',
                id: 'comment-user',
                status: 'open',
                scope: 'document',
                text: '用户手写的评论',
              }),
            ],
            status: 'active',
            title: '用户文档',
            updatedAt: '2026-05-23T09:00:00.000Z',
          },
        ],
      }),
    );
    const api = createCognitiveOsMockApi(storage, {
      now: () => '2026-07-03T02:00:00.000Z',
    });

    const loaded = await api.loadSnapshot();

    expect(loaded.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    const migratedCanvas = loaded.channelCanvases.find((canvas) => canvas.id === 'canvas-user-data');
    expect(migratedCanvas?.sourceRefs).toEqual(['channel:channel-sales']);
    expect(migratedCanvas?.comments?.map((comment) => comment.id)).toEqual(['comment-user']);
    expect(storage.read()).toContain(`"schemaVersion":"${COGNITIVE_OS_SNAPSHOT_VERSION}"`);
    expect(storage.read()).not.toContain('canvas-comment:');
  });

  it('stamps explicit note formats onto legacy todo and table blocks during normalization', () => {
    const legacySnapshot = {
      schemaVersion: 'cognitive-os.snapshot.v7',
      channelCanvasBlocks: [
        {
          id: 'canvas-block-todo',
          body: '- [ ] 跟进预算委员会访谈',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: [],
          title: '待办事项',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
        {
          id: 'canvas-block-table',
          body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |\n<!-- cognitive-os-table-meta:{"tableWidth":760} -->',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 2,
          sourceRefs: [],
          title: '表格',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
        {
          id: 'canvas-block-rich-text',
          body: '<p>正文</p>',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 3,
          sourceRefs: [],
          title: '',
          updatedAt: '2026-07-03T09:00:00.000Z',
        },
      ],
      channelCanvases: [
        {
          id: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-03T08:00:00.000Z',
          createdBy: 'member-1',
          purpose: 'custom',
          sourceRefs: ['channel:channel-sales'],
          status: 'active',
          title: '旧文档',
          updatedAt: '2026-07-03T09:00:00.000Z',
          versionSnapshots: [
            {
              blocks: [{ body: '- [ ] 版本里的待办', kind: 'note', order: 1, title: '待办事项' }],
              createdAt: '2026-07-03T08:30:00.000Z',
              id: 'version-1',
              label: '版本 1',
              title: '旧文档',
            },
          ],
        },
      ],
    };

    const normalized = normalizeCognitiveOsSnapshot(legacySnapshot);

    expect(normalized.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(normalized.channelCanvasBlocks.map((block) => block.noteFormat)).toEqual(['todo', 'table', undefined]);
    expect(normalized.channelCanvases[0]?.versionSnapshots?.[0]?.blocks[0]?.noteFormat).toBe('todo');

    const renormalized = normalizeCognitiveOsSnapshot(normalized);
    expect(renormalized).toEqual(normalized);
  });

  it('applies both source ref and note format migrations when loading a v6 snapshot', () => {
    const versionRef = serializeChannelCanvasVersionRef({
      blocks: [{ body: '- [ ] 旧版本待办', kind: 'note', order: 1, title: '待办事项' }],
      createdAt: '2026-05-23T09:10:00.000Z',
      id: 'version-legacy',
      label: '版本 1',
      title: '旧文档',
    });
    const normalized = normalizeCognitiveOsSnapshot({
      schemaVersion: 'cognitive-os.snapshot.v6',
      channelCanvasBlocks: [
        {
          id: 'canvas-block-todo',
          body: '- [ ] 跟进预算委员会访谈',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: ['channel:channel-sales', versionRef],
          title: '待办事项',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
      channelCanvases: [
        {
          id: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          createdBy: 'member-1',
          purpose: 'custom',
          sourceRefs: ['channel:channel-sales', versionRef],
          status: 'active',
          title: '旧文档',
          updatedAt: '2026-05-23T09:00:00.000Z',
        },
      ],
    });

    expect(normalized.channelCanvasBlocks[0]?.sourceRefs).toEqual(['channel:channel-sales']);
    expect(normalized.channelCanvasBlocks[0]?.noteFormat).toBe('todo');
    expect(normalized.channelCanvases[0]?.sourceRefs).toEqual(['channel:channel-sales']);
    expect(normalized.channelCanvases[0]?.versionSnapshots?.map((version) => version.id)).toEqual(['version-legacy']);
    expect(normalized.channelCanvases[0]?.versionSnapshots?.[0]?.blocks[0]?.noteFormat).toBe('todo');
  });

  it('migrates v7 local storage snapshots in place instead of rebuilding demo data', async () => {
    const storage = createMemorySnapshotStorage(
      JSON.stringify({
        schemaVersion: 'cognitive-os.snapshot.v7',
        channelCanvasBlocks: [
          {
            id: 'canvas-block-user-todo',
            body: '- [x] 用户手写的待办',
            canvasId: 'canvas-user-data',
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
        ],
      }),
    );
    const api = createCognitiveOsMockApi(storage, {
      now: () => '2026-07-04T02:00:00.000Z',
    });

    const loaded = await api.loadSnapshot();

    expect(loaded.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    const migratedBlock = loaded.channelCanvasBlocks.find((block) => block.id === 'canvas-block-user-todo');
    expect(migratedBlock?.noteFormat).toBe('todo');
    expect(migratedBlock?.body).toBe('- [x] 用户手写的待办');
    expect(storage.read()).toContain(`"schemaVersion":"${COGNITIVE_OS_SNAPSHOT_VERSION}"`);
    expect(storage.read()).toContain('"noteFormat":"todo"');
  });

  it('migrates table style meta from the body comment into the tableMetadata field when normalizing a v8 snapshot', () => {
    const legacySnapshot = {
      schemaVersion: 'cognitive-os.snapshot.v8',
      channelCanvasBlocks: [
        {
          id: 'canvas-block-table',
          body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |\n<!-- cognitive-os-table-meta:{"tableWidth":760,"highlightedCells":{"1:0":"yellow"}} -->',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-05T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          noteFormat: 'table',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 1,
          sourceRefs: [],
          title: '表格',
          updatedAt: '2026-07-05T09:00:00.000Z',
        },
        {
          id: 'canvas-block-plain-table',
          body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |',
          canvasId: 'canvas-legacy',
          channelId: 'channel-sales',
          createdAt: '2026-07-05T08:00:00.000Z',
          createdBy: 'member-1',
          kind: 'note',
          noteFormat: 'table',
          linkedIdeaIds: [],
          linkedSignalIds: [],
          order: 2,
          sourceRefs: [],
          title: '普通表格',
          updatedAt: '2026-07-05T09:00:00.000Z',
        },
      ],
    };

    const normalized = normalizeCognitiveOsSnapshot(legacySnapshot);

    expect(normalized.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    const migratedTableBlock = normalized.channelCanvasBlocks.find((block) => block.id === 'canvas-block-table');
    expect(migratedTableBlock?.body).toBe('| 列 1 | 列 2 |\n| --- | --- |\n|  |  |');
    expect(migratedTableBlock?.body).not.toContain('cognitive-os-table-meta');
    expect(migratedTableBlock?.tableMetadata).toEqual({
      highlightedCells: { '1:0': 'yellow' },
      tableWidth: 760,
    });
    const plainTableBlock = normalized.channelCanvasBlocks.find((block) => block.id === 'canvas-block-plain-table');
    expect(plainTableBlock?.tableMetadata).toBeUndefined();

    const renormalized = normalizeCognitiveOsSnapshot(normalized);
    expect(renormalized).toEqual(normalized);
  });

  it('migrates v8 local storage snapshots in place to the current version instead of rebuilding demo data', async () => {
    const storage = createMemorySnapshotStorage(
      JSON.stringify({
        schemaVersion: 'cognitive-os.snapshot.v8',
        channelCanvasBlocks: [
          {
            id: 'canvas-block-user-table',
            body: '| 名称 | 说明 |\n| --- | --- |\n| A | B |\n<!-- cognitive-os-table-meta:{"tableWidth":820} -->',
            canvasId: 'canvas-user-data',
            channelId: 'channel-sales',
            createdAt: '2026-07-05T08:00:00.000Z',
            createdBy: 'member-1',
            kind: 'note',
            noteFormat: 'table',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 1,
            sourceRefs: ['channel:channel-sales'],
            title: '表格',
            updatedAt: '2026-07-05T09:00:00.000Z',
          },
        ],
      }),
    );
    const api = createCognitiveOsMockApi(storage, {
      now: () => '2026-07-06T02:00:00.000Z',
    });

    const loaded = await api.loadSnapshot();

    expect(loaded.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    const migratedBlock = loaded.channelCanvasBlocks.find((block) => block.id === 'canvas-block-user-table');
    expect(migratedBlock?.body).toBe('| 名称 | 说明 |\n| --- | --- |\n| A | B |');
    expect(migratedBlock?.tableMetadata).toEqual({ tableWidth: 820 });
    expect(storage.read()).toContain(`"schemaVersion":"${COGNITIVE_OS_SNAPSHOT_VERSION}"`);
    expect(storage.read()).not.toContain('cognitive-os-table-meta');
    expect(storage.read()).toContain('"tableMetadata":{"tableWidth":820}');
  });

  it('rebuilds stale local storage snapshots after a demo data version bump', async () => {
    const storage = createMemorySnapshotStorage(
      JSON.stringify({
        schemaVersion: 'cognitive-os.snapshot.v2',
        channels: [
          {
            id: 'channel-legacy-storage',
            name: '旧存储频道',
            type: '项目型',
            status: 'Execution',
            aiMode: '协作',
            members: 3,
            summary: '旧 localStorage 中的项目频道。',
          },
        ],
        projectStatuses: {
          'idea-legacy-storage': 'approved',
        },
      }),
    );
    const api = createCognitiveOsMockApi(storage, {
      now: () => '2026-05-28T02:00:00.000Z',
    });

    const loaded = await api.loadSnapshot();

    expect(loaded.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(loaded.channels.some((channel) => channel.id === 'channel-legacy-storage')).toBe(false);
    expect(loaded.channels.map((channel) => channel.name)).toEqual(
      expect.arrayContaining(['自营收车', '品类动效', 'DCN', '门店销售', '加盟商专项', '经销模式专项', 'C2C专项']),
    );
    expect(loaded.projectStatuses).toEqual({});
    expect(loaded.channelCanvases.map((canvas) => canvas.title)).toContain('项目业务需求文档');
    expect(storage.read()).toContain(`"schemaVersion":"${COGNITIVE_OS_SNAPSHOT_VERSION}"`);
    expect(storage.read()).not.toContain('channel-legacy-storage');
  });

  it('persists snapshots through the mock api storage boundary and appends audit events with newest first', async () => {
    const storage = createMemorySnapshotStorage();
    const api = createCognitiveOsMockApi(storage, {
      now: () => '2026-05-21T09:00:00.000Z',
    });

    const firstLoad = await api.loadSnapshot();
    await api.saveSnapshot({
      ...firstLoad,
      projectStatuses: {
        ...firstLoad.projectStatuses,
        'idea-roi': 'approved',
      },
    });
    const withEvent = await api.appendAuditEvent({
      id: 'audit-project-approved',
      action: 'project.approved',
      actor: 'project-admin',
      targetId: 'pip-idea-roi',
      targetType: 'ProjectInitiationPackage',
      summary: '批准立项包',
      createdAt: '2026-05-21T09:01:00.000Z',
    });

    const reloaded = await api.loadSnapshot();

    expect(withEvent.projectStatuses['idea-roi']).toBe('approved');
    expect(reloaded.projectStatuses['idea-roi']).toBe('approved');
    expect(reloaded.auditEvents.map((event) => event.id)).toEqual(['audit-project-approved']);
    expect(storage.read()).toContain('"idea-roi":"approved"');
  });
});
