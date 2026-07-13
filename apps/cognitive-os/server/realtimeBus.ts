// SignalHub · Phase 1 消息实时投递（IM 路线图 §3）。
//
// 进程内实时事件总线：消息 create/edit/delete/reaction 发生后 publish，SSE 通道
// （见 realtimeStream.ts）把事件推给订阅了同一 workspace 的其他客户端——把「拉取
// 投递」升级成「实时推送」。
//
// 刻意做成接口 + 进程内默认实现：多实例部署时换成 Redis pub/sub 版即可横向扩展
// （每个节点订阅 Redis 频道，publish 时发到 Redis，各节点再扇出给本地 SSE 订阅者），
// 上层 nodeServer / backendService 不感知实现差异。

/**
 * 实时事件类型（Phase 1 频道消息；Phase 2 私信；Phase 3 presence/typing；
 * Phase 4 read-receipt）。
 */
export type RealtimeEventType =
  | 'channel-message'
  | 'channel-message-updated'
  | 'channel-message-deleted'
  | 'channel-message-reaction'
  | 'direct-message'
  | 'presence'
  | 'typing'
  | 'read-receipt';

export interface RealtimeEvent {
  type: RealtimeEventType;
  /** 事件所属工作区（订阅按此隔离，绝不跨租户串味）。 */
  workspaceId: string;
  /** 相关频道（客户端可据此只处理当前频道，选填）。 */
  channelId?: string;
  /**
   * 定向投递的用户 id 白名单（私信用）：非空时，SSE 流仅转发给 viewerUserId 命中的连接；
   * 缺省/空则按 workspace 广播（频道消息/presence/typing 等公共事件）。
   */
  targetUserIds?: string[];
  /** 事件载荷（如新建的 ChannelMessage）。 */
  payload: unknown;
  /** 服务端事件时间（ISO）。 */
  emittedAt: string;
}

export type RealtimeSubscriber = (event: RealtimeEvent) => void;

export interface RealtimeBus {
  /** 发布一个事件，扇出给订阅了该 workspace 的所有订阅者。 */
  publish(event: RealtimeEvent): void;
  /** 订阅某 workspace 的事件；返回取消订阅函数。 */
  subscribe(workspaceId: string, subscriber: RealtimeSubscriber): () => void;
  /** 该 workspace 当前订阅者数量（心跳/测试用）。 */
  subscriberCount(workspaceId: string): number;
}

/**
 * 进程内实现：Map<workspaceId, Set<subscriber>>。
 * publish 时快照订阅者集合再遍历，避免订阅者在回调里取消订阅导致迭代器失效；
 * 单个订阅者抛错不影响其他订阅者（隔离）。
 */
export function createInProcessRealtimeBus(): RealtimeBus {
  const subscribersByWorkspace = new Map<string, Set<RealtimeSubscriber>>();

  return {
    publish(event: RealtimeEvent): void {
      const subscribers = subscribersByWorkspace.get(event.workspaceId);
      if (!subscribers || subscribers.size === 0) {
        return;
      }
      for (const subscriber of Array.from(subscribers)) {
        try {
          subscriber(event);
        } catch {
          // 一个订阅者（如已断开的 SSE 连接）抛错不能影响其他订阅者。
        }
      }
    },

    subscribe(workspaceId: string, subscriber: RealtimeSubscriber): () => void {
      let subscribers = subscribersByWorkspace.get(workspaceId);
      if (!subscribers) {
        subscribers = new Set();
        subscribersByWorkspace.set(workspaceId, subscribers);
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
        }
      };
    },

    subscriberCount(workspaceId: string): number {
      return subscribersByWorkspace.get(workspaceId)?.size ?? 0;
    },
  };
}
