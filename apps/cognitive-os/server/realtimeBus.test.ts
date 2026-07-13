import { describe, expect, it, vi } from 'vitest';

import { createInProcessRealtimeBus, type RealtimeEvent } from './realtimeBus';

const event = (workspaceId: string, overrides: Partial<RealtimeEvent> = {}): RealtimeEvent => ({
  type: 'channel-message',
  workspaceId,
  channelId: 'c1',
  payload: { id: 'm1' },
  emittedAt: '2026-07-12T00:00:00.000Z',
  ...overrides,
});

describe('createInProcessRealtimeBus', () => {
  it('把事件扇出给同一 workspace 的所有订阅者', () => {
    const bus = createInProcessRealtimeBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.subscribe('ws1', a);
    bus.subscribe('ws1', b);

    const e = event('ws1');
    bus.publish(e);

    expect(a).toHaveBeenCalledTimes(1);
    expect(a).toHaveBeenCalledWith(e);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('按 workspace 隔离——不给其他工作区的订阅者投递', () => {
    const bus = createInProcessRealtimeBus();
    const ws1 = vi.fn();
    const ws2 = vi.fn();
    bus.subscribe('ws1', ws1);
    bus.subscribe('ws2', ws2);

    bus.publish(event('ws1'));

    expect(ws1).toHaveBeenCalledTimes(1);
    expect(ws2).not.toHaveBeenCalled();
  });

  it('取消订阅后不再收到事件，并清理计数', () => {
    const bus = createInProcessRealtimeBus();
    const sub = vi.fn();
    const unsubscribe = bus.subscribe('ws1', sub);
    expect(bus.subscriberCount('ws1')).toBe(1);

    unsubscribe();
    expect(bus.subscriberCount('ws1')).toBe(0);

    bus.publish(event('ws1'));
    expect(sub).not.toHaveBeenCalled();
  });

  it('重复取消订阅是幂等的', () => {
    const bus = createInProcessRealtimeBus();
    const unsubscribe = bus.subscribe('ws1', vi.fn());
    unsubscribe();
    expect(() => unsubscribe()).not.toThrow();
    expect(bus.subscriberCount('ws1')).toBe(0);
  });

  it('一个订阅者抛错不影响其他订阅者', () => {
    const bus = createInProcessRealtimeBus();
    const throwing = vi.fn(() => {
      throw new Error('subscriber boom');
    });
    const healthy = vi.fn();
    bus.subscribe('ws1', throwing);
    bus.subscribe('ws1', healthy);

    expect(() => bus.publish(event('ws1'))).not.toThrow();
    expect(healthy).toHaveBeenCalledTimes(1);
  });

  it('无订阅者时 publish 是安全的空操作', () => {
    const bus = createInProcessRealtimeBus();
    expect(() => bus.publish(event('empty'))).not.toThrow();
    expect(bus.subscriberCount('empty')).toBe(0);
  });
});
