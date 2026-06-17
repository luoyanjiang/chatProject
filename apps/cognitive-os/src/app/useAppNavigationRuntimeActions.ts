import type { Channel } from '../domain/types';
import { createAppNavigationActions } from './appNavigationActions';
import {
  cognitiveOsApi,
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsResourceApi,
} from './appRuntime';
import { createWorkflowRuntimeActions } from './appWorkflowRuntimeActions';
import type { useAppSnapshotState } from './useAppSnapshotState';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;

export function useAppNavigationRuntimeActions({
  selectedChannel,
  snapshotState,
}: {
  selectedChannel: Channel;
  snapshotState: AppSnapshotState;
}) {
  const {
    activeChannelTab,
    applySnapshotToState,
    channelRows,
    ideaRows,
    organizationScope,
    selectedIdeaId,
    setActiveChannelLifecycleStage,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAuditEvents,
    setBackendResourceMutationReceipts,
    setChannelTreeExpansion,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setOrganizationScope,
    setSelectedChannelId,
    setSelectedIdeaId,
    setUserChannelPreferences,
    setWorkflowOutboxItems,
    userChannelPreferences,
  } = snapshotState;
  const canUseBackendWrites = cognitiveOsApiMode.mode === 'backend' && !snapshotState.isBackendOfflineFallback;

  const navigationActions = createAppNavigationActions({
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
  });
  const workflowRuntimeActions = createWorkflowRuntimeActions({
    api: cognitiveOsApi,
    applySnapshotToState,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    openWorkspaceView: navigationActions.openWorkspaceView,
    resourceApi: cognitiveOsResourceApi,
    setAuditEvents,
    setBackendResourceMutationReceipts,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setSelectedIdeaId,
    setWorkflowOutboxItems,
  });

  return {
    ...navigationActions,
    ...workflowRuntimeActions,
  };
}
