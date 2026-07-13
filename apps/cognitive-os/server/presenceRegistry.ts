// SignalHub · Phase 3 在线状态（presence）。
//
// 内存 presence 注册表：客户端周期性心跳（online/away），超过 TTL 未心跳视为离线。
// 纯逻辑、now 由调用方注入（可测、不在此处调 Date.now）。多实例部署时换 Redis
// （带 TTL 的 key）即可横扩——上层 nodeServer 不感知实现差异。

export type PresenceStatus = 'online' | 'away';

export interface PresenceEntry {
  userId: string;
  status: PresenceStatus;
  /** 最近一次心跳的时间戳（ms）。 */
  lastSeen: number;
}

export interface PresenceSnapshotEntry {
  userId: string;
  status: PresenceStatus;
}

export interface PresenceRegistry {
  /** 记录一次心跳；返回该用户的在场状态是否发生变化（新上线或状态切换）。 */
  heartbeat(workspaceId: string, userId: string, status: PresenceStatus, nowMs: number): { changed: boolean };
  /** 显式移除（如客户端主动离开）。返回是否原本在场。 */
  remove(workspaceId: string, userId: string): boolean;
  /** 某工作区当前在场（未过期）用户快照。 */
  snapshot(workspaceId: string, nowMs: number): PresenceSnapshotEntry[];
  /** 清理所有工作区中已过期的条目，返回被清理的 (workspaceId, userId) 供上层广播离线。 */
  sweepExpired(nowMs: number): { workspaceId: string; userId: string }[];
}

export function createInMemoryPresenceRegistry(ttlMs = 30_000): PresenceRegistry {
  // workspaceId -> (userId -> entry)
  const byWorkspace = new Map<string, Map<string, PresenceEntry>>();

  const isFresh = (entry: PresenceEntry, nowMs: number) => nowMs - entry.lastSeen < ttlMs;

  return {
    heartbeat(workspaceId, userId, status, nowMs) {
      let users = byWorkspace.get(workspaceId);
      if (!users) {
        users = new Map();
        byWorkspace.set(workspaceId, users);
      }
      const existing = users.get(userId);
      const changed = !existing || !isFresh(existing, nowMs) || existing.status !== status;
      users.set(userId, { userId, status, lastSeen: nowMs });
      return { changed };
    },

    remove(workspaceId, userId) {
      const users = byWorkspace.get(workspaceId);
      if (!users) {
        return false;
      }
      const had = users.delete(userId);
      if (users.size === 0) {
        byWorkspace.delete(workspaceId);
      }
      return had;
    },

    snapshot(workspaceId, nowMs) {
      const users = byWorkspace.get(workspaceId);
      if (!users) {
        return [];
      }
      const out: PresenceSnapshotEntry[] = [];
      for (const entry of users.values()) {
        if (isFresh(entry, nowMs)) {
          out.push({ userId: entry.userId, status: entry.status });
        }
      }
      return out;
    },

    sweepExpired(nowMs) {
      const expired: { workspaceId: string; userId: string }[] = [];
      for (const [workspaceId, users] of byWorkspace) {
        for (const [userId, entry] of users) {
          if (!isFresh(entry, nowMs)) {
            users.delete(userId);
            expired.push({ workspaceId, userId });
          }
        }
        if (users.size === 0) {
          byWorkspace.delete(workspaceId);
        }
      }
      return expired;
    },
  };
}
