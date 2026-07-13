import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import type { ChannelMessage, ChannelThread } from '../domain/types';
import type { DirectMessageRecord } from '../domain/directMessageConversations';
import {
  applyRealtimeMessageEvent,
  type RealtimeMessageEventType,
} from '../domain/realtimeMessages';
import { applyRealtimeReadReceiptEvent } from '../domain/realtimeReadReceipts';
import { applyRealtimeDirectMessageEvent } from '../domain/realtimeDirectMessages';
import {
  clearRealtimePresence,
  setRealtimePresenceSnapshot,
} from '../domain/realtimePresenceStore';
import {
  applyRealtimeTypingEvent,
  clearRealtimeTyping,
  sweepExpiredTyping,
} from '../domain/realtimeTypingStore';
import {
  configureRealtimeTypingSender,
  resetRealtimeTypingSender,
} from '../domain/realtimeTypingSender';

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
  /** Phase 4b 已读回执：把他人/多端的已读态合并进线程。缺省则不订阅已读事件。 */
  setChannelThreads?: Dispatch<SetStateAction<ChannelThread[]>>;
  /** Phase 2b 私信实时：把定向送达的私信记录合并进快照。缺省则不订阅私信事件。 */
  setDirectMessages?: Dispatch<SetStateAction<DirectMessageRecord[]>>;
  /** 当前用户 id（Phase 3b 在线心跳 + typing 的发送者；也用于私信定向订阅）。 */
  currentUserId?: string;
  /** 当前用户显示名（typing 指示器展示用）。 */
  currentUserName?: string;
  /** 在线心跳间隔（ms）。默认 20s（服务端 TTL 30s）。 */
  heartbeatMs?: number;
}): void {
  const {
    backendBaseUrl,
    workspaceId,
    setChannelMessages,
    setChannelThreads,
    setDirectMessages,
    currentUserId,
    currentUserName,
  } = params;
  const heartbeatMs = params.heartbeatMs ?? 20_000;

  useEffect(() => {
    if (!backendBaseUrl || typeof EventSource === 'undefined') {
      return;
    }

    // 带上 userId：让服务端把定向事件（私信）只推给本用户所在的连接。
    const userQuery = currentUserId ? `?userId=${encodeURIComponent(currentUserId)}` : '';
    const url = `${backendBaseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/realtime/stream${userQuery}`;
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

    // Phase 3b 正在输入：typing 事件写进 typing store（频道视图订阅渲染「X 正在输入…」）。
    const typingListener = (rawEvent: MessageEvent) => {
      try {
        const parsed = JSON.parse(rawEvent.data) as {
          channelId?: unknown;
          payload?: { userId?: unknown; userName?: unknown; isTyping?: unknown };
        };
        applyRealtimeTypingEvent(parsed, Date.now());
      } catch {
        // 忽略畸形帧。
      }
    };
    source.addEventListener('typing', typingListener as EventListener);

    // Phase 4b 已读回执：合并进 channelThreads（他人/多端标已读实时反映）。
    const readReceiptListener = (rawEvent: MessageEvent) => {
      if (!setChannelThreads) {
        return;
      }
      try {
        const parsed = JSON.parse(rawEvent.data) as { payload?: unknown };
        setChannelThreads((previous) =>
          applyRealtimeReadReceiptEvent(previous, (parsed.payload ?? {}) as Parameters<typeof applyRealtimeReadReceiptEvent>[1]),
        );
      } catch {
        // 忽略畸形帧。
      }
    };
    source.addEventListener('read-receipt', readReceiptListener as EventListener);

    // Phase 2b 私信实时：定向送达的私信记录幂等合并进快照。
    const directMessageListener = (rawEvent: MessageEvent) => {
      if (!setDirectMessages) {
        return;
      }
      try {
        const parsed = JSON.parse(rawEvent.data) as { payload?: unknown };
        setDirectMessages((previous) =>
          applyRealtimeDirectMessageEvent(previous, (parsed.payload ?? {}) as Parameters<typeof applyRealtimeDirectMessageEvent>[1]),
        );
      } catch {
        // 忽略畸形帧。
      }
    };
    source.addEventListener('direct-message', directMessageListener as EventListener);

    // 周期清扫过期 typing（对端停敲后指示器自动消失）。
    const typingSweepTimer = window.setInterval(() => sweepExpiredTyping(Date.now()), 2_000);

    // 配置 typing 发送端身份（输入框 onInput → notifyRealtimeTyping 会用到）。
    if (currentUserId) {
      configureRealtimeTypingSender({ backendBaseUrl, workspaceId, userId: currentUserId, userName: currentUserName });
    }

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
      source.removeEventListener('typing', typingListener as EventListener);
      source.removeEventListener('read-receipt', readReceiptListener as EventListener);
      source.removeEventListener('direct-message', directMessageListener as EventListener);
      window.clearInterval(typingSweepTimer);
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer);
      }
      source.close();
      clearRealtimePresence();
      clearRealtimeTyping();
      resetRealtimeTypingSender();
    };
  }, [
    backendBaseUrl,
    workspaceId,
    setChannelMessages,
    setChannelThreads,
    setDirectMessages,
    currentUserId,
    currentUserName,
    heartbeatMs,
  ]);
}
