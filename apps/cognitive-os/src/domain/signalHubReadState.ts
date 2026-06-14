import type { Channel, ChannelThread } from './types';
import type { UserChannelPreference } from './workspaceNavigation';

export interface SignalHubReadStateChannelSummary {
  channelId: string;
  channelLabel: string;
  followedUnreadThreadCount: number;
  latestThreadTitle?: string;
  latestUnreadAt?: string;
  unreadThreadCount: number;
}

export interface SignalHubReadStateOverview {
  channelSummaries: SignalHubReadStateChannelSummary[];
  followedUnreadThreadCount: number;
  latestUnreadAt?: string;
  unreadChannelCount: number;
  unreadThreadCount: number;
  visibleChannelCount: number;
}

export function getVisibleSignalHubChannels({
  activeChannel,
  channels,
  userChannelPreferences,
}: {
  activeChannel: Channel;
  channels: Channel[];
  userChannelPreferences: Record<string, UserChannelPreference>;
}) {
  const visibleById = new Map<string, Channel>();

  for (const candidate of channels) {
    if (candidate.status === 'Archived') {
      continue;
    }

    const preference = userChannelPreferences[candidate.id];
    if (candidate.id === activeChannel.id || preference?.isJoined || preference?.isFollowed) {
      visibleById.set(candidate.id, candidate);
    }
  }

  if (activeChannel.status !== 'Archived') {
    visibleById.set(activeChannel.id, activeChannel);
  }

  return [...visibleById.values()];
}

const latestTimestamp = (values: Array<string | undefined>) =>
  values.filter((value): value is string => Boolean(value)).sort((left, right) => right.localeCompare(left))[0];

const threadTimestamp = (thread: ChannelThread) => thread.lastReplyAt ?? thread.updatedAt ?? thread.createdAt;

export function buildSignalHubReadStateOverview({
  activeActorId,
  activeChannel,
  channels,
  threads,
  userChannelPreferences,
}: {
  activeActorId: string;
  activeChannel: Channel;
  channels: Channel[];
  threads: ChannelThread[];
  userChannelPreferences: Record<string, UserChannelPreference>;
}): SignalHubReadStateOverview {
  const visibleChannels = getVisibleSignalHubChannels({
    activeChannel,
    channels,
    userChannelPreferences,
  });
  const visibleChannelById = new Map(visibleChannels.map((channel) => [channel.id, channel]));
  const unreadThreads = threads.filter(
    (thread) =>
      thread.status !== 'archived' &&
      visibleChannelById.has(thread.channelId) &&
      thread.unreadByUserIds.includes(activeActorId),
  );
  const unreadThreadsByChannelId = unreadThreads.reduce<Map<string, ChannelThread[]>>((groups, thread) => {
    const channelThreads = groups.get(thread.channelId) ?? [];
    channelThreads.push(thread);
    groups.set(thread.channelId, channelThreads);
    return groups;
  }, new Map());

  const channelSummaries = [...unreadThreadsByChannelId.entries()]
    .map(([channelId, channelThreads]) => {
      const channel = visibleChannelById.get(channelId);
      const sortedThreads = [...channelThreads].sort((left, right) =>
        threadTimestamp(right).localeCompare(threadTimestamp(left)),
      );
      const latestThread = sortedThreads[0];

      return {
        channelId,
        channelLabel: channel?.name ?? channelId,
        followedUnreadThreadCount: channelThreads.filter((thread) => thread.followerIds.includes(activeActorId)).length,
        latestThreadTitle: latestThread?.title,
        latestUnreadAt: latestThread ? threadTimestamp(latestThread) : undefined,
        unreadThreadCount: channelThreads.length,
      };
    })
    .sort((left, right) => (right.latestUnreadAt ?? '').localeCompare(left.latestUnreadAt ?? ''));

  return {
    channelSummaries,
    followedUnreadThreadCount: channelSummaries.reduce(
      (total, summary) => total + summary.followedUnreadThreadCount,
      0,
    ),
    latestUnreadAt: latestTimestamp(channelSummaries.map((summary) => summary.latestUnreadAt)),
    unreadChannelCount: channelSummaries.length,
    unreadThreadCount: unreadThreads.length,
    visibleChannelCount: visibleChannels.length,
  };
}
