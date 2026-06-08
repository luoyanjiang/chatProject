import './App.css';
import {
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsDemoToolsEnabled,
  initialSnapshot,
} from './app/appRuntime';
import { createActionQueuePromotionActions } from './app/appActionQueuePromotionActions';
import { createChannelManagementActions } from './app/appChannelManagementActions';
import { createKnowledgePlatformCallbackActions } from './app/appKnowledgePlatformCallbackActions';
import { createOpportunityActions } from './app/appOpportunityActions';
import { createReviewDecisionActions } from './app/appReviewDecisionActions';
import { useAppChannelWorkspaceActions } from './app/useAppChannelWorkspaceActions';
import { useAppNavigationRuntimeActions } from './app/useAppNavigationRuntimeActions';
import { useAppOperationsAdminActions } from './app/useAppOperationsAdminActions';
import { useAppProjectDeliveryActions } from './app/useAppProjectDeliveryActions';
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
    auditEvents,
    auditExportStatus,
    backendApiContract,
    backendHealth,
    backendInnovationOperations,
    backendReadiness,
    backendWorkerCycles,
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
    connectorRemediationRecords,
    connectorWorkerRuns,
    handledSignalHubInboxItemIds,
    handoffTargetSystem,
    ideaRows,
    jiraValidationResult,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    managedAgents,
    opportunityRows,
    organizationScope,
    pendingChannelCanvasFocusCanvasId,
    pendingChannelListFocusItemId,
    planeValidationResult,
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
    setAuditEvents,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelRows,
    setChannelTreeExpansion,
    setConnectorJobStatusFilter,
    setHandledSignalHubInboxItemIds,
    setHandoffTargetSystem,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setKnowledgeCandidates,
    setKnowledgeInteractionRecords,
    setOpportunityRows,
    setOrganizationScope,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusItemId,
    setRiskFilter,
    setSelectedChannelId,
    setSelectedIdeaId,
    setSelectedOpportunityId,
    setSignalHubInboxFilter,
    setSignalRows,
    setUserChannelPreferences,
    setWorkOrderStatusFilter,
    signalHubInboxFilter,
    signalRows,
    userChannelPreferences,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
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
    postLaunchReviewRefreshMessage,
    productionActivationPlan,
    productionPipeline,
    projectApprovalGrant,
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
    handleAdvanceOpportunityLifecycle,
    handleApplyLearningLoopImpact,
    handleApproveProject,
    handleAssignIdeaOwner,
    handleCompleteIdeaResearch,
    handleConnectorRemediationAction,
    handleFailConnectorJob,
    handleLearningSync,
    handleMintProjectApprovalToken,
    handleOpenOpportunityLifecycleView,
    handlePromoteReviewAction,
    handleQueueAgentArtifactQualityRemediation,
    handleQueueConnectorJob,
    handleQueueResearchPlaybookTaskAction,
    handleQueueValidationExperimentAction,
    handleReceiveProjectManagementStatusCallback,
    handleRefreshPostLaunchReview,
    handleReviewKnowledgeIntakeSync,
    handleRetryConnectorJob,
    handleRunConnectorJob,
    handleRunIdeaAgentResearch,
    handleSubmitProject,
    handleWorkOrderTransition,
  } = useAppProjectDeliveryActions({
    models,
    runtimeActions,
    snapshotState,
  });

  const {
    handleAddExternalScannerRoleBinding,
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
    handleAuditExport,
    handleCreateManagedAgent,
    handleCreateRoleBinding,
    handleDeleteRoleBinding,
    handleGovernanceApprovalDecision,
    handleMarkConnectorConfigured,
    handleOutboxTransition,
    handleRemoveManagedAgent,
    handleResolveExternalSourcePolicy,
    handleRunBackendWorkerCycle,
    handleRunOutboxWorkerBatch,
    handleSetConnectorMode,
    handleToggleConnectorEnabled,
    handleToggleManagedAgentStatus,
    handleToggleRoleBindingStatus,
    handleUpdateJiraConnectorSettings,
    handleValidateJiraConnector,
    handleValidatePlaneConnector,
  } = useAppOperationsAdminActions({
    models,
    runtimeActions,
    snapshotState,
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
