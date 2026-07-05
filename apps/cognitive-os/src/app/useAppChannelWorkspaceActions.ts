import { createChannelArtifactActions } from './appChannelArtifactActions';
import { createChannelAgentUsageActions } from './appChannelAgentUsageActions';
import { createChannelCanvasActionPacketActions } from './appChannelCanvasActionPacketActions';
import { createChannelContentReviewActions } from './appChannelContentReviewActions';
import { createChannelDerivedArtifactActions } from './appChannelDerivedArtifactActions';
import { createChannelExternalInsightActions } from './appChannelExternalInsightActions';
import { createChannelHuddleActions } from './appChannelHuddleActions';
import { createChannelMessageQuickActions } from './appChannelMessageQuickActions';
import { createChannelMessageSendActions } from './appChannelMessageSendActions';
import { createChannelParticipantActions } from './appChannelParticipantActions';
import { createChannelWorkflowCommandActions } from './appChannelWorkflowCommandActions';
import { createProjectInitiationReviewVoteActions } from './appProjectInitiationReviewVoteActions';
import { createProjectKnowledgeReturnActions } from './appProjectKnowledgeReturnActions';
import { createIdeaDiscussionActions } from './appIdeaDiscussionActions';
import { createSignalHubSearchResultActions } from './appSignalHubSearchResultActions';
import {
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsResourceApi,
} from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';
import { createSourceChannelOrganizationScope } from '../domain/workspaceNavigation';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;
type AppWorkspaceModels = ReturnType<typeof useAppWorkspaceModels>;
type AppNavigationRuntimeActions = ReturnType<typeof useAppNavigationRuntimeActions>;

export function useAppChannelWorkspaceActions({
  models,
  runtimeActions,
  snapshotState,
}: {
  models: AppWorkspaceModels;
  runtimeActions: AppNavigationRuntimeActions;
  snapshotState: AppSnapshotState;
}) {
  const {
    actions,
    applySnapshotToState,
    channelCanvasBlocks,
    channelCanvases,
    channelHuddleNotes,
    channelIdeaCandidateStatuses,
    channelKnowledgePacketStatuses,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelPinnedItems,
    channelRows,
    cognitiveDiffRows,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    ideaRows,
    knowledgeCandidates,
    opportunityRows,
    setActions,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setAgentFeedbackRecords,
    setAgentRecommendationProposals,
    setBackendResourceMutationReceipts,
    setChannelCanvasBlocks,
    setChannelCanvases,
    setChannelDiscussions,
    setChannelHuddleNotes,
    setChannelIdeaCandidateFeedbackCounts,
    setChannelIdeaCandidateStatuses,
    setChannelKnowledgePacketStatuses,
    setChannelListItems,
    setChannelLists,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelPinnedItems,
    setChannelRows,
    setChannelThreads,
    setCognitiveDiffRows,
    setExternalInformationSourceRows,
    setExternalScannerJobRows,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setKnowledgeCandidates,
    setOpportunityRows,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusItemId,
    setSelectedIdeaId,
    setSignalRows,
    signalRows,
    topicRows,
  } = snapshotState;
  const {
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
    openWorkspaceView,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
  } = runtimeActions;
  const {
    activeWorkflowIdea,
    channelActor,
    channelIdeaCandidate,
    channelKnowledgePacket,
    channelWorkspace,
    ideaResearchDossier,
    selectedChannel,
    signalLinkedChannelMessageIds,
  } = models;
  const canUseBackendWrites = cognitiveOsApiMode.mode === 'backend' && !snapshotState.isBackendOfflineFallback;

  const channelArtifactActions = createChannelArtifactActions({
    addAuditEvent,
    channelActor,
    channelCanvasBlocks,
    channelListItems,
    channelLists,
    channelPinnedItems,
    channelWorkspace,
    persistBackendResourceMutation,
    selectedChannel,
    setActiveChannelTab,
    setChannelCanvasBlocks,
    setChannelCanvases,
    setChannelListItems,
    setChannelLists,
    setChannelPinnedItems,
  });

  const channelCanvasActionPacketActions = createChannelCanvasActionPacketActions({
    addAuditEvent,
    channelActor,
    persistBackendResourceMutation,
    selectedChannel,
    setOpportunityRows,
  });

  const humanChannelActor =
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
  const aiChannelActor = channelWorkspace.aiParticipants[0];

  const channelMessageSendActions = createChannelMessageSendActions({
    addAuditEvent,
    aiActor: aiChannelActor,
    applySnapshotToState,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    commandApi: cognitiveOsCommandApi,
    humanActor: humanChannelActor,
    isBackendMode: canUseBackendWrites,
    resourceApi: cognitiveOsResourceApi,
    selectedChannel,
    setChannelMessageRows,
    setChannelThreads,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
  });

  const channelMessageQuickActions = createChannelMessageQuickActions({
    addAuditEvent,
    applySnapshotToState,
    channelActor,
    channelRows,
    channelWorkspaceAdmins: channelWorkspace.admins,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    selectedChannel,
    setChannelDiscussions,
    setChannelMessageRows,
    setChannelPinnedItems,
    setChannelThreads,
    setSignalRows,
    signalLinkedChannelMessageIds,
    topicRows,
  });

  const channelDerivedArtifactActions = createChannelDerivedArtifactActions({
    addAuditEvent,
    applySnapshotToState,
    channelActor,
    channelCanvasBlocks,
    channelListItems,
    channelWorkspace,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    persistBackendResourceMutation,
    selectedChannel,
    setActiveChannelTab,
    setChannelCanvasBlocks,
    setChannelCanvases,
    setChannelListItems,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusItemId,
    signalRows,
  });

  const channelWorkflowCommandActions = createChannelWorkflowCommandActions({
    actions,
    activeWorkflowIdea,
    addAuditEvent,
    applySnapshotToState,
    applyWorkflowEffects,
    canUseBackendCommand: Boolean(cognitiveOsResourceApi && canUseBackendWrites),
    channelActor,
    channelCanvasBlocks,
    channelIdeaCandidateStatuses,
    channelWorkspace,
    commandApi: cognitiveOsCommandApi,
    createLocalChannelCommandMessage: channelMessageSendActions.createLocalChannelCommandMessage,
    enqueueOutboxItems,
    handleChannelMessageSend: channelMessageSendActions.handleChannelMessageSend,
    handleCreateExperimentListItemFromMessage:
      channelDerivedArtifactActions.handleCreateExperimentListItemFromMessage,
    ideaResearchDossier,
    ideaRows,
    knowledgeCandidates,
    markChannelMessageAsSignal: channelMessageQuickActions.markChannelMessageAsSignal,
    openIdeaWorkspace: (ideaId, organizationChannelId) =>
      openWorkspaceView('ideas', {
        focusIdeaId: ideaId,
        organizationScope: createSourceChannelOrganizationScope(organizationChannelId),
      }),
    persistBackendResourceMutation,
    selectedChannel,
    setActions,
    setActiveChannelTab,
    setChannelCanvasBlocks,
    setChannelDiscussions,
    setChannelIdeaCandidateStatuses,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setKnowledgeCandidates,
    setSelectedIdeaId,
  });

  const channelHuddleActions = createChannelHuddleActions({
    addAuditEvent,
    applySnapshotToState,
    channelActor,
    channelHuddleNotes,
    channelListItems,
    channelWorkspace,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    opportunityRows,
    selectedChannel,
    setChannelHuddleNotes,
    setChannelListItems,
    setOpportunityRows,
  });

  const channelAgentUsageActions = createChannelAgentUsageActions({
    addAuditEvent,
    applySnapshotToState,
    channelActor,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    persistBackendResourceMutation,
    selectedChannel,
    setAgentFeedbackRecords,
    setAgentRecommendationProposals,
  });

  const signalHubSearchResultActions = createSignalHubSearchResultActions({
    addAuditEvent,
    channelActor,
    channelCanvasBlocks,
    channelCanvases,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelRows,
    opportunityRows,
    persistBackendResourceMutation,
    selectedChannel,
    setChannelCanvasBlocks,
    setChannelListItems,
    setOpportunityRows,
  });

  const ideaDiscussionActions = createIdeaDiscussionActions({
    activeWorkflowIdea,
    addAuditEvent,
    applySnapshotToState,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    resourceApi: cognitiveOsResourceApi,
    selectedChannel,
    setChannelMessageRows,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
  });

  const channelParticipantActions = createChannelParticipantActions({
    addAuditEvent,
    applySnapshotToState,
    channelMemberRows,
    channelWorkspace,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    selectedChannel,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelRows,
  });

  const channelExternalInsightActions = createChannelExternalInsightActions({
    addAuditEvent,
    applySnapshotToState,
    channelMessageRows,
    channelWorkspace,
    cognitiveDiffRows,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    isBackendMode: canUseBackendWrites,
    persistBackendResourceMutation,
    resourceApi: cognitiveOsResourceApi,
    selectedChannel,
    setActiveChannelSmartLink,
    setBackendResourceMutationReceipts,
    setCognitiveDiffRows,
    setExternalInformationSourceRows,
    setExternalScannerJobRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
  });

  const projectInitiationReviewVoteActions = createProjectInitiationReviewVoteActions({
    addAuditEvent,
    channelActor,
    channelMessageRows,
    persistBackendResourceMutation,
    setChannelMessageRows,
  });

  const projectKnowledgeReturnActions = createProjectKnowledgeReturnActions({
    addAuditEvent,
    channelActor,
    persistBackendResourceMutation,
    setKnowledgeCandidates,
  });

  const channelContentReviewActions = createChannelContentReviewActions({
    addAuditEvent,
    applyWorkflowEffects,
    channelIdeaCandidate,
    channelIdeaCandidateStatuses,
    channelKnowledgePacket,
    channelKnowledgePacketStatuses,
    channelWorkspace,
    enqueueOutboxItems,
    ideaRows,
    knowledgeCandidates,
    openIdeaWorkspace: (ideaId) =>
      openWorkspaceView('ideas', {
        focusIdeaId: ideaId,
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      }),
    openKnowledgeWorkspace: () =>
      openWorkspaceView('knowledge', {
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      }),
    runBackendWorkflowCommand,
    selectedChannel,
    setChannelIdeaCandidateFeedbackCounts,
    setChannelIdeaCandidateStatuses,
    setChannelKnowledgePacketStatuses,
    setIdeaRows,
    setKnowledgeCandidates,
  });

  return {
    ...channelArtifactActions,
    ...channelCanvasActionPacketActions,
    ...channelMessageSendActions,
    ...channelMessageQuickActions,
    ...channelDerivedArtifactActions,
    ...channelWorkflowCommandActions,
    ...channelHuddleActions,
    ...channelAgentUsageActions,
    ...signalHubSearchResultActions,
    ...ideaDiscussionActions,
    ...channelParticipantActions,
    ...channelExternalInsightActions,
    ...channelContentReviewActions,
    ...projectInitiationReviewVoteActions,
    ...projectKnowledgeReturnActions,
  };
}
