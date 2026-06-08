import {
  EmptyChannelIdeaState,
} from '../components/ChannelInsightPanels';
import { IdeaCenterView } from '../components/IdeaCenterView';
import type { useAppChannelWorkspaceActions } from './useAppChannelWorkspaceActions';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppProjectDeliveryActions } from './useAppProjectDeliveryActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

interface AppIdeaRouteProps {
  channelWorkspaceActions: ReturnType<typeof useAppChannelWorkspaceActions>;
  models: ReturnType<typeof useAppWorkspaceModels>;
  projectDeliveryActions: ReturnType<typeof useAppProjectDeliveryActions>;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

export function AppIdeaRoute({
  channelWorkspaceActions,
  models,
  projectDeliveryActions,
  runtimeActions,
  snapshotState,
}: AppIdeaRouteProps) {
  const { activeView, agentRuntimeRuns, channelRows, setSelectedIdeaId, userChannelPreferences } = snapshotState;
  const {
    activeIdeaOwnerCandidates,
    activeWorkflowIdea,
    channelScopedIdeas,
    connectorReceipt,
    effectivePostLaunchAnalysis,
    effectivePostLaunchReviewSession,
    effectiveProductionStatusRecord,
    effectiveReviewKnowledgeIntakePackage,
    handoffOperationTimeline,
    ideaDetailView,
    ideaResearchDossier,
    projectHandoff,
    readiness,
    selectedChannel,
    selectedChannelScope,
  } = models;
  const {
    handleJoinChannel,
    handleOrganizationScopeChange,
    handleToggleFollowChannel,
    handleTogglePinChannel,
    openWorkspaceView,
  } = runtimeActions;
  const {
    handleIdeaDiscussionMessageExtraction,
    handleIdeaDiscussionMessageSend,
  } = channelWorkspaceActions;
  const {
    handleAcceptAgentResearchArtifact,
    handleAssignIdeaOwner,
    handleCompleteIdeaResearch,
    handleQueueAgentArtifactQualityRemediation,
    handleQueueResearchPlaybookTaskAction,
    handleQueueValidationExperimentAction,
    handleRunIdeaAgentResearch,
  } = projectDeliveryActions;

  if (activeView !== 'ideas') {
    return null;
  }

  if (channelScopedIdeas.length === 0) {
    return <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="Idea 池" />;
  }

  return (
    <IdeaCenterView
      channels={channelRows}
      ideas={channelScopedIdeas}
      agentRuntimeRuns={agentRuntimeRuns}
      organizationScope={selectedChannelScope}
      organizationScopeLabel={selectedChannel.name}
      connectorReceipt={connectorReceipt}
      handoffOperationTimeline={handoffOperationTimeline}
      handoffPayload={projectHandoff}
      handoffTargetSystem={snapshotState.handoffTargetSystem}
      ideaDetail={ideaDetailView}
      postLaunchAnalysis={effectivePostLaunchAnalysis}
      productionStatusRecord={effectiveProductionStatusRecord}
      researchDossier={ideaResearchDossier}
      readiness={readiness}
      reviewKnowledgeIntakePackage={effectiveReviewKnowledgeIntakePackage}
      reviewSession={effectivePostLaunchReviewSession}
      selectedIdea={activeWorkflowIdea}
      selectedIdeaId={activeWorkflowIdea.id}
      userChannelPreferences={userChannelPreferences}
      ownerCandidates={activeIdeaOwnerCandidates}
      onAssignOwner={handleAssignIdeaOwner}
      onAcceptResearchArtifact={handleAcceptAgentResearchArtifact}
      onCompleteResearch={handleCompleteIdeaResearch}
      onExtractIdeaMessage={handleIdeaDiscussionMessageExtraction}
      onJoinChannel={handleJoinChannel}
      onOpenPackage={() => openWorkspaceView('package', { preserveOrganizationScope: true })}
      onOrganizationScopeChange={handleOrganizationScopeChange}
      onQueueArtifactQualityRemediation={handleQueueAgentArtifactQualityRemediation}
      onQueueExperimentAction={handleQueueValidationExperimentAction}
      onQueueResearchTaskAction={handleQueueResearchPlaybookTaskAction}
      onRunAiResearch={handleRunIdeaAgentResearch}
      onSendIdeaMessage={handleIdeaDiscussionMessageSend}
      onToggleFollowChannel={handleToggleFollowChannel}
      onTogglePinChannel={handleTogglePinChannel}
      setSelectedIdeaId={setSelectedIdeaId}
      showScopeBar={false}
    />
  );
}
