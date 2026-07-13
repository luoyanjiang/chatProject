import { describe, expect, it } from 'vitest';

import { applyRealtimeMessageEvent } from './realtimeMessages';
import type { ChannelMessage } from './types';

const msg = (id: string, content = id): ChannelMessage =>
  ({ id, channelId: 'c1', content } as ChannelMessage);

describe('applyRealtimeMessageEvent', () => {
  it('新消息追加到末尾', () => {
    const next = applyRealtimeMessageEvent([msg('a')], { type: 'channel-message', payload: msg('b') });
    expect(next.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('对已存在 id 的消息就地替换（幂等，不重复）——覆盖本地乐观态去重', () => {
    const next = applyRealtimeMessageEvent(
      [msg('a', '旧'), msg('b')],
      { type: 'channel-message', payload: msg('a', '新') },
    );
    expect(next.map((m) => m.id)).toEqual(['a', 'b']);
    expect(next[0].content).toBe('新');
  });

  it('编辑事件就地替换、保留位置', () => {
    const next = applyRealtimeMessageEvent(
      [msg('a'), msg('b', '原文')],
      { type: 'channel-message-updated', payload: msg('b', '改后') },
    );
    expect(next.map((m) => m.id)).toEqual(['a', 'b']);
    expect(next[1].content).toBe('改后');
  });

  it('反应事件替换消息（带最新 reactionSummary）', () => {
    const withReaction = { ...msg('a'), reactionSummary: [{ key: 'ok' }] } as unknown as ChannelMessage;
    const next = applyRealtimeMessageEvent([msg('a')], {
      type: 'channel-message-reaction',
      payload: withReaction,
    });
    expect((next[0] as unknown as { reactionSummary: unknown[] }).reactionSummary).toHaveLength(1);
  });

  it('删除事件按 id 移除', () => {
    const next = applyRealtimeMessageEvent(
      [msg('a'), msg('b'), msg('c')],
      { type: 'channel-message-deleted', payload: { id: 'b' } },
    );
    expect(next.map((m) => m.id)).toEqual(['a', 'c']);
  });

  it('删除不存在的 id 返回原数组引用（无变更）', () => {
    const before = [msg('a')];
    const next = applyRealtimeMessageEvent(before, { type: 'channel-message-deleted', payload: { id: 'zzz' } });
    expect(next).toBe(before);
  });

  it('缺 id 的载荷被安全忽略', () => {
    const before = [msg('a')];
    expect(applyRealtimeMessageEvent(before, { type: 'channel-message', payload: {} as ChannelMessage })).toBe(before);
    expect(applyRealtimeMessageEvent(before, { type: 'channel-message-deleted', payload: {} as { id: string } })).toBe(before);
  });
});
