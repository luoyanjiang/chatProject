import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './App.css';
import {
  getAllProjectDashboardOverrides,
  hydrateProjectDashboardOverrides,
  subscribeProjectDashboardOverrides,
} from './domain/projectDashboardStore';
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
import { cognitiveOsApiMode } from './app/appRuntime';
import { useRealtimeChannelMessages } from './app/useRealtimeChannelMessages';
import { AiEventLayer } from './components/AiEventLayer';
import { Header } from './components/AppHeader';
import { AppSidebar, type SidebarInboxQuickFilter } from './components/AppSidebar';
import { AppWorkspaceChrome } from './components/AppWorkspaceChrome';
import { parseChannelArtifactPageHash } from './components/channelArtifactPageModel';
import type { ChannelComposerDraftRequest } from './components/ChannelsView';
import {
  getAppNavigationThemeCssVars,
  getNextAppNavigationThemeKey,
} from './domain/appNavThemeModel';
import { getChannelNavigationLabel } from './domain/channelNavigation';
import type { ChannelNavigationSelection } from './domain/channelNavigation';
import { buildSidebarDirectMessageEntries } from './domain/directMessageConversations';
import { isProjectBrdCanvas } from './domain/channelCanvasTemplates';
import type { HuddleFollowUpDraft } from './domain/channelHuddleNotes';
import {
  buildProjectBrdDocumentFromCanvas,
  buildProjectRequirementListFromBrd,
  getProjectRequirementListSourceRef,
  type ProjectInitiationSnapshot,
} from './domain/projectChannelGovernance';
import type { ProjectManagementScenarioKey, ProjectPriorityModelId } from './domain/projectPriority';
import {
  createEmptySlackWorkspaceHistory,
  type SlackWorkspaceHistoryEntry,
  type SlackWorkspaceHistoryState,
} from './domain/workspaceHistory';
import type { ChannelToolDraftKey, ChannelWorkspaceTabKey, PrimaryWorkspaceKey } from './domain/workspaceNavigation';
import { resolvePrimaryWorkspaceFromView } from './domain/workspaceNavigation';

function App() {
  const snapshotState = useAppSnapshotState();
  // 项目仪表盘编辑覆盖层 ↔ localStorage 快照层双向桥：加载后 hydrate 到模块 store，
  // 之后每次编辑回写 CognitiveOsSnapshot.projectDashboardOverrides（既有持久化 effect 落 localStorage），
  // 因此仪表盘的例会/成员/里程碑/目标编辑跨刷新保留。
  const { isSnapshotLoaded: isDashboardSnapshotLoaded, setProjectDashboardOverrides } = snapshotState;
  const projectDashboardOverridesRef = useRef(snapshotState.projectDashboardOverrides);
  // 保持 ref 指向最新的持久化覆盖层（在 effect 里同步，避免在 render 期间写 ref）。
  useEffect(() => {
    projectDashboardOverridesRef.current = snapshotState.projectDashboardOverrides;
  });
  useEffect(() => {
    if (!isDashboardSnapshotLoaded) {
      return;
    }

    hydrateProjectDashboardOverrides(projectDashboardOverridesRef.current);

    return subscribeProjectDashboardOverrides(() => {
      setProjectDashboardOverrides(getAllProjectDashboardOverrides());
    });
  }, [isDashboardSnapshotLoaded, setProjectDashboardOverrides]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activeChannelToolDraft, setActiveChannelToolDraft] = useState<ChannelToolDraftKey | undefined>();
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedProjectPriorityModelId, setSelectedProjectPriorityModelId] =
    useState<ProjectPriorityModelId>('rice');
  const [selectedProjectManagementScenario, setSelectedProjectManagementScenario] =
    useState<ProjectManagementScenarioKey>('overview');
  // F3：把 项目管理 工作台里选中的项目提升到 App。ChannelsView 以 channel.id 为 key，
  // 进入项目频道会重挂工作台并清空其内部 useState；提升到重挂边界之外后选择得以存活。
  const [selectedProjectManagementProjectId, setSelectedProjectManagementProjectId] = useState<string | undefined>(
    undefined,
  );
  // 立项评审池快照现在住在快照持久化层（useAppSnapshotState），刷新/离线不丢。
  const { projectInitiationSnapshots, setProjectInitiationSnapshots } = snapshotState;
  const [pendingChannelComposerDraft, setPendingChannelComposerDraft] =
    useState<ChannelComposerDraftRequest | undefined>();
  const [pendingChannelThreadRootMessageId, setPendingChannelThreadRootMessageId] = useState<string | undefined>();
  const [workspaceHistory, setWorkspaceHistory] = useState<SlackWorkspaceHistoryState>(
    createEmptySlackWorkspaceHistory,
  );
  const isRestoringWorkspaceHistoryRef = useRef(false);
  const {
    activeChannelLifecycleStage,
    activeView,
    auditEvents,
    channelTreeExpansion,
    navigationTheme,
    selectedChannelId,
    setActiveChannelTab,
    setActiveView,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setNavigationTheme,
    setPendingChannelCanvasFocusBlockId,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusListId,
    setSelectedChannelId,
    setSignalHubInboxFilter,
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
  // Phase 1b/3b 实时投递：backend 模式订阅 SSE，把他人的频道消息合并进快照，并按
  // 当前用户身份发送在线心跳、接收全量在线态快照（local 模式静默不启用）。
  useRealtimeChannelMessages({
    backendBaseUrl:
      cognitiveOsApiMode.mode === 'backend' ? cognitiveOsApiMode.backendBaseUrl : undefined,
    workspaceId: cognitiveOsApiMode.workspaceId,
    setChannelMessages: snapshotState.setChannelMessageRows,
    setChannelThreads: snapshotState.setChannelThreads,
    setDirectMessages: snapshotState.setDirectMessages,
    currentUserId: models.channelActor?.id,
    currentUserName: models.channelActor?.name,
  });
  const activeWorkspaceHistoryEntry = useMemo<SlackWorkspaceHistoryEntry>(() => {
    const primaryWorkspace = resolvePrimaryWorkspaceFromView(activeView);
    const label =
      primaryWorkspace === 'channels' && !isChannelManagementView
        ? `${getChannelNavigationLabel(selectedChannel)} / ${activeWorkspaceLabel}`
        : activeWorkspaceLabel;

    return {
      channelTab: activeChannelTabForView,
      id:
        primaryWorkspace === 'channels'
          ? `${selectedChannel.id}:${activeView}:${activeChannelTabForView}`
          : activeView,
      label,
      view: activeView,
    };
  }, [activeChannelTabForView, activeView, activeWorkspaceLabel, isChannelManagementView, selectedChannel]);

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
  const handleSidebarChannelSelect = (channelId: string, selection?: ChannelNavigationSelection) => {
    setActiveChannelToolDraft(undefined);

    if (selection?.projectManagementScenario) {
      setSelectedProjectManagementScenario(selection.projectManagementScenario);
      handleChannelSelect(channelId);
      handleChannelTabSelect('priority');
      return;
    }

    handleChannelSelect(channelId);
  };
  const openWorkspaceHistoryEntry = (entry: SlackWorkspaceHistoryEntry) => {
    setActiveChannelToolDraft(undefined);

    if (entry.view === 'channels') {
      handleChannelTabSelect(entry.channelTab);
      return;
    }

    openWorkspaceView(entry.view, {
      channelTab: entry.channelTab,
      preserveOrganizationScope: true,
    });
  };
  const handleNavigateWorkspaceHistory = (targetIndex: number) => {
    const targetEntry = workspaceHistory.entries[targetIndex];

    if (!targetEntry || targetIndex === workspaceHistory.currentIndex) {
      return;
    }

    isRestoringWorkspaceHistoryRef.current = true;
    setWorkspaceHistory((current) => ({
      ...current,
      currentIndex: targetIndex,
    }));
    openWorkspaceHistoryEntry(targetEntry);
  };
  const handleOpenChannelToolDraft = (draft: ChannelToolDraftKey) => {
    setActiveChannelToolDraft(draft);
    handleChannelTabSelect('discussion');
  };
  const handleOpenProjectManagementPriority = () => {
    setActiveChannelToolDraft(undefined);
    setSelectedProjectManagementScenario('priority');
    handleChannelSelect('channel-project-management');
    handleChannelTabSelect('priority');
  };
  const handleOpenPrimaryWorkspaceFromCommand = (workspace: PrimaryWorkspaceKey) => {
    setActiveChannelToolDraft(undefined);
    handlePrimaryWorkspaceSelect(workspace);
  };
  const handleOpenGlobalSearch = (query = '') => {
    setGlobalSearchQuery(query);
    handleOpenPrimaryWorkspaceFromCommand('search');
  };
  const handleToggleNavigationTheme = () => {
    setNavigationTheme((current) => getNextAppNavigationThemeKey(current));
  };
  const handleOpenAiEventsPanel = () => {
    setIsAiEventPanelOpen(true);
    setIsAiEventPanelDismissed(false);
  };
  const handleOpenInboxFromSidebar = (filter: SidebarInboxQuickFilter) => {
    setSignalHubInboxFilter(filter);
    handleOpenPrimaryWorkspaceFromCommand('inbox');
  };
  const handleOpenDocumentsWorkspace = () => {
    setActiveChannelToolDraft(undefined);
    handlePrimaryWorkspaceSelect('channels');
    handleChannelTabSelect('canvas');
  };
  const handleOpenChannelThreadFromInbox = (channelId: string, rootMessageId: string) => {
    setActiveChannelToolDraft(undefined);
    setPendingChannelThreadRootMessageId(rootMessageId);
    handleChannelSelect(channelId);
  };
  const handleInsertHuddleFollowUpDraftToComposer = ({
    channelId,
    draft,
    noteId,
  }: {
    channelId: string;
    draft: HuddleFollowUpDraft;
    noteId: string;
  }) => {
    setActiveChannelToolDraft(undefined);
    setSelectedChannelId(channelId);
    setActiveView('channels');
    setActiveChannelTab('discussion');
    setPendingChannelComposerDraft({
      body: draft.body,
      channelId,
      id: `huddle-follow-up:${noteId}:${Date.now()}`,
      sourceLabel: draft.title,
      sourceRefs: draft.sourceRefs,
    });
  };
  const handleUpsertProjectInitiationSnapshot = (snapshot: ProjectInitiationSnapshot) => {
    setProjectInitiationSnapshots((current) => {
      const existingSnapshot = current.find((item) => item.id === snapshot.id);

      if (!existingSnapshot) {
        return [snapshot, ...current];
      }

      return current.map((item) => (item.id === snapshot.id ? snapshot : item));
    });
  };
  const handleEnsureProjectRequirementList = (snapshot: ProjectInitiationSnapshot) => {
    const requirementSourceRef = getProjectRequirementListSourceRef(snapshot.projectChannelId);
    const existingList = snapshotState.channelLists.find(
      (list) => list.channelId === snapshot.projectChannelId && list.sourceRefs.includes(requirementSourceRef),
    );

    if (existingList) {
      setPendingChannelListFocusListId(existingList.id);
      return existingList.id;
    }

    const brdCanvas = snapshotState.channelCanvases.find(
      (canvas) => canvas.channelId === snapshot.projectChannelId && isProjectBrdCanvas(canvas),
    );

    if (!brdCanvas) {
      return undefined;
    }

    const brd = buildProjectBrdDocumentFromCanvas({
      blocks: snapshotState.channelCanvasBlocks.filter((block) => block.canvasId === brdCanvas.id),
      canvas: brdCanvas,
      projectTitle: snapshot.projectTitle,
    });
    const { items, list } = buildProjectRequirementListFromBrd({
      actorId: snapshot.submittedBy,
      brd,
      now: new Date().toISOString(),
      ownerId: snapshot.ownerId,
    });

    snapshotState.setChannelLists((current) => [...current, list]);
    snapshotState.setChannelListItems((current) => [...current, ...items]);
    setPendingChannelListFocusListId(list.id);

    return list.id;
  };

  useEffect(() => {
    const applyArtifactHash = () => {
      if (typeof window === 'undefined') {
        return;
      }

      const request = parseChannelArtifactPageHash(window.location.hash);
      if (!request) {
        return;
      }

      setActiveChannelToolDraft(undefined);
      setSelectedChannelId(request.channelId);
      setActiveView('channels');
      setActiveChannelTab(request.tab);

      if (request.kind === 'canvas') {
        setPendingChannelCanvasFocusCanvasId(request.artifactId);
        setPendingChannelCanvasFocusBlockId(request.blockId);
        setPendingChannelListFocusListId(undefined);
      } else {
        setPendingChannelCanvasFocusBlockId(undefined);
        setPendingChannelCanvasFocusCanvasId(undefined);
        setPendingChannelListFocusListId(request.artifactId);
      }

      if (!request.blockId) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
    };

    applyArtifactHash();
    window.addEventListener('hashchange', applyArtifactHash);

    return () => window.removeEventListener('hashchange', applyArtifactHash);
  }, [
    setActiveChannelTab,
    setActiveView,
    setPendingChannelCanvasFocusBlockId,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusListId,
    setSelectedChannelId,
  ]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
        event.preventDefault();
        setIsSidebarCollapsed((current) => !current);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setWorkspaceHistory((current) => {
      const isRestoring = isRestoringWorkspaceHistoryRef.current;
      isRestoringWorkspaceHistoryRef.current = false;
      const currentEntry = current.entries[current.currentIndex];

      if (currentEntry?.id === activeWorkspaceHistoryEntry.id) {
        return current;
      }

      if (isRestoring) {
        const restoredIndex = current.entries.findIndex((entry) => entry.id === activeWorkspaceHistoryEntry.id);

        if (restoredIndex >= 0) {
          return {
            ...current,
            currentIndex: restoredIndex,
          };
        }
      }

      const preservedEntries = current.entries.slice(0, current.currentIndex + 1);
      const nextEntries = [...preservedEntries, activeWorkspaceHistoryEntry].slice(-8);

      return {
        currentIndex: nextEntries.length - 1,
        entries: nextEntries,
      };
    });
  }, [activeWorkspaceHistoryEntry]);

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
  const sidebarDirectMessageEntries = useMemo(
    () => buildSidebarDirectMessageEntries(snapshotState.channelMemberRows, selectedChannelId),
    [snapshotState.channelMemberRows, selectedChannelId],
  );
  const isStandaloneChannelToolWorkspace = activeView === 'channels' && activeChannelToolDraft === 'workflow';
  const workspaceClassName = isStandaloneChannelToolWorkspace
    ? 'workspace standalone-workspace'
    : activePrimaryWorkspace === 'channels' && !isChannelManagementView
      ? 'workspace channel-workspace-page'
      : 'workspace';
  const appShellClassName = [
    'app-shell',
    isStandaloneChannelToolWorkspace ? 'standalone-workspace-shell' : undefined,
    !isStandaloneChannelToolWorkspace && isSidebarCollapsed ? 'sidebar-collapsed' : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={appShellClassName}
      data-nav-theme={navigationTheme}
      style={getAppNavigationThemeCssVars(navigationTheme) as CSSProperties}
    >
      {!isStandaloneChannelToolWorkspace && (
        <Header
          activeView={activeView}
          aiEventCount={aiEventPanelState.triggerCount}
          isCompactChannelChrome={activePrimaryWorkspace === 'channels' && !isChannelManagementView}
          navigationTheme={navigationTheme}
          selectedChannel={selectedChannel}
          signalHubSearchIndex={models.signalHubSearchIndex}
          onOpenAiEvents={handleOpenAiEventsPanel}
          onOpenGlobalSearch={handleOpenGlobalSearch}
          onOpenPrimaryWorkspace={handleOpenPrimaryWorkspaceFromCommand}
          onNavigateWorkspaceHistory={handleNavigateWorkspaceHistory}
          onPrepareProject={() =>
            openWorkspaceView('package', { preserveOrganizationScope: activeView !== 'channels' })
          }
          onSelectChannelTab={handleChannelTabSelectFromChrome}
          onToggleNavigationTheme={handleToggleNavigationTheme}
          workspaceHistoryEntries={workspaceHistory.entries}
          workspaceHistoryIndex={workspaceHistory.currentIndex}
        />
      )}
      {!isStandaloneChannelToolWorkspace && (
        <AppSidebar
          activePrimaryWorkspace={activePrimaryWorkspace}
          aiEventCount={aiEventPanelState.triggerCount}
          attentionItems={models.channelAttentionRail}
          channelNavigationGroup={channelNavigationGroup}
          channelNavigationTree={channelNavigationTree}
          channelTreeExpansion={channelTreeExpansion}
          directMessageEntries={sidebarDirectMessageEntries}
          isCollapsed={isSidebarCollapsed}
          isDocumentsTabActive={activeChannelTabForView === 'canvas'}
          selectedChannelId={selectedChannelId}
          selectedProjectManagementScenario={selectedProjectManagementScenario}
          onChannelSelect={handleSidebarChannelSelect}
          onChannelTreeBranchToggle={handleToggleChannelTreeBranch}
          onCollapseToggle={() => setIsSidebarCollapsed((current) => !current)}
          onOpenAiEvents={handleOpenAiEventsPanel}
          onOpenAssistant={() => openWorkspaceView('assistant')}
          onOpenChannelManagement={() => openWorkspaceView('channelManagement')}
          onOpenDocumentsWorkspace={handleOpenDocumentsWorkspace}
          onOpenInbox={handleOpenInboxFromSidebar}
          onPrimaryWorkspaceSelect={handlePrimaryWorkspaceSelect}
        />
      )}

      <main className={workspaceClassName}>
        {!isStandaloneChannelToolWorkspace && (
          <>
            <AppWorkspaceChrome
              activeChannelLifecycleStage={activeChannelLifecycleStage}
              activeChannelTab={activeChannelTabForView}
              activeView={activeView}
              channelWorkspace={channelWorkspace}
              memberDirectory={snapshotState.channelMemberRows}
              shouldShowChannelTabs={activePrimaryWorkspace === 'channels' && !isChannelManagementView}
              shouldShowOpportunitySpine={shouldShowOpportunityLifecycleSpine}
              spine={opportunityLifecycleSpine}
              onAddAiRole={channelWorkspaceActions.handleAddChannelAiRole}
              onAdvanceOpportunityLifecycle={handleAdvanceOpportunityLifecycle}
              onCreateHuddleNote={channelWorkspaceActions.handleCreateHuddleNote}
              onInviteMember={channelWorkspaceActions.handleInviteChannelMember}
              onOpenOpportunityStep={handleOpenOpportunityLifecycleView}
              onCreateChannelCanvas={handleCreateChannelCanvasFromTabs}
              onCreateChannelList={handleCreateChannelListFromTabs}
              onOpenChannelToolDraft={handleOpenChannelToolDraft}
              onSelectChannelTab={handleChannelTabSelectFromChrome}
            />
            <AppSignalHubRoutes
              channelWorkspaceActions={channelWorkspaceActions}
              globalSearchQuery={globalSearchQuery}
              models={models}
              onInsertHuddleFollowUpDraftToComposer={handleInsertHuddleFollowUpDraftToComposer}
              onOpenChannelThreadFromInbox={handleOpenChannelThreadFromInbox}
              onOpenGlobalSearchFromInbox={handleOpenGlobalSearch}
              operationsAdminActions={operationsAdminActions}
              runtimeActions={runtimeActions}
              signalHubActions={signalHubActions}
              snapshotState={snapshotState}
            />
          </>
        )}
        {activeView === 'channels' && (
          <AppChannelsRoute
            activeChannelToolDraft={activeChannelToolDraft}
            channelWorkspaceActions={channelWorkspaceActions}
            models={models}
            projectPriorityModelId={selectedProjectPriorityModelId}
            projectInitiationSnapshots={projectInitiationSnapshots}
            onCloseChannelToolDraft={() => setActiveChannelToolDraft(undefined)}
            onComposerDraftSettled={(draftId) => {
              setPendingChannelComposerDraft((current) => (current?.id === draftId ? undefined : current));
            }}
            onEnsureProjectRequirementList={handleEnsureProjectRequirementList}
            onOpenChannelToolDraft={handleOpenChannelToolDraft}
            onOpenProjectManagementPriority={handleOpenProjectManagementPriority}
            onUpsertProjectInitiationSnapshot={handleUpsertProjectInitiationSnapshot}
            onProjectPriorityModelChange={setSelectedProjectPriorityModelId}
            projectManagementScenario={selectedProjectManagementScenario}
            onProjectManagementScenarioChange={setSelectedProjectManagementScenario}
            projectManagementSelectedProjectId={selectedProjectManagementProjectId}
            onProjectManagementSelectedProjectIdChange={setSelectedProjectManagementProjectId}
            onThreadFocusSettled={(rootMessageId) => {
              setPendingChannelThreadRootMessageId((current) =>
                current === rootMessageId ? undefined : current,
              );
            }}
            pendingComposerDraft={pendingChannelComposerDraft}
            pendingThreadRootMessageId={pendingChannelThreadRootMessageId}
            runtimeActions={runtimeActions}
            signalHubActions={signalHubActions}
            snapshotState={snapshotState}
          />
        )}
        {!isStandaloneChannelToolWorkspace && (
          <>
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
          </>
        )}
      </main>

      {!isStandaloneChannelToolWorkspace && (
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
      )}
    </div>
  );
}



export default App;
