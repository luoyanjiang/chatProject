import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelMessageKind,
  ChannelMessagePoll,
  ChannelSharedPost,
  ChannelWorkflowStepButton,
} from './types';
import { normalizeChannelMessageAttachments } from './channelMessageAttachments';
import { uniqueStrings } from './workflowCommandTypes';

export interface ComposeBackendChannelMessageInput {
  actor: ChannelMember;
  channel: Channel;
  content: string;
  attachments?: ChannelMessageAttachmentInput[];
  kind?: ChannelMessageKind;
  messageId?: string;
  now: string;
  replyToMessage?: ChannelMessage;
  sharedPost?: ChannelSharedPost;
  sourceRefs?: string[];
  workflowActions?: ChannelWorkflowStepButton[];
}

export interface ToggleChannelMessageReactionInput {
  actorId: string;
  label?: string;
  message: ChannelMessage;
  reactionKey: string;
}

export type ChannelMessageReactionToggleStatus = 'added' | 'removed';
export type ChannelMessageUserFlag = 'later' | 'saved';
export type ChannelMessageUserFlagField = 'laterByUserIds' | 'savedByUserIds';
export type ChannelMessageUserFlagToggleStatus = 'added' | 'removed';

export interface BuildChannelMessageSingleSelectPollInput {
  id: string;
  options: string[];
  title: string;
}

export interface VoteChannelMessagePollInput {
  actorId: string;
  message: ChannelMessage;
  optionId: string;
}

export interface ToggleChannelMessageUserFlagInput {
  actorId: string;
  flag: ChannelMessageUserFlag;
  message: ChannelMessage;
}

export interface EditChannelMessageInput {
  actorId: string;
  content: string;
  message: ChannelMessage;
  now: string;
}

export interface DeleteChannelMessageInput {
  actorId: string;
  message: ChannelMessage;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const channelMessageReactionLabelByKey: Record<string, string> = {
  agree: '同意',
  eyes: '已看',
  idea: '好点子',
  like: '赞',
  question: '疑问',
  risk: '风险',
  '🎉': '庆祝',
  '👏': '鼓掌',
  '🚀': '推进',
  '📌': '标记',
};

const pollOptionTokenByLabel: Record<string, string> = {
  '不通过': 'reject',
  '有条件通过': 'conditional',
  '退回修改': 'revise',
  '通过': 'approve',
};

const normalizePollOptionToken = (label: string, index: number) => {
  const fallback = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return (pollOptionTokenByLabel[label] ?? fallback) || `option-${index + 1}`;
};

export const resolveChannelMessageReactionLabel = (reactionKey: string, label?: string) =>
  label?.trim() || channelMessageReactionLabelByKey[reactionKey] || reactionKey;

export const channelMessageUserFlagFieldByFlag: Record<ChannelMessageUserFlag, ChannelMessageUserFlagField> = {
  later: 'laterByUserIds',
  saved: 'savedByUserIds',
};

export function createBackendChannelMessage({
  actor,
  attachments,
  channel,
  content,
  kind = 'message',
  messageId: providedMessageId,
  now,
  replyToMessage,
  sharedPost,
  sourceRefs,
  workflowActions,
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

  const messageId = providedMessageId?.trim() || `message-${channel.id}-${actor.id}-${compactTimestamp(now)}`;
  const normalizedAttachments = normalizeChannelMessageAttachments({
    actor,
    attachments,
    messageId,
    now,
  });
  const normalizedSourceRefs = uniqueStrings(sourceRefs?.map((ref) => ref.trim()) ?? []);
  const normalizedWorkflowActions = (workflowActions ?? [])
    .map((action) => ({
      ...(action.description?.trim() ? { description: action.description.trim() } : {}),
      ...(action.href?.trim() ? { href: action.href.trim() } : {}),
      ...(action.kind ? { kind: action.kind } : {}),
      label: action.label.trim(),
      ...(action.statusLabel?.trim() ? { statusLabel: action.statusLabel.trim() } : {}),
      value: action.value.trim(),
      ...(action.variant ? { variant: action.variant } : {}),
    }))
    .filter((action) => action.label && action.value);
  const auditMetadata = {
    ...(normalizedSourceRefs.length > 0 ? { sourceRefs: normalizedSourceRefs } : {}),
    ...(normalizedWorkflowActions.length > 0
      ? { workflowActionCount: normalizedWorkflowActions.length }
      : {}),
  };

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
    ...(normalizedSourceRefs.length > 0 ? { sourceRefs: normalizedSourceRefs } : {}),
    ...(normalizedWorkflowActions.length > 0 ? { workflowActions: normalizedWorkflowActions } : {}),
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
      ...(Object.keys(auditMetadata).length > 0 ? { metadata: auditMetadata } : {}),
      summary: `${actor.name} 在 ${channel.name} 发送频道消息${replySummary}${sharedPostSummary}`,
      createdAt: now,
    },
    message,
  };
}

export function buildChannelMessageSingleSelectPoll({
  id,
  options,
  title,
}: BuildChannelMessageSingleSelectPollInput): ChannelMessagePoll {
  const normalizedId = id.trim();
  const normalizedOptions = options.map((option) => option.trim()).filter(Boolean);

  if (!normalizedId) {
    throw new Error('Poll id is required.');
  }

  if (!title.trim()) {
    throw new Error('Poll title is required.');
  }

  if (normalizedOptions.length < 2) {
    throw new Error('Poll requires at least two options.');
  }

  return {
    id: normalizedId,
    options: normalizedOptions.map((option, index) => ({
      id: `${normalizedId}-option-${normalizePollOptionToken(option, index)}`,
      label: option,
      voterIds: [],
    })),
    selectionMode: 'single',
    title: title.trim(),
  };
}

export function voteChannelMessagePoll({
  actorId,
  message,
  optionId,
}: VoteChannelMessagePollInput): { message: ChannelMessage } {
  const normalizedActorId = actorId.trim();

  if (!normalizedActorId) {
    throw new Error('Poll voter is required.');
  }

  if (!message.poll) {
    throw new Error('Message does not have a poll.');
  }

  if (!message.poll.options.some((option) => option.id === optionId)) {
    throw new Error('Poll option does not exist.');
  }

  return {
    message: {
      ...message,
      poll: {
        ...message.poll,
        options: message.poll.options.map((option) => ({
          ...option,
          voterIds:
            option.id === optionId
              ? Array.from(new Set([...option.voterIds.filter((voterId) => voterId !== normalizedActorId), normalizedActorId]))
              : option.voterIds.filter((voterId) => voterId !== normalizedActorId),
        })),
      },
    },
  };
}

export function toggleChannelMessageReaction({
  actorId,
  label,
  message,
  reactionKey,
}: ToggleChannelMessageReactionInput): {
  message: ChannelMessage;
  status: ChannelMessageReactionToggleStatus;
} {
  const normalizedActorId = actorId.trim();
  const normalizedReactionKey = reactionKey.trim();

  if (!normalizedActorId) {
    throw new Error('Reaction actor is required.');
  }

  if (!normalizedReactionKey) {
    throw new Error('Reaction key is required.');
  }

  const reactionSummary = message.reactionSummary ?? [];
  const existingReaction = reactionSummary.find((reaction) => reaction.key === normalizedReactionKey);
  const actorAlreadyReacted = existingReaction?.userIds.includes(normalizedActorId) ?? false;
  const nextReaction = existingReaction
    ? {
        ...existingReaction,
        label: existingReaction.label || resolveChannelMessageReactionLabel(normalizedReactionKey, label),
        userIds: actorAlreadyReacted
          ? existingReaction.userIds.filter((userId) => userId !== normalizedActorId)
          : [...existingReaction.userIds, normalizedActorId],
      }
    : {
        key: normalizedReactionKey,
        label: resolveChannelMessageReactionLabel(normalizedReactionKey, label),
        userIds: [normalizedActorId],
      };
  const nextReactionSummary = [
    ...reactionSummary.filter((reaction) => reaction.key !== normalizedReactionKey),
    nextReaction,
  ].filter((reaction) => reaction.userIds.length > 0);

  return {
    message: {
      ...message,
      reactionSummary: nextReactionSummary.length > 0 ? nextReactionSummary : undefined,
    },
    status: actorAlreadyReacted ? 'removed' : 'added',
  };
}

export function toggleChannelMessageUserFlag({
  actorId,
  flag,
  message,
}: ToggleChannelMessageUserFlagInput): {
  field: ChannelMessageUserFlagField;
  message: ChannelMessage;
  status: ChannelMessageUserFlagToggleStatus;
} {
  const normalizedActorId = actorId.trim();

  if (!normalizedActorId) {
    throw new Error('User flag actor is required.');
  }

  const field = channelMessageUserFlagFieldByFlag[flag];
  const currentUserIds = message[field] ?? [];
  const actorAlreadyFlagged = currentUserIds.includes(normalizedActorId);
  const nextUserIds = actorAlreadyFlagged
    ? currentUserIds.filter((userId) => userId !== normalizedActorId)
    : [...currentUserIds, normalizedActorId];

  return {
    field,
    message: {
      ...message,
      [field]: nextUserIds,
    },
    status: actorAlreadyFlagged ? 'removed' : 'added',
  };
}

export function editChannelMessage({
  actorId,
  content,
  message,
  now,
}: EditChannelMessageInput): ChannelMessage {
  const normalizedActorId = actorId.trim();
  const normalizedContent = content.trim();

  if (!normalizedActorId) {
    throw new Error('Message edit actor is required.');
  }

  if (!normalizedContent) {
    throw new Error('Message content is required.');
  }

  if (message.authorId !== normalizedActorId) {
    throw new Error('Only the message author can edit this message.');
  }

  return {
    ...message,
    content: normalizedContent,
    editedAt: now,
    editedById: normalizedActorId,
  };
}

export function deleteChannelMessage({
  actorId,
  message,
}: DeleteChannelMessageInput): ChannelMessage {
  const normalizedActorId = actorId.trim();

  if (!normalizedActorId) {
    throw new Error('Message delete actor is required.');
  }

  if (message.authorId !== normalizedActorId) {
    throw new Error('Only the message author can delete this message.');
  }

  return message;
}
