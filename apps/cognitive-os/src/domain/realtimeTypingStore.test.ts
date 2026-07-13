import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyRealtimeTypingEvent,
  clearRealtimeTyping,
  getRealtimeTypingState,
  selectTypingUsers,
  subscribeRealtimeTyping,
  sweepExpiredTyping,
} from './realtimeTypingStore';

afterEach(() => {
  clearRealtimeTyping();
});

describe('applyRealtimeTypingEvent', () => {
  it('记录输入中的用户（带过期时间）并通知', () => {
    const listener = vi.fn();
    subscribeRealtimeTyping(listener);

    const changed = applyRealtimeTypingEvent(
      { channelId: 'c1', payload: { userId: 'u1', userName: '阿珍', isTyping: true } },
      1_000,
      6_000,
    );
    expect(changed).toBe(true);
    expect(selectTypingUsers(getRealtimeTypingState(), 'c1')).toEqual([{ userId: 'u1', userName: '阿珍' }]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('isTyping:false 移除用户；不存在时不通知', () => {
    applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'u1', isTyping: true } }, 1_000);
    const listener = vi.fn();
    subscribeRealtimeTyping(listener);

    expect(
      applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'u1', isTyping: false } }, 1_100),
    ).toBe(true);
    expect(selectTypingUsers(getRealtimeTypingState(), 'c1')).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);

    // 再次停止不存在的用户 → 无变化、不通知。
    expect(
      applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'ghost', isTyping: false } }, 1_200),
    ).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('缺 channelId / userId 的事件被忽略', () => {
    expect(applyRealtimeTypingEvent({ payload: { userId: 'u1' } }, 1_000)).toBe(false);
    expect(applyRealtimeTypingEvent({ channelId: 'c1', payload: {} }, 1_000)).toBe(false);
  });
});

describe('sweepExpiredTyping', () => {
  it('移除过期条目并通知；无过期则静默', () => {
    applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'u1', isTyping: true } }, 1_000, 6_000);
    const listener = vi.fn();
    subscribeRealtimeTyping(listener);

    // 未到期。
    expect(sweepExpiredTyping(5_000)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(0);

    // 过期 → 清掉，频道随之从 state 移除。
    expect(sweepExpiredTyping(7_001)).toBe(true);
    expect(getRealtimeTypingState()).toEqual({});
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('selectTypingUsers', () => {
  it('可排除自己', () => {
    applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'me', isTyping: true } }, 1_000);
    applyRealtimeTypingEvent({ channelId: 'c1', payload: { userId: 'u2', userName: '同事', isTyping: true } }, 1_000);
    expect(selectTypingUsers(getRealtimeTypingState(), 'c1', 'me')).toEqual([{ userId: 'u2', userName: '同事' }]);
  });
});
