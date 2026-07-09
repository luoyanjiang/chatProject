import type { Dispatch, SetStateAction } from 'react';
import type {
  CollapsibleChannelNavigationGroupKey,
  ChannelNavigationGroupKey,
  ChannelTreeExpansionState,
} from '../domain/channelNavigation';
import {
  resolveChannelNavigationGroup,
  toggleChannelTreeGroup,
} from '../domain/channelNavigation';
import type {
  Channel,
  ChannelSmartLinkKey,
  IdeaRecord,
} from '../domain/types';
import {
  createDefaultChannelPreference,
  createSourceChannelOrganizationScope,
  filterRowsByOrganizationScope,
  isChannelLifecycleStageTab,
  isChannelModuleView,
  resolveChannelDefaultWorkspaceTab,
  resolveChannelTabFromSmartLink,
  resolveChannelTabFromView,
  resolveSmartLinkForChannelTab,
  resolveWorkspaceViewForChannelTab,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
  type PrimaryWorkspaceKey,
  type UserChannelPreference,
} from '../domain/workspaceNavigation';
import type { ViewKey } from './appNavigationModel';

interface CreateAppNavigationActionsOptions {
  activeChannelTab: ChannelWorkspaceTabKey;
  channelRows: Channel[];
  ideaRows: IdeaRecord[];
  organizationScope: OrganizationScope;
  selectedChannel: Channel;
  selectedIdeaId: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  setActiveChannelLifecycleStage: Dispatch<SetStateAction<ChannelLifecycleStageKey>>;
  setActiveChannelNavigationGroup: Dispatch<SetStateAction<ChannelNavigationGroupKey>>;
  setActiveChannelSmartLink: Dispatch<SetStateAction<ChannelSmartLinkKey>>;
  setActiveChannelTab: Dispatch<SetStateAction<ChannelWorkspaceTabKey>>;
  setActiveView: Dispatch<SetStateAction<ViewKey>>;
  setChannelTreeExpansion: Dispatch<SetStateAction<ChannelTreeExpansionState>>;
  setIsAiEventPanelDismissed: Dispatch<SetStateAction<boolean>>;
  setIsAiEventPanelOpen: Dispatch<SetStateAction<boolean>>;
  setOrganizationScope: Dispatch<SetStateAction<OrganizationScope>>;
  setSelectedChannelId: Dispatch<SetStateAction<string>>;
  setSelectedIdeaId: Dispatch<SetStateAction<string>>;
  setUserChannelPreferences: Dispatch<SetStateAction<Record<string, UserChannelPreference>>>;
}

export function createAppNavigationActions({
  activeChannelTab,
  channelRows,
  ideaRows,
  organizationScope,
  selectedChannel,
  selectedIdeaId,
  userChannelPreferences,
  setActiveChannelLifecycleStage,
  setActiveChannelNavigationGroup,
  setActiveChannelSmartLink,
  setActiveChannelTab,
  setActiveView,
  setChannelTreeExpansion,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
  setOrganizationScope,
  setSelectedChannelId,
  setSelectedIdeaId,
  setUserChannelPreferences,
}: CreateAppNavigationActionsOptions) {
  const selectIdeaForOrganizationScope = (scope: OrganizationScope, focusIdeaId?: string) => {
    const scopedIdeas = filterRowsByOrganizationScope(ideaRows, scope, userChannelPreferences);
    const focusedIdea = focusIdeaId ? scopedIdeas.find((idea) => idea.id === focusIdeaId) : undefined;
    const selectedIdeaInScope = scopedIdeas.find((idea) => idea.id === selectedIdeaId);
    const nextIdea = focusedIdea ?? selectedIdeaInScope ?? scopedIdeas[0];

    if (nextIdea) {
      setSelectedIdeaId(nextIdea.id);
    }
  };

  const handleOrganizationScopeChange = (scope: OrganizationScope, focusIdeaId?: string) => {
    setOrganizationScope(scope);
    selectIdeaForOrganizationScope(scope, focusIdeaId);
  };

  const focusChannelScope = (channelId: string, focusIdeaId?: string) => {
    const scope = createSourceChannelOrganizationScope(channelId);
    setOrganizationScope(scope);
    selectIdeaForOrganizationScope(scope, focusIdeaId);
  };

  const updateChannelPreference = (
    channelId: string,
    updater: (preference: UserChannelPreference) => UserChannelPreference,
  ) => {
    setUserChannelPreferences((current) => {
      const previous = current[channelId] ?? createDefaultChannelPreference(channelId);
      return {
        ...current,
        [channelId]: updater(previous),
      };
    });
  };

  const markChannelVisited = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      lastVisitedAt: new Date().toISOString(),
    }));
  };

  const applyChannelWorkspaceTab = (tab: ChannelWorkspaceTabKey) => {
    const nextView = resolveWorkspaceViewForChannelTab(tab);
    const smartLink = resolveSmartLinkForChannelTab(tab);

    setActiveView(nextView);
    setActiveChannelTab(tab);
    setActiveChannelLifecycleStage(isChannelLifecycleStageTab(tab) ? tab : 'summary');
    setActiveChannelSmartLink(smartLink ?? 'summary');
  };

  const handleJoinChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isJoined: true,
      lastVisitedAt: new Date().toISOString(),
    }));
  };

  const handleToggleFollowChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isFollowed: !preference.isFollowed,
    }));
  };

  const handleTogglePinChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isPinned: !preference.isPinned,
    }));
  };

  const openWorkspaceView = (
    view: ViewKey,
    options: {
      focusIdeaId?: string;
      channelTab?: ChannelWorkspaceTabKey;
      organizationScope?: OrganizationScope;
      preserveOrganizationScope?: boolean;
    } = {},
  ) => {
    if (
      view === 'agents' ||
      view === 'assistant' ||
      view === 'directory' ||
      view === 'dms' ||
      view === 'huddles' ||
      view === 'inbox' ||
      view === 'jobs' ||
      view === 'search' ||
      view === 'context' ||
      view === 'settings'
    ) {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      setActiveView(view);
      return;
    }

    if (view === 'radar') {
      setActiveView('radar');
      return;
    }

    if (view === 'channelManagement') {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      setActiveChannelNavigationGroup('management');
      setActiveView(view);
      return;
    }

    if (isChannelModuleView(view)) {
      const nextScope =
        options.organizationScope ??
        (options.preserveOrganizationScope ? organizationScope : createSourceChannelOrganizationScope(selectedChannel.id));
      const channelTab = options.channelTab ?? resolveChannelTabFromView(view, activeChannelTab);
      const smartLink = resolveSmartLinkForChannelTab(channelTab);

      setActiveView(view);
      setActiveChannelTab(channelTab);
      if (isChannelLifecycleStageTab(channelTab)) {
        setActiveChannelLifecycleStage(channelTab);
      }
      setOrganizationScope(nextScope);
      if (smartLink) {
        setActiveChannelSmartLink(smartLink);
      }
      if (view === 'ideas' || options.focusIdeaId || nextScope.kind === 'source_channel') {
        selectIdeaForOrganizationScope(nextScope, options.focusIdeaId);
      }
      return;
    }

    if (view === 'actions' || view === 'diff') {
      setActiveView('channels');
      setActiveChannelTab('summary');
      setActiveChannelLifecycleStage('summary');
      setActiveChannelSmartLink(view);
      focusChannelScope(selectedChannel.id);
      return;
    }

    const channelTab = resolveChannelTabFromView(view, activeChannelTab);
    const smartLink = resolveSmartLinkForChannelTab(channelTab);
    setActiveView('channels');
    setActiveChannelTab(channelTab);
    if (isChannelLifecycleStageTab(channelTab)) {
      setActiveChannelLifecycleStage(channelTab);
    }
    if (smartLink) {
      setActiveChannelSmartLink(smartLink);
    }
  };

  const handleChannelSelect = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);

    if (channel) {
      const group = resolveChannelNavigationGroup(channel);
      setActiveChannelNavigationGroup(group);
      setChannelTreeExpansion((current) => ({
        ...current,
        [group]: true,
      }));
    }

    setSelectedChannelId(channelId);
    applyChannelWorkspaceTab(resolveChannelDefaultWorkspaceTab(channel));
    focusChannelScope(channelId);
    markChannelVisited(channelId);
  };

  const handleToggleChannelTreeBranch = (group: CollapsibleChannelNavigationGroupKey) => {
    setActiveChannelNavigationGroup(group);
    setChannelTreeExpansion((current) => toggleChannelTreeGroup(current, group));
  };

  const handleChannelTabSelect = (tab: ChannelWorkspaceTabKey) => {
    const nextView = resolveWorkspaceViewForChannelTab(tab);
    const smartLink = resolveSmartLinkForChannelTab(tab);
    setActiveChannelTab(tab);
    if (isChannelLifecycleStageTab(tab)) {
      setActiveChannelLifecycleStage(tab);
    }
    if (nextView !== 'channels') {
      openWorkspaceView(nextView, {
        channelTab: tab,
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
        preserveOrganizationScope: true,
      });
      return;
    }

    setActiveView('channels');
    focusChannelScope(selectedChannel.id);
    if (smartLink) {
      setActiveChannelSmartLink(smartLink);
      return;
    }

    if (tab === 'discussion') {
      setActiveChannelSmartLink('summary');
    }
  };

  const handlePrimaryWorkspaceSelect = (workspace: PrimaryWorkspaceKey) => {
    if (workspace === 'settings') {
      openWorkspaceView('settings');
      return;
    }

    if (workspace === 'inbox') {
      openWorkspaceView('inbox');
      return;
    }

    if (workspace === 'dms') {
      openWorkspaceView('dms');
      return;
    }

    if (workspace === 'huddles') {
      openWorkspaceView('huddles');
      return;
    }

    if (workspace === 'directory') {
      openWorkspaceView('directory');
      return;
    }

    if (workspace === 'search') {
      openWorkspaceView('search');
      return;
    }

    if (workspace === 'opportunities') {
      openWorkspaceView('radar');
      return;
    }

    if (workspace === 'agents') {
      openWorkspaceView('agents');
      return;
    }

    setActiveChannelNavigationGroup(resolveChannelNavigationGroup(selectedChannel));
    applyChannelWorkspaceTab(resolveChannelDefaultWorkspaceTab(selectedChannel));
    focusChannelScope(selectedChannel.id);
  };

  const handleChannelSmartLinkChange = (smartLink: ChannelSmartLinkKey) => {
    const channelTab = resolveChannelTabFromSmartLink(smartLink);
    setActiveView('channels');
    setActiveChannelTab(channelTab);
    if (isChannelLifecycleStageTab(channelTab)) {
      setActiveChannelLifecycleStage(channelTab);
    }
    setActiveChannelSmartLink(smartLink);
  };

  return {
    focusChannelScope,
    handleChannelSelect,
    handleChannelSmartLinkChange,
    handleChannelTabSelect,
    handleJoinChannel,
    handleOrganizationScopeChange,
    handlePrimaryWorkspaceSelect,
    handleToggleChannelTreeBranch,
    handleToggleFollowChannel,
    handleTogglePinChannel,
    openWorkspaceView,
  };
}
