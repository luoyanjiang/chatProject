import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import type { ChannelMessage } from '../domain/types';
import {
  applyRealtimeMessageEvent,
  type RealtimeMessageEventType,
} from '../domain/realtimeMessages';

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
}): void {
  const { backendBaseUrl, workspaceId, setChannelMessages } = params;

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

    return () => {
      listeners.forEach(({ type, listener }) =>
        source.removeEventListener(type, listener as EventListener),
      );
      source.close();
    };
  }, [backendBaseUrl, workspaceId, setChannelMessages]);
}
