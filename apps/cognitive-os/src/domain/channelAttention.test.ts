import { describe, expect, it } from 'vitest';
import { buildChannelAttentionRail } from './channelAttention';
import type { ActionItem, Channel, ChannelDiscussion, ChannelThread } from './types';
import type { UserChannelPreference } from './workspaceNavigation';

describe('buildChannelAttentionRail', () => {
  it('builds actor-scoped attention counts for channel collaboration work', () => {
    const channels: Channel[] = [
      {
        id: 'channel-sales',
        name: '中型客户转化',
        type: '议题型',
        status: 'Active',
        aiMode: '协作',
        members: 4,
        summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
      },
      {
        id: 'channel-support',
        name: '支持运营',
        type: '项目型',
        status: 'Active',
        aiMode: '响应',
        members: 3,
        summary: '沉淀支持运营中的重复问题和响应模板。',
      },
    ];
    const threads: ChannelThread[] = [
      {
        id: 'thread-roi',
        channelId: 'channel-sales',
        rootMessageId: 'message-1',
        participantIds: ['user-product', 'user-sales'],
        followerIds: ['user-product'],
        replyCount: 3,
        unreadByUserIds: ['user-product'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-28T01:00:00.000Z',
        updatedAt: '2026-05-28T01:20:00.000Z',
      },
      {
        id: 'thread-roi-followup',
        channelId: 'channel-sales',
        rootMessageId: 'message-2',
        participantIds: ['user-sales'],
        followerIds: ['user-sales'],
        replyCount: 1,
        unreadByUserIds: ['user-product'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-28T02:00:00.000Z',
        updatedAt: '2026-05-28T02:05:00.000Z',
      },
      {
        id: 'thread-support',
        channelId: 'channel-support',
        rootMessageId: 'message-3',
        participantIds: ['user-support'],
        followerIds: ['user-product'],
        replyCount: 2,
        unreadByUserIds: ['user-support'],
        status: 'archived',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-28T03:00:00.000Z',
        updatedAt: '2026-05-28T03:15:00.000Z',
      },
    ];
    const discussions: ChannelDiscussion[] = [
      {
        id: 'discussion-roi',
        parentChannelId: 'channel-sales',
        sourceRefs: ['thread-roi'],
        title: '预算审批材料口径',
        topic: 'ROI 证明材料',
        sensitivity: 'internal',
        participantIds: ['user-product', 'user-sales'],
        status: 'decision_pending',
        outcome: 'none',
        linkedSignalIds: [],
        linkedOpportunityIds: [],
        linkedIdeaIds: [],
        createdBy: 'user-sales',
        createdAt: '2026-05-28T01:30:00.000Z',
      },
      {
        id: 'discussion-support',
        parentChannelId: 'channel-support',
        sourceRefs: ['thread-support'],
        title: '支持响应模板',
        topic: '支持运营',
        sensitivity: 'internal',
        participantIds: ['user-support'],
        status: 'decision_pending',
        outcome: 'none',
        linkedSignalIds: [],
        linkedOpportunityIds: [],
        linkedIdeaIds: [],
        createdBy: 'user-support',
        createdAt: '2026-05-28T03:30:00.000Z',
      },
    ];
    const actions: ActionItem[] = [
      {
        id: 'action-review',
        title: '确认 ROI 材料调研任务',
        riskLevel: 'L1',
        priority: 'P1',
        status: 'NeedsHuman',
      },
      {
        id: 'action-running',
        title: '汇总支持反馈',
        riskLevel: 'L0',
        priority: 'P3',
        status: 'Running',
      },
    ];
    const preferences: Record<string, UserChannelPreference> = {
      'channel-sales': {
        channelId: 'channel-sales',
        isJoined: true,
        isFollowed: true,
        isPinned: true,
      },
      'channel-support': {
        channelId: 'channel-support',
        isJoined: true,
        isFollowed: false,
        isPinned: false,
      },
    };

    expect(
      buildChannelAttentionRail({
        channels,
        preferences,
        threads,
        discussions,
        actions,
        actorId: 'user-product',
      }),
    ).toEqual([
      expect.objectContaining({ key: 'unread', label: '我的未读', count: 1 }),
      expect.objectContaining({ key: 'followed_threads', label: '我关注的线程', count: 1 }),
      expect.objectContaining({ key: 'pending', label: '待我处理', count: 2 }),
      expect.objectContaining({ key: 'favorites', label: '收藏', count: 1 }),
    ]);
  });
});
