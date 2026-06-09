import { useState } from 'react';
import './App.css';
import { AppChannelsRoute } from './app/AppChannelsRoute';
import { AppIdeaRoute } from './app/AppIdeaRoute';
import { AppKnowledgeRoute } from './app/AppKnowledgeRoute';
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
import type { ChannelToolDraftKey, ChannelWorkspaceTabKey, PrimaryWorkspaceKey } from './domain/workspaceNavigation';

function App() {
  const snapshotState = useAppSnapshotState();
  const [activeChannelToolDraft, setActiveChannelToolDraft] = useState<ChannelToolDraftKey | undefined>();
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const {
    activeChannelLifecycleStage,
    activeView,
    auditEvents,
    channelTreeExpansion,
    selectedChannelId,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusListId,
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
    channelWorkspace,
    isChannelManagementView,
    opportunityLifecycleSpine,
    qualityGate,
    readiness,
    selectedChannel,
    shouldShowAiEventDrawer,
    shouldShowAiEventToast,
    shouldShowOpportunityLifecycleSpine,
  } = models;

  const runtimeActions = useAppNavigationRuntimeActions({
    selectedChannel,
    snapshotState,
  });
  const {
    handleChannelSelect,
    handleChannelSmartLinkChange,
    handleChannelTabSelect,
    handlePrimaryWorkspaceSelect,
    handleToggleChannelTreeBranch,
    openWorkspaceView,
  } = runtimeActions;
  const handleChannelTabSelectFromChrome = (tab: ChannelWorkspaceTabKey) => {
    setActiveChannelToolDraft(undefined);
    handleChannelTabSelect(tab);
  };
  const handleOpenChannelToolDraft = (draft: ChannelToolDraftKey) => {
    setActiveChannelToolDraft(draft);
    handleChannelTabSelect('discussion');
  };
  const handleOpenPrimaryWorkspaceFromCommand = (workspace: PrimaryWorkspaceKey) => {
    setActiveChannelToolDraft(undefined);
    handlePrimaryWorkspaceSelect(workspace);
  };
  const handleOpenGlobalSearch = (query = '') => {
    setGlobalSearchQuery(query);
    handleOpenPrimaryWorkspaceFromCommand('search');
  };

  const signalHubActions = useAppSignalHubActions({
    models,
    runtimeActions,
    snapshotState,
  });

  const channelWorkspaceActions = useAppChannelWorkspaceActions({
    models,
    runtimeActions,
    snapshotState,
  });
  const {
    handleCreateChannelCanvas,
    handleCreateChannelList,
  } = channelWorkspaceActions;
  const handleCreateChannelCanvasFromTabs = () => {
    const canvasId = handleCreateChannelCanvas();
    if (canvasId) {
      setPendingChannelCanvasFocusCanvasId(canvasId);
    }

    return canvasId;
  };
  const handleCreateChannelListFromTabs = () => {
    const listId = handleCreateChannelList();
    if (listId) {
      setPendingChannelListFocusListId(listId);
    }

    return listId;
  };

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
          signalHubSearchIndex={models.signalHubSearchIndex}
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
          onOpenGlobalSearch={handleOpenGlobalSearch}
          onOpenOpportunityStep={handleOpenOpportunityLifecycleView}
          onOpenPrimaryWorkspace={handleOpenPrimaryWorkspaceFromCommand}
          onPrepareProject={() => openWorkspaceView('package', { preserveOrganizationScope: activeView !== 'channels' })}
          onCreateChannelCanvas={handleCreateChannelCanvasFromTabs}
          onCreateChannelList={handleCreateChannelListFromTabs}
          onOpenChannelToolDraft={handleOpenChannelToolDraft}
          onSelectChannelTab={handleChannelTabSelectFromChrome}
        />
        <AppSignalHubRoutes
          channelWorkspaceActions={channelWorkspaceActions}
          globalSearchQuery={globalSearchQuery}
          models={models}
          runtimeActions={runtimeActions}
          signalHubActions={signalHubActions}
          snapshotState={snapshotState}
        />
        {activeView === 'channels' && (
          <AppChannelsRoute
            activeChannelToolDraft={activeChannelToolDraft}
            channelWorkspaceActions={channelWorkspaceActions}
            models={models}
            onCloseChannelToolDraft={() => setActiveChannelToolDraft(undefined)}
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
        <AppKnowledgeRoute
          models={models}
          projectDeliveryActions={projectDeliveryActions}
          runtimeActions={runtimeActions}
          signalHubActions={signalHubActions}
          snapshotState={snapshotState}
        />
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
