import { describe, expect, it } from 'vitest';
import {
  createChannelCanvasBlockFromDiscussion,
  createChannelListItemFromMessage,
  materializeChannelWorkArtifactsForTemplate,
} from './channelWorkArtifacts';
import type { ChannelDiscussion, ChannelMessage } from './types';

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
        title: '机会发现画布',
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
      title: 'Idea 验证画布',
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
});
