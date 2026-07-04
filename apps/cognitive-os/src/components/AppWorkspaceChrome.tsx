import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { OpportunityLifecycleSpineBanner } from './OpportunityLifecycleSpineBanner';
import type {
  ChannelLifecycleStageKey,
  ChannelToolDraftKey,
  ChannelWorkspaceTabKey,
  WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type { ChannelWorkspace } from '../domain/types';
import type {
  OpportunityLifecycleSpine,
  OpportunityLifecycleTargetView,
} from '../domain/opportunityLifecycle';

export function AppWorkspaceChrome({
  activeChannelLifecycleStage,
  activeChannelTab,
  activeView,
  channelWorkspace,
  shouldShowChannelTabs,
  shouldShowOpportunitySpine,
  spine,
  onAdvanceOpportunityLifecycle,
  onOpenOpportunityStep,
  onCreateChannelCanvas,
  onCreateChannelList,
  onOpenChannelToolDraft,
  onSelectChannelTab,
}: {
  activeChannelLifecycleStage: ChannelLifecycleStageKey;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeView: WorkspaceViewKey;
  channelWorkspace: ChannelWorkspace;
  shouldShowChannelTabs: boolean;
  shouldShowOpportunitySpine: boolean;
  spine: OpportunityLifecycleSpine;
  onAdvanceOpportunityLifecycle: () => void;
  onOpenOpportunityStep: (view: OpportunityLifecycleTargetView) => void;
  onCreateChannelCanvas?: () => string | undefined;
  onCreateChannelList?: () => string | undefined;
  onOpenChannelToolDraft?: (draft: ChannelToolDraftKey) => void;
  onSelectChannelTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  return (
    <>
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
