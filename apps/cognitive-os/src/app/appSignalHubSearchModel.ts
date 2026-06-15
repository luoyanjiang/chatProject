import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  buildSignalHubSearchIndex,
  buildSignalHubSearchPermissionTrace,
} from '../domain/signalHubSearch';
import type { Channel } from '../domain/types';
import type { UserChannelPreference } from '../domain/workspaceNavigation';

export function buildSignalHubSearchViewModel({
  channelRows,
  selectedChannelId,
  snapshot,
  userChannelPreferences,
}: {
  channelRows: Channel[];
  selectedChannelId: string;
  snapshot: CognitiveOsSnapshot;
  userChannelPreferences: Record<string, UserChannelPreference>;
}) {
  const visibleChannelIds = Array.from(
    new Set(
      channelRows
        .filter((channel) => {
          const preference = userChannelPreferences[channel.id];

          return channel.id === selectedChannelId || preference?.isJoined || preference?.isFollowed;
        })
        .map((channel) => channel.id),
    ),
  );

  return {
    signalHubSearchIndex: buildSignalHubSearchIndex(snapshot, {
      selectedChannelId,
      visibleChannelIds,
    }),
    signalHubSearchPermissionTraceForQuery: (query: string) =>
      buildSignalHubSearchPermissionTrace(snapshot, {
        query,
        selectedChannelId,
        visibleChannelIds,
      }),
  };
}
