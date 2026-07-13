// SignalHub · Phase 3b 在线状态（前端 store）。
//
// 模块级 presence 存储：realtime hook 把服务端 presence 快照写进来，UI（成员列表等）
// 订阅读取，避免把 presence 一路 prop-drill 穿过庞大的 ChannelsView。
// 纯 reducer + 订阅者模式，可测；backend 模式外（local）保持空，UI 优雅回落到静态态。

export type RealtimePresenceStatus = 'online' | 'away';

type PresenceMap = Record<string, RealtimePresenceStatus>;
type Listener = () => void;

let presenceByUserId: PresenceMap = {};
const listeners = new Set<Listener>();

/** 从快照条目重建 presence map（纯函数，便于测试）。 */
export function reducePresenceSnapshot(
  entries: ReadonlyArray<{ userId?: unknown; status?: unknown }>,
): PresenceMap {
  const next: PresenceMap = {};
  for (const entry of entries) {
    if (typeof entry?.userId !== 'string' || !entry.userId) {
      continue;
    }
    next[entry.userId] = entry.status === 'away' ? 'away' : 'online';
  }
  return next;
}

/** 用服务端最新 presence 快照整体替换（presence 事件即携带全量快照）。 */
export function setRealtimePresenceSnapshot(
  entries: ReadonlyArray<{ userId?: unknown; status?: unknown }>,
): void {
  presenceByUserId = reducePresenceSnapshot(entries);
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

/** 清空（如切到 local 模式 / 断开）。 */
export function clearRealtimePresence(): void {
  if (Object.keys(presenceByUserId).length === 0) {
    return;
  }
  presenceByUserId = {};
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

export function getRealtimePresence(): PresenceMap {
  return presenceByUserId;
}

export function getRealtimePresenceStatus(userId: string): RealtimePresenceStatus | undefined {
  return presenceByUserId[userId];
}

export function subscribeRealtimePresence(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
