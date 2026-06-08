import './App.css';
import {
  cognitiveOsDemoToolsEnabled,
} from './app/appRuntime';
import { AppChannelsRoute } from './app/AppChannelsRoute';
import { AppIdeaRoute } from './app/AppIdeaRoute';
import { AppOperationsRoute } from './app/AppOperationsRoute';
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

function App() {
  const snapshotState = useAppSnapshotState();
  const {
    activeChannelLifecycleStage,
    activeView,
    auditEvents,
    channelRows,
    channelTreeExpansion,
    organizationScope,
    selectedChannelId,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    userChannelPreferences,
  } = snapshotState;

  const models = useAppWorkspaceModels(snapshotState);
  const {
    activeChannelTabForView,
    activePrimaryWorkspace,
    activeWorkflowIdea,
    activeWorkspaceLabel,
    aiEventPanelContext,
    aiEventPanelState,
    channelNavigationGroup,
    channelNavigationTree,
    channelScopedKnowledgeCandidates,
    channelWorkspace,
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
    workOrderLearningEntries,
    workOrderLearningSummary,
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
    handleLearningSync,
    handleOpenOpportunityLifecycleView,
  } = projectDeliveryActions;

  const operationsAdminActions = useAppOperationsAdminActions({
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
        <AppOperationsRoute
          models={models}
          operationsAdminActions={operationsAdminActions}
          projectDeliveryActions={projectDeliveryActions}
          runtimeActions={runtimeActions}
          snapshotState={snapshotState}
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
