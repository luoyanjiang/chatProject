// SignalHub · Phase 1b 消息实时投递（前端合并）。
//
// 把后端 SSE 实时事件（见 server/realtimeBus.ts）合并进本地 channelMessages 状态。
// 纯函数，按 id upsert：
// - channel-message / -updated / -reaction：存在则就地替换，不存在则追加（幂等——
//   本地乐观追加的自己的消息，实时事件带同一 id 到达时只替换，不产生重复）。
// - channel-message-deleted：按 id 移除。
// 数组顺序不承担渲染排序职责（组件按 createdAt 排序）。

import type { ChannelMessage } from './types';

export type RealtimeMessageEventType =
  | 'channel-message'
  | 'channel-message-updated'
  | 'channel-message-deleted'
  | 'channel-message-reaction';

export type RealtimeMessageEvent =
  | { type: 'channel-message' | 'channel-message-updated' | 'channel-message-reaction'; payload: ChannelMessage }
  | { type: 'channel-message-deleted'; payload: { id: string } };

export function applyRealtimeMessageEvent(
  messages: ChannelMessage[],
  event: RealtimeMessageEvent,
): ChannelMessage[] {
  if (event.type === 'channel-message-deleted') {
    const id = event.payload?.id;
    if (!id) {
      return messages;
    }
    return messages.some((message) => message.id === id)
      ? messages.filter((message) => message.id !== id)
      : messages;
  }

  const incoming = event.payload;
  if (!incoming?.id) {
    return messages;
  }
  const index = messages.findIndex((message) => message.id === incoming.id);
  if (index === -1) {
    return [...messages, incoming];
  }
  const next = messages.slice();
  next[index] = incoming;
  return next;
}
