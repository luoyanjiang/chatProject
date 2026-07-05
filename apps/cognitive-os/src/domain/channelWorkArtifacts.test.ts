import { describe, expect, it } from 'vitest';
import {
  buildBrdSectionBlockFromSource,
  copyChannelCanvas,
  applyChannelListFieldChangeSet,
  createManualChannelCanvas,
  createManualChannelCanvasBlock,
  createManualChannelList,
  createManualChannelListItem,
  createChannelCanvasBlockFromMessage,
  createChannelCanvasBlockFromDiscussion,
  createChannelListItemFromMessage,
  materializeChannelWorkArtifactsForTemplate,
  resolveChannelListFieldChangeSet,
} from './channelWorkArtifacts';
import {
  buildProjectBrdDocumentFromCanvas,
  fixedProjectBrdSections,
} from './projectChannelGovernance';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelDiscussion, ChannelMessage, ChannelThread } from './types';

const buildBrdCanvasFixture = (): ChannelCanvas => ({
  id: 'canvas-channel-project-owned-cars-brd',
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-24T08:00:00.000Z',
  createdBy: 'member-owner',
  directoryPath: ['频道文档', '项目立项'],
  permissions: {
    allowExport: true,
    editorMemberIds: ['member-owner'],
    viewerMemberIds: [],
    visibility: 'channel_members',
  },
  purpose: 'custom',
  sourceRefs: ['channel:channel-project-owned-cars', 'template:channel_canvas:project_brd'],
  status: 'active',
  title: '项目业务需求文档',
  updatedBy: 'member-owner',
  updatedAt: '2026-06-24T08:00:00.000Z',
});

describe('channel work artifacts', () => {
  it('materializes opportunity discovery canvas and signal list defaults', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'opportunity_discovery',
    });

    expect(result.canvases).toEqual([
      expect.objectContaining({
        id: 'canvas-channel-sales-opportunity_discovery',
        channelId: 'channel-sales',
        purpose: 'opportunity_discovery',
        sourceRefs: ['channel:channel-sales', 'template:opportunity_discovery', 'idea:idea-roi'],
        title: '机会发现文档',
      }),
    ]);
    expect(result.canvasBlocks.map((block) => block.kind)).toEqual(['note', 'evidence']);
    expect(result.lists).toEqual([
      expect.objectContaining({
        id: 'list-channel-sales-signal_tracker',
        kind: 'signal_tracker',
        title: '信号追踪表',
      }),
    ]);
    expect(result.lists[0].fields.map((field) => field.id)).toEqual(['source', 'confidence', 'owner', 'status']);
    expect(result.listItems).toEqual([]);
  });

  it('materializes idea validation canvas plus experiment and decision lists', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi', 'idea:idea-roi'],
      templateKind: 'idea_validation',
    });

    expect(result.canvases[0]).toMatchObject({
      id: 'canvas-channel-sales-idea_validation',
      purpose: 'idea_validation',
      sourceRefs: ['channel:channel-sales', 'template:idea_validation', 'idea:idea-roi'],
      title: 'Idea 验证文档',
    });
    expect(result.canvasBlocks.map((block) => block.kind)).toEqual(['assumption', 'experiment']);
    expect(result.lists.map((list) => list.kind)).toEqual(['experiment_tracker', 'decision_tracker']);
    expect(result.lists.flatMap((list) => list.fields.map((field) => field.id))).toEqual(
      expect.arrayContaining(['hypothesis', 'metric', 'decision', 'risk']),
    );
  });

  it('keeps unsupported templates empty until later P2/P3 slices implement them', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      templateKind: 'project_handoff',
    });

    expect(result).toEqual({
      canvasBlocks: [],
      canvases: [],
      listItems: [],
      lists: [],
    });
  });

  it('turns a channel message into an idempotent experiment list item with audit evidence', () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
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
      content: '验证 champion 是否愿意复用一页 ROI 材料推进预算审批。',
      createdAt: '2026-05-28T10:05:00.000Z',
      kind: 'message',
      sourceRefs: ['agenthub:execution:exec-roi-proof', 'channel-message:message-root-roi'],
    };

    const result = createChannelListItemFromMessage({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingItems: [],
      linkedIdeaIds: ['idea-roi', 'idea-roi'],
      linkedSignalIds: ['signal-roi'],
      list: experimentList,
      message,
      now: '2026-05-28T10:06:00.000Z',
    });
    const duplicate = createChannelListItemFromMessage({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingItems: [result.item],
      list: experimentList,
      message,
      now: '2026-05-28T10:07:00.000Z',
    });

    expect(result.created).toBe(true);
    expect(result.item).toMatchObject({
      id: 'list-item-list-channel-sales-experiment_tracker-message-message-roi-proof',
      listId: 'list-channel-sales-experiment_tracker',
      fieldValues: {
        hypothesis: message.content,
        metric: '待定义成功指标',
        owner: 'member-sales-owner',
        status: 'planned',
      },
      linkedIdeaIds: ['idea-roi'],
      linkedSignalIds: ['signal-roi'],
      sourceRefs: [
        'channel:channel-sales',
        'template:idea_validation',
        'idea:idea-roi',
        'list:list-channel-sales-experiment_tracker',
        'message:message-roi-proof',
        'agenthub:execution:exec-roi-proof',
        'channel-message:message-root-roi',
      ],
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel_list.item_created',
      targetId: result.item.id,
      targetType: 'ChannelListItem',
    });
    expect(duplicate).toEqual({
      created: false,
      item: result.item,
    });
  });

  it('turns a channel message into a Canvas block without dropping upstream source refs', () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const canvas = artifacts.canvases[0];
    const message: ChannelMessage = {
      id: 'message-agenthub-roi-reply',
      authorId: 'agenthub',
      authorKind: 'ai',
      authorName: 'AgentHub',
      authorRole: '外部 Agent',
      channelId: 'channel-sales',
      content: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
      createdAt: '2026-06-20T09:05:00.000Z',
      kind: 'ai_insight',
      sourceRefs: ['agenthub:execution:exec-agenthub-roi-reply', 'channel-message:message-roi-proof'],
    };

    const result = createChannelCanvasBlockFromMessage({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      canvas,
      existingBlocks: artifacts.canvasBlocks,
      message,
      now: '2026-06-20T09:06:00.000Z',
    });

    expect(result.block.sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        'canvas:canvas-channel-sales-idea_validation',
        'message:message-agenthub-roi-reply',
        'agenthub:execution:exec-agenthub-roi-reply',
        'channel-message:message-roi-proof',
      ]),
    );
  });

  it('turns a discussion decision into an idempotent Canvas decision block with source refs', () => {
    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const canvas = artifacts.canvases[0];
    const discussion: ChannelDiscussion = {
      id: 'discussion-channel-sales-message-roi-decision',
      closedAt: '2026-05-28T10:20:00.000Z',
      createdAt: '2026-05-28T10:06:00.000Z',
      createdBy: 'member-sales-owner',
      linkedIdeaIds: ['idea-roi', 'idea-roi'],
      linkedOpportunityIds: ['opp-roi'],
      linkedSignalIds: ['signal-roi'],
      outcome: 'decision_record',
      parentChannelId: 'channel-sales',
      participantIds: ['member-sales-owner', 'member-cs'],
      sensitivity: 'internal',
      sourceRefs: ['message:message-roi-proof'],
      status: 'closed',
      title: '预算委员会 ROI 材料推进决策',
      topic: '确认先用一页 ROI 材料测试预算委员会复述和审批推进。',
    };

    const result = createChannelCanvasBlockFromDiscussion({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      canvas,
      discussion,
      existingBlocks: artifacts.canvasBlocks,
      now: '2026-05-28T10:21:00.000Z',
    });
    const duplicate = createChannelCanvasBlockFromDiscussion({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      canvas,
      discussion,
      existingBlocks: [...artifacts.canvasBlocks, result.block],
      now: '2026-05-28T10:22:00.000Z',
    });

    expect(result.created).toBe(true);
    expect(result.block).toMatchObject({
      id: 'canvas-block-canvas-channel-sales-idea_validation-discussion-discussion-channel-sales-message-roi-decision',
      canvasId: canvas.id,
      channelId: 'channel-sales',
      kind: 'decision',
      linkedIdeaIds: ['idea-roi'],
      linkedSignalIds: ['signal-roi'],
      order: 3,
      sourceRefs: [
        'channel:channel-sales',
        'template:idea_validation',
        'idea:idea-roi',
        'canvas:canvas-channel-sales-idea_validation',
        'discussion:discussion-channel-sales-message-roi-decision',
        'message:message-roi-proof',
        'opportunity:opp-roi',
      ],
      title: '决策：预算委员会 ROI 材料推进决策',
    });
    expect(result.block.body).toContain(discussion.topic);
    expect(result.auditEvent).toMatchObject({
      action: 'channel_canvas.block_created',
      targetId: result.block.id,
      targetType: 'ChannelCanvasBlock',
    });
    expect(duplicate).toEqual({
      block: result.block,
      created: false,
    });
  });

  it('turns a thread into idempotent document and List artifacts with source refs', async () => {
    const workArtifactModule = await import('./channelWorkArtifacts') as typeof import('./channelWorkArtifacts') & {
      createChannelCanvasBlockFromThread?: (input: {
        actorId: string;
        actorName: string;
        canvas: ReturnType<typeof materializeChannelWorkArtifactsForTemplate>['canvases'][number];
        existingBlocks: ChannelCanvasBlock[];
        now: string;
        replies: ChannelMessage[];
        rootMessage: ChannelMessage;
        thread: ChannelThread;
      }) => {
        block: ChannelCanvasBlock;
        created: boolean;
      };
      createChannelListItemFromThread?: (input: {
        actorId: string;
        actorName: string;
        existingItems: ReturnType<typeof materializeChannelWorkArtifactsForTemplate>['listItems'];
        list: ReturnType<typeof materializeChannelWorkArtifactsForTemplate>['lists'][number];
        now: string;
        replies: ChannelMessage[];
        rootMessage: ChannelMessage;
        thread: ChannelThread;
      }) => {
        created: boolean;
        item: ReturnType<typeof materializeChannelWorkArtifactsForTemplate>['listItems'][number];
      };
    };
    expect(workArtifactModule.createChannelCanvasBlockFromThread).toBeTypeOf('function');
    expect(workArtifactModule.createChannelListItemFromThread).toBeTypeOf('function');

    const artifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const canvas = artifacts.canvases[0];
    const list = artifacts.lists.find((candidate) => candidate.kind === 'experiment_tracker') ?? artifacts.lists[0];
    const rootMessage: ChannelMessage = {
      id: 'message-root',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '预算委员会需要一页可转述 ROI 材料。',
      createdAt: '2026-05-28T10:05:00.000Z',
      kind: 'message',
    };
    const reply: ChannelMessage = {
      id: 'message-reply',
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '制造业客户也需要 champion 能直接复述。',
      createdAt: '2026-05-28T10:06:00.000Z',
      kind: 'message',
      replyToMessageId: rootMessage.id,
    };
    const thread: ChannelThread = {
      id: 'thread-message-root',
      channelId: 'channel-sales',
      rootMessageId: rootMessage.id,
      title: rootMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-28T10:05:00.000Z',
      updatedAt: '2026-05-28T10:06:00.000Z',
    };

    const blockResult = workArtifactModule.createChannelCanvasBlockFromThread?.({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      canvas,
      existingBlocks: artifacts.canvasBlocks,
      now: '2026-05-28T10:07:00.000Z',
      replies: [reply],
      rootMessage,
      thread,
    });
    const itemResult = workArtifactModule.createChannelListItemFromThread?.({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingItems: artifacts.listItems,
      list,
      now: '2026-05-28T10:07:00.000Z',
      replies: [reply],
      rootMessage,
      thread,
    });

    expect(blockResult?.created).toBe(true);
    expect(blockResult?.block).toMatchObject({
      id: 'canvas-block-canvas-channel-sales-idea_validation-thread-thread-message-root',
      kind: 'evidence',
      sourceRefs: expect.arrayContaining([
        'thread:thread-message-root',
        'message:message-root',
        'message:message-reply',
      ]),
      title: '线程：预算委员会需要一页可转述 ROI 材料。',
    });
    expect(blockResult?.block.body).toContain(reply.content);
    expect(itemResult?.created).toBe(true);
    expect(itemResult?.item).toMatchObject({
      id: 'list-item-list-channel-sales-experiment_tracker-thread-thread-message-root',
      sourceRefs: expect.arrayContaining([
        'thread:thread-message-root',
        'message:message-root',
        'message:message-reply',
      ]),
      title: '线程：预算委员会需要一页可转述 ROI 材料。',
    });
  });

  it('creates manual custom lists and inline list items with default fields', () => {
    const now = '2026-06-06T10:00:00.000Z';
    const list = createManualChannelList({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now,
    });
    const item = createManualChannelListItem({
      actorId: 'member-sales-owner',
      existingItems: [
        {
          id: 'list-item-existing',
          channelId: 'channel-sales',
          createdAt: now,
          createdBy: 'member-sales-owner',
          fieldValues: {},
          linkedIdeaIds: [],
          linkedSignalIds: [],
          listId: list.id,
          order: 3,
          sourceRefs: [],
          status: 'open',
          title: '已有项目',
          updatedAt: now,
        },
      ],
      list,
      now,
    });

    expect(list).toMatchObject({
      id: 'list-channel-sales-custom-2026-06-06T10-00-00-000Z',
      channelId: 'channel-sales',
      createdBy: 'member-sales-owner',
      fields: [
        { id: 'name', label: '名称', type: 'text', required: true },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['todo', 'doing', 'done', 'blocked'] },
      ],
      kind: 'custom',
      sourceRefs: ['channel:channel-sales', 'manual:list-created'],
      status: 'active',
      title: '未命名表格',
    });
    expect(item).toMatchObject({
      id: 'list-item-list-channel-sales-custom-2026-06-06T10-00-00-000Z-manual-2026-06-06T10-00-00-000Z',
      fieldValues: {
        name: '无标题项目',
        owner: 'member-sales-owner',
        status: 'todo',
      },
      listId: list.id,
      order: 4,
      sourceRefs: ['channel:channel-sales', `list:${list.id}`, 'manual:list-inline-add'],
      status: 'open',
      title: '无标题项目',
    });
  });

  it('creates manual documents with a first editable block and inline blocks with next order', () => {
    const now = '2026-06-06T10:05:00.000Z';
    const created = createManualChannelCanvas({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now,
    });
    const followUpBlock = createManualChannelCanvasBlock({
      actorId: 'member-sales-owner',
      canvas: created.canvas,
      existingBlocks: [created.firstBlock],
      kind: 'decision',
      now: '2026-06-06T10:06:00.000Z',
      randomIdPart: 'rk12ab',
      temporalIdPart: 101,
      titleByKind: {
        assumption: '假设',
        attachment: '',
        decision: '决策',
        evidence: '证据',
        experiment: '实验',
        image: '',
        list_ref: '',
        note: '',
        package_ref: '',
      },
    });

    expect(created.canvas).toMatchObject({
      id: 'canvas-channel-sales-custom-2026-06-06T10-05-00-000Z',
      channelId: 'channel-sales',
      createdBy: 'member-sales-owner',
      purpose: 'custom',
      sourceRefs: ['channel:channel-sales', 'manual:document-created'],
      status: 'active',
      title: '未命名文档',
    });
    expect(created.firstBlock).toMatchObject({
      id: 'canvas-block-canvas-channel-sales-custom-2026-06-06T10-05-00-000Z-manual-1',
      body: '',
      kind: 'note',
      order: 1,
      sourceRefs: [
        'channel:channel-sales',
        'manual:document-created',
        'canvas:canvas-channel-sales-custom-2026-06-06T10-05-00-000Z',
        'manual:document-first-block',
      ],
      title: '',
    });
    expect(followUpBlock).toMatchObject({
      id: 'canvas-block-canvas-channel-sales-custom-2026-06-06T10-05-00-000Z-manual-2026-06-06T10-06-00-000Z-101-rk12ab',
      kind: 'decision',
      order: 2,
      sourceRefs: [
        'channel:channel-sales',
        'manual:document-created',
        'canvas:canvas-channel-sales-custom-2026-06-06T10-05-00-000Z',
        'manual:canvas-inline-add',
      ],
      title: '决策',
    });
  });

  it('copies a channel document with formatted title and block lineage refs', () => {
    const created = createManualChannelCanvas({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-06-06T10:05:00.000Z',
    });
    const copied = copyChannelCanvas({
      actorId: 'member-sales-owner',
      blocks: [
        created.firstBlock,
        {
          ...created.firstBlock,
          id: 'canvas-block-second',
          order: 2,
          title: '补充说明',
        },
      ] as ChannelCanvasBlock[],
      channelId: 'channel-sales',
      formatTitle: (title) => title.trim() || '未命名文档',
      now: '2026-06-06T10:10:00.000Z',
      sourceCanvas: created.canvas,
    });

    expect(copied.canvas).toMatchObject({
      id: 'canvas-channel-sales-copy-2026-06-06T10-10-00-000Z',
      createdAt: '2026-06-06T10:10:00.000Z',
      createdBy: 'member-sales-owner',
      sourceRefs: [
        'channel:channel-sales',
        'manual:document-created',
        `canvas:${created.canvas.id}`,
        'manual:document-copy',
      ],
      status: 'active',
      title: '未命名文档 副本',
    });
    expect(copied.blocks.map((block) => block.id)).toEqual([
      'canvas-block-canvas-channel-sales-copy-2026-06-06T10-10-00-000Z-copy-1',
      'canvas-block-canvas-channel-sales-copy-2026-06-06T10-10-00-000Z-copy-2',
    ]);
    expect(copied.blocks[0]?.sourceRefs).toContain(`canvas:${copied.canvas.id}`);
    expect(copied.blocks[0]?.sourceRefs).toContain('manual:document-copy');
  });

  it('reconciles list item field values when list fields are added or removed', () => {
    const previousFields = [
      { id: 'name', label: '名称', required: true, type: 'text' },
      { id: 'owner', label: '负责人', type: 'user' },
      { id: 'status', label: '状态', type: 'status' },
    ] as const;
    const nextFields = [
      { id: 'name', label: '名称', required: true, type: 'text' },
      { id: 'status', label: '状态', type: 'status' },
      { id: 'due', label: '截止日期', type: 'date' },
    ] as const;
    const changeSet = resolveChannelListFieldChangeSet({
      enabled: true,
      nextFields,
      previousFields,
    });
    const updatedItems = applyChannelListFieldChangeSet({
      changeSet,
      items: [
        {
          id: 'list-item-1',
          channelId: 'channel-sales',
          createdAt: '2026-06-06T10:00:00.000Z',
          createdBy: 'member-sales-owner',
          fieldValues: {
            name: '项目 A',
            owner: 'member-sales-owner',
            status: 'todo',
          },
          linkedIdeaIds: [],
          linkedSignalIds: [],
          listId: 'list-sales',
          order: 1,
          sourceRefs: [],
          status: 'open',
          title: '项目 A',
          updatedAt: '2026-06-06T10:00:00.000Z',
        },
        {
          id: 'list-item-other',
          channelId: 'channel-sales',
          createdAt: '2026-06-06T10:00:00.000Z',
          createdBy: 'member-sales-owner',
          fieldValues: {
            owner: 'member-sales-owner',
          },
          linkedIdeaIds: [],
          linkedSignalIds: [],
          listId: 'list-other',
          order: 1,
          sourceRefs: [],
          status: 'open',
          title: '其他列表项目',
          updatedAt: '2026-06-06T10:00:00.000Z',
        },
      ],
      listId: 'list-sales',
      now: '2026-06-06T10:30:00.000Z',
    });

    expect(changeSet).toEqual({
      addedFieldIds: ['due'],
      removedFieldIds: ['owner'],
    });
    expect(updatedItems).toEqual([
      expect.objectContaining({
        id: 'list-item-1',
        fieldValues: {
          due: null,
          name: '项目 A',
          status: 'todo',
        },
        updatedAt: '2026-06-06T10:30:00.000Z',
      }),
    ]);
  });

  it('builds a BRD-section-titled bridge block from an insight/idea/message source', () => {
    const canvas = buildBrdCanvasFixture();
    const block = buildBrdSectionBlockFromSource({
      actorId: 'member-owner',
      body: '门店销售反馈高价值车源响应慢，需要优先分配。',
      canvas,
      existingBlocks: [],
      now: '2026-06-24T09:00:00.000Z',
      sectionKey: 'marketOpportunity',
      sourceRef: 'idea:owned-cars-idea-1',
    });

    // Title is the exact fixed BRD section title so extraction folds it in verbatim.
    expect(block.title).toBe('市场机会');
    expect(block.body).toBe('门店销售反馈高价值车源响应慢，需要优先分配。');
    expect(block.canvasId).toBe(canvas.id);
    expect(block.channelId).toBe(canvas.channelId);
    expect(block.createdBy).toBe('member-owner');
    expect(block.order).toBe(1);
    expect(block.sourceRefs).toEqual(
      expect.arrayContaining([
        'idea:owned-cars-idea-1',
        `canvas:${canvas.id}`,
        'channel:channel-project-owned-cars',
        'brd-section:marketOpportunity',
      ]),
    );
  });

  it('uses an evidence kind for the assumption evidence section and note otherwise', () => {
    const canvas = buildBrdCanvasFixture();
    const evidenceBlock = buildBrdSectionBlockFromSource({
      actorId: 'member-owner',
      body: '数据分析、用户访谈和竞对调研都指向优先分配高价值车源。',
      canvas,
      existingBlocks: [],
      now: '2026-06-24T09:00:00.000Z',
      sectionKey: 'assumptionEvidence',
      sourceRef: 'insight:owned-cars-insight-1',
    });
    const noteBlock = buildBrdSectionBlockFromSource({
      actorId: 'member-owner',
      body: 'Q3 完成灰度上线，响应时长降低 30%。',
      canvas,
      existingBlocks: [],
      now: '2026-06-24T09:00:00.000Z',
      sectionKey: 'completionCriteria',
      sourceRef: 'message:owned-cars-2',
    });

    expect(evidenceBlock.title).toBe('核心假设证据');
    expect(evidenceBlock.kind).toBe('evidence');
    expect(noteBlock.kind).toBe('note');
  });

  it('appends after existing blocks on the same canvas', () => {
    const canvas = buildBrdCanvasFixture();
    const existingBlocks: ChannelCanvasBlock[] = [
      {
        id: 'canvas-block-seed-1',
        body: 'seed',
        canvasId: canvas.id,
        channelId: canvas.channelId,
        createdAt: '2026-06-24T08:30:00.000Z',
        createdBy: 'member-owner',
        kind: 'note',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 4,
        sourceRefs: [`canvas:${canvas.id}`],
        title: '范围与非范围',
        updatedAt: '2026-06-24T08:30:00.000Z',
      },
    ];
    const block = buildBrdSectionBlockFromSource({
      actorId: 'member-owner',
      body: '内容',
      canvas,
      existingBlocks,
      now: '2026-06-24T09:00:00.000Z',
      sectionKey: 'scope',
      sourceRef: 'message:owned-cars-3',
    });

    expect(block.order).toBe(5);
  });

  it('produces a block guaranteed to be picked up by BRD extraction', () => {
    const canvas = buildBrdCanvasFixture();
    const bridged = fixedProjectBrdSections.map((section, index) =>
      buildBrdSectionBlockFromSource({
        actorId: 'member-owner',
        body: `来自洞察的${section.title}内容`,
        canvas,
        existingBlocks: [],
        now: `2026-06-24T09:0${index}:00.000Z`,
        sectionKey: section.key,
        sourceRef: `insight:owned-cars-${section.key}`,
      }),
    );

    const brd = buildProjectBrdDocumentFromCanvas({
      blocks: bridged,
      canvas,
      projectTitle: '自营收车',
    });

    for (const section of fixedProjectBrdSections) {
      expect(brd.sections.find((candidate) => candidate.key === section.key)?.content).toContain(
        `来自洞察的${section.title}内容`,
      );
    }
  });
});
