import { describe, expect, it } from 'vitest';

import {
  applyRealtimeDirectMessageEvent,
  coerceDirectMessageRecord,
} from './realtimeDirectMessages';
import type { DirectMessageRecord } from './directMessageConversations';

const base: DirectMessageRecord = {
  id: 'dm-1',
  conversationId: 'dm-human-sales',
  channelId: 'channel-sales',
  authorKind: 'human',
  authorName: '销售负责人',
  authorRole: '频道成员',
  content: '你好',
  createdAt: '2026-07-13T00:00:00.000Z',
};

describe('coerceDirectMessageRecord', () => {
  it('规整合法载荷', () => {
    expect(coerceDirectMessageRecord({ ...base })).toEqual(base);
  });
  it('关键字段缺失返回 null', () => {
    expect(coerceDirectMessageRecord({ id: 'x' })).toBeNull();
    expect(coerceDirectMessageRecord({ ...base, content: 123 as unknown as string })).toBeNull();
  });
  it('作者字段缺省有兜底', () => {
    const record = coerceDirectMessageRecord({
      id: 'dm-2',
      conversationId: 'c',
      channelId: 'ch',
      content: 'hi',
      createdAt: 't',
    });
    expect(record).toMatchObject({ authorKind: 'human', authorName: '成员', authorRole: '频道成员' });
  });
});

describe('applyRealtimeDirectMessageEvent', () => {
  it('新记录按 id 追加', () => {
    const next = applyRealtimeDirectMessageEvent([], { ...base });
    expect(next).toHaveLength(1);
    expect(next[0]).toEqual(base);
  });

  it('同 id 同内容幂等（回环不重复、保持引用）', () => {
    const initial = [base];
    const next = applyRealtimeDirectMessageEvent(initial, { ...base });
    expect(next).toBe(initial);
  });

  it('同 id 内容变化则替换', () => {
    const next = applyRealtimeDirectMessageEvent([base], { ...base, content: '改了' });
    expect(next).not.toBe([base]);
    expect(next[0].content).toBe('改了');
    expect(next).toHaveLength(1);
  });

  it('畸形载荷原样返回', () => {
    const initial = [base];
    expect(applyRealtimeDirectMessageEvent(initial, { id: 'only-id' })).toBe(initial);
  });
});
