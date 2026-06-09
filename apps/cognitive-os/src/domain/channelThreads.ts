import type { ChannelMessage, ChannelThread } from './types';

export interface BuildChannelThreadInput {
  actorId: string;
  now: string;
  rootMessage: ChannelMessage;
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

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

export function resolveChannelThread(thread: ChannelThread, now: string): ChannelThread {
  return {
    ...thread,
    status: 'resolved',
    updatedAt: now,
  };
}
