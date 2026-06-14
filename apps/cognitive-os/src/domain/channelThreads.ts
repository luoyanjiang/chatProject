import type { ChannelMessage, ChannelThread } from './types';

export interface BuildChannelThreadInput {
  actorId: string;
  now: string;
  rootMessage: ChannelMessage;
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export interface ChannelThreadSummaryCitation {
  sourceRef: string;
  authorName: string;
  excerpt: string;
  classification: 'directly_sourced';
}

export interface ChannelThreadSummary {
  directSummary: string;
  inference: string;
  openQuestion: string;
  citations: ChannelThreadSummaryCitation[];
}

export interface BuildChannelThreadSummaryInput {
  rootMessage: ChannelMessage;
  replies: ChannelMessage[];
}

export interface BuildChannelThreadSourceRefsInput {
  replies?: ChannelMessage[];
  rootMessage: ChannelMessage;
  thread: ChannelThread;
}

export type ChannelThreadFollowToggleStatus = 'followed' | 'unfollowed';

const normalizeExcerpt = (content: string) => content.trim().replace(/\s+/g, ' ');

const pickThreadFocus = (messages: ChannelMessage[]) => {
  const combinedContent = messages.map((message) => message.content).join(' ');

  if (/roi/i.test(combinedContent) && combinedContent.includes('材料')) {
    return 'ROI 材料';
  }

  if (combinedContent.includes('预算')) {
    return '预算审批';
  }

  if (combinedContent.includes('客户')) {
    return '客户证据';
  }

  return '当前讨论主题';
};

export function buildChannelThread({ actorId, now, rootMessage }: BuildChannelThreadInput): ChannelThread {
  return {
    id: `thread-${rootMessage.id}`,
    channelId: rootMessage.channelId,
    rootMessageId: rootMessage.id,
    title: rootMessage.content.slice(0, 48),
    participantIds: unique([rootMessage.authorId, actorId]),
    followerIds: unique([actorId]),
    replyCount: 0,
    unreadByUserIds: [],
    status: 'active',
    linkedSignalIds: [],
    linkedIdeaIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function buildChannelThreadSourceRefs({
  replies = [],
  rootMessage,
  thread,
}: BuildChannelThreadSourceRefsInput): string[] {
  return unique([`thread:${thread.id}`, `message:${rootMessage.id}`, ...replies.map((reply) => `message:${reply.id}`)]);
}

export function buildChannelThreadSummary({ rootMessage, replies }: BuildChannelThreadSummaryInput): ChannelThreadSummary {
  const visibleMessages = [rootMessage, ...replies].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const latestReply = replies.at(-1);
  const focus = pickThreadFocus(visibleMessages);

  return {
    directSummary: `共整理 ${visibleMessages.length} 条可见消息，根消息由 ${rootMessage.authorName} 提出，最新补充来自 ${
      latestReply?.authorName ?? rootMessage.authorName
    }。`,
    inference: `这条线程主要围绕${focus}的可复述证据与下一步补充材料展开，结论仍需人工确认。`,
    openQuestion: `需要确认${focus}是否已有足够客户证据、负责人和后续沉淀位置。`,
    citations: visibleMessages.map((message) => ({
      sourceRef: `message:${message.id}`,
      authorName: message.authorName,
      excerpt: normalizeExcerpt(message.content),
      classification: 'directly_sourced',
    })),
  };
}

export function followChannelThread(thread: ChannelThread, actorId: string, now: string): ChannelThread {
  return {
    ...thread,
    followerIds: unique([...thread.followerIds, actorId]),
    updatedAt: now,
  };
}

export function unfollowChannelThread(thread: ChannelThread, actorId: string, now: string): ChannelThread {
  return {
    ...thread,
    followerIds: thread.followerIds.filter((followerId) => followerId !== actorId),
    updatedAt: now,
  };
}

export function toggleChannelThreadFollow(
  thread: ChannelThread,
  actorId: string,
  now: string,
): { status: ChannelThreadFollowToggleStatus; thread: ChannelThread } {
  const isFollowing = thread.followerIds.includes(actorId);

  return {
    status: isFollowing ? 'unfollowed' : 'followed',
    thread: isFollowing ? unfollowChannelThread(thread, actorId, now) : followChannelThread(thread, actorId, now),
  };
}

export function markChannelThreadRead(thread: ChannelThread, actorId: string, now: string): ChannelThread {
  return {
    ...thread,
    unreadByUserIds: thread.unreadByUserIds.filter((userId) => userId !== actorId),
    readReceiptsByUserId: {
      ...thread.readReceiptsByUserId,
      [actorId]: {
        actorId,
        readAt: now,
        threadId: thread.id,
      },
    },
    updatedAt: now,
  };
}

export function resolveChannelThread(thread: ChannelThread, now: string): ChannelThread {
  return {
    ...thread,
    status: 'resolved',
    updatedAt: now,
  };
}
