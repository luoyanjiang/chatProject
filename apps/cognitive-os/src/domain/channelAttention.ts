import type { ActionItem, Channel, ChannelDiscussion, ChannelThread } from './types';
import type { UserChannelPreference } from './workspaceNavigation';

export interface ChannelAttentionRailItem {
  key: 'unread' | 'followed_threads' | 'pending' | 'favorites';
  label: string;
  count: number;
  targetView: 'channels';
}

export interface BuildChannelAttentionRailInput {
  actorId: string;
  actions: ActionItem[];
  channels: Channel[];
  discussions: ChannelDiscussion[];
  preferences: Record<string, UserChannelPreference>;
  threads: ChannelThread[];
}

export function buildChannelAttentionRail(input: BuildChannelAttentionRailInput): ChannelAttentionRailItem[] {
  const knownChannelIds = new Set(input.channels.map((channel) => channel.id));
  const unreadChannelIds = new Set(
    input.threads
      .filter((thread) => knownChannelIds.has(thread.channelId) && thread.unreadByUserIds.includes(input.actorId))
      .map((thread) => thread.channelId),
  );
  const followedThreadCount = input.threads.filter(
    (thread) => thread.status !== 'archived' && thread.followerIds.includes(input.actorId),
  ).length;
  const pendingActionCount = input.actions.filter(
    (action) => action.status === 'NeedsHuman' || action.status === 'Suggested',
  ).length;
  const pendingDiscussionCount = input.discussions.filter(
    (discussion) => discussion.status === 'decision_pending' && discussion.participantIds.includes(input.actorId),
  ).length;
  const favoriteCount = Object.values(input.preferences).filter((preference) => preference.isPinned).length;

  return [
    {
      key: 'unread',
      label: '我的未读',
      count: unreadChannelIds.size,
      targetView: 'channels',
    },
    {
      key: 'followed_threads',
      label: '我关注的线程',
      count: followedThreadCount,
      targetView: 'channels',
    },
    {
      key: 'pending',
      label: '待我处理',
      count: pendingActionCount + pendingDiscussionCount,
      targetView: 'channels',
    },
    {
      key: 'favorites',
      label: '收藏',
      count: favoriteCount,
      targetView: 'channels',
    },
  ];
}
