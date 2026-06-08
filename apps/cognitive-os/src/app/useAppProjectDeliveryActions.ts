import { createConnectorJobActions } from './appConnectorJobActions';
import { createIdeaResearchActions } from './appIdeaResearchActions';
import { createLearningLoopActions } from './appLearningLoopActions';
import { createOpportunityLifecycleActions } from './appOpportunityLifecycleActions';
import { createProjectExecutionActions } from './appProjectExecutionActions';
import { createProjectPackageActions } from './appProjectPackageActions';
import {
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsResourceApi,
} from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';
import type { IdeaRecord } from '../domain/types';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;
type AppWorkspaceModels = ReturnType<typeof useAppWorkspaceModels>;
type AppNavigationRuntimeActions = ReturnType<typeof useAppNavigationRuntimeActions>;

export function useAppProjectDeliveryActions({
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
    channelMemberRows,
    connectorJobs,
    connectorRequests,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    opportunityRows,
    projectApprovalGrantMessages,
    projectStatuses,
    promotedReviewActionIds,
    setActions,
    setActiveChannelSmartLink,
    setAgentRuntimeRuns,
    setAuditEvents,
    setBackendPostLaunchReviewBundles,
    setConnectorJobs,
    setConnectorRemediationRecords,
    setConnectorRequests,
    setHandoffStatuses,
    setIdeaResearchDossierStatuses,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setKnowledgeInteractionRecords,
    setLearningEntryOverrides,
    setLearningLoopImpactMessages,
    setOpportunityRows,
    setPostLaunchReviewRefreshMessages,
    setProjectApprovalGrantMessages,
    setProjectApprovalGrants,
    setProjectStatuses,
    setPromotedReviewActionIds,
    setSelectedOpportunityId,
    setSignalRows,
    setWorkOrderOverrides,
    signalRows,
    workOrderOverrides,
  } = snapshotState;
  const {
    activeIdeaOwnerCandidates,
    activeWorkflowIdea,
    activeWorkflowOpportunity,
    connectorReadinessByTarget,
    connectorReceipt,
    connectorRequest,
    effectiveLearningLoopReview,
    effectiveReviewKnowledgeIntakePackage,
    handoffStatusKey,
    ideaResearchDossier,
    learningLoopReview,
    opportunityLifecycleSpine,
    postLaunchReviewBundleKey,
    productionWorkOrders,
    projectApprovalGrant,
    projectApprovalGrantKey,
    projectHandoff,
    projectPackage,
    qualityGate,
    selectedChannel,
    workOrderLearningEntries,
  } = models;
  const {
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
    openWorkspaceView,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
  } = runtimeActions;

  const ideaResearchActions = createIdeaResearchActions({
    actions,
    activeWorkflowIdea,
    addAuditEvent,
    applySnapshotToState,
    applyWorkflowEffects,
    channelMemberRows,
    commandApi: cognitiveOsCommandApi,
    enqueueOutboxItems,
    ideaResearchDossier,
    ideaResearchDossierStatuses,
    ideaRows,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
    setActions,
    setAgentRuntimeRuns,
    setIdeaResearchDossierStatuses,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
  });

  const learningLoopActions = createLearningLoopActions({
    activeWorkflowIdea,
    activeWorkflowOpportunity,
    addAuditEvent,
    applyWorkflowEffects,
    effectiveLearningLoopReview,
    effectiveReviewKnowledgeIntakePackage,
    enqueueOutboxItems,
    handoffTargetSystem,
    ideaRows,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    learningLoopReview,
    opportunityRows,
    postLaunchReviewBundleKey,
    promotedReviewActionIds,
    resourceApi: cognitiveOsResourceApi,
    runBackendWorkflowCommand,
    selectedChannel,
    setActions,
    setBackendPostLaunchReviewBundles,
    setIdeaRows,
    setKnowledgeInteractionRecords,
    setLearningEntryOverrides,
    setLearningLoopImpactMessages,
    setOpportunityRows,
    setPostLaunchReviewRefreshMessages,
    setPromotedReviewActionIds,
    setSelectedOpportunityId,
    setSignalRows,
    signalRows,
    workOrderLearningEntries,
  });

  const setActiveIdeaLifecycleStatus = (status: IdeaRecord['status']) => {
    setIdeaRows((current) =>
      current.map((idea) => (idea.id === activeWorkflowIdea.id ? { ...idea, status } : idea)),
    );
  };

  const projectPackageActions = createProjectPackageActions({
    activeWorkflowIdea,
    addAuditEvent,
    applySnapshotToState,
    applyWorkflowEffects,
    channelMemberRows,
    commandApi: cognitiveOsCommandApi,
    enqueueOutboxItems,
    handoffTargetSystem,
    ideaRows,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    projectApprovalGrant,
    projectApprovalGrantKey,
    projectPackage,
    projectStatuses,
    qualityGate,
    resourceApi: cognitiveOsResourceApi,
    runBackendWorkflowCommand,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setProjectApprovalGrantMessages,
    setProjectApprovalGrants,
    setProjectStatuses,
    workspaceId: cognitiveOsApiMode.workspaceId,
  });

  const projectExecutionActions = createProjectExecutionActions({
    activeWorkflowIdea,
    addAuditEvent,
    applyWorkflowEffects,
    connectorJobs,
    connectorReceipt,
    connectorRequest,
    connectorRequests,
    enqueueOutboxItems,
    handoffStatusKey,
    handoffStatuses,
    handoffTargetSystem,
    ideaRows,
    productionWorkOrders,
    projectHandoff,
    projectPackage,
    runBackendWorkflowCommand,
    setConnectorJobs,
    setHandoffStatuses,
    setIdeaRows,
    setWorkOrderOverrides,
    workOrderOverrides,
  });

  const connectorJobActions = createConnectorJobActions({
    addAuditEvent,
    applySnapshotToState,
    commandApi: cognitiveOsCommandApi,
    connectorJobs,
    connectorReadinessByTarget,
    connectorRequests,
    handoffRequest: connectorRequest,
    handoffStatusKey,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    persistBackendResourceMutation,
    setActiveIdeaLifecycleStatus,
    setAuditEvents,
    setConnectorJobs,
    setConnectorRequests,
    setConnectorRemediationRecords,
    setHandoffStatuses,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
  });

  const opportunityLifecycleActions = createOpportunityLifecycleActions({
    activeIdeaOwnerCandidates,
    activeWorkflowIdea,
    handoffStatusKey,
    onApproveProject: projectPackageActions.handleApproveProject,
    onAssignIdeaOwner: ideaResearchActions.handleAssignIdeaOwner,
    onCompleteIdeaResearch: ideaResearchActions.handleCompleteIdeaResearch,
    onLearningSync: learningLoopActions.handleLearningSync,
    onQueueConnectorJob: connectorJobActions.handleQueueConnectorJob,
    onRefreshPostLaunchReview: learningLoopActions.handleRefreshPostLaunchReview,
    onRetryConnectorJob: connectorJobActions.handleRetryConnectorJob,
    onRunConnectorJob: connectorJobActions.handleRunConnectorJob,
    onSubmitProject: projectPackageActions.handleSubmitProject,
    onWorkOrderTransition: projectExecutionActions.handleWorkOrderTransition,
    openWorkspaceView,
    opportunityLifecycleSpine,
    productionWorkOrders,
    setActiveChannelSmartLink,
    workOrderLearningEntries,
  });

  return {
    ...ideaResearchActions,
    ...learningLoopActions,
    ...projectPackageActions,
    ...projectExecutionActions,
    ...connectorJobActions,
    ...opportunityLifecycleActions,
    projectApprovalGrantMessages,
  };
}
