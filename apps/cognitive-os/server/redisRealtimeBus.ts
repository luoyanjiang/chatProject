import {
  createInProcessRealtimeBus,
  type RealtimeBus,
  type RealtimeEvent,
  type RealtimeSubscriber,
} from './realtimeBus';

// SignalHub · Phase 10 规模化 —— realtimeBus 的 Redis pub/sub 实现（横向扩展）。
//
// 进程内实现（createInProcessRealtimeBus）只在单实例内扇出；多实例部署时，A 实例上
// 发布的事件必须让订阅在 B 实例上的 SSE 连接也收到。这里用 Redis pub/sub 做跨实例扇出：
//   - publish(event) → 发到 Redis 频道 `${prefix}:${workspaceId}`；
//   - 每个实例订阅它「有本地订阅者」的那些 workspace 频道，收到消息 → 扇给本地订阅者；
//   - 单一投递路径：publish **不**直接触本地订阅者，一律经 Redis 回环，跨实例语义一致
//     （本实例若订阅了该频道，也会经 Redis 收到自己发的，从而扇给本地订阅者）。
//
// 与 nodeServer/backendService 无耦合：实现 RealtimeBus 接口，可直接替换进程内实现。
// Redis 客户端经接口注入（node-redis / ioredis 各写一个薄适配器即可），便于单测。

/** 发布用 Redis 连接（node-redis: client.publish）。 */
export interface RealtimeBusRedisPublisher {
  publish(channel: string, message: string): void | Promise<unknown>;
}

/** 订阅用 Redis 连接（node-redis v4: client.subscribe(channel, listener)）。需独立连接。 */
export interface RealtimeBusRedisSubscriber {
  subscribe(channel: string, onMessage: (message: string, channel: string) => void): void | Promise<unknown>;
  unsubscribe(channel: string): void | Promise<unknown>;
}

export interface CreateRedisRealtimeBusOptions {
  publisher: RealtimeBusRedisPublisher;
  subscriber: RealtimeBusRedisSubscriber;
  /** Redis 频道前缀，默认 `signalhub:realtime`。 */
  channelPrefix?: string;
  /** 序列化异常等的可选日志钩子。 */
  onError?: (error: unknown) => void;
}

/**
 * 构造一个 Redis 版 RealtimeBus。跨实例扇出、workspace 频道隔离；首个本地订阅者到来时
 * 订阅对应 Redis 频道，最后一个离开时退订，避免订阅无人关心的频道。
 */
export function createRedisRealtimeBus(options: CreateRedisRealtimeBusOptions): RealtimeBus {
  const prefix = options.channelPrefix ?? 'signalhub:realtime';
  const channelFor = (workspaceId: string) => `${prefix}:${workspaceId}`;
  const workspaceFromChannel = (channel: string) =>
    channel.startsWith(`${prefix}:`) ? channel.slice(prefix.length + 1) : undefined;

  const subscribersByWorkspace = new Map<string, Set<RealtimeSubscriber>>();

  const deliver = (message: string, channel: string): void => {
    const workspaceId = workspaceFromChannel(channel);
    if (!workspaceId) {
      return;
    }
    const subscribers = subscribersByWorkspace.get(workspaceId);
    if (!subscribers || subscribers.size === 0) {
      return;
    }
    let event: RealtimeEvent;
    try {
      event = JSON.parse(message) as RealtimeEvent;
    } catch (error) {
      options.onError?.(error);
      return;
    }
    // 快照订阅者集合，避免回调里增删导致迭代器失效；单个订阅者抛错不影响其他人。
    for (const subscriber of Array.from(subscribers)) {
      try {
        subscriber(event);
      } catch (error) {
        options.onError?.(error);
      }
    }
  };

  return {
    publish(event: RealtimeEvent): void {
      try {
        void options.publisher.publish(channelFor(event.workspaceId), JSON.stringify(event));
      } catch (error) {
        options.onError?.(error);
      }
    },

    subscribe(workspaceId: string, subscriber: RealtimeSubscriber): () => void {
      let subscribers = subscribersByWorkspace.get(workspaceId);
      if (!subscribers) {
        subscribers = new Set();
        subscribersByWorkspace.set(workspaceId, subscribers);
        // 该 workspace 首个本地订阅者 → 订阅其 Redis 频道。
        void options.subscriber.subscribe(channelFor(workspaceId), deliver);
      }
      subscribers.add(subscriber);

      let active = true;
      return () => {
        if (!active) {
          return;
        }
        active = false;
        const current = subscribersByWorkspace.get(workspaceId);
        if (!current) {
          return;
        }
        current.delete(subscriber);
        if (current.size === 0) {
          subscribersByWorkspace.delete(workspaceId);
          // 最后一个本地订阅者离开 → 退订 Redis 频道。
          void options.subscriber.unsubscribe(channelFor(workspaceId));
        }
      };
    },

    subscriberCount(workspaceId: string): number {
      return subscribersByWorkspace.get(workspaceId)?.size ?? 0;
    },
  };
}

/**
 * 工厂：注入了 Redis 客户端就走 Redis（多实例横向扩展），否则回落进程内实现（单实例/开发）。
 * nodeServer 可据 REDIS_URL 是否存在决定注入与否，实现「无感切换」。
 */
export function resolveRealtimeBus(
  options: { redis?: CreateRedisRealtimeBusOptions } = {},
): RealtimeBus {
  return options.redis ? createRedisRealtimeBus(options.redis) : createInProcessRealtimeBus();
}
