import { describe, expect, it } from 'vitest';
import type { Channel, ChannelThread } from './types';
import type { UserChannelPreference } from './workspaceNavigation';
import { buildSignalHubReadStateOverview } from './signalHubReadState';

const activeActorId = 'member-sales-owner';

const baseChannel: Channel = {
  aiMode: '协作',
  id: 'channel-sales',
  members: 4,
  name: 'Sales',
  status: 'Active',
  summary: '销售频道',
  type: '领域型',
};

const channel = (id: string, name: string, status: Channel['status'] = 'Active'): Channel => ({
  ...baseChannel,
  id,
  name,
  status,
});

const unreadThread = ({
  channelId,
  followerIds = [],
  id,
  status = 'active',
  title,
  updatedAt,
}: {
  channelId: string;
  followerIds?: string[];
  id: string;
  status?: ChannelThread['status'];
  title: string;
  updatedAt: string;
}): ChannelThread => ({
  channelId,
  createdAt: updatedAt,
  followerIds,
  id,
  lastReplyAt: updatedAt,
  linkedIdeaIds: [],
  linkedSignalIds: [],
  participantIds: [activeActorId],
  replyCount: 1,
  rootMessageId: `message-${id}`,
  status,
  title,
  unreadByUserIds: [activeActorId],
  updatedAt,
});

const preference = (
  channelId: string,
  overrides: Partial<Pick<UserChannelPreference, 'isFollowed' | 'isJoined'>> = {},
): UserChannelPreference => ({
  channelId,
  isFollowed: false,
  isJoined: false,
  isPinned: false,
  ...overrides,
});

describe('buildSignalHubReadStateOverview', () => {
  it('summarizes unread threads across visible channels without leaking hidden channel state', () => {
    const activeChannel = channel('channel-sales', 'Sales');
    const followedChannel = channel('channel-followed', 'Followed');
    const joinedChannel = channel('channel-joined', 'Joined');
    const hiddenChannel = channel('channel-hidden', 'Hidden');
    const archivedChannel = channel('channel-archived', 'Archived', 'Archived');

    const overview = buildSignalHubReadStateOverview({
      activeActorId,
      activeChannel,
      channels: [hiddenChannel, followedChannel, joinedChannel, activeChannel, archivedChannel],
      threads: [
        unreadThread({
          channelId: activeChannel.id,
          followerIds: [activeActorId],
          id: 'thread-active-roi',
          title: 'ROI 证据更新',
          updatedAt: '2026-06-14T10:02:00.000Z',
        }),
        unreadThread({
          channelId: followedChannel.id,
          id: 'thread-followed-callback',
          title: '客户回调升级',
          updatedAt: '2026-06-14T10:05:00.000Z',
        }),
        unreadThread({
          channelId: hiddenChannel.id,
          id: 'thread-hidden-margin',
          title: 'secretMargin 私有讨论',
          updatedAt: '2026-06-14T10:06:00.000Z',
        }),
        unreadThread({
          channelId: archivedChannel.id,
          id: 'thread-archived',
          title: '归档频道未读',
          updatedAt: '2026-06-14T10:07:00.000Z',
        }),
        unreadThread({
          channelId: followedChannel.id,
          id: 'thread-followed-archived',
          status: 'archived',
          title: '已归档线程',
          updatedAt: '2026-06-14T10:08:00.000Z',
        }),
      ],
      userChannelPreferences: {
        [archivedChannel.id]: preference(archivedChannel.id, { isJoined: true }),
        [followedChannel.id]: preference(followedChannel.id, { isFollowed: true }),
        [hiddenChannel.id]: preference(hiddenChannel.id),
        [joinedChannel.id]: preference(joinedChannel.id, { isJoined: true }),
      },
    });

    expect(overview).toMatchObject({
      followedUnreadThreadCount: 1,
      latestUnreadAt: '2026-06-14T10:05:00.000Z',
      unreadChannelCount: 2,
      unreadThreadCount: 2,
      visibleChannelCount: 3,
    });
    expect(overview.channelSummaries.map((summary) => summary.channelId)).toEqual([
      'channel-followed',
      'channel-sales',
    ]);
    expect(overview.channelSummaries[0]).toMatchObject({
      channelLabel: 'Followed',
      followedUnreadThreadCount: 0,
      latestThreadTitle: '客户回调升级',
      unreadThreadCount: 1,
    });
    expect(overview.channelSummaries.some((summary) => summary.channelLabel.includes('secretMargin'))).toBe(false);
  });
});
