import './App.css';
import {
  cognitiveOsApi,
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsDemoToolsEnabled,
  cognitiveOsResourceApi,
  initialSnapshot,
} from './app/appRuntime';
import { createActionQueuePromotionActions } from './app/appActionQueuePromotionActions';
import { createAgentModelRouteActions } from './app/appAgentModelRouteActions';
import { createAuditExportActions } from './app/appAuditExportActions';
import { createChannelManagementActions } from './app/appChannelManagementActions';
import { createConnectorJobActions } from './app/appConnectorJobActions';
import { createConnectorSettingsActions } from './app/appConnectorSettingsActions';
import { createExternalSourcePolicyActions } from './app/appExternalSourcePolicyActions';
import { createGovernanceApprovalActions } from './app/appGovernanceApprovalActions';
import { createIdeaResearchActions } from './app/appIdeaResearchActions';
import { createKnowledgePlatformCallbackActions } from './app/appKnowledgePlatformCallbackActions';
import { createLearningLoopActions } from './app/appLearningLoopActions';
import { createManagedAgentActions } from './app/appManagedAgentActions';
import { createOpportunityActions } from './app/appOpportunityActions';
import { createOpportunityLifecycleActions } from './app/appOpportunityLifecycleActions';
import { createProjectExecutionActions } from './app/appProjectExecutionActions';
import { createProjectPackageActions } from './app/appProjectPackageActions';
import { createReviewDecisionActions } from './app/appReviewDecisionActions';
import { createRoleBindingActions } from './app/appRoleBindingActions';
import { createWorkerCycleActions } from './app/appWorkerCycleActions';
import { useAppChannelWorkspaceActions } from './app/useAppChannelWorkspaceActions';
import { useAppNavigationRuntimeActions } from './app/useAppNavigationRuntimeActions';
import { useAppSnapshotState } from './app/useAppSnapshotState';
import { useAppWorkspaceModels } from './app/useAppWorkspaceModels';
import { AiEventLayer } from './components/AiEventLayer';
import { AppSidebar } from './components/AppSidebar';
import { AppWorkspaceChrome } from './components/AppWorkspaceChrome';
import { ChannelManagementView } from './components/ChannelManagementView';
import { ChannelsView } from './components/ChannelsView';
import { IdeaCenterView } from './components/IdeaCenterView';
import { KnowledgeSyncView } from './components/KnowledgeLearningViews';
import { OperationsAdminViews } from './components/OperationsAdminViews';
import { SignalHubInboxView } from './components/SignalHubInboxView';
import { SignalHubSearchView } from './components/SignalHubSearchView';
import {
  ActionQueueView,
  DailyDiffView,
  EmptyChannelIdeaState,
} from './components/ChannelInsightPanels';
import { OpportunityRadarView } from './components/OpportunityRadarView';
import { ProjectWorkflowViews } from './components/ProjectWorkflowViews';
import {
  emptyIdeaCandidateFeedbackCounts,
} from './domain/channelInsights';
import {
  createSourceChannelOrganizationScope,
} from './domain/workspaceNavigation';
import { workflowTemplateRegistry } from './domain/workflowCommands';
import type { IdeaRecord } from './domain/types';

function App() {
  const snapshotState = useAppSnapshotState();
  const {
    actions,
    activeChannelLifecycleStage,
    activeChannelSmartLink,
    activeChannelTab,
    activeView,
    agentModelDryRunResults,
    agentModelProviders,
    agentModelRoutes,
    agentRuntimeRuns,
    applySnapshotToState,
    auditEvents,
    auditExportStatus,
    backendApiContract,
    backendHealth,
    backendInnovationOperations,
    backendReadiness,
    backendWorkerCycles,
    buildCurrentSnapshot,
    channelCanvases,
    channelIdeaCandidateFeedbackCounts,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelRows,
    channelTreeExpansion,
    cognitiveDiffRows,
    connectorConfigs,
    connectorJobStatusFilter,
    connectorJobs,
    connectorRemediationRecords,
    connectorRequests,
    connectorWorkerRuns,
    externalInformationSourceRows,
    handledSignalHubInboxItemIds,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    jiraValidationResult,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    managedAgents,
    opportunityRows,
    organizationScope,
    pendingChannelCanvasFocusCanvasId,
    pendingChannelListFocusItemId,
    planeValidationResult,
    projectStatuses,
    promotedReviewActionIds,
    riskFilter,
    roleBindings,
    selectedChannelId,
    serviceCredentials,
    setActions,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAgentModelDryRunResults,
    setAgentModelRoutes,
    setAgentRuntimeRuns,
    setAuditEvents,
    setAuditExportStatus,
    setBackendInnovationOperations,
    setBackendPostLaunchReviewBundles,
    setBackendWorkerCycles,
    setBackendWorkerOperationsOverview,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelRows,
    setChannelTreeExpansion,
    setConnectorConfigs,
    setConnectorJobStatusFilter,
    setConnectorJobs,
    setConnectorRemediationRecords,
    setConnectorRequests,
    setExternalInformationSourceRows,
    setHandledSignalHubInboxItemIds,
    setHandoffStatuses,
    setHandoffTargetSystem,
    setIdeaResearchDossierStatuses,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setJiraValidationResult,
    setKnowledgeCandidates,
    setKnowledgeInteractionRecords,
    setLearningEntryOverrides,
    setLearningLoopImpactMessages,
    setManagedAgents,
    setOpportunityRows,
    setOrganizationScope,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusItemId,
    setPlaneValidationResult,
    setPostLaunchReviewRefreshMessages,
    setProjectApprovalGrantMessages,
    setProjectApprovalGrants,
    setProjectStatuses,
    setPromotedReviewActionIds,
    setRiskFilter,
    setRoleBindings,
    setSelectedChannelId,
    setSelectedIdeaId,
    setSelectedOpportunityId,
    setSignalHubInboxFilter,
    setSignalRows,
    setUserChannelPreferences,
    setWorkflowOutboxItems,
    setWorkflowOutboxWorkerRuns,
    setWorkOrderOverrides,
    setWorkOrderStatusFilter,
    signalHubInboxFilter,
    signalRows,
    userChannelPreferences,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
    workOrderOverrides,
    workOrderStatusFilter,
  } = snapshotState;

  const models = useAppWorkspaceModels(snapshotState);
  const {
    activeChannelTabForView,
    activeIdeaOwnerCandidates,
    activePrimaryWorkspace,
    activeWorkflowIdea,
    activeWorkflowOpportunity,
    activeWorkspaceLabel,
    adapterPayload,
    agentRoleTemplates,
    agentTraceProjection,
    aiEventPanelContext,
    aiEventPanelState,
    backendPostLaunchReviewBundle,
    backendResourceCatalog,
    channelActor,
    channelArchiveCandidates,
    channelAttentionRail,
    channelExternalScanDigest,
    channelExternalScannerJobs,
    channelExternalSources,
    channelGovernancePolicy,
    channelIdeaCandidate,
    channelKnowledgePacket,
    channelNavigationGroup,
    channelNavigationTree,
    channelScopedIdeas,
    channelScopedKnowledgeCandidates,
    channelSummary,
    channelWorkspace,
    connectorDefinitions,
    connectorJob,
    connectorJobSummary,
    connectorReadiness,
    connectorReadinessByTarget,
    connectorReceipt,
    connectorRequest,
    effectiveLearningLoopReview,
    effectivePostLaunchAnalysis,
    effectivePostLaunchReviewSession,
    effectiveProductionStatusRecord,
    effectiveReviewKnowledgeIntakePackage,
    effectiveWorkerOperationsOverview,
    externalScannerOperationsOverview,
    handoffOperationTimeline,
    handoffStatusKey,
    ideaDetailView,
    ideaResearchDossier,
    isChannelManagementView,
    isChannelPrimaryWorkspace,
    knowledgeInteractionInboxRows,
    learningLoopImpactMessage,
    learningLoopReview,
    opportunityLifecycleSpine,
    opportunityRadarRows,
    opportunitySignalInboxRows,
    organizationScopedKnowledgeCandidates,
    organizationScopeLabel,
    postLaunchReviewBundleKey,
    postLaunchReviewRefreshMessage,
    productionActivationPlan,
    productionPipeline,
    productionWorkOrders,
    projectApprovalGrant,
    projectApprovalGrantKey,
    projectApprovalGrantMessage,
    projectHandoff,
    projectPackage,
    qualityGate,
    readiness,
    selectedChannel,
    selectedChannelScope,
    selectedOpportunityRow,
    shouldShowAiEventDrawer,
    shouldShowAiEventToast,
    shouldShowOpportunityLifecycleSpine,
    signalHubInboxItems,
    signalHubSearchIndex,
    signalLinkedChannelMessageIds,
    visibleActions,
    visibleConnectorJobRecords,
    visibleWorkOrders,
    workOrderLearningEntries,
    workOrderLearningSummary,
    workOrderSummary,
    workflowOutboxSummary,
  } = models;

  const runtimeActions = useAppNavigationRuntimeActions({
    selectedChannel,
    snapshotState,
  });
  const {
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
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
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
  } = runtimeActions;

  const {
    handleArchiveOpportunity,
    handleAssignOpportunityOwner,
    handleCreateIdeaFromOpportunity,
    handleCreateOpportunityFromSignal,
    handleDismissOpportunity,
    handleRequestOpportunityResearch,
  } = createOpportunityActions({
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

  const {
    handleAddChannelAiRole,
    handleChannelIdeaCandidateReview,
    handleChannelKnowledgePacketReview,
    handleChannelMessageSend,
    handleCopyChannelCanvas,
    handleCreateCanvasBlockFromDiscussion,
    handleCreateCanvasBlockFromMessage,
    handleCreateChannelCanvas,
    handleCreateChannelCanvasBlock,
    handleCreateChannelDailyDiff,
    handleCreateChannelDiscussion,
    handleCreateChannelExternalSource,
    handleCreateChannelList,
    handleCreateChannelListItem,
    handleCreateChannelThread,
    handleCreateExperimentListItemFromMessage,
    handleCreateHuddleNote,
    handleCreateListItemFromSearchResult,
    handleCreateOpportunityFromSearchResult,
    handleDecideChannelInvitation,
    handleDeleteChannelCanvas,
    handleDeleteChannelCanvasBlock,
    handleDeleteChannelListItem,
    handleExecuteChannelWorkflowCommand,
    handleGenerateHuddleListItems,
    handleGenerateHuddleOpportunityDraft,
    handleIdeaCandidateFeedback,
    handleIdeaDiscussionMessageExtraction,
    handleIdeaDiscussionMessageSend,
    handleInsertSearchResultToDocument,
    handleInviteChannelMember,
    handleMarkChannelMessageAsSignal,
    handleMarkChannelThreadRead,
    handlePinChannelMessage,
    handleQueueChannelExternalScanJob,
    handleRemoveChannelMember,
    handleToggleChannelMessageReaction,
    handleToggleChannelMessageUserFlag,
    handleUpdateChannelCanvas,
    handleUpdateChannelCanvasBlock,
    handleUpdateChannelList,
    handleUpdateChannelListItem,
    handleUpdateChannelMemberRole,
  } = useAppChannelWorkspaceActions({
    models,
    runtimeActions,
    snapshotState,
  });

  const {
    handleArchiveInactiveManagedChannels,
    handleArchiveManagedChannel,
    handleCreateManagedChannel,
    handleRestoreManagedChannel,
  } = createChannelManagementActions({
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

  const {
    handlePromoteApprovedActionToIdea,
    handlePromoteDailyDiffAction,
    handleQueueWorkflowTemplateIntent,
  } = createActionQueuePromotionActions({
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

  const openAiEventContext = () => {
    openWorkspaceView(aiEventPanelContext.primaryView);
    if (aiEventPanelContext.primarySmartLink) {
      handleChannelSmartLinkChange(aiEventPanelContext.primarySmartLink);
    }
    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(true);
  };

  const {
    handleActionDecision,
    handleKnowledgeReview,
  } = createReviewDecisionActions({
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

  const {
    handleSimulateKnowledgePlatformCallback,
  } = createKnowledgePlatformCallbackActions({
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

  const {
    handleAcceptAgentResearchArtifact,
    handleAssignIdeaOwner,
    handleCompleteIdeaResearch,
    handleQueueAgentArtifactQualityRemediation,
    handleQueueResearchPlaybookTaskAction,
    handleQueueValidationExperimentAction,
    handleRunIdeaAgentResearch,
  } = createIdeaResearchActions({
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

  const {
    handleApplyLearningLoopImpact,
    handleLearningSync,
    handlePromoteReviewAction,
    handleRefreshPostLaunchReview,
    handleReviewKnowledgeIntakeSync,
  } = createLearningLoopActions({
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

  const {
    handleApproveProject,
    handleMintProjectApprovalToken,
    handleSubmitProject,
  } = createProjectPackageActions({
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

  const {
    handleMarkConnectorConfigured,
    handleSetConnectorMode,
    handleToggleConnectorEnabled,
    handleUpdateJiraConnectorSettings,
    handleValidateJiraConnector,
    handleValidatePlaneConnector,
  } = createConnectorSettingsActions({
    connectorConfigs,
    connectorDefinitions,
    persistBackendResourceMutation,
    resourceApi: cognitiveOsResourceApi,
    setConnectorConfigs,
    setJiraValidationResult,
    setPlaneValidationResult,
  });

  const {
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
  } = createAgentModelRouteActions({
    addAuditEvent,
    agentModelProviders,
    agentModelRoutes,
    resourceApi: cognitiveOsResourceApi,
    serviceCredentials,
    setAgentModelDryRunResults,
    setAgentModelRoutes,
  });

  const {
    handleCreateManagedAgent,
    handleRemoveManagedAgent,
    handleToggleManagedAgentStatus,
  } = createManagedAgentActions({
    addAuditEvent,
    apiMode: cognitiveOsApiMode,
    managedAgents,
    resourceApi: cognitiveOsResourceApi,
    setManagedAgents,
  });

  const { handleAuditExport } = createAuditExportActions({
    apiMode: cognitiveOsApiMode,
    auditEvents,
    setAuditExportStatus,
  });

  const {
    handleAddExternalScannerRoleBinding,
    handleCreateRoleBinding,
    handleDeleteRoleBinding,
    handleToggleRoleBindingStatus,
  } = createRoleBindingActions({
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    resourceApi: cognitiveOsResourceApi,
    roleBindings,
    setRoleBindings,
    workspaceId: cognitiveOsApiMode.workspaceId,
  });

  const { handleResolveExternalSourcePolicy } = createExternalSourcePolicyActions({
    addAuditEvent,
    externalInformationSourceRows,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    resourceApi: cognitiveOsResourceApi,
    setExternalInformationSourceRows,
  });

  const {
    handleReceiveProjectManagementStatusCallback,
    handleWorkOrderTransition,
  } = createProjectExecutionActions({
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

  const {
    handleConnectorRemediationAction,
    handleFailConnectorJob,
    handleQueueConnectorJob,
    handleRetryConnectorJob,
    handleRunConnectorJob,
  } = createConnectorJobActions({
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

  const {
    handleAdvanceOpportunityLifecycle,
    handleOpenOpportunityLifecycleView,
  } = createOpportunityLifecycleActions({
    activeIdeaOwnerCandidates,
    activeWorkflowIdea,
    handoffStatusKey,
    onApproveProject: handleApproveProject,
    onAssignIdeaOwner: handleAssignIdeaOwner,
    onCompleteIdeaResearch: handleCompleteIdeaResearch,
    onLearningSync: handleLearningSync,
    onQueueConnectorJob: handleQueueConnectorJob,
    onRefreshPostLaunchReview: handleRefreshPostLaunchReview,
    onRetryConnectorJob: handleRetryConnectorJob,
    onRunConnectorJob: handleRunConnectorJob,
    onSubmitProject: handleSubmitProject,
    onWorkOrderTransition: handleWorkOrderTransition,
    openWorkspaceView,
    opportunityLifecycleSpine,
    productionWorkOrders,
    setActiveChannelSmartLink,
    workOrderLearningEntries,
  });

  const {
    handleOutboxTransition,
    handleRunBackendWorkerCycle,
    handleRunOutboxWorkerBatch,
  } = createWorkerCycleActions({
    api: cognitiveOsApi,
    apiMode: cognitiveOsApiMode,
    applySnapshotToState,
    commandApi: cognitiveOsCommandApi,
    resourceApi: cognitiveOsResourceApi,
    setBackendInnovationOperations,
    setBackendWorkerCycles,
    setBackendWorkerOperationsOverview,
    setWorkflowOutboxItems,
    setWorkflowOutboxWorkerRuns,
    workflowOutboxItems,
  });


  const { handleGovernanceApprovalDecision } = createGovernanceApprovalActions({
    applySnapshotToState,
    buildCurrentSnapshot,
    channelMemberRows,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    selectedChannelId: selectedChannel.id,
    workflowOutboxItems,
  });

  return (
    <div className="app-shell">
      <AppSidebar
        activePrimaryWorkspace={activePrimaryWorkspace}
        channelNavigationGroup={channelNavigationGroup}
        channelNavigationTree={channelNavigationTree}
        channelTreeExpansion={channelTreeExpansion}
        selectedChannelId={selectedChannelId}
        onChannelSelect={handleChannelSelect}
        onChannelTreeBranchToggle={handleToggleChannelTreeBranch}
        onOpenChannelManagement={() => openWorkspaceView('channelManagement')}
        onPrimaryWorkspaceSelect={handlePrimaryWorkspaceSelect}
      />

      <main className="workspace">
        <AppWorkspaceChrome
          activeChannelLifecycleStage={activeChannelLifecycleStage}
          activeChannelTab={activeChannelTabForView}
          activeView={activeView}
          activeWorkspaceLabel={activeWorkspaceLabel}
          aiEventCount={aiEventPanelState.triggerCount}
          channelWorkspace={channelWorkspace}
          selectedChannel={selectedChannel}
          selectedIdea={activeWorkflowIdea}
          shouldShowChannelTabs={activePrimaryWorkspace === 'channels' && !isChannelManagementView}
          shouldShowOpportunitySpine={shouldShowOpportunityLifecycleSpine}
          spine={opportunityLifecycleSpine}
          onAdvanceOpportunityLifecycle={handleAdvanceOpportunityLifecycle}
          onOpenAiEvents={() => {
            setIsAiEventPanelOpen(true);
            setIsAiEventPanelDismissed(false);
          }}
          onOpenOpportunityStep={handleOpenOpportunityLifecycleView}
          onPrepareProject={() => openWorkspaceView('package', { preserveOrganizationScope: activeView !== 'channels' })}
          onSelectChannelTab={handleChannelTabSelect}
        />
        {activeView === 'inbox' && (
          <SignalHubInboxView
            activeFilter={signalHubInboxFilter}
            handledItemIds={handledSignalHubInboxItemIds}
            items={signalHubInboxItems}
            onFilterChange={setSignalHubInboxFilter}
            onMarkHandled={(itemId) => {
              setHandledSignalHubInboxItemIds((current) =>
                current.includes(itemId) ? current : [...current, itemId],
              );
            }}
          />
        )}
        {activeView === 'search' && (
          <SignalHubSearchView
            index={signalHubSearchIndex}
            onCreateListItemFromResult={handleCreateListItemFromSearchResult}
            onCreateOpportunityFromResult={handleCreateOpportunityFromSearchResult}
            onInsertResultToDocument={handleInsertSearchResultToDocument}
          />
        )}
        {activeView === 'channelManagement' && (
          <ChannelManagementView
            archiveCandidates={channelArchiveCandidates}
            channels={channelRows}
            members={channelMemberRows}
            userChannelPreferences={userChannelPreferences}
            onArchiveChannel={handleArchiveManagedChannel}
            onArchiveInactiveChannels={handleArchiveInactiveManagedChannels}
            onCreateChannel={handleCreateManagedChannel}
            onJoinChannel={handleJoinChannel}
            onOpenChannel={handleChannelSelect}
            onRestoreChannel={handleRestoreManagedChannel}
            onToggleFollowChannel={handleToggleFollowChannel}
          />
        )}
        {activeView === 'channels' && (
          <ChannelsView
            activeTab={activeChannelTab}
            activeLifecycleStage={activeChannelLifecycleStage}
            activeSmartLink={activeChannelSmartLink}
            actions={actions}
            documentAgentApi={cognitiveOsCommandApi}
            ideaCandidate={channelIdeaCandidate}
            knowledgeCandidates={knowledgeCandidates}
            knowledgePacket={channelKnowledgePacket}
            externalScanDigest={channelExternalScanDigest}
            externalScannerJobs={channelExternalScannerJobs}
            externalSources={channelExternalSources}
            governancePolicy={channelGovernancePolicy}
            huddleNotes={channelWorkspace.huddleNotes}
            ideaCandidateFeedbackCounts={
              channelIdeaCandidateFeedbackCounts[channelIdeaCandidate.id] ?? emptyIdeaCandidateFeedbackCounts
            }
            learningReview={learningLoopReview}
            attentionItems={channelAttentionRail}
            managedAgents={managedAgents}
            signalLinkedChannelMessageIds={signalLinkedChannelMessageIds}
            key={channelWorkspace.channel.id}
            currentActorId={channelActor?.id ?? ''}
            setActiveSmartLink={handleChannelSmartLinkChange}
            summary={channelSummary}
            workspace={channelWorkspace}
            onAddAiRole={handleAddChannelAiRole}
            onCreateCanvas={handleCreateChannelCanvas}
            onCreateCanvasBlockFromDiscussion={handleCreateCanvasBlockFromDiscussion}
            onCreateCanvasBlockFromMessage={handleCreateCanvasBlockFromMessage}
            onCreateDailyDiff={handleCreateChannelDailyDiff}
            onCreateDiscussion={handleCreateChannelDiscussion}
            onCreateExperimentListItem={handleCreateExperimentListItemFromMessage}
            onCreateExternalSource={handleCreateChannelExternalSource}
            onCreateHuddleNote={handleCreateHuddleNote}
            onCreateCanvasBlock={handleCreateChannelCanvasBlock}
            onCreateList={handleCreateChannelList}
            onCreateListItem={handleCreateChannelListItem}
            onCopyCanvas={handleCopyChannelCanvas}
            onDeleteCanvas={handleDeleteChannelCanvas}
            onDeleteCanvasBlock={handleDeleteChannelCanvasBlock}
            onDeleteListItem={handleDeleteChannelListItem}
            onCreateThread={handleCreateChannelThread}
            onDecideInvitation={handleDecideChannelInvitation}
            onExecuteWorkflowCommand={handleExecuteChannelWorkflowCommand}
            onInviteMember={handleInviteChannelMember}
            onMarkMessageAsSignal={handleMarkChannelMessageAsSignal}
            onPinMessage={handlePinChannelMessage}
            onQueueExternalScanJob={handleQueueChannelExternalScanJob}
            onReadThread={handleMarkChannelThreadRead}
            onGenerateHuddleListItems={handleGenerateHuddleListItems}
            onGenerateHuddleOpportunityDraft={handleGenerateHuddleOpportunityDraft}
            onPromoteApprovedActionToIdea={handlePromoteApprovedActionToIdea}
            onPromoteDailyDiffAction={handlePromoteDailyDiffAction}
            onQueueWorkflowTemplate={handleQueueWorkflowTemplateIntent}
            onRemoveMember={handleRemoveChannelMember}
            onSelectTab={handleChannelTabSelect}
            onReviewIdeaCandidate={handleChannelIdeaCandidateReview}
            onReviewKnowledgePacket={handleChannelKnowledgePacketReview}
            onSendMessage={handleChannelMessageSend}
            onRecordIdeaCandidateFeedback={handleIdeaCandidateFeedback}
            onToggleMessageReaction={handleToggleChannelMessageReaction}
            onToggleMessageLater={(message) => handleToggleChannelMessageUserFlag(message, 'laterByUserIds')}
            onToggleMessageSaved={(message) => handleToggleChannelMessageUserFlag(message, 'savedByUserIds')}
            onUpdateCanvas={handleUpdateChannelCanvas}
            onUpdateCanvasBlock={handleUpdateChannelCanvasBlock}
            onUpdateList={handleUpdateChannelList}
            onUpdateListItem={handleUpdateChannelListItem}
            onUpdateMemberRole={handleUpdateChannelMemberRole}
            pendingCanvasFocusCanvasId={pendingChannelCanvasFocusCanvasId}
            pendingListFocusItemId={pendingChannelListFocusItemId}
            workflowTemplates={workflowTemplateRegistry}
            onCanvasFocusSettled={(canvasId) => {
              setPendingChannelCanvasFocusCanvasId((current) => (current === canvasId ? undefined : current));
            }}
            onListFocusSettled={(itemId) => {
              setPendingChannelListFocusItemId((current) => (current === itemId ? undefined : current));
            }}
            showTabbar={false}
          />
        )}
        {activeView === 'diff' && <DailyDiffView diffs={cognitiveDiffRows} />}
        {activeView === 'radar' && (
          <OpportunityRadarView
            channels={channelRows}
            organizationScope={organizationScope}
            organizationScopeLabel={organizationScopeLabel}
            rows={opportunityRadarRows}
            selectedRow={selectedOpportunityRow}
            signalInboxRows={opportunitySignalInboxRows}
            userChannelPreferences={userChannelPreferences}
            onArchive={handleArchiveOpportunity}
            onAssignOwner={handleAssignOpportunityOwner}
            onCreateOpportunityFromSignal={handleCreateOpportunityFromSignal}
            onCreateIdea={handleCreateIdeaFromOpportunity}
            onDismiss={handleDismissOpportunity}
            onJoinChannel={handleJoinChannel}
            onOrganizationScopeChange={handleOrganizationScopeChange}
            onRequestResearch={handleRequestOpportunityResearch}
            onSelectOpportunity={setSelectedOpportunityId}
            onToggleFollowChannel={handleToggleFollowChannel}
            onTogglePinChannel={handleTogglePinChannel}
          />
        )}
        {activeView === 'actions' && (
          <ActionQueueView
            actions={visibleActions}
            cognitiveDiffs={cognitiveDiffRows}
            riskFilter={riskFilter}
            setRiskFilter={setRiskFilter}
            onDecision={handleActionDecision}
            onPromoteToIdea={handlePromoteApprovedActionToIdea}
          />
        )}
        {activeView === 'ideas' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="Idea 池" />
        )}
        {activeView === 'ideas' && channelScopedIdeas.length > 0 && (
          <IdeaCenterView
            channels={channelRows}
            ideas={channelScopedIdeas}
            agentRuntimeRuns={agentRuntimeRuns}
            organizationScope={selectedChannelScope}
            organizationScopeLabel={selectedChannel.name}
            connectorReceipt={connectorReceipt}
            handoffOperationTimeline={handoffOperationTimeline}
            handoffPayload={projectHandoff}
            handoffTargetSystem={handoffTargetSystem}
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
        )}
        {activeView === 'knowledge' && (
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
        )}
        <ProjectWorkflowViews
          activeIdea={activeWorkflowIdea}
          activeView={activeView}
          adapterPayload={adapterPayload}
          approvalGrant={projectApprovalGrant}
          approvalGrantStatus={projectApprovalGrantMessage}
          channelScopedIdeas={channelScopedIdeas}
          connectorJob={connectorJob}
          connectorReadiness={connectorReadiness}
          connectorReceipt={connectorReceipt}
          connectorRequest={connectorRequest}
          handoffOperationTimeline={handoffOperationTimeline}
          handoffPayload={projectHandoff}
          handoffStatusKey={handoffStatusKey}
          handoffTargetSystem={handoffTargetSystem}
          learningLoopImpactMessage={learningLoopImpactMessage}
          onApplyLearningLoopImpact={handleApplyLearningLoopImpact}
          onApproveProject={handleApproveProject}
          onFailConnectorJob={handleFailConnectorJob}
          onMintApprovalToken={handleMintProjectApprovalToken}
          onOpenKnowledge={() => openWorkspaceView('knowledge', { preserveOrganizationScope: true })}
          onOpenWorkOrders={() => openWorkspaceView('workOrders', { preserveOrganizationScope: true })}
          onPromoteReviewAction={handlePromoteReviewAction}
          onQueueConnectorJob={handleQueueConnectorJob}
          onReceiveProjectStatusCallback={handleReceiveProjectManagementStatusCallback}
          onRefreshPostLaunchReview={handleRefreshPostLaunchReview}
          onRetryConnectorJob={handleRetryConnectorJob}
          onRunConnectorJob={handleRunConnectorJob}
          onSelectIdea={setSelectedIdeaId}
          onSubmitProject={handleSubmitProject}
          onSyncKnowledgeIntake={handleReviewKnowledgeIntakeSync}
          onTargetSystemChange={setHandoffTargetSystem}
          onWorkOrderStatusFilterChange={setWorkOrderStatusFilter}
          onWorkOrderTransition={handleWorkOrderTransition}
          pipeline={productionPipeline}
          postLaunchAnalysis={effectivePostLaunchAnalysis}
          postLaunchReviewBundleSource={backendPostLaunchReviewBundle ? 'backend' : 'local'}
          postLaunchReviewRefreshMessage={postLaunchReviewRefreshMessage}
          productionActivationPlan={productionActivationPlan}
          productionStatusRecord={effectiveProductionStatusRecord}
          projectPackage={projectPackage}
          promotedReviewActionIds={promotedReviewActionIds}
          qualityGate={qualityGate}
          requiresApprovalGrant={cognitiveOsApiMode.mode === 'backend'}
          review={effectiveLearningLoopReview}
          reviewKnowledgeIntakePackage={effectiveReviewKnowledgeIntakePackage}
          reviewSession={effectivePostLaunchReviewSession}
          selectedChannel={selectedChannel}
          visibleWorkOrders={visibleWorkOrders}
          workOrderStatusFilter={workOrderStatusFilter}
          workOrderSummary={workOrderSummary}
        />
        <OperationsAdminViews
          activeView={activeView}
          agentModelDryRunResults={agentModelDryRunResults}
          agentModelProviders={agentModelProviders}
          agentModelRoutes={agentModelRoutes}
          agentRoleTemplates={agentRoleTemplates}
          agentRuntimeRuns={agentRuntimeRuns}
          agentTraceProjection={agentTraceProjection}
          apiMode={cognitiveOsApiMode}
          auditEvents={auditEvents}
          auditExportStatus={auditExportStatus}
          backendApiContract={backendApiContract}
          backendHealth={backendHealth}
          backendReadiness={backendReadiness}
          backendResourceCatalog={backendResourceCatalog}
          backendWorkerCycles={backendWorkerCycles}
          channelCanvases={channelCanvases}
          channelLists={channelLists}
          channels={channelRows}
          configs={connectorConfigs}
          connectorDefinitions={connectorDefinitions}
          connectorRemediationRecords={connectorRemediationRecords}
          connectorWorkerRuns={connectorWorkerRuns}
          externalScannerOperations={externalScannerOperationsOverview}
          innovationOperationsSource={backendInnovationOperations ? 'backend' : 'local'}
          jiraValidationResult={jiraValidationResult}
          managedAgents={managedAgents}
          operationsOverview={effectiveWorkerOperationsOverview}
          planeValidationResult={planeValidationResult}
          readinessByTarget={connectorReadinessByTarget}
          records={visibleConnectorJobRecords}
          roleBindings={roleBindings}
          serviceCredentials={serviceCredentials}
          statusFilter={connectorJobStatusFilter}
          summary={connectorJobSummary}
          userChannelPreferences={userChannelPreferences}
          workflowOutboxItems={workflowOutboxItems}
          workflowOutboxSummary={workflowOutboxSummary}
          workflowOutboxWorkerRuns={workflowOutboxWorkerRuns}
          onAddExternalScannerRoleBinding={handleAddExternalScannerRoleBinding}
          onAgentModelRouteChange={handleAgentModelRouteChange}
          onAgentModelRouteDryRun={handleAgentModelRouteDryRun}
          onAuditExport={handleAuditExport}
          onConnectorRemediationAction={handleConnectorRemediationAction}
          onCreateManagedAgent={handleCreateManagedAgent}
          onCreateRoleBinding={handleCreateRoleBinding}
          onDecideGovernanceApproval={handleGovernanceApprovalDecision}
          onDeleteRoleBinding={handleDeleteRoleBinding}
          onFailJob={handleFailConnectorJob}
          onMarkConfigured={handleMarkConnectorConfigured}
          onOpenOperations={() => openWorkspaceView('jobs')}
          onOpenPipeline={() => openWorkspaceView('pipeline')}
          onOpenProjectReview={(ideaId) => {
            const idea = ideaRows.find((item) => item.id === ideaId);
            openWorkspaceView('review', {
              focusIdeaId: ideaId,
              organizationScope: createSourceChannelOrganizationScope(idea?.sourceChannelId ?? selectedChannel.id),
              preserveOrganizationScope: true,
            });
          }}
          onOutboxTransition={handleOutboxTransition}
          onRemoveManagedAgent={handleRemoveManagedAgent}
          onResolveExternalSourcePolicy={handleResolveExternalSourcePolicy}
          onRetryJob={handleRetryConnectorJob}
          onRunBackendWorkerCycle={handleRunBackendWorkerCycle}
          onRunJob={handleRunConnectorJob}
          onRunOutboxWorkerBatch={handleRunOutboxWorkerBatch}
          onSetMode={handleSetConnectorMode}
          onStatusFilterChange={setConnectorJobStatusFilter}
          onToggleEnabled={handleToggleConnectorEnabled}
          onToggleManagedAgentStatus={handleToggleManagedAgentStatus}
          onToggleRoleBindingStatus={handleToggleRoleBindingStatus}
          onUpdateJiraConnectorSettings={handleUpdateJiraConnectorSettings}
          onValidateJiraConnector={handleValidateJiraConnector}
          onValidatePlaneConnector={handleValidatePlaneConnector}
        />
      </main>

      <AiEventLayer
        auditEvents={auditEvents}
        eventContext={aiEventPanelContext}
        isDrawerVisible={shouldShowAiEventDrawer}
        isToastVisible={shouldShowAiEventToast}
        qualityGate={qualityGate}
        readiness={readiness}
        selectedChannel={selectedChannel}
        selectedIdea={activeWorkflowIdea}
        triggerCount={aiEventPanelState.triggerCount}
        onClose={() => {
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        }}
        onOpen={() => {
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        }}
        onOpenContext={openAiEventContext}
      />
    </div>
  );
}



export default App;
