import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  clearRealtimePresence,
  getRealtimePresence,
  getRealtimePresenceStatus,
  reducePresenceSnapshot,
  setRealtimePresenceSnapshot,
  subscribeRealtimePresence,
} from './realtimePresenceStore';

afterEach(() => {
  clearRealtimePresence();
});

describe('reducePresenceSnapshot', () => {
  it('把快照条目归并成 userId→status，非 away 归为 online', () => {
    expect(
      reducePresenceSnapshot([
        { userId: 'a', status: 'online' },
        { userId: 'b', status: 'away' },
        { userId: 'c', status: 'weird' },
      ]),
    ).toEqual({ a: 'online', b: 'away', c: 'online' });
  });

  it('跳过缺 userId 的条目', () => {
    expect(reducePresenceSnapshot([{ status: 'online' }, { userId: '', status: 'online' }])).toEqual({});
  });
});

describe('presence store 订阅', () => {
  it('setSnapshot 整体替换并通知订阅者', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeRealtimePresence(listener);

    setRealtimePresenceSnapshot([{ userId: 'a', status: 'online' }]);
    expect(getRealtimePresenceStatus('a')).toBe('online');
    expect(listener).toHaveBeenCalledTimes(1);

    // 新快照不含 a → a 被移除（整体替换语义）。
    setRealtimePresenceSnapshot([{ userId: 'b', status: 'away' }]);
    expect(getRealtimePresenceStatus('a')).toBeUndefined();
    expect(getRealtimePresenceStatus('b')).toBe('away');
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    setRealtimePresenceSnapshot([{ userId: 'c', status: 'online' }]);
    expect(listener).toHaveBeenCalledTimes(2); // 已退订
  });

  it('clear 清空并通知；空态再 clear 不重复通知', () => {
    const listener = vi.fn();
    subscribeRealtimePresence(listener);
    setRealtimePresenceSnapshot([{ userId: 'a', status: 'online' }]);
    listener.mockClear();

    clearRealtimePresence();
    expect(getRealtimePresence()).toEqual({});
    expect(listener).toHaveBeenCalledTimes(1);

    clearRealtimePresence();
    expect(listener).toHaveBeenCalledTimes(1); // 已空，不再通知
  });
});
