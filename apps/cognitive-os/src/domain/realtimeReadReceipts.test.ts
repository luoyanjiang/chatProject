import { describe, expect, it } from 'vitest';

import { applyRealtimeReadReceiptEvent, selectThreadReadByUserIds } from './realtimeReadReceipts';
import type { ChannelThread } from './types';

function makeThread(overrides: Partial<ChannelThread> = {}): ChannelThread {
  return {
    id: 't1',
    channelId: 'c1',
    rootMessageId: 'm1',
    participantIds: ['u1', 'u2'],
    followerIds: [],
    replyCount: 0,
    unreadByUserIds: ['u2'],
    linkedSignalIds: [],
    linkedIdeaIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    status: 'active',
    ...overrides,
  };
}

describe('applyRealtimeReadReceiptEvent', () => {
  it('把已读回执合并进对应线程并移出未读名单', () => {
    const threads = [makeThread()];
    const next = applyRealtimeReadReceiptEvent(threads, {
      threadId: 't1',
      channelId: 'c1',
      userId: 'u2',
      readAt: '2026-01-02T00:00:00.000Z',
    });
    expect(next).not.toBe(threads);
    expect(next[0].unreadByUserIds).toEqual([]);
    expect(next[0].readReceiptsByUserId?.u2).toMatchObject({
      actorId: 'u2',
      readAt: '2026-01-02T00:00:00.000Z',
      threadId: 't1',
    });
  });

  it('幂等：同一 (threadId,userId,readAt) 重复到达保持原引用', () => {
    const first = applyRealtimeReadReceiptEvent([makeThread()], {
      threadId: 't1',
      userId: 'u2',
      readAt: '2026-01-02T00:00:00.000Z',
    });
    const second = applyRealtimeReadReceiptEvent(first, {
      threadId: 't1',
      userId: 'u2',
      readAt: '2026-01-02T00:00:00.000Z',
    });
    expect(second).toBe(first);
  });

  it('线程不存在或字段缺失时原样返回', () => {
    const threads = [makeThread()];
    expect(applyRealtimeReadReceiptEvent(threads, { threadId: 'ghost', userId: 'u2', readAt: 'x' })).toBe(threads);
    expect(applyRealtimeReadReceiptEvent(threads, { threadId: 't1', userId: 'u2' })).toBe(threads);
  });
});

describe('selectThreadReadByUserIds', () => {
  it('按已读时间升序返回已读者（排除自己）', () => {
    const thread = makeThread({
      readReceiptsByUserId: {
        u3: { actorId: 'u3', readAt: '2026-01-03T00:00:00.000Z', threadId: 't1' },
        me: { actorId: 'me', readAt: '2026-01-01T00:00:00.000Z', threadId: 't1' },
        u2: { actorId: 'u2', readAt: '2026-01-02T00:00:00.000Z', threadId: 't1' },
      },
    });
    expect(selectThreadReadByUserIds(thread, 'me')).toEqual(['u2', 'u3']);
  });

  it('无回执时返回空', () => {
    expect(selectThreadReadByUserIds(makeThread({ readReceiptsByUserId: undefined }))).toEqual([]);
    expect(selectThreadReadByUserIds(undefined)).toEqual([]);
  });
});
