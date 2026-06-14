import { describe, expect, it } from 'vitest';
import { buildChannelThreadReadReceiptEvents } from './readReceiptEvents';
import type { AuditEvent, ChannelThread } from './types';

describe('channel thread read receipt events', () => {
  it('projects channel-scoped read audit events into realtime-ready receipt events', () => {
    const thread: ChannelThread = {
      id: 'thread-sales',
      channelId: 'channel-sales',
      rootMessageId: 'message-sales-1',
      participantIds: ['member-sales-owner'],
      followerIds: [],
      replyCount: 1,
      readReceiptsByUserId: {
        'member-sales-owner': {
          actorId: 'member-sales-owner',
          readAt: '2026-06-14T10:00:00.000Z',
          threadId: 'thread-sales',
        },
        'member-sales-ops': {
          actorId: 'member-sales-ops',
          readAt: '2026-06-14T09:30:00.000Z',
          threadId: 'thread-sales',
        },
      },
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-06-14T09:00:00.000Z',
      updatedAt: '2026-06-14T10:00:00.000Z',
    };
    const otherChannelThread: ChannelThread = {
      ...thread,
      id: 'thread-product',
      channelId: 'channel-product',
      rootMessageId: 'message-product-1',
    };
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-product-read',
        action: 'channel.thread_read',
        actor: '产品负责人',
        targetId: 'thread-product',
        targetType: 'ChannelThread',
        summary: '产品负责人已读产品频道线程',
        createdAt: '2026-06-14T10:05:00.000Z',
        metadata: {
          sourceRefs: ['channel:channel-product', 'channel-thread:thread-product', 'channel-member:member-product'],
        },
      },
      {
        id: 'audit-sales-read',
        action: 'channel.thread_read',
        actor: '销售负责人',
        targetId: 'thread-sales',
        targetType: 'ChannelThread',
        summary: '销售负责人已读销售频道线程',
        createdAt: '2026-06-14T10:00:00.000Z',
        metadata: {
          sourceRefs: ['channel:channel-sales', 'channel-thread:thread-sales', 'channel-member:member-sales-owner'],
        },
      },
      {
        id: 'audit-thread-follow',
        action: 'channel.thread_followed',
        actor: '销售负责人',
        targetId: 'thread-sales',
        targetType: 'ChannelThread',
        summary: '销售负责人关注了销售频道线程',
        createdAt: '2026-06-14T09:50:00.000Z',
        metadata: {
          sourceRefs: ['channel:channel-sales', 'channel-thread:thread-sales', 'channel-member:member-sales-owner'],
        },
      },
      {
        id: 'audit-sales-read-old',
        action: 'channel.thread_read',
        actor: '销售运营',
        targetId: 'thread-sales',
        targetType: 'ChannelThread',
        summary: '销售运营已读销售频道线程',
        createdAt: '2026-06-14T09:30:00.000Z',
        metadata: {
          sourceRefs: ['channel:channel-sales', 'channel-thread:thread-sales', 'channel-member:member-sales-ops'],
        },
      },
    ];

    const events = buildChannelThreadReadReceiptEvents({
      auditEvents,
      channelId: 'channel-sales',
      limit: 1,
      since: '2026-06-14T09:45:00.000Z',
      threads: [thread, otherChannelThread],
    });

    expect(events).toEqual([
      {
        id: 'read-receipt:audit-sales-read',
        actorId: 'member-sales-owner',
        actorName: '销售负责人',
        auditEventId: 'audit-sales-read',
        channelId: 'channel-sales',
        readAt: '2026-06-14T10:00:00.000Z',
        sourceRefs: ['channel:channel-sales', 'channel-thread:thread-sales', 'channel-member:member-sales-owner'],
        threadId: 'thread-sales',
      },
    ]);
  });
});
