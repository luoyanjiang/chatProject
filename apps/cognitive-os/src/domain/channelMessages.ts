import type { AuditEvent, Channel, ChannelMember, ChannelMessage, ChannelMessageKind } from './types';

export interface ComposeBackendChannelMessageInput {
  actor: ChannelMember;
  channel: Channel;
  content: string;
  kind?: ChannelMessageKind;
  now: string;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

export function createBackendChannelMessage({
  actor,
  channel,
  content,
  kind = 'message',
  now,
}: ComposeBackendChannelMessageInput): { auditEvent: AuditEvent; message: ChannelMessage } {
  const normalizedContent = content.trim();

  if (!normalizedContent) {
    throw new Error('Message content is required.');
  }

  const message: ChannelMessage = {
    id: `message-${channel.id}-${actor.id}-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actor.id,
    authorName: actor.name,
    authorKind: actor.kind,
    authorRole: actor.role,
    content: normalizedContent,
    createdAt: now,
    kind,
  };

  return {
    auditEvent: {
      id: `audit-${message.id}`,
      action: 'channel.message_sent',
      actor: actor.name,
      targetId: message.id,
      targetType: 'ChannelMessage',
      summary: `${actor.name} 在 ${channel.name} 发送频道消息`,
      createdAt: now,
    },
    message,
  };
}
