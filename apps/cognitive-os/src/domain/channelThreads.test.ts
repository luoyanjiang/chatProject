import { describe, expect, it } from 'vitest';
import type { ChannelMessage } from './types';
import {
  buildChannelThread,
  followChannelThread,
  markChannelThreadRead,
  resolveChannelThread,
  unfollowChannelThread,
} from './channelThreads';

const rootMessage: ChannelMessage = {
  id: 'message-root',
  channelId: 'channel-sales',
  authorId: 'user-product',
  authorName: '产品经理',
  authorKind: 'human',
  authorRole: '产品',
  content: '客户希望 ROI 材料能被 champion 转发给预算委员会。',
  createdAt: '2026-05-28T01:00:00.000Z',
  kind: 'message',
};

describe('channel thread domain', () => {
  it('creates a deterministic thread from a root message', () => {
    const thread = buildChannelThread({
      actorId: 'user-product',
      now: '2026-05-28T01:05:00.000Z',
      rootMessage,
    });

    expect(thread).toMatchObject({
      id: 'thread-message-root',
      channelId: 'channel-sales',
      rootMessageId: 'message-root',
      participantIds: ['user-product'],
      followerIds: ['user-product'],
      replyCount: 0,
      status: 'active',
    });
  });

  it('follows and resolves a thread without dropping existing followers', () => {
    const thread = buildChannelThread({
      actorId: 'user-product',
      now: '2026-05-28T01:05:00.000Z',
      rootMessage,
    });

    const followed = followChannelThread(thread, 'user-sales', '2026-05-28T01:06:00.000Z');
    const resolved = resolveChannelThread(followed, '2026-05-28T01:07:00.000Z');

    expect(followed.followerIds).toEqual(['user-product', 'user-sales']);
    expect(resolved.status).toBe('resolved');
    expect(resolved.updatedAt).toBe('2026-05-28T01:07:00.000Z');
  });

  it('unfollows a thread without changing other followers', () => {
    const thread = buildChannelThread({
      actorId: 'user-product',
      now: '2026-05-28T01:05:00.000Z',
      rootMessage,
    });

    const followed = followChannelThread(thread, 'user-sales', '2026-05-28T01:06:00.000Z');
    const unfollowed = unfollowChannelThread(followed, 'user-product', '2026-05-28T01:07:00.000Z');

    expect(unfollowed.followerIds).toEqual(['user-sales']);
    expect(unfollowed.updatedAt).toBe('2026-05-28T01:07:00.000Z');
  });

  it('records a durable per-user read receipt when marking a thread read', () => {
    const thread = {
      ...buildChannelThread({
        actorId: 'user-product',
        now: '2026-05-28T01:05:00.000Z',
        rootMessage,
      }),
      unreadByUserIds: ['user-product', 'user-sales'],
    };

    const readThread = markChannelThreadRead(thread, 'user-product', '2026-05-28T01:08:00.000Z');

    expect(readThread.unreadByUserIds).toEqual(['user-sales']);
    expect(readThread.readReceiptsByUserId?.['user-product']).toEqual({
      actorId: 'user-product',
      readAt: '2026-05-28T01:08:00.000Z',
      threadId: 'thread-message-root',
    });
  });

  it('builds an AI-style thread summary with source message citations', async () => {
    const threadModule = await import('./channelThreads') as typeof import('./channelThreads') & {
      buildChannelThreadSummary?: (input: {
        replies: ChannelMessage[];
        rootMessage: ChannelMessage;
      }) => {
        citations: Array<{
          authorName: string;
          classification: 'directly_sourced';
          excerpt: string;
          sourceRef: string;
        }>;
        directSummary: string;
        inference: string;
      };
    };
    expect(threadModule.buildChannelThreadSummary).toBeTypeOf('function');

    const reply: ChannelMessage = {
      id: 'message-thread-reply',
      channelId: 'channel-sales',
      authorId: 'user-sales',
      authorName: '销售负责人',
      authorKind: 'human',
      authorRole: '销售',
      content: '客户成功补充：champion 需要一页能复述的 ROI 材料。',
      createdAt: '2026-05-28T01:06:00.000Z',
      kind: 'message',
      replyToMessageId: rootMessage.id,
    };

    const summary = threadModule.buildChannelThreadSummary?.({
      rootMessage,
      replies: [reply],
    });

    expect(summary?.directSummary).toContain('2 条可见消息');
    expect(summary?.inference).toContain('ROI 材料');
    expect(summary?.citations).toEqual([
      {
        authorName: rootMessage.authorName,
        classification: 'directly_sourced',
        sourceRef: 'message:message-root',
        excerpt: rootMessage.content,
      },
      {
        authorName: reply.authorName,
        classification: 'directly_sourced',
        sourceRef: 'message:message-thread-reply',
        excerpt: reply.content,
      },
    ]);
  });

  it('builds thread source refs from the thread root and visible replies', async () => {
    const threadModule = await import('./channelThreads') as typeof import('./channelThreads') & {
      buildChannelThreadSourceRefs?: (input: {
        replies: ChannelMessage[];
        rootMessage: ChannelMessage;
        thread: { id: string };
      }) => string[];
    };
    expect(threadModule.buildChannelThreadSourceRefs).toBeTypeOf('function');

    const reply: ChannelMessage = {
      id: 'message-thread-reply',
      channelId: 'channel-sales',
      authorId: 'user-sales',
      authorName: '销售负责人',
      authorKind: 'human',
      authorRole: '销售',
      content: '客户成功补充：champion 需要一页能复述的 ROI 材料。',
      createdAt: '2026-05-28T01:06:00.000Z',
      kind: 'message',
      replyToMessageId: rootMessage.id,
    };

    expect(
      threadModule.buildChannelThreadSourceRefs?.({
        replies: [reply, reply],
        rootMessage,
        thread: { id: 'thread-message-root' },
      }),
    ).toEqual(['thread:thread-message-root', 'message:message-root', 'message:message-thread-reply']);
  });
});
