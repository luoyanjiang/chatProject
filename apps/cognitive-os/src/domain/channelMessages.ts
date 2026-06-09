import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelMessageKind,
  ChannelSharedPost,
} from './types';
import { normalizeChannelMessageAttachments } from './channelMessageAttachments';

export interface ComposeBackendChannelMessageInput {
  actor: ChannelMember;
  channel: Channel;
  content: string;
  attachments?: ChannelMessageAttachmentInput[];
  kind?: ChannelMessageKind;
  now: string;
  replyToMessage?: ChannelMessage;
  sharedPost?: ChannelSharedPost;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

export function createBackendChannelMessage({
  actor,
  attachments,
  channel,
  content,
  kind = 'message',
  now,
  replyToMessage,
  sharedPost,
}: ComposeBackendChannelMessageInput): { auditEvent: AuditEvent; message: ChannelMessage } {
  const normalizedContent = content.trim();
  const normalizedSharedPost = sharedPost?.title.trim()
    ? {
        title: sharedPost.title.trim(),
        ...(sharedPost.url?.trim() ? { url: sharedPost.url.trim() } : {}),
        ...(sharedPost.sourceLabel?.trim() ? { sourceLabel: sharedPost.sourceLabel.trim() } : {}),
      }
    : undefined;
  const replyContext = replyToMessage
    ? {
        replyToMessageId: replyToMessage.id,
        replyToAuthorName: replyToMessage.authorName,
        replyToContentPreview: replyToMessage.content.trim(),
      }
    : {};

  if (!normalizedContent) {
    throw new Error('Message content is required.');
  }

  const messageId = `message-${channel.id}-${actor.id}-${compactTimestamp(now)}`;
  const normalizedAttachments = normalizeChannelMessageAttachments({
    actor,
    attachments,
    messageId,
    now,
  });

  const message: ChannelMessage = {
    id: messageId,
    channelId: channel.id,
    authorId: actor.id,
    authorName: actor.name,
    authorKind: actor.kind,
    authorRole: actor.role,
    content: normalizedContent,
    createdAt: now,
    kind: normalizedSharedPost ? 'shared_post' : kind,
    ...(normalizedSharedPost ? { sharedPost: normalizedSharedPost } : {}),
    ...(normalizedAttachments.length > 0 ? { attachments: normalizedAttachments } : {}),
    ...replyContext,
  };
  const replySummary = replyToMessage ? `，引用 ${replyToMessage.authorName} 的消息` : '';
  const sharedPostSummary = normalizedSharedPost ? `，分享帖子「${normalizedSharedPost.title}」` : '';

  return {
    auditEvent: {
      id: `audit-${message.id}`,
      action: 'channel.message_sent',
      actor: actor.name,
      targetId: message.id,
      targetType: 'ChannelMessage',
      summary: `${actor.name} 在 ${channel.name} 发送频道消息${replySummary}${sharedPostSummary}`,
      createdAt: now,
    },
    message,
  };
}
