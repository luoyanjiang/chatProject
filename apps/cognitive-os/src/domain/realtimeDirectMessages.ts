import type { DirectMessageRecord } from './directMessageConversations';

// SignalHub · Phase 2b 私信实时投递（前端合并）。
//
// 服务端把一条私信记录经 direct-message 事件定向扇给会话对端，这里按 id 幂等
// upsert 进本地 directMessages 快照——对端即时可见且跨刷新不丢（各客户端各自持久）。
// 幂等：自己发出的那条会随扇出回环（sender 也在 targetUserIds 里），id 命中则不重复插。

interface RawDirectMessagePayload {
  id?: unknown;
  conversationId?: unknown;
  channelId?: unknown;
  authorKind?: unknown;
  authorName?: unknown;
  authorRole?: unknown;
  content?: unknown;
  createdAt?: unknown;
}

/** 把畸形/缺字段的载荷规整成 DirectMessageRecord；关键字段缺失返回 null。 */
export function coerceDirectMessageRecord(payload: RawDirectMessagePayload): DirectMessageRecord | null {
  if (
    typeof payload?.id !== 'string' ||
    typeof payload.conversationId !== 'string' ||
    typeof payload.channelId !== 'string' ||
    typeof payload.content !== 'string' ||
    typeof payload.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    id: payload.id,
    conversationId: payload.conversationId,
    channelId: payload.channelId,
    authorKind: payload.authorKind === 'ai' ? 'ai' : 'human',
    authorName: typeof payload.authorName === 'string' ? payload.authorName : '成员',
    authorRole: typeof payload.authorRole === 'string' ? payload.authorRole : '频道成员',
    content: payload.content,
    createdAt: payload.createdAt,
  };
}

/** 按 id 幂等 upsert 一条私信记录；已存在（同 id）则原样返回，避免回环重复。 */
export function applyRealtimeDirectMessageEvent(
  records: DirectMessageRecord[],
  payload: RawDirectMessagePayload,
): DirectMessageRecord[] {
  const record = coerceDirectMessageRecord(payload);
  if (!record) {
    return records;
  }
  const index = records.findIndex((existing) => existing.id === record.id);
  if (index === -1) {
    return [...records, record];
  }
  // 已存在：仅当内容确有变化才替换（否则保持引用，避免无谓渲染）。
  const existing = records[index];
  if (existing.content === record.content && existing.createdAt === record.createdAt) {
    return records;
  }
  const next = records.slice();
  next[index] = record;
  return next;
}
