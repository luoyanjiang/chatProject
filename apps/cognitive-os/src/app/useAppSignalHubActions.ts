import { createActionQueuePromotionActions } from './appActionQueuePromotionActions';
import { createChannelManagementActions } from './appChannelManagementActions';
import { createKnowledgePlatformCallbackActions } from './appKnowledgePlatformCallbackActions';
import { createOpportunityActions } from './appOpportunityActions';
import { createReviewDecisionActions } from './appReviewDecisionActions';
import { initialSnapshot } from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';
import { createSourceChannelOrganizationScope } from '../domain/workspaceNavigation';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;
type AppWorkspaceModels = ReturnType<typeof useAppWorkspaceModels>;
type AppNavigationRuntimeActions = ReturnType<typeof useAppNavigationRuntimeActions>;

export function useAppSignalHubActions({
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
    auditEvents,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    cognitiveDiffRows,
    ideaRows,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    opportunityRows,
    selectedChannelId,
    setActions,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAuditEvents,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelRows,
    setChannelTreeExpansion,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setKnowledgeCandidates,
    setKnowledgeInteractionRecords,
    setOpportunityRows,
    setOrganizationScope,
    setSelectedChannelId,
    setSelectedIdeaId,
    setSelectedOpportunityId,
    setSignalRows,
    setUserChannelPreferences,
    signalRows,
  } = snapshotState;
  const {
    activeWorkflowOpportunity,
    channelWorkspace,
    selectedChannel,
  } = models;
  const {
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
    openWorkspaceView,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
  } = runtimeActions;

  const opportunityActions = createOpportunityActions({
    addAuditEvent,
    ideaRows,
    openWorkspaceView,
    opportunityRows,
    signalRows,
    setIdeaRows,
    setOpportunityRows,
    setOrganizationScope,
    setSelectedIdeaId,
    setSelectedOpportunityId,
    setSignalRows,
  });

  const channelManagementActions = createChannelManagementActions({
    addAuditEvent,
    auditEvents,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    channelWorkspaceAdmins: channelWorkspace.admins,
    persistBackendResourceMutation,
    selectedChannelId,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAuditEvents,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelRows,
    setChannelTreeExpansion,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setOrganizationScope,
    setSelectedChannelId,
    setUserChannelPreferences,
  });

  const actionQueuePromotionActions = createActionQueuePromotionActions({
    actions,
    addAuditEvent,
    applyWorkflowEffects,
    channelWorkspace,
    cognitiveDiffRows,
    enqueueOutboxItems,
    ideaRows,
    knowledgeCandidates,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
    selectedChannel,
    setActions,
    setIdeaRows,
    setKnowledgeCandidates,
  });

  const reviewDecisionActions = createReviewDecisionActions({
    actions,
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
    knowledgeCandidates,
    runBackendWorkflowCommand,
    selectedChannel,
    setActions,
    setKnowledgeCandidates,
  });

  const knowledgePlatformCallbackActions = createKnowledgePlatformCallbackActions({
    activeWorkflowOpportunity,
    addAuditEvent,
    baseSnapshot: initialSnapshot,
    channelRows,
    enqueueOutboxItems,
    knowledgeInteractionRecords,
    openKnowledgeWorkspace: () =>
      openWorkspaceView('knowledge', {
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      }),
    opportunityRows,
    runBackendWorkflowCommand,
    selectedChannel,
    setKnowledgeInteractionRecords,
    setOpportunityRows,
    setSignalRows,
    signalRows,
  });

  return {
    ...opportunityActions,
    ...channelManagementActions,
    ...actionQueuePromotionActions,
    ...reviewDecisionActions,
    ...knowledgePlatformCallbackActions,
  };
}
