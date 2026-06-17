import { useMemo } from 'react';
import { buildIdeaDetailViewModel } from '../domain/ideaDetailView';
import { buildChannelNavigationTree } from '../domain/channelNavigation';
import { getActionItemsByRisk } from '../domain/selectors';
import { evaluateSignalHubSearchSubscriptions } from '../domain/signalHubSearchSubscriptions';
import { buildSignalHubSearchViewModel } from './appSignalHubSearchModel';
import {
  cognitiveOsApiMode,
  cognitiveOsResourceApi,
  initialSnapshot,
} from './appRuntime';
import { useSignalHubNotificationDeliveryPersistence } from './appSignalHubNotificationDeliveryPersistence';
import { useAppAiEventInboxModel } from './useAppAiEventInboxModel';
import { useAppChannelOperatingModel } from './useAppChannelOperatingModel';
import { useAppConnectorOperationsModel } from './useAppConnectorOperationsModel';
import { useAppOperationsOverviewModel } from './useAppOperationsOverviewModel';
import { useAppPostLaunchReviewModel } from './useAppPostLaunchReviewModel';
import { useAppProjectDeliveryBaseModel } from './useAppProjectDeliveryBaseModel';
import type { useAppSnapshotState } from './useAppSnapshotState';
import { useAppWorkspaceSelectionModel } from './useAppWorkspaceSelectionModel';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;

export function useAppWorkspaceModels(snapshotState: AppSnapshotState) {
  const {
    actions,
    activeChannelNavigationGroup,
    activeChannelTab,
    activeView,
    auditEvents,
    backendInnovationOperations,
    backendPostLaunchReviewBundles,
    backendWorkerOperationsOverview,
    buildCurrentSnapshot,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelIdeaCandidateStatuses,
    channelKnowledgePacketStatuses,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelPinnedItems,
    channelRows,
    channelThreads,
    cognitiveDiffRows,
    connectorConfigs,
    connectorJobStatusFilter,
    connectorJobs,
    connectorRequests,
    contextSignals,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    isAiEventPanelDismissed,
    isAiEventPanelOpen,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    learningLoopImpactMessages,
    notificationDeliveryReceipts,
    opportunityRows,
    organizationScope,
    postLaunchReviewRefreshMessages,
    projectApprovalGrantMessages,
    projectApprovalGrants,
    projectStatuses,
    riskFilter,
    savedSearchSubscriptions,
    selectedChannelId,
    selectedIdeaId,
    selectedOpportunityId,
    setBackendResourceMutationReceipts,
    setNotificationDeliveryIntents,
    setNotificationDeliveryReceipts,
    signalRows,
    topicRows,
    userChannelPreferences,
    workflowOutboxItems,
    workOrderOverrides,
    workOrderStatusFilter,
    isBackendOfflineFallback,
  } = snapshotState;

  const workspaceSelection = useAppWorkspaceSelectionModel({
    activeChannelNavigationGroup,
    activeChannelTab,
    activeView,
    auditEvents,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    fallbackChannel: initialSnapshot.channels[0],
    fallbackIdea: initialSnapshot.ideas[0],
    ideaRows,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    opportunityRows,
    organizationScope,
    selectedChannelId,
    selectedIdeaId,
    selectedOpportunityId,
    signalRows,
    userChannelPreferences,
    workflowOutboxItems,
  });

  const projectDelivery = useAppProjectDeliveryBaseModel({
    activeWorkflowIdea: workspaceSelection.activeWorkflowIdea,
    activeWorkflowOpportunity: workspaceSelection.activeWorkflowOpportunity,
    activeWorkflowSignals: workspaceSelection.activeWorkflowSignals,
    backendPostLaunchReviewBundles,
    cognitiveDiffRows,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    learningLoopImpactMessages,
    opportunityRows,
    postLaunchReviewRefreshMessages,
    projectApprovalGrantMessages,
    projectApprovalGrants,
    projectStatuses,
    signalRows,
    workOrderOverrides,
    workOrderStatusFilter,
  });

  const connectorOperations = useAppConnectorOperationsModel({
    connectorConfigs,
    connectorJobs,
    connectorJobStatusFilter,
    connectorRequests,
    handoffStatusKey: projectDelivery.handoffStatusKey,
    handoffTargetSystem,
    projectHandoff: projectDelivery.projectHandoff,
    projectPackage: projectDelivery.projectPackage,
    workflowOutboxItems,
  });

  const postLaunchReview = useAppPostLaunchReviewModel({
    backendPostLaunchReviewBundle: projectDelivery.backendPostLaunchReviewBundle,
    connectorReceipt: connectorOperations.connectorReceipt,
    productionPipeline: projectDelivery.productionPipeline,
    productionWorkOrders: projectDelivery.productionWorkOrders,
    projectPackage: projectDelivery.projectPackage,
    workOrderLearningEntries: projectDelivery.workOrderLearningEntries,
  });

  const ideaDetailView = buildIdeaDetailViewModel({
    analysis: postLaunchReview.effectivePostLaunchAnalysis,
    channel: workspaceSelection.selectedChannel,
    handoff: projectDelivery.projectHandoff,
    idea: workspaceSelection.activeWorkflowIdea,
    messages: channelMessageRows,
    researchDossier: projectDelivery.ideaResearchDossier,
    reviewKnowledgeIntakePackage: postLaunchReview.effectiveReviewKnowledgeIntakePackage,
    reviewSession: postLaunchReview.effectivePostLaunchReviewSession,
  });
  const visibleActions = useMemo(() => getActionItemsByRisk(actions, riskFilter), [actions, riskFilter]);

  const channelOperating = useAppChannelOperatingModel({
    actions,
    activeView,
    activeWorkflowIdea: workspaceSelection.activeWorkflowIdea,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelIdeaCandidateStatuses,
    channelKnowledgePacketStatuses,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelPinnedItems,
    channelRows,
    channelScopedIdeas: workspaceSelection.channelScopedIdeas,
    channelThreads,
    cognitiveDiffRows,
    connectorJob: connectorOperations.connectorJob,
    connectorReceipt: connectorOperations.connectorReceipt,
    effectivePostLaunchAnalysis: postLaunchReview.effectivePostLaunchAnalysis,
    effectivePostLaunchReviewSession: postLaunchReview.effectivePostLaunchReviewSession,
    effectiveProductionStatusRecord: postLaunchReview.effectiveProductionStatusRecord,
    effectiveReviewKnowledgeIntakePackage: postLaunchReview.effectiveReviewKnowledgeIntakePackage,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    ideaResearchDossier: projectDelivery.ideaResearchDossier,
    ideaRows,
    knowledgeCandidates,
    projectHandoff: projectDelivery.projectHandoff,
    projectPackage: projectDelivery.projectPackage,
    productionWorkOrders: projectDelivery.productionWorkOrders,
    selectedChannel: workspaceSelection.selectedChannel,
    signalRows,
    topicRows,
    userChannelPreferences,
    workOrderLearningEntries: projectDelivery.workOrderLearningEntries,
  });
  const channelNavigationTree = useMemo(
    () =>
      buildChannelNavigationTree(channelRows, {
        activeActorId: channelOperating.channelActor?.id ?? '',
        threads: channelThreads,
      }),
    [channelOperating.channelActor?.id, channelRows, channelThreads],
  );
  const currentSnapshot = buildCurrentSnapshot();
  const { signalHubSearchIndex, signalHubSearchPermissionTraceForQuery } = buildSignalHubSearchViewModel({
    channelRows,
    selectedChannelId: workspaceSelection.selectedChannel.id,
    snapshot: currentSnapshot,
    userChannelPreferences,
  });
  const searchSubscriptionEvaluations = useMemo(
    () =>
      evaluateSignalHubSearchSubscriptions({
        index: signalHubSearchIndex,
        subscriptions: savedSearchSubscriptions,
      }),
    [savedSearchSubscriptions, signalHubSearchIndex],
  );

  const operationsOverview = useAppOperationsOverviewModel({
    backendInnovationOperations,
    backendWorkerOperationsOverview,
    channelKnowledgePacket: channelOperating.channelKnowledgePacket,
    connectorJobRecords: connectorOperations.connectorJobRecords,
    productionWorkOrders: projectDelivery.productionWorkOrders,
    snapshot: currentSnapshot,
    workspaceProductionWorkOrders: projectDelivery.workspaceProductionWorkOrders,
  });

  const aiEventInbox = useAppAiEventInboxModel({
    activeWorkflowOpportunity: workspaceSelection.activeWorkflowOpportunity,
    auditEvents,
    canvases: channelCanvases,
    channel: workspaceSelection.selectedChannel,
    channelActor: channelOperating.channelActor,
    channels: channelRows,
    contextSignals,
    isAiEventPanelDismissed,
    isAiEventPanelOpen,
    listItems: channelListItems,
    lists: channelLists,
    messages: channelMessageRows,
    opportunityRows: workspaceSelection.opportunityRadarRows,
    selectedOpportunityRow: workspaceSelection.selectedOpportunityRow,
    searchSubscriptionEvaluations,
    signals: signalRows,
    summaryUpdatedAt: channelOperating.channelSummary.updatedAt,
    threads: channelThreads,
    userChannelPreferences,
    workflowOutboxItems,
  });

  useSignalHubNotificationDeliveryPersistence({
    existingReceipts: notificationDeliveryReceipts,
    isBackendMode: cognitiveOsApiMode.mode === 'backend' && !isBackendOfflineFallback,
    notificationDeliverySummary: aiEventInbox.signalHubNotificationDeliverySummary,
    resourceApi: cognitiveOsResourceApi,
    setBackendResourceMutationReceipts,
    setNotificationDeliveryIntents,
    setNotificationDeliveryReceipts,
  });

  return {
    ...workspaceSelection,
    channelNavigationTree,
    ...projectDelivery,
    ...connectorOperations,
    ...postLaunchReview,
    ...channelOperating,
    ...operationsOverview,
    ...aiEventInbox,
    currentSnapshot,
    ideaDetailView,
    signalHubSearchIndex,
    signalHubSearchPermissionTraceForQuery,
    visibleActions,
  };
}
