import { Header } from './AppHeader';
import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { OpportunityLifecycleSpineBanner } from './OpportunityLifecycleSpineBanner';
import type {
  ChannelLifecycleStageKey,
  ChannelToolDraftKey,
  ChannelWorkspaceTabKey,
  WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type { Channel, ChannelWorkspace, IdeaRecord } from '../domain/types';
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
  selectedChannel,
  selectedIdea,
  shouldShowChannelTabs,
  shouldShowOpportunitySpine,
  spine,
  onAdvanceOpportunityLifecycle,
  onOpenAiEvents,
  onOpenOpportunityStep,
  onPrepareProject,
  onCreateChannelCanvas,
  onCreateChannelList,
  onOpenChannelToolDraft,
  onSelectChannelTab,
}: {
  activeChannelLifecycleStage: ChannelLifecycleStageKey;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeView: WorkspaceViewKey;
  activeWorkspaceLabel: string;
  aiEventCount: number;
  channelWorkspace: ChannelWorkspace;
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  shouldShowChannelTabs: boolean;
  shouldShowOpportunitySpine: boolean;
  spine: OpportunityLifecycleSpine;
  onAdvanceOpportunityLifecycle: () => void;
  onOpenAiEvents: () => void;
  onOpenOpportunityStep: (view: OpportunityLifecycleTargetView) => void;
  onPrepareProject: () => void;
  onCreateChannelCanvas?: () => string | undefined;
  onCreateChannelList?: () => string | undefined;
  onOpenChannelToolDraft?: (draft: ChannelToolDraftKey) => void;
  onSelectChannelTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  return (
    <>
      <Header
        activeView={activeView}
        activeWorkspaceLabel={activeWorkspaceLabel}
        aiEventCount={aiEventCount}
        selectedChannel={selectedChannel}
        selectedIdea={selectedIdea}
        onOpenAiEvents={onOpenAiEvents}
        onPrepareProject={onPrepareProject}
      />
      {shouldShowChannelTabs && (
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
