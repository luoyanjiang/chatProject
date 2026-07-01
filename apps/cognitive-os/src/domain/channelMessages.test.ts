import { describe, expect, it } from 'vitest';
import { buildChannelMessageSingleSelectPoll, createBackendChannelMessage, voteChannelMessagePoll } from './channelMessages';
import type { Channel, ChannelMember, ChannelMessage } from './types';

const channel: Channel = {
  id: 'channel-sales',
  name: 'B2C',
  type: '领域型',
  status: 'Active',
  aiMode: '协作',
  members: 3,
  summary: 'B2C 频道。',
};

const actor: ChannelMember = {
  id: 'member-sales-owner',
  channelId: channel.id,
  name: '销售负责人',
  kind: 'human',
  role: '频道创建者',
  presence: 'online',
  isAdmin: true,
};

const quotedMessage: ChannelMessage = {
  id: 'message-channel-sales-1',
  channelId: channel.id,
  authorId: 'member-product',
  authorKind: 'human',
  authorName: '产品经理',
  authorRole: '产品',
  content: '客户内部审批卡在预算委员会，需要一页能被 champion 转述的 ROI 材料。',
  createdAt: '2026-05-24T08:00:00.000Z',
  kind: 'message',
};

describe('channel messages', () => {
  it('stores reply context when a channel message quotes an earlier message', () => {
    const result = createBackendChannelMessage({
      actor,
      channel,
      content: '我同意，先把预算委员会常问问题拆成实验。',
      now: '2026-05-24T08:05:00.000Z',
      replyToMessage: quotedMessage,
    });

    expect(result.message).toMatchObject({
      replyToAuthorName: '产品经理',
      replyToContentPreview: '客户内部审批卡在预算委员会，需要一页能被 champion 转述的 ROI 材料。',
      replyToMessageId: 'message-channel-sales-1',
    });
    expect(result.auditEvent.summary).toContain('引用 产品经理 的消息');
  });

  it('stores shared post context as a structured channel message', () => {
    const result = createBackendChannelMessage({
      actor,
      channel,
      content: '这篇复盘里提到 champion 转述材料的模板，值得纳入 Daily Diff。',
      now: '2026-05-24T08:10:00.000Z',
      sharedPost: {
        title: '预算委员会 ROI 证明复盘',
        url: 'https://example.com/roi-review',
        sourceLabel: '客户社区',
      },
    });

    expect(result.message).toMatchObject({
      content: '这篇复盘里提到 champion 转述材料的模板，值得纳入 Daily Diff。',
      kind: 'shared_post',
      sharedPost: {
        sourceLabel: '客户社区',
        title: '预算委员会 ROI 证明复盘',
        url: 'https://example.com/roi-review',
      },
    });
    expect(result.auditEvent.summary).toContain('分享帖子「预算委员会 ROI 证明复盘」');
  });

  it('keeps poll voting single-select while accumulating option counts', () => {
    const poll = buildChannelMessageSingleSelectPoll({
      id: 'poll-project-review-owned-cars',
      options: ['通过', '有条件通过', '退回修改', '不通过'],
      title: '立项评审投票',
    });
    const message: ChannelMessage = {
      id: 'message-project-review',
      authorId: actor.id,
      authorKind: 'human',
      authorName: actor.name,
      authorRole: actor.role,
      channelId: channel.id,
      content: '立项评审：自营收车',
      createdAt: '2026-05-24T09:00:00.000Z',
      kind: 'message',
      poll,
    };

    const firstVote = voteChannelMessagePoll({
      actorId: 'member-pmo',
      message,
      optionId: 'poll-project-review-owned-cars-option-approve',
    });
    const changedVote = voteChannelMessagePoll({
      actorId: 'member-pmo',
      message: firstVote.message,
      optionId: 'poll-project-review-owned-cars-option-revise',
    });

    expect(firstVote.message.poll?.options.find((option) => option.id.endsWith('approve'))?.voterIds).toEqual([
      'member-pmo',
    ]);
    expect(changedVote.message.poll?.options.find((option) => option.id.endsWith('approve'))?.voterIds).toEqual([]);
    expect(changedVote.message.poll?.options.find((option) => option.id.endsWith('revise'))?.voterIds).toEqual([
      'member-pmo',
    ]);
  });
});
