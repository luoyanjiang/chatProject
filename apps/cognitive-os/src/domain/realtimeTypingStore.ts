// SignalHub · Phase 3b「正在输入」（前端 store）。
//
// 模块级 typing 存储：realtime hook 把服务端 typing 事件写进来，频道视图订阅读取，
// 渲染「X 正在输入…」。typing 是易逝态——每条记录带本地过期时间（默认 6s），由
// hook 的周期清扫移除，避免对端停敲后指示器一直挂着。纯 reducer + 订阅者，可测。

export interface TypingUser {
  userId: string;
  userName?: string;
}

interface TypingEntry {
  userName?: string;
  expiresAt: number;
}

type ChannelTyping = Record<string, TypingEntry>; // userId → entry
type TypingState = Record<string, ChannelTyping>; // channelId → users

/** 一条 typing 事件在本地存活的时长（客户端约每 2.5s 续期一次）。 */
export const TYPING_TTL_MS = 6_000;

let typingByChannel: TypingState = {};
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of Array.from(listeners)) {
    listener();
  }
}

interface RawTypingEvent {
  channelId?: unknown;
  payload?: { userId?: unknown; userName?: unknown; isTyping?: unknown };
}

/**
 * 应用一条 typing 事件：isTyping!==false 记为「输入中」（带过期时间），否则移除该用户。
 * 返回是否产生了变化（便于测试与避免无谓通知）。
 */
export function applyRealtimeTypingEvent(
  event: RawTypingEvent,
  nowMs: number,
  ttlMs: number = TYPING_TTL_MS,
): boolean {
  const channelId = typeof event.channelId === 'string' ? event.channelId : undefined;
  const userId = typeof event.payload?.userId === 'string' ? event.payload.userId : undefined;
  if (!channelId || !userId) {
    return false;
  }
  const isTyping = event.payload?.isTyping !== false;
  const channel = { ...(typingByChannel[channelId] ?? {}) };
  if (isTyping) {
    channel[userId] = {
      userName: typeof event.payload?.userName === 'string' ? event.payload.userName : undefined,
      expiresAt: nowMs + ttlMs,
    };
  } else if (channel[userId]) {
    delete channel[userId];
  } else {
    return false;
  }
  typingByChannel = { ...typingByChannel, [channelId]: channel };
  notify();
  return true;
}

/** 清扫所有已过期条目；有移除才通知。hook 周期调用。 */
export function sweepExpiredTyping(nowMs: number): boolean {
  let changed = false;
  const next: TypingState = {};
  for (const [channelId, users] of Object.entries(typingByChannel)) {
    const kept: ChannelTyping = {};
    for (const [userId, entry] of Object.entries(users)) {
      if (entry.expiresAt > nowMs) {
        kept[userId] = entry;
      } else {
        changed = true;
      }
    }
    if (Object.keys(kept).length > 0) {
      next[channelId] = kept;
    }
  }
  if (changed) {
    typingByChannel = next;
    notify();
  }
  return changed;
}

export function getRealtimeTypingState(): TypingState {
  return typingByChannel;
}

/** 某频道当前「输入中」的用户列表（可排除自己）。纯读，供组件 useMemo 派生。 */
export function selectTypingUsers(
  state: TypingState,
  channelId: string,
  excludeUserId?: string,
): TypingUser[] {
  const users = state[channelId];
  if (!users) {
    return [];
  }
  const result: TypingUser[] = [];
  for (const [userId, entry] of Object.entries(users)) {
    if (userId === excludeUserId) {
      continue;
    }
    result.push({ userId, userName: entry.userName });
  }
  return result;
}

export function clearRealtimeTyping(): void {
  if (Object.keys(typingByChannel).length === 0) {
    return;
  }
  typingByChannel = {};
  notify();
}

export function subscribeRealtimeTyping(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
