import { Header } from './AppHeader';
import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { OpportunityLifecycleSpineBanner } from './OpportunityLifecycleSpineBanner';
import type {
  ChannelLifecycleStageKey,
  ChannelToolDraftKey,
  ChannelWorkspaceTabKey,
  PrimaryWorkspaceKey,
  WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type { Channel, ChannelWorkspace, IdeaRecord } from '../domain/types';
import type { SignalHubSearchRecord } from '../domain/signalHubSearch';
import type { SlackWorkspaceHistoryEntry } from '../domain/workspaceHistory';
import type {
  OpportunityLifecycleSpine,
  OpportunityLifecycleTargetView,
} from '../domain/opportunityLifecycle';

export function AppWorkspaceChrome({
  activeChannelLifecycleStage,
  activeChannelTab,
  activeView,
  activeWorkspaceLabel,
  aiEventCount,
  channelWorkspace,
  signalHubSearchIndex,
  selectedChannel,
  selectedIdea,
  shouldShowChannelTabs,
  shouldShowOpportunitySpine,
  spine,
  onAdvanceOpportunityLifecycle,
  onOpenAiEvents,
  onOpenGlobalSearch,
  onOpenOpportunityStep,
  onOpenPrimaryWorkspace,
  onNavigateWorkspaceHistory,
  onPrepareProject,
  onCreateChannelCanvas,
  onCreateChannelList,
  onOpenChannelToolDraft,
  onSelectChannelTab,
  workspaceHistoryEntries,
  workspaceHistoryIndex,
}: {
  activeChannelLifecycleStage: ChannelLifecycleStageKey;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeView: WorkspaceViewKey;
  activeWorkspaceLabel: string;
  aiEventCount: number;
  channelWorkspace: ChannelWorkspace;
  signalHubSearchIndex: SignalHubSearchRecord[];
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  shouldShowChannelTabs: boolean;
  shouldShowOpportunitySpine: boolean;
  spine: OpportunityLifecycleSpine;
  onAdvanceOpportunityLifecycle: () => void;
  onOpenAiEvents: () => void;
  onOpenGlobalSearch: (query?: string) => void;
  onOpenOpportunityStep: (view: OpportunityLifecycleTargetView) => void;
  onOpenPrimaryWorkspace: (workspace: PrimaryWorkspaceKey) => void;
  onNavigateWorkspaceHistory: (targetIndex: number) => void;
  onPrepareProject: () => void;
  onCreateChannelCanvas?: () => string | undefined;
  onCreateChannelList?: () => string | undefined;
  onOpenChannelToolDraft?: (draft: ChannelToolDraftKey) => void;
  onSelectChannelTab: (tab: ChannelWorkspaceTabKey) => void;
  workspaceHistoryEntries: SlackWorkspaceHistoryEntry[];
  workspaceHistoryIndex: number;
}) {
  return (
    <>
      <Header
        activeView={activeView}
        activeWorkspaceLabel={activeWorkspaceLabel}
        aiEventCount={aiEventCount}
        isCompactChannelChrome={shouldShowChannelTabs}
        selectedChannel={selectedChannel}
        selectedIdea={selectedIdea}
        signalHubSearchIndex={signalHubSearchIndex}
        onOpenAiEvents={onOpenAiEvents}
        onOpenGlobalSearch={onOpenGlobalSearch}
        onOpenPrimaryWorkspace={onOpenPrimaryWorkspace}
        onNavigateWorkspaceHistory={onNavigateWorkspaceHistory}
        onPrepareProject={onPrepareProject}
        onSelectChannelTab={onSelectChannelTab}
        workspaceHistoryEntries={workspaceHistoryEntries}
        workspaceHistoryIndex={workspaceHistoryIndex}
      />
      {shouldShowChannelTabs && activeView !== 'channels' && (
        <ChannelWorkspaceTabs
          activeTab={activeChannelTab}
          activeLifecycleStage={activeChannelLifecycleStage}
          smartLinks={channelWorkspace.smartLinks}
          workspace={channelWorkspace}
          onCreateCanvas={onCreateChannelCanvas}
          onCreateList={onCreateChannelList}
          onOpenToolDraft={onOpenChannelToolDraft}
          onSelectTab={onSelectChannelTab}
        />
      )}
      {shouldShowOpportunitySpine && (
        <OpportunityLifecycleSpineBanner
          spine={spine}
          onAdvance={onAdvanceOpportunityLifecycle}
          onOpenStep={onOpenOpportunityStep}
        />
      )}
    </>
  );
}
