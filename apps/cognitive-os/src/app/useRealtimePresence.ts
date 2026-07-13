import { useSyncExternalStore } from 'react';

import {
  getRealtimePresence,
  getRealtimePresenceStatus,
  subscribeRealtimePresence,
  type RealtimePresenceStatus,
} from '../domain/realtimePresenceStore';

// SignalHub · Phase 3b：组件订阅某用户的实时在线态（backend 模式；local 模式返回
// undefined，UI 回落到静态 member.presence）。useSyncExternalStore 保证并发安全。
export function useRealtimePresenceStatus(userId: string): RealtimePresenceStatus | undefined {
  return useSyncExternalStore(
    subscribeRealtimePresence,
    () => getRealtimePresenceStatus(userId),
    () => undefined,
  );
}

const EMPTY_PRESENCE: Record<string, RealtimePresenceStatus> = {};

// 订阅整张在线态 map，供在列表里逐成员查（避免在 map() 里调 hook）。
export function useRealtimePresenceMap(): Record<string, RealtimePresenceStatus> {
  return useSyncExternalStore(
    subscribeRealtimePresence,
    getRealtimePresence,
    () => EMPTY_PRESENCE,
  );
}
