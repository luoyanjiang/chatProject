import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildSignalHubSearchAnswer,
  buildSignalHubSearchIndex,
  searchSignalHub,
} from './signalHubSearch';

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
});
