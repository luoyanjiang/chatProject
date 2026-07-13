import { useMemo, useSyncExternalStore } from 'react';

import {
  getRealtimeTypingState,
  selectTypingUsers,
  subscribeRealtimeTyping,
  type TypingUser,
} from '../domain/realtimeTypingStore';

// SignalHub · Phase 3b：组件订阅某频道当前「正在输入」的用户（backend 模式）。
// useSyncExternalStore 订阅整张 typing state（引用仅在集合变化时更新），再用
// useMemo 派生当前频道、排除自己后的列表——避免每次渲染都新建数组导致抖动。

const EMPTY_STATE: Record<string, Record<string, { userName?: string; expiresAt: number }>> = {};
const EMPTY_USERS: TypingUser[] = [];

export function useRealtimeTypingUsers(channelId: string, excludeUserId?: string): TypingUser[] {
  const state = useSyncExternalStore(subscribeRealtimeTyping, getRealtimeTypingState, () => EMPTY_STATE);
  return useMemo(() => {
    const users = selectTypingUsers(state, channelId, excludeUserId);
    return users.length === 0 ? EMPTY_USERS : users;
  }, [state, channelId, excludeUserId]);
}

/** 把 typing 用户列表格式化成「X 正在输入…」文案（≥3 人折叠计数）。 */
export function formatTypingIndicator(users: TypingUser[]): string | undefined {
  if (users.length === 0) {
    return undefined;
  }
  const names = users.map((user) => user.userName?.trim() || '有人');
  if (names.length === 1) {
    return `${names[0]} 正在输入…`;
  }
  if (names.length === 2) {
    return `${names[0]}、${names[1]} 正在输入…`;
  }
  return `${names[0]}、${names[1]} 等 ${names.length} 人正在输入…`;
}
