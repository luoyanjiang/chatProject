import { describe, expect, it } from 'vitest';
import {
  createChannelCanvasDocumentDiscussionActionProposals,
  getChannelCanvasComments,
  getChannelCanvasDocumentDiscussionMessages,
  getChannelCanvasDocumentDiscussionParticipants,
  updateChannelCanvasComments,
  type ChannelCanvasComment,
} from './channelCanvasDiscussionModel';

describe('channel canvas discussion model', () => {
  it('reads comments from the dedicated canvas field', () => {
    const comments: ChannelCanvasComment[] = [
      {
        anchorText: '目标用户',
        blockId: 'block-1',
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        replies: [],
        status: 'open',
        scope: 'annotation',
        text: '这里需要补证据',
      },
    ];

    expect(getChannelCanvasComments({ comments })).toEqual(comments);
    expect(getChannelCanvasComments({ comments: undefined })).toEqual([]);
    expect(getChannelCanvasComments(undefined)).toEqual([]);
  });

  it('updates a comment thread without touching other comments', () => {
    const comments: ChannelCanvasComment[] = [
      {
        createdAt: '2026-05-23T08:00:00.000Z',
        id: 'comment-other',
        replies: [],
        status: 'open',
        scope: 'document',
        text: '另一条评论',
      },
      {
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        replies: [],
        status: 'open',
        scope: 'document',
        text: '需要确认这个判断',
      },
    ];

    const update = updateChannelCanvasComments(comments, 'comment-1', (comment) => ({
      ...comment,
      replies: [
        ...(comment.replies ?? []),
        {
          authorLabel: '你',
          createdAt: '2026-05-23T09:05:00.000Z',
          id: 'reply-1',
          text: '我补了依据',
        },
      ],
      resolvedAt: '2026-05-23T09:06:00.000Z',
      status: 'resolved',
    }));

    expect(update.didUpdate).toBe(true);
    expect(update.comments[0]).toBe(comments[0]);
    expect(update.comments[1]).toEqual({
      createdAt: '2026-05-23T09:00:00.000Z',
      id: 'comment-1',
      replies: [
        {
          authorLabel: '你',
          createdAt: '2026-05-23T09:05:00.000Z',
          id: 'reply-1',
          text: '我补了依据',
        },
      ],
      resolvedAt: '2026-05-23T09:06:00.000Z',
      status: 'resolved',
      scope: 'document',
      text: '需要确认这个判断',
    });
    expect(updateChannelCanvasComments(comments, 'comment-missing', (comment) => comment).didUpdate).toBe(false);
  });

  it('reads discussion messages from the dedicated canvas field', () => {
    const messages = [
      {
        actionProposals: createChannelCanvasDocumentDiscussionActionProposals('产品经理 Agent'),
        authorLabel: '产品经理 Agent',
        authorType: 'agent' as const,
        bodyToAppend: '<p>补充内容</p>',
        id: 'message-1',
        text: '建议补全机会描述',
        titleToAppend: 'Agent 产出',
      },
    ];

    expect(getChannelCanvasDocumentDiscussionMessages({ discussionMessages: messages })).toEqual(messages);
    expect(getChannelCanvasDocumentDiscussionMessages({ discussionMessages: undefined })).toEqual([]);
    expect(getChannelCanvasDocumentDiscussionMessages(undefined)).toEqual([]);
    expect(messages[0].actionProposals?.[0]).toEqual({
      description: '把 产品经理 Agent 的建议转成当前频道 List 里的后续动作。',
      id: 'action-create-list-item',
      kind: 'create_list_item',
      label: '创建 List item',
      status: 'pending',
      targetSystem: 'SignalHub',
    });
  });

  it('reads discussion participants with an empty fallback', () => {
    const participants = {
      managedAgentIds: ['agent-1'],
      memberIds: ['member-1'],
      roleKeys: ['product_manager' as const],
    };

    expect(getChannelCanvasDocumentDiscussionParticipants({ discussionParticipants: participants })).toEqual(
      participants,
    );
    expect(getChannelCanvasDocumentDiscussionParticipants({ discussionParticipants: undefined })).toEqual({
      managedAgentIds: [],
      memberIds: [],
      roleKeys: [],
    });
    expect(getChannelCanvasDocumentDiscussionParticipants(undefined)).toEqual({
      managedAgentIds: [],
      memberIds: [],
      roleKeys: [],
    });
  });
});
