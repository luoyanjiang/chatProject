import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import type { ChannelMessage } from '../domain/types';
import {
  applyRealtimeMessageEvent,
  type RealtimeMessageEventType,
} from '../domain/realtimeMessages';
import {
  clearRealtimePresence,
  setRealtimePresenceSnapshot,
} from '../domain/realtimePresenceStore';

// SignalHub · Phase 1b 消息实时投递（前端订阅）。
//
// backend 模式下用 EventSource 订阅 /api/workspaces/:id/realtime/stream，把服务端
// 推送的频道消息事件合并进 channelMessages 状态——其他人发/改/删/回应即时可见，
// 不再靠刷新拉快照。local 模式（无 backendBaseUrl）静默不启用。
// EventSource 断线自动重连；组件卸载时清理监听并关闭连接。

const EVENT_TYPES: RealtimeMessageEventType[] = [
  'channel-message',
  'channel-message-updated',
  'channel-message-deleted',
  'channel-message-reaction',
];

export function useRealtimeChannelMessages(params: {
  backendBaseUrl?: string;
  workspaceId: string;
  setChannelMessages: Dispatch<SetStateAction<ChannelMessage[]>>;
  /** 当前用户 id（Phase 3b 在线心跳的发送者）；缺省则不发心跳，仅接收他人在线态。 */
  currentUserId?: string;
  /** 在线心跳间隔（ms）。默认 20s（服务端 TTL 30s）。 */
  heartbeatMs?: number;
}): void {
  const { backendBaseUrl, workspaceId, setChannelMessages, currentUserId } = params;
  const heartbeatMs = params.heartbeatMs ?? 20_000;

  useEffect(() => {
    if (!backendBaseUrl || typeof EventSource === 'undefined') {
      return;
    }

    const url = `${backendBaseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/realtime/stream`;
    const source = new EventSource(url, { withCredentials: true });

    const listeners = EVENT_TYPES.map((type) => {
      const listener = (rawEvent: MessageEvent) => {
        try {
          const parsed = JSON.parse(rawEvent.data) as { payload?: unknown };
          setChannelMessages((previous) =>
            applyRealtimeMessageEvent(previous, {
              type,
              payload: parsed.payload,
            } as Parameters<typeof applyRealtimeMessageEvent>[1]),
          );
        } catch {
          // 忽略畸形帧，不影响连接。
        }
      };
      source.addEventListener(type, listener as EventListener);
      return { type, listener };
    });

    // Phase 3b 在线状态：presence 事件携带全量快照 → 写进模块 store，成员列表等订阅渲染。
    const presenceListener = (rawEvent: MessageEvent) => {
      try {
        const parsed = JSON.parse(rawEvent.data) as { payload?: { presence?: unknown } };
        const snapshot = Array.isArray(parsed.payload?.presence) ? parsed.payload!.presence : [];
        setRealtimePresenceSnapshot(snapshot as Array<{ userId?: unknown; status?: unknown }>);
      } catch {
        // 忽略畸形帧。
      }
    };
    source.addEventListener('presence', presenceListener as EventListener);

    // 周期性在线心跳（best-effort），让其他客户端看到本用户在线。
    const sendHeartbeat = () => {
      if (!currentUserId) {
        return;
      }
      fetch(`${backendBaseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/realtime/presence`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, status: 'online' }),
      }).catch(() => {
        /* 心跳 best-effort，失败忽略 */
      });
    };
    sendHeartbeat();
    const heartbeatTimer = currentUserId ? window.setInterval(sendHeartbeat, heartbeatMs) : undefined;

    return () => {
      listeners.forEach(({ type, listener }) =>
        source.removeEventListener(type, listener as EventListener),
      );
      source.removeEventListener('presence', presenceListener as EventListener);
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer);
      }
      source.close();
      clearRealtimePresence();
    };
  }, [backendBaseUrl, workspaceId, setChannelMessages, currentUserId, heartbeatMs]);
}
