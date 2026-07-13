import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildSignalHubSearchAnswerAuditEventDraft,
  buildSignalHubSearchAnswer,
  buildSignalHubSearchIndex,
  buildSignalHubSearchPermissionTrace,
  searchSignalHub,
} from './signalHubSearch';
import type { SignalHubSearchRecord } from './signalHubSearch';
import type { AgentRuntimeRun } from './types';

describe('SignalHub global search', () => {
  it('indexes visible channel messages, documents, lists, and opportunities', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });

    const roiResults = searchSignalHub(index, 'ROI');

    expect(roiResults.map((result) => result.kind)).toEqual(
      expect.arrayContaining(['message', 'opportunity']),
    );
    expect(roiResults.some((result) => result.sourceRef === 'message:message-sales-2')).toBe(true);
    expect(roiResults.some((result) => result.sourceRef === 'opportunity:opp-budget-roi')).toBe(true);

    const validationResults = searchSignalHub(index, '验证');

    expect(validationResults.map((result) => result.kind)).toEqual(
      expect.arrayContaining(['document', 'list']),
    );
    expect(validationResults.some((result) => result.title.includes('Idea 验证文档'))).toBe(true);
    expect(validationResults.some((result) => result.sourceRef === 'list:list-channel-sales-experiment_tracker')).toBe(
      true,
    );
  });

  it('indexes visible direct messages so DM content is searchable (Phase 8)', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    snapshot.directMessages = [
      {
        id: 'dm-search-1',
        conversationId: 'dm-human-sales',
        channelId: 'channel-sales',
        authorKind: 'human',
        authorName: '销售负责人',
        authorRole: '频道成员',
        content: '预算委员会关注 XYZ 独特关键词',
        createdAt: '2026-05-24T09:00:00.000Z',
      },
      {
        id: 'dm-hidden-1',
        conversationId: 'dm-human-sales',
        channelId: 'channel-not-visible',
        authorKind: 'human',
        authorName: '外部成员',
        authorRole: '频道成员',
        content: 'XYZ 独特关键词但在不可见频道',
        createdAt: '2026-05-24T09:05:00.000Z',
      },
    ];

    const index = buildSignalHubSearchIndex(snapshot, { visibleChannelIds: ['channel-sales'] });
    const results = searchSignalHub(index, 'XYZ');

    // 可见频道的私信被检索到；不可见频道的私信被权限过滤掉。
    expect(results.some((result) => result.sourceRef === 'direct-message:dm-search-1')).toBe(true);
    expect(results.some((result) => result.sourceRef === 'direct-message:dm-hidden-1')).toBe(false);
    const dmResult = results.find((result) => result.sourceRef === 'direct-message:dm-search-1');
    expect(dmResult?.kind).toBe('message');
    expect(dmResult?.title).toContain('私信');
  });

  it('indexes visible document images and attachments as file records', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const canvas = snapshot.channelCanvases.find((item) => item.channelId === 'channel-sales');

    expect(canvas).toBeDefined();

    snapshot.channelCanvasBlocks = [
      ...snapshot.channelCanvasBlocks,
      {
        id: 'canvas-block-sales-roi-map',
        body: JSON.stringify({
          alt: 'ROI 市场地图',
          name: 'market-map.png',
          type: 'image/png',
        }),
        canvasId: canvas?.id ?? 'canvas-channel-sales-idea_validation',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:20:00.000Z',
        createdBy: 'member-sales-owner',
        kind: 'image',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 9,
        sourceRefs: ['file:market-map.png'],
        title: 'market-map.png',
        updatedAt: '2026-05-24T08:20:00.000Z',
      },
      {
        id: 'canvas-block-sales-handoff-brief',
        body: JSON.stringify({
          name: 'handoff-brief.pdf',
          size: 42000,
          type: 'application/pdf',
        }),
        canvasId: canvas?.id ?? 'canvas-channel-sales-idea_validation',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:21:00.000Z',
        createdBy: 'member-sales-owner',
        kind: 'attachment',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 10,
        sourceRefs: ['file:handoff-brief.pdf'],
        title: 'handoff-brief.pdf',
        updatedAt: '2026-05-24T08:21:00.000Z',
      },
    ];

    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });

    const imageResults = searchSignalHub(index, '市场地图');
    expect(imageResults.some((result) => result.kind === 'file' && result.sourceRef === 'file:canvas-block-sales-roi-map')).toBe(
      true,
    );

    const attachmentResults = searchSignalHub(index, 'handoff pdf');
    expect(
      attachmentResults.some(
        (result) => result.kind === 'file' && result.sourceRef === 'file:canvas-block-sales-handoff-brief',
      ),
    ).toBe(true);
  });

  it('adds linked documents Lists and manual opportunity signals to thread search records', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const canvas = snapshot.channelCanvases.find((item) => item.id === 'canvas-channel-sales-idea_validation');
    const list = snapshot.channelLists.find((item) => item.id === 'list-channel-sales-experiment_tracker');

    snapshot.channelMessages = [
      ...snapshot.channelMessages,
      {
        id: 'message-thread-root-roi',
        authorId: 'member-sales-owner',
        authorKind: 'human',
        authorName: '销售负责人',
        authorRole: '频道创建者',
        channelId: 'channel-sales',
        content: '预算委员会需要一页可转述 ROI 材料。',
        createdAt: '2026-05-24T08:30:00.000Z',
        kind: 'message',
      },
      {
        id: 'message-thread-reply-roi',
        authorId: 'member-cs',
        authorKind: 'human',
        authorName: '客户成功',
        authorRole: '客户场景专家',
        channelId: 'channel-sales',
        content: 'champion 需要能复述的短材料。',
        createdAt: '2026-05-24T08:31:00.000Z',
        kind: 'message',
        replyToMessageId: 'message-thread-root-roi',
      },
    ];
    snapshot.channelThreads = [
      ...snapshot.channelThreads,
      {
        id: 'thread-message-thread-root-roi',
        channelId: 'channel-sales',
        rootMessageId: 'message-thread-root-roi',
        title: '预算委员会 ROI 材料线程',
        participantIds: ['member-sales-owner', 'member-cs'],
        followerIds: ['member-sales-owner'],
        replyCount: 1,
        unreadByUserIds: [],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-24T08:30:00.000Z',
        updatedAt: '2026-05-24T08:32:00.000Z',
      },
    ];
    snapshot.channelCanvasBlocks = [
      ...snapshot.channelCanvasBlocks,
      {
        id: 'canvas-block-thread-roi',
        body: '销售负责人：预算委员会需要一页可转述 ROI 材料。',
        canvasId: canvas?.id ?? 'canvas-channel-sales-idea_validation',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:33:00.000Z',
        createdBy: 'member-sales-owner',
        kind: 'evidence',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 9,
        sourceRefs: [
          'thread:thread-message-thread-root-roi',
          'message:message-thread-root-roi',
          'message:message-thread-reply-roi',
        ],
        title: '线程：预算委员会需要一页可转述 ROI 材料。',
        updatedAt: '2026-05-24T08:33:00.000Z',
      },
    ];
    snapshot.channelListItems = [
      ...snapshot.channelListItems,
      {
        id: 'list-item-thread-roi',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:34:00.000Z',
        createdBy: 'member-sales-owner',
        fieldValues: {
          hypothesis: '线程：预算委员会需要一页可转述 ROI 材料。',
          metric: '共 1 条线程回复',
          owner: 'member-sales-owner',
          status: 'planned',
        },
        linkedIdeaIds: [],
        linkedSignalIds: [],
        listId: list?.id ?? 'list-channel-sales-experiment_tracker',
        order: 9,
        sourceRefs: [
          'thread:thread-message-thread-root-roi',
          'message:message-thread-root-roi',
          'message:message-thread-reply-roi',
        ],
        status: 'open',
        title: '线程：预算委员会需要一页可转述 ROI 材料。',
        updatedAt: '2026-05-24T08:34:00.000Z',
      },
    ];
    snapshot.signals = [
      ...snapshot.signals,
      {
        id: 'signal-manual-channel-thread-roi',
        title: '预算委员会 ROI 材料机会信号',
        summary: '线程提出 champion 需要短材料推动预算会。',
        signalType: 'idea_seed',
        sourceRef: {
          type: 'channel_thread',
          id: 'thread-message-thread-root-roi',
          parentId: 'message-thread-root-roi',
        },
        channelIds: ['channel-sales'],
        evidenceRefs: [
          'thread:thread-message-thread-root-roi',
          'message:message-thread-root-roi',
          'message:message-thread-reply-roi',
        ],
        ontologyRefs: [],
        confidence: 0.82,
        heat: 0.82,
        status: 'new',
        recommendedAction: 'promote_opportunity',
        sensitivity: 'internal',
        permission: {
          visibility: 'channel_members',
          sourceChannelId: 'channel-sales',
          requiresSourceChannelAdminConfirmation: false,
          requiresTargetChannelAdminConfirmation: true,
        },
        tags: ['manual', 'thread'],
        relatedIdeaIds: [],
        createdAt: '2026-05-24T08:35:00.000Z',
        updatedAt: '2026-05-24T08:35:00.000Z',
      },
    ];

    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });

    const listResults = searchSignalHub(index, '项目任务表');
    const threadResult = listResults.find((result) => result.sourceRef === 'thread:thread-message-thread-root-roi');

    expect(threadResult?.kind).toBe('thread');
    expect(threadResult?.summary).toContain('相关沉淀');
    expect(threadResult?.summary).toContain('Idea 验证文档');
    expect(threadResult?.summary).toContain('项目任务表');
    expect(threadResult?.summary).toContain('机会信号');

    const signalResults = searchSignalHub(index, '机会信号');
    expect(signalResults.some((result) => result.sourceRef === 'thread:thread-message-thread-root-roi')).toBe(true);
  });

  it('excludes records outside the visible channel permission scope', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-customer-insight'],
    });

    const results = searchSignalHub(index, 'ROI');

    expect(results.some((result) => result.sourceRef === 'message:message-sales-2')).toBe(false);
    expect(results.some((result) => result.sourceRef === 'opportunity:opp-budget-roi')).toBe(false);
  });

  it('guards external collaboration search and answers from internal private channel leakage', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    snapshot.channels = [
      ...snapshot.channels,
      {
        id: 'channel-external-acme',
        name: 'ACME 共创',
        type: '议题型',
        status: 'Active',
        aiMode: '协作',
        members: 2,
        summary: '与 ACME 客户进行外部协作和受限证据确认。',
        visibility: 'external',
        roomMode: 'encrypted_metadata_only',
        externalOrgRefs: ['customer:acme'],
        retentionPolicyId: 'retention-external-metadata-only',
        aiMemoryMode: 'metadata_only',
      },
      {
        id: 'channel-private-margin',
        name: '内部折扣底线',
        type: '部门型',
        status: 'Active',
        aiMode: '观察',
        members: 3,
        summary: '内部私有频道，讨论 secretMargin 价格底线。',
        visibility: 'private',
      },
    ];
    snapshot.channelMessages = [
      ...snapshot.channelMessages,
      {
        id: 'message-external-acme-request',
        authorId: 'member-external-owner',
        authorKind: 'human',
        authorName: '客户负责人',
        authorRole: '频道管理员',
        channelId: 'channel-external-acme',
        content: 'ACME 需要确认交付范围和客户可见材料。',
        createdAt: '2026-05-24T09:00:00.000Z',
        kind: 'message',
      },
      {
        id: 'message-private-secret-margin',
        authorId: 'member-finance',
        authorKind: 'human',
        authorName: '财务负责人',
        authorRole: '内部审批',
        channelId: 'channel-private-margin',
        content: 'secretMargin 只能在内部私有频道讨论，不能给外部客户。',
        createdAt: '2026-05-24T09:05:00.000Z',
        kind: 'message',
      },
    ];
    snapshot.auditEvents = [
      {
        id: 'audit-private-secret-margin',
        action: 'channel.message_sent',
        actor: '财务负责人',
        targetId: 'message-private-secret-margin',
        targetType: 'ChannelMessage',
        summary: '内部私有频道记录 secretMargin 折扣底线。',
        createdAt: '2026-05-24T09:06:00.000Z',
      },
      ...snapshot.auditEvents,
    ];

    const index = buildSignalHubSearchIndex(snapshot, {
      selectedChannelId: 'channel-external-acme',
      visibleChannelIds: ['channel-external-acme'],
    });

    expect(searchSignalHub(index, 'secretMargin')).toEqual([]);

    const results = searchSignalHub(index, 'ACME');
    expect(results.some((result) => result.sourceRef === 'message:message-external-acme-request')).toBe(true);
    expect(results.every((result) => result.sourceRef !== 'audit:audit-private-secret-margin')).toBe(true);

    const answer = buildSignalHubSearchAnswer({
      query: 'ACME',
      results,
    });

    expect(answer.summary).toContain('外部协作范围');
    expect(answer.summary).toContain('不引用内部私有频道内容');
    expect(answer.citations.map((citation) => citation.sourceRef)).not.toContain('message:message-private-secret-margin');
  });

  it('builds a redacted permission trace and audit draft for filtered search answer candidates', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    snapshot.channels = [
      ...snapshot.channels,
      {
        id: 'channel-private-margin',
        name: '内部折扣底线',
        type: '部门型',
        status: 'Active',
        aiMode: '观察',
        members: 3,
        summary: '内部私有频道，讨论 secretMargin 价格底线。',
        visibility: 'private',
      },
    ];
    snapshot.channelMessages = [
      ...snapshot.channelMessages,
      {
        id: 'message-sales-visible-renewal-risk',
        authorId: 'member-sales-owner',
        authorKind: 'human',
        authorName: '销售负责人',
        authorRole: '频道管理员',
        channelId: 'channel-sales',
        content: 'renewal risk 需要销售团队准备 ROI 补充材料。',
        createdAt: '2026-05-24T09:00:00.000Z',
        kind: 'message',
      },
      {
        id: 'message-private-renewal-risk',
        authorId: 'member-finance',
        authorKind: 'human',
        authorName: '财务负责人',
        authorRole: '内部审批',
        channelId: 'channel-private-margin',
        content: 'renewal risk 涉及 secretMargin 折扣底线，只能在私有频道处理。',
        createdAt: '2026-05-24T09:05:00.000Z',
        kind: 'message',
      },
    ];

    const visibleIndex = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(visibleIndex, 'renewal risk');
    const permissionTrace = buildSignalHubSearchPermissionTrace(snapshot, {
      query: 'renewal risk',
      visibleChannelIds: ['channel-sales'],
    });
    const answer = buildSignalHubSearchAnswer({
      permissionTrace,
      query: 'renewal risk',
      results,
    });
    const auditEvent = buildSignalHubSearchAnswerAuditEventDraft({
      actor: 'member-sales-owner',
      answer,
      now: '2026-05-24T09:30:00.000Z',
    });

    expect(results.map((result) => result.sourceRef)).toContain('message:message-sales-visible-renewal-risk');
    expect(results.map((result) => result.sourceRef)).not.toContain('message:message-private-renewal-risk');
    expect(permissionTrace).toMatchObject({
      filteredCandidateCount: 1,
      query: 'renewal risk',
      visibleCandidateCount: 1,
      visiblePermissionScope: ['channel:channel-sales'],
    });
    expect(permissionTrace.filteredCandidates).toEqual([
      {
        channelId: 'channel-private-margin',
        channelName: '内部折扣底线',
        kind: 'message',
        requiredPermission: 'channel.read',
        requiredPermissionScope: ['channel:channel-private-margin'],
      },
    ]);
    expect(JSON.stringify(permissionTrace.filteredCandidates)).not.toContain('secretMargin');
    expect(answer.trace).toMatchObject({
      candidateCount: 1,
      filteredCandidateCount: 1,
      filteredPermissionScope: ['channel:channel-private-margin'],
      permissionTraceAvailable: true,
    });
    expect(auditEvent).toMatchObject({
      action: 'search.answer_generated',
      actor: 'member-sales-owner',
      metadata: {
        filteredCandidateCount: 1,
        query: 'renewal risk',
        selectedCitationCount: 1,
        visibleCandidateCount: 1,
      },
      targetType: 'SignalHubSearchAnswer',
    });
    expect(auditEvent.sourceRefs).toEqual(
      expect.arrayContaining(['search-query:renewal risk', 'channel:channel-sales', 'channel:channel-private-margin']),
    );
  });

  it('indexes permission-visible context topics signals snapshots and agent outputs', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const contextAgentRun: AgentRuntimeRun = {
      actor: '风险分析 Agent',
      approvalStatus: 'not_required',
      channelId: 'channel-sales',
      completedAt: '2026-06-14T09:25:00.000Z',
      id: 'agent-run-context-payment',
      inputRefs: ['context-snapshot:context-snapshot-payment'],
      outputRefs: ['context-signal:context-signal-payment-jira', 'topic:topic-payment-rebuild'],
      outputSummary: '支付重构 Agent 输出建议优先检查 Jira PAY-100 和 GitHub payment-service 回调超时。',
      riskLevel: 'L1',
      startedAt: '2026-06-14T09:20:00.000Z',
      status: 'succeeded',
      taskKind: 'discussion_intervention',
    };

    snapshot.contextSignals = [
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:10:00.000Z',
        id: 'context-signal-payment-jira',
        idempotencyKey: 'context-signal-payment-jira',
        metadata: {
          domainName: '支付域',
          opportunityRefs: ['opportunity:opp-budget-roi'],
          permissionScope: ['channel:channel-sales'],
          sourceRecordId: 'PAY-100',
          sourceSystem: 'Jira',
          sourceUrl: 'https://jira.example.com/browse/PAY-100',
          topicId: 'topic-payment-rebuild',
          topicName: '支付重构',
          workflowRefs: ['workflow:payment-risk-sync'],
        },
        severity: 'critical',
        sourceRefs: [
          'channel:channel-sales',
          'jira:PAY-100',
          'github:payment-service',
          'topic:topic-payment-rebuild',
        ],
        status: 'received',
        summary: 'Jira 与 GitHub 都指向支付重构回调超时风险，需要频道确认。',
        title: '支付重构回调超时风险',
      },
      {
        actorId: 'member-private-owner',
        channelId: 'channel-private-risk',
        createdAt: '2026-06-14T09:12:00.000Z',
        id: 'context-signal-private-margin',
        idempotencyKey: 'context-signal-private-margin',
        metadata: {
          permissionScope: ['channel:channel-private-risk'],
          sourceSystem: 'Jira',
          topicId: 'topic-private-margin',
          topicName: 'secretMargin',
        },
        severity: 'critical',
        sourceRefs: ['channel:channel-private-risk', 'jira:FIN-9'],
        status: 'received',
        summary: 'secretMargin 只能在私有频道处理。',
        title: 'secretMargin 私有风险',
      },
    ];
    snapshot.contextSnapshots = [
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        contextRefs: ['context-signal:context-signal-payment-jira'],
        createdAt: '2026-06-14T09:18:00.000Z',
        id: 'context-snapshot-payment',
        idempotencyKey: 'context-snapshot-payment',
        metadata: {
          domainName: '支付域',
          permissionScope: ['channel:channel-sales'],
          sourceSystem: 'Context Fabric',
          topicId: 'topic-payment-rebuild',
          topicName: '支付重构',
        },
        sourceRefs: [
          'channel:channel-sales',
          'context-signal:context-signal-payment-jira',
          'jira:PAY-100',
        ],
        status: 'created',
        summary: '支付重构周快照覆盖 Jira、GitHub 与频道讨论的风险证据。',
        title: '支付重构上下文快照',
      },
    ];
    snapshot.agentRuntimeRuns = [...snapshot.agentRuntimeRuns, contextAgentRun];

    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(index, '支付重构');

    expect(results.map((result) => result.kind)).toEqual(
      expect.arrayContaining(['context_topic', 'context_signal', 'context_snapshot', 'agent_output']),
    );
    expect(results.some((result) => result.sourceRef === 'topic:topic-payment-rebuild')).toBe(true);
    expect(results.some((result) => result.sourceRef === 'context-signal:context-signal-payment-jira')).toBe(true);
    expect(results.some((result) => result.sourceRef === 'context-snapshot:context-snapshot-payment')).toBe(true);
    expect(results.some((result) => result.sourceRef === 'agent-run:agent-run-context-payment')).toBe(true);
    expect(results.some((result) => result.sourceRef === 'context-signal:context-signal-private-margin')).toBe(false);

    const signalResult = results.find((result) => result.sourceRef === 'context-signal:context-signal-payment-jira');
    expect(signalResult?.permissionScope).toEqual(['channel:channel-sales']);
    expect(signalResult?.sourceRefs).toEqual(
      expect.arrayContaining(['channel:channel-sales', 'jira:PAY-100', 'github:payment-service']),
    );
  });

  it('generates an AI-style answer with explicit citations from search results', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(index, 'ROI');

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI',
      results,
    });

    expect(answer.summary).toContain('基于可见记录');
    expect(answer.summary).toContain('ROI');
    expect(answer.citations.map((citation) => citation.sourceRef)).toEqual(
      expect.arrayContaining(['message:message-sales-2', 'opportunity:opp-budget-roi']),
    );
  });

  it('builds a source-grounded answer packet with evidence summaries and coverage metadata', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(index, 'ROI');

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI',
      results,
    });

    const messageCitation = answer.citations.find((citation) => citation.sourceRef === 'message:message-sales-2');
    const opportunityCitation = answer.citations.find((citation) => citation.sourceRef === 'opportunity:opp-budget-roi');

    expect(answer.summary).toContain('来源覆盖');
    expect(answer.sourceCoverage.total).toBeGreaterThanOrEqual(2);
    expect(answer.sourceCoverage.byKind).toEqual(
      expect.arrayContaining([
        { count: expect.any(Number), kind: 'message' },
        { count: expect.any(Number), kind: 'opportunity' },
      ]),
    );
    expect(answer.sourceCoverage.channelNames).toContain('B2C');
    expect(answer.sourceCoverage.permissionScope).toEqual(expect.arrayContaining(['channel:channel-sales']));
    expect(messageCitation).toMatchObject({
      channelName: 'B2C',
      kind: 'message',
      sourceRef: 'message:message-sales-2',
    });
    expect(messageCitation?.summary).toContain('预算审批阻塞');
    expect(messageCitation?.sourceRefs).toEqual(
      expect.arrayContaining(['message:message-sales-2', 'channel:channel-sales']),
    );
    expect(opportunityCitation?.sourceRefs).toEqual(
      expect.arrayContaining(['opportunity:opp-budget-roi', 'channel:channel-sales']),
    );
  });

  it('explains answer confidence permission boundary and citation match reasons', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(index, 'ROI');

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI',
      results,
    });

    const messageCitation = answer.citations.find((citation) => citation.sourceRef === 'message:message-sales-2');

    expect(answer.grounding).toMatchObject({
      confidence: 'high',
      confidenceLabel: '高',
      evidenceCount: answer.citations.length,
      permissionBoundary: '仅基于当前用户可见频道与工具记录生成，不引用不可见频道内容。',
      selectionPolicy: '按搜索分数和更新时间选择前 5 条可见结果。',
    });
    expect(answer.grounding.rankingReasons).toEqual(
      expect.arrayContaining(['标题匹配 ROI', '摘要匹配 ROI', '多类型证据交叉验证']),
    );
    expect(answer.grounding.unresolvedGaps).toEqual(expect.arrayContaining(['频道覆盖集中在 B2C']));
    expect(messageCitation?.matchReasons).toEqual(
      expect.arrayContaining(['摘要匹配 ROI', '排序分 7', '权限范围 channel:channel-sales']),
    );
  });

  it('adds an auditable answer trace for selected and omitted visible sources', () => {
    const results: SignalHubSearchRecord[] = Array.from({ length: 6 }, (_, index) => ({
      id: `search-result-${index + 1}`,
      channelId: 'channel-sales',
      channelName: 'B2C',
      kind: index % 2 === 0 ? 'message' : 'opportunity',
      permissionScope: ['channel:channel-sales'],
      score: 10 - index,
      searchableText: 'roi budget committee',
      sourceRef: `source:${index + 1}`,
      sourceRefs: [`source:${index + 1}`, 'channel:channel-sales'],
      summary: `ROI candidate ${index + 1} explains budget committee evidence.`,
      title: `ROI source ${index + 1}`,
      updatedAt: `2026-06-15T10:0${index}:00.000Z`,
    }));

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI',
      results,
    });

    expect(answer.trace).toMatchObject({
      candidateCount: 6,
      citationQuality: {
        citationsWithMatchReasons: 5,
        citationsWithPermissionScope: 5,
        omittedCandidateCount: 1,
        selectedCount: 5,
      },
      omittedCandidateSourceRefs: ['source:6'],
      query: 'ROI',
      selectedCitationSourceRefs: ['source:1', 'source:2', 'source:3', 'source:4', 'source:5'],
      selectionPolicy: '按搜索分数和更新时间选择前 5 条可见结果。',
      visiblePermissionScope: ['channel:channel-sales'],
    });
  });

  it('summarizes cited, omitted, and missing search evidence in the answer trace', () => {
    const results: SignalHubSearchRecord[] = Array.from({ length: 6 }, (_, index) => ({
      id: `search-trust-${index + 1}`,
      channelId: index === 0 ? undefined : 'channel-sales',
      channelName: index === 0 ? undefined : 'B2C',
      kind: index % 2 === 0 ? 'message' : 'document',
      permissionScope: index === 0 ? undefined : ['channel:channel-sales'],
      score: 9 - index,
      searchableText: 'roi trust trace',
      sourceRef: `trust:${index + 1}`,
      sourceRefs: index === 0 ? undefined : [`trust:${index + 1}`, 'channel:channel-sales'],
      summary: `ROI trust candidate ${index + 1}.`,
      title: `ROI trust source ${index + 1}`,
    }));

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI trust',
      results,
    });

    expect(answer.trace).toMatchObject({
      missingSourceReasons: [
        '1 条引用缺少权限范围',
        '1 条引用缺少补充 sourceRefs',
        '1 条可见候选未进入前 5 引用',
      ],
      omittedVisibleCandidateCount: 1,
      permissionScopeSummary: 'channel:channel-sales',
    });
  });
});
