import { describe, expect, it } from 'vitest';
import {
  createChannelListItemFromMessage,
  materializeChannelWorkArtifactsForTemplate,
} from './channelWorkArtifacts';
import type { ChannelMessage } from './types';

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
});
