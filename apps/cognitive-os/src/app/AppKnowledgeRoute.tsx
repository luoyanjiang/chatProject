import { KnowledgeSyncView } from '../components/KnowledgeLearningViews';
import { cognitiveOsDemoToolsEnabled } from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppProjectDeliveryActions } from './useAppProjectDeliveryActions';
import type { useAppSignalHubActions } from './useAppSignalHubActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

interface AppKnowledgeRouteProps {
  models: ReturnType<typeof useAppWorkspaceModels>;
  projectDeliveryActions: ReturnType<typeof useAppProjectDeliveryActions>;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  signalHubActions: ReturnType<typeof useAppSignalHubActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

export function AppKnowledgeRoute({
  models,
  projectDeliveryActions,
  runtimeActions,
  signalHubActions,
  snapshotState,
}: AppKnowledgeRouteProps) {
  const { activeView, channelRows, organizationScope, userChannelPreferences } = snapshotState;
  const {
    channelScopedKnowledgeCandidates,
    isChannelPrimaryWorkspace,
    knowledgeInteractionInboxRows,
    organizationScopedKnowledgeCandidates,
    organizationScopeLabel,
    selectedChannel,
    selectedChannelScope,
    workOrderLearningEntries,
    workOrderLearningSummary,
  } = models;
  const {
    handleJoinChannel,
    handleOrganizationScopeChange,
    handleToggleFollowChannel,
    handleTogglePinChannel,
  } = runtimeActions;
  const { handleLearningSync } = projectDeliveryActions;
  const { handleKnowledgeReview, handleSimulateKnowledgePlatformCallback } = signalHubActions;

  if (activeView !== 'knowledge') {
    return null;
  }

  return (
    <KnowledgeSyncView
      candidates={isChannelPrimaryWorkspace ? channelScopedKnowledgeCandidates : organizationScopedKnowledgeCandidates}
      channels={channelRows}
      knowledgeInteractions={knowledgeInteractionInboxRows}
      learningEntries={workOrderLearningEntries}
      learningSummary={workOrderLearningSummary}
      demoToolsEnabled={cognitiveOsDemoToolsEnabled}
      organizationScope={isChannelPrimaryWorkspace ? selectedChannelScope : organizationScope}
      organizationScopeLabel={isChannelPrimaryWorkspace ? selectedChannel.name : organizationScopeLabel}
      userChannelPreferences={userChannelPreferences}
      onJoinChannel={handleJoinChannel}
      onLearningSync={handleLearningSync}
      onOrganizationScopeChange={handleOrganizationScopeChange}
      onReview={handleKnowledgeReview}
      onSimulateKnowledgeCallback={handleSimulateKnowledgePlatformCallback}
      onToggleFollowChannel={handleToggleFollowChannel}
      onTogglePinChannel={handleTogglePinChannel}
    />
  );
}
