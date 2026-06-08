import './App.css';
import {
  cognitiveOsApiMode,
  cognitiveOsDemoToolsEnabled,
} from './app/appRuntime';
import { AppChannelsRoute } from './app/AppChannelsRoute';
import { AppIdeaRoute } from './app/AppIdeaRoute';
import { AppProjectRoutes } from './app/AppProjectRoutes';
import { AppSignalHubRoutes } from './app/AppSignalHubRoutes';
import { useAppChannelWorkspaceActions } from './app/useAppChannelWorkspaceActions';
import { useAppNavigationRuntimeActions } from './app/useAppNavigationRuntimeActions';
import { useAppOperationsAdminActions } from './app/useAppOperationsAdminActions';
import { useAppProjectDeliveryActions } from './app/useAppProjectDeliveryActions';
import { useAppSignalHubActions } from './app/useAppSignalHubActions';
import { useAppSnapshotState } from './app/useAppSnapshotState';
import { useAppWorkspaceModels } from './app/useAppWorkspaceModels';
import { AiEventLayer } from './components/AiEventLayer';
import { AppSidebar } from './components/AppSidebar';
import { AppWorkspaceChrome } from './components/AppWorkspaceChrome';
import { KnowledgeSyncView } from './components/KnowledgeLearningViews';
import { OperationsAdminViews } from './components/OperationsAdminViews';
import {
  createSourceChannelOrganizationScope,
} from './domain/workspaceNavigation';

function App() {
  const snapshotState = useAppSnapshotState();
  const {
    activeChannelLifecycleStage,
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
    channelLists,
    channelRows,
    channelTreeExpansion,
    connectorConfigs,
    connectorJobStatusFilter,
    connectorRemediationRecords,
    connectorWorkerRuns,
    ideaRows,
    jiraValidationResult,
    managedAgents,
    organizationScope,
    planeValidationResult,
    roleBindings,
    selectedChannelId,
    serviceCredentials,
    setConnectorJobStatusFilter,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    userChannelPreferences,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
  } = snapshotState;

  const models = useAppWorkspaceModels(snapshotState);
  const {
    activeChannelTabForView,
    activePrimaryWorkspace,
    activeWorkflowIdea,
    activeWorkspaceLabel,
    agentRoleTemplates,
    agentTraceProjection,
    aiEventPanelContext,
    aiEventPanelState,
    backendResourceCatalog,
    channelNavigationGroup,
    channelNavigationTree,
    channelScopedKnowledgeCandidates,
    channelWorkspace,
    connectorDefinitions,
    connectorJobSummary,
    connectorReadinessByTarget,
    effectiveWorkerOperationsOverview,
    externalScannerOperationsOverview,
    isChannelManagementView,
    isChannelPrimaryWorkspace,
    knowledgeInteractionInboxRows,
    opportunityLifecycleSpine,
    organizationScopedKnowledgeCandidates,
    organizationScopeLabel,
    qualityGate,
    readiness,
    selectedChannel,
    selectedChannelScope,
    shouldShowAiEventDrawer,
    shouldShowAiEventToast,
    shouldShowOpportunityLifecycleSpine,
    visibleConnectorJobRecords,
    workOrderLearningEntries,
    workOrderLearningSummary,
    workflowOutboxSummary,
  } = models;

  const runtimeActions = useAppNavigationRuntimeActions({
    selectedChannel,
    snapshotState,
  });
  const {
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
  } = runtimeActions;

  const signalHubActions = useAppSignalHubActions({
    models,
    runtimeActions,
    snapshotState,
  });
  const {
    handleKnowledgeReview,
    handleSimulateKnowledgePlatformCallback,
  } = signalHubActions;

  const channelWorkspaceActions = useAppChannelWorkspaceActions({
    models,
    runtimeActions,
    snapshotState,
  });

  const openAiEventContext = () => {
    openWorkspaceView(aiEventPanelContext.primaryView);
    if (aiEventPanelContext.primarySmartLink) {
      handleChannelSmartLinkChange(aiEventPanelContext.primarySmartLink);
    }
    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(true);
  };

  const projectDeliveryActions = useAppProjectDeliveryActions({
    models,
    runtimeActions,
    snapshotState,
  });
  const {
    handleAdvanceOpportunityLifecycle,
    handleConnectorRemediationAction,
    handleFailConnectorJob,
    handleLearningSync,
    handleOpenOpportunityLifecycleView,
    handleRetryConnectorJob,
    handleRunConnectorJob,
  } = projectDeliveryActions;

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
        <AppSignalHubRoutes
          channelWorkspaceActions={channelWorkspaceActions}
          models={models}
          runtimeActions={runtimeActions}
          signalHubActions={signalHubActions}
          snapshotState={snapshotState}
        />
        {activeView === 'channels' && (
          <AppChannelsRoute
            channelWorkspaceActions={channelWorkspaceActions}
            models={models}
            runtimeActions={runtimeActions}
            signalHubActions={signalHubActions}
            snapshotState={snapshotState}
          />
        )}
        <AppIdeaRoute
          channelWorkspaceActions={channelWorkspaceActions}
          models={models}
          projectDeliveryActions={projectDeliveryActions}
          runtimeActions={runtimeActions}
          snapshotState={snapshotState}
        />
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
        <AppProjectRoutes
          models={models}
          projectDeliveryActions={projectDeliveryActions}
          runtimeActions={runtimeActions}
          snapshotState={snapshotState}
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
