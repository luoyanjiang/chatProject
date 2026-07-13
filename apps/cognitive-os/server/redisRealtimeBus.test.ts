import { describe, expect, it, vi } from 'vitest';

import { createRedisRealtimeBus, resolveRealtimeBus } from './redisRealtimeBus';
import type { RealtimeEvent } from './realtimeBus';

// 假 Redis pub/sub broker：多个「连接」共享一个 broker，publish 同步扇给该频道的所有
// 订阅监听器 —— 用于在单测里模拟「多实例共享 Redis」。
class FakeRedisBroker {
  private readonly subs: Array<{ channel: string; onMessage: (m: string, c: string) => void }> = [];

  publish(channel: string, message: string): void {
    for (const entry of this.subs.slice()) {
      if (entry.channel === channel) {
        entry.onMessage(message, channel);
      }
    }
  }

  /** 造一个「连接」（既可 publish 也可 subscribe/unsubscribe），模拟一个实例的 Redis 连接。 */
  connection = () => {
    const owned: Array<{ channel: string; onMessage: (m: string, c: string) => void }> = [];
    return {
      publish: (channel: string, message: string) => this.publish(channel, message),
      subscribe: (channel: string, onMessage: (m: string, c: string) => void) => {
        const entry = { channel, onMessage };
        owned.push(entry);
        this.subs.push(entry);
      },
      unsubscribe: (channel: string) => {
        for (const entry of owned.filter((item) => item.channel === channel)) {
          const globalIndex = this.subs.indexOf(entry);
          if (globalIndex >= 0) {
            this.subs.splice(globalIndex, 1);
          }
        }
      },
      channelCount: () => this.subs.length,
    };
  };
}

const makeEvent = (workspaceId: string, id: string): RealtimeEvent => ({
  type: 'channel-message',
  workspaceId,
  payload: { id },
  emittedAt: '2026-07-13T00:00:00.000Z',
});

/** 造一个「实例」：一个发布连接 + 一个订阅连接（模拟 node-redis 需独立 pub/sub 连接）。 */
function makeInstance(broker: FakeRedisBroker) {
  return createRedisRealtimeBus({ publisher: broker.connection(), subscriber: broker.connection() });
}

describe('createRedisRealtimeBus', () => {
  it('跨实例扇出：实例 A 发布 → 订阅在实例 B 上的订阅者收到', () => {
    const broker = new FakeRedisBroker();
    const nodeA = makeInstance(broker);
    const nodeB = makeInstance(broker);

    const received: RealtimeEvent[] = [];
    nodeB.subscribe('ws-1', (event) => received.push(event));

    nodeA.publish(makeEvent('ws-1', 'm1'));

    expect(received).toHaveLength(1);
    expect(received[0].payload).toEqual({ id: 'm1' });
  });

  it('workspace 频道隔离：ws-2 的事件不投给 ws-1 的订阅者', () => {
    const broker = new FakeRedisBroker();
    const nodeA = makeInstance(broker);
    const nodeB = makeInstance(broker);

    const received: RealtimeEvent[] = [];
    nodeB.subscribe('ws-1', (event) => received.push(event));

    nodeA.publish(makeEvent('ws-2', 'other'));
    expect(received).toHaveLength(0);
  });

  it('本实例自投：同实例上 publish 也经 Redis 回环投给本地订阅者', () => {
    const broker = new FakeRedisBroker();
    const node = makeInstance(broker);

    const received: RealtimeEvent[] = [];
    node.subscribe('ws-1', (event) => received.push(event));
    node.publish(makeEvent('ws-1', 'self'));

    expect(received.map((event) => (event.payload as { id: string }).id)).toEqual(['self']);
  });

  it('首个订阅者订阅 Redis 频道、最后一个退订；subscriberCount 计本地数', () => {
    const broker = new FakeRedisBroker();
    const subscribeSpy = vi.fn();
    const unsubscribeSpy = vi.fn();
    const bus = createRedisRealtimeBus({
      publisher: broker.connection(),
      subscriber: {
        subscribe: (channel, onMessage) => {
          subscribeSpy(channel);
          broker.connection().subscribe(channel, onMessage);
        },
        unsubscribe: (channel) => unsubscribeSpy(channel),
      },
    });

    const off1 = bus.subscribe('ws-1', () => {});
    const off2 = bus.subscribe('ws-1', () => {});
    expect(subscribeSpy).toHaveBeenCalledTimes(1); // 同 workspace 第二个订阅者不重复订 Redis
    expect(subscribeSpy).toHaveBeenCalledWith('signalhub:realtime:ws-1');
    expect(bus.subscriberCount('ws-1')).toBe(2);

    off1();
    expect(unsubscribeSpy).not.toHaveBeenCalled(); // 还有一个本地订阅者
    off2();
    expect(unsubscribeSpy).toHaveBeenCalledWith('signalhub:realtime:ws-1');
    expect(bus.subscriberCount('ws-1')).toBe(0);
  });

  it('畸形消息不投递、不抛，走 onError', () => {
    const broker = new FakeRedisBroker();
    const onError = vi.fn();
    const received: RealtimeEvent[] = [];
    const bus = createRedisRealtimeBus({
      publisher: broker.connection(),
      subscriber: broker.connection(),
      onError,
    });
    bus.subscribe('ws-1', (event) => received.push(event));

    broker.publish('signalhub:realtime:ws-1', '{不是合法 json');
    expect(received).toHaveLength(0);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('自定义 channelPrefix', () => {
    const broker = new FakeRedisBroker();
    const publishSpy = vi.fn();
    const bus = createRedisRealtimeBus({
      publisher: { publish: publishSpy },
      subscriber: broker.connection(),
      channelPrefix: 'x:rt',
    });
    bus.publish(makeEvent('ws-9', 'p'));
    expect(publishSpy).toHaveBeenCalledWith('x:rt:ws-9', expect.stringContaining('"id":"p"'));
  });
});

describe('resolveRealtimeBus', () => {
  it('无 redis 配置回落进程内实现（仍满足 RealtimeBus 契约）', () => {
    const bus = resolveRealtimeBus();
    const received: RealtimeEvent[] = [];
    bus.subscribe('ws-1', (event) => received.push(event));
    bus.publish(makeEvent('ws-1', 'inproc'));
    expect(received).toHaveLength(1);
  });

  it('有 redis 配置走 Redis 实现', () => {
    const broker = new FakeRedisBroker();
    const bus = resolveRealtimeBus({
      redis: { publisher: broker.connection(), subscriber: broker.connection() },
    });
    const received: RealtimeEvent[] = [];
    bus.subscribe('ws-1', (event) => received.push(event));
    bus.publish(makeEvent('ws-1', 'viaRedis'));
    expect(received).toHaveLength(1);
  });
});
