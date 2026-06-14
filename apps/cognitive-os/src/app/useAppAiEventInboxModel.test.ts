import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import { getVisibleReminderChannels } from './useAppAiEventInboxModel';

describe('getVisibleReminderChannels', () => {
  it('keeps the active channel plus joined or followed channels for reminder queue projection', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T14:00:00.000Z');
    const activeChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales') ?? snapshot.channels[0];
    const joinedChannel = {
      ...activeChannel,
      id: 'channel-joined',
      name: 'Joined',
    };
    const followedChannel = {
      ...activeChannel,
      id: 'channel-followed',
      name: 'Followed',
    };
    const hiddenChannel = {
      ...activeChannel,
      id: 'channel-hidden',
      name: 'Hidden',
    };

    const visibleChannels = getVisibleReminderChannels({
      activeChannel,
      channels: [hiddenChannel, followedChannel, joinedChannel, activeChannel],
      userChannelPreferences: {
        [followedChannel.id]: {
          channelId: followedChannel.id,
          isFollowed: true,
          isJoined: false,
          isPinned: false,
        },
        [hiddenChannel.id]: {
          channelId: hiddenChannel.id,
          isFollowed: false,
          isJoined: false,
          isPinned: false,
        },
        [joinedChannel.id]: {
          channelId: joinedChannel.id,
          isFollowed: false,
          isJoined: true,
          isPinned: false,
        },
      },
    });

    expect(visibleChannels.map((channel) => channel.id)).toEqual([
      'channel-followed',
      'channel-joined',
      activeChannel.id,
    ]);
  });
});
