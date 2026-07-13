import type { ChannelThread } from './types';
import { markChannelThreadRead } from './channelThreads';

// SignalHub · Phase 4b 已读回执（前端合并）。
//
// 服务端在某人「标记线程已读」后扇出 read-receipt 事件，这里把它合并进本地
// channelThreads：对应线程加上该用户的已读回执 + 从 unread 名单移除。复用
// markChannelThreadRead 保证与本地标已读同构。幂等——同一 (threadId,userId,readAt)
// 重复到达不产生新引用（EventSource 重连可能重放）。

export interface RealtimeReadReceiptPayload {
  threadId?: unknown;
  channelId?: unknown;
  userId?: unknown;
  readAt?: unknown;
}

export function applyRealtimeReadReceiptEvent(
  threads: ChannelThread[],
  payload: RealtimeReadReceiptPayload,
): ChannelThread[] {
  const threadId = typeof payload.threadId === 'string' ? payload.threadId : undefined;
  const userId = typeof payload.userId === 'string' ? payload.userId : undefined;
  const readAt = typeof payload.readAt === 'string' ? payload.readAt : undefined;
  if (!threadId || !userId || !readAt) {
    return threads;
  }

  let changed = false;
  const next = threads.map((thread) => {
    if (thread.id !== threadId) {
      return thread;
    }
    // 幂等：同一已读时刻已记录且已不在未读名单 → 保持原引用。
    const existing = thread.readReceiptsByUserId?.[userId];
    if (existing?.readAt === readAt && !thread.unreadByUserIds.includes(userId)) {
      return thread;
    }
    changed = true;
    return markChannelThreadRead(thread, userId, readAt);
  });

  return changed ? next : threads;
}

/**
 * 取某线程「已读」的用户 id（可排除自己），按已读时间升序。供线程抽屉渲染
 * 「N 人已读」用（名字解析交给调用方，因为成员表在视图层）。
 */
export function selectThreadReadByUserIds(
  thread: Pick<ChannelThread, 'readReceiptsByUserId'> | undefined,
  excludeUserId?: string,
): string[] {
  const receipts = thread?.readReceiptsByUserId;
  if (!receipts) {
    return [];
  }
  return Object.values(receipts)
    .filter((receipt) => receipt.actorId !== excludeUserId)
    .sort((a, b) => a.readAt.localeCompare(b.readAt))
    .map((receipt) => receipt.actorId);
}
