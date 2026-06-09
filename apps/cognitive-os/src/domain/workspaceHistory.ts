import type { ChannelWorkspaceTabKey, WorkspaceViewKey } from './workspaceNavigation';

export type SlackWorkspaceHistoryEntry = {
  channelTab: ChannelWorkspaceTabKey;
  id: string;
  label: string;
  view: WorkspaceViewKey;
};

export type SlackWorkspaceHistoryState = {
  currentIndex: number;
  entries: SlackWorkspaceHistoryEntry[];
};

export const createEmptySlackWorkspaceHistory = (): SlackWorkspaceHistoryState => ({
  currentIndex: -1,
  entries: [],
});
